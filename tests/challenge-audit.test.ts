import { describe, it, expect } from 'vitest';
import { planBoard, mainPage, pageSizes, sidePages, BIG_PER_SIDE } from '../src/logic/board';
import { itemDifficulty, pickForLevel } from '../src/logic/difficulty';
import { itemCount, bubbleCount, timeLimit } from '../src/logic/rules';
import { mulberry32 } from '../src/logic/random';
import { LevelRun } from '../src/logic/level';

interface Scene {
  w: number; h: number;
  items: { id: string; big: boolean; box: readonly number[]; diff?: number }[];
}
const scenes = Object.values(import.meta.glob<Scene>('../content/themes/*/scene.json', { eager: true, import: 'default' }));
const themes = scenes.map(scene => {
  const d = itemDifficulty(scene.items, scene.w, scene.h);
  return scene.items.map((it, i) => ({ ...it, level: d[i] }));
});
const triples = themes.flatMap((a, i) => themes.slice(i+1).flatMap((b, j) => themes.slice(i+j+2).map(c => [a,b,c].flat())));

describe('Veľká výzva s reálnym obsahom auditu 29.12.', () => {
  it('všetky kombinácie troch tém a všetkých 10 levelov majú presný počet, jedinečné ID a platné strany', () => {
    expect(themes).toHaveLength(10);
    expect(triples).toHaveLength(120);
    for (const [seed, pool] of triples.entries()) {
      for (let level = 1; level <= 10; level++) {
        const rng = mulberry32(seed * 10 + level), count = itemCount(level, true);
        const chosen = pickForLevel(pool, pool.map(i => i.level), level, count, rng);
        const plan = planBoard(chosen, pool, rng);
        const ids = plan.items.map(i => i.id);
        expect(ids, `triple ${seed}, level ${level}`).toHaveLength(count);
        expect(new Set(ids).size).toBe(count);
        expect(new Set(Object.keys(plan.pageOf))).toEqual(new Set(ids));
        const counts = Array.from({ length: plan.pages }, (_, p) => ids.filter(id => plan.pageOf[id] === p).length);
        expect(counts.sort((a,b) => b-a)).toEqual(pageSizes(count));
        const sides = sidePages(plan.pages);
        for (const id of plan.bigOnBoard) {
          expect(plan.items.find(item => item.id === id)?.big).toBe(true);
          expect(sides).toContain(plan.pageOf[id]);
        }
        for (const side of sides) expect([...plan.bigOnBoard].filter(id => plan.pageOf[id] === side).length).toBeLessThanOrEqual(BIG_PER_SIDE);
      }
    }
  });
  it('aj kombinácia s najviac veľkými predmetmi sa dá dokončiť 60/60 bez duplicitného zásahu', () => {
    const pool = triples.reduce((max, tr) => tr.filter(i => i.big).length > max.filter(i => i.big).length ? tr : max);
    expect(pool.filter(i => i.big).length).toBeGreaterThan(6);
    const plan = planBoard(pool, pool, mulberry32(10));
    const run = new LevelRun({ items: plan.items.map(i => i.id), pageOf: plan.pageOf, startPage: mainPage(plan.pages), bubbles: bubbleCount(10,true), special:true, timeLimit: timeLimit(10,true) });
    run.start(0);
    for (const p of run.pagesLeft) {
      run.setPage(p);
      while (run.shown.length) {
        const id = run.shown[0];
        expect(run.tap(id, 1).kind).toBe('hit');
        if (run.state === 'running') expect(run.tap(id, 1).kind).toBe('ignored');
      }
    }
    expect(run.result()).toMatchObject({ won:true, stars:3, total:60, found:60, errors:0 });
    expect(new Set(run.found).size).toBe(60);
  });
});
