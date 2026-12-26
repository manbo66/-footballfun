// Public data providers. All provider IDs stay in their own namespaces.
var DIRECT_LEAGUES = [
  { id: 'eng.1', name: '英超', zb: 24, slug: 'yingchao', dqd: 4, dqdPage: 1, sina: 4 },
  { id: 'esp.1', name: '西甲', zb: 36, slug: 'xijia', dqd: 3, dqdPage: 3, sina: 2 },
  { id: 'ita.1', name: '意甲', zb: 48, slug: 'yijia', dqd: 9, dqdPage: 2, sina: 1 },
  { id: 'ger.1', name: '德甲', zb: 59, slug: 'dejia', dqd: 5, dqdPage: 4, sina: 3 },
  { id: 'fra.1', name: '法甲', zb: 80, slug: 'fajia', dqd: 12, dqdPage: 10, sina: 5 },
  { id: 'uefa.champions', name: '欧冠', zb: 371, slug: 'ouguan', dqd: 6, dqdPage: 5 }
];
var CATEGORIES = {
  goals: { label: '射手榜', stat: 'goals', statLabel: '进球', zb: '进球', dqd: 'goals' },
  assists: { label: '助攻榜', stat: 'assists', statLabel: '助攻', zb: '助攻', dqd: 'assists' },
  apps: { label: '出场榜', stat: 'apps', statLabel: '出场', zb: '出场次数', dqd: 'appearances' },
  rating: { label: '评分榜', stat: 'rating', statLabel: '媒体评分', zb: '媒体评分', dqd: 'rating' }
};
var API_FLIGHTS = {}, API_MEMO = {}, SEASON_IDS = {}, PHOTO_URLS = {};
function directSeasonYear() { var now = new Date(); return now.getMonth() < 6 ? now.getFullYear() - 1 : now.getFullYear(); }
function configFor(id) { return DIRECT_LEAGUES.find(function (league) { return league.id === id; }); }
function seasonText(year) { return String(year) + '-' + String(Number(year) + 1).slice(2); }
function asNumber(value) { return value !== null && value !== undefined && String(value).trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null; }
function httpsImage(url) { return typeof url === 'string' && /^(https?:)?\/\//.test(url) ? url.replace(/^(http:)?\/\//, 'https://') : ''; }
function timedJson(url, timeout) {
  var controller = new AbortController();
  var timer = setTimeout(function () { controller.abort(); }, timeout || 2800);
  return fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).finally(function () { clearTimeout(timer); });
}
// Start another mainland source after a short delay. A failed source releases the next immediately.
function providerRace(jobs) {
  return new Promise(function (resolve, reject) {
    var done = false, started = 0, failed = 0, timers = [];
    var deadline = setTimeout(function () { if (!done) { done = true; timers.forEach(clearTimeout); reject(new PageError('数据接口暂时不可达')); } }, 6200);
    function startNext() {
      if (done || started >= jobs.length) return;
      var job = jobs[started++];
      Promise.resolve().then(job).then(function (data) {
        if (done) return;
        done = true; clearTimeout(deadline); timers.forEach(clearTimeout); resolve(data);
      }, function () {
        failed++; if (done) return;
        if (started < jobs.length) startNext();
        else if (failed === jobs.length) { done = true; clearTimeout(deadline); timers.forEach(clearTimeout); reject(new PageError('所有数据源暂时不可达')); }
      });
    }
    startNext();
    for (var i = 1; i < jobs.length; i++) timers.push(setTimeout(startNext, i * 850));
  });
}
var receivedAt = new WeakMap();
function resetRequests() { API_MEMO = {}; API_FLIGHTS = {}; }
function memoJson(url, ttl) {
  var memo = API_MEMO;
  var hit = API_MEMO[url];
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.value);
  if (API_FLIGHTS[url]) return API_FLIGHTS[url];
  var promise = timedJson(url).then(function (data) { var now = Date.now(); if (data && typeof data === 'object') receivedAt.set(data, now); memo[url] = { at: now, value: data }; return data; }).finally(function () { if (API_FLIGHTS[url] === promise) delete API_FLIGHTS[url]; });
  API_FLIGHTS[url] = promise; return promise;
}
function stamp(data, config, year, source) {
  data.ok = true; data.leagueId = config.id; data.leagueName = config.name;
  data.season = String(year); data.seasonLabel = seasonText(year);
  data.source = source; data.updatedAt = new Date().toISOString(); return data;
}
function collect(node, test, result) {
  result = result || [];
  if (!node || typeof node !== 'object') return result;
  if (test(node)) { result.push(node); return result; }
  Object.keys(node).forEach(function (key) { collect(node[key], test, result); }); return result;
}
function zoneFor(id, rank, total) {
  if (id === 'uefa.champions') return rank <= 8 ? 'z-cl' : rank <= 24 ? 'z-el' : 'z-re';
  var cl = id === 'fra.1' ? 3 : 4;
  return rank <= cl ? 'z-cl' : rank <= (id === 'eng.1' ? 5 : 6) ? 'z-el' : rank > total - (id === 'ger.1' ? 2 : 3) ? 'z-re' : '';
}
function tableResult(rows, cfg, year, source) {
  if (!rows.length) throw new Error('空积分榜');
  rows.sort(function (a,b) { return a.rank - b.rank; });
  rows.forEach(function (r) { r.zone = zoneFor(cfg.id, r.rank, rows.length); });
  return stamp({ rows: rows, zoneLabels: cfg.id === 'uefa.champions' ? { 'z-cl': '晋级区', 'z-el': '附加赛区', 'z-re': '淘汰区' } : { 'z-cl': '欧冠区', 'z-el': '欧联区', 'z-re': '降级区' } }, cfg, year, source);
}
function zbUrl(cfg, year, kind, host, category) {
  var type = kind === 'get_standings' ? '积分榜' : kind === 'get_matches' ? '赛程' : CATEGORIES[category].zb;
  var tab = kind === 'get_player_stats' ? '球员榜' : type;
  return 'https://' + host + '/shuju/public/index.php?_url=/data/index&year=' + year + '&league_id=' + cfg.zb + '&league=' + encodeURIComponent(cfg.id === 'uefa.champions' && kind !== 'get_matches' ? '欧洲冠军联赛' : cfg.name) + '&tab=' + encodeURIComponent(tab) + '&type=' + encodeURIComponent(type);
}
function parseZb(j, cfg, args, kind) {
  if (j.name !== cfg.slug || !Array.isArray(j.data)) throw new Error('直播吧联赛校验失败');
  var year = args.season;
  var type = kind === 'get_standings' ? 'jifen' : kind === 'get_matches' ? 'match' : {goals:'goal',assists:'assist',apps:'apperances',rating:'media_rating'}[args.category];
  if (j.type !== type || [j.year,j.season].some(function (v) { return v != null && v !== '' && String(v).slice(0,4) !== String(year); })) throw new Error('直播吧分类或赛季不匹配');
  if (kind === 'get_standings') {
    var teams = collect(j.data, function (r) { return r.teamId && r['排名'] && r['积分'] !== undefined; });
    return tableResult(teams.map(function (r) {
      var goals = String(r['进/失球'] || '').split('/');
      return { id: 'zb:' + r.teamId, rank: Number(r['排名']), team: String(r['球队名称'] || r['球队']).trim(), badge: httpsImage(r['球队图标']), played: asNumber(r['场次']), win: asNumber(r['胜']), draw: asNumber(r['平']), loss: asNumber(r['负']), gf: asNumber(goals[0]), ga: asNumber(goals[1]), gd: asNumber(r['净胜球']), points: asNumber(r['积分']) };
    }), cfg, year, '直播吧');
  }
  if (kind === 'get_matches') {
    var seen = {};
    var events = collect(j.data, function (r) { return r.saishi_id && r['主队'] && r['客队']; }).map(function (r) {
      if (seen[r.saishi_id]) return null; seen[r.saishi_id] = true;
      var ms = Number(r.timestamp) * 1000;
      if (!Number.isFinite(ms) || ms < Date.UTC(Number(year), 5, 1) || ms > Date.UTC(Number(year) + 1, 7, 1)) return null;
      var scores = String(r['比分'] || '').match(/^(\d+)\s*[-:]\s*(\d+)$/);
      var complete = Number(r.is_finish) === 1;
      return { id: 'zb:' + r.saishi_id, leagueId: cfg.id, date: new Date(ms).toISOString(), state: complete ? 'post' : (scores ? 'in' : 'pre'), completed: complete, status: r.score_msg || '', home: { id: 'zb:' + r.homeId, name: r['主队名称'] || r['主队'], badge: httpsImage(r['主队图标']), score: scores ? Number(scores[1]) : null }, away: { id: 'zb:' + r.guestId, name: r['客队名称'] || r['客队'], badge: httpsImage(r['客队图标']), score: scores ? Number(scores[2]) : null } };
    }).filter(Boolean);
    if (!events.length) throw new Error('无有效赛程');
    return stamp({ events: events, fullSeason: true }, cfg, year, '直播吧');
  }
  var category = args.category;
  var players = j.data.filter(function (r) { return r.playerId; }).map(function (r) {
    var value = category === 'goals' ? asNumber(r['进球']) : category === 'rating' ? asNumber(r['媒体评分']) : asNumber(r['总计']);
    var p = { id: 'zb:' + (String(r.playerId) !== '0' ? r.playerId : 'unknown:' + encodeURIComponent(r.teamId + ':' + r['球员'])), name: String(r['球员名称'] || r['球员']).trim(), team: String(r['球队名称'] || r['球队']).trim(), photo: httpsImage(r['球员图标']), sourceRank: asNumber(r['排名']) };
    p[category] = value; p.apps = category === 'apps' ? value : asNumber(r['场次']); return p;
  }).filter(function (p) { return p[category] !== null; });
  if (!players.length) throw new Error('该榜单未提供');
  return stamp({ players: players, category: category }, cfg, year, '直播吧');
}
function fromZb(cfg, args, kind, host) {
  var url = zbUrl(cfg, args.season, kind, host, args.category);
  return memoJson(url, kind === 'get_matches' ? 60000 : 180000).then(function (j) { var result = parseZb(j, cfg, args, kind);
    if (host === 'dc.qiumibao.com') result.source = '直播吧备用';
    result.updatedAt = new Date(receivedAt.get(j)).toISOString();
    return result; });
}
var DQD_ROOT = 'https://sport-data.dongqiudi.com/soccer/biz/data/';
function dqdUrl(path, seasonId, extra) { return DQD_ROOT + path + '?season_id=' + encodeURIComponent(seasonId) + '&app=dqd&platform=web&version=0&lang=zh-cn' + (extra || ''); }
function dqdSeason(cfg, year) {
  var key = cfg.id + '|' + year;
  if (SEASON_IDS[key]) return Promise.resolve(SEASON_IDS[key]);
  return memoJson(DQD_ROOT + 'seasons?competition_id=' + cfg.dqd + '&app=dqd&platform=web&version=0&lang=zh-cn', 86400000).then(function (list) {
    if (!Array.isArray(list)) throw new Error('赛季列表无效');
    var name = String(year).slice(2) + '/' + String(Number(year) + 1).slice(2);
    var item = list.find(function (s) { return s.season_name === name || s.season_name === String(year) + '/' + (Number(year) + 1); });
    if (!item || !/^\d+$/.test(String(item.season_id))) throw new Error('懂球帝尚无该赛季');
    SEASON_IDS[key] = item.season_id; return item.season_id;
  });
}
function parseDqd(j, cfg, args, kind) {
  var content = j.content || {};
  if (kind === 'get_standings') {
    var rows = collect(content, function (r) { return r.team_id && r.rank && r.points !== undefined && r.matches_total !== undefined; });
    return tableResult(rows.map(function (r) { return { id: 'dqd:' + r.team_id, rank: Number(r.rank), team: r.team_name, badge: httpsImage(r.team_logo), played: asNumber(r.matches_total), win: asNumber(r.matches_won), draw: asNumber(r.matches_draw), loss: asNumber(r.matches_lost), gf: asNumber(r.goals_pro), ga: asNumber(r.goals_against), gd: Number(r.goals_pro) - Number(r.goals_against), points: asNumber(r.points) }; }), cfg, args.season, '懂球帝');
  }
  if (kind === 'get_player_stats') {
    var players = (content.data || []).map(function (r) {
      var p = { id: 'dqd:' + r.person_id, name: r.person_name, team: r.team_name || r.row_1, photo: httpsImage(r.person_logo), sourceRank: asNumber(r.rank) };
      p[args.category] = asNumber(r.count); return p;
    }).filter(function (p) { return p.id && p.name && p[args.category] !== null; });
    if (!players.length) throw new Error('空球员榜');
    return stamp({ players: players, category: args.category }, cfg, args.season, '懂球帝');
  }
  var events = (content.matches || []).map(function (r) {
    if (String(r.competition_id) !== String(cfg.dqd)) throw new Error('懂球帝赛程联赛不一致');
    var date = new Date(String(r.start_play).replace(' ', 'T') + 'Z');
    if (isNaN(date.getTime()) || date < Date.UTC(+args.season,5,1) || date >= Date.UTC(+args.season+1,7,1)) throw new Error('懂球帝赛程赛季不匹配');
    var completed = /^(Played|FT|FullTime|AfterExtraTime|AfterPenalties)$/i.test(r.status);
    return { id: 'dqd:' + r.match_id, leagueId: cfg.id, date: date.toISOString(), completed: completed, state: completed ? 'post' : /^(Playing|InPlay|FirstHalf|SecondHalf|HalfTime)$/i.test(r.status) ? 'in' : 'pre', status: r.status, home: { id: 'dqd:' + r.team_A_id, name: r.team_A_name, badge: httpsImage(r.team_A_logo), score: asNumber(r.score_A) }, away: { id: 'dqd:' + r.team_B_id, name: r.team_B_name, badge: httpsImage(r.team_B_logo), score: asNumber(r.score_B) } };
  }).filter(Boolean);
  return stamp({ events: events }, cfg, args.season, '懂球帝');
}
function dqdMatches(cfg, args, sid) {
  // Search rounds by date so an API's default next round cannot be presented as this week.
  var loDate = parseDate(addDays(args.date, -3)).getTime(), hiDate = parseDate(addDays(args.date, 4)).getTime();
  var oldest = Infinity;
  function get(url) { return memoJson(url, 60000).then(function (j) {
    oldest = Math.min(oldest,receivedAt.get(j));
    if (!j.content || !Array.isArray(j.content.matches) || j.content.matches.some(function (m) {return m.season_id != null && String(m.season_id)!==String(sid);})) throw new Error('懂球帝赛程无效');
    return j;
  }); }
  return get(dqdUrl('schedule', sid)).then(async function (initial) {
    var rounds = initial.content && initial.content.rounds || [];
    if (!rounds.length) throw new Error('没有可核对日期的轮次');
    var byRound = {};
    async function at(i) {
      if (byRound[i]) return byRound[i];
      var round = rounds[i], url = round && round.url;
      if (!url || url.indexOf(DQD_ROOT + 'schedule?') !== 0 || String(new URL(url).searchParams.get('season_id')) !== String(sid)) throw new Error('赛程地址不匹配');
      var j = await get(url); var result = parseDqd(j, cfg, args, 'get_matches'); byRound[i] = result.events; return result.events;
    }
    var chosen = [];
    if (cfg.id === 'uefa.champions') {
      var pending = rounds.map(function (_,i) { return i; });
      await Promise.all([0,1,2].map(async function () { while (pending.length) { var events = await at(pending.shift()); chosen = chosen.concat(events); } }));
    } else {
      var l = 0, r = rounds.length - 1, found = rounds.length;
      while (l <= r) {
        var mid = Math.floor((l+r)/2), list = await at(mid);
        var max = Math.max.apply(Math, list.map(function (e) { return Date.parse(e.date); }));
        if (max >= loDate) { found = mid; r = mid-1; } else l = mid+1;
      }
      for (var i = Math.max(0, found-1); i < Math.min(rounds.length, found+3); i++) chosen = chosen.concat(await at(i));
    }
    var seen = {};
    chosen = chosen.filter(function (e) { var t = Date.parse(e.date); if (seen[e.id] || t < loDate || t >= hiDate) return false; seen[e.id] = true; return true; });
    var result = stamp({ events: chosen, center: args.date, fullSeason: false }, cfg, args.season, '懂球帝');
    result.updatedAt = new Date(oldest).toISOString();
    return result;
  });
}
function fromDqd(cfg, args, kind) {
  if (kind === 'get_player_stats' && !CATEGORIES[args.category].dqd) return Promise.reject(new Error('懂球帝暂无该项')); 
  return dqdSeason(cfg, args.season).then(function (sid) {
    if (kind === 'get_matches') return dqdMatches(cfg, args, sid);
    return memoJson(dqdUrl(kind === 'get_standings' ? 'standing' : 'person_ranking', sid, kind === 'get_player_stats' ? '&type=' + CATEGORIES[args.category].dqd : ''), 180000).then(function (j) { var result = parseDqd(j, cfg, args, kind);
      result.updatedAt = new Date(receivedAt.get(j)).toISOString();
      return result; });
  });
}
var JSONP_SEQ = 0;
function jsonp(url) {
  return new Promise(function (resolve, reject) {
    var name = 'footballData' + (++JSONP_SEQ), script = document.createElement('script');
    var timer = setTimeout(function () { finish(); reject(new Error('新浪接口超时')); }, 2600);
    function finish() { clearTimeout(timer); script.remove(); window[name] = function () {}; setTimeout(function () { delete window[name]; }, 10000); }
    window[name] = function (data) { finish(); resolve(data); };
    script.onerror = function () { finish(); reject(new Error('新浪接口不可达')); };
    script.referrerPolicy = 'no-referrer'; script.src = url + '&callback=' + name; document.head.appendChild(script);
  });
}
function fromSina(cfg, args) {
  if (!cfg.sina) return Promise.reject(new Error('该赛事暂无新浪备用接口'));
  var request = location.hostname === 'appassets.androidplatform.net'
    ? timedJson('/api/standings/' + cfg.id + '/' + args.season, 3200)
    : jsonp('https://api.sports.sina.com.cn/?p=sports&s=sport_client&a=index&_sport_t_=football&_sport_s_=opta&_sport_a_=teamOrder&use_type=group&type=' + cfg.sina + '&season=' + args.season);
  return request.then(function (j) {
    if (!j.result || !j.result.status || j.result.status.code !== 0) throw new Error('新浪数据无效');
    var rows = collect(j.result.data, function (r) { return r.team_id && r.team_order && r.team_cn; });
    var type = {'eng.1':8,'esp.1':23,'ita.1':21,'ger.1':22,'fra.1':24}[cfg.id];
    if (!rows.length || !rows.every(function (r) { return Number(r.type_id) === type && String(r.league_id) === String(args.season); })) throw new Error('新浪联赛或赛季不匹配');
    return tableResult(rows.map(function (r) { return { id: 'sina:' + r.team_id, rank: Number(r.team_order), team: r.team_cn, badge: httpsImage(r.logo), played: asNumber(r.count), win: asNumber(r.win), draw: asNumber(r.draw), loss: asNumber(r.lose), gf: asNumber(r.goal), ga: asNumber(r.losegoal), gd: asNumber(r.truegoal), points: asNumber(r.score) }; }), cfg, args.season, '新浪体育');
  });
}
