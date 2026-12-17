'use strict';
/*
 * Readings on the public 2026 Kornacki Cam, indexed by video position.
 * These are intentionally independent observations. NBC sometimes kept
 * a 95% ruler after revising an estimate, or listed two numbers which
 * do not sum to the expected vote. Never infer ballots from the meter.
 */
const {parseTime}=require('./timecode');
const items=[
 ['hamilton','1:08:12','Hamilton County','Indiana 5 • The first batch on the camera','hamilton',[49541,28390],52],
 ['holmes-open','7:54:42','Holmes County','Before the first county return','holmes',[0,0,0],null,5097,'5,500'],
 ['madison','7:55:15','Madison County','Where the votes are still out','madison',[22540,22256,685],95,47808,'2,400','5.8%'],
 ['warren','7:55:25','Warren County','West of Jackson along the Mississippi','warren',[7639,6061,371],90,15634,'1,600','3.9%'],
 ['hinds','7:55:45','Hinds County','Remaining vote near Jackson','hinds',[61793,14702,970],95,81542,'4,100','10.1%'],
 ['hinds-share','7:56:05','Hinds County','An unchanged total and a larger share','hinds',[61793,14702,970],95,81542,'4,100','12%'],
 ['holmes','7:56:16','Holmes County','The first count exceeds the estimate','holmes',[5458,833,82],95,5097,'< 500',''],
 ['gap28','7:56:51','Mississippi • Senate','A statewide lead of just 28 votes',null,[462779,462751,19934],97],
 ['revised','8:57:35','Hinds County','A revised estimate with the same count','hinds',[61793,14702,970],95,79046,'1,600']
];
const readings=items.map(([key,position,title,sub,place,votes,progress,expected,remaining,share],i)=>{
 // Move to the first public count when it follows the shot. The local
 // numbers and party order have to match before applying any annotation.
 const sec=Math.max(parseTime(position,true),key==='hamilton'?862:key==='holmes'?24998:0);
 const at=sec<=18000?Math.floor(sec/600):30+Math.floor((sec-18000)/1800);
 return {key,position,title,sub,place,votes,progress,expected,remaining,share,at,sec,
   seat:i?'SEN-MS':'IN-05',side:i?'senate':undefined,station:true};
});
// Only compare the two named candidates on a two-person ticket.
// The source can also contain write-ins and minor candidates. A ticket
// between two archived reports remains a separate screen reading.
// Its printed percentages never supply a denominator for any forecast.
const broadcasts=[
 ['pinellas','2:12:09','Pinellas County • Senate','Switch to governor for the same place','SEN-FL','pinellas',5150,67,145426,124191,'53.2','45.4','florida',{side:'velocity',cardOnly:true}],
 ['jolly','2:12:16','Pinellas County • Governor','Seven seconds later on the same map','GOV-FL','pinellas',5150,67,152110,117855,'55.6','43.1','florida',{side:'state',cardOnly:true}],
 ['carolina','2:45:51','South Carolina • Senate','A 3,132-vote gap with 8% in','SEN-SC',null,6399,8,84978,81846,'50.3','48.5',null,{side:'state',battleground:true}],
 ['dallas','3:03:49','Dallas County','The first big Texas return','SEN-TX','dallas',8009,75,457916,158692,'73.2','25.4','texas',{side:'state'}],
 ['florida-close','3:07:50','Florida • Senate','Too close to call with 90% in','SEN-FL',null,7711,90,3656513,3744786,'48.9','50.0','florida',{side:'pulse',close:true}],
 ['moody','3:08:05','Florida • Senate','A 277-vote change in the margin','SEN-FL',null,7711,90,3656962,3744958,'48.9','50.0','florida',{side:'pulse',close:true,cardOnly:true}],
 ['denton','3:08:15','Denton County','A change of leader since 2024','SEN-TX','denton',8009,71,157339,131505,'53.7','44.9','texas',{depth:1,side:'state'}],
 ['fort-bend','3:16:24','Fort Bend County','Texas Senate and the 2024 vote','SEN-TX','fortbend',8191,55,121803,65595,'64.2','34.6','texas',{depth:1,side:'state'}],
 ['delaware','4:03:52','Delaware County','Ohio Senate beside the presidential vote','SEN-OH','delaware',11031,42,29267,19784,'58.3','39.4',null,{depth:1,side:'pulse',gain:true}]
].map(([key,position,title,sub,seat,place,sec,progress,d,r,dp,rp,series,options])=>({
 key,position,title,sub,seat,place,sec,progress,at:Math.floor(sec/600),station:true,
 votes:[d,r],figures:{D:{v:d,pct:dp},R:{v:r,pct:rp}},series,...options
}));
// Counts on the companion display during this specific sequence. A studio
// reading is a separate aggregate. Never assign individual calls from it.
for(const item of readings)if(item.seat==='SEN-MS'){
 item.series='mississippi';
 if(item.key!=='revised')item.onAirSenate={D:53,R:41,I:0,uncalled:6,control:'D'};
}
const houseTime=parseTime('5:19:35',true);
const {studioHouse,placards}=require('./camera26');
readings.push(...broadcasts,...placards);
function reading(v,view){
 let mark=readings.find(q=>q.key===view);
 if(!mark||!v.newLook||v.frame.settings.asReported!==mark.sec)return null;
 if(['pinellas','jolly'].includes(mark.key)&&v.county==='pinellas'){
  mark=broadcasts.find(item=>item.place==='pinellas'&&item.seat===v.race?.ref);
 }
 if(!mark||v.race?.ref!==mark.seat||(v.county||null)!==mark.place||!v.shown)return null;
 if(mark.figures){
  const hits=['D','R'].map(p=>v.shown.cs.find(c=>c.party===p));
  if(!hits.every(Boolean))return null;
  const match=hits.every((c,i)=>c.v===mark.votes[i]);
  if(!match&&!mark.cardOnly)return null;
  return mark;
 }
 if(v.shown.cs.length!==mark.votes.length)return null;
 const votes=v.shown.cs.slice().sort((a,b)=>order(a)-order(b)).map(c=>c.v);
 function order(c){return c.party==='D'?0:c.party==='R'?1:2}
 if(votes.some((n,i)=>n!==mark.votes[i]))return null;
 return mark;
}
// Plot only counties with a value actually shown before this point. The
// position counter, not the time of a later report, controls the overlay.
function observedDots(mark){
 const dots=new Map();
 for(const q of readings){
  if(q.expected&&q.place){
   if(q.remaining.startsWith('<'))dots.delete(q.place);
   else dots.set(q.place,Number(q.remaining.replaceAll(',','')));
  }
  if(mark===q)break;
 }
 return dots;
}
function neighbor(mark,dir=1){
 if(!mark?.series)return null;
 const series=readings.filter(r=>r.series===mark.series),n=series.indexOf(mark);
 return n<0||series.length<2?null:series[(n+dir+series.length)%series.length];
}
module.exports={readings,reading,neighbor,observedDots,studioHouse,houseTime};
