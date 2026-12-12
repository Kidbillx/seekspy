/** Profil hráča uložený v zariadení. Má číslo verzie; starší profil sa pri načítaní prevedie. */
import { emptyProgress, type Progress } from '../logic/progress';
import { LEVELS } from '../logic/rules';

export const LANGS = ['sk', 'en', 'de', 'es', 'fr'] as const;
export type Lang = typeof LANGS[number];
export type Voice = 'dievca' | 'chlapec';

export interface Profile {
  v: 2;
  nick: string;
  avatar: string;
  pet: string;
  uiLang: Lang;
  wordLang: Lang;
  progress: Progress;
  /** Kúpené veci z obchodu: id → počet (pomocníci) alebo 1 (natrvalo). */
  inventory: Record<string, number>;
  /** Zapnuté veci: skupina → id. */
  equipped: Record<string, string>;
  tutorialDone: boolean;
  /** Prvé 4 bubliny z predchádzajúcej hry v každom leveli, aby sa neopakovali. */
  lastFirst: Record<string, string[]>;
}

export interface Settings { music: number; sfx: number; voice: number; mute: Record<string, boolean>; voiceType: Voice; rate: number; vibration: boolean; training: boolean }

export const PROFILE_KEY = 'ultraseek:profile';
export const SETTINGS_KEY = 'ultraseek:settings';
/** Kľúče z HTML prototypu (verzia 1). */
export const LEGACY_PROFILE_KEY = 'seekspy-profil';
export const LEGACY_SETTINGS_KEY = 'seekspy-set';

export const defaultSettings = (): Settings => ({ music: 40, sfx: 80, voice: 90, mute: {}, voiceType: 'dievca', rate: 1, vibration: true, training: false });

export function newProfile(nick: string, avatar: string, lang: Lang, firstPet: string): Profile {
  return { v: 2, nick, avatar, pet: firstPet, uiLang: lang, wordLang: lang, progress: emptyProgress(), inventory: {}, equipped: {}, tutorialDone: false, lastFirst: {} };
}

const isLang = (x: unknown): x is Lang => typeof x === 'string' && (LANGS as readonly string[]).includes(x);

/** Katalógy potrebné na prevod starého profilu (prototyp ukladal poradie, nie ID). */
export interface MigrationCatalog { themes: string[]; pets: string[]; specialPets: string[]; avatars: string[] }

/** Prevedie profil z prototypu (v1) alebo vráti platný v2. Neznáme údaje nahradí predvolenými. */
export function migrate(raw: any, cat: MigrationCatalog): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.v === 2) return { ...newProfile('', cat.avatars[0], 'sk', cat.pets[0]), ...raw, progress: { ...emptyProgress(), ...raw.progress } };
  if (raw.v !== 1) return null;
  const stars: Record<string, number[]> = {};
  for (const [t, arr] of Object.entries<any>(raw.prog ?? {})) {
    if (Array.isArray(arr)) stars[t] = Array.from({ length: LEVELS }, (_, i) => Math.max(0, Math.min(3, Number(arr[i]) || 0)));
  }
  const specialWins = Math.max(Number(raw.spWins) || 0, (stars.special?.[LEVELS - 1] ?? 0) >= 3 ? 1 : 0);
  const pets = [cat.pets[0]];
  cat.themes.forEach((t, i) => { if ((stars[t]?.[LEVELS - 1] ?? 0) >= 3 && cat.pets[i] && !pets.includes(cat.pets[i])) pets.push(cat.pets[i]); });
  cat.specialPets.slice(0, specialWins).forEach(p => pets.push(p));
  const allPets = [...cat.pets, ...cat.specialPets];
  const pet = allPets[Number(raw.pet)] && pets.includes(allPets[Number(raw.pet)]) ? allPets[Number(raw.pet)] : cat.pets[0];
  const d = String(raw.lastDay ?? '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const ui = isLang(raw.ui) ? raw.ui : 'sk';
  const inventory: Record<string, number> = {};
  for (const [k, v] of Object.entries<any>(raw.inv ?? {})) if (typeof v === 'number' && v > 0) inventory[k] = v;
  return {
    v: 2,
    nick: String(raw.nick ?? '').slice(0, 12),
    avatar: cat.avatars[Number(raw.av)] ?? cat.avatars[0],
    pet,
    uiLang: ui,
    wordLang: isLang(raw.wl) ? raw.wl : ui,
    progress: {
      coins: Math.max(0, Number(raw.coins) || 0),
      magnifiers: Math.max(0, Number(raw.lupy ?? 3) || 0),
      stars, pets, specialWins,
      lastDailyBonus: d ? `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}` : '',
    },
    inventory,
    equipped: typeof raw.eq === 'object' && raw.eq ? { ...raw.eq } : {},
    tutorialDone: !!raw.tut,
    lastFirst: {},
  };
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const parse = (s: string | null) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

export function loadProfile(store: KV, cat: MigrationCatalog): Profile | null {
  const p = migrate(parse(store.getItem(PROFILE_KEY)), cat) ?? migrate(parse(store.getItem(LEGACY_PROFILE_KEY)), cat);
  if (p && p.nick.trim().length >= 3) return p;
  return null;
}

export function saveProfile(store: KV, p: Profile) { try { store.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* plné úložisko */ } }

export function loadSettings(store: KV): Settings {
  const s = parse(store.getItem(SETTINGS_KEY));
  if (s) return { ...defaultSettings(), ...s };
  const old = parse(store.getItem(LEGACY_SETTINGS_KEY));
  if (old) return { ...defaultSettings(), music: old.music ?? 40, sfx: old.sfx ?? 80, voice: old.voice ?? 90, mute: old.mute ?? {}, voiceType: old.hlas === 'chlapec' ? 'chlapec' : 'dievca', rate: old.rate ?? 1, vibration: old.vib ?? true };
  return defaultSettings();
}

export function saveSettings(store: KV, s: Settings) { try { store.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* plné úložisko */ } }

export function wipe(store: KV) { [PROFILE_KEY, SETTINGS_KEY, LEGACY_PROFILE_KEY, LEGACY_SETTINGS_KEY].forEach(k => store.removeItem(k)); }
