import type { Lang } from '../save/profile';
import type { ThemeItem } from '../content';

/** Duplicate terms must compare in the currently selected learning language. */
export function sameWord(a: Pick<ThemeItem, 'name'>, b: Pick<ThemeItem, 'name'>, lang: Lang): boolean {
  const clean = (s: string) => s.normalize('NFC').trim().toLocaleLowerCase(lang).replace(/\s+/gu, ' ');
  return clean(a.name[lang]) === clean(b.name[lang]);
}
