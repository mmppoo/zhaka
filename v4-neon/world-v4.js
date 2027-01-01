/* 《这卡我炸定了》v5.0.0 · 世界地图、P5 成绩感与荣誉体系（评级 / 生涯纪录 / 实绩战痕 / 战利品黑墙）与分幕破壳铁锁
 * 挂载：window.V4World / globalThis.V4World
 * 核心升级：
 * - 存档升级至 zk.v50.p5.save（SAVE_VERSION = 5），平滑迁移 zk.v44.neon.save / zk.v43.neon.save / zk.v42.neon.save
 * - 4 大成绩感系统：
 *   1. 据点最高评级 state.nodeGrades + 实时评分 evaluateBattleGrade(stats)（S+ 炸穿神掌 / S 绝杀 / A 狠人 / B 过关 + 炫耀勋章）
 *   2. 生涯巅峰纪录 state.records（bestShotDmg / bestSingleFlip / bestStreak / totalWins / totalFlips / totalSweetHits / totalSPlus）+ 破纪录检测 newRecords
 *   3. 卡片永久「实绩战痕」entry.scars（bossKills / totalFlips / bestDmg）+ 自动战后烙印
 *   4. 基地「手下败将战利品黑墙」state.trophies + 3x3 征服矩阵 getTrophyWall(state)
 * - 全面切换为《炽灵纪元 · 潮兽卡》与老院子烟火气语境，100% 保持 28 张内部卡片 ID 兼容与 SSR 五重防偷跑铁锁
 */
(function (host) {
  'use strict';

  const SAVE_KEY = 'zk.v50.p5.save';
  const LEGACY_SAVE_KEYS = ['zk.v44.neon.save', 'zk.v43.neon.save', 'zk.v42.neon.save'];
  const SAVE_VERSION = 5;
  const POT_MULTIPLIERS = [1.0, 1.8, 2.8, 4.0];

  // 伪标实战共鸣门槛：0→1阶(SR) 需 60，1→2阶(UR) 需 100，2→3阶(SSR) 永久锁死于云端天外擂国运之战
  const RESONANCE_TARGETS = [60, 100, 150];

  // 叠卡升级配置（1级 → 2级 需 2 张同名碎片，2级 → 3级 需 3 张同名碎片，满级 3级）
  const STAR_MAX = 3;
  const STAR_NEED = [0, 2, 3];
  const STAR_MULT = [1.0, 1.0, 1.32, 1.72];

  // 随通关推进暴涨的围观人数阶梯（0~9 个对战据点首通里程碑）
  const CROWD_MILESTONES = [0, 5, 16, 35, 68, 110, 175, 260, 340, 420];

  // 独立高清单图立绘路径辅助
  function getRivalPortrait(idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0) return 'assets/rivals/r0.webp';
    const safe = Math.max(0, Math.min(8, Math.floor(n)));
    return `assets/rivals/r${safe}.webp`;
  }

  /* ==================== P5 战后评级体系 & 生涯纪录配置 ==================== */
  const GRADE_ORDER = ['B', 'A', 'S', 'S+'];
  const BATTLE_GRADES = {
    'S+': { id: 'S+', rank: 4, label: '炸穿神掌', sub: 'ALL-OUT PERFECTION', color: '#ffd43b', accent: '#e60012' },
    'S':  { id: 'S',  rank: 3, label: '绝杀',     sub: 'SHOWTIME CLEAR',     color: '#ff5533', accent: '#e60012' },
    'A':  { id: 'A',  rank: 2, label: '狠人',     sub: 'CLEAN KNOCKOUT',     color: '#3ce8d5', accent: '#12151c' },
    'B':  { id: 'B',  rank: 1, label: '过关',     sub: 'STAGE CLEARED',      color: '#cfd6e2', accent: '#232834' }
  };

  const RECORD_LABELS = {
    bestShotDmg:    { key: 'bestShotDmg',    label: '单掌最高伤害', unit: '' },
    bestSingleFlip: { key: 'bestSingleFlip', label: '单掌最多连翻', unit: '张' },
    bestStreak:     { key: 'bestStreak',     label: '最长连炸纪录', unit: '连' },
    totalSPlus:     { key: 'totalSPlus',     label: 'S+ 炸穿神掌',  unit: '次' }
  };

  // 战书纸质与视觉规格表（按 P5 预告函与老院子段位递进升级）
  const PAPER_STYLES = {
    chalk:       { id: 'chalk',       label: '夕阳井盖邀拍',     accent: '#ff4d4d', stampBg: '#e60012', paperBg: '#1c1d24' },
    notebook:    { id: 'notebook',    label: '黑红作业本战书',   accent: '#ffcf4d', stampBg: '#e60012', paperBg: '#f6eedb' },
    oil_note:    { id: 'oil_note',    label: '机油涂鸦战书',     accent: '#ff7a33', stampBg: '#b83214', paperBg: '#eadcc3' },
    grid_note:   { id: 'grid_note',   label: '学霸方格测卡函',   accent: '#3ce8d5', stampBg: '#126b73', paperBg: '#eaf6f5' },
    red_banner:  { id: 'red_banner',  label: '篮球场猩红战帖',   accent: '#ff3b3b', stampBg: '#b80f18', paperBg: '#6e1116' },
    street_warn: { id: 'street_warn', label: '跨街踢馆警告贴',   accent: '#ff9b38', stampBg: '#c93a12', paperBg: '#f3e1c4' },
    wax_seal:    { id: 'wax_seal',    label: '火漆秘封鉴卡函',   accent: '#b87cff', stampBg: '#7a1939', paperBg: '#22172b' },
    bounty_bill: { id: 'bounty_bill', label: '夜市重金悬赏令',   accent: '#ffd43b', stampBg: '#c44d0e', paperBg: '#332011' },
    gold_edict:  { id: 'gold_edict',  label: '少年宫黑金预告帖', accent: '#ffe066', stampBg: '#b31217', paperBg: '#191417' }
  };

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
      color: '#3ce8d5',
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
      color: '#ff5533',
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
      color: '#b87cff',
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
      color: '#ffb830',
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
      color: '#3ce8d5',
      tile: 5,
      desc: '撞卡与撞沿伤害 ×1.55，滑行加速。'
    },
    {
      id: 'jade_gourd',
      name: '青玉挂坠',
      tag: '回旋尾流',
      color: '#78f5a3',
      tile: 6,
      desc: '尾流伤害 ×1.35，伪标实战共鸣更快。'
    },
    {
      id: 'iron_beads',
      name: '铁珠手串',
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

  /* ==================== 两幕区域、7 阶少年江湖位阶与手法表 ==================== */
  const ACTS = {
    1: {
      id: 1,
      name: '梧桐老院子',
      sub: '第一幕 · 放学后的夕阳井盖',
      zoom: 1.72,
      focusX: 0.525,
      focusY: 0.80,
      ambience: '夕阳斜照红砖老院，井盖边围满举着《炽灵纪元》卡盒的小孩。'
    },
    2: {
      id: 2,
      name: '青藤街区',
      sub: '第二幕 · 踏出院门闯全街',
      zoom: 1.0,
      focusX: 0.50,
      focusY: 0.50,
      ambience: '跨出老院子北门，实验小学、文具街、夜市与少年宫尽收眼底！'
    }
  };

  // 7 阶少年江湖位阶（接地气老院子 → 青藤街区 → 准国运黑马）
  const REPUTATION_RANKS = [
    {
      level: 0,
      min: 0,
      title: "井盖新手",
      badge: "放学后",
      crowdMin: 0,
      crowdLabel: "邻居",
      desc: "阿满在井盖边摆好了第一局。",
      cheers: [
        "阿满说快点，冰棍快化了。",
        "风一吹，最薄那张卡先动了。"
      ]
    },
    {
      level: 1,
      min: 16,
      title: "院里新面孔",
      badge: "第一次赢",
      crowdMin: 5,
      crowdLabel: "楼下的朋友",
      desc: "围观的小伙伴已经记住了你的名字。",
      cheers: [
        "石头在树下等你，手里抱着本字典。",
        "阿满还在学你刚才那一下。"
      ]
    },
    {
      level: 2,
      min: 38,
      title: "树下小名人",
      badge: "初露身手",
      crowdMin: 16,
      crowdLabel: "院子里的孩子",
      desc: "树荫下的空地成了大家约你拍卡的地方。",
      cheers: [
        "小漆带了铅笔，说要把卡纹拓下来。",
        "雨桐在本子上给你留了一页。"
      ]
    },
    {
      level: 3,
      min: 115,
      title: "梧桐院主力",
      badge: "代表老院",
      crowdMin: 110,
      crowdLabel: "院里的邻居",
      desc: "小区的孩子们推选你去参加街区赛。",
      cheers: [
        "阿满把最前面的小板凳留给你了。",
        "北门外有几个学生在打听你的名字。"
      ]
    },
    {
      level: 4,
      min: 165,
      title: "街区新秀",
      badge: "街头切磋",
      crowdMin: 175,
      crowdLabel: "街边观众",
      desc: "青藤街的卡摊上开始有人讨论你的手法。",
      cheers: [
        "文具街那盏验卡灯一直开着。",
        "天桥底下，厚卡垒得比汽水瓶还高。"
      ]
    },
    {
      level: 5,
      min: 305,
      title: "青藤街名手",
      badge: "街区赛",
      crowdMin: 420,
      crowdLabel: "街区观众",
      desc: "少年宫的签到板上，有人把你的名字圈了出来。",
      cheers: [
        "少年宫今天加了两排折叠椅。",
        "前排的孩子都在找你那张灰卡。"
      ]
    },
    {
      level: 6,
      min: 400,
      title: "江城新星",
      badge: "江城来信",
      crowdMin: 520,
      crowdLabel: "跨区观众",
      desc: "江城的队员也来打听你的下一场比赛。",
      cheers: [
        "对岸来的信，地址只写了旧井盖。",
        "阿满说，下回过江也要给他留个座。"
      ]
    }
  ];

  const RANKS = REPUTATION_RANKS;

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

  const STYLE_META = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', unlockFrom: null,    unlockText: '开局掌握' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', unlockFrom: 'lid',   unlockText: '赢过阿满后解锁' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', unlockFrom: 'shade', unlockText: '赢过石头后解锁' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', unlockFrom: 'rain',  unlockText: '赢过雨桐后解锁' }
  };

  /* ==================== 真实两幕世界地图 10 大据点（含独立单图立绘与本命战利品卡 ID） ==================== */
  const NODES = [
    // ---------- 第一幕：梧桐老院子（6 个据点） ----------
    {
      id: 'lid',
      act: 1,
      type: 'battle',
      triggerType: 'tease',
      triggerTag: '开拍',
      paperStyle: 'chalk',
      dispatchId: 'dispatch_lid',
      signatureCardId: 'r_horse',
      crowdTarget: 5,
      name: '旧井盖',
      shortName: '旧井盖',
      place: '梧桐老院子 · 旧井盖',
      stageName: '第一局',
      kid: '阿满',
      kidTitle: '楼下的发小',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      x: 0.32,
      y: 0.895,
      landmark: 'manhole',
      defaultStyle: 'cup',
      requiresNodes: [],
      unlockRewardText: '学会扣角，可以撬起贴地的卡。',
      unlockStyle: 'knuckle',
      rewardMao: 5,
      rewardPackPts: 25,
      rewardRep: 18,
      intro: '我摆三张，你有五拍。全翻过来就算你赢。',
      winLine: '阿满教会了你扣角。',
      dailyLine: '书包扔这儿！太阳还照着井盖，够咱俩来一局。',
      clearedLine: '树底下那个背着球的，是石头。',
      rumors: ['书包扔这儿！太阳还照着井盖，够咱俩来一局。', '按在翘边外侧，向外拖动再松手。'],
      shortcutHint: '按在翘边外侧，向外拖动再松手。'
    },
    {
      id: 'shade',
      act: 1,
      type: 'battle',
      triggerType: 'ambush',
      triggerTag: '邀约',
      paperStyle: 'notebook',
      dispatchId: 'dispatch_shade',
      signatureCardId: 'nr_axe',
      crowdTarget: 16,
      name: '三号楼树荫',
      shortName: '树荫下',
      place: '梧桐老院子 · 三号楼树荫',
      stageName: '树下的厚卡',
      kid: '石头',
      kidTitle: '三号楼的守擂人',
      avatarIdx: 1,
      portrait: getRivalPortrait(1),
      x: 0.275,
      y: 0.74,
      landmark: 'tree_shade',
      defaultStyle: 'knuckle',
      requiresNodes: ['lid'],
      lockHint: '先在旧井盖赢下发小阿满，石头才会带人堵门拍出作业本战书',
      unlockRewardText: '学会斜切，适合打湿卡。',
      unlockStyle: 'slice',
      rewardMao: 6,
      rewardPackPts: 30,
      rewardRep: 22,
      intro: '我把卡压平了。你能把角撬起来吗？',
      winLine: '石头教会了你斜切。',
      dailyLine: '阿满说你会找翘边。我这几张夹书里压了一宿，来试试？',
      clearedLine: '滑梯那头跟巷口都能去拍卡了。',
      rumors: ['阿满说你会找翘边。我这几张夹书里压了一宿，来试试？', '先扣角，再用拱掌掀翻它。'],
      shortcutHint: '先扣角，再用拱掌掀翻它。'
    },
    {
      id: 'kiosk',
      act: 1,
      type: 'shop',
      canShop: true,
      name: '沈婆婆小卖部',
      shortName: '小卖部',
      place: '梧桐老院子 · 沈婆婆小卖部',
      stageName: '撕包 · 一毛筐',
      kid: '沈婆婆',
      kidTitle: '红白雨棚老江湖',
      avatarIdx: -1,
      portrait: 'assets/aunt-shen.webp',
      x: 0.51,
      y: 0.85,
      landmark: 'kiosk',
      requiresNodes: [],
      unlockRewardText: '五毛潮灵包 / 一元闪膜包 / 一毛散卡筐',
      rewardMao: 0,
      rewardPackPts: 0,
      rewardRep: 0,
      intro: '沈婆婆笑道：「红塑料一毛筐刚倒新残卡，五毛《炽灵纪元》管够！」',
      winLine: '先去一毛筐掂掂沉手漏货，再上柜台撕包叠星暴涨力道！',
      dailyLine: '沈婆婆笑道：「红塑料一毛筐刚倒新残卡，五毛《炽灵纪元》管够！」',
      clearedLine: '彩池揣兜就来撕两包潮灵卡，叠卡升级战力暴涨！',
      rumors: [
        '一毛筐昨晚倒进批沉手老货，里头藏着发烫残卡。',
        '小卖部暖黄灯泡亮着，沈婆婆正擦玻璃柜台等你放学。'
      ],
      shortcutHint: '一毛筐超 11g 带裂纹发烫的，准是零号伪标残卡！'
    },
    {
      id: 'slide',
      act: 1,
      type: 'battle',
      triggerType: 'letter',
      triggerTag: '邀约',
      paperStyle: 'oil_note',
      dispatchId: 'dispatch_slide',
      signatureCardId: 'nr_oil',
      crowdTarget: 35,
      name: '滑梯沙坑',
      shortName: '滑梯坑',
      place: '梧桐老院子 · 滑梯沙坑',
      stageName: '滑梯边的油印',
      kid: '小漆',
      kidTitle: '会修单车的小漆',
      avatarIdx: 6,
      portrait: getRivalPortrait(6),
      x: 0.71,
      y: 0.75,
      landmark: 'slide_pit',
      defaultStyle: 'cup',
      requiresNodes: ['shade'],
      lockHint: '先打穿三号楼石头，小漆才会往井盖贴机油战书',
      unlockRewardText: '在油渍上试试火系卡。',
      rewardMao: 7,
      rewardPackPts: 32,
      rewardRep: 24,
      intro: '那几块油渍，正好拿火系卡试试。',
      winLine: '小漆把沾油的纸翻过来，背面烙着细小的鳞片。',
      dailyLine: '我把一张卡掉进了油里。拿纸擦了半天，怎么还黏在地上？',
      clearedLine: '雨桐在巷口记下了刚才的动静。',
      rumors: ['我把一张卡掉进了油里。拿纸擦了半天，怎么还黏在地上？', '火系拍中油渍，附近的卡也会被掀起。'],
      shortcutHint: '火系拍中油渍，附近的卡也会被掀起。'
    },
    {
      id: 'rain',
      act: 1,
      type: 'battle',
      triggerType: 'invite',
      triggerTag: '邀约',
      paperStyle: 'grid_note',
      dispatchId: 'dispatch_rain',
      signatureCardId: 'nr_rain',
      crowdTarget: 68,
      name: '巷口雨地',
      shortName: '巷口雨地',
      place: '梧桐老院子 · 巷口雨地',
      stageName: '一道拐弯的闪电',
      kid: '雨桐',
      kidTitle: '随身带着方格本',
      avatarIdx: 3,
      portrait: getRivalPortrait(3),
      x: 0.49,
      y: 0.66,
      landmark: 'rain_puddle',
      defaultStyle: 'slice',
      requiresNodes: ['shade'],
      lockHint: '先掀翻三号楼石头领悟「斜切」，雨桐才会递方格测卡函',
      unlockRewardText: '学会飞卡，可以把自己的卡留在场上。',
      unlockStyle: 'throw',
      unlockCraft: true,
      rewardMao: 8,
      rewardPackPts: 36,
      rewardRep: 26,
      intro: '湿卡贴得紧。用斜切，或换雷系卡。',
      winLine: '雨桐教会了你飞卡。',
      dailyLine: '别绕那摊水。你来，我给你看个会拐弯的闪电。',
      clearedLine: '篮球场上的人都在等最后一局。',
      rumors: ['别绕那摊水。你来，我给你看个会拐弯的闪电。', '雷系卡击中水洼，能震起别的湿卡。'],
      shortcutHint: '雷系卡击中水洼，能震起别的湿卡。'
    },
    {
      id: 'court',
      act: 1,
      type: 'boss',
      isBoss: true,
      triggerType: 'arena_call',
      triggerTag: '决赛',
      paperStyle: 'red_banner',
      dispatchId: 'dispatch_court',
      signatureCardId: 'sr_bull',
      crowdTarget: 110,
      name: '傍晚篮球场',
      shortName: '篮球场',
      place: '梧桐老院子 · 傍晚篮球场',
      stageName: '路灯下的决赛',
      kid: '夏燃',
      kidTitle: '老院子的队长',
      avatarIdx: 2,
      portrait: getRivalPortrait(2),
      x: 0.775,
      y: 0.845,
      landmark: 'basketball_court',
      defaultStyle: 'cup',
      requiresNodes: ['shade', 'slide', 'rain'],
      lockHint: '先连克石头、小漆与雨桐，夏燃才会在傍晚篮球场挂红帖叫阵',
      unlockRewardText: '走出北门，前往青藤街区。',
      unlocksAct: 2,
      rewardMao: 15,
      rewardPackPts: 55,
      rewardRep: 48,
      intro: '场上有八张卡，先找能连着翻的。',
      winLine: '夏燃把老院子的参赛牌交给了你。',
      dailyLine: '路灯亮了，场地还空着。来打一场，赢的人代表咱们院。',
      clearedLine: '穿过北门，就到青藤街了。',
      rumors: ['路灯亮了，场地还空着。来打一场，赢的人代表咱们院。', '连翻攒够两格气势，就能加力或续拍。'],
      shortcutHint: '连翻攒够两格气势，就能加力或续拍。'
    },

    // ---------- 第二幕：青藤街区（4 个街区据点） ----------
    {
      id: 'school',
      act: 2,
      type: 'battle',
      triggerType: 'ambush',
      triggerTag: '邀约',
      paperStyle: 'street_warn',
      dispatchId: 'dispatch_school',
      signatureCardId: 'sr_bird',
      crowdTarget: 175,
      name: '实验小学后门',
      shortName: '实验小学',
      place: '青藤街区 · 实验小学后门',
      stageName: '校门口的快局',
      kid: '飞仔',
      kidTitle: '实验小学的快手',
      avatarIdx: 4,
      portrait: getRivalPortrait(4),
      x: 0.28,
      y: 0.49,
      landmark: 'school_gate',
      defaultStyle: 'throw',
      requiresNodes: ['court'],
      lockHint: '先称霸梧桐老院子踏出北门，飞仔才会带高年级跨街堵路',
      unlockRewardText: '通往天桥夜市的路开了。',
      rewardMao: 14,
      rewardPackPts: 45,
      rewardRep: 35,
      intro: '卡摆得散，留意远处的角。',
      winLine: '飞仔在小队名单上添了你的名字。',
      dailyLine: '你就是从北门过来的？我刚摆好一桌，趁保安大叔关门前来一局。',
      clearedLine: '可以去天桥夜市找高远了。',
      rumors: ['你就是从北门过来的？我刚摆好一桌，趁保安大叔关门前来一局。', '用飞卡够到远处的目标。'],
      shortcutHint: '用飞卡够到远处的目标。'
    },
    {
      id: 'alley',
      act: 2,
      type: 'hybrid',
      canShop: true,
      shopPackId: 'street20',
      triggerType: 'appraise',
      triggerTag: '邀约',
      paperStyle: 'wax_seal',
      dispatchId: 'dispatch_alley',
      signatureCardId: 'pr_snake',
      crowdTarget: 260,
      name: '文具一条街',
      shortName: '文具街',
      place: '青藤街区 · 文具一条街',
      stageName: '放大镜下的零',
      kid: '白砚',
      kidTitle: '文具街的鉴卡师',
      avatarIdx: 5,
      portrait: getRivalPortrait(5),
      x: 0.64,
      y: 0.59,
      landmark: 'stationery_alley',
      defaultStyle: 'slice',
      requiresNodes: ['court'],
      lockHint: '打赢夏燃跨出老院子后开放文具一条街与秘藏机甲包',
      unlockRewardText: '查清灰卡的编号。',
      rewardMao: 16,
      rewardPackPts: 50,
      rewardRep: 38,
      intro: '水洼隔开了，选对落点再拍。',
      winLine: '白砚认出了卡背那道钢印。',
      dailyLine: '把灰卡带过来。台灯底下看不到的纹路，拍起来才能看清。',
      clearedLine: '那枚“0”是第一批试印卡的编号。',
      rumors: ['把灰卡带过来。台灯底下看不到的纹路，拍起来才能看清。', '观察水洼的位置，再换雷系卡。'],
      shortcutHint: '观察水洼的位置，再换雷系卡。'
    },
    {
      id: 'bridge',
      act: 2,
      type: 'battle',
      triggerType: 'bounty',
      triggerTag: '邀约',
      paperStyle: 'bounty_bill',
      dispatchId: 'dispatch_bridge',
      signatureCardId: 'ur_xiangyu',
      crowdTarget: 340,
      name: '天桥夜市',
      shortName: '天桥夜市',
      place: '青藤街区 · 天桥夜市',
      stageName: '夜市的最后一摊',
      kid: '高远',
      kidTitle: '天桥夜市的摊主',
      avatarIdx: 7,
      portrait: getRivalPortrait(7),
      x: 0.81,
      y: 0.47,
      landmark: 'overpass_night',
      defaultStyle: 'knuckle',
      requiresNodes: ['school'],
      requiresAnyNodes: ['school', 'alley'],
      lockHint: '先在青藤街区赢下飞仔或白砚，天桥夜市才会对你悬赏叫板',
      unlockRewardText: '拿到夜市的参赛章。',
      rewardMao: 20,
      rewardPackPts: 55,
      rewardRep: 44,
      intro: '用铁系卡撞厚卡，看看能带动几张。',
      winLine: '高远给你的参赛牌盖了最后一个章。',
      dailyLine: '收摊前我都在天桥边。最厚的一摞卡，等你来挑个角。',
      clearedLine: '少年宫的签到处亮着灯。',
      rumors: ['收摊前我都在天桥边。最厚的一摞卡，等你来挑个角。', '从侧面撞厚卡，让它滑向别的卡。'],
      shortcutHint: '从侧面撞厚卡，让它滑向别的卡。'
    },
    {
      id: 'palace',
      act: 2,
      type: 'boss',
      isBoss: true,
      triggerType: 'grand_letter',
      triggerTag: '决赛',
      paperStyle: 'gold_edict',
      dispatchId: 'dispatch_palace',
      signatureCardId: 'mr_sword',
      crowdTarget: 420,
      name: '少年宫擂台',
      shortName: '少年宫',
      place: '青藤街区 · 少年宫擂台',
      stageName: '青藤街区决赛',
      kid: '陆峥',
      kidTitle: '街区赛的卫冕冠军',
      avatarIdx: 8,
      portrait: getRivalPortrait(8),
      x: 0.73,
      y: 0.39,
      landmark: 'youth_palace',
      defaultStyle: 'cup',
      requiresNodes: ['school', 'alley', 'bridge'],
      lockHint: '先在青藤街区连克飞仔、白砚与高远，陆峥才会派人送黑金请柬',
      unlockRewardText: '赢下街区决赛，读完第二幕。',
      rewardMao: 30,
      rewardPackPts: 85,
      rewardRep: 80,
      intro: '有两张红框卡，先看哪张先出招。',
      winLine: '你拿到了青藤街区的参赛证。',
      dailyLine: '青藤街区最后一场。把你最熟的三张卡带来，我在少年宫等你。',
      clearedLine: '江对岸，下一场比赛的灯已经亮了。',
      rumors: ['青藤街区最后一场。把你最熟的三张卡带来，我在少年宫等你。', '先翻倒计时短的红框卡。'],
      shortcutHint: '先翻倒计时短的红框卡。'
    }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const BATTLE_NODE_ORDER = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];

  // 邀约与战前页共用地图上的人物、位置和解锁条件。邀约只决定故事的出场顺序。
  const INVITATIONS = [
    ["lid","阿满在楼下等你","书包扔这儿！太阳还照着井盖，够咱俩来一局。","放学了",[]],
    ["shade","石头给你留了个位","阿满说你会找翘边。我这几张夹书里压了一宿，来试试？","树下见",["lid"]],
    ["slide","小漆想借你一道火","我把一张卡掉进了油里。拿纸擦了半天，怎么还黏在地上？","滑梯旁",["shade"]],
    ["rain","雨桐在巷口撑着伞","别绕那摊水。你来，我给你看个会拐弯的闪电。","巷口见",["shade","slide"]],
    ["court","夏燃把球放下了","路灯亮了，场地还空着。来打一场，赢的人代表咱们院。","院子决赛",["shade","slide","rain"]],
    ["school","飞仔在校门口招手","你就是从北门过来的？我刚摆好一桌，趁保安大叔关门前来一局。","校门口",["court"]],
    ["alley","白砚擦亮了放大镜","把灰卡带过来。台灯底下看不到的纹路，拍起来才能看清。","文具街",["court","school"]],
    ["bridge","高远请你来夜市","收摊前我都在天桥边。最厚的一摞卡，等你来挑个角。","天桥夜市",["alley"]],
    ["palace","陆峥留了一张空椅子","青藤街区最后一场。把你最熟的三张卡带来，我在少年宫等你。","街区决赛",["school","alley","bridge"]]
  ];
  const DISPATCH_EVENTS = INVITATIONS.map(([nodeId, title, quote, kind, requiresCleared]) => {
    const n = NODE_MAP[nodeId];
    return {
      id: n.dispatchId, nodeId, act: n.act, triggerType: n.triggerType,
      kind, badge: n.place, stamp: n.triggerTag, rival: n.kid,
      avatarIdx: n.avatarIdx, portrait: n.portrait, paperStyle: n.paperStyle,
      place: n.place, title, quote, acceptText: `和${n.kid}拍一局`, scenePanel: null, requiresCleared
    };
  });
  function getDispatchList() { return DISPATCH_EVENTS; }
  const DISPATCH_MAP = Object.fromEntries(DISPATCH_EVENTS.map((d) => [d.id, d]));

  /* ==================== 远方史诗锁雾地标（Zoom-Out 大世界远景） ==================== */
  const DISTANT_LANDMARKS = [
    {
      id: 'jiang',
      name: '江城大桥',
      subtitle: '第三幕 · 江城市赛',
      x: 0.44,
      y: 0.25,
      icon: 'bridge',
      unlockHint: '加冕青藤街区王后，跨江迎接全市潮灵高手。',
      teaser: '赤红斜拉索横跨暮色江面，对岸码头聚着全市老牌狠人。'
    },
    {
      id: 'arena',
      name: '江城体育馆',
      subtitle: '第四幕 · 全国大赛',
      x: 0.84,
      y: 0.24,
      icon: 'stadium',
      unlockHint: '制霸江城市赛后解锁全国穹顶赛馆。',
      teaser: '万众聚光灯下的全国主馆，顶级黑金潮灵卡在此交锋。'
    },
    {
      id: 'heaven',
      name: '云端天外擂',
      subtitle: '终章 · 国运之战 SSR',
      x: 0.79,
      y: 0.11,
      icon: 'spire',
      unlockHint: '踏上「云端天外擂 · 国运之战」方可唤醒零号母版终极 SSR 真身！',
      teaser: '云海之上的金色天外擂，标 0 废卡的终极 SSR 真身将于此解封。'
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

  /* ==================== 物理战阵配置生成器（100% 保持 28 个内部卡片 ID 兼容） ==================== */
  const BATTLE_BLUEPRINTS = {
    lid: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '我摆三张，你有五拍。全翻过来就算你赢。',
      introRisky: '按在翘边外侧，向外拖动再松手。',
      winSafe: '阿满教会了你扣角。',
      winRisky: '多压了一张厚卡，还是叫你翻过来了！',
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
      enemyMove: { move: 'armor', turns: 2, name: '叠纸加固', desc: '2 拍后加固两张厚实的卡' },
      introSafe: '我把卡压平了。你能把角撬起来吗？',
      introRisky: '先扣角，再用拱掌掀翻它。',
      winSafe: '石头教会了你斜切。',
      winRisky: '这摞里还夹了一层硬纸，亏你找得到缝。',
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
      enemyMove: { move: 'oil', turns: 2, name: '泼油造滑', desc: '2 拍后地上会多一摊油' },
      introSafe: '那几块油渍，正好拿火系卡试试。',
      introRisky: '火系拍中油渍，附近的卡也会被掀起。',
      winSafe: '小漆把沾油的纸翻过来，背面烙着细小的鳞片。',
      winRisky: '多摆一张，反倒让你借了力。',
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
      enemyMove: { move: 'wet', turns: 2, name: '泼水增膜', desc: '2 拍后所有卡都会变湿' },
      introSafe: '湿卡贴得紧。用斜切，或换雷系卡。',
      introRisky: '雷系卡击中水洼，能震起别的湿卡。',
      winSafe: '雨桐教会了你飞卡。',
      winRisky: '多一张厚卡也拦不住这道闪电。',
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
      enemyMove: { move: 'press', turns: 2, name: '旋风压阵', desc: '2 拍后会压平所有翘角' },
      introSafe: '场上有八张卡，先找能连着翻的。',
      introRisky: '连翻攒够两格气势，就能加力或续拍。',
      winSafe: '夏燃把老院子的参赛牌交给了你。',
      winRisky: '这场比平常还少一拍。你把时间算得真准。',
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
      enemyMove: { move: 'press', turns: 3, name: '扫堂压角', desc: '3 拍后会压平所有翘角' },
      introSafe: '卡摆得散，留意远处的角。',
      introRisky: '用飞卡够到远处的目标。',
      winSafe: '飞仔在小队名单上添了你的名字。',
      winRisky: '只剩这么几拍，你居然一张也没漏。',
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
      enemyMove: { move: 'wet', turns: 2, name: '双池覆水', desc: '2 拍后会把场上的卡打湿' },
      introSafe: '水洼隔开了，选对落点再拍。',
      introRisky: '观察水洼的位置，再换雷系卡。',
      winSafe: '白砚认出了卡背那道钢印。',
      winRisky: '这么短的时间里，连两边的水纹都看清了？',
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
      enemyMove: { move: 'armor', turns: 2, name: '铁壁重铸', desc: '2 拍后加固两张厚实的卡' },
      introSafe: '用铁系卡撞厚卡，看看能带动几张。',
      introRisky: '从侧面撞厚卡，让它滑向别的卡。',
      winSafe: '高远给你的参赛牌盖了最后一个章。',
      winRisky: '七年了，我头一次看见这么多厚卡一起动。',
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
      enemyMove: { move: 'press', turns: 2, name: '龙威压阵', desc: '两个红框分别压平翘角、加固卡片' },
      introSafe: '有两张红框卡，先看哪张先出招。',
      introRisky: '先翻倒计时短的红框卡。',
      winSafe: '你拿到了青藤街区的参赛证。',
      winRisky: '两处红框，九张还不够你拍的。下回我再添一张。',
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
      triggerType: node.triggerType || 'tease',
      paperStyle: node.paperStyle || 'chalk',
      name: node.stageName,
      place: node.place,
      kid: node.kid,
      kidTitle: node.kidTitle,
      avatarIdx: node.avatarIdx,
      portrait: node.portrait || getRivalPortrait(node.avatarIdx),
      signatureCardId: node.signatureCardId || cards[0]?.cardId || 'r_horse',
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

  /* ==================== 叠卡升级工具与永久「实绩战痕」数据结构 ==================== */
  function getStarNeed(stars = 1) {
    const s = clamp(Math.round(Number(stars) || 1), 1, STAR_MAX);
    return STAR_NEED[s] || 0;
  }

  function getStarMult(stars = 1) {
    const s = clamp(Math.round(Number(stars) || 1), 1, STAR_MAX);
    return STAR_MULT[s] || 1.0;
  }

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

  /* ==================== 成绩感核心 #1：实时 P5 战后评级 evaluateBattleGrade ==================== */
  function compareGrades(a, b) {
    const ra = BATTLE_GRADES[a]?.rank || 0;
    const rb = BATTLE_GRADES[b]?.rank || 0;
    return ra - rb;
  }

  function evaluateBattleGrade(stats = {}) {
    const shotsMax = Math.max(1, Math.round(Number(stats.shotsMax) || 5));
    const shotsLeft = clamp(Math.round(Number(stats.shotsLeft) || 0), 0, shotsMax);
    const shotsUsed = Math.max(1, Math.round(Number(stats.shotsUsed) || Math.max(1, shotsMax - shotsLeft)));
    const sweetHits = Math.max(0, Math.round(Number(stats.sweetHits) || 0));
    const maxSingleFlip = Math.max(0, Math.round(Number(stats.maxSingleFlip) || 0));
    const maxShotDmg = Math.max(0, Math.round(Number(stats.maxShotDmg) || 0));
    const risky = !!stats.risky;
    const interruptedCount = typeof stats.interrupted === 'number'
      ? Math.max(0, Math.round(stats.interrupted))
      : (stats.interrupted ? 1 : Math.max(0, Math.round(Number(stats.interrupts) || 0)));
    const synergyCount = Math.max(0, Math.round(Number(stats.synergyCount) || 0));
    const underdog = !!stats.underdog;

    const effRatio = clamp(shotsLeft / shotsMax, 0, 1);
    const sweetRatio = clamp(sweetHits / shotsUsed, 0, 1);

    let score = 45;
    score += Math.round(effRatio * 25);
    score += Math.round(sweetRatio * 18);
    if (maxSingleFlip >= 3) score += 16;
    else if (maxSingleFlip === 2) score += 9;
    if (maxShotDmg >= 180) score += 10;
    else if (maxShotDmg >= 120) score += 6;
    else if (maxShotDmg >= 75) score += 3;
    if (risky) score += 14;
    if (interruptedCount > 0) score += 10;
    score += Math.min(12, synergyCount * 4);
    if (shotsUsed <= 2) score += 8;

    let grade = 'B';
    if (score >= 100) grade = 'S+';
    else if (score >= 82) grade = 'S';
    else if (score >= 62) grade = 'A';

    const meta = BATTLE_GRADES[grade];

    // 提炼 2~3 条极具炫耀感的 P5 勋章标签
    const badges = [];
    const addBadge = (tag) => {
      if (tag && !badges.includes(tag) && badges.length < 3) badges.push(tag);
    };

    if (maxSingleFlip >= 3) addBadge(maxSingleFlip >= 4 ? '一掌清片' : '一掌三翻');
    if (shotsUsed > 0 && sweetHits >= shotsUsed) addBadge('满巧劲');
    if (risky) addBadge('豪赌反杀');
    if (interruptedCount > 0) addBadge('零伤破招');
    if (underdog) addBadge('越阶羞辱');
    if (shotsUsed <= 2) addBadge('闪电速通');
    if (synergyCount >= 2) addBadge('元素连爆');
    if (maxSingleFlip === 2) addBadge('双飞连翻');
    if (maxShotDmg >= 120) addBadge('重掌碎地');
    if (shotsLeft >= Math.ceil(shotsMax * 0.5)) addBadge('游刃有余');
    if (badges.length < 2) addBadge('破阵过关');
    if (badges.length < 2) addBadge('手感在线');

    return {
      grade: meta.id,
      rank: meta.rank,
      label: meta.label,
      sub: meta.sub,
      color: meta.color,
      accent: meta.accent,
      score,
      badges,
      breakdown: {
        shotsLeft,
        shotsMax,
        shotsUsed,
        sweetHits,
        maxSingleFlip,
        maxShotDmg,
        risky,
        interrupted: interruptedCount,
        synergyCount
      }
    };
  }

  function getNodeGrade(state, nodeId) {
    if (!state || !state.nodeGrades || !nodeId) return null;
    const g = state.nodeGrades[nodeId];
    return BATTLE_GRADES[g] ? g : null;
  }

  /* ==================== 成绩感核心 #2：生涯巅峰纪录与破纪录检测 ==================== */
  function updateRecords(state, matchStats = {}) {
    if (!state) return { records: createInitialRecords(), newRecords: [], newRecordDetails: [] };
    if (!state.records || typeof state.records !== 'object') {
      state.records = createInitialRecords();
    }
    const rec = state.records;
    const newRecords = [];
    const newRecordDetails = [];

    const shotDmg = Math.max(0, Math.round(Number(matchStats.maxShotDmg) || 0));
    const singleFlip = Math.max(0, Math.round(Number(matchStats.maxSingleFlip) || 0));
    const streak = Math.max(0, Math.round(Number(matchStats.streak) || 0));
    const flips = Math.max(0, Math.round(Number(matchStats.flips) || 0));
    const sweetHits = Math.max(0, Math.round(Number(matchStats.sweetHits) || 0));
    const grade = matchStats.grade || null;
    const countWin = matchStats.countWin !== false;

    if (shotDmg > 0 && shotDmg > (rec.bestShotDmg || 0)) {
      const prev = rec.bestShotDmg || 0;
      rec.bestShotDmg = shotDmg;
      newRecords.push('bestShotDmg');
      newRecordDetails.push({ key: 'bestShotDmg', label: RECORD_LABELS.bestShotDmg.label, prev, value: shotDmg });
    }

    if (singleFlip > 0 && singleFlip > (rec.bestSingleFlip || 0)) {
      const prev = rec.bestSingleFlip || 0;
      rec.bestSingleFlip = singleFlip;
      newRecords.push('bestSingleFlip');
      newRecordDetails.push({ key: 'bestSingleFlip', label: RECORD_LABELS.bestSingleFlip.label, prev, value: singleFlip });
    }

    const prevBestStreak = matchStats.prevBestStreak !== undefined
      ? Math.max(0, Math.round(Number(matchStats.prevBestStreak) || 0))
      : (rec.bestStreak || 0);

    if (streak > prevBestStreak) {
      rec.bestStreak = Math.max(rec.bestStreak || 0, streak);
      if (streak >= 2) {
        newRecords.push('bestStreak');
        newRecordDetails.push({ key: 'bestStreak', label: RECORD_LABELS.bestStreak.label, prev: prevBestStreak, value: streak });
      }
    }

    if (countWin) rec.totalWins = (rec.totalWins || 0) + 1;
    rec.totalFlips = (rec.totalFlips || 0) + flips;
    rec.totalSweetHits = (rec.totalSweetHits || 0) + sweetHits;
    if (grade === 'S+') {
      rec.totalSPlus = (rec.totalSPlus || 0) + 1;
    }

    return {
      records: { ...rec },
      newRecords,
      newRecordDetails
    };
  }

  function getCareerRecords(state) {
    if (!state || !state.records) return createInitialRecords();
    return {
      ...createInitialRecords(),
      ...state.records
    };
  }

  /* ==================== 成绩感核心 #3：卡片永久「实绩战痕」烙印 ==================== */
  function recordCardScars(state, cardId, delta = {}) {
    if (!state || !cardId) return null;
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    entry.scars = sanitizeScars(entry.scars);

    let newBossKill = null;
    const bossName = typeof delta.bossKill === 'string' ? delta.bossKill.trim() : '';
    if (bossName && !entry.scars.bossKills.includes(bossName)) {
      entry.scars.bossKills.push(bossName);
      newBossKill = bossName;
    }

    const addFlips = Math.max(0, Math.round(Number(delta.flips) || 0));
    if (addFlips > 0) {
      entry.scars.totalFlips += addFlips;
    }

    const dmg = Math.max(0, Math.round(Number(delta.bestDmg) || 0));
    const isNewCardBestDmg = dmg > entry.scars.bestDmg;
    if (isNewCardBestDmg) {
      entry.scars.bestDmg = dmg;
    }

    return {
      cardId,
      newBossKill,
      isNewCardBestDmg,
      scars: {
        bossKills: entry.scars.bossKills.slice(),
        totalFlips: entry.scars.totalFlips,
        bestDmg: entry.scars.bestDmg
      }
    };
  }

  /* ==================== 成绩感核心 #4：基地「手下败将战利品黑墙」3×3 征服矩阵 ==================== */
  function buildTrophyEntry(node, meta = {}) {
    const grade = BATTLE_GRADES[meta.grade] ? meta.grade : 'A';
    return {
      nodeId: node.id,
      rival: node.kid,
      avatarIdx: node.avatarIdx,
      portrait: node.portrait || getRivalPortrait(node.avatarIdx),
      cardId: meta.cardId || node.signatureCardId || 'r_horse',
      grade,
      beatAt: Math.max(0, Math.round(Number(meta.beatAt) || Date.now())),
      risky: !!meta.risky,
      wins: Math.max(1, Math.round(Number(meta.wins) || 1)),
      tag: '已炸穿 FLIPPED'
    };
  }

  function recordTrophy(state, nodeId, meta = {}) {
    const node = NODE_MAP[nodeId];
    if (!state || !node || node.type === 'shop') return null;
    if (!Array.isArray(state.trophies)) state.trophies = [];

    const existing = state.trophies.find((t) => t && t.nodeId === nodeId);
    const incomingGrade = BATTLE_GRADES[meta.grade] ? meta.grade : 'A';

    if (!existing) {
      const trophy = buildTrophyEntry(node, {
        grade: incomingGrade,
        risky: !!meta.risky,
        beatAt: meta.beatAt || Date.now(),
        wins: 1
      });
      state.trophies.push(trophy);
      return { added: true, upgraded: false, trophy: { ...trophy } };
    }

    existing.wins = Math.max(1, (existing.wins || 1) + 1);
    existing.risky = existing.risky || !!meta.risky;
    existing.portrait = existing.portrait || node.portrait || getRivalPortrait(node.avatarIdx);
    existing.cardId = existing.cardId || node.signatureCardId || 'r_horse';
    existing.tag = '已炸穿 FLIPPED';

    let upgraded = false;
    if (compareGrades(incomingGrade, existing.grade) > 0) {
      existing.grade = incomingGrade;
      upgraded = true;
    }

    return { added: false, upgraded, trophy: { ...existing } };
  }

  function getTrophyWall(state) {
    const byNode = new Map();
    for (const t of (Array.isArray(state?.trophies) ? state.trophies : [])) {
      if (t && t.nodeId) byNode.set(t.nodeId, t);
    }

    return BATTLE_NODE_ORDER.map((nid, idx) => {
      const node = NODE_MAP[nid];
      const owned = byNode.get(nid);
      if (owned) {
        return {
          slot: idx,
          defeated: true,
          act: node.act,
          place: node.place,
          kidTitle: node.kidTitle,
          ...owned,
          portrait: owned.portrait || node.portrait || getRivalPortrait(node.avatarIdx),
          gradeMeta: BATTLE_GRADES[owned.grade] || BATTLE_GRADES.A
        };
      }
      return {
        slot: idx,
        defeated: false,
        act: node.act,
        place: node.place,
        kidTitle: node.kidTitle,
        nodeId: node.id,
        rival: node.kid,
        avatarIdx: node.avatarIdx,
        portrait: node.portrait || getRivalPortrait(node.avatarIdx),
        cardId: node.signatureCardId || 'r_horse',
        grade: null,
        gradeMeta: null,
        beatAt: null,
        risky: false,
        wins: 0,
        tag: '未征服 LOCKED'
      };
    });
  }

  function getTrophySummary(state) {
    const wall = getTrophyWall(state);
    const defeatedCount = wall.filter((w) => w.defeated).length;
    const sPlusCount = wall.filter((w) => w.defeated && w.grade === 'S+').length;
    const riskyCount = wall.filter((w) => w.defeated && w.risky).length;
    return {
      defeatedCount,
      total: wall.length,
      sPlusCount,
      riskyCount,
      completionPct: Math.round((defeatedCount / Math.max(1, wall.length)) * 100),
      wall
    };
  }

  /* ==================== 围观人数动态计算（0 → 5 → 16 → 35 → 68 → 110 → 175 → 260 → 340 → 420+） ==================== */
  function computeCrowdCount(state) {
    if (!state) return 0;
    const battleCleared = (Array.isArray(state.clearedNodes) ? state.clearedNodes : [])
      .filter((id) => NODE_MAP[id] && NODE_MAP[id].type !== 'shop');
    const clearCount = clamp(battleCleared.length, 0, CROWD_MILESTONES.length - 1);
    const base = CROWD_MILESTONES[clearCount] || 0;

    if (clearCount === 0 && (Number(state.reputation) || 0) <= 0) {
      return 0;
    }

    const riskyCount = Array.isArray(state.riskyCleared) ? state.riskyCleared.length : 0;
    const totalWins = Math.max(0, Number(state.stats?.totalWins) || 0);
    const extraWins = Math.max(0, totalWins - clearCount);
    const maxPeel = (Array.isArray(state.collection) ? state.collection : [])
      .reduce((mx, e) => Math.max(mx, Number(e?.peelStage) || 0), 0);

    let bonus = 0;
    if (clearCount >= 9) {
      bonus = riskyCount * 18 + extraWins * 8 + maxPeel * 12;
    } else if (clearCount >= 1) {
      bonus = riskyCount * 4 + maxPeel * 5 + Math.min(18, extraWins * 2);
    }

    const repInfo = getReputationInfo(state.reputation || 0);
    const floorByRank = repInfo.crowdMin || 0;
    const computed = Math.max(base + bonus, floorByRank);
    const prev = Math.max(0, Math.round(Number(state.crowdCount) || 0));
    return Math.max(prev, computed);
  }

  function getCrowdCount(state) {
    return computeCrowdCount(state);
  }

  /* ==================== 存档、初始化与旧档平滑迁移（v42/v43/v44 → v50） ==================== */
  function createInitialState() {
    return {
      version: SAVE_VERSION,
      act: 1,
      actJustUnlocked: false,
      reputation: 0,
      moneyMao: 20,
      packPts: 0,
      freePacks: 0,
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
      // v5.0 成绩感核心持久化数据结构
      nodeGrades: {},
      records: createInitialRecords(),
      trophies: [],

      rumorIdx: 0,
      lastBattleNodeId: null,
      tutorialDone: false,
      shopIntroDone: false,
      seenDispatches: [],
      seenChapters: [],
      crowdCount: 0
    };
  }

  function sanitizeState(raw) {
    const base = createInitialState();
    if (!raw || typeof raw !== 'object') return base;

    const clearedNodes = Array.isArray(raw.clearedNodes) ? Array.from(new Set(raw.clearedNodes)) : [];
    const totalWins = Math.max(0, Number(raw.stats?.totalWins) || 0);
    const isLegacySave = (Number(raw.version) || 0) < SAVE_VERSION;

    const tutorialDone = typeof raw.tutorialDone === 'boolean'
      ? raw.tutorialDone
      : (isLegacySave && (clearedNodes.includes('lid') || totalWins > 0));

    const shopIntroDone = typeof raw.shopIntroDone === 'boolean'
      ? raw.shopIntroDone
      : (isLegacySave && ((Array.isArray(raw.collection) && raw.collection.length > 5) || clearedNodes.includes('shade')));

    let seenDispatches = Array.isArray(raw.seenDispatches)
      ? Array.from(new Set(raw.seenDispatches.filter((x) => typeof x === 'string')))
      : [];
    if (isLegacySave && seenDispatches.length === 0 && clearedNodes.length > 0) {
      for (const ev of getDispatchList()) {
        if (clearedNodes.includes(ev.nodeId)) {
          seenDispatches.push(ev.id);
        }
      }
      seenDispatches = Array.from(new Set(seenDispatches));
    }

    let seenChapters = Array.isArray(raw.seenChapters)
      ? Array.from(new Set(raw.seenChapters.filter((x) => typeof x === 'string' && x !== 'ch_prologue')))
      : [];
    if (isLegacySave && seenChapters.length === 0 && clearedNodes.length > 0) {
      if (clearedNodes.includes('shade')) seenChapters.push('ch_aunt_secret');
      if (clearedNodes.includes('court')) seenChapters.push('ch_wutong_king');
      if (clearedNodes.includes('alley')) seenChapters.push('ch_appraise_truth');
      if (clearedNodes.includes('palace')) seenChapters.push('ch_palace_finale');
      seenChapters = Array.from(new Set(seenChapters));
    }

    // 1. 据点最高评级 nodeGrades 清洗与旧档补全
    const nodeGrades = {};
    if (raw.nodeGrades && typeof raw.nodeGrades === 'object') {
      for (const [nid, g] of Object.entries(raw.nodeGrades)) {
        if (NODE_MAP[nid] && BATTLE_GRADES[g]) {
          nodeGrades[nid] = g;
        }
      }
    }
    if (isLegacySave) {
      for (const nid of clearedNodes) {
        if (NODE_MAP[nid] && NODE_MAP[nid].type !== 'shop' && !nodeGrades[nid]) {
          nodeGrades[nid] = Array.isArray(raw.riskyCleared) && raw.riskyCleared.includes(nid) ? 'S' : 'A';
        }
      }
    }

    // 2. 生涯巅峰纪录 records 清洗与旧档同步
    const rawRec = raw.records && typeof raw.records === 'object' ? raw.records : {};
    const statsObj = {
      ...base.stats,
      ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {})
    };
    const records = {
      bestShotDmg: Math.max(0, Math.round(Number(rawRec.bestShotDmg) || 0)),
      bestSingleFlip: Math.max(0, Math.round(Number(rawRec.bestSingleFlip) || 0)),
      bestStreak: Math.max(0, Math.round(Number(rawRec.bestStreak) || 0), Math.round(Number(statsObj.maxStreak) || 0)),
      totalWins: Math.max(0, Math.round(Number(rawRec.totalWins) || 0), Math.round(Number(statsObj.totalWins) || 0)),
      totalFlips: Math.max(0, Math.round(Number(rawRec.totalFlips) || 0), Math.round(Number(statsObj.totalFlips) || 0)),
      totalSweetHits: Math.max(0, Math.round(Number(rawRec.totalSweetHits) || 0)),
      totalSPlus: Math.max(0, Math.round(Number(rawRec.totalSPlus) || 0))
    };

    // 3. 基地战利品黑墙 trophies 清洗与旧档补录
    const trophies = [];
    const seenTrophyNodes = new Set();
    if (Array.isArray(raw.trophies)) {
      for (const t of raw.trophies) {
        if (!t || typeof t.nodeId !== 'string' || seenTrophyNodes.has(t.nodeId)) continue;
        const node = NODE_MAP[t.nodeId];
        if (!node || node.type === 'shop') continue;
        seenTrophyNodes.add(t.nodeId);
        trophies.push(buildTrophyEntry(node, {
          cardId: t.cardId || node.signatureCardId,
          grade: BATTLE_GRADES[t.grade] ? t.grade : (nodeGrades[t.nodeId] || 'A'),
          beatAt: t.beatAt || Date.now(),
          risky: !!t.risky || (Array.isArray(raw.riskyCleared) && raw.riskyCleared.includes(t.nodeId)),
          wins: Math.max(1, Number(t.wins) || Number(raw.winCounts?.[t.nodeId]) || 1)
        }));
      }
    }
    for (const nid of clearedNodes) {
      if (seenTrophyNodes.has(nid)) continue;
      const node = NODE_MAP[nid];
      if (!node || node.type === 'shop') continue;
      seenTrophyNodes.add(nid);
      trophies.push(buildTrophyEntry(node, {
        grade: nodeGrades[nid] || 'A',
        risky: Array.isArray(raw.riskyCleared) && raw.riskyCleared.includes(nid),
        wins: Math.max(1, Number(raw.winCounts?.[nid]) || 1)
      }));
    }

    const merged = {
      ...base,
      ...raw,
      version: SAVE_VERSION,
      act: raw.act >= 2 ? 2 : 1,
      reputation: Math.max(0, Number(raw.reputation) || 0),
      moneyMao: Math.max(0, Math.round(Number(raw.moneyMao ?? base.moneyMao))),
      packPts: Math.max(0, Math.round(Number(raw.packPts) || 0)),
      freePacks: Math.max(0, Math.round(Number(raw.freePacks) || 0)),
      pityCount: Math.max(0, Math.round(Number(raw.pityCount) || 0)),
      unlockedStyles: Array.isArray(raw.unlockedStyles) && raw.unlockedStyles.length
        ? Array.from(new Set(['cup', ...raw.unlockedStyles]))
        : ['cup'],
      craftUnlocked: !!raw.craftUnlocked,
      unlockedMods: Array.isArray(raw.unlockedMods)
        ? Array.from(new Set(raw.unlockedMods.map((m) => normalizeModId(m)).filter(Boolean)))
        : [],
      clearedNodes,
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
      stats: statsObj,
      nodeGrades,
      records,
      trophies,
      tutorialDone,
      shopIntroDone,
      seenDispatches,
      seenChapters,
      crowdCount: Math.max(0, Math.round(Number(raw.crowdCount) || 0))
    };

    if (Array.isArray(raw.collection) && raw.collection.length) {
      const seen = new Set();
      merged.collection = [];
      for (const e of raw.collection) {
        if (!e || typeof e.cardId !== 'string' || seen.has(e.cardId)) continue;
        seen.add(e.cardId);
        const entry = makeCollectionEntry(e.cardId, e);
        const def = host.V4Cards?.CARD_MAP?.[e.cardId];
        const isFake = def ? !!def.isFake : String(e.cardId).startsWith('fake_');
        // SSR 防偷跑铁锁：严禁任何旧档或外部数据把伪标越级到 3 阶 SSR
        if (isFake && entry.peelStage >= 3) {
          entry.peelStage = 2;
        }
        merged.collection.push(entry);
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

    if (merged.clearedNodes.includes('court')) merged.act = 2;
    merged.crowdCount = computeCrowdCount(merged);

    return merged;
  }

  function reportSaveError(err) {
    console.error('无法保存游戏进度', err);
    host.dispatchEvent?.(new Event('game-save-error'));
  }

  function saveState(state) {
    if (!state) return false;
    if (host.GameDevice?.writeSave) {
      const ok = host.GameDevice.writeSave(JSON.stringify(state));
      if (!ok) reportSaveError('Android 写入失败');
      return ok;
    }
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      reportSaveError(err);
      return false;
    }
  }

  function loadState() {
    if (host.GameDevice?.readSave) {
      const saved = host.GameDevice.readSave();
      return saved ? sanitizeState(JSON.parse(saved)) : createInitialState();
    }
    try {
      if (typeof localStorage !== 'undefined') {
        const cur = localStorage.getItem(SAVE_KEY);
        if (cur) return sanitizeState(JSON.parse(cur));
        for (const key of LEGACY_SAVE_KEYS) {
          const saved = localStorage.getItem(key);
          if (!saved) continue;
          const migrated = sanitizeState(JSON.parse(saved));
          saveState(migrated);
          return migrated;
        }
      }
    } catch (err) {
      reportSaveError(err);
    }
    return createInitialState();
  }

  function resetSave() {
    const fresh = createInitialState();
    if (saveState(fresh) && !host.GameDevice?.writeSave) {
      for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
    }
    return fresh;
  }

  /* ==================== 据点解锁、战书拦截与教程/幕间状态机 ==================== */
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
    for (const id of BATTLE_NODE_ORDER) {
      if (isNodeUnlocked(state, id) && !state.clearedNodes.includes(id)) {
        return id;
      }
    }
    return state.act >= 2 ? 'palace' : 'court';
  }

  function getDispatchByNodeId(nodeId) {
    const list = getDispatchList();
    const found = list.find((d) => d.nodeId === nodeId);
    return found ? { ...found, portrait: found.portrait || getRivalPortrait(found.avatarIdx) } : null;
  }

  function getPendingDispatch(state) {
    if (!state) return null;
    const seen = new Set(Array.isArray(state.seenDispatches) ? state.seenDispatches : []);
    const cleared = Array.isArray(state.clearedNodes) ? state.clearedNodes : [];
    const list = getDispatchList();

    for (const ev of list) {
      if (!ev || !ev.id || !ev.nodeId) continue;
      if (seen.has(ev.id)) continue;
      if (cleared.includes(ev.nodeId)) continue;
      if (!isNodeUnlocked(state, ev.nodeId)) continue;

      if (Array.isArray(ev.requiresCleared) && ev.requiresCleared.length) {
        const prereqOk = ev.requiresCleared.every((req) => cleared.includes(req));
        if (!prereqOk) continue;
      }

      const paperMeta = PAPER_STYLES[ev.paperStyle] || PAPER_STYLES.chalk;
      return {
        id: ev.id,
        nodeId: ev.nodeId,
        triggerType: ev.triggerType,
        kind: ev.kind,
        badge: ev.badge,
        stamp: ev.stamp,
        rival: ev.rival,
        avatarIdx: ev.avatarIdx,
        portrait: ev.portrait || getRivalPortrait(ev.avatarIdx),
        paperStyle: ev.paperStyle,
        paperMeta: { ...paperMeta },
        title: ev.title,
        quote: ev.quote,
        acceptText: ev.acceptText,
        scenePanel: null,
        act: ev.act || NODE_MAP[ev.nodeId]?.act || 1,
        place: ev.place || NODE_MAP[ev.nodeId]?.place || '',
        crowdCount: computeCrowdCount(state)
      };
    }
    return null;
  }

  function markDispatchSeen(state, dispatchId) {
    if (!state || !dispatchId) return false;
    if (!Array.isArray(state.seenDispatches)) state.seenDispatches = [];
    if (!state.seenDispatches.includes(dispatchId)) {
      state.seenDispatches.push(dispatchId);
      saveState(state);
      return true;
    }
    return false;
  }

  function getPendingChapter(state) {
    if (!state) return null;
    const seen = new Set(Array.isArray(state.seenChapters) ? state.seenChapters : []);
    const cleared = Array.isArray(state.clearedNodes) ? state.clearedNodes : [];
    const chapters = host.V4Story && Array.isArray(host.V4Story.CHAPTER_INTERLUDES)
      ? host.V4Story.CHAPTER_INTERLUDES
      : [
          { id: 'ch_aunt_secret', act: 1, title: '红塑料筐底下的发烫废卡', panels: [] },
          { id: 'ch_wutong_king', act: 2, title: '百人呐喊！新老大推开北门', panels: [] },
          { id: 'ch_appraise_truth', act: 2, title: '鉴卡师白砚手抖揭开的秘密', panels: [] },
          { id: 'ch_palace_finale', act: 2, title: '四百人沸腾！直指云端天外擂', panels: [] }
        ];

    // v5.0 彻底废弃 ch_prologue，开局前 30 秒绝不弹出拉伸幕间图
    for (const ch of chapters) {
      if (!ch || !ch.id || ch.id === 'ch_prologue' || seen.has(ch.id)) continue;
      let ready = false;
      if (ch.id === 'ch_aunt_secret') {
        ready = cleared.includes('lid') && (cleared.includes('shade') || !!state.shopIntroDone);
      } else if (ch.id === 'ch_wutong_king') {
        ready = cleared.includes('court');
      } else if (ch.id === 'ch_appraise_truth') {
        ready = cleared.includes('alley');
      } else if (ch.id === 'ch_palace_finale') {
        ready = cleared.includes('palace');
      }
      if (ready) return { ...ch, panels: [], panelObjs: [] };
    }
    return null;
  }

  function markChapterSeen(state, chapterId) {
    if (!state || !chapterId) return false;
    if (!Array.isArray(state.seenChapters)) state.seenChapters = [];
    if (!state.seenChapters.includes(chapterId)) {
      state.seenChapters.push(chapterId);
      saveState(state);
      return true;
    }
    return false;
  }

  function completeTutorial(state) {
    if (!state) return false;
    state.tutorialDone = true;
    saveState(state);
    return true;
  }

  function completeShopIntro(state) {
    if (!state) return false;
    state.shopIntroDone = true;
    saveState(state);
    return true;
  }

  function isTutorialNeeded(state) {
    if (!state) return false;
    return !state.tutorialDone && !(Array.isArray(state.clearedNodes) && state.clearedNodes.includes('lid'));
  }

  function isShopIntroNeeded(state) {
    if (!state) return false;
    return !state.shopIntroDone && (Array.isArray(state.clearedNodes) && state.clearedNodes.includes('lid'));
  }

  function getNodeStatus(state, nodeId) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;
    const unlocked = isNodeUnlocked(state, nodeId);
    const cleared = state.clearedNodes.includes(nodeId);
    const riskyCleared = state.riskyCleared.includes(nodeId);
    const winCount = state.winCounts[nodeId] || 0;
    const bestPct = cleared ? 100 : (state.bestProgress[nodeId] || 0);
    const bestGrade = getNodeGrade(state, nodeId);
    const recId = getRecommendedNodeId(state);
    const pendingDispatch = getPendingDispatch(state);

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
      bestGrade,
      portrait: node.portrait || getRivalPortrait(node.avatarIdx),
      isRecommended: unlocked && node.id === recId,
      hasPendingDispatch: Boolean(pendingDispatch && pendingDispatch.nodeId === node.id),
      triggerType: node.triggerType || null,
      paperStyle: node.paperStyle || null,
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
      if (host.V4Story && typeof host.V4Story.getAuntShenLine === 'function') {
        const line = host.V4Story.getAuntShenLine(state, 'enter');
        if (line && line.text) return `沈婆婆：「${line.text}」`;
      }
      const readyFakes = getReadyFakes(state);
      if (readyFakes.length > 0) {
        return '沈婆婆惊呼：「你兜里残麟卡亮红光啦，快去擦漆破壳！」';
      }
      if (state.pot && state.pot.mao > 0) {
        return `沈婆婆笑道：「连炸攒了 ${formatMoney(state.pot.mao)}，落袋撕几包？」`;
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
      pool.push(`「${cDef?.fakeName || '灰壳残麟'}」共鸣已满，回卡册擦漆破壳！`);
    }
    if (Array.isArray(repInfo.cheers) && repInfo.cheers.length) {
      for (const line of repInfo.cheers) pool.push(line);
    }
    pool.push(`当前位阶「${repInfo.title}」· 围观 ${getCrowdCount(state)} 人`);
    const idx = (state.rumorIdx || 0) % Math.max(1, pool.length);
    return pool[idx] || ACTS[state.act || 1].ambience;
  }

  /* ==================== 连炸彩池 (Press Your Luck) ==================== */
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
    if (!state.records) state.records = createInitialRecords();
    state.records.bestStreak = Math.max(state.records.bestStreak || 0, state.pot.streak);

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
      state.freePacks = (state.freePacks || 0) + 1;
    }

    if (state.stats) {
      state.stats.totalEarnedMao = (state.stats.totalEarnedMao || 0) + bankedMao;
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

  /* ==================== 卡册收藏、叠卡升级与肉鸽三选一 ==================== */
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

  function addCardToCollection(state, cardId) {
    if (!state || !cardId) return { added: false, entry: null };
    const existing = getCollectionEntry(state, cardId);
    if (existing) {
      if (typeof existing.stars !== 'number') existing.stars = 1;
      if (typeof existing.shards !== 'number') existing.shards = 0;
      existing.scars = sanitizeScars(existing.scars);
      return { added: false, entry: existing };
    }
    const entry = makeCollectionEntry(cardId);
    state.collection.push(entry);
    saveState(state);
    return { added: true, entry };
  }

  function addCardOrShard(state, cardId, count = 1) {
    if (!state || !cardId) return { type: 'invalid', entry: null };
    const qty = Math.max(1, Math.round(Number(count) || 1));
    const existing = getCollectionEntry(state, cardId);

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
    existing.scars = sanitizeScars(existing.scars);

    const oldStars = existing.stars;
    const oldMult = getStarMult(oldStars);
    const oldAtk = estimateCardAtk(cardId, existing);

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

    // 1. 选项一（type: 'card'）：新潮灵卡入册 / 同名升级碎片 / 满级后强化（严禁出现 SSR）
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
        categoryLabel: '收编潮灵卡',
        badge: pickedNew.grade,
        title: pickedNew.name,
        subtitle: `${pickedNew.grade} · ${mat ? mat.name : pickedNew.mat} · ${sch ? sch.name : pickedNew.school}`,
        desc: pickedNew.perk || '新潮灵入册，立刻增强首发阵容！',
        cardId: pickedNew.id,
        grade: pickedNew.grade,
        school: normalizeSchool(pickedNew.school),
        isUpgrade: false
      };
    } else {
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
          categoryLabel: willStarUp ? '升级突破' : '同名碎片',
          badge: willStarUp ? `${curStars}级→${curStars + 1}级` : `${nextShards}/${need}片`,
          title: `叠卡「${title}」`,
          subtitle: willStarUp ? `直接升至 ${curStars + 1}级（力道大涨）` : `碎片 ${nextShards}/${need}，满片自动升级`,
          desc: willStarUp
            ? `立刻升到 ${curStars + 1}级，倍率跃升至 ×${getStarMult(curStars + 1)}！`
            : `攒齐 ${need} 张同名碎片，升至 ${curStars + 1}级！`,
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
          categoryLabel: '卡牌强化',
          badge: '强化',
          title: `强化「${title}」`,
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
    const newMods = mods.filter(m => !(state.unlockedMods || []).includes(m.id));
    const candidateMods = (newMods.length ? newMods : mods).filter(m => m.id !== targetEntry?.modId);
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
        categoryLabel: '院口法宝',
        badge: pickedRelic.tag || '法宝',
        color: pickedRelic.color || '#3ce8d5',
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
        title: '老院子零食罐',
        subtitle: '法宝全齐 · 换取赏金',
        desc: '立得 1元2毛 + 40 拆包进度，回小卖部撕包！',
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
      let summary = `新潮灵「${title}」已收进书包！`;
      if (res.type === 'star_up') {
        summary = `「${title}」升至 ${res.newStars}级（倍率 ×${res.newMult}）！`;
      } else if (res.type === 'shard') {
        summary = res.maxed
          ? `「${title}」已满 3级，折算零花钱 +${formatMoney(res.refundMao)}！`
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
        return { applied: true, type: 'relic', relicId: choice.relicId, summary: `获得法宝「${choice.title}」！` };
      }
      state.moneyMao = (state.moneyMao || 0) + (choice.fallbackMao || 12);
      state.packPts = (state.packPts || 0) + (choice.fallbackPackPts || 40);
      saveState(state);
      return { applied: true, type: 'relic', summary: '老院子零食罐已入袋！' };
    }

    return { applied: false, summary: '未知选项类型' };
  }

  /* ==================== 分幕锁死伪标破壳上限（五重铁锁杜绝 SSR 偷跑！） ==================== */
  function isAct2Unlocked(state) {
    if (!state) return false;
    return (Number(state.act) || 1) >= 2 || (Array.isArray(state.clearedNodes) && state.clearedNodes.includes('court'));
  }

  function getMaxAllowedPeelStage(state) {
    return isAct2Unlocked(state) ? 2 : 1;
  }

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
          reason: `需在梧桐老院子带它出战攒满共鸣 ${entry.resonance || 0}/${need} 方可一阶破壳（SR）`
        };
      }
      return {
        allowed: true,
        stage: 1,
        grade: 'SR',
        lockedBy: null,
        needResonance: need,
        reason: `第一幕梧桐老院子带它出战攒满共鸣 ${need}/${need} 即可破壳（SR）`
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
          reason: '需先称霸梧桐老院子（打赢夏燃跨进青藤街区），且攒满二阶共鸣 100/100 方可破壳（UR）'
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

    // 2 → 3 阶（UR → SSR 终极真身）：永久锁死于云端天外擂 · 国运之战！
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

    // 铁锁：严禁跨阶跳级或破入锁定的 3 阶 SSR
    const nextStage = Math.min(prevStage + 1, Math.max(prevStage, requested));
    if (requested >= 3 || nextStage >= 3) {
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
        isSSR: false,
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
    state.crowdCount = computeCrowdCount(state);
    saveState(state);

    return {
      blocked: false,
      allowed: true,
      cardId,
      prevStage,
      peelStage: entry.peelStage,
      isSSR: false,
      reputation: state.reputation,
      crowdCount: state.crowdCount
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

  /* ==================== 胜负结算总入口（贯通评级 / 破纪录 / 战痕 / 战利品黑墙 / 热评） ==================== */
  function recordBattleWin(state, nodeId, opts = {}) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;

    const beforeUnlocked = new Set(NODES.filter((n) => isNodeUnlocked(state, n.id)).map((n) => n.id));
    const prevRank = getReputationInfo(state.reputation || 0);
    const prevCrowdCount = computeCrowdCount(state);
    const prevBestStreak = Math.max(0, Number(state.records?.bestStreak) || 0);

    const isFirstClear = !state.clearedNodes.includes(nodeId);
    if (isFirstClear) state.clearedNodes.push(nodeId);

    if (nodeId === 'lid' && !state.tutorialDone) {
      state.tutorialDone = true;
    }
    if (node.dispatchId) {
      if (!Array.isArray(state.seenDispatches)) state.seenDispatches = [];
      if (!state.seenDispatches.includes(node.dispatchId)) {
        state.seenDispatches.push(node.dispatchId);
      }
    }

    state.winCounts[nodeId] = (state.winCounts[nodeId] || 0) + 1;
    state.bestProgress[nodeId] = 100;
    state.lastBattleNodeId = nodeId;
    state.rumorIdx = (state.rumorIdx || 0) + 1;

    if (opts.risky && !state.riskyCleared.includes(nodeId)) {
      state.riskyCleared.push(nodeId);
    }

    const repEarned = Math.round((node.rewardRep || 15) * (opts.risky ? 1.5 : 1.0) * (isFirstClear ? 1.0 : 0.45));
    state.reputation = (state.reputation || 0) + repEarned;

    const flips = Math.max(0, Math.round(Number(opts.flips) || 0));
    const interrupts = Math.max(0, Math.round(Number(opts.interrupts ?? (opts.interrupted ? 1 : 0)) || 0));
    if (state.stats) {
      state.stats.totalWins = (state.stats.totalWins || 0) + 1;
      state.stats.totalFlips = (state.stats.totalFlips || 0) + flips;
      state.stats.interrupts = (state.stats.interrupts || 0) + interrupts;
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

    // 第二幕 Zoom-Out 解锁（打赢夏燃，踏出老院子北门）
    let act2JustUnlocked = false;
    if (node.unlocksAct === 2 && (state.act || 1) < 2) {
      state.act = 2;
      state.actJustUnlocked = true;
      act2JustUnlocked = true;
    }

    // 伪标残卡实战共鸣成长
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

    // ===== v5.0 成绩感 4 大系统结算 =====
    const bp = BATTLE_BLUEPRINTS[nodeId];
    const shotsMax = Math.max(1, Math.round(Number(opts.shotsMax) || (opts.risky ? Math.max(3, (bp?.maxShots || 5) - 1) : (bp?.maxShots || 5))));
    const shotsUsed = Math.max(1, Math.round(Number(opts.shotsUsed) || Math.max(1, shotsMax - (Number(opts.shotsLeft) || 0))));
    const shotsLeft = opts.shotsLeft !== undefined
      ? clamp(Math.round(Number(opts.shotsLeft) || 0), 0, shotsMax)
      : clamp(shotsMax - shotsUsed, 0, shotsMax);
    const sweetHits = Math.max(0, Math.round(Number(opts.sweetHits) || 0));
    const maxSingleFlip = Math.max(0, Math.round(Number(opts.maxSingleFlip) || (flips > 0 ? 1 : 0)));
    const maxShotDmg = Math.max(0, Math.round(Number(opts.maxShotDmg) || 0));
    const synergyCount = Math.max(0, Math.round(Number(opts.synergyCount) || 0));

    const primaryCardId = opts.mvpCardId || opts.activeCardId || state.handIds?.[state.activeSlot || 0] || state.handIds?.[0] || null;
    const primaryEntry = primaryCardId ? getCollectionEntry(state, primaryCardId) : null;
    const primaryDef = primaryCardId ? host.V4Cards?.CARD_MAP?.[primaryCardId] : null;
    const isUnderdog = Boolean(
      opts.underdog ||
      (primaryEntry && (primaryDef ? primaryDef.isFake : String(primaryCardId).startsWith('fake_')) && (primaryEntry.peelStage || 0) === 0)
    );

    // 1. P5 实时战后评级 + 更新据点最高评级 state.nodeGrades
    const gradeInfo = evaluateBattleGrade({
      shotsLeft,
      shotsMax,
      shotsUsed,
      sweetHits,
      maxSingleFlip,
      maxShotDmg,
      risky: !!opts.risky,
      interrupted: interrupts,
      synergyCount,
      underdog: isUnderdog
    });

    if (!state.nodeGrades || typeof state.nodeGrades !== 'object') state.nodeGrades = {};
    const prevGrade = getNodeGrade(state, nodeId);
    const isNewBestGrade = !prevGrade || compareGrades(gradeInfo.grade, prevGrade) > 0;
    if (isNewBestGrade) {
      state.nodeGrades[nodeId] = gradeInfo.grade;
    }
    const bestGrade = state.nodeGrades[nodeId];

    // 2. 生涯巅峰纪录比对 & NEW RECORD! 判定
    const effectiveStreak = opts.streak !== undefined
      ? Math.max(0, Math.round(Number(opts.streak) || 0))
      : (potResult ? potResult.streak : ((state.pot?.streak || 0) + 1));

    const recordRes = updateRecords(state, {
      maxShotDmg,
      maxSingleFlip,
      streak: effectiveStreak,
      prevBestStreak,
      flips,
      sweetHits,
      grade: gradeInfo.grade,
      countWin: true
    });

    // 3. 卡片永久「实绩战痕」烙印（击坠对手名 / 累计翻牌 / 单掌最高伤）
    let scarUpdate = null;
    const scarUpdates = [];
    if (opts.cardContributions && typeof opts.cardContributions === 'object') {
      let topId = primaryCardId;
      let topFlips = -1;
      for (const [cid, contrib] of Object.entries(opts.cardContributions)) {
        if (!contrib) continue;
        const cf = Math.max(0, Math.round(Number(contrib.flips) || 0));
        if (cf > topFlips) {
          topFlips = cf;
          topId = cid;
        }
      }
      for (const [cid, contrib] of Object.entries(opts.cardContributions)) {
        if (!contrib) continue;
        const upd = recordCardScars(state, cid, {
          bossKill: cid === topId ? node.kid : '',
          flips: contrib.flips || 0,
          bestDmg: contrib.bestDmg || 0
        });
        if (upd) {
          scarUpdates.push(upd);
          if (cid === topId) scarUpdate = upd;
        }
      }
    }
    if (!scarUpdate && primaryCardId) {
      scarUpdate = recordCardScars(state, primaryCardId, {
        bossKill: node.kid,
        flips,
        bestDmg: maxShotDmg
      });
      if (scarUpdate) scarUpdates.push(scarUpdate);
    }

    // 4. 基地「手下败将战利品黑墙」收录与评级升级
    const trophyResult = recordTrophy(state, nodeId, {
      grade: gradeInfo.grade,
      risky: !!opts.risky,
      beatAt: Date.now()
    });

    // 5. 全城贴吧 / 院口热议弹幕（若 V4Story 已加载）
    const hotComments = host.V4Story && typeof host.V4Story.getHotComments === 'function'
      ? host.V4Story.getHotComments(nodeId, {
          rival: node.kid,
          grade: gradeInfo.grade,
          risky: !!opts.risky,
          maxSingleFlip,
          maxShotDmg,
          newRecords: recordRes.newRecords,
          streak: effectiveStreak
        })
      : [];

    const reputationInfo = getReputationInfo(state.reputation);
    const rankUp = reputationInfo.level > prevRank.level
      ? {
          fromLevel: prevRank.level,
          toLevel: reputationInfo.level,
          fromTitle: prevRank.title,
          toTitle: reputationInfo.title,
          badge: reputationInfo.badge,
          crowdMin: reputationInfo.crowdMin,
          desc: reputationInfo.desc
        }
      : null;

    state.crowdCount = computeCrowdCount(state);
    const crowdDelta = Math.max(0, state.crowdCount - prevCrowdCount);

    const crownEvent = host.V4Story && typeof host.V4Story.getCrownEvent === 'function'
      ? host.V4Story.getCrownEvent(nodeId, isFirstClear)
      : null;

    const pendingDispatch = getPendingDispatch(state);
    const pendingChapter = getPendingChapter(state);

    saveState(state);

    return {
      nodeId,
      isFirstClear,
      repEarned,
      reputationInfo,
      rankUp,
      prevCrowdCount,
      crowdCount: state.crowdCount,
      crowdDelta,
      newlyUnlockedStyles,
      craftJustUnlocked,
      act2JustUnlocked,
      newlyUnlockedNodes,
      resonanceUpdates,
      potResult,
      crownEvent,
      pendingDispatch,
      pendingChapter,

      // v5.0 新增成绩感结算回包
      gradeInfo,
      prevGrade,
      bestGrade,
      isNewBestGrade,
      records: recordRes.records,
      newRecords: recordRes.newRecords,
      newRecordDetails: recordRes.newRecordDetails,
      scarUpdate,
      scarUpdates,
      trophyResult,
      hotComments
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
    CROWD_MILESTONES,
    GRADE_ORDER,
    BATTLE_GRADES,
    RECORD_LABELS,
    PAPER_STYLES,
    DISPATCH_EVENTS,
    DISPATCH_MAP,
    SCHOOL_ALIAS_MAP,
    MOD_ALIAS_MAP,
    ACTS,
    STYLE_META,
    REPUTATION_RANKS,
    RANKS,
    NODES,
    NODE_MAP,
    BATTLE_NODE_ORDER,
    DISTANT_LANDMARKS,
    LANDMARK_MAP,
    MAP_PATHS,
    FALLBACK_MODS,
    FALLBACK_RELICS,
    getRivalPortrait,

    // 存档与状态
    createInitialState,
    sanitizeState,
    loadState,
    saveState,
    resetSave,
    consumeActUnlockFlag,

    // v5.0 成绩感与荣誉体系（评级 / 生涯纪录 / 实绩战痕 / 战利品黑墙）
    compareGrades,
    evaluateBattleGrade,
    getNodeGrade,
    updateRecords,
    getCareerRecords,
    recordCardScars,
    recordTrophy,
    getTrophyWall,
    getTrophySummary,

    // 世界节点、踢馆战书、教程、幕间与围观人气
    isNodeUnlocked,
    getRecommendedNodeId,
    getNodeStatus,
    getAllNodeStatuses,
    getReputationInfo,
    getNodeDialogue,
    getAmbientRumor,
    computeCrowdCount,
    getCrowdCount,
    getDispatchByNodeId,
    getPendingDispatch,
    markDispatchSeen,
    getPendingChapter,
    markChapterSeen,
    completeTutorial,
    completeShopIntro,
    isTutorialNeeded,
    isShopIntroNeeded,

    // 约战配置
    buildBattleConfig,
    getBattlePreview,

    // 连炸彩池
    getPotMultiplier,
    addWinToPot,
    bankPot,
    bustPot,

    // 构筑、改装与透明叠卡升级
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
