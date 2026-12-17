'use strict';
const {names,office}=require('./names');
const {sum}=require('./results');
const {div,button,span,flexText,fmt,icon,clip}=require('./ui');
const {flag,tick,tone,digits}=require('./look');
function ranked(v,a){
 const r=v.race,rcv=r?.rcv;
 if(!rcv?.rounds?.length)return null;
 const host=div('suite26 rounds26');
 const paper=v.frame.settings.midterms;
 const history=paper?[r.cs.map(c=>c.v),...rcv.rounds]:rcv.rounds;
 const last=history.length-1;
 const held=a.session.rounds26;
 const idx=held?.id===r.id?clip(held.step,0,last):last;
 const step=val=>{
  const i=clip(val,0,last);
  a.session.rounds26=i===last?null:{id:r.id,step:i};
  a.repaintPanel();
 };
 const first=paper&&idx===0;
 const selected=history[idx],prior=first||idx===(paper?1:0)?null:history[idx-1];
 const totals=selected.reduce((x,y)=>x+y,0);
 const inactive=first?null:rcv.nontransfer?.[idx-(paper?1:0)];
 const source=rcv.source;
 const namesake=names[r.state]+(r.district!=null&&!r.ref?.endsWith('-AL')?' – '+r.district:'');
 const title=div('tally-header26',button('tally-office26','Return to the map • Esc',a.closePanel,flag(),span('',office(r.type))),
   button('tally-title26','Show '+namesake+' on the map',()=>a.choose(r),flexText(namesake,'title-text26')),
   button('rank-title26','Annotate this board • P',a.writeOnPanel,span('','Ranked choice'),icon('pen',30)),
   button('rcv-close26 panel-close','Close • Esc',a.closePanel,icon('close',34,3)));
 const selector=div('rank-menu26');
 const left=button('rank-turn26','Previous round',()=>step(idx-1),icon('left',31,3));left.disabled=!idx;
 const right=button('rank-turn26','Next round',()=>step(idx+1),icon('right',31,3));right.disabled=idx===last;
 const tabs=div('rank-tabs26');tabs.dataset.stack='rank-tabs';
 for(let i=0;i<history.length;i++){
  const tag=paper&&!i?'First choices':'Round '+(i+(paper?0:1));
  const item=button('rank-tab26'+(idx===i?' on':''),tag,()=>step(i),flexText(tag,'center'));
  item.setAttribute('aria-pressed',String(i===idx));tabs.append(item);
 }
 selector.append(left,tabs,right);
 const metric=(s,t)=>div('rank-metric26',flexText(s),flexText(t,'center'));
 const floor=div('rank-meta26',div('rank-agency26',flexText(source),flexText(first?'Reported first preferences':idx===last&&r.win?'Final tabulation':'Ranked tabulation')),
  metric(first?'Votes cast':'Active votes',fmt(totals)),inactive==null?null:metric('Inactive',fmt(inactive)),
  metric('Leader’s margin',fmt([...selected].sort((a,b)=>b-a).slice(0,2).reduce((x,n)=>x-n))));
 const values=selected.map((n,i)=>({...r.cs[i],v:n,change:prior?n-(prior[i]||0):0}));
 if(!first&&rcv.writein!=null&&values[rcv.writein]){
  Object.assign(values[rcv.writein],{name:'Write-ins',last:'Write-ins',party:'I',photo:null});
 }
 const order=values.slice().sort((x,y)=>history[paper?1:0][y.i]-history[paper?1:0][x.i]||x.i-y.i);
 const slots=Math.max(3,Math.min(5,values.length));
 const head=div('rank-key26',flexText('Candidate'),div('rank-ruler26',span('','0%'),span('','50%'),span('','100%')),flexText('Votes','center'),flexText(prior?'Change':'Share','center'));
 const grid=div('rank-rows26');grid.dataset.stack='rank-rows';
 grid.style.setProperty('--rcv-slots',String(slots));
 for(const c of order){
  const winner=r.win?.i===c.i&&idx===last;
  const removed=!first&&!c.v&&idx>(paper?1:0);
  const mark=div('rank-name26',div('rank-photo26',a.face(c)),div('rank-name-text26',winner?tick():null,flexText(c.name)));
  const track=div('rank-track26');
  const w=totals?100*c.v/totals:0;
  if(prior){
   const base=div('rank-before26');base.style.width=(100*prior[c.i]/Math.max(1,sum(prior)))+'%';track.append(base);
  }
  const fill=div('rank-belt26');fill.style.width=w+'%';
  const pct=span('rank-read26',removed?'Out':digits(c.v,totals)+'%');
  pct.style.left='clamp(13px, calc('+w+'% + 13px), calc(100% - 112px))';
  if(w>76){pct.style.left='calc('+w+'% - 115px)';pct.classList.add('on-bar')}
  track.append(fill,pct);
  const change=prior?(c.change>0?'+':'')+(c.change<0?'−':'')+fmt(Math.abs(c.change)):digits(c.v,totals)+'%';
  const cell=div('rank-choice26'+(winner?' win':''),mark,track,flexText(fmt(c.v),'rank-count26 center'),flexText(change,'rank-net26 center'+(prior&&c.change!==0?' moved':'')));
  cell.dataset.name=c.name;cell.style.setProperty('--party',tone(c));grid.append(cell);
 }
 host.append(title,selector,head,grid,floor);
 host.controlKey=e=>{
  const key=e.key.toLowerCase();
  if(['arrowright','arrowleft','[',']'].includes(key)){step(idx+(['arrowright',']'].includes(key)?1:-1));return true}
  if(key==='o'){a.closePanel();return true}
  return false;
 };
 return host;
}
module.exports={ranked};
