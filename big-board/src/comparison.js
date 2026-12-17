'use strict';
// Match like geographies, independently of the active candidate or which side
// currently leads. The real-world data module is never used by campaign frames.
const {candidate,summarise,pointMargin}=require('./results');
const {office,names}=require('./names');
const keyFor=r=>r.firstRound?'november':r.year+'-'+r.type;
const shortOffice=t=>({president:'Pres',usHouse:'House',usSenate:'Sen',governor:'Gov'})[t]||office(t);
const layerName=(r,short=false)=>r.firstRound?'Nov 3 • House':r.year+' '+(short?shortOffice(r.type):office(r.type));
const usesComparison=mode=>['then','now','shift','changes'].includes(mode);
const tintable=p=>p==='D'||p==='R';
const store=new Map(),parts=new WeakMap();
let data,areaTable;
function benchmark(id,county){
 const key=id+':'+(county||'');
 if(store.has(key))return store.get(key);
 if(!data)data=require('../data/benchmarks.json');
 const q=data[id];
 if(!q)return null;
 const ref=id.slice(5),year=+id.slice(0,4);
 const type=ref.startsWith('SEN-')?'usSenate':ref.startsWith('GOV-')?'governor':'usHouse';
 const state=type==='usHouse'?ref.slice(0,2):ref.slice(-2);
 const district=type==='usHouse'?(Number(ref.split('-')[1])||1):null;
 let votes,place;
 if(county){
  if(!q.l)return null;
  if(!areaTable)areaTable=require('../data/midterms.json').areas;
  const areas=areaTable;
  if(!parts.has(q))parts.set(q,new Map(Object.keys(q.l).map(k=>[areas[k]?.[0],k])));
  const fips=parts.get(q).get(county);
  if(!fips)return null;
  votes=q.l[fips];place=areas[fips][1];
 }
 const cs=q.v.map(([name,party,n],i)=>{
  const c=candidate({name,party},i,votes?votes[i]:n);
  if(name.includes('Huckabee Sanders'))c.last='Huckabee Sanders';
  if(name.includes('Lujan Grisham'))c.last='Lujan Grisham';
  return c;
 });
 const etc=votes?votes[2]:q.n-cs.reduce((s,c)=>s+c.v,0);
 const one=cs[0]?.v||0,two=cs[1]?.v||0;
 // A remainder can contain several candidates. It cannot be called a
 // candidate, and no leader is shown if it could conceal a local winner.
 const first=one>two?0:two>one?1:-1;
 const r=summarise({id:key,year,type,state,name:place,cs,district,party:null,stage:'general',
  status:'final',counted:1,done:true,weight:0,historical:true,novemberBallot:q.nov||false,
  rankedNote:q.rcv||null,extra:!!q.special,byDistrict:type==='usHouse',portion:!!county&&type==='usHouse'},
  q.nov?-1:first,etc);
 if(county&&etc>=Math.max(one,two)){r.win=null;r.lead=null;r.partialChoices=true}
 store.set(key,r);
 return r;
}
function extraHistory(r,county){
 if(!r?.ref||r.party)return [];
 const house=r.type==='usHouse';
 if(!house&&(r.district!=null||r.type==='publicServiceCommissioner'&&['LA','MT'].includes(r.state)))return [];
 const keys=house?['2024:'+r.ref]:[2024,2022,2020].flatMap(year=>{
  const order=r.type==='governor'?['GOV','SEN']:['SEN','GOV'];
  return order.map(x=>year+':'+x+'-'+r.state);
 });
 return keys.map(k=>benchmark(k,county)).filter(q=>q?.total&&!q.partialChoices);
}
function elections(f,r,county,decision,pinned,only){
 if(!r)return [];
 const skip=only&&f.settings.midterms&&only!=='november'&&!only.endsWith('-president');
 let list=skip?[]:(f.history(r,county,f.year)||[]);
 if(decision&&r.type!=='president'&&list.some(h=>h.type==='president')){
  list=[...list.filter(h=>h.type==='president'),...list.filter(h=>h.type!=='president')];
 }
 if(f.settings.midterms&&(!only||skip))list=[...list,...extraHistory(r,county)];
 if(r.december){
  const first=f.settings.firstRound?.(r,county);
  if(first)list=[first,...list];
 }
 const index=pinned?list.findIndex(x=>keyFor(x)===pinned):-1;
 if(index>0)list=[list[index],...list.slice(0,index),...list.slice(index+1)];
 return list;
}
function comparableMargin(r){
 if(!r?.total||r.partialChoices||r.partialMargin)return null;
 // With a named pair and a residual, require both main parties. Otherwise
 // a non-displayed candidate could change the partisan margin.
 if(r.other&&(!r.cs.some(c=>c.party==='D')||!r.cs.some(c=>c.party==='R')))return null;
 return pointMargin(r);
}
function change(now,then){
 const a=comparableMargin(now),b=comparableMargin(then);
 return a==null||b==null?null:a-b;
}
function sides(now,then,local){
 const prior=then?.win||then?.lead;
 const today=local?now?.lead:now?.win;
 if(!tintable(prior?.party)||!tintable(today?.party))return null;
 return prior.party===today.party?'same':today.party;
}
function* entries(v){
 if(v.state){
  if(v.districtView){for(const r of v.stateRaces)yield [r,r,false]}
  else if(v.locals.size){for(const area of v.locals.values())if(!area.unmapped)yield [v.race,area,true]}
  else if(v.race)yield [v.race,v.race,false];
 }else if(v.nationMap){
  for(const area of v.nationMap.values())for(const {seat,data} of area.slices||[area]){
   for(const row of data.values())if(!row.unmapped)yield [seat,row,true];
  }
 }else{
  for(const r of v.races)yield [r,r,false];
 }
}
function fill(v,all,desired){
 const groups=new Map();
 let count=0;
 for(const [race,r,local] of entries(v)){
  count++;
  const prior=elections(v.frame,race,local?r.id:null,v.newLook,null,all?null:desired);
  for(const q of prior){
   // A whole county's presidential vote is informative in a column but
   // cannot colour just its fragment inside a congressional district.
   if(local&&r.part&&!q.portion&&!q.firstRound||!q.total||q.partialChoices)continue;
   const k=keyFor(q);
   if(!all&&desired&&k!==desired)continue;
   let group=groups.get(k);
   if(!group){group={key:k,example:q,rows:new Map()};groups.set(k,group)}
   if(!group.rows.has(r))group.rows.set(r,{race,r,local,q});
   if(!all&&desired)break;
  }
 }
 const list=[...groups.values()].sort((a,b)=>b.rows.size-a.rows.size||
  Number(b.example.firstRound||false)-Number(a.example.firstRound||false)||
  b.example.year-a.example.year||Number(b.example.type==='president')-Number(a.example.type==='president'));
 return {list,count};
}
function comparisons(v){
 if(!v.comparisons)v.comparisons=fill(v,true);
 return v.comparisons;
}
function matchLayer(v,selected){
 const data=fill(v,false,selected);
 const group=data.list[0];
 v.layer=group||{key:selected,example:null,rows:new Map()};
 v.layer.count=data.count;
 if(!group)return;
 for(const [r,o] of group.rows)v.previous.set(v.nationMap?r:r.id,o.q);
}
function changes(group){
 const a=[],count={D:0,R:0,same:0,other:0};
 if(group)for(const {r,q,local,race}of group.rows.values()){
  const side=sides(r,q,local);
  count[side||'other']++;
  if(side&&side!=='same'){
   const name=local?r.name+(race?.district?' • '+race.state+'-'+race.district:''):race.district?race.state+'-'+race.district:names[race.state];
   a.push({r,q,race,local,name,side,diff:change(r,q)});
  }
 }
 a.sort((a,b)=>b.r.total-a.r.total||a.name.localeCompare(b.name));
 return {items:a,count};
}
module.exports={elections,comparisons,matchLayer,usesComparison,sides,changes,change,keyFor,layerName,comparableMargin};
