import { describe, expect, it } from 'vitest';
import { runInNewContext } from 'node:vm';
import script from '../public/sw.js?raw';
const scope = 'https://ultraseek.example/hra/', id = 'a'.repeat(64), id2 = 'b'.repeat(64);
const root = scope + 'index.html', rev = (r, p) => scope + 'releases/' + r + '/' + p;
const name = (r) => 'ultraseek-release:/hra/:' + r;
const entry = (r) => '<meta name="ultraseek-release" content="' + r + '">';
const response = (body, type = 'text/plain') => new Response(body, { status: 200, headers: { 'Content-Type': type } });
function harness() {
    const handlers = {};
    const store = new Map();
    const network = new Map();
    let denyOpen = false, denyPut = false;
    const caches = { open: async (n) => {
            if (denyOpen)
                throw new Error('cache open denied');
            if (!store.has(n))
                store.set(n, new Map());
            const c = store.get(n);
            return { match: async (k) => c.get(k)?.clone(), put: async (k, r) => { if (denyPut)
                    throw new Error('quota'); c.set(k, r.clone()); } };
        } };
    const calls = [];
    const delays=[];let now=0;
    const clock={now:()=>now,parse:Date.parse};
    const fetch = async (req) => {
        const url = typeof req === 'string' ? req : req.url;
        calls.push(url);
        const r = network.get(url);
        if (!r)
            throw new Error('offline');
        return (Array.isArray(r)?r.shift():r).clone();
    };
    runInNewContext(script, { self: { registration: { scope }, clients: { claim: async () => { } }, skipWaiting: async () => { }, addEventListener: (n, f) => handlers[n] = f }, Response, Headers, URL, caches, fetch, console, Date:clock, setTimeout:(f,ms)=>{delays.push(ms);now+=ms;f();} });
    async function get(url, mode = 'cors', range) {
        const headers = new Headers(range ? { range } : {});
        let result, wait;
        handlers.fetch({ request: { url, method: 'GET', mode, headers }, respondWith: (p) => { result = p; }, waitUntil: (p) => { wait = p; } });
        if (!result)
            return undefined;
        const r = await result;
        await wait;
        return r;
    }
    async function msg(r, group, type = 'prepare') {
        let result = false, w;
        handlers.message({ source: { url: scope }, ports: [{ postMessage: (v) => { result = v.ok; } }], data: { release: r, group, type }, waitUntil: (p) => { w = p; } });
        await w;
        return result;
    }
    function fixture(r, paths = ['entry.html', 'assets/app.js']) {
        network.set(rev(r, 'offline.json'), response(JSON.stringify({ release: r, shell: paths, groups: { vianoce: ['audio/test.mp3'] } }), 'application/json'));
        network.set(rev(r, 'entry.html'), response(entry(r), 'text/html'));
        network.set(rev(r, 'assets/app.js'), response('app ' + r, 'application/javascript'));
        network.set(rev(r, 'audio/test.mp3'), response('0123456789abcdef', 'audio/mpeg'));
    }
    return { network, store, get, msg, fixture, calls, delays, denyOpen: () => { denyOpen = true; }, denyPut: () => { denyPut = true; } };
}
describe('immutable release worker', () => {
    it('serves distinct same-name assets from two releases', async () => {
        const h = harness();
        h.fixture(id);
        h.fixture(id2);
        expect(await (await h.get(rev(id, 'assets/app.js')))?.text()).toBe('app ' + id);
        expect(await (await h.get(rev(id2, 'assets/app.js')))?.text()).toBe('app ' + id2);
        h.network.clear();
        expect(await (await h.get(rev(id, 'assets/app.js')))?.text()).toBe('app ' + id);
        expect(await (await h.get(rev(id2, 'assets/app.js')))?.text()).toBe('app ' + id2);
    });
    it('cache-open failure does not break online assets', async () => {
        const h = harness();
        h.fixture(id);
        h.denyOpen();
        expect(await (await h.get(rev(id, 'assets/app.js')))?.text()).toBe('app ' + id);
    });
    it('quota failure does not break online assets or advertise offline readiness', async () => {
        const h = harness();
        h.fixture(id);
        h.denyPut();
        expect(await (await h.get(rev(id, 'assets/app.js')))?.text()).toBe('app ' + id);
        expect(await h.msg(id, 'shell')).toBe(false);
    });
    it('does not replace a complete shell with a partial new shell', async () => {
        const h = harness();
        h.fixture(id);
        h.fixture(id2, ['entry.html', 'assets/app.js', 'img/missing.webp']);
        expect(await h.msg(id, 'shell')).toBe(true);
        expect(await h.msg(id2, 'shell')).toBe(false);
        expect(await (await h.get(root, 'navigate'))?.text()).toBe(entry(id));
    });
    it('uses the newer complete shell after successful preparation', async () => {
        const h = harness();
        h.fixture(id);
        h.fixture(id2);
        expect(await h.msg(id, 'shell')).toBe(true);
        expect(await h.msg(id2, 'shell')).toBe(true);
        expect(await h.msg(id2, 'shell', 'status')).toBe(true);
        expect(await h.msg(id, 'shell', 'status')).toBe(false);
        expect(await (await h.get(scope, 'navigate'))?.text()).toBe(entry(id2));
    });
    it('online navigation works even with cache unavailable', async () => {
        const h = harness();
        h.network.set(scope, response(entry(id), 'text/html'));
        h.denyOpen();
        expect(await (await h.get(scope, 'navigate'))?.text()).toBe(entry(id));
        expect(await h.get(root, 'cors')).toBeUndefined(); // update request stays network-only
    });
    it('range reads only complete cached audio and returns correct bytes', async () => {
        const h = harness();
        h.fixture(id);
        expect(await h.msg(id, 'vianoce')).toBe(true);
        h.network.clear();
        const r = await h.get(rev(id, 'audio/test.mp3'), 'cors', 'bytes=2-5');
        expect(r?.status).toBe(206);
        expect(await r?.text()).toBe('2345');
        expect(r?.headers.get('content-range')).toBe('bytes 2-5/16');
        expect((await h.get(rev(id, 'audio/test.mp3'), 'cors', 'bytes=100-'))?.status).toBe(416);
    });
    it('rejects HTML 200 masquerading as a JS file', async () => {
        const h = harness();
        h.fixture(id);
        h.network.set(rev(id, 'assets/app.js'), response('<h1>missing</h1>', 'text/html'));
        expect(await h.msg(id, 'shell')).toBe(false);
        expect(h.store.get(name(id))?.has(rev(id, 'assets/app.js'))).toBe(false);
    });
    it('cannot cache arbitrary outside-scope paths through a manifest', async () => {
        const h = harness();
        h.fixture(id, ['entry.html', '../../external']);
        expect(await h.msg(id, 'shell')).toBe(false);
        expect(h.calls).not.toContain(scope + 'external');
        expect(await h.get('https://other.example/file')).toBeUndefined();
        expect(await h.get('https://ultraseek.example/other/file')).toBeUndefined();
    });
    it('keeps old v1 cache for prior clients and never touches unrelated caches', async () => {
        const h = harness();
        h.store.set('ultraseek-v1', new Map([[scope, response('legacy', 'text/html')]]));
        h.store.set('unrelated', new Map());
        expect(await (await h.get(scope, 'navigate'))?.text()).toBe('legacy');
        h.fixture(id);
        await h.msg(id, 'shell');
        expect(h.store.has('unrelated')).toBe(true);
        expect(h.store.has('ultraseek-v1')).toBe(true);
    });
});

describe('security headers for offline navigation', () => {
    it('preserves CSP and report-only policy on a newly cached entry but not HSTS or cookies', async () => {
        const h = harness();
        h.fixture(id);
        const strict = "default-src 'self'; frame-ancestors 'self'";
        const report = "script-src 'self'";
        h.network.set(rev(id, 'entry.html'), new Response(entry(id), { headers: {
            'Content-Type': 'text/html', 'Content-Security-Policy': strict,
            'Content-Security-Policy-Report-Only': report, 'Strict-Transport-Security': 'max-age=300',
            'Set-Cookie': 'test=fixture', 'Content-Length': '123'
        } }));
        expect(await h.msg(id, 'shell')).toBe(true);
        h.network.clear();
        const r = await h.get(scope, 'navigate');
        expect(r.headers.get('content-security-policy')).toBe(strict);
        expect(r.headers.get('content-security-policy-report-only')).toBe(report);
        expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
        expect(r.headers.get('strict-transport-security')).toBeNull();
        expect(r.headers.get('set-cookie')).toBeNull();
        expect(r.headers.get('content-length')).toBeNull();
    });
    it('applies minimum frame protection to entries cached before the headers', async () => {
        const h = harness();
        h.store.set('ultraseek-release:/hra/:offline', new Map([[root, response(entry(id), 'text/html')]]));
        const r = await h.get(scope, 'navigate');
        expect(await r.text()).toBe(entry(id));
        expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
        expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN');
        expect(r.headers.get('x-content-type-options')).toBe('nosniff');
        expect(r.headers.get('cache-control')).toBe('no-store');
    });
    it('applies minimum frame protection to the legacy offline cache without clearing it', async () => {
        const h = harness();
        h.store.set('ultraseek-v1', new Map([[scope, response('legacy', 'text/html')]]));
        const r = await h.get(scope, 'navigate');
        expect(await r.text()).toBe('legacy');
        expect(r.headers.get('content-security-policy')).toContain("frame-ancestors 'self'");
        expect(h.store.has('ultraseek-v1')).toBe(true);
    });
});


describe('rate-limited network and packed artwork',()=>{
    it('retries 429 with Retry-After, never retries a 404',async()=>{
        const h=harness();h.fixture(id);
        const url=rev(id,'assets/app.js');
        h.network.set(url,[new Response('slow',{status:429,headers:{'Retry-After':'2'}}),response('ok','text/javascript')]);
        expect(await (await h.get(url)).text()).toBe('ok');
        expect(h.calls.filter(x=>x===url)).toHaveLength(2);
        expect(h.delays.some(ms=>ms>=2000)).toBe(true);
        const missing=rev(id,'missing.js');h.network.set(missing,new Response('no',{status:404}));
        expect((await h.get(missing)).status).toBe(404);
        expect(h.calls.filter(x=>x===missing)).toHaveLength(1);
    });
    it('does not retry or send other requests before a long Retry-After',async()=>{
        const h=harness();h.fixture(id);
        const url=rev(id,'assets/app.js');h.network.set(url,new Response('slow',{status:429,headers:{'Retry-After':'90'}}));
        expect((await h.get(url)).status).toBe(429);
        expect((await h.get(rev(id,'other.js'))).status).toBe(429);
        expect(h.calls).toEqual([url]);
    });
    it('one artwork pack serves simultaneous distinct assets and complete offline cache',async()=>{
        const h=harness(), a='img/ui/a.png', b='img/ui/b.webp', pack='packs/shell-ui-1.bin';
        h.fixture(id,['entry.html','assets/app.js',a,b]);
        h.network.set(rev(id,'offline.json'),response(JSON.stringify({release:id,shell:['entry.html','assets/app.js',a,b],groups:{},packs:{[pack]:[{path:a,offset:0,size:3},{path:b,offset:3,size:4}]}}),'application/json'));
        h.network.set(rev(id,pack),response('abc1234','application/octet-stream'));
        const [ra,rb]=await Promise.all([h.get(rev(id,a)),h.get(rev(id,b))]);
        expect(await ra.text()).toBe('abc');expect(await rb.text()).toBe('1234');
        expect(ra.headers.get('content-type')).toBe('image/png');
        expect(rb.headers.get('content-type')).toBe('image/webp');
        expect(h.calls.filter(x=>x===rev(id,pack))).toHaveLength(1);
        expect(h.calls).not.toContain(rev(id,a));expect(h.calls).not.toContain(rev(id,b));
        expect(await h.msg(id,'shell')).toBe(true);
        h.network.clear();expect(await (await h.get(rev(id,b))).text()).toBe('1234');
    });
    it('packed foreground remains available with denied persistent cache',async()=>{
        const h=harness(), a='img/ui/a.png', b='img/ui/b.webp', pack='packs/shell-ui-1.bin';
        h.fixture(id,[a,b]);h.denyPut();
        h.network.set(rev(id,'offline.json'),response(JSON.stringify({release:id,shell:[a,b],groups:{},packs:{[pack]:[{path:a,offset:0,size:3},{path:b,offset:3,size:4}]}}),'application/json'));
        h.network.set(rev(id,pack),response('abc1234','application/octet-stream'));
        expect(await (await h.get(rev(id,a))).text()).toBe('abc');
        expect(await (await h.get(rev(id,b))).text()).toBe('1234');
        expect(h.calls.filter(x=>x===rev(id,pack))).toHaveLength(1);
        expect(await h.msg(id,'shell')).toBe(false);
    });
    it('malformed pack response falls back to original file',async()=>{
        const h=harness(), a='img/ui/a.webp', pack='packs/shell-ui-1.bin';
        h.fixture(id,[a]);h.network.set(rev(id,'offline.json'),response(JSON.stringify({release:id,shell:[a],groups:{},packs:{[pack]:[{path:a,offset:0,size:4}]}}),'application/json'));
        h.network.set(rev(id,pack),response('bad','application/octet-stream'));
        h.network.set(rev(id,a),response('webp','image/webp'));
        expect(await (await h.get(rev(id,a))).text()).toBe('webp');
    });
});
