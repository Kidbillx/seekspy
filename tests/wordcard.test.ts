import { describe, expect, it } from 'vitest';
import { LANGS, defaultSettings, loadSettings, normalizeSettings, saveSettings, SETTINGS_KEY, type Lang } from '../src/save/profile';
import { bubbleTranslations } from '../src/logic/wordcard';
import { parseImport } from '../src/save/transfer';
import { newProfile } from '../src/save/profile';

const cat = {themes:['vianoce'],pets:['pet-tinko'],specialPets:[],avatars:['av-1']};
const mem = () => { const m = new Map<string,string>(); return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)}; };

describe('výber jazykov bubliny',()=>{
 it('staré aj nové profily predvolene ukazujú pôvodné štyri preklady',()=>{
   expect(defaultSettings().bubbleLangs).toEqual(LANGS);
   expect(normalizeSettings({voice:50}).bubbleLangs).toEqual(LANGS);
   expect(normalizeSettings({hlas:'chlapec'},true).bubbleLangs).toEqual(LANGS);
 });
 it('všetkých 32 kombinácií × 5 hlavných jazykov funguje bez duplicít',()=>{
   for(const main of LANGS)for(let mask=0;mask<32;mask++){
     const selected=LANGS.filter((_,i)=>Boolean(mask&(1<<i)));
     const extras=bubbleTranslations(main,selected);
     expect(extras).toEqual(selected.filter(l=>l!==main));
     expect(new Set(extras).size).toBe(extras.length);
     expect(extras.length).toBeLessThanOrEqual(4);
     expect(extras).not.toContain(main);
   }
 });
 it('prázdny výber znamená iba hlavné slovíčko',()=>{
   expect(normalizeSettings({bubbleLangs:[]}).bubbleLangs).toEqual([]);
   expect(bubbleTranslations('fr',[])).toEqual([]);
 });
 it('odmietne neplatné hodnoty a normalizuje poradie/duplicity',()=>{
   expect(normalizeSettings({bubbleLangs:['fr','sk','fr','it',1,null,{}]}).bubbleLangs).toEqual(['sk','fr']);
   expect(normalizeSettings({bubbleLangs:'sk'}).bubbleLangs).toEqual(LANGS);
 });
 it('nastavenie sa zachová pri uložení a opätovnom načítaní',()=>{
   const s=mem();const v={...defaultSettings(),bubbleLangs:['de','fr'] as Lang[]};
   expect(saveSettings(s,v)).toBe(true);expect(loadSettings(s)).toEqual(v);
   expect(JSON.parse(s.getItem(SETTINGS_KEY)!).bubbleLangs).toEqual(['de','fr']);
 });
 it('export/import zachová výber aj existujúci profil',()=>{
   const profile=newProfile('Test','av-1','sk','pet-tinko');const settings={...defaultSettings(),bubbleLangs:['es'] as Lang[]};
   expect(parseImport(JSON.stringify({format:'ultraseek-profile',version:1,profile,settings}),cat)).toEqual({profile,settings});
 });
});
