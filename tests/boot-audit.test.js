import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
describe('second audit: initial asset admission',()=>{
  it('pins boot and landing scripts in the strict CSP without relaxing script policy',()=>{
    const csp=read('web/.htaccess').match(/Header always set Content-Security-Policy "([^"]+)"/)[1];
    const scripts=[read('tools/boot-inline.js'),...Array.from(read('web/index.html').matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1])];
    for(const js of scripts)expect(csp).toContain("'sha256-"+createHash('sha256').update(js).digest('base64')+"'");
    expect(csp.match(/script-src ([^;]+)/)[1]).not.toContain('unsafe-inline');
    expect(csp).toContain("script-src-attr 'none'");
  });
  it('does not expose gallery images to the eager parser',()=>{
    const html=read('web/index.html');
    const lazy=[...html.matchAll(/<img\b[^>]*\sdata-src="(img\/(?:scenes|pets)\/[^"?]+)/g)].map(m=>m[1]);
    expect(new Set(lazy).size).toBe(20);
    expect(html).not.toMatch(/<img\b[^>]*\ssrc="img\/(?:scenes|pets|home)\//);
  });
});
