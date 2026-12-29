/** Reproducible local click-to-play benchmark. No live traffic or personal profile.
 * npm run build; CHROMIUM_EXECUTABLE=... node tools/meraj-level.cjs dist [runs=3]
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const runs=Number(process.argv[3]||3), thinkMs=Number(process.env.MAP_THINK_MS||500);
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
 const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
 if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':u.includes('/releases/')?'public,max-age=31536000,immutable':'no-cache','Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const profile={v:2,nick:'SpeedTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/01-vianoce/scene.json')));
const net={offline:false,latency:170,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8};
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
async function sample(browser,base,i){
 const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(/Content Security Policy|violates the following/i.test(m.text()))errors.push(m.text())});
 await p.goto(base+'/seed.html');
 await p.evaluate(v=>{localStorage.setItem('ultraseek:profile',JSON.stringify(v));localStorage.setItem('ultraseek:settings',JSON.stringify({music:40,sfx:80,voice:90,mute:{},voiceType:'dievca',rate:1,vibration:false,training:false}));},profile);
 await p.addInitScript(seed=>{
   let x=seed;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)|0;return (x>>>0)/4294967296};
   performance.setResourceTimingBufferSize(2000);window.bench={};
   document.addEventListener('click',e=>{const el=e.target.closest('button');if(!el)return; if(el.id==='playBtn')bench.play=performance.now(); if(el.dataset.t==='vianoce')bench.map=performance.now(); if(el.id==='lvPlay')bench.click=performance.now();},true);
   const observe=()=>{const ph=document.getElementById('ph');if(!ph)return;new MutationObserver(()=>{if(!bench.click)return; if(ph.classList.contains('introing')){bench.board??=performance.now()}else if(bench.board&&!ph.classList.contains('paused'))bench.input??=performance.now();}).observe(ph,{attributes:true,attributeFilter:['class']});};
   document.addEventListener('DOMContentLoaded',observe);
 },12345+i);
 const cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',net);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 await p.goto(base+'/hra/'); await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0,null,{timeout:60000});
 if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').tap();
 await p.waitForTimeout(500);await p.locator('#playBtn').tap();await p.locator('[data-t=vianoce]').tap();await p.waitForTimeout(thinkMs);await p.locator('#lvPlay').tap();
 await p.waitForFunction(()=>window.bench?.input>0,null,{timeout:60000});
 const data=await p.evaluate(()=>{const b=bench;const resources=performance.getEntriesByType('resource').filter(r=>r.responseEnd<=b.input).map(r=>({name:r.name.replace(/^.*\/releases\/[a-f0-9]+\//,''),start:Math.round(r.startTime-b.click),end:Math.round(r.responseEnd-b.click),kb:Math.round(r.transferSize/1024)}));return {ready:Math.round(performance.getEntriesByName('ultraseek-ready')[0].startTime),mapToClick:Math.round(b.click-b.map),mapToInput:Math.round(b.input-b.map),board:Math.round(b.board-b.click),intro:Math.round(b.input-b.board),playable:Math.round(b.input-b.click),kb:resources.reduce((a,r)=>a+r.kb,0),resources};});
 const target=await p.locator('#pills [data-id]').first().getAttribute('data-id');const it=scene.items.find(v=>v.id===target);assert.ok(it);
 const cn=await p.locator('#game canvas').boundingBox();assert.ok(cn);await p.touchscreen.tap(cn.x+(it.box[0]+it.box[2])/2/scene.w*cn.width,cn.y+(it.box[1]+it.box[3])/2/scene.h*cn.height);
 await p.locator('#wcard.on').waitFor({state:'visible',timeout:10000});assert.deepEqual(errors,[]);
 await ctx.close();return data;
}
async function checkMenu(browser,base) {
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage();
 const logs=[],errors=[];p.on('request',r=>logs.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
 await p.goto(base+'/seed.html');await p.evaluate(v=>localStorage.setItem('ultraseek:profile',JSON.stringify(v)),profile);
 await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0);
 if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').tap();
 await p.locator('#playBtn').tap();
 await p.waitForFunction(()=>document.querySelector('[data-t=vianoce]').style.background.includes('img/cards/'));
 assert.equal(await p.locator('[data-t=special]').evaluate(el=>el.style.background.includes('url(')),false);
 const cards=await p.locator('#tgrid [data-t]').all();
 for (const card of cards) {
   await card.scrollIntoViewIfNeeded();
   await card.evaluate(el=>{if(!el.style.background.includes('url('))return new Promise(resolve=>{const observer=new MutationObserver(()=>{if(el.style.background.includes('url(')){observer.disconnect();resolve()}});observer.observe(el,{attributes:true,attributeFilter:['style']});});});
 }
 assert.ok(logs.some(url=>url.includes('/img/cards/vianoce.webp')));
 assert.ok(!logs.some(url=>url.includes('/img/scenes/')),'full scene downloaded before level');
 console.log('PASS all theme cards acquire their actual art when scrolled into view; full gameplay scenes not fetched in theme list');
 await p.locator('[data-t=vianoce]').tap();
 const th='/content/themes/01-vianoce/theme.json',sc='/content/themes/01-vianoce/scene.json';
 await p.waitForFunction(([th,sc])=>performance.getEntriesByType('resource').some(r=>r.name.endsWith(th))&&performance.getEntriesByType('resource').some(r=>r.name.endsWith(sc)),[th,sc]);
 assert.equal(logs.filter(u=>u.endsWith(th)).length,1);assert.equal(logs.filter(u=>u.endsWith(sc)).length,1);
 await p.locator('#lvPlay').tap();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
 assert.equal(logs.filter(u=>u.endsWith(th)).length,1);assert.equal(logs.filter(u=>u.endsWith(sc)).length,1);assert.ok(logs.some(u=>u.endsWith('/img/scenes/vianoce.webp')));
 console.log('PASS selected theme prefetch shared with actual level, high-resolution scene preserved');
 // Revisit another map with a temporary error: failed prefetch does not poison the cache.
 await p.locator('#back').click();if(await p.locator('#leaveGo').isVisible())await p.locator('#leaveGo').click();await p.locator('#s-levels.on').waitFor();
 await p.locator('#s-levels [data-go=s-themes]').click();
 let rejected=false;await p.route('**/content/themes/02-halloween/theme.json',route=>{if(!rejected){rejected=true;return route.fulfill({status:503,body:'retry'})}return route.continue()});
 await p.locator('[data-t=halloween]').click();await p.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('02-halloween/theme.json')));
 await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
 assert.equal(rejected,true);assert.ok(logs.filter(url=>url.endsWith('02-halloween/theme.json')).length>=2);assert.ok((await p.locator('#ttl').textContent()).includes('Halloween'));assert.deepEqual(errors,[]);
 console.log('PASS failed prefetch retries on Play; correct theme after switching');
 await ctx.close();
 const fresh=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),fp=await fresh.newPage();
 await fp.goto(base+'/hra/');await fp.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0);
 await fp.locator('#hlangs [data-u=sk]').tap();await fp.locator('#nick').fill('SpeedFresh');await fp.locator('#profOk').tap();if(await fp.locator('#bonus.on').isVisible())await fp.locator('#bonusOk').tap();
 await fp.locator('#playBtn').tap();await fp.locator('[data-t=vianoce]').tap();await fp.locator('#lvPlay').tap();await fp.locator('.tut').waitFor({state:'visible',timeout:30000});
 const timer=await fp.locator('#tsec').textContent();await fp.waitForTimeout(1200);assert.equal(await fp.locator('#tsec').textContent(),timer);
 for(let i=0;i<5;i++)await fp.locator('.tut .nx').tap();
 await fp.locator('.tut').waitFor({state:'detached'});await fp.waitForFunction(()=>JSON.parse(localStorage.getItem('ultraseek:profile')).tutorialDone);await fp.waitForFunction(t=>document.getElementById('tsec').textContent!==t,timer,{timeout:5000});
 console.log('PASS first-time tutorial stays intact; countdown starts only once finished');
 await fresh.close();

}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});if(process.env.CHECK_MENU==='1')await checkMenu(b,base);const results=[];for(let i=0;i<runs;i++){const r=await sample(b,base,i);results.push(r);console.log('RUN',i+1,JSON.stringify({...r,resources:undefined}));}if(!results.length)return;const summary=Object.fromEntries(['ready','mapToClick','mapToInput','board','intro','playable','kb'].map(k=>[k,{median:median(results.map(r=>r[k])),range:[Math.min(...results.map(r=>r[k])),Math.max(...results.map(r=>r[k]))]}]));console.log('SUMMARY',JSON.stringify(summary));if(process.env.BENCH_OUTPUT)fs.writeFileSync(process.env.BENCH_OUTPUT,JSON.stringify({summary,results},null,2));}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
