'use strict';
// Better Maps 0.6 can run a special outside TPP's electionNightMenu.
// Read its published returns and operate the same controls as the map.
// In particular, opening the board never starts a second count.
const {read}=require('./special-results');
const TYPES=new Set(['usHouse','usSenate','stateSenate','stateHouse']);
const length=500;
function active(){
 const api=globalThis.bmSpecialElectionNight?.api;
 return api?.isOpen?.()&&api.getTypes&&api.getRaces?api:null;
}
function records(api){
 return (api.getTypes()||[]).filter(t=>TYPES.has(t)).flatMap(type=>api.getRaces(type)||[]);
}
function stored(get,api){
 const list=get('nationStats')?._executiveGlobalModData?.['better-maps-nbc']?.specialElectionNight?.sessions;
 const year=Number(api.getYear?.()),week=Number(get('weekNum'));
 return Array.isArray(list)?list.find(s=>+s?.year===year&&+s.week===week&&s.decision==='watch'):null;
}
function clock(api,get,races){
 if(api.isFinished?.())return length;
 const session=stored(get,api);
 const progress=Number(session?.progress);
 // A map opened directly (for instance, a re-opened count) may not
 // have a persisted clock. Its visible returns can still be followed.
 const percent=Number.isFinite(progress)?progress:Math.max(0,...(races||records(api)).map(r=>+r.reporting||0));
 return Math.min(length-1,Math.max(0,Math.floor(length*percent/100)));
}
function results(api,get){
 const races=records(api),items=[];
 for(const race of races){
  const {type,state,district,projected}=race;
  if(!TYPES.has(type)||!race.candidates?.length)continue;
  // The map re-sorts on each release and breaks ties with final votes.
  // Give each candidate a stable slot, even at zero percent reporting.
  const cands=race.candidates.map(c=>({
   id:c.id,name:c.name,party:c.party,incumbent:!!c.incumbent,
   currentVotes:c.currentVotes,votes:c.finalVotes
  })).sort((a,b)=>String(a.id).localeCompare(String(b.id))||String(a.name).localeCompare(String(b.name)));
  const source={state,district,cands,pW:!!projected};
  const done=!!api.isFinished?.()||+race.reporting>=100;
  const id=[type,state,district||0,'special',race.id].join(':');
  const item=read(get,source,type,'cands',null,cands,done,{id});
  if(!item)continue;
  if(type==='stateHouse'||type==='stateSenate')item.district=Number(district)||null;
  if(!item.done&&Number.isFinite(+race.reporting)){
   item.counted=Math.max(0,Math.min(.999,+race.reporting/100));
   for(const county of item.rows)county.counted=item.counted;
  }
  items.push(item);
 }
 return {items,t:clock(api,get,races),max:length,year:+api.getYear?.()||+get('currentYear'),week:+get('weekNum')};
}
function playback(host,api){
 const button=selector=>host.isConnected?host.querySelector(selector):null;
 const speed=index=>button('[data-sp-speed="'+index+'"]');
 const selected=()=>Number(button('[data-sp-speed][aria-pressed="true"]')?.dataset.spSpeed??3)+1;
 const click=b=>{if(!b||b.disabled)return false;b.click();return true};
 let last=4;
 function change(n){
  if(n===1&&selected()>1)last=selected();
  return !api.isFinished()&&n>0&&n<=7&&click(speed(n-1));
 }
 const skip=()=>button('.bm-night-skip'),close=()=>button('.bm-night-close');
 const canSkip=()=>!!skip()&&!skip().disabled&&!api.isFinished();
 const canFinish=()=>!!close()&&!close().disabled&&api.isFinished();
 return {selected,change,pause:()=>change(selected()===1?last:1),
  labels:Array.from({length:7},(_,i)=>speed(i)?.title||String(i+1)),
  canSkip,canFinish,skip:()=>canSkip()&&click(skip()),finish:()=>canFinish()&&click(close())};
}
module.exports={active,clock,results,playback};
