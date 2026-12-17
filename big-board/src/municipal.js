'use strict';
// Curated 2024 New England returns. Keep named, combined returns together
// and don't paint federal and overseas-only ballots in an arbitrary town.
const states=new Set(['CT','MA','NH','VT','RI','ME']);
function municipal24(r,row,locals){
 if(r.year!==2024||!states.has(r.state))return null;
 const s=r.state,records=require('../data/towns24.json').areas[s];
 const shapes=s==='ME'?require('../data/towns26.json').shapes:require('../data/newengland26.json').maps[s];
 const ids=new Set(shapes.map(q=>q.k)),parents=new Map(),rows=[];
 for(const [id,[name,parent,values]] of Object.entries(records)){
  const unmapped=!ids.has(id),county=locals.get(parent);
  const label=id==='ri-federal'?'Federal ballots':name;
  const area=row(2024,s,values,{id,name:label,fips:unmapped?null:id,unmapped});
  Object.assign(area,{parent,countyName:county?.name,region:'Town',combined:name.includes('/')});
  rows.push(area);parents.set(id,parent);
 }
 return {rows,parents,shapes,countyFirst:true,subdivision:true};
}
function region24(region,row,areas){
 const votes=require('../data/towns24.json').regions[region];
 return votes?row(2024,'CT',votes,{id:region,name:areas[region][1],fips:region}):null;
}
module.exports={municipal24,region24,states};
