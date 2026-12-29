import { resource } from '../release';
/**
 * Veľká výzva: školská tabuľa so samostatnými výrezmi vecí (DOM, bez Phaseru).
 * Tabuľa má 1 až 3 strany, medzi stranami sa posúva ťahom, šípkami alebo klávesnicou.
 * Súradnice sú v logických pixeloch strany 684 × 1040, o veľkosť sa stará CSS scale.
 */
import type { ThemeItem } from '../content';
import { pageSkins } from '../logic/board';

export const PAGE_W = 684, PAGE_H = 1040;
const BIG = 150;

export interface BoardCallbacks {
  /** Ťuknutie: id predmetu pod prstom (alebo null) a poloha na tabuli. */
  onTap(id: string | null, x: number, y: number): void;
  /** Hráč sám prepol stranu (ťahom, šípkou alebo klávesom). */
  onPage(page: number): void;
}

export function gridFor(n: number, w: number, h: number) {
  let best = { cols: 1, rows: n, score: 1e9 };
  for (let cols = 1; cols <= 5; cols++) {
    const rows = Math.ceil(n / cols), r = (w / cols) / (h / rows), score = Math.abs(Math.log(r / 0.95));
    if (score < best.score) best = { cols, rows, score };
  }
  return best;
}

export class BoardView {
  private pages = 1;
  private page = 0;
  private cb: BoardCallbacks | null = null;
  private down: { x: number; y: number; id: string | null; dragging: boolean; base: number } | null = null;
  private hintEl: HTMLElement | null = null;
  private hintT = 0;
  private onKey = (e: KeyboardEvent) => {
    if (e.defaultPrevented || !this.cb || this.pages < 2) return;
    if (e.key === 'ArrowLeft') this.user(this.page - 1); else if (e.key === 'ArrowRight') this.user(this.page + 1);
  };

  constructor(private board: HTMLElement, private scene: HTMLElement) {
    board.addEventListener('pointerdown', e => {
      if (e.button > 0 || !this.cb) return;
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-id]');
      this.down = { x: e.clientX, y: e.clientY, id: el?.dataset.id ?? null, dragging: false, base: this.page };
      try { board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    board.addEventListener('pointermove', e => {
      const d = this.down; if (!d || this.pages < 2) return;
      const dx = e.clientX - d.x;
      if (!d.dragging && Math.abs(dx) > 10) { d.dragging = true; board.style.transition = 'none'; }
      if (d.dragging) this.paint(this.page * PAGE_W - dx / this.unit());
    });
    const end = (e: PointerEvent, cancel: boolean) => {
      const d = this.down; this.down = null; if (!d || !this.cb) return;
      board.style.transition = '';
      if (d.dragging) {
        const dx = (e.clientX - d.x) / this.unit();
        let p = this.page;
        if (!cancel && dx < -PAGE_W * 0.18) p++; else if (!cancel && dx > PAGE_W * 0.18) p--;
        this.paint(this.page * PAGE_W);
        this.user(p);
        return;
      }
      if (cancel) return;
      const r = board.getBoundingClientRect(), u = this.unit();
      this.cb.onTap(d.id, (e.clientX - r.left) / u, (e.clientY - r.top) / u);
    };
    board.addEventListener('pointerup', e => end(e, false));
    board.addEventListener('pointercancel', e => end(e, true));
    for (const [id, dir] of [['#bL', -1], ['#bR', 1]] as const) {
      const b = scene.querySelector<HTMLElement>(id)!;
      let at: { x: number; y: number } | null = null; // skutočné miesto dotyku; súradnice kliknutia už bývajú posunuté na šípku
      b.addEventListener('pointerdown', e => { at = { x: e.clientX, y: e.clientY }; });
      b.addEventListener('pointercancel', () => { at = null; });
      b.onclick = e => { const p = e.detail > 0 ? at : null; at = null; this.arrow(b, p, dir); };
    }
    document.addEventListener('keydown', this.onKey);
  }

  /**
   * Prehliadač na dotykovom displeji priradí ťuk najbližšiemu tlačidlu, aj keď prst mieril na predmet vedľa šípky.
   * Ťuk mimo šípky preto patrí predmetu pod prstom. Klávesnica (detail 0) vždy listuje.
   */
  private arrow(btn: HTMLElement, at: { x: number; y: number } | null, dir: -1 | 1) {
    const b = btn.getBoundingClientRect();
    const outside = !!at && (at.x < b.left || at.x > b.right || at.y < b.top || at.y > b.bottom);
    const item = at && outside ? document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>('#board [data-id]') : null;
    if (!at || !item) { this.user(this.page + dir); return; }
    const r = this.board.getBoundingClientRect(), u = this.unit();
    this.cb?.onTap(item.dataset.id!, (at.x - r.left) / u, (at.y - r.top) / u);
  }

  /** Logické pixely → obrazovka (mierka scény × mierka telefónu). */
  private unit() { return (this.board.getBoundingClientRect().width / (this.pages * PAGE_W)) || 1; }
  private k() { return (this.scene.clientWidth || PAGE_W) / PAGE_W; }

  /** Prepočíta mierku po zmene veľkosti scény. */
  fit() {
    this.board.style.transition = 'none';
    this.paint(this.page * PAGE_W);
    void this.board.offsetWidth;
    this.board.style.transition = '';
  }

  private paint(x: number) { this.board.style.transform = `scale(${this.k()}) translateX(${-x}px)`; }

  private user(p: number) {
    p = Math.max(0, Math.min(this.pages - 1, p));
    if (p === this.page) return;
    this.goto(p);
    this.cb?.onPage(p);
  }

  goto(p: number) {
    this.page = Math.max(0, Math.min(this.pages - 1, p));
    this.paint(this.page * PAGE_W);
    this.paintNav();
  }

  private paintNav() {
    const l = this.scene.querySelector<HTMLButtonElement>('#bL')!, r = this.scene.querySelector<HTMLButtonElement>('#bR')!;
    l.disabled = this.page <= 0; r.disabled = this.page >= this.pages - 1;
    const hide = this.pages < 2;
    l.style.visibility = r.style.visibility = hide ? 'hidden' : 'visible';
    this.scene.querySelector<HTMLElement>('#bdots')!.innerHTML = hide ? '' : Array.from({ length: this.pages }, (_, i) => `<i${i === this.page ? ' class="on"' : ''}></i>`).join('');
  }

  /** Rozloží veci po stranách a ukáže tabuľu. */
  show(items: ThemeItem[], pageOf: Record<string, number>, pages: number, startPage: number, bigOnBoard: ReadonlySet<string>, cb: BoardCallbacks, rng: () => number = Math.random): Promise<void> {
    this.cb = cb; this.pages = pages; this.page = startPage;
    const b = this.board;
    b.innerHTML = ''; b.style.width = pages * PAGE_W + 'px'; b.style.height = PAGE_H + 'px'; b.style.transformOrigin = '0 0';
    const skins = pageSkins(pages);
    const urls = skins.map(s => resource(`img/board/tab-${s}.webp`));
    for (let p = 0; p < pages; p++) {
      const pg = document.createElement('div');
      pg.className = 'pg'; pg.style.left = p * PAGE_W + 'px'; pg.style.width = PAGE_W + 'px';
      pg.style.backgroundImage = `url(${urls[p]})`;
      const mine = items.filter(i => pageOf[i.id] === p);
      const bigs = mine.filter(i => bigOnBoard.has(i.id));
      const regs = mine.filter(i => !bigs.includes(i));
      const edge = p === 0 && pages === 3 ? 'left' : 'right';
      let ax = 34, aw = PAGE_W - 68;
      if (bigs.length) { if (edge === 'left') { ax += BIG + 22; } aw -= BIG + 22; }
      bigs.forEach((it, i) => {
        const el = document.createElement('div');
        el.className = 'bb'; el.dataset.id = it.id;
        const s = `left:${edge === 'left' ? 22 : PAGE_W - BIG - 22}px;top:${150 + i * ((PAGE_H - 420) / 2)}px;width:${BIG}px;height:${BIG}px`;
        el.style.cssText = s; el.innerHTML = `<img src="${it.cut.src}" alt="" draggable="false">`;
        pg.appendChild(el);
      });
      const ay = 80, ah = PAGE_H - 80 - 120;
      const g = gridFor(regs.length, aw, ah);
      const cw = aw / g.cols, ch = ah / g.rows;
      regs.forEach((it, i) => {
        const row = Math.floor(i / g.cols), inRow = row === g.rows - 1 ? regs.length - row * g.cols : g.cols;
        const col = i % g.cols, x0 = ax + (g.cols - inRow) * cw / 2;
        const [r0, r1, r2, r3] = it.cut.rect, iw = r2 - r0, ih = r3 - r1;
        const f = Math.min(cw * 0.82 / iw, ch * 0.82 / ih), w = iw * f, h = ih * f;
        const cx = x0 + col * cw + cw / 2 + (rng() - 0.5) * (cw - w) * 0.5, cy = ay + row * ch + ch / 2 + (rng() - 0.5) * (ch - h) * 0.5;
        const el = document.createElement('img');
        el.className = 'bi'; el.dataset.id = it.id; el.src = it.cut.src; el.alt = ''; el.draggable = false;
        el.style.cssText = `left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${((rng() - 0.5) * 14).toFixed(1)}deg)`;
        pg.appendChild(el);
      });
      b.appendChild(pg);
    }
    this.goto(startPage); this.fit();
    return Promise.all([...b.querySelectorAll('img')].map(im => im.decode())).then(() => undefined);
  }

  /** Keyboard pointer uses the same item coordinates and callback as a touch. */
  keyboardTap(nx: number, ny: number) {
    if (!this.cb) return;
    const x = (this.page + nx) * PAGE_W, y = ny * PAGE_H;
    const r = this.board.getBoundingClientRect(), u = this.unit();
    const hit = document.elementsFromPoint(r.left+x*u,r.top+y*u)
      .map(e=>e.closest<HTMLElement>('[data-id]'))
      .find(e=>e && this.board.children[this.page]?.contains(e));
    this.cb.onTap(hit?.dataset.id ?? null,x,y);
  }

  private el(id: string) { return this.board.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`); }

  /** Nájdená vec: zmizne a ostane po nej kriedová fajka. */
  found(it: ThemeItem) {
    const el = this.el(it.id); if (!el) return;
    el.classList.remove('hint'); el.classList.add('gone');
    const mark = document.createElement('span');
    mark.className = 'bok'; mark.textContent = '✓';
    const x = el.offsetLeft + el.offsetWidth / 2 - 15, y = el.offsetTop + el.offsetHeight / 2 - 18;
    mark.style.cssText = `left:${x}px;top:${y}px`;
    el.parentElement!.appendChild(mark);
  }

  miss(x: number, y: number) {
    const pg = this.board.children[this.page] as HTMLElement | undefined; if (!pg) return;
    const m = document.createElement('span');
    m.className = 'bok miss'; m.textContent = '✗';
    m.style.cssText = `left:${x - this.page * PAGE_W - 15}px;top:${y - 20}px`;
    pg.appendChild(m); setTimeout(() => m.remove(), 700);
    this.scene.classList.remove('shake'); void this.scene.offsetWidth; this.scene.classList.add('shake');
  }

  hint(it: ThemeItem, seconds: number) {
    this.clearHint();
    const el = this.el(it.id); if (!el) return;
    el.classList.add('hint'); this.hintEl = el;
    this.hintT = window.setTimeout(() => this.clearHint(), seconds * 1000);
  }

  clearHint() { clearTimeout(this.hintT); this.hintEl?.classList.remove('hint'); this.hintEl = null; }

  destroy() {
    this.clearHint(); this.cb = null; this.down = null;
    this.board.innerHTML = ''; this.board.style.transform = '';
    this.scene.querySelector<HTMLElement>('#bdots')!.innerHTML = '';
  }
}
