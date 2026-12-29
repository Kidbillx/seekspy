import { resource } from './release';
import { itemDifficulty } from './logic/difficulty';
/** Načítanie obsahu z content/: katalógy pri štarte, témy až pri hraní. */
import type { Lang } from './save/profile';
import type { MapSpec } from './logic/levelmap';

export type L10n = Record<Lang, string>;
export type Rect = [number, number, number, number];

export interface ThemeEntry {
  id: string; order: number; folder: string | null; status: string; music: string; card: string;
  colors: [string, string]; icon: string; name?: L10n;
  pet?: string; avatar?: string; special?: boolean; pets?: string[]; unlock?: { completedThemes: number };
  /** šablóna mapy levelov (pozri docs/05-sablona-mapy-levelov.md) */
  map?: MapSpec;
}
export interface PetEntry { id: string; name: string; theme: string; image: string; secret?: boolean }
export interface AvatarEntry { id: string; name: string; theme: string; voice: 'dievca' | 'chlapec'; image: string; color: string }

export interface ThemeItem {
  id: string; name: L10n; sound: L10n;
  box: Rect; big: boolean;
  /** ďalšie rovnaké veci v obrázku (napr. viac gúľ); ťuknutie na ne tiež platí */
  alts?: Rect[];
  /** ručne zadaná náročnosť 1–3 (inak sa odvodí z veľkosti) */
  diff?: number;
  /** vypočítaná náročnosť 0–1 */
  level?: number;
  cut: { src: string; rect: Rect; alphaBox?: number[] };
  patch?: { src: string; rect: Rect };
}
export interface Theme { id: string; name: L10n; image: string; w: number; h: number; items: ThemeItem[] }

export interface Catalog { themes: ThemeEntry[]; pets: PetEntry[]; avatars: AvatarEntry[] }

const get = async <T>(url: string): Promise<T> => {
  for(let attempt=0;;attempt++){
    const r=await fetch(resource(url));
    if(r.ok)return r.json() as Promise<T>;
    if((r.status!==429&&r.status!==503)||attempt>=2)throw new Error(`${url}: ${r.status}`);
    const value=r.headers.get('Retry-After');
    const hint=value&&/^\d+$/.test(value)?Number(value)*1000:value?Date.parse(value)-Date.now():NaN;
    try{void r.body?.cancel().catch(()=>{});}catch{}
    await new Promise(resolve=>setTimeout(resolve,Math.max(1000,Math.min(30000,Number.isFinite(hint)?hint:1000*2**attempt))));
  }
};

export async function loadCatalog(): Promise<Catalog> {
  const [t, p, a] = await Promise.all([
    get<{ themes: ThemeEntry[] }>('content/catalog/themes.json'),
    get<{ pets: PetEntry[] }>('content/catalog/pets.json'),
    get<{ avatars: AvatarEntry[] }>('content/catalog/avatars.json'),
  ]);
  return { themes: t.themes.filter(x => x.status === 'published').sort((x, y) => x.order - y.order).map(x => ({ ...x, card: resource(x.card) })), pets: p.pets.map(x=>({...x,image:resource(x.image)})), avatars: a.avatars.map(x=>({...x,image:resource(x.image)})) };
}

const cache = new Map<string, Promise<Theme>>();

export function loadTheme(entry: ThemeEntry): Promise<Theme> {
  if (!entry.folder) return Promise.reject(new Error(`${entry.id} nemá priečinok`));
  let p = cache.get(entry.id);
  if (!p) {
    const base = `content/themes/${entry.folder}/`;
    p = Promise.all([get<any>(base + 'theme.json'), get<any>(base + 'scene.json')]).then(([th, sc]) => {
      const byId = new Map<string, any>(th.predmety.map((x: any) => [x.id, x]));
      const items: ThemeItem[] = sc.items.filter((it: any) => byId.has(it.id)).map((it: any) => {
        const t = byId.get(it.id);
        return { id: it.id, name: t.nazov, sound: t.zvuk, box: it.box, big: it.big, alts: it.alts, diff: it.diff, cut: {...it.cut, src: resource(it.cut.src)}, patch: it.patch ? {...it.patch, src: resource(it.patch.src)} : undefined };
      });
      itemDifficulty(items, sc.w, sc.h).forEach((d, i) => { items[i].level = d; });
      return { id: th.id, name: th.nazov, image: resource(sc.image), w: sc.w, h: sc.h, items };
    });
    cache.set(entry.id, p);
    p.catch(() => cache.delete(entry.id));
  }
  return p;
}

export const themeName = (e: ThemeEntry, th: Theme | undefined, lang: Lang, fallback: Record<string, L10n>) =>
  e.name?.[lang] ?? th?.name[lang] ?? fallback[e.id]?.[lang] ?? e.id;
