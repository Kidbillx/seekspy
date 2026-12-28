/**
 * Obrázok levelu vykreslený v Phaseri. Súradnice hry = pixely pôvodného obrázka,
 * takže zásahy sa počítajú priamo v súradniciach z content/themes/<téma>/scene.json.
 * Samotný Phaser je v PictureScene.ts a načíta sa až pri prvom leveli (menej JS pri štarte).
 */
import type Phaser from 'phaser';
import type { Theme, ThemeItem } from '../content';
import type { PictureScene } from './PictureScene';

export class SceneView {
  private game: Phaser.Game | null = null;
  private scene: PictureScene | null = null;
  private gen = 0;

  private tapCb: ((x: number, y: number) => void) | null = null;

  /**
   * Ťuknutia čítame priamo z DOM: Phaser si polohu plátna pamätá a pri zmene
   * rozloženia (zmenšenie cez transform) by súradnice posunul.
   */
  constructor(private parent: HTMLElement) {
    parent.addEventListener('pointerdown', e => {
      if (e.button > 0 || !this.tapCb || !this.scene) return;
      const canvas = parent.querySelector('canvas'); if (!canvas) return;
      const r = canvas.getBoundingClientRect(), th = this.scene.theme;
      if (!th || !r.width || !r.height) return;
      this.tapCb((e.clientX - r.left) * th.w / r.width, (e.clientY - r.top) * th.h / r.height);
    });
  }

  /** Zobrazí tému. Vráti sa, keď je obrázok načítaný. */
  async show(theme: Theme, items: ThemeItem[], onTap: (x: number, y: number) => void): Promise<void> {
    this.destroy();
    const gen = ++this.gen;
    this.tapCb = onTap;
    const mod = await import('./PictureScene');
    if (gen !== this.gen) return; // medzitým sa level zavrel alebo otvoril iný
    return new Promise((resolve,reject) => {
      const scene = new mod.PictureScene();
      this.scene = scene;
      this.game = mod.createGame(this.parent, scene, theme, items, onTap, () => scene.loadFailed ? reject(new Error('Scene assets unavailable')) : resolve());
    });
  }

  found(it: ThemeItem) { this.scene?.found(it); }
  miss(x: number, y: number) { this.scene?.miss(x, y); }
  hint(it: ThemeItem, s: number) { this.scene?.hint(it, s); }
  clearHint() { this.scene?.clearHint(); }

  destroy() {
    this.gen++;
    this.game?.destroy(true);
    this.game = null; this.scene = null;
    this.parent.innerHTML = '';
  }
}
