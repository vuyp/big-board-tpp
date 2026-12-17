'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=f=>fs.readFileSync(f),txt=f=>file(f).toString('utf8');
const b64=(mime,path)=>'data:'+mime+';base64,'+file(path).toString('base64');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const source='big-board',styles=txt('tools/companion/guide.css');
let faces='',licenses='';
for(const [family,name,weight] of [['Cond','roboto-condensed-latin-wght-normal','100 900'],['Title','anton-latin-400-normal','400'],['Narrow','oswald-latin-wght-normal','200 700'],['News','archivo-latin-standard-normal','100 900']]){
 faces+='@font-face{font-family:'+family+';font-weight:'+weight+';font-style:normal;font-display:swap;src:url('+b64('font/woff2',source+'/fonts/'+name+'.woff2')+') format("woff2")}\n';
}
for(const f of fs.readdirSync(source+'/fonts'))if(f.endsWith('LICENSE.txt'))licenses+='\n'+f+'\n'+txt(source+'/fonts/'+f);
for(const f of ['data/US-Atlas-license.txt','data/NH-Apache-2.0.txt','data/Comparisons.txt','data/District-years.txt','data/Presidential-portraits.txt','data/Voter-Poll.txt','PORTRAITS.txt'])licenses+='\n'+f+'\n'+txt(source+'/'+f);
const {stops}=require('../../big-board/src/views'),{legend,sections}=require('../../big-board/src/tour');
const cues=require('./footnotes'),ctrl=require('./handbook');
const when=p=>p.split(':').reduce((a,b)=>60*a+Number(b),0);
const data=stops.map(q=>{
 const {key,title,position,sub}=q;
 assert.ok(cues[key]);
 const [label,caption,code,tip]=cues[key];
 const preview=b64('image/jpeg','tools/companion/preview/guide-'+key+'.jpg');
 const video='https://www.youtube.com/watch?v=b043z24ErQk&t='+when(position)+'s';
 return {key,title,position,sub,source:legend(q),label,caption,code,tip,preview,video};
});
assert.equal(stops.length,Object.keys(cues).length);
const campaigns=[
 ['in22','Percent in','Select House, open a district and choose Layers → Percent in. PA-07 is 70% in. The five percentages inside the outline track the five local portions.'],
 ['county22','Local vote','Est. vote marks the modeled local result for Lehigh in PA-07. McGowan leads here while Baker leads the district. Press ] for the previous presidential vote.'],
 ['cross22','Split county','Press Shift+H to compare Lehigh County across three seats. Local vote shows just the part in each seat. Choose Full districts for each entire race.'],
 ['sample','Two races','Hold Georgia on the left with Shift+K. Search for TX-02 with F and press Shift+Z to zoom to the district.'],
 ['counties','Five counties','On the Georgia Senate map, press Shift+S and pick the five largest counties by population. E shows their remaining vote.'],
 ['polls','Polls','Press Shift+U and R to compare close Senate polls. These five races were the closest by decided vote in this campaign.'],
 ['votes','Returns','On Key races, choose Vote and press M to see the leaders’ vote totals. The states stay in their polling order.'],
 ['portions','Districts','Select Fulton County, press Shift+H and choose Full districts. In this campaign four districts cross the county.'],
 ['paired','Hold a seat','Hold Georgia’s 3rd District beside the Fulton County Senate vote. Shift+K releases the result.']
].map(([file,label,tip])=>({preview:b64('image/png','tools/companion/preview/2038-'+file+'.png'),label,tip}));
function mdtext(s){
 return esc(s).replace(/\*\*(.*?)\*\*/g,'<b>$1</b>').replace(/[\x60](.*?)[\x60]/g,'<code>$1</code>').replace(/\[(.*?)\]\((.*?)\)/g,(_,name,link)=>{
  if(link.startsWith('https://'))return '<a rel="noreferrer" href="'+link+'" target="_blank">'+name+'</a>';
  return '<span>'+name+'</span>';
 });
}
function notes(){
 return txt(source+'/SOURCES.md').replace(/\r/g,'').replace(/\| Position \|[\s\S]*?### Election results/,'See the '+stops.length+' time links under Studio guide. Each one opens the corresponding position in the public recording.\n\n### Election results').split('\n\n').map(x=>{
  if(!x)return '';
  if(x.startsWith('#'))return '<h3>'+mdtext(x.replace(/^#+ /,''))+'</h3>';
  if(x.startsWith('- '))return '<ul>'+x.split('\n- ').map(q=>'<li>'+mdtext(q.replace(/^- /,''))+'</li>').join('')+'</ul>';
  return '<p>'+mdtext(x)+'</p>';
 }).join('');
}
const keys=ctrl.map(([name,sets])=>'<section class="set"><h3>'+esc(name)+'</h3><dl>'+sets.map(([k,d])=>'<div class="shortcut"><dt><kbd>'+esc(k)+'</kbd></dt><dd>'+esc(d)+'</dd></div>').join('')+'</dl></section>').join('');
const catalog=JSON.stringify({data,sections,campaigns}).replace(/<\/script/gi,'<\\/script');
const html=txt('tools/companion/guide.html').replace('/*GUIDECSS*/',()=>faces+styles)
 .replace('<!--SOURCES-->',notes).replace('<!--KEYS-->',()=>keys).replace('<!--LICENSES-->',()=>esc(licenses))
  .replaceAll('STUDIO_COUNT',String(stops.length))
 .replace('/*DATA*/',()=>catalog).replace('/*LOGIC*/',()=>txt('tools/companion/guide-browser.js'));
const out='dist/offline/Big Board - Guide.html';fs.writeFileSync(out,html);
console.log(out,data.length,fs.statSync(out).size);
