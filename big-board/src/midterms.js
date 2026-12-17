'use strict';
// Read-only, independently loaded reference. No code here can touch game state.
// Full counts are distinct from the two named choices in a local report.
const mi=require('./michigan');
const {names,office}=require('./names');
const {candidate,summarise,makeFrame}=require('./results');
// Preserve ballot spellings, including family names with a space. These
// splits apply only to this edition, never to a generated campaign name.
const ballotFamilies=[
 'Keisha Lance Bottoms','Debbie Wasserman Schultz','April McClain Delaney',
 'Kristen McDonald Rivet','Teresa Leger Fernandez','Marie Gluesenkamp Perez',
 'Sarah Trone Garriott','Darializa Avila Chevalier','Sarah Copeland Hanzas',
 'David Brock Smith'
];
const knownFamily=new Map(ballotFamilies.map(n=>[n,n.slice(n.indexOf(' ')+1)]));
function midtermFrame({row,local,history,years}){
 const source=require('../data/midterms.json');
 const atlas=require('../data/congress120.json');
 const regions=require('../data/areas26.json');
 const parts=require('../data/parts26.json');
 const realignment=require('../data/reline26.json');
 const earlier=require('../data/district-years.json');
 const newEngland=require('../data/newengland26.json');
 const states=require('../data/usa.json').states;
 const year=2026;
 const carried=Object.entries(source.hold).flatMap(([state,ps])=>ps.map(party=>({state,party,held:true})));
 const hold={D:0,R:0,I:0};for(const q of carried)hold[q.party]++;
 const races=[],byKey=new Map(),oldSeats=new Map();
 for(const [key,q] of Object.entries(source.contests)){
  const cs=q.v.map(([name,p,v,m,photo],i)=>({
   ...candidate({name,party:p,incumbent:!!(m&1)},i,v),rawParty:p,photo,reference26:true,referenceId:key
  }));
  for(const c of cs)if(knownFamily.has(c.name))c.last=knownFamily.get(c.name);
  const winners=cs.filter(c=>q.v[c.i][3]&2);
  const hasCounties=Object.keys(q.l).length>0;
  const r=summarise({
   id:'2026:'+key,ref:key,state:q.s,type:q.t,label:office(q.t),year,district:q.d??null,party:null,
   stage:'general',extra:!!q.special,cs,weight:1,hasCounties,done:true,start:0,counted:1,priorParty:q.p,
   status:winners.length?'called':q.reason?'runoff':'open',resultNote:q.reason||'',redrawn:!!realignment[key],former:realignment[key],
   hasTowns:!!q.towns,stateSource:q.stateSource,writes:q.writes,municipalSource:q.municipalSource,rcv:q.rcv||null,rule50:q.s==='ME'&&['usHouse','usSenate'].includes(q.t)||q.s==='AK'&&['usHouse','usSenate','governor'].includes(q.t),
   certified:q.status==='final',unopposed:!!q.unopposed,contestLabel:q.title,multi:winners.length>1?winners.map(c=>c.i):null,
   region:q.s==='AK'?'District':q.s==='CT'?'Region':q.s==='LA'?'Parish':'County'
  },winners[0]?.i);
  if(r.status==='runoff')r.advancing=r.sorted.slice(0,2).map(c=>c.i);
  if(r.type==='usHouse')r.parts={...parts[key],...newEngland.parts[key],...(r.state==='MI'?mi.michigan().parts[key]:null)};
  r.expected=r.total;r.gain=!!(r.win&&r.priorParty&&r.win.party!==r.priorParty);
  r.battleground=q.t==='usSenate'?['AK','FL','GA','IA','KS','ME','MI','MS','MT','NC','NE','NH','OH','SC','TX'].includes(q.s):
    q.t==='governor'?['AK','AZ','FL','GA','IA','KS','MI','NH','NV','OH','PA','TX','WI'].includes(q.s):
    q.t==='usHouse'?!!(r.gain||!r.win||(r.total&&r.cs.length>1&&r.margin<.1)):false;
  const pres=source.districts[r.ref];
  if(q.t==='usHouse'&&pres?.[2])r.referenceStrength=Math.abs(pres[0]-pres[1])/pres[2];
  races.push(r);byKey.set(r.id,r);
 }
 const geometry=new Map();
 function districts(s){
  const state=states[s],shapes=atlas[s];if(!state||!shapes)return null;
  if(!geometry.has(s)){
   const item={stateId:s,districts:shapes,national:shapes,geographic:true,viewBox:state.b,
    cities:state.cities.map((c,i)=>({name:c.n,x:c.p[0],y:c.p[1],level:i,cap:c.cap}))};
   geometry.set(s,item);
  }
  return geometry.get(s);
 }
 Object.assign(districts,{read:districts,busy:()=>false,waiting:()=>false,start:()=>{}});
 for(const features of Object.values(regions))for(const ge of features){
  ge.n=(source.areas[ge.f]?.[1]||ge.n).replace(/ Planning Region$/,'').replace(/^House District /,'HD ');
 }
 function locals(r){
  const data=source.contests[r.ref];if(!data)return [];
  return Object.entries(data.l).map(([fips,ret])=>{
   const [one,two,other=0,i=data.k[0],j=data.k[1]]=ret;
   const [id,name]=source.areas[fips];
   const sides=[{...r.cs[i],v:one}];if(j>=0)sides.push({...r.cs[j],v:two});
   const rest=r.cs.filter(c=>c.i!==i&&c.i!==j);
   const votes=data.x?.[fips];
   if(votes)for(const c of rest)sides.push({...c,v:votes[c.i]});
   else if(rest.length===1)sides.push({...rest[0],v:other});
   const point=r.parts?.[id];
   if(data.missingWrites?.includes(fips)){
    const i=sides.findIndex(c=>c.name==='Write-in');
    if(i>=0)sides.splice(i,1);
   }
   const item=summarise({id,name,fips,writesMissing:data.missingWrites?.includes(fips),part:!!point,unmapped:id.startsWith('special-')||point===null,state:r.state,type:r.type,cs:sides,expected:one+two+other,
    status:'county',year,done:true,counted:1,region:r.region,district:r.district,unopposed:r.unopposed},-1,votes||rest.length===1?0:other);
   // Don't call a local lead when the unallocated portion could contain the leader.
   if(item.lead&&item.other>=item.lead.v){item.lead=null;item.gap=0;item.margin=0;item.partialChoices=true}
   else if(item.lead&&item.other>(item.sorted[1]?.v||0)){item.gap=0;item.margin=0;item.partialMargin=true}
   return item;
  });
 }
 const byTown=new Map();
 function municipal(r){
  if(!r?.hasTowns)return null;
  if(!byTown.has(r.ref)){
   if(r.state==='MI'){
    const obj=mi.metro(r,source,regions.MI||require('../data/MI.json'),locals(r),row);
    byTown.set(r.ref,obj);return obj;
   }
   const northeast=newEngland.units[r.ref];
   const atlas=northeast?{shapes:newEngland.maps[r.state]}:require('../data/towns26.json');
   const rows=[],old=new Map(),parents=new Map();
   for(const [id,unit] of Object.entries(northeast||atlas.units[r.ref])){
    const [name,code,values,pres]=northeast?[...newEngland.features[id].slice(0,2),unit,newEngland.features[id][2]]:unit;
    const county=source.areas[code],unmapped=id.startsWith('me-')||id==='ri-federal',combined=name.includes('/');
    const area=summarise({id,name,fips:unmapped?null:id,unmapped,state:r.state,type:r.type,combined,part:!!r.parts?.[id],
      cs:r.cs.map(c=>({...c,v:values[c.i]})),status:'county',year,done:true,counted:1,region:'Town',
      countyName:county[1],parent:county[0],district:r.district,unopposed:r.unopposed},-1);
    area.expected=area.total;
    rows.push(area);parents.set(id,county[0]);
    if(pres)old.set(id,row(2024,r.state,pres,{id,name,unmapped}));
   }
   byTown.set(r.ref,{rows,old,parents,shapes:atlas.shapes,districts:atlas.districts});
  }
  return byTown.get(r.ref);
 }
 function comparisons(r,county,before=year){
  if(!r?.ref||!byKey.has(r.id))return [];
  if(county){
   if(r.hasTowns&&r.state==='MI'&&(/^26\d{8}$/.test(county)||String(county).startsWith('mi-')))return mi.getHistory(county,row,before);
   if(r.hasTowns&&newEngland.features[county]){
    const [name,,pres]=newEngland.features[county];
    return pres&&before>2024?[row(2024,r.state,pres,{id:county,name,unmapped:county==='ri-federal'})]:[];
   }
   if(r.hasTowns&&(/^23[0-9]{8}$/.test(county)||String(county).startsWith('me-'))){
    const point=before>2024&&municipal(r).old.get(county);
    return point?[point]:[];
   }
   // Alaska reports by state House district. The same 40 seats were used
   // for the 2024 election. Connecticut changed from counties to planning regions.
   if(r.state==='CT'){
    const region=before>2024&&require('./municipal').region24(county,row,source.areas);
    return region?[region]:[];
   }
   if(String(county).startsWith('special-'))return [];
   if(r.state==='AK'){
    const name='special-district'+String(county).slice(-2);
    const prior=local(2024,r.state).get(name);
    return prior&&before>2024?[prior]:[];
   }
   return history(r,county,before);
  }
  if(r.type==='usHouse'){
   const vals=source.districts[r.ref];if(!vals)return [];
   if(!oldSeats.has(r.id)){
    oldSeats.set(r.id,[2024,2020,2016].flatMap((y,i)=>{
     const added=y===2016?earlier.y2016[r.ref]:y===2020?earlier.y2020[r.ref]:null;
     const vv=added||vals.slice(i*3,i*3+3);if(vv.length<3)return [];
     const geo=row(y,r.state,vv);
     Object.assign(geo,{id:'pres:'+y+':'+r.ref,district:r.district,hasCounties:false,weight:0,byDistrict:true,
      blockEstimate:!!added&&!r.ref.endsWith('-AL')});
     return [geo];
    }));
   }
   return oldSeats.get(r.id).filter(q=>q.year<before);
  }
  if(r.district!=null&&r.type==='equalization')return [];
  if(r.type==='publicServiceCommissioner'&&['MT','LA'].includes(r.state))return [];
  return history(r,null,before);
 }
 // Digit checks from the two Florida 27 history columns in NBC's
 // Nov 3 public studio recording, 00:56:07–00:56:17. These are
 // presidential returns on district lines, not 2026 House votes.
 const airValues={'FL-27':{2024:[141403,191063,335096],2020:[177304,178084,357325]}};
 function openingHistory(r,county,before=year){
  const prior=comparisons(r,county,before);
  const air=!county&&airValues[r?.ref];
  if(!air)return prior;
  return prior.map(x=>{
   const votes=air[x.year];
   return votes?{...x,...row(x.year,r.state,votes),id:x.id,district:x.district,byDistrict:true,hasCounties:false,
     hasTowns:false,weight:0,notable:[],airHistory:true,blockEstimate:false}:x;
  });
 }
 return makeFrame({year,week:45,t:1,base:0,max:1,mode:'archive',hold,races,locals,history:comparisons,districts,
  settings:{years,reference:true,midterms:true,nationalPoll:true,openingHistory,vice:'R',canvass:false,stamp:source.stamp,regions,municipal,carried:()=>carried}});
}
module.exports={midtermFrame};