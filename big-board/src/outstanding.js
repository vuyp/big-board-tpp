'use strict';
const {sum,limit,displayPct}=require('./results');
const {div,span,button,flexText,icon,fmt,clip}=require('./ui');

/*
 * Source for the bubble layer, column and outstanding list. The calibrated
 * outstanding vote for the contest is divided by local shares of the public
 * uncounted vote. A finished area must stay at zero. Use cumulative rounding
 * so the displayed integers reconcile exactly. Neither estimates nor other
 * races are ever used to allocate a single candidate vote.
 */
const leftIn=r=>!r||r.done?0:Math.max(0,Math.round(r.expected-r.total));
const shareLabel=x=>x>0&&x<.01?'<1%':x<1&&x>.99?'>99%':Math.round(x*100)+'%';
// Replay model. Use only the selected public count and earlier elections.
// Restrict allocation to a matching set of units. An unreported place
// receives weight only where a comparable 2024 turnout is available.
function implied(row){
 if(!row||row.done||row.multi||row.unopposed||row.interrupted||row.unknownPct||row.regionalGap||row.advancing?.length||
    !(row.counted>=.03&&row.counted<1)||row.total<50)return null;
 const out=Math.round(row.total*(1/row.counted-1));
 return out>0?out:null;
}
function replayWeights(v){
 const r=v.race,rows=[...v.locals.values()];
 if(!v.frame.settings?.replay||v.frame.settings.runoff||!v.state||v.districtView||rows.length<2||!r||r.ref==='CORP-AZ')return null;
 const left=implied(r);
 if(!left||sum(rows,q=>q.total)!==r.total)return null;
 let historical,scale=0;
 if(rows.some(x=>!x.done&&!implied(x))){
  if(r.district!=null&&v.stateRaces?.length!==1||rows.some(x=>x.part||x.unmapped||x.combined))return null;
  historical=rows.map(x=>v.frame.history(r,x.id,v.frame.year)?.find(e=>e.year===2024&&e.type==='president')?.total||0);
  if(!sum(historical))return null;
  scale=(r.total+left)/sum(historical);
  if(scale<.33||scale>1.75)return null;
 }
 const weights=[];
 let direct=0,prior=0;
 for(const [i,q] of rows.entries()){
  if(q.done){weights.push(0);continue}
  const votes=implied(q);
  if(votes!=null){weights.push(votes);direct+=votes;continue}
  if(!historical?.[i])return null;
  const residual=Math.max(0,historical[i]*scale-q.total);
  if(!residual&&q.total)return null;
  prior+=residual;
  weights.push(residual);
 }
 const mass=direct+prior;
 if(!mass||mass<left*.35||mass>left*2.8)return null;
 return {left,weights,prior:prior>0};
}
function onAir(value,estimate){
 if(!estimate||value<1000)return fmt(value);
 const step=value<10000?100:1000;
 return fmt(step*Math.round(value/step));
}
function units(v){
 if(!v.state)return {kind:'state',all:[...v.groups].map(([id,group])=>({
  id,total:sum(group,r=>r.total),out:sum(group,leftIn),done:group.every(r=>r.done)
 }))};
 if(v.districtView)return {kind:'district',all:v.stateRaces.map(r=>({id:String(r.district),total:r.total,out:leftIn(r),done:r.done}))};
 if(!v.race||!v.locals.size)return null;
 const f=v.frame,r=v.race,rows=[...v.locals.values()];
 const model=f.settings.replay?replayWeights(v):null;
 const projected=!!model&&!v.replayTotals;
 const stateOut=projected?model.left:leftIn(r);
 let weights=projected?model.weights:[];
 if(stateOut&&!projected){
  // DD's public row.outVotes is the starting weight. For a plain game
  // use county progress and the last available turnout as fallbacks.
  weights=rows.map(x=>{
   if(x.done)return 0;
   if(x.outstanding!=null)return x.outstanding;
   if(x.total&&x.counted>0)return Math.max(0,x.total*(1/limit(x.counted)-1));
   const old=f.history(r,x.id,f.year)?.[0];
   return old?.total||0;
  });
 }
 const mass=sum(weights);
 let raw=0,last=0;
 const all=rows.map((x,i)=>{
  raw+=weights[i]||0;
  const rounded=mass?Math.round(stateOut*(raw/mass)):0;
  const out=rounded-last;last=rounded;
  return {id:x.id,total:x.total,out,done:x.done,x};
 });
 return {kind:'county',all,unallocated:stateOut-last,projected,canEstimate:!!model,usesPrior:model?.prior};
}
function amounts(v){
 const u=units(v);
 if(!u)return null;
 const total=sum(u.all,x=>x.total);
 const left=sum(u.all,x=>x.out)+(u.unallocated||0);
 const complete=v.frame.mode==='archive'||v.frame.settings.replay&&!u.projected||!!(v.selection&&u.unallocated>0)||u.all.every(x=>x.done)||!!(total&&!left);
 const data=new Map();let peak=0;
 for(const x of u.all){
  const value=complete?x.total:x.out,expected=x.total+x.out;
  const percent=limit(value/(complete?total:left));
  const row={...x,value,expected,percent};
  data.set(x.id,row);peak=Math.max(peak,value);
 }
 let selected=v.picked!=null?data.get(v.picked):null;
 if(v.selection?.rows.length&&u.kind==='county'){
  // Add the very same integer allocations used for each circle on this
  // map. Never model a second, incompatible turnout for a selection.
  const rows=v.selection.rows.map(r=>data.get(r.id));
  const reported=sum(rows,q=>q.total),out=sum(rows,q=>q.out);
  const value=complete?reported:out,base=complete?total:left;
  selected={id:'selected',group:true,total:reported,out,value,expected:reported+out,done:rows.every(q=>q.done),percent:base?limit(value/base):0};
 }
 const localOnly=!!((v.frame.settings.replay||v.selection&&complete)&&u.kind==='county'&&v.race&&v.race.total!==total);
 return {...u,data,complete,total,left,peak,selected,localOnly};
}
function readColumn(v,a){
 const {volume:z}=v;
 const q=z?.selected;if(!q||z.kind==='state')return null;
 const shut=button('quantity-x26','Remove vote layer • E',a.remaining,icon('close',23,2.7));
 const ref=z.observed,next=ref&&require('./readings').neighbor(ref);
 const active=div('count-high26');active.style.height=(ref?ref.progress||0:q.expected?limit(q.total/q.expected)*100:0)+'%';
 const bar=button('countwell26',ref?'Compare estimates • S':'Show or hide the remaining vote on the map',ref?()=>a.panel('stats'):a.columnOnly,active);
 const captured=div('count-foot26',flexText(fmt(q.total),'count-fig26 center'),div('count-cap26',span('yellow-dot26'),flexText('Reported','center')));
 const entry=(primary,secondary,value)=>div('count-part26',flexText(primary,'count-cat26 center'),flexText(value,'count-fig26 center'),flexText(secondary,'count-sub26 center'));
 const box=div('quantity26',shut);
 const total=ref?ref.expected:z.complete?z.total:q.expected;
 const top=entry(ref?'Expected vote':z.localOnly?'Local reports':z.complete?v.type==='usHouse'&&!v.districtView?'District':'Statewide':'Expected vote',!ref&&z.complete?'Reported':'Estimated',fmt(total));
 const left=ref?ref.remaining:z.complete?z.total?shareLabel(q.percent):'—':z.projected?onAir(q.out,true):fmt(q.out);
 const bottom=entry(!ref&&z.complete?'Share':'Remaining',ref?'Estimated':z.localOnly?'Of local total':z.complete?'Of vote':'Estimated',left);
 top.classList.add('count-top26');bottom.classList.add('count-bottom26');
 if(z.complete&&!ref)active.style.height=100*q.percent+'%';
 box.append(top,bar,bottom,captured);
 if(ref){
  const info=button('column-tag26','NBC estimate at '+ref.position+' • Compare sources',()=>a.panel('stats'),span('','NBC  •  '+ref.position));
  const go=button('column-step26','Next on camera • '+next.title+' • N',()=>a.studioStop(next.key),flexText('Next','center'),icon('right',21,2.8));
  box.append(info,go);
 }else{
  const info=button('column-tag26','Show or hide vote bubbles',a.columnOnly,span('',z.columnOnly?'Show map dots':'Meter only'));
  box.append(info);
 }
 return box;
}
function voteLayer(v,a){
 const z=v.volume;
 const layer=div('quantities26');
 if(!z)return layer;
 const q=z.selected;
 const title=q?(z.localOnly?'Share of local vote':z.complete?'Share of vote':'Share of remaining')+': '+(z.complete&&!z.total?'—':shareLabel(q.percent)):z.localOnly?'Local votes reported':z.complete?'Votes reported':'Estimated remaining vote';
 const bar=div('volume-head26');
 const label=z.observed?z.observed.share?'Share of remaining: '+z.observed.share:'Estimated remaining vote':z.projected&&!q?'Est. remaining   •   '+onAir(z.left,true):title;
 const close=button('exit-volume26','Remove vote layer • E',a.remaining,flexText(label,'volume-title26 center'));
 bar.append(close);
 if(z.canEstimate&&!z.observed){
  const message=z.projected?'Return to actual reported votes':'Calculate an estimate from reported vote and the reporting percentages';
  const toggle=button('replay-amount26',message,a.switchTotals,flexText(z.projected?'Reported':'Est. left','center'),icon('right',20,3));
  bar.append(toggle);
 }
 const column=readColumn(v,a);
 if(column){
  layer.classList.add('with-count26');
  if(a.settings.fitHistory)layer.classList.add('room26');
  layer.append(column);
 }
 if(!z.columnOnly)layer.append(bar);return layer;
}
module.exports={leftIn,amounts,shareLabel,voteLayer,replayWeights,implied,onAir};
