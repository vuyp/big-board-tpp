'use strict';
const {clock}=require('./results');
const {day}=require('./sim-feed');
// Only the private copy from the Results tab is played. Never press the
// game's speed, advance-primary or calculate buttons from this controller.
function simPlayback(model){
 return ({current,apply,held,reveal,close,redraw,fail})=>{
  const times=model.stops,end=()=>times.length-1;
  let pos=Math.max(0,times.indexOf(current().t)),playing=false,id=0,exact=false,rate=1,dead=false;
  const waits=[4200,2100,1050,525,265,136],labels=['½×','1×','2×','4×','8×','16×'];
  const active=()=>pos<end();
  const delay=()=>waits[rate];
  const stop=()=>{playing=false;clearTimeout(id);id=0};
  function next(){
   if(exact||times[pos]<1000)return pos+1;
   // Late reports stretch over several weeks. Play fewer stops by default,
   // while keeping every individual batch addressable on the timeline.
   const limit=times[pos]+(times[pos]<3000?100:times[pos]<7900?400:1200);
   let n=pos+1;
   while(n<end()&&times[n]<limit)n++;
   return n;
  }
  function schedule(retry=false){
   clearTimeout(id);
   if(!playing||dead||!active())return;
   id=setTimeout(()=>{
    if(dead||!playing)return;
    if(document.hidden||held()){schedule(true);return}
    move(next(),true,false);
   },retry?200:delay());
  }
  function move(index,run=false,showing=true){
   if(dead)return;
   const old=pos;
   stop();pos=Math.max(0,Math.min(end(),Math.round(index)||0));
   playing=run&&active();
   try{apply(model.frame(times[pos]),(old===end())!==!active())}catch(e){stop();fail(e);return}
   if(showing)reveal(5600);
   schedule();
  }
  function jump(index){close();move(index)}
  function step(dir){jump(pos+dir)}
  function toggle(){
   if(dead)return;
   if(!active()){close();move(0,true);return}
   if(playing)stop();
   else{playing=true;schedule()}
   redraw();reveal(4400);
  }
  function go(){close();if(!active())move(0);else reveal(6500)}
  function changeRate(){rate=(rate+1)%waits.length;redraw();reveal(4200);schedule()}
  function switchMode(){exact=!exact;redraw();reveal(4200)}
  function finish(){jump(end())}
  return {model:true,available:()=>true,active,pre:()=>0,detailed:()=>false,go,toggle,show:move,finish,
   jump,mark:jump,index:()=>pos,marks:()=>times,end,stop,running:()=>playing,step,delay,
   speed:()=>labels[rate],changeRate,switchMode,every:()=>exact,dispose(){dead=true;stop()}};
 };
}
function ticks(times){
 const result=[];
 for(const [i,word] of [[0,'6 PM'],[1000,'4 AM'],[3000,'Day 3'],[8200,'Day 5']]){
  const j=times.findIndex(t=>t>=i);
  if(j<0||j>times.length*.86||j-(result.at(-1)?.[0]??-1e5)<times.length*.164)continue;
  result.push([j,i>1000?day(times[j]):word]);
 }
 return [...result,[times.length-1,'Final']];
}
function chronology(body,v,a,{title,note,row,tag,chip,stat,div}){
 const f=v.frame,{timed,done}=f.settings.simulator,p=a.replay;
 if(!timed){
  body.append(title('Presidential primary'),
   row('Delegate tracker',f.races.length+' contests completed',tag('N'),()=>a.panel('nomination')),
   row('Explore the vote',null,tag('Shift+E'),()=>a.panel('voters')));
  return;
 }
 const t=f.t,marks=p.marks(),n=p.index(),running=p.running();
 const label=done?'Final results':clock(t);
 body.append(div('stat-grid',stat('Simulator  •  '+day(t),label),stat('States and D.C.',f.races.filter(r=>r.win).length+' / '+f.races.length)),
  row(done?'Watch election night':running?'Pause':'Play','Modeled count',tag('Space'),p.toggle));
 if(done)body.append(row('Explore the vote',null,tag('Shift+E'),()=>a.panel('voters')));
 else body.append(row('Show final totals',null,tag('End'),p.finish));
 body.append(row('Race calls',null,tag('Shift+C'),()=>a.panel('calls')),
  row('Playback speed',p.delay()/1000+' seconds between stops',tag(p.speed()),p.changeRate),
  row(p.every()?'Every report':'Condensed late count',null,tag('Shift+T'),p.switchMode),
  title('Jump to a report'));
 const grid=div('step-grid26 sim-grid26');
 const visited=new Set();
 for(const m of [0,60,90,120,150,180,210,240,270,300,330,360,420,480,540,600,840,1080,1440,1800,3000,4440,5880,7320,8760,10200,13080,17400,22680,31320,39960]){
  const idx=marks.findIndex(x=>x*.6+1e-6>=m);
  if(idx<0||visited.has(idx))continue;
  visited.add(idx);
  const stamp=clock(marks[idx]).replace(' ET','').replace(':00','');
  const short=m>600?day(marks[idx]):stamp;
  const b=chip(idx===p.end()?'Final':short,()=>p.jump(idx),idx===n);
  b.title=day(marks[idx])+' • '+stamp+' ET';b.setAttribute('aria-label',b.title);grid.append(b);
 }
 body.append(grid);
}
module.exports={simPlayback,chronology,ticks};
