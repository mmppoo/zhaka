/* 《这卡我炸定了》v4.4.0 · 世界地图、上门踢馆/战书驱动、7 阶江湖位阶、围观热潮与分幕破壳硬锁状态机
 * 升级亮点：
 * - 被动踢馆/战书/擂台叫阵驱动（DISPATCH_EVENTS + getPendingDispatch + 9 档递进 paperStyle）
 * - 7 阶少年江湖位阶（井盖菜鸟 → 巷口新狠人 → 树荫破阵王 → 梧桐霸主 → 跨街踢馆手 → 青藤牌王 → 准国运黑马）
 * - 动态暴涨围观人数（crowdCount：0 → 5 → 16 → 35 → 68 → 110 → 175 → 260 → 340 → 420+）
 * - 新增持久化字段：tutorialDone / shopIntroDone / seenDispatches / seenChapters / crowdCount
 * - 存档升级 zk.v44.neon.save（SAVE_VERSION = 4），自动平滑迁移 zk.v43.neon.save / zk.v42.neon.save
 * - 100% 保持分幕破壳硬锁（一幕最高 SR / 二幕最高 UR / 三阶 SSR 永久锁死于云端天外擂国运之战）
 */
(function (host) {
  'use strict';

  const SAVE_KEY = 'zk.v44.neon.save';
  const LEGACY_SAVE_KEYS = ['zk.v43.neon.save', 'zk.v42.neon.save'];
  const SAVE_VERSION = 4;
  const POT_MULTIPLIERS = [1.0, 1.8, 2.8, 4.0];

  // 伪标实战共鸣门槛：0→1阶(SR) 需 60，1→2阶(UR) 需 100，2→3阶(SSR) 锁定于国运天外擂
  const RESONANCE_TARGETS = [60, 100, 150];

  // 叠卡升星配置（1★ → 2★ 需 2 张同名碎片，2★ → 3★ 需 3 张同名碎片，满级 3★）
  const STAR_MAX = 3;
  const STAR_NEED = [0, 2, 3];
  const STAR_MULT = [1.0, 1.0, 1.32, 1.72];

  // 随通关推进暴涨的围观人数阶梯（0~9 个对战据点首通里程碑，9 通后叠加豪赌/破壳/胜场突破 420+）
  const CROWD_MILESTONES = [0, 5, 16, 35, 68, 110, 175, 260, 340, 420];

  // 战书纸质与视觉规格表（按江湖段位递进升级）
  const PAPER_STYLES = {
    chalk:       { id: 'chalk',       label: '巷口口头挑衅',   accent: '#b8c8d8', stampBg: '#546578', paperBg: '#27313d' },
    notebook:    { id: 'notebook',    label: '撕页作业本战书', accent: '#ffcf6b', stampBg: '#c9412b', paperBg: '#f4ecd8' },
    oil_note:    { id: 'oil_note',    label: '机油渍挑衅条',   accent: '#ff8a42', stampBg: '#a6381c', paperBg: '#e8dcc4' },
    grid_note:   { id: 'grid_note',   label: '学霸方格纸邀约', accent: '#6ce8dc', stampBg: '#1b6d75', paperBg: '#ebf6f5' },
    red_banner:  { id: 'red_banner',  label: '篮球场红帖叫阵', accent: '#ff5d47', stampBg: '#a81812', paperBg: '#7a1714' },
    street_warn: { id: 'street_warn', label: '跨街踢馆警告贴', accent: '#ffa747', stampBg: '#b84214', paperBg: '#f2e0c2' },
    wax_seal:    { id: 'wax_seal',    label: '火漆秘封鉴卡函', accent: '#cba3ff', stampBg: '#7a1e38', paperBg: '#251a2e' },
    bounty_bill: { id: 'bounty_bill', label: '夜市重金悬赏令', accent: '#ffcf4d', stampBg: '#b8540f', paperBg: '#362312' },
    gold_edict:  { id: 'gold_edict',  label: '少年宫鎏金请柬', accent: '#ffe478', stampBg: '#991616', paperBg: '#2d1212' }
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

  /* ==================== 两幕区域、7 阶少年江湖位阶与手法表 ==================== */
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

  // 7 阶少年江湖位阶（井盖菜鸟 → 巷口新狠人 → 树荫破阵王 → 梧桐霸主 → 跨街踢馆手 → 青藤牌王 → 准国运黑马）
  const REPUTATION_RANKS = [
    {
      level: 0,
      min: 0,
      title: '井盖菜鸟',
      badge: '初蹲井盖',
      crowdMin: 0,
      crowdLabel: '寥寥路人',
      desc: '刚从一毛筐摸出灰石头，巷口没人把你当回事。',
      cheers: [
        '院口小孩嗤笑：「揣张战力 0 的破石头也敢蹲井盖？」',
        '二楼发小起哄：「阿满一掌就能送你回家写作业！」'
      ]
    },
    {
      level: 1,
      min: 16,
      title: '巷口新狠人',
      badge: '初露锋芒',
      crowdMin: 5,
      crowdLabel: '巷口围圈',
      desc: '一掌掀翻阿满震响铁井盖，三号楼已经坐不住了！',
      cheers: [
        '院口小孩咋舌：「这新人一掌震得井盖嗡嗡响！」',
        '小卖部门口传话：「阿满输惨了，石头正带人堵三号楼呢！」'
      ]
    },
    {
      level: 2,
      min: 38,
      title: '树荫破阵王',
      badge: '名震六栋',
      crowdMin: 16,
      crowdLabel: '全院围观',
      desc: '硬掀石头叠卡阵，滑梯坑与巷口雨地纷纷递来战帖！',
      cheers: [
        '三号楼小孩欢呼：「石头糊两层的铁板凳都被撬飞了！」',
        '沙坑边疯传：「小漆和雨桐都在打听他那张烫手灰卡！」'
      ]
    },
    {
      level: 3,
      min: 115,
      title: '梧桐霸主',
      badge: '称霸小区',
      crowdMin: 110,
      crowdLabel: '百人呐喊',
      desc: '篮球场力压夏燃封王，六栋楼齐喊老大，北门为你敞开！',
      cheers: [
        '梧桐小孩尖叫：「老大出门了！连夏燃都替他推开北门！」',
        '实验小学门口议论：「梧桐新王跨街了，真有传闻那么狠？」'
      ]
    },
    {
      level: 4,
      min: 165,
      title: '跨街踢馆手',
      badge: '横扫青藤',
      crowdMin: 175,
      crowdLabel: '满街轰动',
      desc: '反杀跨街堵门、震服文具街鉴卡师，整条青藤街疯传你的名号！',
      cheers: [
        '文具街摊主咂舌：「连白砚都手抖了，那残卡绝对是孤品！」',
        '天桥夜市沸腾：「快看！跨街狠人杀上天桥揭悬赏榜了！」'
      ]
    },
    {
      level: 5,
      min: 305,
      title: '青藤牌王',
      badge: '街区顶峰',
      crowdMin: 420,
      crowdLabel: '全街膜拜',
      desc: '少年宫主擂四百人见证下掀翻陆峥，整座青藤街区彻底拜服！',
      cheers: [
        '少年宫看台炸雷：「青藤新王诞生！！连陆峥双阵眼都碎了！」',
        '全街区疯狂围观：「从一毛废石头打到少年宫封王，太神了！」'
      ]
    },
    {
      level: 6,
      min: 400,
      title: '准国运黑马',
      badge: '江城风声',
      crowdMin: 520,
      crowdLabel: '跨江震动',
      desc: '江城大桥那头已递来风声，云端天外擂 SSR 真身静候解封！',
      cheers: [
        '江城大桥传来风声：「青藤出了尊专炸老牌大牛的准国运黑马！」',
        '全街少年追着喊：「大哥带带我！跨江大赛非你封神不可！」'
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
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', unlockFrom: null,   unlockText: '开局掌握' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', unlockFrom: 'lid',  unlockText: '赢下旧井盖·阿满领悟' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', unlockFrom: 'shade', unlockText: '赢下树荫·石头领悟' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', unlockFrom: 'rain', unlockText: '赢下雨地·雨桐领悟' }
  };

  /* ==================== 真实两幕世界地图 10 大据点（全量嵌入 triggerType / paperStyle） ==================== */
  const NODES = [
    // ---------- 第一幕：梧桐小区（6 个据点） ----------
    {
      id: 'lid',
      act: 1,
      type: 'battle',
      triggerType: 'tease',
      triggerTag: '热身',
      paperStyle: 'chalk',
      dispatchId: 'dispatch_lid',
      crowdTarget: 5,
      name: '旧井盖',
      shortName: '旧井盖',
      place: '梧桐小区 · 旧井盖',
      stageName: '翘边灌风',
      kid: '阿满',
      kidTitle: '院口大嘴发小',
      avatarIdx: 0,
      x: 0.32,
      y: 0.895,
      landmark: 'manhole',
      defaultStyle: 'cup',
      requiresNodes: [],
      unlockRewardText: '首胜领悟手法「扣角」· 晋升巷口新狠人',
      unlockStyle: 'knuckle',
      rewardMao: 5,
      rewardPackPts: 25,
      rewardRep: 18,
      intro: '阿满嗤笑：「揣块一毛破石头？哥教你拍两下！」',
      winLine: '阿满傻眼认输，顺手教你扣角，转身喊老大石头去了！',
      dailyLine: '阿满嗤笑：「揣块一毛破石头？哥教你拍两下！」',
      clearedLine: '阿满服气了：「哥，石头在三号楼堵门呢，快去教训他！」',
      rumors: [
        '阿满笑你一毛筐淘来的破石头风一吹就飞。',
        '院口小孩正起哄看你敢不敢跟阿满蹲井盖。'
      ],
      shortcutHint: '拱掌拍在翘边外侧，吃满风口一拍带走两张！'
    },
    {
      id: 'shade',
      act: 1,
      type: 'battle',
      triggerType: 'ambush',
      triggerTag: '踢馆!',
      paperStyle: 'notebook',
      dispatchId: 'dispatch_shade',
      crowdTarget: 16,
      name: '三号楼树荫',
      shortName: '树荫下',
      place: '梧桐小区 · 三号楼树荫',
      stageName: '堵门叠卡阵',
      kid: '石头',
      kidTitle: '三号楼厚卡老大',
      avatarIdx: 1,
      x: 0.275,
      y: 0.74,
      landmark: 'tree_shade',
      defaultStyle: 'knuckle',
      requiresNodes: ['lid'],
      lockHint: '先在旧井盖反杀阿满，石头才会带人上门堵路踢馆',
      unlockRewardText: '首胜领悟手法「斜切」· 晋升树荫破阵王',
      unlockStyle: 'slice',
      rewardMao: 6,
      rewardPackPts: 30,
      rewardRep: 22,
      intro: '石头堵门拍战书：「欺负我小弟阿满？把破石头交出来！」',
      winLine: '叠卡轰然掀翻，石头惊服送你绝活「斜切」！',
      dailyLine: '石头堵门拍战书：「欺负我小弟阿满？把破石头交出来！」',
      clearedLine: '石头挠头服气：「小漆刚派人给你贴了机油战条，小心！」',
      rumors: [
        '石头带两跟班堵在三号楼口，把作业本战书拍得啪啪响。',
        '听说石头守擂三天没输过，专拿厚叠卡压新人。'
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
      kidTitle: '红白雨棚老江湖',
      avatarIdx: -1,
      x: 0.51,
      y: 0.85,
      landmark: 'kiosk',
      requiresNodes: [],
      unlockRewardText: '五毛包 / 一元闪包 / 一毛散卡筐',
      rewardMao: 0,
      rewardPackPts: 0,
      rewardRep: 0,
      intro: '沈婆婆笑道：「红塑料一毛筐刚倒新货，五毛包管够！」',
      winLine: '先去一毛筐掂掂漏货，再上柜台撕包叠星暴涨力道！',
      dailyLine: '沈婆婆笑道：「红塑料一毛筐刚倒新货，五毛包管够！」',
      clearedLine: '彩池揣兜就来搓两包，叠卡升星战力暴涨！',
      rumors: [
        '一毛筐昨晚倒进批老货，里头藏着沉手灰卡。',
        '小卖部暖灯亮着，沈婆婆正擦玻璃柜台等你。'
      ],
      shortcutHint: '一毛筐超 11g 带金缝的，准是伪标残卡！'
    },
    {
      id: 'slide',
      act: 1,
      type: 'battle',
      triggerType: 'letter',
      triggerTag: '战书!',
      paperStyle: 'oil_note',
      dispatchId: 'dispatch_slide',
      crowdTarget: 35,
      name: '滑梯沙坑',
      shortName: '滑梯坑',
      place: '梧桐小区 · 滑梯沙坑',
      stageName: '油膜火浪',
      kid: '小漆',
      kidTitle: '贴条挑衅顽童',
      avatarIdx: 6,
      x: 0.71,
      y: 0.75,
      landmark: 'slide_pit',
      defaultStyle: 'cup',
      requiresNodes: ['shade'],
      lockHint: '先打穿三号楼石头，小漆才会派人给你贴机油战书',
      unlockRewardText: '火炸油膜 ×2.1 爽感拉满 · 丰厚赏金',
      rewardMao: 7,
      rewardPackPts: 32,
      rewardRep: 24,
      intro: '小漆晃着油条：「树荫算老几？敢来滑梯铁板碰碰我？」',
      winLine: '油膜遇火砰地炸翻整排，小漆直接看傻眼！',
      dailyLine: '小漆晃着油条：「树荫算老几？敢来滑梯铁板碰碰我？」',
      clearedLine: '小漆鼓掌欢呼：「巷口雨桐刚给你折了方格战书！」',
      rumors: [
        '滑梯铁板油光锃亮，小漆派小孩到处贴机油挑衅条。',
        '火系卡碰上油膜直接气爆，一掌能掀飞一整排！'
      ],
      shortcutHint: '火系卡擦过油膜直接闪燃气爆，一拍炸翻邻卡！'
    },
    {
      id: 'rain',
      act: 1,
      type: 'battle',
      triggerType: 'invite',
      triggerTag: '邀战',
      paperStyle: 'grid_note',
      dispatchId: 'dispatch_rain',
      crowdTarget: 68,
      name: '巷口雨地',
      shortName: '巷口雨地',
      place: '梧桐小区 · 巷口雨地',
      stageName: '覆膜雨洼',
      kid: '雨桐',
      kidTitle: '黄伞学霸战术家',
      avatarIdx: 3,
      x: 0.49,
      y: 0.66,
      landmark: 'rain_puddle',
      defaultStyle: 'slice',
      requiresNodes: ['shade'],
      lockHint: '先掀翻三号楼石头领悟「斜切」，雨桐才会递方格邀约',
      unlockRewardText: '领悟「飞卡」并解锁 4 种手工改卡！',
      unlockStyle: 'throw',
      unlockCraft: true,
      rewardMao: 8,
      rewardPackPts: 36,
      rewardRep: 26,
      intro: '雨桐递方格纸：「你出掌角度很怪，我想亲手测你那张卡。」',
      winLine: '水洼斜切带雷全掀，雨桐震服送上飞卡与改卡笔记！',
      dailyLine: '雨桐递方格纸：「你出掌角度很怪，我想亲手测你那张卡。」',
      clearedLine: '雨桐合本子：「夏燃已在篮球场喊话全院，去应战吧。」',
      rumors: [
        '撑黄伞的学霸雨桐在巷口水洼旁写了满页方格算式。',
        '雷系卡劈进水洼直接导电，贴地覆膜全震翘！'
      ],
      shortcutHint: '用斜切滑撞覆膜卡，或拿雷卡打水洼全员感电！'
    },
    {
      id: 'court',
      act: 1,
      type: 'boss',
      isBoss: true,
      triggerType: 'arena_call',
      triggerTag: '叫阵!',
      paperStyle: 'red_banner',
      dispatchId: 'dispatch_court',
      crowdTarget: 110,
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
      lockHint: '先连克石头、小漆与雨桐，夏燃才会在篮球场公开叫阵',
      unlockRewardText: '加冕梧桐霸主 · 解锁第二幕「青藤街区」！',
      unlocksAct: 2,
      rewardMao: 15,
      rewardPackPts: 55,
      rewardRep: 48,
      intro: '夏燃登台叫阵：「六栋楼看着，敢不敢一战定梧桐老大！」',
      winLine: '全院百人沸腾欢呼！你称霸梧桐，推开青藤街区北门！',
      dailyLine: '夏燃登台叫阵：「六栋楼看着，敢不敢一战定梧桐老大！」',
      clearedLine: '夏燃大笑：「梧桐归你，北门外青藤街区已经炸锅了！」',
      rumors: [
        '篮球场围了百十号人，夏燃扯起红帖点名邀你登台！',
        '抢先翻掉夏燃红框阵眼卡，能打断她的旋风压阵！'
      ],
      shortcutHint: '先翻红框阵眼打断压阵，再引爆水雷与油火双杀！'
    },

    // ---------- 第二幕：青藤街区（4 个街区据点） ----------
    {
      id: 'school',
      act: 2,
      type: 'battle',
      triggerType: 'ambush',
      triggerTag: '踢馆!',
      paperStyle: 'street_warn',
      dispatchId: 'dispatch_school',
      crowdTarget: 175,
      name: '实验小学后门',
      shortName: '实验小学',
      place: '青藤街区 · 实验小学后门',
      stageName: '跨街踢馆阵',
      kid: '飞仔',
      kidTitle: '跨街拦路快手',
      avatarIdx: 4,
      x: 0.28,
      y: 0.49,
      landmark: 'school_gate',
      defaultStyle: 'throw',
      requiresNodes: ['court'],
      lockHint: '先称霸梧桐小区踏出北门，飞仔才会带高年级跨街堵门',
      unlockRewardText: '晋升跨街踢馆手 · 丰厚彩池底金',
      rewardMao: 14,
      rewardPackPts: 45,
      rewardRep: 35,
      intro: '飞仔带人堵门：「隔壁小区的野路子也敢往青藤街闯？」',
      winLine: '飞卡二段弹射秒穿散阵，后门近两百学生集体看傻！',
      dailyLine: '飞仔带人堵门：「隔壁小区的野路子也敢往青藤街闯？」',
      clearedLine: '飞仔服气：「文具街白砚已盯上你的卡，快去让他验货！」',
      rumors: [
        '放学铃刚响，飞仔带高年级把小学后门堵成铁桶阵。',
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
      triggerType: 'appraise',
      triggerTag: '鉴卡',
      paperStyle: 'wax_seal',
      dispatchId: 'dispatch_alley',
      crowdTarget: 260,
      name: '文具一条街',
      shortName: '文具街',
      place: '青藤街区 · 文具一条街',
      stageName: '火漆验卡 · 双池阵',
      kid: '白砚',
      kidTitle: '文具街神秘鉴卡师',
      avatarIdx: 5,
      x: 0.64,
      y: 0.59,
      landmark: 'stationery_alley',
      defaultStyle: 'slice',
      requiresNodes: ['court'],
      lockHint: '打赢夏燃跨进青藤街区后开放文具街与秘藏包',
      unlockRewardText: '鉴卡师手抖震服 · 全面开放文具街秘藏包',
      rewardMao: 16,
      rewardPackPts: 50,
      rewardRep: 38,
      intro: '白砚亮火漆函：「标 N 却带古韵震动？灯下过招让我验货！」',
      winLine: '白砚盯着残卡暗金底漆手抖失色，秘藏柜为你全开！',
      dailyLine: '白砚亮火漆函：「标 N 却带古韵震动？灯下过招让我验货！」',
      clearedLine: '白砚低声惊叹：「那绝非废版，快去天桥揭高远悬赏吧！」',
      rumors: [
        '文具街暖灯下，白砚正捧着放大镜等你带那张怪卡赴约。',
        '两块秘藏包天天抢空，据说白砚一眼就能看穿暗金底漆。'
      ],
      shortcutHint: '沿双水池斜线斜切穿击，像保龄球一串全撞翻！'
    },
    {
      id: 'bridge',
      act: 2,
      type: 'battle',
      triggerType: 'bounty',
      triggerTag: '悬赏!',
      paperStyle: 'bounty_bill',
      dispatchId: 'dispatch_bridge',
      crowdTarget: 340,
      name: '天桥夜市',
      shortName: '天桥夜市',
      place: '青藤街区 · 天桥夜市',
      stageName: '重金悬赏油铁阵',
      kid: '高远',
      kidTitle: '夜市悬赏守擂王',
      avatarIdx: 7,
      x: 0.81,
      y: 0.47,
      landmark: 'overpass_night',
      defaultStyle: 'knuckle',
      requiresNodes: ['school'],
      requiresAnyNodes: ['school', 'alley'],
      lockHint: '先在青藤街区赢下飞仔或白砚，天桥夜市才会对你悬赏叫板',
      unlockRewardText: '终结七连胜 · 引出少年宫鎏金请柬',
      rewardMao: 20,
      rewardPackPts: 55,
      rewardRep: 44,
      intro: '高远拍下十块大钞：「谁能轰碎我油铁阵，台上钱全归他！」',
      winLine: '油铁壁轰然炸碎，全天桥三百群众拍手叫好！',
      dailyLine: '高远拍下十块大钞：「谁能轰碎我油铁阵，台上钱全归他！」',
      clearedLine: '高远大笑拍肩：「少年宫鎏金请柬到了，去掀陆峥吧！」',
      rumors: [
        '天桥灯串随风晃，高远甩出十块悬赏金喊话整条街。',
        '高远卡阵底下全是烤摊油斑，引火一炸铁壁散架！'
      ],
      shortcutHint: '先破红框阵眼防叠甲，再引爆中央油膜轰散厚卡！'
    },
    {
      id: 'palace',
      act: 2,
      type: 'boss',
      isBoss: true,
      triggerType: 'grand_letter',
      triggerTag: '请柬!',
      paperStyle: 'gold_edict',
      dispatchId: 'dispatch_palace',
      crowdTarget: 420,
      name: '少年宫擂台',
      shortName: '少年宫',
      place: '青藤街区 · 少年宫擂台',
      stageName: '鎏金请柬终局擂',
      kid: '陆峥',
      kidTitle: '青藤街区王 · BOSS',
      avatarIdx: 8,
      x: 0.73,
      y: 0.39,
      landmark: 'youth_palace',
      defaultStyle: 'cup',
      requiresNodes: ['school', 'alley', 'bridge'],
      lockHint: '先在青藤街区连克飞仔、白砚与高远，陆峥才会发来鎏金请柬',
      unlockRewardText: '加冕青藤牌王 · 揭开江城联赛与天外擂冰山一角',
      rewardMao: 30,
      rewardPackPts: 85,
      rewardRep: 80,
      intro: '陆峥亲签烫金红帖：「数百人见证，一决青藤街区之王！」',
      winLine: '看台四百人掌声炸雷！你封王青藤，跨江风声已起！',
      dailyLine: '陆峥亲签烫金红帖：「数百人见证，一决青藤街区之王！」',
      clearedLine: '陆峥拱手致意：「江城大桥与云端天外擂正在等你！」',
      rumors: [
        '少年宫穹顶灯火通明，数百观众挤爆看台静候主擂决战！',
        '陆峥水油双阵眼极凶，善用破招与爆气一举掀翻！'
      ],
      shortcutHint: '抢翻双阵眼攒满气势，爆气连引水雷与油火清场！'
    }
  ];

  const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n]));

  /* ==================== 9 大上门踢馆 / 战书登门 / 擂台叫阵事件（兜底镜像，运行时与 V4Story 同步） ==================== */
  const FALLBACK_DISPATCH_EVENTS = [
    {
      id: 'dispatch_lid',
      nodeId: 'lid',
      act: 1,
      triggerType: 'tease',
      kind: '当众嘲笑',
      badge: '序章 · 巷口碰瓷',
      stamp: '笑话',
      rival: '阿满',
      avatarIdx: 0,
      paperStyle: 'chalk',
      place: '梧桐小区 · 旧井盖',
      title: '阿满在巷口当众笑你揣废纸！',
      quote: '噗！刚从沈婆婆一毛筐摸出「一块石头」？战力标个零还敢揣兜里，来旧井盖哥教你拍两下免得丢人！',
      acceptText: '走，旧井盖让你闭嘴',
      scenePanel: 'prologue_glow',
      requiresCleared: []
    },
    {
      id: 'dispatch_shade',
      nodeId: 'shade',
      act: 1,
      triggerType: 'ambush',
      kind: '上门踢馆',
      badge: '堵门踢馆 · 作业本战书',
      stamp: '踢馆',
      rival: '石头',
      avatarIdx: 1,
      paperStyle: 'notebook',
      place: '梧桐小区 · 三号楼树荫',
      title: '石头带人堵在三号楼口拍战书！',
      quote: '刚赢我小弟阿满就想溜？接好这张皱巴作业本战书——敢欺负我的人，把那块破石头交出来！',
      acceptText: '撕了战书，当场应战！',
      scenePanel: 'rooftop_nine_suns',
      requiresCleared: ['lid']
    },
    {
      id: 'dispatch_slide',
      nodeId: 'slide',
      act: 1,
      triggerType: 'letter',
      kind: '派人贴战书',
      badge: '机油挑衅条 · 井盖留言',
      stamp: '挑衅',
      rival: '小漆',
      avatarIdx: 6,
      paperStyle: 'oil_note',
      place: '梧桐小区 · 滑梯沙坑',
      title: '井盖边被贴了张沾满机油的战条！',
      quote: '小漆派小孩贴了张黑机油纸条：「树荫厚卡算老几？敢不敢来滑梯铁板碰碰我的油阵！」',
      acceptText: '扯下油条，滑梯坑赴约',
      scenePanel: 'rooftop_vortex',
      requiresCleared: ['shade']
    },
    {
      id: 'dispatch_rain',
      nodeId: 'rain',
      act: 1,
      triggerType: 'invite',
      kind: '慕名邀战',
      badge: '黄伞拦路 · 方格纸邀约',
      stamp: '测验',
      rival: '雨桐',
      avatarIdx: 3,
      paperStyle: 'grid_note',
      place: '梧桐小区 · 巷口雨地',
      title: '巷口撑黄伞的学霸拦路递来方格纸！',
      quote: '你的出掌角度完全不合常理，兜里那张卡还在低频共振。我想在巷口雨地亲手测测你那张卡。',
      acceptText: '收下方格纸，雨地应约',
      scenePanel: 'rain_bridge',
      requiresCleared: ['shade', 'slide']
    },
    {
      id: 'dispatch_court',
      nodeId: 'court',
      act: 1,
      triggerType: 'arena_call',
      kind: '全小区叫阵',
      badge: '六栋楼沸腾 · 篮球场红帖',
      stamp: '叫阵',
      rival: '夏燃',
      avatarIdx: 2,
      paperStyle: 'red_banner',
      place: '梧桐小区 · 傍晚篮球场',
      title: '小区王夏燃站上石台当众点名！',
      quote: '六栋楼的都看着！新来的狠人，阿满石头雨桐全栽在你手里——今晚敢不敢上中圈，一战定梧桐老大！',
      acceptText: '登台接阵，今晚封王！',
      scenePanel: 'arena_duel_bow',
      requiresCleared: ['shade', 'slide', 'rain']
    },
    {
      id: 'dispatch_school',
      nodeId: 'school',
      act: 2,
      triggerType: 'ambush',
      kind: '跨街踢馆',
      badge: '北门堵路 · 高年级拦截',
      stamp: '拦路',
      rival: '飞仔',
      avatarIdx: 4,
      paperStyle: 'street_warn',
      place: '青藤街区 · 实验小学后门',
      title: '刚出北门，实验小学飞仔带人堵路！',
      quote: '隔壁老小区的野路子也敢往青藤街闯？不先过我实验小学四角散阵，休想往前走一步！',
      acceptText: '迎面硬刚，串穿散阵！',
      scenePanel: 'wave_train',
      requiresCleared: ['court']
    },
    {
      id: 'dispatch_alley',
      nodeId: 'alley',
      act: 2,
      triggerType: 'appraise',
      kind: '鉴卡师试探',
      badge: '文具街密函 · 火漆封口',
      stamp: '验货',
      rival: '白砚',
      avatarIdx: 5,
      paperStyle: 'wax_seal',
      place: '青藤街区 · 文具一条街',
      title: '神秘鉴卡师白砚递来火漆鉴卡函！',
      quote: '标 N 却自带古韵震动……我盯上你手里那张怪卡了。来文具街暖灯下接我双池阵，让我亲眼验验真货！',
      acceptText: '拆开火漆，灯下验货',
      scenePanel: 'appraise_shock',
      requiresCleared: ['court', 'school']
    },
    {
      id: 'dispatch_bridge',
      nodeId: 'bridge',
      act: 2,
      triggerType: 'bounty',
      kind: '夜市悬赏叫板',
      badge: '天桥重金擂 · 十元大钞',
      stamp: '悬赏',
      rival: '高远',
      avatarIdx: 7,
      paperStyle: 'bounty_bill',
      place: '青藤街区 · 天桥夜市',
      title: '高远在天桥夜市甩十块大钞喊话全街！',
      quote: '听说文具街出了个带神卡的黑马？老子这油铁水雷阵七连胜，谁能掀翻，台上这叠悬赏全归他！',
      acceptText: '揭下悬赏，轰碎铁壁！',
      scenePanel: 'bounty_call',
      requiresCleared: ['alley']
    },
    {
      id: 'dispatch_palace',
      nodeId: 'palace',
      act: 2,
      triggerType: 'grand_letter',
      kind: '鎏金请柬约战',
      badge: '青藤终局 · 烫金红帖',
      stamp: '决战',
      rival: '陆峥',
      avatarIdx: 8,
      paperStyle: 'gold_edict',
      place: '青藤街区 · 少年宫擂台',
      title: '少年宫霸主陆峥亲派使者送来鎏金请柬！',
      quote: '全街数百观众已聚少年宫主擂。今夜一决「青藤街区之王」，胜者方有资格听闻江城联赛与天外擂之秘！',
      acceptText: '接下鎏金帖，决战少年宫！',
      scenePanel: 'palace_glare',
      requiresCleared: ['school', 'alley', 'bridge']
    }
  ];

  function getDispatchList() {
    if (host.V4Story && Array.isArray(host.V4Story.DISPATCH_EVENTS) && host.V4Story.DISPATCH_EVENTS.length) {
      return host.V4Story.DISPATCH_EVENTS;
    }
    return FALLBACK_DISPATCH_EVENTS;
  }

  const DISPATCH_EVENTS = FALLBACK_DISPATCH_EVENTS;
  const DISPATCH_MAP = Object.fromEntries(DISPATCH_EVENTS.map((d) => [d.id, d]));

  /* ==================== 远方史诗锁雾地标（Zoom-Out 大世界视野） ==================== */
  const DISTANT_LANDMARKS = [
    {
      id: 'jiang',
      name: '江城大桥',
      subtitle: '第三幕 · 江城市赛',
      x: 0.44,
      y: 0.25,
      icon: 'bridge',
      unlockHint: '加冕青藤牌王后，跨江迎接全市老牌传奇。',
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

  /* ==================== 物理战阵配置生成器（材质统一 thin/thick/film） ==================== */
  const BATTLE_BLUEPRINTS = {
    lid: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '阿满：「拍在翘边外侧，看你这破石头掀得动吗！」',
      introRisky: '阿满：「豪赌加张重厚卡少一拍，敢接吗？」',
      winSafe: '阿满傻眼交钱，教你「扣角」，转身喊老大石头去了！',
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
      introSafe: '石头：「欺负我小弟阿满？接我两层糊死叠卡！」',
      introRisky: '石头：「豪赌加张重牛卡少一拍，来硬碰硬！」',
      winSafe: '叠卡轰然掀翻，石头惊服送上绝活「斜切」！',
      winRisky: '豪赌硬穿重卡阵，三号楼十几个小孩集体炸锅！',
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
      introSafe: '小漆：「油条收到了？铁板抹满机油等你打滑！」',
      introRisky: '小漆：「油斑正中加厚卡少一拍，敢炸吗？」',
      winSafe: '油膜火浪炸翻一片，三十多围观小孩尖叫鼓掌！',
      winRisky: '气爆连重卡全掀上天，小漆直呼比鞭炮还猛！',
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
      introSafe: '雨桐：「水洼覆膜锁死真空，让我测测你的掌法！」',
      introRisky: '雨桐：「豪赌加张重卡镇水洼，少一拍验证极限！」',
      winSafe: '水洼连环感电掀飞！雨桐震服送上飞卡与改卡！',
      winRisky: '感电一击清穿豪赌阵，雨桐彻底把算式本合上了！',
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
      introSafe: '夏燃：「六栋楼都在看！破我八卡阵就定你当老大！」',
      introRisky: '夏燃：「小区擂台敢豪赌？加张重卡少一拍！」',
      winSafe: '全院百人欢呼炸锅！北门外青藤街区豁然展开！',
      winRisky: '豪赌绝杀九卡阵！梧桐新王之名瞬间震出北门！',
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
      introSafe: '飞仔：「跨街不拜码头？看你破不破得了四角散阵！」',
      introRisky: '飞仔：「刚进街区就豪赌？加张重卡少一拍！」',
      winSafe: '二段接力秒穿散阵，后门近两百学生吹口哨喝彩！',
      winRisky: '后门高年级集体看直眼，飞仔乖乖推来双倍半赏金！',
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
      introSafe: '白砚：「火漆验货！过我双池阵才算见真章！」',
      introRisky: '白砚：「豪赌秘藏金？中线加厚卡再少一拍！」',
      winSafe: '白砚盯残卡暗金底漆手抖失色，秘藏柜台为你敞开！',
      winRisky: '整条文具街疯传你豪赌穿碎白砚的双池冰壶阵！',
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
      introSafe: '高远：「十块悬赏压桌上！轰碎我七连胜油铁壁拿走！」',
      introRisky: '高远：「夜市豪赌加厚卡少一拍，敢接就来！」',
      winSafe: '铁壁轰然炸碎！少年宫使者分开人群送来鎏金帖！',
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
      introSafe: '陆峥：「鎏金帖已下，水油双阵眼验你黑马成色！」',
      introRisky: '陆峥：「主擂豪赌再加一厚卡，少一拍见高下！」',
      winSafe: '金光贯破少年宫！四百观众见证你加冕青藤牌王！',
      winRisky: '豪赌绝杀青藤霸主，全场爆出震天呐喊！',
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
      // 终局后持续扩张突破 420+，展现整座街区与江城风声轰动
      bonus = riskyCount * 18 + extraWins * 8 + maxPeel * 12;
    } else if (clearCount >= 1) {
      // 推进中保留清晰里程碑观感，豪赌/破壳带来真实人气加成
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

  /* ==================== 存档、初始化与旧档平滑迁移（v42/v43 → v44） ==================== */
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
      rumorIdx: 0,
      lastBattleNodeId: null,
      // v4.4.0 新增持久化叙事与教程字段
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

    // 旧档平滑迁移：已打过旧井盖或已有胜场的老玩家默认完成新手教程，防止重复强制教学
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
      // 自动标记已通关节点的历史战书为已读，让老档无缝衔接到当前前线战书
      for (const ev of getDispatchList()) {
        if (clearedNodes.includes(ev.nodeId)) {
          seenDispatches.push(ev.id);
        }
      }
      seenDispatches = Array.from(new Set(seenDispatches));
    }

    let seenChapters = Array.isArray(raw.seenChapters)
      ? Array.from(new Set(raw.seenChapters.filter((x) => typeof x === 'string')))
      : [];
    if (isLegacySave && seenChapters.length === 0 && clearedNodes.length > 0) {
      seenChapters.push('ch_prologue');
      if (clearedNodes.includes('shade')) seenChapters.push('ch_aunt_secret');
      if (clearedNodes.includes('court')) seenChapters.push('ch_wutong_king');
      if (clearedNodes.includes('alley')) seenChapters.push('ch_appraise_truth');
      if (clearedNodes.includes('palace')) seenChapters.push('ch_palace_finale');
      seenChapters = Array.from(new Set(seenChapters));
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
      stats: {
        ...base.stats,
        ...(raw.stats && typeof raw.stats === 'object' ? raw.stats : {})
      },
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
        // 安全钳制：防止任何旧档或非法数据把伪标越级到锁定的 3 阶 SSR
        const entry = makeCollectionEntry(e.cardId, e);
        const def = host.V4Cards?.CARD_MAP?.[e.cardId];
        const isFake = def ? !!def.isFake : String(e.cardId).startsWith('fake_');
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

    // 确保打赢夏燃后 act 一致
    if (merged.clearedNodes.includes('court')) merged.act = 2;

    // 同步动态围观人数
    merged.crowdCount = computeCrowdCount(merged);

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
        // 平滑兼容迁移旧版 v4.3 / v4.2 存档到 v4.4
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
    const progressionOrder = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];
    for (const id of progressionOrder) {
      if (isNodeUnlocked(state, id) && !state.clearedNodes.includes(id)) {
        return id;
      }
    }
    return state.act >= 2 ? 'palace' : 'court';
  }

  function getDispatchByNodeId(nodeId) {
    const list = getDispatchList();
    const found = list.find((d) => d.nodeId === nodeId);
    return found ? { ...found } : null;
  }

  /**
   * 检查当前大地图是否触发新的未读「踢馆 / 战书 / 擂台叫阵」拦截事件
   * 返回完整战书对象：{ id, nodeId, kind, badge, stamp, rival, avatarIdx, paperStyle, title, quote, acceptText, scenePanel, triggerType, act, place, crowdCount }
   */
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
        paperStyle: ev.paperStyle,
        paperMeta: { ...paperMeta },
        title: ev.title,
        quote: ev.quote,
        acceptText: ev.acceptText,
        scenePanel: ev.scenePanel,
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
          { id: 'ch_prologue', trigger: 'start', act: 1, title: '序章 · 一毛筐里的废石头' },
          { id: 'ch_aunt_secret', trigger: 'after_lid_or_shop', act: 1, title: '幕间 · 沈婆婆墙上的旧书包' },
          { id: 'ch_wutong_king', trigger: 'after_court', act: 2, title: '第一幕完 · 梧桐新王踏出北门' },
          { id: 'ch_appraise_truth', trigger: 'after_alley', act: 2, title: '幕间 · 废卡底下的暗金古漆' },
          { id: 'ch_palace_finale', trigger: 'after_palace', act: 2, title: '第二幕巅峰 · 青藤牌王与云端天外擂' }
        ];

    for (const ch of chapters) {
      if (!ch || !ch.id || seen.has(ch.id)) continue;
      let ready = false;
      if (ch.id === 'ch_prologue') {
        ready = cleared.length === 0;
      } else if (ch.id === 'ch_aunt_secret') {
        ready = cleared.includes('lid') && (cleared.includes('shade') || !!state.shopIntroDone);
      } else if (ch.id === 'ch_wutong_king') {
        ready = cleared.includes('court');
      } else if (ch.id === 'ch_appraise_truth') {
        ready = cleared.includes('alley');
      } else if (ch.id === 'ch_palace_finale') {
        ready = cleared.includes('palace');
      }
      if (ready) return { ...ch };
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
    if (Array.isArray(repInfo.cheers) && repInfo.cheers.length) {
      for (const line of repInfo.cheers) pool.push(line);
    }
    pool.push(`当前位阶「${repInfo.title}」· 围观 ${getCrowdCount(state)} 人`);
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

    // 1. 选项一（type: 'card'）：新卡入册 / 同名升星碎片 / 满星后手牌淬炼（严禁出现 SSR）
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

    // 2 → 3 阶（UR → SSR 国运真身）：永久锁死，绝不松口！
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

  /* ==================== 胜负结算总入口 ==================== */
  function recordBattleWin(state, nodeId, opts = {}) {
    const node = NODE_MAP[nodeId];
    if (!node) return null;

    const beforeUnlocked = new Set(NODES.filter((n) => isNodeUnlocked(state, n.id)).map((n) => n.id));
    const prevRank = getReputationInfo(state.reputation || 0);
    const prevCrowdCount = computeCrowdCount(state);

    const isFirstClear = !state.clearedNodes.includes(nodeId);
    if (isFirstClear) state.clearedNodes.push(nodeId);

    // 赢下旧井盖同时自动标记开局实操教程已完成，且对应节点战书标记已读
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
      pendingChapter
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
