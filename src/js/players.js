var touchingTable = false;
document.addEventListener('touchstart',function(e){ if(e.target.closest('.table-wrap, .days, .tabs'))touchingTable=true; },{passive:true});
document.addEventListener('touchend',function(e){ if(!e.touches.length)touchingTable=false; },{passive:true});
document.addEventListener('touchcancel',function(){ touchingTable=false; },{passive:true});
function whenTouchEnds(update){if(touchingTable)setTimeout(function(){whenTouchEnds(update);},120);else update();}
function scrollRegion(wrap, label) {
  wrap.setAttribute('role','region'); wrap.setAttribute('aria-label',label);
}
function setPlayerCategory(category) {
  state.playerCategory = CATEGORIES[category] ? category : 'goals'; state.playerLimit = 20;
  document.querySelectorAll('[data-player-category]').forEach(function (button) { button.setAttribute('aria-selected',button.dataset.playerCategory === state.playerCategory ? 'true' : 'false'); });
  savePrefs(); loadPlayers(false);
}
var PHOTO_QUEUE = [], PHOTO_ACTIVE = 0;
function queuePhoto(task) { PHOTO_QUEUE.push(task); pumpPhotos(); }
function pumpPhotos() {
  while (PHOTO_ACTIVE < 4 && PHOTO_QUEUE.length) {
    var task = PHOTO_QUEUE.shift(); PHOTO_ACTIVE++;
    Promise.resolve().then(task).catch(function () {}).finally(function () { PHOTO_ACTIVE--; pumpPhotos(); });
  }
}
function playerPhotoFallbackUrl() {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="#edf3f0"/><circle cx="40" cy="28" r="14" fill="#afc7ba"/><path d="M12 78a28 28 0 0 1 56 0" fill="#afc7ba"/></svg>');
}
var avatarObserver = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
  entries.forEach(function (entry) { if (entry.isIntersecting) { avatarObserver.unobserve(entry.target); if (entry.target._loadPhoto) entry.target._loadPhoto(); } });
},{ rootMargin:'160px' }) : null;
function playerAvatar(player) {
  var avatar = el('span','player-avatar'), img = document.createElement('img');
  img.alt = player.name + '照片'; img.width = 64; img.height = 64; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
  var library = PHOTO_LIBRARY[player.id] || {};
  if (!library.local && player.name) {
    var wantedName = String(player.name).replace(/[\s·.\-_'’]/g,'').toLowerCase();
    var wantedTeam = String(player.team || '').replace(/[\s·.\-_'’]/g,'').toLowerCase();
    for (var libraryId in PHOTO_LIBRARY) {
      var candidate = PHOTO_LIBRARY[libraryId];
      var candidateName = String(candidate.name || '').replace(/[\s·.\-_'’]/g,'').toLowerCase();
      var candidateTeam = String(candidate.team || '').replace(/[\s·.\-_'’]/g,'').toLowerCase();
      if (candidateName && candidateName === wantedName && (!wantedTeam || candidateTeam === wantedTeam)) { library = candidate; break; }
    }
  }
  var embedded = EMBEDDED_PHOTOS[library.local];
  var sources = [httpsImage(player.photo)].concat(library.urls || []).filter(function (url,i,a) { return url && !/default|no[_-]?(avatar|photo|logo)/i.test(url) && a.indexOf(url) === i; });
  if (embedded) { img.src = embedded; img.dataset.photoState = 'real-local'; }
  else if (PHOTO_URLS[player.id]) { img.src = PHOTO_URLS[player.id]; img.dataset.photoState = 'real'; }
  else { img.src = playerPhotoFallbackUrl(); img.dataset.photoState = 'pending'; }
  avatar.appendChild(img);
  if (embedded) return avatar;
  avatar._loadPhoto = function () {
    queuePhoto(async function () {
      if (!avatar.isConnected) return;
      for (var i = 0; i < sources.length; i++) {
        if (!avatar.isConnected) return;
        var url = sources[i];
        var okay = await new Promise(function (resolve) {
          var probe = new Image(), settled = false;
          var timer = setTimeout(function () { finish(false); },1800);
          function finish(ok) { if (settled) return; settled = true; clearTimeout(timer); probe.onload = probe.onerror = null; if (!ok) probe.src = ''; resolve(ok); }
          probe.referrerPolicy = 'no-referrer'; probe.onload = function () { finish(probe.naturalWidth >= 32 && probe.naturalHeight >= 32); }; probe.onerror = function () { finish(false); }; probe.src = url;
        });
        if (okay) { img.src = url; img.dataset.photoState = 'real'; PHOTO_URLS[player.id] = url; return; }
      }
      img.dataset.photoState = 'unavailable'; img.alt = player.name + '，照片暂不可用'; avatar.title = '照片暂不可用，联网后可点击刷新重试';
    });
  };
  // Observe only after the table has entered the DOM.
  setTimeout(function () { if (!avatar.isConnected) return; if (avatarObserver) avatarObserver.observe(avatar); else avatar._loadPhoto(); },0);
  return avatar;
}
function renderPlayers() {
  var body = $('playersBody'), meta = $('playersMeta'), league = currentLeague();
  var previousScroll=body.querySelector('.table-wrap')?.scrollLeft || 0;
  if (avatarObserver) avatarObserver.disconnect(); body.textContent = '';
  if (!league) { meta.textContent = ''; return; }
  var category = state.playerCategory, config = CATEGORIES[category], key = league.id + '|' + state.season + '|' + category;
  var entry = state.playerCache[key], data = entry && entry.data;
  var players = data && data.players ? data.players.slice() : [];
  players.sort(function (a,b) { return (b[category] - a[category]) || ((a.sourceRank || 9999) - (b.sourceRank || 9999)); });
  meta.textContent = league.name + ' · ' + seasonText(state.season) + (state.compact ? '' : ' · ' + config.label) + (data ? sourceText(data) : '') + (state.playerLoadingKey === key ? ' · 正在更新' : '');
  if (!players.length) {
    body.appendChild(stateNode(state.playerLoadingKey === key ? '正在加载' + league.name + config.label : entry && entry.error ? entry.error.message : '该来源暂未提供此榜单，可切换其他分类查看',false,state.playerLoadingKey === key)); return;
  }
  var wrap = el('div','table-wrap'), table = el('table','player-table'), thead = el('thead'), head = el('tr');
  var columns = category === 'goals' ? ['排名','球员','所属球队','进球'] : category === 'assists' ? ['排名','球员','所属球队','助攻'] : ['排名','球员','所属球队','进球','助攻','出场','评分'];
  columns.forEach(function (title) { var th=el('th',null,title); th.scope='col'; if(title===config.statLabel) th.className='selected-stat'; head.appendChild(th); });
  thead.appendChild(head);var tbody=el('tbody');
  players.slice(0,state.playerLimit || 20).forEach(function (p,index) {
    var tr=el('tr'); tr.appendChild(el('td','player-rank',index + 1));
    var td=el('td'),cell=el('div','player-cell'),info=el('span');cell.appendChild(playerAvatar(p));info.appendChild(el('span','player-name',p.name));info.appendChild(el('span','player-team',p.team || '暂未提供'));cell.appendChild(info);td.appendChild(cell);tr.appendChild(td);
    tr.appendChild(el('td','player-team-cell',p.team || '暂未提供'));
    function value(field) { var v=asNumber(p[field]); if(v===null) return '—'; return field==='rating' ? v.toFixed(2) : v; }
    var fields = category === 'goals' ? ['goals'] : category === 'assists' ? ['assists'] : ['goals','assists','apps','rating'];
    fields.forEach(function (f) { tr.appendChild(el('td','player-stat'+(f===category?' selected-stat':''),value(f))); });tbody.appendChild(tr);
  });
  table.appendChild(thead);table.appendChild(tbody);wrap.appendChild(table);body.appendChild(wrap);scrollRegion(wrap,league.name+config.label);wrap.scrollLeft=previousScroll;
  body.appendChild(el('p','table-note','显示前 ' + Math.min(players.length,state.playerLimit || 20) + ' 名 · 未提供的统计显示为 — · 评分采用来源网站的媒体评分'));
  if (players.length > (state.playerLimit || 20)) { var more=el('button','btn more-players','再显示 20 名');more.type='button';more.onclick=function () { state.playerLimit=(state.playerLimit || 20)+20;renderPlayers(); };body.appendChild(more); }
}
function loadPlayers(force) {
  var request = ++viewRequest;
  state.playerLoadingKey = null;
  var league=currentLeague();if(!league)return Promise.resolve();
  var year=state.season, category=state.playerCategory, key=league.id+'|'+year+'|'+category;
  var args={leagueId:league.id,season:year,category:category}, entry=state.playerCache[key];
  if(navigator.onLine && !force && entry && entry.data && !entry.data.offline && Date.now()-entry.at<180000){renderPlayers();return Promise.resolve();}
  if(!entry || !entry.data){var snapshot=snapshotFor('get_player_stats',args);if(snapshot)state.playerCache[key]={data:snapshot};}
  state.playerLoadingKey=key;renderPlayers();
  return call('get_player_stats',args).then(function (data) { if (request===viewRequest) state.playerCache[key]={data:data,at:Date.now()}; },function(error){if (request===viewRequest) state.playerCache[key]={error:error};}).finally(function () {
    if(request===viewRequest && state.playerLoadingKey===key)state.playerLoadingKey=null;
    whenTouchEnds(function(){if(request===viewRequest && state.leagueId===league.id && state.season===year && state.playerCategory===category)renderPlayers();});
  });
}
