'use strict';
// Animate only the studio lettering and graphic bars. The two photo
// layouts remain static, and the text always shows an actual reading.
// A new game tick can replace the DOM during a wipe. Retain the absolute
// start for the same public call so a refresh never restarts the effect.
let reduced;
function motionAllowed(v){
 if(!v?.motion||document.hidden)return false;
 reduced??=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 return !reduced?.matches;
}
function air(open,prior,v,cut,auto){
 if(!open?.dataset.call||!motionAllowed(v))return;
 const wall=open.querySelector('.plaza26');
 const stamp=wall?.dataset.face;
 if(!stamp)return;
 const pick=open.wallItem?.r?.win;
 const id=JSON.stringify([open.dataset.call,pick?.i,pick?.party,pick?.name,stamp,!!cut?.retract]);
 const now=performance.now(),old=prior?.callEffect;
 const phase=old?.id===id?old:{
  id,at:now,kind:cut?.retract?'out':stamp==='votes'?'pair':'winner',
  long:!!(auto||cut)
 };
 open.callEffect=phase;
 const elapsed=Math.max(0,now-phase.at);
 const limit=phase.kind==='out'?740:phase.long?1700:485;
 if(elapsed>=limit)return;
 const art=wall.querySelector('.plaza-board26');
 if(!art)return;
 art.style.setProperty('--cut-at26',-Math.round(elapsed)+'ms');
 art.style.setProperty('--cut-speed26',phase.long?'1':'.28');
 art.dataset.phase=phase.kind;
 if(phase.kind==='pair'&&elapsed<=(phase.long?1060:297)){
  // A silver printing of the identical mast sits over the coloured
  // printing. The clip edge changes the letters and the ground together,
  // even with a condensed 20-character state or a wide seat number.
  const mast=art.querySelector('.plaza-mast26'),foil=mast.cloneNode(true);
  foil.setAttribute('aria-hidden','true');foil.classList.add('plaza-foil26');
  // Reserve layout but never duplicate a reading or an SVG on this layer.
  const filler=foil.lastElementChild;
  filler.replaceChildren();filler.className='plaza-spacer26';
  foil.addEventListener('animationend',e=>{if(e.target===foil)foil.remove()});
  mast.after(foil);
 }
}
function measure(v,before,left,tick){
 if(!tick||!before||!v?.newLook||!motionAllowed(v)||v.frame.t<=before.frame.t||
  before.frame.year!==v.frame.year||v.state!==before.state||v.race?.id!==before.race?.id||
  v.county!==before.county||v.volume||v.overview||v.reading||before.reading)return;
 const prev=before.shown,now=v.shown;
 if(!prev||!now||!prev.total||!now.total||prev.unknownPct||now.unknownPct)return;
 const start=prev.done?1:prev.counted,end=now.done?1:now.counted;
 if(start===end||!Number.isFinite(start)||!Number.isFinite(end)||Math.abs(start-end)>.22)return;
 // Move the ruler to the observed progress. The numerals snap directly
 // to the new percentage instead of fabricating intermediate counts.
 const bar=left.querySelector('.progress26 .fill26');
 if(!bar)return;
 bar.animate([{width:Math.min(1,Math.max(0,start))*100+'%'},{width:bar.style.width}],{duration:230,easing:'cubic-bezier(.2,.63,.38,1)'});
}
module.exports={air,measure,motionAllowed};
