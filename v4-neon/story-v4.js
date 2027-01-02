/* 《这卡我炸定了》v8.0.0 · 万古真名 · 梧桐拟音
 * 沉浸叙事与全流程活人台词剧本：
 * - 放学后老院小卖部合拆首包 & 井盖三步发小口语指点
 * - 二十张华夏蒙尘古画真名显圣与对手鲜活反应
 * - 四幕十二战烟火交锋（首战精炼有细节，复战老熟人一句寒暄）
 * - 三段老街坊烟火幕间、沈婆婆杂货铺暖心唠嗑、围观与天幕弹幕池
 * - 终章大结局《万古真名 · 荣归梧桐院》（FINALE_EPILOGUE）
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

  /* ==================== 20 张「不呼真名不显圣」华夏蒙尘古画真名觉醒与对手反应 ==================== */
  const RAW_TRUE_NAME_META = {
    // --- 【三国群雄】4 位历史人杰 ---
    h13_zhuge: {
      fakeName: '摇扇村夫',
      trueTitle: '卧龙·诸葛亮',
      factionLabel: '三国群雄 · 谋圣',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「草庐之中自有擎天手——汉丞相·诸葛孔明，借东风！」',
      rivalShock: '等会儿？！你刚念了谁的名字？那张摇扇子的村夫破画，怎么卷起满场狂风金光了？！'
    },
    h14_guanyu: {
      fakeName: '马弓步卒',
      trueTitle: '美髯公·关羽',
      factionLabel: '三国群雄 · 猛将',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「谁敢言汉家无大将——汉寿亭侯·关云长，刀来！」',
      rivalShock: '绿袍步卒手里藏着青龙偃月刀？！这一刀劈下来，连铸铁井盖都在嗡嗡发颤！'
    },
    h27_zhaoyun: {
      fakeName: '白袍小将',
      trueTitle: '常山龙胆·赵云',
      factionLabel: '三国群雄 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「百万军中七进七出——常山赵子龙，破围！」',
      rivalShock: '一道银枪白影把前后两排全挑翻了？！那张无名白袍小卒，竟是单骑救主的猛将？！'
    },
    h18_lvbu: {
      fakeName: '辕门戟客',
      trueTitle: '飞将·吕布',
      factionLabel: '三国群雄 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「人中吕布，方天画戟——无双飞将·吕奉先！」',
      rivalShock: '一戟横扫半张石台，连旁边的同朝武将都跟着杀气暴涨？！这凶威比压箱金狮卡狠十倍！'
    },

    // --- 【楚汉风云】4 位历史人杰 ---
    h28_zhangliang: {
      fakeName: '拾履书生',
      trueTitle: '谋圣·张良',
      factionLabel: '楚汉风云 · 谋圣',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「运筹帷幄，决胜千里——留侯·张子房，落子！」',
      rivalShock: '桥底下捡鞋的文弱书生，揭去灰标竟是定鼎天下的帝师谋圣？！'
    },
    h15_huo: {
      fakeName: '轻骑少年',
      trueTitle: '冠军侯·霍去病',
      factionLabel: '楚汉风云 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「匈奴未灭，何以家为——大汉冠军侯·霍去病！」',
      rivalShock: '快得连影子都抓不住！十八岁封狼居胥的少年将军，一骑就把我整排重防凿穿了？！'
    },
    h16_hanxin: {
      fakeName: '受辱布衣',
      trueTitle: '兵仙·韩信',
      factionLabel: '楚汉风云 · 谋圣',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「忍一时胯下辱，统百万天兵——国士无双·韩信，背水列阵！」',
      rivalShock: '越打越凶、点兵多多益善？！街边受辱的布衣废画，竟是统御万军的千古兵仙？！'
    },
    h17_xiangyu: {
      fakeName: '断戟伤卒',
      trueTitle: '西楚霸王·项羽',
      factionLabel: '楚汉风云 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「那不是印刷重影，是霸王重瞳——西楚霸王·项羽！」',
      rivalShock: '破釜沉舟、力拔山兮！！这股霸王煞气一压下来，我满桌硬壳兽卡连边角都在发抖！'
    },

    // --- 【铁血军魂】4 位历史人杰 ---
    h29_mulan: {
      fakeName: '织布女郎',
      trueTitle: '巾帼将军·花木兰',
      factionLabel: '铁血军魂 · 奇袭',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「万里赴戎机，关山度若飞——巾帼将军·花木兰！」',
      rivalShock: '木机前的织布姑娘披甲提枪了？！变招快得像朔风割脸，根本防不住！'
    },
    h30_qinqiong: {
      fakeName: '卖马病客',
      trueTitle: '门神双锏·秦琼',
      factionLabel: '铁血军魂 · 猛将',
      gradeTag: '⑤HR 历史名将',
      trueCallQuote: '「金锏荡寇，雷霆镇宅——护国公·秦叔宝！」',
      rivalShock: '双锏砸落一声闷雷，整排厚铁卡全震翘了边！客栈卖马的病汉子竟是威镇山河的门神？！'
    },
    h31_baiqi: {
      fakeName: '披麻戍卒',
      trueTitle: '武安人屠·白起',
      factionLabel: '铁血军魂 · 猛将',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「秦风凛冽，六国尽伏——大秦武安君·白起！」',
      rivalShock: '每掀翻一张卡，他身上的铁血煞气就重一分！这披麻老卒竟是横扫六国的秦军杀神？！'
    },
    h32_yuefei: {
      fakeName: '刺字布衣',
      trueTitle: '武穆元帅·岳飞',
      factionLabel: '铁血军魂 · 奇袭',
      gradeTag: '⑥UR 千古无双',
      trueCallQuote: '「撼山易，撼岳家军难——武穆元帅·岳鹏举，还我河山！」',
      rivalShock: '背上刺着精忠报国！岳家铁骑一冲锋，同袍将士齐声呼应，再厚的重甲也拦不住！'
    },

    // --- 【传世灵宝】4 件神兵仙器 ---
    h19_chitu: {
      fakeName: '枣红瘦马',
      trueTitle: '传世神驹·胭脂赤兔',
      factionLabel: '三国群雄 · 灵宝',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「日行千里，渡水登山——无双神驹·胭脂赤兔！」',
      rivalShock: '干瘦老马踏出漫天烈焰？！认得三国猛将为主，人马合一这掌风差点把石台掀翻！'
    },
    h20_bajiao: {
      fakeName: '破叶草扇',
      trueTitle: '太阴奇宝·翠云芭蕉扇',
      factionLabel: '仙家奇宝 · 跨朝助阵',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「一扇熄火，二扇生风——翠云山·太阴芭蕉扇！」',
      rivalShock: '破蒲扇一挥平地起飓风，满桌卡边全吹翘了，连历朝名将都能借着仙风合阵？！'
    },
    h21_fenghuo: {
      fakeName: '生锈铁圈',
      trueTitle: '金霞灵宝·乾坤风火轮',
      factionLabel: '仙家奇宝 · 跨朝助阵',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「踏风生焰，万里一瞬——金霞洞·乾坤风火轮！」',
      rivalShock: '两只锈铁圈燃起滔天真火！仙家宝器入阵开道，整队将士的声势直接翻了一番！'
    },
    h22_bagua: {
      fakeName: '冒烟破炉',
      trueTitle: '太上丹器·兜率八卦炉',
      factionLabel: '仙家奇宝 · 跨朝助阵',
      gradeTag: '⑦MR 传世灵宝',
      trueCallQuote: '「乾坤坎离，炼尽真金——兜率宫·太上八卦炉！」',
      rivalShock: '破铜炉里喷出六丁神火！满场火借铁势轰然炸开，这哪是废铜，分明是神仙丹炉！'
    },

    // --- 【华夏诸神】4 位国运真神 ---
    h23_wukong: {
      fakeName: '石缝瘦猴',
      trueTitle: '齐天大圣·孙悟空',
      factionLabel: '华夏诸神 · 神佑大夏',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「谁敢言大夏无神——花果山齐天大圣·孙悟空，踏碎凌霄！」',
      rivalShock: '如意金箍棒撑裂了漫天黑云！！石缝里的瘦猴竟是大夏远古神明，连历朝名将都齐声应和？！'
    },
    h24_nezha: {
      fakeName: '莲藕肚兜童',
      trueTitle: '三坛海会大神·哪吒',
      factionLabel: '华夏诸神 · 神佑大夏',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「莲花化身，焚尽妖氛——三坛海会大神·哪吒！」',
      rivalShock: '三头六臂、红莲业火焚天！！穿肚兜的孩童竟是大夏护国少年神明，人神合阵杀疯了！'
    },
    h25_yangjian: {
      fakeName: '三眼猎户',
      trueTitle: '二郎显圣真君·杨戬',
      factionLabel: '华夏诸神 · 神佑大夏',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「天眼开阖，紫雷诛邪——清源妙道二郎显圣真君·杨戬！」',
      rivalShock: '额间天眼一道紫雷劈裂苍穹！！山野猎户竟是显圣真君，统御千古名将势不可挡！'
    },
    h26_xingtian: {
      fakeName: '无首持斧汉',
      trueTitle: '上古战神·刑天',
      factionLabel: '华夏诸神 · 神佑大夏',
      gradeTag: '⑧SSR 国运真神',
      trueCallQuote: '「刑天舞干戚，猛志固常在——大夏上古战神·刑天！」',
      rivalShock: '断首犹握巨斧战盾伐天！！这股上古洪荒的不屈战意，压得满天异域神明都在战栗！'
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

  /* ==================== 开局放学后：趴玻璃柜台合拆第 1 包 ==================== */
  const OPENING_PRE_PACK = [
    {
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'hype',
      sfxWord: '叮当!',
      place: '梧桐老小区 · 沈婆婆小卖部',
      text: '放学铃一响我就冲过来了！咱俩攥了一礼拜汗津津的钢镚，总算凑够这包《灵砂盲包》，快撕开看手气！'
    }
  ];

  const MENTOR_RECOGNITION_LINES = {
    h13_zhuge: '（穿来这世界三天，我第一次看呆了——羽扇纶巾草庐观星，世人竟把【卧龙·诸葛亮】当无名村夫？！）',
    h28_zhangliang: '（穿来这世界三天，我第一次看呆了——圯桥拾履袖藏兵书，世人竟把【谋圣·张良】当落魄书生？！）',
    h29_mulan: '（穿来这世界三天，我第一次看呆了——停机织布替父从军，世人竟把【巾帼·花木兰】当寻常民女？！）'
  };

  // 根据第 1 包实际抽到的开山名将（支持二周目随机抽到诸葛亮/张良/花木兰）动态生成贴脸台词
  function getOpeningPostPackFrames(mentorCardId) {
    const id = mentorCardId && TRUE_NAME_META[mentorCardId] ? mentorCardId : 'h13_zhuge';
    const meta = TRUE_NAME_META[id];
    const shockText = MENTOR_RECOGNITION_LINES[id] ||
      `（穿来这断了古史的世界三天，我第一次看呆了——世人竟把青史留名的【${meta.trueTitle}】当无名废画？！）`;
    return [
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'smug',
        sfxWord: '噗哈!',
        place: '梧桐老小区 · 沈婆婆小卖部',
        text: `四张山野小兽倒是一窝的，可最后这张《${meta.fakeName}》连爪子都没长，怕是印歪的凑数废画吧！`
      },
      {
        speaker: '你',
        role: 'player',
        avatarIdx: -1,
        mood: 'shock',
        sfxWord: '心头剧震!',
        place: '梧桐老小区 · 沈婆婆小卖部',
        text: shockText
      },
      {
        speaker: '阿满',
        role: 'rival',
        avatarIdx: 0,
        mood: 'hype',
        sfxWord: '走喽!',
        place: '梧桐老小区 · 旧井盖',
        text: '走，趁路灯没亮蹲井盖拍一局！咱院拍卡讲抱团借劲，一家的弟兄摆成排，一掌拍下挨个跟着使劲！'
      }
    ];
  }

  const OPENING_POST_PACK = getOpeningPostPackFrames('h13_zhuge');

  /* ==================== 井盖首战 1-1 边拍边聊 3 步微气泡（每句严格 ≤36 字） ==================== */
  const BATTLE_TUTORIAL_BUBBLES = {
    1: {
      step: 1,
      tag: '初试手 · 瞄准翘边',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '按住下面拉线瞄准翘边，松手灌风！四只小兽抱了团，一拍挨个蹦出来加劲！'
    },
    2: {
      step: 2,
      tag: '换张卡 · 唤出真名',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      text: '看我铁甲熊压场！点手牌里那张发烫的古装废画试试，看能不能给我挠痒痒？'
    },
    '2_after': {
      step: 2,
      tag: '真名显圣 · 气脉初开',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'shock',
      text: '我的妈呀，废画炸出金光了？！凑齐同朝人马抱团借劲更猛，快一掌拍过来！'
    },
    3: {
      step: 3,
      tag: '乘胜追击 · 猎人时刻',
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      text: '劲头攒满了！点右下【猎人】——不费拍数，整排手牌轮番上阵一口气清台！'
    }
  };
  BATTLE_TUTORIAL_BUBBLES.step1 = BATTLE_TUTORIAL_BUBBLES[1];
  BATTLE_TUTORIAL_BUBBLES.step2_mock = BATTLE_TUTORIAL_BUBBLES[2];
  BATTLE_TUTORIAL_BUBBLES.step2_shock = BATTLE_TUTORIAL_BUBBLES['2_after'];
  BATTLE_TUTORIAL_BUBBLES.step3_hunter = BATTLE_TUTORIAL_BUBBLES[3];

  /* ==================== 四幕 12 战烟火交锋剧本（复战自动切 1 句老熟人寒暄） ==================== */
  const SCENES = {
    n1_aman: {
      nodeId: 'n1_aman',
      act: 1,
      rival: '阿满',
      avatarIdx: 0,
      place: '梧桐老小区 · 旧井盖',
      pre: [],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', sfxWord: '招手!', text: '哥！冰棍我刚咬完，井盖上新摆了一摞硬壳卡，咱俩再痛快过两招？' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '啪嗒!', text: '冰棍都吓掉井盖边了！快去沈婆婆那儿淘老古画和旧兵书——糟了，石头抱字典堵三号楼了！' }
      ]
    },

    n1_shitou: {
      nodeId: 'n1_shitou',
      act: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '梧桐老小区 · 三号楼树荫',
      pre: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '拍字典!', text: '我拿新华字典压了一宿的厚铁卡，连条风缝都摸不着！赢不了我，把你那张发光的古画留下！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '挽袖', text: '字典压得平卡边，可压不住我手里的同朝猛将与老物件——挪开手，看好了！' }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', sfxWord: '搬字典', text: '老大！我这次换了两本厚词典压边，在树荫下等你半天了，帮我试试硬不硬！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '服气!', text: '字典压严实的硬壳都被震翻了……大哥我服！快去篮球场，大姐头夏燃画好白粉笔线等你呢！' }
      ]
    },

    n1_xiaran: {
      nodeId: 'n1_xiaran',
      act: 1,
      rival: '夏燃',
      avatarIdx: 2,
      place: '梧桐老小区 · 傍晚篮球场',
      pre: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '吹哨!', text: '六栋楼窗户都在喊回家吃饭，球场边愣是没一个小孩肯走！接住我这阵风狼，院里头把交椅归你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '上前!', text: '趁家里饭菜还没凉，几拍定输赢——今天就让全院瞧瞧古画里真将相的威风！' }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '抛球!', text: '场上的粉笔线还没被雨水冲掉呢，咱院的新老大，来陪我热热身？' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '喝彩!', text: '楼上喊第三遍吃饭了，可这一掌看得真痛快！从今往后，梧桐老院头号牌手就是你！' }
      ]
    },

    n2_feizai: {
      nodeId: 'n2_feizai',
      act: 2,
      rival: '飞仔',
      avatarIdx: 4,
      place: '青藤老街区 · 实验小学后巷',
      pre: [
        { speaker: '小豆豆', role: 'crowd', avatarIdx: 0, mood: 'shock', sfxWord: '拽衣角', text: '哥你可算来了！后巷飞仔抢了咱院弟弟们攒零钱买的卡，连卡角都给踩脏了！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', sfxWord: '晃卡盒', text: '老院来的土小子还敢跨街护短？我这四角散阵隔着十万八千里，拍不翻就把你的卡盒也留下！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '沉声!', text: '把抢来的卡一张张擦干净摆好——欺负我们院小孩，三拍之内让你连本带利吐出来！' }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', sfxWord: '赔笑', text: '大哥路过后巷？小弟刚把石板擦干净摆好四角靶子，陪您练练飞卡手劲！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', sfxWord: '双手奉还', text: '大哥别拍了，卡我全拿袖子擦净还给小豆豆了！文具街白砚老先生刚托人给您递了火漆请帖！' }
      ]
    },

    n2_baiyan: {
      nodeId: 'n2_baiyan',
      act: 2,
      rival: '白砚',
      avatarIdx: 5,
      place: '青藤老街区 · 文具街鉴卡铺',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '推镜片', text: '老夫掌眼三十年，从没听过无字古装废画能压过银纹猛兽。把卡摆上楠木台，让老夫验个真假！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '落卡', text: '世人只认独狼凶兽，却不知千年前将相列阵的气脉——白老先生，放大镜可拿稳了。' }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'hype', sfxWord: '沏热茶', text: '小友来得正好！老夫刚翻出半卷残破古谱，快再拍一局让我细看那道将相气脉！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '镜片起雾', text: '手抖得放大镜都起雾了……同朝将相气脉相连，当年竟有人把整部失传将相谱拆散了当废画卖啊！' }
      ]
    },

    n2_luzheng: {
      nodeId: 'n2_luzheng',
      act: 2,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤老街区 · 少年宫圆顶擂',
      pre: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '亮灯!', text: '少年宫四百看台全坐满了，大记分牌上你的卡名还留着空白——赢下我，亲自把真名填上去！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '执卡!', text: '那行空白留得正好——等这一掌落下，全场都会记住他们的名字与梧桐老院！' }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '拱手!', text: '看台上的记分牌一直留着你的名字，趁闭馆前，咱俩在圆顶擂再切磋一局？' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', sfxWord: '亮牌!', text: '记分牌空白处彻底亮了！走，天桥夜市吃烤串去，我把压馆的紫檀奇物匣亲手交给你！' }
      ]
    },

    n3_zhouhuang: {
      nodeId: 'n3_zhouhuang',
      act: 3,
      rival: '周煌',
      avatarIdx: 6,
      place: '江城省市赛馆 · 省城世家卡盟',
      pre: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '弹支票', text: '老街区爬上来的穷小子，五百块把你那几张破人物画卖给我垫桌脚！不卖？四头黄金战狮碾碎你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'angry', sfxWord: '冷眸!', text: '支票收回去擦眼吧——拿四头畜生拦千古名将的路，扶好你的金丝眼镜！' }
      ],
      preRematch: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '按镜框', text: '你、你别冲着脸扇风！我刚重金收来的新狮王阵，今天非找回场子不可！' }
      ],
      post: [
        { speaker: '周煌', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '咔嚓裂纹!', text: '金丝眼镜都震裂了……几张旧古画配老物件一环扣一环翻上去，怎么一掌把我的黄金狮阵全掀飞了？！' }
      ]
    },

    n3_yexiao: {
      nodeId: 'n3_yexiao',
      act: 3,
      rival: '夜枭',
      avatarIdx: 3,
      place: '江城省市赛馆 · 地下黑金改装擂',
      pre: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'cool', sfxWord: '推筹码', text: '省决赛前夜敢下暗庄？桌上筹码全押我这副火雷改装阵，输了你可连明早进场馆的路费都不剩。' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '叩桌面', text: '正好缺笔赏钱把压箱底的古兵书读透——你推出来的筹码，今晚我全收了。' }
      ],
      preRematch: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'hype', sfxWord: '洗铁筹', text: '地下铁桌给你留着头等座，省城新王，再来听听一掌掀翻暗庄的脆响？' }
      ],
      post: [
        { speaker: '夜枭', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '哗啦推盘!', text: '兵书底气配古印重器，连暗庄铁桌都差点拍穿……满盘筹码全推给你，明早去万人省体拿总冠军吧！' }
      ]
    },

    n3_qinyue: {
      nodeId: 'n3_qinyue',
      act: 3,
      rival: '秦岳',
      avatarIdx: 7,
      place: '江城省市赛馆 · 万人省体总擂',
      pre: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '按剑立', text: '两万八千盏看台灯全亮了！云端天擂上异域神明欺我大夏无人，赢下我，从我手里接过出征国旗！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '抱拳!', text: '秦队长请赐教——今日先让华夏将星照亮江城夜空，这面国运大旗，我来扛！' }
      ],
      preRematch: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '立正!', text: '护国主将回省体馆练手？省队全体都有，摆最高规格主力阵陪练！' }
      ],
      post: [
        { speaker: '秦岳', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '双手授旗!', text: '好一派堂堂正正的千古王师！秦某双手把大夏出征国旗交给你——明日登天擂，替神州扬威！' }
      ]
    },

    n4_yamata: {
      nodeId: 'n4_yamata',
      act: 4,
      rival: '八岐神使',
      avatarIdx: 9,
      place: '云端国运天擂 · 东瀛黑潮神擂',
      pre: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '黑云压顶', text: '高踞黑云之上俯看尔等——大夏竟派个摆弄凡人旧画的少年登天？八岐毒潮之下，凡将皆为枯骨！' }
      ],
      preRematch: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '黑潮退却', text: '那股大夏远古神明与千古将士合阵的气息又来了……八首妖云，全力死守！' }
      ],
      post: [
        { speaker: '八岐神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '妖云崩裂!', text: '八首黑云竟被一掌撕得粉碎？！大夏远古真神降世、历朝将士齐声响应，全球六千万人全看见了！！' }
      ]
    },

    n4_anubis: {
      nodeId: 'n4_anubis',
      act: 4,
      rival: '冥神祭司',
      avatarIdx: 9,
      place: '云端国运天擂 · 沙漠方尖神擂',
      pre: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'smug', sfxWord: '黑沙蔽日', text: '东瀛蛇妖不过癣疥之疾！高悬于死寂黑云的黄金方尖冥域已合拢，纵是东方神明也休想踏出半步！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '金光起!', text: '神明归位、万代英魂同袍共鸣——你这几座风化沙塔，还拦不住大夏的掌风！' }
      ],
      preRematch: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'cool', sfxWord: '垂杖!', text: '大夏护国神主亲临沙漠神擂，黄金方尖阵愿再领教人神合阵之威！' }
      ],
      post: [
        { speaker: '冥神祭司', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '方尖轰塌!', text: '黄金方尖塔连同整片冥沙神域一寸寸塌陷了……云海尽头，只剩最后那位执掌万神雷霆的主神！' }
      ]
    },

    n4_thor: {
      nodeId: 'n4_thor',
      act: 4,
      rival: '雷霆主神使',
      avatarIdx: 9,
      place: '云端国运天擂 · 苍穹至高神擂',
      pre: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'angry', sfxWord: '雷云压世', text: '全球六千两百万双眼睛正仰望九霄雷座！接下这灭世万神雷域，赌上你们大夏未来百年的国运兴衰！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '举卡向天!', text: '今日大夏远古诸神归位，历朝千古将士齐声响应——一掌劈开黑云，定我神州百年山河无恙！！' }
      ],
      preRematch: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'hype', sfxWord: '雷鸣致敬', text: '大夏护国神主！九天云擂随时为你敞开，再来切磋一局震动苍穹的神掌吧！' }
      ],
      post: [
        { speaker: '雷霆主神使', role: 'rival', avatarIdx: 9, mood: 'shock', sfxWord: '神域崩塌!!', text: '万神雷域漫天崩散……自今日起百年之内，诸天神明闻大夏真名与千古英魂，无敢越雷池半步！！' }
      ]
    }
  };

  /* ==================== 第四幕 4-1 开场高潮：【大夏国运神匣】四大华夏真神归位 ==================== */
  const DESTINY_PRE_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '黑云压境!',
      place: '云端国运天擂 · 全球直播',
      text: '哈哈哈大夏当真无人了？！竟派个拿凡人旧画的少年登天擂！没有远古神明坐镇，凡夫俗子怎敌神威？！'
    },
    {
      speaker: '秦岳',
      role: 'rival',
      avatarIdx: 7,
      mood: 'shock',
      sfxWord: '捧出古匣!',
      place: '云端国运天擂 · 大夏席位',
      text: '天擂黑云压顶，单凭人间兵马难破神威……孩子，当场打开这只尘封三十年无人唤响的【大夏国运神匣】吧！'
    }
  ];

  const DESTINY_POST_BOX_FRAMES = [
    {
      speaker: '八岐神使',
      role: 'rival',
      avatarIdx: 9,
      mood: 'smug',
      sfxWord: '哄堂大笑!',
      place: '云端国运天擂 · 全球直播',
      text: '噗哈哈哈快看大夏神匣开了啥——石缝瘦猴、肚兜顽童、三眼猎户、无首莽汉？！四张不伦不类的滑稽废画！'
    },
    {
      speaker: '你',
      role: 'player',
      avatarIdx: -1,
      mood: 'hype',
      sfxWord: '踏碎擂砖!!',
      place: '云端国运天擂 · 全球直播',
      text: '井蛙安知大夏远古神明归位，历朝千古将士齐声响应——大圣、哪吒、杨戬、刑天，人神合阵，踏碎凌霄！！'
    }
  ];

  /* ==================== 三段老街坊烟火喘息幕间 ==================== */
  const INTERLUDES = {
    interlude_act1_soda: {
      id: 'interlude_act1_soda',
      act: 1,
      badge: '幕间烟火 · 梧桐老院',
      title: '夕阳台阶上的冰镇橘子汽水',
      subtitle: '晚风吹散井盖上的余温，夏燃拿铁起子撬开两瓶冒白气的玻璃瓶橘子汽水递给你',
      lines: [
        '玻璃瓶碰在一起叮当脆响，橘子味的甜气泡直冲鼻尖。阿满和石头蹲在水泥台阶上替你清点赢来的零花钱，全院小孩围着你的卡册啧啧称奇，谁也没急着回家。',
        '夏燃仰头灌下半瓶冰汽水，把一把沉甸甸的【磁石扳手】塞进你手心：「拿去！拍卡撬边更顺手，还能去小卖部旁把院里那口锈死的老铁井盖撬开瞧瞧。明天出了北门，去青藤老街区闯大场子！」'
      ],
      ctaText: '喝干冰汽水，迈出老院北门'
    },
    interlude_act2_bbq: {
      id: 'interlude_act2_bbq',
      act: 2,
      badge: '幕间烟火 · 青藤夜市',
      title: '天桥夜市的滋滋羊肉串',
      subtitle: '炭火红光映着晚风，孜然与油脂在铁签上滋滋作响，陆峥与白砚在街边矮桌替你践行',
      lines: [
        '小豆豆一手举着烫嘴的羊肉串，一手宝贝似的护着你帮他夺回来的卡盒；白砚老先生端着搪瓷茶缸，还在感叹那些失散千年的同朝将相在旧石台上重聚时的风采。',
        '陆峥笑着擦净手，推过来一只沉香紫檀木盒与一把闪着电弧的【紫电裁卡刀】：「少年宫压箱底的【馆主奇物匣】归你了，里头藏着能助各朝兵马一臂之力的传世仙器。当场拆开看看，明早跨江去省城扬威！」'
      ],
      giftPackId: 'pack4_curio',
      ctaText: '趁热撸完串，开启馆主奇物匣'
    },
    interlude_act3_tangyuan: {
      id: 'interlude_act3_tangyuan',
      act: 3,
      badge: '出征前夜 · 梧桐雨棚',
      title: '红白雨棚下的黑芝麻热汤圆',
      subtitle: '登国运专机前夜，你没有住省城酒店，而是背着书包回到了梧桐老院的小卖部前',
      lines: [
        '红白条纹雨棚下挂着那盏熟悉的暖黄灯泡，白瓷碗里热气袅袅。沈婆婆用汤勺往你碗里多添了两个滚烫流心的黑芝麻汤圆；院门口，阿满、石头、夏燃、白砚、陆峥和秦岳静静站成一排替你送行。',
        '沈婆婆笑眯眯替你拍掉书包肩带上的灰：「慢点吃，别烫着舌头。明儿到了九天云外，打开国运神匣把咱大夏的远古神明请出来——神明归位、千古将士同心，哪怕天上的洋神仙也挡不住咱院里走出去的孩子。」'
      ],
      ctaText: '喝尽甜汤，登云端国运天擂'
    }
  };

  function getInterludeById(id) {
    return INTERLUDES[id] ? { ...INTERLUDES[id] } : null;
  }

  /* ==================== 4-3 通关终章大结局《万古真名 · 荣归梧桐院》 ==================== */
  const FINALE_EPILOGUE = {
    kicker: '万古真名 · 荣归梧桐院',
    title: '大夏护国神主',
    skyLine: '九天云外，雷域散尽，全球六千两百万人记住了那些沉睡千年的华夏真名；自今日起百年之内，异域诸神无敢越雷池半步。',
    homeLine: '傍晚六点半，你背着那只磨白了边的书包推开梧桐老小区铁门。红白雨棚下沈婆婆给你留好了冰镇橘子汽水，阿满蹲在旧井盖边冲你使劲招手：「哥！路灯还没亮呢，再来拍一局？」',
    unlockNote: '全四幕十二战自由切磋已开放 · 可随时回老院拆阅卡册、研读兵书，刷新属于你的神掌传奇',
    ctaText: '喝口冰汽水 · 回老院自由切磋'
  };

  /* ==================== 沈婆婆小卖部暖心老街坊唠嗑（每次点击必换新词） ==================== */
  const AUNT_LINES = {
    default: [
      '竹盘里的老物件讲究先后，先垫底劲的摆左边，压轴翻番的重器搁右边，劲儿才顺！',
      '架上每袋珍藏包就进了一盒，拆的时候多半顺着你手头那路古将出同朝弟兄，好凑齐人马。',
      '新到的古兵书不占竹盘地方，买回去读透一卷，你那路兵马往后出手的底气就厚一分。',
      '放学跑得满头汗吧？冰柜里镇着橘子汽水，慢慢挑，婆婆今儿不急着收摊。',
      '阿满那孩子刚趴玻璃柜台上看了半天，念叨着等攒够钢镚，也想拆张威风的老将军。',
      '手里的卡要是嫌破壳慢，去翻翻铁盒里的改卡贴纸，贴一张就有一张的巧劲儿。'
    ],
    sold_out: [
      '盖了红戳的珍藏包就这一袋，拆完可没存货啦，挑两卷古兵书把当家兵马练得更扎实些吧。',
      '这袋早让你拆空喽！去瞧瞧竹盘老物件，左边垫底劲、右边压重器，摆顺了比多拆一包还管用。',
      '好茶不泡第二道，珍藏卡包也不进重样货。省下的零钱买卷策论读读，稳赚不亏。',
      '包袋都给你留着做纪念呢，转头看看单摆出来的传世物件和贴纸，正好补齐手头短板。'
    ],
    unawakened: [
      '哟，你书包里刚拆出来的那张旧古画在发烫呢，快念出它的真名，蒙着灰可没法和同袍合阵。',
      '旁人不识货才贴了灰纸标，你认得画里是谁，喊出名号揭了假标，千年前的威风就回来了。',
      '听见卡册里嗡嗡响没？那是老将军等不及要归队啦，点开唤一声真名吧。',
      '画纸会泛黄，真名可不会褪色。早点把蒙尘的人杰唤醒，上场才能气脉相连。'
    ],
    secret_ready: [
      '手里有夏燃给的磁石扳手啦？去撬开柜台边那口锈死的老铁井盖，底下压着老院以前的赏钱呢！',
      '陆馆主送的紫电裁卡刀可锋利了，顺手帮婆婆把角落那只锈锁老铁箱切开，里头的重器归你！',
      '瞧见柜台上方亮着的金按钮没？拿着家伙什去撬一下，藏了好些年的老宝贝该见见光喽。',
      '老铁盖和旧铁箱搁在院里多少年没人打得开，偏偏等你拿齐了家伙，快去试试手气！'
    ],
    broke: [
      '兜里钢镚差几个？瞧瞧地图上攒的连胜赏钱落袋没，或者回井盖边多赢两局再来。',
      '不着急，好物件婆婆都给你在柜台里留着呢，去前头拍两场攒够零花钱再拿。',
      '小孩家零花钱要精打细算，要是外头押着连胜彩头，见好就收揣进兜里最踏实。',
      '差几毛钱的事儿，去跟石头夏燃他们切磋两把，顺手就把买兵书的钱挣回来了。'
    ],
    act2: [
      '出了北门去青藤街啦？文具街白砚小时候也常蹲我这柜台边翻画片，见着他代婆婆问声好。',
      '街面上对手花样多，挑几卷趁手的古兵书压书包里，走哪儿都不怵。',
      '天桥夜市风大，拍完卡吃串热乎羊肉再往家走，院门给你留着灯呢。'
    ],
    act3: [
      '都打进江城省赛馆啦！咱梧桐老院六栋楼的街坊，昨晚都在电视机前找你的影子呢。',
      '省城世家的金狮卡看着唬人，哪及得上你手里同朝将相齐心协力？竹盘重器搁在右边准没错！',
      '不管外头场子多大、灯光多亮，累了就回小卖部歇脚，婆婆这儿永远有热茶。'
    ],
    act4: [
      '全天下几千万人都在天幕上看你呢！请出咱大夏的远古神明领着历朝将士，别叫外头神仙小瞧了。',
      '神明归位、人神合阵，再加上你一路读透的古兵书，天上的黑云也压不住咱大夏的脊梁。',
      '拍完天上的大场子，记得赶在晚饭前回来，冰柜最里头给你单留了两瓶橘子汽水。',
      '从这口旧井盖一路走到九天云外，在婆婆眼里呀，你还是那个攥着钢镚来拆第一包卡的好孩子。'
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
      tag: '梧桐雨棚 · 灵砂与古兵书柜台',
      text
    };
  }

  /* ==================== 井盖围观起哄 & 全球天幕直播弹幕池 ==================== */
  const CROWD_CHEERS = {
    true_name: [
      '灰纸标当场震碎了！！原来这张旧古画藏着千古名将的真名！',
      '我没看花眼吧？！他一喊出真名，整排同朝将士的卡面全亮起来了！',
      '不呼真名不显圣！满大街当废纸的旧画，到他手里全活过来了！',
      '快听井盖底下的共鸣声！又一位失传千年的华夏人杰归位了！'
    ],
    bond_chain: [
      '好家伙！同朝弟兄挨个蹦出来加劲，竹盘里的老物件也跟着连环翻番！',
      '一家的将相抱成团就是猛，从左到右叮叮当当一路响上天了！',
      '名将压阵、古器收尾，这一掌叠出来的力道把石台都震麻了！',
      '气脉彻底连成一片了！这哪是散装旧画，分明是一整支千古铁军！'
    ],
    scroll_up: [
      '古兵书读透了就是不一样，这一路兵马刚出手底气就重如泰山！',
      '兵书入怀，满门将星如虎添翼，起手掌风都比刚才厚了一大截！'
    ],
    hunter: [
      '猎人时刻开了！！整排手牌轮番上阵连拍，快得连残影都瞧不清！',
      '不歇气连环扣掌！众将相轮流砸场，对面根本腾不出手招架！',
      '鼓点越敲越急，这一通狂风暴雨般的轮番合击看得人头皮发麻！'
    ],
    myth: [
      '名将遇名器，千古佳话在井盖上重现了！！这股共鸣掌风太炸了！',
      '宝马配英雄、仙扇借东风！老古画里的传说真让他拍活了！'
    ],
    sweet: [
      '好脆的一记寸劲！掐在最顺手的那一刹松手，掌风跟惊雷似的！',
      '这下巧劲拿捏得绝了！不光卡翻得干脆，气势也蹭蹭往上涨！',
      '听这声脆响就知道拍在点子上了，老院井盖都跟着回音！'
    ],
    interrupt: [
      '漂亮！对面刚憋着劲想发狠招，直接被这一掌掀翻哑火了！',
      '眼疾手快先断红框阵眼！对面蓄了一半的凶威全散架了！'
    ],
    multi_flip: [
      '一掌灌风连掀好几张！旁边的厚卡全被气浪带翻过来了！',
      '旋风扫落叶啊！前排后排一块儿翻面，叮叮当当听着真痛快！',
      '这角度刁钻！借着翘边一口气掀翻一片，连捡卡都忙不过来了！'
    ],
    act4_live: [
      '【大夏直播间】热泪盈眶！远古神明领着历朝将士人神合阵，神州有神！！',
      '【全球热榜第一】六千两百万人亲眼见证！东方少年一掌轰散了漫天黑云！',
      '【梧桐老院前排】看见没！那是咱院旧井盖边走出去的孩子，替大夏扛旗呢！',
      '【海外解说失声】大夏古画里到底藏了多少神明与名将？这连环威势根本挡不住！'
    ],
    default: [
      '这掌风太扎实了，连覆膜带重铁壳被他一锅端了！',
      '先有同袍借劲、后有古器翻番，这一拍下去谁顶得住啊！',
      '往边上挪挪让我瞧一眼，他这套古将配老物件拍得太神了！'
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

  /* ==================== 十二战专属鲜活现场热评 ==================== */
  function getHotComments(nodeId, meta = {}) {
    const act = SCENES[nodeId]?.act || 1;
    const dmgTxt = host.V4World?.formatBigNumber
      ? host.V4World.formatBigNumber(meta.maxShotDmg || 0)
      : String(meta.maxShotDmg || 0);

    const byNode = {
      n1_aman: {
        author: '三楼趴窗大爷',
        tag: '院里奇闻',
        likes: 36,
        text: `亲眼瞧见阿满冰棍都吓掉了！那张一毛钱的旧古画被喊出真名后，一掌拍出 ${dmgTxt} 劲道！`
      },
      n1_shitou: {
        author: '三号楼跳绳小妹',
        tag: '树荫围观',
        likes: 88,
        text: `石头拿新华字典压了一宿的厚铁卡，被人家同朝猛将配老物件一掌轰出 ${dmgTxt} 掀翻了！`
      },
      n1_xiaran: {
        author: '梧桐院记分板凳',
        tag: '全院头条',
        likes: 215,
        text: `楼上喊三遍吃饭都没人散！新老大一掌 ${dmgTxt} 镇住球场，夏燃痛快让出了院里头把交椅！`
      },
      n2_feizai: {
        author: '实验小学值日生',
        tag: '后巷快报',
        likes: 490,
        text: `太解气了！梧桐院新老大跨街护短，一掌 ${dmgTxt} 把飞仔拍得乖乖拿袖子擦净卡奉还！`
      },
      n2_baiyan: {
        author: '文具街老茶客',
        tag: '活久见',
        likes: 1360,
        text: `白砚老爷子放大镜都起雾了！原来那些无字废画竟是失传千年的同朝将相谱，合阵一掌 ${dmgTxt}！`
      },
      n2_luzheng: {
        author: '少年宫四排观众',
        tag: '街区夺冠',
        likes: 3420,
        text: `圆顶擂记分牌空白处亮起真名的那一刻燃爆了！单掌 ${dmgTxt} 夺下省赛资格，青藤街出真龙了！`
      },
      n3_zhouhuang: {
        author: '省赛前排摄影师',
        tag: '打脸名场面',
        likes: 12800,
        text: `周大少拿支票羞辱人，结果四头黄金战狮被千古名将一掌 ${dmgTxt} 轰飞，金丝眼镜当场裂开！`
      },
      n3_yexiao: {
        author: '地下擂台老荷官',
        tag: '暗庄爆盘',
        likes: 26400,
        text: `古兵书底气配压轴重器一掌轰出 ${dmgTxt}！夜枭脸色都变了，满桌筹码哗啦一下全推了过去！`
      },
      n3_qinyue: {
        author: '江城体育频道',
        tag: '省体封王',
        likes: 89500,
        text: `两万八千人起立鼓掌！秦岳总队长双手交出大夏出征国旗，单掌 ${dmgTxt} 的少年明日登云端天擂！`
      },
      n4_yamata: {
        author: '大夏国运直播间',
        tag: '神明复苏',
        likes: 1850000,
        text: `泪奔！！国运神匣开启，大夏远古神明携千古名将一掌 ${dmgTxt} 撕碎东瀛黑云！神州有神！！`
      },
      n4_anubis: {
        author: '全球天擂观察员',
        tag: '神域崩塌',
        likes: 3920000,
        text: `沙漠黄金方尖冥域被一掌 ${dmgTxt} 寸寸轰塌！大夏人神合阵的气脉连西方神使都挡不住！`
      },
      n4_thor: {
        author: '六千两百万见证者',
        tag: '万古真名',
        likes: 9990000,
        text: `一掌 ${dmgTxt} 贯破九霄雷域，定大夏百年国运无恙！！记住这个从梧桐老院旧井盖走出来的名字！`
      }
    };

    const picked = byNode[nodeId] || {
      author: act >= 2 ? '青藤街牌友群' : '老院二楼发小',
      tag: meta.grade === 'S+' ? '绝世好掌' : '现场热评',
      likes: act * 180 + 88,
      text: `同朝弟兄抱团借劲接竹盘重器翻番，单掌轰出 ${dmgTxt}！这一拍看得太上头了！`
    };

    return [
      {
        author: picked.author,
        tag: meta.grade === 'S+' && act < 4 ? `${picked.tag} · 神掌` : picked.tag,
        likes: picked.likes,
        hot: true,
        text: picked.text
      }
    ];
  }

  /* ==================== 地图顶缘老街坊烟火传闻（支持点击轮换） ==================== */
  const ACT_CHATTERS = {
    1: [
      '院口闲聊：「拍卡讲究抱团借劲！凑齐同一朝的将相一块儿上场，一掌拍下去整排弟兄挨个跟着发力！」',
      '树荫下传闻：「沈婆婆竹盘里的老物件有门道——先垫底劲的摆左边，压轴翻番的重器搁右边！」',
      '二楼晾衣大婶：「放学铃才响半钟头，旧井盖边又围满小孩了，都等着看那张会发光的旧古画呢！」'
    ],
    2: [
      '青藤街茶摊：「听说沈婆婆柜台进了失传的古兵书，读透一卷，手头那路兵马的底气就永久厚上一层！」',
      '文具街风声：「白砚老先生关门翻了一宿旧卡谱，逢人就念叨那些无字废画里藏着千年前的将相真名！」',
      '夜市烤串摊：「少年宫圆顶擂今晚灯火通明，陆馆主把压箱底的紫檀奇物匣都摆出来了！」'
    ],
    3: [
      '省城早报：「老街区杀出来的少年不靠天价凶兽卡，光凭古画名将与传世重器，一掌震裂了世家少爷的眼镜！」',
      '场馆走廊热议：「把当家兵书读透，再拿古印重器搁在竹盘最右头压轴，那一掌下去石破天惊！」',
      '省队看台：「秦岳总队长已在万人主擂备好大夏出征国旗，就看今晚谁能替人间赛场扛起头旗！」'
    ],
    4: [
      '全球直播刷屏：「大夏远古神明归位，历朝千古将士齐声响应——原来神州大地从来不缺真神！」',
      '梧桐老院门口：「六栋楼的邻居全搬着小马扎坐在红白雨棚下看天幕直播，沈婆婆连庆功汽水都冰好了！」',
      '天擂前线快讯：「人神合阵气吞万里！异域神使引以为傲的黑云神域，挡不住来自东方老院的一记寸劲！」'
    ]
  };

  function getStreetChatter(state) {
    const act = Math.max(1, Math.min(4, Number(state?.act) || 1));
    const list = [];

    if ((state?.pot?.streak || 0) >= 2 && (state?.pot?.mao || 0) > 0) {
      const m = host.V4World?.formatMoney ? host.V4World.formatMoney(state.pot.mao) : `${state.pot.mao}毛`;
      list.push(`街坊提醒：连胜彩头已攒到 ${m} 啦！随时点上方【揣兜】落袋，去沈婆婆柜台淘珍藏包与古兵书！`);
    }
    if (state?.tools?.magnetWrench && !state?.secretsOpened?.yardIronLid) {
      list.push('院里悄悄话：包里有夏燃给的【磁石扳手】，快去小卖部撬开那口生锈老铁井盖，底下藏着赏钱与奖章呢！');
    }
    if (state?.tools?.voltCutter && !state?.secretsOpened?.shopIronBox) {
      list.push('老街坊支招：带上陆馆主送的【紫电裁卡刀】去小卖部，切开角落的老铁箱能白拿一件压轴传世重器！');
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
    TRUE_NAME_META,
    OPENING_PRE_PACK,
    OPENING_POST_PACK,
    BATTLE_TUTORIAL_BUBBLES,
    SCENES,
    DESTINY_PRE_BOX_FRAMES,
    DESTINY_POST_BOX_FRAMES,
    INTERLUDES,
    FINALE_EPILOGUE,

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
