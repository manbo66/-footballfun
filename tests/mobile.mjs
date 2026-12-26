import assert from 'node:assert/strict';
import {CDP} from './cdp.mjs';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const output=join(root,'reports');
const build=JSON.parse(await fs.readFile(join(output,'build.json'),'utf8'));
const reference=JSON.parse(await fs.readFile(join(root,'data/leagues/eng.1.json'),'utf8')).matches.center;
const profile=await fs.mkdtemp(join(output,'.test-chrome-'));
const flags=['--headless=new','--disable-gpu','--disable-background-networking','--no-default-browser-check','--no-first-run','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+profile,'--host-resolver-rules=MAP * ~NOTFOUND'];
const proc=spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',[...flags,...process.argv.slice(2),'about:blank'],{windowsHide:true,stdio:'ignore'});
proc.on('error',e=>console.error(e.message));
const wait=ms=>new Promise(f=>setTimeout(f,ms));
let c,p;const exceptions=[];
const timer=setTimeout(()=>{proc.kill();process.exit(1)},60000);
try {
let port;
for(let i=0;i<80 && !port;i++){await wait(100);try{port=parseInt(await fs.readFile(join(profile,'DevToolsActivePort'),'utf8'),10)}catch{}}
assert.ok(port,'Chrome failed to start. Check CHROME_PATH');
c=await CDP.connect(port);p=await c.page();
await p.send('Runtime.enable');c.on('Runtime.exceptionThrown',(e,sid)=>{if(sid===p.sessionId)exceptions.push(e.exceptionDetails.text)});


await p.send('Network.enable');await p.send('Network.setBlockedURLs',{urls:['http://*','https://*']});
const url=new URL('../dist/index.html',import.meta.url).href;
const size=width=>p.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<=768});
await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'const ActualDate=Date; window.Date=class extends ActualDate {constructor(...a){super(...(a.length?a:["'+reference+'T12:00:00"]))}};'});
await size(375);await p.send('Page.navigate',{url});
for(let i=0;i<50;i++){if(await p.eval('!!document.querySelector("#standingsBody tbody tr")'))break;await wait(100)}
const snap=async key=>{await wait(90);const {data}=await p.send('Page.captureScreenshot',{format:'png'});await fs.writeFile(join(output,'mobile-'+key+'.png'),Buffer.from(data,'base64'))};
console.log(await p.eval('document.title+" "+document.querySelector("#standingsMeta")?.textContent'));
await p.eval('tabStandings.click()');await snap('standings');
await p.eval('tabPlayers.click(); document.querySelector("[data-player-category=rating]").click()');await size(320);await snap('rating');
assert.ok(await p.eval('playersMeta.textContent.includes("离线快照")'));
const decoded=await p.eval('('+ (async function(){
  const source=document.querySelector('script').textContent;
  let count=0;
  for(const key of ['EMBEDDED_BADGES','EMBEDDED_PHOTOS']){
    const map=JSON.parse(source.split('var '+key+' = ')[1].split(';'+String.fromCharCode(10))[0]);
    const urls=[...new Set(Object.values(map))];
    for(let i=0;i<urls.length;i+=32)await Promise.all(urls.slice(i,i+32).map(async url=>{
      const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth)throw Error(key);count++;
    }));
  }
  return count;
}).toString()+')()');
console.log('WebP decoded',decoded);
await p.eval('tabMatches.click()');await snap('matches');
await p.eval('tabStandings.click();document.querySelectorAll("#leagueTabs button")[5].click()');await snap('ucl');
const inspect=()=>{
 let errors=[];let seen=0;
 for(const e of document.querySelectorAll('html,body,.wrap,.tabs,.tab,.bar,.seg,.day,.days,.week-nav,.match,.side,.mline,.tname,.score,.player-filters,.player-filter,.table-wrap,table,th,td,.team,.player-cell,.player-name,.player-team,.rank,.legend')){
  if(!e.clientWidth)continue;
  const r=e.getBoundingClientRect();seen++;
  if(e.scrollWidth-e.clientWidth>1||r.left<-.6||r.right>innerWidth+.6)errors.push([e.className||e.tagName,e.clientWidth,e.scrollWidth,e.innerText.slice(0,22)]);
 }
 return {errors:errors.slice(0,4),seen};
};
let total=0,problems=0;const widths=[];
for(const width of [320,344,360,375,390,414,430,520,600,768,769,812,844,1024]){
 widths.push(width); await size(width);
 let out=await p.eval('('+function(inspect){
  let results=[],n=0;
  for(let i=0;i<6;i++){
   document.querySelectorAll('#leagueTabs button')[i].click();
   for(let id of ['tabStandings','goals','assists','rating','tabMatches']){
    if(id.startsWith('tab'))document.getElementById(id).click();else{if(id==='goals')tabPlayers.click();document.querySelector('[data-player-category='+id+']').click();while(document.querySelector('.more-players'))document.querySelector('.more-players').click()}
    if(id==='tabMatches'){
      const day=[...document.querySelectorAll('.day')].find(d=>d.querySelector('em').textContent.match(/[0-9]/));if(day)day.click();
    }
    if(id==='rating' && ![...playersBody.querySelectorAll('.player-avatar img')].every(el=>el.dataset.photoState==='real-local'))results.push([i,id,'missing photo']);
    const result=inspect();if(result.errors.length)results.push([i,id,result.errors]);
    const rows=document.querySelectorAll('section:not([hidden]) tbody tr,section:not([hidden]) .match').length;
    if(!rows&&id!=='tabMatches')results.push([i,id,'no data']);n+=rows;
   }
  }
  return {results,n};
 }.toString()+')('+inspect.toString()+')');
 console.log(width,out.n,out.results.length,JSON.stringify(out.results.slice(0,2)));total+=out.n;problems+=out.results.length;
}
console.log({total,problems});assert.equal(problems,0);
assert.deepEqual(exceptions,[]);
await fs.writeFile(join(output,'mobile.json'),JSON.stringify({sha256:build.sha256,offline:true,reference,widths,rowsChecked:total,layoutErrors:problems,decoded,exceptions},null,2));
}finally{
  if(c){await c.send('Browser.close').catch(()=>{});c.close()}
  await wait(400); if(proc.exitCode===null)proc.kill();
  clearTimeout(timer);
  if(profile.startsWith(join(output,'.test-chrome-')))await fs.rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200}).catch(()=>console.warn('Profile in use',profile));
}

