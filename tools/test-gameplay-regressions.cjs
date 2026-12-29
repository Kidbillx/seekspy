/** Isolated browser regressions for rapid navigation, tutorial, hidden audio, inventory and training. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
const profile={v:2,nick:'GameplayQA',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{},pets:['pet-tinko']},inventory:{time:2,shield:1},equipped:{},tutorialDone:true,lastFirst:{}};
const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/01-vianoce/scene.json')));
const baseSettings={music:15,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:false};
let browser,base;
const errors=[];
const pass=s=>console.log('PASS',s);
async function setup({tutorialDone=true,training=false,clock=false}={}){
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(/Content Security Policy|violates the following/i.test(m.text()))errors.push(m.text())});
  await p.addInitScript(()=>{
    const C=window.AudioContext;
    window.AudioContext=class extends C {constructor(...a){super(...a);window.__qaAudio=this;}};
    let hidden=false;
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
    window.__qaHide=v=>{hidden=v;document.dispatchEvent(new Event('visibilitychange'));};
  });
  if(clock)await p.clock.install({time:new Date()});
  await p.goto(base+'/seed.html');
  await p.evaluate(({profile,settings})=>{
    const d=new Date();profile.progress.lastDailyBonus=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    localStorage.setItem('ultraseek:profile',JSON.stringify(profile));localStorage.setItem('ultraseek:settings',JSON.stringify(settings));
  },{profile:{...profile,tutorialDone},settings:{...baseSettings,training}});
  await p.goto(base+'/hra/');await p.locator('#s-home.on').waitFor();
  await p.locator('#playBtn').tap();await p.locator('[data-t=vianoce]').tap();
  return {ctx,p};
}
const intro=p=>p.waitForFunction(()=>document.getElementById('ph').classList.contains('introing'));
const playing=p=>p.waitForFunction(()=>!!document.querySelector('#game canvas')&&!document.querySelector('.scr.on,.over.on,.tut')&&!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
const start=p=>p.locator('#lvPlay').tap();
const tapMoving=async(p,id)=>{const box=await p.locator(id).boundingBox();assert.ok(box);await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);};
const persisted=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:profile')));
async function findFirst(p){
  const id=await p.locator('#pills [data-id]:not(.done)').first().getAttribute('data-id');
  const it=scene.items.find(v=>v.id===id);assert.ok(it);
  const c=await p.locator('#game canvas').boundingBox();
  await p.touchscreen.tap(c.x+(it.box[0]+it.box[2])/2/scene.w*c.width,c.y+(it.box[1]+it.box[3])/2/scene.h*c.height);
}
(async()=>{
  try{
    await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    {const {ctx,p}=await setup();
      await start(p);await intro(p);await tapMoving(p,'#gear');await p.locator('#restart').tap();
      await playing(p);assert.equal(await p.locator('#game canvas').count(),1);
      await p.waitForTimeout(1200);assert.notEqual(await p.locator('#tsec').textContent(),'60 s');
      await findFirst(p);assert.equal(await p.locator('#cnt b').textContent(),'1');
      pass('restart during intro starts exactly one new running level');
      await p.locator('#gear').tap();await p.locator('#restart').tap();await intro(p);await tapMoving(p,'#back');
      await p.locator('#leaveGo').tap();await p.locator('#s-levels.on').waitFor();await start(p);
      await playing(p);await findFirst(p);assert.equal(await p.locator('#cnt b').textContent(),'1');
      pass('leave during intro -> immediately play again, new level works');await ctx.close();
    }
    {const {ctx,p}=await setup({tutorialDone:false});
      await start(p);await intro(p);await tapMoving(p,'#gear');await p.waitForTimeout(1700);
      assert.equal(await p.locator('.tut').count(),0);assert.equal(await p.locator('#tsec').textContent(),'60 s');
      await p.locator('#resume').tap();await p.locator('.tut').waitFor();await p.locator('.tut .skip').tap();await playing(p);
      assert.equal(await p.locator('.tut').count(),0);
      await p.locator('#gear').tap();await p.locator('#restart').tap();await intro(p);await tapMoving(p,'#back');await p.waitForTimeout(1700);
      assert.equal(await p.locator('.tut').count(),0);
      await p.locator('#leaveGo').tap();await p.locator('#s-levels.on').waitFor();assert.equal(await p.locator('.tut').count(),0);
      await start(p);await p.locator('.tut').waitFor();await p.locator('.tut .skip').tap();await playing(p);
      pass('new player tutorial waits for settings/leave dialog and stale tutorial is cancelled');await ctx.close();
    }
    {const {ctx,p}=await setup({clock:true});
      await start(p);await playing(p);await p.waitForFunction(()=>window.__qaAudio?.state==='running');
      const initial=await p.locator('#tsec').textContent();
      await p.evaluate(()=>window.__qaHide(true));await p.waitForFunction(()=>window.__qaAudio?.state==='suspended');
      await p.clock.fastForward(12_000);assert.equal(await p.locator('#tsec').textContent(),initial);
      await p.evaluate(()=>window.__qaHide(false));await p.waitForFunction(()=>window.__qaAudio?.state==='running');
      assert.ok(await p.locator('#ph.paused').count());await p.locator('#plb').tap();
      pass('hidden document suspends real Web Audio and freezes countdown; user resumes countdown');
      await p.clock.fastForward(51_000);await p.locator('#tplus.on:not(.wait)').waitFor();
      await tapMoving(p,'#tplus');assert.equal((await persisted(p)).inventory.time,1);
      assert.equal(await p.locator('#tplus.on').count(),0);
      await p.locator('#gear').tap();await p.locator('#restart').tap();await playing(p);
      assert.equal((await persisted(p)).inventory.time,1);
      await p.clock.fastForward(51_000);await p.locator('#tplus.on:not(.wait)').waitFor();
      await tapMoving(p,'#tplus');assert.equal((await persisted(p)).inventory.time,0);
      for(let i=0;i<5;i++){await findFirst(p);await p.clock.runFor(750);}
      await p.locator('#over.on').waitFor();assert.equal((await persisted(p)).inventory.time,0);
      pass('+15 s is persisted immediately, not returned on restart and not charged again at finish');await ctx.close();
    }
    {const {ctx,p}=await setup({training:true});
      await start(p);await playing(p);
      assert.equal(await p.locator('#shb').isVisible(),false);assert.equal(await p.locator('#tplus').isVisible(),false);
      assert.equal((await persisted(p)).inventory.shield,1);
      pass('training hides unavailable shield and +15s, keeps inventory');await ctx.close();
    }
    assert.deepEqual(errors,[]);console.log('ALL GAMEPLAY REGRESSIONS PASSED');
  }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
