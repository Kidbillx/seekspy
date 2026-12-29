/** Karta slova neblokuje hľadanie, načítavanie nie je pauza, okno výhry nezostane nad mapou. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
});
const scenes={},dirs=fs.readdirSync(path.join(root,'content/themes'));
for(const d of dirs){const r=f=>JSON.parse(fs.readFileSync(path.join(root,'content/themes',d,f)));scenes[r('theme.json').id]=r('scene.json');}
const nine=Array(9).fill(3).concat(0),day=new Date().toLocaleDateString('sv-SE');
let b,base;
async function open(w,h,{sw='block',slow=0,stars=null,uiLang='sk'}={}){
  const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:w<1300,serviceWorkers:sw}),p=await ctx.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  const st=stars??Object.fromEntries(Object.keys(scenes).map(k=>[k,nine]));
  await p.addInitScript(v=>{if(!localStorage.getItem('ultraseek:profile')){localStorage.setItem('ultraseek:profile',v);localStorage.setItem('ultraseek:settings',JSON.stringify({music:0,sfx:0,voice:0}))}},
    JSON.stringify({v:2,nick:'QaSix',avatar:'av-1',pet:'pet-tinko',uiLang,wordLang:'sk',progress:{coins:0,magnifiers:3,specialWins:0,stars:st,pets:['pet-tinko'],lastDailyBonus:day},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}}));
  if(slow)await p.route('**/assets/PictureScene*',async r=>{await new Promise(z=>setTimeout(z,slow));await r.continue();});
  await p.goto(base+'/hra/');await p.locator('#s-home.on').waitFor();p.press=s=>w<1300?p.locator(s).first().tap():p.locator(s).first().click();
  p.at=(x,y)=>w<1300?p.touchscreen.tap(x,y):p.mouse.click(x,y);return p;
}
const go=async(p,id)=>{await p.press('#playBtn');await p.locator(`[data-t="${id}"]`).scrollIntoViewIfNeeded();await p.press(`[data-t="${id}"]`);await p.press('#lvPlay');};
const playing=p=>p.waitForFunction(()=>document.querySelector('#game canvas,#board [data-id]')&&!document.querySelector('.scr.on,.over.on')&&!/loading|introing|paused/.test(document.getElementById('ph').className)&&!document.getElementById('intro').classList.contains('on'));
const pills=p=>p.$$eval('#pills [data-id]:not(.done)',e=>e.map(x=>x.dataset.id));
const cnt=async p=>+(await p.locator('#cnt b').textContent());
async function pos(p,id,item){
  if(id==='special')return p.evaluate(i=>{const r=[...document.querySelectorAll('#board [data-id]')].find(e=>e.dataset.id===i).getBoundingClientRect();return[r.x+r.width/2,r.y+r.height/2]},item);
  const sc=scenes[id],i=sc.items.find(v=>v.id===item),c=await p.locator('#game canvas').boundingBox();return[c.x+(i.box[0]+i.box[2])/2/sc.w*c.width,c.y+(i.box[1]+i.box[3])/2/sc.h*c.height];
}
/** Po každom náleze ťukne na hľadaný predmet pod kartou, ak tam nejaký je. */
async function card(id,w,h,rounds=6){
  const p=await open(w,h,id==='special'?{stars:{...Object.fromEntries(Object.keys(scenes).map(k=>[k,Array(10).fill(3)])),special:nine}}:{});await go(p,id);await playing(p);let covered=0,aside=0,repeats=0;
  for(let k=0;k<rounds;k++){
    const first=(await pills(p))[0];await p.at(...await pos(p,id,first));await p.waitForTimeout(750);
    const beside=await p.locator('#wcard').evaluate(e=>e.parentElement.id==='wside');if(beside)aside++;
    for(const i of await pills(p)){
      const [x,y]=await pos(p,id,i);if(!await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('#wcard'),[x,y]))continue;
      const a=await cnt(p);await p.at(x,y);await p.waitForTimeout(100);assert.equal(await cnt(p),a+1,`${id} ${w}x${h}: ${i} pod kartou`);covered++;break;
    }
    await p.waitForTimeout(2500);
    if(k===0){ // ťuk na samotnú kartu (bez predmetu) nie je chyba
      await p.at(...await pos(p,id,(await pills(p))[0]));await p.waitForTimeout(300);const r=await p.locator('#wcard').boundingBox(),a=await cnt(p);await p.at(r.x+4,r.y+r.height/2);await p.waitForTimeout(100);if(await cnt(p)===a)repeats++;assert.ok(!await p.locator('#lock.on').count());await p.waitForTimeout(2300);
    }
  }
  if(process.env.SHOTS){await p.at(...await pos(p,id,(await pills(p))[0]));await p.waitForTimeout(500);await p.screenshot({path:path.join(process.env.SHOTS,`q6-${id}-${w}x${h}.png`)});}
  assert.deepEqual(p.errors,[]);await p.context().close();console.log('PASS karta',id,w+'x'+h,'vedľa obrázka',aside+'/'+rounds,'nájdené pod kartou',covered);return{covered,aside};
}
async function loading(uiLang){
  const p=await open(390,844,{slow:10000,uiLang});await go(p,'vianoce');await p.waitForTimeout(600);
  const L=JSON.parse(fs.readFileSync(path.join(root,'locales',uiLang+'.json')));
  assert.ok(await p.locator('#lvload').isVisible());assert.ok(!await p.locator('#pause').isVisible());assert.match(await p.locator('#lvload').innerText(),new RegExp(L.loadingPic.slice(0,8)));
  await p.press('#timer');await p.press('#timer');assert.ok(await p.locator('#lvload').isVisible());assert.equal(await p.locator('#tsec').textContent(),'60 s');
  await p.waitForTimeout(8200);assert.equal(await p.locator('#lvloadSlow').textContent(),L.loadingSlow);if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,`q6-load-${uiLang}.png`)});
  await playing(p);assert.ok(!await p.locator('#lvload').isVisible());await p.press('#timer');assert.ok(await p.locator('#pause').isVisible());await p.press('#plb');
  await p.context().close();
  const q=await open(390,844,{slow:4000,uiLang});await go(q,'vianoce');await q.waitForTimeout(400);await q.press('#back');await q.press('#leaveGo');await q.locator('#s-levels.on').waitFor();await q.waitForTimeout(4500);assert.ok(!await q.locator('#lvload').isVisible());assert.ok(await q.locator('#s-levels.on').count());await q.context().close();
  console.log('PASS načítavanie',uiLang);
}
async function offline(){
  const p=await open(390,844,{sw:'allow',stars:{}});await go(p,'vianoce');await playing(p);await p.context().setOffline(true);
  for(let i=0;i<30&&!await p.locator('#over.on').count();i++){const l=await pills(p);if(l.length)await p.at(...await pos(p,'vianoce',l[0]));await p.waitForTimeout(700);}
  await p.waitForTimeout(500);await p.press('#nextLv');await p.waitForTimeout(1500);
  if(await p.locator('#s-levels.on').count()){assert.equal(await p.locator('#over.on').count(),0);assert.ok(await p.locator('.toast.on').count());await p.press('#s-levels [data-go]');await p.locator('#s-themes.on').waitFor();console.log('PASS okno výhry sa po zlyhaní zavrie');}
  else throw Error('Téma bola už uložená offline, scenár sa neoveril');
  await p.context().close();
}
(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
  const only=process.argv[2];
  if(!only||only==='portrait'){let n=0;for(const id of ['skola','domov'])n+=(await card(id,360,800,5)).covered;assert.ok(n>0,'žiadny predmet pod kartou');}
  if(!only||only==='side'){for(const [w,h] of [[844,390],[800,360],[1366,768]])assert.equal((await card('skola',w,h,3)).aside,3);}
  if(!only||only==='special'){await card('special',390,844,5);await card('special',844,390,3);}
  if(!only||only==='loading'){await loading('sk');await loading('de');}
  if(!only||only==='offline')await offline();
  console.log('OK');
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
