import { afterAll, beforeAll, describe, it, expect, vi } from 'vitest';
import sk from '../locales/sk.json';
import en from '../locales/en.json';
import de from '../locales/de.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import html from '../index.html?raw';
import { setLang, t } from '../src/i18n';

const L = { sk, en, de, es, fr } as Record<string, Record<string, string>>;
const keys = Object.keys(sk).sort();

describe('texty rozhrania', () => {
  for (const [name, d] of Object.entries(L)) {
    it(`${name} má rovnaké kľúče ako sk`, () => { expect(Object.keys(d).sort()).toEqual(keys); });
  }
  it('každý data-i, data-ia a data-it v index.html má kľúč', () => {
    const used = [...html.matchAll(/data-(?:i|ia|it)="([A-Za-z0-9_]+)"/g)].map(m => m[1]);
    expect(used.filter(k => !(k in sk))).toEqual([]);
  });
});

describe('tvary slov podľa počtu', () => {
  beforeAll(() => { vi.stubGlobal('document', { documentElement: { lang: 'sk' } }); });
  afterAll(() => { vi.unstubAllGlobals(); });
  const why = (l: 'sk' | 'de' | 'es' | 'fr', s: number, p: number) => { setLang(l); const r = t('coinsWhy', { s, p, n: 10 }); setLang('sk'); return r; };
  it('slovenčina rozlíši 1, 2 až 4 a viac', () => {
    expect(why('sk', 1, 7)).toBe('Mince: 1 nová ★ × 7 mincí (level 10)');
    expect(why('sk', 2, 4)).toBe('Mince: 2 nové ★ × 4 mince (level 10)');
    expect(why('sk', 3, 7)).toBe('Mince: 3 nové ★ × 7 mincí (level 10)');
  });
  it('ostatné jazyky majú jednotné číslo', () => {
    expect(why('de', 1, 7)).toContain('1 neuer ★'); expect(why('de', 3, 7)).toContain('3 neue ★');
    expect(why('es', 1, 7)).toContain('1 ★ nueva ×'); expect(why('fr', 1, 7)).toContain('1 ★ nouvelle ×');
  });
  it('v žiadnom texte nezostane nedoplnená značka', () => {
    for (const l of ['sk', 'en', 'de', 'es', 'fr'] as const) { setLang(l); expect(t('coinsWhy', { s: 3, p: 7, n: 1 })).not.toMatch(/[{}|]/); }
    setLang('sk');
  });
});
