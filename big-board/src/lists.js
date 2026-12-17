'use strict';
// The national House map and the scoreboard use the same targets and calls.
const {button,div,add,span,flexText,icon}=require('./ui');
const {names}=require('./names');
const {priorParty,sortName,houseNumbers}=require('./raceview');
const {selected}=require('./scoreboard');
const {tone,hue}=require('./look');

const topics={
 dem:['Democratic targets','Dem targets'],demPlus:['Democratic targets +','Dem plus'],
 rep:['Republican targets','GOP targets'],latino:['R Latino','R Latino'],repPlus:['Republican targets +','GOP plus'],
 flips:['Flips','Flips'],waiting:['Uncalled','Uncalled'],close:['Closest races','Closest'],redrawn:['Redistricted seats','Redistricted']
};
const pages=f=>['dem','demPlus','rep',f.settings.midterms?'latino':'repPlus','flips'];
function makeLists(v,mode){
 const {frame:f,races:rows}=v;
 const {page:p,open,expanded}=mode;
 const options=pages(f);
 const page=options.includes(p)?p:open?'dem':null;
 const byMenu=['flips',...options.slice(0,-1)];
 const items=page?selected({v,f,rows,count:v.ledger||houseNumbers(rows),state:{page},house:true}):[];
 const title=page?topics[page][0]:'';
 return {open,expanded,options,page,items,title,byMenu,ids:page?new Set(items.map(r=>r.id)):null};
}
function menu(v,a){
 const cur=v.lists,el=div('picklist26'+(cur.open?' paper-menu26':' map-menu26'));
 for(const k of cur.byMenu){
  const title=topics[k][1];
  const btn=button('filterkey26'+(cur.page===k?' picked26':''),title,()=>a.openLists(k,cur.open),flexText(title,'filter-title26'),cur.page===k?icon('check',26,3):null);
  btn.dataset.choice=k;el.append(btn);
 }
 if(!cur.open)el.append(button('filterkey26 all-key26','Clear House filter',a.clearLists,flexText('All districts','filter-title26')));
 return el;
}
function paperItem(v,a,r,col,row){
 const prior=priorParty(r),win=r.win,cl=r.id===v.race?.id?' highlighted26':'';
 const district=r.ref?.endsWith('-AL')?'1':r.district||1;
 const b=button('paper-seat26'+(win?' solid26':'')+cl,names[r.state]+' '+district+(win?' • '+win.name+' wins':r.resultNote?' • '+r.resultNote:' • Uncalled'),()=>a.pickList(r),
   span('paper-st26',r.state),span('paper-num26',district));
 b.style.setProperty('--mark',win?'#fff':hue[prior]||'#9c9da2');
 if(win)b.style.setProperty('--paper-winner',tone(win));
 b.dataset.seat=r.id;b.style.gridColumn=col;b.style.gridRow=row;
 return b;
}
function layout(items){
 const slices=[[],[],[],[]],out=[];
 for(const r of items)slices[r.win?({D:1,R:2,I:3})[r.win.party]:0].push(r);
 // Start a new column after each call status, unless that would push
 // a seat off screen. Unusually busy nights remain scrollable.
 const groups=slices.filter(s=>s.length);
 const columns=groups.reduce((n,row)=>n+Math.ceil(row.length/12),0);
 let n=0;
 for(const group of groups){
  if(columns<=7)n=Math.ceil(n/12)*12;
  // The white drawer reads down columns in state-name order.
  for(const r of group.sort((x,y)=>names[x.state].localeCompare(names[y.state])||sortName(x,y))){
   const idx=n%84;
   out.push([r,1+Math.floor(idx/12),1+(idx%12)+Math.floor(n/84)*12]);n++;
  }
 }
 return out;
}
function paper(v,a){
 const cur=v.lists;
 const tag=button('targets-head26',cur.expanded?'Close list menu':'Choose another House list',a.listMenu,flexText(cur.title,'target-title26'),icon('down',31,3.2));
 tag.setAttribute('aria-expanded',String(cur.expanded));
 const close=button('paper-x26','Close the list and keep the filter • J',a.lists,icon('close',21,2.8));
 const grid=div('target-grid26');
 grid.dataset.filter=cur.page;
 if(cur.items.length)for(const tuple of layout(cur.items))grid.append(paperItem(v,a,...tuple));
 else add(grid,div('paper-empty26',flexText(cur.page==='flips'?'No flips yet':'No districts in this list','center'),button('paper-next26','Next list',()=>a.nextList(1),'Next list',icon('right',19))));
 const dots=div('paper-dots26',button('page26','Previous list • [',()=>a.nextList(-1),icon('left',24)));
 for(const k of cur.options){
  const dot=button('paper-dot26'+(k===cur.page?' on26':''),topics[k][0],()=>a.openLists(k,true),span(''));
  dot.dataset.page=k;dot.setAttribute('aria-pressed',String(k===cur.page));dots.append(dot);
 }
 dots.append(button('page26','Next list • ]',()=>a.nextList(1),icon('right',24)),close);
 const box=div('target-drawer26',tag,grid,dots);
 let start;
 box.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')start={x:e.clientX,y:e.clientY}});
 box.addEventListener('pointercancel',()=>{start=null});
 box.addEventListener('pointerup',e=>{
  if(!start)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
  if(Math.abs(dx)<45||Math.abs(dy)*1.5>Math.abs(dx))return;
  const block=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
  box.addEventListener('click',block,{once:true,capture:true});
  a.nextList(dx<0?1:-1);
 });
 return box;
}
function lists26(v,a){
 const cur=v.lists;
 const el=div('filter-pack26');
 if(cur.page&&!v.state){
  const label=button('filter-name26','Show '+cur.title+' list',()=>a.openLists(cur.page,true),span('filter-small26','Filtered by:'),span('filter-bold26',cur.title));
  el.append(div('filtered26',label,button('remove-filter26','Clear filter',a.clearLists,icon('close',24,3))));
 }
 if(cur.open)el.append(paper(v,a));
 if(cur.expanded)el.append(button('behind-menu26','Dismiss filter menu',a.listMenu),menu(v,a));
 return el;
}
module.exports={makeLists,lists26,pages,layout};
