'use strict';
const areaGroup=require('./areaGroup');
const graphics=require('./motion');
const {names,office,countyKey,shortCounty}=require('./names');
const {president,chamber,clock}=require('./results');
const {button,icon,div,fitAll,clip}=require('./ui');
const {watching,updateWatch,caption:watchCaption}=require('./watch');
const {elections,usesComparison,matchLayer}=require('./comparison');
const {mapLayer,districtContext}=require('./map');
const locator=require('./cities');
const {header,resultPanel,drawer}=require('./card');
const {ink}=require('./ink');
const {roadTo}=require('./road');
const {railView,transport}=require('./controls');
const {replayControl}=require('./replay');
const {reviewControl}=require('./review');
const {projection}=require('./projections');
const {wall}=require('./wall');
const {director}=require('./director');
const views=require('./views');
const {ranked}=require('./ranked');
const {profile}=require('./place');
const {links:districtLinks}=require('./crossings');
const {canInspect}=require('./returns');
const {methodReport}=require('./methods');
const {panels}=require('./panels');
const {header26,result26,history26}=require('./look');
const {studio}=require('./studio');
const {redistricting,linesModel}=require('./realignment');
const {amounts,voteLayer}=require('./outstanding');
const {reading,neighbor}=require('./readings');
const {eligible:canCalculate}=require('./math');
const {gallery26,moreBoards26}=require('./showroom');
const {leadership26}=require('./leaders26');
const {polling}=require('./polling');
const {tracker,hasSurveys,usesArchive}=require('./pollboard');
const {senate26}=require('./scenario26');
const {makeLists,lists26,pages}=require('./lists');
const {houseNumbers}=require('./raceview');
const {netTile,scoreboard26,officesOf}=require('./scoreboard');
const defaults={presetPhotos:true,studioHeads:false,startButton:true,simButton:true,cutaways:false,framed:false,floor:false,leans:true,crawl:true,auto:true,cities:true,motion:true,tips:true,labels:false,lock:false,fitHistory:false,classic:false,decision:true,single:false,plain:false};
function createBoard(cfg){
 const {root,play,face,onExit,save}=cfg;
 const settings=Object.assign({},defaults,cfg.settings);
 const stage=div('board'),headline=div('head-slot'),left=div('board-left'),drawing=div('map-host'),drawerBox=div('history-slot'),knobs=div('knobs'),rail=div('rail-slot'),foot=div('transport-slot'),overlay=div('overlay'),toast=div('toast');
 const metrics=div('vote-host26'),targetBox=div('target-host26'),listMode={page:null,open:false,expanded:false};
 const rig=div('console26'),studioView=studio(rig);
 root.append(rig);rig.append(stage);stage.append(headline,left,drawing,drawerBox,metrics,targetBox,knobs,rail,foot,overlay,toast);
 toast.setAttribute('role','status');toast.setAttribute('aria-live','polite');
 let W=1440,H=810,f=cfg.frame,v=null,active=true,panelName=null,option=null,notifyTimer=0,autoTimer=0,layoutJob=0;
 const firstOffice=play&&f.types.find(key=>f.groups.get(key)?.some(r=>!r.extra));
 let type=firstOffice||f.types[0],state=null,rid=null,county=null,party=null,popular=false,mapMode='call',historyCount=0,road=null,backPrior=null;
 if(f.settings.specialOnly&&f.races.length===1){state=f.races[0].state;rid=f.races[0].id}
 let panelPen=null,panelPad=null;
 let amountsOn=false,overview=false,detail=false,dual=false,countySheet=false,currentDistrict=null,lastPanelTarget=null,showControls=false,queued=null,deferTimer=0;
 const pointers=new Set(),book={};
 let cuts=null;
 const isArchive=()=>f.mode==='archive'||f.mode==='replay';
 const replay=(cfg.simPlayback||replayControl)({current:()=>f,archive:cfg.archives,apply:replayFrame,reveal,close:()=>closePanel(),
  held:()=>pointers.size||studioView.menu.on()||!!panelPen?.active()||pen.active()||!!overlay.querySelector('input:focus:not(.math-slider26)')||!active,
  countDown:sec=>overlay.firstElementChild?.tickCountdown?.(sec),
  selection:()=>({type:v?.type,race:v?.race,area:v?.county}),
  redraw:()=>{if(active)render(true)},fail:cfg.error});
 const hasPres=()=>f.groups.get('president')?.some(r=>!r.party&&r.weight>1&&r.cs.length>=2);
 const alert=(text,time=2300)=>{
  clearTimeout(notifyTimer);toast.textContent=text;toast.classList.add('visible');
  notifyTimer=setTimeout(()=>toast.classList.remove('visible'),time);
 };
 const review=play&&(f.settings.queryTime||f.settings.captureLocals)?reviewControl(f,{
  apply:frame=>{
   f=frame;
   if(!f.groups.has(type)){clearContext();state=null;type=f.types[0];party=null}
   if(!f.races.some(r=>r.id===rid)&&state&&!f.groups.get(type)?.some(r=>r.state===state)){
    clearContext();state=null;
   }
   render(true);
  },
  close:()=>closePanel(),alert,reveal
 }):null;
 const clearToast=()=>{clearTimeout(notifyTimer);toast.classList.remove('visible')};
 function dropPad(){
  panelPad?.remove();panelPad=null;panelPen=null;
 }
 function writeOnPanel(){
  if(!panelName)return;
  if(!panelPad){
   panelPad=div('panel-pad');stage.append(panelPad);
   panelPen=ink(panelPad,()=>{
    if(!panelPen)return;
    const {color,width,fold}=panelPen.cfg;
    Object.assign(pen.cfg,{color,width,fold});pen.update();
    for(const item of overlay.querySelectorAll('.s26-pen'))item.style.setProperty('--ink-colour',color);
    paintRail();
   });
   panelPen.cfg.color=pen.cfg.color;panelPen.cfg.width=pen.cfg.width;panelPen.cfg.fold=pen.cfg.fold;
   panelPen.resize(W,H);
  }
  panelPen.toggle();
 }
 const closePanel=()=>{
  const was=panelName;cuts?.dismiss();dropPad();
  panelName=null;option=null;overlay.replaceChildren();overlay.hidden=true;
  if(was&&lastPanelTarget?.isConnected)lastPanelTarget.focus({preventScroll:true});
  if(was==='scoreboard'&&book.tally26){book.tally26.focus=null;book.tally26.broadcast=false}
  if(was==='projection')delete book.projections26;
  if(was&&active&&v)studioView.update(v,api,false,null);
  if(active)adjustFoot();
 };
 const panel=(key,arg)=>{
  clearToast();if(!key){closePanel();return}
  if(cuts?.current()&&(key!=='projection'||arg!==cuts.current().id))cuts.dismiss();
  if(!panelName)lastPanelTarget=root.activeElement;
  else if(panelName!==key){dropPad();if(panelName==='projection')delete book.projections26;if(panelName==='scoreboard'&&book.tally26)book.tally26.broadcast=false}
  if(key==='polling')require('./voterkit').begin(v,api,arg);
  panelName=key;option=arg;overlay.hidden=false;paintOverlay();
  adjustFoot();
 };
 function paintOverlay(preserve=false){
  if(!active||!panelName)return;
  if(preserve&&panelName==='studioGuide'&&overlay.firstElementChild?.present){
   const guide=overlay.firstElementChild;fitAll(guide);guide.present();
   studioView.update(v,api,true,panelName);return;
  }
  const liveList=overlay.querySelector('.sheet-body');
  if(preserve&&liveList?.refreshList){liveList.refreshList(v);return}
  const prior=liveList?.scrollTop||0;
  const userText=overlay.querySelector('input[type=search]')?.value||'';
  const focused=overlay.contains(root.activeElement)?root.activeElement?.getAttribute('aria-label'):null;
  const priorStack=preserve?[...overlay.querySelectorAll('[data-stack]')].map(el=>[el.dataset.stack,el.scrollTop]):[];
  const open=panelName==='studioGuide'&&v.frame.settings.reference?require('./tour').tour(api,views.stops):
    panelName==='projection'?wall(v,api,option):
    panelName==='ranked'?ranked(v,api):
    panelName==='redistricting'?redistricting(v,api):
    panelName==='scoreboard'?scoreboard26(v,api,option):
    panelName==='gallery'&&v.decision?gallery26(v,api):
    panelName==='moreBoards'&&v.decision?moreBoards26(v,api):
    panelName==='leadership'&&v.decision?leadership26(v,api):
    panelName==='voters'?require('./sim-study').voterPage(v,api):
    panelName==='keyPoll'?require('./keyPoll').keyRaces(v,api):
    panelName==='telemundo'?require('./telemundo').telemundo(v,api):
    panelName==='tracker'?tracker(v,api,option):
    panelName==='polling'?polling(v,api):
    panelName==='senate'&&v.decision?senate26(v,api):
    panels(panelName==='moreBoards'?'gallery':panelName,option,v,api);
  if(panelName==='scoreboard')option=null;
  if(panelName==='projection'&&open)option=open.dataset.follow?'@latest':open.dataset.call||option;
  if(!open){closePanel();return}
  const sheet=open.querySelector('.sheet');
  if(preserve)sheet?.style.setProperty('animation','none');
  else if(sheet)setTimeout(()=>{if(sheet.isConnected)sheet.style.animation='none'},236);
  if(panelName==='projection')graphics.air(open,overlay.firstElementChild,v,cuts?.current(),api.cover?.active());
  overlay.replaceChildren(open);
  overlay.classList.toggle('showing-suite26',open.classList.contains('suite26'));
  fitAll(open);
  for(const [k,offset] of priorStack){const item=open.querySelector('[data-stack="'+k+'"]');if(item)item.scrollTop=offset}
  studioView.update(v,api,preserve,panelName);
  const field=open.querySelector('input[type=search]');
  if(field){if(preserve&&userText){field.value=userText;field.dispatchEvent(new Event('input'))}field.focus({preventScroll:true})}
  else if(!preserve)open.querySelector('.panel-close')?.focus({preventScroll:true});
  else if(focused)[...open.querySelectorAll('button')].find(e=>e.getAttribute('aria-label')===focused)?.focus({preventScroll:true});
  if(preserve&&prior){const body=open.querySelector('.sheet-body');if(body)body.scrollTop=prior}
  if(!preserve&&panelName==='studioGuide')open.present?.();
  if(!preserve&&panelName==='stats'&&option==='estimate'){
   const body=open.querySelector('.sheet-body'),odds=body?.querySelector('.desk-odds26');
   if(odds&&body.offsetHeight){
    const bounds=body.getBoundingClientRect();
    const scale=bounds.height/body.offsetHeight;
    if(scale>0)body.scrollTop+=(odds.getBoundingClientRect().top-bounds.top)/scale-body.clientHeight*.26;
   }
  }
 }
 const mini=button('mini-night26','Election night replay controls • T',()=>reveal(5600));
 mini.hidden=true;stage.append(mini);
 const earlier=button('mini-night26 mini-earlier26','Earlier count • Return to live • End',()=>review?.finish());
 earlier.hidden=true;stage.append(earlier);
 const map=mapLayer(drawing,{select:mapSelect,back,comparison:()=>panel('compare'),layer:mode=>setComparison(v.layer?.key,mode)});
 cuts=director({
  graphicMotion:()=>graphics.motionAllowed(v),
  held:()=>!!(pointers.size||map.interacting()||pen.active()||panelPen?.active()||!active||document.hidden),
  blocked:()=>!!(studioView.menu.on()||panelName||v?.sheet||review?.active()||studioView.readMode()==='math'||!f.done&&(f.settings.replay||f.settings.simulator?.timed?!replay.running():play?.selected()===1)),
  open:id=>panel('projection',id),repaint:()=>paintOverlay(true),close:closePanel
 });
 function toggleCutaways(){
  setSetting('cutaways',!settings.cutaways);
  alert(!settings.cutaways?'Auto projections off':f.mode==='archive'||v.primary?'Auto projections on for live general elections':
   v.watch?.length?'Auto projections on  •  Watch list and control':'Auto projections on  •  Current office and control');
 }
 function holdCutaway(){
  const page=cuts.hold();
  if(page){book.plazaLayout=page;paintOverlay(true)}
 }
 function setComparison(key,mode){
  if(road||party)return;
  closePanel();clearLists(false);amountsOn=false;
  book.compare26={key,scope:f.year+'-'+type};
  if(mode==='first'){
   historyCount=1;mapMode='call';
  }else{
   historyCount=0;mapMode=mode;
  }
  render();
 }
 const pen=ink(stage,()=>{if(v)paintRail();adjustFoot()});
 function watch(r,move=false,quiet=false){
  if(!r||!f.races.includes(r)||r.november){panel('watch');return}
  const kept=updateWatch(book,f,r,move);
  if(!move&&!quiet)alert((kept?'Watching  •  ':'Removed  •  ')+watchCaption(r));
  if(panelName==='stats')closePanel();
  if(dual&&kept&&!move&&!panelName)studioView.select('watch');
  render();if(panelName)paintOverlay(true);
 }
 function watchSide(){
  closePanel();
  if(!dual||studioView.held.active()||!v.watch.length){panel('watch');return}
  studioView.select('watch');render();
 }
 function firstBallot(){
  if(!f.settings.reference)return;
  if(f.settings.runoff){replay.finish();return}
  const results=cfg.archives?.(2026);
  if(!results)return;
  replay.stop();closePanel();road=null;
  if(f.year!==2026){clearContext();type='usHouse';state=null;party=null}
  replayFrame(results.settings.novemberReference||results,true);
 }
 function hideControls(){
  clearTimeout(autoTimer);showControls=false;adjustFoot();
 }
 const savedSets=new Map();
 function viewSlots(){
  const key=views.scope(f);
  if(!savedSets.has(key))savedSets.set(key,[]);
  return {slots:savedSets.get(key),active:panelName==='views'?option:null};
 }
 function rememberView(){
  if(road)return null;
  if(panelName==='views')return option;
  let cue;
  const displayName=id=>{
   const r=f.races.find(r=>r.id===id);
   return r?watchCaption(r):'Chamber control';
  };
  if(panelName==='scoreboard'&&book.tally26){
   const {type,page,index,focus}=book.tally26;
   const label=overlay.querySelector('.s26-select[data-page="'+page+'"]')?.textContent||page;
   cue={panel:panelName,arg:{type,page,id:focus},index,label:label+(focus?'  •  '+displayName(focus):'')};
  }
  if(panelName==='projection'&&option){
   const label=option==='@latest'?'Follow '+office(type):option==='president'?'President':option.startsWith('control:')?office(option.split(':')[1])+' control':displayName(option);
   cue={panel:panelName,arg:option,label};
  }
  if(panelName==='redistricting'&&book.lines26?.focus){
   const {focus}=book.lines26;cue={panel:panelName,arg:focus,label:displayName(focus)};
  }
  return {cue,areas:v.selection?{ids:[...v.selection.g.keys],tag:v.selection.g.tag,origin:v.selection.g.origin}:null,heading:views.describe(v,cue,map.landmark()),type,state,party,county,rid:v.race?.id,overview,detail,popular,mapMode,historyCount,countySheet,amountsOn,
   statewideFrame:v.statewideFrame,hideCountyLines:book.hideCountyLines,columnOnly:book.columnOnly,compare:book.compare26&&{...book.compare26},towns:book.towns,subdivisions:book.subdivisions,side:studioView.readMode(),held:studioView.held.snapshot(),
   filters:{...listMode},landmark:map.landmark(),follow:map.following(),map:!v.waiting&&!(v.sheet&&state)?map.cameraAt():null};
 }
 function openViews(){
  if(panelName==='views'){closePanel();return}
  panel('views',rememberView());
 }
 function dropSlot(i){
  delete viewSlots().slots[i];paintOverlay(true);
 }
 function slot(i){
  if(i<1||i>9||!Number.isInteger(i))return;
  const {slots}=viewSlots(),set=slots[i];
  if(!set){
   const current=rememberView();
   if(!current){alert('Use Save on the electoral map to keep this scenario');return}
   slots[i]=current;
   if(panelName==='views'){closePanel()}
   alert('View '+i+' saved  •  Shift + '+i+' to recall');return;
  }
  if(!f.groups.has(set.type)||set.rid&&!f.races.some(r=>r.id===set.rid)){
   alert('This contest is unavailable in the current count');return;
  }
  closePanel();clearContext();pen.reset();road=null;
  if(pen.active())pen.toggle();
  ({type,state,party,rid,county,overview,detail,popular,mapMode,historyCount,countySheet,amountsOn}=set);
  book.compare26=set.compare&&{...set.compare};
  book.towns=set.towns;book.subdivisions=set.subdivisions;book.statewideFrame=set.statewideFrame;book.hideCountyLines=set.hideCountyLines;book.columnOnly=set.columnOnly;
  if(settings.decision&&!settings.classic)Object.assign(listMode,set.filters);
  studioView.reset();studioView.held.restore(set.held);studioView.select(set.side);
  render();
  if(set.areas&&areaGroup.compatible(v)){
   book.areaGroup=areaGroup.start(v,set.areas.ids,set.areas.tag);book.areaGroup.origin=set.areas.origin;
   historyCount=set.historyCount;studioView.select(set.side);render();
  }
  if(set.map&&!v.waiting)map.recallCamera(set.map,set.landmark,set.follow);
  if(set.cue){
   const {panel:target,arg,index}=set.cue;
   if(target==='redistricting')api.lines(f.races.find(r=>r.id===arg));
   else if(target==='scoreboard'){
    if(book.tally26)book.tally26.index=index;
    panel('scoreboard',arg);
   }else panel(target,arg);
  }
  clearToast();hideControls();
 }
 const api={area:changeArea,toggleCutaways,holdCutaway,cutaway:()=>cuts.current(),watch,watchSide,firstBallot,viewSlots,openViews,slot,dropSlot,hideControls,
  monitor:id=>{studioView.select(id);render()},studioStop:key=>views.openStop(api,key),
  maps:cfg.maps,credits:cfg.credits,frame:()=>f,replay,review,runoff:showRunoff,session:book,showDistricts,counties:toggleCounties,standalone:!!cfg.standalone,render,exit:onExit,back,national,showNational,unpick,choose,selectState,selectCounty,locateCity,increment,selectType,setParty,
  wallItem:()=>overlay.firstElementChild?.wallItem,repaintPanel:()=>paintOverlay(true),focusOnButton:()=>root.activeElement?.tagName==='BUTTON',writingOnPanel:()=>!!panelPen?.active(),
  score:(type,page='hour')=>{
   if(!officesOf(f).length){alert('No general election scoreboard for this ballot');return}
   panel('scoreboard',{type,page});
  },
  lines:r=>{
   if(!v.frame.settings.midterms&&!v.frame.settings.lineStudy)return;
   const m=linesModel(v,api,r?.redrawn?r:v.race);
   if(!m)return;
   m.state.menu=m.state.sources=false;
   if(panelName==='redistricting'){dropPad();paintOverlay(true)}
   else panel('redistricting');
  },
  reset26:()=>{
   delete book.areaGroup;pen.reset();clearLists(false);amountsOn=false;historyCount=0;mapMode='call';delete book.net;delete book.compare26;
   if(!state)countySheet=false;
   render();map.fit();
  },
  keyRaces:()=>{
   const entry=require('./keyPoll');
   if(!entry.suitable(v)){alert('No recent state polls are available');return}
   delete book.featuredPoll;
   entry.ranks(v,api,book.gameTracker?.id&&v.frame.races.find(k=>k.id===book.gameTracker.id)?.type);
   panel('keyPoll');
  },
  openSurvey:(id,index)=>{
   if(!hasSurveys(v)){alert('No matching pre-election polls in this count');return}
   delete book.gameTracker;
   if(index!=null&&id)book.gameTracker={id,pick:index,mode:'detail',page:0,decided:false};
   if(usesArchive(v)&&typeof id==='number')book.nbcSurvey={index:id};
   panel('tracker',typeof id==='string'?id:undefined);
  },
  methods:()=>{
   if(!methodReport(v)){alert('No breakdown by voting method for this selection');return}
   if(panelName==='methods'){closePanel();return}
   if(dual&&!studioView.held.active()&&studioView.readMode()!=='methods'){closePanel();studioView.select('methods');render()}
   else panel('methods');
  },
  voteMath:()=>{
   if(panelName==='math'){closePanel();return}
   if(!canCalculate(v)){alert('Choose a race with two leading candidates');return}
   if(dual&&!studioView.held.active()){
    closePanel();studioView.select(studioView.readMode()==='math'?'state':'math');render();
   }else panel('math');
  },
  releases:()=>{
   if(!canInspect(v)){alert('Select a race with a reporting history');return}
   if(panelName==='releases'){closePanel();return}
   if(dual&&!studioView.held.active()&&studioView.readMode()!=='releases'){closePanel();studioView.select('releases');render()}
   else panel('releases');
  },
  toggleTowns,showPlace:()=>{
   if(!profile(v)){alert('No profile for this election');return}
   if(panelName==='place'){closePanel();return}
   if(dual&&!studioView.held.active()){closePanel();studioView.showPlace()}else panel('place');
  },
  districtLinks:()=>{
   if(panelName==='crossings'){closePanel();return}
   if(!districtLinks(v)){alert('Select a reporting area with House results or a campaign plan');return}
   if(dual&&!studioView.held.active()&&studioView.readMode()!=='crossings'){
    closePanel();studioView.select('crossings');render();
   }else panel('crossings');
  },
  openLinked:(entry,key,hold,stay)=>{
   // Resolve against the current frame even when a panel outlives a tick.
   const race=f.races.find(r=>r.id===entry.id);if(!race)return;
   const towns=key&&race.hasTowns?f.settings.municipal(race):null;
   const layer=towns?.parents.has(key)?towns:null;
   const shown=key?(layer?.rows||f.counties(race)).find(r=>r.id===key):race;
   if(!shown){alert('This return is unavailable');return}
   if(hold&&dual&&!studioView.held.active()){
    closePanel();studioView.held.toggle({frame:f,race,shown,towns:layer,county:key},api);return;
   }
   if(stay&&key&&dual)studioView.select('crossings');
   if(!key&&race.type==='usHouse')detail=false;
   clearLists(false);choose(race,key);
  },
  holdCounty:(seat,key)=>{
   const race=f.races.find(r=>r.id===seat.id);
   if(!race)return;
   const shown=f.counties(race).find(c=>c.id===key);
   if(!shown){alert('No separate county result');return}
   if(!dual||studioView.held.active()){choose(race,key);return}
   closePanel();
   studioView.held.toggle({frame:f,race,shown,county:key},api);
  },
  canHold:studioView.canHold,isHeld:studioView.held.active,holdRace:()=>{if(panelName==='help')closePanel();studioView.hold()},
  netTile,toggleNet,clearLists,openLists,lists:toggleLists,pickList,listMenu,nextList,nextSide:()=>studioView.next(),monitorMenu:()=>{if(panelName==='help')closePanel();studioView.menu.toggle()},activePanel:()=>panelName,
  settings,setSetting,resetView,showYear,cycle:cycleStyle,dual:()=>{if(!v.decision){setSetting('style','decision');return}if(!dual&&!settings.single){alert('Dual monitors need a wider screen');return}setSetting('single',dual)},detail:toggleDetail,reframe:toggleFrame,current:()=>v,writeOnPanel,road:()=>toggleRoad(),battle:()=>toggleRoad(true),pen,alert,panel,closePanel,map,face:c=>face(c,f.year,isArchive(),settings.studioHeads&&!f.settings.reference?f:null,settings.presetPhotos),play,
  remaining:toggleAmounts,columnOnly:()=>{book.columnOnly=!book.columnOnly;render()},switchTotals:()=>{book.replayTotals=!book.replayTotals;render()},mode:changeMode,
  togglePopular:()=>{popular=!popular;render()},
  toggleHistory,compare:setComparison,foldFrom:i=>{historyCount=Math.max(0,i);render()},goToYear:i=>{clearLists(false);amountsOn=false;historyCount=i<0?0:historyCount===i+1?i:i+1;render()},
  toggleCities:()=>{settings.labels=false;setSetting('cities',!settings.cities)},
  controls:reveal,
  save,help:()=>panel('help'),
  refresh:()=>refresh(cfg.latest?.()||f),
  toggleLock:()=>setSetting('lock',!settings.lock),
  skip:()=>{closePanel();play?.skip();setTimeout(()=>{if(active)api.refresh()},100)},
  finish:()=>{if(!play?.canFinish?.()||f.t<f.max)return;closePanel();onExit();play.finish()},
  speed:i=>{if(!play||(review?.live()?.t??f.t)>=f.max)return;play.change(i);reveal();paintTransport()},
  pause:()=>{if(!play||(review?.live()?.t??f.t)>=f.max)return;play.pause();reveal();paintTransport();
   if(review?.active())alert(play.selected()===1?'Live count paused':'Live count resumed');
  }
 };
 function followShot(shot){
  const which=shot.type;
  const item=shot.id&&f.races.find(r=>r.id===shot.id&&r.type===which);
  if(!f.groups.has(which)||!item&&['county','race'].includes(shot.kind))return false;
  if(shot.county&&!f.counties(item).some(q=>q.id===shot.county&&q.total&&!q.unmapped&&!q.suspect))return false;
  if(panelName)closePanel();
  delete book.coverLayout;delete book.compare26;delete book.referenceShot;delete book.release;delete book.net;delete book.more26;
  delete book.areaGroup;delete book.autoPortions;
  clearLists(false);road=null;countySheet=false;
  // Apply the entire tap in one render. Retain the map's coordinate
  // system between towns and races in the same state.
  if(!item||item.state!==state||type!==which)currentDistrict=null;
  type=which;popular=!!shot.popular;
  if(shot.list&&which==='usHouse'&&!party&&pages(f).includes(shot.list)){
   Object.assign(listMode,{page:shot.list,open:true,expanded:false});
  }
  state=item?.state||null;rid=item?.id||null;
  if(item)party=item.party||null;
  county=shot.county||null;overview=false;
  detail=!!(item?.type==='usHouse'&&item.hasCounties&&(shot.detail||county));
  mapMode=shot.mapMode||'call';amountsOn=!!shot.remaining;historyCount=0;
  if(shot.compare&&item&&!party){
   const prior=elections(f,item,county,true,shot.compare);
   const key=require('./comparison').keyFor;
   if(prior[0]&&key(prior[0])===shot.compare){
    book.compare26={key:shot.compare,scope:f.year+'-'+type};
    historyCount=shot.columns===2&&prior[0].type===prior[1]?.type?2:1;
   }
  }
  if(dual&&shot.monitor&&!studioView.menu.pin()&&!studioView.held.active())studioView.select(shot.monitor);
  render();hideControls();
  if(shot.kind==='projection'){
   const found=require('./wall').projectionItems(v).find(q=>q.id===shot.id);
   const winner=found&&(found.house?found.house.side:require('./results').code(found.r.win));
   if(!winner||shot.key!==winner)return false;
   book.coverLayout='winner';panel('projection',shot.id);
   if(!require('./plaza').second(found))return;
   return ()=>{
    const entry=api.wallItem();
    if(!active||panelName!=='projection'||entry?.id!==shot.id||!entry.r?.win||require('./results').code(entry.r.win)!==winner)return;
    book.coverLayout='votes';paintOverlay(true);
   };
  }
  if(shot.kind==='score'&&v.newLook&&officesOf(f).includes(which))api.score(which,'hour');
 }
 api.cover=require('./coverage').coverage(rig,api,{
  safe:()=>{
   if(!v?.newLook||v.road){alert('Use Decision and return to the results map first');return false}
   if(review?.active()){alert('Return to the live count first  •  End');return false}
   if(pen.active()||panelPen?.active()||pen.hasInk()||panelPen?.hasInk()){
    alert('Clear your ink and put down the pen before starting coverage');return false;
   }
   return true;
  },
  held:()=>!active||pointers.size||map.interacting()||pen.active()||panelPen?.active()||studioView.menu.on()||!!overlay.querySelector('input:focus'),
  paused:()=>!f.done&&(replay.active()?!replay.running():play?.selected()===1),
  notify:alert,failed:err=>{console.warn('[Big Board] Automatic coverage stopped',err);alert('Automatic coverage stopped. Manual control is available.')},
  setup:()=>{cuts.dispose();studioView.menu.hide(false);map.clearHover();clearToast();hideControls()},
  clean:()=>{delete book.coverLayout;if(v)v.program=null},
  show:followShot
 });
 function clearLists(redraw=true){
  listMode.open=false;listMode.page=null;listMode.expanded=false;
  if(redraw!==false)render();
 }
 function openLists(page='dem',open=true){
  if(!f.groups.get('usHouse')?.some(r=>!r.party)){alert('No general House races on this ballot');return}
  closePanel();pen.reset();
  if(!v.newLook){
   if(road)road=null;
   if(!v.decision){settings.classic=false;settings.decision=true;save?.(settings);resize()}
  }
  if(type!=='usHouse'||!open){state=null;rid=null}
  if(overview){state=null;rid=null}
  type='usHouse';party=null;overview=false;mapMode='call';countySheet=false;amountsOn=false;historyCount=0;county=null;detail=false;
  Object.assign(listMode,{open,expanded:false,page:pages(f).includes(page)?page:'dem'});
  render();
 }
 function toggleLists(){
  if(listMode.open){
   if(state)clearLists();
   else{listMode.open=false;listMode.expanded=false;render()}
   return;
  }
  openLists(listMode.page||'dem',true);
 }
 function pickList(r){
  if(!r||r.type!=='usHouse')return;
  closePanel();pen.reset();
  if(rid===r.id&&state){rid=null;state=null}
  else{type='usHouse';state=r.state;rid=r.id}
  overview=false;county=null;detail=false;historyCount=0;listMode.expanded=false;
  render();
 }
 function listMenu(){
  listMode.expanded=!listMode.expanded;
  render();
 }
 function nextList(dir=1){
  const cur=v.lists;
  if(!cur?.open)return;
  const opts=cur.options;
  openLists(opts[(opts.indexOf(cur.page)+dir+opts.length)%opts.length],true);
 }
 function listMove(dir){
  if(!v.lists?.open)return;
  const items=v.lists.items;
  if(!items.length)return;
  const i=items.findIndex(r=>r.id===rid);
  const next=items[i<0?(dir<0?items.length-1:0):(i+dir+items.length)%items.length];
  if(next.id!==rid)pickList(next);
 }
 function toggleNet(){
  book.net??={};
  book.net[type]=v.showControl?'net':v.showGain?'counts':v.showCounts?'status':v.control?'control':'net';
  render();
 }
 function cycleStyle(){
  clearLists(false);
  if(settings.decision&&!settings.classic){settings.decision=false;settings.classic=false}
  else if(!settings.classic){settings.classic=true;settings.decision=false}
  else{settings.classic=false;settings.decision=true}
  save?.(settings);resize();
 }
 function toggleAmounts(){
  if(!v.newLook||!v.races.length)return;
  if(!amountsOn&&v.state&&!v.districtView&&!v.locals.size){alert('No local counts are available for this contest');return}
  clearLists(false);
  if(v.nationMap)countySheet=false;
  amountsOn=!amountsOn;historyCount=0;mapMode='call';
  if(amountsOn&&v.state)studioView.select(v.selection?'selection':v.county&&canInspect(v)?'releases':'count');
  render();
 }
 function toggleTowns(search=false){
  if(!v.race?.hasTowns||v.sheet){alert('No town layer for this view');return}
  const parent=v.towns&&county?v.locals.get(county)?.parent:null;
  const entering=!v.towns,layer=v.frame.settings.municipal(v.race);
  if(entering&&county&&layer?.metro&&!layer.groups.has(v.shown?.fips)){
   alert('City results are available for Macomb, Oakland and Wayne counties');
  }
  closePanel();clearLists(false);pen.reset();historyCount=0;amountsOn=false;
  if(layer?.countyFirst)book.subdivisions=entering;else book.towns=entering;
  overview=false;county=parent;detail=!!v.hasDistrict;
  if(entering)studioView.select('place');
  render();
  if(search===true)panel('find','county');
 }
 function toggleFrame(){
  if(!v?.frameSeat)return;
  closePanel();book.statewideFrame=!v.statewideFrame;
  render();
 }
 // Percent in on a focused seat belongs to the local reporting units.
 // Keep national and all-district maps at their own scale. An explicit
 // county choice (or X) takes ownership of the zoom level from the layer.
 function showLocalCount(r){
  if(mapMode!=='in'||!r?.hasCounties||r.type!=='usHouse'||county||detail||overview||listMode.open)return;
  book.autoPortions=r.id;detail=true;
 }
 function changeMode(mode){
  clearLists(false);amountsOn=false;
  mapMode=mapMode===mode?'call':mode;
  if(mapMode==='in')showLocalCount(v.race);
  else if(book.autoPortions){
   if(book.autoPortions===v.race?.id&&!county&&!v.selection)detail=false;
   delete book.autoPortions;
  }
  render();
 }
 function toggleDetail(){
  delete book.autoPortions;
  if(v?.planAreas&&!v.race?.hasCounties){
   closePanel();book.hideCountyLines=!book.hideCountyLines;render();return;
  }
  if(!v?.hasDistrict||!v.race?.hasCounties)return;
  closePanel();clearLists(false);pen.reset();overview=false;detail=!detail;county=null;render();
 }
 function setSetting(k,x){
  if(['classic','decision','style'].includes(k))clearLists(false);
  settings[k]=x;
  if(k==='style'){settings.classic=x==='classic';settings.decision=x==='decision';delete settings.style}
  if(k==='classic')settings.decision=false;
  if(k==='decision'&&x)settings.classic=false;
  if(k==='cities'&&x)settings.labels=false;
  if(k==='floor'&&x){settings.framed=true;settings.single=false;settings.plain=false}
  if(k==='framed')settings.floor=false;
  if(k==='framed'&&x){settings.single=false;settings.plain=false}
  if(k==='plain'&&x)settings.floor=settings.framed=false;
  save?.(settings);
  stage.classList.toggle('still',!settings.motion);
  if(['single','classic','decision','plain','style','framed','floor'].includes(k)){resize();return}
  render();if(panelName)paintOverlay(true);
 }
 function changeArea(action='start',item,tag){
  if(!areaGroup.compatible(v)){alert('Select a contest with local returns first');return}
  let g=book.areaGroup,initial=action==='start'||!g;
  const source=v.selection?.source||[...v.locals.values()].filter(q=>!q.unmapped&&q.cs?.length);
  if(!source.length){alert('No mapped returns in this contest');return}
  if((action==='toggle'||action==='open'||action==='start'&&item)&&!source.some(r=>r.id===item)){
   alert('No separate return for this area');return;
  }
  if(initial){
   const seed=action==='start'&&item?[...new Set([v.county,item])]:undefined;
   g=areaGroup.start(v,seed);book.areaGroup=g;
   if(v.towns?.countyFirst)book.subdivisions=true;
   delete book.referenceShot;
   overview=false;county=null;
   if(pen.active())pen.toggle();
  }
  if(action==='end'||action==='open'){
   county=action==='open'?item:g.origin&&v.locals.has(g.origin)?g.origin:null;
   delete book.areaGroup;
  }else if(action==='toggle')areaGroup.edit(g,g.keys.has(item)?[...g.keys].filter(k=>k!==item):[...g.keys,item]);
  else if(action==='set')areaGroup.edit(g,source.filter(q=>item.includes(q.id)).map(r=>r.id),tag);
  else if(action==='all')areaGroup.edit(g,source.map(r=>r.id));
  else if(action==='invert')areaGroup.edit(g,source.filter(r=>!g.keys.has(r.id)).map(r=>r.id));
  else if(action==='clear')areaGroup.edit(g,[]);
  else if(action==='undo'||action==='redo')areaGroup.revert(g,action==='redo');
  const keep=panelName==='areaGroup'&&['undo','redo','clear'].includes(action);
  if(!keep)closePanel();
  if(initial&&dual)studioView.select('selection');
  render();
  if(book.areaGroup&&!v.selection)delete book.areaGroup;
  if(!v.selection&&action!=='open'&&action!=='end')alert('No matching set of local candidates');
  if(keep&&v.selection)paintOverlay(true);
  else if(keep)closePanel();
 }
 function mapSelect(kind,key,seat,shift){
  if(kind==='county'&&(v.selection||shift&&areaGroup.compatible(v))){changeArea(v.selection?'toggle':'start',key);return}
  if(kind==='air-city'){delete book.referenceShot;render();return}
  if(kind==='nation'){choose(seat,key);return}
  if(seat){
   if(v.lists?.open){pickList(seat);return}
   if(v.lists?.ids?.has(seat.id)){choose(seat);return}
   if(v.newLook&&seat.type==='usHouse'&&!v.state&&v.groups.get(seat.state)?.length>1)selectState(seat.state);
   else choose(seat);
   return
  }
  if(road){
   v.road.paint(key,kind==='clear'?'clear':null);return;
  }
  if(kind==='state')selectState(key);
  if(kind==='county')selectCounty(key);
  if(kind==='territory'){
   const seats=v.coverage.get(key);
   if(seats?.length===1)choose(seats[0]);
   else if(seats?.length)panel('area-seats',key);
   else alert('No contest for this county in the current view');
  }
  if(kind==='district'){
   if(v.newLook&&!v.overview&&String(v.picked)===String(key)&&map.follow())return;
   const chosen=v.stateRaces.find(r=>String(r.district)===key);
   if(chosen)choose(chosen)
  }
 }
 function showRunoff(index='last',manual=true,focus=null){
  if(!f?.settings.reference)return;
  const current=v?.race,stay=current&&['LA-05','LA-06'].includes(current.ref)&&(!focus||current.ref===focus);
  const target=focus&&['LA-05','LA-06'].includes(focus)?focus:stay?current.ref:'LA-06';
  const parish=stay?county:null;
  if(!f.settings.midterms)showYear(2026);
  closePanel();clearContext();road=null;pen.reset();studioView.reset();
  type='usHouse';state='LA';rid='2026:'+target;detail=true;county=parish;
  mapMode='call';countySheet=false;historyCount=0;
  replay.runoff(index,manual);
 }
 function replayFrame(frame,swap){
  if(!active||!frame)return;
  queued=null;
  if(swap){
   if(usesComparison(mapMode)){mapMode='call';delete book.compare26}
   foot.replaceChildren();
   if(!frame.groups.has(type)){
    clearContext();type=frame.types[0];party=null;state=null;
   }
   if(mapMode==='in'||mapMode==='lead')mapMode='call';
   delete book.replayTotals;delete book.release;delete book.releasePage;
   if(county&&v?.towns&&!frame.races.find(r=>r.id===rid)?.hasTowns)county=v.locals.get(county)?.parent||null;
   if(county&&!v?.towns&&frame.races.find(r=>r.id===rid)?.hasTowns){if(state==='MI'||frame.year===2024)book.subdivisions=false;else book.towns=false}
   pen.reset();studioView.reset(true);
   delete book.more26;delete book.net;
  }
  if(frame.settings.asReported!==f.settings.asReported)delete book.referenceShot;
  f=frame;render(!swap);
 }
 function showYear(y,officeType){
  const frame=cfg.archives?.(+y);if(!frame)return;
  delete book.referenceShot;replay.stop();
  closePanel();const oldCounty=county,prior=v.race;
  const sameRef=f.year===frame.year&&frame.settings.reference;
  const seatId=sameRef&&!v.overview?prior?.id:null,oldDetail=detail,oldOverview=overview;
  f=frame;clearContext();county=oldCounty;road=null;mapMode='call';countySheet=false;
  const catalogue=f.settings.campaignArchive;
  type=(catalogue||sameRef)&&f.groups.has(officeType||type)?(officeType||type):f.types[0];party=null;
  if(state&&!f.groups.get(type)?.some(r=>r.state===state)){
   if(catalogue){state=null;county=null}
   else type=f.types.find(t=>f.groups.get(t).some(r=>r.state===state))||type;
  }
  if(sameRef&&state){
   rid=seatId;detail=oldDetail;overview=oldOverview;
  }
  if(catalogue&&state){
   const options=f.groups.get(type).filter(q=>q.state===state);
   const before=v.frame.settings.planFor?.(state),after=f.settings.planFor?.(state);
   if(type==='usHouse'){
    const seat=before&&before===after&&prior?.type===type&&!v.overview?options.find(q=>q.district===prior.district):null;
    rid=seat?.id;overview=!seat&&options.length>1;county=null;
   }else if(options.length>1)rid=options.find(q=>!!q.extra===!!prior?.extra)?.id;
  }
  studioView.reset();pen.reset();render();
 }
 function clearContext(){
  delete book.autoPortions;delete book.areaGroup;clearLists(false);
  amountsOn=false;county=null;rid=null;historyCount=0;popular=false;currentDistrict=null;detail=false;overview=false;
 }
 function toggleCounties(force=false){
  closePanel();
  if(road)toggleRoad();
  if(!v.races.some(r=>r.hasCounties)){
   alert('No county returns for this office');return;
  }
  const next=force===true||!!state||!countySheet;
  clearContext();pen.reset();state=null;countySheet=next;mapMode='call';render();
 }
 function national(){
  closePanel();pen.reset();clearContext();state=null;road=null;render();
 }
 // Gallery tiles explicitly choose a layer even if a scenario was opened
 // while inspecting an entirely different office.
 function showNational(officeCode,byCounty=false){
  if(!f.groups.has(officeCode))return;
  closePanel();pen.reset();clearContext();
  state=null;road=null;type=officeCode;countySheet=byCounty;mapMode='call';render();
 }
 function unpick(){county=null;closePanel();render()}
 function resetView(){
  pen.reset();map.fit();
  if(road)v.road.reset();
 }
 function back(){
  if(panelPen?.active()){panelPen.toggle();return}
  if(panelName==='moreBoards'){panel('gallery');return}
  if(panelName){if(!overlay.querySelector('.suite26,.sheet-body')?.goBack?.())closePanel();return}
  if(pen.active()){pen.toggle();return}
  if(v.selection){changeArea('end');return}
  if(road){toggleRoad();return}
  if(listMode.expanded){listMenu();return}
  if(listMode.open&&state){pickList(v.race);return}
  if(listMode.open){toggleLists();return}
  if(listMode.page){clearLists();return}
  if(county){county=null;render();return}
  if(historyCount){historyCount=0;render();return}
  if(usesComparison(mapMode)){mapMode='call';render();return}
  if(v.towns?.countyFirst){toggleTowns();return}
  if(amountsOn){toggleAmounts();return}
  if(detail){toggleDetail();return}
  if(v.newLook&&v.hasDistrict&&!v.overview){showDistricts();return}
  if(state){national();return}
  if(countySheet){toggleCounties();return}
  if(replay.active()){replay.finish();return}
  if(review?.active()){review.finish();return}
  onExit();
 }
 function showDistricts(){
  if(!v.hasDistrict||!state)return;
  clearLists(false);
  delete book.autoPortions;pen.reset();closePanel();overview=true;county=null;detail=false;historyCount=0;render();
 }
 function selectState(s){
  const list=v.groups.get(s);
  if(!list?.length){alert('No '+office(type).toLowerCase()+' race in '+names[s]);return}
  if(listMode.open&&list.length===1){pickList(list[0]);return}
  const previous=state;
  closePanel();clearContext();state=s;rid=list[0].id;
  if(previous!==s)pen.reset();
  overview=type==='usHouse'&&list.length>1;
  if(list.length>1&&type!=='usHouse')panelName='state-races';
  render();if(panelName)panel(panelName,option);
 }
 function selectCounty(k){
  if(!v.locals.has(k)){alert('No separate return for this area');return}
  delete book.autoPortions;delete book.areaGroup;closePanel();county=county===k?null:k;if(county&&v.hasDistrict)detail=true;
  if(amountsOn&&canInspect(v)&&studioView.readMode()!=='math')studioView.select(county?'releases':'count');
  render();
 }
 function locateCity(c){
  const r=locator.contest(v,c);
  if(!r){alert('This race is unavailable in the current view');return}
  const placed=v.type==='usHouse'&&!f.settings.reference;
  const local=!r.hasCounties||placed&&!r.houseLocal?null:map.identifyCity(c,r);
  if(v.type==='usHouse')detail=!!local||!placed;
  choose(r,local);
  if(!v.state||v.state!==c.s||v.race?.id!==r.id||v.waiting||v.sheet)return;
  if(!local&&v.districtView&&!v.districtView.geographic)return;
  const point=placed&&locator.planNumber(v,c);
  if(!local&&point?.whole&&!point.atLarge){
   map.fit();
   alert('Entire '+locator.areaKind(c)+'  •  '+locator.areaFor(v,c)+'  •  '+c.s+'–'+String(r.district).padStart(2,'0'),3700);
   return;
  }
  map.focusCity(c);
  if(!local)alert(placed?'Campaign map  •  '+c.n+'  •  '+(point?.atLarge?c.s+' at large':c.s+'–'+String(r.district).padStart(2,'0')+' at this point'):
   'Showing '+(v.type==='usHouse'?'district':'state')+' results  •  No separate return here',3400);
 }
 function choose(r,k){
  if(!r)return;
  if(listMode.open&&r.type==='usHouse'&&!k&&!panelName){pickList(r);return}
  delete book.areaGroup;clearLists(false);closePanel();road=null;
  if(type!==r.type||r.state!==state){clearContext();pen.reset()}
  type=r.type;state=r.state;rid=r.id;party=r.party||null;county=k??null;overview=false;
  if(k&&r.hasTowns){
   const layer=f.settings.municipal(r);
   if(layer.countyFirst)book.subdivisions=layer.parents.has(k);else book.towns=layer.parents.has(k);
  }
  if(k&&r.type==='usHouse'){delete book.autoPortions;detail=true}
  if(v.type!==type){mapMode='call';countySheet=false}
  if(book.autoPortions&&r.id!==book.autoPortions){detail=false;delete book.autoPortions}
  showLocalCount(r);
  render();
 }
 function selectType(t){
  if(!f.groups.has(t))return;
  const remember=state,old=county;
  closePanel();pen.reset();clearContext();type=t;road=null;mapMode='call';countySheet=false;
  const list=f.groups.get(type);
  const options=list.filter(r=>r.state===remember);
  const matching=old?options.filter(r=>r.hasCounties&&(
   r.hasTowns&&v.towns?f.settings.municipal(r).parents.has(old):f.counties(r).some(c=>c.id===old))):[];
  // An office shortcut should take a split county back to the same seat.
  // On its first visit, start with the largest share of the county.
  const split=matching.length>1&&matching.every(r=>r.houseLocal&&!r.party);
  let backTo;
  if(split){
   const last=book.houseVisit;
   if(last?.year===f.year&&last.state===remember&&last.county===old)backTo=matching.find(r=>r.id===last.race);
   if(!backTo){
    const fraction=new Map(matching.map(r=>[r.id,f.counties(r).find(c=>c.id===old)?.fraction||0]));
    matching.sort((a,b)=>fraction.get(b.id)-fraction.get(a.id)||a.district-b.district);
   }
  }
  const first=backTo||matching.find(r=>r.party===party)||matching[0]||options.find(r=>r.party===party)||options[0];
  state=first?remember:null;
  if(first){
   rid=first.id;party=first.party||null;
   if(matching.includes(first))county=old;
   if(county&&type==='usHouse')detail=true;
  }
  else{
   const ballot=list.filter(r=>(r.party||null)===(party||null));
   const choices=ballot.length?ballot:list;
   if(choices.every(r=>r.state===choices[0].state)){state=choices[0].state;rid=choices[0].id}
  }
  overview=!!(state&&t==='usHouse'&&options.length>1&&!county);
  render();
  if(split&&!backTo&&v.county&&districtLinks(v))alert(shortCounty(v.shown.name)+' spans '+matching.length+' districts  •  Shift+H to compare',3800);
  if(state&&v.stateRaces.length>1&&type!=='usHouse')panel('state-races');
 }
 function setParty(p){
  closePanel();party=p;rid=null;county=null;historyCount=0;
  const choices=f.groups.get(type).filter(r=>(r.party||null)===party);
  if(!choices.some(r=>r.state===state))state=null;
  if(choices.length===1&&choices[0].extra){state=choices[0].state;rid=choices[0].id;overview=false}
  render();
 }
 function increment(k){
  if(v.lists?.open){listMove(k);return}
  const all=f.settings.runoff&&v.race?.december?v.stateRaces.filter(q=>q.december):v.stateRaces.length>1?v.stateRaces:v.races;
  if(all.length){const idx=all.findIndex(r=>r.id===v.race?.id);choose(all[(idx+k+all.length)%all.length])}
 }
 function toggleHistory(dir=1){
  if(v.lists?.open){nextList(dir);return}
  amountsOn=false;
  if(!v.hist.length){alert('No earlier results for this place');return}
  const max=Math.min(v.hist.length,v.historyLimit);
  historyCount=dir<0?Math.max(0,historyCount-1):historyCount>=max?0:historyCount+1;
  render();
 }
 function toggleRoad(wide=false){
  closePanel();pen.reset();
  if(wide===true&&v.road){v.road.toggleWide();return}
  if(!road){
   if(!hasPres()){alert('Road to 270 needs a presidential general election');return}
   backPrior={type,state,rid,county,party,historyCount,popular,mapMode};
   clearContext();type='president';party=null;state=null;mapMode='call';
   road=roadTo({render,exit:()=>toggleRoad(),face:api.face,book,alert},wide===true);
   if(wide===true)alert('Select states to assign votes  •  W shows totals  •  R returns',3800);
  }else{
   road=null;if(backPrior)({type,state,rid,county,party,historyCount,popular,mapMode}=backPrior);
  }
  render();
 }
 function buildView(){
  if(!f.types.includes(type)){type=f.types[0];clearContext();state=null}
  if(type==='usHouse')f.settings.openPlans?.();
  const all=f.groups.get(type)||[];
  const parties=[...new Set(all.map(r=>r.party).filter(Boolean))].sort();
  // A special primary can share an office with general elections.
  // Keep the general ballot selectable alongside both party ballots.
  if(parties.length&&all.some(r=>!r.party))parties.unshift(null);
  if(parties.length&&!parties.includes(party)){
   party=parties.includes(cfg.playerParty)?cfg.playerParty:parties[0];
  }
  if(!parties.length)party=null;
  const races=parties.length?all.filter(r=>(r.party||null)===party):all;
  const groups=new Map();
  for(const r of races){
   if(!groups.has(r.state))groups.set(r.state,[]);
   groups.get(r.state).push(r);
  }
  if(state&&!groups.has(state)){state=null;clearContext()}
  const stateRaces=state?(groups.get(state)||[]).slice().sort((a,b)=>Number(a.district)-Number(b.district)):[];
  const race=stateRaces.find(r=>r.id===rid)||stateRaces[0];
  const layers=race?.hasTowns&&!overview&&(type!=='usHouse'||detail||county)&&!listMode.open?f.settings.municipal?.(race):null;
  const towns=layers&&(county?layers.parents.has(county):layers.countyFirst?book.subdivisions===true:book.towns!==false)?layers:null;
  const locals=new Map((towns?towns.rows:race?f.counties(race):[]).map(x=>[x.id,x]));
  if(county&&!locals.has(county))county=null;
  const decision=settings.decision&&!settings.classic;
  const newLook=!!(decision&&!road);
  if(book.compare26?.scope!==f.year+'-'+type||party)delete book.compare26;
  if(party&&usesComparison(mapMode))mapMode='call';
  const pin=book.compare26?.key;
  let hist=elections(f,race,county,newLook,pin);
  const nationalR=type==='president'&&!party?president(races):null;
  const dist=state&&type==='usHouse'&&(stateRaces.length>1||race?.houseLocal&&f.districts?.seatCount?.(state)>1);
  if(dist&&currentDistrict?.stateId!==state)currentDistrict=f.districts?.(state)||null;
  if(!dist)currentDistrict=null;
  const building=dist&&f.districts?.waiting?.(state);
  const grid=dist&&!currentDistrict&&!building&&!f.settings.reference&&!road&&
   (overview||!race?.hasCounties)&&!stateRaces.some(s=>s.territory?.length)&&stateRaces.length>1
   ? require('./seat-grid').seats(state,stateRaces) : null;
  const actual=currentDistrict||grid;
  const hasDistrict=!!actual?.districts?.length;
  if(!dist||!race?.hasCounties)detail=false;
  else if(county&&hasDistrict)detail=true;
  const context=hasDistrict&&(newLook||race?.houseLocal)?districtContext(actual):actual;
  const districtView=hasDistrict&&!detail?context:null;
  const districtMask=detail&&context?(towns?.districts||(context.geographic?context.districts:context.national))?.find(d=>d.number===Number(race?.district)):null;
  const districtLayers=districtMask&&context?.geographic?(towns?.districts||context.districts):null;
  const allDistricts=!!(newLook&&districtView&&overview&&!county);
  if(allDistricts)hist=[];
  const picked=allDistricts?null:districtView?String(race?.district):county;
  const coverage=new Map();
  if(state&&!districtView&&!locals.size){
   for(const district of stateRaces){
    for(const name of district.territory||[]){
     const key=countyKey(state,name);
     if(!coverage.has(key))coverage.set(key,[]);
     coverage.get(key).push(district);
    }
   }
  }
  const houseMap=type==='usHouse'&&!state&&f.districts?.read?f.districts:null;
  const waiting=building&&!districtView;
  const balance=chamber(type,races,party?null:f.hold);
  const shown=state?(county?locals.get(county):race):nationalR;
  const whatif=road?.model(f)||null;
  const fullMap=allDistricts||newLook&&!state&&!nationalR&&!party&&['usHouse','usSenate','governor'].includes(type);
  const left=whatif?.wide?0:whatif?Math.round(W*.248):fullMap?0:newLook?Math.round(clip(W*.469,578,780)):Math.round(clip(W*.4312,540,720));
  const headHeight=whatif?120:newLook?123:113;
  const historyLimit=Math.max(1,Math.floor((W-left-120)/143));
  const selected=book.areaGroup?areaGroup.outline({newLook,state,race,locals,overview:allDistricts,road:whatif,sheet:listMode.open,districtView,frame:f,county,towns,party,primary:!!party,pin},book.areaGroup):null;
  if(!selected)delete book.areaGroup;else hist=selected.prior;
  historyCount=Math.max(0,Math.min(historyCount,hist.length,historyLimit));
  // The studio drawers run over the map without disturbing its camera.
  // Allow an alternate fitted view for a small monitor.
  const columnWidth=Math.min(settings.fitHistory?154:Math.round(clip(W*.149,180,218)),Math.floor((W-left-120)/Math.max(1,historyCount)));
  const historyWidth=historyCount*columnWidth;
  const mapInset=settings.fitHistory?0:historyWidth;
  const previous=new Map();
  let nationMap=null;
  if(countySheet&&!state&&!whatif&&races.some(r=>r.hasCounties)){
   nationMap=new Map();
   for(const [s,contests] of groups){
    const seat=contests[0];
    if(type==='usHouse'&&(contests.length>1&&f.settings.midterms||seat.houseLocal&&f.districts.seatCount(s)>1)){
     const seats=new Map(contests.map(r=>[r.district,r]));
     const plan=seat.houseLocal?f.districts.read(s):f.districts(s);
     const slices=((seat.houseLocal?plan?.national:plan?.districts)||[]).flatMap(shape=>{
      const race=seats.get(shape.number);
      if(!race?.hasCounties)return [];
      const data=new Map(f.counties(race).filter(row=>!row.unmapped).map(row=>[row.id,row]));
      return [{shape,data,seat:race,sections:plan.sections?.[shape.number]}];
     });
     if(slices.length)nationMap.set(s,{slices});
     continue;
    }
    if(!seat.hasCounties||contests.length!==1)continue;
    if(f.settings.reference&&!f.settings.regions?.AK&&s==='AK')continue;
    const data=new Map(f.counties(seat).filter(row=>!row.unmapped).map(row=>[row.id,row]));
    if(data.size)nationMap.set(s,{seat,data});
   }
  }
  const view={watch:watching(book,f,party),pin,frame:f,leans:settings.leans,replayTotals:!!book.replayTotals,groups,towns,nationMap,state,decision,newLook,overview:allDistricts,fullMap,headHeight,hasDistrict,districtMask,districtLayers,detail,dual,race,races,stateRaces,county,locals,coverage,returns:districtView?new Map(stateRaces.map(r=>[String(r.district),r])):locals,picked,parties,party,primary:!!party,shown,hist,
   chamber:balance,houseMap,waiting,national:nationalR,popular,previous,type,historyCount,districtView,mapMode,road:whatif,hasPres:hasPres(),left,W,H,
   historyLimit,columnWidth,historyWidth,mapInset,classic:!!settings.classic,width:W-left-historyWidth+mapInset,height:H-headHeight,cities:settings.cities,tips:settings.tips,labels:settings.labels,motion:settings.motion};
  if(usesComparison(mapMode)&&!party&&!whatif){
   matchLayer(view,pin);
   if(!pin&&view.layer?.key)book.compare26={key:view.layer.key,scope:f.year+'-'+type};
  }
  if(newLook&&!party&&['usSenate','usHouse','governor'].includes(type)){
   view.ledger=houseNumbers(races,f.hold);
   if(type==='usHouse'){
    view.lists=makeLists(view,listMode);
    view.sheet=view.lists.open;
    view.half=Math.round(clip(W*.469,578,780));
    if(view.sheet){
     view.width=view.half;
     view.hist=[];view.mapInset=0;
     view.railHidden=true;
    }
   }
   const on=book.net?.[type];
   view.control=projection(f,type,view.ledger);
   const broad=!state||view.sheet||amountsOn;
   view.showControl=!!(view.control&&(on==='control'||!on&&broad&&!view.sheet));
   view.showGain=!view.showControl&&(on?on==='net':!!view.ledger.flipped.length&&broad);
   view.showCounts=!view.showGain&&!view.showControl&&(on?on==='counts':!state&&!view.sheet&&
    (type==='usSenate'&&view.ledger.total===100||view.ledger.uncalled<races.length));
  }
  view.selection=selected;
  view.reading=selected?null:reading(view,book.referenceShot);
  if(view.reading?.list&&view.lists?.page===view.reading.list){
   const {onWall}=require('./camera26');
   const seen={tiles:{D:[view.reading.seat],R:[]}};
   view.lists.items=view.lists.items.map(r=>r.ref===view.reading.seat?onWall(r,seen):r);
  }
  if(view.reading?.city){
   // The feed covers Wayne County. The city ticket is a separate observation
   // and never enters the county array, estimates or precinct comparisons.
   if(!historyCount&&!amountsOn&&mapMode==='call'){
    view.airCity=require('./michigan').michigan().shapes.find(s=>s.k===view.reading.city);
   }else view.reading=null;
  }
  if(view.reading?.pres)view.hist=require('./camera26').paperHistory(view.hist,view.reading);
  // The county hits, labels, bubbles and seat outlines use the very
  // same coordinate system. Hold on to the county layer during a redraw.
  if(race?.houseLocal&&dist&&!districtView&&(!districtLayers||!context?.sections?.[race.district])){
   view.noPortionMap=!!waiting||!locals.size;
   view.countyFootprint=!view.noPortionMap;
   if(view.countyFootprint){view.districtMask=null;view.districtLayers=null;}
  }
  if(race?.houseLocal&&context?.geographic&&context.sections?.[race.district]){
   view.sections=context.sections[race.district];
   if(districtView&&!allDistricts&&!view.sheet)view.planAreas=view.sections;
  }
  if((newLook||race?.houseLocal&&!overview)&&type==='usHouse'&&!f.settings.reference&&districtView&&!districtView.grid&&!allDistricts&&!view.sheet){
   view.planSeat=districtView.districts.find(d=>d.number===Number(race?.district)&&d.d);
  }
  if(view.planSeat&&!race.hasCounties&&districtView?.fromPlan&&districtView.countyLines){
   const areas=f.districts?.areasOf?.(state,race.district);
   if(areas?.length>1){
    const countyShapes=areas.map(row=>districtView.countyLines[row.unit]).filter(shape=>shape?.d);
    if(countyShapes.length===areas.length){
     view.planAreas=countyShapes;
     view.hideCountyLines=!!book.hideCountyLines;
    }
   }
  }
  view.program=api.cover?.mode()==='auto'?api.cover.shot():null;
  view.frameSeat=!!((newLook||race?.houseLocal)&&(view.planSeat||view.districtLayers));
  view.statewideFrame=!!(view.frameSeat&&!view.program&&(book.statewideFrame??(view.reading?.key==='hamilton')));
  if(view.reading&&view.ledger&&!book.net?.[type]){
   view.showControl=false;
   view.showGain=Number.isFinite(view.reading.airNet)||!!(view.reading.expected||view.reading.gain)&&!!view.ledger.flipped.length;
   view.showCounts=false;
  }
  if(amountsOn&&newLook){
   view.volume=amounts(view);
   if(view.volume?.selected){
    view.volume.observed=view.reading?.expected?view.reading:null;
    view.volume.columnOnly=view.volume.observed?view.volume.observed.share==null:!view.program&&!!book.columnOnly;
   }
   if(!view.volume)amountsOn=false;
   if(view.volume?.selected){
    const span=Math.min(304,Math.round(W*.2));
    view.volumeWidth=span;
    if(settings.fitHistory)view.width-=span;else view.mapInset=span;
   }
  }
  return view;
 }
 function paintRail(){if(v)rail.replaceChildren(railView(v,api));fitAll(rail)}
 function paintTransport(){
  if(!v||!active)return;
  const ui=foot.firstElementChild;
  if(review?.active()&&ui?.syncReview)ui.syncReview();
  else if(replay.active()&&ui?.syncReplay&&ui.fine===replay.detailed())ui.syncReplay();
  else foot.replaceChildren(transport(v,api));
  if(replay.active()){
   mini.hidden=false;
   mini.textContent=(replay.model?'SIM   ':'')+(replay.running()?'Ⅱ  ':'▶  ')+f.settings.date.replace('  •  ','   ');
   mini.title=(replay.model?'Modelled count':v.race?.department?'PA Dept. of State':'civicAPI')+' • '+f.settings.date+' • Replay controls';
  }else mini.hidden=true;
  if(review?.active())stampReview();
  adjustFoot();
 }
 function stampReview(){
  const live=review?.live();
  if(!live||!review.active())return;
  earlier.textContent='Earlier   '+clock(f.t,f.base)+'     ›     Live   '+clock(live.t,live.base);
  for(const node of overlay.querySelectorAll('.review-label26'))node.textContent='Live   '+clock(live.t,live.base);
 }
 function adjustFoot(){
  const use=!!(showControls||settings.lock);
  foot.classList.toggle('show',use&&!panelName&&!pen.active());
  earlier.hidden=!review?.active()||use&&!panelName||panelName&&rig.classList.contains('program26')||pen.active()||!!panelPen?.active();
  earlier.classList.toggle('in-panel26',!!panelName);
  if(replay.active())mini.hidden=use||pen.active()||!!panelName||rig.classList.contains('program26');
 }
 function reveal(ms=3000){
  clearTimeout(autoTimer);showControls=true;adjustFoot();
  autoTimer=setTimeout(()=>{showControls=false;adjustFoot()},ms);
 }
 function paintKnobs(){
  knobs.replaceChildren();
  stage.classList.toggle('has-knobs',!!v.hist.length&&!v.road&&!v.volume);
  if(!v.hist.length||v.road||v.volume)return;
  const off=v.left+v.historyWidth;
  if(historyCount){
   const prev=button('history-arrow fold','Close last comparison • [',()=>toggleHistory(-1),icon('collapse',20,2.6));
   prev.style.left=(off-40)+'px';knobs.append(prev);
  }
  if(historyCount<Math.min(v.hist.length,v.historyLimit)&&W-off>118){
   const next=button('history-arrow','Compare '+(v.hist[historyCount].firstRound?'Nov 3':v.hist[historyCount].year)+' • ]',()=>toggleHistory(),icon('expand',20,2.6));
   next.style.left=(off+6)+'px';knobs.append(next);
  }
 }
 function render(tick=false){
  if(!active)return;
  try{
   const focus=tick&&!panelName?root.activeElement:null;
   const before=v;
   v=buildView();
   if(v.race?.houseLocal&&v.county&&!v.party)book.houseVisit={year:f.year,state:v.state,race:v.race.id,county:v.county};
   if(!v.races.length){onExit();return}
   stage.style.setProperty('--left',v.left+'px');
   stage.style.setProperty('--column',v.columnWidth+'px');
   stage.style.setProperty('--head',v.headHeight+'px');
   stage.classList.toggle('d26',v.newLook);stage.classList.toggle('map-full26',v.fullMap);
   stage.classList.toggle('classic',v.classic&&!v.road);
   stage.classList.toggle('road-view',!!v.road);
   stage.classList.toggle('wide-map',!!v.road?.wide);
   if(!v.road?.wide)rail.classList.remove('tapped');
   stage.classList.toggle('still',!v.motion);
   const previous=[...left.querySelectorAll('.candidate-row')].map(x=>x.dataset.line);
   const scrolled=left.querySelector('.ticket')?.scrollTop||0;
   headline.replaceChildren((v.newLook?header26:header)(v,api));
   left.replaceChildren(v.selection?areaGroup.card(v,api):(v.newLook&&(v.state||v.national||v.fullMap)?result26:resultPanel)(v,api));
   drawerBox.replaceChildren((v.newLook?history26:drawer)(v,api));
   const savedGrid=targetBox.querySelector('.target-grid26');
   const gridOffset=savedGrid?.scrollTop||0;
   stage.style.setProperty('--half26',(v.half||0)+'px');
   stage.classList.toggle('show-list26',!!v.sheet);
   stage.classList.toggle('card-list26',!!(v.sheet&&v.state));
   targetBox.replaceChildren();
   if(v.lists?.page||v.lists?.expanded){
    targetBox.append(lists26(v,api));fitAll(targetBox);
    const freshGrid=targetBox.querySelector('.target-grid26');
    if(freshGrid){
     if(savedGrid&&savedGrid.dataset.filter===v.lists.page)freshGrid.scrollTop=gridOffset;
     const hit=freshGrid.querySelector('.highlighted26');
     if(!tick&&hit&&hit.offsetTop+hit.offsetHeight>freshGrid.clientHeight+freshGrid.scrollTop)freshGrid.scrollTop=hit.offsetTop;
     else if(!tick&&hit&&hit.offsetTop<freshGrid.scrollTop)freshGrid.scrollTop=hit.offsetTop;
    }
   }
   metrics.replaceChildren();
   if(v.volume){
    stage.style.setProperty('--volume-width',(v.volumeWidth||0)+'px');
    metrics.append(voteLayer(v,api));fitAll(metrics);
   }
   if(!panelName||!tick||!['scoreboard','senate','gallery','projection'].includes(panelName))studioView.update(v,api,tick,panelName);
   if(v.historyCount){
    const row=left.querySelector('.candidate-row');
    const ticket=left.querySelector('.ticket');
    const height=row?parseFloat(getComputedStyle(row).height):186;
    drawerBox.style.setProperty('--result-line',height+'px');
    drawerBox.style.setProperty('--result-offset',(ticket?.offsetTop||92)+'px');
    drawerBox.classList.toggle('short-rows',height<170);
   }
   if(scrolled&&before?.race?.id===v.race?.id&&before?.county===v.county){const t=left.querySelector('.ticket');if(t)t.scrollTop=scrolled}
   paintRail();paintTransport();paintKnobs();
   if(!v.sheet||!v.state)map.update(v);fitAll(headline);fitAll(left);fitAll(drawerBox);
   if(tick&&before?.frame?.t<f.max&&f.t>=f.max)reveal(5400);
   if(before?.road?.wide&&!v.road?.wide)clearToast();
   if(before&&graphics.motionAllowed(v)){
    graphics.measure(v,before,left,tick);
    if(!tick&&document.visibilityState!=='hidden'&&(before.historyCount||0)<v.historyCount){
     const item=drawerBox.querySelector('.history-col:last-child');
     const revealCol=item?.animate([{transform:'translateX(-100%)'},{transform:'none'}],{duration:198,easing:'ease-out'});
     // A hidden NW.js window can suspend the compositor without reporting
     // the page hidden. Never strand a drawer at its first keyframe.
     if(revealCol)setTimeout(()=>revealCol.cancel(),275);
    }
    if(tick&&!f.settings?.reference&&previous.length&&before.race?.id===v.race?.id&&before.county===v.county){
     for(const [index,row] of [...left.querySelectorAll('.candidate-row')].entries()){
      const from=previous.indexOf(row.dataset.line);
      // Keep names, faces and numbers locked together when a lead changes.
      // A brief gold inset calls attention to the new top number.
      if(from>0&&index===0)row.querySelector('.value')?.animate(
       [{boxShadow:'inset 0 -8px #ffe454'},{boxShadow:'inset 0 -8px #ffe454',offset:.3},{boxShadow:'inset 0 0 #ffe45400'}],
       {duration:650,easing:'ease-out'});
     }
    }
   }
   if(panelName&&tick&&['scoreboard','senate','gallery','moreBoards','stats','areaGroup','watch','calls','clock','area-seats','state-races','find','history','compare','ranked','place','crossings','releases','math','leadership','methods','tracker','keyPoll','projection'].includes(panelName))paintOverlay(true);
   api.cover.painted();
   cuts.update(v,settings.cutaways&&!review?.active()&&!api.cover.active());
   if(focus&&!focus.isConnected&&!cuts.current()){
    const same=[...stage.querySelectorAll('button:not(:disabled),[tabindex="0"]')].find(el=>
     focus.dataset.line?el.dataset.line===focus.dataset.line:focus.title?el.title===focus.title:
      focus.getAttribute('aria-label')&&el.getAttribute('aria-label')===focus.getAttribute('aria-label'));
    same?.focus({preventScroll:true});
   }
  }catch(err){cfg.error(err)}
 }
 function resize(){
  if(!active)return;
  const w=root.host.clientWidth||innerWidth,h=root.host.clientHeight||innerHeight;
  const dim=studioView.layout(w,h,settings);
  W=dim.W;H=dim.H;dual=dim.dual;
  stage.style.left=dim.x+'px';stage.style.top=dim.y+'px';
  stage.style.width=W+'px';stage.style.height=H+'px';
  stage.style.setProperty('--w',W+'px');stage.style.setProperty('--h',H+'px');
  stage.style.transform=dim.glass||'none';
  pen.resize(W,H);panelPen?.resize(W,H);render();api.cover.fit();
  if(panelName)paintOverlay(true);
 }
 function refresh(frame){
  if(!active||!frame)return;
  if(pointers.size){queued=frame;return}
  queued=null;
  if(review){
   const before=review.end();
   review.captureLive(frame);
   if(review.active()){
    foot.firstElementChild?.syncReview?.();
    if(before!==review.end()&&panelName==='clock')paintOverlay(true);
    stampReview();return;
   }
  }
  f=frame;render(true);
 }
 function keydown(e){
  if(!active||e.altKey||e.metaKey||document.getElementById('tpp-election-coverage'))return;
  const key=e.key.toLowerCase(),ctrl=e.ctrlKey;
  cuts.interaction();
  if(root.activeElement?.tagName==='SUMMARY'&&['enter',' '].includes(key))return;
  if(studioView.menu.keys(e)){e.stopImmediatePropagation();e.preventDefault();return}
  if(root.activeElement?.tagName!=='INPUT'&&api.cover.shortcut(e)){e.stopImmediatePropagation();e.preventDefault();return}
  if(!ctrl&&e.shiftKey&&key==='g'&&f.settings.reference&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)panelName==='studioGuide'?closePanel():panel('studioGuide');
   e.stopImmediatePropagation();e.preventDefault();return;
  }
  if(!ctrl&&e.shiftKey&&key==='k'&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat){if(dual)api.holdRace();else alert('Use two monitors to hold a result  •  D')}
   e.stopImmediatePropagation();e.preventDefault();return;
  }
  if(!ctrl&&dual&&e.shiftKey&&key==='j'&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)api.monitorMenu();e.stopImmediatePropagation();e.preventDefault();return;
  }
  if(!ctrl&&e.shiftKey&&key==='p'&&!cfg.standalone&&!f.settings.reference&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat){
    if(f.settings.simulator?.preset){
     setSetting('presetPhotos',!settings.presetPhotos);
     alert(settings.presetPhotos?'2024 preset • Candidate photos':'Game portraits');
    }else{
     setSetting('studioHeads',!settings.studioHeads);
     alert(settings.studioHeads?'Studio portraits • Fictional AI faces':'Game portraits');
    }
   }
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&e.shiftKey&&key==='v'&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)toggleCutaways();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(cuts.current()&&['p','arrowup','arrowdown','arrowleft','arrowright','l',' '].includes(key))holdCutaway();
  const keypad=book.mathPopup&&(panelName==='math'?overlay:!panelName&&dual?rig:null)?.querySelector('.math-pad26');
  if(!ctrl&&!e.shiftKey&&keypad?.onDigit?.(key)){
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(key==='escape'){e.preventDefault();e.stopImmediatePropagation();back();return}
  if(root.activeElement?.classList?.contains('math-slider26')&&['arrowleft','arrowright','arrowup','arrowdown','pageup','pagedown','home','end'].includes(key)){
   e.stopImmediatePropagation();return;
  }
  if(e.key==='Tab'&&!ctrl){
   const parent=panelPen?.active()?panelPad:panelName?overlay:rig;
   const list=[...parent.querySelectorAll('button:not(:disabled),input:not(:disabled),[tabindex="0"]')].filter(x=>x.offsetWidth&&x.tabIndex>=0&&!x.closest('[inert]')&&(!pen.active()||panelName||!foot.contains(x)));
   if(list.length){
    let idx=list.indexOf(root.activeElement);
    if(idx<0&&e.shiftKey)idx=0;
    e.preventDefault();e.stopImmediatePropagation();
    list[(list.length+idx+(e.shiftKey?-1:1))%list.length].focus();
   }
   return;
  }
  if(root.activeElement?.seekTime){
   if(key==='enter'){e.preventDefault();root.activeElement.seekTime()}
   e.stopImmediatePropagation();return;
  }
  const writer=panelName?panelPen:pen;
  if(!ctrl&&writer?.active()&&root.activeElement?.type!=='search'&&(/^[1-6]$/.test(key)||key==='r')){
   if(!e.repeat){if(key==='r')writer.eraser();else writer.choose(+key-1)}
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&root.activeElement?.tagName!=='INPUT'&&!writer?.active()&&(e.shiftKey||panelName==='views')){
   const n=+(/^Digit[1-9]$/.test(e.code)?e.code[5]:key);
   if(n>=1&&n<=9||e.shiftKey&&key==='f'){
    if(!e.repeat){if(key==='f')openViews();else slot(n)}
    e.preventDefault();e.stopImmediatePropagation();return;
   }
  }
  if(!ctrl&&review?.enabled()&&root.activeElement?.type!=='search'&&!pen.active()&&!panelPen?.active()){
   if(root.activeElement?.classList?.contains('review-glide26')&&['arrowleft','arrowright','arrowup','arrowdown','home'].includes(key)){
    e.stopImmediatePropagation();reveal(6500);return;
   }
   const act=e.shiftKey&&key==='t'?review.toggle:key==='end'&&review.active()?review.finish:
    (!panelName||panelName==='clock')&&key==='pageup'?()=>review.step(-1):
    (!panelName||panelName==='clock')&&key==='pagedown'&&review.active()?()=>review.step(1):null;
   if(act){
    if(!e.repeat||key.startsWith('page'))act();
    e.preventDefault();e.stopImmediatePropagation();return;
   }
  }
  if(!ctrl&&f.settings.simulator&&root.activeElement?.tagName!=='INPUT'&&!panelPen?.active()&&!pen.active()){
   const ready=f.settings.simulator.done;
   const action=e.shiftKey&&key==='e'?()=>{if(panelName==='voters')closePanel();else if(ready)panel('voters');else alert('Voter groups are available at the final tally • End')}:
    key==='end'&&!ready?replay.finish:e.shiftKey&&key==='t'&&replay.model?()=>{replay.switchMode();alert(replay.every()?'Every report':'Condensed late count')}:
    key==='t'&&!replay.model?()=>panel('clock'):null;
   if(action){if(!e.repeat)action();e.preventDefault();e.stopImmediatePropagation();return}
  }
  if(!ctrl&&panelName!=='studioGuide'&&replay.available()&&root.activeElement?.type!=='search'){
   if(replay.active()&&root.activeElement?.classList.contains('night-glide26')&&['arrowleft','arrowright','arrowup','arrowdown','home','end'].includes(key)){
    e.stopImmediatePropagation();reveal(6500);return;
   }
   const move=key==='pageup'?-1:key==='pagedown'?1:0;
   if((key===' '||move)&&!panelPen?.active()){
    if(!e.repeat||move){if(move)replay.step(move);else replay.toggle()}
    e.preventDefault();e.stopImmediatePropagation();return;
   }
   if(key==='n'&&v?.reading&&neighbor(v.reading)&&!panelPen?.active()&&!pen.active()){
    if(!e.repeat)api.studioStop(neighbor(v.reading,e.shiftKey?-1:1).key);
    e.preventDefault();e.stopImmediatePropagation();return;
   }
   if(key==='t'){
    if(!e.repeat)e.shiftKey&&!f.settings.runoff?replay.switchMode():replay.go();
    e.preventDefault();e.stopImmediatePropagation();return;
   }
  }
  if(!ctrl&&f.settings.campaignArchive&&root.activeElement?.tagName!=='INPUT'&&(!panelName||panelName==='years')&&['pageup','pagedown','t'].includes(key)){
   if(key==='t'){if(!e.repeat)panelName==='years'?closePanel():panel('years')}
   else{
    const times=f.settings.catalogue.filter(e=>e.types.includes(v.type));
    const pos=times.findIndex(e=>e.year===f.year);
    const to=times[pos+(key==='pageup'?1:-1)];
    if(to)showYear(to.year,v.type);
    else alert(key==='pageup'?'Oldest available year':'Most recent available year');
   }
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&e.shiftKey&&key==='z'&&!panelName&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat&&!map.follow())alert('Select a district, county or town first');
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&e.shiftKey&&key==='x'&&v?.frameSeat&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)toggleFrame();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&e.shiftKey&&(key==='d'||key==='a')&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat){
    if(!v.decision)setSetting('style','decision');
    if(root.host.clientWidth<1020||root.host.clientWidth/root.host.clientHeight<1.47)alert('The studio camera needs a wider screen');
    else if(key==='a')setSetting('floor',!settings.floor||settings.single||settings.plain);
    else setSetting('framed',!!settings.floor||!settings.framed||settings.single||settings.plain);
   }
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&e.shiftKey&&(key==='w'||key==='c')&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat){
    if(key==='c')panelName==='calls'?closePanel():panel('calls','all');
    else if(panelName==='watch')closePanel();
    else if(panelName==='scoreboard'&&book.tally26?.focus)watch(f.races.find(r=>r.id===book.tally26.focus));
    else if(panelName==='projection'&&api.wallItem()?.r)watch(api.wallItem().r);
    else if((!panelName||panelName==='stats')&&v.race&&!v.overview&&!road&&!v.race.november)watch(v.race);
    else panel('watch');
   }
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='s'&&e.shiftKey&&(!panelName||['stats','areaGroup','layers'].includes(panelName))&&areaGroup.compatible(v)){
   if(!e.repeat)changeArea(v.selection?'end':'start');
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='l'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'&&!party&&!road){
   if(!e.repeat)panelName==='compare'?closePanel():panel('compare');
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='y'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)panelName==='projection'?closePanel():panel('projection');
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='h'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'&&!pen.active()&&!panelPen?.active()&&(!panelName||['crossings','place','stats'].includes(panelName))){
   if(!e.repeat)api.districtLinks();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='e'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'&&(!panelName||panelName==='methods'||panelName==='stats')){
   if(!e.repeat)api.methods();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='u'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)panelName==='tracker'?closePanel():api.openSurvey();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='m'&&e.shiftKey&&root.activeElement?.type!=='search'){
   if(!e.repeat)api.voteMath();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&key==='q'&&e.shiftKey&&root.activeElement?.tagName!=='INPUT'){
   if(!e.repeat)api.releases();
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(!ctrl&&dual&&root.activeElement?.tagName!=='INPUT'&&['k',',','.'].includes(key)){
   if(!e.repeat){if(key==='k')studioView.crawl.toggle();else studioView.crawl.step(key===','?-1:1)}
   e.preventDefault();e.stopImmediatePropagation();return;
  }
  if(panelName){
   if(root.activeElement?.type!=='search'){
    const drawKey=ctrl?({z:e.shiftKey?panelPen?.forward:panelPen?.undo,y:panelPen?.forward})[key]:({p:writeOnPanel,c:panelPen?.clear})[key];
    if(drawKey){
     if(!e.repeat)drawKey();
     e.preventDefault();e.stopImmediatePropagation();return;
    }
   }
   if(panelName==='moreBoards'&&e.key==='ArrowLeft'){panel('gallery');e.preventDefault();e.stopImmediatePropagation();return}
   if(overlay.querySelector('.suite26,.sheet-body')?.controlKey?.(e)){e.preventDefault();e.stopImmediatePropagation();return}
   if(!ctrl&&root.activeElement?.tagName!=='INPUT'&&!panelPen?.active()){
    const jump={a:api.showPlace,'j':toggleLists,z:f.settings.midterms||f.settings.lineStudy?()=>api.lines(f.races.find(r=>r.id===book.tally26?.focus)):null,'y':()=>panelName==='scoreboard'?closePanel():api.score(),'g':()=>panelName==='gallery'?closePanel():panel('gallery'),
      'q':api.nextSide,'i':()=>panelName==='senate'?closePanel():f.groups.get('usSenate')?.some(r=>!r.party)&&panel('senate'),'d':api.dual,' ':play?api.pause:null,'h':api.help,'f':()=>panel('find'),'home':national,backspace:back}[key];
    if(jump){if(!e.repeat)jump();e.preventDefault();e.stopImmediatePropagation();return}
   }
   if(key==='b'&&root.activeElement?.tagName!=='INPUT'&&!ctrl){if(cfg.standalone&&panelName==='gallery')closePanel();else onExit();e.preventDefault()}
   if(key==='enter'&&root.activeElement?.type==='search'){e.preventDefault();overlay.querySelector('.race-list button')?.click()}
   e.stopImmediatePropagation();
   return;
  }
  if(ctrl&&v.selection&&!pen.active()&&(key==='z'||key==='y')){
   changeArea(key==='y'||e.shiftKey?'redo':'undo');e.preventDefault();e.stopImmediatePropagation();return;
  }
  const ctrlKey=ctrl?({z:e.shiftKey?pen.forward:pen.undo,y:pen.forward,f:()=>panel('find')})[key]:null;
  const action=ctrl?ctrlKey:({
   o:v.race?.rcv&&!v.overview?()=>panel('ranked'):f.settings.runoff||v.race?.december?firstBallot:f.settings.reference&&v.race?.status==='runoff'&&v.race?.advancing?.length?()=>showRunoff():null,u:toggleTowns,a:api.showPlace,z:f.settings.midterms||f.settings.lineStudy?()=>api.lines(v.race):null,j:toggleLists,arrowup:v.lists?.open?()=>listMove(-1):null,arrowdown:v.lists?.open?()=>listMove(1):null,
   i:v.decision&&f.groups.get('usSenate')?.some(r=>!r.party)?()=>panel('senate'):null,e:toggleAmounts,q:api.nextSide,y:()=>api.score(),b:onExit,p:pen.toggle,c:pen.clear,' ':play?api.pause:null,home:national,f:()=>panel('find'),'/':()=>panel('find'),
   '1':()=>selectType('president'),'2':()=>selectType('usSenate'),'3':()=>selectType('governor'),'4':()=>selectType('usHouse'),
   'arrowright':()=>increment(1),'arrowleft':()=>increment(-1),'[':()=>toggleHistory(-1),']':()=>toggleHistory(1),
   '?':api.help,'h':api.help,n:f.settings.nomination?()=>panel('nomination'):null,'s':()=>panel('stats'),g:()=>panel('gallery'),v:cycleStyle,d:api.dual,x:toggleDetail,t:()=>reveal(5000),r:()=>toggleRoad(),w:()=>toggleRoad(true),m:()=>toggleCounties(),l:()=>v.road?v.road.toggleEV():setSetting('labels',!settings.labels),
   '0':()=>map.fit(),'+':()=>map.zoom(1.32),'=':()=>map.zoom(1.32),'-':()=>map.zoom(1/1.32),backspace:back
  })[key];
  if(action){
   e.preventDefault();e.stopImmediatePropagation();if(!e.repeat||/arrow|\+|\-|=/.test(key))action();
  }else if(e.key!=='Tab'&&e.key!=='Enter'&&e.key!=='Shift')e.stopImmediatePropagation();
 }
 // A new batch can arrive between pointerdown and click. Do not discard
 // the focused button, field or slider while it is being operated.
 const release=e=>{
  if(e)pointers.delete(e.pointerId);else pointers.clear();
  if(!pointers.size&&queued){
   clearTimeout(deferTimer);deferTimer=setTimeout(()=>{if(active&&queued&&!pointers.size)refresh(queued)},0);
  }
 };
 const resetPointers=()=>{pen.finish();panelPen?.finish();release(null)};
 rig.addEventListener('wheel',()=>cuts.interaction(),{capture:true,passive:true});
 rig.addEventListener('pointerdown',e=>{
  cuts.interaction();
  if(e.pointerType==='touch'&&v?.road?.wide){
   if(!rail.contains(e.target))rail.classList.remove('tapped');
   else if(getComputedStyle(rail.firstElementChild).opacity<.4){
    rail.classList.add('tapped');e.preventDefault();e.stopImmediatePropagation();
    const cancelTap=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
    rail.addEventListener('click',cancelTap,{capture:true,once:true});
    setTimeout(()=>rail.removeEventListener('click',cancelTap,true),550);
    return;
   }
  }
  const held=e.target.closest('button,input,[role="button"]');
  if(held)pointers.add(e.pointerId);
 },true);
 window.addEventListener('pointerup',release,true);
 window.addEventListener('pointercancel',release,true);
 window.addEventListener('blur',resetPointers);
 stage.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch')return;
  const pt=require('./lens').onScreen(stage,e),r=stage.getBoundingClientRect();const y=pt?pt[1]:(e.clientY-r.top)*H/r.height;
  if(y>H-18||(showControls&&y>H-(v?.hist.length?120:78)))reveal(2250);
 });
 rig.addEventListener('contextmenu',e=>e.preventDefault());
 foot.addEventListener('focusin',()=>reveal(4200));
 const onSize=()=>{cancelAnimationFrame(layoutJob);layoutJob=requestAnimationFrame(resize)};
 window.addEventListener('resize',onSize);
 window.addEventListener('keydown',keydown,true);
 const observer=new ResizeObserver(onSize);observer.observe(root.host);
 overlay.hidden=true;
 if(type){
  const all=f.groups.get(type);if(all&&new Set(all.map(r=>r.state)).size===1)state=all[0].state;
 }
 resize();
 if(cfg.intro!==false)reveal(5000);
 function dispose(){
  if(!active)return;active=false;observer.disconnect();api.cover.dispose();cuts.dispose();replay.dispose();review?.reset();
  clearTimeout(autoTimer);clearTimeout(notifyTimer);cancelAnimationFrame(layoutJob);
  window.removeEventListener('pointerup',release,true);window.removeEventListener('pointercancel',release,true);
  window.removeEventListener('blur',resetPointers);pointers.clear();clearTimeout(deferTimer);
  window.removeEventListener('resize',onSize);window.removeEventListener('keydown',keydown,true);
  map.dispose();studioView.dispose();rig.remove();
 }
 return {refresh,dispose,resize,api,redrawMaps:()=>{if(v?.state||v?.nationMap&&v.type==='usHouse')render();else if(v)map.repaint();if(panelName==='redistricting'&&overlay.querySelector('[data-waiting]')||panelName==='find'&&v?.type==='usHouse'&&
   (overlay.querySelector('input')?.value||overlay.querySelector('.map-locator26')||!v.frame.districts?.busy?.()))paintOverlay(true)},linesAt:()=>panelName==='redistricting'?book.lines26?.stateId:null,view:()=>v,frame:()=>f,showControls:reveal,back};
}
module.exports={createBoard,defaults};
