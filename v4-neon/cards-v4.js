/* 《这卡我炸定了》v6.0.0 · 万界灵砂 · 国运真名
 * 核心模块：8阶严密位格金字塔、26张黄金卡池、「不呼真名不显圣」双态卡面渲染、
 *          12件左加右乘压桌旧物、6种手工改卡贴纸、4组名将灵宝典故共鸣。
 * 运行铁律：100% 纯离线 file:// 零跨域报错（零像素回读、内置华丽国潮矢量剪影兜底）。
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const fonts = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const serifFonts = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

  /* ==================== 1. 8阶严密位格金字塔（凡人历史绝不混入 SSR！） ==================== */
  const GRADES = [
    {
      id: 'N',
      idx: 0,
      label: 'N',
      rankTag: '①N',
      title: '灰白卡',
      baseChips: 20,
      tierLayer: 'beast',
      metal: ['#ebe9e1', '#9ea5ae', '#f2f4f7', '#5a626e', '#cfd4dc'],
      ink: '#262e38',
      glow: '#9ea5ae',
      edgeAccent: '#69727e',
      nameCol: '#f2f4f7'
    },
    {
      id: 'R',
      idx: 1,
      label: 'R',
      rankTag: '②R',
      title: '青铜卡',
      baseChips: 35,
      tierLayer: 'beast',
      metal: ['#fff1dc', '#cd8b4f', '#ffe5c2', '#754119', '#dfa872'],
      ink: '#3f1e08',
      glow: '#df9d5d',
      edgeAccent: '#c97e3d',
      nameCol: '#fff4e3'
    },
    {
      id: 'SR',
      idx: 2,
      label: 'SR',
      rankTag: '③SR',
      title: '白银卡',
      baseChips: 55,
      tierLayer: 'beast',
      metal: ['#f6f9ff', '#9fb4d8', '#ffffff', '#4e6285', '#d5e2f7'],
      ink: '#1e2c47',
      glow: '#b4cbf2',
      edgeAccent: '#7ea4e0',
      nameCol: '#f5f9ff'
    },
    {
      id: 'PR',
      idx: 3,
      label: 'PR',
      rankTag: '④PR',
      title: '鎏金卡',
      baseChips: 85,
      tierLayer: 'beast',
      metal: ['#fff4c8', '#e5a93c', '#fff9e2', '#8c550b', '#f2c76e'],
      ink: '#4d2b04',
      glow: '#f2ba49',
      edgeAccent: '#d99426',
      nameCol: '#fff5d1'
    },
    {
      id: 'HR',
      idx: 4,
      label: 'HR',
      rankTag: '⑤HR',
      title: '历史名将',
      baseChips: 135,
      tierLayer: 'history',
      // 紫金名将框
      metal: ['#faeaff', '#9e5cff', '#fff1b8', '#441782', '#e8b954'],
      ink: '#290d52',
      glow: '#bf80ff',
      edgeAccent: '#eab949',
      nameCol: '#fff3d1'
    },
    {
      id: 'UR',
      idx: 5,
      label: 'UR',
      rankTag: '⑥UR',
      title: '千古无双',
      baseChips: 220,
      tierLayer: 'history',
      // 耀金无双框（凡人历史天花板）
      metal: ['#fffce0', '#ffbf24', '#ffffff', '#9e4400', '#ffe36e'],
      ink: '#5e2200',
      glow: '#ffd03b',
      edgeAccent: '#E60012',
      nameCol: '#fff6bd'
    },
    {
      id: 'MR',
      idx: 6,
      label: 'MR',
      rankTag: '⑦MR',
      title: '传世灵宝',
      baseChips: 320,
      tierLayer: 'relic_card',
      // 青金灵宝框
      metal: ['#dffff7', '#1ec9a8', '#fff0b3', '#0b4f47', '#eab84b'],
      ink: '#083632',
      glow: '#32e6c5',
      edgeAccent: '#f5c756',
      nameCol: '#eafff9'
    },
    {
      id: 'SSR',
      idx: 7,
      label: 'SSR',
      rankTag: '⑧SSR',
      title: '国运真神',
      baseChips: 650,
      tierLayer: 'myth_god',
      // 黑红炽金国运真神框
      metal: ['#fff6b0', '#e60012', '#fffdf2', '#170709', '#ffb718'],
      ink: '#1a0406',
      glow: '#ff3818',
      edgeAccent: '#ffd447',
      nameCol: '#fff3a6'
    }
  ];

  const GRADE_MAP = Object.fromEntries(GRADES.map((g) => [g.id, g]));
  // 旧存档非枚举兼容别名映射（NR -> R, SP -> UR），防 undefined 崩溃且不污染枚举键
  Object.defineProperties(GRADE_MAP, {
    NR: { value: GRADE_MAP.R, enumerable: false, configurable: true },
    SP: { value: GRADE_MAP.UR, enumerable: false, configurable: true }
  });

  // v6 铁律：单卡唯一高贵，取消无意义的碎片叠星（保留常量结构供旧读取点零报错兼容）
  const MAX_STARS = 1;
  const STAR_NEED = [0, 0, 0];
  const STAR_MULT = [1.0, 1.0, 1.0, 1.0];
  const PEEL_MULTS = [1.0, 1.0, 1.0, 1.0];
  const PEEL_UNLOCK_STAGES = [
    { stage: 0, grade: 'N',  unlockAct: 1, unlockLabel: '未唤真名 · 无灵废画', locked: false, lockReason: '' },
    { stage: 1, grade: 'HR', unlockAct: 1, unlockLabel: '唤出真名 · 英魂显圣', locked: false, lockReason: '' }
  ];

  /* ==================== 2. 3种物理卡质 & 4大流派 ==================== */
  const CORE_MATERIALS = ['thin', 'thick', 'film'];
  const MATERIALS = {
    thin:  { id: 'thin',  name: '纸卡', short: '纸', tag: '',   color: '#84f5be', mass: 0.85, friction: 4.8, suction: 0.12, curlEase: 1.25, desc: '普通纸卡，轻薄吃风，拱掌灌风易掀' },
    thick: { id: 'thick', name: '厚卡', short: '厚', tag: '厚', color: '#FFB830', mass: 1.72, friction: 5.7, suction: 0.26, curlEase: 0.64, desc: '沉重叠压厚卡，先扣角撬出大翘边再轰' },
    film:  { id: 'film',  name: '膜卡', short: '膜', tag: '膜', color: '#3CE8D5', mass: 1.05, friction: 1.9, suction: 0.88, curlEase: 0.65, desc: '覆膜吸地滑卡，怕侧手斜切或水洼雷电破膜' }
  };
  const MATERIAL_ALIASES = { iron: 'thick' };
  Object.defineProperty(MATERIALS, 'iron', {
    value: MATERIALS.thick,
    enumerable: false,
    configurable: true
  });

  function normalizeMaterial(matId) {
    if (!matId) return 'thin';
    const key = String(matId);
    if (MATERIALS[key]) return MATERIALS[key].id;
    return MATERIAL_ALIASES[key] || 'thin';
  }

  const CORE_SCHOOLS = ['wind', 'fire', 'volt', 'iron'];
  const SCHOOLS = {
    wind: { id: 'wind', key: '风', name: '掀风', clan: '疾风破阵', color: '#3CE8D5', ink: '#064d49', desc: '拱掌吹翘边 + 旋风尾流连掀' },
    fire: { id: 'fire', key: '火', name: '爆燃', clan: '烈焰焚城', color: '#FF5533', ink: '#7d1609', desc: '火炸油膜气爆 + 连环殉爆' },
    volt: { id: 'volt', key: '雷', name: '感电', clan: '紫雷破膜', color: '#B87CFF', ink: '#431978', desc: '水洼导电破膜 + 麻痹震翘' },
    iron: { id: 'iron', key: '铁', name: '重撞', clan: '玄铁重锋', color: '#FFB830', ink: '#6e3404', desc: '重砸破叠压 + 撞沿反弹 + 留场跳板' }
  };
  const SCHOOL_ALIASES = { ember: 'fire', impact: 'iron', heavy: 'iron', echo: 'iron' };
  for (const [alias, target] of Object.entries(SCHOOL_ALIASES)) {
    Object.defineProperty(SCHOOLS, alias, {
      value: SCHOOLS[target],
      enumerable: false,
      configurable: true
    });
  }

  function normalizeSchool(schoolId) {
    if (!schoolId) return 'wind';
    const key = String(schoolId);
    if (SCHOOLS[key]) return SCHOOLS[key].id;
    return SCHOOL_ALIASES[key] || 'wind';
  }

  const TAGS = {};

  // 4 条核心物理反应（对齐 v6 契约加区倍率）
  const SYNERGIES = [
    {
      id: 'gap_cup',
      school: 'wind',
      name: '风吹翘边',
      pair: '风 / 拱掌 + 翘边',
      addMult: 1.5,
      mult: 2.5,
      color: '#3CE8D5',
      desc: '瞄准翘边外侧拱掌灌风，触发 +1.5 倍率并吹动邻卡'
    },
    {
      id: 'oil_fire',
      school: 'fire',
      name: '火炸油膜',
      pair: '火卡 / 刷煤油 + 油斑',
      addMult: 1.8,
      mult: 2.8,
      color: '#FF5533',
      desc: '火卡或煤油膜擦过油斑，轰出气爆 +1.8 倍率掀翻邻卡'
    },
    {
      id: 'water_volt',
      school: 'volt',
      name: '雷导水洼',
      pair: '雷卡 / 绕铜丝 + 水洼',
      addMult: 1.5,
      mult: 2.5,
      color: '#B87CFF',
      desc: '雷卡或细铜丝触碰水洼，电网清零膜卡吸力并 +1.5 倍率'
    },
    {
      id: 'iron_impact',
      school: 'iron',
      name: '铁撞连弹',
      pair: '铁卡 / 贴铁片 + 砸撞留场',
      addMult: 1.5,
      mult: 2.5,
      color: '#FFB830',
      desc: '重铁砸击、井沿连弹或飞卡跳板接力，触发 +1.5 倍率'
    }
  ];
  const SYNERGY_MAP = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));
  Object.defineProperties(SYNERGY_MAP, {
    relay_sweep: { value: SYNERGY_MAP.iron_impact, enumerable: false, configurable: true },
    water_slice: { value: SYNERGY_MAP.water_volt, enumerable: false, configurable: true }
  });

  /* ==================== 3. 6种手工改卡贴纸（契约 2.5） ==================== */
  const MODS = [
    {
      id: 'swallow_fold',
      name: '折燕尾角',
      short: '燕尾',
      price: 4,
      priceText: '4毛',
      school: 'wind',
      color: '#3CE8D5',
      addChips: 12,
      addMult: 1.0,
      xMult: 1.0,
      atkRate: 0,
      phys: { gapThresholdDropDeg: 5, gapBonus: 5, reachMult: 1.14, addChips: 12, windReactAddMult: 1.0 },
      desc: '进风门槛降5°，+12 底劲，风反应 +1.0 倍率'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油膜',
      short: '煤油',
      price: 5,
      priceText: '5毛',
      school: 'fire',
      color: '#FF5533',
      addChips: 12,
      addMult: 1.0,
      xMult: 1.0,
      atkRate: 0,
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25, addChips: 12, fireReactAddMult: 1.0 },
      desc: '落掌自动铺油斑并引爆，+12 底劲，火反应 +1.0 倍率'
    },
    {
      id: 'copper_wire',
      name: '绕细铜丝',
      short: '铜丝',
      price: 5,
      priceText: '5毛',
      school: 'volt',
      color: '#B87CFF',
      addChips: 15,
      addMult: 1.0,
      xMult: 1.0,
      atkRate: 0,
      phys: { conductVolt: true, wetCurlBonus: 16, curlBonus: 16, wetMult: 1.22, addChips: 15, voltReactAddMult: 1.0 },
      desc: '触水拉满全洼电网震翘+16°，+15 底劲，雷反应 +1.0 倍率'
    },
    {
      id: 'iron_plate',
      name: '背贴铁片',
      short: '贴铁',
      price: 6,
      priceText: '6毛',
      school: 'iron',
      color: '#FFB830',
      addChips: 15,
      addMult: 1.0,
      xMult: 1.0,
      atkRate: 0,
      phys: { massMult: 1.55, pryBonus: 7, maxRelayCount: 2, impactMult: 1.20, collisionMult: 1.25, addChips: 15, addMult: 1.0 },
      desc: '质量×1.55、撬边+7°、留场可接力2次，+15 底劲 & +1.0 倍率'
    },
    {
      id: 'talc_powder',
      name: '抹滑石粉',
      short: '滑石',
      price: 5,
      priceText: '5毛',
      school: 'wind',
      color: '#9CF6FF',
      addChips: 0,
      addMult: 0,
      xMult: 1.0,
      atkRate: 0,
      phys: { frictionMult: 0.45, sliceSpeedMult: 1.35, losslessRimBounce: true, rimBounceChips: 25 },
      desc: '摩擦降55%、斜切初速+35%，撞井沿无损反弹每次 +25 底劲'
    },
    {
      id: 'gold_medal',
      name: '贴烫金奖章',
      short: '奖章',
      price: 8,
      priceText: '8毛',
      school: 'iron',
      color: '#FFD95A',
      addChips: 0,
      addMult: 0,
      xMult: 1.30,
      atkRate: 0,
      phys: { perfectOrClearXMult: 1.30, bonusPotMao: 3 },
      desc: '完美巧劲或清台终结时独立乘 ×1.30 并爆 +3毛 进彩池'
    }
  ];

  const MOD_MAP = Object.fromEntries(MODS.map((m) => [m.id, m]));
  const MOD_ALIASES = {
    bounce_glue: 'iron_plate',
    fold: 'swallow_fold',
    swallow: 'swallow_fold',
    '折燕尾': 'swallow_fold',
    '折燕尾角': 'swallow_fold',
    talc: 'talc_powder',
    powder: 'talc_powder',
    '撒滑石粉': 'talc_powder',
    '抹滑石粉': 'talc_powder',
    oil: 'kerosene_coat',
    kerosene: 'kerosene_coat',
    '刷煤油': 'kerosene_coat',
    '刷煤油膜': 'kerosene_coat',
    copper: 'copper_wire',
    wire: 'copper_wire',
    '绕铜丝': 'copper_wire',
    '绕细铜丝': 'copper_wire',
    iron: 'iron_plate',
    plate: 'iron_plate',
    '贴铁片': 'iron_plate',
    '背贴铁片': 'iron_plate',
    medal: 'gold_medal',
    gold: 'gold_medal',
    '烫金奖章': 'gold_medal',
    '贴烫金奖章': 'gold_medal'
  };
  for (const [alias, target] of Object.entries(MOD_ALIASES)) {
    if (!Object.prototype.hasOwnProperty.call(MOD_MAP, alias)) {
      Object.defineProperty(MOD_MAP, alias, {
        value: MOD_MAP[target],
        enumerable: false,
        configurable: true
      });
    }
  }

  function resolveMod(modInput) {
    if (!modInput) return null;
    if (typeof modInput === 'object') {
      if (modInput.id && MOD_MAP[modInput.id]) return MOD_MAP[modInput.id];
      return modInput.phys ? modInput : null;
    }
    const key = String(modInput);
    return MOD_MAP[key] || MOD_MAP[MOD_ALIASES[key]] || null;
  }

  /* ==================== 4. 12件压桌旧物（上限5槽 · 左加右乘 · 契约 2.4） ==================== */
  const RELICS = [
    {
      id: 'j01_marble',
      name: '铁皮弹珠罐',
      short: '弹珠罐',
      tag: '碰撞加劲',
      rarity: '普通',
      price: 8,
      unlockAct: 1,
      kind: 'add',
      iconIdx: 2,
      color: '#3CE8D5',
      effect: { chipsPerHit: 12, minHitsForMult: 2, addMultOnHits: 1.5 },
      desc: '每次卡撞卡/撞井沿 +12 Chips，碰撞≥2次 +1.5 Mult'
    },
    {
      id: 'j02_fan',
      name: '竹骨旧折扇',
      short: '旧折扇',
      tag: '扩窗生风',
      rarity: '普通',
      price: 8,
      unlockAct: 1,
      kind: 'add',
      iconIdx: 4,
      color: '#7CE8B4',
      effect: { sweetWindowExpand: 0.35, wideSweet: true, windAddChips: 12, windAddMult: 1.8 },
      desc: '完美巧劲窗扩宽35%，触发风吹翘边 +12 Chips & +1.8 Mult'
    },
    {
      id: 'j03_flint',
      name: '打火石砂轮',
      short: '打火石',
      tag: '油爆增幅',
      rarity: '普通',
      price: 10,
      unlockAct: 1,
      kind: 'add',
      iconIdx: 1,
      color: '#FF6B45',
      effect: { oilFireAddMult: 1.8, splashChipsPerCard: 12 },
      desc: '触发火炸油膜 +1.8 Mult，气爆每波及1张 +12 Chips'
    },
    {
      id: 'j04_kettle',
      name: '破洞洒水壶',
      short: '洒水壶',
      tag: '泼水感电',
      rarity: '普通',
      price: 10,
      unlockAct: 1,
      kind: 'add',
      iconIdx: 3,
      color: '#B87CFF',
      effect: { spawnPuddleOnStart: true, wetChipsPerCard: 15, voltAddMult: 1.5 },
      desc: '开战自动在井盖泼导电水洼；电/湿卡每张 +15 Chips，感电 +1.5 Mult'
    },
    {
      id: 'j05_windmill',
      name: '塑料小风车',
      short: '小风车',
      tag: '连掀成长',
      rarity: '精良',
      price: 15,
      unlockAct: 1,
      kind: 'add',
      iconIdx: 3,
      color: '#5CE6D6',
      effect: { minFlips: 2, addMultOnMultiFlip: 2.4, growthStep: 1.2, maxGrowthMult: 12.0 },
      desc: '单拍掀翻≥2张卡时 +2.4 Mult（连战成长最高 +12 Mult）'
    },
    {
      id: 'j06_abacus',
      name: '沈婆婆算盘',
      short: '老算盘',
      tag: '彩池生威',
      rarity: '精良',
      price: 18,
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFC857',
      effect: { potMaoStep: 5, addMultPerStep: 2.0, maxAddMult: 60.0 },
      desc: '当前未揣兜的连胜彩池每有 5毛，出拍 +2.0 Mult（上限 +60 Mult）'
    },
    {
      id: 'j07_beads',
      name: '铸铁算盘珠',
      short: '铁算珠',
      tag: '底劲化倍',
      rarity: '稀有',
      price: 22,
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFB830',
      effect: { chipsPerChunk: 120, addMultPerChunk: 3.0 },
      desc: '结算到本槽时，当前累计每满 120 Chips 自动转化为 +3.0 Mult'
    },
    {
      id: 'j08_chalk',
      name: '赛事防滑粉笔',
      short: '防滑粉',
      tag: '巧劲连乘',
      rarity: '稀有',
      price: 22,
      unlockAct: 2,
      kind: 'xmult',
      iconIdx: 5,
      color: '#E3EEFF',
      xMult: 1.60,
      effect: { perfectTimingXMult: 1.60 },
      desc: '掐中完美巧劲窗时，额外赋予独立乘 ×1.60（叠加原 ×1.50 达 ×2.40！）'
    },
    {
      id: 'j09_magnet',
      name: '马蹄旧磁铁',
      short: '旧磁铁',
      tag: '双桩磁场',
      rarity: '稀有',
      price: 25,
      unlockAct: 2,
      kind: 'xmult',
      iconIdx: 1,
      color: '#FF8A47',
      xMult: 1.55,
      effect: { thickBreakMult: 1.40, perStayCardXMult: 1.55, twoStayCardsXMult: 2.40 },
      desc: '对厚卡破防 ×1.4；场上每有1张飞卡留场桩独立乘 ×1.55（2张=×2.40）'
    },
    {
      id: 'j10_cracker',
      name: '爆竹红纸屑',
      short: '红纸屑',
      tag: '反应炸裂',
      rarity: '稀有',
      price: 25,
      unlockAct: 2,
      kind: 'xmult',
      iconIdx: 1,
      color: '#FF3B30',
      xMult: 2.10,
      effect: { reactAndFlipXMult: 2.10 },
      desc: '单拍触发物理反应且掀翻≥1张卡（或双反应）独立乘 ×2.10'
    },
    {
      id: 'j11_bracer',
      name: '冠军破风护腕',
      short: '破风腕',
      tag: '三掀破阵',
      rarity: '秘藏',
      price: 35,
      unlockAct: 3,
      kind: 'xmult',
      iconIdx: 4,
      color: '#FFD24C',
      xMult: 2.40,
      effect: { flip2XMult: 1.75, flip3XMult: 2.40, clearTableBonusMao: 10 },
      desc: '单拍物理掀翻 ≥2 张 ×1.75、掀翻 ≥3 张 ×2.40；清台额外爆 +1元 进彩池'
    },
    {
      id: 'j12_stopwatch',
      name: '广播站秒表',
      short: '老秒表',
      tag: '猎人狂飙',
      rarity: '传世',
      price: 40,
      unlockAct: 3,
      kind: 'xmult',
      iconIdx: 5,
      color: '#FFE680',
      xMult: 1.22,
      effect: { hunterDurationSec: 12.0, comboMin: 3, perExtraComboXMult: 1.22 },
      desc: '10秒猎人延至 12.0秒；Combo ≥ 3 时每多1连额外独立乘 ×1.22'
    }
  ];

  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
  const RELIC_ALIASES = {
    old_magnet: 'j09_magnet',
    marble_jar: 'j01_marble',
    jade_gourd: 'j05_windmill',
    iron_beads: 'j07_beads',
    folding_fan: 'j02_fan',
    chalk_dust: 'j08_chalk'
  };
  for (const [alias, target] of Object.entries(RELIC_ALIASES)) {
    Object.defineProperty(RELIC_MAP, alias, {
      value: RELIC_MAP[target],
      enumerable: false,
      configurable: true
    });
  }

  /* ==================== 5. 4组名将灵宝 / 神话典故共鸣（契约 2.3） ==================== */
  const MYTH_RESONANCES = [
    {
      id: 'res_chitu',
      name: '人中吕布 · 千里单骑',
      label: '【人中吕布 · 千里单骑】',
      treasureId: 'h19_chitu',
      partnerIds: ['h14_guanyu', 'h18_lvbu'],
      pairs: [['h19_chitu', 'h14_guanyu'], ['h19_chitu', 'h18_lvbu']],
      xMult: 2.20,
      color: '#FF5533',
      desc: '胭脂赤兔与关羽或吕布留场扫过 / 猎人首发同席，独立乘 ×2.20'
    },
    {
      id: 'res_bajiao',
      name: '卧龙大圣 · 狂风漫卷',
      label: '【卧龙大圣 · 狂风漫卷】',
      treasureId: 'h20_bajiao',
      partnerIds: ['h13_zhuge', 'h23_wukong'],
      pairs: [['h20_bajiao', 'h13_zhuge'], ['h20_bajiao', 'h23_wukong']],
      xMult: 2.20,
      color: '#3CE8D5',
      desc: '翠云芭蕉扇与诸葛亮或孙悟空留场扫过 / 猎人首发同席，独立乘 ×2.20'
    },
    {
      id: 'res_fenghuo',
      name: '陈塘闹海 · 风火焚海',
      label: '【陈塘闹海 · 风火焚海】',
      treasureId: 'h21_fenghuo',
      partnerIds: ['h24_nezha'],
      pairs: [['h21_fenghuo', 'h24_nezha']],
      xMult: 2.40,
      color: '#FF7733',
      desc: '乾坤风火轮与哪吒留场扫过 / 猎人首发同席，独立乘 ×2.40'
    },
    {
      id: 'res_bagua',
      name: '火眼金睛 · 大闹兜率',
      label: '【火眼金睛 · 大闹兜率】',
      treasureId: 'h22_bagua',
      partnerIds: ['h23_wukong'],
      pairs: [['h22_bagua', 'h23_wukong']],
      xMult: 2.50,
      color: '#FFB830',
      desc: '兜率八卦炉与孙悟空留场扫过 / 猎人首发同席，独立乘 ×2.50'
    }
  ];
  const MYTH_RESONANCE_MAP = Object.fromEntries(MYTH_RESONANCES.map((r) => [r.id, r]));

  /**
   * 检测当前出拍是否触发名将灵宝共鸣：
   * ① 井盖上已有己方留场飞卡 A，本拍用卡 B 扫过/出击；
   * ② 10秒猎人时刻 4张首发手牌中同时包含该组合双卡。
   */
  function findMythResonance(opts = {}) {
    const strikerId = typeof opts === 'string' ? opts : (opts.strikerId || '');
    const stayIds = Array.isArray(opts.stayCardIds) ? opts.stayCardIds : [];
    const hunterIds = Array.isArray(opts.hunterHandIds) ? opts.hunterHandIds : [];
    const hunterActive = Boolean(opts.hunterActive);

    const activePool = new Set();
    if (strikerId) activePool.add(strikerId);
    for (const sid of stayIds) {
      if (sid) activePool.add(sid);
    }
    if (hunterActive) {
      for (const hid of hunterIds) {
        if (hid) activePool.add(hid);
      }
    }

    let best = null;
    for (const res of MYTH_RESONANCES) {
      const hitFromRelay = strikerId && stayIds.length > 0 && res.pairs.some(
        ([a, b]) => (strikerId === a && stayIds.includes(b)) || (strikerId === b && stayIds.includes(a))
      );
      const hitFromHunter = hunterActive && res.pairs.some(
        ([a, b]) => activePool.has(a) && activePool.has(b)
      );
      const hitFromSet = !strikerId && Array.isArray(opts) && res.pairs.some(
        ([a, b]) => opts.includes(a) && opts.includes(b)
      );
      if (hitFromRelay || hitFromHunter || hitFromSet) {
        if (!best || res.xMult > best.xMult) {
          best = { id: res.id, name: res.name, label: res.label, xMult: res.xMult };
        }
      }
    }
    return best;
  }

  /* ==================== 6. 26张黄金卡池（12凡俗战兽 + 14华夏蒙尘真灵 · 契约 2.2） ==================== */
  function makeDisguisedCard(cfg) {
    const trueGradeObj = GRADE_MAP[cfg.grade] || GRADE_MAP.HR;
    const fakeGradeObj = GRADE_MAP[cfg.fakeGrade] || GRADE_MAP.N;
    const stages = [
      {
        stage: 0,
        grade: cfg.fakeGrade,
        title: cfg.fakeName,
        artSrc: cfg.artSrc,
        tag: '无灵废画',
        unlockAct: 1,
        unlockLabel: '世俗错标 · 无灵废画',
        locked: false,
        desc: cfg.fakeHint
      },
      {
        stage: 1,
        grade: cfg.grade,
        title: cfg.trueTitle || cfg.name,
        artSrc: cfg.artSrc,
        tag: `${trueGradeObj.rankTag} ${trueGradeObj.title}`,
        unlockAct: cfg.grade === 'SSR' ? 4 : 1,
        unlockLabel: '唤出真名 · 英魂显圣',
        locked: false,
        desc: cfg.perk
      }
    ];
    return {
      id: cfg.id,
      isDisguisedCard: true,
      isFake: true,
      fakeName: cfg.fakeName,
      fakeGrade: cfg.fakeGrade,
      fakeRankTag: fakeGradeObj.rankTag,
      fakeChips: cfg.fakeChips,
      fakePower: cfg.fakeChips,
      fakeTag: '无灵废画',
      fakeHint: cfg.fakeHint,
      name: cfg.name,
      trueTitle: cfg.trueTitle || cfg.name,
      epithet: cfg.epithet || '',
      grade: cfg.grade,
      chips: cfg.chips,
      power: cfg.chips,
      realBasePower: cfg.chips,
      truePower: cfg.chips,
      school: cfg.school,
      secondarySchool: cfg.secondarySchool || null,
      tags: cfg.tags || [cfg.school],
      mat: cfg.mat,
      artSrc: cfg.artSrc,
      motif: cfg.motif || 'hero',
      trueCallQuote: cfg.trueCallQuote,
      flavor: cfg.fakeHint,
      perk: cfg.perk,
      physSpec: cfg.physSpec || {},
      stages
    };
  }

  const CARDS = [
    // -------------------- A. 第一层：本土凡俗战兽卡（12张 · b01~b12 · 表里一致） --------------------
    {
      id: 'b01_sparrow',
      isDisguisedCard: false,
      isFake: false,
      name: '疾风野雀',
      grade: 'N',
      chips: 20,
      power: 20,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w00.webp',
      flavor: '街头盲包最常见的轻薄风雀，顺着翘边一拱就进风。',
      perk: '拱掌进风口宽20%，风吹翘边 +12 底劲',
      physSpec: { cupArcBonus: 0.20, windFlipChips: 12 }
    },
    {
      id: 'b02_turtle',
      isDisguisedCard: false,
      isFake: false,
      name: '硬壳岩龟',
      grade: 'N',
      chips: 20,
      power: 20,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f08.webp',
      flavor: '壳纹厚实的入门岩龟硬卡，扣角一撬就能拱起厚卡缝隙。',
      perk: '扣角撬厚卡额外多翘 +6°',
      physSpec: { pryThickDeg: 6 }
    },
    {
      id: 'b03_frog',
      isDisguisedCard: false,
      isFake: false,
      name: '水泽电蛙',
      grade: 'N',
      chips: 20,
      power: 20,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w08.webp',
      flavor: '亮面覆膜水蛙卡，滑进井盖积水洼反而窜得更快。',
      perk: '滑进水洼初速 +25%，带水电破膜',
      physSpec: { puddleSpeedBonus: 0.25, breakFilmOnWet: true }
    },
    {
      id: 'b04_bear',
      isDisguisedCard: false,
      isFake: false,
      name: '重甲铁熊',
      grade: 'R',
      chips: 35,
      power: 35,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f09.webp',
      flavor: '发小阿满最得意的青铜主力卡，身披重铁砸在井盖哐哐作响。',
      perk: '撞翻敌卡顺带震翘邻卡 +10°',
      physSpec: { flipShockDeg: 10 }
    },
    {
      id: 'b05_fox',
      isDisguisedCard: false,
      isFake: false,
      name: '赤尾火狐',
      grade: 'R',
      chips: 35,
      power: 35,
      school: 'fire',
      tags: ['fire'],
      mat: 'thin',
      artSrc: 'assets/cards/f00.webp',
      flavor: '尾尖跳动火星的青铜灵狐，擦过油斑立刻炸开一圈火浪。',
      perk: '擦过油斑引爆小火圈 +15 底劲',
      physSpec: { oilIgniteChips: 15 }
    },
    {
      id: 'b06_hawk',
      isDisguisedCard: false,
      isFake: false,
      name: '雷鸣角鹰',
      grade: 'R',
      chips: 35,
      power: 35,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w10.webp',
      flavor: '羽翼带电的覆膜角鹰，落进水洼劈啪拉出十字电弧。',
      perk: '落水激起电弧，洼内湿卡微翘 +12°',
      physSpec: { wetArcCurlDeg: 12 }
    },
    {
      id: 'b07_wolf',
      isDisguisedCard: false,
      isFake: false,
      name: '狂飙风狼',
      grade: 'SR',
      chips: 55,
      power: 55,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w03.webp',
      flavor: '街区牌手追捧的白银疾风巨狼，旋风尾流能连带掀松整排卡。',
      perk: '每掀翻1张翘边卡，尾流吹翘邻卡 +1.5 倍率',
      physSpec: { wakeCurlNeighbor: true, addMultPerCurlFlip: 1.5 }
    },
    {
      id: 'b08_ape',
      isDisguisedCard: false,
      isFake: false,
      name: '熔岩暴猿',
      grade: 'SR',
      chips: 55,
      power: 55,
      school: 'fire',
      tags: ['fire'],
      mat: 'thick',
      artSrc: 'assets/cards/f03.webp',
      flavor: '浑身滚烫熔岩裂纹的白银重猿，留场就像一颗随时引爆的火雷。',
      perk: '飞卡留场燃火圈，下拍扫过触发油爆 +2.0 倍率',
      physSpec: { stayFireRing: true, relayOilAddMult: 2.0 }
    },
    {
      id: 'b09_wyvern',
      isDisguisedCard: false,
      isFake: false,
      name: '紫电飞龙',
      grade: 'SR',
      chips: 55,
      power: 55,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w12.webp',
      flavor: '高压紫电缠绕的白银飞龙，专克死死吸住桌面的覆膜卡阵。',
      perk: '对覆膜卡破防 ×1.35，每电1张湿卡 +20 底劲',
      physSpec: { filmBreakMult: 1.35, wetShockChips: 20 }
    },
    {
      id: 'b10_rhino',
      isDisguisedCard: false,
      isFake: false,
      name: '玄铁巨犀',
      grade: 'PR',
      chips: 85,
      power: 85,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f12.webp',
      flavor: '鎏金重甲包裹的攻城巨犀，撞上铸铁井沿不但不减速反而借力横冲。',
      perk: '撞井沿反弹无损速度，每次撞沿 +35 底劲',
      physSpec: { losslessRimBounce: true, rimBounceChips: 35 }
    },
    {
      id: 'b11_falcon',
      isDisguisedCard: false,
      isFake: false,
      name: '裂空苍隼',
      grade: 'PR',
      chips: 85,
      power: 85,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w06.webp',
      flavor: '职业赛场热门的鎏金猛禽强卡，双翼风压能一口气卷飞多张翘边卡。',
      perk: '单拍掀翻 ≥2 张翘边卡额外 +3.0 倍率',
      physSpec: { multiCurlFlipMin: 2, multiCurlFlipAddMult: 3.0 }
    },
    {
      id: 'b12_goldlion',
      isDisguisedCard: false,
      isFake: false,
      name: '黄金战狮',
      grade: 'PR',
      chips: 85,
      power: 85,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/f14.webp',
      flavor: '省城豪门世家最引以为傲的看脸门面卡，金鬃重甲威风凛凛。',
      perk: '世家看脸门面卡；正面重撞额外 +50 底劲',
      physSpec: { heavyHitChips: 50 }
    },

    // -------------------- B. 第二层：华夏历史人杰卡（6张 · h13~h18 · ⑤HR / ⑥UR 凡人之巅） --------------------
    makeDisguisedCard({
      id: 'h13_zhuge',
      fakeName: '摇扇村夫',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着坐木轮车、手摇白羽扇的文弱布衣书生，无半片甲胄，被官方标为 N 级无灵废画。',
      name: '诸葛亮',
      trueTitle: '卧龙·诸葛亮',
      epithet: '汉丞相 · 卧龙',
      grade: 'HR',
      chips: 135,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h13.webp',
      motif: 'zhuge',
      trueCallQuote: '「不呼真名不显圣——汉丞相·卧龙诸葛亮，借东风！」',
      perk: '【借东风】拱掌扇面+40%，单拍每掀1张翘边卡额外 +2.0 倍率',
      physSpec: { skillId: 'east_wind', cupArcBonus: 0.40, addMultPerCurlFlip: 2.0 }
    }),
    makeDisguisedCard({
      id: 'h14_guanyu',
      fakeName: '马弓步卒',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着绿袍长髯、垂眸提刀牵马的旧步卒，因无巨兽异象被当成凑数杂兵废纸。',
      name: '关羽',
      trueTitle: '美髯公·关羽',
      epithet: '汉寿亭侯 · 武圣',
      grade: 'HR',
      chips: 135,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h14.webp',
      motif: 'guanyu',
      trueCallQuote: '「谁是杂兵——汉寿亭侯·关云长，拖刀斩！」',
      perk: '【拖刀斩】完美巧劲斜切刀气破防 ×1.6，秒掀首张翘边卡 +2.0 倍率',
      physSpec: { skillId: 'drag_blade', perfectSliceBreakMult: 1.60, instantFlipFirstCurl: true, addMultOnFirstFlip: 2.0 }
    }),
    makeDisguisedCard({
      id: 'h15_huo',
      fakeName: '轻骑少年',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着提长枪策马奔袭的单薄少年骑兵，因身形太轻被鉴卡师归入低阶 R 卡。',
      name: '霍去病',
      trueTitle: '冠军侯·霍去病',
      epithet: '封狼居胥 · 冠军侯',
      grade: 'HR',
      chips: 135,
      school: 'volt',
      secondarySchool: 'wind',
      tags: ['volt', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h15.webp',
      motif: 'huo',
      trueCallQuote: '「匈奴未灭何以家为——冠军侯·霍去病，破阵！」',
      perk: '【封狼居胥】高速突袭连撞不减速，每穿透掀翻1张回 +0.5 格气势',
      physSpec: { skillId: 'wolf_raid', noCollisionSlow: true, qiPerFlip: 0.5 }
    }),
    makeDisguisedCard({
      id: 'h16_hanxin',
      fakeName: '受辱布衣',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着泥泞长街俯身钻过胯下的麻衣青年，被整条街区当成最窝囊的笑话废画。',
      name: '韩信',
      trueTitle: '兵仙·韩信',
      epithet: '国士无双 · 兵仙',
      grade: 'UR',
      chips: 220,
      school: 'wind',
      secondarySchool: 'iron',
      tags: ['wind', 'iron'],
      mat: 'thin',
      artSrc: 'assets/cards/h16.webp',
      motif: 'hanxin',
      trueCallQuote: '「忍胯下之辱成国士无双——兵仙·韩信，背水一战！」',
      perk: '【背水多多益善】本关已用每1拍 +2.5 倍率，剩≤2拍时独立乘 ×1.50',
      physSpec: { skillId: 'last_stand', addMultPerShotUsed: 2.5, lowShotsThreshold: 2, xMultOnLowShots: 1.50 }
    }),
    makeDisguisedCard({
      id: 'h17_xiangyu',
      fakeName: '断戟伤卒',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着江畔披发持断戟的伤兵，因眸中双瞳被误判为灵砂印刷重影次品。',
      name: '项羽',
      trueTitle: '西楚霸王·项羽',
      epithet: '力拔山兮 · 西楚霸王',
      grade: 'UR',
      chips: 220,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h17.webp',
      motif: 'xiangyu',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王·项羽！」',
      perk: '【破釜沉舟】重砸无视厚卡叠压阻抗，掀翻阵眼主卡独立乘 ×1.65',
      physSpec: { skillId: 'overlord_smash', ignoreThickStackResist: true, xMultOnBossCardFlip: 1.65 }
    }),
    makeDisguisedCard({
      id: 'h18_lvbu',
      fakeName: '辕门戟客',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着独立辕门持单枝月牙长戟的武将，因身旁无巨兽法相被低评为普通 R 卡。',
      name: '吕布',
      trueTitle: '飞将·吕布',
      epithet: '天下无双 · 飞将',
      grade: 'UR',
      chips: 220,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h18.webp',
      motif: 'lvbu',
      trueCallQuote: '「人中吕布，方天画戟——飞将·吕布，横扫千军！」',
      perk: '【辕门画戟】横扫半径+35%，单拍碰撞 ≥2 次独立乘 ×1.60',
      physSpec: { skillId: 'halberd_sweep', sweepRadiusBonus: 0.35, minCollisionsForXMult: 2, xMultOnCollisions: 1.60 }
    }),

    // -------------------- C. 第三层：传世神兵与仙家灵宝卡（4张 · h19~h22 · ⑦MR 传世灵宝） --------------------
    makeDisguisedCard({
      id: 'h19_chitu',
      fakeName: '枣红瘦马',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一匹不披铁甲的暗红烈马，本土卡师嫌它不如披甲战犀抗撞，随手归为 N 级。',
      name: '胭脂赤兔',
      trueTitle: '传世神驹·赤兔',
      epithet: '日行千里 · 传世神驹',
      grade: 'MR',
      chips: 320,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h19.webp',
      motif: 'chitu',
      trueCallQuote: '「日行千里渡水登山——神驹·胭脂赤兔！」',
      perk: '【千里奔袭】极速冲刺留场跳板；关羽/吕布连携触发【人中吕布·千里单骑 ×2.20】',
      physSpec: { skillId: 'red_hare', dashRelayPad: true, resonanceId: 'res_chitu', resonanceXMult: 2.20 }
    }),
    makeDisguisedCard({
      id: 'h20_bajiao',
      fakeName: '破叶草扇',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一片边缘微卷的碧绿阔叶旧蒲扇，被当成老太太纳凉的农家杂物废画。',
      name: '翠云芭蕉扇',
      trueTitle: '太阴奇宝·芭蕉扇',
      epithet: '混沌灵根 · 太阴奇宝',
      grade: 'MR',
      chips: 320,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h20.webp',
      motif: 'bajiao',
      trueCallQuote: '「一扇熄火二扇生风——翠云山·芭蕉宝扇！」',
      perk: '【太阴狂飙】全场敌卡翘角翻倍；诸葛亮/孙悟空连携触发【狂风漫卷 ×2.20】',
      physSpec: { skillId: 'plantain_gale', doubleAllCurlDeg: true, resonanceId: 'res_bajiao', resonanceXMult: 2.20 }
    }),
    makeDisguisedCard({
      id: 'h21_fenghuo',
      fakeName: '生锈铁圈',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一对缠着暗纹的旧铜铁环，世人以为是孩童滚铁环玩具，标成 N 级废铁。',
      name: '乾坤风火轮',
      trueTitle: '金霞灵宝·风火轮',
      epithet: '金霞洞真宝 · 双轮生焰',
      grade: 'MR',
      chips: 320,
      school: 'fire',
      tags: ['fire'],
      mat: 'film',
      artSrc: 'assets/cards/h21.webp',
      motif: 'fenghuo',
      trueCallQuote: '「踏风生焰万里一瞬——乾坤·风火双轮！」',
      perk: '【火径燎原】滑行全程铺设爆燃火油径；哪吒连携触发【风火焚海 ×2.40】',
      physSpec: { skillId: 'wind_fire_wheels', trailFireOil: true, resonanceId: 'res_fenghuo', resonanceXMult: 2.40 }
    }),
    makeDisguisedCard({
      id: 'h22_bagua',
      fakeName: '冒烟破炉',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着一座灰扑扑冒青烟的三足旧铜炉，被当成破烂香炉古董压在箱底。',
      name: '兜率八卦炉',
      trueTitle: '太上丹器·八卦炉',
      epithet: '六丁神火 · 太上丹器',
      grade: 'MR',
      chips: 320,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h22.webp',
      motif: 'bagua',
      trueCallQuote: '「乾坤坎离炼尽真金——兜率宫·八卦炼丹炉！」',
      perk: '【六丁神火】飞卡留场令所有火炸油膜倍率翻倍；孙悟空连携触发【大闹兜率宫 ×2.50】',
      physSpec: { skillId: 'bagua_furnace', stayDoubleFireOilMult: true, resonanceId: 'res_bagua', resonanceXMult: 2.50 }
    }),

    // -------------------- D. 第四层：华夏深层神话真神卡（4张 · h23~h26 · 唯一 ⑧SSR 国运真神） --------------------
    makeDisguisedCard({
      id: 'h23_wukong',
      fakeName: '石缝瘦猴',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '国运神匣尘封古画：裂石缝里蹲着一只披金锁残甲的干瘦毛猴，令外域诸神哄堂大笑。',
      name: '孙悟空',
      trueTitle: '齐天大圣·孙悟空',
      epithet: '花果山 · 齐天大圣',
      grade: 'SSR',
      chips: 650,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h23.webp',
      motif: 'wukong',
      trueCallQuote: '「谁说大夏无神——花果山齐天大圣·孙悟空，踏碎凌霄！」',
      perk: '【法天象地】无视一切神明重力阻抗；掀翻分金毫幻影追砸邻卡，神权独立乘 ×1.40',
      physSpec: { skillId: 'great_sage', ignoreDivineGravity: true, cloneChaseOnFlip: true, divineXMult: 1.40 }
    }),
    makeDisguisedCard({
      id: 'h24_nezha',
      fakeName: '莲藕肚兜童',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '国运神匣尘封古画：穿红肚兜、赤脚踩莲叶的丸子头孩童，无人知晓其焚海神威。',
      name: '哪吒',
      trueTitle: '三坛海会大神·哪吒',
      epithet: '莲花化身 · 三坛海会大神',
      grade: 'SSR',
      chips: 650,
      school: 'fire',
      secondarySchool: 'wind',
      tags: ['fire', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h24.webp',
      motif: 'nezha',
      trueCallQuote: '「莲花化身焚尽黑潮——三坛海会大神·哪吒！」',
      perk: '【三头六臂】撞击自动溅射二段红莲业火连爆，斜切弹射+3次无损速度，神权独立乘 ×1.45',
      physSpec: { skillId: 'lotus_deity', lotusChainBlast: true, extraLosslessBounces: 3, divineXMult: 1.45 }
    }),
    makeDisguisedCard({
      id: 'h25_yangjian',
      fakeName: '三眼猎户',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '国运神匣尘封古画：牵细犬持三尖长刀的冷峻青年猎户，额间竖痕被当成刀疤。',
      name: '杨戬',
      trueTitle: '二郎显圣真君·杨戬',
      epithet: '清源妙道 · 二郎显圣真君',
      grade: 'SSR',
      chips: 650,
      school: 'volt',
      secondarySchool: 'iron',
      tags: ['volt', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h25.webp',
      motif: 'yangjian',
      trueCallQuote: '「天眼开阖紫雷诛邪——清源妙道二郎显圣真君·杨戬！」',
      perk: '【天眼哮天】落掌全桌降紫雷清零一切吸力，每麻痹1敌卡偷+1格气，神权独立乘 ×1.40',
      physSpec: { skillId: 'third_eye', globalLightningClearSuction: true, stealQiPerShock: 1.0, houndChaseResidual: true, divineXMult: 1.40 }
    }),
    makeDisguisedCard({
      id: 'h26_xingtian',
      fakeName: '无首持斧汉',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '国运神匣尘封古画：连头颅都没有、以双乳为目肚脐为口的残损持斧巨汉怪画。',
      name: '刑天',
      trueTitle: '上古战神·刑天',
      epithet: '猛志固常在 · 上古战神',
      grade: 'SSR',
      chips: 650,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h26.webp',
      motif: 'xingtian',
      trueCallQuote: '「刑天舞干戚，猛志固常在——上古不屈战神·刑天！」',
      perk: '【舞干戚】敌卡越重伤害越狂暴，已耗拍数≥2或豪赌局全局神权独立乘 ×1.85',
      physSpec: { skillId: 'war_god_axe', scaleWithEnemyMass: true, shotsUsedForDivineMult: 2, riskyTriggersDivineMult: true, divineXMult: 1.85 }
    })
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));

  // 旧存档 / 旧测试 ID 非枚举 fallback 映射（防 undefined 报错且保持 Object.keys(CARD_MAP).length === 26）
  const LEGACY_CARD_ALIASES = {
    n_bear: 'b02_turtle',
    n_fish: 'b01_sparrow',
    n_wind: 'b01_sparrow',
    n_bug: 'b03_frog',
    r_horse: 'b04_bear',
    r_pig: 'b04_bear',
    r_thunder: 'b06_hawk',
    r_flash: 'b06_hawk',
    nr_fire: 'b05_fox',
    nr_axe: 'b04_bear',
    nr_rain: 'b06_hawk',
    nr_oil: 'b05_fox',
    sr_bull: 'b10_rhino',
    sr_fan: 'b07_wolf',
    sr_bird: 'b08_ape',
    sr_roc: 'b07_wolf',
    hr_bow: 'h14_guanyu',
    hr_zhurong: 'h13_zhuge',
    pr_snake: 'b09_wyvern',
    pr_leizhenzi: 'b11_falcon',
    ur_axe: 'b10_rhino',
    ur_xiangyu: 'h17_xiangyu',
    sp_fan: 'b11_falcon',
    mr_sword: 'h19_chitu',
    fake_wukong: 'h23_wukong',
    fake_nuwa: 'h26_xingtian',
    fake_nezha: 'h24_nezha',
    fake_erlang: 'h25_yangjian'
  };
  for (const [legacyId, targetId] of Object.entries(LEGACY_CARD_ALIASES)) {
    if (!Object.prototype.hasOwnProperty.call(CARD_MAP, legacyId) && CARD_MAP[targetId]) {
      Object.defineProperty(CARD_MAP, legacyId, {
        value: CARD_MAP[targetId],
        enumerable: false,
        configurable: true
      });
    }
  }

  /* ==================== 7. 独立高清 WebP 单图加载与缓存 ==================== */
  const images = {};
  const artImages = {};
  const artCache = new Map();
  const texCache = new Map();

  function isImageReady(img) {
    return Boolean(img && (img.naturalWidth || img.width) > 0 && (img.naturalHeight || img.height) > 0);
  }

  function invalidateTexturesForArt(artSrc) {
    if (!artSrc) return;
    for (const [k, cv] of texCache.entries()) {
      if (cv && cv._artSrc === artSrc && !cv._artReady) {
        texCache.delete(k);
      }
    }
  }

  function clearTextureCache() {
    texCache.clear();
  }

  function resolveCard(cardOrId) {
    if (!cardOrId) return CARDS[0];
    if (typeof cardOrId === 'string') return CARD_MAP[cardOrId] || CARDS[0];
    if (cardOrId.def && cardOrId.def.id && CARD_MAP[cardOrId.def.id]) return CARD_MAP[cardOrId.def.id];
    if (cardOrId.cardId && CARD_MAP[cardOrId.cardId]) return CARD_MAP[cardOrId.cardId];
    if (cardOrId.id && CARD_MAP[cardOrId.id]) return CARD_MAP[cardOrId.id];
    return cardOrId;
  }

  function extractEntryRef(cardOrEntry) {
    if (cardOrEntry && typeof cardOrEntry === 'object' && (cardOrEntry.cardId || cardOrEntry.awakened !== undefined || cardOrEntry.peelStage !== undefined)) {
      if (!cardOrEntry.isDisguisedCard && cardOrEntry.cardId) return cardOrEntry;
      if (cardOrEntry.awakened !== undefined || cardOrEntry.peelStage !== undefined) return cardOrEntry;
    }
    return null;
  }

  function normalizeRenderArgs(peelOrOpts, maybeOpts) {
    if (typeof peelOrOpts === 'boolean') {
      return { ...(maybeOpts || {}), awakened: peelOrOpts, peelStage: peelOrOpts ? 1 : 0 };
    }
    if (typeof peelOrOpts === 'number') {
      return { ...(maybeOpts || {}), peelStage: peelOrOpts };
    }
    if (peelOrOpts && typeof peelOrOpts === 'object') {
      return maybeOpts && typeof maybeOpts === 'object'
        ? { ...peelOrOpts, ...maybeOpts }
        : peelOrOpts;
    }
    return maybeOpts && typeof maybeOpts === 'object' ? maybeOpts : {};
  }

  /**
   * 统一判定卡牌是否已唤出真名觉醒（兼容 awakened 布尔值与 peelStage >= 1 双向同步）
   */
  function isCardAwakened(cardOrEntry, peelOrOpts, maybeOpts) {
    const c = resolveCard(cardOrEntry);
    if (!c || (!c.isDisguisedCard && !c.isFake)) return true;
    const entry = extractEntryRef(cardOrEntry);
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);

    if (opts.awakened === true) return true;
    if (opts.peelStage !== undefined && Number(opts.peelStage) >= 1) return true;
    if (opts.awakened === false && !(Number(opts.peelStage) >= 1)) return false;
    if (opts.peelStage !== undefined && Number(opts.peelStage) <= 0 && opts.awakened === undefined) return false;

    const entryRef = opts.entry || entry;
    if (entryRef) {
      if (entryRef.awakened === true || Number(entryRef.peelStage || 0) >= 1) return true;
      if (entryRef.awakened === false && Number(entryRef.peelStage || 0) <= 0) return false;
    }
    return false;
  }

  function getCardArtSrc(cardOrId) {
    const c = resolveCard(cardOrId);
    return (c && c.artSrc) || 'assets/cards/w00.webp';
  }

  function requestCardArt(src, basePrefix = '') {
    if (!src) return Promise.resolve(null);
    const fullSrc = basePrefix ? (basePrefix + src) : src;
    const hit = artCache.get(src);
    if (hit) {
      if (hit.status === 'ready') return Promise.resolve(hit.img);
      if (hit.status === 'loading') return hit.promise;
    }
    if (typeof Image === 'undefined') {
      return Promise.resolve(null);
    }
    let resolveFn;
    const promise = new Promise((resolve) => { resolveFn = resolve; });
    const im = new Image();
    const record = { img: im, status: 'loading', promise };
    artCache.set(src, record);
    im.onload = () => {
      record.status = 'ready';
      artImages[src] = im;
      invalidateTexturesForArt(src);
      resolveFn(im);
    };
    im.onerror = () => {
      record.status = 'error';
      resolveFn(null);
    };
    im.src = fullSrc;
    return promise;
  }

  function getCardArtImage(src) {
    if (!src) return null;
    if (artImages[src] && isImageReady(artImages[src])) return artImages[src];
    const hit = artCache.get(src);
    if (hit && hit.status === 'ready' && isImageReady(hit.img)) {
      artImages[src] = hit.img;
      return hit.img;
    }
    if (!hit) requestCardArt(src);
    return null;
  }

  function collectAllCardArtPaths() {
    const set = new Set();
    for (const c of CARDS) {
      if (c.artSrc) set.add(c.artSrc);
    }
    return Array.from(set);
  }

  async function preloadCardArts(basePrefix = '') {
    const paths = collectAllCardArtPaths();
    if (typeof Image === 'undefined') return paths;
    await Promise.all(paths.map((src) => requestCardArt(src, basePrefix)));
    return paths;
  }

  async function loadImages(basePath = '../web/assets/', cardBasePrefix = '') {
    const names = [
      'board', 'kiosk', 'hands', 'back', 'pack', 'packlake', 'packsky', 'packtime',
      'effects', 'rivals', 'relics'
    ];
    const baseLoad = typeof Image === 'undefined'
      ? Promise.resolve()
      : Promise.all(names.map((key) => new Promise((resolve) => {
          const im = new Image();
          im.onload = () => { images[key] = im; resolve(); };
          im.onerror = () => { resolve(); };
          im.src = basePath + key + '.webp';
        })));
    await Promise.all([baseLoad, preloadCardArts(cardBasePrefix)]);
  }

  function drawImageCover(ctx, img, dx, dy, dw, dh, alignX = 0.5, alignY = 0.5) {
    if (!ctx || !img || dw <= 0 || dh <= 0) return false;
    const sw = Number(img.naturalWidth || img.width) || 0;
    const sh = Number(img.naturalHeight || img.height) || 0;
    if (sw <= 0 || sh <= 0) return false;

    const srcRatio = sw / sh;
    const dstRatio = dw / dh;
    let sx = 0;
    let sy = 0;
    let sWidth = sw;
    let sHeight = sh;

    if (srcRatio > dstRatio) {
      sWidth = sh * dstRatio;
      sx = (sw - sWidth) * Math.max(0, Math.min(1, alignX));
    } else if (srcRatio < dstRatio) {
      sHeight = sw / dstRatio;
      sy = (sh - sHeight) * Math.max(0, Math.min(1, alignY));
    }

    ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
    return true;
  }

  /* ==================== 8. 双态底劲与面板信息计算（getCardStats & displayInfo） ==================== */
  function getCardStats(cardOrId, peelOrOpts, maybeOpts) {
    const card = resolveCard(cardOrId);
    const entryFallback = extractEntryRef(cardOrId);
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);

    const isDisguisedCard = Boolean(card.isDisguisedCard || card.isFake);
    const awakened = isCardAwakened(cardOrId, opts);
    const isDisguised = isDisguisedCard && !awakened;
    const peelStage = isDisguisedCard ? (awakened ? 1 : 0) : 0;

    const modObj = resolveMod(opts.modId !== undefined ? opts.modId : entryFallback?.modId);
    const bonusPower = Math.max(0, Math.round(Number(opts.bonusPower ?? entryFallback?.bonusPower ?? 0) || 0));

    const trueChips = Math.max(1, Number(card.chips ?? card.power) || 20);
    const fakeChips = Math.max(1, Number(card.fakeChips ?? card.fakePower) || 20);
    const baseChips = isDisguised ? fakeChips : trueChips;
    const modChips = modObj ? Math.max(0, Number(modObj.addChips) || 0) : 0;
    const modMult = modObj ? Math.max(0, Number(modObj.addMult) || 0) : 0;
    const modXMult = modObj ? Math.max(1, Number(modObj.xMult) || 1) : 1.0;

    const totalChips = baseChips + modChips + bonusPower;
    const activeGradeId = isDisguised ? (card.fakeGrade || 'N') : card.grade;
    const gr = GRADE_MAP[activeGradeId] || GRADE_MAP.N;
    const trueGr = GRADE_MAP[card.grade] || gr;

    const parts = [];
    if (isDisguised) {
      parts.push(`伪标 ${gr.rankTag} 底劲 ${baseChips}`);
      parts.push(`唤出真名觉醒 → ${trueGr.rankTag} ${trueChips}`);
    } else {
      parts.push(`${gr.rankTag} ${gr.title} 底劲 ${baseChips}`);
    }
    if (bonusPower > 0) parts.push(`历战 +${bonusPower}`);
    if (modObj) {
      if (modChips > 0) parts.push(`${modObj.name} +${modChips}底劲`);
      else if (modXMult > 1) parts.push(`${modObj.name} ×${modXMult.toFixed(2)}`);
      else parts.push(modObj.name);
    }

    return {
      chips: totalChips,
      baseChips,
      trueChips,
      fakeChips: isDisguisedCard ? fakeChips : baseChips,
      atk: totalChips,
      baseAtk: baseChips,
      modBonus: modChips,
      modChips,
      modMult,
      modXMult,
      stars: 1,
      starMult: 1.0,
      peelMult: 1.0,
      peelStage,
      awakened,
      isDisguised,
      grade: activeGradeId,
      rankTag: gr.rankTag,
      modId: modObj ? modObj.id : null,
      modName: modObj ? modObj.name : '',
      nextStarAtk: null,
      nextPeelAtk: isDisguised ? (trueChips + modChips + bonusPower) : null,
      nextPeelLocked: false,
      nextPeelLabel: isDisguised ? '唤出真名 · 撕碎假标' : '',
      starGainPct: 0,
      nextStarGain: 0,
      summary: `底劲 ${totalChips}（${parts.join(' · ')}）`
    };
  }

  function displayInfo(cardOrId, peelOrOpts, maybeOpts) {
    const c = resolveCard(cardOrId);
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);
    const isDisguisedCard = Boolean(c.isDisguisedCard || c.isFake);
    const awakened = isCardAwakened(cardOrId, opts);
    const isDisguised = isDisguisedCard && !awakened;
    const stats = getCardStats(cardOrId, opts);

    if (isDisguised) {
      const fg = GRADE_MAP[c.fakeGrade || 'N'] || GRADE_MAP.N;
      const tg = GRADE_MAP[c.grade] || GRADE_MAP.HR;
      return {
        id: c.id,
        grade: fg.id,
        gradeObj: fg,
        rankTag: fg.rankTag,
        title: c.fakeName,
        name: c.fakeName,
        cardFaceName: c.fakeName,
        epithet: '世俗错标',
        tag: '无灵废画',
        sealText: '无灵废画',
        artSrc: getCardArtSrc(c),
        chips: stats.chips,
        baseChips: stats.baseChips,
        power: stats.chips,
        realAtk: stats.trueChips,
        trueName: c.name,
        trueTitle: c.trueTitle || c.name,
        trueGrade: tg.id,
        trueRankTag: tg.rankTag,
        trueChips: c.chips,
        trueCallQuote: c.trueCallQuote || '',
        unlockLabel: '唤出真名即可震碎假标',
        locked: false,
        awakened: false,
        isDisguised: true
      };
    }

    const gr = GRADE_MAP[c.grade] || GRADE_MAP.N;
    return {
      id: c.id,
      grade: gr.id,
      gradeObj: gr,
      rankTag: gr.rankTag,
      title: isDisguisedCard ? (c.trueTitle || c.name) : c.name,
      name: c.name,
      cardFaceName: c.name,
      epithet: c.epithet || `${gr.rankTag} · ${gr.title}`,
      tag: `${gr.rankTag} ${gr.title}`,
      sealText: '',
      artSrc: getCardArtSrc(c),
      chips: stats.chips,
      baseChips: stats.baseChips,
      power: stats.chips,
      realAtk: stats.chips,
      trueName: c.name,
      trueTitle: c.trueTitle || c.name,
      trueGrade: gr.id,
      trueRankTag: gr.rankTag,
      trueChips: c.chips,
      trueCallQuote: c.trueCallQuote || '',
      unlockLabel: '',
      locked: false,
      awakened: true,
      isDisguised: false
    };
  }

  /* ==================== 9. P5 刀锋质感 + 国潮剪影矢量兜底 + 双态卡面渲染 ==================== */
  function poly(g, pts, fill, stroke, lw = 1) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  }

  function box(g, x, y, w, h, r, fill, stroke, lw = 1) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }

  function star(g, x, y, r, n, color, inner = 0.46) {
    const pts = [];
    for (let i = 0; i < 2 * n; i++) {
      const a = (PI * i) / n - PI * 0.5;
      pts.push([x + r * Math.cos(a) * (i % 2 ? inner : 1), y + r * Math.sin(a) * (i % 2 ? inner : 1)]);
    }
    poly(g, pts, color);
  }

  function strokeText(g, s, x, y, size, color, edge, lw = 3, fontFam = fonts) {
    g.font = `900 ${size}px ${fontFam}`;
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (edge && lw > 0) {
      g.lineWidth = lw;
      g.strokeStyle = edge;
      g.strokeText(s, x, y);
    }
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  function parseScars(scars) {
    if (!scars || typeof scars !== 'object') {
      return { killStars: 0, veteranTier: 0, totalFlips: 0, bestDmg: 0, cacheTag: '' };
    }
    const rawKills = Array.isArray(scars.bossKills)
      ? scars.bossKills.filter(Boolean)
      : (typeof scars.bossKills === 'number' ? new Array(Math.max(0, Math.floor(scars.bossKills))).fill('1') : []);
    const killStars = clampInt(rawKills.length, 0, 3);
    const totalFlips = Math.max(0, Math.floor(Number(scars.totalFlips) || 0));
    const bestDmg = Math.max(0, Math.floor(Number(scars.bestDmg) || 0));
    const veteranTier = totalFlips >= 30 ? 2 : totalFlips >= 12 ? 1 : 0;
    const cacheTag = (killStars || veteranTier) ? `_k${killStars}v${veteranTier}` : '';
    return { killStars, veteranTier, totalFlips, bestDmg, cacheTag };
  }

  /**
   * 14张华夏卡 & 战兽卡的华丽国潮剪影 / 纹章矢量兜底绘制（绝不黑块报错！）
   */
  function drawHuaxiaMotifSilhouette(g, motif, cx, cy, mainCol, subCol, inkCol, isDisguised) {
    g.save();
    g.translate(cx, cy);
    g.lineCap = 'round';
    g.lineJoin = 'round';

    // 背光神环 / 八卦古阵盘
    g.save();
    g.strokeStyle = subCol;
    g.globalAlpha = isDisguised ? 0.22 : 0.45;
    g.lineWidth = isDisguised ? 1.5 : 2.2;
    g.beginPath();
    g.arc(0, -6, 52, 0, PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(0, -6, 42, 0, PI * 2);
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (PI * i) / 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * 42, -6 + Math.sin(a) * 42);
      g.lineTo(Math.cos(a) * 52, -6 + Math.sin(a) * 52);
      g.stroke();
    }
    g.restore();

    switch (motif) {
      case 'zhuge': {
        // 羽扇纶巾 + 八卦风璇
        poly(g, [[-34, 58], [-20, -4], [-8, -22], [8, -22], [22, -4], [38, 58]], inkCol, mainCol, 2.2);
        // 纶巾冠
        poly(g, [[-11, -44], [11, -44], [14, -22], [-14, -22]], inkCol, mainCol, 2);
        // 鹅毛羽扇（醒目视觉焦点）
        poly(g, [[8, 6], [42, -26], [52, -8], [40, 14], [14, 16]], mainCol, inkCol, 2);
        g.strokeStyle = subCol;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(4, 18);
        g.lineTo(38, -12);
        g.stroke();
        break;
      }
      case 'guanyu': {
        // 武圣披风 + 青龙偃月长刀斜劈
        poly(g, [[-36, 58], [-24, -10], [0, -28], [26, -8], [38, 58]], inkCol, mainCol, 2.2);
        // 美髯飘拂
        poly(g, [[-6, -16], [8, -14], [18, 22], [2, 28], [-8, 8]], inkCol, subCol, 1.6);
        // 青龙偃月刀大弧刃
        g.strokeStyle = mainCol;
        g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(-46, 54);
        g.lineTo(34, -44);
        g.stroke();
        poly(g, [[26, -36], [48, -62], [54, -40], [38, -20]], mainCol, inkCol, 1.8);
        break;
      }
      case 'huo': {
        // 冠军侯银枪破阵 + 疾电披风
        poly(g, [[-44, 24], [-10, -18], [20, -10], [30, 56], [-32, 56]], inkCol, mainCol, 2.2);
        poly(g, [[-8, -38], [10, -34], [6, -16], [-10, -18]], inkCol, subCol, 2);
        // 贯穿斜枪 + 枪缨
        poly(g, [[-18, -10], [4, -18], [-12, -26]], subCol);
        g.strokeStyle = mainCol;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(-52, 42);
        g.lineTo(52, -48);
        g.stroke();
        poly(g, [[42, -40], [58, -54], [48, -32]], '#FAF6EE', mainCol, 1.4);
        break;
      }
      case 'hanxin': {
        // 兵仙帅旗 + 国士无双将印剑影
        g.strokeStyle = mainCol;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(-26, 58);
        g.lineTo(-26, -54);
        g.stroke();
        poly(g, [[-26, -52], [38, -38], [24, -16], [42, 0], [-26, -8]], mainCol, inkCol, 2);
        strokeText(g, '帅', 4, -27, 22, inkCol, subCol, 1.5, serifFonts);
        poly(g, [[-14, 58], [-4, 4], [18, 4], [30, 58]], inkCol, subCol, 2);
        break;
      }
      case 'xiangyu': {
        // 霸王重瞳金芒 + 天龙破城戟与巨鼎
        poly(g, [[-44, 58], [-32, -14], [0, -32], [32, -14], [44, 58]], inkCol, mainCol, 2.5);
        // 霸王重瞳双金星
        star(g, -7, -20, 4.5, 4, mainCol, 0.35);
        star(g, 7, -20, 4.5, 4, mainCol, 0.35);
        // 霸王戟
        g.strokeStyle = mainCol;
        g.lineWidth = 3.8;
        g.beginPath();
        g.moveTo(32, 56);
        g.lineTo(22, -56);
        g.stroke();
        poly(g, [[22, -46], [44, -52], [38, -24], [24, -28]], mainCol, inkCol, 1.8);
        break;
      }
      case 'lvbu': {
        // 双翎紫金冠 + 方天画戟
        poly(g, [[-38, 58], [-24, -12], [0, -26], [24, -12], [38, 58]], inkCol, mainCol, 2.3);
        // 雉尾双长翎
        g.strokeStyle = subCol;
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(-4, -30);
        g.quadraticCurveTo(-36, -64, -54, -36);
        g.moveTo(4, -30);
        g.quadraticCurveTo(36, -64, 54, -36);
        g.stroke();
        // 方天画戟双月牙
        g.strokeStyle = mainCol;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(-36, 52);
        g.lineTo(36, -50);
        g.stroke();
        poly(g, [[22, -32], [40, -34], [32, -16]], mainCol);
        poly(g, [[18, -36], [14, -52], [30, -44]], mainCol);
        break;
      }
      case 'chitu': {
        // 胭脂赤兔踏火飞驰
        poly(g, [[-44, 34], [-22, -4], [4, -12], [18, -44], [36, -34], [26, -8], [44, 24], [18, 52], [-28, 52]], inkCol, mainCol, 2.4);
        poly(g, [[4, -38], [-18, -48], [-8, -24]], subCol);
        poly(g, [[-26, 8], [-54, -8], [-42, 22]], subCol);
        break;
      }
      case 'bajiao': {
        // 翠云芭蕉宝扇 + 狂飙风卷
        poly(g, [[0, 36], [-38, -8], [-26, -48], [0, -60], [26, -48], [38, -8]], mainCol, inkCol, 2.4);
        g.strokeStyle = inkCol;
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(0, 54);
        g.lineTo(0, -46);
        g.moveTo(0, -6);
        g.lineTo(-22, -26);
        g.moveTo(0, -18);
        g.lineTo(22, -36);
        g.stroke();
        break;
      }
      case 'fenghuo': {
        // 乾坤风火双轮
        for (const [ox, oy, rad] of [[-16, 8, 28], [18, -12, 28]]) {
          g.strokeStyle = mainCol;
          g.lineWidth = 4.5;
          g.beginPath();
          g.arc(ox, oy, rad, 0, PI * 2);
          g.stroke();
          star(g, ox, oy, rad * 0.72, 6, subCol, 0.36);
          star(g, ox, oy, rad * 0.35, 6, inkCol, 0.45);
        }
        break;
      }
      case 'bagua': {
        // 兜率八卦炼丹铜炉 + 六丁神火
        poly(g, [[-26, -34], [26, -34], [34, -22], [-34, -22]], mainCol, inkCol, 2);
        poly(g, [[-38, -20], [38, -20], [30, 30], [-30, 30]], inkCol, mainCol, 2.6);
        poly(g, [[-24, 30], [-32, 54], [-18, 54]], mainCol);
        poly(g, [[24, 30], [32, 54], [18, 54]], mainCol);
        star(g, 0, 4, 16, 8, subCol, 0.45);
        poly(g, [[0, -62], [14, -40], [4, -34], [-12, -42]], subCol);
        break;
      }
      case 'wukong': {
        // 齐天大圣凤翅紫金冠 + 如意金箍棒擎天
        poly(g, [[-38, 58], [-22, -12], [0, -28], [22, -12], [38, 58]], inkCol, mainCol, 2.6);
        // 紧箍与双凤翅翎
        g.strokeStyle = '#FFD43B';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(-14, -28);
        g.lineTo(14, -28);
        g.moveTo(-6, -30);
        g.quadraticCurveTo(-40, -70, -56, -32);
        g.moveTo(6, -30);
        g.quadraticCurveTo(40, -70, 56, -32);
        g.stroke();
        // 如意金箍棒横贯天穹
        g.save();
        g.rotate(-0.52);
        box(g, -6, -66, 12, 132, 3, mainCol, inkCol, 2);
        box(g, -6, -42, 12, 84, 1, '#E60012', mainCol, 1.4);
        g.restore();
        break;
      }
      case 'nezha': {
        // 三坛海会大神 · 混天绫红莲法相 + 火尖枪
        for (let i = -2; i <= 2; i++) {
          g.save();
          g.rotate(i * 0.36);
          poly(g, [[0, 16], [-12, -32], [0, -54], [12, -32]], i % 2 === 0 ? subCol : mainCol, inkCol, 1.5);
          g.restore();
        }
        poly(g, [[-26, 58], [-16, -6], [0, -20], [16, -6], [26, 58]], inkCol, mainCol, 2.4);
        g.strokeStyle = '#E60012';
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(0, -10, 44, PI * 0.85, PI * 2.15);
        g.stroke();
        break;
      }
      case 'yangjian': {
        // 二郎显圣真君 · 额间紫雷天眼 + 三尖两刃刀
        poly(g, [[-38, 58], [-22, -12], [0, -28], [22, -12], [38, 58]], inkCol, mainCol, 2.5);
        // 额顶开阖天眼神芒
        poly(g, [[0, -56], [8, -42], [0, -28], [-8, -42]], '#FAF6EE', mainCol, 2);
        // 三尖两刃神锋
        g.strokeStyle = mainCol;
        g.lineWidth = 3.4;
        g.beginPath();
        g.moveTo(-36, 54);
        g.lineTo(34, -46);
        g.stroke();
        poly(g, [[30, -40], [48, -60], [42, -34]], '#FAF6EE', mainCol, 1.5);
        poly(g, [[24, -44], [34, -62], [34, -44]], mainCol);
        break;
      }
      case 'xingtian': {
        // 上古战神刑天 · 巨斧干戚劈天（无首战躯，胸膛双目燃火）
        poly(g, [[-48, 58], [-42, -24], [-16, -32], [0, -24], [16, -32], [42, -24], [48, 58]], inkCol, mainCol, 2.8);
        // 双目烈焰与战吼纹
        star(g, -16, -4, 6.2, 4, subCol, 0.38);
        star(g, 16, -4, 6.2, 4, subCol, 0.38);
        poly(g, [[-14, 18], [0, 12], [14, 18], [0, 26]], subCol);
        // 巨型战斧与玄盾
        poly(g, [[26, -48], [58, -32], [52, 8], [24, -12]], mainCol, inkCol, 2.2);
        box(g, -54, -18, 22, 54, 4, inkCol, mainCol, 2.4);
        break;
      }
      default: {
        poly(g, [[0, -40], [32, 0], [0, 40], [-32, 0]], inkCol, mainCol, 2.6);
        break;
      }
    }
    g.restore();
  }

  function drawFallbackSpiritArt(g, c, ax, ay, aw, ah, sch, gr, isDisguised) {
    const cx = ax + aw * 0.5;
    const cy = ay + ah * 0.48;

    if (isDisguised) {
      // 未唤真名：泛黄斑驳陈旧灵砂宣纸底
      const bg = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
      bg.addColorStop(0, '#cfc3a6');
      bg.addColorStop(0.52, '#b5a687');
      bg.addColorStop(1, '#8c7d63');
      g.fillStyle = bg;
      g.fillRect(ax, ay, aw, ah);

      // 灵砂纸陈年暗纹与折痕
      g.save();
      g.strokeStyle = 'rgba(72, 58, 40, 0.18)';
      g.lineWidth = 1.1;
      for (let y = ay + 14; y < ay + ah; y += 18) {
        g.beginPath();
        g.moveTo(ax, y);
        g.lineTo(ax + aw, y + ((y % 36 === 0) ? 4 : -3));
        g.stroke();
      }
      g.restore();

      // 褪色水墨古画剪影
      if (c.isDisguisedCard || c.isFake) {
        drawHuaxiaMotifSilhouette(g, c.motif, cx, cy + 4, '#594e3f', '#786a56', '#3d352b', true);
      } else {
        poly(g, [[cx, cy - 36], [cx + 28, cy], [cx, cy + 36], [cx - 28, cy]], '#4a4338', '#786d5c', 2.2);
        strokeText(g, sch.key, cx, cy + 1, 24, '#dfd5c0', '#2b251e', 3);
      }
      return;
    }

    // 已唤真名 / 凡俗战兽：P5 国潮高反差流光日轮背景
    const bg = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
    if (gr.id === 'SSR') {
      bg.addColorStop(0, '#360508');
      bg.addColorStop(0.5, '#8c0b12');
      bg.addColorStop(1, '#120407');
    } else if (gr.id === 'MR') {
      bg.addColorStop(0, '#073b36');
      bg.addColorStop(0.55, '#0f2027');
      bg.addColorStop(1, '#090b10');
    } else if (gr.id === 'UR') {
      bg.addColorStop(0, '#592202');
      bg.addColorStop(0.5, '#1f1008');
      bg.addColorStop(1, '#0b090d');
    } else if (gr.id === 'HR') {
      bg.addColorStop(0, '#2e1159');
      bg.addColorStop(0.55, '#160d29');
      bg.addColorStop(1, '#0a0910');
    } else {
      bg.addColorStop(0, sch.ink);
      bg.addColorStop(0.58, '#14121a');
      bg.addColorStop(1, '#09090d');
    }
    g.fillStyle = bg;
    g.fillRect(ax, ay, aw, ah);

    // P5 对角破空锋线与赤金日轮
    g.save();
    g.globalAlpha = gr.idx >= 4 ? 0.34 : 0.24;
    const stripeCol = gr.id === 'SSR' ? '#FFD43B' : (gr.edgeAccent || sch.color);
    poly(g, [[ax - 12, ay + ah * 0.74], [ax + aw + 12, ay + ah * 0.20], [ax + aw + 12, ay + ah * 0.38], [ax - 12, ay + ah * 0.92]], stripeCol);
    g.restore();

    if (gr.idx >= 4) {
      // 国潮背光烈阳圆轮
      const sunGrad = g.createRadialGradient(cx, cy - 8, 8, cx, cy - 8, 66);
      sunGrad.addColorStop(0, gr.id === 'SSR' ? 'rgba(255, 232, 120, 0.72)' : 'rgba(255, 214, 102, 0.48)');
      sunGrad.addColorStop(0.65, gr.id === 'SSR' ? 'rgba(230, 0, 18, 0.32)' : 'rgba(230, 0, 18, 0.14)');
      sunGrad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = sunGrad;
      g.fillRect(ax, ay, aw, ah);
    }

    if (c.isDisguisedCard || c.isFake) {
      const mainCol = gr.id === 'SSR' ? '#FFE066' : gr.id === 'MR' ? '#52F2D2' : gr.id === 'UR' ? '#FFD24C' : '#E8C266';
      const subCol = gr.id === 'SSR' ? '#FF3B24' : sch.color;
      drawHuaxiaMotifSilhouette(g, c.motif, cx, cy + 4, mainCol, subCol, '#0B0B0F', false);
    } else {
      poly(g, [[cx, cy - 38], [cx + 30, cy], [cx, cy + 38], [cx - 30, cy]], '#0B0B0F', gr.glow || sch.color, 2.6);
      strokeText(g, sch.key, cx, cy + 1, 26, sch.color, '#0B0B0F', 3.5);
    }
  }

  /**
   * 未唤真名态专属：斜盖残破朱砂暗印「无灵废画」
   */
  function drawBrokenCinnabarSeal(g, x, y) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.26); // 斜盖 -15°
    g.globalAlpha = 0.84;

    // 外层残破朱砂方印框（故意留缺口营造斑驳旧印章质感）
    g.strokeStyle = '#9e231b';
    g.fillStyle = 'rgba(148, 28, 20, 0.14)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.rect(-46, -18, 92, 36);
    g.fill();

    g.setLineDash([22, 4, 15, 5, 30, 4]);
    g.strokeRect(-46, -18, 92, 36);
    g.lineWidth = 1.2;
    g.setLineDash([16, 3, 24, 5]);
    g.strokeRect(-42.5, -14.5, 85, 29);
    g.setLineDash([]);

    // 古印篆隶风「无灵废画」
    g.font = `900 15.5px ${serifFonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#9e2018';
    g.fillText('无灵废画', 0, 1);
    g.restore();
  }

  /**
   * 未唤真名态专属：左上角歪斜粘贴的劣质泛黄假等级贴纸（①N / ②R）
   */
  function drawCrookedFakeSticker(g, rankTag) {
    g.save();
    g.translate(33, 24);
    g.rotate(-0.13); // 歪斜贴纸角

    // 贴纸翘角投影
    g.fillStyle = 'rgba(15, 12, 8, 0.48)';
    poly(g, [[-27, -15], [29, -15], [26, 17], [-28, 15]], 'rgba(15, 12, 8, 0.48)');

    // 泛黄粗糙旧纸贴底
    poly(g, [[-28, -16], [27, -16], [27, 9], [19, 16], [-28, 15]], '#dfd3b6', '#5e5343', 1.8);
    // 右下微卷折角
    poly(g, [[19, 16], [27, 9], [18, 8]], '#b8aa8c', '#5e5343', 1.2);

    // 歪斜旧铅字印章号（①N / ②R）
    strokeText(g, rankTag, -1, 0, 19.5, '#2b241d', '#efe6cf', 1.5);
    g.restore();
  }

  /**
   * 渲染高清 320×448 P5 × 国潮双态卡面（零像素回读 · 100% file:// 离线安全）
   */
  function renderCardTexture(card, peelOrOpts, maybeOpts) {
    if (typeof document === 'undefined') {
      return { width: 320, height: 448, _mock: true };
    }
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);
    const c = resolveCard(card);
    const entryFallback = extractEntryRef(card);

    const awakened = isCardAwakened(card, opts);
    const isDisguisedCard = Boolean(c.isDisguisedCard || c.isFake);
    const isDisguised = isDisguisedCard && !awakened;
    const forceBack = Boolean(opts.back);
    const showAnomaly = opts.showAnomaly !== false;
    const modObj = resolveMod(opts.modId !== undefined ? opts.modId : entryFallback?.modId);
    const bonusPower = Math.max(0, Math.round(Number(opts.bonusPower ?? entryFallback?.bonusPower ?? 0) || 0));
    const scarInfo = parseScars(opts.scars ?? opts.entry?.scars ?? entryFallback?.scars);

    const artSrc = getCardArtSrc(c);
    const artImg = forceBack ? null : getCardArtImage(artSrc);
    const artReady = isImageReady(artImg);

    const key = forceBack
      ? 'BACK_V6_P5_DESTINY'
      : `${c.id}_aw${awakened ? 1 : 0}_a${showAnomaly ? 1 : 0}_bp${bonusPower}${modObj ? `_m${modObj.id}` : ''}${scarInfo.cacheTag}`;

    if (texCache.has(key)) {
      const cached = texCache.get(key);
      if (forceBack || cached._artReady || !artReady) {
        return cached;
      }
      texCache.delete(key);
    }
    if (texCache.size > 180) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 448;
    cv._artSrc = forceBack ? '' : artSrc;
    cv._artReady = forceBack ? isImageReady(images.back) : artReady;
    const g = cv.getContext('2d');
    g.scale(1.6, 1.6); // 内部逻辑坐标 200 × 280
    g.lineJoin = 'round';

    // -------------------- 卡背渲染 --------------------
    if (forceBack) {
      box(g, 1, 1, 198, 278, 9, null);
      g.save();
      g.clip();
      if (isImageReady(images.back)) {
        drawImageCover(g, images.back, 0, 0, 200, 280, 0.5, 0.5);
      } else {
        g.fillStyle = '#0B0B0F';
        g.fillRect(0, 0, 200, 280);
        poly(g, [[0, 182], [200, 72], [200, 122], [0, 232]], '#E60012');
        star(g, 100, 140, 36, 8, '#FFD447', 0.44);
        star(g, 100, 140, 22, 8, '#0B0B0F', 0.44);
      }
      g.restore();
      box(g, 2, 2, 196, 276, 8, null, '#0B0B0F', 3.4);
      box(g, 4.5, 4.5, 191, 271, 6.5, null, '#ffcf6c', 1.8);
      texCache.set(key, cv);
      return cv;
    }

    const info = displayInfo(c, { ...opts, awakened, modId: modObj?.id || null, bonusPower });
    const gr = info.gradeObj || GRADE_MAP.N;
    const sch = SCHOOLS[normalizeSchool(c.school)] || SCHOOLS.wind;
    const matObj = MATERIALS[normalizeMaterial(c.mat)] || MATERIALS.thin;
    const isHighMyth = !isDisguised && gr.idx >= 4; // HR / UR / MR / SSR 全幅史诗版式

    // -------------------- 1. 外框：灰旧灵砂纸框 vs P5 烫金/朱红刀锋金属框 --------------------
    const ramp = g.createLinearGradient(8, 0, 192, 280);
    const palette = isDisguised
      ? ['#c9bfa8', '#857b68', '#d6ccb6', '#544d40', '#ab9f88']
      : gr.metal;
    palette.forEach((v, i) => ramp.addColorStop(i / (palette.length - 1), v));

    box(g, 1.5, 1.5, 197, 277, 10, ramp, '#0B0B0F', 3.2);
    const innerEdgeCol = isDisguised
      ? '#595042'
      : (gr.id === 'SSR' ? '#FFD447' : gr.id === 'UR' ? '#E60012' : gr.edgeAccent || '#28232a');
    box(g, 6.2, 6.2, 187.6, 267.6, 5.5, isDisguised ? '#afa38c' : '#0B0B0F', innerEdgeCol, isHighMyth ? 2.2 : 1.6);

    // -------------------- 2. 插画窗（高清立绘 drawImageCover / 国潮剪影兜底） --------------------
    g.save();
    const ax = isHighMyth ? 7 : 8.5;
    const ay = isHighMyth ? 7 : 8.5;
    const aw = 200 - ax * 2;
    const ah = isHighMyth ? 248 : 210;

    if (isHighMyth) {
      box(g, ax, ay, aw, 280 - ay * 2, 4.5, null);
    } else {
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + aw, ay);
      g.lineTo(ax + aw, 204);
      g.lineTo(ax, 215);
      g.closePath();
    }
    g.clip();

    if (artReady) {
      if (isDisguised) {
        // 灰旧泛黄灵砂纸滤镜
        g.filter = 'sepia(58%) saturate(38%) contrast(92%) brightness(86%)';
      } else if (gr.id === 'SSR') {
        g.filter = 'saturate(114%) contrast(108%)';
      } else if (gr.idx >= 4) {
        g.filter = 'saturate(108%) contrast(104%)';
      } else {
        g.filter = 'none';
      }
      drawImageCover(g, artImg, ax, ay, aw, ah, 0.5, isHighMyth ? 0.42 : 0.48);
      g.filter = 'none';

      if (isDisguised) {
        // 泛黄宣纸沙砾蒙版
        const paperTint = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
        paperTint.addColorStop(0, 'rgba(212, 196, 161, 0.34)');
        paperTint.addColorStop(1, 'rgba(138, 121, 93, 0.44)');
        g.fillStyle = paperTint;
        g.fillRect(ax, ay, aw, ah);
      }
    } else {
      drawFallbackSpiritArt(g, c, ax, ay, aw, ah, sch, gr, isDisguised);
    }

    // 底部渐暗承接斜切名牌
    if (isDisguised) {
      const dustVig = g.createLinearGradient(0, 168, 0, 220);
      dustVig.addColorStop(0, 'rgba(46, 39, 30, 0)');
      dustVig.addColorStop(1, 'rgba(46, 39, 30, 0.55)');
      g.fillStyle = dustVig;
      g.fillRect(ax, 168, aw, 54);

      // 斜盖残破朱砂暗印「无灵废画」
      drawBrokenCinnabarSeal(g, 122, 168);

      // 唯有穿越者主角能察觉的一丝暗金灵韵微光裂痕
      if (showAnomaly) {
        g.save();
        g.strokeStyle = 'rgba(255, 212, 92, 0.85)';
        g.shadowColor = '#ffaa1e';
        g.shadowBlur = 7;
        g.lineWidth = 1.9;
        g.beginPath();
        g.moveTo(186, 178);
        g.lineTo(170, 192);
        g.lineTo(175, 199);
        g.lineTo(158, 210);
        g.stroke();
        g.restore();
      }
    } else {
      const shadow = g.createLinearGradient(0, isHighMyth ? 148 : 172, 0, 273);
      shadow.addColorStop(0, 'rgba(11,11,15,0)');
      shadow.addColorStop(0.55, isHighMyth ? 'rgba(11,11,15,0.72)' : 'rgba(11,11,15,0.52)');
      shadow.addColorStop(1, 'rgba(11,11,15,0.97)');
      g.fillStyle = shadow;
      g.fillRect(ax, isHighMyth ? 148 : 172, aw, 126);

      // 高阶金属斜扫光与神环边框工艺
      const sweep = g.createLinearGradient(0, 6, 175, 245);
      sweep.addColorStop(0, 'rgba(255,255,255,0.08)');
      sweep.addColorStop(0.22, 'rgba(255,255,255,0)');
      sweep.addColorStop(0.62, 'rgba(255,255,255,0)');
      sweep.addColorStop(0.74, gr.id === 'SSR' ? 'rgba(255,230,130,0.34)' : isHighMyth ? 'rgba(255,244,186,0.24)' : 'rgba(255,255,255,0.10)');
      sweep.addColorStop(0.86, 'rgba(255,255,255,0)');
      g.fillStyle = sweep;
      g.fillRect(ax, ay, aw, 266);

      if (gr.id === 'HR' || gr.id === 'UR' || gr.id === 'MR' || gr.id === 'SSR') {
        g.strokeStyle = gr.id === 'SSR' ? 'rgba(255, 212, 71, 0.55)' : gr.id === 'MR' ? 'rgba(50, 230, 197, 0.45)' : 'rgba(255, 224, 130, 0.40)';
        g.lineWidth = gr.id === 'SSR' ? 1.8 : 1.3;
        g.strokeRect(11.5, 11.5, 177, 186);
      }
    }
    g.restore();

    // -------------------- 3. P5 斜切名牌底座 + 双刀锋分割线 --------------------
    const plateFill = isDisguised
      ? '#2b261f'
      : (gr.id === 'SSR' ? 'rgba(20, 4, 6, 0.93)' : isHighMyth ? 'rgba(11, 11, 16, 0.90)' : '#0B0B0F');
    const slashAccent = isDisguised
      ? '#8a7c66'
      : (gr.id === 'SSR' ? '#E60012' : gr.id === 'MR' ? '#24d6b5' : gr.id === 'UR' ? '#FFB81C' : gr.id === 'HR' ? '#b06bff' : '#E60012');

    poly(g, [[7, 214], [193, 202], [193, 273], [7, 273]], plateFill);
    poly(g, [[7, 212], [193, 200], [193, 202.4], [7, 214.4]], isDisguised ? '#cfc3a8' : (gr.id === 'SSR' ? '#FFD447' : '#FAF6EE'));
    poly(g, [[7, 214.4], [193, 202.4], [193, 207.2], [7, 219.2]], slashAccent);

    // SSR 专属四角炽金神纹刀翼
    if (!isDisguised && gr.id === 'SSR') {
      poly(g, [[6, 198], [24, 205], [14, 214], [6, 214]], '#FFD447');
      poly(g, [[194, 188], [176, 195], [186, 203], [194, 203]], '#FFD447');
    }

    // -------------------- 4. 历战金棱边（累计掀翻 >= 12 次） --------------------
    if (scarInfo.veteranTier >= 1) {
      g.save();
      const scarGrad = g.createLinearGradient(6, 10, 194, 270);
      scarGrad.addColorStop(0, '#ffe880');
      scarGrad.addColorStop(0.3, '#ff5533');
      scarGrad.addColorStop(0.6, '#faf6ee');
      scarGrad.addColorStop(1, '#ffd43b');
      g.shadowColor = '#ffaa28';
      g.shadowBlur = scarInfo.veteranTier >= 2 ? 7 : 4;
      box(g, 4.5, 4.5, 191, 271, 8, null, scarGrad, scarInfo.veteranTier >= 2 ? 2.3 : 1.6);
      g.restore();
    }

    // -------------------- 5. 左上角：歪斜假标贴纸 vs P5 刀锋高阶位格牌 --------------------
    if (isDisguised) {
      drawCrookedFakeSticker(g, gr.rankTag);
    } else {
      const rankLbl = gr.rankTag; // ①N ~ ⑧SSR
      const gw = rankLbl.length >= 4 ? 76 : rankLbl.length === 3 ? 64 : 54;
      const badgeBack = gr.id === 'SSR' ? '#FFD447' : gr.idx >= 4 ? '#E60012' : sch.color;
      const badgeFill = gr.id === 'SSR' ? '#8f000b' : '#0B0B0F';
      poly(g, [[5, 6], [gw + 13, 6], [gw + 3, 36], [5, 40]], badgeBack);
      poly(g, [[4, 4], [gw + 9, 4], [gw - 1, 33], [4, 37]], badgeFill, ramp, 1.8);
      g.save();
      g.translate(gw * 0.5 + 3.5, 20.5);
      g.transform(1, 0, -0.12, 1, 0, 0);
      strokeText(g, rankLbl, 0, 0, rankLbl.length >= 4 ? 17.5 : 19.5, gr.id === 'SSR' ? '#FFF5B8' : palette[2], '#0B0B0F', 2.8);
      g.restore();
    }

    // -------------------- 6. 右上角：4流派刀锋燕尾旗（风/火/雷/铁） --------------------
    poly(
      g,
      [[155, 5], [194, 5], [194, 46], [174.5, 39], [155, 46]],
      isDisguised ? '#38322a' : '#0B0B0F',
      isDisguised ? '#8c806c' : sch.color,
      1.8
    );
    poly(g, [[157, 7], [192, 7], [192, 12], [157, 12]], isDisguised ? '#786d5c' : sch.color);
    strokeText(g, sch.key, 174.5, 26, 19, isDisguised ? '#dfd5c0' : '#FAF6EE', '#0B0B0F', 2.6);

    // -------------------- 7. 右侧材质角标（厚 / 膜） --------------------
    if (matObj.tag) {
      poly(g, [[163, 50], [194, 50], [194, 69], [158, 69]], 'rgba(11,11,15,0.92)', isDisguised ? '#9e927d' : matObj.color, 1.5);
      poly(g, [[190.5, 51], [193, 51], [193, 68], [190.5, 68]], isDisguised ? '#9e927d' : matObj.color);
      strokeText(g, matObj.tag, 175.5, 59.8, 11.5, isDisguised ? '#e0d6c2' : matObj.color, '#0B0B0F', 2.2);
    }

    // -------------------- 8. 左上改卡贴纸角标 --------------------
    if (modObj) {
      poly(g, [[6, 44], [56, 44], [49, 63], [6, 63]], 'rgba(11,11,15,0.94)', modObj.color, 1.6);
      strokeText(g, modObj.short, 28.5, 53.6, 11.5, modObj.color, '#0B0B0F', 2.2);
    }

    // -------------------- 9. 永久「实绩战痕」斩 Boss 猩红鎏金星标（保留左侧战绩荣耀） --------------------
    if (scarInfo.killStars > 0) {
      const startY = modObj ? 67 : 46;
      const rh = 20 + scarInfo.killStars * 15;
      poly(g, [[6, startY], [28, startY], [24, startY + rh], [6, startY + rh + 4]], 'rgba(11,11,15,0.93)', '#E60012', 1.5);
      poly(g, [[8, startY + 2], [25.5, startY + 2], [24.2, startY + 17.5], [8, startY + 17.5]], '#E60012');
      strokeText(g, '斩', 16.5, startY + 10.2, 10.5, '#FFE880', '#0B0B0F', 2);
      for (let i = 0; i < scarInfo.killStars; i++) {
        const sy = startY + 26.5 + i * 14.5;
        star(g, 15.8, sy, 6.4, 5, '#0B0B0F', 0.44);
        star(g, 15.8, sy, 5.4, 5, '#E60012', 0.44);
        star(g, 15.8, sy, 3.8, 5, '#FFE57A', 0.44);
      }
    }

    // -------------------- 10. 尊号副标 + 华夏真名/俗名大字 --------------------
    if (!isDisguised && isHighMyth && info.epithet) {
      g.save();
      g.translate(100, 217.5);
      g.transform(1, -0.05, -0.1, 1, 0, 0);
      strokeText(g, info.epithet, 0, 0, 9.8, gr.id === 'SSR' ? '#FFD447' : palette[0], '#08060A', 2.8);
      g.restore();
    }

    const faceName = info.cardFaceName || info.name || info.title;
    g.save();
    g.translate(100, (!isDisguised && isHighMyth) ? 236.5 : 233.5);
    g.transform(1, -0.052, -0.12, 1, 0, 0);
    const nLen = faceName.length;
    const nameSize = nLen >= 6 ? 21.5 : nLen === 5 ? 24.5 : nLen === 4 ? 28.5 : nLen === 3 ? 31.5 : 33.5;
    strokeText(
      g,
      faceName,
      0,
      0,
      nameSize,
      isDisguised ? '#d8ceb8' : gr.nameCol,
      '#08060A',
      5.2,
      (!isDisguised && isHighMyth) ? serifFonts : fonts
    );
    g.restore();

    // -------------------- 11. 底部唯一高贵底劲铭牌（取代碎片叠星，直显 20/35 或 135/220/320/650） --------------------
    for (const side of [1, -1]) {
      g.save();
      g.translate(100, 259.5);
      g.scale(side, 1);
      poly(g, [[42, 0], [52, -1], [78, -1], [87, -9], [87, -2.5], [81, 1.8], [46, 1.8]], ramp);
      g.restore();
    }

    const chipPillFill = isDisguised
      ? '#3d362c'
      : (gr.id === 'SSR' ? '#8f000b' : gr.idx >= 4 ? '#1c1224' : '#14161f');
    const chipPillEdge = isDisguised ? '#8c7f6a' : (gr.id === 'SSR' ? '#FFD447' : palette[1]);
    poly(g, [[53, 250], [147, 250], [143, 267.5], [57, 267.5]], chipPillFill, chipPillEdge, 1.5);
    const chipText = isDisguised ? `底劲 ${info.chips}` : `${gr.title} · ${info.chips}`;
    strokeText(
      g,
      chipText,
      100,
      259,
      chipText.length >= 8 ? 10.5 : 11.5,
      isDisguised ? '#cbbda2' : (gr.id === 'SSR' ? '#FFF2A6' : '#FAF6EE'),
      '#08060A',
      2.4
    );

    texCache.set(key, cv);
    return cv;
  }

  function paintPreview(canvas, card, peelOrOpts, maybeOpts) {
    if (!canvas) return;
    const tex = renderCardTexture(card, peelOrOpts, maybeOpts);
    canvas.width = tex.width;
    canvas.height = tex.height;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (!tex._mock) g.drawImage(tex, 0, 0);
  }

  host.V4Cards = {
    GRADES,
    GRADE_MAP,
    MAX_STARS,
    STAR_NEED,
    STAR_MULT,
    PEEL_MULTS,
    PEEL_UNLOCK_STAGES,
    CORE_MATERIALS,
    MATERIALS,
    MATERIAL_ALIASES,
    normalizeMaterial,
    CORE_SCHOOLS,
    SCHOOLS,
    SCHOOL_ALIASES,
    normalizeSchool,
    TAGS,
    SYNERGIES,
    SYNERGY_MAP,
    MODS,
    MOD_MAP,
    MOD_ALIASES,
    resolveMod,
    RELICS,
    RELIC_MAP,
    MYTH_RESONANCES,
    MYTH_RESONANCE_MAP,
    findMythResonance,
    CARDS,
    CARD_MAP,
    LEGACY_CARD_ALIASES,
    images,
    artImages,
    resolveCard,
    isCardAwakened,
    getCardArtSrc,
    getCardArtImage,
    preloadCardArts,
    loadImages,
    drawImageCover,
    parseScars,
    clearTextureCache,
    getCardStats,
    displayInfo,
    renderCardTexture,
    paintPreview
  };
})(globalThis);
