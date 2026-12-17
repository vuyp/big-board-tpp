'use strict';
/* Historical queries use the displayed count at each reporting instant.
 * Keep estimates for House portions labelled throughout the ledger. */
const {sum,clock,displayPct,limit}=require('./results');
const {sideHeading,shortOffice,asMargin}=require('./raceview');
const {names,shortCounty}=require('./names');
const {tone,printRace}=require('./look');
const {div,span,button,fmt,flexText,clip,add,icon}=require('./ui');

function canInspect(v){
 return !!(v.race&&!v.race.november&&!v.overview&&!v.road&&!v.race.rankedRound&&v.frame.settings.trace&&
   (v.county||v.frame.settings.replay||v.frame.settings.countAt?.(v.race,v.frame.t)));
}
function ledgerRows(r,points){
 const rows=[];
 let before=r.cs.map(()=>0);
 for(const x of points){
  if(!Array.isArray(x.values)||x.values.length!==before.length)continue;
  const diffs=x.values.map((v,i)=>v-before[i]);before=x.values;
  if(!diffs.some(Boolean))continue;
  const releases=r.cs.map(c=>({i:c.i,name:c.name,last:c.last,party:c.party,rawParty:c.rawParty,
    v:diffs[c.i],total:x.values[c.i],tint:c.tint})).sort((a,b)=>b.v-a.v||a.i-b.i);
  const n=sum(diffs);
  const corrected=diffs.some(n=>n<0);
  const [top,other]=releases;
  const following=!!(other&&top.v>other.v&&!corrected&&n>0);
  rows.push({time:x.t,j:x.j,n,corrected,by:x.by,releases,lead:following?top:null,
    gap:following?100*(top.v-other.v)/n:0,total:sum(x.values)});
 }
 return rows;
}
function breakdown(v){
 if(!canInspect(v))return null;
 const r=v.race,area=v.county?v.locals.get(v.county):null;
 if(v.county&&!area)return null;
 const points=v.frame.settings.trace(r,area);
 if(!points)return null;
 const q=area||r;
 const entries=ledgerRows(r,points);
 // A feed may have changed ballots. In that case it is safer to withhold
 // the series until all candidate counts reconcile with the displayed result.
 const end=points.at(-1);
 if(q.cs.some(c=>c.v!==(end?.values?.[c.i]||0)))return null;
 return {q,entries:entries.reverse(),r};
}
const amount=z=>(z<0?'−':z>0?'+':'')+fmt(Math.abs(z));
function batchBoard(v,a,change,panel=false){
 const detail=breakdown(v);
 if(!detail)return null;
 const {r,q,entries}=detail;
 const f=v.frame;
 const zone=q!==r?shortCounty(q.name).replace(/ Co$/i,''):r.district?'District '+r.district:'Statewide';
 const leader=q.lead;
 const who=leader?leader.name.slice(0,leader.name.lastIndexOf(leader.last)).trim():'';
 const head=sideHeading(v,shortOffice(r.type)+'  '+(r.type==='usHouse'?printRace(r):r.state),zone,change);
 if(panel){head.title='Close vote history';head.setAttribute('aria-label',head.title)}
 const side=button('wave-lead26','Inspect '+(q.name||names[r.state])+' totals',()=>a.panel('stats'),
  div('wave-name26',flexText(leader?who:'Latest count','wave-first26'),
   flexText(leader?leader.last:q.total?'Tie':'Pending','wave-last26')),
  flexText(q.total?(q.cs.length===1?'Solo':asMargin({...q,party:r.party})||'—'):'—','wave-now26 center'));
 side.style.setProperty('--party',leader?tone(leader,r.party):'#667186');
 const line=div('wave-line26');
 if(!q.unknownPct)line.append(Object.assign(div('wave-in26'),{style:'width:'+(limit(q.counted)*100)+'%'}));
 line.title=q.unknownPct?'Percentage unavailable':displayPct(q.counted,q.done)+'% in';
 const rows=div('scroll26 wave-list26');rows.dataset.stack='releases';
 const title=[f.mode,f.year,f.week,r.id,q.id].join('|');
 rows.dataset.scope=title;
 let prev=null;
 const sel=a.session.release;
 const limitKey=title+'|limit';
 const amountVisible=a.session.releasePage?.key===limitKey?a.session.releasePage.size:24;

 const clockLabel=t=>f.settings.replay?f.settings.nightClock(t):clock(t,f.base);
 const dateLabel=t=>f.settings.replay||f.settings.simulator?f.settings.nightDate(t):'';
 function hourLabel(t){
  const n=Math.floor((t+f.base+1e-6)/100)*100-f.base;
  return clock(n,f.base).replace(' ET','');
 }
 const reload=()=>panel?a.repaintPanel():a.render();
 let show=Math.max(amountVisible,1+entries.findIndex(item=>title+'/'+item.time===sel));
 for(const item of entries.slice(0,show)){
  const now=item.time;
  const end=clockLabel(now);
  const mKey=title+'/'+now;
  const hour=hourLabel(now),day=dateLabel(now);
  const group=day+' '+hour;
  if(prev!==group){
   const stamp=day&&(!prev||!prev.startsWith(day+' '))?day+'    '+hour:hour;
   rows.append(div('wave-hour26',stamp));
   prev=group;
  }
  const point=item.lead;
  const badge=item.corrected?'Revision':point?(r.party?point.last.slice(0,3):point.rawParty||point.party)+'+'+item.gap.toFixed(1):r.cs.length===1?'Solo':'Even';
  const delta=amount(item.n);
  const time=(item.by?'By ':'')+end.replace(' ET','').replace(' ','');
  const info=(day?day+' • ':'')+time+' ET • '+delta+' votes • '+badge;
  const open=mKey===sel;
  const line=button('wave-row26'+(open?' open26':''),info+' • '+(open?'Hide':'See')+' breakdown',()=>{
   a.session.release=open?null:mKey;reload();
  },flexText(time,'wave-time26'),flexText(delta,'wave-n26'),flexText(badge,'wave-margin26'));
  line.dataset.report=String(now);
  line.style.setProperty('--party',point?tone(point,r.party):item.corrected?'#ffce3b':'#d8e0ec');
  line.setAttribute('aria-expanded',String(open));rows.append(line);
  if(open){
   const body=div('wave-split26');
   for(const choice of item.releases){
    const name=flexText(choice.last,'wave-label26');
    name.style.setProperty('--tag',tone(choice,r.party));
    body.append(div('wave-item26',name,flexText(amount(choice.v),'wave-change26'),flexText(fmt(choice.total),'wave-cum26')));
   }
   body.append(div('wave-item26 wave-sum26',flexText('Total','wave-label26'),flexText(delta,'wave-change26'),flexText(fmt(item.total),'wave-cum26')));
   if(f.settings.simulator?.timed){
    const stamp=f.settings.dateTime(item.time);
    const moment=f.settings.marks.indexOf(item.time);
    if(moment>=0)body.append(button('wave-goto26','Go to '+stamp,()=>{
     a.session.release=null;a.replay.jump(moment);
    },flexText('View '+stamp),icon('right',20)));
   }
   if(f.settings.replay&&Number.isInteger(item.j)){
    const when=f.settings.asReported!=null?require('./night26').timeOfDay(item.j):f.settings.dateTime(f.settings.marks[item.j]);
    body.append(button('wave-goto26','View the full '+when+' report',()=>{
     a.session.release=null;a.replay.jump(item.j);
    },flexText('View '+when),icon('right',20)));
   }
   rows.append(body);
  }
 }
 if(entries.length>show){
  const n=Math.min(32,entries.length-show);
  rows.append(button('wave-next26','Load '+n+' more reports',()=>{
   a.session.releasePage={key:limitKey,size:show+n};reload();
  },flexText('Earlier reports   •   '+(entries.length-show)+' more'),icon('down',22)));
 }
 if(!entries.length)rows.append(div('batch-empty26','Awaiting returns'));
 const board=div('pack26 wave26',head,side,line,rows);
 const source=q.estimated?'Estimated local vote':f.settings.replay?'Between public reports':'Reported batches';
 const caption=button('wave-note26','Open race statistics',()=>a.panel('stats'),flexText(source),flexText(fmt(q.total)+' votes','wave-total26'));
 board.append(caption);
 return board;
}
module.exports={ledgerRows,breakdown,canInspect,batchBoard};
