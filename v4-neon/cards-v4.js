/* 《这卡我炸定了》v8.1.0 · 大白话极简卡牌与阵营系统
 * 核心模块：
 * 1) 8阶清晰战力金字塔（猛兽 N~PR < 历史名将 HR/UR < 传世宝物 MR < 华夏真神 SSR）；
 * 2) 五大直白阵营 FACTIONS × 四大武将职业 ROLES（含华夏神明与百搭宝物）；
 * 3) 30张核心拍卡（10张猛兽 + 12张历史名将 + 4张传世宝物 + 4张华夏神明）；
 * 4) 一眼看懂的 5 卡阵营识别器 evaluateLineupBonds(handEntries, bondLevels)；
 * 5) 6本兵书 SCROLLS（买下永久升级阵营）+ 12件随身宝物 RELICS（左加倍数、右乘总伤）；
 * 6) 100% 纯离线 file:// 零跨域报错（零像素回读、全部华夏卡内置国潮矢量剪影兜底）。
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const fonts = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const serifFonts = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';
  const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));

  const HAND_SIZE = 5;

  /* ==================== 1. 8阶严密位格金字塔（凡人历史绝不混入 SSR！） ==================== */
  const GRADES = [
    {
      id: 'N',
      idx: 0,
      label: 'N',
      rankTag: '①N',
      title: '普通卡',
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
      title: '黄金卡',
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
      title: '无双猛将',
      baseChips: 220,
      tierLayer: 'history',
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
      title: '传世宝物',
      baseChips: 320,
      tierLayer: 'relic_card',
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
      title: '华夏真神',
      baseChips: 650,
      tierLayer: 'myth_god',
      metal: ['#fff6b0', '#e60012', '#fffdf2', '#170709', '#ffb718'],
      ink: '#1a0406',
      glow: '#ff3818',
      edgeAccent: '#ffd447',
      nameCol: '#fff3a6'
    }
  ];

  const GRADE_MAP = Object.fromEntries(GRADES.map((g) => [g.id, g]));
  Object.defineProperties(GRADE_MAP, {
    NR: { value: GRADE_MAP.R, enumerable: false, configurable: true },
    SP: { value: GRADE_MAP.UR, enumerable: false, configurable: true }
  });

  const MAX_STARS = 1;
  const STAR_NEED = [0, 0, 0];
  const STAR_MULT = [1.0, 1.0, 1.0, 1.0];
  const PEEL_MULTS = [1.0, 1.0, 1.0, 1.0];
  const PEEL_UNLOCK_STAGES = [
    { stage: 0, grade: 'N',  unlockAct: 1, unlockLabel: '未认出 · 废卡', locked: false, lockReason: '' },
    { stage: 1, grade: 'HR', unlockAct: 1, unlockLabel: '认出真名 · 觉醒', locked: false, lockReason: '' }
  ];

  /* ==================== 2. 五大阵营 FACTIONS × 四大职业定位 ROLES ==================== */
  const HISTORY_FACTION_IDS = ['sanguo', 'chuhan', 'junhun'];

  const FACTIONS = {
    beast: {
      id: 'beast',
      name: '猛兽阵营',
      label: '【猛兽阵营】',
      short: '猛兽',
      badge: '猛兽',
      icon: '🐾',
      color: '#7EEADA',
      ink: '#0d3632',
      isHistory: false,
      isWildFaction: false,
      desc: '基础猛兽卡，凑够2张以上同队就能加战力与倍数',
      physDesc: '2~5张猛兽同队，稳定增加起手战力和倍数'
    },
    sanguo: {
      id: 'sanguo',
      name: '三国阵营',
      label: '【三国阵营】',
      short: '三国',
      badge: '三国',
      icon: '🔥',
      color: '#FF4D3A',
      ink: '#4d0e08',
      isHistory: true,
      isWildFaction: false,
      desc: '掌风变宽，掀翻翘边卡连环加倍（诸葛亮 / 关羽 / 赵云 / 吕布 / 赤兔马）',
      physDesc: '2张掌风+18%；3张以上掌风+32%且更容易连掀邻卡'
    },
    chuhan: {
      id: 'chuhan',
      name: '楚汉阵营',
      label: '【楚汉阵营】',
      short: '楚汉',
      badge: '楚汉',
      icon: '⚡',
      color: '#B87CFF',
      ink: '#2d1152',
      isHistory: true,
      isWildFaction: false,
      desc: '冲撞穿透力强，剩拍越少伤害越猛（张良 / 霍去病 / 韩信 / 项羽）',
      physDesc: '2张冲撞保留88%冲劲；3张以上连掀敌卡冲劲更猛'
    },
    junhun: {
      id: 'junhun',
      name: '名将阵营',
      label: '【名将阵营】',
      short: '名将',
      badge: '名将',
      icon: '🛡️',
      color: '#FFB830',
      ink: '#4a2b04',
      isHistory: true,
      isWildFaction: false,
      desc: '专破厚卡重甲，重撞震翘周围敌卡（花木兰 / 秦琼 / 白起 / 岳飞）',
      physDesc: '2张撬厚卡多翘6°；3张以上重撞震翘邻卡+8°'
    },
    shenming: {
      id: 'shenming',
      name: '华夏神明',
      label: '【华夏神明】',
      short: '神明',
      badge: '神明',
      icon: '👑',
      color: '#FFD43B',
      ink: '#5c060c',
      isHistory: false,
      isWildFaction: true,
      desc: '华夏真神（孙悟空 / 哪吒 / 杨戬 / 刑天），自动百搭凑满你人数最多的阵营！',
      physDesc: '全场敌卡吸地力-25%，且自动百搭统领人数最多的历史阵营'
    }
  };

  // 非枚举辅助阵营键（百搭宝物 / 未认出废卡），既保证 Object.keys(FACTIONS) 严格为5大阵营，又防 UI 取色 undefined
  Object.defineProperties(FACTIONS, {
    wild: {
      value: {
        id: 'wild',
        name: '百搭宝物',
        label: '【百搭宝物】',
        short: '百搭',
        badge: '百搭',
        icon: '💠',
        color: '#32E6C5',
        ink: '#083632',
        isHistory: false,
        isWildFaction: false,
        isRelicWild: true,
        desc: '百搭宝物卡：认出真名后自动帮人数最多的历史阵营 +1 张凑队',
        physDesc: '自动帮人数最多的历史阵营 +1 张凑队'
      },
      enumerable: false,
      configurable: true
    },
    treasure: {
      value: {
        id: 'treasure',
        name: '百搭宝物',
        label: '【百搭宝物】',
        short: '百搭',
        badge: '百搭',
        icon: '💠',
        color: '#32E6C5',
        ink: '#083632',
        isHistory: false,
        isWildFaction: false,
        isRelicWild: true,
        desc: '百搭宝物卡：认出真名后自动帮人数最多的历史阵营 +1 张凑队',
        physDesc: '自动帮人数最多的历史阵营 +1 张凑队'
      },
      enumerable: false,
      configurable: true
    },
    none: {
      value: {
        id: 'none',
        name: '未认出',
        label: '【未认出】',
        short: '废卡',
        badge: '废卡',
        icon: '❔',
        color: '#9EA5AE',
        ink: '#262e38',
        isHistory: false,
        isWildFaction: false,
        desc: '别人当废卡的老画卡，认出真名后立刻激活阵营加成',
        physDesc: '认出真名后激活阵营与职业加成'
      },
      enumerable: false,
      configurable: true
    }
  });

  const FACTION_LIST = Object.values(FACTIONS);

  const ROLES = {
    vanguard: {
      id: 'vanguard',
      name: '猛将',
      label: '【猛将】',
      short: '猛',
      color: '#FF7A33',
      desc: '正面重撞破厚卡 · 关羽 / 吕布 / 项羽 / 秦琼 / 白起 / 孙悟空 / 刑天'
    },
    strategist: {
      id: 'strategist',
      name: '军师',
      label: '【军师】',
      short: '谋',
      color: '#3CE8D5',
      desc: '掌风更宽好瞄准 · 诸葛亮 / 张良 / 韩信'
    },
    raider: {
      id: 'raider',
      name: '奇袭',
      label: '【奇袭】',
      short: '奇',
      color: '#B87CFF',
      desc: '高速冲刺穿透 · 赵云 / 霍去病 / 花木兰 / 岳飞 / 哪吒 / 杨戬'
    },
    treasure: {
      id: 'treasure',
      name: '宝物',
      label: '【宝物】',
      short: '宝',
      color: '#32E6C5',
      desc: '传世宝物卡 · 赤兔马 / 芭蕉扇 / 风火轮 / 八卦炉'
    }
  };
  const ROLE_LIST = Object.values(ROLES);

  const DEFAULT_BOND_LEVELS = Object.freeze({
    beast: 1,
    sanguo: 1,
    chuhan: 1,
    junhun: 1,
    role: 1,
    shenming: 1
  });

  function normalizeBondLevels(raw) {
    const src = (raw && typeof raw === 'object') ? raw : {};
    return {
      beast: Math.max(1, Math.round(Number(src.beast) || 1)),
      sanguo: Math.max(1, Math.round(Number(src.sanguo) || 1)),
      chuhan: Math.max(1, Math.round(Number(src.chuhan) || 1)),
      junhun: Math.max(1, Math.round(Number(src.junhun) || 1)),
      role: Math.max(1, Math.round(Number(src.role) || 1)),
      shenming: Math.max(1, Math.round(Number(src.shenming) || 1))
    };
  }

  /* ==================== 3. 3种物理卡质 & 4大流派 ==================== */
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

  const SYNERGIES = [
    {
      id: 'gap_cup',
      school: 'wind',
      name: '风吹翘边',
      pair: '风 / 拍风 + 翘边',
      addMult: 1.5,
      mult: 2.5,
      color: '#3CE8D5',
      desc: '瞄准翘边拍掌风，倍数 +1.5 并吹动邻卡'
    },
    {
      id: 'oil_fire',
      school: 'fire',
      name: '火炸油膜',
      pair: '火卡 / 刷煤油 + 油斑',
      addMult: 1.8,
      mult: 2.8,
      color: '#FF5533',
      desc: '火卡擦过油斑炸开，倍数 +1.8 掀翻邻卡'
    },
    {
      id: 'water_volt',
      school: 'volt',
      name: '雷导水洼',
      pair: '雷卡 / 绕铜丝 + 水洼',
      addMult: 1.5,
      mult: 2.5,
      color: '#B87CFF',
      desc: '雷卡碰水洼导电破膜，倍数 +1.5'
    },
    {
      id: 'iron_impact',
      school: 'iron',
      name: '铁撞连弹',
      pair: '铁卡 / 贴铁片 + 猛撞',
      addMult: 1.5,
      mult: 2.5,
      color: '#FFB830',
      desc: '重卡猛撞或撞井边反弹，倍数 +1.5'
    }
  ];
  const SYNERGY_MAP = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));
  Object.defineProperties(SYNERGY_MAP, {
    relay_sweep: { value: SYNERGY_MAP.iron_impact, enumerable: false, configurable: true },
    water_slice: { value: SYNERGY_MAP.water_volt, enumerable: false, configurable: true }
  });

  /* ==================== 4. 6种手工改卡贴纸 ==================== */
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
      desc: '风拍倍数 +1，战力 +12'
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
      desc: '炸火倍数 +1，战力 +12'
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
      desc: '碰水导电破膜，战力 +15'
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
      desc: '战力 +15，倍数 +1.0'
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
      desc: '滑行加速，撞边战力 +25'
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
      desc: '完美一拍，总伤害 ×1.3'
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

  /* ==================== 5. 6本「兵书」SCROLLS（买下当场永久升级阵营等级，不占宝物位！） ==================== */
  const SCROLLS = [
    {
      id: 'sc_beast',
      name: '《猛兽兵书》',
      short: '猛兽兵书',
      rarity: '普通',
      price: 6,
      priceText: '6毛',
      unlockAct: 1,
      targetFaction: 'beast',
      targetBonds: ['beast'],
      levelDelta: 1,
      addChipsPerLv: 35,
      addMultPerLv: 1.5,
      color: '#7EEADA',
      artSrc: 'assets/scroll-war.webp',
      desc: '猛兽阵营升1级，战力倍数永久增加'
    },
    {
      id: 'sc_sanguo',
      name: '《三国兵书》',
      short: '三国兵书',
      rarity: '精良',
      price: 12,
      priceText: '1元2毛',
      unlockAct: 1,
      targetFaction: 'sanguo',
      targetBonds: ['sanguo'],
      levelDelta: 1,
      addChipsPerLv: 65,
      addMultPerLv: 2.8,
      color: '#FF4D3A',
      artSrc: 'assets/scroll-war.webp',
      desc: '三国阵营升1级，战力倍数永久大增'
    },
    {
      id: 'sc_chuhan',
      name: '《楚汉兵书》',
      short: '楚汉兵书',
      rarity: '精良',
      price: 12,
      priceText: '1元2毛',
      unlockAct: 1,
      targetFaction: 'chuhan',
      targetBonds: ['chuhan'],
      levelDelta: 1,
      addChipsPerLv: 65,
      addMultPerLv: 2.8,
      color: '#B87CFF',
      artSrc: 'assets/scroll-war.webp',
      desc: '楚汉阵营升1级，战力倍数永久大增'
    },
    {
      id: 'sc_junhun',
      name: '《名将兵书》',
      short: '名将兵书',
      rarity: '精良',
      price: 12,
      priceText: '1元2毛',
      unlockAct: 1,
      targetFaction: 'junhun',
      targetBonds: ['junhun'],
      levelDelta: 1,
      addChipsPerLv: 65,
      addMultPerLv: 2.8,
      color: '#FFB830',
      artSrc: 'assets/scroll-war.webp',
      desc: '名将阵营升1级，战力倍数永久大增'
    },
    {
      id: 'sc_role',
      name: '《百战兵书》',
      short: '百战兵书',
      rarity: '稀有',
      price: 15,
      priceText: '1元5毛',
      unlockAct: 1,
      targetFaction: 'role',
      targetBonds: ['role'],
      levelDelta: 1,
      addChipsPerLv: 50,
      addMultPerLv: 2.2,
      color: '#3CE8D5',
      artSrc: 'assets/scroll-war.webp',
      desc: '全部武将职业升1级，伤害永久增加'
    },
    {
      id: 'sc_destiny',
      name: '《封神天书》',
      short: '封神天书',
      rarity: '传世',
      price: 30,
      priceText: '3元',
      unlockAct: 3,
      targetFaction: 'all_huaxia',
      targetBonds: ['sanguo', 'chuhan', 'junhun', 'shenming'],
      levelDelta: 1,
      addChipsPerLv: 100,
      addMultPerLv: 4.0,
      color: '#FFD43B',
      artSrc: 'assets/scroll-war.webp',
      desc: '全部华夏阵营与神明升1级！'
    }
  ];

  const SCROLL_MAP = Object.fromEntries(SCROLLS.map((s) => [s.id, s]));

  function resolveScroll(scrollOrId) {
    if (!scrollOrId) return null;
    if (typeof scrollOrId === 'string') return SCROLL_MAP[scrollOrId] || null;
    if (scrollOrId.id && SCROLL_MAP[scrollOrId.id]) return SCROLL_MAP[scrollOrId.id];
    return scrollOrId;
  }

  function applyScrollToBondLevels(bondLevels, scrollOrId) {
    const sc = resolveScroll(scrollOrId);
    const next = normalizeBondLevels(bondLevels);
    if (!sc) return { bondLevels: next, upgraded: [], scroll: null };
    const delta = Math.max(1, Number(sc.levelDelta) || 1);
    const upgraded = [];
    for (const key of sc.targetBonds || []) {
      if (Object.prototype.hasOwnProperty.call(next, key)) {
        const fromLv = next[key];
        next[key] = fromLv + delta;
        upgraded.push({ key, fromLv, toLv: next[key] });
      }
    }
    return {
      bondLevels: next,
      upgraded,
      scroll: sc
    };
  }

  /* ==================== 6. 12件随身宝物 RELICS（最多带5件 · 左边加倍数 · 右边总伤翻倍） ==================== */
  const RELICS = [
    {
      id: 'j01_taoyuan',
      name: '桃园结义盏',
      short: '桃园盏',
      tag: '三国加倍',
      rarity: '普通',
      price: 8,
      priceText: '8毛',
      unlockAct: 1,
      kind: 'add',
      faction: 'sanguo',
      iconIdx: 2,
      color: '#FF4D3A',
      artSrc: 'assets/relic-yuxi.webp',
      effect: { targetFaction: 'sanguo', addMultPerMember: 3.5, fullThreshold: 3, bonusChipsAtThreshold: 70 },
      desc: '每张三国卡，倍数 +3.5'
    },
    {
      id: 'j02_pojun',
      name: '破釜沉舟鼎',
      short: '破釜鼎',
      tag: '楚汉加倍',
      rarity: '普通',
      price: 8,
      priceText: '8毛',
      unlockAct: 1,
      kind: 'add',
      faction: 'chuhan',
      iconIdx: 1,
      color: '#B87CFF',
      artSrc: 'assets/relic-yuxi.webp',
      effect: { targetFaction: 'chuhan', addMultPerMember: 3.5, addMultPerShotUsed: 2.0 },
      desc: '每张楚汉卡，倍数 +3.5'
    },
    {
      id: 'j03_hubao',
      name: '猛将虎符',
      short: '猛将符',
      tag: '名将加倍',
      rarity: '普通',
      price: 10,
      priceText: '1元',
      unlockAct: 1,
      kind: 'add',
      faction: 'junhun',
      role: 'vanguard',
      iconIdx: 4,
      color: '#FFB830',
      artSrc: 'assets/relic-yuxi.webp',
      effect: { targetFaction: 'junhun', targetRole: 'vanguard', addChipsPerMatch: 35, addMultPerMatch: 2.5 },
      desc: '每张名将猛将，倍数 +2.5'
    },
    {
      id: 'j04_jinnang',
      name: '卧龙锦囊',
      short: '卧龙囊',
      tag: '军师加倍',
      rarity: '普通',
      price: 10,
      priceText: '1元',
      unlockAct: 1,
      kind: 'add',
      role: 'strategist',
      iconIdx: 4,
      color: '#3CE8D5',
      artSrc: 'assets/relic-yuxi.webp',
      effect: { targetRole: 'strategist', sweetWindowExpandPerMember: 0.25, sweetWindowExpand: 0.25, wideSweet: true, addMultPerRole: 4.5 },
      desc: '每张军师卡，倍数 +4.5'
    },
    {
      id: 'j05_langqi',
      name: '冠军狼头旗',
      short: '狼头旗',
      tag: '奇袭加倍',
      rarity: '精良',
      price: 15,
      priceText: '1元5毛',
      unlockAct: 1,
      kind: 'add',
      role: 'raider',
      iconIdx: 3,
      color: '#5CE6D6',
      artSrc: 'assets/relic-yuxi.webp',
      effect: { targetRole: 'raider', qiOnFlipPerRole: 0.3, addMultPerRole: 4.0 },
      desc: '每张奇袭卡，倍数 +4.0'
    },
    {
      id: 'j06_abacus',
      name: '沈婆婆算盘',
      short: '老算盘',
      tag: '奖金化倍',
      rarity: '精良',
      price: 18,
      priceText: '1元8毛',
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFC857',
      effect: { potMaoStep: 5, addMultPerStep: 2.5, maxAddMult: 65.0 },
      desc: '奖金池每5毛，倍数 +2.5'
    },
    {
      id: 'j07_beads',
      name: '鲁班铁算珠',
      short: '铁算珠',
      tag: '战力化倍',
      rarity: '稀有',
      price: 22,
      priceText: '2元2毛',
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFB830',
      effect: { chipsPerChunk: 120, addMultPerChunk: 3.0 },
      desc: '每120战力，倍数 +3.0'
    },
    {
      id: 'j08_dongfeng',
      name: '赤壁东风令',
      short: '东风令',
      tag: '三国翻倍',
      rarity: '稀有',
      price: 24,
      priceText: '2元4毛',
      unlockAct: 2,
      kind: 'xmult',
      faction: 'sanguo',
      iconIdx: 4,
      color: '#FF4D3A',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 1.95,
      effect: { targetFaction: 'sanguo', minCount: 2, baseXMult: 1.95, highCount: 3, curlFlipXMult: 2.65 },
      desc: '凑2张三国，总伤害 ×1.95'
    },
    {
      id: 'j09_beishui',
      name: '兵仙背水印',
      short: '背水印',
      tag: '楚汉翻倍',
      rarity: '稀有',
      price: 24,
      priceText: '2元4毛',
      unlockAct: 2,
      kind: 'xmult',
      faction: 'chuhan',
      iconIdx: 1,
      color: '#B87CFF',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 1.95,
      effect: { targetFaction: 'chuhan', minCount: 2, baseXMult: 1.95, lowShotsMax: 2, desperateOrRiskyXMult: 2.75 },
      desc: '凑2张楚汉，总伤害 ×1.95'
    },
    {
      id: 'j10_jingu',
      name: '武穆破阵鼓',
      short: '破阵鼓',
      tag: '名将翻倍',
      rarity: '稀有',
      price: 24,
      priceText: '2元4毛',
      unlockAct: 2,
      kind: 'xmult',
      faction: 'junhun',
      role: 'vanguard',
      iconIdx: 1,
      color: '#FFB830',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 2.25,
      effect: { targetFaction: 'junhun', minFactionCount: 2, targetRole: 'vanguard', minRoleCount: 3, activeXMult: 2.25 },
      desc: '凑2张名将，总伤害 ×2.25'
    },
    {
      id: 'j11_yuxi',
      name: '传国玉玺角',
      short: '传国玺',
      tag: '等级翻倍',
      rarity: '秘藏',
      price: 35,
      priceText: '3元5毛',
      unlockAct: 3,
      kind: 'xmult',
      iconIdx: 5,
      color: '#FFD24C',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 1.60,
      effect: { baseXMult: 1.25, perBondLevelXMult: 0.35 },
      desc: '按阵营等级，总伤害 ×1.6+'
    },
    {
      id: 'j12_jiuzhou',
      name: '镇国九州鼎',
      short: '九州鼎',
      tag: '换牌翻倍',
      rarity: '传世',
      price: 40,
      priceText: '4元',
      unlockAct: 3,
      kind: 'xmult',
      iconIdx: 5,
      color: '#FFE680',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 2.50,
      effect: { extraDiscards: 1, bonusDiscards: 1, hunterDurationSec: 12.0, dualBondXMult: 2.50, activeBondXMult: 2.50 },
      desc: '多1次换牌，总伤害 ×2.5'
    }
  ];

  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
  // 完整保留旧宝物 ID 非枚举兼容映射（防旧存档/测试脚本 undefined，且保持 Object.keys(RELIC_MAP).length === 12）
  const RELIC_ALIASES = {
    j01_marble: 'j01_taoyuan',
    j02_fan: 'j04_jinnang',
    j03_flint: 'j02_pojun',
    j04_kettle: 'j03_hubao',
    j05_windmill: 'j05_langqi',
    j08_chalk: 'j08_dongfeng',
    j09_magnet: 'j09_beishui',
    j10_cracker: 'j10_jingu',
    j11_bracer: 'j11_yuxi',
    j12_stopwatch: 'j12_jiuzhou',
    old_magnet: 'j09_beishui',
    marble_jar: 'j01_taoyuan',
    jade_gourd: 'j05_langqi',
    iron_beads: 'j07_beads',
    folding_fan: 'j04_jinnang',
    chalk_dust: 'j08_dongfeng'
  };
  for (const [alias, target] of Object.entries(RELIC_ALIASES)) {
    if (!Object.prototype.hasOwnProperty.call(RELIC_MAP, alias) && RELIC_MAP[target]) {
      Object.defineProperty(RELIC_MAP, alias, {
        value: RELIC_MAP[target],
        enumerable: false,
        configurable: true
      });
    }
  }

  function resolveRelic(relicOrId) {
    if (!relicOrId) return null;
    if (typeof relicOrId === 'string') return RELIC_MAP[relicOrId] || null;
    if (relicOrId.id && RELIC_MAP[relicOrId.id]) return RELIC_MAP[relicOrId.id];
    return relicOrId;
  }

  /* ==================== 7. 4组名将宝物 / 神话配合共鸣 ==================== */
  const MYTH_RESONANCES = [
    {
      id: 'res_chitu',
      name: '赤兔配猛将',
      label: '【赤兔配猛将】',
      treasureId: 'h19_chitu',
      partnerIds: ['h14_guanyu', 'h18_lvbu', 'h27_zhaoyun'],
      pairs: [['h19_chitu', 'h14_guanyu'], ['h19_chitu', 'h18_lvbu'], ['h19_chitu', 'h27_zhaoyun']],
      xMult: 2.20,
      color: '#FF5533',
      desc: '赤兔马配关羽/赵云/吕布，总伤害 ×2.2'
    },
    {
      id: 'res_bajiao',
      name: '芭蕉扇借风',
      label: '【芭蕉扇借风】',
      treasureId: 'h20_bajiao',
      partnerIds: ['h13_zhuge', 'h23_wukong'],
      pairs: [['h20_bajiao', 'h13_zhuge'], ['h20_bajiao', 'h23_wukong']],
      xMult: 2.20,
      color: '#3CE8D5',
      desc: '芭蕉扇配诸葛亮/孙悟空，总伤害 ×2.2'
    },
    {
      id: 'res_fenghuo',
      name: '哪吒踏风火',
      label: '【哪吒踏风火】',
      treasureId: 'h21_fenghuo',
      partnerIds: ['h24_nezha'],
      pairs: [['h21_fenghuo', 'h24_nezha']],
      xMult: 2.40,
      color: '#FF7733',
      desc: '风火轮配哪吒，总伤害 ×2.4'
    },
    {
      id: 'res_bagua',
      name: '大圣闹丹炉',
      label: '【大圣闹丹炉】',
      treasureId: 'h22_bagua',
      partnerIds: ['h23_wukong'],
      pairs: [['h22_bagua', 'h23_wukong']],
      xMult: 2.50,
      color: '#FFB830',
      desc: '八卦炉配孙悟空，总伤害 ×2.5'
    }
  ];
  const MYTH_RESONANCE_MAP = Object.fromEntries(MYTH_RESONANCES.map((r) => [r.id, r]));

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

  /* ==================== 8. 30张拍卡卡池（10张猛兽 + 12张历史名将 + 4张传世宝物 + 4张华夏神明） ==================== */
  function makeDisguisedCard(cfg) {
    const trueGradeObj = GRADE_MAP[cfg.grade] || GRADE_MAP.HR;
    const fakeGradeObj = GRADE_MAP[cfg.fakeGrade] || GRADE_MAP.N;
    const benchAssist = cfg.benchAssist || { addChips: 0, addMult: 0, xMult: 1.0, desc: '' };
    const assistDesc = cfg.assistDesc || (benchAssist.desc ? `上场加成：${benchAssist.desc}` : '');
    const stages = [
      {
        stage: 0,
        grade: cfg.fakeGrade,
        title: cfg.fakeName,
        artSrc: cfg.artSrc,
        tag: '废卡',
        unlockAct: 1,
        unlockLabel: '别人当废卡',
        locked: false,
        desc: cfg.fakeHint
      },
      {
        stage: 1,
        grade: cfg.grade,
        title: cfg.trueTitle || cfg.name,
        artSrc: cfg.artSrc,
        tag: `${trueGradeObj.label} ${trueGradeObj.title}`,
        unlockAct: cfg.grade === 'SSR' ? 4 : 1,
        unlockLabel: '认出真名',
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
      fakeTag: '废卡',
      fakeHint: cfg.fakeHint,
      name: cfg.name,
      trueTitle: cfg.trueTitle || cfg.name,
      epithet: cfg.epithet || '',
      grade: cfg.grade,
      chips: cfg.chips,
      power: cfg.chips,
      realBasePower: cfg.chips,
      truePower: cfg.chips,
      faction: cfg.faction || 'none',
      role: cfg.role || 'vanguard',
      isWildFaction: Boolean(cfg.isWildFaction),
      isRelicWild: Boolean(cfg.isRelicWild),
      benchAssist,
      assistDesc,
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
    // -------------------- A. 第一层：猛兽阵营卡（10张 · b01~b09, b12） --------------------
    {
      id: 'b01_sparrow',
      isDisguisedCard: false,
      isFake: false,
      name: '疾风野雀',
      grade: 'N',
      chips: 20,
      power: 20,
      faction: 'beast',
      role: 'strategist',
      isWildFaction: false,
      isRelicWild: false,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w00.webp',
      flavor: '最常见的轻薄风雀卡，对准翘边一拍就进风。',
      perk: '掌风变宽20%，吹翻翘边卡战力 +12',
      assistDesc: '战力 +4',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '战力 +4' },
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
      faction: 'beast',
      role: 'vanguard',
      isWildFaction: false,
      isRelicWild: false,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f08.webp',
      flavor: '壳硬结实的入门乌龟卡，专门撬开厚卡缝隙。',
      perk: '撬厚卡时多翘起 6°',
      assistDesc: '战力 +4',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '战力 +4' },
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
      faction: 'beast',
      role: 'raider',
      isWildFaction: false,
      isRelicWild: false,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w08.webp',
      flavor: '亮面覆膜电蛙卡，滑进积水洼反而窜得更快。',
      perk: '滑进水洼提速25%，导电破膜卡',
      assistDesc: '战力 +4',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '战力 +4' },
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
      faction: 'beast',
      role: 'vanguard',
      isWildFaction: false,
      isRelicWild: false,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f09.webp',
      flavor: '阿满最得意的青铜主力卡，砸在井盖上哐哐响。',
      perk: '撞翻敌卡时顺带震翘周围卡 +10°',
      assistDesc: '战力 +6',
      benchAssist: { addChips: 6, addMult: 0, xMult: 1.0, desc: '战力 +6' },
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
      faction: 'beast',
      role: 'raider',
      isWildFaction: false,
      isRelicWild: false,
      school: 'fire',
      tags: ['fire'],
      mat: 'thin',
      artSrc: 'assets/cards/f00.webp',
      flavor: '尾巴冒火星的火狐卡，擦过油斑立刻炸开火圈。',
      perk: '擦过油斑炸火圈，战力 +15',
      assistDesc: '战力 +10，倍数 +0.8',
      benchAssist: { addChips: 10, addMult: 0.8, xMult: 1.0, desc: '战力 +10，倍数 +0.8' },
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
      faction: 'beast',
      role: 'raider',
      isWildFaction: false,
      isRelicWild: false,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w10.webp',
      flavor: '翅膀带电的角鹰卡，落进水洼劈啪放电。',
      perk: '落水放电，水里敌卡翘起 +12°',
      assistDesc: '战力 +10，倍数 +0.8',
      benchAssist: { addChips: 10, addMult: 0.8, xMult: 1.0, desc: '战力 +10，倍数 +0.8' },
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
      faction: 'beast',
      role: 'strategist',
      isWildFaction: false,
      isRelicWild: false,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w03.webp',
      flavor: '老街热门的白银风狼卡，旋风能连带吹松整排卡。',
      perk: '每掀翻1张翘边卡，倍数 +1.5',
      assistDesc: '战力 +18，倍数 +1.5',
      benchAssist: { addChips: 18, addMult: 1.5, xMult: 1.0, desc: '战力 +18，倍数 +1.5' },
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
      faction: 'beast',
      role: 'raider',
      isWildFaction: false,
      isRelicWild: false,
      school: 'fire',
      tags: ['fire'],
      mat: 'thick',
      artSrc: 'assets/cards/f03.webp',
      flavor: '满身火纹的白银重猿卡，留在场上就像一颗火雷。',
      perk: '留场燃火圈，下拍扫过倍数 +2.0',
      assistDesc: '战力 +20，倍数 +1.5',
      benchAssist: { addChips: 20, addMult: 1.5, xMult: 1.0, desc: '战力 +20，倍数 +1.5' },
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
      faction: 'beast',
      role: 'raider',
      isWildFaction: false,
      isRelicWild: false,
      school: 'volt',
      tags: ['volt'],
      mat: 'film',
      artSrc: 'assets/cards/w12.webp',
      flavor: '缠着紫电的白银飞龙卡，专克死死吸地的覆膜卡。',
      perk: '打膜卡总伤害 ×1.35，电湿卡战力 +20',
      assistDesc: '战力 +18，倍数 +1.6',
      benchAssist: { addChips: 18, addMult: 1.6, xMult: 1.0, desc: '战力 +18，倍数 +1.6' },
      physSpec: { filmBreakMult: 1.35, wetShockChips: 20 }
    },
    {
      id: 'b12_goldlion',
      isDisguisedCard: false,
      isFake: false,
      name: '黄金战狮',
      grade: 'PR',
      chips: 85,
      power: 85,
      faction: 'beast',
      role: 'vanguard',
      isWildFaction: false,
      isRelicWild: false,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/f14.webp',
      flavor: '省城富少最爱炫耀的黄金猛兽卡，正面硬砸力气惊人。',
      perk: '正面重撞时战力 +50',
      assistDesc: '战力 +35，总伤害 ×1.15',
      benchAssist: { addChips: 35, addMult: 2.0, xMult: 1.15, desc: '战力 +35，倍数 +2.0，总伤害 ×1.15' },
      physSpec: { heavyHitChips: 50 }
    },

    // -------------------- B1. 三国阵营（4张 · HR=135 / UR=220） --------------------
    makeDisguisedCard({
      id: 'h13_zhuge',
      fakeName: '坐木车的村夫',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着坐木轮车、摇白羽扇的村夫，连把武器都没有，别人全当成废卡。',
      name: '诸葛亮',
      trueTitle: '诸葛亮',
      epithet: '三国军师',
      grade: 'HR',
      chips: 135,
      faction: 'sanguo',
      role: 'strategist',
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h13.webp',
      motif: 'zhuge',
      trueCallQuote: '「什么坐木车的村夫——这是三国诸葛亮，借东风！」',
      perk: '掌风范围+40%，每掀翻1张翘边卡倍数 +2.0',
      assistDesc: '倍数 +4.0（掀翘边再 +2.0）',
      benchAssist: {
        addChips: 0,
        addMult: 4.0,
        xMult: 1.0,
        perCurlFlipAddMult: 2.0,
        desc: '倍数 +4.0（掀翘边再 +2.0）'
      },
      physSpec: { skillId: 'east_wind', cupArcBonus: 0.40, addMultPerCurlFlip: 2.0 }
    }),
    makeDisguisedCard({
      id: 'h14_guanyu',
      fakeName: '绿衣服小兵',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着穿绿袍、留长胡子提大刀的小兵，别人嫌没怪兽特效当废卡扔。',
      name: '关羽',
      trueTitle: '关羽',
      epithet: '三国猛将',
      grade: 'HR',
      chips: 135,
      faction: 'sanguo',
      role: 'vanguard',
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h14.webp',
      motif: 'guanyu',
      trueCallQuote: '「谁说他是绿衣服小兵——武圣关羽，青龙偃月刀！」',
      perk: '完美切卡破防 ×1.6，秒掀第一张翘边卡',
      assistDesc: '战力 +35，掀卡总伤害 ×1.3',
      benchAssist: {
        addChips: 35,
        addMult: 0,
        xMult: 1.0,
        onFlipXMult: 1.30,
        desc: '战力 +35，掀翻敌卡总伤害 ×1.3'
      },
      physSpec: { skillId: 'drag_blade', perfectSliceBreakMult: 1.60, instantFlipFirstCurl: true, addMultOnFirstFlip: 2.0 }
    }),
    makeDisguisedCard({
      id: 'h27_zhaoyun',
      fakeName: '骑白马的小兵',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着骑白马、怀里揣着小孩突围的年轻小兵，别人当成逃兵废卡。',
      name: '赵云',
      trueTitle: '赵云',
      epithet: '三国奇袭',
      grade: 'HR',
      chips: 135,
      faction: 'sanguo',
      role: 'raider',
      school: 'wind',
      secondarySchool: 'iron',
      tags: ['wind', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h27.webp',
      motif: 'zhaoyun',
      trueCallQuote: '「七进七出谁能挡——常山赵云在此！」',
      perk: '高速冲撞敌卡不减速，轻松连穿整排',
      assistDesc: '战力 +30，倍数 +3.0',
      benchAssist: {
        addChips: 30,
        addMult: 3.0,
        xMult: 1.0,
        qiOnHit: 0.4,
        minHitsForQi: 1,
        desc: '战力 +30，倍数 +3.0'
      },
      physSpec: { skillId: 'seven_in_out', noCollisionSlow: true, sliceSpeedBonus: 0.25, cupArcBonus: 0.20, qiOnHit: 0.4 }
    }),
    makeDisguisedCard({
      id: 'h18_lvbu',
      fakeName: '拿铁戟的大汉',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着双手握月牙铁戟的高大武将，因为没画猛兽坐骑被标成低档卡。',
      name: '吕布',
      trueTitle: '吕布',
      epithet: '三国无双',
      grade: 'UR',
      chips: 220,
      faction: 'sanguo',
      role: 'vanguard',
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h18.webp',
      motif: 'lvbu',
      trueCallQuote: '「人中吕布，方天画戟——无双吕布，横扫全场！」',
      perk: '横扫范围+35%，连撞2张卡总伤害 ×1.6',
      assistDesc: '总伤害 ×1.5（配三国/猛将 ×1.68）',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.50,
        matchStrikerFactions: ['sanguo'],
        matchStrikerRoles: ['vanguard'],
        matchedXMult: 1.68,
        desc: '总伤害 ×1.5（主拍三国/猛将 ×1.68）'
      },
      physSpec: { skillId: 'halberd_sweep', sweepRadiusBonus: 0.35, minCollisionsForXMult: 2, xMultOnCollisions: 1.60 }
    }),

    // -------------------- B2. 楚汉阵营（4张 · HR=135 / UR=220） --------------------
    makeDisguisedCard({
      id: 'h28_zhangliang',
      fakeName: '捡鞋的书生',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着桥底下弯腰帮老头捡鞋的书生，别人笑他是没用的跟班废卡。',
      name: '张良',
      trueTitle: '张良',
      epithet: '楚汉军师',
      grade: 'HR',
      chips: 135,
      faction: 'chuhan',
      role: 'strategist',
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h28.webp',
      motif: 'zhangliang',
      trueCallQuote: '「桥下拾履得天书——千古军师张良！」',
      perk: '完美力度条变宽30%，完美一拍倍数 +3.5',
      assistDesc: '倍数 +4.5（完美一拍再 +3.5）',
      benchAssist: {
        addChips: 0,
        addMult: 4.5,
        xMult: 1.0,
        perfectTimingAddMult: 3.5,
        sweetWindowExpand: 0.15,
        desc: '倍数 +4.5（完美一拍再 +3.5）'
      },
      physSpec: { skillId: 'strategem_master', sweetWindowExpand: 0.30, perfectTimingAddMult: 3.5 }
    }),
    makeDisguisedCard({
      id: 'h15_huo',
      fakeName: '骑马少年',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着提长枪骑马冲锋的年轻少年，别人嫌他太年轻当成普通低级卡。',
      name: '霍去病',
      trueTitle: '霍去病',
      epithet: '大汉奇袭',
      grade: 'HR',
      chips: 135,
      faction: 'chuhan',
      role: 'raider',
      school: 'volt',
      secondarySchool: 'wind',
      tags: ['volt', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h15.webp',
      motif: 'huo',
      trueCallQuote: '「封狼居胥千里奔袭——少年将军霍去病！」',
      perk: '奇袭冲锋连撞不减速，专破覆膜滑卡',
      assistDesc: '战力 +35，倍数 +3.0',
      benchAssist: {
        addChips: 35,
        addMult: 3.0,
        xMult: 1.0,
        qiPerFlip: 0.3,
        desc: '战力 +35，倍数 +3.0'
      },
      physSpec: { skillId: 'wolf_raid', noCollisionSlow: true, qiPerFlip: 0.5 }
    }),
    makeDisguisedCard({
      id: 'h16_hanxin',
      fakeName: '钻裤裆的穷汉',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着泥地里低头钻别人裤裆的穷青年，被整条街当成最窝囊的笑话废卡。',
      name: '韩信',
      trueTitle: '韩信',
      epithet: '楚汉兵仙',
      grade: 'UR',
      chips: 220,
      faction: 'chuhan',
      role: 'strategist',
      school: 'wind',
      secondarySchool: 'iron',
      tags: ['wind', 'iron'],
      mat: 'thin',
      artSrc: 'assets/cards/h16.webp',
      motif: 'hanxin',
      trueCallQuote: '「忍一时胯下辱，统百万雄兵——兵仙韩信，背水一战！」',
      perk: '每拍过1次倍数 +2.5，剩2拍内总伤害 ×1.5',
      assistDesc: '每拍倍数 +3.0，总伤害 ×1.48',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.48,
        perShotUsedAddMult: 3.0,
        desc: '每拍过1次倍数 +3.0，总伤害 ×1.48'
      },
      physSpec: { skillId: 'last_stand', addMultPerShotUsed: 2.5, lowShotsThreshold: 2, xMultOnLowShots: 1.50 }
    }),
    makeDisguisedCard({
      id: 'h17_xiangyu',
      fakeName: '重瞳大汉',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着江边披发握戟的魁梧大汉，眼睛里两个瞳孔被当成印刷重影残次品。',
      name: '项羽',
      trueTitle: '项羽',
      epithet: '西楚霸王',
      grade: 'UR',
      chips: 220,
      faction: 'chuhan',
      role: 'vanguard',
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h17.webp',
      motif: 'xiangyu',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王项羽！」',
      perk: '无视厚卡重量直接砸翻，打王牌总伤害 ×1.65',
      assistDesc: '战力 +50，总伤害 ×1.55',
      benchAssist: {
        addChips: 50,
        addMult: 0,
        xMult: 1.55,
        onThickOrBossFlipXMult: 1.75,
        desc: '战力 +50，总伤害 ×1.55（掀厚卡 ×1.75）'
      },
      physSpec: { skillId: 'overlord_smash', ignoreThickStackResist: true, xMultOnBossCardFlip: 1.65 }
    }),

    // -------------------- B3. 名将阵营（4张 · HR=135 / UR=220） --------------------
    makeDisguisedCard({
      id: 'h29_mulan',
      fakeName: '织布姑娘',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着木窗前坐着织布的普通姑娘，看不见半点刀枪，被塞进废卡堆。',
      name: '花木兰',
      trueTitle: '花木兰',
      epithet: '巾帼名将',
      grade: 'HR',
      chips: 135,
      faction: 'junhun',
      role: 'raider',
      school: 'fire',
      secondarySchool: 'wind',
      tags: ['fire', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h29.webp',
      motif: 'mulan',
      trueCallQuote: '「替父从军万里奔袭——巾帼名将花木兰！」',
      perk: '奇袭破膜连击，触发奇袭时倍数 +4.5 且总伤害 ×1.28',
      assistDesc: '战力 +30，倍数 +4.0',
      benchAssist: {
        addChips: 30,
        addMult: 4.0,
        xMult: 1.0,
        desc: '战力 +30，倍数 +4.0'
      },
      physSpec: { skillId: 'mulan_shift', switchStyleAddMult: 4.5, switchStyleXMult: 1.28 }
    }),
    makeDisguisedCard({
      id: 'h30_qinqiong',
      fakeName: '卖马的病汉',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着客栈外牵着瘦马叹气的落魄病汉，腰间布包着两根铁锏没人认得。',
      name: '秦琼',
      trueTitle: '秦琼',
      epithet: '门神名将',
      grade: 'HR',
      chips: 135,
      faction: 'junhun',
      role: 'vanguard',
      school: 'volt',
      secondarySchool: 'iron',
      tags: ['volt', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h30.webp',
      motif: 'qinqiong',
      trueCallQuote: '「双锏镇邪雷霆破甲——门神大将秦琼！」',
      perk: '重砸带雷电震翘全场 +12°，直接破掉膜卡吸力',
      assistDesc: '战力 +45，倍数 +3.0',
      benchAssist: {
        addChips: 45,
        addMult: 3.0,
        xMult: 1.0,
        desc: '战力 +45，倍数 +3.0'
      },
      physSpec: { skillId: 'golden_mace', slamVoltShockDeg: 12, breakFilmOnSlam: true }
    }),
    makeDisguisedCard({
      id: 'h31_baiqi',
      fakeName: '瘦老兵',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着荒地断墙边抱剑枯坐的消瘦老兵，不发光不发亮，被当成普通旧卡。',
      name: '白起',
      trueTitle: '白起',
      epithet: '战国杀神',
      grade: 'UR',
      chips: 220,
      faction: 'junhun',
      role: 'vanguard',
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h31.webp',
      motif: 'baiqi',
      trueCallQuote: '「战国第一杀神——武安君白起！」',
      perk: '一拍掀翻越多伤害越翻倍，每张多 ×0.25',
      assistDesc: '每掀1张战力 +35，总伤害 ×1.55',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.55,
        perFlipAddChips: 35,
        desc: '每掀1张战力 +35，总伤害 ×1.55'
      },
      physSpec: { skillId: 'changping_slaughter', perFlipExtraXMult: 0.25, flipShockDeg: 12 }
    }),
    makeDisguisedCard({
      id: 'h32_yuefei',
      fakeName: '背上刺字的兵',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着油灯下光着脊背让母亲刺字的士兵，字迹模糊，没人知道他统领千军。',
      name: '岳飞',
      trueTitle: '岳飞',
      epithet: '精忠名将',
      grade: 'UR',
      chips: 220,
      faction: 'junhun',
      role: 'raider',
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h32.webp',
      motif: 'yuefei',
      trueCallQuote: '「精忠报国撼山河——岳家军主帅岳飞！」',
      perk: '无视一切叠压护卫直接掀翻，破防总伤害 ×1.55',
      assistDesc: '同阵营每张倍数 +3.0，总伤害 ×1.55',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.55,
        perPrimaryFactionMemberAddMult: 3.0,
        desc: '同阵营每张倍数 +3.0，总伤害 ×1.55'
      },
      physSpec: { skillId: 'reclaim_rivers', ignoreGuardStack: true, ignoreThickStackResist: true, xMultOnGuardBreak: 1.55 }
    }),

    // -------------------- C. 传世宝物卡（4张 · h19~h22 · MR=320） --------------------
    makeDisguisedCard({
      id: 'h19_chitu',
      fakeName: '瘦红马',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一匹没穿铁甲的红马，别人嫌它瘦弱不抗撞，随手标成废卡。',
      name: '赤兔马',
      trueTitle: '赤兔马',
      epithet: '三国神驹',
      grade: 'MR',
      chips: 320,
      faction: 'sanguo',
      role: 'treasure',
      isRelicWild: false,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h19.webp',
      motif: 'chitu',
      trueCallQuote: '「人中吕布，马中赤兔——日行千里赤兔马！」',
      perk: '高速冲刺留场接力，配关羽/赵云/吕布总伤害 ×2.2',
      assistDesc: '总伤害 ×1.7（配三国猛将 ×2.1）',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.70,
        matchStrikerFactionAndRole: { faction: 'sanguo', role: 'vanguard' },
        matchedXMult: 2.10,
        desc: '总伤害 ×1.7（主拍三国猛将 ×2.1）'
      },
      physSpec: { skillId: 'red_hare', dashRelayPad: true, resonanceId: 'res_chitu', resonanceXMult: 2.20 }
    }),
    makeDisguisedCard({
      id: 'h20_bajiao',
      fakeName: '破蒲扇',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一把边角卷起的旧绿叶扇子，被当成老太太乘凉的破蒲扇废卡。',
      name: '芭蕉扇',
      trueTitle: '芭蕉扇',
      epithet: '百搭宝物',
      grade: 'MR',
      chips: 320,
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h20.webp',
      motif: 'bajiao',
      trueCallQuote: '「一扇狂风卷万里——西游至宝芭蕉扇！」',
      perk: '百搭帮主阵营+1张，入场让全场敌卡翘边翻倍',
      assistDesc: '倍数 +6.0，总伤害 ×1.65',
      benchAssist: {
        addChips: 0,
        addMult: 6.0,
        xMult: 1.65,
        desc: '倍数 +6.0，总伤害 ×1.65'
      },
      physSpec: { skillId: 'plantain_gale', doubleAllCurlDeg: true, resonanceId: 'res_bajiao', resonanceXMult: 2.20 }
    }),
    makeDisguisedCard({
      id: 'h21_fenghuo',
      fakeName: '生锈铁圈',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着一对旧铁圈，别人以为是小孩滚铁环的破玩具，当成废卡。',
      name: '风火轮',
      trueTitle: '风火轮',
      epithet: '百搭宝物',
      grade: 'MR',
      chips: 320,
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'fire',
      tags: ['fire'],
      mat: 'film',
      artSrc: 'assets/cards/h21.webp',
      motif: 'fenghuo',
      trueCallQuote: '「踏风生火日行万里——哪吒神兵风火轮！」',
      perk: '百搭帮主阵营+1张，滑过之处铺满爆燃火路',
      assistDesc: '战力 +60，总伤害 ×1.7',
      benchAssist: {
        addChips: 60,
        addMult: 0,
        xMult: 1.70,
        desc: '战力 +60，总伤害 ×1.7'
      },
      physSpec: { skillId: 'wind_fire_wheels', trailFireOil: true, resonanceId: 'res_fenghuo', resonanceXMult: 2.40 }
    }),
    makeDisguisedCard({
      id: 'h22_bagua',
      fakeName: '破铜炉',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着一座冒烟的旧三脚铜炉，别人当成烧香的破铜炉压箱底。',
      name: '八卦炉',
      trueTitle: '八卦炉',
      epithet: '百搭宝物',
      grade: 'MR',
      chips: 320,
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h22.webp',
      motif: 'bagua',
      trueCallQuote: '「三昧真火炼金睛——太上老君八卦炉！」',
      perk: '百搭帮主阵营+1张，留场让炸火倍数翻倍',
      assistDesc: '火/铁倍数 +5.0，总伤害 ×1.75',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.75,
        onFireOrIronReactAddMult: 5.0,
        reactSchools: ['fire', 'iron'],
        reactAddMult: 5.0,
        desc: '火/铁倍数 +5.0，总伤害 ×1.75'
      },
      physSpec: { skillId: 'bagua_furnace', stayDoubleFireOilMult: true, resonanceId: 'res_bagua', resonanceXMult: 2.50 }
    }),

    // -------------------- D. 华夏神明卡（4张 · h23~h26 · SSR=650 · 自动百搭统领阵营） --------------------
    makeDisguisedCard({
      id: 'h23_wukong',
      fakeName: '石头缝瘦猴',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着石头缝里蹦出来的干瘦毛猴，外国牌手看了一眼哄堂大笑。',
      name: '孙悟空',
      trueTitle: '孙悟空',
      epithet: '齐天大圣',
      grade: 'SSR',
      chips: 650,
      faction: 'shenming',
      role: 'vanguard',
      isWildFaction: true,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h23.webp',
      motif: 'wukong',
      trueCallQuote: '「谁说华夏无神——齐天大圣孙悟空在此！」',
      perk: '百搭统领主阵营！分身追砸周围敌卡，总伤害 ×1.4',
      assistDesc: '战力 +120，总伤害 ×2.1',
      benchAssist: {
        addChips: 120,
        addMult: 0,
        xMult: 2.10,
        desc: '战力 +120，总伤害 ×2.1'
      },
      physSpec: { skillId: 'great_sage', ignoreDivineGravity: true, cloneChaseOnFlip: true, divineXMult: 1.40 }
    }),
    makeDisguisedCard({
      id: 'h24_nezha',
      fakeName: '红肚兜小孩',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着穿红肚兜、光脚踩荷叶的小孩，没人知道他能翻江倒海。',
      name: '哪吒',
      trueTitle: '哪吒',
      epithet: '莲花战神',
      grade: 'SSR',
      chips: 650,
      faction: 'shenming',
      role: 'raider',
      isWildFaction: true,
      school: 'fire',
      secondarySchool: 'wind',
      tags: ['fire', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h24.webp',
      motif: 'nezha',
      trueCallQuote: '「三头六臂翻江倒海——哪吒在此！」',
      perk: '百搭统领主阵营！红莲二段连炸，总伤害 ×1.45',
      assistDesc: '倍数 +8.0，总伤害 ×2.1',
      benchAssist: {
        addChips: 0,
        addMult: 8.0,
        xMult: 2.10,
        desc: '倍数 +8.0，总伤害 ×2.1'
      },
      physSpec: { skillId: 'lotus_deity', lotusChainBlast: true, extraLosslessBounces: 3, divineXMult: 1.45 }
    }),
    makeDisguisedCard({
      id: 'h25_yangjian',
      fakeName: '三只眼猎户',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着牵猎犬拿三尖刀的年轻猎户，脑门上的竖眼被当成刀疤。',
      name: '杨戬',
      trueTitle: '杨戬',
      epithet: '二郎神',
      grade: 'SSR',
      chips: 650,
      faction: 'shenming',
      role: 'raider',
      isWildFaction: true,
      school: 'volt',
      secondarySchool: 'iron',
      tags: ['volt', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h25.webp',
      motif: 'yangjian',
      trueCallQuote: '「天眼开，神雷落——二郎显圣真君杨戬！」',
      perk: '百搭统领主阵营！全桌神雷破掉吸力，总伤害 ×1.4',
      assistDesc: '全桌破膜，总伤害 ×2.05',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 2.05,
        qiBonus: 0.8,
        desc: '破掉膜卡吸力，总伤害 ×2.05'
      },
      physSpec: { skillId: 'third_eye', globalLightningClearSuction: true, stealQiPerShock: 1.0, houndChaseResidual: true, divineXMult: 1.40 }
    }),
    makeDisguisedCard({
      id: 'h26_xingtian',
      fakeName: '没头的大汉',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着没了脑袋还举着巨斧和盾牌的大汉，被当成画坏了的怪卡。',
      name: '刑天',
      trueTitle: '刑天',
      epithet: '上古战神',
      grade: 'SSR',
      chips: 650,
      faction: 'shenming',
      role: 'vanguard',
      isWildFaction: true,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h26.webp',
      motif: 'xingtian',
      trueCallQuote: '「刑天舞干戚，战意永不灭——上古战神刑天！」',
      perk: '百搭统领主阵营！越打越猛，总伤害 ×1.85',
      assistDesc: '战力 +150，总伤害 ×2.15',
      benchAssist: {
        addChips: 150,
        addMult: 0,
        xMult: 2.15,
        desc: '战力 +150，总伤害 ×2.15'
      },
      physSpec: { skillId: 'war_god_axe', scaleWithEnemyMass: true, shotsUsedForDivineMult: 2, riskyTriggersDivineMult: true, divineXMult: 1.85 }
    })
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));

  // 非枚举保留 b10_rhino / b11_falcon 完整兽卡定义（防对手阵型缺卡报错，同时保证 CARDS.length === 30 & Object.keys(CARD_MAP).length === 30）
  const EXTRA_OPPONENT_BEASTS = {
    b10_rhino: {
      id: 'b10_rhino',
      isDisguisedCard: false,
      isFake: false,
      name: '玄铁巨犀',
      grade: 'PR',
      chips: 85,
      power: 85,
      faction: 'beast',
      role: 'vanguard',
      isWildFaction: false,
      isRelicWild: false,
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/f12.webp',
      flavor: '重甲攻城巨犀卡，撞上井盖边沿不减速还能反弹横冲。',
      perk: '撞井边反弹不减速，每次撞边战力 +35',
      assistDesc: '战力 +30，倍数 +1.8',
      benchAssist: { addChips: 30, addMult: 1.8, xMult: 1.10, desc: '战力 +30，倍数 +1.8，总伤害 ×1.1' },
      physSpec: { losslessRimBounce: true, rimBounceChips: 35 }
    },
    b11_falcon: {
      id: 'b11_falcon',
      isDisguisedCard: false,
      isFake: false,
      name: '裂空苍隼',
      grade: 'PR',
      chips: 85,
      power: 85,
      faction: 'beast',
      role: 'strategist',
      isWildFaction: false,
      isRelicWild: false,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/w06.webp',
      flavor: '赛场热门的黄金猛禽卡，翅膀狂风能一口气卷飞多张卡。',
      perk: '一拍掀翻2张以上翘边卡，倍数 +3.0',
      assistDesc: '战力 +25，倍数 +2.2',
      benchAssist: { addChips: 25, addMult: 2.2, xMult: 1.10, desc: '战力 +25，倍数 +2.2，总伤害 ×1.1' },
      physSpec: { multiCurlFlipMin: 2, multiCurlFlipAddMult: 3.0 }
    }
  };

  for (const [extraId, extraDef] of Object.entries(EXTRA_OPPONENT_BEASTS)) {
    Object.defineProperty(CARD_MAP, extraId, {
      value: extraDef,
      enumerable: false,
      configurable: true
    });
  }

  const LEGACY_CARD_ALIASES = {
    b10_rhino: 'b10_rhino',
    b11_falcon: 'b11_falcon',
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

  /* ==================== 9. 《小丑牌》式 5 卡羁绊牌型识别器 evaluateLineupBonds ==================== */
  const BOND_TIER_TABLE = {
    history: {
      tiers: {
        2: { chips: 45, mult: 2.0 },
        3: { chips: 95, mult: 4.5 },
        4: { chips: 165, mult: 8.0 },
        5: { chips: 260, mult: 13.0 }
      },
      perLevel: { chips: 65, mult: 2.8 }
    },
    beast: {
      tiers: {
        2: { chips: 6, mult: 0.3 },
        3: { chips: 12, mult: 0.6 },
        4: { chips: 18, mult: 0.9 },
        5: { chips: 28, mult: 1.4 }
      },
      perLevel: { chips: 35, mult: 1.5 }
    },
    role: {
      tiers: {
        2: { chips: 10, mult: 0.6 },
        3: { chips: 32, mult: 2.2 },
        4: { chips: 65, mult: 4.2 },
        5: { chips: 110, mult: 6.8 }
      },
      perLevel: { chips: 50, mult: 2.2 }
    },
    shenming: {
      tiers: {
        1: { chips: 80, mult: 3.5 },
        2: { chips: 180, mult: 8.0 },
        3: { chips: 320, mult: 15.0 },
        4: { chips: 520, mult: 25.0 },
        5: { chips: 650, mult: 32.0 }
      },
      perLevel: { chips: 100, mult: 4.0 }
    }
  };

  const FACTION_HAND_TITLES = {
    sanguo: {
      2: '三国阵营 · 2张同队',
      3: '三国阵营 · 3张同队',
      4: '三国阵营 · 4张同队',
      5: '三国阵营 · 5张同队'
    },
    chuhan: {
      2: '楚汉阵营 · 2张同队',
      3: '楚汉阵营 · 3张同队',
      4: '楚汉阵营 · 4张同队',
      5: '楚汉阵营 · 5张同队'
    },
    junhun: {
      2: '名将阵营 · 2张同队',
      3: '名将阵营 · 3张同队',
      4: '名将阵营 · 4张同队',
      5: '名将阵营 · 5张同队'
    },
    beast: {
      2: '猛兽阵营 · 2张同队',
      3: '猛兽阵营 · 3张同队',
      4: '猛兽阵营 · 4张同队',
      5: '猛兽阵营 · 5张同队'
    },
    shenming: {
      1: '华夏神明 · 1张坐镇',
      2: '华夏神明 · 2张同队',
      3: '华夏神明 · 3张同队',
      4: '华夏神明 · 4张同队',
      5: '华夏神明 · 5张同队'
    }
  };

  const ROLE_HAND_TITLES = {
    vanguard: {
      2: '猛将联手 · 2张',
      3: '猛将联手 · 3张',
      4: '猛将联手 · 4张',
      5: '猛将联手 · 5张'
    },
    strategist: {
      2: '军师联手 · 2张',
      3: '军师联手 · 3张',
      4: '军师联手 · 4张',
      5: '军师联手 · 5张'
    },
    raider: {
      2: '奇袭联手 · 2张',
      3: '奇袭联手 · 3张',
      4: '奇袭联手 · 4张',
      5: '奇袭联手 · 5张'
    },
    treasure: {
      2: '宝物联手 · 2张',
      3: '宝物联手 · 3张',
      4: '宝物联手 · 4张',
      5: '宝物联手 · 5张'
    }
  };

  function getCardBondTag(cardOrId, awakened = true) {
    const c = resolveCard(cardOrId);
    if (!c) return '';
    const isDis = Boolean((c.isDisguisedCard || c.isFake) && !awakened);
    if (isDis) return '废卡';
    if (c.isWildFaction || c.faction === 'shenming') return '神明·百搭';
    if (c.isRelicWild) return '宝物·百搭';
    const fac = FACTIONS[c.faction] || FACTIONS.beast;
    const rl = ROLES[c.role] || ROLES.vanguard;
    return `${fac.short}·${rl.short}`;
  }

  /**
   * 供 UI 弹窗透明展示全部阵营与职业在当前兵书等级下的起手战力/倍数一览表
   */
  function getBondTableSnapshot(bondLevels) {
    const lvs = normalizeBondLevels(bondLevels);
    const calcRow = (tableCfg, lv, counts) => {
      const extraLv = Math.max(0, lv - 1);
      return counts.map((cnt) => {
        const t = tableCfg.tiers[cnt] || { chips: 0, mult: 0 };
        return {
          count: cnt,
          chips: t.chips + extraLv * tableCfg.perLevel.chips,
          mult: Number((t.mult + extraLv * tableCfg.perLevel.mult).toFixed(1))
        };
      });
    };
    return [
      { id: 'sanguo', name: FACTIONS.sanguo.name, color: FACTIONS.sanguo.color, level: lvs.sanguo, physDesc: FACTIONS.sanguo.physDesc, tiers: calcRow(BOND_TIER_TABLE.history, lvs.sanguo, [2, 3, 4, 5]) },
      { id: 'chuhan', name: FACTIONS.chuhan.name, color: FACTIONS.chuhan.color, level: lvs.chuhan, physDesc: FACTIONS.chuhan.physDesc, tiers: calcRow(BOND_TIER_TABLE.history, lvs.chuhan, [2, 3, 4, 5]) },
      { id: 'junhun', name: FACTIONS.junhun.name, color: FACTIONS.junhun.color, level: lvs.junhun, physDesc: FACTIONS.junhun.physDesc, tiers: calcRow(BOND_TIER_TABLE.history, lvs.junhun, [2, 3, 4, 5]) },
      { id: 'shenming', name: FACTIONS.shenming.name, color: FACTIONS.shenming.color, level: lvs.shenming, physDesc: FACTIONS.shenming.physDesc, tiers: calcRow(BOND_TIER_TABLE.shenming, lvs.shenming, [1, 2, 3, 4]) },
      { id: 'role', name: '武将职业（猛将/军师/奇袭）', color: '#3CE8D5', level: lvs.role, physDesc: '同职业满2张额外加起手战力与倍数，和阵营同时生效更有加成', tiers: calcRow(BOND_TIER_TABLE.role, lvs.role, [2, 3, 4, 5]) },
      { id: 'beast', name: FACTIONS.beast.name, color: FACTIONS.beast.color, level: lvs.beast, physDesc: FACTIONS.beast.physDesc, tiers: calcRow(BOND_TIER_TABLE.beast, lvs.beast, [2, 3, 4, 5]) }
    ];
  }

  /**
   * 5 卡上场阵营与职业识别器
   * 注意：还没认出真名的废卡暂按 faction: 'none' 计，认出真名后立即激活阵营加成！
   */
  function evaluateLineupBonds(handEntries = [], bondLevels = {}) {
    const levels = normalizeBondLevels(bondLevels);
    const list = Array.isArray(handEntries) ? handEntries.slice(0, HAND_SIZE) : [];

    const directFactionCounts = { beast: 0, sanguo: 0, chuhan: 0, junhun: 0, shenming: 0 };
    const roleCounts = { vanguard: 0, strategist: 0, raider: 0, treasure: 0 };
    const historyFirstSlot = { sanguo: 99, chuhan: 99, junhun: 99 };
    const historyChipsSum = { sanguo: 0, chuhan: 0, junhun: 0 };

    let godCount = 0;
    let wildRelicCount = 0;

    const parsedSlots = [];

    list.forEach((rawItem, idx) => {
      if (!rawItem) return;
      const slotIdx = (typeof rawItem === 'object' && Number.isInteger(rawItem.slotIdx)) ? rawItem.slotIdx : idx;
      const def = resolveCard(rawItem);
      if (!def) return;

      const isDisguisedDef = Boolean(def.isDisguisedCard || def.isFake);
      let awakened = !isDisguisedDef;
      if (isDisguisedDef) {
        if (typeof rawItem === 'object') {
          awakened = Boolean(
            rawItem.awakened === true ||
            rawItem.isAwakened === true ||
            Number(rawItem.peelStage || 0) >= 1 ||
            rawItem.entry?.awakened === true ||
            Number(rawItem.entry?.peelStage || 0) >= 1
          );
        } else {
          awakened = false;
        }
      }

      if (!awakened) {
        parsedSlots.push({
          slotIdx,
          cardId: def.id,
          def,
          awakened: false,
          faction: 'none',
          role: null,
          isWildGod: false,
          isWildRelic: false
        });
        return;
      }

      const fac = def.faction || 'beast';
      const rl = def.role || null;
      const isWildGod = Boolean(def.isWildFaction || fac === 'shenming' || def.grade === 'SSR');
      const isWildRelic = Boolean(def.isRelicWild);

      if (Object.prototype.hasOwnProperty.call(directFactionCounts, fac)) {
        directFactionCounts[fac] += 1;
      }
      if (HISTORY_FACTION_IDS.includes(fac)) {
        if (slotIdx < historyFirstSlot[fac]) historyFirstSlot[fac] = slotIdx;
        historyChipsSum[fac] += Number(def.chips) || 0;
      }
      if (isWildGod) {
        godCount += 1;
      } else if (isWildRelic) {
        wildRelicCount += 1;
      }
      if (rl && Object.prototype.hasOwnProperty.call(roleCounts, rl)) {
        roleCounts[rl] += 1;
      }

      parsedSlots.push({
        slotIdx,
        cardId: def.id,
        def,
        awakened: true,
        faction: fac,
        role: rl,
        isWildGod,
        isWildRelic
      });
    });

    // 1. 寻找场上人数最多的历史阵营（用于 SSR 华夏神明百搭统领 & 百搭宝物 +1）
    let topHistoryFaction = null;
    let maxHistoryDirect = 0;
    for (const hId of HISTORY_FACTION_IDS) {
      const cnt = directFactionCounts[hId];
      if (cnt <= 0) continue;
      if (
        cnt > maxHistoryDirect ||
        (cnt === maxHistoryDirect && topHistoryFaction && (
          levels[hId] > levels[topHistoryFaction] ||
          (levels[hId] === levels[topHistoryFaction] && historyChipsSum[hId] > historyChipsSum[topHistoryFaction]) ||
          (levels[hId] === levels[topHistoryFaction] && historyChipsSum[hId] === historyChipsSum[topHistoryFaction] && historyFirstSlot[hId] < historyFirstSlot[topHistoryFaction])
        ))
      ) {
        maxHistoryDirect = cnt;
        topHistoryFaction = hId;
      }
    }

    const wildBoost = godCount + wildRelicCount;
    const factionCounts = {
      beast: directFactionCounts.beast,
      sanguo: directFactionCounts.sanguo,
      chuhan: directFactionCounts.chuhan,
      junhun: directFactionCounts.junhun,
      shenming: godCount
    };

    if (topHistoryFaction && wildBoost > 0) {
      factionCounts[topHistoryFaction] = Math.min(HAND_SIZE, directFactionCounts[topHistoryFaction] + wildBoost);
    }

    // 2. 判定激活的跨阵营定位羁绊（≥2人激活）
    const ROLE_ORDER = ['vanguard', 'strategist', 'raider', 'treasure'];
    const activeRoles = ROLE_ORDER
      .filter((rId) => roleCounts[rId] >= 2)
      .sort((a, b) => roleCounts[b] - roleCounts[a]);
    const activeRole = activeRoles[0] || null;
    const activeRoleCount = activeRole ? roleCounts[activeRole] : 0;
    const secondaryRole = activeRoles[1] || null;
    const secondaryRoleCount = secondaryRole ? roleCounts[secondaryRole] : 0;

    // 3. 判定主阵营 primaryFaction（华夏历史阵营优先于凡兽；真神同享神威与历史统御）
    let activeHistoryFaction = null;
    let activeHistoryCount = 0;
    for (const hId of HISTORY_FACTION_IDS) {
      const cnt = factionCounts[hId];
      if (cnt >= 2 && (cnt > activeHistoryCount || (cnt === activeHistoryCount && activeHistoryFaction && levels[hId] > levels[activeHistoryFaction]))) {
        activeHistoryFaction = hId;
        activeHistoryCount = cnt;
      }
    }

    // 次级历史阵营（例如 3张三国 + 2张楚汉 同时上场）
    let secondaryHistoryFaction = null;
    let secondaryHistoryCount = 0;
    for (const hId of HISTORY_FACTION_IDS) {
      if (hId === activeHistoryFaction) continue;
      if (factionCounts[hId] >= 2 && factionCounts[hId] > secondaryHistoryCount) {
        secondaryHistoryFaction = hId;
        secondaryHistoryCount = factionCounts[hId];
      }
    }

    const beastActiveCount = factionCounts.beast >= 2 ? factionCounts.beast : 0;

    let primaryFaction = 'none';
    let primaryCount = 0;
    let primaryLevel = 1;

    if (activeHistoryFaction) {
      if (godCount >= 4) {
        // 4神齐临 + 历史人杰：封神万神阵同时继承最高等级
        primaryFaction = 'shenming';
        primaryCount = Math.max(godCount, activeHistoryCount);
        primaryLevel = Math.max(levels.shenming, levels[activeHistoryFaction]);
      } else {
        primaryFaction = activeHistoryFaction;
        primaryCount = activeHistoryCount;
        primaryLevel = levels[activeHistoryFaction];
      }
    } else if (godCount >= 1) {
      primaryFaction = 'shenming';
      primaryCount = Math.min(HAND_SIZE, godCount + (godCount >= 2 ? wildRelicCount : 0));
      primaryLevel = levels.shenming;
    } else if (beastActiveCount >= 2) {
      primaryFaction = 'beast';
      primaryCount = beastActiveCount;
      primaryLevel = levels.beast;
    }

    // 4. 计算牌型起手底分 bondBaseChips 与起手倍率 bondBaseMult
    let bondBaseChips = 0;
    let bondBaseMult = 0;

    const addTierScore = (tableCfg, count, lv) => {
      const clamped = clampInt(count, 1, 5);
      const base = tableCfg.tiers[clamped];
      if (!base) return;
      const extraLv = Math.max(0, lv - 1);
      bondBaseChips += base.chips + extraLv * tableCfg.perLevel.chips;
      bondBaseMult += base.mult + extraLv * tableCfg.perLevel.mult;
    };

    if (activeHistoryFaction) {
      addTierScore(BOND_TIER_TABLE.history, activeHistoryCount, levels[activeHistoryFaction]);
    }
    if (secondaryHistoryFaction) {
      addTierScore(BOND_TIER_TABLE.history, secondaryHistoryCount, levels[secondaryHistoryFaction]);
    }
    if (!activeHistoryFaction && beastActiveCount >= 2) {
      addTierScore(BOND_TIER_TABLE.beast, beastActiveCount, levels.beast);
    } else if (activeHistoryFaction && beastActiveCount >= 2) {
      // 历史阵营 + 凡兽副羁绊兼容叠加
      addTierScore(BOND_TIER_TABLE.beast, beastActiveCount, levels.beast);
    }
    if (godCount >= 1) {
      addTierScore(BOND_TIER_TABLE.shenming, godCount, levels.shenming);
    }
    if (activeRole && activeRoleCount >= 2) {
      addTierScore(BOND_TIER_TABLE.role, activeRoleCount, levels.role);
    }
    if (secondaryRole && secondaryRoleCount >= 2) {
      addTierScore(BOND_TIER_TABLE.role, secondaryRoleCount, levels.role);
    }

    const hasActiveFactionBond = (primaryFaction !== 'none' && primaryCount >= 2) || godCount >= 2;
    const isDualBond = Boolean(hasActiveFactionBond && activeRole !== null && activeRoleCount >= 2);
    if (isDualBond) {
      // 文武双全交叠奖励（历史/神明双羁绊更丰厚，凡兽双羁绊温和不抢 1-1 教学节奏）
      if (primaryFaction === 'beast' && !activeHistoryFaction && godCount === 0) {
        bondBaseChips += 4;
        bondBaseMult += 0.2;
      } else {
        bondBaseChips += 30;
        bondBaseMult += 1.5;
      }
    }

    bondBaseChips = Math.round(bondBaseChips);
    bondBaseMult = Number(bondBaseMult.toFixed(2));

    // 5. 生成一眼看懂的阵营牌型标题 handTypeTitle（支持 1~5 张任意选中手牌）
    const isTwoByTwoFactions = godCount === 0 && (
      (activeHistoryCount === 2 && secondaryHistoryCount === 2) ||
      (activeHistoryCount === 2 && beastActiveCount === 2)
    );
    const isTwoByTwoRoles = !activeHistoryFaction && godCount === 0 && beastActiveCount < 2 &&
      activeRoleCount === 2 && secondaryRoleCount === 2;

    let handTypeTitle = '未凑成阵营';
    if (activeHistoryFaction && godCount >= 1) {
      handTypeTitle = `神明统领 · ${FACTIONS[activeHistoryFaction].short}${clampInt(activeHistoryCount, 2, 5)}张`;
    } else if (isTwoByTwoFactions) {
      handTypeTitle = '两路联手 (2+2)';
    } else if (activeHistoryFaction) {
      const cnt = clampInt(activeHistoryCount, 2, 5);
      handTypeTitle = FACTION_HAND_TITLES[activeHistoryFaction]?.[cnt] || `${FACTIONS[activeHistoryFaction].name} · ${cnt}张同队`;
    } else if (godCount >= 1) {
      const cnt = clampInt(godCount, 1, 5);
      handTypeTitle = FACTION_HAND_TITLES.shenming[cnt] || `华夏神明 · ${cnt}张同队`;
    } else if (beastActiveCount >= 2) {
      const cnt = clampInt(beastActiveCount, 2, 5);
      handTypeTitle = FACTION_HAND_TITLES.beast[cnt] || `猛兽阵营 · ${cnt}张同队`;
    } else if (isTwoByTwoRoles) {
      handTypeTitle = '两路联手 (2+2)';
    } else if (activeRole && activeRoleCount >= 2) {
      const cnt = clampInt(activeRoleCount, 2, 5);
      handTypeTitle = ROLE_HAND_TITLES[activeRole]?.[cnt] || `${ROLES[activeRole].name}联手 · ${cnt}张`;
    } else if (parsedSlots.length === 1) {
      handTypeTitle = '单骑出战 (1张)';
    }

    // 6. 统计命中当前阵营加成的槽位 activeMemberSlots（严格升序 0..4，未认出废卡绝不进入！）
    const activeSlotSet = new Set();
    for (const s of parsedSlots) {
      if (!s.awakened) continue;
      const hitHistory = (activeHistoryFaction && s.faction === activeHistoryFaction) ||
        (secondaryHistoryFaction && s.faction === secondaryHistoryFaction);
      const hitBeast = (beastActiveCount >= 2 && s.faction === 'beast');
      const hitGod = s.isWildGod;
      const hitWildRelic = s.isWildRelic && (Boolean(topHistoryFaction) || godCount >= 1 || s.role === activeRole || s.role === secondaryRole);
      const hitRole = (activeRole && s.role === activeRole) || (secondaryRole && s.role === secondaryRole);

      if (hitHistory || hitBeast || hitGod || hitWildRelic || hitRole) {
        activeSlotSet.add(s.slotIdx);
      }
    }
    const activeMemberSlots = Array.from(activeSlotSet).sort((a, b) => a - b);

    // 7. 构建胶囊徽章 activeBadges
    const activeBadges = [];
    if (activeHistoryFaction) {
      const fObj = FACTIONS[activeHistoryFaction];
      const lv = levels[activeHistoryFaction];
      activeBadges.push({
        id: activeHistoryFaction,
        kind: 'faction',
        label: `${fObj.short} ${activeHistoryCount}张 Lv.${lv}`,
        shortLabel: `${fObj.short}${activeHistoryCount}`,
        count: activeHistoryCount,
        level: lv,
        color: fObj.color,
        desc: `${fObj.name} ${activeHistoryCount}张 (Lv.${lv})：${fObj.physDesc}`
      });
    }
    if (secondaryHistoryFaction) {
      const fObj = FACTIONS[secondaryHistoryFaction];
      const lv = levels[secondaryHistoryFaction];
      activeBadges.push({
        id: secondaryHistoryFaction,
        kind: 'faction',
        label: `${fObj.short} ${secondaryHistoryCount}张 Lv.${lv}`,
        shortLabel: `${fObj.short}${secondaryHistoryCount}`,
        count: secondaryHistoryCount,
        level: lv,
        color: fObj.color,
        desc: `${fObj.name} ${secondaryHistoryCount}张 (Lv.${lv})：${fObj.physDesc}`
      });
    }
    if (godCount >= 1) {
      const fObj = FACTIONS.shenming;
      activeBadges.push({
        id: 'shenming',
        kind: 'faction',
        label: `神明 ${godCount}张 Lv.${levels.shenming}`,
        shortLabel: `神${godCount}`,
        count: godCount,
        level: levels.shenming,
        color: fObj.color,
        desc: `${fObj.name} ${godCount}张 (Lv.${levels.shenming})：${fObj.physDesc}`
      });
    }
    if (beastActiveCount >= 2) {
      const fObj = FACTIONS.beast;
      activeBadges.push({
        id: 'beast',
        kind: 'faction',
        label: `猛兽 ${beastActiveCount}张 Lv.${levels.beast}`,
        shortLabel: `兽${beastActiveCount}`,
        count: beastActiveCount,
        level: levels.beast,
        color: fObj.color,
        desc: `${fObj.name} ${beastActiveCount}张 (Lv.${levels.beast})`
      });
    }
    for (const rId of activeRoles) {
      const rObj = ROLES[rId];
      const rCnt = roleCounts[rId];
      activeBadges.push({
        id: rId,
        kind: 'role',
        label: `${rObj.name} ${rCnt}张 Lv.${levels.role}`,
        shortLabel: `${rObj.short}${rCnt}`,
        count: rCnt,
        level: levels.role,
        color: rObj.color,
        desc: `${rObj.name}职业 ${rCnt}张 (Lv.${levels.role})`
      });
    }
    if (isDualBond) {
      activeBadges.push({
        id: 'dual_bond',
        kind: 'dual',
        label: '阵营+职业',
        shortLabel: '双加成',
        count: 2,
        level: primaryLevel,
        color: '#FFE066',
        desc: '同时凑成阵营与职业加成，触发镇国九州鼎总伤害 ×2.5'
      });
    }

    // 8. 阵营专属物理特技修正快照（供 physics-v4.js 直接读取或对照）
    const physPerks = {
      cupArcBonus: factionCounts.sanguo >= 3 ? 0.32 : factionCounts.sanguo >= 2 ? 0.18 : 0,
      sanguoWakeEase: factionCounts.sanguo >= 3,
      carryMomentumMin: factionCounts.chuhan >= 2 ? 0.88 : 0,
      qiPerFlipBonus: factionCounts.chuhan >= 3 ? 0.25 : 0,
      pryThickDegBonus: factionCounts.junhun >= 2 ? 6 : 0,
      slamNeighborShockDeg: factionCounts.junhun >= 3 ? 8 : 0,
      enemySuctionMult: godCount >= 1 ? 0.75 : 1.0
    };

    return {
      handTypeTitle,
      primaryFaction,
      primaryCount,
      primaryLevel,
      activeRole,
      activeRoleCount,
      secondaryRole,
      secondaryRoleCount,
      godCount,
      wildRelicCount,
      topHistoryFaction,
      isDualBond,
      bondBaseChips,
      bondBaseMult,
      activeMemberSlots,
      activeBadges,
      factionCounts,
      directFactionCounts,
      roleCounts,
      bondLevels: levels,
      physPerks
    };
  }

  /* ==================== 10. 独立高清 WebP 单图加载与缓存 ==================== */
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
    if (cardOrId.card && cardOrId.card.id && CARD_MAP[cardOrId.card.id]) return CARD_MAP[cardOrId.card.id];
    if (cardOrId.cardId && CARD_MAP[cardOrId.cardId]) return CARD_MAP[cardOrId.cardId];
    if (cardOrId.id && CARD_MAP[cardOrId.id]) return CARD_MAP[cardOrId.id];
    return cardOrId;
  }

  function extractEntryRef(cardOrEntry) {
    if (cardOrEntry && typeof cardOrEntry === 'object' && (cardOrEntry.cardId || cardOrEntry.awakened !== undefined || cardOrEntry.isAwakened !== undefined || cardOrEntry.peelStage !== undefined)) {
      if (!cardOrEntry.isDisguisedCard && cardOrEntry.cardId) return cardOrEntry;
      if (cardOrEntry.awakened !== undefined || cardOrEntry.isAwakened !== undefined || cardOrEntry.peelStage !== undefined) return cardOrEntry;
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

  function isCardAwakened(cardOrEntry, peelOrOpts, maybeOpts) {
    const c = resolveCard(cardOrEntry);
    if (!c || (!c.isDisguisedCard && !c.isFake)) return true;
    const entry = extractEntryRef(cardOrEntry);
    const opts = normalizeRenderArgs(peelOrOpts, maybeOpts);

    if (opts.awakened === true || opts.isAwakened === true) return true;
    if (opts.peelStage !== undefined && Number(opts.peelStage) >= 1) return true;
    if (opts.awakened === false && !(Number(opts.peelStage) >= 1)) return false;
    if (opts.peelStage !== undefined && Number(opts.peelStage) <= 0 && opts.awakened === undefined) return false;

    const entryRef = opts.entry || entry;
    if (entryRef) {
      if (entryRef.awakened === true || entryRef.isAwakened === true || Number(entryRef.peelStage || 0) >= 1) return true;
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

  function getCardArtImage(cardOrSrc) {
    if (!cardOrSrc) return null;
    const src = (typeof cardOrSrc === 'string' && (cardOrSrc.includes('/') || cardOrSrc.endsWith('.webp') || cardOrSrc.endsWith('.png')))
      ? cardOrSrc
      : getCardArtSrc(cardOrSrc);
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
    for (const ex of Object.values(EXTRA_OPPONENT_BEASTS)) {
      if (ex.artSrc) set.add(ex.artSrc);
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

  /* ==================== 11. 双态战力与面板信息计算（getCardStats & displayInfo） ==================== */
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
      parts.push(`废卡战力 ${baseChips}`);
      parts.push(`认出真名 → ${trueGr.title} ${trueChips}`);
    } else {
      parts.push(`${gr.title} 战力 ${baseChips}`);
    }
    if (bonusPower > 0) parts.push(`成长 +${bonusPower}`);
    if (modObj) {
      if (modChips > 0) parts.push(`${modObj.name} 战力 +${modChips}`);
      else if (modXMult > 1) parts.push(`${modObj.name} 总伤害 ×${modXMult.toFixed(1)}`);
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
      faction: isDisguised ? 'none' : (card.faction || 'beast'),
      role: isDisguised ? null : (card.role || null),
      bondTag: getCardBondTag(card, awakened),
      grade: activeGradeId,
      rankTag: gr.rankTag,
      modId: modObj ? modObj.id : null,
      modName: modObj ? modObj.name : '',
      nextStarAtk: null,
      nextPeelAtk: isDisguised ? (trueChips + modChips + bonusPower) : null,
      nextPeelLocked: false,
      nextPeelLabel: isDisguised ? '认出真名' : '',
      starGainPct: 0,
      nextStarGain: 0,
      summary: `战力 ${totalChips}（${parts.join(' · ')}）`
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
      const noneFac = FACTIONS.none;
      return {
        id: c.id,
        grade: fg.id,
        gradeObj: fg,
        rankTag: fg.rankTag,
        title: c.fakeName,
        name: c.fakeName,
        cardFaceName: c.fakeName,
        epithet: '别人当废卡',
        tag: '废卡',
        sealText: '废卡',
        faction: 'none',
        factionObj: noneFac,
        factionShort: noneFac.short,
        factionColor: noneFac.color,
        role: null,
        roleObj: null,
        roleShort: '',
        bondTag: '废卡',
        assistDesc: '认出真名后激活阵营与加成',
        benchAssist: null,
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
        trueFaction: c.faction,
        trueRole: c.role,
        trueBondTag: getCardBondTag(c, true),
        trueAssistDesc: c.assistDesc || '',
        trueCallQuote: c.trueCallQuote || '',
        unlockLabel: '认出真名立刻变神卡',
        locked: false,
        awakened: false,
        isDisguised: true
      };
    }

    const gr = GRADE_MAP[c.grade] || GRADE_MAP.N;
    const facObj = FACTIONS[c.faction] || FACTIONS.beast;
    const rlObj = ROLES[c.role] || ROLES.vanguard;
    const bondTag = getCardBondTag(c, true);
    return {
      id: c.id,
      grade: gr.id,
      gradeObj: gr,
      rankTag: gr.rankTag,
      title: isDisguisedCard ? (c.trueTitle || c.name) : c.name,
      name: c.name,
      cardFaceName: c.name,
      epithet: c.epithet || gr.title,
      tag: `${gr.label} ${gr.title}`,
      sealText: '',
      faction: c.faction || 'beast',
      factionObj: facObj,
      factionShort: facObj.short,
      factionColor: facObj.color,
      role: c.role || 'vanguard',
      roleObj: rlObj,
      roleShort: rlObj.short,
      bondTag,
      assistDesc: c.assistDesc || '',
      benchAssist: c.benchAssist || null,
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
      trueFaction: c.faction || 'beast',
      trueRole: c.role || 'vanguard',
      trueBondTag: bondTag,
      trueAssistDesc: c.assistDesc || '',
      trueCallQuote: c.trueCallQuote || '',
      unlockLabel: '',
      locked: false,
      awakened: true,
      isDisguised: false
    };
  }

  /* ==================== 12. P5 刀锋质感 + 18张华夏卡国潮剪影矢量兜底 + 双态卡面渲染 ==================== */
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
   * 全部 18 张华夏卡（含新增赵云/张良/花木兰/秦琼/白起/岳飞）& 战兽卡的国潮矢量剪影兜底（绝无未加载黑块！）
   */
  function drawHuaxiaMotifSilhouette(g, motif, cx, cy, mainCol, subCol, inkCol, isDisguised) {
    g.save();
    g.translate(cx, cy);
    g.lineCap = 'round';
    g.lineJoin = 'round';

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
        poly(g, [[-34, 58], [-20, -4], [-8, -22], [8, -22], [22, -4], [38, 58]], inkCol, mainCol, 2.2);
        poly(g, [[-11, -44], [11, -44], [14, -22], [-14, -22]], inkCol, mainCol, 2);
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
        poly(g, [[-36, 58], [-24, -10], [0, -28], [26, -8], [38, 58]], inkCol, mainCol, 2.2);
        poly(g, [[-6, -16], [8, -14], [18, 22], [2, 28], [-8, 8]], inkCol, subCol, 1.6);
        g.strokeStyle = mainCol;
        g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(-46, 54);
        g.lineTo(34, -44);
        g.stroke();
        poly(g, [[26, -36], [48, -62], [54, -40], [38, -20]], mainCol, inkCol, 1.8);
        break;
      }
      case 'zhaoyun': {
        // 常山龙胆·赵云：白袍银甲披风 + 龙胆亮银枪盘龙破阵弧光
        poly(g, [[-40, 58], [-24, -10], [0, -28], [24, -10], [36, 58]], inkCol, mainCol, 2.3);
        poly(g, [[-10, -44], [0, -56], [10, -44], [8, -26], [-8, -26]], inkCol, subCol, 2);
        // 盘龙银枪斜贯 + 银龙旋风弧
        g.strokeStyle = subCol;
        g.lineWidth = 2.4;
        g.beginPath();
        g.arc(2, -4, 34, -PI * 0.78, PI * 0.35);
        g.stroke();
        g.strokeStyle = mainCol;
        g.lineWidth = 3.6;
        g.beginPath();
        g.moveTo(-50, 46);
        g.lineTo(48, -50);
        g.stroke();
        poly(g, [[40, -42], [58, -58], [48, -34]], '#FAF6EE', mainCol, 1.6);
        star(g, 0, 2, 7.5, 4, mainCol, 0.4);
        break;
      }
      case 'zhangliang': {
        // 谋圣·张良：留侯高冠博袖 + 展开《太公兵法》竹简与纵横星盘
        poly(g, [[-34, 58], [-22, -6], [-8, -24], [8, -24], [22, -6], [34, 58]], inkCol, mainCol, 2.2);
        poly(g, [[-9, -46], [9, -46], [12, -24], [-12, -24]], inkCol, subCol, 2);
        // 横展兵书竹简卷轴
        box(g, -36, -6, 72, 22, 3, mainCol, inkCol, 2);
        g.strokeStyle = inkCol;
        g.lineWidth = 1.6;
        for (let sx = -24; sx <= 24; sx += 12) {
          g.beginPath();
          g.moveTo(sx, -4);
          g.lineTo(sx, 14);
          g.stroke();
        }
        star(g, 0, -56, 6, 4, subCol, 0.38);
        break;
      }
      case 'huo': {
        poly(g, [[-44, 24], [-10, -18], [20, -10], [30, 56], [-32, 56]], inkCol, mainCol, 2.2);
        poly(g, [[-8, -38], [10, -34], [6, -16], [-10, -18]], inkCol, subCol, 2);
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
        poly(g, [[-44, 58], [-32, -14], [0, -32], [32, -14], [44, 58]], inkCol, mainCol, 2.5);
        star(g, -7, -20, 4.5, 4, mainCol, 0.35);
        star(g, 7, -20, 4.5, 4, mainCol, 0.35);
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
        poly(g, [[-38, 58], [-24, -12], [0, -26], [24, -12], [38, 58]], inkCol, mainCol, 2.3);
        g.strokeStyle = subCol;
        g.lineWidth = 2.8;
        g.beginPath();
        g.moveTo(-4, -30);
        g.quadraticCurveTo(-36, -64, -54, -36);
        g.moveTo(4, -30);
        g.quadraticCurveTo(36, -64, 54, -36);
        g.stroke();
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
      case 'mulan': {
        // 巾帼将军·花木兰：飞扬红缨战盔 + 双剑交叉火凤披风
        poly(g, [[-44, 48], [-18, -10], [0, -26], [18, -10], [44, 48], [26, 58], [-26, 58]], inkCol, mainCol, 2.3);
        // 红缨高扬马尾弧
        poly(g, [[4, -44], [36, -58], [46, -40], [16, -30]], subCol, inkCol, 1.5);
        poly(g, [[-9, -40], [9, -40], [11, -24], [-11, -24]], inkCol, mainCol, 2);
        // 双持寒锋交叉斩
        g.strokeStyle = mainCol;
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(-44, 34);
        g.lineTo(42, -44);
        g.moveTo(44, 34);
        g.lineTo(-42, -44);
        g.stroke();
        break;
      }
      case 'qinqiong': {
        // 门神双锏·秦琼：护国兜鍪重铠 + 四棱金装双锏交叉轰雷
        poly(g, [[-42, 58], [-30, -12], [0, -30], [30, -12], [42, 58]], inkCol, mainCol, 2.5);
        poly(g, [[-12, -46], [0, -56], [12, -46], [14, -28], [-14, -28]], inkCol, subCol, 2);
        // 左右四棱金锏挺立交叉
        g.save();
        g.rotate(-0.38);
        box(g, -22, -56, 9, 86, 2, mainCol, inkCol, 1.8);
        g.restore();
        g.save();
        g.rotate(0.38);
        box(g, 13, -56, 9, 86, 2, mainCol, inkCol, 1.8);
        g.restore();
        star(g, 0, -14, 10, 4, subCol, 0.35);
        break;
      }
      case 'baiqi': {
        // 武安人屠·白起：大秦玄甲锐士肩铠 + 杀神青铜长剑镇地剑芒
        poly(g, [[-46, 58], [-38, -14], [-18, -28], [18, -28], [38, -14], [46, 58]], inkCol, mainCol, 2.6);
        // 锐士高耸双肩甲翼
        poly(g, [[-48, -10], [-24, -26], [-22, -6]], subCol, mainCol, 1.6);
        poly(g, [[48, -10], [24, -26], [22, -6]], subCol, mainCol, 1.6);
        // 镇地秦剑中轴直插
        box(g, -4.5, -48, 9, 98, 2, mainCol, inkCol, 2);
        box(g, -18, -36, 36, 7, 2, subCol, inkCol, 1.6);
        break;
      }
      case 'yuefei': {
        // 武穆元帅·岳飞：元帅金盔披风 + 沥泉神矛擎天 + 尽忠帅印
        poly(g, [[-42, 58], [-28, -12], [0, -30], [28, -12], [42, 58]], inkCol, mainCol, 2.5);
        poly(g, [[-11, -48], [0, -60], [11, -48], [13, -28], [-13, -28]], mainCol, inkCol, 2);
        g.strokeStyle = mainCol;
        g.lineWidth = 3.8;
        g.beginPath();
        g.moveTo(-42, 52);
        g.lineTo(44, -54);
        g.stroke();
        poly(g, [[36, -44], [54, -62], [46, -36]], '#FAF6EE', subCol, 1.6);
        strokeText(g, '忠', 0, 14, 21, mainCol, inkCol, 2.2, serifFonts);
        break;
      }
      case 'chitu': {
        poly(g, [[-44, 34], [-22, -4], [4, -12], [18, -44], [36, -34], [26, -8], [44, 24], [18, 52], [-28, 52]], inkCol, mainCol, 2.4);
        poly(g, [[4, -38], [-18, -48], [-8, -24]], subCol);
        poly(g, [[-26, 8], [-54, -8], [-42, 22]], subCol);
        break;
      }
      case 'bajiao': {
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
        poly(g, [[-26, -34], [26, -34], [34, -22], [-34, -22]], mainCol, inkCol, 2);
        poly(g, [[-38, -20], [38, -20], [30, 30], [-30, 30]], inkCol, mainCol, 2.6);
        poly(g, [[-24, 30], [-32, 54], [-18, 54]], mainCol);
        poly(g, [[24, 30], [32, 54], [18, 54]], mainCol);
        star(g, 0, 4, 16, 8, subCol, 0.45);
        poly(g, [[0, -62], [14, -40], [4, -34], [-12, -42]], subCol);
        break;
      }
      case 'wukong': {
        poly(g, [[-38, 58], [-22, -12], [0, -28], [22, -12], [38, 58]], inkCol, mainCol, 2.6);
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
        g.save();
        g.rotate(-0.52);
        box(g, -6, -66, 12, 132, 3, mainCol, inkCol, 2);
        box(g, -6, -42, 12, 84, 1, '#E60012', mainCol, 1.4);
        g.restore();
        break;
      }
      case 'nezha': {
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
        poly(g, [[-38, 58], [-22, -12], [0, -28], [22, -12], [38, 58]], inkCol, mainCol, 2.5);
        poly(g, [[0, -56], [8, -42], [0, -28], [-8, -42]], '#FAF6EE', mainCol, 2);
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
        poly(g, [[-48, 58], [-42, -24], [-16, -32], [0, -24], [16, -32], [42, -24], [48, 58]], inkCol, mainCol, 2.8);
        star(g, -16, -4, 6.2, 4, subCol, 0.38);
        star(g, 16, -4, 6.2, 4, subCol, 0.38);
        poly(g, [[-14, 18], [0, 12], [14, 18], [0, 26]], subCol);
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
      const bg = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
      bg.addColorStop(0, '#cfc3a6');
      bg.addColorStop(0.52, '#b5a687');
      bg.addColorStop(1, '#8c7d63');
      g.fillStyle = bg;
      g.fillRect(ax, ay, aw, ah);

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

      if (c.isDisguisedCard || c.isFake) {
        drawHuaxiaMotifSilhouette(g, c.motif, cx, cy + 4, '#594e3f', '#786a56', '#3d352b', true);
      } else {
        poly(g, [[cx, cy - 36], [cx + 28, cy], [cx, cy + 36], [cx - 28, cy]], '#4a4338', '#786d5c', 2.2);
        strokeText(g, sch.key, cx, cy + 1, 24, '#dfd5c0', '#2b251e', 3);
      }
      return;
    }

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

    g.save();
    g.globalAlpha = gr.idx >= 4 ? 0.34 : 0.24;
    const stripeCol = gr.id === 'SSR' ? '#FFD43B' : (gr.edgeAccent || sch.color);
    poly(g, [[ax - 12, ay + ah * 0.74], [ax + aw + 12, ay + ah * 0.20], [ax + aw + 12, ay + ah * 0.38], [ax - 12, ay + ah * 0.92]], stripeCol);
    g.restore();

    if (gr.idx >= 4) {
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

  function drawBrokenCinnabarSeal(g, x, y) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.22);
    g.globalAlpha = 0.88;

    g.strokeStyle = '#a82219';
    g.fillStyle = 'rgba(156, 26, 18, 0.16)';
    g.lineWidth = 2.8;
    g.beginPath();
    g.rect(-34, -17, 68, 34);
    g.fill();

    g.setLineDash([20, 4, 14, 4, 24, 4]);
    g.strokeRect(-34, -17, 68, 34);
    g.lineWidth = 1.2;
    g.setLineDash([14, 3, 20, 4]);
    g.strokeRect(-30.5, -13.5, 61, 27);
    g.setLineDash([]);

    g.font = `900 18px ${serifFonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#a61f16';
    g.fillText('废卡', 0, 1);
    g.restore();
  }

  function drawCrookedFakeSticker(g, labelTxt) {
    g.save();
    g.translate(29, 23);
    g.rotate(-0.12);

    g.fillStyle = 'rgba(15, 12, 8, 0.45)';
    poly(g, [[-23, -14], [25, -14], [22, 16], [-24, 14]], 'rgba(15, 12, 8, 0.45)');

    poly(g, [[-24, -15], [23, -15], [23, 8], [16, 15], [-24, 14]], '#dfd3b6', '#5e5343', 1.8);
    poly(g, [[16, 15], [23, 8], [15, 7]], '#b8aa8c', '#5e5343', 1.2);

    strokeText(g, labelTxt, -1, 0, 18.5, '#2b241d', '#efe6cf', 1.5);
    g.restore();
  }

  /**
   * 渲染高清 320×448 极简高对比双态卡面（精简角标杂音，突出人物立绘、大卡名与战力，零像素回读）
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
      ? 'BACK_V81_CLEAN'
      : `v81_${c.id}_aw${awakened ? 1 : 0}_a${showAnomaly ? 1 : 0}_bp${bonusPower}${modObj ? `_m${modObj.id}` : ''}${scarInfo.cacheTag}`;

    if (texCache.has(key)) {
      const cached = texCache.get(key);
      if (forceBack || cached._artReady || !artReady) {
        return cached;
      }
      texCache.delete(key);
    }
    if (texCache.size > 200) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 448;
    cv._artSrc = forceBack ? '' : artSrc;
    cv._artReady = forceBack ? isImageReady(images.back) : artReady;
    const g = cv.getContext('2d');
    g.scale(1.6, 1.6); // 内部逻辑坐标 200 × 280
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
    const isHighMyth = !isDisguised && gr.idx >= 4;

    // 1. 外框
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

    // 2. 插画窗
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
        const paperTint = g.createLinearGradient(ax, ay, ax + aw, ay + ah);
        paperTint.addColorStop(0, 'rgba(212, 196, 161, 0.34)');
        paperTint.addColorStop(1, 'rgba(138, 121, 93, 0.44)');
        g.fillStyle = paperTint;
        g.fillRect(ax, ay, aw, ah);
      }
    } else {
      drawFallbackSpiritArt(g, c, ax, ay, aw, ah, sch, gr, isDisguised);
    }

    if (isDisguised) {
      const dustVig = g.createLinearGradient(0, 168, 0, 220);
      dustVig.addColorStop(0, 'rgba(46, 39, 30, 0)');
      dustVig.addColorStop(1, 'rgba(46, 39, 30, 0.55)');
      g.fillStyle = dustVig;
      g.fillRect(ax, 168, aw, 54);

      drawBrokenCinnabarSeal(g, 134, 170);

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

    // 3. P5 斜切名牌底座 + 双刀锋分割线
    const plateFill = isDisguised
      ? '#2b261f'
      : (gr.id === 'SSR' ? 'rgba(20, 4, 6, 0.93)' : isHighMyth ? 'rgba(11, 11, 16, 0.90)' : '#0B0B0F');
    const slashAccent = isDisguised
      ? '#8a7c66'
      : (gr.id === 'SSR' ? '#E60012' : gr.id === 'MR' ? '#24d6b5' : gr.id === 'UR' ? '#FFB81C' : gr.id === 'HR' ? '#b06bff' : '#E60012');

    poly(g, [[7, 214], [193, 202], [193, 273], [7, 273]], plateFill);
    poly(g, [[7, 212], [193, 200], [193, 202.4], [7, 214.4]], isDisguised ? '#cfc3a8' : (gr.id === 'SSR' ? '#FFD447' : '#FAF6EE'));
    poly(g, [[7, 214.4], [193, 202.4], [193, 207.2], [7, 219.2]], slashAccent);

    if (!isDisguised && gr.id === 'SSR') {
      poly(g, [[194, 188], [176, 195], [186, 203], [194, 203]], '#FFD447');
    }

    // 3.5 已觉醒态 / 猛兽态：简洁醒目的 2 字阵营短标（三国 / 楚汉 / 名将 / 神明 / 百搭 / 猛兽）
    if (!isDisguised && info.factionShort) {
      const facCol = info.factionColor || '#FFD447';
      const isGodTag = gr.id === 'SSR' || c.isWildFaction;
      const facBadgeText = info.factionShort;
      const tagW = facBadgeText.length >= 3 ? 68 : 54;
      const yL = 211;
      const yR = yL - tagW * 0.0645;
      const tagH = 19.5;
      const fillCol = isGodTag ? 'rgba(128, 6, 14, 0.96)' : 'rgba(11, 11, 16, 0.94)';
      const edgeCol = isGodTag ? '#FFD447' : facCol;

      poly(
        g,
        [[7, yL - tagH], [7 + tagW, yR - tagH], [7 + tagW - 4.5, yR], [7, yL]],
        fillCol,
        edgeCol,
        1.6
      );
      poly(
        g,
        [[7, yL - tagH], [12, yL - tagH - 0.3], [12, yL - 0.3], [7, yL]],
        edgeCol
      );
      g.save();
      g.translate(9 + tagW * 0.48, (yL + yR) * 0.5 - tagH * 0.48);
      g.rotate(-0.0645);
      strokeText(
        g,
        facBadgeText,
        0,
        0,
        12.4,
        isGodTag ? '#FFF2A6' : '#FAF6EE',
        '#08060A',
        2.6
      );
      g.restore();
    }

    // 4. 历战金棱边（仅干净外框光泽，不堆叠遮挡立绘的角标）
    if (scarInfo.veteranTier >= 1) {
      g.save();
      const scarGrad = g.createLinearGradient(6, 10, 194, 270);
      scarGrad.addColorStop(0, '#ffe880');
      scarGrad.addColorStop(0.5, '#faf6ee');
      scarGrad.addColorStop(1, '#ffd43b');
      box(g, 4.5, 4.5, 191, 271, 8, null, scarGrad, scarInfo.veteranTier >= 2 ? 2.1 : 1.5);
      g.restore();
    }

    // 5. 左上角：清爽品阶标（去掉杂乱圈号、右上流派旗、右侧厚膜标与左侧战痕长条，把画面100%留给人物立绘！）
    if (isDisguised) {
      drawCrookedFakeSticker(g, gr.label);
    } else {
      const rankLbl = gr.label;
      const gw = rankLbl.length >= 3 ? 58 : rankLbl.length === 2 ? 48 : 40;
      const badgeBack = gr.id === 'SSR' ? '#FFD447' : gr.idx >= 4 ? '#E60012' : sch.color;
      const badgeFill = gr.id === 'SSR' ? '#8f000b' : '#0B0B0F';
      poly(g, [[5, 6], [gw + 11, 6], [gw + 2, 33], [5, 36]], badgeBack);
      poly(g, [[4, 4], [gw + 7, 4], [gw - 2, 30], [4, 33]], badgeFill, ramp, 1.7);
      g.save();
      g.translate(gw * 0.5 + 3, 18.5);
      g.transform(1, 0, -0.12, 1, 0, 0);
      strokeText(g, rankLbl, 0, 0, rankLbl.length >= 3 ? 16.5 : 18.5, gr.id === 'SSR' ? '#FFF5B8' : palette[2], '#0B0B0F', 2.6);
      g.restore();
    }

    // 6. 贴了改卡贴纸时，仅在右上角显示清爽小标签
    if (modObj) {
      poly(g, [[146, 8], [193, 8], [193, 27], [152, 27]], 'rgba(11,11,15,0.92)', modObj.color, 1.5);
      strokeText(g, modObj.short, 171, 17.6, 11.5, modObj.color, '#0B0B0F', 2.2);
    }

    // 7. 超大号醒目卡名（砍掉卡名上方的蚂蚁小字副标，让卡名更醒目大气！）
    const faceName = info.cardFaceName || info.name || info.title;
    g.save();
    g.translate(100, 232.5);
    g.transform(1, -0.052, -0.12, 1, 0, 0);
    const nLen = faceName.length;
    const nameSize = nLen >= 6 ? 22.5 : nLen === 5 ? 25.5 : nLen === 4 ? 29.5 : nLen === 3 ? 32.5 : 35;
    strokeText(
      g,
      faceName,
      0,
      0,
      nameSize,
      isDisguised ? '#e0d6c0' : gr.nameCol,
      '#08060A',
      5.2,
      (!isDisguised && isHighMyth) ? serifFonts : fonts
    );
    g.restore();

    // 8. 底部直白大字战力铭牌（统一显示「战力 XX」）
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
    poly(g, [[54, 249.5], [146, 249.5], [142, 267.5], [58, 267.5]], chipPillFill, chipPillEdge, 1.5);
    const chipText = `战力 ${info.chips}`;
    strokeText(
      g,
      chipText,
      100,
      258.8,
      12.4,
      isDisguised ? '#d8cbb2' : (gr.id === 'SSR' ? '#FFF2A6' : '#FAF6EE'),
      '#08060A',
      2.5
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
    HAND_SIZE,
    GRADES,
    GRADE_MAP,
    FACTIONS,
    FACTION_LIST,
    HISTORY_FACTION_IDS,
    ROLES,
    ROLE_LIST,
    DEFAULT_BOND_LEVELS,
    BOND_TIER_TABLE,
    normalizeBondLevels,
    getCardBondTag,
    getBondTableSnapshot,
    evaluateLineupBonds,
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
    SCROLLS,
    SCROLL_MAP,
    resolveScroll,
    applyScrollToBondLevels,
    RELICS,
    RELIC_MAP,
    RELIC_ALIASES,
    resolveRelic,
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
