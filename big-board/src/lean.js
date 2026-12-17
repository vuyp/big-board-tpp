'use strict';
// A display convention for the simulation. This is independent of both the
// desk's projection logic and the 2026 archive. Only ask for a reading when
// there are votes for both public leaders and all the polls have closed.
function reading(night,src,r,t,hours){
 if(!src||!r||night.callsEnabled===false||typeof night.estimateAt!=='function'||!Number.isFinite(t)||
  r.win||r.party||r.done||r.multi||r.withdrawn||r.interrupted||r.advancing?.length||
  r.stage!=='general'||src.ranked||r.rankedRound||src.advance||src.analysis?.kind==='advance'||
  !['early','close'].includes(r.status)||!(r.counted>0)||!(r.total>0)||t<r.start||t<(hours?.get(r.state)?.last??src.closes??0))return null;
 const [leader,second,third]=r.sorted;
 if(!(second?.v>0)||!r.lead||third&&second.v===third.v)return null;
 const m=night.estimateAt(src,t);
 if(!m||m.done||!Array.isArray(m.pair)||m.pair.length!==2||!m.pair.includes(leader.i)||!m.pair.includes(second.i)||
  !Number.isFinite(m.margin)||Math.abs(m.margin)>1||!Number.isFinite(m.chance)||m.chance<0||m.chance>1||
  !m.margin||m.chance===.5||(m.margin>0)!==(m.chance>.5))return null;
 // Do not expose raw pair ordering. Express the reading in terms of the
 // top two candidates on the screen at this moment.
 const p=m.pair[0]===leader.i?m.chance:1-m.chance;
 const favoured=p>.5?leader:second;
 return {favoured,other:p>.5?second:leader,chance:Math.max(p,1-p),points:Math.abs(m.margin)*100,
  lean:r.status==='early'&&p>=.9&&r.counted>=.25};
}
function deskReadings(night,byId,time,hours){
 if(night.callsEnabled===false||typeof night.estimateAt!=='function')return null;
 const cache=new Map();
 return r=>{
  if(!r)return null;
  if(!cache.has(r)){
   let x=null;
   try{x=reading(night,byId.get(r.id),r,time,hours)}catch{}
   cache.set(r,x);
  }
  return cache.get(r);
 };
}
const leans=(v,r)=>!!(v.leans&&v.frame.mode==='desk'&&v.frame.settings.estimate?.(r)?.lean);
module.exports={reading,deskReadings,leans};
