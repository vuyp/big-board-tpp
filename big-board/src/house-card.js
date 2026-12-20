'use strict';
// Single source for the scope label on the ticket, map, sidecar and stats.
const {fmt}=require('./ui');
const {shortCounty}=require('./names');
const seatName=r=>r.state+'–'+String(r.district).padStart(2,'0');
const areaName=r=>r.state==='LA'?'parish':/ city$/i.test(r.name)?'city':r.state==='AK'?'area':'county';
function population(r){
 const share=r.fraction*100;
 const value=share<.05?'<0.1':share>99.95?'>99.9':share.toFixed(1).replace(/\.0$/,'');
 return value+'% of the '+areaName(r)+' population';
}
function scope(r){
 return r?.name&&r.estimated?'Est. vote':'';
}
function source(r){
 if(!r.houseLocal && r.estimated)return r.name+' • Estimated special election vote';
 return [seatName(r),r.name,r.part?population(r):null,r.estimated?r.archivePortion?'Estimated House vote in this district':'Local estimate from Decision Desk returns':'District total'].filter(Boolean).join(' • ');
}
function report(body,v,a,{row,tag,title}){
 const {race:r,shown:x}=v;
 if(!r?.houseLocal||v.overview||v.selection||!v.state)return;
 if(v.county){
  const share=r.total?(100*x.total/r.total).toFixed(1)+'% of district vote':null;
  const info=[x.part?population(x):null,share].filter(Boolean).join(' • ');
  const back=row(seatName(r)+' • '+(x.estimated?'Local estimate':'District total'),info,tag('House'),()=>a.openLinked(r,null));
  back.title=source(x);body.append(back);
  return;
 }
 const places=Array.from(v.locals.values()).sort((x,y)=>y.total-x.total||y.expected-x.expected||x.name.localeCompare(y.name));
 if(!places.length)return;
 const region=r.state==='LA'?'parishes':r.state==='AK'?'areas':r.state==='VA'?'counties and cities':'counties';
 body.append(title(seatName(r)+(r.estimatedAreas?' • Est. vote':'')));
 const more=places.length>6;
 if(more)body.append(row('All '+places.length+' '+region,null,tag('F'),()=>a.panel('find','county')));
 for(const q of more?places.slice(0,4):places){
  const label=q.total?fmt(q.total)+' votes'+(q.lead?' • '+q.lead.last:''):'Awaiting returns';
  const line=row(shortCounty(q.name),label,tag(require('./results').displayPct(q.counted,q.done)+'% in'),()=>a.openLinked(r,q.id));
  line.title=source(q);body.append(line);
 }
}
function methods(v){
 if(v.county)return v.shown?.methods;
 if(!v.race?.houseLocal)return v.frame.settings.progress?.(v.state);
 const counted=[0,0,0,0],shares=[0,0,0,0];
 let total=0;
 for(const r of v.locals.values()){
  if(!r.methods)continue;
  total+=r.expected;
  for(let j=0;j<4;j++){
   const w=r.methods.shares[j]*r.expected;
   shares[j]+=w;
   counted[j]+=w*r.methods.counted[j];
  }
 }
 if(!total)return;
 return {shares:shares.map(w=>w/total),counted:counted.map((w,j)=>shares[j]?w/shares[j]:0)};
}
module.exports={report,source,scope,seatName,population,methods};
