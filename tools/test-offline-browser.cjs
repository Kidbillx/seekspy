/** Run after npm run build; requires Playwright in test environment, not production.
 * CHROMIUM_EXECUTABLE optionally points to a locally installed Chromium. */
const {chromium}=require('playwright');
const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const http=require('node:http');
const {execFileSync}=require('node:child_process');const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ultraseek-offline-'));
const read=p=>fs.readFileSync(p), text=p=>read(p).toString('utf8');
const id=html=>html.match(/<meta name="ultraseek-release" content="([a-f0-9]{64})">/)[1];
const A=id(text(path.join(dist,'index.html'))), releaseA=path.join(dist,'releases',A);
const raw=path.join(tmp,'next');fs.cpSync(releaseA,raw,{recursive:true});
for(const f of ['entry.html','offline.json'])fs.rmSync(path.join(raw,f));
const originalHtml=text(path.join(dist,'index.html')).replace(/<meta name="ultraseek-release" content="[a-f0-9]{64}">\n/,'').replaceAll('./releases/'+A+'/','./');
fs.writeFileSync(path.join(raw,'index.html'),originalHtml.replace('<title>UltraSeek</title>','<title>UltraSeek test B</title>'));
fs.copyFileSync(path.join(dist,'sw.js'),path.join(raw,'sw.js'));
const mf=JSON.parse(text(path.join(raw,'manifest.webmanifest')));mf.start_url='./';mf.scope='./';delete mf.id;fs.writeFileSync(path.join(raw,'manifest.webmanifest'),JSON.stringify(mf));
const scene='content/themes/01-vianoce/scene.json', art='img/scenes/vianoce.webp', voice='audio/dievca/sk/vianoce-stromcek.mp3';
const sc=JSON.parse(text(path.join(raw,scene)));sc.testRelease='B';fs.writeFileSync(path.join(raw,scene),JSON.stringify(sc));
fs.copyFileSync(path.join(raw,'img/scenes/halloween.webp'),path.join(raw,art));
const otherVoice=fs.readdirSync(path.join(raw,'audio/dievca/sk')).find(n=>n.startsWith('vianoce-')&&n!=='vianoce-stromcek.mp3');
fs.copyFileSync(path.join(raw,'audio/dievca/sk',otherVoice),path.join(raw,voice));
execFileSync(process.execPath,[path.join(root,'tools/release.mjs'),raw],{stdio:'inherit'});
const B=id(text(path.join(raw,'index.html'))),releaseB=path.join(raw,'releases',B);
assert.notEqual(A,B);
const legacy=process.env.LEGACY_DIST;
let current=A;const logs=[];const failures=new Set();const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
 let u=decodeURIComponent(new URL(req.url,'http://localhost').pathname);logs.push(u);
 if(u==='/seed.html'){res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');return;}
 if(!u.startsWith('/hra/')){res.writeHead(404).end();return;}
 let rel=u.slice(5),file;
 if(rel===''||rel==='index.html')file=path.join(current==='legacy'?legacy:current===A?dist:raw,'index.html');
 else if(rel==='sw.js')file=path.join(current==='legacy'?legacy:dist,'sw.js');
 else if(legacy&&!rel.startsWith('releases/'))file=path.join(legacy,rel);
 else if(rel.startsWith('releases/'+A+'/'))file=path.join(releaseA,rel.slice(74));
 else if(rel.startsWith('releases/'+B+'/'))file=path.join(releaseB,rel.slice(74));
 if(!file||failures.has(u)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':fs.statSync(file).size});fs.createReadStream(file).pipe(res);
});
const wait=ms=>new Promise(r=>setTimeout(r,ms)), pass=m=>console.log('PASS',m);
const KEY='ultraseek:profile';
const profile={v:2,nick:'OfflineTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
const ready=p=>p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0,null,{timeout:30000});
const meta=p=>p.locator('meta[name=ultraseek-release]').getAttribute('content');
const pick=async(p,theme)=>{await p.locator('#playBtn').click();await p.locator('[data-t="'+theme+'"]').click();};
const getProfile=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY);
const start=async p=>{await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible',timeout:25000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'),null,{timeout:25000});};
const toMap=async p=>{await p.locator('#back').click();if(await p.locator('#leaveGo').isVisible())await p.locator('#leaveGo').click();await p.locator('#s-levels.on').waitFor();};
const shellReady=p=>p.waitForFunction(()=>document.querySelector('#homeOfflineText')?.textContent==='Základ hry je uložený offline',null,{timeout:90000});
const themeReady=p=>p.waitForFunction(()=>document.querySelector('#themeOfflineText')?.textContent==='Téma je pripravená offline',null,{timeout:180000});
const group=JSON.parse(text(path.join(releaseA,'offline.json'))).groups.vianoce;
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://localhost:'+server.address().port+'/hra/';
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 let ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'}),p=await ctx.newPage();
 p.on('pageerror',e=>console.log('PAGE ERROR',e.message));
 await p.goto(base+'../seed.html');await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[KEY,profile]);
 await p.goto(base);await ready(p);assert.equal(await meta(p),A);
 await shellReady(p);assert.ok(!logs.some(x=>x.includes('/audio/')),'voices downloaded at boot');pass('first load shell complete; zero voice requests');
 assert.ok(logs.filter(x=>/\/(content|img|assets|fonts)\//.test(x)).every(x=>x.includes('/releases/'+A+'/')));pass('game requests pinned to A');
 await ctx.setOffline(true);await p.reload();await ready(p);assert.equal(await meta(p),A);assert.equal((await getProfile(p)).progress.coins,100);pass('offline reload after first completed shell, progress retained');
 await pick(p,'halloween');await p.locator('#lvPlay').click();await p.locator('.toast.on').waitFor();assert.equal(await p.locator('#game canvas').count(),0);pass('uncached level blocked offline');
 await ctx.setOffline(false);await p.locator('#s-levels [data-go=s-themes]').click();await p.locator('[data-t=vianoce]').click();await p.locator('#saveThemeOffline').click();await themeReady(p);pass('explicit full theme download complete');
 const cached=await p.evaluate(async id=>{const c=await caches.open('ultraseek-release:/hra/:'+id);return (await c.keys()).map(r=>new URL(r.url).pathname)},A);
 assert.ok(group.every(x=>cached.includes('/hra/releases/'+A+'/'+x)));assert.equal(cached.filter(x=>x.includes('/audio/')).length,200);pass('all 200 voices and visual files for Vianoce only');
 await ctx.setOffline(true);await start(p);pass('play saved level offline');
 const target=await p.locator('#pills [data-id]').first().getAttribute('data-id');
 const sceneA=JSON.parse(text(path.join(releaseA,scene)));const item=sceneA.items.find(x=>x.id===target);assert.ok(item);
 const cn=await p.locator('#game canvas').boundingBox();const beforeFound=await p.locator('#cnt b').textContent();
 await p.mouse.click(cn.x+(item.box[0]+item.box[2])/2/sceneA.w*cn.width,cn.y+(item.box[1]+item.box[3])/2/sceneA.h*cn.height);
 await p.waitForFunction(n=>Number(document.querySelector('#cnt b')?.textContent)>Number(n),beforeFound,{timeout:5000});pass('real offline target click increments level count');
 // Byte range from fully cached MP3; no network.
 const range=await p.evaluate(async ([id,file])=>{let r=await fetch('releases/'+id+'/'+file,{headers:{Range:'bytes=0-9'}});return[r.status,(await r.arrayBuffer()).byteLength,r.headers.get('content-range')]},[A,voice]);
 assert.equal(range[0],206);assert.equal(range[1],10);pass('offline MP3 byte range available');
 await toMap(p);await ctx.setOffline(false);await start(p);
 current=B;await p.evaluate(()=>window.dispatchEvent(new Event('online')));await wait(600);
 assert.equal(await meta(p),A);assert.equal(await p.locator('#updateMap').isVisible(),false);assert.equal(await p.locator('#game canvas').count(),1);pass('publication B does not interrupt A level');
 // Verify exact separate versions for scene metadata, image, voice.
 for(const file of [scene,art,voice]){
  const hashes=await p.evaluate(async ([a,b,f])=>Promise.all([a,b].map(async id=>{const r=await fetch('releases/'+id+'/'+f);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('')})),[A,B,file]);
  const hash=f=>require('node:crypto').createHash('sha256').update(read(f)).digest('hex');
  assert.deepEqual(hashes,[hash(path.join(releaseA,file)),hash(path.join(releaseB,file))]);assert.notEqual(...hashes);pass('independent versions: '+file);
 }
 await toMap(p);await p.locator('#updateMap').waitFor({state:'visible',timeout:15000});assert.equal(await meta(p),A);
 const before=await getProfile(p);
 // Simulate storage read failure during the update save. Existing profile cannot be overwritten.
 await p.evaluate(()=>{window.__failSave=true;const get=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(window.__failSave&&k==='ultraseek:settings')throw new Error('test storage failure');return get.call(this,k);};});
 await p.locator('#updateMap').click();await p.locator('#saveWarning').waitFor({state:'visible'});assert.equal(await meta(p),A);pass('failed save prevents update reload');
 await p.evaluate(()=>window.__failSave=false);await p.locator('#retrySave').click();
 await p.locator('#updateMap').click();await ready(p);assert.equal(await meta(p),B);assert.equal((await getProfile(p)).progress.coins,before.progress.coins);assert.deepEqual((await getProfile(p)).progress.stars,before.progress.stars);pass('explicit update from map preserves player progress');
 await shellReady(p);await ctx.setOffline(true);await p.reload();await ready(p);assert.equal(await meta(p),B);pass('B complete shell is offline entry');
 await ctx.setOffline(false);
 // Real responsive layouts with offline status on both home and maps.
 for(const viewport of [{width:320,height:568},{width:820,height:1180},{width:1440,height:900},{width:812,height:375}]){
   await p.setViewportSize(viewport);await wait(150);
   assert.ok(await p.locator('#playBtn').isVisible());
   const play=await p.locator('#playBtn').boundingBox(),bar=await p.locator('#homeOffline').boundingBox();
   assert.ok(play&&bar&&play.y+play.height<=viewport.height+1&&bar.y+bar.height<=viewport.height+1);
   await pick(p,'halloween');const lv=await p.locator('#lvPlay').boundingBox();assert.ok(lv&&lv.y+lv.height<=viewport.height+1);
   await p.locator('#s-levels [data-go=s-themes]').click();await p.locator('#s-themes [data-go=s-home]').click();pass('offline controls fit '+viewport.width+'×'+viewport.height);
 }
 await p.setViewportSize({width:390,height:844});await pick(p,'halloween');await start(p);await toMap(p);await themeReady(p);pass('visited theme saved automatically without downloading other themes');
 await ctx.close();
 if(legacy){
   current='legacy';ctx=await b.newContext({serviceWorkers:'allow'});p=await ctx.newPage();
   await p.goto(base+'../seed.html');await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[KEY,profile]);
   await p.goto(base);await ready(p);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);
   await p.reload();await ready(p);await wait(600);
   const v1=await p.evaluate(async()=>{const c=await caches.open('ultraseek-v1');return (await c.keys()).length;});assert.ok(v1>0);
   current=A;await p.reload();await ready(p);assert.equal(await meta(p),A);
   await shellReady(p);assert.equal((await getProfile(p)).progress.coins,100);
   assert.ok(await p.evaluate(async()=>{const c=await caches.open('ultraseek-v1');return (await c.keys()).length>0;}));
   await ctx.setOffline(true);await p.reload();await ready(p);assert.equal(await meta(p),A);assert.equal((await getProfile(p)).nick,'OfflineTest');
   pass('exact v1 worker and 2.2 profile migrate to release A; legacy cache retained');
   await ctx.close();
 }
 console.log('ALL OFFLINE BROWSER CHECKS PASSED');
}finally{await b?.close();server.close();fs.rmSync(tmp,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1});
