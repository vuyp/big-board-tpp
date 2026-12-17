'use strict';
const {div,button,span,el}=require('./ui');
// The 28:09 countdown at 00:31:52 puts the first 6 PM close at
// 01:00:01 on the public camera. This is a viewing aid, not an exact
// synchronization between the television feed and public reporting.
const offset=3601;
const videoTime=sec=>{
 const t=Math.floor(sec+offset);
 return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map((n,i)=>String(n).padStart(i?2:1,'0')).join(':');
};
function parseTime(raw,video=false){
 const parts=String(raw).trim().toLowerCase().replace(/\s*et$/,'').match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?:\s*([ap])\.?m\.?)?$/);
 if(!parts)return null;
 const [,h,m,s,suffix]=parts;
 let hours=Number(h);
 if(video){if(suffix)return null}
 else if(suffix){
  if(!hours||hours>12)return null;
  hours=hours%12+(suffix==='p'?12:0);
 }else if(hours===12)hours=0;
 else if(hours>=5&&hours<=11)hours+=12;
 else if(hours>23)return null;
 const seconds=+m*60+Number(s||0);
 const sec=video?hours*3600+seconds-offset:((hours+7)%24-1)*3600+seconds;
 return sec>=-3600&&sec<=36000?sec:null;
}
function clockEntry(body,cursor,spanSeconds){
 const {timeOfDay}=require('./night26');
 const block=div('seek-box26');
 function field(video){
  const title=video?'Camera':'Eastern';
  const entry=el('input','seek-time26');
  entry.type='text';entry.autocomplete='off';entry.maxLength=18;
  entry.value=video?videoTime(spanSeconds):timeOfDay(spanSeconds).replace(' ET','');
  entry.setAttribute('aria-label',title+' time, hours, minutes and seconds');
  entry.spellcheck=false;
  const hint=div('seek-error26');
  hint.setAttribute('role','status');
  function go(){
   const sec=parseTime(entry.value,video);
   if(sec===null){
    entry.setAttribute('aria-invalid','true');
    hint.textContent=video?'Use 0:00:01 to 11:00:01, for example 3:16:13.':'Use 5 PM to 4 AM, for example 8:16:12 PM.';
    entry.focus();entry.select();return;
   }
   if(sec<0)cursor.before(-sec);else cursor.detail(sec);
  }
  entry.seekTime=go;
  entry.addEventListener('focus',()=>entry.select());
  entry.addEventListener('input',()=>{entry.removeAttribute('aria-invalid');hint.textContent=''});
  block.append(div('seek-line26',span('',title),entry,button('seek-go26','Go to '+title+' time',go,'Go')),hint);
 }
 field(false);field(true);body.append(block);
}
module.exports={clockEntry,parseTime,videoTime};
