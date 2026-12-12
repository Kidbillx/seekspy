// Meranie štartu hry: koľko trvá, kým sa ukáže prvá obrazovka, na pomalšom mobile.
// Použitie:
//   npm run build && npx vite preview --port 4173 &
//   npx -y -p playwright node tools/meraj-start.mjs [url] [počet behov]
// Predvolené: http://localhost:4173/, 5 behov, prázdna cache, sieť „rýchle 4G“, procesor 4× pomalší.
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:4173/';
const runs = Number(process.argv[3] ?? 5);
// Sieť: 9 Mbit/s dole, 1,5 Mbit/s hore, 170 ms odozva (približne Lighthouse „Slow 4G“ je 1,6 Mbit/s; toto je bežné 4G).
const NET = { offline: false, latency: 170, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 };
const CPU = 4;

const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const browser = await chromium.launch();
const res = [];
for (let i = 0; i < runs; i++) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', NET);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  let js = 0;
  cdp.on('Network.loadingFinished', e => { js += e.encodedDataLength; });
  const jsReq = new Set();
  page.on('response', r => { if (r.url().endsWith('.js')) jsReq.add(r.url()); });
  await page.goto(url);
  await page.waitForFunction(() => performance.getEntriesByName('ultraseek-ready').length > 0, null, { timeout: 60000 });
  const m = await page.evaluate(() => {
    const ready = performance.getEntriesByName('ultraseek-ready')[0].startTime;
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? NaN;
    const js = performance.getEntriesByType('resource').filter(r => r.name.endsWith('.js')).reduce((s, r) => s + r.transferSize, 0);
    return { ready, fcp, js };
  });
  res.push({ ...m, all: js });
  console.log(`beh ${i + 1}: prvá obrazovka ${m.ready.toFixed(0)} ms, FCP ${m.fcp.toFixed(0)} ms, JS ${(m.js / 1024).toFixed(0)} kB, všetko do pripravenosti ${(js / 1024).toFixed(0)} kB`);
  await ctx.close();
}
await browser.close();
console.log(`\nmedián (${runs} behov): prvá obrazovka ${median(res.map(r => r.ready)).toFixed(0)} ms, FCP ${median(res.map(r => r.fcp)).toFixed(0)} ms, JS ${(median(res.map(r => r.js)) / 1024).toFixed(0)} kB`);
