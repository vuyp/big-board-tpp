'use strict';
const {names,office}=require('./names');
const {div,span,svg,button,flexText,icon,fmt}=require('./ui');
const {flag,hue,digits}=require('./look');
const {penKeys}=require('./scoreboard');
const {sortName}=require('./raceview');
const {states}=require('./map');
const {sum}=require('./results');
const memo=new WeakMap();
function linesModel(v,a,r){
 const state=a.session.lines26||={focus:null,wide:false,outlined:false,menu:false};
 const rows=(v.frame.groups.get('usHouse')||[]).filter(x=>!x.party&&x.redrawn).sort(sortName);
 const focus=rows.find(x=>x.id===r?.id)||rows.find(x=>x.id===state.focus)||rows.find(x=>x.state===v.state)||rows[0];
 if(!focus)return null;
 if(state.focus!==focus.id)state.formerSeat=null;
 state.focus=focus.id;state.stateId=focus.state;
 const index=rows.indexOf(focus);
 const move=n=>a.lines(rows[(index+rows.length+n)%rows.length]);
 const change=k=>{state[k]=!state[k];a.repaintPanel()};
 const choose=row=>{state.sources=state.menu=false;a.lines(row)};
 const group=v.frame.groups.get('usHouse').filter(x=>x.state===focus.state).sort(sortName);
 if(v.frame.settings.lineStudy){
  const atlas=v.frame.districts?.(focus.state);
  const model={state,rows,focus,index,move,change,choose,campaign:true,year:v.frame.year};
  if(!atlas?.compare)return {...model,waiting:true,pending:!!v.frame.districts.waiting?.(focus.state)};
  const study=v.frame.settings.lineStudy(focus),geometry=atlas.compare;
  if(!study||geometry.current.length!==study.plan.n||geometry.former.length!==study.prev.n)return {...model,waiting:true,pending:false};
  const choice=study.ballots.find(q=>q.id===state.sourceId)||study.ballots[0];
  const next=()=>{state.sourceId=study.ballots[(study.ballots.indexOf(choice)+1)%study.ballots.length].id;a.repaintPanel()};
  const seat=+focus.district,curr=geometry.current[seat-1];
  const pop=(geometry.people?.[seat-1]||[]).map((n,i)=>({n:Math.round(n),key:i+1})).filter(x=>x.n).sort((a,b)=>b.n-a.n);
  const total=sum(pop,x=>x.n),same=pop.find(q=>q.key===seat)?.n||0;
  const old=state.formerSeat||(seat<=geometry.former.length?seat:pop[0]?.key||1);
  const selectFormer=id=>{state.formerSeat=id;state.sources=false;a.repaintPanel()};
  const before=choice.former.rows[old-1],after=choice.current.rows[seat-1];
  if(!curr||!before?.[2]||!after?.[2])return {...model,waiting:true,pending:false};
  const selected={current:curr,former:geometry.former[old-1],row:focus};
  const picked=Object.assign(model,{before,after,old,seat,choice,next,selectFormer,study,selected,pop,total,same,wide:atlas.viewBox.map(Number)});
  picked.columns=[geometry.former,geometry.current].map((map,n)=>map.map(shape=>{
   const district=shape.number;
   return {district,shape,is:district===(n?seat:old),row:group.find(q=>+q.district===district)};
  }));
  return picked;
 }
 const shapes=v.frame.districts(focus.state).districts;
 const seats=group.map(row=>{
  const current=shapes.find(x=>x.number===row.district);
  return {row,former:row.former||current,current,ref:row.ref};
 });
 const current=seats.find(x=>x.row===focus);
 const past=seats.find(x=>x.row.district===state.formerSeat)||current;
 const selected={...current,former:past.former};
 const seat=+focus.district,old=+past.row.district;
 const selectFormer=id=>{state.formerSeat=+id;state.sources=false;a.repaintPanel()};
 const districts=require('../data/midterms.json').districts,earlier=require('../data/district-years.json');
 const years=[2024,2020,2016];
 const year=years.includes(state.year)?state.year:2024;
 const next=()=>{state.year=years[(years.indexOf(year)+1)%years.length];a.repaintPanel()};
 const choice={year,type:'president',last:[{2024:'Harris',2020:'Biden',2016:'Clinton'}[year],'Trump']};
 const before=year===2024?past.former.v||districts[past.ref].slice(0,3):
   earlier.former[past.ref].slice(year===2020?0:3,year===2020?3:6);
 const after=year===2024?districts[current.ref].slice(0,3):earlier['y'+year][current.ref];
 const pop=Object.entries(current.former.pop).map(([k,[n,adult]])=>({key:k,n,adult}));
 const total=sum(pop,x=>x.n),same=pop.find(q=>+q.key===focus.district)?.n||0;
 return {state,rows,focus,index,move,change,choose,selected,seats,before,after,pop,total,same,
   seat,old,choice,next,selectFormer};
}
function bounds(seat){
 if(seat.b)return seat.b;
 if(!memo.has(seat)){
  const coords=seat.d.match(/-?[\d.]+/g).map(Number);
  let x=Infinity,y=x,w=-x,h=-x;
  for(let i=0;i<coords.length;i+=2){
   x=Math.min(x,coords[i]);y=Math.min(y,coords[i+1]);w=Math.max(w,coords[i]);h=Math.max(h,coords[i+1]);
  }
  memo.set(seat,[x,y,w-x,h-y]);
 }
 return memo.get(seat);
}
function frame(m){
 const one=bounds(m.selected.former),two=bounds(m.selected.current);
 const b=m.state.wide?(m.wide||states[m.focus.state].b):[
  Math.min(one[0],two[0]),Math.min(one[1],two[1]),
  Math.max(one[0]+one[2],two[0]+two[2])-Math.min(one[0],two[0]),
  Math.max(one[1]+one[3],two[1]+two[3])-Math.min(one[1],two[1])];
 const pad=Math.max(b[2],b[3])*(m.state.wide?.025:.080);
 return [b[0]-pad,b[1]-pad,b[2]+2*pad,b[3]+2*pad];
}
function plot(m,former){
 const {state,focus,selected,choose}=m;
 const key=former?'former':'current',other=former?'current':'former';
 const box=frame(m);
 const seats=m.columns?m.columns[former?0:1]:m.seats.map(x=>({row:x.row,shape:x[key],is:x.row.district===(former?m.old:m.seat),district:x.row.district}));
 const scale=Math.max(box[2]/680,box[3]/374);
 const card=div('cart26');
 const map=svg('svg',{class:'map-plan26',viewBox:box.join(' '),preserveAspectRatio:'xMidYMid meet',role:'img','aria-label':names[focus.state]+' district '+(former?m.old:focus.district)+(former?' before':' after')+' redistricting'});
 const draw=(shape,fill,stroke,n,cls='')=>svg('path',{d:shape.d,fill,stroke,'fill-rule':'evenodd','stroke-width':n*scale,'stroke-linejoin':'round',class:cls});
 const setTint=(k,win)=>win?'#ffbd2c':k%2?'#56677f':'#61738b';
 const lines=svg('g'),labels=svg('g',{'pointer-events':'none'});
 for(const x of seats){
  const {shape:seat,row:r,district,is}=x;
  const changeOld=!!m.selectFormer&&former;
  const enabled=changeOld||!!r?.redrawn;
  const tint=setTint(district,is);
  const poly=draw(seat,tint,'#162537',1.65,'plan-shape26'+(enabled?' alters26':''));
  poly.dataset.seat=changeOld?'prior-'+district:r?.id||'';
  poly.append(svg('title',{},names[focus.state]+' • District '+district+(changeOld?' • Use as earlier district':enabled?' • Compare plans':' • Same populated blocks')));
  if(enabled)poly.addEventListener('click',e=>{e.stopPropagation();if(changeOld)m.selectFormer(district);else choose(r)});
  lines.append(poly);
 }
 lines.append(draw(selected[key],'#ffbf27','#fff',2.25,'selected-plan26'));
 if(state.outlined){
  const path=draw(selected[other],'none','#161e32',3.5,'selected-plan26');
  path.setAttribute('stroke-dasharray',[7*scale,4*scale].join(' '));
  const edge=draw(selected[other],'none','#efeffe',1.4,'selected-plan26');
  edge.setAttribute('stroke-dasharray',[7*scale,4*scale].join(' '));lines.append(path,edge);
 }
 const used=[];
 for(const x of [...seats.filter(x=>x.is),...seats.filter(x=>!x.is)]){
  const [px,py]=x.shape.p;
  const [xx,yy,w,h]=box,pl=(px-xx)/scale,pt=(py-yy)/scale;
  const hit=x.is;
  if(!hit&&(pl<14||pt<13||pl>w/scale-14||pt>h/scale-13||used.some(([x,y])=>Math.abs(x-pl)<35&&Math.abs(y-pt)<33)))continue;
  used.push([pl,pt]);
  const txt=svg('text',{x:px,y:py+1.8*scale,'text-anchor':'middle','dominant-baseline':'central','font-size':(hit?44:25)*scale,'font-family':'BBCond, sans-serif','font-weight':800,fill:hit?'#142039':'#fff',stroke:hit?'#ffd250':'#162337','stroke-width':(hit?5:3.5)*scale,'paint-order':'stroke',opacity:hit?1:.86},String(x.district));
  labels.append(txt);
 }
 map.append(lines,labels);
 const b=button('plan-full26',state.wide?'Zoom to this seat':'View the whole state',()=>m.change('wide'),icon(state.wide?'plus':'minus',24,3));
 card.append(map,b);return card;
}
const margin=arr=>100*(arr[0]-arr[1])/arr[2];
function half(m,a,former){
 const arr=former?m.before:m.after,delta=margin(arr);
 const heading=m.campaign?(former?m.study.prev.year:m.study.plan.year)+' lines   |   '+m.focus.state+'-'+(former?m.old:m.seat):(former?'2024 lines':'2026 lines')+(m.old!==m.seat?'   |   '+m.focus.state+'-'+(former?m.old:m.seat):'');
 const header=div('plan-head26',flexText(heading,'plan-year26'),flexText(Math.abs(delta)<.05?'Even':(delta>0?'D':'R')+'+'+Math.abs(delta).toFixed(1),'plan-diff26'));
 header.lastChild.style.setProperty('--party',hue[delta>0?'D':delta<0?'R':'I']);
 const plotPart=plot(m,former),strip=div('plan-votes26');
 for(const [i,name] of (m.choice?.last||['Harris','Trump']).entries()){
  const c=div('plan-slab26',div('plan-vote-text26',flexText(name,'plan-last26'),flexText(fmt(arr[i]),'plan-total26')),flexText(digits(arr[i],arr[2])+'%','plan-pct26'));
  c.style.setProperty('--party',i?hue.R:hue.D);strip.append(c);
 }
 return div('plan-half26',header,plotPart,strip);
}
function sourcePanel(m){
 const {focus,pop,total}=m;
 const drawer=div('plan-picker26 data26');
 const cap=div('plan-cap26',flexText('Where the new district came from','plan-title26'),button('close-plan26','Back to maps',()=>m.change('sources'),icon('close',26)));
 if(m.campaign){
  drawer.append(cap);
  if(total){
   drawer.append(div('pop-label26','Estimated residents by '+m.study.prev.year+' district'));
   for(const e of pop){
    const b=button('origin26 changed26','Compare with former district '+e.key,()=>m.selectFormer(e.key));
    const bar=div('origin-ink26');bar.style.width=e.n*100/total+'%';
    b.append(bar,span('',focus.state+'-'+e.key),span('',fmt(e.n)),span('',digits(e.n,total)+'%'));drawer.append(b);
   }
  }else drawer.append(div('pop-label26 info26','Population overlap unavailable'));
  const label=d=>d.own?'saved campaign count':d.kept?'saved allocation':'estimated from county results';
  drawer.append(div('pop-label26 info26',m.study.prev.year+' • '+label(m.choice.former)+'   /   '+m.study.plan.year+' • '+label(m.choice.current)));
  return drawer;
 }
 drawer.append(cap,div('pop-label26','Residents by 2024 district • 2020 Census'));
 for(const entry of pop.slice().sort((a,b)=>b.n-a.n)){
  const row=button('origin26 changed26','Compare with former '+names[focus.state]+' district '+Number(entry.key),()=>m.selectFormer(entry.key));
  const bar=div('origin-ink26');bar.style.width=(entry.n*100/total)+'%';
  row.append(bar,span('',focus.state+'-'+Number(entry.key)),span('',fmt(entry.n)),span('',digits(entry.n,total)+'%'));
  drawer.append(row);
 }
 drawer.append(div('pop-label26 info26',m.choice.year+' President • '+(m.choice.year===2024?'The Downballot':'Est. • DRA, VEST and FEC')));
 return drawer;
}
function switcher(m){
 const box=div('plan-picker26');
 box.append(div('plan-cap26',flexText('Redistricted seats','plan-title26'),button('close-plan26','Back to maps',()=>m.change('menu'),icon('close',26))));
 const container=div('picker-seats26');
 for(const r of m.rows){
  const chip=button('plan-pick26'+(m.focus===r?' chosen26':''),names[r.state]+' district '+r.district,()=>m.choose(r),span('',r.state),span('',r.district));
  chip.dataset.seat=r.id;container.append(chip);
 }
 container.dataset.stack='plan';box.append(container);return box;
}
function redistricting(v,a){
 const m=linesModel(v,a);if(!m)return null;
 const {state,focus,index,rows,move,change,before,after}=m;
 const host=div('suite26 boundary26');
 const close=button('return-plan26','Close comparison • Esc',a.closePanel,icon('close',29,3));
 const label=button('plan-logo26','House scoreboard',()=>a.score('usHouse','redrawn'),flag(),span('','House'));
 const heading=button('region-plan26','Pick another district',()=>change('menu'),flexText(names[focus.state]+'  |  District '+focus.district,'plan-state26'),icon('down',28,3.5));
 const draw=penKeys(a);
 const title=div('plan-top26',label,heading,draw,close);
 if(m.waiting){
  host.classList.add('plan-wait26');
  host.append(title,div('wait-now26',flexText(m.pending?'Loading district maps':'Both maps are unavailable for this seat','center'),
   button('wait-action26','Open the next seat',()=>move(1),'Next district',icon('right',24,3)),
   button('wait-action26','Choose another district',()=>a.score('usHouse','redrawn'),'All redistricted seats')));
  host.dataset.waiting=focus.state;host.controlKey=e=>{if(e.key.toLowerCase()==='z'){a.closePanel();return true}return false};
  return host;
 }
 const titleText=button('cycle-plans26','Use another election on both maps • E',m.next,
  flexText(m.campaign?m.choice.year+' '+office(m.choice.type)+'  •  Est. by district':m.choice.year+' presidential vote'+(m.choice.year===2024?'':'  •  Est. by district'),'key-plan26 center'),icon('right',26,3));
 const key=div('plan-key26',titleText,button('btn-plan26'+(state.outlined?' on26':''),'Show other boundary on both maps • O',()=>change('outlined'),span('outline-sym26'),'Overlay'));
 const maps=div('plan-pair26',half(m,a,true),half(m,a,false));
 const diff=margin(after)-margin(before);
 const shift=div('line-effect26',flexText(Math.abs(diff)<.05?'No shift':(diff>0?'D':'R')+'+'+Math.abs(diff).toFixed(1),'shift-plan26 center'),span('','Margin shift'));
 shift.style.setProperty('--party',hue[Math.abs(diff)<.05?'I':diff>0?'D':'R']);
 const go=button('go-plan26','Open '+v.frame.year+' election result',()=>a.choose(focus),flexText(v.frame.year+' result','center'),icon('right',21,3));
 const sequence=div('sequence26',
  button('turn-plan26','Previous seat',()=>move(-1),icon('left',27,3)),
  button('index-plan26','Choose district • '+(index+1)+' of '+rows.length,()=>change('menu'),flexText(focus.state+'-'+focus.district,'center')),
  button('turn-plan26','Next seat',()=>move(1),icon('right',27,3)));
 const sources=m.campaign&&!m.total?button('plan-sources26','District details',()=>change('sources'),flexText('Sources','sources-pct26'),icon('right',20,3)):
  button('plan-sources26',m.campaign?'Estimated residents by former district':'Source districts by 2020 population',()=>change('sources'),flexText(digits(m.total-m.same,m.total)+'%','sources-pct26'),
   div('sources-text26',flexText(m.campaign?'Est. residents from':'Of residents from',''),flexText('other districts','')),icon('right',20,3));
 const foot=div('plan-bottom26',sequence,sources,shift,go);
 host.dataset.seat=focus.id;
 host.append(title,key,maps,foot);
 const cancel=()=>{
  if(state.sources||state.menu){state.sources=state.menu=false;a.repaintPanel();return true}
  return false;
 };
 if(state.menu||state.sources){
  const shade=div('plan-pop26',state.menu?switcher(m):sourcePanel(m));
  shade.addEventListener('click',e=>{if(e.target===shade)cancel()});
  host.append(shade);
 }
 host.goBack=cancel;
 host.controlKey=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return false;
  const k=e.key.toLowerCase();
  if(k==='z'){a.closePanel();return true}
  if(state.menu||state.sources)return false;
  if(k==='arrowleft'||k==='arrowright'){move(k==='arrowright'?1:-1);return true}
  if(k==='o'){change('outlined');return true}
  if(k==='e'){m.next();return true}
  if(k==='0'){change('wide');return true}
  return false;
 };
 return host;
}
module.exports={redistricting,linesModel};
