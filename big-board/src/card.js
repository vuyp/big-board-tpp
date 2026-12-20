'use strict';
const {names,shortCounty,office,partyName}=require('./names');
const {resolved,displayPct,stageName,sum,pointMargin}=require('./results');
const {classicColors,ticketColor,div,span,add,icon,button,flexText,check,yearLogo,fmt,pct,clip,colors,typeColors}=require('./ui');

const countLabel=(v,label)=>div('target',span('target-count',String(v)),div('target-caption',...(Array.isArray(label)?label:[label]).map(l=>div('',l))));
const presName=(type)=>({president:'Pres',usSenate:'Sen',governor:'Gov',usHouse:'House'})[type]||office(type);
const textFor={early:'Too early to call',close:'Too close to call',recount:'Recount',tabulation:'Ranked choice • tabulating',runoff:'Runoff',advance:'Advancing to general election',tie:'Tie',none:'No votes',open:'Polls open'};
function header(v,actions){
 const {frame:f,state:s,race:r,type,primary,road}=v;
 if(road)return road.title();
 const logo=yearLogo(f.year,v.classic);
 const head=div('headline');
 const goUS=button('go-us','United States • Home',actions.national,logo);
 const title=div('title-box');
 const t=office(type);
 let h=s?r?.localName||names[s]:t;
 if(s&&type!=='president')goUS.append(flexText(t,'eyebrow'));
 if(primary&&s&&type==='president')goUS.append(flexText('Primary','eyebrow'));
 if(!s&&primary)h=(v.party&&v.party!=='N'?partyName(v.party)+' ':'')+t+' Primary';
 title.append(flexText(h,'headline-title',.95));
 const top=button('title-tap',s?'Select state • F':'Choose a race • F',()=>actions.panel('find'),title);
 let goal;
 if(s){
  if(primary)goal=flexText(stageName(r),'meta-single');
  else if(r&&/runoff/i.test(r.stage))goal=flexText('Runoff','meta-single');
  else if(type==='president'&&r){
   const last=v.state&&v.county?f.history(r,null,f.year)[0]:v.hist[0];
   const battleground=r.battleground??(last&&Math.abs(pointMargin(last)??100)<6);
   goal=battleground?flexText('Battleground','meta-single'):countLabel(r.weight,['Electoral',r.weight===1?'Vote':'Votes']);
  }else if(r?.extra)goal=flexText('Special election','meta-single');
  else if(type==='usHouse'&&v.stateRaces.length>1)goal=countLabel(v.stateRaces.length,'Districts');
 }else if(type==='president'&&!primary&&v.national.weight)goal=countLabel(v.national.threshold,['Needed','to win']);
 else if(!primary&&v.chamber.full)goal=countLabel(v.chamber.majority,['Needed','for control']);
 else if(v.races.length)goal=countLabel(v.races.length,v.races.length===1?'Race':'Races');
 if(v.past){goal=flexText('Results • '+v.past,'meta-single')}
 goUS.classList.toggle('more-text',!!goUS.querySelector('.eyebrow'));
 add(head,goUS,top,goal||null);
 return head;
}
function subhead(v,actions){
 const {state:s,race:r,shown:r0,county}=v;
 if(!s)return null;
 const countyLabel=county&&v.locals.get(county);
 let word=countyLabel?(v.classic?countyLabel.name:shortCounty(countyLabel.name)):r?.district!=null?'District '+r.district:'Statewide';
 if(['mayor','schoolBoard','cityCouncil'].includes(v.type)&&!r?.district)word=office(v.type);
 if(v.classic&&county&&r?.houseLocal)word=require('./house-card').seatName(r)+'  '+shortCounty(countyLabel.name);
 if(v.past)word=v.past+' '+word;
 const title=button('geo-title',county?r.houseLocal?'Show district vote':'Show statewide vote':'Find a place • F',county?actions.unpick:()=>actions.panel('find'),
  span('abbr',county&&r.houseLocal?require('./house-card').seatName(r):s),flexText(word,'locality-name',.86));
 const subtitle=div('subhead',title);
 if(r0&&!r0.unknownPct&&(r0.total||r0.done||r0.houseLocal||r.status!=='open')){
  const counted=displayPct(r0.counted,r0.done);
  const bar=div('meter-fill');bar.style.width=(r0.done?100:clip(r0.counted*100,0,100))+'%';
  const readout=button('reported','Show vote remaining',()=>actions.panel('stats'),
   div('reported-num',span('',counted),span('reported-small','% in')),div('meter',bar));
  if(county&&(r0.houseLocal||r0.estimated&&r.extra)){
   const info=require('./house-card'),mark=info.scope(r0);
   if(mark)readout.prepend(span('house-scope26',mark));
   readout.title=info.source(r0);readout.setAttribute('aria-label',readout.title+' • '+counted+'% in • Statistics');
  }
  subtitle.append(readout);
 }
 return subtitle;
}
function status(v){
 const r=v.race;
 if(v.county&&v.shown?.houseLocal)return null;
 if(!r||(v.county&&!v.classic)||v.past||v.frame.mode==='archive')return null;
 const label=r.status==='advance'&&r.advancing?.length?r.advancing.length+' advance to general election':r.withdrawn?'Projection withdrawn':r.rankedRound&&r.status!=='called'?'Round '+r.rankedRound:r.simulator&&r.status==='open'?'Awaiting votes':textFor[r.status];
 if(!label||r.status==='open')return null;
 return div('call-status'+(label.length>22?' long':' '),label);
}
function percentages(c,r,big,ev){
 const val=div('value'+(big?' ev':''));
 if(big){val.append(flexText(String(ev),'value-big'));return val}
 const has=r.total>0;
 if(!has){val.classList.add('no-count');return val}
 const primary=div('value-percent fit',span('fit-item',span('pct-major',c.v===r.total?'100':pct(c.v,r.total)),span('pct-sign','%')));primary.dataset.max='.89';
 val.append(primary,flexText(fmt(c.v),'votes'));
 return val;
}
function line(c,r,v,actions,big=false){
 const third=c.other;
 const none=/^none of (these|the) candidates$/i.test(c.name);
 const named=none||third&&c.name!=='All others';
 const isLocal=!!v.county;
 const winner=r.win?.i===c.i&&!isLocal;
 const qualifies=!isLocal&&r.advancing?.includes(c.i);
 const bg=v.classic&&!v.primary?classicColors[c.party]||classicColors.I:ticketColor(c,v.party);
 const row=button('candidate-row',third?c.name+' • '+fmt(c.v)+' votes':(c.name+' • '+partyName(c.party)+(c.inc?' • Incumbent':'')+(r.total?' • '+fmt(c.v)+' votes':'')),()=>actions.panel('stats'));
 row.dataset.line=c.name;
 row.setAttribute('aria-label',c.name+' • '+(big?fmt(c.ev)+' electoral votes':r.total?fmt(c.v)+' votes, '+pct(c.v,r.total)+'%':'No returns')+(winner?' • winner':qualifies?' • advances':''));
 row.style.setProperty('--party',bg);
 row.style.setProperty('--dark',v.primary?(typeColors[v.party]||typeColors.I):typeColors[c.party]||typeColors.I);
 if(named)row.append(div('headshot ballot-tile',span('party-block','I')));
 else if(!third)row.append(actions.face(c));
 const slogan=div('candidate-block');
 const given=none?'None of these':(v.type!=='president'||v.primary)&&c.last&&c.name!==c.last&&c.name.endsWith(c.last)?c.name.slice(0,-c.last.length).trim():'';
 const name=flexText(none?'Candidates':c.last||c.name,'surname',.97);
 if(given&&(!third||none))slogan.append(flexText(given,'given'));
 slogan.append(name);
 if(!third&&(winner||qualifies||v.party==='N'||(!isLocal&&c.inc&&(v.type!=='president'||v.primary)))){
  const flags=div('flags');
  if(winner||qualifies)flags.append(check());
  if(qualifies)flags.append(span('advance-badge','Advances'));
  if(v.party==='N')flags.append(span('party-flag',c.party));
  if(!isLocal&&c.inc&&(v.type!=='president'||v.primary))flags.append(span('incumbent','Incumbent'));
  if(winner&&v.race?.gain)flags.append(span('gain','+ Gain'));
  slogan.append(flags);
 }
 if(!big&&r.lead?.i===c.i&&r.gap>0&&!third)slogan.append(flexText('Difference: '+fmt(r.gap),'difference'));
 if(named)row.classList.add('named-ballot');
 else if(third)row.classList.add('other');
 row.classList.toggle('has-given',!!given);
 const values=percentages(c,r,big,c.ev);
 row.append(slogan,values);row.classList.toggle('empty',values.classList.contains('no-count'));
 return row;
}
function historical(r){
 const col=div('history-col');
 col.append(div('hist-head',div('hist-kind fit center',span('fit-item',span('hist-year',String(r.year)),span('hist-office',r.party?(r.party==='D'?'Dem':r.party==='R'?'GOP':'Pri'):presName(r.type)))),flexText(fmt(r.total),'hist-total')));
 const order=r.sorted.slice(0,2);
 const others=r.other+sum(r.sorted.slice(2),c=>c.v);
 if(r.notable){if(r.notable.length)order.push(r.notable[0])}
 else if(r.sorted[2]&&r.sorted[2].v>=r.total*.02)order.push(r.sorted[2]);
 else if(others>0)order.push({name:'Other',last:'Other',v:others,party:'I'});
 order.forEach((c,i)=>{
  const card=div('hist-card'+(i===0?' first':''));
  const side=c.party||'I';
  card.style.setProperty('--party',r.party?ticketColor(c,r.party):colors[side]);card.style.setProperty('--dark',typeColors[side]);
  card.append(flexText(c.last||c.name,'hist-name'),div('hist-pct',pct(c.v,r.total),span('small-pct','%')),flexText(fmt(c.v),'hist-votes'));
  col.append(card);
 });
 return col;
}
function balance(v,actions){
 const {chamber:c,primary}=v;
 const names={D:'Democrats',R:'Republicans',I:'Independents',U:'Uncalled'};
 const table=div('chamber');
 const tally=primary?[{party:v.party||'I',seats:v.races.filter(resolved).length,label:'Called'}]:c.parties;
 const uncertain=primary?v.races.filter(r=>!resolved(r)).length:c.uncalled;
 for(const item of [...tally,{party:'U',seats:uncertain}]){
  const side=item.party==='N'?'I':item.party;
  const row=button('chamber-row',item.label||names[side],()=>actions.panel('find',primary&&item.party!=='U'?'called':item.party));
  row.setAttribute('aria-label',(item.label||names[side])+', '+item.seats);
  row.style.setProperty('--party',colors[side]);row.style.setProperty('--dark',typeColors[side]);
  const rail=div('chamber-body',flexText(item.label||names[side],'chamber-name'));
  row.append(rail,flexText(String(item.seats),'chamber-num'));
  table.append(row);
 }
 return table;
}
function resultPanel(v,actions){
 const {frame,state,type,primary,shown:r}=v;
 if(v.road)return v.road.card();
 const score=div('score-panel');
 if(!state&&(type!=='president'||primary)){score.append(balance(v,actions));return score}
 if(!r){
  score.append(div('not-running',flexText('No returns','no-title'),span('','Select another race or state.')));
  return score;
 }
 const header=subhead(v,actions);if(header)score.append(header);
 const flag=status(v);
 if(flag){
  if(v.classic&&header){header.classList.add('with-label');header.querySelector('.geo-title').append(flag)}
  else score.append(flag);
 }
 const table=div('ticket');
 const electors=!state&&!v.popular;
 const list=electors?r.byEV:r.sorted;
 const display=list.slice(0,(!primary&&list.length>3&&state?2:Math.min(list.length,primary?20:6)));
 if(!primary&&!electors&&(r.other||list.length>3)&&(!frame.settings.reference||v.popular&&!state||v.classic&&state)){
  const votes=r.other+sum(list.slice(display.length),c=>c.v);
  display.push({name:'All others',last:'All others',party:'I',v:votes,other:true,i:-3});
 }
 if(state&&!v.classic&&!electors&&r.notable?.length)display.push(r.notable[0]);
 for(const c of display)table.append(line(c,r,v,actions,electors));
 if(display.length>=3)table.classList.add(flag?'compact':'three');
 if(primary&&display.length>=4)table.classList.add('four');
 score.append(table);
 if(v.race?.district!=null&&v.stateRaces.length>1){
  score.append(div('district-nav',button('prev-race','Previous district',()=>actions.increment(-1),icon('left',24,3)),button('more-race','All contests in '+names[state],()=>actions.panel('state-races'),v.stateRaces.length+' districts'),button('prev-race','Next district',()=>actions.increment(1),icon('right',24,3))));
  if(v.hasDistrict&&v.race.houseLocal){
   const nav=score.lastElementChild;nav.classList.add('house-nav26');
   nav.append(button('view-geo26','House county results • X',actions.detail,v.detail?'District map':'County vote'));
  }
 }
 return score;
}
function drawer(v,actions){
 const cols=div('history-drawer');
 if(v.road||!v.state||!v.hist.length)return cols;
 const n=v.historyCount;
 cols.style.width=v.historyWidth+'px';
 const box=div('history-grid');
 v.hist.slice(0,n).forEach((r,i)=>{
  const col=historical(r);
  if(i===n-1)col.classList.add('last-col');
  const head=col.querySelector('.hist-head');
  head.tabIndex=0;head.role='button';
  const quit=button('history-close','Collapse from '+r.year,()=>actions.foldFrom(i),icon('close',15,2.5));
  col.append(quit);
  col.title='Compare with '+r.year+' '+office(r.type);
  col.addEventListener('click',()=>actions.panel('history',i));
  head.setAttribute('aria-label',col.title);
  head.addEventListener('keydown',e=>{if(e.key==='Enter')actions.panel('history',i)});
  box.append(col);
 });
 cols.append(box);
 return cols;
}
module.exports={header,resultPanel,drawer,historical,percentages,presName,check,textFor};
