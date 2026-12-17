'use strict';
const {div,button,span,flexText,fmt,clip}=require('./ui');
const {names,countyKey,shortCounty}=require('./names');
const {sideHeading,shortOffice}=require('./raceview');
const {tone,digits}=require('./look');
const {links}=require('./crossings');
const labels=['Population','Median income','Median age','College degree','Income inequality','Poverty rate','Homeownership','Median home value','Black','Hispanic or Latino','Per capita income','Unemployment','Under 18','Age 65+','Registered voters','Democratic','Republican','Independent','Regular gas','White','Asian'];
const fraction=n=>n==null?null:100*n;
const rate=(n,total)=>total&&n!=null?100*n/total:null;
const snapshot=x=>x&&[x.pop,null,null,fraction(x.collegeEd),null,x.belowPoverty,null,null,x.african,x.hispanic,x.perCapitaIncome,x.unemployment,
 rate(x.under18,x.pop),rate(x.over65,x.pop),fraction(x.regVoters),fraction(x.demPop),fraction(x.repPop),fraction(x.indPop),null,x.caucasian,x.asian];
// Game profiles have a deliberately short allowlist. Never read turnout,
// voter choices, or withheld vote counts from the simulation.
function campaignProfiles(get){
 return (s,key,isCity,seat)=>{
  const us=get('nationStats'),state=s&&get(s.toLowerCase()+'Stats');
  if(!us?.pop||s&&!state?.pop)return;
  const local=key&&state?.counties?.find(row=>countyKey(s,row.name)===key);
  const city=isCity&&get('cityStats');
  const district=seat!=null&&!key&&state?.usHouseDistricts?.find(d=>Number(d.district)===Number(seat)&&d.pop>0);
  const area=local||city||district||state||us;
  if(!area.pop)return;
  return {row:snapshot(area),national:snapshot(us),sub:local||city?shortCounty(area.name):district?'District '+seat:s?'Statewide':'National',level:local?'local':city?'city':district?'seat':s?'state':'us'};
 };
}
function profile(v){
 const {frame:f,county:key,state:s,race:r,locals}=v;
 let data;
 const local=key&&locals.get(key);
 if(f.settings.reference){
  if(f.year!==2026&&f.year!==2024)return;
  const places=require('../data/places26.json');
  const isSeat=s&&r?.type==='usHouse'&&!r.redrawn&&!v.overview&&places[r.ref];
  let id=local&&!local.unmapped&&!local.combined?local.fips:null;
  // A whole area's Census estimates can provide context. Label the
  // scope on both screens and never attach them to a fragment's trend.
  if(local?.part&&local.unmapped&&/^26\d{8}$/.test(local.id))id=local.id;
  if(local&&s==='AK'&&f.year===2024&&/^special-district\d+$/.test(key)){
   id='029'+key.replace(/\D/g,'').padStart(2,'0');
  }
  const here=!!(id&&places[id]);
  const seat=!local&&isSeat;
  const row=here?places[id]:seat||places[s||'US'];
  const context=here&&!!local.part;
  const sub=here?(context?'Entire ':'')+shortCounty(local.name).replace(/^House District /,'District ').replace(/ Planning Region$/,''):
    !s?'National':seat?'District '+r.district:'Statewide';
  data={row,national:places.US,sub,level:context?'context':here?'local':seat?'seat':s?'state':'us',context,ref:true};
 }else data=f.settings.profile?.(s,key,!!r?.localName&&r.state===f.settings.home,
  !v.overview&&r?.type==='usHouse'&&!f.settings.campaignArchive?r.district:null);
 if(!data?.row?.[0])return;
 if(!data.ref&&key&&v.shown?.part&&v.shown.houseLocal)data={...data,context:true,sub:'Entire '+data.sub};
 const match=!v.overview&&(key?data.level==='local':r?.type==='usHouse'?data.level==='seat':data.level==='state'&&!r?.district);
 const prior=match&&!v.selection?v.hist.findIndex(q=>q.type==='president'&&q.total):-1;
 return {...data,title:s?names[s]:'United States',prior};
}
function value(i,x){
 if(i===18)return '$'+x.toFixed(2);
 if(i===0)return fmt(Math.round(x));
 if([1,7,10].includes(i))return '$'+fmt(Math.round(x));
 if(i===2)return x.toFixed(1);
 if(i===4)return x.toFixed(3);
 return x.toFixed(1)+'%';
}
function caption(i,x,us){
 if(!i||!(us>0))return '';
 const k=(x-us)/us;
 const cmp=Math.abs(k)<.1?'Near':Math.abs(k)>=.25?'Well '+(k>0?'above':'below'):k>0?'Above':'Below';
 return cmp+' U.S. avg';
}
function precedent(v,a,data){
 const r=v.hist[data.prior];if(!r)return null;
 const title=div('duo-label26',flexText(r.year+' '+shortOffice(r.type),'side-title26'));
 const bar=div('duo-pair26');
 const top=r.sorted.slice(0,2);
 for(const c of top){
  const box=div('duo-choice26',div('side-votes26',flexText(c.last,'side-cand26'),flexText(digits(c.v,r.total)+'%','side-pct26')));
  box.style.setProperty('--party',tone(c,r.party));
  box.style.flexGrow=String(clip(c.v/(top[0].v+(top[1]?.v||0)||1),.35,.65));bar.append(box);
 }
 return button('split-contest26 place-old26','Compare '+r.year+' '+shortOffice(r.type),()=>{a.closePanel();a.goToYear(data.prior)},title,bar);
}
function districtCounties(v,a,body){
 const f=v.frame;
 const places=f.districts?.areasOf?.(v.state,v.race.district);
 if(!places?.length)return;
 const label=v.state==='LA'?'Parishes':v.state==='AK'?'Boroughs & areas':['VA','MO','MD','NV'].includes(v.state)&&places.some(x=>/ city$/i.test(x.name))?'Counties & cities':'Counties';
 body.append(div('place-kicker26',label+' • '+places.length));
 // House links open the portion in this seat. Office links preserve
 // the countywide comparison, including for a split county.
 const races=['president','usSenate','governor'].map(type=>
  f.groups.get(type)?.find(r=>r.state===v.state&&r.hasCounties&&r.district==null&&!r.rankedRound&&!r.party&&!r.extra)).filter(Boolean);
 const pool=races.map(r=>[r,new Set(f.counties(r).map(c=>c.id))]);
 const list=div('plan-areas26');
 for(const row of places){
  const available=pool.find(([,ids])=>ids.has(row.id))?.[0];
  const name=shortCounty(row.name);
  const caption=flexText(name,'plan-area-name26');
  const status=span('plan-area-status26',row.whole?'Whole':'Split');
  if(v.race?.houseLocal&&v.locals.has(row.id)&&a.openLinked){
   const vote=v.locals.get(row.id);
   const line=div('plan-item26 plan-local26');
   const jump=button('plan-house26','Show '+name+' in '+require('./house-card').seatName(v.race),()=>a.openLinked(v.race,row.id),
    caption,status,flexText((vote.estimated?'Est. ':'')+fmt(vote.total),'plan-count26'));
   jump.dataset.localSeat=row.id;
   line.append(jump);
   if(available&&a.holdCounty&&!a.isHeld?.()){
    const other=button('plan-area-link26','Compare '+name+' • '+shortOffice(available.type)+' • Entire county',()=>a.holdCounty(available,row.id),flexText(shortOffice(available.type)+'  ›','center'));
    other.dataset.fromSeat=row.id;other.dataset.office=available.id;line.append(other);
   }
   list.append(line);continue;
  }
  if(!available||!a.holdCounty||a.isHeld?.()){list.append(div('plan-item26',caption,status));continue}
  const office=shortOffice(available.type);
  const title=(v.dual?'Hold ':'Show ')+name+' • '+office+' • Full local result';
  const b=button('plan-item26',title,()=>a.holdCounty(available,row.id),caption,status,flexText(office+'  ›','plan-area-link26 center'));
  b.dataset.fromSeat=row.id;b.dataset.office=available.id;list.append(b);
 }
 body.append(list);
}
function placeBoard(v,a,change,asPanel=false){
 const p=profile(v);if(!p)return null;
 const {national,level}=p;
 const row=p.row.slice(),localFuel=v.reading?.placeGas,seat=v.reading?.key==='maine';
 if(localFuel!=null)row[18]=localFuel;
 const title=sideHeading(v,p.title,p.sub,asPanel?a.closePanel:change);
 if(asPanel)title.title='Back to results';
 const cap=div('place-heading26',flexText('About this place','center'));
 const body=div('scroll26');
 const host=div('pack26 place26',title,cap,body);
 const old=v.towns&&v.county?null:precedent(v,a,p);
 if(old)body.append(old);
 const scope=p.context?(v.locals.get(v.county)?.parent?'Entire municipality':v.state==='LA'?'Entire parish':v.state==='CT'?'Planning region':'Entire county'):'Demographics';
 const jump=links(v)&&!(!asPanel&&a.isHeld?.());
 if(jump)body.append(button('place-kicker26 ac-jump26','House by district • Shift+H',a.districtLinks,flexText(scope),span('','House  ›')));
 else body.append(div('place-kicker26',scope));
 const table=div('place-grid26'+(!old?' tall26':'')),first=level==='us';
 const order=localFuel!=null?[0,1,18,3,2,5,6,7,10,4,8,9]:seat?[0,1,2,3,10,5,6,7,4,8,9]:p.ref?(old?[0,1,2,3,4,8,9,5,6,7,10]:[0,1,3,10,2,5,6,7,4,8,9]):level==='seat'?[0,19,8,9,20,14,15,16,17]:[0,10,3,5,11,8,9,12,13,14,15,16,17];
 const usable=order.filter(i=>row[i]!=null&&Number.isFinite(row[i]));
 const tiles=usable.length>=4?4:2;
 for(const [slot,i] of usable.entries()){
  const now=row[i],base=national[i],small=slot<tiles;
  const wide=p.ref?(i===2||i===10&&seat)&&!small:!small;
  const note=i===18?'County avg • Nov 3':first?'':caption(i,now,base);
  const title=labels[i];
  const num=flexText(value(i,now),'place-number26'+(small?' center':''));
  const above=flexText(title,'place-name26'+(small?' center':''));
  const source=p.ref?i===4?'Gini index of household income':i===8?'Black alone, non-Hispanic':i===3?'Bachelor’s degree or higher, age 25+':title:title;
  const tile=div('place-box26 '+(small?'compact26':wide?'flat26':'regular26'),above,
   div('place-amount26',num,note?flexText(note,'place-rel26'+(small?' center':'')):null));
  tile.title=source+' • '+value(i,now)+(first||base==null?'':'  |  U.S. '+value(i,base));
  tile.dataset.metric=String(i);
  if(i===14)table.append(div('place-kicker26','Voter profile'));
  table.append(tile);
 }
 body.append(table);
 if(p.context||p.ref||localFuel!=null){
  const source=[p.context?'Whole area':null,p.ref?'U.S. Census • ACS 2020–24':null,localFuel!=null?'Gasoline • NBC News '+v.reading.position:null].filter(Boolean);
  body.append(div('place-source26',source.join(' • ')));
 }
 if(!first){
  const compare=button('place-us26','Compare to the national average',()=>{host.classList.toggle('us-compare26');compare.setAttribute('aria-pressed',String(host.classList.contains('us-compare26')));compare.textContent=host.classList.contains('us-compare26')?'Show comparison labels':'Show U.S. figures'});
  for(const cell of table.querySelectorAll('[data-metric]')){
   const i=+cell.dataset.metric;
   if(national[i]!=null)cell.lastChild.append(div('place-base26','U.S. '+value(i,national[i])));
  }
  body.append(compare);
 }
 if(!p.ref&&level==='seat')districtCounties(v,a,body);
 if(asPanel)body.dataset.stack='place26';
 return host;
}
module.exports={profile,placeBoard,campaignProfiles};
