'use strict';
const {office,names}=require('./names');
const {clock}=require('./results');
const {rail26}=require('./rail26');
const {playback}=require('./replay');
const {div,button,span,add,flexText,icon,peacock,clip,colors}=require('./ui');
function railView(v,a){
 if(v.newLook)return rail26(v,a);
 const {frame:f,road,primary,race,state,type}=v;
 const out=div('rail');
 const leave=a.standalone?'Board gallery • B':'Return to the game • B';
 const btn=(title,text,fn,active=false,cls='')=>{
  const b=button('rail-key '+cls+(active?' selected':''),title,fn,typeof text==='string'?flexText(text,'rail-text'):text);
  if(active)b.setAttribute('aria-pressed','true');
  return b;
 };
 const grid=(...items)=>div('rail-group',items);
 const more=(title='More races')=>btn(title,icon('plus',20),()=>a.panel('races'),false,'more');
 const mode=(name,t)=>btn(t,t,()=>a.mode(name),v.mapMode===name,'mode');
 const line=span('pen-line');line.style.background=a.pen.cfg.color;
 const paint=btn('Draw on the board • P',div('pen-icon',icon('pen',16),line),a.pen.toggle,a.pen.active(),'pencil');
 const brand=button('network','Board gallery • G',()=>a.panel('gallery'),peacock());
 out.append(brand,grid(paint,btn(leave,div('game-link',a.standalone?'Boards':'Game',icon(a.standalone?'menu':'exit',13)),a.exit,false,'game-key')));
 if(road){
  const item=road.last;
  const chosen=road.races.find(r=>r.state===item);
  out.append(grid(btn('Back to election-night results',f.mode==='archive'?'Back':'Results',a.road,false,'main-key')));
  const base=grid(btn(f.settings.reference?'Use certified election outcomes':'Use live calls',f.mode==='archive'?'Results':'Tonight',()=>road.setBase('live'),road.base==='live'),btn('Use current vote leaders','Leaders',()=>road.setBase('leads'),road.base==='leads'),btn('Start with all states unassigned','Blank',()=>road.setBase('blank'),road.base==='blank'));
  if(f.history(road.races[0],null,f.year).some(x=>x.type==='president'))base.append(btn('Use last presidential election','Last vote',()=>road.setBase('previous'),road.base==='previous'));
  base.append(btn('Leave battleground states open','Swing',()=>road.setBase('battle'),road.base==='battle'));
  const tool=grid(...road.parties.map((c,i)=>btn('Assign '+c.name,c.last,()=>road.selectBrush(road.brush===i?null:i),road.brush===i,c.party+'-key')),
   btn('Unassign states','Clear',()=>road.selectBrush(road.brush===-1?null:-1),road.brush===-1),
   btn('Show electoral votes','# Votes',road.toggleEV,road.showEV));
  const undo=btn('Undo last change',div('game-link',icon('undo',15),'Undo'),road.restore);undo.disabled=!road.canUndo;
  out.append(base,tool,grid(btn('Toggle map and totals • W',road.wide?'Totals':'Full map',road.toggleWide,road.wide),undo,btn('Return to current results','Reset',road.reset),btn('Allocate individual electors','Split EV',()=>a.panel('split',chosen?.state||'ME'))));
  const saved=grid(btn('Save this scenario until you leave the board','Save',road.record));
  if(road.canRecall)saved.append(btn('Recall saved map','Recall',road.recall));
  out.append(saved);
 }else{
  const main=grid(btn('Change office',''+office(type),()=>a.panel('races'),true,'main-key'));
  if(state)main.append(btn('United States • Home',div('game-link',icon('left',14,3),'USA'),a.national,false,'usa-key'));
  if(v.parties.length>1)for(const p of v.parties)main.append(btn(p?'Show '+p+' primary':'Show general elections',p?({D:'Dem',R:'GOP',N:'All'})[p]:'Gen',()=>a.setParty(p),v.party===p,p?p+'-key':'general-key'));
  out.append(main);
  const history=grid(btn('Current count',String(f.year),()=>{if(v.historyCount)a.goToYear(-1);else if(f.mode==='archive')a.panel('years');else a.panel('clock')},true,'current-year'));
  if(state){
   const counts=new Set();
   for(const [i,x] of v.hist.slice(0,3).entries()){
    const label=String(x.year)+(counts.has(x.year)?' P':'');counts.add(x.year);
    history.append(btn('Compare with '+x.year+' '+office(x.type),label,()=>a.goToYear(i),v.historyCount>i,'year-key'));
   }
   if(v.hist.length>3)history.append(btn('All comparisons','More',()=>a.panel('history'),false,'fine'));
  }else if(f.mode==='archive'){
   for(const y of (f.settings.yearsFor?.(v.type)||f.settings.years||[]).filter(y=>y!==f.year).slice(0,2))history.append(btn('View '+y+' results',String(y),()=>a.showYear(y),false,'year-key'));
   history.append(btn('Election archive','More',()=>a.panel('years'),false,'fine'));
  }
  out.append(history);
  const options=grid(btn('Race statistics • S','Stats',()=>a.panel('stats')),btn('Select a race or county • F','Find',()=>a.panel('find')));
  if(!primary&&type==='president'&&!state)options.append(btn('Toggle Electoral College and popular vote',v.popular?'Electoral':'Pop vote',a.togglePopular,v.popular,'fine'));
  if(!state&&v.races.some(r=>r.hasCounties))options.append(btn('National county map • M',v.nationMap?'States':'Counties',()=>a.counties(),!!v.nationMap,'mode'));
  if(f.mode!=='archive')options.append(mode('in','% In'));
  if(state&&(race?.hasCounties||v.districtView)||!state&&v.races.length){
   if(!state&&!v.nationMap&&f.mode!=='archive')options.append(mode('lead','Leaders'));
   if((state&&(race?.hasCounties||v.districtView))||(!state&&v.races.length<=51&&!primary))options.append(mode('margin','Margin'));
   if((!state&&v.races.length<=51&&(!f.settings.years||f.settings.years.some(y=>y<f.year))||state&&v.hist.length)&&!primary)options.append(mode('shift','Shift'));
  }
  if(state&&(race?.hasCounties||v.districtView))options.append(btn('City labels','Cities',a.toggleCities,a.settings.cities&&!a.settings.labels,'mode'));
  if(v.mapMode!=='call')options.append(btn('Restore standard map','Normal',()=>a.mode('call'),false,'return-mode'));
  out.append(options);
  if(v.hasPres){
   const extras=grid(btn('Road to 270 • R','Road to '+(v.national?.threshold||270),a.road,false,'to-270'));
   if(f.settings.nomination&&type==='president')extras.append(btn('Race to nomination • N','Delegates',()=>a.panel('nomination'),false,'fine'));
   out.append(extras);
  }
  const raceGrid=grid();
  for(const t of ['president','usSenate','governor','usHouse']){
   if(t===type||!f.groups.has(t))continue;
   raceGrid.append(btn('Show '+office(t),office(t),()=>a.selectType(t),false,'race-key'));
  }
  raceGrid.append(more());out.append(raceGrid);
 }
 if(f.settings.simulator?.done)out.append(grid(btn('Explore voter groups • Shift+E','Voters',()=>a.panel('voters'))));
 if(a.replay?.model)out.append(grid(btn('Modelled count • T','Watch',a.replay.go,false,'replay-key26')));
 else if(a.replay?.available())out.append(grid(btn('2026 election night replay • T',f.settings.replay?'Replay clock':'Replay',a.replay.go,false,'replay-key26')));
 const finish=f.t>=f.max&&a.play?.canFinish?.();
 out.append(grid(finish?btn('Finish election night','Finish',()=>a.panel('finish'),false,'finish'):btn('Time and playback controls • T',div('game-link',icon('clock',14,2.5),f.mode==='archive'?'Years':'Time'),f.mode==='archive'?()=>a.panel('years'):()=>a.panel('clock'),false,'fine'),
  btn('Controls and options • H','Help',a.help,false,'fine')));
 return out;
}
function transport(v,a){
 const {frame:f,road}=v;
 if(f.settings.replay||a.replay.model&&a.replay.active())return playback(a);
 if(f.settings.simulator){
  const bar=div('transport');
  bar.append(button('return-game','Return to the simulator • B',a.exit,icon('back',22,2.4),'Game',span('keycap','B')),
   button('now','Simulator information',()=>a.panel('clock'),'Simulator'));
  if(a.replay.model)bar.append(button('take-night26','Watch the modelled count • Space',a.replay.toggle,icon('play',18),'Watch election night'));
  if(f.settings.nomination)bar.append(button('take-night26','Delegates to date • N',()=>a.panel('nomination'),'Delegates'));
  bar.append(button('transport-text','Explore voter groups • Shift+E',()=>a.panel('voters'),'Vote by party'),button('control','Race finder • F',()=>a.panel('find'),icon('search',22)),button('transport-text','Controls • H',a.help,'Help'));
  return bar;
 }
 if(a.review?.active())return require('./review').transport(v,a);
 const bar=div('transport');
 const player=a.play;
 const control=(title,iconName,fn,cls='')=>button('control '+cls,title,fn,icon(iconName,22,2.5));
 bar.append(button('return-game',a.standalone?'Board gallery • B':'Return to standard view • B',a.exit,icon(a.standalone?'menu':'back',22,2.4),a.standalone?'Boards':'Game',span('keycap','B')));
 if(player){
  const active=player.selected();
  const now=button('now','Election timeline',()=>a.panel('clock'),clock(f.t,f.base));
  if(f.t>=f.max&&player.canFinish?.()){
   bar.append(now,button('transport-text finish','Finish election night',()=>a.panel('finish'),'Finish election night',icon('right',18,2.7)));
  }else{
  const toggle=control(active===1?'Resume • Space':'Pause • Space',active===1?'play':'pause',a.pause,'play-key');
  if(f.t>=f.max)toggle.disabled=true;
  const speed=div('speeds');
  for(let i=2;i<=6;i++){
   const b=button('speed-key'+(active===i?' on':''),player.labels[i-1],()=>a.speed(i),span('speed-bar'));
   b.disabled=f.t>=f.max;b.style.setProperty('--speed',6+(i-2)*4+'px');speed.append(b);
  }
  if(player.labels[6]){
   const custom=button('speed-key custom'+(active===7?' on':''),'Custom speed',()=>a.speed(7),'C');
   custom.disabled=f.t>=f.max;speed.append(custom);
  }
  const line=div('progress-bar');
  line.style.setProperty('--progress',clip(f.t/f.max*100,0,100)+'%');
  bar.append(now,toggle,speed,button('current-speed','Adjust playback',()=>a.panel('clock'),f.t>=f.max?'Final':player.labels[active-1]||'Playing'),line);
  if(player.canSkip?.()&&f.t<f.max)bar.append(control('Skip to end','skip',()=>a.panel('skip')));
  }
 }else bar.append(button('now','Choose archived election',()=>a.panel('years'),(f.settings.reference?'US  ':'Archive  ')+f.year),f.settings.midterms?button('take-night26','Play the 2026 election night replay • Space',a.replay.toggle,icon('play',19),'Replay election night'):div('transport-label',f.settings.reference?'Historical results':'Final results'));
 if(road)bar.append(button('transport-text','Return to results',a.road,'Results'));
 else bar.append(control('Race finder • F','search',()=>a.panel('find')),control('Board gallery • G','menu',()=>a.panel('gallery')));
 bar.append(control('Zoom out','minus',()=>a.map.zoom(.78)),control('Fit to map • 0','fit',a.map.fit),control('Zoom in','plus',()=>a.map.zoom(1.28)),button('transport-text','Controls and settings • H',a.help,'Help'));
 return bar;
}
module.exports={railView,transport};