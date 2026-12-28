import { resource } from './release';
import type { MapLayout } from './logic/levelmap';

/** A pack only supplies art and optional decorations. Rewards always come from the game catalog. */
export interface AtlasMap {
  art: string;
  props: [string, string, string];
  layout: MapLayout;
  tint: string;
  route: string;
  trail: string;
}
const entries = import.meta.glob<AtlasMap>('./illustratedThemes/*.json', { eager: true, import: 'default' });

export function atlasMap(id: string): AtlasMap | null {
  return entries[`./illustratedThemes/${id}.json`] ?? null;
}

function asset(path?: string) {
  return path && /^img\/[a-z\d/-]+\.webp$/.test(path) ? `url("${new URL(resource(path), document.baseURI).href}")` : 'none';
}

export function paintAtlas(el: HTMLElement, art: AtlasMap | null, kind: 'atlas-map' | 'atlas-win') {
  el.classList.toggle(kind, !!art);
  const target = kind === 'atlas-win' ? el.parentElement ?? el : el;
  const vars = {
    '--atlas-bg': asset(art?.art),
    '--atlas-prop-a': asset(art?.props[0]),
    '--atlas-prop-b': asset(art?.props[1]),
    '--atlas-prop-c': asset(art?.props[2]),
    '--atlas-tint': art?.tint,
    '--atlas-route': art?.route,
  };
  for (const [k,v] of Object.entries(vars)) {
    if (art && v) target.style.setProperty(k, v);
    else target.style.removeProperty(k);
  }
}
