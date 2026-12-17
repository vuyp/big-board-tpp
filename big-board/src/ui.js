'use strict';
const {int,share,displayPct}=require('./results');
const {shortCounty}=require('./names');
const SVG='http://www.w3.org/2000/svg';
const NS='http://www.w3.org/1999/xlink';
const format=new Intl.NumberFormat('en-US');
const fmt=v=>format.format(int(v));
const pct=(v,t,d=1)=>t?(share(v,t)).toFixed(d):'0.0';
const clip=(v,low,high)=>Math.max(low,Math.min(v,high));
const rgba=(hex,alpha)=>'rgba('+hex.match(/[0-9a-f]{2}/ig).map(x=>parseInt(x,16)).join(',')+','+alpha+')';
const colors={D:'#3186eb',R:'#da3c32',I:'#77777a',U:'#707b92',off:'#454f64',ink:'#222838',sea:'#222838',dark:'#323a4a',yellow:'#ffe454',white:'#fcfcfc'};
const classicColors={D:'#087be6',R:'#df1830',U:'#69778a',I:'#454c5a'};
const typeColors={D:'#1b5699',R:'#9c261e',I:'#41464f',U:'#374151'};
const subdued={D:'#1f5a9a',R:'#902722',I:'#525461',U:'#495265',off:'#333c51'};
const primaryPalette={D:['#1686e9','#0c4991','#16b39e','#9372ec','#e7ab23','#56884e','#693cca','#b8568f'],R:['#dc3930','#f28079','#ac3b22','#d79300','#bb4f7a','#775d9a','#45a883','#92502e'],N:['#427edb','#d74434','#bf8c19','#7653b4','#089f9c','#a34b82']};
const primaryColor=(p,i)=>{const a=primaryPalette[p]||primaryPalette.N;return a[i%a.length]};
function ticketColor(c,p){
 if(!c)return colors.U;
 if(p==='N'&&c.party!=='I')return primaryColor(c.party,c.tint??0);
 if(p==='N')return ['#797880','#8253a5','#8b6a28','#378c75'][c.tint%4]||colors.I;
 return p?primaryColor(p,c.i):colors[c.party]||colors.I;
}
function add(parent,...nodes){for(const child of nodes.flat())if(child!=null && child!==false)parent.append(typeof child==='string'||typeof child==='number'?String(child):child);return parent}
function el(tag,cls,...nodes){const item=document.createElement(tag);if(cls)item.className=cls;return add(item,...nodes)}
function svg(tag,attrs={},...kids){const item=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))if(v!=null)item.setAttribute(k,v);return add(item,...kids)}
function div(cls,...items){return el('div',cls,...items)}
function span(cls,...items){return el('span',cls,...items)}
function setStyle(el,attrs){Object.assign(el.style,attrs);return el}
function button(cls,title,onclick,...nodes){
 const b=el('button',cls,...nodes);b.type='button';b.title=title;b.setAttribute('aria-label',title);
 if(onclick)b.addEventListener('click',e=>{e.stopPropagation();onclick(e)});
 return b;
}
function actionTitle(e,title){e.title=title;e.setAttribute('aria-label',title);return e}
function flexText(text,cls,scale=1){
 const line=div('fit '+(cls||''),span('fit-item',String(text??'')));
 line.dataset.max=scale;
 return line;
}
// Measure after layout, in logical pixels. Preserve the cap height even for
// compound surnames and very long county names.
function fitAll(view){
 const lines=[...view.querySelectorAll('.fit')];
 const measures=lines.map(l=>{
  const a=l.firstElementChild;if(!a||!l.clientWidth||!a.offsetWidth)return 1;
  // clientWidth includes padding, which the single-line glyph box cannot use.
  const style=getComputedStyle(l);
  const inside=l.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
  return Math.max(0,Math.min(+l.dataset.max||1,(inside-.5)/a.offsetWidth));
 });
 lines.forEach((l,i)=>{if(l.firstElementChild)l.firstElementChild.style.transform='scaleX('+measures[i]+')'});
}
const paths={
 right:'M8 4l8 8-8 8',left:'M16 4l-8 8 8 8',back:'M11 5L4 12l7 7M4 12h14q3 0 3 4v3',
 down:'M4 8l8 8 8-8',more:'M3 6h18M3 12h18M3 18h18',expand:'M4 5l7 7-7 7M13 5l7 7-7 7',collapse:'M20 5l-7 7 7 7M11 5l-7 7 7 7',
 close:'M5 5l14 14M5 19L19 5',plus:'M3 12h18M12 3v18',minus:'M3 12h18',check:'M3 12l6 5.7L21 5',skip:'M3 5l11 7-11 7zM20 5v14',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
 fit:'M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6',
 undo:'M9 5l-6 6 6 6M4 11h9c7 0 8 3 8 8',
 redo:'M15 5l6 6-6 6M20 11h-9c-7 0-8 3-8 8',
 clear:'M4 7h16M9 4h6M7 7l1 14h8l1-14M11 10v7M14 10v7',
 stat:'M3 3v18h18M8 16v-5M13 16V6M18 16V9',
 menu:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 settings:'M3 6h5m4 0h9M8 4h4v4H8zM3 17h10m4 0h4M13 15h4v4h-4z',
 exit:'M11 3H4v18h7M10 12h11m-5-5 5 5-5 5',
 eraser:'M3 13l10-10 8 8-10 10H8zM7 9l8 8M10 21h11'
};
function icon(name,size=20,width=2){
 const shape=name==='play'?'M5 2L21 12 5 22Z':name==='pause'?'M4 3h6v18H4zM14 3h6v18h-6z':name==='pen'?'M2 22L3.6 16.2 16 3.8Q18 2 20 4T20.3 8L7.6 20.5ZM4 16l4 4 1-1-4-4z':null;
 return svg('svg',{viewBox:'0 0 24 24',width:size,height:size,'aria-hidden':'true',fill:shape?'currentColor':'none',stroke:shape?'none':'currentColor','stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'},svg('path',{d:shape||paths[name]||paths.more,'fill-rule':'evenodd'}));
}
function peacock(){
 // Six independently drawn feathers, the middle two separated at the bill.
 return svg('svg',{viewBox:'0 0 100 55',class:'mark',fill:'currentColor','aria-hidden':'true'},
 ...['M40 54H9C-3 54-2 37 10 37Q13 37 17 40Z','M42 49L12 32C0 25 10 9 21 16Q24 18 26 21Z','M47 47L29 17C22 4 40-4 46 6Q48 9 48 14Z','M52 11C52-1 72-2 72 11Q72 14 69 20L52 47V20Q52 15 59 14L52 13Z','M57 49L74 20C82 7 98 21 88 31Z','M60 54L85 38C99 31 104 53 90 54Z'].map(d=>svg('path',{d})));
}
function star(){
 return svg('svg',{class:'year-star',viewBox:'0 0 57 65','aria-hidden':'true'},
  svg('path',{d:'M29 5 19 24H1L16 37 10 58 29 46 42 55',fill:'none',stroke:'#a9b6c6','stroke-width':4.1}),
  ...[0,1,2,3].map((i)=>svg('path',{d:'M'+(27+i*4.8)+' '+(1+i*16)+'h'+(29-i*4.8)+'v8h-'+(26.6-i*4.8)+'Z',fill:colors.R})));
}
function yearLogo(year,classic=false){
 if(year==='SIM')return div('year-brand',star(),span('year-a','SI'),span('year-b','M'));
 const str=String(year).padStart(4,'0');
 if(classic){
  const crest=svg('svg',{class:'old-crest',viewBox:'0 0 140 80','aria-hidden':'true'},
   svg('path',{d:'M53 12L44 29H13L36 46 28 69 51 54',stroke:'#a3b2c5',fill:'none','stroke-width':5}),
   ...[0,1,2,3].map(i=>svg('path',{d:'M'+(101+i*3)+' '+(6+i*17)+'h24l2 9h-24Z',fill:classicColors.R})),
   svg('path',{d:'M99 5L112 74',fill:'none',stroke:'#9ca7bc','stroke-width':3}));
  return div('year-brand year-stack',crest,span('year-a',str.slice(0,2)),span('year-b',str.slice(2)));
 }
 return div('year-brand',star(),span('year-a',str.slice(0,2)),span('year-b',str.slice(2)));
}
function check(){return div('check',icon('check',32,4.4))}
const badge=(cls,text)=>span('badge '+cls,text);
const infoLine=r=>r.total?(r.unknownPct?'':displayPct(r.counted,r.done)+'% in  •  ')+fmt(r.total)+' votes':'No returns yet';
function heading(name,sub){return div('heading',flexText(name,'heading-name'),sub?span('heading-sub',sub):null)}
module.exports={classicColors,ticketColor,svg,el,div,span,add,button,icon,setStyle,actionTitle,flexText,fitAll,yearLogo,star,peacock,badge,check,heading,fmt,pct,clip,rgba,colors,typeColors,subdued,primaryColor,infoLine};