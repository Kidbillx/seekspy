/** Jazyk webu a hry: každá dvojica, nový aj existujúci hráč. Beží len lokálne nad web/ a dist/. */
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(root,'dist')),web=path.join(root,'web');
const LG=['sk','en','de','es','fr'],dict=Object.fromEntries(LG.map(l=>[l,JSON.parse(fs.readFileSync(path.join(root,'locales',l+'.json')))]));
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
const csp=fs.readFileSync(path.join(web,'.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const server=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname),g=u.startsWith('/hra/'),b=g?dist:web,f=path.resolve(b,(g?u.slice(5):u.slice(1))||'index.html');
 if(!f.startsWith(b+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return r.writeHead(404).end();
 r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Content-Security-Policy':csp});fs.createReadStream(f).pipe(r)});
const errors=[];
(async()=>{let b;try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const O='http://127.0.0.1:'+server.address().port;
 b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const open=async locale=>{const c=await b.newContext({locale,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return p};
 const ready=p=>p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length>0,null,{timeout:30000});
 const lang=p=>p.evaluate(()=>document.documentElement.lang);
 const home=p=>p.goto(O+'/',{waitUntil:'domcontentloaded'}),pick=(p,l)=>p.locator(`.langs [data-l=${l}]`).click();
 const play=async p=>{await p.locator('.cta .btn').click();await p.waitForURL('**/hra/');await ready(p)};
 const direct=async p=>{await p.goto(O+'/hra/');await ready(p)};
 const profile=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:profile')));
 const shows=async(p,l,why)=>{assert.equal(await lang(p),l,why);assert.equal((await p.locator('#playBtn').textContent()).trim(),dict[l].play,why)};
 let saved;
 // Nový hráč: okno s jazykmi sa neukáže a celá hra vrátane slovíčok je v jazyku webu.
 await Promise.all(LG.map(async w=>{const p=await open('pl-PL');await home(p);assert.equal(await lang(p),'en','základ je angličtina');
  await pick(p,w);await play(p);assert.ok(!await p.locator('#hello').isVisible(),w+' bez okna jazykov');assert.equal(await lang(p),w);
  await p.locator('#nick').fill('Testik');await p.locator('#profOk').click();await p.waitForFunction(()=>localStorage.getItem('ultraseek:profile'));
  await shows(p,w,'nový '+w);const s=await profile(p);assert.deepEqual([s.uiLang,s.wordLang],[w,w]);if(w==='sk')saved=s;await p.context().close()}));
 // Existujúci hráč: 5 × 5 × 5 je pravidlo v tests/lang.test.ts, tu ide každá dvojica web × hra cez skutočné stránky.
 await Promise.all(LG.map(async w=>{const p=await open('sk-SK');for(const u of LG){
  await home(p);const word=LG[(LG.indexOf(u)+2)%5];
  await p.evaluate(s=>{localStorage.clear();localStorage.setItem('ultraseek:profile',JSON.stringify(s))},{...saved,uiLang:u,wordLang:word});
  await p.reload({waitUntil:'domcontentloaded'});assert.equal(await lang(p),u,'web bez voľby ide podľa profilu');
  await pick(p,w);await play(p);await shows(p,w,`web ${w}, profil ${u}`);const s=await profile(p);
  assert.deepEqual([s.uiLang,s.wordLang,s.nick,s.progress.stars],[w,word,saved.nick,saved.progress.stars]);
 }await p.context().close()}));
 // Zmena v hre: uloží sa do profilu, prežije priamy vstup aj cestu cez web a web sa prepne tiež.
 {const p=await open('en-US');await home(p);await p.evaluate(s=>localStorage.setItem('ultraseek:profile',JSON.stringify(s)),saved);
  await p.goto(O+'/#es');await p.reload();assert.equal(await lang(p),'es','odkaz s jazykom');await play(p);await shows(p,'es','odkaz');
  await p.evaluate(()=>{document.querySelector('#hGear').click();document.querySelector('#ulangs [data-u=de]').click()});
  const s=await profile(p);assert.deepEqual([s.uiLang,s.wordLang],['de','sk']);
  await direct(p);await shows(p,'de','priamy vstup');
  await p.goBack({waitUntil:'load'});await p.waitForTimeout(300);if(!p.url().endsWith('/hra/'))assert.equal(await lang(p),'de','Späť na web');
  await home(p);assert.equal(await lang(p),'de','web po zmene v hre');await play(p);await shows(p,'de','znova cez web');await p.context().close();}
 // Bez voľby: web aj hra podľa prehliadača, inak angličtina. Priamy vstup nového hráča si jazyk vyberá v hre.
 for(const [loc,l] of [['sk-SK','sk'],['cs-CZ','en'],['de-AT','de'],['es-MX','es'],['fr-FR','fr'],['hu-HU','en']]){
  const p=await open(loc);await direct(p);assert.equal(await lang(p),l,'hra '+loc);assert.ok(await p.locator('#hello').isVisible());
  await home(p);assert.equal(await lang(p),l,'web '+loc);await play(p);assert.equal(await lang(p),l);assert.ok(!await p.locator('#hello').isVisible());await p.context().close();}
 assert.deepEqual(errors,[]);console.log('PASS language: 5 new, 25 existing, in-game change, 6 browser languages');
 }finally{await b?.close();server.close()}})().catch(e=>{console.error(e);process.exit(1)});
