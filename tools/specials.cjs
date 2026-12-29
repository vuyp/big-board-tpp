'use strict';
const assert = require('node:assert/strict');
const local = name => require('../big-board/src/' + name);
const special = local('special-results');
const names = ['A County','B County','C County'];
const cands = [
  {name:'Taylor',id:10,party:'D',votes:1000.42,currentVotes:0,updates:[]},
  {name:'Campbell',id:11,party:'R',votes:1100.7,currentVotes:0,updates:[]}
];
const values = [[600.61,200.3],[170.41,400.3],[229.4,500.1]];
const counties = names.map((name,i)=>({name,cands:cands.map((c,j)=>({...c,votes:values[i][j]})).reverse()}));
const event = {state:'SC',pW:false,counties,cands};
const matrix = special.countyMatrix(event,'cands',cands,names);
const sums = rows => cands.map((_,j)=>rows.reduce((n,v)=>n+v[j],0));
assert.deepEqual(sums(matrix),[1000,1101]);
assert.deepEqual(matrix[0],[601,200]);
assert.equal(special.countyMatrix(event,'cands',cands,['A County','A County','B County']),null);

// A late entry has no running tally. Only counties that have actually
// reported should contribute. Prefer published returns as soon as present.
const get = () => null;
const clock = {counted:.4, rows:names.map((name,i)=>({name,counted:[1,.25,0][i]}))};
const live = special.read(get,event,'usSenate','cands',null,cands,false,{},clock);
assert.deepEqual(live.rows[2].votes,[0,0]);
assert.deepEqual(sums(live.rows.map(r=>r.votes)),live.reported);
assert.equal(live.winner,-1);
const partial = cands.map((c,j)=>({...c,currentVotes:100+j}));
assert.deepEqual(special.read(get,event,'usSenate','cands',null,partial,false,{},clock).reported,[100,101]);
const final = special.read(get,event,'usSenate','cands',null,cands,true,{},clock);
assert.deepEqual(final.reported,[1000,1101]);
assert.equal(final.winner,1);
assert.equal(final.counted,1);
assert.deepEqual(final.rows.map(r=>r.votes),matrix);

// Week 19 belongs to the open primary tab. This is the regular November
// ballot. Include the other special even before its tab has been clicked.
const general = {office:'usHouse',state:'PA',district:8,stage:'general',year:2025,week:45,key:'house'};
const primary = {office:'usSenate',state:'SC',stage:'primary',year:2025,week:45,key:'senate'};
const stale = {...general,state:'KY',year:2024,key:'old'};
const votes = [primary,general,stale];
const store = {'ontari-special-elections':{specialNightVotes:votes}};
const pa = {
  counties:names.map((name,i)=>({name,pop:[40,40,20][i],demPop:.4,repPop:.39})),
  usHouseDistricts:[{district:8,counties:names.slice(0,2),pop:50},{district:9,counties:names.slice(1),pop:50}]
};
const game = {currentYear:2025,weekNum:19,electNightTime:205,electNightMaxTime:710,
  nationStats:{_executiveGlobalModData:store},paStats:pa};
const read = k => game[k];
const first = 'special-usSenate-primary';
const state = {
  applied:{key:first,office:'usSenate',stage:'primary',previousWeek:45},
  cache:new Map([[first,{races:[{bmRecord:primary,state:'SC',dem:{cands:partial},rep:{cands:[]}}]}]])
};
let loads=0, counts=0;
const api = {state,listFor(office,stage){
  loads++;
  assert.deepEqual([office,stage],['usHouse','general']);
  const entry={races:[{bmRecord:general,state:'PA',district:8,cands:partial}]};
  state.cache.set('special-usHouse-general',entry);
  return entry;
},count(){counts++;}};
const calendar = {specialNight:api};
const mixed = special.active(read,calendar);
assert.equal(mixed.length,2);
assert.equal(mixed[0].party,'D');
assert.equal(mixed[1].district,8);
assert.deepEqual(mixed[1].rows.map(r=>r.name),names.slice(0,2));
assert.equal(mixed[1].rows[1].fraction,.25);
assert.equal(mixed[1].rows[1].part,true);
assert.deepEqual(sums(mixed[1].rows.map(r=>r.votes)),[100,101]);
assert.equal(state.applied.key,first);
assert.equal(game.weekNum,19);
assert.equal(game.electNightTime,205);
state.applied=null;
game.weekNum=45;
assert.deepEqual(special.active(read,calendar).map(r=>r.id).sort(),mixed.map(r=>r.id).sort());
assert.deepEqual([loads,counts],[1,1]);
game.weekNum=46;
assert.deepEqual(special.active(read,calendar),[]);
game.weekNum=45;

// Standalone mode. The regular ballot is still underneath a special tab,
// and last year's Senate list is still sitting in the game.
const {gameFeed} = local('feed');
const {direct} = local('finder');
const govern = name => ({state:name,cands:cands.map((c,i)=>({...c,name:name+' '+i,updates:[0,.4,1]})),pW:false});
const governors = ['NJ','VA'].map(govern);
Object.assign(game,{
  allStElectData:['SC','NJ','VA'].map(id=>({id,indx:1,updates:3,start:0,counties:[]})),
  electNightG:{elections:governors},electNightUSS:{elections:[event]},
  electNightOpen:'usSenate',stateStats:{id:'NJ'}
});
const previousList=game.electNightUSS;
state.applied={key:first,office:'usSenate',stage:'primary',previousWeek:45,previousList};
game.weekNum=19;
game.electNightUSS={elections:state.cache.get(first).races};
globalThis.specialElectionCalendar=calendar;
globalThis.document={querySelector:s=>s.includes('button[id^=electNightTab]')||s.endsWith('#electNightTab5')};
const feed=gameFeed(read);
const frame=feed.snapshot();
assert.equal(frame.week,45);
assert.equal(frame.races.length,4);
assert.deepEqual(frame.groups.get('governor').map(r=>r.state),['NJ','VA']);
assert.equal(frame.groups.get('usSenate').length,1);
const seat=frame.groups.get('usHouse')[0];
assert.equal(seat.atLarge,false);
assert.equal(frame.counties(seat).length,2);
assert.deepEqual(direct(frame,'PA-AL','usHouse'),[]);
assert.deepEqual(direct(frame,'PA-08','usHouse'),[seat]);
const va=govern('VA');
va.cands[0].name='Lieutenant governor';
va.pcLtGov=true;
const provider={existingYear:year=>year===2025?{night:{'VA|general':{...va,week:45}}}:null};
globalThis.lieutenantGovernor={elections:provider};
state.applied=null;
game.weekNum=45;
game.electNightUSS=previousList;
game.electNightG={elections:[va]};
const borrowed=feed.snapshot();
assert.equal(borrowed.groups.get('usSenate').length,1);
assert.deepEqual(borrowed.groups.get('governor').map(r=>r.cs[0].name),['NJ 0','VA 0']);
assert.equal(borrowed.groups.get('ltGovernor')[0].cs[0].name,'Lieutenant governor');
state.session={week:45};
const alone=feed.snapshot();
assert.equal(alone.settings.specialOnly,true);
assert.equal(alone.races.length,2);
assert(!alone.groups.has('governor'));
feed.reset();
delete globalThis.specialElectionCalendar;
delete globalThis.lieutenantGovernor;
delete globalThis.document;
console.log('Passed simultaneous specials, off-year offices and the standalone board');
