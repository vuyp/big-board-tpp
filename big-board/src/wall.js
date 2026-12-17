'use strict';
// Projections are re-established from the current public result on every
// tick. A replay seek, corrected call, or runoff never leaves stale artwork.
const {div,button,flexText,span,svg,icon}=require('./ui');
const {names,office}=require('./names');
const {shortOffice,sortName}=require('./raceview');
const {projection,flagBox}=require('./projections');
const {hue,tick,tone}=require('./look');
const {plaza,second}=require('./plaza');
const {photo}=require('../data/architecture.json');
function projectionItems(v){
 if(v.primary)return [];
 const out=[];
 for(const t of ['usHouse','usSenate']){
  const house=projection(v.frame,t);
  if(house)out.push({id:'control:'+t,house,type:t});
 }
 if(v.type==='president'&&v.national?.win&&v.national.weight===538&&v.national.threshold===270){
  out.push({id:'president',r:v.national,type:'president',nation:true});
 }
 const rows=v.races.filter(r=>r.win&&!r.party&&!r.interrupted&&!r.multi&&!r.advancing?.length&&r.status!=='runoff');
 rows.sort(sortName);
 for(const r of rows)out.push({id:r.id,type:r.type,r});
 return out;
}
function wallChoice(v,items){
 return items.find(q=>!v.overview&&q.r&&q.r.id===v.race?.id&&v.state)||
   items.find(q=>q.type===v.type&&(q.nation||q.house))||
   items.find(q=>q.r?.gain&&q.type===v.type)||items.find(q=>q.type===v.type)||items[0];
}
// At a live desk a projection may already be in force when we open the
// screen. Keep true timestamps, or an observed transition when we saw it
// happen. Never sort untimed old calls as though they just happened.
function lastProjection(v,items,book){
 const f=v.frame,key=[f.mode,f.year,f.week,v.type,!!f.settings.runoff].join('/');
 const rows=items.filter(q=>q.type===v.type&&q.r?.state&&!q.r.unopposed&&!q.r.november);
 const last=book.projections26;
 const continuous=last?.key===key&&f.t>=last.t&&!f.settings.replay;
 const calls=new Map(),entries=[];
 const {callEntries}=require('./watch');
 const bySeat=new Map(callEntries(f,rows.map(q=>q.r)).map(x=>[x.r.id,x.time]));
 for(const row of rows){
  const {r}=row,who=r.win.i;
  let t=bySeat.get(r.id);
  const before=continuous?last.calls.get(r.id):null;
  if(t==null&&continuous)t=before?.who===who?before.t:f.t;
  calls.set(r.id,{who,t});
  if(t!=null)entries.push({t,row,watched:v.watch?.some(w=>w.id===r.id)});
 }
 book.projections26={key,t:f.t,calls};
 // Within a single report, prefer pinned contests and changes of party.
 return entries.sort((a,b)=>b.t-a.t||+!!b.watched-+!!a.watched||
   +!!b.row.r.gain-+!!a.row.r.gain||sortName(a.row.r,b.row.r))[0]?.row;
}
function band(){
 const star='M0-16 3.7-5.1 15.2-4.9 6.1 2 9.4 12.9 0 6.4-9.4 12.9-6.1 2-15.2-4.9-3.7-5.1Z';
 const element=svg('svg',{viewBox:'0 0 1440 810',class:'flag-wall26',preserveAspectRatio:'none','aria-hidden':'true'});
 // Sweeping stripes with progressively softer edges at the fold.
 const field=svg('g',{transform:'translate(-95 165) rotate(-13)'});
 for(let k=-3;k<7;k++){
  const y=k*144;
  field.append(svg('path',{d:'M-560 '+y+'q730 -154 1330 6t1210 -16v73q-608 133 -1210 5t-1330 26Z',fill:'#fff'}));
 }
 element.append(field);
 const sky=svg('g',{transform:'matrix(1 -.29 .10 1 -170 58)'});
 sky.append(svg('path',{d:'M0 -280H910V498Q440 410 0 515Z',fill:'#112955'}));
 for(let j=-1;j<5;j++)for(let i=0;i<10;i++){
  const x=4+i*89+(j%2===0?32:-12),y=43+j*90+(x-550)*(x-550)*.00018;
  sky.append(svg('path',{d:star,fill:'#fff',transform:'translate('+x+' '+y+') scale(1.74)'}));
 }
 element.append(sky);
 return element;
}
function controlPicture(q,a){
 const {type,side,ch}=q.house;
 const label=side==='D'?'Democrat':'Republican';
 const dome=div('wall-dome26');
 dome.style.backgroundImage='url("'+photo+'")';
 const medal=div('wall-tick26',tick());
 const words=div('wall-control26',flagBox(shortOffice(type),true,true),
    flexText(label,'wall-party26 center',1.13),flexText('Control','wall-verdict26 center',1.14));
 const view=button('wall-stage26 chamber-wall26 '+side,label+' control of the '+office(type)+' • '+ch[side]+' seats • Open the scoreboard',()=>a.score(type,'hour'),band(),dome,medal,words);
 view.style.setProperty('--party',hue[side]);
 return view;
}
function winnerPicture(q,v,a){
 const r=q.r,c=r.win,label=q.nation?'United States':names[r.state]||r.state;
 const t=shortOffice(q.type);
 const state=label+(r.district!=null?r.ref?.endsWith('-AL')?'  •  At large':'  •  District '+r.district:'');
 const last=c.last||c.name;
 const first=c.name.endsWith(last)&&c.name!==last?c.name.slice(0,-last.length).trim():'';
 const line=r.unopposed?'Unopposed':v.frame.mode==='archive'||r.november?'Winner':'Projected winner';
 const large=div('wall-who26',tick(),div('wall-ticket26',first?flexText(first,'wall-first26'):null,flexText(last,'wall-last26')));
 const header=div('wall-race26',flexText(t+(r.extra?' • Special':'')+(r.stage==='runoff'?' • Runoff':''),'wall-office26 center'),flexText(state,'wall-state26 center'));
 const strap=div('wall-gold26',flexText(line,'center'),r.gain?span('wall-gain26','+Flip'):null);
 const view=button('wall-stage26 winner-wall26',[t,state,line,c.name,r.gain?'Flip':'','Open result'].filter(Boolean).join(' • '),
   ()=>q.nation?a.showNational('president'):a.choose(r),band(),div('wall-portrait26',a.face(c)),div('wall-title26',header,strap,large));
 view.style.setProperty('--party',tone(c));
 return view;
}
function wall(v,a,selected){
 const items=projectionItems(v);
 const live=!v.primary&&v.frame.mode!=='archive';
 const cut=live&&a.cutaway?.();
 // A watch list may include another office. A projection can follow
 // that one race without switching the map underneath.
 if(live&&selected&&!items.some(q=>q.id===selected)){
  const r=v.watch?.find(r=>r.id===selected&&r.type!==v.type);
  if(r?.win&&!r.party&&!r.interrupted&&!r.multi&&!r.advancing?.length&&r.status!=='runoff')items.unshift({id:r.id,type:r.type,r});
 }
 if(!items.length&&!selected&&!live){a.alert(v.primary?'Projection screens are for general elections':'No winner projected on this ballot yet');return null}
 const latest=live?lastProjection(v,items,a.session):null;
 const following=live&&(selected==='@latest'||!selected&&!items.length);
 const choice=following?latest:selected?items.find(q=>q.id===selected):wallChoice(v,items);
 // Keep the selected id during playback. Do not silently substitute a
 // different winner if this one is withdrawn or has not been called yet.
 const box=div('suite26 projection-wall26');
 const runner=second(choice);
 const layout=cut?.layout||a.session.coverLayout||a.session.plazaLayout||'winner';
 if(cut)box.dataset.automatic=layout;
 const page=layout==='votes'&&!runner?'winner':layout;
 if(following)box.dataset.follow='true';
 box.wallItem=choice||null;
 if(choice){
  box.dataset.call=choice.id;
  box.append(choice.house?controlPicture(choice,a):page==='studio'?winnerPicture(choice,v,a):plaza(choice,v,a,page==='votes'));
 }else{
  const now=v.races.find(r=>r.id===selected);
  const label=following?shortOffice(v.type):now?[names[now.state],shortOffice(now.type),now.district].filter(Boolean).join(' • '):selected.startsWith('control:')?shortOffice(selected.split(':')[1])+' control':shortOffice(v.type);
  box.append(button('wall-withdrawn26','Return to results',a.closePanel,flexText(label,'center'),flexText(following?'Waiting for a new call':now?.withdrawn?'Projection withdrawn':'No projection at this time','center')));
 }
 const reference=box.querySelector('.plaza26')?.dataset.reading;
 if(reference){
  box.append(button('plaza-clock26','NBC on-air slate. Restore the public vote count',()=>{
   delete a.session.referenceShot;a.repaintPanel();
  },span('','NBC • Camera '+reference),span('','Use public report ›')));
 }
 const seek=delta=>{
  const i=items.indexOf(choice);
  const q=items[i<0?delta<0?items.length-1:0:(i+delta+items.length)%items.length];
  a.panel('projection',q.id);
 };
 const nav=div('wall-tools26');
 const action=(title,text,go,active=false)=>{const z=button('wall-select26'+(active?' current26':''),title,go,text);nav.append(z);return z};
 const follow=()=>following?(choice?a.panel('projection',choice.id):items.length?a.panel('projection',wallChoice(v,items).id):a.closePanel()):a.panel('projection','@latest');
 const pageNext=(dir=1)=>{
  const pages=runner?['winner','votes','studio']:['winner','studio'];
  if(cut)a.holdCutaway();
  a.session.plazaLayout=pages[(pages.indexOf(page)+dir+pages.length)%pages.length];
  a.repaintPanel();
 };
 if(cut){
  action('Hold this projection','Hold',a.holdCutaway,true).classList.add('hold-wall26');
 }
 if(choice?.r){
  const next=page==='studio'?'Plaza':page==='winner'&&runner?'Votes':'Studio';
  const turn=action('Projection page • ↑ / ↓',next,()=>pageNext());
  turn.classList.add('plaza-pages26');turn.dataset.layout=page;
 }
 if(live){
  const tag=shortOffice(v.type);
  if(!cut)action('Automatic projections • Shift+V','Auto',a.toggleCutaways,!!a.settings.cutaways).classList.add('auto-wall26');
  const toggle=action(following?'Hold this projection • L':'Follow the latest '+tag+' call • L',following?'Following '+tag:'Follow '+tag,follow,following);
  toggle.setAttribute('aria-pressed',String(following));toggle.classList.add('follow-wall26');
 }
 if(items.length>1||!choice&&items.length)action('Previous projection • ←',icon('left',26,3),()=>seek(-1));
 for(const q of items.filter(x=>x.house||x.nation)){
  action(q.house?'Show '+shortOffice(q.type)+' control':'Show presidential winner',shortOffice(q.type),()=>a.panel('projection',q.id),q===choice);
 }
 if(items.length>1||!choice&&items.length)action('Next projection • →',icon('right',26,3),()=>seek(1));
 action('Show race calls',icon('menu',25),()=>a.panel('calls'));
 action('Return to results • Esc',icon('close',25,3),a.closePanel);
 box.append(nav);
 box.controlKey=e=>{
  if(a.writingOnPanel()||e.ctrlKey)return false;
  if(live&&e.key.toLowerCase()==='l'){if(!e.repeat)follow();return true}
  if(!items.length)return false;
  if(choice?.r&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
   if(!e.repeat)pageNext(e.key==='ArrowDown'?1:-1);
   return true;
  }
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){seek(e.key==='ArrowRight'?1:-1);return true}
  return false;
 };
 return box;
}
module.exports={wall,projectionItems,wallChoice,lastProjection};
