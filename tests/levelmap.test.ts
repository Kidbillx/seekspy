import { describe, it, expect } from 'vitest';
import { MAP_LAYOUTS, mapPoints, minGap, smoothPath, mapHeight, mapScroll, MAP_NODE_ABOVE, MAP_NODE_BELOW, MAP_REWARD_ABOVE } from '../src/logic/levelmap';
import themes from '../content/catalog/themes.json';

describe('šablóny mapy levelov', () => {
  for (const layout of MAP_LAYOUTS) {
    for (const [W, H] of [[320, 1690], [390, 1690], [412, 1700], [820, 1800]]) {
      it(`${layout} ${W}x${H}: levely sa neprekrývajú a susedné sú ďaleko`, () => {
        const pts = mapPoints(10, { layout }, W, H);
        expect(pts).toHaveLength(10);
        expect(minGap(pts)).toBeGreaterThanOrEqual(72);
        pts.forEach(([x, y]) => { expect(x).toBeGreaterThan(32); expect(x).toBeLessThan(W - 32); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(H); });
        for (let i = 1; i < 10; i++) expect(pts[i][1]).toBeLessThan(pts[i - 1][1]);
      });
    }
  }
  it('každá téma má platnú šablónu', () => {
    for (const t of themes.themes) expect(MAP_LAYOUTS).toContain((t as any).map?.layout);
  });
  it('vlastné body a cesta', () => {
    const own = Array.from({ length: 10 }, (_, i) => [0.5, 0.9 - i * 0.08] as [number, number]);
    expect(mapPoints(10, { pts: own }, 100, 100)[0]).toEqual([50, 90]);
    expect(smoothPath(mapPoints(10, undefined, 390, 700)).startsWith('M')).toBe(true);
  });
});

describe('mapScroll – počiatočné posunutie mapy', () => {
  const H = mapHeight(10, 600), ys = mapPoints(10, undefined, 390, H).map(p => p[1]);
  it('level 1 a aktuálny level 3 sú naraz viditeľné, keď sa zmestia', () => {
    const top = mapScroll(ys, 3, 600, H);
    expect(ys[0] + MAP_NODE_BELOW - top).toBeLessThanOrEqual(600);
    expect(ys[2] - MAP_NODE_ABOVE - top).toBeGreaterThanOrEqual(0);
  });
  it('vzdialený level sa vycentruje a nevyjde mimo mapy', () => {
    const top = mapScroll(ys, 8, 400, H);
    expect(Math.abs(ys[7] - top - 200)).toBeLessThanOrEqual(1);
    expect(mapScroll(ys, 10, 400, H)).toBeGreaterThanOrEqual(0);
    expect(mapScroll(ys, 1, 400, H)).toBeLessThanOrEqual(H - 400);
  });
  it('na vysokej obrazovke ostane mapa celá viditeľná', () => {
    expect(mapScroll(ys, 2, 2000, mapHeight(10, 2000))).toBe(0);
  });
  for (const viewH of [400, 460, 530]) {
    it(`level 9 aj tabuľka odmeny sú viditeľné pri výške mapy ${viewH}px`, () => {
      const top = mapScroll(ys, 9, viewH, H);
      expect(ys[9] - MAP_REWARD_ABOVE - top).toBeGreaterThanOrEqual(12);
      expect(ys[8] + MAP_NODE_BELOW - top).toBeLessThanOrEqual(viewH);
    });
  }
  it('krátka mapa na šírku uprednostní viditeľný aktuálny level', () => {
    const top = mapScroll(ys, 9, 240, H);
    expect(ys[8] - MAP_NODE_ABOVE - top).toBeGreaterThanOrEqual(0);
    expect(ys[8] + MAP_NODE_BELOW - top).toBeLessThanOrEqual(240);
  });
});
