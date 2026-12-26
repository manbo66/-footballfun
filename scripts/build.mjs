// Offline build, using only Node built-ins.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root = fileURLToPath(new URL('../', import.meta.url));
const path = name => resolve(root, name);
const read = name => fs.readFileSync(path(name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const json = name => JSON.parse(read(name));
const hash = data => createHash('sha256').update(data).digest('hex');
const serialize = object => JSON.stringify(object).replaceAll('<','\\u003c');
const leagues = {}, coverage = {};
const stats = { standings:0, matches:0, rankings:0, rows:0 };
const playerIDs = new Set();
const library = json('data/photo-library.json');
function imageMap(directory) {
  const index = json('assets/'+directory+'/index.json');
  const result = {};
  for (const [url,file] of Object.entries(index)) {
    assert.match(file,/^[a-f0-9]{20}\.webp$/);
    const bytes = fs.readFileSync(path('assets/'+directory+'/'+file));
    assert.equal(file,hash(bytes).slice(0,20)+'.webp');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    result[url] = 'data:image/webp;base64,'+bytes.toString('base64');
  }
  return result;
}
const photos = imageMap('players');
const badges = imageMap('badges');
const config = {};
vm.runInNewContext(read('src/js/providers.js'),config);
assert.equal(config.DIRECT_LEAGUES.length,6);
for (const {id} of config.DIRECT_LEAGUES) {
  const group = leagues[id] = json('data/leagues/'+id+'.json');
  assert.match(group.season,/^[0-9]{4}$/);
  const { standings, matches, players } = group;
  for (const part of [standings,matches,...Object.values(players)]) {
    assert.equal(part.leagueId,id);
    assert.equal(String(part.season),group.season);
    assert.equal(part.seasonLabel,config.seasonText(group.season));
    assert.ok(Number.isFinite(Date.parse(part.updatedAt)));
  }
  assert.ok(matches.coverageFrom <= matches.center && matches.center <= matches.coverageTo);
  coverage[id]={season:group.season,from:matches.coverageFrom,to:matches.coverageTo,observed:matches.updatedAt};
  for (const event of matches.events) {
    assert.equal(event.leagueId,id);
    const day=event.date.slice(0,10);
    assert.ok(day>=matches.coverageFrom && day<=matches.coverageTo,id+' fixture out of range');
    assert.ok([+group.season,+group.season+1].includes(+day.slice(0,4)));
  }
  for (const team of standings.rows) assert.ok(badges[team.badge],id+' '+team.team);
  stats.matches+=matches.events.length;
  stats.standings+=standings.rows.length;
  for (const name of ['goals','assists','rating']) {
    const board=players[name];
    assert.equal(board.category,name);
    assert.ok(board.players.length>0);
    stats.rankings++;
    for (const p of board.players) {
      assert.ok(p.name && p.team && Number.isFinite(p[name]));
      assert.ok(photos[library[p.id]?.local],id+' '+p.name+' missing embedded image');
      playerIDs.add(p.id);stats.rows++;
    }
  }
}
const resources = { SNAPSHOT:leagues, PHOTO_LIBRARY:library, EMBEDDED_PHOTOS:photos, EMBEDDED_BADGES:badges };
const declarations = Object.entries(resources).map(([k,v])=>'var '+k+' = '+serialize(v)+';').join('\n');
const styles=['base','mobile','theme'].map(name=>read('src/styles/'+name+'.css')).join('\n\n');
const scripts = [declarations,...['core','providers','data','views','players','app'].map(name=>read('src/js/'+name+'.js'))].join('\n\n');
const template=read('src/index.template.html');
for (const slot of ['/* @styles */','/* @scripts */']) assert.equal(template.split(slot).length,2);
const html=template.replace('/* @styles */',()=>styles).replace('/* @scripts */',()=>scripts)+'\n';
assert.equal(html.split('</script>').length,2);
new vm.Script(html.split('<script>')[1].split('</script>')[0]);
assert.doesNotMatch(html,/file:\/\/|[a-z]:[\\/]Users[\\/]|workbuddy|__SMART_PAGE__|sharecode=|localhost:|127\.0\.0\.1:/i);
const summary={file:'dist/index.html',bytes:Buffer.byteLength(html),sha256:hash(html),...stats,playerIDs:playerIDs.size,playerImages:Object.keys(photos).length,badgeURLs:Object.keys(badges).length,coverage};
for (const dir of ['dist','reports']) fs.mkdirSync(path(dir),{recursive:true});
fs.writeFileSync(path('dist/index.html'),html);
fs.writeFileSync(path('reports/build.json'),JSON.stringify(summary,null,2)+'\n');
console.log('Built dist/index.html',summary.bytes,'bytes',summary.sha256,stats);
