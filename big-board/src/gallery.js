'use strict';
const {div,button,el,span,peacock,star,svg,flexText,colors,fmt,clip,icon}=require('./ui');
const {names,office,ids}=require('./names');
const {clock,displayPct,sum,resolved,chamber,president}=require('./results');
const {atlas}=require('./map');
const {photo}=require('../data/capitol.json');
const {seating}=require('./senate');
const network=()=>{
 const p=peacock();
 [...p.children].forEach((path,i)=>path.setAttribute('fill',['#fbb31b','#f76b16','#e52749','#754097','#127cc2','#15a55c'][i]));
 return div('brand-network',p,span('','NBC NEWS'));
};
function decision(year){
 const y=String(year);
 return div('decision',star(),div('decision-core',network(),span('decision-word','Decision'),
 div('decision-year',span('',y.slice(0,2)),span('',y==='SIM'?'M':y.slice(-2)))),div('decision-flag'));
}
function mapThumb(v,focus=false){
 const map=svg('svg',{class:'mini-map',viewBox:atlas.b.join(' '),'aria-hidden':'true'});
 const mapRows=v.frame.groups.get('president')||v.races;
 const highlight=focus?mapRows.filter(r=>{
  if(r.battleground!==undefined)return r.battleground;
  const last=v.frame.history(r,null,v.frame.year)[0];
  return last?last.margin<.06:!resolved(r)&&r.total>0&&r.margin<.04;
 }).map(r=>r.state):[v.state||v.frame.settings.home||'IA'];
 for(const code of ids){
  const s=atlas.states[code];
  map.append(svg('path',{d:s.d,fill:highlight.includes(code)?'#ffd820':'#929dad',stroke:'#324055','stroke-width':7,'stroke-linejoin':'round','fill-rule':'evenodd'}));
 }
 return map;
}
function capitol(){
 const d='M81 154L80 134L98 132L99 110L101 132L113 133L115 137L136 137L136 134L204 134L204 132L216 131L217 126L220 124L220 108L217 104L221 101L220 94L222 89L225 86L229 79L236 71L245 67L245 58L244 55L249 49L249 39L251 39L252 49L257 56L255 59L256 67L267 73L277 86L280 99L282 105L279 108L279 125L285 130L298 132L302 137L311 135L368 137L380 133L396 135L405 105L407 133L441 132L455 150V233H81Z';
 const art=svg('svg',{viewBox:'141 29 220 171',class:'gallery-capitol',preserveAspectRatio:'xMidYMax slice','aria-hidden':'true'},
   svg('defs',{},svg('clipPath',{id:'bb-congress'},svg('path',{d}))),
   svg('image',{href:photo,width:500,height:259,'clip-path':'url(#bb-congress)'}));
 return art;
}
function clockFace(f,next){
 const [time,period]=clock(next,f.base).split(' '),[h,min]=time.split(':');
 const left=Math.max(0,Math.ceil((next-f.t)*36));
 const pieces=[Math.floor(left/3600),String(Math.floor((left%3600)/60)).padStart(2,'0'),String(left%60).padStart(2,'0')];
 const count=div('flip-time');
 pieces.forEach((s,i)=>{
  if(i)count.append(span('flip-dot',':'));
  for(const n of String(s))count.append(span('flip-num',n));
 });
 return [div('gallery-clock',span('hour',h+(min==='00'?'':':'+min)),div('period',span('',period),span('','ET'))),count];
}
function voteCount(v){
 const rows=v.races;
 const weight=sum(rows,r=>r.expected),voted=sum(rows,r=>r.total);
 const rate=weight>0?voted/weight:0;
 const mid=div('count-field',span('count-display',displayPct(rate,rows.every(r=>r.done))+'%'));
 mid.style.setProperty('--percentage',clip(rate*100,0,100)+'%');
 return [mid,div('count-detail',div('',span('','Votes in'),flexText(fmt(voted),'mini-value')),div('',span('','Outstanding'),flexText('~'+fmt(Math.max(0,weight-voted)),'mini-value')))];
}
function gallery(body,v,a){
 const f=v.frame;
 const tile=(txt,handler,css,...nodes)=>button('feature '+css,txt,handler,...nodes);
 const grid=div('gallery-board');
 const jump=t=>a.showNational(t);
 const y=String(f.year);
 const presidential=f.groups.get('president')?.filter(r=>!r.party);
 const senate=f.groups.get('usSenate')?.filter(r=>!r.party);
 const target=v.hasPres?'president':v.type;
 const all=v.races;
 const first=div('decision-small',span('','Decision '),span('',y.slice(0,2)),span('',y==='SIM'?'M':y.slice(-2)));
 grid.append(tile('Decision '+y+' • '+office(target),()=>jump(target),'feature-map',first,mapThumb(v),flexText(office(target),'thumb-name')));
 if(v.hasPres){
  grid.append(tile('Battleground states • W',()=>{a.closePanel();if(!v.road)a.battle();else {if(!v.road.wide)a.battle();v.road.setBase('battle')}},'feature-map',
   div('road-small','Road to '+president(presidential).threshold),mapThumb(v,true),div('battle-small','Battleground',el('br'),'states')));
 }else{
  const last=all.filter(r=>r.total&&!resolved(r)&&r.cs.length>1).sort((x,y)=>x.margin-y.margin)[0];
  grid.append(tile(last?'Closest races':'Choose a race',()=>a.panel(last?'find':'races',last?'close':null),'feature-map',
    div('road-small',last?'Closest races':'On the ballot'),mapThumb(v,true),flexText(last?last.state+'  '+(last.margin*100).toFixed(1)+' pts':office(v.type),'thumb-name')));
 }
 grid.append(button('feature-logo','Board controls • H',a.help,decision(f.year)));
 if(senate?.length){
  const c=chamber('usSenate',senate,f.hold);
  grid.append(tile('Senate • What if?',()=>a.panel('senate'),'seat-thumb',div('feature-primary','Senate'),div('feature-secondary','What if?'),seating(c,true)));
 }else if(v.hasPres){
  const p=president(presidential);
  const seats={total:p.weight,parties:p.byEV.map(c=>({party:c.party,seats:c.ev}))};
  grid.append(tile('Electoral votes • What if?',()=>{a.closePanel();if(!v.road)a.road();else if(v.road.wide)a.battle()},'seat-thumb',
    div('feature-primary','President'),div('feature-secondary','What if?'),seating(seats,true)));
 }else{
  grid.append(tile('View race calls',()=>a.panel('calls'),'seat-thumb',div('feature-primary','Results'),div('feature-secondary','Race calls'),seating(v.chamber,true)));
 }
 const leaders=f.settings.leaders?.();
 if(leaders?.length){
  grid.append(tile('Congressional leadership',()=>a.panel('leadership'),'building-thumb',div('building-title','Congressional',el('br'),'Leadership'),capitol()));
 }else if(f.mode==='archive'){
  grid.append(tile('Election archive',()=>a.panel('years'),'building-thumb',div('building-title','Election',el('br'),'Archive'),capitol()));
 }else grid.append(tile('Change office',()=>a.panel('races'),'building-thumb',div('building-title','On the',el('br'),'ballot'),capitol()));
 const next=Math.min(...f.races.filter(r=>!resolved(r)&&!r.total&&r.start>f.t).map(r=>r.start));
 if(f.mode!=='archive'&&Number.isFinite(next)){
  const nextTitle=f.settings.simulator?'Next first votes':'Next poll closes';
  grid.append(tile(nextTitle,()=>a.panel('clock'),'clock-thumb',div('clock-tag',nextTitle),...clockFace(f,next)));
 }else if(f.mode!=='archive'){
  grid.append(tile('Votes counted',()=>a.panel('stats'),'count-thumb',div('clock-tag','Votes counted'),...voteCount(v)));
 }else{
  const focus=v.state&&v.hist?.length;
  grid.append(tile(focus?'Compare elections':'Select a state',()=>a.panel(focus?'history':'find',focus?null:'all'),'clock-thumb',
   div('clock-tag',focus?'Compare results':'Race finder'),div('gallery-icon',icon(focus?'stat':'search',88,2.3)),
   div('feature-secondary',focus?'History':'State results')));
 }
 const exit=!!f.settings.exitPoll?.(null);
 const local=target==='president'&&presidential?.some(r=>r.hasCounties);
 const county=()=>a.showNational('president',true);
 grid.append(tile(exit?'Exit polls':local?'County map':'Vote analysis',exit?()=>a.panel('exitpoll'):local?county:()=>a.panel('stats'),'analysis-thumb',
    network(),div('analysis-top',exit?'Exit':local?'County':'Vote'),div('analysis-bottom',exit?'Polls':local?'Map':'Analysis')));
 body.append(grid);
}
module.exports={gallery,network,decision};