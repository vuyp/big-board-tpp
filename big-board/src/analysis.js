'use strict';
const {div,span,fmt,pct,flexText,ticketColor,clip}=require('./ui');
const {clock,displayPct,sum}=require('./results');
const title=t=>div('sub-title',t);
const info=s=>div('analysis-info',s);
const delta=x=>x===0?'0':(x<0?'−':'+')+fmt(Math.abs(x));
const methodNames=['Early in person','Mail','Election Day','Late count'];
function needed(r){
 // The minimum whole-number vote that gives the trailer a one-vote
 // lead or better when only two candidates share the remaining vote.
 if(r.done||!r.lead||r.win||r.cs.length!==2||r.other||r.advancing?.length||r.rankedRound||r.withdrawn)return null;
 const left=Math.round(r.expected-r.total);
 if(left<=0||r.gap>=left)return null;
 const n=Math.floor((left+r.gap)/2)+1;
 const percent=Math.ceil(n*1000/left)/10;
 return {n,left,percent,person:r.sorted[1]};
}
function addEstimates(body,v){
 const r=v.shown;
 if(!v.state||r.done||r.status==='open')return;
 const m=!v.county&&v.frame.settings.estimate?.(r);
 if(m){
  const pc=m.chance*100;
  const odds=pc>99?'>99%':pc>50&&pc<50.5?'>50%':pc>=89.5&&pc<90?'<90%':Math.round(pc)+'%';
  const win=m.favoured.last+' over '+m.other.last;
  body.append(title('Decision Desk estimate'),div('hurdle desk-odds26',
   div('hurdle-top',flexText(win,'hurdle-last'),span('hurdle-share',odds)),
   info('Win probability • Est. margin '+(m.points<.05?'<0.1':m.points.toFixed(1))+' pts')));
 }
 const range=r.range;
 if(range&&range[1]>range[0]+1)body.append(info('Est. remaining • '+fmt(range[0])+'–'+fmt(range[1])));
 const q=needed(r);
 if(!q)return;
 const side=ticketColor(q.person,v.party);
 const track=div('hurdle-track',div('hurdle-progress'),div('hurdle-half'));
 const box=div('hurdle',div('hurdle-top',flexText(q.person.last+' needs','hurdle-last'),span('hurdle-share',q.percent.toFixed(1)+'%')),track,
   info('At least '+fmt(q.n)+' of the estimated '+fmt(q.left)+' votes left to take the lead here.'));
 box.style.setProperty('--side',side);
 box.style.setProperty('--cut',q.percent+'%');
 body.append(box);
}
function addMethods(body,v){
 const f=v.frame,r=v.shown;
 if(!v.state||!v.race?.hasCounties||f.mode!=='desk')return;
 const g=require('./house-card').methods(v);
 if(!g?.shares?.length||!g?.counted?.length||!g.shares.some(n=>n>.001))return;
 const rows=div('ballot-kinds');
 g.shares.forEach((s,k)=>{
  if(s<.002||!Number.isFinite(g.counted[k]))return;
  const n=clip(g.counted[k],0,1),line=div('method-progress');
  line.style.width=n*100+'%';
  rows.append(div('method-line',div('method-label',span('',methodNames[k]),span('method-share',pct(s,1)+'% of ballots'),span('method-in',displayPct(n,n>=.9999)+'% in')),div('track',line)));
 });
 if(rows.childElementCount){
  body.append(title(v.race.houseLocal?v.county?'Estimated local ballots':'Estimated district ballots':v.county?'Ballots in this county':'Ballots statewide'),rows);
  if(v.county&&!r.done&&r.next!=null&&r.next>f.t&&r.next<=f.max)body.append(info('Next scheduled update around '+clock(r.next,f.base)+'.'));
  if(!v.county&&g.counties)body.append(info(fmt(g.countiesStarted)+' of '+fmt(g.counties)+' counties reporting. '+fmt(g.countiesDone)+' have finished counting.'));
 }
}
function addLatest(body,v){
 const f=v.frame,r=v.shown;
 if(!v.state||!r?.total||r.done||!f.settings.lookback||!v.race||r.advancing?.length)return;
 const change=div('latest-strip');
 let periods=0;
 const old=new Map();
 const periodsToRead=f.settings.asReported!=null?[5,60]:f.settings.replay?[...new Set([f.settings.marks.at(-2),f.settings.marks.findLast(q=>q<=f.t-100+1e-6)].filter(t=>Number.isFinite(t)).map(t=>(f.t-t)*.6))]:[15,60];
 for(const mins of periodsToRead){
  const before=f.settings.lookback(v.race,v.county?r:null,mins);
  if(!before||!sum(before))continue;
  const net=r.total-sum(before);
  if(net===0&&!r.cs.some(c=>c.v!==before[c.i]))continue;
  periods++;old.set(mins,{before,net});
 }
 if(!periods)return;
 const head=div('latest-row heading',span('','Candidate'));
 for(const mins of old.keys())head.append(span('',f.settings.replay?mins>1440?f.settings.nightDate(f.t-mins/.6):f.settings.nightClock(f.t-mins/.6).replace(' ET',''):mins+' min'));
 change.append(head);
 for(const c of r.sorted.slice(0,5)){
  const badge=span('latest-side');badge.style.background=ticketColor(c,v.party);
  const strip=div('latest-row',div('latest-name',badge,flexText(c.last,'latest-label')));
  for(const {before} of old.values())strip.append(span('',delta(c.v-before[c.i])));
  change.append(strip);
 }
 const total=div('latest-row sum',span('','Net votes'));
 for(const {net} of old.values())total.append(span('',delta(net)));
 change.append(total);
 body.append(title(f.settings.replay?'Net votes since each report':'New returns'),change);
}
module.exports={needed,addEstimates,addLatest,addMethods};
