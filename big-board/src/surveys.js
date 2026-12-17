'use strict';
// Snapshot the game's published independent polls. Never read simulator
// candidate totals, a prediction or a poll taken after this election.
const {party}=require('./results');
const eligible=r=>r&&!r.party&&!r.extra&&r.district==null&&r.cs?.length>1;
const normalize=t=>String(t??'').replace(/\s+/g,' ').trim().toLowerCase();
const signature=r=>r.cs.map(c=>c.id+':'+c.party+':'+normalize(c.name)).join('|');
function sample(q,field){
 if(!q||!Array.isArray(q.results)||q.results.length!==field.length||!normalize(q.sourceName))return null;
 if(q.results.some(r=>!r||r.id==null||r.id===''||r.votes==null||r.votes===''))return null;
 if(q.sample!=null&&(!Number.isSafeInteger(+q.sample)||+q.sample<=0))return null;
 const byId=new Map(q.results.map(r=>[String(r.id),r]));
 if(byId.size!==field.length)return null;
 const amounts=[];
 for(const c of field){
  const item=byId.get(String(c.id));
  if(!item||!item.party||party(item.party)!==c.party||!Number.isFinite(+item.votes)||+item.votes<0)return null;
  if(c.name&&item.first&&item.last&&normalize(item.first+' '+item.last)!==normalize(c.name))return null;
  amounts.push(+item.votes);
 }
 const votes=amounts.reduce((n,x)=>n+x,0),uncertain=Number(q.undecided??0);
 if(!(votes>0)||!Number.isFinite(votes)||!Number.isFinite(uncertain)||uncertain<0)return null;
 const n=votes+uncertain;
 if(!Number.isFinite(n))return null;
 return {week:+q.week,source:String(q.sourceName),size:Number.isInteger(+q.sample)&&+q.sample>0?+q.sample:null,
  shares:amounts.map(x=>x/n),decided:amounts.map(x=>x/votes),unsure:uncertain/n};
}
function average(rows,start,end){
 if(!rows.length)return null;
 const n=rows.length;
 const mean=key=>rows[0][key].map((_,i)=>rows.reduce((x,s)=>x+s[key][i],0)/n);
 return {start,end,count:n,unsure:rows.reduce((x,s)=>x+s.unsure,0)/n,shares:mean('shares'),decided:mean('decided'),
  latest:rows[0].week,pollsters:new Set(rows.map(r=>r.source)).size};
}
const minus=(a,b)=>Math.abs(a-b)<1e-10?0:a-b;
function tabulate(surveys,r,week){
 if(!surveys?.length||!eligible(r)||r.cs.some(c=>c.id==null||c.id==='')||new Set(r.cs.map(c=>String(c.id))).size!==r.cs.length)return null;
 const rows=surveys.filter(q=>q&&Number.isInteger(+q.week)&&q.week>=1&&q.week<week).map(q=>sample(q,r.cs)).filter(Boolean).sort((a,b)=>b.week-a.week||a.source.localeCompare(b.source));
 if(!rows.length)return null;
 const periods=[];
 for(let w=week-1;w>=1;w-=4){
  const start=Math.max(1,w-3);
  const block=rows.filter(x=>x.week>=start&&x.week<=w);
  if(block.length)periods.push(average(block,start,w));
 }
 const last=periods[0];
 if(!last)return null;
 const rank=r.cs.map((_,i)=>i).sort((a,b)=>minus(last.shares[b],last.shares[a])||a-b);
 const leaders=last.decided.slice().sort((a,b)=>b-a);
 const fresh=last.end===week-1;
 return {periods,rows,fresh,rank,edge:minus(leaders[0],leaders[1]),signature:signature(r)};
}
function surveys(get){
 let index,archive,scope,rows,lastFirst,count;
 function clear(){index=archive=scope=rows=lastFirst=count=null}
 function apply(frame){
  let data;
  try{data=get('indPollResults')}catch{return frame}
  const {year,week}=frame;
  if(!Array.isArray(frame.races)||!Array.isArray(data)||!data.length||!Number.isInteger(+week)||week<2||week>54||!year)return frame;
  const key=year+'-'+week;
  if(scope!==key||rows!==data||count!==data.length||lastFirst!==data[0]){
   scope=key;rows=data;count=rows.length;lastFirst=rows[0];index=new Map();archive=new Map();
   for(const poll of data){
    if(!poll||+poll.year!==+year||!Number.isInteger(+poll.week)||poll.week>=week||poll.week<1||poll.category!=='general')continue;
    const national=poll.category2==='national'&&poll.electType==='president'&&poll.stateID==='national';
    if(!national&&poll.category2!=='specificState')continue;
    const tag=poll.electType+'/'+poll.stateID;
    if(!index.has(tag))index.set(tag,[]);
    index.get(tag).push(poll);
   }
  }
  const find=(r,area)=>{
   const mark=r.type+'/'+area;
   if(!index.has(mark))return null;
   const id=mark+'|'+signature(r);
   if(!archive.has(id))archive.set(id,tabulate(index.get(mark),r,+week));
   return archive.get(id);
  };
  for(const r of frame.races){
   if(!eligible(r))continue;
   const batch=find(r,r.state);
   if(!batch)continue;
   r.survey=batch;
   // The watch list is editorial. It changes neither a live call nor
   // a comparison, which still uses the preceding result in this seat.
   if(batch.fresh){
    r.watchMargin=batch.edge;
    r.battleground=batch.edge<=.075;
   }
  }
  const field=frame.groups.get('president');
  if(field?.length&&field.every(eligible)){
   const same=field.every(r=>r.cs.length===field[0].cs.length&&r.cs.every(c=>field[0].cs.some(k=>c.id===k.id&&c.party===k.party)));
   if(same){
    const nat=find(field[0],'national');
    if(nat)frame.settings.nationalSurvey=nat;
   }
  }
  return frame;
 }
 return {apply,clear};
}
// Rebuild the national vote only from the races in the current frame.
// In particular, a rewind can never supply a later total to this board.
function nationalVote(f){
 const survey=f.settings.nationalSurvey,rows=f.groups.get('president');
 if(!survey||!rows?.length)return null;
 const cs=rows[0].cs.map(c=>({...c,v:rows.reduce((n,r)=>n+(r.cs.find(d=>d.id===c.id)?.v||0),0)}));
 return {type:'president',national:true,id:'national',cs,survey,done:rows.every(r=>r.done),total:rows.reduce((n,r)=>n+r.total,0)};
}
module.exports={surveys,tabulate,average,nationalVote};
