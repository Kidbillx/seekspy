import { describe, it, expect } from 'vitest';
import { starsFor, coinsFor, itemCount, timeLimit, bubbleCount, economyRatio, COINS_PER_STAR } from '../src/logic/rules';

describe('hviezdy', () => {
  it('prehra = 0', () => expect(starsFor(false, 50, 0)).toBe(0));
  it('≥20 s a ≤2 chyby = 3', () => { expect(starsFor(true, 20, 2)).toBe(3); expect(starsFor(true, 59, 0)).toBe(3); });
  it('≥20 s a viac chýb = 2', () => expect(starsFor(true, 30, 3)).toBe(2));
  it('menej ako 20 s = 1', () => { expect(starsFor(true, 19, 0)).toBe(1); expect(starsFor(true, 1, 9)).toBe(1); });
  it('Veľká výzva rozhodujú len chyby', () => {
    expect(starsFor(true, 0, 2, true)).toBe(3);
    expect(starsFor(true, 100, 3, true)).toBe(2);
    expect(starsFor(true, 100, 5, true)).toBe(2);
    expect(starsFor(true, 100, 6, true)).toBe(1);
  });
});

describe('mince', () => {
  it('príklady z dokumentu', () => {
    expect(coinsFor(1, 3, 0)).toBe(9);
    expect(coinsFor(5, 3, 1)).toBe(10);
    expect(coinsFor(10, 3, 3)).toBe(0);
  });
  it('zhoršenie nič nedá', () => expect(coinsFor(4, 1, 3)).toBe(0));
  it('téma na 3 hviezdy = 150', () => expect(COINS_PER_STAR.reduce((a, c) => a + c * 3, 0)).toBe(150));
  it('rovnováha obchodu 1650 / 825 = 2,0', () => expect(economyRatio(11, 825)).toEqual({ earnable: 1650, ratio: 2, ok: true }));
  it('rovnováha mimo pásma', () => expect(economyRatio(12, 825).ok).toBe(false));
});

describe('levely', () => {
  it('počty predmetov', () => expect([1, 5, 9, 10].map(l => itemCount(l))).toEqual([5, 9, 13, 15]));
  it('čas 60 s', () => expect(timeLimit(7)).toBe(60));
  it('Veľká výzva: 3 s na vec, najmenej 60', () => expect([1, 2, 3, 10].map(l => timeLimit(l, true))).toEqual([60, 60, 75, 180]));
  it('bubliny', () => { expect(bubbleCount(3)).toBe(4); expect(bubbleCount(10, true)).toBe(6); });
  it('neplatný level', () => expect(() => itemCount(11)).toThrow());
});
