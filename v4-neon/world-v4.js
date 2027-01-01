/* 《这卡我炸定了》v4.2.0 · 世界地图、成长循环与存档状态机
 * 严格落实 @gognaa 20 法则：
 * - #1  风险与回报（安全路线 vs 事前透明加码豪赌 buildBattleConfig）
 * - #2  连炸彩池 Press Your Luck（1× → 1.8× → 2.8× → 4.0×，随时落袋或连战押注）
 * - #5  三选一肉鸽构筑（1 张新卡/强化 + 1 个手工改卡词条 + 1 件街区法宝，绝不重复同类）
 * - #13 功亏一篑记录（每关最佳完成度记录）
 * - #18 张弛日常氛围（名声阶位、围观传闻、发小鲜活日常台词）
 * - #19 工具解锁世界 & 两幕真实 Zoom-Out（梧桐小区 → 青藤街区 → 远方江城/全国/国运锁雾）
 */
(function (host) {
  'use strict';

  const SAVE_KEY = 'zk.v42.neon.save';
  const SAVE_VERSION = 2;
  const POT_MULTIPLIERS = [1.0, 1.8, 2.8, 4.0];
  const RESONANCE_TARGETS = [60, 80, 100]; // 0→1阶, 1→2阶, 2→3阶(SSR)

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  /* ==================== 兜底改卡与法宝表（优先读取 V4Cards.MODS / V4Cards.RELICS） ==================== */
  const FALLBACK_MODS = [
    {
      id: 'swallow_fold',
      name: '折燕尾角',
      short: '燕尾',
      tag: '燕尾',
      color: '#59e7d4',
      addTags: ['wind'],
      phys: { gapBonus: 6, reachMult: 1.12, dmgMult: 1.1 },
      desc: '卡角折出燕尾导风槽：进风判定 +6°，气浪覆盖 +12%，追加「风」标签'
    },
    {
      id: 'iron_plate',
      name: '背面贴铁片',
      short: '贴铁',
      tag: '贴铁',
      color: '#ffca44',
      addTags: ['iron', 'heavy'],
      phys: { massMult: 1.55, impactMult: 1.35, pryBonus: 5 },
      desc: '背面贴一层薄铁片：质量 ×1.55，撞击与砸卡传力 ×1.35，撬角 +5°，追加「铁/重」标签'
    },
    {
      id: 'talc_powder',
      name: '撒滑石粉',
      short: '滑粉',
      tag: '滑粉',
      color: '#7eeada',
      addTags: ['blade'],
      phys: { suctionMult: 0.35, slideMult: 1.45, frictionMult: 0.65 },
      desc: '卡面抹满滑石粉：无视 65% 覆膜真空吸力，斜切推滑速度 ×1.45，追加「刃」标签'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油膜',
      short: '煤油',
      tag: '煤油',
      color: '#ff7d3b',
      addTags: ['oil', 'fire'],
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25 },
      desc: '卡边刷薄层煤油：命中溅油并引爆闪燃气爆，尾流增幅 25%，追加「油/火」标签'
    },
    {
      id: 'copper_wire',
      name: '绕铜丝导电',
      short: '铜丝',
      tag: '铜丝',
      color: '#cba3ff',
      addTags: ['volt'],
      phys: { conductVolt: true, wetMult: 1.3, curlBonus: 6 },
      desc: '卡缘绕一圈细铜丝：打进水洼/湿卡必触发连环感电，湿面增伤 30%，追加「电」标签'
    },
    {
      id: 'bounce_glue',
      name: '贴回弹胶',
      short: '弹胶',
      tag: '弹胶',
      color: '#78f5a3',
      addTags: ['echo'],
      phys: { bounceMult: 1.45, relayMult: 1.45, collisionMult: 1.3 },
      desc: '背面贴橡皮回弹胶：撞沿反弹与碰撞传力大增，留场二段接力 ×1.45，追加「影」标签'
    }
  ];

  const FALLBACK_RELICS = [
    {
      id: 'old_magnet',
      name: '旧磁铁',
      tag: '破铁重击',
      color: '#ff9452',
      tile: 4,
      desc: '从旧喇叭拆下的磁铁：对厚卡与铁卡伤害 ×1.32，撞击传力 +25%'
    },
    {
      id: 'marble_jar',
      name: '弹珠罐',
      tag: '弹珠连撞',
      color: '#5be8db',
      tile: 5,
      desc: '装满玻璃弹珠的铁罐：撞卡与撞沿伤害 ×1.55，卡片推滑初速 +22%'
    },
    {
      id: 'jade_gourd',
      name: '青玉葫芦',
      tag: '回旋尾流',
      color: '#78f5a3',
      tile: 6,
      desc: '小卖部玻璃柜镇摊物件：翻卡尾流范围 +28%、尾流伤害 ×1.35，伪标实战共鸣获取额外加快'
    },
    {
      id: 'iron_beads',
      name: '铁念珠',
      tag: '重震连环',
      color: '#ffca44',
      tile: 3,
      desc: '沉甸甸的乌铁珠串：每翻掉厚卡、铁卡或阵眼卡，向全场再震一圈重波并撬翘 +10°'
    },
    {
      id: 'folding_fan',
      name: '折扇',
      tag: '巧劲扩窗',
      color: '#ffdf6b',
      tile: 7,
      desc: '凉亭借风竹骨折扇：巧劲完美窗口扩宽至 62%~94%，拱掌与风系伤害 ×1.22'
    },
    {
      id: 'chalk_dust',
      name: '粉笔灰',
      tag: '防滑巧劲',
      color: '#d8e9ff',
      tile: 8,
      desc: '讲台蹭来的半盒白粉笔灰：出拍不打滑，所有手法撬角 +5°，巧劲暴击倍率再 +0.20×'
    }
  ];

  function normalizeList(raw, fallback) {
    if (!raw) return fallback;
    if (Array.isArray(raw) && raw.length) return raw;
    if (typeof raw === 'object') {
      const arr = Object.entries(raw).map(([k, v]) => (v && typeof v === 'object' ? { id: v.id || k, ...v } : null)).filter(Boolean);
      if (arr.length) return arr;
    }
    return fallback;
  }

  function getModList() {
    return normalizeList(host.V4Cards && host.V4Cards.MODS, FALLBACK_MODS);
  }

  function getRelicList() {
    return normalizeList(host.V4Cards && host.V4Cards.RELICS, FALLBACK_RELICS);
  }

  function getModById(modId) {
    if (!modId) return null;
    return getModList().find((m) => m.id === modId) || FALLBACK_MODS.find((m) => m.id === modId) || null;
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

  /* ==================== 两幕区域、名声称号与日常围观传闻 (#18) ==================== */
  const ACTS = {
    1: {
      id: 1,
      name: '梧桐小区',
      sub: '第一幕 · 放学后的铁井盖',
      zoom: 1.72,
      focusX: 0.525,
      focusY: 0.80,
      ambience: '夕阳斜照进红砖老楼院门，蝉鸣刚歇，井盖边已经蹲了一圈举着卡盒的小孩。'
    },
    2: {
      id: 2,
      name: '青藤街区',
      sub: '第二幕 · 走出院门见真章',
      zoom: 1.0,
      focusX: 0.50,
      focusY: 0.50,
      ambience: '跨出梧桐小区北门，实验小学、文具一条街、天桥夜市与少年宫尽收眼底，远方江城大桥在暮光中绵延。'
    }
  };

  const REPUTATION_RANKS = [
    { min: 0,   title: '井盖菜鸟',   badge: '初来乍到', desc: '刚在院里旧井盖蹲下，还没人把你那张灰卡当回事。' },
    { min: 20,  title: '巷口好手',   badge: '小有名气', desc: '三号楼下几个小孩开始互相打听你的掌风路数。' },
    { min: 55,  title: '梧桐熟客',   badge: '风声鹊起', desc: '沈婆婆每次见你来拆包，都会多往散卡筐里翻两张老货。' },
    { min: 100, title: '小区新王',   badge: '称霸院落', desc: '夕阳篮球场那一战传遍了六栋楼，连高年级也记住了你。' },
    { min: 165, title: '街区黑马',   badge: '名动青藤', desc: '实验小学后门和文具一条街都在议论你那张发光的古怪残卡。' },
    { min: 245, title: '青藤牌王',   badge: '街区顶峰', desc: '少年宫擂台的常客们纷纷收起轻视，江城风声已经朝你吹来。' },
    { min: 340, title: '江城新星',   badge: '国运初显', desc: '跨过江城大桥之前，整座青藤街区已无人能接你三拍。' }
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
    slice:   { id: 'slice',   name: '斜切', short: '破膜', unlockFrom: 'shade', unlockText: '赢下三号楼树荫·石头领悟' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', unlockFrom: 'rain', unlockText: '赢下巷口雨地·雨桐领悟' }
  };

  /* ==================== 真实两幕世界地图 10 大据点 ==================== */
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
      kidTitle: '院口热心发小',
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
      dailyLine: '阿满蹲在井盖边啃冰棍：「放学第一把先热热手！拍在翘起边外侧，风灌进去咔一下就翻！」',
      clearedLine: '阿满拍拍裤腿上的灰：「你这拱掌越来越刁了，去三号楼找石头试试新悟的扣角吧！」',
      rumors: [
        '二楼阳台飘来炒青椒的香味，阿满喊你趁天没黑再来两把。',
        '有几个一年级小孩蹲在跳房子格子边，学着你刚才的拱掌空拍。'
      ],
      shortcutHint: '别拍卡正中！用拱掌拍在翘起边外侧，进风口吃满暴击能一拍连带两张。'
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
      kidTitle: '厚纸叠卡王',
      avatarIdx: 1,
      x: 0.275,
      y: 0.74,
      landmark: 'tree_shade',
      defaultStyle: 'knuckle',
      requiresNodes: ['lid'],
      lockHint: '先在旧井盖赢下阿满，领悟「扣角」再来破厚卡',
      unlockRewardText: '首胜领悟手法「斜切」',
      unlockStyle: 'slice',
      rewardMao: 6,
      rewardPackPts: 30,
      rewardRep: 22,
      dailyLine: '石头把两张硬纸卡糊成一摞拍在水泥台上：「平拍我这厚卡？手拍红了都纹丝不动！」',
      clearedLine: '石头盯着自己翘成弓形的硬纸卡直嘀咕：「居然真被扣角撬起来了……雨桐那边更难缠。」',
      rumors: [
        '三号楼大梧桐树下凉风习习，石头正在往新卡背面糊双面胶。',
        '听说石头的铁皮巨灵神连着守了三天擂，谁也没拍动过。'
      ],
      shortcutHint: '厚卡叠压直接拱掌会吃减伤：先用扣角精准点砸卡角撬出大缝，再一掌灌风收割！'
    },
    {
      id: 'kiosk',
      act: 1,
      type: 'shop',
      canShop: true,
      name: '沈婆婆小卖部',
      shortName: '沈婆婆小卖部',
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
      dailyLine: '沈婆婆摇着蒲扇笑眯眯：「刚进了两箱新卡包，还有筐一毛散卡，手累了歇会儿再拍。」',
      clearedLine: '暖黄灯泡下摆满闪卡包，连炸彩池揣兜了就来这儿搓两手。',
      rumors: [
        '小卖部冰柜嗡嗡响着，玻璃罐里的酸梅糖和五毛卡包码得整整齐齐。',
        '沈婆婆说昨晚收了一批旧货倒进一毛筐，里头混着几张沉得怪的灰卡。'
      ],
      shortcutHint: '一毛筐里普通卡约 3g，掂着超过 11g 还带暗金细裂纹的，准是伪标残卡！'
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
      kidTitle: '顽皮涂鸦手',
      avatarIdx: 6,
      x: 0.71,
      y: 0.75,
      landmark: 'slide_pit',
      defaultStyle: 'cup',
      requiresNodes: ['lid'],
      lockHint: '先在旧井盖赢下阿满，小漆才肯把油漆阵摆出来',
      unlockRewardText: '熟悉油膜气爆机制 · 丰厚赏金',
      rewardMao: 7,
      rewardPackPts: 32,
      rewardRep: 24,
      dailyLine: '小漆指尖沾着红颜料嘿嘿笑：「我往滑梯铁板上抹了点缝纫机油，卡滑得跟冰一样！」',
      clearedLine: '小漆顶着一头沙子鼓掌：「哇靠，油膜遇火直接砰地炸翻一片，这招太帅了！」',
      rumors: [
        '滑梯旁画满了歪歪扭扭的粉笔火焰，小漆正拿油刷逗围观小孩。',
        '有人说火系卡或者高速撞击擦过油膜，会把整排卡直接掀飞！'
      ],
      shortcutHint: '场地有暗虹色油膜斑块！用爆燃/火系卡或高速推撞擦过油膜，触发闪燃气爆 ×2.2 掀翻邻卡！'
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
      lockHint: '先赢下三号楼石头领悟「斜切」，否则贴地覆膜吸死拍不动',
      unlockRewardText: '首胜领悟「飞卡」并解锁手工改卡！',
      unlockStyle: 'throw',
      unlockCraft: true,
      rewardMao: 8,
      rewardPackPts: 36,
      rewardRep: 26,
      dailyLine: '雨桐扶了扶带水珠的圆框眼镜：「覆膜沾水会产生真空吸附，硬拍只会震麻手心哦。」',
      clearedLine: '雨桐合上小本子微笑：「斜切借水滑撞再引电，漂亮。这两招飞卡和改卡窍门送你了。」',
      rumors: [
        '小卖部雨棚滴水聚成一滩镜面水洼，雨桐正拿卡在试水膜阻力。',
        '听说雷系卡打进水洼会劈啪窜电，把吸死在地上的覆膜卡全震翘！'
      ],
      shortcutHint: '覆膜卡在水洼里吸附极强！改用斜切贴地破膜当冰壶连撞，或换雷系卡在水洼引爆全员感电！'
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
      lockHint: '需先赢下石头、小漆与雨桐，齐聚四大手法再赴小区王之约',
      unlockRewardText: '首胜冲出小区 · 解锁第二幕「青藤街区」！',
      unlocksAct: 2,
      rewardMao: 15,
      rewardPackPts: 55,
      rewardRep: 48,
      dailyLine: '夏燃勒紧红色发带，把八张卡排在夕阳下的中圈：「全小区都在传你的灰卡，来，赢我才够格跨出北门！」',
      clearedLine: '篮球场围观人群轰然炸锅，夏燃爽朗大笑：「行！梧桐小区归你罩了——北门外的青藤街区，去炸个痛快！」',
      rumors: [
        '篮球场篮筐下围了两层人，都在等小区新王挑战夏燃的八卡连阵。',
        '夏燃最擅趁你不备一掌压平全场翘角，看见她亮红框的阵眼卡必须抢先翻掉！'
      ],
      shortcutHint: '优先抢翻亮红框倒计时的阵眼卡，破招打断直接涨气势；同时利用西南水洼感电与东南油膜引爆双线收割！'
    },

    // ---------- 第二幕：青藤街区（打赢夏燃后 Zoom-Out 解锁 4 个新据点） ----------
    {
      id: 'school',
      act: 2,
      type: 'battle',
      name: '实验小学后门',
      shortName: '实验小学',
      place: '青藤街区 · 实验小学后门',
      stageName: '飞卡散阵',
      kid: '飞仔',
      kidTitle: '放学游击快手',
      avatarIdx: 4,
      x: 0.28,
      y: 0.49,
      landmark: 'school_gate',
      defaultStyle: 'throw',
      requiresNodes: ['court'],
      lockHint: '击败梧桐小区王·夏燃，跨出北门解锁青藤街区',
      unlockRewardText: '打开街区声望 · 丰厚彩池底金',
      rewardMao: 14,
      rewardPackPts: 45,
      rewardRep: 35,
      dailyLine: '飞仔压低绿鸭舌帽吹了声口哨：「哟，梧桐小区的头牌？进了青藤街，我的散阵可没那么好凑一起翻！」',
      clearedLine: '飞仔摘下耳机服了气：「飞卡留场再二段扫过接力？怪不得夏燃都栽在你手里！」',
      rumors: [
        '实验小学放学铃刚打完，后门小铁栏边挤满了举着卡册比划的学生。',
        '飞仔的卡摆得四面散开，正适合拿飞卡砸进阵心再借留场卡二段弹射！'
      ],
      shortcutHint: '散阵别一张张硬抠：先甩飞卡砸散并留在场中当垫脚跳板，下一拍扫过留场卡触发二段接力！'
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
      stageName: '鉴卡摊 · 冰壶连环',
      kid: '白砚',
      kidTitle: '文具街鉴卡师',
      avatarIdx: 5,
      x: 0.64,
      y: 0.59,
      landmark: 'stationery_alley',
      defaultStyle: 'slice',
      requiresNodes: ['court'],
      lockHint: '击败夏燃解锁青藤街区后开放文具一条街与秘藏卡包',
      unlockRewardText: '开放「文具街秘藏包」高阶拆包与鉴卡',
      rewardMao: 16,
      rewardPackPts: 50,
      rewardRep: 38,
      dailyLine: '白砚在霓虹灯下捻着一张满幅异画：「想买街区秘藏包可以随时挑，不过想让我给你掌眼——先接我这盘水膜冰壶阵。」',
      clearedLine: '白砚把那张黑金样卡推到灯下细看：「你手里那张伪标，绝对不是江城印刷厂的普通废版……」',
      rumors: [
        '文具一条街挂满暖红灯笼，两块一包的秘藏闪卡天天被抢空。',
        '白砚眼光毒得很，听说他一眼就能看出废卡里藏没藏真金底漆。'
      ],
      shortcutHint: '两片交叉水洼连成冰道！顺着斜线用斜切或雷系卡打穿第一张覆膜卡，能像保龄球一样连撞掀翻整串！'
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
      kidTitle: '夜市铁腕守擂人',
      avatarIdx: 7,
      x: 0.81,
      y: 0.47,
      landmark: 'overpass_night',
      defaultStyle: 'knuckle',
      requiresNodes: ['school'],
      requiresAnyNodes: ['school', 'alley'],
      lockHint: '先在青藤街区赢下飞仔或白砚，夜市擂台才会给你留座',
      unlockRewardText: '夜市高额赏金 · 直指少年宫入场券',
      rewardMao: 20,
      rewardPackPts: 55,
      rewardRep: 44,
      dailyLine: '高远擦了把额角汗珠，在烤肠摊暖灯下拍响铁板：「天桥上风大，轻卡站不住脚——来碰碰我的铁卡油阵！」',
      clearedLine: '天桥围观的路人齐声喝彩，高远咧嘴大笑：「好家伙，连我这铁壁都给你轰穿了，陆峥就在前头少年宫！」',
      rumors: [
        '天桥夜市灯串随晚风晃荡，高远的铁卡阵已经连赢七个街区挑战者。',
        '高远卡阵里夹着大滩烤摊溅落的油斑，先敲松铁卡再引爆油膜事半功倍！'
      ],
      shortcutHint: '高远阵眼每 2 拍会给最硬两张卡叠甲！先用扣角/爆燃打断阵眼并引爆中央油膜，一口气轰散铁壁！'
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
      lockHint: '需先在青藤街区击败飞仔、白砚与高远，方能登临少年宫正擂',
      unlockRewardText: '加冕青藤街区王 · 揭开江城大桥前路',
      rewardMao: 30,
      rewardPackPts: 85,
      rewardRep: 80,
      dailyLine: '陆峥双指夹着黑金秘藏卡微微抬眼：「梧桐小区走出来的黑马？让我看看，你那张残卡到底藏着哪尊真神。」',
      clearedLine: '少年宫环形看台静了一瞬，旋即掌声雷动。陆峥将金龙卡收入袖中：「青藤街区容不下你了——江城大桥那边，很快会寄来请柬。」',
      rumors: [
        '少年宫白色穹顶下灯光大亮，整个青藤街区的高手都来围观陆峥守擂。',
        '陆峥的水油双阵藏着两枚阵眼，善用破招打断 + 爆气高光 + 巧劲完美窗方能克敌！'
      ],
      shortcutHint: '水洼与油膜对称布局，两枚阵眼交替施压：控好巧劲金窗攒气势，破招打断后以爆气连爆水电与油火双反应！'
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
      unlockHint: '击败青藤少年宫·陆峥，名声传过江面后开启跨江市赛。',
      teaser: '赤红斜拉索横跨暮色江面，桥头旧码头聚着全市各区的老牌拍卡传奇。'
    },
    {
      id: 'arena',
      name: '江城体育馆',
      subtitle: '第四幕 · 全国大赛',
      x: 0.84,
      y: 0.24,
      icon: 'stadium',
      unlockHint: '夺得江城市赛头名并觉醒两张以上伪标残卡后开放。',
      teaser: '对岸万众聚光灯下的穹顶赛馆，各地秘传手法与顶级黑金 MR 卡在此交锋。'
    },
    {
      id: 'heaven',
      name: '天外擂台',
      subtitle: '终章 · 国运之战 SSR',
      x: 0.79,
      y: 0.11,
      icon: 'spire',
      unlockHint: '唤醒伪标真身 SSR、登临全国之巅后破云现世。',
      teaser: '霞光云海之上的金色古擂——当年被错印成 0 战力废卡的真正来历，将于此揭晓。'
    }
  ];

  const LANDMARK_MAP = Object.fromEntries(DISTANT_LANDMARKS.map((d) => [d.id, d]));

  /* ==================== 地图路径连线（紧贴 world-map.webp 真实巷道与马路） ==================== */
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

  /* ==================== 物理战阵配置生成器 (#1 安全 vs 加码豪赌) ==================== */
  const BATTLE_BLUEPRINTS = {
    lid: {
      maxShots: 5,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: null,
      introSafe: '阿满：「拍在翘起边外侧，趁风口正大一掌吹翻！」',
      introRisky: '阿满：「加码豪赌？行！我再压一张硬铁卡，少给你一拍，敢接吗？」',
      winSafe: '阿满服气地把五毛钢镚拍到井盖上，顺手教你一招「扣角」撬厚卡。',
      winRisky: '阿满目瞪口呆：「加了铁卡少一拍都能全炸穿？！这把双倍半归你！」',
      cards: [
        { cardId: 'n_fish',  x: -66, y: -32, angle: -0.18, curls: [4, 22, 4, 2], hp: 40 },
        { cardId: 'n_wind',  x: 68,  y: -24, angle: 0.22,  curls: [2, 4, 5, 22], hp: 42 },
        { cardId: 'r_horse', x: 2,   y: 56,  angle: 0.06,  curls: [20, 4, 2, 4], hp: 50 }
      ],
      riskyExtra: [
        { cardId: 'nr_axe', x: 0, y: -56, angle: -0.08, curls: [3, 3, 10, 3], hp: 112, mat: 'iron' }
      ]
    },

    shade: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [],
      enemyMove: { move: 'armor', turns: 2, name: '叠纸加固', desc: '2 拍后为最硬两张卡各加 24 点护盾血量' },
      introSafe: '石头：「贴了两层纸板还叠一块，用刚悟的扣角先撬翘再吹！」',
      introRisky: '石头：「豪赌局？我把压箱底的铁牛也压上来，拍数减一，来硬碰硬！」',
      winSafe: '石头摸着后脑勺叹服：「连叠卡都能一敲起翘，顺便给你演示我的压箱绝活——斜切！」',
      winRisky: '树荫下围观的发小集体起哄，石头甘拜下风掏出整把零花钱！',
      cards: [
        { cardId: 'n_bear', x: -58, y: -14, angle: -0.1,  stackZ: 0, curls: [1, 1, 1, 1], hp: 92 },
        { cardId: 'r_pig',  x: -44, y: 2,   angle: 0.24,  stackZ: 1, curls: [3, 2, 14, 2], hp: 86 },
        { cardId: 'nr_axe', x: 66,  y: 8,   angle: -0.14, stackZ: 0, curls: [2, 2, 2, 2], hp: 122,
          intent: { move: 'armor', turns: 2, name: '叠纸加固', desc: '倒计时归零加固最硬两张卡' } },
        { cardId: 'n_wind', x: 10,  y: 72,  angle: 0.12,  curls: [16, 3, 2, 3], hp: 44 }
      ],
      riskyExtra: [
        { cardId: 'sr_bull', x: 12, y: -72, angle: 0.18, curls: [2, 2, 4, 2], hp: 128, mat: 'iron' }
      ]
    },

    slide: {
      maxShots: 6,
      hasRidges: true,
      puddles: [],
      oilSpots: [
        { x: 16, y: 6, rx: 72, ry: 52, rot: -0.22 }
      ],
      enemyMove: { move: 'oil', turns: 2, name: '泼油造滑', desc: '2 拍后往场心再泼一摊煤油膜' },
      introSafe: '小漆：「嘻嘻，沙坑铁板上刚涂的油膜！带火星的卡一碰说不定直接炸开花哦！」',
      introRisky: '小漆：「加码玩大点？那我往油斑正中压一张铁卡，少给你一拍看你炸不炸得飞！」',
      winSafe: '油膜被火浪轰出一圈金烟，小漆拍手欢呼把兜里的零花钱全递了过来。',
      winRisky: '一记气爆连铁卡带油膜全掀翻了天，小漆直呼你比消防车还猛！',
      cards: [
        { cardId: 'nr_oil',  x: -58, y: -38, angle: -0.2,  curls: [4, 16, 3, 2], hp: 56 },
        { cardId: 'r_horse', x: 24,  y: -14, angle: 0.14,  curls: [3, 4, 14, 3], oil: true, hp: 58,
          intent: { move: 'oil', turns: 2, name: '泼油造滑', desc: '倒计时归零补泼油膜' } },
        { cardId: 'n_bear',  x: 68,  y: 34,  angle: -0.18, curls: [2, 2, 3, 12], oil: true, hp: 84 },
        { cardId: 'n_fish',  x: -36, y: 62,  angle: 0.25,  curls: [18, 3, 2, 3], hp: 42 }
      ],
      riskyExtra: [
        { cardId: 'nr_axe', x: -6, y: 12, angle: 0.08, curls: [2, 2, 2, 2], oil: true, hp: 118, mat: 'iron' }
      ]
    },

    rain: {
      maxShots: 6,
      hasRidges: true,
      puddles: [
        { x: -6, y: 12, rx: 94, ry: 64, rot: 0.18 }
      ],
      oilSpots: [],
      enemyMove: { move: 'wet', turns: 2, name: '泼水增膜', desc: '2 拍后将全场卡片浇湿增强吸附' },
      introSafe: '雨桐：「水洼里的覆膜卡贴地死紧，用斜切当冰壶连撞，或者引雷感电试试！」',
      introRisky: '雨桐：「要加码豪赌吗？我多放一张铁卡镇水洼，拍数减一，算准角度再出手。」',
      winSafe: '雨洼水花四溅，覆膜卡连环翻飞！雨桐把「飞卡留场」和手工改卡手记借给了你。',
      winRisky: '水洼感电一击清空铁卡，雨桐在小本本上重重画了三颗星，豪赌赏金翻倍奉上！',
      cards: [
        { cardId: 'nr_rain', x: -60, y: 18,  angle: 0.12,  curls: [1, 2, 1, 1], wet: true, hp: 58,
          intent: { move: 'wet', turns: 2, name: '泼水增膜', desc: '倒计时归零浇湿全场增吸附' } },
        { cardId: 'n_bug',   x: 8,   y: 6,   angle: -0.15, curls: [1, 1, 2, 1], wet: true, hp: 54 },
        { cardId: 'r_flash', x: 72,  y: -10, angle: 0.2,   curls: [2, 1, 1, 1], wet: true, hp: 60 },
        { cardId: 'r_horse', x: 2,   y: -78, angle: 0.04,  curls: [12, 2, 2, 2], hp: 52 }
      ],
      riskyExtra: [
        { cardId: 'sr_bull', x: -16, y: 74, angle: -0.12, curls: [2, 2, 2, 2], wet: true, hp: 126, mat: 'iron' }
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
      enemyMove: { move: 'press', turns: 2, name: '旋风压阵', desc: '2 拍后一掌压平全场所有翘角！' },
      introSafe: '夏燃：「水洼、油斑、叠卡全摆齐了！抢在我的阵眼压平全场前，把八卡阵炸穿吧！」',
      introRisky: '夏燃：「小区王擂台还敢加码豪赌？！好骨气！再添一张碎钻重铁卡，少给你一拍！」',
      winSafe: '夕阳拉长了你的影子，篮球场边欢呼炸响！北门铁栅外，青藤街区向你豁然展开！',
      winRisky: '以豪赌之姿掀翻小区王九卡阵！全场彻底沸腾，你的名号瞬间传出了梧桐小区北门！',
      cards: [
        { cardId: 'n_wind',    x: -82, y: -58, angle: -0.2,  curls: [2, 18, 4, 2], hp: 46 },
        { cardId: 'nr_fire',   x: 2,   y: -74, angle: 0.08,  curls: [4, 4, 18, 4], hp: 56 },
        { cardId: 'sr_fan',    x: 78,  y: -42, angle: 0.24,  curls: [3, 2, 4, 18], oil: true, hp: 64 },
        { cardId: 'n_bear',    x: -12, y: -4,  angle: -0.1,  stackZ: 0, curls: [2, 2, 2, 2], hp: 96 },
        { cardId: 'sr_bull',   x: 4,   y: 8,   angle: 0.22,  stackZ: 1, curls: [4, 12, 4, 4], hp: 112,
          intent: { move: 'press', turns: 2, name: '旋风压阵', desc: '倒计时归零压平全场翘角' } },
        { cardId: 'nr_rain',   x: -66, y: 46,  angle: 0.14,  curls: [2, 2, 2, 2], wet: true, hp: 60 },
        { cardId: 'r_thunder', x: -24, y: 76,  angle: -0.15, curls: [14, 2, 2, 2], wet: true, hp: 54 },
        { cardId: 'ur_axe',    x: 72,  y: 50,  angle: -0.26, curls: [14, 4, 4, 2], oil: true, hp: 132 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: -64, y: -8, angle: 0.3, curls: [2, 2, 2, 2], hp: 146, mat: 'iron' }
      ]
    },

    // ---------- 第二幕：青藤街区（4 个街区高阶战阵） ----------
    school: {
      maxShots: 7,
      hasRidges: true,
      puddles: [
        { x: -68, y: -48, rx: 52, ry: 40, rot: 0.15 }
      ],
      oilSpots: [
        { x: 64, y: 54, rx: 56, ry: 40, rot: -0.2 }
      ],
      enemyMove: { move: 'press', turns: 3, name: '扫堂压角', desc: '3 拍后压平全场翘角' },
      introSafe: '飞仔：「街区第一关先尝尝我的四角散阵，飞卡留场玩不转可要吃瘪！」',
      introRisky: '飞仔：「刚进街区就敢跟我豪赌？正中给你加张硬铁盾，少一拍，请！」',
      winSafe: '飞仔连连吹口哨：「二段留场接力玩得这么溜，青藤街这回真来了个狠角色！」',
      winRisky: '后门一群小学生看直了眼，飞仔愿赌服输把双倍半筹码全推了过来！',
      cards: [
        { cardId: 'sr_bull',  x: -76, y: -58, angle: 0.28,  curls: [4, 10, 3, 2], wet: true, hp: 118 },
        { cardId: 'sr_bird',  x: 74,  y: -56, angle: -0.22, curls: [2, 4, 14, 2], hp: 96,
          intent: { move: 'press', turns: 3, name: '扫堂压角', desc: '倒计时归零压平全场翘角' } },
        { cardId: 'hr_bow',   x: -10, y: 6,   angle: 0.08,  curls: [4, 4, 12, 4], hp: 112 },
        { cardId: 'nr_fire',  x: 64,  y: 56,  angle: -0.3,  curls: [14, 3, 2, 3], oil: true, hp: 62 },
        { cardId: 'r_pig',    x: -66, y: 60,  angle: 0.16,  curls: [3, 12, 3, 3], hp: 94 },
        { cardId: 'sr_fan',   x: 4,   y: -78, angle: -0.1,  curls: [4, 4, 16, 4], hp: 72 }
      ],
      riskyExtra: [
        { cardId: 'ur_axe', x: 14, y: 58, angle: 0.14, curls: [2, 2, 2, 2], hp: 148, mat: 'iron' }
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
      enemyMove: { move: 'wet', turns: 2, name: '双池覆水', desc: '2 拍后补浇水膜锁死卡面' },
      introSafe: '白砚：「两道水池错落相接，能一记斜切冰壶连撞穿场，我就认可你的眼力。」',
      introRisky: '白砚：「加码赌文具街秘藏基金？好，再加一张黑金铁卡守中线，拍数减一。」',
      winSafe: '白砚轻拂衣袖露出赞许：「收放自如！我的秘藏包柜台和鉴卡灯随时为你留着。」',
      winRisky: '文具街整条巷子都知道你破了白砚的豪赌冰壶阵，赏金沉甸甸落袋！',
      cards: [
        { cardId: 'pr_snake',     x: -64, y: -42, angle: 0.32,  curls: [2, 2, 10, 2], wet: true, hp: 92,
          intent: { move: 'wet', turns: 2, name: '双池覆水', desc: '倒计时归零浇湿全场卡' } },
        { cardId: 'nr_rain',      x: -16, y: -12, angle: -0.18, curls: [2, 2, 2, 2],  wet: true, hp: 68 },
        { cardId: 'r_flash',      x: 34,  y: 18,  angle: 0.24,  curls: [2, 2, 2, 2],  wet: true, hp: 68 },
        { cardId: 'pr_leizhenzi', x: 78,  y: 48,  angle: -0.14, curls: [12, 2, 2, 2], wet: true, hp: 84 },
        { cardId: 'sr_roc',       x: 58,  y: -58, angle: 0.22,  curls: [4, 4, 16, 4], hp: 78 },
        { cardId: 'hr_bow',       x: -54, y: 58,  angle: -0.25, curls: [14, 3, 2, 3], hp: 118 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: 6, y: 42, angle: 0.08, curls: [2, 2, 2, 2], wet: true, hp: 152, mat: 'iron' }
      ]
    },

    bridge: {
      maxShots: 7,
      hasRidges: true,
      puddles: [],
      oilSpots: [
        { x: 0, y: 2, rx: 88, ry: 60, rot: -0.15 }
      ],
      enemyMove: { move: 'armor', turns: 2, name: '铁壁重铸', desc: '2 拍后大幅加固最硬两张卡！' },
      introSafe: '高远：「天桥夜风配重铁阵，别让我的铁壁阵眼拖到两拍以后！」',
      introRisky: '高远：「夜市豪赌局！多压一张碎钻铁卡、少一拍，输了可别哭着下天桥！」',
      winSafe: '高远豪爽拍了拍你肩膀：「真痛快！去少年宫找陆峥吧，他等像你这样的对手很久了！」',
      winRisky: '整座天桥夜市的摊主都在给你鼓掌，高远把双倍半赌注拍得山响！',
      cards: [
        { cardId: 'ur_xiangyu', x: -20, y: -10, angle: -0.12, stackZ: 0, curls: [2, 2, 2, 2], oil: true, hp: 146 },
        { cardId: 'sr_bull',    x: -4,  y: 4,   angle: 0.22,  stackZ: 1, curls: [4, 14, 4, 4], oil: true, hp: 126,
          intent: { move: 'armor', turns: 2, name: '铁壁重铸', desc: '倒计时归零加固最硬两张卡' } },
        { cardId: 'nr_axe',     x: 68,  y: -46, angle: -0.2,  curls: [2, 2, 12, 2], oil: true, hp: 128 },
        { cardId: 'hr_zhurong', x: -72, y: -52, angle: 0.18,  curls: [4, 16, 4, 2], hp: 96 },
        { cardId: 'hr_bow',     x: 72,  y: 48,  angle: 0.26,  curls: [12, 3, 2, 3], oil: true, hp: 118 },
        { cardId: 'r_pig',      x: -64, y: 54,  angle: -0.16, curls: [10, 4, 2, 4], hp: 96 },
        { cardId: 'sp_fan',     x: 4,   y: -80, angle: 0.05,  curls: [3, 3, 18, 3], hp: 78 }
      ],
      riskyExtra: [
        { cardId: 'mr_sword', x: 8, y: 76, angle: -0.1, curls: [2, 2, 2, 2], oil: true, hp: 156, mat: 'iron' }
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
      enemyMove: { move: 'press', turns: 2, name: '龙威压阵', desc: '双阵眼交替：压平全场翘角 & 铁壁加固！' },
      introSafe: '陆峥：「水电与油火对称成阵，两枚阵眼同列——让我见识梧桐新王的全部成色。」',
      introRisky: '陆峥眸光一锐：「在少年宫主擂开豪赌？甚好，再加黑金铁阵眼一枚，少一拍见高下！」',
      winSafe: '金光贯破少年宫穹顶，陆峥微笑颔首：「青藤街区已是你的天下，江城大桥那边等你。」',
      winRisky: '以豪赌绝杀青藤街区王！全场鸦雀无声后爆出山呼海啸般的呐喊！',
      cards: [
        { cardId: 'mr_sword', x: 0,   y: -6,  angle: 0.08,  stackZ: 1, curls: [4, 12, 4, 4], hp: 158,
          intent: { move: 'press', turns: 2, name: '龙威压阵', desc: '倒计时归零压平全场翘角' } },
        { cardId: 'ur_axe',   x: -14, y: -18, angle: -0.14, stackZ: 0, curls: [2, 2, 2, 2], hp: 146 },
        { cardId: 'pr_snake', x: -74, y: 10,  angle: 0.22,  curls: [2, 2, 10, 2], wet: true, hp: 96,
          intent: { move: 'armor', turns: 3, name: '秘藏护壁', desc: '倒计时归零加固最硬两张卡' } },
        { cardId: 'r_thunder',x: -56, y: 66,  angle: -0.18, curls: [14, 2, 2, 2], wet: true, hp: 66 },
        { cardId: 'nr_rain',  x: -66, y: -56, angle: 0.14,  curls: [2, 14, 2, 2], wet: true, hp: 68 },
        { cardId: 'sp_fan',   x: 68,  y: -52, angle: -0.24, curls: [3, 2, 16, 4], oil: true, hp: 86 },
        { cardId: 'sr_bull',  x: 74,  y: 12,  angle: 0.18,  curls: [4, 4, 4, 12], oil: true, hp: 128 },
        { cardId: 'nr_fire',  x: 56,  y: 66,  angle: -0.26, curls: [16, 3, 2, 3], oil: true, hp: 66 },
        { cardId: 'hr_bow',   x: 2,   y: 82,  angle: 0.06,  curls: [16, 4, 2, 4], hp: 118 }
      ],
      riskyExtra: [
        { cardId: 'sr_bird', x: 2, y: -86, angle: -0.08, curls: [2, 2, 2, 2], hp: 136, mat: 'iron' }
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

    const riskySummary = `加插 ${extraCards.length} 张贴地铁卡 · 拍数 ${bp.maxShots}→${maxShots} 拍 · 赏金 ×2.5（${formatMoney(rewardMao)}）+ 拆包进度 +${rewardPackPts}`;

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

  /* ==================== 存档、初始化与校验 ==================== */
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
      clearedNodes: [],
      winCounts: {},
      riskyCleared: [],
      bestProgress: {},
      selectedNodeId: 'lid',
      collection: [
        { cardId: 'fake_wukong', peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 },
        { cardId: 'n_fish',      peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 },
        { cardId: 'n_wind',      peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 },
        { cardId: 'r_horse',     peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 },
        { cardId: 'n_bear',      peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 }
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
      merged.collection = raw.collection
        .filter((e) => e && typeof e.cardId === 'string')
        .map((e) => ({
          cardId: e.cardId,
          peelStage: clamp(Math.round(Number(e.peelStage) || 0), 0, 3),
          resonance: Math.max(0, Math.round(Number(e.resonance) || 0)),
          modId: e.modId || null,
          bonusPower: Math.max(0, Math.round(Number(e.bonusPower) || 0)),
          battles: Math.max(0, Math.round(Number(e.battles) || 0))
        }));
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
        const txt = localStorage.getItem(SAVE_KEY);
        if (txt) {
          return sanitizeState(JSON.parse(txt));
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
      }
    } catch (_) {}
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  /* ==================== 据点解锁、推荐与日常传闻 (#18 & #19) ==================== */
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
      lockReason = node.lockHint || '继续赢得前序切磋后解锁';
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
        return '沈婆婆推了推老花镜：「你兜里那张灰卡在发光呢，快擦漆瞧瞧里面藏了啥！」';
      }
      if (state.pot && state.pot.mao > 0) {
        return `沈婆婆笑着指柜台：「连赢 ${state.pot.streak} 把攒了 ${formatMoney(state.pot.mao)} 彩池啦，落袋买包压压惊？」`;
      }
      return state.act >= 2 ? node.clearedLine : node.dailyLine;
    }
    const cleared = state.clearedNodes.includes(nodeId);
    return cleared ? node.clearedLine : node.dailyLine;
  }

  function getAmbientRumor(state) {
    const pool = [];
    const repInfo = getReputationInfo(state.reputation);
    if (state.pot && state.pot.streak >= 2) {
      pool.push(`院里小孩齐声起哄：「连炸 ${state.pot.streak} 场！彩池滚到 ${formatMoney(state.pot.mao)}（${state.pot.mult.toFixed(1)}×）了，还敢不敢再押一把？」`);
    }
    const readyFakes = getReadyFakes(state);
    if (readyFakes.length > 0) {
      const cDef = host.V4Cards?.CARD_MAP?.[readyFakes[0].cardId];
      const fakeTitle = cDef?.fakeName || '异样残卡';
      pool.push(`指尖一阵温热——「${fakeTitle}」实战共鸣已满，回卡册亲手擦漆即可破壳觉醒！`);
    }
    if (state.act >= 2) {
      pool.push(`青藤街区晚风正暖，你现在已是「${repInfo.title}」，文具街和天桥夜市都传开了你的掌风。`);
      pool.push('文具一条街亮起一排暖红灯笼，白砚摊位上的秘藏闪卡包据说能搓出黑金 MR！');
    } else {
      pool.push(`夕阳洒满梧桐小区，你是「${repInfo.title}」。${ACTS[1].ambience}`);
    }
    for (const n of NODES) {
      if (n.act === state.act && n.rumors && n.rumors.length && isNodeUnlocked(state, n.id)) {
        pool.push(n.rumors[0]);
      }
    }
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

    // 每满 100 拆包进度自动折算 5 毛赏包券（额外记入零花钱补贴或返回供提示）
    let bonusPacks = 0;
    while (state.packPts >= 100) {
      state.packPts -= 100;
      bonusPacks += 1;
      state.moneyMao += 5; // 每满 100 拆包进度额外赏 5 毛（恰好一包五毛包）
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

  /* ==================== 肉鸽三选一构筑 (#5 绝不重复同类) ==================== */
  function pickRandom(arr) {
    if (!arr || !arr.length) return null;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function getCollectionEntry(state, cardId) {
    return (state.collection || []).find((e) => e.cardId === cardId) || null;
  }

  function addCardToCollection(state, cardId) {
    if (!cardId) return { added: false, entry: null };
    const existing = getCollectionEntry(state, cardId);
    if (existing) return { added: false, entry: existing };
    const entry = { cardId, peelStage: 0, resonance: 0, modId: null, bonusPower: 0, battles: 0 };
    state.collection.push(entry);
    saveState(state);
    return { added: true, entry };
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

    // 1. 选项一（type: 'card'）：1 张新卡或手牌淬炼强化
    let cardChoice;
    const allCards = (cardsApi && Array.isArray(cardsApi.CARDS)) ? cardsApi.CARDS : [];
    const allowedGrades = act >= 2
      ? ['SR', 'HR', 'PR', 'UR', 'SP', 'MR']
      : ['R', 'NR', 'SR'];

    const eligibleNew = allCards.filter((c) => !c.isFake && c.grade !== 'SSR' && allowedGrades.includes(c.grade) && !ownedIds.has(c.id));
    const fallbackNew = allCards.filter((c) => !c.isFake && c.grade !== 'SSR' && !ownedIds.has(c.id));
    const pickedNew = pickRandom(eligibleNew.length ? eligibleNew : fallbackNew);

    if (pickedNew) {
      const sch = cardsApi?.SCHOOLS?.[pickedNew.school];
      const mat = cardsApi?.MATERIALS?.[pickedNew.mat];
      cardChoice = {
        id: `draft_card_${pickedNew.id}`,
        type: 'card',
        categoryLabel: '收编新卡',
        badge: pickedNew.grade,
        title: pickedNew.name,
        subtitle: `${pickedNew.grade} · ${mat ? mat.name : pickedNew.mat} · ${sch ? sch.name : pickedNew.school}`,
        desc: pickedNew.perk || pickedNew.flavor || '收进书包卡册，随时可换入井盖首发。',
        cardId: pickedNew.id,
        grade: pickedNew.grade,
        school: pickedNew.school,
        isUpgrade: false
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
        subtitle: '手牌底劲永久提升',
        desc: `将「${title}」压边打磨，出拍威力永久 +18，并附带少量伪标共鸣成长。`,
        cardId: targetId,
        isUpgrade: true,
        powerBonus: 18
      };
    }

    // 2. 选项二（type: 'mod'）：1 个手工改卡词条并绑定目标卡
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

    // 3. 选项三（type: 'relic'）：1 件街区法宝（若全集齐则自动给法宝精炼礼盒，仍与前两类绝不重类）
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
        subtitle: '已集齐全部法宝 · 换取高额赏金',
        desc: '立得 1元2毛 零花钱与 +40 拆包进度，回小卖部或文具街尽情搓包！',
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
          if (host.V4Cards?.CARD_MAP?.[entry.cardId]?.isFake && entry.peelStage < 3) {
            addFakeResonance(state, entry.cardId, 20);
          }
        }
        saveState(state);
        return { applied: true, type: 'card', summary: `${choice.title}，手牌底劲大涨！` };
      }
      addCardToCollection(state, choice.cardId);
      saveState(state);
      return { applied: true, type: 'card', summary: `新卡「${choice.title}」已收进书包卡册！` };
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
        summary: ok ? `已为「${targetTitle}」手工改装「${choice.title}」！` : '改卡目标不存在'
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

  /* ==================== 伪标实战共鸣与每关进度 (#13) ==================== */
  function getResonanceTarget(peelStage = 0) {
    return RESONANCE_TARGETS[clamp(peelStage, 0, RESONANCE_TARGETS.length - 1)] || 100;
  }

  function isFakeReadyToPeel(entry) {
    if (!entry) return false;
    const def = host.V4Cards?.CARD_MAP?.[entry.cardId];
    if (def && !def.isFake) return false;
    if (!def && !String(entry.cardId).startsWith('fake_')) return false;
    if ((entry.peelStage || 0) >= 3) return false;
    return (entry.resonance || 0) >= getResonanceTarget(entry.peelStage || 0);
  }

  function getReadyFakes(state) {
    return (state.collection || []).filter((e) => isFakeReadyToPeel(e));
  }

  function addFakeResonance(state, cardId, amount = 0) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    const def = host.V4Cards?.CARD_MAP?.[cardId];
    const isFake = def ? !!def.isFake : String(cardId).startsWith('fake_');
    if (!isFake || entry.peelStage >= 3) {
      return { cardId, resonance: entry.resonance || 0, target: 100, pct: 100, readyToPeel: false, peelStage: entry.peelStage };
    }

    const hasGourd = (state.relics || []).includes('jade_gourd');
    const gain = Math.max(0, Math.round(amount * (hasGourd ? 1.4 : 1.0)));
    const target = getResonanceTarget(entry.peelStage);
    const prev = entry.resonance || 0;
    entry.resonance = clamp(prev + gain, 0, target);
    const pct = clamp(Math.round((entry.resonance / target) * 100), 0, 100);
    const readyToPeel = entry.resonance >= target;
    saveState(state);

    return {
      cardId,
      prev,
      gain,
      resonance: entry.resonance,
      target,
      pct,
      readyToPeel,
      justBecameReady: prev < target && readyToPeel,
      peelStage: entry.peelStage
    };
  }

  function advanceFakePeel(state, cardId, newStage) {
    const entry = getCollectionEntry(state, cardId);
    if (!entry) return null;
    const prevStage = entry.peelStage || 0;
    const clamped = clamp(Math.round(newStage), prevStage, 3);
    entry.peelStage = clamped;
    if (clamped > prevStage) {
      entry.resonance = 0;
      state.reputation = (state.reputation || 0) + (clamped === 3 ? 35 : 15);
    }
    saveState(state);
    return {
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

  /* ==================== 胜负结算总入口（联动工具解锁、两幕切换、共鸣成长） ==================== */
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

    // #19 工具解锁世界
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

    // 伪标残卡实战共鸣成长（首发手牌中所有未满阶伪标卡均获得共鸣，主力出牌额外加成）
    const resonanceUpdates = [];
    const baseRes = (node.isBoss ? 42 : 28) + (opts.risky ? 14 : 0);
    for (const id of state.handIds || []) {
      const entry = getCollectionEntry(state, id);
      if (!entry) continue;
      entry.battles = (entry.battles || 0) + 1;
      const def = host.V4Cards?.CARD_MAP?.[id];
      const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
      if (isFake && entry.peelStage < 3) {
        const bonus = opts.activeCardId === id ? 12 : 0;
        const upd = addFakeResonance(state, id, baseRes + bonus);
        if (upd) resonanceUpdates.push(upd);
      }
    }

    const newlyUnlockedNodes = NODES
      .filter((n) => !beforeUnlocked.has(n.id) && isNodeUnlocked(state, n.id))
      .map((n) => n.id);

    // 可选自动入彩池（默认 false，由上层显式调用 addWinToPot 避免重复叠加）
    let potResult = null;
    if (opts.addToPot) {
      const cfg = buildBattleConfig(nodeId, !!opts.risky);
      potResult = addWinToPot(state, cfg.rewardMao, cfg.rewardPackPts);
    }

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
      potResult
    };
  }

  function recordBattleLoss(state, nodeId, progressPct = 0) {
    state.lastBattleNodeId = nodeId;
    if (state.stats) {
      state.stats.totalLosses = (state.stats.totalLosses || 0) + 1;
    }
    const progress = recordAttemptProgress(state, nodeId, progressPct);
    const busted = bustPot(state);
    // 败局中若进度 ≥ 45%，手牌伪标也能汲取少量不甘共鸣
    const resonanceUpdates = [];
    if (progress.currentPct >= 45) {
      for (const id of state.handIds || []) {
        const def = host.V4Cards?.CARD_MAP?.[id];
        const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
        if (isFake) {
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
    SAVE_VERSION,
    POT_MULTIPLIERS,
    RESONANCE_TARGETS,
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
    loadState,
    saveState,
    resetSave,
    consumeActUnlockFlag,

    // 世界节点与日常氛围 (#18, #19)
    isNodeUnlocked,
    getRecommendedNodeId,
    getNodeStatus,
    getAllNodeStatuses,
    getReputationInfo,
    getNodeDialogue,
    getAmbientRumor,

    // 约战配置 (#1)
    buildBattleConfig,
    getBattlePreview,

    // 连炸彩池 (#2)
    getPotMultiplier,
    addWinToPot,
    bankPot,
    bustPot,

    // 三选一构筑与改装 (#5)
    getModList,
    getRelicList,
    getModById,
    getRelicById,
    rollDraftChoices,
    applyDraftChoice,
    getCollectionEntry,
    addCardToCollection,
    equipCardToHand,
    applyModToCard,

    // 伪标共鸣与战绩进度 (#13)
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
