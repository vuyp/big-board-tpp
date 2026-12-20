'use strict';
// County outlines on the national map are static. Compute their control
// points in the same worker that fits the saved plan to the map.
function controlPoints(state,regions,names,keys,centroid){
 const targets=new Map(regions.map(c=>[c.k,centroid(c.d)]));
 const centers=Object.fromEntries(names.map((name,i)=>[name,targets.get(keys[i])]));
 if(state!=='HI')return {centers};
 // The local plan groups Kalawao with Maui. Both shapes contribute
 // to the same control point, with the larger island taking precedence.
 const boxes={};
 for(const [i,name] of names.entries()){
  const shapes=regions.filter(r=>r.k===keys[i]);
  if(!shapes.length)continue;
  centers[name]=centroid(shapes.map(s=>s.d).join(''));
  const right=Math.max(...shapes.map(s=>s.b[0]+s.b[2])),bottom=Math.max(...shapes.map(s=>s.b[1]+s.b[3]));
  const x=Math.min(...shapes.map(s=>s.b[0])),y=Math.min(...shapes.map(s=>s.b[1]));
  boxes[name]=[x,y,right-x,bottom-y];
 }
 return {centers,boxes};
}
// Use the same plan validation in workers and in the on-demand reader.
function build({state,text,key,spec,names,n,assign,bounds,centers,boxes,previous,keys,parts,regions},{alignment,util,svg,mesh,layout}){
 if(!text||!spec||!n||!assign||!names.length||spec.pops.length!==names.length)return null;
 const hash=x=>util.hashString(x).toString(36);
 const parsed=svg.readCountyMap(text);
 if(!parsed?.viewBox)return null;
 const base=[hash(text),hash(names.join('|')),1].join('.');
 const strict=base+(parsed.reading>1?'.'+parsed.reading:'')===key;
 // Some builds omitted the SVG parser revision from the plan key.
 // Never treat an unrelated county file or county ordering as equivalent.
 if(!strict&&(base!==key||!parts))return null;
 const match=svg.matchCounties(names,parsed.shapes);
 const places=names.map(name=>({name}));
 const cells=names.map((_,i)=>Number(spec.cells[i])||1);
 const model=mesh.buildMesh({map:{viewBox:parsed.viewBox,cities:parsed.cities,shapes:match.map(i=>parsed.shapes[i]?.rings||null)},
  stateId:state,spec:{...spec,cells},counties:places});
 if(!model?.units||model.units.length!==assign.length)return null;
 const table=layout.decode(assign,model.units.length);
 if(table.some(i=>i<0||i>=n))return null;
 if(!strict){
  if(parts.length!==names.length)return null;
  const groups=parts.map(p=>new Map((Number.isInteger(p)?[[p]]:p).map(a=>[a[0],{expected:a[4],actual:0}])));
  for(let i=0;i<model.units.length;i++){
   const c=groups[model.units[i].county]?.get(table[i]);
   if(!c)return null;c.actual++;
  }
  if(groups.some(g=>!g.size||[...g.values()].some(x=>!x.actual||Number.isFinite(x.expected)&&x.expected!==x.actual)))return null;
 }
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
 if(regions)({centers,boxes}=controlPoints(state,regions,names,keys,alignment.centroid));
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
module.exports={build};
