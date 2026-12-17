'use strict';
const {el,button,icon,div,clip}=require('./ui');
const {relative}=require('./lens');
const palette=['#46d04e','#ffdf21','#ffffff','#101116','#ff4825','#147ffa'];
const swatchNames=['Green','Yellow','White','Black','Red','Blue'];
function ink(stage,notify){
 const sheet=el('canvas','ink'),cursor=div('ink-cursor'),bar=div('ink-tools');
 stage.append(sheet,cursor,bar);
 cursor.hidden=true;cursor.setAttribute('aria-hidden','true');
 bar.setAttribute('role','toolbar');bar.setAttribute('aria-label','Drawing tools');
 const ctx=sheet.getContext('2d');
 const cfg={color:palette[0],width:10,eraser:false,active:false,fold:false};
 let w=1,h=1,pixel=1,id=null,history=[],redo=[],drawing=null,base=null,first=0,currentBox=null,drag=null,pos=null;
 const point=(event,from)=>{
  const box=currentBox||sheet.getBoundingClientRect();
  const pressure=event.pointerType==='pen'?event.pressure?clip(.25+event.pressure*1.28,.36,1.35):from?.[2]??.8:1;
  const xy=relative(sheet,event);
  return xy?[...xy,pressure]:[(event.clientX-box.left)/box.width,(event.clientY-box.top)/box.height,pressure];
 };
 function segment(line,k,canvas=ctx) {
  const pts=line.points;
  const from=pts[Math.max(0,k-1)],to=pts[k]||from;
  canvas.lineJoin=canvas.lineCap='round';
  canvas.globalCompositeOperation=line.eraser?'destination-out':'source-over';
  canvas.lineWidth=line.width*(line.eraser?1:(from[2]+to[2])*.5);
  canvas.strokeStyle=line.color;canvas.fillStyle=line.color;
  canvas.beginPath();
  if(k===0){canvas.arc(from[0]*w,from[1]*h,canvas.lineWidth/2,0,Math.PI*2);canvas.fill();return}
  const prev=pts[Math.max(0,k-2)];
  canvas.moveTo((prev[0]+from[0])*.5*w,(prev[1]+from[1])*.5*h);
  // The last, half-length curve runs all the way to the point of lift.
  canvas.quadraticCurveTo(from[0]*w,from[1]*h,(from[0]+to[0])*.5*w,(from[1]+to[1])*.5*h);
  canvas.stroke();
 }
 function playLine(stroke,canvas){
  if(stroke.clear){canvas.clearRect(0,0,w+1,h+1);return}
  const n=stroke.points.length;
  for(let j=0;j<n;j++)segment(stroke,j,canvas);
  if(n>1&&stroke!==drawing)segment(stroke,n,canvas);
 }
 function replay(){
  ctx.clearRect(0,0,w+1,h+1);
  first=history.findLastIndex(s=>s.clear)+1;
  if(!first&&base){ctx.globalCompositeOperation='source-over';ctx.drawImage(base,0,0,w,h)}
  for(let j=first;j<history.length;j++)playLine(history[j],ctx);
 }
 // Keep the last 512+ operations editable and the older writing visible
 // even after a view change, undo or a pressure-sensitive erase.
 function settle(){
  if(history.length<=640)return;
  const old=history.splice(0,128);
  const cut=old.findLastIndex(s=>s.clear)+1;
  if(cut)base=null;
  if(old.length<=cut)return;
  const layer=el('canvas');layer.width=sheet.width;layer.height=sheet.height;
  const c=layer.getContext('2d');c.setTransform(pixel,0,0,pixel,0,0);
  if(base)c.drawImage(base,0,0,w,h);
  for(let i=cut;i<old.length;i++)playLine(old[i],c);
  base=layer;
 }
 function append(e){
  const pts=drawing.points,prev=pts[pts.length-1],xy=point(e,prev);
  if(!xy.every(Number.isFinite)||Math.hypot((xy[0]-prev[0])*w,(xy[1]-prev[1])*h)<.43)return;
  pts.push(xy);segment(drawing,pts.length-1);
 }
 function finish(e){
  if(!drawing||(e&&e.pointerId!==id))return;
  const pid=id;
  if(e?.type==='pointerup')append(e);
  if(drawing.points.length>1)segment(drawing,drawing.points.length);
  drawing=null;currentBox=null;id=null;cursor.hidden=true;
  if(sheet.hasPointerCapture(pid))sheet.releasePointerCapture(pid);
  settle();update();
 }
 function place(){
  if(!pos)return;
  const {offsetWidth:cw,offsetHeight:ch}=bar;
  bar.style.left=clip(pos[0]*w,cw/2+5,w-cw/2-5)+'px';
  bar.style.top=clip(pos[1]*h-ch/2,5,h-ch-5)+'px';
  bar.style.bottom='auto';
 }
 function resize(width,height){
  finish();w=width;h=height;
  pixel=clip(sheet.getBoundingClientRect().width/w*devicePixelRatio,.8,3);
  sheet.width=Math.round(w*pixel);sheet.height=Math.round(h*pixel);
  ctx.setTransform(pixel,0,0,pixel,0,0);replay();place();
 }
 const swatches=palette.map((color,i)=>{
  const dot=button('swatch','Ink '+swatchNames[i].toLowerCase(),()=>choose(i));
  dot.style.setProperty('--paint',color);return dot;
 });
 const sample=el('i','stroke-sample');
 const thickness=button('tool','Line width',()=>{cfg.width=cfg.width===10?4:cfg.width===4?7:10;update();notify()},sample);
 const erase=button('tool','Eraser',eraser,icon('eraser',23));
 const u=button('tool','Undo • Ctrl+Z',undo,icon('undo',23));
 const r=button('tool','Redo • Ctrl+Y',forward,icon('redo',23));
 const bin=button('tool','Clear markings • C',clear,icon('clear',22));
 const move=button('ink-grip','Drag the palette • Double click to re-center',null,el('i'));
 const fold=button('tool fold-ink','Collapse or expand drawing tools',()=>{cfg.fold=!cfg.fold;update();notify()},icon('collapse',22));
 bar.append(move,fold,...swatches,thickness,erase,u,r,bin,button('ink-done','Put the pen away • P',toggle,'Done'));
 move.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  e.preventDefault();
  const box=sheet.getBoundingClientRect(),b=bar.getBoundingClientRect();
  const p=relative(sheet,e);
  drag={id:e.pointerId,box,dx:b.x+b.width/2-e.clientX,dy:b.y+b.height/2-e.clientY,
   origin:p&&[bar.offsetLeft/w-p[0],(bar.offsetTop+bar.offsetHeight/2)/h-p[1]]};
  move.setPointerCapture(e.pointerId);
 });
 move.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.id)return;
  const {box,dx,dy}=drag;
  const p=drag.origin&&relative(sheet,e);
  pos=p?[p[0]+drag.origin[0],p[1]+drag.origin[1]]:[(e.clientX+dx-box.left)/box.width,(e.clientY+dy-box.top)/box.height];place();
 });
 move.addEventListener('lostpointercapture',()=>drag=null);
 move.addEventListener('dblclick',()=>{pos=null;bar.style.left=bar.style.top=bar.style.bottom=''});
 function mark(b,on){
  b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));
 }
 function update(){
  sheet.classList.toggle('writing',cfg.active);sheet.classList.toggle('rubbing',cfg.eraser);
  bar.hidden=!cfg.active;
  cursor.hidden=true;
  if(!cfg.active)return;
  sample.style.height=cfg.width+'px';sample.style.background=cfg.color;
  swatches.forEach((dot,i)=>mark(dot,!cfg.eraser&&cfg.color===palette[i]));
  mark(erase,cfg.eraser);
  u.disabled=!history.length;r.disabled=!redo.length;
  bin.disabled=!history.length&&!base||!!history.at(-1)?.clear;
  bar.classList.toggle('folded',cfg.fold);bar.style.setProperty('--tip',cfg.color);
  fold.setAttribute('aria-expanded',String(!cfg.fold));
  place();
 }
 function eraser(){cfg.eraser=!cfg.eraser;update();notify()}
 function choose(i){if(!palette[i])return;cfg.color=palette[i];cfg.eraser=false;update();notify()}
 function hover(e){
  if(e.pointerType==='touch'||!cfg.active||!(drawing?.eraser??cfg.eraser)){cursor.hidden=true;return}
  const p=point(e);cursor.hidden=false;
  cursor.style.transform='translate3d('+(p[0]*w-20)+'px,'+(p[1]*h-20)+'px,0)';
 }
 function down(e){
  const rubber=e.button===5||(e.pointerType==='pen'&&(e.button===2||e.buttons&32));
  if(!cfg.active||drawing||e.button!==0&&!rubber||e.pointerType==='touch'&&e.isPrimary===false)return;
  e.preventDefault();id=e.pointerId;currentBox=sheet.getBoundingClientRect();
  if(!currentBox.width||!currentBox.height){currentBox=null;id=null;return}
  try{sheet.setPointerCapture(id)}catch{}
  const eraser=cfg.eraser||rubber;
  drawing={color:cfg.color,width:eraser?40:cfg.width,eraser,points:[point(e)]};
  history.push(drawing);redo=[];segment(drawing,0);hover(e);
 }
 sheet.addEventListener('pointerdown',down);
 sheet.addEventListener('pointermove',e=>{
  if(!drawing){hover(e);return}
  if(e.pointerId!==id)return;
  const batch=e.getCoalescedEvents?.();
  for(const item of batch||[])append(item);
  append(e);hover(e);
 });
 sheet.addEventListener('pointerleave',()=>cursor.hidden=true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])sheet.addEventListener(name,finish);
 sheet.addEventListener('contextmenu',e=>{e.preventDefault();if(cfg.active&&e.pointerType!=='pen'&&!drawing)toggle()});
 function toggle(){finish();cfg.active=!cfg.active;cfg.eraser=false;update();notify()}
 function undo(){if(history.length&&!drawing){redo.push(history.pop());replay();update()}}
 function forward(){if(redo.length&&!drawing){history.push(redo.pop());replay();update()}}
 function clear(){
  finish();
  if((history.length||base)&&!history.at(-1)?.clear){
   history.push({clear:true});redo=[];settle();replay();update();
  }
 }
 function reset(){finish();base=null;history=[];redo=[];replay();update()}
 update();return {cfg,toggle,undo,forward,clear,reset,resize,hasInk:()=>!!((history.length||base)&&!history.at(-1)?.clear),choose,eraser,finish,update,active:()=>cfg.active};
}
module.exports={ink};
