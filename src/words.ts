/** ID predmetov podľa tém. Vite ich pri zostavení odvodí z content/themes/<téma>/theme.json, nie je to druhý katalóg. */
import ids from 'virtual:word-ids';
export const WORD_IDS: Readonly<Record<string, readonly string[]>> = ids;
export const ALL_WORDS: readonly string[] = Object.values(ids).flat();
export const TOTAL_WORDS = ALL_WORDS.length;
export const themeOfWord = (id: string) => Object.keys(ids).find(t => ids[t].includes(id));
