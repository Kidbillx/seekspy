/** Jeden zapisujúci hráčsky profil na rovnakom origin-e (karta alebo PWA). */
import { PROFILE_KEY, BACKUP_PROFILE_KEY, SETTINGS_KEY, LEGACY_PROFILE_KEY, LEGACY_SETTINGS_KEY, type KV } from './profile';

export const SESSION_LOCK = 'ultraseek:player-session';
export const SAVE_KEYS: readonly string[] = [PROFILE_KEY, BACKUP_PROFILE_KEY, SETTINGS_KEY, LEGACY_PROFILE_KEY, LEGACY_SETTINGS_KEY];

export interface Lease { readonly active: boolean; release(): void }
export type Acquisition = { kind: 'acquired'; lease: Lease } | { kind: 'busy' } | { kind: 'unavailable' };

/** Web Locks drží zámok aj pri skrytej karte, uvoľní ho pri jej zatvorení. Bez zámku sa profil nesmie meniť. */
export function acquireSession(locks?: Pick<LockManager, 'request'>): Promise<Acquisition> {
  if (!locks) return Promise.resolve({ kind: 'unavailable' });
  return new Promise(resolve => {
    try {
      void locks.request(SESSION_LOCK, { mode: 'exclusive', ifAvailable: true }, async lock => {
        if (!lock) { resolve({ kind: 'busy' }); return; }
        let active = true;
        let finish!: () => void;
        const held = new Promise<void>(r => { finish = r; });
        resolve({ kind: 'acquired', lease: {
          get active() { return active; },
          release() { if (active) { active = false; finish(); } },
        } });
        await held;
      }).catch(() => resolve({ kind: 'unavailable' }));
    } catch { resolve({ kind: 'unavailable' }); }
  });
}

/** Kontrola posledného zápisu ochráni aj pred zmenou mimo aktualizovanej karty. Nespája mince ani inventár. */
export class GuardedStore implements KV {
  private expected = new Map<string, string | null>();
  private conflicted = false;

  constructor(private store: KV, private lease: Lease, private onConflict: () => void) {
    for (const key of SAVE_KEYS) this.expected.set(key, store.getItem(key));
  }

  getItem(key: string) { return this.store.getItem(key); }

  /** Neaktívna karta po pagehide nesmie uložiť oneskorený callback ani starý stav z bfcache. */
  private assertCurrent() {
    if (!this.lease.active || !this.checkCurrent()) throw new Error('UltraSeek: zapisovanie profilu je zastavené.');
  }

  /** Volá sa i pri udalosti storage, ale overenie sa robí pred každým zápisom nezávisle od udalosti. */
  checkCurrent() {
    if (this.conflicted || !this.lease.active) return false;
    for (const [key, value] of this.expected) {
      if (this.store.getItem(key) !== value) {
        this.conflicted = true;
        this.onConflict();
        return false;
      }
    }
    return true;
  }

  setItem(key: string, value: string) {
    this.assertCurrent();
    this.store.setItem(key, value);
    if (this.expected.has(key)) this.expected.set(key, value);
  }

  removeItem(key: string) {
    this.assertCurrent();
    this.store.removeItem(key);
    if (this.expected.has(key)) this.expected.set(key, null);
  }
}
