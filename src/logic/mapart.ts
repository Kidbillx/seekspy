/**
 * Kreslená grafika mapy levelov v štýle „ostrovčeky“ (koncept Dovolenka pri mori):
 * ostrovy z piesku pod levelmi, plytčina a pena okolo, vlny na mori a SVG ozdoby
 * (palma, slnečník, hviezdica, mušľa, kameň, krík, maják) namiesto emoji.
 * Všetko sú čisté funkcie, ktoré vracajú SVG text, aby sa dali testovať.
 */

/** Deterministické „náhodné“ číslo 0–1 podľa semienka (rovnaká mapa pri každom vykreslení). */
function rnd(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (v: number) => v.toFixed(1);

/** Uzavretá hladká krivka cez body (Catmull-Rom → Bézier). */
export function closedPath(pts: readonly (readonly number[])[]): string {
  const n = pts.length;
  if (n < 3) return '';
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Ostrov s nepravidelným pobrežím. Rovnaké semienko = rovnaký tvar, `grow` ho len zväčší (plytčina, pena). */
export function islandPath(x: number, y: number, rx: number, ry: number, seed: number, grow = 0): string {
  const r = rnd(seed + 1), n = 10;
  const pts = Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2, q = 0.86 + r() * 0.24;
    return [x + Math.cos(a) * (rx * q + grow), y + Math.sin(a) * (ry * q + grow)];
  });
  return closedPath(pts);
}

/** Krík: zhluk zelených kruhov. */
export function bush(x: number, y: number, s: number, seed: number): string {
  const r = rnd(seed + 7);
  let out = '';
  for (let k = 0; k < 4; k++) {
    const dx = (k - 1.5) * s * 0.42, dy = -Math.abs(1.5 - k) * -s * 0.12 - r() * s * 0.2, rr = s * (0.36 + r() * 0.16);
    out += `<circle cx="${f(x + dx)}" cy="${f(y + dy + rr * 0.15)}" r="${f(rr)}" fill="#2F9E44"/><circle cx="${f(x + dx - rr * 0.2)}" cy="${f(y + dy - rr * 0.1)}" r="${f(rr * 0.78)}" fill="#4CC25A"/>`;
  }
  return out;
}

/** Vzor vlniek na mori (definícia + obdĺžnik cez celú mapu). */
export function wavesLayer(W: number, H: number): string {
  return `<defs><pattern id="mwv" width="120" height="84" patternUnits="userSpaceOnUse">` +
    `<path d="M8 20q9-7 18 0t18 0" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M66 62q8-6 16 0t16 0" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M74 30q5-4 10 0" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="2" stroke-linecap="round"/></pattern></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#mwv)"/>`;
}

/* ---------- ozdoby (SVG v rámci viewBox 0 0 100 100, kotva v strede) ---------- */
const SPRITES: Record<string, string> = {
  palm: `<path d="M50 98C47 76 44 54 56 32" fill="none" stroke="#7A4E25" stroke-width="10" stroke-linecap="round"/><path d="M50 98C47 76 44 54 56 32" fill="none" stroke="#A8743F" stroke-width="6" stroke-linecap="round" stroke-dasharray="5 4"/>` +
    `<path d="M56 30Q30 14 6 34Q30 26 56 34Z" fill="#2F9E44"/><path d="M56 30Q78 8 98 30Q76 22 56 34Z" fill="#2F9E44"/><path d="M56 30Q40 0 16 6Q40 10 56 34Z" fill="#4CC25A"/><path d="M56 30Q72 -2 92 10Q70 12 56 34Z" fill="#4CC25A"/><path d="M56 32Q36 34 20 58Q42 40 58 36Z" fill="#3BAF4E"/><path d="M56 32Q78 34 88 58Q70 40 56 36Z" fill="#3BAF4E"/>` +
    `<circle cx="52" cy="37" r="5" fill="#6B4220"/><circle cx="60" cy="38" r="5" fill="#7A4E25"/>`,
  umbrella: `<path d="M18 92L40 70H94L72 92Z" fill="#fff"/><path d="M26 92L48 70H56L34 92ZM42 92L64 70H72L50 92ZM58 92L80 70H88L66 92Z" fill="#3B8FE0"/>` +
    `<path d="M52 82L40 22" stroke="#7A5A3A" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M6 40Q30 2 74 12Q84 26 84 34Q70 26 58 32Q48 22 32 30Q22 28 6 40Z" fill="#fff"/><path d="M6 40Q22 10 44 6Q36 18 32 30Q22 28 6 40ZM58 32Q54 12 74 12Q84 26 84 34Q70 26 58 32Z" fill="#F0465A"/>`,
  starfish: `<path d="M50 8L61 36L92 38L68 57L76 88L50 71L24 88L32 57L8 38L39 36Z" fill="#FF8A3D" stroke="#E0652A" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="40" r="3" fill="#FFC48F"/><circle cx="62" cy="50" r="3" fill="#FFC48F"/><circle cx="40" cy="52" r="3" fill="#FFC48F"/><circle cx="50" cy="62" r="3" fill="#FFC48F"/>`,
  shell: `<path d="M50 86L14 46Q20 14 50 12Q80 14 86 46Z" fill="#F7A8B8" stroke="#E27D94" stroke-width="4" stroke-linejoin="round"/><path d="M50 84L30 26M50 84L50 16M50 84L70 26M50 84L18 46M50 84L82 46" stroke="#E27D94" stroke-width="3.5" stroke-linecap="round"/><path d="M40 86H60L56 94H44Z" fill="#E27D94"/>`,
  rock: `<ellipse cx="50" cy="76" rx="46" ry="14" fill="#fff" fill-opacity=".55"/><path d="M10 76Q14 44 38 40Q46 22 66 30Q88 36 90 76Z" fill="#8A95A3"/><path d="M20 70Q22 50 40 48Q48 32 64 38Q58 46 54 56Q36 54 20 70Z" fill="#B8C2CD"/><path d="M60 76Q66 58 82 60Q88 66 90 76Z" fill="#6E7987"/>`,
  lighthouse: `<path d="M8 96Q12 74 34 72Q50 62 70 70Q92 74 94 96Z" fill="#8A95A3"/><path d="M14 92Q18 78 34 78Q48 70 64 76Q60 84 50 86Q30 84 14 92Z" fill="#B8C2CD"/><path d="M20 84Q28 74 40 80Q34 86 20 84Z" fill="#4CC25A"/>` +
    `<path d="M38 74L42 26H58L62 74Z" fill="#fff"/><path d="M39.3 58L40.7 42H59.3L60.7 58Z" fill="#F0465A"/><path d="M38.4 70L38.9 64H61.1L61.6 70Z" fill="#F0465A"/>` +
    `<rect x="38" y="22" width="24" height="5" rx="2" fill="#5A6472"/><rect x="42" y="12" width="16" height="11" fill="#FFE27A"/><path d="M42 12V23M50 12V23M58 12V23" stroke="#5A6472" stroke-width="1.6"/><path d="M38 13L50 2L62 13Z" fill="#F0465A"/>`,
};
/** Ozdoby, ktoré patria na piesok ostrova (ostatné idú do vody k okraju). */
const ON_LAND = new Set(['umbrella', 'starfish', 'shell']);
export const MAP_SPRITES = Object.keys(SPRITES);
export const isSprite = (name: string) => !!SPRITES[name];

/** SVG ozdoby v danej veľkosti (px). Neznáme meno = emoji ako text. */
export function sprite(name: string, size: number): string {
  if (!SPRITES[name]) return name;
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${SPRITES[name]}</svg>`;
}

export interface DecoSpot { name: string; x: number; y: number; size: number; islet?: [number, number] }

/**
 * Rozmiestnenie ozdôb pri ostrovčekoch: na ostrove na vonkajšej strane (mimo maznáčika a hviezd)
 * jedna „plážová“ ozdoba, na opačnom okraji obrazovky vo vode skala alebo palma na malom ostrovčeku.
 * Posledný level (odmena) ostáva voľný.
 */
export function islandDeco(names: readonly string[], pts: readonly (readonly number[])[], W: number, H: number): DecoSpot[] {
  const land = names.filter(n => ON_LAND.has(n)), water = names.filter(n => !ON_LAND.has(n));
  const out: DecoSpot[] = [];
  const clampX = (x: number, s: number) => Math.max(s * 0.32, Math.min(W - s * 0.32, x));
  pts.slice(0, -1).forEach(([x, y], i) => {
    const o = x > W / 2 ? 1 : -1; // vonkajšia strana ostrova
    if (land.length && i % 2 === 1) {
      const nm = land[(i >> 1) % land.length], s = nm === 'umbrella' ? 64 : 38;
      out.push({ name: nm, x: clampX(x + o * 76, s), y: y - (nm === 'umbrella' ? 46 : 34), size: s });
    } else if (land.length && i % 2 === 0 && i > 0) {
      const nm = land[(i >> 1) % land.length] === 'starfish' ? 'shell' : 'starfish';
      if (land.includes(nm)) out.push({ name: nm, x: clampX(x + o * 70, 34), y: y + 34, size: 34 });
    }
    if (water.length) {
      const nm = water[((i + 1) >> 1) % water.length], ex = o > 0 ? 0 : W;
      if (nm === 'palm') out.push({ name: nm, x: ex + o * 26, y: y - 8, size: 92, islet: [46, 22] });
      else out.push({ name: nm, x: ex + o * 42, y: y + 6, size: 50 });
    }
  });
  // palmy v dolných rohoch (rámujú tlačidlo Hrať ako na koncepte)
  if (names.includes('palm')) {
    out.push({ name: 'palm', x: 14, y: H - 54, size: 96, islet: [54, 26] }, { name: 'palm', x: W - 14, y: H - 60, size: 96, islet: [54, 26] });
  }
  return out;
}
