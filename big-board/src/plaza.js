'use strict';
/* Projection graphics for an already public call. Only the background plate
 * is raster artwork. Numerals, masks, rules and text stay at native resolution.
 * Neither page has a timer, cached candidate or delayed race projection.
 */
const {div,button,span,flexText,fmt}=require('./ui');
const {displayPct}=require('./results');
const {names}=require('./names');
const {shortOffice}=require('./raceview');
const {tick,flag,tone,wordmark,digits}=require('./look');
function vanes(year){
 const n=year==='SIM'?'SIM':String(year).slice(-2);
 const block=()=>div('rim-badge26',span('starboard26','★'),wordmark(),span('starboard26','★'),
  flag(),span('decision-rim26','Decision'),span('year-rim26',n),span('starboard26','★'));
 return div('plaza-rim26',block(),block());
}
function makeName(c){
 const last=c.last||c.name||'Independent';
 const first=c.name?.endsWith(last)&&c.name!==last?c.name.slice(0,-last.length).trim():'';
 return div('wall-ticket26 plaza-name26',first?flexText(first,'wall-first26'):null,flexText(last,'wall-last26'));
}
function spec(q,v){
 const {r,nation}=q,type=q.type,c=r.win;
 const label=nation?'United States':names[r.state]||r.state||'';
 const state=label+(r.district!=null?r.ref?.endsWith('-AL')?'  •  At large':'  •  District '+r.district:'');
 const race=shortOffice(type)+(r.extra?' • Special':'')+(r.stage==='runoff'?' • Runoff':'');
 const strap=r.unopposed?'Unopposed':v.frame.mode==='archive'||r.november?'Winner':'Projected winner';
 return {c,r,state,race,strap};
}
function header(s,count){
 const {r,state,race}=s;
 const meter=!!r.total&&!r.unknownPct;
 const portion=meter?displayPct(r.counted,r.done)+'% in':null;
 const title=flexText(state,'plaza-region26');
 const box=div('plaza-mast26',div('plaza-office26',flexText(race,'center')),title);
 if(count&&r.battleground)box.append(div('plaza-battle26',span('','Race to'),span('','Watch')));
 if(count&&meter)box.append(flexText(portion,'plaza-count26 center'));
 else box.append(div('plaza-emblem26',flag()));
 return box;
}
function firstPage(s,v,a){
 const {c,r,strap}=s;
 const ring=div('plaza-medal26',div('plaza-mask26 wall-portrait26',a.face(c)),
  div('plaza-check26',tick()));
 const board=div('plaza-board26 plaza-award26',header(s,false),div('plaza-base26'),
  div('plaza-word26',flexText(strap)),div('wall-title26 plaza-text26',makeName(c),
   r.gain?flexText('+Flip','plaza-gain26'):null),vanes(v.frame.year),ring);
 return board;
}
function secondPage(s,v,a,runner){
 const {c,r,strap}=s;
 const half=(row,win)=>{
  const fig=div('plaza-totals26',div('plaza-share26',span('',digits(row.v,r.total)),span('','%')),flexText(fmt(row.v),'plaza-tally26 center'));
  const photo=div('plaza-bust26 wall-portrait26',a.face(row));
  const check=div('plaza-chip26',div('plaza-check26',tick()),r.gain?flexText('+Flip','center'):null);
  const pct=win&&r.gap>0&&r.lead?.i===row.i?flexText('Difference: '+fmt(r.gap),'plaza-delta26 center'):null;
  const out=div('plaza-half26 '+(win?'front26':'back26'),div('plaza-surface26'),photo,fig,pct,
   win?div('plaza-word26',flexText(strap,'center')):null,win?check:null,div('plaza-caption26',makeName(row)));
  out.style.setProperty('--ink26',tone(row));out.dataset.pigment=row.party;
  return out;
 };
 return div('plaza-board26 plaza-pair26',vanes(v.frame.year),header(s,true),div('plaza-match26',half(c,true),half(runner,false)));
}
function second(q){
 const r=q?.r;
 if(!r||q.nation||r.unopposed||!r.total||r.multi||r.interrupted||r.unallocated||r.partialMargin)return null;
 const runner=r.sorted.find(c=>c.i!==r.win.i);
 return runner&&runner.v&&!runner.other&&!/^(?:other|write[ -]?in)/i.test(runner.name)?runner:null;
}
// During the Georgia studio demonstration alone, show the separate NBC
// camera slate recorded at 4:04:20. It opens after the first public
// projection and never changes any race in the feed, including its call.
function georgia(q,v,a){
 if(!['georgia','georgia-votes'].includes(a.session.referenceShot)||q?.r?.ref!=='GOV-GA'||
    !v.frame.settings.midterms||v.frame.settings.asReported!==12458||
    q.r.win?.name!=='Keisha Lance Bottoms'||second(q)?.name!=='Rick Jackson')return null;
 const win={...q.r.win,v:1733881};
 const other={...second(q),v:1350667};
 const r={...q.r,sorted:[win,other],lead:win,win,total:win.v+other.v,
  gap:win.v-other.v,counted:.70,done:false,battleground:true};
 return {...q,r};
}
function plaza(q,v,a,requested){
 const {backdrop}=require('../data/plaza.json');
 const aired=requested&&georgia(q,v,a),source=aired||q;
 const s=spec(source,v),runner=requested&&second(source);
 const panel=runner?secondPage(s,v,a,runner):firstPage(s,v,a);
 let art=a.session.plazaArt;
 if(!art){
  // Keep the backdrop resident across live ticks and while moving through
  // calls. No repeated decoding or embedding the URL in every new row.
  art=a.session.plazaArt=div('plaza-image26');
  art.style.backgroundImage='url("'+backdrop+'")';
 }
 const run=button('wall-stage26 winner-wall26 plaza26',[s.race,s.state,s.strap,s.c.name,
  s.r.gain?'Flip':'',runner?'Vote totals':'','Open result'].filter(Boolean).join(' • '),
  ()=>q.nation?a.showNational('president'):a.choose(q.r),art,panel);
 if(aired)run.dataset.reading='4:04:20';
 run.style.setProperty('--ink26',tone(s.c));
 run.dataset.face=runner?'votes':'winner';
 return run;
}
module.exports={plaza,second};
