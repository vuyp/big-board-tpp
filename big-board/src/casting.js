'use strict';
// Roles in the original, fictional photo sheets. Every position is a separate
// bust with a clear margin. Age, hair, spectacles (g) and facial hair (f)
// follow the brief, adjusted where the final portrait differed.
// k dark, b brown, d blond, r red, s salt and pepper, w white/grey, n bald.
const profiles=[
 ['01','M','E','31b 36r 35dg 37k 41bf 38bg 44b 46kg 42d 47b 48n 45bfg 55s 52bg 56w 54d 57ng 56bf 60w 58bg 61s 59wg 62s 58bf'],
 ['02','F','E','28b 34d 32r 38kg 36d 39bg 41b 42d 45kg 45b 46r 46bg 48k 50b 48dg 52r 54k 55bg 52d 56bg 58k 55d 57sg 59b'],
 ['03','M','E','49b - 53b 55k 54bg 57b 59d 58s 61wg 62s 60b 62w 64w 66rg 67sf 62w 68s 69wg 67s 69wf 72ng 73w 77w 82wg'],
 ['04','F','E','41d 45b 49k 52bg 54d 56b 59dg 62b 61w 60b 63d 64sg 65k 63s 66r 66sg 68w 64b 67s 69d 72w 73wg 75w 79wg'],
 ['05','M','B','27kgf 34kf 37kf 35kf 40k 41kg 42k 44kf 46n 48k 49kg 50k 54s 55k 55sgf 58nf 58s 60wfg 62sf 63ng 66w 68sf 73w 78wg'],
 ['06','F','B','28k 35k 37kg 39k 41b 42k 43k 45k 48k 47kg 49b 52kg 53k 55k 56k 58kg 57s 59k 60b 62k 65wg 66s 70w 77wg'],
 ['07','M','L','27k 32k 37b 38kg 40kf 42k 45kg 45k 46k 48k 50k 52k 52s 55s 55ng 58s 60k 57bf 61sg 63s 64w 66wf 69wg 77w'],
 ['08','F','L','28k 32k 36bg 38b 40k 42k 43b 45k 44kg 47b 49b 51k 52kg 53b 54k 57b 58k 60sg 59b 63b 65kg 67s 69wg 75s'],
 ['09','MMFF','A','27k 36kg 41k 47k 50k 52sg 54k 56k 59kg 62s 66w 73wg 28k 34b 42k 45kg 48k 52k 53b 55k 57k 62kg 65s 74wg'],
 ['10','MMFF','SWSW','32k 40kf 47kg 53k 58s 69w 32k 42kf 48kg 53k 60sf 68wg 30k 42kg 48k 54k 59b 66s 31k 38k 46kg 52b 57k 69s'],
 ['11','MFMF','NNXX','31k 40kg 48k 53k 59s 68sg 28k 38kg 45k 53k 59sg 70s 32k 39kf 44kgf 50k 58s 64wfg 31k 39bg 44k 51b 58bg 65s'],
 ['12','MMMF','E','26b 33d 39b 41bf 44b 47b 48r 50dg 51k 53b 54bf 55r 56k 56bg 57kf 58d 60s 64d 27b 35k 42dg 50b 54r 58k']
];
const roles=profiles.flatMap(([sheet,gender,cast,codes])=>codes.split(' ').flatMap((note,index)=>{
 if(note==='-')return [];
 const row=Math.floor(index/6);
 return [{sheet,index,id:sheet+'-'+index,gender:gender[row]||gender[0],cast:cast[row]||cast[0],
  age:+note.slice(0,2),hair:note[2],glasses:note.includes('g'),beard:note.includes('f')}];
}));
const {clean}=require('./names');
const frames=require('../data/studio-frames.json');
const people=new Map();
for(const r of roles){
 r.box=frames[r.sheet][r.index];
 const type=r.gender+r.cast;
 if(!people.has(type))people.set(type,[]);
 people.get(type).push(r);
}
// Use only the game's own fictional character design. There is no photo or
// name analysis. The archive of actual elections never passes through here.
const brief=new Map([
 ['EuroWhite','E'],['African','B'],['Hispanic','L'],['HispanicWhite','L'],
 ['Vietnamese','A'],['Chinese','A'],['Japanese','A'],['Korean','A'],['OtherAsian','A'],['Filipino','A'],
 ['Indian','S'],['Bangladeshi','S'],['Pakistani','S'],['MidEast','W'],['NativeAmerican','N'],['Mixed','X']
]);
function design(person){
 if(!Array.isArray(person)||!person[79]||!(person[2]>=18))return null;
 const choices=people.get(person[1]+brief.get(person[3]));
 if(!choices)return null;
 const [,h,,l]=String(person[79]).match(/^hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)$/)||[];
 let hair=!l?'':+l<11?'k':+l>=50?'d':+h<21?'r':'b';
 const age=Number(person[2]);
 if(person[178]?.hairAge!==false&&age>=54)hair=age>=64?'w':'s';
 return {choices,age,hair,glasses:person[106]>1,beard:person[104]>1};
}
function hash(s){
 let h=2166136261;
 for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);
 h=Math.imul(h^h>>>16,0x21f0aaad);
 h=Math.imul(h^h>>>15,0x735a2d97);
 return (h^h>>>15)>>>0;
}
const offices=require('./office-portraits');
const key=c=>String(c.person?.[111]??c.id??'')+'|'+clean(c.name)+'|'+offices.key(c);
function distance(d,r){
 const diff=Math.abs(d.age-r.age);
 const hair=r.hair===d.hair||!d.hair?0:
  r.hair==='s'&&'wkb'.includes(d.hair)||d.hair==='s'&&'wkb'.includes(r.hair)?3:
  'kb'.includes(d.hair)&&'kb'.includes(r.hair)?2:
  d.age>50&&r.hair==='n'?4:8;
 return diff*.81+Math.max(0,diff-11)*1.65+hair+(d.glasses!==r.glasses?10:0)+(d.beard!==r.beard?11:0);
}
function casting(feed){
 let index,version='',assigned,done,batches,office,adjacent,last=null,unique;
 function roster(f,archived){
  if(last===f)return;
  last=f;
  const {year,week,races}=f;
  const reset=[year,week,archived,races.length,races[0]?.id,races.at(-1)?.id,races[0]?.cs?.[0]?.id].join('|');
  if(reset===version)return;
  version=reset;
  index=new Map();assigned=new Map();done=new Set();batches=new Map();office=new Map();adjacent=new Map();unique=new Map();
  // Every opponent in the same contest must be visually distinct. Group
  // smaller races by state so opening the board doesn't resolve thousands
  // of character records. The draw order does not use votes or winners.
  function group(batch,contest,priority,state){
   const keys=[];
   for(const c of contest){
    if(!c?.name)continue;
    const id=key(c),name=clean(c.name);keys.push(id);
    if(!unique.has(name))unique.set(name,id);
    else if(unique.get(name)!==id)unique.set(name,null);
    if(!index.has(id)||priority<index.get(id).priority)index.set(id,{c,id,state,batch,priority,order:hash(id)});
    if(!adjacent.has(id))adjacent.set(id,new Set());
   }
   const stamp=keys.join(':');
   if(office.has(stamp))return;
   office.set(stamp,true);
   for(const id of keys)for(const other of keys)if(other!==id)adjacent.get(id).add(other);
  }
  for(const r of races){
   const i=({president:0,usSenate:1,governor:2,usHouse:3})[r.type]??4;
   group(i<3?'nation':r.state||'local',r.cs,i,r.state);
  }
  for(const side of Object.values(f.settings?.nomination||{}))for(const r of side)group('nation',r.cs,5,r.state);
  try{
   const leaders=f.settings?.leaders?.();
   if(leaders?.length)group('nation',leaders,6,null);
  }catch{}
  for(const row of index.values()){
   if(!batches.has(row.batch))batches.set(row.batch,[]);
   batches.get(row.batch).push(row);
  }
 }
 function choose(row,f,archived,used){
  const {id,c,state}=row;
  let data;
  try{data=design(feed.character(c,f.year,archived))}catch{return null}
  if(!data)return null;
  const taken=new Set();
  for(const other of adjacent.get(id)||[])if(assigned.get(other))taken.add(assigned.get(other));
  let low=Infinity,best=null;
  for(const r of data.choices){
   if(taken.has(r))continue;
   const n=used.get(r)||0;
   const inState=used.get(state+'-'+r.id)||0;
   const cost=distance(data,r)+hash(id+'@'+r.id)/4294967296*10+Math.min(36,n*18)+Math.min(27,inState*22);
   if(cost<low){low=cost;best=r}
  }
  if(best){
   used.set(best,(used.get(best)||0)+1);
   const place=state+'-'+best.id;
   used.set(place,(used.get(place)||0)+1);
  }
  return best;
 }
 function cast(batch,f,archived){
  if(!batch||done.has(batch))return;
  done.add(batch);
  const rows=batches.get(batch);
  if(!rows)return;
  const used=new Map();
  // Avoid reusing the state's highest-profile faces on the local ticket.
  if(batch!=='nation'){
   cast('nation',f,archived);
   for(const q of batches.get('nation')||[])if(!q.priority||q.state===batch){
    const r=assigned.get(q.id);if(r)used.set(batch+'-'+r.id,1);
   }
  }
  rows.sort((a,b)=>a.priority-b.priority||a.order-b.order||a.id.localeCompare(b.id));
  for(const row of rows)assigned.set(row.id,choose(row,f,archived,used));
 }
 function lookup(c,f,archived){
  if(!f||!c?.name||c.reference26||f.settings?.reference)return null;
  roster(f,archived);
  let id=key(c);
  if(!index.has(id)&&unique.get(clean(c.name))&&(c.id==null||c.role))id=unique.get(clean(c.name));
  if(!assigned.has(id)){
   const row=index.get(id);
   if(row)cast(row.batch,f,archived);
   else assigned.set(id,choose({id,c},f,archived,new Map()));
  }
  return assigned.get(id)||null;
 }
 function clear(){
  version='';last=index=assigned=batches=done=office=adjacent=unique=null;
 }
 return {lookup,clear};
}
module.exports={casting,roles,design};
