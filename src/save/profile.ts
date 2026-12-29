/** Profil hráča uložený v zariadení. Má číslo verzie; starší profil sa pri načítaní prevedie. */
import { emptyProgress, localDay, type Progress } from '../logic/progress';
import { LEVELS } from '../logic/rules';
import { emptyLearn, normalizeLearn, type Learn } from '../logic/learn';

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
  /** Objavené slová, precvičovanie a čas. Má vlastnú verziu; profil ostáva v2, aby ho otvorilo aj staršie vydanie. */
  learn: Learn;
}

export interface Settings { music: number; sfx: number; voice: number; mute: Record<string, boolean>; voiceType: Voice; rate: number; vibration: boolean; training: boolean; bubbleLangs: Lang[]; landscapeAdviceDismissed: boolean }

export const PROFILE_KEY = 'ultraseek:profile';
export const SETTINGS_KEY = 'ultraseek:settings';
export const BACKUP_PROFILE_KEY = 'ultraseek:profile-backup';
export const MAX_SAVE_SIZE = 256 * 1024;
const MAX_PROFILE_SIZE = MAX_SAVE_SIZE - 8192; // rezerva pre formát exportu a nastavenia
/** Kľúče z HTML prototypu (verzia 1). */
export const LEGACY_PROFILE_KEY = 'seekspy-profil';
export const LEGACY_SETTINGS_KEY = 'seekspy-set';

export const defaultSettings = (): Settings => ({ music: 40, sfx: 80, voice: 90, mute: {}, voiceType: 'dievca', rate: 1, vibration: true, training: false, bubbleLangs: [...LANGS], landscapeAdviceDismissed: false });

export function newProfile(nick: string, avatar: string, lang: Lang, firstPet: string): Profile {
  return { v: 2, nick, avatar, pet: firstPet, uiLang: lang, wordLang: lang, progress: emptyProgress(), inventory: {}, equipped: {}, tutorialDone: false, lastFirst: {}, learn: emptyLearn(localDay()) };
}

const isLang = (x: unknown): x is Lang => typeof x === 'string' && (LANGS as readonly string[]).includes(x);

/** Katalógy potrebné na prevod starého profilu (prototyp ukladal poradie, nie ID). */
export interface MigrationCatalog { themes: string[]; pets: string[]; specialPets: string[]; avatars: string[] }

const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const safeKey = (k: string) => k.length > 0 && k.length <= 160 && !['__proto__', 'constructor', 'prototype'].includes(k);
const id = (v: unknown): v is string => typeof v === 'string' && safeKey(v);
const integer = (v: unknown, max = 1_000_000_000): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= max;
const values = <T>(v: unknown, ok: (x: unknown) => x is T): v is Record<string, T> => record(v) && Object.keys(v).length <= 1000 && Object.entries(v).every(([k, x]) => safeKey(k) && ok(x));
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 1000 && v.every(id);
const starsArray = (v: unknown): v is number[] => Array.isArray(v) && v.length <= LEVELS && v.every(x => integer(x, 3));
const validDay = (v: unknown): v is string => typeof v === 'string' && (v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v));

/** V2: doplní iba chýbajúce voliteľné údaje. Nesprávny typ nesmie potichu stratiť postup. */
export function validateV2(raw: unknown): Profile | null {
  if (!record(raw) || raw.v !== 2 || typeof raw.nick !== 'string' || raw.nick.trim().length < 3 || raw.nick.length > 128 || !id(raw.avatar) || !id(raw.pet) || !isLang(raw.uiLang) || !isLang(raw.wordLang) || !record(raw.progress)) return null;
  // Mince, lupy a hviezdy sú existujúci postup; neprítomnosť nie je dôvod na automatický reset.
  if (!['coins','magnifiers','stars','pets'].every(k => Object.hasOwn(raw.progress as object,k))) return null;
  const p = { ...emptyProgress(), ...raw.progress };
  if (!integer(p.coins) || !integer(p.magnifiers) || !integer(p.specialWins) || !values(p.stars, starsArray) || !ids(p.pets) || !validDay(p.lastDailyBonus)) return null;
  const inv = raw.inventory === undefined ? {} : raw.inventory;
  const eq = raw.equipped === undefined ? {} : raw.equipped;
  const last = raw.lastFirst === undefined ? {} : raw.lastFirst;
  if (!values(inv, integer) || !values(eq, id) || !values(last, ids) || (raw.tutorialDone !== undefined && typeof raw.tutorialDone !== 'boolean')) return null;
  return { v: 2, nick: raw.nick, avatar: raw.avatar, pet: raw.pet, uiLang: raw.uiLang, wordLang: raw.wordLang,
    progress: { coins: p.coins, magnifiers: p.magnifiers, specialWins: p.specialWins, stars: p.stars, pets: p.pets, lastDailyBonus: p.lastDailyBonus },
    inventory: inv, equipped: eq, tutorialDone: raw.tutorialDone === true, lastFirst: last, learn: normalizeLearn(raw.learn, localDay()) };
}

/** Prevedie profil z prototypu (v1) alebo vráti overený v2. */
export function migrate(raw: any, cat: MigrationCatalog): Profile | null {
  if (!record(raw)) return null;
  if (raw.v === 2) return validateV2(raw);
  if (raw.v !== 1 || typeof raw.nick !== 'string') return null;
  // Pôvodný formát bol pozičný. Odmietni nečakaný typ namiesto prepísania údajov nulami.
  if (raw.prog !== undefined && !record(raw.prog)) return null;
  if (raw.inv !== undefined && !record(raw.inv)) return null;
  if (raw.eq !== undefined && !record(raw.eq)) return null;
  const numberish = (v:unknown) => v == null || ((typeof v === 'number' || typeof v === 'string') && Number.isFinite(Number(v)));
  if (![raw.coins,raw.lupy,raw.spWins,raw.av,raw.pet].every(numberish) || (raw.lastDay != null && typeof raw.lastDay !== 'string')) return null;
  const count = (v: unknown, fallback = 0) => { const n = v == null ? fallback : Number(v); return Number.isFinite(n) ? Math.min(1_000_000_000, Math.max(0, Math.floor(n))) : fallback; };
  const stars: Record<string, number[]> = {};
  for (const [t, arr] of Object.entries(raw.prog ?? {})) {
    if (!safeKey(t) || !Array.isArray(arr) || arr.length > LEVELS || !arr.every(numberish)) return null;
    stars[t] = Array.from({ length: LEVELS }, (_, i) => Math.min(3, count(arr[i])));
  }
  const specialWins = Math.max(count(raw.spWins), (stars.special?.[LEVELS - 1] ?? 0) >= 3 ? 1 : 0);
  const pets = [cat.pets[0]];
  cat.themes.forEach((t, i) => { if ((stars[t]?.[LEVELS - 1] ?? 0) >= 3 && cat.pets[i] && !pets.includes(cat.pets[i])) pets.push(cat.pets[i]); });
  cat.specialPets.slice(0, specialWins).forEach(p => pets.push(p));
  const allPets = [...cat.pets, ...cat.specialPets];
  const selectedPet = allPets[Number(raw.pet)];
  const pet = selectedPet && pets.includes(selectedPet) ? selectedPet : cat.pets[0];
  const d = String(raw.lastDay ?? '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const ui = isLang(raw.ui) ? raw.ui : 'sk';
  const inventory: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw.inv ?? {})) if (safeKey(k) && integer(v) && v > 0) inventory[k] = v;
  const equipped: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw.eq ?? {})) if (safeKey(k) && id(v)) equipped[k] = v;
  return validateV2({
    v: 2, nick: raw.nick.slice(0, 12), avatar: cat.avatars[Number(raw.av)] ?? cat.avatars[0], pet, uiLang: ui, wordLang: isLang(raw.wl) ? raw.wl : ui,
    progress: { coins: count(raw.coins), magnifiers: count(raw.lupy, 3), stars, pets, specialWins,
      lastDailyBonus: d ? `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}` : '' },
    inventory, equipped, tutorialDone: !!raw.tut, lastFirst: {},
  });
}

export interface KV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

const parse = (s: string | null): unknown => { try { return s && s.length <= MAX_SAVE_SIZE ? JSON.parse(s) : null; } catch { return null; } };
export type ProfileState = {kind: 'new'} | {kind: 'ok'; profile: Profile} | {kind: 'recovery'; candidate: Profile | null; raw: Record<string, string>};

/** Ak existuje poškodený záznam, nikdy ho nevymeníme za nový profil bez rozhodnutia hráča. */
export function loadProfileState(store: KV, cat: MigrationCatalog): ProfileState {
  const primary = store.getItem(PROFILE_KEY), backup = store.getItem(BACKUP_PROFILE_KEY), legacy = store.getItem(LEGACY_PROFILE_KEY);
  const main = migrate(parse(primary), cat);
  if (main) return {kind:'ok', profile:main};
  const prior = migrate(parse(backup), cat), old = migrate(parse(legacy), cat);
  if (primary === null && backup === null && old) return {kind:'ok', profile:old};
  if (primary === null && backup === null && legacy === null) return {kind:'new'};
  const raw: Record<string, string> = {};
  if (primary !== null) raw[PROFILE_KEY] = primary;
  if (backup !== null) raw[BACKUP_PROFILE_KEY] = backup;
  if (legacy !== null) raw[LEGACY_PROFILE_KEY] = legacy;
  for (const key of [SETTINGS_KEY,LEGACY_SETTINGS_KEY]) { const value=store.getItem(key); if(value!==null)raw[key]=value; }
  return {kind:'recovery', candidate:prior ?? old, raw};
}

/** Zachované rozhranie pre testy a kód, ktorý potrebuje len platný profil. UI používa loadProfileState. */
export function loadProfile(store: KV, cat: MigrationCatalog): Profile | null {
  const state = loadProfileState(store, cat);
  return state.kind === 'ok' ? state.profile : null;
}

export type SaveResult = {saved:true;backup:boolean} | {saved:false;backup:false};
/** Uloženie hlavného profilu je prvé a samostatné. Záloha nesmie zlyhaním zablokovať platný zápis. */
export function saveProfile(store: KV, p: Profile): SaveResult {
  try {
    const valid = validateV2(p); if (!valid) return {saved:false,backup:false};
    const data = JSON.stringify(valid); if (new TextEncoder().encode(data).byteLength > MAX_PROFILE_SIZE) return {saved:false,backup:false};
    const previous = store.getItem(PROFILE_KEY);
    if (previous !== data) store.setItem(PROFILE_KEY, data);
    try {
      const existing = store.getItem(BACKUP_PROFILE_KEY);
      // Pri nezmenenom stave ponechaj staršiu verziu. Pri obnove nikdy neulož poškodený záznam do zálohy.
      const old = previous !== data ? validateV2(parse(previous)) : null;
      if (old) { const encoded = JSON.stringify(old); if (encoded !== existing) store.setItem(BACKUP_PROFILE_KEY, encoded); }
      else if (!validateV2(parse(existing))) store.setItem(BACKUP_PROFILE_KEY, data);
      return {saved:true,backup:true};
    } catch { return {saved:true,backup:false}; }
  } catch { return {saved:false,backup:false}; }
}

export function normalizeSettings(raw: unknown, legacy = false): Settings {
  const d = defaultSettings(); if (!record(raw)) return d;
  const n = (v:unknown, fallback:number, max:number, min=0) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  const mute:Record<string,boolean> = {};
  if (record(raw.mute)) for(const ch of ['music','sfx','voice']) if(typeof raw.mute[ch] === 'boolean') mute[ch] = raw.mute[ch];
  return {music:n(raw.music,d.music,100),sfx:n(raw.sfx,d.sfx,100),voice:n(raw.voice,d.voice,100),mute,
    voiceType:(legacy ? raw.hlas : raw.voiceType) === 'chlapec' ? 'chlapec' : 'dievca',rate:n(raw.rate,d.rate,1,0.5),
    vibration:typeof (legacy ? raw.vib : raw.vibration) === 'boolean' ? (legacy ? raw.vib : raw.vibration) as boolean : d.vibration,
    training:!legacy && raw.training === true,
    bubbleLangs: !legacy && Array.isArray(raw.bubbleLangs) ? LANGS.filter(l => (raw.bubbleLangs as unknown[]).includes(l)) : d.bubbleLangs,
    landscapeAdviceDismissed: !legacy && raw.landscapeAdviceDismissed === true};
}
export function loadSettings(store: KV): Settings {
  const s = parse(store.getItem(SETTINGS_KEY)); if (record(s)) return normalizeSettings(s);
  return normalizeSettings(parse(store.getItem(LEGACY_SETTINGS_KEY)), true);
}
export function saveSettings(store: KV, s: Settings): boolean {
  try { const data=JSON.stringify(normalizeSettings(s)); if (store.getItem(SETTINGS_KEY)!==data) store.setItem(SETTINGS_KEY,data); return true; } catch { return false; }
}

export function wipe(store: KV) { [PROFILE_KEY, BACKUP_PROFILE_KEY, SETTINGS_KEY, LEGACY_PROFILE_KEY, LEGACY_SETTINGS_KEY].forEach(k => store.removeItem(k)); }
