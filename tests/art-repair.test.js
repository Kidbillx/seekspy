import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { webpDimensions } from '../tools/check-content.mjs';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=p=>readFileSync(join(root,p));
const scene=(id)=>{
  const folder=readdirSync(join(root,'content/themes')).find(f=>f.endsWith('-'+id));
  return JSON.parse(file('content/themes/'+folder+'/scene.json'));
};
const json=p=>JSON.parse(file(p));

describe('QA 29.12. – artwork and landing gallery',()=>{
  it('keeps all regular gallery images at the aspect ratio of the actual game scene, with valid version references and dimensions',()=>{
    const html=file('web/index.html').toString('utf8');
    const catalog=json('content/catalog/themes.json').themes.filter(t=>t.status==='published'&&!t.special);
    for(const theme of catalog){
      const tag=html.match(new RegExp('<img\\b[^>]*src="img/scenes/'+theme.id+'\\.webp\\?rev=([a-f0-9]{12})"[^>]*>'));
      expect(tag,theme.id).toBeTruthy();
      const art=file('web/img/scenes/'+theme.id+'.webp');
      expect(tag[1]).toBe(createHash('sha256').update(art).digest('hex').slice(0,12));
      const [w,h]=webpDimensions(art);
      expect(tag[0]).toContain('width="'+w+'"');
      expect(tag[0]).toContain('height="'+h+'"');
      const s=scene(theme.id);
      expect(h).toBe(Math.round(s.h*w/s.w));
    }
  });

  it('keeps structural regions and the new transit-stop panel from erasing neighbouring targets',()=>{
    for(const [id,names] of Object.entries({
      domov:['izba','okno'],skola:['trieda','ucitel','lavica'],
      'mesto-a-doprava':['chodnik','dom','zastavka','cesta','park'],
      'dovolenka-pri-mori':['more','uterak'],'sport-a-pohyb':['siet'],'zahrada-a-park':['strom']
    })){
      const s=scene(id);
      for(const name of names){
        const i=s.items.find(i=>i.id===id+'-'+name);
        expect(i.big,id+'-'+name).toBe(true);
        expect(i.patch,id+'-'+name).toBeUndefined();
      }
    }
  });

  it('uses a plain Christmas box as a distinct object, not the gift alternate',()=>{
    const s=scene('vianoce');
    const gift=s.items.find(i=>i.id==='vianoce-darcek');
    const box=s.items.find(i=>i.id==='vianoce-krabica');
    expect(gift.alts??[]).not.toContainEqual(box.box);
    expect(box.big).toBe(false);
    expect(box.patch).toBeTruthy();
  });

  it('keeps the substitute teacher and bus stop inside their visible scene locations',()=>{
    for(const [id,name] of [['skola','ucitel'],['mesto-a-doprava','zastavka']]){
      const s=scene(id);
      const i=s.items.find(i=>i.id===id+'-'+name);
      const [x0,y0,x1,y1]=i.box, [a,b,c,d]=i.cut.rect;
      expect((x0+x1)/2).toBeGreaterThan(a);
      expect((x0+x1)/2).toBeLessThan(c);
      expect((y0+y1)/2).toBeGreaterThan(b);
      expect((y0+y1)/2).toBeLessThan(d);
      expect(webpDimensions(file('public/'+i.cut.src))).toEqual([c-a,d-b]);
    }
  });
});
