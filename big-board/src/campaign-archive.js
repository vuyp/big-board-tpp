'use strict';
// A read-only catalogue of completed general elections. The archive in some
// game versions also contains setup records and primary ballots under the
// same heading. Only accept a dated, named general-election candidate list.
const {ids,names}=require('./names');
const {makeFrame}=require('./results');
const stateOf=name=>ids.find(s=>s===name||names[s]===name);
const array=v=>Array.isArray(v)?v:[];
const valid=r=>r?.cands?.length&&r.cands.some(c=>c?.name&&c.party&&(+c.votes>0||+c.totVotes>0));
const first=p=>Number(p.voted)||(Number(p.year)+(p.how==='drawn'?1:0));
function planInUse(record,year,count,maxSeat=count){
 if(!record)return null;
 const {plan,prev,key,spec}=record;
 // A party can leave a seat uncontested or an archive can omit a
 // contest. The saved plan, rather than the row count, defines its size.
 const fits=p=>!!p?.assign&&p.n>=maxSeat&&p.n>=count&&first(p)>0&&first(p)<=year&&(!p.until||year<=+p.until);
 if(fits(plan))return {key,spec,plan};
 if(fits(prev)&&(!plan?.voted||year<+plan.voted))return {key,plan:prev,spec:prev.spec||spec};
 return null;
}
function campaignArchive(get,hist,districts){
 let summary=null;
 const completed=y=>Number.isInteger(y)&&y>0&&(y<+get('currentYear')||y===+get('currentYear')&&+get('weekNum')>=45);
 function schedule(){
  const now=get('currentYear')+'/'+get('weekNum');
  if(summary?.now===now)return summary.rows;
  const collected=new Map();
  function register(y,type){
   if(!completed(y))return;
   if(!collected.has(y))collected.set(y,new Set());
   collected.get(y).add(type);
  }
  for(const y of hist.years())register(y,'president');
  for(const type of ['usSenate','usHouse','allGov','governor']){
   for(const e of hist.browse(type)){
    if(type==='governor'?valid(e):array(e.elections).some(valid))register(+e.year,type==='allGov'?'governor':type);
   }
  }
  const rows=[...collected].map(([year,types])=>({year,types:[...types]})).sort((x,y)=>y.year-x.year);
  summary={now,rows};return rows;
 }
 function frame(y){
  const year=+y;
  const table=schedule();
  const edition=table.find(x=>x.year===year);
  if(!edition||!completed(year))return null;
  const pres=edition.types.includes('president')?hist.frame(year):null;
  const races=pres?.races.slice()||[];
  const seen=new Set(),plans={},counts=new Map();
  const desk=get('nationStats')?._executiveGlobalModData?.['decision-desk'];
  const records=desk?.districts?.states;
  const ledger=desk?.ledger;
  const take=({raw,type,state,district=null,extra=false,cl=null})=>{
   if(!state||!valid(raw))return;
   const index=[type,state,district,extra].join('-');
   if(seen.has(index))return;
   const list=hist.list(type,state,district);
   const original=!extra&&list.find(q=>q.year===year);
   const result=hist.saved(raw.cands,year,type,state,0,district);
   if(!result?.total)return;
   if(!extra&&original&&original.total!==result.total)return;
   const row={...result,id:result.id+(extra?':special':''),senateClass:cl,extra,expected:result.total,unopposed:result.cs.length===1,
    hasCounties:!extra&&type!=='usHouse'&&!!hist.historicalCounty(type,state,year).size,
    lastRound:raw.runoff===true,archivedBallot:true};
   if(extra && type==='usSenate'){
    const recorded=hist.historicalCounty(type,state,year,null,row);
    if(recorded?.size)row.hasCounties=true;
   }
   hist.seatContext(row,year);
   if(typeof raw.gain==='boolean'&&row.win){
    row.gain=raw.gain;
    if(!raw.gain)row.priorParty=row.win.party;
    else if(row.priorParty===row.win.party)row.priorParty=null;
   }
   if(type==='usHouse')counts.set(state,(counts.get(state)||0)+1);
   races.push(row);seen.add(index);
  };
  for(const type of ['usSenate','usHouse','allGov']){
   for(const e of hist.browse(type).filter(e=>+e.year===year)){
    const cl=+e.senateClass||null;
    const regular=cl?new Set(array(get('usSenate'+cl+'Array')).map(x=>x?.[127]).filter(s=>names[s])):null;
    const senate=new Set();
    for(const raw of array(e.elections)){
     if(!valid(raw))continue;
     if(type==='usHouse'){
      const parts=String(raw.district).match(/^(.+?)\s*-\s*District\s+(\d+)$/i);
      if(parts&&+parts[2]>0)take({raw,type,state:stateOf(parts[1]),district:+parts[2]});
     }else{
      const state=stateOf(raw.district);
      if(!state)continue;
      const extra=type==='usSenate'&&(senate.has(state)||regular?.size>=30&&!regular.has(state));
      take({raw,type:type==='allGov'?'governor':type,state,extra,cl:extra?null:cl});
      senate.add(state);
     }
    }
   }
  }
  for(const raw of hist.browse('governor'))if(+raw.year===year)take({raw,type:'governor',state:stateOf(raw.state)});
  if(!races.length)return null;
  const house=races.filter(r=>r.type==='usHouse');
  for(const [s,n]of counts){
   const elected=house.filter(r=>r.state===s);
   const maxSeat=Math.max(...elected.map(r=>r.district));
   const kept=ledger?.houseMaps?.[ledger?.houseYears?.[year]?.[s]?.map];
   const source=kept||planInUse(records?.[s],year,n,maxSeat);
   if(!source?.spec||!source.plan?.parts)continue;
   if(elected.every(r=>Number.isInteger(r.district)&&r.district>=1&&r.district<=source.plan.n))plans[s]=source;
  }
  const localHouse=require('./house-archive').historicalHouse(get,year,plans);
  for(const r of house)localHouse.attach(r);
  // Statewide returns from other offices appear in the same drawer, but a
  // renumbered seat is not an old result for the present district.
  function history(r,area,before){
   let rows=hist.comparisons(r,area,before);
   if(r.type==='usHouse'){
    const n=counts.get(r.state),plan=plans[r.state]?.plan;
    if(plan)rows=rows.filter(q=>first(plan)<=q.year);
    else if(records?.[r.state])rows=rows.filter(q=>n===1&&hist.list('usHouse',r.state,2).every(o=>o.year!==q.year));
   }
   return rows;
  }
  const locals=r=>r.houseLocal?localHouse.rows(r):r.hasCounties?[...hist.historicalCounty(r.type,r.state,year,null,r.extra?r:null).values()]:[];
  const draw=Object.keys(plans).length&&districts?districts:null;
  let started=false;
  const yearsFor=type=>table.filter(e=>e.types.includes(type)).map(e=>e.year);
  const settings={...pres?.settings,campaignArchive:true,years:table.map(e=>e.year),catalogue:table,yearsFor,game:true,
   plans:Object.keys(plans).length,home:get('stateStats')?.id,planFor:s=>plans[s]?.plan};
  const result=makeFrame({year,week:45,t:1,max:1,base:0,mode:'archive',races,locals,history,districts:draw,settings});
  if(districts)districts.reset();
  if(draw)settings.openPlans=()=>{
   if(started)return;
   started=true;districts.start(house,plans);
  };
  return result;
 }
 const latest=()=>{const all=schedule();return all.find(x=>x.types.some(t=>t!=='governor'))?.year||all[0]?.year};
 return {frame,latest,schedule,clear:()=>{summary=null}};
}
module.exports={campaignArchive,planInUse};
