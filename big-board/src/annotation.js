'use strict';
const {svg}=require('./ui');
// A short-lived studio mark lives on its own sheet. Coordinates are taken
// before the floor-camera transform. It cannot change or undo player ink.
function annotation(rig,a){
 let drawing=null,signature=null;
 const clear=()=>{drawing?.remove();drawing=signature=null};
 const identity=()=>{
  const v=a.current(),r=v?.shown;
  return !r||a.activePanel()?null:[v.W,v.H,v.race?.id,v.county,r.lead?.i,
   v.historyCount,v.hist?.[0]?.year,v.hist?.[0]?.type,v.left,v.historyWidth,v.motion].join('/');
 };
 function check(){
  if(drawing&&signature!==identity())clear();
 }
 function point(kind){
  clear();
  const v=a.current();
  if(!kind||!v?.motion||!v.state||!v.shown?.total||a.activePanel()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const stage=rig.querySelector('.board');
  const gap=kind==='gap';
  const label=stage?.querySelector(gap?'.board-left .difference26 .fit-item':'.history-col:first-child .hist-candidate26 .old-share26 .fit-item');
  if(!label||label.offsetHeight<16||label.offsetWidth<25)return;
  const ticket=label.closest('.ticket26');
  if(ticket&&ticket.scrollTop>0)return;
  let x=0,y=0;
  for(let node=label;node&&node!==stage;node=node.offsetParent){
   x+=node.offsetLeft;y+=node.offsetTop;
  }
  const matrix=getComputedStyle(label).transform;
  const scale=matrix==='none'?1:new DOMMatrixReadOnly(matrix).a;
  const w=label.offsetWidth*scale,h=label.offsetHeight;
  x+=(label.offsetWidth-w)*(gap?1:.5);
  if(x<8||x+w+8>=v.W||y<120||y+h>=v.H-10||w<33)return;
  const path=gap?
   'M'+(x-4)+' '+(y+h+3)+' q'+w*.42+' -4 '+(w+7)+' -2':
   'M'+(x+w*.82)+' '+(y-3)+' C'+(x+w*.25)+' '+(y-h*.18)+' '+(x-11)+' '+(y+h*.04)+' '+(x-8)+' '+(y+h*.61)+
   ' C'+(x-4)+' '+(y+h*1.24)+' '+(x+w+15)+' '+(y+h*1.15)+' '+(x+w+8)+' '+(y+h*.41)+
   ' Q'+(x+w+4)+' '+(y-5)+' '+(x+w*.49)+' '+(y-2);
  const stroke=svg('path',{d:path,fill:'none',stroke:'#46d04e','stroke-linecap':'round','stroke-linejoin':'round',
   'stroke-width':gap?6:5.1,pathLength:1,'stroke-dasharray':'1.1 1.1'});
  drawing=svg('svg',{class:'auto-ink26',width:v.W,height:v.H,'aria-hidden':'true'},stroke);
  signature=identity();stage.append(drawing);
  const flight=stroke.animate([{strokeDashoffset:1.1},{strokeDashoffset:0}],{duration:gap?305:570,easing:'cubic-bezier(.28,.08,.42,.95)'});
  setTimeout(()=>flight.cancel(),760);
 }
 return {point,check,clear};
}
module.exports={annotation};
