/* UltraSeek v2: immutable releases, bounded prefetch and a complete offline shell.
 * A worker update never reloads a running game or touches player storage. */
const SCOPE = new URL(self.registration.scope);
const ROOT = new URL('index.html', SCOPE).href;
const PREFIX = 'ultraseek-release:' + SCOPE.pathname + ':';
const META = PREFIX + 'offline';
const LEGACY = PREFIX + 'legacy-entry';
const ID = /^[0-9a-f]{64}$/;
// Keep offline navigation protected, including entries cached before security headers.
const OFFLINE_MIN_CSP = "frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'";
function secureOfflineHtml(source, html) {
  const headers = new Headers({
    'Content-Type':'text/html;charset=utf-8',
    'Cache-Control':'no-store',
    'X-Frame-Options':'SAMEORIGIN',
    'X-Content-Type-Options':'nosniff',
    'Referrer-Policy':'strict-origin-when-cross-origin',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  });
  const strict = source?.headers.get('Content-Security-Policy');
  headers.set('Content-Security-Policy',strict || OFFLINE_MIN_CSP);
  const report = source?.headers.get('Content-Security-Policy-Report-Only');
  if (report) headers.set('Content-Security-Policy-Report-Only', report);
  // Never copy HSTS, encoding, length or cookies into an offline synthetic response.
  return new Response(html,{headers});
}
const pathFor = (id, path='') => new URL('releases/' + id + '/' + path, SCOPE).href;
const named = id => PREFIX + id;
const own = url => url.origin===SCOPE.origin && url.pathname.startsWith(SCOPE.pathname);
const releaseOf = url => own(url) ? /^releases\/([0-9a-f]{64})\/(.+)$/.exec(url.pathname.slice(SCOPE.pathname.length)) : null;
const safeMatch = async (name, key) => { try { return await (await caches.open(name)).match(key); } catch { return undefined; } };
const safePut = async (name,key,response) => { try { await (await caches.open(name)).put(key,response); return true; } catch { return false; } };
const suitable = (r, url) => {
  if (!r || r.status!==200 || r.redirected) return false;
  const type=(r.headers.get('content-type')||'').toLowerCase();
  const p=new URL(url).pathname;
  // Do not save an HTML error/fallback returned with status 200 for a missing asset.
  if (/\.html$/.test(p)) return type.includes('text/html');
  if (/\.json$|\.webmanifest$/.test(p)) return /json/.test(type);
  if (/\.js$/.test(p)) return /javascript|ecmascript/.test(type);
  if (/\.css$/.test(p)) return /text\/css/.test(type);
  if (/\.(webp|png|jpg|jpeg|svg)$/.test(p)) return /image\//.test(type);
  if (/\.mp3$/.test(p)) return /audio\/|application\/octet-stream/.test(type);
  if (/\.woff2?$/.test(p)) return /font|octet-stream/.test(type);
  return false;
};
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()));
async function legacyEntry() {
  const prior=await safeMatch(LEGACY,ROOT);
  if(prior)return prior;
  // The v1 worker may already have cached a new, incomplete entry during migration.
  // Never treat that HTML as a validated offline shell.
  for(const key of [SCOPE.href,ROOT]){
    const old=await safeMatch('ultraseek-v1',key);
    if(!old)continue;
    const html=await old.text();
    if(/name=["']ultraseek-release["']/.test(html))continue;
    return secureOfflineHtml(old,html);
  }
}
self.addEventListener('activate', e => e.waitUntil((async()=>{
  const prior=await legacyEntry();
  if(prior)await safePut(LEGACY,ROOT,prior);
  await self.clients.claim();
})()));
// Leave older releases and v1 intact. Their active clients and offline saves are independent.


// A single paced network admission queue covers both interactive fetches and
// background saves. Honor server back-pressure without retrying permanent 4xx.
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
let nextStart=0, blockedUntil=0, admission=Promise.resolve();
async function admissionSlot() {
  const turn=admission.then(async()=>{
    while(Math.max(nextStart,blockedUntil)>Date.now()){
      const delay=Math.max(nextStart,blockedUntil)-Date.now();
      if(delay>30000)return false;
      await wait(delay);
    }
    nextStart=Date.now()+220;return true;
  });
  admission=turn.catch(()=>{});return turn;
}
async function network(req, options) {
  for(let attempt=0;;attempt++){
    if(!await admissionSlot())return new Response('Retry later',{status:429,headers:{'Retry-After':String(Math.max(1,Math.ceil((blockedUntil-Date.now())/1000))),'Cache-Control':'no-store'}});
    const response=await fetch(req,options);
    if(response.status!==429 && response.status!==503)return response;
    const hint=response.headers.get('Retry-After');
    const seconds=hint && /^\d+$/.test(hint)?Number(hint)*1000:hint?Date.parse(hint)-Date.now():NaN;
    const delay=Math.max(1000,Number.isFinite(seconds)?seconds:1000*2**attempt);
    blockedUntil=Math.max(blockedUntil,Date.now()+delay);
    if(attempt>=3||delay>30000)return response;
    try{void response.body?.cancel().catch(()=>{});}catch{}
  }
}
const manifests=new Map(), packReads=new Map(), recentUnstoredPacks=new Map();
const packedType=path=>path.endsWith('.mp3')?'audio/mpeg':path.endsWith('.png')?'image/png':'image/webp';
function validatePacks(m,valid){
  const files=new Set([...m.shell,...Object.values(m.groups).flat()]), byPath=new Map();
  for(const [name,entries] of Object.entries(m.packs??{})){
    if(!/^packs\/[a-z0-9-]+\.bin$/.test(name)||!Array.isArray(entries)||!entries.length)throw Error('invalid pack');
    let offset=0;
    for(const entry of entries){
      const p=entry.path;
      if(!valid(p)||!files.has(p)||!(/^(img\/.*\.(webp|png)|audio\/.*\.mp3)$/.test(p))||byPath.has(p)||entry.offset!==offset||!Number.isSafeInteger(entry.size)||entry.size<=0)throw Error('invalid pack entry');
      offset+=entry.size;if(offset>1536*1024)throw Error('oversize pack');
      byPath.set(p,{name,entries,size:0});
    }
    for(const entry of entries)byPath.get(entry.path).size=offset;
  }
  return byPath;
}
async function getManifest(id){
  if(!manifests.has(id)){
    const task=manifest(id);
    manifests.set(id,task);
    task.catch(()=>{if(manifests.get(id)===task)manifests.delete(id);});
  }
  return manifests.get(id);
}
async function getPacked(id,url,background=false){
  try{
    const path=decodeURIComponent(new URL(url).pathname.slice(new URL(pathFor(id)).pathname.length));
    if(!path.startsWith('img/')&&!(background&&path.startsWith('audio/')))return;
    const m=await getManifest(id), pack=m.byPath.get(path);
    if(!pack)return;
    const cached=await safeMatch(named(id),url);if(cached)return cached;
    const key=pathFor(id,pack.name);
    const recent=recentUnstoredPacks.get(key); if(recent)return recent.get(path)?.clone();
    let task=packReads.get(key);
    if(!task){
      task=(async()=>{
        const r=await network(key);
        if(!r.ok||r.redirected)throw Error('pack not available');
        const bytes=await r.arrayBuffer();
        if(bytes.byteLength!==pack.size)throw Error('wrong pack length');
        const parts=new Map();let unstored=false;
        for(const entry of pack.entries){
          const response=new Response(bytes.slice(entry.offset,entry.offset+entry.size),{headers:{
            'Content-Type':packedType(entry.path),'Cache-Control':'public, max-age=31536000, immutable',
            'Content-Length':String(entry.size),'X-Content-Type-Options':'nosniff'
          }});
          parts.set(entry.path,response);
          if(!await safePut(named(id),pathFor(id,entry.path),response.clone()))unstored=true;
        }
        // When cache quota is exhausted, retain at most two small in-memory
        // packs to avoid re-downloading every sprite. Never claim offline readiness.
        if(unstored){
          recentUnstoredPacks.set(key,parts);
          while(recentUnstoredPacks.size>2)recentUnstoredPacks.delete(recentUnstoredPacks.keys().next().value);
        }
        return parts;
      })();
      packReads.set(key,task);
      task.finally(()=>packReads.delete(key)).catch(()=>{});
    }
    return (await task).get(path)?.clone();
  }catch{return undefined;} // old release or unavailable pack: ordinary file fallback
}

async function immutable(req,id) {
  const url=req.url;
  const hit=await safeMatch(named(id),url);
  const range=req.headers.get('range');
  if (hit && range) {
    // HTMLAudio sends byte ranges. Only complete cached MP3s may supply them offline.
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m || (!m[1]&&!m[2])) return {response:await network(req)};
    const data=await hit.arrayBuffer(), n=data.byteLength;
    const start=m[1]?Number(m[1]):Math.max(0,n-Number(m[2]));
    const end=m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1;
    if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=n||start>end) return {response:new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})};
    return {response:new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('content-type')||'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}})};
  }
  if (hit) return {response:hit};
  const response=(!range&&await getPacked(id,url))||await network(req);
  // Clone before returning; cache write failure never changes the network response.
  return {response,stored:!range&&suitable(response,url)?safePut(named(id),url,response.clone()):Promise.resolve()};
}
async function navigate(req) {
  try {
    const r=await network(req,{cache:'no-store'});
    if (r.status<500 && r.status!==429) return r;
  } catch { /* use last complete release */ }
  const offline=await safeMatch(META,ROOT);
  if (offline) return secureOfflineHtml(offline,await offline.text());
  const old=await legacyEntry();
  return old ? secureOfflineHtml(old,await old.text()) : new Response('<!doctype html><meta charset="utf-8"><title>UltraSeek</title><p>UltraSeek: offline. Pripoj sa na internet / Connect to the internet.</p>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}});
}
self.addEventListener('fetch', e => {
  const req=e.request,url=new URL(req.url);
  if (req.method!=='GET'||!own(url)) return;
  if (req.mode==='navigate' && (url.pathname===SCOPE.pathname||url.pathname===new URL(ROOT).pathname)) { e.respondWith(navigate(req)); return; }
  // Online update checks must never get the offline entry as a false success.
  if (url.pathname===new URL(ROOT).pathname || url.pathname===SCOPE.pathname) return;
  const release=releaseOf(url);
  if (release) {
    const work=immutable(req,release[1]);
    e.respondWith(work.then(x=>x.response));
    e.waitUntil(work.then(x=>x.stored).catch(()=>{}));
    return;
  }
  // Old pre-2.3 clients can still use their original stable URLs.
  if (!req.headers.has('range') && /^(assets|img|fonts|icons|content|music|audio)\/|^(privacy\.html|manifest\.webmanifest)$/.test(url.pathname.slice(SCOPE.pathname.length))) {
    e.respondWith(fetch(req).catch(async()=>await safeMatch('ultraseek-v1',req.url)||Response.error()));
  }
});

async function manifest(id) {
  const url=pathFor(id,'offline.json');
  const cached=await safeMatch(named(id),url);
  const r=cached||await network(url);
  if (!suitable(r,url)) throw new Error('manifest unavailable');
  const data=await r.clone().json();
  if (data.release!==id||!Array.isArray(data.shell)||!data.groups) throw new Error('wrong manifest');
  // Never allow a manifest path or message to cache unrelated origins/routes.
  const valid = p => typeof p==='string' && !p.includes('\\') && !p.includes('?') && !p.includes('#') && !p.split('/').includes('..') && pathFor(id,p).startsWith(pathFor(id)) && !p.startsWith('/');
  if (!data.shell.every(valid)||!Object.values(data.groups).every(a=>Array.isArray(a)&&a.every(valid))) throw new Error('bad paths');
  data.byPath=validatePacks(data,valid);
  if(!cached)await safePut(named(id),url,r);
  return data;
}
async function complete(id,paths,download) {
  let index=0,ok=true;
  const unique=[...new Set(paths)];
  // One background request at a time; interactive requests share the paced gate.
  const job=async()=>{while(index<unique.length){
    const path=unique[index++], url=pathFor(id,path);
    if (await safeMatch(named(id),url)) continue;
    if (!download) {ok=false;continue;}
    try {const packed=await getPacked(id,url,true);const r=packed||await network(url);if(!suitable(r,url)||!await safePut(named(id),url,r))ok=false;}
    catch{ok=false;}
  }};
  await Promise.all(Array.from({length:Math.min(1,unique.length)},job));
  return ok;
}
async function groupWork(id,group,download) {
  const m=await getManifest(id);
  const paths=group==='shell'?m.shell:Object.hasOwn(m.groups,group)?m.groups[group]:null;
  if (!paths) return false;
  const ok=await complete(id,paths,download);
  if (!ok) return false;
  if(group==='shell'&&download){
    const entry=await safeMatch(named(id),pathFor(id,'entry.html'));
    // A synthetic response preserves the canonical address and pinned asset URLs.
    if(!entry) return false;
    const html=await entry.text();
    if(!html.includes('name="ultraseek-release" content="'+id+'"'))return false;
    return safePut(META,ROOT,secureOfflineHtml(entry,html));
  }
  if(group!=='shell')return true;
  const active=await safeMatch(META,ROOT);
  return !!active && (await active.text()).includes('name="ultraseek-release" content="'+id+'"');
}
let prepQueue=Promise.resolve();
self.addEventListener('message',e=>{
  const msg=e.data, port=e.ports[0];
  if(port&&msg?.type==='capabilities'&&e.source?.url&&own(new URL(e.source.url))){port.postMessage({packs:true});return;}
  if(!port||!msg||!ID.test(msg.release)||typeof msg.group!=='string'||!['prepare','status'].includes(msg.type)||!e.source?.url||!own(new URL(e.source.url)))return;
  const prepare=msg.type==='prepare';
  const work=prepare?prepQueue.then(()=>groupWork(msg.release,msg.group,true)):groupWork(msg.release,msg.group,false);
  if(prepare)prepQueue=work.catch(()=>false);
  e.waitUntil(work.then(ok=>port.postMessage({ok})).catch(()=>port.postMessage({ok:false})));
});
