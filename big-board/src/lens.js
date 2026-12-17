'use strict';
/*
 * Four corners measured on the unedited 1672 x 941 plate, clockwise.
 * CSS handles native controls and focus. A pen or canvas, however, also
 * needs the inverse projective transform. Bounding-box ratios would move
 * the pen by several counties at the far end of the screen.
 */
const {div}=require('./ui');
const large=[[618,159],[1552,191],[1554,682],[618,705]];
const small=[[195,133],[529,152],[529,710],[194,722]];
function plane(w,h,points){
 const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
 const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2;
 const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3;
 const det=dx1*dy2-dx2*dy1;
 const gx=(dx*dy2-dx2*dy)/det,gy=(dx1*dy-dx*dy1)/det;
 const a=(x1-x0+gx*x1)/w,b=(y1-y0+gx*y1)/w,c=(x3-x0+gy*x3)/h,d=(y3-y0+gy*y3)/h;
 const g=gx/w,i=gy/h;
 const css='matrix3d('+[a,b,0,g,c,d,0,i,0,0,1,0,x0,y0,0,1].join(',')+')';
 const project=(x,y)=>{
  const z=1+g*x+i*y;
  return [(x0+x*a+y*c)/z,(y0+x*b+y*d)/z];
 };
 const unproject=(X,Y)=>{
  const A=a-X*g,B=b-Y*g,C=c-X*i,D=d-Y*i,p=X-x0,q=Y-y0,det=A*D-C*B;
  return [(p*D-q*C)/det,(A*q-B*p)/det];
 };
 return {css,project,unproject};
}
function fitPlate(W,H){
 const k=Math.min(W/1672,H/941),x=(W-1672*k)/2,y=(H-941*k)/2;
 const shift=quad=>quad.map(([u,v])=>[k*u+x,k*v+y]);
 return {near:plane(456,810,shift(small)),far:plane(1440,810,shift(large)),foot:y+731*k,top:y+98*k};
}
function plate(host){
 const set=div('lens-back26',div('lens-image26'));
 set.setAttribute('aria-hidden','true');
 set.style.setProperty('--photo26','url("'+require('../data/studio.json').plate+'")');
 host.prepend(set);
 return set;
}
// Bind to the current monitor, not the window. The same board can be
// resized or switched between floor and straight-on without reloading.
function setup(host,on,w,h){
 let bg=host.querySelector('.lens-back26');
 host.classList.toggle('floor26',on);
 if(!on){if(bg)bg.hidden=true;host.glass=null;return null}
 if(!bg)bg=plate(host);
 bg.hidden=false;
 const lens=fitPlate(w,h);
 host.style.setProperty('--near26',lens.near.css);
 host.glass=lens.far;
 return lens;
}
function onScreen(el,e){
 const host=el.closest('.console26');
 if(!host?.glass)return null;
 const b=host.getBoundingClientRect();
 return host.glass.unproject((e.clientX-b.left)*host.offsetWidth/b.width,(e.clientY-b.top)*host.offsetHeight/b.height);
}
function relative(el,e){
 const pt=onScreen(el,e);if(!pt)return null;
 // All these elements are on the main display. Canvas offsets are
 // measured in that display's own layout coordinates before projection.
 for(let node=el;node&&!node.classList.contains('board');node=node.offsetParent){
  pt[0]+=node.scrollLeft-node.offsetLeft;pt[1]+=node.scrollTop-node.offsetTop;
  if(node.classList.contains('transport-slot')){
   const t=getComputedStyle(node).transform;
   if(t!=='none'){const m=new DOMMatrix(t);pt[0]-=m.e;pt[1]-=m.f}
  }
 }
 return [pt[0]/el.offsetWidth,pt[1]/el.offsetHeight];
}
module.exports={setup,plane,fitPlate,onScreen,relative};
