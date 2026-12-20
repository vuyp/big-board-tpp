'use strict';
const atlas=require('../data/usa.json');
const {states}=atlas;
const cityIndex=require('./cities');
const {tone,hue}=require('./look');
const land26='#bc842d',border26='#1d2637';
const localShapes=(s,v)=>s===v.state&&v.sections||v.towns?.shapes||v.frame.settings?.regions?.[s]||counties(s);
const {ids,names}=require('./names');
const {resolved,overallState,limit,displayPct,sum}=require('./results');
const {change,sides,layerName}=require('./comparison');
const {classicColors,button,icon,clip,ticketColor,colors,subdued,fmt,pct,div,el,span}=require('./ui');
const areas=new Map(),projected=new WeakMap(),extents=new WeakMap();
// Congressional geometry uses the atlas plane and absolute M/L paths.
// Compute the visible extent once per immutable boundary, including islands.
function districtExtent(shape){
 if(!shape)return null;
 if(shape.b)return shape.b;
 if(!extents.has(shape)){
  const b=rectOfD(shape.d);
  extents.set(shape,b[2]>0&&b[3]>0?b:null);
 }
 return extents.get(shape);
}
function districtContext(source){
 const s=states[source?.stateId];
 if(!source||source.geographic||!s||!source.national?.length||s.id==='AK'||s.id==='HI'&&!source.fittedIslands)return source;
 if(!projected.has(source)){
  const cities=s.cities.map((c,i)=>({name:c.n,x:c.p[0],y:c.p[1],level:i,cap:c.cap}));
  projected.set(source,{...source,geographic:true,fromPlan:true,viewBox:s.b,districts:source.national,cities});
 }
 return projected.get(source);
}
const nationally=ids.filter(id=>states[id]).map(id=>states[id]);
const country=atlas.b;
const pointIn=(b,x,y)=>x>=b[0]&&y>=b[1]&&x<=b[0]+b[2]&&y<=b[1]+b[3];
const center=b=>[b[0]+b[2]*.5,b[1]+b[3]*.5];
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(hex,back,t)=>{
 const p=parseInt(hex.slice(1),16),q=parseInt(back.slice(1),16);
 return 'rgb('+[16,8,0].map(s=>Math.round(mix((p>>s)&255,(q>>s)&255,t))).join(',')+')';
};
function path(shape){
 if(!shape.path)Object.defineProperty(shape,'path',{value:new Path2D(shape.d)});
 return shape.path;
}
function counties(s){
 if(!s||!states[s])return [];
 if(!areas.has(s))areas.set(s,require('../data/'+s+'.json'));
 return areas.get(s);
}
function candidatesColor(c,party){return ticketColor(c,party)}
function shade(r,view,county=false){
 if(!r)return view.newLook?view.detail?'#59677a':'#54667b':colors.off;
 if(view.mapMode==='in')return r.unknownPct?colors.U:blend('#167848','#e5eeec',r.done?0:1-limit(r.counted));
 if((view.layer||view.mapMode==='shift')&&view.mapMode!=='now'){
  const prior=view.previous?.get(r)||view.previous?.get(r.id);
  const neutral='#53677d';
  if(!prior)return neutral;
  if(view.mapMode==='then'){
   const old=prior.win||prior.lead;
   return old?view.newLook?tone(old):candidatesColor(old):neutral;
  }
  if(view.mapMode==='changes'){
   const p=sides(r,prior,county);
   return p==='same'?'#e7ebf1':p?(view.newLook?hue:colors)[p]:neutral;
  }
  const swing=change(r,prior);
  if(swing==null)return neutral;
  return blend(swing>0?'#0b61c5':'#b8201d','#f3f2f2',1-limit(Math.abs(swing)/15));
 }
 if(view.mapMode==='margin'){
  const c=county?r.lead:r.lead||r.win;
  if(!c)return colors.U;
  return blend(candidatesColor(c,view.party),'#f3f4f4',Math.max(0,.78-2.8*r.margin));
 }
 const selected=county?r.lead:view.mapMode==='lead'?r.lead:r.win;
 if(view.newLook&&!view.road){
  const filtered=!view.state&&view.lists?.ids&&!view.lists.ids.has(r.id);
  if(!selected){
   if(filtered)return blend(!r.total&&r.start>view.frame.t?'#f6f6f5':'#ffbc31','#0f1f36',.77);
   if(county||!r.total&&r.status==='open'&&r.start>view.frame.t)return '#f6f6f5';
   return '#ffbc31';
  }
  return filtered?blend(tone(selected,view.party),'#0f1f36',.76):tone(selected,view.party);
 }
 return view.classic&&!view.party?(classicColors[selected?.party]||classicColors.U):candidatesColor(selected,view.party);
}
function stateTone(id,v){
 const races=v.groups.get(id);
 if(v.road)return v.road.tone(id);
 if(!races?.length)return colors.off;
 if(v.primary&&v.type!=='president'&&!['in','shift','margin'].includes(v.mapMode)){
  const a=races.filter(r=>v.mapMode==='lead'?r.total:resolved(r));
  if(!a.length)return colors.U;
  const hue=v.party==='N'?'#8360b7':colors[v.party]||colors.I;
  return a.length===races.length?hue:blend(hue,colors.U,.72*(1-a.length/races.length));
 }
 if(races.length===1)return shade(races[0],v);
 if(v.layer&&v.mapMode!=='now'){
  const samples=races.map(r=>shade(r,v));
  return samples.every(x=>x===samples[0])?samples[0]:'#53677d';
 }
 if(v.mapMode==='in'){
  if(v.frame.settings.replay){
   const valid=races.filter(r=>!r.unknownPct);
   return shade({counted:valid.length?sum(valid,r=>r.counted)/valid.length:0},v);
  }
  const valid=sum(races,r=>r.expected);
  return shade({counted:valid?sum(races,r=>r.total)/valid:0},v);
 }
 const who=overallState(races,v.mapMode==='lead'?'lead':'call');
 if(!who)return colors.U;
 const settled=races.filter(r=>(v.mapMode==='lead'?r.lead:r.win)?.party===who).length;
 return blend(colors[who],colors.U,.62*(1-settled/races.length));
}
function dim(id,v){
 const list=v.groups.get(id);
 if(!list?.length)return v.newLook?'#374861':subdued.off;
 const side=overallState(list,v.mapMode==='lead'?'lead':'call');
 if(v.newLook)return side==='D'?'#004f91':side==='R'?'#a52e30':side==='I'?'#535d6c':land26;
 if(v.classic&&['D','R'].includes(side))return side==='D'?'#114688':'#99162b';
 return subdued[side]||subdued.U;
}
// Where labels are unusually crowded, keep the same cities and alignments as
// the election-night map. Other states use the capital and population order.
const labels={
 PA:{Harrisburg:'l',Philadelphia:'l',Pittsburgh:'t',Erie:'r',Scranton:'b',Allentown:'l'},
 GA:{Atlanta:'t',Augusta:'l',Macon:'r',Columbus:'r',Albany:'t',Valdosta:'b',Savannah:'l'},
 MI:{Lansing:'l',Detroit:'l','Grand Rapids':'l',Flint:'r',Marquette:'t','Traverse City':'l',Kalamazoo:'b'},
 WI:{Madison:'l',Milwaukee:'l','Green Bay':'r','Eau Claire':'t','La Crosse':'r',Wausau:'t'},
 AZ:{Phoenix:'r',Tucson:'b',Yuma:'r',Flagstaff:'t','Lake Havasu City':'r'},
 NV:{'Carson City':'l',Reno:'t','Las Vegas':'r',Elko:'t'},
 NC:{Raleigh:'t',Charlotte:'b',Greensboro:'t',Asheville:'b',Wilmington:'r',Fayetteville:'l'},
 MS:{Jackson:'l',Tupelo:'r',Meridian:'r',Southaven:'t',Greenville:'l',Vicksburg:'l',Hattiesburg:'b',Biloxi:'r',Gulfport:'b',Natchez:'l'},
 NE:{Lincoln:'b',Omaha:'t','North Platte':'t',Scottsbluff:'t','Grand Island':'l',Kearney:'b'},
 NY:{Albany:'r',Buffalo:'b',Rochester:'t',Syracuse:'t','New York':'l',Binghamton:'b'},
 FL:{Tallahassee:'t',Miami:'r',Jacksonville:'r',Orlando:'r',Tampa:'l','Fort Myers':'l',Pensacola:'t','Fort Lauderdale':'r',Kissimmee:'b','West Palm Beach':'r',Gainesville:'l'},
 IL:{Springfield:'r',Chicago:'r',Peoria:'l',Rockford:'t',Champaign:'r','East St. Louis':'l'},
 TX:{Austin:'l',Dallas:'t',Houston:'r','San Antonio':'b','Fort Worth':'l','El Paso':'r','Corpus Christi':'r',Amarillo:'b',Lubbock:'r',McAllen:'r',Midland:'l',Laredo:'l',Waco:'r',Beaumont:'r'},
 SC:{Columbia:'t',Charleston:'r','Myrtle Beach':'r',Greenville:'t',Florence:'l',Spartanburg:'b','Rock Hill':'r'},
 OH:{Columbus:'t',Cleveland:'r',Cincinnati:'r',Akron:'b',Dayton:'l',Toledo:'t',Youngstown:'r'},
 MN:{'Saint Paul':'r','St. Paul':'r',Minneapolis:'l',Duluth:'t',Rochester:'r','St. Cloud':'l',Moorhead:'r'},
 NH:{Concord:'t',Manchester:'r',Portsmouth:'r',Nashua:'b',Berlin:'r',Keene:'l'},
 ME:{Augusta:'t',Portland:'r',Bangor:'r',Lewiston:'l','Presque Isle':'r'},
 VA:{Richmond:'r',Norfolk:'r',Roanoke:'t',Lynchburg:'b',Charlottesville:'t',Arlington:'t'}
};
function fitsBox(a,b){return a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1]}
const rectOfD=d=>{
 const coords=d.match(/-?\d+\.?\d*/g)?.map(Number)||[];
 let x=Infinity,y=Infinity,x2=-Infinity,y2=-Infinity;
 for(let k=0;k<coords.length-1;k+=2){x=Math.min(x,coords[k]);x2=Math.max(x2,coords[k]);y=Math.min(y,coords[k+1]);y2=Math.max(y2,coords[k+1])}
 return [x,y,x2-x,y2-y];
};
function mapLayer(stage,handlers){
 const water=require('./coast').waterLayer();
 const canvas=el('canvas','geo');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Election map. Select a state or use the race finder.');
 const ctx=canvas.getContext('2d',{alpha:false}),hit=document.createElement('canvas').getContext('2d');
 const label=div('map-hover');label.hidden=true;
 const status=div('map-signal');status.hidden=true;
 const legend=div('map-legend');legend.hidden=true;
 let legendKey='';
 function compareLegend(v){
  const current=v.layer?.example;
  const label=current?layerName(current,true):'No match';
  const scope=v.layer.count;
  const ready=v.layer.rows.size;
  const k=[label,scope,ready,v.mapMode,v.frame.year,!!v.state].join('|');
  if(k===legendKey)return;
  legendKey=k;
  const labelButton=button('map-year26','Choose a comparison • Shift+L',handlers.comparison,
   span('',label),span('map-scopes26',ready+' / '+scope),icon('down',15,2.5));
  const top=div('map-date26',labelButton,button('end-layer26','Close comparison',()=>handlers.layer('call'),icon('close',16,2.6)));
  const bottom=div('map-modes26');
  for(const [mode,caption,tip] of [['now',String(v.frame.year),'Current results'],['then',current?.firstRound?'Nov 3':current?.year||'Then','Earlier results'],['shift','Shift','Change in margin'],['changes','Flips','Switches between Democrats and Republicans']]){
   const b=button(mode===v.mapMode?'map-on26':'',tip,()=>handlers.layer(mode),String(caption));
   b.setAttribute('aria-pressed',String(mode===v.mapMode));bottom.append(b);
  }
  legend.replaceChildren(top,bottom);
  if(v.mapMode==='shift')legend.append(div('compare-scale26',div('legend-text',span('','R +15'),span('','Pts'),span('','D +15')),div('legend-rule shift')));
  if(v.mapMode==='changes')legend.append(div('legend-text flip-colors26',span('','To GOP'),span('','Held'),span('','To Dem')));
 }
 // Keep pointer feedback off the expensive national counties layer.
 // Crossing one boundary should redraw two shapes, not 3,000 counties.
 const rollover=el('canvas','rollover');
 rollover.setAttribute('aria-hidden','true');
 const ink=rollover.getContext('2d');
 let hoverJob=0,painted=false;
 stage.append(canvas,rollover,label,status,legend);
 let v=null,camera=null,home=null,ratio=1,anim=0,hover=null,hoverPoint=null,tipTimer=null,drag=null,geo=[],off=false;
 let W=0,H=0,key='',cacheD=null,drawJob=0,pinch=null,flight=null,arrival=0,landmark=null;
 const fingers=new Map();
 let smallTargets=[];
 const fit=(b,w,h,x,y)=>{
  const k=Math.min(w/b[2],h/b[3]);const [px,py]=center(b);
  return {x:x+w/2-px*k,y:y+h/2-py*k,k};
 };
 const world=()=>{
  const extra=v.volume&&!v.volume.columnOnly?39:v.layer&&!legend.hidden?(W-v.mapInset>=584?48:103):0;
  const inset=v.volume||v.districtView?.grid||v.frameSeat||v.newLook&&v.districtLayers||v.layer?Math.max(0,v.mapInset):0;
  if(v.districtView){
   const a=v.districtView.viewBox.map(Number);
   const state=fit(a,Math.max(72,W-132-inset),H-42-extra,30+inset,21+extra);
   if(v.planSeat&&!v.statewideFrame){
    const b=districtExtent(v.planSeat);
    if(b?.every(Number.isFinite)&&b[2]>0&&b[3]>0){
     // Leave room for adjacent seats and names. Shift+Z
     // can still move closer. Keep panning and zoom-out tied to the state.
     const width=Math.max(76,W-79-inset),height=Math.max(96,H-extra-35);
     const at=fit(b,width*.66,height*.66,8+inset+width*.17,extra+15+height*.17);
     if(at.k>state.k*1.12)return {...at,min:state.k*.72,wide:state};
    }
   }
   return state;
  }
  if(v.sheet)return fit(country,W-22,H-114,11,93);
  if(!v.state&&v.lists?.page)return fit(country,W-84,H-105,11,86);
  if(!v.state)return fit(country,W-(v.road?104:77),H-52-extra,v.road?21:9,34+extra);
  const b=states[v.state].b;
  const rail=v.newLook&&!v.railHidden,margin=rail?32:v.railHidden?35:43;
  const frame=fit(b,Math.max(92,W-(rail?127:v.railHidden?70:118)-inset),H-65-extra,margin+inset,38+extra);
  if(v.frameSeat&&v.districtLayers&&!v.statewideFrame){
   const district=districtExtent(v.districtMask);
   if(district){
    const geoInset=v.mapInset;
    const crop=fit(district,Math.max(70,W-161-geoInset),H-110-extra,55+geoInset,53+extra);
    if(crop.k>frame.k*1.10||inset>0)return {...crop,min:Math.min(frame.k,crop.k)*.72};
   }
  }
  return frame;
 };
 // Follow a district, county or municipal reporting area. Use its legal
 // bounds, not the centroid used for map labels. Some of the longest
 // districts have a label point very close to one end.
 let following=false;
 const zoomLimit=()=>home.k*(v.districtView||v.towns?40:v.state?25:18);
 function targetView(){
  if(!home||!camera||!v?.state||v.road||v.sheet||v.waiting||v.overview)return null;
  let box;
  if(v.selection){
   const selected=v.selection.keys;
   let top=Infinity,left=Infinity,right=-Infinity,bottom=-Infinity;
   for(const area of geo){
    if(!selected.has(area.k)||!area.b)continue;
    const [x,y,w,h]=area.b;
    top=Math.min(y,top);left=Math.min(x,left);right=Math.max(x+w,right);bottom=Math.max(y+h,bottom);
   }
   box=[left,top,right-left,bottom-top];
  }else{
   const shape=v.picked!=null?geo.find(q=>q.k===v.picked):v.statewideFrame&&v.districtMask;
   if(!shape)return null;
   box=shape.b||districtExtent(shape);
  }
  if(!box||!box.every(Number.isFinite)||box[2]<=0||box[3]<=0)return null;
  const left=Math.max(0,v.mapInset||0),right=v.railHidden?12:71;
  const top=v.volume&&!v.volume.columnOnly?44:v.layer&&!legend.hidden?(W-left>=584?53:112):0;
  const w=Math.max(v.selection?46:76,W-left-right),h=Math.max(95,H-top-26);
  const [u,y]=center(box);
  const k=clip(Math.min(w/box[2],h/box[3])*(v.selection?.rows.length>1 ? .84 : v.planSeat&&!v.statewideFrame ? .845 : v.districtView ? .724 : .624),v.selection?.rows.length>1?home.k*.075:home.k,zoomLimit());
  return respond({x:left+w*.5-u*k,y:top+h*.5+6-y*k,k},!!v.selection);
 }
 // Frame a locality in context. A comparison can slide over the map
 // without restarting a zoom or pushing the selected area off the edge.
 function present(before,moved){
  following=false;landmark=null;
  const shot=v.program;
  if(!moved&&before?.program===shot)return;
  clearHover();
  if(!v.state||!v.county||!camera||!home){
   if(!moved&&camera&&home&&(before?.county||!before?.program))fly({...home},500,true);
   return;
  }
  const area=geo.find(q=>q.k===v.county);
  if(!area?.b||!area.p)return;
  const same=before?.county===v.county&&before?.race?.id===v.race?.id;
  const [x,y,w,h]=area.b;
  const left=v.mapInset+16,right=W-(v.railHidden?16:84),width=right-left;
  if(width<62||!w||!h)return;
  const target=flight?.to||camera;
  const projected=area.p[0]*target.k+target.x;
  const stays=same&&!moved&&projected>left+30&&projected<right-30;
  if(stays)return;
  const max=shot.zoom==='close'?2.55:v.sections?1.28:1.54;
  const k=clip(Math.min(width/w,H/h)*.48,home.k,home.k*max);
  const cx=x+w*.5,cy=y+h*.5;
  // Keep a little more of the surrounding state in the shot, especially
  // when the county is on a coast. The label point is always inside.
  const pad=Math.min(width*.25,94);
  const goal=respond({k,x:left+width*.50-cx*k,y:H*.50-cy*k});
  const anchor=area.p[0]*k+goal.x;
  goal.x+=clip(anchor,left+pad,right-pad)-anchor;
  fly(goal,same?365:565,true);
 }
 function follow(){
  if(following){fitMap();return true}
  const to=targetView();if(!to)return false;
  clearHover();landmark=null;following=true;fly(to,490,true);return true;
 }
 function fitMap(){
  following=false;landmark=null;clearHover();if(home)fly({...home},350,true);
 }
 const respond=(cam,group=false)=>{
  const p=home.wide||home;
  const scale=clip(cam.k,group?home.k*.075:p.min??p.k*.72,zoomLimit());
  const wx=(W/2-p.x)/p.k,wy=(H/2-p.y)/p.k;
  const maxX=(.34+.52*scale/p.k)*W+(group?v.mapInset/2:0),maxY=(.34+.52*scale/p.k)*H;
  return {x:clip(cam.x,W/2-wx*scale-maxX,W/2-wx*scale+maxX),y:clip(cam.y,H/2-wy*scale-maxY,H/2-wy*scale+maxY),k:scale};
 };
 const screen=(x,y)=>[x*camera.k+camera.x,y*camera.k+camera.y];
 const inv=(x,y)=>[(x-camera.x)/camera.k,(y-camera.y)/camera.k];
 const pixel=(ev)=>{
  const p=require('./lens').relative(canvas,ev);
  if(p)return [p[0]*W,p[1]*H];
  const rect=canvas.getBoundingClientRect();
  return [(ev.clientX-rect.left)*W/rect.width,(ev.clientY-rect.top)*H/rect.height];
 };
 function sizes(){
  const r=canvas.getBoundingClientRect();
  const want=clip(r.width/W*(window.devicePixelRatio||1),.65,3);
  ratio=want;
  const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;rollover.width=w;rollover.height=h;painted=false}
 }
 // Lighter paths are for the nationwide view. Keep the full geometry
 // for touch, hover, labels, location lookup and every close-up.
 function displayPath(shape){
  if(!shape.lite||v.towns||camera.k>1.18||camera.k*ratio>1.27)return path(shape);
  if(!shape.previewPath)Object.defineProperty(shape,'previewPath',{value:new Path2D(shape.lite)});
  return shape.previewPath;
 }
 function polygon(shp,fill,border,weight){
  const p=displayPath(shp);
  if(fill){ctx.fillStyle=fill;ctx.fill(p,'evenodd')}
  if(border&&weight>0){ctx.lineWidth=weight/camera.k;ctx.strokeStyle=border;ctx.stroke(p)}
 }
 function patterned(shp,tone){
  if(!Array.isArray(tone))return polygon(shp,tone,v.newLook&&!v.road?border26:'rgba(255,255,255,.92)',v.newLook&&!v.road?1.8:1.15);
  polygon(shp,tone[0]);ctx.save();ctx.clip(displayPath(shp),'evenodd');
  const width=43/camera.k;
  const [x,y,w,h]=shp.b;
  ctx.fillStyle=tone[1];ctx.beginPath();
  for(let j=x-h;j<=x+w;j+=width){ctx.moveTo(j,y+h);ctx.lineTo(j+h,y);ctx.lineTo(j+h+width*.5,y);ctx.lineTo(j+width*.5,y+h)}
  ctx.fill();ctx.restore();polygon(shp,null,'#fff',1.2);
 }
 function seatColor(r){
  if(v.primary&&!v.state&&v.mapMode!=='in'){
   return (v.mapMode==='lead'?r?.total:resolved(r))?v.party==='N'?'#8360b7':colors[v.party]:r?colors.U:colors.off;
  }
  // Keep nearby seats with no reported vote subdued behind a selected
  // district. The gold tone distinguishes an active count without a call.
  if(v.newLook&&v.districtLayers&&v.mapMode==='call'&&!r?.total&&!r?.win)return '#9fadd0';
  return shade(r,v);
 }
 function countyShape(s,frame){
  const area=v.nationMap?.get(s.id);
  if(!area)return false;
  const scale=camera.k/home.k;
  polygon(s,colors.U);
  const shapes=area.slices?.every(unit=>unit.sections)?null:localShapes(s.id,v);
  const clipState=!!(area.slices&&v.type==='usHouse'&&!v.frame.settings?.reference);
  if(clipState){ctx.save();ctx.clip(displayPath(s),'evenodd')}
  for(const unit of area.slices||[area]){
   if(unit.shape){
    if(unit.shape.b&&!fitsBox(unit.shape.b,frame))continue;
    ctx.save();ctx.clip(displayPath(unit.shape),'evenodd');
   }
   for(const co of unit.sections||shapes){
    const loc=unit.data.get(co.k);
    if(!fitsBox(co.b,frame)||!loc&&unit.shape)continue;
    polygon(co,shade(loc,v,true),v.newLook?'#1d2637ad':'rgba(255,255,255,.68)',clip(.32*Math.sqrt(scale),.27,1.2));
   }
   if(unit.shape)ctx.restore();
  }
  if(area.slices)for(const {shape} of area.slices)polygon(shape,null,v.newLook?'#19293cec':'#fff',clip(.76*Math.sqrt(scale),.68,2.3));
  if(clipState)ctx.restore();
  return true;
 }
 function houseShape(s,frame){
  if(v.type!=='usHouse')return false;
  const layers=(v.houseMap||v.frame.districts)?.read?.(s.id)?.national;
  if(!layers?.length||!v.groups.has(s.id)||!v.state&&!v.houseMap)return false;
  const results=new Map(v.groups.get(s.id).map(r=>[Number(r.district),r]));
  // The 2026 reference districts already share a clipped outline.
  // Avoid clipping and painting the same coast three times per seat.
  if(v.frame.settings?.midterms){
   const border=v.newLook?'#192a3bd9':'rgba(250,252,255,.76)';
   const width=clip((v.newLook?.65:.37)*Math.sqrt(camera.k/home.k),.34,1.5);
   for(const d of layers){
    if(d.b&&!fitsBox(d.b,frame))continue;
    polygon(d,seatColor(results.get(d.number)),border,width);
   }
   return true;
  }
  ctx.save();ctx.clip(displayPath(s),'evenodd');
  const visible=layers.filter(d=>!d.b||fitsBox(d.b,frame));
  const colorsHere=visible.map(d=>seatColor(results.get(d.number)));
  const max=Math.min(7,Math.max(2,camera.k*9));
  // Trimming to a common coast prevents small slivers where source files
  // use different levels of simplification, especially on islands.
  polygon(s,colorsHere[0]||colors.U);
  if(camera.k>1.18||camera.k*ratio>1.27){
   visible.forEach((d,i)=>polygon(d,null,colorsHere[i],max));
  }
  const border=v.newLook?'#192a3bd9':'rgba(250,252,255,.76)';
  const width=clip((v.newLook?.65:.37)*Math.sqrt(camera.k/home.k),.34,1.5);
  visible.forEach((d,i)=>polygon(d,colorsHere[i],border,width));
  ctx.restore();
  return true;
 }
 function mapKey(){
  if(legend.hidden)return null;
  const free=W-v.mapInset;
  if(!legend.classList.contains('layer26'))return [v.mapInset+6,5,262,72];
  return free>=584?[v.mapInset+5,0,free<755?517:694,58]:[v.mapInset+6,4,268,124];
 }
 function occupied(pin){
  const key=mapKey(),out=key?[key]:[];
  if(pin)out.push([pin.x0-5,pin.y0-5,pin.wide+10,pin.height+10],[pin.x-14,pin.y-23,28,46]);
  return out;
 }
 function drawCities(extra,fade=1,selectedShapes=[],pin=null,reserved=null){
  const selected=v.state;
  if(!selected||!v.cities||fade<.01)return;
  const magnify=camera.k/(home.wide?.k||home.k);
  const fontSize=v.newLook?clip((W+180)/44,16,23.5):clip((W+180)/46,15,21);
  const placed=reserved||occupied(pin),dots=placed.slice(),points=[];
  const rail=W-(v.railHidden?8:69);
  if(v.newLook){
   for(const shape of selectedShapes){
    const [x0,y0,w,h]=shape.b,[x,y]=screen(x0,y0);
    const rw=w*camera.k,rh=h*camera.k;
    // Protect a small selected area's outline from adjacent place names.
    if(!v.towns&&!v.districtView&&rw<180&&rh<170)placed.push([x-5,y-5,rw+10,rh+10]);
   }
  }
  const curated=v.districtView&&!v.districtView.geographic?null:labels[selected];
  const slim=W<535;
  const caps=states[selected].cities.filter(c=>c.cap).map(c=>c.n);
  const native=v.districtView&&!v.districtView.geographic;
  const primaryCities=native?(v.districtView.cities||[]).map(c=>({n:cityIndex.norm(c.name),p:[c.x,c.y],cap:caps.includes(c.name),pop:10-(c.level||0)})):cityIndex.coreCities(states[selected],labels[selected]).slice();
  if(native)primaryCities.sort((a,b)=>Number(b.cap)-Number(a.cap)||b.pop-a.pop);
  const maxCount=slim?4:8;
  primaryCities.sort((a,b)=>Number(!!curated?.[b.n])-Number(!!curated?.[a.n]));
  for(const c of primaryCities){
   if(magnify<1.23 && (curated?!curated[c.n]:points.length>=maxCount))continue;
   points.push({...c,pos:curated?.[c.n]});
  }
  if(!native&&v.newLook&&!v.towns&&(magnify>1.3||v.districtLayers)){
   const used=new Set(points.map(c=>c.k));
   const minimum=clip(480000/Math.pow(magnify*(v.districtLayers?3.5:1),2.6),650,115000);
   let room=24;
   for(const c of cityIndex.ranked(selected)){
    if(!room||c.pop<minimum)break;
    if(used.has(c.k)||c.k==='newyorkcity')continue;
    const [x,y]=screen(...c.p);
    if(x<v.mapInset+5||x>rail||y<12||y>H-14)continue;
    points.push({...c,secondary:true});used.add(c.k);room--;
   }
  }
  if(v.towns&&magnify>1.65){
   const other=new Set(points.map(row=>row.n));
   const more=geo.filter(q=>!other.has(q.n)&&v.locals.has(q.k)&&Math.min(q.b[2],q.b[3])*camera.k>65)
    .sort((a,b)=>v.locals.get(b.k).total-v.locals.get(a.k).total);
   points.push(...more.map(q=>({...q,town:true})));
  }
  // Neighborhoods are map labels only. Give Census cities precedence
  // and add a few nearby GNIS points only once a metro fills the map.
  if(!native&&v.newLook&&!v.towns&&camera.k>=(pin?19:26)){
   const seen=new Set(points.map(c=>c.k)),pool=[];
   const mid=(v.mapInset+rail)/2;
   for(const c of cityIndex.neighborhoods(selected)){
    const [x,y]=screen(...c.p);
    if(x<v.mapInset+6||x>rail||y<12||y>H-14||seen.has(c.k))continue;
    const shape=v.planSeat||v.sections&&v.districtMask;
    const seat=shape?hit.isPointInPath(path(shape),...c.p,'evenodd'):v.districtLayers&&c.district===+v.race.district;
    const distance=Math.hypot(x-mid,y-H/2);
    pool.push({c,rank:distance-(seat?W*.38:0)-(c.metro===landmark?.metro?92:0)});
   }
   pool.sort((a,b)=>a.rank-b.rank);
   for(const {c} of pool.slice(0,32)){
    if(!seen.has(c.k)){points.push({...c,block:true});seen.add(c.k)}
   }
  }
  if(!slim&&(!v.districtView||v.districtView.geographic))for(const s of extra){
   if(['AK','HI'].includes(selected))continue;
   for(const raw of s.cities){
    const c={...raw,n:cityIndex.norm(raw.n)};
    if(c.pop>=1000000 || (selected==='PA'&&['Buffalo','Baltimore','Washington'].includes(c.n))||c.cap&&c.pop>400000)points.push({...c,neighbor:true,pos:c.n==='Buffalo'?'r':'t'});
   }
  }
  ctx.save();ctx.lineJoin='round';ctx.textAlign='left';ctx.textBaseline='middle';
  let localLabels=0,extraLabels=0,blocks=0;
  const blockLimit=clip(Math.floor((rail-v.mapInset)*H/61500),2,7);
  for(const c of points){
   if(c.town&&localLabels>=7||c.secondary&&extraLabels>=(slim?4:9)||c.block&&blocks>=blockLimit)continue;
   if(pin&&(c.n===landmark.n||c.n==='New York'&&landmark.n==='New York City'))continue;
   const [x,y]=screen(...c.p);
   const dot=c.cap&&!c.neighbor?10:c.block?4:5,marker=[x-dot,y-dot,2*dot,2*dot];
   if(x<v.mapInset+dot||x>rail-dot||y<dot+3||y>H-dot-3||dots.some(b=>fitsBox(b,marker)))continue;
   const chosen=v.newLook&&(v.districtView?selectedShapes[0]:v.districtLayers?v.districtMask:null);
   const outer=chosen&&!hit.isPointInPath(path(chosen),...c.p,'evenodd');
   const high=c.block?fontSize*.845:c.secondary?fontSize*.89:c.neighbor||outer?fontSize*.92:fontSize;
   const text=(c.cap&&!c.neighbor)||v.classic?c.n.toUpperCase():c.n.replace(/,\s*D\.C\.$/,'');
   ctx.font=(v.newLook?'515 ':'500 ')+(high*(v.newLook?.985:.94))+'px BBNarrow, "Arial Narrow", sans-serif';
   const len=ctx.measureText(text).width;
   let rect;
   for(const anchor of new Set([c.pos||'t','t','l','r','b','tl','tr','bl','br'])){
    const delta=anchor.length===2?5:c.cap?11:8;
    const ax=anchor.endsWith('l')?x-len-delta:anchor.endsWith('r')?x+delta:x-len/2;
    const ay=anchor.startsWith('t')?y-high-delta-2:anchor.startsWith('b')?y+delta-2:y-high*.55;
    const r=[ax-3,ay-2,len+6,high+6];
    if(r[0]<v.mapInset+1||r[1]<0||r[0]+r[2]>rail||r[1]+r[3]>H-3||placed.some(b=>fitsBox(b,r)))continue;
    rect=r;break;
   }
   if(!rect)continue;
   if(c.town)localLabels++;
   if(c.secondary)extraLabels++;
   if(c.block)blocks++;
   const zone=c.town?[rect[0]-13,rect[1]-11,rect[2]+26,rect[3]+22]:c.block?[rect[0]-8,rect[1]-6,rect[2]+16,rect[3]+12]:rect;
   placed.push(zone,marker);dots.push(zone,marker);
   ctx.globalAlpha=fade*(outer?.63:c.neighbor?.8:1);
   ctx.fillStyle='white';ctx.strokeStyle=v.newLook?'rgba(12,22,42,.97)':'rgba(19,25,44,.92)';ctx.lineWidth=v.newLook?3.45:2.8;
   ctx.beginPath();
   if(c.cap&&!c.neighbor){
    for(let j=0;j<10;j++){
     const angle=j*Math.PI/5-Math.PI/2,r=j%2===0?(v.newLook?8.1:7):(v.newLook?3.8:3.1);
     ctx.lineTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r);
    }ctx.closePath()
   }else ctx.arc(x,y,c.block?2.6:v.newLook?3.4:3.1,0,Math.PI*2);
   ctx.stroke();ctx.fill();
   const xx=rect[0]+3,yy=rect[1]+rect[3]*.5-.6;
   ctx.strokeText(text,xx,yy);ctx.fillText(text,xx,yy);
  }
  ctx.restore();
 }
 // Use the very same returns, anchor points and rounding as the ticket.
 // Put the active area first and reserve space before placing city labels.
 function localReadings(pin,fade){
  if(v.mapMode!=='in'||!v.state||v.districtView||v.overview||v.volume||v.noPortionMap||
     v.type!=='usHouse'||!v.race?.hasCounties||!v.locals.size||fade<.12)return null;
  const used=occupied(pin);
  const rank=q=>q.k===v.picked?Infinity:q.b[2]*q.b[3];
  const features=geo.filter(q=>q.p&&q.b).sort((a,b)=>rank(b)-rank(a));
  ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
  ctx.globalAlpha=fade;
  const right=W-(v.railHidden?9:69);
  const free=r=>r[0]>v.mapInset+5&&r[0]+r[2]<right&&r[1]>5&&r[1]+r[3]<H-8&&!used.some(a=>fitsBox(a,r));
  for(const q of features){
   const r=v.locals.get(q.k);
   if(!r||r.unknownPct||r.unmapped||r.combined)continue;
   // The anchor must be inside this part of a split county.
   if(v.districtMask&&!hit.isPointInPath(path(v.districtMask),...q.p,'evenodd'))continue;
   const [x,y]=screen(...q.p),wide=q.b[2]*camera.k,tall=q.b[3]*camera.k;
   const size=clip(Math.min(wide*.41,tall*.48,(W+230)/36),17,29);
   if((wide<33||tall<18)&&q.k!==v.picked)continue;
   const val=displayPct(r.counted,r.done)+'%';
   ctx.font='700 '+size+'px BBCond, sans-serif';
   const width=ctx.measureText(val).width;
   if(width>wide*1.32&&q.k!==v.picked)continue;
   let rect=[x-width/2-5,y-size/2-4,width+10,size+8];
   if(!free(rect))continue;
   const lines=[];
   if(v.labels&&q.n){
    const height=clip(size*.83,16,22);
    const font='700 '+height+'px BBCond, sans-serif';
    ctx.font=font;
    const tw=Math.max(width,ctx.measureText(q.n).width);
    const both=[x-tw/2-4,y-(height+size)/2-5,tw+8,height+size+10];
    if(tw<=wide*1.14&&tall>=height+size&&free(both)){
     rect=both;lines.push([q.n,font,y-size/2-1]);
    }
   }
   used.push(rect);
   lines.push([val,'700 '+size+'px BBCond, sans-serif',lines.length?y+(rect[3]-size-10)/2+1:y]);
   ctx.fillStyle='#fff';ctx.strokeStyle='rgba(17,29,42,.9)';ctx.lineWidth=3.8;
   for(const [text,font,baseline] of lines){
    ctx.font=font;ctx.strokeText(text,x,baseline);ctx.fillText(text,x,baseline);
   }
  }
  ctx.restore();return used;
 }
 function drawLabels(pin){
  smallTargets=[];
  if(!v.labels&&!v.road?.showEV&&!v.districtView?.grid)return;
  ctx.save();ctx.textBaseline='middle';ctx.textAlign='center';ctx.lineJoin='round';
  const w=v.districtView?.grid?clip(camera.k*30,16,52):clip(W/50,14,23);
  const used=occupied(pin);
  // A compact touch target in the Atlantic gives the smallest states the
  // same usable area as inland states. It only appears in labelled views.
  const codes=['VT','NH','MA','RI','CT','NJ','DE','MD','DC'];
  const callouts=!v.state&&!v.nationMap&&camera.k<home.k*1.16&&Math.abs(camera.x-home.x)<W*.09&&Math.abs(camera.y-home.y)<H*.09;
  if(callouts){
   const width=v.road?.showEV?54:41;
   const x=W-width-75,top=clip(screen(...states.RI.p)[1]+24,20,H-32*codes.length-17);
   for(const [i,code] of codes.entries()){
    const shape=states[code],y=top+32*i;
    const b=[x,y,width,29],tone=stateTone(code,v);
    const item={kind:'state',id:code,shape,b};
    smallTargets.push(item);used.push(b);
    ctx.save();ctx.fillStyle=Array.isArray(tone)?tone[0]:tone;
    ctx.fillRect(...b);
    if(Array.isArray(tone)){
     ctx.beginPath();ctx.moveTo(x,y+29);ctx.lineTo(x+width,y);ctx.lineTo(x+width,y+29);ctx.closePath();ctx.fillStyle=tone[1];ctx.fill();
    }
    ctx.strokeStyle='rgba(255,255,255,.73)';ctx.lineWidth=.9;ctx.strokeRect(...b);
    const votes=v.road?.showEV?v.groups.get(code)?.[0]?.weight:null;
    ctx.font='700 17px BBCond, sans-serif';
    ctx.fillStyle='#fff';ctx.lineWidth=2.8;ctx.strokeStyle='#182339ad';
    const label=code+(votes?' '+votes:'');ctx.strokeText(label,x+width/2,y+15);ctx.fillText(label,x+width/2,y+15);
    ctx.restore();
   }
  }
  for(const f of geo){
   if(callouts&&codes.includes(f.id))continue;
   if(!f.p)continue;
   const [x,y]=screen(...f.p);
   const list=v.groups.get(f.id);
   const text=!v.state?(v.road?.showEV||v.labels==='ev'?list?.[0]?.weight||'':f.id):v.districtView?String(f.number):f.n;
   if(!text)continue;
   ctx.font='700 '+w+'px BBCond, sans-serif';
   const measured=ctx.measureText(text).width;
   if(v.state&&measured>f.b[2]*camera.k*1.2)continue;
   const r=[x-measured/2-2,y-w/2-2,measured+4,w+4];
   if(used.some(a=>fitsBox(a,r))||r[0]<=v.mapInset||r[1]<=0||r[0]+r[2]>=W-(v.railHidden?8:66)||r[1]+r[3]>=H)continue;
   used.push(r);
   ctx.fillStyle='white';ctx.strokeStyle='rgba(25,33,48,.91)';ctx.lineWidth=3.5;
   ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
  }ctx.restore();
 }
 function bubbles(){
  const z=v.volume;
  if(!z||!z.peak&&!z.observed||z.columnOnly)return;
  const dots=z.observed?require('./readings').observedDots(z.observed):null;
  const peak=dots?Math.max(1,...dots.values()):z.peak;
  const circles=[];
  for(const feature of geo){
   const key=v.state?feature.k:feature.id;
   const value=dots?dots.get(key):z.data.get(key)?.value;
   if(!value)continue;
   const [x,y]=screen(...(feature.p||center(feature.b)));
   if(x<v.mapInset-10||x>W+13||y<-10||y>H+10)continue;
   const radius=clip((dots?11:v.state?18:31)*Math.sqrt(value/peak)*Math.sqrt(camera.k/home.k),1.65,70);
   circles.push({x,y,radius,on:key===v.picked||!!v.selection?.keys.has(key)});
  }
  circles.sort((u,w)=>u.on-w.on||w.radius-u.radius);
  ctx.save();
  const dot=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2)};
  for(const {x,y,radius:r,on} of circles){
   dot(x,y,r);
   ctx.lineWidth=r<3?2.8:4.4;ctx.strokeStyle='#0b1c3099';ctx.stroke();
   ctx.fillStyle=on?'#ffb314aa':r<=3?'#fff':r<7?'#fff7':'#ffffff1c';ctx.fill();
   ctx.lineWidth=r<3?1.6:on?3.5:2.3;
   ctx.strokeStyle=on||r>7?'#ffce35':'#fff';ctx.stroke();
   if(on&&r>8){dot(x,y,2.8);ctx.fillStyle='#fff';ctx.fill()}
  }
  ctx.restore();
 }
 function draw(fade=1){
  if(off||!v||!camera)return;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.fillStyle=colors.sea;
  if(v.newLook&&!v.road){
   const sea=ctx.createLinearGradient(0,0,W*.3,H);sea.addColorStop(0,'#2d415a');sea.addColorStop(1,'#15283f');ctx.fillStyle=sea;
  }
  ctx.fillRect(0,0,W+1,H+1);
  const {x,y,k}=camera,neighbors=[],selected=[];
  const frame=[-x/k,-y/k,W/k,H/k];
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.lineJoin='round';ctx.lineCap='round';
  const unmappedOnly=v.state&&v.locals.size&&v.frame.settings?.reference&&!v.frame.settings?.regions?.AK&&v.state==='AK';
  const noAreas=v.state&&!v.districtView&&!v.coverage.size&&(!v.locals.size||unmappedOnly);
  const onlyDistrict=noAreas&&(v.race?.district!=null||['mayor','schoolBoard','cityCouncil'].includes(v.type));
  status.hidden=true;
  if(v.shown?.unmapped){status.textContent=v.shown.total?'Separate return • No geographic area':'No votes reported in this area';status.hidden=false}
  else if(unmappedOnly){status.textContent='Alaska reports by district • Find to view';status.hidden=false}
  else if(v.waiting){status.textContent='Loading districts';status.hidden=false}
  else if(v.districtView?.grid){status.textContent=v.frame.settings.campaignArchive?'Districts • No saved map':'District results';status.hidden=false}
  else if(v.countyFootprint){status.textContent='County coverage • Split lines unavailable';status.hidden=false}
  else if(v.noPortionMap){status.textContent='County boundaries unavailable • F for results';status.hidden=false}
  else if(v.houseMap?.busy()){
   const progress=v.houseMap.progress?.();
   status.textContent='Loading district maps'+(progress?.[1]?'  •  '+progress[0]+' / '+progress[1]:'');status.hidden=false;
  }else if(v.coverage.size){
   status.textContent=(v.towns?'Towns':'Counties')+' in District '+v.race.district;status.hidden=false;
  }else if(onlyDistrict){
   status.textContent='No district boundaries available';status.hidden=false;
  }else if((v.mapMode!=='in'||legend.hidden)&&!v.county&&v.type==='usHouse'&&(v.nationMap&&v.races.some(r=>r.houseLocal)||!v.districtView&&v.race?.estimatedAreas&&v.locals.size)){
   status.textContent=v.nationMap?'House • Estimated local vote':'Estimated local vote';status.hidden=false;
  }
  if(!v.districtView||v.districtView.geographic){
   for(const s of nationally){
    if(!fitsBox(s.b,frame))continue;
    if(v.state){
     if(['AK','HI'].includes(s.id)&&s.id!==v.state)continue;
     if(['AK','HI'].includes(v.state)&&s.id!==v.state)continue;
     if(s.id!==v.state){
      if(v.layer&&v.mapMode!=='now')polygon(s,'#374961',border26,1.6);
      else if(v.newLook&&v.type==='usHouse'&&v.groups.has(s.id)){
       if(!houseShape(s,frame))polygon(s,stateTone(s.id,v));
       if(!v.volume)polygon(s,v.districtLayers?'rgba(12,25,42,.31)':v.overview?'rgba(12,25,42,.28)':'rgba(12,25,42,.51)');
       polygon(s,null,border26,1.85);
      }else polygon(s,dim(s.id,v),v.newLook?border26:'rgba(240,245,255,.56)',v.newLook?1.6:.85);
      if(v.volume)polygon(s,'rgba(16,28,41,.6)');
      neighbors.push(s);
     }else if(!v.towns)polygon(s,noAreas&&!onlyDistrict?shade(v.race,v):colors.U);
    }else if(!countyShape(s,frame)&&!houseShape(s,frame))patterned(s,stateTone(s.id,v));
   }
   if(v.houseMap||v.nationMap)for(const s of nationally)if(fitsBox(s.b,frame))polygon(s,null,v.newLook?border26:'rgba(255,255,255,.96)',v.newLook?1.8:1.12);
  }
  if(v.state){
   if(v.districtView?.geographic||v.districtLayers){ctx.save();if(!v.towns)ctx.clip(displayPath(states[v.state]),'evenodd')}
   if(v.districtLayers){
    // Keep the neighboring seats intact. A county's result in this seat
    // colors only the land within the seat, even where a county is split.
    const seats=new Map(v.stateRaces.map(r=>[Number(r.district),r]));
    for(const d of v.districtLayers)if(!d.b||fitsBox(d.b,frame))polygon(d,seatColor(seats.get(d.number)),v.newLook?border26:'#fff',1.5);
    if(v.volume||v.newLook)polygon(states[v.state],v.volume?'rgba(13,25,45,.43)':v.reading?.key==='lucas'?'rgba(8,18,34,.69)':'rgba(12,25,42,.31)');
    ctx.clip(displayPath(v.districtMask),'evenodd');
    polygon(v.districtMask,colors.U);
   }
   if(v.districtView?.fromPlan){
    // Match the common coastline. The thin underpaint is covered by
    // the full interiors and the actual district boundaries below.
    const edge=clip(7*Math.sqrt(camera.k/home.k),6,14);
    for(const area of geo)if(fitsBox(area.b,frame))polygon(area,null,shade(v.returns.get(area.k),v),edge);
   }
   for(const area of geo){
    if(!fitsBox(area.b,frame))continue;
    if(v.coverage.size){
     const here=v.coverage.get(area.k)||[];
     const chosen=here.find(r=>r.id===v.race?.id);
     const sample=chosen||here[0];
     let tone=colors.off;
     if(sample&&here.length===1)tone=shade(sample,v);
     else if(here.length)tone=chosen?shade(chosen,v):colors.U;
     polygon(area,tone,'rgba(255,255,255,.8)',1.1);
     if(chosen)selected.push(area);
     continue;
    }
    const loc=v.returns.get(area.k);
    polygon(area,shade(loc,v,!v.districtView),v.newLook?border26:'rgba(255,255,255,.85)',v.newLook?(v.districtView?1.75:v.towns?clip(.69*Math.sqrt(camera.k/home.k),.65,2):1.5):v.districtView?1.25:1);
    if(v.selection){
     if(v.selection.keys.has(area.k))selected.push(area);
     else if(v.selection.rows.length)polygon(area,'rgba(12,23,41,.65)');
    }else if(v.picked===area.k&&!v.airCity)selected.push(area);
   }
   if(v.airCity){
    // Only Detroit has a city reading at this position. Leave county
    // colors under all other towns, with a lighter subdivision outline.
    const {shapes}=require('./michigan').michigan();
    for(const s of shapes)if(fitsBox(s.b,frame))polygon(s,null,'rgba(0,28,56,.4)',1.3);
    polygon(v.airCity,'#0067c6');
    selected.push(v.airCity);
   }
   if(v.planAreas&&!v.hideCountyLines&&selected.length){
    // Trace the inside edges without changing the district's solid fill.
    ctx.save();ctx.clip(path(selected[0]),'evenodd');
    for(const county of v.planAreas)polygon(county,null,'rgba(16,34,56,.48)',1.27);
    ctx.restore();
   }
   if(v.newLook&&v.districtView&&selected.length){
    // De-emphasize other seats without changing hit testing, scaling or
    // the selected polygon. A single clipped fill avoids doubled edges.
    const shadePath=new Path2D();
    for(const area of geo)if(fitsBox(area.b,frame)&&area!==selected[0])shadePath.addPath(path(area));
    ctx.fillStyle='rgba(13,25,45,.43)';ctx.fill(shadePath,'evenodd');
   }
   if(v.districtView?.geographic||v.districtLayers)ctx.restore();
   if(!v.towns&&(!v.districtView||v.districtView.geographic))polygon(states[v.state],null,v.newLook?'#151d27':'rgba(255,255,255,.95)',v.newLook?2.4:1.8);
   if(v.detail&&v.districtMask){
    ctx.save();if(!v.towns)ctx.clip(displayPath(states[v.state]),'evenodd');
    polygon(v.districtMask,null,'#19232dcc',v.towns?3.4:5.7);
    polygon(v.districtMask,null,v.newLook&&v.picked?'#fafaff':'#ffce4f',v.towns?1.8:3.35);
    ctx.restore();
   }
  }
  if(v.districtLayers){ctx.save();ctx.clip(displayPath(v.districtMask),'evenodd')}
  for(const s of selected){
   polygon(s,null,'rgba(25,28,42,.67)',v.selection?3.1:5.8);
   polygon(s,v.newLook?null:'rgba(255,241,118,.12)',v.newLook?'#ffbd3b':colors.yellow,v.selection?2.4:v.newLook?5:3.9);
  }
  if(v.districtLayers)ctx.restore();
  if(!v.districtView?.grid)water.paint(ctx,neighbors,camera,frame,states[v.state],v,selected);
  ctx.restore();
  bubbles();
  const pin=pinBox();
  const readings=localReadings(pin,fade);
  if(!v.labels&&!v.volume&&!v.districtView?.grid)drawCities(neighbors,fade,v.selection?[]:selected,pin,readings);
  if(readings)smallTargets=[];else drawLabels(pin);
  drawPin(pin,fade);
  paintHover();
 }
 function paintHover(){
  if(off||!camera)return;
  if(painted){
   ink.setTransform(1,0,0,1,0,0);
   ink.clearRect(0,0,rollover.width,rollover.height);painted=false;
  }
  if(!hover?.shape)return;
  painted=true;
  const p=path(hover.shape);
  ink.setTransform(ratio,0,0,ratio,0,0);
  ink.save();
  ink.translate(camera.x,camera.y);ink.scale(camera.k,camera.k);
  if(hover.mask)ink.clip(path(hover.mask),'evenodd');
  ink.fillStyle='rgba(255,255,255,.13)';
  ink.strokeStyle='#fff';ink.lineJoin='round';ink.lineWidth=2.2/camera.k;
  ink.fill(p,'evenodd');ink.stroke(p);water.clearRollover(ink);ink.restore();
  const tag=smallTargets.find(x=>x.shape===hover.shape);
  if(tag){ink.strokeStyle=colors.yellow;ink.lineWidth=2.5;ink.strokeRect(...tag.b)}
 }
 function requestHover(){
  if(!hoverJob)hoverJob=requestAnimationFrame(()=>{hoverJob=0;paintHover()});
 }
 function requestDraw(){
  if(!drawJob)drawJob=requestAnimationFrame(()=>{drawJob=0;draw()});
 }
 // State maps from the campaign have their own units. Pass through
 // the national bounds so the state opens under the same point that
 // was touched, including when the result card takes over half the board.
 function continueCamera(before){
  const native=q=>q.districtView&&!q.districtView.geographic;
  let at=camera;
  const convert=(from,to)=>{
   const [x,y,w,h]=from;
   at=fit(to,w*at.k,h*at.k,x*at.k+at.x,y*at.k+at.y);
  };
  if(native(before))convert(before.districtView.viewBox.map(Number),states[before.state].b);
  at={...at,x:at.x+v.width-before.width,y:at.y+before.headHeight-v.headHeight};
  if(native(v))convert(states[v.state].b,v.districtView.viewBox.map(Number));
  return at;
 }
 function stopFlight(settle=false){
  cancelAnimationFrame(anim);clearTimeout(arrival);anim=0;arrival=0;
  const goal=flight;flight=null;
  if(goal&&!off&&(settle||performance.now()>=goal.end)){camera=goal.to;draw()}
 }
 function fly(to,duration=395,travel=false){
  stopFlight();
  if(!camera||!duration||!v.motion){camera=to;draw();return}
  const start={...camera},a=performance.now();
  const [fx,fy]=[(W/2-to.x)/to.k,(H/2-to.y)/to.k];
  if(![fx,fy,start.x,start.y,start.k,to.k].every(Number.isFinite)||start.k<=0||to.k<=0){camera=to;draw();return}
  // Between distant selections, first pull back to show where the
  // next place is. A short neighbouring move can use one smooth pan.
  const sx=(W/2-start.x)/start.k,sy=(H/2-start.y)/start.k;
  const distance=travel?Math.hypot(fx-sx,fy-sy):0;
  const atCenter=distance?Math.max(home.k,Math.min(W,H)*.91/distance):Infinity;
  const pull=Math.min(1,atCenter/Math.sqrt(start.k*to.k));
  if(pull<.98)duration+=Math.min(235,-142*Math.log(pull));
  const target=flight={to,end:a+duration};
  // A game tick may delay Chromium's next paint. Settle the camera on
  // the wall clock as well, so later taps hit the correct geometry.
  arrival=setTimeout(()=>{if(flight===target)stopFlight(true)},duration+8);
  draw(0);
  const tick=now=>{
   if(!flight||flight!==target||off)return;
   const u=clip((now-a)/duration,0,1);
   const t=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
   const k=start.k*Math.pow(to.k/start.k,t)*(pull<1?Math.pow(pull,4*t*(1-t)):1);
   if(travel&&u<1)camera={x:W/2-mix(sx,fx,t)*k,y:H/2-mix(sy,fy,t)*k,k};
   else
   camera=u===1?to:{x:mix(start.x+fx*start.k,W/2,t)-fx*k,y:mix(start.y+fy*start.k,H/2,t)-fy*k,k};
   draw(clip(4*u-2.35,0,1));
   if(u<1)anim=requestAnimationFrame(tick);
   else{clearTimeout(arrival);flight=null;arrival=0;anim=0}
  };
  anim=requestAnimationFrame(tick);
 }
 function update(data){
  const before=v;
  v=data;W=v.width;H=v.height;
  if(landmark&&(landmark.s!==v.state||v.race?.id!==before?.race?.id||v.picked!==before?.picked||!!v.towns!==!!before?.towns||v.road))landmark=null;
  const estimates=v.type==='usHouse'&&(v.nationMap&&v.races.some(r=>r.houseLocal)||!v.districtView&&v.race?.estimatedAreas&&v.locals.size);
  const labels={in:['0%',estimates?'Est. vote in':'Vote in','100%'],margin:['R +28','Margin','D +28'],shift:['R +15','Shift','D +15']};
  const scale=labels[v.mapMode];
  legend.style.left=(12+v.mapInset)+'px';
  const comparison=!!v.layer&&!v.volume;
  legend.classList.toggle('layer26',comparison);
  legend.classList.toggle('flat-key26',comparison&&W-v.mapInset>=584);
  legend.classList.toggle('no-scale26',comparison&&W-v.mapInset<755&&W-v.mapInset>=584);
  legend.hidden=(!scale&&!comparison)||!!v.road||W-v.mapInset<(comparison?327:340)||(v.primary&&v.mapMode==='margin');
  if(!comparison)legendKey='';
  if(!legend.hidden&&comparison)compareLegend(v);
  else if(!legend.hidden){
   const m=div('legend-rule '+v.mapMode);
   legend.replaceChildren(div('legend-text',span('',scale[0]),span('',scale[1]),span('',scale[2])),m);
  }
  stage.style.width=W+'px';stage.style.height=H+'px';
  sizes();
  const id=(v.districtView?.grid?'grid:'+v.stateRaces.length+':':v.countyFootprint?'coverage:'+v.race?.id+':':'')+(v.noPortionMap?'pending:':'')+(v.airCity?.k||'')+(v.towns?'town':v.frame.settings?.midterms?'mid':'')+(v.state||'us')+'|'+(v.planSeat||v.districtLayers?(v.statewideFrame&&!(v.detail&&v.sections)?'statewide':v.race.id)+'x'+v.mapInset:'')+'|'+!!v.districtView+'|'+!!v.districtView?.fromPlan+'|'+!!v.road+'|'+!!v.locals.size+'|'+!!v.coverage.size+'|'+!!v.nationMap+'|'+(comparison?'compare'+v.mapInset:'')+'|'+(v.volume?'volume'+v.mapInset:'')+(!v.state&&v.lists?.page?'flt':'')+'|'+W+'|'+H;
  const moved=key!==id;
  const reframed=!!(before&&v.frameSeat&&v.statewideFrame!==before.statewideFrame);
  if(reframed)following=false;
  const locationChanged=before?.state!==v.state||!!before?.districtView!==!!v.districtView||!!v.districtLayers&&before?.race?.id!==v.race.id||
   !!(v.planSeat||before?.planSeat)&&(reframed||v.picked!==before?.picked||v.race?.id!==before?.race?.id);
  if(moved){
   key=id;
   if(v.districtView){
    if(cacheD?.source!==v.districtView){
     cacheD={source:v.districtView,data:v.districtView.districts.filter(q=>q.d).map(d=>{
      const b=d.b||rectOfD(d.d);
      return {k:String(d.number),number:d.number,d:d.d,lite:d.lite,b,p:d.p||center(b),n:'District '+d.number};
     })};
    }
    geo=cacheD.data;
   }else if(v.districtLayers){
    geo=localShapes(v.state,v).filter(q=>v.locals.has(q.k)&&!v.locals.get(q.k).unmapped).map(q=>{
     const coords=v.race.parts?.[q.k];
     return coords?{...q,p:coords[0],b:coords[1]}:q;
    });
   }else if(v.countyFootprint)geo=localShapes(v.state,v).filter(q=>v.locals.has(q.k));
   else geo=v.noPortionMap?[]:v.state?((v.coverage.size||v.locals.size)&&!(v.frame.settings?.reference&&!v.frame.settings?.regions?.AK&&v.state==='AK')?localShapes(v.state,v):[]):nationally;
   canvas.setAttribute('aria-label',v.race?.houseLocal&&v.state&&!v.overview?names[v.state]+' district '+v.race.district+' • '+(v.race.estimatedAreas?'estimated county results':'county result')+' • Select a county or press F':v.state?names[v.state]+' '+(v.districtView?'districts':v.towns?.countyFirst?'cities and townships':v.towns?'town results':'county results'):'United States election results');
   clearHover();stopFlight();home=world();
   // A comparison column or an updated layer can change the available
   // width while the operator is still following the same county. Carry
   // the old camera across, then move directly to the new framing.
   if(v.program&&before?.program&&camera&&!locationChanged&&v.state&&!v.sheet&&!before.sheet){
    camera=continueCamera(before);
    if(!v.county||!geo.some(q=>q.k===v.county&&q.p&&q.b))fly(home,390,true);
   }else if(!before||!camera||v.road||before.road||!locationChanged||before.sheet||v.sheet)fly(home,0);
   else if(before.newLook&&v.newLook){
    camera=continueCamera(before);
    fly(home,430);
   }else if(v.districtView||before.districtView)fly(home,0);
   else fly(home,410);
  }else{
   if(hover&&hoverPoint){
    const [x,y]=hoverPoint;
    if(x<v.mapInset||!v.tips)clearHover();
    else{
     hover=find(x,y);
     if(!hover)clearHover();
     else if(!label.hidden)hint(hover,x,y);
    }
   }
   draw();
  }
  if(v.program){present(before,moved);return}
  if(following){
   const destination=targetView();
   if(destination&&before?.frame.year===v.frame.year){
    if(moved||v.selection?.keys!==before.selection?.keys||v.picked!==before.picked||v.race?.id!==before.race?.id||v.mapInset!==before.mapInset||v.railHidden!==before.railHidden){
     clearHover();fly(destination,460,true);
    }
    return;
   }
   following=false;
   if(!moved&&v.state)fly({...home},350,true);
  }
  // Preserve a hand-positioned map. Pan just enough to uncover the
  // selected place if a comparison column would completely hide it.
  if(v.newLook&&v.state&&!v.towns&&v.picked&&v.mapInset>0&&
    (moved||v.picked!==before?.picked||v.mapInset!==before?.mapInset)){
   const q=geo.find(r=>r.k===v.picked);
   const from=flight?.to||camera;
   if(q?.p&&from&&W-v.mapInset>100){
    const x=q.p[0]*from.k+from.x;
    if(x<v.mapInset+16||x>W-83){
     const cx=v.mapInset+(W-v.mapInset-68)*.5;
     clearHover();fly(respond({...from,x:from.x+cx-x}),382);
    }
   }
  }
  if(v.airCity&&moved){
   const s=v.airCity,[x,y]=center(s.b),avail=W-v.mapInset-70;
   const k=clip(Math.min(avail/s.b[2],H/s.b[3])*.52,home.k,home.k*22);
   fly(respond({k,x:v.mapInset+avail*.6-x*k,y:H*.5-y*k}),440);
  }else if(v.towns&&v.picked&&(moved||v.picked!==before?.picked||v.mapInset!==before?.mapInset))focusPlace(v.picked);
  else if(v.towns?.countyFirst&&!v.picked&&(moved||before?.picked)){
   const entering=before?.state===v.state&&!before?.towns&&before?.picked;
   const parent=entering?before.picked:before?.shown?.parent;
   const units=parent?geo.filter(q=>v.locals.get(q.k)?.parent===parent):[];
   const target=units.length?units:v.towns.metro?geo.filter(q=>v.locals.get(q.k)?.parent):null;
   if(target?.length)focusGroup(target);
   else if(!moved)fly(home,355);
  }else if(v.towns&&!v.picked&&before?.picked&&!moved)fly(home,355);
 }
 function focusGroup(list){
  const boxes=list.map(q=>q.b);
  const x=Math.min(...boxes.map(q=>q[0])),y=Math.min(...boxes.map(q=>q[1]));
  const w=Math.max(...boxes.map(q=>q[0]+q[2]))-x,h=Math.max(...boxes.map(q=>q[1]+q[3]))-y;
  const target=fit([x,y,w,h],Math.max(78,W-v.mapInset-125),H-98,30+v.mapInset,49);
  if(target.k>home.k*17){
   const k=home.k*17;
   target.x=v.mapInset+(W-v.mapInset-65)/2-(x+w/2)*k;target.y=H/2-(y+h/2)*k;target.k=k;
  }
  clearHover();fly(respond(target),415);
 }
 // Test the point against the reporting layer for this election. The
 // 2026 county code is only a shortcut where that county still exists.
 function identifyCity(c,r){
  const frame=v.frame,s=c.s;
  const has=shape=>pointIn(shape.b,...c.p)&&hit.isPointInPath(path(shape),...c.p,'evenodd');
  const pieces=r.houseLocal&&frame.districts?.read?.(s)?.sections?.[r.district];
  if(pieces)return pieces.find(has)?.k||null;
  const countiesFor=frame.settings.regions?.[s]||counties(s);
  const rows=new Map(frame.counties(r).filter(x=>!x.unmapped).map(x=>[x.id,x]));
  const ref=frame.settings.reference;
  let target=countiesFor.find(g=>g.f&&+g.f.slice(-3)===c.county);
  if(!target&&!frame.settings.midterms){
   const older=cityIndex.legacyCounty(c);
   if(older)target=countiesFor.find(g=>g.f&&+g.f.slice(-3)===older);
  }
  // Alaska reports by legislative district in 2026. Historical layers
  // with no sub-state map must stay at state level.
  const regular=!(s==='AK'&&ref);
  let parent=regular&&target&&rows.has(target.k)?target.k:null;
  if(!parent&&!(s==='AK'&&ref&&!frame.settings.regions?.AK)){
   const shape=countiesFor.find(q=>rows.has(q.k)&&has(q));
   parent=shape?.k||null;
  }
  if(r.hasTowns){
   const layer=frame.settings.municipal?.(r);
   if(layer){
    const valid=q=>layer.parents.has(q.k)&&(!parent||layer.parents.get(q.k)===parent);
    const exact=c.src===2&&layer.shapes.find(q=>valid(q)&&String(q.k).length===10&&+String(q.k).slice(2)===c.id);
    const located=exact||layer.shapes.find(q=>valid(q)&&has(q));
    if(located)return located.k;
   }
  }
  return parent;
 }
 function focusCity(c){
  if(!v?.state||!home||v.state!==c.s)return;
  following=false;landmark=c;
  const shape=geo.find(q=>q.k===v.picked),[u,y]=c.p;
  const [,,dx,dy]=shape?.b||states[c.s].b;
  const avail=W-v.mapInset-(v.railHidden?12:70);
  const k=clip(Math.min(avail/Math.max(.05,dx),H/Math.max(.05,dy))*(v.towns?.parents.has(v.picked)?.53:.43),home.k*(v.picked?1.48:1.36),home.k*14.5);
  clearHover();
  fly(respond({k,x:v.mapInset+avail/2-u*k,y:H*.505-y*k}),430);
 }
 function pinBox(){
  if(!landmark||!camera||landmark.s!==v.state)return null;
  const [x,y]=screen(...landmark.p),left=v.mapInset+5,right=W-(v.railHidden?8:69);
  if(x<left||x>right||y<8||y>H-8||right-left<85)return null;
  const high=clip((W+180)/37,20,29);
  const font='650 '+high+'px BBNarrow, "Arial Narrow", sans-serif';
  ctx.save();ctx.font=font;
  const wide=Math.min(right-left,Math.ceil(ctx.measureText(landmark.n).width)+22);
  ctx.restore();
  const height=Math.ceil(high*1.3);
  const x0=clip(x-wide/2,left,right-wide),key=mapKey();
  const below=y<height+42||key&&fitsBox(key,[x0,y-24-height,wide,height]);
  const y0=below?y+24:y-24-height;
  return {x,y,x0,y0,wide,height,font};
 }
 function drawPin(pin,fade){
  if(!pin||!landmark||fade<.01)return;
  const {x,y,x0,y0,wide,height,font}=pin;
  ctx.save();ctx.globalAlpha=fade;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(clip(x,x0+8,x0+wide-8),y0+(y0<y?height:0));
  ctx.lineWidth=5;ctx.strokeStyle='#0b1930';ctx.stroke();
  ctx.lineWidth=2.5;ctx.strokeStyle='#ffcb39';ctx.stroke();
  ctx.fillStyle='#0b1930';ctx.fillRect(x0-1,y0-1,wide+2,height+2);
  ctx.fillStyle='#ffcb39';ctx.fillRect(x0,y0,wide,height);
  ctx.fillStyle='#0b1930';ctx.font=font;ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.fillText(landmark.n,x0+wide*.5,y0+height*.52,wide-11);
  ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);
  ctx.strokeStyle='#0b1930';ctx.lineWidth=7;ctx.stroke();
  ctx.strokeStyle='#ffcb39';ctx.lineWidth=3.6;ctx.stroke();ctx.fill();
  ctx.beginPath();ctx.arc(x,y,3.7,0,Math.PI*2);ctx.fillStyle='white';ctx.fill();
  ctx.restore();
 }
 function focusPlace(key){
  const shape=geo.find(r=>r.k===key);if(!shape)return;
  const [u,w]=shape.p,[,,dx,dy]=shape.b;
  const avail=W-v.mapInset-70;
  const k=clip(Math.min(avail/Math.max(.05,dx),H/Math.max(.05,dy))*(v.towns?.countyFirst ? .485 : v.reading?.key==='bangor'?.115:.24),home.k,home.k*(v.towns?.countyFirst?17:13));
  clearHover();
  fly(respond({k,x:v.mapInset+avail/2-u*k,y:H*.495-w*k}),430);
 }
 function find(x,y){
  if(!camera)return null;
  const extra=smallTargets.find(a=>pointIn(a.b,x,y));if(extra)return extra;
  const [u,w]=inv(x,y);
  if(water.overWater(hit,u,w,camera.k))return null;
  if(v.airCity&&hit.isPointInPath(path(v.airCity),u,w,'evenodd'))return {shape:v.airCity,id:v.airCity.k,kind:'air-city'};
  if(v.districtLayers&&(v.towns||hit.isPointInPath(path(states[v.state]),u,w,'evenodd'))&&!hit.isPointInPath(path(v.districtMask),u,w,'evenodd')){
   const d=v.districtLayers.find(s=>s!==v.districtMask&&hit.isPointInPath(path(s),u,w,'evenodd'));
   const seat=d&&v.stateRaces.find(r=>r.district===d.number);
   if(seat)return {shape:d,id:v.state,kind:'state',seat};
   return null;
  }
  const activeState=v.state&&(v.districtView?.geographic||v.districtLayers&&v.sections)?states[v.state]:null;
  const inside=!activeState||hit.isPointInPath(path(activeState),u,w,'evenodd');
  if(inside)for(let i=geo.length-1;i>=0;i--){
   const q=geo[i];
   if(!pointIn(q.b,u,w)||!hit.isPointInPath(path(q),u,w,'evenodd'))continue;
   if(v.districtView&&v.planAreas&&v.race?.houseLocal&&q.k===v.picked&&!v.overview){
    // A second tap inside the selected seat goes straight to its county.
    const zone=v.planAreas.find(z=>v.locals.has(z.k)&&pointIn(z.b,u,w)&&hit.isPointInPath(path(z),u,w,'evenodd'));
    if(zone)return {shape:zone,id:zone.k,kind:'county',mask:q,local:v.locals.get(zone.k)};
   }
   if(!v.state&&v.nationMap?.has(q.id)){
    const region=v.nationMap.get(q.id);
    const hitArea=region.slices?region.slices.find(t=>hit.isPointInPath(path(t.shape),u,w,'evenodd')):region;
    if(!hitArea)return {shape:q,id:q.id,kind:'state'};
    const {data,seat}=hitArea;
    const local=(hitArea.sections||localShapes(q.id,v)).find(c=>data.has(c.k)&&pointIn(c.b,u,w)&&hit.isPointInPath(path(c),u,w,'evenodd'));
    if(local)return {shape:local,id:local.k,kind:'nation',seat,mask:hitArea.shape,local:data.get(local.k)};
   }
   if(!v.state&&v.houseMap){
    const seat=v.houseMap.read(q.id)?.national?.find(s=>hit.isPointInPath(path(s),u,w,'evenodd'));
    const race=seat&&v.groups.get(q.id)?.find(r=>Number(r.district)===seat.number);
    if(race)return {shape:seat,id:q.id,kind:'state',seat:race};
   }
   return {shape:q,id:v.state?q.k:q.id,mask:v.districtLayers?v.districtMask:activeState,kind:v.state?(v.districtView?'district':v.coverage.size?'territory':'county'):'state'};
  }
  if(v.state&&(!v.districtView||v.districtView.geographic)&&!['HI','AK'].includes(v.state)){
   for(const s of nationally)if(s.id!==v.state&&!['HI','AK'].includes(s.id)&&v.groups.has(s.id)&&pointIn(s.b,u,w)&&hit.isPointInPath(path(s),u,w,'evenodd')){
    if(v.type==='usHouse'&&v.newLook){
     const area=v.frame.districts?.read?.(s.id)?.national?.find(d=>hit.isPointInPath(path(d),u,w,'evenodd'));
     const seat=area&&v.groups.get(s.id).find(r=>r.district===area.number);
     if(seat)return {shape:area,mask:s,id:s.id,kind:'state',seat};
    }
    return {shape:s,id:s.id,kind:'state'};
   }
   if(activeState&&inside&&v.districtView?.fromPlan){
    hit.lineJoin='round';hit.lineWidth=clip(7*Math.sqrt(camera.k/home.k),6,14)/camera.k;
    for(let i=geo.length-1;i>=0;i--)if(hit.isPointInStroke(path(geo[i]),u,w))return {shape:geo[i],mask:activeState,id:geo[i].k,kind:'district'};
   }
  }
  return null;
 }
 function hint(item,x,y){
  if(!item||off)return;
  let r;
  label.replaceChildren();
  if(item.kind==='air-city'){
   label.append(div('map-tip-name','Detroit • NBC'),div('map-tip-sub','Show Wayne County returns'));
  }else if(item.kind==='state'){
   const list=v.groups.get(item.id);
   const total=list?.length||0;
   label.append(div('map-tip-name',names[item.id]+(item.seat?' – '+item.seat.district:'')));
   if(item.seat)r=item.seat;
   else if(v.road&&list){
    const rr=list[0];
    label.append(div('map-tip-sub',rr.weight+' electoral votes'));
    label.append(div('map-tip-sub','Click to assign • right-click to clear'));
   }else if(!total)label.append(div('map-tip-sub','No race on this ballot'));
   else if(total>1)label.append(div('map-tip-sub',list.filter(resolved).length+' of '+total+' called'));
   else r=list[0];
  }else if(item.kind==='nation'){
   r=item.local;label.append(div('map-tip-name',r.name+', '+item.seat.state+(item.seat.type==='usHouse'?' – '+item.seat.district:'')));
  }else if(item.kind==='territory'){
   const list=v.coverage.get(item.id)||[];
   label.append(div('map-tip-name',item.shape.n));
   if(list.length===1){r=list[0];label.append(div('map-tip-sub','District '+r.district))}
   else if(list.length)label.append(div('map-tip-sub',list.length+' districts • Select to view'));
   else label.append(div('map-tip-sub','No contest in this view'));
  }else{
   r=item.local||v.returns.get(item.id);
   label.append(div('map-tip-name',r?.name||item.shape.n));
  }
  const bubble=!v.volume?.columnOnly&&!v.volume?.observed&&v.volume?.data.get(item.id);
  if(bubble&&(!v.state||item.kind!=='state')){
   label.append(div('map-tip-sub volume-tip26',fmt(bubble.value)+(v.volume.complete?' reported':' est. remaining')));
  }
  if(r){
   if(r.houseLocal&&r.name)label.append(div('map-tip-sub',require('./house-card').seatName(r)+(r.estimated?' • Est. vote':'')));
   if(v.layer){
    const old=v.previous.get(r)||v.previous.get(r.id);
    const group=v.layer.rows.get(r);
    const leader=old?.win||old?.lead;
    if(leader){
     const margin=change(r,old),to=sides(r,old,group?.local);
     const text=margin==null?'':Math.abs(margin)<.05?'Even':(margin>0?'D +':'R +')+Math.abs(margin).toFixed(1);
     const lead=leader.last+' '+pct(leader.v,old.total)+'%';
     const switched=to&&to!=='same'?' • '+(group?.local?'Lead to ':'Flip to ')+to:'';
     label.append(div('prior-tip26',div('',layerName(old,true)+' • '+lead),div('',(text?'Shift '+text:'')+switched)));
    }else label.append(div('map-tip-sub',old?'Earlier tie':'No matched return'));
   }
   label.append(div('map-tip-sub',r.total||v.mapMode==='in'&&!r.unknownPct?(r.unknownPct?'':displayPct(r.counted,r.done)+'% in  ·  ')+fmt(r.total)+' votes':'No votes reported'));
   for(const c of r.sorted.slice(0,3)){
    const strip=span('tip-color');strip.style.background=candidatesColor(c,v.party);
    label.append(div('map-tip-cand',strip,span('',c.last),span('tip-right',r.total?pct(c.v,r.total)+'%':'—')));
   }
  }
  label.hidden=false;
  const w=label.offsetWidth,h=label.offsetHeight;
  if(W-v.mapInset<Math.max(220,w+75)){label.hidden=true;return}
  label.style.left=clip(x+w+25>W-65?x-18-w:x+20,v.mapInset+4,W-w-64)+'px';
  label.style.top=clip(y-h-9<0?y+20:y-h-10,6,H-h-8)+'px';
 }
 function clearHover(){clearTimeout(tipTimer);label.hidden=true;hoverPoint=null;if(hover){hover=null;requestHover()}}
 function zoom(factor,x=W/2,y=H/2){
  following=false;
  if(!v||!camera)return;
  clearHover();stopFlight();
  const [ox,oy]=inv(x,y),k=clip(camera.k*factor,home.min??home.k*.72,zoomLimit());
  camera=respond({x:x-ox*k,y:y-oy*k,k});requestDraw();
 }
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-clip(e.deltaY,-250,250)*.0023),...pixel(e))},{passive:false});
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||!v)return;
  clearHover();stopFlight();
  canvas.setPointerCapture(e.pointerId);
  const xy=pixel(e);fingers.set(e.pointerId,xy);
  if(fingers.size===2){
   const [a,b]=[...fingers.values()];
   pinch={length:Math.hypot(a[0]-b[0],a[1]-b[1]),k:camera.k,p:inv((a[0]+b[0])/2,(a[1]+b[1])/2)};drag=null;
  }else if(fingers.size===1)drag={xy,pointer:e.pointerId,cam:{...camera},moved:false};
 });
 canvas.addEventListener('pointermove',e=>{
  if(!v)return;
  const [x,y]=pixel(e);
  if(fingers.has(e.pointerId))fingers.set(e.pointerId,[x,y]);
  if(pinch&&fingers.size===2){
   following=false;
   const [a,b]=[...fingers.values()],k=clip(pinch.k*Math.hypot(a[0]-b[0],a[1]-b[1])/Math.max(1,pinch.length),home.min??home.k*.72,zoomLimit());
   camera=respond({x:(a[0]+b[0])/2-pinch.p[0]*k,y:(a[1]+b[1])/2-pinch.p[1]*k,k});
   requestDraw();return;
  }
  if(drag&&drag.pointer===e.pointerId){
   const dx=x-drag.xy[0],dy=y-drag.xy[1];
   if(Math.hypot(dx,dy)>4)drag.moved=true;
   if(drag.moved){
    following=false;
    canvas.style.cursor='grabbing';
    camera=respond({x:drag.cam.x+dx,y:drag.cam.y+dy,k:drag.cam.k});requestDraw();
   }
   return;
  }
  if(e.pointerType==='touch')return;
  const it=find(x,y);
  if(hover?.shape===it?.shape){if(it)hoverPoint=[x,y];return}
  clearHover();hover=it;
  canvas.style.cursor=it?'pointer':'grab';
  if(it){hoverPoint=[x,y];requestHover();if(v.tips)tipTimer=setTimeout(()=>{if(hover&&hoverPoint)hint(hover,...hoverPoint)},430)}
 });
 function release(e,cancel=false){
  fingers.delete(e.pointerId);
  if(fingers.size<2)pinch=null;
  if(drag&&e.pointerId===drag.pointer){
   const tap=!cancel&&!drag.moved;
   drag=null;canvas.style.cursor='grab';
   if(tap){
    const it=find(...pixel(e));
    if(it)handlers.select(it.kind,it.id,it.seat,!!e.shiftKey);else if(v.state&&!v.selection)handlers.back();
   }
  }
 }
 canvas.addEventListener('pointerup',e=>release(e));
 canvas.addEventListener('pointercancel',e=>release(e,true));
 canvas.addEventListener('lostpointercapture',e=>{if(fingers.has(e.pointerId))release(e,true)});
 canvas.addEventListener('pointerleave',clearHover);
 canvas.addEventListener('contextmenu',e=>{
  e.preventDefault();
  if(!v)return;
  if(v.road){const it=find(...pixel(e));if(it)handlers.select('clear',it.id)}
  else handlers.back();
 });
 // Express a camera in map coordinates, relative to this view's fit.
 // A recall still frames the selected area after resizing the window.
 function cameraAt(){
  const c=flight?.to||camera;
  if(!c||!home||!c.k)return null;
  return [(W/2-c.x)/c.k,(H/2-c.y)/c.k,c.k/home.k];
 }
 function recallCamera(p,marker=null,track=false){
  if(!p||!home||!camera||!p.every(Number.isFinite))return;
  landmark=marker?.s===v.state?marker:null;
  following=!!(track&&!landmark&&targetView());
  if(following){clearHover();fly(targetView(),0);return}
  const k=p[2]*home.k;
  clearHover();fly(respond({k,x:W/2-p[0]*k,y:H/2-p[1]*k}),0);
 }
 return {update,zoom,interacting:()=>fingers.size>0||!!drag||!!pinch,focusPlace,cameraAt,recallCamera,identifyCity,focusCity,landmark:()=>landmark,fit:fitMap,follow,following:()=>following,canFollow:()=>!!targetView(),clearHover,resize:()=>{if(v){sizes();draw()}},repaint:()=>{if(v)draw()},
  dispose:()=>{off=true;stopFlight();cancelAnimationFrame(drawJob);cancelAnimationFrame(hoverJob);clearTimeout(tipTimer)},point:id=>{const area=geo.find(q=>(q.id||q.k)===id);return area?screen(...area.p):null}};
}
module.exports={mapLayer,districtContext,states,counties,candidatesColor,shade,stateTone,atlas};
