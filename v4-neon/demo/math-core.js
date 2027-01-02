/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 核心数学模型与全人物卡池 (math-core.js)
 * 【人话重构版】：彻底清除一切晦涩造词，100% 使用玩家一秒看懂的大白话：
 * - 牌型：单张 / 对子 / 两对 / 三条 / 顺子 / 同阵营 / 羁绊合击
 * - 数值：基础分 × 倍数 × 拍翻奖励（没拍翻敌牌 = 0 分；翻越多张倍数越高）
 * - 桌面反扣牌：普通牌(好翻) / 厚铁牌(先出对子或三条砸翘边) / 滑溜牌(出顺子削翻) / 护盾牌(先砸碎盾再翻)
 */
(function (global) {
  'use strict';

  // 五大阵营（相当于扑克花色，直接写大白话阵营名，一眼看懂！）
  const NATIONS = {
    huaxia:   { id: 'huaxia',   name: '中国历史', badge: '历史', color: '#e03e2d', accent: '#ffd37a', bg: 'linear-gradient(145deg, #3b1212 0%, #1b090b 100%)' },
    shenxian: { id: 'shenxian', name: '中国神话', badge: '神话', color: '#b76cff', accent: '#ffe58f', bg: 'linear-gradient(145deg, #271342 0%, #120921 100%)' },
    west:     { id: 'west',     name: '西方众神', badge: '西方', color: '#3b82f6', accent: '#bae6fd', bg: 'linear-gradient(145deg, #102445 0%, #091326 100%)' },
    japan:    { id: 'japan',    name: '日本百鬼', badge: '日本', color: '#ec4899', accent: '#fbcfe8', bg: 'linear-gradient(145deg, #381229 0%, #1a0814 100%)' },
    india:    { id: 'india',    name: '印度神话', badge: '印度', color: '#f59e0b', accent: '#fde68a', bg: 'linear-gradient(145deg, #3d2209 0%, #1c1005 100%)' },
    none:     { id: 'none',     name: '隐藏神卡', badge: '隐藏', color: '#9ca3af', accent: '#e5e7eb', bg: 'linear-gradient(145deg, #2b2927 0%, #171615 100%)' }
  };

  // 七种牌型 -> 桌面拍卡动作（跟扑克牌型 1:1 对应，一秒看懂！）
  const FORMATIONS = {
    single: {
      id: 'single', name: '单张', rule: '只算分最高的 1 张牌',
      physName: '轻拍 1 张', physType: 'poke',
      physDesc: '只能拍翻 1 张【普通牌】或【已翘边的牌】',
      baseChips: 5, baseMult: 1.0, lvChips: 8, lvMult: 0.8, color: '#94a3b8'
    },
    pair: {
      id: 'pair', name: '对子', rule: '2 张相同星级的牌',
      physName: '重砸厚牌', physType: 'heavy',
      physDesc: '专门把【厚铁牌 / 护盾牌】砸翘起边！（如果已经翘边就能直接砸翻）',
      baseChips: 10, baseMult: 1.8, lvChips: 10, lvMult: 1.0, color: '#f97316'
    },
    two_pair: {
      id: 'two_pair', name: '两对', rule: '两对相同星级的牌（4张）',
      physName: '范围重砸', physType: 'heavy_aoe',
      physDesc: '力气更大！一次能把最多 3 张【厚铁牌 / 护盾牌】砸翘边或砸翻',
      baseChips: 18, baseMult: 2.2, lvChips: 14, lvMult: 1.2, color: '#fb923c'
    },
    trips: {
      id: 'trips', name: '三条', rule: '3 张相同星级的牌',
      physName: '猛砸破铁', physType: 'heavy_aoe',
      physDesc: '猛砸桌面！大范围把【厚铁牌 / 护盾牌】砸翘边，已翘边的直接砸翻',
      baseChips: 26, baseMult: 3.0, lvChips: 18, lvMult: 1.6, color: '#ef4444'
    },
    ladder: {
      id: 'ladder', name: '顺子', rule: '4~5 张连续星级（比如 1星-2星-3星-4星）',
      physName: '贴桌横削', physType: 'slice',
      physDesc: '专克【滑溜牌】！贴着桌面把滑溜牌从底下铲翻',
      baseChips: 30, baseMult: 3.4, lvChips: 22, lvMult: 1.8, color: '#38bdf8'
    },
    nation: {
      id: 'nation', name: '同阵营', rule: '5 张同一阵营（有诸葛羽扇只需 4 张）',
      physName: '扇大风清场', physType: 'wind',
      physDesc: '扇出大风，一口气吹翻所有【普通牌】和【已翘边的牌】！（吹不动没翘边的厚铁牌）',
      baseChips: 35, baseMult: 4.0, lvChips: 25, lvMult: 2.0, color: '#facc15'
    },
    epic_duo: {
      id: 'epic_duo', name: '羁绊合击', rule: '同组搭档（如赵云+诸葛亮）一起出 + 满4张同阵营',
      physName: '重砸+大风全翻', physType: 'omni',
      physDesc: '终极大招！先震翘厚铁牌，再扇大风把整桌牌全掀翻！',
      baseChips: 50, baseMult: 5.5, lvChips: 32, lvMult: 2.8, color: '#e879f9'
    }
  };

  // 拍翻张数奖励倍数：0张=0分，1张=1倍，2张=1.8倍，3张=2.9倍，4张=4.3倍，5张=6倍
  function calcFlipMultiplier(F) {
    if (F <= 0) return 0;
    return Number((1.0 + 0.65 * (F - 1) + 0.15 * (F - 1) * (F - 1)).toFixed(2));
  }

  // 桌面上反扣的目标牌类型（全用大白话！）
  const ENEMY_TYPES = {
    thin: {
      type: 'thin', name: '普通牌', tag: '普通牌',
      weakness: '直接能拍翻', angle: 15, layers: 1,
      borderColor: '#cbd5e1', badgeBg: '#334155',
      desc: '边角本身就是翘着的，随便出牌或扇风都能拍翻。'
    },
    thick: {
      type: 'thick', name: '厚铁牌', tag: '厚铁牌',
      weakness: '先出【对子】砸翘边', angle: 0, layers: 1,
      borderColor: '#f97316', badgeBg: '#7c2d12',
      desc: '死死贴在桌上，扇风吹不动！必须先出【对子/两对/三条】把它砸翘边，下一拍再扇风吹翻！'
    },
    film: {
      type: 'film', name: '滑溜牌', tag: '滑溜牌',
      weakness: '出【顺子】削翻', angle: 4, layers: 1,
      borderColor: '#38bdf8', badgeBg: '#0c4a6e',
      desc: '表面太滑，重砸会打滑、扇风也吹不动！要凑 1-2-3-4星【顺子】贴桌削翻（或买破膜刀装备）。'
    },
    shield: {
      type: 'shield', name: '护盾牌', tag: '护盾牌',
      weakness: '先砸碎盾 ➔ 再扇翻', angle: 0, layers: 2,
      borderColor: '#facc15', badgeBg: '#713f12',
      desc: '带一层金护盾！第 1 次出【对子/三条】先把盾砸碎让它翘边，第 2 次就能吹翻得分！'
    }
  };

  // 全人物/神明卡池（去掉复杂的“猛将/奇袭/法神”分类，干干净净看阵营、星级、加几分、加几倍！）
  const HERO_CATALOG = [
    // === 中国历史 (huaxia) ===
    { id: 'hx_qin1',    name: '秦军步兵',   nation: 'huaxia', stars: 1, chips: 5,  mult: 0, img: '../assets/cards/f08.webp', lore: '1星中国历史基础牌，容易和同星牌凑【对子】砸厚牌。' },
    { id: 'hx_qin2',    name: '藤甲盾兵',   nation: 'huaxia', stars: 1, chips: 6,  mult: 0, img: '../assets/cards/f09.webp', lore: '1星中国历史基础牌，和秦军步兵凑【对子】正好砸翘厚铁牌。' },
    { id: 'hx_baima1',  name: '白马骑兵',   nation: 'huaxia', stars: 2, chips: 8,  mult: 0, img: '../assets/cards/h19.webp', lore: '2星中国历史牌，可凑同阵营或 1-2-3-4星顺子。' },
    { id: 'hx_nu',      name: '连弩弓手',   nation: 'huaxia', stars: 2, chips: 7,  mult: 1, img: '../assets/cards/h28.webp', lore: '2星中国历史牌，自带 +1 倍数。' },
    { id: 'hx_mulan',   name: '花木兰',     nation: 'huaxia', stars: 3, chips: 12, mult: 1, img: '../assets/cards/h29.webp', lore: '3星中国历史名将，+12 分 +1 倍。' },
    { id: 'hx_qinqiong',name: '秦琼',       nation: 'huaxia', stars: 3, chips: 13, mult: 1, img: '../assets/cards/h30.webp', lore: '3星中国历史名将，+13 分 +1 倍。' },
    { id: 'hx_zhaoyun', name: '赵云',       nation: 'huaxia', stars: 4, chips: 16, mult: 2, img: '../assets/cards/h27.webp', cpGroup: 'shuhan', cpLabel: '蜀汉搭档', lore: '4星主力！和觉醒后的【诸葛亮】或【关羽】一起出，触发超强【羁绊合击】！' },
    { id: 'hx_guanyu',  name: '关羽',       nation: 'huaxia', stars: 4, chips: 20, mult: 3, img: '../assets/cards/h14.webp', cpGroup: 'shuhan', cpLabel: '蜀汉搭档', shopCost: 5, lore: '4星强力名将！和赵云/诸葛亮同出触发【羁绊合击】。' },
    { id: 'hx_huo',     name: '霍去病',     nation: 'huaxia', stars: 4, chips: 18, mult: 3, img: '../assets/cards/h15.webp', cpGroup: 'hanfeng', cpLabel: '大汉双璧', shopCost: 5, lore: '4星大汉名将，和韩信同出触发【羁绊合击】。' },
    { id: 'hx_hanxin',  name: '韩信',       nation: 'huaxia', stars: 4, chips: 17, mult: 3, img: '../assets/cards/h16.webp', cpGroup: 'hanfeng', cpLabel: '大汉双璧', shopCost: 5, lore: '4星兵仙，和霍去病同出触发【羁绊合击】。' },
    { id: 'hx_yuefei',  name: '岳飞',       nation: 'huaxia', stars: 4, chips: 19, mult: 3, img: '../assets/cards/h32.webp', shopCost: 5, lore: '4星中国历史统帅，高分高倍。' },
    { id: 'hx_baiqi',   name: '白起',       nation: 'huaxia', stars: 5, chips: 26, mult: 4, img: '../assets/cards/h31.webp', shopCost: 7, lore: '5星顶级统帅，+26 分 +4 倍！' },
    { id: 'hx_xiangyu', name: '西楚霸王·项羽', nation: 'huaxia', stars: 5, chips: 28, mult: 5, img: '../assets/cards/h17.webp', shopCost: 8, lore: '5星战神！单张就加 +28 分 +5 倍！' },

    // === 隐藏华夏神卡（别人当废卡，你带它打两拍直接觉醒成真神！） ===
    {
      id: 'hx_zhuge',
      name: '？神秘村夫',
      trueName: '诸葛亮',
      nation: 'none',
      trueNation: 'huaxia',
      stars: 1,
      trueStars: 4,
      chips: 2,
      trueChips: 24,
      mult: 0,
      trueMult: 3,
      img: '../assets/cards/h13.webp',
      disguised: true,
      awakened: false,
      trialProgress: 0,
      trialNeed: 4,
      cpGroup: 'shuhan',
      cpLabel: '蜀汉搭档',
      lore: '外人以为是没用的废卡！带在手里或打出累计破牌 4 次，当场觉醒成 4星【诸葛亮】（+24分 +3倍）！'
    },
    {
      id: 'sx_nezha',
      name: '？红衣小孩',
      trueName: '哪吒',
      nation: 'none',
      trueNation: 'shenxian',
      stars: 1,
      trueStars: 5,
      chips: 2,
      trueChips: 28,
      mult: 0,
      trueMult: 4,
      img: '../assets/cards/h24.webp',
      disguised: true,
      awakened: false,
      trialProgress: 0,
      trialNeed: 5,
      cpGroup: 'tianting',
      cpLabel: '天庭搭档',
      lore: '外人看不认识的旧卡！累计破牌 5 次，当场觉醒成 5星【哪吒】（+28分 +4倍）！'
    },

    // === 中国神话 & 6星洪荒神明 (shenxian) ===
    { id: 'sx_lishi',   name: '天庭力士',   nation: 'shenxian', stars: 1, chips: 5,  mult: 0, img: '../assets/cards/f10.webp', lore: '1星中国神话基础牌。' },
    { id: 'sx_hou',     name: '花果山猴兵', nation: 'shenxian', stars: 2, chips: 8,  mult: 0, img: '../assets/cards/f01.webp', lore: '2星中国神话牌。' },
    { id: 'sx_leibing', name: '雷部天兵',   nation: 'shenxian', stars: 3, chips: 11, mult: 1, img: '../assets/cards/w15.webp', lore: '3星中国神话牌，+11 分 +1 倍。' },
    { id: 'sx_juling',  name: '巨灵神',     nation: 'shenxian', stars: 4, chips: 16, mult: 1, img: '../assets/cards/h26.webp', lore: '4星中国神话战将。' },
    { id: 'sx_yangjian',name: '二郎神·杨戬',nation: 'shenxian', stars: 4, chips: 20, mult: 3, img: '../assets/cards/h25.webp', cpGroup: 'tianting', cpLabel: '天庭搭档', shopCost: 6, lore: '4星中国战神，和孙悟空/哪吒同出触发【羁绊合击】。' },
    { id: 'sx_wukong',  name: '齐天大圣·孙悟空', nation: 'shenxian', stars: 5, chips: 28, mult: 5, img: '../assets/cards/h23.webp', cpGroup: 'tianting', cpLabel: '天庭搭档', shopCost: 8, lore: '5星大圣！和杨戬/哪吒同出触发【羁绊合击】！' },
    { id: 'hh_tongtian',name: '洪荒·通天教主', nation: 'shenxian', stars: 6, chips: 40, mult: 6, img: '../assets/cards/h22.webp', cpGroup: 'tianting', cpLabel: '洪荒圣人', isHonghuang: true, specialOnly: true, lore: '6星洪荒圣人！只能用召唤卡献祭获得，打出时总分额外 ×1.4 倍！' },
    { id: 'hh_taiyi',   name: '洪荒·东皇太一', nation: 'shenxian', stars: 6, chips: 42, mult: 6, img: '../assets/cards/w07.webp', cpGroup: 'tianting', cpLabel: '洪荒圣人', isHonghuang: true, specialOnly: true, lore: '6星洪荒圣人！打出时总分额外 ×1.4 倍！' },

    // === 西方众神 (west) ===
    { id: 'ws_sparta',  name: '斯巴达士兵', nation: 'west', stars: 1, chips: 6,  mult: 0, img: '../assets/cards/f11.webp', lore: '1星西方阵营基础牌。' },
    { id: 'ws_mino',    name: '牛头怪',     nation: 'west', stars: 2, chips: 9,  mult: 0, img: '../assets/cards/f06.webp', lore: '2星西方阵营牌。' },
    { id: 'ws_medusa',  name: '美杜莎',     nation: 'west', stars: 3, chips: 11, mult: 1, img: '../assets/cards/w05.webp', lore: '3星西方神话牌。' },
    { id: 'ws_valk',    name: '女武神',     nation: 'west', stars: 4, chips: 15, mult: 1, img: '../assets/rivals/r9.webp', lore: '4星西方女武神。' },
    { id: 'ws_thor',    name: '雷神·索尔',  nation: 'west', stars: 5, chips: 26, mult: 4, img: '../assets/cards/f15.webp', shopCost: 7, lore: '5星西方主神，+26 分 +4 倍。' },
    { id: 'ws_zeus',    name: '神王·宙斯',  nation: 'west', stars: 5, chips: 27, mult: 4, img: '../assets/cards/w12.webp', shopCost: 7, lore: '5星西方神王，+27 分 +4 倍。' },

    // === 日本百鬼 (japan) ===
    { id: 'jp_kappa',   name: '河童',       nation: 'japan', stars: 1, chips: 5,  mult: 0, img: '../assets/cards/w00.webp', lore: '1星日本阵营基础牌。' },
    { id: 'jp_oni',     name: '赤鬼武士',   nation: 'japan', stars: 2, chips: 9,  mult: 0, img: '../assets/cards/f02.webp', lore: '2星日本阵营牌。' },
    { id: 'jp_tengu',   name: '大天狗',     nation: 'japan', stars: 3, chips: 11, mult: 1, img: '../assets/cards/w04.webp', lore: '3星日本妖怪牌。' },
    { id: 'jp_yuki',    name: '九尾妖狐',   nation: 'japan', stars: 4, chips: 14, mult: 2, img: '../assets/cards/w03.webp', lore: '4星日本大妖。' },
    { id: 'jp_susanoo', name: '须佐之男',   nation: 'japan', stars: 5, chips: 26, mult: 4, img: '../assets/cards/f04.webp', shopCost: 7, lore: '5星日本主神，+26 分 +4 倍。' },

    // === 印度神话 (india) ===
    { id: 'in_naga',    name: '蛇卫娜迦',   nation: 'india', stars: 1, chips: 5,  mult: 0, img: '../assets/cards/f13.webp', lore: '1星印度阵营基础牌。' },
    { id: 'in_yaksha',  name: '夜叉',       nation: 'india', stars: 2, chips: 8,  mult: 0, img: '../assets/cards/w10.webp', lore: '2星印度阵营牌。' },
    { id: 'in_garuda',  name: '金翅神鸟',   nation: 'india', stars: 3, chips: 12, mult: 1, img: '../assets/cards/f05.webp', lore: '3星印度神鸟。' },
    { id: 'in_asura',   name: '阿修罗',     nation: 'india', stars: 4, chips: 15, mult: 2, img: '../assets/cards/f12.webp', lore: '4星印度战神。' },
    { id: 'in_shiva',   name: '主神·湿婆',  nation: 'india', stars: 5, chips: 27, mult: 5, img: '../assets/cards/f07.webp', shopCost: 8, lore: '5星印度主神，+27 分 +5 倍。' }
  ];

  // 顶栏常驻被动装备卡（相当于《小丑牌》的王牌 Jokers，全用直白人话写效果！）
  const ARTIFACT_POOL = [
    {
      id: 'a_fan', name: '诸葛羽扇', tag: '被动 · +倍数(放左)', kind: 'add', cost: 5,
      img: '../assets/cards/h20.webp',
      desc: '4 张同阵营就能打出【同阵营扇风】！每张中国牌额外 +2.2 倍。'
    },
    {
      id: 'a_hammer', name: '破甲重锤', tag: '被动 · +基础分(放左)', kind: 'phys', cost: 5,
      img: '../assets/cards/w14.webp',
      desc: '出【对子】能直接砸翻 1 张厚铁牌，且每次出牌固定 +18 分。'
    },
    {
      id: 'a_blade', name: '破滑妖刀', tag: '被动 · +倍数(放左)', kind: 'add', cost: 5,
      img: '../assets/cards/w13.webp',
      desc: '任何牌型都能顺带翻开 1 张【滑溜牌】；一次翻 ≥2 张牌时 +5 倍。'
    },
    {
      id: 'a_wheel', name: '风火轮', tag: '被动 · +基础分(放左)', kind: 'add', cost: 5,
      img: '../assets/cards/h21.webp',
      desc: '每次出牌每张计分牌 +10 分，且怒气积攒速度加快 30%。'
    },
    {
      id: 'a_drum', name: '献祭战鼓', tag: '被动 · 总分翻倍(放右)', kind: 'grow', cost: 6,
      img: '../assets/cards/f14.webp', xBase: 1.15,
      desc: '总分 ×1.15 倍；你每删掉或牺牲 1 张牌，永久再加 +0.16 倍！'
    },
    {
      id: 'a_seal', name: '传国玉玺', tag: '被动 · 总分翻倍(放右)', kind: 'xmult', cost: 7,
      img: '../assets/relic-yuxi.webp', xVal: 1.55,
      desc: '只要打出的同阵营牌 ≥3 张，本回合总分直接 ×1.55 倍！'
    },
    {
      id: 'a_mirror', name: '复制铜镜', tag: '被动 · 复制右边装备', kind: 'xmult', cost: 8,
      img: '../assets/cards/w06.webp', xVal: 1.55,
      desc: '完全复制它【右边紧挨着】那件被动装备的效果！'
    },
    {
      id: 'a_zhuxian', name: '诛仙剑阵', tag: '被动 · 总分翻倍(放右)', kind: 'xmult', cost: 9,
      img: '../assets/scroll-war.webp', xVal: 1.85,
      desc: '单次一口气拍翻 ≥3 张牌时，总分直接 ×1.85 倍！'
    }
  ];

  // 右上角一次性道具卡（升级卡=星球牌，改造卡=塔罗牌，高阶献祭卡=幻灵牌 —— 名字全说人话！）
  const CONSUMABLE_POOL = [
    { id: 'c_book_pair',   cat: 'book',   name: '升级【对子】',   cost: 3, targetForm: 'pair',     desc: '永久提升【对子】等级（每次 +10分 +1.0倍）' },
    { id: 'c_book_trips',  cat: 'book',   name: '升级【三条】',   cost: 3, targetForm: 'trips',    desc: '永久提升【三条】等级（每次 +18分 +1.6倍）' },
    { id: 'c_book_ladder', cat: 'book',   name: '升级【顺子】',   cost: 3, targetForm: 'ladder',   desc: '永久提升【顺子】等级（每次 +22分 +1.8倍）' },
    { id: 'c_book_nation', cat: 'book',   name: '升级【同阵营】', cost: 3, targetForm: 'nation',   desc: '永久提升【同阵营扇风】等级（每次 +25分 +2.0倍）' },
    { id: 'c_book_epic',   cat: 'book',   name: '升级【羁绊合击】',cost: 4, targetForm: 'epic_duo', desc: '永久提升【羁绊合击】等级（每次 +32分 +2.8倍）' },

    { id: 'c_talisman_cull',   cat: 'talisman', name: '删牌卡',         cost: 4, action: 'cull2',    needSelect: 1, maxSelect: 2, desc: '先选 1~2 张手牌再点使用：永久删掉不要的杂牌，更容易抽到同阵营好牌！' },
    { id: 'c_talisman_huaxia', cat: 'talisman', name: '变中国阵营卡',   cost: 4, action: 'toHuaxia', needSelect: 1, maxSelect: 2, desc: '先选 1~2 张手牌再点使用：把外国牌永久变成【中国历史】阵营！' },
    { id: 'c_talisman_copper', cat: 'talisman', name: '留手×1.3倍贴纸', cost: 4, action: 'copper',   needSelect: 1, maxSelect: 1, desc: '贴给 1 张手牌：只要这张牌留在手里不打出，每次出牌总分 ×1.3 倍！' },
    { id: 'c_talisman_glass',  cat: 'talisman', name: '高倍易碎贴纸',   cost: 4, action: 'glass',    needSelect: 1, maxSelect: 1, desc: '贴给 1 张手牌：打出时总分 ×1.45 倍（但打出后有 15% 小概率碎掉）' },

    { id: 'c_spec_redseal',   cat: 'spectral', name: '连算2次印章',     cost: 5, action: 'redSeal', needSelect: 1, maxSelect: 1, desc: '【强力改造】花 2 金币给 1 张牌盖章：每次打出时连续算分 2 次！' },
    { id: 'c_spec_devour',    cat: 'spectral', name: '吞噬合体卡',       cost: 5, action: 'devour',  needSelect: 2, maxSelect: 2, desc: '【强力改造】选 2 张手牌：牺牲第 1 张牌，把它的分数和倍数永久加给第 2 张牌！' },
    { id: 'c_spec_honghuang', cat: 'spectral', name: '召唤6星洪荒神明', cost: 6, action: 'summon6', needSelect: 1, maxSelect: 1, desc: '【终极召唤】牺牲选中的 1 张手牌，直接获得 6星【通天教主】或【东皇太一】！' }
  ];

  // 9 关递进关卡（台词和规则提示全部说人话！）
  const STAGES = [
    {
      code: '第1关', ante: 1, name: '小区牌桌 · 新手热身',
      rivalName: '隔壁阿虎', rivalAvatar: '../assets/rivals/r0.webp',
      target: 800, shots: 4, discards: 3, reward: 5,
      enemies: ['thin', 'thin', 'thick', 'thick'],
      quoteStart: '“桌上有 2 张厚铁牌，直接扇风吹不动的！看你怎么把它们拍翻！”',
      quoteArmorBreak: '“哟！用【对子】把我的厚铁牌砸翘边了？！”',
      quoteDefeat: '“全吹翻了？！你那张破旧村夫卡怎么突然变成诸葛亮了？！”'
    },
    {
      code: '第2关', ante: 1, name: '街区擂台 · 厚牌阵',
      rivalName: '大块头阿猛', rivalAvatar: '../assets/rivals/r2.webp',
      target: 2150, shots: 4, discards: 3, reward: 6,
      enemies: ['thin', 'thick', 'thick', 'thick', 'film'],
      quoteStart: '“3 张厚铁牌 + 1 张滑溜牌！记住：对子砸厚牌，顺子削滑溜牌！”',
      quoteArmorBreak: '“糟了，厚铁牌被他砸翘边了，下一把要被扇大风了！”',
      quoteDefeat: '“先砸翘边、再扇风一口气连翻，这分数涨得太猛了！”'
    },
    {
      code: '第3关', ante: 1, isBoss: true, name: '第1章首领 · 全是厚铁牌',
      rivalName: '佐藤执事', rivalAvatar: '../assets/rivals/r4.webp',
      target: 4200, shots: 4, discards: 3, reward: 8,
      bossRule: 'heavy_armor', bossRuleDesc: '首领难点：桌上没有好翻的普通牌！必须先出【对子/三条】砸翘厚铁牌才能扇风得分！',
      enemies: ['thick', 'thick', 'thick', 'thick', 'film'],
      quoteStart: '“没有一张好翻的普通牌！第一把直接扇风你连 1 分都拿不到！”',
      quoteArmorBreak: '“什么？！四块厚铁牌都被震翘起来了？！”',
      quoteDefeat: '“可恶……中国阵营的连翻爆发力居然这么高！”'
    },
    {
      code: '第4关', ante: 2, name: '日本赛区 · 滑溜妖牌',
      rivalName: '阴阳师', rivalAvatar: '../assets/rivals/r5.webp',
      target: 7400, shots: 4, discards: 3, reward: 7,
      enemies: ['film', 'film', 'film', 'thick', 'thick'],
      quoteStart: '“3 张滑溜牌！你的对子重砸只会打滑，凑得出 1-2-3-4星【顺子】吗？”',
      quoteArmorBreak: '“贴桌顺子横削？！居然把滑溜牌全铲翻了！”',
      quoteDefeat: '“连滑溜牌都拦不住你……”'
    },
    {
      code: '第5关', ante: 2, name: '神社高台 · 护盾登场',
      rivalName: '鬼切武士', rivalAvatar: '../assets/rivals/r6.webp',
      target: 12800, shots: 4, discards: 3, reward: 8,
      enemies: ['film', 'film', 'thick', 'thick', 'shield'],
      quoteStart: '“金色【护盾牌】登场！第一次重砸只能破盾，第二次才能翻开！”',
      quoteArmorBreak: '“护盾被砸碎翘边了！快挡住他下一回合的大风！”',
      quoteDefeat: '“连护盾牌都被吹翻了！”'
    },
    {
      code: '第6关', ante: 2, isBoss: true, name: '第2章首领 · 妖风压牌',
      rivalName: '须佐神使', rivalAvatar: '../assets/rivals/r7.webp',
      target: 20500, shots: 4, discards: 3, reward: 10,
      bossRule: 'wind_flatten', bossRuleDesc: '首领难点：每回合结束时，敌方妖风有概率把 1 张【已翘边的牌】重新吹平！',
      enemies: ['film', 'film', 'thick', 'shield', 'shield'],
      quoteStart: '“就算你把护盾牌砸翘边，我的妖风也会把它重新压平！”',
      quoteArmorBreak: '“你的怒气槽满了？！不好，他要开 10 秒免费狂拍了！”',
      quoteDefeat: '“红衣小孩居然觉醒成了 5星哪吒？！”'
    },
    {
      code: '第7关', ante: 3, name: '印度赛区 · 高分大战',
      rivalName: '阿修罗神使', rivalAvatar: '../assets/rivals/r8.webp',
      target: 33000, shots: 4, discards: 3, reward: 9,
      enemies: ['thick', 'thick', 'film', 'shield', 'shield'],
      quoteStart: '“目标 33,000 分！没把被动装备排好【左加分、右翻倍】可过不了我这关！”',
      quoteArmorBreak: '“好夸张的被动装备连乘倍数！”',
      quoteDefeat: '“印度神殿防线被掀翻了！”'
    },
    {
      code: '第8关', ante: 3, name: '西方神殿 · 三重金盾',
      rivalName: '女武神队长', rivalAvatar: '../assets/rivals/r9.webp',
      target: 51000, shots: 4, discards: 3, reward: 10,
      enemies: ['shield', 'shield', 'shield', 'film', 'film'],
      quoteStart: '“3 张金护盾牌 + 2 张滑溜牌！这是众神最后的防线！”',
      quoteArmorBreak: '“三面神盾全被砸翘了？！”',
      quoteDefeat: '“太强了……去挑战最终的众神圣坛吧！”'
    },
    {
      code: '第9关', ante: 3, isBoss: true, name: '最终首领 · 众神决战',
      rivalName: '众神联军统帅', rivalAvatar: '../assets/rivals/r9.webp',
      target: 78000, shots: 4, discards: 3, reward: 20,
      bossRule: 'god_domain', bossRuleDesc: '终局难点：一次如果只翻开 1 张牌，得分直接减半！（必须先破盾再一次连翻多张！）',
      enemies: ['shield', 'shield', 'shield', 'thick', 'film'],
      quoteStart: '“78,000 分终极考验！单翻 1 张牌得分减半，拿出你最强的连翻组合吧！”',
      quoteArmorBreak: '“连洪荒圣人和传世装备都齐了？！挡不住了——！”',
      quoteDefeat: '“恭喜通关！！华夏群星掀翻了整座万神牌桌！！”'
    }
  ];

  let uidSeed = 1;
  function instantiateHero(templateId) {
    const tpl = HERO_CATALOG.find((h) => h.id === templateId);
    if (!tpl) throw new Error('Unknown hero template: ' + templateId);
    return {
      ...tpl,
      uid: uidSeed++,
      bonusChips: 0,
      bonusMult: 0,
      copper: false,
      glass: false,
      sealRed: false
    };
  }

  function createStarterDeck() {
    uidSeed = 1;
    const starterIds = [
      'hx_qin1', 'hx_qin2', 'hx_baima1', 'hx_nu', 'hx_mulan', 'hx_zhaoyun', 'hx_zhuge',
      'sx_lishi', 'sx_hou', 'sx_leibing', 'sx_juling', 'sx_nezha',
      'ws_sparta', 'ws_mino', 'ws_medusa', 'ws_valk',
      'jp_kappa', 'jp_oni', 'jp_tengu', 'jp_yuki',
      'in_naga', 'in_yaksha', 'in_garuda', 'in_asura'
    ];
    return starterIds.map(instantiateHero);
  }

  function getCardEffective(c) {
    if (c.disguised && !c.awakened) {
      return {
        displayName: c.name,
        nation: 'none',
        stars: 0,
        chips: c.chips + (c.bonusChips || 0),
        mult: c.mult + (c.bonusMult || 0),
        cpGroup: null,
        cpLabel: null,
        sealRed: Boolean(c.sealRed),
        glass: Boolean(c.glass),
        copper: Boolean(c.copper),
        isHonghuang: false,
        isDisguised: true
      };
    }
    return {
      displayName: c.awakened ? c.trueName : c.name,
      nation: c.awakened ? c.trueNation : (c.overrideNation || c.nation),
      stars: c.awakened ? c.trueStars : c.stars,
      chips: (c.awakened ? c.trueChips : c.chips) + (c.bonusChips || 0),
      mult: (c.awakened ? c.trueMult : c.mult) + (c.bonusMult || 0),
      cpGroup: c.cpGroup || null,
      cpLabel: c.cpLabel || null,
      sealRed: Boolean(c.sealRed),
      glass: Boolean(c.glass),
      copper: Boolean(c.copper),
      isHonghuang: Boolean(c.isHonghuang),
      isDisguised: false
    };
  }

  function evaluateHandSelection(selectedCards, formationLevels, artifacts) {
    if (!selectedCards || selectedCards.length === 0) return null;
    const hasFanArtifact = (artifacts || []).some((a) => a.id === 'a_fan');
    const effs = selectedCards.map(getCardEffective);
    const n = effs.length;

    const cpCounts = {};
    for (const e of effs) if (e.cpGroup) cpCounts[e.cpGroup] = (cpCounts[e.cpGroup] || 0) + 1;

    const natCounts = {};
    for (const e of effs) if (e.nation !== 'none') natCounts[e.nation] = (natCounts[e.nation] || 0) + 1;
    const maxNation = Math.max(0, ...Object.values(natCounts));

    const starCounts = {};
    for (const e of effs) {
      if (e.stars > 0) starCounts[e.stars] = (starCounts[e.stars] || 0) + 1;
    }
    const starFreqs = Object.values(starCounts).sort((a, b) => b - a);

    const uniqStars = Array.from(new Set(effs.filter((e) => e.stars > 0).map((e) => e.stars))).sort((a, b) => a - b);
    let maxRun = 1;
    let curRun = 1;
    for (let i = 1; i < uniqStars.length; i++) {
      if (uniqStars[i] === uniqStars[i - 1] + 1) {
        curRun++;
        if (curRun > maxRun) maxRun = curRun;
      } else {
        curRun = 1;
      }
    }

    const nationNeed = hasFanArtifact ? 4 : 5;
    const carriesHiddenZhuge = selectedCards.some((c) => c.id === 'hx_zhuge' && c.disguised && !c.awakened);
    const latentWind = carriesHiddenZhuge && (natCounts.huaxia || 0) >= 4;
    const hasEpicDuo = Object.values(cpCounts).some((v) => v >= 2) && maxNation >= 3 && n >= 4;

    let formKey = 'single';
    let scoringIndices = [0];

    if (hasEpicDuo) {
      formKey = 'epic_duo';
      scoringIndices = selectedCards.map((_, idx) => idx);
    } else if (maxNation >= nationNeed || latentWind) {
      formKey = 'nation';
      const bestNat = latentWind ? 'huaxia' : Object.entries(natCounts).sort((a, b) => b[1] - a[1])[0][0];
      scoringIndices = effs.map((e, idx) => (e.nation === bestNat ? idx : -1)).filter((i) => i >= 0);
    } else if (maxRun >= 4) {
      formKey = 'ladder';
      let bestRunStars = [];
      let cur = [uniqStars[0]];
      for (let i = 1; i < uniqStars.length; i++) {
        if (uniqStars[i] === uniqStars[i - 1] + 1) cur.push(uniqStars[i]);
        else {
          if (cur.length > bestRunStars.length) bestRunStars = cur;
          cur = [uniqStars[i]];
        }
      }
      if (cur.length > bestRunStars.length) bestRunStars = cur;
      const pickedStars = new Set();
      scoringIndices = [];
      effs.forEach((e, idx) => {
        if (bestRunStars.includes(e.stars) && !pickedStars.has(e.stars)) {
          pickedStars.add(e.stars);
          scoringIndices.push(idx);
        }
      });
    } else if (starFreqs[0] >= 3) {
      formKey = 'trips';
      const targetStar = Number(
        Object.entries(starCounts).sort((a, b) => b[1] - a[1] || Number(b[0]) - Number(a[0]))[0][0]
      );
      scoringIndices = effs.map((e, idx) => (e.stars === targetStar ? idx : -1)).filter((i) => i >= 0).slice(0, 3);
    } else if (starFreqs[0] >= 2 && starFreqs[1] >= 2) {
      formKey = 'two_pair';
      const pairStars = Object.entries(starCounts)
        .filter(([, cnt]) => cnt >= 2)
        .sort((a, b) => Number(b[0]) - Number(a[0]))
        .slice(0, 2)
        .map(([s]) => Number(s));
      scoringIndices = effs.map((e, idx) => (pairStars.includes(e.stars) ? idx : -1)).filter((i) => i >= 0);
    } else if (starFreqs[0] >= 2) {
      formKey = 'pair';
      const targetStar = Number(
        Object.entries(starCounts)
          .filter(([, cnt]) => cnt >= 2)
          .sort((a, b) => Number(b[0]) - Number(a[0]))[0][0]
      );
      scoringIndices = effs.map((e, idx) => (e.stars === targetStar ? idx : -1)).filter((i) => i >= 0).slice(0, 2);
    } else {
      formKey = 'single';
      let bestIdx = 0;
      for (let i = 1; i < effs.length; i++) {
        if (effs[i].chips + effs[i].mult * 6 > effs[bestIdx].chips + effs[bestIdx].mult * 6) bestIdx = i;
      }
      scoringIndices = [bestIdx];
    }

    const base = FORMATIONS[formKey];
    const lv = (formationLevels && formationLevels[formKey]) || 1;
    const fChips = base.baseChips + (lv - 1) * base.lvChips;
    const fMult = Number((base.baseMult + (lv - 1) * base.lvMult).toFixed(2));
    const scoringCards = scoringIndices.map((idx) => selectedCards[idx]);
    const scoringEffs = scoringIndices.map((idx) => effs[idx]);

    return {
      formKey,
      formation: base,
      lv,
      physType: base.physType,
      fChips,
      fMult,
      maxNation,
      nationNeed,
      effs,
      scoringIndices,
      scoringCards,
      scoringEffs
    };
  }

  function computeScoringTimeline({
    evalRes,
    handCards,
    selectedCards,
    artifacts,
    flippedCount,
    sweetSpot,
    sacrificedCount,
    bossRule
  }) {
    const steps = [];
    if (!evalRes || flippedCount <= 0) {
      return {
        totalScore: 0,
        chips: evalRes ? evalRes.fChips : 0,
        mult: evalRes ? evalRes.fMult : 0,
        xMult: 0,
        flipMult: 0,
        steps: [
          {
            kind: 'zero',
            label: '这下没把牌拍翻 = 0 分（但砸翘的厚牌会保留，下回合扇风全翻！）'
          }
        ]
      };
    }

    let chips = evalRes.fChips;
    let mult = evalRes.fMult;
    let xMult = 1.0;

    for (const card of evalRes.scoringCards) {
      const e = getCardEffective(card);
      const triggers = e.sealRed ? 2 : 1;
      for (let t = 0; t < triggers; t++) {
        chips += e.chips;
        mult = Number((mult + e.mult).toFixed(2));
        steps.push({
          kind: 'hero',
          cardUid: card.uid,
          retrigger: t === 1,
          addChips: e.chips,
          addMult: e.mult,
          chips,
          mult,
          xMult,
          label: `${t === 1 ? '【连算第2次】' : ''}${e.displayName} +${e.chips}分${e.mult > 0 ? ` +${e.mult}倍` : ''}`
        });
        if (e.glass) {
          xMult = Number((xMult * 1.45).toFixed(3));
          steps.push({
            kind: 'hero_x',
            cardUid: card.uid,
            xAdd: 1.45,
            chips,
            mult,
            xMult,
            label: `${e.displayName}【高倍贴纸】×1.45倍`
          });
        }
        if (e.isHonghuang) {
          xMult = Number((xMult * 1.40).toFixed(3));
          steps.push({
            kind: 'hero_x',
            cardUid: card.uid,
            xAdd: 1.40,
            chips,
            mult,
            xMult,
            label: `${e.displayName}【6星神威】×1.40倍`
          });
        }
      }
    }

    const flipMult = calcFlipMultiplier(flippedCount);
    xMult = Number((xMult * flipMult).toFixed(3));
    steps.push({
      kind: 'physics',
      flippedCount,
      flipMult,
      chips,
      mult,
      xMult,
      label: `拍翻了 ${flippedCount} 张牌！连翻奖励 ×${flipMult}倍`
    });

    if (sweetSpot) {
      xMult = Number((xMult * 1.25).toFixed(3));
      steps.push({
        kind: 'sweet',
        chips,
        mult,
        xMult,
        label: '精准力度命中！×1.25倍'
      });
    }

    const selSet = new Set(selectedCards.map((c) => c.uid));
    for (const c of handCards) {
      if (!selSet.has(c.uid) && c.copper) {
        const e = getCardEffective(c);
        xMult = Number((xMult * 1.30).toFixed(3));
        steps.push({
          kind: 'held',
          cardUid: c.uid,
          chips,
          mult,
          xMult,
          label: `留在手里的【${e.displayName}】触发 ×1.30倍`
        });
      }
    }

    const huaxiaPlayed = evalRes.scoringEffs.filter((e) => e.nation === 'huaxia' || e.nation === 'shenxian').length;
    const countPlayed = evalRes.scoringEffs.length;

    function applySingleArtifact(art, slotIdx, isMirrored) {
      const prefix = isMirrored ? '【铜镜复制】' : '';
      if (art.id === 'a_hammer') {
        chips += 18;
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}破甲重锤 +18分` });
      } else if (art.id === 'a_wheel' && countPlayed > 0) {
        const addC = countPlayed * 10;
        chips += addC;
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}风火轮 +${addC}分` });
      } else if (art.id === 'a_fan' && huaxiaPlayed > 0) {
        const addM = Number((huaxiaPlayed * 2.2).toFixed(1));
        mult = Number((mult + addM).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}诸葛羽扇 +${addM}倍` });
      } else if (art.id === 'a_blade' && flippedCount >= 2) {
        mult = Number((mult + 5.0).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}破滑妖刀 +5倍` });
      } else if (art.id === 'a_drum') {
        const xv = Number((art.xBase + sacrificedCount * 0.16).toFixed(2));
        xMult = Number((xMult * xv).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}献祭战鼓 ×${xv}倍` });
      } else if (art.id === 'a_seal' && evalRes.maxNation >= 3) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}传国玉玺 ×${art.xVal}倍` });
      } else if (art.id === 'a_zhuxian' && flippedCount >= 3) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}诛仙剑阵 ×${art.xVal}倍` });
      }
    }

    for (let i = 0; i < artifacts.length; i++) {
      const art = artifacts[i];
      if (art.id === 'a_mirror') {
        const rightArt = artifacts[i + 1];
        if (rightArt && rightArt.id !== 'a_mirror') {
          applySingleArtifact(rightArt, i, true);
        } else {
          xMult = Number((xMult * 1.35).toFixed(3));
          steps.push({ kind: 'artifact', slotIdx: i, artId: art.id, chips, mult, xMult, label: '复制铜镜(右边没装备保底) ×1.35倍' });
        }
      } else {
        applySingleArtifact(art, i, false);
      }
    }

    if (bossRule === 'god_domain' && flippedCount === 1) {
      xMult = Number((xMult * 0.5).toFixed(3));
      steps.push({ kind: 'boss_debuff', chips, mult, xMult, label: '首领效果：只翻开1张牌得分减半 ×0.5' });
    }

    const totalScore = Math.floor(chips * mult * xMult);
    return {
      totalScore,
      chips: Math.round(chips),
      mult: Number(mult.toFixed(2)),
      xMult: Number(xMult.toFixed(2)),
      flipMult,
      steps
    };
  }

  global.ZKMath = {
    NATIONS,
    FORMATIONS,
    ENEMY_TYPES,
    HERO_CATALOG,
    ARTIFACT_POOL,
    CONSUMABLE_POOL,
    STAGES,
    calcFlipMultiplier,
    instantiateHero,
    createStarterDeck,
    getCardEffective,
    evaluateHandSelection,
    computeScoringTimeline
  };
})(window);
