'use strict';
const {div,span,button,svg,icon,flexText}=require('./ui');
const {wordmark}=require('./look');
const {penKeys}=require('./scoreboard');
// Three separate screens on NBC News • Top Story. The columns on the last
// slide refer to men in each age group, not to the entire survey sample.
const questions=[
 {title:'Feelings toward Donald Trump',tab:'Trump',group:['Men','Women'],labels:['Positive','Negative'],rows:[[33,23],[64,74]]},
 {title:'Congressional preference',tab:'Congress',group:['Men','Women'],labels:['Democrat','Republican'],rows:[[55,62],[39,31]]},
 {title:'Feelings toward Donald Trump',tab:'By age',group:['Men 18–49','Men 50+','Men 18–49','Men 50+'],labels:['Positive','Negative'],rows:[[24,45,35,34],[70,49,47,56]]}
];
function mast(){
 const lock=wordmark();
 ['#f0b521','#f67a1d','#e52645','#73439c','#167dc0','#36a465'].forEach((h,i)=>lock.querySelectorAll('path')[i].setAttribute('fill',h));
 const t=svg('svg',{viewBox:'0 0 54 54',class:'tm-letter26','aria-hidden':'true'},
  svg('path',{fill:'#af0c23',d:'M3 3 Q18 -1 29 13 H51 V30 Q37 26 27 44 H23 C21 29 9 24 3 30Z'}),
  svg('path',{fill:'#ce1531',d:'M50 4 Q39 1 30 10 L19 20 V52 H34 V27 Q43 17 50 18Z'}),
  svg('path',{fill:'#f52240',d:'M3 3 Q21 1 34 20 V52 H29 C29 29 17 21 3 20Z'}));
 return div('tm-logo26',lock,div('tm-sep26'),t,span('tm-name26','Telemundo'),span('tm-poll26','Poll'));
}
function telemundo(v,a){
 if(!v.frame.settings.midterms||v.frame.settings.runoff)return null;
 const q=a.session.tm26??={index:0,focus:null};
 const update=data=>{Object.assign(q,data);a.repaintPanel()};
 const select=i=>update({index:(i+questions.length)%questions.length,focus:null});
 const move=d=>select(q.index+d);
 const focus=i=>update({focus:q.focus===i?null:i});
 const b=questions[q.index];
 const shell=div('suite26 tm26'+(q.index===2?' tm-history26':''));
 shell.dataset.index=q.index;
 shell.append(button('tm-hat26','Return to NBC News polls',()=>a.panel('tracker'),mast()),
  button('tm-title26','Next question • Right arrow',()=>move(1),flexText(b.title,'tm-tx26 center')));
 const matrix=div('tm-matrix26');
 const top=div('tm-axes26',span('tm-space26'),div('tm-dates26',flexText('Now','center')));
 if(q.index===2)top.append(div('tm-dates26',flexText('Sept. 2024','center')));
 matrix.append(top,div('tm-groups26',span('tm-space26'),...b.group.map(label=>flexText(label,'tm-header26 center'))));
 for(const [i,row]of b.rows.entries()){
  const cell=button('tm-row26'+(q.focus===i?' chosen26':q.focus!=null?' dim26':''),b.labels[i]+' • Highlight',()=>focus(i),
   flexText(b.labels[i],'tm-vote26'));
  for(const [j,num]of row.entries()){
   const tile=div('tm-grid26'+(j>1?' earlier26':''),span('',num),span('tm-pct26','%'));
   tile.dataset.percent=num;cell.append(tile);
  }
  matrix.append(cell);
 }
 const rail=div('s26-rail rk-rail26',penKeys(a));
 for(const [i,item] of questions.entries())rail.append(button('s26-select'+(i===q.index?' selected26':''),item.title+' • '+item.tab,()=>select(i),flexText(item.tab,'center')));
 rail.append(button('s26-select','Key Senate races • R',a.keyRaces,flexText('Key races','center')),div('rail-push26'),
  button('s26-select s26-label','November pre-election survey • L',()=>a.panel('tracker'),flexText('NBC poll','center')),
  button('s26-select return26','Return to election • Esc',a.closePanel,icon('close',16),span('','Back')));
 shell.append(matrix,button('tm-foot26','Next question • Right arrow',()=>move(1),
  flexText('Among 800 Latino registered voters nationwide, 9/21–9/28, MOE ±3.46%','tm-source26')),rail);
 shell.controlKey=e=>{
  if(e.ctrlKey||e.shiftKey||e.altKey)return false;
  const k=e.key.toLowerCase();
  if(k==='arrowright'||k==='arrowleft')move(k==='arrowleft'?-1:1);
  else if(k==='arrowup'||k==='arrowdown')focus(k==='arrowup'?0:1);
  else if(k==='l')a.panel('tracker');
  else if(k==='r')a.keyRaces();
  else return false;
  return true;
 };
 return shell;
}
module.exports={telemundo,questions};
