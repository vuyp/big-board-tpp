'use strict';
const {names,clean}=require('./names');
const {div,button,span,flexText,icon}=require('./ui');
const {hue,tick,flag}=require('./look');
const {photo}=require('../data/capitol.json');
function candidateRace(f,x){
 const rows=f.groups.get(x.chamber==='Senate'?'usSenate':'usHouse')||[];
 const match=[];
 for(const r of rows)if(!x.state||r.state===x.state)for(const c of r.cs){
  if(c.id!=null&&x.id!=null&&String(c.id)===String(x.id))return {r,c};
  if(c.party===x.party&&c.inc&&clean(c.name)===clean(x.name))match.push({r,c});
 }
 return match.length===1?match[0]:null;
}
function member(v,a,x){
 const standing=candidateRace(v.frame,x),r=standing?.r,c=standing?.c;
 const state=x.state&&names[x.state]?x.state:r?.state;
 const mark=r?.win?.i===c?.i&&!!r?.win;
 const sub=[x.party,state].filter(Boolean).join(' – ');
 const name=div('member-name26',flexText(x.name,'member-full26 center'),flexText(sub,'member-state26 center'));
 const topper=flexText(x.role,'member-role26 center');
 const portrait=div('member-photo26',div('bars26'),a.face(x),mark?tick():null);
 const line=r?button('leader26 linked26','Show '+x.name+' • '+(r.district?state+'–'+r.district:names[state]||x.chamber),()=>a.choose(r),topper,portrait,name):div('leader26',topper,portrait,name);
 line.style.setProperty('--party',hue[x.party]||hue.I);
 if(r)line.dataset.race=r.id;
 return line;
}
function leadership26(v,a){
 const leaders=v.frame.settings.leaders?.()||[];
 if(!leaders.length)return null;
 const host=div('suite26 members26');
 const head=div('tally-header26',button('tally-office26','Back to boards',()=>a.panel('moreBoards'),flag(),span('',v.frame.year)),
   button('tally-title26','Return to map',a.closePanel,flexText('Congressional leadership','title-text26')),
   button('member-draw26','Write on this board • P',a.writeOnPanel,icon('pen',32,2.4)),
   button('member-close26 panel-close','Close • Esc',a.closePanel,icon('close',33,3)));
 const pane=div('speaker26');
 for(const chamber of ['House','Senate']){
  const rows=leaders.filter(x=>x.chamber===chamber);if(!rows.length)continue;
  const token=div('member-symbol26');
  token.style.backgroundImage='url("'+photo+'")';
  const label=div('member-house26',token,flexText(chamber,'center'));
  const cell=div('leader-row26',label,...rows.map(x=>member(v,a,x)));
  pane.append(cell);
 }
 host.append(head,pane);
 return host;
}
module.exports={leadership26,candidateRace};
