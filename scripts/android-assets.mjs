// Run after build.mjs. This file is the only web asset that goes into the APK.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const file = name => new URL('../' + name, import.meta.url);
const digest = (bytes, encoding = 'hex') => createHash('sha256').update(bytes).digest(encoding);
const input = readFileSync(file('dist/index.html'),'utf8');
const report = JSON.parse(readFileSync(file('reports/build.json')));
assert.equal(digest(input), report.sha256, 'Rebuild dist/index.html before syncing');
assert.doesNotMatch(input, /file:\/\/|[a-z]:[\\/]Users[\\/]|workbuddy|__SMART_PAGE__|sharecode=|localhost:|127\.0\.0\.1:/i);
const code = input.split('<script>')[1].split('</script>')[0];
const policy = ["default-src 'none'", "script-src 'sha256-" + digest(code,'base64') + "'",
    "style-src 'unsafe-inline'", "img-src data: https:",
    "connect-src 'self' https://stats.qiumibao.com https://dc.qiumibao.com https://sport-data.dongqiudi.com",
    "base-uri 'none'", "form-action 'none'", "frame-src 'none'"].join('; ');
const html = input
    .replace(/<header class="top">[\s\S]*?<\/header>/, '')
    .replace('</style>', '.wrap{padding-top:calc(6px + env(safe-area-inset-top))}.tabs,.bar,.player-filters{margin-bottom:7px}.week{padding:0 0 6px}.meta{line-height:1.55;margin-bottom:7px;word-break:keep-all}</style>')
    .replace('<head>', '<head><link rel="icon" href="data:,">').replace('<title>足球资讯</title>', '<title>球迷</title>')
    .replace('足球资讯 · 比赛时间按设备本地时区显示 · 分区为示意，资格以赛事官方公告为准','比赛时间按本地时区显示 · 分区以赛事官方公告为准')
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
assert.doesNotMatch(html, /<header|<h1|id="seasonLabel"|class="ball"/);
assert.match(html, /<div class="wrap">\s*<nav id="leagueTabs"/);
assert.ok(html.includes('Content-Security-Policy') && html.includes('<script>'+code+'</script>'));
const directory = file('FootballHub/app/src/main/assets/www/');
mkdirSync(directory,{recursive:true});
writeFileSync(new URL('index.html', directory), html);
console.log('Android HTML', Buffer.byteLength(html),digest(html));
