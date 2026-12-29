/** Päť screenshotov v rozmeroch panelov predlohy. Použitie: node tools/p3-reference-shots.cjs <priečinok> [hustota] */
const H=require('./p3-harness.cjs'),path=require('node:path'),fs=require('node:fs');
(async()=>{const out=process.argv[2]||'shots',dpr=+(process.argv[3]||1);fs.mkdirSync(out,{recursive:true});await H.start();try{
  await Promise.all([['s-home',620,1254],['s-me',620,1254],['s-dict',506,1024],['s-word',506,1024],['s-parents',506,1024]].map(async([id,w,h])=>{
    const pr=H.profile();if(id==='s-dict')pr.learn.found=H.found(H.DICT);
    const p=await H.open(w,h,{p:pr,dpr,settings:{music:0,sfx:0,voice:90}});await H.goTo(p,id);
    if(id==='s-word')await p.evaluate(()=>document.querySelector('#wRows [data-l=en]').classList.add('playing')); // stav prehrávania z predlohy
    await p.addStyleTag({content:'*{animation-play-state:paused!important}'});await p.screenshot({path:path.join(out,id+'.png')});if(p.errors.length)console.log(id,p.errors);await p.context().close();
  }));
}finally{await H.stop();}})().catch(e=>{console.error(e);process.exitCode=1;});
