'use strict';
const {div,button,span,clip,flexText,fmt}=require('./ui');
const {displayPct,sum,clock}=require('./results');
const {names,shortCounty}=require('./names');
const {sideHeading,shortOffice,resultBar}=require('./raceview');
const {digits,tone}=require('./look');
const modeNames=['Early in person','By mail','Election Day','Late count'];
const miNames=['Early voting','Election Day','Absentee'];
function methodReport(v){
 const f=v.frame,r=v.shown;
 if(!v.state||!r||v.overview||!v.race?.hasCounties||v.sheet)return null;
 if(v.state==='RI'&&f.mode==='archive'&&f.settings.reference&&[2024,2026].includes(f.year)){
  const db=require('../data/methodsRI.json')[f.year===2024?'president':v.race.ref];
  const key=!v.county?'all':v.towns?r.id:r.id==='special-rifed'?'RIFED':r.fips;
  const rows=db?.[key];
  if(!rows||sum(rows,row=>sum(row))!==r.total)return null;
  return {mi:false,split:true,rows,labels:['Early voting','Election Day','By mail']};
 }
 if(f.settings.midterms&&v.state==='MI'&&f.mode==='archive'){
  if(v.county&&Array.isArray(r.methods))return {mi:true,split:true,rows:r.methods};
  if(v.county&&v.race.hasTowns&&['macomb','oakland','wayne'].includes(r.id)){
   const groups=f.settings.municipal(v.race).rows.filter(q=>q.parent===r.id&&q.methods);
   if(groups.length)return {mi:true,split:true,rows:miNames.map((_,i)=>v.race.cs.map(c=>sum(groups,q=>q.methods[i][c.i])))};
  }
  return null;
 }
 if(f.mode!=='desk')return null;
 const progress=require('./house-card').methods(v);
 if(!progress?.shares?.length||!progress.counted?.length)return null;
 const units=[];
 for(let i=0;i<modeNames.length;i++){
  const s=progress.shares[i],p=progress.counted[i];
  if(!Number.isFinite(s)||s<.0005||!Number.isFinite(p))continue;
  units.push({label:modeNames[i],fraction:clip(s,0,1),pct:clip(p,0,1),i});
 }
 return units.length?{units,mi:false,progress}:null;
}
function parts26(v){
 const source=methodReport(v);
 if(!source?.split)return null;
 const r=v.shown;
 const columns=r.cs.slice().filter(c=>!v.race.writes?.includes(c.i)).sort((a,b)=>b.v-a.v);
 // Historical presidential cards keep non-major votes separate.
 if(!source.mi&&r.other&&r.cs.length===2)columns.push({i:2,last:'Other votes',v:r.other,party:'I'});
 const n=sum(columns,c=>c.v);
 const groups=source.rows.map((values,i)=>({label:(source.labels||miNames)[i],values,n:sum(values),id:i}));
 return {n,groups,columns};
}
function methodTotals(v,a,parts){
 const {n,groups,columns}=parts,body=div('scroll26 method-scroll26');
 const people=columns.slice(0,2);
 for(const {label,values,n:total,id}of groups){
  const block=button('vote-kind26','Open detailed numbers for '+label,()=>a.panel('stats'));
  block.dataset.kind=String(id);
  block.append(div('kind-bar26',flexText(label,'kind-lab26'),span('',fmt(total)),span('kind-amt26',n?digits(total,n)+'%':'—')));
  const bars=div('kind-graph26');
  for(const c of columns){
   if(!total||!values[c.i])continue;
   const bar=span('method-segment26');bar.style.width=100*values[c.i]/total+'%';bar.style.background=tone(c);
   bars.append(bar);
  }
  block.append(bars);
  for(const c of people){
   const value=values[c.i];
   const cell=div('kind-name26',flexText(c.last,'kind-person26'),span('kind-ct26',fmt(value)),span('kind-v26',total?digits(value,total)+'%':'—'));
   cell.style.setProperty('--party',tone(c));block.append(cell);
  }
  body.append(block);
 }
 body.append(div('kind-credit26',span('',v.state==='RI'?'RI Board of Elections • '+v.frame.year:'County canvass • Nov 3, 2026')));
 return body;
}
function progressBoard(v,a,s){
 const body=div('scroll26 method-scroll26'),r=v.shown;
 for(const q of s.units){
  const pct=displayPct(q.pct,q.pct===1);
  const head=div('kind-head26',flexText(q.label,'kind-lab26'),span('kind-live26',pct+'% in'));
  const line=div('kind-meter26',span('kind-fill26'));line.firstChild.style.width=100*q.pct+'%';
  const small=div('kind-hint26',span('',(q.fraction*100).toFixed(1)+'%'),span('','of ballots'));
  const b=button('vote-kind26 kind-desk26','Show reporting details • S',()=>a.panel('stats'),head,line,small);
  body.append(b);
 }
 const note=div('kind-credit26');
 if(!v.county&&s.progress.counties)note.append(span('',fmt(s.progress.countiesStarted)+' of '+fmt(s.progress.counties)+' counties reporting'));
 else if(v.county&&!r.done&&Number.isFinite(r.next)&&r.next>v.frame.t&&r.next<=v.frame.max)note.append(span('','Next update ~ '+clock(r.next,v.frame.base)));
 if(note.childElementCount)body.append(note);
 return body;
}
function methodsBoard(v,a,change,solo=false){
 const s=methodReport(v);if(!s)return null;
 const r=v.shown;
 const seat=v.race?.houseLocal?require('./house-card').seatName(v.race):v.state;
 const place=v.county?shortCounty(r.name):names[v.state];
 const title=sideHeading(v,shortOffice(v.type)+' '+seat,place,change);
 const scope=solo?(v.race?.houseLocal?seat+(v.county?' • '+place:''):place):null;
 const sub=[scope,s.mi?'Excludes write-ins':null].filter(Boolean).join(' • ');
 const top=div('ballot-heading26',flexText(s.split?'Vote by method':v.race?.houseLocal?'Est. reporting by method':'Reporting by method','center'),sub?flexText(sub,'center'):null);
 if(!s.split)top.title='Decision Desk • '+clock(v.frame.t,v.frame.base)+' • Estimated ballot shares';
 const inner=s.split?methodTotals(v,a,parts26(v)):progressBoard(v,a,s);
 const box=div('pack26 method-board26'+(s.split?' mi-split26':'')+(solo?' lone-method26':''));
 if(!solo)box.append(title);
 box.append(top);
 if(!s.split&&s.units.length<4&&r.cs.length>=2)box.append(resultBar(r,v,a,true));
 box.append(inner);
 return box;
}
module.exports={methodReport,parts26,methodsBoard};
