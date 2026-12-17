'use strict';
/*
 * A browser worker, with no game bindings. Resolve only the fixed, local
 * geometry modules of the installed Decision Desk. No mod assets are bundled.
 * The data messages contain a read-only copy of the district plan, never a
 * reference to a running election, candidate, save file or simulator.
 */
const deps=Object.create(null);
async function libraries(){
 const desk='../../decision-desk/src/';
 // Module scope isolates same-named variables in the CommonJS geometry files.
 self.require=key=>deps[key.split('/').pop()];
 const open=async path=>{
  self.module={exports:{}};
  await import(path);
  const result=self.module.exports;
  deps[path.split('/').pop()]=result;
  return result;
 };
 const alignment=await open('./alignment.js');
 const util=await open(desk+'util/rng.js');
 await open(desk+'engine/geo/raster.js');
 const svg=await open(desk+'engine/geo/svg.js');
 const mesh=await open(desk+'engine/geo/mesh.js');
 const layout=await open(desk+'engine/districts/layout.js');
 return {alignment,util,svg,mesh,layout};
}
const init=libraries();
init.then(()=>postMessage({ready:true})).catch(()=>postMessage({unsupported:true}));
function build({state,text,key,spec,names,n,assign,bounds,centers,boxes,previous,keys},{alignment,util,svg,mesh,layout}){
 if(!text||!spec||!n||!assign||!names.length||spec.pops.length!==names.length)return null;
 const hash=x=>util.hashString(x).toString(36);
 const parsed=svg.readCountyMap(text);
 if(!parsed?.viewBox||[hash(text),hash(names.join('|')),1,...(parsed.reading>1?[parsed.reading]:[])].join('.')!==key)return null;
 const match=svg.matchCounties(names,parsed.shapes);
 const places=names.map(name=>({name}));
 const cells=names.map((_,i)=>Number(spec.cells[i])||1);
 const model=mesh.buildMesh({map:{viewBox:parsed.viewBox,cities:parsed.cities,shapes:match.map(i=>parsed.shapes[i]?.rings||null)},
  stateId:state,spec:{...spec,cells},counties:places});
 if(!model?.units||model.units.length!==assign.length)return null;
 const table=layout.decode(assign,model.units.length);
 if(table.some(i=>i<0||i>=n))return null;
 const bySeat=mesh.outlines(model,u=>table[u],n);
 const byCounty=mesh.outlines(model,u=>model.units[u].county,names.length);
 const view={stateId:state,viewBox:parsed.viewBox,cities:parsed.cities||[],districts:bySeat.map((d,i)=>({d,number:i+1})),counties:byCounty.map((d,i)=>({d,name:names[i]}))};
 // Trace each (seat, county) pair on the same mesh as the seat. A split
 // county may contain several disconnected islands. Keep all the rings.
 // Use the centroid and bounds of the actual portion for taps and labels.
 let portions=null;
 if(keys?.length===names.length){
  const index=new Map(),parts=[];
  const groups=model.units.map((unit,i)=>{
   const county=unit.county,number=table[i]+1,key=county*n+table[i];
   if(!index.has(key)){
    index.set(key,parts.length);
    parts.push({number,unit:county,k:keys[county],n:names[county]});
   }
   return index.get(key);
  });
  const outlines=mesh.outlines(model,u=>groups[u],parts.length);
  portions=parts.map((part,i)=>({...part,d:outlines[i]}));
 }
 view.national=alignment.overview(state,view,centers,bounds,true,boxes,portions);
 if(previous&&previous.n>0&&previous.assign)try{
  const {census}=previous;
  const anchors=shape=>({...shape,...alignment.interior(alignment.rings(shape.d))});
  let former=null,people=null;
  if(!previous.spec&&previous.assign.length===model.units.length){
   const old=layout.decode(previous.assign,model.units.length);
   if(old.every(i=>i>=0&&i<previous.n)){
    former=mesh.outlines(model,u=>old[u],previous.n).map((d,i)=>anchors({d,number:i+1}));
    if(census?.length===names.length){
     people=Array.from({length:n},()=>Array(previous.n).fill(0));
     for(const [i,unit]of model.units.entries()){
      const population=census[unit.county];
      if(!Number.isFinite(population)||population<0||!Number.isFinite(unit.share)||unit.share<0){people=null;break}
      people[table[i]][old[i]]+=population*unit.share;
     }
    }
   }
  }else if(previous.spec){
   const other=build({state,text,key,spec:previous.spec,names,n:previous.n,assign:previous.assign,bounds,centers},{alignment,util,svg,mesh,layout});
   former=other?.districts.map(anchors);
  }
  if(former?.length===previous.n){
   const current=view.districts.map(anchors);
   if([...former,...current].every(q=>q.p&&q.d&&q.b))view.compare={current,former,people};
  }
 }catch{}
 return view;
}
self.onmessage=async({data})=>{
 try{const view=build(data,await init);postMessage({state:data.state,view})}
 catch(error){postMessage({state:data.state,detail:String(error?.message||error).slice(0,180)})}
};