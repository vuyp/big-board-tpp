'use strict';
/*
 * A separate reference board of real-world elections. Never import
 * this module for game returns. State totals are the FEC results. Local counts
 * are independently reported and never substituted for the state canvass.
 */
const {candidate,summarise,makeFrame}=require('./results');
const {ids,names,clean}=require('./names');
const {svg,div,span,colors}=require('./ui');
const raw=require('../data/history.json');
const minor=require('../data/notable.json');
const towns24=require('./municipal');
const presidentialYears=Object.keys(raw).map(Number).sort((a,b)=>b-a);
const years=[2026,...presidentialYears];
const tickets={
 2024:['Kamala Harris','Donald Trump'],2020:['Joe Biden','Donald Trump'],2016:['Hillary Clinton','Donald Trump'],
 2012:['Barack Obama','Mitt Romney'],2008:['Barack Obama','John McCain']
};
const battlegrounds=['AZ','GA','MI','NC','NV','PA','WI'];
function archive(){
 const byYear=new Map(),countyStore=new Map(),shapes=new Map();
 function row(year,s,values,local=null){
  const [d,r,t,dev,rev]=values;
  const cs=tickets[year].map((name,i)=>candidate({name,party:i?'R':'D'},i,i?r:d));
  cs[0].ev=dev||0;cs[1].ev=rev||0;
  const notable=Object.entries(minor[year+s+(local?.id||'')]||{}).map(([name,v],i)=>({i:-2-i,other:true,name,last:name,v,party:'I'}));
  const id=local?local.id:'us:'+year+':'+s;
  return summarise({id,type:'president',state:s,year,label:'President',district:null,party:null,stage:'general',start:0,
    name:local?.name,fips:local?.fips,cs,notable,weight:(dev||0)+(rev||0),counted:1,done:true,status:'final',hasCounties:!local,hasTowns:!local&&year===2024&&(s==='MI'||towns24.states.has(s)),expected:t,
    unmapped:!!local?.unmapped,region:s==='AK'?'District':'County',battleground:year===2024?battlegrounds.includes(s):undefined},
    d===r?-1:d>r?0:1,Math.max(0,t-d-r));
 }
 function local(year,s){
  const name=year+s;if(countyStore.has(name))return countyStore.get(name);
  if(!shapes.has(s))shapes.set(s,new Map(require('../data/'+s+'.json').map(geo=>[geo.k,geo])));
  const src=raw[year][s],items=new Map();
  for(const [id,values] of Object.entries(src.c)){
   const shape=shapes.get(s).get(id),geo=shape?.n||id;
   const basis=s==='DC'?'District of Columbia':/ city$/i.test(geo)?geo:geo+(s==='LA'?' Parish':' County');
   items.set(id,row(year,s,values,{id,name:basis,fips:s==='CT'?null:shape?.f}));
  }
  for(const [label,values] of Object.entries(src.special||{})){
   const id='special-'+clean(label);
   items.set(id,row(year,s,values,{id,name:label,unmapped:true}));
  }
  countyStore.set(name,items);return items;
 }
 function at(year){
  if(!byYear.has(year)){
   const rows=ids.map(s=>row(year,s,raw[year][s].t));
   byYear.set(year,new Map(rows.map(r=>[r.state,r])));
  }
  return byYear.get(year);
 }
 function history(r,county,before){
  return presidentialYears.filter(y=>y<before).map(y=>county?local(y,r.state).get(county):at(y).get(r.state)).filter(Boolean);
 }
 let midterm,michigan;
 const northeastern=new Map();
 function municipal(r){
  if(!r?.hasTowns||r.year!==2024)return null;
  if(r.state==='MI')return michigan||=require('./michigan').presidential(row,local(2024,'MI'));
  if(!northeastern.has(r.state))northeastern.set(r.state,towns24.municipal24(r,row,local(2024,r.state)));
  return northeastern.get(r.state);
 }
 function frame(year=2026){
  if(+year===2026)return midterm||(midterm=require('./midterms').midtermFrame({row,local,history,years}));
  year=+year;if(!years.includes(year))return null;
  return makeFrame({year,t:1,week:45,max:1,base:0,mode:'archive',races:[...at(year).values()],locals:r=>[...local(year,r.state).values()],
   history,settings:{years,reference:true,canvass:true,municipal}});
 }
 let full;
 function latest(year=2026){
  if(+year!==2026)return frame(year);
  return full||(full=require('./night26').resultsThroughRunoff(frame(2026)));
 }
 return {frame,latest,years,local};
}
// The original photos are displayed unchanged through fitted SVG windows.
// Source images and government credits are listed in SOURCES.md.
const framing={
 ...require('../data/other-tickets.json'),
 Trump:[500,633,'43 37 397 447','M0 626V385Q52 369 129 347Q143 344 157 309L155 281Q141 282 136 265Q126 245 125 218L129 217Q118 195 129 185L124 171Q124 154 136 144Q135 110 164 102Q195 74 239 77Q258 83 276 83Q296 86 312 98L347 135Q350 148 338 155Q347 177 341 192Q351 215 340 230Q339 274 326 280Q322 282 325 291Q328 320 304 345L309 353Q441 396 478 425L500 514V632Z'],
 Harris:[500,625,'67 42 372 418','M0 625L28 457L43 378Q45 355 58 355L126 339L118 309L109 302Q143 307 151 277L151 251L135 243L138 218Q142 147 192 107Q232 64 278 78Q313 80 339 131Q352 158 363 194Q380 238 354 275Q343 293 365 280Q377 295 369 311Q392 320 398 304L394 319L405 340L453 363C476 362 471 408 476 453L493 556V625Z'],
 Biden:[500,625,'79 33 344 387','M0 625V476Q6 397 26 364Q92 334 163 316Q178 307 193 293L192 270L180 246Q162 247 159 198Q153 165 164 172Q152 117 183 89Q221 52 269 64Q317 68 330 105Q339 123 335 176Q347 176 338 216Q332 250 321 250Q312 274 306 284L308 296L338 323L446 370Q491 386 500 480V625Z'],
 Clinton:[450,550,'0 25 450 504','M0 550L0 524L83 502Q147 474 160 443L168 432L168 412Q147 407 134 377Q112 372 101 296Q56 242 69 198Q59 146 94 105L149 67L180 53Q219 34 256 76Q328 71 354 126L362 221L354 278L339 319L329 373L307 395L311 421Q341 409 351 430L365 450L399 474Q429 477 450 493V550Z'],
 Obama:[500,624,'117 1 260 293','M66 420L93 263L182 223L201 207L201 192L190 145Q176 155 170 118Q165 93 180 102Q172 63 199 34Q233 3 274 24Q311 44 310 102Q327 89 316 127Q313 157 303 146Q297 175 289 188L303 210L343 226L415 261L415 452Z'],
 Romney:[450,550,'41 0 379 426','M0 550V329L94 299L132 259L144 247L146 226Q129 211 134 156Q109 79 167 49Q211 12 275 31L289 46Q322 39 337 91Q345 116 328 150L318 184Q320 212 307 231Q304 280 268 310L320 334L364 359Q390 385 380 437V550Z'],
 McCain:[960,1216,'129 20 742 835','M48 1216L141 787Q163 714 226 688L398 611L391 571Q319 540 328 424L322 355Q294 222 378 133Q476 19 629 134Q718 199 700 351Q727 321 686 464L673 520L747 601L960 697V1216Z']
};
let clipId=0;
function referenceFaces(uri){
 const addresses=new Map();
 return c=>{
  const host=div('headshot still-head');host.setAttribute('aria-hidden','true');
  if(c.reference26){
   host.classList.add('head26');
   if(c.photo&&/^[a-z0-9_-]+$/i.test(c.photo)){
    const key='2026/'+c.photo,shape=require('../data/windows26.json')[c.photo];
    if(!addresses.has(key)){try{addresses.set(key,uri(key,shape?.[4]?'png':'jpg'))}catch{addresses.set(key,null)}}
    if(addresses.get(key)){
     if(shape){
      const [width,height,viewBox,d]=shape,maskId='bb26-c-'+(++clipId);
      const img=svg('image',{href:addresses.get(key),width,height,'clip-path':'url(#'+maskId+')'});
      const win=svg('svg',{class:'archive-portrait fitted26',viewBox,preserveAspectRatio:'xMidYMax meet','aria-hidden':'true','data-portrait':c.photo},
       svg('defs',{},svg('clipPath',{id:maskId},svg('path',{d}))),img);
      host.append(win);return host;
     }
     const image=document.createElement('img');image.src=addresses.get(key);image.alt='';image.draggable=false;
     image.className='office-image';image.dataset.portrait=c.photo;
     host.append(image);return host;
    }
   }
   // The studio uses a party slab for an unphotographed candidate.
   const tile=span('party-medal26',c.rawParty||c.party);
   tile.dataset.party=c.rawParty||c.party;
   host.classList.add('head-monogram');host.append(tile);
   return host;
  }
  const cfg=framing[c.last];
  if(!cfg){host.append(span('party-block',c.party));return host}
  const [w,h,box,d]=cfg,id='bb-face-'+(++clipId);
  if(!addresses.has(c.last))addresses.set(c.last,uri(c.last));
  const img=svg('image',{href:addresses.get(c.last),x:0,y:0,width:w,height:h,'clip-path':'url(#'+id+')'});
  const root=svg('svg',{class:'archive-portrait'+(c.preset?' fitted26 preset26':''),viewBox:box,preserveAspectRatio:c.preset?'xMidYMax meet':'xMidYMin slice','data-preset':c.preset||null,'aria-hidden':'true'},
   svg('defs',{},svg('clipPath',{id},svg('path',{d}))),img);
  host.append(root);return host;
 };
}
module.exports={archive,referenceFaces,years,tickets};