'use strict';
const {caption:watchCaption,picks,callEntries}=require('./watch');
const views=require('./views');
const {clockEntry}=require('./timecode');
const {mathBoard,eligible:canCalculate}=require('./math');
const {onAirClosing,schedule}=require('./closing');
const {comparisons,changes,keyFor,layerName,comparableMargin}=require('./comparison');
const {leans}=require('./lean');
const {clean,names,shortCounty,office,partyName}=require('./names');
const {fmt,pct,icon,el,button,div,add,span,flexText,colors,peacock}=require('./ui');
const {resolved,share,clock,displayPct,raceTitle,sum}=require('./results');
const {candidatesColor,counties}=require('./map');
const cities=require('./cities');
const finder=require('./finder');
const {tone}=require('./look');
const {textFor}=require('./card');
const {gallery}=require('./gallery');
const {senateScenario,controlChart}=require('./senate');
const {methodReport,methodsBoard,parts26}=require('./methods');
const {addEstimates,addLatest,addMethods}=require('./analysis');
const {amounts,onAir}=require('./outstanding');
const {nomination}=require('./nomination');
const {exitPoll}=require('./exitpoll');


const title=t=>div('sub-title',t);
const note=t=>div('note',t);
const stateLine=r=>r.district!=null?r.state+' – '+r.district:names[r.state]||r.state;
const kind=r=>(r.extra?' • Special':'')+(r.party?' • '+r.party:'');
const pctIn=r=>r.unknownPct?r.total?'Share in unavailable':'Awaiting returns':displayPct(r.counted,r.done)+'% in';
const status=r=>r.win?r.simulator&&r.done?'Winner':'Projected':r.status==='open'?r.simulator?'Awaiting votes':'Polls open':textFor[r.status]||'Counting';
const tag=(txt,side='U')=>{const badge=span('tag',txt);badge.style.setProperty('--tag-color',colors[side]||side);return badge};
function row(name,small,tail,fn,cls=''){
 const main=div('menu-left',span('menu-name',name),small?span('menu-detail',small):null);
 return fn?button('menu-line '+cls,typeof name==='string'?name:'Show details',fn,main,tail||null,icon('right',20,2.6)):div('menu-line '+cls,main,tail||null);
}
function chip(label,fn,active=false){
 const b=button('chip'+(active?' active':''),label,fn,label);
 b.setAttribute('aria-pressed',String(active));return b;
}
function stat(name,value,small){
 return div('stat',div('stat-name',name),flexText(value,'stat-num'),small?div('stat-foot',small):null);
}
function resultLabel(r,withNames=true){
 if(r.status==='advance'||r.status==='runoff')return tag(r.status==='advance'?'Advance':'Runoff','U');
 const p=r.win||r.lead;
 if(!p)return tag(r.partialChoices?'Other votes':r.total?'Tied':'—','U');
 if(r.partialMargin||r.cs.length===1)return tag(p.last,candidatesColor(p,r.party));
 const gap=r.margin<.0005?'by '+fmt(r.gap):'+'+(r.margin*100).toFixed(1);
 const value=r.win?(withNames?p.last:'Called'):(withNames?p.last+'  ':'')+gap;
 return tag(value,candidatesColor(p,r.party));
}
function raceLine(r,a){
 const line=r.cs.length<=2?r.cs.map(c=>c.last).join(' / '):r.sorted.slice(0,2).map(c=>c.last).join(' / ')+' +'+(r.cs.length-2);
 return row(stateLine(r)+kind(r),[line,pctIn(r)].filter(Boolean).join('   ·   '),resultLabel(r),()=>a.choose(r));
}
function raceFinder(body,v,a,key,initial){
 const inState=key==='state-races'||key==='area-seats';
 const canCounties=!!v.race&&v.locals.size>0&&!inState&&!(v.overview&&v.race.houseLocal);
 const canLocate=!inState&&cities.eligible(v);
 let local=canCounties&&(!initial||initial==='county');
 const unit=v.towns?.countyFirst?'places':v.towns?'towns':({District:'districts',Region:'regions',Parish:'parishes'})[v.race?.region]||'counties';
 const prompt=mode=>mode==='cities'?'City or town, optionally followed by a state':local?'Search '+unit+(canLocate?' or places':''):canLocate?'State, district, candidate or place':'Search states, districts or candidates';
 const input=el('input','race-query');input.type='search';input.placeholder=prompt();input.autocomplete='off';input.spellcheck=false;
 input.setAttribute('aria-label',input.placeholder);
 const form=div('search-line',icon('search',24),input);
 const list=div('race-list');
 const cursor=finder.keyboard(input,list,body);
 body.controlKey=cursor.controlKey;
 const tabs=div('chips');let filter=typeof initial==='string'&&['R','D','I','U','close','called'].includes(initial)?initial:'all';
 const byName=(a,b)=>a.state.localeCompare(b.state)||(Number(a.district)||0)-(Number(b.district)||0);
 function apply(){
  const q=clean(input.value);
  const addressed=key==='find'&&(filter==='all'||local)&&q.length>=3?finder.direct(v.frame,input.value,v.type):[];
  if(addressed.length){
   list.replaceChildren();
   for(const r of addressed){
    const hit=raceLine(r,a);hit.dataset.race=r.id;
    const heading=hit.querySelector('.menu-name');
    if(heading)heading.textContent=office(r.type)+'  ·  '+stateLine(r)+kind(r);
    list.append(hit);
   }
   cursor.restore();return;
  }
  const areas=key==='find'&&(filter==='all'||local)?finder.addressedArea(v,input.value):[];
  if(areas.length){
   list.replaceChildren();
   for(const {seat,area} of areas){
    const title=area.name+'  •  '+(seat.district?stateLine(seat):seat.state)+kind(seat);
    const item=row(title,office(seat.type)+(area.estimated?(area.part?' • Part est.':' • Est.'):'')+'  ·  '+pctIn(area)+'  ·  '+fmt(area.total)+' votes',
     resultLabel(area),()=>a.choose(seat,area.id));
    item.dataset.race='area:'+seat.id+':'+area.id;list.append(item);
   }
   cursor.restore();return;
  }
  const placeRank=r=>{
   if(!q)return 0;
   const places=local?finder.localKeys(r.name):[names[r.state],r.state,names[r.state]+' '+(r.district??''),stateLine(r),r.ref,r.district!=null?r.state+String(r.district).padStart(2,'0'):null];
   if(places.some(t=>clean(t)===q))return 0;
   if(places.some(t=>clean(t).startsWith(q)))return 1;
   return 2;
  };
  const rows=local?[...v.locals.values()]:key==='area-seats'?(initial?.seats?v.races.filter(r=>initial.seats.includes(r.id)):v.coverage.get(initial)||[]):inState?v.stateRaces:v.races;
  if(q&&local&&v.race.hasTowns&&!v.overview){
   const other=v.towns?v.frame.counties(v.race):v.frame.settings.municipal(v.race).rows;
   const taken=new Set(rows.map(r=>r.id));
   for(const r of other)if(!taken.has(r.id)&&clean(r.name).includes(q))rows.push(r);
  }
  const onlyCities=filter==='cities';
  const mapHits=canLocate&&(onlyCities||(filter==='all'||local)&&q.length>=2)
    ?cities.search(v,input.value,local&&!onlyCities,onlyCities?48:8,true):[];
  const out=onlyCities?[]:rows.filter(r=>{
   const items=[names[r.state],names[r.state]+' '+(r.district??''),stateLine(r),r.name,r.countyName,r.state,raceTitle(r),...(!local?[r.ref,r.district!=null?r.state+String(r.district).padStart(2,'0'):null]:[]),...(r.territory||[]),...r.cs.map(c=>c.name)];
   if(q&&!items.some(n=>clean(n).includes(q))&&!(local&&finder.localKeys(r.name).includes(q)))return false;
   if(local)return true;
   if(filter==='close')return !resolved(r)&&r.total>0&&r.cs.length>1;
   if(filter==='U')return !resolved(r);
   if(filter==='called')return resolved(r);
   if(filter!=='all')return r.win?.party===filter;
   return true;
  });
  const order=local?(b,c)=>b.name.localeCompare(c.name):filter==='close'?(b,c)=>b.margin-c.margin:byName;
  const priority=new Map(out.map(r=>[r.id,placeRank(r)]));
  out.sort((b,c)=>priority.get(b.id)-priority.get(c.id)||order(b,c));
  list.replaceChildren();
  const waiting=canLocate&&v.type==='usHouse'&&!v.frame.settings.reference&&v.frame.districts?.busy?.();
  if(!out.length&&!mapHits.length){cursor.clear();list.append(note(waiting?'Matching places as the campaign maps load…':onlyCities?'No matching point with a race in this office.':'No matches in this view.'));return}
  const frag=document.createDocumentFragment();
  if(key==='area-seats'&&initial?.seats)frag.append(note('Districts in '+initial.area));
  const cityItem=({city:c,seat,choices})=>{
   const region=cities.areaFor(v,c);
   const area=c.s==='DC'?'District of Columbia':c.metro?c.metro+' • '+shortCounty(region):region;
   if(choices?.length){
    const item=row(c.n+', '+c.s,area+'  •  Select a district',span('map-tag26',choices.length+' seats'),
     ()=>a.panel('area-seats',{title:region+', '+c.s,seats:choices,city:c.n,area:region}),'map-locator26');
    item.dataset.race='city:'+c.s+':'+c.src+':'+c.id;
    item.dataset.city=c.n;item.dataset.choices=String(choices.length);
    return item;
   }
   const source=seat.type==='usHouse'&&!v.frame.settings.reference&&cities.planNumber(v,c);
   const whole=source?.whole&&!source.atLarge;
   const where=source?.atLarge?'  •  At large':seat.type==='usHouse'?'  •  '+c.s+'–'+String(seat.district).padStart(2,'0')+(whole?' • Entire '+cities.areaKind(c):' at this point'):'';
   const place=c.n+', '+c.s;
   const item=row(place,area+where,span('map-tag26',whole?'Area match':'Map point'),()=>a.locateCity(c),'map-locator26');
   item.dataset.race='city:'+c.s+':'+c.src+':'+c.id;
   item.dataset.city=c.n;item.setAttribute('aria-label',place+', '+area+where+(whole?', view district':', locate on map'));
   return item;
  };
  const boundary=out.findIndex(r=>priority.get(r.id)>0);
  const cut=boundary<0?out.length:boundary;
  let inserted=false;
  for(const [i,r] of out.entries()){
   if(i===cut&&mapHits[0]?.score<1){frag.append(...mapHits.filter(m=>m.score<1).slice(0,4).map(cityItem));inserted=true}
   const item=local?row(r.name,(r.estimated?(r.part?'Part • Est. • ':'Est. • '):'')+(r.parent?(r.unmapped?'Off map • ':'')+r.countyName:pctIn(r))+'   ·   '+fmt(r.total)+' votes',resultLabel(r),()=>v.locals.has(r.id)?a.selectCounty(r.id):a.choose(v.race,r.id)):raceLine(r,a);
   item.dataset.race=r.id;frag.append(item);
  }
  const rest=mapHits.slice(inserted?Math.min(4,mapHits.filter(m=>m.score<1).length):0);
  if(rest.length)frag.append(...rest.map(cityItem));
  list.append(frag);cursor.restore();
 }
 function toggle(mode){
  cursor.clear();body.scrollTop=0;
  local=mode==='county';filter=mode;
  if(mode!=='cities')input.value='';input.placeholder=prompt(mode);input.setAttribute('aria-label',input.placeholder);
  refreshTabs();apply();input.focus();
 }
 function refreshTabs(){
  tabs.replaceChildren();
  const choices=[['all',inState?'All':'All races'],['U','Uncalled'],['close','Closest'],['called','Called']];
  if(canLocate)choices.splice(1,0,['cities','Places']);
  if(canCounties)choices.unshift(['county',v.state+' '+unit]);
  if(['R','D','I'].includes(filter))choices.push([filter,filter+' wins']);
  for(const [k,label] of choices)tabs.append(chip(label,()=>toggle(k),local?k==='county':filter===k));
  if(canCounties&&v.race.hasTowns&&!v.overview)tabs.append(chip(v.towns?'Counties':v.state==='MI'?'Cities & townships':'Towns',()=>a.toggleTowns(true)));
  if(!local&&['close','called','U'].includes(filter))list.dataset.filtered=filter;
 }
 input.addEventListener('input',apply);
 input.addEventListener('keydown',e=>{if(cursor.controlKey(e))e.preventDefault()});
 add(body,div('search-stick',form,tabs),list);refreshTabs();apply();
 body.refreshList=next=>{
  const scroll=body.scrollTop;
  const focus=body.getRootNode().activeElement?.dataset?.race;
  v=next;apply();
  if(focus)[...list.children].find(e=>e.dataset.race===focus)?.focus({preventScroll:true});
  body.scrollTop=scroll;
 };
}
function leadership(body,v,a){
 const leaders=v.frame.settings.leaders?.()||[];
 if(!leaders.length){body.append(note('There is no leadership roster available in this view.'));return}
 for(const name of ['House','Senate']){
  const list=leaders.filter(x=>x.chamber===name);if(!list.length)continue;
  body.append(title(name));
  for(const c of list){
   const line=div('roster-row',a.face(c),div('roster-meta',flexText(c.name,'roster-name'),span('roster-office',c.role)),tag(c.party+' – '+c.state,c.party));
   body.append(line);
  }
 }
}
function showRace(body,v,a){
 if(v.frame.settings.nomination)body.append(row('Race to nomination','Presidential primary results by state',tag('N'),()=>a.panel('nomination')));
 for(const type of v.frame.types){
  const races=v.frame.groups.get(type);
  body.append(row(office(type),races.length+' '+(races.length===1?'race':'races'),type===v.type?tag('On screen','D'):span('muted',String(races.filter(resolved).length)+' called'),()=>a.selectType(type)));
 }
}
const {profile,placeBoard}=require('./place');
const {links:districtLinks,crossingBoard}=require('./crossings');
const {canInspect,batchBoard}=require('./returns');
const canWatch=v=>v.race&&!v.overview&&!v.road&&!v.race.november;
function watchToggle(v,a){
 const active=v.watch.some(r=>r.id===v.race.id);
 return row(active?'Stop watching this race':'Watch this race',watchCaption(v.race),tag('Shift+W',active?'D':'U'),()=>a.watch(v.race));
}
function watchPanel(body,v,a){
 const rows=v.watch;
 if(canWatch(v))body.append(watchToggle(v,a));
 const skip=rows.filter(resolved).length;
 const go=()=>a.panel('calls','watch');
 const top=div('chips',chip('Find a race',()=>a.panel('find','all')),chip('All calls',()=>a.panel('calls','all')));
 if(rows.length&&v.dual)top.prepend(chip('Show on monitor',a.watchSide,true));
 if(rows.length)body.append(title(fmt(skip)+' of '+fmt(rows.length)+' called'));
 body.append(top);
 if(!rows.length)return;
 if(skip)body.append(row('Calls on this list',null,tag(fmt(skip)),go));
 for(const [i,r]of rows.entries()){
  const what=watchCaption(r);
  const item=div('watch-entry26',row(what,r.cs.length?r.sorted.slice(0,2).map(c=>c.last).join(' / ')+'  ·  '+pctIn(r):pctIn(r),resultLabel(r),()=>a.choose(r)));
  const up=button('watch-order26','Move up • '+what,()=>a.watch(r,true,true),icon('left',23,3));
  up.disabled=!i;
  item.dataset.watch=r.id;
  item.append(up,button('watch-drop26','Remove • '+what,()=>a.watch(r,false,true),icon('close',24,2.4)));
  body.append(item);
 }
}
function callPanel(body,v,a,arg){
 const f=v.frame,opts=arg&&typeof arg==='object'?arg:{scope:arg||'office'};
 const {scope,alpha,flips}=opts;
 const max=16;
 const edit=change=>a.panel('calls',{...opts,page:0,...change});
 const every=picks(v);
 const rows=scope==='watch'?v.watch:scope==='all'?every:v.races.filter(r=>!r.november);
 const pool=callEntries(f,rows,alpha),view=flips?pool.filter(q=>q.r.win&&q.r.gain):pool;
 const count=view.length;
 const pages=Math.max(1,Math.ceil(count/max)),page=Math.max(0,Math.min((opts.page||0),pages-1));
 const known=pool.some(q=>q.time!=null);
 const nav=div('chips',
  chip(office(v.type),()=>edit({scope:'office'}),scope==='office'),
  chip('All offices',()=>edit({scope:'all'}),scope==='all'));
 if(v.watch.length)nav.append(chip('Watching',()=>edit({scope:'watch'}),scope==='watch'));
 const controls=div('chips');
 if(known)controls.append(chip('Latest',()=>edit({alpha:false}),!alpha),chip('By state',()=>edit({alpha:true}),!!alpha));
 if(!v.primary)controls.append(chip('Flips',()=>edit({flips:!flips}),!!flips));
 if(!v.primary&&(v.frame.mode!=='archive'||v.races.some(r=>r.win&&!r.multi&&!r.november)))controls.append(chip('Projection screen',()=>a.panel('projection')));
 body.append(title((flips?count+' flips':pool.length+' of '+rows.length+' called')+(v.primary?' • '+partyName(v.party):'')),nav,controls);
 if(!count){
  body.append(note(flips?'No party changes in this selection.':'No calls yet in this selection.'));
  return;
 }
 if(f.settings.simulator?.timed)body.append(note('Election Simulator • Modeled count'));
 else if(f.settings.replay)body.append(note('civicAPI  •  '+f.settings.date));
 else if(known)body.append(note('Eastern time'));
 const pager=()=>{
  const el=div('watch-pages26',button('call-page26','Previous calls',()=>edit({page:page-1}),icon('left',24,2.8)),span('',(1+page*max)+' – '+Math.min(count,(page+1)*max)+'  /  '+fmt(count)),button('call-page26','More calls',()=>edit({page:page+1}),icon('right',24,2.8)));
  el.firstElementChild.disabled=!page;el.lastElementChild.disabled=page===pages-1;
  return el;
 };
 body.controlKey=e=>{
  if(e.ctrlKey||e.shiftKey||pages<2||!['ArrowLeft','ArrowRight'].includes(e.key))return false;
  const next=page+(e.key==='ArrowRight'?1:-1);
  if(next>=0&&next<pages)edit({page:next});
  return true;
 };
 if(pages>1)body.append(pager());
 for(const {r,report,label} of view.slice(page*max,(page+1)*max)){
  const heading=watchCaption(r);
  const info=r.multi?r.multi.map(i=>r.cs[i]?.last).join(' / '):r.win?(r.gain?'Flip  ·  ':'')+r.win.name:r.advancing?.map(i=>r.cs[i]?.last).join(' / ')||'Runoff';
  const entry=div('watch-entry26',row(heading,info,r.multi?tag('Winners'):r.win?tag(r.win.rawParty||r.win.party,candidatesColor(r.win,r.party)):resultLabel(r),()=>a.choose(r)));
  entry.dataset.call=r.id;
  if(report!=null){
   const open=()=>{
    if(!a.replay.active()&&!a.replay.model)return;
    a.replay.jump(report);
    const next=a.frame().races.find(q=>q.id===r.id);
    if(next)a.choose(next);
   };
   const stamp=button('call-moment26','Show first report • '+heading+'  '+label,open);
   const pieces=label.split(/\s*•\s*/);
   if(!label)stamp.append('Report '+(report+1));
   else for(const part of pieces)stamp.append(span('',part));
   stamp.dataset.report=report;
   entry.append(stamp);
  }else if(label)entry.append(span('call-time26',label));
  body.append(entry);
 }
 if(pages>1)body.append(pager());
 body.append(row('Races to watch',null,tag(String(v.watch.length)),()=>a.panel('watch')));
}
function stats(body,v,a){
 const tools=document.createDocumentFragment();
 const facts=document.createDocumentFragment();
 drawStats(facts,v,a,tools);
 body.append(facts,tools);
}
function drawStats(body,v,a,tools){
 const geography=document.createDocumentFragment();
 require('./house-card').report(geography,v,a,{row,tag,title});
 require('./areaGroup').link(tools,v,a,row,tag);
 if(v.selection)body.append(title('Whole contest'));
 const {shown:r,race,frame:f,state:s}=v;
 if(v.frame.settings.simulator){
  if(v.frame.settings.simulator.done)tools.append(row('Vote by party',null,tag('Shift+E'),()=>a.panel('voters')));
  tools.append(row('Election Simulator',null,tag('T'),()=>a.panel('clock')));
 }
 const methods=methodReport(v);
 if(methods)tools.append(row(methods.split?'Votes by method':'Reporting by method',null,tag('Shift+E','I'),a.methods));
 const place=profile(v);
 if(canCalculate(v))tools.append(row('Vote math',null,tag('Shift+M'),a.voteMath));
 if(require('./pollboard').hasSurveys(v))tools.append(row(f.settings.midterms?'NBC News poll':'Pre-election polls',null,tag('Shift+U','I'),()=>a.openSurvey()));
 if(f.settings.nationalPoll){
  const kit=require('./voterkit'),region=kit.initial(v);
  tools.append(row('Voter Poll',kit.subject(region),tag('SSRS'),()=>a.panel('polling',region)));
 }
 if(canInspect(v))tools.append(row('Vote history',null,tag('Shift+Q','I'),a.releases));
 const linked=districtLinks(v);
 if(linked)tools.append(row('House by district',linked.name,tag('Shift+H','I'),a.districtLinks));
 if(place)tools.append(row('About this place',place.title,tag('A','I'),a.showPlace));
 if(canWatch(v))tools.append(watchToggle(v,a));
 tools.append(row('Races to watch',null,tag(canWatch(v)?String(v.watch.length):'Shift+W'),()=>a.panel('watch')),
  row('Race calls',null,tag('Shift+C'),()=>a.panel('calls')),row('Saved views',null,tag('Shift+F'),a.openViews));
 if(!v.primary&&(race?.win&&!race.multi||v.control||v.national?.win||f.mode!=='archive'))tools.append(row('Projection screen',null,tag('Shift+Y'),()=>a.panel('projection')));
 if(f.settings.runoff){
  body.append(row('Louisiana runoffs • December 12',f.settings.date+'  •  civicAPI',tag('T'),()=>a.panel('clock')));
  if(!race?.december)body.append(note('November returns outside LA-05 and LA-06.'));
  if(race?.december)tools.append(row('November 3 election',null,tag('O'),a.replay.finish));
 }else if(f.settings.novemberReference&&race?.december){
  tools.append(row('Louisiana runoff • December 12',null,tag('Replay'),()=>a.runoff(0)),
   row('November 3 election',null,tag('O'),a.firstBallot));
 }else if(f.settings.replay)body.append(row('Election night replay',f.settings.date+'  •  '+(race?.department?'PA Dept. of State':'civicAPI'),tag('T'),()=>a.panel('clock')));
 if(!s&&(!v.national||v.primary)){
  const c=v.chamber;
  if(v.type==='usHouse'&&f.settings.novemberReference)body.append(note('Includes Louisiana runoffs • '+f.settings.runoffDate));
  if(f.settings.campaignArchive&&v.type==='usSenate')body.append(note('Contested seats only'));
  if(f.settings.campaignArchive&&v.type==='usHouse'&&!f.settings.plans)body.append(note('No saved district lines'));
  body.append(div('stat-grid',stat('On the ballot',fmt(v.races.length)),stat('Uncalled',fmt(v.primary?v.races.filter(r=>!resolved(r)).length:c.uncalled))));
  controlChart(body,v,a);
  if(c.hold)body.append(note(sum(Object.values(f.hold))+' continuing seats'));
  const close=v.races.filter(r=>r.total>0&&!resolved(r)&&r.cs.length>1).sort((a,b)=>a.margin-b.margin);
  if(close.length)body.append(title('Closest uncalled'));
  for(const q of close.slice(0,8))body.append(raceLine(q,a));
  body.append(row('All races',office(v.type),null,()=>a.panel('find')));return;
 }
 if(!r)return;
 if(f.settings.campaignArchive&&race?.lastRound)body.append(note('Final runoff results'));
 if(f.settings.reference&&race?.status==='runoff'&&race.advancing?.length)body.append(row('December 12 runoff','House • Louisiana District '+race.district+'  •  civicAPI',tag('O'),()=>a.runoff()));
 if(race?.rcv&&!v.overview)body.append(row('Ranked choice',race.rcv.rounds.length+' rounds • '+race.rcv.source,tag('O','I'),()=>a.panel('ranked')));
 const estimate=Math.max(0,r.expected-r.total)||0;
 const sname=v.county?(r.houseLocal?require('./house-card').seatName(r)+' • ':'')+r.name:race?.district!=null?names[s]+' • District '+race.district:s?names[s]:'United States';
 const finalGap=!f.settings.replay&&(f.mode==='archive'||r.done)&&r.gap&&r.lead&&!r.multi&&!r.partialMargin&&r.sorted?.length>1;
 const detail=(!v.county&&race)?(r.multi?r.multi.length+' elected':r.win?r.win.name+(f.mode==='archive'?' won':' projected'):v.decision&&leans(v,r)?'Lean • '+r.lead.last:status(r)):'';
 if(v.type==='president'&&!v.county&&f.settings.exitPoll?.(v.state))tools.append(row('Exit polls',null,null,()=>a.panel('exitpoll')));
 body.append(title(sname),div('stat-grid',stat('Votes counted',fmt(r.total),pctIn(r)),f.settings.replay?stat('Count updated',r.reportedAt!=null&&r.reportedAt>=0&&r.total?f.settings.nightClock(r.reportedAt):'—',r.total&&r.reportedAt!=null&&r.reportedAt>=0?f.settings.nightDate(r.reportedAt)+(detail?'  •  '+detail:''):detail):finalGap?stat('Margin','+'+fmt(r.gap),r.lead.name):stat('Estimated left',r.done?'0':fmt(estimate),detail)));
 if(!v.county&&race?.closeMargin){
  const updated=body.lastElementChild.lastElementChild;
  updated.title='Too close to call • Within one percentage point • 95% or more in • At least 1,000 votes';
 }
 if(v.reading){
  const shot=v.reading,neighbor=require('./readings').neighbor;
  const date=shot.position;
  body.append(title('On camera   •   '+date));
  if(shot.city)body.append(row('Detroit • Final count','Official city results by voting method',null,()=>a.studioStop('detroit')));
  if(shot.onAirSenate)body.append(row('NBC Senate tally',shot.onAirSenate.D+' Dem • '+shot.onAirSenate.R+' GOP • '+shot.onAirSenate.uncalled+' uncalled'));
  if(shot.expected)body.append(div('stat-grid',stat('Expected vote',fmt(shot.expected),'NBC estimate'),stat('Remaining',shot.remaining,shot.share?shot.share+' of remaining':'NBC estimate')));
  if(shot.progress!=null)body.append(row('On-air vote in',shot.city?'Detroit • public count covers Wayne County':null,tag(shot.progress+'%')));
  if(neighbor(shot))body.append(row('Next on camera',neighbor(shot).title,tag('N'),()=>a.studioStop(neighbor(shot).key)),
   row('Previous on camera',neighbor(shot,-1).title,tag('Shift+N'),()=>a.studioStop(neighbor(shot,-1).key)));
  body.append(row('Use public figures',null,null,()=>{delete a.session.referenceShot;a.closePanel();a.render()}));
 }
 if(r.suspect)body.append(note('Latest batch under review'));
 if(r.corrected)body.append(note('Corrected returns'));
 if(f.settings.lineStudy&&race?.redrawn)tools.append(row('Compare district lines',null,tag('Z'),()=>a.lines(race)));
 if(f.settings.midterms){
  const date=new Date(race?.november?require('../data/midterms.json').stamp:f.settings.stamp).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const suffix=race?.extra?' • Special election':'';
  if(f.settings.replay&&!race?.november){
   if(race?.callOnly)body.append(note('civicAPI projection • '+f.settings.nightClock(race.calledAt)+' • Awaiting verified totals'));
   if(race?.interrupted)body.append(note(race.copiedArea?'Duplicate report for '+race.copiedArea+' • Previous count held':'Test report excluded • Previous count held'));
   if(v.locals.size&&!v.districtView&&!v.reading){
    const z=amounts({...v,replayTotals:false});
    if(z?.projected){
     const estimate=v.county?z.data.get(v.county)?.out:z.left;
     if(estimate!=null){
      body.append(row('Est. votes outstanding',v.county?r.name:'Entire race',tag(onAir(estimate,true)),()=>{
       a.closePanel();if(v.replayTotals)a.switchTotals();if(!v.volume)a.remaining();
      }));
      if(z.usesPrior)body.append(note('Includes estimates based on 2024 turnout'));
     }
    }
   }
   if(race?.callConflict)body.append(note('Conflicting calls • Uncalled'));
   if(race?.regionalGap)body.append(note('Statewide returns only'));
   if(!v.county&&race?.win&&race.calledAt!=null){
    body.append(row(race.firstCall?'First observed call':'Call time',f.settings.dateTime(race.calledAt),tag(race.win.last,race.win.party)));
   }
   if(!v.county&&v.locals.size){
    const group=v.towns?'Towns':({District:'Districts',Region:'Regions',Parish:'Parishes'})[race.region]||'Counties';
    const reported=[...v.locals.values()].filter(x=>x.total);
    const local=sum(reported,x=>x.total);
    if(race.total||local)body.append(row(group+' with votes',reported.length+' of '+v.locals.size,fmt(local),()=>a.panel('find','county')));
    if(race.total!==local){
     const d=race.total-local;
     body.append(note('Local reports show '+fmt(Math.abs(d))+(d>0?' fewer':' more')+' votes than the race total.'));
    }
   }
   if(race?.department)body.append(note('Pennsylvania Department of State • Nov 4, 12:16 PM ET • Calls from civicAPI'));
  }
  else{
   const source=s==='MI'?'Michigan Department of State':race?.municipalSource?(s==='MA'?'Massachusetts • PD43+':'Rhode Island Board of Elections'):
    race?.hasTowns?'Maine Secretary of State':s==='AK'?'Alaska Division of Elections':race?.december?'civicAPI • '+f.settings.runoffDate:'Call the Map • '+date+' UTC';
   body.append(note(source+suffix+(race?.rcv?' • First choices':r.writesMissing?' • Write-ins separate':'')));
  }
  if(race?.redrawn)tools.append(row('Compare district lines',null,tag('Z'),()=>a.lines(race)));
  if(r.multi)body.append(row('Elected',r.multi.map(i=>r.cs[i].name).join('  •  '),tag(r.multi.length+' seats')));
  if(race?.multi)body.append(note('Multiple selections • Shares of all votes'));
  if(r.combined)body.append(note('Includes nearby townships'));
  if(r.unmapped)body.append(note('Separate return • Outside mapped areas'));
  if(r.partialMargin||r.partialChoices)body.append(note('Incomplete candidate breakdown'));
  if(v.county&&r.part&&v.hist.some(q=>!q.firstRound&&!q.portion))body.append(note('Prior vote covers the entire '+(v.towns?'municipality.':'county.')));
  if(v.county&&v.hist.length&&s==='CT'&&!v.towns)body.append(note('2024 towns grouped by current region'));
 }else if(f.settings.reference&&f.year===2016&&!v.county)body.append(note('Election-night allocation • 306–232'));
 const list=div('breakdown');
 for(const c of r.sorted){
  const ink=v.newLook?tone(c,v.party):candidatesColor(c,v.party);
  const track=div('candidate-bar');track.style.width=share(c.v,r.total)+'%';track.style.background=ink;
  const line=div('breakdown-line',div('breakdown-head',span('',c.name),tag(c.rawParty||c.party,ink),span('breakdown-value',fmt(c.v)+'   ·   '+pct(c.v,r.total)+'%')),div('track',track));
  list.append(line);
 }
 const balance=r.other-sum(r.notable||[],c=>c.v);
 for(const c of r.notable||[])list.append(row(c.name,fmt(c.v),pct(c.v,r.total)+'%'));
 if(balance>0)list.append(row('Other votes',fmt(balance),pct(balance,r.total)+'%'));
 body.append(list,geography);
 if(r.advancing?.length)body.append(row(r.status==='runoff'?'Advance to a runoff':'Advance to the general election',r.advancing.map(i=>r.cs[i]?.name).filter(Boolean).join('  ·  ')));
 if(!finalGap&&r.gap&&r.lead&&!r.multi&&!r.partialMargin)body.append(row(f.mode==='archive'?'Margin':'Current lead',r.lead.name,tag('+'+fmt(r.gap),candidatesColor(r.lead,v.party))));
 addEstimates(body,v);
 addLatest(body,v);
 addMethods(body,v);
 if(methods?.split){
  const {groups,columns}=parts26(v);
  body.append(title('Votes by method'));
  for(const {label,values,n}of groups){
   body.append(row(label,columns.slice(0,2).map(c=>c.last+' '+fmt(values[c.i])).join('  •  '),tag(fmt(n))));
  }
  if(methods.mi)body.append(note('Method totals exclude write-ins'));
 }
 if(!s){
  body.append(row('Electoral votes','Still to be awarded',String(r.remaining),a.road),row('Closest states','Uncalled races',null,()=>a.panel('find','close')));
 }else{
  if(!race?.houseLocal&&r.territory?.length)body.append(row('Counties in District '+r.district,r.territory.join(' • ')));
  if(v.hist.length)tools.append(row('Compare elections',null,tag(']'),()=>a.panel('history')));
  if(v.locals.size&&!v.county){
   if(f.mode==='archive'||f.settings.replay){body.append(row(v.towns?'Town returns':({District:'Reporting districts',Parish:'Parish returns',Region:'Reporting regions'})[v.race?.region]||'County returns',v.locals.size===1?'1 reporting unit':fmt(v.locals.size)+' reporting units',null,()=>a.panel('find','county')));return}
   if(race?.houseLocal&&v.locals.size<=6)return;
   const remaining=[...v.locals.values()].filter(x=>!x.done&&x.expected>x.total).sort((a,b)=>(b.expected-b.total)-(a.expected-a.total));
   if(remaining.length)body.append(title('Most votes still out'));
   for(const q of remaining.slice(0,12))body.append(row(q.name,pctIn(q),'~'+fmt(q.expected-q.total),()=>{a.closePanel();a.selectCounty(q.id)}));
  }
 }
}
function history(body,v,a){
 if(v.selection){body.append(title(v.selection.caption+' • Same areas'));v={...v,shown:v.selection.result}}
 if(!v.hist.length){body.append(note('There are no earlier results for this place.'));return}
 if(!v.primary&&!v.road)body.append(row('Compare maps',null,tag('Shift+L','I'),()=>a.panel('compare')));
 const margin=v.primary?null:comparableMargin(v.shown);
 for(const [i,r] of v.hist.entries()){
  const m=comparableMargin(r);
  const diff=margin!=null&&m!=null?margin-m:0;
  const prefix=Math.abs(diff)<.05?'Even':(diff>0?'D':'R')+' +'+Math.abs(diff).toFixed(1);
  const line=div('history-entry');
  const sameArea=!v.shown?.part||r.portion||r.firstRound;
  line.append(row(r.firstRound?'Nov 3, 2026 • House':r.year+' '+office(r.type)+(r.party?' primary':''),fmt(r.total)+' votes',sameArea&&margin!=null&&m!=null?tag('Shift '+prefix,Math.abs(diff)<.05?'U':diff>0?'D':'R'):null));
  const origin=r.airHistory?'NBC News • '+(r.airFrame||'Nov 3'):r.blockEstimate?'Est. on 2026 boundaries':
   r.byDistrict&&!v.frame.settings.reference&&(r.portion||r.reallocated)?r.portion?'Est. in district':'Est. on current boundaries':null;
  const detail=[!sameArea?'Countywide':null,origin,r.novemberBallot?'November':null,r.rankedNote,r.extra&&r.historical?'Special election':null].filter(Boolean);
  if(detail.length)line.append(note(detail.join(' • ')));
  for(const c of r.sorted.slice(0,3))line.append(div('detail-cand',tag(c.party,c.party),span('',c.name),span('number',pct(c.v,r.total)+'%')));
  const choices=div('chips comparison-chips26');
  if(i<v.historyLimit)choices.append(chip(v.historyCount>i?'Collapse here':'Show on board',()=>{a.closePanel();a.goToYear(i)},v.historyCount>i));
  if(i>0&&!v.primary)choices.append(chip('Show first',()=>a.compare(keyFor(r),'first')));
  if(sameArea&&!v.primary&&!v.road&&comparisons(v).list.some(x=>x.key===keyFor(r)))choices.append(chip('Map',()=>a.compare(keyFor(r),'then'),v.layer?.key===keyFor(r)));
  line.append(choices);
  body.append(line);
 }
}
function comparePanel(body,v,a){
 const {list,count}=comparisons(v),active=list.find(x=>x.key===v.layer?.key)||list.find(x=>x.key===v.pin)||list[0];
 if(!active){
  body.append(note('No matching earlier returns'));
  if(v.hist.length)body.append(row('Earlier vote totals',null,tag(']'),()=>a.panel('history')));
  if(v.layer)body.append(chip('Current results',()=>a.compare(null,'call')));
  return;
 }
 const level=v.nationMap||v.state&&v.locals.size&&!v.districtView?'local areas':v.type==='usHouse'?'districts':'races';
 const compare=changes(active);
 const {D,R}=compare.count;
 const current=layerName(active.example);
 const places=level==='local areas';
 const options=div('compare-choices26');
 const when=v.frame.year;
 for(const x of list){
  const r=x.example,match=active.key===x.key;
  const bar=div('compare-options26'+(match?' selected-baseline26':''));
  const info=div('compare-head26',flexText(layerName(r),'compare-office26'),span('compare-total26',x.rows.size+' / '+count));
  const buttons=div('chips');
  for(const [k,label]of [['then','Map'],['shift','Shift'],['changes','Flips']]){
   const b=chip(label,()=>a.compare(x.key,k),v.layer?.key===x.key&&k===v.mapMode);
   b.title=b.ariaLabel=layerName(r)+' • '+label;
   buttons.append(b);
  }
  bar.append(info,buttons);
  options.append(bar);
 }
 body.append(title(when+' vs. '+current),
  div('stat-grid',stat(places?'New Dem leads':'Flipped to Dem',fmt(D)),stat(places?'New GOP leads':'Flipped to GOP',fmt(R))),
  note('Flips • Gray for no match, white for held'));
 if(v.layer)body.append(chip('Back to results',()=>a.compare(null,'call')));
 body.append(title('Matched '+level),options);
 if(v.hist.length)body.append(row('Side-by-side totals',null,tag(']'),()=>a.panel('history')));
 if(compare.items.length){
  body.append(title(places?'New leads • '+current:'Flips • '+current));
  for(const x of compare.items.slice(0,60)){
   const desc=x.diff==null?'':Math.abs(x.diff)<.05?'Even':(x.diff>0?'D +':'R +')+Math.abs(x.diff).toFixed(1)+' pts';
   const place=v.nationMap?x.race.state+' • '+x.name:x.name;
   body.append(row(place,desc,tag('To '+x.side,x.side),()=>a.choose(x.race,x.local?x.r.id:null)));
  }
  if(compare.items.length>60)body.append(note('Top 60 by reported vote'));
 }
}
function timePanel(body,v,a){
 const f=v.frame,p=a.play;
 if(f.settings.simulator){require('./sim-play').chronology(body,v,a,{title,note,row,tag,chip,stat,div});return}
 if(f.mode==='archive'&&!f.settings.replay){
  if(f.settings.midterms)body.append(row('Election night replay',null,tag('T','D'),a.replay.go));
  body.append(row('Election results',null,tag(String(f.year)),()=>a.panel('years')),
   row('Race calls',null,tag(fmt(v.races.filter(resolved).length)+' / '+v.races.length),()=>a.panel('calls')));
  return;
 }
 body.append(div('stat-grid',stat(f.settings.replay?f.settings.nightDate(f.t):'Eastern time',f.settings.replay?f.settings.nightClock(f.t):clock(f.t,f.base)),stat('Race calls',fmt(v.races.filter(resolved).length)+' / '+v.races.length)));
 body.append(row('Call log',null,tag('Shift+C'),()=>a.panel('calls')));
 if(f.settings.replay){
  const cursor=a.replay,precise=cursor.detailed();
  if(!f.settings.runoff){
   body.append(row(precise?'Quick replay':'As reported',null,tag('Shift+T'),cursor.switchMode,'switch-clock26'));
   clockEntry(body,cursor,f.settings.preRoll?-f.settings.preRoll:Math.min(36000,Math.round(f.t*36)));
  }
  if(f.settings.preRoll)body.append(row('Jump to 6 PM',null,tag('First close'),()=>cursor.jump(0)));
  else if(!f.settings.runoff)body.append(row('Before polls close','5:31 PM ET',tag('Countdown'),()=>a.studioStop('gallery')));
  body.append(title('Election night replay'),div('chips',
   chip('Previous',()=>cursor.step(-1)),chip(cursor.running()?'Pause':cursor.index()===cursor.end()?'Restart':'Play',cursor.toggle,true),
   chip('Next',()=>cursor.step(1)),...(f.settings.preRoll||precise?[]:[chip(cursor.speed()+' speed',cursor.changeRate)])));
  if(precise){
   body.append(div('chips speed-options26',...cursor.factors.map(n=>chip(n+'×',()=>cursor.speedAt(n),cursor.speed()===n+'×'))),
    div('chips',...[-60,-1,1,60].map(n=>chip((n>0?'+':'−')+(Math.abs(n)===1?'1 sec':'1 min'),()=>cursor.jump(cursor.index()+n)))));
  }
  body.append(row(f.settings.runoff?'November results':'Results archive',null,null,cursor.finish));
  if(precise)body.append(note('civicAPI • 6 PM–4 AM ET'));
  else body.append(note(f.settings.runoff?'Louisiana runoffs • civicAPI':'civicAPI • Pennsylvania Department of State'));
  let last='',grid=null;
  for(const [i,t] of cursor.marks().entries()){
   const date=f.settings.nightDate(t);
   if(last!==date){
    grid=div('step-grid26');body.append(title(date+' • Eastern time'),grid);last=date;
   }
   const jump=chip(f.settings.nightClock(t).replace(' ET',''),()=>cursor.mark(i),!f.settings.preRoll&&(precise?Math.round(t*36)===cursor.index():i===cursor.index()));
   jump.dataset.index=i;grid.append(jump);
  }
 }
 if(p&&a.review?.enabled()){
  const snapshots=a.review,latest=snapshots.live();
  if(snapshots.active()){
   const live=span('review-label26','Live   '+clock(latest.t,latest.base));
   body.append(row(live,'Return to the current count',tag('End'),snapshots.finish));
  }else if(snapshots.end())body.append(row('Earlier returns',null,tag('Shift+T'),snapshots.toggle));
 }
 if(p){
  const live=a.review?.live()||f;
  body.append(title(a.review?.active()?'Live game speed':'Playback'));
  const choices=div('chips');
  for(let i=1;i<=p.labels.length;i++){
   const c=chip(p.labels[i-1],()=>{a.speed(i);a.panel('clock')},p.selected()===i);
   c.disabled=live.t>=live.max;choices.append(c);
  }
  body.append(choices);
  if(!a.review?.active()&&p.canFinish?.()&&f.t>=f.max)body.append(row('Finish election night','Return to the campaign',null,()=>a.panel('finish')));
  if(!a.review?.active()&&p.canSkip()&&f.t<f.max)body.append(row('Skip to end','Use the game’s final count',null,()=>a.panel('skip')));
 }
 if(p&&a.review?.enabled()&&a.review.end()){
  const snaps=a.review,marks=snaps.marks(),grid=div('step-grid26 past-clock26');
  for(let n=marks.length-1;n>=0;n--){
   const label=n===marks.length-1?'Live':clock(marks[n],f.base).replace(' ET','');
   const item=chip(label,()=>snaps.go(n),n===snaps.index());item.dataset.observed=n;grid.append(item);
  }
  body.append(title('Earlier returns'),grid);
 }
 const times=schedule(f),around=onAirClosing(f),upcoming=times.filter(x=>x.t>f.t&&x!==around);
 const slots=around?[around,...upcoming]:upcoming;
 if(!slots.length)return;
 body.append(title(around?'Poll closings':'Next poll closings'));
 for(const group of slots){
  const live=group===around,short=group.label.replace(':00','');
  const desc=group.states.map(z=>z.state+(z.wave==='first'?' (part)':z.wave==='last'?' (rest)':'')).join('  ·  ');
  const label=live?group.t>f.t?'Next':'Closed':String(group.states.length);
  body.append(row(short,desc,tag(label,live?'D':'U')));
  if(!live)continue;
  const visit=div('chips poll-visits26');
  for(const z of group.states){
   const preferred=v.groups.get(z.state)||[];
   const fallback=f.races.find(r=>r.state===z.state&&r.district==null)||f.races.find(r=>r.state===z.state);
   if(!preferred.length&&!fallback)continue;
   const c=chip(z.state,()=>preferred.length?a.selectState(z.state):a.choose(fallback),v.state===z.state);
   c.title=names[z.state]+(z.wave==='last'&&z.where?' • '+z.where:'');
   c.setAttribute('aria-label',c.title);
   visit.append(c);
  }
  body.append(visit);
 }
}
function whatIf(body,v,a,initial){
 const road=v.road;if(!road)return;
 const s=road.races.find(r=>r.state===initial)||road.races[0];
 const [x,y]=road.parties,choice=road.values.get(s.state);
 const controls=div('allocation');
 let n=choice[0];
 const label=div('allocation-label');
 const render=()=>label.replaceChildren(tag(x.last+'  '+n,x.party),tag(y.last+'  '+(s.weight-n),y.party));
 const input=el('input','range');input.type='range';input.min='0';input.max=String(s.weight);input.value=n;input.setAttribute('aria-label',x.last+' electors');
 input.addEventListener('input',()=>{n=+input.value;render()});render();
 controls.append(title(names[s.state]+'  •  '+s.weight+' electoral votes'),label,input,div('chips',chip('Apply split',()=>{road.paint(s.state,'split',n);a.closePanel()},true),chip('Restore',()=>{road.paint(s.state,'reset');a.closePanel()})));
 body.append(controls);
 body.append(title('Select state'));
 const choices=div('chips');
 for(const r of road.races.slice().sort((a,b)=>a.state.localeCompare(b.state)))choices.append(chip(r.state,()=>a.panel('split',r.state),r.state===s.state));
 body.append(choices);
}
function layers(body,v,a){
 const p=a.settings;
 const buttonMode=(k,label,desc)=>{
  const active=v.mapMode===k&&!v.volume;
  const line=row(label,null,active?tag('On','D'):null,()=>{a.closePanel();a.mode(k)},'layer-choice26');
  line.title=desc;line.setAttribute('aria-pressed',String(active));body.append(line);
 };
 buttonMode('call','Projections','Called races and local leaders');
 if(v.frame.mode!=='archive'){
  buttonMode('lead','Leaders','Current leaders, including uncalled races');
  buttonMode('in','Percent in','Share of expected votes reported');
 }
 if(!v.primary){
  buttonMode('margin','Margin','Gap between first and second');
  if(v.hist.length||!v.state)buttonMode('shift','Shift','Change in the Democratic minus Republican margin');
  if(!v.road)body.append(row('Compare maps',null,tag('Shift+L','I'),()=>a.panel('compare')));
 }
 if(v.hist.length)body.append(row('Past elections',null,tag(']'),()=>a.panel('history')));
 require('./areaGroup').link(body,v,a,row,tag);
 body.append(title('Map'));
 if(v.state&&a.map.canFollow())body.append(row(a.map.following()?'Stop following':'Zoom to selection',null,tag('Shift+Z'),()=>{a.closePanel();a.map.follow()}));
 if(v.race?.hasTowns&&!v.overview)body.append(row(v.towns?v.race?.region==='Region'?'Planning regions':'County map':'Town map',null,tag('U'),()=>a.toggleTowns()));
 if(v.state&&v.hasDistrict&&v.race?.hasCounties)body.append(row(v.detail?'Show districts':v.state==='LA'?'Show parishes':'Show counties',null,tag('X'),a.detail));
 if(!v.state&&v.races.some(r=>r.hasCounties)&&(v.races.length<=51||(v.frame.settings.midterms||v.races.some(r=>r.houseLocal))&&v.type==='usHouse'))body.append(row(v.nationMap?v.type==='usHouse'?'District map':'State map':'National county map',null,tag('M'),()=>a.counties()));
 if(v.state)body.append(row('City labels',null,tag(p.cities&&!p.labels?'On':'Off'),()=>{a.closePanel();a.toggleCities()}));
 const label=v.state?v.districtView?'District numbers':v.towns?'Town names':v.state==='LA'?'Parish names':'County names':'State abbreviations';
 body.append(row(label,null,tag(p.labels?'On':'Off'),()=>{a.closePanel();a.setSetting('labels',!p.labels)}),
  row('Fit map',null,tag('0'),()=>{a.closePanel();a.map.fit()}));
}
function help(body,v,a){
 const prefs=a.settings,{frame:f}=v,sim=f.settings.simulator;
 const setting=(key,name,hint,reverse=false)=>{
  const enabled=!!prefs[key]!==reverse;
  const item=row(name,null,tag(enabled?'On':'Off',enabled?'D':'U'),()=>a.setSetting(key,!prefs[key]),'switch26');
  item.setAttribute('aria-pressed',String(enabled));
  if(hint){item.title=hint;item.setAttribute('aria-description',hint)}
  return item;
 };
 const style=div('board-presets26');
 const active=prefs.classic?'classic':prefs.decision?'decision':'modern';
 for(const [k,y,n] of [['decision','2026','Decision'],['modern','2024','Studio'],['classic','2020','Classic']]){
  const opt=button('skin26'+(k===active?' chosen26':''),'Use '+y+' graphics',()=>a.setSetting('style',k),span('skin-year26',y),span('skin-name26',n));
  opt.setAttribute('aria-pressed',String(k===active));style.append(opt);
 }
 body.append(style);
 const keys=el('details','keys26',el('summary','menu-line',span('menu-name','Keyboard shortcuts'),icon('down',20,2.7)));
 body.append(keys);
 if(v.newLook)body.append(row('Hands-free coverage',null,tag('Shift+Space','D'),()=>a.panel('coverage')));
 body.append(row('Saved views',null,tag('Shift+F'),a.openViews));
 if(f.settings.reference)body.append(row('2026 studio guide',null,tag('Shift+G','D'),()=>a.panel('studioGuide')));
 if(active==='decision'){
  body.append(setting('single','Dual monitors','D',true));
  if(!prefs.single){
   body.append(setting('plain','Kornacki Cam','Studio graphics and results strip',true));
   if(!prefs.plain)body.append(setting('framed','Studio camera','Shift+D'),setting('floor','Floor camera','Shift+A'),setting('crawl','Rotate results strip','K'));
   if(v.dual&&a.canHold())body.append(row(a.isHeld()?'Release result':'Hold on left monitor',null,tag('Shift+K'),a.holdRace));
   if(v.dual)body.append(row('Left monitor',null,tag('Shift+J'),a.monitorMenu));
  }
  if(f.settings.estimate&&!v.primary)body.append(setting('leans','Show leans','90% probability with at least 25% in'));
  if(!v.primary&&(f.mode!=='archive'||f.settings.midterms))body.append(setting('cutaways','Automatic projections','Shift+V'));
 }
 body.append(setting('fitHistory','Fit map beside comparisons'),setting('lock','Keep playback controls visible','T'),
  setting('motion','Map transitions and rotation'),setting('tips','Hover details'),setting('cities','City labels'),setting('labels','Geographic labels','L'));
 if(!a.standalone){
  if(a.maps?.show)body.append(row('Election coverage',null,tag('Edit'),a.maps.show));
  if(a.maps?.settings.opening!=='maps')body.append(setting('auto','Open on election night'));
  body.append(setting('startButton','Main menu button','Shift+B'),
   setting('simButton','Election Simulator buttons','Big Board and Calc + watch'));
  if(sim?.preset)body.append(setting('presetPhotos','2024 candidate photos','Shift+P'));
  if(!f.settings.reference&&(!sim?.preset||sim.preset<sim.field))body.append(setting('studioHeads','Studio portraits','Generated faces for fictional candidates • Shift+P'));
 }
 if(f.settings.midterms){
  body.append(row('Election night replay',f.settings.replay?f.settings.date:null,tag('T'),a.replay.go));
  if(!f.settings.runoff)body.append(row(a.replay.detailed()?'Quick replay':'As reported',null,tag('Shift+T'),a.replay.switchMode));
  if(f.settings.replay)body.append(row(f.settings.runoff?'November results':'Results archive',null,null,a.replay.finish));
  if(!f.settings.runoff)body.append(row('Louisiana runoffs',null,tag('Dec 12'),()=>a.runoff()));
 }
 if(f.settings.reference)body.append(row('U.S. election archive',null,tag(String(f.year)),()=>a.panel('years')));
 if(f.settings.nomination)body.append(row('Race to nomination',null,tag('N'),()=>a.panel('nomination')));
 if(require('./pollboard').hasSurveys(v))body.append(row(f.settings.midterms?'NBC News poll':'Pre-election polls',null,tag('Shift+U'),()=>a.openSurvey()));
 if(f.settings.nationalPoll)body.append(row('Voter Poll',null,null,()=>a.panel('polling')));
 if(f.settings.exitPoll?.(null))body.append(row('Exit polls',null,null,()=>a.panel('exitpoll')));
 body.append(row('Sources and photo credits',null,null,()=>a.panel('credits')));
 const shortcut=(label,key)=>keys.append(div('shortcut',span('',label),span('shortcut-key',key)));
 for(const [k,d] of [['B','Return to game'],['Esc','Back'],['Space','Play / pause'],['T',f.settings.midterms?'Replay controls':f.mode==='archive'?'Election years':'Playback controls'],[a.standalone?'B / G':'G','Board gallery'],['V','Board style'],
   ['F','Find race or county'],['Home','National results'],['1 – 4','President, Senate, Governor, House'],['Y','Scoreboard'],['Shift+Y','Projection screen'],['Shift+L','Compare maps'],
   ['Shift+W','Watch list'],['Shift+C','Race calls'],['[   ]','Earlier returns'],['←   →','Previous / next race'],['Shift+Z','Follow selection'],['P   C','Draw / clear'],['Ctrl+Z / Y','Undo / redo'],
   ['+   −   0','Zoom / fit'],['M','National county map'],['L','Labels'],['S','Statistics']]){
  if(a.standalone&&k==='B')continue;
  if(!a.play&&k==='Space'&&!f.settings.midterms)continue;
  if(v.primary&&['Shift+L','Y','Shift+Y'].includes(k))continue;
  shortcut(d,k);
 }
 if(f.settings.reference)shortcut('2026 studio guide','Shift+G');
 if(v.hasPres){shortcut('Road to 270','R');shortcut('Battlegrounds','W')}
 if(active==='decision'){
  for(const [k,d] of [['D','Dual monitors'],['Shift+A','Floor camera'],['Shift+D','Studio camera'],['Q','Left monitor'],['K','Hold results strip'],[',   .','Step through strip'],
    ['Shift+Space','Hands-free coverage'],['N / Shift+N','Next / previous view'],['A','Community profile'],['E','Votes remaining'],['Shift+M','Vote math'],['Shift+S','Combine areas'],['Shift+1–9','Save / recall view'],['Shift+F','Saved views']])shortcut(d,k);
  if(f.groups.get('usSenate')?.some(r=>!r.party))shortcut('Senate What If','I');
  if(f.groups.get('usHouse')?.some(r=>!r.party))shortcut('House lists','J');
 }
 if(f.groups.has('usHouse')){
  shortcut('District / county map','X');
  if(v.newLook)shortcut('Fit district / state','Shift+X');
  if(f.settings.midterms||f.districts?.countySeats)shortcut('House by district','Shift+H');
  if(f.settings.midterms||f.settings.lineStudy)shortcut('Redistricting','Z');
 }
 if(v.race?.hasTowns||f.settings.midterms)shortcut('Town map','U');
 if(v.race?.rcv)shortcut('Ranked-choice rounds','O');
 else if(f.settings.runoff||v.race?.december||v.race?.status==='runoff'&&f.settings.midterms)shortcut('Runoff / first ballot','O');
 if(f.mode==='desk'||f.settings.midterms&&!f.settings.replay)shortcut('Voting methods','Shift+E');
 if(a.review?.enabled()){
  shortcut('Review count','Shift+T');shortcut('Previous / next count','Page Up / Down');shortcut('Live count','End');
 }else if(f.settings.midterms){
  if(!f.settings.runoff)shortcut('Replay mode','Shift+T');
  shortcut('Previous / next report','Page Up / Down');
 }
 if(f.settings.trace)shortcut('Vote history','Shift+Q');
}
function campaignYears(body,v,a){
 const f=v.frame;
 const offices=[['president','Pres.'],['usSenate','Senate'],['usHouse','House'],['governor','Gov.']];
 body.append(title('General elections'));
 const list=div('saved-table26');
 list.append(div('saved-head26',span('','Year'),...offices.map(([,label])=>span('',label))));
 for(const {year,types}of f.settings.catalogue){
  const line=div('saved-row26',span('saved-year26',year));
  line.dataset.year=year;
  for(const [code,abbr]of offices){
   const current=f.year===year&&v.type===code;
   if(!types.includes(code)){line.append(span('','—'));continue}
   const target=button('saved-type26'+(current?' shown26':''),year+' '+office(code),()=>a.showYear(year,code),abbr);
   target.dataset.office=code;target.setAttribute('aria-pressed',String(current));
   line.append(target);
  }
  list.append(line);
 }
 body.append(list);
}
function panels(key,arg,v,a){
 const titles={crossings:'House by district',areaGroup:'Selected areas',coverage:'Hands-free coverage',math:'Vote math • What if',pollPreview:'Voter Poll',views:'Saved views',studioGuide:'Studio guide',watch:'Races to watch',compare:'Compare maps',methods:'Voting methods',releases:'Vote history',place:'Community profile',credits:'Sources and credits',layers:'Layers',nomination:'Race to nomination',finish:'Finish election night?',senate:'Senate • What if?',leadership:'Congressional leadership',exitpoll:'Exit polls',help:'Board controls',stats:office(v.type)+' statistics',gallery:'Board gallery',find:office(v.type)+' results','state-races':names[v.state]||'Races','area-seats':arg?.title||(key==='area-seats'?counties(v.state).find(c=>c.k===arg)?.n:null)||'Districts',races:'Select a race',history:'Previous elections',clock:v.frame.settings.simulator?'Election Simulator':'Election clock',calls:'Race calls',skip:'Skip to end?',years:v.frame.settings.reference?'US election results':'Campaign archive',split:'Split electoral votes'};
 const wide=key==='exitpoll'||key==='nomination'||key==='finish'||key==='gallery'||key==='skip'||key==='senate';
 const body=div('sheet-body');
 switch(key){
  case 'pollPreview':{
   if(!v.frame.settings.midterms)break;
   const topics=require('../data/poll26.json');
   const kit=require('./voterkit'),region=kit.initial(v,arg);
   const go=topic=>{
    a.showYear(2026);
    a.panel('polling',{region,topic});
   };
   body.append(row('NBC News poll','October 28–30, 2026  •  Pre-election readings',tag('Shift+U'),()=>a.openSurvey(0)),title('The Voter Poll by SSRS'),note(kit.subject(region)+' voter groups are available in the results archive. Choose a topic to leave the replay. Use States to see a different race.'),
    row('Back to election night',v.frame.settings.date,tag('Replay'),()=>a.panel('gallery')));
   for(const [i,q] of topics.entries())body.append(row(q.title,'View the full survey',tag(q.tab),()=>go(i)));
   break;
  }
  case 'coverage':require('./coverage').panel(body,v,a,{row,note,title,tag});break;
  case 'views':views.savedPanel(body,a,{row,note,title,tag});break;
  case 'gallery':gallery(body,v,a);break;
  case 'nomination':nomination(body,v,a);break;
  case 'senate':senateScenario(body,v,a);break;
  case 'leadership':leadership(body,v,a);break;
  case 'exitpoll':exitPoll(body,v,a,arg);break;
  case 'find': case 'state-races': case 'area-seats':raceFinder(body,v,a,key,arg);break;
  case 'races':showRace(body,v,a);break;
  case 'methods':{
   body.append(methodsBoard(v,a,null,true)||note('A breakdown is unavailable for this selection.'));break;
  }
  case 'math':{
   body.append(mathBoard(v,a,a.closePanel,true)||note('Choose another race to test a margin.'));
   break;
  }
  case 'releases':{
   const view=batchBoard(v,a,a.closePanel,true);
   if(view)body.append(view);
   else body.append(note('Vote history is unavailable for this selection.'));
   break;
  }
  case 'crossings':{
   const board=crossingBoard(v,a,a.closePanel,true);
   if(!board)return null;
   body.append(board);break;
  }
  case 'place':{
   const view=placeBoard(v,a,a.closePanel,true);
   if(!view)return null;
   body.append(view);break;
  }
  case 'areaGroup':require('./areaGroup').panel(body,v,a,{title,row,note,tag,chip,resultLabel});break;
  case 'stats':stats(body,v,a);break;
  case 'clock':timePanel(body,v,a);break;
  case 'compare':comparePanel(body,v,a);break;
  case 'history':history(body,v,a);break;
  case 'split':whatIf(body,v,a,arg);break;
  case 'help':help(body,v,a);break;
  case 'layers':layers(body,v,a);break;
  case 'credits':{
   const source=a.credits?.()||'See SOURCES.md, PORTRAITS.txt and the accompanying licenses in the Big Board directory.';
   body.append(div('sources-view26','Big Board v1.1.3 • Unofficial mod for The Political Process. No affiliation with NBC News.\n\n'+source));break;
  }
  case 'years':
   if(v.frame.settings.campaignArchive){campaignYears(body,v,a);break}
   if(v.frame.settings.reference)body.append(row('2026 studio guide',views.stops.length+' boards with broadcast times',tag('Tour'),()=>a.panel('studioGuide')));
   if(v.frame.settings.reference)body.append(row('2026 election night replay','Nov 3 to Nov 20  •  47 reports  •  civicAPI',v.frame.settings.replay&&!v.frame.settings.runoff?tag('On screen','D'):tag('▶'),()=>{
    if(!v.frame.settings.midterms)a.showYear(2026);
    if(v.frame.settings.runoff)a.replay.november();else a.replay.go();
   }));
   if(v.frame.settings.reference)body.append(row('2026 Louisiana runoffs','Dec 12  •  House districts 5 and 6  •  civicAPI',v.frame.settings.runoff?tag('On screen','D'):tag('▶'),()=>a.runoff()));
   if(v.frame.settings.reference)body.append(row('November 3 • Original ballot','All House candidates before the runoffs',v.frame.settings.midterms&&!v.frame.settings.replay&&!v.frame.settings.novemberReference?tag('On screen','D'):null,a.firstBallot));
   for(const y of v.frame.settings.years||[])body.append(row(String(y)+(v.frame.settings.reference&&+y===2026?' Midterms':' President'),v.frame.settings.reference?({2026:'All offices through the December runoffs',2024:'Trump • Harris',2020:'Biden • Trump',2016:'Clinton • Trump',2012:'Obama • Romney',2008:'Obama • McCain'})[y]:'Campaign results',+v.frame.year===+y&&!v.frame.settings.replay&&(+y!==2026||v.frame.settings.novemberReference)?tag('On screen','D'):null,()=>a.showYear(y)));
   if(v.frame.settings.reference){
    body.append(row('Data and photo credits','Sources, methods and licenses',null,()=>a.panel('credits')));
    body.append(note('Call the Map • CC BY 4.0   /   civicAPI'));
   }
   break;
  case 'calls':callPanel(body,v,a,arg);break;
  case 'watch':watchPanel(body,v,a);break;
  case 'finish':body.append(note('Return to your campaign with the game’s results. This closes election night and clears any temporary scenarios or markings.'),div('chips',chip('Keep viewing',a.closePanel),chip('Finish election night',a.finish,true)));break;
  case 'skip':body.append(note('This advances the game to the end of election night. You won’t be able to rewind the live count.'),div('chips',chip('Keep watching',a.closePanel),chip('Skip to end',a.skip,true)));break;
  default:return null;
 }
 const close=button('panel-close','Close • Esc',a.closePanel,icon('close',25,2.8));
 const mark=['nomination','exitpoll','senate','stats','leadership'].includes(key)?button('panel-write','Draw on this board • P',a.writeOnPanel,icon('pen',22,2)):null;
 const nav=div('sheet-header',key==='gallery'?peacock():null,flexText(titles[key],'panel-title'),mark,close);
 const box=div('sheet '+key+'-panel',nav,body);
 box.setAttribute('role','dialog');box.setAttribute('aria-label',titles[key]);box.setAttribute('aria-modal','true');
 const bg=div('shade'+(wide?' centered':''),box);
 bg.addEventListener('click',e=>{if(e.target===bg)a.closePanel()});
 return bg;
}
module.exports={panels};
