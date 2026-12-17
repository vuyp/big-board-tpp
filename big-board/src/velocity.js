'use strict';
const {trend,scaleVotes}=require('./pulse');
const {sideHeading,shortOffice,asMargin}=require('./raceview');
const {div,span,svg,button,flexText,fmt,clip,add,icon}=require('./ui');
const {names,shortCounty}=require('./names');
const {clock,displayPct}=require('./results');
const {tone,digits,printRace}=require('./look');
const {amounts,leftIn,onAir}=require('./outstanding');

// Use observed counts, including the previous presidential contest where available.
function options(v){
 const r=v.race;
 if(!r||r.november||v.overview||r.rankedRound||!v.frame.settings.countAt||r.cs.length<2)return [];
 const choices=[r];
 const historical=pace24(v);
 if(historical)choices.push(historical);
 if(v.frame.settings.replay&&!v.frame.settings.runoff&&v.frame.settings.reference&&r.ref&&!r.redrawn){
  const bank=require('../data/paceRace24.json');
  // District numbers are scoped to the old plan. The compact file has
  // no House rows in states where any district was redrawn.
  const prior=r.type==='usHouse'?[r.ref]:['SEN-'+r.state,'GOV-'+r.state];
  for(const key of prior.sort((x,y)=>+(y===r.ref)-+(x===r.ref))){
   const values=bank[key];
   if(!values)continue;
   const [denominator,observations]=values;
   const type=key.startsWith('GOV-')?'governor':key.startsWith('SEN-')?'usSenate':'usHouse';
   choices.push({id:'ap24:'+key,place:names[r.state]+(type==='usHouse'?' '+printRace(r):''),year:2024,prior:true,type,
    title:'2024 '+shortOffice(type),source:'AP',start:observations[0][0]/36,until:1000,denominator,data:observations});
  }
 }
 if(!historical&&v.frame.settings.priorPace)choices.push(...v.frame.settings.priorPace(r));
 for(const t of ['usSenate','governor','president','attorneyGeneral','secretaryOfState']){
  const x=v.frame.groups.get(t)?.find(q=>q.id!==r.id&&q.state===r.state&&!q.rankedRound&&q.cs.length>1&&q.total&&q.party===r.party);
  if(x)choices.push(x);
 }
 return choices;
}
const timeLabel=(time,base)=>clock(time,base).replace(' ET','').replace(':00','').replace(' ','');
// Comparison built from the MIT Election Lab state series. It is measured
// from 6 pm ET on the corresponding election day and never used as a forecast.
// Do not carry it into a user's own campaign, even in the year 2026.
function pace24(v,area=null){
 if(!(v.frame.settings.replay||v.frame.settings.simulator?.timed)||v.race.district!=null&&(!area||v.stateRaces?.length!==1)||v.race.party)return null;
 if(area&&(!area.fips||area.unmapped||area.combined))return null;
 const data=area?require('../data/paceLocal24.json')[area.fips]:require('../data/pace24.json')[v.race.state];
 if(!data)return null;
 return {id:'medsl:2024'+(area?':'+area.fips:''),place:area?.name||null,year:2024,prior:true,type:'president',start:Math.max(0,data[0][0]/.6),title:'2024 President',data};
}
function earlier(p,until){
 if(!p?.prior)return null;
 const top=p.denominator||p.data.at(-1)[3],points=[];
 for(const [minute,d,r,n] of p.data){
  const t=Math.max(0,minute/(p.source==='AP'?36:.6)-(p.offset||0));if(t>until)break;
  if(n>0)points.push({m:100*(d-r)/n,y:n/top,n,i:d>r?0:r>d?1:-1,t});
 }
 return {points};
}
// A partial district can never stand in for an entire county. Use this
// jurisdiction's own reports and suppress the presidential line on splits.
function localSeries(v){
 const q=v.county&&v.locals?.get(v.county),f=v.frame,r=v.race;
 if(!q||!f.settings.trace||r.rankedRound||q.unmapped)return null;
 const rows=f.settings.trace(r,q);
 if(!rows||q.cs.some(c=>c.v!==(rows.at(-1)?.values?.[c.i]||0)))return null;
 const data=[],D=q.cs.find(c=>c.party==='D'),R=q.cs.find(c=>c.party==='R');
 for(const step of rows){
  const {values:s,t,counted}=step,n=s.reduce((a,b)=>a+b,0);
  if(n<=0||s.length!==q.cs.length||t>f.t+1e-6)continue;
  const m=D&&R?100*(s[D.i]-s[R.i])/n:0;
  let i=s.indexOf(Math.max(...s));
  if(i!==s.lastIndexOf(s[i]))i=-1;
  const y=Number.isFinite(counted)?clip(counted,0,1):0;
  const prev=data.at(-1);
  if(!prev||prev.n!==n||prev.m!==m||prev.y!==y)data.push({t:Math.max(t,prev?.t||0),m,y,n,i,unknown:!y&&!!n});
 }
 const p={...q,id:r.id+'/'+q.id,timeline:data,district:r.district,party:r.party,start:r.start,state:r.state,type:r.type};
 if(p.timeline.length&&p.timeline.at(-1).n!==p.total)return null;
 return p;
}
const isTwoParty=r=>r&&!r.party&&['D','R'].every(p=>r.cs.filter(c=>c.party===p).length===1);
function canLean(r,other){
 return !!isTwoParty(r)&&(!other||other.prior||isTwoParty(other));
}
// A rising time axis keeps long batches horizontal. Only observed data are
// plotted for the current race. After 4 am the axis changes to discrete
// observation times, with dates substituting for hour ticks as needed.
function graph(v,r,comp,lean=canLean(r,comp)){
 const f=v.frame,first=r.timeline?{points:r.timeline}:trend(f,r);
 const onCamera=!!(v.reading?.call&&!r.timeline&&!v.county&&r.ref===v.reading.seat);
 const called=onCamera?v.reading.call!=='lean':!!r.win;
 const points=first?.points||[];
 const earliest=Math.min(f.t,r.start||0,comp?.start??Infinity,points[0]?.t??Infinity);
 const lo=Math.max(0,Math.floor((earliest+f.base)/50)*50-f.base);
 const at=r.timeline||onCamera?null:f.settings.callAt?.(r);
 const model=f.settings.simulator?.timed;
 const late=model?f.t>1000:f.settings.replay&&!f.settings.runoff&&f.settings.step>40;
 const post=late?model?f.settings.marks.filter((q,i,all)=>q>1000&&(!all[i+1]||f.settings.nightDate(q)!==f.settings.nightDate(all[i+1]))):f.settings.marks.slice(41):[];
 const maxTime=late?f.t:Math.max(lo+400,Math.ceil((f.t+f.base)/100)*100-f.base);
 const top=late?1000+post.length*95:maxTime;
 const span=Math.max(100,top-lo);
 const other=comp?.prior?earlier(comp,maxTime):comp&&trend(f,comp);
 const reference=other?.points||[];
 const absolute=!lean&&points.length>0&&(r.unknownPct||[...points,...reference].some(p=>p.unknown));
 const maxVotes=absolute?[...points,...reference].reduce((n,p)=>Math.max(n,p.n),1):1;
 const quantum=10**Math.max(0,Math.floor(Math.log10(maxVotes))-1);
 const voteRange=4*quantum*Math.ceil(maxVotes/(4*quantum));
 const peak=lean?[...points,...reference].reduce((a,b)=>Math.max(a,Math.abs(b.m)),40):100;
 const range=lean?Math.min(100,Math.ceil(peak/20)*20):100;
 const [lx,ty,rx,by]=[68,31,442,287];
 const x=q=>lx+(rx-lx)*clip(lean?.5-q.m/(2*range):absolute?q.n/voteRange:q.y,0,1);
 const warp=t=>{
  if(!late||t<=1000)return t;
  let before=1000;
  for(let i=0;i<post.length;i++){
   if(t<=post[i])return 1000+95*(i+(t-before)/(post[i]-before));
   before=post[i];
  }
  return top;
 };
 const y=t=>by-(by-ty)*clip((warp(t)-lo)/span,0,1);
 const line=(x1,y1,x2,y2,c,w,d)=>svg('line',{x1,x2,y1,y2,stroke:c,'stroke-width':w,'stroke-dasharray':d?'3 5':null});
 const text=(xx,yy,txt,anchor='middle',col='#f8f9fa',sz=18)=>svg('text',{x:xx,y:yy,'text-anchor':anchor,fill:col,'font-size':sz,'font-weight':700,'font-family':'BBCond, sans-serif'},txt);
 const box=(xx,yy,w,h,c)=>svg('rect',{x:xx,y:yy,width:w,height:h,fill:c});
 const title=(lean?'Democratic and Republican margin':absolute?'Votes reported':'Share of the count')+' by time, Eastern. '+(points.length?(r.unknownPct?fmt(r.total)+' reported':displayPct(r.counted,r.done)+'% reported'):'Awaiting returns')+(called?' • Called'+(at!=null?' by '+clock(at,f.base):''):'')+
  (comp?.campaign?' • Gray shows '+comp.title+' in '+(comp.place||names[r.state])+' from this campaign, against the completed count.':comp?.source==='AP'?' • Gray shows '+comp.title+' in '+comp.place+' from AP reports, 6 PM to 4 AM eastern, relative to the final AP total.':comp?.prior?' • Gray shows 2024 President in '+(comp.place||names[r.state])+' from MIT Election Lab'+(absolute||lean?'.':', relative to the last observed total.'):comp?' • Gray shows '+shortOffice(comp.type)+'.':'');
 const plot=svg('svg',{viewBox:'0 0 456 303',class:'velocity-chart26',role:'img','aria-label':title},svg('title',{},title));
 const mid=(lx+rx)/2;
 if(lean){
  plot.append(box(lx,ty,mid-lx,by-ty,'#123152'),box(mid,ty,rx-mid,by-ty,'#342932'));
 }
 for(let i=0;i<5;i++){
  const xx=lx+(rx-lx)*i/4;
  const label=lean?i===2?'0':(i<2?'D+':'R+')+(Math.abs(2-i)*range/2):absolute?scaleVotes(i*voteRange/4):i*25+'%';
  plot.append(line(xx,ty,xx,by,i===2?'#b1b8c3':'#647185',i===2?1.6:1.1,i!==2),
    text(xx,22,label,i===4?'end':i===0?'start':'middle'));
 }
 const unit=span>1200?200:100;
 let prior=by+40;
 const labelTime=(t,txt,bright=false)=>{
  const yy=y(t);
  if(prior-yy<19)return;
  plot.append(line(lx,yy,rx,yy,bright?'#ebe1c2':'#677487',1,false),
    text(lx-7,yy+6,txt,'end',bright?'#ffcd42':'#fff',txt.length>5?15:18));prior=yy;
 };
 for(let t=lo;t<=(late?1000:maxTime);t+=(t+f.base)%100===0?unit:50){
  if(late&&t!==1000&&1000-t<100)continue;
  labelTime(t,timeLabel(t,f.base),t===1000&&late);
 }
 for(let i=0;i<post.length;i++){
  if(i+1<post.length&&f.settings.nightDate(post[i])===f.settings.nightDate(post[i+1]))continue;
  labelTime(post[i],f.settings.nightDate(post[i]),true);
 }
 const reach=chart=>chart?.filter(p=>p.t<=maxTime&&Number.isFinite(p.m)&&Number.isFinite(p.y))||[];
 function curve(row,input,gray){
  const data=reach(input);
  if(!data.length)return;
  const chunks=[];
  let last=null;
  for(const p of data){
   const c=gray?null:row.cs.find(c=>c.i===p.i);
   const col=gray?'#b7c0c9':!c?'#dddfe2':c.party==='D'&&!row.party?'#309df5':c.party==='R'&&!row.party?'#fa554a':tone(c,row.party);
   const xx=x(p).toFixed(2),yy=y(p.t).toFixed(2);
   // No invented starting margin. A vertical segment means that the
   // previous tally stayed on screen until another actual report.
   let d=last?'V'+yy+'H'+xx:lean?'M'+xx+' '+yy:'M'+lx+' '+y(Math.max(lo,Math.min(row.start||0,p.t)))+'V'+yy+'H'+xx;
   if(chunks.at(-1)?.col===col)chunks.at(-1).d+=d;
   else chunks.push({d:(last?'M'+x(last).toFixed(2)+' '+y(last.t).toFixed(2):'')+d,col});
   last=p;
  }
  const end=row.prior?Math.min(maxTime,row.until??Infinity):row.done?last.t:f.t;
  chunks.at(-1).d+='V'+y(end).toFixed(2);
  const group=svg('g',{opacity:gray?.66:1});
  for(const e of chunks)group.append(svg('path',{d:e.d,stroke:e.col,'stroke-width':gray?3.1:4.8,fill:'none','stroke-linejoin':'round','stroke-linecap':'round'}));
  plot.append(group);
  if(!gray)plot.append(svg('circle',{cx:x(last),cy:y(end),r:7.3,fill:'#fff',stroke:'#bdc4cb','stroke-width':2.1}));
 }
 if(reference.length)curve(comp,reference,true);
 const call=Number.isFinite(at)&&at>=lo&&at<=f.t;
 if(points.length){
  const yy=y(r.done?points.at(-1).t:f.t);
  plot.append(line(lx,yy,rx,yy,'#c6cbd2',1.2,true));
 }
 curve(r,points,false);
 if(called||points.length){
  const tt=call?at:r.done?points.at(-1)?.t??f.t:f.t;
  const labelTime=tt>1000&&late?f.settings.nightDate(tt):f.settings.replay?f.settings.nightClock(tt).replace(' ET','').replace(' ',''):timeLabel(tt,f.base);
  const yy=call||points.length?y(tt):ty;
  const label=svg('g',{class:called?'called-at26':'read-at26'});
  if(call)label.append(line(lx,yy,rx,yy,'#ffcb29',2.1));
  const txt=called?(!onCamera&&r.firstCall?'Called by':'Called')+(call?' '+labelTime:''):labelTime;
  const width=txt.length*9.15+15;
  const y0=clip(yy-12,ty,by-24);
  const start=points.length&&x(points.at(-1))<mid?rx-width:lx;
  label.append(box(start,y0,width,24,called?'#ffcf36':'#d6dce5'),
    text(start+width/2,y0+18,txt,'middle','#172131',17));
  plot.append(label);
 }
 if(!points.length)plot.append(text(mid,(by+ty)/2,'Awaiting returns','middle','#f7f9ff',27));
 return plot;
}
function velocityBoard(v,a,change){
 const f=v.frame,local=localSeries(v);
 const here=!!local&&!a.session.paceWide;
 const r=here?local:v.race;
 const primary=r.type==='usHouse'?'House '+printRace(r):shortOffice(r.type)+(here?' '+r.state:'');
 const title=sideHeading(v,primary,here?shortCounty(local.name):names[r.state],change);
 const all=here?[local,pace24(v,local),...(f.settings.priorPace?.(v.race,v.locals.get(v.county))||[])].filter(Boolean):options(v);
 const id=a.session.compared?.[r.id];
 const comp=id==='none'?null:all.slice(1).find(c=>c.id===id)||all[1];
 const next=()=>{
  const ix=comp?all.indexOf(comp):0;
  const q=all[ix+1];
  if(!a.session.compared)a.session.compared={};
  a.session.compared[r.id]=q?.id||'none';
  a.render();
 };
 const both=canLean(r,comp);
 const lean=both&&a.session.chart!=='count';
 const label=comp?'vs '+(comp.title||shortOffice(comp.type)):f.settings.replay&&!f.settings.runoff&&f.settings.step>40?f.settings.nightDate(f.t):clock(f.t,f.base);
 const bar=button('pace-title26',comp?.campaign?'Compare with '+comp.title+' • This campaign • Click to cycle':comp?.source==='AP'?comp.title+' • AP observed totals through 4 AM • Click to cycle':comp?.prior?'Compare with 2024 President • MIT Election Lab • Click to cycle':all.length>1?'Cycle same-state comparisons':'Election night • Eastern time',next,flexText('Vote velocity','pace-cap26'),flexText(label,'pace-comp26'));
 const heads=div('pace-share26');
 for(const c of (r.total?r.sorted:r.cs).slice(0,2)){
  const btn=button('pace-choice26',c.name,()=>a.panel('stats'),flexText(c.last,'pace-cand26 center'),flexText(r.total?digits(c.v,r.total)+'%':'—','pace-n26 center'));
  btn.style.setProperty('--party',tone(c,r.party));heads.append(btn);
 }
 const setChart=k=>{a.session.chart=k;a.render()};
 const tools=div('pace-sub26');
 if(both){
  const tab=(k,label,on)=>{
   const item=button('pace-tab26'+(on?' live26':''),'Show '+label,()=>setChart(k),label);
   item.setAttribute('aria-pressed',on);return item;
  };
  tools.append(tab('lean','Partisan lean',lean),tab('count','Count',!lean));
 }else tools.append(button('pace-tab26 live26','Cycle the comparison trace',next,'Vote count progression'));
 if(local){
  const wider=r.district?'District':'State';
  const nearby=local.region==='Town'?'Town':local.region==='District'?'Area':'Local';
  const pick=button('pace-tab26 pace-zone26','Change plot to '+(here?wider:nearby),()=>{a.session.paceWide=here;a.render()},
   flexText(here?wider:nearby,'center'),icon('right',14,3));
  tools.append(pick);
 }
 if(f.settings.replay&&!f.settings.runoff&&f.settings.step>40&&!local)tools.append(span('pace-scale26','After 4am by report'));
 const board=div('pack26 pace26',title,bar,heads,tools,graph(v,r,comp,lean));
 const z=v.locals.size?amounts({...v,districtView:null,picked:v.county}):null;
 const out=leftIn(v.race);
 const showTotal=v.race.done||!!z?.complete||f.settings.replay&&!z?.projected;
 const more=button('pace-bottom26',showTotal?'Reported vote • E':'Outstanding vote • E',()=>v.locals.size?a.remaining():a.panel('stats'),flexText(showTotal?'Counted':'Still to come','coming26'),
  flexText(showTotal?'Reported votes':'Est. votes outstanding','pace-type26'));
 const rows=div('scroll26 pace-rows26');
 if(z){
  const seen=!here&&!v.county&&v.reading?.velocity;
  const list=[...z.data.values()].map(q=>seen&&seen[q.id]?{...q,value:seen[q.id],observed:true}:q).filter(q=>q.value).sort((a,b)=>b.value-a.value||a.x.name.localeCompare(b.x.name));
  for(const p of list){
   const place=p.x;
   const go=()=>v.county===p.id?a.unpick():a.choose(v.race,p.id);
   const tile=button('quantity-line26'+(v.county===p.id?' hit26':''),(p.observed?'NBC • '+v.reading.position+' • ':'')+place.name+' • '+fmt(p.value)+(z.complete?' reported':' estimated left'),go,
    flexText(shortCounty(place.name).replace(/ Co$/i,''),'q-place26'),flexText(onAir(p.value,!z.complete),'q-votes26'));
   tile.style.setProperty('--party',tone(place.lead,v.party));tile.dataset.place=p.id;if(p.observed)tile.dataset.receipt='NBC';rows.append(tile);
  }
 }
 if(!rows.childNodes.length){
  rows.append(button('pace-only26','Race statistics',()=>a.panel('stats'),flexText(r.district?'District '+r.district:names[r.state],'pace-place26'),flexText(showTotal?fmt(r.total):out?fmt(out):'—','pace-fig26')));
  if(comp)rows.append(div('pace-aside26',flexText(comp.title||shortOffice(comp.type),'pace-place26'),flexText(comp.campaign?'Campaign':comp.source==='AP'?'AP':comp.prior?'MIT Election Lab':comp.unknownPct?fmt(comp.total):displayPct(comp.counted,comp.done)+'% in','pace-fig26')));
 }
 board.append(more,rows);
 return board;
}
module.exports={velocityBoard,options,graph,canLean,pace24,earlier,localSeries};
