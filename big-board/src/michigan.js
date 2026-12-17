'use strict';
// In 2026 the metro layer has official returns by city and civil township
// in three counties. Elsewhere the actual county row remains selectable.
// In 2024 the state supplies a precinct file covering all 83 counties.
const {summarise}=require('./results');
function michigan(){
 return require('../data/michigan26.json');
}
function getHistory(id,row,before){
 const atlas=michigan();
 const [name,,votes]=atlas.features[id]||[];
 return votes&&before>2024?[row(2024,'MI',votes,{id,name,fips:id})]:[];
}
function metro(r,source,regions,countyRows,row){
 const db=michigan(),values=db.units[r.ref],shapes=[],parents=new Map(),rows=[],old=new Map();
 const towns=new Set(),groups=new Set();
 for(const [id,votes]of Object.entries(values)){
  const [name,code]=db.features[id],county=source.areas[code];
  // A null part is a reported return with no mapped intersection.
  // Keep it in the tally, Find and the method split, off the map.
  const unmapped=id.startsWith('mi-')||r.parts?.[id]===null;
  const area=summarise({id,name,fips:unmapped?null:id,unmapped,state:'MI',type:r.type,
   cs:r.cs.map(c=>({...c,v:votes[c.i]})),part:r.parts?.[id]!==undefined,region:'Town',district:r.district,
   year:2026,done:true,counted:1,status:'county',parent:county[0],countyName:county[1],methods:db.methods[r.ref]?.[id]},-1);
  area.expected=area.total;rows.push(area);parents.set(id,county[0]);groups.add(code);towns.add(id);
  const last=getHistory(id,row,2026)[0];if(last)old.set(id,last);
 }
 // In particular the part of the sixth district outside Wayne and
 // Oakland still has the votes reported for that seat in each county.
 for(const county of countyRows)if(!groups.has(county.fips))rows.push({...county,cs:county.cs.slice().sort((a,b)=>a.i-b.i)});
 for(const shape of regions)if(!groups.has(shape.f))shapes.push(shape);
 for(const shape of db.shapes)if(towns.has(shape.k)&&r.parts?.[shape.k]!==null)shapes.push(shape);
 const mixed=rows.length>towns.size;
 return {rows,shapes,parents,old,mixed,metro:true,countyFirst:true,focus:shapes.filter(s=>towns.has(s.k)),groups};
}
function presidential(row,locals){
 const db=michigan(),shapes=[],parents=new Map(),rows=[];
 const counties=new Map([...locals.values()].map(c=>[c.fips,c]));
 for(const s of db.shapes){
  const [name,code,votes]=db.features[s.k];
  const county=counties.get(code);
  if(!county||!votes)continue;
  const area=row(2024,'MI',votes,{id:s.k,name,fips:s.k});
  Object.assign(area,{parent:county.id,countyName:county.name,region:'Town'});
  parents.set(s.k,county.id);rows.push(area);shapes.push(s);
 }
 return {rows,shapes,parents,countyFirst:true,subdivision:true};
}
module.exports={michigan,getHistory,metro,presidential};
