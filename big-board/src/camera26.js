'use strict';
// Paper transcription of visible figures on the 2026 results displays.
// A cue describes one picture. These objects are never passed to makeFrame,
// projection, forecast, exports, vote math or the campaign adapter.
const {parseTime}=require('./timecode');
const timing=position=>{
 const sec=parseTime(position,true),at=sec<=18000?Math.floor(sec/600):30+Math.floor((sec-18000)/1800);
 return {position,sec,at};
};
const senate={D:53,R:43,I:0,uncalled:4,control:'D'};
const booths={
 ocean:[
  ['MN','11:30','Anoka','anoka','D',3.5,171105],
  ['MI','11:29','Kent','kent','R',.5,19588],
  ['MI',null,'Midland','midland','D',2.1,5094],
  ['MN',null,'Benton','benton','R',26.8,5219],
  ['MN',null,'Blue Earth','blueearth','D',14.6,11642],
  ['MN',null,'Renville','renville','R',39.6,6428],
  ['MI',null,'St. Clair','stclair','R',13.6,6256]
 ],
 ohio:[
  ['MI','1:44','Macomb','macomb','R',6.4,10052],
  ['MI','1:40','Huron','huron','R',33.9,6477],
  ['MI','1:40','Allegan','allegan','R',28.9,24476],
  ['ME','1:40','Scarborough','2300566145','D',26.4,13862],
  ['ME','1:38','Kittery','2303137270','D',41.5,5592],
  ['ME','1:37','Old Orchard Beach','2303155085','D',16.8,5422],
  ['MI','1:37','Wayne','wayne','D',56.7,17705],
  ['MI','1:36','Jackson','jackson','D',.4,25356]
 ]
};
// Small lower-third cards are independent of the contest under the cursor.
const strip={
 kansas:['SEN-KS',91,545811,475510,'51.9','45.2',true],
 texas:['SEN-TX',89,5049807,3983606,'54.9','43.3',true],
 maine:['SEN-ME',84,339711,290100,'53.9','46.0',true]
};
const card=(progress,d,r,dp,rp)=>({progress,votes:[d,r],figures:{D:{v:d,pct:dp},R:{v:r,pct:rp}}});
const placards=[
 ['cooper','3:52:06','North Carolina • Senate','A change of party and the winning margin','SEN-NC',null,69,1712610,981533,'62.4','35.8',
  {side:'pulse',call:'D',flip:true,battleground:true,cardOnly:true}],
 ['lexington','5:03:08','Kentucky • District 6','Count progression beside the House list','KY-06',null,91,138777,114030,'52.7','43.3',
  {side:'velocity',call:'D',flip:true,list:'demPlus',airNet:5,velocity:{fayette:19000,mercer:2500}}],
 ['ocean','6:31:06','Ocean County','A split county beside Senate vote batches','NJ-02','ocean',95,18740,26114,'41.4','57.6',
  {side:'batches',airNet:13,booths:booths.ocean,strip:'kansas'}],
 ['lucas','8:48:14','Ohio • District 9','A 1,017-vote lead in the Toledo district','OH-09',null,66,104443,103426,'50.2','49.8',
  {side:'interest',detail:true,battleground:true,watchPage:0,series:'ohio',strip:'texas',bug:'usHouse'}],
 ['ohio','8:48:37','Ohio • Special election','Brown and Husted in the statewide count','SEN-OH',null,93,2172985,2013121,'49.4','45.8',
  {side:'batches',call:'D',flip:true,battleground:true,series:'ohio',booths:booths.ohio,control:'usSenate'}],
 ['lean','8:51:22','Michigan • Senate','The yellow lean strap before a projection','SEN-MI',null,80,2049369,1830434,'51.8','46.2',
  {side:'senate',call:'lean',battleground:true,series:'michigan',cardOnly:true,onAirSenate:senate,pairStrip:'SEN-KS'}],
 ['motor','8:54:07','Detroit • Senate','The city vote at 87% in','SEN-MI','wayne',87,178843,10663,'92.2','5.5',
  {side:'senate',series:'michigan',cardOnly:true,onAirSenate:senate,city:'2616322000',winnerStrip:'SEN-NH',gain:true}],
 ['bangor','9:44:11','Bangor','Maine’s 2nd District by town','ME-02','2301902795',95,8620,4595,'65.2','34.8',
  {depth:1,side:'place',series:'maine',cardOnly:true,airNet:29,write:[4,'0.0'],placeGas:4.27,pairStrip:'SEN-IA'}],
 ['maine','9:44:25','Maine • District 2','From Bangor back to the whole district','ME-02',null,82,144606,143486,'50.2','49.8',
  {depth:1,side:'place',series:'maine',cardOnly:true,detail:true,battleground:true,openSeat:true,write:[153,'0.1'],pres:[174614,212335,394621]}],
 ['memphis','9:44:56','Tennessee • District 9','Taylor and Pearson in the Memphis area','TN-09',null,99,109371,111924,'48.5','49.6',
  {depth:1,side:'interest',series:'tennessee',airNet:29,redraw:true,watchPage:0,pres:[124471,195948,324677]}],
 ['tennessee','9:45:16','Tennessee • District 4','Broderick leads DesJarlais by 280 votes','TN-04',null,99,95585,95305,'48.9','48.7',
  {depth:1,side:'interest',series:'tennessee',airNet:29,redraw:true,watchPage:0,pres:[114179,187306,305920]}],
 ['titus','10:19:30','Nevada • District 1','The first of two Las Vegas projections','NV-01',null,65,95109,58659,'60.3','37.2',
  {depth:1,side:'houseWatch',series:'nevada',call:'D',airNet:29,pres:[168365,160781,335085],watchPage:0}],
 ['nevada','10:19:50','Nevada • District 3','How this district voted for president','NV-03',null,65,113984,71690,'60.1','37.8',
  {depth:1,side:'houseWatch',series:'nevada',call:'D',pairStrip:'SEN-GA',airNet:29,pres:[187810,190565,384723],nick:'Marty',watchPage:0}]
].map(([key,pos,title,sub,seat,place,progress,d,r,dp,rp,opts])=>
 ({key,...timing(pos),title,sub,seat,place,station:true,call:null,...card(progress,d,r,dp,rp),...opts}));
// The seat lists were edited during the night. Only calls visible on
// that particular wall are reproduced. Gray means uncalled on that wall.
const early={D:['KY-06'],R:['FL-04','FL-12','FL-16']};
const rep={D:'AL-02 FL-14 FL-22 FL-25 ME-02 NC-01 NH-01 NM-02 NY-03 OH-01 OH-09 TX-28 TX-34 TX-35 WA-03'.split(' '),R:[]};
const late={D:'IN-05 KY-06 NC-06 NC-09 NC-13 NC-14 OH-07 TX-15 TX-23'.split(' '),R:'AR-02 FL-04 FL-12 FL-16 GA-12 MN-08 OK-05'.split(' ')};
const wallShots=[
 ['ojeda','5:18:50','House • North Carolina','The 9th District with 97.4% in',122,66,7,244,early,'NC-09',card(97.4,130599,125225,'51.1','48.9')],
 ['virginia','5:19:10','Virginia • District 5','A lead of 313 on the target board',122,66,7,244,early,'VA-05',card(89.1,161218,161531,'49.1','49.2')],
 ['virginia-update','5:19:25','Virginia • District 5','Fifteen seconds later with 89.4% in',122,67,7,244,early,'VA-05',card(89.4,161562,162080,'49.1','49.2')],
 ['targets','5:19:35','House • New Jersey','District 2 on the extended target board',122,67,7,244,early,'NJ-02',card(63.8,96475,86356,'52.3','46.8')],
 ['gop','9:41:35','House • Republican targets','The 24-district scoreboard',228,144,29,255,rep],
 ['late','10:12:46','House • Late returns','The 37-seat extended board',231,144,29,255,late]
].map(([key,pos,title,sub,D,R,net,estimate,tiles,focus,quick],i)=>({
 key,title,sub,...timing(pos),totals:true,type:'usHouse',score:tiles===rep?'rep':'demPlus',
 focus,quick,tiles,watchPage:tiles===early?1:tiles===rep?0:2,
 calls:{D,R,I:0,uncalled:435-D-R,control:D>=218?'D':null,net:{D:net,R:-net,I:0},unknown:0},
 estimate:{D:estimate,R:435-estimate,control:'D',studio:true},index:i,
 ...(tiles===late?{strip:'maine',bug:'usSenate'}:tiles===rep?{winnerStrip:'SEN-TX',bug:'usHouse'}:{})
}));
function studioHouse(f){
 if(!f.settings.reference||!f.settings.replay)return null;
 return wallShots.find(q=>q.sec===f.settings.asReported)||null;
}
function ticket(r,mark){
 if(!mark?.figures||!r)return r;
 const sorted=['D','R'].map(p=>{
  const c=r.cs.find(x=>x.party===p);
  return c&&{...c,...(p==='R'&&mark.nick?{name:mark.nick+' '+c.last}:null),v:mark.figures[p].v,airPct:mark.figures[p].pct};
 });
 if(!sorted.every(Boolean))return r;
 if(mark.write){
  const c=r.cs.find(x=>x.party==='I');
  if(c)sorted.push({...c,other:false,name:'Gregory Ward (write-in)',last:'Ward (write-in)',v:mark.write[0],airPct:mark.write[1]});
 }
 sorted.sort((a,b)=>b.v-a.v);
 const win=mark.call?sorted.find(c=>c.party===mark.call):null;
 // No aggregate is manufactured from the pair. Percentages are printed
 // exactly as seen, including differences in reported precision.
 return {...r,sorted,win:win||null,gain:!!mark.flip,status:win?'called':mark.close?'close':'counting',airLean:mark.call==='lean',
  lead:sorted[0],gap:sorted[0].v-sorted[1].v,counted:mark.progress/100,done:false,unknownPct:false};
}
function stripItem(v,key){
 const data=strip[key];if(!data)return null;
 const [id,progress,d,r,dp,rp,flip]=data;
 const race=v.frame.races.find(q=>q.ref===id);
 return race?ticket(race,{...card(progress,d,r,dp,rp),call:'D',flip}):null;
}
function paperHistory(hist,q){
 if(!q?.pres)return hist;
 return hist.map(r=>{
  if(r.type!=='president'||r.year!==2024)return r;
  const [d,g,total]=q.pres;
  const sorted=r.cs.filter(c=>c.party==='D'||c.party==='R').map(c=>({...c,v:c.party==='D'?d:g})).sort((a,b)=>b.v-a.v);
  if(sorted.length!==2)return r;
  return {...r,total,cs:sorted,sorted,other:total-d-g,lead:sorted[0],win:sorted[0],gap:sorted[0].v-sorted[1].v,
   margin:(sorted[0].v-sorted[1].v)/total,airHistory:true,airFrame:q.position,blockEstimate:false};
 });
}
function onWall(r,shot){
 if(!shot?.tiles)return r;
 const side=shot.tiles.D.includes(r.ref)?'D':shot.tiles.R.includes(r.ref)?'R':null;
 const win=side?r.cs.find(c=>c.party===side):null;
 return {...r,win:win||null,gain:!!(win&&r.priorParty&&r.priorParty!==side)};
}
module.exports={wallShots,placards,studioHouse,ticket,stripItem,paperHistory,onWall};
