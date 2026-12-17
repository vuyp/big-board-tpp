'use strict';
/*
 * Read-only campaign district studies. An election is eligible only after
 * its year has ended. A stored count must match this exact plan and the
 * county ledger. Where a second tabulation is missing, allocate that
 * election on the other boundaries using the desk's pure tally functions.
 * Never call a map generator, store a table, or write a plan into the game.
 */
const {candidate,summarise,sum}=require('./results');
const {lastName,office,countyKey}=require('./names');
const {join}=require('path');
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const copyDemo=c=>({pop:+c.pop||0,demPop:+c.demPop||0,repPop:+c.repPop||0,indPop:+c.indPop||0});
const types=['president','usSenate','governor'];
const safe=a=>Array.isArray(a)?a:[];
function goodSource(q,names){
 if(!names?.length||!(+q.y>0)||!q.dn||!q.rn)return false;
 const columns=[q.d,q.r,q.t];
 if(!columns.every(c=>Array.isArray(c)&&c.length===names.length&&c.every(valid)))return false;
 return q.t.every((n,i)=>n>=q.d[i]+q.r[i])&&sum(q.d)>0&&sum(q.r)>0;
}
function recover(planId,q,count,totals){
 if(!planId)return null;
 const file=safe(q.bd).find(z=>z.k===planId);
 if(!file||!Array.isArray(file.v)||file.v.length!==count||!file.c?.length)return null;
 const choose=p=>file.c.findIndex(c=>c[0]===p);
 const di=choose(q.dn),ri=choose(q.rn);
 if(di<0||ri<0||di===ri||!file.v.every(a=>a?.length===file.c.length&&a.every(valid)))return null;
 const rows=file.v.map(a=>[a[di],a[ri],sum(a)]);
 if(!totals.every((n,i)=>sum(rows,a=>a[i])===n))return null;
 return {rows,kept:true,own:!!file.o};
}
function mixes(tally,info,past){
 const plan=past?info.prev:info.plan;
 const pieces=plan?.parts;
 if(!pieces?.length||pieces.length!==info.counties.length)return null;
 const counties=info.counties.map((c,i)=>({...copyDemo(c),pop:(past&&Number(plan.census?.[i]))||+c.pop||0}));
 const target=past?(plan.makeup?.length===plan.n?plan.makeup.map(([d,r,o])=>({demPop:d,repPop:r,indPop:o})):null):
    info.seats.length===plan.n?info.seats.map(copyDemo):null;
 const parts=pieces.map((area,i)=>{
  if(Number.isInteger(area)){
   const c=counties[i],t=c.demPop+c.repPop+c.indPop||1;
   return [{district:area,share:1,dem:c.demPop/t,rep:c.repPop/t,cells:1,of:1}];
  }
  return safe(area).map(([district,share,dem,rep,cells,of])=>({district,share,dem,rep,cells,of}));
 });
 if(!parts.every(a=>a.length&&a.every(p=>valid(p.district)&&p.district<plan.n&&Number.isFinite(p.share))))return null;
 return tally.calibrate(parts,counties,target);
}
function split(tally,mix,q,count,order,totals){
 if(!mix||!tally||!order)return null;
 const rows=order.map((county,i)=>({county,votes:[q.d[i],q.r[i],q.t[i]-q.d[i]-q.r[i]]}));
 const out=tally.tallyRace(mix,rows,['D','R','I'],count)?.districts;
 if(!out||out.length!==count||!out.every(xs=>xs.every(valid)))return null;
 const table=out.map(([d,r,o])=>[d,r,d+r+o]);
 if(!totals.every((n,i)=>sum(table,row=>row[i])===n))return null;
 return {rows:table,kept:false,own:false};
}
function asHistory(ref,seat){
 const [d,r,n]=ref.current.rows[seat-1]||[];
 if(!(n>0))return null;
 const cs=ref.names.map((name,i)=>candidate({name,party:i?'R':'D'},i,i?r:d));
 return summarise({id:'study:'+ref.state+':'+seat+':'+ref.id,year:ref.year,type:ref.type,district:seat,state:ref.state,label:office(ref.type),
   cs,stage:'general',counted:1,done:true,status:'final',start:0,weight:1,byDistrict:true,
   reallocated:!ref.current.own,stored:ref.current.kept},d>r?0:r>d?1:-1,n-d-r);
}
function studies(get,dd,tools){
 const cache=new Map();
 let lib=tools;
 function library(){
  if(lib===undefined)try{
   const root=join(__dirname,'..','..','decision-desk','src','engine','districts');
   lib={tally:require(join(root,'tally.js')),layout:require(join(root,'layout.js'))};
  }catch{lib=null}
  return lib;
 }
 function assemble(s,year){
  const source=get('nationStats')?._executiveGlobalModData?.['decision-desk'];
  const record=source?.districts?.states?.[s];
  const ledger=source?.ledger,stats=get(s.toLowerCase()+'Stats'),seats=stats?.usHouseDistricts;
  const {plan,prev,spec}=record||{};
  if(!plan?.assign||!spec?.pops||!Number.isInteger(plan.n)||!ledger?.seats||!stats?.counties?.length||!dd()?.atlas?.planKey||!library())return null;
  if(plan.n!==seats?.length||stats.counties.length!==spec.pops.length)return null;
  const names=ledger.names?.[s];
  const labels=new Map(stats.counties.map((c,i)=>[c.name,i]));
  const order=names?.map(n=>labels.get(n));
  if(order?.length!==stats.counties.length||order.some(i=>!valid(i))||new Set(order).size!==order.length)return null;
  const key=dd().atlas.planKey(s,'current');
  if(!key)return null;
  const oldId=prev?.assign?dd().atlas.planKey(s,'previous'):null;
  const labelled=seats.slice().sort((a,b)=>+a.district-+b.district);
  if(!labelled.every((x,i)=>+x.district===i+1))return null;
  const info={state:s,year,plan,prev,order,key,oldId,seats:labelled.map(copyDemo),counties:stats.counties.map(copyDemo),changed:new Set(),memo:new Map()};
  const old=!!oldId&&!!prev?.n&&prev.assign!==plan.assign;
  if(old&&plan.n>1){
   const common=plan.assign.length===prev.assign.length&&(!prev.spec||JSON.stringify(spec)===JSON.stringify(prev.spec));
   if(common){
    const one=lib.layout.decode(prev.assign,prev.assign.length),two=lib.layout.decode(plan.assign,plan.assign.length);
    for(let i=0;i<one.length;i++)if(one[i]!==two[i]){
     if(two[i]>=0)info.changed.add(two[i]+1);
     if(one[i]>=0&&one[i]<plan.n)info.changed.add(one[i]+1);
    }
   }else for(let i=1;i<=plan.n;i++)info.changed.add(i);
  }
  const refs=[];
  for(const type of types){
   const rows=safe(ledger.seats[type+'|'+s]).filter(q=>+q.y<year&&goodSource(q,names)).sort((a,b)=>b.y-a.y);
   const years=new Set();
   for(const q of rows){
    if(years.has(+q.y))continue;
    years.add(+q.y);
    refs.push({q,type});
   }
  }
  let currentMix,oldMix;
  function count(q,past){
   const totals=[sum(q.d),sum(q.r),sum(q.t)],n=past?prev.n:plan.n;
   const stored=recover(past?oldId:key,q,n,totals);
   if(stored)return stored;
   if(!past&&currentMix===undefined)currentMix=mixes(lib.tally,info,false);
   if(past&&oldMix===undefined)oldMix=mixes(lib.tally,info,true);
   return split(lib.tally,past?oldMix:currentMix,q,n,order,totals);
  }
  info.sources=refs;
  function tabulate(index,past){
   const id=index+'|'+past;
   if(info.memo.has(id))return info.memo.get(id);
   let result=null;
   try{result=count(refs[index].q,past)}catch{}
   info.memo.set(id,result);return result;
  }
  info.tabulate=tabulate;
  info.units=new Map(stats.counties.map((c,i)=>[countyKey(s,c.name),i]));
  info.areas=index=>{
   const tag='areas|'+index;
   if(info.memo.has(tag))return info.memo.get(tag);
   let result=null;
   try{
    const district=tabulate(index,false);
    if(currentMix===undefined)currentMix=mixes(lib.tally,info,false);
    if(district)result=require('./house-history').priorAreas(lib.tally,currentMix,order,refs[index].q,district.rows);
   }catch{}
   info.memo.set(tag,result);return result;
  };
  info.comparable=old&&refs.length>0&&info.changed.size>0&&prev.n>0&&!!prev.parts;
  return info;
 }
 function state(s,year){
  if(!s||!(year>0))return null;
  const k=s+'|'+year;
  if(!cache.has(k)){
   let z=null;try{z=assemble(s,year)}catch{}
   cache.set(k,z);
  }
  return cache.get(k);
 }
 function ballots(info,compare,filter){
  if(!info)return [];
  const out=[];
  for(const [index,{q,type}]of info.sources.entries()){
   if(filter&&!filter(type))continue;
   const current=info.tabulate(index,false);
   if(!current)continue;
   const former=compare?info.tabulate(index,true):null;
   if(compare&&!former)continue;
   out.push({id:type+'-'+q.y,type,state:info.state,year:+q.y,names:[q.dn,q.rn],last:[lastName(q.dn),lastName(q.rn)],current,former});
  }
  return out;
 }
 function decorate(races,year){
  let any=false;
  for(const race of races){
   if(race.party||race.type!=='usHouse'||!(race.district>0)||race.extra)continue;
   const info=state(race.state,year);
   if(!info)continue;
   const i=+race.district;
   race.planKey=info.key;
   race.redrawn=!!info.comparable&&info.changed.has(i);
   if(race.redrawn)any=true;
  }
  return any;
 }
 function history(r,year,original){
  if(!r?.planKey||r.type!=='usHouse'||r.party||r.extra)return original;
  const info=state(r.state,year);if(!info||!info.sources.length)return original;
  if(!info.history)info.history=ballots(info,false,t=>t==='president');
  const pres=info.history.map(q=>asHistory(q,r.district)).filter(Boolean);
  const first=info.plan.how==='drawn'?+info.plan.year+1:info.plan.voted||info.plan.year;
  // Retain the actual old House result only when those boundaries were
  // in force. A district number on a former map is not comparable by itself.
  const house=original.filter(q=>!first||Number(q.year)>=first);
  return [...house,...pres];
 }
 function localHistory(r,id,year){
  if(!r?.houseLocal||r.party||r.extra||!r.planKey)return [];
  const info=state(r.state,year),unit=info?.units.get(id),seat=+r.district;
  if(unit==null||!seat)return [];
  const key='unit|'+seat+'|'+unit;
  if(info.memo.has(key))return info.memo.get(key);
  const result=[];
  for(const [index,{q,type}]of info.sources.entries()){
   if(type!=='president')continue;
   const group=info.areas(index)?.[unit];
   const piece=group?.find(p=>p.seat===seat-1);
   if(!piece||!sum(piece.votes))continue;
   const [d,b,other]=piece.votes,portion=group.length>1;
   const cs=[candidate({name:q.dn,party:'D'},0,d),candidate({name:q.rn,party:'R'},1,b)];
   const row=summarise({id,year:+q.y,type,state:r.state,district:seat,label:office(type),cs,
    stage:'general',counted:1,done:true,status:'final',start:0,weight:1,portion,
    byDistrict:portion,reallocated:portion},d>b?0:b>d?1:-1,other);
   if(other&&other>=Math.min(d,b))row.partialMargin=true;
   if(other&&other>=Math.max(d,b)){row.partialChoices=true;row.lead=null;row.win=null}
   result.push(row);
  }
  info.memo.set(key,result);
  return result;
 }
 function compare(r,year){
  const info=state(r.state,year);
  if(!info?.comparable)return null;
  if(!info.ballots)info.ballots=ballots(info,true);
  return info.ballots.length?{ballots:info.ballots,plan:info.plan,prev:info.prev}:null;
 }
 return {clear:()=>cache.clear(),state,decorate,history,localHistory,compare};
}
module.exports={studies,goodSource,recover,asHistory,mixes};
