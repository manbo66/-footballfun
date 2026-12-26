import {CDP} from './cdp.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const port=Number(process.argv[2]);
assert.ok(Number.isInteger(port) && port>0 && port<65536,'Supply the ADB-forwarded WebView port');
const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
const target=tabs.find(p=>p.url==='https://appassets.androidplatform.net/assets/www/index.html' && p.title==='球迷');
assert.ok(target,'Launch the local 球迷 debug app first');
const ws=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok,fail)=>{ws.onopen=ok;ws.onerror=fail});
const c=new CDP(ws);
async function checkOffline(){
 const one=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 const click=async e=>{e.click();await new Promise(r=>setTimeout(r,30))};
 const fits=(s)=>{for(const el of all(s))if(el.clientWidth)assert(el.scrollWidth<=el.clientWidth+1,'overflow '+el.className)};
 assert(!navigator.onLine && document.title==='球迷' && !one('header,h1,.ball,.football,#seasonLabel') && one('#leagueTabs').getBoundingClientRect().top<=10,'offline app required');
 assert(!one('.sources,#sourceLinks') && !/直播吧|网站来源与备用入口/.test(document.body.innerText),'removed source UI');
 const source=one('script').textContent;
 const snapshot=JSON.parse(source.split('var SNAPSHOT = ')[1].split(';'+String.fromCharCode(10))[0]);
 const report={app:document.title,offline:!navigator.onLine,width:innerWidth,rows:0,boards:0,avatars:0,standings:0,leagues:[]};
 const names=['英超','西甲','意甲','德甲','法甲','欧冠'];
 assert(all('#leagueTabs button').length===6,'league count');
 for(const [i,name] of names.entries()){
   await click(all('#leagueTabs button')[i]);await click(one('#tabStandings'));
   const id=['eng.1','esp.1','ita.1','ger.1','fra.1','uefa.champions'][i], data=snapshot[id];
   const checkMeta=s=>assert(one(s).innerText.startsWith(name+' ·')&&one(s).innerText.includes('离线快照')&&one(s).innerText.includes('2026/12/24'),name+one(s).innerText);
   checkMeta('#standingsMeta');const rows=all('#standingsBody tbody tr');
   assert(rows.length===data.standings.rows.length,name+' teams');report.standings+=rows.length;
   await Promise.all(all('#standingsBody img').map(img=>{img.loading='eager';return img.decode()}));
   fits('html,.tabs,#standingsBody .table-wrap');
   await click(one('#tabPlayers'));
   const stats={name,teams:rows.length};
   for(const cat of ['goals','assists','rating']){
     await click(one('[data-player-category='+cat+']'));
     checkMeta('#playersMeta');
     while(one('.more-players'))await click(one('.more-players'));
     const players=all('#playersBody tbody tr'),imgs=all('#playersBody img');
     assert(players.length===data.players[cat].players.length && imgs.length===players.length,name+cat+' row count');
     assert(players.every((row,j)=>+row.cells[0].innerText===j+1&&row.querySelector('.player-team').textContent),name+cat+' rank or team');
     await Promise.all(imgs.map(img=>img.decode()));
     assert(imgs.every(img=>img.dataset.photoState==='real-local' && img.naturalWidth>0),name+cat+' photo');
     report.rows+=players.length;report.avatars+=imgs.length;report.boards++;stats[cat]=players.length;fits('html,#playersBody .table-wrap');
   }
   await click(one('#tabMatches'));checkMeta('#matchesMeta');assert(all('.day').length===7,name+' days');fits('html,.days');
   await click(one('#prevWeek'));checkMeta('#matchesMeta');
   stats.fixture=one('#matchesBody').innerText.slice(0,65);await click(one('#todayBtn'));report.leagues.push(stats);
 }
 for(let i=0;i<5;i++)await click(one('#nextWeek'));
 report.outside=one('#matchesBody').innerText;assert(report.outside.includes('暂无该日期的离线数据') && all('.day em').every(e=>e.innerText==='无数据'),'outside coverage '+report.outside);
 await click(one('#todayBtn'));await click(all('#leagueTabs button')[0]);await click(one('#tabPlayers'));await click(one('[data-player-category=rating]'));
 window.scrollTo(0,0);return report;
}
try {
 const result=await c.send('Runtime.evaluate',{expression:'('+checkOffline.toString()+')()',awaitPromise:true,returnByValue:true});
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception.description);
 const summary=result.result.value;
 console.log(summary);
 fs.writeFileSync(new URL('../reports/phase4-offline.json',import.meta.url),JSON.stringify(summary,null,2));
} finally {c.close()}
