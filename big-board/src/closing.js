'use strict';
const {clock}=require('./results');
// These are scheduled public poll hours, independent of the time of any
// result, network projection, or county report. Some states have two.
function pollHours(night){
 const times=new Map();
 if(!night?.states?.values)return times;
 for(const state of night.states.values()){
  const z=state.hours;
  const split=z?.split&&Number.isFinite(z.firstClose)&&Number.isFinite(z.lastClose)&&z.firstClose<z.lastClose;
  const first=split?z.firstClose:state.start;
  if(Number.isFinite(first))times.set(state.id,{first,last:split?z.lastClose:first,where:split?String(z.where||''):''});
 }
 return times;
}
function schedule(f){
 if(f.mode==='archive'||f.settings.replay||f.settings.reference)return [];
 if(f.settings.hoursList)return f.settings.hoursList;
 const slots=new Map(),seen=new Set();
 const rows=f.races.filter(r=>r.state&&!r.november);
 const add=(t,state,wave,where)=>{
  if(!Number.isFinite(t))return;
  // Game timestamps use fractions of a tick. Group by the minute on air.
  const minute=Math.round((t+(f.base||0))*.6);
  let group=slots.get(minute);
  if(!group){
   group={minute,t,label:clock(t,f.base),states:[]};
   slots.set(minute,group);
  }
  group.states.push({state,wave,where});
 };
 for(const r of rows){
  if(seen.has(r.state))continue;
  seen.add(r.state);
  const z=f.settings.hours?.get(r.state);
  if(z){
   const split=z.last>z.first;
   add(z.first,r.state,split?'first':'','');
   if(split)add(z.last,r.state,'last',z.where);
  }else{
   const one=rows.filter(q=>q.state===r.state);
   const state=one.find(q=>q.district==null);
   add(state?.start??Math.min(...one.map(q=>q.start)),r.state,'','');
  }
 }
 const ordered=[...slots.values()].sort((a,b)=>a.t-b.t);
 for(const item of ordered)item.states.sort((a,b)=>a.state.localeCompare(b.state));
 return ordered;
}
function onAirClosing(f){
 if(f.mode!=='desk'||f.settings.replay||!f.settings.hours||f.done)return null;
 const now=(f.t+(f.base||0))*.6;
 // The on-air treatment covers the five minutes preceding a poll
 // closing through the first ten minutes afterward. Keep the exact minute.
 return schedule(f).filter(s=>s.minute-now<=5&&s.minute-now> -10)
  .sort((a,b)=>Math.abs(a.minute-now)-Math.abs(b.minute-now))[0]||null;
}
module.exports={schedule,pollHours,onAirClosing};
