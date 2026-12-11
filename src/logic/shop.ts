import type { Profile } from '../save/profile';

/** Pomocníci v obchode. Ceny sa NIKDY nemenia (pravidlá hry). */
export interface HelpItem { id: string; icon: string; price: number; mags?: number; inv?: 'time' | 'shield' }
export const HELP_ITEMS: HelpItem[] = [
  { id: 'mag1', icon: '🔍', price: 10, mags: 1 },
  { id: 'mag3', icon: '🔎', price: 30, mags: 3 },
  { id: 'time', icon: '⏱️', price: 15, inv: 'time' },
  { id: 'shield', icon: '🛡️', price: 20, inv: 'shield' },
];

export type BuyResult = 'ok' | 'poor' | 'unknown';

export function buyHelp(p: Profile, id: string): BuyResult {
  const it = HELP_ITEMS.find(i => i.id === id);
  if (!it) return 'unknown';
  if (p.progress.coins < it.price) return 'poor';
  p.progress.coins -= it.price;
  if (it.mags) p.progress.magnifiers += it.mags;
  if (it.inv) p.inventory[it.inv] = (p.inventory[it.inv] ?? 0) + 1;
  return 'ok';
}

/** Skupiny kozmetiky. 'deco' = všetko kúpené sa zobrazí v izbe, ostatné: jedna vybraná vec v skupine. */
export type Group = 'deco' | 'acc' | 'frame' | 'bub' | 'snd' | 'conf';
export interface CosItem { id: string; group: Group; icon: string; price: number; key: string }
export const COS_ITEMS: CosItem[] = [
  { id: 'd_tree', group: 'deco', icon: '🎄', price: 30, key: 'tree' },
  { id: 'd_pumpkin', group: 'deco', icon: '🎃', price: 30, key: 'pumpkin' },
  { id: 'd_surf', group: 'deco', icon: '🏄', price: 35, key: 'surf' },
  { id: 'd_plant', group: 'deco', icon: '🪴', price: 25, key: 'plant' },
  { id: 'd_lamp', group: 'deco', icon: '💡', price: 30, key: 'lamp' },
  { id: 'd_bear', group: 'deco', icon: '🧸', price: 40, key: 'bear' },
  { id: 'd_ball', group: 'deco', icon: '⚽', price: 25, key: 'ball' },
  { id: 'd_pic', group: 'deco', icon: '🖼️', price: 40, key: 'pic' },
  { id: 'a_hat', group: 'acc', icon: '🎩', price: 30, key: 'klobuk' },
  { id: 'a_glasses', group: 'acc', icon: '🕶️', price: 40, key: 'okuliare' },
  { id: 'a_scarf', group: 'acc', icon: '🧣', price: 35, key: 'sal' },
  { id: 'a_crown', group: 'acc', icon: '👑', price: 60, key: 'korunka' },
  { id: 'fr_gold', group: 'frame', icon: '🟡', price: 25, key: 'gold' },
  { id: 'fr_rain', group: 'frame', icon: '🌈', price: 35, key: 'rainbow' },
  { id: 'fr_chalk', group: 'frame', icon: '🟢', price: 50, key: 'chalk' },
  { id: 'bub_green', group: 'bub', icon: '🟩', price: 20, key: 'green' },
  { id: 'bub_purple', group: 'bub', icon: '🟪', price: 25, key: 'purple' },
  { id: 'bub_pink', group: 'bub', icon: '🩷', price: 30, key: 'pink' },
  { id: 'sn_bell', group: 'snd', icon: '🔔', price: 20, key: 'bell' },
  { id: 'sn_pop', group: 'snd', icon: '🫧', price: 30, key: 'pop' },
  { id: 'sn_harp', group: 'snd', icon: '🎶', price: 40, key: 'harp' },
  { id: 'cf_hearts', group: 'conf', icon: '💖', price: 20, key: 'hearts' },
  { id: 'cf_stars', group: 'conf', icon: '⭐', price: 30, key: 'stars' },
  { id: 'cf_rain', group: 'conf', icon: '🎉', price: 50, key: 'rain' },
];
export const ROOM_GROUPS: Group[] = ['deco', 'acc'];
export const STYLE_GROUPS: Group[] = ['frame', 'bub', 'snd', 'conf'];

export const owns = (p: Profile, id: string) => (p.inventory[id] ?? 0) > 0;
export const equippedKey = (p: Profile, g: Group) => {
  const id = p.equipped[g]; const it = COS_ITEMS.find(i => i.id === id);
  return it && owns(p, it.id) ? it.key : '';
};
export const ownedDecos = (p: Profile) => COS_ITEMS.filter(i => i.group === 'deco' && owns(p, i.id));

/** Kúpa kozmetiky (raz). Nové doplnky sa hneď aj nasadia. */
export function buyCos(p: Profile, id: string): BuyResult | 'owned' {
  const it = COS_ITEMS.find(i => i.id === id);
  if (!it) return 'unknown';
  if (owns(p, id)) return 'owned';
  if (p.progress.coins < it.price) return 'poor';
  p.progress.coins -= it.price;
  p.inventory[id] = 1;
  if (it.group !== 'deco') p.equipped[it.group] = id;
  return 'ok';
}

/** Použiť / zložiť vec (len skupiny s jednou vybranou vecou). */
export function toggleEquip(p: Profile, id: string): boolean {
  const it = COS_ITEMS.find(i => i.id === id);
  if (!it || it.group === 'deco' || !owns(p, id)) return false;
  if (p.equipped[it.group] === id) delete p.equipped[it.group]; else p.equipped[it.group] = id;
  return true;
}
