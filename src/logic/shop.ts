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
