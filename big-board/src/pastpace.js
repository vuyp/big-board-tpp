'use strict';
/*
 * Keep observed D / R / total samples for the two most recent finished
 * elections for each seat. The cache lives for one campaign session.
 * A redrawn seat, a partial county and a primary never inherit a trace.
 */
const {sum}=require('./results');
const {countyKey}=require('./names');
const labels={president:'President',usSenate:'Senate',governor:'Governor',usHouse:'House'};
function qualifies(r){
 if(!r||r.party||r.rankedRound||r.extra||!r.state)return false;
 if(r.type==='usHouse')return !!r.planKey&&r.district>0;
 return r.district==null;
}
function sample(series,when,values,di,ri,base){
 if(!values||values.length<=Math.max(di,ri))return;
 const n=sum(values);
 if(n<=0)return;
 const a=values[di],b=values[ri],last=series.at(-1);
 if(last&&a===last[1]&&b===last[2]&&n===last[3])return;
 series.push([Math.round((when+base)*60)/100,a,b,n]);
}
function times(r,t){
 const marks=[];
 for(let i=Math.max(0,Math.floor((r.start||0)*.6/5));i*5/.6<t;i++)marks.push(Math.floor(i*5/.6));
 marks.push(t);
 return marks;
}
// Populate county charts in small slices. Work is queued only once the
// race is complete. Drop the snapshot closure as soon as its last row is read.
function localJob(f,r,entry,marks,di,ri){
 const areas=new Map();
 const index=new Map();
 let pos=0;
 return ()=>{
  const t=marks[pos++],rows=f.settings.localSnapshot(r,t);
  if(!rows?.length)return true;
  for(const [name,values]of rows){
   let group=index.get(name);
   if(!group){
    const id=countyKey(r.state,name);
    group={id,name,data:[]};
    if(areas.has(id))return true;
    index.set(name,group);areas.set(id,group);
   }
   sample(group.data,t,values,di,ri,f.base||0);
  }
  if(pos<marks.length)return false;
  const last=rows.filter(q=>sum(q[1])>0);
  // Verify the final county table against the completed race, including
  // third parties. Never use unrelated whole-state totals as a substitute.
  for(const c of r.cs)if(sum(last,q=>q[1][c.i])!==c.v)return true;
  for(const [name,values]of last){
   const {id,data}=index.get(name);
   if(data.at(-1)?.[3]!==sum(values)||data.length<2)areas.delete(id);
  }
  entry.areas=areas;return true;
 };
}
function priorPace(){
 let lastYear=0,timer=0;
 const sets=new Map(),races=[],queue=[],seen=new Set();
 function drain(){
  timer=0;
  const end=performance.now()+4;
  while(races.length||queue.length){
   // Sample one completed race at a time. Prioritize the race charts over
   // their county details so a skip doesn't hold up the final results.
   if(races.length){
    const {f,r,type}=races.shift();
    try{sampleRace(f,r,type)}catch{}
   }else try{if(queue[0]())queue.shift()}catch{queue.shift()}
   if(performance.now()>=end)break;
  }
  if(races.length||queue.length)timer=setTimeout(drain,races.length?4:20);
 }
 function clear(){clearTimeout(timer);timer=0;queue.length=0;races.length=0;sets.clear();seen.clear();lastYear=0}
 const key=(state,type,district)=>state+'|'+type+(type==='usHouse'?'|'+district:'');
 function sampleRace(f,r,type){
  const id=key(r.state,type,r.district);
  const list=sets.get(id)||[];
  if(list.some(b=>b.year===f.year))return;
  const d=r.cs.filter(c=>c.party==='D'),g=r.cs.filter(c=>c.party==='R');
  if(d.length!==1||g.length!==1)return;
  const last=f.settings.countAt(r,f.t);
  if(!last||last.values.some((v,i)=>r.cs[i]?.v!==v))return;
  const data=[],marks=times(r,f.t),di=d[0].i,ri=g[0].i;
  for(const t of marks)sample(data,t,t===f.t?last.values:f.settings.countAt(r,t)?.values,di,ri,f.base||0);
  if(data.length<2||data.at(-1)[3]!==r.total)return;
  const entry={year:f.year,state:r.state,type,data,district:r.district,planKey:r.planKey};
  sets.set(id,[entry,...list].slice(0,2));
  if(type!=='usHouse'&&r.hasCounties&&f.settings.localSnapshot)queue.push(localJob(f,r,entry,marks,di,ri));
 }
 function remember(f){
  if(!f?.settings?.countAt||f.mode!=='desk'||!f.year||!Number.isFinite(+f.year))return;
  if(f.year<lastYear)clear();
  if(f.year!==lastYear)seen.clear();
  lastYear=+f.year;
  for(const type of Object.keys(labels)){
   const contests=f.groups.get(type);
   if(!contests)continue;
   for(const r of contests){
    if(!r.done||seen.has(r.id)||!qualifies(r)||!r.total||r.stage!=='general')continue;
    seen.add(r.id);
    races.push({f,r,type});
   }
  }
  if(races.length&&!timer)timer=setTimeout(drain,15);
 }
 function read(r,year,base=0,area=null){
  if(!qualifies(r)||area&&(r.type==='usHouse'||area.part||area.unmapped||area.parent))return [];
  const result=[];
  const types=r.type==='usHouse'?['usHouse']:new Set(['president',r.type,'governor','usSenate']);
  for(const kind of types){
   const prior=sets.get(key(r.state,kind,r.district))?.find(x=>x.year<year&&
     (!x.planKey||x.planKey===r.planKey)&&(!area||x.areas?.get(area.id)?.name===area.name));
   if(!prior)continue;
   const row=area?prior.areas.get(area.id):prior;
   if(!row?.data?.length)continue;
   result.push({year:prior.year,type:prior.type,state:prior.state,data:row.data,place:area?.name,
    id:['campaign',prior.year,kind,prior.state,prior.district||'',area?.id||''].join(':'),prior:true,campaign:true,offset:base,
    title:prior.year+' '+labels[kind],start:Math.max(0,row.data[0][0]/.6-base)});
  }
  return result;
 }
 return {remember,clear,read};
}
module.exports={priorPace};
