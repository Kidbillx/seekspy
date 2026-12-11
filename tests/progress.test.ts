import { describe, it, expect } from 'vitest';
import { emptyProgress, applyResult, unlockedLevel, dailyBonus, specialOpen } from '../src/logic/progress';

const T = ['vianoce', 'halloween', 'skola', 'domov'];
const finish = (p: ReturnType<typeof emptyProgress>, t: string) => { for (let l = 1; l <= 10; l++) applyResult(p, t, l, 3, 'pet-' + t, T); };

describe('postup', () => {
  it('ďalší level až po 3 hviezdach', () => {
    const p = emptyProgress();
    expect(unlockedLevel(p, 'vianoce')).toBe(1);
    expect(applyResult(p, 'vianoce', 1, 2, null).unlockedNext).toBe(false);
    expect(unlockedLevel(p, 'vianoce')).toBe(1);
    expect(applyResult(p, 'vianoce', 1, 3, null)).toMatchObject({ coins: 3, unlockedNext: true });
    expect(unlockedLevel(p, 'vianoce')).toBe(2);
    expect(p.coins).toBe(9);
  });
  it('téma dokončená: 150 mincí, maznáčik a +3 lupy len prvýkrát', () => {
    const p = emptyProgress();
    finish(p, 'vianoce');
    expect(p.coins).toBe(150);
    expect(p.pets).toEqual(['pet-vianoce']);
    expect(p.magnifiers).toBe(6);
    expect(applyResult(p, 'vianoce', 10, 3, 'pet-vianoce', T)).toMatchObject({ coins: 0, pet: null, magnifiers: 0 });
  });
  it('Veľká výzva sa otvorí po 3 témach', () => {
    const p = emptyProgress();
    finish(p, 'vianoce'); finish(p, 'halloween');
    expect(specialOpen(p, T)).toBe(false);
    for (let l = 1; l < 10; l++) applyResult(p, 'skola', l, 3, null, T);
    expect(applyResult(p, 'skola', 10, 3, 'pet-skola', T).specialOpened).toBe(true);
  });
  it('tajní maznáčikovia za 1., 2. a 3. prejdenie levelu 10', () => {
    const p = emptyProgress();
    const sp = ['pet-rexo', 'pet-lumi', 'pet-zip'];
    expect(applyResult(p, 'special', 10, 3, sp).pet).toBe('pet-rexo');
    expect(applyResult(p, 'special', 10, 3, sp).pet).toBe('pet-lumi');
    expect(applyResult(p, 'special', 10, 2, sp).pet).toBeNull();
    expect(applyResult(p, 'special', 10, 3, sp).pet).toBe('pet-zip');
    expect(applyResult(p, 'special', 10, 3, sp).pet).toBeNull();
    expect(p.specialWins).toBe(3);
  });
  it('denný bonus od druhého dňa', () => {
    const p = emptyProgress();
    expect(dailyBonus(p, '2026-12-11')).toBe(false);
    expect(dailyBonus(p, '2026-12-11')).toBe(false);
    expect(dailyBonus(p, '2026-12-12')).toBe(true);
    expect(p.magnifiers).toBe(4);
  });
});
