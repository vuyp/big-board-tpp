'use strict';
const assert = require('node:assert/strict');
const { archiveWriter, houseReturns } = require('../big-board/src/house-local');
const { fromDesk } = require('../big-board/src/results');
const { priorPace } = require('../big-board/src/pastpace');

// District 1 includes all of A and a quarter of B. The second published
// batch is flagged, then corrected. The live view and archive must agree.
const plan = {n:2, parts:[0, [[0,25,.3,.5], [1,75,.4,.4]]]};
const names = ['A County','B County'];
const globals = {
  nationStats: {_executiveGlobalModData:{'decision-desk':{districts:{states:{IA:{plan}}}}}},
  iaStats: {counties:names.map(name => ({name,demPop:.4,repPop:.4,indPop:.2})), usHouseDistricts:[{district:1},{district:2}]}
};
const atlas = {areasOf: () => names.map((name,unit) => ({name,unit,whole:!unit}))};
const times = [0,10,20,30,40], mass = [0,.2,.45,.8,1];
const counties = names.map((name,i) => ({
  name, shares:[.25,.25,.45,.05], ballots:100*(i+1),
  plan:{times:times.map(t => t+i),mass,release:mass.map(v => [v,v,v,v])}
}));
const src = {
  id:'IA-1', stateId:'IA', type:'usHouse', stage:'general', district:1,
  cands:[{id:5,name:'Taylor',party:'D'},{id:3,name:'Gray',party:'R'}],
  timeline:{times, suspect:[false,false,true,false,false]}, areaSource:{times,mass}
};
const night = {
  states:new Map([['IA',{counties}]]),
  racesByType:new Map([['usHouse',[src, {...src,party:'R'}, {...src,outside:true}, {...src,rankedChoice:true}]]]),
  isComplete:t => t >= 50, status:() => 'open',
  board(r,t) {
    assert.equal(r,src);
    const i = times.filter(x => x < t).length-1;
    const reported = [[0,0],[12,8],[47,6],[39,41],[49,51]][Math.max(i,0)];
    return {reported,total:100,counted:mass[Math.max(i,0)],done:i===4};
  }
};
const house = () => houseReturns(key => globals[key],atlas,null);
const view = house();
const read = t => {
  const r = fromDesk(night,t,src);
  view.attach(r,src,night);
  return view.rows(night,r,src,t,true);
};
const totals = rows => src.cands.map((_,i)=>rows.reduce((n,row)=>n+row.votes[i],0));
assert.deepEqual(totals(read(20)),[12,8]);
assert.deepEqual(totals(read(25)),[47,6]);
assert.deepEqual(totals(read(35)),[39,41]);
const final = read(50);
assert.equal(final[1].fraction,.25);
assert.deepEqual(totals(final),[49,51]);

let now = 25, current = night;
const records = [];
const desk = {
  controller:{night:()=>current},
  recordHouse(n,getRows) {
    assert.equal(n,night);
    const saved = getRows(src);
    assert.deepEqual(saved,final.map(({unit,name,votes})=>({unit,name,votes})));
    records.push(saved);
  }
};
const writer = archiveWriter(house(),()=>desk,()=>now);
writer.remember(night,now);
writer.flush();
assert.equal(records.length,0);
now = 50;
writer.remember(night,now);
assert.equal(records.length,0,'the final paint should not block on district estimates');
writer.flush();
writer.remember(night,now);
writer.flush();
assert.equal(records.length,1,'skip followed by immediate exit saves exactly once');
writer.clear();
writer.remember(night,now);
current = null;
writer.flush();
assert.equal(records.length,1,'changing saves must discard pending batches');
current = night;
writer.remember(night,now);

const pace = priorPace(), r = {...fromDesk(night,50,src),planKey:'same district'};
const frame = {
  year:2038, t:50, base:0, mode:'desk', groups:new Map([['usHouse',[r]]]),
  settings:{countAt:(_,t)=>({values:night.board(src,t).reported})}
};
pace.remember(frame);
assert.deepEqual(pace.read(r,2040,0),[]);
setTimeout(() => {
  assert.equal(records.length,2,'normal finish also writes the archive');
  const [prev] = pace.read(r,2040,0);
  assert.equal(prev.year,2038);
  assert.deepEqual(prev.data.at(-1).slice(1),[49,51,100]);
  assert.deepEqual(pace.read({...r,planKey:'new district'},2040,0),[]);
  pace.clear();
  writer.clear();
  console.log('Passed House archive, immediate exit and prior count checks');
},60);
