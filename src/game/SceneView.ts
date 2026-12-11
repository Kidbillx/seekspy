/**
 * Obrázok levelu vykreslený v Phaseri. Súradnice hry = pixely pôvodného obrázka,
 * takže zásahy sa počítajú priamo v súradniciach z content/themes/<téma>/scene.json.
 */
import Phaser from 'phaser';
import type { Theme, ThemeItem } from '../content';

const GOLD = 0xffc21a;

class PictureScene extends Phaser.Scene {
  theme!: Theme;
  items: ThemeItem[] = [];
  onTap: (x: number, y: number) => void = () => {};
  private hintObj: Phaser.GameObjects.Container | null = null;
  ready = false;

  constructor() { super('picture'); }

  init(data: { theme: Theme; items: ThemeItem[]; onTap: (x: number, y: number) => void; onReady: () => void }) {
    this.theme = data.theme; this.items = data.items; this.onTap = data.onTap;
    this.events.once('create', data.onReady);
  }

  preload() {
    const tex = this.textures;
    const add = (key: string, src: string) => { if (!tex.exists(key)) this.load.image(key, src); };
    add('bg:' + this.theme.id, this.theme.image);
    for (const it of this.items) {
      add('cut:' + it.id, it.cut.src);
      if (it.patch) add('patch:' + it.id, it.patch.src);
    }
  }

  create() {
    const { w, h } = this.theme;
    this.add.image(0, 0, 'bg:' + this.theme.id).setOrigin(0).setDisplaySize(w, h);
    this.ready = true;
  }

  /** Nájdený predmet: veľký trikrát zabliká vo svojom tvare, malý zmizne a pozadie sa dokreslí. */
  found(it: ThemeItem) {
    const [x0, y0, x1, y1] = it.cut.rect;
    const cut = this.add.image(x0, y0, 'cut:' + it.id).setOrigin(0).setDisplaySize(x1 - x0, y1 - y0).setDepth(20);
    this.sparks((it.box[0] + it.box[2]) / 2, (it.box[1] + it.box[3]) / 2);
    if (it.big) {
      cut.setAlpha(0);
      this.tweens.add({ targets: cut, alpha: { from: 0, to: 0.85 }, duration: 200, yoyo: true, repeat: 2, onComplete: () => cut.destroy() });
      return;
    }
    if (it.patch) {
      const [p0, q0, p1, q1] = it.patch.rect;
      const patch = this.add.image(p0, q0, 'patch:' + it.id).setOrigin(0).setDisplaySize(p1 - p0, q1 - q0).setDepth(10).setAlpha(0);
      this.tweens.add({ targets: patch, alpha: 1, duration: 350, delay: 150 });
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    cut.setOrigin(0.5).setPosition(cx, cy);
    const sx = cut.scaleX, sy = cut.scaleY;
    this.tweens.chain({
      targets: cut,
      tweens: [
        { scaleX: sx * 1.25, scaleY: sy * 1.25, y: cy - 30, duration: 330, ease: 'Sine.easeOut' },
        { scaleX: sx * 0.3, scaleY: sy * 0.3, y: this.theme.h + 80, alpha: 0.4, duration: 650, ease: 'Sine.easeIn' },
      ],
      onComplete: () => cut.destroy(),
    });
  }

  /** Predmet, ktorý už bol nájdený pred prekreslením (napr. po zmene veľkosti). */
  restoreFound(it: ThemeItem) {
    if (it.big || !it.patch) return;
    const [p0, q0, p1, q1] = it.patch.rect;
    this.add.image(p0, q0, 'patch:' + it.id).setOrigin(0).setDisplaySize(p1 - p0, q1 - q0).setDepth(10);
  }

  miss(x: number, y: number) {
    const r = Math.max(22, this.theme.w * 0.035);
    const g = this.add.graphics().setDepth(30).setPosition(x, y);
    g.fillStyle(0xf2645a).fillCircle(0, 0, r).lineStyle(r * 0.18, 0xffffff).strokeCircle(0, 0, r);
    g.lineStyle(r * 0.25, 0xffffff).lineBetween(-r * 0.4, -r * 0.4, r * 0.4, r * 0.4).lineBetween(r * 0.4, -r * 0.4, -r * 0.4, r * 0.4);
    g.setScale(0.4);
    this.tweens.add({ targets: g, scale: 1, duration: 150, ease: 'Back.easeOut' });
    this.tweens.add({ targets: g, alpha: 0, delay: 350, duration: 300, onComplete: () => g.destroy() });
    this.cameras.main.shake(250, 0.006);
  }

  hint(it: ThemeItem, seconds: number) {
    this.clearHint();
    const cx = (it.box[0] + it.box[2]) / 2, cy = (it.box[1] + it.box[3]) / 2;
    const r = Math.max(it.box[2] - it.box[0], it.box[3] - it.box[1]) * 0.75 + 20;
    const W = Math.hypot(this.theme.w, this.theme.h) * 2;
    const shade = this.add.graphics();
    shade.lineStyle(W, 0x0a1432, 0.35).strokeCircle(0, 0, r + W / 2);
    const ring = this.add.graphics();
    const dash = 18;
    ring.lineStyle(Math.max(6, this.theme.w * 0.007), GOLD);
    for (let a = 0; a < Math.PI * 2; a += (dash * 2) / r) ring.beginPath().arc(0, 0, r, a, a + dash / r).strokePath();
    const c = this.add.container(cx, cy, [shade, ring]).setDepth(40);
    this.tweens.add({ targets: ring, scale: { from: 1, to: 1.12 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.hintObj = c;
    this.time.delayedCall(seconds * 1000, () => { if (this.hintObj === c) this.clearHint(); });
  }

  clearHint() { this.hintObj?.destroy(); this.hintObj = null; }

  private sparks(x: number, y: number) {
    const n = 10, d = this.theme.w * 0.09;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = this.add.star(x, y, 4, 4, 11, GOLD).setDepth(35).setScale(this.theme.w / 500);
      this.tweens.add({ targets: s, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: 180, duration: 600, ease: 'Cubic.easeOut', onComplete: () => s.destroy() });
    }
  }
}

export class SceneView {
  private game: Phaser.Game | null = null;
  private scene: PictureScene | null = null;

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
  show(theme: Theme, items: ThemeItem[], onTap: (x: number, y: number) => void): Promise<void> {
    this.destroy();
    this.tapCb = onTap;
    return new Promise(resolve => {
      const scene = new PictureScene();
      this.scene = scene;
      this.game = new Phaser.Game({
        type: Phaser.AUTO,
        parent: this.parent,
        transparent: true,
        width: theme.w,
        height: theme.h,
        // Veľkosť plátna určuje CSS (rodič je zmenšený cez transform), Phaser len prepočíta súradnice.
        scale: { mode: Phaser.Scale.NONE },
        banner: false,
        audio: { noAudio: true },
        input: { mouse: { preventDefaultWheel: false } },
        scene: [],
      });
      this.game.scene.add('picture', scene, true, { theme, items, onTap, onReady: () => { this.game?.scale.refresh(); resolve(); } });
    });
  }

  found(it: ThemeItem) { this.scene?.found(it); }
  miss(x: number, y: number) { this.scene?.miss(x, y); }
  hint(it: ThemeItem, s: number) { this.scene?.hint(it, s); }
  clearHint() { this.scene?.clearHint(); }

  destroy() {
    this.game?.destroy(true);
    this.game = null; this.scene = null;
    this.parent.innerHTML = '';
  }
}
