'use strict';
/*
 * Independent left-hand race display. Keep only the identifiers, never
 * a copy of the vote. Each update resolves both screens at one time,
 * including a rewind of the count or a correction to a projected winner.
 */
const {names,shortCounty,office}=require('./names');
const {displayPct}=require('./results');
const {div,span,button,svg,flexText,fitAll,icon,fmt}=require('./ui');
const {tone,tick,digits,printRace}=require('./look');
const {shortOffice,sideHeading}=require('./raceview');
const {caption}=require('./watch');
const {options,velocityBoard}=require('./velocity');
const {countMonitor}=require('./monitors');
const {methodReport,methodsBoard}=require('./methods');
const {profile,placeBoard}=require('./place');
const {elections,comparableMargin}=require('./comparison');
const {links,crossingBoard}=require('./crossings');

function scope(f){
 return [f.settings.reference?'ref':f.settings.simulator?'sim':'game',f.year,f.week,!!f.settings.runoff].join('/');
}
function locate(v){
 const r=v.race;
 if(!r?.id||!r.state||v.overview||v.road||!v.frame.groups.get(r.type)?.some(q=>q.id===r.id))return null;
 const county=v.county||null;
 return {election:scope(v.frame),id:r.id,type:r.type,state:r.state,party:r.party||null,
  county,towns:!!v.towns,description:caption(r)+(county&&v.shown?.id===county?' • '+shortCounty(v.shown.name):'')};
}
function resolve(where,f){
 if(!where||where.election!==scope(f))return null;
 const {type,state,party,county}=where;
 const races=(f.groups.get(type)||[]).filter(r=>(r.party||null)===party);
 const stateRaces=races.filter(r=>r.state===state);
 const race=stateRaces.find(r=>r.id===where.id);
 if(!race)return null;
 const towns=where.towns&&race.hasTowns?f.settings.municipal?.(race):null;
 const locals=new Map((towns?towns.rows:f.counties(race)).map(x=>[x.id,x]));
 const shown=county?locals.get(county):race;
 const hist=shown?elections(f,race,county,true):[];
 return {frame:f,races,type,state,party,stateRaces,race,primary:!!party,locals,shown,hist,towns,county,
  newLook:true,decision:true,dual:true,overview:false,detail:!!county,districtView:false,sheet:false,road:null,picked:county};
}
function description(v){
 const r=v.race;
 const place=v.county&&v.shown?shortCounty(v.shown.name):r.localName||names[r.state]||r.state;
 const name=shortOffice(r.type)+(r.district!=null||v.county?' '+printRace(r):'')+
  (r.party?' • '+(r.party==='N'?'Open':r.party==='R'?'GOP':'Dem')+' primary':r.extra?' • Special':r.stage==='runoff'?' • Runoff':'');
 return [place,name+(v.shown?.estimated?(v.shown.part?' • Part est.':' • Est.'):v.shown?.part?(v.shown.unmapped?' • Off map':' • Part'):'')];
}
function resultStatus(v){
 const x=v.shown,f=v.frame;
 if(!x||v.race.interrupted)return 'Report unavailable';
 if(v.county&&v.race.callOnly)return 'No local report';
 if(!v.county){
  if(x.status==='runoff')return 'Runoff';
  if(x.advancing?.length)return 'Advancing';
  if(x.win)return x.unopposed?'Unopposed':x.multi?'Winners':f.mode==='archive'||f.settings.simulator?.done||x.november?'Winner':'Projected winner';
  if(x.withdrawn)return 'Projection withdrawn';
  if(x.status==='close')return 'Too close to call';
  if(x.rankedRound)return 'Round '+x.rankedRound;
  if(x.status==='recount')return 'Recount';
 }
 return !x.total?'Awaiting results':!x.gap&&x.cs.length>1?'Tied':x.done?'Count complete':v.county?'Local vote':'Not yet called';
}
function difference(p){
 return Math.abs(p)<.05?'Even':(p>0?'D':'R')+'+'+Math.abs(p).toFixed(1);
}
function summary(v,a,change){
 const r=v.shown,[place,title]=description(v);
 const board=div('pack26 focus-race26',sideHeading(v,place,title,change));
 if(!r){board.append(div('focus-wait26','No local report yet'));return board}
 board.dataset.total=String(r.total);
 const source=()=>a.panel('stats');
 const meter=button('focus-meter26','Open '+place+' on the main display',source,
  flexText(resultStatus(v),'focus-status26'),
  r.unknownPct||r.unopposed&&!r.total?null:span('focus-count26',displayPct(r.counted,r.done)+'% in'));
 const fill=div('focus-fill26');fill.style.width=100*Math.max(0,Math.min(1,r.done?1:r.counted||0))+'%';
 const stack=div('focus-stack26 scroll26');
 const list=r.total?r.sorted:r.cs;
 const items=list.slice();
 if(r.other)items.push({other:true,name:'All others',last:'All others',v:r.other,party:'I'});
 stack.style.setProperty('--rows',String(Math.min(4,Math.max(items.length,2))));
 for(const c of items){
  const selected=!v.county&&(c.i===r.win?.i&&!c.other||r.advancing?.includes(c.i)||r.multi?.includes(c.i));
  const family=c.last||c.name;
  const first=c.name.endsWith(' '+family)?c.name.slice(0,-family.length).trim():'';
  const label=div('focus-name26');
  if(selected||c.inc&&!v.county)label.append(div('focus-inc26',selected?tick():null,span('',selected&&r.gain?'+Flip':c.inc&&!v.county?'Incumbent':'')));
  if(first)label.append(flexText(first,'focus-first26'));
  label.append(flexText(family,'focus-family26'));
  const info=div('focus-figures26');
  if(r.total)info.append(div('focus-share26',span('',digits(c.v,r.total)),span('','%')),flexText(fmt(c.v),'focus-vote26'));
  const open=button('focus-cand26'+(selected?' won26':''),c.name+' • Show result',source,
   c.other?null:div('focus-photo26',a.face(c)),label,info);
  if(c.other)open.classList.add('aggregate26');
  open.style.setProperty('--party',tone(c,v.party));stack.append(open);
 }
 const total=button('focus-total26','Open this result',source,div('focus-kpi26',span('','Votes counted'),flexText(fmt(r.total))),
   div('focus-kpi26',span('','Difference'),flexText(!r.multi&&!r.partialMargin&&!r.partialChoices&&r.total&&r.cs.length>1?fmt(r.gap):'—')));
 board.append(meter,div('focus-rule26',fill),stack,total);
 // Each shift compares two parties over the same area. A district's
 // fragment cannot inherit the presidential margin of its whole county.
 const pair=q=>['D','R'].every(p=>q.cs.filter(c=>c.party===p).length===1);
 const margin=!v.party&&pair(r)?comparableMargin(r):null;
 const prior=v.hist.find(q=>q.total&&pair(q)&&(!r.part||q.portion||q.firstRound)&&comparableMargin(q)!=null);
 const previous=prior?comparableMargin(prior):null;
 if(margin!=null&&previous!=null){
  const line=button('focus-shift26','Compare with '+prior.year+' '+office(prior.type),()=>a.goToYear(v.hist.indexOf(prior)));
  for(const [name,x] of [[prior.year+' '+shortOffice(prior.type),previous],[v.frame.year+' margin',margin],['Shift',margin-previous]]){
   const val=div('focus-trend26',flexText(name,'center'),flexText(difference(x),'center'));
   if(Math.abs(x)>=.05)val.classList.add(x>0?'D':'R');
   line.append(val);
  }
  board.append(line);
 }
 return board;
}

function anchor(beside,menu,redraw){
 let held=null,mode='focus',context=null,book={};
 function clear(){held=null;context=null;mode='focus';book={};beside.classList.remove('holding-seat26')}
 function restore(item){
  clear();
  if(item?.place){held={...item.place};mode=item.mode||'focus'}
 }
 function snapshot(){return held?{place:{...held},mode}:null}
 function toggle(candidate,a){
  menu.hide();
  if(held){clear();redraw();return true}
  const spot=locate(candidate);
  if(!spot){a.alert('Choose a race or a local result to hold on the left');return false}
  held=spot;mode='focus';redraw();return true;
 }
 function choose(key){mode=key;redraw()}
 function show(v,a,tickOnly){
  const q=resolve(held,v.frame);
  if(!q){clear();return false}
  const open=(k=q.county)=>{
   a.clearLists(false);
   a.choose(q.race,k);
  };
  const actions={...a,session:book,choose:(r,k)=>open(k||null),selectCounty:k=>open(k),unpick:()=>open(null),
   panel:(name,arg)=>{open();a.panel(name,arg)},
   render:redraw,remaining:()=>{open();if(!a.current().volume)a.remaining()},
   goToYear:i=>{open();const target=q.hist[i];const n=a.current().hist.findIndex(t=>target&&t.year===target.year&&t.type===target.type);if(n>=0)a.goToYear(n)}
  };
  const choices=['focus'];
  if(q.shown){
   if(options(q).length)choices.push('velocity');
   if(q.locals.size&&!q.race.rankedRound)choices.push('count');
   if(methodReport(q))choices.push('methods');
   if(links(q))choices.push('crossings');
   if(profile(q))choices.push('place');
  }
  if(!choices.includes(mode))mode='focus';
  const signature=[held.id,held.county,mode].join('|');
  const scroll=signature===context?beside.querySelector('.scroll26')?.scrollTop||0:0;
  context=signature;
  const next=()=>choose(choices[(choices.indexOf(mode)+1)%choices.length]);
  const page=mode==='velocity'?velocityBoard(q,actions,next):
   mode==='count'?countMonitor(q,actions,next):
   mode==='methods'?methodsBoard(q,actions,next):
   mode==='crossings'?crossingBoard(q,actions,next):
   mode==='place'?placeBoard(q,actions,next):summary(q,actions,next);
  const target=locate(v);
  const different=!!target&&(target.id!==held.id||target.county!==held.county);
  const swap=()=>{
   if(different){held=target;mode='focus';book={}}
   open();
  };
  const arrows=svg('svg',{viewBox:'0 0 32 26',width:30,height:26,'aria-hidden':'true'},svg('path',{d:'M2 7H28L21 1M30 19H4L11 25',fill:'none',stroke:'currentColor','stroke-width':3.6}));
  const main=button('hold-swap26',different?'Swap this race with the main map':'Open '+held.description+' on the map',swap,different?arrows:icon('right',26,3),span('',different?'Swap':'On map'));
  const pick=button('hold-page26','Choose a page • Shift+J',a.monitorMenu,icon('menu',25,3),span('',(choices.indexOf(mode)+1)+' / '+choices.length));
  const end=button('hold-close26','Release this result • Shift+K',()=>toggle(v,a),span('','Release'),icon('close',24,3));
  const foot=div('hold-foot26',pick,main,end);
  beside.classList.add('holding-seat26');
  beside.dataset.mode='anchor';
  const wrap=div('anchor26',page,foot);wrap.dataset.race=held.id;wrap.dataset.county=held.county||'';wrap.dataset.page=mode;
  beside.replaceChildren(wrap);fitAll(beside);
  const body=beside.querySelector('.scroll26');if(body)body.scrollTop=scroll;
  menu.update(q,choices,mode,{active:true,label:held.description,toggle:()=>toggle(v,a)});
  return true;
 }
 return {active:()=>!!held,clear,toggle,restore,snapshot,choose,show};
}
module.exports={locate,resolve,anchor};
