'use strict';
// A sequence describes decisions, never stored results. Each tap resolves
// against the current public frame, including both sides of a comparison.
const {leftIn}=require('./outstanding');
const {elections,keyFor,change}=require('./comparison');
const visible=q=>!!q&&!q.unmapped&&!q.partialChoices&&!q.suspect&&!q.combined&&!q.interrupted;
const usable=q=>visible(q)&&q.total>0;
const remaining=q=>!q||q.done||q.unknownPct?0:Math.max(0,q.outstanding??leftIn(q));
const localityKey=(r,id)=>r.id+'/'+id;
function locales(f,r,shown=new Map(),before=new Map(),first=null,preferLeft=false){
 if(!r.total||!r.hasCounties)return [];
 const areas=f.counties(r).filter(usable);
 if(areas.length<2&&!areas.some(x=>x.part&&r.estimatedAreas))return [];
 const batch=q=>Math.max(0,q.total-(before.get(q.id)??q.total));
 const top=Math.max(1,...areas.map(q=>q.total));
 const out=Math.max(1,...areas.map(remaining));
 const increment=Math.max(1,...areas.map(batch));
 const leader=first?.lead?.party||r.lead?.party;
 const score=q=>{
  const magnitude=Math.sqrt(q.total/top);
  const opposite=q.lead&&leader&&q.lead.party!==leader;
  const close=q.lead?Math.max(0,1-q.margin*4):0;
  const gain=batch(q)/increment;
  const pending=remaining(q)/out;
  const seen=shown.get(localityKey(r,q.id))||0;
  return magnitude*(first?.77:.85)+close*.21+gain*(first?.54:.94)+
   (opposite?(first?.74:.13):0)+pending*(preferLeft?.91:first?.35:.56)-Math.min(4,seen)*.47;
 };
 return areas.filter(q=>q.id!==first?.id&&(!first||q.total>=Math.min(2200,first.total*.03)||batch(q)>increment*.09||remaining(q)>out*.15)).map(q=>({key:q.id,score:score(q),row:q,drop:batch(q),left:remaining(q)}))
  .sort((a,b)=>b.score-a.score||b.row.total-a.row.total||a.key.localeCompare(b.key));
}
function comparison(f,r,local,same=false){
 if(r.party||r.rankedRound||typeof f.history!=='function'||r.multi||r.callOnly)return null;
 const prior=elections(f,r,local?.id||null,true).filter(q=>q.total&&q.sorted?.length>=2&&
  (!local?.part||q.portion||q.firstRound)&&!q.partialChoices);
 if(!prior.length)return null;
 const best=prior.find(q=>q.firstRound)||prior.find(q=>q.type===(same?r.type:'president'))||prior[0];
 const delta=change(local||r,best);
 return {compare:keyFor(best),delta,second:best===prior[0]&&prior[1]?.type===best.type&&prior[1].year!==best.year};
}
function rankedPair(f,r,county,pool){
 if(!county||r.party||r.rankedRound||county.parent)return;
 // A split county can span several competitive House seats. The other
 // card has its own district, candidates, totals, and reporting clock.
 if(r.type==='usHouse'&&r.houseLocal&&county.part){
  let best;
  const group=f.districts?.countySeats?.(r.state,county.id);
  if(!group?.length)return;
  for(const other of pool){
   if(!other.houseLocal||!other.total||other.id===r.id||other.state!==r.state||
     !group.includes(+other.district)||other.rankedRound||other.interrupted||other.party)continue;
   const q=f.counties(other).find(x=>x.id===county.id&&x.part&&usable(x));
   if(!q||q.total<Math.min(1500,county.total*.05))continue;
   const difference=Math.abs(change(q,county)||0)+(q.lead&&county.lead&&q.lead.party!==county.lead.party?8:0);
   if(difference>=4&&(!best||difference>best.difference))best={other,q,difference};
  }
  return best;
 }
 if(r.district!=null||r.type==='usHouse'||county.part)return;
 const relatives=pool.filter(other=>other.id!==r.id&&other.state===r.state&&other.district==null&&
  ['president','usSenate','governor'].includes(other.type)&&other.hasCounties&&other.total&&!other.rankedRound&&!other.interrupted);
 let best;
 for(const other of relatives){
  const q=f.counties(other).find(x=>x.id===county.id&&usable(x));
  if(!q||q.part||q.parent)continue;
  const swap=q.lead&&county.lead&&q.lead.party!==county.lead.party;
  const difference=Math.abs(change(q,county)||0)+(swap?8:0);
  if(difference>=3&&(!best||difference>best.difference))best={other,q,difference};
 }
 return best;
}
function tables(f,r){
 return new Map((r.hasCounties?f.counties(r):[]).filter(visible).map(q=>[q.id,q.total]));
}
function begin(f,r,index,visit,focus,reason,memory){
 const preview=!r.total;
 const recent=memory.take(r.id);
 const hasLocal=r.hasCounties&&r.total&&!r.rankedRound&&!r.callOnly;
 const pending=hasLocal&&!r.done&&!r.unknownPct&&r.counted>0&&r.counted<.991;
 const changed=reason==='lead'||reason==='batch';
 const needsCount=pending&&(!r.win||r.houseLocal||r.battleground);
 const tight=r.total&&r.margin<.06;
 const variety=(index+visit)%5;
 const sequence=[];
 if(preview){
  // Even before the polls close there may be a useful prior result.
  if(!r.party)sequence.push('prior');
 }else if(hasLocal){
  if(needsCount&&(r.houseLocal||tight||variety===1||variety===3)){
   sequence.push(r.houseLocal||variety!==3?'progress':'left');
  }else if(!r.party&&variety===2)sequence.push('prior');
  sequence.push('first');
  if(!r.party&&variety!==2)sequence.push('match');
  if(!r.party&&variety===2)sequence.push('otherOffice');
  if(variety===0||variety===3||variety===4||focus){
   sequence.push('contrast');
   if(!r.party&&(variety===0||focus))sequence.push('match');
  }
  if(tight||changed||focus||variety===1)sequence.push('return');
 }else if(!r.party){
  sequence.push('prior');
 }
 const story={id:r.id,index,visit,sequence,preferLeft:!!needsCount,previous:recent||tables(f,r),
  count:r.total,reason,focus,local:null,step:0,compared:false};
 const first={kind:'race',id:r.id,type:r.type,reason,duration:preview?5300:changed||tight?7900:6100,
  monitor:focus?'watch':f.settings.countAt&&r.total?'velocity':'state',mark:tight&&r.gap&&changed?'gap':null};
 return {story,first};
}
function continuation(f,r,pool,story,memory){
 const s=story;
 const race={kind:'race',type:r.type,id:r.id};
 const areas=()=>f.counties(r);
 const home=()=>s.local&&areas().find(q=>q.id===s.local&&usable(q));
 if(!s.count&&r.total&&r.hasCounties&&!r.rankedRound){
  s.count=r.total;
  s.sequence=['first',...(!r.party?['match']:[]),'return'];
 }
 while(s.sequence.length){
  const action=s.sequence.shift();
  if(action==='district'){
   return {...race,duration:4800,reason:'district',monitor:'state'};
  }
  if(action==='progress'||action==='left'){
   if(!r.total||r.done||r.unknownPct||r.counted>.995||!r.hasCounties)continue;
   const valid=areas().filter(x=>!x.unmapped&&!x.unknownPct&&!x.combined);
   if(valid.length<2||!valid.some(x=>x.total&&!x.suspect))continue;
   const values=valid.map(x=>x.counted||0);
   const volume=action==='left'&&remaining(r)&&valid.some(x=>remaining(x));
   if(!volume&&Math.max(...values)-Math.min(...values)<.025)continue;
   s.step++;
   return {...race,detail:true,mapMode:volume?'call':'in',remaining:!!volume,
    reason:volume?'outstanding':'reporting',monitor:'count',duration:volume?6600:4950};
  }
  if(action==='prior'||action==='match'){
   const local=action==='match'?home():null;
   if(action==='match'&&!local||action==='prior'&&s.local)continue;
   const comparisonData=comparison(f,r,local,!local&&s.index%3===2);
   if(!comparisonData)continue;
   const {compare,second,delta}=comparisonData;
   const secondCol=!local&&second&&(!r.total||s.visit%3===2);
   s.compared=true;s.step++;
   return {...race,...(local?{kind:'county',county:local.id,detail:true}:{}),
    compare,columns:secondCol?2:1,reason:'comparison',duration:secondCol?9650:local?8050:7200,
    monitor:'state',mark:local&&Math.abs(delta||0)>=4&&s.index%2===0?'prior':null};
  }
  if(action==='first'||action==='contrast'){
   const old=home();
   if(action==='contrast'&&!old||!r.hasCounties||r.rankedRound||r.interrupted)continue;
   const ordered=locales(f,r,memory.shown,s.previous,old,s.preferLeft);
   const target=ordered[0];if(!target)continue;
   const {row:q,drop,left}=target;
   if(old&&q.total<Math.max(5,old.total*.035)&&!drop&&!left)continue;
   const key=localityKey(r,q.id);
   memory.shown.set(key,(memory.shown.get(key)||0)+1);
   s.step++;s.local=q.id;s.compared=false;
   const pair=s.sequence[0]==='match'&&!!comparison(f,r,q);
   const reason=drop?'drop':old?'contrast':s.preferLeft&&left?'uncounted':'local';
   return {...race,kind:'county',county:q.id,detail:true,reason,
    duration:pair?4650:drop||old?7450:6200,zoom:pair||old||r.houseLocal?'context':'close',
    monitor:drop&&f.settings.trace?'releases':s.preferLeft&&!pair?'count':'state',
    mark:(!pair&&s.index%3===1&&q.gap?'gap':null)};
  }
  if(action==='otherOffice'){
   const pair=rankedPair(f,r,home(),pool);if(!pair)continue;
   s.sequence.length=0;
   return {kind:'county',type:pair.other.type,id:pair.other.id,county:pair.q.id,reason:'sameCounty',
    duration:7500,monitor:'state',zoom:'context'};
  }
  if(action==='return'){
   if(!s.step||!s.local&&!s.compared)continue;
   const reported=r.total>s.count&&!r.done;
   const margin=!r.party&&!r.win&&r.total&&r.hasCounties&&s.index%3===1;
   return {...race,reason:'recap',duration:reported?6450:4600,monitor:f.settings.countAt?'velocity':'state',
    mapMode:margin?'margin':'call',detail:!!(margin&&r.houseLocal),
    mark:r.gap&&r.margin<.045&&s.index%2?'gap':null};
  }
 }
 return null;
}
// Bound retained locality data even on a multi-hour replay. Only IDs and
// counts from the last visit are kept, never full frames or future records.
function localMemory(){
 const cache=new Map(),shown=new Map();
 return {shown,take:id=>cache.get(id),remember(f,r){
  if(!r?.hasCounties)return;
  cache.delete(r.id);cache.set(r.id,tables(f,r));
  if(cache.size>30)cache.delete(cache.keys().next().value);
 },reset(){cache.clear();shown.clear()}};
}
module.exports={begin,continuation,localMemory,comparison,locales,remaining,usable};
