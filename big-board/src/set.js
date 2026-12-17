'use strict';
const {svg,div,span}=require('./ui');

// All artwork is local geometry. Screen content stays in the normal input
// plane. A ruler, a drawn stroke and the underlying county share coordinates.
const url=id=>'url(#bb26-'+id+')';
function gradient(name,horiz,stops){
 const g=svg('linearGradient',{id:'bb26-'+name,x2:horiz?'100%':'0%',y2:horiz?'0%':'100%'});
 for(const [i,c] of stops.entries()){
  const [color,pos=i/(stops.length-1),opacity=1]=Array.isArray(c)?c:[c];
  g.append(svg('stop',{offset:pos,'stop-color':color,'stop-opacity':opacity}));
 }
 return g;
}
function riser(){
 const art=svg('svg',{viewBox:'0 0 2220 278',preserveAspectRatio:'none',class:'physical-floor26','aria-hidden':true});
 const defs=svg('defs',{});
 const grad=(key,h,c)=>defs.append(gradient(key,h,c));
 grad('stage',true,['#112450','#2f4285','#c4c5e4','#d3d5eb','#bfc0d9','#937397','#342041']);
 grad('polish',false,[['#111734',0,.6],['#12326b',.22,.41],['#e0e9ff',.63,.23],['#1e2343',1,.07]]);
 grad('rim',false,['#fbffff','#b3bddc','#3461ba','#080d2f','#3b3e61']);
 grad('shiny',true,['#1a2457','#e2edff','#303f80','#5d75c8','#d1ebff','#364379']);
 grad('white',false,['#6f759b','#e4e9ff','#ffffff','#e3e8fe','#747494']);
 grad('blue',false,['#25156f','#1639a3','#195ad5','#1b52c7','#001655']);
 grad('red',false,['#4b152c','#d01735','#e22e32','#fa3449','#7c1023']);
 grad('blueShine',true,['#162280','#3068ff','#83caff','#b1d6ff','#426afa','#395ac6']);
 grad('redShine',true,['#993234','#eb2f3a','#facbd4','#fa717f','#e42545','#691327']);
 grad('backGlow',true,['#123561','#457bfc','#f4ecf9','#f89cb8','#eb3342','#413453']);
 grad('shade',false,[['#130b2a',0,.4],['#fff',1,0]]);
 grad('screenFoot',false,['#fff','#d1d7f6','#9da3c2','#444865','#f7ebf1','#9492a6']);
 art.append(defs);
 const path=(d,fill,opacity=1,attrs={})=>svg('path',{d,fill,opacity,...attrs});
 const rect=(x,y,width,height,fill,attrs={})=>svg('rect',{x,y,width,height,fill,...attrs});
 art.append(rect(0,0,2220,278,url('stage')),rect(0,0,2220,174,url('backGlow')),rect(0,152,2220,126,url('polish')));
 // The control room's diffused light bars extend into a polished floor.
 for(let i=0;i<66;i++){
  const x=i*35-20,near=x+(x-1060)*.14,bright=i%5===1;
  const width=bright?12:i%2===0?20:2;
  art.append(path('M'+x+' 154h'+width+'L'+(near+width*1.32)+' 278H'+near+'Z',bright?'#ecf8ff':i%2?'#a5bdeb':'#342861',i%3===1?.26:.12));
 }
 for(const x of [66,146,248,321,466,522,688,752,859,1217,1411,1533,1718,1902,1997,2105,2154]){
  art.append(rect(x,0,34,154,url('shiny')),rect(x+7,0,3,153,'#efffff'),rect(x-7,0,6,149,'#0c183c',{opacity:.68}));
 }
 for(const [x,n] of [[0,616],[610,1610]]){
  const g=svg('g',{transform:'translate('+x+' 0)'});
  for(let i=0;i<4;i++){
   const w=n/4,a=i*w;
   g.append(rect(a,0,w-2,161,url(i%2?'red':'blue'),{opacity:.81}));
   for(let j=20;j<w-12;j+=26){
    const x=a+j;
    g.append(rect(x,0,3,164,'#eeeef6',{opacity:.32}),rect(x+4,0,1.4,164,'#180f32',{opacity:.46}));
   }
  }
  for(let j=0;j<3;j++)g.append(rect(0,35+j*57,n,6,url('white')));
  art.append(g);
 }
 art.append(rect(0,69,2220,73,url('shade')),rect(0,128,2220,25,url('shiny')),rect(0,146,2220,10,url('rim')));
 for(const [x,w] of [[80,489],[676,1449]]){
  // Two steel supports and an illuminated, stepped face below each screen.
  const group=svg('g',{transform:'translate('+x+' 0)'});
  for(let s=0;s<2;s++){
   const mid=(.18+.64*s)*w;
   group.append(rect(mid-62,12,124,166,url('shiny')),rect(mid-30,13,60,156,url('white')));
  }
  group.append(path('M-66 155H'+(w+58)+'L'+(w+107)+' 229H-98Z','#151638',.67));
  const step=w>500?63:35;
  const nw=w-2*step;
  const lip=(y,x,end,c,thick=10)=>{
   group.append(path('M'+x+' '+y+'H'+end+'l12 13H'+(x-10)+'Z',url(c)),
    rect(x-10,y+13,end-x+22,thick,url('rim'),{rx:1.5}));
  };
  group.append(rect(step,32,nw,145,url('white')));
  for(let i=0;i<3;i++){
   const y=158+i*20,left=step-12-i*25,right=w-step-12+i*18;
   group.append(rect(left,y-13,right-left,26,url(i===2?'screenFoot':i===1?'white':'red')));
   const k=left+(right-left)*.36;
   group.append(rect(left,y-12,k-left,25,url('blue')),rect(k-6,y-11,6,24,url('shiny')));
   lip(y,left,right,i===1?'white':i===0?'redShine':'screenFoot',i===2?12:8);
   group.append(path('M'+left+' '+y+'H'+k+'l-4 12H'+(left-10)+'Z',url('blueShine')));
  }
  group.append(path('M'+(step-68)+' 223H'+(w+18)+'l83 56H'+(step-147)+'Z',url('polish'),.65));
  const front=rect(step-74,226,nw+145,9,url('backGlow'));
  front.setAttribute('opacity','.67');group.append(front);
  art.append(group);
 }
 art.append(rect(0,244,2220,34,url('polish'),{opacity:.39}),path('M0 246L2220 245V247L0 249Z','#e3e3ff',.2));
 return art;
}
function roundFrame(key){
 return div('physical-unit26 '+key,
  div('physical-fascia26',div('physical-groove26',span('physical-eye26')),span('physical-ready26')));
}
function makeSet(){
 const wall=div('physical-set26',div('physical-gallery26'),div('physical-wall26'),riser(),
   roundFrame('watch-screen26'),roundFrame('large-screen26'));
 wall.setAttribute('aria-hidden','true');
 return wall;
}
module.exports={makeSet};
