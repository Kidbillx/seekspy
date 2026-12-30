/** Real Chromium against a local, deliberately rate-limited fixture. Never hits production. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const web=path.join(root,'web');
const types={'.jpg':'image/jpeg','.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.bin':'application/octet-stream'};
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
let accepted=[],logs=[],rejectOnce=true,rejectWorker=true,rejectLanding=true;
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 const base=u.startsWith('/hra/')?dist:web;
 const file=path.resolve(base,u.startsWith('/hra/')?(u.slice(5)||'index.html'):(u.slice(1)||'index.html'));
 if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const now=Date.now();accepted=accepted.filter(t=>now-t<4000);
 const pack=rejectOnce&&/\/packs\/vianoce-art-1\.bin$/.test(u);if(pack)rejectOnce=false;
 const worker=rejectWorker&&u==='/hra/sw.js';if(worker)rejectWorker=false;
 const landing=rejectLanding&&u.startsWith('/img/scenes/');if(landing)rejectLanding=false;
 const forced=pack||worker||landing;
 if(accepted.length>=26||forced){logs.push({u,s:429,forced,now});return res.writeHead(429,{'Retry-After':'1','Cache-Control':'no-store'}).end('Slow down');}
 accepted.push(now);logs.push({u,s:200,now});
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const waitReady=p=>p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0,null,{timeout:60000});
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/hra/';
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await b.newContext({locale:'sk-SK',viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'allow'}),p=await ctx.newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 // The actual entry point in QA round 2: click the root landing immediately,
 // with the same limiter shared by both pages and a rejected first SW script.
 const origin=base.replace(/hra\/$/,'');
 if(process.env.DIRECT_ENTRY==='1'){rejectLanding=false;await p.goto(base);}
 else {await p.goto(origin,{waitUntil:'domcontentloaded'});await p.locator('.cta .btn').tap();}
 await waitReady(p);const start=Date.now();
 assert.equal(rejectWorker,false,'worker script refusal exercised');
 assert.ok(await p.evaluate(()=>!!navigator.serviceWorker.controller),'worker recovered before game');
 assert.ok(!await p.locator('#retryOffline').isVisible(),'not showing a retry during initial background wait');
 // Z webu príde hráč s vybraným jazykom, pri priamom vstupe si ho zvolí v hre.
 if(process.env.DIRECT_ENTRY==='1')await p.locator('#hlangs [data-u=sk]').tap();await p.locator('#nick').fill('LimitTest');await p.locator('#profOk').tap();
 if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').tap();
 assert.ok(!await p.locator('#retryOffline').isVisible(),'no premature home error/retry');
 assert.notEqual(await p.locator('#homeOfflineText').textContent(),'Základ hry zatiaľ nie je uložený');
 await p.locator('#playBtn').tap();await p.locator('[data-t=vianoce]').tap();await p.locator('#lvPlay').tap();
 await p.locator('.tut').waitFor({state:'visible',timeout:60000});
 for(let i=0;i<5;i++)await p.locator('.tut .nx').tap();
 await p.locator('.tut').waitFor({state:'detached'});
 const elapsed=Date.now()-start;
 const itemId=await p.locator('#pills [data-id]').first().getAttribute('data-id');
 const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/01-vianoce/scene.json'))),it=scene.items.find(v=>v.id===itemId);
 const r=await p.locator('#game canvas').boundingBox();
 await p.touchscreen.tap(r.x+(it.box[0]+it.box[2])/2/scene.w*r.width,r.y+(it.box[1]+it.box[3])/2/scene.h*r.height);
 await p.locator('#wcard.on').waitFor({state:'visible',timeout:10000});
 console.log('PASS fresh player reaches level, tutorial completes and hit succeeds',elapsed,'ms,',logs.length,'requests,',logs.filter(x=>x.s===429).length,'429s');
 assert.equal(rejectOnce,false,'injected 429 exercised');
 assert.ok(logs.filter(x=>x.u==='/hra/sw.js').length>=2,'SW registration retried');
 assert.equal(logs.filter(x=>x.s===429&&!x.forced).length,0,'no natural rate-limit refusals');
 assert.equal(logs.filter(x=>x.u.endsWith('/packs/vianoce-art-1.bin')).length,2,'pack requested once and retried');
 await p.locator('#back').click();if(await p.locator('#leaveGo').isVisible())await p.locator('#leaveGo').click();
 await p.locator('#s-levels.on').waitFor();
 const release=await p.locator('meta[name=ultraseek-release]').getAttribute('content');
 const group=JSON.parse(fs.readFileSync(path.join(dist,'releases',release,'offline.json'))).groups.vianoce;
 await p.waitForFunction(async ([release,expected])=>{const c=await caches.open('ultraseek-release:/hra/:'+release);const keys=new Set((await c.keys()).map(x=>new URL(x.url).pathname));return expected.every(x=>keys.has('/hra/releases/'+release+'/'+x));},[release,group],{timeout:150000});
 await p.waitForFunction(()=>document.querySelector('#themeOfflineText')?.textContent==='Téma je pripravená offline',null,{timeout:150000});
 assert.equal(logs.filter(x=>x.u.includes('/audio/')).length<=2,true,'individual voices not mass-downloaded');
 console.log('READY',logs.length,'network requests',logs.filter(x=>x.s===429&&!x.forced).length,'limiter refusals');
 await ctx.setOffline(true);await p.locator('#lvPlay').tap();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});
 await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
 assert.deepEqual(errors,[]);
 console.log('PASS all',group.length,'theme assets cached and replay offline; accepted',logs.filter(x=>x.s===200).length,'requests; actual limiter 429',logs.filter(x=>x.s===429&&!x.forced).length);
 // After the game, check rapid landing browsing with an injected image refusal.
 await ctx.close();
 if(process.env.DIRECT_ENTRY!=='1'){
   accepted=[];logs=[];rejectLanding=true;
   const visit=await b.newContext({viewport:{width:1280,height:800}}),land=await visit.newPage();
   await land.goto(origin);
   await land.waitForFunction(()=>document.querySelector('.c2 img')?.naturalWidth>0,null,{timeout:30000}); // prvý (odmietnutý) obrázok úvodu
   await land.locator('.tiles').scrollIntoViewIfNeeded();
   await land.waitForFunction(()=>document.querySelector('.tile img')?.naturalWidth>0,null,{timeout:30000});
   await land.locator('.petl').scrollIntoViewIfNeeded();
   await land.waitForFunction(()=>Array.from(document.querySelectorAll('.pet img')).some(i=>i.naturalWidth>0),null,{timeout:30000});
   assert.equal(rejectLanding,false);assert.equal(logs.filter(x=>x.s===429&&!x.forced).length,0);
   console.log('PASS landing gallery retries refused image, pet gallery loads without natural 429');
   await visit.close();
 }
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
