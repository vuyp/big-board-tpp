'use strict';
const {clean}=require('./names');

// A statewide candidate may belong to a mod's roster instead of TPP's
// candidate list. County rows copy these hints, saved views omit them.
const roster=Symbol('statewide portrait');
function identify(c,office,state,person){
 c[roster]={office,state,person};
}
function key(c){
 const seat=c[roster];
 return seat?seat.office+'|'+seat.state:'';
}
function lookup(c,year,find,env=globalThis){
 const seat=c[roster],id=c.id,name=clean(c.name);
 const matches=person=>Array.isArray(person)&&!!name&&
  (id==null||String(person[111])===String(id))&&
  (!seat||!person[127]||String(person[127]).toUpperCase()===seat.state)&&
  clean([person[4],person[5]].join(' '))===name;
 if(seat&&matches(seat.person))return seat.person;
 if(id!=null){
  if(seat)try{
   const person=env.bmStatewideOffices?.getCharacter?.(id);
   if(matches(person))return person;
  }catch{}
  try{
   const person=find?.([id])?.find(matches);
   if(person)return person;
  }catch{}
 }
 if(!seat)return null;
 try{
  const {office,state}=seat,lg=env.lieutenantGovernor;
  const book=office==='ltGovernor'?lg?.elections:office==='attorneyGeneral'?lg?.agElections:
   lg?.statewide?.find(item=>item.key===office)?.elections;
  const ballot=book?.existingYear?.(year)?.states?.[state];
  if(!ballot)return null;
  const entries=[...Object.values(ballot.fields||{}).flat(),...(ballot.independents||[]),...Object.values(ballot.nominees||{})];
  const people=entries.map(entry=>entry?.candidate).filter(matches);
  // A nominee is often also in the primary field. Never guess between
  // different people with the same name when a result has no ID.
  if(people.length&&new Set(people.map(p=>p[111]??p)).size===1)return people[0];
 }catch{}
 return null;
}
module.exports={identify,key,lookup};
