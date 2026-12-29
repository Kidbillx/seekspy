/** Texty rozhrania v 5 jazykoch (locales/*.json). */
import sk from '../locales/sk.json';
import en from '../locales/en.json';
import de from '../locales/de.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import type { Lang } from './save/profile';

const DICT: Record<Lang, Record<string, string>> = { sk, en, de, es, fr };
let cur: Lang = 'sk';

export const LANG_NAMES: Record<Lang, string> = { sk: 'Slovenčina', en: 'English', de: 'Deutsch', es: 'Español', fr: 'Français' };

export function setLang(l: Lang) { cur = l; document.documentElement.lang = l; }
export const getLang = () => cur;

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const s = DICT[cur][key] ?? DICT.sk[key] ?? key;
  // {n|jedna|dve až štyri|ostatné} vyberie tvar slova podľa počtu, {n} doplní hodnotu.
  return s.replace(/\{(\w+)\|([^|}]*)\|([^|}]*)\|([^}]*)\}/g, (_, k, one, few, other) => { const n = Number(vars[k]); return n === 1 || (cur === 'fr' && n === 0) ? one : n >= 2 && n <= 4 ? few : other; })
    .replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** Dynamické názvy ovládacích prvkov aktualizujeme iba pri skutočnej zmene textu. */
export function setAriaLabel(node: HTMLElement, key: string, vars: Record<string, string | number> = {}) {
  const name = t(key, vars);
  if (node.getAttribute('aria-label') !== name) node.setAttribute('aria-label', name);
}

/** Prepíše všetky prvky s atribútom data-i. */
export function applyI18n(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-i]').forEach(n => { n.textContent = t(n.dataset.i!); });
  root.querySelectorAll<HTMLElement>('[data-ia]').forEach(n => { setAriaLabel(n, n.dataset.ia!); });
  root.querySelectorAll<HTMLElement>('[data-it]').forEach(n => { n.setAttribute('title', t(n.dataset.it!)); });
}
