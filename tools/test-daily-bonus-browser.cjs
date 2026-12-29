/** Local production-build check: recovery of a previously incorrect future date. */
const {chromium} = require('playwright');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), dist = path.join(root, 'dist');
const csp = fs.readFileSync(path.join(root, 'web/.htaccess'), 'utf8').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
const types = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{
  const u = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(u==='/seed.html') return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><title>Fixture</title>');
  const file=path.resolve(dist,u.startsWith('/hra/')?(u.slice(5)||'index.html'):'missing');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Security-Policy':csp,'Cache-Control':'no-store','Content-Length':fs.statSync(file).size});
  fs.createReadStream(file).pipe(res);
});
const profile = {v:2,nick:'BonusTest',avatar:'av-1',pet:'pet-tinko',uiLang:'sk',wordLang:'sk',progress:{coins:150,magnifiers:6,specialWins:0,stars:{vianoce:Array(10).fill(3)},pets:['pet-tinko'],lastDailyBonus:'2099-12-31'},inventory:{},equipped:{},tutorialDone:true,lastFirst:{}};
(async()=>{
  let browser;
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const base='http://127.0.0.1:'+server.address().port;
    browser = await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const ctx = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,timezoneId:'Europe/Bratislava'});
    const page = await ctx.newPage(), errors=[];
    page.on('pageerror', e=>{ errors.push(e.message); console.error('PAGE',e.message); });
    page.on('console',m=>{ if(m.type()==='error') console.error('CONSOLE',m.text()) });
    page.on('requestfailed',r=>console.error('REQUEST',r.url(),r.failure()));
    await page.goto(base+'/seed.html');
    await page.evaluate(p=>localStorage.setItem('ultraseek:profile',JSON.stringify(p)),profile);
    const read=()=>page.evaluate(()=>{const p=JSON.parse(localStorage.getItem('ultraseek:profile'));delete p.learn;return p;}); // učenie slov má vlastný test
    const date=async(day)=>page.clock.setFixedTime(new Date(day+'T11:00:00Z'));
    const ready=()=>page.locator('#s-home.on').waitFor({state:'visible'});
    await date('2026-12-31');
    await page.goto(base+'/hra/'); await ready();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ultraseek:profile')).progress.lastDailyBonus==='2026-12-31');
    assert.deepEqual(await read(),{...profile,progress:{...profile.progress,lastDailyBonus:'2026-12-31'}});
    assert.equal(await page.locator('#bonus.on').isVisible(),false);
    await page.reload(); await ready(); await page.waitForTimeout(900);
    assert.deepEqual(await read(),{...profile,progress:{...profile.progress,lastDailyBonus:'2026-12-31'}});
    assert.equal(await page.locator('#bonus.on').isVisible(),false);
    await date('2027-01-01'); await page.reload(); await ready();
    await page.locator('#bonus.on').waitFor({state:'visible'});
    assert.deepEqual(await read(),{...profile,progress:{...profile.progress,lastDailyBonus:'2027-01-01',magnifiers:7}});
    await page.locator('#bonusOk').tap(); await page.reload(); await ready(); await page.waitForTimeout(900);
    assert.deepEqual(await read(),{...profile,progress:{...profile.progress,lastDailyBonus:'2027-01-01',magnifiers:7}});
    assert.equal(await page.locator('#bonus.on').isVisible(),false);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log('PASS 2099 recovery, same-day reload, next-day bonus across year, progress preserved, no duplicate bonus');
  } finally { await browser?.close(); server.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
