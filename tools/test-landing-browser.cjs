/** Landing layout, languages, touch targets, links and localized 404 content against a local static fixture; not a Websupport test.
 * CHROMIUM_EXECUTABLE=... node tools/test-landing-browser.cjs
 */
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), web=path.join(root,'web');
const csp=fs.readFileSync(path.join(web,'.htaccess'),'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const u=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
 let file=path.resolve(web,'.'+(u.endsWith('/')?u+'index.html':u));
 let status=200;
 if (!file.startsWith(web+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) {file=path.join(web,'404.html');status=404;}
 res.writeHead(status,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
 fs.createReadStream(file).pipe(res);
});
const widths=[320,390,768,1024,1440],langs=['sk','en','de','es','fr'];
// Beží v stránke: vodorovný posuv, orezané texty, veľkosť dotykových prvkov a prekryté odkazy.
const audit=()=>{
 const bad=[],vw=document.documentElement.clientWidth,name=e=>(e.closest('[class]')?.className||e.tagName)+':'+e.textContent.trim().slice(0,30);
 if(document.documentElement.scrollWidth>vw)bad.push('scroll '+document.documentElement.scrollWidth);
 const shown=e=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden';
 for(const e of document.querySelectorAll('h1 span,h1 b,h2,h3,p,b,strong,li>span,dt,dd,a,button,small,em,i,.new,.lv')){
  if(!shown(e)||!e.textContent.trim())continue;
  const range=document.createRange();range.selectNodeContents(e);const r=range.getBoundingClientRect();if(!r.width)continue;
  if(r.left<-1||r.right>vw+1)bad.push('off-screen '+name(e));
  const box=e.closest('.ui,.tile,.pet,.card,.big,.infos li,.stats li,.btn,.word-card,.pill,.lv,.time,.bar');
  if(box&&!e.closest('.art')){const b=box.getBoundingClientRect();if(r.left<b.left-1||r.right>b.right+1||r.bottom>b.bottom+2)bad.push('overflow '+name(e));}
  if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible')bad.push('clipped '+name(e));
 }
 // Susedné texty v jednom riadku sa nesmú prekrývať.
 for(const row of document.querySelectorAll('.top .wrap,.menu,.ut,.d3 dl div,.pron li,.dict li,.bar,.cta,.ticks,footer .wrap,.stats,.head,.big,.word-card')){
  const kids=[...row.children].filter(shown).map(e=>{const r=document.createRange();r.selectNodeContents(e);const a=r.getBoundingClientRect(),b=e.getBoundingClientRect();return {e,r:a.width&&!e.matches('.time,.btn,em,.qs')?a:b}}).filter(k=>k.r.width);
  for(let i=1;i<kids.length;i++){const a=kids[i-1].r,b=kids[i].r;if(a.right>b.left-1&&a.bottom>b.top+2&&b.bottom>a.top+2&&a.left<b.right)bad.push('overlap '+name(kids[i-1].e)+' / '+name(kids[i].e));}
 }
 // Úvod: text sa nesmie dotknúť obrázkových kariet ani štatistík, nadpis ostáva na dvoch riadkoch.
 const art=[...document.querySelectorAll('.shot,.mimi,.word-card,.stats')].map(e=>[e.className,e.getBoundingClientRect()]);
 for(const e of document.querySelectorAll('.copy>*,.cta>*,.ticks li')){const r=e.getBoundingClientRect();
  for(const [n,a] of art)if(!e.matches('.cta,.ticks')&&r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top)bad.push('hero '+name(e)+' x '+n);}
 for(const e of document.querySelectorAll('.hero h1 span,.hero h1 b'))if(e.getBoundingClientRect().height>parseFloat(getComputedStyle(e).fontSize)*1.7)bad.push('wrapped '+name(e));
 return bad;
};
const small=()=>[...document.querySelectorAll('a,button')].filter(e=>e.offsetParent!==null&&getComputedStyle(e).visibility!=='hidden').map(e=>{const r=e.getBoundingClientRect();return [e.textContent.trim(),Math.round(r.width*10)/10,Math.round(r.height*10)/10]}).filter(r=>r[1]<43.9||r[2]<43.9);
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const run=await Promise.allSettled(widths.map(async width=>{
  const ctx=await b.newContext({viewport:{width,height:844},hasTouch:true,isMobile:width<1024,locale:'sk-SK',reducedMotion:'reduce'}),p=await ctx.newPage();
  const failures=[],problems=[];p.on('pageerror',err=>failures.push(err.message));
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')failures.push(m.text())});
  p.on('response',r=>{if(r.status()>=400&&!r.url().includes('/wrong/'))failures.push(r.status()+' '+r.url())});
  await p.goto(base+'/');await p.evaluate(()=>document.fonts.ready);
  await p.keyboard.press('Tab');assert.equal(await p.getByRole('link',{name:'UltraSeek',exact:true}).evaluate(el=>document.activeElement===el),true);
  if(width<=640){assert.ok(await p.locator('.menu').isVisible(),'menu reachable by keyboard');await p.evaluate(()=>document.activeElement.blur());}
  const texts={};
  for(const l of langs){
   await p.evaluate(()=>scrollTo(0,0));
   await p.locator(`.langs [data-l=${l}]`).click();
   assert.equal(await p.locator('html').getAttribute('lang'),l);
   assert.equal(await p.locator('.langs [aria-pressed=true]').getAttribute('data-l'),l);
   assert.equal(await p.locator('#privacy').getAttribute('href'),'privacy.html#'+l);
   const t=texts[l]=await p.locator('[data-t]').evaluateAll(a=>a.map(e=>[e.dataset.t,e.textContent]));
   assert.ok(t.every(x=>x[1]&&x[1]!=='undefined'),l+' has every text');
   if(l!=='sk'){const same=t.filter((x,i)=>x[1]===texts.sk[i][1]).map(x=>x[0]);assert.ok(same.every(k=>['th1'].includes(k)),l+' untranslated: '+same);}
   for(const y of [0,300]){ // hore a s vysunutým riadkom odkazov
    await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(80);
    for(const x of await p.evaluate(audit))problems.push(width+' '+l+' '+x);
    for(const x of await p.evaluate(small))problems.push(width+' '+l+' target '+x);
   }
  }
  assert.deepEqual([...new Set(problems)],[]);
  await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'fr','language remembered');
  await p.goto(base+'/#de');await p.reload();assert.equal(await p.locator('html').getAttribute('lang'),'de','language from address');
  // Odkazy v navigácii prídu na nadpis pod prilepenou lištou.
  for(const id of ['novinky','temy','maznacikovia','pre-rodicov']){
   await p.evaluate(()=>scrollTo(0,200));await p.waitForTimeout(80);
   await p.locator(`.menu a[href="#${id}"]`).click();await p.waitForTimeout(120);
   const [bar,eye]=await p.evaluate(id=>[Math.max(...[...document.querySelectorAll('.top,.menu')].map(e=>e.getBoundingClientRect().bottom)),document.querySelector('#'+id+' .eye').getBoundingClientRect().top],id);
   assert.ok(eye>=bar-1&&eye<844,`${width} #${id} heading ${eye} under bar ${bar}`);
  }
  assert.ok((await p.locator('a.btn').evaluateAll(a=>a.map(e=>e.getAttribute('href')))).every(h=>h==='/hra/'));
  // Každé viditeľné tlačidlo Hrať sa dá naozaj stlačiť, nič ho nezakrýva.
  for(const l of langs){await p.evaluate(()=>scrollTo(0,0));await p.locator(`.langs [data-l=${l}]`).click();for(const sel of ['.cta .btn','.cta .more','.end .btn'])await p.locator(sel).click({trial:true,timeout:5000});}
  // Postupné načítanie: po prejdení stránky sú všetky obrázky hotové.
  await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=400){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}});
  await p.waitForFunction(()=>!document.querySelector('img[data-src]')&&[...document.images].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:60000});
  assert.deepEqual(failures,[]);
  const wrong=await p.goto(base+'/wrong/nested/url');assert.equal(wrong.status(),404);
  assert.equal(await p.getByRole('link',{name:/Hrať/}).getAttribute('href'),'/hra/');
  assert.equal(await p.getByRole('link',{name:/Úvod/}).getAttribute('href'),'/');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('ok',width);await ctx.close();
 }));
 const failed=run.filter(r=>r.status==='rejected');for(const r of failed)console.error(r.reason.message);assert.equal(failed.length,0);
 console.log('PASS landing layout, touch targets, 5 languages, navigation, images and 404 links at '+widths.join('/'));
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
