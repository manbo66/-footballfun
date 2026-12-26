function showLoading(standings,matches) {
  if(standings){$('standingsMeta').textContent='';$('standingsLegend').textContent='';$('standingsBody').replaceChildren(stateNode('正在加载积分榜',false,true));}
  if(matches){$('matchesMeta').textContent='';$('dayStrip').textContent='';$('weekRange').textContent='';$('matchesBody').replaceChildren(stateNode('正在加载赛程',false,true));}
}
var viewRequest = 0;
function loadLeague(force,parts) {
  var request = ++viewRequest;
  var league=currentLeague();if(!league)return Promise.resolve();
  var year=state.season, center=state.weekCenter;
  var want=parts || {standings:state.tab==='standings',matches:state.tab==='matches'};
  var tasks=[];
  function load(kind,cache,key,render) {
    var args={leagueId:league.id,season:year,date:center},entry=cache[key];
    function isCurrent(){return request===viewRequest && state.leagueId===league.id && state.season===year && (kind!=='get_matches'||state.weekCenter===center);}
    if(navigator.onLine && !force && entry && entry.data && !entry.data.offline && Date.now()-entry.at<(kind==='get_matches'?60000:180000)){render(entry);return;}
    if(!entry || !entry.data){var snapshot=localData(kind,args);entry=snapshot?{data:snapshot}:null;}
    if(entry && entry.data){cache[key]=entry;render(entry);}else showLoading(kind==='get_standings',kind==='get_matches');
    var meta=$(kind==='get_standings'?'standingsMeta':'matchesMeta');meta.textContent += ' · 正在更新';
    tasks.push(call(kind,args).then(function (data) {
      if (!isCurrent()) return;
      var next={data:data,at:Date.now()};cache[key]=next;whenTouchEnds(function(){if(isCurrent())render(next);});
    },function(error){if (!isCurrent()) return;var next={error:error};cache[key]=next;whenTouchEnds(function(){if(isCurrent())render(next);});}));
  }
  if(want.standings)load('get_standings',state.standingsCache,league.id+'|'+year,renderStandings);
  if(want.matches)load('get_matches',state.matchesCache,league.id+'|'+year+'|'+center,renderMatches);
  return Promise.all(tasks);
}
function loadVisible(force) {
  if(state.tab==='players')return loadPlayers(force);
  return loadLeague(force);
}
function initTheme() {
  var toggle = $('themeToggle'), key = 'football:theme', saved;
  try { saved = localStorage.getItem(key); } catch (_) {}
  function apply(dark) {
    var theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    toggle.setAttribute('aria-checked', String(dark));
    document.querySelector('meta[name="theme-color"]').content = dark ? '#0d1716' : '#f4f7f5';
    if (window.FootballTheme) window.FootballTheme.postMessage(theme);
  }
  apply(saved === 'dark');
  toggle.onclick = function () {
    var dark = toggle.getAttribute('aria-checked') !== 'true';
    apply(dark);
    try { localStorage.setItem(key, dark ? 'dark' : 'light'); } catch (_) {}
  };
}

function init() {
  initTheme();
  state.compact = !$('seasonLabel');
  var prefs = loadPrefs();
  var today = dateStr(new Date());
  state.weekCenter = today;
  state.day = null;
  $('tabStandings').onclick = function () { setTab('standings'); };

  $('tabPlayers').onclick = function () { setTab('players'); };
  document.querySelectorAll('[data-player-category]').forEach(function (button) {
    button.onclick = function () { setPlayerCategory(button.getAttribute('data-player-category')); };
  });
  state.playerCategory = ['goals', 'assists', 'rating'].indexOf(prefs.playerCategory) !== -1 ? prefs.playerCategory : 'goals';
  document.querySelectorAll('[data-player-category]').forEach(function (button) {
    button.setAttribute('aria-selected', button.getAttribute('data-player-category') === state.playerCategory ? 'true' : 'false');
  });
  $('tabMatches').onclick = function () { setTab('matches'); };
  $('refresh').onclick = function () { resetRequests();var btn=this;btn.disabled=true;btn.textContent='更新中';Promise.resolve(loadVisible(true)).finally(function(){btn.disabled=false;btn.textContent='刷新';}); };
  var shiftWeek = function (offset) {
    state.weekCenter = addDays(state.weekCenter, offset);
    state.day = null;
    loadLeague(false, { standings: false, matches: true });
  };
  $('prevWeek').onclick = function () { shiftWeek(-7); };
  $('nextWeek').onclick = function () { shiftWeek(7); };
  $('todayBtn').onclick = function () {
    state.weekCenter = today;
    state.day = null;
    loadLeague(false, { standings: false, matches: true });
  };

  setTab(prefs.tab === 'matches' ? 'matches' : (prefs.tab === 'players' ? 'players' : 'standings'));
  showLoading(true, true);

  call('list_leagues', {}).then(function (data) {
    var majorLeagues = ['eng.1', 'esp.1', 'ita.1', 'ger.1', 'fra.1'];
    var allowedLeagues = majorLeagues.concat(['uefa.champions']);
    state.leagues = ((data && data.leagues) || []).filter(function (item) { return allowedLeagues.indexOf(item.id) !== -1; });
    var league = null;
    state.leagues.forEach(function (item) { if (item.id === prefs.leagueId) league = item; });
    league = league || state.leagues[0];
    if (!league) {
      $('standingsBody').textContent = '';
      $('standingsBody').appendChild(stateNode('暂无可用的联赛', true, false));
      $('matchesBody').textContent = '';
      return;
    }
    state.leagueId = league.id;
    state.season = league.season;
    renderLeagueTabs();
    loadVisible(false);
  }, function (error) {
    var message = error && error.message ? error.message : '数据加载失败，请稍后重试';
    $('standingsBody').textContent = '';
    $('standingsBody').appendChild(stateNode(message, true, false));
    $('matchesBody').textContent = '';
  });
}

function networkChanged() {
  resetRequests();
  state.standingsCache = {}; state.matchesCache = {}; state.playerCache = {};
  if (state.leagueId) loadVisible(true);
}
window.addEventListener('offline',networkChanged);
window.addEventListener('online',networkChanged);
setInterval(function(){if(!document.hidden && navigator.onLine && state.leagueId)loadVisible(false);},60000);
document.addEventListener("visibilitychange",function(){if(!document.hidden && state.leagueId)loadVisible(false);});
init();
