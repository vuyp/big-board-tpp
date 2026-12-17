'use strict';
const {button,div,el,span,icon}=require('./ui');
const {flag}=require('./look');
const {visible,stateId,national}=require('./sim-feed');
const theme=[
':host{all:initial;position:fixed;z-index:14;box-sizing:border-box;user-select:none;display:block;border-radius:3px;overflow:hidden;box-shadow:0 1px 3px #101e3c64}',
':host([hidden]){display:none!important}',
':host(.inline){position:relative;margin:5px auto 9px}',
'button{display:flex;justify-content:center;align-items:center;width:100%;height:100%;background:linear-gradient(#31496e,#13254a);border:0;padding:0;gap:6px;color:white;text-transform:uppercase;cursor:pointer;font:600 16px/1 BBCond,"Arial Narrow",Arial,sans-serif;white-space:nowrap}',
'button:hover,button:focus-visible{background:#095999;outline:2px solid #f7cf40;outline-offset:-2px}',
'.swoop26{width:24px;height:19px;background:white;padding:1px 3px;border-radius:2px}',
'.key{font-size:13px;border:1px solid #9baec9;border-radius:2px;padding:1px 3px}',
':host(.tight) .key,:host(.tight) .swoop26,:host(.tight) svg{display:none}',
':host(.tight) button{font-size:14px;gap:3px}',
':host(.short) button{font-size:12px}'
].join('');
function install({read,open,close,buttons,isOpen,enabled,fonts,feedback}){
 let host=null,target=null,raf=0,token='',entry=null;
 let order=[],last=null;
 // The preset dialog is a sibling of the simulator, so its removal can
 // change the ballot without a single mutation inside the tabs.
 const request=()=>{if(!raf)raf=setTimeout(sync,0)};
 document.addEventListener('click',e=>{if(target?.isConnected&&e.target?.id!=='tpp-big-board')request()},true);
 const resize=new ResizeObserver(()=>request());
 const observe=new MutationObserver(()=>request());
 const source=()=>read('electionSim');
 function info(){
  const parent=document.getElementById('eSimDiv');
  if(!parent?.offsetWidth)return null;
  const calc=parent.querySelector('#eSimCalcResultsB');
  const menu=parent.querySelector('#eSimTabMenu');
  const area=parent.querySelector('#eSimInner');
  if(!area||!menu?.offsetWidth||!calc?.offsetWidth)return null;
  const s=source();
  if(!s?.type)return null;
  const heading=area.querySelector(':scope > h1');
  const result=!!(heading&&area.querySelector('.eSimResCandDiv,#presElctPrimTbl,#eSimMapDiv')&&visible(s));
  return {parent,calc,menu,area,heading,result,s};
 }
 function updateOrder(s){
  if(s.type!=='president'||s.category!=='primary'){order=[];last=null;return}
  const rows=(s.stateResults||[]).filter(r=>r.candidates?.length).map(r=>stateId(r.name)).filter(Boolean);
  if(!last||last.s!==s||last.n>s.primaryNum||order.some(id=>!rows.includes(id)))order=[];
  for(const state of rows)if(!order.includes(state))order.push(state);
  last={s,n:s.primaryNum};
 }
 function launch(fresh){
  if(!enabled())return false;
  let q=info();if(!q)return false;
  if(fresh&&!q.result){
   if(q.calc.disabled||!q.s.candidates?.length||!national(q.s))return false;
   // This explicitly labelled action is the only path which calculates.
   // The normal launch, B and replay operate on the existing tally.
   q.calc.click();q=info();
  }
  if(!q?.result)return false;
  updateOrder(q.s);
  open(q.s,{order:order.slice(),watch:!!fresh});
  return true;
 }
 function sync(){
  raf=0;
  const parent=document.getElementById('eSimDiv');
  if(parent!==target){
   observe.disconnect();resize.disconnect();host?.remove();host=entry=null;
   token='';target=parent;order=[];last=null;
   if(parent){observe.observe(parent,{childList:true,subtree:true});resize.observe(parent)}
  }
  const p=info();
  if(!p?.result&&isOpen())close();
  if(!p||!buttons()){if(host)host.hidden=true;return}
  const {s,calc,menu,result,heading}=p;
  updateOrder(s);
  if(!result&&(!national(s)||!s.candidates?.length||calc.disabled)){if(host)host.hidden=true;return}
  if(!host){
   host=div('');host.id='big-board-simulator';
   entry=host.attachShadow({mode:'open'});
   entry.append(el('style','',theme));
   fonts().catch(()=>{});
  }
  const left=menu.getBoundingClientRect(),right=calc.getBoundingClientRect();
  const space=Math.floor(right.left-left.right)-10;
  const inline=space<96||Math.abs(right.top-left.top)>8;
  const parentOf=inline?heading?.parentElement:calc.parentElement;
  if(!parentOf||inline&&!result&&heading?.textContent.trim()!=='Getting Started'){host.hidden=true;return}
  const w=inline?Math.min(205,Math.floor(p.area.clientWidth*.8)):Math.min(space,190);
  const h=inline?31:Math.round(right.height);
  if(w<82||h<17){host.hidden=true;return}
  if(host.parentElement!==parentOf){
   if(inline)heading.after(host);else parentOf.append(host);
  }
  host.hidden=false;
  Object.assign(host.style,{width:w+'px',height:h+'px',left:inline?'':Math.floor((right.left+left.right-w)/2)+'px',top:inline?'':right.top+'px'});
  host.classList.toggle('inline',inline);host.classList.toggle('tight',w<151||h<26);
  host.classList.toggle('short',w<112||h<22);
  const next=result?'result':visible(s)?'again':'fresh';
  if(next!==token){
   token=next;
   const title=result?'Open these results on the Big Board • B':next==='again'?'Recalculate this contest and watch a new modelled count':'Calculate results and watch a modelled election night on the Big Board';
   const go=button('',title,()=>{try{launch(!result)}catch(e){console.warn('[Big Board]',e);feedback('Open the Election Simulator results and try again.')}},result?flag():icon('play',15),result?'Big Board':next==='again'?'Recalc + watch':'Calc + watch',result?span('key','B'):null);
   go.id=result?'see':'watch';
   entry.querySelector('button')?.remove();entry.append(go);
  }
 }
 window.addEventListener('resize',request);request();
 return {request,attach(){if(target||document.getElementById('eSimDiv'))request()},show:()=>launch(false)};
}
module.exports={install};
