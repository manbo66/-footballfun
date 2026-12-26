function zhName(name) { return ZH[name] || name || ''; }

function initials(name) {
  var zh = ZH[name];
  if (zh) return zh.slice(0, 2);
  var parts = String(name || '').split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return parts.length ? parts[0].slice(0, 3).toUpperCase() : '?';
}

function findTeamSource(leagueId, teamId) {
  var group=SNAPSHOT[leagueId],rows=group&&group.standings&&group.standings.rows||[];
  var r=rows.find(function(r){return r.id===teamId});return r?{id:r.id,name:r.team,badge:r.badge}:null;
}
function resolveTeam(team, leagueId) {
  team = team || {};
  var source = findTeamSource(leagueId, team.id);
  return {
    id: team.id || (source && source.id) || '',
    name: team.name || (source && source.name) || '',
    badge: team.badge || (source && source.badge) || '',
    abbr: team.abbr || (source && source.abbr) || '',
    form: team.form || ''
  };
}

function badge(url, name, abbr) {
  var wrap = el('span', 'badge');
  wrap.setAttribute('aria-hidden', 'true');
  if (url) {
    var img = document.createElement('img');
    img.alt = '';
    img.width = 28;
    img.height = 28;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.onerror = function () { img.remove(); };
    img.referrerPolicy='no-referrer';
    img.src = EMBEDDED_BADGES[url] || url;
    wrap.appendChild(img);
  }
  return wrap;
}

function pad(n) { return (n < 10 ? '0' : '') + n; }

function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

function parseDate(str) {
  var p = String(str).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function addDays(str, n) {
  var d = parseDate(str);
  d.setDate(d.getDate() + n);
  return dateStr(d);
}

function stateNode(message, isError, spin) {
  var box = el('div', 'state' + (isError ? ' error' : ''));
  if (spin) box.appendChild(el('span', 'spin'));
  box.appendChild(document.createTextNode(message));
  return box;
}

function currentLeague() {
  for (var i = 0; i < state.leagues.length; i++) {
    if (state.leagues[i].id === state.leagueId) return state.leagues[i];
  }
  return null;
}

function savePrefs() {
  if (!state.leagueId) return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ leagueId: state.leagueId, season: state.season, tab: state.tab, playerCategory: state.playerCategory }));
  } catch (error) { /* ignore */ }
}

function loadPrefs() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    return {};
  }
}

function renderLeagueTabs() {
  var nav = $('leagueTabs');
  var oldScroll=nav.scrollLeft;
  nav.textContent = '';
  state.leagues.forEach(function (league) {
    var isChampions = league.id === 'uefa.champions';
    if (isChampions) nav.appendChild(el('span', 'tab-divider', ''));
    var btn = el('button', 'tab' + (isChampions ? ' tab-champions' : ''), league.name);
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', league.id === state.leagueId ? 'true' : 'false');
    if (isChampions) btn.setAttribute('aria-label', '欧冠专区');
    btn.onclick = function () {
      if (state.leagueId === league.id) return;
      state.leagueId = league.id;
      state.season = league.season;
      renderLeagueTabs();
      state.day=null;state.playerLimit=20;
      savePrefs();
      loadVisible(false);
    };
    nav.appendChild(btn);
  });
  nav.scrollLeft=oldScroll;
  if ($('seasonLabel')) $('seasonLabel').textContent=seasonText(state.season)+' 赛季';

}
function setTab(tab) {
  state.tab = tab;
  $('tabStandings').setAttribute('aria-selected', tab === 'standings' ? 'true' : 'false');
  $('tabPlayers').setAttribute('aria-selected', tab === 'players' ? 'true' : 'false');
  $('tabMatches').setAttribute('aria-selected', tab === 'matches' ? 'true' : 'false');
  $('standingsView').hidden = tab !== 'standings';
  $('playersView').hidden = tab !== 'players';
  $('matchesView').hidden = tab !== 'matches';
  savePrefs();
  if(state.leagueId)loadVisible(false);
}

function renderStandings(entry) {
  var body = $('standingsBody');
  var previousScroll=body.querySelector('.table-wrap')?.scrollLeft || 0;
  var meta = $('standingsMeta');
  var legend = $('standingsLegend');
  body.textContent = '';
  legend.textContent = '';
  if (entry.error) {
    meta.textContent = '';
    body.appendChild(stateNode(entry.error.message, true, false));
    return;
  }
  var data = entry.data;
  if(!data || data.leagueId!==state.leagueId || String(data.season)!==String(state.season)){body.appendChild(stateNode('积分榜所属联赛不匹配，请刷新',true,false));return;}
  var rows = data.rows || [];
  if (!rows.length) {
    meta.textContent = data.seasonLabel ? data.seasonLabel + ' 赛季' : '';
    body.appendChild(stateNode('该赛季暂无积分榜数据', false, false));
    return;
  }
  meta.textContent = (data.leagueName || (currentLeague() && currentLeague().name) || '') + ' · ' + data.seasonLabel + (state.compact ? '' : ' 赛季 · 共 ' + rows.length + ' 支球队') + sourceText(data);
  var labels = data.zoneLabels || {};
  var defaultLabels = { 'z-cl': '欧冠区', 'z-el': '欧联区', 'z-re': '降级区' };
  var isChampionsLeague = currentLeague() && currentLeague().id === 'uefa.champions';
  if (rows.length) {
    var legendTitle = el('span', 'legend-title', '分区说明');
    legend.appendChild(legendTitle);
    ['z-cl', 'z-el', 'z-re'].forEach(function (zone) {
      var item = el('span', 'legend-item');
      item.appendChild(el('i', zone));
      item.appendChild(document.createTextNode(labels[zone] || defaultLabels[zone]));
      legend.appendChild(item);
    });
  }
  var wrap = el('div', 'table-wrap');
  var table = el('table');
  var thead = el('thead');
  var head = el('tr');
  ['排名', '球队', '赛', '胜', '平', '负', '进:失', '净', '积分'].forEach(function (title, index) {
    var th = el('th', null, title);
    th.scope = 'col';
    if (index >= 3 && index <= 5) th.className = 'col-wdl';
    if (index === 7) th.className = 'col-gd';
    head.appendChild(th);
  });
  thead.appendChild(head);
  var tbody = el('tbody');
  rows.forEach(function (row) {
    var tr = el('tr', row.zone || null);

    var tdRank = el('td');
    var rank = el('span', 'rank');
    rank.appendChild(el('i'));
    rank.appendChild(document.createTextNode(row.rank));
    tdRank.appendChild(rank);

    var tdTeam = el('td');
    var team = el('div', 'team');
    var rowTeam = resolveTeam({ id: row.id, name: row.team, badge: row.badge, abbr: row.abbr }, state.leagueId);
    team.appendChild(badge(rowTeam.badge, rowTeam.name, rowTeam.abbr));
    team.appendChild(el('span', 'tname', zhName(rowTeam.name)));
    tdTeam.appendChild(team);

    tr.appendChild(tdRank);
    tr.appendChild(tdTeam);
    [row.played, row.win, row.draw, row.loss].forEach(function (value,index) {
      tr.appendChild(el('td', index ? 'col-wdl' : null, value === null ? '-' : value));
    });
    tr.appendChild(el('td', null, (row.gf === null ? '-' : row.gf) + ':' + (row.ga === null ? '-' : row.ga)));
    tr.appendChild(el('td', 'col-gd', row.gd === null ? '-' : (row.gd > 0 ? '+' + row.gd : row.gd)));
    tr.appendChild(el('td', 'pts', row.points));
    tbody.appendChild(tr);
  });
  table.appendChild(thead);
  table.appendChild(tbody);
  wrap.appendChild(table);
  body.appendChild(wrap);
  scrollRegion(wrap,'积分榜');
  wrap.scrollLeft=previousScroll;
}

function groupByDay(events) {
  var map = {};
  (events || []).forEach(function (ev) {
    var d = new Date(ev.date);
    if (isNaN(d.getTime())) return;
    var key = dateStr(d);
    if (!map[key]) map[key] = [];
    map[key].push(ev);
  });
  Object.keys(map).forEach(function (key) {
    map[key].sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  });
  return map;
}

function pickDay(days, groups, today) {
  var center = days.indexOf(today) !== -1 ? today : days[3];
  if (groups[center]) return center;
  var best = null;
  var bestDist = Infinity;
  days.forEach(function (key, index) {
    if (!groups[key]) return;
    var dist = Math.abs(index - days.indexOf(center));
    if (dist < bestDist) {
      bestDist = dist;
      best = key;
    }
  });
  return best || center;
}

var FORM_TEXT = { W: ['w', '胜'], D: ['d', '平'], L: ['l', '负'] };

function formNode(form) {
  var box = el('span', 'tform');
  box.title = '近 5 场战绩';
  box.appendChild(el('b', null, '近5场'));
  String(form || '').toUpperCase().split('').forEach(function (ch) {
    if (!FORM_TEXT[ch]) return;
    var chip = el('i', FORM_TEXT[ch][0], FORM_TEXT[ch][1]);
    if (box.children.length > 5) box.removeChild(box.children[1]);
    box.appendChild(chip);
  });
  return box.children.length > 1 ? box : null;
}

// 赛程卡片里的一侧球队：队名、近期战绩、队徽；主队徽标在右，客队徽标在左。
function teamSide(team, isHome, isWin) {
  var resolved = resolveTeam(team, state.leagueId);
  var side = el('div', 'side ' + (isHome ? 'home' : 'away') + (isWin ? ' win' : ''));
  var col = el('span', 'tcol');
  col.appendChild(el('span', 'tname', zhName(resolved.name)));
  var form = formNode(resolved.form);
  if (form) col.appendChild(form);
  var logo = badge(resolved.badge, resolved.name, resolved.abbr);
  if (isHome) {
    side.appendChild(col);
    side.appendChild(logo);
  } else {
    side.appendChild(logo);
    side.appendChild(col);
  }
  return side;
}

function isUnknownDay(data, day) {
  return data.offline && data.coverageFrom && data.coverageTo && (day < data.coverageFrom || day > data.coverageTo);
}

function renderMatches(entry) {
  var body = $('matchesBody');
  var strip = $('dayStrip');
  var dayScroll=strip.scrollLeft;
  var meta = $('matchesMeta');
  body.textContent = '';
  strip.textContent = '';
  if (entry.error) {
    $('weekRange').textContent = '';
    meta.textContent = '';
    body.appendChild(stateNode(entry.error.message, true, false));
    return;
  }
  if(!entry.data || entry.data.leagueId!==state.leagueId || entry.data.events.some(function(e){return e.leagueId!==state.leagueId;})){body.appendChild(stateNode('赛程所属联赛不匹配，请刷新',true,false));return;}
  var groups = groupByDay(entry.data.events || []);
  var today = dateStr(new Date());
  var days = [];
  for (var offset = -3; offset <= 3; offset++) days.push(addDays(state.weekCenter, offset));
  if (days.indexOf(state.day) === -1) state.day = pickDay(days, groups, today);

  $('weekRange').textContent = days[0].slice(5).replace('-', '/') + ' - ' + days[6].slice(5).replace('-', '/');
  $('todayBtn').hidden = state.weekCenter === today;
  days.forEach(function (key) {
    var d = parseDate(key);
    var btn = el('button', 'day');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', key === state.day ? 'true' : 'false');
    btn.appendChild(el('b', null, key === today ? '今天' : WEEK[d.getDay()]));
    btn.appendChild(el('span', null, (d.getMonth() + 1) + '/' + d.getDate()));
    var count = groups[key] ? groups[key].length : 0;
    btn.appendChild(el('em', null, isUnknownDay(entry.data, key) ? '无数据' : count ? count + ' 场' : '无比赛'));
    btn.onclick = function () {
      state.day = key;
      renderMatches(entry);
    };
    strip.appendChild(btn);
  });

  strip.scrollLeft=dayScroll;
  var selectedDay=strip.querySelector('[aria-selected=\"true\"]');
  if(selectedDay){var a=selectedDay.getBoundingClientRect(),b=strip.getBoundingClientRect();if(a.right>b.right)strip.scrollLeft+=a.right-b.right;if(a.left<b.left)strip.scrollLeft+=a.left-b.left;}
  var list = groups[state.day] || [];
  var leagueName = currentLeague() ? currentLeague().name : '';
  meta.textContent = leagueName + ' · ' + seasonText(state.season) + (!state.compact && list.length ? ' · 当天共 ' + list.length + ' 场比赛' : '') + sourceText(entry.data);
  if (isUnknownDay(entry.data, state.day)) {
    body.appendChild(stateNode('暂无该日期的离线数据', false, false));
    return;
  }
  if (!list.length) {
    body.appendChild(stateNode('当天没有比赛，可以切换上方日期查看', false, false));
    return;
  }
  list.forEach(function (ev) {
    var card = el('div', 'match');
    var when = el('div', 'when');
    var d = new Date(ev.date);
    when.appendChild(el('b', null, isNaN(d.getTime()) ? '' : pad(d.getHours()) + ':' + pad(d.getMinutes())));
    var note = ev.completed ? '完场' : (ev.state === 'in' ? ('进行中' + (ev.clock ? ' ' + ev.clock : '')) : /postpon|cancel|delay/i.test(ev.status || '') ? '延期或取消' : '未开赛');
    when.appendChild(document.createTextNode(note));

    var line = el('div', 'mline');
    var hasScore = ev.home && ev.away && ev.home.score !== null && ev.away.score !== null;
    line.appendChild(teamSide(ev.home, true, hasScore && ev.home.score > ev.away.score));
    var scoreBox = el('div', 'scorebox');
    scoreBox.appendChild(hasScore ? el('div', 'score', ev.home.score + ' : ' + ev.away.score) : el('div', 'score vs', 'VS'));
    line.appendChild(scoreBox);
    line.appendChild(teamSide(ev.away, false, hasScore && ev.away.score > ev.home.score));
    card.appendChild(when);
    card.appendChild(line);
    body.appendChild(card);
  });
}
