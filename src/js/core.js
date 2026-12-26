var STORE_KEY = 'football-standings:v1';

var ZH = {
  Arsenal: '阿森纳', 'Manchester City': '曼城', 'Brighton & Hove Albion': '布莱顿', 'Brighton and Hove Albion': '布莱顿',
  Liverpool: '利物浦', 'Leeds United': '利兹联', Brentford: '布伦特福德', 'Aston Villa': '阿斯顿维拉',
  'Newcastle United': '纽卡斯尔', 'Hull City': '赫尔城', Chelsea: '切尔西', 'AFC Bournemouth': '伯恩茅斯',
  Bournemouth: '伯恩茅斯', 'Tottenham Hotspur': '热刺', 'Nottingham Forest': '诺丁汉森林', Everton: '埃弗顿',
  'Coventry City': '考文垂', Sunderland: '桑德兰', Fulham: '富勒姆', 'Crystal Palace': '水晶宫',
  'Ipswich Town': '伊普斯维奇', 'Manchester United': '曼联', 'Wolverhampton Wanderers': '狼队',
  'West Ham United': '西汉姆联', Burnley: '伯恩利',
  Middlesbrough: '米德尔斯堡', 'West Bromwich Albion': '西布罗姆维奇', 'Stoke City': '斯托克城',
  'Birmingham City': '伯明翰', Southampton: '南安普顿', 'Swansea City': '斯旺西', 'Norwich City': '诺维奇',
  'Sheffield United': '谢菲尔德联', 'Queens Park Rangers': '女王公园巡游者', Wrexham: '雷克斯汉姆',
  'Bolton Wanderers': '博尔顿', Portsmouth: '朴茨茅斯', 'Blackburn Rovers': '布莱克本', 'Cardiff City': '加的夫城',
  'Charlton Athletic': '查尔顿', Millwall: '米尔沃尔', 'Lincoln City': '林肯城', Watford: '沃特福德',
  'Derby County': '德比郡', 'Bristol City': '布里斯托尔城', 'Preston North End': '普雷斯顿',
  Barcelona: '巴塞罗那', 'Real Madrid': '皇家马德里', 'Atlético Madrid': '马德里竞技', 'Atletico Madrid': '马德里竞技',
  'Real Betis': '皇家贝蒂斯', Sevilla: '塞维利亚', 'Athletic Club': '毕尔巴鄂竞技', 'Athletic Bilbao': '毕尔巴鄂竞技',
  Villarreal: '比利亚雷亚尔', 'Real Sociedad': '皇家社会', Alavés: '阿拉维斯', Alaves: '阿拉维斯',
  Espanyol: '西班牙人', 'Rayo Vallecano': '巴列卡诺', 'Racing Santander': '桑坦德竞技', Deportivo: '拉科鲁尼亚',
  Osasuna: '奥萨苏纳', Valencia: '巴伦西亚', Getafe: '赫塔费', 'Celta Vigo': '塞尔塔', Levante: '莱万特',
  Elche: '埃尔切', 'Málaga': '马拉加',
  Lazio: '拉齐奥', Internazionale: '国际米兰', Inter: '国际米兰', 'AC Milan': 'AC米兰', 'AS Roma': '罗马', Roma: '罗马',
  Como: '科莫', Juventus: '尤文图斯', Frosinone: '弗罗西诺内', Bologna: '博洛尼亚', Atalanta: '亚特兰大',
  Napoli: '那不勒斯', Torino: '都灵', Monza: '蒙扎', Cagliari: '卡利亚里', Genoa: '热那亚', Sassuolo: '萨索洛',
  Lecce: '莱切', Fiorentina: '佛罗伦萨', Udinese: '乌迪内斯', Venezia: '威尼斯', Parma: '帕尔马',
  'Bayer Leverkusen': '勒沃库森', 'SC Freiburg': '弗赖堡', Freiburg: '弗赖堡', 'Borussia Dortmund': '多特蒙德',
  'Bayern Munich': '拜仁慕尼黑', 'RB Leipzig': '莱比锡', 'FC Augsburg': '奥格斯堡', Augsburg: '奥格斯堡',
  'SV Elversberg': '埃弗斯贝格', 'Eintracht Frankfurt': '法兰克福', 'TSG Hoffenheim': '霍芬海姆', Hoffenheim: '霍芬海姆',
  'Werder Bremen': '云达不莱梅', 'FC Cologne': '科隆', Mainz: '美因茨', 'Mainz 05': '美因茨', 'VfB Stuttgart': '斯图加特',
  'Hamburg SV': '汉堡', 'SC Paderborn 07': '帕德博恩', 'Schalke 04': '沙尔克04', '1. FC Union Berlin': '柏林联合',
  'Union Berlin': '柏林联合', 'Borussia Mönchengladbach': '门兴', 'Borussia Monchengladbach': '门兴',
  'Hertha Berlin': '柏林赫塔', '1. FC Magdeburg': '马格德堡', 'VfL Wolfsburg': '沃尔夫斯堡', Wolfsburg: '沃尔夫斯堡',
  '1. FC Nürnberg': '纽伦堡', Kaiserslautern: '凯泽斯劳滕', 'VfL Bochum': '波鸿', 'Dynamo Dresden': '德累斯顿迪纳摩',
  '1. FC Heidenheim 1846': '海登海姆', Heidenheim: '海登海姆', 'Hannover 96': '汉诺威96',
  'Arminia Bielefeld': '比勒费尔德', 'St. Pauli': '圣保利', 'SV Darmstadt 98': '达姆施塔特',
  'TSV Eintracht Braunschweig': '不伦瑞克', 'Holstein Kiel': '基尔', 'Energie Cottbus': '科特布斯',
  'VfL Osnabruck': '奥斯纳布吕克', 'SpVgg Greuther Fürth': '菲尔特', 'Karlsruher SC': '卡尔斯鲁厄',
  'Paris Saint-Germain': '巴黎圣日耳曼', 'Paris Saint Germain': '巴黎圣日耳曼', Marseille: '马赛', 'Paris FC': '巴黎FC',
  Lyon: '里昂', 'AS Monaco': '摩纳哥', Monaco: '摩纳哥', 'Stade Rennais': '雷恩', Rennes: '雷恩', Lille: '里尔',
  Lorient: '洛里昂', Brest: '布雷斯特', Lens: '朗斯', Nice: '尼斯', Toulouse: '图卢兹', 'Le Mans': '勒芒',
  Troyes: '特鲁瓦', Strasbourg: '斯特拉斯堡', 'AJ Auxerre': '欧塞尔', Auxerre: '欧塞尔', Angers: '昂热',
  'Le Havre AC': '勒阿弗尔', 'Le Havre': '勒阿弗尔',
  'Saint-Étienne': '圣埃蒂安', 'Saint Etienne': '圣埃蒂安', 'AS Nancy Lorraine': '南锡', 'Stade de Reims': '兰斯',
  Reims: '兰斯', Montpellier: '蒙彼利埃', Dunkerque: '敦刻尔克', Metz: '梅斯', 'Red Star FC 93': '红星',
  'Dijon FCO': '第戎', Pau: '波城', Annecy: '阿讷西', Boulogne: '布洛涅', Nantes: '南特', Guingamp: '甘冈',
  'Rodez Aveyron': '罗德兹', Sochaux: '索肖', 'Stade Laval': '拉瓦勒', 'Clermont Foot': '克莱蒙', Grenoble: '格勒诺布尔',
  'PSV Eindhoven': '埃因霍温', 'Ajax Amsterdam': '阿贾克斯', Ajax: '阿贾克斯', Heerenveen: '海伦芬',
  'FC Twente': '特温特', 'AZ Alkmaar': '阿尔克马尔', 'Feyenoord Rotterdam': '费耶诺德', Feyenoord: '费耶诺德',
  'Fortuna Sittard': '福图纳锡塔德', 'NEC Nijmegen': '奈梅亨', 'FC Groningen': '格罗宁根',
  'Go Ahead Eagles': '前进之鹰', Excelsior: '精英', 'SC Cambuur': '坎布尔', 'FC Utrecht': '乌得勒支',
  'PEC Zwolle': '兹沃勒', 'Sparta Rotterdam': '鹿特丹斯巴达', Telstar: '泰星', 'ADO Den Haag': '海牙', 'Willem II': '威廉二世',
  'FC Porto': '波尔图', Porto: '波尔图', Benfica: '本菲卡', 'Sporting CP': '葡萄牙体育', 'Santa Clara': '圣克拉拉',
  'Gil Vicente': '吉尔维森特', Braga: '布拉加', Arouca: '阿罗卡', 'Académico de Viseu': '维塞乌', Alverca: '阿尔维卡',
  'FC Famalicao': '法马利康', 'C.D. Nacional': '国民队', Moreirense: '莫雷伦斯', 'Vitória de Guimaraes': '吉马良斯',
  Estrela: '埃斯特雷拉', 'Rio Ave': '里奥阿维', 'Casa Pia': '卡萨皮亚', Maritimo: '马里迪莫', Estoril: '埃斯托里尔',
  'Dalian Yingbo': '大连英博', 'Chengdu Rongcheng': '成都蓉城', 'Beijing Guoan': '北京国安',
  'Shandong Taishan': '山东泰山', 'Shanghai Port FC': '上海海港', 'Shanghai Port': '上海海港', 'Yunnan Yukun': '云南玉昆',
  'Shanghai Shenhua FC': '上海申花', 'Shanghai Shenhua': '上海申花', 'Qingdao West Coast': '青岛西海岸',
  'Zhejiang Professional FC': '浙江队', 'Zhejiang Professional': '浙江队', 'Chongqing Tonglianglong': '重庆铜梁龙',
  'Shenzhen Xinpengcheng': '深圳新鹏城', 'Shenzhen Peng City': '深圳新鹏城', 'Tianjin Jinmen Tiger': '天津津门虎',
  'Liaoning Tieren': '辽宁铁人', Henan: '河南队', 'Wuhan Three Towns': '武汉三镇', 'Qingdao Hainiu': '青岛海牛',
  Galatasaray: '加拉塔萨雷', Fenerbahce: '费内巴切', 'Club Brugge': '布鲁日', 'Shakhtar Donetsk': '顿涅茨克矿工',
  'LASK Linz': '林茨', 'Viking FK': '维京', 'Bodo/Glimt': '博德闪耀', 'Slavia Prague': '布拉格斯拉维亚',
  'AEK Athens': 'AEK雅典', 'Sabah FK': '萨巴赫FK', 'Slovan Bratislava': '布拉迪斯拉发'
};

var WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

var state = {
  leagues: [], leagueId: null, season: null, tab: 'standings',
  weekCenter: null, day: null, standingsCache: {}, matchesCache: {}, playerCategory: 'goals', playerCache: {}
};


function $(id) { return document.getElementById(id); }

function el(tag, cls, text) {
  var node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

function PageError(message) { this.message = message; }
PageError.prototype = Object.create(Error.prototype);
