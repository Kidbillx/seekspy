import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

describe('katalóg slov', () => {
  it('každé z 200 slov má 5 prekladov a nahrávky oboch hlasov', () => {
    const missing = []; let n = 0;
    for (const d of readdirSync('content/themes')) for (const w of JSON.parse(readFileSync(`content/themes/${d}/theme.json`, 'utf8')).predmety) for (const l of ['sk', 'en', 'de', 'es', 'fr']) {
      if (!w.nazov[l]?.trim()) missing.push(`${w.id} ${l}`);
      for (const v of ['dievca', 'chlapec']) { n++; const f = w.zvuk[l].replace('{hlas}', v); if (!existsSync(f)) missing.push(f); }
    }
    expect(missing).toEqual([]); expect(n).toBe(2000);
  });
});
