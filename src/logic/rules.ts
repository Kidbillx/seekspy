/** Pravidlá hry podľa docs/02-logika-a-pravidla.md. Bez grafiky, dajú sa testovať aj použiť na serveri. */

export const LEVELS = 10;
export const BASE_TIME = 60;
/** Počet predmetov v leveli 1–10 bežnej témy. */
export const ITEM_COUNTS = [5, 6, 7, 8, 9, 10, 11, 12, 13, 15] as const;
/** Mince za 1 novú hviezdu podľa levelu 1–10. Nikdy sa nemenia. */
export const COINS_PER_STAR = [3, 3, 4, 4, 5, 5, 6, 6, 7, 7] as const;
export const BUBBLES = 4;
/** Koľko hviezd v leveli odomkne ďalší level (3 hviezdy sú bonus: v leveli 10 dajú maznáčika a lupy). */
export const UNLOCK_STARS = 1;
export const LOCK_EVERY = 3;
export const LOCK_SECONDS = 3;
export const MAGNIFIER_SECONDS = 3;
export const START_MAGNIFIERS = 3;
export const THEME_DONE_MAGNIFIERS = 3;
export const EXTRA_TIME_SECONDS = 15;
export const EXTRA_TIME_AT = 10;
export const THREE_STAR_TIME = 20;
export const THREE_STAR_ERRORS = 2;

/** Veľká výzva */
export const SPECIAL_ID = 'special';
export const SPECIAL_COUNTS = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60] as const;
export const SPECIAL_BUBBLES = [3, 3, 4, 4, 4, 5, 5, 5, 6, 6] as const;
export const SPECIAL_SECONDS_PER_ITEM = 3;
export const SPECIAL_UNLOCK_THEMES = 3;
export const SPECIAL_PETS = 3;

const lvIndex = (level: number) => {
  if (!Number.isInteger(level) || level < 1 || level > LEVELS) throw new RangeError(`level ${level}`);
  return level - 1;
};

export function itemCount(level: number, special = false): number {
  return (special ? SPECIAL_COUNTS : ITEM_COUNTS)[lvIndex(level)];
}

export function timeLimit(level: number, special = false): number {
  if (!special) { lvIndex(level); return BASE_TIME; }
  return Math.max(BASE_TIME, itemCount(level, true) * SPECIAL_SECONDS_PER_ITEM);
}

export function bubbleCount(level: number, special = false): number {
  return special ? SPECIAL_BUBBLES[lvIndex(level)] : BUBBLES;
}

/** Hviezdy pri výhre. Pri prehre 0. Lupa hodnotenie neovplyvní. */
export function starsFor(won: boolean, timeLeft: number, errors: number, special = false): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  if (special) return errors <= 2 ? 3 : errors <= 5 ? 2 : 1;
  if (timeLeft >= THREE_STAR_TIME) return errors <= THREE_STAR_ERRORS ? 3 : 2;
  return 1;
}

/** Mince sa platia len za hviezdy získané v leveli prvýkrát. */
export function coinsFor(level: number, stars: number, previousBest: number): number {
  return Math.max(0, stars - previousBest) * COINS_PER_STAR[lvIndex(level)];
}

/** Zarobiteľné mince za všetky témy a pomer k cene obchodu (musí byť 1,8 – 2,0). */
export function economyRatio(themeCount: number, shopTotal: number) {
  const earnable = themeCount * COINS_PER_STAR.reduce((a, b) => a + b, 0) * 3;
  return { earnable, ratio: earnable / shopTotal, ok: earnable / shopTotal >= 1.8 && earnable / shopTotal <= 2.0 };
}
