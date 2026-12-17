'use strict';
const {div,span,button,icon,svg,colors,subdued,flexText,fmt}=require('./ui');
const {names}=require('./names');
const {chamber,sum}=require('./results');
// Draw dots on concentric arcs in the chamber's party order.
function seating(c,mini=false){
 const lanes=[12,16,20,24,28];
 const seats=svg('svg',{class:'seat-diagram',viewBox:mini?'10 0 328 205':'0 0 376 210',role:'img','aria-label':'Seat distribution'});
 const n=Math.max(1,c.total);
 const held=side=>sum(c.parties,x=>x.party===side?x.seats:0)/n;
 const d=held('D'),r=held('R'),ind=held('I');
 const dots=[];
 for(let j=0;j<lanes.length;j++){
  const radius=83+23*j;
  for(let k=0;k<lanes[j];k++){
   const a=(k+.5)*Math.PI/lanes[j];
   const x=188-Math.cos(a)*radius, y=9+Math.sin(a)*radius;
   dots.push({x,y,a,j});
  }
 }
 dots.sort((x,y)=>x.a-y.a||x.j-y.j);
 for(const [i,pt] of dots.entries()){
  const f=(i+.5)/100;
  const side=f<d?'D':f>1-r?'R':f<d+ind?'I':'U';
  const muted=mini&&Math.abs(f-.5)>.35;
  const color=side==='U'?'#929dad':colors[side];
  seats.append(svg('circle',{cx:pt.x,cy:pt.y,r:9.15,fill:color,opacity:muted?.26:1,'data-side':side}));
 }
 return seats;
}
// A seat-by-seat diagram. For a partial ballot count only the seats that
// actually appear on it. Holdovers are labelled when the roster balances.
function seatMap(c,rows,carry,open){
 const n=c.total;
 if(!n)return null;
 const seats=rows.map(r=>({r,party:r.win?.party||'U',name:r.win?.name,state:r.state}));
 const base=['D','I','R'].map(p=>[p,(c.parties.find(x=>x.party===p)?.seats||0)-seats.filter(s=>s.party===p).length]);
 const ok=carry?.length+rows.length===n&&base.every(([p,k])=>k===carry.filter(x=>x.party===p).length);
 if(ok)seats.push(...carry);
 else for(const [p,k] of base)for(let i=0;i<k;i++)seats.push({party:p,held:true});
 const order={D:0,I:1,U:2,R:3};
 seats.sort((a,b)=>order[a.party]-order[b.party]||
   (a.party==='D'?-1:1)*((+!!a.held)-(+!!b.held))||String(a.state||'').localeCompare(String(b.state||'')));
 const lanes=Math.max(1,Math.round(.5*Math.sqrt(n))),pts=[];
 const spacing=lanes>1?92/(lanes-1):80;
 const totalArc=lanes>1?129*lanes:134;
 let added=0,until=0;
 for(let j=0;j<lanes;j++){
  const radius=lanes>1?83+spacing*j:134;
  until+=radius;
  const count=j===lanes-1?n-added:Math.round(n*until/totalArc)-added;
  added+=count;
  for(let i=0;i<count;i++){
   const a=(i+.5)*Math.PI/count;
   pts.push({x:188-Math.cos(a)*radius,y:12+Math.sin(a)*radius,a,j});
  }
 }
 pts.sort((x,y)=>x.a-y.a||x.j-y.j);
 const size=Math.min(13,.43*spacing,Math.PI*totalArc*.45/n);
 const diagram=svg('svg',{class:'seat-diagram full-seats',viewBox:'0 0 376 203',role:'group','aria-label':n+' seats, including '+(n-rows.length)+' not on this ballot'});
 for(const [k,row] of seats.entries()){
  const {x,y}=pts[k],side=row.party;
  const who=row.held?'Seat held':side==='U'?'Unassigned':side;
  const label=[names[row.state],row.r?.district!=null?'District '+row.r.district:null,row.name,who].filter(Boolean).join(' • ');
  const color=row.held?subdued[side]||'#626b7e':side==='U'?'#d3dbe9':colors[side];
  const dot=svg('g',{'aria-label':label,'data-key':row.r?.id,'data-party':side,class:row.held?'held-seat':'open-seat'},
    svg('title',{},label),svg('circle',{cx:x,cy:y,r:size,fill:color}));
  if(size>=7&&row.state)dot.append(svg('text',{x,y:y+size*.35,'text-anchor':'middle','font-size':size*1.08,fill:side==='U'?'#28354e':'white'},row.state));
  if(open&&row.r){
   dot.setAttribute('role','button');dot.style.cursor='pointer';
   dot.addEventListener('click',()=>open(row.r));
  }
  diagram.append(dot);
 }
 return diagram;
}
function controlChart(body,v,a){
 const c=v.chamber;
 if(!c?.total||!['usHouse','usSenate'].includes(v.type)||v.primary)return;
 const seats=seatMap(c,v.races,v.type==='usSenate'?v.frame.settings.carried?.():null,r=>a.choose(r));
 if(!seats)return;
 const box=div('control-picture',seats);
 const set=div('control-key');
 const sides={D:'Dem',R:'GOP',I:'Ind',U:'Open'};
 for(const side of ['D','I','U','R']){
  const count=side==='U'?c.uncalled:c.parties.find(p=>p.party===side)?.seats||0;
  if(side==='I'&&!count)continue;
  const label=div('control-num',span('',sides[side]),span('',fmt(count)));label.style.background=colors[side];set.append(label);
 }
 box.append(set);
 if(v.type==='usSenate')box.append(button('enter-hypo','Senate • What if?',()=>a.panel('senate'),'Senate • What if?',icon('right',23)));
 body.append(box);
}
function senateScenario(body,v,a){
 const key='senate'+v.frame.year;
 let stored=a.session[key];
 if(!stored)stored=a.session[key]={base:'live',picks:new Map(),stack:[]};
 const back=()=>{if(stored.stack.length)Object.assign(stored,stored.stack.pop());paint()};
 const remember=()=>{stored.stack.push({base:stored.base,picks:new Map(stored.picks)});if(stored.stack.length>150)stored.stack.shift()};
 const assign=(s,value)=>{remember();stored.picks.set(s,value);paint()};
 const set=k=>{remember();stored.base=k;stored.picks.clear();paint()};
 let frame=v.frame;
 const source=()=>frame.groups.get('usSenate')?.filter(r=>!r.party).sort((x,y)=>x.state.localeCompare(y.state))||[];
 const who=r=>stored.picks.has(r.id)?stored.picks.get(r.id):stored.base==='live'?r.win?.party:stored.base==='leads'?r.lead?.party:null;
 function paint(){
  const rows=source();
  if(!rows.length)return;
  const draft=rows.map(r=>({...r,win:who(r)?{party:who(r)}:null}));
  const counts=chamber('usSenate',draft,frame.hold);
  const get=p=>counts.parties.find(x=>x.party===p)?.seats||0;
  const d=get('D'),r=get('R'),i=get('I'),t=counts.majority;
  const full=counts.total===100;
  const title=full?d>=t?'Democratic majority':r>=t?'Republican majority':counts.uncalled?counts.uncalled+' unassigned':d===r?'Even split':'No outright majority':'Seats up for election';
  const card=div('hypo-count',div('hypo-score',div('hypo-num D',String(d),span('','Dem')),div('hypo-num R',String(r),span('','GOP'))),
   flexText(title,'hypo-status'),seatMap(counts,draft,frame.settings.carried?.()),div('hypo-note',full?'51 needed for control':counts.total+' seats on this ballot'));
  if(i)card.append(div('hypo-note',i+' independent'+(i===1?'':'s')));
  const options=div('hypo-switch');
  for(const [k,label] of [['live','Calls'],['leads','Leaders'],['blank','Blank']])options.append(button('chip'+(stored.base===k?' active':''),'Start from '+label,()=>set(k),label));
  const undo=button('chip','Undo last assignment',back,icon('undo',20));undo.disabled=!stored.stack.length;options.append(undo);
  const grid=div('seat-grid');
  const slots=new Map();
  for(const item of rows){
   const p=who(item)||'U';
   const next={U:'D',D:'R',R:'I',I:null}[p];
   const suffix=rows.filter(r=>r.state===item.state).length>1?' '+(1+(slots.get(item.state)||0)):'';
   slots.set(item.state,(slots.get(item.state)||0)+1);
   const b=button('seat-switch'+(stored.picks.has(item.id)?' assigned':''),names[item.state]+suffix+' • '+(p==='U'?'unassigned':p)+' • click to cycle',
    ()=>assign(item.id,next),span('seat-code',item.state+suffix),span('seat-mark',p==='U'?'–':p));
   b.style.setProperty('--ink',p==='U'?'#69758d':colors[p]);b.dataset.seat=item.id;
   b.addEventListener('contextmenu',e=>{e.preventDefault();assign(item.id,null)});
   const dot=[...card.querySelectorAll('.open-seat')].find(d=>d.dataset.key===item.id);
   if(dot){
    const ring=on=>{dot.classList.toggle('highlight',on);b.classList.toggle('highlight',on)};
    for(const el of [b,dot]){
     el.addEventListener('pointerenter',()=>ring(true));el.addEventListener('pointerleave',()=>ring(false));
    }
    b.addEventListener('focus',()=>ring(true));b.addEventListener('blur',()=>ring(false));
   }
   grid.append(b);
  }
  const side=div('hypo-assign',options,grid);
  const focused=body.getRootNode().activeElement?.dataset.seat;
  const top=body.scrollTop;
  body.replaceChildren(div('hypo',card,side));body.scrollTop=top;
  if(focused)[...grid.children].find(e=>e.dataset.seat===focused)?.focus({preventScroll:true});
 }
 body.refreshList=next=>{frame=next.frame;paint()};
 paint();
}
module.exports={seating,seatMap,senateScenario,controlChart};