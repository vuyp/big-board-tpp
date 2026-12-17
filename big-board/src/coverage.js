'use strict';
const {planner,tally,signature}=require('./rundown');
const {stops}=require('./views');
const {usable}=require('./segments');
const {div,span,button,icon,actionTitle}=require('./ui');
const speeds=[6500,10500,16000,23500],words=['6.5 s','10.5 s','16 s','23.5 s'];
const names=['Quick','Normal','Slow','Extended'];
const titles={auto:'Live coverage',saved:'Saved views',tour:'Studio tour'};
function coverage(rig,a,env){
 let mode=null,index=0,rate=1,timer=0,job=0,playing=false,paused=false,final=0,hidden=true,active=false;
 let work=null,nextAt=0,left=0,blockedAt=null,steps=[],then=null,cutAt=Infinity;
 const pen=require('./annotation').annotation(rig,a),past=[],future=[];
 let started=0,duration=0,marked=false,observed=-1,watchAt=-1,trailScope='',trailTime=-1;
 const plan=planner(),now=()=>performance.now();
 function fit(){
  if(!active||tag.hidden||!rig.classList.contains('program26'))return;
  const logo=rig.querySelector('.cam-logo26'),box=rig.querySelector('.cam-top26');
  const width=logo?logo.offsetLeft-27:rig.clientWidth*.24;
  const height=box?box.clientHeight:90;
  const k=Math.max(.65,Math.min(1.21,width/Math.max(1,tag.offsetWidth),(height-8)/tag.offsetHeight));
  tag.style.setProperty('--cov-k',k);
  tag.style.setProperty('--cov-y',Math.max(2,(height-k*tag.offsetHeight)/2)+'px');
 }
 // Buttons appear briefly on start and on demand. The graphics can
 // otherwise run entirely clean, with no navigation on screen.
 const tag=div('cov26');
 const count=span('cov-count26');
 const label=div('cov-info26',span('cov-name26'),count);
 const back=button('cov-key26','Previous view • Shift+N',()=>advance(-1),icon('left',24,3));
 const run=button('cov-key26 cov-play26','Hold this view',toggleHold);
 const next=button('cov-key26','Next view • N',()=>advance(1),icon('right',24,3));
 const time=button('cov-speed26','Coverage pace',speed);
 const exit=button('cov-end26','Manual control • Esc',()=>stop(),icon('close',20,3),'Stop');
 tag.append(label,back,run,next,time,exit);tag.hidden=true;rig.append(tag);
 function draw(){
  if(!active)return;
  const frame=a.frame();
  const title=mode==='auto'&&frame.mode==='archive'?'Results tour':mode==='auto'&&frame.settings.simulator?'Simulator':titles[mode];
  label.firstElementChild.textContent=title;
  count.textContent=mode==='auto'?paused?'Held':a.current().watch?.length?'Watch list':'':
    (index+1)+' / '+steps.length+(mode==='tour'?'   •   '+steps[index].position:'');
  back.hidden=mode==='auto'&&!past.length;
  run.replaceChildren(icon(paused?'play':'pause',22,2.8));
  actionTitle(run,paused?'Resume automatic changes':'Hold this view');
  time.textContent=mode==='auto'?names[rate]:words[rate];
  tag.classList.toggle('holding26',paused);fit();
 }
 function reveal(delay=3500){
  if(!active)return;
  clearTimeout(job);hidden=false;tag.classList.add('visible26');draw();
  job=setTimeout(()=>{
   hidden=true;tag.classList.remove('visible26');
  },delay);
 }
 function clear(){clearTimeout(timer);timer=0}
 function stop(manual=false){
  if(!active)return;
  clear();clearTimeout(job);tag.hidden=true;hidden=true;tag.classList.remove('visible26');
  mode=null;active=playing=paused=false;blockedAt=null;work=null;steps=[];then=null;plan.reset();
  pen.clear();past.length=future.length=0;trailScope='';trailTime=-1;env.clean();
  if(!manual)env.notify('Manual control',1100);
 }
 function wait(ms=0){
  clear();
  if(active)timer=setTimeout(pump,Math.max(30,ms));
 }
 function block(){
  if(!active||blockedAt!=null)return;
  blockedAt=now();
 }
 function pump(){
  if(!active)return;
  const time=now();
  if(document.hidden||paused||env.held()||mode!=='tour'&&env.paused()){
   block();wait(180);return;
  }
  if(blockedAt!=null){
   const elapsed=time-blockedAt;
   nextAt+=elapsed;cutAt+=elapsed;started+=elapsed;blockedAt=null;
  }
  if(mode==='auto'&&work){
   const elapsed=time-started;
   try{
    pen.check();
    if(!marked&&work.mark&&elapsed>=Math.min(duration*.36,2150)){
     marked=true;pen.point(work.mark);
    }
    const frame=a.frame();
    if(!future.length&&frame.t!==observed&&time-watchAt>540){
     observed=frame.t;watchAt=time;
     if(plan.urgent(a.current())){
      // Hold the current number long enough to read it before a cut.
      const minimum=work.kind==='projection'?4800:3150;
      cutAt=Math.min(cutAt,Math.max(started+minimum,time+680));
     }
    }
    if(work.kind==='projection'&&a.wallItem()?.id!==work.id){
     then=null;nextAt=Math.min(nextAt,time+1770);
    }
   }catch(e){stop(true);env.failed(e);return}
  }
  const due=Math.min(nextAt,cutAt);
  if(due>time+12){wait(Math.min(165,due-time));return}
  if(then&&cutAt>time+12){
   const action=then;then=null;
   try{action()}catch(e){stop(true);env.failed(e);return}
   nextAt=time+Math.max(2450,left);wait(155);return;
  }
  if(mode==='tour'&&index===steps.length-1){
   stop(true);env.notify('Tour complete',1500);return;
  }
  if(mode==='auto'&&final>=6){stop(true);return}
  advance(1,false);
 }
 function toggleHold(){
  if(!active)return;
  paused=!paused;if(paused)block();else wait(0);reveal();
 }
 function speed(){
  const old=rate;rate=(rate+1)%speeds.length;
  if(active){
   // Preserve the fraction of the current view that was already on air.
   const time=blockedAt??now(),ratio=speeds[rate]/speeds[old];
   nextAt=time+Math.max(320,(nextAt-time)*ratio);left*=ratio;
    if(Number.isFinite(cutAt))cutAt=time+Math.max(320,(cutAt-time)*ratio);
   started=time-(time-started)*ratio;duration*=ratio;wait(155);reveal();
  }else if(a.activePanel()==='coverage')a.repaintPanel();
 }
 function valid(shot){
  const v=a.current(),f=v.frame;
  if(!shot||!f.groups.has(shot.type))return false;
  if(shot.kind==='projection'){
   if(shot.id==='president'||shot.id.startsWith('control:'))return tally(f).get(shot.id)?.key===shot.key;
   const r=f.races.find(r=>r.id===shot.id);
   return r?.win&&!r.interrupted&&!r.withdrawn&&require('./results').code(r.win)===shot.key;
  }
  if(shot.list){
   const items=require('./rundown').listRaces(f,shot.list);
   if(!items.length||shot.id&&!items.some(q=>q.id===shot.id))return false;
  }
  if(!shot.id)return true;
  const r=f.races.find(r=>r.id===shot.id);
  if(!r||r.interrupted||r.november||(r.party||null)!==(v.party||null))return false;
  if(shot.county&&!f.counties(r).some(q=>q.id===shot.county&&usable(q)))return false;
  if(shot.compare){
   const {elections,keyFor}=require('./comparison');
   return elections(f,r,shot.county||null,true,shot.compare).some(q=>keyFor(q)===shot.compare&&q.total);
  }
  return true;
 }
 function reuse(stack){
  while(stack.length){
   const shot=stack.pop();
   if(valid(shot))return shot;
  }
 }
 function finish(f){
  const v=a.current();
  const watch=v.watch||[];
  if(watch.length){
   const r=watch.find(q=>q.id===work?.id)||watch[0];
   return {kind:'race',type:r.type,id:r.id,duration:6600,reason:'final',monitor:'watch'};
  }
  const type=['president','usHouse','usSenate',v.type].find(t=>f.groups.get(t)?.some(r=>(r.party||null)===(v.party||null)))||v.type;
  return {kind:'national',type,duration:6600,reason:'final'};
 }
 function automatic(dir){
  const f=a.frame(),v=a.current();
  const key=signature(v);
  if(trailScope!==key||trailTime>f.t){
   past.length=future.length=0;work=null;trailScope=key;final=0;
  }
  trailTime=f.t;
  let shot=reuse(dir<0?past:future);
  if(dir<0&&!shot)return 'stay';
  if(!shot){
   if((f.mode!=='archive'&&f.done&&f.t>=f.max&&(f.mode!=='simulator'||playing))||f.mode==='archive'&&playing)final++;
   else final=0;
   shot=final>=6?finish(f):plan.next(v);
  }else final=0;
  const old=work;
  // A corrected call, withdrawn prior result or vanished local return
  // must not hold a blank graphic up for the length of a normal stop.
  for(let n=0;shot&&n<5;n++){
   if(valid(shot)){
    work=shot;
    const second=env.show(shot);
    if(second!==false){
     if(old){
      const stack=dir<0?future:past;
      stack.push(old);if(stack.length>24)stack.shift();
     }
     duration=Math.max(2950,Math.round((shot.duration||7250)*speeds[rate]/speeds[1]));
     if(typeof second==='function'){then=second;left=duration*.46}
     return true;
    }
    work=old;
   }
   shot=dir<0?reuse(past):reuse(future)||plan.next(a.current());
  }
  return dir<0?'stay':false;
 }
 function advance(dir=1,manual=true){
  if(!active)return;
  if(mode==='auto'&&dir<0&&!past.length){reveal();return}
  clear();then=null;cutAt=Infinity;blockedAt=null;pen.clear();marked=false;
  try{
   if(mode==='auto'){
    const result=automatic(dir);
    if(!result){stop(true);env.notify('No results available');return}
   }else{
    index=(index+dir+steps.length)%steps.length;duration=speeds[rate];
    if(mode==='tour'){
     a.replay.stop();a.studioStop(steps[index].key);a.replay.stop();
    }else a.slot(steps[index]);
   }
  }catch(e){stop(true);env.failed(e);return}
  if(!active)return;
  started=now();observed=a.frame().t;nextAt=started+(then?duration-left:duration);
  if(paused||document.hidden||mode!=='tour'&&env.paused())block();
  wait(165);
  if(manual)reveal(1950);else if(!hidden)draw();
 }
 function start(which='auto',first=null){
  if(active)stop(true);
  if(!env.safe())return;
  const f=a.frame();
  if(which==='tour'&&!f.settings.reference)return;
  if(which==='saved'){
   steps=saved(a);
   if(steps.length<2){env.notify('Save at least two views with Shift + 1–9');return}
  }else steps=which==='tour'?stops.slice():[];
  a.closePanel();env.setup();
  index=which==='tour'&&first?Math.max(0,steps.findIndex(p=>p.key===first))-1:-1;
  mode=which;active=true;paused=false;blockedAt=null;
  tag.hidden=false;final=0;plan.reset();
  const play=a.replay;
  if(which==='auto'&&play.available()&&!play.running()){
   // This clock belongs to the offline board only. Never resume the
   // campaign or advance its timeline as a side effect of changing views.
   play.toggle();
  }
  playing=which==='auto'&&play.available();
  advance(1,false);reveal(2400);
  if(active&&env.paused()&&which!=='tour')env.notify('Paused • Space to resume',2100);
 }
 function shortcut(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return false;
  const key=e.key.toLowerCase();
  if(e.shiftKey&&key===' '){
   if(!e.repeat)active?stop():start('auto');
   return true;
  }
  if(!active)return false;
  if(key==='escape'){stop();return true}
  if(key==='t'){reveal(6500);return true}
  if(key==='n'){
   if(!e.repeat)advance(e.shiftKey?-1:1);return true;
  }
  if(key===' '&&(mode==='tour'||(!a.play&&!a.replay.available())||a.frame().done)){
   if(!e.repeat)toggleHold();return true;
  }
  if(['shift','control',' ','k',',','.','tab'].includes(key))return false;
  if(key==='enter'&&tag.contains(rig.getRootNode().activeElement))return false;
  stop(true);return false;
 }
 function outside(e){
  if(!active||tag.contains(e.target))return;
  // Leave pause, playback speed and result-strip controls usable.
  if(e.target.closest('.play-key,.speed-key,.toggle-night26,.fast26,.crawl-control26'))return;
  stop(true);
 }
 function motion(e){
  if(!active||!hidden)return;
  const b=rig.getBoundingClientRect();
  if(e.clientY-b.top<Math.max(12,b.height*.04))reveal();
 }
 function sleep(){if(active&&document.hidden)block()}
 rig.addEventListener('pointerdown',outside,true);
 rig.addEventListener('wheel',outside,{capture:true,passive:true});
 rig.addEventListener('pointermove',motion,{passive:true});
 document.addEventListener('visibilitychange',sleep);
 tag.addEventListener('focusin',()=>reveal(4000));
 tag.addEventListener('pointerenter',()=>reveal(3300));
 tag.addEventListener('pointerup',()=>{if(rig.getRootNode().activeElement?.closest('.cov26'))rig.getRootNode().activeElement.blur()});
 function dispose(){
  stop(true);clear();clearTimeout(job);document.removeEventListener('visibilitychange',sleep);tag.remove();
 }
 return {fit,start,stop,advance,toggleHold,speed,reveal,dispose,shortcut,active:()=>active,mode:()=>mode,paused:()=>paused,
  index:()=>index,interval:()=>names[rate],shot:()=>work,painted:pen.check};
}
function saved(a){return Object.keys(a.viewSlots().slots).map(Number).filter(x=>x>=1&&x<=9).sort((a,b)=>a-b)}
function panel(body,v,a,{row,tag}){
 const f=v.frame,p=a.cover,slots=saved(a);
 const play=a.replay.available(),archive=f.mode==='archive'&&!play;
 body.append(row(play?'Follow election night':archive?'Tour results':'Follow the count',null,tag('Shift+Space','D'),()=>p.start()),
  row('Pace',null,tag(p.interval()),p.speed));
 if(v.watch?.length)body.append(row('Watch list',null,tag(String(v.watch.length)),()=>a.panel('watch')));
 if(f.settings.reference)body.append(row('2026 studio tour',null,tag('Start','D'),()=>p.start('tour')));
 if(slots.length>=2)body.append(row('Run saved views',null,tag('Start','D'),()=>p.start('saved')));
 body.append(row('Saved views',null,tag('Shift+F'),a.openViews));
 for(const [label,key] of [['Next view','N'],['Previous view','Shift+N'],['Controls','T'],['Stop','Esc']]){
  body.append(div('shortcut',span('',label),span('shortcut-key',key)));
 }
}
module.exports={coverage,panel,saved};
