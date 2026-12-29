/** Landing accessibility and localized 404 content against a local static fixture; not a Websupport test.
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
(async()=>{let b;try{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 for (const width of [320,390,800,1280]){
  const p=await b.newPage({viewport:{width,height:800}});
  const failures=[];p.on('pageerror',err=>failures.push(err.message));
  p.on('console',m=>{if(/Content Security Policy|violates the following/i.test(m.text()))failures.push(m.text())});
  await p.goto(base+'/#sk');
  const brand=p.getByRole('link',{name:'UltraSeek',exact:true});assert.equal(await brand.count(),1);
  await p.keyboard.press('Tab');assert.equal(await brand.evaluate(el=>document.activeElement===el),true);
  const gallery=p.getByRole('region',{name:'Témy',exact:true});
  // Tab through existing focus order to the region without script manipulating focus.
  for(let i=0;i<8;i++){if(await gallery.evaluate(el=>document.activeElement===el))break;await p.keyboard.press('Tab');}
  assert.equal(await gallery.evaluate(el=>document.activeElement===el),true);
  assert.equal(await gallery.evaluate(el=>el.matches(':focus-visible')),true);
  await p.keyboard.press('ArrowRight');await p.waitForTimeout(600);
  let scroll=await gallery.evaluate(el=>el.scrollLeft);
  console.log(width,'right scroll',scroll);assert.ok(scroll>0,'ArrowRight did not scroll');
  await p.keyboard.press('ArrowLeft');await p.waitForTimeout(600);
  let left=await gallery.evaluate(el=>el.scrollLeft);assert.ok(left<scroll,'ArrowLeft did not scroll');
  await p.getByRole('button',{name:'EN',exact:true}).click();
  assert.ok(await p.getByRole('region',{name:'Themes',exact:true}).count());
  assert.deepEqual(failures,[]);
  const wrong=await p.goto(base+'/wrong/nested/url');
  assert.equal(wrong.status(),404);
  assert.equal(await p.getByRole('link',{name:/Hrať/}).getAttribute('href'),'/hra/');
  assert.equal(await p.getByRole('link',{name:/Úvod/}).getAttribute('href'),'/');
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(failures,[]);
  await p.close();
 }
 console.log('PASS landing keyboard, translated gallery region and 404 links at 320/390/800/1280');
}finally{await b?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
