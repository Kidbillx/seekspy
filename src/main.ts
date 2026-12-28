import './styles.css';
import { loadCatalog } from './content';
import { loadProfileState, loadSettings, type MigrationCatalog } from './save/profile';
import { initAudio } from './audio';
import { App } from './app';
import { acquireSession, GuardedStore, SAVE_KEYS } from './save/session';
import { showSessionNotice } from './save/sessionNotice';
import { showRecovery } from './save/recovery';

async function boot() {
  const result = await acquireSession(navigator.locks);
  if (result.kind !== 'acquired') { showSessionNotice(result.kind === 'busy' ? 'Busy' : 'Unavailable'); return; }
  const lease = result.lease;
  // Kým sa hra načítava, nemá čo uložiť, preto môže zámok uvoľniť hneď.
  const release = () => lease.release();
  addEventListener('pagehide', release, { once: true });
  addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  let app: App | undefined;
  try {
    let raw: Storage, store: GuardedStore;
    try {
      raw = localStorage;
      store = new GuardedStore(raw, lease, () => { app?.suspendForSession(); showSessionNotice('Conflict', !!app); });
    } catch { lease.release(); showSessionNotice('Storage'); return; }
    addEventListener('storage', event => {
      if (event.storageArea === raw && (event.key === null || SAVE_KEYS.includes(event.key))) store.checkCurrent();
    });
    const cat = await loadCatalog();
    if (!lease.active || !store.checkCurrent()) return;
    const regular = cat.themes.filter(t => !t.special);
    const mig: MigrationCatalog = {
      themes: regular.map(t => t.id),
      pets: regular.map(t => t.pet!).filter(Boolean),
      specialPets: cat.themes.find(t => t.special)?.pets ?? [],
      avatars: cat.avatars.map(a => a.id),
    };
    const state = loadProfileState(store, mig);
    if (state.kind === 'recovery') { showRecovery(store, state, mig, () => store.checkCurrent()); return; }
    const settings = loadSettings(store);
    const profile = state.kind === 'ok' ? state.profile : null;
    initAudio(settings);
    app = new App(cat, profile, settings, store, mig);
    // App ukladá pri pagehide synchrónne; tento listener musí bežať až po jej uložení.
    removeEventListener('pagehide', release);
    addEventListener('pagehide', release, { once: true });
    // Meranie štartu: čas od začiatku načítania stránky po prvú obrazovku (DevTools > Performance, tools/meraj-start.mjs)
    performance.mark('ultraseek-ready');
    // Phaser sa sťahuje až po prvej obrazovke, v pokoji, aby prvý level nečakal na sieť
    const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
    idle(() => { import('./game/PictureScene').catch(() => { /* načíta sa pri prvom leveli */ }); });
  } catch (error) { lease.release(); throw error; }
}

// PWA: offline hra a pridanie na plochu (len na https alebo localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* bez offline režimu */ }); });
}

boot().catch(err => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:auto 0 20px;text-align:center;color:#fff;font:600 16px system-ui">UltraSeek sa nepodarilo načítať. Skús obnoviť stránku.</p>');
});
