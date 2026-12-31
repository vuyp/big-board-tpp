'use strict';
const {el,div,span,colors,svg}=require('./ui');
const {read}=require('./feed');
const {clean}=require('./names');
const {casting}=require('./casting');
const offices=require('./office-portraits');
const path=require('path'),fs=require('fs');
// Optional local photos provided by the player. Only regular files in this
// one folder are eligible. Character names are lookup keys, never paths.
function localPictures(reference=false){
 const folder=path.join(__dirname,'..','portraits','custom',reference?'reference-2026':'');
 let files=null,frames=null;
 const memo=new Map();
 // The same photo can be visible in the race card, side display and
 // lower third. Share one object URL per large still for this viewing.
 // Use a bounded cache independent of the number of races visited.
 const objects=new Map();let total=0,ImageBlob=null;
 // Some NW.js builds put Node's Blob on the window while object URLs
 // still require a Chromium Blob. A blank pixel gives the DOM type once,
 // without reading a portrait, issuing a request or changing any globals.
 if(reference)try{
  const win=document.defaultView;
  if(win.Blob!==require('buffer').Blob)ImageBlob=win.Blob;
  else{
   const probe=win.document.createElement('canvas');probe.width=probe.height=1;
   probe.toBlob(file=>{if(file)ImageBlob=file.constructor});
  }
 }catch{}
 function source(entry,bytes){
  const mime='image/'+entry.format;
  if(reference&&ImageBlob&&bytes.length>=131072){
   try{
    const win=document.defaultView;
    if(objects.has(entry))return objects.get(entry);
    if(total+bytes.length<=32*1024*1024&&win?.URL?.createObjectURL){
     const value=win.URL.createObjectURL(new ImageBlob([bytes],{type:mime}));
     objects.set(entry,value);total+=bytes.length;return value;
    }
   }catch{}
  }
  return 'data:'+mime+';base64,'+bytes.toString('base64');
 }
 function reset(){
  for(const url of objects.values())try{document.defaultView.URL.revokeObjectURL(url)}catch{}
  total=0;objects.clear();files=null;frames=null;memo.clear();
 }
 function lookup(candidate,year){
  if(!files){
   files=new Map();
   try{
    const type=fs.lstatSync(folder);
    if(type.isSymbolicLink()||!type.isDirectory())return null;
    for(const file of fs.readdirSync(folder,{withFileTypes:true})){
     if(reference&&file.name==='framing.json'&&file.isFile()&&!file.isSymbolicLink()){
      const atlas=path.join(folder,file.name);
      try{if(fs.lstatSync(atlas).size<131072)frames=JSON.parse(fs.readFileSync(atlas,'utf8'))}catch{}
     }
     const suffix=/\.(jpe?g|webp|png)$/i.exec(file.name);
     if(!suffix||!file.isFile()||file.isSymbolicLink())continue;
     const stem=clean(file.name.slice(0,-suffix[0].length));if(!stem)continue;
     files.set(stem,{file:file.name,format:suffix[1].toLowerCase().replace('jpg','jpeg')});
    }
   }catch{return null}
  }
  if(!files.size)return null;
  const key=clean(candidate.name),byId=Number(candidate.id)>0?'id'+String(candidate.id):'';
  const entry=reference?(candidate.referenceId&&files.get(clean(candidate.referenceId)+key)||files.get(key)):files.get(byId)||files.get(key+year)||files.get(key);
  if(!entry)return null;
  if(memo.has(entry))return memo.get(entry);
  let picture=null;
  try{
   const absolute=path.join(folder,entry.file);
   const st=fs.lstatSync(absolute);
   if(st.isFile()&&st.size>0&&st.size<8*1024*1024){
    const bytes=fs.readFileSync(absolute);
    const ok=entry.format==='png'?bytes.readUInt32BE(0)===0x89504e47:entry.format==='jpeg'?bytes.readUInt16BE(0)===0xffd8:bytes.toString('ascii',8,12)==='WEBP';
    if(ok){
     const url=source(entry,bytes);
     if(reference){
      const frame=frames?.[entry.file];
      const d=frame?.shape,box=frame?.view;
      // Tie an optional viewing window to the exact bytes it describes.
      const matches=Array.isArray(box)&&box.length===4&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0&&
       typeof d==='string'&&d.length<16000&&/^[mMlLqQcCsStTvVhHzZ0-9, +.\-]+$/.test(d)&&
       require('crypto').createHash('sha256').update(bytes).digest('hex')===frame.sha256;
      picture={url,frame:matches?frame:null,ready:false};
     }else picture=url;
    }
   }
  }catch{}
  if(memo.size>20)memo.delete(memo.keys().next().value);
  memo.set(entry,picture);return picture;
 }
 return {lookup,reset};
}
// Resolve local historical choices independently of the simulation. Retain
// the bundled portrait or badge if the supplied file cannot be decoded.
function localArchive(original){
 const pictures=localPictures(true);
 let serial=0,active=true;
 function render(c){
  const host=original(c);
  if(!c.reference26||!c.name)return host;
  const src=pictures.lookup(c,2026);
  if(src){
   const img=el('img','local-portrait local-archive26');img.alt='';img.draggable=false;
   const show=()=>{
    const frame=src.frame;
    host.classList.remove('head-monogram');
    if(frame){
     const mask='bb-ref-local-'+(++serial);
     const node=svg('svg',{class:'archive-portrait fitted26 local-archive26',viewBox:frame.view.join(' '),preserveAspectRatio:'xMidYMax meet','aria-hidden':'true'},
      svg('defs',{},svg('clipPath',{id:mask},svg('path',{d:frame.shape}))),
      svg('image',{href:src.url,width:src.w,height:src.h,'clip-path':'url(#'+mask+')'}));
     host.replaceChildren(node);
    }else host.replaceChildren(img);
   };
   if(src.ready){if(!src.frame)img.src=src.url;show()}
   else{
    img.addEventListener('load',()=>{
     if(!active||!img.naturalWidth)return;
     src.ready=true;src.w=img.naturalWidth;src.h=img.naturalHeight;show();
    },{once:true});
    img.src=src.url;
   }
  }
  return host;
 }
 render.clear=()=>{active=false;pictures.reset()};
 return render;
}
// Keep all the game's character customisation. Frame the original 400-wide
// portrait as a broadcast headshot against the same neutral field on both sides.
function portraits(feed){
 const cache=new Map(),custom=localPictures(),cast=casting(feed),sheets=new Map();
 function sheetURL(id){
  if(sheets.has(id))return sheets.get(id);
  let url=null;
  try{
   const folder=path.dirname(__dirname);
   const entry=fs.lstatSync(path.join(folder,'portraits','studio',id+'.png'));
   const win=document.defaultView;
   const base=new win.URL(win.location.href);
   if(entry.isFile()&&!entry.isSymbolicLink()&&['chrome-extension:','file:'].includes(base.protocol)){
    const rel='modFiles/'+encodeURIComponent(path.basename(folder))+'/portraits/studio/'+id+'.png';
    url=new win.URL(rel,base).href;
   }
  }catch{}
  sheets.set(id,url);return url;
 }
 function studioHead(r,fallback){
  const href=sheetURL(r.sheet);
  if(!href)return null;
  const [x,y,w,h]=r.box;
  const image=svg('image',{x:-x,y:-y,width:1536,height:1024,href});
  const tile=svg('svg',{width:w,height:h,overflow:'hidden'},image);
  const art=svg('svg',{class:'archive-portrait fitted26 studio-head26',viewBox:'0 0 '+w+' '+h,preserveAspectRatio:'xMidYMax meet','data-cast':r.id,'aria-hidden':true},tile);
  image.addEventListener('error',()=>{sheets.set(r.sheet,null);if(art.parentElement)fallback()},{once:true});
  return art;
 }
 function prepare(c,year,archived){
  const key=[year,c.id,c.name,c.party,archived,c.role==='primary',offices.key(c)].join('|');
  if(cache.has(key))return cache.get(key);
  const draw=read('drawCandidate'),can=el('canvas','portrait-art');
  can.width=400;can.height=550;
  const ctx=can.getContext('2d',{willReadFrequently:true});
  try{
   if(typeof draw!=='function')return null;
   const person=feed.character(c,year,archived);
   if(!person)return null;
   try{draw(person,can,'candidate',1)}catch{draw(person,ctx,'candidate',1)}
   const pixels=ctx.getImageData(0,0,400,550);
   const a=pixels.data;
   const base=[a[0],a[1],a[2]];
   let has=false;
   for(let i=0;i<a.length;i+=4){
    const dist=Math.max(Math.abs(a[i]-base[0]),Math.abs(a[i+1]-base[1]),Math.abs(a[i+2]-base[2]));
    if(dist<6 && a[i+3]===255)a[i+3]=0;
    else if(a[i+3]>0)has=true;
   }
   if(!has)return null;
   ctx.putImageData(pixels,0,0);
  }catch{return null}
  if(cache.size>50)cache.delete(cache.keys().next().value);
  cache.set(key,can);
  return can;
 }
 let historical;
 function headshot(c,year,archived,frame,preset=true){
  const face=div('headshot');
  function native(){
   face.classList.remove('head26');
   face.replaceChildren();
   const picture=prepare(c,year,archived);
   if(picture){
    const out=el('canvas','portrait-art');out.width=400;out.height=465;
    out.getContext('2d').drawImage(picture,0,5,400,535,26,0,348,465);
    face.append(out);
   }else{
    // The broadcast uses a party tile for a missing photo.
    const badge=span('party-block',c.party);
    badge.style.backgroundColor=colors[c.party]||colors.I;
    face.append(badge);
   }
  }
  let art;
  if(c.preset){
   if(preset)try{
    historical||=require('./reference').referenceFaces(name=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(__dirname,'..','portraits',name+'.jpg')).toString('base64'));
    art=historical({...c,last:c.preset}).querySelector('.preset26');
   }catch{}
  }else if(frame)try{
   const pick=cast.lookup(c,frame,archived);
   if(pick)art=studioHead(pick,native);
  }catch{}
  if(art){face.classList.add('head26');face.append(art)}
  else native();
  const src=custom.lookup(c,year);
  if(src){
   const image=el('img','local-portrait');
   image.alt='';image.draggable=false;
   image.addEventListener('load',()=>{face.classList.remove('head26');face.replaceChildren(image)},{once:true});
   image.src=src;
  }
  face.setAttribute('aria-hidden','true');return face;
 }
 return {headshot,clear:()=>{historical=null;cache.clear();sheets.clear();cast.clear();custom.reset()}};
}
module.exports={portraits,localArchive};
