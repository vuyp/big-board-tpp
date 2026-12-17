'use strict';
/*
 * A sequence of dated public reports. The first point is 18:00 Eastern on
 * November 3. Time in the game and the live board is 36 seconds per tick.
 * Each local entry replaces the previous cumulative count, so corrections
 * work in either direction. The base archive supplies geography and the
 * ballot only. No candidate starts with votes, a call or an elimination.
 */
const {candidate,summarise,makeFrame,clock}=require('./results');
const {targets26}=require('./scoreboard');

const atOrBefore=(rows,n)=>{
 let lo=0,hi=rows.length;
 while(lo<hi){const i=(lo+hi)>>>1;if(rows[i][0]<=n)lo=i+1;else hi=i}
 return lo-1;
};
// The 2026 change to standard time was on November 1.
function nightDate(t){
 const day=3+Math.floor((18*60+Math.floor(t*.6+1e-5))/1440);
 return 'Nov '+day;
}
function nightClock(t){
 // Preserve the as-of minute for irregular updates as well.
 const mins=Math.floor(t*.6+1e-5);
 return clock(mins/.6);
}
const dateTime=t=>nightDate(t)+'  •  '+nightClock(t);
const frameIndex=(marks,t,head=marks.length-1)=>{
 let n=head;
 while(n>=0&&t+1e-6<marks[n])--n;
 return n;
};
function timeOfDay(seconds){
 const n=(64800+Math.floor(seconds)+86400)%86400,h=Math.floor(n/3600);
 return (h%12||12)+':'+String(Math.floor(n/60)%60).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+(h>=12?' PM':' AM')+' ET';
}
function ledger(base,december=false,asReported=false){
 base=base.settings?.novemberReference||base;
 if(!base.settings?.reference||!base.settings.midterms||base.mode!=='archive')throw new Error('Open the 2026 reference first.');
 const {dates,contests}=december?require('../data/runoff26.json'):require('../data/timeline26.json');
 const tape=asReported&&!december?require('../data/realtime26.json'):null;
 const election=require('../data/midterms.json');
 const zero=december?Date.parse('2026-12-12T23:00:00Z'):Date.parse(dates[0]);
 const showDay=december?t=>'Dec '+(12+Math.floor((1080+Math.floor(t*.6+1e-5))/1440)):nightDate;
 const fullStamp=t=>showDay(t)+'  •  '+nightClock(t);
 // Only the two seats voted on again receive December counts. The remaining
 // 433 seats retain their independent November results and comparisons.
 const november=december?base.groups.get('usHouse').map(r=>contests[r.ref]?r:{...r,november:true}):null;
 const marks=dates.map(d=>(Date.parse(d)-zero)/36000);
 const races=base.races.filter(q=>contests[q.ref]);
 const catalog=new Map();
 for(const row of races){
  const {id,ref,state,type,year,district,extra,label,priorParty,redrawn,former,region,contestLabel,rule50,parts,referenceStrength}=row;
  const [start,slots,coarse,patches,gaps,townIDs,excluded,official]=contests[ref];
  const [ticks,changes]=tape?tape.records[ref]:[coarse,patches];
  const ballot=slots.map((q,i)=>{
   const entry=Number.isInteger(q)?row.cs[q]:null;
   const name=entry?entry.name:q[0],party=entry?entry.rawParty:q[1];
   const c=candidate({name,party,incumbent:entry?.inc},i,0);
   return {...c,last:entry?.last||c.last,rawParty:party,photo:entry?.photo,reference26:true,referenceId:ref};
  });
  const battleground=december|| (type==='usHouse'?targets26.some(list=>list.has(ref)):row.battleground);
  const core={id,ref,state,type,year,district,extra,label,priorParty,redrawn,former,region,contestLabel,rule50,parts,referenceStrength,battleground,
   hasTowns:state==='ME'?row.hasTowns:!!townIDs?.length,hasCounties:row.hasCounties&&patches.length>0,regionalGap:!patches.length&&!!row.hasCounties&&!row.unopposed,start:start/36,december,stage:december?'runoff':'general',party:null,weight:1,unopposed:!!row.unopposed};
  const slate=election.contests[ref];
  const fips=Object.keys(slate.l).sort();
  const geo=fips.map(code=>{
   const [id,name]=election.areas[code],point=parts?.[id];
   return {id,name,fips:code,part:!!point,unmapped:id.startsWith('special-')||point===null,region};
  });
  const townOffset=geo.length;
  let atlas=null,parents=null;
  if(core.hasTowns){
   atlas=townIDs?require('../data/newengland26.json'):require('../data/towns26.json');
   parents=new Map();
   for(const id of townIDs||Object.keys(atlas.units[ref]).sort()){
    const [name,p]=townIDs?atlas.features[id]:atlas.units[ref][id],county=election.areas[p];
    const unmapped=id.startsWith('me-')||id==='ri-federal',combined=name.includes('/');
    geo.push({id,name,fips:unmapped?null:id,unmapped,combined,part:!!parts?.[id],region:'Town',countyName:county[1],parent:county[0]});
    parents.set(id,county[0]);
   }
  }
  const areas=new Map(geo.map((q,i)=>[q.id,i]));
  const blank=ballot.map(()=>0),empty={pct:-1,votes:blank,at:null};
  function locals(j){
   const list=new Array(geo.length).fill(empty);
   for(const [index,stamp,block] of changes){
    if(index>j)break;
    for(let n=0;n<block.length;n+=ballot.length+2){
     list[block[n]]={pct:block[n+1],votes:block.slice(n+2,n+2+ballot.length),at:stamp/36};
    }
   }
   return list;
  }
  function values(step){
   const i=atOrBefore(ticks,step);
   if(i<0)return null;
   const [j,at,pct,winner,call,values,advance,multi]=ticks[i];
   return {j,at:at==null?null:at/36,values,counted:Math.max(0,pct)/100,pct,winner,call:call==null?null:call/36,advance,multi,index:i};
  }
  // Most of the country stays still when one county posts. Keep the last
  // immutable race total until its report, status or source caveat changes.
  let cache=null;
  function materialize(point,j,now){
   const open=now>=core.start,idx=atOrBefore(ticks,point);
   if(tape&&cache&&cache.idx===idx&&cache.open===open&&cache.j===j)return cache.result;
   const item=values(point);
   const {pct,at,values:scores,winner,advance,multi}=item;
   const called=winner>=0,runoff=advance?.length>1&&!called;
   const prior=ticks[item.index-1];
   const occurred=called||runoff;
   const withdrawn=!!(prior&&prior[3]>=0&&!occurred);
   // A separately attested projection can precede a usable vote report.
   // It contributes to control and the call log, never to county returns.
   const callOnly=called&&state==='PA'&&at==null&&pct<0&&!scores.some(Boolean);
   const cs=ballot.map((c,i)=>({...c,v:scores[i]}));
   const r=summarise({...core,cs,multi:multi?.slice()||null,callConflict:ref==='SEN-SC'&&j===24,department:!!official?.includes(j),callOnly,interrupted:!callOnly&&!!gaps?.includes(j),copiedArea:election.areas[excluded?.[j]]?.[1],counted:item.counted,done:pct>=100,unknownPct:pct<0,reportedAt:at,
    advancing:runoff?advance.slice():null,withdrawn,status:runoff?'runoff':called?'called':open||scores.some(Boolean)?'counting':'open'},winner);
   // A descriptive strap for a narrow *current* margin only. It never
   // creates a call, depends on subsequent figures or infers a winner.
   if(!december&&r.status==='counting'&&r.counted>=.95&&r.total>=1000&&
      !r.rule50&&!withdrawn&&!multi&&!r.interrupted&&!r.callConflict&&r.margin<=.01&&
      r.sorted[1]?.v>0&&['usHouse','usSenate','governor'].includes(type)&&
      !(state==='LA'&&type==='usHouse'||state==='GA'&&r.sorted[0].v<=r.total/2)){
    r.closeMargin=true;r.status='close';
   }
   r.gain=!!(called&&r.priorParty&&r.win.party!==r.priorParty);
   r.expected=r.total;
   if(called){
    let n=item.index;
    while(n&&ticks[n-1][3]===winner)n--;
    r.calledAt=item.call??(tape?ticks[n][0]/36:marks[ticks[n][0]]);
    r.firstCall=item.call==null;
    r.calledReport=ticks[n][0];
   }
   if(tape)cache={idx,open,j,result:r};
   return r;
  }
  catalog.set(id,{geo,parents,atlas,areas,locals,values,materialize,townOffset,ticks,changes,core,width:ballot.length+2});
 }
 // The opening-hour clock uses only reports already present at 5 PM.
 // Three New Hampshire races have earlier local returns. If the input
 // changes, fall back to 6 PM instead of revealing a later count.
 const safeOpening=!december&&!tape&&Object.values(contests).every(([, ,ticks,changes])=>{
  const [j,at,pct,win,call,counts]=ticks[0];
  return j===0&&(at==null||at<=-3600)&&pct<=0&&win<0&&call==null&&
   (!counts.some(Boolean)||at!=null)&&changes.every(([j,when])=>j!==0||when<=-3600);
 });
 function frame(step,opening=0){
  const sec=tape?Math.max(0,Math.min(tape.end,Math.trunc(step)||0)):null;
  step=tape?frameIndex(marks,sec/36):Math.max(0,Math.min(dates.length-1,Math.trunc(step)||0));
  const edge=sec??step;
  const preRoll=step||!safeOpening?0:Math.min(3600,Math.max(0,Math.round(opening)||0));
  const t=preRoll?-preRoll/36:tape?sec/36:marks[step],all=(november||races).map(r=>r.november?r:catalog.get(r.id).materialize(edge,step,t));
  const windows=new Map(),byTown=new Map();
  function local(r,j=edge){
   const block=catalog.get(r?.id);
   if(!block||j<0||j>edge)return null;
   const key=r.id+'/'+j;
   if(!windows.has(key))windows.set(key,block.locals(j));
   return windows.get(key);
  }
  function reports(r,towns=false){
   if(r.november)return base.counties(r);
   const block=catalog.get(r.id);
   const pts=local(r);
   const lo=towns?block.townOffset:0,hi=towns?pts.length:block.townOffset;
   const result=[];
   for(let n=lo;n<hi;n++){
    const area=block.geo[n],p=pts[n];
    const q=summarise({...area,state:r.state,type:r.type,year:r.year,district:r.district,unopposed:r.unopposed,
     cs:r.cs.map(c=>({...c,v:p.votes[c.i]})),status:'county',done:p.pct>=100,unknownPct:p.pct<0||p.pct===0&&p.votes.some(Boolean),
     reportedAt:p.at,counted:Math.max(0,p.pct)/100},-1);
    q.expected=q.total;result.push(q);
   }
   return result;
  }
  function municipal(r){
   if(!r?.hasTowns)return null;
   if(r.november)return base.settings.municipal(r);
   if(!byTown.has(r.id)){
    const {atlas,parents}=catalog.get(r.id);
    byTown.set(r.id,{rows:reports(r,true),parents,shapes:atlas.maps?.[r.state]||atlas.shapes,districts:atlas.districts});
   }
   return byTown.get(r.id);
  }
  // Public methods never return a count from a later reporting point.
  const prior=time=>time>t+1e-6||!Number.isFinite(time)?-1:preRoll&&time>=t-1e-6?0:tape?Math.floor(time*36+1e-6):frameIndex(marks,time,step);
  function countAt(r,time){
   const j=prior(time);
   if(j<0)return null;
   const point=catalog.get(r?.id)?.values(j);
   return point?{values:point.values.slice(),counted:point.counted,unknownPct:point.pct<0||point.pct===0&&point.values.some(Boolean),t:preRoll?t:tape?j/36:marks[j]}:null;
  }
  function lookback(r,county,minutes){
   const j=prior(t-minutes/.6),b=catalog.get(r?.id);
   if(!b||j<0)return null;
   if(county)return local(r,j)[b.areas.get(county.id)]?.votes.slice()||null;
   return b.values(j)?.values.slice()||null;
  }
  function localSnapshot(r,time){
   const j=prior(time),b=catalog.get(r?.id);
   if(!b||j<0)return null;
   const state=local(r,j);
   return state.slice(0,b.townOffset).map((z,i)=>[b.geo[i].name,z.votes.slice(),b.geo[i].id]);
  }
  // Feed the battleground monitor with individual arrivals instead of
  // rounding them into a five-minute sample. Count the lowest available
  // geography once. In Maine and New Hampshire use towns, not their
  // parent totals as well. Nothing beyond this frame enters the scan.
  function arrivals(r,from){
   const b=catalog.get(r?.id);
   if(!b||!tape||!Number.isFinite(from)||from>t)return [];
   const seen=new Map(),out=[];
   const towns=b.geo.length>b.townOffset;
   for(const [j,,packet] of b.changes){
    if(j>edge)break;
    for(let k=0;k<packet.length;k+=b.width){
     const index=packet[k],area=b.geo[index];
     if(!area||towns&&index<b.townOffset||area.unmapped)continue;
     const before=seen.get(index);
     if(j>Math.floor(from*36+1e-6)&&j){
      const delta=packet.slice(k+2,k+b.width).map((n,i)=>n-(before?before.packet[before.k+2+i]:0));
      if(delta.some(Boolean))out.push({name:area.name,id:area.id,delta,when:j/36,since:(before?.j||0)/36,exact:true});
     }
     seen.set(index,{packet,k,j});
    }
   }
   return out;
  }
  function trace(r,area){
   const b=catalog.get(r?.id);
   if(!b)return null;
   const rows=[];
   if(!area){
    for(const [j,stamp,pct,,call,values]of b.ticks){
     if(j>edge)break;
     rows.push({j,t:tape?j/36:stamp==null||stamp<0?(preRoll?t:marks[j]):stamp/36,values:values.slice(),by:true});
    }
   }else{
    const index=b.areas.get(area.id);
    if(index==null)return null;
    for(const [j,stamp,list]of b.changes){
     if(j>edge)break;
     for(let n=0;n<list.length;n+=r.cs.length+2){
      if(list[n]!==index)continue;
      rows.push({j,t:tape?j/36:stamp<0?(preRoll?t:marks[j]):stamp/36,values:list.slice(n+2,n+2+r.cs.length),counted:list[n+1]>0?Math.min(list[n+1]/100,1):null,by:true});
      break;
     }
    }
   }
   return rows;
  }
  const settings={...base.settings,nationalPoll:false,replay:true,runoff:december,preRoll,stamp:preRoll?new Date(zero-preRoll*1000).toISOString():dates[step],step,marks:preRoll?[t]:marks.slice(0,step+1),date:fullStamp(t),
   municipal,localSnapshot,lookback,countAt,trace,callAt:r=>r?.calledAt,nightDate:showDay,nightClock,dateTime:fullStamp};
  if(tape){
   settings.asReported=sec;settings.arrivals=arrivals;
   settings.stamp=new Date(zero+sec*1000).toISOString().replace('.000Z','Z');
   settings.markTime=n=>n/36;
   settings.until=tape.end;
   // The five-minute pace view stays readable with a second-by-second
   // clock. Individual release times remain available through trace().
   const pace=[];
   for(let n=0;n<sec;n+=300)pace.push(n/36);
   pace.push(t);settings.marks=pace;
  }
  if(december)settings.firstRound=(r,id)=>{
   if(!r?.december)return null;
   const prior=base.groups.get('usHouse').find(q=>q.ref===r.ref);
   const result=id?base.counties(prior).find(q=>q.id===id):prior;
   if(!result)return null;
   // Keep all valid November votes as the denominator, even if a
   // different candidate led a particular parish on the first ballot.
   const choices=result.cs.filter(c=>prior.advancing.includes(c.i)).sort((x,y)=>y.v-x.v);
   return choices.length===2?{...result,firstRound:true,byDistrict:!id,sorted:choices,win:null}:null;
  };
  return makeFrame({year:2026,week:december?50:45,t,base:0,max:tape?tape.end/36:marks.at(-1),mode:'replay',hold:base.hold,races:all,
   locals:r=>reports(r),history:preRoll&&base.settings.openingHistory||base.history,districts:base.districts,settings});
 }
 let lastKey=null,cues=[];
 function positions(view){
  if(!tape)return [];
  const {race,area,type}=view||{};
  const key=[race?.id,area,type].join(':');
  if(key===lastKey)return cues;
  const stops=new Set([0,tape.end]);
  for(const [id,b]of catalog){
   if(race?race.id!==id:type&&type!==b.core.type)continue;
   const close=Math.ceil(b.core.start*36-1e-6);
   if(close>0&&close<tape.end)stops.add(close);
   if(!race||!area){
    for(const x of b.ticks)stops.add(x[0]);
   }else{
    const which=b.areas.get(area);
    for(const [at,,block]of b.changes)for(let i=0;i<block.length;i+=b.width)if(block[i]===which){stops.add(at);break}
   }
  }
  cues=[...stops].sort((a,b)=>a-b);lastKey=key;return cues;
 }
 return {marks,frame,runoff:december,detailed:!!tape,until:tape?.end,positions};
}
// The season summary keeps the November ledger immutable. Replace only the
// two final contests, with their own parish data and their own clock.
function resultsThroughRunoff(base){
 const run=ledger(base,true),final=run.frame(run.marks.length-1);
 const replacements=new Map(final.races.filter(r=>r.december&&r.win).map(r=>[r.id,r]));
 if(replacements.size!==2)return base;
 const current=base.races.map(q=>replacements.get(q.id)||q);
 const settings={...base.settings,novemberReference:base,runoffStamp:final.settings.stamp,runoffDate:final.settings.date,
  firstRound:final.settings.firstRound,runoffReports:run.marks.length};
 return makeFrame({year:base.year,week:50,t:1,max:1,base:0,mode:'archive',hold:base.hold,races:current,
  locals:r=>r.december?final.counties(r):base.counties(r),history:base.history,districts:base.districts,settings});
}
module.exports={ledger,dateTime,nightClock,nightDate,timeOfDay,frameIndex,resultsThroughRunoff};
