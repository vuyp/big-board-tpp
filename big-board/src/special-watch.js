'use strict';
const {el,button,div}=require('./ui');

// Baconator adds standalone specials to the Office page. When its count
// replaces Better Maps' watch prompt, honour TPP's federal prompt choices.
// Its player races already open automatically. Regular election weeks
// and elections already on screen must keep their own prompts and tabs.
function choice(get){
 const year=Number(get('currentYear')),week=Number(get('weekNum'));
 if(!year||!week||week===19||week===45)return;
 const data=get('nationStats')?._executiveGlobalModData?.['ontari-special-elections'];
 const key=year+'w'+week;
 if(data?.specialNightWatched===key||data?.specialNightAutoOpened===key)return;
 // The optional map screen also remembers a declined broadcast. Respect
 // that decision, but offer Baconator-only races the map didn't schedule.
 if(globalThis.bmSpecialElectionNight?.api){
  const sessions=get('nationStats')?._executiveGlobalModData?.['better-maps-nbc']?.specialElectionNight?.sessions;
  if(sessions?.some(s=>+s?.year===year&&+s.week===week))return;
 }
 const records=data?.specialNightVotes?.filter(r=>r?.year===year&&r.week===week&&
  (r.office==='usHouse'||r.office==='usSenate')&&(r.stage==='primary'||r.stage==='general'));
 if(!records?.length)return;
 const modes=records.map(r=>get(r.stage==='primary'?'eNPromptNPCPri':'eNPromptNPCGen'));
 if(modes.every(mode=>mode==='never'))return;
 return {key,auto:modes.includes('always'),records};
}
function watch(get,blocked){
 let timer,prompt,previous;
 function cancel(){
  clearTimeout(timer);
  prompt?.remove();prompt=null;
 }
 function offer(){
  cancel();
  const api=globalThis.specialElectionCalendar?.specialNight;
  if(!api?.openNight)return;
  const entry=choice(get);
  if(!entry||entry.key===previous)return;
  const ready=()=>!blocked()&&!api.state?.session&&!api.state?.applied&&
   choice(get)?.key===entry.key&&!document.querySelector('#electNightDiv,.bm-special-election-night,#bm-voting-booth');
  // Let the game's own decisions and the player's ballot go first.
  timer=setTimeout(()=>{
   if(!ready()||document.querySelector('#confirmDivBack,dialog[open]'))return;
   previous=entry.key;
   const open=()=>{cancel();if(ready())api.openNight()};
   if(entry.auto){open();return}
   const race=entry.records[0];
   const seat=race.office==='usSenate'?race.state+' Senate':race.state+'-'+race.district;
   const title=entry.records.length===1?'Watch the '+seat+' special '+(race.stage==='primary'?'primary':'election')+'?':'Watch special election coverage?';
   const yes=button('','Watch coverage',open,'Yes'),no=button('','Skip coverage',cancel,'No');
   yes.id='confirmContinue';no.id='confirmCancel';
   const panel=div('',el('p','confirmP',title),yes,no);
   panel.id='confirmDiv';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',title);
   prompt=div('bb-special-prompt',panel);prompt.id='confirmDivBack';
   prompt.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
   document.body.append(prompt);yes.focus({preventScroll:true});
  },globalThis.bmSpecialElectionNight?.api?1650:550);
 }
 return {offer,cancel,reset(){cancel();previous=null}};
}
module.exports={watch,choice};
