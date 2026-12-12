import './styles.css';
import { loadCatalog } from './content';
import { loadProfile, loadSettings, type MigrationCatalog } from './save/profile';
import { initAudio } from './audio';
import { App } from './app';

async function boot() {
  const cat = await loadCatalog();
  const regular = cat.themes.filter(t => !t.special);
  const mig: MigrationCatalog = {
    themes: regular.map(t => t.id),
    pets: regular.map(t => t.pet!).filter(Boolean),
    specialPets: cat.themes.find(t => t.special)?.pets ?? [],
    avatars: cat.avatars.map(a => a.id),
  };
  const settings = loadSettings(localStorage);
  const profile = loadProfile(localStorage, mig);
  initAudio(settings);
  new App(cat, profile, settings);
  // Meranie štartu: čas od začiatku načítania stránky po prvú obrazovku (DevTools > Performance, tools/meraj-start.mjs)
  performance.mark('ultraseek-ready');
  // Phaser sa sťahuje až po prvej obrazovke, v pokoji, aby prvý level nečakal na sieť
  const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
  idle(() => { import('./game/PictureScene').catch(() => { /* načíta sa pri prvom leveli */ }); });
}

// PWA: offline hra a pridanie na plochu (len na https alebo localhost)
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* bez offline režimu */ }); });
}

boot().catch(err => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;inset:auto 0 20px;text-align:center;color:#fff;font:600 16px system-ui">UltraSeek sa nepodarilo načítať. Skús obnoviť stránku.</p>');
});
