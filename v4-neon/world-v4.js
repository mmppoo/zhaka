/* 《这卡我炸定了》v8.1.0 · 极简高重点 UI × 一秒看懂大白话世界状态机
 * 挂载：window.V4World / globalThis.V4World
 */
(function (host) {
  'use strict';

  const VERSION = '8.1.0';
  const SAVE_KEY = 'zk.v70.p5.save';
  const SAVE_VERSION = 7;

  // #2 连胜奖金池滚雪球倍率（×1.0 → ×1.5 → ×2.2 → ×3.2）
  const POT_MULTIPLIERS = [1.0, 1.5, 2.2, 3.2];
  const MAX_RELIC_SLOTS = 5;
  const HAND_SIZE = 5;
  const HAND_LIMIT = 6;
  const MAX_PLAY_CARDS = 5;
  const BASE_DISCARDS = 3;
  const MIN_DECK_SIZE = 8;
  const STARTER_BASE_CARDS = ['b01_sparrow', 'b02_turtle', 'b03_frog', 'b04_bear', 'b05_fox', 'b06_hawk'];

  const DEFAULT_BOND_LEVELS = {
    beast: 1,
    sanguo: 1,
    chuhan: 1,
    junhun: 1,
    role: 1,
    shenming: 1
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /* ==================== 独立高清单图立绘路径辅助（r0 ~ r9） ==================== */
  function getRivalPortrait(idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0) return 'assets/rivals/r0.webp';
    const safe = Math.max(0, Math.min(9, Math.floor(n)));
    return `assets/rivals/r${safe}.webp`;
  }

  /* ==================== P5 战后评级体系 & 生涯纪录配置 ==================== */
  const GRADE_ORDER = ['B', 'A', 'S', 'S+'];
  const BATTLE_GRADES = {
    'S+': { id: 'S+', rank: 4, label: '神之一手', sub: '一掌清场 · 满堂喝彩', color: '#ffd43b', accent: '#e60012' },
    'S':  { id: 'S',  rank: 3, label: '干脆利落', sub: '势如破竹 · 轻松拿下', color: '#ff5533', accent: '#e60012' },
    'A':  { id: 'A',  rank: 2, label: '漂亮过关', sub: '掀翻全场 · 街坊叫好', color: '#3ce8d5', accent: '#12151c' },
    'B':  { id: 'B',  rank: 1, label: '稳稳拿下', sub: '稳扎稳打 · 赢下此局', color: '#cfd6e2', accent: '#232834' }
  };

  const RECORD_LABELS = {
    bestShotDmg:    { key: 'bestShotDmg',    label: '最高一拍伤害', unit: '' },
    bestSingleFlip: { key: 'bestSingleFlip', label: '单拍最多连掀', unit: '张' },
    bestStreak:     { key: 'bestStreak',     label: '最高连胜纪录', unit: '连' },
    totalSPlus:     { key: 'totalSPlus',     label: 'S+ 最高评级',  unit: '次' }
  };

  const STYLE_META = {
    cup:     { id: 'cup',     name: '拍风', short: '', unlockText: '瞄准卡翘起的边拍风掀翻' },
    slice:   { id: 'slice',   name: '切膜', short: '', unlockText: '贴地铲起吸紧桌面的亮膜卡' },
    knuckle: { id: 'knuckle', name: '撬厚', short: '', unlockText: '单点重砸撬起厚硬卡' },
    throw:   { id: 'throw',   name: '飞卡', short: '', unlockText: '甩卡留在场上连环撞击' }
  };

  /* ==================== 契约兜底：五大阵营、四大职业、6本兵书、12件宝物与6种贴纸 ==================== */
  const FALLBACK_FACTIONS = {
    beast:    { id: 'beast',    name: '猛兽阵营', short: '猛兽', color: '#7EEADA', perk: '凑齐2~5张猛兽卡，增加起手战力与倍数' },
    sanguo:   { id: 'sanguo',   name: '三国阵营', short: '三国', color: '#FF4D3A', perk: '拍风范围变大，更容易连带掀翻旁边的卡' },
    chuhan:   { id: 'chuhan',   name: '楚汉阵营', short: '楚汉', color: '#B87CFF', perk: '穿透冲劲更猛，3张以上每掀1张回复气势' },
    junhun:   { id: 'junhun',   name: '名将阵营', short: '名将', color: '#FFB830', perk: '专克厚硬卡，重撞能震松周围一圈卡角' },
    shenming: { id: 'shenming', name: '华夏神明', short: '神明', color: '#FFD43B', isWildFaction: true, perk: '百搭凑满任意华夏阵营，对手贴地吸力大减' }
  };

  const FALLBACK_ROLES = {
    vanguard:   { id: 'vanguard',   name: '猛将', short: '猛', color: '#FF6B4A', desc: '重撞破厚卡' },
    strategist: { id: 'strategist', name: '军师', short: '谋', color: '#3CE8D5', desc: '借风控全场' },
    raider:     { id: 'raider',     name: '奇兵', short: '奇', color: '#B87CFF', desc: '快攻回气势' },
    treasure:   { id: 'treasure',   name: '宝物', short: '宝', color: '#FFD43B', desc: '百搭凑阵营人数' }
  };

  const FALLBACK_SCROLLS = [
    { id: 'sc_beast',   name: '《猛兽兵书》', price: 6,  unlockAct: 1, targetKey: 'beast',      targetLabel: '猛兽阵营',       addChips: 35,  addMult: 1.5, color: '#7EEADA', desc: '猛兽阵营永久升 1 级（+35战力 · +1.5倍）' },
    { id: 'sc_sanguo',  name: '《三国兵书》', price: 12, unlockAct: 1, targetKey: 'sanguo',     targetLabel: '三国阵营',       addChips: 65,  addMult: 2.8, color: '#FF4D3A', desc: '三国阵营永久升 1 级（+65战力 · +2.8倍）' },
    { id: 'sc_chuhan',  name: '《楚汉兵书》', price: 12, unlockAct: 1, targetKey: 'chuhan',     targetLabel: '楚汉阵营',       addChips: 65,  addMult: 2.8, color: '#B87CFF', desc: '楚汉阵营永久升 1 级（+65战力 · +2.8倍）' },
    { id: 'sc_junhun',  name: '《名将兵书》', price: 12, unlockAct: 1, targetKey: 'junhun',     targetLabel: '名将阵营',       addChips: 65,  addMult: 2.8, color: '#FFB830', desc: '名将阵营永久升 1 级（+65战力 · +2.8倍）' },
    { id: 'sc_role',    name: '《百战兵书》', price: 15, unlockAct: 1, targetKey: 'role',       targetLabel: '猛将/军师/奇兵', addChips: 50,  addMult: 2.2, color: '#3CE8D5', desc: '职业配合永久升 1 级（+50战力 · +2.2倍）' },
    { id: 'sc_destiny', name: '《封神天书》', price: 30, unlockAct: 3, targetKey: 'all_huaxia', targetLabel: '全华夏阵营',     addChips: 100, addMult: 4.0, color: '#FFD43B', desc: '所有华夏阵营永久升 1 级（+100战力 · +4.0倍）' }
  ];

  const FALLBACK_RELICS = [
    { id: 'j01_taoyuan',  name: '桃园结义杯', short: '桃园杯', rarity: '普通', price: 8,  unlockAct: 1, kind: 'add',   faction: 'sanguo',   color: '#FF4D3A', tag: '+加倍数', desc: '每上 1 张三国卡 +3.5倍（满3张再+70战力）' },
    { id: 'j02_pojun',    name: '破釜沉舟鼎', short: '破釜鼎', rarity: '普通', price: 8,  unlockAct: 1, kind: 'add',   faction: 'chuhan',   color: '#B87CFF', tag: '+加倍数', desc: '每上 1 张楚汉卡 +3.5倍（每打1拍再+2倍）' },
    { id: 'j03_hubao',    name: '猛将虎符',   short: '虎符',   rarity: '普通', price: 10, unlockAct: 1, kind: 'add',   faction: 'junhun',   role: 'vanguard', color: '#FFB830', tag: '+加倍数', desc: '每上 1 张名将或猛将卡 +35战力 +2.5倍' },
    { id: 'j04_jinnang',  name: '诸葛锦囊',   short: '锦囊',   rarity: '普通', price: 10, unlockAct: 1, kind: 'add',   role: 'strategist',  color: '#3CE8D5', tag: '+加倍数', desc: '每上 1 张军师卡，暴击区变宽且 +4.5倍' },
    { id: 'j05_langqi',   name: '急行军旗',   short: '军旗',   rarity: '精良', price: 15, unlockAct: 1, kind: 'add',   role: 'raider',      color: '#78F5A3', tag: '+加倍数', desc: '每上 1 张奇兵卡，掀卡回气且 +4.0倍' },
    { id: 'j06_abacus',   name: '老算盘',     short: '老算盘', rarity: '精良', price: 18, unlockAct: 2, kind: 'add',                        color: '#FFD43B', tag: '+加倍数', desc: '连胜奖金池每有 5毛 就加 +2.5倍' },
    { id: 'j07_beads',    name: '铁算珠',     short: '铁算珠', rarity: '稀有', price: 22, unlockAct: 2, kind: 'add',                        color: '#FFB830', tag: '+加倍数', desc: '每满 120 战力自动多加 +3.0倍' },
    { id: 'j08_dongfeng', name: '赤壁东风令', short: '东风令', rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'sanguo',   color: '#FF4D3A', tag: '×总伤翻倍', desc: '上2张三国总伤×1.95（满3张掀卡×2.65）' },
    { id: 'j09_beishui',  name: '韩信帅印',   short: '帅印',   rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'chuhan',   color: '#B87CFF', tag: '×总伤翻倍', desc: '上2张楚汉总伤×1.95（剩≤2拍飙到×2.75）' },
    { id: 'j10_jingu',    name: '破阵战鼓',   short: '战鼓',   rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'junhun',   role: 'vanguard', color: '#FFB830', tag: '×总伤翻倍', desc: '上2张名将或3张猛将，总伤×2.25' },
    { id: 'j11_yuxi',     name: '传国玉玺',   short: '玉玺',   rarity: '珍品', price: 35, unlockAct: 3, kind: 'xmult', artSrc: 'assets/relic-yuxi.webp', color: '#FFD43B', tag: '×总伤翻倍', desc: '阵营等级越高翻倍越猛（最高总伤×3.0）' },
    { id: 'j12_jiuzhou',  name: '九州神鼎',   short: '九州鼎', rarity: '珍品', price: 40, unlockAct: 3, kind: 'xmult',                      color: '#FFD43B', tag: '×总伤翻倍', desc: '每局多 +1 次换牌；激活阵营时总伤害 ×2.50' }
  ];

  const LEGACY_RELIC_ALIAS = {
    j01_marble: 'j01_taoyuan',
    j02_fan: 'j04_jinnang',
    j03_flint: 'j03_hubao',
    j04_kettle: 'j02_pojun',
    j05_windmill: 'j05_langqi',
    j08_chalk: 'j08_dongfeng',
    j09_magnet: 'j09_beishui',
    j10_cracker: 'j10_jingu',
    j11_bracer: 'j11_yuxi',
    j12_stopwatch: 'j12_jiuzhou'
  };

  const FALLBACK_MODS = [
    { id: 'swallow_fold',  name: '折燕尾角',   short: '燕尾', price: 4, school: 'wind', color: '#3CE8D5', desc: '更容易拍风掀翻，+12战力 +1倍' },
    { id: 'kerosene_coat', name: '刷火油膜',   short: '火油', price: 5, school: 'fire', color: '#FF5533', desc: '落掌引爆火苗连炸，+12战力 +1倍' },
    { id: 'copper_wire',   name: '绕细铜丝',   short: '铜丝', price: 5, school: 'volt', color: '#B87CFF', desc: '碰水洼全桌放电震卡，+15战力 +1倍' },
    { id: 'iron_plate',    name: '背贴铁片',   short: '铁片', price: 6, school: 'iron', color: '#FFB830', desc: '卡变沉好撬厚卡，+15战力 +1倍' },
    { id: 'talc_powder',   name: '抹滑石粉',   short: '滑粉', price: 5, school: 'wind', color: '#84F5BE', desc: '滑得飞快，撞井盖边每次 +25战力' },
    { id: 'gold_medal',    name: '贴金奖章',   short: '奖章', price: 8, school: 'iron', color: '#FFD43B', desc: '暴击或清场时总伤×1.3，多拿3毛钱' }
  ];

  const FALLBACK_PACKS = [
    {
      id: 'pack1_coop',
      name: '新手合买包',
      sub: '5张卡',
      count: 5,
      price: 0,
      priceText: '合买',
      unlockAct: 1,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-basic.webp',
      fixedCards: ['b01_sparrow', 'b02_turtle', 'b03_frog', 'b04_bear', 'h13_zhuge'],
      desc: '和发小阿满凑钱合买的第 1 包卡（5张卡）'
    },
    {
      id: 'pack2_yard',
      name: '小区珍藏包',
      sub: '1元5毛 · 必出2张古人名将',
      count: 3,
      price: 15,
      priceText: '1元5毛',
      unlockAct: 1,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-basic.webp',
      fixedCards: ['h14_guanyu', 'h27_zhaoyun', 'b05_fox'],
      desc: '1元5毛 · 必出2张古人名将，轻松凑齐同阵营队伍！'
    },
    {
      id: 'pack3_street',
      name: '老街铁盒包',
      sub: '3元 · 必出吕布/韩信级猛将',
      count: 3,
      price: 30,
      priceText: '3元',
      unlockAct: 2,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-foil.webp',
      fixedCards: ['h18_lvbu', 'h16_hanxin', 'b08_ape'],
      desc: '3元 · 必出吕布/韩信级顶级猛将！'
    },
    {
      id: 'pack4_curio',
      name: '少年宫宝物盒',
      sub: '馆主赠礼 · 必出赤兔马/芭蕉扇等宝物',
      count: 3,
      price: 0,
      priceText: '馆主赠礼',
      unlockAct: 2,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-foil.webp',
      fixedCards: ['h19_chitu', 'h20_bajiao', 'h17_xiangyu'],
      desc: '馆主赠礼 · 必出赤兔马/芭蕉扇等百搭宝物卡！'
    },
    {
      id: 'pack5_prov',
      name: '省赛大师包',
      sub: '6元 · 补齐主力名将与宝物',
      count: 3,
      price: 60,
      priceText: '6元',
      unlockAct: 3,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-mecha.webp',
      fixedCards: ['h21_fenghuo', 'h22_bagua', 'b12_goldlion'],
      desc: '6元 · 补齐主力名将与强力宝物卡！'
    },
    {
      id: 'pack6_destiny',
      name: '大夏国运神盒',
      sub: '国运决战开启 · 藏着4位华夏真神！',
      count: 4,
      price: 0,
      priceText: '决战开启',
      unlockAct: 4,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v6-destiny.webp',
      fixedCards: ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'],
      desc: '国运决战开启 · 藏着孙悟空、哪吒、杨戬、刑天 4 位华夏真神！'
    }
  ];

  function normalizeList(raw, fallback) {
    if (!raw) return fallback;
    if (Array.isArray(raw) && raw.length) return raw;
    if (typeof raw === 'object') {
      const arr = Object.entries(raw)
        .map(([k, v]) => (v && typeof v === 'object' ? { id: v.id || k, ...v } : null))
        .filter(Boolean);
      if (arr.length) return arr;
    }
    return fallback;
  }

  function getFactionMeta(factionId) {
    const map = (host.V4Cards && host.V4Cards.FACTIONS) || FALLBACK_FACTIONS;
    return map[factionId] || FALLBACK_FACTIONS[factionId] || { id: 'none', name: '无流派散卡', short: '散', color: '#8C92A4' };
  }

  function getRoleMeta(roleId) {
    const map = (host.V4Cards && host.V4Cards.ROLES) || FALLBACK_ROLES;
    return map[roleId] || FALLBACK_ROLES[roleId] || { id: 'none', name: '散修', short: '散', color: '#A9A6B2' };
  }

  function getScrollList() {
    const raw = normalizeList(host.V4Cards && host.V4Cards.SCROLLS, FALLBACK_SCROLLS);
    return raw.map((s) => {
      const fb = FALLBACK_SCROLLS.find((x) => x.id === s.id);
      return fb ? { ...fb, ...s } : s;
    });
  }

  function getScrollById(id) {
    if (!id) return null;
    const direct = host.V4Cards?.SCROLL_MAP?.[id];
    const fb = FALLBACK_SCROLLS.find((x) => x.id === id);
    if (direct) return fb ? { ...fb, ...direct } : direct;
    return getScrollList().find((s) => s.id === id) || fb || null;
  }

  function getRelicList() {
    const raw = normalizeList(host.V4Cards && host.V4Cards.RELICS, FALLBACK_RELICS);
    return raw.map((r) => {
      const fb = FALLBACK_RELICS.find((x) => x.id === r.id);
      return fb ? { ...fb, ...r } : r;
    });
  }

  function getModList() {
    const raw = normalizeList(host.V4Cards && host.V4Cards.MODS, FALLBACK_MODS);
    return raw.map((m) => {
      const fb = FALLBACK_MODS.find((x) => x.id === m.id);
      return fb ? { ...fb, ...m } : m;
    });
  }

  function getPackList() {
    const raw = normalizeList(host.V4Packs && host.V4Packs.PACK_TYPES, FALLBACK_PACKS);
    if (!raw.some((p) => p.id === 'pack2_yard')) return FALLBACK_PACKS;
    return raw.map((p) => {
      const fb = FALLBACK_PACKS.find((x) => x.id === p.id);
      return fb ? { ...fb, ...p } : p;
    });
  }

  function getRelicById(id) {
    if (!id) return null;
    const mappedId = LEGACY_RELIC_ALIAS[id] || id;
    const direct = host.V4Cards?.RELIC_MAP?.[id] || host.V4Cards?.RELIC_MAP?.[mappedId];
    const fb = FALLBACK_RELICS.find((r) => r.id === mappedId || r.id === id);
    if (direct) return fb ? { ...fb, ...direct } : direct;
    return getRelicList().find((r) => r.id === id || r.id === mappedId) || fb || null;
  }

  function getModById(id) {
    if (!id) return null;
    return getModList().find((m) => m.id === id) || FALLBACK_MODS.find((m) => m.id === id) || null;
  }

  function getPackById(id) {
    if (!id) return null;
    return getPackList().find((p) => p.id === id) || FALLBACK_PACKS.find((p) => p.id === id) || null;
  }

  function safeCardId(preferredId, fallbackId = 'b01_sparrow') {
    const map = host.V4Cards && host.V4Cards.CARD_MAP;
    if (!map) return preferredId;
    if (map[preferredId]) return map[preferredId].id || preferredId;
    if (map[fallbackId]) return map[fallbackId].id || fallbackId;
    return host.V4Cards.CARDS?.[0]?.id || preferredId;
  }

  /* ==================== 四幕世界地图四级真实放大视野 ==================== */
  const ACTS = {
    1: {
      id: 1,
      key: 'act1',
      name: '梧桐老小区',
      scaleLabel: '200m 视野',
      sub: '第一幕 · 小卖部 → 旧井盖 → 篮球场',
      zoom: 1.76,
      focusX: 0.52,
      focusY: 0.81,
      ambience: '放学夕阳洒满红砖老小区，没人认得出你手里那张坐木车的村夫是谁。'
    },
    2: {
      id: 2,
      key: 'act2',
      name: '青藤老街区',
      scaleLabel: '2km 视野',
      sub: '第二幕 · 实验小学 → 文具街 → 少年宫',
      zoom: 1.32,
      focusX: 0.53,
      focusY: 0.56,
      ambience: '整条青藤老街都在疯传：老小区杀出了个拿古人废卡赢遍全场的少年！'
    },
    3: {
      id: 3,
      key: 'act3',
      name: '江城省赛馆',
      scaleLabel: '30km 视野',
      sub: '第三幕 · 跨江大桥 → 富少卡盟 → 万人体育馆',
      zoom: 1.16,
      focusX: 0.54,
      focusY: 0.30,
      ambience: '跨过江城大桥，你认出的华夏千古名将即将横扫全省大赛！'
    },
    4: {
      id: 4,
      key: 'act4',
      name: '国运决战擂',
      scaleLabel: '全球直播',
      sub: '第四幕 · 6,200万全球直播 · 国运封神战',
      zoom: 1.0,
      focusX: 0.50,
      focusY: 0.46,
      ambience: '全球 6,200 万观众屏息观看，唤醒华夏真神镇住全场！'
    }
  };

  /* ==================== 7 阶大白话头衔 ==================== */
  const REPUTATION_RANKS = [
    { level: 0, min: 0,   title: '拍卡新手', badge: '刚来老院', crowdMin: 5,        crowdLabel: '5人围观',       desc: '刚穿越过来三天，全小区只有你认得那张《坐木车的村夫》画的是诸葛亮。' },
    { level: 1, min: 18,  title: '井盖赢家', badge: '初露锋芒', crowdMin: 18,       crowdLabel: '三号楼围满',    desc: '旧井盖上一声诸葛亮震懵阿满，三号楼的石头正抱着厚字典堵在路口要挑战你！' },
    { level: 2, min: 45,  title: '小区卡王', badge: '称霸小区', crowdMin: 120,      crowdLabel: '百人球场',      desc: '傍晚篮球场赢下大姐头夏燃，揣着她送的磁石扳手，走出老小区北门！' },
    { level: 3, min: 110, title: '老街霸主', badge: '横扫老街', crowdMin: 450,      crowdLabel: '少年宫450人',   desc: '文具街白砚老先生服气、少年宫陆馆主送上宝物盒，整条老街都在传你的名将卡！' },
    { level: 4, min: 220, title: '省赛黑马', badge: '一战成名', crowdMin: 8500,     crowdLabel: '全城8500人',    desc: '一掌掀翻富少周煌的四头金狮，一路杀进万人体育馆省赛总决赛！' },
    { level: 5, min: 360, title: '全省冠军', badge: '大夏主将', crowdMin: 28000,    crowdLabel: '省馆2.8万人',   desc: '靠华夏名将拿下全省总冠军，从总队长秦岳手里接过大夏出征战旗！' },
    { level: 6, min: 520, title: '大夏卡神', badge: '护国封神', crowdMin: 62000000, crowdLabel: '6200万直播',    desc: '国运擂台唤醒孙悟空与哪吒赢下终局决战，傍晚背着书包回老小区喝冰汽水！' }
  ];

  function getReputationInfo(rep = 0) {
    const val = Math.max(0, Number(rep) || 0);
    let cur = REPUTATION_RANKS[0];
    let next = null;
    for (let i = 0; i < REPUTATION_RANKS.length; i++) {
      if (val >= REPUTATION_RANKS[i].min) {
        cur = REPUTATION_RANKS[i];
        next = REPUTATION_RANKS[i + 1] || null;
      }
    }
    const progressPct = next
      ? clamp(Math.round(((val - cur.min) / Math.max(1, next.min - cur.min)) * 100), 0, 100)
      : 100;
    return { ...cur, rep: val, next, progressPct };
  }

  /* ==================== 四幕 12 战 + 小卖部 节点配置 ==================== */
  const NODES = [
    // ---------- Act 1 · 梧桐老小区 ----------
    {
      id: 'n1_aman',
      act: 1,
      orderIdx: 1,
      code: '1-1',
      type: 'battle',
      triggerTag: '首拍!',
      name: '旧井盖',
      shortName: '1-1 阿满',
      place: '梧桐老小区 · 旧井盖',
      stageName: '旧井盖首战',
      kid: '阿满',
      kidTitle: '隔壁发小',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      bossMaxHp: 1200,
      shots: 5,
      rewardMao: 8,
      rewardRep: 20,
      crowdTarget: 5,
      signatureCardId: 'b04_bear',
      x: 0.30,
      y: 0.83,
      defaultStyle: 'cup',
      requiresNodes: [],
      unlockRewardText: '赢下首局零钱 · 认出诸葛亮真名',
      intro: '阿满晃着《重甲铁熊》直乐：「拿张坐木车的村夫废卡也敢上？来井盖拍一局！」',
      clearedLine: '阿满服了：「卧槽！三号楼的石头听说你开出张神卡，正堵在路口想赢走你的卡呢！」',
      shortcutHint: '选多张同阵营卡一起拍，点废卡认出诸葛亮真名！'
    },
    {
      id: 'kiosk',
      act: 1,
      orderIdx: 0,
      code: 'SHOP',
      type: 'shop',
      canShop: true,
      name: '沈婆婆小卖部',
      shortName: '小卖部',
      place: '梧桐老小区 · 小卖部',
      stageName: '限量卡包 · 兵书宝物',
      kid: '沈婆婆',
      kidTitle: '小卖部店主',
      avatarIdx: -1,
      portrait: 'assets/aunt-shen.webp',
      bossMaxHp: 0,
      shots: 0,
      rewardMao: 0,
      rewardRep: 0,
      crowdTarget: 8,
      x: 0.52,
      y: 0.80,
      requiresNodes: [],
      unlockRewardText: '限量卡包 · 升级兵书 · 强力宝物',
      intro: '沈婆婆擦着玻璃柜台：「卡包每袋只卖一次，买本兵书当场就能给阵营升级！」',
      clearedLine: '沈婆婆笑眯眯：「带在身上的宝物讲顺序，加倍数的放左边，总伤翻倍的放右边！」',
      shortcutHint: '每袋限量卡包限买 1 次，优先开出同阵营名将！'
    },
    {
      id: 'n1_shitou',
      act: 1,
      orderIdx: 2,
      code: '1-2',
      type: 'battle',
      triggerTag: '堵门!',
      name: '三号楼树荫',
      shortName: '1-2 石头',
      place: '梧桐老小区 · 三号楼树荫',
      stageName: '厚卡硬壳战',
      kid: '石头',
      kidTitle: '三号楼小霸王',
      avatarIdx: 1,
      portrait: getRivalPortrait(1),
      bossMaxHp: 2200,
      shots: 5,
      rewardMao: 10,
      rewardRep: 24,
      crowdTarget: 18,
      signatureCardId: 'b02_turtle',
      x: 0.27,
      y: 0.74,
      defaultStyle: 'knuckle',
      requiresNodes: ['n1_aman'],
      lockHint: '先在 1-1 旧井盖赢下阿满',
      unlockRewardText: '攒够 1元5毛 可去小卖部买【小区珍藏包】！',
      intro: '石头堵在路口：「我拿新华字典压了一宿的厚卡，连条缝都没有！赢不了就把你的神卡留下！」',
      clearedLine: '石头挠头让开路：「服了服了！篮球场的夏燃姐听说你很猛，点名要跟你拍一局！」',
      shortcutHint: '换掉杂牌凑齐同阵营一块儿出拍，伤害直接翻番！'
    },
    {
      id: 'n1_xiaran',
      act: 1,
      orderIdx: 3,
      code: '1-3',
      type: 'boss',
      isBoss: true,
      triggerTag: '院王战!',
      name: '傍晚篮球场',
      shortName: '1-3 夏燃',
      place: '梧桐老小区 · 傍晚篮球场',
      stageName: '小区卡王决战',
      kid: '夏燃',
      kidTitle: '小区大姐头',
      avatarIdx: 2,
      portrait: getRivalPortrait(2),
      bossMaxHp: 3600,
      shots: 5,
      rewardMao: 18,
      rewardRep: 42,
      crowdTarget: 120,
      signatureCardId: 'b07_wolf',
      x: 0.77,
      y: 0.78,
      defaultStyle: 'cup',
      requiresNodes: ['n1_shitou'],
      lockHint: '先赢下 1-2 三号楼的石头',
      unlocksAct: 2,
      dropsTool: 'magnetWrench',
      interludeId: 'interlude_act1_soda',
      unlockRewardText: '获【磁石扳手】(撬厚卡更猛 & 可去小卖部撬老铁井盖) · 解锁老街区！',
      intro: '夏燃踩着球场中圈：「全小区小孩都看着呢！赢了我，小区卡王的位置归你！」',
      clearedLine: '夏燃痛快丢来磁石扳手：「小区大门替你推开啦！顺便去小卖部撬开那口旧铁井盖，底下有好东西！」',
      shortcutHint: '善用底部【换牌】凑出最多同阵营卡，一拍打出高倍数！'
    },

    // ---------- 第二幕 · 青藤老街区 ----------
    {
      id: 'n2_feizai',
      act: 2,
      orderIdx: 4,
      code: '2-1',
      type: 'battle',
      triggerTag: '护短!',
      name: '实验小学后巷',
      shortName: '2-1 飞仔',
      place: '青藤老街区 · 实验小学后巷',
      stageName: '后巷夺卡战',
      kid: '飞仔',
      kidTitle: '后巷混混',
      avatarIdx: 4,
      portrait: getRivalPortrait(4),
      bossMaxHp: 5600,
      shots: 5,
      rewardMao: 22,
      rewardRep: 38,
      crowdTarget: 210,
      signatureCardId: 'b05_fox',
      x: 0.27,
      y: 0.53,
      defaultStyle: 'cup',
      requiresNodes: ['n1_xiaran'],
      lockHint: '先在 1-3 篮球场赢下夏燃走出老小区',
      unlockRewardText: '夺回小孩被抢的卡 · 小卖部上架【老街铁盒包(3元)】',
      intro: '飞仔晃着抢来的卡袋坏笑：「老小区来的也敢管闲事？我把卡摆在四个角，看你怎么一拍打两张！」',
      clearedLine: '飞仔乖乖把卡还回来：「大哥手劲太猛了！文具街的白砚老爷子刚托人请您过去鉴卡！」',
      shortcutHint: '买完【小区珍藏包】凑齐 3 张同阵营名将，一拍就能清场！'
    },
    {
      id: 'n2_baiyan',
      act: 2,
      orderIdx: 5,
      code: '2-2',
      type: 'battle',
      triggerTag: '鉴卡!',
      name: '文具街鉴卡铺',
      shortName: '2-2 白砚',
      place: '青藤老街区 · 文具街鉴卡铺',
      stageName: '双水洼亮膜战',
      kid: '白砚',
      kidTitle: '老街鉴卡师',
      avatarIdx: 5,
      portrait: getRivalPortrait(5),
      bossMaxHp: 11000,
      shots: 6,
      rewardMao: 28,
      rewardRep: 48,
      crowdTarget: 320,
      signatureCardId: 'b09_wyvern',
      x: 0.63,
      y: 0.56,
      defaultStyle: 'slice',
      requiresNodes: ['n2_feizai'],
      lockHint: '先在 2-1 后巷赢下飞仔',
      unlockRewardText: '折服老街鉴卡师 · 拿到少年宫馆主挑战资格',
      intro: '白砚推了推放大镜：「几张没人要的古人旧卡也敢上桌？我这两滩水吸死亮膜卡，看你怎么掀！」',
      clearedLine: '白砚手直抖：「原来这些没人认识的废卡，全是一脉相承的千古名将啊！」',
      shortcutHint: '去小卖部买兵书升级主力阵营，战力和倍数永久暴涨！'
    },
    {
      id: 'n2_luzheng',
      act: 2,
      orderIdx: 6,
      code: '2-3',
      type: 'boss',
      isBoss: true,
      triggerTag: '馆主战!',
      name: '少年宫圆顶擂',
      shortName: '2-3 陆峥',
      place: '青藤老街区 · 少年宫圆顶擂',
      stageName: '老街霸主决战',
      kid: '陆峥',
      kidTitle: '少年宫馆主',
      avatarIdx: 8,
      portrait: getRivalPortrait(8),
      bossMaxHp: 26000,
      shots: 6,
      rewardMao: 40,
      rewardRep: 75,
      crowdTarget: 450,
      signatureCardId: 'b10_rhino',
      x: 0.73,
      y: 0.46,
      defaultStyle: 'cup',
      requiresNodes: ['n2_baiyan'],
      lockHint: '先在 2-2 鉴卡铺赢下白砚',
      unlocksAct: 3,
      dropsTool: 'voltCutter',
      giftsPack: 'pack4_curio',
      interludeId: 'interlude_act2_bbq',
      unlockRewardText: '获赠【少年宫宝物盒】+【紫电裁卡刀】· 进军江城省赛馆！',
      intro: '陆峥站在擂台中央：「赢下我这局巨犀重阵，老街代表名额和馆藏宝物盒全归你！」',
      clearedLine: '陆峥双手递上宝物盒：「好本事！跨过江城大桥，替咱们老街去省赛杀杀那些富少的威风！」',
      shortcutHint: '宝物栏左边放【+加倍数】，右边放【×总伤翻倍】，伤害翻几番！'
    },

    // ---------- 第三幕 · 江城省赛馆 ----------
    {
      id: 'n3_zhouhuang',
      act: 3,
      orderIdx: 7,
      code: '3-1',
      type: 'battle',
      triggerTag: '打脸!',
      name: '富少卡盟',
      shortName: '3-1 周煌',
      place: '江城省赛馆 · 富少卡盟',
      stageName: '四金狮土豪战',
      kid: '周煌',
      kidTitle: '富家少爷',
      avatarIdx: 6,
      portrait: getRivalPortrait(6),
      bossMaxHp: 75000,
      shots: 6,
      rewardMao: 55,
      rewardRep: 65,
      crowdTarget: 3200,
      signatureCardId: 'b12_goldlion',
      x: 0.31,
      y: 0.36,
      defaultStyle: 'knuckle',
      requiresNodes: ['n2_luzheng'],
      lockHint: '先在 2-3 少年宫赢下馆主陆峥',
      unlockRewardText: '打脸富少 · 小卖部上架【省赛大师包(6元)】',
      intro: '周煌冷笑：「穷鬼，五百块把你那几张破古人卡卖我垫桌脚！不卖就拿四头金狮拍烂你！」',
      clearedLine: '周煌捂着裂开的金丝眼镜：「不可能……几十万买的四头金狮，竟接不住你几张古人卡一掌？！」',
      shortcutHint: '赤兔马、芭蕉扇等宝物卡能百搭凑满阵营人数，记得选上一起拍！'
    },
    {
      id: 'n3_yexiao',
      act: 3,
      orderIdx: 8,
      code: '3-2',
      type: 'battle',
      triggerTag: '高倍擂!',
      name: '地下高倍擂',
      shortName: '3-2 夜枭',
      place: '江城省赛馆 · 地下高倍擂',
      stageName: '省决赛前夜赌局',
      kid: '夜枭',
      kidTitle: '地下擂主',
      avatarIdx: 3,
      portrait: getRivalPortrait(3),
      bossMaxHp: 180000,
      shots: 6,
      rewardMao: 75,
      rewardRep: 80,
      crowdTarget: 8500,
      signatureCardId: 'b11_falcon',
      x: 0.57,
      y: 0.33,
      defaultStyle: 'slice',
      requiresNodes: ['n3_zhouhuang'],
      lockHint: '先在 3-1 赢下富少周煌',
      unlockRewardText: '赢下巨额奖金 · 买齐【省赛大师包】与翻倍宝物！',
      intro: '夜枭推上筹码：「省决赛前夜敢闯我的高倍擂？水火双池，输了你的连胜奖金全归我！」',
      clearedLine: '夜枭摘帽服气：「名将齐聚、宝物翻倍……明天的全省总冠军，我押你赢！」',
      shortcutHint: '在卡册里把低战力杂兽卡移出牌库，更容易一把抽出 4~5 张主力同阵营！'
    },
    {
      id: 'n3_qinyue',
      act: 3,
      orderIdx: 9,
      code: '3-3',
      type: 'boss',
      isBoss: true,
      triggerTag: '省总决!',
      name: '万人省体总擂',
      shortName: '3-3 秦岳',
      place: '江城省赛馆 · 万人省体总擂',
      stageName: '全省总冠军决战',
      kid: '秦岳',
      kidTitle: '省队总队长',
      avatarIdx: 7,
      portrait: getRivalPortrait(7),
      bossMaxHp: 380000,
      shots: 6,
      rewardMao: 110,
      rewardRep: 120,
      crowdTarget: 28000,
      signatureCardId: 'b12_goldlion',
      x: 0.82,
      y: 0.29,
      defaultStyle: 'cup',
      requiresNodes: ['n3_yexiao'],
      lockHint: '先赢下 3-2 地下擂主夜枭',
      unlocksAct: 4,
      interludeId: 'interlude_act3_tangyuan',
      unlockRewardText: '拿下全省总冠军 · 接过大夏战旗 · 踏上【国运决战擂】！',
      intro: '秦岳手举大夏战旗：「两万八千人看着！用你的华夏名将堂堂正正赢下我，接过这面国运战旗！」',
      clearedLine: '秦岳双手把战旗交给你：「省赛你已无敌——去国运擂台，让全世界听听华夏神明的名字！」',
      shortcutHint: '买兵书升满主力阵营，凑齐 4~5 张同阵营配翻倍宝物一拍轰穿！'
    },

    // ---------- 第四幕 · 国运决战擂 ----------
    {
      id: 'n4_yamata',
      act: 4,
      orderIdx: 10,
      code: '4-1',
      type: 'battle',
      triggerTag: '国运盒!',
      name: '东瀛黑潮擂',
      shortName: '4-1 八岐使',
      place: '国运决战擂 · 东瀛黑潮擂',
      stageName: '国运神盒开启战',
      kid: '八岐神使',
      kidTitle: '东瀛神使',
      avatarIdx: 9,
      portrait: getRivalPortrait(9),
      bossMaxHp: 850000,
      shots: 6,
      rewardMao: 150,
      rewardRep: 140,
      crowdTarget: 62000000,
      signatureCardId: 'b09_wyvern',
      x: 0.24,
      y: 0.22,
      defaultStyle: 'cup',
      requiresNodes: ['n3_qinyue'],
      lockHint: '先在 3-3 拿下全省总冠军',
      triggersDestinyBox: true,
      unlockRewardText: '当场开启【大夏国运神盒】· 孙悟空、哪吒、杨戬、刑天 4 位真神入队！',
      intro: '八岐神使狂笑：「大夏只有凡人古将，哪来真神？在八岐黑潮里认输吧！」',
      clearedLine: '八岐神使瘫在擂台边：「齐天大圣……哪吒……大夏真神竟全藏在那些没人认识的旧卡里？！」',
      shortcutHint: '华夏真神卡能百搭凑满任意华夏阵营，和名将一起勾选打出毁天灭地！'
    },
    {
      id: 'n4_anubis',
      act: 4,
      orderIdx: 11,
      code: '4-2',
      type: 'battle',
      triggerTag: '神域战!',
      name: '沙漠金塔擂',
      shortName: '4-2 冥神使',
      place: '国运决战擂 · 沙漠金塔擂',
      stageName: '三层金塔重阵',
      kid: '冥神祭司',
      kidTitle: '沙漠神官',
      avatarIdx: 9,
      portrait: getRivalPortrait(9),
      bossMaxHp: 2100000,
      shots: 6,
      rewardMao: 200,
      rewardRep: 160,
      crowdTarget: 62000000,
      signatureCardId: 'b10_rhino',
      x: 0.52,
      y: 0.195,
      defaultStyle: 'knuckle',
      requiresNodes: ['n4_yamata'],
      lockHint: '先在 4-1 赢下八岐神使',
      unlockRewardText: '轰塌沙漠金塔阵 · 杀进最终决战擂！',
      intro: '冥神祭司举起权杖：「三层黄金重卡压死擂台，凭你们东方神明也想掀翻？」',
      clearedLine: '冥神祭司权杖碎裂：「孙悟空配千古名将……东方神明竟强到这种地步！」',
      shortcutHint: '换牌找出孙悟空、哪吒和主力名将凑满 5 张同队，一掌轰碎金塔！'
    },
    {
      id: 'n4_thor',
      act: 4,
      orderIdx: 12,
      code: '4-3',
      type: 'boss',
      isBoss: true,
      isFinale: true,
      triggerTag: '定国运!',
      name: '雷霆终局擂',
      shortName: '4-3 雷主神',
      place: '国运决战擂 · 雷霆终局擂',
      stageName: '大夏国运终局决战',
      kid: '雷霆主神使',
      kidTitle: '终局主神使',
      avatarIdx: 9,
      portrait: getRivalPortrait(9),
      bossMaxHp: 4800000,
      shots: 6,
      rewardMao: 300,
      rewardRep: 240,
      crowdTarget: 62000000,
      signatureCardId: 'b12_goldlion',
      x: 0.80,
      y: 0.18,
      defaultStyle: 'cup',
      requiresNodes: ['n4_anubis'],
      lockHint: '先在 4-2 赢下冥神祭司',
      unlockRewardText: '一掌轰穿漫天雷云 · 赢下大夏百年国运，傍晚回老小区喝冰汽水！',
      intro: '雷霆主神使俯视全场：「全球六千两百万人看着！接下我这漫天雷阵，一局定胜负！」',
      clearedLine: '漫天乌云被一掌拍散——华夏神明与千古名将的名字响彻世界，大夏国运稳如泰山！',
      shortcutHint: '凑齐华夏真神与满级名将 5 张同队，配合右边翻倍宝物轰出终局一掌！'
    }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const BATTLE_NODE_ORDER = [
    'n1_aman', 'n1_shitou', 'n1_xiaran',
    'n2_feizai', 'n2_baiyan', 'n2_luzheng',
    'n3_zhouhuang', 'n3_yexiao', 'n3_qinyue',
    'n4_yamata', 'n4_anubis', 'n4_thor'
  ];

  // 地图连线路径
  const MAP_PATHS = [
    { from: 'n1_aman',      to: 'kiosk',        act: 1, style: 'alley' },
    { from: 'n1_aman',      to: 'n1_shitou',    act: 1, style: 'alley' },
    { from: 'kiosk',        to: 'n1_xiaran',    act: 1, style: 'alley' },
    { from: 'n1_shitou',    to: 'n1_xiaran',    act: 1, style: 'alley' },
    { from: 'n1_xiaran',    to: 'n2_feizai',    act: 2, style: 'avenue' },
    { from: 'n2_feizai',    to: 'n2_baiyan',    act: 2, style: 'avenue' },
    { from: 'n2_baiyan',    to: 'n2_luzheng',   act: 2, style: 'avenue' },
    { from: 'n2_luzheng',   to: 'n3_zhouhuang', act: 3, style: 'bridge' },
    { from: 'n3_zhouhuang', to: 'n3_yexiao',    act: 3, style: 'bridge' },
    { from: 'n3_yexiao',    to: 'n3_qinyue',    act: 3, style: 'bridge' },
    { from: 'n3_qinyue',    to: 'n4_yamata',    act: 4, style: 'heaven' },
    { from: 'n4_yamata',    to: 'n4_anubis',    act: 4, style: 'heaven' },
    { from: 'n4_anubis',    to: 'n4_thor',      act: 4, style: 'heaven' }
  ];

  const DISTANT_LANDMARKS = [];
  const LANDMARK_MAP = {};

  /* ==================== 12 战 2.5D 物理靶阵蓝图（井盖算翻面力矩，头顶扣对手血量 HP） ==================== */
  const BATTLE_BLUEPRINTS = {
    n1_aman: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '阿满：「看见前排卡翘起来的角没？按住往后拉线拍翻它！」',
      introRisky: '阿满：「翻倍赌少 1 拍多押一头铁熊？赢了奖金翻倍归你！」',
      winSafe: '阿满蹲在井盖边傻眼了：「那张坐木车的村夫，居然真是神仙名将？！」',
      winRisky: '少 1 拍照样清场掀穿，阿满蹲在井盖边彻底服了！',
      cards: [
        { cardId: 'b01_sparrow', x: -64, y: -26, angle: -0.16, curls: [6, 24, 6, 4], mat: 'thin' },
        { cardId: 'b04_bear',    x: 58,  y: -18, angle: 0.20,  curls: [4, 6, 8, 22], mat: 'thick' },
        { cardId: 'b01_sparrow', x: -4,  y: 58,  angle: 0.05,  curls: [22, 6, 4, 6], mat: 'thin' },
        { cardId: 'b03_frog',    x: 4,   y: -66, angle: -0.10, curls: [5, 18, 5, 5], mat: 'film' }
      ],
      riskyExtra: [
        { cardId: 'b04_bear', x: 0, y: 8, angle: 0.12, curls: [4, 14, 4, 4], mat: 'thick' }
      ]
    },

    n1_shitou: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: { move: 'armor', turns: 2, name: '叠甲压角', desc: '2 拍后压重加固厚卡！' },
      introSafe: '石头：「两层硬壳乌龟压着铁熊，看你那破纸卡拍不拍得动！」',
      introRisky: '石头：「敢赌翻倍？少 1 拍再加一头铁熊，输了别哭！」',
      winSafe: '一掌轰翻叠在一起的厚卡，石头抱头认栽！',
      winRisky: '翻倍赌硬掀三张厚卡，三号楼小孩全看呆了！',
      cards: [
        { cardId: 'b02_turtle',  x: -56, y: -14, angle: -0.10, stackZ: 0, curls: [3, 4, 3, 3], mat: 'thick' },
        { cardId: 'b04_bear',    x: -42, y: 4,   angle: 0.24,  stackZ: 1, curls: [4, 4, 16, 4], mat: 'thick' },
        { cardId: 'b04_bear',    x: 64,  y: 10,  angle: -0.14, stackZ: 0, curls: [4, 4, 4, 12], mat: 'thick',
          intent: { move: 'armor', turns: 2, name: '叠甲压角', desc: '归零加固厚卡' } },
        { cardId: 'b01_sparrow', x: 10,  y: 70,  angle: 0.12,  curls: [18, 4, 3, 4], mat: 'thin' }
      ],
      riskyExtra: [
        { cardId: 'b02_turtle', x: 14, y: -68, angle: 0.18, curls: [3, 3, 8, 3], mat: 'thick' }
      ]
    },

    n1_xiaran: {
      maxShots: 5,
      hasRidges: true,
      puddles: [{ x: -56, y: 44, rx: 62, ry: 44, rot: -0.22 }],
      oilSpots: [{ x: 60, y: -26, rx: 58, ry: 42, rot: 0.25 }],
      enemyMove: { move: 'press', turns: 2, name: '疾风压平', desc: '2 拍后压平全场翘角！' },
      introSafe: '夏燃：「井盖上有水有油共 6 张卡！先掀掉我中间的头狼试试！」',
      introRisky: '夏燃：「小区决战敢赌 3 倍奖金？少 1 拍接招！」',
      winSafe: '全院欢呼！夏燃递来【磁石扳手】，解锁商业街新地图！',
      winRisky: '3 倍奖金拿走小区头名，整个老院都炸锅了！',
      cards: [
        { cardId: 'b01_sparrow', x: -76, y: -52, angle: -0.20, curls: [4, 18, 4, 3], mat: 'thin' },
        { cardId: 'b05_fox',     x: 68,  y: -36, angle: 0.22,  curls: [4, 3, 5, 18], oil: true, mat: 'thin' },
        { cardId: 'b04_bear',    x: -10, y: -6,  angle: -0.10, stackZ: 0, curls: [3, 3, 3, 3], mat: 'thick' },
        { cardId: 'b07_wolf',    x: 6,   y: 8,   angle: 0.20,  stackZ: 1, curls: [5, 15, 5, 5], mat: 'thin',
          intent: { move: 'press', turns: 2, name: '疾风压阵', desc: '归零压平全场翘角' } },
        { cardId: 'b03_frog',    x: -60, y: 44,  angle: 0.14,  curls: [3, 3, 12, 3], wet: true, mat: 'film' },
        { cardId: 'b08_ape',     x: 64,  y: 48,  angle: -0.24, curls: [14, 4, 4, 3], oil: true, mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b08_ape', x: 0, y: -72, angle: 0.10, curls: [4, 4, 8, 4], oil: true, mat: 'thick' }
      ]
    },

    n2_feizai: {
      maxShots: 5,
      hasRidges: true,
      puddles: [{ x: -64, y: -46, rx: 52, ry: 38, rot: 0.15 }],
      oilSpots: [{ x: 60, y: 50, rx: 56, ry: 40, rot: -0.20 }],
      enemyMove: { move: 'oil', turns: 2, name: '泼油打滑', desc: '2 拍后泼油让卡面打滑！' },
      introSafe: '飞仔：「4 张卡摆在四个角落隔老远，看你怎么一拍打两张！」',
      introRisky: '飞仔：「翻倍赌少 1 拍加巨猿镇场，赢了卡和钱全归你！」',
      winSafe: '名将出手连掀四角，飞仔乖乖双手还回小豆豆的卡！',
      winRisky: '翻倍赌串穿四角散卡，校门口两百学生鼓掌叫好！',
      cards: [
        { cardId: 'b06_hawk', x: -72, y: -52, angle: 0.26,  curls: [4, 12, 4, 3], wet: true, mat: 'film' },
        { cardId: 'b07_wolf', x: 70,  y: -52, angle: -0.22, curls: [3, 4, 16, 3], mat: 'thin',
          intent: { move: 'oil', turns: 2, name: '泼油滑阵', desc: '归零泼油干扰' } },
        { cardId: 'b05_fox',  x: 62,  y: 54,  angle: -0.28, curls: [16, 4, 3, 4], oil: true, mat: 'thin' },
        { cardId: 'b04_bear', x: -64, y: 56,  angle: 0.16,  curls: [4, 14, 4, 4], mat: 'thick' },
        { cardId: 'b08_ape',  x: 0,   y: 0,   angle: 0.08,  curls: [5, 5, 14, 5], oil: true, mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b10_rhino', x: 4, y: -74, angle: -0.10, curls: [3, 3, 10, 3], mat: 'thick' }
      ]
    },

    n2_baiyan: {
      maxShots: 6,
      hasRidges: true,
      puddles: [
        { x: -44, y: -20, rx: 76, ry: 48, rot: 0.34 },
        { x: 46,  y: 34,  rx: 74, ry: 46, rot: 0.34 }
      ],
      oilSpots: [],
      enemyMove: { move: 'wet', turns: 2, name: '双池吸死', desc: '2 拍后浇水吸紧全场亮膜卡！' },
      introSafe: '白砚：「两滩水把亮膜飞龙死死吸在井盖上，蛮力拍风可吹不动！」',
      introRisky: '白砚：「翻倍赌验真金！中间加铁甲犀牛再少 1 拍！」',
      winSafe: '白砚手抖摔了放大镜，惊叹这些旧画卡全是失传名将！',
      winRisky: '翻倍赌一拍铲穿双水滩，整条文具街轰动围观！',
      cards: [
        { cardId: 'b09_wyvern', x: -62, y: -40, angle: 0.30,  curls: [3, 3, 12, 3], wet: true, mat: 'film',
          intent: { move: 'wet', turns: 2, name: '双池覆水', desc: '归零浇湿锁膜' } },
        { cardId: 'b03_frog',   x: -14, y: -10, angle: -0.18, curls: [3, 3, 8, 3],  wet: true, mat: 'film' },
        { cardId: 'b06_hawk',   x: 34,  y: 18,  angle: 0.24,  curls: [3, 10, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b09_wyvern', x: 74,  y: 46,  angle: -0.14, curls: [12, 3, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b07_wolf',   x: 56,  y: -56, angle: 0.22,  curls: [4, 4, 16, 4], mat: 'thin' },
        { cardId: 'b04_bear',   x: -54, y: 56,  angle: -0.24, curls: [14, 4, 3, 4], mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b10_rhino', x: 4, y: 42, angle: 0.08, curls: [3, 3, 8, 3], wet: true, mat: 'thick' }
      ]
    },

    n2_luzheng: {
      maxShots: 6,
      hasRidges: true,
      puddles: [{ x: -62, y: 16, rx: 64, ry: 52, rot: 0.12 }],
      oilSpots: [{ x: 62, y: -12, rx: 64, ry: 50, rot: -0.18 }],
      enemyMove: { move: 'press', turns: 2, name: '巨犀压场', desc: '压平翘角并加固厚卡！' },
      introSafe: '陆峥：「水滩油斑加铁甲巨犀坐镇！拿出你那些古人名将的真本事！」',
      introRisky: '陆峥：「街区王决战敢赌 3 倍奖金？少 1 拍一决高下！」',
      winSafe: '少年宫四百人掌声雷动！获赠【少年宫宝物盒】与【紫电裁卡刀】！',
      winRisky: '3 倍奖金横扫少年宫擂台，跨江进军省城大赛！',
      cards: [
        { cardId: 'b10_rhino',  x: 0,   y: -6,  angle: 0.08,  stackZ: 1, curls: [4, 14, 4, 4], mat: 'thick',
          intent: { move: 'press', turns: 2, name: '巨犀镇岳', desc: '归零压平全场翘角' } },
        { cardId: 'b08_ape',    x: -14, y: -18, angle: -0.14, stackZ: 0, curls: [3, 3, 3, 3], oil: true, mat: 'thick' },
        { cardId: 'b09_wyvern', x: -70, y: 12,  angle: 0.22,  curls: [3, 3, 12, 3], wet: true, mat: 'film',
          intent: { move: 'armor', turns: 3, name: '雷膜护壁', desc: '归零加固厚卡' } },
        { cardId: 'b06_hawk',   x: -54, y: 64,  angle: -0.18, curls: [14, 3, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b07_wolf',   x: 66,  y: -50, angle: -0.24, curls: [4, 3, 16, 4], oil: true, mat: 'thin' },
        { cardId: 'b08_ape',    x: 70,  y: 16,  angle: 0.18,  curls: [4, 4, 4, 14], oil: true, mat: 'thick' },
        { cardId: 'b11_falcon', x: 2,   y: 76,  angle: 0.06,  curls: [16, 4, 3, 4], mat: 'thin' }
      ],
      riskyExtra: [
        { cardId: 'b10_rhino', x: 2, y: -80, angle: -0.08, curls: [3, 3, 8, 3], mat: 'thick' }
      ]
    },

    n3_zhouhuang: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [{ x: 0, y: 0, rx: 88, ry: 58, rot: -0.12 }],
      enemyMove: { move: 'armor', turns: 2, name: '金狮狂吼', desc: '2 拍后四金狮厚甲加固！' },
      introSafe: '周煌冷笑拍桌：「睁大眼看清楚——整整四头黄金战狮，顶配富家卡组！」',
      introRisky: '周煌：「还敢翻倍赌少 1 拍？输了把你手里所有名将卡全留下！」',
      winSafe: '霸王重击一掌掀飞四头黄金战狮，周煌的金丝眼镜当场裂开！',
      winRisky: '翻倍赌狂赚 13元7毛，周煌在省城俱乐部大门口丢尽脸面！',
      cards: [
        { cardId: 'b12_goldlion', x: -54, y: -38, angle: -0.14, curls: [4, 14, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 54,  y: -38, angle: 0.16,  curls: [4, 4, 14, 4], oil: true, mat: 'thick',
          intent: { move: 'armor', turns: 2, name: '金狮狂吼', desc: '归零加固黄金战狮' } },
        { cardId: 'b12_goldlion', x: -54, y: 42,  angle: 0.18,  curls: [14, 4, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 54,  y: 42,  angle: -0.18, curls: [4, 4, 4, 14], oil: true, mat: 'thick' },
        { cardId: 'b11_falcon',   x: 0,   y: -76, angle: 0.05,  curls: [5, 5, 18, 5], mat: 'thin' },
        { cardId: 'b08_ape',      x: 0,   y: 6,   angle: -0.08, curls: [4, 12, 4, 4], oil: true, mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b10_rhino', x: 0, y: 78, angle: 0.08, curls: [3, 3, 10, 3], oil: true, mat: 'thick' }
      ]
    },

    n3_yexiao: {
      maxShots: 6,
      hasRidges: true,
      puddles: [{ x: -54, y: -32, rx: 68, ry: 46, rot: 0.28 }],
      oilSpots: [{ x: 54, y: 32, rx: 68, ry: 46, rot: 0.28 }],
      enemyMove: { move: 'wind', turns: 2, name: '诡风吹移', desc: '2 拍后旋风移位压角！' },
      introSafe: '夜枭：「左边水池、右边油池，地下擂台专门通吃连胜奖金池！」',
      introRisky: '夜枭：「押上翻倍盘少 1 拍，赢了直接买下省赛大师包！」',
      winSafe: '名将连环掀穿水池油滩，地下擂台全场起立鼓掌！',
      winRisky: '翻倍赌爆赚巨额奖金，带着满配牌组直奔省体总决赛！',
      cards: [
        { cardId: 'b11_falcon',   x: 0,   y: -12, angle: 0.12,  stackZ: 1, curls: [5, 15, 5, 5], mat: 'thin',
          intent: { move: 'wind', turns: 2, name: '黑金诡风', desc: '归零旋风移位' } },
        { cardId: 'b10_rhino',    x: -12, y: -22, angle: -0.15, stackZ: 0, curls: [3, 3, 3, 3], mat: 'thick' },
        { cardId: 'b09_wyvern',   x: -66, y: -36, angle: 0.24,  curls: [3, 12, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b06_hawk',     x: -50, y: 24,  angle: -0.20, curls: [12, 3, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b08_ape',      x: 62,  y: 36,  angle: 0.20,  curls: [4, 4, 14, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 52,  y: -48, angle: -0.22, curls: [4, 14, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b07_wolf',     x: 4,   y: 74,  angle: 0.06,  curls: [18, 4, 4, 4], mat: 'thin' }
      ],
      riskyExtra: [
        { cardId: 'b12_goldlion', x: -6, y: -78, angle: 0.10, curls: [3, 3, 10, 3], mat: 'thick' }
      ]
    },

    n3_qinyue: {
      maxShots: 6,
      hasRidges: true,
      puddles: [{ x: -62, y: 22, rx: 66, ry: 52, rot: 0.15 }],
      oilSpots: [{ x: 62, y: -18, rx: 66, ry: 52, rot: -0.18 }],
      enemyMove: { move: 'press', turns: 2, name: '山岳镇压', desc: '压平翘角并加固全桌厚卡！' },
      introSafe: '秦岳：「省队最强 8 张兽王卡！赢下这局，你就是全省总冠军！」',
      introRisky: '秦岳：「总决赛敢选 3 倍翻倍赌？好胆量，接我全力一战！」',
      winSafe: '万人体育馆沸腾欢呼！你拿下全省总冠军，接过国运出战资格！',
      winRisky: '3 倍奖金绝杀省队总队长，昂首踏上全球神明擂台！',
      cards: [
        { cardId: 'b12_goldlion', x: 0,   y: -6,  angle: 0.08,  stackZ: 1, curls: [5, 14, 5, 5], oil: true, mat: 'thick',
          intent: { move: 'press', turns: 2, name: '山岳镇压', desc: '归零压平全场翘角' } },
        { cardId: 'b10_rhino',    x: -14, y: -18, angle: -0.14, stackZ: 0, curls: [3, 3, 3, 3], mat: 'thick' },
        { cardId: 'b09_wyvern',   x: -72, y: 16,  angle: 0.22,  curls: [3, 3, 12, 3], wet: true, mat: 'film',
          intent: { move: 'armor', turns: 3, name: '省队铁壁', desc: '归零加固重兽' } },
        { cardId: 'b09_wyvern',   x: -54, y: 66,  angle: -0.18, curls: [14, 3, 3, 3], wet: true, mat: 'film' },
        { cardId: 'b11_falcon',   x: -64, y: -56, angle: 0.14,  curls: [4, 16, 4, 4], mat: 'thin' },
        { cardId: 'b11_falcon',   x: 68,  y: -52, angle: -0.24, curls: [4, 4, 16, 4], oil: true, mat: 'thin' },
        { cardId: 'b12_goldlion', x: 72,  y: 16,  angle: 0.18,  curls: [4, 4, 4, 14], oil: true, mat: 'thick' },
        { cardId: 'b10_rhino',    x: 4,   y: 78,  angle: 0.06,  curls: [16, 4, 3, 4], mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b12_goldlion', x: 2, y: -82, angle: -0.08, curls: [3, 3, 8, 3], oil: true, mat: 'thick' }
      ]
    },

    n4_yamata: {
      maxShots: 6,
      hasRidges: true,
      puddles: [
        { x: -58, y: -22, rx: 72, ry: 52, rot: 0.24 },
        { x: 58,  y: 26,  rx: 72, ry: 52, rot: -0.24 }
      ],
      oilSpots: [{ x: 0, y: 0, rx: 64, ry: 48, rot: 0 }],
      enemyMove: { move: 'wet', turns: 2, name: '八岐黑潮', desc: '2 拍后黑水吸死全场卡面！' },
      introSafe: '八岐神使：「刚认出真名的东方古神，破得了我八头巨蛇黑水台吗？！」',
      introRisky: '八岐神使：「神明擂台还敢翻倍赌少 1 拍？狂妄至极！」',
      winSafe: '华夏真神一掌掀翻八头巨蛇，全球直播间六千万人彻底沸腾！',
      winRisky: '翻倍赌一击拍碎八岐黑水台，海外解说席全员傻眼！',
      cards: [
        { cardId: 'b09_wyvern',   x: -68, y: -46, angle: 0.25,  curls: [4, 14, 4, 4], wet: true, mat: 'film',
          intent: { move: 'wet', turns: 2, name: '八岐黑潮', desc: '归零黑潮锁膜' } },
        { cardId: 'b09_wyvern',   x: 68,  y: -46, angle: -0.25, curls: [4, 4, 14, 4], oil: true, mat: 'film' },
        { cardId: 'b09_wyvern',   x: -72, y: 24,  angle: 0.18,  curls: [14, 4, 4, 4], wet: true, mat: 'film' },
        { cardId: 'b09_wyvern',   x: 72,  y: 24,  angle: -0.18, curls: [4, 4, 4, 14], wet: true, mat: 'film' },
        { cardId: 'b10_rhino',    x: 0,   y: -8,  angle: 0.08,  stackZ: 1, curls: [5, 14, 5, 5], oil: true, mat: 'thick' },
        { cardId: 'b08_ape',      x: -12, y: -18, angle: -0.12, stackZ: 0, curls: [4, 4, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b11_falcon',   x: -36, y: 72,  angle: 0.12,  curls: [16, 4, 4, 4], mat: 'thin' },
        { cardId: 'b11_falcon',   x: 36,  y: 72,  angle: -0.12, curls: [16, 4, 4, 4], mat: 'thin' }
      ],
      riskyExtra: [
        { cardId: 'b12_goldlion', x: 0, y: -78, angle: 0.05, curls: [4, 10, 4, 4], oil: true, mat: 'thick' }
      ]
    },

    n4_anubis: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [
        { x: -46, y: 12, rx: 74, ry: 54, rot: -0.20 },
        { x: 46,  y: -12, rx: 74, ry: 54, rot: 0.20 }
      ],
      enemyMove: { move: 'armor', turns: 2, name: '黄金铁壁', desc: '2 拍后大幅压重三层叠卡！' },
      introSafe: '冥神祭司：「三层黄金厚卡死死压住中央，神明也别想一掌掀翻！」',
      introRisky: '冥神祭司：「少 1 拍还想掀开黄金金字塔？做梦！」',
      winSafe: '华夏神明带着历代名将一掌轰塌三层金卡，冥神祭司当场愣住！',
      winRisky: '翻倍赌轰穿三层黄金叠卡，华夏真名震撼全场！',
      cards: [
        { cardId: 'b10_rhino',    x: -10, y: -12, angle: -0.12, stackZ: 0, curls: [3, 3, 3, 3], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 2,   y: 0,   angle: 0.16,  stackZ: 1, curls: [4, 12, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 12,  y: 10,  angle: -0.08, stackZ: 2, curls: [5, 16, 5, 5], oil: true, mat: 'thick',
          intent: { move: 'armor', turns: 2, name: '冥金方尖壁', desc: '归零加固方尖阵' } },
        { cardId: 'b10_rhino',    x: -68, y: -38, angle: 0.20,  curls: [4, 14, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b10_rhino',    x: 68,  y: -38, angle: -0.20, curls: [4, 4, 14, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: -64, y: 50,  angle: 0.18,  curls: [14, 4, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b12_goldlion', x: 64,  y: 50,  angle: -0.18, curls: [4, 4, 4, 14], oil: true, mat: 'thick' },
        { cardId: 'b11_falcon',   x: 0,   y: 78,  angle: 0.05,  curls: [18, 5, 5, 5], mat: 'thin' }
      ],
      riskyExtra: [
        { cardId: 'b10_rhino', x: 0, y: -78, angle: 0.08, curls: [4, 10, 4, 4], oil: true, mat: 'thick' }
      ]
    },

    n4_thor: {
      maxShots: 6,
      hasRidges: true,
      puddles: [{ x: -60, y: 18, rx: 74, ry: 56, rot: 0.16 }],
      oilSpots: [{ x: 60, y: -14, rx: 74, ry: 56, rot: -0.18 }],
      enemyMove: { move: 'press', turns: 2, name: '雷神重压', desc: '压平翘角并锁紧全场卡面！' },
      introSafe: '雷神主将：「9 张顶级神兽满桌镇场！让我看看东方真神有几分斤两！」',
      introRisky: '雷神主将：「终局决战竟敢赌 3 倍奖金？！接招！」',
      winSafe: '一掌清场掀翻雷神擂台！华夏神明与千古名将的名字响彻世界！',
      winRisky: '3 倍翻倍赌终局一掌清台，全球六千两百万人起立鼓掌！',
      cards: [
        { cardId: 'b12_goldlion', x: 0,   y: -6,  angle: 0.08,  stackZ: 1, curls: [5, 16, 5, 5], oil: true, mat: 'thick',
          intent: { move: 'press', turns: 2, name: '诸神黄昏雷压', desc: '归零压平全场翘角' } },
        { cardId: 'b10_rhino',    x: -14, y: -18, angle: -0.14, stackZ: 0, curls: [4, 4, 4, 4], mat: 'thick' },
        { cardId: 'b09_wyvern',   x: -72, y: 14,  angle: 0.22,  curls: [4, 4, 14, 4], wet: true, mat: 'film',
          intent: { move: 'wet', turns: 3, name: '雷池封锁', desc: '归零雷水锁膜' } },
        { cardId: 'b09_wyvern',   x: -54, y: 66,  angle: -0.18, curls: [16, 4, 4, 4], wet: true, mat: 'film' },
        { cardId: 'b11_falcon',   x: -64, y: -56, angle: 0.14,  curls: [4, 16, 4, 4], wet: true, mat: 'thin' },
        { cardId: 'b11_falcon',   x: 68,  y: -52, angle: -0.24, curls: [4, 4, 16, 4], oil: true, mat: 'thin' },
        { cardId: 'b12_goldlion', x: 72,  y: 16,  angle: 0.18,  curls: [4, 4, 4, 16], oil: true, mat: 'thick' },
        { cardId: 'b08_ape',      x: 56,  y: 66,  angle: -0.24, curls: [16, 4, 4, 4], oil: true, mat: 'thick' },
        { cardId: 'b10_rhino',    x: 2,   y: 80,  angle: 0.06,  curls: [18, 5, 4, 5], mat: 'thick' }
      ],
      riskyExtra: [
        { cardId: 'b12_goldlion', x: 2, y: -84, angle: -0.08, curls: [4, 10, 4, 4], oil: true, mat: 'thick' }
      ]
    }
  };

  function buildBattleConfig(nodeId, risky = false) {
    const resolvedId = NODE_MAP[nodeId] ? nodeId : 'n1_aman';
    const node = NODE_MAP[resolvedId];
    const bp = BATTLE_BLUEPRINTS[resolvedId] || BATTLE_BLUEPRINTS.n1_aman;
    const isRisky = !!risky;

    const baseCards = bp.cards.map((c) => ({
      ...c,
      cardId: safeCardId(c.cardId),
      curls: c.curls ? c.curls.slice() : [4, 12, 4, 4],
      intent: c.intent ? { ...c.intent } : null
    }));

    const extraCards = isRisky
      ? (bp.riskyExtra || []).map((c) => ({
          ...c,
          cardId: safeCardId(c.cardId, 'b04_bear'),
          curls: c.curls ? c.curls.slice() : [4, 10, 4, 4],
          intent: c.intent ? { ...c.intent } : null,
          isRiskyExtra: true
        }))
      : [];

    const cards = baseCards.concat(extraCards);
    const baseShots = node.shots || bp.maxShots || 5;
    const maxShots = isRisky ? Math.max(3, baseShots - 1) : baseShots;
    const riskyMult = node.isBoss ? 3.0 : 2.5;
    const rewardMao = isRisky ? Math.round(node.rewardMao * riskyMult) : node.rewardMao;
    const rewardRep = isRisky ? Math.round((node.rewardRep || 20) * 1.5) : (node.rewardRep || 20);
    const bossMaxHp = node.bossMaxHp || 260;

    return {
      nodeId: node.id,
      code: node.code,
      act: node.act,
      name: node.stageName,
      place: node.place,
      kid: node.kid,
      kidTitle: node.kidTitle,
      avatarIdx: node.avatarIdx,
      portrait: node.portrait || getRivalPortrait(node.avatarIdx),
      signatureCardId: safeCardId(node.signatureCardId || cards[0]?.cardId || 'b04_bear'),
      isBoss: !!node.isBoss,
      isFinale: !!node.isFinale,
      triggersDestinyBox: !!node.triggersDestinyBox,
      isRisky,
      riskyMult,
      bossMaxHp,
      maxShots,
      baseMaxShots: baseShots,
      hasRidges: bp.hasRidges !== false,
      defaultStyle: node.defaultStyle || 'cup',
      puddles: (bp.puddles || []).map((p) => ({ ...p })),
      oilSpots: (bp.oilSpots || []).map((o) => ({ ...o })),
      cards,
      cardCount: cards.length,
      enemyMove: bp.enemyMove ? { ...bp.enemyMove } : null,
      shortcutHint: node.shortcutHint,
      riskySummary: `${maxShots}拍 · 赢 ${formatMoney(rewardMao)}`,
      rewardMao,
      rewardRep,
      crowdTarget: node.crowdTarget || 5,
      intro: isRisky ? bp.introRisky : bp.introSafe,
      winLine: isRisky ? bp.winRisky : bp.winSafe
    };
  }

  function getBattlePreview(nodeId) {
    return {
      safe: buildBattleConfig(nodeId, false),
      risky: buildBattleConfig(nodeId, true)
    };
  }

  /* ==================== 唯一卡牌条目、真名觉醒状态与永久战痕 ==================== */
  function sanitizeScars(rawScars) {
    const src = rawScars && typeof rawScars === 'object' ? rawScars : {};
    return {
      bossKills: Array.isArray(src.bossKills)
        ? Array.from(new Set(src.bossKills.filter((x) => typeof x === 'string' && x.trim().length > 0)))
        : [],
      totalFlips: Math.max(0, Math.round(Number(src.totalFlips) || 0)),
      bestDmg: Math.max(0, Math.round(Number(src.bestDmg) || 0))
    };
  }

  function isCardDisguised(cardId) {
    if (!cardId) return false;
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    if (def) return Boolean(def.isDisguisedCard || def.isFake);
    return /^h(1[3-9]|2[0-9]|3[0-2])_/.test(String(cardId));
  }

  function sanitizeBondLevels(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = {};
    for (const k of Object.keys(DEFAULT_BOND_LEVELS)) {
      out[k] = Math.max(1, Math.round(Number(src[k]) || 1));
    }
    return out;
  }

  function makeCollectionEntry(cardId, overrides = {}) {
    const disguised = isCardDisguised(cardId);
    const awakened = disguised
      ? Boolean(overrides.awakened || (Number(overrides.peelStage) || 0) >= 1)
      : true;
    const peelStage = disguised ? (awakened ? 1 : 0) : 0;
    return {
      cardId,
      awakened,
      peelStage,
      stars: 1, // v6 单卡唯一高贵，无碎片升星，保留 1★ 字段兼容
      shards: 0,
      modId: overrides.modId || null,
      battles: Math.max(0, Math.round(Number(overrides.battles) || 0)),
      scars: sanitizeScars(overrides.scars)
    };
  }

  function createInitialRecords() {
    return {
      bestShotDmg: 0,
      bestSingleFlip: 0,
      bestStreak: 0,
      totalWins: 0,
      totalFlips: 0,
      totalSweetHits: 0,
      totalSPlus: 0
    };
  }

  function sanitizeDeckIds(rawDeckIds, collection) {
    const ownedIds = (collection || []).map((e) => e.cardId);
    const ownedSet = new Set(ownedIds);
    const out = [];
    const copyCount = {};
    if (Array.isArray(rawDeckIds)) {
      for (const id of rawDeckIds) {
        if (typeof id !== 'string' || !ownedSet.has(id)) continue;
        const maxCopy = STARTER_BASE_CARDS.includes(id) ? 2 : 1;
        if ((copyCount[id] || 0) >= maxCopy) continue;
        copyCount[id] = (copyCount[id] || 0) + 1;
        out.push(id);
      }
    }
    if (out.length >= MIN_DECK_SIZE) return out;
    for (const cid of ownedIds) {
      if (!out.includes(cid)) {
        out.push(cid);
        copyCount[cid] = (copyCount[cid] || 0) + 1;
      }
    }
    const padPool = ['b01_sparrow', 'b04_bear', 'b03_frog', 'b02_turtle'];
    for (const pid of padPool) {
      if (out.length >= Math.max(MIN_DECK_SIZE, ownedIds.length >= 8 ? 10 : MIN_DECK_SIZE)) break;
      if (ownedSet.has(pid) && (copyCount[pid] || 0) < 2) {
        out.push(pid);
        copyCount[pid] = (copyCount[pid] || 0) + 1;
      }
    }
    return out;
  }

  function createInitialState() {
    const initialCollection = STARTER_BASE_CARDS.map((cid) => makeCollectionEntry(cid, { awakened: true }));
    const st = {
      version: SAVE_VERSION,
      openingDone: false,
      tutorialDone: false,
      destinyBoxOpened: false,
      finaleSeen: false,
      act: 1,
      actJustUnlocked: 0,
      reputation: 0,
      moneyMao: 0,
      carryOverQi: 0,
      unlockedStyles: ['cup', 'slice', 'knuckle', 'throw'],
      unlockedMods: ['swallow_fold', 'kerosene_coat'],
      clearedNodes: [],
      winCounts: {},
      riskyCleared: [],
      bestProgress: {},     // 节点历史最佳击败血量百分比 0~100
      bestDamageByNode: {}, // 节点历史最高累计伤害
      selectedNodeId: 'n1_aman',
      collection: initialCollection,
      deckIds: STARTER_BASE_CARDS.slice(),
      handIds: STARTER_BASE_CARDS.slice(0, HAND_SIZE),
      activeSlot: 0,
      bondLevels: { ...DEFAULT_BOND_LEVELS },
      scrollsUsed: 0,
      relics: [],           // 上限 5 件宝物，从左到右结算：左加右乘
      purchasedPacks: [],   // 已拆卡包 ID（全流程仅 6 包，每包限 1 次）
      pendingGiftPacks: [], // 待开启的通关赠盒 ID
      shopStock: [],        // 小卖部当前在售的 3 件好货
      tools: {
        magnetWrench: false, // 1-3 夏燃掉落：撬角 +5° & 开老院铁井盖
        voltCutter: false    // 2-3 陆峥掉落：破膜 +35% & 开小卖部老铁箱
      },
      secretsOpened: {
        yardIronLid: false,
        shopIronBox: false
      },
      interludesSeen: [],
      pot: {
        rawMao: 0,
        mao: 0,
        streak: 0,
        mult: 1.0
      },
      stats: {
        totalWins: 0,
        totalLosses: 0,
        maxStreak: 0,
        totalFlips: 0,
        totalEarnedMao: 0,
        interrupts: 0
      },
      nodeGrades: {},
      records: createInitialRecords(),
      trophies: [],
      rumorIdx: 0,
      lastBattleNodeId: null,
      crowdCount: 5
    };
    refreshShopStock(st);
    return st;
  }

  function sanitizeState(raw) {
    const base = createInitialState();
    const rawVer = Number(raw?.version);
    if (!raw || typeof raw !== 'object' || (rawVer !== SAVE_VERSION && rawVer !== 8)) {
      return base;
    }

    const clearedNodes = Array.isArray(raw.clearedNodes)
      ? Array.from(new Set(raw.clearedNodes.filter((id) => Boolean(NODE_MAP[id]))))
      : [];

    let act = clamp(Math.round(Number(raw.act) || 1), 1, 4);
    if (clearedNodes.includes('n3_qinyue')) act = Math.max(act, 4);
    else if (clearedNodes.includes('n2_luzheng')) act = Math.max(act, 3);
    else if (clearedNodes.includes('n1_xiaran')) act = Math.max(act, 2);

    const collection = [];
    const seenCards = new Set();
    if (Array.isArray(raw.collection)) {
      for (const e of raw.collection) {
        if (!e || typeof e.cardId !== 'string' || seenCards.has(e.cardId)) continue;
        // 未开启国运神盒前，不允许存档中出现 h23~h26 四大 SSR 真神
        if (/^h2[3-6]_/.test(e.cardId) && !raw.destinyBoxOpened && act < 4) continue;
        seenCards.add(e.cardId);
        collection.push(makeCollectionEntry(e.cardId, e));
      }
    }
    for (const baseId of STARTER_BASE_CARDS) {
      if (!seenCards.has(baseId)) {
        seenCards.add(baseId);
        collection.push(makeCollectionEntry(baseId, { awakened: true }));
      }
    }
    if (raw.openingDone && !seenCards.has('b07_wolf')) {
      seenCards.add('b07_wolf');
      collection.push(makeCollectionEntry('b07_wolf', { awakened: true }));
    }

    const ownedSet = new Set(collection.map((e) => e.cardId));
    const validHand = Array.isArray(raw.handIds)
      ? Array.from(new Set(raw.handIds.filter((id) => ownedSet.has(id))))
      : [];
    for (const e of collection) {
      if (validHand.length >= HAND_SIZE) break;
      if (!validHand.includes(e.cardId)) validHand.push(e.cardId);
    }

    const deckIds = sanitizeDeckIds(raw.deckIds, collection);

    const validRelicIds = new Set(getRelicList().map((r) => r.id));
    const relics = Array.isArray(raw.relics)
      ? Array.from(new Set(raw.relics.map((id) => LEGACY_RELIC_ALIAS[id] || id).filter((id) => validRelicIds.has(id)))).slice(0, MAX_RELIC_SLOTS)
      : [];

    const nodeGrades = {};
    if (raw.nodeGrades && typeof raw.nodeGrades === 'object') {
      for (const [nid, g] of Object.entries(raw.nodeGrades)) {
        if (NODE_MAP[nid] && BATTLE_GRADES[g]) nodeGrades[nid] = g;
      }
    }

    const st = {
      ...base,
      ...raw,
      version: SAVE_VERSION,
      act,
      actJustUnlocked: Number(raw.actJustUnlocked) || 0,
      openingDone: !!raw.openingDone,
      tutorialDone: !!raw.tutorialDone,
      destinyBoxOpened: !!raw.destinyBoxOpened,
      finaleSeen: !!raw.finaleSeen,
      reputation: Math.max(0, Math.round(Number(raw.reputation) || 0)),
      moneyMao: Math.max(0, Math.round(Number(raw.moneyMao) || 0)),
      carryOverQi: clamp(Number(raw.carryOverQi) || 0, 0, 6),
      unlockedStyles: ['cup', 'slice', 'knuckle', 'throw'],
      unlockedMods: Array.isArray(raw.unlockedMods) && raw.unlockedMods.length
        ? Array.from(new Set(raw.unlockedMods))
        : base.unlockedMods.slice(),
      clearedNodes,
      winCounts: raw.winCounts && typeof raw.winCounts === 'object' ? { ...raw.winCounts } : {},
      riskyCleared: Array.isArray(raw.riskyCleared) ? Array.from(new Set(raw.riskyCleared)) : [],
      bestProgress: raw.bestProgress && typeof raw.bestProgress === 'object' ? { ...raw.bestProgress } : {},
      bestDamageByNode: raw.bestDamageByNode && typeof raw.bestDamageByNode === 'object' ? { ...raw.bestDamageByNode } : {},
      selectedNodeId: NODE_MAP[raw.selectedNodeId] ? raw.selectedNodeId : 'n1_aman',
      collection,
      deckIds,
      handIds: validHand.slice(0, HAND_SIZE),
      activeSlot: clamp(Number(raw.activeSlot) || 0, 0, Math.max(0, Math.min(HAND_SIZE - 1, validHand.length - 1))),
      bondLevels: sanitizeBondLevels(raw.bondLevels),
      scrollsUsed: Math.max(0, Math.round(Number(raw.scrollsUsed) || 0)),
      relics,
      purchasedPacks: Array.isArray(raw.purchasedPacks) ? Array.from(new Set(raw.purchasedPacks)) : [],
      pendingGiftPacks: Array.isArray(raw.pendingGiftPacks) ? Array.from(new Set(raw.pendingGiftPacks)) : [],
      shopStock: Array.isArray(raw.shopStock) ? raw.shopStock : [],
      tools: {
        magnetWrench: Boolean(raw.tools?.magnetWrench || clearedNodes.includes('n1_xiaran')),
        voltCutter: Boolean(raw.tools?.voltCutter || clearedNodes.includes('n2_luzheng'))
      },
      secretsOpened: {
        yardIronLid: Boolean(raw.secretsOpened?.yardIronLid),
        shopIronBox: Boolean(raw.secretsOpened?.shopIronBox)
      },
      interludesSeen: Array.isArray(raw.interludesSeen) ? Array.from(new Set(raw.interludesSeen)) : [],
      pot: {
        rawMao: Math.max(0, Number(raw.pot?.rawMao) || 0),
        mao: Math.max(0, Number(raw.pot?.mao) || 0),
        streak: Math.max(0, Number(raw.pot?.streak) || 0),
        mult: Number(raw.pot?.mult) || 1.0
      },
      stats: { ...base.stats, ...(raw.stats || {}) },
      nodeGrades,
      records: { ...base.records, ...(raw.records || {}) },
      trophies: Array.isArray(raw.trophies) ? raw.trophies : []
    };

    if (!st.shopStock || !st.shopStock.length) {
      refreshShopStock(st);
    }
    st.crowdCount = computeCrowdCount(st);
    return st;
  }

  function saveState(state) {
    if (!state) return false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function loadState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const cur = localStorage.getItem(SAVE_KEY);
        if (cur) return sanitizeState(JSON.parse(cur));
      }
    } catch (_) {}
    return createInitialState();
  }

  function resetSave() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SAVE_KEY);
      }
    } catch (_) {}
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  /* ==================== 开局 10 张出战牌库初始化 & 快捷开局 ==================== */
  function ensureStarterDeck(state, mentorId = 'h13_zhuge', awakenMentor = false) {
    if (!state) return null;
    if (!Array.isArray(state.collection)) state.collection = [];
    if (!Array.isArray(state.deckIds)) state.deckIds = [];

    const resolvedMentor = mentorId && (!host.V4Cards?.CARD_MAP || host.V4Cards.CARD_MAP[mentorId])
      ? mentorId
      : 'h13_zhuge';
    const basePool = [...STARTER_BASE_CARDS, 'b07_wolf'];
    for (const bid of basePool) {
      if (!getCollectionEntry(state, bid)) {
        state.collection.push(makeCollectionEntry(bid, { awakened: true }));
      }
    }
    const existingMentor = getCollectionEntry(state, resolvedMentor);
    if (!existingMentor) {
      state.collection.push(makeCollectionEntry(resolvedMentor, { awakened: !!awakenMentor }));
    } else if (awakenMentor) {
      existingMentor.awakened = true;
      existingMentor.peelStage = 1;
    }

    for (const e of state.collection) {
      if (!state.deckIds.includes(e.cardId)) {
        if (e.cardId === resolvedMentor) state.deckIds.unshift(e.cardId);
        else state.deckIds.push(e.cardId);
      }
    }
    const extraCopies = ['b01_sparrow', 'b04_bear', 'b03_frog'];
    for (const cid of extraCopies) {
      if (state.deckIds.length >= 10) break;
      const cnt = state.deckIds.filter((x) => x === cid).length;
      if (cnt < 2) state.deckIds.push(cid);
    }
    while (state.deckIds.length > 10) {
      const dupIdx = state.deckIds.findLastIndex(
        (cid, idx) => STARTER_BASE_CARDS.includes(cid) && state.deckIds.indexOf(cid) !== idx
      );
      if (dupIdx < 0) break;
      state.deckIds.splice(dupIdx, 1);
    }

    state.handIds = [resolvedMentor, 'b01_sparrow', 'b02_turtle', 'b03_frog', 'b04_bear'].slice(0, HAND_SIZE);
    state.activeSlot = 0;
    return state.deckIds;
  }

  function fastForwardOpening(state, awakenStarter = true, opts = {}) {
    if (!state) return null;
    const mentors = ['h13_zhuge', 'h28_zhangliang', 'h29_mulan'].filter((id) => !host.V4Cards?.CARD_MAP || Boolean(host.V4Cards.CARD_MAP[id]));
    const pickedMentor = opts.randomStarter && mentors.length > 1
      ? mentors[Math.floor(Math.random() * mentors.length)]
      : 'h13_zhuge';
    ensureStarterDeck(state, pickedMentor, !!awakenStarter);
    if (!state.purchasedPacks.includes('pack1_coop')) {
      state.purchasedPacks.push('pack1_coop');
    }
    state.openingDone = true;
    if (awakenStarter) state.tutorialDone = true;
    saveState(state);
    return state;
  }

  function getActiveDeckIds(state) {
    if (!state) return STARTER_BASE_CARDS.slice();
    if (!Array.isArray(state.collection) || state.collection.length === 0) {
      ensureStarterDeck(state, 'h13_zhuge', false);
    }
    state.deckIds = sanitizeDeckIds(state.deckIds, state.collection);
    return state.deckIds.slice();
  }

  function getCardDeckCount(state, cardId) {
    if (!state || !cardId || !Array.isArray(state.deckIds)) return 0;
    return state.deckIds.filter((id) => id === cardId).length;
  }

  function toggleCardInDeck(state, cardId) {
    if (!state || !cardId) return { ok: false, msg: '无效卡牌' };
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return { ok: false, msg: '尚未拥有该卡' };
    state.deckIds = sanitizeDeckIds(state.deckIds, state.collection);
    const count = getCardDeckCount(state, cardId);

    if (count > 0) {
      if (state.deckIds.length - count < MIN_DECK_SIZE) {
        if (count > 1 && state.deckIds.length - 1 >= MIN_DECK_SIZE) {
          const lastIdx = state.deckIds.lastIndexOf(cardId);
          if (lastIdx >= 0) state.deckIds.splice(lastIdx, 1);
          saveState(state);
          return { ok: true, inDeck: true, count: count - 1, deckSize: state.deckIds.length, msg: `已移出 1 张同名卡（当前牌库 ${state.deckIds.length} 张）` };
        }
        return { ok: false, inDeck: true, count, deckSize: state.deckIds.length, msg: `出战牌库最少保留 ${MIN_DECK_SIZE} 张卡！` };
      }
      state.deckIds = state.deckIds.filter((id) => id !== cardId);
      saveState(state);
      return { ok: true, inDeck: false, count: 0, deckSize: state.deckIds.length, msg: `已移出牌库（当前出战 ${state.deckIds.length} 张）` };
    }

    state.deckIds.push(cardId);
    saveState(state);
    return { ok: true, inDeck: true, count: 1, deckSize: state.deckIds.length, msg: `已加入牌库（当前出战 ${state.deckIds.length} 张）` };
  }

  function getMaxDiscards(state) {
    let total = BASE_DISCARDS;
    for (const rid of state?.relics || []) {
      const r = getRelicById(rid);
      const extra = Number(r?.effect?.extraDiscards) || (rid === 'j12_jiuzhou' ? 1 : 0);
      total += extra;
    }
    return Math.max(1, total);
  }

  /* ==================== 《小丑牌》式 1~5 张选牌阵营羁绊评估 + 兵书升级 ==================== */
  function buildLineupEntries(state, handIdsOverride) {
    const rawList = Array.isArray(handIdsOverride)
      ? handIdsOverride.slice(0, MAX_PLAY_CARDS)
      : (state?.handIds || []).slice(0, MAX_PLAY_CARDS);
    return rawList.map((item, idx) => {
      const cid = typeof item === 'string' ? item : item?.cardId;
      const slotIdx = typeof item === 'object' && typeof item?.handIdx === 'number'
        ? item.handIdx
        : (typeof item === 'object' && typeof item?.slotIdx === 'number' ? item.slotIdx : idx);
      const entry = getCollectionEntry(state, cid);
      const def = host.V4Cards?.CARD_MAP?.[cid] || null;
      const awakened = entry
        ? Boolean(entry.awakened || (entry.peelStage || 0) >= 1)
        : !isCardDisguised(cid);
      return {
        slotIdx,
        uid: typeof item === 'object' ? item?.uid : undefined,
        cardId: cid,
        id: cid,
        def,
        awakened,
        peelStage: awakened ? 1 : 0,
        modId: entry?.modId || null
      };
    });
  }

  function fallbackEvaluateLineupBonds(lineupEntries, rawLevels) {
    const levels = sanitizeBondLevels(rawLevels);
    const counts = { beast: 0, sanguo: 0, chuhan: 0, junhun: 0, shenming: 0 };
    const roleCounts = { vanguard: 0, strategist: 0, raider: 0, treasure: 0 };
    let wildGods = 0;
    let wildRelics = 0;
    const slotFactions = [];
    const slotRoles = [];

    lineupEntries.forEach((item, idx) => {
      const def = item?.def || host.V4Cards?.CARD_MAP?.[item?.cardId];
      const dis = def ? Boolean(def.isDisguisedCard || def.isFake) : isCardDisguised(item?.cardId);
      const awk = item?.awakened !== undefined ? Boolean(item.awakened) : !dis;
      if (!def || (dis && !awk)) {
        slotFactions[idx] = 'none';
        slotRoles[idx] = 'none';
        return;
      }
      const fac = def.faction || (String(def.id || '').startsWith('b') ? 'beast' : 'none');
      const rl = def.role || 'none';
      slotFactions[idx] = fac;
      slotRoles[idx] = rl;
      if (counts[fac] !== undefined) counts[fac]++;
      if (roleCounts[rl] !== undefined) roleCounts[rl]++;
      if (def.isWildFaction || fac === 'shenming') wildGods++;
      else if (def.isRelicWild) wildRelics++;
    });

    const histKeys = ['sanguo', 'chuhan', 'junhun'];
    let bestHist = 'sanguo';
    let bestHistRaw = -1;
    for (const hk of histKeys) {
      if (counts[hk] > bestHistRaw) {
        bestHistRaw = counts[hk];
        bestHist = hk;
      }
    }
    const effCounts = { ...counts };
    if (bestHistRaw > 0) {
      effCounts[bestHist] = Math.min(5, counts[bestHist] + wildGods + wildRelics);
    }

    let primaryFaction = 'none';
    let primaryCount = 0;
    const checkOrder = ['shenming', 'sanguo', 'chuhan', 'junhun', 'beast'];
    for (const fk of checkOrder) {
      const c = effCounts[fk] || 0;
      if (c >= 2 && c > primaryCount) {
        primaryCount = c;
        primaryFaction = fk;
      }
    }

    let activeRole = null;
    let activeRoleCount = 0;
    for (const rk of ['vanguard', 'strategist', 'raider']) {
      if (roleCounts[rk] >= 2 && roleCounts[rk] > activeRoleCount) {
        activeRole = rk;
        activeRoleCount = roleCounts[rk];
      }
    }

    const primaryLevel = primaryFaction !== 'none' ? (levels[primaryFaction] || 1) : 1;
    const tierChipsTable = primaryFaction === 'beast'
      ? { 2: 20, 3: 45, 4: 75, 5: 115 }
      : { 2: 40, 3: 85, 4: 145, 5: 230 };
    const tierMultTable = primaryFaction === 'beast'
      ? { 2: 1.2, 3: 2.5, 4: 4.2, 5: 6.8 }
      : { 2: 2.0, 3: 4.5, 4: 8.0, 5: 13.0 };

    const lvStepChips = primaryFaction === 'shenming' ? 100 : primaryFaction === 'beast' ? 35 : 65;
    const lvStepMult = primaryFaction === 'shenming' ? 4.0 : primaryFaction === 'beast' ? 1.5 : 2.8;

    let bondBaseChips = primaryCount >= 2 ? (tierChipsTable[Math.min(5, primaryCount)] || 40) + (primaryLevel - 1) * lvStepChips : 0;
    let bondBaseMult = primaryCount >= 2 ? (tierMultTable[Math.min(5, primaryCount)] || 2.0) + (primaryLevel - 1) * lvStepMult : 0;

    if (activeRole && activeRoleCount >= 2) {
      const rLv = levels.role || 1;
      bondBaseChips += (activeRoleCount - 1) * 20 + (rLv - 1) * 50;
      bondBaseMult += (activeRoleCount - 1) * 1.2 + (rLv - 1) * 2.2;
    }
    bondBaseMult = Number(bondBaseMult.toFixed(2));

    const isDualBond = primaryCount >= 2 && activeRoleCount >= 2;
    const facMeta = getFactionMeta(primaryFaction);
    const roleMeta = activeRole ? getRoleMeta(activeRole) : null;

    let handTypeTitle = lineupEntries.length === 1 ? '单骑出战 (1张)' : '未凑成阵营';
    if (primaryFaction === 'shenming' && primaryCount >= 4) {
      handTypeTitle = `华夏神明 · ${primaryCount}神同出`;
    } else if (wildGods > 0 && primaryFaction !== 'none' && primaryFaction !== 'shenming' && primaryCount >= 2) {
      handTypeTitle = `神明统领 · ${facMeta.short}${primaryCount}张`;
    } else if (primaryCount >= 2) {
      handTypeTitle = `${facMeta.name} · ${primaryCount}张同队`;
    } else if (activeRole && activeRoleCount >= 2 && roleMeta) {
      handTypeTitle = `${roleMeta.name}联手 · ${activeRoleCount}张`;
    }

    const activeMemberSlots = [];
    lineupEntries.forEach((item, idx) => {
      const def = item?.def || host.V4Cards?.CARD_MAP?.[item?.cardId];
      const sf = slotFactions[idx];
      const sr = slotRoles[idx];
      if (sf === 'none') return;
      const hitFac = primaryCount >= 2 && (
        sf === primaryFaction ||
        Boolean(def?.isWildFaction) ||
        (Boolean(def?.isRelicWild) && histKeys.includes(primaryFaction))
      );
      const hitRole = Boolean(activeRole && sr === activeRole);
      if (hitFac || hitRole || sf === 'shenming') activeMemberSlots.push(idx);
    });

    const activeBadges = [];
    if (primaryCount >= 2) {
      activeBadges.push({
        id: primaryFaction,
        label: `${facMeta.short}${primaryCount}`,
        count: primaryCount,
        level: primaryLevel,
        color: facMeta.color,
        desc: facMeta.perk || ''
      });
    }
    if (wildGods > 0 && primaryFaction !== 'shenming') {
      activeBadges.push({
        id: 'shenming_wild',
        label: `神明+${wildGods}`,
        count: wildGods,
        level: levels.shenming || 1,
        color: '#FFD43B',
        desc: '神明百搭任意历史阵营'
      });
    }
    if (activeRole && activeRoleCount >= 2 && roleMeta) {
      activeBadges.push({
        id: activeRole,
        label: `${roleMeta.short}${activeRoleCount}`,
        count: activeRoleCount,
        level: levels.role || 1,
        color: roleMeta.color,
        desc: roleMeta.desc || ''
      });
    }

    return {
      handTypeTitle,
      primaryFaction,
      primaryCount,
      primaryLevel,
      activeRole,
      activeRoleCount,
      godCount: wildGods,
      isDualBond,
      bondBaseChips,
      bondBaseMult,
      activeMemberSlots,
      activeBadges
    };
  }

  function evaluateCurrentBonds(state, handIdsOverride) {
    const entries = buildLineupEntries(state, handIdsOverride);
    const levels = sanitizeBondLevels(state?.bondLevels);
    if (host.V4Cards && typeof host.V4Cards.evaluateLineupBonds === 'function') {
      try {
        const res = host.V4Cards.evaluateLineupBonds(entries, levels);
        if (res && typeof res === 'object') return res;
      } catch (_) {}
    }
    return fallbackEvaluateLineupBonds(entries, levels);
  }

  function evaluateSelectedCards(state, selectedItems = []) {
    const items = Array.isArray(selectedItems) ? selectedItems.slice(0, MAX_PLAY_CARDS) : [];
    if (!items.length) {
      return {
        count: 0,
        entries: [],
        bonds: {
          handTypeTitle: '点选 1~5 张手牌出拍',
          primaryFaction: 'none',
          primaryCount: 0,
          primaryLevel: 1,
          activeRole: null,
          activeRoleCount: 0,
          godCount: 0,
          isDualBond: false,
          bondBaseChips: 0,
          bondBaseMult: 0,
          activeMemberSlots: [],
          activeBadges: []
        },
        handTypeTitle: '点选 1~5 张手牌出拍',
        cardsChips: 0,
        cardsAddMult: 0,
        previewChips: 0,
        previewAddMult: 1,
        previewXMult: 1,
        effectiveMult: 1,
        previewTotal: 0
      };
    }

    const entries = buildLineupEntries(state, items);
    const bonds = evaluateCurrentBonds(state, entries);
    let cardsChips = 0;
    let cardsAddMult = 0;
    let cardsXMult = 1;

    for (const ent of entries) {
      const def = ent.def || host.V4Cards?.CARD_MAP?.[ent.cardId];
      const dis = def ? Boolean(def.isDisguisedCard || def.isFake) : isCardDisguised(ent.cardId);
      let cChips = 30;
      let cMult = 0;
      if (def) {
        if (dis && !ent.awakened) {
          cChips = Number(def.fakeChips) || 20;
        } else {
          cChips = Number(def.chips || def.power) || 30;
          cMult = Number(def.multBonus) || 0;
        }
      }
      if (ent.modId === 'kerosene_coat') cMult += 1.2;
      else if (ent.modId === 'magnet_strip') cChips += 28;
      else if (ent.modId === 'swallow_fold') cChips += 18;
      else if (ent.modId === 'sandpaper_edge') cChips += 25;
      else if (ent.modId === 'lead_corner') cChips += 45;
      else if (ent.modId === 'gold_medal') cardsXMult *= 1.3;

      cardsChips += cChips;
      cardsAddMult += cMult;
    }

    const previewChips = Math.max(1, Math.round(cardsChips + (bonds.bondBaseChips || 0)));
    const previewAddMult = Number((1.0 + (bonds.bondBaseMult || 0) + cardsAddMult).toFixed(2));
    const previewXMult = Number(cardsXMult.toFixed(2));
    const effectiveMult = Number((previewAddMult * previewXMult).toFixed(2));
    const previewTotal = Math.floor(previewChips * effectiveMult);

    return {
      count: entries.length,
      entries,
      bonds,
      handTypeTitle: bonds.handTypeTitle || (entries.length === 1 ? '单骑出战 (1张)' : '未凑成阵营'),
      cardsChips,
      cardsAddMult,
      previewChips,
      previewAddMult,
      previewXMult,
      effectiveMult,
      previewTotal
    };
  }

  function getPreferredFaction(state) {
    if (!state) return null;
    const score = { sanguo: 0, chuhan: 0, junhun: 0 };
    const handSet = new Set(state.handIds || []);
    for (const e of state.collection || []) {
      const def = host.V4Cards?.CARD_MAP?.[e.cardId];
      const fac = def?.faction || (
        ['h13_zhuge', 'h14_guanyu', 'h27_zhaoyun', 'h18_lvbu', 'h19_chitu'].includes(e.cardId) ? 'sanguo'
          : ['h28_zhangliang', 'h15_huo', 'h16_hanxin', 'h17_xiangyu'].includes(e.cardId) ? 'chuhan'
            : ['h29_mulan', 'h30_qinqiong', 'h31_baiqi', 'h32_yuefei'].includes(e.cardId) ? 'junhun'
              : null
      );
      if (fac && score[fac] !== undefined) {
        score[fac] += handSet.has(e.cardId) ? 2.2 : 1.0;
      }
    }
    let best = null;
    let bestVal = 0;
    for (const k of ['sanguo', 'chuhan', 'junhun']) {
      if (score[k] > bestVal) {
        bestVal = score[k];
        best = k;
      }
    }
    return best;
  }

  function applyScrollUpgrade(state, scrollId) {
    if (!state || !scrollId) return { ok: false, msg: '无效兵书' };
    const sc = getScrollById(scrollId);
    if (!sc) return { ok: false, msg: '未找到兵书定义' };
    state.bondLevels = sanitizeBondLevels(state.bondLevels);

    const rawName = String(sc.name || '兵书');
    const cleanTitle = rawName.startsWith('《') ? rawName : `《${rawName}》`;
    const targetKey = sc.targetKey || sc.targetFaction || sc.target || sc.faction || (
      sc.id === 'sc_sanguo' ? 'sanguo'
        : sc.id === 'sc_chuhan' ? 'chuhan'
          : sc.id === 'sc_junhun' ? 'junhun'
            : sc.id === 'sc_role' ? 'role'
              : sc.id === 'sc_destiny' ? 'all_huaxia'
                : 'beast'
    );

    const addChips = Number(sc.addChips || sc.addChipsPerLv || sc.chipsPerLv || sc.bonusChips) || (targetKey === 'all_huaxia' ? 100 : targetKey === 'role' ? 50 : targetKey === 'beast' ? 35 : 65);
    const addMult = Number(sc.addMult || sc.addMultPerLv || sc.multPerLv || sc.bonusMult) || (targetKey === 'all_huaxia' ? 4.0 : targetKey === 'role' ? 2.2 : targetKey === 'beast' ? 1.5 : 2.8);

    let upgradedKeys = [];
    let targetLabel = sc.targetLabel || '';
    let fromLv = 1;
    let toLv = 2;

    if (targetKey === 'all_huaxia' || targetKey === 'all' || sc.id === 'sc_destiny') {
      const rawBonds = Array.isArray(sc.targetBonds) && sc.targetBonds.length ? sc.targetBonds : sc.targets;
      upgradedKeys = Array.isArray(rawBonds) && rawBonds.length
        ? rawBonds.filter((k) => state.bondLevels[k] !== undefined)
        : ['sanguo', 'chuhan', 'junhun', 'shenming'];
      const pref = getPreferredFaction(state) || 'sanguo';
      fromLv = state.bondLevels[pref] || 1;
      for (const k of upgradedKeys) {
        state.bondLevels[k] = (state.bondLevels[k] || 1) + 1;
      }
      toLv = state.bondLevels[pref] || (fromLv + 1);
      targetLabel = targetLabel || '全部历史与神明阵营';
    } else {
      const key = state.bondLevels[targetKey] !== undefined ? targetKey : 'sanguo';
      upgradedKeys = [key];
      fromLv = state.bondLevels[key] || 1;
      state.bondLevels[key] = fromLv + 1;
      toLv = state.bondLevels[key];
      if (!targetLabel) {
        targetLabel = key === 'role'
          ? '猛将/谋士/奇袭'
          : (getFactionMeta(key)?.name || key);
      }
    }

    state.scrollsUsed = (state.scrollsUsed || 0) + 1;
    saveState(state);

    const bannerText = `${cleanTitle}生效！【${targetLabel}】升到 Lv.${toLv}！（战力 +${addChips} · 倍数 +${addMult.toFixed(1)}）`;
    return {
      ok: true,
      scroll: sc,
      scrollId: sc.id,
      scrollName: cleanTitle,
      targetKey,
      targetLabel,
      upgradedKeys,
      fromLv,
      toLv,
      addChips,
      addMult,
      color: sc.color || '#FFD43B',
      bannerText
    };
  }

  /* ==================== 卡牌收录、认出真名与牌库管理 ==================== */
  function getCollectionEntry(state, cardId) {
    return (state?.collection || []).find((e) => e.cardId === cardId) || null;
  }

  function addCardToCollection(state, cardId, opts = {}) {
    if (!state || !cardId) return { added: false, type: 'invalid', entry: null, cardId };
    if (!Array.isArray(state.deckIds)) state.deckIds = [];
    const existing = getCollectionEntry(state, cardId);
    if (existing) {
      existing.scars = sanitizeScars(existing.scars);
      if (opts.allowDeckCopy && STARTER_BASE_CARDS.includes(cardId) && getCardDeckCount(state, cardId) < 2 && state.deckIds.length < 10) {
        state.deckIds.push(cardId);
        saveState(state);
      } else if (opts.addToDeck !== false && !state.deckIds.includes(cardId)) {
        state.deckIds.push(cardId);
        saveState(state);
      }
      return { added: false, type: 'exists', entry: existing, cardId };
    }
    const disguised = isCardDisguised(cardId);
    const awakened = disguised ? !!opts.awakened : true;
    const entry = makeCollectionEntry(cardId, { awakened, modId: opts.modId || null });
    state.collection.push(entry);

    if (opts.addToDeck !== false && !state.deckIds.includes(cardId)) {
      state.deckIds.push(cardId);
    }

    if (!Array.isArray(state.handIds)) state.handIds = [];
    if (state.handIds.length < HAND_SIZE && !state.handIds.includes(cardId)) {
      state.handIds.push(cardId);
    }
    saveState(state);
    return { added: true, type: 'new', entry, cardId };
  }

  // 兼容旧调用签名（v6 每包 100% 不重复唯一卡）
  function addCardOrShard(state, cardId, _count = 1, opts = {}) {
    return addCardToCollection(state, cardId, opts);
  }

  function isCardAwakened(state, cardId) {
    if (!isCardDisguised(cardId)) return true;
    const entry = getCollectionEntry(state, cardId);
    return Boolean(entry && (entry.awakened || (entry.peelStage || 0) >= 1));
  }

  function getUnawakenedCards(state) {
    return (state?.collection || []).filter((e) => isCardDisguised(e.cardId) && !e.awakened && (e.peelStage || 0) === 0);
  }

  function getReadyFakes(state) {
    return getUnawakenedCards(state);
  }

  function awakenTrueName(state, cardId) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    const def = host.V4Cards?.CARD_MAP?.[cardId] || null;
    const wasAwakened = Boolean(entry.awakened || (entry.peelStage || 0) >= 1);

    const oldChips = Number(def?.fakeChips) || (def?.fakeGrade === 'R' ? 35 : 20);
    const newChips = Number(def?.chips || def?.power) || (
      def?.grade === 'SSR' ? 650 : def?.grade === 'MR' ? 320 : def?.grade === 'UR' ? 220 : 135
    );
    const fakeName = def?.fakeName || '旧画废卡';
    const fakeGrade = def?.fakeGrade || 'N';
    const fakeGradeObj = host.V4Cards?.GRADE_MAP?.[fakeGrade];
    const fakeGradeTag = fakeGradeObj?.rankTag || fakeGrade;

    const trueGrade = def?.grade || 'HR';
    const trueGradeObj = host.V4Cards?.GRADE_MAP?.[trueGrade];
    const gradeTag = trueGradeObj ? `${trueGradeObj.rankTag || trueGrade} ${trueGradeObj.title || ''}`.trim() : trueGrade;
    const trueTitle = def?.trueTitle || def?.name || cardId;
    const storyQuote = host.V4Story?.getTrueNameMeta?.(cardId)?.trueCallQuote || '';
    const trueCallQuote = storyQuote || def?.trueCallQuote || `「别人不认识你，我认识——${trueTitle}！」`;

    entry.awakened = true;
    entry.peelStage = 1;
    if (!wasAwakened) {
      state.reputation = (state.reputation || 0) + (trueGrade === 'SSR' ? 60 : trueGrade === 'UR' ? 25 : 15);
      state.crowdCount = computeCrowdCount(state);
    }
    saveState(state);

    return {
      awakenedNow: !wasAwakened,
      cardId,
      entry,
      def,
      oldChips,
      newChips,
      fakeName,
      fakeGradeTag,
      trueTitle,
      trueGrade,
      gradeTag,
      trueCallQuote
    };
  }

  function equipCardToHand(state, slotIdx, cardId) {
    if (!state || !cardId) return false;
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return false;
    if (!Array.isArray(state.handIds)) state.handIds = [];
    const targetSlot = clamp(Math.round(Number(slotIdx) || 0), 0, HAND_SIZE - 1);
    const existingIdx = state.handIds.indexOf(cardId);
    if (existingIdx >= 0 && existingIdx !== targetSlot) {
      const displaced = state.handIds[targetSlot];
      state.handIds[targetSlot] = cardId;
      if (displaced) state.handIds[existingIdx] = displaced;
    } else {
      state.handIds[targetSlot] = cardId;
    }
    state.handIds = state.handIds.filter(Boolean).slice(0, HAND_SIZE);
    saveState(state);
    return true;
  }

  function applyModToCard(state, cardId, modId) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return false;
    entry.modId = modId || null;
    if (modId) {
      if (!Array.isArray(state.unlockedMods)) state.unlockedMods = [];
      if (!state.unlockedMods.includes(modId)) state.unlockedMods.push(modId);
    }
    saveState(state);
    return true;
  }

  /* ==================== 全流程仅 6 包高珍惜拆包经济 ==================== */
  function isPackPurchased(state, packId) {
    return Array.isArray(state?.purchasedPacks) && state.purchasedPacks.includes(packId);
  }

  function getShopCounterPacks(state) {
    const all = getPackList();
    // 柜台常驻陈列 3 款商店限购珍藏包（老院珍藏包 / 街区火漆包 / 省赛黑金包）+ 若有待拆庆功匣则一并置顶展示
    const pendingGifts = Array.isArray(state?.pendingGiftPacks) ? state.pendingGiftPacks : [];
    return all.filter((p) => p.shopListed || ['pack2_yard', 'pack3_street', 'pack5_prov'].includes(p.id) || pendingGifts.includes(p.id));
  }

  function checkPackAvailability(state, packId) {
    const pk = getPackById(packId);
    if (!pk) return { ok: false, reason: 'missing', msg: '未知卡包' };
    if (isPackPurchased(state, packId)) {
      return { ok: false, soldOut: true, reason: 'sold_out', msg: '这袋卡包限买 1 次，已经拆完啦！' };
    }
    const isPendingGift = Array.isArray(state?.pendingGiftPacks) && state.pendingGiftPacks.includes(packId);
    const curAct = state?.act || 1;
    if (!isPendingGift && packId !== 'pack1_coop' && packId !== 'pack6_destiny' && curAct < (pk.unlockAct || 1)) {
      const actName = ACTS[pk.unlockAct]?.name || `第${pk.unlockAct}章`;
      return { ok: false, locked: true, reason: 'locked_act', msg: `打到「${actName}」即可解锁！` };
    }
    const price = isPendingGift ? 0 : (Number(pk.price) || 0);
    if ((state?.moneyMao || 0) < price) {
      return { ok: false, broke: true, reason: 'no_money', price, msg: `零钱不够 ${formatMoney(price)}（记得先把奖金池装进兜里！）` };
    }
    return { ok: true, price, pack: pk, isGift: isPendingGift || price === 0 };
  }

  function markPackPurchased(state, packId, chargeMoney = true) {
    const pk = getPackById(packId);
    if (!state || !pk) return false;
    if (!Array.isArray(state.purchasedPacks)) state.purchasedPacks = [];
    const isGift = Array.isArray(state.pendingGiftPacks) && state.pendingGiftPacks.includes(packId);
    const price = isGift ? 0 : (Number(pk.price) || 0);
    if (chargeMoney && !state.purchasedPacks.includes(packId) && price > 0) {
      state.moneyMao = Math.max(0, (state.moneyMao || 0) - price);
    }
    if (!state.purchasedPacks.includes(packId)) {
      state.purchasedPacks.push(packId);
    }
    if (Array.isArray(state.pendingGiftPacks)) {
      state.pendingGiftPacks = state.pendingGiftPacks.filter((id) => id !== packId);
    }
    saveState(state);
    return true;
  }

  /* ==================== 5 件随身宝物栏（左加右乘自由调序 & 半价卖掉）与小卖部在售（宝物+兵书+贴纸） ==================== */
  function pickRecommendedScroll(state) {
    const curAct = Math.max(1, Number(state?.act) || 1);
    const bonds = evaluateCurrentBonds(state);
    const prefFac = getPreferredFaction(state) || (['sanguo', 'chuhan', 'junhun'].includes(bonds.primaryFaction) ? bonds.primaryFaction : null);
    const scrolls = getScrollList().filter((s) => (s.unlockAct || 1) <= curAct);
    if (!scrolls.length) return FALLBACK_SCROLLS[1];

    const candidates = [];
    if (curAct >= 3) {
      const dest = scrolls.find((s) => s.id === 'sc_destiny');
      if (dest) candidates.push(dest);
    }
    if (prefFac) {
      const facScroll = scrolls.find((s) => s.id === `sc_${prefFac}` || s.targetKey === prefFac || s.target === prefFac);
      if (facScroll) candidates.push(facScroll, facScroll);
    }
    if (bonds.activeRole) {
      const roleSc = scrolls.find((s) => s.id === 'sc_role' || s.targetKey === 'role');
      if (roleSc) candidates.push(roleSc);
    }
    if (bonds.primaryFaction === 'beast' && curAct === 1 && !prefFac) {
      const beastSc = scrolls.find((s) => s.id === 'sc_beast');
      if (beastSc) candidates.push(beastSc);
    }
    const pool = (candidates.length > 0 && Math.random() < 0.78) ? candidates : scrolls;
    return pool[Math.floor(Math.random() * pool.length)] || scrolls[0];
  }

  function pickRecommendedRelic(state, excludeIds = []) {
    const curAct = Math.max(1, Number(state?.act) || 1);
    const owned = new Set([...(state?.relics || []), ...excludeIds]);
    const avail = getRelicList().filter((r) => (r.unlockAct || 1) <= Math.min(3, curAct + 1) && !owned.has(r.id));
    if (!avail.length) return null;

    const bonds = evaluateCurrentBonds(state);
    const prefFac = getPreferredFaction(state) || bonds.primaryFaction;
    const matched = avail.filter((r) =>
      (prefFac && r.faction === prefFac) ||
      (bonds.activeRole && r.role === bonds.activeRole) ||
      (bonds.isDualBond && r.id === 'j12_jiuzhou') ||
      (bonds.primaryLevel >= 2 && r.id === 'j11_yuxi')
    );

    const pool = (matched.length > 0 && Math.random() < 0.74) ? matched : avail;
    return pool[Math.floor(Math.random() * pool.length)] || avail[0];
  }

  function refreshShopStock(state) {
    if (!state) return [];
    const stock = [];

    // 货位 1：契合当前阵营的宝物
    const pickedRelic = pickRecommendedRelic(state);
    if (pickedRelic) {
      stock.push({
        slotId: `stock_relic_${pickedRelic.id}`,
        kind: 'relic',
        itemId: pickedRelic.id,
        price: pickedRelic.price || 10,
        sold: false
      });
    }

    // 货位 2：兵书（永久升级阵营等级）
    const pickedScroll = pickRecommendedScroll(state);
    if (pickedScroll) {
      stock.push({
        slotId: `stock_scroll_${pickedScroll.id}`,
        kind: 'scroll',
        itemId: pickedScroll.id,
        price: pickedScroll.price || 12,
        sold: false
      });
    }

    // 货位 3：改卡贴纸
    const mods = getModList();
    const pickedMod = mods[Math.floor(Math.random() * mods.length)] || mods[0];
    if (pickedMod) {
      stock.push({
        slotId: `stock_mod_${pickedMod.id}`,
        kind: 'mod',
        itemId: pickedMod.id,
        price: pickedMod.price || 5,
        sold: false
      });
    }

    // 若宝物已全部集齐导致不足 3 件，补第 2 本不同兵书
    if (stock.length < 3) {
      const extraScroll = getScrollList().find((s) => s.id !== pickedScroll?.id) || FALLBACK_SCROLLS[4];
      if (extraScroll) {
        stock.splice(1, 0, {
          slotId: `stock_scroll2_${extraScroll.id}`,
          kind: 'scroll',
          itemId: extraScroll.id,
          price: extraScroll.price || 12,
          sold: false
        });
      }
    }

    state.shopStock = stock.slice(0, 3);
    return state.shopStock;
  }

  function addRelicToTray(state, relicId, replaceIdx = -1) {
    if (!state || !relicId) return { ok: false, msg: '无效宝物' };
    const r = getRelicById(relicId);
    if (!r) return { ok: false, msg: '未知宝物' };
    if (!Array.isArray(state.relics)) state.relics = [];
    if (state.relics.includes(relicId)) {
      return { ok: false, duplicate: true, msg: `已经带了「${r.name}」` };
    }

    if (state.relics.length < MAX_RELIC_SLOTS) {
      // 智能默认左加右乘：+倍数宝物插在前面，×翻倍宝物排在最右侧
      if (r.kind === 'add') {
        const firstXIdx = state.relics.findIndex((id) => getRelicById(id)?.kind === 'xmult');
        if (firstXIdx >= 0) state.relics.splice(firstXIdx, 0, relicId);
        else state.relics.push(relicId);
      } else {
        state.relics.push(relicId);
      }
      saveState(state);
      return { ok: true, added: true, relic: r };
    }

    if (replaceIdx >= 0 && replaceIdx < state.relics.length) {
      const oldId = state.relics[replaceIdx];
      const oldRelic = getRelicById(oldId);
      const refund = oldRelic ? Math.max(3, Math.floor((oldRelic.price || 10) / 2)) : 4;
      state.moneyMao = (state.moneyMao || 0) + refund;
      state.relics[replaceIdx] = relicId;
      saveState(state);
      return { ok: true, replaced: true, oldRelic, refundMao: refund, relic: r };
    }

    return { ok: false, full: true, relic: r, msg: '最多带 5 件宝物，选一件换掉（旧宝物半价退钱）' };
  }

  function moveRelic(state, idx, dir) {
    if (!state || !Array.isArray(state.relics)) return false;
    const to = idx + dir;
    if (idx < 0 || idx >= state.relics.length || to < 0 || to >= state.relics.length) return false;
    const tmp = state.relics[idx];
    state.relics[idx] = state.relics[to];
    state.relics[to] = tmp;
    saveState(state);
    return true;
  }

  function sellRelic(state, idx) {
    if (!state || !Array.isArray(state.relics) || idx < 0 || idx >= state.relics.length) return null;
    const [removedId] = state.relics.splice(idx, 1);
    const r = getRelicById(removedId);
    const refundMao = r ? Math.max(3, Math.floor((r.price || 10) / 2)) : 4;
    state.moneyMao = (state.moneyMao || 0) + refundMao;
    saveState(state);
    return { removedId, relic: r, refundMao };
  }

  /* ==================== 战后三选一战利品（宝物 / 兵书 / 贴纸） ==================== */
  function getCardDisplayTitle(cardId, entry) {
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    if (!def) return cardId;
    const awakened = entry ? Boolean(entry.awakened || (entry.peelStage || 0) >= 1) : !isCardDisguised(cardId);
    if (host.V4Cards?.displayInfo) {
      return host.V4Cards.displayInfo(def, awakened ? 1 : 0).title;
    }
    return awakened ? (def.trueTitle || def.name) : (def.fakeName || def.name);
  }

  function rollDraftChoices(state) {
    const choices = [];
    const levels = sanitizeBondLevels(state?.bondLevels);

    // 1. 宝物
    const r = pickRecommendedRelic(state);
    if (r) {
      choices.push({
        id: `draft_relic_${r.id}`,
        type: 'relic',
        relicKind: r.kind,
        icon: r.kind === 'xmult' ? '🔥' : '🏺',
        categoryLabel: '宝物',
        badge: r.kind === 'xmult' ? '×翻倍' : '+倍数',
        color: r.color || (r.kind === 'xmult' ? '#FF2E4C' : '#3CE8D5'),
        title: r.name,
        subtitle: '',
        desc: r.desc,
        relicId: r.id
      });
    }

    // 2. 兵书
    const sc = pickRecommendedScroll(state);
    if (sc) {
      const tKey = sc.targetKey || sc.target || (sc.id === 'sc_destiny' ? 'all_huaxia' : sc.id.replace('sc_', ''));
      const curLv = tKey === 'all_huaxia'
        ? (levels[getPreferredFaction(state) || 'sanguo'] || 1)
        : (levels[tKey] || 1);
      const rawName = String(sc.name || '兵书');
      const cleanName = rawName.startsWith('《') ? rawName : `《${rawName}》`;
      choices.push({
        id: `draft_scroll_${sc.id}`,
        type: 'scroll',
        icon: '📜',
        categoryLabel: '兵书',
        badge: `Lv.${curLv + 1}`,
        color: sc.color || '#FFD43B',
        title: cleanName,
        subtitle: '',
        desc: sc.desc,
        scrollId: sc.id
      });
    }

    // 3. 贴纸（优先给当前牌库里战力最高的主力卡贴上）
    const mods = getModList().slice().sort(() => Math.random() - 0.5);
    const deckEntries = Array.from(new Set(state?.deckIds || state?.handIds || []))
      .map((id) => getCollectionEntry(state, id))
      .filter(Boolean)
      .sort((a, b) => {
        const da = host.V4Cards?.CARD_MAP?.[a.cardId];
        const db = host.V4Cards?.CARD_MAP?.[b.cardId];
        const pa = a.awakened ? (da?.chips || 30) : (da?.fakeChips || 20);
        const pb = b.awakened ? (db?.chips || 30) : (db?.fakeChips || 20);
        return pb - pa;
      });
    const m = mods[0];
    if (m) {
      const targetEntry = deckEntries.find((e) => e.modId !== m.id) || deckEntries[0] || state?.collection?.[0];
      const targetId = targetEntry?.cardId || 'h13_zhuge';
      const targetTitle = getCardDisplayTitle(targetId, targetEntry);
      choices.push({
        id: `draft_mod_${m.id}_${targetId}`,
        type: 'mod',
        icon: '🏷️',
        categoryLabel: '贴纸',
        badge: '贴纸',
        color: m.color || '#3CE8D5',
        title: m.name,
        subtitle: '',
        desc: `给「${targetTitle}」${m.desc}`,
        modId: m.id,
        targetCardId: targetId,
        targetTitle
      });
    }

    while (choices.length < 3) {
      const altScroll = getScrollList().find((s) => !choices.some((c) => c.scrollId === s.id));
      if (altScroll) {
        const rawName = String(altScroll.name || '兵书');
        choices.unshift({
          id: `draft_scroll_alt_${altScroll.id}`,
          type: 'scroll',
          icon: '📜',
          categoryLabel: '兵书',
          badge: '升1级',
          color: altScroll.color || '#FFD43B',
          title: rawName.startsWith('《') ? rawName : `《${rawName}》`,
          subtitle: '',
          desc: altScroll.desc,
          scrollId: altScroll.id
        });
      } else {
        choices.push({
          id: `draft_cash_${choices.length}`,
          type: 'cash',
          icon: '🧧',
          categoryLabel: '红包',
          badge: '+1元5毛',
          color: '#FFD43B',
          title: '围观打赏红包',
          subtitle: '',
          desc: '直接拿 1元5毛 零钱',
          cashMao: 15
        });
      }
    }

    return choices.slice(0, 3);
  }

  function applyDraftChoice(state, choice, opts = {}) {
    if (!choice || !choice.type) return { applied: false, summary: '无效选项' };

    if (choice.type === 'scroll' && choice.scrollId) {
      const up = applyScrollUpgrade(state, choice.scrollId);
      if (!up.ok) return { applied: false, summary: up.msg || '兵书升级失败' };
      return {
        applied: true,
        type: 'scroll',
        scrollId: choice.scrollId,
        scrollResult: up,
        summary: up.bannerText
      };
    }

    if (choice.type === 'relic' && choice.relicId) {
      const res = addRelicToTray(state, choice.relicId, opts.replaceIdx !== undefined ? opts.replaceIdx : -1);
      if (res.full) {
        return { applied: false, needReplace: true, relicId: choice.relicId, choice, summary: res.msg };
      }
      if (res.replaced) {
        return {
          applied: true,
          type: 'relic',
          relicId: choice.relicId,
          summary: `换上宝物「${choice.title}」（退回零钱 +${formatMoney(res.refundMao)}）！`
        };
      }
      return { applied: true, type: 'relic', relicId: choice.relicId, summary: `获得新宝物「${choice.title}」！` };
    }

    if (choice.type === 'mod' && choice.modId) {
      const targetId = opts.targetCardId || choice.targetCardId || state.deckIds?.[0] || state.handIds?.[0];
      const ok = applyModToCard(state, targetId, choice.modId);
      const tTitle = getCardDisplayTitle(targetId, getCollectionEntry(state, targetId));
      return {
        applied: ok,
        type: 'mod',
        modId: choice.modId,
        targetCardId: targetId,
        summary: ok ? `已给「${tTitle}」贴上「${choice.title}」！` : '未找到目标卡牌'
      };
    }

    if (choice.type === 'cash') {
      const gain = choice.cashMao || 15;
      state.moneyMao = (state.moneyMao || 0) + gain;
      saveState(state);
      return { applied: true, type: 'cash', summary: `零钱 +${formatMoney(gain)} 已装进兜里！` };
    }

    return { applied: false, summary: '未知选项' };
  }

  /* ==================== 工具隐藏彩蛋（老院铁井盖 & 小卖部老铁箱） ==================== */
  function openYardIronLid(state) {
    if (!state?.tools?.magnetWrench) {
      return { ok: false, msg: '打赢 1-3 夏燃拿到【磁石扳手】就能撬开这个铁井盖！' };
    }
    if (state.secretsOpened?.yardIronLid) {
      return { ok: false, already: true, msg: '铁井盖底下的宝贝已经拿走啦！' };
    }
    state.secretsOpened.yardIronLid = true;
    const bonusMao = 15;
    state.moneyMao = (state.moneyMao || 0) + bonusMao;
    if (!state.unlockedMods.includes('gold_medal')) state.unlockedMods.push('gold_medal');
    const leadId = state.deckIds?.[0] || state.handIds?.[0] || state.collection?.[0]?.cardId;
    if (leadId) applyModToCard(state, leadId, 'gold_medal');
    saveState(state);
    return {
      ok: true,
      bonusMao,
      modId: 'gold_medal',
      title: '撬开老院铁井盖！',
      desc: `磁石扳手咔哒撬开铁盖——拿到零钱 +${formatMoney(bonusMao)}，外加金色贴纸【烫金奖章（总伤害 ×1.3）】！`
    };
  }

  function openShopIronBox(state) {
    if (!state?.tools?.voltCutter) {
      return { ok: false, msg: '打赢 2-3 陆峥拿到【紫电裁卡刀】就能切开铜锁！' };
    }
    if (state.secretsOpened?.shopIronBox) {
      return { ok: false, already: true, msg: '沈婆婆柜台底下的老铁箱已经开过啦！' };
    }
    state.secretsOpened.shopIronBox = true;
    const owned = new Set(state.relics || []);
    const pref = getPreferredFaction(state);
    const prefRelic = pref === 'sanguo' ? 'j08_dongfeng' : pref === 'chuhan' ? 'j09_beishui' : pref === 'junhun' ? 'j10_jingu' : null;
    const xPool = [prefRelic, 'j08_dongfeng', 'j09_beishui', 'j10_jingu', 'j11_yuxi', 'j12_jiuzhou'].filter(Boolean);
    const pickId = xPool.find((id) => !owned.has(id) && Boolean(getRelicById(id)));
    let rewardText = '';
    if (pickId && (state.relics || []).length < MAX_RELIC_SLOTS) {
      const r = getRelicById(pickId);
      addRelicToTray(state, pickId);
      rewardText = `免费获得稀有翻倍宝物【${r?.name || pickId}】！`;
    } else {
      state.moneyMao = (state.moneyMao || 0) + 30;
      rewardText = '宝物栏已满，箱子里的老钱折成 +3元 零钱装进兜里！';
    }
    saveState(state);
    return {
      ok: true,
      relicId: pickId,
      title: '切开柜台老铁箱！',
      desc: `铜锁应声断开——沈婆婆笑着把压箱底宝贝送给你：${rewardText}`
    };
  }

  /* ==================== #2 未落袋浮动彩池（×1.0 → ×1.5 → ×2.2 → ×3.2） ==================== */
  function getPotMultiplier(streak) {
    if (streak <= 0) return 1.0;
    return POT_MULTIPLIERS[Math.min(POT_MULTIPLIERS.length - 1, streak - 1)];
  }

  function addWinToPot(state, baseMao = 0) {
    if (!state.pot) state.pot = { rawMao: 0, mao: 0, streak: 0, mult: 1.0 };
    const addM = Math.max(0, Math.round(baseMao));
    state.pot.streak += 1;
    state.pot.rawMao = (state.pot.rawMao || 0) + addM;
    state.pot.mult = getPotMultiplier(state.pot.streak);
    state.pot.mao = Math.round(state.pot.rawMao * state.pot.mult);

    if (state.stats) {
      state.stats.maxStreak = Math.max(state.stats.maxStreak || 0, state.pot.streak);
    }
    if (!state.records) state.records = createInitialRecords();
    state.records.bestStreak = Math.max(state.records.bestStreak || 0, state.pot.streak);

    saveState(state);
    return {
      mao: state.pot.mao,
      rawMao: state.pot.rawMao,
      streak: state.pot.streak,
      mult: state.pot.mult,
      nextMult: getPotMultiplier(state.pot.streak + 1),
      addedMao: addM
    };
  }

  function bankPot(state) {
    const pot = state.pot || { rawMao: 0, mao: 0, streak: 0, mult: 1.0 };
    const bankedMao = Math.max(0, Math.round(pot.mao || 0));
    const streak = pot.streak || 0;
    const mult = pot.mult || 1.0;
    state.moneyMao = (state.moneyMao || 0) + bankedMao;
    if (state.stats) {
      state.stats.totalEarnedMao = (state.stats.totalEarnedMao || 0) + bankedMao;
    }
    state.pot = { rawMao: 0, mao: 0, streak: 0, mult: 1.0 };
    saveState(state);
    return { bankedMao, streak, mult, moneyMao: state.moneyMao };
  }

  function bustPot(state) {
    const pot = state.pot || { mao: 0, streak: 0, mult: 1.0 };
    const lost = {
      lostMao: Math.max(0, Math.round(pot.mao || 0)),
      lostStreak: pot.streak || 0,
      lostMult: pot.mult || 1.0
    };
    state.pot = { rawMao: 0, mao: 0, streak: 0, mult: 1.0 };
    saveState(state);
    return lost;
  }

  /* ==================== 据点解锁、围观人数、评级、战痕与胜负结算 ==================== */
  function isNodeUnlocked(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return false;
    if (node.type === 'shop') return true;
    const cleared = Array.isArray(state?.clearedNodes) ? state.clearedNodes : [];
    if (!node.requiresNodes || !node.requiresNodes.length) return true;
    return node.requiresNodes.every((req) => cleared.includes(req));
  }

  function getRecommendedNodeId(state) {
    for (const id of BATTLE_NODE_ORDER) {
      if (isNodeUnlocked(state, id) && !(state.clearedNodes || []).includes(id)) {
        return id;
      }
    }
    return 'n4_thor';
  }

  function getNodeStatus(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;
    const unlocked = isNodeUnlocked(state, nodeId);
    const cleared = (state.clearedNodes || []).includes(nodeId);
    const riskyCleared = (state.riskyCleared || []).includes(nodeId);
    const winCount = state.winCounts?.[nodeId] || 0;
    const bestPct = cleared ? 100 : (state.bestProgress?.[nodeId] || 0);
    const bestGrade = state.nodeGrades?.[nodeId] || null;
    const recId = getRecommendedNodeId(state);

    return {
      id: node.id,
      node,
      unlocked,
      cleared,
      riskyCleared,
      winCount,
      bestPct,
      bestGrade,
      portrait: node.portrait || getRivalPortrait(node.avatarIdx),
      isRecommended: unlocked && node.id === recId,
      isShop: node.type === 'shop',
      canShop: !!node.canShop,
      isBoss: !!node.isBoss,
      lockReason: unlocked ? '' : (node.lockHint || '先击败前序对手解锁'),
      unlockRewardText: node.unlockRewardText || ''
    };
  }

  function getAllNodeStatuses(state) {
    return NODES.map((n) => getNodeStatus(state, n.id));
  }

  function computeCrowdCount(state, activeNodeId = null) {
    if (!state) return 5;
    if (activeNodeId && NODE_MAP[activeNodeId]?.crowdTarget) {
      const nd = NODE_MAP[activeNodeId];
      if (nd.act >= 4) return nd.crowdTarget;
      const actCap = nd.act === 1 ? 120 : nd.act === 2 ? 680 : 28000;
      return Math.min(actCap, Math.max(nd.crowdTarget, Math.round((state.crowdCount || 5) * 0.35)));
    }
    const cleared = Array.isArray(state.clearedNodes) ? state.clearedNodes : [];
    if (cleared.includes('n3_qinyue') || state.destinyBoxOpened || (state.act || 1) >= 4) return 62000000;
    let peak = 5;
    for (const nid of cleared) {
      const n = NODE_MAP[nid];
      if (n && n.crowdTarget > peak) peak = n.crowdTarget;
    }
    const rec = NODE_MAP[getRecommendedNodeId(state)];
    if (rec && rec.crowdTarget > peak && cleared.length > 0) {
      peak = Math.max(peak, Math.round(rec.crowdTarget * 0.8));
    }
    return peak;
  }

  function getCrowdCount(state, activeNodeId = null) {
    return computeCrowdCount(state, activeNodeId);
  }

  function formatCrowdCount(n) {
    const val = Math.max(0, Math.round(Number(n) || 0));
    if (val >= 10000000) return `${(val / 10000).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}万全球直播`;
    if (val >= 10000) return `${(val / 10000).toFixed(1)}万人看台`;
    return `${val.toLocaleString('zh-CN')}人围观`;
  }

  function formatBigNumber(n) {
    const val = Math.max(0, Math.round(Number(n) || 0));
    if (val >= 100000000) return `${(val / 100000000).toFixed(2)}亿`;
    if (val >= 100000) return `${(val / 10000).toFixed(1)}万`;
    if (val >= 10000) return `${(val / 10000).toFixed(2)}万`;
    return val.toLocaleString('zh-CN');
  }

  function formatMoney(mao = 0) {
    const n = Math.max(0, Math.round(mao));
    const y = Math.floor(n / 10);
    const m = n % 10;
    return y && m ? `${y}元${m}毛` : y ? `${y}元` : `${m}毛`;
  }

  function compareGrades(a, b) {
    return (BATTLE_GRADES[a]?.rank || 0) - (BATTLE_GRADES[b]?.rank || 0);
  }

  function getNodeGrade(state, nodeId) {
    const g = state?.nodeGrades?.[nodeId];
    return BATTLE_GRADES[g] ? g : null;
  }

  function evaluateBattleGrade(stats = {}) {
    const shotsMax = Math.max(1, Math.round(Number(stats.shotsMax) || 5));
    const shotsLeft = clamp(Math.round(Number(stats.shotsLeft) || 0), 0, shotsMax);
    const shotsUsed = Math.max(1, Math.round(Number(stats.shotsUsed) || Math.max(1, shotsMax - shotsLeft)));
    const sweetHits = Math.max(0, Math.round(Number(stats.sweetHits) || 0));
    const maxSingleFlip = Math.max(0, Math.round(Number(stats.maxSingleFlip) || 0));
    const maxShotDmg = Math.max(0, Math.round(Number(stats.maxShotDmg) || 0));
    const bossMaxHp = Math.max(1, Math.round(Number(stats.bossMaxHp) || 260));
    const risky = !!stats.risky;
    const interruptedCount = Math.max(0, Math.round(Number(stats.interrupted) || 0));
    const hunterUsed = !!stats.hunterUsed;

    let score = 48;
    score += Math.round(clamp(shotsLeft / shotsMax, 0, 1) * 26);
    score += Math.round(clamp(sweetHits / shotsUsed, 0, 1) * 18);
    if (maxSingleFlip >= 3) score += 15;
    else if (maxSingleFlip === 2) score += 8;
    if (maxShotDmg >= bossMaxHp * 0.65) score += 12;
    if (risky) score += 15;
    if (interruptedCount > 0) score += 10;
    if (hunterUsed) score += 8;

    let grade = 'B';
    if (score >= 98) grade = 'S+';
    else if (score >= 80) grade = 'S';
    else if (score >= 62) grade = 'A';

    const meta = BATTLE_GRADES[grade];
    const badges = [];
    const addBadge = (t) => { if (t && !badges.includes(t) && badges.length < 3) badges.push(t); };
    if (risky) addBadge('翻倍挑战');
    if (maxShotDmg >= bossMaxHp * 0.8) addBadge('一掌清场');
    if (maxSingleFlip >= 3) addBadge('连掀三张');
    if (interruptedCount > 0) addBadge('打断蓄力');
    if (sweetHits >= Math.max(1, shotsUsed - 1)) addBadge('精准暴击');
    if (badges.length < 2) addBadge('名将显威');
    if (badges.length < 2) addBadge('干净利落');

    return {
      grade: meta.id,
      rank: meta.rank,
      label: meta.label,
      sub: meta.sub,
      color: meta.color,
      accent: meta.accent,
      score,
      badges
    };
  }

  function recordCardScars(state, cardId, delta = {}) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    entry.scars = sanitizeScars(entry.scars);
    let newBossKill = null;
    const bossName = typeof delta.bossKill === 'string' ? delta.bossKill.trim() : '';
    if (bossName && !entry.scars.bossKills.includes(bossName)) {
      entry.scars.bossKills.push(bossName);
      newBossKill = bossName;
    }
    entry.scars.totalFlips += Math.max(0, Math.round(Number(delta.flips) || 0));
    const dmg = Math.max(0, Math.round(Number(delta.bestDmg) || 0));
    if (dmg > entry.scars.bestDmg) entry.scars.bestDmg = dmg;
    return { cardId, newBossKill, scars: { ...entry.scars } };
  }

  function recordTrophy(state, nodeId, meta = {}) {
    const node = NODE_MAP[nodeId];
    if (!state || !node || node.type === 'shop') return null;
    if (!Array.isArray(state.trophies)) state.trophies = [];
    const existing = state.trophies.find((t) => t && t.nodeId === nodeId);
    const incomingGrade = BATTLE_GRADES[meta.grade] ? meta.grade : 'A';
    if (!existing) {
      const trophy = {
        nodeId: node.id,
        code: node.code,
        rival: node.kid,
        avatarIdx: node.avatarIdx,
        portrait: node.portrait || getRivalPortrait(node.avatarIdx),
        cardId: node.signatureCardId || 'b04_bear',
        grade: incomingGrade,
        risky: !!meta.risky,
        wins: 1,
        beatAt: Date.now()
      };
      state.trophies.push(trophy);
      return { added: true, trophy };
    }
    existing.wins = (existing.wins || 1) + 1;
    existing.risky = existing.risky || !!meta.risky;
    if (compareGrades(incomingGrade, existing.grade) > 0) existing.grade = incomingGrade;
    return { added: false, trophy: existing };
  }

  function getTrophyWall(state) {
    const byNode = new Map((state?.trophies || []).map((t) => [t.nodeId, t]));
    return BATTLE_NODE_ORDER.map((nid, idx) => {
      const node = NODE_MAP[nid];
      const owned = byNode.get(nid);
      return {
        slot: idx,
        code: node.code,
        act: node.act,
        nodeId: node.id,
        rival: node.kid,
        kidTitle: node.kidTitle,
        place: node.place,
        avatarIdx: node.avatarIdx,
        portrait: node.portrait || getRivalPortrait(node.avatarIdx),
        cardId: node.signatureCardId || 'b04_bear',
        defeated: !!owned,
        grade: owned?.grade || null,
        risky: !!owned?.risky,
        wins: owned?.wins || 0
      };
    });
  }

  function getTrophySummary(state) {
    const wall = getTrophyWall(state);
    const defeatedCount = wall.filter((w) => w.defeated).length;
    const sPlusCount = wall.filter((w) => w.defeated && w.grade === 'S+').length;
    return { defeatedCount, total: wall.length, sPlusCount, wall };
  }

  function getCareerRecords(state) {
    return { ...createInitialRecords(), ...(state?.records || {}) };
  }

  function recordAttemptProgress(state, nodeId, pct, dealtDamage = 0) {
    if (!state.bestProgress) state.bestProgress = {};
    if (!state.bestDamageByNode) state.bestDamageByNode = {};
    const cur = clamp(Math.round(Number(pct) || 0), 0, 100);
    const prevBest = state.bestProgress[nodeId] || 0;
    const bestPct = Math.max(prevBest, cur);
    state.bestProgress[nodeId] = bestPct;
    const dmg = Math.max(0, Math.round(Number(dealtDamage) || 0));
    if (dmg > (state.bestDamageByNode[nodeId] || 0)) {
      state.bestDamageByNode[nodeId] = dmg;
    }
    saveState(state);
    return { nodeId, currentPct: cur, prevBest, bestPct, isNewBest: cur > prevBest };
  }

  function recordBattleWin(state, nodeId, opts = {}) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;

    const prevRank = getReputationInfo(state.reputation || 0);
    const prevCrowdCount = computeCrowdCount(state);
    const prevBestStreak = Math.max(0, Number(state.records?.bestStreak) || 0);
    const isFirstClear = !(state.clearedNodes || []).includes(nodeId);
    if (isFirstClear) state.clearedNodes.push(nodeId);

    if (nodeId === 'n1_aman') state.tutorialDone = true;

    state.winCounts[nodeId] = (state.winCounts[nodeId] || 0) + 1;
    state.bestProgress[nodeId] = 100;
    state.bestDamageByNode[nodeId] = Math.max(state.bestDamageByNode[nodeId] || 0, node.bossMaxHp || 260);
    state.lastBattleNodeId = nodeId;
    state.rumorIdx = (state.rumorIdx || 0) + 1;

    // 同幕连战继承 50% 余气
    const endQi = clamp(Number(opts.endQi) || 0, 0, 6);
    state.carryOverQi = Math.floor(endQi * 0.5);

    if (opts.risky && !state.riskyCleared.includes(nodeId)) {
      state.riskyCleared.push(nodeId);
    }

    const repEarned = Math.round((node.rewardRep || 20) * (opts.risky ? 1.5 : 1.0) * (isFirstClear ? 1.0 : 0.4));
    state.reputation = (state.reputation || 0) + repEarned;

    // 解锁新幕 & #19 专精开图工具 & 庆功赠匣
    let unlockedNewAct = 0;
    if (node.unlocksAct && (state.act || 1) < node.unlocksAct) {
      state.act = node.unlocksAct;
      state.actJustUnlocked = node.unlocksAct;
      unlockedNewAct = node.unlocksAct;
      state.carryOverQi = 0; // 跨幕清零余气
    }

    let droppedTool = null;
    if (isFirstClear && node.dropsTool && !state.tools[node.dropsTool]) {
      state.tools[node.dropsTool] = true;
      droppedTool = node.dropsTool;
    }

    let giftedPackId = null;
    if (isFirstClear && node.giftsPack && !isPackPurchased(state, node.giftsPack)) {
      if (!Array.isArray(state.pendingGiftPacks)) state.pendingGiftPacks = [];
      if (!state.pendingGiftPacks.includes(node.giftsPack)) {
        state.pendingGiftPacks.push(node.giftsPack);
      }
      giftedPackId = node.giftsPack;
    }

    let pendingInterludeId = null;
    if (isFirstClear && node.interludeId && !(state.interludesSeen || []).includes(node.interludeId)) {
      pendingInterludeId = node.interludeId;
    }

    // 每次赢局自动刷新小卖部在售的 3 件旧物/改卡贴
    refreshShopStock(state);

    const shotsMax = Math.max(1, Math.round(Number(opts.shotsMax) || node.shots || 5));
    const shotsUsed = Math.max(1, Math.round(Number(opts.shotsUsed) || 1));
    const shotsLeft = clamp(Math.round(Number(opts.shotsLeft) || 0), 0, shotsMax);
    const sweetHits = Math.max(0, Math.round(Number(opts.sweetHits) || 0));
    const maxSingleFlip = Math.max(0, Math.round(Number(opts.maxSingleFlip) || 1));
    const maxShotDmg = Math.max(0, Math.round(Number(opts.maxShotDmg) || 0));
    const flips = Math.max(0, Math.round(Number(opts.flips) || 0));
    const interrupts = Math.max(0, Math.round(Number(opts.interrupts) || 0));

    const gradeInfo = evaluateBattleGrade({
      shotsLeft,
      shotsMax,
      shotsUsed,
      sweetHits,
      maxSingleFlip,
      maxShotDmg,
      bossMaxHp: node.bossMaxHp,
      risky: !!opts.risky,
      interrupted: interrupts,
      hunterUsed: !!opts.hunterUsed
    });

    const prevGrade = getNodeGrade(state, nodeId);
    const isNewBestGrade = !prevGrade || compareGrades(gradeInfo.grade, prevGrade) > 0;
    if (isNewBestGrade) state.nodeGrades[nodeId] = gradeInfo.grade;

    // 破纪录统计
    if (!state.records) state.records = createInitialRecords();
    const rec = state.records;
    const newRecords = [];
    if (maxShotDmg > (rec.bestShotDmg || 0)) {
      rec.bestShotDmg = maxShotDmg;
      newRecords.push('bestShotDmg');
    }
    if (maxSingleFlip > (rec.bestSingleFlip || 0)) {
      rec.bestSingleFlip = maxSingleFlip;
      newRecords.push('bestSingleFlip');
    }
    const nextStreak = (state.pot?.streak || 0) + 1;
    if (nextStreak > prevBestStreak && nextStreak >= 2) {
      rec.bestStreak = nextStreak;
      newRecords.push('bestStreak');
    }
    rec.totalWins = (rec.totalWins || 0) + 1;
    rec.totalFlips = (rec.totalFlips || 0) + flips;
    rec.totalSweetHits = (rec.totalSweetHits || 0) + sweetHits;
    if (gradeInfo.grade === 'S+') rec.totalSPlus = (rec.totalSPlus || 0) + 1;

    if (state.stats) {
      state.stats.totalWins = (state.stats.totalWins || 0) + 1;
      state.stats.totalFlips = (state.stats.totalFlips || 0) + flips;
      state.stats.interrupts = (state.stats.interrupts || 0) + interrupts;
    }

    // 铭刻卡牌战痕
    const primaryCardId = opts.activeCardId || state.handIds?.[0];
    let scarUpdate = null;
    if (opts.cardContributions && typeof opts.cardContributions === 'object') {
      let topId = primaryCardId;
      let topDmg = -1;
      for (const [cid, c] of Object.entries(opts.cardContributions)) {
        if ((c?.totalDmg || 0) > topDmg) { topDmg = c.totalDmg; topId = cid; }
      }
      for (const [cid, c] of Object.entries(opts.cardContributions)) {
        const upd = recordCardScars(state, cid, {
          bossKill: cid === topId ? node.kid : '',
          flips: c.flips || 0,
          bestDmg: c.bestDmg || 0
        });
        if (cid === topId) scarUpdate = upd;
      }
    } else if (primaryCardId) {
      scarUpdate = recordCardScars(state, primaryCardId, {
        bossKill: node.kid,
        flips,
        bestDmg: maxShotDmg
      });
    }

    recordTrophy(state, nodeId, { grade: gradeInfo.grade, risky: !!opts.risky });

    const reputationInfo = getReputationInfo(state.reputation);
    const rankUp = reputationInfo.level > prevRank.level
      ? { fromTitle: prevRank.title, toTitle: reputationInfo.title, badge: reputationInfo.badge, desc: reputationInfo.desc }
      : null;

    state.crowdCount = computeCrowdCount(state, nodeId);
    const crowdDelta = Math.max(0, state.crowdCount - prevCrowdCount);

    const hotComments = host.V4Story?.getHotComments
      ? host.V4Story.getHotComments(nodeId, {
          rival: node.kid,
          grade: gradeInfo.grade,
          risky: !!opts.risky,
          maxShotDmg,
          newRecords
        })
      : [];

    saveState(state);
    return {
      nodeId,
      isFirstClear,
      isFinale: !!node.isFinale,
      repEarned,
      reputationInfo,
      rankUp,
      prevCrowdCount,
      crowdCount: state.crowdCount,
      crowdDelta,
      unlockedNewAct,
      droppedTool,
      giftedPackId,
      pendingInterludeId,
      gradeInfo,
      isNewBestGrade,
      newRecords,
      scarUpdate,
      hotComments
    };
  }

  function recordBattleLoss(state, nodeId, progressPct = 0, dealtDamage = 0) {
    state.lastBattleNodeId = nodeId;
    state.carryOverQi = 0;
    if (state.stats) state.stats.totalLosses = (state.stats.totalLosses || 0) + 1;
    const progress = recordAttemptProgress(state, nodeId, progressPct, dealtDamage);
    const busted = bustPot(state);
    saveState(state);
    return { progress, busted };
  }

  function consumeActUnlockFlag(state) {
    const unlockedAct = Number(state?.actJustUnlocked) || 0;
    if (state) {
      state.actJustUnlocked = 0;
      saveState(state);
    }
    return unlockedAct;
  }

  function getAmbientRumor(state) {
    if (host.V4Story?.getStreetChatter) return host.V4Story.getStreetChatter(state);
    return ACTS[state?.act || 1]?.ambience || '';
  }

  host.V4World = {
    VERSION,
    SAVE_KEY,
    SAVE_VERSION,
    POT_MULTIPLIERS,
    MAX_RELIC_SLOTS,
    HAND_SIZE,
    HAND_LIMIT,
    MAX_PLAY_CARDS,
    BASE_DISCARDS,
    MIN_DECK_SIZE,
    STARTER_BASE_CARDS,
    DEFAULT_BOND_LEVELS,
    GRADE_ORDER,
    BATTLE_GRADES,
    RECORD_LABELS,
    STYLE_META,
    ACTS,
    REPUTATION_RANKS,
    RANKS: REPUTATION_RANKS,
    NODES,
    NODE_MAP,
    BATTLE_NODE_ORDER,
    MAP_PATHS,
    DISTANT_LANDMARKS,
    LANDMARK_MAP,
    FALLBACK_FACTIONS,
    FALLBACK_ROLES,
    FALLBACK_SCROLLS,
    FALLBACK_RELICS,
    FALLBACK_MODS,
    FALLBACK_PACKS,

    getRivalPortrait,
    getFactionMeta,
    getRoleMeta,
    getScrollList,
    getScrollById,
    sanitizeBondLevels,
    buildLineupEntries,
    evaluateCurrentBonds,
    evaluateSelectedCards,
    getPreferredFaction,
    applyScrollUpgrade,
    createInitialState,
    sanitizeState,
    sanitizeDeckIds,
    ensureStarterDeck,
    getActiveDeckIds,
    getCardDeckCount,
    toggleCardInDeck,
    getMaxDiscards,
    loadState,
    saveState,
    resetSave,
    fastForwardOpening,
    consumeActUnlockFlag,

    // 卡册、真名觉醒与整备
    isCardDisguised,
    isCardAwakened,
    getUnawakenedCards,
    getReadyFakes,
    awakenTrueName,
    getCollectionEntry,
    addCardToCollection,
    addCardOrShard,
    equipCardToHand,
    applyModToCard,
    getCardDisplayTitle,

    // 6 包高珍惜拆包经济
    getPackList,
    getPackById,
    isPackPurchased,
    getShopCounterPacks,
    checkPackAvailability,
    markPackPurchased,

    // 5 槽左加右乘压桌旧物 & 小卖部货架 & #5 三选一 & #19 工具彩蛋
    getRelicList,
    getModList,
    getRelicById,
    getModById,
    refreshShopStock,
    addRelicToTray,
    moveRelic,
    sellRelic,
    rollDraftChoices,
    applyDraftChoice,
    openYardIronLid,
    openShopIronBox,

    // #2 连胜浮动彩池
    getPotMultiplier,
    addWinToPot,
    bankPot,
    bustPot,

    // 世界节点、围观、评级与胜负结算
    isNodeUnlocked,
    getRecommendedNodeId,
    getNodeStatus,
    getAllNodeStatuses,
    getReputationInfo,
    getAmbientRumor,
    computeCrowdCount,
    getCrowdCount,
    formatCrowdCount,
    formatBigNumber,
    formatMoney,
    buildBattleConfig,
    getBattlePreview,
    evaluateBattleGrade,
    getNodeGrade,
    getCareerRecords,
    recordCardScars,
    recordTrophy,
    getTrophyWall,
    getTrophySummary,
    recordAttemptProgress,
    recordBattleWin,
    recordBattleLoss
  };
})(globalThis);
