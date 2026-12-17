'use strict';
const files=[
 ['BBNews','archivo-latin-standard-normal','100 900'],
 ['BBSerif','bodoni-moda-latin-standard-italic','400 900'],
 ['BBFlex','roboto-flex-latin-full-normal','100 1000'],
 ['BBTitle','anton-latin-400-normal','400'],
 ['BBCond','roboto-condensed-latin-wght-normal','100 900'],
 ['BBNarrow','oswald-latin-wght-normal','200 700'],
 ['BBBlock','barlow-condensed-latin-800-normal','800'],
 ['BBBlock','barlow-condensed-latin-700-normal','700']
];
let started;
function loadFonts(fetcher){
 if(started)return started;
 started=Promise.all(files.map(async ([family,base,weight])=>{
  try{
   const source=fetcher(base+'.woff2');
   const face=new FontFace(family,source,{style:base.endsWith('italic')?'italic':'normal',weight});
   await face.load();document.fonts.add(face);return true;
  }catch(err){console.warn('[Big Board] Font unavailable',base,err);return false}
 }));
 return started;
}
module.exports={loadFonts};