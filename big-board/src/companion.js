'use strict';
const {button,div,span,icon,fitAll,flexText,actionTitle}=require('./ui');
const {flag}=require('./look');
const {names,office,shortCounty}=require('./names');
function describe(id,v){
 const name=v.county&&v.locals?.get(v.county)?.name;
 const area=name?shortCounty(name):names[v.state]||'United States';
 const race=office(v.type);
 return ({
  focus:[area,race+' • Held result'],
  national:[race+' overview','National results and races of interest'],
  houseWatch:['House races','Battlegrounds by district'],
  interest:['House races of interest','Redrawn districts and contests to watch'],
  state:[names[v.state]||'State results','Other contests on this ballot'],
  selection:['Selected areas','Vote totals and leads within the selection'],
  count:['Vote totals',v.volume?.complete?'Reported vote by place':'Reported and remaining votes'],
  pulse:['Latest returns','Recent local vote updates'],
  batches:['Senate battlegrounds','Vote Pulse Watch across states and towns'],
  velocity:['Vote velocity','Partisan lean and count over time'],
  senate:['Senate watch','Races to watch and control'],
  releases:['Vote history','New votes by report in '+area],
  survey:['Polls and results','Statewide or national polling beside the current vote'],
  methods:['Voting methods','Election Day, mail and early returns'],
  crossings:['House by district','Districts in '+area],
  place:['Community profile','Explore '+area],
  math:['Vote math','Test the margin needed to win'],
  watch:['Watch list','Follow your selected races']
 })[id]||[id,''];
}
// Cover the left screen only. Keep the menu nodes and focus intact while
// live returns and slides change underneath, even during a large vote dump.
function companion(host,side,choose){
 const region=div('companion26');
 const head=button('co-head26','Back to the monitor • Esc',()=>hide(),flag(),span('','Monitor'),icon('close',37,2.6));
 const list=div('co-list26');
 const keep=button('co-hold26','Keep this page when available',()=>togglePin());
 let spot=null;
 const seat=button('co-hold26 co-seat26','Keep this race • Shift+K',()=>spot?.toggle());
 region.append(head,list,seat,keep);
 region.setAttribute('role','region');region.setAttribute('aria-label','Companion screen');region.hidden=true;
 host.append(region);
 let pinned=null,prior=null,mode='',choices=[],stamp='',view=null;
 function hintText(){
  keep.hidden=!!spot?.active;seat.hidden=!spot;
  if(spot){
   seat.replaceChildren(div('co-box26','K'),div('co-type26',flexText(spot.active?'Release held result':'Hold this result','co-title26'),flexText(spot.label,'co-sub26')));
   seat.classList.toggle('kept26',spot.active);seat.setAttribute('aria-pressed',String(spot.active));
   actionTitle(seat,(spot.active?'Release':'Keep')+' '+spot.label+' • Shift+K');fitAll(seat);
  }
  const label=pinned?'Pinned • '+describe(pinned,view)[0]:'Pin this page';
  keep.replaceChildren(div('co-box26',pinned?icon('check',26,3.4):null),div('co-type26',flexText(label,'co-title26')));
  keep.classList.toggle('kept26',!!pinned);
  keep.setAttribute('aria-pressed',String(!!pinned));actionTitle(keep,pinned?'Release pinned monitor':'Keep this monitor page when available');
  fitAll(keep);
 }
 function togglePin(){
  pinned=pinned?null:mode;hintText();
 }
 function pick(key){
  if(pinned&&!spot?.active)pinned=key;
  hide();choose(key);
 }
 function draw(){
  const ref=[mode,spot?.label,spot?.active,...choices.flatMap(x=>describe(x,view))].join('|');
  if(ref===stamp)return;
  const focused=host.getRootNode().activeElement?.dataset?.which;
  stamp=ref;
  list.replaceChildren();
  const h=Math.max(375,region.clientHeight-192-(spot&&!spot.active?89:0));
  list.style.setProperty('--choice-height',Math.max(52,Math.min(108,h/Math.max(1,choices.length)))+'px');
  list.classList.toggle('many26',choices.length>=8);
  list.classList.toggle('packed26',h/choices.length<64);
  for(const [i,name]of choices.entries()){
   const [label,info]=describe(name,view);
   const b=button('co-key26'+(name===mode?' picked26':''),label+' • '+info,()=>pick(name),
     span('co-id26',i===9?'0':i<9?i+1:'•'),div('co-type26',flexText(label,'co-title26')),icon('right',21,2.6));
   b.dataset.which=name;b.setAttribute('aria-pressed',String(name===mode));list.append(b);
  }
  hintText();fitAll(list);
  if(focused){
   const found=Array.from(list.children).find(b=>b.dataset.which===focused);
   (found||head).focus({preventScroll:true});
  }
 }
 function toggle(){
  if(!region.hidden){hide();return}
  if(!view||side.hidden||!choices.length)return;
  stamp='';region.hidden=false;side.inert=true;
  prior=host.getRootNode().activeElement;
  draw();
  const current=list.querySelector('.picked26')||head;
  current.focus({preventScroll:true});
  current.scrollIntoView({block:'nearest'});
 }
 function hide(restore=true){
  if(region.hidden)return;
  side.inert=false;region.hidden=true;
  if(restore&&prior?.isConnected)prior.focus({preventScroll:true});
  prior=null;
 }
 function keys(e){
  if(region.hidden)return false;
  const k=e.key.toLowerCase();
  if(e.altKey||e.ctrlKey||e.metaKey){hide();return false}
  if(e.shiftKey&&k==='j'||k==='escape'||k==='backspace'){hide();return true}
  if(k==='b'){hide();return false}
  if(k==='q'){pick(choices[(choices.indexOf(mode)+1)%choices.length]);return true}
  if(k==='k'&&spot){if(!e.repeat)spot.toggle();return true}
  if(k==='p'&&!spot?.active){if(!e.repeat)togglePin();return true}
  const focus=host.getRootNode().activeElement;
  if(k==='enter'||k===' '){if(region.contains(focus)&&!e.repeat)focus.click();return true}
  if(['arrowup','arrowdown','home','end','tab','pagedown','pageup'].includes(k)){
   const row=[head,...list.children,seat,keep].filter(b=>!b.hidden),i=row.indexOf(focus);
   const dir=k==='arrowup'||k==='tab'&&e.shiftKey?-1:k==='pagedown'?4:k==='pageup'?-4:1;
   const j=k==='home'?0:k==='end'?row.length-1:(i+row.length+dir)%row.length;
   row[j].focus({preventScroll:true});row[j].scrollIntoView({block:'nearest'});return true;
  }
  if(/^[0-9]$/.test(k)){
   const index=k==='0'?9:+k-1;
   if(choices[index]&&!e.repeat)pick(choices[index]);
  }
  return true;
 }
 function layout(x,y,height){
  if(side.hidden){hide(false);return}
  region.style.left=x+'px';region.style.top=y+'px';region.style.height=height+'px';
  stamp='';
 }
 host.addEventListener('pointerdown',e=>{
  if(!region.hidden&&!region.contains(e.target)&&!e.target.closest('.side-key26'))hide(false);
 },true);
 side.addEventListener('contextmenu',e=>{
  if(e.target.closest('.side-top26')){e.preventDefault();toggle()}
 });
 return {update(v,options,name,entry=null){
  spot=entry;view=v;choices=options;mode=name;
  if(!region.hidden)draw();
 },reset:()=>{hide(false);spot=null;view=null},pin:()=>pinned,clear:()=>pinned=null,
  remember:key=>{if(pinned)pinned=key},layout,on:()=>!region.hidden,keys,toggle,hide};
}
module.exports={companion,describe};
