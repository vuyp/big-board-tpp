'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const base = path.resolve(__dirname, '../big-board');
const bridge = require(path.join(base, 'src/maps-bridge'));
const manifest = require(path.join(base, 'manifest.json'));
assert.equal(manifest.author, 'vuyp');

// Small stand-ins model the new layout. The original blocks depended on
// neighbouring lines that moved. An ambiguous match must never be used.
const source = [
  '    const updateMap = (svgMap, data) => data;',
  '    const getElectionMarginColour = (baseColour, margin) => {',
  '        const normalizedMargin = normalizeElectionMargin(margin);',
  '        return baseColour;',
  '    };',
  '    const renderMap = (canvasElem, data) => data;',
  'button.id = "bm-msnbc-election-btn";',
  'usePanel();',
  'button.id = "bm-msnbc-election-btn";',
  'usePanel();'
].join('\n');
const blocks = [
  {find:'oldMap',replace:[
    '    const updateMap = (...args) => updateMapInner(...args);',
    '    const updateMapInner = (svgMap, data) => data;'
  ].join('\n')},
  {find:'oldScale',replace:[
    '    const YAPMS_MARGIN_BANDS = [];',
    '    const getYapmsMarginColour = () => null;',
    '    const getCountyMarginColour = () => 1;',
    '    const getElectionMarginColour = (baseColour, margin) => 1;'
  ].join('\n')},
  {find:'oldSenate',replace:[
    '    let senateRegularView = false;',
    '    const syncSpecialSenateProgress = () => 2;',
    '    const syncSpecialSenateInsets = () => 3;',
    '    const renderNationalSenateTooltip = fn => fn();',
    '    const renderMap = (canvasElem, data) => data;'
  ].join('\n')},
  {find:'usePanel();',replace:'globalThis.baconatorOpenElectionPanel = usePanel;'}
];
const repaired=bridge.repair(source.replaceAll('\n','\r\n'),blocks);
assert.equal((repaired.match(/const syncSpecialSenateInsets/g)||[]).length,1);
assert.equal((repaired.match(/globalThis.baconatorOpenElectionPanel/g)||[]).length,2);
assert.throws(()=>bridge.repair(source+'\n'+source,blocks));
assert.throws(()=>bridge.repair(source,[]));
const only = repaired.slice(0,repaired.indexOf('button.id'));
const call = new Function('normalizeElectionMargin',only+'return [updateMap(null,7),getElectionMarginColour(8,0),syncSpecialSenateInsets()];');
assert.deepEqual(call(n=>n),[7,8,3]);
assert.match(readFileSync(path.join(base,'src/maps-settings.js'),'utf8'),/Election coverage/);

// A public office can be drawn from one provider only. Do not touch
// an inactive broadcast or mutate the map's results.
const raw = {state:'VA',district:'Virginia Attorney General',cands:[{id:31,name:'Hart',currentVotes:40,votes:94}],counties:[{name:'County A'}]};
const copy=structuredClone(raw);
const api = {
  isElectionNightOpen:()=>true, getYear:()=>2029, getWeek:()=>45, ELECTION_WEEK:45,
  data:{OFFICE_ORDER:['attorneyGeneral'],OFFICES:{attorneyGeneral:{short:'Attorney General'}}}
};
globalThis.bmStatewideOffices=api;
globalThis.bmStatewideOfficesUi={getPanelRaces:key=>key==='attorneyGeneral'?[raw]:[]};
assert.equal(bridge.offices(2028,45).length,0);
assert.equal(bridge.offices(2029,19).length,0);
assert.equal(bridge.offices(2029,45)[0].race.district,null);
assert.deepEqual(copy,raw);
globalThis.lieutenantGovernor={elections:{}};
assert.equal(bridge.offices(2029,45).length,0);
delete globalThis.lieutenantGovernor;
globalThis.specialElectionCalendar={specialNight:{state:{session:{week:37}}}};
assert.equal(bridge.offices(2029,45).length,0);
delete globalThis.specialElectionCalendar;
delete globalThis.bmStatewideOffices;
delete globalThis.bmStatewideOfficesUi;

// A runoff follows the right party, seat, year and both candidates.
const record={kind:'runoff',finalists:[37,31],threshold:50};
globalThis.bmPrimaryRunoffs={
 getRecord:key=>key==='2028-usHouse-VA-3-D'?record:null,
 getRunoffWeek:()=>25,getRunoffMarkState:()=> 'runoff'
};
const field=[{id:31},{id:5},{id:37}];
const runoff=(seat,side,candidates)=>bridge.runoff(2028,'usHouse','VA',seat,side,candidates);
assert.deepEqual(runoff(3,'D',field),{slots:[2,0],runoff:true,week:25,threshold:.5});
assert.equal(runoff(3,'R',field),null);
assert.equal(runoff(5,'D',field),null);
assert.equal(runoff(3,'D',field.slice(1)),null);
delete globalThis.bmPrimaryRunoffs;
assert.equal(runoff(3,'D',field),null);
console.log('Passed Better Maps layout, ballot selection and runoff checks');

// The 0.5.0 path must not run the 0.6.0 module adapter, change the
// installed initializer or disable the user's Baconator providers.
const {choices}=require(path.join(base,'src/maps-settings'));
const priorExec=globalThis.Executive;
const oldStore=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
try{
 const original=()=>{};
 const registry={
  'better-maps-nbc':{version:{major:0,minor:5,revision:0},exports:{init:original}},
  'election-big-board':{},'decision-desk':{},'ontari-special-elections':{},
  'ontari-staggered-primaries':{exports:{init:original}},
  'ontari-statewide-executive':{exports:{init:original}}
 };
 const prefs={opening:'maps',specialOpening:'native',count:'maps',house:'maps',statewide:'maps',calendar:'maps',specials:'maps'};
 globalThis.Executive={mods:{registry}};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>JSON.stringify(key==='tpp:vuyp:maps:v1'?prefs:{auto:false})
 }});
 bridge.prepare();
 const stable=bridge.current();
 assert.equal(stable.classic,true);
 assert.deepEqual(choices(stable,registry).map(([key])=>key),['opening','specialOpening']);
 assert.equal(bridge.prefers('opening'),true);
 for(const k of ['specialOpening','count','house','statewide','calendar','specials'])assert.equal(bridge.prefers(k),false,k);
 for(const id of ['better-maps-nbc','ontari-staggered-primaries','ontari-statewide-executive'])assert.equal(registry[id].exports.init,original);
 bridge.prepare();
 assert.equal(bridge.current(),stable,'second mod replaced configuration');
 assert.deepEqual(choices({adapted:true},registry).map(([key])=>key),['opening','specialOpening','count','house','statewide','calendar','specials']);
 assert.deepEqual(choices({}, {'decision-desk':{}}).map(([key])=>key),['count','house']);
 assert.deepEqual(choices({classic:true}, {'decision-desk':{}}),[]);
 globalThis.Executive={mods:{registry}};
 registry['better-maps-nbc'].version.minor=7;
 bridge.prepare();
 assert.equal(bridge.current(),undefined,'unknown revision must be left intact');
}finally{
 if(priorExec)globalThis.Executive=priorExec;
 else delete globalThis.Executive;
 if(oldStore)Object.defineProperty(globalThis,'localStorage',oldStore);
 else delete globalThis.localStorage;
}
console.log('Passed Better Maps 0.5.0 baseline and 0.6.0 preference checks');

// The correct statewide portrait must follow the candidate, including
// county rows. Do not match a bare surname or the wrong office or state.
const portrait=require(path.join(base,'src/office-portraits'));
const {normaliseRace,locality}=require(path.join(base,'src/results'));
function person(id,first,state='VA'){
 const p=Array(183).fill(null);
 p[4]=first;p[5]='Fields';p[111]=id;p[127]=state;
 return p;
}
const cam=person(910000014,'Cam');
const race=normaliseRace({type:'attorneyGeneral',stateId:'VA',id:'va-ag',cands:[
 {id:cam[111],name:'Cam Fields',party:'R',characterArray:cam},
 {id:910000015,name:'Sue Fields',party:'D'}]},
 {reported:[22,2],total:100,counted:.24,done:false},{status:'early'});
const county=locality(race,{name:'Bath',votes:[7,2],total:9,done:false,counted:.5});
assert.equal(portrait.lookup(county.cs[0],2025,null,{}),cam);
assert(!JSON.stringify(county).includes(JSON.stringify(cam)));
const sue=person('910000015','Sue');
const office={bmStatewideOffices:{getCharacter:id=>id===910000015?sue:null}};
assert.equal(portrait.lookup(race.cs[1],2025,()=>[],office),sue);
assert.equal(portrait.lookup(race.cs[1],2025,()=>[cam,person(910000015,'Ann')],{}),null);
assert.equal(portrait.lookup(race.cs[1],2025,()=>[person(910000015,'Sue','NJ')],{}),null);
const data={fields:{Democrat:[{candidate:sue}]},independents:[{candidate:person(819,'Sue')}]};
const lg={lieutenantGovernor:{agElections:{existingYear:y=>y===2025?{states:{VA:data}}:null}}};
assert.equal(portrait.lookup(race.cs[1],2025,()=>{throw Error('missing candidate')},lg),sue);
assert.equal(portrait.lookup(race.cs[1],2024,null,lg),null);
assert.equal(portrait.lookup({...race.cs[1],id:null},2025,null,lg),null);
assert.equal(portrait.lookup({id:910000015,name:'Sue Fields'},2025,()=>[],office),null);

// Better Maps publishes running totals in a different candidate order
// at each update. Results and local estimates must stay on the same clock.
const special=require(path.join(base,'src/maps-special'));
const {choice}=require(path.join(base,'src/special-watch'));
const event={year:2025,week:34,stage:'general',office:'usSenate'};
const cal={specialNightVotes:[event]};
const store={decision:'watch',year:2025,week:34,progress:20};
const sim={weekNum:34,currentYear:2025,eNPromptNPCGen:'prompt',eNPromptNPCPri:'always',
 vaStats:{counties:[{name:'Bath',pop:18},{name:'Orange',pop:42}]},
 nationStats:{_executiveGlobalModData:{'ontari-special-elections':cal,'better-maps-nbc':{specialElectionNight:{sessions:[store]}}}}};
const get=k=>sim[k];
assert.equal(choice(get).auto,false);
sim.eNPromptNPCGen='never';
assert.equal(choice(get),undefined);
event.stage='primary';assert.equal(choice(get).auto,true);
cal.specialNightWatched='2025w34';assert.equal(choice(get),undefined);
delete cal.specialNightWatched;
globalThis.bmSpecialElectionNight={api:{}};
for(const decision of ['pending','watch','skip']){
 store.decision=decision;
 assert.equal(choice(get),undefined,'map already offered this election');
}
store.decision='watch';store.week=33;
assert.equal(choice(get).auto,true,'calendar-only primary');
store.week=34;
delete globalThis.bmSpecialElectionNight;
for(const week of [19,45]){
 event.week=sim.weekNum=week;
 assert.equal(choice(get),undefined,'no second prompt on a regular night');
}
event.week=sim.weekNum=34;
const current={id:'senate-va',state:'VA',type:'usSenate',reporting:0,projected:false,candidates:[
 {id:1,name:'Sarah Hill',party:'D',finalVotes:250,currentVotes:0},
 {id:2,name:'Sam East',party:'R',finalVotes:800,currentVotes:0}]};
const live={isFinished:()=>store.progress===100,getTypes:()=>['usSenate'],getRaces:()=>[current],getYear:()=>2025};
const zero=special.results(live,get);
assert.equal(zero.items[0].total,0);
assert.equal(zero.items[0].winner,-1);
current.candidates.reverse();current.reporting=18;
current.candidates[0].currentVotes=113;current.candidates[1].currentVotes=42;
const snap=structuredClone(current);
const mid=special.results(live,get);
assert.equal(mid.t,mid.max*.2);
assert.deepEqual(mid.items[0].reported,[42,113]);
assert.deepEqual(mid.items[0].cands.map(c=>c.id),zero.items[0].cands.map(c=>c.id));
assert.equal(mid.items[0].counted,.18);
assert.equal(mid.items[0].winner,-1);
assert.equal(mid.items[0].rows.length,2);
for(const [i,n] of mid.items[0].reported.entries())assert.equal(mid.items[0].rows.reduce((total,row)=>total+row.votes[i],0),n);
assert.deepEqual(current,snap,'the map still owns its results');
store.progress=100;current.reporting=100;current.projected=true;
for(const c of current.candidates)c.currentVotes=c.finalVotes;
const done=special.results(live,get);
assert.equal(done.max,done.t);
assert.equal(done.items[0].winner,1);
assert.deepEqual(done.items[0].reported,[250,800]);
console.log('Passed statewide portrait, special prompt and live count checks');
