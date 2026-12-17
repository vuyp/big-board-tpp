'use strict';
// A shot schedule driven exclusively by successive public frames. Never
// inspect the game, read ahead, choose a projection from a raw winner
// field, or adjust the player's election speed.
const {president,code}=require('./results');
const {projection}=require('./projections');
const {begin,continuation,localMemory,locales}=require('./segments');
const major=['president','usSenate','usHouse','governor'];
const match=r=>r&&!r.interrupted&&!r.november&&r.cs.length>1&&!r.unopposed;
const nameOf=c=>c&&code(c);
function tally(f){
 const out=new Map();
 const list=f.groups.get('president');
 if(list?.length&&list.every(r=>!r.party)){
  const nation=president(list);
  if(nation.weight===538&&nation.win)out.set('president',{type:'president',key:nameOf(nation.win)});
 }
 for(const type of ['usHouse','usSenate']){
  const decision=projection(f,type);
  if(decision)out.set('control:'+type,{type,key:decision.side});
 }
 return out;
}
function signature(v){
 const f=v.frame;
 return [f.mode,f.year,f.week,!!f.settings.runoff,f.settings.asReported!=null,v.party,
  ...(v.watch||[]).map(r=>r.id).sort()].join('|');
}
function listRaces(f,page){
 const rows=(f.groups.get('usHouse')||[]).filter(r=>!r.party);
 if(!rows.length)return [];
 const v={frame:f,races:rows};
 // Use the actual list on the live board. A target is never inferred
 // from the outcome of a seat that has not yet reported.
 return require('./lists').makeLists(v,{page,open:true}).items;
}
const callable=r=>match(r)&&!r.withdrawn&&!r.party&&r.win&&!r.multi&&!r.advancing?.length&&r.status!=='runoff';
function snapshot(r){
 return {total:r.total,leader:nameOf(r.lead),winner:callable(r)?nameOf(r.win):null};
}
function planner(){
 let scope=null,t=-1,serial=0,turn=0,wide=0,lastWide=0,lastCut=-10;
 let listVisits=0,story=null,prior=null,controls=new Map(),previous=new Map(),lastCall=null;
 const pending=new Map(),news=new Map(),visits=new Map(),types=new Map(),states=new Map(),memory=localMemory();
 function reset(){
  scope=null;t=-1;serial=turn=wide=lastWide=listVisits=0;lastCut=-10;story=prior=lastCall=null;
  controls.clear();previous.clear();pending.clear();news.clear();visits.clear();types.clear();states.clear();memory.reset();
 }
 function globalChange(f){
  for(const [id,x] of tally(f))if(controls.get(id)?.key!==x.key)return true;
  return false;
 }
 // Pull forward a break only for an event the audience can see. Checking
 // the current frame has no effect on the model, its clock or its records.
 function urgent(v){
  const f=v.frame;
  if(!prior||scope!==signature(v)||f.t<=t)return false;
  if(!v.party&&globalChange(f))return true;
  if(prior.kind==='projection')return false;
  const active=f.races.find(r=>r.id===prior.id);
  if(callable(active)&&previous.get(active.id)?.winner!==nameOf(active.win))return true;
  return !v.party&&v.watch?.some(r=>callable(r)&&previous.get(r.id)?.winner!==nameOf(r.win));
 }
 function consider(v){
  const f=v.frame,party=v.party||null,watch=new Set((v.watch||[]).map(r=>r.id));
  const rows=f.races.filter(r=>r.state&&!r.november&&(r.party||null)===party&&(!watch.size||watch.has(r.id)));
  const races=rows.filter(match);
  const pool=races.length&&!watch.size?races:rows;
  const offices=[...new Set(pool.map(r=>r.type))];
  const majors=major.filter(x=>offices.includes(x));
  const all=watch.size||!majors.length?offices:majors;
  const broad=party?new Map():tally(f);
  const snapshots=new Map(),table=[];
  for(const [id,item] of broad)if(serial&&controls.get(id)?.key!==item.key){
   pending.set(id,{...item,id,at:serial,rank:500,control:true});
  }
  for(const r of pool){
   const old=previous.get(r.id),next=snapshot(r);
   snapshots.set(r.id,next);
   const watched=watch.has(r.id),home=r.state===f.settings.home;
   const ballot=major.includes(r.type);
   const close=r.cs.length>1&&r.total&&r.lead?Math.max(0,1-r.margin/.085):0;
   const substantial=r.total>0&&((r.counted||0)>=.02||r.total>=4200||r.done);
   const increment=r.total-(old?.total||0);
   const change=old&&increment>0;
   const switched=old?.leader&&next.leader&&old.leader!==next.leader&&substantial;
   const wasClose=r.status==='close';
   const value=(watched?105:0)+(home?23:0)+(r.battleground?24:0)+(ballot?21:0)+(r.district==null?10:0);
   const last=visits.get(r.id),n=last?.n||0;
   const age=turn-(last?.turn??-20),gap=turn-(types.get(r.type)??-14),away=turn-(states.get(r.state)??-10);
   const newWinner=!!(old&&next.winner&&old.winner!==next.winner);
   if(newWinner&&(watched||home||r.gain||r.battleground||r.type!=='usHouse'&&ballot||r.id===story?.id)){
    const rank=value+(r.gain?35:0)+close*30+(r.id===story?.id?63:0);
    pending.set(r.id,{id:r.id,type:r.type,at:serial,key:next.winner,rank});
   }
   if(switched||change&&substantial){
    const lead=!!switched;
    const fraction=increment/Math.max(1,r.total);
    const weight=lead?49:change&&!old.total?28:Math.min(27,Math.sqrt(Math.max(0,fraction))*35);
    if(lead||news.get(r.id)?.reason!=='lead'||news.get(r.id).at<serial-2)news.set(r.id,{at:serial,weight,reason:lead?'lead':!old.total?'first':fraction>.06?'batch':'count'});
   }
   const event=news.get(r.id);
   const recent=event&&event.at>=serial-3?event:null;
   const starts=!r.total&&r.start>=f.t&&r.start-f.t<60;
   const level=value+(wasClose?33:0)+(substantial?27:r.total?-3:starts?8:-12)+
    (substantial?close*38:0)+(recent?recent.weight*.83**(serial-recent.at):0)+
    (r.gain?10:0)-(r.win&&!f.done?33:0)+(r.type===v.type?4:0)+
    (all.includes(r.type)?Math.min(33,Math.max(0,gap-1)*10):0)-
    (age===0?180:age===1?51:age<=3?19:0)-Math.min(48,n*12)-
    (away===0&&!watch.size?24:0)-(gap===0&&all.length>1?13:0)-(r.interrupted?130:0);
   table.push({r,n,level,age,reason:recent?.reason||(!r.total?'preview':wasClose||close>.5?'close':'results')});
  }
  controls=broad;previous=snapshots;t=f.t;
  const calls=[];
  for(const [id,p] of pending){
   const key=p.control?broad.get(id)?.key:snapshots.get(id)?.winner;
   if(key!==p.key||!p.control&&serial-p.at>5){pending.delete(id);continue}
   calls.push(p);
  }
  calls.sort((a,b)=>b.rank-a.rank||b.at-a.at||a.id.localeCompare(b.id));
  table.sort((a,b)=>b.level-a.level||a.n-b.n||b.age-a.age||a.r.id.localeCompare(b.r.id));
  const national=all.filter(type=>pool.filter(r=>r.type===type).length>1);
  return {pool,table,calls,national,watch};
 }
 function finishStory(f,pool){
  if(story)memory.remember(f,pool.find(r=>r.id===story.id));
  story=null;
 }
 function record(r,n){
  visits.set(r.id,{n:n+1,turn});types.set(r.type,turn);states.set(r.state,turn);
  news.delete(r.id);
 }
 function next(v){
  const f=v.frame,ref=signature(v);
  if(scope!==ref||t>f.t||f.t-t>410&&!f.settings.simulator&&!f.settings.replay){reset();scope=ref}
  const {pool,table,calls,national,watch}=consider(v);
  if(!pool.length)return null;
  const first=serial===0;
  const post=shot=>{serial++;prior=shot;return shot};
  const anchor=story&&pool.find(r=>r.id===story.id);
  const urgent=calls.find(x=>x.control||x.id===anchor?.id||watch.has(x.id));
  const call=urgent||calls[0];
  const ready=call&&(call.control||serial>lastCut+1&&(urgent||!story&&serial>=lastCut+4&&serial-call.at<=3));
  if(ready){
   finishStory(f,pool);lastCut=serial;pending.delete(call.id);lastCall=call;
   return post({kind:'projection',id:call.id,type:call.type,key:call.key,duration:call.control?8900:9550,reason:call.control?'control':'call'});
  }
  if(lastCall){
   const p=lastCall;lastCall=null;
   if(p.control&&!watch.size&&controls.get(p.id)?.key===p.key){
    lastWide=turn;
    return post({kind:p.type==='president'?'national':'score',type:p.type,duration:6800,reason:'balance'});
   }
   const r=pool.find(q=>q.id===p.id);
   if(r&&callable(r)&&nameOf(r.win)===p.key&&r.total&&(r.gain||watch.has(r.id)||r.battleground)){
    record(r,visits.get(r.id)?.n||0);
    return post({kind:'race',id:r.id,type:r.type,reason:'result',monitor:'state',duration:5400});
   }
  }
  if(story){
   const tap=anchor&&match(anchor)?continuation(f,anchor,pool,story,memory):null;
   if(tap)return post(tap);
   finishStory(f,pool);
  }
  const focus=first&&v.state&&!v.overview&&table.find(x=>x.r.id===v.race?.id);
  const fromList=!watch.size&&!v.party&&prior?.list&&!prior.id?prior.list:null;
  const targets=fromList&&new Set(listRaces(f,fromList).map(r=>r.id));
  const target=targets&&table.find(x=>x.r.total&&targets.has(x.r.id)&&!x.r.interrupted);
  const active=table.find(x=>x.r.total&&!x.r.interrupted&&!x.r.win&&x.age>0);
  const top=table[0];
  const choice=focus||target||(!top.r.total&&!watch.size&&active)||top;
  const lead=choice.reason==='lead'&&choice.r.total;
  if(!focus&&!watch.size&&national.length&&(first||turn-lastWide>=2&&!lead||turn-lastWide>=3)){
   const initial=first&&national.includes(v.type);
   const use=initial?v.type:national.includes(choice.r.type)&&prior?.type!==choice.r.type?choice.r.type:
    national.filter(t=>t!==prior?.type).sort((a,b)=>(types.get(a)??-10)-(types.get(b)??-10))[0]||national[0];
   let list;
   if(use==='usHouse'&&!v.party&&!first){
    const n=listVisits++;
    if(n%4!==2){
     const options=n%4===3?['flips','dem','rep']:n%4===1?['rep','dem']:['dem','rep'];
     const live=new Set(table.filter(x=>x.r.type==='usHouse'&&x.r.total&&!x.r.interrupted).map(x=>x.r.id));
     list=options.find(page=>listRaces(f,page).filter(r=>live.has(r.id)).length>=2);
    }
   }
   const score=!!(!list&&wide%2&&!v.party&&['usSenate','usHouse','governor'].includes(use));
   lastWide=turn;wide++;
   return post({kind:score?'score':'national',type:use,list,reason:list?'targets':'standings',duration:list?6700:score?7350:5400,
    popular:use==='president'&&wide%2===0,monitor:use==='usHouse'?'houseWatch':null});
  }
  const {r,n,reason}=choice;
  turn++;
  record(r,n);
  // For a single race, alternate the county pair and a wider recap.
  const segment=begin(f,r,turn-1,n,watch.size===1,reason,memory);
  story=segment.story;
  if(target&&choice===target){
   story.sequence.unshift('district');
   return post({...segment.first,list:fromList,reason:'target',duration:6000,mark:null,monitor:'houseWatch'});
  }
  if(!first&&prior?.reason==='recap'&&prior.id===r.id){
   const tap=continuation(f,r,pool,story,memory);
   if(tap)return post(tap);
  }
  return post(segment.first);
 }
 return {next,reset,urgent};
}
module.exports={planner,tally,match,locales,signature,listRaces};
