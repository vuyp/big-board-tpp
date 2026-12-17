const path=require('path'),fs=require('fs'),es=require('esbuild');
const source='big-board';
const qa=false;
const b64=(sub,pathName,tag)=>'data:'+tag+';base64,'+fs.readFileSync(source+'/'+sub+'/'+pathName).toString('base64');
const fonts={},photos={};
let notes='';
for(const f of fs.readdirSync(source+'/fonts')){
 if(f.endsWith('.woff2'))fonts[f]=b64('fonts',f,'font/woff2');
 if(f.endsWith('.txt'))notes+='\n'+f+'\n'+fs.readFileSync(source+'/fonts/'+f,'utf-8')+'\n';
}
for(const p of fs.readdirSync(source+'/portraits'))if(p.endsWith('.jpg'))photos[p.split('.')[0]]=b64('portraits',p,'image/jpeg');
for(const p of fs.readdirSync(source+'/portraits/2026'))if(/\.(jpg|png)$/.test(p))photos['2026/'+p.split('.')[0]]=b64('portraits/2026',p,p.endsWith('.png')?'image/png':'image/jpeg');
for(const p of ['SOURCES.md','data/Comparisons.txt','data/District-years.txt','data/US-Atlas-license.txt','data/NH-Apache-2.0.txt','PORTRAITS.txt','data/Presidential-portraits.txt','data/Voter-Poll.txt'])if(fs.existsSync(source+'/'+p))notes+='\n'+fs.readFileSync(source+'/'+p,'utf-8')+'\n';
const data=JSON.stringify({fonts,photos});
const code=es.buildSync({entryPoints:['tools/companion/standalone.js'],bundle:true,define:{QA:JSON.stringify(qa)},loader:{'.css':'text'},platform:'browser',write:false,minify:true,legalComments:'inline',target:'chrome106',logLevel:'error'}).outputFiles[0].text;
const result='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=5"><meta name="theme-color" content="#222838"><title>Big Board • US election results, 2008–2026</title><style>html,body{background:#222838;color:white;font:600 17px/1.3 Arial,sans-serif;margin:0;overflow:hidden;width:100%;height:100%}#fail{position:fixed;bottom:16px;left:15px;background:#101622;padding:10px;z-index:2147483600}</style></head><body><main aria-label="Big Board • United States election archive"></main><noscript>Enable JavaScript to explore this offline election map.</noscript><div id="fail" hidden>Open this file in a current desktop web browser to explore the map.</div><script>const files='+data+';\n'+code.replace(/<\/script/gi,'<\\/script')+'</script><script type="text/plain" id="credits">'+notes.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
const file='dist/offline/Big Board - Interactive.html';fs.writeFileSync(file,result);
console.log(file,fs.statSync(file).size);
