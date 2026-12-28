import { describe, expect, it, vi } from 'vitest';
import { acquireSession, GuardedStore, SESSION_LOCK, type Lease } from '../src/save/session';
import { PROFILE_KEY, SETTINGS_KEY, LEGACY_PROFILE_KEY, newProfile, loadProfile, saveProfile, wipe } from '../src/save/profile';
import { buyHelp } from '../src/logic/shop';

const mem = () => { const m = new Map<string,string>(); return { getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>void m.set(k,v),removeItem:(k:string)=>void m.delete(k) }; };
const lease = (): Lease => { let open=true; return { get active(){ return open; }, release(){open=false;} }; };
const cat = {themes:['vianoce'],pets:['pet-tinko'],specialPets:[],avatars:['av-1']};

/** Jednoduchá náhrada Web Locks: natívne správanie navyše overujeme v Chromium. */
function fakeLocks() {
  let busy = false;
  const request = vi.fn(async (_name: string, _opts: LockOptions, callback: LockGrantedCallback<unknown>) => {
    if (busy) return callback(null);
    busy = true;
    try { return await callback({name:SESSION_LOCK,mode:'exclusive'} as Lock); }
    finally { busy = false; }
  });
  return { request } as unknown as Pick<LockManager,'request'>;
}

describe('exkluzívna relácia',()=>{
  it('druhá karta sa nedostane k zámku, po uvoľnení sa dostane',async()=>{
    const locks=fakeLocks(), a=await acquireSession(locks);
    expect(a.kind).toBe('acquired'); if(a.kind!=='acquired')return;
    expect(await acquireSession(locks)).toEqual({kind:'busy'});
    a.lease.release(); expect(a.lease.active).toBe(false); a.lease.release();
    await new Promise(r=>setTimeout(r,0));
    const b=await acquireSession(locks);expect(b.kind).toBe('acquired');if(b.kind==='acquired')b.lease.release();
  });
  it('bez Web Locks alebo pri jeho odmietnutí sa profil neotvára na zápis',async()=>{
    expect(await acquireSession()).toEqual({kind:'unavailable'});
    const errors={request:()=>Promise.reject(new Error('blocked'))} as unknown as Pick<LockManager,'request'>;
    expect(await acquireSession(errors)).toEqual({kind:'unavailable'});
  });
});

describe('ochrana posledného uloženého profilu',()=>{
  it('nákup, nastavenia a vymazanie bežne fungujú',()=>{
    const raw=mem(),s=new GuardedStore(raw,lease(),vi.fn());
    const p=newProfile('Audit','av-1','sk','pet-tinko');p.progress.coins=100;
    saveProfile(s,p);expect(buyHelp(p,'mag1')).toBe('ok');saveProfile(s,p);
    expect(loadProfile(raw,cat)!.progress).toMatchObject({coins:90,magnifiers:4});
    s.setItem(SETTINGS_KEY,'{}');s.setItem(LEGACY_PROFILE_KEY,'{}');wipe(s);
    expect(raw.getItem(PROFILE_KEY)).toBeNull();expect(raw.getItem(LEGACY_PROFILE_KEY)).toBeNull();
  });
  it('zastaraný profil nikdy neprepíše novší zápis',()=>{
    const raw=mem(),p=newProfile('Audit','av-1','sk','pet-tinko');p.progress.coins=100;saveProfile(raw,p);
    const changed=vi.fn(),old=new GuardedStore(raw,lease(),changed),stale=loadProfile(old,cat)!;
    buyHelp(p,'mag1');saveProfile(raw,p);saveProfile(old,stale);
    expect(changed).toHaveBeenCalledTimes(1);expect(loadProfile(raw,cat)!.progress.coins).toBe(90);
    expect(()=>old.removeItem(PROFILE_KEY)).toThrow();expect(loadProfile(raw,cat)!.progress.magnifiers).toBe(4);
  });
  it('vymazaný profil sa neobnoví zo starej karty',()=>{
    const raw=mem(),p=newProfile('Audit','av-1','sk','pet-tinko');saveProfile(raw,p);
    const stale=new GuardedStore(raw,lease(),vi.fn());wipe(raw);saveProfile(stale,p);
    expect(raw.getItem(PROFILE_KEY)).toBeNull();
  });
  it('po uvoľnení zámku oneskorený callback nezapisuje',()=>{
    const raw=mem(),hold=lease(),store=new GuardedStore(raw,hold,vi.fn());
    store.setItem(PROFILE_KEY,'first');hold.release();expect(()=>store.setItem(PROFILE_KEY,'late')).toThrow();
    expect(raw.getItem(PROFILE_KEY)).toBe('first');
  });
  it('cudzí zápis nastavení blokuje aj ďalšie zápisy profilu',()=>{
    const raw=mem(),on=vi.fn(),store=new GuardedStore(raw,lease(),on);
    raw.setItem(SETTINGS_KEY,'new');expect(store.checkCurrent()).toBe(false);
    expect(()=>store.setItem(PROFILE_KEY,'stale')).toThrow();expect(raw.getItem(PROFILE_KEY)).toBeNull();expect(on).toHaveBeenCalledTimes(1);
  });
});
