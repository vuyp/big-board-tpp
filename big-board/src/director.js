'use strict';
// Optional automatic cutaways. Queue identities only. Resolve the candidate,
// votes, party and portrait from the current public view at every display.
const {projectionItems}=require('./wall');
const {second}=require('./plaza');
const signature=q=>q.house?q.house.side:JSON.stringify([q.r.win.i,q.r.win.name,q.r.win.party]);
const admissible=r=>!!(r?.win&&!r.unopposed&&!r.november&&!r.party&&!r.interrupted&&!r.multi&&!r.advancing?.length&&r.status!=='runoff');
function decisions(v){
 const hot=new Set((v.watch||[]).map(r=>r.id));
 const eligible=projectionItems(v).filter(q=>q.house||q.nation||admissible(q.r));
 for(const r of v.watch||[])if(r.type!==v.type&&admissible(r))eligible.push({r,id:r.id,type:r.type});
 const choices=new Map();
 for(const q of eligible){
  const selected=q.r?.id&&v.race?.id===q.r.id&&!v.overview,tracked=hot.has(q.id);
  if(!q.house&&!q.nation&&!tracked&&hot.size)continue;
  const rank=q.house||q.nation?100:tracked?85:selected?78:q.r.gain?66:q.r.battleground?57:q.r.type==='usHouse'?25:46;
  choices.set(q.id,{q,sig:signature(q),rank});
 }
 return choices;
}
function director(env){
 const now=env.now||(()=>performance.now());
 const arm=env.arm||((fn,ms)=>setTimeout(fn,ms)),cancel=env.cancel||(x=>clearTimeout(x));
 let live=null,observed=new Map(),scope=null,stamp=-Infinity,waiting=[],timer=null,next=0,lastMove=-Infinity;
 const valid=item=>item&&observed.get(item.id)?.sig===item.sig;
 function stop(){
  if(timer!=null){cancel(timer);timer=null}
 }
 function schedule(ms){
  stop();timer=arm(()=>{timer=null;run()},Math.max(1,Math.ceil(ms)));
 }
 function dismiss(){
  if(live){stop();live=null;next=now()+10500}
  if(waiting.length)schedule(Math.max(25,next-now()));
 }
 function hide(){
  if(!live)return;
  dismiss();env.close();
 }
 function clear(closing=false){
  waiting=[];scope=null;observed.clear();next=0;
  if(closing&&live)hide();
  stop();live=null;
 }
 function run(){
  const t=now();
  if(live){
   if(!valid(live)){hide();return}
   if(env.held()){
    if(live.retract){live.retract=false;env.repaint()}
    schedule(350);return;
   }
   const q=observed.get(live.id).q;
   if(live.layout==='winner'&&second(q)){
    if(env.graphicMotion?.()&&!live.retract){
     live.retract=true;env.repaint();schedule(690);return;
    }
    live.retract=false;live.layout='votes';env.repaint();schedule(4900);return;
   }
   hide();return;
  }
  waiting=waiting.filter(p=>valid(p)&&t-p.date<45000);
  if(!waiting.length)return;
  const free=Math.max(lastMove+2700,next);
  if(free>t){schedule(free-t);return}
  if(env.blocked()||env.held()){schedule(540);return}
  live={...waiting.shift(),layout:'winner'};
  env.open(live.id);
  if(live)schedule(env.graphicMotion?.()&&second(observed.get(live.id)?.q)?5960:6650);
 }
 function update(v,enabled){
  const f=v.frame;
  if(!enabled||!v.newLook||v.primary||v.road||f.mode==='archive'){
   if(scope!==null||live)clear(true);return;
  }
  const key=[v.type,f.mode,f.year,f.week,!!f.settings.runoff,f.settings.asReported!=null,(v.watch||[]).map(r=>r.id).sort().join('|')].join('/');
  const nextSet=decisions(v);
  // No retrospective cuts on activation, a change of office, rewind,
  // edited watch list, new election or a large manual jump through time.
  if(scope!==key||stamp>f.t||f.t-stamp>152){
   clear(true);scope=key;observed=nextSet;stamp=f.t;return;
  }
  const previous=observed;
  observed=nextSet;stamp=f.t;
  waiting=waiting.filter(valid);
  if(live&&!valid(live))hide();
  const t=now();
  for(const [id,{sig,rank}] of nextSet){
   if(previous.get(id)?.sig===sig)continue;
   waiting.push({id,sig,rank,date:t});
  }
  waiting.sort((a,b)=>b.rank-a.rank||b.date-a.date);
  if(waiting.length>5)waiting.length=5;
  if(!live&&waiting.length&&timer==null)schedule(Math.max(320,next-t));
 }
 function hold(){
  if(!live)return null;
  const layout=live.layout;
  dismiss();
  return layout;
 }
 return {update,dismiss,hold,current:()=>live,interaction:()=>{lastMove=now()},dispose:()=>clear(false)};
}
module.exports={director,decisions};
