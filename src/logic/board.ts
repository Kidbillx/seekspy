/** Veľká výzva: rozdelenie vecí na strany tabule. */
import type { Rng } from './random';

/** Rozdelenie n vecí na strany: najviac 20 na stranu, rovnomerne, hlavná strana prvá. */
export function pageSizes(n: number): number[] {
  const p = Math.max(1, Math.ceil(n / 20));
  return Array.from({ length: p }, (_, i) => Math.floor(n / p) + (i < n % p ? 1 : 0));
}
/** Obrázky pozadia strán: pri 3 stranách [ľavá, hlavná, pravá], pri 2 [hlavná, pravá]. */
export const pageSkins = (pages: number) => (pages === 3 ? ['left', 'mid', 'right'] : pages === 2 ? ['mid', 'right'] : ['mid']);
/** Strana, na ktorej hra začína (hlavná). */
export const mainPage = (pages: number) => (pages === 3 ? 1 : 0);
/** Strany, kde môžu byť veľké veci (bočné, nie hlavná). */
export const sidePages = (pages: number) => (pages === 3 ? [0, 2] : pages === 2 ? [1] : []);
export const BIG_PER_SIDE = 3;

const shuffle = <T,>(a: readonly T[], rng: Rng): T[] => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

export interface BoardPlan<T> {
  items: T[]; pageOf: Record<string, number>; pages: number;
  /** IDs of cutouts displayed in special large edge slots, not the regular grid. */
  bigOnBoard: ReadonlySet<string>;
}

/**
 * Z vybraných vecí urobí plán tabule. Veľké veci smú byť len na bočných stranách (najviac 3 na stranu);
 * prebytočné sa vymenia za malé veci zo zvyšku (pool). Ak nie je dosť malých vecí,
 * nevyhadzujeme predmety z levelu: zvyšné výrezy patria do bežnej zmenšenej mriežky.
 * Príznak `big` v pôvodnej scéne sa nemení.
 */
export function planBoard<T extends { id: string; big: boolean }>(chosen: readonly T[], pool: readonly T[], rng: Rng = Math.random): BoardPlan<T> {
  const n = chosen.length, sizes = pageSizes(n), pages = sizes.length, side = sidePages(pages);
  const cap = side.length * BIG_PER_SIDE;
  let bigs = chosen.filter(i => i.big), regs = chosen.filter(i => !i.big);
  if (bigs.length > cap) {
    const overflow = bigs.slice(cap); bigs = bigs.slice(0, cap);
    const used = new Set(chosen.map(i => i.id));
    const replacements = shuffle(pool.filter(i => !i.big && !used.has(i.id)), rng).slice(0, overflow.length);
    regs = regs.concat(replacements, overflow.slice(replacements.length));
  }
  // kapacita strán: hlavná prvá, potom ostatné
  const order = pages === 3 ? [1, 0, 2] : pages === 2 ? [0, 1] : [0];
  const room: Record<number, number> = {};
  order.forEach((pg, i) => { room[pg] = sizes[i]; });
  const pageOf: Record<string, number> = {};
  shuffle(bigs, rng).forEach((it, i) => {
    let pg = side[i % side.length];
    if (room[pg] <= 0) pg = side.find(s => room[s] > 0) ?? order.find(s => room[s] > 0)!;
    pageOf[it.id] = pg; room[pg]--;
  });
  for (const it of shuffle(regs, rng)) {
    const pg = order.find(s => room[s] > 0); if (pg === undefined) break;
    pageOf[it.id] = pg; room[pg]--;
  }
  const items = shuffle([...bigs, ...regs].filter(i => i.id in pageOf), rng);
  return { items, pageOf, pages, bigOnBoard: new Set(bigs.map(i => i.id)) };
}
