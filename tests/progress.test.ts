import { describe, it, expect } from 'vitest';
import { emptyProgress, applyResult, petsOf, unlockedLevel, dailyBonus, specialOpen } from '../src/logic/progress';

const T = ['vianoce', 'halloween', 'skola', 'domov'];
const finish = (p: ReturnType<typeof emptyProgress>, t: string) => { for (let l = 1; l <= 10; l++) applyResult(p, t, l, 3, 'pet-' + t, T); };

describe('postup', () => {
  it('ďalší level sa odomkne už po 1 hviezde, 3 hviezdy sú bonus', () => {
    const p = emptyProgress();
    expect(unlockedLevel(p, 'vianoce')).toBe(1);
    expect(applyResult(p, 'vianoce', 1, 0, null).unlockedNext).toBe(false);
    expect(unlockedLevel(p, 'vianoce')).toBe(1);
    expect(applyResult(p, 'vianoce', 1, 1, null)).toMatchObject({ unlockedNext: true });
    expect(unlockedLevel(p, 'vianoce')).toBe(2);
    // opakovanie na 3 hviezdy: ďalší level už je otvorený, mince za zvyšné hviezdy sa pripíšu
    const before = p.coins;
    const r = applyResult(p, 'vianoce', 1, 3, null);
    expect(r.unlockedNext).toBe(false);
    expect(p.coins).toBe(before + r.coins);
    expect(unlockedLevel(p, 'vianoce')).toBe(2);
  });
  it('level 10 na 1 hviezdu neodovzdá maznáčika, až 3 hviezdy', () => {
    const p = emptyProgress();
    for (let l = 1; l < 10; l++) applyResult(p, 'vianoce', l, 1, null, T);
    expect(unlockedLevel(p, 'vianoce')).toBe(10);
    expect(applyResult(p, 'vianoce', 10, 2, 'pet-vianoce', T)).toMatchObject({ pet: null, magnifiers: 0 });
    expect(applyResult(p, 'vianoce', 10, 3, 'pet-vianoce', T)).toMatchObject({ pet: 'pet-vianoce', magnifiers: 3 });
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
  it('posun dátumu dozadu a späť nevytvorí ďalší bonus ani po načítaní', () => {
    const p = emptyProgress();
    dailyBonus(p, '2026-12-29');
    expect(dailyBonus(p, '2026-12-30')).toBe(true);
    const saved: ReturnType<typeof emptyProgress> = JSON.parse(JSON.stringify(p));
    expect(dailyBonus(saved, '2026-12-29')).toBe(false);
    expect(dailyBonus(saved, '2026-12-30')).toBe(false);
    expect(saved.lastDailyBonus).toBe('2026-12-30');
    expect(saved.magnifiers).toBe(4);
    expect(dailyBonus(saved, '2027-01-01')).toBe(true);
    expect(saved.magnifiers).toBe(5);
  });
  it('preskok do budúcnosti dá iba jeden bonus; veľký spätný posun obnoví hranicu bez bonusu', () => {
    const p = emptyProgress();
    finish(p, 'vianoce');
    dailyBonus(p, '2026-12-29');
    expect(dailyBonus(p, '2099-12-31')).toBe(true);
    const saved = JSON.parse(JSON.stringify(p)) as ReturnType<typeof emptyProgress>;
    const before = JSON.parse(JSON.stringify(saved));
    expect(dailyBonus(saved, '2026-12-30')).toBe(false);
    expect(saved).toEqual({ ...before, lastDailyBonus: '2026-12-30' });
    expect(dailyBonus(saved, '2026-12-30')).toBe(false);
    expect(dailyBonus(saved, '2026-12-31')).toBe(true);
    expect(saved).toEqual({ ...before, lastDailyBonus: '2026-12-31', magnifiers: before.magnifiers + 1 });
  });
  it.each([
    ['2027-01-01', '2026-12-31', '2027-01-01', '2027-01-02'], // 1 deň cez nový rok
    ['2027-01-02', '2026-12-31', '2027-01-02', '2027-01-03'], // 2 dni cez nový rok
    ['2027-01-03', '2026-12-31', '2026-12-31', '2027-01-01'], // 3 dni cez nový rok
    ['2028-03-02', '2028-02-28', '2028-02-28', '2028-02-29'], // 3 dni, priestupný rok
    ['2026-03-30', '2026-03-28', '2026-03-30', '2026-03-31'], // 2 dni cez zmenu času
  ])('hranica pri uloženom %s a návrate na %s je %s', (last, today, boundary, next) => {
    const p = emptyProgress();
    p.lastDailyBonus = last;
    expect(dailyBonus(p, today)).toBe(false);
    expect(p.lastDailyBonus).toBe(boundary);
    expect(p.magnifiers).toBe(3);
    expect(dailyBonus(p, boundary)).toBe(false);
    expect(dailyBonus(p, next)).toBe(true);
    expect(p.magnifiers).toBe(4);
    expect(p.lastDailyBonus).toBe(next);
  });
  it('neplatný formát miestneho dňa nezmení postup', () => {
    const p = emptyProgress();
    expect(dailyBonus(p, 'NaN-NaN-NaN')).toBe(false);
    expect(dailyBonus(p, '2026-02-30')).toBe(false);
    expect(p.lastDailyBonus).toBe('');
    expect(p.magnifiers).toBe(3);
  });
});

describe('Veľká výzva: maznáčikovia za level 10 (spracovanie výsledku ako v hre)', () => {
  const special = { id: 'special', special: true, pets: ['pet-rexo', 'pet-lumi', 'pet-zip'] };
  const regular = { id: 'vianoce', pet: 'pet-vianoce' };
  const win = (p: ReturnType<typeof emptyProgress>, e: typeof special | typeof regular, level = 10) => applyResult(p, e.id, level, 3, petsOf(e), T);

  it('petsOf: zoznam pri Veľkej výzve, jeden maznáčik pri bežnej téme', () => {
    expect(petsOf(special)).toEqual(['pet-rexo', 'pet-lumi', 'pet-zip']);
    expect(petsOf(regular)).toBe('pet-vianoce');
    expect(petsOf({ special: true })).toEqual([]);
    expect(petsOf({})).toBeNull();
  });
  it('tri výhry na leveli 10 dajú Rexo, Lumi, Zip, zakaždým +3 lupy', () => {
    const p = emptyProgress();
    const m0 = p.magnifiers;
    const r = [win(p, special), win(p, special), win(p, special)];
    expect(r.map(x => x.pet)).toEqual(['pet-rexo', 'pet-lumi', 'pet-zip']);
    expect(r.map(x => x.magnifiers)).toEqual([3, 3, 3]);
    expect(p.pets).toEqual(['pet-rexo', 'pet-lumi', 'pet-zip']);
    expect(p.magnifiers).toBe(m0 + 9);
    expect(p.specialWins).toBe(3);
  });
  it('mince sa za level 10 pripíšu len raz, ďalšie výhry už nie', () => {
    const p = emptyProgress();
    const first = win(p, special);
    expect(first.coins).toBeGreaterThan(0);
    const afterFirst = p.coins;
    expect(win(p, special).coins).toBe(0);
    expect(win(p, special).coins).toBe(0);
    expect(p.coins).toBe(afterFirst);
  });
  it('štvrtá výhra už nič nepridelí', () => {
    const p = emptyProgress();
    for (let i = 0; i < 3; i++) win(p, special);
    const m = p.magnifiers;
    expect(win(p, special)).toMatchObject({ pet: null, magnifiers: 0, coins: 0 });
    expect(p.magnifiers).toBe(m);
    expect(p.pets).toHaveLength(3);
  });
  it('bežná téma sa nezmenila: maznáčik a +3 lupy len raz', () => {
    const p = emptyProgress();
    for (let l = 1; l < 10; l++) win(p, regular, l);
    expect(win(p, regular)).toMatchObject({ pet: 'pet-vianoce', magnifiers: 3 });
    expect(win(p, regular)).toMatchObject({ pet: null, magnifiers: 0 });
  });
});
