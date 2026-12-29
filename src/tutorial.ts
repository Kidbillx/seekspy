/** Návod „Ako hrať?“: maznáčik v bublinách ukáže po sebe 5 častí levelu, zvyšok obrazovky je stmavený. */
export interface TutStep { el: HTMLElement; text: string }
export interface TutLabels { next: string; go: string; skip: string }

const PAD = 6;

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
      txt.textContent = s.text;
      nx.textContent = i === steps.length - 1 ? tx.go : tx.next;
      dots.forEach((d, n) => d.classList.toggle('on', n === i));
      // Bublina sa dá na opačnú polovicu obrazovky, aby nezakrývala ukazovaný prvok.
      const H = ph.offsetHeight, ch = coach.offsetHeight;
      coach.style.top = (y + h / 2 > H / 2 ? Math.max(56, y - ch - 14) : Math.min(H - ch - 16, y + h + 14)) + 'px';
    };
    let finished = false;
    const done = (all: boolean) => {
      if (finished) return; finished = true;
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
