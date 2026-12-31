'use strict';
/*
 * Big Board  •  Executive b0.1.2 plug-in, The Political Process 0.409
 * No game replacements. The only controls the view operates in the host game
 * are its native speed, skip and close buttons and the explicitly labelled
 * Calculate + watch action in the standalone simulator. Preferences are
 * independent of saves.
 */
const mapsBridge=require('./src/maps-bridge');
const mapsSpecial=require('./src/maps-special');
mapsBridge.prepare();
const fs=require('fs');
const path=require('path');
const {gameFeed,read,playback}=require('./src/feed');
const {createBoard,defaults}=require('./src/board');
const {portraits,localArchive}=require('./src/portrait');
const {loadFonts}=require('./src/fonts');
const {el,button,div,span}=require('./src/ui');
const css=fs.readFileSync(path.join(__dirname,'board.css'),'utf8');
const storeKey='tpp:big-board:1';
const LOAD_TAG='[Big Board]';
function preferences(){
 let source;
 try{source=JSON.parse(localStorage.getItem(storeKey)||'{}')}catch{}
 const camera=innerWidth>=1440&&innerHeight>=810&&innerWidth/innerHeight>=1.47&&innerWidth/innerHeight<=2.08;
 const p={...defaults,framed:camera,floor:camera};
 if(source&&typeof source==='object')for(const k of Object.keys(p))if(typeof source[k]==='boolean')p[k]=source[k];
 if(!p.framed||p.plain)p.floor=false;
 return p;
}
function localCredits(){
 try{
  const file=path.join(__dirname,'portraits','custom','reference-2026','LOCAL-CREDITS.txt');
  const status=fs.lstatSync(file);
  if(status.isFile()&&!status.isSymbolicLink()&&status.size<131072)return '\n\n'+fs.readFileSync(file,'utf8');
 }catch{}
 return '';
}
function write(p){try{localStorage.setItem(storeKey,JSON.stringify(p))}catch{}}
function fonts(){
 return loadFonts(file=>{
  const data=fs.readFileSync(path.join(__dirname,'fonts',file));
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength);
 });
}
const ui={};
let ready=false;
ui.init=function init(){
 if(ready)return;ready=true;
 mapsBridge.install();
 if(mapsBridge.current())Object.assign(mapsBridge.current(),{fonts,flag:require('./src/look').flag});
 const hooks=Executive.functions;
 const available=new Set(Executive.symbols.functions);
 let drawBatch=null;
 const feed=gameFeed(read,(s,done)=>{
  const view=bb?.view();
  if(!view||view.frame?.settings.reference||view.type!=='usHouse'&&!bb.linesAt?.())return;
  if(view.state||done||bb.linesAt?.()===s){
   if(view.state===s||bb.linesAt?.()===s||done){
    clearTimeout(drawBatch);drawBatch=null;bb.redrawMaps?.();
   }
  }else if(drawBatch==null){
   // Batch bursts of newly completed states on the national map, with
   // immediate redraw of a selected state and the final completed map.
   drawBatch=setTimeout(()=>{
    drawBatch=null;
    const visible=bb?.view();
    if(visible?.type==='usHouse'&&!visible.state&&!visible.frame.settings.reference)bb.redrawMaps?.();
   },86);
  }
 }),heads=portraits(feed);
 let archiveFaces=null,simFaces=null,host=null,player=null,content=null,bb=null,launch=null,snapshotTime=null,nightObj=null,activeEpoch=0,archives=false,triggerTimer=null,refreshTimer=null,loop=null,lastFocus=null;
 let settings=preferences(),planOpen=false,polling=0,warning=null,starting=false;
 const alive=()=>host?.isConnected;
 const front=require('./src/front').startMenu({fonts,enabled:()=>settings.startButton&&!Executive.game.loaded,
  open:guide=>{if(!alive()&&!Executive.game.loaded)open(2026,true,guide)}});
 // Let the player vote or answer a coverage prompt before the board
 // occupies the top layer. These screens can open after electionNightMenu.
 const inBooth=()=>!!document.getElementById('bm-voting-booth')||
  !!document.querySelector('.bm-special-election-modal-backdrop,.bm-runoff-confirm-backdrop,.bm-native-coverage-prompt')?.offsetWidth||
  !!globalThis.bmPrimaryRunoffNight?.api?.isOpen?.();
 const specials=require('./src/special-watch').watch(read,()=>!!(alive()||bb||starting||inBooth()));
 const simulator=require('./src/sim-entry').install({read,fonts,feedback,close,buttons:()=>settings.simButton,isOpen:()=>!!simFaces,
  enabled:()=>!alive()&&!inBooth()&&!starting&&!bb,open:(s,options)=>open(null,false,false,{s,...options})});
 function feedback(text){
  warning?.remove();
  const b=div('',text);
  b.style.cssText='position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:2147482748;max-width:72vw;background:#222838;color:white;padding:12px 18px;font:bold 15px Arial;pointer-events:none;box-shadow:0 2px 9px #0005';
  warning=b;document.body.append(b);setTimeout(()=>b.remove(),4800);
 }
 function close(){
  activeEpoch++;starting=false;
  clearTimeout(drawBatch);drawBatch=null;
  archiveFaces?.clear();archiveFaces=null;
  simFaces?.clear();simFaces=null;
  heads.clear();
  if(!content&&!bb)return;
  const restore=lastFocus;
  if(archives&&bb?.view()?.frame?.settings.campaignArchive){feed.districts.reset();feed.districts.forget()}
  if(bb){try{bb.dispose()}catch(e){console.warn(LOAD_TAG,e)}}
  content?.remove();bb=null;content=null;archives=false;planOpen=false;
  if(launch){launch.hidden=false;positionLaunch()}
  if(restore?.isConnected)try{restore.focus({preventScroll:true})}catch{}
  lastFocus=null;
 }
 function fail(e){
  console.error(LOAD_TAG,'Unable to display this election',e?.stack||e);
  close();feedback('Big Board closed. The regular game view is still available.');
 }
 function clear(){
  close();host=null;player=null;launch?.remove();launch=null;planOpen=false;feed.reset();
  clearInterval(loop);clearTimeout(triggerTimer);clearTimeout(refreshTimer);loop=null;
  nightObj=null;snapshotTime=null;
 }
 function latest(){
  return feed.snapshot();
 }
 async function open(archiveYear=null,reference=false,guide=false,sim=null){
  if(bb||starting||inBooth())return;
  if(!archiveYear&&!sim&&!alive())return;
  const epoch=++activeEpoch;
  try{
   starting=true;await fonts();
   if(epoch!==activeEpoch||inBooth()||(!archiveYear&&!sim&&!alive()))return;
   const exhibit=reference?require('./src/reference'):null;
   const library=reference?exhibit.archive():feed.catalogue;
   const getYear=reference?library.latest:library.frame;
   if(sim&&!document.getElementById('eSimDiv')?.isConnected)return;
   let model=null;
   if(sim){
    let earlier=null;
    const history=r=>{
     if(!earlier)earlier=require('./src/reference').archive().frame(2024);
     return earlier.history(r,null,2025);
    };
    model=require('./src/sim-feed').simVote(sim.s,{history,order:sim.order});
   }
   const view=sim?model?.frame(sim.watch?0:undefined):archiveYear?getYear(archiveYear):latest();
   if(!view?.races?.length){
    if(archiveYear)feedback('No completed election is available yet.');
    else if(!planOpen)feedback('This election doesn’t have a supported count yet.');
    return;
   }
   lastFocus=document.activeElement;
   archives=!!archiveYear||!!sim;planOpen=false;nightObj=sim?null:feed.current();snapshotTime=view.t;
   if(launch)launch.hidden=true;
   const surface=document.createElement('div');
   surface.id='tpp-big-board';
   surface.setAttribute('role','dialog');surface.setAttribute('aria-modal','true');surface.setAttribute('aria-label','Big Board');
   const root=surface.attachShadow({mode:'open'});
   root.append(el('style','',css));
   document.body.append(surface);content=surface;
   // An NW.js manual popover sits in the browser's top layer. Some other
   // maps put floating UI at the maximum CSS z-index. Keep their UI intact.
   if(surface.showPopover){
    try{surface.setAttribute("popover","manual");surface.showPopover()}catch{surface.removeAttribute("popover")}
   }
   if(lastFocus?.blur)lastFocus.blur();
   if(sim)simFaces=portraits(model);
   const build=model?.only?require('./src/sim-study').singleBoard:createBoard;
   const instance=build({root,frame:view,settings,maps:mapsBridge.current(),playerParty:sim?null:feed.playerParty(),play:archives?null:player,
     simPlayback:model?.timed?require('./src/sim-play').simPlayback(model):null,
     credits:()=>['SOURCES.md','data/Comparisons.txt','data/District-years.txt','data/US-Atlas-license.txt','data/NH-Apache-2.0.txt','PORTRAITS.txt','data/Presidential-portraits.txt',...fs.readdirSync(path.join(__dirname,'fonts')).filter(q=>q.endsWith('.txt')).map(q=>'fonts/'+q)].map(name=>fs.readFileSync(path.join(__dirname,name),'utf8')).join('\n\n')+(reference?localCredits():''),
     face:sim?simFaces.headshot:reference?(archiveFaces=localArchive(exhibit.referenceFaces((name,ext='jpg')=>'data:image/'+(ext==='png'?'png':'jpeg')+';base64,'+fs.readFileSync(path.join(__dirname,'portraits',name+'.'+ext)).toString('base64')))):heads.headshot,onExit:close,latest:sim?null:latest,archives:sim?null:getYear,save:p=>{const change=p.startButton!==settings.startButton,simChange=p.simButton!==settings.simButton;settings={...p};write(settings);if(change)front.sync();if(simChange)simulator.request()},
     error:e=>{if(epoch===activeEpoch)fail(e)}});
   if(epoch!==activeEpoch){instance.dispose();return}
   bb=instance;
   if(model?.timed&&sim.watch)bb.api.replay.toggle();
   if(guide&&reference){
    // The tour starts before the count. Its navigation should not reveal
    // the result to somebody who wants to watch from the first report.
    bb.api.replay.show(0,false,false,false,1689);
    bb.api.showNational('usSenate');
    bb.api.panel('studioGuide');
    bb.api.hideControls();
   }
   if(!archives&&view.groups?.has('usHouse'))feed.districts.start(view.groups.get('usHouse'));
  }catch(err){fail(err)}
  finally{if(epoch===activeEpoch)starting=false}
 }
 function tick(force=false){
  if(!alive()){if(host)clear();return}
  if(planOpen&&!bb&&!mapsSpecial.active())feed.warmMaps();
  if(inBooth()){
   if(content&&!archives)content.hidden=true;
   return;
  }
  if(content?.hidden)content.hidden=false;
  if(planOpen&&!bb&&!starting){
   if(polling++>40){planOpen=false;return}
   open();return;
  }
  if(!bb||archives){positionLaunch();return}
  try{
   const next=feed.clock(),current=feed.current();
   if(!force&&nightObj===current&&next===snapshotTime)return;
   const view=latest();
   if(!view?.races?.length)return;
   snapshotTime=view.t;nightObj=current;
   bb.refresh(view);
  }catch(e){fail(e)}
 }
 function queue(force=false){
  clearTimeout(refreshTimer);
  refreshTimer=setTimeout(()=>tick(force),32);
 }
 function launchButton(parent){
  const wrap=div('');wrap.id='tpp-big-board-launch';
  wrap.style.cssText='position:fixed;left:9px;bottom:9px;z-index:2900;line-height:1;';
  const root=wrap.attachShadow({mode:'open'});
  const style=el('style','',':host([hidden]){display:none!important}button{cursor:pointer;display:flex;align-items:center;gap:7px;height:34px;padding:0 9px;background:#242f44;color:#fff;letter-spacing:.25px;font:700 15px BBCond,"Arial Narrow",sans-serif;text-transform:uppercase;box-shadow:0 1px 4px #0004;border:1px solid #61738c;border-top:3px solid #3b93ef;border-radius:2px}button:hover,button:focus-visible{background:#3a4967;outline:2px solid #ffe454}i{display:block;width:5px;height:16px;background:linear-gradient(#2b9aff 47%,white 47% 55%,#f74738 55%)}span{font-size:12px;border:1px solid #a8b6cb;padding:1px 4px;color:#d5deeb}');
  const b=button('','Open Big Board • B',()=>open(),el('i'),'Big Board',span('','B'));
  root.append(style,b);parent.append(wrap);
  return wrap;
 }
 function positionLaunch(){
  if(!launch?.isConnected||launch.hidden)return;
  const near=["bm-msnbc-election-btn","bm-rcv-results-button","pcNbcElectionNightB"].map(id=>document.getElementById(id))
   .concat([...document.querySelectorAll('.bm-senate-switch')]).filter(x=>x?.offsetWidth).map(x=>x.getBoundingClientRect());
  const edge=Math.max(1,...near.filter(r=>r.right<innerWidth*.55&&r.bottom>innerHeight-100).map(r=>r.right));
  const left=8+Math.round(edge);
  if(launch.style.left!==left+"px")launch.style.left=left+"px";
 }
 function attach(){
  const special=mapsSpecial.active();
  const list=document.querySelectorAll(special?'.bm-special-election-night':'#electNightDiv');
  const owner=list[list.length-1];
  if(!owner){if(host)clear();return}
  if(owner===host){queue(true);return}
  specials.cancel();clear();
  host=owner;player=special?mapsSpecial.playback(owner,special):playback(owner);polling=0;
  const separate=!!special||!!globalThis.specialElectionCalendar?.specialNight?.state?.session;
  const key=separate?'specialOpening':'opening';
  planOpen=mapsBridge.current()?.settings?.[key]?!mapsBridge.prefers(key):settings.auto;
  if(!special)feed.rememberBallot();
  fonts().catch(err=>console.warn(LOAD_TAG,err));
  launch=launchButton(host);positionLaunch();
  triggerTimer=setTimeout(()=>tick(true),125);
  loop=setInterval(()=>tick(),300);
 }
 function replay(){
  if(bb||inBooth()||alive()||!Executive.game.loaded)return;
  feed.reset();
  const prior=feed.catalogue.latest();
  if(prior)open(prior);else feedback('The archive opens after your first completed general election.');
 }
 function addTab(){
  if(document.getElementById('bb-archive-button'))return;
  const anchor=document.getElementById('dd-elect-ratings')||document.getElementById('dd-elect-shifts')||document.getElementById('electTabPolls')||document.getElementById('electTabArch');
  if(!anchor?.parentElement||!feed.catalogue.latest())return;
  const b=button('electTabClosed','Campaign election results • Shift+B',replay,'Big Board');
  b.id='bb-archive-button';anchor.parentElement.insertBefore(b,anchor.nextSibling);
  if(b.offsetTop>anchor.offsetTop+8||b.getBoundingClientRect().right>innerWidth)b.remove();
 }
 const observer=new MutationObserver(()=>{
  front.attach();simulator.attach();
  if(host&&!host.isConnected)clear();
  if(mapsSpecial.active()){
   if(!host?.classList.contains('bm-special-election-night'))attach();
  }else if(!host&&document.getElementById('electNightDiv'))attach();
 });
 observer.observe(document.body,{childList:true});
 window.addEventListener('keydown',e=>{
  if(document.getElementById('tpp-election-coverage')||document.querySelector('.bb-special-prompt')||e.repeat||e.metaKey||e.ctrlKey||e.key?.toLowerCase()!=='b'||inBooth()||bb||starting)return;
  if(e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
  if(!alive()&&!e.altKey&&!e.shiftKey&&simulator.show()){e.preventDefault();e.stopImmediatePropagation()}
  else if(!alive()&&(e.altKey||(e.shiftKey&&!Executive.game.loaded))){e.preventDefault();e.stopImmediatePropagation();open(2026,true)}
  else if(alive()&&!e.altKey){e.preventDefault();e.stopImmediatePropagation();planOpen=false;open()}
  else if(e.shiftKey&&Executive.game.loaded){e.preventDefault();e.stopImmediatePropagation();replay()}
 },true);
 const after=(name,task)=>{if(available.has(name))hooks.registerPostHook(name,()=>{try{task()}catch(e){console.warn(LOAD_TAG,name,e)}})};
 for(const name of ['eSimResultsMenu','eSimCalcResults','addElectSimMenu'])after(name,simulator.request);
 after('electionNightMenu',attach);
 after('runNextTurn',specials.offer);
 after('electNightUpdateData',()=>queue());
 for(const name of ['electionPage','fedElectPage','stateElectPage','cityElectPage','archiveElectPage','customElectPage','favoriteElectPage','indPollsPage'])after(name,()=>setTimeout(addTab,0));
 Executive.game.onGameLoad.registerListener(()=>{specials.reset();feed.newSession();clear()});
 after('addIntroMenu',()=>{specials.reset();feed.newSession();if(bb||host)clear()});
 setTimeout(()=>{const ctrl=globalThis.DecisionDesk?.controller;
 if(ctrl?.on){
  ctrl.on('open',()=>{if(alive())queue(true)});
  ctrl.on('tick',()=>queue());
  ctrl.on('calls',()=>queue(true));
 }
 },0);
 ui.open=()=>open();ui.close=close;ui.replay=replay;
 ui.reference=()=>{if(!alive())return open(2026,true)};
 ui.isOpen=()=>!!bb;
 console.log(LOAD_TAG,'v1.1.4 ready');
};
module.exports=ui;
