import { describe, it, expect } from 'vitest';
import { applyChosenLang, chosenLang, guessLang, LANG_KEY, rememberLang, savedLang, WEB_LANG_KEY } from '../src/save/lang';
import { LANGS, newProfile, PROFILE_KEY, saveProfile } from '../src/save/profile';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const stored = (s: ReturnType<typeof mem>) => JSON.parse(s.getItem(PROFILE_KEY)!);

describe('spoločný jazyk webu a hry', () => {
  it('voľba z webu prepíše jazyk hry v profile, slovíčka a postup ostanú (všetky kombinácie)', () => {
    for (const web of LANGS) for (const ui of LANGS) for (const word of LANGS) {
      const s = mem(), p = newProfile('Audit', 'av-1', ui, 'pet-tinko');
      p.wordLang = word; p.progress.coins = 77; saveProfile(s, p); const before = stored(s);
      rememberLang(web, s); applyChosenLang(s, p);
      expect(stored(s)).toEqual({ ...before, uiLang: web });
    }
  });
  it('bez voľby alebo pri neplatnej hodnote ostane jazyk profilu', () => {
    const s = mem(), p = newProfile('Audit', 'av-1', 'sk', 'pet-tinko');
    s.setItem(WEB_LANG_KEY, 'en'); applyChosenLang(s, p); expect(p.uiLang).toBe('sk'); // starý záznam mohol byť len odhad
    s.setItem(LANG_KEY, 'xx'); applyChosenLang(s, p); expect(p.uiLang).toBe('sk'); expect(chosenLang(s)).toBeNull();
  });
  it('prehliadač v inom jazyku dostane angličtinu', () => {
    for (const b of ['cs-CZ', 'pl', 'hu-HU', 'zh-CN', '']) expect(guessLang(mem(), b)).toBe('en');
    for (const l of LANGS) expect(guessLang(mem(), l + '-XX')).toBe(l);
  });
  it('hlásenia pred spustením: voľba, profil, starý záznam, prehliadač', () => {
    const s = mem(); expect(savedLang(s, 'fr')).toBe('fr');
    s.setItem(WEB_LANG_KEY, 'es'); expect(savedLang(s, 'fr')).toBe('es');
    s.setItem(PROFILE_KEY, '{broken'); expect(savedLang(s, 'fr')).toBe('es');
    s.setItem(PROFILE_KEY, '{"uiLang":"de"}'); expect(savedLang(s, 'fr')).toBe('de');
    rememberLang('sk', s); expect(savedLang(s, 'fr')).toBe('sk');
  });
});
