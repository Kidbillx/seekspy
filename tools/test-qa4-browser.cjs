/** QA 4: zoznam slov Veľkej výzvy na malom mobile, panel s pomôckami na počítači, dotykové plochy aspoň 44 px.
 * Iba lokálne zostavenie: npm run build && node tools/test-qa4-browser.cjs */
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
const targets=(p,sel,where)=>p.evaluate(sel=>sel.flatMap(s=>[...document.querySelectorAll(s)]).filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return[e.id||e.className,Math.round(r.width*10)/10,Math.round(r.height*10)/10]}),sel)
  .then(r=>{assert.ok(r.length,where+': nič na meranie');for(const [n,w,h] of r)assert.ok(w>=43.9&&h>=43.9,`${where} ${n} ${w}×${h}`);});
(async()=>{let b;try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
  const open=async(w,h,prof)=>{const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage();await p.goto(base+'/seed.html');
    if(prof)await p.evaluate(([a,c])=>{localStorage.setItem('ultraseek:profile',JSON.stringify(a));localStorage.setItem('ultraseek:settings',JSON.stringify(c));},[prof,settings]);
    await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);return p;};
  const enter=async(p,t)=>{await click(p,'#playBtn');await click(p,`[data-t="${t}"]`);await click(p,'#lvPlay');await p.waitForFunction(()=>document.querySelectorAll('#pills [data-id]').length>0,null,{timeout:30000});};
  // 1. Šesť slov a „+N“ sú celé na displeji a neprekrývajú ukazovateľ.
  for(const [w,h,lang] of [[320,568,'de'],[360,640,'es'],[390,664,'fr'],[412,760,'de'],[390,844,'de']]){
    const p=await open(w,h,profile(lang));await enter(p,'special');
    for(let i=0;i<8;i++){
      const r=await p.evaluate(()=>{const q=[...document.querySelectorAll('#pills .pill')].map(e=>e.getBoundingClientRect());return{n:q.length,top:Math.min(...q.map(x=>x.top)),bottom:Math.max(...q.map(x=>x.bottom)),prog:document.getElementById('prog').getBoundingClientRect().bottom,h:innerHeight};});
      assert.equal(r.n,7);assert.ok(r.bottom<=r.h,`${lang} ${w}×${h} slová pod okrajom ${r.bottom}`);assert.ok(r.top>=r.prog-1,`${lang} ${w}×${h} slová cez ukazovateľ`);
      await click(p,'#gear');await click(p,'#restart');await p.waitForFunction(()=>document.querySelectorAll('#pills [data-id]').length>0);
    }
    await p.context().close();console.log('PASS',lang,w+'×'+h,'Veľká výzva: 6 slov');
  }
  // 2. +15 s, štít aj lupa vedľa seba bez zalomenia.
  for(const [w,h] of [[1180,820],[1280,800],[1920,1080]])for(const t of ['domov','special']){
    const p=await open(w,h,profile('sk'));await enter(p,t);
    const r=await p.evaluate(()=>{const lines=id=>{const g=document.createRange();g.selectNodeContents(document.getElementById(id));return new Set([...g.getClientRects()].map(x=>Math.round(x.top/8))).size;};return{lines:[lines('tsec'),lines('tplus')],x:['timer','cnt','tplus','shb','mag'].map(i=>{const q=document.getElementById(i).getBoundingClientRect();return[q.left,q.right];})};});
    assert.deepEqual(r.lines,[1,1]);for(let i=1;i<r.x.length;i++)assert.ok(r.x[i][0]>=r.x[i-1][1]-0.5,`${w}×${h} ${t} prekrytie ${i}`);
    await p.context().close();console.log('PASS',w+'×'+h,t,'panel s pomôckami');
  }
  // 3. Dotykové plochy.
  for(const [w,h] of [[320,568],[390,664],[390,844],[844,390]]){
    let p=await open(w,h);await targets(p,['#hlangs .hl'],w+' jazyk');await click(p,'#hlangs .hl');await targets(p,['#profOk'],w+' profil');await p.context().close();
    p=await open(w,h,profile('de',false));await targets(p,['#playBtn','#hGear','#meBtn'],w+' domov');
    await click(p,'#playBtn');await p.waitForTimeout(200);await targets(p,['#tmore'],w+' témy');await click(p,'[data-t=domov]');await click(p,'#lvPlay');
    await p.locator('.tut').waitFor({timeout:30000});await targets(p,['.tut .nx','.tut .skip'],w+' návod');await click(p,'.tut .skip');
    await click(p,'#back');await targets(p,['#leaveStay','#leaveGo'],w+' odchod');await p.context().close();console.log('PASS',w+'×'+h,'dotykové plochy');
  }
}finally{await b?.close();server.close();server.closeAllConnections();}})().catch(e=>{console.error(e);process.exitCode=1;});
