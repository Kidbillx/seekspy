/** Mobile landscape layout and map advice regression; local build only. */
const { chromium } = require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});fs.createReadStream(file).pipe(res);});
const langs=['sk','en','de','es','fr'];
const cases=[[812,375,'de'],[844,390,'fr'],[667,375,'es'],[667,375,'de'],[568,320,'de'],[320,568,'sk'],[390,664,'en'],[390,844,'de'],[820,1180,'fr'],[1280,800,'sk']];
const profile=lang=>({v:2,nick:'LandscapeQA',avatar:'av-1',pet:'pet-tinko',uiLang:lang,wordLang:'de',progress:{coins:100,magnifiers:3,specialWins:0,stars:{vianoce:Array(10).fill(3),skola:Array(10).fill(3),'sport-a-pohyb':Array(10).fill(3),special:[1,1,1,1,1,1,1,1,1,0]},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}});
const settings={music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:true};
const germanWords=fs.readdirSync(path.join(root,'content/themes')).flatMap(dir=>{
  const file=path.join(root,'content/themes',dir,'theme.json');
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file)).predmety.map(i=>i.nazov.de):[];
}).sort((a,b)=>b.length-a.length).slice(0,6);
async function inspectLayout(p,w,h,expected){
  const result=await p.evaluate(()=>{
    const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
    const labels=[...document.querySelectorAll('#pills [data-id]')].map(e=>{
      const label=e.querySelector('.lbl'),range=document.createRange(); range.selectNodeContents(label);
      return {box:rect(e),thumb:rect(e.querySelector('.th')),text:range.getBoundingClientRect().toJSON(),word:label.textContent,scroll:label.scrollWidth-label.clientWidth,sz:parseFloat(getComputedStyle(label).fontSize)};
    });
    const pills=document.querySelector('#pills');
    return {scene:rect(document.querySelector('#scene')),pills:rect(pills),scrollH:pills.scrollHeight-pills.clientHeight,scrollW:pills.scrollWidth-pills.clientWidth,labels,more:rect(pills.querySelector('.more')),frameScroll:document.querySelector('#ph').scrollTop};
  });
  assert.equal(result.labels.length,expected);
  assert.ok(result.scene.height>h*.94,'portrait scene height changed');
  assert.ok(result.pills.left>=result.scene.right-.5&&result.pills.right<=w+.5&&result.pills.bottom<=h-2,JSON.stringify(result));
  assert.ok(result.scrollH<=1&&result.scrollW<=1&&result.frameScroll===0,JSON.stringify(result));
  for(const {box,thumb,text,word,sz} of result.labels){
    assert.ok(box.height>=(h<=350?43.9:w<=720?51.9:53.9)&&thumb.width>=(h<=350?37.9:45.9)&&sz>=(h<=350?12.9:15.9),JSON.stringify({box,thumb,text,word,sz}));
    assert.ok(text.left>=thumb.right-1&&text.right<=box.right+1&&text.top>=box.top-1&&text.bottom<=box.bottom+1,JSON.stringify({box,thumb,text,word}));
  }
  for(const [i,a] of result.labels.entries())for(const b of result.labels.slice(i+1)){
    assert.ok(a.box.right<=b.box.left+1||b.box.right<=a.box.left+1||a.box.bottom<=b.box.top+1||b.box.bottom<=a.box.top+1,JSON.stringify({a,b}));
  }
  assert.ok(result.more.bottom<=h-1&&result.more.top>=Math.max(...result.labels.map(l=>l.box.bottom)),JSON.stringify(result));
  return result;
}
async function inspectAdvice(p,lang,w,h){
  const a=p.locator('#landscapeAdvice');
  const strings=JSON.parse(fs.readFileSync(path.join(root,'locales',lang+'.json')));
  assert.equal(await a.locator('p').textContent(),strings.landscapeAdvice);
  assert.equal(await a.locator('button').getAttribute('aria-label'),strings.dismissLandscapeAdvice);
  const box=await a.boundingBox(),close=await a.locator('button').boundingBox(),map=await p.locator('#path').boundingBox(),play=await p.locator('#lvPlay').boundingBox(),hint=await p.locator('#lvHint').boundingBox(),title=await p.locator('#s-levels .shead').boundingBox();
  assert.ok(box&&close&&map&&play&&title);
  assert.ok(box.x>=map.x+map.width&&box.y>=Math.max(title.y+title.height,hint?hint.y+hint.height:0)&&box.y+box.height<=play.y&&box.x+box.width<=w&&box.y+box.height<=h,JSON.stringify({box,map,play,hint,title}));
  assert.ok(close.height>=44&&close.width>=44,JSON.stringify(close));
  const offline=await p.locator('#themeOffline').boundingBox();
  if(offline)assert.ok(box.y+box.height<=offline.y+1,JSON.stringify({box,offline}));
}
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const [w,h,lang] of cases.filter(c=>!process.env.LANDSCAPE_CASE||c.join(",")===process.env.LANDSCAPE_CASE)){
    const land=w>h&&h<600;
    const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:w<1200,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.goto(base+'/seed.html');
    await p.evaluate(([prof,set])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(prof));localStorage.setItem('ultraseek:settings',JSON.stringify(set));},[profile(lang),settings]);
    await p.goto(base+'/hra/');await p.locator('#s-home.on').waitFor();
    assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
    await p.locator('#playBtn').click();
    assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
    await p.locator('[data-t=vianoce]').click();await p.locator('#s-levels.on').waitFor();
    assert.equal(await p.locator('#landscapeAdvice').isVisible(),land);
    if(land){
      await inspectAdvice(p,lang,w,h);
      if(lang==='de'){
        // Rotation without dismissal: the tip disappears in portrait, reappears in landscape.
        await p.setViewportSize({width:h,height:w});
        await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('land'));
        assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
        await p.setViewportSize({width:w,height:h});
        await p.waitForFunction(()=>document.getElementById('ph').classList.contains('land'));
        assert.equal(await p.locator('#landscapeAdvice').isVisible(),true);
      }
      await p.locator('#dismissLandscapeAdvice').click();
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:settings')).landscapeAdviceDismissed),true);
      await p.locator('#s-levels [data-go=s-themes]').click();
      await p.locator('[data-t=special]').click();
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
      await p.locator('#lvPlay').click();await p.locator('#board .pg').nth(2).waitFor({state:'attached'});
      await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
      await p.evaluate(()=>document.fonts.ready);
      assert.equal(await p.locator('#cnt').textContent(),'0/60');
      await inspectLayout(p,w,h,6);
      // Stress the exact six longest words in the game simultaneously, irrespective of random item order.
      const orig=await p.locator('#pills .lbl').allTextContents();
      await p.locator('#pills .lbl').evaluateAll((els,words)=>els.forEach((e,i)=>e.textContent=words[i]),germanWords);
      await inspectLayout(p,w,h,6);
      if(process.env.LANDSCAPE_SCREENSHOTS)await p.screenshot({path:path.join(process.env.LANDSCAPE_SCREENSHOTS,w+'x'+h+'-'+lang+'.png')});
      await p.locator('#pills .lbl').evaluateAll((els,words)=>els.forEach((e,i)=>e.textContent=words[i]),orig);
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
      const target=await p.evaluate(()=>{for(const pill of document.querySelectorAll('#pills [data-id]')){const el=document.querySelector('#board [data-id="'+CSS.escape(pill.dataset.id)+'"]');if(!el)continue;const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(document.elementFromPoint(x,y)?.closest('[data-id]')===el)return {x,y};}return null;});
      assert.ok(target);await p.touchscreen.tap(target.x,target.y);
      await p.waitForFunction(()=>document.querySelector('#cnt b')?.textContent==='1');
      await p.waitForTimeout(800);
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
      await p.locator('#back').click();await p.locator('#leaveGo').click();await p.locator('#s-levels.on').waitFor();
      await p.reload();await p.locator('#s-home.on').waitFor();await p.locator('#playBtn').click();await p.locator('[data-t=vianoce]').click();
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false,'dismissal survives reload');
      await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible'});
      await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
      await inspectLayout(p,w,h,4);
      const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/01-vianoce/scene.json')));
      const targetId=await p.locator('#pills [data-id]').first().getAttribute('data-id'),item=scene.items.find(v=>v.id===targetId),cn=await p.locator('#game canvas').boundingBox();
      await p.touchscreen.tap(cn.x+(item.box[0]+item.box[2])/2/scene.w*cn.width,cn.y+(item.box[1]+item.box[3])/2/scene.h*cn.height);
      await p.waitForFunction(()=>document.querySelector('#cnt b')?.textContent==='1');
    }else{
      await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible'});
      await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
      assert.equal(await p.locator('#landscapeAdvice').isVisible(),false);
      assert.equal(await p.locator('#pills').evaluate(e=>getComputedStyle(e).display),'flex','non-landscape word list unchanged');
      assert.ok(await p.locator('#pills [data-id]').count()===4);
      const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes/01-vianoce/scene.json')));
      const target=await p.locator('#pills [data-id]').first().getAttribute('data-id'),item=scene.items.find(v=>v.id===target),cn=await p.locator('#game canvas').boundingBox();
      const x=cn.x+(item.box[0]+item.box[2])/2/scene.w*cn.width,y=cn.y+(item.box[1]+item.box[3])/2/scene.h*cn.height;
      if(w<1200)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
      await p.waitForFunction(()=>document.querySelector('#cnt b')?.textContent==='1');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS',w+'×'+h,lang,land?'advice, 6 tiles + long German words, touch, dismissal persistence':'no advice, unchanged word list, actual hit');await ctx.close();
  }
  // All five actual translations and accessible dismissal labels.
  for(const lang of langs.filter(l=>!process.env.LANDSCAPE_CASE && !cases.filter(c=>c[0]>c[1]&&c[1]<600).map(c=>c[2]).includes(l))){
    const ctx=await b.newContext({viewport:{width:667,height:375}}),p=await ctx.newPage();
    await p.goto(base+'/seed.html');await p.evaluate(([prof,set])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(prof));localStorage.setItem('ultraseek:settings',JSON.stringify(set));},[profile(lang),settings]);
    await p.goto(base+'/hra/');await p.locator('#s-home.on').waitFor();await p.locator('#playBtn').click();await p.locator('[data-t=vianoce]').click();
    await inspectAdvice(p,lang,667,375);console.log('PASS landscape advice localized',lang);await ctx.close();
  }
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
