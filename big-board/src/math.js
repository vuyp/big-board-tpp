'use strict';
/*
 * A calculator for additional valid votes. It only reads counts already
 * visible on the board. State holds assumptions, never race objects or a
 * reference to the simulation. All the arithmetic uses whole votes.
 */
const {amounts,leftIn,implied}=require('./outstanding');
const {shortCounty,names}=require('./names');
const {sideHeading,shortOffice}=require('./raceview');
const {tone}=require('./look');
const {div,button,span,icon,el,fmt,flexText,fitAll,ticketColor,clip}=require('./ui');
const limit=999999999;
const whole=n=>Number.isFinite(n)?clip(Math.round(n),0,limit):0;
function need(delta,n){
 // A + x > B + (n - x), so 2x > n - (A - B).
 return Math.max(0,Math.floor((n-delta)/2)+1);
}
function split(delta,n,a){
 const left=whole(n),take=clip(whole(a),0,left),other=left-take;
 return {margin:delta+take-other,added:[take,other],need:[need(delta,left),need(-delta,left)]};
}
function eligible(v){
 const r=v?.race;
 return !!(v?.state&&!v.road&&!v.overview&&r&&!r.multi&&!r.unopposed&&!r.rankedRound&&
   !r.advancing?.length&&r.sorted?.length>=2&&(!v.county||v.locals.has(v.county)));
}
function basis(v){
 const r=v.race,place=v.county?v.locals.get(v.county):r;
 if(v.reading?.remaining&&v.county){
  const val=v.reading.remaining;
  return val.startsWith('<')?{left:0,label:'Below 500 on camera'}:
   {left:Number(val.replaceAll(',','')),label:'NBC estimate'};
 }
 if(v.frame.mode==='archive'||r.november)return {left:0,label:'Enter an extra batch'};
 if(!v.county){
  const votes=v.frame.settings.replay?implied(r):leftIn(r);
  return {left:whole(votes),label:votes>0?'Estimated left':'Enter a batch'};
 }
 if(!place.done){
  const m=amounts({...v,replayTotals:false});
  const votes=m?.complete?0:m?.data.get(place.id)?.out;
  if(votes>0)return {left:whole(votes),label:'Est. left here'};
 }
 return {left:0,label:place.done?'Count complete here':'Enter a batch'};
}
function subject(r){
 if(r.district!=null)return r.type==='usHouse'?require('./house-card').seatName(r):r.state+' • District '+r.district;
 return names[r.state]||r.state;
}
function scenario(v,book){
 if(!eligible(v))return null;
 const f=v.frame,r=v.race,key=v.county||'',area=key?v.locals.get(key):r;
 // Keep a stable two-person order through lead changes, including in
 // primaries. A change to the actual pair invalidates the assumptions.
 const pair=r.sorted.slice(0,2).sort((a,b)=>a.i-b.i);
 if(pair[1].party==='D'&&pair[0].party!=='D'||pair[0].party==='R'&&pair[1].party!=='R')pair.reverse();
 const ids=pair.map(c=>c.i);
 const scope=JSON.stringify([f.mode,f.year,f.week,!!f.settings.runoff,r.id,!!v.towns,...pair.map(c=>[c.i,c.name,c.rawParty])]);
 if(book.batchMath?.scope!==scope||book.batchMath.when>f.t){
  book.batchMath={scope,held:new Map(),drafts:new Map()};
 }
 const s=book.batchMath;
 s.when=f.t;
 const data=key?v.locals.get(key):r;
 const assumption=basis(v);
 const initial=()=>({share:.5,target:null});
 const saved=s.held.get(key);
 if(!s.drafts.has(key))s.drafts.set(key,saved?{...saved}:initial());
 const draft=s.drafts.get(key);
 const other=sumOthers();
 function sumOthers(){
  const totals=[0,0],areas=[];
  for(const [id,setting]of s.held){
   if(id===key)continue;
   const local=v.locals.get(id);if(!local)continue;
   const n=whole(setting.target-local.total),a=Math.round(n*setting.share);
   totals[0]+=a;totals[1]+=n-a;
   areas.push({id,name:shortCounty(local.name),left:n,share:setting.share});
  }
  return {totals,n:totals[0]+totals[1],areas};
 }
 // A whole-race batch and a set of local estimates cannot overlap.
 // Unselecting the map with several places held shows their sum alone.
 const summary=!!(!key&&s.held.size);
 const active=()=>summary?0:draft.target==null?assumption.left:whole(draft.target-data.total);
 const baseline=pair[0].v-pair[1].v+other.totals[0]-other.totals[1];
 function read(){
  const n=active(),share=clip(draft.share,0,1);
  const x=split(baseline,n,Math.round(n*share));
  const totals=pair.map((c,i)=>c.v+other.totals[i]+x.added[i]);
  return {...x,totals,n,share,all:n+other.n,label:draft.target==null?assumption.label:'Test batch'};
 }
 function setShare(share){if(Number.isFinite(share))draft.share=clip(share,0,1)}
 function setCount(n){if(!summary)draft.target=n==null?null:data.total+whole(n)}
 function current(){
  const votes=ids.map(i=>area.cs.find(c=>c.i===i)?.v||0),n=votes[0]+votes[1];
  if(n)setShare(votes[0]/n);
  return !!n;
 }
 function exact(i){
  const n=active(),minimum=need(i?-baseline:baseline,n);
  if(n<=0||minimum>n)return false;
  setShare((i?n-minimum:minimum)/n);return true;
 }
 function hold(){
  if(!key||active()===0)return false;
  // A held county is a target turnout. As real ballots arrive its
  // remaining contribution shrinks, so they cannot be counted twice.
  const fixed={...draft,target:data.total+active()};
  s.held.set(key,fixed);Object.assign(draft,fixed);return true;
 }
 const drop=id=>{s.held.delete(id);s.drafts.delete(id)};
 const reset=()=>{delete book.batchMath};
 const fresh=()=>{s.held.delete(key);s.drafts.delete(key)};
 const allHeld=[...s.held].map(([id,value])=>{
  const row=v.locals.get(id);
  return row?{id,name:shortCounty(row.name),left:whole(value.target-row.total),share:value.share}:null;
 }).filter(Boolean);
 return {scope,key,pair,area,other,summary,read,setShare,setCount,exact,current,hold,drop,fresh,reset,
  assumption,allHeld,baseline,held:!!saved,heading:subject(r),name:key?shortCounty(area.name):subject(r)};
}

const setText=(field,value)=>{field.firstElementChild.textContent=value};
const ratio=n=>(n*100).toFixed(1)+'%';
const margin=(n,a,b)=>n===0?'Tied':(n>0?a:b).last+' +'+fmt(Math.abs(n));
function mathBoard(v,a,change,panel=false){
 const book=a.session,m=scenario(v,book);
 if(!m)return null;
 const {key,pair,summary}=m;
 const [first,second]=pair;
 const refresh=()=>{
  if(!panel)a.render();else a.repaintPanel();
 };
 const visit=(id,toggle=false)=>{
  if(toggle||id!==v.county)a.selectCounty(id);
  if(panel)a.panel('math');else a.monitor('math');
 };
 const head=sideHeading(v,'Vote math',shortOffice(v.type)+' • '+m.heading,change);
 if(panel){head.title='Close vote math';head.setAttribute('aria-label',head.title)}
 const wrap=div('pack26 math26',head);
 const colors=pair.map(c=>tone(c,v.party));
 if(colors[0]===colors[1])colors[1]=ticketColor({...second,i:1,tint:1},v.party||second.party);
 wrap.style.setProperty('--ma',colors[0]);wrap.style.setProperty('--mb',colors[1]);
 const now=first.v-second.v;
 const live=div('math-live26',span('','Reported'),flexText(margin(now,first,second),'math-current26'));
 live.style.setProperty('--color',now>0?colors[0]:now<0?colors[1]:'#4b5361');
 const cards=pair.map((c,i)=>{
  const name=flexText(c.last,'math-name26 center'),add=flexText('','math-more26 center'),result=flexText('','math-result26 center');
  const candidate=div('math-person26',name,result,add);
  candidate.style.setProperty('--color',colors[i]);
  return {candidate,name,add,result};
 });
 const ahead=flexText('','math-ahead26 center');
 const forecast=div('math-projection26',span('math-what26','What if'),ahead);
 const sec=div('math-editor26');
 const location=flexText(summary?'Combined areas':m.name,'math-area26 center');
 const addTitle=flexText('','math-kind26');
 const value=flexText('','math-amount26');
 const amount=button('math-enter26','Enter additional ballots',()=>keyboard(),addTitle,value);
 const adjust=step=>{
  const n=m.read().n;
  const power=Math.max(0,Math.floor(Math.log10(n||10000))-1);
  m.setCount(Math.max(0,n+step*10**power));paint();
 };
 const pile=div('math-pile26',
   button('math-unit26','Reduce batch size',()=>adjust(-1),icon('minus',27,3)),
   amount,button('math-unit26','Increase batch size',()=>adjust(1),icon('plus',27,3)));
 const side=pair.map(c=>({name:flexText(c.last,'math-share-name26'),pct:flexText('','math-percent26')}));
 const shares=div('math-shares26',...side.map(x=>div('math-individual26',x.name,x.pct)));
 const control=el('input','math-slider26');
 control.type='range';control.min='0';control.step='1';control.max='1000';
 control.setAttribute('aria-label','Share of the additional votes for '+first.name);
 control.addEventListener('input',()=>{m.setShare(+control.value/1000);paint()});
 control.addEventListener('pointerdown',e=>e.stopPropagation());
 const request=flexText('','math-need26'),arrow=icon('right',27,3);
 let seek=0;
 const goal=button('math-goal26','Give the trailing candidate the minimum to move ahead',()=>{if(m.exact(seek))paint()},request,arrow);
 const cuts=div('math-cuts26',
  button('','Split these votes evenly',()=>{m.setShare(.5);paint()},'50–50'),
  button('','Use the current share between these two candidates here',()=>{if(m.current())paint();else a.alert('No votes here for these candidates yet')},'At this pace'),
  button('','Restore the initial estimate and an even split',()=>{m.fresh();refresh()},'Reset'));
 const line=div('math-totals26',...cards.map(q=>q.candidate));
 const controls=div('math-tools26');
 const scratch=()=>{m.reset();refresh()};
 const memo=button('math-keep26','Include this area when testing other places',()=>{if(m.hold())refresh();else a.alert('Enter a batch first')},flexText(m.held?'Update area':'Add area','center'));
 const revealList=()=>{book.mathPopup={scope:m.scope,key,view:'list'};refresh()};
 const basket=button('math-sum26','Review added areas',revealList,'Saved  '+m.allHeld.length);
 if(key)controls.append(memo);
 if(m.allHeld.length)controls.append(basket);
 if(!key&&!summary&&v.locals.size)controls.append(button('math-pick26','Find a local area',()=>a.panel('find','county'),'Choose area'));
 controls.append(button('math-clear26','Remove all hypothetical batches',scratch,'Clear all'));
 const tag=flexText('','math-summary26 center');
 const areaHeader=button('math-location26',key?'Show the whole race':'Choose another area',()=>{
  if(key)visit(key,true);else if(v.locals.size)a.panel('find','county');else a.panel('stats');
 },location,icon(key?'left':'right',19,3));
 sec.append(areaHeader);
 if(!summary)sec.append(pile,shares,control,goal,cuts);
 else{
  const group=div('math-summary-list26 scroll26');
  for(const item of m.allHeld)group.append(heldLine(item,false));
  sec.append(group);
 }
 wrap.append(live,line,forecast,sec,tag,controls);
 function heldLine(item,trash){
  return div('math-cartline26',button('math-recall26','Open '+item.name,()=>{delete book.mathPopup;visit(item.id)},
   flexText(item.name,'math-saved-name26'),flexText('+'+fmt(item.left),'math-saved-count26'),
   flexText(ratio(item.share),'math-saved-share26')),trash?button('math-remove26','Remove '+item.name,()=>{
    m.drop(item.id);
    if(m.allHeld.length===1)delete book.mathPopup;refresh();
   },icon('close',25,3)):null);
 }
 function paint(){
  const {totals,added,margin:gap,n,all,label,need,share}=m.read();
  for(const i of [0,1]){
   setText(cards[i].result,fmt(totals[i]));
   setText(cards[i].add,'+'+fmt(totals[i]-pair[i].v)+(totals[i]-pair[i].v===1?' vote':' votes'));
   setText(side[i].pct,ratio(n?added[i]/n:i?1-share:share));
  }
  setText(ahead,margin(gap,first,second));
  forecast.style.setProperty('--leader',gap>0?colors[0]:gap<0?colors[1]:'#35465f');
  setText(value,fmt(n));setText(addTitle,label);
  const places=m.other.areas.length+(summary||!n?0:1);
  setText(tag,'+'+fmt(all)+(all===1?' vote':' votes')+(m.other.areas.length?'   •   '+places+(places===1?' area':' areas'):''));
  seek=m.baseline>0?1:m.baseline<0?0:0;
  const count=need[seek],trailer=pair[seek];
  const shareNeeded=n>0?100*count/n:0;
  const phrase=n===0?'Enter a batch to test the margin':count>n?
    trailer.last+' needs at least '+fmt(Math.abs(m.baseline)+1)+' votes':
    trailer.last+' needs '+fmt(count)+'  •  '+(shareNeeded<.05?'<0.1':shareNeeded>99.95&&count<n?'>99.9':shareNeeded.toFixed(1))+'%';
  setText(request,phrase);
  goal.disabled=!n||count>n;
  goal.title=goal.disabled?phrase:phrase+' of this batch to move ahead. Tap to apply.';
  goal.setAttribute('aria-label',goal.title);
  arrow.style.visibility=goal.disabled?'hidden':'visible';
  memo.disabled=!n;
  control.value=String(Math.round(1000*share));
  control.style.setProperty('--share',share*100+'%');
  control.setAttribute('aria-valuetext',first.last+' '+fmt(added[0])+', '+second.last+' '+fmt(added[1]));
  if(wrap.isConnected)fitAll(wrap);
 }
 function keyboard(){
  book.mathPopup={scope:m.scope,key,view:'amount',digits:'',fallback:m.read().n};refresh();
 }
 function makePad(q){
  const exit=()=>{delete book.mathPopup;refresh()};
  const title=q.view==='amount'?'Additional votes':'Added areas';
  const pad=div('math-pad26',button('math-pad-head26','Back to vote math',exit,flexText(title),icon('close',32,2.4)));
  if(q.view==='amount'){
   const amount=flexText(fmt(q.fallback),'math-output26 center');
   const show=()=>{setText(amount,q.digits===''?fmt(q.fallback):fmt(+q.digits));fitAll(pad)};
   const digit=n=>{if(q.digits.length<9)q.digits=(q.digits+n).replace(/^0+(?=\d)/,'');show()};
   const undo=()=>{q.digits=q.digits.slice(0,-1);show()};
   const clear=()=>{q.digits='0';show()};
   const apply=()=>{if(q.digits!=='')m.setCount(+q.digits);exit()};
   const buttons=div('math-digits26');
   for(let i=1;i<10;i++)buttons.append(button('','Enter '+i,()=>digit(i),i+''));
   buttons.append(button('','Clear entry',clear,'C'),button('','Enter 0',()=>digit(0),'0'),button('','Backspace',undo,'⌫'));
   pad.append(flexText(m.name,'math-place26 center'),amount,buttons,button('math-apply26','Apply this hypothetical batch',apply,'Apply'));
   pad.onDigit=k=>{
    if(/^\d$/.test(k))digit(k);else if(k==='backspace')undo();else if(k==='delete')clear();
    else if(k==='enter')apply();else if(k==='escape')exit();else return false;
    return true;
   };
  }else{
   const bag=div('math-bag26 scroll26');
   for(const item of m.allHeld)bag.append(heldLine(item,true));
   pad.append(flexText('Area  /  Votes left  /  '+first.last+' share','math-list-head26 center'),bag,
    button('math-apply26','Return to the scenario',exit,'Done'));
  }
  return pad;
 }
 const popup=book.mathPopup;
 if(popup?.scope===m.scope&&popup.key===key)wrap.append(makePad(popup));
 else delete book.mathPopup;
 paint();return wrap;
}
module.exports={split,need,basis,scenario,eligible,mathBoard};
