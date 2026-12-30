/** Jazyk spoločný pre web ultraseek.eu a hru: platí posledná voľba hráča na ktoromkoľvek z nich. */
import { LANGS, PROFILE_KEY, saveProfile, type KV, type Lang, type Profile } from './profile';

/** Zapisuje ho web (web/js/home.js) pri voľbe jazyka a pri vstupe do hry, a hra pri zmene jazyka. */
export const LANG_KEY = 'ultraseek-lang';
/** Starší kľúč: web doň ukladal aj jazyk odhadnutý z prehliadača, preto nesmie prebiť profil. */
export const WEB_LANG_KEY = 'ultraseek-web-lang';

type Reader = Pick<KV, 'getItem'>;
export const asLang = (x: unknown): Lang | null => (LANGS as readonly unknown[]).includes(x) ? x as Lang : null;
const read = (key: string, store?: Reader): Lang | null => {
  try { return asLang((store ?? localStorage).getItem(key)); } catch { return null; /* úložisko nie je dostupné */ }
};

export const chosenLang = (store?: Reader) => read(LANG_KEY, store);

export function rememberLang(l: Lang, store?: Pick<KV, 'setItem'>) {
  try { (store ?? localStorage).setItem(LANG_KEY, l); } catch { /* jazyk ostane aspoň v profile */ }
}

/** Jazyk bez profilu: voľba hráča, starší záznam z webu, prehliadač, inak angličtina. */
export const guessLang = (store?: Reader, browser: string = navigator.language ?? ''): Lang =>
  chosenLang(store) ?? read(WEB_LANG_KEY, store) ?? asLang(browser.slice(0, 2).toLowerCase()) ?? 'en';

/** Pre hlásenia pred spustením hry, keď profil ešte nie je načítaný. Nič nezapisuje. */
export function savedLang(store?: Reader, browser?: string): Lang {
  let inProfile: Lang | null = null;
  try { inProfile = asLang(JSON.parse((store ?? localStorage).getItem(PROFILE_KEY) ?? 'null')?.uiLang); } catch { /* poškodený profil nebráni hláške */ }
  return chosenLang(store) ?? inProfile ?? guessLang(store, browser);
}

/** Voľba z webu má prednosť pred profilom a hneď sa doň zapíše. Jazyk slovíčok sa nemení. */
export function applyChosenLang(store: KV, profile: Profile) {
  const l = chosenLang(store);
  if (!l || l === profile.uiLang) return;
  profile.uiLang = l;
  saveProfile(store, profile);
}
