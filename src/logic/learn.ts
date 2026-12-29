/** Učenie slov: objavené slová, precvičovanie a čas v hre. Uložené v profile hráča, bez účtov a bez siete. */
export interface Learn {
  v: 1;
  /** Miestny deň, od ktorého sa meria. */
  since: string;
  /** Profil vznikol pred touto verziou: staršie nálezy sa nedajú dokázať, preto sa začína od nuly. */
  migrated: boolean;
  /** ID objavených predmetov v poradí objavenia. Jediný zdroj všetkých počtov. */
  found: string[];
  /** Slová na opakovanie: ID → počet chýb a nápovied. */
  review: Record<string, number>;
  /** Vyhodnotené otázky precvičovania a správne prvé odpovede. */
  asked: number;
  right: number;
  playMs: number;
  /** Posledná téma a posun zoznamu slovníka. */
  dict: { theme: string; top: number };
}

const MAX = 1_000_000_000_000;
const okId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 160 && !['__proto__', 'constructor', 'prototype'].includes(x);
const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.min(MAX, Math.floor(x)) : 0;
const rec = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

export const emptyLearn = (since: string, migrated = false): Learn => ({ v: 1, since, migrated, found: [], review: {}, asked: 0, right: 0, playMs: 0, dict: { theme: '', top: 0 } });

/** Poškodené štatistiky nikdy nesmú zablokovať profil: platné časti ostanú, neplatné sa vynechajú. */
export function normalizeLearn(raw: unknown, today: string): Learn {
  if (!rec(raw) || raw.v !== 1) return emptyLearn(today, true);
  const asked = num(raw.asked), dict = rec(raw.dict) ? raw.dict : {};
  const review: Record<string, number> = {};
  if (rec(raw.review)) for (const [k, v] of Object.entries(raw.review).slice(0, 1000)) if (okId(k) && num(v)) review[k] = num(v);
  return {
    v: 1, since: typeof raw.since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.since) ? raw.since : today, migrated: raw.migrated === true,
    found: Array.isArray(raw.found) ? [...new Set(raw.found.filter(okId))].slice(0, 1000) : [],
    review, asked, right: Math.min(asked, num(raw.right)), playMs: num(raw.playMs),
    dict: { theme: okId(dict.theme) ? dict.theme : '', top: num(dict.top) },
  };
}

/** Prvé správne nájdenie. Vráti true len vtedy, keď pribudlo nové slovo. */
export function markFound(l: Learn, id: string): boolean {
  if (!okId(id) || l.found.includes(id)) return false;
  l.found.push(id);
  return true;
}
export function markReview(l: Learn, id: string) { if (okId(id)) l.review[id] = (l.review[id] ?? 0) + 1; }
/** Prvá odpoveď na otázku. Správna odpoveď slovo zo zoznamu na opakovanie vyradí. */
export function answer(l: Learn, id: string, ok: boolean) {
  l.asked++;
  if (ok) { l.right++; delete l.review[id]; } else markReview(l, id);
}
export function addTime(l: Learn, ms: number) { if (ms > 0) l.playMs += Math.min(1000, ms); }

export const accuracy = (l: Learn): number | null => l.asked ? percent(l.right, l.asked) : null;
/** Celé percentá; 100 % až pri úplnom splnení a aspoň 1 % po prvom kroku. */
export function percent(n: number, total: number): number {
  if (total <= 0 || n <= 0) return 0;
  return n >= total ? 100 : Math.min(99, Math.max(1, Math.round(100 * n / total)));
}
export function countFound(l: Learn, ids: readonly string[]): number { const s = new Set(l.found); return ids.filter(i => s.has(i)).length; }
/** Slovo na opakovanie musí byť objavené (samotná lupa nič neodomyká). */
export const reviewIds = (l: Learn, ids: readonly string[]) => ids.filter(i => Object.hasOwn(l.review, i) && l.found.includes(i));
/** Objavené slová v poradí objavenia, potom ešte neobjavené v poradí katalógu. */
export function dictionaryOrder(l: Learn, ids: readonly string[]): string[] {
  const known = new Set(ids), found = l.found.filter(i => known.has(i)), f = new Set(found);
  return [...found, ...ids.filter(i => !f.has(i))];
}
