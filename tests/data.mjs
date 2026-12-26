import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import './rank.mjs';
const file = name => new URL('../'+name,import.meta.url);
const read = name => fs.readFileSync(file(name),'utf8');
const html = read('dist/index.html');
assert.doesNotMatch(html, /网站来源与备用入口|id="sourceLinks"|renderSources/);
const summary = JSON.parse(read('reports/build.json'));
assert.equal(createHash('sha256').update(html).digest('hex'),summary.sha256);
const SNAPSHOT = JSON.parse(html.split('var SNAPSHOT = ')[1].split(';\n')[0]);
let writes=0;
const ctx=vm.createContext({SNAPSHOT,localStorage:{getItem(){return null},setItem(){writes++}}});
for(const name of ['core','providers','data','views'])vm.runInContext(read('src/js/'+name+'.js'),ctx);
const cfg=ctx.configFor('eng.1');
const probeArgs={leagueId:cfg.id,season:SNAPSHOT[cfg.id].season,category:'goals'};
const sample={name:cfg.slug,type:'goal',data:[{playerId:1,'进球':3,'球员':'测试','球队':'测试队'}]};
assert.equal(ctx.parseZb(sample,cfg,probeArgs,'get_player_stats').players[0].goals,3);
for(const mismatch of [{name:'yijia'},{type:'assist'},{season:'1999'}]) {
  assert.throws(()=>ctx.parseZb({...sample,...mismatch},cfg,probeArgs,'get_player_stats'),/联赛|分类|赛季/);
}
ctx.location={hostname:'appassets.androidplatform.net'};
const row={team_id:1,team_order:1,team_cn:'测试',type_id:8,league_id:probeArgs.season};
ctx.timedJson=async url=>{assert.equal(url,'/api/standings/eng.1/'+probeArgs.season);return {result:{status:{code:0},data:{'':[row]}}}};
assert.equal((await ctx.fromSina(cfg,probeArgs)).rows[0].team,'测试');
row.type_id=21;
await assert.rejects(ctx.fromSina(cfg,probeArgs),/联赛/);
row.type_id=8;row.league_id='1999';
await assert.rejects(ctx.fromSina(cfg,probeArgs),/赛季/);
assert.throws(()=>ctx.parseDqd({content:{matches:[{competition_id:4,start_play:'1999-08-12 20:00:00'}]}},cfg,probeArgs,'get_matches'),/赛季/);
ctx.fromZb=ctx.fromSina=ctx.fromDqd=async()=>{throw Error('offline')};
ctx.providerRace=jobs=>Promise.any(jobs.map(job=>job()));
let boards=0, checks=0;
for (const [leagueId,g] of Object.entries(SNAPSHOT)) {
  const args={leagueId,season:g.season,date:g.matches.center};
  for(const kind of ['get_standings','get_matches']) {
    const item=await ctx.call(kind,args);
    assert.equal(item.offline,true);
    assert.equal(item.leagueId,leagueId);
    assert.equal(ctx.snapshotFor(kind,{...args,season:String(+g.season+1)}),null);
    assert.throws(()=>ctx.validateData(item,{...args,leagueId:'wrong'},kind));
    checks++;
  }
  assert.equal(ctx.snapshotFor('get_matches',{...args,date:ctx.addDays(g.matches.coverageTo,10)}),null);
  for (const day of [g.matches.coverageFrom, g.matches.coverageTo, ctx.addDays(g.matches.coverageTo,10)]) {
    const partial = ctx.localData('get_matches',{...args,date:day});
    assert.ok(partial.offline && partial.leagueId === leagueId);
    assert.equal(ctx.isUnknownDay(partial,day), day > g.matches.coverageTo);
    assert.equal(ctx.isUnknownDay(partial,ctx.addDays(g.matches.coverageFrom,-1)),true);
    assert.equal(ctx.localData('get_matches',{...args,date:day,season:'1900'}),null);
  }
  for(const category of ['goals','assists','rating']) {
    const item=await ctx.call('get_player_stats',{...args,category});
    assert.equal(item.offline,true);
    assert.ok(ctx.sourceText(item).includes('离线快照'));
    assert.equal(item.updatedAt,g.players[category].updatedAt);
    assert.equal(item.players.length,g.players[category].players.length);
    boards++;
  }
}
assert.equal(writes,0,'Offline data must not replace the live cache');
const leagueId='eng.1',season=SNAPSHOT[leagueId].season;
const one={name:'测试',team:'测试队',id:'zb:1'};
const info={ok:true,leagueId,season,source:'mock',updatedAt:new Date().toISOString()};
ctx.playerDataFromProviders=async (_,args,category)=>({ ...info,category,offline:category==='assists',players:[{...one,[category]:category==='rating'?7.35:0},{...one,id:'zb:2',name:'测试二',[category]:category==='rating'?6.9:2}] });
const mixed=await ctx.call('get_player_stats',{leagueId,season,category:'rating'});
assert.equal(mixed.players.length,2);assert.equal(mixed.players[0].goals,0);
assert.equal(mixed.players[1].goals,2);assert.equal(mixed.cachedStats[0],'助攻');
assert.equal(writes,1);
assert.equal(mixed.statSources.assists.offline,true);
assert.equal(mixed.statSources.assists.updatedAt,info.updatedAt);
assert.equal(mixed.statSources.rating.offline,false);
assert.ok(ctx.sourceText({...mixed,offline:true}).includes('本地缓存'));
for(const compact of [true,false]) {
  ctx.state.compact=compact;
  for(const source of ['直播吧','直播吧备用']) {
    const label=ctx.sourceText({...info,source});
    assert.ok(!label.includes('直播吧') && label.includes('更新于') && !label.includes('·  ·'));
  }
}
const result={sha256:summary.sha256,offlineBoards:boards,standingsAndScheduleChecks:checks,offlineTimestamp:true,mixedSources:true,rankRows:summary.rows};
fs.writeFileSync(file('reports/data.json'),JSON.stringify(result,null,2)+'\n');
console.log(result);
