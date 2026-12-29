/** Source content gate: validates a theme before Vite copies/builds it.
 * No network, paid API, content edits or dependencies. The release checker
 * separately verifies the files packaged into the immutable published build.
 */
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LANGS = ['sk','en','de','es','fr'];
const VOICES = ['dievca','chlapec'];
const ITEMS = 20, LEVELS = 10, SPECIAL = 'special';
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = x => typeof x === 'string' && x.trim().length > 0;
const int = x => Number.isInteger(x);
const safePath = x => typeof x === 'string' && x.length <= 240 &&
  x.split('/').every(part => /^[\p{L}\p{N}_.-]+$/u.test(part) && part !== '.' && part !== '..');
const sameKeys = (x, expected) => isObject(x) &&
  Object.keys(x).sort().join() === [...expected].sort().join();

export function webpDimensions(bytes) {
  if (bytes.length < 20 || bytes.toString('ascii',0,4) !== 'RIFF' ||
      bytes.toString('ascii',8,12) !== 'WEBP' || bytes.readUInt32LE(4) + 8 !== bytes.length) {
    throw new Error('neplatná alebo neúplná WebP hlavička');
  }
  let dimensions = null, extended = null;
  let p = 12;
  for (; p + 8 <= bytes.length;) {
    const type = bytes.toString('ascii',p,p+4), size = bytes.readUInt32LE(p+4), o=p+8;
    if (o+size+(size&1)>bytes.length) throw new Error('neúplný WebP blok');
    if (type === 'VP8X' && size === 10) extended = [1+bytes.readUIntLE(o+4,3),1+bytes.readUIntLE(o+7,3)];
    if (type === 'VP8 ' && size >= 10 && bytes[o+3]===0x9d && bytes[o+4]===0x01 && bytes[o+5]===0x2a)
      dimensions = [bytes.readUInt16LE(o+6)&0x3fff,bytes.readUInt16LE(o+8)&0x3fff];
    if (type === 'VP8L' && size >= 5 && bytes[o]===0x2f) {
      const bits=bytes.readUInt32LE(o+1); dimensions=[1+(bits&0x3fff),1+((bits>>>14)&0x3fff)];
    }
    p=o+size+(size&1);
  }
  if (p!==bytes.length || !dimensions?.every(n=>n>0) ||
      (extended && (extended[0]!==dimensions[0]||extended[1]!==dimensions[1])))
    throw new Error('neplatné rozmery alebo chýbajúci obrazový blok WebP');
  return dimensions;
}

export function validMp3(bytes) {
  if (bytes.length<32) return false;
  let p=0;
  if (bytes.toString('ascii',0,3)==='ID3') {
    if ([...bytes.subarray(6,10)].some(n=>n&128)) return false;
    p=10+Array.from(bytes.subarray(6,10)).reduce((n,b)=>n*128+b,0)+(bytes[3]===4 && bytes[5]&16?10:0);
  }
  if (p+4>bytes.length || bytes[p]!==0xff || (bytes[p+1]&0xe0)!==0xe0) return false;
  const version=(bytes[p+1]>>3)&3, layer=(bytes[p+1]>>1)&3, br=bytes[p+2]>>4, sr=(bytes[p+2]>>2)&3;
  if (version===1 || layer!==1 || br===0 || br===15 || sr===3) return false;
  const kb=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:
    [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[br];
  const rate=[44100,48000,32000][sr]/(version===3?1:version===2?2:4);
  const frame=Math.floor((version===3?144000:72000)*kb/rate)+((bytes[p+2]>>1)&1);
  return frame>=4 && p+frame<=bytes.length;
}

export function validateContent(directory) {
  const root=realpathSync(directory), errors=[], counts={themes:0,regular:0,items:0,voices:0,music:0,pets:0,avatars:0,images:0};
  const err=(where,msg)=>errors.push(`${where}: ${msg}`);
  const checked=new Map();
  function file(path,label) {
    if (!safePath(path)) {err(label,'nebezpečná alebo neplatná relatívna cesta');return null;}
    try {
      const absolute=realpathSync(join(root,path));
      if (!absolute.startsWith(root+sep) || !statSync(absolute).isFile()) throw new Error('neplatný súbor');
      const bytes=readFileSync(absolute);
      if (!bytes.length) throw new Error('prázdny súbor');
      return bytes;
    } catch {err(label,`súbor chýba, je prázdny alebo nie je lokálny: ${path}`);return null;}
  }
  function json(path) {
    const b=file(path,path);if(!b)return null;
    try{return JSON.parse(b.toString('utf8'));}catch{err(path,'neplatný JSON');return null;}
  }
  function img(path,label,shape) {
    if(!safePath(path)||!path.startsWith('img/')||!path.endsWith('.webp')){err(label,'očakávaný lokálny obrázok img/...webp');return null;}
    let dimensions=checked.get(path);
    if (!checked.has(path)) {
      dimensions=null; const b=file('public/'+path,label);
      if(b) try {dimensions=webpDimensions(b);counts.images++;} catch(e){err(label,e.message);}
      checked.set(path,dimensions);
    } else if(!dimensions) err(label,`neplatný obrázok: ${path}`);
    if(dimensions&&shape&&(dimensions[0]!==shape[0]||dimensions[1]!==shape[1]))
      err(label,`rozmery obrázka ${dimensions.join('×')} nesedia s ${shape.join('×')}`);
    return dimensions;
  }
  function mp3(path,label,prefix){
    if(!safePath(path)||!path.startsWith(prefix)||!path.endsWith('.mp3')){err(label,'neplatná lokálna cesta MP3');return false;}
    const b=file(path,label);if(!b)return false;
    if(!validMp3(b)){err(label,`neplatná alebo neúplná MP3 hlavička: ${path}`);return false;}
    return true;
  }
  function arr(x,label){if(!Array.isArray(x)){err(label,'očakávaný zoznam');return [];}return x;}
  function unique(list,key,label) {
    const seen=new Set(),map=new Map();
    for(const [i,row] of list.entries()){
      if(!isObject(row)){err(`${label}[${i}]`,'očakávaný objekt');continue;}
      const id=row[key];
      if(typeof id!=='string'||!ID.test(id)){err(`${label}[${i}]`,'neplatné ID');continue;}
      if(seen.has(id)){err(label,`duplicitné ID ${id}`);continue;}seen.add(id);map.set(id,row);
    }
    return map;
  }
  function l10n(x,label){
    if(!sameKeys(x,LANGS))err(label,'musí obsahovať presne sk, en, de, es, fr');
    for(const lang of LANGS)if(!text(x?.[lang]))err(label,`chýba text pre ${lang}`);
  }
  function rect(r,w,h,label) {
    if(!Array.isArray(r)||r.length!==4||!r.every(int)||!(0<=r[0]&&r[0]<r[2]&&r[2]<=w&&0<=r[1]&&r[1]<r[3]&&r[3]<=h))
      {err(label,'obdĺžnik musí byť platný a vo vnútri scény');return null;}
    return [r[2]-r[0],r[3]-r[1]];
  }
  function colors(x,label){if(!Array.isArray(x)||x.length!==2||!x.every(c=>typeof c==='string'&&COLOR.test(c)))err(label,'očakávané 2 HEX farby');}
  function mapSpec(m,label) {
    if(m===undefined)return; if(!isObject(m)){err(label,'neplatná mapa');return;}
    if(m.layout!==undefined&&!['zigzag','wave','serpentine','beach','seaside'].includes(m.layout))err(label,'neznáma šablóna mapy');
    if(m.pts!==undefined&&(!Array.isArray(m.pts)||m.pts.length!==LEVELS||!m.pts.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1))||new Set(m.pts.map(p=>p.join(','))).size!==LEVELS))err(label,'vlastná mapa musí mať 10 rôznych bodov v rozsahu 0–1');
    if(m.water!==undefined)colors(m.water,label+'.water');
    for(const key of ['path','sand'])if(m[key]!==undefined&&!(typeof m[key]==='string'&&COLOR.test(m[key])))err(label+'.'+key,'neplatná HEX farba');
    if(m.deco!==undefined&&(!Array.isArray(m.deco)||!m.deco.every(text)))err(label,'neplatné dekorácie');
  }
  const themes=unique(arr(json('content/catalog/themes.json')?.themes,'themes'),'id','themes');
  const pets=unique(arr(json('content/catalog/pets.json')?.pets,'pets'),'id','pets');
  const avatars=unique(arr(json('content/catalog/avatars.json')?.avatars,'avatars'),'id','avatars');
  const locales=Object.fromEntries(LANGS.map(l=>[l,json('locales/'+l+'.json')]));
  for(const lang of LANGS){
    if(!isObject(locales[lang]))err('locales/'+lang,'neplatný slovník rozhrania');
    else for(const [key,value] of Object.entries(locales[lang]))if(!text(value))err('locales/'+lang,`chýba text ${key}`);
  }
  if(!themes.size)err('themes','chýbajú témy');
  if(!pets.size)err('pets','chýbajú maznáčikovia');
  if(!avatars.size)err('avatars','chýbajú avatary');
  for(const [id,t] of themes){
    if(!['published','draft','prepared','seasonal','archived'].includes(t.status))err(id,'neplatný stav témy');
    if(t.special!==undefined&&typeof t.special!=='boolean')err(id,'special musí byť boolean');
  }
  const published=[...themes.values()].filter(t=>t.status==='published');
  const ids=new Set(),folders=new Set(),orders=new Set(),voicePaths=new Set(),musicPaths=new Set();
  for(const [id,p] of pets){
    counts.pets++;if(!themes.has(p.theme)||!text(p.name))err(id,'neplatná téma alebo meno maznáčika');
    img(p.image,id+'.image');
  }
  for(const [id,a] of avatars){
    counts.avatars++;if(!themes.has(a.theme)||!text(a.name)||!VOICES.includes(a.voice))err(id,'neplatná téma, meno alebo hlas avatara');
    if(typeof a.color!=='string'||!COLOR.test(a.color))err(id,'neplatná farba avatara');
    img(a.image,id+'.image');
    for(const l of LANGS)if(!text(locales[l]?.['avN_'+a.name]))err(id,`chýba meno avatara pre ${l}`);
  }
  const regular=published.filter(t=>!t.special);
  if(!regular.length)err('themes','žiadna zverejnená bežná téma');
  if(published.filter(t=>t.special).length!==1)err('themes','očakávaná jedna Veľká výzva');
  for(const t of published){
    const id=t.id; counts.themes++;
    if(!int(t.order)||t.order<1||orders.has(t.order))err(id,'neplatné alebo duplicitné poradie');
    orders.add(t.order);l10n(t.name,id+'.name');colors(t.colors,id+'.colors');
    img(t.card,id+'.card');mapSpec(t.map,id+'.map');
    if(mp3(t.music,id+'.music','music/'))musicPaths.add(t.music);
    if(t.special){
      if(id!==SPECIAL||t.folder!==null||t.unlock?.completedThemes!==3||regular.length<3)
        err(id,'neplatná Veľká výzva (3 dokončené témy, bez vlastného priečinka)');
      const rewards=arr(t.pets,id+'.pets');
      if(rewards.length!==3||new Set(rewards).size!==3)err(id,'očakávané 3 rôzne odmeny');
      for(const [i,pid] of rewards.entries()){
        const p=pets.get(pid);
        if(!p||p.theme!==id||p.secret!==true||p.unlock?.theme!==id||p.unlock?.level!==LEVELS||p.unlock?.stars!==3||p.unlock?.wins!==i+1)err(id,`neplatná odmena alebo poradie ${String(pid)}`);
      }
      continue;
    }
    counts.regular++;
    if(id===SPECIAL)err(id,'ID special je vyhradené pre Veľkú výzvu');
    const pet=pets.get(t.pet), av=avatars.get(t.avatar);
    if(!pet||pet.theme!==id||pet.secret===true||pet.unlock?.theme!==id||pet.unlock?.level!==LEVELS||pet.unlock?.stars!==3)err(id,'chýba správny maznáčik za 3★ v 10. leveli');
    if(!av||av.theme!==id)err(id,'chýba správny avatar témy');
    if(typeof t.folder!=='string'||!ID.test(t.folder)||folders.has(t.folder)){err(id,'neplatný alebo duplicitný priečinok témy');continue;}
    folders.add(t.folder);
    const base='content/themes/'+t.folder+'/', th=json(base+'theme.json'),sc=json(base+'scene.json');
    if(!isObject(th)||!isObject(sc)){err(id,'neplatná téma alebo scéna');continue;}
    if(th.id!==id||sc.id!==id||th.poradie!==t.order)err(id,'ID alebo poradie v katalógu, téme a scéne nesedí');
    l10n(th.nazov,id+'.nazov');for(const l of LANGS)if(th.nazov?.[l]!==t.name?.[l])err(id,`názov témy nesedí pre ${l}`);
    const words=unique(arr(th.predmety,id+'.predmety'),'id',id+'.predmety');
    const objects=unique(arr(sc.items,id+'.scena'),'id',id+'.scena');
    if(words.size!==ITEMS||objects.size!==ITEMS)err(id,`očakávaných ${ITEMS} predmetov v slovníku aj scéne (nájdené ${words.size}/${objects.size})`);
    const w=sc.w,h=sc.h;
    if(!int(w)||!int(h)||w<=0||h<=0)err(id,'neplatné rozmery scény');
    img(sc.image,id+'.pozadie',[w,h]);
    for(const [wid,item] of words){
      counts.items++;
      if(ids.has(wid)||!wid.startsWith(id+'-'))err(wid,'duplicitné globálne ID alebo nesprávny prefix témy');
      ids.add(wid);
      if(!objects.has(wid))err(wid,'predmet nemá oblasť v scéne');
      l10n(item.nazov,wid+'.nazov');
      if(!sameKeys(item.zvuk,LANGS))err(wid+'.zvuk','očakávaných 5 jazykových ciest');
      for(const l of LANGS){
        const template=item.zvuk?.[l],prefix=`audio/{hlas}/${l}/`;
        if(typeof template!=='string'||!template.startsWith(prefix)||! /^[\p{L}\p{N}_-]+\.mp3$/u.test(template.slice(prefix.length))){err(wid,`neplatná cesta zvuku ${l}`);continue;}
        for(const v of VOICES){
          const p=template.replace('{hlas}',v);
          if(voicePaths.has(p))err(wid,`duplicitná nahrávka ${p}`);
          else if(mp3(p,wid+' '+l+'/'+v,`audio/${v}/${l}/`))counts.voices++;
          voicePaths.add(p);
        }
      }
    }
    for(const [oid,it] of objects){
      if(!words.has(oid))err(oid,'oblasť scény nemá predmet v slovníku');
      rect(it.box,w,h,oid+'.box');
      if(typeof it.big!=='boolean')err(oid,'chýba big (true/false)');
      if(it.diff!==undefined&&![1,2,3].includes(it.diff))err(oid,'náročnosť musí byť 1–3');
      if(!isObject(it.cut))err(oid,'chýba výrez predmetu');
      else {
        const d=rect(it.cut.rect,w,h,oid+'.cut.rect');const shape=img(it.cut.src,oid+'.cut.src',d);
        if(it.cut.alphaBox!==undefined){
          const a=it.cut.alphaBox;
          if(!Array.isArray(a)||a.length!==6||!a.every(int)||!(0<=a[0]&&a[0]<a[2]&&a[2]<=a[4]&&0<=a[1]&&a[1]<a[3]&&a[3]<=a[5])||(shape&&(a[4]!==shape[0]||a[5]!==shape[1])))err(oid,'neplatný alphaBox výrezu');
        }
      }
      if(it.big===false&&!isObject(it.patch))err(oid,'malému predmetu chýba dokreslenie pozadia');
      if(it.patch!==undefined){if(!isObject(it.patch))err(oid,'neplatný patch');else img(it.patch.src,oid+'.patch.src',rect(it.patch.rect,w,h,oid+'.patch.rect'));}
      if(it.alts!==undefined)for(const [i,a] of arr(it.alts,oid+'.alts').entries())rect(a,w,h,oid+'.alts['+i+']');
    }
  }
  counts.music=musicPaths.size;
  if(counts.voices!==counts.items*LANGS.length*VOICES.length)err('audio',`očakávaných ${counts.items*10} nahrávok, platných ${counts.voices}`);
  return {errors,counts};
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=fileURLToPath(new URL('../',import.meta.url));
  const result=validateContent(root);
  if(result.errors.length){
    console.error(`Obsah neprešiel kontrolou (${result.errors.length} chýb):\n- ${result.errors.join('\n- ')}`);
    process.exitCode=1;
  }else console.log('Obsah overený:',JSON.stringify(result.counts));
}
