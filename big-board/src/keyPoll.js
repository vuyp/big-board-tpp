'use strict';
// NBC News, 5 October 2026 at 2:13. The two Siena releases stay separate
// from the game's own public four-week averages, as do their denominators.
const {div,span,svg,icon,button,flexText,fmt}=require('./ui');
const {states}=require('../data/usa.json');
const {names,office}=require('./names');
const {penKeys}=require('./scoreboard');
const {shortOffice}=require('./raceview');
const historical=v=>v.frame.settings.midterms&&!v.frame.settings.runoff;
const five=[
 ['AK',50,43,48,46],
 ['TX',51,45,50,43],
 ['OH',49,46,49,44],
 ['KS',45,45,49,44],
 ['IA',47,48,48,47]
];
const titles=[
 ['New York Times/Siena College poll among likely voters, Sept. 21 – Oct. 1',
  'Texas ± 4.5%   Kansas ± 4.6%   Iowa ± 4.6%   Ohio ± 4.5%   Alaska ± 5.1%'],
 ['New York Times/Siena poll among likely voters, published Nov. 1',
  'Texas ± 3.3%   Kansas ± 4.1%   Iowa ± 4.4%   Ohio ± 4.2%   Alaska ± 4.8%']
];
const mark=(s,extra='')=>flexText(s,'center '+extra);
function pool(v){
 if(historical(v)){
  const seats=v.frame.groups.get('usSenate');
  const list=five.map(([s,...x])=>({r:seats?.find(r=>r.ref==='SEN-'+s),x}));
  return list.every(({r})=>r)?new Map([['usSenate',list]]):new Map();
 }
 if(v.frame.settings.reference)return new Map();
 const slots=new Map();
 for(const r of v.frame.races){
  if(!r.survey?.fresh||!states[r.state])continue;
  if(!slots.has(r.type))slots.set(r.type,[]);
  slots.get(r.type).push({r});
 }
 for(const list of slots.values())list.sort((a,b)=>a.r.survey.edge-b.r.survey.edge||a.r.state.localeCompare(b.r.state));
 return slots;
}
const suitable=v=>historical(v)||!v.frame.settings.reference&&v.frame.races.some(r=>r.survey?.fresh);
const runner=c=>c.party==='D'?0:c.party==='R'?1:2;
function slate(item,mode,v){
 const {r,x}=item;
 if(mode===2){
  if(!r.total)return null;
  return r.cs.map(c=>({c,s:c.v*100/r.total,v:c.v}));
 }
 if(x){
  return ['D','R'].map((p,i)=>({c:r.cs.find(c=>c.party===p),s:x[mode*2+i]})).filter(k=>k.c);
 }
 const period=r.survey.periods.find(p=>p.end===v.frame.week-1-4*mode);
 if(!period)return null;
 return period.decided.map((x,i)=>({c:r.cs[i],s:100*x}));
}
function leads(item,mode,v){
 const values=slate(item,mode,v);
 if(!values||values.length<2)return null;
 const [one,two]=values.sort((a,b)=>b.s-a.s||runner(a.c)-runner(b.c));
 const gap=one.s-two.s;
 const level=mode===2?one.v===two.v:gap<.000001;
 const points=level?'Tied':gap<.05?'<0.1':'+'+gap.toFixed(mode<2&&item.x?0:1);
 return {one,two,gap,level,points};
}
const priority=t=>({president:0,usSenate:1,governor:2}[t]??3);
function ranks(v,a,preferred){
 const archive=historical(v),groups=pool(v);
 if(!groups.size)return null;
 const order=[...groups.keys()].sort((x,y)=>priority(x)-priority(y)||x.localeCompare(y));
 const pick=groups.has(preferred)?preferred:groups.has(v.type)?v.type:order[0];
 const phase=v.frame.year+'-'+!!archive;
 const q=a.session.featuredPoll;
 if(!q||q.phase!==phase||!groups.has(q.type))a.session.featuredPoll={type:pick,phase,round:0,offset:0,focus:null,more:false};
 const info=a.session.featuredPoll,rows=groups.get(info.type),pages=Math.ceil(rows.length/5);
 const page=Math.min(pages-1,info.offset);
 const list=rows.slice(page*5,page*5+5);
 // Keep all five rows in precisely the same order across the comparisons.
 // On a campaign page display the Democratic leads first, as on the board.
 if(!archive){
  const orderScore=x=>{
   const p=leads(x,0,v);
   return !p||p.level?0:p.one.c.party==='D'?p.gap:p.one.c.party==='R'?-p.gap:0;
  };
  list.sort((x,y)=>orderScore(y)-orderScore(x)||x.r.state.localeCompare(y.r.state));
 }
 const prior=archive||list.some(e=>e.r.survey.periods.some(p=>p.end===v.frame.week-5));
 return {archive,order,info,list,pages,page,prior};
}
function getLogo(st){
 const e=states[st];
 if(!e)return span('rank-code26',st);
 return svg('svg',{class:'rank-state26',viewBox:e.b.join(' '),preserveAspectRatio:'xMidYMid meet','aria-hidden':'true'},
  svg('path',{d:e.d,fill:'currentColor','fill-rule':'evenodd'}));
}
function slot(label,title,open,on=false,other=''){
 const b=button('s26-select '+other+(on?' selected26':''),title,open,mark(label));
 if(on)b.setAttribute('aria-pressed','true');
 return b;
}
function face(a,c){
 return div('rank-disc26 '+c.party,a.face(c));
}
function winner(a,lead,mode){
 if(!lead)return mark(mode===2?'Awaiting returns':'No poll','rank-pending26');
 const {one,two,points,level}=lead;
 const identity=c=>flexText(c.last||c.name,'rank-cand26');
 const badge=div('rank-who26 '+(level?'U tied26':one.c.party),face(a,one.c));
 badge.append(div('rank-num26',flexText(points,'rank-diff26')),identity(level?two.c:one.c));
 if(level)badge.append(div('rank-other26',identity(one.c)),face(a,two.c));
 return badge;
}
function dataCell(x,mode){
 return div('rank-share26 '+x.c.party,mark(x.c.last||x.c.name,'rank-share-name26'),
  mark(mode===2?fmt(x.v):x.s.toFixed(1)+'%','rank-share-data26'));
}
function showtime(q,v,archive,pages,page){
 if(q.round===2){
  const total=archive&&!v.frame.settings.replay?'Election results':v.frame.settings.replay?v.frame.settings.date:
   'Election night • Reported vote';
  return [total+'  •  '+office(q.type)+'  •  '+v.frame.year,'Lead in percentage points. The figures here use current returns.'];
 }
 if(archive)return titles[q.round];
 const w=v.frame.week-1-4*q.round;
 return ['Independent polls  •  Weeks '+Math.max(1,w-3)+'–'+w+'  •  Decided voters',
  'Closest current polling margins, group '+(page+1)+' of '+pages+'. Each survey counts equally.'];
}
function keyRaces(v,a){
 const set=ranks(v,a);
 if(!set)return null;
 const {archive,info:q,list,order,pages,page,prior}=set;
 const pane=div('suite26 rk26');
 const update=patch=>{Object.assign(q,patch);a.repaintPanel()};
 const options=prior?[0,1,2]:[0,2];
 if(!options.includes(q.round))q.round=0;
 if(q.focus!=null&&q.focus>=list.length)q.focus=null;
 const move=d=>update({round:options[(options.indexOf(q.round)+d+options.length)%options.length]});
 const step=d=>update({offset:(page+d+pages)%pages,round:0,focus:null});
 const change=type=>update({type,offset:0,round:0,focus:null});
 const highlight=i=>update({focus:q.focus===i?null:i});
 const more=()=>update({more:!q.more});
 const back=()=>a.panel('tracker');
 const enter=i=>{if(list[i])a.choose(list[i].r)};
 const box=div('rk-paper26');
 pane.dataset.round=q.round;pane.dataset.office=q.type;pane.dataset.group=page;
 const campaignName=({usSenate:'Senate',president:'Presidential',governor:'Governor'})[q.type]||office(q.type);
 const caption=q.round===2?'Vote':archive?q.round===1?'Nov 1':'':(q.round?'Prior':'Poll');
 const title=button('rk-title26','Next reading • Right arrow',()=>move(1),
  flexText(v.frame.year+' Key '+campaignName+' Races','rk-titletext26'),caption?span('rk-phase26',caption):null);
 const table=div('rk-table26');
 for(const [i,it]of list.entries()){
  const {r}=it;
  const lead=leads(it,q.round,v);
  const markState=names[r.state];
  const line=div('rk-line26'+(q.focus===i?' chosen26':'')+(q.focus!=null&&q.focus!==i?' dim26':''));
  line.dataset.ref=r.ref||r.id;line.dataset.state=r.state;
  if(lead)line.dataset.lead=lead.points;
  const left=button('rk-key26',markState+' • Show on map',()=>enter(i),div('rank-icon26',getLogo(r.state)),flexText(markState,'rk-region26'));
  const duel=div('rk-space26');
  if(q.more&&lead)duel.append(dataCell(lead.one,q.round),dataCell(lead.two,q.round));
  const label=lead?lead.one.c.name+' '+lead.points+(lead.level?' • '+lead.two.c.name:''):'No current reading';
  const right=button('rk-right26',markState+' • '+label+' • Highlight',()=>highlight(i),duel,winner(a,lead,q.round));
  right.setAttribute('aria-pressed',String(q.focus===i));
  line.append(left,right);
  table.append(line);
 }
 const [source,note]=showtime(q,v,archive,pages,page);
 const foot=button('rk-source26','Change between polls and returns',()=>move(1),flexText(source,'rank-origin26'),flexText(note,'rank-method26'));
 box.append(title,table,foot);
 const rail=div('s26-rail rk-rail26',penKeys(a));
 rail.append(slot(archive?'Oct 3':'Recent',archive?'October 3 poll':'Latest four weeks',()=>update({round:0}),q.round===0));
 if(prior)rail.append(slot(archive?'Nov 1':'Prior',archive?'November 1 poll':'Previous four weeks',()=>update({round:1}),q.round===1));
 rail.append(slot('Vote','Reported vote',()=>update({round:2}),q.round===2),
  slot(q.more?'Hide data':'Details','Show or hide the figures • M',more,q.more));
 if(order.length>1){
  const next=order[(order.indexOf(q.type)+1)%order.length];
  rail.append(slot(shortOffice(next)+' ›',office(next)+' • Switch office',()=>change(next),false,'s26-label'));
 }
 if(pages>1)rail.append(slot('‹ Prev','Previous group • [',()=>step(-1)),slot('Next ›','Next group • ]',()=>step(1)));
 rail.append(div('rail-push26'));
 if(!archive&&q.focus!=null)rail.append(slot('Polls','Open these polls',()=>a.openSurvey(list[q.focus].r.id)));
 rail.append(slot('Surveys','Back to polling • R',back,false,'s26-label'),
  button('s26-select return26','Return to the map • Esc',a.closePanel,icon('close',17),span('','Back')));
 pane.append(box,rail);
 pane.goBack=()=>{if(q.focus!=null){highlight(q.focus);return true}return false};
 pane.controlKey=e=>{
  if(e.ctrlKey||e.shiftKey||e.altKey)return false;
  const k=e.key.toLowerCase();
  if(k==='arrowright'||k==='arrowleft')move(k==='arrowleft'?-1:1);
  else if(k==='arrowup'||k==='arrowdown'){
   const d=k==='arrowup'?-1:1;
   update({focus:q.focus==null?d>0?0:list.length-1:(q.focus+d+list.length)%list.length});
  }else if(k==='enter'&&q.focus!=null&&!a.focusOnButton())enter(q.focus);
  else if(k==='m')more();
  else if(k==='r')back();
  else if(k==='['||k===']')step(k==='['?-1:1);
  else return false;
  return true;
 };
 return pane;
}
module.exports={keyRaces,ranks,leads,pool,suitable,five};
