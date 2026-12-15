import { describe, it, expect } from 'vitest';
import { MAP_LAYOUTS, mapPoints, minGap, smoothPath } from '../src/logic/levelmap';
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
