'use strict';
const {div,el,span,button,icon}=require('./ui');
const {flag}=require('./look');

// Keep the shortcut inside the game menu, in its own shadow tree.
// It never participates in the layout of the original menu buttons.
const style=`
:host{all:initial;position:fixed;box-sizing:border-box;display:block;z-index:4;user-select:none;outline:none}
:host([hidden]){display:none!important}
nav{display:flex;width:100%;height:100%;isolation:isolate;border-radius:3px;border:1px solid #61738a;background:linear-gradient(#fff,#e3e7ed);box-shadow:0 2px 4px #0f193643;overflow:hidden;box-sizing:border-box}
button{display:flex;gap:9px;align-items:center;justify-content:center;flex:1;padding:0;border:0;border-radius:0;white-space:nowrap;background:transparent;color:#12254b;font:400 23px/1 BBTitle,Impact,sans-serif;text-transform:uppercase;cursor:pointer;position:relative;box-sizing:border-box}
button:focus-visible{outline:3px solid #f9b51d;outline-offset:-3px}
.swoop26{height:60%;width:46px}
.open:hover{background:#fff}
.open:after{content:'';position:absolute;bottom:0;left:0;right:0;height:3px;background:linear-gradient(to right,#005ca7 49.5%,#f6f8fd 49.5% 50.5%,#c9272a 50.5%)}
.label{display:flex;align-items:center}
.year{font:600 18px/1 BBCond,'Arial Narrow',sans-serif;margin-left:10px;border-left:1px solid #a1adb8;padding-left:10px;letter-spacing:.2px}
.key{font:700 13px/1 BBCond,sans-serif;color:#4a5e77;border:1px solid #9caac3;border-radius:3px;padding:4px 5px}
.guide{flex:0 0 28%;font:700 17px/1 BBCond,'Arial Narrow',sans-serif;color:white;background:linear-gradient(#293f67,#12264b);gap:4px;letter-spacing:.2px}
.guide:hover{background:#135897}
:host(.compact) .guide,:host(.compact) .key{display:none}
:host(.small) button{font-size:18px;gap:5px}
:host(.small) .swoop26{width:33px}
:host(.small) .year{font-size:14px;padding-left:6px;margin-left:6px}
:host(.small) .extra{display:none}
@media (prefers-reduced-motion:no-preference){button:active{filter:brightness(.9)}}
`;
function entry(show){
 const host=div('');host.id='big-board-reference';
 host.hidden=true;
 const root=host.attachShadow({mode:'open'});
 const title=span('label','Big Board',span('year','2026',span('extra',' Midterms')));
 const main=button('open','Open the 2026 Big Board • Shift+B',()=>show(false),flag(),title,span('key','Shift+B'));
 const guide=button('guide','Open the 2026 studio guide',()=>show(true),'Studio guide',icon('right',16,3));
 const nav=el('nav','',main,guide);
 nav.setAttribute('aria-label','Big Board');
 root.append(el('style','',style),nav);
 return host;
}
function startMenu({open,enabled,fonts}){
 let host=null,intro=null,menu=null,raf=0;
 const resize=new ResizeObserver(()=>request());
 const changes=new MutationObserver(()=>request());
 const request=()=>{
  if(!raf)raf=requestAnimationFrame(layout);
 };
 function layout(){
  raf=0;
  const outer=document.getElementById('introMenuDiv');
  const el=outer?.querySelector('#mainIntroMenu')||null;
  if(outer!==intro||el!==menu){
   resize.disconnect();changes.disconnect();host?.remove();
   host=null;intro=outer;menu=el;
   if(intro)changes.observe(intro,{childList:true});
   if(menu){
    changes.observe(menu,{childList:true});
    resize.observe(menu);
   }
  }
  if(!enabled()||!intro||!menu||!menu.offsetWidth){
   if(host)host.hidden=true;
   return;
  }
  const visible=Array.from(menu.children).filter(x=>x.tagName==='BUTTON'&&x.offsetWidth);
  if(!visible.length){if(host)host.hidden=true;return}
  if(!host?.isConnected){
   host=entry(open);menu.append(host);fonts().catch(()=>{});
   for(const b of visible)resize.observe(b);
  }
  const last=visible.at(-1).getBoundingClientRect();
  const width=last.width;
  const height=Math.max(42,Math.min(56,last.height*.88));
  const bottom=last.bottom+28;
  const below=bottom+height<innerHeight-10;
  const compact=!below||width<479;
  const w=below?width:Math.min(234,Math.floor(last.left)-30);
  const left=below?last.left:14,top=below?bottom:innerHeight-height-15;
  if(w<165||left<1||top<0||left+w>innerWidth){host.hidden=true;return}
  host.classList.toggle('compact',compact);
  host.classList.toggle('small',w<350);
  Object.assign(host.style,{left:left+'px',top:top+'px',width:w+'px',height:height+'px'});
  host.hidden=false;
 }
 window.addEventListener('resize',request);
 request();
 return {request,sync(){if(raf)cancelAnimationFrame(raf);layout()},attach(){
  if(!intro?.isConnected&&(intro||document.getElementById('introMenuDiv')))request();
 }};
}
module.exports={startMenu};
