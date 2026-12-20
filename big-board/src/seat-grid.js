'use strict';
// A district number and a total are all some old elections retained.
// Keep the result selectable without borrowing another year's boundaries.
const cache=new Map();
function seats(state,races) {
 const numbers=races.map(r=>Number(r.district)).filter(n=>Number.isInteger(n)&&n>0);
 const key=state+'|'+numbers.join(',');
 if(cache.has(key))return cache.get(key);
 const side=Math.ceil(Math.sqrt(numbers.length));
 const cols=numbers.length===side*side ? side : Math.min(numbers.length,Math.ceil(Math.sqrt(numbers.length*1.45)));
 const rows=Math.ceil(numbers.length/cols),width=cols*128,height=rows*104;
 const districts=numbers.map((number,i)=>{
  const remaining=numbers.length-Math.floor(i/cols)*cols;
  const x=(i%cols)*128+4+(remaining<cols?(cols-remaining)*64:0);
  const y=Math.floor(i/cols)*104+4;
  return {number,d:'M'+x+' '+y+'h120v96h-120Z',b:[x,y,120,96],p:[x+60,y+48]};
 });
 const view={stateId:state,viewBox:[0,0,width,height],districts,cities:[],grid:true};
 if(cache.size>64)cache.clear();
 cache.set(key,view);
 return view;
}
module.exports={seats};
