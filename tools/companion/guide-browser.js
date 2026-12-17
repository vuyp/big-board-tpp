const {data,sections,campaigns}=catalog;
const d=document,$=s=>d.getElementById(s),all=s=>[...d.querySelectorAll(s)];
const href=q=>'Big%20Board%20-%20Interactive.html#clean&'+q;
const tag=(name,cls,content='')=>{const el=d.createElement(name);el.className=cls;el.textContent=content;return el};
const stops=sections.map(([key])=>data.findIndex(q=>q.key===key));
const group=i=>stops.findLastIndex(k=>k<=i);
const tabs=all('#tabs button');
let current=data.findIndex(q=>q.key==='ohio'),chapter=-1,page='studio';
const full=$('full');
const addText=(name,val)=>$(name).textContent=val;
function link(){
 // Keeping the fragment in the address makes it possible to bookmark a
 // moment. A file URL may not allow replaceState in some readers.
 try{history.replaceState(null,'','#'+(page==='studio'?data[current].key:page))}catch{}
}
let campaignNo=0;
function useCampaign(i){
 campaignNo=(i+campaigns.length)%campaigns.length;
 const img=campaigns[campaignNo];
 $('campaign-shot').src=img.preview;$('campaign-shot').alt='2038 campaign • '+img.label;
 $('campaign-tip').textContent=img.tip;
 for(const [j,b] of [...$('game-tabs').children].entries())b.setAttribute('aria-pressed',String(j===campaignNo));
 if(full.open)zoom();
}
for(const [i,q]of campaigns.entries()){
 const b=tag('button','shot-link',q.label);b.onclick=()=>useCampaign(i);$('game-tabs').append(b);
}
useCampaign(0);
function step(amount){
 if(page==='game')useCampaign(campaignNo+amount);
 else choose(current+amount);
}
function zoom(){
 if(page==='game'){
  const q=campaigns[campaignNo];
  $('large').src=q.preview;$('large').alt=$('campaign-shot').alt;addText('zoomcaption','2038 campaign   /   '+q.label);return;
 }
 const q=data[current];
 $('large').src=q.preview;$('large').alt=q.title+' • '+q.sub;
 addText('zoomcaption',q.position+'   /   '+q.title);
}
function choose(i,save=true){
 current=(i+data.length)%data.length;
 const q=data[current],family=group(current);
 $('still').src=q.preview;$('still').alt=q.title+' • '+q.sub;
 addText('heading',q.label);addText('caption',q.caption);addText('clock',q.position);
 addText('desc',q.title+'   /   '+q.sub);
 addText('number',String(current+1).padStart(2,'0'));addText('source',q.source);
 addText('hotkey',q.code);addText('tip',q.tip);
 $('launch').href=href('floor&studio='+q.key);
 $('watch').href=q.video;
 $('watch').title='Open NBC’s 2026 Kornacki Cam at '+q.position+' on YouTube';
 if(chapter!==family){
  chapter=family;
  chapterKeys.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===family)));
  const entries=d.createDocumentFragment();
  for(let j=stops[chapter];j<(stops[chapter+1]??data.length);j++){
   const r=data[j];
   const pick=tag('button','entry');pick.dataset.index=j;
   const art=tag('div','thumb'),photo=d.createElement('img');
   photo.src=r.preview;photo.alt='';photo.width=1664;photo.height=936;
   art.append(photo,tag('span','stamp',r.position));
   pick.append(art,tag('span','ename',r.title));
   pick.title=r.position+' • '+r.sub;
   pick.addEventListener('click',()=>{choose(j);if($('enlarge').getBoundingClientRect().top<-48)window.scrollTo({top:0})});
   entries.append(pick);
  }
  $('moments').replaceChildren(entries);
 }
 for(const b of $('moments').children)b.setAttribute('aria-pressed',String(+b.dataset.index===current));
 if(full.open)zoom();
 if(save)link();
}
const chapterKeys=sections.map(([,title],i)=>{
 const b=tag('button','chapter',title);
 b.addEventListener('click',()=>choose(stops[i]));$('chapters').append(b);return b;
});
for(const b of all('.next,.prev'))b.onclick=()=>step(b.classList.contains('prev')?-1:1);
$('campaign-enlarge').onclick=$('enlarge').onclick=()=>{zoom();full.showModal()};
$('exit').onclick=()=>full.close();
full.addEventListener('click',e=>{if(e.target===full)full.close()});
function section(name,save=true){
 if(full.open)full.close();
 page=name;
 for(const node of all('.tab'))node.hidden=node.id!=='page-'+name;
 tabs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===name)));
 window.scrollTo(0,0);
 if(save)link();
}
document.querySelector('.brand').onclick=e=>{e.preventDefault();section('studio')};
for(const btn of tabs)btn.onclick=()=>section(btn.dataset.page);
$('tour').href=href('floor&tour');
for(const [word,hash,blurb]of [
 ['Election night','floor&coverage','Automatic 2026 coverage'],
 ['Louisiana','floor&runoff=0&seat=LA-05&play','December 12 runoffs'],
 ['Senate','floor&panel=senate','Build a majority'],
 ['New districts','floor&seat=TX-15&panel=redistricting','Compare map boundaries'],
 ['The Voter Poll','floor&panel=polling','House, Senate and governor'],
 ['Road to 270','year=2024&single&road','Try a 2024 path to victory'],
 ['Pennsylvania','year=2024&modern&state=PA&county=montgomery&history=1','2024 county comparisons'],
 ['Arizona','year=2020&classic&state=AZ&county=maricopa','2020 stacked layout'],
 ['NBC News poll','floor&panel=tracker','Final pre-election survey'],
 ['Issues','floor&panel=tracker&question=4','Party advantage on seven issues'],
 ['Maine • District 2','floor&seat=ME-02&panel=ranked','Inspect the ranked-choice rounds'],
 ['Closest House races','floor&seat=OH-09&panel=scoreboard&view=close','Compare district margins'],
 ['Key Senate races','floor&panel=keyPoll','Five contests from October to November'],
 ['Latino voters','floor&panel=telemundo','Three NBC News and Telemundo charts'],
 ['Texas • Five counties','floor&seat=SEN-TX&areas=population5&history=1','Compare the same places with 2024'],
 ['Georgia • Close in 2024','floor&seat=GOV-GA&areas=close&layer=shift','Track counties within five points in 2024'],
 ['Harris County • House','floor&seat=TX-02&detail&county=harris&panel=crossings','Compare nine district portions in Texas'],
 ['Independence Township','floor&seat=MI-09&town=2612540400&panel=crossings','See the two Michigan House returns']
]){
 const a=tag('a','more');
 a.href=href(hash);a.target='_blank';a.rel='noopener';
 a.append(tag('b','',word),tag('span','',blurb),$('launch').lastElementChild.cloneNode(true));
 $('more').append(a);
}
const norm=s=>s.toLowerCase().replace(/[\s+]/g,'');
$('filter').oninput=()=>{
 const term=norm($('filter').value);let count=0;
 for(const s of all('.set')){
  let n=0;
  for(const row of s.querySelectorAll('.shortcut')){
   row.hidden=!norm(row.textContent+' '+s.firstElementChild.textContent).includes(term);
   if(!row.hidden)n++;
  }
  s.hidden=!n;count+=n;
 }
 $('none').hidden=count>0;
};
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.tagName==='INPUT')return;
 if(page==='keys'&&e.key==='/'){$('filter').focus();e.preventDefault();return}
 const arrow=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
 if(page==='game'&&arrow&&(full.open||e.target.closest('.gamestills'))){
  e.preventDefault();step(arrow);if(!full.open&&e.target.closest('.shot-link'))$('game-tabs').children[campaignNo].focus({preventScroll:true});return;
 }
 if(page!=='studio')return;
 if(arrow){
  e.preventDefault();
  if(!full.open&&e.target.classList.contains('chapter')){
   const j=(chapter+arrow+stops.length)%stops.length;
   choose(stops[j]);chapterKeys[j].focus({preventScroll:true});
  }else{
   choose(current+arrow);
   if(!full.open&&e.target.classList.contains('entry'))$('moments').querySelector('[aria-pressed=true]').focus({preventScroll:true});
  }
 }
});
for(const box of [$('enlarge'),$('campaign-enlarge'),$('large')]){
 let a=null;
 box.addEventListener('touchstart',e=>{a=e.touches.length===1?e.touches[0]:null},{passive:true});
 box.addEventListener('touchend',e=>{
  if(!a||!e.changedTouches.length)return;
  const t=e.changedTouches[0],x=t.clientX-a.clientX,y=t.clientY-a.clientY;a=null;
  if(Math.abs(x)>45&&Math.abs(y)<Math.abs(x)*.5){
   if(e.cancelable)e.preventDefault();
   step(x<0?1:-1);
  }
 },{passive:false});
}
function fromLocation(){
 const key=location.hash.slice(1);
 const i=data.findIndex(q=>q.key===key);
 choose(i===-1?current:i,false);
 if(key!=='top'&&key!=='content')section(['game','keys','data'].includes(key)?key:'studio',false);
}
fromLocation();window.addEventListener('hashchange',fromLocation);
window.addEventListener('load',()=>requestAnimationFrame(()=>{if(!['#content','#top'].includes(location.hash))window.scrollTo(0,0)}));