/** Postup hráča: odomykanie levelov, mince, maznáčikovia, lupy, Veľká výzva a denný bonus. */
import { LEVELS, UNLOCK_STARS, coinsFor, START_MAGNIFIERS, THEME_DONE_MAGNIFIERS, SPECIAL_ID, SPECIAL_UNLOCK_THEMES, SPECIAL_PETS } from './rules';

export interface Progress {
  coins: number;
  magnifiers: number;
  /** Najlepšie hviezdy pre každý level témy (index 0 = level 1). */
  stars: Record<string, number[]>;
  pets: string[];
  /** Koľkokrát bol prejdený level 10 Veľkej výzvy na 3 hviezdy (pre tajných maznáčikov). */
  specialWins: number;
  lastDailyBonus: string;
}

export const emptyProgress = (): Progress => ({ coins: 0, magnifiers: START_MAGNIFIERS, stars: {}, pets: [], specialWins: 0, lastDailyBonus: '' });

export const themeStars = (p: Progress, theme: string) => p.stars[theme] ?? Array(LEVELS).fill(0);

/** Najvyšší odomknutý level: level 1 je otvorený vždy, ďalší po aspoň 1 hviezde v predchádzajúcom. */
export function unlockedLevel(p: Progress, theme: string): number {
  const s = themeStars(p, theme);
  let lv = 1;
  while (lv < LEVELS && s[lv - 1] >= UNLOCK_STARS) lv++;
  return lv;
}

export const isUnlocked = (p: Progress, theme: string, level: number) => level >= 1 && level <= unlockedLevel(p, theme);
export const themeDone = (p: Progress, theme: string) => themeStars(p, theme)[LEVELS - 1] >= 3;
export const totalStars = (p: Progress) => Object.values(p.stars).flat().reduce((a, b) => a + b, 0);

export function completedThemes(p: Progress, themes: readonly string[]) {
  return themes.filter(t => t !== SPECIAL_ID && themeDone(p, t));
}
export const specialOpen = (p: Progress, themes: readonly string[]) => completedThemes(p, themes).length >= SPECIAL_UNLOCK_THEMES;

/** Maznáčik(ci) za level 10 podľa položky katalógu: Veľká výzva má zoznam tajných maznáčikov, bežná téma jedného. */
export function petsOf(entry: { special?: boolean; pet?: string; pets?: readonly string[] }): string | readonly string[] | null {
  return entry.special ? entry.pets ?? [] : entry.pet ?? null;
}

export interface Reward { coins: number; newStars: number; magnifiers: number; pet: string | null; unlockedNext: boolean; specialOpened: boolean }

/**
 * Zapíše výsledok levelu do postupu (mení `p`) a vráti odmenu.
 * @param themePet maznáčik témy (pri Veľkej výzve zoznam tajných maznáčikov v poradí)
 */
export function applyResult(p: Progress, theme: string, level: number, stars: number, themePet: string | readonly string[] | null, allThemes: readonly string[] = []): Reward {
  const reward: Reward = { coins: 0, newStars: 0, magnifiers: 0, pet: null, unlockedNext: false, specialOpened: false };
  if (stars <= 0) return reward;
  const wasOpen = specialOpen(p, allThemes);
  const s = (p.stars[theme] = themeStars(p, theme).slice());
  const prev = s[level - 1] ?? 0;
  reward.coins = coinsFor(level, stars, prev);
  reward.newStars = Math.max(0, stars - prev);
  s[level - 1] = Math.max(prev, stars);
  p.coins += reward.coins;
  if (stars >= UNLOCK_STARS && level < LEVELS && prev < UNLOCK_STARS) reward.unlockedNext = true;
  if (stars === 3 && level === LEVELS) {
    if (theme === SPECIAL_ID) {
      const list = Array.isArray(themePet) ? themePet : [];
      if (p.specialWins < Math.min(SPECIAL_PETS, list.length)) {
        reward.pet = list[p.specialWins];
        p.specialWins++;
      }
    } else if (prev < 3 && typeof themePet === 'string') {
      reward.pet = themePet;
    }
    if (reward.pet) {
      if (!p.pets.includes(reward.pet)) p.pets.push(reward.pet);
      reward.magnifiers = THEME_DONE_MAGNIFIERS;
      p.magnifiers += THEME_DONE_MAGNIFIERS;
    }
  }
  reward.specialOpened = !wasOpen && specialOpen(p, allThemes);
  return reward;
}

/** Miestne kalendárne dni porovnávame ako UTC dátumy, nie ako miestny čas
 * (prechod letného času ani koniec mesiaca/roka tak nezmenia dĺžku dňa).
 */
function calendarDay(day: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const ms = Date.parse(day + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === day ? ms / 86_400_000 : NaN;
}

/** Denný bonus: +1 lupa za nový miestny deň; prvý deň hry sa nepočíta.
 * Pri návrate o 1–2 dni (napr. zmena pásma) hranicu neposúvame.
 * Väčší návrat opraví chybný budúci dátum bez bonusu; ďalší deň je opäť možný.
 * Offline hra bez dôveryhodného serverového času neodhalí všetky posuny do budúcnosti.
 */
export function dailyBonus(p: Progress, today: string): boolean {
  const day = calendarDay(today);
  if (!Number.isFinite(day)) return false;
  if (p.lastDailyBonus && today <= p.lastDailyBonus) {
    if (calendarDay(p.lastDailyBonus) - day > 2) p.lastDailyBonus = today;
    return false;
  }
  const first = !p.lastDailyBonus;
  p.lastDailyBonus = today;
  if (first) return false;
  p.magnifiers += 1;
  return true;
}

export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
