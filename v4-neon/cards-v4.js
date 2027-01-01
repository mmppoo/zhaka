/* 《这卡我炸定了》v4.3 · 精简 4 流派 × 3 材质 × 4 反应 × 4 改卡 + 透明战力成长公式
 * 彻底继承 3.0 原版精品全出血精印卡面结构（金属渐变框 + 凌厉斜切标级 + 流派燕尾旗 + 厚描边斜体卡名 + 金属星芒底饰），
 * 并提供透明可算的升星 / 破壳 / 改卡力道计算器 getCardStats(card, opts)。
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

  // 透明升星与伪标破壳成长倍率表（与 V4World 保持 100% 一致）
  const MAX_STARS = 3;
  const STAR_NEED = [0, 2, 3];               // 1★升2★需2片，2★升3★需3片
  const STAR_MULT = [1.0, 1.0, 1.32, 1.72];  // 1★=1.00, 2★=1.32 (+32%), 3★=1.72 (+72%)
  const PEEL_MULTS = [1.0, 2.45, 5.85, 10.0]; // 0阶 N? / 1阶 SR / 2阶 UR / 3阶 SSR
  const PEEL_UNLOCK_STAGES = [
    { stage: 0, grade: 'N',   unlockAct: 1, unlockLabel: '初始伪标残卡',           locked: false, lockReason: '' },
    { stage: 1, grade: 'SR',  unlockAct: 1, unlockLabel: '梧桐小区破壳',           locked: false, lockReason: '' },
    { stage: 2, grade: 'UR',  unlockAct: 2, unlockLabel: '青藤街区破壳',           locked: false, lockReason: '' },
    { stage: 3, grade: 'SSR', unlockAct: 3, unlockLabel: '国运天外擂终极觉醒（锁定）', locked: true,  lockReason: '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身' }
  ];

  // 3 种一眼分清的物理卡质：纸（无角标）/ 厚（扣角撬边）/ 膜（斜切推滑）
  const CORE_MATERIALS = ['thin', 'thick', 'film'];
  const MATERIALS = {
    thin:  { id: 'thin',  name: '纸卡', short: '纸', tag: '',   color: '#84f5be', mass: 0.85, friction: 4.8, suction: 0.12, curlEase: 1.25, desc: '普通纸卡，轻薄吃风，翘边好吹' },
    thick: { id: 'thick', name: '厚卡', short: '厚', tag: '厚', color: '#ffca44', mass: 1.72, friction: 5.7, suction: 0.26, curlEase: 0.64, desc: '加厚硬卡，沉重耐吹，先扣角撬边再灌风' },
    film:  { id: 'film',  name: '膜卡', short: '膜', tag: '膜', color: '#64ece0', mass: 1.05, friction: 1.9, suction: 0.88, curlEase: 0.65, desc: '覆膜滑卡，贴地吸真空，侧手斜切推滑' }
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

  // 4 大一眼秒懂的核心流派：风 / 火 / 雷 / 铁
  const CORE_SCHOOLS = ['wind', 'fire', 'volt', 'iron'];
  const SCHOOLS = {
    wind: { id: 'wind', key: '风', name: '掀风', color: '#59e7d4', ink: '#065c5c', desc: '翘边暴击 + 尾流连掀' },
    fire: { id: 'fire', key: '火', name: '爆燃', color: '#ff6e42', ink: '#942212', desc: '遇油膜气爆 + 翻卡炸邻卡' },
    volt: { id: 'volt', key: '雷', name: '感电', color: '#cba3ff', ink: '#532688', desc: '遇水洼传导震翘全场' },
    iron: { id: 'iron', key: '铁', name: '重撞', color: '#ffba49', ink: '#804108', desc: '硬砸叠卡 + 撞击连弹 + 留场接力' }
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

  // 砍掉晦涩 9 标签展示（保留空对象防旧代码报错）
  const TAGS = {};

  // 4 条极直白核心物理反应（与 4 大流派一一对应）
  const SYNERGIES = [
    {
      id: 'gap_cup',
      school: 'wind',
      name: '风吹翘边',
      pair: '风 / 拱掌 + 翘边',
      mult: 2.4,
      color: '#59e7d4',
      desc: '拍在翘起边外侧灌风，打出 ×2.4 风口暴击并掀动邻卡'
    },
    {
      id: 'oil_fire',
      school: 'fire',
      name: '火炸油膜',
      pair: '火卡 / 刷煤油 + 油膜',
      mult: 2.1,
      color: '#ff6e42',
      desc: '火卡或煤油改卡命中油膜，引爆气浪 ×2.1 炸翻邻卡'
    },
    {
      id: 'water_volt',
      school: 'volt',
      name: '雷导水洼',
      pair: '雷卡 / 绕铜丝 + 水洼',
      mult: 1.8,
      color: '#cba3ff',
      desc: '雷卡或铜丝改卡打进水洼，电弧 ×1.8 震翘全场湿卡'
    },
    {
      id: 'iron_impact',
      school: 'iron',
      name: '铁撞连弹',
      pair: '铁卡 / 贴铁片 + 砸撞留场',
      mult: 1.7,
      color: '#ffba49',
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
      color: '#59e7d4',
      atkRate: 0.15,
      phys: { gapBonus: 7, gapDmgMult: 1.13, reachMult: 1.14 },
      desc: '翘边风口伤害 +30%，基础力道 +15%，归属风'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油',
      short: '煤油',
      school: 'fire',
      color: '#ff6e42',
      atkRate: 0.20,
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25 },
      desc: '命中留油并引爆气浪，力道 +20%，归属火'
    },
    {
      id: 'copper_wire',
      name: '绕铜丝',
      short: '铜丝',
      school: 'volt',
      color: '#cba3ff',
      atkRate: 0.20,
      phys: { conductVolt: true, wetMult: 1.22, curlBonus: 6 },
      desc: '遇水洼感电全翘，力道 +20%，归属雷'
    },
    {
      id: 'iron_plate',
      name: '贴铁片',
      short: '贴铁',
      school: 'iron',
      color: '#ffba49',
      atkRate: 0.35,
      phys: { massMult: 1.50, impactMult: 1.18, pryBonus: 5, collisionMult: 1.28, relayMult: 1.25 },
      desc: '砸击与撞卡力道 +35%，撬边 +5°，归属铁'
    }
  ];
  const MOD_MAP = Object.fromEntries(MODS.map((m) => [m.id, m]));
  const MOD_ALIASES = {
    // 兼容旧版 6 改卡与旧存档别名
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
      desc: '对厚卡伤害 ×1.32，撞击传力 +25%'
    },
    {
      id: 'marble_jar',
      name: '弹珠罐',
      tag: '撞击连弹',
      iconIdx: 2,
      tile: 5,
      color: '#5be8db',
      effect: { collisionMult: 1.55, bankMult: 1.55, pushMult: 1.22 },
      desc: '撞卡与撞沿伤害 ×1.55，推滑初速 +22%'
    },
    {
      id: 'jade_gourd',
      name: '青玉葫芦',
      tag: '回旋尾流',
      iconIdx: 3,
      tile: 6,
      color: '#78f5a3',
      effect: { wakeRadiusMult: 1.28, wakeDmgMult: 1.35, multiFlipBonus: 0.18 },
      desc: '翻卡尾流范围 +28%、伤害 ×1.35，连翻更猛'
    },
    {
      id: 'iron_beads',
      name: '铁念珠',
      tag: '重震连环',
      iconIdx: 0,
      tile: 3,
      color: '#ffca44',
      effect: { heavyFlipShock: true, shockDmg: 32, shockCurl: 10 },
      desc: '每翻掉厚卡或阵眼卡，全场震波再撬 +10°'
    },
    {
      id: 'folding_fan',
      name: '折扇',
      tag: '巧劲扩窗',
      iconIdx: 4,
      tile: 7,
      color: '#ffdf6b',
      effect: { wideSweet: true, windMult: 1.22 },
      desc: '巧劲绿窗扩至 62%~94%，风卡与拱掌 ×1.22'
    },
    {
      id: 'chalk_dust',
      name: '粉笔灰',
      tag: '防滑巧劲',
      iconIdx: 5,
      tile: 8,
      color: '#d8e9ff',
      effect: { pryBonus: 5, sweetBonus: 0.2 },
      desc: '所有手法撬角 +5°，巧劲暴击倍率再 +0.20×'
    }
  ];
  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));

  function buildFakeStages(cfg) {
    return [
      {
        stage: 0,
        grade: 'N',
        title: cfg.s0Title,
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
        tag: '一阶破壳 · 梧桐小区',
        unlockAct: 1,
        unlockLabel: '梧桐小区破壳',
        locked: false,
        desc: cfg.s1Desc
      },
      {
        stage: 2,
        grade: 'UR',
        title: cfg.s2Title,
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
        tag: '终极觉醒 · 国运天外擂',
        unlockAct: 3,
        unlockLabel: '国运天外擂终极觉醒（锁定）',
        locked: true,
        lockReason: '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身',
        desc: cfg.s3Desc
      }
    ];
  }

  // 28 张实体卡库（统一归并至 4 核心流派 wind/fire/volt/iron × 3 核心材质 thin/thick/film）
  const CARDS = [
    // N 普卡 (4)
    { id: 'n_bear',       name: '黑熊精',   grade: 'N',  mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'fire',     tile: 5, power: 18,  flavor: '小卖部五毛包常客，纸板厚实耐砸。', perk: '扣角撬边多翘 6°，砸卡更沉' },
    { id: 'n_fish',       name: '沙悟净',   grade: 'N',  mat: 'thin',  school: 'wind', tags: ['wind'], sheet: 'wind',     tile: 6, power: 14,  flavor: '普通薄纸轻卡，边角吃风好上手。', perk: '拱掌气浪宽一圈，好吹翘边' },
    { id: 'n_wind',       name: '黄风怪',   grade: 'N',  mat: 'thin',  school: 'wind', tags: ['wind'], sheet: 'wind',     tile: 4, power: 16,  flavor: '顺缝一吹就带起尘土的小区旧卡。', perk: '钻缝借风更猛，翘边翻得快' },
    { id: 'n_bug',        name: '九头虫',   grade: 'N',  mat: 'film',  school: 'volt', tags: ['volt'], sheet: 'fire',     tile: 6, power: 19,  flavor: '亮面覆膜滑卡，沾水滑得像泥鳅。', perk: '水洼里极滑，撞卡顺带感电' },

    // R 铜精印 (4)
    { id: 'r_horse',      name: '白龙马',   grade: 'R',  mat: 'film',  school: 'iron', tags: ['iron'], sheet: 'wind',     tile: 1, power: 34,  flavor: '阿满最爱的铜边滑卡，推撞极其凶狠。', perk: '斜切推滑极猛，撞卡连弹翻面' },
    { id: 'r_pig',        name: '猪八戒',   grade: 'R',  mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'wind',     tile: 5, power: 36,  flavor: '粘过两层硬纸板，拍下井盖嗡嗡震。', perk: '厚卡重砸震井盖，邻卡齐翘' },
    { id: 'r_thunder',    name: '雷公',     grade: 'R',  mat: 'thin',  school: 'volt', tags: ['volt'], sheet: 'thunder',  tile: 6, power: 38,  flavor: '雨后打进水洼竟会劈啪引电。', perk: '打进水洼连环感电，湿卡全翘' },
    { id: 'r_flash',      name: '电母',     grade: 'R',  mat: 'film',  school: 'volt', tags: ['volt'], sheet: 'thunder',  tile: 7, power: 35,  flavor: '反光刺眼，专破贴地吸死的覆膜卡。', perk: '专克覆膜吸地，水洼传导增伤' },

    // NR 镭射闪 (4)
    { id: 'nr_fire',      name: '红孩儿',   grade: 'NR', mat: 'thin',  school: 'fire', tags: ['fire'], sheet: 'fire',     tile: 2, power: 54,  flavor: '彩虹镭射闪卡，翻面自带烈焰气浪。', perk: '翻卡自带火浪，顺势炸翻邻卡' },
    { id: 'nr_axe',       name: '巨灵神',   grade: 'NR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'fire',     tile: 4, power: 58,  flavor: '压边加厚重卡，一甩就能砸散叠堆。', perk: '超重硬卡，飞卡一下砸散叠堆' },
    { id: 'nr_rain',      name: '雨师',     grade: 'NR', mat: 'film',  school: 'volt', tags: ['volt'], sheet: 'moon',     tile: 4, power: 52,  flavor: '雨桐套了两层膜，平拍几乎纹丝不动。', perk: '斜切破膜溅电花，震翘水洼卡' },
    { id: 'nr_oil',       name: '火德星君', grade: 'NR', mat: 'film',  school: 'fire', tags: ['fire'], sheet: 'fire',     tile: 3, power: 56,  flavor: '红漆油亮镭射卡，擦过油膜轰出火柱。', perk: '命中留油膜，遇火炸翻一片' },

    // SR 银紫烫 (4)
    { id: 'sr_bull',      name: '牛魔王',   grade: 'SR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'fire',     tile: 1, power: 78,  flavor: '银紫烫边硬卡，撞到井沿反弹更猛。', perk: '撞井沿反弹不减速，越撞越狠' },
    { id: 'sr_fan',       name: '铁扇公主', grade: 'SR', mat: 'thin',  school: 'wind', tags: ['wind'], sheet: 'wind',     tile: 3, power: 80,  flavor: '一掌掀起旋风，翘边卡遇上直接起飞。', perk: '掀翻后再卷旋风，连吹邻近翘边' },
    { id: 'sr_bird',      name: '精卫',     grade: 'SR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'moon',     tile: 1, power: 76,  flavor: '韧性十足，留在场上可借力二次弹射。', perk: '飞卡留场当跳板，扫过接力翻倍' },
    { id: 'sr_roc',       name: '金翅大鹏', grade: 'SR', mat: 'thin',  school: 'wind', tags: ['wind'], sheet: 'wind',     tile: 2, power: 84,  flavor: '双翼裁风如刃，贴地斜切横穿井盖。', perk: '斜切风道加长，横穿井盖连扫' },

    // HR 浮雕稀 (2)
    { id: 'hr_bow',       name: '后羿',     grade: 'HR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'creation', tile: 1, power: 112, flavor: '立体浮雕压纹，文具街镇店珍藏。', perk: '长距重切贯远端，撞击力道足' },
    { id: 'hr_zhurong',   name: '祝融',     grade: 'HR', mat: 'thick', school: 'fire', tags: ['fire'], sheet: 'creation', tile: 3, power: 118, flavor: '赤金火纹浮雕，沾油便能连环引爆。', perk: '翻卡烈焰爆燃，连炸全场油膜' },

    // PR 满幅异画 (2)
    { id: 'pr_snake',     name: '白素贞',   grade: 'PR', mat: 'film',  school: 'volt', tags: ['volt'], sheet: 'lake',     tile: 0, power: 138, flavor: '满幅特种异画膜卡，触手冰凉极滑。', perk: '极滑膜卡配感电，轻松破膜破防' },
    { id: 'pr_leizhenzi', name: '雷震子',   grade: 'PR', mat: 'thin',  school: 'volt', tags: ['volt'], sheet: 'thunder',  tile: 0, power: 144, flavor: '风雷双翼异画，打进水洼串成雷网。', perk: '水洼拉出广域雷网，全员震翘' },

    // UR 碎钻烫金 (2)
    { id: 'ur_axe',       name: '盘古',     grade: 'UR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'creation', tile: 0, power: 185, flavor: '碎钻烫金重卡，扣角一砸半桌起翘。', perk: '扣角重震无视叠压，一砸半桌翘' },
    { id: 'ur_xiangyu',   name: '项羽',     grade: 'UR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'history',  tile: 1, power: 192, flavor: '烫金霸王重卡，撞卡震得半桌弹起。', perk: '重撞震波翻倍，撞卡连掀残血' },

    // SP 赛事特典 (1)
    { id: 'sp_fan',       name: '诸葛亮',   grade: 'SP', mat: 'thin',  school: 'wind', tags: ['wind'], sheet: 'history',  tile: 3, power: 220, flavor: '赛事折光特典，借风放大一切进风口。', perk: '风口暴击大涨，巧劲绿窗更宽' },

    // MR 黑金秘藏 (1)
    { id: 'mr_sword',     name: '韩信',     grade: 'MR', mat: 'thick', school: 'iron', tags: ['iron'], sheet: 'history',  tile: 0, power: 290, flavor: '黑金秘藏，手感沉重如冷铁。', perk: '飞卡留场二段连弹，重撞翻倍' },

    // 主角特质：4 张伪标残卡（严格 4 阶：0: N? / 1: SR 梧桐小区 / 2: UR 青藤街区 / 3: SSR 国运天外擂锁定）
    {
      id: 'fake_wukong',
      isFake: true,
      fakeName: '一块石头',
      fakeTag: '战力 0',
      fakeHint: '印成 0 战力废卡，掂在手里沉得像铁，边缝透出一丝金芒。',
      name: '孙悟空',
      grade: 'N',
      stages: buildFakeStages({
        s0Title: '一块石头',
        s0Desc: '误印成 0 战力废卡，重量反常、边缘微烫。',
        s1Title: '石猴初醒',
        s1Desc: '梧桐小区破壳！砸卡震出金浪，翻卡自带爆燃。',
        s2Title: '齐天大圣',
        s2Desc: '青藤街区破壳！金箍横扫，气浪与重撞一击散阵。',
        s3Title: '孙悟空',
        s3Desc: '国运天外擂终极觉醒！大圣金影现世，连翻全场！'
      }),
      mat: 'thick',
      school: 'fire',
      tags: ['fire'],
      sheet: 'fire',
      tile: 0,
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '伪标残卡，擦漆逐阶觉醒显真身'
    },
    {
      id: 'fake_nuwa',
      isFake: true,
      fakeName: '补锅姑娘',
      fakeTag: '战力 0',
      fakeHint: '一毛筐里没人要的灰卡，逆光下五块石头隐约流光。',
      name: '女娲',
      grade: 'N',
      stages: buildFakeStages({
        s0Title: '补锅姑娘',
        s0Desc: '嫌弃的三毛灰卡，拍下却能把旁卡悄悄震翘。',
        s1Title: '五色石影',
        s1Desc: '梧桐小区破壳！出拍溅射灵石电光，贴地卡自翘。',
        s2Title: '补天神女',
        s2Desc: '青藤街区破壳！五色神光点砸硬卡，水洼连电。',
        s3Title: '女娲',
        s3Desc: '国运天外擂终极觉醒！无视吸地与厚卡连环掀翻！'
      }),
      mat: 'thick',
      school: 'volt',
      tags: ['volt'],
      sheet: 'sky',
      tile: 0,
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '伪标残卡，震起贴地卡顺带感电'
    },
    {
      id: 'fake_nezha',
      isFake: true,
      fakeName: '卖轮子的',
      fakeTag: '战力 0',
      fakeHint: '错归进道具类的旧卡，搓开卡角指尖莫名发烫。',
      name: '哪吒',
      grade: 'N',
      stages: buildFakeStages({
        s0Title: '卖轮子的',
        s0Desc: '标成修车道具，滑行撞卡却快得离谱。',
        s1Title: '风火双轮',
        s1Desc: '梧桐小区破壳！滑过之处自带爆燃火浪。',
        s2Title: '三坛海会',
        s2Desc: '青藤街区破壳！火环连撞，专收翘边厚卡。',
        s3Title: '哪吒',
        s3Desc: '国运天外擂终极觉醒！风火轮连环引爆整桌！'
      }),
      mat: 'film',
      school: 'fire',
      tags: ['fire'],
      sheet: 'fire',
      tile: 8,
      power: 0,
      realBasePower: 36,
      truePower: 999,
      perk: '伪标残卡，滑行燃火撞卡引气爆'
    },
    {
      id: 'fake_erlang',
      isFake: true,
      fakeName: '遛狗的',
      fakeTag: '战力 1',
      fakeHint: '印得灰蒙蒙的路人卡，额头竖纹晃动时闪过银光。',
      name: '二郎神',
      grade: 'N',
      stages: buildFakeStages({
        s0Title: '遛狗的',
        s0Desc: '不起眼的街坊卡，平拍气浪却比常卡宽一圈。',
        s1Title: '清源真君',
        s1Desc: '梧桐小区破壳！掀风气浪加宽，扫穿散落卡阵。',
        s2Title: '天眼破阵',
        s2Desc: '青藤街区破壳！洞穿覆膜吸地与叠压减伤。',
        s3Title: '二郎神',
        s3Desc: '国运天外擂终极觉醒！天眼洞开，破防收割全场！'
      }),
      mat: 'thick',
      school: 'wind',
      tags: ['wind'],
      sheet: 'wind',
      tile: 0,
      power: 1,
      realBasePower: 36,
      truePower: 999,
      perk: '伪标残卡，掀风破膜无视叠压'
    }
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  const images = {};
  const texCache = new Map();

  async function loadImages(basePath = '../web/assets/') {
    const names = [
      'board', 'kiosk', 'hands', 'back', 'pack', 'packlake', 'packsky', 'packtime',
      'effects', 'rivals', 'relics', 'fire', 'wind', 'thunder', 'creation', 'moon', 'sky', 'lake', 'history'
    ];
    await Promise.all(names.map((key) => new Promise((resolve) => {
      const im = new Image();
      im.onload = () => { images[key] = im; resolve(); };
      im.onerror = () => { resolve(); };
      im.src = basePath + key + '.webp';
    })));
  }

  function resolveCard(cardOrId) {
    if (!cardOrId) return CARDS[0];
    if (typeof cardOrId === 'string') return CARD_MAP[cardOrId] || CARDS[0];
    if (cardOrId.cardId && CARD_MAP[cardOrId.cardId]) return CARD_MAP[cardOrId.cardId];
    if (cardOrId.id && CARD_MAP[cardOrId.id]) return CARD_MAP[cardOrId.id];
    return cardOrId;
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
   * @returns {{ atk, baseAtk, starMult, peelMult, modBonus, nextStarAtk, nextPeelAtk, summary, stars, peelStage, modId, modName, starGainPct, nextStarGain, nextPeelLocked, nextPeelLabel }}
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

    // 清晰直观的大白话变强公式摘要
    const parts = [];
    if (card.isFake) {
      if (peelStage === 0) parts.push(`隐匿底劲 ${baseAtk}`);
      else parts.push(`${peelStage}阶破壳×${peelMult}`);
    } else {
      parts.push(`基础 ${baseAtk}`);
    }
    if (stars > 1) parts.push(`${stars}★ +${starGainPct}%`);
    if (bonusPower > 0) parts.push(`淬炼 +${bonusPower}`);
    if (modObj && cur.modBonus > 0) parts.push(`${modObj.name} +${cur.modBonus}`);

    const tail = [];
    if (nextStarAtk !== null) tail.push(`升${stars + 1}★→${nextStarAtk}`);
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

  function star(g, x, y, r, n, color, inner = 0.47) {
    const pts = [];
    for (let i = 0; i < 2 * n; i++) {
      const a = (PI * i) / n - PI * 0.5;
      pts.push([x + r * Math.cos(a) * (i % 2 ? inner : 1), y + r * Math.sin(a) * (i % 2 ? inner : 1)]);
    }
    poly(g, pts, color);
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

  function displayInfo(card, peelStage = 0, opts = {}) {
    const c = resolveCard(card);
    if (!c.isFake) {
      const stats = getCardStats(c, opts);
      return {
        grade: c.grade,
        gradeObj: GRADE_MAP[c.grade],
        title: c.name,
        tag: GRADE_MAP[c.grade].title,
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
      unlockLabel: st.unlockLabel || '',
      locked: !!st.locked,
      power: stageIdx === 0 ? c.power : stageIdx === 3 ? c.truePower : stats.atk,
      realAtk: stats.atk,
      isDisguised: stageIdx === 0
    };
  }

  /* 100% 沿用原版 3.0 精良全出血卡面构图（320×448 高清） */
  function renderCardTexture(card, opts = {}) {
    const c = resolveCard(card);
    const peelStage = opts.peelStage ?? 0;
    const stars = clampInt(opts.stars ?? 1, 1, MAX_STARS);
    const forceBack = !!opts.back;
    const showAnomaly = opts.showAnomaly !== false;
    const modObj = resolveMod(opts.modId);

    const key = forceBack
      ? 'BACK_ORIG'
      : `${c.id}_p${peelStage}_s${stars}_a${showAnomaly ? 1 : 0}${modObj ? `_m${modObj.id}` : ''}`;
    if (texCache.has(key)) return texCache.get(key);
    if (texCache.size > 128) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 448;
    const g = cv.getContext('2d');
    g.scale(1.6, 1.6);
    g.lineJoin = 'round';

    if (forceBack) {
      box(g, 1, 1, 198, 278, 9, null);
      g.save();
      g.clip();
      if (images.back) g.drawImage(images.back, 0, 0, 200, 280);
      else { g.fillStyle = '#241418'; g.fillRect(0, 0, 200, 280); }
      g.restore();
      box(g, 2, 2, 196, 276, 8, null, '#ffcf6c', 3);
      texCache.set(key, cv);
      return cv;
    }

    const info = displayInfo(c, peelStage, { stars, modId: modObj?.id || null });
    const gr = info.gradeObj;
    const sch = SCHOOLS[c.school] || SCHOOLS.wind;
    const isDisguised = info.isDisguised;

    // 1. 金属外框渐变（严格复刻原版精致金属反光）
    const ramp = g.createLinearGradient(10, 0, 182, 280);
    const palette = isDisguised ? ['#d8d4c8', '#7d7a72', '#dedbd2', '#4a4741', '#bab6aa'] : gr.metal;
    palette.forEach((v, i) => ramp.addColorStop(i / 4, v));

    box(g, 1.5, 1.5, 197, 277, 10, ramp, '#1c100b', 3);
    box(g, 7, 7, 186, 266, 5, '#1d1919', '#3a2517', 2);

    // 2. 全出血插画区（绝不截断！）
    g.save();
    const pad = gr.id === 'PR' || gr.id === 'SSR' ? 6 : 10;
    box(g, pad, pad, 200 - pad * 2, 280 - pad * 2 - 1, 3, null);
    g.clip();

    const sheetImg = images[c.sheet];
    if (sheetImg) {
      const cw = sheetImg.width / 3;
      const ch = sheetImg.height / 3;
      const tx = (c.tile % 3) * cw;
      const ty = Math.floor(c.tile / 3) * ch;
      if (isDisguised) {
        g.filter = 'grayscale(100%) contrast(106%) brightness(88%)';
      } else if (gr.idx === 0) {
        g.filter = 'saturate(84%) contrast(96%)';
      } else {
        g.filter = 'none';
      }
      g.drawImage(sheetImg, tx + 5, ty + 5, cw - 10, ch - 10, pad, pad - 2, 200 - pad * 2, 280 - pad * 2 + 4);
      g.filter = 'none';
    }

    // 底部柔和压暗承托卡名
    const shadow = g.createLinearGradient(0, 154, 0, 272);
    shadow.addColorStop(0, '#10071100');
    shadow.addColorStop(0.64, '#10070d8c');
    shadow.addColorStop(1, '#090409f2');
    g.fillStyle = shadow;
    g.fillRect(pad, 152, 200 - pad * 2, 122);

    // 稀有度专属扫光工艺
    if (!isDisguised) {
      if (gr.id === 'NR' || gr.id === 'SP') {
        const holo = g.createLinearGradient(0, 10, 180, 250);
        holo.addColorStop(0.18, '#fff0');
        holo.addColorStop(0.38, '#72fff22e');
        holo.addColorStop(0.52, '#ffb5f026');
        holo.addColorStop(0.66, '#fff0');
        g.fillStyle = holo;
        g.fillRect(8, 8, 184, 264);
      } else {
        const sweep = g.createLinearGradient(0, 5, 160, 252);
        sweep.addColorStop(0, '#ffffff10');
        sweep.addColorStop(0.14, '#fff0');
        sweep.addColorStop(0.62, '#fff0');
        sweep.addColorStop(0.73, gr.idx >= 6 ? '#fff7ca38' : '#ffffff16');
        sweep.addColorStop(0.82, '#fff0');
        g.fillStyle = sweep;
        g.fillRect(8, 8, 184, 264);
      }
      if (gr.id === 'HR') {
        g.strokeStyle = 'rgba(255,255,255,0.28)';
        g.lineWidth = 1.6;
        g.strokeRect(14, 14, 172, 252);
      }
    } else if (showAnomaly) {
      // 伪标残卡：主角直觉可见的右下暗金微光裂纹
      g.save();
      g.strokeStyle = '#ffd55e';
      g.shadowColor = '#ffaa1e';
      g.shadowBlur = 9;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(188, 166);
      g.lineTo(171, 184);
      g.lineTo(177, 194);
      g.lineTo(157, 212);
      g.stroke();
      g.restore();
    }
    g.restore();

    // 3. 左上角：原版凌厉斜切等级牌
    const lbl = isDisguised ? `${gr.label}?` : gr.label;
    const gw = lbl.length >= 3 ? 75 : lbl.length === 2 ? 59 : 46;
    const badgeInk = isDisguised ? '#3d3a34' : gr.ink;
    poly(g, [[5, 5], [gw + 10, 5], [gw - 1, 37], [5, 41]], badgeInk, ramp, 2);
    g.save();
    g.translate(gw * 0.5 + 4, 23);
    g.transform(1, 0, -0.13, 1, 0, 0);
    strokeText(g, lbl, 0, 0, lbl.length >= 3 ? 23 : 24, isDisguised ? '#f5e4a8' : palette[2], badgeInk, 2);
    g.restore();

    // 4. 右上角：原版 4 流派燕尾旗（风 / 火 / 雷 / 铁）
    poly(g, [[155, 8], [191, 8], [191, 49], [173, 42], [155, 49]], isDisguised ? '#3a3733' : sch.ink, ramp, 1.8);
    strokeText(g, sch.key, 173, 26, 20, '#fffce7', '#210906', 2);

    // 5. 底部原版斜体霸气卡名
    g.save();
    g.translate(101, 231);
    g.transform(1, -0.049, -0.12, 1, 0, 0);
    const sz = info.title.length > 4 ? 27 : info.title.length > 3 ? 33 : 40;
    strokeText(g, info.title, 0, 0, sz, isDisguised ? '#e8e2d4' : gr.nameCol, '#100b10', 6);
    g.restore();

    // 6. 原版底部金属双翼与星芒底饰（2★/3★ 时在中央点亮金星，1★ 保持极致清爽）
    for (const side of [1, -1]) {
      g.save();
      g.translate(100, 259);
      g.scale(side, 1);
      poly(g, [[4, 0], [24, -1], [69, -1], [83, -13], [83, -4], [76, 1], [19, 1]], ramp);
      star(g, 29, 0, 4, 4, palette[1]);
      g.restore();
    }
    if (stars >= 2) {
      const gap = 14;
      const startX = 100 - ((stars - 1) * gap) * 0.5;
      for (let i = 0; i < stars; i++) {
        const sx = startX + i * gap;
        star(g, sx, 259, 6.6, 5, '#1b1108', 0.48);
        star(g, sx, 259, 5.2, 5, '#ffe57a', 0.48);
      }
    } else {
      poly(g, [[94, 259], [100, 254], [106, 259], [100, 264]], ramp);
    }

    // 7. 手工改卡金属小印记（仅显式传入 modId 时浮在左上等级牌下方，不遮插画）
    if (modObj) {
      poly(g, [[9, 44], [55, 44], [49, 63], [9, 63]], '#0f1826e6', modObj.color, 1.6);
      strokeText(g, modObj.short, 30, 53.5, 11.5, modObj.color, '#0a0f18', 2);
    }

    texCache.set(key, cv);
    return cv;
  }

  function paintPreview(canvas, card, opts = {}) {
    const tex = renderCardTexture(card, opts);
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
    loadImages,
    getCardStats,
    displayInfo,
    renderCardTexture,
    paintPreview
  };
})(globalThis);
