/**
 * Šablóny mapy levelov. Každá téma si v content/catalog/themes.json vyberie
 * jednu šablónu (`map.layout`), prípadne vlastné body (`map.pts`).
 * Súradnice sú v pomeroch 0–1 (x zľava, y zhora), level 1 je dole, level 10 hore.
 * Šablóny sú navrhnuté tak, aby sa susedné levely nikdy neprekrývali.
 */
export type MapLayout = 'zigzag' | 'wave' | 'serpentine';
export interface MapSpec { layout?: MapLayout; /** vlastné body 10 levelov [x,y] v pomeroch 0–1 */ pts?: [number, number][]; /** farba bodkovanej cesty */ path?: string }

/** Vodorovná poloha levelu i (0 = prvý) pre každú šablónu. */
const X: Record<MapLayout, (i: number) => number> = {
  /** striedavo vľavo a vpravo */
  zigzag: i => (i % 2 ? 0.74 : 0.26),
  /** jemná vlna cez stred */
  wave: i => 0.5 + 0.28 * Math.sin(i * Math.PI / 2),
  /** vľavo, stred, vpravo, stred… */
  serpentine: i => [0.22, 0.5, 0.78, 0.5][i % 4],
};
export const MAP_LAYOUTS = Object.keys(X) as MapLayout[];
/** Okraje (v pomeroch výšky): hore miesto na dar, dole na maznáčika. */
const TOP = 0.1, BOTTOM = 0.88;

export function mapPoints(count: number, spec: MapSpec | undefined, W: number, H: number): [number, number][] {
  if (spec?.pts && spec.pts.length === count) return spec.pts.map(([x, y]) => [x * W, y * H]);
  const fx = X[spec?.layout && X[spec.layout] ? spec.layout : 'zigzag'];
  return Array.from({ length: count }, (_, i) => [fx(i) * W, (BOTTOM - i * (BOTTOM - TOP) / Math.max(1, count - 1)) * H]);
}

/** Hladká cesta cez body (stredy úsečiek ako uzly, body ako riadiace body). */
export function smoothPath(pts: readonly (readonly number[])[]): string {
  if (pts.length < 2) return '';
  const f = (v: number) => v.toFixed(0);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
  }
  const l = pts[pts.length - 1];
  return d + ` L${f(l[0])} ${f(l[1])}`;
}

/** Najmenšia vzdialenosť dvoch levelov (na kontrolu, že sa neprekrývajú). */
export function minGap(pts: readonly (readonly number[])[]): number {
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  return m;
}
