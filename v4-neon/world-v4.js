/* 《这卡我炸定了》v8.0.0 · 万古真名 · 梧桐拟音
 * 世界状态机、5 卡上阵席 × 阵营/定位双维羁绊、6 卷兵书策论等级成长、
 * 四幕 12 战真实缩放地图、6 包智能阵营倾向高珍惜盲包、18 张华夏蒙尘卡真名觉醒、
 * 5 槽左加右乘传世信物、幕间烟火小憩与老院隐藏秘宝
 * 挂载：window.V4World / globalThis.V4World
 */
(function (host) {
  'use strict';

  const VERSION = '8.0.0';
  const SAVE_KEY = 'zk.v70.p5.save';
  const SAVE_VERSION = 7;

  // #2 连胜浮动彩池滚雪球倍率（契约锁死：×1.0 → ×1.5 → ×2.2 → ×3.2）
  const POT_MULTIPLIERS = [1.0, 1.5, 2.2, 3.2];
  const MAX_RELIC_SLOTS = 5;
  const HAND_SIZE = 5;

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
    'S+': { id: 'S+', rank: 4, label: '炸穿神掌', sub: '神掌绝响 · 满堂喝彩', color: '#ffd43b', accent: '#e60012' },
    'S':  { id: 'S',  rank: 3, label: '绝杀破阵', sub: '势如破竹 · 干净利落', color: '#ff5533', accent: '#e60012' },
    'A':  { id: 'A',  rank: 2, label: '名震四座', sub: '掀翻全场 · 街坊叫好', color: '#3ce8d5', accent: '#12151c' },
    'B':  { id: 'B',  rank: 1, label: '稳健过关', sub: '稳扎稳打 · 拿下此局', color: '#cfd6e2', accent: '#232834' }
  };

  const RECORD_LABELS = {
    bestShotDmg:    { key: 'bestShotDmg',    label: '单拍最高伤害', unit: '' },
    bestSingleFlip: { key: 'bestSingleFlip', label: '单拍最多连掀', unit: '张' },
    bestStreak:     { key: 'bestStreak',     label: '最长连胜彩池', unit: '连' },
    totalSPlus:     { key: 'totalSPlus',     label: 'S+ 炸穿神掌',  unit: '次' }
  };

  const STYLE_META = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', unlockText: '拍翘边灌风掀纸卡' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', unlockText: '贴地铲底破覆膜吸力' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', unlockText: '单点重砸撬起厚卡叠阵' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', unlockText: '甩卡留场双桩弹射共鸣' }
  };

  /* ==================== 契约兜底：五大阵营、四大定位、6卷兵书策论、12件传世信物与6种改卡贴 ==================== */
  const FALLBACK_FACTIONS = {
    beast:    { id: 'beast',    name: '山野凡兽', short: '兽',   color: '#7EEADA', perk: '起步兽群协同：2~5兽提供稳健起手底分与倍率' },
    sanguo:   { id: 'sanguo',   name: '三国群雄', short: '三国', color: '#FF4D3A', perk: '借风扩扇 & 翘边连掀：拱掌扇面+18%~32%，风尾流易掀邻卡' },
    chuhan:   { id: 'chuhan',   name: '楚汉风云', short: '楚汉', color: '#B87CFF', perk: '穿透回气 & 背水狂乘：穿透动量升至88%，3人每掀1张回+0.25气' },
    junhun:   { id: 'junhun',   name: '铁血军魂', short: '军魂', color: '#FFB830', perk: '破厚碎甲 & 震波连弹：扣角撬厚卡+6°，3人重撞震翘周围邻卡+8°' },
    shenming: { id: 'shenming', name: '华夏诸神', short: '真神', color: '#FFD43B', isWildFaction: true, perk: '神佑大夏：自动百搭计入人数最多的华夏历史阵营，敌阵吸力-25%' }
  };

  const FALLBACK_ROLES = {
    vanguard:   { id: 'vanguard',   name: '猛将', short: '猛', color: '#FF6B4A', desc: '重撞破甲先锋' },
    strategist: { id: 'strategist', name: '谋圣', short: '谋', color: '#3CE8D5', desc: '借风扩窗控场' },
    raider:     { id: 'raider',     name: '奇袭', short: '奇', color: '#B87CFF', desc: '穿透快攻回气' },
    treasure:   { id: 'treasure',   name: '灵宝', short: '宝', color: '#FFD43B', desc: '传世仙器百搭共鸣' }
  };

  const FALLBACK_SCROLLS = [
    { id: 'sc_beast',   name: '《山海百兽谱》', price: 6,  unlockAct: 1, targetKey: 'beast',      targetLabel: '山野凡兽',          addChips: 35,  addMult: 1.5, color: '#7EEADA', desc: '【山野凡兽】羁绊 Lv +1（永久起手 +35 底分 · +1.5 倍率）' },
    { id: 'sc_sanguo',  name: '《武侯八阵图》', price: 12, unlockAct: 1, targetKey: 'sanguo',     targetLabel: '三国群雄',          addChips: 65,  addMult: 2.8, color: '#FF4D3A', desc: '【三国群雄】羁绊 Lv +1（永久起手 +65 底分 · +2.8 倍率）' },
    { id: 'sc_chuhan',  name: '《淮阴兵仙策》', price: 12, unlockAct: 1, targetKey: 'chuhan',     targetLabel: '楚汉风云',          addChips: 65,  addMult: 2.8, color: '#B87CFF', desc: '【楚汉风云】羁绊 Lv +1（永久起手 +65 底分 · +2.8 倍率）' },
    { id: 'sc_junhun',  name: '《太公六韬卷》', price: 12, unlockAct: 1, targetKey: 'junhun',     targetLabel: '铁血军魂',          addChips: 65,  addMult: 2.8, color: '#FFB830', desc: '【铁血军魂】羁绊 Lv +1（永久起手 +65 底分 · +2.8 倍率）' },
    { id: 'sc_role',    name: '《百战奇略》',   price: 15, unlockAct: 1, targetKey: 'role',       targetLabel: '猛将/谋圣/奇袭',    addChips: 50,  addMult: 2.2, color: '#3CE8D5', desc: '【猛将 / 谋圣 / 奇袭】定位羁绊全员 Lv +1（+50 底分 · +2.2 倍率）' },
    { id: 'sc_destiny', name: '《九州封神榜》', price: 30, unlockAct: 3, targetKey: 'all_huaxia', targetLabel: '全华夏阵营与真神', addChips: 100, addMult: 4.0, color: '#FFD43B', desc: '全华夏阵营与真神羁绊全员 Lv +1（+100 底分 · +4.0 倍率）！' }
  ];

  const FALLBACK_RELICS = [
    { id: 'j01_taoyuan',  name: '桃园结义盏', short: '桃园盏', rarity: '普通', price: 8,  unlockAct: 1, kind: 'add',   faction: 'sanguo',   color: '#FF4D3A', tag: '+加区·三国', desc: '每有 1 位【三国】上阵 +3.5 倍率（满 3 三国再 +70 底分）' },
    { id: 'j02_pojun',    name: '破釜沉舟鼎', short: '破釜鼎', rarity: '普通', price: 8,  unlockAct: 1, kind: 'add',   faction: 'chuhan',   color: '#B87CFF', tag: '+加区·楚汉', desc: '每有 1 位【楚汉】上阵 +3.5 倍率（每耗 1 拍再 +2.0 倍率）' },
    { id: 'j03_hubao',    name: '玄甲虎贲符', short: '虎贲符', rarity: '普通', price: 10, unlockAct: 1, kind: 'add',   faction: 'junhun',   role: 'vanguard', color: '#FFB830', tag: '+加区·军猛', desc: '每有 1 位【军魂】或【猛将】上阵 +35 底分 & +2.5 倍率' },
    { id: 'j04_jinnang',  name: '卧龙锦囊',   short: '锦囊',   rarity: '普通', price: 10, unlockAct: 1, kind: 'add',   role: 'strategist',  color: '#3CE8D5', tag: '+加区·谋圣', desc: '每有 1 位【谋圣】上阵，巧劲窗扩宽 25% 且 +4.5 倍率' },
    { id: 'j05_langqi',   name: '冠军狼头旗', short: '狼头旗', rarity: '精良', price: 15, unlockAct: 1, kind: 'add',   role: 'raider',      color: '#78F5A3', tag: '+加区·奇袭', desc: '每有 1 位【奇袭】上阵，掀卡回 +0.3格气 且 +4.0 倍率' },
    { id: 'j06_abacus',   name: '沈婆婆算盘', short: '老算盘', rarity: '精良', price: 18, unlockAct: 2, kind: 'add',                        color: '#FFD43B', tag: '+加区·彩池', desc: '未揣兜的连胜彩池每有 5毛 转化为 +2.5 倍率（上限 +65）' },
    { id: 'j07_beads',    name: '鲁班铁算珠', short: '铁算珠', rarity: '稀有', price: 22, unlockAct: 2, kind: 'add',                        color: '#FFB830', tag: '+加区·转倍', desc: '结算到本槽时，当前累计每满 120 底分 自动转 +3.0 倍率' },
    { id: 'j08_dongfeng', name: '赤壁东风令', short: '东风令', rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'sanguo',   color: '#FF4D3A', tag: '×乘区·三国', desc: '激活【三国 ≥2】独立乘 ×1.95（【三国 ≥3】且掀翻翘边卡飙至 ×2.65）！' },
    { id: 'j09_beishui',  name: '兵仙背水印', short: '背水印', rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'chuhan',   color: '#B87CFF', tag: '×乘区·楚汉', desc: '激活【楚汉 ≥2】独立乘 ×1.95（剩 ≤2 拍或豪赌局飙至 ×2.75）！' },
    { id: 'j10_jingu',    name: '武穆破阵鼓', short: '破阵鼓', rarity: '稀有', price: 24, unlockAct: 2, kind: 'xmult', faction: 'junhun',   role: 'vanguard', color: '#FFB830', tag: '×乘区·军猛', desc: '激活【军魂 ≥2】或【猛将 ≥3】独立乘 ×2.25！' },
    { id: 'j11_yuxi',     name: '传国玉玺角', short: '传国玺', rarity: '秘藏', price: 35, unlockAct: 3, kind: 'xmult', artSrc: 'assets/relic-yuxi.webp', color: '#FFD43B', tag: '×乘区·兵书', desc: '主羁绊每有 1 级（Lv），独立乘 ×(1.25 + 0.35 × Lv)（Lv.5 达 ×3.00）！' },
    { id: 'j12_jiuzhou',  name: '镇国九州鼎', short: '九州鼎', rarity: '传世', price: 40, unlockAct: 3, kind: 'xmult',                      color: '#FFD43B', tag: '×乘区·双羁', desc: '10秒猎人延至 12秒；同时激活「阵营 + 定位」双羁绊时独立乘 ×2.50！' }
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
    { id: 'swallow_fold',  name: '折燕尾角',   short: '燕尾', price: 4, school: 'wind', color: '#3CE8D5', desc: '进风门槛降5°，+12 底劲，风反应 +1.0 倍率' },
    { id: 'kerosene_coat', name: '刷煤油膜',   short: '煤油', price: 5, school: 'fire', color: '#FF5533', desc: '落掌自动铺油斑并引爆，+12 底劲，火反应 +1.0 倍率' },
    { id: 'copper_wire',   name: '绕细铜丝',   short: '铜丝', price: 5, school: 'volt', color: '#B87CFF', desc: '触水拉满全洼电网震翘+16°，+15 底劲，雷反应 +1.0 倍率' },
    { id: 'iron_plate',    name: '背贴铁片',   short: '铁片', price: 6, school: 'iron', color: '#FFB830', desc: '质量×1.55、撬边+7°、留场接力2次，+15 底劲 & +1.0 倍率' },
    { id: 'talc_powder',   name: '抹滑石粉',   short: '滑粉', price: 5, school: 'wind', color: '#84F5BE', desc: '摩擦降55%、斜切初速+35%，撞井沿无损反弹每次 +25 底劲' },
    { id: 'gold_medal',    name: '贴烫金奖章', short: '奖章', price: 8, school: 'iron', color: '#FFD43B', desc: '完美巧劲或清台终结时独立乘 ×1.30 并爆 +3毛 进彩池' }
  ];

  const FALLBACK_PACKS = [
    {
      id: 'pack1_coop',
      name: '合买灵砂包',
      sub: '第 1 包 · 5 张凑满初始 5 席',
      count: 5,
      price: 0,
      priceText: '合买剧情',
      unlockAct: 1,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-basic.webp',
      fixedCards: ['b01_sparrow', 'b02_turtle', 'b03_frog', 'b04_bear', 'h13_zhuge'],
      desc: '阿满拉你合拆的 5 张装启蒙包 · 4 张基础兽卡 + 1 位华夏阵营开山导师'
    },
    {
      id: 'pack2_yard',
      name: '老院珍藏包',
      sub: '第 2 包 · 限购 1/1 阵营倾向包',
      count: 3,
      price: 15,
      priceText: '1元5毛',
      unlockAct: 1,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-basic.webp',
      fixedCards: ['h14_guanyu', 'h27_zhaoyun', 'b05_fox'],
      desc: '沈婆婆铁盒珍藏 · 智能倾向抽出你当前主阵营同袍名将，一举凑出 2~3 同阵营羁绊！'
    },
    {
      id: 'pack3_street',
      name: '街区火漆包',
      sub: '第 3 包 · 限购 1/1 无双统帅包',
      count: 3,
      price: 30,
      priceText: '3元',
      unlockAct: 2,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-foil.webp',
      fixedCards: ['h18_lvbu', 'h16_hanxin', 'b08_ape'],
      desc: '青藤街鉴卡铺火漆盲包 · 必出契合你主阵营的 ⑥UR 千古无双统帅 + 未拥有人杰！'
    },
    {
      id: 'pack4_curio',
      name: '馆主奇物匣',
      sub: '第 4 包 · 街区王庆功百搭匣',
      count: 3,
      price: 0,
      priceText: '首通赠礼',
      unlockAct: 2,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-foil.webp',
      fixedCards: ['h19_chitu', 'h20_bajiao', 'h17_xiangyu'],
      desc: '击败少年宫馆主陆峥唯一庆功礼 · 必出 2 件可凑阵营人数的 ⑦MR 传世灵宝 + 1 位 ⑥UR 人杰！'
    },
    {
      id: 'pack5_prov',
      name: '省赛黑金包',
      sub: '第 5 包 · 限购 1/1 满编决胜包',
      count: 3,
      price: 60,
      priceText: '6元',
      unlockAct: 3,
      shopListed: true,
      maxPurchases: 1,
      artSrc: 'assets/pack-v5-mecha.webp',
      fixedCards: ['h21_fenghuo', 'h22_bagua', 'b12_goldlion'],
      desc: '江城省赛特供黑金封包 · 补齐你主阵营满编人杰 + 未拥有 ⑦MR 仙家灵宝 + 黄金战狮！'
    },
    {
      id: 'pack6_destiny',
      name: '大夏国运神匣',
      sub: '第 6 包 · 唯一 ⑧SSR 神佑百搭孤匣',
      count: 4,
      price: 0,
      priceText: '国运开启',
      unlockAct: 4,
      shopListed: false,
      maxPurchases: 1,
      artSrc: 'assets/pack-v6-destiny.webp',
      fixedCards: ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'],
      desc: '全游唯一产出 4 位 ⑧SSR 华夏诸神（神佑大夏：百搭统领任意华夏历史阵营）！'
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
      ambience: '放学夕阳洒满红砖老院，没人认得出你手里那张古装书生画是谁。'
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
      ambience: '老小区缩至左下角，整条青藤街都在疯传老院杀出的无字古画牌手！'
    },
    3: {
      id: 3,
      key: 'act3',
      name: '江城省市赛馆',
      scaleLabel: '30km 视野',
      sub: '第三幕 · 跨江大桥 → 世家卡盟 → 万人省体',
      zoom: 1.16,
      focusX: 0.54,
      focusY: 0.30,
      ambience: '跨过江城大桥，华夏历史名将与千古无双人杰即将横扫人间省赛！'
    },
    4: {
      id: 4,
      key: 'act4',
      name: '云端国运天擂',
      scaleLabel: '苍穹视野',
      sub: '第四幕 · 6,200万全球直播 · 国运封神战',
      zoom: 1.0,
      focusX: 0.50,
      focusY: 0.46,
      ambience: '万界裂隙高悬苍穹，6,200 万全球观众瞩目，唯华夏真神可镇压诸神！'
    }
  };

  /* ==================== 7 阶声望头衔与直播围观热度 ==================== */
  const REPUTATION_RANKS = [
    { level: 0, min: 0,   title: '井盖穿越客', badge: '初识灵砂', crowdMin: 5,        crowdLabel: '院口5人围观',   desc: '刚来这方平行世界三天，整座梧桐院只有你认得那张《摇扇村夫》画的是卧龙诸葛亮。' },
    { level: 1, min: 18,  title: '老院破标手', badge: '名将初鸣', crowdMin: 18,       crowdLabel: '三号楼围满',    desc: '旧井盖上一声卧龙真名震懵阿满，连三号楼石头都抱来厚字典堵在树荫下要见识！' },
    { level: 2, min: 45,  title: '梧桐大当家', badge: '制霸老院', crowdMin: 120,      crowdLabel: '百人篮球场',    desc: '傍晚篮球场赢下大姐头夏燃，揣着她送的磁石扳手，昂首迈出梧桐老院北门！' },
    { level: 3, min: 110, title: '青藤街区王', badge: '无双统帅', crowdMin: 450,      crowdLabel: '少年宫450看台', desc: '文具街白砚老先生手抖叹服、少年宫陆峥馆主赠匣相送，整条青藤街都在传你的古画名将！' },
    { level: 4, min: 220, title: '江城省赛黑马', badge: '霸王碎镜', crowdMin: 8500,   crowdLabel: '全城8500热议',  desc: '一掌掀翻世家少爷周煌的四头黄金战狮，从江滩暗庄一路杀进万人省体总决赛！' },
    { level: 5, min: 360, title: '人间联赛总冠', badge: '国运主将', crowdMin: 28000,  crowdLabel: '省体2.8万欢呼', desc: '凭历朝千古将相登顶省体总擂，从总队长秦岳手中郑重接过大夏出征战旗！' },
    { level: 6, min: 520, title: '大夏护国神主', badge: '万古真名', crowdMin: 62000000, crowdLabel: '6200万全球直播', desc: '九天云擂之上唤出沉睡千年的华夏远古真神，定鼎百年国运，傍晚背着旧书包荣归梧桐院！' }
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

  /* ==================== 四幕 12 战 + 沈婆婆小卖部 固定节点契约 ==================== */
  const NODES = [
    // ---------- Act 1 · 梧桐老小区 (200m 视野) ----------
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
      stageName: '翘边灌风 · 真名首秀',
      kid: '阿满',
      kidTitle: '蹲井盖的竹马发小',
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
      unlockRewardText: '掌握翘边灌风 × 呼唤真名 × 猎人时刻连拍',
      intro: '阿满憋着笑晃了晃手里的《重甲铁熊》：「攥张灰扑扑的摇扇村夫？蹲好喽，我手把手教你咋拍翘边！」',
      clearedLine: '阿满揉着眼直咽口水：「哥，三号楼石头听说你旧画炸金光，抱着厚字典堵在树荫下啦！」',
      shortcutHint: '按住下半屏拉线瞄准纸卡翘边灌风，点选古装书生唤出真名，一掌掀翻铁熊！'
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
      place: '梧桐老小区 · 沈婆婆小卖部',
      stageName: '限购珍藏包 · 传世旧物盘',
      kid: '沈婆婆',
      kidTitle: '红白雨棚守店老人',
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
      unlockRewardText: '限购珍藏盲包 · 古兵书策论 · 传世信物竹盘',
      intro: '沈婆婆拿绒布擦着玻璃柜台：「铁盒里压箱底的盲包全院独一份，攒够零花钱再来慢点撕！」',
      clearedLine: '沈婆婆眯眼笑：「竹盘里的老物件讲先后，垫底劲的摆左边，压轴翻番的重器压右边！」',
      shortcutHint: '每款珍藏盲包全流程限购 1 包，张张不重样，优先开出同路数老将！'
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
      stageName: '厚卡叠压阵',
      kid: '石头',
      kidTitle: '三号楼厚卡小霸王',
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
      lockHint: '先在 1-1 旧井盖赢下发小阿满',
      unlockRewardText: '攒够 1元5毛 可回小卖部买【老院珍藏包】！',
      intro: '石头拿新华字典压平卡角堵在树荫下：「听说你那张书生画邪门？掀不动我双层厚龟阵就留下！」',
      clearedLine: '石头挠着后脑勺让开道：「服了服了……篮球场夏燃姐刚拍完球，挂牌点名要会会你！」',
      shortcutHint: '厚壳卡贴地沉，先切「扣角」砸出大翘口，再换「拱掌」灌风一锅端！'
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
      stageName: '老院头号牌手战',
      kid: '夏燃',
      kidTitle: '梧桐院大姐头',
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
      lockHint: '先打退 1-2 三号楼堵门的石头',
      unlocksAct: 2,
      dropsTool: 'magnetWrench',
      interludeId: 'interlude_act1_soda',
      unlockRewardText: '获【磁石扳手】(扣角撬边更猛 & 可撬老院重铁井盖) · 解锁青藤老街区！',
      intro: '夏燃单脚踩着篮球场中圈：「全院小孩都趴铁丝网看着呢！接住我这阵风狼，梧桐院头把交椅归你！」',
      clearedLine: '夏燃爽快抛来磁石扳手：「老院北门替你推开啦，去撬院里那口生锈重铁井盖试试，里头有老辈留的宝贝！」',
      shortcutHint: '盯紧红框蓄力阵眼卡，提前掀翻它破招涨气，攒满气势开猎人时刻一口气清场！'
    },

    // ---------- 第二幕 · 青藤老街区 (2km 视野) ----------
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
      stageName: '跨街护短 · 四角散阵',
      kid: '飞仔',
      kidTitle: '后巷截道混混',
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
      defaultStyle: 'throw',
      requiresNodes: ['n1_xiaran'],
      lockHint: '先在 1-3 篮球场赢下夏燃踏出老小区',
      unlockRewardText: '夺回小豆豆被抢的卡 · 小卖部上架【街区火漆包(3元)】',
      intro: '飞仔掂着抢来的卡袋歪嘴笑：「梧桐院来的土包子也敢替小孩出头？四角隔这么远，看你咋一掌拍两张！」',
      clearedLine: '飞仔双手把卡袋奉还小豆豆：「大哥手劲太猛了！文具街白砚老先生刚托人给您递了火漆帖！」',
      shortcutHint: '四角散阵够不着？切「飞卡」甩张卡留在场上当跳板，下一掌擦着跳板连弹带炸！'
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
      stageName: '火漆验画 · 双水池膜阵',
      kid: '白砚',
      kidTitle: '青藤街老鉴卡师',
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
      lockHint: '先在 2-1 实验小学后巷替小豆豆教训飞仔',
      unlockRewardText: '折服老街鉴卡师 · 引出少年宫馆主决战请柬',
      intro: '白砚扶正铜框放大镜：「无字旧画也敢上台面？老夫两汪水洼吸死亮膜卡，蛮力拱掌连边都吹不起！」',
      clearedLine: '白砚镜片起了一层白雾，声音发颤：「同朝将相气脉相连……原来是一整部失传古谱被拆散当废画卖了！」',
      shortcutHint: '亮膜卡沾水吸地极紧，切「斜切」贴地铲底，或派雷系名将入水通电一串全掀！'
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
      stageName: '老街区代表决胜战',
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
      lockHint: '先在 2-2 文具街鉴卡铺折服白砚',
      unlocksAct: 3,
      dropsTool: 'voltCutter',
      giftsPack: 'pack4_curio',
      interludeId: 'interlude_act2_bbq',
      unlockRewardText: '首通获赠【馆主奇物匣】+【紫电裁卡刀】· 跨江进军省赛馆！',
      intro: '陆峥站在少年宫圆顶擂台中央：「左水右油玄铁巨犀镇阵，赢下这一局，青藤街代表席位与馆藏奇物匣归你！」',
      clearedLine: '陆峥双手奉上奇物木匣：「好一派千古将相风骨！跨过江城大桥，替老街去省赛挫挫那些世家的锐气！」',
      shortcutHint: '竹盘老物件按先垫底、后翻番摆顺，凑齐同朝将相借劲，开猎人时刻一举破擂！'
    },

    // ---------- 第三幕 · 江城省市赛馆 (30km 视野) ----------
    {
      id: 'n3_zhouhuang',
      act: 3,
      orderIdx: 7,
      code: '3-1',
      type: 'battle',
      triggerTag: '打脸!',
      name: '省城世家卡盟',
      shortName: '3-1 周煌',
      place: '江城省市赛馆 · 省城世家卡盟',
      stageName: '四金狮看脸门面阵',
      kid: '周煌',
      kidTitle: '省城世家少爷',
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
      lockHint: '先在 2-3 少年宫赢下馆主陆峥晋级省赛',
      unlockRewardText: '一掌震碎世家傲慢 · 小卖部上架【省赛黑金包(6元)】',
      intro: '周煌夹着支票轻蔑冷笑：「五百块买你那张重瞳旧画当垫脚石！不卖？四头黄金战狮直接把你碾出省城！」',
      clearedLine: '周煌捂着裂开一道缝的金丝眼镜倒退半步：「不可能……区区无字旧画，哪来这等盖世霸王？！」',
      shortcutHint: '猛将重掌专破四狮厚甲，名将配齐专属神驹灵宝更能激发出惊天动地的典故威势！'
    },
    {
      id: 'n3_yexiao',
      act: 3,
      orderIdx: 8,
      code: '3-2',
      type: 'battle',
      triggerTag: '高倍擂!',
      name: '地下黑金改装擂',
      shortName: '3-2 夜枭',
      place: '江城省市赛馆 · 地下黑金改装擂',
      stageName: '省决赛前夜暗庄局',
      kid: '夜枭',
      kidTitle: '江滩暗庄擂主',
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
      lockHint: '先在 3-1 击溃省城世家少爷周煌',
      unlockRewardText: '赢取丰厚赏金 · 备齐【省赛黑金包】与满盘传世信物！',
      intro: '夜枭压低帽檐将黑金筹码推上井盖：「省决赛前夜敢闯江滩暗庄？水雷火油双杀阵，输了连胜彩池全留下！」',
      clearedLine: '夜枭摘下礼帽将满盘筹码推向你：「将星满堂、灵宝护身……明天的万人省体总冠军，我押你赢！」',
      shortcutHint: '竹盘右边摆上翻番重器（东风令、背水印、破阵鼓或玉玺角），引爆油火电弧单掌破十万！'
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
      place: '江城省市赛馆 · 万人省体总擂',
      stageName: '人间赛场总冠军战',
      kid: '秦岳',
      kidTitle: '大夏省队总队长',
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
      lockHint: '先闯过 3-2 地下黑金改装擂夜枭',
      unlocksAct: 4,
      interludeId: 'interlude_act3_tangyuan',
      unlockRewardText: '登顶人间总冠军 · 接过大夏出征战旗 · 踏上【云端国运天擂】！',
      intro: '秦岳手擎大夏出征战旗立于万人看台前：「两万八千人看着！用你的华夏名将堂堂正正赢下我，接过这面国运大旗！」',
      clearedLine: '秦岳双手郑重将战旗交到你掌心：「人间赛场已无敌手——去九天云端，让外域诸神听听华夏的名字！」',
      shortcutHint: '读透古兵书厚植阵营底气，排好竹盘重器与同朝满编将相，猎人时刻十秒轰穿总擂！'
    },

    // ---------- 第四幕 · 云端国运天擂 (苍穹视野 · 6,200万全球直播) ----------
    {
      id: 'n4_yamata',
      act: 4,
      orderIdx: 10,
      code: '4-1',
      type: 'battle',
      triggerTag: '国运匣!',
      name: '东瀛黑潮神擂',
      shortName: '4-1 八岐使',
      place: '云端国运天擂 · 东瀛黑潮神擂',
      stageName: '神匣解封 · 真神首战',
      kid: '八岐神使',
      kidTitle: '东瀛黑潮神使',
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
      lockHint: '先在 3-3 万人省体总擂夺冠接过国运战旗',
      triggersDestinyBox: true,
      unlockRewardText: '当场开启【大夏国运神匣】· 四位华夏远古真神齐聚降世！',
      intro: '八岐神使立于黑云之上狂笑：「大夏只有凡人古将，哪来远古真神？在八首黑潮里连同国运一起沉没吧！」',
      clearedLine: '八岐神使瘫跪在崩裂的云擂边：「齐天大圣……三坛海会大神……大夏神明竟一直藏在那些无字古画里？！」',
      shortcutHint: '华夏远古真神降世自动统领场上同朝将士，人神合阵配仙家灵宝，一掌横扫黑潮！'
    },
    {
      id: 'n4_anubis',
      act: 4,
      orderIdx: 11,
      code: '4-2',
      type: 'battle',
      triggerTag: '神域战!',
      name: '沙漠方尖神擂',
      shortName: '4-2 冥神使',
      place: '云端国运天擂 · 沙漠方尖神擂',
      stageName: '黄金方尖三叠神阵',
      kid: '冥神祭司',
      kidTitle: '荒漠冥域神官',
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
      lockHint: '先在 4-1 东瀛黑潮神擂镇压八岐神使',
      unlockRewardText: '轰碎荒漠黄金方尖阵 · 挺进苍穹至高决胜擂！',
      intro: '冥神祭司高举黄金权杖：「三层黄金方尖神阵重若泰山，凭你们东方神明也想一掌掀动？」',
      clearedLine: '冥神祭司手中权杖寸寸碎裂：「法天象地、战意冲霄……东方古老神系竟不可力敌！」',
      shortcutHint: '真神重掌无惧三层叠压，先用扣角震松黄金方尖塔，再携满堂将神一击荡平！'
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
      name: '苍穹至高神擂',
      shortName: '4-3 雷主神',
      place: '云端国运天擂 · 苍穹至高神擂',
      stageName: '大夏百年国运终局战',
      kid: '雷霆主神使',
      kidTitle: '苍穹至高主神使',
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
      lockHint: '先在 4-2 沙漠方尖神擂击溃冥神祭司',
      unlockRewardText: '一掌轰穿漫天雷域 · 定鼎大夏百年国运，傍晚荣归梧桐院！',
      intro: '雷霆主神使俯瞰万丈云海：「全球六千两百万人屏息见证！接下这漫天雷域终阵，定你大夏百年兴衰！」',
      clearedLine: '漫天黑云被金红掌风一扫而空——沉睡千年的华夏真名响彻寰宇，大夏百年国运自此稳如磐石！',
      shortcutHint: '人神合阵集齐同朝名将与华夏真神，竹盘传世重器火力全开，轰出定鼎苍穹的终局一掌！'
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

  /* ==================== 12 战 2.5D 物理靶阵蓝图（桌面算翻面力矩，头顶扛总气血 HP） ==================== */
  const BATTLE_BLUEPRINTS = {
    n1_aman: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '阿满：「看见前排卡翘起来的角没？按住下半屏拉线瞄着翘边灌风！」',
      introRisky: '阿满：「豪赌少 1 拍多押一头铁熊？赢了赏金翻倍归你！」',
      winSafe: '阿满蹲在井盖边目瞪口呆：「灰扑扑的摇扇村夫，真让你喊出千古名将啦？！」',
      winRisky: '豪赌少一拍照样清台掀穿，阿满蹲在井盖边彻底服气！',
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
      introSafe: '石头：「两层硬壳岩龟与重甲铁熊叠阵，看你那书生吹不吹得动！」',
      introRisky: '石头：「豪赌少 1 拍加一头铁熊压阵，输了别哭！」',
      winSafe: '扣角撬边接借东风一掌轰散叠阵，石头抱头认栽！',
      winRisky: '豪赌硬破三厚卡叠阵，三号楼小孩全看呆了！',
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
      enemyMove: { move: 'press', turns: 2, name: '疾风压阵', desc: '2 拍后压平全场翘角！' },
      introSafe: '夏燃：「水洼油斑六卡全阵！先破我红框风狼阵眼试试！」',
      introRisky: '夏燃：「老院王座战敢选豪赌 3 倍赏金？少 1 拍接招！」',
      winSafe: '全院百人欢呼！夏燃抛来【磁石扳手】，推开北门放大进青藤街区！',
      winRisky: '豪赌 3 倍赏金绝杀老院王座，一战封神梧桐院！',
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
      enemyMove: { move: 'oil', turns: 2, name: '泼油滑阵', desc: '2 拍后泼洒煤油打滑！' },
      introSafe: '飞仔：「四角散阵隔得老远，看你怎么一拍打两张！」',
      introRisky: '飞仔：「豪赌少 1 拍加暴猿镇中，赢了卡和钱全归你！」',
      winSafe: '名将破阵连掀四角，飞仔乖乖双手奉还小豆豆的卡！',
      winRisky: '豪赌串穿后巷散阵，小学后门两百学生鼓掌叫好！',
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
      enemyMove: { move: 'wet', turns: 2, name: '双池覆水', desc: '2 拍后浇湿全场锁死吸力！' },
      introSafe: '白砚：「双水池真空吸死紫电飞龙，蛮力拱掌休想吹动分毫！」',
      introRisky: '白砚：「豪赌验真金！中轴加玄铁巨犀再少 1 拍！」',
      winSafe: '白砚手抖摔落放大镜，惊叹华夏古画皆是失传无双人杰！',
      winRisky: '豪赌一击电穿双水池，整条文具街轰动膜拜！',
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
      enemyMove: { move: 'press', turns: 2, name: '巨犀镇岳', desc: '双阵眼压角与厚甲加固！' },
      introSafe: '陆峥：「水油双阵眼·玄铁巨犀镇中宫！拿出你那无双古将的真本事！」',
      introRisky: '陆峥：「街区王决战敢押 3 倍豪赌？少 1 拍定胜负！」',
      winSafe: '少年宫四百看台掌声雷动！获赠【第4包·馆主奇物匣】与【紫电裁卡刀】！',
      winRisky: '豪赌 3 倍赏金横扫少年宫主擂，跨江进军江城省赛！',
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
      enemyMove: { move: 'armor', turns: 2, name: '金狮狂吼', desc: '2 拍后四金狮重甲加固！' },
      introSafe: '周煌冷笑拍桌：「睁大眼看清楚——整整四头黄金战狮，世家满配重阵！」',
      introRisky: '周煌：「还敢豪赌少 1 拍？输了把你手里所有古画卡全留下！」',
      winSafe: '霸王神威一掌掀飞四头黄金战狮，周煌的金丝眼镜当场裂开一道缝！',
      winRisky: '豪赌狂赚 13元7毛，周煌在省城卡盟门口丢尽脸面！',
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
      enemyMove: { move: 'wind', turns: 2, name: '黑金诡风', desc: '2 拍后旋风移位压角！' },
      introSafe: '夜枭：「水雷左池、火油右池，地下黑金改装阵专吞连胜彩池！」',
      introRisky: '夜枭：「押上豪赌盘口少 1 拍，赢了直接买空省赛黑金包！」',
      winSafe: '名将仙宝连环引爆水雷油火，地下赌擂全员起立鼓掌！',
      winRisky: '豪赌爆赚巨额彩池，携满配黑金阵容直指省体总决赛！',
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
      enemyMove: { move: 'press', turns: 2, name: '山岳镇压', desc: '双阵眼压平翘角并加固！' },
      introSafe: '秦岳：「省队最高规格八兽王阵！破我此阵，人间联赛你便是无冕之王！」',
      introRisky: '秦岳：「总决赛敢选 3 倍豪赌？好胆魄，接我全力一战！」',
      winSafe: '万人省体沸腾欢呼！你登顶人间总冠军，接过大夏国运出征旗！',
      winRisky: '豪赌 3 倍绝杀省队总队长，以凡人之巅昂首踏上云端国运天擂！',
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
      enemyMove: { move: 'wet', turns: 2, name: '八岐黑潮', desc: '2 拍后黑潮锁死全场卡面！' },
      introSafe: '八岐神使：「区区刚拆匣的东方古神，破得了我八首黑潮大阵吗？！」',
      introRisky: '八岐神使：「云端神擂还敢豪赌少 1 拍？狂妄至极！」',
      winSafe: '华夏远古真神金红神威贯破黑潮，全球六千两百万观众彻底沸腾！',
      winRisky: '豪赌神掌秒碎八岐黑潮，外域直播间满屏问号与惊惧！',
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
      enemyMove: { move: 'armor', turns: 2, name: '冥金方尖壁', desc: '2 拍后大幅压重三叠神阵！' },
      introSafe: '冥神祭司：「黄金方尖三叠重阵，纵是神明也休想一掌掀翻！」',
      introRisky: '冥神祭司：「赌上国运少 1 拍？黄金冥域将埋葬你的狂傲！」',
      winSafe: '华夏真神携历朝将士一掌轰塌黄金方尖阵，荒漠神域当场崩解！',
      winRisky: '豪赌轰穿冥神三叠重阵，千古真名震撼寰宇！',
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
      enemyMove: { move: 'press', turns: 2, name: '诸神黄昏雷压', desc: '双神座交替雷压与锁膜！' },
      introSafe: '雷霆主神使：「万神雷域已成！让我看看东方古老真神究竟有几分斤两！」',
      introRisky: '雷霆主神使：「终局之战竟敢选三倍豪赌？！接我漫天雷域！」',
      winSafe: '一掌荡平漫天雷域！沉睡千年的华夏真名响彻苍穹，护佑大夏百年国运！',
      winRisky: '豪赌终局神掌荡平诸神雷域，全球六千两百万人起立见证大夏封神！',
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
      riskySummary: `少 1 拍 (${maxShots}拍) · +${extraCards.length}重卡 · 赏金 ×${riskyMult}`,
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

  function createInitialState() {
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
      bestProgress: {},     // 节点历史最佳轰破血量百分比 0~100 (#16 幽灵线)
      bestDamageByNode: {}, // 节点历史最高累计伤害
      selectedNodeId: 'n1_aman',
      collection: [],
      handIds: [],
      activeSlot: 0,
      bondLevels: { ...DEFAULT_BOND_LEVELS },
      scrollsUsed: 0,
      relics: [],           // 上限 5 槽，严格按数组顺序从左到右结算：左加右乘！
      purchasedPacks: [],   // 已拆卡包 ID（全流程仅 6 包，每包限 1 次）
      pendingGiftPacks: [], // 待开启的庆功赠匣 ID
      shopStock: [],        // 小卖部当前在售的 3 件压桌旧物/改卡贴
      tools: {
        magnetWrench: false, // 1-3 夏燃掉落：扣角撬角 +5° & 开老院重铁井盖
        voltCutter: false    // 2-3 陆峥掉落：斜切破膜 +35% & 开小卖部尘封老铁箱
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
        // 严格防偷跑铁锁：未开启国运神匣前，绝不允许存档中出现 h23~h26 四大 SSR 真神
        if (/^h2[3-6]_/.test(e.cardId) && !raw.destinyBoxOpened && act < 4) continue;
        seenCards.add(e.cardId);
        collection.push(makeCollectionEntry(e.cardId, e));
      }
    }

    const ownedSet = new Set(collection.map((e) => e.cardId));
    const validHand = Array.isArray(raw.handIds)
      ? Array.from(new Set(raw.handIds.filter((id) => ownedSet.has(id))))
      : [];
    for (const e of collection) {
      if (validHand.length >= HAND_SIZE) break;
      if (!validHand.includes(e.cardId)) validHand.push(e.cardId);
    }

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

  /* ==================== 跳过开局教学快捷初始化（5卡初始席，支持二周目随机三大阵营导师） ==================== */
  function fastForwardOpening(state, awakenStarter = true, opts = {}) {
    if (!state) return null;
    const mentors = ['h13_zhuge', 'h28_zhangliang', 'h29_mulan'].filter((id) => !host.V4Cards?.CARD_MAP || Boolean(host.V4Cards.CARD_MAP[id]));
    const pickedMentor = opts.randomStarter && mentors.length > 1
      ? mentors[Math.floor(Math.random() * mentors.length)]
      : 'h13_zhuge';
    const starterIds = [pickedMentor, 'b01_sparrow', 'b02_turtle', 'b03_frog', 'b04_bear'];
    for (const cid of starterIds) {
      const isMentor = isCardDisguised(cid);
      addCardToCollection(state, cid, { awakened: isMentor ? !!awakenStarter : true });
      if (isMentor && awakenStarter) {
        const ent = getCollectionEntry(state, cid);
        if (ent) { ent.awakened = true; ent.peelStage = 1; }
      }
    }
    if (!state.purchasedPacks.includes('pack1_coop')) {
      state.purchasedPacks.push('pack1_coop');
    }
    state.handIds = starterIds.slice(0, HAND_SIZE);
    state.activeSlot = 0;
    state.openingDone = true;
    if (awakenStarter) state.tutorialDone = true;
    saveState(state);
    return state;
  }

  /* ==================== 《小丑牌》式 5 卡牌型羁绊评估封装 + 兵书升级仪式 ==================== */
  function buildLineupEntries(state, handIdsOverride) {
    const ids = Array.isArray(handIdsOverride)
      ? handIdsOverride.slice(0, HAND_SIZE)
      : (state?.handIds || []).slice(0, HAND_SIZE);
    return ids.map((cid, slotIdx) => {
      const entry = getCollectionEntry(state, cid);
      const def = host.V4Cards?.CARD_MAP?.[cid] || null;
      const awakened = entry
        ? Boolean(entry.awakened || (entry.peelStage || 0) >= 1)
        : !isCardDisguised(cid);
      return {
        slotIdx,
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

    // 找人数最多的华夏历史阵营（三国/楚汉/军魂）承接百搭真神与百搭灵宝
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
    const suffixMap = { 2: '双星联手', 3: '三杰鼎立', 4: '四方虎贲', 5: '将星满堂' };
    const facMeta = getFactionMeta(primaryFaction);
    const roleMeta = activeRole ? getRoleMeta(activeRole) : null;

    let handTypeTitle = '散兵游勇 · 无羁绊';
    if (primaryFaction === 'shenming' && primaryCount >= 4) {
      handTypeTitle = '华夏诸神 · 万神镇世';
    } else if (primaryCount >= 2) {
      handTypeTitle = `${facMeta.name} · ${suffixMap[Math.min(5, primaryCount)] || '同袍列阵'}`;
    } else if (activeRole && activeRoleCount >= 2) {
      handTypeTitle = `跨代同袍 · ${activeRoleCount}${roleMeta.name}齐出`;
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
        label: `神佑+${wildGods}`,
        count: wildGods,
        level: levels.shenming || 1,
        color: '#FFD43B',
        desc: '⑧SSR 真神百搭统领当前华夏历史阵营'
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
    if (!state || !scrollId) return { ok: false, msg: '无效兵书策论' };
    const sc = getScrollById(scrollId);
    if (!sc) return { ok: false, msg: '未找到兵书定义' };
    state.bondLevels = sanitizeBondLevels(state.bondLevels);

    const rawName = String(sc.name || '兵书策论');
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
      targetLabel = targetLabel || '全华夏阵营与真神';
    } else {
      const key = state.bondLevels[targetKey] !== undefined ? targetKey : 'sanguo';
      upgradedKeys = [key];
      fromLv = state.bondLevels[key] || 1;
      state.bondLevels[key] = fromLv + 1;
      toLv = state.bondLevels[key];
      if (!targetLabel) {
        targetLabel = key === 'role'
          ? '猛将/谋圣/奇袭'
          : (getFactionMeta(key)?.name || key);
      }
    }

    state.scrollsUsed = (state.scrollsUsed || 0) + 1;
    saveState(state);

    const bannerText = `${cleanTitle}生效！【${targetLabel}】Lv.${fromLv} ➔ Lv.${toLv}！（起手 +${addChips}底分 · +${addMult.toFixed(1)}倍率）`;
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

  /* ==================== 卡牌收录、真名觉醒与首发整备 ==================== */
  function getCollectionEntry(state, cardId) {
    return (state?.collection || []).find((e) => e.cardId === cardId) || null;
  }

  function addCardToCollection(state, cardId, opts = {}) {
    if (!state || !cardId) return { added: false, type: 'invalid', entry: null, cardId };
    const existing = getCollectionEntry(state, cardId);
    if (existing) {
      existing.scars = sanitizeScars(existing.scars);
      return { added: false, type: 'exists', entry: existing, cardId };
    }
    const disguised = isCardDisguised(cardId);
    const awakened = disguised ? !!opts.awakened : true;
    const entry = makeCollectionEntry(cardId, { awakened, modId: opts.modId || null });
    state.collection.push(entry);

    // 若首发席未满 4 张，自动装入空槽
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
    const fakeName = def?.fakeName || '无名古画';
    const fakeGrade = def?.fakeGrade || 'N';
    const fakeGradeObj = host.V4Cards?.GRADE_MAP?.[fakeGrade];
    const fakeGradeTag = fakeGradeObj?.rankTag || (fakeGrade === 'R' ? '②R' : '①N');

    const trueGrade = def?.grade || 'HR';
    const trueGradeObj = host.V4Cards?.GRADE_MAP?.[trueGrade];
    const gradeTag = trueGradeObj ? `${trueGradeObj.rankTag || trueGrade} ${trueGradeObj.title || ''}`.trim() : trueGrade;
    const trueTitle = def?.trueTitle || def?.name || cardId;
    const storyQuote = host.V4Story?.getTrueNameMeta?.(cardId)?.trueCallQuote || '';
    const trueCallQuote = def?.trueCallQuote || storyQuote || `「不呼真名不显圣——${trueTitle}，显灵！」`;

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
    if (!pk) return { ok: false, reason: 'missing', msg: '未知灵砂包' };
    if (isPackPurchased(state, packId)) {
      return { ok: false, soldOut: true, reason: 'sold_out', msg: '该珍藏包全流程限购 1/1，已珍藏售罄！' };
    }
    const isPendingGift = Array.isArray(state?.pendingGiftPacks) && state.pendingGiftPacks.includes(packId);
    const curAct = state?.act || 1;
    if (!isPendingGift && packId !== 'pack1_coop' && packId !== 'pack6_destiny' && curAct < (pk.unlockAct || 1)) {
      const actName = ACTS[pk.unlockAct]?.name || `第${pk.unlockAct}幕`;
      return { ok: false, locked: true, reason: 'locked_act', msg: `推进至「${actName}」解锁此珍藏包！` };
    }
    const price = isPendingGift ? 0 : (Number(pk.price) || 0);
    if ((state?.moneyMao || 0) < price) {
      return { ok: false, broke: true, reason: 'no_money', price, msg: `零花钱不足 ${formatMoney(price)}（记得把顶栏彩池揣兜！）` };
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

  /* ==================== 5 槽传世信物竹盘（左加右乘自由调序 & 半价出售）与小卖部在售（信物+兵书+改卡贴） ==================== */
  function pickRecommendedScroll(state) {
    const curAct = Math.max(1, Number(state?.act) || 1);
    const bonds = evaluateCurrentBonds(state);
    const prefFac = getPreferredFaction(state) || (['sanguo', 'chuhan', 'junhun'].includes(bonds.primaryFaction) ? bonds.primaryFaction : null);
    const scrolls = getScrollList().filter((s) => (s.unlockAct || 1) <= curAct);
    if (!scrolls.length) return FALLBACK_SCROLLS[1];

    // 72% 高概率刷出契合玩家当前主力阵营/定位或九州封神榜的兵书，升级爽感拉满！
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

    // 货位 1：契合当前阵营的传世信物 (Joker)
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

    // 货位 2：兵书策论 (Planet 永久升级阵营羁绊 Lv！)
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

    // 货位 3：手工改卡贴纸 (Mod)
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

    // 若信物已全部集齐导致不足 3 件，补第 2 卷不同兵书策论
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
    if (!state || !relicId) return { ok: false, msg: '无效旧物' };
    const r = getRelicById(relicId);
    if (!r) return { ok: false, msg: '未知旧物' };
    if (!Array.isArray(state.relics)) state.relics = [];
    if (state.relics.includes(relicId)) {
      return { ok: false, duplicate: true, msg: `竹盘上已摆有「${r.name}」` };
    }

    if (state.relics.length < MAX_RELIC_SLOTS) {
      // 智能默认左加右乘：add 插在第一个 xmult 前面，xmult 追加到最右侧（玩家仍可随时自由左右移动！）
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

    return { ok: false, full: true, relic: r, msg: '5 槽压桌竹盘已满，请选择替换一件旧物（旧件半价折现）' };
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

  /* ==================== #5 战后三选一（压桌旧物 / 手工改卡贴纸 · 绝不爆重复垃圾卡） ==================== */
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

    // 1. 固定第 1 项：契合你当前阵营/定位的传世信物 (Joker)
    const r = pickRecommendedRelic(state);
    if (r) {
      choices.push({
        id: `draft_relic_${r.id}`,
        type: 'relic',
        relicKind: r.kind,
        categoryLabel: r.kind === 'xmult' ? '传世信物 · 右排×独立乘' : '传世信物 · 左排+加倍率',
        badge: r.kind === 'xmult' ? '×独立乘' : '+加倍率',
        color: r.color || (r.kind === 'xmult' ? '#FF2E4C' : '#3CE8D5'),
        title: r.name,
        subtitle: r.kind === 'xmult' ? '占顶栏竹盘右侧放大总伤' : '占顶栏竹盘左侧堆高倍率',
        desc: r.desc,
        relicId: r.id
      });
    }

    // 2. 固定第 2 项：兵书策论 (Planet —— 即选即永久升级阵营羁绊等级，不占槽位！)
    const sc = pickRecommendedScroll(state);
    if (sc) {
      const tKey = sc.targetKey || sc.target || (sc.id === 'sc_destiny' ? 'all_huaxia' : sc.id.replace('sc_', ''));
      const curLv = tKey === 'all_huaxia'
        ? (levels[getPreferredFaction(state) || 'sanguo'] || 1)
        : (levels[tKey] || 1);
      const tLabel = sc.targetLabel || (tKey === 'all_huaxia' ? '全华夏阵营' : tKey === 'role' ? '定位羁绊' : getFactionMeta(tKey).name);
      const rawName = String(sc.name || '兵书策论');
      const cleanName = rawName.startsWith('《') ? rawName : `《${rawName}》`;
      choices.push({
        id: `draft_scroll_${sc.id}`,
        type: 'scroll',
        categoryLabel: '兵书策论 · 永久升级羁绊(不占槽)',
        badge: `Lv.${curLv}➔Lv.${curLv + 1}`,
        color: sc.color || '#FFD43B',
        title: cleanName,
        subtitle: `【${tLabel}】即刻升阶`,
        desc: sc.desc,
        scrollId: sc.id
      });
    }

    // 3. 固定第 3 项：手工改卡贴纸 (Mod)
    const mods = getModList().slice().sort(() => Math.random() - 0.5);
    const handEntries = (state?.handIds || []).map((id) => getCollectionEntry(state, id)).filter(Boolean);
    const m = mods[0];
    if (m) {
      const targetEntry = handEntries.find((e) => e.modId !== m.id) || handEntries[0] || state?.collection?.[0];
      const targetId = targetEntry?.cardId || 'h13_zhuge';
      const targetTitle = getCardDisplayTitle(targetId, targetEntry);
      choices.push({
        id: `draft_mod_${m.id}_${targetId}`,
        type: 'mod',
        categoryLabel: '手工改卡贴纸',
        badge: m.short || '贴纸',
        color: m.color || '#3CE8D5',
        title: m.name,
        subtitle: `贴上「${targetTitle}」卡角`,
        desc: m.desc,
        modId: m.id,
        targetCardId: targetId,
        targetTitle
      });
    }

    // 满信物时第 1 项兜底补另一卷兵书策论或红包
    while (choices.length < 3) {
      const altScroll = getScrollList().find((s) => !choices.some((c) => c.scrollId === s.id));
      if (altScroll) {
        const rawName = String(altScroll.name || '兵书策论');
        choices.unshift({
          id: `draft_scroll_alt_${altScroll.id}`,
          type: 'scroll',
          categoryLabel: '兵书策论 · 永久升级羁绊(不占槽)',
          badge: 'Lv+1',
          color: altScroll.color || '#FFD43B',
          title: rawName.startsWith('《') ? rawName : `《${rawName}》`,
          subtitle: '即刻永久提升起手底分与倍率',
          desc: altScroll.desc,
          scrollId: altScroll.id
        });
      } else {
        choices.push({
          id: `draft_cash_${choices.length}`,
          type: 'cash',
          categoryLabel: '街坊打赏红包',
          badge: '+1元5毛',
          color: '#FFD43B',
          title: '观众喝彩打赏',
          subtitle: '直接落袋钱包',
          desc: '立得 1元5毛 零花钱，去沈婆婆柜台抢购限购珍藏包与兵书！',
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
          summary: `换上「${choice.title}」（旧件折现 +${formatMoney(res.refundMao)}）！`
        };
      }
      return { applied: true, type: 'relic', relicId: choice.relicId, summary: `压桌竹盘新增传世信物「${choice.title}」！` };
    }

    if (choice.type === 'mod' && choice.modId) {
      const targetId = opts.targetCardId || choice.targetCardId || state.handIds?.[0];
      const ok = applyModToCard(state, targetId, choice.modId);
      const tTitle = getCardDisplayTitle(targetId, getCollectionEntry(state, targetId));
      return {
        applied: ok,
        type: 'mod',
        modId: choice.modId,
        targetCardId: targetId,
        summary: ok ? `已为「${tTitle}」贴上「${choice.title}」！` : '未找到目标卡牌'
      };
    }

    if (choice.type === 'cash') {
      const gain = choice.cashMao || 15;
      state.moneyMao = (state.moneyMao || 0) + gain;
      saveState(state);
      return { applied: true, type: 'cash', summary: `零花钱 +${formatMoney(gain)} 已入袋！` };
    }

    return { applied: false, summary: '未知选项' };
  }

  /* ==================== #19 开图工具隐藏彩蛋（老院重铁井盖 & 小卖部尘封老铁箱） ==================== */
  function openYardIronLid(state) {
    if (!state?.tools?.magnetWrench) {
      return { ok: false, msg: '需先击败 1-3 夏燃获得【磁石扳手】才能撬动生锈重铁井盖！' };
    }
    if (state.secretsOpened?.yardIronLid) {
      return { ok: false, already: true, msg: '老院重铁井盖底下的宝贝已经取走啦！' };
    }
    state.secretsOpened.yardIronLid = true;
    const bonusMao = 15;
    state.moneyMao = (state.moneyMao || 0) + bonusMao;
    if (!state.unlockedMods.includes('gold_medal')) state.unlockedMods.push('gold_medal');
    const leadId = state.handIds?.[0] || state.collection?.[0]?.cardId;
    if (leadId) applyModToCard(state, leadId, 'gold_medal');
    saveState(state);
    return {
      ok: true,
      bonusMao,
      modId: 'gold_medal',
      title: '撬开老院生锈重铁井盖！',
      desc: `磁石扳手咔哒撬开铁盖——底下藏着前人铁盒：零花钱 +${formatMoney(bonusMao)}（刚好够买老院珍藏包！）并获绝版改卡贴【贴烫金奖章(独立×1.30)】！`
    };
  }

  function openShopIronBox(state) {
    if (!state?.tools?.voltCutter) {
      return { ok: false, msg: '需先击败 2-3 陆峥获得【紫电裁卡刀】才能切开铜锁！' };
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
      rewardText = `免费获得稀有右排独立乘传世信物【${r?.name || pickId}】并摆上竹盘！`;
    } else {
      state.moneyMao = (state.moneyMao || 0) + 30;
      rewardText = '压桌竹盘已满，箱内古币折算 +3元 零花钱入袋！';
    }
    saveState(state);
    return {
      ok: true,
      relicId: pickId,
      title: '紫电刀切开尘封老铁箱！',
      desc: `电弧一闪铜锁应声而断——沈婆婆笑着把箱内压箱底奇物送给你：${rewardText}`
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
    if (risky) addBadge('豪赌踢馆');
    if (hunterUsed) addBadge('10秒猎人清台');
    if (maxShotDmg >= bossMaxHp * 0.8) addBadge('重掌秒核');
    if (maxSingleFlip >= 3) addBadge('狂风连掀');
    if (interruptedCount > 0) addBadge('破招断势');
    if (sweetHits >= Math.max(1, shotsUsed - 1)) addBadge('完美巧劲');
    if (badges.length < 2) addBadge('真名显圣');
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
    getPreferredFaction,
    applyScrollUpgrade,
    createInitialState,
    sanitizeState,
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
