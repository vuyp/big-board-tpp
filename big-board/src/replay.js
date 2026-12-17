'use strict';
const {ledger,nightClock,timeOfDay}=require('./night26');
const {button,icon,div,span,el,clip}=require('./ui');
/* No clock or player is shared with the simulator. Each window owns a
 * cursor. It advances one published report at a time, including across gaps. */
function replayControl({current,archive,apply,held,reveal,close,redraw,fail,countDown,selection}){
 let source=null,anchor=null,position=0,running=false,handle=0,rate=1,closed=false;
 // The gallery's countdown runs in real seconds, separate from
 // report-to-report playback. Only the digits change between minutes.
 let remaining=0,lastTick=0,clockRate=0;
 const factors=[1,5,15,60,180,300];
 const pre=()=>active()&&current()?.settings.preRoll?remaining:0;
 const delays=[12000,6000,3000,1500,750];
 const active=()=>!!current()?.settings.replay;
 const available=()=>!!(archive&&current()?.settings.reference&&current().settings.midterms);
 const detailed=()=>active()&&current().settings.asReported!=null;
 const end=()=>source?.until??(source?source.marks.length-1:46);
 const stop=()=>{running=false;clearTimeout(handle);handle=0};
 const dispose=()=>{stop();closed=true;anchor=null;source=null;globalThis.document?.removeEventListener('visibilitychange',away)};
 const delay=()=>delays[rate];
 const speeds=['½×','1×','2×','4×','8×'];
 const speed=()=>detailed()?factors[clockRate]+'×':pre()?'1×':speeds[rate];
 function resetTime(){lastTick=performance.now()}
 function nextReport(dir){
  if(!detailed())return null;
  const events=source.positions(selection?.());
  let lo=0,hi=events.length;
  while(lo<hi){const m=(lo+hi)>>>1;if(events[m]<position||dir>0&&events[m]===position)lo=m+1;else hi=m}
  return dir>0?(events[lo]??end()):(events[lo-1]??0);
 }
 // A monotonic transport. Catch up after a slow paint, but stop the clock
 // while dragging, writing, typing or away from the game.
 function playSeconds(){
  if(!active()||!running||closed||!detailed())return;
  const now=performance.now();
  if(document.visibilityState==='hidden'||held()){lastTick=now;schedule(true);return}
  const rate=factors[clockRate],delta=Math.floor((now-lastTick)*rate/1000);
  if(delta>0){
   position=Math.min(end(),position+delta);lastTick+=delta*1000/rate;
   if(position>=end())stop();
   apply(source.frame(position),false);
  }
  schedule();
 }
 function away(){if(active()&&running)resetTime()}
 globalThis.document?.addEventListener('visibilitychange',away);
 function advanceClock(){
  if(!active()||!running||closed)return;
  const now=performance.now();
  if(document.visibilityState==='hidden'||held()){lastTick=now;schedule(true);return}
  const elapsed=Math.floor((now-lastTick)/1000);
  if(elapsed>0){
   lastTick+=elapsed*1000;
   const prev=remaining;remaining=Math.max(0,prev-elapsed);
   if(!remaining){display(0,false,false,false);return}
   if(Math.ceil(prev/60)!==Math.ceil(remaining/60))apply(source.frame(0,remaining),false);
   else countDown?.(remaining);
  }
  schedule();
 }
 function schedule(short=false){
  clearTimeout(handle);handle=0;
  if(!active()||!running||closed)return;
  if(detailed()){
   const wait=1000/factors[clockRate]-(performance.now()-lastTick)+1;
   handle=setTimeout(()=>{try{playSeconds()}catch(e){stop();fail(e)}},short?250:Math.max(172,wait));
   return;
  }
  if(pre()){
   handle=setTimeout(()=>{try{advanceClock()}catch(e){stop();fail(e)}},short?300:Math.max(24,1002-(performance.now()-lastTick)));
   return;
  }
  if(position>=end()){stop();return}
  handle=setTimeout(()=>{
   if(!active()||!running||closed)return;
   if(document.visibilityState==='hidden'||held()){schedule(true);return}
   display(position+1,true,false);
  },short?320:delay());
 }
 function display(index,auto=false,manual=true,december=active()&&!!current()?.settings.runoff,opening=0,precise=false){
  if(!available()||closed)return;
  try{
   const first=!active()||december!==!!current()?.settings.runoff;
   if(first){
    close();
    if(!active()&&anchor!==current()){anchor=current();source=null}
   }
   if(!source||december!==source.runoff||precise!==source.detailed)source=ledger(anchor||archive(2026),december,precise);
   position=index==='last'?end():clip(Math.trunc(index)||0,0,end());
   stop();
   const frame=source.frame(position,opening);
   remaining=frame.settings.preRoll||0;lastTick=performance.now();
   running=auto&&position<end()&&(!opening||!!remaining);
   apply(frame,first);
   if(manual)reveal(5600);
   schedule();
  }catch(e){stop();fail(e)}
 }
 function toggle(){
  if(!active()){display(0,true);return}
  if(running){stop();redraw();reveal(4500);return}
  if(pre()||detailed())resetTime();
  if(position===end())display(0,true,true,source.runoff,0,detailed());
  else{running=true;redraw();reveal(3600);schedule()}
 }
 function changeRate(){
  if(pre())return;
  if(detailed()){clockRate=(clockRate+1)%factors.length;resetTime()}
  else rate=(rate+1)%delays.length;
  if(running)schedule();
  redraw();reveal(5000);
 }
 const tick=(second,auto=false,manual=true)=>display(second,auto,manual,false,0,true);
 function detail(second){
  if(!available()||current().settings.runoff)return;
  const from=active()&&!pre()?Math.round(current().t*36):0;
  close();tick(Number.isFinite(second)?second:from);
 }
 function switchMode(){
  if(!detailed()){detail();return}
  // Drop back to the latest checkpoint at or before this time.
  const index=current().settings.step;
  close();display(index);
 }
 function speedAt(n){
  if(!detailed()||!factors.includes(n))return;
  clockRate=factors.indexOf(n);resetTime();redraw();schedule();reveal(5000);
 }
 function step(dir){
  if(pre())return dir>0?display(0):undefined;
  if(detailed())return tick(nextReport(dir));
  display(active()?position+dir:dir<0?end():0);
 }
 const opening=seconds=>display(0,true,false,false,seconds);
 const before=seconds=>{close();display(0,false,true,false,seconds)};
 function finish(){
  stop();
  if(!active())return;
  close();
  const endFrame=current()?.settings.runoff?anchor?.settings?.novemberReference||anchor:anchor;
  apply(endFrame,true);
  reveal(2800);
 }
 function jump(index){
  close();if(detailed())tick(index);else display(index);
 }
 function mark(index){
  if(detailed()&&index<=40)jump(Math.round(source.marks[index]*36));
  else{close();display(index)}
 }
 function runoff(index='last',revealControls=true){display(index,false,revealControls,true)}
 function november(){display(0,false,true,false)}
 function go(){
  close();
  if(active()&&!pre())reveal(6500);else display(0,false);
 }
 return {available,active,pre,opening,before,go,runoff,november,step,jump,mark,show:display,toggle,finish,stop,dispose,end,changeRate,delay,speed,
  speedAt,factors,detailed,switchMode,tick,detail,nextReport,
  marks:()=>source?.marks||[],running:()=>running,index:()=>position};
}
function describe(b,title){
 b.title=title;b.setAttribute('aria-label',title);
}
function playback(a){
 const player=a.replay,fine=player.detailed();
 const back=button('rewind26 jump26','Previous report • Page Up',()=>player.step(-1),icon('left',24,3));
 const play=button('toggle-night26','Play',player.toggle);
 const next=button('forward26 jump26','Next report • Page Down',()=>player.step(1),icon('right',24,3));
 const speed=button('fast26','Change speed',player.changeRate);
 const date=span('now-day26'),now=span('now-time26');
 const when=button('night-read26','Report times, poll closings and playback',()=>a.panel('clock'),date,now);
 const control=el('input','night-glide26');
 control.type='range';control.min='0';control.step='1';control.max=String(player.end());
 control.setAttribute('aria-label',player.model?'Simulator reports':'2026 election night reports');
 const detail=span('cue26');
 const scale=div('track-values26'),times=player.marks(),december=a.frame().settings.runoff;
 const steps=player.model?require('./sim-play').ticks(times):fine?['6 PM','8 PM','10 PM','12 AM','2 AM','4 AM'].map((s,i)=>[i*7200,s]):december?Array.from(new Set([0,.25,.5,.75,1].map(f=>Math.round(f*(times.length-1)))))
  .map(i=>[i,nightClock(times[i]).replace(' ET','')]):[[0,'6 PM'],[12,'8 PM'],[24,'10 PM'],[32,'12 AM'],[40,'4 AM'],[46,'Nov 20']];
 for(const [n,label]of steps){
  const stop=span('mark26',label);
  stop.style.left=100*n/player.end()+'%';
  scale.append(stop);
 }
 const field=div('night-track26',control,scale,detail);
 let task=0;
 function drag(){
  if(!control.isConnected||!player.active())return;
  const pos=+control.value;
  if(pos!==player.index()||player.running()||player.pre())fine?player.tick(pos):player.show(pos);
 }
 control.addEventListener('input',()=>{
  cancelAnimationFrame(task);
  task=requestAnimationFrame(drag);
 });
 control.addEventListener('change',()=>{cancelAnimationFrame(task);drag()});
 const hover=e=>{
  const b=control.getBoundingClientRect();
  const angle=require('./lens').relative(control,e);
  const x=clip(angle?angle[0]:(e.clientX-b.left)/b.width,0,1);
  const n=Math.round(x*player.end());
  detail.textContent=fine?timeOfDay(n):a.frame().settings.dateTime(times[n]);
  detail.style.left=100*n/player.end()+'%';
 };
 control.addEventListener('pointermove',hover);
 control.addEventListener('pointerenter',hover);
 const out=player.model?button('out-night26','Show final simulator totals • End',player.finish,icon('skip',19),'Final'):button('out-night26',december?'Leave playback and show the November 3 results':'Leave playback and return to the results archive',player.finish,icon('back',20,2.4),'Results');
 const bar=div('transport night-bar26',when,back,play,next,field,speed,out);
 bar.fine=fine;
 bar.classList.toggle('bysecond26',fine);
 bar.syncReplay=()=>{
  const pos=player.index(),early=player.pre(),t=early?-early/36:fine?pos/36:times[pos],running=player.running();
  const title=early?(running?'Pause countdown':'Resume countdown'):running?'Pause replay':pos===player.end()?'Restart replay':'Play replay';
  date.textContent=a.frame().settings.nightDate(t)+(player.model?' • Sim':early?' • Countdown':fine?' • By time':' • Replay');
  now.textContent=fine?timeOfDay(pos):nightClock(t);
  describe(when,(player.model?'Modelled count  •  ':'Election night  •  ')+a.frame().settings.dateTime(t)+'  •  Jump to a report');
  if(play.dataset.state!==title){
   play.dataset.state=title;
   play.replaceChildren(icon(running?'pause':'play',27,2.3));
   describe(play,title+' • Space');
  }
  speed.textContent=player.speed();
  speed.disabled=!!early;
  describe(speed,fine?player.speed()+' real time • Change speed':early?'Countdown in real time':'One report every '+player.delay()/1000+' seconds • Change speed');
  if(fine){
   const topic=a.current().county?'local':a.current().race?'race':'office';
   describe(back,'Previous '+topic+' update • '+timeOfDay(player.nextReport(-1))+' • Page Up');
   describe(next,'Next '+topic+' update • '+timeOfDay(player.nextReport(1))+' • Page Down');
  }else describe(next,early?'Go to the first poll closing • Page Down':'Next report • Page Down');
  control.value=String(pos);
  control.setAttribute('aria-valuetext',fine?a.frame().settings.nightDate(t)+' • '+timeOfDay(pos):early?'Before polls close • '+a.frame().settings.dateTime(t):a.frame().settings.dateTime(t)+' • Report '+(pos+1)+' of '+times.length);
  field.style.setProperty('--elapsed26',(100*pos/player.end())+'%');
  back.disabled=!pos;next.disabled=pos===player.end();
  bar.classList.toggle('playing26',running);
 };
 bar.syncReplay();
 return bar;
}
module.exports={replayControl,playback};
