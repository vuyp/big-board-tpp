'use strict';
const {atlas}=require('./map');
const {div,span,button,icon,svg,flexText,clip,fmt,add}=require('./ui');
const {seating}=require('./senate');
const {president,sum,clock,displayPct,chamber}=require('./results');
const {names,ids,office}=require('./names');
const {lockup,wordmark,hue,flag,year26}=require('./look');
const {officesOf,penKeys}=require('./scoreboard');
const {houseNumbers}=require('./raceview');
const zero=n=>String(n).padStart(2,'0');

function thumbMap(v,t){
 const active=new Map();
 for(const r of v.frame.groups.get(t)||[]){
  if(r.party&&r.party!==v.party)continue;
  const key=r.win?.party;
  if(active.has(r.state)&&active.get(r.state)!==key)active.set(r.state,null);
  else active.set(r.state,key);
 }
 const art=svg('svg',{viewBox:atlas.b.join(' '),class:'landing-map26','aria-hidden':'true'});
 for(const code of ids){
  const s=atlas.states[code];
  art.append(svg('path',{d:s.d,fill:active.has(code)?hue[active.get(code)]||'#ffcd32':'#46536a',stroke:'#283656','stroke-width':6,'stroke-linejoin':'round','fill-rule':'evenodd'}));
 }
 return art;
}
function keyTile(label,cls,go,...items){
 return button('landing-tile26 '+cls,label,go,...items);
}
function title(label){return flexText(label,'landing-title26 center')}
function tallyTile(v,a,type,prior=false){
 const f=v.frame,rows=f.groups.get(type).filter(r=>!r.party);
 let left=0,right=0,k='Scoreboard';
 if(type==='president'){
  const totals=president(rows);
  left=sum(totals.cs,c=>c.party==='D'?c.ev:0);right=sum(totals.cs,c=>c.party==='R'?c.ev:0);
  k='Electoral votes';
 }else{
  const totals=houseNumbers(rows,f.hold);
  const pre=prior&&totals.unknown===0&&type==='usHouse';
  left=pre?totals.prior.D:totals.D;right=pre?totals.prior.R:totals.R;
  // The landing tile uses the seated House on election eve. The slate
  // above the tracker uses projected winners instead.
  if(prior&&type==='usHouse'&&f.settings.midterms&&!f.settings.runoff){left=214;right=219}
  if(f.settings.runoff){left=totals.D;right=totals.R}
 }
 const key=type==='president'?'Popular vote':office(type)+' scoreboard';
 const go=type==='president'?()=>a.showNational('president'):()=>a.score(type);
 const bar=div('landing-seats26',...['D','R'].map((p,i)=>div('landing-pair26 '+p,span('lp-party26',p),flexText(String(i?right:left),'lp-count26 center'))));
 return keyTile(key,'score-tile26',go,title(k),div('score-thumb26',bar),flexText(office(type),'landing-footer26 center'));
}
function seatTile(v,a){
 const f=v.frame,rows=f.groups.get('usSenate').filter(r=>!r.party);
 const cnt=chamber('usSenate',rows,f.hold);
 const dots=seating(cnt,true);
 dots.setAttribute('viewBox','0 0 376 195');
 const d=cnt.parties.find(x=>x.party==='D')?.seats||0,r=cnt.parties.find(x=>x.party==='R')?.seats||0;
 const i=cnt.parties.find(x=>x.party==='I')?.seats||0;
 const base=div('stake-tile26',span('stake-label26','At stake'),span('stake-value26',rows.length),dots);
 const tally=div('stake-totals26',span('D','Dem '+d),i?span('I','I '+i):null,span('R','Rep '+r));
 return keyTile('Senate • What if?','what-tile26',()=>a.panel('senate'),title('Senate: What if'),base,tally);
}
function flipTimer(f,opening=0){
 // The first general-election poll close was at 6 PM Eastern.
 // Beyond 99 hours, use a dated clock instead of wrapping the digits.
 if(f.settings.replay&&(f.settings.runoff||f.t>=10000)){
  const [time,zone]=f.settings.nightClock(f.t).split(' ');
  const [h,m]=time.split(':');
  return {label:f.settings.nightDate(f.t)+' • Replay',values:[h.padStart(2,'0'),m],units:[zone,'Eastern'],split:':'};
 }
 if(f.mode==='archive'){
  const date=new Date(Date.UTC(f.year,10,1));const day=2+((8-date.getUTCDay())%7);
  return {label:f.settings.midterms?'Election day • Replay':'Election day',values:['11',zero(day)],units:['Month','Day'],split:'/'};
 }
 const origin=Math.min(...f.races.filter(r=>!r.extra&&Number.isFinite(r.start)).map(r=>r.start));
 const time=f.settings.replay?(opening?-opening:Math.round(f.t*36)):Math.round((f.t-(Number.isFinite(origin)?origin:0))*36);
 const past=time>=0,sec=Math.abs(time);
 const length=past||sec>=6000?60:1;
 const caption=past?'Since polls closed':'Election day polls close in';
 return {label:caption,values:[zero(Math.floor(sec/(length*60))),zero(Math.floor(sec/length)%60)],units:length===1?['Minutes','Seconds']:['Hours','Minutes'],split:':'};
}
function clockTile(v,a){
 const {frame:f}=v,archive=f.mode==='archive';
 if(f.settings.simulator){
  const p=f.settings.simulator.primary;
  return keyTile(p?'Delegate tracker • N':'Modelled count • T','fallback26',p?()=>a.panel('nomination'):a.replay.go,title(p?'Primaries':'Simulator'),div('mini-action26',icon(p?'check':'clock',95,2.3)),flexText(p?'Delegates':f.done?'Watch election night':f.settings.date,'landing-footer26 center'));
 }
 const {label,units,values,split}=flipTimer(f,a.replay.pre());
 const timer=div('split26');
 for(const i of [0,1]){
  if(i)timer.append(span('time-colon26',split));
  timer.append(div('piece26',div('digits26',...[...values[i]].map(n=>span('flipe26',n))),span('under26',units[i])));
 }
 return keyTile(f.settings.preRoll?'Skip to the first poll closing • T':f.settings.midterms?'2026 election night replay • T':archive?'Choose an election year':'Poll closings and playback • T','clock-tile26',f.settings.midterms?a.replay.go:archive?()=>a.panel('years'):()=>a.panel('clock'),
  flexText(label,'landing-timer-title26 center'),timer);
}
function roadTile(v,a){
 const threshold=president(v.frame.groups.get('president')).threshold;
 return keyTile('Electoral votes • What if?','road-tile26',()=>{a.closePanel();if(!v.road)a.road()},title('President: What if'),
  div('to-road26',flexText('Road to','center'),span('',threshold)),flexText('Electoral votes','landing-footer26 center'));
}
function pollTile(v,a){
 const f=v.frame;
 if(f.settings.simulator?.done)return keyTile('Vote by party • Shift+E','poll-tile26',()=>a.panel('voters'),div('poll-lock26',div('crest26',span('hair26'),wordmark(),span('hair26')),div('text-poll26',flag(),flexText('Voters','pl-t26'))));
 const showSurvey=f.settings.midterms&&f.settings.replay&&!f.settings.runoff;
 const exits=!!f.settings.exitPoll?.(null);
 const tracker=!f.settings.reference&&!exits&&f.races.some(r=>r.survey);
 const polls=tracker||showSurvey||f.settings.nationalPoll||exits;
 const go=()=>tracker?a.openSurvey():a.panel(showSurvey?'pollPreview':f.settings.nationalPoll?'polling':polls?'exitpoll':'stats');
 return keyTile(polls?'Polling and voter groups':'Vote analysis','poll-tile26',go,
  div('poll-lock26',div('crest26',span('hair26'),wordmark(),span('hair26')),div('text-poll26',flag(),flexText(polls?'Polling':'Analysis','pl-t26'))));
}
function fallback(v,a,find){
 return keyTile(find?'Open race finder':'View race calls','fallback26',()=>a.panel(find?'find':'calls'),
  title(find?'Races of interest':'Results'),div('mini-action26',icon(find?'search':'check',99,2.3)),
  flexText(find?'Find a race':'Race calls','landing-footer26 center'));
}
function gallery26(v,a){
 const f=v.frame,offices=officesOf(f);
 const senate=offices.includes('usSenate'),house=offices.includes('usHouse');
 const type=v.hasPres?'president':senate?'usSenate':f.types[0];
 const shell=div('suite26 landing26');
 const grid=div('landing-rows26');
 const main=keyTile('Decision '+f.year+' • '+office(type),'landing-map-tile26',()=>a.showNational(type),title('Decision '+f.year),thumbMap(v,type),
  flexText(f.year+' '+office(type),'landing-footer26 center'));
 const center=button('landing-brand26','Return to board • G',a.closePanel,lockup(f.year));
 const poll=f.settings.runoff?keyTile('Return to November results','action-thumb26',a.replay.finish,title('November 3'),div('mini-action26',icon('back',103)),flexText('Midterms','landing-footer26 center')):pollTile(v,a);
 const first=div('landing-line26',main,center,poll);
 const next=house?tallyTile(v,a,'usHouse',true):v.hasPres?tallyTile(v,a,'president'):offices.length?tallyTile(v,a,offices[0]):fallback(v,a,false);
 const second=div('landing-line26',next,senate?seatTile(v,a):v.hasPres?roadTile(v,a):fallback(v,a,true),clockTile(v,a));
 grid.append(first,second);
 const exit=button('return-gallery26 panel-close','Back to election • Esc',a.closePanel,icon('close',24));
 const more=button('landing-more26','More boards • Right arrow',()=>a.panel('moreBoards'),icon('right',27,2.8));
 shell.append(grid,exit,more);
 if(f.settings.preRoll){
  const digits=shell.querySelectorAll('.flipe26');
  shell.tickCountdown=seconds=>{
   const text=zero(Math.floor(seconds/60))+zero(seconds%60);
   for(const [i,node] of digits.entries())if(node.textContent!==text[i])node.textContent=text[i];
  };
 }
 shell.controlKey=e=>{if(e.key==='ArrowRight'){a.panel('moreBoards');return true}return false};
 return shell;
}
module.exports={gallery26,flipTimer,thumbMap};

function moreBoards26(v,a){
 const f=v.frame;
 const shell=div('suite26 landing26 secondary-boards26');
 const grid=div('landing-rows26');
 const first=div('landing-line26'),last=div('landing-line26');
 const theme=(name,go,header,body,foot,cls='')=>keyTile(name,'action-thumb26 '+cls,go,title(header),body,flexText(foot,'landing-footer26 center'));
 const artwork=key=>div('mini-action26',icon(key,102,1.65));
 const preferred=['usHouse','usSenate','governor','president'];
 const seats=preferred.filter(t=>f.groups.has(t)).slice(0,3);
 const votes=seats.map(type=>f.groups.get(type));
 for(const [i,type] of seats.entries()){
  const rows=votes[i];
  const primary=rows.every(r=>r.party);
  const source=primary?{...v,party:rows.some(r=>r.party===v.party)?v.party:rows[0].party}:v;
  const heading=office(type);
  if(!primary&&type==='usHouse'){
   const t=tallyTile(v,a,type);
   t.title='House at this hour';t.setAttribute('aria-label',t.title);
   t.firstElementChild.replaceWith(title(heading));
   t.lastElementChild.replaceWith(flexText('At this hour','landing-footer26 center'));
   first.append(t);
  }else{
   const count=primary?rows.filter(r=>r.party===source.party).length:rows.length;
   const tail=type==='president'?'Electoral map':count+' '+(count===1?'race':'races')+(primary?' • '+({D:'Dem',R:'GOP',N:'Open'}[source.party]||source.party)+' Primary':'');
   first.append(theme(heading+' map',()=>a.showNational(type),heading,thumbMap(source,type),tail));
  }
 }
 if(first.children.length<3)first.append(theme('Select a race',()=>a.panel('races'),'On the ballot',
   div('extra-num26',span('',f.races.length)),f.types.length+(f.types.length===1?' office':' offices')));
 if(first.children.length<3)first.append(fallback(v,a,true));
 if(first.children.length<3)first.append(fallback(v,a,false));
 const roster=f.settings.leaders?.();
 const capital=div('mini-action26 capitol-thumb26');
 capital.style.backgroundImage='url("'+require('../data/capitol.json').photo+'")';
 first.append(roster?.length?theme('Congressional leadership',()=>a.panel('leadership'),'Congress',capital,'Leadership'):
  f.mode==='archive'?theme('Election archive',()=>a.panel('years'),'Election',capital,'Archive'):
  theme('Other contests',()=>a.panel('races'),'Other races',capital,'On the ballot'));
 if(v.hasPres){
  last.append(roadTile(v,a));
  if(f.settings.nomination){
   const nomination=div('mini-action26 extra-logos26',span('D','D'),span('R','R'));
   last.append(theme('Race to nomination',()=>a.panel('nomination'),'Primaries',nomination,'Nomination'));
  }else{
   last.append(theme('Battleground states • W',()=>{a.closePanel();if(!v.road||!v.road.wide)a.battle();else v.road.setBase('battle')},
    'Battlegrounds',thumbMap(v,'president'),'Road to '+president(f.groups.get('president')).threshold));
  }
 }else if(officesOf(f).includes('usHouse')){
  const house=f.groups.get('usHouse');
  const short=house.filter(r=>r.battleground&&!r.party).sort((a,b)=>a.state.localeCompare(b.state));
  const tiny=div('list-thumb26');
  for(const r of (short.length>=12?short:house).slice(0,12)){
   const tile=div('tiny-seat26',span('',r.state),span('',r.district||''));
   tile.style.setProperty('--prior',hue[r.priorParty]||hue.I);
   if(r.win)tile.style.setProperty('--fill',hue[r.win.party]);
   tiny.append(tile);
  }
  last.append(theme('House lists • J',()=>a.openLists('dem',true),'House lists',tiny,'Targets & flips'));
  if(f.settings.midterms){
   const state='TX';
   const art=svg('svg',{viewBox:atlas.states[state].b.join(' '),class:'lines-thumb26','aria-hidden':'true'});
   for(const shape of f.districts(state).districts){
    const seat=house.find(r=>r.state===state&&r.district===shape.number);
    art.append(svg('path',{d:shape.d,fill:seat?.redrawn?'#ffcc34':'#718398',stroke:'#24395c','stroke-width':1.8,'fill-rule':'evenodd'}));
   }
   last.append(theme('Redistricting • Z',()=>a.lines(v.race),'Redistricting',art,house.filter(r=>r.redrawn).length+' districts'));
  }else last.append(theme('Closest House races',()=>a.score('usHouse','close'),'Close races',artwork('stat'),'House'));
 }else{
  last.append(theme('View race calls',()=>a.panel('calls'),'Results',artwork('check'),'Race calls'));
  last.append(theme('Election statistics',()=>a.panel('stats'),'Analysis',artwork('stat'),'Vote totals'));
 }
 const type=(v.races.some(r=>r.hasCounties)&&!v.primary?v.type:null)||preferred.find(t=>f.groups.get(t)?.some(r=>r.hasCounties&&!r.party));
 if(type){
  last.append(theme('County map',()=>a.showNational(type,true),'County map',thumbMap(v,type),office(type)));
 }else last.append(theme('Results in other contests',()=>a.panel('races'),'Races',artwork('menu'),'Choose an office'));
 if(v.state&&require('./place').profile(v)){
  const place=require('./place').profile(v);
  last.append(theme('About this place • A',()=>{a.closePanel();a.showPlace()},'Population',div('extra-num26 place-mini26',flexText(fmt(place.row[0]),'center')),v.county&&place.level==='local'?place.sub:place.title));
 }else if(f.settings.runoff){
  last.append(theme('Louisiana runoff for the House',()=>a.runoff(),'December 12',div('extra-num26',span('','LA')),'Runoff results'));
 }else if(f.settings.midterms){
  const bangor=f.groups.get('usHouse').find(x=>x.ref==='ME-02');
  const art=svg('svg',{viewBox:atlas.states.ME.b.join(' '),class:'lines-thumb26'});
  const group=f.settings.municipal(bangor),items=new Map(group.rows.map(q=>[q.id,q]));
  for(const q of group.shapes)art.append(svg('path',{d:q.d,fill:hue[items.get(q.k)?.lead?.party]||'#8190a2',stroke:'#1b3654','stroke-width':.31}));
  last.append(theme('Maine towns • Bangor',()=>{a.choose(bangor,'2301902795');a.goToYear(0);if(v.dual)a.showPlace()},
   'Maine',art,'Town results'));
 }else if(f.mode==='archive')last.append(theme('Board controls',a.help,'Controls',artwork('menu'),'Settings'));
 else last.append(theme('Explore returns',()=>a.panel('find'),'Find a race',artwork('search'),office(v.type)));
 grid.append(first,last);
 const exit=button('return-gallery26 panel-close','Return to the map',a.closePanel,icon('close',24));
 const back=button('landing-more26 prev-boards26','Back to main gallery',()=>a.panel('gallery'),icon('left',27,2.8));
 shell.append(grid,exit,back);
 shell.controlKey=e=>{if(e.key==='ArrowLeft'){a.panel('gallery');return true}return false};
 return shell;
}
module.exports.moreBoards26=moreBoards26;
