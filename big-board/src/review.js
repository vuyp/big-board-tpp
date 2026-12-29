'use strict';
/* A bounded history per open election board. The game runs independently.
 * Candidate standings come from observed reports, including withdrawn
 * decisions. Asking a live desk for a past call can return today's flag.
 * Only the local vote reader and dated comparisons use a previous clock.
 */
const {locality,makeFrame,clock}=require('./results');
const {button,el,div,span,icon,clip}=require('./ui');

function packLocals(table){
 // A native election has no past-time API. Flatten only public local rows.
 const data=new Map();
 for(const [id,rows]of table){
  if(!rows?.length)continue;
  const width=3+rows[0].votes.length,names=[],values=new Float64Array(width*rows.length);
  for(const [i,r]of rows.entries()){
   names.push(r.name);
   const j=i*width;
   values[j]=r.total;values[j+1]=r.counted;values[j+2]=r.done?1:0;
   values.set(r.votes,j+3);
  }
  const details=rows.some(q=>q.houseLocal||q.estimated)?rows.map(q=>({
   houseLocal:q.houseLocal,estimated:q.estimated,part:q.part,fraction:q.fraction,unit:q.unit
  })):null;
  data.set(id,{width,names,values,details});
 }
 return r=>{
  const entry=data.get(r.id);
  if(!entry)return [];
  const {width,names,values}=entry;
  return names.map((name,i)=>{
   const j=i*width;
   const row=locality(r,{name,total:values[j],counted:values[j+1],done:!!values[j+2],votes:values.subarray(j+3,j+width)});
   return entry.details?Object.assign(row,{district:r.district},entry.details[i]):row;
  });
 };
}
const sameArray=(x,y)=>x===y||!!(x&&y&&x.length===y.length&&x.every((a,i)=>y[i]===a));
function identical(a,b){
 return a?.id===b.id&&a.state===b.state&&a.start===b.start&&a.district===b.district&&
   a.status===b.status&&a.observed===b.observed&&a.done===b.done&&a.counted===b.counted&&
   a.total===b.total&&a.expected===b.expected&&a.win?.i===b.win?.i&&a.withdrawn===b.withdrawn&&
   !a.rcv&&!b.rcv&&a.weight===b.weight&&a.gain===b.gain&&a.hasCounties===b.hasCounties&&
   sameArray(a.range,b.range)&&sameArray(a.advancing,b.advancing)&&
   a.planKey===b.planKey&&a.redrawn===b.redrawn&&a.priorParty===b.priorParty&&
   a.cs.length===b.cs.length&&a.cs.every((c,i)=>{
    const d=b.cs[i];return c.id===d.id&&c.name===d.name&&c.v===d.v&&c.ev===d.ev&&c.party===d.party&&c.inc===d.inc;
   });
}
function capture(frame,last){
 const {races,t,year,base,max,week,mode,hold}=frame;
 const rows=last?races.map((r,i)=>identical(last.races[i],r)?last.races[i]:r):races.slice();
 const locals=frame.settings.captureLocals?.();
 return {t,year,base,max,week,mode,hold:hold&&{...hold},races:rows,locals};
}
function earlier(p,latest){
 if(!p||p.t>=latest.t)return latest;
 const {queryTime,captureLocals,exitPoll,outlook,...shared}=latest.settings;
 const when=queryTime?.(p.t);
 // Mixed nights keep the calendar's published rows with the checkpoint.
 // Other races still use the desk's historical clocks.
 const locals=p.locals&&when?.locals?r=>{
  const saved=p.locals(r);
  return saved.length?saved:when.locals(r);
 }:p.locals||when?.locals;
 if(!locals)return latest;
 const f=makeFrame({...p,locals,history:latest.history,districts:latest.districts,
  settings:{...shared,...(when||{}),review:true}});
 // Outlook depends on projections current in the simulator. Historical
 // chamber tallies use only the calls logged in this particular report.
 delete f.settings.locals;delete f.settings.outlook;
 return f;
}
function archiveFeed(first){
 let latest=null,rows=[],tag='',offset=-1,bucket=-1,span=5;
 function captureLive(frame){
  const id=[frame.year,frame.week,frame.mode,frame.base,frame.max].join('/');
  if(!latest||id!==tag||frame.t<latest.t){
   reset();tag=id;
   // The heavier native format takes no more than 73 checkpoints per
   // 12-hour count. A desk stores local counts in its own public feed.
   span=frame.mode==='game'?10:5;
   span=Math.max(span,Math.ceil(frame.max*.6/150));
  }
  latest=frame;
  if(frame.t<0||(!frame.settings.queryTime&&!frame.settings.captureLocals))return;
  const n=Math.floor((frame.t*.6+1e-5)/span);
  if(n!==bucket){
   bucket=n;
   rows.push(capture(frame,rows.at(-1)));
  }else if(rows.at(-1)?.t===frame.t){
   // A second refresh in the same tick can include a new public call.
   rows[rows.length-1]=capture(frame,rows.at(-2));
  }
 }
 function reset(){rows=[];offset=-1;bucket=-1;latest=null;tag=''}
 const active=()=>offset>=0;
 const end=()=>rows.length-(rows.length&&rows.at(-1).t===latest?.t?1:0);
 const index=()=>active()?offset:end();
 const live=()=>latest;
 const marks=()=>latest?[...rows.slice(0,end()).map(p=>p.t),latest.t]:[];
 function move(n){
  const slot=clip(Math.round(n)||0,0,end());
  if(slot===end()){offset=-1;return latest}
  const f=earlier(rows[slot],latest);
  offset=f===latest?-1:slot;
  return f;
 }
 captureLive(first);
 return {captureLive,active,index,live,marks,end,move,reset,interval:()=>span};
}
function reviewControl(first,{apply,reveal,alert,close}){
 const archive=archiveFeed(first);
 const enabled=()=>!!(archive.live()?.settings.queryTime||archive.live()?.settings.captureLocals);
 function go(n,manual=true){
  if(!enabled())return;
  if(!archive.end()){
   alert('Waiting for another count to compare');return;
  }
  const frame=archive.move(n);
  close();apply(frame);if(manual)reveal(6200);
 }
 const finish=()=>go(archive.end());
 const step=delta=>go(archive.index()+delta);
 const toggle=()=>archive.active()?finish():step(-1);
 return {...archive,enabled,go,step,toggle,finish};
}
function transport(v,a){
 const review=a.review;
 const back=button('control review-previous26','Previous reported count • Page Up',()=>review.step(-1),icon('left',23,3));
 const forward=button('control review-next26','Next reported count • Page Down',()=>review.step(1),icon('right',23,3));
 const range=el('input','night-glide26 review-glide26');
 range.type='range';range.min='0';range.step='1';range.setAttribute('aria-label','Review earlier counts');
 const caption=span('review-date26'),stamp=button('review-when26','Choose a time • T',()=>a.panel('clock'),span('','Earlier'),caption);
 const jump=button('review-live26','Return to the current count • End',review.finish,span('','Live'),span('review-actual26'));
 const field=div('review-track26',range);
 const bar=div('transport review-bar26',stamp,back,field,forward,jump);
 let job;
 const read=()=>{
  if(!range.isConnected||!review.active())return;
  const index=+range.value;
  if(index!==review.index())review.go(index);
 };
 range.addEventListener('input',()=>{cancelAnimationFrame(job);job=requestAnimationFrame(read)});
 range.addEventListener('change',()=>{cancelAnimationFrame(job);read()});
 bar.syncReview=()=>{
  const index=review.index(),n=review.end(),latest=review.live();
  const time=clock(review.marks()[index],latest.base);
  caption.textContent=time;range.max=String(n);range.value=String(index);
  range.setAttribute('aria-valuetext','Earlier report  •  '+time);
  range.style.setProperty('--elapsed26',100*index/Math.max(1,n)+'%');
  jump.lastChild.textContent=clock(latest.t,latest.base);
  back.disabled=index===0;
 };
 bar.syncReview();return bar;
}
module.exports={archiveFeed,packLocals,reviewControl,transport};
