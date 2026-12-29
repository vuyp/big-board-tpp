'use strict';
// Direct election identifiers work from the map and from a local count.
// No fuzzy guessing on seat numbers. In particular NY-1 and NY-10 are
// different destinations even when the House list is sorted by margin.
const {clean,names,ids,office}=require('./names');
const states=new Map(ids.flatMap(id=>[[id.toLowerCase(),id],[clean(names[id]),id]]));
const common={usSenate:['sen','senate','ussenate','senator'],usHouse:['cd','usrep','house','ushouse','congress','congressional'],
 governor:['gov','governor'],president:['pres','president'],attorneyGeneral:['ag'],ltGovernor:['lg'],secretaryOfState:['sos']};
const houseLabels=['uscongressionaldistrict','congressionaldistrict','congressional','district','dist','usrep','ushouse','house','cd'];
const byCode=new Map();
for(const [type,aliases] of Object.entries(common))for(const alias of aliases)byCode.set(alias,type);
function parseDistrict(query,active){
 let q=clean(String(query||'').replace(/['’]s\b/gi,''));
 if(q.length<3)return null;
 let explicit=null;
 for(const label of houseLabels){
  if(q.startsWith(label)){q=q.slice(label.length);explicit='usHouse';break}
 }
 const match=q.match(/(atlarge|al|0*\d{1,3})(?:st|nd|rd|th)?(?:congressionaldistrict|district|cd)?$/);
 if(!match)return null;
 let prefix=q.slice(0,match.index);
 if(q.endsWith('cd')||q.endsWith('congressionaldistrict'))explicit='usHouse';
 for(const label of houseLabels)if(prefix.endsWith(label)&&!states.has(prefix)){
  prefix=prefix.slice(0,-label.length);
  if(label!=='dist'&&label!=='district')explicit='usHouse';
  break;
 }
 const state=states.get(prefix);
 if(!state)return null;
 const al=match[1]==='al'||match[1]==='atlarge'||+match[1]===0;
 const type=al?'usHouse':explicit||(['stateHouse','stateSenate','cityCouncil','schoolBoard'].includes(active)?active:'usHouse');
 return {state,type,al,n:al?1:+match[1]};
}
function direct(frame,raw,active){
 const q=clean(raw);
 if(q.length<3||q.length>70||!frame?.groups)return [];
 const d=parseDistrict(raw,active);
 if(d){
  const r=(frame.groups.get(d.type)||[]).filter(r=>r.state===d.state);
  if(!r.length)return [];
  const atLarge=d.type==='usHouse'&&r.every(a=>a.atLarge??(a.district==null||Number(a.district)<=1&&!a.extra||/^(?:atlarge|al)$/i.test(clean(a.district))));
  if(d.al&&!atLarge)return [];
  return r.filter(a=>+a.district===d.n||d.n===1&&atLarge);
 }
 // Accept the exact published short code for any of the state offices.
 const specific=/^[a-z]{2,9}\d?[\s._–—-]+[a-z]{2}(?:[\s._–—-]+\w+)?$/i.test(String(raw).trim());
 if(specific){
  const exact=(frame.races||[]).filter(r=>r.ref&&clean(r.ref)===q);
  if(exact.length)return exact;
 }
 // Both "GOV ME" and "Maine governor" are unambiguous, while "ME"
 // should keep the existing state/municipality search and place ranking.
 for(const [name,state]of states){
  const tags=[];
  if(q.startsWith(name))tags.push(q.slice(name.length));
  if(q.endsWith(name))tags.push(q.slice(0,-name.length));
  for(const tag of tags){
   if(!tag)continue;
   const type=byCode.get(tag)||[...frame.groups.keys()].find(t=>clean(office(t))===tag);
   if(type){
    const rows=(frame.groups.get(type)||[]).filter(r=>r.state===state);
    if(rows.length)return rows;
   }
  }
 }
 return [];
}
// On a county map the short label can also be a town in a different
// county. A bare name in this list should go to the reported result.
// The Places tab still offers the standalone map point.
const suffix=/\s+(?:and borough|county|co\.?|borough|census area|municipality|parish|planning region)$/i;
function localKeys(name){
 const full=String(name||'');
 const short=full.replace(suffix,'');
 const keys=[clean(full)];
 if(full!==short){
  keys.push(clean(short));
  if(/ county$/i.test(full))keys.push(clean(short+' co'));
  if(/ borough$/i.test(full))keys.push(clean(short+' boro'));
 }
 if(/\bst\.?\s/i.test(full))keys.push(...keys.map(q=>q.replace(/^st/,'saint')));
 else if(/^saint\s/i.test(full))keys.push(...keys.map(q=>q.replace(/^saint/,'st')));
 return keys;
}
// "Fulton County GA", "Pennsylvania Montgomery Co.", "Orleans Parish, LA".
// Look only inside the current office and party. List each contributing
// seat separately when a single county crosses district boundaries.
function addressedArea(v,raw){
 if(!raw||raw.length>88||v.road)return [];
 const norm=String(raw).toLowerCase().replace(/[\s.,_–—:/-]+/g,' ').trim();
 if(!/\b(county|co|parish|borough|boro|census area|municipality|planning region|city)\b/.test(norm))return [];
 const keys=new Map();
 for(const [s] of v.groups){
  if(!s||!names[s])continue;
  const code=s.toLowerCase();
  for(const state of [names[s].toLowerCase(),code]){
   const place=norm.endsWith(' '+state)?norm.slice(0,-state.length-1):
    norm.startsWith(state+' ')?norm.slice(state.length+1):null;
   if(place&&/\s(county|co|parish|borough|boro|census area|municipality|planning region|city)$/.test(place)){
    keys.set(s,clean(place));break;
   }
  }
 }
 const out=[];
 for(const [s,want] of keys){
  for(const seat of v.groups.get(s)){
   if(!seat.hasCounties)continue;
   const area=v.frame.counties(seat).find(item=>localKeys(item.name).includes(want));
   if(area)out.push({seat,area});
  }
 }
 return out.sort((a,b)=>Number(b.seat.id===v.race?.id)-Number(a.seat.id===v.race?.id)||
  Number(a.seat.district||0)-Number(b.seat.district||0)||a.seat.id.localeCompare(b.seat.id));
}
function keyboard(input,list,body){
 let cursor=null;
 const rows=()=>Array.from(list.querySelectorAll('button[data-race]'));
 const selected=()=>cursor&&rows().find(t=>t.dataset.race===cursor);
 const clear=()=>{
  cursor=null;input.removeAttribute('aria-activedescendant');
  list.querySelector('.finder-active')?.classList.remove('finder-active');
 };
 const mark=(el,move)=>{
  if(!el){clear();return}
  list.querySelector('.finder-active')?.classList.remove('finder-active');
  cursor=el.dataset.race;
  el.classList.add('finder-active');el.id='finder-choice-'+Array.prototype.indexOf.call(list.children,el);
  input.setAttribute('aria-activedescendant',el.id);
  if(!move)return;
  // The full sheet can be scaled by the on-air layout. Offset geometry
  // and scrollTop use layout units, getBoundingClientRect uses screen units.
  const b=body.getBoundingClientRect(),h=el.getBoundingClientRect(),s=body.querySelector('.search-stick').getBoundingClientRect();
  const factor=b.height/Math.max(1,body.offsetHeight)||1;
  if(h.top<s.bottom)body.scrollTop+=(h.top-s.bottom-2)/factor;
  else if(h.bottom>b.bottom)body.scrollTop+=(h.bottom-b.bottom+2)/factor;
 };
 const restore=()=>{if(cursor)mark(selected(),false)};
 function controlKey(e){
  if(body.getRootNode().activeElement!==input||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return false;
  const key=e.key;
  if(key==='Enter'){
   const el=selected()||list.querySelector('button');
   if(el&&!e.repeat)el.click();
   return true;
  }
  if(!['ArrowDown','ArrowUp','PageUp','PageDown'].includes(key))return false;
  const items=rows();if(!items.length)return true;
  const i=items.findIndex(el=>el.dataset.race===cursor);
  const step=key.startsWith('Page')?Math.max(1,Math.floor((body.clientHeight-body.querySelector('.search-stick').offsetHeight)/Math.max(1,items[0].offsetHeight))-1):1;
  const down=key.endsWith('Down');
  const next=i<0?(down?0:items.length-1):Math.max(0,Math.min(items.length-1,i+(down?step:-step)));
  mark(items[next],true);return true;
 }
 input.setAttribute('aria-controls','finder-list');
 list.id='finder-list';
 input.addEventListener('input',()=>{clear();body.scrollTop=0});
 return {clear,restore,controlKey};
}
module.exports={direct,parseDistrict,keyboard,localKeys,addressedArea};
