import {CDP} from './cdp.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [port,mode]=process.argv.slice(2);
assert.ok(['wifi','mobile','fallback'].includes(mode));
const target=(await (await fetch('http://127.0.0.1:'+Number(port)+'/json/list')).json()).find(t=>t.url==='https://appassets.androidplatform.net/assets/www/index.html' && t.title==='球迷');
assert.ok(target);
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});
const c=new CDP(ws);
async function run(mode){
 const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const orig=window.fetch, logs=[], results=[];
 let filter='';
 window.fetch=async function(url,opts){
   const u=new URL(url,location.href),start=performance.now();
   const log={host:u.hostname,query:u.searchParams.get('type')||u.pathname,status:'pending'}; logs.push(log);
   try{
     if(filter==='timeout' && u.hostname==='stats.qiumibao.com')return await new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('timeout'))));
     if(filter==='none'||(filter==='dc' && u.hostname!=='dc.qiumibao.com')||(filter==='sina'&&u.hostname!==location.hostname))throw Error('simulated failure');
     const res=await orig.call(this,url,opts);log.status=res.status;return res;
   }catch(e){log.status=e.message;throw e}finally{log.ms=Math.round(performance.now()-start)}
 };
 async function wait(){for(let n=0;n<220;n++){if(!q('#refresh').disabled && !q('section:not([hidden])').innerText.includes('正在更新'))return;await sleep(45)}throw Error('timeout')}
 async function test(tab,stage=''){
   filter=stage;
   const cat=['goals','assists','rating'].includes(tab);
   const section=cat?'players':tab;
   q('#tab'+section[0].toUpperCase()+section.slice(1)).click();
   if(cat)q('[data-player-category='+tab+']').click();
   await wait();
   const index=logs.length,t=performance.now();q('#refresh').click();await wait();
   const ms=Math.round(performance.now()-t),meta=q('#'+section+'Meta').innerText;
   const pref=JSON.parse(localStorage.getItem('football-standings:v1'));
   const cache=JSON.parse(localStorage.getItem('football:data:v4'));
   const key=[cat?'get_player_stats':'get_'+tab,pref.leagueId,pref.season,cat?tab:''].join('|');
   const data=tab==='matches'?Object.entries(cache).filter(([k])=>k.startsWith(key)).map(([,v])=>v).sort((a,b)=>Date.parse(b.updatedAt)-Date.parse(a.updatedAt))[0]:cache[key];
   const first=q('#'+section+'Body tbody tr')||q('#matchesBody .match')||q('#matchesBody');
   check(!q('header,h1,.sources,#sourceLinks,#seasonLabel')&&!/直播吧|网站来源与备用入口/.test(document.body.innerText),'old source UI');
   check(q('#leagueTabs').getBoundingClientRect().top+scrollY<11,'top');
   check(all('html,.tabs,section:not([hidden]) .table-wrap,section:not([hidden]) .days').every(e=>e.scrollWidth<=e.clientWidth+1),'overflow');
   check(meta.startsWith(q('#leagueTabs [aria-selected=true]').innerText+' ·'),'wrong league '+meta);
   results.push({stage,tab,meta,ms,source:data?.source,updatedAt:data?.updatedAt,stats:data?.statSources,first:first.innerText.slice(0,90),requests:logs.slice(index),cached:/缓存|快照/.test(meta)});
 }
 try{
   check(navigator.onLine,'offline');
   all('#leagueTabs button')[0].click();
   if(mode==='fallback'){
     await test('standings','timeout');await sleep(2900);
     await test('standings','dc');
     for(let i=0;i<5;i++){all('#leagueTabs button')[i].click();await test('standings','sina')}
     await test('standings','none');filter='';
     for(const i of [0,2,4,3,1,5,0,2]){all('#leagueTabs button')[i].click();q('#tabMatches').click();await sleep(30)}
     await wait();await sleep(1600);check(q('#matchesMeta').innerText.startsWith('意甲'),'stale');await test('matches');
   }else{
     for(const tab of ['standings','matches','goals','assists','rating'])await test(tab);
     q('#tabStandings').click();await wait();
   }
   return {mode,width:innerWidth,top:q('#leagueTabs').getBoundingClientRect().top,bar:q('.bar').getBoundingClientRect().top,results};
 }finally{window.fetch=orig}
}
try{
 const r=await c.send('Runtime.evaluate',{expression:'('+run.toString()+')('+JSON.stringify(mode)+')',awaitPromise:true,returnByValue:true});
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description);
 const report=r.result.value;
 fs.writeFileSync(new URL('../reports/phase4-'+mode+'.json',import.meta.url),JSON.stringify(report,null,2));
 for(const x of report.results) console.log(x.tab,x.meta,x.ms,x.source,x.requests.map(r=>r.status).join(','),x.first.replaceAll(String.fromCharCode(10),' ').slice(0,34));
}finally{c.close()}
