'use strict';
const {names,office}=require('./names');
const {div,button,span,flexText,svg,add}=require('./ui');
const {houseNumbers,selectWatch,shortOffice,seatCode}=require('./raceview');
const {tone,hue,tick}=require('./look');
const {clock}=require('./results');
const {photo}=require('../data/capitol.json');
const {leans}=require('./lean');
const isBody={usHouse:435,usSenate:100};
const partyName={D:'Democrat',R:'Republican'};
function projection(f,type,known=null){
 const rows=f.groups.get(type);
 if(!rows||!isBody[type]||rows.some(r=>r.party)||!rows.length)return null;
 const ch=known||houseNumbers(rows,f.hold);
 // Do not project control from an incomplete ballot or a primary,
 // or treat a plurality of independents as a party majority.
 if(ch.total!==isBody[type]||ch.control!=='D'&&ch.control!=='R')return null;
 return {type,side:ch.control,ch};
}
function flagBox(title,light=false,frame=false){
 const box=div('race-flag26'+(light?' white26':''),frame?flexText(title,'center',1.25):span('',title));
 const star=()=>svg('svg',{viewBox:'0 0 28 27','aria-hidden':true},svg('path',{d:'M14 0l3.8 9.5 10.2.6-7.9 6.7L22.7 27 14 21.3 5.3 27l2.6-10.2L0 10.1l10.2-.6Z',fill:'currentColor'}));
 box.append(star(),star());return box;
}
function controlSlide(v,a,winner,alternate){
 const {type,side,ch}=winner,t=shortOffice(type);
 const row=div('crawl-base26 control-alert26');row.dataset.control=type;
 const words=flexText('','project-words26 center',1.2);
 words.firstChild.append(span('',partyName[side]),span('','Control'));
 const big=button('control-lead26 '+side,partyName[side]+' control • Projection screen • Shift+Y',()=>a.panel('projection','control:'+type),
   tick(),flagBox(t,true,true),words);
 big.style.setProperty('--party',hue[side]);
 row.append(big);
 // Replay time and attribution always have their own column.
 if(v.frame.settings.replay)return row;
 const other=alternate?projection(v.frame,alternate):null;
 const show=other||winner;
 const bug=button('corner-call26 '+show.side,'View '+shortOffice(show.type)+' results',()=>a.showNational(show.type));
 const cup=div('cup26');
 cup.style.backgroundImage='url("'+photo+'")';
 const label=div('control-summary26',flexText(shortOffice(show.type)+' control','center'),
   div('control-won26',tick(),span('',show.side==='D'?'Dem':'GOP')));
 bug.style.setProperty('--party',hue[show.side]);
 if(!other)label.replaceChildren(flexText(t+' seats','center'),div('control-won26',span('',side==='D'?'Dem':'GOP'),span('',ch[side])));
 bug.append(cup,label);row.append(bug);
 return row;
}
// Compact control bug at the right edge of a two-candidate return.
function corner(a,type,side,source){
 const bug=button('corner-call26 '+side,shortOffice(type)+' control • '+source+' • Open results',()=>a.showNational(type));
 const cup=div('cup26');cup.style.backgroundImage='url("'+photo+'")';
 bug.style.setProperty('--party',hue[side]);bug.dataset.result=type;
 bug.append(cup,div('control-summary26',flexText(shortOffice(type)+' control','center'),
  div('control-won26',tick(),span('',side==='D'?'Dem':'GOP'))));
 return bug;
}
function watchGroup(v){
 const rows=v.races;
 if(!rows.length||v.primary||!['president','usSenate','usHouse','governor'].includes(v.type))return [];
 if(v.frame.settings.runoff)return v.races.filter(q=>q.december);
 if(v.frame.settings.midterms&&v.type==='usSenate'){
  const table=new Map(rows.map(x=>[x.state,x]));
  const early=v.frame.settings.replay&&v.frame.t<500;
  return (early?'GA SC NC NH ME MS IA MI MN NE':'GA SC NC OH ME MS IA MI MN NE').split(' ').map(s=>table.get(s)).filter(Boolean);
 }
 const pool=v.lists?.items?.length?v.lists.items:rows;
 const chosen=selectWatch(pool.filter(r=>!r.unopposed&&r.cs.length>1),v);
 const priority=chosen.filter(q=>q.battleground||(q.watchMargin??q.pastMargin??1)<=.08);
 if(priority.length>=4)return priority.slice(0,10);
 return chosen.slice(0,Math.min(10,chosen.length));
}
function slateSlots(v){
 const order=watchGroup(v);
 const out=[];
 for(let i=0;i<order.length;i+=5){
  const ids=order.slice(i,i+5).map(r=>r.id);
  if(ids.length<=1&&out.length)break;
  if(ids.length)out.push({type:v.type,slate:ids});
 }
 return out;
}
function slateSlide(v,a,slot){
 const rows=v.frame.groups.get(slot.type);
 if(!rows)return null;
 const map=new Map(rows.map(r=>[r.id,r]));
 const chosen=slot.slate.map(id=>map.get(id)).filter(Boolean);
 if(!chosen.length)return null;
 const box=div('crawl-base26 five26');
 const head=button('battle-heading26',office(slot.type)+' results',()=>a.showNational(slot.type),flagBox(shortOffice(slot.type)),flexText('Battlegrounds','center'));
 box.append(head);
 for(const r of chosen){
  const item=button('battle-pick26',names[r.state]+' '+office(r.type),()=>a.choose(r));
  const name=r.type==='usHouse'?seatCode(r):names[r.state].replace('North ','N. ').replace('South ','S. ').replace('West Virginia','W. Virginia');
  const tag=div('outcome26');
  let show=r.win;
  if(show){
   tag.append(tick(),span('',''+show.party));tag.style.setProperty('--party',tone(show));
  }else{
   tag.classList.add('pending26');
   const late=r.status==='close',still=r.start>v.frame.t&&v.frame.mode!=='archive'&&!r.total;
   const news=r.status==='runoff'?['Runoff',r.resultNote?.replace(/^runoff\s*/i,'')||'Pending']:
    r.status==='recount'?['In','Recount']:r.status==='tabulation'?['Tabulating','Rankings']:
    r.withdrawn?['Call','Withdrawn']:leans(v,r)?['Lean',r.lead.last]:still?[r.simulator?'First votes':'Polls close',clock(r.start,v.frame.base)]:[late?'Too close':'Too early','to call'];
   if(news[0]==='Lean')tag.classList.add('lean-slate26');
   tag.append(flexText(news[0],'center'),flexText(news[1],'center'));
  }
  item.dataset.seat=r.id;
  item.append(flexText(name+(r.extra&&rows.some(q=>q!==r&&q.state===r.state)?' *':''),'battle-state26 center'),tag);
  box.append(item);
 }
 for(let i=chosen.length;i<5;i++)box.append(div('battle-pick26'));
 return box;
}
function featureSlide(v,a,slot){
 const row=slot.control&&projection(v.frame,slot.control);
 if(row)return controlSlide(v,a,row,slot.control==='usHouse'?'usSenate':'usHouse');
 if(slot.slate)return slateSlide(v,a,slot);
 return null;
}
module.exports={projection,corner,featureSlide,slateSlots,flagBox,watchGroup};
