'use strict';
const {div,span,button,icon,peacock,fmt,pct,clip,flexText,fitAll}=require('./ui');
const {tone,flag,hue,digits}=require('./look');
const {names,office,partyName}=require('./names');
const {study}=require('./sim-feed');
const {sum}=require('./results');
const {ink}=require('./ink');
const sides=['D','R','I'],terms=['Democrats','Republicans','Independents'];
const percentage=(x,t)=>t?digits(x,t)+'%':'—';
function voterPage(v,a){
 const f=v.frame,sim=f.settings.simulator;
 if(!sim?.done)return null;
 const {single,primary}=sim;
 const states=single?[v.state]:[null,...sim.states.slice().sort((a,b)=>names[a].localeCompare(names[b]))];
 const key=v.race?.id||'US';
 if(a.session.charts?.key!==key)a.session.charts={key,state:v.state||null,candidate:null,side:-1,mode:'vote',pick:false};
 const q=a.session.charts;
 const place=state=>names[state]||(single?'Your district':primary?'Primaries to date':'United States');
 const count=study(f,q.state);
 if(!count)return null;
 const all=count.sorted;
 const byCandidate=q.mode==='coalition';
 const winner=all.find(c=>c.id===q.candidate)||all[0];
 const total=sum(count.cs,c=>c.exact);
 const inGroup=q.side>=0;
 const actual=inGroup?count.by[q.side]:total;
 const subtitle=primary?partyName(sim.side)+' primary':'General election';
 const heading=byCandidate?'Who voted for '+winner.last+'?':inGroup?'How '+terms[q.side]+' voted':'Vote by party';
 function change(data,forget=false){
  if(forget)delete a.session.charts;
  else Object.assign(q,data);
  a.repaintPanel();
 }
 const setState=state=>change({state,pick:false});
 const step=n=>setState(states[(states.indexOf(q.state)+n+states.length)%states.length]);
 const close=a.closePanel;
 const choose=()=>{if(!single)change({pick:!q.pick})};
 const party=k=>change({side:k,mode:'vote'});
 const select=c=>change({candidate:c.id,mode:'coalition'});
 const mode=()=>byCandidate?party(-1):select(all[0]);
 const board=div('suite26 bloc26');
 const mark=button('tally-office26',single?'Election Simulator • B':'Return to map • Esc',close,flag(),span('',office(v.type)));
 const tag=div('sim-slug26',flexText('Simulator','center'),flexText(subtitle,'center'));
 const name=button('tally-title26',byCandidate?'Show vote by party':'Show voter coalitions',mode,flexText(heading,'title-text26'));
 const header=div('tally-header26',mark,name,tag);
 const area=div('tally-body26');
 const panel=div('bl-stage26');
 const p=button('s26-pen','Draw • P',a.writeOnPanel,icon('pen',20),span('s26-ink'));
 p.style.setProperty('--ink-colour',a.pen.cfg.color);
 const logos=div('s26-logos',button('s26-peac',single?'Election Simulator • B':'Board gallery • G',single?a.exit:()=>a.panel('gallery'),peacock()),p);
 const rail=div('s26-rail',logos);
 const item=(text,title,go,active=false,c='')=>{
  const b=button('s26-select '+(active?'selected26 ':'')+c,title,go,flexText(text,'center'));
  b.setAttribute('aria-pressed',String(active));rail.append(b);return b;
 };
 item('Party','Show vote by party',()=>party(-1),!byCandidate);
 item('Coalition','Show each candidate’s coalition',()=>select(winner),byCandidate);
 if(!single){
  rail.append(button('s26-label','Select a place',choose,flexText('State','center')));
  item('USA','All completed contests',()=>setState(null),!q.state);
  item('Places','Choose a state',choose,q.pick);
  item('Map','Open this result on the map',()=>q.state?a.selectState(q.state):a.showNational(v.type));
  if(primary)item('Delegates','Race to nomination',()=>a.panel('nomination'));
 }
 rail.append(div('rail-push26'));
 item('Reset','Show all votes',()=>change({},true));
 if(single)item('AI faces','Fictional studio portraits • Shift+P',a.togglePhotos,!!a.settings?.studioHeads);
 else item('Boards','Gallery • G',()=>a.panel('gallery'));
 rail.append(button('s26-select return26',single?'Return to game • B':'Back to map • Esc',close,icon(single?'exit':'close',18),span('',single?'Game':'Back')));
 area.append(panel,rail);board.append(header,area);
 const bar=div('bl-top26');
 if(!single)bar.append(button('bl-go26','Previous place • Left arrow',()=>step(-1),icon('left',31,3.2)));
 const region=single?div('bl-place26'):button('bl-place26','Choose a state',choose);
 region.append(flexText(place(q.state),'bl-name26'));
 if(!single)region.append(icon('down',25,3));
 bar.append(region);
 if(!single)bar.append(button('bl-go26','Next place • Right arrow',()=>step(1),icon('right',31,3.2)));
 bar.append(div('bl-meta26',flexText(fmt(count.total)+' votes','bl-total26'),
  count.ev?flexText(fmt(count.ev)+' electoral votes','bl-total26'):count.delegates?flexText(fmt(count.delegates)+' delegates','bl-total26'):null));
 const columns=div('bl-columns26'),left=div('bl-list26'),right=div('bl-list26');
 const title=(name,other)=>div('bl-hd26',flexText(name,'bl-title26'),flexText(other,'bl-amount26'));
 const rows=(n,side)=>{
  const stack=div('bl-stack26');
  stack.dataset.stack=side;
  stack.style.setProperty('--bloc-n',Math.min(5,n));
  return stack;
 };
 function segment(n,t,color){
  const band=div('bl-meter26'),fill=div('bl-band26');
  fill.style.width=(t?clip(100*n/t,0,100):0)+'%';fill.style.backgroundColor=color;
  band.append(fill);return band;
 }
 function bloc(g,n,t,active){
  const col=g<0?'#324969':hue[sides[g]],name=terms[g]||'All voters';
  const b=button('bl-unit26 bl-party26'+(active?' chosen26':''),name+' • '+fmt(n)+' votes',()=>party(g));
  b.disabled=n<=0&&g>=0;
  const info=div('bl-type26',flexText(name,'bl-group26'),flexText(fmt(n)+' votes','bl-sub26'),segment(n,t,col));
  b.style.setProperty('--col',col);b.dataset.bloc=String(g);
  b.append(info,flexText(percentage(n,t),'bl-big26 center'));
  if(!byCandidate)b.setAttribute('aria-pressed',String(active));
  return b;
 }
 function face(c,n,t,active){
  const col=tone(c,sim.side);
  const name=c.name.slice(0,Math.max(0,c.name.lastIndexOf(c.last))).trim();
  const extra=count.ev?'   •   '+c.ev+' EV':count.delegates?'   •   '+fmt(c.delegates)+' del.':'';
  const b=button('bl-unit26 bl-person26'+(active?' chosen26':''),c.name+' • '+fmt(n)+' votes'+extra+' • View voter coalition',()=>select(c));
  b.style.setProperty('--col',col);
  b.dataset.ticket=c.id;
  const chip=span('bl-id26',c.party);
  const info=div('bl-identity26',flexText(name||partyName(c.party),'bl-forename26'),flexText(c.last,'bl-surname26'));
  const value=div('bl-ballots26',flexText(percentage(n,t),'bl-pct26 center'),flexText(fmt(n)+(!inGroup||byCandidate?extra:''),'bl-cast26 center'));
  b.append(div('bl-art26',a.face(c)),div('bl-lines26',info,chip),value,segment(n,t,'#f7cd35'));
  if(byCandidate)b.setAttribute('aria-pressed',String(active));
  return b;
 }
 if(!byCandidate){
  const groups=rows(4,'parties'),answers=rows(all.length,'runners');
  left.append(title('Party affiliation','Share'),groups);
  right.append(title(terms[q.side]||'All voters',fmt(actual)+' votes'),answers);
  groups.append(bloc(-1,total,total,!inGroup));
  for(let g=0;g<3;g++)groups.append(bloc(g,count.by[g],total,q.side===g));
  const votes=c=>inGroup?c.by[q.side]:c.exact;
  for(const c of all.slice().sort((a,b)=>votes(b)-votes(a)))answers.append(face(c,votes(c),actual,false));
 }else{
  const groups=rows(all.length,'group-by-person'),votes=rows(3,'voter-groups');
  left.append(title('Candidate','Vote'),groups);
  right.append(title(winner.last+' voters',fmt(winner.v)+' votes'),votes);
  for(const c of all)groups.append(face(c,c.exact,total,c===winner));
  for(let g=0;g<3;g++)votes.append(bloc(g,winner.by[g],winner.exact,false));
 }
 columns.append(left,right);
 columns.classList.toggle('bl-coalition26',byCandidate);
 const text=count.turnout>count.total+2?'Turnout  '+fmt(count.turnout)+'   •   Includes '+fmt(count.turnout-count.total)+' without a candidate vote':'Election Simulator   •   Independently rounded votes';
 const notes=div('bl-notes26',flexText(text,'bl-note26'),flexText(byCandidate?'Select a party to see its vote':'Select a candidate to see their voters','bl-link26'));
 panel.append(bar,columns,notes);
 if(q.pick&&!single){
  const picker=div('bl-pick26');
  const choices=div('bl-choices26');
  for(const id of states)choices.append(button('bl-state26'+(id===q.state?' on':''),place(id),()=>setState(id),
    span('bl-code26',id||'US'),flexText(place(id),'bl-st26')));
  picker.append(choices);columns.replaceWith(picker);
  rail.querySelectorAll('.s26-pen').forEach(b=>b.disabled=true);
 }
 board.goBack=()=>{if(q.pick){choose();return true}if(byCandidate||inGroup){party(-1);return true}return false};
 board.controlKey=e=>{
  if(e.ctrlKey||e.altKey||e.shiftKey)return false;
  const key=e.key.toLowerCase();
  if(key==='m'){mode();return true}
  if(single){
   if(!['arrowleft','arrowright','arrowup','arrowdown'].includes(key))return false;
   const dir=key==='arrowleft'||key==='arrowup'?-1:1;
   if(byCandidate)select(all[(all.indexOf(winner)+all.length+dir)%all.length]);
   else{
    const sides=[-1,0,1,2].filter(i=>i===-1||count.by[i]);
    party(sides[(sides.indexOf(q.side)+sides.length+dir)%sides.length]);
   }
   return true;
  }
  if(key==='arrowright'||key==='arrowleft'){step(key==='arrowright'?1:-1);return true}
  return false;
 };
 return board;
}
// A district in a custom election need not have a real location. Give such
// contests a full analysis screen without inventing a state on the map.
function singleBoard(cfg){
 const {root,frame:f,onExit}=cfg;
 const {type,state}=f.races[0],v={frame:f,type,state,race:f.races[0]};
 const rig=div('console26'),stage=div('board'),view=div('sim-standalone26'),pad=div('panel-pad');
 stage.append(view,pad);rig.append(stage);root.append(rig);
 let active=true,panel=null,id=0;
 const pen=ink(pad,()=>{const b=view.querySelector('.s26-pen');if(b)b.style.setProperty('--ink-colour',pen.cfg.color)});
 const togglePhotos=()=>{cfg.settings.studioHeads=!cfg.settings.studioHeads;cfg.save?.(cfg.settings);paint()};
 const a={pen,settings:cfg.settings,togglePhotos,writeOnPanel:pen.toggle,session:{},exit:onExit,closePanel:onExit,face:c=>cfg.face(c,f.year,false,cfg.settings.studioHeads?f:null),repaintPanel:paint};
 function paint(){
  if(!active)return;
  const focus=root.activeElement?.getAttribute('aria-label');
  const scroll=view.querySelector('.bl-stack26:has(.bl-person26)')?.scrollTop||0;
  panel=voterPage(v,a);view.replaceChildren(panel);
  const names=view.querySelector('.bl-stack26:has(.bl-person26)');
  if(names)names.scrollTop=scroll;
  fitAll(view);
  if(focus)Array.from(view.querySelectorAll('button')).find(b=>b.getAttribute('aria-label')===focus)?.focus({preventScroll:true});
 }
 function size(){
  const width=root.host.clientWidth,height=root.host.clientHeight;
  const w=Math.max(1160,Math.min(1930,Math.round(810*width/Math.max(1,height))));
  const h=Math.round(Math.min(1080,Math.max(810,w*height/Math.max(1,width))));
  const scale=Math.min(width/w,height/h);
  Object.assign(rig.style,{width:w+'px',height:h+'px',left:(width-w*scale)/2+'px',top:(height-h*scale)/2+'px',transform:'scale('+scale+')'});
  Object.assign(stage.style,{width:w+'px',height:h+'px'});
  stage.style.setProperty('--w',w+'px');pen.resize(w,h);paint();
 }
 function keys(e){
  if(e.altKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  if(k==='tab'){
   const focus=[...(pen.active()?pad:view).querySelectorAll('button:not(:disabled)')].filter(b=>b.offsetWidth);
   let i=focus.indexOf(root.activeElement);
   if(i<0&&e.shiftKey)i=0;
   focus[(i+(e.shiftKey?-1:1)+focus.length)%focus.length]?.focus();
  }else if(e.ctrlKey&&k==='z')e.shiftKey?pen.forward():pen.undo();
  else if(e.ctrlKey&&k==='y')pen.forward();
  else if(!e.ctrlKey&&k==='b')onExit();
  else if(k==='escape'){if(pen.active())pen.toggle();else if(!panel.goBack())onExit()}
  else if(k==='c')pen.clear();
  else if(k==='p'&&e.shiftKey&&!e.ctrlKey){
   if(!e.repeat)togglePhotos();
  }
  else if(k==='p'){if(!e.repeat)pen.toggle()}
  else if(pen.active()&&/^[1-6]$/.test(k))pen.choose(+k-1);
  else if(pen.active()&&k==='r')pen.eraser();
  else if(!pen.active()&&panel.controlKey(e)){}
  else{e.stopImmediatePropagation();return}
  e.preventDefault();e.stopImmediatePropagation();
 }
 const change=()=>{cancelAnimationFrame(id);id=requestAnimationFrame(size)};
 const resize=new ResizeObserver(change);
 size();resize.observe(root.host);
 window.addEventListener('keydown',keys,true);
 return {api:a,view:()=>v,frame:()=>f,dispose(){active=false;window.removeEventListener('keydown',keys,true);resize.disconnect();cancelAnimationFrame(id);rig.remove()}};
}
module.exports={voterPage,singleBoard};
