/* 《这卡我炸定了》v8.1.0 · 全程大白话爽感剧本
 * 核心模块：
 * - 20 张华夏卡滑稽废卡假名 -> 霸气真名台词与对手目瞪口呆反应
 * - 1-1 井盖 3 步极简大白话教学气泡（每句 ≤20 字）
 * - 4 幕 12 战一秒看懂冲突的战前狠话 getPreLine 与战后服气话 getPostLine（每句 ≤28 字）
 * - 第四幕【大夏国运神盒】4 位华夏真神高潮对话
 * - 沈婆婆小卖部一句话贴心提示（每句 ≤20 字）、三段温暖幕间与通关回老院喝汽水结局
 * 挂载：window.V4Story / globalThis.V4Story
 */
(function (host) {
  'use strict';

  const RIVAL_PORTRAITS = [
    'assets/rivals/r0.webp',
    'assets/rivals/r1.webp',
    'assets/rivals/r2.webp',
    'assets/rivals/r3.webp',
    'assets/rivals/r4.webp',
    'assets/rivals/r5.webp',
    'assets/rivals/r6.webp',
    'assets/rivals/r7.webp',
    'assets/rivals/r8.webp',
    'assets/rivals/r9.webp'
  ];
  const HERO_PORTRAIT = 'assets/v5-hero-victory.webp';
  const AUNT_PORTRAIT = 'assets/aunt-shen.webp';

  function getRivalPortrait(idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0) return RIVAL_PORTRAITS[0];
    const safe = Math.max(0, Math.min(RIVAL_PORTRAITS.length - 1, Math.floor(n)));
    return RIVAL_PORTRAITS[safe];
  }

  /* ==================== 20 张华夏卡：滑稽废卡假名 -> 霸气真名与对手震惊大白话 ==================== */
  const RAW_TRUE_NAME_META = {
    // --- 【三国阵营】4 位名将 ---
    h13_zhuge: {
      fakeName: '坐木车的村夫',
      trueTitle: '诸葛亮',
      factionLabel: '三国阵营',
      gradeTag: 'HR 三国名将',
      trueCallQuote: '「他可不是村夫——卧龙·诸葛亮，借东风！」',
      rivalShock: '卧槽？！喊个名字废卡直接变金卡？诸葛亮是谁啊？！'
    },
    h14_guanyu: {
      fakeName: '绿衣服小兵',
      trueTitle: '关羽',
      factionLabel: '三国阵营',
      gradeTag: 'HR 三国名将',
      trueCallQuote: '「谁是小兵——武圣·关羽，青龙偃月斩！」',
      rivalShock: '绿衣服小兵掏出青龙刀了？！这一刀把井盖都劈麻了！'
    },
    h27_zhaoyun: {
      fakeName: '骑白马的小兵',
      trueTitle: '赵云',
      factionLabel: '三国阵营',
      gradeTag: 'HR 三国名将',
      trueCallQuote: '「七进七出谁拦得住——常山赵子龙！」',
      rivalShock: '一枪把前后排全挑翻了？！这骑白马的小兵这么猛？！'
    },
    h18_lvbu: {
      fakeName: '拿铁戟的大汉',
      trueTitle: '吕布',
      factionLabel: '三国阵营',
      gradeTag: 'UR 无双猛将',
      trueCallQuote: '「人中吕布，方天画戟——无双吕布！」',
      rivalShock: '一戟扫翻半张桌？！这大汉比几十万的金狮卡还凶！'
    },

    // --- 【楚汉阵营】4 位名将 ---
    h28_zhangliang: {
      fakeName: '捡鞋的书生',
      trueTitle: '张良',
      factionLabel: '楚汉阵营',
      gradeTag: 'HR 楚汉名将',
      trueCallQuote: '「算无遗策赢天下——谋圣·张良！」',
      rivalShock: '桥下捡鞋的穷书生，居然是算计天下的顶级军师？！'
    },
    h15_huo: {
      fakeName: '骑马少年',
      trueTitle: '霍去病',
      factionLabel: '楚汉阵营',
      gradeTag: 'HR 楚汉名将',
      trueCallQuote: '「十八岁横扫漠北——冠军侯·霍去病！」',
      rivalShock: '这也太快了吧！骑马少年一冲直接穿透我整排厚卡！'
    },
    h16_hanxin: {
      fakeName: '钻裤裆的穷汉',
      trueTitle: '韩信',
      factionLabel: '楚汉阵营',
      gradeTag: 'UR 无双统帅',
      trueCallQuote: '「点兵多多益善——兵仙·韩信，开阵！」',
      rivalShock: '钻裤裆的穷汉竟是统帅百万大军的兵仙？！越打越猛！'
    },
    h17_xiangyu: {
      fakeName: '重瞳大汉',
      trueTitle: '项羽',
      factionLabel: '楚汉阵营',
      gradeTag: 'UR 无双猛将',
      trueCallQuote: '「千古无二真霸王——西楚霸王·项羽！」',
      rivalShock: '那不是印花眼是霸王重瞳？！一掌把我硬壳卡全震飞！'
    },

    // --- 【名将阵营】4 位名将 ---
    h29_mulan: {
      fakeName: '织布姑娘',
      trueTitle: '花木兰',
      factionLabel: '名将阵营',
      gradeTag: 'HR 传奇名将',
      trueCallQuote: '「替父从军披战甲——女将军·花木兰！」',
      rivalShock: '织布姑娘直接披盔甲上阵了？！出招快得根本防不住！'
    },
    h30_qinqiong: {
      fakeName: '卖马的病汉',
      trueTitle: '秦琼',
      factionLabel: '名将阵营',
      gradeTag: 'HR 传奇名将',
      trueCallQuote: '「双锏一砸全破防——门神·秦琼！」',
      rivalShock: '卖马病汉竟是门神？！两根金锏把我铁卡全砸翘边了！'
    },
    h31_baiqi: {
      fakeName: '瘦老兵',
      trueTitle: '白起',
      factionLabel: '名将阵营',
      gradeTag: 'UR 无双猛将',
      trueCallQuote: '「横扫六国无敌手——大秦杀神·白起！」',
      rivalShock: '瘦老兵竟是大秦杀神？！每掀翻一张卡他杀气就翻倍！'
    },
    h32_yuefei: {
      fakeName: '背上刺字的兵',
      trueTitle: '岳飞',
      factionLabel: '名将阵营',
      gradeTag: 'UR 无双统帅',
      trueCallQuote: '「精忠报国岳家军——元帅·岳飞！」',
      rivalShock: '背上刺的是精忠报国？！岳家军一冲谁也挡不住啊！'
    },

    // --- 【神话宝物】4 件神兵宝物 ---
    h19_chitu: {
      fakeName: '瘦红马',
      trueTitle: '赤兔马',
      factionLabel: '三国阵营 · 宝物',
      gradeTag: 'MR 神话宝物',
      trueCallQuote: '「人中吕布，马中赤兔——神驹赤兔马！」',
      rivalShock: '干瘦红马浑身冒火了？！配上三国猛将差点掀翻桌子！'
    },
    h20_bajiao: {
      fakeName: '破蒲扇',
      trueTitle: '芭蕉扇',
      factionLabel: '神话宝物',
      gradeTag: 'MR 神话宝物',
      trueCallQuote: '「一扇狂风卷全场——铁扇公主·芭蕉扇！」',
      rivalShock: '破蒲扇一挥直接刮台风？！满桌卡边全被吹翘起来了！'
    },
    h21_fenghuo: {
      fakeName: '生锈铁圈',
      trueTitle: '风火轮',
      factionLabel: '神话宝物',
      gradeTag: 'MR 神话宝物',
      trueCallQuote: '「脚踩烈火快如电——神宝·风火轮！」',
      rivalShock: '两个生锈铁圈烧起大火了？！整队卡的伤害直接飙升！'
    },
    h22_bagua: {
      fakeName: '破铜炉',
      trueTitle: '八卦炉',
      factionLabel: '神话宝物',
      gradeTag: 'MR 神话宝物',
      trueCallQuote: '「三昧真火炼神兵——太上老君·八卦炉！」',
      rivalShock: '破铜炉喷出神仙真火了？！满桌铁卡被烧得噼啪乱炸！'
    },

    // --- 【华夏神明】4 位真神（百搭任意阵营） ---
    h23_wukong: {
      fakeName: '石头缝瘦猴',
      trueTitle: '孙悟空',
      factionLabel: '华夏神明',
      gradeTag: 'SSR 华夏真神',
      trueCallQuote: '「谁说大夏没神仙——齐天大圣·孙悟空！」',
      rivalShock: '石头猴掏出金箍棒砸穿黑云了？！大夏真有神仙啊！！'
    },
    h24_nezha: {
      fakeName: '红肚兜小孩',
      trueTitle: '哪吒',
      factionLabel: '华夏神明',
      gradeTag: 'SSR 华夏真神',
      trueCallQuote: '「我命由我不由天——少年战神·哪吒！」',
      rivalShock: '红肚兜小孩长出三头六臂了？！满天红莲火挡不住啊！'
    },
    h25_yangjian: {
      fakeName: '三只眼猎户',
      trueTitle: '杨戬',
      factionLabel: '华夏神明',
      gradeTag: 'SSR 华夏真神',
      trueCallQuote: '「天眼一开劈神雷——二郎神·杨戬！」',
      rivalShock: '额头第三只眼劈出紫雷了？！山野猎户竟是二郎真神！'
    },
    h26_xingtian: {
      fakeName: '没头的大汉',
      trueTitle: '刑天',
      factionLabel: '华夏神明',
      gradeTag: 'SSR 华夏真神',
      trueCallQuote: '「断头犹举开天斧——上古战神·刑天！」',
      rivalShock: '没头还能挥大斧硬刚天神？！这股狠劲吓得洋神发抖！'
    }
  };

  // 统一补齐 shockLine === rivalShock 双字段兼容
  const TRUE_NAME_META = Object.fromEntries(
    Object.entries(RAW_TRUE_NAME_META).map(([k, v]) => [
      k,
      { ...v, shockLine: v.shockLine || v.rivalShock }
    ])
  );

  function getTrueNameMeta(cardId) {
    return TRUE_NAME_META[cardId] || null;
  }

  /* ==================== 开局合拆第 1 包兼容台词（直白大白话） ==================== */
  const OPENING_PRE_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '撕包!',
      place: '老小区 · 沈婆婆小卖部',
      text: '放学啦！咱俩凑零花钱买的《新手合买包》，快撕开看看能出啥好卡！'
    }
  ];

  const MENTOR_RECOGNITION_LINES = {
    h13_zhuge: '（穿越来三天我惊呆了——拿羽扇坐木车，这不明明是【诸葛亮】吗？这世界居然没人认识？！）',
    h28_zhangliang: '（穿越来三天我惊呆了——桥下捡鞋藏兵书，这不明明是【张良】吗？这世界居然没人认识？！）',
    h29_mulan: '（穿越来三天我惊呆了——停机织布替父从军，这不明明是【花木兰】吗？这世界居然没人认识？！）'
  };

  function getOpeningPostPackFrames(mentorCardId) {
    const id = mentorCardId && TRUE_NAME_META[mentorCardId] ? mentorCardId : 'h13_zhuge';
    const meta = TRUE_NAME_META[id];
    const shockText = MENTOR_RECOGNITION_LINES[id] ||
      `（穿越来三天我惊呆了——这张《${meta.fakeName}》明明是【${meta.trueTitle}】，这世界居然当成废卡？！）`;
    return [
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'smug',
        sfxWord: '噗哈!',
        place: '老小区 · 沈婆婆小卖部',
        text: `哈哈最后这张《${meta.fakeName}》连武器都没有，纯废卡！走，井盖拍一局！`
      },
      {
        speaker: '你',
        role: 'player',
        avatarIdx: -1,
        mood: 'shock',
        sfxWord: '认出来了!',
        place: '老小区 · 沈婆婆小卖部',
        text: shockText
      },
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'hype',
        sfxWord: '走喽!',
        place: '老小区 · 井盖旁',
        text: '同阵营的卡一起上场能加倍伤害，拿去井盖拍两把瞧瞧！'
      }
    ];
  }

  const OPENING_POST_PACK = getOpeningPostPackFrames('h13_zhuge');

  /* ==================== 1-1 井盖教学 3 步气泡（每句严格 ≤20 字大白话） ==================== */
  const BATTLE_TUTORIAL_BUBBLES = {
    1: {
      step: 1,
      tag: '第1步 · 拉线拍翘边',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '按住屏幕往后拉，瞄准卡翘起的边拍！'
    },
    2: {
      step: 2,
      tag: '第2步 · 点废卡认真名',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '敢拿你那张《坐木车的村夫》废卡出来拍吗？'
    },
    '2_after': {
      step: 2,
      tag: '废卡变神卡！',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'shock',
      text: '卧槽？！喊个名字废卡直接变神卡了？！'
    },
    3: {
      step: 3,
      tag: '第3步 · 换牌凑同阵营',
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      text: '杂牌点【换牌】重抽，选多张同阵营一起拍！'
    }
  };
  BATTLE_TUTORIAL_BUBBLES.step1 = BATTLE_TUTORIAL_BUBBLES[1];
  BATTLE_TUTORIAL_BUBBLES.step2_mock = BATTLE_TUTORIAL_BUBBLES[2];
  BATTLE_TUTORIAL_BUBBLES.step2_shock = BATTLE_TUTORIAL_BUBBLES['2_after'];
  BATTLE_TUTORIAL_BUBBLES.step3_hunter = BATTLE_TUTORIAL_BUBBLES[3];
  BATTLE_TUTORIAL_BUBBLES.step3_discard = BATTLE_TUTORIAL_BUBBLES[3];

  /* ==================== 4 幕 12 战：一句 ≤28 字战前狠话 & 一句 ≤28 字战后服气话 ==================== */
  const SCENES = {
    n1_aman: {
      nodeId: 'n1_aman',
      act: 1,
      rival: '阿满',
      avatarIdx: 0,
      place: '老小区 · 井盖旁',
      preLine: '就你那张坐木车的村夫废卡，我铁甲熊一巴掌全拍飞！',
      rematchLine: '哥！冰棍刚吃完，井盖上摆好新卡了，再来拍一局？',
      postLine: '服了！三号楼石头听说你出了神卡，正堵路口想赢你的卡呢！',
      pre: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', sfxWord: '叫阵!', text: '就你那张坐木车的村夫废卡，我铁甲熊一巴掌全拍飞！' }
      ],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', sfxWord: '招手!', text: '哥！冰棍刚吃完，井盖上摆好新卡了，再来拍一局？' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '服了!', text: '服了！三号楼石头听说你出了神卡，正堵路口想赢你的卡呢！' }
      ]
    },

    n1_shitou: {
      nodeId: 'n1_shitou',
      act: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '老小区 · 三号楼树荫',
      preLine: '我拿新华字典压了一宿的厚卡，连条缝都没有！敢赌一把吗？',
      rematchLine: '老大！我换了两本厚词典压卡边，再来试试硬不硬！',
      postLine: '字典压实的厚卡都被你拍翻了！大姐头夏燃在球场等你呢！',
      pre: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '拍字典!', text: '我拿新华字典压了一宿的厚卡，连条缝都没有！敢赌一把吗？' }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', sfxWord: '搬字典', text: '老大！我换了两本厚词典压卡边，再来试试硬不硬！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '服气!', text: '字典压实的厚卡都被你拍翻了！大姐头夏燃在球场等你呢！' }
      ]
    },

    n1_xiaran: {
      nodeId: 'n1_xiaran',
      act: 1,
      rival: '夏燃',
      avatarIdx: 2,
      place: '老小区 · 傍晚篮球场',
      preLine: '全院小孩都在围观！拍赢我的风狼卡，小区卡王归你当！',
      rematchLine: '小区新卡王，趁家里还没喊吃饭，来球场热热身？',
      postLine: '这一巴掌太帅了！从今天起，咱小区头号卡王就是你！',
      pre: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '吹哨!', text: '全院小孩都在围观！拍赢我的风狼卡，小区卡王归你当！' }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '抛球!', text: '小区新卡王，趁家里还没喊吃饭，来球场热热身？' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '喝彩!', text: '这一巴掌太帅了！从今天起，咱小区头号卡王就是你！' }
      ]
    },

    n2_feizai: {
      nodeId: 'n2_feizai',
      act: 2,
      rival: '飞仔',
      avatarIdx: 4,
      place: '青藤老街 · 小学后巷',
      preLine: '你们院小孩的卡我全没收了！拍不翻我四个角的卡就滚蛋！',
      rematchLine: '大哥路过后巷？小弟刚摆好四角靶子，陪您练练飞卡！',
      postLine: '大哥别拍了！抢的卡我全擦干净还回去了，再也不敢了！',
      pre: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', sfxWord: '晃卡盒', text: '你们院小孩的卡我全没收了！拍不翻我四个角的卡就滚蛋！' }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', sfxWord: '赔笑', text: '大哥路过后巷？小弟刚摆好四角靶子，陪您练练飞卡！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', sfxWord: '双手还卡', text: '大哥别拍了！抢的卡我全擦干净还回去了，再也不敢了！' }
      ]
    },

    n2_baiyan: {
      nodeId: 'n2_baiyan',
      act: 2,
      rival: '白砚',
      avatarIdx: 5,
      place: '青藤老街 · 老街鉴卡铺',
      preLine: '我鉴卡三十年，从没见过画古人的废卡能赢猛兽，摆上来瞧瞧！',
      rematchLine: '小友来得正好！快再拍一局，让我瞧瞧古人名将的威风！',
      postLine: '放大镜都看起雾了！世人当废纸的画，竟是失传的名将卡！',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '推眼镜', text: '我鉴卡三十年，从没见过画古人的废卡能赢猛兽，摆上来瞧瞧！' }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'hype', sfxWord: '倒热茶', text: '小友来得正好！快再拍一局，让我瞧瞧古人名将的威风！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '镜片起雾', text: '放大镜都看起雾了！世人当废纸的画，竟是失传的名将卡！' }
      ]
    },

    n2_luzheng: {
      nodeId: 'n2_luzheng',
      act: 2,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤老街 · 少年宫擂台',
      preLine: '少年宫看台全坐满了！拍赢我，省赛门票和宝物盒全归你！',
      rematchLine: '少年宫记分牌一直留着你的名字，趁闭馆前再切磋一局？',
      postLine: '全场都记住你的古人名将了！走，吃烤串去，宝物盒归你！',
      pre: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '亮灯!', text: '少年宫看台全坐满了！拍赢我，省赛门票和宝物盒全归你！' }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '拱手!', text: '少年宫记分牌一直留着你的名字，趁闭馆前再切磋一局？' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '送宝盒!', text: '全场都记住你的古人名将了！走，吃烤串去，宝物盒归你！' }
      ]
    },

    n3_zhouhuang: {
      nodeId: 'n3_zhouhuang',
      act: 3,
      rival: '周煌',
      avatarIdx: 6,
      place: '江城省赛馆 · 富豪俱乐部',
      preLine: '穷鬼，五百块买你那几张破古人卡垫桌脚！不卖就拍烂你！',
      rematchLine: '我刚花重金买了新金狮卡，今天非把面子找回来不可！',
      postLine: '金丝眼镜都震裂了……几十万的金狮卡竟挡不住你一巴掌？！',
      pre: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '甩支票', text: '穷鬼，五百块买你那几张破古人卡垫桌脚！不卖就拍烂你！' }
      ],
      preRematch: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '扶眼镜', text: '我刚花重金买了新金狮卡，今天非把面子找回来不可！' }
      ],
      post: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '眼镜震裂!', text: '金丝眼镜都震裂了……几十万的金狮卡竟挡不住你一巴掌？！' }
      ]
    },

    n3_yexiao: {
      nodeId: 'n3_yexiao',
      act: 3,
      rival: '夜枭',
      avatarIdx: 3,
      place: '江城省赛馆 · 地下改装擂',
      preLine: '省决赛前敢来地下赌局？输了你可连明早进场馆的路费都没！',
      rematchLine: '省城新卡王大驾光临？铁桌擦好了，再来痛快拍一局！',
      postLine: '连铁桌子都快被你拍穿了！满桌奖金归你，明早去拿总冠军！',
      pre: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'cool', sfxWord: '推筹码', text: '省决赛前敢来地下赌局？输了你可连明早进场馆的路费都没！' }
      ],
      preRematch: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'hype', sfxWord: '洗筹码', text: '省城新卡王大驾光临？铁桌擦好了，再来痛快拍一局！' }
      ],
      post: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '全推奖金!', text: '连铁桌子都快被你拍穿了！满桌奖金归你，明早去拿总冠军！' }
      ]
    },

    n3_qinyue: {
      nodeId: 'n3_qinyue',
      act: 3,
      rival: '秦岳',
      avatarIdx: 7,
      place: '江城省赛馆 · 万人总决赛',
      preLine: '外国神卡在天擂欺负大夏三年了，赢下我，这面国旗交给你扛！',
      rematchLine: '大夏主将回省馆练手？省队全体都有，摆主力卡组陪练！',
      postLine: '打得好！大夏出征国旗交给你了，明天上天擂狠狠打洋神仙！',
      pre: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '立旗!', text: '外国神卡在天擂欺负大夏三年了，赢下我，这面国旗交给你扛！' }
      ],
      preRematch: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '立正!', text: '大夏主将回省馆练手？省队全体都有，摆主力卡组陪练！' }
      ],
      post: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '授国旗!', text: '打得好！大夏出征国旗交给你了，明天上天擂狠狠打洋神仙！' }
      ]
    },

    n4_yamata: {
      nodeId: 'n4_yamata',
      act: 4,
      rival: '八岐神使',
      avatarIdx: 9,
      place: '全球国运天擂 · 东瀛蛇神台',
      preLine: '大夏真没人了？拿几张凡人旧卡就敢上天擂，八岐大蛇吞了你！',
      rematchLine: '孙悟空和哪吒的气势又来了……八岐蛇阵，全力挡住他！',
      postLine: '八个蛇头被一巴掌全拍碎了？！大夏居然藏着真神仙！！',
      pre: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '黑云压顶', text: '大夏真没人了？拿几张凡人旧卡就敢上天擂，八岐大蛇吞了你！' }
      ],
      preRematch: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '全力死守', text: '孙悟空和哪吒的气势又来了……八岐蛇阵，全力挡住他！' }
      ],
      post: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '蛇阵崩碎!', text: '八个蛇头被一巴掌全拍碎了？！大夏居然藏着真神仙！！' }
      ]
    },

    n4_anubis: {
      nodeId: 'n4_anubis',
      act: 4,
      rival: '冥神祭司',
      avatarIdx: 9,
      place: '全球国运天擂 · 沙漠金字塔',
      preLine: '东瀛蛇神算什么！我的沙漠冥神金字塔硬如钢铁，看你怎么拍！',
      rematchLine: '大夏卡王又来沙漠神擂了，金字塔大阵随时奉陪！',
      postLine: '金字塔神阵被你一掌拍塌了……前面只剩最后的雷霆主神了！',
      pre: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '黄沙遮天', text: '东瀛蛇神算什么！我的沙漠冥神金字塔硬如钢铁，看你怎么拍！' }
      ],
      preRematch: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'cool', sfxWord: '举神杖', text: '大夏卡王又来沙漠神擂了，金字塔大阵随时奉陪！' }
      ],
      post: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '金塔轰塌!', text: '金字塔神阵被你一掌拍塌了……前面只剩最后的雷霆主神了！' }
      ]
    },

    n4_thor: {
      nodeId: 'n4_thor',
      act: 4,
      rival: '雷霆主神使',
      avatarIdx: 9,
      place: '全球国运天擂 · 九霄雷神殿',
      preLine: '全球六千万人看着！接不下这局雷神阵，大夏国运归零！',
      rematchLine: '大夏卡神！九霄天擂随时为你敞开，再来切磋一局吧！',
      postLine: '满天雷神卡全被拍碎了！从今往后，外国众神再不敢惹大夏！',
      pre: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'angry', sfxWord: '雷暴降临', text: '全球六千万人看着！接不下这局雷神阵，大夏国运归零！' }
      ],
      preRematch: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'hype', sfxWord: '雷鸣致敬', text: '大夏卡神！九霄天擂随时为你敞开，再来切磋一局吧！' }
      ],
      post: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '雷殿崩塌!!', text: '满天雷神卡全被拍碎了！从今往后，外国众神再不敢惹大夏！' }
      ]
    }
  };

  function getPreLine(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return '';
    const cleared = Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId);
    if (cleared && sc.rematchLine) return sc.rematchLine;
    return sc.preLine || sc.pre?.[0]?.text || '';
  }

  function getPostLine(nodeId, state) {
    void state;
    const sc = SCENES[nodeId];
    if (!sc) return '';
    return sc.postLine || sc.post?.[0]?.text || '';
  }

  /* ==================== 第四幕 4-1 高潮：【大夏国运神盒】4 位真神亮相（各 2 句直白热血大白话） ==================== */
  const DESTINY_PRE_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '狂笑嘲讽!',
      place: '全球国运天擂 · 直播现场',
      text: '哈哈哈！大夏就剩几张画凡人的旧卡了？连一张神仙卡都没有，拿什么跟我们外国神卡斗？！'
    },
    {
      speaker: '秦岳',
      role: 'rival',
      avatarIdx: 7,
      mood: 'shock',
      sfxWord: '捧出神盒!',
      place: '全球国运天擂 · 大夏席',
      text: '孩子，这是尘封三十年的【大夏国运神盒】！里面四张画从来没人认得出名字，你快拆开试试！'
    }
  ];

  const DESTINY_POST_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '笑出眼泪!',
      place: '全球国运天擂 · 直播现场',
      text: '噗哈哈哈！石头缝瘦猴、红肚兜小孩、三只眼猎户、没头大汉？就这四张废卡？！'
    },
    {
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      sfxWord: '金光炸裂!!',
      place: '全球国运天擂 · 直播现场',
      text: '听好了——齐天大圣孙悟空、哪吒、二郎神杨戬、战神刑天，给我揍他！！'
    }
  ];

  /* ==================== 三段温暖幕间（各 2 短句大白话：冰汽水、烤串送宝物盒、芝麻汤圆送行） ==================== */
  const INTERLUDES = {
    interlude_act1_soda: {
      id: 'interlude_act1_soda',
      act: 1,
      badge: '第1幕通关 · 老小区傍晚',
      title: '台阶上的冰镇橘子汽水',
      subtitle: '赢下小区卡王，夏燃撬开两瓶冒冷气的橘子汽水递给你',
      lines: [
        '冰汽水一口下肚爽透了！阿满和石头围着你的诸葛亮金卡看傻了眼，全院小孩都围过来喊你老大。',
        '夏燃塞给你一把【磁石扳手】：「回小卖部能撬开老井盖拿私房钱！明天出小区，去老街闯大场子！」'
      ],
      ctaText: '喝完冰汽水 · 去老街闯荡！'
    },
    interlude_act2_bbq: {
      id: 'interlude_act2_bbq',
      act: 2,
      badge: '第2幕通关 · 老街夜市',
      title: '夜市摊上的滋滋羊肉串',
      subtitle: '拿下省赛门票，陆峥和白砚在烤串摊摆了一桌羊肉串请你',
      lines: [
        '烤羊肉串撒满孜然香迷糊了！白砚老头端着茶缸直夸你厉害，连抢过卡的小孩都跑来给你敬汽水。',
        '陆峥送你一把【紫电裁卡刀】和【少年宫宝物盒】：「当场拆开挑件神话宝物，明早进省城拿冠军！」'
      ],
      giftPackId: 'pack4_curio',
      ctaText: '吃完羊肉串 · 拆少年宫宝物盒！'
    },
    interlude_act3_tangyuan: {
      id: 'interlude_act3_tangyuan',
      act: 3,
      badge: '第3幕通关 · 出征前夜',
      title: '小卖部前的黑芝麻热汤圆',
      subtitle: '明天就要代表大夏打全球天擂，你背着书包回老小区吃碗热汤圆',
      lines: [
        '小卖部暖黄灯泡下，沈婆婆给你煮了一大碗甜滋滋的黑芝麻汤圆，阿满、夏燃和秦岳全站在院口替你送行。',
        '沈婆婆笑着拍拍你的书包：「慢点吃别烫嘴！明天上天擂把咱大夏的神仙请出来，打完早点回家喝汽水！」'
      ],
      ctaText: '吃完热汤圆 · 登全球国运天擂！'
    }
  };

  function getInterludeById(id) {
    return INTERLUDES[id] ? { ...INTERLUDES[id] } : null;
  }

  /* ==================== 4-3 通关大结局：回老院喝冰汽水 ==================== */
  const FINALE_EPILOGUE = {
    kicker: '全球封神 · 荣归老小区',
    title: '大夏第一卡神',
    skyLine: '天擂黑云被你一巴掌拍散，全球六千万人记住了孙悟空、哪吒与大夏名将的名字，外国神卡再也不敢嚣张！',
    homeLine: '傍晚六点半，你背着旧书包推开老小区铁门。沈婆婆早给你冰好了橘子汽水，阿满蹲在井盖边冲你挥手：「哥！趁天没黑，再来拍一局？」',
    unlockNote: '全部 12 关自由挑战已开放 · 随时回小卖部买兵书配宝物，刷新你的最高一拍伤害纪录！',
    ctaText: '喝口冰汽水 · 回老院自由拍卡'
  };

  /* ==================== 沈婆婆小卖部一句话贴心话（每句严格 ≤20 字大白话） ==================== */
  const AUNT_LINES = {
    default: [
      '买本兵书直接升级阵营，拍卡伤害翻着涨！',
      '加倍数的宝物放左边，翻倍的宝物放右边！',
      '限量卡包每袋只有一包，必出厉害古人卡！',
      '放学跑热了吧？冰柜里有橘子汽水，慢慢挑！',
      '凑齐同阵营的卡一起上场，伤害高得吓人！',
      '贴纸贴在主力卡上，一巴掌下去效果翻倍！'
    ],
    sold_out: [
      '这袋限量包卖完啦，买本兵书升级阵营吧！',
      '卡包拆空喽！挑件宝物带上，比多拆包还猛！',
      '限量包每袋就一包，省下的钱买兵书最划算！',
      '卡包没存货啦，看看货架上的宝物和贴纸吧！'
    ],
    unawakened: [
      '你有新抽到的古人废卡还没认名字，快去认！',
      '别人当废卡是因为不认识，快点开喊出真名！',
      '卡册里有废卡在发光呢，认出真名秒变金卡！',
      '先把废卡认出真名，上场才能凑齐阵营加成！'
    ],
    secret_ready: [
      '拿到磁石扳手啦？快撬开店旁的老井盖拿钱！',
      '有紫电裁卡刀了？切开角落老铁箱白拿宝物！',
      '快点上面的金色按钮，撬开老物件拿隐藏奖！',
      '包里有新工具啦，店里藏着的老宝贝归你喽！'
    ],
    broke: [
      '零钱不够啦？先把连胜奖金装兜里再来买吧！',
      '好货婆婆给你留着，去前面赢两局攒够钱来！',
      '差几毛钱？去跟阿满石头再拍两把就够啦！',
      '兜里零钱差一点，打赢一局拿了奖金再来挑！'
    ],
    act2: [
      '去老街闯荡啦？买本兵书带上，走哪都不怕！',
      '老街鉴卡铺的白砚老头，小时候常来买画片！',
      '夜市风大，拍完卡吃串热羊肉串再回家啊！'
    ],
    act3: [
      '打进省城大场馆啦！全小区街坊都在看直播！',
      '有钱少爷的金狮卡再贵，也打不过你的名将！',
      '外头比赛累了就回小卖部，婆婆给你留着灯！'
    ],
    act4: [
      '全球几千万人看着呢！带咱华夏神明揍扁他！',
      '把孙悟空和哪吒请出来，别让外国神卡嚣张！',
      '打赢天上的比赛早点回来，橘子汽水冰好啦！',
      '从老井盖打上天擂，你永远是咱院的好孩子！'
    ]
  };

  let auntCursor = 0;
  let lastAuntText = '';

  function getAuntShenLine(state, ctx = 'enter') {
    const act = Number(state?.act) || 1;
    const hasSecret = Boolean(
      (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) ||
      (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox)
    );
    const hasUnawakened = (host.V4World?.getUnawakenedCards?.(state)?.length || 0) > 0;

    let primary = AUNT_LINES.default;
    if (ctx === 'broke') {
      primary = AUNT_LINES.broke;
    } else if (ctx === 'sold_out') {
      primary = AUNT_LINES.sold_out;
    } else if (hasSecret) {
      primary = [...AUNT_LINES.secret_ready, ...AUNT_LINES.default];
    } else if (hasUnawakened) {
      primary = [...AUNT_LINES.unawakened, ...AUNT_LINES.default];
    } else if (act >= 4) {
      primary = [...AUNT_LINES.act4, ...AUNT_LINES.default];
    } else if (act === 3) {
      primary = [...AUNT_LINES.act3, ...AUNT_LINES.default];
    } else if (act === 2) {
      primary = [...AUNT_LINES.act2, ...AUNT_LINES.default];
    }

    let text = primary[(auntCursor++) % primary.length];
    if (text === lastAuntText && primary.length > 1) {
      text = primary[(auntCursor++) % primary.length];
    }
    lastAuntText = text;

    return {
      speaker: '沈婆婆',
      role: 'aunt',
      portrait: AUNT_PORTRAIT,
      tag: '小区小卖部 · 卡包与兵书好货',
      text
    };
  }

  /* ==================== 围观与直播喝彩大白话池（保留接口兼容） ==================== */
  const CROWD_CHEERS = {
    true_name: [
      '卧槽！喊出真名直接从废卡变金卡了！！',
      '别人当废纸扔的画，他一喊名字战力暴涨几倍！',
      '真神了！原来这张废卡画的是中国古代大名将！'
    ],
    bond_chain: [
      '同阵营名将凑成一队，伤害直接翻着倍往上炸！',
      '左边宝物加倍数、右边宝物总伤翻倍，这一巴掌太狠了！'
    ],
    scroll_up: [
      '兵书升过级就是猛，这阵营一出手基础伤害高太多了！'
    ],
    hunter: [
      '5张同阵营满队齐出！！一巴掌连环跳分直接清场！',
      '换牌凑齐整队名将一起拍！整桌厚卡全掀翻了！'
    ],
    myth: [
      '名将拿上专属神话宝物，伤害直接炸穿天花板！'
    ],
    sweet: [
      '好准的一巴掌！正好拍在最佳力度区，爽脆利落！'
    ],
    interrupt: [
      '漂亮！抢先一巴掌把对面蓄力的王牌给拍翻哑火了！'
    ],
    multi_flip: [
      '一巴掌灌风连掀好几张！满桌厚卡全翻面了！'
    ],
    act4_live: [
      '【大夏直播间】看哭了！孙悟空哪吒带着历代名将暴打洋神卡！！',
      '【全球热搜第一】六千万人见证！大夏少年一巴掌拍碎漫天黑云！'
    ],
    default: [
      '这一巴掌力道太猛了，连厚铁卡都被一锅端了！'
    ]
  };

  let cheerIdx = 0;
  function getCrowdCheer(eventType = 'default', opts = {}) {
    if ((opts.act || 1) >= 4 && Math.random() < 0.45 && eventType !== 'true_name') {
      const p4 = CROWD_CHEERS.act4_live;
      return p4[(cheerIdx++) % p4.length];
    }
    const alias = {
      awaken: 'true_name',
      gap_cup: 'multi_flip',
      oil_fire: 'multi_flip',
      water_volt: 'multi_flip',
      iron_impact: 'multi_flip',
      kill: 'bond_chain'
    };
    const key = alias[eventType] || eventType;
    const pool = CROWD_CHEERS[key] || CROWD_CHEERS.default;
    return pool[(cheerIdx++) % pool.length];
  }

  function getPreScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const cleared = Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId);
    const frames = cleared ? (sc.preRematch || []) : (sc.pre || []);
    return {
      nodeId: sc.nodeId,
      act: sc.act,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      portrait: getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      isRematch: cleared,
      line: getPreLine(nodeId, state),
      frames: frames.map((f) => ({ ...f }))
    };
  }

  function getPostScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const clearedCount = state?.winCounts?.[nodeId] || 0;
    return {
      nodeId: sc.nodeId,
      act: sc.act,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      portrait: getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      isFirstClear: clearedCount <= 1,
      line: getPostLine(nodeId, state),
      frames: (sc.post || []).map((f) => ({ ...f }))
    };
  }

  /* ==================== 十二战现场快评（兼容 world-v4.js 调用，100% 大白话） ==================== */
  function getHotComments(nodeId, meta = {}) {
    const act = SCENES[nodeId]?.act || 1;
    const dmgTxt = host.V4World?.formatBigNumber
      ? host.V4World.formatBigNumber(meta.maxShotDmg || 0)
      : String(meta.maxShotDmg || 0);

    const byNode = {
      n1_aman: { author: '三楼看热闹大爷', tag: '院里奇闻', likes: 36, text: `阿满冰棍都吓掉了！那张村夫废卡认出诸葛亮后，一巴掌拍出 ${dmgTxt} 伤害！` },
      n1_shitou: { author: '三号楼小孩', tag: '树荫围观', likes: 88, text: `石头拿新华字典压了一宿的厚卡，被一巴掌 ${dmgTxt} 直接拍翻了！` },
      n1_xiaran: { author: '球场记分员', tag: '小区卡王', likes: 215, text: `一巴掌 ${dmgTxt} 镇住全场，夏燃心服口服让出了小区卡王位置！` },
      n2_feizai: { author: '小学值日生', tag: '后巷解气', likes: 490, text: `太爽了！一巴掌 ${dmgTxt} 把飞仔拍服，抢小孩的卡全乖乖擦干净还回来了！` },
      n2_baiyan: { author: '老街茶客', tag: '活久见', likes: 1360, text: `白砚老爷子放大镜都看起雾了！原来古人废卡凑齐阵营一掌能打出 ${dmgTxt}！` },
      n2_luzheng: { author: '少年宫观众', tag: '老街夺冠', likes: 3420, text: `单掌 ${dmgTxt} 拿下省赛门票和宝物盒，全少年宫都在喊古人名将的名字！` },
      n3_zhouhuang: { author: '省赛摄影师', tag: '打脸现场', likes: 12800, text: `周少爷五百块想买人家的卡垫桌脚，结果几十万的金狮卡被一掌 ${dmgTxt} 拍飞！` },
      n3_yexiao: { author: '地下赛观众', tag: '赢麻了', likes: 26400, text: `兵书配宝物一掌轰出 ${dmgTxt}！铁桌差点拍穿，满桌奖金全归他了！` },
      n3_qinyue: { author: '江城体育台', tag: '省赛封王', likes: 89500, text: `两万八千人鼓掌！秦岳队长亲手交出大夏国旗，单掌 ${dmgTxt} 明天出征全球天擂！` },
      n4_yamata: { author: '大夏直播间', tag: '神仙出手', likes: 1850000, text: `燃爆了！！国运神盒开出孙悟空和哪吒，一掌 ${dmgTxt} 拍碎八岐大蛇！` },
      n4_anubis: { author: '全球观赛团', tag: '横扫神阵', likes: 3920000, text: `沙漠金字塔神阵被一掌 ${dmgTxt} 拍塌！华夏神明配名将根本挡不住！` },
      n4_thor: { author: '六千万观众', tag: '大夏卡神', likes: 9990000, text: `一掌 ${dmgTxt} 拍碎满天雷神阵，保住大夏国运！老小区井盖走出了世界卡神！` }
    };

    const picked = byNode[nodeId] || {
      author: act >= 2 ? '老街牌友' : '小区伙伴',
      tag: '高光一拍',
      likes: act * 180 + 88,
      text: `同阵营名将配宝物翻倍，一巴掌打出 ${dmgTxt} 伤害，太猛了！`
    };

    return [
      {
        author: picked.author,
        tag: picked.tag,
        likes: picked.likes,
        hot: true,
        text: picked.text
      }
    ];
  }

  /* ==================== 地图街坊一句话提示（兼容调用，100% 大白话） ==================== */
  const ACT_CHATTERS = {
    1: [
      '拍卡窍门：凑齐同一个阵营的古人名将一起上场，伤害翻着倍往上涨！',
      '宝物摆法：加倍数的宝物放左边，总伤翻倍的宝物放右边，拍出爆炸数字！'
    ],
    2: [
      '小卖部上新：买下《兵书》当场永久升级对应阵营，不用占宝物格子！',
      '老街消息：打赢少年宫陆峥，不仅能进省赛，还白送一盒神话宝物！'
    ],
    3: [
      '省赛热议：几张别人眼里的古人废卡认出真名后，把富家少爷的金狮卡都拍飞了！',
      '出牌窍门：把不顺手的杂牌点【换牌】扔掉重抽，凑齐同阵营一起拍伤害暴涨！'
    ],
    4: [
      '全球直播：孙悟空、哪吒、杨戬、刑天可以百搭任意阵营，凑满5张满队暴打洋神卡！',
      '老小区门口：全院街坊都在小卖部雨棚下看直播，沈婆婆连庆功橘子汽水都冰好了！'
    ]
  };

  function getStreetChatter(state) {
    const act = Math.max(1, Math.min(4, Number(state?.act) || 1));
    const list = [];

    if ((state?.pot?.streak || 0) >= 2 && (state?.pot?.mao || 0) > 0) {
      const m = host.V4World?.formatMoney ? host.V4World.formatMoney(state.pot.mao) : `${state.pot.mao}毛`;
      list.push(`连胜奖金已攒到 ${m} 啦！随时装进兜里去小卖部买卡包和兵书！`);
    }
    if (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) {
      list.push('包里有夏燃送的【磁石扳手】，去小卖部能撬开老井盖拿隐藏零花钱！');
    }
    if (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox) {
      list.push('带上陆峥送的【紫电裁卡刀】去小卖部，切开老铁箱能白拿一件强力宝物！');
    }

    const pool = ACT_CHATTERS[act] || ACT_CHATTERS[1];
    for (const item of pool) list.push(item);

    const idx = Math.abs(Math.round(Number(state?.rumorIdx) || 0)) % list.length;
    return list[idx];
  }

  host.V4Story = {
    RIVAL_PORTRAITS,
    HERO_PORTRAIT,
    AUNT_PORTRAIT,
    RAW_TRUE_NAME_META,
    TRUE_NAME_META,
    OPENING_PRE_PACK,
    OPENING_POST_PACK,
    BATTLE_TUTORIAL_BUBBLES,
    SCENES,
    DESTINY_PRE_BOX_FRAMES,
    DESTINY_POST_BOX_FRAMES,
    INTERLUDES,
    FINALE_EPILOGUE,
    AUNT_LINES,

    getRivalPortrait,
    getTrueNameMeta,
    getOpeningPostPackFrames,
    getInterludeById,
    getAuntShenLine,
    getCrowdCheer,
    getPreLine,
    getPostLine,
    getPreScene,
    getPostScene,
    getHotComments,
    getStreetChatter
  };
})(globalThis);
