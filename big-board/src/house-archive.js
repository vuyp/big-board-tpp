'use strict';
// Reopen a completed House race using only that election's data. Old saves
// have district totals but no by-candidate local count. The available map,
// its census and earlier county returns define an explicit estimate there.
const {sum,locality,limit}=require('./results');
const {countyKey,clean}=require('./names');
const {distribute,block,norm}=require('./house-local');
const array=x=>Array.isArray(x)?x:[];
const count=x=>Number.isSafeInteger(x)&&x>=0;

function restoredCells(r,units,saved){
 if(!saved || saved.cells?.length!==units.length || saved.people?.length!==r.cs.length)return;
 const used=new Set();
 const order=r.cs.map(c=>{
  const matches=saved.people.map(([id,name],j)=>({id,name,j})).filter(q=>clean(q.name)===clean(c.name)&&
   (q.id==null||c.id==null||String(c.id)===String(q.id)));
  if(matches.length!==1||used.has(matches[0].j))return -1;
  used.add(matches[0].j);return matches[0].j;
 });
 if(order.includes(-1))return;
 const rows=new Map(saved.cells.map(a=>[a[0],a.slice(1)]));
 const values=units.map(u=>order.map(j=>rows.get(u.unit)?.[j]));
 if(!values.every(a=>a.every(count))||r.cs.some((c,j)=>sum(values,row=>row[j])!==c.v))return;
 return values;
}
function baseline(ledger,state,year){
 const names=array(ledger?.names?.[state]);
 const ballots=[];
 for(const type of ['president','governor','usSenate']){
  for(const suffix of type==='usSenate'?['','|1','|2','|3']:['']){
   for(const row of array(ledger?.seats?.[type+'|'+state+suffix])){
    if(row.y<=year&&year-row.y<=6&&['t','d','r'].every(k=>row[k]?.length===names.length&&row[k].every(count)))ballots.push(row);
   }
  }
 }
 const sorted=ballots.sort((a,b)=>b.y-a.y);
 const result=new Map();
 for(const [i,name] of names.entries()){
  const turnout=sorted.find(x=>x.t[i]>0&&x.y===year);
  const partisan=sorted.find(x=>x.d[i]>0&&x.r[i]>0&&x.d[i]+x.r[i]<=x.t[i]);
  if(!turnout&&!partisan)continue;
  const parts=partisan?norm([partisan.d[i],partisan.r[i],partisan.t[i]-partisan.d[i]-partisan.r[i]]):null;
  result.set(countyKey(state,name),{turnout:turnout?.t[i],parts});
 }
 return result;
}
function unitsFor(record,names,state,profile){
 const {plan,spec}=record;
 if(!names?.length||names.length!==plan?.parts?.length)return;
 const groups=new Map(),codes=new Set();
 for(const [i,p] of plan.parts.entries()){
  const name=names[i];
  if(!name)return;
  const key=countyKey(state,name);
  if(!key||codes.has(key))return;
  codes.add(key);
  const base=profile.get(key), residents=+plan.census?.[i]||+spec?.pops?.[i]||0;
  const size=base?.turnout||residents;
  const pieces=Number.isInteger(p)?[[p,1]]:array(p);
  if(!pieces.length||pieces.some(a=>!count(a?.[0])||a[0]>=plan.n||!Number.isFinite(a[1])||a[1]<0))return;
  const weights=norm(pieces.map(row=>row[1]));
  const first=base?.parts||[.4,.4,.2];
  for(const [at,[district,,dem,rep]] of pieces.entries()){
   const fraction=weights[at];
   if(!(fraction>0))continue;
   const d=Number.isFinite(dem)?dem:first[0],r=Number.isFinite(rep)?rep:first[1];
   const bloc=block({dem:d,rep:r,ind:limit(1-d-r)});
   if(!groups.has(district+1))groups.set(district+1,[]);
   groups.get(district+1).push({unit:i,name,id:key,fraction,part:pieces.length>1,weight:size*fraction,bloc});
  }
 }
 return groups;
}
function portionRows(r,units,saved=null){
 if(!units?.length||!r?.cs?.length||!r.total)return [];
 const values=restoredCells(r,units,saved) || distribute(r.cs.map(c=>c.v),norm(units.map(u=>u.weight)),units,r.cs);
 return units.map((u,i)=>{
  const votes=values[i];
  const row=locality(r,{name:u.name,votes,total:sum(votes),outVotes:0,counted:1,done:true});
  return {...row,part:u.part,district:r.district,houseLocal:true,estimated:units.length>1,
   fraction:u.fraction,unit:u.unit,archivePortion:true};
 });
}
function historicalHouse(get,year,plans){
 const ledger=get('nationStats')?._executiveGlobalModData?.['decision-desk']?.ledger;
 const groups=new Map(),memo=new WeakMap();
 for(const [id,record] of Object.entries(plans)){
  const stats=get(id.toLowerCase()+'Stats');
  const names=record.names||stats?.counties?.map(c=>c.name);
  const units=unitsFor(record,names,id,baseline(ledger,id,year));
  if(units)groups.set(id,units);
 }
 const pieces=r=>groups.get(r.state)?.get(r.district);
 function attach(r){
  const units=pieces(r);
  if(!units?.length)return;
  r.hasCounties=r.houseLocal=true;
  r.estimatedAreas=units.length>1;
 }
 function rows(r){
  if(!memo.has(r)){
   const archive=ledger?.houseYears?.[r.year]?.[r.state];
   const saved=archive && ledger.houseMaps?.[archive.map]?.plan?.assign===plans[r.state]?.plan?.assign?
    archive.seats?.[r.district]:null;
   memo.set(r,portionRows(r,pieces(r),saved));
  }
  return memo.get(r);
 }
 return {attach,rows};
}
module.exports={historicalHouse,unitsFor,portionRows,restoredCells};
