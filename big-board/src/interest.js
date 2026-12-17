'use strict';
// Companion to both the House map and its scoreboard. The same underlying
// seat objects power the grid, drawer, left screen and redistricting view.
const {div,button,span,flexText,icon,clip}=require('./ui');
const {sequence}=require('./rotation');
const {selected}=require('./scoreboard');
const {sideHeading,listOfSeats,sortName,houseNumbers}=require('./raceview');
const subjects=[
 ['redrawn','Redistricted seats'],['dem','Democratic targets'],['demPlus','Democratic targets +'],
 ['rep','Republican targets'],['repPlus','Republican targets +'],['latino','R Latino'],
 ['waiting','Uncalled'],['flips','Flips'],['close','Closest races'],['all','All districts']
];
function interest(v,a,change,go,rerender,lines=false){
 const f=v.frame,rows=v.races,book=a.session;
 const count=houseNumbers(rows);
 const tabs=subjects.filter(([key])=>{
  if(lines)return key==='redrawn';
  if(key==='redrawn')return f.settings.midterms||!!f.settings.lineStudy;
  if(key==='latino')return f.settings.midterms;
  if(key==='repPlus')return !f.settings.midterms;
  if(key==='waiting')return count.uncalled>0;
  if(key==='flips')return count.flipped.length>0;
  if(key==='close')return rows.some(r=>r.total>0&&r.cs.length>1);
  return true;
 });
 const current=tabs.find(([key])=>key===book.interest26)||tabs[0];
 const [page,title]=current;
 const next=step=>{
  const i=tabs.indexOf(current);
  book.interest26=tabs[(i+step+tabs.length)%tabs.length][0];rerender();
 };
 let selection=selected({f,v,rows,count,state:{page},house:true});
 if(page!=='close')selection.sort(sortName);
 const flipOrder=v.reading?.redraw&&page==='flips';
 const pageOne=v.reading?.key==='lucas'&&page==='redrawn';
 if(flipOrder||pageOne){
  // Preserve the visible leading pair in each row without hiding any
  // of the other districts or imposing the sequence on campaign maps.
  const order=(flipOrder?'UT-01 TN-04 TX-15 CA-01 LA-05 CA-22 CA-48 TX-23 OH-07 OH-15':
    'AL-01 FL-08 FL-09 FL-11 FL-12 FL-13 FL-14 FL-15 FL-16 FL-17 FL-18 FL-19 FL-20 FL-21 FL-22 FL-23').split(' ');
  const leading=order.map(k=>rows.find(q=>q.ref===k)).filter(Boolean);
  if(flipOrder)selection=rows.filter(r=>r.redrawn&&(r.gain||r.lead&&r.priorParty&&r.lead.party!==r.priorParty)).sort(sortName);
  selection=[...leading,...selection.filter(q=>!order.includes(q.ref))];
 }
 const head=sideHeading(v,'Races of interest',pageOne||flipOrder?'':'House',change);
 const nav=div('interest-head26');
 if(!lines)nav.append(button('next-interest26','Previous House list',()=>next(-1),icon('left',21,3)));
 const titleButton=button('interest-label26',lines?'Open redistricted seat grid':'See '+title.toLowerCase()+' on the scoreboard',()=>a.score('usHouse',page),flexText(flipOrder?'Redistricting states flip board':pageOne?'Redistricted seats board':title,'center'));
 nav.append(titleButton);
 if(!lines)nav.append(button('next-interest26','Next House list',()=>next(1),icon('right',21,3)));
 const hit=q=>go?go(q):a.choose(q);
 const table=selection.length?listOfSeats(selection,v,a,hit,'margin'):null;
 if(lines||!table){
  // The linked redistricting inspector keeps the highlighted seat in view
  // while the operator steps through seats on the map.
  const body=div('scroll26 interest-scroll26',table||div('interest-blank26','No races on this ballot'));
  body.dataset.subject=page;
  return div('pack26 interest26',head,nav,body);
 }
 const body=sequence('interest-'+page,table,null,2,8);
 const strip=body.querySelector('.page-strip26');
 const footer=div('interest-footer26');
 const navKey=(dir,label,arrow)=>button('next-batch26',label,()=>strip.move?.(dir),icon(arrow,20,3));
 const multi=selection.length>16;
 if(multi)footer.append(navKey(-1,'Previous 16 races','left'));
 const compare=page==='redrawn';
 const jump=compare?()=>a.lines(v.race):()=>a.score('usHouse',page);
 const center=button('open-lines26',compare?'Compare old and new lines • Z':'Open the scoreboard • Y',jump,
  flexText(compare?'Compare maps':'Scoreboard','center'));
 if(multi)center.append(span('watch-index26'));
 footer.append(center);
 if(multi)footer.append(navKey(1,'Next 16 races','right'));
 body.append(footer);
 return div('pack26 interest26',head,nav,body);
}
module.exports={interest};
