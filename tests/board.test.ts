import { describe, it, expect } from 'vitest';
import { pageSizes, planBoard, mainPage, sidePages } from '../src/logic/board';

const mk = (n: number, bigEvery = 0) => Array.from({ length: n }, (_, i) => ({ id: 'i' + i, big: bigEvery > 0 && i % bigEvery === 0 }));
describe('tabuľa', () => {
  it('rozdelenie strán podľa pravidiel', () => {
    expect(pageSizes(15)).toEqual([15]); expect(pageSizes(20)).toEqual([20]);
    expect(pageSizes(30)).toEqual([15, 15]); expect(pageSizes(45)).toEqual([15, 15, 15]); expect(pageSizes(60)).toEqual([20, 20, 20]);
    expect(pageSizes(25)).toEqual([13, 12]);
  });
  it('hlavná a bočné strany', () => { expect(mainPage(3)).toBe(1); expect(mainPage(2)).toBe(0); expect(sidePages(3)).toEqual([0, 2]); expect(sidePages(1)).toEqual([]); });
  it('plán: každá vec je na strane, veľkosti sedia', () => {
    for (const n of [15, 20, 25, 30, 35, 40, 45, 50, 55, 60]) {
      const pool = mk(80, 4), chosen = pool.slice(0, n);
      const pl = planBoard(chosen, pool);
      expect(pl.items).toHaveLength(n);
      const counts: Record<number, number> = {}; Object.values(pl.pageOf).forEach(p => { counts[p] = (counts[p] ?? 0) + 1; });
      expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(n);
      expect(Math.max(...Object.values(counts))).toBeLessThanOrEqual(20);
    }
  });
  it('veľké veci len na bočných stranách, najviac 3 na stranu', () => {
    const pool = mk(80, 2), chosen = pool.slice(0, 45);
    const pl = planBoard(chosen, pool);
    const big = new Set(pool.filter(i => i.big).map(i => i.id));
    for (const it of pl.items) if (big.has(it.id)) expect([0, 2]).toContain(pl.pageOf[it.id]);
    for (const pg of [0, 2]) expect(pl.items.filter(i => big.has(i.id) && pl.pageOf[i.id] === pg).length).toBeLessThanOrEqual(3);
  });
  it('na jednej strane nie sú veľké veci', () => {
    const pool = mk(60, 3), pl = planBoard(pool.slice(0, 15), pool);
    expect(pl.items.every(i => !i.big)).toBe(true);
  });
});
