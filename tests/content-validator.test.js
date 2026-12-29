import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateContent } from '../tools/check-content.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
let dir;
beforeAll(() => {
  dir=mkdtempSync(join(tmpdir(),'ultraseek-content-test-'));
  // Tests modify independent copies only, never repository data or actual releases.
  for (const folder of ['content','public','audio','music','locales'])
    cpSync(join(repo,folder),join(dir,folder),{recursive:true});
});
afterAll(()=>{if(dir)rmSync(dir,{recursive:true,force:true});});

const theme='content/themes/01-vianoce/theme.json';
const scene='content/themes/01-vianoce/scene.json';
const catalog='content/catalog/themes.json';
const voice='audio/dievca/sk/vianoce-stromcek.mp3';
function mutate(file, transform, expected) {
  const full=join(dir,file),original=readFileSync(full);
  try {
    const changed=transform(original);
    if(changed===null)unlinkSync(full);else writeFileSync(full,changed);
    const {errors}=validateContent(dir);
    expect(errors.some(e=>e.includes(expected)),errors.join('\n')).toBe(true);
  } finally {writeFileSync(full,original);}
}
const changeJson=fn=>b=>{const data=JSON.parse(b);fn(data);return JSON.stringify(data);};

describe('4.3 source content validation',()=>{
  it('accepts the exact current catalog and all published source resources',()=>{
    const r=validateContent(dir);
    expect(r.errors).toEqual([]);
    const published=JSON.parse(readFileSync(join(dir,catalog))).themes.filter(t=>t.status==='published');
    const regular=published.filter(t=>!t.special).length;
    expect(r.counts).toMatchObject({themes:published.length,regular,items:regular*20,voices:regular*200,
      music:new Set(published.map(t=>t.music)).size,
      pets:JSON.parse(readFileSync(join(dir,'content/catalog/pets.json'))).pets.length,
      avatars:JSON.parse(readFileSync(join(dir,'content/catalog/avatars.json'))).avatars.length});
  });
  it('rejects missing voice files',()=>mutate(voice,()=>null,'súbor chýba'));
  it('rejects corrupt/truncated MP3',()=>mutate(voice,()=>Buffer.from('ID3 truncated'),'MP3 hlavička'));
  it('rejects missing translations',()=>mutate(theme,changeJson(x=>delete x.predmety[0].nazov.fr),'chýba text pre fr'));
  it('rejects duplicate item IDs',()=>mutate(theme,changeJson(x=>x.predmety[1].id=x.predmety[0].id),'duplicitné ID'));
  it('rejects missing scene-coordinate mapping',()=>mutate(scene,changeJson(x=>x.items.pop()),'predmet nemá oblasť'));
  it('rejects out-of-bounds hit areas',()=>mutate(scene,changeJson(x=>x.items[0].box[2]=x.w+1),'vo vnútri scény'));
  it('rejects missing patch for small items',()=>mutate(scene,changeJson(x=>delete x.items.find(i=>!i.big).patch),'chýba dokreslenie'));
  it('rejects mismatched picture dimensions',()=>mutate(scene,changeJson(x=>x.w+=1),'rozmery obrázka'));
  it('rejects unsafe path before file reading',()=>mutate(scene,changeJson(x=>x.image='../../outside.webp'),'očakávaný lokálny obrázok'));
  it('rejects unsafe MP3 templates',()=>mutate(theme,changeJson(x=>x.predmety[0].zvuk.sk='https://example.invalid/a.mp3'),'neplatná cesta zvuku sk'));
  it('rejects duplicate recording assignments',()=>mutate(theme,changeJson(x=>x.predmety[1].zvuk.sk=x.predmety[0].zvuk.sk),'duplicitná nahrávka'));
  it('rejects an incorrect pet reward assignment',()=>mutate(catalog,changeJson(x=>x.themes[0].pet='pet-flip'),'chýba správny maznáčik'));
  it('rejects corrupt WebP data',()=>mutate('public/img/cards/vianoce.webp',()=>Buffer.from('RIFF junk WEBP'),'WebP hlavička'));
  it('rejects invalid level map coordinates',()=>mutate(catalog,changeJson(x=>x.themes[0].map.pts=[[1.1,0]]),'10 rôznych bodov'));
  it('rejects typo in publication status',()=>mutate(catalog,changeJson(x=>x.themes[0].status='publised'),'neplatný stav témy'));
  it('allows an unpublished draft without completed assets',()=>{
    const f=join(dir,catalog),original=readFileSync(f);
    try {
      const x=JSON.parse(original);x.themes.push({id:'draft-future',status:'draft'});
      writeFileSync(f,JSON.stringify(x));expect(validateContent(dir).errors).toEqual([]);
    }finally{writeFileSync(f,original);}
  });
});
