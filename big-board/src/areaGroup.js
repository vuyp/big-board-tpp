'use strict';
// A geographic comparison is a set of published local returns. It is
// neither a survey nor an estimate of how a group of individuals voted.
const {summarise,sum}=require('./results');
const {elections,keyFor,layerName}=require('./comparison');
const {div,button,span,flexText,icon,fmt}=require('./ui');
const {shortCounty,names}=require('./names');
const {sideHeading}=require('./raceview');
const {result26,digits,tone}=require('./look');
const compatible=v=>!!(v?.newLook&&v.state&&v.race&&v.locals?.size>1&&!(v.frame.settings.reference&&v.state==='AK'&&!v.frame.settings.regions?.AK)&&!v.primary&&!v.race.callOnly&&!v.race.rankedRound&&!v.overview&&!v.road&&!v.sheet&&!v.districtView&&!v.race.interrupted);
const unit=r=>r&&!r.unmapped&&r.id&&r.cs?.length;
const scope=v=>[v.frame.year,v.race?.id,v.party,v.state,v.towns?'town':'county',!!v.race?.december,!!v.frame.settings.reference].join('|');
function word(v,n=2){
 const name=v.towns?v.race?.region==='Region'?'Region':v.state==='MI'?'Place':'Town':
  v.state==='AK'&&v.frame.settings.midterms?'District':v.state==='LA'?'Parish':v.state==='VA'?'Area':
  v.state==='CT'&&v.frame.settings.midterms?'Region':'County';
 return n===1?name:name==='County'?'Counties':name==='Parish'?'Parishes':name+'s';
}
function start(v,ids,tag=''){
 const keys=new Set((ids||[v.county]).filter(key=>unit(v.locals.get(key))));
 return {scope:scope(v),keys,origin:v.county||null,tag,undo:[],redo:[],past:new Map(),stats:new Map(),sort:'total'};
}
function edit(g,keys,tag=''){
 const next=new Set(keys);
 if(g.keys.size===next.size&&[...next].every(k=>g.keys.has(k))&&g.tag===tag)return;
 g.undo.push({keys:g.keys,tag:g.tag});
 if(g.undo.length>64)g.undo.shift();
 g.redo=[];g.keys=next;g.tag=tag;
}
function revert(g,forward=false){
 const [src,dst]=forward?[g.redo,g.undo]:[g.undo,g.redo];
 if(!src.length)return;
 dst.push({keys:g.keys,tag:g.tag});
 Object.assign(g,src.pop());
}
// Roll up only candidates present in all selected rows. The difference
// between the sum of those votes and the sum of each local denominator
// stays in “other”, including tickets available in only part of the state.
const signature=c=>[c.party,c.name].join('|');
function combine(parent,rows,title,previous=false){
 const first=rows[0]||parent;
 const key=c=>previous?signature(c):signature(c)+'|'+c.i;
 const entries=new Map(first.cs.map(c=>[key(c),{...c,ev:0,v:0}]));
 const count=new Map();
 let total=0;
 for(const r of rows){
  const own=new Set();
  for(const c of r.cs){
   const id=key(c),value=entries.get(id);
   if(!value)continue;
   if(own.has(id))return null;
   own.add(id);count.set(id,(count.get(id)||0)+1);value.v+=c.v;
  }
  total+=r.total;
 }
 const cs=[...entries].filter(([id])=>!rows.length||count.get(id)===rows.length).map(t=>t[1]);
 if(!cs.length||cs.length===1&&rows.some(r=>r.cs.length>1))return null;
 const other=total-sum(cs,c=>c.v);
 if(other<0)return null;
 const done=!!rows.length&&rows.every(r=>r.done);
 const r=summarise({
  id:'selected',year:first.year??parent.year,type:first.type,state:first.state,party:first.party,name:title,district:first.district,
  cs,done,status:'county',counted:done?1:0,unknownPct:!done,group:true,part:rows.some(x=>x.part),
  rankedNote:first.rankedNote,firstRound:first.firstRound,novemberBallot:first.novemberBallot,portion:!!first.portion||rows.some(q=>q.portion),byDistrict:rows.some(q=>q.byDistrict),reallocated:rows.some(q=>q.reallocated)
 },-1,other);
 if(other>=(r.sorted[0]?.v||0)&&other){r.lead=null;r.gap=0;r.margin=0;r.partialChoices=true}
 if(other>(r.sorted[1]?.v||0)){r.partialMargin=true;r.gap=0;r.margin=0}
 if(r.firstRound){
  const pair=new Set(first.sorted.map(signature));
  r.sorted=r.sorted.filter(c=>pair.has(signature(c)));
  if(r.sorted.length!==2)return null;
 }
 if(r.win)r.win=null;
 return r;
}
function ledger(v,g,local){
 if(!g.past.has(local.id)){
  const rows=v.primary?[]:elections(v.frame,v.race,local.id,true);
  const set=new Map();
  for(const r of rows){
   if(!r.total||r.year==null||r.unmapped||!r.cs?.length||r===v.race)continue;
   // An earlier whole county cannot stand in for the district's part.
   if(local.part&&!r.portion&&!r.firstRound)continue;
   const k=keyFor(r);
   if(!set.has(k))set.set(k,r);
  }
  g.past.set(local.id,set);
 }
 return g.past.get(local.id);
}
function history(v,g,rows){
 if(!rows.length||v.primary||!v.frame.history)return [];
 const code=v.pin||'';
 if(g.same?.keys===g.keys&&g.same.pin===code&&g.same.length===rows.length)return g.same.list;
 const tables=rows.map(r=>ledger(v,g,r));
 const list=[];
 for(const id of tables[0].keys()){
  const batch=tables.map(m=>m.get(id));
  if(batch.some(r=>!r))continue;
  const result=combine(batch[0],batch,'Selected',true);
  if(result?.total&&result.cs.length>1)list.push(result);
 }
 const move=list.findIndex(x=>keyFor(x)===code);
 if(move>0)list.unshift(...list.splice(move,1));
 g.same={keys:g.keys,pin:code,list,length:rows.length};
 return list;
}
function outline(v,g){
 if(!g||!compatible(v)||scope(v)!==g.scope||v.county)return null;
 const dataSource=[v.frame.mode,!!v.frame.settings.runoff,v.frame.settings.asReported!=null].join(':');
 if(g.dataSource!==dataSource){g.past.clear();g.stats.clear();g.staticPresets=null;g.same=null;g.dataSource=dataSource}
 const source=[...v.locals.values()].filter(unit),rows=source.filter(x=>g.keys.has(x.id));
 if(rows.length!==g.keys.size)return null;
 const caption=rows.length+' '+word(v,rows.length);
 const result=combine(v.race,rows,caption);
 if(!result||!source.length)return null;
 const prior=history(v,g,rows);
 const reporting=rows.filter(r=>r.total>0).length;
 return {source,rows,keys:g.keys,caption,g,result,prior,reporting,total:sum(source,r=>r.total),
  excluded:v.locals.size-source.length,untallied:Math.max(0,v.race.total-sum(source,r=>r.total))};
}
function profile(v,g,r){
 if(g.stats.has(r.id))return g.stats.get(r.id);
 const key=r.fips||(v.state==='AK'&&/^special-district\d+$/.test(r.id)?'029'+r.id.replace(/\D/g,'').padStart(2,'0'):null);
 const value=r.part||r.combined?null:v.frame.settings.reference?
  (v.frame.year===2026||v.frame.year===2024)&&key?require('../data/places26.json')[key]:null:
  v.frame.settings.profile?.(v.state,r.id,false);
 const data=v.frame.settings.reference?value:value?.level==='local'?value.row:null;
 g.stats.set(r.id,data);return data;
}

function presets(v,sel){
 const {g,source}=sel;
 const list=[];
 const offer=(key,name,detail,rows)=>{
  if(!rows.length||rows.length===source.length&&key!=='all')return;
  list.push({key,name,detail,ids:rows.map(r=>r.id)});
 };
 offer('all','All '+word(v).toLowerCase(),'Mapped returns in this contest',source);
 const desc=(a,b)=>b.total-a.total||a.name.localeCompare(b.name);
 const vote=source.filter(r=>r.total).sort(desc);
 const together=(source.length<=6?3:5);
 if(vote.length>together)offer('top','Largest '+together+' by vote','At this point in the count',vote.slice(0,together));
 if(vote.length&&vote.length!==source.length)offer('pending','Awaiting returns','No votes recorded yet',source.filter(r=>!r.total));
 for(const side of ['D','R']){
  const r=side==='D'?'Democratic':'Republican';
  offer(side,r+' leads','Based on the current count',source.filter(q=>q.lead?.party===side));
 }
 if(!g.staticPresets){
  const prefix=list.length;
  const data=source.filter(r=>Number.isFinite(profile(v,g,r)?.[0])&&profile(v,g,r)[0]>0);
  const meta=r=>profile(v,g,r);
  if(data.length>together){
   const ranked=data.slice().sort((x,y)=>meta(y)[0]-meta(x)[0]||x.name.localeCompare(y.name));
   const pop=t=>offer('population'+t,'Top '+t+' by population','Largest of '+fmt(data.length)+' with local profiles',ranked.slice(0,t));
   pop(together);if(data.length>15)pop(10);
   const denom=rows=>fmt(rows.length)+' with data';
   const filtered=(k,name,idx,test,label)=>{
    const rows=data.filter(q=>Number.isFinite(meta(q)[idx]));
    offer(k,name,label+' • '+denom(rows),rows.filter(r=>test(meta(r)[idx])));
   };
   filtered('college','Higher college share',3,n=>n>=40,'At least 40% with a degree');
   filtered('lower','Lower college share',3,n=>n<25,'Under 25% with a degree');
   filtered('latino','Majority Latino',9,n=>n>50,'Over 50% Hispanic or Latino');
   filtered('black','Majority Black',8,n=>n>50,'Over 50% Black'+(v.frame.settings.reference?', non-Hispanic':''));
   if(!v.frame.settings.reference){
    filtered('partyD','Majority Democratic',15,n=>n>50,'Over 50% Democratic');
    filtered('partyR','Majority Republican',16,n=>n>50,'Over 50% Republican');
    filtered('partyI','Independent share',17,n=>n>=33.3333334,'More than one in three');
   }
   filtered('income','High income',1,n=>n>=100000,'Median household income of $100,000+');
  }
  const old=source.map(r=>[r,[...ledger(v,g,r).values()].filter(t=>t.type==='president').sort((a,b)=>b.year-a.year)[0]]);
  const year=Math.max(0,...old.map(([,p])=>p?.year||0));
  const prior=old.filter(([,p])=>p&&p.year===year&&p.lead&&!p.partialMargin);
  for(const side of ['D','R']){
   const picks=prior.filter(([,p])=>p.lead.party===side);
   if(picks.length)offer('old'+side,year+' • '+picks[0][1].lead.last,'Presidential winner • '+fmt(prior.length)+' with a leader',picks.map(t=>t[0]));
  }
  if(year)offer('close',year+' • Within 5 points','Presidential vote',prior.filter(([,p])=>p.cs.length>1&&p.margin<.05).map(t=>t[0]));
  g.staticPresets=list.slice(prefix);
  g.old=new Map(prior.map(([r,p])=>[r.id,p]));
 }else list.push(...g.staticPresets);
 if(g.old.size){
  const year=g.old.values().next().value.year;
  for(const p of ['D','R'])offer('flip'+p,(p==='D'?'Republican to Democratic':'Democratic to Republican'),'Current leads vs. '+year+' president',
   source.filter(r=>r.lead?.party===p&&g.old.get(r.id)?.lead?.party===(p==='D'?'R':'D')));
 }
 return list;
}
const totalLabel=r=>fmt(r.total)+' votes';
const geo=r=>shortCounty(r.name).replace(/^House District /,'HD ').replace(' Planning Region',' Region');
function card(v,a){
 const s=v.selection,{g,caption,result:r,reporting,rows}=s,n=rows.length;
 const go=()=>a.panel('areaGroup');
 const node=result26({...v,shown:r,county:'@group',reading:null},{...a,unpick:go,panel:go});
 node.classList.add('area-card26');
 node.querySelector('.step26')?.remove();
 const sub=node.querySelector('.subhead26');
 const title=n===1?geo(rows[0]):n?caption:'Tap '+word(v).toLowerCase();
 const st=v.race.district!=null?v.state+'-'+String(v.race.district).padStart(2,'0'):v.state;
 sub.replaceChildren(button('title-geo26 geo-title','View totals or change the selection',go,span('abbr26',st),flexText(title,'locality26 locality-name26')),
  button('area-count26',n?reporting+' of '+n+' selected areas with votes • Fit selection • Shift+Z':'Choose a group',()=>{if(!n||!a.map.follow())go()},span('',n?reporting+' / '+n:'Select'),span('',n?'Reporting':'A group')));
 const tool=(action,hint,caption,off=false)=>{
  const b=button('area-tool26 area-'+action+'26',hint,()=>a.area(action),caption);
  b.disabled=off;return b;
 };
 const label=n?(v.race.estimatedAreas?'Est. • ':'')+(g.tag||totalLabel(r)):'Choose a group';
 const nav=div('area-nav26',button('area-total26','Groups, totals & comparisons',go,icon('more',28,3),flexText(label,'area-caption26')),
  tool('undo','Undo selection • Ctrl+Z',icon('undo',32,2.7),!g.undo.length),
  tool('redo','Redo selection • Ctrl+Y',icon('redo',32,2.7),!g.redo.length),
  tool('invert','Select the rest of the map','Invert'),tool('end','Leave selection • Shift+S','Done'));
 node.append(nav);
 return node;
}

function panel(body,v,a,{title,row,note,tag,chip,resultLabel}){
 const s=v.selection;
 if(!s){body.append(note('Open a state with local returns to make a selection.'));return}
 const {caption,result,prior,reporting,source,rows,g}=s,n=rows.length;
 body.append(title((v.race.district!=null?v.state+'-'+v.race.district:names[v.state])+' • '+caption+(g.tag?' • '+g.tag:'')));
 const group=div('chips');
 const act=(label,which)=>group.append(chip(label,()=>a.area(which)));
 if(g.undo.length)act('Undo','undo');
 if(g.redo.length)act('Redo','redo');
 if(n){act('Clear','clear');act('Invert','invert');if(a.map.canFollow())group.append(chip(a.map.following()?'Fit map':'Zoom in',()=>{a.closePanel();a.map.follow()}))}
 group.append(chip('Return to map',a.closePanel,true));act('Done','end');
 body.append(group);
 if(n){
  const balance=combine(v.race,source.filter(r=>!g.keys.has(r.id)),'Remaining');
  const category=(r,label,detail,go)=>{
   if(!r)return;
   body.append(row(label,totalLabel(r)+' • '+detail,resultLabel(r),go));
  };
  category(result,'Selected',fmt(reporting)+' of '+fmt(n)+' reporting',a.closePanel);
  const z=v.volume||require('./outstanding').amounts(v),place=z?.selected;
  if(place){
   const label=z.complete?'Share of local reports':'Estimated votes remaining';
   const share=require('./outstanding').shareLabel(place.percent);
   const missing=z.unallocated>0&&z.complete;
   const hint=z.complete?(missing?'No estimate by place':fmt(z.total)+' votes in all local reports'):share+' of '+fmt(z.left)+' estimated remaining';
   body.append(row(label,hint,tag(z.complete?z.total?share:'—':fmt(place.out),'I'),()=>{a.closePanel();a.remaining()}));
  }
  for(const c of result.sorted){
   body.append(div('detail-cand',tag(c.party,c.party),span('',c.name),span('number',fmt(c.v)+'  '+(result.total?' • '+digits(c.v,result.total)+'%':''))));
  }
  if(result.other)body.append(row('Other votes','Remaining ballots',tag(fmt(result.other))));
  if(balance&&source.length>n)category(balance,'Rest of map',fmt(source.length-n)+' '+word(v,source.length-n).toLowerCase()+' • Invert selection',()=>a.area('invert'));
  if(prior.length)body.append(row('Previous elections',layerName(prior[0])+' • Same areas',tag(fmt(prior.length),'I'),()=>a.panel('history')));
  else body.append(note('No earlier result matches the entire selection.'));
 }
 const summary=[];
 if(v.race.estimatedAreas)summary.push('Estimated local House vote');
 if(s.excluded)summary.push(fmt(s.excluded)+' unmapped '+(s.excluded===1?'row':'rows'));
 if(s.untallied)summary.push(fmt(s.untallied)+' votes outside the mapped totals');
 if(s.total>v.race.total)summary.push('Local reports are '+fmt(s.total-v.race.total)+' votes ahead of the contest total');
 if(rows.some(r=>r.part))summary.push('District portions only');
 if(rows.some(r=>r.writesMissing))summary.push('Local write-ins unavailable in some places');
 if(summary.length)body.append(note(summary.join(' • ')));
 body.append(title('Groups'));
 const offered=presets(v,s);
 const index=offered.findIndex(x=>x.key.startsWith('population'));
 for(const [i,p] of offered.entries()){
  if(i===index)body.append(title(v.frame.settings.reference?'Population and education • Census':'Campaign demographics'));
  if(p.key==='oldD'||p.key==='oldR'&&!offered.some(q=>q.key==='oldD'))body.append(title('Earlier presidential vote'));
  const line=row(p.name,p.detail,tag(fmt(p.ids.length),p.name===g.tag?'D':'I'),()=>a.area('set',p.ids,p.name));
  line.dataset.preset=p.key;body.append(line);
 }
 if(n){
  body.append(title('Selected '+word(v).toLowerCase()));
  for(const r of [...rows].sort((a,b)=>a.name.localeCompare(b.name)))body.append(row(geo(r)+(r.part?' • Part':''),totalLabel(r),resultLabel(r),()=>a.area('open',r.id)));
 }
}
const labelFor=v=>'Select '+word(v).toLowerCase();
function link(body,v,a,row,tag){
 if(!compatible(v))return;
 body.append(row(v.selection?v.selection.caption+' selected':labelFor(v),null,tag('Shift+S','I'),()=>v.selection?a.panel('areaGroup'):a.area('start')));
}
function monitor(v,a,change){
 const {g,caption,result,rows,source}=v.selection,n=rows.length;
 const top=sideHeading(v,n?g.tag||caption:'Select on map',names[v.state]+' • '+totalLabel(result),change);
 const scroll=div('scroll26 area-scroll26');
 const bar=button('area-sort26','Sort the list',()=>{
  const keys=['total','name','margin'];g.sort=keys[(keys.indexOf(g.sort)+1)%keys.length];a.render();
 },flexText(n?'Selected':'Tap to add','area-side-col26'),span('',g.sort==='name'?'A – Z':g.sort==='margin'?'Lead':'Votes'),icon('down',23,3));
 const ordered=(n?rows:source).slice().sort((r,t)=>(g.sort==='margin'?t.gap-r.gap:g.sort==='total'?t.total-r.total:0)||r.name.localeCompare(t.name));
 for(const r of ordered){
  const leader=r.lead,marker=leader&&!r.partialMargin&&r.sorted.length>1?'+'+fmt(r.gap):leader?leader.last:r.total?r.partialChoices?'Other':'Tie':'—';
  const line=button('area-side-line26',(n?'Remove ':'Add ')+r.name+' • '+totalLabel(r),()=>a.area('toggle',r.id),
   div('area-side-left26',flexText(geo(r),'area-unit26'),flexText(leader?leader.last:r.total?'Reported':'No returns','area-who26')),
   div('area-side-right26',flexText(marker,'area-lead26'),flexText(fmt(r.total)+' votes','area-votes26')));
  line.style.setProperty('--party',leader?tone(leader):'#535f6f');
  line.dataset.unit=r.id;scroll.append(line);
 }
 const next=button('area-picks26','Open the selection menu',()=>a.panel('areaGroup'),flexText(n?'Change group':'Choose a group','area-presets26'),icon('right',28,3));
 return div('pack26 group-pack26',top,bar,scroll,next);
}
module.exports={start,outline,word,compatible,revert,edit,combine,card,panel,presets,monitor,link};
