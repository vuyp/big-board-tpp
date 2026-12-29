'use strict';
// All of the art is generated locally. The base for a single display is
// 1440 x 810, with an optional adjacent portrait screen at the same scale.
const {div,span,svg,button,peacock,flexText,fmt,pct,clip,icon,primaryColor}=require('./ui');
const {leans}=require('./lean');
const {office,names,shortCounty,partyName}=require('./names');
const {pointMargin,displayPct,stageName}=require('./results');
const hue={D:'#006ab9',R:'#d73632',I:'#646c78',U:'#f8f8fa',off:'#737e93',G:'#17874b',L:'#c79610',O:'#676c78',yellow:'#ffbf26',navy:'#14264f'};
const tone=(c,p=null)=>!c?hue.U:p?primaryColor(p==='N'?c.party:p,c.tint??c.i):c.tint>0?(['#0a3f78','#9b1822','#3f4754'][c.party==='D'?0:c.party==='R'?1:2]):hue[c.rawParty||c.party]||hue.I;
const digits=(v,t)=>v===t&&t?'100':pct(v,t);
const printRace=r=>!r?'':r.district!=null?r.state+'-'+(r.ref?.endsWith('-AL')?'AL':r.district):r.state;
const flag=()=>svg('svg',{class:'swoop26',viewBox:'0 0 108 80','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'},
 svg('path',{d:'M.5 19.2C.2 6.2 13.5-1 28.9 4.7C40 8.8 36.1 18.6 33.2 25.7L12.5 76.4L6.9 33.3C6.4 29.4 9.4 25.7 14 24.8C13.5 20.4 8.3 17.3.5 19.2Z',fill:'#122657'}),
 svg('path',{d:'M32.1 3.4C49.7 12.9 78.7 -5.7 96.2 7.4C100.3 10.3 102.8 15.6 104 22.9C85.9 3.7 61.1 23.8 39.5 18.5C40.5 12.7 38.7 7.2 32.1 3.4Z',fill:'#f1322b'}),
 svg('path',{d:'M36.5 27.4C56.8 31.5 91.3 6.8 106 33.4L106 46.3C86 23.2 59.3 44.5 29.8 43.8Z',fill:'#f1322b'}),
 svg('path',{d:'M26.5 52.7C52.5 51.1 85 24.5 105.7 56L100.8 74.5C75.7 45.8 45.1 73 15.9 76.6Z',fill:'#f1322b'}));
function tick(){
 return svg('svg',{class:'winner26',viewBox:'0 0 58 49','aria-hidden':'true'},
 svg('path',{d:'M43.7 24A20 20 0 1 1 36.6 8.6',stroke:'#ffda28','stroke-width':3.55,fill:'none'}),
 svg('path',{d:'M9 19H21L26.6 25.2Q37 9 46 5L56 3Q41 15 28.3 37H22Z',fill:'#ffd52c'}));
}
function year26(y,kind='full'){
 const node=div('year26 '+kind,flag());
 if(kind!=='flag')node.append(span('year26-type',kind==='short'&&y!=='SIM'?String(y).slice(-2):y));
 return node;
}
const wordmark=()=>div('news26',peacock(),span('','NBC NEWS'));
function lockup(y){
 return div('decision26',div('crest26',span('hair26'),wordmark(),span('hair26')),
  div('lock26',flag(),div('election26',span('edition26','Decision'),span('edition-year26',String(y)))));
}
function countBox(amount,a,b){
 return div('goal26',span('amount26',amount),div('goal-text26',div('',a),div('',b)));
}
function shiftMark(gain,party='D',text){
 return div('net26 '+party,div('net-left26',span('',text||(party==='D'?'Dems':'GOP')),span('','Net gain')),
  span('net-val26',(gain>0?'+':'')+String(gain).replace('-','−')));
}
function tallyPair(ch){
 const card=div('score-pair26');
 for(const party of ['D','R','I']){
  if(party==='I'&&!ch.I)continue;
  const item=div('score-now26 '+party,span('side-now26',party==='D'?'Dem':party==='R'?'Rep':'Ind'),span('count-now26',ch[party]));
  item.style.setProperty('--party',hue[party]);card.append(item);
 }
 card.classList.toggle('three26',!!ch.I);
 return card;
}
function header26(v,a){
 const {state:s,race:r,type,frame:f,primary}=v;
 const t=office(type),brand=button('go-us26 go-us','United States • Home',a.national,year26(f.year));
 let subject=s?r?.localName||names[s]:t;
 const sub=s?(type==='president'?primary?'Primary':'':t):primary?(v.party==='N'?'':v.party==='R'?'GOP':'Dem')+' Primary':'';
 const name=button('title-tap26 title-tap',s?'Select state • F':'Choose a race • F',()=>a.panel('find'));
 if(sub)name.append(flexText(sub,'office26'));
 const title=flexText(subject,'place26 headline-title26');
 if(r?.extra&&s&&!v.overview&&!/runoff/i.test(r.stage)){
  title.firstElementChild.append(span('special-mark26','Special election'));
 }
 name.append(title);
 const head=div('header26',brand,name);
 if(v.showControl){
  const box=div('header-control26',div('chamber-won26',span('',v.control.side==='D'?'Dem':'GOP'),span('','Control')),tick());
  box.style.setProperty('--party',hue[v.control.side]);head.append(box);
 }else if(v.showGain)head.append(Number.isFinite(v.reading?.airNet)&&!a.session.net?.[type]?shiftMark(v.reading.airNet):a.netTile({count:v.ledger}));
 else if(v.showCounts)head.append(tallyPair(v.ledger));
 else if(s){
  if(v.overview)head.append(countBox(v.stateRaces.length,'House','districts'));
  else if(primary||/runoff/i.test(r?.stage))head.append(flexText(r.december?'Runoff • Dec 12':stageName(r),'docket26'));
  else if(v.county||v.reading&&!v.reading.battleground){}
  else if(v.reading?.openSeat)head.append(div('choice-law26',flexText('Battleground','docket26'),span('majority-law26','Open seat')));
  else if(v.reading?.battleground||r?.battleground||(r?.battleground==null&&['president','usSenate','governor'].includes(type)&&Math.abs(pointMargin(f.history(r,null,f.year)[0])??100)<6)){
   head.append(r?.rule50?div('choice-law26',flexText('Battleground','docket26'),span('majority-law26','50% rule')):flexText('Battleground','docket26'));
  }else if(r?.rule50)head.append(flexText('50% rule','docket26'));
  else if(type==='president'&&r?.weight)head.append(countBox(r.weight,'Electoral',r.weight===1?'Vote':'Votes'));

 }else if(!primary&&v.national?.threshold)head.append(countBox(v.national.threshold,'Needed','to win'));
 else if(!primary&&v.chamber?.full)head.append(countBox(v.chamber.majority,'Needed','for control'));
 else if(v.races.length)head.append(countBox(v.races.length,v.races.length===1?'Race':'Races','on ballot'));
 if(!head.children[2]&&v.ledger&&a.session.net?.[type]){
  if(v.chamber?.full)head.append(countBox(v.chamber.majority,'Needed','for control'));
  else head.append(countBox(v.races.length,v.races.length===1?'Race':'Races','on ballot'));
 }
 const current=head.children[2];
 if(v.ledger&&current){
  const action=button('switch-net26'+(v.showGain?' with-net26':''),v.showGain?'Show party totals':v.showCounts?'Show threshold or race status':v.control&&!v.showControl?'Show chamber control':'Show national net gain',a.toggleNet,current);
  if(v.showGain||v.showControl||v.showCounts)head.classList.add('has-net26');
  head.append(action);
 }
 return head;
}
function progress26(row,a,decimal=false){
 const has=row&&!row.unknownPct&&(row.total||row.done||row.airMeter)&&!(row.unopposed&&!row.total);
 if(!has)return null;
 const n=decimal&&!row.done&&row.counted>=.01?Math.min(99.9,row.counted*100).toFixed(1):displayPct(row.counted,row.done);
 const fill=span('fill26');fill.style.width=clip((row.done?1:row.counted)*100,0,100)+'%';
 const unit=div('reading26',span('amount-in26',n),span('label-in26','% in'));
 return a?button('progress26 reported','Count and outstanding votes',()=>a.panel('stats'),unit,div('ruler26',fill)):div('progress26',unit,div('ruler26',fill));
}
function subhead26(v,a){
 const {state:s,race:r,shown:q,county}=v;
 if(!s)return null;
 let place=county?shortCounty(q.name).replace(/^House District /,'District '):r?.district!=null?r.ref?.endsWith('-AL')?'At large':'District '+r.district:'Statewide';
 if(v.reading?.city)place='Detroit';
 if(county&&s==='CT')place=place.replace(' Planning Region',' Region').replace('Lower Connecticut River Valley','Lower CT River Valley');
 if(r?.type==='usHouse'&&+r.district===1&&!county&&v.stateRaces.length===1&&
    (r.atLarge??(v.frame.districts?.seatCount?.(s)===1||!r.extra&&!r.houseLocal)))place='At large';
 if(['mayor','cityCouncil','schoolBoard'].includes(v.type)&&!r.district&&!county)place=office(v.type);
 const abbr=county&&r.district!=null?s+'-'+(r.houseLocal&&v.frame.districts?.seatCount?.(s)===1?'AL':String(r.district).padStart(2,'0')):s;
 const b=button('title-geo26 geo-title',county?'Show '+(r.district?'district vote':'statewide vote'):'Find a place • F',county?a.unpick:()=>a.panel('find'),
  span('abbr26',abbr),flexText(place,'locality26 locality-name26'));
 const ref=v.reading;
 const meter=ref?{...q,airMeter:true,counted:ref.progress/100,done:false,unknownPct:ref.progress==null}:q;
 const local=county&&(q.houseLocal||q.estimated&&r.extra);
 const reporting=progress26(local?{...meter,airMeter:true}:meter,a);
 if(local&&reporting){
  const info=require('./house-card'),mark=info.scope(q);
  if(mark)reporting.prepend(span('house-scope26',mark));
  reporting.title=info.source(q);
  reporting.setAttribute('aria-label',reporting.title+' • '+reporting.innerText+' • Statistics');
 }
 return div('subhead26',b,reporting);
}
function ballotName(c,showFirst=true){
 const last=c.last||c.name;
 const given=showFirst&&c.name?.endsWith(last)&&c.name!==last?c.name.slice(0,-last.length).trim():'';
 return [given,last];
}
function fillCell(c,r,v,a,opts={}){
 const color=tone(c,v.party);
 const archive=v.frame.mode==='archive'||v.frame.settings.simulator?.done||r.november;
 const local=opts.local??!!v.county;
 const winner=!local&&(r.win?.i===c.i||r.multi?.includes(c.i));
 const qualifier=!local&&r.advancing?.includes(c.i);
 const totals=!!r.total||c.airPct!=null;
 const pct=c.airPct??digits(c.v,r.total);
 const isElectors=opts.electors;
 const isOther=c.other;
 const name=c.name||c.last||'Other';
 const [given,last]=ballotName(c,!isOther&&(r.type!=='president'||v.primary));
 const party=c.rawParty==='L'?'Libertarian':c.rawParty==='G'?'Green':c.rawParty==='O'?'Other':partyName(c.party);
 const b=button('candidate-row26 candidate-row'+(winner?' has-call':'')+(!totals&&!isElectors?' unfilled':'')+(isOther?' minor26':''),
  [name,party,c.inc&&!local?'Incumbent':'',isElectors?fmt(c.ev)+' electoral votes':totals?fmt(c.v)+' votes, '+pct+'%':r.unopposed?'Unopposed':'No returns',winner?archive?'Winner':'Projected winner':qualifier?'Advancing':'',winner&&r.gain?'Flip':''].filter(Boolean).join(' • '),
  opts.go||(()=>a.panel('stats')));
 b.dataset.line=name;b.dataset.side=c.party;b.style.setProperty('--party',color);
 const art=div('photo26',div('bars26'));
 if(!isOther)art.append(opts.write?span('write-medal26','I'):a.face(c));
 const nameBlock=div('candidate-type26');
 const second=div('pre-name26');
 if(winner||qualifier){
  second.append(tick());
  if(r.gain&&winner)second.append(span('flip26','+Flip'));
 }
 if(c.inc&&!local&&r.type!=='president')second.append(flexText('Incumbent','inc26'));
 if(second.childElementCount)nameBlock.append(second);
 if(given)nameBlock.append(flexText(given,'given26'));
 nameBlock.append(flexText(last,'last26',.986));
 const nameBox=div('candidate-info26',nameBlock);
 if(!opts.quick&&!isElectors&&!r.multi&&r.lead?.i===c.i&&r.gap>0)nameBox.append(flexText('Difference '+fmt(r.gap),'difference26'));
 const figures=div('figures26 value');
 if(isElectors){
  figures.append(flexText(fmt(c.ev),'ev26 center'));
 }else if(totals){
  const share=div('pct26 fit center',span('fit-item',span('portion26',pct),span('small-pct26','%')));
  figures.append(share,div('rule26'),flexText(fmt(c.v),'number26 center'));
 }
 if(isOther)b.append(nameBox,figures);
 else b.append(art,nameBox,figures);
 return b;
}
function result26(v,a){
 const {state,primary,national}=v,card=div('card26 score-panel');
 if(v.overview||!state&&(!national||primary))return card;
 const broadcast=v.reading&&Object.hasOwn(v.reading,'call');
 const r=broadcast?require('./camera26').ticket(v.shown,v.reading):v.shown;
 if(!r)return card;
 if(state)card.append(subhead26(v,a));
 const electors=!state&&!v.popular;
 const isCall=!!r.win&&!v.county;
 const leaning=state&&!v.county&&!primary&&(broadcast?r.airLean:leans(v,r));
 const split=!state&&v.popular&&isCall&&r.lead?.i!==r.win.i;
 const flag=split?(v.frame.mode==='archive'||v.frame.settings.simulator?.done?'Electoral College winner':'Projected Electoral College winner'):v.race?.callOnly&&v.county?'No local report':v.race?.interrupted?'Report unavailable':isCall?(r.rcv&&v.frame.settings.midterms?'Winner • First choices':r.multi?'Winners • '+r.multi.length+' seats':r.unopposed?'Unopposed':v.frame.mode==='archive'||v.frame.settings.simulator?.done||r.november?'Winner':'Projected winner'):
   !v.county&&r.status==='runoff'?'Runoff'+(r.resultNote?' • '+r.resultNote.replace(/^runoff\s*/i,''):''):
   !v.county&&r.advancing?.length?'Advancing to general election':
   !v.county&&(r.status==='close'||v.reading?.close)?'Too close to call':
   r.withdrawn?'Projection withdrawn':r.rankedRound&&!isCall?'Round '+r.rankedRound:r.status==='recount'?'Recount':leaning?'Lean':null;
 if(flag){
  const toRunoff=v.frame.settings.reference&&r.status==='runoff'&&r.advancing?.length;
  const project=isCall&&!r.multi&&!primary&&!r.interrupted&&!r.advancing?.length&&(state||r.weight===538);
  const label=flexText(flag,'center');
  card.append(broadcast&&flag?button('strap26 call-status wall-open26'+(leaning?' lean26':''),'NBC • '+flag+' • View the public count',()=>a.panel('stats'),label):leaning?button('strap26 call-status wall-open26 lean26','Decision Desk estimate • Stats • S',()=>a.panel('stats','estimate'),label):toRunoff?button('strap26 call-status wall-open26 runoff-open26','View the December 12 runoff • O',()=>a.runoff(),label):project?button('strap26 call-status wall-open26',flag+' • Projection screen • Shift+Y',()=>a.panel('projection',state?r.id:'president'),label):div('strap26 call-status',label));
 }
 const ticket=div('ticket26 ticket');
 const list=electors?r.byEV:r.callOnly&&r.win?[r.win,...r.sorted.filter(c=>c!==r.win)]:r.sorted;
 const printed=v.reading?.figures;
 const choices=broadcast?r.sorted.slice():printed?['D','R'].map(p=>{
  const c=r.cs.find(x=>x.party===p);return {...c,v:printed[p].v,airPct:printed[p].pct};
 }).sort((a,b)=>b.v-a.v):list.slice(0,primary?Math.min(list.length,24):Math.min(list.length,2));
 if(!printed&&!electors&&!primary&&state&&!r.total&&v.reading&&list.length===3)choices.push(list[2]);
 if(!printed&&!electors&&!primary&&state&&r.total){
  const third=list[2]||r.notable?.[0];
  if(third){
   const thirdIsWriteIn=/^write[ -]?in/i.test(third.name);
   const strong=['ME-02','SEN-MS'].includes(v.race?.ref)||third.v/r.total>=.02||third.i===r.win?.i||/none of/i.test(third.name)||
     !v.county&&third.v>r.gap&&third.v/r.total>=.01;
   if(thirdIsWriteIn&&list.length===3)choices.push({...third,other:true,name:'Total write-ins',last:'Total write-ins'});
   else if(strong)choices.push(third);
  }
  if(choices.length===2&&r.other&&(r.partialMargin||r.partialChoices||r.other/r.total>=.01))choices.push({i:-2,party:'I',name:'Other votes',last:'Other votes',v:r.other,other:true});
  if(r.status==='runoff'||r.multi)for(const cand of list.slice(2,3))if(!choices.some(q=>q.i===cand.i))choices.push(cand);
  for(const id of [...(Array.isArray(r.advancing)?r.advancing:[]),...(Array.isArray(r.multi)?r.multi:[])]){
   const cand=list.find(q=>q.i===id);
   if(cand&&!choices.some(q=>q.i===id))choices.push(cand);
  }
 }
 if(!printed&&r.win&&!choices.some(q=>q.i===r.win.i))choices.push(r.win);
 if(electors&&list.length>2)choices.push(...list.slice(2,5).filter(c=>c.ev>0&&!choices.includes(c)));
 if(!state&&v.popular&&r.total)for(const c of list.slice(2,4))if((c.v/r.total>=.02||c.ev>0)&&!choices.includes(c))choices.push(c);
 if(!state&&v.popular&&r.other)choices.push({i:-2,name:'All others',last:'All others',v:r.other,party:'I',other:true});
 const slot=state?v.race?.id+'|'+(v.county||''):'president|'+v.frame.year+'|'+(electors?'ev':'vote');
 const available=state&&!primary&&!electors?[...list,...(r.notable||[])]:national&&!primary?list:[];
 const missing=available.filter(c=>!choices.some(x=>x.i===c.i));
 const expanded=!!(!printed&&missing.length&&a.session.more26===slot);
 if(expanded)choices.push(...missing);
 const n=choices.length;
 if(n>=4)card.style.setProperty('--slots',String(Math.min(4,n)));
 if(n>4){
  ticket.setAttribute('tabindex','0');ticket.setAttribute('aria-label','Scroll through all candidates');
  ticket.classList.add('full-ticket26');
 }
 card.classList.toggle('rows3',n===3);card.classList.toggle('rows4',n>=4);
 card.classList.toggle('pres26',!!national);
 card.classList.toggle('called26',!!flag);
 if(electors)card.classList.add('electoral26');
 const onCard=printed?{...r,lead:choices[0],gap:choices[0].v-choices[1].v}:r;
 for(const c of choices){
  const row=/^(?:Other votes|Write[ -]?ins?)$/i.test(c.name)?{...c,name:/^Other/.test(c.name)?'Other votes':'Total write-ins',last:/^Other/.test(c.name)?'Other votes':'Total write-ins',other:true}:c;
  ticket.append(fillCell(row,onCard,v,a,{electors,write:v.reading?.write&&row.party==='I'}));
 }
 card.append(ticket);
 if(v.reading?.cardOnly){
  const detach=()=>{delete a.session.referenceShot;a.render()};
  card.append(button('air-source26','On-air results from the NBC recording. Restore the public report.',detach,
   flexText('NBC • Camera '+v.reading.position,'air-reading26'),flexText(v.reading.city?'Wayne County  ›':'Use public report  ›','air-public26')));
 }
 if(missing.length){
  const flip=button('open-ballot26',expanded?'Show leading candidates':'Show all '+available.length+' candidates',()=>{
   if(printed)delete a.session.referenceShot;
   a.session.more26=expanded?'':slot;a.render();
  },svg('svg',{viewBox:'0 0 56 19',width:56,height:19},svg('path',{d:'M2 2L28 16L54 2',stroke:'currentColor','stroke-width':4,fill:'none'})));
  flip.setAttribute('aria-expanded',String(expanded));
  card.classList.add('more26');card.append(flip);
 }
 if(!v.sheet&&state&&v.race?.district!=null&&v.stateRaces.length>1){
  const b=div('step26 district-nav',button('prev-race','Previous district',()=>a.increment(-1),icon('left',22,3)),
   button('more-race','All contests in '+names[state],v.hasDistrict?a.showDistricts:()=>a.panel('state-races'),flexText(v.frame.settings.runoff&&v.race.december?'2 runoffs':v.stateRaces.length+' districts','center')),
   button('prev-race','Next district',()=>a.increment(1),icon('right',22,3)));
  if(v.type==='usHouse'&&v.hasDistrict){
   if(v.race.houseLocal)b.classList.add('house-nav26');
   if(v.race.hasCounties)b.append(button('view-geo26',v.race.houseLocal?'Select a county for its House vote • X':'Switch between county and district boundaries',a.detail,v.detail?'District map':v.state==='LA'?'Parishes':v.race.houseLocal?'County vote':v.state==='CT'?'Regions':'Counties'));
   if(v.planAreas&&!v.race.hasCounties)b.append(button('view-geo26 seat-counties26','Show or hide county boundaries • X',a.detail,v.hideCountyLines?'Show lines':'Hide lines'));
   if(v.frameSeat)b.append(button('view-geo26 frame-geo26','Fit the whole state or focus on this district • Shift+X',a.reframe,v.statewideFrame?'Fit seat':'Fit state'));
   if(v.race.hasTowns)b.append(button('view-geo26','Municipal results • U',()=>a.toggleTowns(),v.towns?'County map':'Towns'));
  }
  card.append(b);
 }
 return card;
}
function history26(v,a){
 const box=div('history-drawer drawer26');box.style.width=v.historyWidth+'px';
 if(!v.state||!v.historyCount)return box;
 const inset=div('history-grid');
 for(const [i,x] of v.hist.slice(0,v.historyCount).entries()){
  const t=({president:'Pres',usSenate:'Sen',governor:'Gov',usHouse:'House'})[x.type]||office(x.type);
  const header=div('history-label26',div('hist-top26 fit center',span('fit-item',span('',x.firstRound?'Nov':x.year),span('hist-office26',x.firstRound?'3':t))),flexText(fmt(x.total),'hist-count26 center'));
  const full=!x.firstRound&&!x.portion&&v.shown?.part;
  const estimate=x.blockEstimate||x.byDistrict&&!v.frame.settings.reference&&(x.portion||x.reallocated);
  const scope=x.rankedNote||(x.novemberBallot?'November vote':full?v.shown?.parent?'Entire town':'Countywide':estimate?'Est.':null);
  if(scope)header.append(flexText(scope,'entire-unit26 center'));
  const title='Compare with '+(x.firstRound?'November 3, 2026 • Finalists':x.year)+' '+office(x.type)+(x.airHistory?' • NBC News on-air comparison':'')+(x.blockEstimate?' • Estimated on 2026 boundaries':'')+(full?(v.shown?.parent?' • Entire town':' • Entire county'):'')+(x.byDistrict&&!v.frame.settings.reference?(estimate?' • Estimate on these boundaries':' • District total'):'');
  const col=div('history-col h26'+(i===v.historyCount-1?' last-col':''));
  const go=button('prior26',title,()=>a.panel('history',i),header);
  for(const c of x.sorted.slice(0,2)){
   const win=x.win?.i===c.i;
   const row=div('hist-candidate26'+(win?' leading26':''));
   const share=v.reading?.key==='bangor'&&x.type==='president'&&c.party==='R'?'39':x.byDistrict&&x.type==='president'&&v.frame.settings.midterms&&x.total?Math.round(100*c.v/x.total):digits(c.v,x.total);
   row.style.setProperty('--party',tone(c));
   row.append(flexText(c.last,'old-name26 center'),div('fit old-share26 center',span('fit-item',span('',share),span('old-pct26','%'))),div('rule26'),flexText(fmt(c.v),'old-votes26 center'));
   go.append(row);
  }
  col.append(go,button('history-close','Collapse from '+x.year,()=>a.foldFrom(i),icon('close',15,2.5)));
  inset.append(col);
 }
 box.append(inset);
 return box;
}
module.exports={hue,tone,digits,printRace,flag,tick,year26,wordmark,lockup,countBox,shiftMark,header26,progress26,subhead26,fillCell,result26,history26};