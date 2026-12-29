import { describe, it, expect } from 'vitest';
import { LevelRun } from '../src/logic/level';

const items = ['a', 'b', 'c', 'd', 'e', 'f'];
const run = (o = {}) => { const r = new LevelRun({ items, bubbles: 4, timeLimit: 60, ...o }); r.start(0); return r; };

describe('priebeh levelu', () => {
  it('nájde sa len predmet v bublinách a bublina sa doplní', () => {
    const r = run();
    expect(r.shown).toEqual(['a', 'b', 'c', 'd']);
    expect(r.tap('e', 100).kind).toBe('miss');
    const h = r.tap('b', 200);
    expect(h).toEqual({ kind: 'hit', id: 'b', won: false, replacedBy: 'e' });
    expect(r.shown).toEqual(['a', 'e', 'c', 'd']);
  });
  it('tréning: čas nevyprší a level sa nedá prehrať časom', () => {
    const r = run({ untimed: true, extraTime: true });
    expect(r.untimed).toBe(true);
    expect(r.update(10 * 60 * 60 * 1000)).toBe('running');
    expect(r.canExtraTime).toBe(false);
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) r.tap(id, 1e9);
    expect(r.state).toBe('won');
  });
  it('výhra po nájdení všetkého', () => {
    const r = run();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f']) r.tap(id, 1000);
    expect(r.state).toBe('won');
    expect(r.result()).toMatchObject({ won: true, stars: 3, timeLeft: 59, errors: 0, found: 6 });
  });
  it('každé 3 chyby zablokujú hľadanie na 3 s, čas beží', () => {
    const r = run();
    r.tap(null, 0); r.tap(null, 0);
    expect(r.tap(null, 0)).toEqual({ kind: 'miss', errors: 3, locked: true });
    expect(r.tap('a', 2000).kind).toBe('locked');
    expect(r.lockLeft).toBe(1);
    expect(r.tap('a', 3000).kind).toBe('hit');
    expect(r.timeLeft).toBe(57);
  });
  it('čas vyprší = prehra', () => {
    const r = run();
    expect(r.update(60000)).toBe('lost');
    expect(r.result()).toMatchObject({ won: false, stars: 0 });
    expect(r.tap('a', 60001).kind).toBe('ignored');
  });
  it('posledný ťuk v chvíli, keď vyprší čas, je výhra', () => {
    const r = new LevelRun({ items: ['a'], bubbles: 4, timeLimit: 60 }); r.start(0);
    expect(r.tap('a', 60000)).toMatchObject({ kind: 'hit', won: true });
    expect(r.state).toBe('won');
  });
  it('pauza zastaví čas', () => {
    const r = run();
    r.pause(10000); r.resume(50000);
    r.update(55000);
    expect(r.timeLeft).toBe(45);
  });
  it('štít zruší prvú chybu', () => {
    const r = run({ shield: true });
    expect(r.tap(null, 0).kind).toBe('shield');
    expect(r.errors).toBe(0);
    expect(r.tap(null, 0)).toMatchObject({ kind: 'miss', errors: 1 });
  });
  it('lupa raz za level a len s lupou', () => {
    expect(run().useMagnifier()).toBeNull();
    const r = run({ magnifier: true });
    expect(r.shown).toContain(r.useMagnifier(() => 0.5));
    expect(r.useMagnifier()).toBeNull();
  });
  it('+15 s raz, až pri 10 s', () => {
    const r = run({ extraTime: true });
    expect(r.useExtraTime(40000)).toBe(false);
    expect(r.useExtraTime(50000)).toBe(true);
    expect(r.timeLeft).toBe(25);
    expect(r.useExtraTime(70000)).toBe(false);
  });
  it('ťuk na už nájdený predmet nie je chyba', () => {
    const r = run();
    r.tap('a', 0);
    expect(r.tap('a', 0).kind).toBe('ignored');
    expect(r.errors).toBe(0);
  });
});

describe('Veľká výzva: strany tabule', () => {
  const mk = () => new LevelRun({ items: ['a', 'b', 'c', 'd', 'e', 'f'], bubbles: 2, timeLimit: 60, special: true,
    pageOf: { a: 0, b: 1, c: 1, d: 1, e: 2, f: 2 }, startPage: 1, magnifier: true });
  it('bubliny sú len zo zobrazenej strany', () => {
    const r = mk(); expect(r.shown).toEqual(['b', 'c']);
    r.setPage(2); expect(r.shown).toEqual(['e', 'f']);
    r.setPage(1); expect(r.shown).toEqual(['b', 'c']);
  });
  it('nájdenie dopĺňa bubliny z tej istej strany', () => {
    const r = mk(); r.tap('b', 1);
    expect(r.shown).toEqual(['d', 'c']); expect(r.leftOnPage(1)).toBe(2);
  });
  it('predmet z inej strany je chyba', () => {
    const r = mk(); expect(r.tap('e', 1).kind).toBe('miss');
  });
  it('strany, kde niečo ostalo; lupa vidí všetky strany', () => {
    const r = mk(); r.setPage(0); r.tap('a', 1);
    expect(r.pagesLeft).toEqual([1, 2]); expect(r.shown).toEqual([]);
    expect(r.allShown.sort()).toEqual(['b', 'c', 'e', 'f']);
    expect(r.useMagnifier(() => 0.99)).toBeTruthy();
  });
  it('vyhrá sa nájdením všetkého cez strany', () => {
    const r = mk(); let last: any;
    for (const [pg, ids] of [[1, ['b', 'c', 'd']], [2, ['e', 'f']], [0, ['a']]] as const) { r.setPage(pg); for (const id of ids) last = r.tap(id, 1); }
    expect(last.won).toBe(true);
  });
});

describe('Veľká výzva: rovnaké slovíčko na jednej strane', () => {
  const mk = () => {
    const r = new LevelRun({ items: ['ball1','cup','ball2','pen','ball3'], bubbles: 2, timeLimit: 60,
      special:true, pageOf: {ball1:0,cup:0,ball2:0,pen:0,ball3:1} });
    r.start(0); return r;
  };
  it('rovnaké slovo sa dá nájsť aj na druhom obrázku, ale každý predmet treba nájsť raz', () => {
    const r = mk();
    expect(r.shown).toEqual(['ball1','cup']);
    expect(r.tap('ball2', 1, 'ball1')).toMatchObject({kind:'hit', id:'ball2'});
    expect(r.found).toEqual(['ball2']);
    expect(r.shown).toEqual(['ball1','cup']);
    expect(r.tap('ball2', 2, 'ball1')).toEqual({kind:'ignored'});
    expect(r.tap('ball1',3)).toMatchObject({kind:'hit', id:'ball1'});
    expect(r.errors).toBe(0);
    for(const id of ['cup','pen'])r.tap(id,4);
    r.setPage(1);expect(r.tap('ball3',5)).toMatchObject({kind:'hit',won:true});
    expect(r.found).toHaveLength(5);
  });
  it('rovnaké slovo na inej strane sa nedá nájsť z tejto strany',()=>{
    const r=mk();expect(r.tap('ball3', 1,'ball1').kind).toBe('miss');
    expect(r.found).toHaveLength(0);expect(r.shown).toEqual(['ball1','cup']);
  });
  it('pri treste sa front predmetov nezmení',()=>{
    const r=mk();r.tap(null,0);r.tap(null,0);r.tap(null,0);
    expect(r.tap('ball2', 1,'ball1').kind).toBe('locked');
    expect(r.shown).toEqual(['ball1','cup']);
  });
});
