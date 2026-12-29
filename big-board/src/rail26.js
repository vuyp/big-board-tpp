'use strict';
const {office}=require('./names');
const {button,flexText,span,div,peacock,icon,add}=require('./ui');
// Shorthand for the narrow toolbar only. Cards, headings and tooltips
// keep the full ballot office, including less common state commissions.
const officeLabels={attorneyGeneral:'AG',secretaryOfState:'Sec State',chiefFinancialOfficer:'CFO',
 ltGovernor:'Lt Gov',agricultureCommissioner:'Agric.',insuranceCommissioner:'Insurance',
 publicServiceCommissioner:'PSC',corporationCommissioner:'Corp.',taxCommissioner:'Tax',
 landCommissioner:'Land',laborCommissioner:'Labor',equalization:'BOE',railroadCommissioner:'Railroad',
 superintendent:'Schools',mineInspector:'Mines',stateHouse:'St House',stateSenate:'St Senate',
 cityCouncil:'Council',schoolBoard:'Sch Bd',comptroller:'Compt.'};
function rail26(v,a){
 const {frame:f,state,type,primary,race}=v,ref=f.mode==='archive';
 const senate=f.groups.get('usSenate')?.some(r=>!r.party),house=f.groups.get('usHouse')?.some(r=>!r.party);
 const out=div('rail slim-rail26');
 const btn=(title,label,go,active=false,cls='')=>{
  const b=button('rail-key '+cls+(active?' selected':''),title,go,typeof label==='string'?flexText(label,'rail-text'):label);
  if(active)b.setAttribute('aria-pressed','true');
  return b;
 };
 const group=(...nodes)=>div('rail-group',nodes);
 const ink=span('pen-line');ink.style.background=a.pen.cfg.color;
 const draw=btn('Draw on the board • P',div('pen-icon',icon('pen',19),ink),a.pen.toggle,a.pen.active(),'pencil');
 out.append(button('network','Board gallery • G',()=>a.panel('gallery'),peacock()),group(draw,
  btn('Reset zoom, ink and overlays • 0 fits the map','Reset',a.reset26,false,'reset26')));
 const main=group(btn('Select an office • '+office(type),officeLabels[type]||office(type),()=>a.panel('races'),true,'main-key'));
 if(state)main.append(btn(v.sheet?'Back to filtered map':'United States • Home',div('game-link',icon('left',14,3),'USA'),v.sheet?()=>a.pickList(v.race):a.national,false,'usa-key'));
 for(const p of v.parties.length>1?v.parties:[])main.append(btn(p?'Show '+p+' primary':'Show general elections',p?({D:'Dem',R:'GOP',N:'All'})[p]:'Gen',()=>a.setParty(p),v.party===p,p?p+'-key':'general-key'));
 out.append(main);
 const year=group(btn(ref?'Results archive':'Current election',String(f.year),()=>{
  if(v.historyCount)a.goToYear(-1);else a.panel(ref?'years':'clock');
 },true,'current-year'));
 if(!v.sheet){
  if(state){
   const keys=new Set();
   for(const [i,x] of v.hist.slice(0,3).entries()){
    const suffix=keys.has(x.year)?' '+({president:'P',usHouse:'H',usSenate:'S',governor:'G'}[x.type]||'•'):'';
    keys.add(x.year);
    year.append(btn(x.firstRound?'November votes for the two runoff candidates':'Compare with '+x.year+' '+office(x.type),x.firstRound?'Nov 3':x.year+suffix,()=>a.goToYear(i),i<v.historyCount,'year-key'));
   }
   if(v.hist.length>3)year.append(btn('All earlier elections','More',()=>a.panel('history'),false,'fine'));
  }else if(ref){
   for(const y of (f.settings.yearsFor?.(v.type)||f.settings.years||[]).filter(y=>y!==f.year).slice(0,2))year.append(btn('Show '+y+' results',String(y),()=>a.showYear(y),false,'year-key'));
  }
 }
 if(a.replay.model)year.append(btn('Watch the modelled count • T',a.replay.active()?'Count ▸':'Watch',a.replay.go,a.replay.active(),'replay-key26'));
 if(f.settings.midterms)year.append(btn(f.settings.replay?'Show replay controls • T':'Replay election night • T',f.settings.replay?'Replay ▸':'Replay',a.replay.go,!!f.settings.replay,'replay-key26'));
 out.append(year);
 const facets=group();
 if(type==='usHouse'&&!primary){
  if(!state&&f.mode==='archive'&&f.settings.midterms)facets.append(btn('December 12 House runoffs • Louisiana','Runoffs',()=>a.runoff(),false,'runoff-key26'));
  if((f.settings.midterms||f.settings.lineStudy)&&(!state||v.overview||race?.redrawn))facets.append(btn('Compare district lines • Z','Lines',()=>a.lines(race),false,'old-key26'));
  facets.append(btn('House lists • J','Lists',a.lists,v.sheet,'lists-key26'),
   btn('Filter the House map','Filter',a.listMenu,!!v.lists?.page||v.lists?.expanded,'filter-key26'));
 }
 if(!v.sheet){
  if(!v.overview&&f.settings.novemberReference&&race?.december)facets.append(btn('November 3 ballot • O','Nov 3',a.firstBallot,false,'runoff-key26'));
  if(!v.overview&&f.settings.reference&&race?.advancing?.length&&race?.status==='runoff')facets.append(btn('December 12 runoff • O','Runoff',()=>a.runoff(),false,'runoff-key26'));
  if(race?.rcv&&!v.overview)facets.append(btn('Ranked-choice rounds • O','Rounds',()=>a.panel('ranked'),false,'rcv-key26'));
  if(race?.hasTowns&&!v.overview)facets.append(btn('Town and regional maps • U',v.towns?(v.race?.region==='Region'?'Regions':'Counties'):v.state==='MI'?'Cities':'Towns',()=>a.toggleTowns(),!!v.towns,'town-key26'));
  if(v.hasDistrict&&race?.hasCounties)facets.append(btn('District and county maps • X',v.detail?'CD':'Co',a.detail,v.detail,'level-key26'));
  if(!state&&v.races.some(r=>r.hasCounties)&&(v.races.length<=51||(f.settings.midterms||v.races.some(r=>r.houseLocal))&&type==='usHouse'))facets.append(btn('National county map • M',v.nationMap?type==='usHouse'?'CD':'States':'Co',()=>a.counties(),!!v.nationMap,'map-co26'));
  if(!primary&&type==='president'&&!state)facets.append(btn('Popular vote and Electoral College',v.popular?'Electoral':'Pop vote',a.togglePopular,v.popular,'fine'));
  const local=state?v.locals.size||v.districtView:v.races.length;
  if(local)facets.append(btn(f.settings.replay?'Vote map with estimates where available • E':'Show '+(ref?'reported vote':'estimated remaining vote')+' • E',ref||f.settings.replay||f.settings.simulator?.done?'Votes':'Est vote',a.remaining,!!v.volume,'left-key26'));
  facets.append(btn('Map layers, labels and comparisons',({lead:'Leaders',in:'% in',margin:'Margin',shift:'Shift',changes:'Flips',now:'Now',then:'Prior'})[v.mapMode]||'Layers',()=>a.panel('layers'),v.mapMode!=='call','layers-key26'));
 }
 facets.append(btn('Find a race or county • F','Find',()=>a.panel('find')),btn('Results and analysis • S','Stats',()=>a.panel('stats')));
 if(f.settings.simulator?.done)facets.append(btn('Vote by party • Shift+E','Voters',()=>a.panel('voters'),false,'voters26'));
 out.append(facets);
 const boards=group();
 if(house||senate||f.groups.get('governor')?.some(r=>!r.party))boards.append(btn('Scoreboard • Y','Score',()=>a.score(type),false,'score-key26'));
 if(senate)boards.append(btn('Senate What If • I','What if',()=>a.panel('senate'),false,'what-key26'));
 if(v.hasPres)boards.append(btn('Road to 270 • R','Road',a.road,false,'to-270'));
 if(f.settings.nomination&&type==='president')boards.append(btn('Race to nomination • N','Primary',()=>a.panel('nomination')));
 if(v.dual)boards.append(btn('Choose the left screen • Shift+J • Q cycles pages','Monitor',a.monitorMenu,false,'side-key26'));
 if(boards.childElementCount)out.append(boards);
 const offices=group();
 for(const t of ['president','usSenate','governor','usHouse']){
  if(t!==type&&f.groups.has(t))offices.append(btn('Show '+office(t),office(t),()=>a.selectType(t),false,'race-key'));
 }
 offices.append(btn('Other contests',icon('plus',18,2.8),()=>a.panel('races'),false,'more'));out.append(offices);
 const finish=f.t>=f.max&&a.play?.canFinish?.();
 const shortcuts=group();
 if(f.settings.replay)shortcuts.append(btn(f.settings.runoff?'Return to November results • O':'Return to the election archive',f.settings.runoff?'Nov 3':'Results',a.replay.finish,false,'fine'));
 else if(a.replay.model&&a.replay.active())shortcuts.append(btn('Show final simulator results • End','Final',a.replay.finish,false,'fine'));
 else if(finish)shortcuts.append(btn('Finish election night','Finish',()=>a.panel('finish'),false,'finish'));
 else shortcuts.append(btn(ref?'Results archive':'Playback and poll closings • T',ref?'Years':'Time',()=>a.panel(ref?'years':'clock'),false,'fine'));
 shortcuts.append(btn('Display and controls • H','Help',a.help,false,'fine'));
 if(!a.standalone)shortcuts.append(btn('Return to the game • B',div('game-link','Game',icon('exit',14)),a.exit,false,'game-key'));
 out.append(shortcuts);
 out.style.setProperty('--items',out.querySelectorAll('.rail-key').length);
 out.style.setProperty('--clusters',out.childElementCount-1);
 return out;
}
module.exports={rail26};
