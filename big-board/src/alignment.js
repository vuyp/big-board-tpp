'use strict';
// Relate the local district atlas to the national Albers map. County centroids
// are the control points. Use a regularized affine fit in small states, adding
// curvature where the state supplies enough well separated control points.
// Districts can share a camera with the national map. Keep a native
// copy for legacy mode or a district producer without a valid transform.
const coordinates=d=>String(d).match(/-?(?:\d+\.)?\d+/g)?.map(Number)||[];
function rings(d){return String(d||'').split('M').slice(1).map(coordinates).filter(r=>r.length>=6)}
function centroid(d){
 let x=0,y=0,weight=0;
 for(const ring of rings(d)){
  let xx=0,yy=0,a=0;
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
   const z=ring[j]*ring[i+1]-ring[i]*ring[j+1];
   xx+=(ring[i]+ring[j])*z;yy+=(ring[i+1]+ring[j+1])*z;a+=z;
  }
  if(!a)continue;
  weight+=Math.abs(a);x+=Math.sign(a)*xx;y+=Math.sign(a)*yy;
 }
 return weight?[x/(3*weight),y/(3*weight)]:null;
}
const basis=(x,y)=>[1,x,y,x*y,x*x,y*y];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]+a[4]*b[4]+a[5]*b[5];
function least(items,w,dim){
 const m=Array.from({length:6},(_,i)=>Array(7).fill(0));
 for(const [idx,pt] of items.entries()){
  const [x,y]=pt,f=basis(x,y);
  for(let i=0;i<6;i++){
   const z=f[i]*w[idx];
   for(let j=0;j<6;j++)m[i][j]+=z*f[j];
   m[i][6]+=z*(pt[2+dim]-pt[dim]);
  }
 }
 for(let i=0;i<6;i++){
  m[i][i]+=i===0?.0001:i<3?.005:items.length<12?1:.021;
 }
 for(let k=0;k<6;k++){
  const p=m[k][k];
  for(let i=0;i<6;i++){
   if(i===k)continue;
   const f=m[i][k]/p;
   for(let j=k;j<7;j++)m[i][j]-=f*m[k][j];
  }
 }
 return m.map((r,i)=>r[6]/r[i]);
}
function alignment(local,target,anchors){
 const [x0,y0,sw,sh]=local,[x1,y1,tw,th]=target;
 const g0=Math.max(sw,sh),g1=Math.max(tw,th);
 const unit=(x,y)=>[(x-x0-sw/2)/g0,(y-y0-sh/2)/g0];
 const pt=anchors.filter(a=>a?.length===4&&a.every(Number.isFinite)).map(([x,y,u,v])=>[...unit(x,y),(u-x1-tw/2)/g1,(v-y1-th/2)/g1]);
 let w=pt.map(()=>1),u,v;
 for(let run=0;run<3;run++){
  u=least(pt,w,0);v=least(pt,w,1);
  w=pt.map(([x,y,a,b])=>{
   const z=basis(x,y),dist=Math.hypot(x+dot(u,z)-a,y+dot(v,z)-b);
   return 1/(1+(dist/.011)**2);
  });
 }
 return (px,py)=>{
  const [x,y]=unit(px,py),f=basis(x,y);
  return [x1+tw/2+g1*(x+dot(u,f)),y1+th/2+g1*(y+dot(v,f))];
 };
}
// Locate a label inside the seat. On a fragmented coastline or a seat
// with holes its bounding-box midpoint often falls in a different race.
function interior(points){
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
 const edges=[],starts=[];
 for(const line of points){
  let seedY=line[1],far=0;
  for(let i=0,k=line.length-2;i<line.length;k=i,i+=2){
   const x=line[i],y=line[i+1],u=line[k],v=line[k+1];
   x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);
   if(Math.abs(v-y)>far){far=Math.abs(v-y);seedY=(v+y)*.5}
   const d=(u-x)*(u-x)+(v-y)*(v-y);
   if(d)edges.push(x,y,u-x,v-y,1/d);
  }
  if(far)starts.push([far,seedY]);
 }
 const dx=x1-x0,dy=y1-y0,box=[x0,y0,dx,dy];
 if(!dx||!dy||!Number.isFinite(dx+dy))return null;
 function space(x,y){
  let d2=Infinity,inside=false;
  for(let i=0;i<edges.length;i+=5){
   const sx=x-edges[i],sy=y-edges[i+1],a=edges[i+2],b=edges[i+3];
   if((sy<0)!==(sy<b)&&sx<a*sy/b)inside=!inside;
   const z=Math.max(0,Math.min(1,(sx*a+sy*b)*edges[i+4]));
   const ex=sx-a*z,ey=sy-b*z;
   d2=Math.min(ex*ex+ey*ey,d2);
  }
  return inside?d2:-d2;
 }
 let best=0,bx,by;
 const test=(x,y)=>{const d=space(x,y);if(d>best){best=d;bx=x;by=y}};
 starts.sort((a,b)=>b[0]-a[0]);
 const lines=Array.from({length:15},(_,i)=>y0+(i+.5)*dy/15);
 for(const [_,y] of starts.slice(0,7))lines.push(y);
 for(const y of lines){
  const cuts=[];
  for(let i=0;i<edges.length;i+=5){
   const v=y-edges[i+1],b=edges[i+3];
   if((v<0)!==(v<b))cuts.push(edges[i]+edges[i+2]*v/b);
  }
  cuts.sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i+=2){
   const r=(cuts[i]-cuts[i-1])*.5;
   if(r*r>best)test(cuts[i]-r,y);
  }
 }
 if(!best)return null;
 for(let step=Math.max(dx,dy)/11;step>Math.max(.002,Math.min(dx,dy)/270);step*=.54){
  const x=bx,y=by;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i||j)test(x+step*i,y+step*j);
 }
 const round=n=>Math.round(n*10000)/10000;
 return {p:[round(bx),round(by)],b:box.map(round),radius:round(Math.sqrt(best))};
}
// A second outline for the national map. It is constructed in the worker
// once per campaign plan. Use the original rings to locate every seat.
function simplified(row,tolerance=.55){
 if(row.length<12){
  let d='';for(let i=0;i<row.length;i+=2)d+=(i?'L':'M')+row[i]+','+row[i+1];
  return d+'Z';
 }
 const n=row.length-2,kept=new Uint8Array(row.length),stack=[0,n];
 kept[0]=kept[n]=1;
 while(stack.length){
  const b=stack.pop(),a=stack.pop();
  const x=row[a],y=row[a+1],dx=row[b]-x,dy=row[b+1]-y,len=dx*dx+dy*dy;
  let best=tolerance*tolerance,split=0;
  for(let i=a+2;i<b;i+=2){
   const u=row[i]-x,w=row[i+1]-y;
   const t=len?Math.min(1,Math.max(0,(u*dx+w*dy)/len)):0;
   const d=(u-t*dx)**2+(w-t*dy)**2;
   if(d>best){best=d;split=i}
  }
  if(split){kept[split]=1;stack.push(a,split,split,b)}
 }
 let out='',num=0;
 for(let i=0;i<=n;i+=2)if(kept[i]){
  out+=(num++?'L':'M')+row[i]+','+row[i+1];
 }
 return num<3?'':out+'Z';
}
function islandProject(view,boxes){
 // Hawaii has a small number of widely separated land masses. Use
 // the actual span of the land in both maps, independent of the water
 // around the group or of a hole at Pearl Harbor.
 if(!boxes)return null;
 const transforms=[];
 for(const area of view.counties){
  const dest=boxes[area.name];
  if(!dest)return null;
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  for(const ring of rings(area.d))for(let i=0;i<ring.length;i+=2){
   l=Math.min(l,ring[i]);r=Math.max(r,ring[i]);t=Math.min(t,ring[i+1]);b=Math.max(b,ring[i+1]);
  }
  if(!(r>l&&b>t&&dest[2]>0&&dest[3]>0))return null;
  transforms.push({l,t,r,b,origin:dest,kx:dest[2]/(r-l),ky:dest[3]/(b-t)});
 }
 // A boundary shared by two counties needs a common transform.
 // For any overlapping envelopes retain the ordinary state projection.
 for(let i=0;i<transforms.length;i++)for(let j=0;j<i;j++){
  const a=transforms[i],q=transforms[j];
  if(a.l<=q.r&&a.r>=q.l&&a.t<=q.b&&a.b>=q.t)return null;
 }
 return (x,y)=>{
  for(const m of transforms)if(x>=m.l&&x<=m.r&&y>=m.t&&y<=m.b)
   return [m.origin[0]+(x-m.l)*m.kx,m.origin[1]+(y-m.t)*m.ky];
  return null;
 };
}
function overview(s,view,centers,b,withCounties=false,boxes=null,portions=null){
 const guides=[];
 for(const c of view.counties){
  const p=centroid(c.d);
  if(p&&centers[c.name])guides.push([...p,...centers[c.name]]);
 }
 if(guides.length<3)return null;
 const fallback=alignment(view.viewBox,b,guides);
 const island=s==='HI'&&islandProject(view,boxes);
 if(island)view.fittedIslands=true;
 const project=island?(x,y)=>island(x,y)||fallback(x,y):fallback;
 const outlineOf=({number,d},boundary=false)=>{
  const pts=rings(d);
  let outline='';const shape=[];
  for(const points of pts){
   let path='',x,y;const line=[];
   for(let i=0;i<points.length;i+=2){
    const p=project(points[i],points[i+1]),u=Math.round(p[0]*100)/100,v=Math.round(p[1]*100)/100;
    if(x===u&&y===v)continue;
    x=u;y=v;line.push(x,y);path+=(path?'L':'M')+x+','+y;
   }
   if(line.length>=6){outline+=path+'Z';shape.push(line)}
  }
  if(boundary)return {d:outline};
  const lite=shape.map(pts=>simplified(pts)).join('');
  return {number,d:outline,lite:lite&&lite.length<outline.length*.93?lite:undefined,...interior(shape)};
 };
 const result=view.districts.map(item=>outlineOf(item));
 if(withCounties&&result.every(x=>x.d))view.countyLines=view.counties.map(item=>outlineOf(item,true));
 if(portions&&result.every(x=>x.d)){
  const bySeat={};
  for(const raw of portions){
   const {k,n,unit,number}=raw;
   const shape=outlineOf(raw);
   if(!shape.d||!shape.p||!shape.b)continue;
   (bySeat[number]??=[]).push({...shape,k,n,unit});
  }
  view.sections=bySeat;
 }
 return result.every(x=>x.d)?result:null;
}
module.exports={centroid,alignment,overview,rings,interior};