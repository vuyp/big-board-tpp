'use strict';
/*
 * Everything in the view is a snapshot of returns available NOW. The board never
 * advances a schedule, writes a call, or uses a candidate's final vote as a forecast.
 * A projected winner is distinct from the candidate leading the count.
 */
const {names,ids,countyKey,clean,lastName,office}=require('./names');
const portraits=require('./office-portraits');
const party = p => /^D/i.test(p)?'D':/^R/i.test(p)?'R':'I';
const n = x=>Number.isFinite(+x)?+x:0;
const int = x => Math.max(0,Math.round(n(x)));
const sum = (a,f=x=>x)=>a.reduce((s,x)=>s+n(f(x)),0);
const limit = x=>Math.min(1,Math.max(0,n(x)));
const major = ['president','usSenate','governor','usHouse','stateSenate','stateHouse','mayor','cityCouncil','schoolBoard'];
const tables = {president:'P',usSenate:'USS',governor:'G',usHouse:'USH',stateSenate:'StS',stateHouse:'StH',mayor:'M',cityCouncil:'CC',schoolBoard:'SB'};
const countyOffice = t=>['president','usSenate','governor'].includes(t);
const stageName = r=>r.party?(r.party==='D'?'Democratic ':r.party==='R'?'Republican ':'')+'Primary':/runoff/i.test(r.stage)?'Runoff':r.extra?'Special Election':'';
const raceTitle = r=>[r.state,r.district!=null?'–'+r.district:'',r.party?' ('+r.party+')':''].join('');
const resolved = r=>!!(r?.win||r?.advancing?.length||r?.status==='runoff');
const code = c=>c.simId?'sim|'+c.simId:c.party+'|'+(clean(c.name)||c.i);
function candidate(c,i,v){
 const name=String(c.name||[c.firstName,c.lastName].filter(Boolean).join(' ')||'Independent').trim();
 return {i,id:c.id??c.candidateId??null,name,last:lastName(name),party:party(c.party),caucus:party(c.caucus||c.party),inc:!!c.incumbent,v:int(v),ev:0};
}
function rank(cands,by='v'){
 return cands.slice().sort((a,b)=>b[by]-a[by]||b.v-a.v||a.i-b.i);
}
function summarise(r,win=-1,other=0) {
 const top=rank(r.cs);
 r.total=sum(top,c=>c.v)+int(other);r.other=int(other);
 r.win=r.cs.find(c=>c.i===win)||null;
 r.sorted=top;
 r.lead=r.total>0 && top[0]?.v>(top[1]?.v||0)?top[0]:null;
 r.gap=r.lead && top.length>=2?top[0].v-top[1].v:0;
 r.margin=r.total>0?r.gap/r.total:0;
 r.counted=limit(r.counted);
 if(r.win)r.status='called';
 return r;
}
function evParts(cs,raw,win,weight,canSplit){
 if(!win||weight<=0)return;
 let assigned=0;
 if(canSplit){
  raw.forEach((c,i)=>{if(cs[i]){cs[i].ev=int(c.electoralVotes);assigned+=cs[i].ev}});
 }
 if(assigned!==weight){
  for(const c of cs)c.ev=0;
  win.ev=weight;
 }
}
function normaliseRace(src,board,flag,scope={}){
 const raw=src.cands||[],cs=raw.map((c,i)=>candidate(!c.party&&src.party?{...c,party:src.party}:c,i,board.reported?.[i]));
 if(src.party==='N')for(let i=0;i<cs.length;i++)cs[i].tint=cs.slice(0,i).filter(c=>c.party===cs[i].party).length;
 let winner=flag?.cand??-1;
 let status=flag?.status||'open';
 if(status==='wrong')status='called'; // On air until the desk publicly withdraws it.
 if(status!=='called')winner=-1;
 let advancing=[];
 if(src.advance||src.analysis?.kind==='advance'){
  // Treat a public projection of the qualifiers as a resolved primary.
  // Withhold the names until the desk has actually called them.
  if(status==='called'){
   status=(src.advance?.runoff??src.analysis?.runoff)?'runoff':'advance';
   advancing=(src.advance?.slots||src.analysis?.advancing||[]).filter(i=>Number.isInteger(i)&&i>=0&&i<cs.length);
  }
  winner=-1;
 }
 const state=String(src.stateId||'').toUpperCase();
 if(state&&src.type&&!major.includes(src.type))cs.forEach((c,i)=>portraits.identify(c,src.type,state,raw[i].characterArray));
 const isPres=src.type==='president' && !src.party;
 const weight=isPres ? (sum(raw,c=>int(c.electoralVotes))||int(scope.ev)) : 1;
 const r=summarise({id:String(src.id),type:src.type,label:src.label||office(src.type),state,district:src.district??null,stage:src.stage||'general',party:src.party||null,
  extra:!!src.outside||!!src.special,cs,weight,status,advancing,start:n(src.start),done:!!board.done,counted:board.counted,
  expected:int(board.total),hasCounties:!!src.countySources,rankedRound:board.round||null,withdrawn:!!flag?.retracted && status!=='called'},winner);
 if(isPres)evParts(cs,raw,r.win,weight,flag?.split!==false);
 if(!src.party&&!isPres&&r.win)r.gain=r.cs.some(c=>c.inc&&c.party!==r.win.party);
 return r;
}
function locality(r,row){
 const cs=r.cs.map(c=>({...c,v:int(row.votes?.[c.i]),ev:0}));
 const co=summarise({cs,state:r.state,type:r.type,id:countyKey(r.state,row.name),name:row.name,done:!!row.done,counted:row.counted,expected:int(row.total),status:'county',outstanding:Number.isFinite(row.outVotes)?Math.max(0,row.outVotes):null,suspect:row.suspect,corrected:row.corrected,
  methods:Array.isArray(row.release)&&Array.isArray(row.shares)?{shares:row.shares.slice(),counted:row.release.slice()}:null,
  next:row.nextTime});
 return co;
}
function fromDesk(night,time,source,ev){
 const raw=night.board(source,time);
 let flag=night.callsEnabled!==false && night.standing?.(source,'nbc',time);
 if(flag){
  flag={...flag,split:flag.status==='called'};
 }else{
  const status=night.status(source,time);
  flag={status,cand:status==='called'?source.analysis?.winner:-1};
 }
 // Display a completed ranked round only once the tabulation itself is public.
 let board=raw,published=null;
 if(source.ranked&&night.roundsAt){
  const tab=night.roundsAt(source,time);
  const arr=Array.isArray(tab)?tab:tab?.shown>1?source.ranked.rounds.slice(0,tab.shown):null;
  const current=arr?.[arr.length-1];
  if(Array.isArray(current?.votes)&&arr.length>1){
   board={...raw,reported:current.votes,round:arr.length};
   // Use only the rounds already shown. A transfer table can expose the
   // next elimination if the engine's private 'out' field is retained.
   if(arr.every(step=>Array.isArray(step.votes)))published={
    rounds:arr.map(step=>step.votes.map(int)),
    nontransfer:arr.map(step=>int(step.inactive)),source:'Decision Desk'
   };
  }
 }
 const r=normaliseRace(source,board,flag,{ev});
 if(published)r.rcv=published;
 // Turnout is revised during the night. Keep the same progress percentage
 // as the count display, but use the desk's public estimate for votes left.
 if(!r.done&&typeof night.expectedAt==='function'){
  const turnout=night.expectedAt(source,time);
  if(turnout&&Number.isFinite(turnout.total)){
   r.expected=Math.max(r.total,int(turnout.total));
   if(Number.isFinite(turnout.low)&&Number.isFinite(turnout.high))r.range=[int(turnout.low),int(turnout.high)];
  }
 }
 if(r.done)r.expected=r.total;
 return r;
}
function byOffice(races){
 const list=new Map();
 for(const r of races){if(!list.has(r.type))list.set(r.type,[]);list.get(r.type).push(r)}
 return new Map([...list].sort((a,b)=>(major.indexOf(a[0])<0?99:major.indexOf(a[0]))-(major.indexOf(b[0])<0?99:major.indexOf(b[0]))));
}
function chamber(type,races,hold){
 const out=[{party:'D',seats:0},{party:'R',seats:0},{party:'I',seats:0}];
 const init=type==='usSenate'&&hold;
 for(const item of out)item.seats=int(init?.[item.party]);
 let uncalled=0;
 for(const r of races){
   if(!r.win){uncalled++;continue}
   const c=out.find(t=>t.party===r.win.party);if(c)c.seats++;
 }
 const result=out.filter(t=>t.party!=='I'||t.seats).sort((a,b)=>b.seats-a.seats);
 const total=sum(out,t=>t.seats)+uncalled;
 return {parties:result,total,uncalled,full:(type==='usHouse'&&total===435||type==='usSenate'&&total===100)&&races.every(q=>!q.party),majority:Math.floor(total/2)+1,hold:!!init};
}
function president(races){
 const candidates=new Map();let weight=0,remaining=0;
 for(const r of races){
  weight+=r.weight;if(!r.win)remaining+=r.weight;
  for(const c of r.cs){
   const k=code(c);let x=candidates.get(k);
   if(!x){x={...c,i:candidates.size,v:0,ev:0,states:0};if(c.simId){x.simExact=0;delete x.by}candidates.set(k,x)}
   if(c.simId)x.simExact+=c.simExact;
   x.v+=c.v;x.ev+=c.ev;x.states+=1;
  }
 }
 const cs=[...candidates.values()].sort((a,b)=>b.states-a.states||a.i-b.i);
 for(const c of cs)if(c.simId)c.v=int(c.simExact);
 const threshold=Math.floor(weight/2)+1;
 const won=cs.find(c=>c.ev>=threshold);
 const sim=cs[0]?.simId?int(sum(cs,c=>c.simExact)):null;
 const want=sim!=null&&races.every(r=>r.done)?sim:sum(races,r=>r.expected);
 const counted=want>0?limit(sum(races,r=>r.total)/want):0;
 const a=summarise({cs,threshold,weight,remaining,expected:want,counted,done:races.every(r=>r.done),status:'national'},won?.i,sum(races,r=>r.other));
 if(sim!=null){a.total=sim;a.margin=a.total?a.gap/a.total:0;if(a.done)a.counted=1}
 a.byEV=rank(cs,'ev');
 return a;
}
function displayPct(fraction,done) {
 if(done)return '100';
 if(!(fraction>0))return '0';
 if(fraction<.01)return '<1';
 return String(Math.min(99,Math.round(fraction*100)));
}
function share(v,total){return total?100*v/total:0}
function pointMargin(r){return r?.total?100*(sum(r.cs,c=>c.party==='D'?c.v:0)-sum(r.cs,c=>c.party==='R'?c.v:0))/r.total:null}
function overallState(list,side='call'){
 if(list.length===1){
  const r=list[0];return (side==='lead'?r.lead:r.win)?.party||null;
 }
 const counts={D:0,R:0,I:0};
 for(const r of list){const c=side==='lead'?r.lead:r.win;if(c)counts[c.party]++}
 const t=Object.entries(counts).sort((a,b)=>b[1]-a[1]);return t[0][1]>t[1][1]?t[0][0]:null;
}
function clock(time,offset=0){
 const m=Math.round(18*60+(time+offset)*.6)%(24*60);
 return (Math.floor(m/60)%12||12)+':'+String(m%60).padStart(2,'0')+(m>=720?' PM':' AM')+' ET';
}
function makeFrame({year,week,t,max,base,hold,mode,races,locals,history,districts,settings={}}){
 const groups=byOffice(races),cache=new Map();
 return {year,week,t,max,base,hold,mode,races,groups,types:[...groups.keys()],done:t>=max||races.every(r=>r.done),history,districts,settings,
  counties(r){
   if(!r?.hasCounties)return [];
   if(!cache.has(r.id))cache.set(r.id,locals(r));
   return cache.get(r.id);
  }
 };
}
module.exports={resolved,candidate,normaliseRace,summarise,locality,rank,makeFrame,fromDesk,countyOffice,tables,major,party,byOffice,code,chamber,president,displayPct,share,pointMargin,overallState,clock,sum,int,limit,n,stageName,raceTitle};
