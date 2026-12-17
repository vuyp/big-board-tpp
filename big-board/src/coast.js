'use strict';
// TIGER/Line shorelines are a close-up layer. Neither a river nor an
// inlet changes which district received a vote. Generalized boundaries
// remain in force when the state occupies a few pixels on the U.S. map.
const built=new WeakMap();
function unpack(q){
 if(built.has(q))return built.get(q);
 const b=atob(q[6]),p=new Path2D();
 let at=0;
 function number(){
  let z=0,c,k=0;
  do{
   c=b.charCodeAt(at++);z+=(c&127)<<k;k+=7;
  }while(c&128);
  return z;
 }
 function delta(){
  const n=number();
  return (n>>>1)^-(n&1);
 }
 while(at<b.length){
  let x=0,y=0;
  const count=number();
  for(let i=0;i<count;i++){
   x+=delta();y+=delta();
   if(i)p.lineTo(x*.01,y*.01);else p.moveTo(x*.01,y*.01);
  }
  p.closePath();
 }
 built.set(q,p);
 return p;
}
function waterLayer(){
 const visible=[];
 function paint(ctx,areas,cam,frame,state,v,chosen){
  visible.length=0;
  const k=cam.k;
  if(!v.newLook||v.road||!v.state||v.state==='AK'||v.districtView&&!v.districtView.geographic||k<1.75)return;
  const [x,y,w,h]=frame;
  const data=require('../data/water26.json');
  const sea=ctx.createLinearGradient(x,y,x+w*.3,y+h);
  sea.addColorStop(0,'#2d415a');sea.addColorStop(1,'#15283f');
  const cutoff=k>16?12:k>7?30:75;
  ctx.save();
  ctx.fillStyle=sea;
  for(const area of [state,...areas]){
   const entries=data[area.id];
   if(!entries)continue;
   for(const q of entries){
    if(q[2]<x||q[0]>x+w||q[3]<y||q[1]>y+h||q[4]*k*k<cutoff)continue;
    const density=Math.min(1,(k-1.75)*.61,q[5]*k*.92);
    if(density<.29)continue;
    const p=unpack(q);
    ctx.globalAlpha=density;
    ctx.fill(p,'evenodd');
    if(density>.82){
     // Remove subpixel joins where a bay spans two counties.
     ctx.strokeStyle=sea;ctx.lineWidth=.94/k;ctx.stroke(p);
    }
    visible.push({q,p,density,local:area===state});
   }
  }
  ctx.restore();
  // Carry the gold edge over to the shoreline of a selected reporting
  // unit, including where the legal boundary is in the middle of a bay.
  if(chosen?.length&&k>3.8){
   ctx.save();
   if(v.districtLayers)ctx.clip(asPath(v.districtMask),'evenodd');
   ctx.strokeStyle='#ffbd3b';ctx.lineWidth=2.2/k;
   for(const area of chosen){
    ctx.save();ctx.clip(asPath(area),'evenodd');
    for(const {p,q,density,local} of visible){
     if(!local||!q[7]||density<.75||q[4]*k*k<192)continue;
     ctx.globalAlpha=Math.min(density,(k-3.8)/3);
     ctx.stroke(p);
    }
    ctx.restore();
   }
   ctx.restore();
  }
 }
 function asPath(item){return item.path||new Path2D(item.d)}
 function clearRollover(ink){
  if(!visible.length)return;
  ink.save();ink.globalCompositeOperation='destination-out';
  for(const {p,density} of visible){
   ink.globalAlpha=density;ink.fill(p,'evenodd');
  }
  ink.restore();
 }
 function overWater(hit,x,y,k){
  if(k<5.5)return false;
  for(const {p,q,density} of visible){
   if(density<.9||x<q[0]||x>q[2]||y<q[1]||y>q[3])continue;
   if(hit.isPointInPath(p,x,y,'evenodd'))return true;
  }
  return false;
 }
 return {paint,clearRollover,overWater};
}
module.exports={waterLayer,unpack};
