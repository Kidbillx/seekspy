import { LANGS, type Lang } from '../save/profile';

/** The learning language is always the heading; selected translations follow in their original order. */
export const bubbleTranslations = (wordLang: Lang, selected: readonly Lang[]): Lang[] =>
  LANGS.filter(lang => lang !== wordLang && selected.includes(lang));
