'use strict';
const {div,button,icon}=require('./ui');
// The House wall uses postal codes, the narrow drawer uses state names.
// On the second screen the two Senate specials lead the first page.
const house2026=('AK-AL AZ-01 AZ-06 CA-22 CO-08 FL-25 GA-10 GA-11 GA-13 GA-14 IA-01 IA-03 LA-01 LA-02 '+
 'LA-03 LA-04 LA-05 LA-06 ME-02 MI-04 MI-07 MI-10 NC-01 NC-11 NE-02 NJ-07 NY-17 OH-07 '+
 'OH-09 PA-01 PA-07 PA-08 PA-10 TX-28 TX-34 VA-01 VA-02 WA-03 WI-03').split(' ');
const senate2026='FL OH AK GA IA KS ME MN MS NC NE NH SC TX'.split(' ').map(id=>'SEN-'+id);
function watchSelection(f,rows,backup){
 const which=rows[0]?.type;
 if(!f.settings.midterms||!['usSenate','usHouse'].includes(which))return backup;
 const pool=new Map(rows.map(q=>[q.ref,q]));
 const choices=(which==='usSenate'?senate2026:house2026).map(k=>pool.get(k)).filter(Boolean);
 return choices.length?choices:backup;
}
function sequence(kind,table,caption,cols=2,rows=7){
 // Standard centering and keyboard focus remain in place when there is
 // only one sheet. Only the active page can receive input or a11y focus.
 const items=[...table.children];
 if(!items.length)return null;
 const count=Math.ceil(items.length/(cols*rows));
 const strip=div('page-strip26');
 strip.dataset.roll=kind;
 strip.style.setProperty('--rows',rows);
 strip.style.setProperty('--cols',cols);
 for(let i=0;i<count;i++){
  const page=div('watch-page26');
  page.inert=i!==0;
  page.setAttribute('aria-label','Page '+(i+1)+' of '+count);
  page.setAttribute('role','group');
  if(i===0)page.classList.add('show26');
  const batch=items.slice(i*cols*rows,(i+1)*cols*rows);
  batch.forEach((node,k)=>{
   node.style.setProperty('--row-index',Math.floor(k/cols));
   page.append(node);
  });
  strip.append(page);
 }
 const wrap=div('pages26',strip);
 let block=null;
 if(caption){
  block=div('page-title26',caption);
  if(count>1){
   const nav=(dir,label,arrow)=>button('watch-next26 '+arrow+'26',label,()=>strip.move?.(dir),icon(arrow,23,3));
   block.prepend(nav(-1,'Previous group of races','left'));
   block.append(nav(1,'Next group of races','right'));
   const current=div('watch-index26');
   block.append(current);
  }
  wrap.prepend(block);
 }
 return wrap;
}
// Keep a single clock per board, not one per tick. Rebuilding a race view
// must preserve the user's page and may not start overlapping timers.
function rotation(beside){
 let timer,stamp='',index=0,view=null,target=null,heldUntil=0;
 let wheelAt=0,initialY=null;
 function stop(){
  clearTimeout(timer);timer=null;stamp='';index=0;target=null;view=null;
  heldUntil=0;initialY=null;wheelAt=0;
 }
 function pageAt(n,motion){
  if(!target)return;
  const pages=target.children,len=pages.length,prev=index;
  if(!len)return;
  index=((n%len)+len)%len;
  target.dataset.page=index+1;
  for(let i=0;i<len;i++){
   const z=pages[i],active=i===index;
   z.inert=!active;z.setAttribute('aria-hidden',String(!active));
   z.classList.toggle('show26',active);
   z.classList.toggle('roll-in26',motion&&active);
   z.classList.toggle('roll-out26',motion&&i===prev&&!active);
  }
  const counter=target.parentElement.querySelector('.watch-index26');
  if(counter)counter.textContent=(index+1)+' / '+len;
 }
 function engaged(){
  return document.visibilityState==='hidden'||beside.matches(':hover,:focus-within')||
    view?.pen.active()||view?.writingOnPanel?.()||performance.now()<heldUntil;
 }
 function schedule(){
  clearTimeout(timer);
  if(!target||target.children.length<2||!view.settings.motion||!view.settings.crawl)return;
  timer=setTimeout(()=>{
   timer=null;
   if(target?.isConnected&&!engaged())pageAt(index+1,true);
   schedule();
  },6200);
 }
 function attach(node,a,key,start=null){
  const cont=node.querySelector('[data-roll]');
  if(!cont?.children.length){stop();return}
  const id=key+'-'+cont.dataset.roll;
  const changed=id!==stamp;
  if(changed)stop();
  stamp=id;view=a;target=cont;
  if(changed){
   const hit=[...cont.children].findIndex(el=>el.querySelector('.hit26,.hot26'));
   if(start!=null&&start>=0&&start<cont.children.length)index=start;
   else if(hit>=0)index=hit;
  }
  pageAt(index,false);
  if(!a.settings.motion||!a.settings.crawl||cont.children.length===1){
   clearTimeout(timer);timer=null;
  }else if(!timer)schedule();
  const manual=amount=>{
   if(target!==cont||cont.children.length<=1)return;
   heldUntil=performance.now()+9300;
   pageAt(index+amount,a.settings.motion);schedule();
  };
  cont.move=manual;
  if(cont.children.length>1){
   cont.addEventListener('wheel',e=>{
    if(!e.deltaY||e.ctrlKey)return;
    e.stopPropagation();e.preventDefault();
    const t=performance.now();
    if(t-wheelAt>290){wheelAt=t;manual(Math.sign(e.deltaY))}
   },{passive:false});
   cont.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')initialY=e.clientY},{capture:true});
   cont.addEventListener('pointercancel',()=>{initialY=null});
   cont.addEventListener('pointerup',e=>{
    if(initialY===null)return;
    const dy=initialY-e.clientY;initialY=null;
    if(Math.abs(dy)<22)return;
    const suppress=b=>{b.stopImmediatePropagation();b.preventDefault()};
    cont.addEventListener('click',suppress,{once:true,capture:true});
    setTimeout(()=>cont.removeEventListener('click',suppress,true),450);
    manual(Math.sign(dy));
   },true);
  }
 }
 return {stop,attach};
}
module.exports={sequence,watchSelection,rotation,house2026,senate2026};
