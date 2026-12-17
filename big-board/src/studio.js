'use strict';
const {watchBoard26}=require('./watch');
const {locate,anchor}=require('./anchor');
const {onAirClosing}=require('./closing');
const {leans}=require('./lean');
const {names,office}=require('./names');
const {clock,displayPct}=require('./results');
const {div,button,span,svg,add,icon,peacock,flexText,fitAll,clip,fmt}=require('./ui');
const {flag,tick,tone,digits,hue}=require('./look');
const {shortOffice,nationalCompanion,stateCompanion,houseNumbers,selectWatch}=require('./raceview');
const {model,forecast}=require('./scoreboard');
const {methodReport,methodsBoard}=require('./methods');
const {pollSide,monitorAvailable}=require('./pollboard');
const {placeBoard,profile}=require('./place');
const {links:districtLinks,crossingBoard}=require('./crossings');
const {projection,featureSlide,slateSlots,flagBox,corner}=require('./projections');
const {ticket,stripItem}=require('./camera26');
const {interest}=require('./interest');
const {rotation}=require('./rotation');
const {watchBoard,countMonitor}=require('./monitors');
const {velocityBoard,options:velocityOptions}=require('./velocity');
const {pulseBoard,batchReader}=require('./pulse');
const {batchBoard,canInspect}=require('./returns');
const {mathBoard,eligible:canCalculate}=require('./math');
function camLogo(){
 return div('kornacki26',flag(),span('word26','Kornacki'),span('cam26','Cam'));
}
// The stream used a woven, pale flag pattern. This tile is all geometry.
function weave(){
 const bg=svg('svg',{class:'weave26',viewBox:'0 0 1900 112',preserveAspectRatio:'xMidYMid slice','aria-hidden':'true'});
 const tile=svg('pattern',{id:'weave26',width:432,height:144,patternUnits:'userSpaceOnUse'});
 const grid=['h','v','d','s','h','r','v','s','d','v','v','h','d','h','s','v','h','r','s','v','r','d','v','d','r','v','s','d','h','v','d','s','h','v','d','s','h','v','s','r','v','d','v','r','h','h','s','r'];
 for(let i=0;i<grid.length;i++){
  const x=36*(i%12),y=36*Math.floor(i/12);
  const g=svg('g',{transform:'translate('+x+' '+y+')'});
  if(grid[i]==='s'){
   g.append(svg('path',{d:'M18 4l3.6 10H33l-9.1 6.4 3.4 10.3L18 24.4l-9.3 6.3 3.4-10.3L3 14h11.4Z',fill:'#fff',opacity:.63}));
  }else if(grid[i]==='h'||grid[i]==='v'){
   const group=svg('g',grid[i]==='v'?{transform:'rotate(90 18 18)'}:{});
   for(let j=0;j<5;j++)group.append(svg('rect',{x:1,y:2+7*j,width:34,height:3.5,fill:'#fff',opacity:.74}));
   g.append(group);
  }else{
   const group=svg('g',grid[i]==='d'?{transform:'translate(36 0) scale(-1 1)'}:{});
   for(let j=4;j<70;j+=9){
    const x1=Math.max(1,j-35),y1=Math.min(35,j-1);
    group.append(svg('path',{d:'M'+x1+' '+y1+'L'+y1+' '+x1,stroke:'#fff','stroke-width':3.3,opacity:.73}));
   }
   g.append(group);
  }
  tile.append(g);
 }
 bg.append(svg('defs',{},tile),svg('rect',{width:'100%',height:'100%',fill:'url(#weave26)'}));
 return bg;
}
function topBand(v,a){
 return div('stripe26',weave(),button('cam-logo26','Board gallery • G',()=>a.panel('gallery'),camLogo()),
  button('cam-news26','Single screen • D',a.dual,peacock(),span('','NBC NEWS')));
}
function deskTag(v,a,air=null){
 if(air?.bug)return corner(a,air.bug,'D','NBC '+air.position);
 if(v.frame.settings.simulator){
  const f=v.frame,info=f.settings.simulator;
  const label=info.done?info.primary?'Primary results':'Final results':clock(f.t);
  return button('cam-info26 historic26 sim-tag26',info.done?'Explore voter groups • Shift+E':'Simulator playback • T',()=>a.panel(info.done?'voters':'clock'),
   div('byline26',flexText(label,'center')),div('tag-bottom26',div('full-data26',
    flexText('Simulator','center'),flexText(info.done?'Vote by party':f.settings.nightDate(f.t)+' • Model','center')),div('stamp26',flag())));
 }
 if(v.frame.settings.replay){
  const f=v.frame;
  return button('cam-info26 historic26',f.settings.date+' • Replay controls • T',a.replay.go,
   div('byline26',flexText(f.settings.nightClock(f.t),'center')),div('tag-bottom26',
    div('full-data26',flexText(f.settings.nightDate(f.t)+' • Replay','center'),flexText(air&&!air.publicPair?'NBC • '+air.position:f.settings.preRoll?'Before polls close':v.race?.department?'PA Dept. of State':'civicAPI','center')),
    div('stamp26',flag(),span('','26'))));
 }
 if(v.frame.settings.review){
  const f=v.frame;
  return button('cam-info26 review-info26','Earlier count • Return to live • End',a.review.finish,
   div('byline26',flexText(clock(f.t,f.base),'center')),div('tag-bottom26',
    div('full-data26',flexText('Earlier count','center'),flexText('Back to live','center')),
    div('stamp26',flag(),span('',String(f.year).slice(-2)))));
 }
 const closing=onAirClosing(v.frame);
 if(closing){
  const [n,ampm]=closing.label.split(' '),number=n.replace(/:00$/,'');
  const label='Poll closings • '+closing.label+' • '+closing.states.map(q=>q.state).join(', ');
  const clockFace=div('closing-number26',flexText(number,'closing-time26 center'),div('closing-period26',span('',ampm),span('','ET')));
  if(number.includes(':'))clockFace.classList.add('halfhour26');
  return button('cam-info26 closing26',label,()=>a.panel('clock'),flexText('Poll closings','closing-label26 center'),clockFace);
 }
 const y=String(v.frame.year),arch=v.frame.mode==='archive',us=v.frame.settings.reference;
 if(arch&&us&&v.frame.settings.midterms)return button('cam-info26 desk-brand26','Decision '+y+' • Choose an election year',()=>a.panel('years'),flag(),div('desk-logo26',span('','Decision'),span('',y)));
 const watch=button('cam-info26',arch?'Choose an election year':'Time and playback • T',arch?()=>a.panel('years'):()=>a.controls(4800),
  div('byline26',flexText(arch?us?'Election results':'Campaign archive':clock(v.frame.t,v.frame.base),'center')),
  div('tag-bottom26 decision-id26',flag(),div('desk-logo26',span('','Decision'),span('',y))));
 return watch;
}
function nationalStripe(v,a){
 const {frame:f}=v,tot=houseNumbers(v.races,f.hold),row=div('score-crawl26');
 const label=div('label-crawl26',flexText(tot.full?'Balance of power':'Ballot results','center'),flexText(office(v.type),'center large26'),flexText(tot.uncalled+' uncalled','center tiny26'));
 row.append(label);
 for(const p of ['D','R','I']){
  if(p==='I'&&!tot.I)continue;
  const cell=button('stat-crawl26',office(v.type)+' totals',()=>v.wall?a.score(v.type):a.panel('stats'),p===tot.control?tick():null,flexText(p==='D'?'Democrats':p==='R'?'Republicans':'Others','bigparty26'),span('total-crawl26',tot[p]));
  cell.style.setProperty('--party',hue[p]);row.append(cell);
 }
 return row;
}
function tickerName(c,css){
 const last=c.last||c.name,match=last&&c.name!==last&&c.name.endsWith(last)&&c.name[c.name.length-last.length-1]===' ';
 const line=flexText('',css);
 if(match)line.firstChild.replaceChildren(span('first-in26',c.name.slice(0,-last.length)),span('last-in26',last));
 else line.firstChild.textContent=c.name;
 return line;
}
function winnerStrip(v,a,r,left){
 const seat=button('result-call26','Open '+r.win.name+' result',()=>a.choose(r));
 seat.style.setProperty('--party',tone(r.win,r.party));
 const mark=div('winner-title26',span('',v.frame.mode==='archive'||v.frame.settings.simulator?.done||r.november?'Winner':'Projected winner'));
 if(r.gain)mark.append(span('plusflip26','+Flip'));
 const check=div('call-name26',tick(),tickerName(r.win,'large-name26'));
 seat.append(div('winner-photo26',a.face(r.win)),div('winner-card26',mark,check));
 const meter=div('proj-meter26',span('proj-progress26'));
 meter.firstChild.style.width=clip((r.done?1:r.counted)*100,0,100)+'%';
 const count=r.callOnly?div('proj-count26',span('','Called'),span('',v.frame.settings.nightClock(r.calledAt).replace(' ET',''))):div('proj-count26',span('',r.unknownPct?'Votes counted':displayPct(r.counted,r.done)+'% in'),r.unknownPct?span('',fmt(r.total)):meter);
 left.querySelector('.called-crawl26')?.replaceWith(count);
 return seat;
}
function lowerThird(v,a,slot){
 const {frame:f}=v;
 const wrap=div('crawl26'),track=div('crawler26'),body=div('crawl-base26');
 const note=v.wallShot||v.reading;
 const follow=!slot.id&&!slot.slate&&!slot.control&&!slot.nation;
 let air=follow&&note&&(note.quick&&v.race?.ref===note.focus||note.strip||note.winnerStrip||note.pairStrip||note.control||!v.county&&note.figures)?note:null;
 if(air){
  if(air.control)slot={control:air.control};
  if(air.winnerStrip||air.pairStrip){
   const r=f.races.find(r=>r.ref===(air.winnerStrip||air.pairStrip));
   if(r&&(r.win||air.pairStrip))slot={type:r.type,id:r.id,winner:!!air.winnerStrip};else air=null;
  }
  if(air)track.dataset.reading=air.key;
  if(slot.id)air={...air,position:'Replay',publicPair:true};
 }
 if(slot.control||slot.slate){
  const feature=featureSlide(v,a,slot);
  if(feature){track.append(feature);if(!(air?.control&&f.settings.replay)&&(f.settings.replay||f.settings.review||slot.slate))track.append(deskTag(v,a,air));wrap.append(track);return wrap}
 }
 const focus=v.overview?null:v.race||v.national;
 let r=slot.nation&&v.national?v.national:slot.id?f.groups.get(slot.type)?.find(q=>q.id===slot.id):focus;
 if(air?.strip)r=stripItem(v,air.strip)||r;
 else if(air&&!slot.id&&(air.quick||air.figures))r=ticket(r,air.quick||air);
 const type=r?.type||v.type;
 const stats=()=>{
  if(r===v.national&&v.state){a.showNational('president');if(slot.nation==='popular')a.togglePopular();return}
  if(v.wall&&r?.state)a.choose(r);
  else if(focus===r||focus?.id===r.id||!r.state)a.panel('stats');
  else a.choose(r);
 };
 if(!r&&!v.primary&&['usSenate','usHouse'].includes(type)){
  body.append(nationalStripe(v,a));
 }else{
  if(!r)r=selectWatch(v.races,v)[0];
  if(!r)return wrap;
  const nationwide=!!r.byEV&&!r.state;
  const ev=nationwide&&(slot.nation?slot.nation==='ev':!v.popular);
  const label=nationwide?(ev?'Electoral Vote':'Popular Vote'):r.state&&names[r.state]?names[r.state]+(r.type==='usHouse'?(r.ref?.endsWith('-AL')?' AL':' CD '+r.district):r.district!=null?' '+r.district:''):'National';
  const leaning=r.airLean||leans(v,r);
  const labelStatus=nationwide&&!ev?(r.done?'Final count':'Nationwide'):ev&&!r.win?r.threshold+' to win':r.interrupted?'No new report':r.rcv&&v.frame.settings.midterms?'First choices':r.multi?'Winners':r.status==='runoff'?'Runoff':r.advancing?.length?r.advancing.length+' advance':r.win?r.unopposed?'Unopposed':f.mode==='archive'||f.settings.simulator?.done||r.november?'Winner':'Projected winner':r.withdrawn?'Withdrawn':r.status==='close'?'Too close to call':r.status==='recount'?'Recount':r.status==='national'?'Popular vote':r.rankedRound?'Round '+r.rankedRound:r.status==='tabulation'?'Tabulating':!r.total?'Awaiting results':r.done?'Count complete':leaning?'Lean':f.settings.replay?'Not yet called':'Too early to call';
  const banner=flexText(labelStatus,'center');
  const left=button('label-crawl26',r.state?'Open '+label:v.state?'Open '+label:v.popular?'Show the electoral vote':'Show the popular vote',()=>r.state?a.choose(r):v.state?stats():a.togglePopular(),
   shortOffice(type).length<=10?flagBox(shortOffice(type),!!r.win):div('crawl-office26',flexText(shortOffice(type),'center')),flexText(label,'center large26'),
   div('called-crawl26',r.unknownPct?null:div('pct-in26',displayPct(r.counted,r.done)+'% in'),banner));
  if(nationwide)body.dataset.nation=ev?'ev':'popular';
  const active=r.win&&(!nationwide||ev)?tone(r.win,r.party):null;
  if(active){
   left.style.setProperty('--party',active);left.classList.add('label-win26');
  }else left.classList.add('label-open26');
  if(leaning)left.classList.add('lean-crawl26');
  body.dataset.race=r.id||'us';
  body.append(left);
  if(r.win&&r.state&&!r.multi&&(slot.winner||r.callOnly||r.cs.length===1)&&!r.unopposed){
   body.classList.add('called-strip26');
   body.append(winnerStrip(v,a,r,left));
  }else{
   const list=(ev?r.byEV:r.total?r.sorted:r.cs).slice(0,2);
   if(r.win&&(!nationwide||ev)&&!list.some(q=>q.i===r.win.i))list[1]=r.win;
   for(const c of list){
    const projected=(!nationwide||ev)&&(c.i===r.win?.i||r.multi?.includes(c.i)||r.advancing?.includes(c.i));
    const score=button('slot26'+(projected?' topchoice':''),c.name+' • View the count',stats);
    score.style.setProperty('--party',tone(c,r.party));
    const face=div('crawl-face26',a.face(c));
    const values=div('value-crawl26');
    const detail=div('number-crawl26');
    const crumb=c.inc?'Incumbent':'';
    if(ev){
     add(detail,projected?tick():null,div('share-crawl26',span('',fmt(c.ev)),span('dec26 ev-unit26','EV')),
       div('votes-crawl26',flexText(r.total?digits(c.v,r.total)+'%':'Awaiting','vote-amount26'),flexText(r.total?fmt(c.v):'Returns')));
    }else if(r.total){
     add(detail,projected?tick():null,div('share-crawl26',span('',c.airPct??digits(c.v,r.total)),span('dec26','%')),
      div('votes-crawl26',flexText(fmt(c.v),'vote-amount26'),nationwide?span('',fmt(c.ev)+' EV'):projected&&r.gain?span('flip-crawl26','+Flip'):crumb?span('','Incumbent'):null));
    }else detail.append(flexText(r.unopposed?'Unopposed':crumb||'Awaiting returns','precount26'));
    values.append(tickerName(c,'name-crawl26'),detail);
    score.append(face,values);body.append(score);
   }
  }
 }
 track.append(body,deskTag(v,a,air));wrap.append(track);
 return wrap;
}
// Rotate complete static result slates. Keep a race by id, not array
// position, so that a lead change updates the currently visible pair.
function ticker(foot){
 let ctx=null,index=0,item={},selection='',timer=0,turns=0,book=[],prior=new Map(),news=[];
 const controls=div('crawl-controls26'),tray=div('crawl-tray26');
 const back=button('crawl-control26','Previous result • ,',()=>step(-1),icon('left',19,3));
 const hold=button('crawl-control26','Hold this result • K',()=>toggle());
 const next=button('crawl-control26','Next result • .',()=>step(1),icon('right',19,3));
 controls.append(back,hold,next);foot.append(tray,controls);
 function reset(){
  clearTimeout(timer);timer=0;ctx=null;selection='';item={};turns=0;index=0;book=[];news=[];prior.clear();
 }
 function itinerary(v){
  const r=v.overview?null:v.race;
  const pick=q=>({type:q.type,id:q.id,winner:!!q.win});
  const list=[{}];
  if(r?.state&&r.win&&!r.unopposed)list.push(pick(r));
  if(v.national&&!v.road&&v.type==='president'){
   if(r?.state)list.push({nation:'ev'});
   else list.push({nation:v.popular?'ev':'popular'});
  }
  const slates=slateSlots(v);
  if(slates.length)list.push(slates.shift());
  const control=projection(v.frame,v.type);
  if(control)list.push({control:v.type});
  const extra=v.watch?.filter(q=>q.id!==r?.id)||[];
  const watched=new Set(extra.map(q=>q.id));
  if(extra.length)list.push(...extra.map(pick));
  const pool=v.frame.settings.runoff?v.races.filter(r=>r.december):v.lists?.items?.length?v.lists.items:v.races;
  const subset=selectWatch(pool.filter(q=>q.id!==r?.id&&!watched.has(q.id)&&!q.unopposed&&q.cs.length>1),v).slice(0,24);
  const order=subset.slice().sort((q,p)=>Number(!!p.gain)-Number(!!q.gain)||Number(!!p.total)-Number(!!q.total));
  for(const [i,s] of order.entries()){
   if(i===2&&slates.length)list.push(slates.shift());
   if((i+1)%4===0)list.push({});
   list.push(pick(s));
  }
  if(slates.length)list.push(...slates);
  return list;
 }
 function refresh(){
  if(!ctx||foot.hidden)return;
  const {v,a}=ctx;
  tray.replaceChildren(lowerThird(v,a,item));fitAll(tray);
  const running=a.settings.crawl;
  if(hold.dataset.running!==String(running)){
   hold.dataset.running=String(running);hold.replaceChildren(icon(running?'pause':'play',19));
   hold.title=running?'Hold this result • K':'Rotate results • K';
   hold.setAttribute('aria-label',hold.title);
   hold.setAttribute('aria-pressed',String(!running));
  }
 }
 function schedule(){
  if(!ctx||foot.hidden||!ctx.a.settings.crawl||!ctx.a.settings.motion){clearTimeout(timer);timer=0;return}
  if(timer)return;
  timer=setTimeout(()=>{
   timer=0;
   if(ctx&&ctx.a.settings.crawl&&ctx.a.settings.motion&&document.visibilityState!=='hidden'&&!foot.matches(':hover')&&!tray.matches(':focus-within')&&ctx.a.play?.selected()!==1)step(1,true);
   schedule();
  },item.slate?20700:item.control?12000:item.winner?6800:8400);
 }
 function step(dir,automatic=false){
  if(!ctx||foot.hidden)return;
  const {v}=ctx;
  if(!book.length||!index)book=itinerary(v);
  if(automatic&&news.length&&turns%2===0){
   item=news.shift();
  }else{
   index=(index+dir+book.length)%book.length;
   item=book[index];
   if(item.id){
    const r=v.frame.groups.get(item.type)?.find(q=>q.id===item.id);
    item={...item,winner:!!r?.win};
   }
  }
  turns++;clearTimeout(timer);timer=0;
  refresh();schedule();
 }
 function toggle(){
  if(!ctx||foot.hidden)return;
  const a=ctx.a;
  clearTimeout(timer);timer=0;
  a.setSetting('crawl',!a.settings.crawl);
 }
 function update(v,a){
  if(foot.hidden){reset();return}
  const id=[v.wall||'',v.reading?.key||v.wallShot?.key||'',v.frame.year,v.frame.week,v.frame.mode,v.type,v.party,!!v.popular,v.overview?'':v.race?.id,v.state,v.lists?.page,!!v.frame.settings.runoff,v.watch?.map(r=>r.id).join('|')].join(':');
  if(id!==selection||ctx&&ctx.v.frame.t>v.frame.t){reset();selection=id}
  ctx={v,a};
  if(v.frame.mode!=='archive'){
   const reporting=v.watch?.length?[...v.races,...v.watch.filter(r=>r.type!==v.type)]:v.races;
   for(const q of reporting){
    if(prior.has(q.id)&&q.win&&prior.get(q.id)!==q.win.i&&!q.unopposed&&q.cs.length>1){
     news.push({id:q.id,type:q.type,winner:true,gain:q.gain,pinned:v.watch?.some(w=>w.id===q.id)});
    }
    prior.set(q.id,q.win?.i??-1);
   }
   if(!v.primary){
    for(const type of ['usSenate','usHouse']){
     const tag='result'+type,side=projection(v.frame,type)?.side||'';
     if(side&&prior.has(tag)&&prior.get(tag)!==side)news.unshift({control:type});
     prior.set(tag,side);
    }
   }
   news=[...news.filter(q=>q.control&&projection(v.frame,q.control)),...news.filter(q=>!q.control&&q.pinned),...news.filter(q=>!q.control&&!q.pinned).slice(-8).sort((x,y)=>Number(!!y.gain)-Number(!!x.gain))];
  }
  refresh();schedule();
 }
 return {update,step,toggle,reset};
}
function studio(host){
 let physical=null;
 const beside=div('side26'),top=div('cam-top26'),foot=div('cam-foot26');
 host.append(beside,top,foot);
 const pulse=batchReader(),crawl=ticker(foot),roll=rotation(beside);
 const menu=require('./companion').companion(host,beside,page=>{
  if(!current||!dual)return;
  if(held.active())held.choose(page);
  else{request=page;update(current.v,current.a,false,current.which)}
 });
 const held=anchor(beside,menu,()=>{if(current&&dual)update(current.v,current.a,false,current.which)});
 let canHold=null;
 let picked=false,dual=false,choice=0,scroll=0,last='',mode='',current=null,request='';
 function layout(w,h,settings){
  const stylish=settings.decision&&!settings.classic;
  dual=!!(stylish&&!settings.single&&w/h>=1.47&&w>=1020);
  let scale=Math.min(h/810,w/1260),W=Math.round(w/scale),H=Math.round(h/scale),x=0,y=0,outerW=W,outerH=H,showCam=false;
  if(dual){
   outerW=1902;outerH=Math.round(outerW*h/w);
   if(outerH<810){outerH=810;outerW=Math.round(810*w/h)}
   x=462;W=outerW-x;H=810;
   const spare=outerH-H;
   showCam=!settings.plain&&spare>130;
   if(showCam){
    y=Math.round(spare*.436);
    if(spare>300){H=outerH-300;y=124}
   }else{
    H=outerH;y=0;
   }
   scale=w/outerW;
  }
  const framed=dual&&settings.framed&&!settings.plain;
  let floor=null;
  let footH=outerH-(y+H),titleH=y,besideX=0;
  if(framed){
   if(!settings.floor&&!physical){physical=require('./set').makeSet();host.prepend(physical)}
   outerW=Math.max(2220,Math.round(1248*w/h));outerH=Math.round(outerW*h/w);
   const ext=outerH-1248;
   W=1440;H=810+Math.round(ext*.60);
   titleH=130+Math.round(ext*.059);y=174+Math.round(ext*.15);
   besideX=Math.round((outerW-2024)/2);
   x=besideX+584;
   footH=178+Math.round(ext*.072);scale=w/outerW;
   showCam=true;
   host.style.setProperty('--large-x',x+'px');
   host.style.setProperty('--small-x',besideX+'px');
   host.style.setProperty('--glass-top',y+'px');
   host.style.setProperty('--title-h26',titleH+'px');
   host.style.setProperty('--floor26',(outerH-y-H+10)+'px');
  }
  host.classList.toggle('framed26',!!framed);
  floor=require('./lens').setup(host,!!(framed&&settings.floor),outerW,outerH);
  if(floor){
   x=0;y=0;besideX=0;H=810;titleH=floor.top;footH=178;
  }
  if(physical)physical.hidden=!framed||!!floor;
  beside.style.left=besideX+'px';
  foot.style.top=floor?floor.foot+'px':framed?(y+H+6)+'px':'';
  Object.assign(host.style,{width:outerW+'px',height:outerH+'px',transform:'scale('+w/outerW+','+h/outerH+')'});
  host.style.setProperty('--display-h',H+'px');
  host.classList.toggle('dual26',dual);host.classList.toggle('program26',showCam);
  top.hidden=foot.hidden=!showCam;beside.hidden=!dual;
  beside.style.height=H+'px';beside.style.top=y+'px';menu.layout(besideX,y,H);
  top.style.height=titleH+'px';foot.style.height=footH+'px';
  return {W,H,x,y,scale,dual,glass:floor?.far.css};
 }
 function reset(stay=false){if(!stay)held.clear();canHold=null;menu.reset();roll.stop();crawl.reset();choice=0;last='';mode='';scroll=0;current=null;request='';pulse.reset()}
 function update(v,a,tickOnly,which){
  current={v,a,tickOnly,which};
  if(!dual){roll.stop();crawl.reset();return}
  const source=v;
  const suite=which==='scoreboard'?model(v,a):null;
  let open;
  const lines=which==='redistricting';
  if(which==='projection'){
   // The click-through, monitor and first lower-third card all refer to
   // the visible projection, even while paging away from a local result.
   const cue=a.wallItem(),type=cue?.type||v.type;
   const races=(v.frame.groups.get(type)||[]).filter(r=>!r.party);
   const race=cue?.r?.state?cue.r:null,state=race?.state||null;
   v={...v,type,wall:cue?.id||'pending',races,race,state,stateRaces:state?races.filter(r=>r.state===state):[],
    locals:new Map(),county:null,picked:null,sheet:false,lists:null,towns:false,volume:false,detail:false,
    national:cue?.nation?cue.r:null,party:null,overview:false,districtView:false,primary:false,road:null};
  }else if(lines){
   const races=v.frame.groups.get('usHouse'),race=races.find(r=>r.id===a.session.lines26?.focus);
   v={...v,races,race,county:null,state:null,national:null,party:null,overview:false,type:'usHouse',primary:false,road:null};
   open=a.lines;
  }else if(suite){
   const hit=suite.rows.find(r=>r.id===suite.state.focus);
   v={...v,reading:null,wallShot:suite.sourceShot,races:suite.rows,race:hit||null,county:null,state:null,national:null,party:null,overview:false,type:suite.source,primary:false,road:null};
   open=suite.open;
  }else if(which==='polling'&&v.frame.settings.nationalPoll){
   v=require('./voterkit').monitor(v,a.session.poll26?.region);
  }else if(which==='senate'&&v.frame.groups.get('usSenate')?.length){
   const key='usSenate';
   v={...v,races:v.frame.groups.get(key).filter(r=>!r.party),race:null,state:null,county:null,party:null,type:key,primary:false,national:null,overview:false,road:null};
  }
  const id=[lines?'old':v.wall||suite?.source||'',v.frame.year,v.type,v.party||'',v.state||'',!!v.road,!!v.sheet,!!v.selection].join(':');
  const changed=id!==last;
  if(changed){last=id;choice=0;picked=false}
  if(!top.hidden&&(!top.childElementCount||changed)){
   top.replaceChildren(topBand(v,a));fitAll(top);
  }
  canHold=locate(v)?v:null;
  if(held.active()){
   if(mode!=='anchor'){roll.stop();pulse.reset()}
   if(held.show(source,a,tickOnly)){
    last='';mode='anchor';request='';crawl.update(v,a);return;
   }
  }
  const senate=v.type==='usSenate'&&!v.primary;
  const counts=senate?houseNumbers(v.races,v.frame.hold):null;
  const canCount=v.state&&!v.overview&&!!v.locals.size&&(!v.districtView||v.detail);
  const pulseSource=v.type==='usHouse'&&v.frame.groups.has('usSenate')?v.frame.groups.get('usSenate'):v.races;
  const canPulse=!v.race?.november&&!!v.frame.settings.localSnapshot&&(canCount&&!v.race?.rankedRound||pulseSource.some(r=>r.hasCounties&&!r.rankedRound));
  const broadPulse=!v.primary&&!!v.frame.settings.localSnapshot&&v.frame.groups.get('usSenate')?.some(r=>!r.party&&r.hasCounties&&!r.rankedRound&&!r.november);
  const canTime=!!(v.state&&velocityOptions(v).length);
  const actual=!suite&&canInspect(v);
  const timeFirst=canTime&&(v.sheet||v.frame.settings.simulator?.timed);
  const available=lines?['interest']:[
   v.selection&&v.state&&(!which||['areaGroup','history','stats','layers','compare','views'].includes(which))?'selection':'',
   !v.state&&!v.primary&&v.type==='usHouse'&&v.frame.mode!=='archive'&&!v.races.some(r=>r.total)?'interest':'',
   timeFirst?'velocity':'',
   v.state?'state':'',
   actual&&v.county?'releases':'',
   canCount?'count':'',
   v.state&&canPulse?'pulse':'',
   !timeFirst&&canTime?'velocity':'',
   actual&&!v.county?'releases':'',
   senate&&counts.total===100?'senate':'',
   'national',
   !suite&&!v.primary&&v.type==='usHouse'?'houseWatch':'',
   v.state&&v.frame.groups.get('usHouse')?.some(r=>r.redrawn&&!r.party)&&!v.primary?'interest':'',
   !v.state&&!v.primary&&v.type==='usHouse'&&(v.frame.mode==='archive'||v.races.some(r=>r.total))?'interest':'',
   !v.state&&canPulse?'pulse':'',
   broadPulse?'batches':'',
   !suite&&methodReport(v)?'methods':'',
   !suite&&monitorAvailable(v)?'survey':'',
   !suite&&districtLinks(v)?'crossings':'',
   !suite&&profile(v)?'place':'',
   !suite&&!v.road&&v.watch?.length?'watch':'',
   !lines&&!suite&&!v.wall&&which!=='math'&&canCalculate(v)?'math':''
  ].filter(Boolean);
  if(request&&available.includes(request)){choice=available.indexOf(request);picked=true}
  else if(menu.pin()&&available.includes(menu.pin())&&(changed||!available.includes(mode)||!picked)){choice=available.indexOf(menu.pin());picked=true}
  else if(changed&&mode==='math'&&available.includes('math')){choice=available.indexOf('math');picked=true}
  else if(changed&&mode==='watch'&&available.includes('watch')){choice=available.indexOf('watch');picked=true}
  else if(changed&&v.volume&&canCount)choice=available.indexOf(actual&&v.county?'releases':'count');
  else if(!changed&&!picked&&mode==='interest'&&!lines&&v.frame.mode!=='archive'&&v.races.some(r=>r.total))choice=0;
  else if(!changed&&mode&&available.includes(mode))choice=available.indexOf(mode);
  request='';
  const page=available[choice%available.length];
  const oldPane=beside.querySelector('.scroll26');
  if(!changed&&mode===page)scroll=oldPane?.scrollTop||0;else scroll=0;
  let anchor;
  if(page==='releases'&&scroll>5&&tickOnly&&oldPane){
   const top=oldPane.getBoundingClientRect().top;
   const prev=[...oldPane.querySelectorAll('[data-report]')].find(el=>el.getBoundingClientRect().bottom>top);
   if(prev)anchor=[prev.dataset.report,prev.getBoundingClientRect().top];
  }
  if((mode==='pulse'||mode==='batches')&&mode!==page)pulse.reset();
  mode=page;
  const change=()=>{
   if(available.length<2){
    if(lines)a.score('usHouse','redrawn');
    else if(suite)suite.goto(suite.state.page==='hour'?'all':'hour');
    else a.panel('races');
    return;
   }
   picked=true;choice=(choice+1)%available.length;request=available[choice];menu.remember(request);update(source,a,false,which);
  };
  const forecastable=page==='national'&&v.type==='usHouse'&&!v.primary;
  const estimate=forecastable?suite?.sourceShot?.estimate||forecast(suite||{source:v.type,f:v.frame,control:v.races.length===435,live:!v.frame.settings.reference&&v.frame.mode!=='archive'&&!v.frame.done}):null;
  const interestView=page==='interest'&&v.type!=='usHouse'?{...v,type:'usHouse',state:null,race:null,county:null,party:null,races:(v.frame.groups.get('usHouse')||[]).filter(r=>!r.party)}:v;
  const node=page==='selection'?require('./areaGroup').monitor(v,a,change):page==='interest'?interest(interestView,a,change,interestView===v?open:null,()=>{mode='';update(source,a,false,which)},lines):
   page==='watch'?watchBoard26(v,a,change):
   page==='survey'?pollSide(v,a,change):
   page==='methods'?methodsBoard(v,a,change):
   page==='crossings'?crossingBoard(v,a,change):
   page==='place'?placeBoard(v,a,change):
   page==='state'?stateCompanion(v,a,change):
   page==='math'?mathBoard(v,a,change)||stateCompanion(v,a,change):
   page==='releases'?batchBoard(v,a,change)||stateCompanion(v,a,change):
   page==='velocity'?velocityBoard(v,a,change):
   page==='count'?countMonitor(v,a,change):
   page==='pulse'||page==='batches'?pulseBoard(v,a,change,pulse,page==='batches'):
   page==='senate'?watchBoard(v,a,change,open,counts):
   nationalCompanion(v,a,change,open,{estimate,plain:page==='houseWatch',all:()=>suite?.goto('all')});
  beside.dataset.mode=page;beside.replaceChildren(node);menu.update(v,available,page,canHold?{active:false,label:locate(canHold).description,toggle:()=>held.toggle(canHold,a)}:null);
  const sourceCue=v.wallShot||v.reading;
  roll.attach(node,a,id+'-'+page+'-'+(sourceCue?.key||''),sourceCue?.watchPage);fitAll(beside);crawl.update(v,a);
  const inner=beside.querySelector('.scroll26');node.firstElementChild?.sizeSlate?.();
  if(inner&&scroll){inner.scrollTop=scroll;node.firstElementChild?.sizeSlate?.()}
  if(page==='releases'&&inner){
   if(oldPane?.dataset.scope!==inner.dataset.scope)inner.scrollTop=0;
   else if(anchor){
    const kept=inner.querySelector('[data-report="'+anchor[0]+'"]');
    if(kept)inner.scrollTop+=(kept.getBoundingClientRect().top-anchor[1])*inner.clientHeight/inner.getBoundingClientRect().height;
   }
   const focus=inner.querySelector('.open26');
   const split=focus?.nextElementSibling;
   if(split&&!tickOnly){
    const body=inner.getBoundingClientRect(),br=split.getBoundingClientRect();
    if(br.bottom>body.bottom)inner.scrollTop+=Math.min(br.bottom-body.bottom,focus.getBoundingClientRect().top-body.top)*inner.clientHeight/body.height;
   }
  }
  if(lines&&inner){
   const item=inner.querySelector('.hot26');
   if(item){
    const br=inner.getBoundingClientRect(),ir=item.getBoundingClientRect();
    if(ir.top<br.top||ir.bottom>br.bottom)inner.scrollTop+=((ir.top+ir.bottom-br.top-br.bottom)*inner.clientHeight/br.height)/2;
   }
  }
 }
 return {update,layout,reset,crawl,menu,held,canHold:()=>!!canHold||held.active(),hold:()=>{
  if(dual&&current)return held.toggle(canHold||{},current.a);
  return false;
 },readMode:()=>mode,showPlace:()=>{if(!current||!dual)return;request=mode==='place'?(current.v.state?'state':'national'):'place';update(current.v,current.a,false,current.which)},select:page=>{request=page},next:()=>{if(current&&dual)beside.querySelector('.side-top26')?.click()},dispose:reset};
}
module.exports={studio};