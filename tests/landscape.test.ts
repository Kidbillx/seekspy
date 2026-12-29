import { describe, expect, it } from 'vitest';
import { defaultSettings, loadSettings, normalizeSettings, saveSettings, SETTINGS_KEY, newProfile } from '../src/save/profile';
import { parseImport } from '../src/save/transfer';

const cat = {themes:['vianoce'],pets:['pet-tinko'],specialPets:[],avatars:['av-1']};
describe('rada pre mobil na šírku',()=>{
  it('staré profily a neplatné hodnoty radu neskrývajú',()=>{
    expect(defaultSettings().landscapeAdviceDismissed).toBe(false);
    expect(normalizeSettings({voice:30}).landscapeAdviceDismissed).toBe(false);
    expect(normalizeSettings({landscapeAdviceDismissed:1}).landscapeAdviceDismissed).toBe(false);
    expect(normalizeSettings({landscapeAdviceDismissed:true},true).landscapeAdviceDismissed).toBe(false);
  });
  it('zavretie rady sa zachová pri uložení, načítaní i prenose profilu',()=>{
    const m = new Map<string,string>();
    m.set(SETTINGS_KEY, JSON.stringify({voice:30}));
    const store={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k)};
    const settings={...loadSettings(store),landscapeAdviceDismissed:true};
    expect(saveSettings(store,settings)).toBe(true);
    expect(loadSettings(store)).toEqual(settings);
    const profile=newProfile('Test','av-1','sk','pet-tinko');
    expect(parseImport(JSON.stringify({format:'ultraseek-profile',version:1,profile,settings}),cat)).toEqual({profile,settings});
  });
});
