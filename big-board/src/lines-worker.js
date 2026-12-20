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
const init=libraries().then(async deps=>{self.module={exports:{}};await import('./plan-shapes.js');return {...deps,build:self.module.exports.build}});
init.then(()=>postMessage({ready:true})).catch(()=>postMessage({unsupported:true}));
self.onmessage=async({data})=>{
 try{const deps=await init,view=deps.build(data,deps);postMessage({state:data.state,view})}
 catch(error){postMessage({state:data.state,detail:String(error?.message||error).slice(0,180)})}
};