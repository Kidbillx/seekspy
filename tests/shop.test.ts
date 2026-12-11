import { describe, it, expect } from 'vitest';
import { buyHelp, HELP_ITEMS } from '../src/logic/shop';
import { newProfile } from '../src/save/profile';

const prof = (coins: number) => { const p = newProfile('Test', 'a', 'sk' as any, 'x'); p.progress.coins = coins; return p; };

describe('obchod', () => {
  it('ceny sú pevné', () => {
    expect(HELP_ITEMS.map(i => [i.id, i.price])).toEqual([['mag1', 10], ['mag3', 30], ['time', 15], ['shield', 20]]);
  });
  it('kúpa lupy', () => {
    const p = prof(25); const m = p.progress.magnifiers;
    expect(buyHelp(p, 'mag1')).toBe('ok');
    expect(p.progress.coins).toBe(15); expect(p.progress.magnifiers).toBe(m + 1);
  });
  it('balíček 3 lúp, čas, štít', () => {
    const p = prof(100); const m = p.progress.magnifiers;
    buyHelp(p, 'mag3'); buyHelp(p, 'time'); buyHelp(p, 'shield');
    expect(p.progress.magnifiers).toBe(m + 3); expect(p.inventory.time).toBe(1); expect(p.inventory.shield).toBe(1);
    expect(p.progress.coins).toBe(35);
  });
  it('nedostatok mincí nič nezmení', () => {
    const p = prof(9);
    expect(buyHelp(p, 'mag1')).toBe('poor'); expect(p.progress.coins).toBe(9);
    expect(buyHelp(p, 'zzz')).toBe('unknown');
  });
});
