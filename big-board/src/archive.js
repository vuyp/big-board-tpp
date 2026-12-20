'use strict';
// Historical columns use the campaign's records. Never show the current election's
// archived (already final) totals until a user explicitly opens a completed archive.
const {ids,names,countyKey,office,clean}=require('./names');
const {sum,int,candidate,summarise,makeFrame,normaliseRace,rank}=require('./results');
const stateFrom=name=>ids.find(s=>names[s]===name||s===name)||(clean(name)==='washingtondc'?'DC':undefined);
const array=x=>Array.isArray(x)?x:[];
function saved(cs,year,type,state,extra=0,district=null){
 if(!cs.length)return null;
 const cands=cs.map((c,i)=>candidate(c,i,c.votes??c.totVotes));
 const tints={};
 for(const c of cands){
  c.ev=int(cs[c.i].delegates??cs[c.i].electoralVotes);
  c.tint=tints[c.party]||0;tints[c.party]=c.tint+1;
 }
 const sorted=rank(cands);
 const win=sorted[0].v>(sorted[1]?.v||0)?sorted[0].i:-1;
 return summarise({id:'archive:'+type+':'+state+':'+year+':'+district,year:+year,type,state,district,cs:cands,stage:'general',label:office(type),
    counted:1,done:true,status:'final',start:0,weight:type==='president'?sum(cands,c=>c.ev):1},win,extra);
}
// Presidential hopefuls are kept as compact campaign records. Expand only
// their stored appearance fields into a disposable portrait record.
function primaryPortrait(p){
 if(!Array.isArray(p)||p.length<50)return null;
 if(p.length>=179)return p;
 const face=p.slice(0,8);
 for(let i=8;i<=36;i++)face[i+71]=p[i];
 face[125]=p[37];face[126]=p[38];face[127]=p[39];
 face[157]=p[40];face[158]=p[41];
 for(let i=43;i<=46;i++)face[127+i]=p[i];
 face[178]=Array.isArray(p[50])?p[50].slice():p[50]&&typeof p[50]==='object'?{...p[50]}:p[50];
 return face;
}
function archive(get){
 const indexed=new Map();
 const ledger=()=>get('nationStats')?._executiveGlobalModData?.['decision-desk']?.ledger;
 const entries=(t,s)=>{
  const key=t+'|'+s,source=ledger()?.seats;
  const exact=array(source?.[key]);
  if(t!=='usSenate')return exact;
  const index='desk|'+key;
  if(!indexed.has(index)){
   const rows=[...exact];
   for(const cl of [1,2,3])for(const entry of array(source?.[key+'|'+cl]))rows.push({...entry,senateClass:cl});
   indexed.set(index,rows);
  }
  return indexed.get(index);
 };
 const browse=type=>array(get(type+'Archive')).filter(e=>e?.category==='general'&&!/^pre[- ]/i.test(e.title||''));
 const years=()=>[...new Set(browse('president').filter(r=>r.exitPoll?.states?.some(st=>st.candidates?.length)).map(r=>+r.year))].sort((a,b)=>b-a);
 function allocation(q,record,namesIn){
  if(!record||!namesIn.length)return null;
  if(record.senateClass&&q.senateClass&&record.senateClass!==q.senateClass)return null;
  if(![q.d,q.r,q.t].every(x=>Array.isArray(x)&&x.length===namesIn.length&&x.every(z=>Number.isInteger(z)&&z>=0)))return null;
  if(q.t.some((x,i)=>x<q.d[i]+q.r[i])||sum(q.t)!==record.total)return null;
  const fields=new Map();
  for(const [name,values]of [[q.dn,q.d],[q.rn,q.r]]){
   const n=sum(values);
   if(!n)continue;
   // A ledger slot may follow caucus rather than party. Candidate identity
   // and total must agree. Keep the actual ballot party for the colour.
   const choices=record.cs.filter(c=>!fields.has(c.i)&&c.v===n&&clean(c.name)===clean(name));
   if(choices.length!==1)return null;
   fields.set(choices[0].i,values);
  }
  const missing=record.cs.filter(c=>!fields.has(c.i)&&c.v>0);
  if(!record.other&&missing.length===1){
   const residual=q.t.map((n,i)=>n-q.d[i]-q.r[i]);
   if(sum(residual)!==missing[0].v)return null;
   fields.set(missing[0].i,residual);
  }
  return fields.size?fields:null;
 }
 function historicalCounty(type,s,yr,co,ballot=null){
  const key=type+'_'+s+'_'+yr+(ballot?'_'+ballot.id+'_'+ballot.total:'');
  if(!indexed.has(key)){
   const map=new Map(),namesIn=array(ledger()?.names?.[s]);
   const record=ballot||list(type,s).find(r=>r.year===+yr);
   // One year can contain a November vote, a later runoff or another
   // Senate seat. Only a complete match to the archived result is safe.
   let fields;
   const data=entries(type,s).find(x=>+x.y===+yr&&(fields=allocation(x,record,namesIn)));
   if(data)namesIn.forEach((nm,i)=>{
    const cs=record.cs.filter(c=>fields.has(c.i)).map(c=>({...c,v:fields.get(c.i)[i],ev:0}));
    const t=data.t[i];
    if(!t)return;
    const other=t-sum(cs,c=>c.v);
    const row=summarise({id:countyKey(s,nm),name:nm,year:+yr,type,state:s,district:null,cs,stage:'general',
     label:office(type),counted:1,done:true,status:'final',start:0,weight:1},-1,other);
    if(row.other&&row.other>=(row.sorted[0]?.v||0)){row.lead=null;row.partialChoices=true}
    if(row.other&&row.other>=(row.sorted[1]?.v||0))row.partialMargin=true;
    row.win=row.lead;map.set(row.id,row);
   });
   if(record&&sum([...map.values()],x=>x.total)!==record.total)map.clear();
   indexed.set(key,map);
  }
  return co?indexed.get(key).get(co)||null:indexed.get(key);
 }
 function list(type,s,district=null){
  const key=type+'_'+s+'_list_'+district;
  if(indexed.has(key))return indexed.get(key);
  const rows=new Map();
  for(const entry of browse(type)){
   const y=+entry.year;
   if(rows.has(y))continue;
   let candidates;
   if(type==='president'){
    const st=entry.exitPoll?.states?.find(x=>stateFrom(x.name)===s);
    candidates=st?.candidates;
   }else if(type==='governor'){
    if(stateFrom(entry.state)===s)candidates=entry.cands;
   }else if(type==='usHouse'||type==='usSenate'||type==='stateSenate'||type==='stateHouse'){
    const title=type==='usHouse'?names[s]+' - District '+district:type==='usSenate'?names[s]:String(district);
    candidates=array(entry.elections).find(e=>String(e.district)===title)?.cands;
   }
   if(!candidates?.length)continue;
   let row=saved(candidates,y,type,s,0,district);
   if(row?.total){if(type==='usSenate')row.senateClass=+entry.senateClass||null;rows.set(y,row)}
  }
  if(type==='governor')for(const q of browse('allGov')){
   const y=+q.year;
   if(rows.has(y))continue;
   const cs=array(q.elections).find(e=>stateFrom(e.district)===s)?.cands;
   if(cs?.length){
    const row=saved(cs,y,type,s);
    if(row?.total)rows.set(y,row);
   }
  }
  for(const e of entries(type,s)){
   if(rows.has(+e.y)||!Array.isArray(e.t))continue;
   const d=sum(e.d),r=sum(e.r);
   const row=saved([...(e.dn?[{name:e.dn,votes:d,party:'D'}]:[]),...(e.rn?[{name:e.rn,votes:r,party:'R'}]:[])],e.y,type,s,Math.max(0,sum(e.t)-r-d),district);
   if(row?.total){if(e.senateClass)row.senateClass=e.senateClass;rows.set(+e.y,row)}
  }
  const out=[...rows.values()].sort((a,b)=>b.year-a.year);
  indexed.set(key,out);
  return out;
 }
 function priorPrimary(race,before){
  const {type,state,district,party}=race;
  const key=[type,state,district,party,'prim'].join('|');
  if(!indexed.has(key)){
   const entries=array(get(type+'Archive')).filter(e=>e?.category===(type==='president'?'primaryPres':'primary'));
   const records=new Map(),group=party==='D'?'dem':party==='R'?'rep':'allCands';
   for(const event of entries){
    const year=Number(event.year);
    if(!year||records.has(year))continue;
    let area;
    if(type==='president')area=stateFrom(event.state)===state?event:null;
    else if(type==='governor')area=stateFrom(event.state||get('stateStats')?.id)===state?event:null;
    else if(['usHouse','usSenate','stateHouse','stateSenate'].includes(type)){
     const title=type==='usHouse'?names[state]+' - District '+district:type==='usSenate'?names[state]:String(district);
     area=array(event.elections).find(x=>String(x.district)===title);
    }
    const cs=array(area?.[group]);
    if(!cs.length)continue;
    const row=saved(cs.map(c=>({...c,party:c.party||party})),year,type,state,0,district);
    if(row?.total){row.party=party;row.stage='primary';records.set(year,row)}
   }
   indexed.set(key,[...records.values()].sort((a,b)=>b.year-a.year));
  }
  return indexed.get(key).filter(r=>r.year<before);
 }
 // Use the election for this particular Senate class. In most states
 // the last statewide Senate race was for the other seat.
 function classFor(year){
  const key='senate-class|'+year;
  if(!indexed.has(key))indexed.set(key,+browse('usSenate').find(e=>+e.year===+year)?.senateClass||null);
  return indexed.get(key);
 }
 function seatContext(race,year){
  if(race.party||!['usHouse','usSenate','governor','president'].includes(race.type))return;
  const {type,state,district}=race;
  const key=['previous',year,type,state,district,race.extra].join('|');
  if(!indexed.has(key)){
   const cycle=classFor(year);
   const past=!race.extra?list(type,state,district).find(x=>x.year<year&&x.win&&
    (type!=='usSenate'||(cycle&&x.senateClass?cycle===x.senateClass:(year-x.year)%6===0))):null;
   const fallback=!past&&!race.extra&&district==null&&type!=='president'?list('president',state).find(x=>x.year<year):null;
   const p=past||fallback;
   const margin=p?.total&&p.cs.length>1?p.margin:null;
   indexed.set(key,{last:past?.win?.party||null,margin:margin??(p?1:null)});
  }
  const {last,margin}=indexed.get(key);
  const incumbent=type==='president'?null:race.cs.find(c=>c.inc)?.party;
  race.priorParty=incumbent||last;
  race.pastMargin=margin;
  race.battleground=margin!=null&&margin<=(type==='usHouse'?.095:.075);
  if(race.win&&type!=='president')race.gain=!!(race.priorParty&&race.win.party!==race.priorParty);
 }
 const comparisons=(race,county,before)=>{
  if(!race)return [];
  const y=Number(before);
  if(race.party)return county?[]:priorPrimary(race,y);
  const pick=(type,district)=>list(type,race.state,district).filter(e=>e.year<y).map(e=>county?historicalCounty(type,race.state,e.year,county):e).filter(Boolean);
  const out=pick(race.type,race.district);
  // A whole state's presidential vote would be a misleading district comparison.
  if(race.district==null&&['usSenate','governor','president'].includes(race.type)){
   for(const type of ['president','usSenate','governor'])if(race.type!==type)out.push(...pick(type,null));
  }else if(race.type!=='president'&&race.hasCounties&&race.district==null)out.push(...pick('president',null));
  return out;
 };
 // The primary archive is separate from election night. Only a complete
 // set of contests is eligible for a nomination replay. Older games keep
 // the original candidate portraits in the preceding year's roster.
 function nomination(year){
  const key='nomination_'+year;
  if(indexed.has(key))return indexed.get(key);
  const raw=array(get('presidentArchive'));
  const rows=new Map();
  for(const r of raw){
   if(+r.year!==+year||r.category!=='primaryPres')continue;
   const state=stateFrom(r.state);
   if(state&&!rows.has(state))rows.set(state,r);
  }
  if(rows.size!==ids.length){indexed.set(key,null);return null}
  const roster=raw.find(e=>e.category==='primaryPresOne'&&+e.year===+year-1);
  const out={};
  for(const p of ['D','R']){
   const side=p==='D'?'dem':'rep';
   const portraits=new Map(array(roster?.[side]).filter(Array.isArray).map(c=>[clean(c[4]+' '+c[5]),primaryPortrait(c)]));
   const states=[];
   for(const [state,r] of [...rows.entries()].reverse()){
    const cs=array(r[side]).filter(c=>c?.name&&Number.isFinite(+c.delegates)).map((c,i)=>{
     const name=clean(c.name);
     const id=c.id==null?name:String(c.id)+'|'+name;
     return {...candidate({...c,id:null,candidateId:null,party:p},i,c.votes),key:id,
       delegates:int(c.delegates),role:'primary',person:portraits.get(name)};
    });
    if(cs.length)states.push({state,cs,votes:sum(cs,c=>c.v),delegates:sum(cs,c=>c.delegates)});
   }
   if(states.length===ids.length&&states.some(s=>s.delegates>0))out[p]=states;
  }
  const record=Object.keys(out).length?out:null;
  indexed.set(key,record);
  return record;
 }
 function frame(year){
  const races=[];
  for(const state of ids){
   const row=list('president',state).find(r=>r.year===+year);
   if(!row)continue;
   const history=historicalCounty('president',state,year);
   const canShow=history.size>0;
   races.push({...row,hasCounties:canShow,expected:row.total});
  }
  if(!races.length)return null;
  // Some game versions leave DC delegates at zero in the exit poll while
  // including them in the published national result. Resolve just that omission
  // from the recorded national totals, preserving Maine and Nebraska splits.
  const missing=races.filter(r=>!r.weight);
  const record=browse('president').find(x=>+x.year===+year);
  if(missing.length===1 && missing[0].state==='DC'){
   const dc=missing[0];
   const left=dc.cs.map(c=>{
    const national=array(record?.exitPoll?.cands).find(q=>q.name===c.name);
    const total=national?.electCollege??(c.party==='D'?record?.dem?.electVotes:c.party==='R'?record?.rep?.electVotes:null);
    return int(total)-sum(races,r=>r.cs.find(x=>x.name===c.name)?.ev||0);
   });
   if(left.every(k=>k>=0)&&sum(left)===3){
    dc.cs.forEach((c,i)=>c.ev=left[i]);
    dc.weight=3;
   }
  }
  return makeFrame({year,week:45,t:1,max:1,base:0,mode:'archive',races,locals:r=>[...historicalCounty('president',r.state,year).values()],history:comparisons,settings:{years:years(),nomination:nomination(year),exitPoll:state=>exitPoll(year,state)}});
 }
 // Exit-poll groups describe completed ballots. Keep them behind the final
 // count even when the engine has already assembled the record internally.
 function exitPoll(year,state){
  const entry=browse('president').find(q=>+q.year===+year)?.exitPoll;
  const states=array(entry?.states).filter(x=>!state||stateFrom(x.name)===state);
  if(!states.length||!states.some(x=>array(x.candidates).length))return null;
  const pool=new Map();
  for(const row of states){
   for(const cand of array(row.candidates)){
    if(!cand?.name)continue;
    const value=pool.get(cand.name)||{name:cand.name,party:cand.party,dem:0,rep:0,ind:0};
    for(const side of ['dem','rep','ind'])value[side]+=Number(cand[side+'Votes'])||0;
    pool.set(cand.name,value);
   }
  }
  const cs=[...pool.values()];
  for(const c of cs)c.v=c.dem+c.rep+c.ind;
  const total=sum(cs,c=>c.v);
  if(!total)return null;
  const groups=['dem','rep','ind'].map((side,i)=>{
   const voted=sum(cs,c=>c[side]),eligible=sum(states,x=>x[side+'TotVoters']);
   return {side,name:['Democrats','Republicans','Independents'][i],voted,eligible,
    shares:cs.map(c=>({name:c.name,party:c.party,votes:c[side],fraction:voted?c[side]/voted:0})).sort((a,b)=>b.votes-a.votes)};
  });
  return {groups,cs,total,state,year};
 }
 function charFor(c,year) {
  const record=browse('president').find(a=>+a.year===+year);
  return record?.exitPoll?.cands?.find(x=>x.name===c.name)?.candidate||null;
 }
 return {browse,saved,list,years,comparisons,seatContext,frame,charFor,nomination,exitPoll,historicalCounty,clear:()=>indexed.clear()};
}
module.exports={archive};
