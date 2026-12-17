'use strict';
const {office,names,shortCounty}=require('./names');
const {div,button,span,icon}=require('./ui');
const {shortOffice}=require('./raceview');
const {readings}=require('./readings');
const {wallShots}=require('./camera26');

// Positions in NBC News' public 2026 election-night camera (b043z24ErQk).
// Each stop opens the real views, using a nearby report or the archive.
// A video time is a reference to the layout, never a data timestamp.
const stops=[
 ['gallery','0:31:52','Election night gallery','The two displays before the first calls',{at:0,panel:'gallery',before:1689}],
 ['miami','0:56:10','Florida • District 27','Two previous presidential elections',{at:0,seat:'FL-27',depth:2,before:231}],
 ['georgia','4:04:12','Georgia • Governor','A pickup on the projection screen',{at:20,sec:12458,seat:'GOV-GA',panel:'projection',plaza:'winner'}],
 ['georgia-votes','4:04:20','Georgia • Governor','The second panel on Rockefeller Plaza',{at:20,sec:12458,seat:'GOV-GA',panel:'projection',plaza:'votes'}],
 ['lists','5:02:45','House • Democratic targets +','Linked national map and district list',{at:24,sec:14564,type:'usHouse',list:'demPlus'}],
 ['control','5:08:35','House • Control','The Capitol projection screen',{at:43,type:'usHouse',panel:'projection',id:'control:usHouse'}],
 ['detroit','8:54:07','Detroit • Final count','Compare the city’s voting methods',{seat:'SEN-MI',place:'2616322000',side:'methods'}],
].map(([key,position,title,sub,config])=>({key,position,title,sub,...config}));
const clipSeconds=stamp=>stamp.split(':').reduce((a,b)=>a*60+Number(b),0);
stops.push(...readings,...wallShots);
stops.sort((a,b)=>clipSeconds(a.position)-clipSeconds(b.position)||Number(a.key==='detroit')-Number(b.key==='detroit'));
function openStop(a,key){
 const q=key==='mississippi'?{key,seat:'SEN-MS',at:34,side:'senate'}:stops.find(x=>x.key===key);
 if(!q||!a.frame().settings.reference)return false;
 a.showYear(2026);
 if(!a.current().decision)a.setSetting('style','decision');
 delete a.session.referenceShot;delete a.session.statewideFrame;delete a.session.net;delete a.session.compare26;
 if(q.before)a.replay.opening(q.before);
 else if(q.sec!=null)a.replay.tick(q.sec,false,false);
 else if(q.at!=null)a.replay.show(q.at,false,false);
 const f=a.frame(),race=q.seat&&f.races.find(r=>r.ref===q.seat);
 const type=race?.type||q.type||'usSenate';
 a.showNational(type);
 if(q.list)a.openLists(q.list,true);
 if(race)a.choose(race,q.place||null);
 if(q.detail&&a.current().hasDistrict&&!a.current().detail)a.detail();
 if(q.station){
  delete a.session.more26;a.session.referenceShot=key;
  if(q.expected)a.remaining();else a.render();
 }
 if(q.depth)a.goToYear(q.depth-1);
 if(q.side==='interest')a.session.interest26=q.redraw?'flips':'redrawn';
 if(q.side)a.monitor(q.side);
 if(q.plaza){
  a.session.plazaLayout=q.plaza;a.session.referenceShot=q.key;
 }
 if(q.score)a.panel('scoreboard',{page:q.score,type,id:q.focus&&f.races.find(r=>r.ref===q.focus)?.id,totals:q.totals});
 else if(q.panel)a.panel(q.panel,q.id||race?.id);
 a.hideControls();
 a.session.studioStop=key;
 return true;
}
// A saved view contains identifiers, presentation options and a camera.
// It never retains votes, winners, timestamps or references to game objects.
function scope(f){
 return f.settings.reference?'reference:'+f.year+':'+(f.settings.runoff?'dec':'regular'):
         (f.settings.campaignArchive?'past:':'live:')+f.year+':'+(f.week||'');
}
function describe(v,cue,point){
 const district=v.race?.district;
 const place=v.county?shortCounty(v.locals.get(v.county)?.name||v.county):'';
 let seat=v.state?names[v.state]||v.state:'United States';
 if(district!=null&&!v.overview)seat=v.state+' '+(v.race.ref?.endsWith('-AL')?'at large':'District '+district);
 const text=[shortOffice(v.type),seat].join('  •  ');
 const name=point&&point.s===v.state?point.n:'';
 const flags=[v.selection?.g.tag||v.selection?.caption,name,place!==name&&place,v.party&&v.party+' primary',v.historyCount&&v.hist.slice(0,v.historyCount).map(r=>r.firstRound?'Nov 3':r.year).join(' / '),
  v.volume?'Vote map':v.towns?'Local results':v.nationMap?'Counties':v.lists?.page?'House list':({in:'% in',lead:'Leaders',margin:'Margin',changes:'Party changes',shift:'Shift',then:'Previous',now:'Current'})[v.mapMode]];
 if(cue?.panel==='scoreboard')return [office(cue.arg.type)+' • Scoreboard',cue.label];
 if(cue?.panel==='redistricting')return ['New district lines',cue.label];
 if(cue?.panel==='projection')return ['Projection screen',cue.label];
 return [text,flags.filter(Boolean).join('  •  ')||'Results map'];
}
function savedPanel(body,a,parts){
 const {row,note,tag}=parts;
 if(a.frame().settings.reference)body.append(row('2026 studio guide',null,tag('Shift+G','D'),()=>a.panel('studioGuide')));
 const {active,slots}=a.viewSlots();
 if(a.current().newLook&&slots.filter(Boolean).length>=2)body.append(row('Run saved views',null,tag('Play','D'),()=>a.cover.start('saved')));
 if(!active)body.append(note('Return to results to save a view.'));
 const grid=div('views-grid26'),empty=div('views-grid26 free-views26');
 for(let i=1;i<=9;i++){
  const item=slots[i],label=item?item.heading[0]:active?.heading?.[0]||'Empty';
  const desc=item?.heading[1]||'';
  const line=div('view-line26'+(item?' stored26':''));
  const jump=button('recall-view26',(item?'Recall ':'Save as ')+i+' • '+label,()=>a.slot(i),
   span('view-no26',i),item?div('view-text26',span('view-name26',label),span('view-sub26',desc)):null,icon(item?'right':'plus',20,2.5));
  jump.disabled=!active&&!item;line.dataset.slot=i;
  line.append(jump);
  if(item)line.append(button('remove-view26','Remove saved view '+i,()=>a.dropSlot(i),icon('close',20,2.5)));
  if(item)grid.append(line);else if(active)empty.append(line);
 }
 if(grid.childElementCount)body.append(grid);
 if(empty.childElementCount)body.append(div('sub-title','Save • '+active.heading[0]),empty);
}
module.exports={stops,openStop,scope,savedPanel,describe};
