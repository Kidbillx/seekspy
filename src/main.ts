import './styles.css';
import './p3.css';
import { loadCatalog } from './content';
import { loadProfileState, loadSettings, LANGS, PROFILE_KEY, type Lang, type MigrationCatalog } from './save/profile';
import { initAudio } from './audio';
import { setLang, t } from './i18n';
import { App } from './app';
import { initOfflineWorker } from './offline';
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
    await initOfflineWorker();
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
    // Phaser remains lazy; the paced offline worker saves it after the first screen.
  } catch (error) { lease.release(); throw error; }
}

boot().catch(err => {
  console.error(err);
  // Catalogue failure can happen before the App applies the saved language.
  let lang: unknown;
  try {
    lang = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null')?.uiLang;
    if (!LANGS.includes(lang as Lang)) lang = localStorage.getItem('ultraseek-web-lang');
  } catch { /* storage may be inaccessible */ }
  if (!LANGS.includes(lang as Lang)) lang=(navigator.language ?? 'en').slice(0,2);
  setLang(LANGS.includes(lang as Lang) ? lang as Lang : 'en');
  const fit = document.getElementById('fit');
  if (fit) { fit.inert = true; fit.setAttribute('aria-hidden','true'); }
  const msg = document.createElement('p');
  msg.setAttribute('role','alert'); msg.className='load-error';msg.textContent=t('loadError');
  document.body.appendChild(msg);
});
