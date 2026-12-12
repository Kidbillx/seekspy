import { describe, it, expect } from 'vitest';
import sk from '../locales/sk.json';
import en from '../locales/en.json';
import de from '../locales/de.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';
import html from '../index.html?raw';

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
