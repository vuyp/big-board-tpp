'use strict';
/*
 * The game records one House result per seat. Decision Desk paces that result
 * with county clocks. A seat wholly inside one county is already exact. For
 * other seats this module estimates the geography of each PUBLISHED batch.
 * It never opens candidate forecasts, final totals, curves or future tallies.
 *
 * The saved mesh decides membership, not a GIS name match or an outside map.
 * Build on first use. Caches are private to one election and can be discarded
 * at any point, including on a seek back or a change of desk speed.
 */
const {join}=require('path');
const {int,sum,limit,locality,fromDesk}=require('./results');
const {mixes}=require('./campaign-lines');
const EPS=1e-10;
const zeros=n=>Array(n).fill(0);
const dot=(shares,values)=>shares.reduce((x,v,i)=>x+v*values[i],0);
const norm=a=>{const s=sum(a);return s>0?a.map(x=>x/s):a.map(()=>1/a.length)};
const same=(a,b)=>a?.length===b?.length&&b.every((x,i)=>x===a[i]);
const byIndex=(a,b)=>b.rest-a.rest||a.i-b.i;
function apportion(total,w){
 if(!total)return zeros(w.length);
 if(w.length===1)return [total];
 const exact=norm(w).map(x=>x*total),whole=exact.map(Math.floor);
 const left=total-sum(whole);
 if(left>0){
  const order=exact.map((x,i)=>({i,rest:x-whole[i]})).sort(byIndex);
  for(let k=0;k<left;k++)whole[order[k].i]++;
 }
 return whole;
}
// Advance one cumulative clock. The district can cover very different
// fractions of the counties whose FULL clocks the desk used. A 1% slice
// of a city must not take the entire city's weight on the first drop.
// Respect each slice's remaining capacity. If the seat gets ahead of its
// local schedules, prefer the counties already open before starting others.
function advance(weights,old,target,progress,eligible,events){
 if(progress>=1-EPS&&(!eligible||eligible.every(Boolean)))return weights.slice();
 const now=old.slice();
 let left=progress-sum(now);
 if(left<=EPS)return now;
 const room=weights.map((w,i)=>eligible&&!eligible[i]?0:Math.max(0,w-old[i]));
 const due=weights.map((w,i)=>Math.min(room[i],Math.max(0,w*limit(target[i])-old[i])));
 const take=(requests)=>{
  if(left<=EPS)return;
  const need=sum(requests);
  if(need<EPS)return;
  const k=Math.min(1,left/need);
  for(let i=0;i<now.length;i++){
   const d=Math.min(room[i],requests[i]*k);
   now[i]+=d;room[i]-=d;left-=d;
  }
 };
 take(due);
 if(left>EPS)take(room.map((w,i)=>target[i]>0?w:0));
 // The district has more votes than the open, already reporting
 // portions can hold. Advance only as far through the remaining
 // Decision Desk schedule as necessary. Counties still voting
 // have zero room, even when their neighbors have finished.
 if(left>EPS&&events){
  for(let n=0;n<events.length&&left>EPS;){
   const stop=events[n].t+EPS,batch=zeros(now.length);
   do{
    const {i,mass}=events[n++];
    if(room[i]>EPS)batch[i]=Math.min(room[i],Math.max(0,weights[i]*mass-now[i]));
   }while(n<events.length&&events[n].t<=stop);
   take(batch);
  }
 }
 if(left>EPS)take(room);
 return now;
}
// Iterative proportional fitting preserves the candidates' reported totals
// while giving the parts their own electorate. A party's registered base
// is deliberately softened by unaffiliated and crossover voters. A primary
// never gets invented home counties or a random per-candidate local bonus.
function distribute(totals,share,units,cs,factor){
 const size=sum(totals),n=share.length;
 if(!size)return units.map(()=>zeros(cs.length));
 if(n===1)return [totals.slice()];
 const weights=norm(share);
 const sameParty=cs.every(c=>c.party===cs[0].party);
 const table=units.map(({bloc},i)=>cs.map((c,j)=>weights[i]*totals[j]*(sameParty?1:(bloc[c.party]||1)*(factor?.[i][j]||1))));
 const columns=zeros(cs.length);
 for(let turn=0;turn<(sameParty?1:14);turn++){
  columns.fill(0);
  for(let i=0;i<n;i++){
   const row=table[i],x=sum(row),k=x>0?size*weights[i]/x:0;
   for(let j=0;j<cs.length;j++){row[j]*=k;columns[j]+=row[j]}
  }
  let drift=0;
  for(let j=0;j<cs.length;j++){
   if(!columns[j])continue;
   const k=totals[j]/columns[j];drift=Math.max(drift,Math.abs(k-1));
   for(let i=0;i<n;i++)table[i][j]*=k;
  }
  if(drift<1e-8)break;
 }
 for(let j=0;j<cs.length;j++){
  const col=apportion(totals[j],table.map(row=>row[j]));
  for(let i=0;i<n;i++)table[i][j]=col[i];
 }
 return table;
}
// A recount can remove votes. Remove only from places that have them,
// never go below zero, and do not re-fit unchanged candidates.
function change(prev,totals,shares,units,cs){
 const diff=totals.map((x,j)=>x-prev.votes[j]);
 const moreCounts=diff.map(x=>Math.max(0,x));
 let factor;
 // If early drops came from only one part, its public batch necessarily
 // had the district's mix. Gently correct that sampling effect as other
 // counties join. Fit only against totals already published. The log-odds
 // adjustment is capped to keep any one late batch from absorbing the gap.
 const arriving=sum(moreCounts);
 if(arriving&&prev.index>0&&!prev.done&&sum(prev.votes)&&units.length>1&&
    cs.some(c=>c.party!==cs[0].party)&&diff.every(x=>x>=0)){
  const next=norm(shares).map(w=>w*arriving);
  const old=prev.table.map(row=>sum(row));
  const weights=next.map((v,i)=>v+old[i]);
  const aim=distribute(totals,weights,units,cs);
  factor=units.map((u,i)=>cs.map((c,j)=>{
   if(!old[i]||!next[i])return 1;
   const gap=aim[i][j]/weights[i]-prev.table[i][j]/old[i];
   return Math.exp(Math.min(.28,Math.max(-.28,2*gap*Math.min(1,old[i]/next[i]))));
  }));
 }
 const more=distribute(moreCounts,shares,units,cs,factor);
 for(let j=0;j<cs.length;j++){
  const sub=diff[j]<0?apportion(-diff[j],prev.table.map(row=>row[j])):null;
  for(let i=0;i<units.length;i++)more[i][j]+=prev.table[i][j]-(sub?.[i]||0);
 }
 return more;
}
function block(p){
 const [d,r,i]=norm([p.dem,p.rep,p.ind].map(limit));
 return {D:.04+.92*d+.46*i,R:.04+.92*r+.46*i,I:.12+i};
}
function buildZones(get,s,night,tally){
 const stat=get(s.toLowerCase()+'Stats');
 const plan=get('nationStats')?._executiveGlobalModData?.['decision-desk']?.districts?.states?.[s]?.plan;
 if(!stat?.counties?.length||!plan?.parts||!Array.isArray(stat.usHouseDistricts))return;
 const seats=stat.usHouseDistricts.slice().sort((a,b)=>a.district-b.district);
 if(plan.n!==seats.length||stat.counties.length!==plan.parts.length)return;
 const mix=tally&&mixes(tally,{plan,counties:stat.counties,seats},false);
 const state=night.states.get(s),hours=state?.hours;
 const countyMap=new Map(state?.counties?.map(q=>[q.name,q]));
 // A reporting hold can extend past poll closing. The desk may compress
 // the district schedule without moving the county's hold. Keep the poll
 // gate and the order of the original county releases separate from it.
 const late=new Set(Array.isArray(hours?.late)?hours.late:[]);
 const initial=new Map((Array.isArray(state?.clocks)?state.clocks:[]).map(c=>[c.times,c.orig]));
 const info=plan.parts.map((p,i)=>{
  const c=stat.counties[i],clock=countyMap.get(c?.name);
  if(!clock?.plan?.times?.length||!clock.plan.release?.length||!clock.shares?.length)return;
  const pieces=mix?.[i]||(Number.isInteger(p)?
   [{district:p,people:1,dem:c.demPop,rep:c.repPop,ind:c.indPop}]:
   p.map(([district,people,dem,rep])=>({district,people,dem,rep,ind:1-dem-rep})));
  const all=sum(pieces,r=>r.people);
  if(!(all>0))return;
  const shares=norm(clock.shares.map(limit));
  const delayed=hours?.split&&late.has(clock.name);
  const opens=Number.isFinite(hours?.opens)?Math.max(hours.opens,delayed&&Number.isFinite(hours.lastClose)?hours.lastClose:hours.opens):clock.plan.times[0];
  const order=initial.get(clock.plan.times);
  return {clock,shares,pieces,all,opens,order:order?.length===clock.plan.times.length?order:clock.plan.times};
 });
 return {info,plan};
}
function zonesFor(info,areas,seat,party){
 const units=[];
 for(const a of areas){
  const x=info[a.unit],p=x?.pieces.find(d=>d.district===seat-1);
  if(!p||x.clock.name!==a.name)return;
  const fraction=limit(p.people/x.all);
  const bloc=block(p);
  const base=(+x.clock.ballots||+x.clock.pop||0)*fraction;
  // Partisan primaries draw disproportionately on the corresponding base.
  const weight=base*(party==='D'||party==='R'?bloc[party]:1);
  units.push({...a,clock:x.clock,shares:x.shares,opens:x.opens,order:x.order,fraction,weight,bloc});
 }
 if(!(sum(units,u=>u.weight)>0))return;
 return units;
}
// The district has a small per-seat lag. Match its published cumulative
// release to the sorted county clock by ballot mass. There is no second
// wall clock, interpolation or timer. The ordering survives speed changes.
// Only schedule metadata is read here. None of these rows has a candidate.
function clocks(units){
 const events=[],full=sum(units,u=>u.clock.ballots);
 for(let i=0;i<units.length;i++){
  const {clock,shares,order}=units[i],p=clock.plan;
  let last=0;
  for(let j=1;j<p.times.length;j++){
   const release=p.release[j];if(!release)continue;
   const mass=limit(p.mass?.[j]??dot(shares,release));
   if(mass>last)events.push({t:order[j],i,j,mass,d:(mass-last)*clock.ballots/(full||1)});
   last=mass;
   if(mass>=1-EPS)break;
  }
 }
 events.sort((a,b)=>a.t-b.t||a.i-b.i);
 let end=0;
 for(const e of events){end+=e.d;e.end=end}
 return events;
}
function clockAt(model,k,progress,done){
 const {units,events,src}=model,area=src.areaSource;
 if(done||progress>=1-EPS)return units.map(u=>u.shares.map(()=>1));
 if(progress<=EPS)return units.map(u=>zeros(u.shares.length));
 const time=src.timeline.times[k];
 let slot=0;
 while(slot+1<area.times.length&&area.times[slot+1]<=time+EPS)slot++;
 const mass=limit(area.mass?.[slot]??progress);
 const steps=zeros(units.length);
 for(const event of events){
  if(event.end-event.d/2>mass+EPS)break;
  steps[event.i]=event.j;
 }
 return units.map(({clock,shares},i)=>clock.plan.release[steps[i]]||zeros(shares.length));
}

function first(model){
 const {units,cs}=model;
 return {index:-1,votes:zeros(cs.length),table:units.map(()=>zeros(cs.length)),fill:zeros(units.length),methods:units.map(u=>zeros(u.shares.length))};
}
function batch(model,prev,index,reading){
 const {weights,src,units,cs}=model;
 const votes=reading.reported.map(int);
 const done=!!reading.done,progress=done?1:limit(reading.counted);
 const release=clockAt(model,index,progress,done);
 const target=units.map((u,i)=>dot(u.shares,release[i]));
 // In a split-time state a district clock may be running while the
 // western counties are still voting. Never overflow into a closed poll.
 const stamp=src.timeline.times[index];
 const open=units.map(u=>done||u.opens<=stamp+EPS);
 const fill=advance(weights,prev.fill,target,progress,open,model.events);
 const delta=fill.map((x,i)=>Math.max(0,x-prev.fill[i]));
 const share=sum(delta)>EPS?delta:weights.map((w,i)=>open[i]?w:0);
 const table=change(prev,votes,share,units,cs);
 const methods=model.totalsOnly?null:units.map((u,i)=>advance(u.shares,prev.methods[i],release[i],weights[i]?fill[i]/weights[i]:0));
 return {index,votes,table,fill,methods,done,progress,suspect:!!src.timeline.suspect?.[index]};
}
// Desk step boundaries are strict. At the boundary the prior count is
// still visible. If the game ends early, the desk publishes its last step.
function indexAt(times,moment){
 let i=0;
 while(i+1<times.length&&times[i+1]<moment)i++;
 return i;
}
function read(model,time,display){
 const {night,src,rows}=model,times=src.timeline.times;
 const moment=night.moment?.(time)??time;
 const k=indexAt(times,moment);
 const current=display&&!display.rankedRound?
  {reported:display.cs.map(c=>c.v),counted:display.counted,done:display.done}:night.board(src,time);
 if(!current?.reported||current.reported.length!==model.cs.length)return;
 const votes=current.reported.map(int);
 const cached=rows[k];
 if(cached&&(!same(cached.votes,votes)||cached.done!==!!current.done||cached.progress!==(current.done?1:limit(current.counted))))rows.length=k;
 for(let j=rows.length;j<=k;j++){
  // Ask only about a past instant, never the next report. We can jump
  // straight to late returns, or back up, with exactly the same result.
  const stamp=j===k?time:Math.min(time,(times[j]+times[j+1])/2);
  const q=j===k?current:night.board(src,stamp);
  let end=j-1;
  // When a published error is corrected, rebuild the two batches from
  // the last clean report. Do not permanently strand the erroneous votes.
  while(end>=0&&rows[end].suspect&&!src.timeline.suspect?.[j])end--;
  rows.push(batch(model,rows[end]||first(model),j,q));
 }
 const record=rows[k];
 if(display?.rankedRound){
  // A public transfer is a new distribution of existing ballots. Only
  // use the displayed round, and leave the first-round cache untouched.
  const values=display.cs.map(c=>c.v);
  const lost=record.table.map(row=>sum(row.map((v,j)=>v*Math.max(0,record.votes[j]-values[j])/(record.votes[j]||1))));
  const table=change(record,values,sum(lost)>0?lost:model.weights,model.units,model.cs);
  return {...record,votes:values,table};
 }
 return record;
}
function detail(model,record,expected){
 const {weights,units}=model;
 const left=Math.max(0,int(expected)-sum(record.votes));
 const need=weights.map((w,i)=>Math.max(0,w-record.fill[i]));
 const out=apportion(left,sum(need)>EPS?need:weights);
 const estimated=units.length>1;
 return units.map((u,i)=>{
  const votes=record.table[i],inside=sum(votes);
  const counted=record.done?1:weights[i]>0?limit(record.fill[i]/weights[i]):0;
  const done=record.done||counted>=1-EPS&&!out[i];
  const release=u.shares.map((s,m)=>s?limit(record.methods[i][m]/s):0);
  return {name:u.name,votes,total:inside+out[i],outVotes:out[i],counted,done,shares:u.shares,release,step:record.index,
   part:!u.whole,fraction:u.fraction,estimated,unit:u.unit};
 });
}
function houseReturns(get,atlas,library){
 let host=null,states=new Map(),models=new WeakMap(),tally=library;
 function libraryOf(){
  if(tally===undefined)try{tally=require(join(__dirname,'..','..','decision-desk','src','engine','districts','tally.js'))}catch{tally=null}
  return tally;
 }
 function areas(r){return atlas?.areasOf?.(r.state,+r.district)}
 function attach(r,src,night){
  if(r.type!=='usHouse'||r.hasCounties||!r.district||!src?.timeline?.times?.length||!src.areaSource?.times?.length||!night.states?.get(r.state)?.counties?.length)return;
  const list=areas(r);
  if(!list?.length)return;
  r.hasCounties=true;r.houseLocal=true;r.estimatedAreas=list.length>1;
 }
 function prepare(night,r,src){
  if(!r.houseLocal||!src)return;
  if(host!==night){host=night;states=new Map();models=new WeakMap()}
  const prior=models.get(src);
  if(prior&&prior.timeline===src.timeline&&prior.area===src.areaSource&&prior.cs.length===r.cs.length)return prior;
  const state=r.state;
  let m=states.get(state);
  if(!m){
   try{m=buildZones(get,state,night,libraryOf())}catch{return}
   if(!m)return;
   states.set(state,m);
  }
  const list=areas(r);
  if(!list?.length)return;
  const units=zonesFor(m.info,list,+r.district,r.party);
  if(!units?.length)return;
  const weights=norm(units.map(u=>u.weight));
  const model={cs:r.cs.map(c=>({party:c.party})),units,weights,src,night,events:clocks(units),rows:[],timeline:src.timeline,area:src.areaSource};
  models.set(src,model);return model;
 }
 function rows(night,r,src,t,display=false){
  const m=prepare(night,r,src);
  if(!m)return [];
  const record=read(m,t,display?r:null);
  if(!record)return [];
  const expected=display?r.expected:record.done?sum(record.votes):night.expectedAt?.(src,t)?.total;
  return detail(m,record,expected);
 }
 // For a completed seat the archive needs just the table of votes. Reuse
 // the live batches and their correction rules, but don't retain a second
 // copy of every intermediate table, method clock and tooltip in memory.
 function cells(night,r,src,t){
  const m=prepare(night,r,src);
  if(!m||!r.done||r.rankedRound)return;
  const record=read({...m,rows:m.rows.slice(),totalsOnly:true},t,r);
  if(!m.rows.length)models.delete(src);
  if(record?.done)return m.units.map((u,i)=>({unit:u.unit,name:u.name,votes:record.table[i]}));
 }
 function locals(night,r,src,t){
  return rows(night,r,src,t,true).map(x=>{
   const co=locality(r,x);
   return Object.assign(co,{part:x.part,district:r.district,houseLocal:true,estimated:x.estimated,fraction:x.fraction,unit:x.unit});
  });
 }
 function reset(){host=null;states.clear();models=new WeakMap()}
 return {attach,locals,rows,cells,reset};
}

// Final county splits are useful back in the archive. Keep the election
// screen responsive while preparing them, then let Decision Desk check
// their geography and totals and write them together.
function archiveWriter(house,desk,clock){
 let saved=null,work=null,timer=null;
 function clear(){
  clearTimeout(timer);timer=null;work=null;saved=null;
 }
 function drain(flush=false){
  clearTimeout(timer);timer=null;
  if(!work)return;
  const {night,t,pending,ready}=work,api=desk();
  if(api?.controller?.night?.()!==night||!night.isComplete(clock())){clear();return}
  try{
   const end=performance.now()+4;
   do{
    const src=pending.pop();
    const r=fromDesk(night,t,src);
    house.attach(r,src,night);
    const cells=house.cells(night,r,src,t);
    if(cells?.length)ready.set(src,cells);
   }while(pending.length&&(flush||performance.now()<end));
   if(pending.length){timer=setTimeout(drain,0);return}
   api.recordHouse(night,src=>ready.get(src));
   saved=night;work=null;
  }catch(error){
   clear();
   console.warn('[Big Board] Could not retain local House totals',error);
  }
 }
 function remember(night,t){
  if(saved===night||work?.night===night)return;
  const api=desk();
  if(!night.isComplete?.(t)||typeof api?.recordHouse!=='function'||api.canRecordHouse?.(night)===false)return;
  const pending=(night.racesByType?.get('usHouse')||[]).filter(src=>
   src.timeline&&src.district&&src.stage==='general'&&!src.outside&&!src.party&&!src.rankedChoice&&!src.countySources);
  if(!pending.length)return;
  clear();
  work={night,t,pending,ready:new Map()};
  timer=setTimeout(drain,0);
 }
 return {remember,flush:()=>drain(true),clear};
}
module.exports={houseReturns, archiveWriter, distribute, block, norm};
