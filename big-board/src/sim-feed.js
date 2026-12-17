'use strict';
/*
 * Standalone Election Simulator data. Everything used here comes from its
 * Results tab. No game clock or campaign is running alongside this one.
 * The simulator stores fractional totals and sorts the ticket differently by
 * state. Join by the stable simulator ID, and round only at the display level.
 */
const {ids,names,clean,office}=require('./names');
const {clock,makeFrame,normaliseRace,summarise,party,sum,int,limit,code}=require('./results');
const stateNames=new Map(ids.flatMap(id=>[[clean(names[id]),id],[id.toLowerCase(),id]]));
stateNames.set('washingtondc','DC');
const stateId=x=>stateNames.get(clean(x))||'';
const day=t=>'Day '+(Math.floor((Math.round(t*.6)+1080)/1440)+1);
const studyKeys=['demVotes','repVotes','indVotes'];
const count=x=>Number.isFinite(+x)?Math.max(0,+x):0;
const onBallot=c=>Array.isArray(c?.candidate)&&c.candidate.length>=6;
const filled=r=>Array.isArray(r?.candidates)&&r.candidates.some(onBallot);
const isPresident=s=>s?.type==='president';
const national=s=>isPresident(s)&&s.category!=='primary';
function visible(s){
 if(!s?.type)return false;
 if(isPresident(s)&&s.category==='primary')return s.stateResults?.some(filled);
 return filled(s.results);
}
function identity(person){
 const id=person[111];
 return id!=null&&typeof id!=='object'?'id-'+id:JSON.stringify([person[0],person[4],person[5],person[79],person[146]]);
}
function roster(s){
 const records=[],ids=new Map(),characters=new Map();
 const add=p=>{
  const signature=identity(p);
  if(ids.has(signature))return ids.get(signature);
  const id='sim-'+records.length,group=party(p[0]);
  const name=[p[4],p[5]].map(x=>String(x||'').trim()).filter(Boolean).join(' ')||'Candidate '+(records.length+1);
  const item={id,name,party:group,caucus:group,tint:records.filter(c=>c.party===group).length,ballot:records.length};
  records.push(item);ids.set(signature,item);
  // Give drawCandidate its own private copy even when the host reuses a
  // character in a later primary. Do not retain the host object or its arrays.
  try{characters.set(id,structuredClone(p))}catch{}
  return item;
 };
 for(const q of s.results?.candidates||[])if(onBallot(q))add(q.candidate);
 if(!records.length)for(const p of s.candidates||[])if(Array.isArray(p)&&p.length>=6)add(p);
 return {character:c=>characters.get(c.id),add,records};
}
function countRows(s,people){
 const rows=[];
 const presidential=isPresident(s);
 const add=(r,state)=>{
  if(!filled(r)||presidential&&!state)return;
  const candidates=r.candidates.filter(onBallot).map(q=>({
   ...people.add(q.candidate),electoralVotes:int(q.delegates),votes:count(q.totVotes),by:studyKeys.map(k=>count(q[k]))
  })).sort((a,b)=>a.ballot-b.ballot);
  if(new Set(candidates.map(c=>c.id)).size!==candidates.length)throw Error('Ambiguous simulator ticket');
  rows.push({state,candidates,turnout:count(r.totVotes)});
 };
 if(presidential)for(const row of s.stateResults||[])add(row,stateId(row.name));
 else add(s.results,stateId(s.district?.id)||stateId(s.district?.name));
 return rows;
}
// Use the measured 2024 state reporting curves as a release schedule only.
// Independent candidates follow the all-candidate curve. Revisions cannot
// result in a negative batch. DCBOE reports an initial release around 10 pm.
// Its simulator votes appear together because MEDSL excludes the District.
const lastMinute=39960,finish=lastMinute/.6;
function timing(row,series){
 const {state,candidates}=row;
 const curve=series[state]||(state==='DC'?[[240,1,1,2]]:null);
 if(!curve)throw Error('No reporting series for '+state);
 const end=curve.at(-1),winner=candidates.slice().sort((a,b)=>b.votes-a.votes)[0];
 const expected=sum(candidates,c=>int(c.votes));
 const values=candidates.map(()=>0),points=[];
 let call=-1;
 const fractions=[0,0,0];
 const batch=(minute,assumeFinal=false)=>{
  let changed=false;
  const exact=candidates.map((c,i)=>{
   const pool=c.party==='D'?0:c.party==='R'?1:2;
   const v=c.votes*(assumeFinal?1:fractions[pool]);
   const shown=int(v);
   if(shown!==values[i])changed=true;
   values[i]=shown;return v;
  });
  const current=sum(values);
  if(!assumeFinal&&!changed)return;
  const done=assumeFinal||current===expected;
  const ordered=values.map((v,i)=>({v,i})).sort((a,b)=>b.v-a.v);
  const gap=ordered[0].v-(ordered[1]?.v||0);
  // No projection until the lead actually exceeds every vote still out.
  // A split allocation is never visible from the statewide lead alone.
  if(call<0&&gap>0&&(done||state!=='ME'&&state!=='NE'&&gap>expected-current&&
   candidates[ordered[0].i]===winner&&winner.electoralVotes===sum(candidates,c=>c.electoralVotes)))call=ordered[0].i;
  const prev=points.at(-1);
  const t=assumeFinal?finish:minute/.6;
  if(done&&prev?.done)return;
  points.push({t,values:values.slice(),exact:done?candidates.map(c=>c.votes):exact,call,done,
   counted:done?1:expected?limit(current/expected):0});
 };
 for(const sample of curve){
  if(sample[0]>lastMinute)break;
  for(let i=0;i<3;i++)fractions[i]=Math.max(fractions[i],limit(sample[i+1]/end[i+1]));
  batch(Math.max(0,sample[0]));
 }
 batch(0,true);
 return {expected,points,start:Math.max(0,curve[0][0]/.6),blank:{values:values.map(()=>0),exact:values.map(()=>0),t:0,call:-1,done:false,counted:0}};
}
function at(plan,t){
 let lo=0,hi=plan.points.length;
 while(lo<hi){
  const mid=(lo+hi)>>1;
  if(plan.points[mid].t>t+1e-8)hi=mid;
  else lo=mid+1;
 }
 return plan.points[lo-1]||plan.blank;
}
// Only the simulator ships a real-world preset. Require the ticket as a
// whole, not a single matching surname. A renamed player gets their avatar.
function preset2024(candidates){
 const exact=new Map([
  ['kamalaharris','Harris'],['donaldtrump','Trump'],['chaseoliver','Oliver'],
  ['robertkennedyjr','Kennedy'],['jillstein','Stein']
 ]);
 const found=new Map(),duplicates=new Set();
 for(const c of candidates){
  const name=exact.get(clean(c.name));
  if(!name)continue;
  if(found.has(name))duplicates.add(name);
  found.set(name,c.id);
 }
 for(const name of duplicates)found.delete(name);
 if(found.size<3&&!(['Trump','Harris'].every(x=>found.has(x))))return new Map();
 return new Map([...found].map(([key,id])=>[id,key]));
}
function simVote(s,{history=()=>[],order=[]}={}){
 if(!visible(s))return null;
 const isPres=isPresident(s),primary=s.category==='primary',type=s.type;
 const side=primary?party(s.party):null;
 const people=roster(s),rows=countRows(s,people);
 if(!rows.length)return null;
 const timed=national(s)&&rows.length===51&&new Set(rows.map(r=>r.state)).size===51&&rows.every(r=>sum(r.candidates,c=>c.electoralVotes)>0);
 if(isPres&&!primary&&!timed)return null;
 const series=timed?require('../data/pace24.json'):null;
 const candidates=people.records;
 const preset=timed?preset2024(candidates):new Map();
 const distinct=timed&&candidates.filter(c=>c.party==='D').length===1&&candidates.filter(c=>c.party==='R').length===1;
 const plans=new Map();
 const marks=new Set([0,finish]);
 for(const row of rows){
  const id='sim:'+type+':'+row.state;
  row.src={id,type,label:office(type),stateId:row.state,party:side,stage:primary?'primary':'general',
   cands:row.candidates,start:0};
  if(!timed)continue;
  const plan=timing(row,series);plans.set(id,plan);
  row.src.start=plan.start;
  if(distinct){
   const prior=history({state:row.state,type:'president'})?.[0];
   if(prior?.total){
    row.pastMargin=prior.margin;
    row.battleground=prior.battleground??prior.margin<.06;
   }
  }
  for(const point of plan.points)marks.add(point.t);
 }
 const stops=[...marks].sort((a,b)=>a-b);
 for(const plan of plans.values())plan.won=plan.points.find(x=>x.call>=0)?.t;
 const chronological=Array.isArray(order)&&order.length&&rows.every(r=>order.includes(r.state));
 if(chronological)rows.sort((a,b)=>order.indexOf(a.state)-order.indexOf(b.state));
 function frame(time=finish){
  const t=timed?Math.max(0,Math.min(time,finish)):1;
  const races=rows.map(row=>{
   const plan=plans.get(row.src.id),now=plan?at(plan,t):null;
   const reported=now?now.values:row.candidates.map(c=>int(c.votes));
   const board={total:plan?.expected??sum(reported),reported,done:now?.done??true,counted:now?.counted??1};
   const lead=reported.indexOf(Math.max(...reported));
   const w=now?now.call:reported[lead]>0&&reported.lastIndexOf(reported[lead])===lead?lead:-1;
   const race=normaliseRace(row.src,board,{status:w>=0?'called':'open',cand:w,split:true});
   for(const c of race.cs){
    const raw=row.candidates[c.i];
    if(preset.has(raw.id))c.preset=preset.get(raw.id);
    c.simId=raw.id;c.simExact=now?now.exact[c.i]:raw.votes;
    c.key=code(c);c.role=primary?'primary':'general';c.tint=primary?raw.ballot:raw.tint;
    if(primary&&isPres)c.delegates=raw.electoralVotes;
    if(board.done)c.by=raw.by.slice();
   }
   race.simulator=true;
   if(row.pastMargin!=null){race.pastMargin=row.pastMargin;race.battleground=row.battleground}
   if(board.done){
    race.turnout=row.turnout;race.total=race.expected=int(sum(race.cs,c=>c.simExact));
    race.margin=race.total?race.gap/race.total:0;
    if(!race.win)race.status=race.total?'tie':'none';
   }else if(race.total&&!race.win)race.status='early';
   if(primary&&isPres)race.delegates=sum(race.cs,c=>c.delegates);
   return race;
  });
  const done=!timed||t>=finish;
  const simulator={single:!isPres,primary,side,timed,done,stops,chronological,hasHistory:!!distinct,
   states:races.map(r=>r.state),field:candidates.length,preset:preset.size};
  const nomination=primary&&isPres?{[side]:races}:null;
  const settings={simulator,nomination,years:distinct?[2024,2020,2016,2012,2008]:[]};
  if(timed){
   settings.marks=stops.filter(m=>m<=t+1e-6);
   settings.nightDate=day;settings.nightClock=t=>clock(t);settings.dateTime=t=>day(t)+' • '+clock(t);settings.date=settings.dateTime(t);
   settings.callAt=r=>{const when=plans.get(r.id)?.won;return when!=null&&when<=t?when:null};
   settings.trace=(r,area)=>{
    if(area||!plans.has(r.id))return null;
    return plans.get(r.id).points.filter(p=>p.t<=t+1e-6).map(p=>({t:p.t,values:p.values.slice(),counted:p.counted}));
   };
   settings.countAt=(r,when)=>{
    if(!plans.has(r.id)||when<0||when>t+1e-6)return null;
    const d=at(plans.get(r.id),when);
    return {values:d.values.slice(),counted:d.counted};
   };
   settings.lookback=(r,local,minutes)=>local?null:settings.countAt(r,t-minutes/.6)?.values||null;
  }
  return makeFrame({year:'SIM',t,max:timed?finish:1,week:0,base:0,mode:'simulator',races,
   locals:()=>[],history:distinct?(r,county)=>r?.state&&!county?history(r):[]:()=>[],settings});
 }
 return {frame,timed,character:people.character,stops,only:!isPres};
}
// Party counts here are votes actually cast for candidates. A turnout total
// can also include people who passed over the office. Keep the two separate.
function study(f,state=null){
 const races=f.races.filter(r=>!state||r.state===state);
 if(!races.length||races.some(r=>!r.done))return null;
 const map=new Map(),primary=f.settings.simulator.primary;
 for(const r of races)for(const c of r.cs){
  const id=code(c);
  if(!map.has(id))map.set(id,{...c,exact:0,ev:0,delegates:0,by:[0,0,0]});
  const x=map.get(id);
  x.exact+=c.simExact;x.ev+=c.ev;x.delegates+=c.delegates||0;
  c.by.forEach((v,i)=>x.by[i]+=v);
 }
 const cs=[...map.values()];
 cs.forEach((c,i)=>{c.v=int(c.exact);c.i=i});
 const by=studyKeys.map((_,i)=>sum(cs,c=>c.by[i]));
 return {...summarise({cs,counted:1,done:true}),total:int(sum(cs,c=>c.exact)),by,turnout:int(sum(races,r=>r.turnout)),primary,state,delegates:sum(cs,c=>c.delegates),ev:sum(cs,c=>c.ev)};
}
module.exports={day,visible,isPresident,national,stateId,simVote,study,lastMinute,finish};
