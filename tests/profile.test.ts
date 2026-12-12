import { describe, it, expect } from 'vitest';
import { migrate, loadProfile, saveProfile, loadSettings, defaultSettings, PROFILE_KEY, LEGACY_PROFILE_KEY, LEGACY_SETTINGS_KEY } from '../src/save/profile';
import { hitTest } from '../src/logic/hit';
import { shuffleAvoiding, mulberry32 } from '../src/logic/random';

const cat = { themes: ['vianoce', 'halloween'], pets: ['pet-tinko', 'pet-flip'], specialPets: ['pet-rexo', 'pet-lumi', 'pet-zip'], avatars: ['av-1', 'av-2'] };
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }; };

describe('profil', () => {
  it('prevedie profil z prototypu', () => {
    const p = migrate({ v: 1, nick: 'Ema', av: 1, pet: 1, coins: 50, lupy: 4, ui: 'de', wl: 'fr', tut: 1, lastDay: '2026-12-9', spWins: 2,
      prog: { vianoce: [3, 3, 3, 3, 3, 3, 3, 3, 3, 2], halloween: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] } }, cat)!;
    expect(p).toMatchObject({ v: 2, nick: 'Ema', avatar: 'av-2', pet: 'pet-flip', uiLang: 'de', wordLang: 'fr', tutorialDone: true });
    expect(p.progress).toMatchObject({ coins: 50, magnifiers: 4, specialWins: 2, lastDailyBonus: '2026-12-09' });
    expect(p.progress.pets).toEqual(['pet-tinko', 'pet-flip', 'pet-rexo', 'pet-lumi']);
  });
  it('nemá maznáčika, ktorého hráč nezískal', () => {
    expect(migrate({ v: 1, nick: 'Ema', pet: 1, prog: {} }, cat)!.pet).toBe('pet-tinko');
  });
  it('načíta starý kľúč a uloží nový', () => {
    const s = mem();
    s.setItem(LEGACY_PROFILE_KEY, JSON.stringify({ v: 1, nick: 'Jano', prog: {} }));
    const p = loadProfile(s, cat)!;
    expect(p.nick).toBe('Jano');
    saveProfile(s, p);
    expect(JSON.parse(s.getItem(PROFILE_KEY)!).v).toBe(2);
    expect(loadProfile(s, cat)!.nick).toBe('Jano');
  });
  it('bez prezývky profil nie je', () => expect(loadProfile(mem(), cat)).toBeNull());
  it('pokazený záznam nevadí', () => { const s = mem(); s.setItem(PROFILE_KEY, '{oops'); expect(loadProfile(s, cat)).toBeNull(); });
  it('nastavenia zo starého kľúča', () => {
    const s = mem(); s.setItem(LEGACY_SETTINGS_KEY, JSON.stringify({ hlas: 'chlapec', music: 10 }));
    expect(loadSettings(s)).toMatchObject({ voiceType: 'chlapec', music: 10, sfx: 80 });
  });
});

describe('zásah a miešanie', () => {
  const t = [{ id: 'a', box: [0, 0, 100, 100] as const }, { id: 'b', box: [50, 50, 150, 150] as const }];
  it('pri prekryve bližší stred', () => { expect(hitTest(60, 60, t)).toBe('a'); expect(hitTest(95, 95, t)).toBe('b'); });
  it('mimo = null', () => expect(hitTest(200, 10, t)).toBeNull());
  it('malá oblasť sa zväčší', () => {
    const s = [{ id: 'k', box: [100, 100, 104, 104] as const }];
    expect(hitTest(120, 102, s)).toBeNull();
    expect(hitTest(120, 102, s, 44)).toBe('k');
  });
  it('prvé štyri sa nezopakujú', () => {
    const list = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const rng = mulberry32(1);
    let prev: string[] | undefined;
    for (let i = 0; i < 50; i++) {
      const a = shuffleAvoiding(list, x => x, prev, 4, rng);
      const first = a.slice(0, 4);
      if (prev) expect([...first].sort().join()).not.toBe([...prev].sort().join());
      prev = first;
    }
  });
});

describe('nastavenia: tréning', () => {
  it('predvolene vypnutý a starý uložený stav ho dostane doplnený', () => {
    expect(defaultSettings().training).toBe(false);
    const store = { getItem: () => JSON.stringify({ music: 10 }), setItem() {}, removeItem() {} };
    expect(loadSettings(store as any).training).toBe(false);
  });
});
