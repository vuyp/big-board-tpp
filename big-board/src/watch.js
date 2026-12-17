'use strict';
const {resolved,displayPct,clock}=require('./results');
const {names}=require('./names');
const {button,actionTitle,div,flexText}=require('./ui');
const {tone,tick}=require('./look');
const {sideHeading,shortOffice,resultBar}=require('./raceview');

// Pin the contest identity only. Rebuild the result from the current public
// frame on every change, including rewinds, corrected calls and new rounds.
function collection(book,f,party){
 const key=[f.year,f.settings.reference?'archive':f.week||'campaign',f.settings.runoff?'runoff':'first',party||'-'].join('/');
 if(!book.watches)book.watches=new Map();
 if(!book.watches.has(key))book.watches.set(key,[]);
 return book.watches.get(key);
}
function watching(book,f,party){
 const ids=collection(book,f,party);
 if(!ids.length)return [];
 const current=new Map(f.races.filter(r=>(r.party||null)===(party||null)).map(r=>[r.id,r]));
 return ids.map(id=>current.get(id)).filter(Boolean);
}
function updateWatch(book,f,r,move){
 const ids=collection(book,f,r.party),at=ids.indexOf(r.id);
 if(at>=0)ids.splice(at,1);
 if(at===-1||move)ids.splice(move?Math.max(0,at-1):ids.length,0,r.id);
 return at<0||!!move;
}
const caption=r=>r.state+(r.district!=null?'-'+(r.ref?.endsWith('-AL')?'AL':r.district):'')+'  •  '+shortOffice(r.type)+(r.extra?' special':'');
const order=(x,y)=>x.r.state.localeCompare(y.r.state)||(Number(x.r.district)||0)-(Number(y.r.district)||0)||x.r.type.localeCompare(y.r.type)||String(x.r.id).localeCompare(String(y.r.id));
const byFrame=new WeakMap();
function callEntries(f,rows,alpha=false){
 if(!byFrame.has(f))byFrame.set(f,new Map());
 const memo=byFrame.get(f),out=[];
 for(const r of rows){
  if(!resolved(r))continue;
  if(!memo.has(r.id)){
   // Never ask a desk about an unresolved race. An exact time is often
   // unavailable on entry, during a live skip or for older archive data.
   const at=r.win&&!r.november?f.settings.callAt?.(r):null;
   const known=Number.isFinite(at)&&at>=0&&at<=f.t+.0001;
   const text=known?(f.settings.replay||f.settings.simulator?.timed?f.settings.dateTime(at):clock(at,f.base)):'';
   const report=known&&f.settings.simulator?.timed?f.settings.marks.indexOf(at):f.settings.replay&&!r.november&&r.win&&Number.isInteger(r.calledReport)&&r.calledReport<=(f.settings.asReported??f.settings.step)?r.calledReport:null;
   memo.set(r.id,{r,time:known?at:null,label:known?((r.firstCall?'By ':'')+text):'',report});
  }
  out.push(memo.get(r.id));
 }
 return out.sort(alpha?order:(x,y)=>(y.time??-1)-(x.time??-1)||order(x,y));
}
function picks(v){
 return v.frame.races.filter(r=>(r.party||null)===(v.party||null)&&!r.november);
}
function watchBoard26(v,a,change){
 const calls=callEntries(v.frame,picks(v)).filter(q=>q.time!=null&&!q.r.multi);
 const watch=v.watch,results=watch.filter(resolved);
 const head=sideHeading(v,'Races to watch',results.length+' of '+watch.length+' called',change);
 const body=div('scroll26 watch-custom26');
 for(const r of watch){
  const box=resultBar(r,v,{choose:()=>a.choose(r),unpick:()=>a.choose(r)});
  const title=box.querySelector('.duo-label26'),text=caption(r);
  actionTitle(box,text+' • '+(names[r.state]||r.state));
  box.classList.toggle('this26',!v.overview&&v.race?.id===r.id);
  const state=r.multi?'Winners':r.win?(r.gain?'Flip':r.win.last):r.status==='runoff'?'Runoff':r.advancing?.length?'Advance':r.unknownPct?'':displayPct(r.counted,r.done)+'% in';
  const label=div('watch-state26'+(r.win?' declared26':''),flexText(state,'center'));
  if(r.win){label.style.setProperty('--party',tone(r.win,r.party));label.prepend(tick())}
  title.replaceChildren(flexText(text,'side-title26'),label);
  body.append(box);
 }
 const manage=button('watch-manage26','Manage races to watch',()=>a.panel('watch'),flexText('Edit list','center'));
 const more=button('watch-manage26','Browse race calls',()=>a.panel('calls','all'),flexText('Race calls','center'));
 body.append(div('watch-actions26',manage,more));
 const count=Math.min(6,Math.floor((v.H-126-60-47-104*watch.length)/74));
 if(calls.length&&count>0){
  const feed=div('call-tail26',button('duo-label26','Browse latest calls',()=>a.panel('calls','all'),flexText('Latest calls','side-title26')));
  for(const {r,label}of calls.slice(0,count)){
   const line=button('watch-called26',caption(r)+' • '+r.win.name+' • '+label,()=>a.choose(r),
    div('watch-tag26',flexText(caption(r),'watch-tag-title26'),flexText(label,'watch-time26')),
    div('watch-check26',tick(),flexText(r.win.last,'center')));
   line.style.setProperty('--party',tone(r.win,r.party));feed.append(line);
  }
  body.append(feed);
 }
 return div('pack26',head,body);
}
module.exports={watching,updateWatch,caption,callEntries,picks,watchBoard26};
