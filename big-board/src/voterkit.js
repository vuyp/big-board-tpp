'use strict';
// The Voter Poll describes groups of voters in the completed reference
// election. Never use these proportions as campaign results or estimates.
const {names}=require('./names');
const topics=require('../data/poll26.json');
const data=require('../data/statepoll26.json');
const national='US';
const known=key=>key===national||Object.hasOwn(data,key);
const name=key=>key===national?'National':names[key.slice(4)];
const office=key=>key===national?'House':key.startsWith('SEN-')?'Senate':'Governor';
const short=key=>key===national?'US House':key.slice(4)+' '+office(key);
const subject=key=>key===national?'U.S. House':name(key)+' • '+office(key);
const sorted=prefix=>Object.keys(data).filter(key=>key.startsWith(prefix+'-')).sort((a,b)=>name(a).localeCompare(name(b)));
const senate=sorted('SEN'),gov=sorted('GOV');
function question(key,topic){
 const ref=topics[topic];
 if(key===national)return ref;
 const [n,...rows]=data[key][topic];
 return {...ref,n,rows:rows.map((values,i)=>[ref.rows[i][0],...values])};
}
function initial(v,id){
 if(known(id))return id;
 if(known(v.race?.ref))return v.race.ref;
 return national;
}
function trio(key,suggested){
 // Start with directly comparable offices in one state whenever possible.
 // Every column is labeled and can be independently reassigned.
 const state=key!==national?key.slice(4):suggested||'TX';
 const options=[national,'SEN-'+state,'GOV-'+state,'SEN-TX','GOV-TX','SEN-GA'];
 return Array.from(new Set(options.filter(known))).slice(0,3);
}
function begin(v,a,arg){
 if(!v.frame.settings.nationalPoll)return;
 const prev=a.session.poll26;
 const region=initial(v,typeof arg==='string'?arg:arg?.region);
 const topic=Number.isInteger(arg?.topic)&&topics[arg.topic]?arg.topic:prev?.topic||0;
 a.session.poll26={topic,focus:-1,region,metric:0,delta:false,compare:false,picker:null,
  columns:trio(region,v.state),list:Math.floor(topic/10)};
}
function monitor(v,key){
 const f=v.frame;
 const race=key&&key!==national?f.races.find(r=>r.ref===key):null;
 const type=race?.type||'usHouse',state=race?.state||null;
 const races=f.groups.get(type).filter(r=>!r.party);
 const groups=new Map();
 for(const item of races){
  if(!groups.has(item.state))groups.set(item.state,[]);
  groups.get(item.state).push(item);
 }
 return {...v,groups,races,type,state,race,shown:race,stateRaces:state?groups.get(state):[],county:null,picked:null,locals:new Map(),
  party:null,primary:false,national:null,overview:false,road:null,volume:false,detail:false,towns:false,sheet:false,lists:null,districtView:false,
  reading:null,wallShot:null,watch:[],popular:false,selection:null,hist:[],depth:0,historyCount:0,compare:null};
}
module.exports={topics,national,known,name,office,short,subject,senate,gov,question,initial,trio,begin,monitor};