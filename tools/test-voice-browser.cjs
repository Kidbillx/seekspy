/** Local browser integration: real MP3 files and simulated local/remote speech voices. No cloud API. */
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const policy = fs.readFileSync(path.join(root, 'web/.htaccess'), 'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const mime = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.webmanifest':'application/manifest+json', '.webp':'image/webp', '.png':'image/png', '.woff2':'font/woff2', '.mp3':'audio/mpeg', '.svg':'image/svg+xml' };
const server = http.createServer((req,res) => {
  const u = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if (u === '/seed.html') return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const base = path.join(root,u.startsWith('/hra/')?'dist':'web');
  const file = path.resolve(base,(u.startsWith('/hra/')?u.slice(5):u.slice(1))||'index.html');
  if (!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Security-Policy':policy,'X-Frame-Options':'SAMEORIGIN','Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
const pass = s=>console.log('PASS',s);
const langs = ['sk','en','de','es','fr'];
const profile={v:2,nick:'VoiceTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'allow'});
  await ctx.addInitScript(()=>{
    const test=window.__voiceTest={audio:[],played:[],spoken:[],voices:[],fail:false};
    const Native=window.Audio; window.Audio=function(url){
      const a=new Native(url);test.audio.push(a.src);
      const play=a.play.bind(a);a.play=()=> test.fail?Promise.reject(new Error('simulated missing MP3')):play().then(()=>{test.played.push(a.src);});return a;
    };
    Object.defineProperty(window,'speechSynthesis',{value:{cancel(){},getVoices(){return test.voices},speak(u){test.spoken.push({text:u.text,lang:u.lang,voice:u.voice?.name,local:u.voice?.localService})}}});
    window.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
  });
  const p=await ctx.newPage();const errors=[],violations=[],external=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Content Security Policy|violates the following/i.test(m.text()))violations.push(m.text())});ctx.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+'/'))external.push(r.url())});
  await p.goto(origin+'/privacy.html');for(const lang of langs){await p.locator(`nav [data-l=${lang}]`).click();await p.locator(`#p-${lang}.on`).waitFor({state:'visible'});assert.equal(await p.locator('html').getAttribute('lang'),lang);assert.ok((await p.locator(`#p-${lang}`).textContent()).includes('3.3'));}pass('updated landing privacy, all five languages under enforced CSP');
  await p.goto(origin+'/seed.html');await p.evaluate(v=>{localStorage.setItem('ultraseek:profile',JSON.stringify(v));localStorage.setItem('ultraseek:settings',JSON.stringify({music:0,sfx:0,voice:90,mute:{},voiceType:'dievca',rate:1,vibration:false,training:true}));},profile);
  await p.goto(origin+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);await p.getByText('Základ hry je uložený offline',{exact:true}).waitFor({timeout:90000});
  await p.locator('#hGear').click();await p.locator('#privacy').click();const iframe=p.frameLocator('iframe');await iframe.locator('#p-sk.on').waitFor({state:'visible'});assert.ok((await iframe.locator('#p-sk').textContent()).includes('3.3'));await p.locator('.polx').click();await p.locator('#resume').click();pass('game privacy iframe and offline shell');
  await p.locator('#playBtn').click();await p.locator('[data-t=vianoce]').click();await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
  for(const lang of langs)for(const voice of ['dievca','chlapec']){
    await p.locator('#gear').click();await p.locator(`#mlangs [data-l=${lang}]`).click();await p.locator(`#hlasy [data-h=${voice}]`).click();await p.locator('#resume').click();
    const before = await p.evaluate(()=>window.__voiceTest.played.length);
    await p.locator('#pills [data-id]').first().click();await p.waitForFunction(n=>window.__voiceTest.played.length>n,before,{timeout:10000});
    const url=await p.evaluate(()=>window.__voiceTest.played.at(-1));assert.ok(url.includes(`/audio/${voice}/${lang}/`)&&url.startsWith(origin));assert.equal(await p.evaluate(()=>window.__voiceTest.spoken.length),0);pass(`actual MP3 played ${lang}/${voice}`);
  }
  await p.evaluate(()=>{window.__voiceTest.fail=true;window.__voiceTest.voices=[{name:'remote',lang:'fr-FR',localService:false},{name:'unknown',lang:'fr-FR'},{name:'wrong-language',lang:'en-GB',localService:true}];});
  await p.locator('#pills [data-id]').first().click();await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.__voiceTest.spoken.length),0);assert.ok(await p.locator('#pills [data-id]').first().isVisible());pass('missing MP3 + no matching local voice: still shows text, no synthesis');
  await p.evaluate(()=>window.__voiceTest.voices.push({name:'local',lang:'fr-FR',localService:true}));await p.locator('#pills [data-id]').first().click();await p.waitForFunction(()=>window.__voiceTest.spoken.length===1);assert.deepEqual(await p.evaluate(()=>{const a=window.__voiceTest.spoken[0];return [a.voice,a.local,a.lang]}),['local',true,'fr-FR']);pass('missing MP3 uses explicit matching local voice only');
  await p.locator('#gear').click();await p.locator('[data-ch=voice] .ico').click();await p.locator('#resume').click();await p.locator('#pills [data-id]').first().click();await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.__voiceTest.spoken.length),1);pass('mute stops fallback');
  await p.locator('#back').click();if(await p.locator('#leaveGo').isVisible())await p.locator('#leaveGo').click();
  for(const viewport of [{width:820,height:1180},{width:1366,height:900}]){await p.setViewportSize(viewport);assert.ok(await p.locator('#lvPlay').isVisible());pass(`map works at ${viewport.width}×${viewport.height}`);}
  assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);assert.deepEqual(external,[]);pass('no page errors, CSP violations or external requests');
  await ctx.close();console.log('ALL VOICE BROWSER CHECKS PASSED');
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
