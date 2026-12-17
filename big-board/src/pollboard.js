'use strict';
const {svg,div,span,button,icon,flexText,fmt,clip}=require('./ui');
const {office,names}=require('./names');
const {flag}=require('./look');
const {penKeys}=require('./scoreboard');
const {sideHeading,shortOffice}=require('./raceview');
const {nationalVote}=require('./surveys');
const {boards,issues}=require('./surveyData');
const label=(text,cls='')=>flexText(text,'center '+cls);
const slot=(name,title,click,pick=false,extra='')=>{
 const b=button('s26-select '+extra+(pick?' selected26':''),title,click,label(name));
 if(pick)b.setAttribute('aria-pressed','true');
 return b;
};
function partyMark(p){
 const blue=p==='D',s=svg('svg',{viewBox:'0 0 104 86',class:'tracking-animal26','aria-hidden':'true'});
 // Two compact pictograms printed alongside the parties, independently drawn.
 const d=blue?'M13 11L24 16L23 3L30 4L36 18L43 29L75 29Q88 27 90 36L93 45L99 50L95 55L89 48L85 38L84 52L92 77L92 82L78 82L68 60L44 60L44 81L30 81L28 50L24 32L21 42L8 44L4 35L13 22L8 6L12 4L20 16Z':
  'M6 75L6 41Q6 8 38 8L68 8Q96 10 96 43L96 65Q96 72 101 69L101 78Q80 91 80 62L80 52L73 55L73 81L52 81L52 62Q39 51 29 62L29 81L6 81Z';
 s.append(svg('path',{d,fill:blue?'#0064b7':'#d32c31'}));
 if(!blue)s.append(svg('path',{d:'M7 34H95M79 50H90',stroke:'white','stroke-width':2}));
 for(const x of blue?[42,59,76]:[33,52,71])s.append(svg('path',{d:'M0 -7L2 -2H7L3 1L4.5 6L0 3L-4.5 6L-3 1L-7 -2H-2Z',fill:'white',transform:'translate('+x+' '+(blue?43:22)+')'}));
 return s;
}
function plate(year,title,set,go){
 const y=button('track-brand26','Open gallery • G',go,flag(),span('',String(year).slice(-2)));
 return div('track-bar26',y,button('track-title26','Next page • Right arrow',set,flexText(title,'track-fit26')));
}
function arrows(prev,next,text,extra,action){
 return div('track-bottom26',button('track-arrow26','Previous page',prev,icon('left',29,3)),
  action?button('track-text26 clickable26','Details',action,flexText(text,'track-legend26'),flexText(extra,'track-notes26')):
  div('track-text26',flexText(text,'track-legend26'),flexText(extra,'track-notes26')),
  button('track-arrow26','Next page',next,icon('right',29,3)));
}
function number(percent,digits=0){
 return percent==null?span('mute-num26','—'):div('track-digits26',span('',Number(percent).toFixed(digits)),span('track-pct26','%'));
}
function matrix(q,fields,rows,select){
 const wrap=div('track-matrix26');
 wrap.style.setProperty('--track-cols',fields.length);
 wrap.dataset.columns=String(fields.length);
 wrap.style.setProperty('--track-rows',rows.length);
 const head=div('track-heading26',label(''));
 for(const h of fields){
  if(typeof h==='string')head.append(label(h,'track-head26'));
  else head.append(div('track-col26',label(h.name,'track-head26'),label(h.info,'track-head-info26')));
 }
 wrap.append(head);
 for(const [i,r] of rows.entries()){
  const item=button('track-run26'+(q.highlight===i?' light26':'')+(q.highlight!=null&&q.highlight!==i?' fade26':''),r.name+' • Highlight this row',()=>select(i));
  item.setAttribute('aria-pressed',String(q.highlight===i));item.dataset.choice=i;
  const leg=div('track-label26',r.logo||null,flexText(r.name,'track-cand26'));
  item.append(leg);
  for(const [col,x] of r.values.entries()){
   const tile=div('track-num26 '+r.party+(col?'':' first26'),number(x,r.precision??0));
   if(x==null)tile.classList.add('blank26');
   else{tile.dataset.value=String(x);tile.dataset.col=col}
   item.append(tile);
  }
  wrap.append(item);
 }
 return wrap;
}
function frame(a,year,text,turn,cls){
 const pane=div('suite26 track26 '+cls),rail=div('s26-rail',penKeys(a));
 const main=div('track-paper26');
 pane.append(plate(year,text,()=>turn(1),()=>a.panel('gallery')),div('tally-body26',main,rail));
 const finish=()=>{
  rail.append(div('rail-push26'),button('s26-select return26','Gallery • G',()=>a.panel('gallery'),icon('left',16),span('','Boards')),
   button('s26-select return26','Return to results • Esc',a.closePanel,icon('close',16),span('','Back')));
  return pane;
 };
 return {pane,rail,main,finish};
}
function pressHandler(pane,turn,up,flip,extra){
 pane.controlKey=e=>{
  if(e.ctrlKey||e.altKey||e.shiftKey)return false;
  const key=e.key.toLowerCase();
  if(key==='arrowleft'||key==='arrowright')turn(key==='arrowleft'?-1:1);
  else if(key==='arrowup'||key==='arrowdown')up(key==='arrowup'?-1:1);
  else if(key==='m'&&flip)flip();
  else if(!(extra&&extra(key)))return false;
  return true;
 };
}
function historical(v,a){
 const q=a.session.nbcSurvey??={index:0};
 const assign=patch=>{Object.assign(q,patch);a.repaintPanel()};
 const select=index=>assign({index:(index+boards.length)%boards.length,series:false,highlight:null});
 const turn=d=>select(q.index+d);
 const b=boards[q.index],c=b.series&&q.series?b.series:b;
 const {pane,rail,main,finish}=frame(a,2026,b.title,turn,'history-track26'+(b.issue?' issue-track26':''));
 pane.dataset.question=b.key;
 const highlight=i=>assign({highlight:q.highlight===i?null:i});
 const flip=b.series?()=>assign({series:!q.series}):null;
 const rows=b.labels.map((name,i)=>({name,logo:b.colors[i]==='U'?null:partyMark(b.colors[i]),party:b.colors[i],values:c.data[i]}));
 const upper=div('track-article26',matrix(q,c.headers,rows,highlight));
 if(b.key==='job'&&!q.series){
  const portrait=a.face({name:'Donald Trump',last:'Trump',party:'R',i:0});
  upper.prepend(div('track-job26',portrait));
  pane.classList.add('approval26');
 }
 if(b.issue)upper.append(div('issue-index26',label('Party advantage','track-sub26'),
  ...issues.map(([name,d,r],i)=>button('issue-plate26 '+(d>r?'D':d<r?'R':'U')+(i+4===q.index?' picked26':''),name,()=>select(i+4),
   flexText(name,'issue-name26'),label(d===r?'Even':(d>r?'D':'R')+'+'+Math.abs(d-r),'issue-gap26')))));
 main.append(upper,arrows(()=>turn(-1),()=>turn(1),
  'NBC News poll  •  Oct 28–30, 2026  •  '+fmt(b.n)+' registered voters  •  Oct 2026 ±'+(b.n===500?'4.38':'3.10')+' pts',
  'Hart Research / Public Opinion Strategies   •   Q'+b.question+'   •   '+(b.issue?'Rounding can affect totals.':(b.n===500?'Split sample. ':'')+'Other responses omitted.')));
 const go=()=>v.frame.settings.replay?a.panel('pollPreview','US'):a.panel('polling','US');
 rail.append(slot('Voter poll','The Voter Poll • House',go,false,'s26-label'));
 for(const [i,o] of boards.slice(0,4).entries())rail.append(slot(o.tab,o.title,()=>select(i),i===q.index));
 rail.append(slot('Issues','Party advantage by issue',()=>select(4),!!b.issue));
 rail.append(slot('Key races','Five Senate races • R',a.keyRaces,false,'s26-label'),
  slot('Latino poll','NBC News and Telemundo • L',()=>a.panel('telemundo')));
 if(flip)rail.append(slot(q.series?'Compare':'Trend','Change comparison years • M',flip,!!q.series));
 pressHandler(pane,turn,d=>highlight(q.highlight==null?(d>0?0:rows.length-1):(q.highlight+d+rows.length)%rows.length),flip,key=>{
  if(key==='r')a.keyRaces();else if(key==='l')a.panel('telemundo');else return false;
  return true;
 });
 return finish();
}
function surveyOrder(f){
 const order=['president','usSenate','governor'];
 const priority=s=>order.indexOf(s)<0?5:order.indexOf(s);
 const rows=f.races.filter(r=>r.survey);
 const nation=nationalVote(f);
 if(nation)rows.unshift(nation);
 return rows.sort((a,b)=>priority(a.type)-priority(b.type)||a.type.localeCompare(b.type)||+!!b.national-+!!a.national||
    +b.survey.fresh-+a.survey.fresh||a.survey.edge-b.survey.edge||a.state.localeCompare(b.state));
}
const raceTitle=r=>(r.national?'National':names[r.state])+'  •  '+office(r.type);
const weekName=p=>p.start===p.end?'Week '+p.end:'Wks '+p.start+'–'+p.end;
const place=r=>r.national?'National':names[r.state];
const usesArchive=v=>!!(v.frame.settings.midterms&&!v.frame.settings.runoff);
const hasSurveys=v=>usesArchive(v)||!!v.frame.settings.nationalSurvey||v.frame.races.some(r=>r.survey);
function ballot(r){
 return r.cs.map(c=>r.total?c.v/r.total:null);
}
function margin(values,r){
 if(!values||values.length<2||values[0]==null)return {party:'U',name:'—'};
 const order=values.map((x,i)=>i).sort((i,j)=>values[j]-values[i]);
 const c=r.cs[order[0]],diff=(values[order[0]]-values[order[1]])*100;
 const tag=r.cs.filter(k=>k.party===c.party).length>1?c.last||c.name:c.party;
 return diff<.000001?{party:'U',name:'Even'}:{party:c.party,name:tag+(diff<.05?' <0.1':'+'+diff.toFixed(1))};
}
function dataRow(r,idx){
 const who=r.cs[idx];
 return {name:who.last||who.name,party:who.party};
}
function singlePoll(q,r,a,choose,select){
 const rows=r.survey.rows,total=rows.length,limit=8,pages=Math.ceil(total/limit);
 const page=clip(q.page,0,pages-1);
 const section=div('track-table26');
 const [a1,a2]=r.survey.rank;
 const hdr=div('poll-line26 caption26',label('Source','poll-state26'),label('Week'),label('Sample'),label(dataRow(r,a1).name),label(dataRow(r,a2).name),label('Unsure'));
 section.append(hdr);
 for(const [j,p] of rows.slice(page*limit,(page+1)*limit).entries()){
  const idx=page*limit+j;
  const row=button('poll-line26'+(q.pick===idx?' chosen26':''),p.source+'  •  Week '+p.week+'   •   Compare this poll',()=>choose(idx),
   flexText(p.source,'poll-state26'),label(p.week),label(p.size?fmt(p.size):'—'));
  for(const i of [a1,a2])row.append(div('poll-cell26 '+r.cs[i].party,number(p.shares[i]*100,1)));
  row.append(div('poll-cell26 U',number(p.unsure*100,1)));
  row.dataset.poll=idx;
  section.append(row);
 }
 const bottom=arrows(()=>select(-1),()=>select(1),'Independent polls  •  '+place(r)+'   •   '+(page+1)+' / '+pages,
  'All respondents');
 return [section,bottom];
}
function byState(q,rows,choose,select){
 const limit=8,pages=Math.ceil(rows.length/limit),page=clip(q.page,0,pages-1);
 const section=div('track-table26');
 section.append(div('poll-line26 caption26 state-mode26',label('State','poll-state26'),label('Weeks'),label('Polls'),label('Undecided'),label('Poll lead'),label('Vote lead')));
 for(const r of rows.slice(page*limit,(page+1)*limit)){
  const avg=r.survey.periods[0],p=margin(avg.decided,r),c=margin(ballot(r),r);
  const row=button('poll-line26 state-mode26'+(q.id===r.id?' chosen26':''),raceTitle(r),()=>choose(r),
   flexText(place(r),'poll-state26'),label(avg.start+'–'+avg.end),label(avg.count),
   div('poll-cell26 U',number(avg.unsure*100,1)),label(p.name,'poll-cell26 '+p.party),label(c.name,'poll-cell26 '+c.party));
  row.dataset.preview=r.id;section.append(row);
 }
 return [section,arrows(()=>select(-1),()=>select(1),office(rows[0].type)+'   •   Polls and returns   •   '+(page+1)+' / '+pages,
  'Decided voters')];
}
function detail(q,r,a,assign,turn){
 const b=r.survey,periods=b.periods;
 const pole=q.pick!=null?b.rows[q.pick]:null;
 const mode=q.decided?'decided':'shares';
 const averages=pole?[pole,periods[0]]:periods.slice(0,3);
 const status=r.done?'Final':r.national||r.counted==null?r.total?'So far':'Pending':r.counted?(r.counted<.01?'<1':Math.min(99,Math.round(100*r.counted)))+'% in':'Pending';
 const hs=[{name:'Vote',info:status},...averages.map(s=>({name:s===pole?'Survey':weekName(s),
  info:s===pole?'Week '+pole.week:s.count+' poll'+(s.count>1?'s':'')}))];
 const live=ballot(r);
 const row=i=>{
  const c=r.cs[i];
  const figures=[live[i]==null?null:live[i]*100,...averages.map(p=>p[mode][i]*100)];
  return {name:c.name,logo:div('track-face26 '+c.party,div('photo26',a.face(c)),span('track-tag26',c.party)),
    party:c.party,values:figures,precision:1};
 };
 const data=b.rank.slice(0,3).map(row);
 if(b.rank.length>3){
  const sum=x=>b.rank.slice(3).reduce((n,i)=>n+x[i],0)*100;
  data.push({name:'Others',party:'I',precision:1,values:[r.total?sum(live):null,...averages.map(p=>sum(p[mode]))]});
 }
 if(!q.decided)data.push({name:'Undecided',party:'U',precision:1,values:[null,...averages.map(p=>p.unsure*100)]});
 const select=i=>assign({highlight:q.highlight===i?null:i});
 const graph=matrix(q,hs,data,select);
 const period=periods[0];
 const title=pole?pole.source+'   •   Week '+pole.week+(pole.size?'   •   Sample '+fmt(pole.size):''):
  (b.fresh?'Pre-election average':'Earlier polling')+'   •   '+period.count+' survey'+(period.count===1?'':'s')+'   •   '+
    period.pollsters+' pollster'+(period.pollsters===1?'':'s')+'   •   '+weekName(period);
 const bottom=arrows(()=>turn(-1),()=>turn(1),title,
  (q.decided?'Decided voters':'All respondents')+'   •   '+(pole?'Survey vs. 4-week average':'Equal weights')+'   •   Sources  ›',()=>assign({mode:'polls',page:pole?Math.floor(q.pick/8):0}));
 return [div('track-article26',graph),bottom,data.length];
}
function selectDefault(v,requested,rows){
 if(requested)return rows.find(r=>r.id===requested);
 return rows.find(r=>r.id===v.race?.id)||(!v.state&&v.type==='president'&&rows.find(r=>r.national))||null;
}
function tracker(v,a,requested){
 if(usesArchive(v))return historical(v,a);
 const all=surveyOrder(v.frame);
 if(!all.length)return null;
 const first=selectDefault(v,requested,all);
 const initial=first||all.find(r=>r.type===v.type)||all[0];
 const q=a.session.gameTracker??={id:initial.id,mode:first?'detail':'states',page:0,decided:false};
 const race=all.find(r=>r.id===q.id)||initial;
 const group=all.filter(r=>r.type===race.type);
 const assign=patch=>{Object.assign(q,patch);a.repaintPanel()};
 const go=(r,mode='detail')=>{
  const page=mode==='states'?Math.floor(all.filter(x=>x.type===r.type).indexOf(r)/8):0;
  assign({id:r.id,page,mode,highlight:null,pick:null});
 };
 const states=q.mode==='states',polls=q.mode==='polls';
 const count=states?group.length:polls?race.survey.rows.length:group.length;
 const pages=Math.ceil(count/8);
 const turn=d=>{
  const page=(q.page+d+pages)%pages;
  if(states){
   if(page!==q.page)assign({id:group[page*8].id,page,highlight:null,pick:null});
  }else if(polls)assign({page});
  else go(group[(group.indexOf(race)+d+group.length)%group.length]);
 };
 const select=(i)=>assign({mode:'detail',pick:i,highlight:null});
 const showD=()=>assign({decided:!q.decided,highlight:null});
 const title=states?office(race.type)+'  •  Polls and results':raceTitle(race)+(polls?'  •  Polls':'');
 const layout=frame(a,v.frame.year,title,turn,'game-track26 '+(states||polls?'table-track26':''));
 const {rail,pane,main}=layout;
 pane.dataset.view=q.mode;pane.dataset.tracker=race.id;
 const parts=states?byState(q,group,go,turn):polls?singlePoll(q,race,a,select,turn):detail(q,race,a,assign,turn);
 main.append(parts[0],parts[1]);
 const enter=()=>{
  if(race.national){a.closePanel();a.showNational('president')}
  else a.choose(race);
 };
 const roster=()=>assign({mode:'states',page:Math.floor(group.indexOf(race)/8)});
 const sources=()=>assign({mode:'polls',page:q.pick!=null?Math.floor(q.pick/8):0});
 rail.append(slot('Map','Show this result on the map',enter,false,'s26-label'),
  slot('States','Compare polls by state',roster,states),slot('Average','Compare returns and four-week averages',()=>go(race),!states&&!polls&&q.pick==null),
  slot('Polls','Individual surveys and sample sizes',sources,polls));
 if(!polls&&!states)rail.append(slot(q.decided?'Show all':'Decided','All respondents or decided voters • M',showD,q.decided));
 const types=Array.from(new Set(all.map(r=>r.type)));
 const others=types.filter(t=>!['president','usSenate','governor'].includes(t));
 const jump=type=>go(all.find(r=>r.type===type&&r.state&&r.state===race.state)||all.find(r=>r.type===type),'states');
 for(const t of types.filter(t=>!others.includes(t)))rail.append(slot(shortOffice(t),office(t)+' polls',()=>jump(t),race.type===t));
 if(others.length){
  const next=others[(others.indexOf(race.type)+1)%others.length];
  rail.append(slot(others.length===1?shortOffice(next):'Other ›',office(next)+' polls',()=>jump(next),others.includes(race.type)));
 }
 const hasKeys=require('./keyPoll').suitable(v);
 if(hasKeys)rail.append(slot('Key races','Key races • R',a.keyRaces,false,'s26-label'));
 if(states||polls)rail.append(slot('‹  Prev','Previous page',()=>turn(-1)),slot('Next  ›','Next page',()=>turn(1)));
 const up=d=>{
  if(states||polls){turn(d);return}
  const n=parts[2];assign({highlight:q.highlight==null?(d>0?0:n-1):(q.highlight+d+n)%n});
 };
 pressHandler(pane,turn,up,states||polls?null:showD,key=>{
  if(!hasKeys||key!=='r')return false;
  a.keyRaces();return true;
 });
 return layout.finish();
}
function monitorAvailable(v){
 if(v.frame.settings.reference||v.road||v.primary||v.overview)return false;
 return !!v.race?.survey||!v.state&&v.type==='president'&&!!v.frame.settings.nationalSurvey;
}
function pollSide(v,a,change){
 const r=v.race||nationalVote(v.frame),data=r?.survey;
 if(!data)return null;
 const show=()=>a.openSurvey(r.id),current=ballot(r),avg=data.periods[0];
 const head=sideHeading(v,place(r),shortOffice(r.type),change);
 const full=button('ps-open26','Compare all polls • Shift+U',show,label(avg.count>1?'Polling average':'Pre-election poll'),icon('right',24,3));
 const info=div('ps-weeks26',label(weekName(avg)),label(avg.count+' poll'+(avg.count>1?'s':'')));
 const pair=(name,x,y,party)=>div('ps-pair26',flexText(name,'ps-cand26'),div('ps-score26 '+party,number(x,1)),div('ps-score26 '+(y==null?'U':party),number(y,1)));
 const table=div('ps-stack26',div('ps-cols26',label(''),label('Poll'),label(r.done?'Final':'Vote')));
 for(const i of data.rank.slice(0,3)){
  const c=r.cs[i];table.append(pair(c.last||c.name,100*avg.shares[i],r.total?100*current[i]:null,c.party));
 }
 if(data.rank.length>3)table.append(pair('Other',data.rank.slice(3).reduce((n,i)=>n+100*avg.shares[i],0),
  r.total?data.rank.slice(3).reduce((n,i)=>n+100*current[i],0):null,'I'));
 table.append(pair('Unsure',100*avg.unsure,null,'U'));
 const foot=div('ps-next26',label('Latest survey  •  Week '+avg.latest,'ps-late26'),
  ...data.rows.slice(0,data.rank.length>=3?2:3).map((p,i)=>button('ps-source26',p.source+' • Sample '+(p.size||'unknown'),
   ()=>a.openSurvey(r.id,i),flexText(p.source,'ps-source-name26'),label(p.size?'n '+fmt(p.size):'Wk '+p.week,'ps-n26'))));
 return div('pack26 ps-side26',head,full,info,table,foot,
  button('ps-back26','All surveys • Shift+U',show,label('All polls'),icon('right',24,3)));
}
module.exports={tracker,usesArchive,hasSurveys,monitorAvailable,pollSide,surveyOrder,margin};
