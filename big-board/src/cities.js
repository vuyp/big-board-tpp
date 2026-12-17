'use strict';
// A place is a point on the map. It does not carry a return. Only the
// chosen election frame can supply a reporting unit and vote counts.
const {names,clean,countyKey}=require('./names');
const index=new Map(),bySize=new Map(),core=new Map();
const norm=n=>String(n).replace(/\s+/g,' ').replace(/^Ft\.? /,'Fort ').replace(/, D\.C\.$/,'');
const key=n=>clean(n.replace(/\bsaint\b/gi,'st').replace(/\bft\.?\s+/gi,'fort ').replace(/\btwp\.?\b/gi,'township').replace(/\bthe bronx\b/i,'Bronx'));
const morePrecise={
 KY:{48000:'Louisville city',48006:'Louisville'},
 MD:{16625:'Chevy Chase CDP'},NY:{75021:'Tonawanda Town CDP'},
 OH:{15981242:'Washington Township (SE)',15981662:'Washington Township (NW)'},
 WI:{62250:'Pewaukee village',78660:'Superior village',84275:'Waukesha village'}
};
function places(s){
 if(index.has(s))return index.get(s);
 const areas=require('../data/cityAreas26.json')[s];
 const arr=(require('../data/cities26.json')[s]||[]).map(([name,x,y,county,district,src,id,pop,metro])=>{
  const n=src===3?name:morePrecise[s]?.[id]||name;
  return {n,p:[x,y],county,district,src,id,pop:pop||0,k:key(n),area:areas[county],s,metro,market:metro?key(metro):null};
 });
 index.set(s,arr);
 return arr;
}
function ranked(s){
 if(!bySize.has(s))bySize.set(s,places(s).filter(c=>c.src!==2&&c.pop).sort((a,b)=>b.pop-a.pop));
 return bySize.get(s);
}
function coreCities(state,priority){
 const s=state.id;
 if(core.has(s))return core.get(s);
 const all=places(s),match=new Map(),list=[];
 for(const c of all){
  if(c.src>=2)continue;
  const k=c.k==='newyorkcity'?'newyork':c.k;
  if(!match.has(k)||match.get(k).pop<c.pop)match.set(k,c);
 }
 for(const pt of state.cities){
  const n=norm(pt.n),k=key(n),c=match.get(k);
  list.push({...pt,n,k,...(c&&Math.hypot(...c.p.map((v,i)=>v-pt.p[i]))<24?{p:c.p}:null)});
 }
 const seen=new Set(list.map(c=>c.k));
 for(const n in priority){
  const k=key(n),c=match.get(k);
  if(c&&!seen.has(k)){list.push({...c,n});seen.add(k)}
 }
 core.set(s,list);
 return list;
}
// Search the same polygon rings that draw the campaign map. Towns at a
// seam can straddle several districts. A marker designates a single point.
// A cache is tied to the geometry, so a new plan cannot use an old answer.
const pointCache=new WeakMap(),polygonCache=new WeakMap();
function within(shape,x,y){
 const [bx,by,w,h]=shape.b;
 if(x<bx||x>bx+w||y<by||y>by+h)return false;
 let paths=polygonCache.get(shape);
 if(!paths){
  paths=require('./alignment').rings(shape.d);
  polygonCache.set(shape,paths);
 }
 let on=false;
 for(const p of paths)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
  if((p[i+1]>y)!==(p[j+1]>y)&&x<(p[j]-p[i])*(y-p[i+1])/(p[j+1]-p[i+1])+p[i])on=!on;
 }
 return on;
}
// Match the geography in the active election. Older game maps keep
// Connecticut's eight historic counties and Valdez-Cordova in Alaska.
function legacyCounty(c){
 if(c.s==='CT')return require('../data/cityLegacyCT.json')[c.src+'-'+c.id];
 if(c.s==='AK'&&(c.county===63||c.county===66))return 261;
 return null;
}
function areaFor(v,c){
 if(!v.frame.settings.midterms){
  const code=legacyCounty(c);
  if(code&&c.s==='CT'){
   const area=require('../data/CT.json').find(g=>+g.f.slice(-3)===code);
   if(area)return area.n+' County';
  }
  if(code===261&&c.s==='AK')return 'Valdez-Cordova Census Area';
 }
 return c.area;
}
function areaKind(c){
 return / city$/i.test(c.area)?'city':c.s==='LA'?'parish':c.s==='AK'?'area':'county';
}
function planNumber(v,city){
 const s=city.s,maps=v.frame.districts;
 if(!v.newLook||v.frame.settings.reference||!maps?.read)return null;
 if(maps.seatCount?.(s)===1)return {number:1,whole:true,atLarge:true};
 const view=maps.read(s);
 // No guess for maps with only local unprojected coordinates.
 if(!view)return null;
 const region=city.area&&countyKey(s,areaFor(v,city));
 if(!view.national||s==='HI'&&!view.fittedIslands||s==='AK'){
  const n=region&&maps.countySeat?.(s,region);
  return n?{number:n,whole:true}:null;
 }
 let byPoint=pointCache.get(view);
 if(!byPoint){byPoint=new WeakMap();pointCache.set(view,byPoint)}
 if(byPoint.has(city))return byPoint.get(city);
 for(let i=view.national.length-1;i>=0;i--){
  const seat=view.national[i];
  if(seat?.b&&within(seat,...city.p)){
   // A coastline or county line can move when simplified onto the TV
   // map. If this puts a point in a seat with no part of its county, use
   // the saved area assignment, or offer a choice without placing a pin.
   const available=region&&maps.countySeats?.(s,region);
   if(available?.length&&!available.includes(seat.number))break;
   const result={number:seat.number,whole:false};byPoint.set(city,result);
   return result;
  }
 }
 // The campaign SVG and Census coastline differ slightly. Only a whole
 // county explicitly assigned to one seat is safe beyond the outline.
 const n=region&&maps.countySeat?.(s,region);
 const fallback=n?{number:n,whole:true}:null;
 byPoint.set(city,fallback);
 return fallback;
}
function eligible(v){
 if(v.road||['stateSenate','stateHouse','mayor','cityCouncil','schoolBoard'].includes(v.type))return false;
 if(v.type==='usHouse'&&!v.frame.settings.midterms){
  const maps=v.frame.districts;
  return !!(v.newLook&&!v.frame.settings.reference&&maps?.read&&
   (maps.busy?.()||maps.count?.()||v.races.some(r=>maps.seatCount?.(r.state)===1)));
 }
 return v.races.some(r=>r.hasCounties&&(!r.district||r.type==='usHouse'));
}
function contest(v,city){
 const rows=v.groups.get(city.s);
 if(!rows)return null;
 if(v.type==='usHouse'){
  if(v.frame.settings.midterms)return rows.find(r=>Number(r.district)===city.district&&r.hasCounties);
  const n=planNumber(v,city)?.number;
  if(n==null)return null;
  return rows.find(r=>Number(r.district)===n);
 }
 const valid=r=>!r.district&&r.hasCounties;
 if(v.state===city.s&&v.race&&valid(v.race))return v.race;
 return rows.find(r=>valid(r)&&!r.extra)||rows.find(valid);
}
// This index is immutable. Cache a few recent place matches, but resolve
// seats anew on every report. A saved search never holds a race or a vote.
const recent=new Map(),markets=new Map();
function neighborhoods(s){
 if(!markets.has(s))markets.set(s,places(s).filter(c=>c.metro));
 return markets.get(s);
}
function geographic(s,raw,q){
 const id=s+'|'+raw;
 if(recent.has(id))return recent.get(id);
 const terms=[],st=s.toLowerCase(),name=names[s].toLowerCase();
 let all=false;
 for(const state of [st,name]){
  const end=clean(state);
  if(q===end){all=true;break}
  if(q.length<end.length+2)continue;
  // Require word boundaries for partial matches. "Orlando" should never
  // prefer a town called "Lando" in Oregon. Allow compact full addresses.
  if(q.endsWith(end))terms.push([q.slice(0,-end.length),raw.endsWith(' '+state)]);
  if(q.startsWith(end))terms.push([q.slice(end.length),raw.startsWith(state+' ')]);
 }
 const out=[];
 for(const c of places(s)){
  const k=c.k,m=c.market;
  let score=q===k||q==='newyork'&&k==='newyorkcity'?0:k.startsWith(q)?2:all?3:q.length>2&&k.includes(q)?4:9;
  if(m&&q.length>k.length&&(q===k+m||q===m+k||m==='newyorkcity'&&(q===k+'nyc'||q==='nyc'+k)))score=0;
  if(terms.length)for(const [n,qualified] of terms){
   if(n===k||n==='newyork'&&k==='newyorkcity'||m&&(n===k+m||n===m+k)){score=qualified?-1:Math.min(score,.5);break}
   if(!qualified)continue;
   if(k.startsWith(n))score=Math.min(score,1);
   else if(n.length>2&&k.includes(n))score=Math.min(score,4);
  }
  if(score<9)out.push({city:c,score});
 }
 recent.set(id,out);
 if(recent.size>256)recent.delete(recent.keys().next().value);
 return out;
}
function search(v,input,local=false,cap=12,includeChoices=false){
 const raw=input.toLowerCase().replace(/[^0-9a-z\u00C0-\u024f]+/gi,' ').trim();
 const q=key(input.trim().replace(/^nyc$/i,'New York City'));
 const matches=[];
 for(const s of v.groups.keys()){
  if(local&&s!==v.state||!names[s])continue;
  const rows=q?geographic(s,raw,q):ranked(s).slice(0,cap).map(city=>({city,score:3}));
  for(const item of rows)matches.push(item);
 }
 matches.sort((a,b)=>a.score-b.score||Number(b.city.s===v.state)-Number(a.city.s===v.state)||
  b.city.pop-a.city.pop||Number(!!a.city.metro)-Number(!!b.city.metro)||a.city.n.localeCompare(b.city.n)||a.city.s.localeCompare(b.city.s));
 const list=[];
 for(const {city,score} of matches){
  const seat=contest(v,city);
  if(seat)list.push({city,seat,score});
  else if(includeChoices&&score<1&&v.newLook&&v.type==='usHouse'&&!v.frame.settings.reference&&city.area){
   // A split unit is only evidence that several seats share this area.
   // Present those races explicitly and never pin the point to any of them.
   const atlas=v.frame.districts;
   if(atlas?.read?.(city.s)&&!planNumber(v,city)){
    const seats=atlas.countySeats?.(city.s,countyKey(city.s,areaFor(v,city)))||[];
    const choices=(v.groups.get(city.s)||[]).filter(r=>seats.includes(+r.district)).map(r=>r.id);
    if(choices.length>1)list.push({city,choices,score});
   }
  }
  if(list.length>=cap)break;
 }
 return list;
}
module.exports={places,ranked,neighborhoods,coreCities,eligible,contest,search,norm,key,planNumber,areaKind,areaFor,legacyCounty};
