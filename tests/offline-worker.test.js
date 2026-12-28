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
    const fetch = async (req) => {
        const url = typeof req === 'string' ? req : req.url;
        calls.push(url);
        const r = network.get(url);
        if (!r)
            throw new Error('offline');
        return r.clone();
    };
    runInNewContext(script, { self: { registration: { scope }, clients: { claim: async () => { } }, skipWaiting: async () => { }, addEventListener: (n, f) => handlers[n] = f }, Response, Headers, URL, caches, fetch, console });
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
    return { network, store, get, msg, fixture, calls, denyOpen: () => { denyOpen = true; }, denyPut: () => { denyPut = true; } };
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
