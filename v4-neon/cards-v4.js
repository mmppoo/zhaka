/* 《这卡我炸定了》v5.0 · 《炽灵纪元 · 潮兽卡》新卡系重构、零扭曲独立单图渲染 & 实绩战痕铭刻
 * 核心特性：
 * 1) 全新原创 28 张《炽灵纪元》潮兽卡（保留全部 28 个内部 ID 与平衡基准，100% 兼容战阵与物理公式）；
 * 2) 彻底抛弃旧宫格图集，每张卡直连独立高清 WebP 单图（assets/cards/*.webp），使用等比 drawImageCover 100% 根治拉伸变形；
 * 3) P5 黑红/烫金刀锋高对比卡框 + 品阶 / 4流派 / 星级 / 厚膜角标 + 永久「实绩战痕」（斩 Boss 星标 + 战痕金棱边）。
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const fonts = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

  // 10 级金属边框调色板（每级 5 色金属渐变 + 深底印色 + 辉光）
  const GRADES = [
    { id: 'N',   idx: 0, label: 'N',   title: '普卡',     metal: ['#e6e4dc', '#9ba3ad', '#e8ecf0', '#5a6370', '#cfd4da'], ink: '#29323d', glow: '#9ba3ad', nameCol: '#f2f4f7' },
    { id: 'R',   idx: 1, label: 'R',   title: '铜精印',   metal: ['#fff0da', '#d4955a', '#ffe6c4', '#7e4820', '#e3b07b'], ink: '#42200a', glow: '#e0a064', nameCol: '#fff5e4' },
    { id: 'NR',  idx: 2, label: 'NR',  title: '镭射闪',   metal: ['#dffffc', '#59e2d8', '#fff7cc', '#187c82', '#95f5ec'], ink: '#0a3d42', glow: '#5be8db', nameCol: '#e8fffc' },
    { id: 'SR',  idx: 3, label: 'SR',  title: '银紫烫',   metal: ['#ffeacd', '#c796ff', '#fdf3ff', '#824cc4', '#ffebff'], ink: '#461e5e', glow: '#c997ff', nameCol: '#fff7ff' },
    { id: 'HR',  idx: 4, label: 'HR',  title: '浮雕稀',   metal: ['#f2e6ff', '#9c6bff', '#ffffff', '#4e2794', '#d8bdff'], ink: '#2e125c', glow: '#b084ff', nameCol: '#f7eeff' },
    { id: 'PR',  idx: 5, label: 'PR',  title: '满幅异画', metal: ['#ffe5ec', '#ff6e8f', '#fff3f6', '#a82246', '#ffadc0'], ink: '#570d23', glow: '#ff7b9b', nameCol: '#fff5f8' },
    { id: 'UR',  idx: 6, label: 'UR',  title: '碎钻烫金', metal: ['#fff9c2', '#ffc136', '#fffce0', '#bd6c08', '#ffeb82'], ink: '#6e3202', glow: '#ffcf4d', nameCol: '#fff4bc' },
    { id: 'SP',  idx: 7, label: 'SP',  title: '赛事特典', metal: ['#ffe9cc', '#ff7b36', '#fff6dc', '#a82c0e', '#ffba75'], ink: '#5c1405', glow: '#ff8542', nameCol: '#ffedd1' },
    { id: 'MR',  idx: 8, label: 'MR',  title: '黑金秘藏', metal: ['#f5d27a', '#2c2520', '#ffe9a8', '#14110f', '#d9a441'], ink: '#14110f', glow: '#f5ca64', nameCol: '#ffeaa8' },
    { id: 'SSR', idx: 9, label: 'SSR', title: '国运唯一', metal: ['#fff9b8', '#ffaa18', '#fffde0', '#c74c04', '#ffe975'], ink: '#7a2000', glow: '#ffb82e', nameCol: '#fff2ae' }
  ];

  const GRADE_MAP = Object.fromEntries(GRADES.map((g) => [g.id, g]));

  // 透明升级与伪标破壳成长倍率表（与 V4World 保持 100% 一致）
  const MAX_STARS = 3;
  const STAR_NEED = [0, 2, 3];                // 1级升2级需2片，2级升3级需3片
  const STAR_MULT = [1.0, 1.0, 1.32, 1.72];   // 1级=1.00, 2级=1.32 (+32%), 3级=1.72 (+72%)
  const PEEL_MULTS = [1.0, 2.45, 5.85, 10.0]; // 0阶 N? / 1阶 SR / 2阶 UR / 3阶 SSR
  const PEEL_UNLOCK_STAGES = [
    { stage: 0, grade: 'N',   unlockAct: 1, unlockLabel: '初始伪标残卡',               locked: false, lockReason: '' },
    { stage: 1, grade: 'SR',  unlockAct: 1, unlockLabel: '梧桐老院子破壳',             locked: false, lockReason: '' },
    { stage: 2, grade: 'UR',  unlockAct: 2, unlockLabel: '青藤街区破壳',               locked: false, lockReason: '' },
    { stage: 3, grade: 'SSR', unlockAct: 3, unlockLabel: '国运天外擂终极觉醒（锁定）', locked: true,  lockReason: '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身' }
  ];

  // 3 种一眼分清的物理卡质：纸（无角标）/ 厚（扣角撬边）/ 膜（斜切推滑）
  const CORE_MATERIALS = ['thin', 'thick', 'film'];
  const MATERIALS = {
    thin:  { id: 'thin',  name: '纸卡', short: '纸', tag: '',   color: '#84f5be', mass: 0.85, friction: 4.8, suction: 0.12, curlEase: 1.25, desc: '普通纸卡，轻薄吃风，翘边好吹' },
    thick: { id: 'thick', name: '厚卡', short: '厚', tag: '厚', color: '#FFB830', mass: 1.72, friction: 5.7, suction: 0.26, curlEase: 0.64, desc: '加厚硬卡，沉重耐吹，先扣角撬边再灌风' },
    film:  { id: 'film',  name: '膜卡', short: '膜', tag: '膜', color: '#3CE8D5', mass: 1.05, friction: 1.9, suction: 0.88, curlEase: 0.65, desc: '覆膜滑卡，贴地吸真空，侧手斜切推滑' }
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

  // 4 大《炽灵纪元》高辨识核心流派：风 / 火 / 雷 / 铁
  const CORE_SCHOOLS = ['wind', 'fire', 'volt', 'iron'];
  const SCHOOLS = {
    wind: { id: 'wind', key: '风', name: '掀风', clan: '疾风灵兽', color: '#3CE8D5', ink: '#06524e', desc: '翘边暴击 + 尾流连掀' },
    fire: { id: 'fire', key: '火', name: '爆燃', clan: '炽焰战灵', color: '#FF5533', ink: '#8f1b0d', desc: '遇油膜气爆 + 翻卡炸邻卡' },
    volt: { id: 'volt', key: '雷', name: '感电', clan: '骇电机龙', color: '#B87CFF', ink: '#4c1e86', desc: '遇水洼传导震翘全场' },
    iron: { id: 'iron', key: '铁', name: '重撞', clan: '磐钢巨兽', color: '#FFB830', ink: '#7a3c06', desc: '硬砸叠卡 + 撞击连弹 + 留场接力' }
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

  // 保留空对象兼容旧引用
  const TAGS = {};

  // 4 条极直白核心物理反应（与 4 大流派一一对应）
  const SYNERGIES = [
    {
      id: 'gap_cup',
      school: 'wind',
      name: '风吹翘边',
      pair: '风 / 拱掌 + 翘边',
      mult: 2.4,
      color: '#3CE8D5',
      desc: '拍在翘起边外侧灌风，打出 ×2.4 风口暴击并掀动邻卡'
    },
    {
      id: 'oil_fire',
      school: 'fire',
      name: '火炸油膜',
      pair: '火卡 / 刷煤油 + 油膜',
      mult: 2.1,
      color: '#FF5533',
      desc: '火卡或煤油改卡命中油膜，引爆气浪 ×2.1 炸翻邻卡'
    },
    {
      id: 'water_volt',
      school: 'volt',
      name: '雷导水洼',
      pair: '雷卡 / 绕铜丝 + 水洼',
      mult: 1.8,
      color: '#B87CFF',
      desc: '雷卡或铜丝改卡打进水洼，电弧 ×1.8 震翘全场湿卡'
    },
    {
      id: 'iron_impact',
      school: 'iron',
      name: '铁撞连弹',
      pair: '铁卡 / 贴铁片 + 砸撞留场',
      mult: 1.7,
      color: '#FFB830',
      desc: '铁卡硬砸、撞击或留场接力，触发 ×1.7 震波连弹'
    }
  ];
  const SYNERGY_MAP = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));
  Object.defineProperties(SYNERGY_MAP, {
    relay_sweep: { value: SYNERGY_MAP.iron_impact, enumerable: false, configurable: true },
    water_slice: { value: SYNERGY_MAP.water_volt, enumerable: false, configurable: true }
  });

  // 4 种高辨识度手工改卡（分别对应风 / 火 / 雷 / 铁）
  const MODS = [
    {
      id: 'swallow_fold',
      name: '折燕尾',
      short: '燕尾',
      school: 'wind',
      color: '#3CE8D5',
      atkRate: 0.15,
      phys: { gapBonus: 7, gapDmgMult: 1.13, reachMult: 1.14 },
      use: '拱掌更容易从翘边进风',
      desc: '力道 +15%，拍翘边时攻击范围更大'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油',
      short: '煤油',
      school: 'fire',
      color: '#FF5533',
      atkRate: 0.20,
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25 },
      use: '拍中油迹，引爆周围的卡',
      desc: '力道 +20%，翻卡时气浪更强，遇油可引爆'
    },
    {
      id: 'copper_wire',
      name: '绕铜丝',
      short: '铜丝',
      school: 'volt',
      color: '#B87CFF',
      atkRate: 0.20,
      phys: { conductVolt: true, wetMult: 1.22, curlBonus: 6 },
      use: '拍进水洼，电流掀起湿卡',
      desc: '力道 +20%，击中湿卡会导电，把卡边震起'
    },
    {
      id: 'iron_plate',
      name: '贴铁片',
      short: '贴铁',
      school: 'iron',
      color: '#FFB830',
      atkRate: 0.35,
      phys: { massMult: 1.50, impactMult: 1.18, pryBonus: 5, collisionMult: 1.28, relayMult: 1.25 },
      use: '加重卡片，撞卡更有力',
      desc: '力道 +35%，用扣角或飞卡可以触发连撞'
    }
  ];
  const MOD_MAP = Object.fromEntries(MODS.map((m) => [m.id, m]));
  const MOD_ALIASES = {
    talc_powder: 'swallow_fold',
    bounce_glue: 'iron_plate',
    fold: 'swallow_fold',
    swallow: 'swallow_fold',
    talc: 'swallow_fold',
    powder: 'swallow_fold',
    '折燕尾角': 'swallow_fold',
    '折燕尾': 'swallow_fold',
    '撒滑石粉': 'swallow_fold',
    '抹滑石粉': 'swallow_fold',
    oil: 'kerosene_coat',
    kerosene: 'kerosene_coat',
    '刷煤油膜': 'kerosene_coat',
    '刷煤油': 'kerosene_coat',
    copper: 'copper_wire',
    wire: 'copper_wire',
    '绕铜丝导电': 'copper_wire',
    '绕铜丝': 'copper_wire',
    iron: 'iron_plate',
    plate: 'iron_plate',
    glue: 'iron_plate',
    bounce: 'iron_plate',
    '背面贴铁片': 'iron_plate',
    '贴铁片': 'iron_plate',
    '贴回弹胶': 'iron_plate',
    '双面回弹胶': 'iron_plate'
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

  // 6 件街区法宝（局内/长期被动改写物理规则）
  const RELICS = [
    {
      id: 'old_magnet',
      name: '旧磁铁',
      tag: '破厚重击',
      iconIdx: 1,
      tile: 4,
      color: '#ff9452',
      effect: { armorMult: 1.32, collisionMult: 1.25 },
      use: '更容易打翻厚卡',
      desc: '打厚卡时伤害加成 32%，卡片互撞时加成 25%'
    },
    {
      id: 'marble_jar',
      name: '弹珠罐',
      tag: '撞击连弹',
      iconIdx: 2,
      tile: 5,
      color: '#3CE8D5',
      effect: { collisionMult: 1.55, bankMult: 1.55, pushMult: 1.22 },
      use: '撞卡和撞井沿时伤害更高',
      desc: '卡片互撞或撞上井沿时，伤害加成 55%'
    },
    {
      id: 'jade_gourd',
      name: '青玉葫芦',
      tag: '回旋尾流',
      iconIdx: 3,
      tile: 6,
      color: '#78f5a3',
      effect: { wakeRadiusMult: 1.28, wakeDmgMult: 1.35, multiFlipBonus: 0.18 },
      use: '翻起来的卡能带动更远的卡',
      desc: '翻卡产生的气浪范围扩大 28%，伤害提升 35%'
    },
    {
      id: 'iron_beads',
      name: '铁念珠',
      tag: '重震连环',
      iconIdx: 0,
      tile: 3,
      color: '#FFB830',
      effect: { heavyFlipShock: true, shockDmg: 32, shockCurl: 10 },
      use: '翻掉厚卡或红框卡会震开邻卡',
      desc: '翻掉厚卡或带红框的卡，会把附近的卡震起并造成伤害'
    },
    {
      id: 'folding_fan',
      name: '折扇',
      tag: '巧劲扩窗',
      iconIdx: 4,
      tile: 7,
      color: '#ffdf6b',
      effect: { wideSweet: true, windMult: 1.22 },
      use: '绿色力度区变宽，更容易出巧劲',
      desc: '绿色力度区从 74%～88% 放宽至 62%～94%，拱掌拍边加成 18%'
    },
    {
      id: 'chalk_dust',
      name: '粉笔灰',
      tag: '防滑巧劲',
      iconIdx: 5,
      tile: 8,
      color: '#d8e9ff',
      effect: { pryBonus: 5, sweetBonus: 0.2 },
      use: '更容易撬起卡角，巧劲更强',
      desc: '撬角额外增加 5°，巧劲加成从 1.45 倍提升到 1.65 倍'
    }
  ];
  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));

  function buildFakeStages(cfg) {
    return [
      {
        stage: 0,
        grade: 'N',
        title: cfg.s0Title,
        artSrc: cfg.s0Art,
        tag: 'N? 异样残卡',
        unlockAct: 1,
        unlockLabel: '初始伪标残卡',
        locked: false,
        desc: cfg.s0Desc
      },
      {
        stage: 1,
        grade: 'SR',
        title: cfg.s1Title,
        artSrc: cfg.s1Art,
        tag: '一阶破壳 · 梧桐老院子',
        unlockAct: 1,
        unlockLabel: '梧桐老院子破壳',
        locked: false,
        desc: cfg.s1Desc
      },
      {
        stage: 2,
        grade: 'UR',
        title: cfg.s2Title,
        artSrc: cfg.s2Art,
        tag: '二阶破壳 · 青藤街区',
        unlockAct: 2,
        unlockLabel: '青藤街区破壳',
        locked: false,
        desc: cfg.s2Desc
      },
      {
        stage: 3,
        grade: 'SSR',
        title: cfg.s3Title,
        artSrc: cfg.s3Art,
        tag: '终极觉醒 · 国运天外擂',
        unlockAct: 3,
        unlockLabel: '国运天外擂终极觉醒（锁定）',
        locked: true,
        lockReason: '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身',
        desc: cfg.s3Desc
      }
    ];
  }

  // 全新原创《炽灵纪元 · 潮兽卡》28 张卡库（严格保留 28 个原始 ID / grade / mat / power 基准，独立单图零裁切裂缝）
  const CARDS = [
    // N 普卡 (4)
    {
      id: 'n_bear',
      name: '铆钉幼犀',
      grade: 'N',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f08.webp',
      power: 18,
      flavor: '五毛潮灵包常见硬纸小犀，边角铆钉纹路厚实耐砸。',
      perk: '扣角撬边多翘 6°，硬砸更有劲'
    },
    {
      id: 'n_fish',
      name: '疾风幼狐',
      grade: 'N',
      mat: 'thin',
      school: 'wind',
      tags: ['wind'],
      artSrc: 'assets/cards/w00.webp',
      power: 14,
      flavor: '老院子小孩人手一张的轻薄风狐，边角吃风极顺手。',
      perk: '拱掌气浪宽一圈，轻松吹翻翘边'
    },
    {
      id: 'n_wind',
      name: '滑板风隼',
      grade: 'N',
      mat: 'thin',
      school: 'wind',
      tags: ['wind'],
      artSrc: 'assets/cards/w01.webp',
      power: 16,
      flavor: '踩滑板的街潮小风隼，顺着井盖边缝一吹就起风。',
      perk: '钻缝借风提速，翘边翻得更快'
    },
    {
      id: 'n_bug',
      name: '脉冲电鼠',
      grade: 'N',
      mat: 'film',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w08.webp',
      power: 19,
      flavor: '亮面覆膜电鼠潮卡，沾到雨水滑溜得像小泥鳅。',
      perk: '水洼里滑行极快，撞卡顺带感电'
    },

    // R 铜精印 (4)
    {
      id: 'r_horse',
      name: '重盾铁熊',
      grade: 'R',
      mat: 'film',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f09.webp',
      power: 34,
      flavor: '阿满最宝贝的铜边覆膜铁熊，斜切推撞又狠又快。',
      perk: '斜切推滑极猛，撞卡连弹翻面'
    },
    {
      id: 'r_pig',
      name: '钢爪战猩',
      grade: 'R',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f10.webp',
      power: 36,
      flavor: '双层加厚钢爪硬卡，一拍砸在井盖上震得哐哐响。',
      perk: '重砸震响井盖，震翘四周邻卡'
    },
    {
      id: 'r_thunder',
      name: '街机电猫',
      grade: 'R',
      mat: 'thin',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w09.webp',
      power: 38,
      flavor: '戴街机护目镜的铜印电猫，打进水洼劈啪放电。',
      perk: '打进水洼连环感电，湿卡齐翘'
    },
    {
      id: 'r_flash',
      name: '闪雷机豹',
      grade: 'R',
      mat: 'film',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w10.webp',
      power: 35,
      flavor: '紫电反光覆膜猎豹，专破贴地吸死的滑膜卡阵。',
      perk: '专克覆膜吸地，水洼感电增伤'
    },

    // NR 镭射闪 (4)
    {
      id: 'nr_fire',
      name: '火星小柴',
      grade: 'NR',
      mat: 'thin',
      school: 'fire',
      tags: ['fire'],
      artSrc: 'assets/cards/f00.webp',
      power: 54,
      flavor: '校门口最抢手的镭射火柴犬，翻面自带滚烫火花。',
      perk: '翻卡炸出火星气浪，顺手掀翻邻卡'
    },
    {
      id: 'nr_axe',
      name: '磐钢战犀',
      grade: 'NR',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f11.webp',
      power: 58,
      flavor: '压边重钢镭射巨犀，一甩冲撞就能砸散厚卡叠堆。',
      perk: '超重钢卡硬砸，一击撞散叠堆'
    },
    {
      id: 'nr_rain',
      name: '雷翼暴龙',
      grade: 'NR',
      mat: 'film',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w11.webp',
      power: 52,
      flavor: '雨桐套了两层保护膜的镭射暴龙，平拍稳得纹丝不动。',
      perk: '斜切破膜溅电弧，震翘水洼卡'
    },
    {
      id: 'nr_oil',
      name: '焰拳火猴',
      grade: 'NR',
      mat: 'film',
      school: 'fire',
      tags: ['fire'],
      artSrc: 'assets/cards/f01.webp',
      power: 56,
      flavor: '赤红镭射焰拳灵猴，擦过油膜轰出滚烫气爆柱。',
      perk: '落地留油膜，遇火连爆炸翻一片'
    },

    // SR 银紫烫 (4)
    {
      id: 'sr_bull',
      name: '星铁巨象',
      grade: 'SR',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f12.webp',
      power: 78,
      flavor: '银紫烫边重装机甲巨象，撞上井沿反弹势头更凶。',
      perk: '撞井沿反弹不减速，越撞越狠'
    },
    {
      id: 'sr_fan',
      name: '御风白虎',
      grade: 'SR',
      mat: 'thin',
      school: 'wind',
      tags: ['wind'],
      artSrc: 'assets/cards/w02.webp',
      power: 80,
      flavor: '银紫烫印疾风白虎，一掌掀起旋风把翘边卡全卷飞。',
      perk: '掀翻后卷出旋风，连吹邻近翘边'
    },
    {
      id: 'sr_bird',
      name: '赤焰战狼',
      grade: 'SR',
      mat: 'thick',
      school: 'fire',
      tags: ['fire'],
      artSrc: 'assets/cards/f02.webp',
      power: 76,
      flavor: '炽焰狼甲银紫硬卡，落地留场还能借余劲二段炸翻。',
      perk: '飞卡留场燃余烬，二次弹射翻倍炸'
    },
    {
      id: 'sr_roc',
      name: '九尾风狐',
      grade: 'SR',
      mat: 'thin',
      school: 'wind',
      tags: ['wind'],
      artSrc: 'assets/cards/w03.webp',
      power: 84,
      flavor: '青风九尾高人气潮灵，贴地斜切风道横扫整块井盖。',
      perk: '斜切风道加长，横扫井盖连翻'
    },

    // HR 浮雕稀 (2)
    {
      id: 'hr_bow',
      name: '熔岩赤龙',
      grade: 'HR',
      mat: 'thick',
      school: 'fire',
      tags: ['fire'],
      artSrc: 'assets/cards/f04.webp',
      power: 112,
      flavor: '立体熔岩浮雕赤龙，文具街镇店珍藏，手感扎实滚烫。',
      perk: '长距重切喷熔岩，远端叠卡全炸翘'
    },
    {
      id: 'hr_zhurong',
      name: '焚天赤凰',
      grade: 'HR',
      mat: 'thick',
      school: 'fire',
      tags: ['fire'],
      artSrc: 'assets/cards/f05.webp',
      power: 118,
      flavor: '赤金火羽浮雕稀卡，沾到油膜就能瞬间引爆整片战局。',
      perk: '翻卡烈焰爆燃，连环引爆全场油膜'
    },

    // PR 满幅异画 (2)
    {
      id: 'pr_snake',
      name: '超导雷狮',
      grade: 'PR',
      mat: 'film',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w12.webp',
      power: 138,
      flavor: '满幅特种异画超导雷狮，覆膜滑顺冰凉，触水瞬破防。',
      perk: '极滑膜卡配感电，轻松破膜破防'
    },
    {
      id: 'pr_leizhenzi',
      name: '磁暴天龙',
      grade: 'PR',
      mat: 'thin',
      school: 'volt',
      tags: ['volt'],
      artSrc: 'assets/cards/w13.webp',
      power: 144,
      flavor: '满幅紫电异画机甲天龙，打进水洼瞬间拉起广域雷网。',
      perk: '水洼拉出广域雷网，全员震翘'
    },

    // UR 碎钻烫金 (2)
    {
      id: 'ur_axe',
      name: '镇岳玄甲',
      grade: 'UR',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f13.webp',
      power: 185,
      flavor: '碎钻烫金玄铁重甲兽，扣角一砸半块井盖跟着起翘。',
      perk: '扣角重震破叠压，一砸半桌全翘'
    },
    {
      id: 'ur_xiangyu',
      name: '霸钢战皇',
      grade: 'UR',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f15.webp',
      power: 192,
      flavor: '烫金黄金机甲狮皇重卡，霸气冲撞震得满场弹起。',
      perk: '重撞震波翻倍，连掀残血卡阵'
    },

    // SP 赛事特典 (1)
    {
      id: 'sp_fan',
      name: '裂空风龙',
      grade: 'SP',
      mat: 'thin',
      school: 'wind',
      tags: ['wind'],
      artSrc: 'assets/cards/w05.webp',
      power: 220,
      flavor: '赛事折光特典裂空风龙，精准放大每一处进风口。',
      perk: '风口暴击大涨，巧劲绿窗更宽'
    },

    // MR 黑金秘藏 (1)
    {
      id: 'mr_sword',
      name: '陨铁龙甲',
      grade: 'MR',
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      artSrc: 'assets/cards/f12.webp',
      power: 290,
      flavor: '黑金秘藏陨铁重装巨兽，手感沉如冷钢，街区传说级藏品。',
      perk: '飞卡留场二段连弹，重撞伤害翻倍'
    },

    // 主角特质：4 张错版伪标潮灵残卡（严格 4 阶：0: N? / 1: SR 梧桐老院子 / 2: UR 青藤街区 / 3: SSR 国运天外擂锁定）
    {
      id: 'fake_wukong',
      isFake: true,
      fakeName: '灰壳残麟',
      fakeTag: '战力 0',
      fakeHint: '一毛筐里掉漆龟裂的 0 战力灰壳废卡，掂在手里沉得像铁，裂纹缝里透出滚烫红芒。',
      name: '烬世煌麟 · 零号',
      grade: 'N',
      artSrc: 'assets/cards/f06.webp',
      stages: buildFakeStages({
        s0Title: '灰壳残麟',
        s0Art: 'assets/cards/f06.webp',
        s0Desc: '表面裂纹灰壳幼兽，标着 0 战力的错版废卡，沉得反常且边缘发烫。',
        s1Title: '赤焰幼麟',
        s1Art: 'assets/cards/f03.webp',
        s1Desc: '梧桐老院子破壳！灰壳剥落燃起烈焰，一掌炸出滚烫赤红气浪。',
        s2Title: '焚天炽麟',
        s2Art: 'assets/cards/f07.webp',
        s2Desc: '青藤街区破壳！赤金火翼机甲全开，气浪重撞一击掀空卡阵。',
        s3Title: '烬世煌麟 · 零号',
        s3Art: 'assets/cards/f07.webp',
        s3Desc: '国运天外擂终极觉醒！零号母版炽麟现世，一掌燃穿全场！'
      }),
      mat: 'thick',
      school: 'fire',
      tags: ['fire'],
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '错版伪标残卡，擦壳逐阶觉醒炽焰真灵'
    },
    {
      id: 'fake_nuwa',
      isFake: true,
      fakeName: '生锈铁坯',
      fakeTag: '战力 0',
      fakeHint: '一毛筐里没人要的锈蚀铁块废卡，逆光下铁缝深处透出熔金核心微光。',
      name: '镇世玄钢 · 零号',
      grade: 'N',
      artSrc: 'assets/cards/f14.webp',
      stages: buildFakeStages({
        s0Title: '生锈铁坯',
        s0Art: 'assets/cards/f14.webp',
        s0Desc: '满是锈迹的 0 战力铁块废卡，拍下井盖却沉得像实心重钢。',
        s1Title: '重钢幼甲',
        s1Art: 'assets/cards/f11.webp',
        s1Desc: '梧桐老院子破壳！锈壳崩裂显出重钢战甲，硬砸震翘四周卡片。',
        s2Title: '破岳钢皇',
        s2Art: 'assets/cards/f15.webp',
        s2Desc: '青藤街区破壳！黄金重装机狮怒吼冲撞，无视叠压一击散阵。',
        s3Title: '镇世玄钢 · 零号',
        s3Art: 'assets/cards/f15.webp',
        s3Desc: '国运天外擂终极觉醒！零号母版玄钢霸主降世，连环硬穿全场！'
      }),
      mat: 'thick',
      school: 'iron',
      tags: ['iron'],
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '错版伪标铁坯，擦锈破壳觉醒机甲巨兽'
    },
    {
      id: 'fake_nezha',
      isFake: true,
      fakeName: '残羽风卵',
      fakeTag: '战力 0',
      fakeHint: '错印 0 战力的龟裂灰卵卡，指尖搓过壳面竟有青色气流嗖嗖钻出。',
      name: '九霄风皇 · 零号',
      grade: 'N',
      artSrc: 'assets/cards/w06.webp',
      stages: buildFakeStages({
        s0Title: '残羽风卵',
        s0Art: 'assets/cards/w06.webp',
        s0Desc: '裂纹斑驳的 0 战力风卵废卡，滑行却带着诡异青色旋风尾流。',
        s1Title: '青岚风鹤',
        s1Art: 'assets/cards/w04.webp',
        s1Desc: '梧桐老院子破壳！破卵展翅化作青岚风鹤，斜切连卷三道旋风。',
        s2Title: '苍穹风凰',
        s2Art: 'assets/cards/w07.webp',
        s2Desc: '青藤街区破壳！苍穹风凰凌空展翼，风口暴击直接吹空半桌。',
        s3Title: '九霄风皇 · 零号',
        s3Art: 'assets/cards/w07.webp',
        s3Desc: '国运天外擂终极觉醒！零号母版风皇降临，狂飙飓风席卷全桌！'
      }),
      mat: 'film',
      school: 'wind',
      tags: ['wind'],
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '错版伪标风卵，擦壳觉醒裂空风凰'
    },
    {
      id: 'fake_erlang',
      isFake: true,
      fakeName: '焦黑电片',
      fakeTag: '战力 1',
      fakeHint: '印得焦黑晦暗的战力 1 废卡，指腹轻轻一搓竟蹦出细碎紫电火花。',
      name: '天罚雷帝 · 零号',
      grade: 'N',
      artSrc: 'assets/cards/w14.webp',
      stages: buildFakeStages({
        s0Title: '焦黑电片',
        s0Art: 'assets/cards/w14.webp',
        s0Desc: '像被电焦的黑晶废卡，标着战力 1，拍落却带起一圈静电脉冲。',
        s1Title: '骇电幼龙',
        s1Art: 'assets/cards/w11.webp',
        s1Desc: '梧桐老院子破壳！焦壳震裂跃出骇电幼龙，遇水瞬间电弧串场。',
        s2Title: '穹顶雷皇',
        s2Art: 'assets/cards/w15.webp',
        s2Desc: '青藤街区破壳！紫金雷翼机龙降临，洞穿覆膜吸地与叠压减伤。',
        s3Title: '天罚雷帝 · 零号',
        s3Art: 'assets/cards/w15.webp',
        s3Desc: '国运天外擂终极觉醒！零号母版雷帝镇场，磁暴电弧收割全桌！'
      }),
      mat: 'thick',
      school: 'volt',
      tags: ['volt'],
      power: 1,
      realBasePower: 36,
      truePower: 999,
      perk: '错版伪标电片，擦焦壳觉醒磁暴雷帝'
    }
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  const images = {};
  const artImages = {};
  const artCache = new Map(); // src -> { img, status: 'loading'|'ready'|'error', promise }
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
    if (cardOrId.cardId && CARD_MAP[cardOrId.cardId]) return CARD_MAP[cardOrId.cardId];
    if (cardOrId.id && CARD_MAP[cardOrId.id]) return CARD_MAP[cardOrId.id];
    return cardOrId;
  }

  function getCardArtSrc(cardOrId, peelStage = 0) {
    const c = resolveCard(cardOrId);
    if (c && c.isFake && Array.isArray(c.stages)) {
      const idx = clampInt(peelStage, 0, c.stages.length - 1);
      if (c.stages[idx] && c.stages[idx].artSrc) return c.stages[idx].artSrc;
    }
    return (c && c.artSrc) || 'assets/cards/f00.webp';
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
      if (Array.isArray(c.stages)) {
        for (const st of c.stages) {
          if (st && st.artSrc) set.add(st.artSrc);
        }
      }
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
    // 彻底移除旧版 8 张 3×3 宫格卡图，仅保留棋盘/手掌/卡背/卡包/特效/法宝等共享素材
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

  /**
   * 标准等比 Cover 裁剪绘制：严格按源图真实宽高比居中裁剪，100% 根治拉伸变形
   */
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

  function calcAtkNumbers(baseAtk, peelMult, starMult, modObj, bonusPower) {
    const coreAtk = Math.max(1, Math.round(baseAtk * peelMult * starMult + bonusPower));
    const modRate = modObj ? (modObj.atkRate || 0) : 0;
    const modBonus = modRate > 0 ? Math.max(1, Math.round(coreAtk * modRate)) : 0;
    return { coreAtk, modBonus, atk: coreAtk + modBonus };
  }

  /**
   * 透明可见的变强数值计算器
   * @param {object|string} cardOrId 卡牌定义、卡牌 ID 或收藏项
   * @param {{ peelStage?: number, stars?: number, modId?: string|null, bonusPower?: number }} opts
   */
  function getCardStats(cardOrId, opts = {}) {
    const card = resolveCard(cardOrId);
    const entryFallback = (cardOrId && typeof cardOrId === 'object' && cardOrId.cardId) ? cardOrId : null;

    const rawStage = opts.peelStage ?? entryFallback?.peelStage ?? 0;
    const peelStage = card.isFake ? clampInt(rawStage, 0, 3) : 0;
    const stars = clampInt(opts.stars ?? entryFallback?.stars ?? 1, 1, MAX_STARS);
    const modObj = resolveMod(opts.modId !== undefined ? opts.modId : entryFallback?.modId);
    const bonusPower = Math.max(0, Math.round(Number(opts.bonusPower ?? entryFallback?.bonusPower ?? 0) || 0));

    const baseAtk = card.isFake
      ? Math.max(1, Number(card.realBasePower) || 36)
      : Math.max(1, Number(card.power) || 14);
    const peelMult = card.isFake ? PEEL_MULTS[peelStage] : 1.0;
    const starMult = STAR_MULT[stars];

    const cur = calcAtkNumbers(baseAtk, peelMult, starMult, modObj, bonusPower);
    const nextStarAtk = stars < MAX_STARS
      ? calcAtkNumbers(baseAtk, peelMult, STAR_MULT[stars + 1], modObj, bonusPower).atk
      : null;
    const nextPeelAtk = (card.isFake && peelStage < 3)
      ? calcAtkNumbers(baseAtk, PEEL_MULTS[peelStage + 1], starMult, modObj, bonusPower).atk
      : null;

    const nextPeelStageObj = (card.isFake && peelStage < 3) ? card.stages?.[peelStage + 1] : null;
    const nextPeelLocked = Boolean(nextPeelStageObj && nextPeelStageObj.locked);
    const nextPeelLabel = nextPeelStageObj ? (nextPeelStageObj.unlockLabel || '') : '';
    const starGainPct = Math.round((starMult - 1) * 100);
    const nextStarGain = nextStarAtk !== null ? (nextStarAtk - cur.atk) : 0;

    const parts = [];
    if (card.isFake) {
      if (peelStage === 0) parts.push(`基础力道 ${baseAtk}`);
      else parts.push(`${peelStage}阶破壳×${peelMult}`);
    } else {
      parts.push(`基础 ${baseAtk}`);
    }
    if (stars > 1) parts.push(`${stars}级 +${starGainPct}%`);
    if (bonusPower > 0) parts.push(`强化 +${bonusPower}`);
    if (modObj && cur.modBonus > 0) parts.push(`${modObj.name} +${cur.modBonus}`);

    const tail = [];
    if (nextStarAtk !== null) tail.push(`升${stars + 1}级→${nextStarAtk}`);
    if (nextPeelAtk !== null) {
      tail.push(nextPeelLocked ? '3阶SSR锁定' : `破壳→${nextPeelAtk}`);
    }

    const detailStr = parts.concat(tail).join(' · ');
    const summary = `力道 ${cur.atk}（${detailStr}）`;

    return {
      atk: cur.atk,
      baseAtk,
      starMult,
      peelMult,
      modBonus: cur.modBonus,
      nextStarAtk,
      nextPeelAtk,
      summary,
      stars,
      peelStage,
      modId: modObj ? modObj.id : null,
      modName: modObj ? modObj.name : '',
      starGainPct,
      nextStarGain,
      nextPeelLocked,
      nextPeelLabel
    };
  }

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

  // 卡底用金属铆钉记录强化等级，与井盖压纹一致。
  function rivet(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  }

  function strokeText(g, s, x, y, size, color, edge, lw = 3) {
    g.font = `1000 ${size}px ${fonts}`;
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (edge) { g.lineWidth = lw; g.strokeStyle = edge; g.strokeText(s, x, y); }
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

  function displayInfo(card, peelStage = 0, opts = {}) {
    const c = resolveCard(card);
    if (!c.isFake) {
      const stats = getCardStats(c, opts);
      return {
        grade: c.grade,
        gradeObj: GRADE_MAP[c.grade],
        title: c.name,
        tag: GRADE_MAP[c.grade].title,
        artSrc: getCardArtSrc(c, 0),
        power: stats.atk,
        isDisguised: false
      };
    }
    const stageIdx = clampInt(peelStage, 0, 3);
    const st = c.stages[stageIdx];
    const stats = getCardStats(c, { ...opts, peelStage: stageIdx });
    return {
      grade: st.grade,
      gradeObj: GRADE_MAP[st.grade],
      title: st.title,
      tag: st.tag,
      artSrc: getCardArtSrc(c, stageIdx),
      unlockLabel: st.unlockLabel || '',
      locked: !!st.locked,
      power: stageIdx === 0 ? c.power : stageIdx === 3 ? c.truePower : stats.atk,
      realAtk: stats.atk,
      isDisguised: stageIdx === 0
    };
  }

  function normalizeRenderArgs(peelOrOpts, maybeOpts) {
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

  function drawFallbackSpiritArt(g, ax, ay, aw, ah, sch, gr, isDisguised) {
    const bg = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
    if (isDisguised) {
      bg.addColorStop(0, '#2a2826');
      bg.addColorStop(1, '#121110');
    } else {
      bg.addColorStop(0, sch.ink);
      bg.addColorStop(0.55, '#131118');
      bg.addColorStop(1, '#09090d');
    }
    g.fillStyle = bg;
    g.fillRect(ax, ay, aw, ah);

    // P5 对角锋线与中央潮灵晶核占位
    g.save();
    g.globalAlpha = 0.24;
    g.fillStyle = isDisguised ? '#9a9488' : sch.color;
    poly(g, [[ax - 10, ay + ah * 0.72], [ax + aw + 10, ay + ah * 0.24], [ax + aw + 10, ay + ah * 0.42], [ax - 10, ay + ah * 0.90]], g.fillStyle);
    g.restore();

    const cx = ax + aw * 0.5;
    const cy = ay + ah * 0.46;
    poly(g, [[cx, cy - 36], [cx + 28, cy], [cx, cy + 36], [cx - 28, cy]], '#0B0B0F', isDisguised ? '#b8b2a2' : (gr.glow || sch.color), 2.4);
    strokeText(g, sch.key, cx, cy + 1, 24, isDisguised ? '#e8e2d4' : sch.color, '#0B0B0F', 3);
  }

  /**
   * 渲染高清 320×448 P5 刀锋质感潮兽卡面（零扭曲 drawImageCover + 实绩战痕铭刻）
   * 同时兼容两种调用签名：
   *   renderCardTexture(card, opts)
   *   renderCardTexture(card, peelStage, opts)
   */
  function renderCardTexture(card, peelOrOpts, maybeOpts) {
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);
    const c = resolveCard(card);
    const entryFallback = (card && typeof card === 'object' && card.cardId) ? card : null;

    const peelStage = c.isFake ? clampInt(opts.peelStage ?? entryFallback?.peelStage ?? 0, 0, 3) : 0;
    const stars = clampInt(opts.stars ?? entryFallback?.stars ?? 1, 1, MAX_STARS);
    const forceBack = !!opts.back;
    const showAnomaly = opts.showAnomaly !== false;
    const modObj = resolveMod(opts.modId !== undefined ? opts.modId : entryFallback?.modId);
    const scarInfo = parseScars(opts.scars ?? opts.entry?.scars ?? entryFallback?.scars);
    const artSrc = getCardArtSrc(c, peelStage);
    const artImg = forceBack ? null : getCardArtImage(artSrc);
    const artReady = isImageReady(artImg);

    const key = forceBack
      ? 'BACK_V5_P5'
      : `${c.id}_p${peelStage}_s${stars}_a${showAnomaly ? 1 : 0}${modObj ? `_m${modObj.id}` : ''}${scarInfo.cacheTag}`;

    if (texCache.has(key)) {
      const cached = texCache.get(key);
      if (forceBack || cached._artReady || !artReady) {
        return cached;
      }
      texCache.delete(key);
    }
    if (texCache.size > 160) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 448;
    cv._artSrc = forceBack ? '' : artSrc;
    cv._artReady = forceBack ? isImageReady(images.back) : artReady;
    const g = cv.getContext('2d');
    g.scale(1.6, 1.6);
    g.lineJoin = 'round';

    if (forceBack) {
      box(g, 1, 1, 198, 278, 9, null);
      g.save();
      g.clip();
      if (isImageReady(images.back)) {
        drawImageCover(g, images.back, 0, 0, 200, 280, 0.5, 0.5);
      } else {
        g.fillStyle = '#0B0B0F';
        g.fillRect(0, 0, 200, 280);
        poly(g, [[0, 178], [200, 74], [200, 122], [0, 226]], '#E60012');
        rivet(g, 100, 140, 34, '#FAF6EE');
        rivet(g, 100, 140, 22, '#0B0B0F');
      }
      g.restore();
      box(g, 2, 2, 196, 276, 8, null, '#0B0B0F', 3.4);
      box(g, 4.5, 4.5, 191, 271, 6.5, null, '#ffcf6c', 1.8);
      texCache.set(key, cv);
      return cv;
    }

    const info = displayInfo(c, peelStage, { stars, modId: modObj?.id || null });
    const gr = info.gradeObj || GRADE_MAP.N;
    const sch = SCHOOLS[normalizeSchool(c.school)] || SCHOOLS.wind;
    const matObj = MATERIALS[normalizeMaterial(c.mat)] || MATERIALS.thin;
    const isDisguised = info.isDisguised;
    const isEliteArt = !isDisguised && (gr.id === 'PR' || gr.id === 'UR' || gr.id === 'SP' || gr.id === 'MR' || gr.id === 'SSR');

    // 1. P5 高对比金属刀锋外框
    const ramp = g.createLinearGradient(10, 0, 184, 280);
    const palette = isDisguised ? ['#d4d0c4', '#7b7870', '#dedad0', '#48453f', '#b4b0a4'] : gr.metal;
    palette.forEach((v, i) => ramp.addColorStop(i / 4, v));

    box(g, 1.5, 1.5, 197, 277, 10, ramp, '#0B0B0F', 3.2);
    const innerEdgeCol = isDisguised ? '#34302b' : (gr.idx >= 6 ? '#E60012' : gr.idx >= 3 ? '#E60012cc' : '#28232a');
    box(g, 6.5, 6.5, 187, 267, 5, '#0B0B0F', innerEdgeCol, gr.idx >= 6 ? 2.2 : 1.7);

    // 2. 零扭曲独立单图插画窗（100% 等比 drawImageCover，彻底杜绝拉伸）
    g.save();
    const ax = isEliteArt ? 7 : 8.5;
    const ay = isEliteArt ? 7 : 8.5;
    const aw = 200 - ax * 2;
    const ah = isEliteArt ? 246 : 212;

    if (isEliteArt) {
      box(g, ax, ay, aw, 280 - ay * 2, 4, null);
    } else {
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(ax + aw, ay);
      g.lineTo(ax + aw, 206);
      g.lineTo(ax, 218);
      g.closePath();
    }
    g.clip();

    if (artReady) {
      if (isDisguised) {
        g.filter = 'saturate(58%) contrast(110%) brightness(90%)';
      } else if (gr.idx === 0) {
        g.filter = 'saturate(90%) contrast(102%)';
      } else if (gr.idx >= 6) {
        g.filter = 'saturate(106%) contrast(104%)';
      } else {
        g.filter = 'none';
      }
      drawImageCover(g, artImg, ax, ay, aw, ah, 0.5, isEliteArt ? 0.44 : 0.48);
      g.filter = 'none';
    } else {
      drawFallbackSpiritArt(g, ax, ay, aw, ah, sch, gr, isDisguised);
    }

    // 底部深暗过渡（为高阶全幅插画托起斜切名牌）
    if (isEliteArt) {
      const shadow = g.createLinearGradient(0, 158, 0, 273);
      shadow.addColorStop(0, 'rgba(11,11,15,0)');
      shadow.addColorStop(0.55, 'rgba(11,11,15,0.68)');
      shadow.addColorStop(1, 'rgba(11,11,15,0.96)');
      g.fillStyle = shadow;
      g.fillRect(ax, 158, aw, 118);
    } else {
      const topVig = g.createLinearGradient(0, 174, 0, 220);
      topVig.addColorStop(0, 'rgba(11,11,15,0)');
      topVig.addColorStop(1, 'rgba(11,11,15,0.52)');
      g.fillStyle = topVig;
      g.fillRect(ax, 174, aw, 46);
    }

    // 稀有度专属扫光与浮雕工艺
    if (!isDisguised) {
      if (gr.id === 'NR' || gr.id === 'SP') {
        const holo = g.createLinearGradient(0, 10, 180, 240);
        holo.addColorStop(0.16, 'rgba(255,255,255,0)');
        holo.addColorStop(0.38, 'rgba(60,232,213,0.20)');
        holo.addColorStop(0.54, 'rgba(255,140,224,0.18)');
        holo.addColorStop(0.70, 'rgba(255,255,255,0)');
        g.fillStyle = holo;
        g.fillRect(ax, ay, aw, 266);
      } else {
        const sweep = g.createLinearGradient(0, 6, 165, 245);
        sweep.addColorStop(0, 'rgba(255,255,255,0.08)');
        sweep.addColorStop(0.16, 'rgba(255,255,255,0)');
        sweep.addColorStop(0.60, 'rgba(255,255,255,0)');
        sweep.addColorStop(0.73, gr.idx >= 6 ? 'rgba(255,244,186,0.26)' : 'rgba(255,255,255,0.10)');
        sweep.addColorStop(0.84, 'rgba(255,255,255,0)');
        g.fillStyle = sweep;
        g.fillRect(ax, ay, aw, 266);
      }
      if (gr.id === 'HR') {
        g.strokeStyle = 'rgba(255,255,255,0.30)';
        g.lineWidth = 1.5;
        g.strokeRect(13, 13, 174, 194);
      }
    } else if (showAnomaly) {
      // 伪标残卡：主角直觉可见的右下暗金微光裂纹
      g.save();
      g.strokeStyle = '#ffd55e';
      g.shadowColor = '#ffaa1e';
      g.shadowBlur = 9;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(188, 164);
      g.lineTo(171, 181);
      g.lineTo(177, 190);
      g.lineTo(156, 206);
      g.stroke();
      g.restore();
    }
    g.restore();

    // 3. P5 黑红/烫金高对比斜切名牌底座
    const slashFill = isEliteArt ? 'rgba(11,11,15,0.84)' : '#0B0B0F';
    const slashAccent = isDisguised ? '#8c867b' : (gr.idx >= 6 ? gr.glow : '#E60012');
    poly(g, [[7.5, 217], [192.5, 205], [192.5, 272.5], [7.5, 272.5]], slashFill);
    // 锐利双刀锋斜线（白锋 + 猩红/烫金锋）
    poly(g, [[7.5, 215], [192.5, 203], [192.5, 205.2], [7.5, 217.2]], isDisguised ? '#d8d3c5' : '#FAF6EE');
    poly(g, [[7.5, 217], [192.5, 205], [192.5, 209.6], [7.5, 221.6]], slashAccent);

    // 4. 战痕微边：累计翻牌 >= 12 次永久烫印炽金光棱战痕边
    if (scarInfo.veteranTier >= 1) {
      g.save();
      const scarGrad = g.createLinearGradient(6, 10, 194, 270);
      scarGrad.addColorStop(0, '#ffe880');
      scarGrad.addColorStop(0.26, '#ff5533');
      scarGrad.addColorStop(0.52, '#faf6ee');
      scarGrad.addColorStop(0.76, '#3ce8d5');
      scarGrad.addColorStop(1, '#ffd43b');
      g.shadowColor = scarInfo.veteranTier >= 2 ? '#ffaa28' : '#ffd43b';
      g.shadowBlur = scarInfo.veteranTier >= 2 ? 7 : 4.5;
      box(g, 4.5, 4.5, 191, 271, 8, null, scarGrad, scarInfo.veteranTier >= 2 ? 2.4 : 1.7);
      // 左下与右上刀锋战痕微焰角饰
      poly(g, [[7, 198], [15, 202], [11, 214], [7, 212]], '#ffd862');
      poly(g, [[193, 74], [186, 78], [189, 90], [193, 88]], '#ffd862');
      rivet(g, 14, 206, 4.4, '#fff8d6');
      if (scarInfo.veteranTier >= 2) {
        rivet(g, 187, 82, 4.6, '#fff8d6');
      }
      g.restore();
    }

    // 5. 左上角：P5 猩红/黑金凌厉斜切品阶牌
    const lbl = isDisguised ? `${gr.label}?` : gr.label;
    const gw = lbl.length >= 3 ? 74 : lbl.length === 2 ? 58 : 44;
    const badgeBack = isDisguised ? '#6b675e' : (gr.idx >= 6 ? '#E60012' : sch.color);
    const badgeFill = isDisguised ? '#2a2825' : '#0B0B0F';
    poly(g, [[5, 6], [gw + 14, 6], [gw + 3, 37], [5, 41]], badgeBack);
    poly(g, [[4, 4], [gw + 10, 4], [gw - 1, 34], [4, 38]], badgeFill, ramp, 1.8);
    g.save();
    g.translate(gw * 0.5 + 3.5, 21.5);
    g.transform(1, 0, -0.14, 1, 0, 0);
    strokeText(g, lbl, 0, 0, lbl.length >= 3 ? 21 : 23, isDisguised ? '#f5e4a8' : palette[2], '#0B0B0F', 2.6);
    g.restore();

    // 6. 右上角：4 流派高对比刀锋燕尾旗（风 / 火 / 雷 / 铁）
    poly(g, [[154, 5], [194, 5], [194, 47], [174, 39.5], [154, 47]], isDisguised ? '#2c2926' : '#0B0B0F', isDisguised ? '#8c867b' : sch.color, 1.8);
    poly(g, [[156, 7], [192, 7], [192, 12.5], [156, 12.5]], isDisguised ? '#6c6860' : sch.color);
    strokeText(g, sch.key, 174, 26.5, 19.5, '#FAF6EE', '#0B0B0F', 2.6);

    // 7. 右侧材质角标（厚 / 膜，纸卡保持留白清爽）
    if (matObj.tag) {
      poly(g, [[163, 51], [194, 51], [194, 70], [158, 70]], 'rgba(11,11,15,0.92)', matObj.color, 1.6);
      poly(g, [[190.5, 52], [193, 52], [193, 69], [190.5, 69]], matObj.color);
      strokeText(g, matObj.tag, 175.5, 60.8, 11.5, matObj.color, '#0B0B0F', 2.2);
    }

    // 8. 左上改卡角标（仅显式传入 modId 时浮在品阶牌下方）
    if (modObj) {
      poly(g, [[6, 44], [55, 44], [48, 63], [6, 63]], 'rgba(11,11,15,0.94)', modObj.color, 1.6);
      strokeText(g, modObj.short, 28, 53.6, 11.5, modObj.color, '#0B0B0F', 2.2);
    }

    // 9. 永久「实绩战痕」斩 Boss 猩红鎏金星标（烫印在卡面左侧斜边）
    if (scarInfo.killStars > 0) {
      const startY = modObj ? 67 : 46;
      const rh = 20 + scarInfo.killStars * 15;
      poly(g, [[6, startY], [28, startY], [24, startY + rh], [6, startY + rh + 4]], 'rgba(11,11,15,0.92)', '#E60012', 1.5);
      // 顶格「斩」猩红烫金印章
      poly(g, [[8, startY + 2], [25.5, startY + 2], [24.2, startY + 17.5], [8, startY + 17.5]], '#E60012');
      strokeText(g, '斩', 16.5, startY + 10.2, 10.5, '#FFE880', '#0B0B0F', 2);
      // 1~3 颗锐利红金击坠星
      for (let i = 0; i < scarInfo.killStars; i++) {
        const sy = startY + 26.5 + i * 14.5;
        rivet(g, 15.8, sy, 6.4, '#0B0B0F');
        rivet(g, 15.8, sy, 5.4, '#E60012');
        rivet(g, 15.8, sy, 3.8, '#FFE57A');
      }
    }

    // 10. 底部斜体卡名（适配 2~9 字潮灵与零号觉醒名，绝不裁边）
    g.save();
    g.translate(100, 234.5);
    g.transform(1, -0.052, -0.13, 1, 0, 0);
    const titleLen = info.title.length;
    const sz = titleLen >= 8 ? 19.5 : titleLen >= 6 ? 22.5 : titleLen === 5 ? 25.5 : titleLen === 4 ? 29.5 : 34;
    strokeText(g, info.title, 0, 0, sz, isDisguised ? '#e8e2d4' : gr.nameCol, '#08060A', 5.5);
    g.restore();

    // 11. 底部金属双翼与清晰星级徽标
    for (const side of [1, -1]) {
      g.save();
      g.translate(100, 259.5);
      g.scale(side, 1);
      poly(g, [[12, 0], [28, -1], [72, -1], [85, -11], [85, -3.5], [78, 1.5], [22, 1.5]], ramp);
      rivet(g, 33, 0, 3.6, isDisguised ? '#a8a296' : '#E60012');
      g.restore();
    }
    const gap = 14;
    const startX = 100 - ((stars - 1) * gap) * 0.5;
    for (let i = 0; i < stars; i++) {
      const sx = startX + i * gap;
      rivet(g, sx, 259.5, 6.6, '#0B0B0F');
      if (stars >= 3) {
        rivet(g, sx, 259.5, 5.6, '#E60012');
        rivet(g, sx, 259.5, 4.1, '#FFF099');
      } else if (stars === 2) {
        rivet(g, sx, 259.5, 5.2, '#FFE57A');
      } else {
        rivet(g, sx, 259.5, 4.8, isDisguised ? '#c8c2b4' : '#FAF6EE');
      }
    }

    texCache.set(key, cv);
    return cv;
  }

  function paintPreview(canvas, card, peelOrOpts, maybeOpts) {
    const tex = renderCardTexture(card, peelOrOpts, maybeOpts);
    canvas.width = tex.width;
    canvas.height = tex.height;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(tex, 0, 0);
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
    CARDS,
    CARD_MAP,
    images,
    artImages,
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
