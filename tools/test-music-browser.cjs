/** Real Web Audio integration with existing MP3s. GC probe counts reachable
 * decoded AudioBuffers (not total browser/process RAM). No player data or network deployment.
 * CHROMIUM_EXECUTABLE=... node tools/test-music-browser.cjs [dist] [baseline]
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.resolve(process.argv[2]||path.join(root,'dist')),baseline=process.argv[3]==='baseline';
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
 const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
 if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-cache','Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/catalog/themes.json'))).themes;
const profile={v:2,nick:'MusicTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:Object.fromEntries(catalog.slice(0,3).map(t=>[t.id,Array(10).fill(3)])),pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
const pass=s=>console.log('PASS',s);
async function open(b,base,workers='block'){
 const ctx=await b.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:workers});
 await ctx.addInitScript(()=>{
  const probe=window.musicProbe={refs:[],nodes:[],peak:0,master:null,context:null};
  const decode=AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData=function(...args){
    probe.context=this;
    const promise=decode.apply(this,args);
    promise.then(buffer=>probe.refs.push({ref:new WeakRef(buffer),bytes:buffer.length*buffer.numberOfChannels*4,rate:buffer.sampleRate}),()=>{});
    return promise;
  };
  const makeGain=AudioContext.prototype.createGain;
  AudioContext.prototype.createGain=function(...args){const node=makeGain.apply(this,args);if(!probe.master)probe.master=node;return node;};
  const make=AudioContext.prototype.createBufferSource;
  AudioContext.prototype.createBufferSource=function(...args){
    const src=make.apply(this,args),record={active:false,bytes:0,loop:false,disconnected:false};
    const start=src.start.bind(src),disconnect=src.disconnect.bind(src);
    src.start=(...a)=>{const r=start(...a);record.active=true;record.loop=src.loop;record.bytes=src.buffer.length*src.buffer.numberOfChannels*4;probe.nodes.push(record);probe.peak=Math.max(probe.peak,probe.nodes.filter(n=>n.active).length);return r;};
    src.addEventListener('ended',()=>record.active=false,{once:true});
    src.disconnect=(...a)=>{const r=disconnect(...a);record.active=false;record.disconnected=true;return r;};
    return src;
  };
 });
 const p=await ctx.newPage(),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(/Content Security Policy|violates the following/i.test(m.text()))errors.push(m.text())});ctx.on('request',r=>{if(r.url().includes('/music/'))requests.push(r.url())});
 await p.goto(base+'/seed.html');await p.evaluate(v=>{localStorage.setItem('ultraseek:profile',JSON.stringify(v));localStorage.setItem('ultraseek:settings',JSON.stringify({music:40,sfx:80,voice:90,mute:{},voiceType:'dievca',rate:1,vibration:false,training:true}));},profile);await p.goto(base+'/hra/');await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
 if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').tap();
 await p.locator('#playBtn').tap();await p.waitForFunction(()=>musicProbe.nodes.length>=1);
 return {ctx,p,errors,requests};
}
const goMap=async(p,id)=>{await p.locator(`[data-t="${id}"]`).click();await p.locator('#s-levels.on').waitFor({state:'visible'});};
const back=async p=>{await p.locator('#s-levels [data-go=s-themes]').click();await p.locator('#s-themes.on').waitFor({state:'visible'});};
const count=p=>p.evaluate(()=>musicProbe.nodes.length);
async function measure(b,base) {
 const {ctx,p,errors,requests}=await open(b,base);
 // First (Vianoce) is already looping after the first click. Visit every other theme.
 for(const t of catalog.filter(t=>t.id!=='vianoce')){
  const old=await count(p);
  await goMap(p,t.id);await p.waitForFunction(n=>musicProbe.nodes.length>n,old,{timeout:15000});
  assert.ok(requests.some(url=>url.endsWith('/'+t.music)));await back(p);
 }
 await p.waitForTimeout(1700);
 const cdp=await ctx.newCDPSession(p);
 await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(250);await cdp.send('HeapProfiler.collectGarbage');
 const stats=await p.evaluate(()=>{const live=musicProbe.refs.filter(r=>r.ref.deref()!==undefined);return{decoded:musicProbe.refs.length,allBytes:musicProbe.refs.reduce((s,r)=>s+r.bytes,0),retained:live.length,retainedBytes:live.reduce((s,r)=>s+r.bytes,0),sampleRate:musicProbe.refs[0]?.rate,playing:musicProbe.nodes.filter(n=>n.active).length,activeBytes:musicProbe.nodes.filter(n=>n.active).reduce((s,n)=>s+n.bytes,0),peak:musicProbe.peak,allLoop:musicProbe.nodes.every(n=>n.loop),contextState:musicProbe.context.state,master:musicProbe.master.gain.value};});
 console.log('PCM',JSON.stringify(stats));assert.equal(stats.decoded,catalog.length);assert.equal(stats.playing,1);assert.equal(stats.allLoop,true);assert.equal(stats.contextState,'running');assert.ok(Math.abs(stats.master-0.2)<0.001);
 if(baseline)assert.equal(stats.retained,catalog.length);
 else {assert.ok(stats.retained<=2,JSON.stringify(stats));assert.ok(stats.peak<=2);}
 await p.locator('#s-themes [data-go=s-home]').click();await p.locator('#hGear').click();await p.locator('[data-ch=music] .ico').click();assert.equal(await p.evaluate(()=>musicProbe.master.gain.value),0);await p.locator('[data-ch=music] .ico').click();assert.ok(Math.abs(await p.evaluate(()=>musicProbe.master.gain.value)-0.2)<0.001);await p.locator('#resume').click();pass('all 11 actual MP3 loops, mute and restore master volume');
 assert.deepEqual(errors,[]);await ctx.close();
}
async function offline(b,base) {
 const {ctx,p,errors}=await open(b,base,'allow');
 await goMap(p,'vianoce');await p.locator('#saveThemeOffline').click();await p.waitForFunction(()=>document.querySelector('#themeOfflineText')?.textContent==='Téma je pripravená offline',null,{timeout:180000});
 await ctx.setOffline(true);await p.reload();await p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
 await p.locator('#playBtn').tap();await p.waitForFunction(()=>musicProbe.nodes.length>0,null,{timeout:15000});
 assert.ok(await p.evaluate(()=>musicProbe.nodes.at(-1).loop&&musicProbe.context.state==='running'));
 await goMap(p,'vianoce');await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
 assert.deepEqual(errors,[]);pass('actual saved MP3 loops offline after reload and level starts');await ctx.close();
}
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});await measure(b,base);if(!baseline)await offline(b,base);console.log('ALL MUSIC CHECKS PASSED');}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
