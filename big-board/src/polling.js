'use strict';
const {div,span,flexText,icon,button,fmt}=require('./ui');
const {flag}=require('./look');
const {penKeys}=require('./scoreboard');
const kit=require('./voterkit');
const {national,topics,question,subject,office,short,known}=kit;
const complete=(d,r)=>d!=null&&r!=null;
const points=(d,r)=>!complete(d,r)?'—':d===r?'Even':(d>r?'D':'R')+'+'+Math.abs(d-r);
const num=x=>x==null?span('vp-none26','—'):div('answer26',span('',x),span('mini-pct26','%'));
const cap=(x,s='')=>flexText(x,'center '+s);
const tab=(text,tip,action,picked=false,s='')=>{
 const node=button('s26-select '+s+(picked?' selected26':''),tip,action,cap(text));
 if(picked)node.setAttribute('aria-pressed','true');
 return node;
};
function pollBar(d,r,delta){
 const area=div('p-bars26');
 if(delta){
  if(!complete(d,r)){area.append(cap('—','vp-none26'));return area}
  const gap=Math.abs(d-r);
  const bar=div('p-margin26 '+(d>r?'D':d<r?'R':'split-vote26'));
  bar.style.width=(gap/2)+'%';
  if(gap<38)bar.classList.add('outer26');
  bar.append(flexText(points(d,r),'pg-number26'));
  area.append(div('p-center26'),bar);
 }else{
  for(const [p,x] of [['D',d],['R',r]]){
   const half=div('p-vote26 '+p);
   if(x==null)half.append(num(null));
   else{
    const track=div('pv-fill26');
    track.style.width=x+'%';half.append(track,num(x));
    if(x<41)half.classList.add('outside26');
   }
   area.append(half);
  }
 }
 return area;
}
const value=x=>x==null?'unreported':x+'%';
function sentence([,freq,d,r]){
 return value(freq)+' of voters • '+value(d)+' Democratic, '+value(r)+' Republican • '+points(d,r);
}
function row(q,i,description,click){
 const node=button('p-entry26'+(q.focus>=0?q.focus===i?' singled26':' muted26':''),description,()=>click(i));
 node.dataset.group=String(i);
 node.setAttribute('aria-pressed',String(i===q.focus));
 return node;
}
function single(q,data,focus,delta){
 const g=div('electorate26');
 const labels=div('p-labels26',flexText('Voters','pg-name26'),cap('Share','pg-frac26'),
  button('p-bars26','Switch between vote share and margin • M',delta,
    cap(q.delta?'Dem margin':'Democrat','p-d26'),cap(q.delta?'GOP margin':'Republican','p-r26')));
 g.append(labels);
 const rows=div('p-rows26');
 for(const [i,info] of data.rows.entries()){
  const [group,fraction,d,r]=info;
  const item=row(q,i,group+' • '+sentence(info),focus);
  item.append(flexText(group,'pg-name26'),div('pg-frac26',num(fraction)),pollBar(d,r,q.delta));rows.append(item);
 }
 g.append(rows);
 return g;
}
const modes=['Vote by party','Party margin','Voter share'];
function comparison(q,focus,choose,delta){
 const data=q.columns.map(key=>question(key,q.topic));
 const g=div('electorate26 vp-matrix26');
 const labels=div('p-labels26',button('vp-grp26','Change comparison • M',delta,
  q.metric===0?div('vp-sides26',cap('Dem','sides-d26'),cap('GOP','sides-r26')):flexText(modes[q.metric],'vp-grptitle26'),icon('right',25,3)));
 for(const [j,id] of q.columns.entries()){
  const b=button('vp-cmpcol26'+(id===q.region?' active26':''),subject(id)+' • Choose column '+(j+1),()=>choose(j),
   div('vp-cmphead26',cap(short(id),'vp-toptag26'),cap('n '+fmt(data[j].n),'vp-basetag26')),icon('down',24,3));
  b.dataset.column=j;b.dataset.ref=id;labels.append(b);
 }
 const rows=div('p-rows26');
 for(const [i,[group]] of data[0].rows.entries()){
  const text=data.map((set,j)=>short(q.columns[j])+' • '+sentence(set.rows[i])).join(' • ');
  const r=row(q,i,group+' • '+text,focus);
  r.append(flexText(group,'pg-name26'));
  for(const set of data){
   const [,x,d,p]=set.rows[i];
   const cell=div('vp-result26');
   if(q.metric===0)cell.append(div('vp-val26 D',num(d)),div('vp-val26 R',num(p)));
   else if(q.metric===1)cell.append(div('vp-val26 '+(!complete(d,p)||d===p?'U':d>p?'D':'R'),cap(points(d,p),'vp-margin26')));
   else cell.append(div('vp-val26 U',num(x)));
   r.append(cell);
  }
  rows.append(r);
 }
 g.append(labels,rows);return g;
}
function picker(q,patch,choose,back){
 const page=div('vp-pick26');
 const list=q.office==='SEN'?kit.senate:kit.gov;
 const tab=(id,text)=>button('vp-opt26'+(q.office===id?' active26':''),text,()=>id===national?choose(national):patch({office:id}),cap(text));
 const wording=q.picker>=0?'Column '+(q.picker+1):'Voter Poll';
 const tabs=div('vp-opts26',tab(national,'National • House'),tab('SEN','U.S. Senate'),tab('GOV','Governor'));
 const box=div('vp-grid26');
 const now=q.picker>=0?q.columns[q.picker]:q.region;
 for(const id of list){
  const n=question(id,q.topic).n,label=subject(id)+' • '+fmt(n)+' respondents';
  const cell=button('vp-place26'+(now===id?' current26':''),label,()=>choose(id),
    cap(kit.name(id),'vp-state26'),cap('n '+fmt(n),'vp-size26'));
  cell.dataset.seat=id;cell.setAttribute('aria-pressed',String(now===id));box.append(cell);
 }
 if(list.length===35)box.append(button('vp-place26 vp-national26','National House survey',()=>choose(national),
    cap('US House','vp-state26'),cap('n '+fmt(topics[q.topic].n),'vp-size26')));
 page.append(tabs,box,div('vp-pickerbase26',button('vp-cancel26','Back to survey • Esc',back,icon('left',25,3),span('','Back')),
  flexText(wording+'  •  '+topics[q.topic].title+'  •  Respondents by race','vp-picknote26')));
 return page;
}
function polling(v,a){
 if(!v.frame.settings.nationalPoll)return null;
 if(!known(a.session.poll26?.region))kit.begin(v,a);
 const q=a.session.poll26,open=q.picker!=null;
 const data=question(q.region,q.topic);
 const update=patch=>{Object.assign(q,patch);a.repaintPanel()};
 const select=i=>{
  const topic=(i+topics.length)%topics.length;
  update({topic,focus:-1,list:Math.floor(topic/10)});
 };
 const focus=i=>update({focus:i===q.focus?-1:i});
 const delta=()=>update(q.compare?{metric:(q.metric+1)%modes.length}:{delta:!q.delta});
 const compare=()=>update({compare:!q.compare,metric:q.delta?1:0});
 const setPicker=(i=-1)=>{
  const chosen=i<0?q.region:q.columns[i];
  const prefix=chosen===national?(v.type==='governor'?'GOV':'SEN'):chosen.slice(0,3);
  update({picker:i,office:prefix});
 };
 const back=()=>update({picker:null});
 const choose=region=>{
  let columns;
  if(q.picker>=0){
   columns=q.columns.slice();
   const j=columns.indexOf(region);
   if(j>=0)columns[j]=columns[q.picker];
   columns[q.picker]=region;
  }else columns=kit.trio(region,v.state);
  update({region,picker:null,columns});
 };
 const alter=()=>open?back():setPicker(q.compare?q.columns.indexOf(q.region):-1);
 const jump=()=>{
  if(q.region===national){a.closePanel();a.showNational('usHouse');return}
  const race=v.frame.races.find(r=>r.ref===q.region);
  if(race)a.choose(race);
 };
 const pane=div('suite26 poll26');
 pane.dataset.region=q.region;
 pane.dataset.topicId=q.topic;
 pane.dataset.display=open?'select':q.compare?'compare':'poll';
 const mark=button('tally-office26','Main gallery • G',()=>a.panel('gallery'),flag(),span('',q.compare||open?'2026':office(q.region)));
 const title=button('tally-title26',open?'Return to poll':'Next question • Right arrow',open?back:()=>select(q.topic+1),flexText(open?'Choose a race':data.title,'title-text26'));
 const network=button('poll-mark26','Change race • R',alter,
  cap(q.compare?'Compare':kit.name(q.region),'vp-brand26'),
  div('vp-logo26',span('','Voter Poll'),icon('down',23,3)));
 const header=div('tally-header26',mark,title,network);
 const body=div('tally-body26');
 const rail=div('s26-rail',penKeys(a));
 rail.append(tab('States','Change race • R',alter,open,'s26-label'));
 if(open){
  rail.append(tab('US House','National House poll',()=>choose(national)),tab('Senate','Senate polls',()=>update({office:'SEN'}),q.office==='SEN'),
   tab('Governor','Governor polls',()=>update({office:'GOV'}),q.office==='GOV'));
 }else{
  rail.append(tab(q.compare?'One race':'Compare','Compare three surveys • X',compare,q.compare),
   tab(q.compare?['Margins','Share','Show vote'][q.metric]:q.delta?'Show vote':'Margins','Change chart • M',delta,false,'s26-label'));
  for(const [i,item] of topics.entries()){
   if(Math.floor(i/10)!==q.list)continue;
   const choose=tab(item.tab,item.title,()=>select(i),i===q.topic);
   choose.dataset.topic=i;choose.setAttribute('aria-pressed',String(i===q.topic));rail.append(choose);
  }
  rail.append(tab(q.list?'‹ First 10':'More  ›','More questions',()=>update({list:1-q.list}),false,'vp-more26'),
   tab('NBC poll','NBC News pre-election poll • Shift+U',()=>a.openSurvey(0)),
   tab('Map','Map • '+subject(q.region),jump));
 }
 rail.append(div('rail-push26'),
  button('s26-select return26','Gallery • G',()=>a.panel('gallery'),icon('left',17),span('','Boards')),
  button('s26-select return26',open?'Back to survey • Esc':'Back to election • Esc',open?back:a.closePanel,icon('close',17),span('','Back')));
 if(open)body.append(picker(q,update,choose,back),rail);
 else{
  const page=div('poll-page26');
  page.append(q.compare?comparison(q,focus,setPicker,delta):single(q,data,focus,delta));
  const info=!q.compare&&data.rows.some(r=>r.slice(1).includes(null))?'—  Unavailable':'';
  const source=button('p-source26','Choose another race • R',alter,
   flexText((q.compare?'2026  •  '+modes[q.metric]:'2026 '+subject(q.region))+'  •  The Voter Poll by SSRS','survey-source26'),
   info?flexText(info,'survey-note26'):null);
  const sample=q.compare?button('vp-nextmode26','Change comparison • M',delta,span('',modes[(q.metric+1)%modes.length]),icon('right',19,3)):
    div('p-sample26',span('',fmt(data.n)),span('','Respondents'));
  const base=div('p-base26',
   button('poll-arrow26','Previous topic • Left arrow',()=>select(q.topic-1),icon('left',26,3)),
   source,sample,
   button('poll-arrow26','Next topic • Right arrow',()=>select(q.topic+1),icon('right',26,3)));
  page.append(base);body.append(page,rail);
 }
 pane.append(header,body);
 pane.goBack=()=>{
  if(open){back();return true}
  if(q.focus>=0){focus(-1);return true}
  if(q.compare){compare();return true}
  return false;
 };
 pane.controlKey=e=>{
  if(e.ctrlKey||e.altKey||e.shiftKey)return false;
  const k=e.key.toLowerCase();
  if(k==='r'){alter();return true}
  if(open){
   if(['ArrowLeft','ArrowRight'].includes(e.key)){update({office:q.office==='SEN'?'GOV':'SEN'});return true}
   return false;
  }
  if(['ArrowLeft','ArrowRight'].includes(e.key)){select(q.topic+(e.key==='ArrowLeft'?-1:1));return true}
  if(['ArrowUp','ArrowDown'].includes(e.key)){
   const n=data.rows.length;
   focus((q.focus===-1?(e.key==='ArrowUp'?n-1:0):(q.focus+(e.key==='ArrowUp'?-1:1)+n)%n));return true;
  }
  if(k==='x'){compare();return true}
  if(k==='m'){delta();return true}
  if(q.compare&&/^[123]$/.test(k)){setPicker(+k-1);return true}
  return false;
 };
 return pane;
}
module.exports={polling};
