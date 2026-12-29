/** A single same-document Back guard. Internal screens are not URLs and a level cannot
 * be restored from history; the visible Back action remains the sole source of truth.
 * At home the guard disarms, and the next Back can leave the game normally. */
export function gameHistory(back: () => boolean, shouldArm: () => boolean) {
  const marker = 'ultraseekBackGuard';
  const arm = () => {
    if (history.state?.[marker]) return;
    try { history.pushState({ [marker]: true }, ''); } catch { /* Safari may throttle history updates */ }
  };
  window.addEventListener('popstate', () => {
    // Don't install a new guard when a Forward gesture returns to one.
    if (!history.state?.[marker] && back() && shouldArm()) arm();
  });
  return arm;
}

const focusable = (parent: HTMLElement) => [...parent.querySelectorAll<HTMLElement>(
  'button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),iframe,[tabindex]:not([tabindex="-1"])'
)].filter(el => !el.closest('[hidden],[inert]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');

/** Keeps the topmost dialog accessible and restores the initiating control on close. */
export function watchGameFocus(ph: HTMLElement) {
  let active: HTMLElement | null = null;
  const previous = new WeakMap<HTMLElement, HTMLElement>();
  const topModal = (kids: HTMLElement[]) => kids.filter(k =>
    (k.classList.contains('over') && k.classList.contains('on')) || k.classList.contains('polwrap') || k.classList.contains('tut')
  ).sort((a,b) => (Number(getComputedStyle(a).zIndex)||0) - (Number(getComputedStyle(b).zIndex)||0)).at(-1) ?? null;
  const sync = () => {
    const kids = [...ph.children] as HTMLElement[];
    const modal = topModal(kids), screen = kids.find(k => k.classList.contains('scr') && k.classList.contains('on'));
    const top = modal ?? screen;
    const prev = active;
    if (modal !== prev && modal && !modal.contains(document.activeElement)) {
      if (document.activeElement instanceof HTMLElement) previous.set(modal, document.activeElement);
    }
    kids.forEach(k => {
      const off = !!top && k !== top;
      k.inert = off;
      if (off) k.setAttribute('aria-hidden', 'true'); else k.removeAttribute('aria-hidden');
    });
    if (modal !== prev) {
      active = modal;
      if (modal) {
        modal.setAttribute('role','dialog');
        modal.setAttribute('aria-modal','true');
        const restore = prev && previous.get(prev);
        const first = restore && modal.contains(restore) && restore.isConnected ? restore :
          modal.querySelector<HTMLElement>('[data-dialog-focus]') ?? focusable(modal)[0];
        first?.focus({preventScroll:true});
      } else if (prev) {
        const returnTo = previous.get(prev);
        if (returnTo?.isConnected && !returnTo.closest('[inert]') && returnTo.getClientRects().length) returnTo.focus({preventScroll:true});
        else (top ? focusable(top)[0] : focusable(ph)[0])?.focus({preventScroll:true});
      }
    }
  };
  new MutationObserver(sync).observe(ph, { attributes:true, attributeFilter:['class'], subtree:true, childList:true });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !active) return;
    const entries = focusable(active);
    if (!entries.length) { e.preventDefault();return; }
    const first = entries[0], last = entries[entries.length-1];
    if (e.shiftKey && (document.activeElement === first || !active.contains(document.activeElement))) { e.preventDefault();last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !active.contains(document.activeElement))) { e.preventDefault();first.focus(); }
  });
  sync();
}

/** Keyboard-only visual aiming; no items are revealed or clicked automatically. */
export function keyboardScene(scene: HTMLElement, onTap: (x:number,y:number) => void) {
  const cross = document.createElement('span');
  cross.className='keyboard-crosshair';
  cross.setAttribute('aria-hidden','true');
  scene.appendChild(cross);
  let x=0.5,y=0.5;
  const draw=()=>{cross.style.left=100*x+'%';cross.style.top=100*y+'%';};
  draw();
  scene.addEventListener('keydown',e=>{
    if(e.target!==scene) return;
    const step=e.shiftKey?0.008:0.035;
    switch(e.key){
      case 'ArrowLeft': x=Math.max(0.005,x-step);break;
      case 'ArrowRight': x=Math.min(0.995,x+step);break;
      case 'ArrowUp': y=Math.max(0.005,y-step);break;
      case 'ArrowDown': y=Math.min(0.995,y+step);break;
      case 'Enter': case ' ': onTap(x,y);break;
      default:return;
    }
    e.preventDefault();e.stopPropagation();draw();
  });
}
