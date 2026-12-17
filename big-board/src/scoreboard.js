'use strict';
/*
 * Full-screen control board. Its working set is an office and a seat id,
 * never a reference to a stale race from a previous clock tick.
 */
const {div,span,button,icon,peacock,flexText}=require('./ui');
const {names,office}=require('./names');
const {ticket,onWall,wallShots}=require('./camera26');

const {flag,tick,fillCell,progress26,shiftMark}=require('./look');
const {houseNumbers,priorParty,selectWatch,sortName,districtItem}=require('./raceview');

const pages=[
 ['hour','At this hour'],['estimate','Estimate'],['flips','Flips'],['all','All districts'],
 ['dem','Democratic targets'],['demPlus','Democratic targets +'],['rep','Republican targets'],['repPlus','Republican targets +'],
 ['latino','R Latino'],['redrawn','Redistricted seats'],['waiting','Uncalled'],['close','Closest races']
];
function officesOf(f){
 return ['usHouse','usSenate','governor'].filter(t=>f.groups.get(t)?.some(r=>!r.party));
}
function model(v,a,initial){
 const f=v.frame,menu=officesOf(f);
 if(!menu.length)return null;
 const book=a.session;
 const state=book.tally26||=( {type:menu[0],page:'hour',index:0,focus:null,season:f.year} );
 if(!menu.includes(state.type)||state.season!==f.year)Object.assign(state,{type:menu[0],page:'hour',index:0,focus:null,season:f.year});
 if(initial)state.broadcast=!!initial.totals;
 if(menu.includes(initial?.type)){state.type=initial.type;state.focus=null}
 if(pages.some(([k])=>k===initial?.page))state.page=initial.page;
 if(initial?.id)state.focus=initial.id;
 const source=state.type,rows=f.groups.get(source).filter(r=>!r.party);
 const house=source==='usHouse',senate=source==='usSenate';
 const count=houseNumbers(rows,f.hold);
 const shot=house&&state.broadcast?require('./readings').studioHouse(f):null;
 const sourceShot=shot&&state.page===shot.score?shot:null;
 if(!sourceShot)state.broadcast=false;
 const control=count.full;
 const live=!!f.settings.replay||f.mode!=='archive'&&!f.done;
 const tabs=pages.filter(([k])=>(k!=='latino'||house&&f.settings.midterms)&&(k!=='redrawn'||rows.some(r=>r.redrawn))&&!(k==='repPlus'&&f.settings.midterms)&&(house||!['repPlus','demPlus'].includes(k))&&(k!=='estimate'||live));
 if(!tabs.some(([k])=>k===state.page))state.page='hour';
 const title=k=>k==='all'&&!house?'All races':k==='estimate'?office(source)+' estimate':pages.find(e=>e[0]===k)?.[1]||'Scoreboard';
 const titleSide=k=>k==='estimate'?'Estimate':title(k);
 const refresh=()=>a.repaintPanel();
 const goto=(k,other=source)=>{
  Object.assign(state,{page:k,type:other,index:0,focus:null,broadcast:false});
  refresh();
 };
 const open=r=>{state.focus=state.focus===r.id?null:r.id;refresh()};
 const dismiss=()=>{if(!state.focus)return false;state.focus=null;refresh();return true};
 return {v,a,f,menu,state,source,rows,house,senate,control,count,sourceShot,live,tabs,title,titleSide,refresh,goto,open,dismiss};
}
function netTile(m){
 const {count:ch}=m;
 if(ch.unknown===ch.rows.length)return div('net26 no-base26',span('net-title26','Called'),span('net-val26',ch.rows.length-ch.uncalled));
 const party=ch.net.D>=ch.net.R?'D':'R';
 const winner=ch.net.I>ch.net[party]?'I':party;
 const x=shiftMark(ch.net[winner],winner,winner==='I'?'Ind':null);
 x.title=ch.unknown?ch.unknown+' races lack an earlier result. Net change covers known prior holders only.':'Net gain among called races';
 if(ch.unknown)x.querySelector('.net-left26')?.lastChild.append('*');
 return x;
}
function tallyHead(m){
 const {a,source,state,title}=m;
 const back=button('tally-office26','Back to boards • G',()=>a.panel('gallery'),flag(),span('',office(source)));
 const label=button('tally-title26','See every race',()=>m.goto('all'),flexText(title(state.page),'title-text26'));
 return div('tally-header26',back,label,netTile(m.sourceShot?{count:{...m.count,...m.sourceShot.calls}}:m));
}
function penKeys(a){
 const drawing=button('s26-pen','Draw • P',a.writeOnPanel,icon('pen',20),span('s26-ink'));
 drawing.style.setProperty('--ink-colour',a.pen.cfg.color);
 return div('s26-logos',button('s26-peac','Boards • G',()=>a.panel('gallery'),peacock()),drawing);
}
function rail(m){
 const {a,menu,source,state,tabs,titleSide,goto}=m;
 const bar=div('s26-rail',penKeys(a));
 const other=menu.find(t=>t!==source);
 if(other){
  const list=menu.filter(t=>t!==source);
  for(const t of list)bar.append(button('s26-goto',office(t)+' scoreboard',()=>goto('hour',t),flexText(office(t),'center')));
 }
 const first=button('s26-label','Show all flips',()=>goto('flips'),flexText('Flip tracker','center'));
 bar.append(first);
 for(const [k] of tabs){
  const txt=titleSide(k);
  const c=button('s26-select'+(state.page===k?' selected26':''),txt,()=>goto(k));
  c.dataset.page=k;c.setAttribute('aria-pressed',String(state.page===k));
  for(const line of txt.replace(' targets','|targets').replace(' seats','|seats').split('|'))c.append(flexText(line,'center'));
  bar.append(c);
 }
 bar.append(div('rail-push26'),button('s26-select return26','Open '+office(source)+' map',()=>a.showNational(source),icon('left',16),span('','Map')),
  button('s26-select return26 close-tally26','Close scoreboard • Y',a.closePanel,icon('close',16),span('','Back')));
 return bar;
}
function scoreColumn(m){
 const {control,goto,state,sourceShot}=m;
 const ch=sourceShot?{...m.count,...sourceShot.calls}:m.count;
 const cap=control?ch.threshold+' needed':ch.rows.length+' races';
 const panel=div('score-col26',div('needed26',flexText(cap,'center')));
 for(const p of ['D','R','I']){
  if(p==='I'&&!ch.I)continue;
  const bar=button('score-block26 '+p,'Show '+(p==='I'?'all races':p==='D'?'Democratic targets':'Republican targets'),()=>goto(p==='I'?'all':p==='D'?'dem':'rep'),
    div('sc-name26',span('',p==='I'?'Ind':p==='D'?'Dem':'Rep'),ch.control===p&&control?tick():null),flexText(ch[p],'center sc-total26'));
  panel.append(bar);
 }
 if(ch.I)panel.classList.add('third26');
 const u=button('score-block26 U','Races still uncalled',()=>goto('waiting'),div('sc-name26','Uncalled'),flexText(ch.uncalled,'center sc-total26'));
 panel.append(u);
 if(sourceShot)panel.append(button('seats-source26','On-air seat calls, estimate and totals. Restore the public count.',()=>{
  state.broadcast=false;m.refresh();
 },flexText('NBC • '+sourceShot.position,'center'),flexText('Public count   ›','center')));
 return panel;
}
// A transparent, reversible scenario. A called race always takes priority,
// and a tied or pre-reporting race stays unallocated.
function heldLeads(m){
 const c=m.count,base={D:c.D,R:c.R,I:c.I,uncalled:c.uncalled,added:{D:0,R:0,I:0}};
 for(const r of m.rows){
  if(!r.win&&r.total&&r.lead&&!r.partialChoices&&!r.partialMargin&&!r.resultNote&&r.status!=='runoff'&&!r.advancing?.length&&
     (!r.rule50||2*r.lead.v>r.total)&&Object.hasOwn(base.added,r.lead.party)){
   base[r.lead.party]++;base.added[r.lead.party]++;base.uncalled--;
  }
 }
 return base;
}
function forecast(m){
 const data=m.live&&!m.f.settings.replay&&m.control?m.f.settings.outlook?.(m.source):null;
 if(!data||!data.open)return null;
 const {D:d,R:r}=data;
 if(![d,r].every(x=>x&&[x.expected,x.low,x.high].every(Number.isFinite)))return null;
 const D=Math.round(d.expected),R=Math.round(r.expected);
 return {data,D,R};
}
function atHour(m,estimate){
 const {count:ch,goto}=m;
 const projection=estimate?forecast(m):null;
 const n=projection|| (estimate?heldLeads(m):ch);
 const frame=div('hour26');
 const panels=div('hour-rows26');
 for(const p of ['D','R']){
  const side=button('hour-party26 '+p,'View '+(estimate?'leading districts':'flips'),()=>goto(estimate?'waiting':'flips'));
  const number=flexText(n[p],'center hour-num26');
  const logo=span('slab-logo26',p);
  const label=projection?'Likely '+n.data[p].low+' – '+n.data[p].high:estimate?'Leading '+n.added[p]:'Flips'+(ch.unknown?'*':'')+': '+ch.flips[p];
  side.append(div('hour-main26',logo,number),flexText(label,'center flip-line26'));
  panels.append(side);
 }
 if(estimate)frame.append(div('if-lead26',flexText(projection?'Decision Desk estimate':'If current leaders hold','center')));
 const foot=button('hour-un26','Open uncalled races',()=>goto('waiting'),n.I?span('ind-count26',n.I+' Independent'+(n.I===1?'':'s')):null,
  flexText(projection?ch.uncalled+' uncalled':n.uncalled+(estimate?' undecided':' uncalled'),'center amt26'));
 frame.append(panels,foot);
 if(!estimate&&ch.unknown)frame.append(div('calc-hint26',flexText('* Prior party unknown for '+ch.unknown+' races','center')));
 return div('hour-field26',frame);
}
// The two Democratic pages in the Nov. 3 replay were distinct groups,
// not an expanding single list (5:20:34 and 6:32:11). These ids are only
// meaningful on the 120th Congress map. Simulated ballots are ranked below.
const targets26=[
 'AZ-01 AZ-06 CA-01 CA-06 CA-22 CA-48 CO-03 CO-05 IA-01 IA-02 IA-03 MI-04 MI-07 MI-10 MO-02 NE-02 NY-01 NY-17 OH-10 OH-15 PA-01 UT-01 VA-01 VA-02 WI-01 WI-03 CO-08 NC-11 NJ-07 PA-07 PA-08 PA-10',
 'AK-AL AR-02 AZ-02 CO-04 FL-07 FL-13 FL-27 GA-12 IN-05 MN-01 MN-08 MT-01 NC-03 NC-05 NC-06 NC-07 NC-09 NC-14 NE-01 NJ-02 NV-02 NY-02 NY-21 OH-07 OK-05 SC-01 SC-02 TN-04 TX-15 TX-23 VA-05 WA-05 KY-06 NC-13 FL-04 FL-12 FL-16'
, // Republican list, visible together at 9:41:35 on the replay.
 'AL-02 CA-13 FL-09 FL-14 FL-22 FL-25 LA-06 ME-02 NC-01 NH-01 NM-02 NV-01 NV-03 NY-03 NY-04 OH-01 OH-09 TN-09 TX-09 TX-28 TX-32 TX-34 TX-35 WA-03'
].map(s=>new Set(s.split(' ')));
// Independently reconstructed fourth list. Previously GOP-held seats
// with a majority Hispanic/Latino population on the 120th Congress map
// (2020 Census PL 94-171 P2). This is not a tag on the candidates.
const latino26=new Set('CA-22 CA-41 FL-26 FL-27 FL-28 TX-15 TX-23'.split(' '));
function targets(m,p,extended){
 if(m.f.settings.midterms&&m.house&&(p==='D'||!extended)){
  const ids=targets26[p==='D'?+extended:2];
  // Observed editions of the extended board. Use the first replay report
  // after each reference view, without implying an exact newsroom edit time.
  const stamp=m.f.settings.replay&&extended?Date.parse(m.f.settings.stamp):Infinity;
  return m.rows.filter(r=>ids.has(r.ref)&&
    (stamp>=Date.UTC(2026,10,4,4,32)||!['OK-05','NC-06'].includes(r.ref))&&
    (stamp>=Date.UTC(2026,10,4,8,12)||r.ref!=='TN-04'));
 }
 const pool=m.rows.filter(r=>priorParty(r)&&priorParty(r)!==p&&r.cs.some(c=>c.party===p));
 const all=selectWatch(pool,m.v);
 const base=all.filter(r=>r.battleground||r.referenceStrength!=null&&r.referenceStrength<=.10||(r.watchMargin??r.pastMargin??1)<=.1);
 const size=m.house?Math.min(40,Math.max(16,base.length,Math.round(pool.length*.13))):Math.min(18,Math.max(7,base.length));
 return extended?all.slice(size,size+36):all.slice(0,size);
}
function selected(m){
 const {state,rows,count}=m;
 let items;
 switch(state.page){
  case 'waiting':items=rows.filter(r=>!r.win);break;
  case 'latino':items=m.f.settings.midterms?rows.filter(r=>latino26.has(r.ref)):[];break;
  case 'redrawn':items=rows.filter(r=>r.redrawn);break;
  case 'close':return rows.filter(r=>r.cs.length>1&&r.total&&!r.partialChoices).sort((x,y)=>x.margin-y.margin||sortName(x,y)).slice(0,40);
  case 'flips':items=count.flipped;break;
  case 'dem':case 'demPlus':case 'rep':case 'repPlus':items=targets(m,state.page.startsWith('dem')?'D':'R',state.page.endsWith('Plus'));break;
  default:items=rows.slice();
 }
 // On the target walls, unresolved races lead the grid. A call moves
 // its tile to the alphabetized block for that party, even during a replay.
 if(m.house&&['dem','demPlus','rep','repPlus','latino','redrawn'].includes(state.page)){
  if(m.sourceShot?.tiles&&state.page==='rep')return items.sort(sortName);
  const group=r=>{const win=m.sourceShot?onWall(r,m.sourceShot).win:r.win;return !win?0:win.party==='D'?1:win.party==='R'?2:3};
  return items.sort((a,b)=>group(a)-group(b)||sortName(a,b));
 }
 return items.sort(sortName);
}

function flipBoard(m){
 const {count:c,state}=m;
 const columns=div('gain-board26');
 for(const p of ['D','R','I']){
  const rows=c.flipped.filter(r=>r.win?.party===p).sort(sortName);
  if(p==='I'&&!rows.length)continue;
  const top=div('gain-cap26 '+p,span('',(p==='D'?'Democratic':p==='R'?'Republican':'Independent')+' flips'),span('',rows.length));
  const grid=div('gain-grid26');
  grid.dataset.stack=p;
  for(const r of rows)grid.append(districtItem(r,m.v,()=>m.open(r),'grid',r.id===state.focus));
  columns.append(div('gain-col26',top,grid));
 }
 return columns;
}
function tileField(m){
 const {v,state,rows:all,open}=m;
 const races=selected(m),compact=races.length>104;
 const size=compact?22:races.length>80?11:8;
 const divs=Math.min(Math.max(1,Math.ceil(races.length/size)),compact?21:10);
 const nearest=state.page==='close'||!m.house;
 const grid=div('tiles26'+(compact?' compact26':'')+(nearest?' ordered26':''));
 if(!nearest&&size===8)grid.classList.add('targets-wall26');
 const across=nearest?4:size;
 grid.style.setProperty('--across',across);
 grid.style.setProperty('--tall',nearest?Math.min(13,Math.ceil(races.length/across)):Math.max(divs,compact?20:10));
 for(const r of races){
  const tile=districtItem(onWall(r,m.sourceShot),v,()=>open(r),nearest?'margin':'grid',r.id===state.focus);
  if(r.resultNote)tile.classList.add('runoff-seat26');
  grid.append(tile);
 }
 if(!races.length)grid.append(div('tally-empty26',flexText(state.page==='waiting'?'All races called':'No races in this group','center'),
   button('see-all26','Show all contests',()=>m.goto('all'),'See all '+all.length+' races',icon('right',20))));
 return grid;
}
function quickCard(m,r){
 const {a,v,state}=m;
 const source=r,call=()=>a.choose(source);
 const shot=m.sourceShot;
 const air=shot?.quick&&shot.focus===r.ref;
 if(shot)r=air?ticket(r,shot.quick):onWall(r,shot);
 const district=r.type==='usHouse';
 const name=district?(r.ref?.endsWith('-AL')?'At large':'District '+r.district):office(r.type);
 const label=button('title-geo26 geo-title',names[r.state]+' • open map',()=>call(r),span('abbr26',r.state),flexText(name,'locality26'));
 const bar=div('subhead26',label,progress26(r,null,true));
 const card=div('quick26',bar);
 card.dataset.seat=r.id;
 if(air)card.dataset.camera=shot.position;
 const slice=(air||r.total?r.sorted:r.cs).slice(0,2);
 if(r.win&&!slice.some(c=>c.i===r.win.i))slice[1]=r.win;
 if(r.resultNote)card.append(div('quick-note26',r.resultNote));
 if(r.redrawn&&state.page==='redrawn')card.append(button('compare-plan26','Compare both sets of lines',()=>a.lines(r),flexText('Compare maps','center'),icon('right',19,3)));
 for(const c of slice){
  const row=fillCell(c,r,{...v,party:null,primary:false,county:null},a,{quick:true,go:()=>call(r)});
  card.append(row);
 }
 const close=button('quick-x26','Close result • Esc',m.dismiss,icon('close',23,2.7));
 card.append(close);
 const layer=div('quick-host26',card);
 return layer;
}
function scoreboard26(v,a,initial){
 const m=model(v,a,initial);
 if(!m)return null;
 const {state,tabs,goto}=m;
 const shell=div('suite26 tally26');
 shell.append(tallyHead(m));
 const body=div('tally-body26');
 if(state.page==='hour'||state.page==='estimate')body.append(atHour(m,state.page==='estimate'));
 else body.append(scoreColumn(m),state.page==='flips'?flipBoard(m):tileField(m));
 body.append(rail(m));
 const selectedRow=m.rows.find(r=>r.id===state.focus);
 if(selectedRow){
  body.classList.add('picked26');body.append(quickCard(m,selectedRow));
  body.addEventListener('click',ev=>{if(!ev.target.closest('button,.quick26'))m.dismiss()});
 }else state.focus=null;
 shell.append(body);
 shell.goBack=m.dismiss;
 shell.controlKey=e=>{
  const k=e.key.toLowerCase();
  if(a.writingOnPanel?.()||e.ctrlKey||e.altKey||e.metaKey)return false;
  if(k==='n'&&m.sourceShot&&m.sourceShot.quick){
   const frames=wallShots.filter(q=>q.quick),i=frames.indexOf(m.sourceShot);
   if(!e.repeat)a.studioStop(frames[(i+(e.shiftKey?-1:1)+frames.length)%frames.length].key);
   return true;
  }
  if(k==='arrowup'||k==='arrowdown'||k==='enter'&&!selectedRow&&!a.focusOnButton()){
   // Follow the visible seat order. Arrow navigation never opens a
   // district hidden by the current filter or changes a focused tab.
   const opts=[...body.querySelectorAll('.tile26[data-seat]')];
   if(!opts.length)return false;
   const i=opts.findIndex(b=>b.dataset.seat===state.focus);
   const dir=k==='arrowup'?-1:1;
   const next=i<0?(dir===1?0:opts.length-1):(i+dir+opts.length)%opts.length;
   if((k!=='enter'||!e.repeat)&&i!==next)opts[next].click();
   return true;
  }
  if((k==='arrowleft'||k==='arrowright')){
   const dir=k==='arrowleft'?-1:1;
   if(selectedRow){
    let opts=selected(m);if(!opts.includes(selectedRow))opts=m.rows;
    m.open(opts[(opts.indexOf(selectedRow)+dir+opts.length)%opts.length]);
   }else{
    const now=tabs.findIndex(([k])=>k===state.page);
    goto(tabs[(now+dir+tabs.length)%tabs.length][0]);
   }
   return true;
  }
  if(k==='enter'&&selectedRow&&!a.focusOnButton()){if(!e.repeat)a.choose(selectedRow);return true}
  return false;
 };
 return shell;
}
module.exports={netTile,forecast,targets26,scoreboard26,model,officesOf,heldLeads,selected,penKeys};
