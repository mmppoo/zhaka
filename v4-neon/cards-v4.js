/* 《这卡我炸定了》v7.0.0 · 华夏羁绊 · 小丑连乘
 * 核心模块：
 * 1) 8阶严密位格金字塔（凡兽 N~PR < 历史人杰 HR/UR < 传世灵宝 MR < 国运唯一真神 SSR）；
 * 2) 五大时代阵营 FACTIONS × 四大跨阵营兵种定位 ROLES（含 ⑧SSR【神佑大夏】与灵宝百搭）；
 * 3) 30张黄金卡池（10凡兽 + 12历史人杰 + 4传世灵宝 + 4国运真神，含在席助战 benchAssist & 阵营·定位角标）；
 * 4) 《小丑牌》式 5 卡上阵羁绊牌型识别器 evaluateLineupBonds(handEntries, bondLevels)；
 * 5) 6卷兵书策论 SCROLLS（类行星牌升级羁绊等级）+ 12件传世信物 RELICS（左加右乘阵营放大器）；
 * 6) 100% 纯离线 file:// 零跨域报错（零像素回读、全部 18 张华夏卡内置国潮矢量剪影兜底）。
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
    { stage: 0, grade: 'N',  unlockAct: 1, unlockLabel: '未唤真名 · 无灵废画', locked: false, lockReason: '' },
    { stage: 1, grade: 'HR', unlockAct: 1, unlockLabel: '唤出真名 · 英魂显圣', locked: false, lockReason: '' }
  ];

  /* ==================== 2. 五大时代阵营 FACTIONS × 四大兵种定位 ROLES ==================== */
  const HISTORY_FACTION_IDS = ['sanguo', 'chuhan', 'junhun'];

  const FACTIONS = {
    beast: {
      id: 'beast',
      name: '山野凡兽',
      label: '【山野凡兽】',
      short: '兽',
      badge: '凡兽',
      icon: '🐾',
      color: '#7EEADA',
      ink: '#0d3632',
      isHistory: false,
      isWildFaction: false,
      desc: '①N~④PR 起步过渡与街头常规战兽，凑齐同群稳步提供起手底分与倍率',
      physDesc: '2~5兽齐出提供过渡起手底分与倍率'
    },
    sanguo: {
      id: 'sanguo',
      name: '三国群雄',
      label: '【三国群雄】',
      short: '三国',
      badge: '三国',
      icon: '🔥',
      color: '#FF4D3A',
      ink: '#4d0e08',
      isHistory: true,
      isWildFaction: false,
      desc: '借风扩扇 & 掀翻翘边连环加倍（诸葛亮 / 关羽 / 赵云 / 吕布 / 赤兔）',
      physDesc: '≥2人拱掌扇面+18%；≥3人扇面+32%且风尾流更易连掀邻卡'
    },
    chuhan: {
      id: 'chuhan',
      name: '楚汉风云',
      label: '【楚汉风云】',
      short: '楚汉',
      badge: '楚汉',
      icon: '⚡',
      color: '#B87CFF',
      ink: '#2d1152',
      isHistory: true,
      isWildFaction: false,
      desc: '穿透回气 & 背水少拍狂暴乘区（张良 / 霍去病 / 韩信 / 项羽）',
      physDesc: '≥2人穿透动量保留升至88%；≥3人每掀翻1张额外回+0.25格气'
    },
    junhun: {
      id: 'junhun',
      name: '铁血军魂',
      label: '【铁血军魂】',
      short: '军魂',
      badge: '军魂',
      icon: '🛡️',
      color: '#FFB830',
      ink: '#4a2b04',
      isHistory: true,
      isWildFaction: false,
      desc: '破厚碎甲震波 & 碰撞连弹高底分（花木兰 / 秦琼 / 白起 / 岳飞）',
      physDesc: '≥2人扣角撬厚卡额外+6°；≥3人重撞震波波及周围邻卡+8°'
    },
    shenming: {
      id: 'shenming',
      name: '华夏诸神',
      label: '【华夏诸神】',
      short: '真神',
      badge: '真神',
      icon: '👑',
      color: '#FFD43B',
      ink: '#5c060c',
      isHistory: false,
      isWildFaction: true,
      desc: '唯一 ⑧SSR 国运真神（孙悟空 / 哪吒 / 杨戬 / 刑天）·【神佑大夏】自动百搭计入场上最多人数的华夏历史阵营！',
      physDesc: '≥1真神压制全场敌卡吸力-25%，且自动百搭统领人数最多的历史阵营'
    }
  };

  // 非枚举辅助阵营键（百搭仙宝 / 未觉醒蒙尘散卡），既保证 Object.keys(FACTIONS) 严格为5大阵营，又防 UI 取色 undefined
  Object.defineProperties(FACTIONS, {
    wild: {
      value: {
        id: 'wild',
        name: '百搭灵宝',
        label: '【百搭灵宝】',
        short: '百搭',
        badge: '灵宝',
        icon: '💠',
        color: '#32E6C5',
        ink: '#083632',
        isHistory: false,
        isWildFaction: false,
        isRelicWild: true,
        desc: '仙家百搭灵宝：已觉醒时自动为场上人数最多的华夏历史阵营 +1 凑羁绊人数',
        physDesc: '自动为场上人数最多的华夏历史阵营 +1 人数'
      },
      enumerable: false,
      configurable: true
    },
    treasure: {
      value: {
        id: 'treasure',
        name: '百搭灵宝',
        label: '【百搭灵宝】',
        short: '灵宝',
        badge: '灵宝',
        icon: '💠',
        color: '#32E6C5',
        ink: '#083632',
        isHistory: false,
        isWildFaction: false,
        isRelicWild: true,
        desc: '仙家百搭灵宝：已觉醒时自动为场上人数最多的华夏历史阵营 +1 凑羁绊人数',
        physDesc: '自动为场上人数最多的华夏历史阵营 +1 人数'
      },
      enumerable: false,
      configurable: true
    },
    none: {
      value: {
        id: 'none',
        name: '蒙尘散卡',
        label: '【未唤真名】',
        short: '蒙尘',
        badge: '蒙尘',
        icon: '❔',
        color: '#9EA5AE',
        ink: '#262e38',
        isHistory: false,
        isWildFaction: false,
        desc: '未唤真名的蒙尘伪标古画，暂按无阵营散卡计，唤出真名后立即点亮华夏羁绊',
        physDesc: '唤出真名后激活阵营与定位大羁绊'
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
      desc: '正面重撞破甲 · 关羽 / 吕布 / 项羽 / 秦琼 / 白起 / 孙悟空 / 刑天 + 铁系战兽'
    },
    strategist: {
      id: 'strategist',
      name: '谋圣',
      label: '【谋圣】',
      short: '谋',
      color: '#3CE8D5',
      desc: '借风扩窗巧算 · 诸葛亮 / 张良 / 韩信 + 风系战兽'
    },
    raider: {
      id: 'raider',
      name: '奇袭',
      label: '【奇袭】',
      short: '奇',
      color: '#B87CFF',
      desc: '极速穿透突袭 · 赵云 / 霍去病 / 花木兰 / 岳飞 / 哪吒 / 杨戬 + 雷/火战兽'
    },
    treasure: {
      id: 'treasure',
      name: '灵宝',
      label: '【灵宝】',
      short: '宝',
      color: '#32E6C5',
      desc: '传世神兵仙器 · 胭脂赤兔 / 翠云芭蕉扇 / 乾坤风火轮 / 兜率八卦炉'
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

  /* ==================== 5. 6卷「兵书策论」SCROLLS（类《小丑牌》行星牌：即买即升羁绊等级，不占槽位！） ==================== */
  const SCROLLS = [
    {
      id: 'sc_beast',
      name: '《山海百兽谱》',
      short: '百兽谱',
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
      desc: '【山野凡兽】羁绊 Lv +1（起手 +35 底分, +1.5 倍率）'
    },
    {
      id: 'sc_sanguo',
      name: '《武侯八阵图》',
      short: '八阵图',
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
      desc: '【三国群雄】羁绊 Lv +1（起手 +65 底分, +2.8 倍率）'
    },
    {
      id: 'sc_chuhan',
      name: '《淮阴兵仙策》',
      short: '兵仙策',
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
      desc: '【楚汉风云】羁绊 Lv +1（起手 +65 底分, +2.8 倍率）'
    },
    {
      id: 'sc_junhun',
      name: '《太公六韬卷》',
      short: '六韬卷',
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
      desc: '【铁血军魂】羁绊 Lv +1（起手 +65 底分, +2.8 倍率）'
    },
    {
      id: 'sc_role',
      name: '《百战奇略》',
      short: '百战奇略',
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
      desc: '【猛将 / 谋圣 / 奇袭】定位羁绊全员 Lv +1（起手 +50 底分, +2.2 倍率）'
    },
    {
      id: 'sc_destiny',
      name: '《九州封神榜》',
      short: '封神榜',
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
      desc: '全华夏阵营与真神羁绊全员 Lv +1（起手 +100 底分, +4.0 倍率）！'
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

  /* ==================== 6. 12件传世信物 RELICS（小丑槽 Joker · 顶栏5槽 · 左加右乘 · 契约 2.7） ==================== */
  const RELICS = [
    {
      id: 'j01_taoyuan',
      name: '桃园结义盏',
      short: '桃园盏',
      tag: '三国齐心',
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
      desc: '每有 1 位【三国】上阵 +3.5 倍率（满 3 三国再 +70 底分）'
    },
    {
      id: 'j02_pojun',
      name: '破釜沉舟鼎',
      short: '破釜鼎',
      tag: '楚汉狂澜',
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
      desc: '每有 1 位【楚汉】上阵 +3.5 倍率（每耗 1 拍再 +2.0 倍率）'
    },
    {
      id: 'j03_hubao',
      name: '玄甲虎贲符',
      short: '虎贲符',
      tag: '军魂猛锐',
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
      desc: '每有 1 位【军魂】或【猛将】上阵 +35 底分 & +2.5 倍率'
    },
    {
      id: 'j04_jinnang',
      name: '卧龙锦囊',
      short: '卧龙囊',
      tag: '谋圣扩窗',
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
      desc: '每有 1 位【谋圣】上阵，巧劲窗扩宽 25% 且 +4.5 倍率'
    },
    {
      id: 'j05_langqi',
      name: '冠军狼头旗',
      short: '狼头旗',
      tag: '奇袭奔雷',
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
      desc: '每有 1 位【奇袭】上阵，掀卡回 +0.3格气 且 +4.0 倍率'
    },
    {
      id: 'j06_abacus',
      name: '沈婆婆算盘',
      short: '老算盘',
      tag: '彩池生威',
      rarity: '精良',
      price: 18,
      priceText: '1元8毛',
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFC857',
      effect: { potMaoStep: 5, addMultPerStep: 2.5, maxAddMult: 65.0 },
      desc: '未揣兜的连胜彩池每有 5毛 转化为 +2.5 倍率（上限 +65）'
    },
    {
      id: 'j07_beads',
      name: '鲁班铁算珠',
      short: '铁算珠',
      tag: '底分化倍',
      rarity: '稀有',
      price: 22,
      priceText: '2元2毛',
      unlockAct: 2,
      kind: 'add',
      iconIdx: 0,
      color: '#FFB830',
      effect: { chipsPerChunk: 120, addMultPerChunk: 3.0 },
      desc: '结算到本槽时，当前累计每满 120 底分 自动转 +3.0 倍率'
    },
    {
      id: 'j08_dongfeng',
      name: '赤壁东风令',
      short: '东风令',
      tag: '三国连乘',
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
      desc: '激活【三国 ≥2】独立乘 ×1.95（【三国 ≥3】且掀翻翘边卡飙至 ×2.65）！'
    },
    {
      id: 'j09_beishui',
      name: '兵仙背水印',
      short: '背水印',
      tag: '楚汉绝杀',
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
      desc: '激活【楚汉 ≥2】独立乘 ×1.95（剩 ≤2 拍或豪赌局飙至 ×2.75）！'
    },
    {
      id: 'j10_jingu',
      name: '武穆破阵鼓',
      short: '破阵鼓',
      tag: '军魂破阵',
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
      desc: '激活【军魂 ≥2】或【猛将 ≥3】独立乘 ×2.25！'
    },
    {
      id: 'j11_yuxi',
      name: '传国玉玺角',
      short: '传国玺',
      tag: '兵书叠乘',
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
      desc: '主羁绊每有 1 级（Lv），独立乘 ×(1.25 + 0.35 × Lv)（Lv.5 高达 ×3.00）！'
    },
    {
      id: 'j12_jiuzhou',
      name: '镇国九州鼎',
      short: '九州鼎',
      tag: '双羁神威',
      rarity: '传世',
      price: 40,
      priceText: '4元',
      unlockAct: 3,
      kind: 'xmult',
      iconIdx: 5,
      color: '#FFE680',
      artSrc: 'assets/relic-yuxi.webp',
      xMult: 2.50,
      effect: { hunterDurationSec: 12.0, dualBondXMult: 2.50 },
      desc: '10秒猎人延至 12秒；且同时激活「阵营 + 定位」双羁绊时独立乘 ×2.50！'
    }
  ];

  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));
  // 完整保留 v6 / v5 旧信物 ID 非枚举兼容映射（防旧存档/测试脚本 undefined，且保持 Object.keys(RELIC_MAP).length === 12）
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

  /* ==================== 7. 4组名将灵宝 / 神话典故共鸣 ==================== */
  const MYTH_RESONANCES = [
    {
      id: 'res_chitu',
      name: '人中吕布 · 千里单骑',
      label: '【人中吕布 · 千里单骑】',
      treasureId: 'h19_chitu',
      partnerIds: ['h14_guanyu', 'h18_lvbu', 'h27_zhaoyun'],
      pairs: [['h19_chitu', 'h14_guanyu'], ['h19_chitu', 'h18_lvbu'], ['h19_chitu', 'h27_zhaoyun']],
      xMult: 2.20,
      color: '#FF5533',
      desc: '胭脂赤兔与关羽/赵云/吕布留场扫过或猎人同席，独立乘 ×2.20'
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
      desc: '翠云芭蕉扇与诸葛亮或孙悟空留场扫过 / 猎人同席，独立乘 ×2.20'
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
      desc: '乾坤风火轮与哪吒留场扫过 / 猎人同席，独立乘 ×2.40'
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
      desc: '兜率八卦炉与孙悟空留场扫过 / 猎人同席，独立乘 ×2.50'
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

  /* ==================== 8. 30张黄金卡池（10凡兽 + 12历史人杰 + 4传世灵宝 + 4国运真神 · 契约 2.4） ==================== */
  function makeDisguisedCard(cfg) {
    const trueGradeObj = GRADE_MAP[cfg.grade] || GRADE_MAP.HR;
    const fakeGradeObj = GRADE_MAP[cfg.fakeGrade] || GRADE_MAP.N;
    const benchAssist = cfg.benchAssist || { addChips: 0, addMult: 0, xMult: 1.0, desc: '' };
    const assistDesc = cfg.assistDesc || (benchAssist.desc ? `助阵：${benchAssist.desc}` : '');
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
    // -------------------- A. 第一层：山野凡兽卡（10张 · b01~b09, b12 · 表里一致） --------------------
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
      flavor: '街头盲包最常见的轻薄风雀，顺着翘边一拱就进风。',
      perk: '拱掌进风口宽20%，风吹翘边 +12 底劲',
      assistDesc: '助阵：+4底劲',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '+4底劲' },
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
      flavor: '壳纹厚实的入门岩龟硬卡，扣角一撬就能拱起厚卡缝隙。',
      perk: '扣角撬厚卡额外多翘 +6°',
      assistDesc: '助阵：+4底劲',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '+4底劲' },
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
      flavor: '亮面覆膜水蛙卡，滑进井盖积水洼反而窜得更快。',
      perk: '滑进水洼初速 +25%，带水电破膜',
      assistDesc: '助阵：+4底劲',
      benchAssist: { addChips: 4, addMult: 0, xMult: 1.0, desc: '+4底劲' },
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
      flavor: '发小阿满最得意的青铜主力卡，身披重铁砸在井盖哐哐作响。',
      perk: '撞翻敌卡顺带震翘邻卡 +10°',
      assistDesc: '助阵：+6底劲',
      benchAssist: { addChips: 6, addMult: 0, xMult: 1.0, desc: '+6底劲' },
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
      flavor: '尾尖跳动火星的青铜灵狐，擦过油斑立刻炸开一圈火浪。',
      perk: '擦过油斑引爆小火圈 +15 底劲',
      assistDesc: '助阵：+10底劲 +0.8倍率',
      benchAssist: { addChips: 10, addMult: 0.8, xMult: 1.0, desc: '+10底劲 +0.8倍率' },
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
      flavor: '羽翼带电的覆膜角鹰，落进水洼劈啪拉出十字电弧。',
      perk: '落水激起电弧，洼内湿卡微翘 +12°',
      assistDesc: '助阵：+10底劲 +0.8倍率',
      benchAssist: { addChips: 10, addMult: 0.8, xMult: 1.0, desc: '+10底劲 +0.8倍率' },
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
      flavor: '街区牌手追捧的白银疾风巨狼，旋风尾流能连带掀松整排卡。',
      perk: '每掀翻1张翘边卡，尾流吹翘邻卡 +1.5 倍率',
      assistDesc: '助阵：+18底劲 +1.5倍率',
      benchAssist: { addChips: 18, addMult: 1.5, xMult: 1.0, desc: '+18底劲 +1.5倍率' },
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
      flavor: '浑身滚烫熔岩裂纹的白银重猿，留场就像一颗随时引爆的火雷。',
      perk: '飞卡留场燃火圈，下拍扫过触发油爆 +2.0 倍率',
      assistDesc: '助阵：+20底劲 +1.5倍率',
      benchAssist: { addChips: 20, addMult: 1.5, xMult: 1.0, desc: '+20底劲 +1.5倍率' },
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
      flavor: '高压紫电缠绕的白银飞龙，专克死死吸住桌面的覆膜卡阵。',
      perk: '对覆膜卡破防 ×1.35，每电1张湿卡 +20 底劲',
      assistDesc: '助阵：+18底劲 +1.6倍率',
      benchAssist: { addChips: 18, addMult: 1.6, xMult: 1.0, desc: '+18底劲 +1.6倍率' },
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
      flavor: '省城豪门世家最引以为傲的看脸门面卡，金鬃重甲威风凛凛。',
      perk: '世家看脸门面卡；正面重撞额外 +50 底劲',
      assistDesc: '助阵：+35底劲 +2.0倍率 ×1.15',
      benchAssist: { addChips: 35, addMult: 2.0, xMult: 1.15, desc: '+35底劲 +2.0倍率 ×1.15' },
      physSpec: { heavyHitChips: 50 }
    },

    // -------------------- B1. 华夏历史人杰 · 【三国群雄】（4张 · ⑤HR=135 / ⑥UR=220） --------------------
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
      faction: 'sanguo',
      role: 'strategist',
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h13.webp',
      motif: 'zhuge',
      trueCallQuote: '「不呼真名不显圣——汉丞相·卧龙诸葛亮，借东风！」',
      perk: '【借东风】拱掌扇面+40%，掀翘边+2倍率；助阵：+4.0倍率（掀翘+2/张）',
      assistDesc: '助阵：+4倍率/掀翘+2',
      benchAssist: {
        addChips: 0,
        addMult: 4.0,
        xMult: 1.0,
        perCurlFlipAddMult: 2.0,
        desc: '+4.0倍率（掀翘边额外+2.0/张）'
      },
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
      faction: 'sanguo',
      role: 'vanguard',
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h14.webp',
      motif: 'guanyu',
      trueCallQuote: '「谁是杂兵——汉寿亭侯·关云长，拖刀斩！」',
      perk: '【拖刀斩】巧劲斜切刀气破防×1.6，秒掀首张翘边卡；助阵：+35底劲（掀卡×1.30）',
      assistDesc: '助阵：+35底劲/掀卡×1.30',
      benchAssist: {
        addChips: 35,
        addMult: 0,
        xMult: 1.0,
        onFlipXMult: 1.30,
        desc: '+35底劲（掀翻敌卡赋予×1.30）'
      },
      physSpec: { skillId: 'drag_blade', perfectSliceBreakMult: 1.60, instantFlipFirstCurl: true, addMultOnFirstFlip: 2.0 }
    }),
    makeDisguisedCard({
      id: 'h27_zhaoyun',
      fakeName: '白袍小将',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着银甲蒙尘、单骑怀护幼主的白袍年轻小将，被鉴卡师当成溃阵散卒标为 N 级废画。',
      name: '赵云',
      trueTitle: '常山龙胆·赵云',
      epithet: '七进七出 · 常山龙胆',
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
      trueCallQuote: '「七进七出浑身是胆——常山赵子龙，破围！」',
      perk: '【七进七出】斜切/拱掌穿透无损连掀；助阵：+30底劲 & +3.0倍率（撞回+0.4气）',
      assistDesc: '助阵：+30底劲 +3倍率/回气',
      benchAssist: {
        addChips: 30,
        addMult: 3.0,
        xMult: 1.0,
        qiOnHit: 0.4,
        minHitsForQi: 1,
        desc: '+30底劲 & +3.0倍率（碰撞回+0.4气）'
      },
      physSpec: { skillId: 'seven_in_out', noCollisionSlow: true, sliceSpeedBonus: 0.25, cupArcBonus: 0.20, qiOnHit: 0.4 }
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
      faction: 'sanguo',
      role: 'vanguard',
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h18.webp',
      motif: 'lvbu',
      trueCallQuote: '「人中吕布，方天画戟——飞将·吕布，横扫千军！」',
      perk: '【辕门画戟】横扫半径+35%，连撞×1.60；助阵：×1.50（主拍三国/猛将升至×1.68）',
      assistDesc: '助阵：×1.50（三国/猛×1.68）',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.50,
        matchStrikerFactions: ['sanguo'],
        matchStrikerRoles: ['vanguard'],
        matchedXMult: 1.68,
        desc: '独立乘×1.50（出战三国/猛将升至×1.68）'
      },
      physSpec: { skillId: 'halberd_sweep', sweepRadiusBonus: 0.35, minCollisionsForXMult: 2, xMultOnCollisions: 1.60 }
    }),

    // -------------------- B2. 华夏历史人杰 · 【楚汉风云】（4张 · ⑤HR=135 / ⑥UR=220） --------------------
    makeDisguisedCard({
      id: 'h28_zhangliang',
      fakeName: '拾履书生',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着桥下躬身替老叟拾鞋的青衫书生，不见刀剑威势，被小卖部归入最底档 N 级废纸。',
      name: '张良',
      trueTitle: '谋圣·张良',
      epithet: '运筹帷幄 · 留侯',
      grade: 'HR',
      chips: 135,
      faction: 'chuhan',
      role: 'strategist',
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h28.webp',
      motif: 'zhangliang',
      trueCallQuote: '「运筹帷幄决胜千里——留侯·张子房，落子！」',
      perk: '【运筹帷幄】巧劲黄金窗扩宽30%；助阵：+4.5倍率（完美巧劲再+3.5倍率）',
      assistDesc: '助阵：+4.5倍率/巧劲+3.5',
      benchAssist: {
        addChips: 0,
        addMult: 4.5,
        xMult: 1.0,
        perfectTimingAddMult: 3.5,
        sweetWindowExpand: 0.15,
        desc: '+4.5倍率（完美巧劲再+3.5倍率）'
      },
      physSpec: { skillId: 'strategem_master', sweetWindowExpand: 0.30, perfectTimingAddMult: 3.5 }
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
      faction: 'chuhan',
      role: 'raider',
      school: 'volt',
      secondarySchool: 'wind',
      tags: ['volt', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h15.webp',
      motif: 'huo',
      trueCallQuote: '「匈奴未灭何以家为——冠军侯·霍去病，破阵！」',
      perk: '【封狼居胥】突袭连撞不减速，掀卡回+0.5气；助阵：+35底劲 +3.0倍率 & 掀卡回0.3气',
      assistDesc: '助阵：+35底劲 +3倍率/回气',
      benchAssist: {
        addChips: 35,
        addMult: 3.0,
        xMult: 1.0,
        qiPerFlip: 0.3,
        desc: '+35底劲 & +3.0倍率（每掀1张回+0.3气）'
      },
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
      faction: 'chuhan',
      role: 'strategist',
      school: 'wind',
      secondarySchool: 'iron',
      tags: ['wind', 'iron'],
      mat: 'thin',
      artSrc: 'assets/cards/h16.webp',
      motif: 'hanxin',
      trueCallQuote: '「忍胯下之辱成国士无双——兵仙·韩信，背水一战！」',
      perk: '【背水多多益善】已耗每拍+2.5倍率，少拍×1.50；助阵：每耗1拍+3.0倍率 & ×1.48',
      assistDesc: '助阵：耗拍+3倍率/拍 & ×1.48',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.48,
        perShotUsedAddMult: 3.0,
        desc: '已耗每1拍+3.0倍率且独立乘×1.48'
      },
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
      faction: 'chuhan',
      role: 'vanguard',
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h17.webp',
      motif: 'xiangyu',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王·项羽！」',
      perk: '【破釜沉舟】无视厚卡叠压，掀阵眼×1.65；助阵：+50底劲 & ×1.55（掀厚/阵眼×1.75）',
      assistDesc: '助阵：+50底劲 ×1.55（破厚×1.75）',
      benchAssist: {
        addChips: 50,
        addMult: 0,
        xMult: 1.55,
        onThickOrBossFlipXMult: 1.75,
        desc: '+50底劲且独立乘×1.55（掀厚卡/阵眼升至×1.75）'
      },
      physSpec: { skillId: 'overlord_smash', ignoreThickStackResist: true, xMultOnBossCardFlip: 1.65 }
    }),

    // -------------------- B3. 华夏历史人杰 · 【铁血军魂】（4张 · ⑤HR=135 / ⑥UR=220） --------------------
    makeDisguisedCard({
      id: 'h29_mulan',
      fakeName: '织布女郎',
      fakeGrade: 'N',
      fakeChips: 20,
      fakeHint: '画着木窗前当户织布的素衣少女，不见铁甲寒光，被卡店随手塞进 N 级杂画堆。',
      name: '花木兰',
      trueTitle: '巾帼将军·花木兰',
      epithet: '万里戎机 · 巾帼将军',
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
      trueCallQuote: '「万里赴戎机，关山度若飞——巾帼·花木兰！」',
      perk: '【朔气金柝】切换与上拍不同手法时倍率暴增+4.5；助阵：+30底劲 & +4.0倍率',
      assistDesc: '助阵：+30底劲 +4.0倍率',
      benchAssist: {
        addChips: 30,
        addMult: 4.0,
        xMult: 1.0,
        desc: '+30底劲 & +4.0倍率'
      },
      physSpec: { skillId: 'mulan_shift', switchStyleAddMult: 4.5, switchStyleXMult: 1.28 }
    }),
    makeDisguisedCard({
      id: 'h30_qinqiong',
      fakeName: '卖马病客',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着客店外牵黄骠瘦马叹息的落魄旅人，腰间布裹铁条无人识得是护国金装双锏。',
      name: '秦琼',
      trueTitle: '门神双锏·秦琼',
      epithet: '金锏镇邪 · 护国公',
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
      trueCallQuote: '「金锏破甲雷霆万钧——护国公·秦叔宝！」',
      perk: '【撒手金锏】重砸附带紫雷震翘+12°并破膜吸力；助阵：+45底劲 & +3.0倍率',
      assistDesc: '助阵：+45底劲 +3.0倍率',
      benchAssist: {
        addChips: 45,
        addMult: 3.0,
        xMult: 1.0,
        desc: '+45底劲 & +3.0倍率'
      },
      physSpec: { skillId: 'golden_mace', slamVoltShockDeg: 12, breakFilmOnSlam: true }
    }),
    makeDisguisedCard({
      id: 'h31_baiqi',
      fakeName: '披麻戍卒',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着荒原残垣旁披麻抱剑的冷面老卒，煞气内敛无光焰，被误判为普通 R 卡。',
      name: '白起',
      trueTitle: '武安人屠·白起',
      epithet: '长平杀神 · 武安君',
      grade: 'UR',
      chips: 220,
      faction: 'junhun',
      role: 'vanguard',
      school: 'iron',
      tags: ['iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h31.webp',
      motif: 'baiqi',
      trueCallQuote: '「长平铁血百万伏尸——大秦武安君·白起！」',
      perk: '【长平杀阵】单拍掀翻越多乘区越狠；助阵：每掀翻1张+35底劲 & ×1.55',
      assistDesc: '助阵：每掀+35底劲 & ×1.55',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.55,
        perFlipAddChips: 35,
        desc: '每掀1张敌卡+35底劲且独立乘×1.55'
      },
      physSpec: { skillId: 'changping_slaughter', perFlipExtraXMult: 0.25, flipShockDeg: 12 }
    }),
    makeDisguisedCard({
      id: 'h32_yuefei',
      fakeName: '刺字布衣',
      fakeGrade: 'R',
      fakeChips: 35,
      fakeHint: '画着油灯下袒背受母刺字的布衣青年，脊背四字被旧墨晕染，无人知其撼山军魂。',
      name: '岳飞',
      trueTitle: '武穆元帅·岳飞',
      epithet: '精忠报国 · 武穆王',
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
      trueCallQuote: '「撼山易，撼岳家军难——武穆王·岳鹏举，还我河山！」',
      perk: '【还我河山】无视一切护卫叠压直取阵眼；助阵：同阵营每1人+3.0倍率 & ×1.55',
      assistDesc: '助阵：同阵营+3倍率/人 & ×1.55',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.55,
        perPrimaryFactionMemberAddMult: 3.0,
        desc: '同阵营每1人+3.0倍率且独立乘×1.55'
      },
      physSpec: { skillId: 'reclaim_rivers', ignoreGuardStack: true, ignoreThickStackResist: true, xMultOnGuardBreak: 1.55 }
    }),

    // -------------------- C. 第三层：传世神兵与仙家灵宝卡（4张 · h19~h22 · ⑦MR=320） --------------------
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
      faction: 'sanguo',
      role: 'treasure',
      isRelicWild: false,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h19.webp',
      motif: 'chitu',
      trueCallQuote: '「日行千里渡水登山——神驹·胭脂赤兔！」',
      perk: '【千里奔袭】极速冲刺留场跳板（共鸣×2.20）；助阵：×1.70（配三国猛将×2.10）',
      assistDesc: '助阵：×1.70（三国猛×2.10）',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.70,
        matchStrikerFactionAndRole: { faction: 'sanguo', role: 'vanguard' },
        matchedXMult: 2.10,
        desc: '独立乘×1.70（主拍三国猛将升至×2.10）'
      },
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
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'wind',
      tags: ['wind'],
      mat: 'thin',
      artSrc: 'assets/cards/h20.webp',
      motif: 'bajiao',
      trueCallQuote: '「一扇熄火二扇生风——翠云山·芭蕉宝扇！」',
      perk: '【太阴狂飙】百搭助历史阵营+1人，全场敌卡翘角翻倍；助阵：+6.0倍率 & ×1.65',
      assistDesc: '助阵：+6.0倍率 & ×1.65',
      benchAssist: {
        addChips: 0,
        addMult: 6.0,
        xMult: 1.65,
        desc: '+6.0倍率 & 独立乘×1.65'
      },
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
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'fire',
      tags: ['fire'],
      mat: 'film',
      artSrc: 'assets/cards/h21.webp',
      motif: 'fenghuo',
      trueCallQuote: '「踏风生焰万里一瞬——乾坤·风火双轮！」',
      perk: '【火径燎原】百搭助历史阵营+1人，滑行铺爆燃火油径；助阵：+60底劲 & ×1.70',
      assistDesc: '助阵：+60底劲 & ×1.70',
      benchAssist: {
        addChips: 60,
        addMult: 0,
        xMult: 1.70,
        desc: '+60底劲 & 独立乘×1.70'
      },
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
      faction: 'wild',
      role: 'treasure',
      isRelicWild: true,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h22.webp',
      motif: 'bagua',
      trueCallQuote: '「乾坤坎离炼尽真金——兜率宫·八卦炼丹炉！」',
      perk: '【六丁神火】百搭助历史阵营+1人，留场火油倍率翻倍；助阵：火/铁反应+5倍率 & ×1.75',
      assistDesc: '助阵：火/铁+5倍率 & ×1.75',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 1.75,
        onFireOrIronReactAddMult: 5.0,
        reactSchools: ['fire', 'iron'],
        reactAddMult: 5.0,
        desc: '火/铁反应+5.0倍率 & 独立乘×1.75'
      },
      physSpec: { skillId: 'bagua_furnace', stayDoubleFireOilMult: true, resonanceId: 'res_bagua', resonanceXMult: 2.50 }
    }),

    // -------------------- D. 第四层：华夏深层神话真神卡（4张 · h23~h26 · 唯一 ⑧SSR=650 · 神佑大夏百搭） --------------------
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
      faction: 'shenming',
      role: 'vanguard',
      isWildFaction: true,
      school: 'fire',
      secondarySchool: 'iron',
      tags: ['fire', 'iron'],
      mat: 'thick',
      artSrc: 'assets/cards/h23.webp',
      motif: 'wukong',
      trueCallQuote: '「谁说大夏无神——花果山齐天大圣·孙悟空，踏碎凌霄！」',
      perk: '【法天象地】神佑大夏百搭统帅；分金毫追砸邻卡×1.40；助阵：+120底劲 & ×2.10',
      assistDesc: '助阵：+120底劲 & ×2.10',
      benchAssist: {
        addChips: 120,
        addMult: 0,
        xMult: 2.10,
        desc: '+120底劲 & 独立乘×2.10'
      },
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
      faction: 'shenming',
      role: 'raider',
      isWildFaction: true,
      school: 'fire',
      secondarySchool: 'wind',
      tags: ['fire', 'wind'],
      mat: 'film',
      artSrc: 'assets/cards/h24.webp',
      motif: 'nezha',
      trueCallQuote: '「莲花化身焚尽黑潮——三坛海会大神·哪吒！」',
      perk: '【三头六臂】神佑大夏百搭统帅；红莲二段连爆×1.45；助阵：+8.0倍率 & ×2.10',
      assistDesc: '助阵：+8.0倍率 & ×2.10',
      benchAssist: {
        addChips: 0,
        addMult: 8.0,
        xMult: 2.10,
        desc: '+8.0倍率 & 独立乘×2.10'
      },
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
      faction: 'shenming',
      role: 'raider',
      isWildFaction: true,
      school: 'volt',
      secondarySchool: 'iron',
      tags: ['volt', 'iron'],
      mat: 'film',
      artSrc: 'assets/cards/h25.webp',
      motif: 'yangjian',
      trueCallQuote: '「天眼开阖紫雷诛邪——清源妙道二郎显圣真君·杨戬！」',
      perk: '【天眼哮天】神佑大夏百搭统帅；全桌紫雷破吸偷气×1.40；助阵：回+0.8气 & ×2.05',
      assistDesc: '助阵：回+0.8气 & ×2.05',
      benchAssist: {
        addChips: 0,
        addMult: 0,
        xMult: 2.05,
        qiBonus: 0.8,
        desc: '回+0.8格气 & 独立乘×2.05'
      },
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
      faction: 'shenming',
      role: 'vanguard',
      isWildFaction: true,
      school: 'iron',
      secondarySchool: 'fire',
      tags: ['iron', 'fire'],
      mat: 'thick',
      artSrc: 'assets/cards/h26.webp',
      motif: 'xingtian',
      trueCallQuote: '「刑天舞干戚，猛志固常在——上古不屈战神·刑天！」',
      perk: '【舞干戚】神佑大夏百搭统帅；越战越狂×1.85；助阵：+150底劲 & ×2.15',
      assistDesc: '助阵：+150底劲 & ×2.15',
      benchAssist: {
        addChips: 150,
        addMult: 0,
        xMult: 2.15,
        desc: '+150底劲 & 独立乘×2.15'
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
      flavor: '鎏金重甲包裹的攻城巨犀，撞上铸铁井沿不但不减速反而借力横冲。',
      perk: '撞井沿反弹无损速度，每次撞沿 +35 底劲',
      assistDesc: '助阵：+30底劲 +1.8倍率',
      benchAssist: { addChips: 30, addMult: 1.8, xMult: 1.10, desc: '+30底劲 +1.8倍率 ×1.10' },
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
      flavor: '职业赛场热门的鎏金猛禽强卡，双翼风压能一口气卷飞多张翘边卡。',
      perk: '单拍掀翻 ≥2 张翘边卡额外 +3.0 倍率',
      assistDesc: '助阵：+25底劲 +2.2倍率',
      benchAssist: { addChips: 25, addMult: 2.2, xMult: 1.10, desc: '+25底劲 +2.2倍率 ×1.10' },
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
      2: '三国群雄 · 桃园初结',
      3: '三国群雄 · 三杰鼎立',
      4: '三国群雄 · 四虎破阵',
      5: '三国群雄 · 将星满堂'
    },
    chuhan: {
      2: '楚汉风云 · 双雄并起',
      3: '楚汉风云 · 三杰鼎立',
      4: '楚汉风云 · 四面楚歌',
      5: '楚汉风云 · 霸业千秋'
    },
    junhun: {
      2: '铁血军魂 · 双璧卫国',
      3: '铁血军魂 · 三军夺气',
      4: '铁血军魂 · 四方虎贲',
      5: '铁血军魂 · 万里长城'
    },
    beast: {
      2: '山野凡兽 · 双兽合击',
      3: '山野凡兽 · 三兽成群',
      4: '山野凡兽 · 百兽奔袭',
      5: '山野凡兽 · 万兽震山'
    },
    shenming: {
      1: '华夏诸神 · 真神显圣',
      2: '华夏诸神 · 双圣临凡',
      3: '华夏诸神 · 三界伏魔',
      4: '神州万神阵',
      5: '神州万神阵'
    }
  };

  const ROLE_HAND_TITLES = {
    vanguard: {
      2: '跨代猛将 · 双虎破军',
      3: '跨代猛将 · 三军猛虎',
      4: '跨代猛将 · 天下骁锐',
      5: '跨代猛将 · 万夫莫敌'
    },
    strategist: {
      2: '跨代谋圣 · 奇策双绝',
      3: '跨代谋圣 · 经天纬地',
      4: '跨代谋圣 · 算尽苍穹',
      5: '跨代谋圣 · 千古智囊'
    },
    raider: {
      2: '跨代奇袭 · 绝影双骑',
      3: '跨代奇袭 · 千里奔雷',
      4: '跨代奇袭 · 神兵天降',
      5: '跨代奇袭 · 电掣九州'
    },
    treasure: {
      2: '传世灵宝 · 双器共鸣',
      3: '传世灵宝 · 三宝生辉',
      4: '传世灵宝 · 万宝朝宗',
      5: '传世灵宝 · 万宝朝宗'
    }
  };

  function getCardBondTag(cardOrId, awakened = true) {
    const c = resolveCard(cardOrId);
    if (!c) return '';
    const isDis = Boolean((c.isDisguisedCard || c.isFake) && !awakened);
    if (isDis) return '无灵废画';
    if (c.isWildFaction || c.faction === 'shenming') return '真神·百搭';
    if (c.isRelicWild) return '灵宝·百搭';
    const fac = FACTIONS[c.faction] || FACTIONS.beast;
    const rl = ROLES[c.role] || ROLES.vanguard;
    const facLabel = c.faction === 'beast' ? '凡兽' : fac.short;
    return `${facLabel}·${rl.short}`;
  }

  /**
   * 供 UI 弹窗透明展示全部阵营与定位在当前兵书等级下的起手底分/倍率一览表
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
      { id: 'role', name: '兵种定位（猛将/谋圣/奇袭）', color: '#3CE8D5', level: lvs.role, physDesc: '跨阵营同定位 ≥2 人叠加定位起手底分倍率，与阵营同亮触发【文武双全】', tiers: calcRow(BOND_TIER_TABLE.role, lvs.role, [2, 3, 4, 5]) },
      { id: 'beast', name: FACTIONS.beast.name, color: FACTIONS.beast.color, level: lvs.beast, physDesc: FACTIONS.beast.physDesc, tiers: calcRow(BOND_TIER_TABLE.beast, lvs.beast, [2, 3, 4, 5]) }
    ];
  }

  /**
   * 《小丑牌》式 5 卡羁绊牌型识别器
   * 注意：未唤真名的蒙尘伪标卡在唤出真名前，只按 faction: 'none' 散卡计，绝不提前激活历史/神明大羁绊！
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

    // 1. 寻找场上人数最多的华夏历史阵营（用于 ⑧SSR【神佑大夏】百搭 & 百搭灵宝 +1）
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

    // 次级历史阵营（例如 3三国 + 2楚汉 双阵营同席）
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

    // 5. 生成牌型标题 handTypeTitle
    let handTypeTitle = '散兵游勇 · 待唤真名';
    if (godCount >= 4) {
      handTypeTitle = activeHistoryFaction
        ? `神州万神阵 · ${FACTIONS[activeHistoryFaction].short}统御`
        : '神州万神阵';
    } else if (activeHistoryFaction) {
      const baseTitle = FACTION_HAND_TITLES[activeHistoryFaction]?.[clampInt(activeHistoryCount, 2, 5)] || `${FACTIONS[activeHistoryFaction].name} · 聚义`;
      handTypeTitle = godCount >= 1 ? `${baseTitle}·神佑` : baseTitle;
    } else if (godCount >= 1) {
      handTypeTitle = FACTION_HAND_TITLES.shenming[clampInt(godCount, 1, 5)] || '华夏诸神 · 真神显圣';
    } else if (beastActiveCount >= 2) {
      handTypeTitle = FACTION_HAND_TITLES.beast[clampInt(beastActiveCount, 2, 5)] || '山野凡兽 · 百兽合击';
    } else if (activeRole && activeRoleCount >= 2) {
      handTypeTitle = ROLE_HAND_TITLES[activeRole]?.[clampInt(activeRoleCount, 2, 5)] || `${ROLES[activeRole].name} · 跨代联手`;
    } else if (parsedSlots.some((s) => s.awakened)) {
      handTypeTitle = '单骑独行 · 散阵';
    }

    // 6. 统计命中当前羁绊的槽位 activeMemberSlots（严格升序 0..4，未觉醒伪标卡绝不进入！）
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

    // 7. 构建 UI 胶囊徽章 activeBadges
    const activeBadges = [];
    if (activeHistoryFaction) {
      const fObj = FACTIONS[activeHistoryFaction];
      const lv = levels[activeHistoryFaction];
      activeBadges.push({
        id: activeHistoryFaction,
        kind: 'faction',
        label: `${fObj.short} ${activeHistoryCount} Lv.${lv}`,
        shortLabel: `${fObj.short}${activeHistoryCount}`,
        count: activeHistoryCount,
        level: lv,
        color: fObj.color,
        desc: `${fObj.name} ${activeHistoryCount}人 (Lv.${lv})：${fObj.physDesc}`
      });
    }
    if (secondaryHistoryFaction) {
      const fObj = FACTIONS[secondaryHistoryFaction];
      const lv = levels[secondaryHistoryFaction];
      activeBadges.push({
        id: secondaryHistoryFaction,
        kind: 'faction',
        label: `${fObj.short} ${secondaryHistoryCount} Lv.${lv}`,
        shortLabel: `${fObj.short}${secondaryHistoryCount}`,
        count: secondaryHistoryCount,
        level: lv,
        color: fObj.color,
        desc: `${fObj.name} ${secondaryHistoryCount}人 (Lv.${lv})：${fObj.physDesc}`
      });
    }
    if (godCount >= 1) {
      const fObj = FACTIONS.shenming;
      activeBadges.push({
        id: 'shenming',
        kind: 'faction',
        label: `真神 ${godCount} Lv.${levels.shenming}`,
        shortLabel: `神${godCount}`,
        count: godCount,
        level: levels.shenming,
        color: fObj.color,
        desc: `${fObj.name} ${godCount}位 (Lv.${levels.shenming})：${fObj.physDesc}`
      });
    }
    if (beastActiveCount >= 2) {
      const fObj = FACTIONS.beast;
      activeBadges.push({
        id: 'beast',
        kind: 'faction',
        label: `凡兽 ${beastActiveCount} Lv.${levels.beast}`,
        shortLabel: `兽${beastActiveCount}`,
        count: beastActiveCount,
        level: levels.beast,
        color: fObj.color,
        desc: `${fObj.name} ${beastActiveCount}只 (Lv.${levels.beast})`
      });
    }
    for (const rId of activeRoles) {
      const rObj = ROLES[rId];
      const rCnt = roleCounts[rId];
      activeBadges.push({
        id: rId,
        kind: 'role',
        label: `${rObj.name} ${rCnt} Lv.${levels.role}`,
        shortLabel: `${rObj.short}${rCnt}`,
        count: rCnt,
        level: levels.role,
        color: rObj.color,
        desc: `${rObj.name}定位 ${rCnt}人 (Lv.${levels.role})`
      });
    }
    if (isDualBond) {
      activeBadges.push({
        id: 'dual_bond',
        kind: 'dual',
        label: '文武双全',
        shortLabel: '双羁',
        count: 2,
        level: primaryLevel,
        color: '#FFE066',
        desc: '同时激活阵营 + 定位双羁绊！触发镇国九州鼎 ×2.50 与双羁加成'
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

  /* ==================== 11. 双态底劲与面板信息计算（getCardStats & displayInfo） ==================== */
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
      const noneFac = FACTIONS.none;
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
        faction: 'none',
        factionObj: noneFac,
        factionShort: noneFac.short,
        factionColor: noneFac.color,
        role: null,
        roleObj: null,
        roleShort: '',
        bondTag: '无灵废画',
        assistDesc: '唤出真名解锁阵营羁绊与在席助阵',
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
        unlockLabel: '唤出真名即可震碎假标',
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
      epithet: c.epithet || `${gr.rankTag} · ${gr.title}`,
      tag: `${gr.rankTag} ${gr.title}`,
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
    g.rotate(-0.26);
    g.globalAlpha = 0.84;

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

    g.font = `900 15.5px ${serifFonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#9e2018';
    g.fillText('无灵废画', 0, 1);
    g.restore();
  }

  function drawCrookedFakeSticker(g, rankTag) {
    g.save();
    g.translate(33, 24);
    g.rotate(-0.13);

    g.fillStyle = 'rgba(15, 12, 8, 0.48)';
    poly(g, [[-27, -15], [29, -15], [26, 17], [-28, 15]], 'rgba(15, 12, 8, 0.48)');

    poly(g, [[-28, -16], [27, -16], [27, 9], [19, 16], [-28, 15]], '#dfd3b6', '#5e5343', 1.8);
    poly(g, [[19, 16], [27, 9], [18, 8]], '#b8aa8c', '#5e5343', 1.2);

    strokeText(g, rankTag, -1, 0, 19.5, '#2b241d', '#efe6cf', 1.5);
    g.restore();
  }

  /**
   * 渲染高清 320×448 P5 × 国潮双态卡面（已觉醒态附带清晰的 阵营·定位角标，零像素回读）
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
      ? 'BACK_V7_P5_BONDS'
      : `v7_${c.id}_aw${awakened ? 1 : 0}_a${showAnomaly ? 1 : 0}_bp${bonusPower}${modObj ? `_m${modObj.id}` : ''}${scarInfo.cacheTag}`;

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
    const matObj = MATERIALS[normalizeMaterial(c.mat)] || MATERIALS.thin;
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

      drawBrokenCinnabarSeal(g, 122, 168);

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

    // 3.5 已觉醒态 / 凡兽态专属：【阵营·定位】P5 刀锋角标（如 三国·谋 / 楚汉·猛 / 军魂·奇 / 真神·百搭）
    if (!isDisguised && info.bondTag) {
      const facCol = info.factionColor || '#FFD447';
      const isGodTag = gr.id === 'SSR' || c.isWildFaction;
      const tagW = info.bondTag.length >= 5 ? 92 : 78;
      const yL = 210.5;
      const yR = yL - tagW * 0.0645;
      const tagH = 20;
      const fillCol = isGodTag ? 'rgba(128, 6, 14, 0.96)' : 'rgba(11, 11, 16, 0.94)';
      const edgeCol = isGodTag ? '#FFD447' : facCol;

      poly(
        g,
        [[7, yL - tagH], [7 + tagW, yR - tagH], [7 + tagW - 5, yR], [7, yL]],
        fillCol,
        edgeCol,
        1.6
      );
      poly(
        g,
        [[7, yL - tagH], [12.5, yL - tagH - 0.35], [12.5, yL - 0.35], [7, yL]],
        edgeCol
      );
      g.save();
      g.translate(10 + tagW * 0.48, (yL + yR) * 0.5 - tagH * 0.48);
      g.rotate(-0.0645);
      strokeText(
        g,
        info.bondTag,
        0,
        0,
        info.bondTag.length >= 5 ? 11.4 : 12.4,
        isGodTag ? '#FFF2A6' : '#FAF6EE',
        '#08060A',
        2.6
      );
      g.restore();
    }

    // 4. 历战金棱边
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

    // 5. 左上角：歪斜假标贴纸 vs P5 刀锋高阶位格牌
    if (isDisguised) {
      drawCrookedFakeSticker(g, gr.rankTag);
    } else {
      const rankLbl = gr.rankTag;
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

    // 6. 右上角：4流派刀锋燕尾旗
    poly(
      g,
      [[155, 5], [194, 5], [194, 46], [174.5, 39], [155, 46]],
      isDisguised ? '#38322a' : '#0B0B0F',
      isDisguised ? '#8c806c' : sch.color,
      1.8
    );
    poly(g, [[157, 7], [192, 7], [192, 12], [157, 12]], isDisguised ? '#786d5c' : sch.color);
    strokeText(g, sch.key, 174.5, 26, 19, isDisguised ? '#dfd5c0' : '#FAF6EE', '#0B0B0F', 2.6);

    // 7. 右侧材质角标
    if (matObj.tag) {
      poly(g, [[163, 50], [194, 50], [194, 69], [158, 69]], 'rgba(11,11,15,0.92)', isDisguised ? '#9e927d' : matObj.color, 1.5);
      poly(g, [[190.5, 51], [193, 51], [193, 68], [190.5, 68]], isDisguised ? '#9e927d' : matObj.color);
      strokeText(g, matObj.tag, 175.5, 59.8, 11.5, isDisguised ? '#e0d6c2' : matObj.color, '#0B0B0F', 2.2);
    }

    // 8. 左上改卡贴纸角标
    if (modObj) {
      poly(g, [[6, 44], [56, 44], [49, 63], [6, 63]], 'rgba(11,11,15,0.94)', modObj.color, 1.6);
      strokeText(g, modObj.short, 28.5, 53.6, 11.5, modObj.color, '#0B0B0F', 2.2);
    }

    // 9. 永久实绩战痕星标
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

    // 10. 尊号副标 + 华夏真名/俗名大字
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

    // 11. 底部唯一高贵底劲铭牌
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
