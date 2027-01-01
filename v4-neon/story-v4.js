/* 《这卡我炸定了》v4.3.0 · 短平快热血漫画分镜剧情 + 装逼打脸 + 里程碑加冕 + 动态路人膜拜
 * 挂载：window.V4Story / globalThis.V4Story
 * 铁律：绝不写说明书式长篇小作文！每句对白 12~26 字，少年气、嘴炮感、反差打脸爽感拉满。
 */
(function (host) {
  'use strict';

  const BATTLE_NODE_IDS = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];

  /* ==================== 全图 9 位对战人物短剧脚本 ==================== */
  const SCENES = {
    // -------------------- 第一幕：梧桐小区（5 位对手） --------------------
    lid: {
      nodeId: 'lid',
      act: 1,
      rival: '阿满',
      avatarIdx: 0,
      place: '梧桐小区 · 旧井盖',
      pre: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', text: '噗！你就揣张一毛破石头来打井盖？' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', text: '战力标个零，风吹两下都嫌它轻飘！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '少废话，摆好卡，一掌让你闭嘴！' }
      ],
      preAwakened: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', text: '卧槽，你那破石头怎么还冒金光了？' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '别发愣了，再来井盖热身拍一盘！' }
      ],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', text: '刚练了新站位，敢不敢再来碰两拍？' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，正好拿你试新招！' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', text: '啥？！这破石头怎么震得井盖直跳！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '快看快看！他一掌连翻阿满好几张！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'cool', text: '算你狠！教个扣角，去掀三号楼石头！' }
      ],
      postRiskyLine: '加了重厚卡少一拍都掀穿？！我服了！',
      crown: null
    },

    shade: {
      nodeId: 'shade',
      act: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '梧桐小区 · 三号楼树荫',
      pre: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '赢个阿满就飘了？看我两层硬厚叠卡！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '就你兜里那废石头，拍肿手都纹丝不动！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '厚卡很硬？我扣角专治你这铁板凳！' }
      ],
      preAwakened: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '听说你把灰卡搓亮了？花架子顶个屁用！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '两层厚卡糊死在这，有本事来硬碰硬！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '硬碰硬正合我意，一敲送你上天！' }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', text: '我又多糊了层纸板，这次绝不让你撬开！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '糊十层也一样，摆出来让我炸穿！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', text: '不可能！我糊死的叠卡怎么全翻天了？！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '炸了炸了！三号楼擂主被新人打穿了！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', text: '斜切送你！有种去滑梯坑和雨地试试！' }
      ],
      postRiskyLine: '连我压箱豪赌阵都一锅端？！我认栽！',
      crown: {
        id: 'crown_shade',
        nodeId: 'shade',
        act: 1,
        badge: '梧桐立威',
        title: '巷口新狠人',
        subtitle: '三号楼下炸锅了，全巷小孩都在传你的扣角神掌！',
        unlockNote: '领悟手法「斜切」· 滑梯坑与巷口雨地敞开',
        accent: '#ffba49'
      }
    },

    slide: {
      nodeId: 'slide',
      act: 1,
      rival: '小漆',
      avatarIdx: 6,
      place: '梧桐小区 · 滑梯沙坑',
      pre: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', text: '听说你把石头掀了？我这铁板抹满机油！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', text: '你那破石头沾油就打滑，等着出丑吧！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '抹油好啊，省得我点火炸不翻你全桌！' }
      ],
      preAwakened: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', text: '哇，灰卡破壳了？进我油阵照样脚底打滑！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '满地机油配火星，今天让你看烟花！' }
      ],
      preRematch: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '嘿嘿，我又刷了新油膜，再炸一场过过瘾！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好拿你这油锅再练练手！' }
      ],
      post: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'shock', text: '哇靠！油膜遇火直接砰地炸翻一整排？！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '太帅了！那一下火浪差点冲上滑梯顶！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '服了服了！去巷口找雨桐，看她还拽不拽！' }
      ],
      postRiskyLine: '豪赌重卡都被火浪轰上天，你比鞭炮还猛！',
      crown: null
    },

    rain: {
      nodeId: 'rain',
      act: 1,
      rival: '雨桐',
      avatarIdx: 3,
      place: '梧桐小区 · 巷口雨地',
      pre: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '蛮力只能欺负石头，我的覆膜水洼吸得死紧。' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'smug', text: '拿张零战力灰卡也想破真空？回去练三年。' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '水洼导电还打滑，正好一串全给你掀了！' }
      ],
      preAwakened: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '那张卡气息不对…但沾水覆膜照样锁死你。' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '少念公式了，看我斜切感电破你水洼！' }
      ],
      preRematch: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '我重算了水膜角度，再来检验一下你的手法。' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '管你怎么算，一记斜切照样全穿！' }
      ],
      post: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', text: '斜切冰壶还带雷电破膜…我的计算全废了！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '雨桐学霸都看懵了！这新人绝对能挑夏燃！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '飞卡和改卡窍门送你，去篮球场掀翻夏燃！' }
      ],
      postRiskyLine: '少一拍还把豪赌重卡全电翘，真是个怪物！',
      crown: null
    },

    court: {
      nodeId: 'court',
      act: 1,
      rival: '夏燃',
      avatarIdx: 2,
      place: '梧桐小区 · 傍晚篮球场',
      pre: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'smug', text: '全院都在吹你那破石头？今天我亲自验货！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '水洼油膜八卡连阵，赢我才配称霸梧桐！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'hype', text: '今晚过后，梧桐小区老大换我来当！' }
      ],
      preAwakened: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '破壳银紫光？好！这才配进我的中圈擂台！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '八卡全阵压满，接住我再谈称霸梧桐！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'hype', text: '把北门钥匙准备好，今晚我掀翻篮球场！' }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '小区新王回院切磋？正好让我报那一掌之仇！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，再来把篮球场炸响！' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', text: '连我八卡压阵都轰散了？！那灰卡绝不简单！' },
        { speaker: '全院小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '赢了！新王诞生！以后梧桐小区归你罩了！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '北门替你推开了，去青藤街区炸翻那群大牛！' }
      ],
      postRiskyLine: '豪赌局都把我九卡阵掀穿！梧桐彻底服你了！',
      crown: {
        id: 'crown_court',
        nodeId: 'court',
        act: 1,
        badge: '第一幕制霸',
        title: '称霸梧桐小区！',
        subtitle: '六栋楼的小孩全围在篮球场高喊你的名字！',
        unlockNote: '解锁第二幕「青藤街区」· 伪标解禁二阶 UR 破壳',
        accent: '#ff7d3b'
      }
    },

    // -------------------- 第二幕：青藤街区（4 位对手） --------------------
    school: {
      nodeId: 'school',
      act: 2,
      rival: '飞仔',
      avatarIdx: 4,
      place: '青藤街区 · 实验小学后门',
      pre: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', text: '哟，梧桐小区的土老大也敢逛到青藤街？' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', text: '我这四角散阵专克蛮拍，别一回合就哭回家！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '散阵而已，拿飞卡把你全场串成糖葫芦！' }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', text: '大佬又路过小学后门？手痒再陪我过两招！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好帮我给残卡再攒点共鸣！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', text: '留场卡二段弹射？！卧槽你哪学来的邪招！' },
        { speaker: '放学学生', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '飞仔被秒了！梧桐小区出来的狠人太炸了！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'hype', text: '服了大哥！快去文具街，让白砚看看你那神卡！' }
      ],
      postRiskyLine: '刚进街区就敢豪赌还赢穿？！大哥受我一拜！',
      crown: null
    },

    alley: {
      nodeId: 'alley',
      act: 2,
      rival: '白砚',
      avatarIdx: 5,
      place: '青藤街区 · 文具一条街',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'smug', text: '拿张假漆残卡就想让我掌眼？别笑掉大牙。' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '连我这双池水膜阵都过不了，秘藏包别碰。' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '睁大你鉴卡师的眼，看我一拍震碎双池！' }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '你那张卡越看越离谱，再来打一盘让我瞧清！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '尽管看，今天再让你开开眼界！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', text: '等等…卡缝里这暗金底漆？！我居然看走眼了！' },
        { speaker: '文具街摊主', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '头一回见白砚手抖！那张残卡绝对是绝世孤品！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '秘藏柜随你挑！去天桥夜市，高远正狂着呢！' }
      ],
      postRiskyLine: '豪赌冰壶一穿六还显金芒，我彻底看傻了！',
      crown: {
        id: 'crown_alley',
        nodeId: 'alley',
        act: 2,
        badge: '震动文具街',
        title: '鉴卡师都看傻了',
        subtitle: '整条文具街疯传：白砚居然对着你的残卡看直了眼！',
        unlockNote: '文具街秘藏包敞开 · 天桥夜市向你发来战帖',
        accent: '#cba3ff'
      }
    },

    bridge: {
      nodeId: 'bridge',
      act: 2,
      rival: '高远',
      avatarIdx: 7,
      place: '青藤街区 · 天桥夜市',
      pre: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'smug', text: '我这铁壁油阵七连胜，小区娃娃也敢上桥？' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'smug', text: '轻卡上天桥直接吹飞，两拍就能把你拖死！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'hype', text: '七连胜到此为止，今天连油带铁一起轰穿！' }
      ],
      preRematch: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '哈哈哈！敢来天桥再碰铁壁，我就喜欢硬骨头！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'cool', text: '少吹牛，把你那烤摊油阵摆出来！' }
      ],
      post: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'shock', text: '轰隆一下铁壁全碎？！我七连胜真断在你手里！' },
        { speaker: '夜市围观客', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '天桥新狠人诞生！烤肠都忘翻面了，太炸了！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '痛快！去少年宫掀了陆峥，整条青藤都是你的！' }
      ],
      postRiskyLine: '夜市豪赌一拍掀飞我铁阵，你小子真逆天了！',
      crown: null
    },

    palace: {
      nodeId: 'palace',
      act: 2,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤街区 · 少年宫擂台',
      pre: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '从梧桐井盖一路炸进少年宫，倒有点意思。' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'smug', text: '水电油火双阵眼在此，配不配黑金卡，打过再说！' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'hype', text: '青藤街区之王的位置，今晚我连卡带座一起拿！' }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '江城大桥请柬快到了，临行前再切磋一局？' },
        { speaker: '你',   role: 'player', avatarIdx: -1, mood: 'hype', text: '正好热身，再把少年宫穹顶震一震！' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'shock', text: '双阵眼全破…你那张卡竟藏着国运级神威？！' },
        { speaker: '看台众人', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '青藤新王诞生！！连陆峥都被掀翻在主擂台！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', text: '街区容不下你了，江城大桥与天外擂在等你！' }
      ],
      postRiskyLine: '主擂豪赌都能绝杀我，江城怕是要因你震动！',
      crown: {
        id: 'crown_palace',
        nodeId: 'palace',
        act: 2,
        badge: '第二幕巅峰',
        title: '青藤街区之王！',
        subtitle: '少年宫看台掌声炸雷，整座青藤街区彻底膜拜你的名号！',
        unlockNote: '江城大桥请柬在望 · 最终 SSR 真身静待「云端天外擂 · 国运之战」',
        accent: '#ffcf4d'
      }
    }
  };

  /* ==================== 里程碑加冕速查表 ==================== */
  const CROWN_EVENTS = Object.fromEntries(
    Object.values(SCENES)
      .filter((s) => s.crown)
      .map((s) => [s.nodeId, s.crown])
  );

  /* ==================== 随名声递增的路人议论池（嘲笑 → 震惊 → 疯传 → 疯狂膜拜） ==================== */
  const CHATTER_TIERS = [
    // 0: 刚进梧桐小区（菜鸟期，路人轻视嘲笑）
    [
      '院口小孩嗤笑：「揣张战力 0 的破石头也敢来拍井盖？」',
      '二楼发小起哄：「阿满一掌就能送你回家写作业！」',
      '跳房子小孩偷笑：「一毛筐淘来的废卡，风一吹就飞吧？」'
    ],
    // 1: 赢下阿满或石头（巷口冒头，开始议论打听）
    [
      '三号楼小孩惊呼：「就是他！一记扣角把石头掀翻了！」',
      '树荫下议论纷纷：「那张一毛破石头咋把井盖震得直抖？」',
      '院里小孩围上来：「教教我呗！刚才那招灌风太帅了！」'
    ],
    // 2: 制霸梧桐小区（称霸第一幕，震动北门内外）
    [
      '梧桐小孩尖叫：「老大出门了！连夏燃都给他让位！」',
      '实验小学门口议论：「梧桐新王跨北门了，真那么狠？」',
      '小卖部传疯了：「六栋楼全服了，听说他那残卡会发光！」'
    ],
    // 3: 震动文具街与夜市（街区黑马，满街围观吹捧）
    [
      '文具街摊主咂舌：「连白砚都看傻了，那卡绝对逆天！」',
      '天桥烤摊沸腾：「高远七连胜被轰穿了，少年宫要变天！」',
      '街区小孩跟了一路：「大哥签个名！我也要练你那飞卡！」'
    ],
    // 4: 青藤街区之王（赢下陆峥，全场疯狂膜拜）
    [
      '少年宫看台沸腾：「街区之王来了！快让开，我要看神卡！」',
      '全街区疯狂膜拜：「陆峥都被掀翻了，江城大赛非你莫属！」',
      '江城大桥传来风声：「听说青藤出了尊专炸大牛的狠角色！」'
    ]
  ];

  function cloneFrames(frames) {
    return (frames || []).map((f) => ({ ...f }));
  }

  function getHighestFakePeelStage(state) {
    if (!state || !Array.isArray(state.collection)) return 0;
    let maxStage = 0;
    for (const entry of state.collection) {
      const id = entry?.cardId || '';
      const def = host.V4Cards?.CARD_MAP?.[id];
      const isFake = def ? !!def.isFake : String(id).startsWith('fake_');
      if (isFake) {
        maxStage = Math.max(maxStage, Number(entry.peelStage) || 0);
      }
    }
    return maxStage;
  }

  function getChatterTier(state) {
    const cleared = Array.isArray(state?.clearedNodes) ? state.clearedNodes : [];
    const rep = Number(state?.reputation) || 0;
    const act = Number(state?.act) || 1;
    if (cleared.includes('palace') || rep >= 245) return 4;
    if (cleared.includes('alley') || cleared.includes('bridge') || rep >= 165) return 3;
    if (cleared.includes('court') || act >= 2 || rep >= 100) return 2;
    if (cleared.includes('shade') || cleared.includes('lid') || rep >= 20) return 1;
    return 0;
  }

  /**
   * 获取战前短剧（2~3 帧）
   * @param {string} nodeId
   * @param {object} state
   * @returns {{ nodeId: string, rival: string, avatarIdx: number, place: string, isRematch: boolean, frames: Array }}
   */
  function getPreScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const cleared = Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId);
    const maxPeel = getHighestFakePeelStage(state);

    let frames;
    if (cleared && sc.preRematch) {
      frames = cloneFrames(sc.preRematch);
    } else if (sc.act === 1 && maxPeel >= 1 && sc.preAwakened) {
      frames = cloneFrames(sc.preAwakened);
    } else {
      frames = cloneFrames(sc.pre);
    }

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      place: sc.place,
      isRematch: cleared,
      frames
    };
  }

  /**
   * 获取战后打脸短剧（2~3 帧）
   * @param {string} nodeId
   * @param {object} state
   * @param {object} meta - 可选：{ risky, firstClear, shotsUsed, flips }
   */
  function getPostScene(nodeId, state, meta = {}) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const frames = cloneFrames(sc.post);

    if (meta && meta.risky && sc.postRiskyLine && frames.length > 0) {
      frames[0] = {
        ...frames[0],
        mood: 'shock',
        text: sc.postRiskyLine
      };
    }

    const firstClear = meta && typeof meta.firstClear === 'boolean'
      ? meta.firstClear
      : !(Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId));

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      place: sc.place,
      firstClear,
      frames,
      crown: getCrownEvent(nodeId, firstClear)
    };
  }

  /**
   * 获取里程碑装逼加冕卡（仅关键首通节点触发）
   * @param {string} nodeId
   * @param {boolean} firstClear
   */
  function getCrownEvent(nodeId, firstClear = true) {
    if (!firstClear) return null;
    const sc = SCENES[nodeId];
    if (!sc || !sc.crown) return null;
    return { ...sc.crown };
  }

  /**
   * 获取当前阶段的完整路人议论池
   */
  function getStreetChatterPool(state) {
    const tier = getChatterTier(state);
    const pool = [];

    if (state?.pot && state.pot.streak >= 2) {
      const money = host.V4World?.formatMoney
        ? host.V4World.formatMoney(state.pot.mao)
        : `${state.pot.mao}毛`;
      pool.push(`围观群众起哄：「${state.pot.streak} 连炸彩池滚到 ${money}，还敢不敢继续干！」`);
    }

    if (host.V4World?.getReadyFakes) {
      const readyFakes = host.V4World.getReadyFakes(state);
      if (readyFakes && readyFakes.length > 0) {
        const def = host.V4Cards?.CARD_MAP?.[readyFakes[0].cardId];
        const fakeTitle = def?.fakeName || '异样残卡';
        pool.push(`兜里「${fakeTitle}」烫得发抖：「共鸣满了，快回卡册擦漆破壳！」`);
      }
    }

    const maxPeel = getHighestFakePeelStage(state);
    if (maxPeel >= 2) {
      pool.push('路人倒吸凉气：「那哪是破石头，金光闪得整条街都看傻了！」');
    }

    const tierLines = CHATTER_TIERS[tier] || CHATTER_TIERS[0];
    for (const line of tierLines) pool.push(line);
    return pool;
  }

  /**
   * 获取当前地图底部展示的一句路人议论（按 rumorIdx 轮播）
   */
  function getStreetChatter(state) {
    const pool = getStreetChatterPool(state);
    const idx = Math.max(0, Number(state?.rumorIdx) || 0) % Math.max(1, pool.length);
    return pool[idx] || CHATTER_TIERS[0][0];
  }

  host.V4Story = {
    BATTLE_NODE_IDS,
    SCENES,
    CROWN_EVENTS,
    CHATTER_TIERS,
    getChatterTier,
    getPreScene,
    getPostScene,
    getCrownEvent,
    getStreetChatterPool,
    getStreetChatter
  };
})(globalThis);
