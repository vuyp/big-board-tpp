'use strict';
const {names,ids,lastName}=require('./names');
const {fmt,pct,icon,div,span,el,fitAll,flexText,svg,button,colors,clip,peacock}=require('./ui');

function exitPoll(body,v,a,code){
 const reader=v.frame.settings.exitPoll;
 let region=code==='US'?null:code||v.state;
 let data=reader?.(region)||reader?.(null);
 if(!data){body.append(div('note','No completed presidential exit poll is available for this election.'));return}
 let selected='all';
 region=data.state||null;
 const palette={dem:colors.D,rep:colors.R,ind:'#71757c'};
 const roster=new Map();
 for(const r of v.frame.groups.get('president')||[])for(const c of r.cs)roster.set(c.name,c);
 const label=span('exit-place');
 const previous=button('exit-move','Previous state',()=>step(-1),icon('left',29,2.6));
 const next=button('exit-move','Next state',()=>step(1),icon('right',29,2.6));
 const regionButton=button('exit-select','Choose a state',()=>toggleMenu(),label,icon('down',22,2));
 const places=[null,...ids.filter(id=>reader(id))].sort((a,b)=>!a?-1:!b?1:names[a].localeCompare(names[b]));
 const menu=div('exit-menu');
 const options=[];
 const placeName=id=>names[id]||'United States';
 const header=div('exit-header',peacock(),span('exit-word','Exit polls'),div('exit-office','President'),span('exit-year',String(v.frame.year)),div('exit-location',previous,regionButton,next));
 const circle=div('exit-chart');
 const analysis=div('exit-card');
 const all=button('exit-all','All voters',()=>setGroup('all'),'All voters');
 const left=div('exit-left',div('exit-heading','Party identification'),circle);
 const right=div('exit-right',analysis,all);
 const main=div('exit-main',left,right);
 const buttons=new Map(),segments=new Map();
 const source=div('exit-source',span('','Vote for president'),span('','Campaign exit poll  •  '+v.frame.year));
 body.append(header,main,source,menu);
 menu.hidden=true;
 for(const id of places){
  const b=button('exit-choice',placeName(id),()=>choose(id),placeName(id));
  options.push(b);menu.append(b);
 }
 function toggleMenu(){
  menu.hidden=!menu.hidden;main.inert=!menu.hidden;regionButton.setAttribute('aria-expanded',String(!menu.hidden));
  if(!menu.hidden)options[places.indexOf(region)]?.focus({preventScroll:true});else regionButton.focus({preventScroll:true});
 }
 function choose(id){
  const next=reader(id);if(!next)return;
  region=id;data=next;if(!menu.hidden)toggleMenu();paint();
 }
 function step(dir){
  const i=places.indexOf(region);choose(places[(i+dir+places.length)%places.length]);
 }
 function setGroup(side){
  selected=side;
  const group=data.groups.find(g=>g.side===selected);
  for(const [s,b] of buttons){
   b.classList.toggle('current',s===selected);b.setAttribute('aria-pressed',String(s===selected));
   segments.get(s)?.setAttribute('opacity',group&&s!==selected?'.47':'1');
  }
  all.classList.toggle('on',!group);
  all.setAttribute('aria-pressed',String(!group));
  const list=group?group.shares:data.cs.map(c=>({...c,votes:c.v})).sort((a,b)=>b.votes-a.votes);
  const n=group?group.voted:data.total;
  const title=div('exit-selection',flexText(group?group.name:'All voters','exit-bloc'),span('exit-voters',fmt(n)+' voters'));
  analysis.replaceChildren(title);
  const rows=div('exit-rows');
  for(const c of list){
   const person=roster.get(c.name)||{name:c.name,last:lastName(c.name),party:c.party};
   const share=n?c.votes/n:0;
   const name=div('exit-name',flexText(person.last,'exit-last'),span('exit-number',fmt(c.votes)+' votes'));
   const band=div('exit-breakdown',a.face(person),name,flexText(pct(c.votes,n)+'%','exit-fraction'));
   band.style.setProperty('--side',colors[c.party]||colors.I);
   const fill=div('exit-meter');
   fill.style.width=share*100+'%';
   const row=div('exit-item',band,div('exit-track',fill));row.style.setProperty('--side',colors[c.party]||colors.I);
   row.title=c.name+' • '+fmt(c.votes)+' votes';rows.append(row);
  }
  analysis.append(rows);fitAll(analysis);
 }
 function paint(){
  label.textContent=placeName(region);
  options.forEach((b,j)=>{b.classList.toggle('on',places[j]===region);b.setAttribute('aria-pressed',String(places[j]===region))});
  buttons.clear();segments.clear();
  const chart=svg('svg',{viewBox:'0 0 800 511',class:'exit-ring','aria-hidden':'true'});
  circle.replaceChildren(chart);
  const cx=400,cy=222,rad=139;
  const px=(ang,r)=>[cx+Math.cos(ang)*r,cy+Math.sin(ang)*r];
  const t=Math.PI*2;
  // Centre the independent segment at six o'clock. The left and right
  // callouts remain apart even in very lopsided states.
  const shares=Object.fromEntries(data.groups.map(g=>[g.side,g.voted/data.total]));
  let angle=t*(.25-shares.ind*.5);
  for(const side of ['ind','dem','rep']){
   const g=data.groups.find(q=>q.side===side),frac=shares[side],theta=frac*t;
   const start=px(angle,rad),end=px(angle+theta,rad),other=side==='ind';
   const path=frac>=.999999?svg('circle',{cx,cy,r:rad}):svg('path',{d:'M'+start.join(' ')+' A'+rad+' '+rad+' 0 '+(frac>.5?1:0)+' 1 '+end.join(' ')});
   path.setAttribute('fill','none');path.setAttribute('stroke',palette[side]);path.setAttribute('stroke-width','100');
   path.style.cursor='pointer';
   path.addEventListener('click',()=>setGroup(side));
   segments.set(side,path);if(frac>0)chart.append(path);
   const anchor=px(angle+theta/2,rad);
   const x=other?400:side==='rep'?699:101;
   const y=other?464:clip(anchor[1],78,344);
   const turn=side==='rep'?610:190;
   const d=other?'M400 357 V447':'M'+anchor.join(' ')+' L'+turn+' '+y+' H'+x;
   if(frac>0)chart.append(svg('path',{d,stroke:palette[side],fill:'none','stroke-width':3,'pointer-events':'none'}));
   const b=button('exit-legend '+side,g.name+' • '+pct(g.voted,data.total)+'% of voters',()=>setGroup(side),span('exit-group-word',g.name),span('exit-share',pct(g.voted,data.total)+'%'));
   b.style.setProperty('--group',palette[side]);b.style.left=x/8+'%';b.style.top=(100*y/511)+'%';b.disabled=!g.voted;
   buttons.set(side,b);circle.append(b);angle+=theta;
  }
  setGroup(data.groups.some(g=>g.side===selected&&!g.voted)?'all':selected);
  fitAll(body);
 }
 body.goBack=()=>{if(menu.hidden)return false;toggleMenu();return true};
 body.controlKey=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){step(e.key==='ArrowLeft'?-1:1);return true}
  return false;
 };
 paint();
}
module.exports={exitPoll};
