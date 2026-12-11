/** Zásah kliknutím: bod v oblasti predmetu, pri prekryve vyhrá predmet s bližším stredom. */
export type Box = readonly [number, number, number, number];

/** alt = ďalšia rovnaká vec v obrázku; pri prekryve má hlavná oblasť inej veci prednosť */
export interface Target { id: string; box: Box; alt?: boolean }

/**
 * @param minSize najmenšia veľkosť oblasti v jednotkách obrázka (napr. 44 bodov prepočítaných na obrázok),
 *                aby sa malé predmety dali trafiť prstom.
 */
export function hitTest(x: number, y: number, targets: readonly Target[], minSize = 0): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const t of targets) {
    let [x0, y0, x1, y1] = t.box;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (x1 - x0 < minSize) { x0 = cx - minSize / 2; x1 = cx + minSize / 2; }
    if (y1 - y0 < minSize) { y0 = cy - minSize / 2; y1 = cy + minSize / 2; }
    if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    const d = ((x - cx) ** 2 + (y - cy) ** 2) * (t.alt ? 4 : 1) + (t.alt ? 1 : 0);
    if (d < bestD) { bestD = d; best = t.id; }
  }
  return best;
}
