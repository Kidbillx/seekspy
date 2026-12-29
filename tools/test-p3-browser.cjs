/** Nové menu, profil, slovník, výslovnosť, precvičovanie a rodičovský prehľad: celá cesta hráča na oddelenom profile.
    Použitie: node tools/test-p3-browser.cjs [flow|audio|counts|edge|offline|layout] (bez parametra všetko naraz). */
const H=require('./p3-harness.cjs'),assert=require('node:assert/strict');
const only=process.argv[2],fails=[],LANG=['sk','en','de','es','fr'];
const on={music:0,sfx:0,voice:90};
/** Náhradný prehrávač: zapisuje poradie nahrávok a skončí po 150 ms. window.__bad = jazyky bez nahrávky. */
const fakeAudio=()=>{window.__log=[];window.__bad=[];window.Audio=class extends EventTarget{constructor(u){super();this.u=u;}play(){const l=/audio\/[a-z]+\/([a-z]{2})\//.exec(this.u)?.[1];window.__log.push(['start',l,performance.now()]);this.t=setTimeout(()=>{const bad=window.__bad.includes(l);window.__log.push([bad?'error':'end',l,performance.now()]);this.dispatchEvent(new Event(bad?'error':'ended'));},150);return Promise.resolve();}pause(){clearTimeout(this.t);}};
  Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],cancel(){},speak(){},addEventListener(){}}});};
const text=(p,s)=>p.locator(s).first().innerText().then(x=>x.replace(/\s+/g,' ').trim());
const go=async(p,s,id)=>{await p.waitForTimeout(470);await p.press(s);await p.locator('#'+id+'.on').waitFor();};

const T={
  async flow(){
    const l=H.profile();l.learn.found=H.found(H.DICT);l.learn.asked=0;l.learn.right=0;l.learn.playMs=0;l.wordLang='de';
    const p=await H.open(390,844,{p:l,settings:on,init:fakeAudio});
    assert.match(await text(p,'#dictBtn'),/48 \/ 200/);
    await go(p,'#dictBtn','s-dict');await p.locator('.wo').first().waitFor();
    assert.equal(await p.locator('.wc').count(),20);assert.equal(await p.locator('.lockd').count(),15);
    // reproduktor prehrá slovo, ale neotvorí detail; zamknuté slovo neprezradí názov
    await p.press('.spk');await p.waitForTimeout(80);assert.equal(await p.locator('#s-dict.on').count(),1);assert.deepEqual((await p.evaluate(()=>__log))[0].slice(0,2),['start','de']);
    assert.equal(await p.locator('.lockd [data-w],.lockd img:not(.lk3)').count(),0);
    // poloha zoznamu sa po návrate zachová
    await p.evaluate(()=>{dGrid.scrollTop=300;});await p.locator('.wo').nth(4).evaluate(n=>n.click());await p.locator('#s-word.on').waitFor();
    assert.equal(await p.locator('.wrow').count(),5);await go(p,'#s-word .gsq','s-dict');
    await p.waitForFunction(()=>Math.abs(dGrid.scrollTop-300)<4);
    // téma
    await p.waitForTimeout(470);await p.press('#dTheme');await p.locator('#pick.on').waitFor();assert.equal(await p.locator('#pickList button').count(),10);
    await p.press('#pickList [data-p=halloween]');await p.waitForFunction(()=>dGrid.dataset.theme==='halloween');assert.equal(await p.locator('.lockd').count(),0);
    // precvičovanie: chyba, potom správne odpovede; počíta sa iba prvá odpoveď
    const before=(await p.saved()).progress;
    await go(p,'#dPractice','s-practice');await p.locator('.qo').first().waitFor();
    const n=+(await text(p,'.qn')).split('/')[1];assert.equal(n,20);
    const names=Object.fromEntries(H.themes.halloween.items.map(i=>[i.nazov.de,i.id]));
    for(let i=0;i<n;i++){const id=names[await text(p,'.qword b')];const o=p.locator('.qo');assert.equal(await o.count(),4);
      if(i===0){await p.locator(`.qo:not([data-o="${id}"])`).first().tap();assert.equal(await p.locator('.qo.good').getAttribute('data-o'),id);assert.equal(await p.locator('.qo:not([disabled])').count(),0);}
      else await p.locator(`[data-o="${id}"]`).tap();
      await p.locator('[data-act=next]').tap();}
    await p.locator('.qpanel').waitFor();let s=await p.saved();assert.equal(s.learn.asked,20);assert.equal(s.learn.right,19);assert.equal(Object.keys(s.learn.review).length,1);assert.ok(s.learn.playMs>0);
    assert.deepEqual(s.progress,before,'precvičovanie nesmie dať odmeny');assert.equal(s.learn.found.length,48);
    // profil, prehľad, slová na opakovanie
    await go(p,'#s-practice .gsq','s-dict');await go(p,'#s-dict .gsq','s-home');await go(p,'#meBtn','s-me');assert.match(await text(p,'.gcard'),/48 \/ 200/);
    await go(p,'#pReport','s-parents');assert.match(await text(p,'#rAcc'),/95/);assert.equal(await p.locator('.rrow').count(),10);assert.match(await text(p,'.rrow'),/Halloween 20 \/ 20 100/);
    await go(p,'#rReview','s-review');assert.equal(await p.locator('.vrow').count(),1);
    await go(p,'#vPractice','s-practice');await p.locator('.qword').waitFor();const id=names[await text(p,'.qword b')];await p.locator(`[data-o="${id}"]`).tap();s=await p.saved();assert.deepEqual(s.learn.review,{});assert.equal(s.learn.right,20);
    // znovunačítanie nič nestratí
    await p.reload();await p.locator('#s-home.on').waitFor();assert.deepEqual((await p.saved()).learn.found,s.learn.found);
    // úprava profilu: zrušenie nič nezmení, uloženie áno; návrat z izby do profilu
    await go(p,'#meBtn','s-me');await go(p,'#pEdit','s-profile');await p.locator('#nick').fill('Iný');await go(p,'#s-profile .back','s-me');assert.equal((await p.saved()).nick,'kid');
    await go(p,'#pPets','s-room');await go(p,'#s-room .back','s-me');
    assert.deepEqual(p.errors,[]);await p.context().close();
  },
  async audio(){
    const p=await H.open(390,844,{settings:on,init:fakeAudio});await H.goTo(p,'s-word');await p.waitForTimeout(500);await p.evaluate(()=>{__log=[];});
    await p.press('#wAll');await p.waitForFunction(()=>__log.length===10);
    const log=await p.evaluate(()=>__log);assert.deepEqual(log.filter(x=>x[0]==='start').map(x=>x[1]),LANG);
    for(let i=2;i<10;i+=2)assert.ok(log[i][2]>=log[i-1][2],'ďalší jazyk až po konci predošlého');
    await p.waitForFunction(()=>wAll.dataset.on==='false');assert.equal(await p.locator('.wrow.playing').count(),0);
    // zastavenie
    await p.evaluate(()=>{__log=[];});await p.press('#wAll');await p.waitForFunction(()=>__log.length===1);await p.waitForTimeout(20);await p.evaluate(()=>wAll.click());await p.waitForTimeout(700);
    assert.equal(await p.evaluate(()=>__log.length),1);assert.equal(await p.locator('.playing').count(),0);
    // jedno slovo prerušením druhého: hrá iba jedno
    await p.evaluate(()=>{const r=wRows.children;r[0].click();r[3].click();});assert.equal(await p.locator('.wrow.playing').count(),1);await p.waitForTimeout(400);
    // chýbajúca nahrávka: hlásenie a poradie pokračuje
    await p.evaluate(()=>{__log=[];__bad=['de'];wAll.click();});await p.locator('#wMsg:visible').waitFor();await p.waitForFunction(()=>__log.some(x=>x[0]==='end'&&x[1]==='fr'));
    // odchod z obrazovky zastaví zvuk
    await p.evaluate(()=>{__log=[];__bad=[];wAll.click();});await go(p,'#s-word .gsq','s-dict');const k=await p.evaluate(()=>__log.length);await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>__log.length),k);
    // vypnutý hlas ponúkne zapnutie
    const m=await H.open(390,844,{settings:{...on,voice:0},init:fakeAudio});await H.goTo(m,'s-word');await m.locator('#s-word [data-mute]').waitFor();await m.locator('#s-word [data-unmute]').tap();await m.locator('#s-word [data-mute]').waitFor({state:'hidden'});await m.press('.wrow');await m.waitForFunction(()=>__log.some(x=>x[0]==='start'));
    assert.deepEqual([...p.errors,...m.errors],[]);await p.context().close();await m.context().close();
  },
  async counts(){
    await Promise.all([[{},0,'0 %'],[{vianoce:1},1,'1 %'],[H.REF,48,'24 %'],[H.ALL,200,'100 %']].map(async([c,n,pc])=>{
      const pr=H.profile();pr.learn.found=H.found(c);pr.learn.asked=pr.learn.right=0;pr.learn.playMs=0;const p=await H.open(390,844,{p:pr});
      assert.match(await text(p,'#dictBtn'),new RegExp(`${n} / 200`));await H.goTo(p,'s-parents');assert.equal(await text(p,'#rPct'),pc);assert.equal(await text(p,'#rFound'),`${n} / 200`);assert.equal(await text(p,'#rAccN'),'—');
      await p.goto(H.base()+'/hra/');await p.locator('#s-home.on').waitFor();await H.goTo(p,'s-practice');
      await p.locator(n<2?'.qpanel':'.qo').first().waitFor();assert.deepEqual(p.errors,[]);await p.context().close();}));
  },
  async edge(){
    // profil z predošlej verzie: nič sa nestratí, dátum začiatku merania sa ukáže
    const old=H.profile();delete old.learn;old.progress.coins=77;
    let p=await H.open(390,844,{p:old});await p.waitForTimeout(300);await H.goTo(p,'s-parents');assert.equal(await text(p,'#rFound'),'0 / 200');assert.ok(await p.locator('#rList .note3').count());assert.match(await text(p,'#rAccN'),/—/);
    await p.evaluate(()=>dispatchEvent(new Event('pagehide')));let s=await p.saved();assert.equal(s.progress.coins,77);assert.deepEqual(s.progress.stars,old.progress.stars);assert.equal(s.learn.migrated,true);
    // dvojklik neotvorí ďalšiu obrazovku
    await p.goto(H.base()+'/hra/');await p.locator('#s-home.on').waitFor();const b=await p.locator('#meBtn').boundingBox();await p.mouse.dblclick(b.x+b.width/2,b.y+b.height/2);await p.waitForTimeout(300);assert.equal(await p.locator('.scr.on').count(),1);assert.equal(await p.locator('#s-me.on').count(),1);
    await p.context().close();
    // skutočná hra: prvé nájdenie sa uloží hneď, druhé už nepribudne
    // skutočná hra: prvé nájdenie sa uloží hneď a slovník ho ukáže; opakované nájdenie nepribudne
    const pr=H.profile();pr.learn.found=[];p=await H.open(390,844,{p:pr});await go(p,'#playBtn','s-themes');await go(p,'[data-t=vianoce]','s-levels');await p.waitForTimeout(470);await p.press('#lvPlay');
    await p.waitForFunction(()=>!!document.querySelector('#game canvas')&&!document.querySelector('.scr.on,.over.on,.tut')&&!document.getElementById('ph').classList.contains('introing')&&!document.getElementById('ph').classList.contains('paused'));
    const id=await p.locator('#pills [data-id]:not(.done)').first().getAttribute('data-id'),sc=H.themes.vianoce.scene,it=sc.items.find(v=>v.id===id),c=await p.locator('#game canvas').boundingBox();
    const hit=()=>p.touchscreen.tap(c.x+(it.box[0]+it.box[2])/2/sc.w*c.width,c.y+(it.box[1]+it.box[3])/2/sc.h*c.height);
    await hit();await p.waitForFunction(i=>JSON.parse(localStorage.getItem('ultraseek:profile')).learn.found.includes(i),id);await p.waitForTimeout(1500);await hit();await p.waitForTimeout(300);
    await p.reload();await p.locator('#s-home.on').waitFor();s=await p.saved();assert.deepEqual(s.learn.found,[id]);assert.ok(s.learn.playMs>500);assert.match(await text(p,'#dictBtn'),/1 \/ 200/);assert.deepEqual(p.errors,[]);await p.context().close();
  },
  async offline(){
    const p=await H.open(390,844,{sw:'allow'});await p.waitForFunction(()=>/uložený/.test(homeOffline.textContent),null,{timeout:40000});await p.context().setOffline(true);
    for(const id of ['s-me','s-parents','s-dict']){await p.reload();await p.locator('#s-home.on').waitFor();await H.goTo(p,id);
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('.scr.on img')].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.src)),[],id+' bez internetu');}
    assert.equal(await p.locator('#dRetry').count(),1,'neuložená téma ponúkne opakovanie');assert.deepEqual(p.errors,[]);await p.context().close();
  },
  async layout(){
    const sizes=[[390,844],[844,390],[360,800],[800,360],[768,1024],[1024,768],[1366,768],[1920,1080],[320,568],[568,320],[820,1180],[1180,820]],ids=['s-home','s-me','s-dict','s-word','s-parents','s-review','s-practice'],bad=[];
    // Jedna otvorená obrazovka prejde všetkými rozmermi: overí aj otočenie a zmenu okna počas používania.
    const q=LANG.flatMap(l=>ids.map(id=>[l,id]));
    const one=async([l,id])=>{const pr=H.profile({uiLang:l,wordLang:l});pr.learn.review={'vianoce-darcek':1,'vianoce-sane':2};const p=await H.open(390,844,{p:pr});await H.goTo(p,id);
      for(const [w,h] of sizes){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(160);
        bad.push(...(await p.evaluate(()=>{const out=[],scr=document.querySelector('.scr.on'),R=document.querySelector('.phone').getBoundingClientRect();
          if(scr.scrollHeight>scr.clientHeight+2)out.push('obsah sa nezmestí o '+(scr.scrollHeight-scr.clientHeight));
          for(const b of scr.querySelectorAll('button')){const r=b.getBoundingClientRect();if(!r.width||b.closest('.offline-bar,#homeOffline'))continue;const n=b.id||b.className||b.dataset.o;
            if(r.width<43.5||r.height<43.5)out.push(`${n} ${r.width.toFixed(1)}×${r.height.toFixed(1)}`);
            if(r.left<R.left-1||r.right>R.right+1)out.push(n+' mimo šírky');if(!b.closest('.dgrid,.vlist')&&(r.top<R.top-1||r.bottom>R.bottom+1))out.push(n+' mimo výšky');}
          for(const e of scr.querySelectorAll('h3,h4,.gbtn>span,.tile>span,.cardw>b,.stat small,.stat b,.wrow b,.wo b,.sel b,.rrow b,.say2,.qword b,.qmsg')){if(!e.clientWidth)continue;if(e.scrollWidth>e.clientWidth+2)out.push('orezaný text: '+e.textContent);if(e.matches('.wrow b')&&e.scrollHeight>e.clientHeight+6)out.push('vysoké slovo: '+e.textContent);const f=parseFloat(getComputedStyle(e).fontSize)*(R.width/document.querySelector('.phone').offsetWidth);if(f<9)out.push(`drobné písmo ${f.toFixed(1)}: ${e.textContent}`);}
          return[...new Set(out)];})).map(x=>`${w}×${h} ${l} ${id}: ${x}`));}
      bad.push(...p.errors.map(e=>`${l} ${id}: ${e}`));await p.context().close();};
    await Promise.all(Array.from({length:5},async()=>{while(q.length)await one(q.shift());}));
    if(bad.length)throw new Error(bad.length+' nálezov:\n'+bad.join('\n'));
  },
};
(async()=>{await H.start();try{await Promise.all(Object.entries(T).filter(([k])=>!only||only===k).map(async([k,f])=>{try{await f();console.log('OK '+k);}catch(e){fails.push(k);console.error('CHYBA '+k+'\n'+(e.stack||e).toString().slice(0,40000));}}));}finally{await H.stop();}
  if(fails.length)process.exitCode=1;})();
