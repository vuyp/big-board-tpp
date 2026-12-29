'use strict';
const {chamber,sum,clock,pointMargin}=require('./results');
const {names,office}=require('./names');
const {div,span,flexText,button,icon,clip,fmt,add}=require('./ui');
const {tone,hue,tick,year26,printRace,digits}=require('./look');
// Shared by both monitors. Derive flips and targets only from a public
// pre-election holder, an incumbent or an earlier result for the same seat.
const {sequence,watchSelection}=require('./rotation');
const ranking=['president','usSenate','governor','ltGovernor','attorneyGeneral','secretaryOfState','railroadCommissioner','comptroller','treasurer','auditor'];
const shortOffice=t=>({president:'President',usSenate:'Senate',usHouse:'House',governor:'Governor',ltGovernor:'Lt. Governor',secretaryOfState:'Secretary of State',superintendent:'Superintendent'})[t]||office(t);
const sortName=(a,b)=>a.state.localeCompare(b.state)||(Number(a.district)||0)-(Number(b.district)||0);
const seatCode=r=>r.type==='usHouse'?printRace(r):r.state;
function houseNumbers(rows,hold=null){
 const totals=chamber(rows[0]?.type||'usHouse',rows,hold);
 const result={rows,uncalled:totals.uncalled,threshold:totals.majority,total:totals.total,full:totals.full,continuing:totals.hold,
  D:0,R:0,I:0,flips:{D:0,R:0,I:0},net:{D:0,R:0,I:0},prior:{D:0,R:0,I:0},flipped:[],unknown:0};
 for(const party of totals.parties)result[party.party]=party.seats;
 for(const r of rows){
  const prev=r.priorParty||r.cs.find(c=>c.inc)?.party,now=r.win?.party;
  if(!prev){result.unknown++;continue}
  result.prior[prev]++;
  if(!now||now===prev)continue;
  result.flips[now]++;result.net[now]++;result.net[prev]--;
  result.flipped.push(r);
 }
 result.control=result.full&&['D','R'].find(p=>result[p]>=result.threshold)||null;
 return result;
}
const asMargin=r=>!r?.total||r.partialChoices||r.partialMargin?null:r.lead?(r.party&&r.party!=='N'?'':r.lead.rawParty||r.lead.party)+'+'+digits(r.gap,r.total):'Tie';
const topSeat=(r,t)=>r?.status==='open'&&!r?.total&&r?.start>t;
const priorParty=r=>r.priorParty||r.cs.find(c=>c.inc)?.party;
function raceCurrent(r,v){
 if(r.status==='advance'&&r.advancing?.length)return r.advancing.length+' adv.';
 if(r.status==='runoff')return 'Runoff';
 const short=asMargin(r);
 if(short)return short;
 if(r.win)return r.win.party;
 return topSeat(r,v.frame.t)?clock(r.start,v.frame.base).replace(' ET',''):'—';
}
function districtItem(r,v,go,mode='margin',focused=false){
 const tag=raceCurrent(r,v),closed=topSeat(r,v.frame.t),called=!!r.win,prior=priorParty(r);
 const hit=button('tile26 '+mode+(called?' signed26':'')+(focused?' hot26':''),names[r.state]+(r.district?' district '+r.district:'')+' • '+tag,go);
 const key=r.ref?.endsWith('-AL')?r.state+'-1':seatCode(r);hit.dataset.seat=r.id;
 hit.style.setProperty('--inc',hue[prior]||'#69768a');
 hit.style.setProperty('--party',r.win||r.lead?tone(r.win||r.lead,r.party):'#56667c');
 if(!r.total&&!r.win&&!closed)hit.classList.add('waiting26');
 const label=flexText(key,'key26');
 const flip=called&&r.gain?span('flip-mini26','Flip'):null;
 if(mode==='grid'){
  const token=flexText(r.district==null?'':r.ref?.endsWith('-AL')?'1':r.district,'district26');
  hit.append(flexText(r.state,'letter26'),token);
  hit.style.setProperty('--edge26',prior==='D'?'#5794db':prior==='R'?'#e98b90':'#c7cbd3');
  hit.dataset.prior=prior||'';
  if(called&&r.gain)hit.classList.add('flipped26');
 }else{
  const value=flexText(tag,'small-gap26');
  if(r.gain&&called&&mode==='margin')hit.style.setProperty('--inc','#ffca32');
  if(mode==='margin'||mode==='watch'){
   add(hit,label,called&&mode==='margin'?tick():null,mode==='margin'?flip:null);
   if(mode==='watch'&&r.total&&!r.unknownPct)hit.append(flexText((r.counted*100).toFixed(1)+'% in','small-in26'));
   if(closed)hit.append(div('close-at26',value,flexText(r.simulator?'First votes':'Polls close','mini-close26')));
   else hit.append(value);
  }else hit.append(label,value);
 }
 return hit;
}
function stateMenu(v){
 const list=v.frame.races.filter(r=>r.state===v.state&&(!r.party||r.party===v.party)&&r.type!=='usHouse'&&r.district==null);
 const order=t=>ranking.includes(t)?ranking.indexOf(t):ranking.length;
 list.sort((x,y)=>order(x.type)-order(y.type));
 return list;
}
function sideHeading(v,main,small='',go){
 return button('side-top26',go?'Change companion screen • Q':'',go,year26(v.frame.year,'short'),div('side-stack26',flexText(main,'side-main26'),small?flexText(small,'side-small26'):null));
}
function resultBar(r,v,a,large=false){
 const rows=(r.total?r.sorted:r.cs).slice(0,2);
 const heading=shortOffice(r.type)+(r.extra?' • Special':'');
 const title=div('duo-label26',flexText(heading,'side-title26'));
 if(r.unopposed)title.append(span('small-notice26','Unopposed'));
 const box=button('split-contest26'+(large?' feature26':''),heading+' • '+names[r.state],()=>!v.overview&&v.race?.id===r.id?a.unpick():a.choose(r,v.hasDistrict?null:v.county),title);
 box.dataset.race=r.id;
 const result=div('duo-pair26');
 const sumBoth=sum(rows,q=>q.v);
 for(const c of rows){
  const side=div('duo-choice26');
  const width=rows.length===1?1:sumBoth?clip(c.v/sumBoth,.275,.725):.5;
  side.style.flexGrow=String(width);side.style.setProperty('--party',tone(c,r.party));
  if(large)side.append(a.face(c));
  const val=div('side-votes26');
  val.append(flexText(c.last,'side-cand26'));
  if(r.total)val.append(flexText(digits(c.v,r.total)+'%','side-pct26'));
  side.append(val);result.append(side);
 }
 box.append(result);return box;
}
function listOfSeats(rows,v,a,choose,mode='margin',cap=false){
 const table=div('seatlist26'+(cap?' trim26':''));
 table.setAttribute('role','group');table.setAttribute('aria-label','Races of interest');
 for(const r of rows)table.append(districtItem(r,v,()=>choose?choose(r):a.choose(r),mode,!v.overview&&r.id===v.race?.id));
 return table;
}
function runoffCompanion(v,a,change,house){
 const two=house.filter(r=>r.december);
 const head=sideHeading(v,'Louisiana','House runoffs',change);
 const body=div('scroll26 la-panel26');
 for(const r of two){
  const label='District '+r.district;
  const item=resultBar(r,v,a,true);
  item.title=item.ariaLabel='Louisiana • '+label+' • December 12 runoff';
  const sub=item.querySelector('.duo-label26');
  sub.replaceChildren(flexText(label,'side-title26'));
  const bar=div('la-caption26');
  if(r.win){
   bar.append(tick(),flexText(r.win.last,'center'));bar.style.setProperty('--party',tone(r.win));
  }else if(r.lead){
   bar.append(flexText(asMargin(r),'center'));bar.style.setProperty('--party',tone(r.lead));
  }else bar.append(flexText(r.total?'Tie':r.simulator?'Awaiting votes':'Polls closed','center'));
  sub.append(bar);
  const num=v.frame.counties(r);
  const foot=div('la-reported26',flexText(num.filter(q=>q.total).length+' of '+num.length+' parishes with votes'),flexText(fmt(r.total),'center'));
  item.append(foot);
  if(v.race?.ref===r.ref&&!v.overview)item.classList.add('active-la26');
  body.append(item);
 }
 const total=houseNumbers(v.races);
 const link=button('duo-label26 minor-head26','All House results • Y',()=>a.score('usHouse','hour'),flexText('U.S. House','side-title26'),span('small-notice26',total.uncalled+' uncalled'));
 const tally=div('la-balance26');
 for(const p of ['D','R']){
  const b=button('la-total26 '+p,'See '+(p==='D'?'Democratic':'Republican')+' House targets',()=>a.score('usHouse',p==='D'?'dem':'rep'),
   span('',p==='D'?'Dem':'GOP'),total.control===p?tick():null,span('',total[p]));
  b.style.setProperty('--party',hue[p]);tally.append(b);
 }
 body.append(link,tally,button('duo-label26 minor-head26','Show Louisiana districts',()=>a.showDistricts('LA'),flexText('Louisiana','side-title26')),listOfSeats(house,v,a,r=>a.choose(r),'watch',true));
 return div('pack26',head,body);
}
// Fit the state ticket to whole rows. A long ballot can still scroll by
// touch or wheel, with page controls beside the state name.
function slateStops(body){
 const height=body.clientHeight;
 const stops=[0];
 if(!height||body.scrollHeight<=height+1)return stops;
 // Read layout once. Keep the two cells of each House row together.
 const lines=[...body.querySelectorAll('.split-contest26,.minor-head26,.tile26.watch:nth-child(odd)')].map(node=>({
  node,y:node.offsetTop,bottom:node.offsetTop+node.offsetHeight,heading:node.classList.contains('minor-head26')
 }));
 let top=0,extra=0;
 const last=body.scrollHeight;
 for(let i=0;i<lines.length;i++){
  const row=lines[i],next=lines[i+1];
  let bottom=row.heading&&next?next.bottom:row.bottom;
  if(bottom+extra<=top+height)continue;
  // Leave no half row on either side of a break. If the final screen
  // is short, repeat enough context to keep it full, plus a narrow inset.
  const gap=Math.max(0,top+height-row.y-extra);
  if(gap>0){
   row.node.style.marginTop=gap+'px';
   if(row.node.classList.contains('tile26')&&row.node.nextElementSibling)row.node.nextElementSibling.style.marginTop=gap+'px';
  }
  if(row.y+height>=last){
   // If the penultimate page needs an inset too, that height travels
   // with the first row on the final page, even when the pages overlap.
   const candidate=lines.find(t=>t.y+height>=last+(t.y<row.y?gap:0));
   const start=(candidate?.y??row.y)+((candidate?.y??row.y)>=row.y?gap:0);
   const pad=start+height-last-gap;
   if(pad>0){
    const blank=div('ballot-gap26');blank.style.height=pad+'px';body.append(blank);
   }
   stops.push(start+extra);break;
  }
  extra+=gap;top=row.y+extra;stops.push(top);
 }
 return stops;
}
function fitSlate(body,heading,H,n,house,other=[]){
 const budget=Math.round(H)-128;
 const rows=Math.ceil(house.length/2);
 const rungs=Math.min(n,Math.max(1,Math.floor((budget-24)/81)));
 let per=106,line=49,capacity=0;
 if(rungs&&n*93+24+(rows?94:0)>budget){
  per=Math.min(111,Math.floor((budget-24)/rungs));
  if(n===rungs&&rows&&per===111)per=Math.min(118,Math.floor((budget-24)/rungs));
 }else if(rows){
  const space=budget-51-(n?24:0);
  capacity=Math.min(rows,Math.floor((space-n*93)/44));
  if(capacity<1&&n){per=Math.floor((budget-24)/rungs)}
  else{
   per=n?Math.min(112,Math.floor((space-44*capacity)/n)):93;
   if(capacity)line=Math.min(58,Math.floor((space-per*n)/capacity));
  }
 }else if(n)per=Math.min(118,Math.floor((budget-24)/rungs));
 const leftover=capacity
  ?budget-48-(n?24:0)-n*per-capacity*line-(rows===capacity?3:0)
  :budget-(rungs?24:0)-rungs*per;
 if(rungs&&leftover>0&&leftover<28)body.style.setProperty('--lead-extra26',(24+leftover)+'px');
 body.classList.add('state-card26');
 body.style.setProperty('--result-height26',per+'px');
 body.style.setProperty('--house-row26',line+'px');
 if(per<96)body.classList.add('condensed26');
 if(other.length){
  // Keep the remaining offices immediately below the first complete
  // frame. A long House list continues below them on the next page.
  const seats=body.querySelector('.seatlist26');
  const tail=seats&&[...seats.children].slice(capacity*2);
  if(tail?.length&&capacity){
   const next=seats.cloneNode(false);
   next.append(...tail);
   const label=body.querySelector('.minor-head26');
   const remainder=button('duo-label26 minor-head26','Remaining House districts',()=>label.click(),flexText('House','side-title26'));
   body.append(...other,remainder,next);
  }else if(tail?.length)body.querySelector('.minor-head26').before(...other);
  else{
   // A short House list leaves the remainder of this page as clear
   // navy, so no next-page office peeks across the bezel.
   if(leftover>26)body.append(div('ballot-gap26'));
   if(leftover>26)body.lastChild.style.height=leftover+'px';
   body.append(...other);
  }
 }
 if(n>rungs||rows>capacity||other.length){
  const controls=div('shift-ballot26');
  let stops;
  const move=(dir)=>{
   const pos=body.scrollTop,lim=body.scrollHeight-body.clientHeight;
   const dest=dir===1?stops.find(y=>y>pos+1):[...stops].reverse().find(y=>y<pos-1);
   body.scrollTop=Math.max(0,Math.min(lim,dest??(dir===1?lim:0)));
   update();
  };
  const prev=button('','Previous contests',()=>move(-1),icon('left',25,3));
  const next=button('','More contests',()=>move(1),icon('right',25,3));
  controls.append(prev,next);
  const update=()=>{
   const end=body.scrollHeight-body.clientHeight;
   controls.hidden=end<2;
   prev.disabled=body.scrollTop<1;next.disabled=body.scrollTop>=end-1;
  };
  body.addEventListener('scroll',update,{passive:true});
  // Siblings keep page keys separate from the change-monitor control.
  const title=div('state-head26',heading,controls);
  title.sizeSlate=()=>{
   if(!stops){
    stops=slateStops(body);
    const tail=body.scrollHeight-body.clientHeight;
    if(tail>stops.at(-1)+2)stops.push(tail);
   }
   update();
  };
  return title;
 }
 return heading;
}
function stateCompanion(v,a,change){

 const body=div('scroll26');
 const races=stateMenu(v);
 const house=(v.frame.groups.get('usHouse')||[]).filter(r=>r.state===v.state&&(!r.party||r.party===v.party)).sort(sortName);
 if(v.frame.settings.runoff&&house.some(q=>q.december))return runoffCompanion(v,a,change,house);
 const top=sideHeading(v,names[v.state],races.length?'Statewide races':house.length?'House districts':shortOffice(v.type),change);
 if(!races.length&&!house.length)races.push(v.race);
 if(!races.length&&house.length&&v.race&&!v.overview){
  const sub=resultBar(v.race,v,a,true);
  sub.querySelector('.side-title26 .fit-item').textContent=v.race.ref?.endsWith('-AL')?'At large':'District '+v.race.district;
  body.append(sub);
 }
 // In the camera's state view the upper slate and a block of House
 // margins share the screen. Non-featured offices are one flick away.
 const core=new Set(['president','usSenate','governor','ltGovernor','attorneyGeneral','secretaryOfState','railroadCommissioner']);
 const leading=races.filter(r=>core.has(r.type)).slice(0,5);
 const topRaces=house.length&&leading.length>=3?leading:races;
 const remaining=races.filter(r=>!topRaces.includes(r)).map(r=>resultBar(r,v,a));
 for(const [i,r] of topRaces.entries())body.append(resultBar(r,v,a,i===0));
 if(house.length){
  // Keep the order fixed while the vote advances. Previous margins
  // break ties only when both seats have a comparable baseline.
  if(v.frame.settings.midterms){
   house.sort((x,y)=>+!!y.battleground-+!!x.battleground||
    (x.referenceStrength??1)-(y.referenceStrength??1)||sortName(x,y));
  }
  body.append(button('duo-label26 minor-head26','House • '+names[v.state],()=>a.selectType('usHouse'),flexText('House','side-title26')),listOfSeats(house,v,a,r=>a.choose(r),'watch',true));
 }
 const head=fitSlate(body,top,v.H,topRaces.length||Number(!!(house.length&&v.race&&!v.overview)),house,remaining);
 return div('pack26 state-ticket26',head,body);
}
function selectWatch(rows,v){
 const key=r=>[r.battleground?r.survey?.fresh?-1:0:1,r.watchMargin??r.referenceStrength??r.pastMargin??(v.frame.settings.reference&&r.total?r.margin:.96)];
 const keymap=new Map(rows.map(r=>[r,key(r)]));
 const relevant=[...rows].sort((a,b)=>keymap.get(a)[0]-keymap.get(b)[0]||keymap.get(a)[1]-keymap.get(b)[1]||sortName(a,b));
 return relevant;
}
function controlHeading(v,totals,change,label){
 const ch=totals;
 const heading=button('side-top26 cap26','Change companion screen • Q',change,year26(v.frame.year,'short'),flexText(label,'side-main26'));
 const side=ch.control;
 if(ch.full&&side&&!v.primary){
  const box=div('won-control26',div('party-control26',span('',side==='D'?'Dem':side==='R'?'GOP':'Ind'),tick()),span('','Control'));
  box.style.setProperty('--party',hue[side]);heading.append(box);
 }
 return heading;
}
function controlCap(v,a,totals,change,label){
 const ch=totals;
 const side=ch.control;
 const heading=controlHeading(v,totals,change,label);
 const count=div('pair-meter26');
 let i=0;
 for(const p of ['D','I','U','R']){
  const total=p==='U'?ch.uncalled:ch[p];
  if(!total)continue;
  const z=div('seatrange26 '+p);
  z.style.width=100*total/ch.total+'%';z.style.setProperty('--party',p==='U'?'#697589':hue[p]);
  if(total/ch.total>.12)add(z,span('',String(total)),side===p&&p!=='I'&&v.type!=='governor'?tick():null);
  z.title=String(total)+(p==='U'?' uncalled':' '+p);count.append(z);i++;
 }
 const marker=div('seat-mid26');marker.style.left=100*(ch.threshold-.5)/Math.max(1,ch.total)+'%';if(ch.full)count.append(marker);
 const message=!ch.full||v.primary?ch.uncalled+' uncalled':ch.threshold+' to control';
 return div('side-top-pack26',heading,count,div('control-line26',message));
}
function nationalCompanion(v,a,change,go,override){
 const rows=override?.rows||v.races;
 const t=rows[0]?.type||v.type;
 const title=shortOffice(t);
 const ch=houseNumbers(rows,v.primary?null:v.frame.hold);
 const showCh=!v.primary&&(t==='usHouse'||t==='usSenate'&&(ch.continuing||ch.total===100)||t==='governor');
 const cap=override?.estimate?{...ch,D:override.estimate.D,R:override.estimate.R,I:Math.max(0,ch.total-override.estimate.D-override.estimate.R),uncalled:0,control:override.estimate.control||ch.control}:ch;
 const top=showCh?controlCap({...v,type:t},a,cap,change,title+(t==='usHouse'?override?.estimate?' estimate':' results':'')):sideHeading(v,'Races of interest',title,change);
 if(showCh&&override?.estimate&&ch.full){
  const meter=top.querySelector('.pair-meter26');meter.title=override.estimate.studio?'NBC News estimate • 5:19:35':'Decision Desk seat estimate';
  const label=top.querySelector('.control-line26');
  label.textContent=override.estimate.studio?'NBC estimate  •  218 to control':ch.threshold+' to control';label.classList.add('predicted26');
 }
 const order=selectWatch(rows,v);
 const items=order.filter(r=>r.battleground||(r.watchMargin??r.pastMargin??1)<.09);
 const max=t==='usHouse'?Math.min(70,Math.max(items.length,24)):Math.min(36,Math.max(14,items.length));
 const body=div('scroll26');
 const list=watchSelection(v.frame,rows,order.slice(0,max).sort(sortName));
 const label=button('battles26','Find a race • F',()=>a.panel('find'),flexText(v.primary?'Primary results':v.frame.settings.simulator&&!items.length?'States to watch':t==='usHouse'||t==='usSenate'||t==='president'||t==='governor'?'Battleground races':'Races of interest','center'));
 if(t==='usHouse'&&!v.primary&&list.length){
  const plain=!!override?.plain;
  const title=plain?sideHeading(v,'House races','',change):top;
  if(plain)label.replaceChildren(flexText('Battlegrounds','center'));
  return div('pack26 rotating-house26'+(plain?' house-only26':''),title,sequence('house',listOfSeats(list,v,a,go),label));
 }
 body.append(label,listOfSeats(list,v,a,go));
 if(rows.length>max){
  // The back half of the list is created only when requested.
  body.append(button('battles26 others26','See all '+title+' races',()=>go?override?.all?.()||undefined:a.panel('find'),flexText('All '+rows.length+' races','center'),icon('right',18,3)));
 }
 return div('pack26',top,body);
}
module.exports={controlHeading,shortOffice,sortName,seatCode,houseNumbers,asMargin,priorParty,raceCurrent,districtItem,sideHeading,resultBar,listOfSeats,stateCompanion,nationalCompanion,selectWatch};