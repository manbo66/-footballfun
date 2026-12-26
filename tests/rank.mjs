import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
const js = html.split('<script>')[1].split('</script>')[0];

new vm.Script(js);
assert(js.includes(fs.readFileSync(new URL('../src/js/players.js',import.meta.url),'utf8').trim()));
function el(tag,cls,txt) {
  return {tag,cls,children:[],set textContent(t){this.children=[];this.txt=t},txt,
    appendChild(n){this.children.push(n)},querySelector(sel){if (sel==='.'+cls || sel===tag)return this;for(const c of this.children){const n=c.querySelector(sel);if(n)return n}}};
}
const snapshots=JSON.parse(js.split('var SNAPSHOT = ')[1].split(';\n')[0]);
const state={playerCache:{}};
const body=el('div'),meta=el('div');
const ctx={el,state,$:id=>id==='playersBody'?body:meta,avatarObserver:null,playerAvatar:()=>el('span'),scrollRegion(){},seasonText(){},sourceText(){},currentLeague:()=>({id:state.leagueId}),CATEGORIES:{goals:{},assists:{},rating:{}}};
vm.runInNewContext(js.split('\n').find(l=>l.includes('function asNumber('))+'\n'+js.slice(js.indexOf('function renderPlayers()'),js.indexOf('function loadPlayers(force)')),ctx);
let checked=0,expanded=0,rows=0;
for (const [id,group] of Object.entries(snapshots)) for(const cat of ['goals','assists','rating']){
  const data=group.players[cat],key=[id,group.season,cat].join('|');
  Object.assign(state,{leagueId:id,season:group.season,playerCategory:cat,playerLimit:20});
  state.playerCache[key]={data:{players:data.players.slice().reverse()}};
  ctx.renderPlayers();
  for(let limit=20; ;limit+=20){
    const list=body.querySelector('tbody').children;assert.ok(list.length);assert.equal(list.length,Math.min(data.players.length,limit));
    let prev=Infinity;
    list.forEach((tr,i)=>{assert.equal(Number(tr.querySelector('.player-rank').txt),i+1);const value=Number(tr.children.at(-1).txt);assert.ok(value<=prev);prev=value});
    const more=body.children.find(n=>n.tag==='button');
    if(!more){assert.equal(list.length,data.players.length);rows+=list.length;checked++;break;}
    assert.ok(limit<data.players.length);more.onclick();expanded++;
  }
}
assert.equal(checked,18);console.log({checked,expanded,rows});


// Unknown values must remain distinguishable from actual zeroes.
state.playerCategory='rating';
state.playerCache[[state.leagueId,state.season,'rating'].join('|')]={data:{players:[{name:'Fixture',team:'Club',goals:0,assists:null,rating:7.5}]}};
ctx.renderPlayers();
assert.deepEqual(body.querySelector('tbody').children[0].children.slice(3).map(x=>String(x.txt)),['0','—','—','7.50']);

