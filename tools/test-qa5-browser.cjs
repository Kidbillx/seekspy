/** Nízke body zo 4. kola: návod po otočení a naležato, profil naležato, názvy tlačidiel jazyka, obrazovka odmeny.
 * Iba lokálne zostavenie: npm run build && node tools/test-qa5-browser.cjs */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
const themes=JSON.parse(fs.readFileSync(path.join(root,'content/catalog/themes.json'))).themes.map(t=>t.id);
const profile=(lang,tutorialDone=true)=>({v:2,nick:'QA4',avatar:'av-1',pet:'pet-tinko',uiLang:lang,wordLang:lang,progress:{coins:1234,magnifiers:12,specialWins:0,stars:Object.fromEntries(themes.map(t=>[t,Array(10).fill(3)])),pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{time:1,shield:1},equipped:{},tutorialDone,lastFirst:{}});
const settings={music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:false};
const click=(p,s)=>p.locator(s).first().evaluate(e=>e.click());
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
  const open=async(w,h,prof)=>{const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage();await p.goto(base+'/seed.html');
    if(prof)await p.evaluate(([a,c])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(a));localStorage.setItem('ultraseek:settings',JSON.stringify(c));},[prof,settings]);
    await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);return p;};
  const enter=async(p,t)=>{await click(p,'#playBtn');await click(p,`[data-t="${t}"]`);await click(p,'#lvPlay');await p.waitForFunction(()=>document.querySelectorAll('#pills [data-id]').length>0,null,{timeout:30000});};
  const box=(p,s)=>p.locator(s).first().evaluate(e=>{const r=e.getBoundingClientRect();return{l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height};});
  const hit=(a,c)=>a.l<c.r-1&&c.l<a.r-1&&a.t<c.b-1&&c.t<a.b-1;
  const around=(s,e,m)=>{for(const k of ['l','t','r','b'])assert.ok(Math.abs(s[k]-e[k])<12,`${m}: zvýraznenie mimo (${k} ${s[k]} / ${e[k]})`);};
  const ids=['pills','scene','timer','mag','prog'];
  // 1. Návod: zvýraznenie sedí po otočení, bublina nezakrýva ukazovaný prvok a text hovorí správnu stranu.
  for(const [w,h,lang] of [[568,320,'de'],[667,375,'fr'],[844,390,'es'],[1280,800,'sk']]){
    const p=await open(w,h,profile(lang,false));await enter(p,'domov');await p.locator('.tut').waitFor({timeout:30000});
    const L=JSON.parse(fs.readFileSync(path.join(root,`locales/${lang}.json`)));
    for(let i=0;i<5;i++){await p.waitForTimeout(450);const e=await box(p,'#'+ids[i]),c=await box(p,'.tut .bub');around(await box(p,'.tut .spot'),e,w+' krok '+(i+1));
      assert.ok(!hit(c,e),`${w}×${h} bublina zakrýva ${ids[i]}`);assert.ok(!hit(c,await box(p,'.tut .skip')),w+' bublina cez Preskočiť');assert.ok(c.t>=0&&c.b<=h&&c.l>=0&&c.r<=w,w+' bublina mimo displeja');
      if(!i)assert.equal(await p.locator('.tut .txt').textContent(),L.tut1r.replace('{p}','Tinko'));if(i<4)await click(p,'.tut .nx');}
    await p.context().close();console.log('PASS',lang,w+'×'+h,'návod vedľa seba');
  }
  {const p=await open(390,844,profile('sk',false));await enter(p,'domov');await p.locator('.tut').waitFor({timeout:30000});
    assert.match(await p.locator('.tut .txt').textContent(),/Dole/);
    for(let i=0;i<5;i++){for(const [w,h] of [[844,390],[390,844]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(700);around(await box(p,'.tut .spot'),await box(p,'#'+ids[i]),`otočenie ${w}×${h} krok ${i+1}`);
        if(!i)assert.match(await p.locator('.tut .txt').textContent(),w>h?/Vpravo/:/Dole/);}if(i<4)await click(p,'.tut .nx');}
    await p.context().close();console.log('PASS otočenie počas návodu');}
  // 2. Profil naležato: Hotovo aj všetkých 11 avatarov je na displeji bez posúvania.
  for(const [w,h] of [[568,320],[667,375],[812,375],[844,390]]){
    const p=await open(w,h);await click(p,'#hlangs .hl');await p.locator('#nick').fill('Testik');await p.waitForTimeout(200);
    const r=await p.evaluate(()=>[...document.querySelectorAll('#avs .av,#profOk')].map(e=>{const q=e.getBoundingClientRect();return[q.top,q.bottom,q.left,q.right,q.width,q.height];}));
    assert.equal(r.length,12);for(const q of r){assert.ok(q[0]>=0&&q[1]<=h&&q[2]>=0&&q[3]<=w,w+' mimo displeja '+q);assert.ok(q[4]>=43.9&&q[5]>=43.9,w+' malý cieľ '+q);}
    assert.equal(await p.locator('#profBack').isVisible(),false);
    await click(p,'#avs .av:nth-child(7)');await click(p,'#profOk');await p.locator('#s-home.on').waitFor();await p.context().close();console.log('PASS',w+'×'+h,'profil naležato');
  }
  // 3. Prístupný názov tlačidiel jazyka obsahuje viditeľnú skratku.
  for(const lang of ['sk','en','de','es','fr']){const p=await open(390,844,profile(lang));await click(p,'#hGear');
    const r=await p.evaluate(()=>[...document.querySelectorAll('#ulangs button,#mlangs button,#bubbleLangs button')].map(b=>[b.textContent.trim(),b.getAttribute('aria-label')||b.textContent]));
    assert.equal(r.length,15);for(const [t,n] of r)assert.ok(n.startsWith(t),`${lang} ${t} / ${n}`);await p.context().close();}
  console.log('PASS názvy tlačidiel jazyka');
  // 4. Odmena: maznáčik ani pri poskočení nezasiahne do nadpisu.
  // Postupne: level má 60 s a tri naraz by v pomalom prostredí nestihli čas.
  for(const [id,w,h] of [['vianoce',390,844],['dovolenka-pri-mori',320,568],['vianoce',1280,800]]){
    const pr=profile('sk');pr.progress.stars[id]=[3,3,3,3,3,3,3,3,3,0];const entry=JSON.parse(fs.readFileSync(path.join(root,'content/catalog/themes.json'))).themes.find(t=>t.id===id);
    const sc=JSON.parse(fs.readFileSync(path.join(root,'content/themes',entry.folder,'scene.json'))),items=sc.predmety||sc.items||sc.objects;pr.progress.pets=[];pr.pet='pet-lia';
    const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,serviceWorkers:'block'}),p=await ctx.newPage();await p.goto(base+'/seed.html');
    await p.evaluate(([a,c])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(a));localStorage.setItem('ultraseek:settings',JSON.stringify(c));},[pr,settings]);
    await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);await enter(p,id);
    await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused')&&document.querySelector('#game canvas'),null,{timeout:40000});
    await p.evaluate(()=>{window.gaps=[];const f=()=>{const i=document.querySelector('#card .petwin img'),t=document.querySelector('#card h2');if(i&&t&&document.getElementById('over').classList.contains('on')&&i.complete&&i.naturalWidth){const g=document.createRange();g.selectNodeContents(t);window.gaps.push(i.getBoundingClientRect().top-g.getBoundingClientRect().bottom);}requestAnimationFrame(f);};f();});
    for(const t0=Date.now();Date.now()-t0<55000;){const s=await p.evaluate(()=>({id:document.querySelector('#pills [data-id]:not(.done)')?.dataset.id,over:document.getElementById('over').classList.contains('on')}));if(s.over)break;if(!s.id){await p.waitForTimeout(80);continue;}
      const it=Array.isArray(items)?items.find(i=>i.id===s.id):items[s.id],q=await p.locator('#game canvas').boundingBox();await p.evaluate(()=>{const c=document.getElementById('wcard');c.classList.remove('on');c.style.pointerEvents='none';});
      await p.mouse.click(q.x+(it.box[0]+it.box[2])/2/sc.w*q.width,q.y+(it.box[1]+it.box[3])/2/sc.h*q.height);await p.waitForTimeout(700);}
    await p.waitForTimeout(3200);const r=await p.evaluate(()=>({n:window.gaps.length,min:Math.min(...window.gaps),why:document.querySelector('#card .why')?.textContent}));
    if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/win-${id}-${w}.png`});
    assert.ok(r.n>20,id+' odmena sa neukázala: '+await p.locator('#card').innerText());assert.ok(r.min>=-4,`${id} ${w} maznáčik cez nadpis ${r.min}`);assert.match(r.why,/3 nové ★/);await ctx.close();console.log('PASS',id,w+'×'+h,'odmena, medzera',Math.round(r.min));
  }
}finally{await b?.close();server.close();server.closeAllConnections();}})().catch(e=>{console.error(e);process.exitCode=1;});
