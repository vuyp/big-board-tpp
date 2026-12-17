'use strict';
const {leans}=require('./lean');
const {names,office,shortCounty,countyKey}=require('./names');
const {sequence,watchSelection}=require('./rotation');
const {sum,pointMargin,clock,displayPct}=require('./results');
const {div,button,span,svg,flexText,icon,fmt,clip,add}=require('./ui');
const {hue,tone,tick,digits}=require('./look');
const {selectWatch,priorParty,sortName,asMargin,raceCurrent,sideHeading,controlHeading,resultBar,shortOffice}=require('./raceview');
const {amounts,shareLabel,onAir}=require('./outstanding');
const {photo}=require('../data/capitol.json');
const {trend,chart}=require('./pulse');

// The pending slice starts at noon, followed by GOP, other and Democratic seats.
function dome(ch){
 const art=svg('svg',{viewBox:'0 0 188 188',class:'senate-ring26',role:'img','aria-label':ch.D+' Democratic, '+ch.R+' Republican, '+ch.I+' other, '+ch.uncalled+' uncalled'});
 const ring=svg('g',{transform:'rotate(-90 94 94)'});
 const dashed=(color,w)=>svg('circle',{cx:94,cy:94,r:77,stroke:color,'stroke-width':w,fill:'none'});
 ring.append(dashed('#d0d5d9',29));
 let at=0;
 const limit=Math.max(1,ch.total);
 for(const [p,n] of [['U',ch.uncalled],['R',ch.R],['I',ch.I],['D',ch.D]]){
  if(!n)continue;
  const arc=dashed(p==='U'?'#a8b0ba':hue[p],28);
  arc.setAttribute('pathLength',limit);arc.setAttribute('stroke-dasharray',n+' '+(limit-n));
  arc.setAttribute('stroke-dashoffset',-at);
  arc.dataset.party=p;at+=n;ring.append(arc);
 }
 const clip='bb-ring26';
 art.append(svg('defs',{},svg('clipPath',{id:clip},svg('circle',{cx:94,cy:94,r:63}))),
  svg('g',{'clip-path':'url(#'+clip+')',class:'capitol-pic26'},
   svg('image',{href:photo,x:-122,y:-4,width:432,height:224})),ring);
 return art;
}
function watchRow(r,v,a,open){
 const pp=priorParty(r),when=r.start>v.frame.t&&!r.total&&!r.win;
 const mar=!r.total&&r.win?r.win.party:asMargin(r);
 const label=names[r.state]+(r.extra&&v.races.filter(q=>q.state===r.state).length>1?' *':'');
 const row=button('race-watch26'+(r.win?' signed26':'')+(v.race?.id===r.id?' hit26':''),label+' • '+raceCurrent(r,v),()=>open?open(r):a.choose(r));
 row.dataset.seat=r.id;
 row.style.setProperty('--party',tone(r.win||r.lead,r.party));
 row.style.setProperty('--inc',r.gain&&r.win?'#ffca23':hue[pp]||'#69768a');
 const title=div('watch-name26',flexText(label,'state-print26'));
 const tail=div('watch-score26');
 if(r.win){
  add(title,tick(),r.gain?span('flip-watch26','Flip'):null);
  tail.append(flexText(mar||r.win.party,'digits-watch26'));
 }else{
  const status={close:'Too close',recount:'Recount',runoff:'Runoff',tabulation:'Tabulating'}[r.status];
  if(status==='Too close'&&mar&&r.margin>=.005||leans(v,r)){
   title.append(flexText(status||'Lean','minor-watch26 center'+(status?'':' lean-watch26')));
  }else if(status){tail.append(flexText(status,'verdict-watch26 center'));row.append(title,tail);return row}
  if(mar)tail.append(flexText(mar,'digits-watch26'));
  else if(when)tail.append(flexText(clock(r.start,v.frame.base).replace(' ET',''),'soon-watch26'));
  else tail.append(flexText('—','soon-watch26'));
  tail.append(flexText(when?r.simulator?'First votes':'Polls close':r.unknownPct&&r.total?fmt(r.total)+' votes':r.total?(r.done?'100':Math.min(99.9,r.counted*100).toFixed(1))+'% in':'Awaiting vote','in-watch26'));
 }
 row.append(title,tail);return row;
}
function watchBoard(v,a,change,open,counts){
 const onAir=v.type==='usSenate'&&v.reading?.onAirSenate;
 if(onAir)counts={...counts,...onAir};
 const head=controlHeading(v,counts,change,'Senate');
 const lines=div('ring-figures26');
 for(const p of ['D','R','I','U']){
  if(p==='I'&&!counts.I)continue;
  const label={D:'Dem',R:'GOP',I:'Ind',U:'Uncalled'}[p];
  const n=p==='U'?counts.uncalled:counts[p];
  const line=div('ring-row26 '+p,flexText(label,'ring-party26 center'),span('ring-number26',n));
  if(p===counts.control)line.firstChild.append(tick());
  lines.append(line);
 }
 const total=button('ring-box26','Explore Senate seats • What if?',()=>a.panel('senate'),lines,dome(counts));
 const source=onAir?button('ring-source26','Senate totals from the camera. Return to public figures.',()=>{delete a.session.referenceShot;a.render();if(a.activePanel())a.repaintPanel()},
  flexText('NBC • '+v.reading.position),span('','Public count ›')):null;
 const focus=onAir?.R===43?'Battlegrounds':v.race?.status==='close'||onAir?'Races to watch':'Battlegrounds';
 const cap=button('battles26 monitor-title26','All Senate races',()=>a.score('usSenate','all'),flexText(focus,'center'));
 const body=div('scroll26 ring-watch26');
 const best=selectWatch(v.races,v);
 const first=watchSelection(v.frame,v.races,best.slice(0,Math.max(best.filter(r=>r.battleground).length,Math.min(14,best.length))).sort(sortName));
 for(const r of first)body.append(watchRow(r,v,a,open));
 return div('pack26 senate-watch26',head,total,source,sequence('senate',body,cap,1));
}
function countMonitor(v,a,change){
 const f=v.frame,r=v.race;
 const showGraph=f.mode!=='archive'&&!r.november&&!!f.settings.lookback;
 const z=v.volume||amounts({...v,districtView:null,picked:v.county});
 const slim=!z?.data.size;
 const title=sideHeading(v,names[v.state],shortOffice(v.type)+(r.district!=null?' '+r.district:''),change);
 const winner=resultBar(r,v,a,true);
 const now=winner.querySelector('.duo-label26');
 if(r.total&&!r.unknownPct)now.append(span('small-notice26',displayPct(r.counted,r.done)+'% in'));
 const box=div('pack26 count-monitor26',title,winner);
 if(showGraph){
  const t=trend(f,r);
  const plot=t?chart(t,r):null;
  if(plot){
   const trace=button('trace-box26','Show the vote layer • E',a.remaining,plot);
   box.append(trace);
  }
 }
 if(!slim){
  const isOut=!z.complete;
  const cap=button('battles26 monitor-title26','Show vote layer • E',a.remaining,
   flexText(isOut?'Est. votes outstanding':'Votes by '+(v.towns?'town':r.region||'county'),'center'));
  const rows=div('scroll26 quantity-list26');
  const list=[...z.data.values()].filter(q=>q.value).sort((a,b)=>b.value-a.value||a.x.name.localeCompare(b.x.name));
  for(const p of list){
   const place=p.x;
   const chosen=v.county===p.id;
   const go=()=>chosen?a.unpick():a.selectCounty(p.id);
   const title=place.name+' • '+fmt(p.value)+(isOut?' estimated left':' reported')+' • '+shareLabel(p.percent)+' of total';
   const tile=button('quantity-line26'+(chosen?' hit26':''),title,go,flexText(shortCounty(place.name).replace(/ Co$/i,''),'q-place26'),
    flexText(isOut?place.unknownPct?'—':displayPct(place.counted,place.done)+'% in':asMargin(place)||'—','q-pct26 center'),flexText(onAir(p.value,isOut),'q-votes26'));
   tile.dataset.place=p.id;tile.style.setProperty('--party',tone(place.lead,v.party));rows.append(tile);
  }
  if(!list.length)rows.append(div('batch-empty26','Awaiting local returns'));
  box.append(cap,rows);
 }else if(!showGraph)box.append(div('batch-empty26','Local figures unavailable'));
 return box;
}
module.exports={watchBoard,dome,countMonitor};
