'use strict';
const {names,countyKey}=require('./names');
const {centroid}=require('./alignment');
const {states}=require('../data/usa.json');
const path=require('path');
const fs=require('fs');
// Calling a map producer for every state on the UI thread is costly. Generate
// only maps for saved, existing district plans. Never request new districting.
function districtAtlas(get,dd,redraw){
 const cache=new Map(),miss=new Set(),queue=new Set(),tried=new Map();
 let inArchive=null,historyCache=new WeakMap();
 const records=()=>inArchive||get('nationStats')?._executiveGlobalModData?.['decision-desk']?.districts?.states;
 const pool=new Set(),pending=new Set();
 // Plan.parts is zero-based. Read county membership directly from the
 // current or archived plan. Never infer membership from a vote color.
 const membership=new Map();
 function areas(s){
  const plan=records()?.[s]?.plan,parts=plan?.parts;
  if(!parts?.length||!Number.isInteger(plan.n))return null;
  const prior=membership.get(s);
  if(prior?.source===parts)return prior;
  const rows=records()?.[s]?.names?.map(name=>({name}))||get(s.toLowerCase()+'Stats')?.counties;
  if(!Array.isArray(rows)||rows.length!==parts.length)return null;
  const byName=new Map(),bySeat=new Map();
  for(const [i,area]of parts.entries()){
   const whole=Number.isInteger(area);
   const districts=whole?[area]:Array.isArray(area)?area.map(z=>z?.[0]):[];
   if(!districts.length||districts.some(n=>!Number.isInteger(n)||n<0||n>=plan.n))continue;
   const name=rows[i]?.name;
   if(!name)continue;
   const id=countyKey(s,name);
   if(byName.has(id)){byName.set(id,null);continue}
   const row={name,id,whole,seat:whole?area+1:null,seats:Array.from(new Set(districts),n=>n+1),unit:i};
   byName.set(id,row);
   for(const n of new Set(districts)){
    if(!bySeat.has(n+1))bySeat.set(n+1,[]);
    bySeat.get(n+1).push(row);
   }
  }
  const value={source:parts,byName,bySeat};membership.set(s,value);
  return value;
 }
 // A saved plan is often reused across elections. The map also depends on
 // the previous plan, population and map key. A plan can be edited in place,
 // so object identity by itself isn't enough to safely reuse its geometry.
 function signature(s,record){
  try{
   const {plan,spec,key,prev}=record;
   return JSON.stringify([s,key,plan.n,plan.assign,spec,plan.census,prev?.n,prev?.assign,prev?.spec]);
  }catch{return null}
 }
 let total=0,started=false,building=false,closed=false,reader=null;
 const kill=slot=>{
  clearTimeout(slot.timer);
  slot.worker.onmessage=slot.worker.onerror=null;
  slot.worker.terminate();
  pool.delete(slot);
  if(slot.state){pending.delete(slot.state);slot.state=null}
 };
 function finish(){
  for(const slot of pool)kill(slot);
  queue.clear();pending.clear();building=false;
 }
 function complete(){
  if(!building)return;
  finish();redraw?.(null,true);
 }
 const flush=()=>{finish();membership.clear();cache.clear();miss.clear();tried.clear();started=false;closed=false;reader=null;inArchive=null;total=0};
 function close(){closed=true;finish()}
 function expired(slot){
  if(!pool.has(slot)||closed)return;
  const state=slot.state;
  if(state)miss.add(state);
  kill(slot);
  if(!pool.size)complete();else if(state)redraw?.(state,false);
 }
 function prepare(state,rec){
    if(!rec||!reader)return null;
    const stats=get(state.toLowerCase()+'Stats');
    const {plan,spec,key,prev}=rec||{};
    if(!plan?.assign||!spec||!rec.names?.length&&!stats?.counties?.length||plan.n<2)return null;
    const text=reader.countyFile(state);if(!text)return null;
    const regions=require('../data/'+state+'.json');
    const targets=new Map(regions.map(c=>[c.k,centroid(c.d)]));
    const labels=rec.names||stats.counties.map(c=>String(c.name));
    const centers=Object.fromEntries(labels.map(n=>[n,targets.get(countyKey(state,n))]));
    let boxes;
    if(state==='HI'){
     boxes={};
     for(const label of labels){
      // The local plan groups Kalawao with Maui. Both shapes contribute
      // to the same control point, with the larger island taking precedence.
      const shapes=regions.filter(r=>r.k===countyKey(state,label));
      if(!shapes.length)continue;
      centers[label]=centroid(shapes.map(s=>s.d).join(''));
      const right=Math.max(...shapes.map(s=>s.b[0]+s.b[2])),bottom=Math.max(...shapes.map(s=>s.b[1]+s.b[3]));
      const x=Math.min(...shapes.map(s=>s.b[0])),y=Math.min(...shapes.map(s=>s.b[1]));
      boxes[label]=[x,y,right-x,bottom-y];
     }
    }
    return {state,text,key,boxes,parts:plan.parts,spec:{pops:spec.pops,cells:spec.cells,seats:spec.seats,v:spec.v},
     n:plan.n,assign:plan.assign,names:labels,keys:labels.map(name=>countyKey(state,name)),bounds:states[state].b,centers,
     previous:prev?.assign&&prev.assign!==plan.assign?{assign:prev.assign,n:prev.n,
      census:plan.census||spec.pops,spec:prev.spec&&JSON.stringify(prev.spec)!==JSON.stringify(spec)?prev.spec:null}:null};
 }
 function kick(slot){
  clearTimeout(slot.timer);
  if(closed||slot.state||!pool.has(slot))return;
  const worker=slot.worker;
  while(queue.size){
   const state=queue.values().next().value;
   queue.delete(state);
   if(!names[state]||cache.has(state))continue;
   try{
    const rec=records()?.[state];
    const payload=prepare(state,rec);
    if(!payload)continue;
    const plan=rec.plan;
    worker.postMessage(payload);
    pending.add(state);slot.state=state;slot.plan=plan;slot.signature=signature(state,rec);
    slot.timer=setTimeout(()=>expired(slot),14000);
    return;
   }catch{miss.add(state)}
  }
  kill(slot);if(!pool.size)complete();
 }
 // Each background worker handles one complete saved plan at a time.
 // Keep the queue in the view so the next slot can pick up a selected
 // state immediately. Terminate all workers on reset or game change.
 function launch(url,number){
  const worker=new window.Worker(url,{name:'Big Board maps '+number});
  const slot={worker,state:null,timer:0};
  pool.add(slot);
  worker.onerror=e=>{e.preventDefault();expired(slot)};
  worker.onmessage=({data})=>{
   if(!pool.has(slot)||closed)return;
   if(data.unsupported){expired(slot);return}
   if(data.ready){kick(slot);return}
   if(!slot.state||data.state!==slot.state)return;
   pending.delete(slot.state);slot.state=null;
   if(data.view?.districts?.length){
    cache.set(data.state,data.view);
    if(slot.plan&&slot.signature)historyCache.set(slot.plan,{signature:slot.signature,view:data.view});
   }else miss.add(data.state);
   kick(slot);
   if(building)redraw?.(data.state,false);
  };
  slot.timer=setTimeout(()=>expired(slot),7000);
 }
 function start(rows,historical=null){
  if(closed||started)return;
  inArchive=historical;
  if(!dd()?.atlas||!records())return;
  try{
   const folder=path.resolve(__dirname,'..');
   const file=path.join(folder,'src','lines-worker.js');
   const dep=path.resolve(folder,'..','decision-desk');
   if(!fs.existsSync(file)||!fs.existsSync(path.join(dep,'src','game','mapdata.js')))return;
   if(!/^[a-zA-Z0-9 _.-]+$/.test(path.basename(folder)))return;
   reader=dd().mapdata||require(path.join(dep,'src','game','mapdata.js'));
   if(!reader.available())return;
   const codes=[...new Set(rows.filter(r=>r.district!=null&&records()[r.state]?.plan?.n>1).map(r=>r.state))];
   if(!codes.length)return;
   started=true;
   total=codes.length;
   for(const s of codes){
    const record=records()[s],prior=record?.plan&&historyCache.get(record.plan);
    if(prior&&prior.signature===signature(s,record))cache.set(s,prior.view);
   }
   if(codes.every(s=>cache.has(s)))return;
   const priority=get('stateStats')?.id;
   codes.sort((a,b)=>Number(b===priority)-Number(a===priority)||records()[b].plan.n-records()[a].plan.n);
   for(const state of codes)if(!cache.has(state))queue.add(state);
   const url=new window.URL('modFiles/'+encodeURIComponent(path.basename(folder))+'/src/lines-worker.js',document.baseURI);
   const cpu=window.navigator?.hardwareConcurrency||2;
   const cap=window.navigator?.deviceMemory<=2?1:cpu>=12?4:cpu>=8?3:cpu>=4?2:1;
   building=true;
   for(let i=0;i<Math.min(cap,queue.size);i++){
    try{launch(url,i+1)}catch{break}
   }
   if(!pool.size)finish();
  }catch{finish()}
 }
 function view(state){
  if(cache.has(state))return cache.get(state);
  if(building&&(queue.has(state)||pending.has(state))){
   if(queue.has(state)){
    const remaining=[...queue];queue.clear();queue.add(state);remaining.forEach(s=>queue.add(s));
   }
   return null;
  }
  if(!names[state])return null;
  const rec=records()?.[state],token=rec&&signature(state,rec);
  if(rec&&token&&tried.get(state)!==token&&reader?.available()){
   // Retry once on demand after a worker timeout, module URL failure or
   // a map which only became available after the opening frame.
   tried.set(state,token);
   try{
    const payload=prepare(state,rec);
    if(payload){
     const modBase=path.resolve(__dirname,'../../decision-desk/src');
     const mod=file=>require(path.join(modBase,file));
     const data=require('./plan-shapes').build(payload,{alignment:require('./alignment'),
      util:mod('util/rng.js'),svg:mod('engine/geo/svg.js'),mesh:mod('engine/geo/mesh.js'),layout:mod('engine/districts/layout.js')});
     if(data?.districts?.length){
      cache.set(state,data);miss.delete(state);historyCache.set(rec.plan,{signature:token,view:data});
      return data;
     }
    }
   }catch{}
  }
  if(inArchive||miss.has(state)&&!rec)return null;
  const atlas=dd()?.atlas;
  // Compatible stand-by for prior Decision Desk versions with a settled map.
  try{
   if(!atlas?.settled?.(state))return null;
   const data=atlas.view(state);
   if(data?.districts?.length){cache.set(state,data);return data}
  }catch{}
  miss.add(state);return null;
 }
 return {start,started:()=>started,view,reset:flush,forget:()=>{historyCache=new WeakMap()},close,read:s=>cache.get(s),busy:()=>building,waiting:s=>building&&(pending.has(s)||queue.has(s)),count:()=>cache.size,countySeat:(s,id)=>areas(s)?.byName.get(id)?.seat??null,countySeats:(s,id)=>areas(s)?.byName.get(id)?.seats||[],areasOf:(s,n)=>areas(s)?.bySeat.get(+n)||[],seatCount:s=>records()?.[s]?.plan?.n??null,progress:()=>[cache.size,total]};
}
module.exports={districtAtlas};