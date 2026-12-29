import { describe, it, expect } from 'vitest';
import { migrate } from '../src/save/profile';
import { ALL_WORDS, TOTAL_WORDS, WORD_IDS, themeOfWord } from '../src/words';
import { accuracy, addTime, answer, countFound, dictionaryOrder, emptyLearn, markFound, markReview, normalizeLearn, percent, reviewIds } from '../src/logic/learn';

const cat = { themes: ['vianoce'], pets: ['pet-tinko'], specialPets: [], avatars: ['av-1'] };
const L = () => emptyLearn('2026-12-29');

describe('učenie slov', () => {
  it('katalóg má 10 tém po 20 jedinečných slovách', () => {
    expect(Object.keys(WORD_IDS)).toHaveLength(10);
    for (const ids of Object.values(WORD_IDS)) expect(new Set(ids).size).toBe(20);
    expect(new Set(ALL_WORDS).size).toBe(200); expect(TOTAL_WORDS).toBe(200);
    expect(themeOfWord(WORD_IDS.vianoce[0])).toBe('vianoce');
  });
  it('slovo sa počíta iba raz', () => {
    const l = L(); expect(markFound(l, 'a')).toBe(true); expect(markFound(l, 'a')).toBe(false);
    expect(l.found).toEqual(['a']); expect(countFound(l, ['a', 'b'])).toBe(1); expect(markFound(l, '__proto__')).toBe(false);
  });
  it('percentá sú 100 až pri úplnom splnení', () => {
    expect([percent(0, 200), percent(1, 200), percent(48, 200), percent(199, 200), percent(200, 200), percent(0, 0)]).toEqual([0, 1, 24, 99, 100, 0]);
  });
  it('presnosť iba z odpovedí v precvičovaní', () => {
    const l = L(); expect(accuracy(l)).toBeNull(); markFound(l, 'a'); expect(accuracy(l)).toBeNull();
    answer(l, 'a', true); answer(l, 'a', false); expect(accuracy(l)).toBe(50); expect(l.review).toEqual({ a: 1 });
    answer(l, 'a', true); expect(l.review).toEqual({});
  });
  it('opakovanie ukáže iba objavené slová', () => {
    const l = L(); markReview(l, 'a'); expect(reviewIds(l, ['a'])).toEqual([]); markFound(l, 'a'); expect(reviewIds(l, ['a'])).toEqual(['a']);
  });
  it('uspatie zariadenia nepridá čas', () => { const l = L(); addTime(l, 3_600_000); addTime(l, -5); expect(l.playMs).toBe(1000); });
  it('poradie: nájdené podľa objavenia, potom ostatné', () => {
    const l = L(); markFound(l, 'c'); markFound(l, 'a'); markFound(l, 'x'); expect(dictionaryOrder(l, ['a', 'b', 'c'])).toEqual(['c', 'a', 'b']);
  });
  it('poškodené údaje sa opravia', () => {
    const l = normalizeLearn({ v: 1, found: ['a', 'a', 5, null], asked: 2, right: 9, playMs: -1, review: { a: 'x', b: 2 }, dict: null }, '2026-12-29');
    expect(l).toMatchObject({ found: ['a'], asked: 2, right: 2, playMs: 0, review: { b: 2 }, dict: { theme: '', top: 0 } });
  });
});

describe('starý profil', () => {
  const old = { v: 2, nick: 'Ema', avatar: 'av-1', pet: 'pet-tinko', uiLang: 'de', wordLang: 'fr', progress: { coins: 50, magnifiers: 4, specialWins: 0, stars: { vianoce: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] }, pets: ['pet-tinko'], lastDailyBonus: '2026-12-01' }, inventory: {}, equipped: {}, tutorialDone: true, lastFirst: {} };
  it('ostane celý a objavené slová sa z hviezd nevymyslia', () => {
    const p = migrate(old, cat)!;
    expect(p).toMatchObject({ v: 2, nick: 'Ema', uiLang: 'de', wordLang: 'fr', tutorialDone: true }); expect(p.progress).toMatchObject({ coins: 50, magnifiers: 4, stars: old.progress.stars });
    expect(p.learn).toMatchObject({ migrated: true, found: [], asked: 0, playMs: 0 });
  });
  it('druhé načítanie nič nezmení', () => {
    const p = migrate(old, cat)!; markFound(p.learn, 'vianoce-darcek');
    const again = migrate(JSON.parse(JSON.stringify(p)), cat)!; expect(again).toEqual(p);
  });
});
