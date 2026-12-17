'use strict';
const {div,el,button,icon,flexText,span,actionTitle}=require('./ui');
const {year26}=require('./look');
// These are previews of the mod itself. No recorded frames or network
// requests. Clicking any result reconstructs it using the live controls.
const sections=[
 ['gallery','First returns'],['dallas','Florida & Texas'],['delaware','Projections'],
 ['lists','House control'],['holmes-open','Mississippi'],['lucas','Great Lakes'],['gop','Late races']
];
function legend(q){
 if(q.before)return 'Before the polls close';
 if(q.station||q.key==='georgia-votes'||q.totals)return 'On-air figures';
 if(q.at==null)return 'Results archive';
 return 'Public replay';
}
function tour(a,stops){
 const frames=require('../data/studio-guide.json');
 const box=div('suite26 tg26');
 const starts=sections.map(([first])=>stops.findIndex(q=>q.key===first));
 let n=Math.max(0,stops.findIndex(q=>q.key===a.session.studioStop));
 const group=i=>starts.findLastIndex(s=>s<=i);
 const title=div('tg-top26',year26(2026),span('tg-title26','Studio guide'));
 function play(first=null){
  if(!a.current().newLook)a.setSetting('style','decision');
  a.cover.start('tour',first);
 }
 const playAll=button('tg-run26','Play all '+stops.length+' views',()=>play(),icon('play',28),span('','Play all '+stops.length));
 const x=button('tg-close26','Back to the board • Esc',a.closePanel,icon('close',34,2.5));
 title.append(button('tg-views26','Saved views • Shift+F',()=>{a.closePanel();a.openViews()},'Saved views'),playAll,x);
 const bar=div('tg-nav26');
 const rows=div('tg-rows26');
 rows.setAttribute('aria-label','2026 election night in time order');
 const buttons=[],groups=[];
 const preview=el('img','tg-picture26');preview.alt='';preview.draggable=false;
 const clock=span('tg-time26'),type=span('tg-kind26'),index=span('tg-index26');
 const before=button('tg-prev26','Previous view • ↑',()=>move(n-1,true),icon('left',24,3.5));
 const after=button('tg-next26','Next view • ↓',()=>move(n+1,true),icon('right',24,3.5));
 const byline=div('tg-by26',before,clock,type,index,after);
 byline.setAttribute('aria-live','polite');
 const launch=button('tg-feature26','Open this view',()=>a.studioStop(stops[n].key),div('tg-film26',preview));
 const run=button('tg-begin26','Start tour here',()=>play(stops[n].key),icon('play',19),'Play from here');
 const see=button('tg-open26','Open board',()=>a.studioStop(stops[n].key),'Open board',icon('right',22,3));
 const panel=div('tg-preview26',div('tg-card26',launch,byline),div('tg-actions26',see,run));
 const move=(i,into=false,align=false)=>{
  n=(i+stops.length)%stops.length;
  const q=stops[n];
  if(preview.dataset.key!==q.key){
   preview.dataset.key=q.key;
   preview.src=frames[q.key];
   actionTitle(launch,'Open '+q.title+' • '+q.position);
   clock.textContent=q.position;type.textContent=legend(q);
   index.textContent=String(n+1).padStart(2,'0')+' / '+stops.length;
   actionTitle(run,'Play tour from '+q.title+' at '+q.position);
  }
  for(const [k,b] of groups.entries())b.setAttribute('aria-pressed',String(k===group(n)));
  buttons.forEach((b,j)=>{b.setAttribute('aria-current',j===n?'true':'false');b.tabIndex=j===n?0:-1});
  const picked=buttons[n];
  if(align)rows.scrollTop=picked.offsetTop;
  if(into){
   if(picked.offsetTop<rows.scrollTop)rows.scrollTop=picked.offsetTop;
   else if(picked.offsetTop+picked.offsetHeight>rows.scrollTop+rows.clientHeight)rows.scrollTop=picked.offsetTop+picked.offsetHeight-rows.clientHeight;
   picked.focus({preventScroll:true});
  }
 };
 for(const [i,q] of stops.entries()){
  const b=button('studio-stop26 tg-stop26',q.title+' • '+q.sub+' • '+q.position,()=>a.studioStop(q.key),
   span('tg-stamp26',q.position),div('tg-copy26',flexText(q.title,'tg-name26'),flexText(q.sub,'tg-note26')),icon('right',22,2.8));
  b.dataset.view=q.key;
  b.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&n!==i)move(i)});
  b.addEventListener('focus',()=>{if(i!==n)move(i)});
  buttons.push(b);rows.append(b);
 }
 for(const [i,[,label]] of sections.entries()){
  const start=starts[i];
  const b=button('tg-chapter26',label,()=>move(start,true,true),flexText(label,'center'));
  groups.push(b);bar.append(b);
 }
 box.append(title,bar,div('tg-body26',panel,rows));
 // After layout, position the current chapter without scrolling the
 // underlying game document or changing its keyboard focus.
 box.present=()=>{move(n,true,true)};
 box.controlKey=e=>{
  if(e.altKey||e.ctrlKey||a.writingOnPanel())return false;
  const k=e.key,target=box.getRootNode().activeElement;
  const g=group(n),step=k==='ArrowRight'||k==='PageDown'?1:-1;
  if(['ArrowRight','ArrowLeft','PageDown','PageUp'].includes(k))move(starts[(g+step+starts.length)%starts.length],true,true);
  else if(k==='ArrowDown'||k==='ArrowUp')move(n+(k==='ArrowDown'?1:-1),true);
  else if(k==='Home'||k==='End')move(k==='Home'?0:stops.length-1,true);
  else if(k==='Enter'&&(!target?.matches?.('button')||target.classList.contains('tg-stop26'))){if(!e.repeat)a.studioStop(stops[n].key)}
  else if(k===' '&&!target?.matches?.('button:not(.tg-stop26)')){if(!e.repeat)play(stops[n].key)}
  else return false;
  return true;
 };
 move(n);return box;
}
module.exports={tour,sections,legend};
