/** Browser regressions for audit items 5,7,8,10,14,15,16. Test only local releases. */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const csp=fs.readFileSync(path.join(root,'web/.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
let failCatalog=false;
const server=http.createServer((req,res)=>{const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);if(failCatalog&&u.endsWith('/content/catalog/themes.json'))return res.writeHead(404).end();if(u==='/seed.html')return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});fs.createReadStream(file).pipe(res);});
const theme='dovolenka-pri-mori';
const profile={v:2,nick:'UITest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:100,magnifiers:3,specialWins:0,stars:{[theme]:[1,1,1,1,1,1,1,1,1,0]},pets:['pet-tinko'],lastDailyBonus:new Date().toLocaleDateString('sv-SE')},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
const ready=p=>p.waitForFunction(()=>performance.getEntriesByName('ultraseek-ready').length);
const pass=t=>console.log('PASS',t);
const catalog=JSON.parse(fs.readFileSync(path.join(root,'content/catalog/themes.json'))).themes;
const scene=JSON.parse(fs.readFileSync(path.join(root,'content/themes',catalog.find(x=>x.id===theme).folder,'scene.json')));
(async()=>{let b;try{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
for(const size of [{width:320,height:568},{width:360,height:720},{width:390,height:664},{width:812,height:375}]){
 const ctx=await b.newContext({viewport:size}),p=await ctx.newPage();const bad=[];p.on('pageerror',e=>bad.push(e.message));
 await p.goto(base+'/seed.html');await p.evaluate(v=>{localStorage.setItem('ultraseek:profile',JSON.stringify(v));localStorage.setItem('ultraseek:settings',JSON.stringify({music:0,sfx:0,voice:0,mute:{},voiceType:'dievca',rate:1,vibration:false,training:true}));},profile);await p.goto(base+'/hra/');await ready(p);await p.waitForTimeout(700);if(await p.locator('#bonus.on').isVisible())await p.locator('#bonusOk').click();
 await p.locator('#roomBtn').click();
 assert.equal(await p.locator('#pgrid [data-pet]').count(),13);const grid=await p.locator('#pgrid').boundingBox();
 const pets=await p.locator('#pgrid [data-pet]').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right}}));
 assert.ok(pets.every(r=>r.left>=grid.x-1&&r.right<=grid.x+grid.width+1&&r.right<=size.width+1),JSON.stringify({size,pets,grid}));
 await p.goBack();await p.locator('#s-home.on').waitFor();
 await p.locator('#shopBtn').click();await p.locator('#sgrid [data-b]').first().click();await p.locator('#confirm.on').waitFor();await p.waitForFunction(()=>document.activeElement?.id==='cfNo');
 await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'cfYes');await p.keyboard.press('Escape');await p.locator('#confirm.on').waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>document.activeElement.dataset.b),await p.locator('#sgrid [data-b]').first().getAttribute('data-b'));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('ultraseek:profile')).progress.coins),100);
 await p.locator('#s-shop [data-go=s-home]').click();await p.locator('#hGear').click();await p.waitForTimeout(500);
 assert.ok(await p.locator('#vib').getAttribute('aria-label'));assert.ok(await p.locator('#tr').getAttribute('aria-label'));
 for(const id of ['#howto','#privacy','#wipe']){await p.locator(id).scrollIntoViewIfNeeded();const r=await p.locator(id).boundingBox();assert.ok(r.height>=43,JSON.stringify({size,id,r}));}
 await p.keyboard.press('Escape');await p.locator('#menu.on').waitFor({state:'hidden'});
 await p.locator('#playBtn').click();await p.locator('[data-t='+theme+']').click();await p.locator('#s-levels.on').waitFor();
 const pathBox=await p.locator('#path').boundingBox(),offline=await p.locator('#themeOffline').boundingBox();
 if(offline&&size.height>size.width)assert.ok(offline.y>=pathBox.y+pathBox.height-2,JSON.stringify({pathBox,offline}));
 assert.equal(await p.locator('#mpetw').isVisible(),false);assert.equal(await p.locator('.rwsil').isVisible(),true);
 await p.goBack();await p.locator('#s-themes.on').waitFor();assert.ok(p.url().endsWith('/hra/'));
 await p.locator('[data-t='+theme+']').click();await p.locator('#lvPlay').click();await p.locator('#game canvas').waitFor({state:'visible',timeout:30000});await p.waitForFunction(()=>!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
 for(const id of ['#back','#timer','#gear']){const r=await p.locator(id).boundingBox();assert.ok(r.width>=43&&r.height>=43,JSON.stringify({size,id,r}));}
 const text=await p.locator('#ttl small').textContent();assert.match(text,/10/);const title=await p.locator('#ttl').boundingBox(),level=await p.locator('#ttl small').boundingBox(),bar=await p.locator('.top').boundingBox();assert.ok(level.y+level.height<=bar.y+bar.height+2&&title.x>=0&&title.x+title.width<=size.width);
 if(size.width>size.height){const img=await p.locator('#game canvas').boundingBox();assert.ok(img.height>size.height*.92);}
 const itemId=await p.locator('#pills [data-id]').first().getAttribute('data-id');const item=scene.items.find(v=>v.id===itemId);assert.ok(item);
 const x=(item.box[0]+item.box[2])/(2*scene.w),y=(item.box[1]+item.box[3])/(2*scene.h);
 await p.locator('#scene').focus();for(const [v,axis] of [[x,'X'],[y,'Y']]){const n=Math.round((v-.5)/.008);for(let i=0;i<Math.abs(n);i++)await p.keyboard.press('Shift+Arrow'+(axis==='X'?(n<0?'Left':'Right'):(n<0?'Up':'Down')));}
 await p.keyboard.press('Enter');await p.waitForFunction(()=>Number(document.querySelector('#cnt b')?.textContent)>0,null,{timeout:5000});
 await p.goBack();await p.locator('#leave.on').waitFor();await p.locator('#leaveGo').click();await p.locator('#s-levels.on').waitFor();
 assert.deepEqual(bad,[]);await ctx.close();pass(size.width+'×'+size.height+' layout, modal focus and Escape, Back, keyboard scene, reward/map');
}
failCatalog=true;const ctx=await b.newContext({locale:'de-DE'}),p=await ctx.newPage();await p.goto(base+'/hra/');const alert=p.locator('.load-error');await alert.waitFor();assert.match(await alert.textContent(),/konnte nicht geladen/);assert.equal(await p.locator('html').getAttribute('lang'),'de');pass('localized boot failure');await ctx.close();
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
