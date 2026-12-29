/** Actual browser regression for 60/60 Grand Challenge with the largest three-theme pool. Local release only. */
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist');
const csp = fs.readFileSync(path.join(root, 'web/.htaccess'), 'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.webp':'image/webp', '.woff2':'font/woff2', '.mp3':'audio/mpeg', '.svg':'image/svg+xml' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  if (u === '/seed.html') return res.writeHead(200, {'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const file = path.resolve(dist, u.startsWith('/hra/') ? (u.slice(5) || 'index.html') : 'missing');
  if (!file.startsWith(dist + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type':types[path.extname(file)] || 'application/octet-stream', 'Content-Security-Policy':csp, 'Cache-Control':'no-store', 'Content-Length':fs.statSync(file).size });
  fs.createReadStream(file).pipe(res);
});
const profile = {v:2,nick:'BoardQA',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{skola:Array(10).fill(3),domov:Array(10).fill(3),'mesto-a-doprava':Array(10).fill(3),special:[1,1,1,1,1,1,1,1,1,0]},pets:['pet-tinko','pet-lia','pet-mimi','pet-rolo'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
const settings={music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:false};
let browser;
(async()=>{
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base=process.env.CHALLENGE_DEV_URL || 'http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const ctx=await browser.newContext({viewport:{width:390,height:664},hasTouch:true,serviceWorkers:'block'}), p=await ctx.newPage();
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(({profile,settings})=>{if(location.origin.startsWith('http://127.0.0.1:')&&!localStorage.getItem('ultraseek:profile')){localStorage.setItem('ultraseek:profile',JSON.stringify(profile));localStorage.setItem('ultraseek:settings',JSON.stringify(settings));}},{profile,settings});
    await p.goto(base+(process.env.CHALLENGE_DEV_URL?'/':'/hra/'));
    await p.locator('#s-home.on').waitFor();
    await p.locator('#playBtn').tap();await p.locator('[data-t=special]').tap();await p.locator('#lvPlay').tap();
    await p.locator('#board .pg').nth(2).waitFor({state:'attached'});
    await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
    assert.equal(await p.locator('#cnt').textContent(),'0/60');
    const pages = await p.locator('#board .pg').evaluateAll(pg=>pg.map(e=>({all:[...e.querySelectorAll('[data-id]')].map(t=>t.dataset.id),big:e.querySelectorAll('.bb').length,decoded:[...e.querySelectorAll('img')].every(im=>im.complete&&im.naturalWidth>0)})));
    await p.evaluate(()=>{window.__boardTouches=[]; for(const type of ['pointerdown','pointerup','pointercancel','touchstart','touchend','click'])document.addEventListener(type,e=>window.__boardTouches.push({type,x:e.clientX??e.changedTouches?.[0]?.clientX,y:e.clientY??e.changedTouches?.[0]?.clientY,target:e.target.closest?.('[data-id]')?.dataset.id||e.target.id||e.target.className}),true)});
    assert.deepEqual(pages.map(pg=>pg.all.length),[20,20,20]);assert.deepEqual(pages.map(pg=>pg.big),[3,0,3]);
    assert.equal(new Set(pages.flatMap(pg=>pg.all)).size,60);assert.ok(pages.every(pg=>pg.decoded));
    for (let found=0;found<60;found++) {
      // Wait for the real pill replacement (650 ms) and any card positioning transition.
      // On the last hit of each page there is also a 450 ms auto-scroll transition.
      if (found) await p.waitForTimeout(found===20||found===40?1300:720);
      // Actual touch target (never click outside the visible scene or on a word card).
      const point=await (await p.waitForFunction(()=>{
        if([document.querySelector('#board'),document.querySelector('#wcard')].some(el=>el.getAnimations().some(a=>a.playState==='running')))return false;
        for(const pill of document.querySelectorAll('#pills [data-id]:not(.done)')){
          const el=document.querySelector(`#board [data-id="${CSS.escape(pill.dataset.id)}"]:not(.gone)`);if(!el)continue;
          const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
          // Chromium's touch target adjustment can choose a nearby interactive card.
          const card=document.querySelector('#wcard.on')?.getBoundingClientRect();
          if(card&&x>=card.left-24&&x<=card.right+24&&y>=card.top-24&&y<=card.bottom+24)continue;
          if(document.elementFromPoint(x,y)?.closest('[data-id]')===el)return {x,y,id:pill.dataset.id};
        }
        return false;
      },null,{timeout:8000})).jsonValue();
      await p.touchscreen.tap(point.x,point.y);
      try { await p.waitForFunction(n=>Number(document.querySelector('#cnt b')?.textContent)===n,found+1,{timeout:5000}); } catch (e) {
        console.warn('FAILED touch',point,'expected',found+1,await p.evaluate(({x,y})=>({cnt:document.querySelector('#cnt')?.textContent,time:document.querySelector('#tsec')?.textContent,ph:document.querySelector('#ph')?.className,pills:[...document.querySelectorAll('#pills [data-id]')].map(e=>[e.dataset.id,e.className]),hit:document.elementFromPoint(x,y)?.outerHTML?.slice(0,200),board:document.querySelector('#board').style.transform,tutorial:!!document.querySelector('.tut'),touches:window.__boardTouches.slice(-12)}),point));throw e;
      }
      if((found+1)%20===0) console.log('PASS board', found+1+'/60');
    }
    await p.locator('#over.on').waitFor();
    const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:profile')));
    assert.equal(saved.progress.stars.special[9],3);assert.equal(saved.progress.specialWins,1);assert.ok(saved.progress.pets.includes('pet-rexo'));
    assert.deepEqual(errors,[]);
    console.log('PASS actual touch completion 60/60, 3 stars and Rex reward at 390×664');
    await ctx.close();
  } finally {await browser?.close();server.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
