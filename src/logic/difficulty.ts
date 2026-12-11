import { LEVELS } from './rules';
import type { Rng } from './random';

/**
 * Náročnosť predmetu: 0 = najľahší, 1 = najťažší.
 * Ak ju scéna nemá zadanú ručne (`diff` 1–3), odvodí sa z veľkosti:
 * čím menší predmet v obrázku, tým ťažší.
 */
export interface DiffItem { box: readonly number[]; diff?: number }

export function itemDifficulty(items: readonly DiffItem[], w: number, h: number): number[] {
  const area = items.map(i => Math.max(1, (i.box[2] - i.box[0]) * (i.box[3] - i.box[1])) / (w * h));
  const order = area.map((a, i) => [a, i] as const).sort((x, y) => y[0] - x[0]);
  const rank = new Array<number>(items.length);
  order.forEach(([, i], r) => { rank[i] = items.length > 1 ? r / (items.length - 1) : 0; });
  return items.map((it, i) => (it.diff ? (it.diff - 1) / 2 * 0.6 + rank[i] * 0.4 : rank[i]));
}

/**
 * Vyberie `n` predmetov pre level: nízke levely hlavne ľahké (veľké) veci,
 * vysoké levely hlavne ťažké (malé, schované). Výber je náhodný, ale vážený,
 * takže každá hra je iná.
 */
export function pickForLevel<T>(items: readonly T[], diff: readonly number[], level: number, n: number, rng: Rng = Math.random): T[] {
  if (n >= items.length) return items.slice();
  const c = (Math.min(Math.max(level, 1), LEVELS) - 1) / (LEVELS - 1), sigma = 0.28;
  const pool = items.map((it, i) => ({ it, w: Math.exp(-((diff[i] - c) ** 2) / (2 * sigma * sigma)) + 0.02 }));
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const sum = pool.reduce((a, p) => a + p.w, 0);
    let r = rng() * sum, k = 0;
    while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
    out.push(pool.splice(k, 1)[0].it);
  }
  return out;
}
