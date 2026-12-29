/**
 * Šablóny mapy levelov. Každá téma si v content/catalog/themes.json vyberie
 * jednu šablónu (`map.layout`), prípadne vlastné body (`map.pts`).
 * Súradnice sú v pomeroch 0–1 (x zľava, y zhora), level 1 je dole, level 10 hore.
 * Šablóny sú navrhnuté tak, aby sa susedné levely nikdy neprekrývali.
 */
export type MapLayout = 'zigzag' | 'wave' | 'serpentine' | 'beach' | 'seaside';
export interface MapSpec {
  layout?: MapLayout;
  /** vlastné body 10 levelov [x,y]: x v pomere 0–1, y v pomere výšky mapy */
  pts?: [number, number][];
  /** farba bodkovanej cesty (ešte nepreskúmaná) */
  path?: string;
  /** farby pozadia zhora nadol (more, tráva, sneh…) */
  water?: [string, string];
  /** farba pevniny/cesty pod levelmi */
  sand?: string;
  /** emoji ozdoby rozmiestnené po okrajoch mapy */
  deco?: string[];
}
/** Výška mapy: 10 levelov po STEP px, hore miesto na odmenu, dole na tlačidlo Hrať. */
export const MAP_STEP = 150, MAP_TOP = 190, MAP_BOTTOM = 150;
/** Vertikálna vzdialenosť tabuľky odmeny od stredu posledného levelu. */
export const MAP_REWARD_ABOVE = 138;
export function mapHeight(count: number, viewH: number) { return Math.max(viewH, MAP_TOP + MAP_BOTTOM + (count - 1) * MAP_STEP); }

/** Vodorovná poloha levelu i (0 = prvý) pre každú šablónu. */
const X: Record<MapLayout, (i: number) => number> = {
  /** striedavo vľavo a vpravo */
  zigzag: i => (i % 2 ? 0.74 : 0.26),
  /** jemná vlna cez stred */
  wave: i => 0.5 + 0.28 * Math.sin(i * Math.PI / 2),
  /** vľavo, stred, vpravo, stred… */
  serpentine: i => [0.22, 0.5, 0.78, 0.5][i % 4],
  /** mierne kľukatá cestička bližšie k stredu (Halloween) */
  beach: i => [0.4, 0.68, 0.3, 0.64, 0.32, 0.68, 0.3, 0.62, 0.4, 0.68][i % 10],
  /** Body na pobrežnej trase, s priestorom na siluetu Kika pri poslednom leveli. */
  seaside: i => [0.46, 0.25, 0.36, 0.70, 0.38, 0.66, 0.46, 0.25, 0.36, 0.70][i % 10],
};
export const MAP_LAYOUTS = Object.keys(X) as MapLayout[];

export function mapPoints(count: number, spec: MapSpec | undefined, W: number, H: number): [number, number][] {
  if (spec?.pts && spec.pts.length === count) return spec.pts.map(([x, y]) => [x * W, y * H]);
  const fx = X[spec?.layout && X[spec.layout] ? spec.layout : 'zigzag'];
  return Array.from({ length: count }, (_, i) => [fx(i) * W, H - MAP_BOTTOM - i * (H - MAP_TOP - MAP_BOTTOM) / Math.max(1, count - 1)]);
}

/** Ozdoby: striedavo po strane, kde práve nie je cesta. [emoji, x, y, veľkosť v px] */
export function decoPoints(emojis: readonly string[], pts: readonly (readonly number[])[], W: number, H: number): [string, number, number, number][] {
  if (!emojis.length || pts.length < 2) return [];
  const xAt = (y: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
      if (y >= lo && y <= hi) return a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1] || 1));
    }
    return W / 2;
  };
  const out: [string, number, number, number][] = [];
  const n = Math.floor(H / 115);
  for (let k = 0; k < n; k++) {
    const y = 40 + k * ((H - 80) / Math.max(1, n - 1)), cx = xAt(y);
    const x = cx < W / 2 ? W - 36 - (k % 3) * 22 : 36 + (k % 3) * 22;
    out.push([emojis[k % emojis.length], x, y, 34 + (k * 7) % 22]);
  }
  return out;
}

/** Hladká cesta, ktorá prechádza presne cez všetky body (Catmull-Rom → Bézier). */
export function smoothPath(pts: readonly (readonly number[])[]): string {
  if (pts.length < 2) return '';
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Najmenšia vzdialenosť dvoch levelov (na kontrolu, že sa neprekrývajú). */
export function minGap(pts: readonly (readonly number[])[]): number {
  let m = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) m = Math.min(m, Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]));
  return m;
}

/**
 * Počiatočné posunutie mapy (scrollTop). Ak sa aktuálny level zmestí na obrazovku spolu s levelom 1,
 * level 1 sa ukáže pri spodnom okraji (nad tlačidlom Hrať), inak sa aktuálny level vycentruje.
 * ys = zvislé polohy levelov (level 1 je dole), shown = aktuálny level (od 1), viewH = viditeľná výška cesty, H = výška mapy.
 */
export function mapScroll(ys: readonly number[], shown: number, viewH: number, H: number): number {
  const max = Math.max(0, H - viewH), clamp = (v: number) => Math.max(0, Math.min(max, Math.round(v)));
  const y = ys[Math.max(1, Math.min(ys.length, shown)) - 1] ?? 0;
  const low = clamp((ys[0] ?? 0) + MAP_NODE_BELOW - viewH); // level 1 tesne nad spodným okrajom
  if (y - MAP_NODE_ABOVE >= low) return low;
  // Pri finále neodrezať vrchnú tabuľku odmeny, ak sa zmestí súčasne
  // s aktuálnym levelom. Na krátkom displeji ostáva mapa posúvateľná.
  if (shown >= ys.length - 1) {
    const minTop = Math.max(0, Math.ceil(y + MAP_NODE_BELOW - viewH));
    const maxTop = Math.min(max, Math.floor((ys[ys.length - 1] ?? 0) - MAP_REWARD_ABOVE - 12), Math.floor(y - MAP_NODE_ABOVE));
    if (minTop <= maxTop) return Math.max(minTop, Math.min(maxTop, clamp(y - viewH / 2)));
  }
  return clamp(y - viewH / 2);
}
/** Koľko miesta treba nad stredom levelu (bublina, ťahanie) a pod ním (hviezdičky, maznáčik). */
export const MAP_NODE_ABOVE = 100, MAP_NODE_BELOW = 80;
