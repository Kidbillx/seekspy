/** Test prístupného mena (axe label-content-name-mismatch) na lokálnom zostavení.
 * npm run build && CHROMIUM_EXECUTABLE=... node tools/test-labels-browser.cjs
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
const langs=['sk','en','de','es','fr'];
const profile=lang=>({v:2,nick:'Testik',avatar:'av-1',pet:'pet-tinko',uiLang:lang,wordLang:lang,progress:{coins:100,magnifiers:5,specialWins:0,stars:{},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}});
const settings={music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:false};
const dict=lang=>JSON.parse(fs.readFileSync(path.join(root,'locales',lang+'.json')));
const rule='label-content-name-mismatch';
async function scan(page,where){
  const res=await page.evaluate(rule=>axe.run(document,{runOnly:{type:'rule',values:[rule]}}),rule);
  assert.deepEqual(res.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),[],where);
  // Axe marks some outcomes as incomplete, requiring manual review; the exact name
  // assertions below also verify each of the intended controls.
  console.log('axe',where,'pass',res.passes.length,'incomplete',res.incomplete.length);
}
async function checkProfile(p,d,nick){
  assert.equal(await p.locator('#meNick').textContent(),nick);
  await p.getByRole('button',{name:nick+', '+d.ariaProfile,exact:true}).waitFor();
}
async function checkGame(p,d,count,used=false){
  const timer=p.locator('#timer'),mag=p.locator('#mag');
  const current=await timer.evaluate(e=>({text:e.querySelector('#tsec').textContent,label:e.getAttribute('aria-label'),live:e.closest('[aria-live]')?.getAttribute('aria-live')??e.querySelector('[aria-live]')?.getAttribute('aria-live')}));
  assert.equal(current.label,current.text+' '+d.ariaPause);
  assert.equal(current.live,undefined);
  if(used){
    assert.equal(await mag.getAttribute('aria-label'),d.oneLupa);
    assert.equal(await mag.getAttribute('title'),d.oneLupa);
    assert.equal(await p.locator('#magn').isVisible(),false);
  }else{
    assert.equal(await p.locator('#magn').textContent(),String(count));
    assert.equal(await mag.getAttribute('aria-label'),d.ariaLupa+', '+count);
  }
}
async function enterLevel(p){
  await p.locator('#lvPlay').click({noWaitAfter:true});
  await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});
  await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
}
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const lang of langs){
    const d=dict(lang),ctx=await b.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/seed.html');
    await p.evaluate(([prof,set])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(prof));localStorage.setItem('ultraseek:settings',JSON.stringify(set));},[profile(lang),settings]);
    await p.goto(base+'/hra/');
    await p.locator('#s-home.on').waitFor();
    await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
    if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').click({noWaitAfter:true});
    await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    await checkProfile(p,d,'Testik');
    await scan(p,lang+' home');
    await p.locator('#meBtn').click({noWaitAfter:true});await p.waitForTimeout(470);
    await p.locator('#pEdit').click({noWaitAfter:true});
    await p.locator('#nick').fill('Testik2');
    await p.locator('#profOk').click({noWaitAfter:true});await p.locator('#s-me.on').waitFor();await p.waitForTimeout(470);
    assert.equal(await p.locator('#pNick').textContent(),'Testik2');
    await p.locator('#meBack').click({noWaitAfter:true});await p.locator('#s-home.on').waitFor();
    await checkProfile(p,d,'Testik2');
    // Change the language while the home screen exists, then change it back.
    const other=lang==='fr'?'sk':'fr',d2=dict(other);
    await p.locator('#hGear').click({noWaitAfter:true});
    await p.locator('#ulangs [data-u='+other+']').click({noWaitAfter:true});
    await p.locator('#resume').click({noWaitAfter:true});
    await checkProfile(p,d2,'Testik2');
    await p.locator('#hGear').click({noWaitAfter:true});
    await p.locator('#ulangs [data-u='+lang+']').click({noWaitAfter:true});
    await p.locator('#resume').click({noWaitAfter:true});
    await checkProfile(p,d,'Testik2');
    await p.locator('#playBtn').click({noWaitAfter:true});
    await p.locator('[data-t=dovolenka-pri-mori]').click({noWaitAfter:true});
    await enterLevel(p);
    await checkGame(p,d,5);
    await scan(p,lang+' level');
    // Timer updates continuously; assert the name follows the visible time.
    const time=await p.locator('#tsec').textContent();
    await p.waitForFunction(old=>document.getElementById('tsec').textContent!==old,time);
    await checkGame(p,d,5);
    await p.locator('#timer').click({noWaitAfter:true});
    await p.locator('#pause').waitFor({state:'visible'});
    await checkGame(p,d,5);
    await scan(p,lang+' pause');
    await p.locator('#plb').click({noWaitAfter:true});
    await p.locator('#mag').click({noWaitAfter:true});
    await checkGame(p,d,4,true);
    // Dynamic translated controls remain correct after a language switch in an active level.
    await p.locator('#gear').click({noWaitAfter:true});
    await p.locator('#menu.on').waitFor();
    await p.locator('#ulangs [data-u='+other+']').click({noWaitAfter:true});
    await p.locator('#resume').click({noWaitAfter:true});
    await checkGame(p,d2,4,true);
    await p.locator('#back').click({noWaitAfter:true});
    await p.locator('#leaveGo').click({noWaitAfter:true});
    await p.locator('#s-levels.on').waitFor();
    await enterLevel(p);
    await checkGame(p,d2,4);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS',lang,'home/level/pause, updated nickname, UI language, timer, spent magnifier and next-level count');
  }
}finally{await b?.close();if(server.listening)server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
