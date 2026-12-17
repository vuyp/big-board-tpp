'use strict';
// House results for one county or municipality. A source without district
// portions can supply full seats from an existing campaign plan instead.
// Published and modeled results stay separate, tied to the active frame.
const {shortCounty,names}=require('./names');
const {shortOffice,sideHeading}=require('./raceview');
const {tone,printRace,digits}=require('./look');
const {button,div,span,flexText,fmt,fitAll}=require('./ui');
const lookup=new WeakMap();
const display=t=>({ltGovernor:'Lt. Gov',attorneyGeneral:'Atty. Gen.',secretaryOfState:'Sec. State',superintendent:'Supt.'})[t]||shortOffice(t);
const excluded=p=>!p||p.combined||p.unmapped&&!/^26\d{8}$/.test(p.id);
const offices=['president','usSenate','governor','ltGovernor','attorneyGeneral','secretaryOfState','treasurer','auditor','controller','comptroller','superintendent'];
function links(v){
 if(!v.county||!v.state||v.primary||v.party||v.overview||v.road||v.reading||v.selection||!v.race||v.race.rankedRound)return;
 const f=v.frame,ref=!!f.settings.reference;
 const now=v.locals.get(v.county);
 if(excluded(now))return;
 if(ref?!f.settings.midterms:!f.districts?.countySeats||f.settings.campaignArchive||f.settings.simulator)return;
 const units=!!(v.towns&&now.parent);
 if(!ref&&units)return;
 const key=[v.state,v.county,units].join('/');
 let memo=lookup.get(f);
 if(!memo){memo=new Map();lookup.set(f,memo)}
 if(memo.has(key))return memo.get(key);
 const seats=f.groups.get('usHouse');
 if(!seats)return;
 const state=v.state,id=v.county;
 const a=ref?null:new Set(f.districts.countySeats(state,id));
 if(!ref&&!a.size)return;
 const house=[],general=[];
 const inState=r=>r.state===state&&!r.party&&!r.rankedRound;
 function local(r){
  if(!r.hasCounties)return;
  const rows=units?(r.hasTowns?f.settings.municipal?.(r)?.rows:undefined):f.counties(r);
  const row=rows?.find(q=>q.id===id);
  if(excluded(row)||!!row.parent!==units||row.fips&&now.fips&&row.fips!==now.fips)return;
  return row;
 }
 for(const race of seats){
  if(!inState(race))continue;
  if(!ref){
   if(a.has(+race.district))house.push({race,local:race.houseLocal?local(race):null});
   continue;
  }
  const result=local(race);
  if(result)house.push({race,local:result});
 }
 if(!house.length){if(ref)memo.set(key,null);return}
 house.sort((a,b)=>a.race.district-b.race.district);
 for(const t of offices)for(const race of f.groups.get(t)||[]){
  if(!inState(race)||race.district!=null)continue;
  const result=local(race);
  if(result&&!result.part&&!result.unmapped)general.push({race,local:result});
 }
 const model={name:shortCounty(now.name),key:id,state,units,ref,house,general,canLocal:house.every(x=>!!x.local)};
 memo.set(key,model);
 return model;
}
function heading(v,model){
 return model.canLocal?(model.units?'House vote by town':'Local House vote'):'House districts here';
}
// The colored band represents all reported votes. Keep any unassigned
// remainder gray. The margin uses the top two actual candidate totals.
function line(v,a,item,model,full,fromSide,active){
 const {race,local}=item;
 const r=full?race:local;
 const key=full?null:model.key;
 const house=race.type==='usHouse';
 const label=house?(race.ref||printRace(race)):display(race.type)+(race.extra?' • Sp.':'');
 const scope=full?'Full district':r.estimated?r.part?'Part • Est.':'Local • Est.':r.unmapped?'Off map':r.part?'Part in seat':model.units?'Whole town':'Local';
 const sub=(race.december?'Dec 12 • ':'')+scope;
 const top=r.total?r.sorted?.[0]:null;
 const leader=top&&r.lead&&!r.partialChoices?top:null;
 const name=leader?leader.last||leader.name:r.partialChoices?'Other votes':r.total?'Tied':r.unopposed?'Unopposed':'Awaiting vote';
 const gap=leader&&!r.partialMargin&&r.cs.length>1&&r.gap>0?
   (100*r.gap/r.total<.05?'<0.1':'+'+digits(r.gap,r.total)):'';
 const title=label+' • '+sub+' • '+fmt(r.total)+' votes • '+(leader?.name||name)+(gap?' leads by '+fmt(r.gap)+' votes':'');
 const badge=div('ac-unit26',flexText(label,'center'),flexText(sub,'center'));
 const vote=div('ac-value26',flexText(name),flexText(gap,'center'),flexText(fmt(r.total)));
 vote.style.setProperty('--side',leader?tone(leader,null):'#40536b');
 const stripe=div('ac-stripe26');
 if(r.total)for(const c of r.cs.slice().sort((a,b)=>a.i-b.i)){
  if(!(c.v>0))continue;
  const bar=span('');bar.style.width=100*c.v/r.total+'%';bar.style.background=tone(c,null);stripe.append(bar);
 }
 const current=active.race?.id===race.id&&(active.county||null)===key;
 const b=button('ac-open26','Open '+title,()=>a.openLinked(race,key,false,fromSide),badge,vote,stripe);
 const entry=div('ac-row26'+(current?' ac-selected26':''),b);
 entry.dataset.seat=race.ref||race.id;
 entry.dataset.total=String(r.total);entry.dataset.area=key||'';
 if(current)b.setAttribute('aria-current','true');
 if(v.dual&&!a.isHeld?.()){
  const pin=button('ac-pin26','Hold '+title,()=>a.openLinked(race,key,true,false),span('','Hold'));
  entry.append(pin);
 }
 return entry;
}
function crossingBoard(v,a,change,asPanel=false){
 const data=links(v);if(!data)return;
 const {name,state,house,general,canLocal}=data;
 const head=sideHeading(v,name,names[state]+' • House',asPanel?a.closePanel:change);
 if(asPanel)head.title='Back to results';
 const host=div('pack26 ac-board26',head);
 const book=a.session;
 const body=div('scroll26');if(asPanel)body.dataset.stack='crossings';
 const active=a.current?.()||v;
 const holding=a.isHeld?.();
 const fromSide=!asPanel&&!holding;
 const cap=div('ac-cap26');
 const local=button('',data.units?'Town returns by seat':'Local returns by seat',()=>switchTo(false),span('',data.units?'Town vote':'Local vote'));
 const all=button('','Show the entire result for each district',()=>switchTo(true),span('','Full districts'));
 if(canLocal)cap.append(local,all);else cap.append(span('','Full district results'));
 host.append(cap,body);
 function switchTo(full){
  if(canLocal)book.acWhole=full;
  render(full);
  if(host.isConnected){fitAll(host);body.scrollTop=0}
 }
 function render(full){
  local.setAttribute('aria-pressed',String(!full));all.setAttribute('aria-pressed',String(full));
  const sub=title=>div('ac-sub26',flexText(title),span('','Lead'),span('','Votes'),v.dual&&!holding?span('',''):null);
  body.replaceChildren(sub('House • '+house.length));
  for(const item of house)body.append(line(v,a,item,data,full,fromSide,active));
  if(general.length){
   body.append(sub('Local vote'));
   for(const item of general)body.append(line(v,a,item,data,false,fromSide,active));
  }
 }
 render(!canLocal||!!book.acWhole);
 return host;
}
module.exports={links,crossingBoard,heading};
