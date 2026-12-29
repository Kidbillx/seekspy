/** Round 2 UI regression: local build or Vite URL only.
 * npm run build && CHROMIUM_EXECUTABLE=... node tools/test-ui-round2-browser.cjs
 * For development, UI_TEST_URL=http://127.0.0.1:5173/ skips the static server.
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
const theme='dovolenka-pri-mori';
const profile=lang=>({v:2,nick:'UITest',avatar:'av-1',pet:'pet-tinko',uiLang:lang,wordLang:lang,progress:{coins:100,magnifiers:3,specialWins:0,stars:{[theme]:[1,1,1,1,1,1,1,1,0,0]},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}});
const settings={music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:true};
const near=(x,y)=>(x>=y-1);
const box=async(p,s)=>{const r=await p.locator(s).first().boundingBox();assert.ok(r,s+' not visible');return r;};
const target=async(p,s,tag)=>{
  const targets=await p.locator(s).evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>({label:e.textContent.trim().slice(0,30),w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
  assert.ok(targets.length,s+' no controls');
  // Fractional transform/layout rounding is tolerated up to 0.1 px only.
  assert.ok(targets.every(x=>x.w>=43.9&&x.h>=43.9),JSON.stringify({tag,selector:s,targets}));
};
const onFrame=async(p)=>assert.equal(await p.locator('#ph').evaluate(e=>e.scrollTop),0,'whole game frame was scrolled');
(async()=>{let b;try{
  let base=process.env.UI_TEST_URL;
  const dev=!!base;
  if(dev){const u=new URL(base);assert.ok(['localhost','127.0.0.1'].includes(u.hostname),'local test URL only');}
  else {await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/hra/';}
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const variants=[
    [320,568,'sk'],[390,664,'sk'],[390,844,'en'],[320,568,'de'],
    [320,568,'es'],[320,568,'fr'],[812,375,'sk'],[820,1180,'sk'],[1440,900,'sk']
  ];
  for(const [width,height,lang] of variants){
    const tag=width+'×'+height+' '+lang,land=width>height&&height<600;
    const ctx=await b.newContext({viewport:{width,height},reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    if(dev){
      await p.addInitScript(([prof,set])=>{if(!localStorage.getItem('ultraseek:profile'))localStorage.setItem('ultraseek:profile',JSON.stringify(prof));if(!localStorage.getItem('ultraseek:settings'))localStorage.setItem('ultraseek:settings',JSON.stringify(set));},[profile(lang),settings]);
    }else{
      await p.goto(new URL('../seed.html',base).href);
      await p.evaluate(([prof,set])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(prof));localStorage.setItem('ultraseek:settings',JSON.stringify(set));},[profile(lang),settings]);
    }
    await p.goto(base);
    await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
    if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').click();
    // Layout fixture for a real error/Retry state; pending state must not be forced in production.
    const retry=await p.evaluate(()=>{
      const a=document.getElementById('homeOffline'),b=document.getElementById('retryOffline'),old=[a.hidden,b.hidden];
      a.hidden=b.hidden=false;const r=b.getBoundingClientRect().toJSON();a.hidden=old[0];b.hidden=old[1];return r;
    });
    assert.ok(retry.height>=43.9&&retry.width>=43.9,JSON.stringify({tag,retry}));
    // The shop shortcut can scroll the home screen, never the outer frame.
    await p.locator('#shopBtn').click();
    for(const tab of ['help','room','style']){
      await p.locator('#stabs [data-tab='+tab+']').click();
      await target(p,'#sgrid .buy',tag+' '+tab);
      await target(p,'#stabs [data-tab]',tag);
    }
    await onFrame(p);
    await p.locator('#s-shop [data-go=s-home]').click();
    await p.locator('#hGear').click();
    await p.locator('#menu.on').waitFor();
    await p.waitForTimeout(500);
    await target(p,'#menu :is(#hlasy button,#rates button,.lang-opt .chip2,.ico,.tog,input[type=range],#resume)',tag);
    await p.locator('#hlasy [data-h=chlapec]').click();
    assert.equal(await p.locator('#hlasy [data-h=chlapec]').getAttribute('aria-pressed'),'true');
    await p.locator('#rates [data-r="0.7"]').click();
    assert.equal(await p.locator('#rates [data-r="0.7"]').getAttribute('aria-pressed'),'true');
    await p.locator('#resume').click();
    await p.locator('#menu.on').waitFor({state:'hidden'});
    await onFrame(p);
    await p.locator('#playBtn').click();
    await p.locator('[data-t='+theme+']').click();
    await p.locator('#s-levels.on').waitFor();
    const hint=await box(p,'#lvHint'),map=await box(p,'#path'),sign=await box(p,'.sign'),back=await box(p,'#s-levels .back'),title=await box(p,'#lvTitle'),node=await box(p,'.node[data-n="9"]');
    assert.ok(hint.y>=0&&title.y>=0&&back.y>=0&&near(title.x,back.x+back.width+15),JSON.stringify({tag,hint,title,back}));
    assert.ok(near(node.y,map.y)&&near(map.y+map.height,node.y+node.height),JSON.stringify({tag,node,map}));
    if(!land){
      assert.ok(sign.y>=hint.y+hint.height+7&&near(map.y+map.height,sign.y+sign.height),JSON.stringify({tag,sign,hint,map}));
    }else{
      // A very short landscape map is scrollable and prioritises the current level.
      await p.locator('#path').evaluate(e=>{e.scrollTop=0;});
      const topSign=await box(p,'.sign');
      assert.ok(topSign.y>=hint.y+hint.height+7,JSON.stringify({tag,topSign,hint}));
    }
    await onFrame(p);
    await p.locator('#lvPlay').click();
    await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});
    await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
    const gameBack=await box(p,'#back'),gameTitle=await box(p,'#ttl'),canvas=await box(p,'#game canvas');
    assert.ok(near(gameTitle.x,gameBack.x+gameBack.width+14),JSON.stringify({tag,gameBack,gameTitle}));
    if(land){
      const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/03-dovolenka-pri-mori/scene.json')));
      assert.ok(canvas.height>height*.92&&Math.abs(canvas.width/canvas.height-scene.w/scene.h)<.02,JSON.stringify({tag,canvas}));
      assert.ok((await box(p,'#pills')).y+(await box(p,'#pills')).height<=height+1,'landscape word list outside viewport');
    }
    await onFrame(p);
    await p.locator('#back').click();
    if(await p.locator('#leaveGo').isVisible())await p.locator('#leaveGo').click();
    await p.locator('#s-levels.on').waitFor();
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS',tag,'targets ≥44px, map reward/hint, heading gap, play and return');
  }
}finally{await b?.close();if(server.listening)server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
