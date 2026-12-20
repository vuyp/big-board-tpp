'use strict';
const {names,ids,office,clean}=require('./names');
const {fromDesk,makeFrame,normaliseRace,locality,major,tables,sum,n,limit,int}=require('./results');
const {pollHours,schedule}=require('./closing');
const {deskReadings}=require('./lean');
const {campaignProfiles}=require('./place');
const {archive}=require('./archive');
const {districtAtlas}=require('./districts');
// NW.js exposes the simulation as lexical globals. Only internal identifiers
// from tables in this module are passed here, never text from the user.
function read(name){
 if(!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name))return undefined;
 try{return (0,eval)(name)}catch{return undefined}
}
const arr=x=>Array.isArray(x)?x:[];
const numNames=['Pause','Very slow','Slow','Normal','Fast','Very fast','Custom'];
function playback(host,get=read){
 let previous=4;
 const selected=()=>{
  const el=host.querySelector('#electNightSpeedDiv .eNightSpeedCnvAct');
  const index=Number(el?.id.match(/\d+$/)?.[0]);
  if(index)return index;
  const speed=get('electNightSpeed');
  return ({0:1,1800:2,600:3,300:4,120:5,30:6})[speed]||7;
 };
 const change=i=>{
  if(i<1||i>7)return false;
  const elem=host.querySelector('#eNightSpeedCnv'+i);if(!elem)return false;
  if(i===1 && selected()>1)previous=selected();
  elem.click();return true;
 };
 return {
  selected,labels:numNames,
  change,pause:()=>change(selected()===1?previous:1),
  skip(){const b=host.querySelector('#skipToEndB');if(!b||b.disabled)return false;b.click();return true},
  canSkip(){const b=host.querySelector('#skipToEndB');return !!b&&!b.disabled&&b.offsetWidth>0},
  canFinish(){const b=host.querySelector('#electNightCloseB');return !!b&&!b.disabled&&b.offsetWidth>0},
  finish(){const b=host.querySelector('#electNightCloseB');if(!b||b.disabled||!host.isConnected)return false;b.click();return true}
 };
}
// Generate history for one selected location. The game clock advances in
// units of 36 s. Query the board only at times already reached. A county's
// published step number lets us skip intervals with no change.
function traceReader(){
 let prev=null;
 const reset=()=>{prev=null};
 const same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]);
 function read(night,t,src,area,localRows){
  if(!src?.timeline||!Number.isFinite(t)||t<0)return null;
  const key=area?.id||'';
  const take=i=>{
   if(i<0||i>t)return null;
   if(area){
    const b=(localRows?localRows(i):night.countyRows(src,i,src.stateId)).find(x=>x.name===area.name);
    return Array.isArray(b?.votes)?{t:i,values:b.votes.map(int),step:b.step,counted:b.done?1:Number.isFinite(b.counted)?limit(b.counted):null}:null;
   }
   const u=night.board(src,i);
   return Array.isArray(u?.reported)?{t:i,values:u.reported.map(int)}:null;
  };
  if(!prev||prev.host!==night||prev.src!==src||prev.key!==key||prev.at>t){
   prev={host:night,src,key,at:-1,last:null,rows:[]};
  }
  const last=take(t);if(!last)return null;
  if(prev.at===t&&!same(last.values,prev.last?.values)){reset();return read(night,t,src,area,localRows)}
  const emit=x=>{
   if(!x)return;
   if(prev.last?!same(x.values,prev.last.values):x.values.some(Boolean))prev.rows.push(x);
   prev.last=x;
  };
  const lo=Math.max(0,Math.floor(prev.at)+1);
  if(area&&Number.isInteger(last.step)&&(!prev.last||Number.isInteger(prev.last.step))){
   let tail=last,hi=Math.floor(t);
   const points=[];
   const min=prev.last?.step??-1;
   while(tail&&tail.step>min&&hi>=lo){
    let start=lo,end=hi;
    // Find the first game tick containing this release. Revisions can
    // reduce the vote count, so search for the step, never for the total.
    while(start<end){
     const mid=Math.floor((start+end)/2);
     const q=take(mid);
     if(!q)return null;
     if(q.step>=tail.step)end=mid;else start=mid+1;
    }
    points.push({...tail,t:start});
    hi=start-1;
    if(hi<lo)break;
    tail=take(hi);
   }
   for(let i=points.length-1;i>=0;i--)emit(points[i]);
  }else for(let i=lo;i<t;i++)emit(take(i));
  emit(last);prev.at=t;
  return prev.rows.slice();
 }
 return {reset,read};
}
function gameFeed(get=read,redraw){
 const track=traceReader(),past=require('./pastpace').priorPace();
 const dd=()=>globalThis.DecisionDesk||globalThis.Executive?.mods?.registry?.['decision-desk']?.exports;
 const calendar=require('./special-results');
 const clock=()=>n(get('electNightTime'));
 const max=()=>n(get('electNightMaxTime'))||1200;
 const year=()=>n(get('currentYear'));
 const home=()=>get('player')?.[127]||get('stateStats')?.id;
 const hist=archive(get);
 const tracker=require('./surveys').surveys(get);
 const ev=s=>names[s]?get(s.toLowerCase()+'Stats')?.electoralNum:undefined;
 const atlas=districtAtlas(get,dd,redraw);
 const study=require('./campaign-lines').studies(get,dd);
 const house=require('./house-local').houseReturns(get,atlas);
 const districts=Object.assign(s=>atlas.view(s),atlas);
 const catalogue=require('./campaign-archive').campaignArchive(get,hist,districts);
 const current=()=>dd()?.controller?.night?.();
 // Warm the same saved district plans the live results will use. This can
 // run while a ballot is open. No tally, candidate or action is requested.
 function warmMaps(){
  if(districts.started())return;
  try{
   const night=current();
   if(!night?.races?.length||+night.year!==+year())return;
   const house=night.races.filter(r=>r?.type==='usHouse'&&r.stateId&&r.district!=null)
     .map(r=>({state:r.stateId,district:r.district}));
   if(house.length)districts.start(house);
  }catch{}
 }
 let priorYear=0;
 const describe=r=>{
  hist.seatContext(r,priorYear);
  if(r.stage==='general'&&!r.party&&r.cs.length>=3&&r.hasCounties&&names[r.state]){
   r.rule50=!!get(r.state.toLowerCase()+'Stats')?.rankChoiceVoteLaw;
  }
  if(['mayor','cityCouncil','schoolBoard'].includes(r.type))r.localName=get('cityStats')?.name||null;
  if(r.district==null)return r;
  const property={usHouse:'usHouseDistricts',stateHouse:'stateHDistricts',stateSenate:'stateSDistricts'}[r.type];
  if(!property||!names[r.state])return r;
  const areas=get(r.state.toLowerCase()+'Stats')?.[property];
  if(!Array.isArray(areas))return r;
  const x=areas[+r.district-1];
  const unit=+x?.district===+r.district?x:areas.find(d=>+d?.district===+r.district);
  if(Array.isArray(unit?.counties)&&unit.counties.length)r.territory=unit.counties.filter(n=>typeof n==='string');
  return r;
 };
 const leaders=()=>{
  const keys=[
   ['usHouseSpeaker','Speaker'],['usHouseMajLeader','Majority leader'],['usHouseMinLeader','Minority leader'],
   ['usHouseMajWhip','Majority whip'],['usHouseMinWhip','Minority whip'],
   ['usSenMajLeader','Majority leader'],['usSenMinLeader','Minority leader'],
   ['usSenMajWhip','Majority whip'],['usSenMinWhip','Minority whip']
  ];
  try{
   const out=[];
   for(const [key,role] of keys){
    const record=get(key);
    const id=Array.isArray(record)?key:record;
    const person=Array.isArray(record)?record:Number(id)>0?get('findCandByID')?.([id])?.[0]:null;
    if(!Array.isArray(person)||!person[5])continue;
    const name=String(person[4]||'')+' '+person[5];
    const party=String(person[0]||'I').charAt(0).toUpperCase();
    out.push({role,id,person,name:name.trim(),last:String(person[5]),state:person[127]||'',party:party==='D'||party==='R'?party:'I',
      chamber:key.startsWith('usSen')?'Senate':'House'});
   }
   return out;
  }catch{return []}
 };
 const extras=(y,t,maximum,rows)=>({
  profile:campaignProfiles(get),leaders,carried:()=>remainingSenators(rows,true),
  nomination:rows.some(r=>r.type==='president'&&!r.party)?hist.nomination(y):null,
  exitPoll:t>=maximum&&rows.some(r=>r.type==='president'&&!r.party)?s=>hist.exitPoll(y,s):null
 });
 let followNight=null,latestSeen=-1;
 const seen=new Map();
 function logCalls(night,races,t){
  if(night!==followNight||t<latestSeen){seen.clear();latestSeen=-1;followNight=night}
  for(const r of races){
   const previous=seen.get(r.id);
   if(!r.win){seen.delete(r.id);continue}
   if(previous?.who!==r.win.i){
    // On the followed desk DD's published "called" flag is authoritative
    // even on a lookback. Keep only an observed transition within a minute.
    const at=latestSeen>=0&&t-latestSeen<=1/.6?t:null;
    seen.set(r.id,{who:r.win.i,at});
   }
   r.observed=seen.get(r.id).at;
  }
  latestSeen=t;
 }
 function specialLocal(r,row){
  const result=locality(r,row);
  if(row.houseLocal)Object.assign(result,{district:r.district,houseLocal:true,part:row.part,estimated:row.estimated,fraction:row.fraction,unit:row.unit});
  if(row.estimated)result.estimated=true;
  return result;
 }
 function attachSpecial(r,rows){
  if(!rows?.length)return;
  r.hasCounties=true;
  r.estimatedAreas=rows.some(row=>row.estimated);
  if(rows[0]?.houseLocal)r.houseLocal=true;
 }
 function calendarFrame(items,t){
  const table=new Map(),races=[];
  for(const item of items){
   const r=normaliseRace(item,{reported:item.reported,counted:item.counted,done:item.done,total:item.ballots},
    {status:item.called&&item.winner>=0?'called':item.total?'early':'open',cand:item.winner});
   attachSpecial(r,item.rows);table.set(r.id,item.rows);races.push(describe(r));
  }
  if(!races.length)return null;
  if(!districts.started())districts.start(races.filter(r=>r.type==='usHouse'));
  const locals=r=>(table.get(r.id)||[]).map(x=>specialLocal(r,x));
  return makeFrame({year:year(),week:get('weekNum'),t,max:max(),base:0,mode:'game',races,districts,locals,
    history:hist.comparisons,settings:{home:home(),game:true,specialOnly:true,captureLocals:()=>require('./review').packLocals(table)}});
 }
 function fromTime(night,byId,t){
  const localRows=(r,when)=>{
   const src=byId.get(r.id);
   if(src?.outside)return when===t?src.publicRows||[]:[];
   if(r.houseLocal)return house.rows(night,r,src,when);
   const rows=night.countyRows(src,when,r.state);
   if(!r.party||when!==t||t!==clock()||rows?.[0]?.mapPrimary||night.scheduledRows)return rows;
   return require('./county-results').primaryRows(src,r.cs.map(c=>c.v),rows,r.done);
  };
  const locals=r=>byId.get(r.id)?.outside?localRows(r,t).map(x=>specialLocal(r,x)):
   r.houseLocal?house.locals(night,r,byId.get(r.id),t):localRows(r,t).map(x=>locality(r,x));
  // All lookbacks use the same past clock as a displayed count. No later
  // batch, projection or scheduled correction enters this calculation.
  const lookback=(r,county,minutes)=>{
   const src=byId.get(r.id),when=t-minutes/0.6;
   if(!src?.timeline||!Number.isFinite(when)||when<0||when>t||r.rankedRound)return null;
   const shown=county?localRows(r,when).find(x=>x.name===county.name)?.votes:night.board(src,when)?.reported;
   return Array.isArray(shown)&&shown.length===r.cs.length?shown.map(n=>Math.round(n)):null;
  };
  // One lookup per active chamber and frame. Only the desk's public
  // distribution is read. The display never counts an estimate as a call.
  const forecasts=new Map();
  const outlook=type=>{
   if(forecasts.has(type))return forecasts.get(type);
   let q=null;
   try{q=night.outlookAt?.(type,t)||null}catch{}
   if(!q?.open||!['D','R'].every(p=>Number.isFinite(q[p]?.expected)))q=null;
   forecasts.set(type,q);return q;
  };
  const hours=pollHours(night);
  const estimate=deskReadings(night,byId,t,hours);
  // A pair of public county snapshots is enough to show a change in votes.
  // There is no need to look ahead at a scheduled release.
  const localSnapshot=(r,time)=>{
   const src=byId.get(r.id);
   if(!src?.timeline||!r.hasCounties||r.rankedRound||time<0||time>t)return null;
   return localRows(r,time).map(x=>[x.name,x.votes.map(n=>Math.round(n))]);
  };
  const countAt=(r,time)=>{
   const src=byId.get(r.id);
   if(!src?.timeline||!Number.isFinite(time)||time<0||time>t||r.rankedRound)return null;
   const snap=night.board(src,time);
   if(!Array.isArray(snap?.reported)||snap.reported.length!==r.cs.length)return null;
   return {values:snap.reported.map(n=>Math.round(n)),counted:snap.done?1:limit(snap.counted)};
  };
  const trace=(r,area)=>r.rankedRound?null:track.read(night,t,byId.get(r.id),area,area&&r.houseLocal?u=>localRows(r,u):null);
  function callAt(r){
   if(!r.win||r.rankedRound)return null;
   const src=byId.get(r.id);
   if(!src?.calls?.nbc||night.callsEnabled===false||!night.standing||night.followId==='nbc')return r.observed??null;
   // Other desks can report a real historical timestamp. Query only
   // times up to the public clock, and only after seeing a present call.
   const called=u=>{
    const q=night.standing(src,'nbc',u);
    return (q?.status==='called'||q?.status==='wrong')&&q.cand===r.win.i;
   };
   if(!called(t))return r.observed??null;
   let lo=0,hi=Math.floor(t);
   if(called(0))return 0;
   if(!called(hi))return t;
   while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(called(mid))hi=mid;else lo=mid+1;
   }
   return lo;
  }
  const progress=state=>night.stateProgress?.(state,t);
  return {locals,hours,estimate,lookback,progress,outlook,localSnapshot,callAt,countAt,trace};
 }
 function deskFrame(night,t){
  priorYear=night.year||year();
  const races=[],byId=new Map();
  let hasNBC=false;
  for(const src of night.races){
   if(!src?.cands?.length||!src.stateId)continue;
   const r=fromDesk(night,t,src,src.type==='president'?ev(src.stateId):null);
   if(src.calls?.nbc&&night.callsEnabled!==false)hasNBC=true;
   races.push(describe(r));house.attach(r,src,night);byId.set(r.id,src);
  }
  for(const type of ['usSenate','usHouse']){
   for(const src of night.outsideOf?.(type)||[]){
    if(!src?.cands?.length)continue;
    const reported=src.cands.map(c=>n(c.currentVotes)),called=!!src.result?.called;
    const r=normaliseRace(src,{reported,total:src.ballots,counted:src.result?.counted||0,done:(src.result?.counted||0)>=1},
      {status:src.bound?'runoff':called?'called':sum(reported)>0?'early':'open',cand:called?src.result.index:-1});
    if(!byId.has(r.id)){
     const item=calendar.read(get,src.source||src,type,src.groupKey||'cands',src.party,src.cands,r.done,src);
     const publicRows=item?.rows||[];
     attachSpecial(r,publicRows);
     races.push(describe(r));byId.set(r.id,{...src,publicRows});
    }
   }
  }
  logCalls(night,races,t);
  const queryTime=when=>Number.isFinite(when)&&when>=0&&when<=t?fromTime(night,byId,when):null;
  const {locals,...publicAt}=fromTime(night,byId,t);
  const period=night.year||year(),oldLines=study.decorate(races,period);
  const lineStudy=oldLines?r=>study.compare(r,period):null;
  const history=(r,co,year)=>{
   if(co&&r?.houseLocal)return study.localHistory(r,co,year);
   const base=hist.comparisons(r,co,year);
   return co?base:study.history(r,year,base);
  };
  const frame=makeFrame({year:night.year||year(),week:night.week,t,max:night.maxTime||max(),base:night.clockBase||0,hold:night.context?.senateHoldovers,mode:'desk',
   races,locals,history,districts,settings:{lineStudy,queryTime,...publicAt,...extras(night.year||year(),t,night.maxTime||max(),races),nbc:hasNBC,home:home(),vice:night.context?.vicePresidentSide,game:!!get('nationStats')}});
  frame.settings.hoursList=schedule(frame);
  if(night.isComplete?.(t) && typeof dd()?.recordHouse==='function') {
   const ids=new Map(races.filter(r=>r.houseLocal&&!r.party).map(r=>[r.id,r]));
   if(ids.size)try {
    dd().recordHouse(night,src=>{
     const r=ids.get(src.id);
     return r?.done?house.rows(night,r,src,t,true):null;
    });
   } catch(error) { console.warn('[Big Board] Could not retain local House totals',error); }
  }
  try{past.remember(frame)}catch{}
  frame.settings.priorPace=(r,area)=>past.read(r,frame.year,frame.base,area);
  return frame;
 }
 // Stand-alone support for Executive elections when there is no active Decision
 // Desk plan. Native schedule shares are read at their CURRENT cursor. A stale
 // contest from another week has no such schedule and must not enter the tally.
 function remainingSenators(list,details=false){
  const contested=list.filter(r=>r.type==='usSenate'&&!r.party);
  if(!contested.length)return null;
  const entry=arr(get('usSenateArchive')).find(r=>r?.category==='general'&&+r.year===year());
  const open=+entry?.senateClass;if(![1,2,3].includes(open))return null;
  const roster=[1,2,3].filter(cl=>cl!==open).flatMap(cl=>arr(get('usSenate'+cl+'Array')));
  if(contested.length+roster.length!==100)return null;
  const hold={D:0,R:0,I:0},seats=[];
  for(const person of roster){
   if(!Array.isArray(person)||!person[0])return null;
   const side=String(person[0]).slice(0,1).toUpperCase();
   const party=side==='D'||side==='R'?side:'I';
   hold[party]++;
   if(details)seats.push({party,state:person[127],name:[person[4],person[5]].filter(Boolean).join(' '),held:true});
  }
  return details?seats:hold;
 }
 function nativeFrame(t){
  priorYear=year();
  const map=new Map(arr(get('allStElectData')).map(e=>[e.id,e]));
  const typeActive=get('electNightOpen');
  const knownTabs=typeof document!=='undefined'&&!!document.querySelector('#electNightDiv button[id^=electNightTab]');
  const my=home(),races=[],countyTable=new Map(),done=t>=max();
  const tally=(c,sch,finished)=>{
   if(!c)return 0;
   if(finished)return n(c.votes);
   const idx=n(sch?.indx);
   if(sch&&Array.isArray(c.updates)&&c.updates.length>=2){
    if(!idx)return 0;
    const part=c.updates[Math.min(c.updates.length-1,idx)];
    if(Number.isFinite(+part))return n(c.votes)*limit(part);
   }
   return n(c.currentVotes);
  };
  for(const type of major){
   const table=get('electNight'+tables[type]);
   const valid=arr(table?.elections);
   const tab={president:2,usSenate:3,usHouse:4,governor:5,stateSenate:6,stateHouse:7,mayor:8,cityCouncil:9,schoolBoard:10}[type];
   const liveTab=typeof document!=='undefined'&&!!document.querySelector('#electNightDiv #electNightTab'+tab);
   const isLocal=['mayor','cityCouncil','schoolBoard'].includes(type);
   valid.forEach((e,k)=>{
    if(!e)return;
    const s=e.state||my;
    const scl=isLocal?get('cityElectData'):type.startsWith('state')?get('stateElectData'):map.get(s);
    if(!names[s])return;
    for(const key of Array.isArray(e.cands)?['cands']:['dem','rep','allCands']){
     const group=key==='cands'?e:e[key];
     const cands=arr(group?.cands).filter(c=>c&&c.name);
     if(!cands.length)continue;
     const primary=key!=='cands';
     const county=arr(e.counties);
     const active=cands.some(c=>c.updates?.length>=2)||county[0]?.cands?.some(c=>c.updates?.length>=2);
     if(knownTabs&&!liveTab&&typeActive!==type)return;
     if(!active && !(liveTab||typeActive===type))continue;
     if(!scl&&!liveTab&&typeActive!==type)continue;
     const party=primary?({dem:'D',rep:'R'})[key]||'N':null;
     const extra=type==='usHouse'||type.startsWith('state')||isLocal;
     const id=type+':'+s+':'+k+':'+key;
     const src={id,stateId:s,type,cands:cands.map(c=>!c.party&&party?{...c,party}:c),stage:primary?'primary':'general',party,start:scl?.start||0,
       district:e.district??(extra&&valid.length>1?k+1:null),countySources:county.length>0};
     const total=sum(cands,c=>c.votes);
     let reported=cands.map(c=>tally(c,scl,done));
     let rows=null;
     if(county.length){
      const schedules=new Map(arr(scl?.counties).map(a=>[a.name,a]));
      rows=county.map(co=>{
       const items=arr(key==='cands'?co.cands:co[key]?.cands);
       const sorted=cands.map((c,i)=>items[i]?.name===c.name?items[i]:items.find(x=>x?.name===c.name));
       const votes=sorted.map(c=>tally(c,schedules.get(co.name),done));
       const weight=sum(sorted,c=>c?.votes);const counted=weight?sum(votes)/weight:0;
       return {name:co.name,votes,total:weight,counted,done:done||counted>=.999999};
      });
      if(rows.some(co=>co.total>0)&&!done)reported=cands.map((c,i)=>sum(rows,row=>row.votes[i]));
     }
     const counted=total?sum(reported)/total:0;
     const finished=done||counted>=.999999;
     const projected=group.pW===true||finished;
     let win=-1;
     if(projected){
      win=cands.findIndex(c=>c.pW||c.projectedWinner);
      if(win<0)win=cands.reduce((a,c,i)=>n(c.votes)>n(cands[a]?.votes)?i:a,0);
      if(cands.some((c,i)=>i!==win&&n(c.votes)===n(cands[win]?.votes)))win=-1;
     }
     if(primary&&projected){
      const passing=cands.map((c,i)=>c.win?i:-1).filter(i=>i>=0);
      if(passing.length>1){src.advance={slots:passing,runoff:party!=='N'};win=passing[0]}
     }
     const f={status:win>=0?'called':t<n(scl?.start)?'open':'early',cand:win};
     const r=normaliseRace(src,{reported,counted,total,done:finished},f,{ev:ev(s)});
     races.push(describe(r));if(rows)countyTable.set(id,{src,rows});
    }
   });
  }
  const visible=r=>{
   const entry=countyTable.get(r.id);if(!entry)return [];
   return r.party?require('./county-results').primaryRows(entry.src,r.cs.map(c=>c.v),entry.rows,r.done,{review:t!==clock()}):entry.rows;
  };
  return makeFrame({year:year(),week:n(get('weekNum')),t,max:max(),base:0,hold:remainingSenators(races),mode:'game',races,
   locals:r=>visible(r).map(row=>locality(r,row)),history:hist.comparisons,districts,settings:{...extras(year(),t,max(),races),home:my,captureLocals:()=>require('./review').packLocals(new Map(races.filter(r=>countyTable.has(r.id)).map(r=>[r.id,visible(r)])))}});
 }
 let failed=null;
 function snapshot(){
  const night=current(),t=clock();
  const external=calendar.active(get);
  if(external.length)return calendarFrame(external,t);
  let result;
  if(night?.races?.length){
   try{result=deskFrame(night,t)}catch(error){if(failed!==night){console.warn('[Big Board] Using native results',error);failed=night}}
  }
  if(!result)result=nativeFrame(t);
  return tracker.apply(result);
 }
 const character=(c,yr,archived)=>{
  if(c.role&&Array.isArray(c.person))return c.person;
  if(archived){const a=hist.charFor(c,yr);if(a)return a}
  if(c.id!=null){
   const match=get('findCandByID')?.([c.id])?.[0];
   if(match && clean([match[4],match[5]].join(' '))===clean(c.name))return match;
  }
  return null;
 };
 return {clock,current,warmMaps,home,year,snapshot,hist,catalogue,character,districts,playerParty:()=>String(get('player')?.[0]||'D').charAt(0),newSession:()=>{house.reset();tracker.clear();districts.forget();past.clear();study.clear();catalogue.clear()},reset:()=>{house.reset();tracker.clear();study.clear();hist.clear();catalogue.clear();districts.reset();track.reset();seen.clear();followNight=null;latestSeen=-1}};
}
module.exports={read,playback,gameFeed,traceReader};