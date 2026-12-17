'use strict';
/*
 * Earlier presidential votes, on the campaign's current House boundaries.
 * County returns and a saved district allocation can both be known without
 * a county-by-seat table. Start with the desk's own estimate. Correct small
 * differences from the older electorate by moving votes between pieces of
 * the SAME county only. A county wholly in one seat never changes.
 */
const {sum}=require('./results');
const valid=x=>Number.isSafeInteger(x)&&x>=0;
const triplet=([d,r,t])=>[d,r,t-d-r];
function balance(groups,seats,want,c){
 // A path consists of seats sharing a county and the local vote available
 // for transfer. Every hop preserves the county total, intermediate seats
 // have zero net movement, and each pass resolves a surplus or a deficit
 // or exhausts an edge. Skip infeasible historical records.
 const extra=seats.map((row,d)=>sum(row,u=>u.votes[c])-want[d][c]);
 if(sum(extra)!==0)return false;
 for(let start=0;start<seats.length;start++)while(extra[start]>0){
  const visited=new Set([start]),queue=[start],back=[];
  let end=-1;
  for(let i=0;i<queue.length&&end<0;i++){
   const d=queue[i],options=[];
   for(const from of seats[d]){
    if(!from.votes[c])continue;
    for(const to of groups[from.unit]){
     if(visited.has(to.seat))continue;
     // Favor sizeable portions when more than one connection is possible.
     options.push({from,to,cost:1/(.5+from.votes[c])+1/(.5+to.votes[c])});
    }
   }
   options.sort((a,b)=>a.cost-b.cost);
   for(const edge of options){
    const n=edge.to.seat;
    if(visited.has(n))continue;
    visited.add(n);back[n]=edge;
    if(extra[n]<0){end=n;break}
    queue.push(n);
   }
  }
  if(end<0)return false;
  let move=Math.min(extra[start],-extra[end]);
  for(let d=end;d!==start;d=back[d].from.seat)move=Math.min(move,back[d].from.votes[c]);
  for(let d=end;d!==start;d=back[d].from.seat){
   const {from,to}=back[d];from.votes[c]-=move;to.votes[c]+=move;
  }
  extra[start]-=move;extra[end]+=move;
 }
 return extra.every(x=>x===0);
}
function priorAreas(tally,mix,order,q,rows){
 if(!mix?.length||!order||!rows?.length||order.length!==mix.length||typeof tally?.splitCounty!=='function')return;
 const targets=rows.map(triplet);
 if(!targets.every(a=>a.every(valid)))return;
 const groups=[],seats=rows.map(()=>[]);
 for(const [i,unit] of order.entries()){
  const pieces=mix[unit],source=triplet([q.d[i],q.r[i],q.t[i]]);
  if(!pieces?.length||groups[unit]||!source.every(valid))return;
  const result=pieces.length===1?[source]:tally.splitCounty(pieces,source,['D','R','I']);
  if(!result||result.length!==pieces.length||!result.every(a=>a.length===3&&a.every(valid)))return;
  groups[unit]=[];
  for(const [j,part]of pieces.entries()){
   const seat=part.district;
   if(!seats[seat])return;
   const piece={seat,unit,votes:result[j].slice()};
   groups[unit].push(piece);seats[seat].push(piece);
  }
 }
 for(let c=0;c<3;c++)if(!balance(groups,seats,targets,c))return;
 for(const [i,unit]of order.entries()){
  const local=triplet([q.d[i],q.r[i],q.t[i]]);
  if(local.some((n,c)=>sum(groups[unit],p=>p.votes[c])!==n))return;
 }
 if(seats.some((a,d)=>targets[d].some((n,c)=>sum(a,p=>p.votes[c])!==n)))return;
 return groups;
}
module.exports={priorAreas};
