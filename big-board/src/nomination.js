'use strict';
const {names,partyName}=require('./names');
const {sum}=require('./results');
const {button,div,span,el,flexText,fitAll,icon,star,fmt,pct,colors,clip,check}=require('./ui');

// Results are summed from the contests actually in this campaign. We do not
// assume a calendar, primary rules or delegate counts from a real-world year.
function tabulate(records,end=records.length,start=0){
 const tally=new Map();let ballots=0;
 for(const r of records.slice(start,end)){
  for(const c of r.cs){
   if(!tally.has(c.key))tally.set(c.key,{...c,v:0,delegates:0,states:0});
   const row=tally.get(c.key);row.v+=c.simExact??c.v;ballots+=c.simExact??c.v;row.delegates+=c.delegates;row.states++;
  }
 }
 const cs=[...tally.values()].sort((a,b)=>b.delegates-a.delegates||b.v-a.v||a.name.localeCompare(b.name));
 for(const c of cs)c.v=Math.round(c.v);
 return {cs,votes:Math.round(ballots),delegates:sum(cs,c=>c.delegates)};
}
function nomination(body,v,a){
 const data=v.frame.settings.nomination;
 const simulated=v.frame.settings.simulator;
 if(!data)return;
 const key='nomination'+v.frame.year;
 const initial=Object.keys(data).sort((p,q)=>tabulate(data[q]).cs.length-tabulate(data[p]).cs.length)[0];
 const cfg=a.session[key]||(a.session[key]={side:initial,index:-1,single:false});
 const head=div('nom-head',star(),span('nom-race','Race'),span('nom-to','To'),span('nom-title','Nomination'),div('stripe-flag'));
 const tabs=div('nom-tabs');
 const list=div('nom-list');
 const title=div('nom-sides');
 const through=div('nom-controls');
 const results=div('nom-results');
 const col=div('nom-left',div('nom-season',flexText(v.frame.year+' primaries','nom-year'),span('','Delegates')),list);
 const right=div('nom-right',title,results,through);
 const rowBox=div('nom-content',col,right);
 body.append(head,rowBox);head.append(tabs);
 const byState=[];
 function select(i,single=false,focus=false){
  const records=data[cfg.side];
  cfg.index=clip(i,-1,records.length-1);cfg.single=single&&i>=0;
  update();
  const selected=byState[cfg.index+1];
  if(selected){
   selected.scrollIntoView({block:'nearest'});
   if(focus)selected.focus({preventScroll:true});
  }
 }
 function rail(){
  const records=data[cfg.side];
  const all=sum(records,r=>r.delegates);
  tabs.replaceChildren();list.replaceChildren();byState.length=0;
  for(const p of Object.keys(data)){
   const b=button('nom-tab '+p+(cfg.side===p?' on':''),partyName(p)+' primaries',()=>{cfg.side=p;rail();select(cfg.index,cfg.single)},p==='D'?'Dem':'GOP');
   b.setAttribute('aria-pressed',String(cfg.side===p));tabs.append(b);
  }
  for(const [idx,record] of [{state:'US',delegates:all},...records].entries()){
   const place=names[record.state]||'United States';
   const i=idx-1;
   const label=i<0?'Total':'';
   const row=button('nom-state'+(i<0?' nom-total':''),place+' • '+fmt(record.delegates)+' delegates',
     ()=>select(i,i>=0),flexText(place,'nom-state-name'),div('nom-count',span('',fmt(record.delegates)),label?span('nom-total-label',label):null));
   byState.push(row);list.append(row);
  }
 }
 function update(){
  const {side,index,single}=cfg;
  const records=data[side],state=records[index]?.state,n=records.length;
  const last=index<0?n:index+1;
  const all=sum(records,r=>r.delegates);
  const poll=tabulate(records,last,single?index:0);
  const threshold=Math.floor(all/2)+1;
  const partial=simulated&&records.length<51;
  const goal=single||partial?poll.delegates:threshold;
  const place=state?(single?'':simulated&&!simulated.chronological?'Including ':'Through ')+names[state]:partial?'To date':'United States';
  const range=Math.max(1,goal*1.18,poll.cs[0]?.delegates||0);
  for(const [j,b] of byState.entries()){
   const active=j===index+1;
   b.classList.toggle('on',active);b.setAttribute('aria-pressed',String(active));
   b.classList.toggle('counted',!single&&index>=0&&j>0&&j<=index);
  }
  right.style.setProperty('--side',colors[side]);
  title.replaceChildren(div('nom-place',flexText(place,'nom-place-name'),span('nom-summary',fmt(poll.votes)+' votes  •  '+fmt(poll.delegates)+' delegates')),
    div('nom-stat',span('nom-goal',fmt(goal)),span('',single||partial?'Assigned':'Majority')));
  results.replaceChildren();
  const field=div('nom-field');
  field.style.setProperty('--goal-frac',goal/range);
  results.append(field);
  for(const [i,c] of poll.cs.entries()){
   const won=!single&&!partial&&c.delegates>=threshold;
   const rank=div('nom-rank',won?check():String(i+1));
   const label=div('nom-person',flexText(c.last,'nom-surname'),flexText(fmt(c.v)+'  •  '+pct(c.v,poll.votes)+'%','nom-votes'));
   const line=div('nom-strip',div('nom-delta'),div('nom-mark',flexText(fmt(c.delegates),'nom-number')));
   line.style.setProperty('--votes',100*c.delegates/range+'%');
   const row=div('nom-contender',rank,a.face(c),label,line);
   row.title=c.name+' • '+fmt(c.delegates)+' delegates • '+fmt(c.v)+' votes';
   row.setAttribute('aria-label',row.title);
   field.append(row);
  }
  const prev=button('nom-step','Previous primary',()=>select(cfg.index===-1?n-2:cfg.index-1,cfg.single),icon('left',24,3));
  const next=button('nom-step','Next primary',()=>select(cfg.index===n-1?-1:cfg.index+1,cfg.single),icon('right',24,3));
  const toggle=button('nom-progress'+(!single?' on':''),single?'Show running delegate totals':'Show just the selected state',()=>select(cfg.index<0?n-1:cfg.index,!cfg.single),single?'Running total':'One state');
  const full=button('nom-progress','All primary results',()=>select(-1),partial?'To date':'Final');
  const track=el('input','nom-slider');track.type='range';track.min='1';track.max=String(n);track.value=String(last);
  track.setAttribute('aria-label','Contests in archive order');
  track.setAttribute('aria-valuetext',last+' of '+n);
  track.addEventListener('input',()=>{
   cfg.index=+track.value-1;cfg.single=false;updating=true;update();updating=false;
   track.setAttribute('aria-valuetext',track.value+' of '+n);
   byState[cfg.index+1]?.scrollIntoView({block:'nearest'});
   through.querySelector('.nom-level').textContent=track.value+' / '+n;
   const toggleNow=through.querySelector('.nom-progress');
   toggleNow.classList.add('on');toggleNow.textContent='One state';toggleNow.title='Show just the selected state';toggleNow.setAttribute('aria-label',toggleNow.title);
  });
  if(!updating){
   const group=document.createDocumentFragment();
   group.append(prev,span('nom-level',last+' / '+n),track,next,toggle,full);
   through.replaceChildren(group);
  }
  fitAll(body);
 }
 let updating=false;
 rail();update();
 requestAnimationFrame(()=>{
  if(!body.isConnected)return;
  fitAll(body);
  byState[cfg.index+1]?.scrollIntoView({block:'nearest'});
 });
 body.controlKey=e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return false;
  const last=data[cfg.side].length-1;
  let index=cfg.index<0?(e.key==='ArrowLeft'?last: -1):cfg.index;
  index=clip(index+(e.key==='ArrowLeft'?-1:1),0,last);
  select(index,cfg.single,true);return true;
 };
}
module.exports={nomination,tabulate};
