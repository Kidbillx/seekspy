import { describe, it, expect } from 'vitest';
import { itemDifficulty, pickForLevel } from '../src/logic/difficulty';
import { mulberry32 } from '../src/logic/random';

const items = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + i, box: [0, 0, 200 - i * 9, 200 - i * 9] }));
const diff = itemDifficulty(items, 1000, 1000);
const avg = (lv: number, n: number) => {
  const rng = mulberry32(lv * 7); let s = 0;
  for (let k = 0; k < 400; k++) s += pickForLevel(items, diff, lv, n, rng).reduce((a, it) => a + diff[items.indexOf(it)], 0) / n;
  return s / 400;
};

describe('náročnosť predmetov', () => {
  it('väčší predmet je ľahší', () => {
    expect(diff[0]).toBe(0);
    expect(diff[19]).toBe(1);
  });
  it('ručne zadaná náročnosť má prednosť', () => {
    const d = itemDifficulty([{ box: [0, 0, 500, 500], diff: 3 }, { box: [0, 0, 10, 10], diff: 1 }], 1000, 1000);
    expect(d[0]).toBeGreaterThan(d[1]);
  });
  it('vyberie presne n rôznych predmetov', () => {
    const p = pickForLevel(items, diff, 5, 9, mulberry32(1));
    expect(p).toHaveLength(9);
    expect(new Set(p).size).toBe(9);
  });
  it('vyššie levely majú ťažšie veci', () => {
    expect(avg(1, 5)).toBeLessThan(0.3);
    expect(avg(10, 15)).toBeGreaterThan(avg(5, 9));
    expect(avg(5, 9)).toBeGreaterThan(avg(1, 5));
  });
  it('keď je predmetov málo, vráti všetky', () => {
    expect(pickForLevel(items.slice(0, 4), diff, 3, 7)).toHaveLength(4);
  });
});

import { hitTest } from '../src/logic/hit';
describe('ďalšie rovnaké veci (alts)', () => {
  it('ťuk na rovnakú vec inde v obrázku platí', () => {
    expect(hitTest(50, 50, [{ id: 'darcek', box: [0, 0, 10, 10] }, { id: 'darcek', box: [40, 40, 60, 60], alt: true }])).toBe('darcek');
  });
  it('pri prekryve vyhrá hlavná oblasť inej veci', () => {
    expect(hitTest(50, 50, [{ id: 'darcek', box: [40, 40, 60, 60], alt: true }, { id: 'krabica', box: [40, 40, 60, 60] }])).toBe('krabica');
  });
});
