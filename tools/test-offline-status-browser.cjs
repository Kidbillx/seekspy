/** Real web UI: pending automatic offline save is not an error, a failed save can be retried. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.bin':'application/octet-stream'};
let fail=true,miss=0;
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 if(u==='/seed')return res.writeHead(200,{'Content-Type':'text/html'}).end('<title>QA</title>');
 if(fail&&/\/assets\/PictureScene.*\.js$/.test(u)){miss++;return res.writeHead(404,{'Cache-Control':'no-store'}).end();}
 const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
 if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const profile={v:2,nick:'StatusTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const ctx=await b.newContext({viewport:{width:320,height:568},hasTouch:true}),p=await ctx.newPage();
 await p.goto(base+'/seed');await p.evaluate(v=>localStorage.setItem('ultraseek:profile',JSON.stringify(v)),profile);
 await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
 assert.ok(!await p.locator('#retryOffline').isVisible(),'no error before automatic save attempted');
 assert.notEqual(await p.locator('#homeOfflineText').textContent(),'Základ hry zatiaľ nie je uložený');
 await p.locator('#retryOffline').waitFor({state:'visible',timeout:90000});assert.ok(miss>0);
 const box=await p.locator('#retryOffline').boundingBox();assert.ok(box.height>=43.9&&box.width>=43.9,JSON.stringify(box));
 assert.equal(await p.locator('#homeOfflineText').textContent(),'Základ hry zatiaľ nie je uložený');
 fail=false;await p.locator('#retryOffline').tap();
 await p.waitForFunction(()=>document.querySelector('#homeOfflineText')?.textContent==='Základ hry je uložený offline',null,{timeout:90000});
 assert.ok(!await p.locator('#retryOffline').isVisible());
 console.log('PASS no false warning on home, real save failure shows 44px retry, retry succeeds');
 await ctx.close();
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
