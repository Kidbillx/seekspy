/** Local real Chromium: all SW attempts share one startup deadline. No production requests. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.bin':'application/octet-stream'};
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
let mode='normal',workerRequests=0;
const hung=new Set();
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(!u.startsWith('/hra/'))return res.writeHead(404).end();
  const file=path.resolve(dist,u.slice(5)||'index.html');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  if(u==='/hra/sw.js'){
    workerRequests++;
    if(mode==='deny')return res.writeHead(429,{'Retry-After':'1','Cache-Control':'no-store'}).end('Slow down');
    if(mode==='hang'){hung.add(res);res.on('close',()=>hung.delete(res));return;}
  }
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
async function scenario(browser,origin,kind,onlyHealthy){
  mode=kind==='recover'?'deny':kind;workerRequests=0;
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,locale:'sk-SK',serviceWorkers:'allow'});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    // Observe real calls, including a retry queued by the browser behind a hanging script.
    const sw=navigator.serviceWorker,register=sw.register.bind(sw);window.__registrationCalls=[];
    sw.register=(...args)=>{window.__registrationCalls.push(performance.now());return register(...args);};
  });
  try{
    await p.goto(origin+'/hra/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0,null,{timeout:35000});
    const result=await p.evaluate(()=>({ready:performance.getEntriesByName('ultraseek-ready')[0].startTime,controlled:!!navigator.serviceWorker.controller,calls:window.__registrationCalls.slice()}));
    assert.ok(workerRequests>=1,'real worker script request occurred');
    if(kind==='normal'){
      assert.equal(result.controlled,true);console.log('PASS healthy startup',Math.round(result.ready),'ms');
      if(!onlyHealthy)assert.ok(result.ready<5000,`healthy startup ${result.ready}ms`);
      return;
    }
    assert.equal(result.controlled,false,'play works without worker');
    assert.ok(result.ready<5000,`${kind}: startup took ${result.ready}ms`);
    assert.equal(await p.locator('#boot-loading').count(),0,'startup message removed');
    // Verify a fresh background attempt after the four-second startup budget.
    await p.waitForFunction(()=>window.__registrationCalls.some(t=>t>4000),null,{timeout:15000});
    if(kind==='recover'){
      // Permit retries as soon as the background attempt starts. This fixture
      // deliberately separates recovery from the permanently unavailable cases.
      mode='normal';
      await p.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
      assert.equal(await p.evaluate(()=>performance.getEntriesByName('ultraseek-ready').length),1);
      assert.equal(await p.locator('#boot-loading').count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS recovered worker after online fallback, no reload',Math.round(result.ready),'ms');
      return;
    }
    await p.locator('#hlangs [data-u=sk]').tap();await p.locator('#nick').fill('DeadlineTest');await p.locator('#profOk').tap();
    if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').tap();
    await p.locator('#playBtn').tap();await p.locator('[data-t=vianoce]').tap();await p.locator('#lvPlay').tap();
    await p.locator('.tut').waitFor({state:'visible',timeout:20000});
    for(let i=0;i<5;i++)await p.locator('.tut .nx').tap();
    await p.locator('.tut').waitFor({state:'detached'});
    assert.equal(await p.locator('#game canvas').isVisible(),true);
    assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),false,'level stays online without worker');
    assert.deepEqual(errors,[]);
    console.log('PASS',kind,'startup',Math.round(result.ready),'ms, online level playable, registration retried after fallback');
  }finally{await ctx.close();for(const res of hung)res.destroy();}
}
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const onlyHealthy=process.env.HEALTHY_ONLY==='1';
  for(const kind of onlyHealthy?['normal']:['normal','deny','hang','recover'])await scenario(b,origin,kind,onlyHealthy);
}finally{await b?.close();for(const res of hung)res.destroy();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
