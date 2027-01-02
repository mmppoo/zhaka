/* 《这卡我炸定了》v7.0.0 · 华夏羁绊 · 小丑连乘
 * 纯穿越快节奏 P5 气泡对话教学（开局 45 秒合拆 5 张初始席 + 顺滑融入阵营羁绊引导）、
 * 全 18 张华夏蒙尘卡（12 历史人杰 + 4 传世灵宝 + 4 国运真神）真名觉醒与对手震惊破防剧本、
 * 四幕 12 战人际交锋剧本（重刷自动 1 句快切零复读）、第四幕【大夏国运神匣】唯一 ⑧SSR 神佑百搭封神时刻、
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

  /* ==================== 18 张「不呼真名不显圣」华夏蒙尘卡真名觉醒与破防台词表 ==================== */
  const RAW_TRUE_NAME_META = {
    // --- 【三国群雄】4 位历史人杰 ---
    h13_zhuge: {
      fakeName: '摇扇村夫',
      trueTitle: '卧龙·诸葛亮',
      factionLabel: '三国群雄 · 谋圣',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「不呼真名不显圣——汉丞相·卧龙诸葛亮，借东风！」',
      rivalShock: '卧槽？！你刚喊了啥名字？！一张 N 级村夫废画怎么炸出【三国】历史名将金光了？！'
    },
    h14_guanyu: {
      fakeName: '马弓步卒',
      trueTitle: '美髯公·关羽',
      factionLabel: '三国群雄 · 猛将',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「谁是杂兵——汉寿亭侯·关云长，拖刀斩！」',
      rivalShock: '青龙偃月刀气？！那张绿袍步卒废画竟是威震华夏的【三国】武圣关云长？！'
    },
    h27_zhaoyun: {
      fakeName: '白袍小将',
      trueTitle: '常山龙胆·赵云',
      factionLabel: '三国群雄 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「七进七出浑身是胆——常山赵子龙，破围！」',
      rivalShock: '银枪白马七进七出无损穿透？！那张白袍小卒竟是单骑救主的【三国】常山赵子龙？！'
    },
    h18_lvbu: {
      fakeName: '辕门戟客',
      trueTitle: '飞将·吕布',
      factionLabel: '三国群雄 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「人中吕布，方天画戟——飞将·吕布，横扫千军！」',
      rivalShock: '一戟横扫半座井盖还在席狂翻 ×1.68 倍？！这【三国】无双飞将比 PR 凶兽狠十倍！！'
    },

    // --- 【楚汉风云】4 位历史人杰 ---
    h28_zhangliang: {
      fakeName: '拾履书生',
      trueTitle: '谋圣·张良',
      factionLabel: '楚汉风云 · 谋圣',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「运筹帷幄决胜千里——留侯·张子房，落子！」',
      rivalShock: '桥下拾鞋的文弱书生，竟是运筹帷幄决胜千里的【楚汉】帝师谋圣张良？！'
    },
    h15_huo: {
      fakeName: '轻骑少年',
      trueTitle: '冠军侯·霍去病',
      factionLabel: '楚汉风云 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「匈奴未灭何以家为——冠军侯·霍去病，破阵！」',
      rivalShock: '闪电连穿全阵还疯狂回气？！十八岁封狼居胥的【汉家】少年战神霍去病？！'
    },
    h16_hanxin: {
      fakeName: '受辱布衣',
      trueTitle: '兵仙·韩信',
      factionLabel: '楚汉风云 · 谋圣',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「忍胯下之辱成国士无双——兵仙·韩信，背水一战！」',
      rivalShock: '背水列阵越战倍率越狂？！世人嘲笑的受辱布衣竟是多多益善的【楚汉】千古兵仙？！'
    },
    h17_xiangyu: {
      fakeName: '断戟伤卒',
      trueTitle: '西楚霸王·项羽',
      factionLabel: '楚汉风云 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王·项羽！」',
      rivalShock: '霸王扛鼎破釜沉舟！！这股压得全桌重甲兽抬不起头的【楚汉】无双煞气太可怕了！！'
    },

    // --- 【铁血军魂】4 位历史人杰 ---
    h29_mulan: {
      fakeName: '织布女郎',
      trueTitle: '巾帼将军·花木兰',
      factionLabel: '铁血军魂 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「万里赴戎机，关山度若飞——巾帼·花木兰！」',
      rivalShock: '当户织布的民女竟是替父从军、变招倍率暴增的【军魂】巾帼飞将花木兰？！'
    },
    h30_qinqiong: {
      fakeName: '卖马病客',
      trueTitle: '门神双锏·秦琼',
      factionLabel: '铁血军魂 · 猛将',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「金锏破甲雷霆万钧——护国公·秦叔宝！」',
      rivalShock: '双锏紫雷一砸整排厚卡全震翘了？！落魄卖马客竟是威镇山河的【军魂】门神秦叔宝？！'
    },
    h31_baiqi: {
      fakeName: '披麻戍卒',
      trueTitle: '武安人屠·白起',
      factionLabel: '铁血军魂 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「长平铁血百万伏尸——大秦武安君·白起！」',
      rivalShock: '掀卡越多连乘越恐怖！！披麻老卒竟是横扫六国战无不胜的【军魂】杀神武安君白起？！'
    },
    h32_yuefei: {
      fakeName: '刺字布衣',
      trueTitle: '武穆元帅·岳飞',
      factionLabel: '铁血军魂 · 奇袭',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「撼山易，撼岳家军难——武穆王·岳鹏举，还我河山！」',
      rivalShock: '精忠报国岳家军铁骑无视一切叠甲护卫！！同袍越多倍率越猛，这是【军魂】武穆王岳飞！！'
    },

    // --- 【传世灵宝】4 件神兵仙器 ---
    h19_chitu: {
      fakeName: '枣红瘦马',
      trueTitle: '传世神驹·胭脂赤兔',
      factionLabel: '三国群雄 · 灵宝',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「日行千里渡水登山——神驹·胭脂赤兔！」',
      rivalShock: '瘦马化作烈焰神驹归入【三国】阵营？！配关羽吕布在席直接狂翻 ×2.10 独立乘区？！'
    },
    h20_bajiao: {
      fakeName: '破叶草扇',
      trueTitle: '太阴奇宝·翠云芭蕉扇',
      factionLabel: '仙家百搭 · 灵宝',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「一扇熄火二扇生风——翠云山·芭蕉宝扇！」',
      rivalShock: '破草扇一挥全场卡边翘翻天，还能百搭顶高历史阵营羁绊人数？！'
    },
    h21_fenghuo: {
      fakeName: '生锈铁圈',
      trueTitle: '金霞灵宝·乾坤风火轮',
      factionLabel: '仙家百搭 · 灵宝',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「踏风生焰万里一瞬——乾坤·风火双轮！」',
      rivalShock: '生锈铁圈燃起万里火海，还在席百搭助阵 ×1.70 连乘？！'
    },
    h22_bagua: {
      fakeName: '冒烟破炉',
      trueTitle: '太上丹器·兜率八卦炉',
      factionLabel: '仙家百搭 · 灵宝',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「乾坤坎离炼尽真金——兜率宫·八卦炼丹炉！」',
      rivalShock: '破铜炉喷出六丁神火百搭入阵，全场火铁反应与独立乘区直接炸裂！！'
    },

    // --- 【华夏诸神】4 位唯一 ⑧SSR 国运真神（神佑大夏·百搭统领人间历史阵营） ---
    h23_wukong: {
      fakeName: '石缝瘦猴',
      trueTitle: '齐天大圣·孙悟空',
      factionLabel: '华夏诸神 · 神佑百搭',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「谁说大夏无神——花果山齐天大圣·孙悟空，踏碎凌霄！」',
      rivalShock: '金箍棒撑裂苍穹！！石缝瘦猴竟是百搭统领华夏万军的 ⑧SSR 齐天大圣？！'
    },
    h24_nezha: {
      fakeName: '莲藕肚兜童',
      trueTitle: '三坛海会大神·哪吒',
      factionLabel: '华夏诸神 · 神佑百搭',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「莲花化身焚尽黑潮——三坛海会大神·哪吒！」',
      rivalShock: '三头六臂红莲业火！！三岁孩童竟是神佑大夏、在席狂翻 ×2.10 的护国战神哪吒？！'
    },
    h25_yangjian: {
      fakeName: '三眼猎户',
      trueTitle: '二郎显圣真君·杨戬',
      factionLabel: '华夏诸神 · 神佑百搭',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「天眼开阖紫雷诛邪——清源妙道二郎显圣真君·杨戬！」',
      rivalShock: '额间天眼紫霄神雷劈碎神域！！二郎显圣真君统领人间名将杀疯了！！'
    },
    h26_xingtian: {
      fakeName: '无首持斧汉',
      trueTitle: '上古战神·刑天',
      factionLabel: '华夏诸神 · 神佑百搭',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「刑天舞干戚，猛志固常在——上古不屈战神·刑天！」',
      rivalShock: '断首犹舞干戚弑神！！+150底劲配 ×2.15 连乘，这是大夏上古洪荒战神刑天！！'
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

  /* ==================== 开局 45 秒快节奏第一幕：小卖部 4 句对话 + 慢撕第 1 包（5张凑满初始5席） ==================== */
  const OPENING_PRE_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '搓手!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '攒了一礼拜零花钱，总算够合买这包 5 张装《灵砂盲包》凑满 5 卡上阵席！快亲手撕开看手气！'
    }
  ];

  const OPENING_POST_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      sfxWord: '噗哈!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '哈哈哈 4 张山野兽卡倒能凑个兽群羁绊，可最后那张 N 级《摇扇村夫》连爪牙都没，纯凑数废画嘛！'
    },
    {
      speaker: '你（穿越者）',
      role: 'player',
      avatarIdx: -1,
      mood: 'shock',
      sfxWord: '瞳孔地震!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '（穿来这没华夏历史的平行世界三天……他们叫不出真名激活不了阵营，竟把卧龙·诸葛亮当散卡废画？！）'
    },
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '走着!',
      place: '梧桐老小区 · 旧井盖',
      text: '走，蹲井盖拍一把！记住喽：凑齐同阵营兄弟上阵能激活【阵营羁绊】——一掌下去整排兄弟挨个跳出来翻倍！'
    }
  ];

  // 根据第 1 包实际抽到的开山导师（支持二周目随机抽到诸葛亮/张良/花木兰）动态生成贴脸台词
  function getOpeningPostPackFrames(mentorCardId) {
    const meta = getTrueNameMeta(mentorCardId) || TRUE_NAME_META.h13_zhuge;
    return [
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'smug',
        sfxWord: '噗哈!',
        place: '梧桐老小区 · 沈婆婆小卖部',
        text: `哈哈哈 4 张凡兽倒能凑个兽群小羁绊，可最后这张 N 级《${meta.fakeName}》连盔甲都没，纯凑数古装废画嘛！`
      },
      {
        speaker: '你（穿越者）',
        role: 'player',
        avatarIdx: -1,
        mood: 'shock',
        sfxWord: '瞳孔地震!',
        place: '梧桐老小区 · 沈婆婆小卖部',
        text: `（穿来这没华夏历史的平行世界三天……他们叫不出真名激活不了华夏羁绊，竟把【${meta.trueTitle}】当散卡废画？！）`
      },
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'hype',
        sfxWord: '走着!',
        place: '梧桐老小区 · 旧井盖',
        text: '走，蹲井盖拍一把！记住喽：5 张上阵卡凑齐同阵营兄弟能激活【阵营羁绊】——一掌下去整排兄弟挨个跳出来翻倍！'
      }
    ];
  }

  /* ==================== 井盖首战 1-1 边聊边拍 3 步直白气泡教学（顺滑点破阵营羁绊连跳） ==================== */
  const BATTLE_TUTORIAL_BUBBLES = {
    1: {
      step: 1,
      tag: '教学 1/3 · 翘边×兽群连跳',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '按住下半屏拉线瞄翘边灌风！看你底栏 4 张凡兽激活了羁绊，拍下去整排兄弟会从左到右叮叮叮跳分！'
    },
    2: {
      step: 2,
      tag: '教学 2/3 · 唤出华夏真名',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '轮到我 ②R 重甲铁熊压场！点底栏那张不合群的 N 级《摇扇村夫》试试——看能不能给我挠痒痒！'
    },
    '2_after': {
      step: 2,
      tag: '真名显圣 · 阵营觉醒',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'shock',
      text: '卧槽？！假标炸成【三国·诸葛亮】了？！凑齐同阵营兄弟上阵能激活【阵营羁绊】——一掌下去整排兄弟挨个跳出来翻倍！快拍过来！'
    },
    3: {
      step: 3,
      tag: '教学 3/3 · 10秒猎人5卡轮转',
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      text: '气势已满 6/6！点击右下【★10秒猎人!】——不扣拍数、5 张上阵卡全阵营顺时针轮转狂轰清台！'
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
      pre: [],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', sfxWord: '切磋!', text: '哥！你凑齐 5 席华夏阵营大羁绊没？我给铁熊多垫了硬壳，再痛快拍一局！' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '啪嗒!', text: '冰棍都吓掉了！去沈婆婆柜台买【老院珍藏包】和【兵书策论】凑三国/楚汉/军魂兄弟吧——糟了，石头堵三号楼抢卡了！' }
      ]
    },

    n1_shitou: {
      nodeId: 'n1_shitou',
      act: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '梧桐老小区 · 三号楼树荫',
      pre: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '堵门!', text: '站住！听说你拿张古装怪卡把阿满炸懵了？亮出来，赢不了我两层厚龟铁熊阵就把怪卡留下！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '冷笑', text: '抢到我头上来了？看我 5 席兄弟加顶栏信物双排连跳，一掌轰散你的蛮兽厚壳！' }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', sfxWord: '约拍!', text: '老大！我新摆了一套三号楼厚甲阵，拿你的阵营连跳帮我验验硬度！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '服了!', text: '底栏兄弟跳完顶栏信物接着翻倍？！大哥我服了！大姐头夏燃已在傍晚篮球场挂红帖等你了！' }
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
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '应战!', text: '痛快！正好拿读过兵书升级的华夏阵营羁绊，替老院开开眼！' }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '热身!', text: '咱老院总瓢把子回篮球场巡场？来，再过两招！' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '轰鸣!', text: '整排华夏名将挨个跳出来加倍，这羁绊掌风太燃了！！全院听令——以后他就是梧桐老小区头号老大！' }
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
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '护短!', text: '欺负我老院小孩？把抢走的卡擦干净，三拍之内让你见识华夏名将同袍合击！' }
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
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '火漆函', text: '老夫鉴卡三十年，绝不信几张无字古装人像凑一排能压过白银凶兽！过我双水池紫电龙阵验真章！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '亮卡!', text: '世人只识独狼蛮兽，不识三国鼎立、楚汉争雄与铁血军魂——把放大镜握稳了！' }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'hype', sfxWord: '请教!', text: '小友快请！再让老夫观摩一局华夏阵营大羁绊的破阵神韵！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '手抖!!', text: '放大镜都捏不住了……五席将星彼此呼应连乘翻倍，大夏图鉴错把千古军阵当散装废纸三十年啊！' }
      ]
    },

    n2_luzheng: {
      nodeId: 'n2_luzheng',
      act: 2,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤老街区 · 少年宫圆顶擂',
      pre: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '请柬!', text: '少年宫四百看台座无虚席！赢下我这水油双阵眼，青藤街出征省赛席位归你，再赠你一匣百搭传世奇物！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '夺席!', text: '多谢陆馆主厚礼——省赛席位与【馆主奇物匣】，今晚我一并收下！' }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '主擂!', text: '青藤代表回少年宫热身？四百观众随时为你喝彩！' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '拜服!', text: '好一个华夏将星连环阵！走，夜市撸串庆功，我亲手把【馆主奇物匣】交给你补齐灵宝百搭席位！' }
      ]
    },

    n3_zhouhuang: {
      nodeId: 'n3_zhouhuang',
      act: 3,
      rival: '周煌',
      avatarIdx: 6,
      place: '江城省市赛馆 · 省城世家卡盟',
      pre: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '甩支票!', text: '老街区来的穷鬼，五百块卖你那几张古装卡给我当垫脚石！不卖？看我满配四张『④PR 黄金战狮』碾碎你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '将星怒!', text: '拿四头畜生跟华夏满编军阵比排面？扶稳你的金丝眼镜，双排连乘一掌给你拍成渣！' }
      ],
      preRematch: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '护眼镜!', text: '你、你别冲脸拍！我新换的黄金战狮阵再跟你拼一把！' }
      ],
      post: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '咔嚓碎镜!!', text: '我的金丝眼镜！！不可能！五张古装人杰配传世信物叮叮叮跳完，怎么一掌轰出几万伤害？！' }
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
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '全收!', text: '正好差笔钱买齐省赛黑金包与高阶兵书把主羁绊升满，你的盘口我吃定了！' }
      ],
      preRematch: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'hype', sfxWord: '开盘!', text: '地下黑金盘口已开，省赛冠军再来炸一把十万级双排连跳？' }
      ],
      post: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '爆盘!', text: '高阶兵书羁绊配右排玉玺连乘直接轰穿盘口上限！这笔巨额赏金归你，明天去万人省体夺冠吧！' }
      ]
    },

    n3_qinyue: {
      nodeId: 'n3_qinyue',
      act: 3,
      rival: '秦岳',
      avatarIdx: 7,
      place: '江城省市赛馆 · 万人省体总擂',
      pre: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '擎国旗!', text: '两万八千人聚光灯已亮！外域神明在国运天擂压得大夏喘不过气——用你的华夏千古军阵击败我，扛起大夏国运旗！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '登顶!', text: '今日先以华夏满编将星登顶人间总冠军——大夏国运战旗，交给我来扛！' }
      ],
      preRematch: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '敬礼!', text: '国运主将回省体馆陪练？省队全员起立迎战！' }
      ],
      post: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '交旗!!', text: '人间赛场你已彻底无敌！接好这面大夏国运出征旗——明日登云端天擂，迎战万国诸神！' }
      ]
    },

    n4_yamata: {
      nodeId: 'n4_yamata',
      act: 4,
      rival: '八岐神使',
      avatarIdx: 9,
      place: '云端国运天擂 · 东瀛黑潮神擂',
      pre: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '神威!', text: '大夏竟派个拍凡人古装武将的小鬼登天擂？在八岐妖神面前，凡人军阵皆如蝼蚁！' }
      ],
      preRematch: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '战栗!', text: '又是神佑大夏的真神百搭连乘大阵……八岐黑潮全力戒备！' }
      ],
      post: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '神崩!!', text: '真神统领人间名将双排连乘一掌秒灭八首妖魂？！6,200 万全球直播亲眼目睹大夏真神复苏了！！' }
      ]
    },

    n4_anubis: {
      nodeId: 'n4_anubis',
      act: 4,
      rival: '冥神祭司',
      avatarIdx: 9,
      place: '云端国运天擂 · 沙漠方尖神擂',
      pre: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '冥威!', text: '东瀛蛇妖不堪一击罢了！在我的 210 万黄金方尖三叠冥神阵前，东方神明也得俯首！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '焚天!', text: '神佑大夏人神合阵，五席真神名将连乘而起——区区沙塔一掌轰平！' }
      ],
      preRematch: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'cool', sfxWord: '肃立!', text: '东方护国神主驾临，黄金方尖神阵愿再领神威！' }
      ],
      post: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '崩塌!!', text: '黄金方尖塔连同冥域法则一并被双排连乘炸碎……苍穹之巅只剩最后一位雷霆主神了！' }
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
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '定国运!!', text: '今日以齐天大圣、哪吒、杨戬、刑天百搭统领华夏千古人杰——一掌轰穿苍穹，定大夏百年国运无双！！' }
      ],
      preRematch: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'hype', sfxWord: '巅峰战!', text: '大夏护国神主！再来苍穹之巅刷新你的千万级连乘神掌纪录吧！' }
      ],
      post: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '苍穹贯破!!', text: '万神雷域彻底粉碎……从今往后百年，万国诸神见大夏真名与神州羁绊无不退避三舍！！' }
      ]
    }
  };

  /* ==================== 第四幕 4-1 开场最高潮：【大夏国运神匣】唯一 SSR 神佑大夏百搭觉醒剧本 ==================== */
  const DESTINY_PRE_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '神威压制!!',
      place: '云端国运天擂 · 6,200万全球直播',
      text: '哈哈哈大夏无人了吗？！竟派个只会凑凡人历史武将的小鬼登天擂！你们大夏根本没有远古真神统御军阵！'
    },
    {
      speaker: '秦岳（国运总署）',
      role: 'rival',
      avatarIdx: 7,
      mood: 'shock',
      sfxWord: '呈神匣!',
      place: '云端国运天擂 · 大夏席位',
      text: '异域神威压制下纯凡人军阵难以破防……少年，当场开启这座尘封三十年无人能唤响的【第6包·大夏国运神匣】吧！'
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
      text: '噗哈哈哈全球快看大夏神匣开了啥——《石缝瘦猴》《莲藕肚兜童》《三眼猎户》《无首持斧汉》？！连阵营都凑不齐的滑稽废画！'
    },
    {
      speaker: '你（踏碎擂砖）',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      sfxWord: '神佑大夏!!',
      place: '云端国运天擂 · 6,200万全球直播',
      text: '井蛙安知【神佑大夏：真神百搭统领人间历史阵营】——齐天大圣·孙悟空、哪吒、杨戬、刑天归位，携华夏千古将星踏碎凌霄！！'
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
        '阿满和石头蹲在篮球场边替你数着零花钱，全院小孩围着看你 5 席上阵卡流淌的阵营羁绊金芒。',
        '夏燃一口喝干半瓶汽水，把沉甸甸的【磁石扳手】抛进你怀里：「扣角撬边永久 +5°！顺便去小卖部旁撬开院里生锈重铁井盖领赏钱买珍藏包和兵书！明天去青藤老街区闯大场子！」'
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
        '小豆豆举着烤肉串满桌炫耀老大替他夺回的卡，白砚捧着茶杯不住感叹三国、楚汉与军魂将星同席连乘的惊世威势。',
        '陆峥郑重推过一只紫檀木盒与闪着电弧的裁刀：「这是【第4包·馆主奇物匣】（内含可百搭凑齐满编羁绊的传世灵宝！）与【紫电裁卡刀】——当场拆开奇物匣，跨江去省赛扬威！」'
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
        '沈婆婆笑眯眯拍拍你的书包：「吃饱热汤圆再上云端天擂！明天开启国运神匣唤出咱大夏真神，真神百搭统领你手里的千古名将，一掌把洋神仙轰穿！」'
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
      '限购 1 包的珍藏包会优先顺着你手头的华夏阵营出同袍兄弟，极好凑齐 3~5 人大羁绊！',
      '柜台新到了【兵书策论】！不用占槽位，买下当场永久提升阵营羁绊 Lv 等级与起手底分倍率！',
      '每拍结算先看底栏 5 兄弟跳分，再看竹盘 5 槽信物左加右乘——排顺了伤害翻几十倍！'
    ],
    sold_out: [
      '盖了「已珍藏售罄」红章的包可没第二袋啦，多买两卷兵书策论把你的主阵营升上 Lv.3+！',
      '包拆完了就挑挑阵营传世信物和兵书策论，左边摆 +加倍率信物，右边摆 ×独立乘信物！'
    ],
    unawakened: [
      '哟，你刚拆出来的古装人像卡在发烫呢！快唤出真名，未觉醒前可没法激活华夏阵营羁绊！',
      '世人不识货贴了假 N 标，你喊出真名撕掉假标，它立马归入三国/楚汉/军魂大羁绊！'
    ],
    secret_ready: [
      '拿到磁石扳手或紫电裁卡刀啦？快点上面金按钮，撬老院铁井盖、开婆婆的老铁箱白拿宝贝！'
    ],
    broke: [
      '兜里零花钱还差一点？看看地图顶栏彩池揣兜没，或者去井盖赢两把豪赌！'
    ],
    act4: [
      '全球六千两百万人都在看直播呢！⑧SSR 真神能百搭顶满你的历史阵营，快去轰穿天擂！'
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
      tag: '高珍惜灵砂 & 兵书柜台',
      text
    };
  }

  /* ==================== 井盖顶缘实时围观/全球直播弹幕池 ==================== */
  const CROWD_CHEERS = {
    true_name: [
      '卧槽假标当场炸碎！！真名一出直接点亮华夏阵营大羁绊！！',
      '谁说这是凑数散卡？！唤出真名瞬间顶栏牌型徽章直接升级发光了！！',
      '不呼真名不显圣！！全天下只有他能凑齐这套千古名将同袍大阵！！'
    ],
    bond_chain: [
      '叮叮叮叮！！底栏 5 兄弟跳完顶栏 5 信物接着翻倍，这跳表爽麻了！！',
      '卧槽在席的吕布/项羽/白起全跳起来给独立连乘！！分数直接炸上天了！！',
      '阵营+定位双羁绊全亮！！这就是华夏将星满堂的恐怖统治力吗？！'
    ],
    scroll_up: [
      '兵书策论生效！！主阵营羁绊等级飙升，起手底分倍率永久暴涨！！'
    ],
    hunter: [
      '10秒猎人时刻开启！！5 张上阵卡全阵营顺时针轮转狂轰，残影都看不清了！！',
      '免蓄力极速连拍！！5 席将星轮番砸盘，对面血条像瀑布一样狂泻！！',
      '真神名将配传世信物极速连跳！！这掌速简直是人形核弹！！'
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
      '一掌连掀多张！底栏兄弟和顶栏信物从左到右疯狂连乘跳表！',
      '旋风横扫整座井盖，双排叮叮叮音调飙上高八度了！'
    ],
    act4_live: [
      '【全球直播 6200万在线】神佑大夏！！⑧SSR 真神百搭顶满 5 人历史大羁绊降维打击！！',
      '【大夏直播间】泪目！！大圣哪吒统领三国楚汉军魂名将同席连乘，杀疯了！！',
      '【外网热搜第一】大夏这双排 10 连跳到底什么神仙构筑？一掌几百万伤害太离谱了！'
    ],
    default: [
      '双排从左到右跳表太解压了！这一拍总伤直接爆表！',
      '好犀利的阵营特技破防！厚卡覆膜卡全被一锅端了！'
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
      frames: frames.map((f) => ({ ...f }))
    };
  }

  function getPostScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const clearedCount = state?.winCounts?.[nodeId] || 0;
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
        { author: '大夏国运直播间', tag: '6200万热议', likes: 98400, hot: true, text: `神佑大夏 5 席双排连乘狂轰 ${dmgTxt} 神伤！！真神统领千古人杰响彻苍穹！` }
      ];
    }
    if (nodeId === 'n3_zhouhuang') {
      return [
        { author: '省赛前排观众', tag: '打脸名场面', likes: 4620, hot: true, text: `周煌四头 PR 黄金战狮被 5 席华夏名将双排连乘一掌轰飞，金丝眼镜碎了一地！` }
      ];
    }
    if (nodeId === 'n2_baiyan') {
      return [
        { author: '文具街摊主', tag: '活久见', likes: 1280, hot: true, text: `首席鉴卡师白砚手抖摔了放大镜，原来五席古画凑齐阵营羁绊竟能连环翻倍！` }
      ];
    }
    return [
      { author: act >= 2 ? '青藤街牌友群' : '老院二楼发小', tag: meta.grade === 'S+' ? 'S+神掌' : '现场热评', likes: act * 180 + 88, hot: true, text: `5 兄弟助阵接 5 槽信物连乘单掌轰出 ${dmgTxt} 伤害！这华夏羁绊太上头了！` }
    ];
  }

  function getStreetChatter(state) {
    const act = state?.act || 1;
    if (state?.pot?.streak >= 2) {
      const m = host.V4World?.formatMoney ? host.V4World.formatMoney(state.pot.mao) : `${state.pot.mao}毛`;
      return `连胜彩池已滚至 ×${state.pot.mult.toFixed(1)}（${m}）！随时点顶栏【揣兜】买珍藏包与兵书策论！`;
    }
    if (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) {
      return '提示：已获【磁石扳手】！快去小卖部撬开老院生锈重铁井盖领 1元5毛 与烫金奖章！';
    }
    if (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox) {
      return '提示：已获【紫电裁卡刀】！快去小卖部切开柜台老铁箱白拿稀有右排×乘传世信物！';
    }
    if (act === 1) return '院口热议：「5 张上阵卡凑齐三国/楚汉/军魂同阵营兄弟，一掌下去整排挨个跳出来翻倍！」';
    if (act === 2) return '青藤街疯传：「沈婆婆柜台的【兵书策论】能永久升级阵营羁绊等级，越升起手倍率越猛！」';
    if (act === 3) return '省赛头条：「传国玉玺角配 Lv.4+ 满编华夏大羁绊，双排叮叮叮一掌直接破十万伤！」';
    return '全球 6,200 万直播刷屏：「神佑大夏！⑧SSR 华夏真神百搭统领人间历史阵营，横扫天擂！！」';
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
    getOpeningPostPackFrames,
    getInterludeById,
    getAuntShenLine,
    getCrowdCheer,
    getPreScene,
    getPostScene,
    getHotComments,
    getStreetChatter
  };
})(globalThis);
