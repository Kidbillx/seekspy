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

async function immutable(req,id) {
  const url=req.url;
  const hit=await safeMatch(named(id),url);
  const range=req.headers.get('range');
  if (hit && range) {
    // HTMLAudio sends byte ranges. Only complete cached MP3s may supply them offline.
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m || (!m[1]&&!m[2])) return {response:await fetch(req)};
    const data=await hit.arrayBuffer(), n=data.byteLength;
    const start=m[1]?Number(m[1]):Math.max(0,n-Number(m[2]));
    const end=m[1]&&m[2]?Math.min(n-1,Number(m[2])):n-1;
    if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=n||start>end) return {response:new Response(null,{status:416,headers:{'Content-Range':'bytes */'+n}})};
    return {response:new Response(data.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('content-type')||'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+n,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}})};
  }
  if (hit) return {response:hit};
  const response=await fetch(req);
  // Clone before returning; cache write failure never changes the network response.
  return {response,stored:!range&&suitable(response,url)?safePut(named(id),url,response.clone()):Promise.resolve()};
}
async function navigate(req) {
  try {
    const r=await fetch(req,{cache:'no-store'});
    if (r.status<500) return r;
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
  const r=cached||await fetch(url);
  if (!suitable(r,url)) throw new Error('manifest unavailable');
  const data=await r.clone().json();
  if (data.release!==id||!Array.isArray(data.shell)||!data.groups) throw new Error('wrong manifest');
  // Never allow a manifest path or message to cache unrelated origins/routes.
  const valid = p => typeof p==='string' && !p.includes('\\') && !p.includes('?') && !p.includes('#') && !p.split('/').includes('..') && pathFor(id,p).startsWith(pathFor(id)) && !p.startsWith('/');
  if (!data.shell.every(valid)||!Object.values(data.groups).every(a=>Array.isArray(a)&&a.every(valid))) throw new Error('bad paths');
  if(!cached&&!await safePut(named(id),url,r))throw new Error('manifest storage unavailable');
  return data;
}
async function complete(id,paths,download) {
  let index=0,ok=true;
  const unique=[...new Set(paths)];
  // Four requests at most; use existing cache and don't request all themes at startup.
  const job=async()=>{while(index<unique.length){
    const path=unique[index++], url=pathFor(id,path);
    if (await safeMatch(named(id),url)) continue;
    if (!download) {ok=false;continue;}
    try {const r=await fetch(url);if(!suitable(r,url)||!await safePut(named(id),url,r))ok=false;}
    catch{ok=false;}
  }};
  await Promise.all(Array.from({length:Math.min(4,unique.length)},job));
  return ok;
}
async function groupWork(id,group,download) {
  const m=await manifest(id);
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
  if(!port||!msg||!ID.test(msg.release)||typeof msg.group!=='string'||!['prepare','status'].includes(msg.type)||!e.source?.url||!own(new URL(e.source.url)))return;
  const prepare=msg.type==='prepare';
  const work=prepare?prepQueue.then(()=>groupWork(msg.release,msg.group,true)):groupWork(msg.release,msg.group,false);
  if(prepare)prepQueue=work.catch(()=>false);
  e.waitUntil(work.then(ok=>port.postMessage({ok})).catch(()=>port.postMessage({ok:false})));
});
