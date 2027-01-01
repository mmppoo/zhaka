/* 《这卡我炸定了》v4.3.0 · 世界地图、成长节奏、分幕破壳硬锁与透明叠卡升星状态机
 * 升级亮点：
 * - 分幕锁死伪标破壳上限（0→1 SR 第一幕共鸣60 / 1→2 UR 第二幕共鸣100 / 2→3 SSR 锁定于国运之战）
 * - 透明叠卡升星系统（1★→2★ 需 2 碎片 ×1.32，2★→3★ 需 3 碎片 ×1.72）
 * - 适配 4 精简流派（wind/fire/volt/iron）、3 物理材质（thin/thick/film）与 4 手工改卡
 * - 全量文案大瘦身（1 句话 14~22 字以内，彻底告别说明书腔调）
 * - 存档升级 zk.v43.neon.save，自动平滑迁移 zk.v42.neon.save
 */
(function (host) {
  'use strict';

  const SAVE_KEY = 'zk.v43.neon.save';
  const LEGACY_SAVE_KEYS = ['zk.v42.neon.save'];
  const SAVE_VERSION = 3;
  const POT_MULTIPLIERS = [1.0, 1.8, 2.8, 4.0];

  // 伪标实战共鸣门槛：0→1阶(SR) 需 60，1→2阶(UR) 需 100，2→3阶(SSR) 锁定于国运天外擂
  const RESONANCE_TARGETS = [60, 100, 150];

  // 叠卡升星配置（1★ → 2★ 需 2 张同名碎片，2★ → 3★ 需 3 张同名碎片，满级 3★）
  const STAR_MAX = 3;
  const STAR_NEED = [0, 2, 3];
  const STAR_MULT = [1.0, 1.0, 1.32, 1.72];

  // 精简流派与改卡旧 ID 平滑别名映射
  const SCHOOL_ALIAS_MAP = {
    wind: 'wind',
    fire: 'fire',
    volt: 'volt',
    iron: 'iron',
    ember: 'fire',
    impact: 'iron',
    heavy: 'iron',
    echo: 'iron'
  };

  const MOD_ALIAS_MAP = {
    swallow_fold: 'swallow_fold',
    kerosene_coat: 'kerosene_coat',
    copper_wire: 'copper_wire',
    iron_plate: 'iron_plate',
    talc_powder: 'swallow_fold',
    bounce_glue: 'iron_plate'
  };

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /* ==================== 兜底 4 精简手工改卡 & 6 街区法宝（优先读取 V4Cards） ==================== */
  const FALLBACK_MODS = [
    {
      id: 'swallow_fold',
      name: '折燕尾',
      short: '燕尾',
      tag: '风',
      school: 'wind',
      color: '#59e7d4',
      addTags: ['wind'],
      phys: { gapBonus: 6, reachMult: 1.15, dmgMult: 1.30 },
      desc: '翘边风口伤害 +30%，进风范围扩大。'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油',
      short: '煤油',
      tag: '火',
      school: 'fire',
      color: '#ff6e42',
      addTags: ['oil', 'fire'],
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25, dmgMult: 1.20 },
      desc: '命中留油引爆气浪，力道 +20%。'
    },
    {
      id: 'copper_wire',
      name: '绕铜丝',
      short: '铜丝',
      tag: '雷',
      school: 'volt',
      color: '#cba3ff',
      addTags: ['volt'],
      phys: { conductVolt: true, wetMult: 1.30, curlBonus: 6, dmgMult: 1.20 },
      desc: '遇水洼感电全翘，力道 +20%。'
    },
    {
      id: 'iron_plate',
      name: '贴铁片',
      short: '贴铁',
      tag: '铁',
      school: 'iron',
      color: '#ffba49',
      addTags: ['iron'],
      phys: { massMult: 1.55, impactMult: 1.35, pryBonus: 5, dmgMult: 1.35 },
      desc: '砸击与撞卡力道 +35%，撬边更狠。'
    }
  ];

  const FALLBACK_RELICS = [
    {
      id: 'old_magnet',
      name: '旧磁铁',
      tag: '破厚重击',
      color: '#ff9452',
      tile: 4,
      desc: '对厚卡伤害 ×1.32，撞卡传力 +25%。'
    },
    {
      id: 'marble_jar',
      name: '弹珠罐',
      tag: '弹珠连撞',
      color: '#5be8db',
      tile: 5,
      desc: '撞卡与撞沿伤害 ×1.55，滑行加速。'
    },
    {
      id: 'jade_gourd',
      name: '青玉葫芦',
      tag: '回旋尾流',
      color: '#78f5a3',
      tile: 6,
      desc: '尾流伤害 ×1.35，伪标实战共鸣更快。'
    },
    {
      id: 'iron_beads',
      name: '铁念珠',
      tag: '重震连环',
      color: '#ffca44',
      tile: 3,
      desc: '翻掉厚卡或阵眼，全场震波再翘 10°。'
    },
    {
      id: 'folding_fan',
      name: '折扇',
      tag: '巧劲扩窗',
      color: '#ffdf6b',
      tile: 7,
      desc: '巧劲窗口大幅加宽，风系伤害 ×1.22。'
    },
    {
      id: 'chalk_dust',
      name: '粉笔灰',
      tag: '防滑巧劲',
      color: '#d8e9ff',
      tile: 8,
      desc: '出拍撬角 +5°，巧劲暴击再 +0.20×。'
    }
  ];

  function normalizeSchool(schoolId) {
    if (!schoolId) return 'wind';
    return SCHOOL_ALIAS_MAP[schoolId] || schoolId;
  }

  function normalizeModId(modId) {
    if (!modId) return null;
    if (host.V4Cards?.MOD_MAP?.[modId]) {
      const m = host.V4Cards.MOD_MAP[modId];
      return m.id || modId;
    }
    return MOD_ALIAS_MAP[modId] || modId;
  }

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

  function getModList() {
    const raw = normalizeList(host.V4Cards && host.V4Cards.MODS, FALLBACK_MODS);
    const seen = new Set();
    const out = [];
    for (const m of raw) {
      if (!m || !m.id || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
    }
    return out.length ? out : FALLBACK_MODS;
  }

  function getRelicList() {
    return normalizeList(host.V4Cards && host.V4Cards.RELICS, FALLBACK_RELICS);
  }

  function getModById(modId) {
    if (!modId) return null;
    const canon = normalizeModId(modId);
    return (
      getModList().find((m) => m.id === canon) ||
      getModList().find((m) => m.id === modId) ||
      FALLBACK_MODS.find((m) => m.id === canon) ||
      null
    );
  }

  function getRelicById(relicId) {
    if (!relicId) return null;
    return getRelicList().find((r) => r.id === relicId) || FALLBACK_RELICS.find((r) => r.id === relicId) || null;
  }

  function safeCardId(preferredId, fallbackId = 'n_bear') {
    const map = host.V4Cards && host.V4Cards.CARD_MAP;
    if (!map) return preferredId;
    if (map[preferredId]) return preferredId;
    if (map[fallbackId]) return fallbackId;
    return host.V4Cards.CARDS[0]?.id || preferredId;
  }

  /* ==================== 两幕区域、名声称号与手法表 ==================== */
  const ACTS = {
    1: {
      id: 1,
      name: '梧桐小区',
      sub: '第一幕 · 放学后的铁井盖',
      zoom: 1.72,
      focusX: 0.525,
      focusY: 0.80,
      ambience: '夕阳照进红砖院门，井盖边围满举卡盒的小孩。'
    },
    2: {
      id: 2,
      name: '青藤街区',
      sub: '第二幕 · 走出院门见真章',
      zoom: 1.0,
      focusX: 0.50,
      focusY: 0.50,
      ambience: '跨出北门，文具街、夜市与少年宫尽收眼底！'
    }
  };

  const REPUTATION_RANKS = [
    { min: 0,   title: '井盖菜鸟', badge: '初来乍到', desc: '刚蹲上旧井盖，没人把你的破石头当回事。' },
    { min: 20,  title: '巷口狠人', badge: '小有名气', desc: '三号楼下都在打听你的掌风路数。' },
    { min: 55,  title: '梧桐黑马', badge: '风声鹊起', desc: '全院小孩见你掏卡都自觉让开半步。' },
    { min: 100, title: '梧桐霸主', badge: '称霸小区', desc: '篮球场一战传遍六栋楼，北门为你敞开！' },
    { min: 165, title: '街区黑马', badge: '名动青藤', desc: '文具街和夜市都在疯传你那张发光残卡。' },
    { min: 245, title: '青藤之王', badge: '街区顶峰', desc: '少年宫主擂封王，整条青藤街区彻底服气！' },
    { min: 340, title: '江城新星', badge: '国运初显', desc: '江城大桥那头已经传来跨江请柬的风声。' }
  ];

  function getReputationInfo(rep = 0) {
    let cur = REPUTATION_RANKS[0];
    let next = null;
    for (let i = 0; i < REPUTATION_RANKS.length; i++) {
      if (rep >= REPUTATION_RANKS[i].min) {
        cur = REPUTATION_RANKS[i];
        next = REPUTATION_RANKS[i + 1] || null;
      }
    }
    const progressPct = next
      ? clamp(Math.round(((rep - cur.min) / Math.max(1, next.min - cur.min)) * 100), 0, 100)
      : 100;
    return { ...cur, rep, next, progressPct };
  }

  const STYLE_META = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', unlockFrom: null,   unlockText: '开局掌握' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', unlockFrom: 'lid',  unlockText: '赢下旧井盖·阿满领悟' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', unlockFrom: 'shade', unlockText: '赢下树荫·石头领悟' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', unlockFrom: 'rain', unlockText: '赢下雨地·雨桐领悟' }
  };

  /* ==================== 真实两幕世界地图 10 大据点（全量精炼短句 14~22 字） ==================== */
  const NODES = [
    // ---------- 第一幕：梧桐小区（6 个据点） ----------
    {
      id: 'lid',
      act: 1,
      type: 'battle',
      name: '旧井盖',
      shortName: '旧井盖',
      place: '梧桐小区 · 旧井盖',
      stageName: '翘边灌风',
      kid: '阿满',
      kidTitle: '院口发小',
      avatarIdx: 0,
      x: 0.32,
      y: 0.895,
      landmark: 'manhole',
      defaultStyle: 'cup',
      requiresNodes: [],
      unlockRewardText: '首胜领悟手法「扣角」',
      unlockStyle: 'knuckle',
      rewardMao: 5,
      rewardPackPts: 25,
      rewardRep: 18,
      intro: '阿满嗤笑：「拍在翘边外侧，看你掀得动吗！」',
      winLine: '阿满傻眼认输，顺手教你一招扣角撬厚卡！',
      dailyLine: '阿满嗤笑：「拍在翘边外侧，看你掀得动吗！」',
      clearedLine: '阿满服气了：「去三号楼用扣角掀翻石头吧！」',
      rumors: [
        '院口小孩还在学你刚才那记拱掌空拍。',
        '阿满喊你趁天没黑再来热身拍两把。'
      ],
      shortcutHint: '拱掌拍在翘边外侧，吃满风口一拍带走两张！'
    },
    {
      id: 'shade',
      act: 1,
      type: 'battle',
      name: '三号楼树荫',
      shortName: '树荫下',
      place: '梧桐小区 · 三号楼树荫',
      stageName: '叠卡撬边',
      kid: '石头',
      kidTitle: '厚卡擂主',
      avatarIdx: 1,
      x: 0.275,
      y: 0.74,
      landmark: 'tree_shade',
      defaultStyle: 'knuckle',
      requiresNodes: ['lid'],
      lockHint: '先赢下旧井盖·阿满，领悟扣角再来破厚卡',
      unlockRewardText: '首胜领悟手法「斜切」· 加冕巷口新狠人',
      unlockStyle: 'slice',
      rewardMao: 6,
      rewardPackPts: 30,
      rewardRep: 22,
      intro: '石头拍桌：「两层硬厚叠卡，拍红手都掀不动！」',
      winLine: '叠卡轰然掀翻，石头惊呆送你绝活斜切！',
      dailyLine: '石头拍桌：「两层硬厚叠卡，拍红手都掀不动！」',
      clearedLine: '石头挠头服气：「这都能撬穿，去试试雨桐吧。」',
      rumors: [
        '树荫下围满小孩，都在看石头的新叠卡阵。',
        '听说石头守擂三天没输过，专欺负平拍新手。'
      ],
      shortcutHint: '先用扣角撬翘厚卡边角，再换拱掌灌风收割！'
    },
    {
      id: 'kiosk',
      act: 1,
      type: 'shop',
      canShop: true,
      name: '沈婆婆小卖部',
      shortName: '小卖部',
      place: '梧桐小区 · 沈婆婆小卖部',
      stageName: '拆包 · 一毛筐',
      kid: '沈婆婆',
      kidTitle: '红白雨棚灯火处',
      avatarIdx: -1,
      x: 0.51,
      y: 0.85,
      landmark: 'kiosk',
      requiresNodes: [],
      unlockRewardText: '五毛包 / 一元闪包 / 一毛散卡筐',
      rewardMao: 0,
      rewardPackPts: 0,
      rewardRep: 0,
      intro: '沈婆婆笑道：「刚进新卡包，一毛筐也补货啦！」',
      winLine: '挑好卡包搓一手，重复卡还能叠星涨力道！',
      dailyLine: '沈婆婆笑道：「刚进新卡包，一毛筐也补货啦！」',
      clearedLine: '彩池揣兜就来搓两包，叠卡升星战力暴涨！',
      rumors: [
        '一毛筐昨晚倒进批老货，里头藏着沉手灰卡。',
        '小卖部暖灯亮着，五毛包码得整整齐齐。'
      ],
      shortcutHint: '一毛筐超 11g 带金缝的，准是伪标残卡！'
    },
    {
      id: 'slide',
      act: 1,
      type: 'battle',
      name: '滑梯沙坑',
      shortName: '滑梯坑',
      place: '梧桐小区 · 滑梯沙坑',
      stageName: '油膜火浪',
      kid: '小漆',
      kidTitle: '涂鸦顽童',
      avatarIdx: 6,
      x: 0.71,
      y: 0.75,
      landmark: 'slide_pit',
      defaultStyle: 'cup',
      requiresNodes: ['lid'],
      lockHint: '先在旧井盖赢下阿满，小漆才肯摆油阵',
      unlockRewardText: '体验火炸油膜 ×2.1 · 丰厚赏金',
      rewardMao: 7,
      rewardPackPts: 32,
      rewardRep: 24,
      intro: '小漆坏笑：「铁板抹满机油，看你打滑出丑！」',
      winLine: '油膜遇火砰地炸翻整排，小漆直接看傻眼！',
      dailyLine: '小漆坏笑：「铁板抹满机油，看你打滑出丑！」',
      clearedLine: '小漆鼓掌欢呼：「油膜火浪太帅了，再来一把！」',
      rumors: [
        '滑梯铁板油光锃亮，小漆正晃着油刷挑衅路人。',
        '火系卡碰上油膜直接气爆，一掌能掀飞一整排！'
      ],
      shortcutHint: '火系卡擦过油膜直接闪燃气爆，一拍炸翻邻卡！'
    },
    {
      id: 'rain',
      act: 1,
      type: 'battle',
      name: '巷口雨地',
      shortName: '巷口雨地',
      place: '梧桐小区 · 巷口雨地',
      stageName: '覆膜雨洼',
      kid: '雨桐',
      kidTitle: '雨衣战术家',
      avatarIdx: 3,
      x: 0.49,
      y: 0.66,
      landmark: 'rain_puddle',
      defaultStyle: 'slice',
      requiresNodes: ['shade'],
      lockHint: '先赢下石头领悟「斜切」，否则覆膜吸死拍不动',
      unlockRewardText: '领悟「飞卡」并解锁手工改卡！',
      unlockStyle: 'throw',
      unlockCraft: true,
      rewardMao: 8,
      rewardPackPts: 36,
      rewardRep: 26,
      intro: '雨桐扶眼镜：「覆膜沾水吸死地面，硬拍没用。」',
      winLine: '水洼斜切带雷全掀，雨桐震服送上飞卡改卡！',
      dailyLine: '雨桐扶眼镜：「覆膜沾水吸死地面，硬拍没用。」',
      clearedLine: '雨桐合本子：「斜切引电漂亮，去挑夏燃吧。」',
      rumors: [
        '雨棚下积成镜面水洼，雨桐正摆覆膜阵等人挑。',
        '雷系卡劈进水洼直接导电，贴地覆膜全震翘！'
      ],
      shortcutHint: '用斜切滑撞覆膜卡，或拿雷卡打水洼全员感电！'
    },
    {
      id: 'court',
      act: 1,
      type: 'boss',
      isBoss: true,
      name: '傍晚篮球场',
      shortName: '篮球场',
      place: '梧桐小区 · 傍晚篮球场',
      stageName: '小区王擂台',
      kid: '夏燃',
      kidTitle: '梧桐小区王 · BOSS',
      avatarIdx: 2,
      x: 0.775,
      y: 0.845,
      landmark: 'basketball_court',
      defaultStyle: 'cup',
      requiresNodes: ['shade', 'slide', 'rain'],
      lockHint: '先赢下石头、小漆与雨桐，再挑战小区王夏燃',
      unlockRewardText: '称霸梧桐小区 · 解锁第二幕「青藤街区」！',
      unlocksAct: 2,
      rewardMao: 15,
      rewardPackPts: 55,
      rewardRep: 48,
      intro: '夏燃勒紧发带：「八卡全阵，赢我才配出北门！」',
      winLine: '全院沸腾欢呼！你称霸梧桐，推开青藤街区大门！',
      dailyLine: '夏燃勒紧发带：「八卡全阵，赢我才配出北门！」',
      clearedLine: '夏燃大笑：「梧桐归你，去青藤炸个痛快！」',
      rumors: [
        '篮球场围了两层人，都在等新人硬刚夏燃八卡阵！',
        '抢先翻掉夏燃红框阵眼卡，能打断她的压阵招！'
      ],
      shortcutHint: '先翻红框阵眼打断压阵，再引爆水雷与油火双杀！'
    },

    // ---------- 第二幕：青藤街区（4 个街区据点） ----------
    {
      id: 'school',
      act: 2,
      type: 'battle',
      name: '实验小学后门',
      shortName: '实验小学',
      place: '青藤街区 · 实验小学后门',
      stageName: '飞卡散阵',
      kid: '飞仔',
      kidTitle: '游击快手',
      avatarIdx: 4,
      x: 0.28,
      y: 0.49,
      landmark: 'school_gate',
      defaultStyle: 'throw',
      requiresNodes: ['court'],
      lockHint: '先称霸梧桐小区（打赢夏燃）解锁青藤街区',
      unlockRewardText: '打响街区名声 · 丰厚彩池底金',
      rewardMao: 14,
      rewardPackPts: 45,
      rewardRep: 35,
      intro: '飞仔嗤笑：「小区土老大，敢接四角散阵吗？」',
      winLine: '飞卡二段弹射秒穿散阵，后门学生集体看傻！',
      dailyLine: '飞仔嗤笑：「小区土老大，敢接四角散阵吗？」',
      clearedLine: '飞仔服气：「这留场弹射，夏燃栽得不冤！」',
      rumors: [
        '放学铃刚响，小学后门围满想看梧桐新王的学生。',
        '飞仔的散阵正适合甩飞卡留场，下一拍连弹收割！'
      ],
      shortcutHint: '甩飞卡留场当跳板，下一拍扫过触发二段连弹！'
    },
    {
      id: 'alley',
      act: 2,
      type: 'hybrid',
      canShop: true,
      shopPackId: 'street20',
      name: '文具一条街',
      shortName: '文具街',
      place: '青藤街区 · 文具一条街',
      stageName: '鉴卡摊 · 双池阵',
      kid: '白砚',
      kidTitle: '文具街鉴卡师',
      avatarIdx: 5,
      x: 0.64,
      y: 0.59,
      landmark: 'stationery_alley',
      defaultStyle: 'slice',
      requiresNodes: ['court'],
      lockHint: '打赢夏燃进青藤街区后开放文具街与秘藏包',
      unlockRewardText: '鉴卡师震服 · 全面开放文具街秘藏包',
      rewardMao: 16,
      rewardPackPts: 50,
      rewardRep: 38,
      intro: '白砚冷笑：「拿张假漆灰卡，也配让我掌眼？」',
      winLine: '白砚盯着残卡金缝瞳孔地震，秘藏包全面敞开！',
      dailyLine: '白砚冷笑：「拿张假漆灰卡，也配让我掌眼？」',
      clearedLine: '白砚低声惊叹：「你那残卡绝非普通印刷废版！」',
      rumors: [
        '文具街暖红灯笼高挂，两块秘藏包天天抢空。',
        '白砚眼光毒辣，据说能一眼认出隐藏的暗金底漆。'
      ],
      shortcutHint: '沿双水池斜线斜切穿击，像保龄球一串全撞翻！'
    },
    {
      id: 'bridge',
      act: 2,
      type: 'battle',
      name: '天桥夜市',
      shortName: '天桥夜市',
      place: '青藤街区 · 天桥夜市',
      stageName: '霓虹油铁阵',
      kid: '高远',
      kidTitle: '夜市守擂人',
      avatarIdx: 7,
      x: 0.81,
      y: 0.47,
      landmark: 'overpass_night',
      defaultStyle: 'knuckle',
      requiresNodes: ['school'],
      requiresAnyNodes: ['school', 'alley'],
      lockHint: '先在青藤街区赢下飞仔或白砚，夜市才会留座',
      unlockRewardText: '终结七连胜 · 拿到少年宫主擂入场券',
      rewardMao: 20,
      rewardPackPts: 55,
      rewardRep: 44,
      intro: '高远拍铁板：「七连胜油铁阵，小区娃敢碰吗？」',
      winLine: '油铁壁轰然炸碎，全天桥摊主集体拍手叫好！',
      dailyLine: '高远拍铁板：「七连胜油铁阵，小区娃敢碰吗？」',
      clearedLine: '高远大笑拍肩：「真痛快！去少年宫掀了陆峥！」',
      rumors: [
        '天桥灯串随风晃，高远的铁壁已经连胜七场了。',
        '高远卡阵底下全是烤摊油斑，引火一炸铁壁散架！'
      ],
      shortcutHint: '先破红框阵眼防叠甲，再引爆中央油膜轰散厚卡！'
    },
    {
      id: 'palace',
      act: 2,
      type: 'boss',
      isBoss: true,
      name: '少年宫擂台',
      shortName: '少年宫',
      place: '青藤街区 · 少年宫擂台',
      stageName: '街区王终局擂',
      kid: '陆峥',
      kidTitle: '青藤街区王 · BOSS',
      avatarIdx: 8,
      x: 0.73,
      y: 0.39,
      landmark: 'youth_palace',
      defaultStyle: 'cup',
      requiresNodes: ['school', 'alley', 'bridge'],
      lockHint: '先在青藤街区击败飞仔、白砚与高远，方能登擂',
      unlockRewardText: '加冕青藤街区之王 · 揭开江城大桥前路',
      rewardMao: 30,
      rewardPackPts: 85,
      rewardRep: 80,
      intro: '陆峥抬眼：「水油双阵眼，验验你黑马成色！」',
      winLine: '看台掌声炸雷！你加冕青藤之王，震动江城大桥！',
      dailyLine: '陆峥抬眼：「水油双阵眼，验验你黑马成色！」',
      clearedLine: '陆峥拱手致意：「江城大桥那边很快寄来请柬！」',
      rumors: [
        '少年宫穹顶灯火通明，全街区高手都在等主擂决战！',
        '陆峥水油双阵眼极凶，善用破招与爆气一举掀翻！'
      ],
      shortcutHint: '抢翻双阵眼攒满气势，爆气连引水雷与油火清场！'
    }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]));

  /* ==================== 远方史诗锁雾地标（Zoom-Out 大世界视野） ==================== */
  const DISTANT_LANDMARKS = [
    {
      id: 'jiang',
      name: '江城大桥',
      subtitle: '第三幕 · 江城市赛',
      x: 0.44,
      y: 0.25,
      icon: 'bridge',
      unlockHint: '加冕青藤街区之王后，跨江迎接全市老牌传奇。',
      teaser: '赤红斜拉索横跨暮色江面，对岸码头聚着全市狠人。'
    },
    {
      id: 'arena',
      name: '江城体育馆',
      subtitle: '第四幕 · 全国大赛',
      x: 0.84,
      y: 0.24,
      icon: 'stadium',
      unlockHint: '制霸江城市赛后解锁全国穹顶赛馆。',
      teaser: '万众聚光灯下的全国主馆，顶级黑金卡在此交锋。'
    },
    {
      id: 'heaven',
      name: '天外擂台',
      subtitle: '终章 · 国运之战 SSR',
      x: 0.79,
      y: 0.11,
      icon: 'spire',
      unlockHint: '踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身！',
      teaser: '云海之上的金色古擂，错印废卡的国运真身将于此觉醒。'
    }
  ];

  const LANDMARK_MAP = Object.fromEntries(DISTANT_LANDMARKS.map((d) => [d.id, d]));

  /* ==================== 地图路径连线 ==================== */
  const MAP_PATHS = [
    { from: 'lid',    to: 'kiosk',  act: 1, style: 'alley' },
    { from: 'lid',    to: 'shade',  act: 1, style: 'alley' },
    { from: 'kiosk',  to: 'slide',  act: 1, style: 'alley' },
    { from: 'kiosk',  to: 'court',  act: 1, style: 'alley' },
    { from: 'shade',  to: 'rain',   act: 1, style: 'alley' },
    { from: 'rain',   to: 'slide',  act: 1, style: 'alley' },
    { from: 'slide',  to: 'court',  act: 1, style: 'alley' },
    { from: 'rain',   to: 'school', act: 2, style: 'avenue' },
    { from: 'rain',   to: 'alley',  act: 2, style: 'avenue' },
    { from: 'school', to: 'alley',  act: 2, style: 'avenue' },
    { from: 'alley',  to: 'bridge', act: 2, style: 'avenue' },
    { from: 'bridge', to: 'palace', act: 2, style: 'avenue' },
    { from: 'school', to: 'palace', act: 2, style: 'avenue' },
    { from: 'palace', to: 'jiang',  act: 3, style: 'mist' },
    { from: 'jiang',  to: 'arena',  act: 3, style: 'mist' },
    { from: 'arena',  to: 'heaven', act: 3, style: 'mist' }
  ];

  /* ==================== 物理战阵配置生成器（全部文案精炼 14~22 字，材质统一 thin/thick/film） ==================== */
  const BATTLE_BLUEPRINTS = {
    lid: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '阿满：「拍在翘边外侧，风一灌就翻！」',
      introRisky: '阿满：「豪赌加张重厚卡少一拍，敢接吗？」',
      winSafe: '阿满服气交钱，顺手教你「扣角」撬厚卡！',
      winRisky: '少一拍照样掀穿重卡，阿满目瞪口呆！',
      cards: [
        { cardId: 'n_fish',  x: -66, y: -32, angle: -0.18, curls: [4, 22, 4, 2], hp: 40 },
        { cardId: 'n_wind',  x: 68,  y: -24, angle: 0.22,  curls: [2, 4, 5, 22], hp: 42 },
        { cardId: 'r_horse', x: 2,   y: 56,  angle: 0.06,  curls: [20, 4, 2, 4], hp: 50 }
      ],
      riskyExtra: [
        { cardId: 'nr_axe', x: 0, y: -56, angle: -0.08, curls: [3, 3, 10, 3], hp: 112, mat: 'thick' }
      ]
    },

    shade: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: { move: 'armor', turns: 2, name: '叠纸加固', desc: '2 拍后加固最硬两张卡！' },
      introSafe: '石头：「两层厚叠卡，用扣角撬开再吹！」',
      introRisky: '石头：「豪赌加张重牛卡少一拍，来硬碰硬！」',
      winSafe: '叠卡轰然掀翻，石头惊呆送上绝活「斜切」！',
      winRisky: '豪赌硬穿重卡阵，三号楼小孩集体起哄！',
      cards: [
        { cardId: 'n_bear', x: -58, y: -14, angle: -0.1,  stackZ: 0, curls: [1, 1, 1, 1], hp: 92 },
        { cardId: 'r_pig',  x: -44, y: 2,   angle: 0.24,  stackZ: 1, curls: [3, 2, 14, 2], hp: 86 },
        { cardId: 'nr_axe', x: 66,  y: 8,   angle: -0.14, stackZ: 0, curls: [2, 2, 2, 2], hp: 122,
          intent: { move: 'armor', turns: 2, name: '叠纸加固', desc: '归零加固最硬两张卡' } },
        { cardId: 'n_wind', x: 10,  y: 72,  angle: 0.12,  curls: [16, 3, 2, 3], hp: 44 }
      ],
      riskyExtra: [
        { cardId: 'sr_bull', x: 12, y: -72, angle: 0.18, curls: [2, 2, 4, 2], hp: 128, mat: 'thick' }
      ]
    },

    slide: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [
        { x: 16, y: 6, rx: 72, ry: 52, rot: -0.22 }
      ],
      enemyMove: { move: 'oil', turns: 2, name: '泼油造滑', desc: '2 拍后再泼一摊煤油膜！' },
      introSafe: '小漆：「铁板刚抹油膜，带火星就炸开花！」',
      introRisky: '小漆：「油斑正中加厚卡少一拍，敢炸吗？」',
      winSafe: '油膜火浪炸翻一片，小漆拍手服气交钱！',
      winRisky: '气爆连重卡全掀上天，小漆直呼太猛！',
      cards: [
        { cardId: 'nr_oil',  x: -58, y: -38, angle: -0.2,  curls: [4, 16, 3, 2], hp: 56 },
        { cardId: 'r_horse', x: 24,  y: -14, angle: 0.14,  curls: [3, 4, 14, 3], oil: true, hp: 58,
          intent: { move: 'oil', turns: 2, name: '泼油造滑', desc: '归零补泼油膜' } },
        { cardId: 'n_bear',  x: 68,  y: 34,  angle: -0.18, curls: [2, 2, 3, 12], oil: true, hp: 84 },
        { cardId: 'n_fish',  x: -36, y: 62,  angle: 0.25,  curls: [18, 3, 2, 3], hp: 42 }
      ],
      riskyExtra: [
        { cardId: 'nr_axe', x: -6, y: 12, angle: 0.08, curls: [2, 2, 2, 2], oil: true, hp: 118, mat: 'thick' }
      ]
    },

    rain: {
      maxShots: 6,
      hasRidges: true,
      puddles: [
        { x: -6, y: 12, rx: 94, ry: 64, rot: 0.18 }
      ],
      oilSpots: [],
      enemyMove: { move: 'wet', turns: 2, name: '泼水增膜', desc: '2 拍后浇湿全场增强吸附！' },
      introSafe: '雨桐：「水洼覆膜贴地紧，斜切或雷电破阵！」',
      introRisky: '雨桐：「豪赌加张重卡镇水洼，少一拍试试！」',
      winSafe: '水洼连环掀飞！雨桐送上飞卡与改卡窍门！',
      winRisky: '感电一击清穿豪赌阵，雨桐彻底看服了！',
      cards: [
        { cardId: 'nr_rain', x: -60, y: 18,  angle: 0.12,  curls: [1, 2, 1, 1], wet: true, hp: 58,
          intent: { move: 'wet', turns: 2, name: '泼水增膜', desc: '归零浇湿全场卡' } },
        { cardId: 'n_bug',   x: 8,   y: 6,   angle: -0.15, curls: [1, 1, 2, 1], wet: true, hp: 54 },
        { cardId: 'r_flash', x: 72,  y: -10, angle: 0.2,   curls: [2, 1, 1, 1], wet: true, hp: 60 },
        { cardId: 'r_horse', x: 2,   y: -78, angle: 0.04,  curls: [12, 2, 2, 2], hp: 52 }
      ],
      riskyExtra: [
        { cardId: 'sr_bull', x: -16, y: 74, angle: -0.12, curls: [2, 2, 2, 2], wet: true, hp: 126, mat: 'thick' }
      ]
    },

    court: {
      maxShots: 8,
      hasRidges: true,
      puddles: [
        { x: -56, y: 46, rx: 64, ry: 46, rot: -0.24 }
      ],
      oilSpots: [
        { x: 64, y: -28, rx: 58, ry: 42, rot: 0.28 }
      ],
      enemyMove: { move: 'press', turns: 2, name: '旋风压阵', desc: '2 拍后压平全场所有翘角！' },
      introSafe: '夏燃：「水油叠卡八卡阵，有种把我炸穿！」',
      introRisky: '夏燃：「小区擂台敢豪赌？加张重卡少一拍！」',
      winSafe: '篮球场欢呼炸锅！北门外青藤街区豁然展开！',
      winRisky: '豪赌绝杀九卡阵！你的名号瞬间震出北门！',
      cards: [
        { cardId: 'n_wind',    x: -82, y: -58, angle: -0.2,  curls: [2, 18, 4, 2], hp: 46 },
        { cardId: 'nr_fire',   x: 2,   y: -74, angle: 0.08,  curls: [4, 4, 18, 4], hp: 56 },
        { cardId: 'sr_fan',    x: 78,  y: -42, angle: 0.24,  curls: [3, 2, 4, 18], oil: true, hp: 64 },
        { cardId: 'n_bear',    x: -12, y: -4,  angle: -0.1,  stackZ: 0, curls: [2, 2, 2, 2], hp: 96 },
        { cardId: 'sr_bull',   x: 4,   y: 8,   angle: 0.22,  stackZ: 1, curls: [4, 12, 4, 4], hp: 112,
          intent: { move: 'press', turns: 2, name: '旋风压阵', desc: '归零压平全场翘角' } },
        { cardId: 'nr_rain',   x: -66, y: 46,  angle: 0.14,  curls: [2, 2, 2, 2], wet: true, hp: 60 },
        { cardId: 'r_thunder', x: -24, y: 76,  angle: -0.15, curls: [14, 2, 2, 2], wet: true, hp: 54 },
        { cardId: 'ur_axe',    x: 72,  y: 50,  angle: -0.26, curls: [14, 4, 4, 2], oil: true, hp: 132 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: -64, y: -8, angle: 0.3, curls: [2, 2, 2, 2], hp: 146, mat: 'thick' }
      ]
    },

    // ---------- 第二幕：青藤街区（4 个街区战阵） ----------
    school: {
      maxShots: 7,
      hasRidges: true,
      puddles: [
        { x: -68, y: -48, rx: 52, ry: 40, rot: 0.15 }
      ],
      oilSpots: [
        { x: 64, y: 54, rx: 56, ry: 40, rot: -0.2 }
      ],
      enemyMove: { move: 'press', turns: 3, name: '扫堂压角', desc: '3 拍后压平全场翘角！' },
      introSafe: '飞仔：「街区四角散阵，看你飞卡玩得转吗！」',
      introRisky: '飞仔：「进街区就敢豪赌？加张重卡少一拍！」',
      winSafe: '二段接力秒穿散阵，飞仔吹口哨甘拜下风！',
      winRisky: '后门学生看直眼，飞仔把双倍半赏金推过来！',
      cards: [
        { cardId: 'sr_bull',  x: -76, y: -58, angle: 0.28,  curls: [4, 10, 3, 2], wet: true, hp: 118 },
        { cardId: 'sr_bird',  x: 74,  y: -56, angle: -0.22, curls: [2, 4, 14, 2], hp: 96,
          intent: { move: 'press', turns: 3, name: '扫堂压角', desc: '归零压平全场翘角' } },
        { cardId: 'hr_bow',   x: -10, y: 6,   angle: 0.08,  curls: [4, 4, 12, 4], hp: 112 },
        { cardId: 'nr_fire',  x: 64,  y: 56,  angle: -0.3,  curls: [14, 3, 2, 3], oil: true, hp: 62 },
        { cardId: 'r_pig',    x: -66, y: 60,  angle: 0.16,  curls: [3, 12, 3, 3], hp: 94 },
        { cardId: 'sr_fan',   x: 4,   y: -78, angle: -0.1,  curls: [4, 4, 16, 4], hp: 72 }
      ],
      riskyExtra: [
        { cardId: 'ur_axe', x: 14, y: 58, angle: 0.14, curls: [2, 2, 2, 2], hp: 148, mat: 'thick' }
      ]
    },

    alley: {
      maxShots: 7,
      hasRidges: true,
      puddles: [
        { x: -42, y: -22, rx: 76, ry: 48, rot: 0.35 },
        { x: 46,  y: 34,  rx: 74, ry: 46, rot: 0.35 }
      ],
      oilSpots: [],
      enemyMove: { move: 'wet', turns: 2, name: '双池覆水', desc: '2 拍后补水锁死卡面！' },
      introSafe: '白砚：「双池水膜阵，斜切穿场我就认你！」',
      introRisky: '白砚：「豪赌秘藏金？中线加厚卡再少一拍！」',
      winSafe: '白砚盯残卡看傻了眼，秘藏柜台为你敞开！',
      winRisky: '整条文具街疯传你破了白砚的豪赌冰壶阵！',
      cards: [
        { cardId: 'pr_snake',     x: -64, y: -42, angle: 0.32,  curls: [2, 2, 10, 2], wet: true, hp: 92,
          intent: { move: 'wet', turns: 2, name: '双池覆水', desc: '归零浇湿全场卡' } },
        { cardId: 'nr_rain',      x: -16, y: -12, angle: -0.18, curls: [2, 2, 2, 2],  wet: true, hp: 68 },
        { cardId: 'r_flash',      x: 34,  y: 18,  angle: 0.24,  curls: [2, 2, 2, 2],  wet: true, hp: 68 },
        { cardId: 'pr_leizhenzi', x: 78,  y: 48,  angle: -0.14, curls: [12, 2, 2, 2], wet: true, hp: 84 },
        { cardId: 'sr_roc',       x: 58,  y: -58, angle: 0.22,  curls: [4, 4, 16, 4], hp: 78 },
        { cardId: 'hr_bow',       x: -54, y: 58,  angle: -0.25, curls: [14, 3, 2, 3], hp: 118 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: 6, y: 42, angle: 0.08, curls: [2, 2, 2, 2], wet: true, hp: 152, mat: 'thick' }
      ]
    },

    bridge: {
      maxShots: 7,
      hasRidges: true,
      puddles: [],
      oilSpots: [
        { x: 0, y: 2, rx: 88, ry: 60, rot: -0.15 }
      ],
      enemyMove: { move: 'armor', turns: 2, name: '铁壁重铸', desc: '2 拍后大幅加固最硬两卡！' },
      introSafe: '高远：「天桥夜风配油铁壁，别拖过两拍！」',
      introRisky: '高远：「夜市豪赌加厚卡少一拍，敢接就来！」',
      winSafe: '铁壁轰然炸碎！高远大笑指路少年宫陆峥！',
      winRisky: '全天桥摊主鼓掌喝彩，高远豪气拍下重赏！',
      cards: [
        { cardId: 'ur_xiangyu', x: -20, y: -10, angle: -0.12, stackZ: 0, curls: [2, 2, 2, 2], oil: true, hp: 146 },
        { cardId: 'sr_bull',    x: -4,  y: 4,   angle: 0.22,  stackZ: 1, curls: [4, 14, 4, 4], oil: true, hp: 126,
          intent: { move: 'armor', turns: 2, name: '铁壁重铸', desc: '归零加固最硬两张卡' } },
        { cardId: 'nr_axe',     x: 68,  y: -46, angle: -0.2,  curls: [2, 2, 12, 2], oil: true, hp: 128 },
        { cardId: 'hr_zhurong', x: -72, y: -52, angle: 0.18,  curls: [4, 16, 4, 2], hp: 96 },
        { cardId: 'hr_bow',     x: 72,  y: 48,  angle: 0.26,  curls: [12, 3, 2, 3], oil: true, hp: 118 },
        { cardId: 'r_pig',      x: -64, y: 54,  angle: -0.16, curls: [10, 4, 2, 4], hp: 96 },
        { cardId: 'sp_fan',     x: 4,   y: -80, angle: 0.05,  curls: [3, 3, 18, 3], hp: 78 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: 8, y: 76, angle: -0.1, curls: [2, 2, 2, 2], oil: true, hp: 156, mat: 'thick' }
      ]
    },

    palace: {
      maxShots: 9,
      hasRidges: true,
      puddles: [
        { x: -64, y: 18, rx: 64, ry: 54, rot: 0.12 }
      ],
      oilSpots: [
        { x: 64, y: -12, rx: 64, ry: 52, rot: -0.18 }
      ],
      enemyMove: { move: 'press', turns: 2, name: '龙威压阵', desc: '双阵眼交替压角与加固！' },
      introSafe: '陆峥：「水油双阵眼，让我见识梧桐新王！」',
      introRisky: '陆峥：「主擂豪赌再加一厚卡，少一拍见高下！」',
      winSafe: '金光贯破少年宫！你加冕青藤街区之王！',
      winRisky: '豪赌绝杀青藤街区王，全场爆出震天呐喊！',
      cards: [
        { cardId: 'mr_sword', x: 0,   y: -6,  angle: 0.08,  stackZ: 1, curls: [4, 12, 4, 4], hp: 158,
          intent: { move: 'press', turns: 2, name: '龙威压阵', desc: '归零压平全场翘角' } },
        { cardId: 'ur_axe',   x: -14, y: -18, angle: -0.14, stackZ: 0, curls: [2, 2, 2, 2], hp: 146 },
        { cardId: 'pr_snake', x: -74, y: 10,  angle: 0.22,  curls: [2, 2, 10, 2], wet: true, hp: 96,
          intent: { move: 'armor', turns: 3, name: '秘藏护壁', desc: '归零加固最硬两张卡' } },
        { cardId: 'r_thunder',x: -56, y: 66,  angle: -0.18, curls: [14, 2, 2, 2], wet: true, hp: 66 },
        { cardId: 'nr_rain',  x: -66, y: -56, angle: 0.14,  curls: [2, 14, 2, 2], wet: true, hp: 68 },
        { cardId: 'sp_fan',   x: 68,  y: -52, angle: -0.24, curls: [3, 2, 16, 4], oil: true, hp: 86 },
        { cardId: 'sr_bull',  x: 74,  y: 12,  angle: 0.18,  curls: [4, 4, 4, 12], oil: true, hp: 128 },
        { cardId: 'nr_fire',  x: 56,  y: 66,  angle: -0.26, curls: [16, 3, 2, 3], oil: true, hp: 66 },
        { cardId: 'hr_bow',   x: 2,   y: 82,  angle: 0.06,  curls: [16, 4, 2, 4], hp: 118 }
      ],
      riskyExtra: [
        { cardId: 'sr_bird', x: 2, y: -86, angle: -0.08, curls: [2, 2, 2, 2], hp: 136, mat: 'thick' }
      ]
    }
  };

  function buildBattleConfig(nodeId, risky = false) {
    const node = NODE_MAP[nodeId];
    const bp = BATTLE_BLUEPRINTS[nodeId];
    if (!node || !bp) {
      throw new Error(`V4World.buildBattleConfig: unknown battle node "${nodeId}"`);
    }
    const isRisky = !!risky;
    const baseCards = bp.cards.map((c) => ({
      ...c,
      cardId: safeCardId(c.cardId),
      curls: c.curls ? c.curls.slice() : [2, 2, 2, 2],
      intent: c.intent ? { ...c.intent } : null
    }));

    const extraCards = isRisky
      ? (bp.riskyExtra || []).map((c) => ({
          ...c,
          cardId: safeCardId(c.cardId, 'nr_axe'),
          curls: c.curls ? c.curls.slice() : [2, 2, 2, 2],
          intent: c.intent ? { ...c.intent } : null,
          isRiskyExtra: true
        }))
      : [];

    const cards = baseCards.concat(extraCards);
    const maxShots = isRisky ? Math.max(3, bp.maxShots - 1) : bp.maxShots;
    const rewardMao = isRisky ? Math.round(node.rewardMao * 2.5) : node.rewardMao;
    const rewardPackPts = isRisky ? Math.round(node.rewardPackPts * 1.8) + 20 : node.rewardPackPts;
    const rewardRep = isRisky ? Math.round(node.rewardRep * 1.5) : node.rewardRep;

    const riskySummary = `加 ${extraCards.length} 张重厚卡 · 少 1 拍 · 赏金 ×2.5（${formatMoney(rewardMao)}）`;

    return {
      nodeId: node.id,
      act: node.act,
      name: node.stageName,
      place: node.place,
      kid: node.kid,
      kidTitle: node.kidTitle,
      avatarIdx: node.avatarIdx,
      isBoss: !!node.isBoss,
      isRisky,
      maxShots,
      baseMaxShots: bp.maxShots,
      hasRidges: bp.hasRidges !== false,
      defaultStyle: node.defaultStyle || 'cup',
      puddles: (bp.puddles || []).map((p) => ({ ...p })),
      oilSpots: (bp.oilSpots || []).map((o) => ({ ...o })),
      cards,
      cardCount: cards.length,
      enemyMove: bp.enemyMove ? { ...bp.enemyMove } : null,
      shortcutHint: node.shortcutHint,
      riskySummary,
      rewardMao,
      rewardPackPts,
      rewardRep,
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

  /* ==================== 叠卡升星工具（1★ → 2★ → 3★） ==================== */
  function getStarNeed(stars = 1) {
    const s = clamp(Math.round(Number(stars) || 1), 1, STAR_MAX);
    return STAR_NEED[s] || 0;
  }

  function getStarMult(stars = 1) {
    const s = clamp(Math.round(Number(stars) || 1), 1, STAR_MAX);
    return STAR_MULT[s] || 1.0;
  }

  function makeCollectionEntry(cardId, overrides = {}) {
    const stars = clamp(Math.round(Number(overrides.stars) || 1), 1, STAR_MAX);
    const need = getStarNeed(stars);
    const rawShards = Math.max(0, Math.round(Number(overrides.shards) || 0));
    return {
      cardId,
      peelStage: clamp(Math.round(Number(overrides.peelStage) || 0), 0, 3),
      stars,
      shards: stars >= STAR_MAX ? 0 : (need > 0 ? Math.min(rawShards, need - 1) : 0),
      resonance: Math.max(0, Math.round(Number(overrides.resonance) || 0)),
      modId: overrides.modId ? normalizeModId(overrides.modId) : null,
      bonusPower: Math.max(0, Math.round(Number(overrides.bonusPower) || 0)),
      battles: Math.max(0, Math.round(Number(overrides.battles) || 0))
    };
  }

  /* ==================== 存档、初始化与旧档平滑迁移 ==================== */
  function createInitialState() {
    return {
      version: SAVE_VERSION,
      act: 1,
      actJustUnlocked: false,
      reputation: 0,
      moneyMao: 20,
      packPts: 0,
      pityCount: 0,
      unlockedStyles: ['cup'],
      craftUnlocked: false,
      unlockedMods: [],
      clearedNodes: [],
      winCounts: {},
      riskyCleared: [],
      bestProgress: {},
      selectedNodeId: 'lid',
      collection: [
        makeCollectionEntry('fake_wukong'),
        makeCollectionEntry('n_fish'),
        makeCollectionEntry('n_wind'),
        makeCollectionEntry('r_horse'),
        makeCollectionEntry('n_bear')
      ],
      handIds: ['fake_wukong', 'n_fish', 'r_horse'],
      activeSlot: 0,
      relics: [],
      pot: {
        rawMao: 0,
        rawPackPts: 0,
        mao: 0,
        packPts: 0,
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
      rumorIdx: 0,
      lastBattleNodeId: null
    };
  }

  function sanitizeState(raw) {
    const base = createInitialState();
    if (!raw || typeof raw !== 'object') return base;

    const merged = {
      ...base,
      ...raw,
      version: SAVE_VERSION,
      act: raw.act >= 2 ? 2 : 1,
      reputation: Math.max(0, Number(raw.reputation) || 0),
      moneyMao: Math.max(0, Math.round(Number(raw.moneyMao ?? base.moneyMao))),
      packPts: Math.max(0, Math.round(Number(raw.packPts) || 0)),
      pityCount: Math.max(0, Math.round(Number(raw.pityCount) || 0)),
      unlockedStyles: Array.isArray(raw.unlockedStyles) && raw.unlockedStyles.length
        ? Array.from(new Set(['cup', ...raw.unlockedStyles]))
        : ['cup'],
      craftUnlocked: !!raw.craftUnlocked,
      unlockedMods: Array.isArray(raw.unlockedMods)
        ? Array.from(new Set(raw.unlockedMods.map((m) => normalizeModId(m)).filter(Boolean)))
        : [],
      clearedNodes: Array.isArray(raw.clearedNodes) ? Array.from(new Set(raw.clearedNodes)) : [],
      winCounts: raw.winCounts && typeof raw.winCounts === 'object' ? { ...raw.winCounts } : {},
      riskyCleared: Array.isArray(raw.riskyCleared) ? Array.from(new Set(raw.riskyCleared)) : [],
      bestProgress: raw.bestProgress && typeof raw.bestProgress === 'object' ? { ...raw.bestProgress } : {},
      selectedNodeId: NODE_MAP[raw.selectedNodeId] ? raw.selectedNodeId : 'lid',
      relics: Array.isArray(raw.relics) ? Array.from(new Set(raw.relics)) : [],
      pot: {
        rawMao: Math.max(0, Number(raw.pot?.rawMao) || 0),
        rawPackPts: Math.max(0, Number(raw.pot?.rawPackPts) || 0),
        mao: Math.max(0, Number(raw.pot?.mao) || 0),
        packPts: Math.max(0, Number(raw.pot?.packPts) || 0),
        streak: Math.max(0, Number(raw.pot?.streak) || 0),
        mult: Number(raw.pot?.mult) || 1.0
      },
      stats: {
        ...base.stats,
        ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {})
      }
    };

    if (Array.isArray(raw.collection) && raw.collection.length) {
      const seen = new Set();
      merged.collection = [];
      for (const e of raw.collection) {
        if (!e || typeof e.cardId !== 'string' || seen.has(e.cardId)) continue;
        seen.add(e.cardId);
        merged.collection.push(makeCollectionEntry(e.cardId, e));
      }
    }
    if (!merged.collection.length) merged.collection = base.collection;

    const ownedSet = new Set(merged.collection.map((e) => e.cardId));
    const validHand = Array.isArray(raw.handIds) ? raw.handIds.filter((id) => ownedSet.has(id)) : [];
    while (validHand.length < 3) {
      const next = merged.collection.find((e) => !validHand.includes(e.cardId));
      if (!next) break;
      validHand.push(next.cardId);
    }
    merged.handIds = validHand.slice(0, 3);
    merged.activeSlot = clamp(Number(raw.activeSlot) || 0, 0, Math.max(0, merged.handIds.length - 1));

    // 确保打赢夏燃后 act 一致
    if (merged.clearedNodes.includes('court')) merged.act = 2;

    return merged;
  }

  function saveState(state) {
    if (!state) return false;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SAVE_KEY, JSON.stringify(state));
        return true;
      }
    } catch (_) {
      // 隐私模式或无 localStorage 环境静默容错
    }
    return false;
  }

  function loadState() {
    try {
      if (typeof localStorage !== 'undefined') {
        const cur = localStorage.getItem(SAVE_KEY);
        if (cur) {
          return sanitizeState(JSON.parse(cur));
        }
        // 平滑兼容迁移旧版 v4.2 存档
        for (const legacyKey of LEGACY_SAVE_KEYS) {
          const oldTxt = localStorage.getItem(legacyKey);
          if (oldTxt) {
            const migrated = sanitizeState(JSON.parse(oldTxt));
            saveState(migrated);
            return migrated;
          }
        }
      }
    } catch (_) {
      // 存档损坏时回退干净初始档
    }
    return createInitialState();
  }

  function resetSave() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(SAVE_KEY);
        for (const legacyKey of LEGACY_SAVE_KEYS) {
          localStorage.removeItem(legacyKey);
        }
      }
    } catch (_) {}
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  /* ==================== 据点解锁、推荐与日常传闻 ==================== */
  function isNodeUnlocked(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return false;
    if (node.act === 2 && (state.act || 1) < 2 && !state.clearedNodes.includes('court')) {
      return false;
    }
    if (Array.isArray(node.requiresAnyNodes) && node.requiresAnyNodes.length) {
      return node.requiresAnyNodes.some((req) => state.clearedNodes.includes(req));
    }
    if (!node.requiresNodes || !node.requiresNodes.length) return true;
    return node.requiresNodes.every((req) => state.clearedNodes.includes(req));
  }

  function getRecommendedNodeId(state) {
    const progressionOrder = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];
    for (const id of progressionOrder) {
      if (isNodeUnlocked(state, id) && !state.clearedNodes.includes(id)) {
        return id;
      }
    }
    return state.act >= 2 ? 'palace' : 'court';
  }

  function getNodeStatus(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;
    const unlocked = isNodeUnlocked(state, nodeId);
    const cleared = state.clearedNodes.includes(nodeId);
    const riskyCleared = state.riskyCleared.includes(nodeId);
    const winCount = state.winCounts[nodeId] || 0;
    const bestPct = cleared ? 100 : (state.bestProgress[nodeId] || 0);
    const recId = getRecommendedNodeId(state);

    let lockReason = '';
    if (!unlocked) {
      lockReason = node.lockHint || '先赢下前序对手解锁';
    }

    return {
      id: node.id,
      node,
      unlocked,
      cleared,
      riskyCleared,
      winCount,
      bestPct,
      isRecommended: unlocked && node.id === recId,
      isShop: node.type === 'shop',
      canShop: !!node.canShop,
      isBoss: !!node.isBoss,
      lockReason,
      unlockRewardText: node.unlockRewardText || ''
    };
  }

  function getAllNodeStatuses(state) {
    return NODES.map((n) => getNodeStatus(state, n.id));
  }

  function getNodeDialogue(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return '';
    if (node.type === 'shop') {
      const readyFakes = getReadyFakes(state);
      if (readyFakes.length > 0) {
        return '沈婆婆惊呼：「你兜里灰卡亮啦，快去擦漆破壳！」';
      }
      if (state.pot && state.pot.mao > 0) {
        return `沈婆婆笑道：「连炸攒了 ${formatMoney(state.pot.mao)}，落袋搓几包？」`;
      }
      return state.act >= 2 ? node.clearedLine : node.dailyLine;
    }
    const cleared = state.clearedNodes.includes(nodeId);
    return cleared ? node.clearedLine : node.dailyLine;
  }

  function getAmbientRumor(state) {
    if (host.V4Story && typeof host.V4Story.getStreetChatter === 'function') {
      return host.V4Story.getStreetChatter(state);
    }
    const pool = [];
    const repInfo = getReputationInfo(state.reputation);
    if (state.pot && state.pot.streak >= 2) {
      pool.push(`连炸 ${state.pot.streak} 场！彩池滚到 ${formatMoney(state.pot.mao)}！`);
    }
    const readyFakes = getReadyFakes(state);
    if (readyFakes.length > 0) {
      const cDef = host.V4Cards?.CARD_MAP?.[readyFakes[0].cardId];
      pool.push(`「${cDef?.fakeName || '残卡'}」共鸣已满，回卡册擦漆破壳！`);
    }
    pool.push(`当前名声「${repInfo.title}」· ${ACTS[state.act || 1].ambience}`);
    const idx = (state.rumorIdx || 0) % Math.max(1, pool.length);
    return pool[idx] || ACTS[state.act || 1].ambience;
  }

  /* ==================== 连炸彩池 (#2 Press Your Luck) ==================== */
  function getPotMultiplier(streak) {
    if (streak <= 0) return 1.0;
    return POT_MULTIPLIERS[Math.min(POT_MULTIPLIERS.length - 1, streak - 1)];
  }

  function addWinToPot(state, baseMao = 0, packPts = 0) {
    if (!state.pot) {
      state.pot = { rawMao: 0, rawPackPts: 0, mao: 0, packPts: 0, streak: 0, mult: 1.0 };
    }
    const addM = Math.max(0, Math.round(baseMao));
    const addP = Math.max(0, Math.round(packPts));

    state.pot.streak += 1;
    state.pot.rawMao = (state.pot.rawMao || 0) + addM;
    state.pot.rawPackPts = (state.pot.rawPackPts || 0) + addP;
    state.pot.mult = getPotMultiplier(state.pot.streak);
    state.pot.mao = Math.round(state.pot.rawMao * state.pot.mult);
    state.pot.packPts = Math.round(state.pot.rawPackPts * state.pot.mult);

    if (state.stats) {
      state.stats.maxStreak = Math.max(state.stats.maxStreak || 0, state.pot.streak);
    }
    saveState(state);

    return {
      mao: state.pot.mao,
      packPts: state.pot.packPts,
      rawMao: state.pot.rawMao,
      rawPackPts: state.pot.rawPackPts,
      streak: state.pot.streak,
      mult: state.pot.mult,
      nextMult: getPotMultiplier(state.pot.streak + 1),
      addedMao: addM,
      addedPackPts: addP
    };
  }

  function bankPot(state) {
    const pot = state.pot || { rawMao: 0, rawPackPts: 0, mao: 0, packPts: 0, streak: 0, mult: 1.0 };
    const bankedMao = Math.max(0, Math.round(pot.mao || 0));
    const bankedPackPts = Math.max(0, Math.round(pot.packPts || 0));
    const streak = pot.streak || 0;
    const mult = pot.mult || 1.0;

    state.moneyMao = (state.moneyMao || 0) + bankedMao;
    state.packPts = (state.packPts || 0) + bankedPackPts;

    let bonusPacks = 0;
    while (state.packPts >= 100) {
      state.packPts -= 100;
      bonusPacks += 1;
      state.moneyMao += 5;
    }

    if (state.stats) {
      state.stats.totalEarnedMao = (state.stats.totalEarnedMao || 0) + bankedMao + bonusPacks * 5;
    }

    state.pot = { rawMao: 0, rawPackPts: 0, mao: 0, packPts: 0, streak: 0, mult: 1.0 };
    saveState(state);

    return {
      bankedMao,
      bankedPackPts,
      bonusPacks,
      streak,
      mult,
      moneyMao: state.moneyMao,
      packPts: state.packPts
    };
  }

  function bustPot(state) {
    const pot = state.pot || { mao: 0, packPts: 0, streak: 0, mult: 1.0 };
    const lost = {
      lostMao: Math.max(0, Math.round(pot.mao || 0)),
      lostPackPts: Math.max(0, Math.round(pot.packPts || 0)),
      lostStreak: pot.streak || 0,
      lostMult: pot.mult || 1.0
    };
    state.pot = { rawMao: 0, rawPackPts: 0, mao: 0, packPts: 0, streak: 0, mult: 1.0 };
    saveState(state);
    return lost;
  }

  /* ==================== 卡册收藏、叠卡升星与肉鸽三选一 ==================== */
  function pickRandom(arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getCollectionEntry(state, cardId) {
    return (state.collection || []).find((e) => e.cardId === cardId) || null;
  }

  function estimateCardAtk(cardId, entry) {
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    if (!def) return null;
    const peelStage = entry?.peelStage || 0;
    const stars = entry?.stars || 1;
    const modId = entry?.modId || null;
    if (host.V4Cards && typeof host.V4Cards.getCardStats === 'function') {
      const st = host.V4Cards.getCardStats(def, { peelStage, stars, modId });
      if (st && typeof st.atk === 'number') return st.atk;
    }
    const info = host.V4Cards?.displayInfo ? host.V4Cards.displayInfo(def, peelStage) : { power: def.power || 20 };
    const base = Math.max(10, Number(info.power) || 20);
    return Math.round(base * getStarMult(stars));
  }

  /**
   * 幂等入册（保留向后兼容：重复调用不叠碎片，适合旧调用点幂等保护）
   */
  function addCardToCollection(state, cardId) {
    if (!state || !cardId) return { added: false, entry: null };
    const existing = getCollectionEntry(state, cardId);
    if (existing) {
      if (typeof existing.stars !== 'number') existing.stars = 1;
      if (typeof existing.shards !== 'number') existing.shards = 0;
      return { added: false, entry: existing };
    }
    const entry = makeCollectionEntry(cardId);
    state.collection.push(entry);
    saveState(state);
    return { added: true, entry };
  }

  /**
   * 透明叠卡升星主入口：
   * - 新卡入册 -> { type: 'new', entry, oldStars: 0, newStars: 1, shards: 0, need: 2 }
   * - 重复卡转碎片 -> { type: 'shard', entry, oldStars, newStars, shards, need }
   * - 满碎片自动升星（1★→2★ 需 2 碎片，2★→3★ 需 3 碎片）-> { type: 'star_up', entry, oldStars, newStars, shards, need }
   */
  function addCardOrShard(state, cardId, count = 1) {
    if (!state || !cardId) return { type: 'invalid', entry: null };
    const qty = Math.max(1, Math.round(Number(count) || 1));
    let existing = getCollectionEntry(state, cardId);

    if (!existing) {
      const entry = makeCollectionEntry(cardId);
      state.collection.push(entry);
      if (qty > 1) {
        const rest = addCardOrShard(state, cardId, qty - 1);
        return {
          ...rest,
          firstTimeNew: true,
          oldStars: 0
        };
      }
      saveState(state);
      const atk = estimateCardAtk(cardId, entry);
      return {
        type: 'new',
        added: true,
        cardId,
        entry,
        oldStars: 0,
        newStars: 1,
        stars: 1,
        shards: 0,
        need: getStarNeed(1),
        oldMult: 1.0,
        newMult: getStarMult(1),
        oldAtk: atk,
        newAtk: atk,
        maxed: false,
        refundMao: 0
      };
    }

    if (typeof existing.stars !== 'number' || existing.stars < 1) existing.stars = 1;
    if (typeof existing.shards !== 'number' || existing.shards < 0) existing.shards = 0;

    const oldStars = existing.stars;
    const oldMult = getStarMult(oldStars);
    const oldAtk = estimateCardAtk(cardId, existing);

    // 若已满 3★，贴心退还小卖部零花钱（并给未满阶伪标追加共鸣）
    if (existing.stars >= STAR_MAX) {
      existing.stars = STAR_MAX;
      existing.shards = 0;
      const refundMao = 2 * qty;
      state.moneyMao = (state.moneyMao || 0) + refundMao;
      const def = host.V4Cards?.CARD_MAP?.[cardId];
      if (def?.isFake && existing.peelStage < getMaxAllowedPeelStage(state)) {
        addFakeResonance(state, cardId, 20 * qty);
      }
      saveState(state);
      return {
        type: 'shard',
        added: false,
        cardId,
        entry: existing,
        oldStars,
        newStars: STAR_MAX,
        stars: STAR_MAX,
        shards: 0,
        need: 0,
        oldMult,
        newMult: getStarMult(STAR_MAX),
        oldAtk,
        newAtk: oldAtk,
        maxed: true,
        refundMao
      };
    }

    existing.shards += qty;
    let upgraded = false;
    while (existing.stars < STAR_MAX) {
      const needNow = getStarNeed(existing.stars);
      if (needNow > 0 && existing.shards >= needNow) {
        existing.shards -= needNow;
        existing.stars += 1;
        upgraded = true;
      } else {
        break;
      }
    }

    let refundMao = 0;
    if (existing.stars >= STAR_MAX) {
      if (existing.shards > 0) {
        refundMao = existing.shards * 2;
        state.moneyMao = (state.moneyMao || 0) + refundMao;
      }
      existing.shards = 0;
    }

    saveState(state);
    const newStars = existing.stars;
    const newMult = getStarMult(newStars);
    const newAtk = estimateCardAtk(cardId, existing);

    return {
      type: upgraded ? 'star_up' : 'shard',
      added: false,
      cardId,
      entry: existing,
      oldStars,
      newStars,
      stars: newStars,
      shards: existing.shards,
      need: getStarNeed(newStars),
      oldMult,
      newMult,
      oldAtk,
      newAtk,
      maxed: newStars >= STAR_MAX,
      refundMao
    };
  }

  function equipCardToHand(state, slotIdx, cardId) {
    if (!getCollectionEntry(state, cardId)) return false;
    const idx = clamp(slotIdx, 0, 2);
    const curPos = state.handIds.indexOf(cardId);
    if (curPos !== -1 && curPos !== idx) {
      const tmp = state.handIds[idx];
      state.handIds[idx] = cardId;
      state.handIds[curPos] = tmp;
    } else {
      state.handIds[idx] = cardId;
    }
    state.activeSlot = idx;
    saveState(state);
    return true;
  }

  function applyModToCard(state, cardId, modId) {
    const entry = getCollectionEntry(state, cardId);
    const mod = getModById(modId);
    if (!entry || !mod) return false;
    entry.modId = mod.id;
    state.craftUnlocked = true;
    if (!Array.isArray(state.unlockedMods)) state.unlockedMods = [];
    if (!state.unlockedMods.includes(mod.id)) state.unlockedMods.push(mod.id);
    saveState(state);
    return true;
  }

  function getCardDisplayTitle(cardId, entry) {
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    if (!def) return cardId;
    if (host.V4Cards?.displayInfo) {
      return host.V4Cards.displayInfo(def, entry?.peelStage || 0).title;
    }
    return def.isFake ? (def.fakeName || def.name) : def.name;
  }

  function rollDraftChoices(state) {
    const cardsApi = host.V4Cards;
    const ownedIds = new Set((state.collection || []).map((e) => e.cardId));
    const act = state.act || 1;

    // 1. 选项一（type: 'card'）：新卡入册 / 同名升星碎片 / 满星后手牌淬炼
    let cardChoice;
    const allCards = (cardsApi && Array.isArray(cardsApi.CARDS)) ? cardsApi.CARDS : [];
    const allowedGrades = act >= 2
      ? ['SR', 'HR', 'PR', 'UR', 'SP']
      : ['R', 'NR', 'SR'];

    const eligibleNew = allCards.filter((c) => !c.isFake && c.grade !== 'SSR' && allowedGrades.includes(c.grade) && !ownedIds.has(c.id));
    const fallbackNew = allCards.filter((c) => !c.isFake && c.grade !== 'SSR' && (act >= 2 || ['N', 'R', 'NR', 'SR'].includes(c.grade)) && !ownedIds.has(c.id));
    const pickedNew = pickRandom(eligibleNew.length ? eligibleNew : fallbackNew);

    if (pickedNew) {
      const sch = cardsApi?.SCHOOLS?.[pickedNew.school] || cardsApi?.SCHOOLS?.[normalizeSchool(pickedNew.school)];
      const mat = cardsApi?.MATERIALS?.[pickedNew.mat];
      cardChoice = {
        id: `draft_card_${pickedNew.id}`,
        type: 'card',
        categoryLabel: '收编新卡',
        badge: pickedNew.grade,
        title: pickedNew.name,
        subtitle: `${pickedNew.grade} · ${mat ? mat.name : pickedNew.mat} · ${sch ? sch.name : pickedNew.school}`,
        desc: pickedNew.perk || '新卡入册，立刻增强首发阵容！',
        cardId: pickedNew.id,
        grade: pickedNew.grade,
        school: normalizeSchool(pickedNew.school),
        isUpgrade: false
      };
    } else {
      // 优先挑选未满 3★ 的手牌进行叠卡升星
      const upgradableHand = (state.handIds || [])
        .map((id) => getCollectionEntry(state, id))
        .filter((e) => e && (e.stars || 1) < STAR_MAX);
      const shardTarget = pickRandom(upgradableHand);

      if (shardTarget) {
        const title = getCardDisplayTitle(shardTarget.cardId, shardTarget);
        const curStars = shardTarget.stars || 1;
        const need = getStarNeed(curStars);
        const nextShards = (shardTarget.shards || 0) + 1;
        const willStarUp = nextShards >= need;
        cardChoice = {
          id: `draft_shard_${shardTarget.cardId}`,
          type: 'card',
          categoryLabel: willStarUp ? '升星突破' : '同名碎片',
          badge: willStarUp ? `${curStars}★→${curStars + 1}★` : `${nextShards}/${need}片`,
          title: `叠卡「${title}」`,
          subtitle: willStarUp ? `直接升至 ${curStars + 1}★（力道大涨）` : `碎片 ${nextShards}/${need}，满片自动升星`,
          desc: willStarUp
            ? `立刻升到 ${curStars + 1}★，倍率跃升至 ×${getStarMult(curStars + 1)}！`
            : `攒齐 ${need} 张同名碎片，升至 ${curStars + 1}★！`,
          cardId: shardTarget.cardId,
          isUpgrade: false,
          isShard: true
        };
      } else {
        const targetId = pickRandom(state.handIds) || state.collection[0]?.cardId || 'n_fish';
        const entry = getCollectionEntry(state, targetId);
        const title = getCardDisplayTitle(targetId, entry);
        cardChoice = {
          id: `draft_upgrade_${targetId}`,
          type: 'card',
          categoryLabel: '拍卡淬炼',
          badge: '强化',
          title: `淬炼「${title}」`,
          subtitle: '底劲永久 +18',
          desc: `打磨「${title}」卡边，出拍威力永久 +18！`,
          cardId: targetId,
          isUpgrade: true,
          powerBonus: 18
        };
      }
    }

    // 2. 选项二（type: 'mod'）：1 个精简手工改卡词条
    const mods = getModList();
    const handEntries = (state.handIds || []).map((id) => getCollectionEntry(state, id)).filter(Boolean);
    const unmoddedHand = handEntries.filter((e) => !e.modId);
    const targetEntry = pickRandom(unmoddedHand.length ? unmoddedHand : (handEntries.length ? handEntries : state.collection));
    const targetCardId = targetEntry ? targetEntry.cardId : 'n_fish';
    const candidateMods = mods.filter((m) => m.id !== targetEntry?.modId);
    const pickedMod = pickRandom(candidateMods.length ? candidateMods : mods);
    const targetTitle = getCardDisplayTitle(targetCardId, targetEntry);

    const modChoice = {
      id: `draft_mod_${pickedMod.id}_${targetCardId}`,
      type: 'mod',
      categoryLabel: '手工改卡',
      badge: pickedMod.short || pickedMod.tag || '改卡',
      color: pickedMod.color || '#ffce62',
      title: pickedMod.name,
      subtitle: `装到「${targetTitle}」`,
      desc: pickedMod.desc,
      modId: pickedMod.id,
      targetCardId,
      targetTitle
    };

    // 3. 选项三（type: 'relic'）：1 件街区法宝
    const relics = getRelicList();
    const ownedRelics = new Set(state.relics || []);
    const unownedRelics = relics.filter((r) => !ownedRelics.has(r.id));
    const pickedRelic = pickRandom(unownedRelics);

    let relicChoice;
    if (pickedRelic) {
      relicChoice = {
        id: `draft_relic_${pickedRelic.id}`,
        type: 'relic',
        categoryLabel: '街区法宝',
        badge: pickedRelic.tag || '法宝',
        color: pickedRelic.color || '#7eeada',
        tile: pickedRelic.tile,
        title: pickedRelic.name,
        subtitle: '全局被动 · 永久生效',
        desc: pickedRelic.desc,
        relicId: pickedRelic.id
      };
    } else {
      relicChoice = {
        id: 'draft_relic_stash',
        type: 'relic',
        categoryLabel: '街区赏礼',
        badge: '满集',
        title: '街区老货锦囊',
        subtitle: '法宝全齐 · 换取赏金',
        desc: '立得 1元2毛 + 40 拆包进度，回小卖部搓包！',
        relicId: null,
        fallbackMao: 12,
        fallbackPackPts: 40
      };
    }

    return [cardChoice, modChoice, relicChoice];
  }

  function applyDraftChoice(state, choice, overrideTargetCardId) {
    if (!choice || !choice.type) {
      return { applied: false, summary: '无效构筑选项' };
    }

    if (choice.type === 'card') {
      if (choice.isUpgrade) {
        const entry = getCollectionEntry(state, choice.cardId);
        if (entry) {
          entry.bonusPower = (entry.bonusPower || 0) + (choice.powerBonus || 18);
          if (host.V4Cards?.CARD_MAP?.[entry.cardId]?.isFake && entry.peelStage < getMaxAllowedPeelStage(state)) {
            addFakeResonance(state, entry.cardId, 20);
          }
        }
        saveState(state);
        return { applied: true, type: 'card', summary: `${choice.title}，手牌底劲大涨！` };
      }
      const res = addCardOrShard(state, choice.cardId, 1);
      const title = getCardDisplayTitle(choice.cardId, res.entry);
      let summary = `新卡「${title}」已收进书包！`;
      if (res.type === 'star_up') {
        summary = `「${title}」升至 ${res.newStars}★（倍率 ×${res.newMult}）！`;
      } else if (res.type === 'shard') {
        summary = res.maxed
          ? `「${title}」已满 3★，折算零花钱 +${formatMoney(res.refundMao)}！`
          : `「${title}」同名碎片 ${res.shards}/${res.need}！`;
      }
      return { applied: true, type: 'card', shardResult: res, summary };
    }

    if (choice.type === 'mod') {
      const targetId = overrideTargetCardId || choice.targetCardId;
      const ok = applyModToCard(state, targetId, choice.modId);
      const targetTitle = getCardDisplayTitle(targetId, getCollectionEntry(state, targetId));
      return {
        applied: ok,
        type: 'mod',
        modId: choice.modId,
        targetCardId: targetId,
        summary: ok ? `已为「${targetTitle}」装上「${choice.title}」！` : '改卡目标不存在'
      };
    }

    if (choice.type === 'relic') {
      if (choice.relicId) {
        if (!state.relics.includes(choice.relicId)) {
          state.relics.push(choice.relicId);
        }
        saveState(state);
        return { applied: true, type: 'relic', relicId: choice.relicId, summary: `获得街区法宝「${choice.title}」！` };
      }
      state.moneyMao = (state.moneyMao || 0) + (choice.fallbackMao || 12);
      state.packPts = (state.packPts || 0) + (choice.fallbackPackPts || 40);
      saveState(state);
      return { applied: true, type: 'relic', summary: '街区老货锦囊已入袋！' };
    }

    return { applied: false, summary: '未知选项类型' };
  }

  /* ==================== 分幕锁死伪标破壳上限（彻底杜绝前期偷跑 SSR！） ==================== */
  function isAct2Unlocked(state) {
    if (!state) return false;
    return (Number(state.act) || 1) >= 2 || (Array.isArray(state.clearedNodes) && state.clearedNodes.includes('court'));
  }

  /**
   * 当前存档允许破壳的最高阶位：
   * - 第一幕梧桐小区：最高 1 阶（SR）
   * - 第二幕青藤街区（打赢夏燃）：最高 2 阶（UR）
   * - 3 阶（SSR 国运真身）：本版本严格锁定于「云端天外擂 · 国运之战」，绝不偷跑！
   */
  function getMaxAllowedPeelStage(state) {
    return isAct2Unlocked(state) ? 2 : 1;
  }

  /**
   * 查询目标破壳阶位（1: SR / 2: UR / 3: SSR）的解封规则与锁态
   * @param {number} targetStage
   * @param {object} state
   * @param {object} [entry] - 可选：若传入收藏项则连同实战共鸣一起校验
   */
  function getPeelUnlockRule(targetStage, state, entry) {
    const stg = Math.round(Number(targetStage) || 0);
    if (stg <= 0) {
      return {
        allowed: true,
        stage: 0,
        grade: 'N',
        lockedBy: null,
        needResonance: 0,
        reason: ''
      };
    }

    if (stg === 1) {
      const need = RESONANCE_TARGETS[0]; // 60
      if (entry && (entry.peelStage || 0) < 1 && (entry.resonance || 0) < need) {
        return {
          allowed: false,
          stage: 1,
          grade: 'SR',
          lockedBy: 'resonance',
          needResonance: need,
          curResonance: entry.resonance || 0,
          reason: `需在梧桐小区带它出战攒满共鸣 ${entry.resonance || 0}/${need} 方可一阶破壳（SR）`
        };
      }
      return {
        allowed: true,
        stage: 1,
        grade: 'SR',
        lockedBy: null,
        needResonance: need,
        reason: `第一幕梧桐小区带它出战攒满共鸣 ${need}/${need} 即可破壳（SR）`
      };
    }

    if (stg === 2) {
      const need = RESONANCE_TARGETS[1]; // 100
      if (!isAct2Unlocked(state)) {
        return {
          allowed: false,
          stage: 2,
          grade: 'UR',
          lockedBy: 'act2',
          needResonance: need,
          reason: '需先称霸梧桐小区（打赢夏燃进青藤街区），且攒满二阶共鸣 100/100 方可破壳（UR）'
        };
      }
      if (entry && (entry.peelStage || 0) < 2 && (entry.resonance || 0) < need) {
        return {
          allowed: false,
          stage: 2,
          grade: 'UR',
          lockedBy: 'resonance',
          needResonance: need,
          curResonance: entry.resonance || 0,
          reason: `已入青藤街区，带它出战攒满二阶共鸣 ${entry.resonance || 0}/${need} 即可破壳（UR）`
        };
      }
      return {
        allowed: true,
        stage: 2,
        grade: 'UR',
        lockedBy: null,
        needResonance: need,
        reason: `青藤街区带它出战攒满二阶共鸣 ${need}/${need} 即可破壳（UR）`
      };
    }

    // 2 → 3 阶（UR → SSR 国运真身）：明确锁死！
    return {
      allowed: false,
      stage: 3,
      grade: 'SSR',
      lockedBy: 'nation_war',
      needResonance: RESONANCE_TARGETS[2],
      reason: '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身'
    };
  }

  function getResonanceTarget(peelStage = 0) {
    return RESONANCE_TARGETS[clamp(peelStage, 0, RESONANCE_TARGETS.length - 1)] || 100;
  }

  function isFakeReadyToPeel(entry, state) {
    if (!entry) return false;
    const def = host.V4Cards?.CARD_MAP?.[entry.cardId];
    if (def && !def.isFake) return false;
    if (!def && !String(entry.cardId).startsWith('fake_')) return false;
    const curStage = entry.peelStage || 0;
    const nextStage = curStage + 1;
    // 2 → 3 阶 SSR 严格锁定
    if (nextStage >= 3) return false;
    if (state) {
      const rule = getPeelUnlockRule(nextStage, state, entry);
      return !!rule.allowed;
    }
    return (entry.resonance || 0) >= getResonanceTarget(curStage);
  }

  function canPeelFake(state, cardId) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) {
      return { allowed: false, lockedBy: 'missing', reason: '卡册中尚未拥有该残卡' };
    }
    const nextStage = (entry.peelStage || 0) + 1;
    return getPeelUnlockRule(nextStage, state, entry);
  }

  function getReadyFakes(state) {
    return (state.collection || []).filter((e) => isFakeReadyToPeel(e, state));
  }

  function addFakeResonance(state, cardId, amount = 0) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    const isFake = def ? !!def.isFake : String(cardId).startsWith('fake_');
    const curStage = entry.peelStage || 0;

    if (!isFake || curStage >= 2) {
      const rule = curStage >= 2 ? getPeelUnlockRule(3, state) : null;
      return {
        cardId,
        resonance: entry.resonance || 0,
        target: getResonanceTarget(curStage),
        pct: curStage >= 2 ? 100 : 0,
        readyToPeel: false,
        justBecameReady: false,
        peelStage: curStage,
        lockedBy: rule ? rule.lockedBy : null,
        lockReason: rule ? rule.reason : ''
      };
    }

    const hasGourd = (state.relics || []).includes('jade_gourd');
    const gain = Math.max(0, Math.round(amount * (hasGourd ? 1.4 : 1.0)));
    const target = getResonanceTarget(curStage);
    const prev = entry.resonance || 0;
    const wasReady = isFakeReadyToPeel(entry, state);
    entry.resonance = clamp(prev + gain, 0, target);
    const pct = clamp(Math.round((entry.resonance / target) * 100), 0, 100);
    const stageRule = getPeelUnlockRule(curStage + 1, state);
    const readyToPeel = stageRule.allowed && entry.resonance >= target;
    saveState(state);

    return {
      cardId,
      prev,
      gain,
      resonance: entry.resonance,
      target,
      pct,
      readyToPeel,
      justBecameReady: !wasReady && readyToPeel,
      peelStage: curStage,
      lockedBy: stageRule.allowed ? null : stageRule.lockedBy,
      lockReason: stageRule.allowed ? '' : stageRule.reason
    };
  }

  function advanceFakePeel(state, cardId, newStage, opts = {}) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    const prevStage = entry.peelStage || 0;
    const requested = typeof newStage === 'number' ? Math.round(newStage) : prevStage + 1;

    // 严禁跨阶跳级或破入锁定的 3 阶 SSR
    const nextStage = Math.min(prevStage + 1, Math.max(prevStage, requested));
    if (requested > prevStage + 1 && requested >= 3) {
      const ssrRule = getPeelUnlockRule(3, state);
      return {
        blocked: true,
        allowed: false,
        cardId,
        prevStage,
        peelStage: prevStage,
        targetStage: requested,
        lockedBy: ssrRule.lockedBy,
        reason: ssrRule.reason,
        isSSR: false,
        reputation: state.reputation || 0
      };
    }

    if (nextStage <= prevStage) {
      return {
        blocked: false,
        allowed: true,
        cardId,
        prevStage,
        peelStage: prevStage,
        isSSR: prevStage >= 3,
        reputation: state.reputation || 0
      };
    }

    const rule = getPeelUnlockRule(nextStage, state, opts.bypassResonance ? null : entry);
    if (!rule.allowed) {
      return {
        blocked: true,
        allowed: false,
        cardId,
        prevStage,
        peelStage: prevStage,
        targetStage: nextStage,
        lockedBy: rule.lockedBy,
        reason: rule.reason,
        isSSR: false,
        reputation: state.reputation || 0
      };
    }

    entry.peelStage = nextStage;
    entry.resonance = 0;
    state.reputation = (state.reputation || 0) + (nextStage === 2 ? 25 : 15);
    saveState(state);

    return {
      blocked: false,
      allowed: true,
      cardId,
      prevStage,
      peelStage: entry.peelStage,
      isSSR: entry.peelStage >= 3,
      reputation: state.reputation
    };
  }

  function recordAttemptProgress(state, nodeId, pct) {
    if (!state.bestProgress) state.bestProgress = {};
    const cur = clamp(Math.round(Number(pct) || 0), 0, 100);
    const prevBest = state.bestProgress[nodeId] || 0;
    const bestPct = Math.max(prevBest, cur);
    state.bestProgress[nodeId] = bestPct;
    saveState(state);
    return {
      nodeId,
      currentPct: cur,
      prevBest,
      bestPct,
      isNewBest: cur > prevBest
    };
  }

  /* ==================== 胜负结算总入口 ==================== */
  function recordBattleWin(state, nodeId, opts = {}) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;

    const beforeUnlocked = new Set(NODES.filter((n) => isNodeUnlocked(state, n.id)).map((n) => n.id));
    const isFirstClear = !state.clearedNodes.includes(nodeId);
    if (isFirstClear) state.clearedNodes.push(nodeId);

    state.winCounts[nodeId] = (state.winCounts[nodeId] || 0) + 1;
    state.bestProgress[nodeId] = 100;
    state.lastBattleNodeId = nodeId;
    state.rumorIdx = (state.rumorIdx || 0) + 1;

    if (opts.risky && !state.riskyCleared.includes(nodeId)) {
      state.riskyCleared.push(nodeId);
    }

    const repEarned = Math.round((node.rewardRep || 15) * (opts.risky ? 1.5 : 1.0) * (isFirstClear ? 1.0 : 0.45));
    state.reputation = (state.reputation || 0) + repEarned;

    if (state.stats) {
      state.stats.totalWins = (state.stats.totalWins || 0) + 1;
      state.stats.totalFlips = (state.stats.totalFlips || 0) + (opts.flips || 0);
      state.stats.interrupts = (state.stats.interrupts || 0) + (opts.interrupts || 0);
    }

    const newlyUnlockedStyles = [];
    if (node.unlockStyle && !state.unlockedStyles.includes(node.unlockStyle)) {
      state.unlockedStyles.push(node.unlockStyle);
      newlyUnlockedStyles.push(node.unlockStyle);
    }
    let craftJustUnlocked = false;
    if (node.unlockCraft && !state.craftUnlocked) {
      state.craftUnlocked = true;
      craftJustUnlocked = true;
    }

    // 第二幕 Zoom-Out 解锁（打赢夏燃）
    let act2JustUnlocked = false;
    if (node.unlocksAct === 2 && (state.act || 1) < 2) {
      state.act = 2;
      state.actJustUnlocked = true;
      act2JustUnlocked = true;
    }

    // 伪标残卡实战共鸣成长：第一幕约 2~3 局攒满 60/60，第二幕约 2~3 局攒满 100/100
    const resonanceUpdates = [];
    const baseRes = (node.act >= 2 ? 34 : (node.isBoss ? 32 : 24)) + (opts.risky ? 10 : 0);
    for (const id of state.handIds || []) {
      const entry = getCollectionEntry(state, id);
      if (!entry) continue;
      entry.battles = (entry.battles || 0) + 1;
      const def = host.V4Cards?.CARD_MAP?.[id];
      const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
      if (isFake && entry.peelStage < 2) {
        const bonus = opts.activeCardId === id ? 8 : 0;
        const upd = addFakeResonance(state, id, baseRes + bonus);
        if (upd) resonanceUpdates.push(upd);
      }
    }

    const newlyUnlockedNodes = NODES
      .filter((n) => !beforeUnlocked.has(n.id) && isNodeUnlocked(state, n.id))
      .map((n) => n.id);

    let potResult = null;
    if (opts.addToPot) {
      const cfg = buildBattleConfig(nodeId, !!opts.risky);
      potResult = addWinToPot(state, cfg.rewardMao, cfg.rewardPackPts);
    }

    // 若已接入 V4Story，顺手附带里程碑加冕事件
    const crownEvent = host.V4Story && typeof host.V4Story.getCrownEvent === 'function'
      ? host.V4Story.getCrownEvent(nodeId, isFirstClear)
      : null;

    saveState(state);

    return {
      nodeId,
      isFirstClear,
      repEarned,
      reputationInfo: getReputationInfo(state.reputation),
      newlyUnlockedStyles,
      craftJustUnlocked,
      act2JustUnlocked,
      newlyUnlockedNodes,
      resonanceUpdates,
      potResult,
      crownEvent
    };
  }

  function recordBattleLoss(state, nodeId, progressPct = 0) {
    state.lastBattleNodeId = nodeId;
    if (state.stats) {
      state.stats.totalLosses = (state.stats.totalLosses || 0) + 1;
    }
    const progress = recordAttemptProgress(state, nodeId, progressPct);
    const busted = bustPot(state);
    const resonanceUpdates = [];
    if (progress.currentPct >= 45) {
      for (const id of state.handIds || []) {
        const entry = getCollectionEntry(state, id);
        const def = host.V4Cards?.CARD_MAP?.[id];
        const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
        if (isFake && entry && entry.peelStage < 2) {
          const upd = addFakeResonance(state, id, 12);
          if (upd) resonanceUpdates.push(upd);
        }
      }
    }
    saveState(state);
    return { progress, busted, resonanceUpdates };
  }

  function consumeActUnlockFlag(state) {
    const was = !!state.actJustUnlocked;
    state.actJustUnlocked = false;
    saveState(state);
    return was;
  }

  /* ==================== 工具格式化 ==================== */
  function formatMoney(mao = 0) {
    const n = Math.max(0, Math.round(mao));
    const y = Math.floor(n / 10);
    const m = n % 10;
    return y && m ? `${y}元${m}毛` : y ? `${y}元` : `${m}毛`;
  }

  host.V4World = {
    SAVE_KEY,
    LEGACY_SAVE_KEYS,
    SAVE_VERSION,
    POT_MULTIPLIERS,
    RESONANCE_TARGETS,
    STAR_MAX,
    STAR_NEED,
    STAR_MULT,
    SCHOOL_ALIAS_MAP,
    MOD_ALIAS_MAP,
    ACTS,
    STYLE_META,
    REPUTATION_RANKS,
    NODES,
    NODE_MAP,
    DISTANT_LANDMARKS,
    LANDMARK_MAP,
    MAP_PATHS,
    FALLBACK_MODS,
    FALLBACK_RELICS,

    // 存档与状态
    createInitialState,
    sanitizeState,
    loadState,
    saveState,
    resetSave,
    consumeActUnlockFlag,

    // 世界节点与日常氛围
    isNodeUnlocked,
    getRecommendedNodeId,
    getNodeStatus,
    getAllNodeStatuses,
    getReputationInfo,
    getNodeDialogue,
    getAmbientRumor,

    // 约战配置
    buildBattleConfig,
    getBattlePreview,

    // 连炸彩池
    getPotMultiplier,
    addWinToPot,
    bankPot,
    bustPot,

    // 构筑、改装与透明叠卡升星
    normalizeSchool,
    normalizeModId,
    getStarNeed,
    getStarMult,
    getModList,
    getRelicList,
    getModById,
    getRelicById,
    rollDraftChoices,
    applyDraftChoice,
    getCollectionEntry,
    addCardToCollection,
    addCardOrShard,
    equipCardToHand,
    applyModToCard,

    // 分幕伪标破壳锁与实战共鸣
    getMaxAllowedPeelStage,
    getPeelUnlockRule,
    canPeelFake,
    getResonanceTarget,
    isFakeReadyToPeel,
    getReadyFakes,
    addFakeResonance,
    advanceFakePeel,
    recordAttemptProgress,
    recordBattleWin,
    recordBattleLoss,

    // 工具
    formatMoney
  };
})(globalThis);
