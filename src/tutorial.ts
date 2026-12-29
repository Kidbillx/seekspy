/** Návod „Ako hrať?“: maznáčik v bublinách ukáže po sebe 5 častí levelu, zvyšok obrazovky je stmavený. */
export interface TutStep { el: HTMLElement; text: () => string }
export interface TutLabels { next: string; go: string; skip: string }

const PAD = 6;
/** Najmenšia šírka bubliny vedľa ukazovaného prvku. */
const SIDE = 185;

/** Vráti true, keď hráč prešiel všetky kroky, false keď návod preskočil. */
export function runTutorial(ph: HTMLElement, petHtml: string, steps: TutStep[], tx: TutLabels, signal?: AbortSignal): Promise<boolean> {
  return new Promise(resolve => {
    if (signal?.aborted) return resolve(false);
    const o = document.createElement('div');
    o.className = 'tut';
    o.innerHTML = `<div class="dim"></div><div class="spot"></div><button class="skip"></button>`
      + `<div class="coach"><div class="tp">${petHtml}</div><div class="bub"><span class="txt"></span>`
      + `<div class="row"><span class="dots">${steps.map(() => '<i></i>').join('')}</span><button class="btn pill nx"></button></div></div></div>`;
    ph.appendChild(o);
    const q = <T extends HTMLElement>(s: string) => o.querySelector<T>(s)!;
    const spot = q('.spot'), dim = q('.dim'), coach = q('.coach'), txt = q('.txt'), nx = q('.nx'), dots = o.querySelectorAll<HTMLElement>('.dots i');
    q('.skip').textContent = tx.skip;
    let i = 0;

    const show = () => {
      const s = steps[i];
      const k = ph.getBoundingClientRect().width / ph.offsetWidth || 1;
      const pr = ph.getBoundingClientRect(), r = s.el.getBoundingClientRect();
      const x = (r.left - pr.left) / k - PAD, y = (r.top - pr.top) / k - PAD, w = r.width / k + PAD * 2, h = r.height / k + PAD * 2;
      for (const e of [spot, dim]) { e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = h + 'px'; }
      txt.textContent = s.text();
      nx.textContent = i === steps.length - 1 ? tx.go : tx.next;
      dots.forEach((d, n) => d.classList.toggle('on', n === i));
      const H = ph.offsetHeight, W = ph.offsetWidth;
      // Naležato a na počítači stojí bublina vedľa ukazovaného prvku, na výšku nad ním alebo pod ním.
      const left = x - 14, right = W - (x + w) - 14, beside = W > H && Math.max(left, right) >= SIDE + 12;
      const onLeft = left >= right, cw = Math.min(420, (onLeft ? left : right) - 12);
      coach.style.left = beside ? (onLeft ? left - cw : x + w + 14) + 'px' : '';
      coach.style.right = beside ? 'auto' : '';
      coach.style.width = beside ? cw + 'px' : '';
      coach.classList.toggle('slim', beside && cw < 330);
      const ch = coach.offsetHeight;
      const skip = q('.skip'), under = coach.offsetLeft + cw > skip.offsetLeft - 8; // vpravo hore je Preskočiť
      if (beside) { coach.style.top = Math.max(under ? skip.offsetTop + skip.offsetHeight + 10 : 12, Math.min(H - ch - 16, y + h / 2 - ch / 2)) + 'px'; return; }
      coach.style.top = (y + h / 2 > H / 2 ? Math.max(56, y - ch - 14) : Math.min(H - ch - 16, y + h + 14)) + 'px';
    };
    // Po otočení displeja alebo zmene okna sa zvýraznenie aj bublina presunú na nové miesto prvku.
    let raf = 0;
    const relayout = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { show(); show(); }); };
    const sizes = new ResizeObserver(relayout);
    sizes.observe(ph); steps.forEach(s => sizes.observe(s.el));
    addEventListener('resize', relayout);
    let finished = false;
    const done = (all: boolean) => {
      if (finished) return; finished = true;
      cancelAnimationFrame(raf); sizes.disconnect(); removeEventListener('resize', relayout);
      signal?.removeEventListener('abort', abort); document.removeEventListener('keydown', onKey);
      o.remove(); resolve(all);
    };
    const abort = () => done(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') done(false); };
    nx.onclick = () => { if (++i >= steps.length) done(true); else show(); };
    q('.skip').onclick = () => done(false);
    signal?.addEventListener('abort', abort, { once: true });
    document.addEventListener('keydown', onKey);
    show();
    show(); // druhý raz po vykreslení, keď už je známa výška bubliny
  });
}
