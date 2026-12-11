/** Malý generátor náhodných čísel so semienkom, aby sa dali testy zopakovať. */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: readonly T[], rng: Rng = Math.random): T[] {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Zamieša predmety tak, aby prvé bubliny neboli rovnaké ako v predchádzajúcej hre
 * (ak to počet predmetov dovolí).
 */
export function shuffleAvoiding<T>(list: readonly T[], key: (t: T) => string, previousFirst: readonly string[] | undefined, first: number, rng: Rng = Math.random): T[] {
  const prev = previousFirst ? [...previousFirst].sort().join('|') : '';
  let best = shuffle(list, rng);
  for (let n = 0; n < 30; n++) {
    const k = best.slice(0, first).map(key).sort().join('|');
    if (!prev || k !== prev || list.length <= first) return best;
    best = shuffle(list, rng);
  }
  return best;
}
