'use strict';
const {president,code,sum}=require('./results');
const {div,span,button,flexText,colors,star,clip,icon}=require('./ui');
const {names}=require('./names');
// What-if assignments are separate from both the simulation and its call flags.
// Untouched places follow the live count. Manual changes survive subsequent ticks.
function roadTo(actions,wide=false){
 const book=actions.book||{};
 let brush=null,base=wide?'battle':'live',assignments=new Map(),past=new Map(),undo=[],last=null,showEV=false;
 function remember(){undo.push({brush,base,assignments:new Map(assignments),last});if(undo.length>150)undo.shift()}
 function restore(){const x=undo.pop();if(x){({brush,base,assignments,last}=x);actions.render()}}
 function model(frame){
  const races=frame.groups.get('president').filter(r=>!r.party);
  const results=president(races);
  const parties=results.cs.slice().sort((a,b)=>(a.party==='D'?0:a.party==='R'?1:2)-(b.party==='D'?0:b.party==='R'?1:2)||b.states-a.states).slice(0,2);
  if(parties.length!==2)return null;
  const one=parties[0],two=parties[1];
  const color=parties.map(c=>colors[c.party]);
  const totals=[0,0],values=new Map(),other=new Map();
  const equal=(a,b)=>code(a)===code(b);
  const battle=new Set();
  for(const r of races){
   let a=[0,0],extras=0;
   if(assignments.has(r.state))a=assignments.get(r.state).slice();
   else if(base==='battle'){
    if(!past.has(r.state))past.set(r.state,frame.history(r,null,frame.year).find(e=>e.type==='president')||null);
    const prev=past.get(r.state);
    const close=r.battleground??(prev?prev.margin<.06:!r.win);
    if(close)battle.add(r.state);
    else{
     const result=frame.mode==='archive'||!prev?r:prev;
     const k=parties.findIndex(p=>p.party===result.win?.party);
     if(k!==-1){
      const shares=parties.map(p=>sum(result.cs,c=>c.party===p.party?c.ev:0));
      if(sum(shares)===r.weight)a=shares;else a[k]=r.weight;
     }
    }
   }
   else if(base==='live'&&r.win){
    a=parties.map(p=>sum(r.cs,c=>equal(c,p)?c.ev:0));
    extras=Math.max(0,r.weight-a[0]-a[1]);
   }else if(base==='leads'){
    const k=parties.findIndex(p=>r.lead&&equal(p,r.lead));if(k>=0)a[k]=r.weight;
   }else if(base==='previous'){
    if(!past.has(r.state))past.set(r.state,frame.history(r,null,frame.year).find(e=>e.type==='president')||null);
    const previous=past.get(r.state);
    if(previous?.win){
     const k=parties.findIndex(p=>p.party===previous.win.party);
     if(k>=0){
      if(previous.weight===r.weight&&previous.weight>0)a=parties.map(p=>sum(previous.cs,c=>c.party===p.party?c.ev:0));
      else a[k]=r.weight;
     }
    }
   }
   totals[0]+=a[0];totals[1]+=a[1];values.set(r.state,a);other.set(r.state,extras);
  }
  const count=results.weight,t=results.threshold;
  const third=sum([...other.values()]);
  const remaining=count-totals[0]-totals[1]-third;
  function tone(state){
   const r=values.get(state);
   if(!r||!sum(r))return other.get(state)?colors.I:wide?'#333c51':'#424c61';
   const live=wide||(base==='live'||base==='battle')&&!assignments.has(state);
   const a=live?colors.D:'#8db1d1',b=live?colors.R:'#ca7676';
   const pair=[one.party==='D'?a:color[0],two.party==='R'?b:color[1]];
   return r[0]&&r[1]?pair:r[0]?pair[0]:pair[1];
  }
  function paint(s,which,amount){
   const r=races.find(r=>r.state===s);if(!r)return;
   remember();last=s;
   if(which==='reset'){assignments.delete(s)}
   else if(which==='split'){
    const first=Math.round(clip(amount,0,r.weight));assignments.set(s,[first,r.weight-first]);
   }else if(which==='clear')assignments.set(s,[0,0]);
   else{
    let index=which??brush;
    const current=values.get(s);
    if(index==null)index=current[0]===r.weight?1:current[1]===r.weight?-1:0;
    assignments.set(s,index===0?[r.weight,0]:index===1?[0,r.weight]:[0,0]);
   }
   actions.render();
  }
  function title(){
   const yy=String(frame.year);
   if(wide)return div('road-head battle-heading',button('road-logo','Show electoral totals • W',toggleWide,
     star(),div('stack-year',span('',yy.slice(0,2)),span('',yy.slice(2))),div('stripe-flag'),span('road-word','Road'),span('road-to','To'),span('road-word',String(t)),div('stripe-flag')));
    return div('road-head',
    button('road-logo','Back to results',actions.exit,star(),div('stripe-flag'),span('road-word','Road'),span('road-to','To'),span('road-word',String(t)),div('stripe-flag')),
    span('what-if','What if'));
  }
  function card(){
   if(wide)return div('wide-no-card');
   const lead=totals[0]>=t?0:totals[1]>=t?1:-1;
   const winner=lead>=0?parties[lead].last+' wins':remaining?remaining+' remaining':totals[0]===totals[1]?'Tie':'No majority';
   const halves=parties.map((c,i)=>{
    const box=button('road-person '+c.party+(frame.settings?.reference?' reference':'')+(brush===i?' brush-on':''),'Paint states for '+c.name,()=>{brush=brush===i?null:i;actions.render()},actions.face(c),flexText(c.last,'road-name'));
    box.style.setProperty('--party',color[i]);return box;
   });
   const panels=totals.map((num,i)=>{
    const live=races.reduce((tt,r)=>tt+(base==='live'&&!assignments.has(r.state)?values.get(r.state)[i]:0),0);
    const m=Math.max(t*1.46,...totals.map(n=>n*1.33));
    const bar=div('road-col '+parties[i].party,flexText(String(num),'road-number'),div('road-fill',div('road-called')),div('goal-line'));
    bar.style.setProperty('--party',color[i]);
    bar.style.setProperty('--fill',100*(num/m)+'%');
    bar.style.setProperty('--live',100*(live/(num||1))+'%');
    bar.style.setProperty('--line',100*(t/m)+'%');return bar;
   });
   return div('road-card',div('road-people',halves),flexText(winner,'road-win'),div('road-cols',panels));
  }
  function setBase(s){remember();base=s;assignments.clear();last=null;actions.render()}
  function toggleEV(){showEV=!showEV;actions.render()}
  function toggleWide(){wide=!wide;actions.render()}
  function record(){book.result={year:frame.year,values:new Map([...values].map(([s,q])=>[s,[...q]]))};actions.render();actions.alert('Map saved for this session')}
  function recall(){if(!book.result||book.result.year!==frame.year)return;remember();assignments=new Map(book.result.values);base='blank';last=null;actions.render()}
  return {paint,tone,title,card,values,wide,toggleWide,battle,record,recall,canRecall:book.result?.year===frame.year,remaining,third,totals,parties,last,base,setBase,brush,showEV,toggleEV,reset:()=>setBase('live'),restore,canUndo:!!undo.length,changed:assignments.size,selectBrush:i=>{brush=i;actions.render()},races};
 }
 return {model};
}
module.exports={roadTo};
