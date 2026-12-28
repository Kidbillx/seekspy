import {describe,it,expect} from 'vitest';
import {BACKUP_PROFILE_KEY,PROFILE_KEY,LEGACY_PROFILE_KEY,SETTINGS_KEY,MAX_SAVE_SIZE,newProfile,loadProfileState,saveProfile,saveSettings,loadSettings,wipe,validateV2,type KV} from '../src/save/profile';
import {parseImport} from '../src/save/transfer';
import {buyHelp} from '../src/logic/shop';
const cat={themes:['vianoce'],pets:['pet-tinko'],specialPets:[],avatars:['av-1']};
const mem=()=>{const m=new Map<string,string>();return {getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)};};
const base=()=>{const p=newProfile('Audit','av-1','sk','pet-tinko');p.progress.coins=100;p.progress.stars.vianoce=[3,2,1,0,0,0,0,0,0,0];p.progress.pets=['pet-tinko'];p.inventory.shield=1;return p;};
const fail=(store:KV,key:string):KV=>({...store,setItem(k,v){if(k===key)throw new DOMException('Quota','QuotaExceededError');store.setItem(k,v);}});

describe('integrita profilu',()=>{
 it('zachová platný profil bez zmeny hviezd, mincí alebo inventára',()=>expect(validateV2(base())).toEqual(base()));
 it('odmietne neplatný nick, progress, záporné mince, NaN, nekonečno, zlý typ hviezd a inventára',()=>{
   const p=base();for(const raw of [{...p,nick:null},{...p,progress:null},{...p,progress:{...p.progress,coins:-1}},{...p,progress:{...p.progress,coins:NaN}},{...p,progress:{...p.progress,coins:Infinity}},{...p,progress:{...p.progress,stars:{vianoce:[4]}}},{...p,inventory:{shield:'1'}},{...p,uiLang:'bad'}])expect(validateV2(raw)).toBeNull();
 });
 it('chýbajúce voliteľné údaje staršej v2 doplní bezpečne',()=>{const {inventory,equipped,lastFirst,...older}=base();expect(inventory.shield).toBe(1);expect(equipped).toEqual({});expect(lastFirst).toEqual({});expect(validateV2(older)).toMatchObject({inventory:{},equipped:{},lastFirst:{},progress:older.progress});});
 it('neúplný kritický postup sa nenahradí predvolenými hodnotami',()=>{expect(validateV2({...base(),progress:{}})).toBeNull();});
 it('poškodený v1 s neplatným typom ostane v obnove',()=>{const s=mem();s.setItem(LEGACY_PROFILE_KEY,JSON.stringify({v:1,nick:'Mimi',coins:{toString:0},prog:{}}));expect(loadProfileState(s,cat)).toMatchObject({kind:'recovery',candidate:null});});
 it('odmietne nebezpečné mapové kľúče',()=>{const p=base(),raw=JSON.parse(JSON.stringify(p));raw.progress.stars=JSON.parse('{"__proto__":[3]}');expect(validateV2(raw)).toBeNull();});
 it('poškodený stav bez zálohy nezmení ani nezačne nový profil',()=>{const s=mem();s.setItem(PROFILE_KEY,'{"v":2,"nick":null}');const state=loadProfileState(s,cat);expect(state).toMatchObject({kind:'recovery',candidate:null});expect(s.getItem(PROFILE_KEY)).toBe('{"v":2,"nick":null}');});
 it('z neznámej budúcej verzie neurobí nový profil',()=>{const s=mem();s.setItem(PROFILE_KEY,'{"v":42}');expect(loadProfileState(s,cat).kind).toBe('recovery');});
 it('legitímna migrácia v1 stále funguje',()=>{const s=mem();s.setItem(LEGACY_PROFILE_KEY,JSON.stringify({v:1,nick:'Mimi',coins:30,prog:{vianoce:[3]}}));expect(loadProfileState(s,cat)).toMatchObject({kind:'ok',profile:{v:2,nick:'Mimi',progress:{coins:30,stars:{vianoce:[3,0,0,0,0,0,0,0,0,0]}}}});});
 it('pri platnej v2 záloha ani starý záznam neprepíšu novší hlavný profil',()=>{const s=mem(),p=base();saveProfile(s,p);buyHelp(p,'mag1');saveProfile(s,p);expect(loadProfileState(s,cat)).toMatchObject({kind:'ok',profile:{progress:{coins:90,magnifiers:4}}});});
});
describe('zápis a obnova',()=>{
 it('vytvorí prvú zálohu, potom uchová predchádzajúci platný stav',()=>{const s=mem(),p=base();expect(saveProfile(s,p)).toEqual({saved:true,backup:true});expect(JSON.parse(s.getItem(BACKUP_PROFILE_KEY)!).progress.coins).toBe(100);buyHelp(p,'mag1');expect(saveProfile(s,p)).toEqual({saved:true,backup:true});expect(JSON.parse(s.getItem(PROFILE_KEY)!).progress.coins).toBe(90);expect(JSON.parse(s.getItem(BACKUP_PROFILE_KEY)!).progress.coins).toBe(100);saveProfile(s,p);expect(JSON.parse(s.getItem(BACKUP_PROFILE_KEY)!).progress.coins).toBe(100);});
 it('pri poruche hlavného zápisu vráti zlyhanie; pôvodný stav a záloha ostanú',()=>{const s=mem(),p=base();saveProfile(s,p);buyHelp(p,'mag1');expect(saveProfile(fail(s,PROFILE_KEY),p)).toEqual({saved:false,backup:false});expect(JSON.parse(s.getItem(PROFILE_KEY)!).progress.coins).toBe(100);expect(JSON.parse(s.getItem(BACKUP_PROFILE_KEY)!).progress.coins).toBe(100);expect(saveProfile(s,p).saved).toBe(true);});
 it('porucha zálohy nezruší úspešný hlavný zápis, je hlásená osobitne',()=>{const s=mem(),p=base();expect(saveProfile(fail(s,BACKUP_PROFILE_KEY),p)).toEqual({saved:true,backup:false});expect(JSON.parse(s.getItem(PROFILE_KEY)!).nick).toBe('Audit');expect(s.getItem(BACKUP_PROFILE_KEY)).toBeNull();expect(saveProfile(s,p)).toEqual({saved:true,backup:true});});
 it('po poškodení hlavného záznamu ponúkne zálohu bez automatickej zmeny',()=>{const s=mem(),p=base();saveProfile(s,p);s.setItem(PROFILE_KEY,'{broken');const state=loadProfileState(s,cat);expect(state).toMatchObject({kind:'recovery',candidate:p});expect(s.getItem(PROFILE_KEY)).toBe('{broken');if(state.kind==='recovery'&&state.candidate)expect(saveProfile(s,state.candidate).saved).toBe(true);expect(loadProfileState(s,cat)).toMatchObject({kind:'ok',profile:p});});
 it('ak hlavný záznam zmizne a záloha existuje, ponúkne obnovu namiesto nového hráča',()=>{const s=mem(),p=base();saveProfile(s,p);s.removeItem(PROFILE_KEY);expect(loadProfileState(s,cat)).toMatchObject({kind:'recovery',candidate:p});});
 it('vymazanie odstráni aj poslednú zálohu',()=>{const s=mem();saveProfile(s,base());wipe(s);expect(s.getItem(BACKUP_PROFILE_KEY)).toBeNull();expect(loadProfileState(s,cat).kind).toBe('new');});
 it('poškodený profil sa neuloží',()=>{const s=mem(),p=base();saveProfile(s,p);p.progress.coins=-5;expect(saveProfile(s,p).saved).toBe(false);expect(JSON.parse(s.getItem(PROFILE_KEY)!).progress.coins).toBe(100);});
 it('nastavenia s poškodenými typmi sa načítajú bezpečne',()=>{const s=mem();s.setItem(SETTINGS_KEY,JSON.stringify({music:'bad',voice:200,mute:null,rate:123,vibration:'true'}));expect(loadSettings(s)).toMatchObject({music:40,voice:100,mute:{},rate:1,vibration:true});expect(saveSettings(fail(s,SETTINGS_KEY),{...loadSettings(s),music:20})).toBe(false);});
});
describe('prenos',()=>{
 it('exportovaný v2 formát sa dá načítať vrátane nastavení',()=>{const p=base(),s=mem(),settings=loadSettings(s);expect(parseImport(JSON.stringify({format:'ultraseek-profile',version:1,profile:p,settings}),cat)).toEqual({profile:p,settings});});
 it('z exportu poškodených údajov obnoví len validný záznam zálohy',()=>{const p=base();expect(parseImport(JSON.stringify({format:'ultraseek-recovery',version:1,records:{[PROFILE_KEY]:'{broken',[BACKUP_PROFILE_KEY]:JSON.stringify(p)}}),cat)?.profile).toEqual(p);});
 it('podporuje staršie surové profily a odmietne cudzie formáty',()=>{expect(parseImport(JSON.stringify(base()),cat)?.profile).toEqual(base());expect(parseImport('{broken',cat)).toBeNull();expect(parseImport(JSON.stringify({format:'foreign',version:1,profile:base()}),cat)).toBeNull();expect(parseImport(JSON.stringify({format:'ultraseek-profile',version:2,profile:base()}),cat)).toBeNull();expect(parseImport(' '.repeat(MAX_SAVE_SIZE+1),cat)).toBeNull();});
});
