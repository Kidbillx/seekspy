/* Included verbatim in the immutable HTML. Keep the CSP hash in web/.htaccess in sync.
 * Defer artwork/module requests until a pack-aware worker takes control or
 * the shared four-second online fallback deadline is reached. */
(async function(){
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const deadline=(p,ms)=>Promise.race([p,wait(ms).then(()=>null)]);
  const sw=navigator.serviceWorker;
  const root=new URL('./',location.href);
  const capabilities=()=>new Promise(resolve=>{
    if(!sw?.controller){resolve(false);return;}
    const ch=new MessageChannel();
    const done=ok=>{clearTimeout(timer);ch.port1.close();resolve(ok);};
    const timer=setTimeout(()=>done(false),350);
    ch.port1.onmessage=e=>done(e.data?.packs===true);
    try{sw.controller.postMessage({type:'capabilities'},[ch.port2]);}catch{done(false);}
  });
  const control=async()=>{
    if(await capabilities())return true;
    return new Promise(resolve=>{
      const finish=()=>{clearTimeout(timer);sw.removeEventListener('controllerchange',changed);resolve(false);};
      const changed=async()=>{if(await capabilities()){clearTimeout(timer);sw.removeEventListener('controllerchange',changed);resolve(true);}};
      const timer=setTimeout(finish,2600);
      sw.addEventListener('controllerchange',changed);void changed();
    });
  };
  const prepareWorker=async()=>{
    if(!sw)return false;
    // The browser's own worker-script request is outside the worker fetch handler.
    // Retry registration explicitly; a failed registration must not launch a burst.
    for(const pause of [0,1500,3000,5000]){
      if(pause)await wait(pause);
      if(await capabilities())return true;
      try{
        const reg=await deadline(sw.register(new URL('sw.js',root),{scope:root.pathname}),4500);
        if(reg&&await control())return true;
      }catch(e){if(e?.name==='SecurityError'||e?.name==='NotSupportedError')break;}
    }
    return false;
  };
  // One startup budget covers all registration attempts and controller waits.
  // Registration itself cannot be cancelled; let retries finish in the background.
  // The app consumes this promise instead of repeating the same startup wait.
  const worker=prepareWorker().catch(()=>false);
  window.__ultraseekBootWorker=worker;
  await deadline(worker,4000);
  // Fonts/style/PWA links wait for the worker, or for the shared online fallback
  // deadline; the fast retry usually takes control before these requests start.
  const links=Array.from(document.querySelectorAll('link[data-boot-href]'));
  const loadStyle=async link=>{
    const url=link.dataset.bootHref;
    for(const pause of [0,1500,3000]){
      if(pause)await wait(pause);
      const ok=await new Promise(resolve=>{
        const finish=ok=>{clearTimeout(timer);link.onload=null;link.onerror=null;resolve(ok);};
        const timer=setTimeout(()=>finish(false),12000);
        link.onload=()=>finish(true);link.onerror=()=>finish(false);
        link.href=url;
      });
      if(ok)return true;
      link.removeAttribute('href');
    }
    return false;
  };
  const styles=links.filter(link=>link.rel==='stylesheet').map(loadStyle);
  for(const link of links.filter(link=>link.rel!=='stylesheet'))link.href=link.dataset.bootHref;
  // Existing HTML images were not requested by the parser, including hidden overlays.
  for(const image of document.querySelectorAll('img[data-boot-src]')){
    image.src=image.dataset.bootSrc;
    delete image.dataset.bootSrc;
  }
  const main=document.querySelector('script[data-boot-src]');
  const source=main?.dataset.bootSrc;
  const fit=document.getElementById('fit'), loading=document.getElementById('boot-loading');

  // No string-generated code: only the fixed same-origin Vite entry from this HTML.
  // Import failure is surfaced with an explicit, localized reload, not a blank screen.
  try{
    if(!source||!(await Promise.all(styles)).every(Boolean))throw Error('Missing game assets');
    if(fit)fit.style.removeProperty('visibility');
    if(loading)loading.remove();
    await import(new URL(source,root).href);
  }catch{
    if(loading)loading.remove();
    if(fit){fit.inert=true;fit.style.visibility='hidden';}
    const lang=(()=>{try{return JSON.parse(localStorage.getItem('ultraseek:profile')||'null')?.uiLang||localStorage.getItem('ultraseek-web-lang');}catch{return null;}})()||(navigator.language||'en').slice(0,2);
    const texts={sk:['Hru sa nepodarilo načítať.','Skúsiť znova'],en:['Could not load the game.','Try again'],de:['Das Spiel konnte nicht geladen werden.','Erneut versuchen'],es:['No se pudo cargar el juego.','Reintentar'],fr:['Impossible de charger le jeu.','Réessayer']};
    const [label,retry]=texts[lang]||texts.en;
    const box=document.createElement('div');box.className='load-error';box.setAttribute('role','alert');box.textContent=label;
    const button=document.createElement('button');button.textContent=retry;button.onclick=()=>location.reload();
    box.append(document.createElement('br'),button);document.body.appendChild(box);
  }
})();
