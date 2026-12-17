const {createBoard}=require('../../big-board/src/board');
const {archive,referenceFaces}=require('../../big-board/src/reference');
const {loadFonts}=require('../../big-board/src/fonts');
const {el}=require('../../big-board/src/ui');
const css=require('../../big-board/board.css');
async function start(){
 const docs=archive(),options=new URLSearchParams(location.hash.slice(1));
 const selected=docs.years.includes(+options.get('year'))?+options.get('year'):2026;
 const holder=document.querySelector('main'),root=holder.attachShadow({mode:'open'}),style=el('style','',css);
 root.append(style);
 await loadFonts(f=>'url("'+files.fonts[f]+'")');
 const face=referenceFaces(n=>files.photos[n]);
 let settings={};
 try{settings=JSON.parse(localStorage.getItem('us-election-reference-prefs')||'{}')}catch{}
 if(!settings||typeof settings!=='object'||Array.isArray(settings))settings={};
 if(settings.framed==null&&!options.has('decision')&&!options.has('live')){
  settings.framed=innerWidth>=1440&&innerHeight>=810&&innerWidth/innerHeight>=1.47&&innerWidth/innerHeight<=2.08;
  if(settings.floor==null)settings.floor=settings.framed;
 }
 if(options.has('classic'))Object.assign(settings,{classic:true,decision:false});
 if(options.has('modern'))Object.assign(settings,{classic:false,decision:false});
 if(options.has('live')||options.has('decision'))Object.assign(settings,{classic:false,decision:true});
 if(options.has('camera')||options.has('floor'))Object.assign(settings,{single:false,framed:true,floor:options.has('floor'),plain:false,decision:true,classic:false});
 if(options.has('flat')){settings.floor=settings.framed=false;settings.plain=false}
 if(options.has('single'))settings.single=true;
 if(options.has('dual'))settings.single=false;
 let board;
 const fail=e=>{console.error(e);document.getElementById('fail').hidden=false};
 const save=s=>{try{localStorage.setItem('us-election-reference-prefs',JSON.stringify(s))}catch{}};
 const intro=!options.has('clean');
 board=createBoard({root,credits:()=>document.getElementById('credits')?.textContent,frame:options.has('november')?docs.frame(selected):docs.latest(selected),standalone:true,face,settings,intro,save,onExit:()=>board.api.panel('gallery'),
  error:fail,archives:docs.latest});
 if(options.has('runoff')&&selected===2026){
  const n=options.get('runoff');
  board.api.runoff(n!==''&&Number.isFinite(+n)?+n:'last',intro,options.get('seat'));
 }else if(options.has('replay')&&selected===2026)board.api.replay.show(+options.get('replay'),false,intro);
 if(options.get('type'))board.api.selectType(options.get('type'));
 const focus=options.get('seat');
 if(focus&&!options.has('runoff')){
  const select=board.frame().races.find(r=>r.ref&&r.ref===focus);
  if(select)board.api.choose(select);
 }
 const code=(options.get('state')||'').toUpperCase();
 if(board.view().groups.has(code)){
  const race=board.view().groups.get(code).find(r=>String(r.district)===options.get('district'));
  if(race)board.api.choose(race);else board.api.selectState(code);
 }
 if(options.has('town')&&board.view().race?.hasTowns&&!board.view().towns)board.api.toggleTowns();
 if(options.has('detail')&&board.view().hasDistrict&&!board.view().detail)board.api.detail();
 const area=options.get('town')||options.get('county');
 if(area&&board.view().locals.has(area))board.api.selectCounty(area);
 const spots=options.get('areas');
 if(spots&&require('../../big-board/src/areaGroup').compatible(board.view())){
  const groups=require('../../big-board/src/areaGroup');
  const v=board.view();
  const shell=groups.outline({...v,county:null,volume:null},groups.start(v,[]));
  const preset=shell&&groups.presets(v,shell).find(row=>row.key===spots);
  const chosen=preset?preset.ids:spots.split(',').filter(id=>v.locals.has(id)&&!v.locals.get(id).unmapped);
  if(chosen.length)board.api.area('set',chosen,preset?.name);
 }
 const depth=Math.min(5,Math.floor(Number(options.get('history'))||0));
 if(depth>0&&board.view().hist.length)board.api.goToYear(depth-1);
 if(options.has('nationalCounties'))board.api.counties(true);
 const layer=options.get('layer');
 if(['lead','margin','in','shift','changes','then','now'].includes(layer))board.api.mode(layer);
 if(options.has('amounts'))board.api.remaining();
 if(options.has('monitor'))board.api.monitor(options.get('monitor'));
 if(options.has('lists'))board.api.openLists(options.get('lists')||'dem');
 if(options.has('road'))board.api.road();
 if(options.has('help'))board.api.panel('help');
 if(options.has('gallery'))board.api.panel('gallery');
 const panel=options.get('panel');
 if(panel==='scoreboard')board.api.score(board.view().type,options.get('view')||'hour');
 else if(panel==='crossings'&&require('../../big-board/src/crossings').links(board.view()))board.api.districtLinks();
 else if(panel==='redistricting')board.api.lines(board.view().race);
 else if(panel==='projection'){
  const target=options.get('view');
  board.api.panel('projection',['control:usSenate','control:usHouse','@latest'].includes(target)?target:board.view().race?.id);
 }else if(panel==='ranked'&&board.view().race?.rcv)board.api.panel('ranked');
 else if(panel==='views')board.api.openViews();
 else if(panel==='keyPoll'&&board.frame().settings.midterms&&!board.frame().settings.runoff)board.api.keyRaces();
 else if(panel==='telemundo'&&board.frame().settings.midterms&&!board.frame().settings.runoff)board.api.panel('telemundo');
 else if(panel==='tracker'&&board.frame().settings.midterms&&!board.frame().settings.runoff){
  const n=Number(options.get('question'));
  board.api.openSurvey(Number.isInteger(n)&&n>=0&&n<11?n:0);
 }
 else if(panel==='polling'&&board.frame().settings.nationalPoll){
  const topic=Number(options.get('topic'));
  board.api.panel('polling',{region:options.get('region'),topic:Number.isInteger(topic)?topic:0});
  if(options.has('comparePoll')){
   const card=board.api.session.poll26;
   if(card){
    card.compare=true;
    card.metric=([0,1,2].includes(+options.get('comparePoll'))?+options.get('comparePoll'):0);
    board.api.repaintPanel();
   }
  }
 }
 else if(panel==='senate'&&board.frame().groups.has('usSenate'))board.api.panel('senate');
 else if(['years','races','clock','layers','stats','calls','find','gallery','help','moreBoards','studioGuide','credits','place','methods','releases','compare','watch'].includes(panel))board.api.panel(panel);
 if(options.get('studio'))board.api.studioStop(options.get('studio'));
 if(options.has('tour')){
  if(!board.view().decision)board.api.setSetting('style','decision');
  board.api.cover.start('tour',options.get('tour')||null);
 }else if(options.has('coverage'))board.api.cover.start();
 else if(options.has('play')&&board.api.replay.available()&&!board.api.replay.running())board.api.replay.toggle();
 if(typeof QA!=='undefined'&&QA)Object.assign(globalThis,{board,root,docs});
}
start().catch(e=>{console.error(e);document.getElementById('fail').hidden=false});