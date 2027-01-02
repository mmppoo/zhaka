/* 《这卡我炸定了》v6.0.0 · 万界灵砂 · 国运真名
 * 纯穿越快节奏 P5 气泡对话教学（开局 45 秒一气呵成）、14 张华夏蒙尘卡真名觉醒台词、
 * 四幕 12 战人际交锋剧本（重刷自动 1 句快切零复读）、第四幕【大夏国运神匣】唯一 SSR 封神时刻、
 * #18 温暖烟火喘息小幕间 & 5人→6200万全球直播实时弹幕池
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

  /* ==================== 14 张「不呼真名不显圣」华夏蒙尘卡真名觉醒台词表 ==================== */
  const TRUE_NAME_META = {
    h13_zhuge: {
      fakeName: '摇扇村夫',
      trueTitle: '卧龙·诸葛亮',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「不呼真名不显圣——汉丞相·卧龙诸葛亮，借东风！」',
      rivalShock: '卧槽？！你刚喊了啥名字？！一张 N 级村夫废画怎么炸出历史名将金光了？！'
    },
    h14_guanyu: {
      fakeName: '马弓步卒',
      trueTitle: '美髯公·关羽',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「谁是杂兵——汉寿亭侯·关云长，拖刀斩！」',
      rivalShock: '青龙偃月刀气？！那张绿袍步卒废画竟是斩颜良诛文丑的武圣名将？！'
    },
    h15_huo: {
      fakeName: '轻骑少年',
      trueTitle: '冠军侯·霍去病',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「匈奴未灭何以家为——冠军侯·霍去病，破阵！」',
      rivalShock: '闪电连穿全阵不减速？！十八岁封狼居胥的少年名将？！'
    },
    h16_hanxin: {
      fakeName: '受辱布衣',
      trueTitle: '兵仙·韩信',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「忍胯下之辱成国士无双——兵仙·韩信，背水一战！」',
      rivalShock: '背水列阵越战越狂？！世人嘲笑的钻裤裆布衣竟是千古兵仙？！'
    },
    h17_xiangyu: {
      fakeName: '断戟伤卒',
      trueTitle: '西楚霸王·项羽',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王·项羽！」',
      rivalShock: '霸王扛鼎破釜沉舟！！这股压得全桌重甲兽抬不起头的无双煞气是什么？！'
    },
    h18_lvbu: {
      fakeName: '辕门戟客',
      trueTitle: '飞将·吕布',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「人中吕布，方天画戟——飞将·吕布，横扫千军！」',
      rivalShock: '一戟横扫半座井盖！！这无双飞将的破坏力比 PR 凶兽狠十倍！！'
    },
    h19_chitu: {
      fakeName: '枣红瘦马',
      trueTitle: '传世神驹·胭脂赤兔',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「日行千里渡水登山——神驹·胭脂赤兔！」',
      rivalShock: '瘦马化作烈焰神驹？！和关羽吕布连携直接炸出 ×2.20 独立乘区？！'
    },
    h20_bajiao: {
      fakeName: '破叶草扇',
      trueTitle: '太阴奇宝·翠云芭蕉扇',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「一扇熄火二扇生风——翠云山·芭蕉宝扇！」',
      rivalShock: '破草扇一挥全场卡边翘翻天？！这是仙家至宝芭蕉扇？！'
    },
    h21_fenghuo: {
      fakeName: '生锈铁圈',
      trueTitle: '金霞灵宝·乾坤风火轮',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「踏风生焰万里一瞬——乾坤·风火双轮！」',
      rivalShock: '生锈铁圈燃起万里火海？！整座擂台都被火径铺满了！！'
    },
    h22_bagua: {
      fakeName: '冒烟破炉',
      trueTitle: '太上丹器·兜率八卦炉',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「乾坤坎离炼尽真金——兜率宫·八卦炼丹炉！」',
      rivalShock: '破铜炉里喷出六丁神火？！全场油火爆破倍率直接翻倍？！'
    },
    h23_wukong: {
      fakeName: '石缝瘦猴',
      trueTitle: '齐天大圣·孙悟空',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「谁说大夏无神——花果山齐天大圣·孙悟空，踏碎凌霄！」',
      rivalShock: '金箍棒撑裂苍穹！！石缝瘦猴竟是凌驾诸天之上的 ⑧SSR 齐天大圣？！'
    },
    h24_nezha: {
      fakeName: '莲藕肚兜童',
      trueTitle: '三坛海会大神·哪吒',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「莲花化身焚尽黑潮——三坛海会大神·哪吒！」',
      rivalShock: '三头六臂红莲业火！！那个三岁肚兜娃娃竟是屠龙翻海的护国战神？！'
    },
    h25_yangjian: {
      fakeName: '三眼猎户',
      trueTitle: '二郎显圣真君·杨戬',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「天眼开阖紫雷诛邪——清源妙道二郎显圣真君·杨戬！」',
      rivalShock: '额间天眼紫霄神雷劈碎神域！！大夏二郎真君神威太恐怖了！！'
    },
    h26_xingtian: {
      fakeName: '无首持斧汉',
      trueTitle: '上古战神·刑天',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「刑天舞干戚，猛志固常在——上古不屈战神·刑天！」',
      rivalShock: '断首犹舞干戚弑神！！这是大夏上古洪荒不灭战神刑天！！'
    }
  };

  function getTrueNameMeta(cardId) {
    return TRUE_NAME_META[cardId] || null;
  }

  /* ==================== 开局 45 秒快节奏第一幕：小卖部 4 句对话 + 慢撕第 1 包 ==================== */
  // 撕包前 1 句（直奔撕包，零废话）
  const OPENING_PRE_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '搓手!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '攒了一礼拜零花钱，总算够咱俩合买这一包《灵砂盲包》！快亲手撕开看谁手气旺！'
    }
  ];

  // 撕出 3 兽卡 + ①N《摇扇村夫》后 3 句点破纯穿越世界观，直入 1-1 首战！
  const OPENING_POST_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      sfxWord: '噗哈!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '哈哈哈你手也太臭了！抽到张拍不响的 N 级《摇扇村夫》，连盔甲都没有，纯凑数古装病书生！'
    },
    {
      speaker: '你（穿越者）',
      role: 'player',
      avatarIdx: -1,
      mood: 'shock',
      sfxWord: '瞳孔地震!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '（穿来这没华夏历史的平行世界三天……他们叫不出真名拍不响，竟把卧龙·诸葛亮当 N 级废画？！）'
    },
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '走着!',
      place: '梧桐老小区 · 旧井盖',
      text: '走走走，蹲院口井盖拍一把！我拿 R 级重甲铁熊陪你过两招，教你咋打翘边掀卡！'
    }
  ];

  /* ==================== 井盖首战 1-1 边聊边拍 3 步直白气泡教学 ==================== */
  const BATTLE_TUTORIAL_BUBBLES = {
    1: {
      step: 1,
      tag: '教学 1/3 · 物理翘边',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '按住下半屏拉线，瞄准我卡翘起来的边打灌风才能掀翻！掐金圈松手更猛！'
    },
    2: {
      step: 2,
      tag: '教学 2/3 · 唤出真名',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '轮到我 ②R 重甲铁熊压场！点选底栏那张 N 级《摇扇村夫》试试——看能不能挠痒痒！'
    },
    '2_after': {
      step: 2,
      tag: '真名显圣 · 卧龙出山',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'shock',
      text: '卧槽？！你刚喊了啥名字？！一张 N 级废画怎么炸出 ⑤HR 历史名将金光了？！快一掌拍过来让我看看！'
    },
    3: {
      step: 3,
      tag: '教学 3/3 · 10秒猎人',
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      text: '右下角气势已满 6/6！点击红金巨钮【★10秒猎人!】——不扣拍数、4 首发自动轮转狂点清台！'
    }
  };
  BATTLE_TUTORIAL_BUBBLES.step1 = BATTLE_TUTORIAL_BUBBLES[1];
  BATTLE_TUTORIAL_BUBBLES.step2_mock = BATTLE_TUTORIAL_BUBBLES[2];
  BATTLE_TUTORIAL_BUBBLES.step2_shock = BATTLE_TUTORIAL_BUBBLES['2_after'];
  BATTLE_TUTORIAL_BUBBLES.step3_hunter = BATTLE_TUTORIAL_BUBBLES[3];

  /* ==================== 四幕 12 战 P5 战前人际交锋对话（重刷自动切 1 句快台词，零复读！） ==================== */
  const SCENES = {
    n1_aman: {
      nodeId: 'n1_aman',
      act: 1,
      rival: '阿满',
      avatarIdx: 0,
      place: '梧桐老小区 · 旧井盖',
      pre: [], // 首战已由开局小卖部 4 句对话无缝直连，绝不重复弹窗！
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', sfxWord: '切磋!', text: '哥！我给重甲铁熊多垫了硬壳，再蹲井盖痛快拍一局！' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '啪嗒!', text: '冰棍都吓掉了！原来喊出真名能唤醒古画……糟了，三号楼石头听说你有神卡带人堵门了！' }
      ]
    },

    n1_shitou: {
      nodeId: 'n1_shitou',
      act: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '梧桐老小区 · 三号楼树荫',
      pre: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '堵门!', text: '站住！听说你拿张 N 级古装书生把阿满炸懵了？亮出来，赢不了我两层厚龟铁熊阵就把怪卡留下！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '冷笑', text: '抢到我头上来了？两层蛮兽厚卡而已，让你见识扣角撬边配卧龙东风的厉害！' }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', sfxWord: '约拍!', text: '老大！我新摆了一套三号楼厚甲阵，帮我验验硬度！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '服了!', text: '两层厚甲一掌轰散？！大哥我再也不敢抢卡了！大姐头夏燃已在傍晚篮球场挂红帖等你了！' }
      ]
    },

    n1_xiaran: {
      nodeId: 'n1_xiaran',
      act: 1,
      rival: '夏燃',
      avatarIdx: 2,
      place: '梧桐老小区 · 傍晚篮球场',
      pre: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '叫阵!', text: '六栋楼百十号小孩全围在球场看呢！接住我这水油风狼主力阵，老院头号牌手的位置我让给你坐！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '应战!', text: '痛快！赢了这局，替我打开北门去青藤老街区见见世面！' }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '热身!', text: '咱老院总瓢把子回篮球场巡场？来，再过两招！' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '轰鸣!', text: '好猛的华夏名将掌风！！全院听令——以后他就是咱们梧桐老小区头号老大！' }
      ]
    },

    n2_feizai: {
      nodeId: 'n2_feizai',
      act: 2,
      rival: '飞仔',
      avatarIdx: 4,
      place: '青藤老街区 · 实验小学后巷',
      pre: [
        { speaker: '小豆豆', role: 'crowd', avatarIdx: 0, mood: 'shock', sfxWord: '哭腔', text: '老大救命！外街混混飞仔堵在小学后巷，把咱院弟弟们攒钱买的卡全抢走了！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', sfxWord: '嚣张!', text: '哟，老小区土包子还敢跨街护短？破得了我后巷四角散阵，卡还你；破不了连你的一起收！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '护短!', text: '欺负我老院小孩？把抢走的卡擦干净，三拍之内让你连本带利吐出来！' }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', sfxWord: '立正!', text: '大哥路过后巷？小弟摆好四角靶阵陪您练飞卡连弹！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', sfxWord: '求饶!', text: '大哥饶命！卡全还给小豆豆了！文具街首席鉴卡师白砚刚派人给您送火漆鉴卡函了！' }
      ]
    },

    n2_baiyan: {
      nodeId: 'n2_baiyan',
      act: 2,
      rival: '白砚',
      avatarIdx: 5,
      place: '青藤老街区 · 文具街鉴卡铺',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '火漆函', text: '老夫鉴卡三十年，绝不信无字古装废画能压过白银凶兽！暖灯下过我双水池紫电龙阵验真章！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '亮卡!', text: '世人只识爪牙蛮兽，不识千古统帅——把放大镜握稳了，别待会儿手抖！' }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'hype', sfxWord: '请教!', text: '小友快请！再让老夫观摩一局华夏千古名将的破阵神韵！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '手抖!!', text: '放大镜都捏不住了……这古画里沉睡的竟是统兵百万的无双人杰？！大夏图鉴错把至宝当废纸三十年啊！' }
      ]
    },

    n2_luzheng: {
      nodeId: 'n2_luzheng',
      act: 2,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤老街区 · 少年宫圆顶擂',
      pre: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '请柬!', text: '少年宫四百看台座无虚席！赢下我这水油双阵眼，青藤街出征省赛的代表席位归你，再赠你一匣压箱古董！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '夺席!', text: '多谢陆馆主厚礼——省赛席位与古董奇物匣，今晚我一并收下！' }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '主擂!', text: '青藤代表回少年宫热身？四百观众随时为你喝彩！' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '拜服!', text: '好一个千古无双人杰！我心服口服，走，夜市撸串庆功，我亲手把【馆主奇物匣】交给你！' }
      ]
    },

    n3_zhouhuang: {
      nodeId: 'n3_zhouhuang',
      act: 3,
      rival: '周煌',
      avatarIdx: 6,
      place: '江城省市赛馆 · 省城世家卡盟',
      pre: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '甩支票!', text: '老街区来的穷鬼，五百块卖你那张重瞳伤卒卡给我当垫脚石！不卖？看我满配四张『④PR 黄金战狮』当众碾碎你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '霸王怒!', text: '拿四头畜生跟西楚霸王比威风？扶稳你的金丝眼镜，一掌给你拍成玻璃渣！' }
      ],
      preRematch: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '护眼镜!', text: '你、你别冲脸拍！我新换的黄金战狮阵再跟你拼一把！' }
      ],
      post: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '咔嚓碎镜!!', text: '我的金丝眼镜！！不可能！重金买的四头 PR 黄金战狮，怎么被古装武将骑着红马一掌全轰飞了？！' }
      ]
    },

    n3_yexiao: {
      nodeId: 'n3_yexiao',
      act: 3,
      rival: '夜枭',
      avatarIdx: 3,
      place: '江城省市赛馆 · 地下黑金改装擂',
      pre: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'cool', sfxWord: '压筹码!', text: '省决赛前夜敢闯地下黑金擂？高倍彩池拦路，破不了我裂空火雷改装阵，你一分钱也别想带进总决赛！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '全收!', text: '正好差笔钱买齐省赛黑金包与压桌旧物，你的盘口我吃定了！' }
      ],
      preRematch: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'hype', sfxWord: '开盘!', text: '地下黑金盘口已开，省赛冠军再来炸一把大的？' }
      ],
      post: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '爆盘!', text: '名将仙宝共鸣直接轰穿盘口上限！这笔巨额赏金归你了，明天去万人省体夺冠吧！' }
      ]
    },

    n3_qinyue: {
      nodeId: 'n3_qinyue',
      act: 3,
      rival: '秦岳',
      avatarIdx: 7,
      place: '江城省市赛馆 · 万人省体总擂',
      pre: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '擎国旗!', text: '两万八千人聚光灯已亮！外域神明在国运天擂压得大夏喘不过气——用你的华夏千古人杰击败我，证明你配扛起大夏国运旗！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '登顶!', text: '今日先以华夏人杰登顶人间总冠军——大夏国运战旗，交给我来扛！' }
      ],
      preRematch: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '敬礼!', text: '国运主将回省体馆陪练？省队全员起立迎战！' }
      ],
      post: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '交旗!!', text: '人间赛场你已彻底无敌！接好这面大夏国运出征旗——明日登云端天擂，迎战万国诸神！' }
      ]
    },

    // 第四幕 4-1 首次进场走专属 DESTINY_BOX_SEQUENCE，重刷走 preRematch
    n4_yamata: {
      nodeId: 'n4_yamata',
      act: 4,
      rival: '八岐神使',
      avatarIdx: 9,
      place: '云端国运天擂 · 东瀛黑潮神擂',
      pre: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '神威!', text: '大夏竟派个拍凡人古装武将的小鬼登天擂？在八岐妖神面前，凡人武将皆如蝼蚁！' }
      ],
      preRematch: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '战栗!', text: '又是那尊踏碎凌霄的东方猴神……八岐黑潮全力戒备！' }
      ],
      post: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '神崩!!', text: '八首妖魂一掌全灭？！6,200 万全球直播亲眼目睹……大夏远古真神复苏了！！' }
      ]
    },

    n4_anubis: {
      nodeId: 'n4_anubis',
      act: 4,
      rival: '冥神祭司',
      avatarIdx: 9,
      place: '云端国运天擂 · 沙漠方尖神擂',
      pre: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '冥威!', text: '东瀛蛇妖不堪一击罢了！在我的 210 万黄金方尖三叠冥神阵前，东方新神也得俯首！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '焚天!', text: '连天庭十万天兵都挡不住华夏诸神，区区沙塔一掌轰平！' }
      ],
      preRematch: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'cool', sfxWord: '肃立!', text: '东方护国神主驾临，黄金方尖神阵愿再领神威！' }
      ],
      post: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '崩塌!!', text: '黄金方尖塔连同冥域法则一并炸碎……苍穹之巅只剩最后一位雷霆主神了！' }
      ]
    },

    n4_thor: {
      nodeId: 'n4_thor',
      act: 4,
      rival: '雷霆主神使',
      avatarIdx: 9,
      place: '云端国运天擂 · 苍穹至高神擂',
      pre: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'angry', sfxWord: '万神雷!', text: '全球六千两百万人注视着苍穹至高擂！接下我 480 万万神雷霆终阵，赌上你们大夏百年国运生死！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '定国运!!', text: '今日以齐天大圣、哪吒、杨戬、刑天之真名——一掌轰穿苍穹，定我大夏百年国运无双！！' }
      ],
      preRematch: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'hype', sfxWord: '巅峰战!', text: '大夏护国神主！再来苍穹之巅刷新你的千万级神掌纪录吧！' }
      ],
      post: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '苍穹贯破!!', text: '万神雷域彻底粉碎……从今往后百年，万国诸神见大夏真名无不退避三舍！！' }
      ]
    }
  };

  /* ==================== 第四幕 4-1 开场最高潮：【大夏国运神匣】唯一 SSR 觉醒剧本 ==================== */
  const DESTINY_PRE_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '神威压制!!',
      place: '云端国运天擂 · 6,200万全球直播',
      text: '哈哈哈大夏无人了吗？！竟派个只会拍凡人武将的小鬼登国运天擂！你们大夏历史里根本没有远古真神底蕴！'
    },
    {
      speaker: '秦岳（国运总署）',
      role: 'rival',
      avatarIdx: 7,
      mood: 'shock',
      sfxWord: '呈神匣!',
      place: '云端国运天擂 · 大夏席位',
      text: '异域神威压制下凡人 UR 名将难以破防……少年，当场开启这座尘封三十年无人能唤响的【第6包·大夏国运神匣】吧！'
    }
  ];

  const DESTINY_POST_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '外网哄笑!!',
      place: '云端国运天擂 · 6,200万全球直播',
      text: '噗哈哈哈全球快看大夏神匣开了啥——《石缝瘦猴》《莲藕肚兜童》《三眼猎户》《无首持斧汉》？！全是拍不响的滑稽废画！'
    },
    {
      speaker: '你（踏碎擂砖）',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      sfxWord: '真名镇世!!',
      place: '云端国运天擂 · 6,200万全球直播',
      text: '井蛙安知华夏深神话——听好了！齐天大圣·孙悟空、三坛海会大神·哪吒、二郎显圣真君·杨戬、上古战神·刑天——真神归位，踏碎凌霄！！'
    }
  ];

  /* ==================== #18 每幕 Boss 战后温暖烟火喘息小幕间 ==================== */
  const INTERLUDES = {
    interlude_act1_soda: {
      id: 'interlude_act1_soda',
      act: 1,
      badge: '#18 幕间烟火喘息 · 梧桐老小区',
      title: '夕阳台阶上的冰镇橘子汽水',
      subtitle: '晚风吹散井盖热浪，夏燃撬开两瓶冒泡的玻璃瓶橘子汽水递给你',
      lines: [
        '阿满和石头蹲在篮球场边替你数着零花钱，全院小孩围着看《卧龙·诸葛亮》与《关云长》的名将金芒。',
        '夏燃一口喝干半瓶汽水，把一把沉甸甸的【磁石扳手】抛进你怀里：「扣角撬边永久 +5°！顺便去小卖部旁撬开院里那块生锈重铁井盖，底下藏着老物件！明天起，去青藤老街区闯更大场子！」'
      ],
      ctaText: '喝完汽水，踏出老院北门！'
    },
    interlude_act2_bbq: {
      id: 'interlude_act2_bbq',
      act: 2,
      badge: '#18 幕间烟火喘息 · 青藤夜市',
      title: '天桥夜市的滋滋烤串与古董奇物匣',
      subtitle: '炭火孜然香飘满长街，馆主陆峥与鉴卡师白砚亲自坐镇替你践行',
      lines: [
        '小豆豆举着烤肉串满桌炫耀老大替他夺回的卡，白砚捧着茶杯不住感叹华夏千古人杰的惊世底蕴。',
        '陆峥郑重推过一只紫檀木盒与一把闪着电弧的裁刀：「这是少年宫珍藏十年的【第4包·馆主奇物匣】与【紫电裁卡刀】（斜切破膜永久 +35%，还能切开沈婆婆店里的老铁箱）——当场拆开奇物匣，跨江去省赛扬威！」'
      ],
      giftPackId: 'pack4_curio',
      ctaText: '当场开启【第4包·馆主奇物匣】！'
    },
    interlude_act3_tangyuan: {
      id: 'interlude_act3_tangyuan',
      act: 3,
      badge: '#18 出征前夜 · 老院万家灯火',
      title: '沈婆婆的一碗黑芝麻热汤圆',
      subtitle: '登国运专机前夜，你回到最初蹲井盖的梧桐老小区红白雨棚下',
      lines: [
        '暖黄灯泡下热气袅袅，沈婆婆往你碗里多舀了两个滚烫香甜的芝麻汤圆；阿满、石头、夏燃、白砚、陆峥和秦岳全站在院口为你送行。',
        '沈婆婆笑眯眯拍拍你的书包：「吃饱热汤圆再上云端天擂！外头那些洋神仙欺负咱大夏没人认得老祖宗——明天当着全球六千两百万人的面，把咱华夏真神的名号喊响彻天！」'
      ],
      ctaText: '干了热汤圆，登云端国运天擂！'
    }
  };

  function getInterludeById(id) {
    return INTERLUDES[id] ? { ...INTERLUDES[id] } : null;
  }

  /* ==================== 沈婆婆高珍惜小卖部鲜活台词 ==================== */
  const AUNT_LINES = {
    default: [
      '婆婆这柜台不卖批发废纸，全院限购 1 包的珍藏灵砂包拆完就盖绝版章！',
      '底下竹盘能摆 5 件压桌旧物：左边摆【+加倍率】，右边摆【×独立乘】，顺序能随时挪！',
      '小局赢的钱先在连胜彩池滚雪球，揣进兜里就能来婆婆这儿买珍藏包和旧物喽！'
    ],
    sold_out: [
      '盖了「已珍藏售罄」红章的包可没第二袋啦，张张都是独一份宝贝！',
      '包拆完了就挑挑竹盘上的压桌旧物和改卡贴纸，把左加右乘排顺溜！'
    ],
    unawakened: [
      '哟，你刚拆出来的古装人像卡在发烫呢！快点开卡册唤出真名撕掉假 N 标！',
      '世人不识货才贴无灵废画标，你认得他们是谁，喊出真名就是无双神卡！'
    ],
    secret_ready: [
      '拿到磁石扳手或紫电裁卡刀啦？快点上面金按钮，撬老院铁井盖、开婆婆的老铁箱！'
    ],
    broke: [
      '兜里零花钱还差一点？看看地图顶栏彩池揣兜没，或者去井盖赢两把豪赌！'
    ],
    act4: [
      '全球六千两百万人都在看直播呢！带着咱华夏真神把天擂轰穿，回来婆婆煮汤圆！'
    ]
  };

  let auntCursor = 0;
  function getAuntShenLine(state, ctx = 'enter') {
    let bucket = AUNT_LINES.default;
    const hasSecret = (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) ||
      (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox);
    if (ctx === 'broke') bucket = AUNT_LINES.broke;
    else if (ctx === 'sold_out') bucket = AUNT_LINES.sold_out;
    else if (hasSecret) bucket = AUNT_LINES.secret_ready;
    else if (host.V4World?.getUnawakenedCards?.(state)?.length > 0) bucket = AUNT_LINES.unawakened;
    else if ((state?.act || 1) >= 4) bucket = AUNT_LINES.act4;

    const text = bucket[(auntCursor++) % bucket.length];
    return {
      speaker: '沈婆婆',
      role: 'aunt',
      portrait: AUNT_PORTRAIT,
      tag: '高珍惜灵砂柜台',
      text
    };
  }

  /* ==================== 井盖顶缘实时围观/全球直播弹幕池 ==================== */
  const CROWD_CHEERS = {
    true_name: [
      '卧槽假 N 标当场炸碎！！原来喊出华夏真名能唤醒千古英魂！！',
      '谁说这是拍不响的无灵废画？！这金光差点闪瞎全场！！',
      '不呼真名不显圣！！全天下只有他认得这些古画真身！！'
    ],
    hunter: [
      '10秒猎人时刻开启！！4张首发自动轮转狂轰，残影都看不清了！！',
      '免蓄力极速连拍！！对面血条像瀑布一样狂泻！！',
      '名将配仙宝自动连携合击！！这掌速简直是人形核弹！！'
    ],
    myth: [
      '典故共鸣触发！！名将配名器独立乘区直接翻倍炸穿！！',
      '人中吕布马中赤兔 / 卧龙大圣狂风漫卷！！历史神话活过来了！！'
    ],
    sweet: [
      '掐准 135ms 完美巧劲金圈！掌风脆得像惊雷！',
      '巧劲暴击 ×1.50！气势槽噌噌往上飙！'
    ],
    interrupt: [
      '红框蓄力阵眼被一掌掀翻！漂亮破招 +2.0 倍率！',
      '对面大招还没憋出来就哑火反翘了！'
    ],
    multi_flip: [
      '一掌连掀多张！1.20^n 独立乘区叠起来了！',
      '旋风横扫整座井盖，压桌旧物从左到右疯狂跳表！'
    ],
    act4_live: [
      '【全球直播 6200万在线】大夏真神底劲 650 降维打击！！外域神使顶不住了！！',
      '【大夏直播间】泪目！！齐天大圣和哪吒在国运天擂杀疯了！！',
      '【外网热搜第一】求问大夏刚才喊的什么神明真名？一掌几百万伤害太离谱了！'
    ],
    default: [
      '左加右乘跳表太爽了！这一拍总伤直接爆表！',
      '好犀利的物理撬边！厚卡覆膜卡全被破防了！'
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
      kill: 'multi_flip'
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
      frames: frames.map((f) => ({ ...f }))
    };
  }

  function getPostScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const clearedCount = state?.winCounts?.[nodeId] || 0;
    // 重刷通关零复读不拖沓
    if (clearedCount > 1) return null;
    return {
      nodeId: sc.nodeId,
      act: sc.act,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      portrait: getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      frames: (sc.post || []).map((f) => ({ ...f }))
    };
  }

  function getHotComments(nodeId, meta = {}) {
    const act = SCENES[nodeId]?.act || 1;
    const dmgTxt = host.V4World?.formatBigNumber ? host.V4World.formatBigNumber(meta.maxShotDmg || 0) : String(meta.maxShotDmg || 0);
    if (act >= 4) {
      return [
        { author: '大夏国运直播间', tag: '6200万热议', likes: 98400, hot: true, text: `单掌狂轰 ${dmgTxt} 神伤！！齐天大圣与哪吒真名响彻苍穹，外域神使心态崩了！` }
      ];
    }
    if (nodeId === 'n3_zhouhuang') {
      return [
        { author: '省赛前排观众', tag: '打脸名场面', likes: 4620, hot: true, text: `周煌四头 PR 黄金战狮被西楚霸王一掌轰飞，金丝眼镜碎了一地，全场笑疯！` }
      ];
    }
    if (nodeId === 'n2_baiyan') {
      return [
        { author: '文具街摊主', tag: '活久见', likes: 1280, hot: true, text: `首席鉴卡师白砚手抖得连放大镜都摔了，原来那些无灵古画全是失传千古人杰！` }
      ];
    }
    return [
      { author: act >= 2 ? '青藤街牌友群' : '老院二楼发小', tag: meta.grade === 'S+' ? 'S+神掌' : '现场热评', likes: act * 180 + 66, hot: true, text: `左加右乘单掌轰出 ${dmgTxt} 伤害！谁再敢说古装人像是 N 级废卡？！` }
    ];
  }

  function getStreetChatter(state) {
    const act = state?.act || 1;
    if (state?.pot?.streak >= 2) {
      const m = host.V4World?.formatMoney ? host.V4World.formatMoney(state.pot.mao) : `${state.pot.mao}毛`;
      return `连胜彩池已滚至 ×${state.pot.mult.toFixed(1)}（${m}）！随时点顶栏【揣兜】落袋买珍藏包，败北会碎池！`;
    }
    if (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) {
      return '提示：已获【磁石扳手】！快去小卖部撬开老院生锈重铁井盖领 1元5毛 与烫金奖章！';
    }
    if (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox) {
      return '提示：已获【紫电裁卡刀】！快去小卖部切开柜台老铁箱白拿稀有右排×乘旧物！';
    }
    if (act === 1) return '院口热议：「听说阿满合拆包笑人家抽到 N 级摇扇村夫，结果一喊真名炸出历史名将？！」';
    if (act === 2) return '青藤街疯传：「连首席鉴卡师白砚都手抖叹服，那些古装废画全是千古无双统帅！」';
    if (act === 3) return '省赛头条：「世家少爷周煌四头 PR 黄金战狮被一掌拍碎眼镜，老院黑马杀疯了！」';
    return '全球 6,200 万直播刷屏：「大夏国运神匣解封！⑧SSR 华夏神话真神降临苍穹天擂！！」';
  }

  host.V4Story = {
    RIVAL_PORTRAITS,
    HERO_PORTRAIT,
    AUNT_PORTRAIT,
    TRUE_NAME_META,
    OPENING_PRE_PACK,
    OPENING_POST_PACK,
    BATTLE_TUTORIAL_BUBBLES,
    SCENES,
    DESTINY_PRE_BOX_FRAMES,
    DESTINY_POST_BOX_FRAMES,
    INTERLUDES,

    getRivalPortrait,
    getTrueNameMeta,
    getInterludeById,
    getAuntShenLine,
    getCrowdCheer,
    getPreScene,
    getPostScene,
    getHotComments,
    getStreetChatter
  };
})(globalThis);
