'use strict';
const {names}=require('./names');
const {div,button,icon,span,flexText,fitAll,add,clip}=require('./ui');
const {flag,hue,tick}=require('./look');
const {chamber,president}=require('./results');
const {seatMap}=require('./senate');
const {priorParty,sortName}=require('./raceview');
const {penKeys}=require('./scoreboard');
const cycle={U:'D',D:'R',R:'I',I:'U'};
const labels={D:'Dem',R:'GOP',I:'Ind',U:'Open',A:'Auto'};
const tools=[['cycle','Cycle'],['D','Dem'],['R','GOP'],['I','Ind'],['U','Clear'],['A','Restore']];
const modes=[['live','Calls'],['leads','Leaders'],['blank','Blank'],['held','Last vote'],['battle','Battles']];
const clone=s=>({base:s.base,picks:new Map(s.picks)});
const archive=f=>f.mode==='archive';
function scenario(f,book){
 const rows=f.groups.get('usSenate')?.filter(r=>!r.party).sort(sortName)||[];
 if(!rows.length)return null;
 const key='senate26/'+f.mode+'/'+f.year+'/'+f.week;
 const s=book[key]||=( {base:'live',picks:new Map(),stack:[],redo:[],tool:'cycle',saved:null} );
 let vp=f.settings.vice;
 const pres=f.groups.get('president')?.filter(r=>!r.party);
 if(pres?.length)vp=president(pres).win?.party||null;
 const source=r=>{
  switch(s.base){
   case 'leads':return r.win?.party||(!r.resultNote?r.lead?.party:null);
   case 'held':return priorParty(r);
   case 'battle':return r.battleground?null:r.win?.party||priorParty(r);
   case 'blank':return null;
   default:return r.win?.party;
  }
 };
 const party=r=>s.picks.get(r.id)||source(r)||'U';
 const draft=()=>rows.map(r=>{
  const side=party(r);
  const c=r.cs.find(q=>q.party===side);
  return {...r,win:side==='U'?null:{party:side,name:c?.name}};
 });
 const read=()=>{
  const list=draft(),c=chamber('usSenate',list,f.hold);
  const get=side=>c.parties.find(q=>q.party===side)?.seats||0;
  const D=get('D'),R=get('R'),I=get('I'),U=c.uncalled;
  const full=c.total===100;
  const majority=full?D>50?'D':R>50?'R':I>50?'I':null:null;
  const tied=full&&D===50&&R===50;
  const balance=tied&&['D','R'].includes(vp)?vp:null;
  const held=full&&!!f.hold;
  return {list,c,D,R,I,U,majority,tied,balance,full,held,vp};
 };
 function remember(x=clone(s)){
  s.stack.push(x);if(s.stack.length>120)s.stack.shift();s.redo.length=0;
 }
 function setBase(k){remember();s.base=k;s.picks.clear()}
 function change(r,tool=s.tool){
  const action=tool==='cycle'?cycle[party(r)]:tool;
  if(action==='A')s.picks.delete(r.id);
  else if(['D','R','I','U'].includes(action))s.picks.set(r.id,action);
 }
 function assign(r,t){remember();change(r,t)}
 function undo(reverse=false){
  const from=reverse?s.redo:s.stack,to=reverse?s.stack:s.redo;
  if(from.length){to.push(clone(s));Object.assign(s,from.pop())}
 }
 function store(){s.saved=clone(s)}
 function recall(){if(s.saved){remember();Object.assign(s,clone(s.saved))}}
 return {s,rows,party,read,remember,assign,change,setBase,undo,store,recall};
}
function summary(x,frame){
 const {full,majority,tied,balance,U,D,R,I,c}=x;
 if(!full)return [c.total+' seats in view','Continuing seats unavailable'];
 if(majority)return [({D:'Democratic',R:'Republican',I:'Independent'})[majority]+' majority', (majority==='D'?D-50:majority==='R'?R-50:I-50)+' above 50'];
 if(tied)return ['50 – 50 split',balance?labels[balance]+' vice president breaks tie':'Vice president breaks tie'];
 if(!U)return ['No outright majority',I+' independent'+(I===1?'':'s')];
 const need=(n)=>n>U?'—':n;
 return [U+' unassigned','To 51    •    D needs '+need(51-D)+'    /    R needs '+need(51-R)];
}
function senate26(v,a){
 const f=v.frame,m=scenario(f,a.session);
 if(!m)return null;
 const {s,rows,read,party}=m;
 const repaint=()=>a.repaintPanel();
 const again=fn=>()=>{fn();repaint()};
 const pane=div('suite26 senate26');
 const back=button('tally-office26','Gallery • G',()=>a.panel('gallery'),flag(),span('','Senate'));
 const label=button('tally-title26','Show Senate results',()=>a.showNational('usSenate'),flexText('What if','title-text26'));
 const stake=div('sen-stake26',span('','At stake'),span('',rows.length));
 const head=div('tally-header26',back,label,stake);
 const body=div('tally-body26');
 const paper=div('sen-paper26');
 const layout=div('sen-layout26');
 const slate=div('sen-grid26');slate.dataset.stack='sen-draft';
 const rail=div('s26-rail',penKeys(a));
 const presets=div('sen-presets26');
 const paint=div('sen-tools26');
 const buttons=new Map();
 const doOne=(r,brush=s.tool)=>{m.assign(r,brush);repaint()};
 const tool=t=>{s.tool=t;repaint()};
 const setBase=t=>{m.setBase(t);repaint()};
 const carry=f.settings.carried?.();
 const tag=r=>r.state+(rows.some(q=>q!==r&&q.state===r.state)?r.extra?'*':'¹':'');
 const update=(b,r)=>{
  const side=party(r),prev=priorParty(r);
  b.dataset.side=side;
  b.classList.toggle('override26',s.picks.has(r.id));
  b.title=names[r.state]+(r.extra?' • Special':'')+' • '+labels[side]+(s.picks.has(r.id)?' • Assigned':'')+' • Right-click to clear';
  b.setAttribute('aria-label',b.title);
  b.lastElementChild.textContent=side==='U'?'–':side;
  b.style.setProperty('--inc',hue[prev]||'#7c8797');
 };
 const link=(id,on)=>{
  buttons.get(id)?.classList.toggle('linked26',on);
  const node=[...paper.querySelectorAll('.open-seat')].find(q=>q.dataset.key===id);
  node?.classList.toggle('highlight',on);
 };
 const draw=()=>{
  const x=read();
  const [caption,note]=summary(x,f);
  const bands=div('sen-totals26');
  for(const side of ['D','I','R']){
   if(side==='I'&&!x.I)continue;
   const result=button('sen-result26 '+side,'Assign '+labels[side],()=>tool(side),span('sen-party26',labels[side]),
    x.majority===side?tick():null,span('sen-num26',x[side]));
   bands.append(result);
  }
  const info=div('sen-state26'+(x.majority?' '+x.majority:''),flexText(caption,'center'),flexText(note,'center'));
  const chamberArt=seatMap(x.c,x.list,carry,r=>doOne(r));
  for(const dot of chamberArt.querySelectorAll('.open-seat')){
   const id=dot.dataset.key;
   dot.addEventListener('pointerenter',()=>link(id,true));dot.addEventListener('pointerleave',()=>link(id,false));
   dot.addEventListener('contextmenu',e=>{e.preventDefault();doOne(rows.find(r=>r.id===id),'U')});
  }
  const held=x.c.total-rows.length;
  const foot=div('sen-foot26',span('','Scenario'),flexText((held?held+' continuing   •   ':'')+x.U+' unassigned','center'),span('',s.picks.size+' edited'));
  paper.replaceChildren(bands,info,div('sen-dots26',chamberArt),foot);
 };
 for(const [k,title] of modes){
  if(k==='held'&&!rows.some(priorParty)||k==='battle'&&!rows.some(r=>r.battleground))continue;
  const name=k==='live'&&archive(f)?'Results':k==='held'?'Holders':title;
  const b=button('sen-preset26'+(s.base===k?' on26':''),'Start with '+name,()=>setBase(k),flexText(name,'center'));
  b.dataset.base=k;b.setAttribute('aria-pressed',String(s.base===k));presets.append(b);
 }
 const cols=rows.length>40?6:rows.length<20?4:5;
 slate.style.setProperty('--cols',cols);slate.style.setProperty('--rows',Math.min(10,Math.max(4,Math.ceil(rows.length/cols))));
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const r of rows){
  const b=button('sen-one26 seat-switch',names[r.state],null,span('seat26-state',tag(r)),span('seat26-party'));
  b.dataset.seat=r.id;buttons.set(r.id,b);update(b,r);
  for(const [event,on] of [['pointerenter',true],['pointerleave',false],['focus',true],['blur',false]])b.addEventListener(event,()=>link(r.id,on));
  b.addEventListener('contextmenu',e=>{e.preventDefault();doOne(r,'U')});
  b.addEventListener('click',e=>{e.stopPropagation();if(!e.detail)doOne(r)});
  slate.append(b);
 }
 // Capture on the grid, not a button that changes under the pointer.
 // Each stroke, however many seats it crosses, is one undoable change.
 let drag=null;
 const mark=r=>{
  if(!drag||!r||drag.ids.has(r.id))return;
  drag.ids.add(r.id);m.change(r,drag.action);update(buttons.get(r.id),r);draw();fitAll(paper);
 };
 slate.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-seat]');
  if(!b||e.button!==0||drag)return;
  e.preventDefault();slate.setPointerCapture(e.pointerId);
  const r=byId.get(b.dataset.seat);
  drag={id:e.pointerId,original:clone(s),ids:new Set(),action:s.tool==='cycle'?cycle[party(r)]:s.tool};
  mark(r);
 });
 slate.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const at=pane.getRootNode().elementFromPoint(e.clientX,e.clientY)?.closest('.sen-one26');
  if(at&&slate.contains(at))mark(byId.get(at.dataset.seat));
 });
 const done=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const was=drag;drag=null;
  if(e.type==='pointerup')m.remember(was.original);else Object.assign(s,was.original);
  repaint();
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])slate.addEventListener(name,done);
 for(const [i,[id,caption]] of tools.entries()){
  const b=button('sen-brush26 '+id+(s.tool===id?' on26':''),caption+' • '+i,()=>tool(id),flexText(caption,'center'));
  b.dataset.tool=id;b.setAttribute('aria-pressed',String(s.tool===id));paint.append(b);
 }
 const ctrl=(name,go,symbol,disabled=false)=>{
  const b=button('s26-select return26','Scenario • '+name,go,symbol?icon(symbol,17):null,span('',name));
  b.disabled=disabled;return b;
 };
 rail.append(button('s26-label','Show actual results',()=>a.score('usSenate'),flexText('Results','center')),
  ctrl('Undo',again(()=>m.undo()),'undo',!s.stack.length),ctrl('Redo',again(()=>m.undo(true)),'redo',!s.redo.length),
  ctrl('Save',()=>{m.store();repaint();a.alert('Scenario saved for this session')}),ctrl('Recall',again(()=>m.recall()),null,!s.saved),
  ctrl('Reset',()=>setBase('live')),div('rail-push26'),
  ctrl('Board',()=>a.panel('gallery'),'menu'),ctrl('Map',()=>a.showNational('usSenate'),'left'),ctrl('Back',a.closePanel,'close'));
 layout.append(presets,slate,paint);
 draw();body.append(paper,layout,rail);
 pane.append(head,body);
 pane.controlKey=e=>{
  if(e.altKey)return false;
  if(!e.ctrlKey&&/^[0-5]$/.test(e.key)){tool(tools[Number(e.key)][0]);return true}
  if(e.key.toLowerCase()==='u'&&!e.ctrlKey){m.undo(e.shiftKey);repaint();return true}
  const move={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key];
  if(move){
   const current=[...buttons.values()].indexOf(pane.getRootNode().activeElement);
   const next=current>=0?clip(current+move,0,rows.length-1):0;
   buttons.get(rows[next].id).focus();return true;
  }
  return false;
 };
 return pane;
}
module.exports={scenario,senate26,summary};
