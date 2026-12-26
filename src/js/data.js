var DATA_CACHE_KEY = 'football:data:v4';
function dataKey(kind, args) { return [kind,args.leagueId,args.season,kind === 'get_matches' ? args.date : args.category || ''].join('|'); }
function readStored(key) { try { return JSON.parse(localStorage.getItem(DATA_CACHE_KEY) || '{}')[key]; } catch (_) { return null; } }
function saveStored(key, data) {
  try {
    var all = JSON.parse(localStorage.getItem(DATA_CACHE_KEY) || '{}');
    all[key] = data;
    var keys = Object.keys(all).sort(function (a,b) { return Date.parse(all[b].updatedAt) - Date.parse(all[a].updatedAt); });
    var trimmed = {}; keys.slice(0,36).forEach(function (k) { trimmed[k] = all[k]; }); localStorage.setItem(DATA_CACHE_KEY,JSON.stringify(trimmed));
  } catch (_) {}
}
function validateData(data, args, kind) {
  if (!data || !data.ok || data.leagueId !== args.leagueId || String(data.season) !== String(args.season)) throw new Error('联赛或赛季校验失败');
  if (kind === 'get_player_stats' && data.category !== args.category) throw new Error('球员分类不一致');
  if (kind === 'get_matches') {
    if (!Array.isArray(data.events) || data.events.some(function (e) { return e.leagueId !== args.leagueId || !e.home || !e.away || isNaN(Date.parse(e.date)); })) throw new Error('赛程所属联赛不匹配');
    if (!data.fullSeason && data.center !== args.date && !(data.coverageFrom && addDays(args.date,-3)>=data.coverageFrom && addDays(args.date,3)<=data.coverageTo)) throw new Error('赛程日期不匹配');
  }
  return data;
}
function snapshotFor(kind, args) {
  var key = dataKey(kind, args), saved = readStored(key);
  try { if (saved) return Object.assign({},validateData(saved,args,kind),{ offline: true }); } catch (_) {}
  var group = SNAPSHOT[args.leagueId]; if (!group || group.season !== String(args.season)) return null;
  var value = kind === 'get_standings' ? group.standings : kind === 'get_matches' ? group.matches : group.players[args.category];
  try { return value ? Object.assign({},validateData(value,args,kind),{ offline: true, builtIn: true }) : null; } catch (_) { return null; }
}
// Keep the date controls usable outside the saved window. The view marks
// uncovered days as unknown and never counts them as days without fixtures.
function localData(kind, args) {
  var result = snapshotFor(kind, args);
  if (result || kind !== 'get_matches') return result;
  var group = SNAPSHOT[args.leagueId], matches = group && group.matches;
  if (!matches || group.season !== String(args.season) || !matches.coverageFrom || !matches.coverageTo) return null;
  try {
    validateData(matches, Object.assign({}, args, {date:matches.center}), kind);
    return Object.assign({}, matches, {offline:true, builtIn:true});
  } catch (_) { return null; }
}
function playerIdentityPart(value) {
  return String(value || '').replace(/[\s·.\-_'’]/g,'').toLowerCase();
}
function playerIdentity(player) {
  return playerIdentityPart(player.name) + '|' + playerIdentityPart(player.team);
}
function samePlayer(a, b) {
  if (a.id && b.id && a.id.split(':')[0] === b.id.split(':')[0]) return a.id === b.id;
  return !!a.name && !!a.team && playerIdentity(a) === playerIdentity(b);
}
function mergePlayerData(items, cfg, args) {
  var byIdentity = new Map(), sourceNames = [];
  items.forEach(function (data) {
    if (!data || !Array.isArray(data.players)) return;
    if (data.source && sourceNames.indexOf(data.source) < 0) sourceNames.push(data.source);
    data.players.forEach(function (player) {
      var key = player.id || playerIdentity(player), current = byIdentity.get(key);
      if (!current) current = Array.from(byIdentity.values()).find(function (candidate) { return samePlayer(candidate, player); });
      if (!current) {
        current = Object.assign({}, player);
        byIdentity.set(key, current);
      } else {
        Object.keys(player).forEach(function (field) {
          if (field === 'sourceRank') {
            if (asNumber(player[field]) !== null && (asNumber(current[field]) === null || asNumber(player[field]) < asNumber(current[field]))) current[field] = player[field];
          } else if (field === 'photo' && !current.photo) current.photo = player.photo;
          else if ((current[field] === null || current[field] === undefined || current[field] === '') && player[field] !== null && player[field] !== undefined && player[field] !== '') current[field] = player[field];
        });
      }
    });
  });
  var players = Array.from(byIdentity.values()).filter(function (player) { return player[args.category] !== null && player[args.category] !== undefined; });
  players.sort(function (a,b) { return (asNumber(b[args.category]) || 0) - (asNumber(a[args.category]) || 0) || (asNumber(a.sourceRank) || 9999) - (asNumber(b.sourceRank) || 9999); });
  return stamp({ players: players, category: args.category }, cfg, args.season, sourceNames.length ? sourceNames.join(' / ') : '中国大陆网站');
}
function playerDataFromProviders(cfg, args, category) {
  var next = Object.assign({}, args, { category: category });
  var jobs = [
    function () { return fromZb(cfg, next, 'get_player_stats', 'stats.qiumibao.com'); },
    function () { return fromDqd(cfg, next, 'get_player_stats'); },
    function () { return fromZb(cfg, next, 'get_player_stats', 'dc.qiumibao.com'); }
  ];
  return providerRace(jobs.map(function (job) {
    return function () { return job().then(function (data) { return validateData(data, next, 'get_player_stats'); }); };
  })).catch(function () {
    var fallback = snapshotFor('get_player_stats', next);
    if (fallback) return fallback;
    throw new PageError('该球员榜暂未提供');
  });
}
function loadPlayerBundle(cfg, args) {
  var categories = args.category === 'rating' ? Object.keys(CATEGORIES) : [args.category];
  return Promise.all(categories.map(function (category) { return playerDataFromProviders(cfg, args, category).catch(function () { return null; }); }))
    .then(function (results) {
      var usable = results.filter(Boolean);
      if (!usable.length) throw new PageError('该球员榜暂未提供');
      var selected = usable.find(function (data) { return data.category === args.category; });
      if (!selected) throw new PageError('该球员榜暂未提供');
      // Never stamp an offline board with the current time. Supplemental
      // rankings must not overwrite the primary metric or introduce new rows.
      if (selected.offline || args.category !== 'rating') return selected;
      var additional = usable.filter(function (data) { return data !== selected; });
      var fields = additional.map(function (data) {
        return { category: data.category, players: data.players.map(function (player) {
          var row = {id:player.id, name:player.name, team:player.team};
          row[data.category] = player[data.category];
          return row;
        }) };
      });
      var merged = mergePlayerData([selected].concat(fields), cfg, args);
      merged.updatedAt = selected.updatedAt;
      merged.source = selected.source;
      merged.statSources = {};
      usable.forEach(function (x) { merged.statSources[x.category] = {source:x.source,updatedAt:x.updatedAt,offline:!!x.offline}; });
      merged.cachedStats = additional.filter(function (x) { return x.offline; }).map(function (x) {
        return CATEGORIES[x.category].statLabel;
      });
      return merged;
    });
}
function call(kind, args) {
  args = Object.assign({},args);
  if (kind === 'list_leagues') { var year = directSeasonYear(); return Promise.resolve({ok:true,leagues:DIRECT_LEAGUES.map(function (l) { return {id:l.id,name:l.name,season:String(year),seasonLabel:seasonText(year)}; })}); }
  var cfg = configFor(args.leagueId); if (!cfg) return Promise.reject(new PageError('未知联赛'));
  args.season = String(args.season || directSeasonYear());
  var key = dataKey(kind,args), flights = API_FLIGHTS;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    var local = localData(kind, args);
    return local ? Promise.resolve(local) : Promise.reject(new PageError('暂无本赛季的离线数据，请联网后刷新。'));
  }
  if (API_FLIGHTS[key]) return API_FLIGHTS[key];
  if (kind === 'get_player_stats') {
    var bundle = loadPlayerBundle(cfg, args).then(function (data) { if (flights === API_FLIGHTS && !data.offline) saveStored(key, data); return data; }).catch(function () {
      var fallback = localData(kind,args); if (fallback) return fallback;
      throw new PageError('网络暂时不可达，暂无该联赛该分类的球员数据。');
    }).finally(function () { if (API_FLIGHTS[key] === bundle) delete API_FLIGHTS[key]; });
    API_FLIGHTS[key] = bundle; return bundle;
  }
  var jobs = [function () { return fromZb(cfg,args,kind,'stats.qiumibao.com'); },function () { return fromDqd(cfg,args,kind); },function () { return fromZb(cfg,args,kind,'dc.qiumibao.com'); }];
  if (kind === 'get_standings') jobs.push(function () { return fromSina(cfg,args); });
  var p = providerRace(jobs.map(function (job) { return function () { return job().then(function (d) { return validateData(d,args,kind); }); }; })).then(function (data) { if (flights === API_FLIGHTS) saveStored(key,data); return data; }).catch(function () {
    var fallback = localData(kind,args); if (fallback) return fallback;
    throw new PageError('网络暂时不可达，暂无该联赛该时段的数据。请稍后刷新。');
  }).finally(function () { if (API_FLIGHTS[key] === p) delete API_FLIGHTS[key]; });
  API_FLIGHTS[key] = p; return p;
}
function sourceText(data) {
  var date = data.updatedAt ? new Date(data.updatedAt) : null;
  var source = data.offline ? (data.builtIn ? '离线快照' : '本地缓存') :
    data.source === '直播吧' ? '' : data.source === '直播吧备用' ? '备用来源' : data.source;
  if (state.compact) {
    var time = date && !isNaN(date.getTime()) ? date.toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}) : '';
    var cached = data.cachedStats && data.cachedStats.length ? ' · ' + data.cachedStats.join('、') + '含缓存' : '';
    return (source ? ' · ' + source : '') + (time ? ' · ' + (data.offline ? '' : '更新于 ') + time : '') + cached;
  }
  return (source ? ' · ' + (data.offline ? '' : '来源 ') + source : '') + (data.cachedStats && data.cachedStats.length ? ' · ' + data.cachedStats.join('、') + '含缓存' : '') + (date && !isNaN(date.getTime()) ? ' · ' + (data.offline ? '' : '更新于 ') + date.toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}) : '');
}

