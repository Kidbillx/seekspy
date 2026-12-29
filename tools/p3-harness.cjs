/** Spoločný základ testov nových obrazoviek: lokálny dist na /hra/ s CSP z web/.htaccess a oddelený testovací profil. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
  const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname),file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
});
const themes={};for(const d of fs.readdirSync(path.join(root,'content/themes')).sort()){const r=f=>JSON.parse(fs.readFileSync(path.join(root,'content/themes',d,f)));const t=r('theme.json');themes[t.id]={ids:t.predmety.map(i=>i.id),items:t.predmety,scene:r('scene.json')};}
const day=new Date().toLocaleDateString('sv-SE');
const first=['vianoce-darcek','vianoce-sane','vianoce-stromcek','vianoce-ciapka','vianoce-pernik'];
/** counts: koľko slov je objavených v ktorej téme. */
function found(counts){return Object.entries(counts).flatMap(([t,n])=>(t==='vianoce'?[...first,...themes[t].ids.filter(i=>!first.includes(i))]:themes[t].ids).slice(0,n));}
const REF={vianoce:18,halloween:14,skola:10,domov:6}, DICT={vianoce:5,halloween:20,skola:17,domov:6};
const ALL=Object.fromEntries(Object.keys(themes).map(k=>[k,20]));
function profile(o={}){return{v:2,nick:'kid',avatar:'av-11',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:27,magnifiers:5,specialWins:0,stars:{vianoce:[3,3,3]},pets:['pet-tinko'],lastDailyBonus:day},inventory:{},equipped:{},tutorialDone:true,lastFirst:{},
  learn:{v:1,since:day,migrated:false,found:found(REF),review:{},asked:50,right:43,playMs:32*60000,dict:{theme:'vianoce',top:0}},...o};}
let b,base;
async function start(){await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});return b;}
async function stop(){await b?.close();server.close();}
async function open(w,h,{p:prof=profile(),settings={music:0,sfx:0,voice:0},dpr=1,sw='block',touch=w<1300,init}={}){
  const ctx=await b.newContext({viewport:{width:w,height:h},hasTouch:touch,serviceWorkers:sw,deviceScaleFactor:dpr}),p=await ctx.newPage();p.errors=[];
  p.on('pageerror',e=>p.errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/Content Security|Refused/.test(m.text()))p.errors.push(m.text());});
  if(init)await p.addInitScript(init);
  if(prof)await p.addInitScript(([a,s])=>{if(!localStorage.getItem('ultraseek:profile')&&!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('ultraseek:profile',a);localStorage.setItem('ultraseek:settings',s);}},[typeof prof==='string'?prof:JSON.stringify(prof),JSON.stringify(settings)]);
  await p.goto(base+'/hra/');await p.locator(prof?'#s-home.on':'#hello.on').waitFor();await p.evaluate(()=>document.fonts.ready);
  p.press=s=>touch?p.locator(s).first().tap():p.locator(s).first().click();
  p.saved=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:profile')));
  return p;
}
const settle=p=>p.waitForFunction(()=>[...document.querySelectorAll('.scr.on img')].every(i=>i.complete||i.loading==='lazy')).then(()=>p.waitForTimeout(150));
/** Prejde na obrazovku tak, ako hráč. */
async function goTo(p,id){
  const steps={'s-home':[],'s-me':['#meBtn'],'s-dict':['#dictBtn'],'s-word':['#dictBtn','.wo'],'s-parents':['#meBtn','#pReport'],'s-review':['#meBtn','#pReport','#rReview'],'s-practice':['#dictBtn','#dPractice']}[id];
  const ids={'#meBtn':'s-me','#pReport':'s-parents','#dictBtn':'s-dict','.wo':'s-word','#rReview':'s-review','#dPractice':'s-practice'};
  for(const s of steps){await p.press((s==='#pReport'||s==='#rReview'||s==='#dPractice'||s==='.wo'?'.scr.on ':'')+s);await p.locator('#'+ids[s]+'.on').waitFor();await p.waitForTimeout(470);} // rýchle druhé ťuknutie hra zámerne ignoruje
  await settle(p);
}
module.exports={start,stop,open,goTo,settle,profile,found,themes,REF,DICT,ALL,root,day,base:()=>base};
