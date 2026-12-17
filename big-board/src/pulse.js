'use strict';
// Time series taken only from the current frame and earlier public returns.
const {sum,limit,clock}=require('./results');
const {countyKey,shortCounty}=require('./names');
const {div,span,svg,flexText,button,fmt,clip}=require('./ui');
const {selectWatch,sideHeading,shortOffice}=require('./raceview');
const {hue,tone}=require('./look');

function trend(f,r){
 const prev=f.settings.lookback;
 if(!r||!prev||r.rankedRound||!r.total||r.cs.length<2)return null;
 const d=r.cs.find(c=>c.party==='D'),g=r.cs.find(c=>c.party==='R');
 const left=d&&g?d:r.sorted[0],right=d&&g?g:r.sorted[1];
 const top=f.t,early=Math.max(0,Math.min(top,r.start||0));
 const sample=Math.max(1,Math.ceil((top-early)/140));
 const points=[];
 const record=(values,t,counted,unknown=false)=>{
  if(!values)return;
  const n=sum(values);
  if(!n)return;
  const m=100*(values[left.i]-values[right.i])/n;
  const y=Number.isFinite(counted)?limit(counted):limit(n/r.total*(r.done?1:r.counted));
  const p=points.at(-1);if(p&&p.n===n&&p.m===m&&p.y===y)return;
  let i=values.indexOf(Math.max(...values));
  if(values.lastIndexOf(values[i])!==i)i=-1;
  points.push({m,y,n,t,i,unknown});
 };
 if(f.settings.replay||f.settings.simulator?.timed){
  for(const t of f.settings.marks){
   if(t>=top)break;
   const snapshot=f.settings.countAt(r,t);
   if(snapshot)record(snapshot.values,t,snapshot.counted,snapshot.unknownPct);
  }
 }else for(let t=early;t<top;t+=sample){
  const snapshot=f.settings.countAt?.(r,t);
  if(snapshot)record(snapshot.values,t,snapshot.counted);
  else record(prev(r,null,(top-t)*.6),t);
 }
 record(r.cs.map(c=>c.v),top,r.done?1:r.counted,r.unknownPct);
 const peak=points.reduce((max,p)=>p.y>=.01||p.unknown?Math.max(max,Math.abs(p.m)):max,20);
 const axis=Math.min(100,Math.ceil(peak/20)*20);
 return {left,right,points,axis};
}
function scaleVotes(n){
 if(n<10000)return fmt(n);
 const power=n>=1e6?1e6:1000;
 return String(+((n/power).toFixed(power===1e6?2:1)))+(power===1e6?'M':'K');
}
function chart(t,r){
 const {left,right,points,axis}=t;
 if(!points.length)return null;
 const raw=r.unknownPct||points.some(p=>p.unknown);
 const top=raw?Math.max(...points.map(p=>p.n),1):1;
 const quantum=10**Math.max(0,Math.floor(Math.log10(top))-1);
 const height=4*quantum*Math.ceil(top/(4*quantum));
 const pct=p=>raw?p.n/height:p.y;
 const a=svg('svg',{viewBox:'0 0 452 251',class:'trace26',role:'img','aria-label':(raw?'Reported votes':'Percent in')+' by margin. '+left.name+' on the left, '+right.name+' on the right.'});
 const box=(x,y,w,h,fill)=>svg('rect',{x,y,width:w,height:h,fill});
 const line=(x1,x2,y1,y2,dash,color='#b4bccc')=>svg('line',{x1,x2,y1,y2,stroke:color,'stroke-width':1.3,'stroke-dasharray':dash?'4 5':'none'});
 const text=(x,y,s,anchor='middle',fill='#f0f3fa',size=16)=>svg('text',{x,y,'text-anchor':anchor,fill,'font-size':size,'font-family':'BBCond, sans-serif','font-weight':800},String(s));
 const side=c=>r.party?c.last.slice(0,3):c.party;
 const x=val=>247-184*clip(val/axis,-1,1),y=f=>211-f*193;
 const dark=c=>r.party?tone(c,r.party)+'66':c.party==='D'?'#16446a':c.party==='R'?'#673338':'#40495c';
 a.append(box(63,18,184,193,dark(left)),box(247,18,184,193,dark(right)));
 for(const k of [0,.25,.5,.75,1])a.append(line(63,431,y(k),y(k),true),text(54,y(k)+6,raw?scaleVotes(height*k):Math.round(k*100)+'%','end'));
 for(const val of [axis,axis/2,0,-axis/2,-axis]){
  a.append(line(x(val),x(val),18,211,!!val));
  const label=val===0?'Even':side(val>0?left:right)+'+'+Math.abs(val);
  a.append(text(x(val),237,label,val===-axis?'end':val===axis?'start':'middle',val>0?'#88d1ff':val<0?'#ff9991':'#fff',19));
 }
 const d=points.map((q,i)=>(i?'L':'M')+x(q.m).toFixed(2)+','+y(pct(q)).toFixed(2)).join('');
 a.append(svg('path',{d,stroke:'#10182499','stroke-width':6.1,fill:'none','stroke-linejoin':'round'}),
  svg('path',{d,stroke:'#f5f7fa','stroke-width':3.5,fill:'none','stroke-linejoin':'round'}));
 const last=points.at(-1);
 a.append(svg('circle',{cx:x(last.m),cy:y(pct(last)),r:5.8,fill:'#ffce32',stroke:'#132132','stroke-width':1.3}));
 return a;
}

// Keep at most a handful of five-minute snapshots per race, only while
// a Pulse page is on the companion. Never reconstruct from a final result.
function summarize(race,q){
 const {delta}=q;
 const n=sum(delta),corrected=delta.some(x=>x<0);
 const best=race.cs.map(c=>({...c,v:delta[c.i]})).sort((a,b)=>b.v-a.v);
 const [lead,second]=best;
 const margin=second&&lead.v>second.v&&n>0&&!corrected?(lead.v-second.v)/n*100:0;
 return {...q,race,n,corrected,lead,margin};
}
function batchReader(){
 const snapshots=new Map();let run='';
 const reset=()=>{snapshots.clear();run=''};
 const read=(v,scope='watch')=>{
  const f=v.frame;
  if(!f.settings.localSnapshot)return {headlines:[],type:v.type,selected:[],focus:false};
  const field=scope==='senate';
  const focus=scope==='state'&&v.race?.hasCounties&&!v.overview;
  const type=field?'usSenate':focus?v.type:v.type==='usHouse'&&f.groups.get('usSenate')?.some(r=>r.hasCounties)?'usSenate':v.type;
  const source=(f.groups.get(type)||[]).filter(r=>r.hasCounties&&!r.november&&(!r.party||r.party===v.party)&&!r.rankedRound);
  const pool=focus?[v.race]:selectWatch(source,field?{...v,races:source,type}:v).slice(0,Math.min(16,Math.max(10,source.filter(r=>r.battleground).length)));
  const selected=field?require('./rotation').watchSelection(f,source,pool):pool;
  // The on-air batch watch includes Michigan in addition to the
  // fourteen seats on the two result pages. Keep those pages unchanged.
  if(field&&f.settings.midterms){
   const mi=source.find(r=>r.ref==='SEN-MI');
   if(mi&&!selected.includes(mi))selected.push(mi);
  }
  const id=[f.mode,f.year,f.week,v.party,type,scope,focus?v.race.id:''].join('|');
  if(id!==run){reset();run=id}
  const top=f.t,from=Math.max(0,top-25/.6);
  const clockMinutes=(top+f.base)*.6;
  const newest=Math.floor((clockMinutes-1e-6)/5)*5;
  const times=f.settings.replay?f.settings.marks.slice(-6).reverse():[top];
  if(!f.settings.replay)for(let minutes=newest;times.length<6;minutes-=5){
   const at=(minutes/.6)-f.base;
   if(at<=from){if(from<top)times.push(from);break}
   if(at<top)times.push(at);
  }
  const headlines=[];
  for(const race of selected){
   if(!race.total)continue;
   if(field&&f.settings.arrivals){
    for(const q of f.settings.arrivals(race,from))headlines.push(summarize(race,q));
    continue;
   }
   let cache=snapshots.get(race.id);
   if(!cache){cache=new Map();snapshots.set(race.id,cache)}
   const take=at=>{
    if(!cache.has(at))cache.set(at,new Map(f.settings.localSnapshot(race,at)||[]));
    return cache.get(at);
   };
   for(const t of cache.keys())if(!times.includes(t))cache.delete(t);
   const ids=f.settings.replay?new Map((f.settings.localSnapshot(race,top)||[]).map(q=>[q[0],q[2]])):null;
   for(let i=0;i+1<times.length;i++){
    const now=take(times[i]),old=take(times[i+1]);
    for(const [name,arr] of now){
     const before=old.get(name);
     if(!arr?.length||!before||before.length!==arr.length)continue;
     const delta=arr.map((n,j)=>n-before[j]);
     if(!delta.some(Boolean))continue;
     headlines.push(summarize(race,{id:ids?.get(name)||countyKey(race.state,name),name,when:times[i],since:times[i+1],delta}));
    }
   }
  }
  headlines.sort((a,b)=>b.when-a.when||Math.abs(b.n)-Math.abs(a.n)||a.name.localeCompare(b.name));
  return {headlines,focus,type,selected};
 };
 return {read,reset};
}
function televised(v){
 const shot=v.reading;
 if(!shot?.booths)return null;
 return shot.booths.flatMap(([state,time,name,id,party,margin,n])=>{
  const race=v.frame.groups.get('usSenate')?.find(r=>r.ref==='SEN-'+state);
  const lead=race?.cs.find(c=>c.party===party);
  if(!lead)return [];
  return [{name,id,lead,race,margin,n,when:v.frame.t,since:v.frame.t,
   seen:shot.position,tag:time?time+(time.startsWith('11')?' PM':' AM'):''}];
 });
}
function pulseBoard(v,a,change,monitor,field=false){
 const f=v.frame;
 const observed=field&&televised(v);
 const {headlines,focus,type}=observed?{headlines:observed,focus:false,type:'usSenate'}:monitor.read(v,field?'senate':v.state&&!v.overview?'state':'watch');
 const label=focus?v.state+' '+shortOffice(type):shortOffice(type)+' battlegrounds';
 const title=sideHeading(v,'Vote pulse watch',label,change);
 const head=div('batch-heading26',span('',focus?v.race?.region||'County':'County'),span('','Margin'),span('','New votes'));
 head.title=f.settings.replay?'Changes across the last five reports. Select a reporting area to inspect the count.':'Net new votes in five-minute intervals. The latest interval may be shorter.';
 const rows=div('scroll26 batch-list26');
 // The full interval stays available to the reader. On the monitor limit
 // the rendered portion to six pages during simultaneous poll closes.
 const groups=new Map();
 let count=0;
 for(const line of headlines){
  if(field&&count>=48)break;
  if(!groups.has(line.when))groups.set(line.when,[]);
  const list=groups.get(line.when);
  if(list.length<12){list.push(line);count++}
 }
 for(const list of groups.values()){
  for(const q of list){
   const wide=f.settings.replay&&q.when>=3000;
   const end=q.seen?q.tag:q.exact?f.settings.nightClock(q.when).replace(' ET',''):wide?f.settings.nightDate(q.when):clock(q.when,f.base).replace(' ET','');
   const begin=wide?f.settings.dateTime(q.since):clock(q.since,f.base).replace(' ET','');
   const longName=q.name+', '+q.race.state+' • '+(q.seen?'NBC '+q.seen+' • '+q.tag:q.exact?f.settings.nightClock(q.when):begin+' – '+(wide?f.settings.dateTime(q.when):end+' ET'));
   const label=shortCounty(q.name).replace(/ Co$/i,'');
   const prefix=q.race.party?q.lead.last.slice(0,3):q.lead.party;
   const tag=q.corrected?'Revision':q.margin?prefix+'+'+q.margin.toFixed(1):q.race.cs.length===1?'Solo':'Even';
   const margin=flexText(tag,'batch-gap26 center');
   margin.style.setProperty('--party',q.corrected||!q.margin?'#656f82':tone(q.lead,q.race.party));
   const labelItem=div('batch-place26',end?span('time-batch26',end):null,flexText((focus||field?'':q.race.state+' • ')+label,'name-batch26'));
   const go=()=>{
    const race=a.frame().races.find(r=>r.id===q.race.id);if(!race)return;
    if(q.seen)delete a.session.referenceShot;
    a.choose(race,q.id);
   };
   const item=button('batch26',longName+' • '+tag+' • '+fmt(Math.abs(q.n))+(q.corrected?' net vote revision':' new votes'),go,field?span('batch-state26',q.race.state):null,labelItem,margin,
    flexText((q.n<0?'−':q.n>0?'+':'')+fmt(Math.abs(q.n)),'new-votes26'));
   item.dataset.batch=q.race.id+'|'+q.id;rows.append(item);
  }
 }
 if(!rows.childElementCount)rows.append(div('batch-empty26',span('','No recent batches'),span('',f.settings.replay&&!(field&&f.settings.arrivals)?'Last five reports':'Last 25 minutes')));
 if(field){
  const receipt=observed?button('batch-ref26','On-air vote batches. Use the public reports for this time.',()=>{
   delete a.session.referenceShot;a.render();
  },span('','NBC  •  '+v.reading.position),span('','Public count  ›')):null;
  return div('pack26 pulse26 field26',title,rows,receipt);
 }
 return div('pack26 pulse26',title,head,rows);
}
module.exports={batchReader,pulseBoard,trend,chart,scaleVotes};
