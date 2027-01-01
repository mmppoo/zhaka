/* 《这卡我炸定了》v4.4.0 · 热血少年漫分镜剧场、18 幅剧场版插画、被动踢馆战书、玩家回怼二选一与烟火江湖台词库
 * 挂载：window.V4Story / globalThis.V4Story
 * 设计铁律：
 * - 彻底扭转“老是自己主动打别人”：全部 9 战由嘲笑 / 堵门踢馆 / 贴油条 / 慕名邀约 / 公开叫阵 / 火漆验货 / 夜市悬赏 / 鎏金请柬驱使
 * - 活人漫画节奏：每句对白 14~28 字，拟声词 + 表情切换 + 玩家装逼二选一回怼，绝无僵硬说明书腔
 * - 严格零 Emoji，100% 兼容旧方法 getPreScene / getPostScene / getCrownEvent / getStreetChatter
 */
(function (host) {
  'use strict';

  const BATTLE_NODE_IDS = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];

  /* ==================== 18 幅剧场版高画质漫画插画映射表（3 张 2列×3行 图集） ==================== */
  const SCENE_SHEETS = {
    scenesfirst:  '../web/assets/scenesfirst.webp',
    scenessecond: '../web/assets/scenessecond.webp',
    scenesfinal:  '../web/assets/scenesfinal.webp'
  };

  function makePanel(id, sheet, col, row, caption) {
    const src = SCENE_SHEETS[sheet] || '../web/assets/scenesfinal.webp';
    const bgX = col === 0 ? '0%' : '100%';
    const bgY = row === 0 ? '0%' : row === 1 ? '50%' : '100%';
    return {
      id,
      sheet,
      src,
      col,
      row,
      cols: 2,
      rows: 3,
      bgPosition: `${bgX} ${bgY}`,
      caption
    };
  }

  const SCENE_PANELS = {
    // scenesfinal (2x3)
    prologue_glow:    makePanel('prologue_glow',    'scenesfinal',  0, 0, '巷口夜色里，刚从一毛筐掏出的废石头竟泛起微烫金芒。'),
    rooftop_vortex:   makePanel('rooftop_vortex',   'scenesfinal',  1, 0, '晚霞天台漫天飞卡卷成漩涡，整个梧桐小区抬头震动。'),
    street_dash:      makePanel('street_dash',      'scenesfinal',  0, 1, '暴雨夜手握烈焰金卡跨街狂奔，车厢路人失色扒窗围观。'),
    palace_glare:     makePanel('palace_glare',     'scenesfinal',  1, 1, '少年宫穹顶巨幕震裂，青藤霸主陆峥的压迫感扑面而来。'),
    bounty_call:      makePanel('bounty_call',      'scenesfinal',  0, 2, '漫天战旗与沸腾人海之中，擂台强手伸掌向全场盛大叫阵。'),
    nation_eclipse:   makePanel('nation_eclipse',   'scenesfinal',  1, 2, '日蚀金卡大阵悬于云巅，远方江城与云端天外擂国运之战静候启程。'),

    // scenesfirst (2x3)
    kiosk_omen:       makePanel('kiosk_omen',       'scenesfirst',  0, 0, '沈婆婆小卖部雨夜微灯外，五彩神石悬空流转出不可思议的异象。'),
    rooftop_nine_suns:makePanel('rooftop_nine_suns','scenesfirst',  1, 0, '暮色天台少年引弓拉满金芒，残阳浮现九日连珠之势。'),
    wave_train:       makePanel('wave_train',       'scenesfirst',  0, 1, '暴风骤雨铁桥上少年排开巨浪，正面硬撼全街狂澜。'),
    appraise_shock:   makePanel('appraise_shock',   'scenesfirst',  1, 1, '台灯放大镜下，神秘鉴卡师白砚凝视溢墨古卡瞳孔骤缩。'),
    arena_duel_bow:   makePanel('arena_duel_bow',   'scenesfirst',  0, 2, '聚光灯与欢呼声笼罩赛场，红衣强敌拉弓对峙战意沸腾。'),
    elder_dragon:     makePanel('elder_dragon',     'scenesfirst',  1, 2, '风雪远方老江湖笑展古龙残卡，青翠神龙盘空显出秘辛。'),

    // scenessecond (2x3)
    aunt_bags:        makePanel('aunt_bags',        'scenessecond', 0, 0, '沈婆婆打着手电照亮斑驳老墙上的旧书包与泛黄全家福照片。'),
    rooftop_oath:     makePanel('rooftop_oath',     'scenessecond', 1, 0, '晚霞天台系起红丝远眺江城大桥，跨街争霸的野望悄然点燃。'),
    rain_bridge:      makePanel('rain_bridge',      'scenessecond', 0, 1, '细雨石桥撑伞幽影立于水洼之畔，冷静棋局暗藏杀机。'),
    wutong_crown:     makePanel('wutong_crown',     'scenessecond', 1, 1, '少年高举老卡称霸梧桐，身后沧海龙旗间浮现滔天古神将巨影！'),
    palace_gate:      makePanel('palace_gate',      'scenessecond', 0, 2, '少年宫主擂满场飞牌如雨，金色天门在万众欢呼中轰然大开！'),
    lid_bonds:        makePanel('lid_bonds',        'scenessecond', 1, 2, '落英星空下的铁井盖旁，不打不相识的少年们拍地大笑伸出援手。')
  };

  function getScenePanel(panelId) {
    return SCENE_PANELS[panelId] ? { ...SCENE_PANELS[panelId] } : null;
  }

  /* ==================== 5 段剧场版大插画幕间页（对应 world.seenChapters） ==================== */
  const CHAPTER_INTERLUDES = [
    {
      id: 'ch_prologue',
      act: 1,
      badge: '序章 · 一毛筐异象',
      title: '被嘲笑的零战力废石头',
      subtitle: '梧桐小区红白雨棚下，一块沉得反常的灰卡悄悄发了烫',
      panels: ['prologue_glow', 'kiosk_omen'],
      lines: [
        '放学后的梧桐小区，谁都笑你从沈婆婆一毛筐摸了张战力 0 的废纸。',
        '只有你掌心知道——这破石头沉得像冷铁，卡缝里透出一丝烫手金光。'
      ]
    },
    {
      id: 'ch_aunt_secret',
      act: 1,
      badge: '幕间 · 老墙旧书包',
      title: '沈婆婆手电下的老照片',
      subtitle: '原来你手里那张沉手老卡，十几年前就曾震响整条老街',
      panels: ['aunt_bags'],
      lines: [
        '沈婆婆打亮老手电，照着墙上并排挂着的两个旧书包眯眼直笑。',
        '「傻小子，那张压箱底的破石头能认你发烫，说明这小区很快装不下你喽。」'
      ]
    },
    {
      id: 'ch_wutong_king',
      act: 2,
      badge: '第一幕完 · 称霸梧桐',
      title: '百人呐喊！新王踏出北门',
      subtitle: '古神将巨影闪现篮球场，青藤街区向你掀开更凶险的牌局',
      panels: ['wutong_crown', 'street_dash'],
      lines: [
        '夏燃八卡全阵轰然炸散，六栋楼百余小孩高喊你的名字震彻晚霞！',
        '北门已开，但实验小学、文具街、天桥夜市和少年宫的高手，早就磨好掌风等你踢馆。'
      ]
    },
    {
      id: 'ch_appraise_truth',
      act: 2,
      badge: '幕间 · 暗金古漆现形',
      title: '鉴卡师白砚失手颤抖的真相',
      subtitle: '台灯放大镜下，错印假漆底下竟压着国运级古神卡底纹',
      panels: ['appraise_shock'],
      lines: [
        '向来眼高于顶的白砚头一回手抖，放大镜差点磕在台灯座上。',
        '「标成 N 的废卡底下竟是古神原胚……难怪整条青藤街的牌气都在围着你转！」'
      ]
    },
    {
      id: 'ch_palace_finale',
      act: 2,
      badge: '第二幕巅峰 · 青藤牌王',
      title: '金门大开！江城与天外擂的序曲',
      subtitle: '四百观众起立欢呼，而真正的 SSR 国运真身，静待云端天外擂解封',
      panels: ['palace_gate', 'nation_eclipse'],
      lines: [
        '少年宫穹顶飞牌如雨、金门洞开，陆峥双阵眼碎裂认输，青藤街区彻底拜服！',
        '江城大桥与全国体育馆只是前站——唯有踏上「云端天外擂 · 国运之战」，方能唤醒最终 SSR 真身！'
      ]
    }
  ];

  function getChapterInterlude(chapterId) {
    const ch = CHAPTER_INTERLUDES.find((c) => c.id === chapterId);
    if (!ch) return null;
    return {
      ...ch,
      panelObjs: ch.panels.map((pid) => getScenePanel(pid)).filter(Boolean)
    };
  }

  /* ==================== 战书纸质样式表 & 9 大上门踢馆/战书/叫阵事件 ==================== */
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

  const DISPATCH_EVENTS = [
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

  const DISPATCH_MAP = Object.fromEntries(DISPATCH_EVENTS.map((d) => [d.id, d]));

  function getDispatchEvent(nodeIdOrId) {
    if (!nodeIdOrId) return null;
    const found = DISPATCH_MAP[nodeIdOrId] || DISPATCH_EVENTS.find((d) => d.nodeId === nodeIdOrId);
    return found ? { ...found, paperMeta: { ...(PAPER_STYLES[found.paperStyle] || PAPER_STYLES.chalk) } } : null;
  }

  /* ==================== 7 阶少年江湖位阶（与 V4World.REPUTATION_RANKS 100% 同步） ==================== */
  const RANKS = host.V4World?.REPUTATION_RANKS || [
    { level: 0, min: 0,   title: '井盖菜鸟',   badge: '初蹲井盖', crowdMin: 0,   crowdLabel: '寥寥路人', desc: '刚从一毛筐摸出灰石头，巷口没人把你当回事。', cheers: ['院口小孩嗤笑：「揣张战力 0 的破石头也敢蹲井盖？」'] },
    { level: 1, min: 16,  title: '巷口新狠人', badge: '初露锋芒', crowdMin: 5,   crowdLabel: '巷口围圈', desc: '一掌掀翻阿满震响铁井盖，三号楼已经坐不住了！', cheers: ['院口小孩咋舌：「这新人一掌震得井盖嗡嗡响！」'] },
    { level: 2, min: 38,  title: '树荫破阵王', badge: '名震六栋', crowdMin: 16,  crowdLabel: '全院围观', desc: '硬掀石头叠卡阵，滑梯坑与巷口雨地纷纷递来战帖！', cheers: ['三号楼小孩欢呼：「石头糊两层的铁板凳都被撬飞了！」'] },
    { level: 3, min: 115, title: '梧桐霸主',   badge: '称霸小区', crowdMin: 110, crowdLabel: '百人呐喊', desc: '篮球场力压夏燃封王，六栋楼齐喊老大，北门为你敞开！', cheers: ['梧桐小孩尖叫：「老大出门了！连夏燃都替他推开北门！」'] },
    { level: 4, min: 165, title: '跨街踢馆手', badge: '横扫青藤', crowdMin: 175, crowdLabel: '满街轰动', desc: '反杀跨街堵门、震服文具街鉴卡师，整条青藤街疯传你的名号！', cheers: ['文具街摊主咂舌：「连白砚都手抖了，那残卡绝对是孤品！」'] },
    { level: 5, min: 305, title: '青藤牌王',   badge: '街区顶峰', crowdMin: 420, crowdLabel: '全街膜拜', desc: '少年宫主擂四百人见证下掀翻陆峥，整座青藤街区彻底拜服！', cheers: ['少年宫看台炸雷：「青藤新王诞生！！连陆峥双阵眼都碎了！」'] },
    { level: 6, min: 400, title: '准国运黑马', badge: '江城风声', crowdMin: 520, crowdLabel: '跨江震动', desc: '江城大桥那头已递来风声，云端天外擂 SSR 真身静候解封！', cheers: ['江城大桥传来风声：「青藤出了尊专炸老牌大牛的准国运黑马！」'] }
  ];

  function getRankInfo(stateOrRep) {
    const rep = typeof stateOrRep === 'number'
      ? stateOrRep
      : Number(stateOrRep?.reputation) || 0;
    if (host.V4World && typeof host.V4World.getReputationInfo === 'function') {
      return host.V4World.getReputationInfo(rep);
    }
    let cur = RANKS[0];
    let next = null;
    for (let i = 0; i < RANKS.length; i++) {
      if (rep >= RANKS[i].min) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const progressPct = next
      ? Math.max(0, Math.min(100, Math.round(((rep - cur.min) / Math.max(1, next.min - cur.min)) * 100)))
      : 100;
    return { ...cur, rep, next, progressPct };
  }

  /* ==================== 新手开局沉浸式互动教程脚本（3 步：2 步井盖实操 + 1 步小卖部开张） ==================== */
  const TUTORIAL_STEPS = [
    {
      id: 'tut_gap_cup',
      step: 1,
      view: 'battle',
      nodeId: 'lid',
      badge: '实操教学 1/2',
      title: '瞄准翘边外侧拉弓灌风',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'smug',
      sfxWord: '噗—',
      targetEvent: 'gap_cup',
      highlight: 'card_curl_edge',
      text: '连风口都不会找？按住翘边外侧往后拉，给哥灌进去瞧瞧！',
      hint: '按住任意翘边外侧向后拉弓，触发「风吹翘边 ×2.4」直接翻牌！',
      successLine: '阿满傻眼：「卧槽？！你这破石头灌风怎么比我还狠！」'
    },
    {
      id: 'tut_sweet_kill',
      step: 2,
      view: 'battle',
      nodeId: 'lid',
      badge: '实操教学 2/2',
      title: '看准翡翠巧劲窗与斩杀红条',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      mood: 'shock',
      sfxWord: '嗡—',
      targetEvent: 'sweet_or_flip',
      highlight: 'gauge_sweet_band',
      text: '别瞎使蛮力！拉到绿色「翡翠巧劲窗」松手，看血条闪烁一掌斩翻！',
      hint: '力度停在绿色翡翠窗触发暴击，卡顶血条闪烁即为必翻斩杀段！',
      successLine: '围观小孩惊呼：「一掌清桌！！阿满脸都绿了！」'
    },
    {
      id: 'tut_shop_intro',
      step: 3,
      view: 'shop',
      nodeId: 'kiosk',
      badge: '小卖部开张',
      title: '先摸一毛筐，再撕五毛包叠星',
      speaker: '沈婆婆',
      role: 'aunt',
      avatarIdx: -1,
      mood: 'hype',
      sfxWord: '叮铃—',
      panel: 'aunt_bags',
      targetEvent: 'shop_visit',
      highlight: 'bin_and_pack',
      text: '首胜赚到零花钱啦！先去红塑料「一毛筐」摸摸手气，再上玻璃柜台撕五毛包叠星！',
      hint: '一毛筐里超 11g 带暗金缝的是伪标残卡；柜台拆出同名卡自动升星暴涨力道！',
      successLine: '沈婆婆笑道：「挑顺手的卡装进首发，石头正堵在三号楼口等你呢！」'
    }
  ];

  function getTutorialStep(stepOrId) {
    if (typeof stepOrId === 'number') {
      const f = TUTORIAL_STEPS.find((t) => t.step === stepOrId) || TUTORIAL_STEPS[stepOrId - 1];
      return f ? { ...f } : null;
    }
    const f = TUTORIAL_STEPS.find((t) => t.id === stepOrId);
    return f ? { ...f } : null;
  }

  /* ==================== 全图 9 位对战人物热血漫画分镜脚本（4~6 格 + 玩家二选一回怼 + 18 幅大插画） ==================== */
  const SCENES = {
    // -------------------- 第一幕：梧桐小区（5 位对手） --------------------
    lid: {
      nodeId: 'lid',
      act: 1,
      triggerType: 'tease',
      paperStyle: 'chalk',
      rankThreshold: 0,
      rival: '阿满',
      avatarIdx: 0,
      place: '梧桐小区 · 旧井盖',
      pre: [
        { speaker: '巷口小孩', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '嘘—', panel: 'prologue_glow', text: '快看快看！他花一毛从沈婆婆筐里掏了块破石头！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', sfxWord: '噗—', text: '战力标个零的灰废纸？风一吹比梧桐叶还轻吧！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', text: '来蹲旧井盖，哥先教你拍两下免得以后丢大脸！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '这破石头沉得发烫，摆好卡，一掌让你闭嘴！',
          choices: [
            {
              label: '少废话，把你铜卡全押上',
              reply: '少废话，把你最宝贝的白龙马铜卡全押上井盖！',
              rivalReact: '哈？揣张废纸还敢跟我押铜卡？等着哭着找婆婆吧！',
              mood: 'angry',
              sfxWord: '啪!!'
            },
            {
              label: '谁教谁，三秒后见分晓',
              reply: '一会儿谁教谁拍卡，三秒后看井盖铁皮就知道！',
              rivalReact: '嘴挺硬啊！蹲下，哥今天就教你啥叫翘边灌风！',
              mood: 'angry',
              sfxWord: '哼—'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '嗡—', panel: 'kiosk_omen', text: '卧槽！！你那张灰石头怎么搓出银紫金光了？！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '快看他手里那张卡！隔两步远都觉得掌心发热！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', text: '管你变啥卡，旧井盖我练了三天，今天照样敢接！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '啪!!',
          text: '好胆色，那正好拿旧井盖试试破壳后的第一掌！',
          choices: [
            {
              label: '小心别被掌风吹翻鞋',
              reply: '站稳点阿满，破壳后的风口我怕连你球鞋一起掀！',
              rivalReact: '少吹牛！摆好了，来让我见识见识啥叫破壳！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '来热热身，让你先摆阵',
              reply: '正好热身，你随便摆卡，让我试试新觉醒的手感！',
              rivalReact: '瞧不起人是吧？今天我可不留情，开拍！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', text: '刚练了新站位，大佬赏脸再来旧井盖过两拍？' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，正好拿你试试新凑的手牌！' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '轰!!', text: '啥？！零战力破石头怎么震得铁井盖直跳？！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '卧槽！！一掌连翻阿满好几张，这掌风带劲啊！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'cool', panel: 'lid_bonds', text: '算你狠！教个扣角手法，但我老大石头绝不饶你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '嗡—', text: '兜里灰卡怎么越来越烫……行，谁来我接谁！' }
      ],
      postRiskyLine: '加了重厚卡还少一拍都掀穿？！哥我彻底服了！',
      crushLine: '阿满倒吸凉气：「哥！你都成大人物了还来炸我旧井盖，手下留情啊！」',
      crown: null
    },

    shade: {
      nodeId: 'shade',
      act: 1,
      triggerType: 'ambush',
      paperStyle: 'notebook',
      rankThreshold: 1,
      rival: '石头',
      avatarIdx: 1,
      place: '梧桐小区 · 三号楼树荫',
      pre: [
        { speaker: '跟班小孩', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '踏!!', text: '石头哥，就是这小子！刚在井盖把阿满拍懵了！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '啪!!', panel: 'rooftop_nine_suns', text: '敢动我小弟？接好撕页战书，今天别想过三号楼！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '两层糊死的硬厚叠卡，把那破石头交出来饶你走！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '完了！石头带人堵门又摆叠卡，新人肯定要栽！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '咔嚓!!',
          text: '就这两层硬纸？行，我让你先笑三秒！',
          choices: [
            {
              label: '就这两层硬纸？让你先笑三秒',
              reply: '就这两层糊起来的硬纸？行，我让你先笑三秒！',
              rivalReact: '哈？！好小子嘴挺硬！哥几个看着，今天非把你拍哭！',
              mood: 'angry',
              sfxWord: '轰!!'
            },
            {
              label: '把阿满叫上，省得我拍两趟',
              reply: '把你小弟阿满一起叫上吧，省得我待会儿多拍一趟！',
              rivalReact: '狂得没边了！全围紧了，看我叠纸加固压死他！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', sfxWord: '啪!!', panel: 'rooftop_nine_suns', text: '听说你把灰卡搓亮了？堵门照样拿厚卡压死你！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '快看！他那张破壳神卡和石头叠卡阵要硬碰硬了！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', text: '花架子顶个屁用！两层铁板糊死在这，有种来撬！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '硬碰硬正合我意，一记扣角送你上天！',
          choices: [
            {
              label: '两层不够，再多糊两层吧',
              reply: '就两层厚卡怕扛不住我破壳一掌，要不再糊两层？',
              rivalReact: '少瞧不起人！今天老子拼手疼也要守住三号楼！',
              mood: 'angry',
              sfxWord: '轰!!'
            },
            {
              label: '替阿满出头？一并收拾了',
              reply: '替阿满出头挺讲义气，那我就把你们师徒一并掀了！',
              rivalReact: '废话少说！蹲下接招，看谁先哭着收卡！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', text: '我又多糊了层硬纸板，今天绝不让你轻易撬开！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '糊十层也一样，摆出来让我炸穿！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '轰!!', text: '不可能！！我糊了两层浆糊的叠卡怎么全翻天了？！' },
        { speaker: '三号楼小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '炸了炸了！！三号楼擂主被新人一记扣角打穿了！' },
        { speaker: '阿满', role: 'crowd', avatarIdx: 0, mood: 'hype', text: '石头哥我没骗你吧！他那块破石头绝对邪门！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', panel: 'lid_bonds', text: '老子服气！这招斜切送你，滑梯坑小漆已经盯上你了！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '想踢馆的尽管递纸条，梧桐小区我奉陪到底！' }
      ],
      postRiskyLine: '连我压箱豪赌阵都一锅端？！三号楼我认栽！',
      crushLine: '石头赶紧护住厚卡盒：「大、大佬！三号楼树荫归您，我这就给您搬板凳！」',
      crown: {
        id: 'crown_shade',
        nodeId: 'shade',
        act: 1,
        badge: '反杀踢馆',
        title: '树荫破阵王！',
        subtitle: '石头带人堵门反被一锅端，六栋楼都在疯传你的扣角神掌！',
        unlockNote: '领悟手法「斜切」· 小漆机油战条与雨桐邀约接踵而至',
        accent: '#ffba49',
        panel: 'rooftop_nine_suns'
      }
    },

    slide: {
      nodeId: 'slide',
      act: 1,
      triggerType: 'letter',
      paperStyle: 'oil_note',
      rankThreshold: 2,
      rival: '小漆',
      avatarIdx: 6,
      place: '梧桐小区 · 滑梯沙坑',
      pre: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '刷—', panel: 'rooftop_vortex', text: '井盖边那张黑机油战条收到了吧？你还真敢赴约！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', text: '树荫傻大个算老几？我这滑梯铁板刚刷满机油膜！' },
        { speaker: '沙坑小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '嘘—', text: '三十多号人全挤过来了！小漆这滑溜油阵谁敢拍啊！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '满地机油配火星，今天免费请全场看场烟花！',
          choices: [
            {
              label: '刷满机油，正好帮你点火',
              reply: '铁板刷满机油太贴心了，正好省得我找引子点火！',
              rivalReact: '大言不惭！普通纸卡沾油就打滑，看你摔大跟头！',
              mood: 'angry',
              sfxWord: '刷!!'
            },
            {
              label: '贴油条装狠，摆齐压箱卡',
              reply: '派小孩贴张油条就想唬住我？把你压箱卡全摆齐！',
              rivalReact: '嘿嘿有胆！等会儿滑得你连卡边都摸不着别哭！',
              mood: 'smug',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '刷—', panel: 'rooftop_vortex', text: '哇哦，破石头亮金壳了？进我油阵照样脚底打滑！' },
        { speaker: '沙坑小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '那张卡发红发烫！碰上小漆的机油铁板不会炸锅吧！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '越烫越带劲！来来来，看谁先把滑梯沙坑点着！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '站远点小漆，别把你涂鸦帽檐给烤卷边了！',
          choices: [
            {
              label: '今天让你看场火浪烟花',
              reply: '刷这么厚煤油膜，今天请你免费看场冲天火浪！',
              rivalReact: '哈哈够狂！接我泼油造滑，炸得穿算你牛！',
              mood: 'hype',
              sfxWord: '刷!!'
            },
            {
              label: '把你油刷收好，要清场了',
              reply: '油刷先收背后吧，待会儿一拍下去连油带卡全上天！',
              rivalReact: '嘴炮谁都会打，拍得响才算本事，开局！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '嘿嘿，铁板又刷了新油膜，大佬再来炸一场过瘾！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好拿你这油锅再试试新卡手感！' }
      ],
      post: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '轰!!', text: '哇靠！！油膜遇火星直接砰地炸翻一整排？！' },
        { speaker: '沙坑围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '太帅了！！刚才那道火浪差点冲上滑梯铁顶棚！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '输得心服口服！巷口撑黄伞的雨桐刚拦路找你呢！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '连学霸都坐不住递方格纸了？走，去巷口会会她！' }
      ],
      postRiskyLine: '豪赌重卡都被火浪轰上天，你比二踢脚还猛！',
      crushLine: '小漆把油刷藏背后：「别点别点！上次的火浪把我滑梯漆都烤卷边了！」',
      crown: null
    },

    rain: {
      nodeId: 'rain',
      act: 1,
      triggerType: 'invite',
      paperStyle: 'grid_note',
      rankThreshold: 2,
      rival: '雨桐',
      avatarIdx: 3,
      place: '梧桐小区 · 巷口雨地',
      pre: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', sfxWord: '滴答—', panel: 'rain_bridge', text: '你来了。方格纸上记满你三场出掌，角度极反常。' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'smug', text: '蛮力与火星只能唬石头和小漆，我的覆膜水洼锁死真空。' },
        { speaker: '巷口小孩', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '六十多号人挤满屋檐了！学霸雨桐亲手设局测新人！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '而且你兜里那张卡在低鸣……亮出来让我亲自验算。' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '滋啦!!',
          text: '水洼导电又打滑，正好一记斜切穿烂你的算式！',
          choices: [
            {
              label: '算式再准，算过雷导水洼吗',
              reply: '你的力学公式写满本子，可算过水洼遇雷全员感电吗？',
              rivalReact: '哼，纸上谈兵谁不会？接得住泼水增膜再说大话！',
              mood: 'angry',
              sfxWord: '哗!!'
            },
            {
              label: '眼镜扶稳，别待会儿震歪',
              reply: '把眼镜扶稳点，我怕下一拍直接把你镜片震起雾！',
              rivalReact: '狂妄的实验样本……正好拿你检验我的镜面覆膜阵！',
              mood: 'cool',
              sfxWord: '咔嚓!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '嗡—', panel: 'rain_bridge', text: '那张卡竟然真破壳了……能量读数彻底超出我笔记本！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '但沾水覆膜靠的是大气压锁死，硬碰硬可不占便宜。' },
        { speaker: '巷口围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '屋檐底下挤爆了！破壳神卡对阵学霸镜面水洼阵！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '滋啦!!',
          text: '少念物理题了，看我斜切感电一串全掀！',
          choices: [
            {
              label: '今天给你算式添道超纲题',
              reply: '把钢笔拿好，今天我给你的方格本添道超纲雷电题！',
              rivalReact: '有意思，那我就看你怎么破我的泼水增膜！',
              mood: 'cool',
              sfxWord: '哗!!'
            },
            {
              label: '赢完你，直接去挑夏燃',
              reply: '收好你的水膜，赢完这局我就顺路去篮球场找夏燃！',
              rivalReact: '先跨过我这片巷口雨地，再谈挑战小区王吧！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '我重算了水膜摩擦系数，再来让我采集一组数据。' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '管你怎么算，一记斜切照样全穿！' }
      ],
      post: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '滋啦!!', text: '斜切冰壶顺带雷电破膜……我三页计算全盘作废了！' },
        { speaker: '巷口围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '雨桐学霸的眼镜真震歪了！全院现在只剩夏燃没打！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '我认输。这册「飞卡」与「4 种手工改卡」笔记送你！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '嗡—', text: '对了，夏燃刚在篮球场挂出红帖——全院百人都在等你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '正合我意！改完卡就登篮球场，今晚定梧桐老大！' }
      ],
      postRiskyLine: '少一拍还把豪赌重卡全电翘，我的算式彻底输给你了！',
      crushLine: '雨桐默默收起计算本：「你的力道早超我算式上限了……今天只求偷师一拍。」',
      crown: null
    },

    court: {
      nodeId: 'court',
      act: 1,
      triggerType: 'arena_call',
      paperStyle: 'red_banner',
      rankThreshold: 3,
      rival: '夏燃',
      avatarIdx: 2,
      place: '梧桐小区 · 傍晚篮球场',
      pre: [
        { speaker: '全院小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', panel: 'arena_duel_bow', text: '来了来了！百十号人把篮球场围了两层，新狠人登台！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '啪!!', text: '六栋楼全看着！今天不打暗局，就在中圈定梧桐老大！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'smug', text: '阿满石头雨桐全栽在你手里？那破石头真有这么神？' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '水洼油膜八卡全阵在此！赢我，北门我亲手替你推开！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '嗡—',
          text: '今晚过后，梧桐小区老大换我来当！',
          choices: [
            {
              label: '北门钥匙备好，八卡阵我全收',
              reply: '把北门钥匙掏出来吧，你这八卡全阵今晚我一锅端！',
              rivalReact: '哈哈哈哈好胆色！全院给我喊响，接我旋风压阵！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '是不是破石头，碎阵时低头看',
              reply: '是不是破石头，等你红框阵眼炸碎时自己低头看！',
              rivalReact: '狂得我热血直冲脑门！来，谁输谁让出梧桐王座！',
              mood: 'angry',
              sfxWord: '锵!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '全院百余小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', panel: 'arena_duel_bow', text: '快看那道银紫霞光！！他把破石头练破壳来挑夏燃了！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '锵!!', text: '破壳 SR 光芒？痛快！这才配站进我的中圈擂台！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '水油叠卡八卡压满，全院作证，接住我再谈称霸梧桐！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '把北门钥匙准备好，今晚我掀翻整个篮球场！',
          choices: [
            {
              label: '今晚掀翻中圈，明早踏出北门',
              reply: '今晚先掀翻你的中圈八卡阵，明天一早我就闯青藤街！',
              rivalReact: '够烈！全小区把嗓子喊哑，给我看紧这场王座战！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '让你亲眼见见它真正底劲',
              reply: '破壳只是第一层，今晚让你见识它真正的底劲！',
              rivalReact: '少藏着掖着，全力砸过来！看我旋风压阵挡不挡得住！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '梧桐新王回院切磋？正好让我报那一掌之仇！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，再来把篮球场炸响！' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '轰!!', panel: 'wutong_crown', text: '八卡压阵全炸穿了？！你身后那道金甲巨影是什么？！' },
        { speaker: '全院百余小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '新王诞生！！梧桐新老大！六栋楼以后全听你的！' },
        { speaker: '沈婆婆', role: 'aunt', avatarIdx: -1, mood: 'hype', panel: 'aunt_bags', text: '好小子！当年那张老卡，终于又在咱梧桐院里响起来了！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '北门替你推开了！青藤街区那帮狠人正等着你去炸！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', panel: 'street_dash', sfxWord: '嗡—', text: '梧桐只是起点——青藤街区，我带这张老卡来了！' }
      ],
      postRiskyLine: '豪赌局都把我九卡阵掀穿！梧桐六栋楼彻底服你了！',
      crushLine: '夏燃擦着汗苦笑：「梧桐老大回院巡场？行，六栋楼今天全给你喊好！」',
      crown: {
        id: 'crown_court',
        nodeId: 'court',
        act: 1,
        badge: '第一幕制霸',
        title: '称霸梧桐小区！',
        subtitle: '百余小孩围满篮球场高喊你的名字，身后古神将巨影震慑全院！',
        unlockNote: '解锁第二幕「青藤街区」· 伪标解禁二阶 UR 破壳',
        accent: '#ff7d3b',
        panel: 'wutong_crown'
      }
    },

    // -------------------- 第二幕：青藤街区（4 位对手） --------------------
    school: {
      nodeId: 'school',
      act: 2,
      triggerType: 'ambush',
      paperStyle: 'street_warn',
      rankThreshold: 4,
      rival: '飞仔',
      avatarIdx: 4,
      place: '青藤街区 · 实验小学后门',
      pre: [
        { speaker: '高年级跟班', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '嘘—', text: '飞哥，这就是刚赢夏燃的梧桐土老大？看着也不咋地！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', sfxWord: '啪!!', panel: 'wave_train', text: '站住！跨出北门不先拜码头，野路子也敢往青藤街闯？' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', text: '我这四角散阵专克蛮拍，过不了趁早滚回你老小区！' },
        { speaker: '放学学生', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '近两百人围过来了！实验小学飞仔带人跨街堵门踢馆！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗖!!',
          text: '散阵而已，拿飞卡把你全场串成糖葫芦！',
          choices: [
            {
              label: '过路费免谈，拿你散阵垫脚',
              reply: '过路费一毛没有，倒是你这四角散阵挺适合给我垫脚！',
              rivalReact: '找茬是吧？！高年级的站稳看好了，接我扫堂压角！',
              mood: 'angry',
              sfxWord: '啪!!'
            },
            {
              label: '放学别走，十秒清穿你后门',
              reply: '放学铃刚响别急着溜，十秒内把你后门卡阵串成糖葫芦！',
              rivalReact: '吹牛不打草稿！连夏燃都绕着我散阵走，放马过来！',
              mood: 'angry',
              sfxWord: '咔嚓!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', text: '大佬又路过小学后门？手痒再陪兄弟们过两招！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好帮我给残卡再攒点实战共鸣！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', sfxWord: '轰!!', text: '留场卡二段弹射？！卧槽你哪学来的邪门飞卡？！' },
        { speaker: '放学学生群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '飞仔被秒穿了！！梧桐小区出来的狠人名不虚传！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'hype', text: '服了大哥！刚看见文具街白砚送来火漆函，他盯上你了！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', panel: 'street_dash', text: '连神秘鉴卡师都递火漆函了？走，去文具街让他验货！' }
      ],
      postRiskyLine: '刚进街区就敢豪赌还赢穿？！大哥受我一拜！',
      crushLine: '飞仔立正敬礼：「大哥慢走！后门这帮高年级现在全是您的头号粉丝！」',
      crown: null
    },

    alley: {
      nodeId: 'alley',
      act: 2,
      triggerType: 'appraise',
      paperStyle: 'wax_seal',
      rankThreshold: 4,
      rival: '白砚',
      avatarIdx: 5,
      place: '青藤街区 · 文具一条街',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '咔嚓—', panel: 'appraise_shock', text: '火漆函没白发。隔着半条街，我都听见你那张卡在震鸣。' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'smug', text: '不过文具街假漆赝品多了去，过不了双池阵别碰秘藏柜。' },
        { speaker: '文具街摊主', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '稀奇！白砚亲自摆双池水膜阵验货，两百多人挤满巷口！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '标 N 却带古韵震动……亮出底牌，让我亲眼验验真伪！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '把你放大镜握稳了，待会儿别吓得手抖摔台灯！',
          choices: [
            {
              label: '握紧放大镜，待会儿别手抖',
              reply: '把放大镜握紧点，待会儿露出暗金底漆别吓得手抖！',
              rivalReact: '哼，敢在鉴卡师面前夸口？先接我双池覆水再谈真假！',
              mood: 'angry',
              sfxWord: '哗!!'
            },
            {
              label: '秘藏柜先腾空，今天我全看上',
              reply: '话放这儿，两分钟后你这秘藏柜门得亲自替我拉开！',
              rivalReact: '好大的口气！让我看看你的残卡究竟藏着几分古韵！',
              mood: 'cool',
              sfxWord: '锵!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '你那张古卡越看越离谱，再来打一盘让我瞧个明白！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '尽管掌眼，今天再让你开开眼界！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '嗡—', panel: 'appraise_shock', text: '等等！！卡缝里这缕暗金龙纹底漆……我竟然看走眼了！！' },
        { speaker: '文具街摊主', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '头一回见白砚捏放大镜手抖！那张残卡绝对是绝世孤品！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', text: '这不是废版错印……这是能叩响国运天外擂的封尘原胚！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '秘藏柜随你挑！去天桥夜市，高远正甩大钞叫板全街呢！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '国运天外擂……先揭了天桥悬赏，再一步步揭开真身！' }
      ],
      postRiskyLine: '豪赌冰壶一穿六还显暗金古芒，我彻底看傻了！',
      crushLine: '白砚推稳镜框低声叹道：「这等神卡气场，整条文具街再没人敢说个不字。」',
      crown: {
        id: 'crown_alley',
        nodeId: 'alley',
        act: 2,
        badge: '震动文具街',
        title: '鉴卡师都手抖了！',
        subtitle: '两百余摊主与玩家亲眼见证：白砚对着你的残卡暗金底漆彻底看直了眼！',
        unlockNote: '文具街秘藏包全面敞开 · 天桥夜市甩出重金悬赏令',
        accent: '#cba3ff',
        panel: 'appraise_shock'
      }
    },

    bridge: {
      nodeId: 'bridge',
      act: 2,
      triggerType: 'bounty',
      paperStyle: 'bounty_bill',
      rankThreshold: 4,
      rival: '高远',
      avatarIdx: 7,
      place: '青藤街区 · 天桥夜市',
      pre: [
        { speaker: '夜市围观客', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', panel: 'bounty_call', text: '让开让开！震动文具街的黑马真上天桥揭悬赏令了！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '啪!!', text: '哈哈来得好！十块大钞压在铁箱上，掀翻我阵全归你！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'smug', text: '我这油铁壁七连胜，夜风一吹轻卡上桥直接飞天！' },
        { speaker: '烤肠摊主', role: 'crowd', avatarIdx: -1, mood: 'shock', text: '三百多号人把天桥挤爆了，高远两拍加固谁破得了啊！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '七连胜今晚清零，这叠悬赏金我收走了！',
          choices: [
            {
              label: '烤肠别急着翻，一拍给你炸散',
              reply: '大叔烤肠别急着翻，看我借满地油斑一拍把铁壁炸散！',
              rivalReact: '小子眼够毒啊！那就别拖过两拍，接我铁壁重铸！',
              mood: 'hype',
              sfxWord: '锵!!'
            },
            {
              label: '十块大钞压稳，待会儿全归我',
              reply: '铁箱上那叠大钞压稳了，别待会儿被我掌风一起掀飞！',
              rivalReact: '狂得合我胃口！满桥兄弟作证，今晚硬碰硬炸痛快！',
              mood: 'angry',
              sfxWord: '轰!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '哈哈哈！敢来天桥再碰铁壁，我就喜欢硬骨头！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '少吹牛，把你那烤摊油铁阵摆出来！' }
      ],
      post: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'shock', sfxWord: '轰!!', text: '轰隆一下铁壁全碎？！我七连胜真断在你手里了！！' },
        { speaker: '夜市群众', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '天桥新狠人封神！！烤肠全焦了没人管，太燃了！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '痛快！悬赏全归你！快回头——少年宫使者亲自送帖了！' },
        { speaker: '少年宫使者', role: 'crowd', avatarIdx: -1, mood: 'cool', sfxWord: '锵!!', text: '青藤霸主陆峥亲签鎏金请柬，邀梧桐新王今夜登主擂！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', panel: 'rooftop_oath', text: '从巷口井盖一路炸到少年宫……陆峥，今晚我接帖赴约！' }
      ],
      postRiskyLine: '夜市豪赌一拍掀飞我铁壁，你小子真逆天了！',
      crushLine: '高远连忙抱拳大笑：「新王驾到！烤肠管够，千万别再一掌掀翻我铁桌了！」',
      crown: null
    },

    palace: {
      nodeId: 'palace',
      act: 2,
      triggerType: 'grand_letter',
      paperStyle: 'gold_edict',
      rankThreshold: 5,
      rival: '陆峥',
      avatarIdx: 8,
      place: '青藤街区 · 少年宫擂台',
      pre: [
        { speaker: '看台四百观众', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', panel: 'palace_glare', text: '少年宫主擂座无虚席！陆峥亲发鎏金红帖迎战黑马！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '嗡—', text: '从一毛废石头掀翻梧桐、横穿文具街与天桥，确实惊艳。' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'smug', text: '但江城大桥外才是修罗场——水电油火双阵眼在此验货！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '赢我，青藤之王归你，我也亲口告诉你天外擂的秘密。' },
        { speaker: '夏燃与白砚', role: 'crowd', avatarIdx: 2, mood: 'hype', text: '把咱整条街的牌风炸给他看！亮出那张古神卡的威风！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '青藤街区之王的位置，今晚我连卡带座一起拿！',
          choices: [
            {
              label: '江城见，今晚先掀你主擂',
              reply: '江城大桥我迟早要跨，今晚先拿你双阵眼当出征礼炮！',
              rivalReact: '好气魄！配得上我的黑金秘藏，四百人见证——开拍！',
              mood: 'hype',
              sfxWord: '锵!!'
            },
            {
              label: '废石头炸穿全街，轮到你了',
              reply: '一路笑我揣废卡的人全服了，陆峥，现在轮到你接掌！',
              rivalReact: '狂傲得像当年跨江的那批疯子！来，接我龙威压阵！',
              mood: 'angry',
              sfxWord: '轰!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '江城大桥请柬快到了，临行前再登主擂切磋一局？' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '正好热身，再把少年宫穹顶震一震！' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'shock', sfxWord: '轰!!', panel: 'palace_gate', text: '双阵眼全碎、穹顶震鸣……你那卡竟真是国运级古神卡！！' },
        { speaker: '看台四百余人', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '青藤新王诞生！！从一毛废石头打到少年宫封神！！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', text: '我输得心服口服！青藤之王归你，是时候揭开远方真相了。' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', panel: 'nation_eclipse', sfxWord: '嗡—', text: '江城联赛、全国馆，直到云端天外擂——那里才解封 SSR！' },
        { speaker: '沈婆婆', role: 'aunt', avatarIdx: -1, mood: 'hype', text: '去吧孩子，你手里的老卡沉睡十几年，等的就是这一天！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', panel: 'nation_eclipse', text: '这卡我炸定了！江城与云端天外擂，等着我掀翻天穹！' }
      ],
      postRiskyLine: '主擂豪赌都能绝杀我，整座江城都要因你震动了！',
      crushLine: '陆峥起身颔首：「青藤早已容不下你，这局权当为你跨江出征壮行！」',
      crown: {
        id: 'crown_palace',
        nodeId: 'palace',
        act: 2,
        badge: '第二幕巅峰',
        title: '青藤牌王封神！',
        subtitle: '少年宫主擂满场飞牌金门大开，四百余观众起立高呼你的名号！',
        unlockNote: '江城大桥联赛在望 · 最终 SSR 真身永久静待「云端天外擂 · 国运之战」',
        accent: '#ffcf4d',
        panel: 'palace_gate'
      }
    }
  };

  /* ==================== 里程碑加冕速查表 & 压制碾压台词表 ==================== */
  const CROWN_EVENTS = Object.fromEntries(
    Object.values(SCENES)
      .filter((s) => s.crown)
      .map((s) => [s.nodeId, s.crown])
  );

  const CRUSH_LINES = Object.fromEntries(
    Object.values(SCENES).map((s) => [s.nodeId, s.crushLine])
  );

  function getCrushLine(nodeId, state) {
    if (CRUSH_LINES[nodeId]) return CRUSH_LINES[nodeId];
    const rank = getRankInfo(state);
    return `围观小孩集体让路：「${rank.title}驾到，这片井盖谁还敢不服！」`;
  }

  /* ==================== 沈婆婆小卖部活人动态台词库（每档至少 3 句，≤28 字，支持点击必换词） ==================== */
  const AUNT_SHEN_LINES = {
    shop_intro: [
      { mood: 'hype', sfxWord: '叮铃—', panel: 'aunt_bags', text: '刚赢阿满吧？先去一毛筐摸漏货，再去柜台撕五毛包叠星！' },
      { mood: 'warm', sfxWord: '嘿—', panel: 'aunt_bags', text: '别光瞅柜台，左下红塑料筐压着沉手老货，一毛摸摸手气！' },
      { mood: 'hype', sfxWord: '叮铃—', text: '零花钱别捂发霉喽，先撕两包叠出金星，再去收拾石头！' }
    ],
    peel_ready: [
      { mood: 'shock', sfxWord: '嗡—', panel: 'kiosk_omen', text: '嘶，书包怎么滋滋发烫？老灰卡共鸣满了，快回卡册破壳！' },
      { mood: 'hype', sfxWord: '嗡—', panel: 'kiosk_omen', text: '婆婆眼神毒着呢，你兜里残卡漏金缝啦，赶紧擦漆亮真身！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: 'aunt_bags', text: '那张破石头直颤悠！趁热回书包卡册把假漆搓干净吧！' }
    ],
    star_up: [
      { mood: 'hype', sfxWord: '锵!!', text: '啧啧，同名卡叠出金星啦！这手气，今晚巷口没你对手！' },
      { mood: 'warm', sfxWord: '叮铃—', text: '好家伙又升星！力道涨得明明白白，拍厚卡像拍豆腐！' },
      { mood: 'hype', sfxWord: '嘿—', text: '金星一闪力道暴涨，这回看谁还敢拿厚纸板糊弄你！' }
    ],
    bin_fake: [
      { mood: 'shock', sfxWord: '嗡—', panel: 'aunt_bags', text: '哎呀专挑沉手老货！压箱底十年的破卡居然认你为主？' },
      { mood: 'mystery', sfxWord: '嗡—', panel: 'kiosk_omen', text: '这批老灰卡搁筐底十几年，独独到你手里才发烫！' },
      { mood: 'hype', sfxWord: '嘿—', panel: 'aunt_bags', text: '好眼力！超十一克带金缝的，全巷就你一抓一个准！' }
    ],
    bin_normal: [
      { mood: 'warm', sfxWord: '嘿—', text: '一毛钱买不了吃亏，攒两张同名照样叠星，婆婆不坑娃！' },
      { mood: 'warm', sfxWord: '叮铃—', text: '别小看散卡筐，当年老牌王靠一毛卡叠满三星打穿全院！' },
      { mood: 'warm', sfxWord: '嘿—', text: '挑顺手的拿，凑齐碎片自动升星，比买橘子冰棍还划算！' }
    ],
    broke: [
      { mood: 'tease', sfxWord: '哼—', text: '哟，兜比脸还干净？小卖部概不赊账，赢了钱再来搓包！' },
      { mood: 'tease', sfxWord: '嘿—', text: '想空手套五毛包呀？去井盖连炸两局彩池揣兜再来！' },
      { mood: 'tease', sfxWord: '哼—', text: '钱不够别扒玻璃柜啦，赢完阿满石头再来请婆婆数钢镚！' }
    ],
    pot_ready: [
      { mood: 'warm', sfxWord: '叮铃—', text: '连炸彩池滚那么肥还不揣兜？落袋换两包叠星更稳当！' },
      { mood: 'hype', sfxWord: '嘿—', text: '外面彩池越滚越烫手，见好就收换几包狠货不香吗？' },
      { mood: 'warm', sfxWord: '叮铃—', text: '连胜劲头真猛！落袋搓包叠完星，回去把彩池滚更大！' }
    ],
    after_palace: [
      { mood: 'hype', sfxWord: '哗—', panel: 'nation_eclipse', text: '青藤牌王还来蹲一毛筐？喝瓶橘子汽水，江城还在前头呢！' },
      { mood: 'warm', sfxWord: '嘿—', panel: 'palace_gate', text: '整条青藤街都在传你封王，婆婆这红白雨棚都沾光喽！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: 'nation_eclipse', text: '莫骄傲小子，跨过江城大桥老怪物多着呢，多备狠卡！' }
    ],
    after_alley: [
      { mood: 'hype', sfxWord: '嘿—', text: '连文具街眼睛长头顶的白砚都手抖了？婆婆没看走眼！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: 'appraise_shock', text: '白砚肯把秘藏柜全敞开，说明你兜里老卡真惊着他啦！' },
      { mood: 'hype', sfxWord: '叮铃—', text: '整条文具街传爆了！多叠几颗星，高远在天桥叫板呢！' }
    ],
    after_court: [
      { mood: 'hype', sfxWord: '锵!!', panel: 'wutong_crown', text: '六栋楼全服你啦！柜台底下这批青藤秘藏包专门留给新王！' },
      { mood: 'warm', sfxWord: '哗—', panel: 'aunt_bags', text: '篮球场百人喊你老大，婆婆在棚底下听得眼眶都热乎喽！' },
      { mood: 'hype', sfxWord: '叮铃—', text: '出了梧桐北门高手如云，别省那两块钱，直接上秘藏包吧！' }
    ],
    after_shade: [
      { mood: 'warm', sfxWord: '嘿—', panel: 'aunt_bags', text: '把三号楼石头那铁板凳掀啦？真有当年老巷牌王的狠劲！' },
      { mood: 'tease', sfxWord: '叮铃—', text: '石头刚灰头土脸走过棚口呢！快补货，小漆可鬼精着！' },
      { mood: 'warm', sfxWord: '嘿—', text: '反杀踢馆别松劲，右下铁皮改卡盒也能给主力加狠料！' }
    ],
    after_lid: [
      { mood: 'warm', sfxWord: '叮铃—', text: '阿满灰溜溜喊石头去喽！快撕两包补手牌，别叫人堵门！' },
      { mood: 'hype', sfxWord: '嗡—', panel: 'aunt_bags', text: '一掌把旧井盖拍得嗡嗡响，那块一毛石头果然挑对人啦！' },
      { mood: 'warm', sfxWord: '嘿—', text: '刚赚零花钱先摸红筐再撕五毛包，石头厚卡可不好惹！' }
    ],
    default: [
      { mood: 'warm', sfxWord: '叮铃—', text: '放学啦？五毛包码齐了，一毛筐昨晚刚倒进批沉手老货！' },
      { mood: 'warm', sfxWord: '嘿—', text: '同名卡自动叠星，平平无奇的旧卡叠满照样拍出响雷！' },
      { mood: 'warm', sfxWord: '叮铃—', text: '别光顾着拆包，右下铁皮改卡盒装个改件力道涨一大截！' },
      { mood: 'mystery', sfxWord: '嗡—', text: '老规矩，五毛最高SR，真正SSR只在国运天外擂！' }
    ]
  };

  let auntLastText = '';
  let auntCycleTick = 0;

  function resolveAuntBucket(state, ctx) {
    const cleared = Array.isArray(state?.clearedNodes) ? state.clearedNodes : [];
    if (ctx && ctx !== 'enter' && AUNT_SHEN_LINES[ctx]) {
      return AUNT_SHEN_LINES[ctx];
    }
    if (state && !state.shopIntroDone && cleared.includes('lid')) {
      return AUNT_SHEN_LINES.shop_intro;
    }
    if (host.V4World?.getReadyFakes && state && host.V4World.getReadyFakes(state).length > 0) {
      return AUNT_SHEN_LINES.peel_ready;
    }
    if (state && (Number(state.moneyMao) || 0) < 5 && (Number(state.freePacks) || 0) <= 0) {
      return AUNT_SHEN_LINES.broke;
    }
    if (state?.pot && state.pot.mao >= 10) {
      return AUNT_SHEN_LINES.pot_ready;
    }
    if (cleared.includes('palace')) return AUNT_SHEN_LINES.after_palace;
    if (cleared.includes('alley')) return AUNT_SHEN_LINES.after_alley;
    if (cleared.includes('court') || (Number(state?.act) || 1) >= 2) return AUNT_SHEN_LINES.after_court;
    if (cleared.includes('shade')) return AUNT_SHEN_LINES.after_shade;
    if (cleared.includes('lid')) return AUNT_SHEN_LINES.after_lid;
    return AUNT_SHEN_LINES.default;
  }

  /**
   * 获取沈婆婆小卖部活人动态台词
   * 支持：
   * - getAuntShenLine(state, 'enter')
   * - getAuntShenLine(state, { context: 'shop_intro', cycle: true, excludeText: '...' })
   * - getAuntShenLine(state, 'after_lid', { cycle: true, excludeText: '...' })
   */
  function getAuntShenLine(state, contextOrOpts = 'enter', extraOpts = null) {
    const opts = (contextOrOpts && typeof contextOrOpts === 'object')
      ? contextOrOpts
      : (extraOpts && typeof extraOpts === 'object' ? extraOpts : {});
    const ctx = typeof contextOrOpts === 'string'
      ? contextOrOpts
      : (opts.context || opts.type || 'enter');
    const isCycle = !!opts.cycle;
    const excludeText = typeof opts.excludeText === 'string' ? opts.excludeText.trim() : '';

    const primaryBucket = resolveAuntBucket(state, ctx);
    let pool = primaryBucket.slice();

    // 点击轮播或要求避重时，并入 default 池保证丰富多句，永不卡死在单句
    if (isCycle || excludeText) {
      const seenTexts = new Set(pool.map((x) => x.text));
      for (const item of AUNT_SHEN_LINES.default) {
        if (!seenTexts.has(item.text)) {
          pool.push(item);
          seenTexts.add(item.text);
        }
      }
    }

    const baseSeed = (Number(state?.rumorIdx) || 0) + (Number(state?.stats?.totalWins) || 0) + (Number(state?.moneyMao) || 0);
    if (isCycle) auntCycleTick += 1;
    const seed = isCycle ? (baseSeed + auntCycleTick) : baseSeed;
    const startIdx = (!isCycle && !excludeText && primaryBucket === AUNT_SHEN_LINES.shop_intro)
      ? 0
      : (Math.abs(Math.round(seed)) % Math.max(1, pool.length));

    const avoid = excludeText || (isCycle ? auntLastText : '');
    let picked = pool[startIdx] || AUNT_SHEN_LINES.default[0];
    if (avoid && pool.length > 1 && picked.text === avoid) {
      for (let offset = 1; offset < pool.length; offset++) {
        const cand = pool[(startIdx + offset) % pool.length];
        if (cand && cand.text !== avoid) {
          picked = cand;
          break;
        }
      }
    }

    auntLastText = picked.text;
    return {
      speaker: '沈婆婆',
      role: 'aunt',
      avatarIdx: -1,
      tag: '老江湖奶奶',
      mood: picked.mood || 'warm',
      sfxWord: picked.sfxWord || '叮铃—',
      panel: picked.panel || null,
      text: picked.text
    };
  }

  /* ==================== 井盖围观实时起哄弹幕（getCrowdCheer） ==================== */
  const CROWD_CHEERS = {
    sweet: [
      '手掌带风啊哥们！这声巧劲清脆得像放炮！',
      '好家伙正中翡翠窗，井盖铁皮都在嗡嗡颤！',
      '快看他压腕得多稳，这哪是新人手法啊！',
      '这一拍听声就知道稳了，对面要糟！',
      '啪的一声直冲天灵盖，掌风太毒了！'
    ],
    multi_flip: [
      '卧槽连翻三张！！这还是人手拍出来的？！',
      '一掌全掀飞了！后排站稳别被风浪吹倒！',
      '炸了炸了！！对面卡阵直接缺了一大块！',
      '连环起飞！刚才那股风刮得我刘海都竖起来了！',
      '谁说一毛废卡没劲的？快出来挨打！！'
    ],
    interrupt: [
      '帅呆了！直接把对面蓄力大招拍哑火了！',
      '红框阵眼当场掀飞，对面脸色瞬间煞白！',
      '神预判破招！一巴掌把对面干沉默了！',
      '哈哈哈叫他摆架子，阵眼直接炸成纸花！',
      '破招打断！！全院起哄声快掀翻屋顶了！'
    ],
    gap_cup: [
      '精准灌进翘边风口！那张卡直接原地起飞！',
      '风口吃得太死了，卡面翻得都拉出残影了！',
      '教科书级拱掌灌风，对面看得目瞪口呆！'
    ],
    oil_fire: [
      '轰隆起火浪了！油膜全炸上天，太燃了！',
      '跟放二踢脚似的，火炸油膜一整排全掀翻！',
      '好烫的气浪！！小漆看了都要直呼内行！'
    ],
    water_volt: [
      '水洼冒电花了！贴地覆膜全被震得直翘！',
      '雷导水洼一串全麻！学霸真空阵秒散架！',
      '滋啦一声全桌起翘，这反应也太爽了吧！'
    ],
    iron_impact: [
      '哐当连弹撞飞！像打玻璃弹珠一样爽爆！',
      '重铁震波！连旁边没碰到的卡都震翘了！',
      '硬碰硬直接砸散叠堆，铁系就该这么横！'
    ],
    kill: [
      '绝杀清桌！！全场起立鼓掌！！',
      '赢麻了！对面一张没留，脸都憋白了！',
      '石头脸色都白了！这新人简直是井盖推土机！',
      '封神一掌！！明天全校都要传爆这一局！',
      '最后一拍直接清场，送对面回家写作业！'
    ],
    comeback: [
      '背水一搏气势拉满！全场心脏都要停跳了！',
      '别眨眼！主角要爆气绝地翻盘了！',
      '空气怎么突然变烫了？！这是要逆天翻盘！'
    ],
    myth: [
      '刚才卡背闪过一道金甲巨影！我没眼花吧？！',
      '那哪是一毛破石头，分明藏着古神将啊！',
      '全体静音三秒！井盖上居然浮出神光了！'
    ],
    default: [
      '好掌风！围观圈又挤进来十几个小孩！',
      '继续继续！今天非看个炸穿全场不可！',
      '卧槽这局太炸了，谁把冰棍先帮我拿着！'
    ]
  };

  let cheerCursor = 0;

  function getCrowdCheer(eventType = 'default', opts = {}) {
    const alias = {
      multi: 'multi_flip',
      combo: 'multi_flip',
      clear: 'kill',
      finish: 'kill',
      synergy: 'gap_cup',
      awaken: 'myth'
    };
    const key = alias[eventType] || eventType;
    const pool = CROWD_CHEERS[key] || CROWD_CHEERS.default;
    const idx = typeof opts.seed === 'number'
      ? Math.abs(Math.round(opts.seed)) % pool.length
      : (cheerCursor++) % pool.length;

    let line = pool[idx];
    const rivalName = opts.rival || (opts.nodeId && SCENES[opts.nodeId]?.rival) || '';
    if (key === 'multi_flip' && Number(opts.flips) >= 2 && idx === 0) {
      line = `卧槽一掌连翻 ${Math.round(opts.flips)} 张！！这还是人手拍出来的？！`;
    } else if (key === 'kill' && rivalName && idx === 2) {
      line = `${rivalName}脸色都白了！这新人简直是井盖推土机！`;
    } else if (key === 'interrupt' && rivalName && idx === 1) {
      line = `红框阵眼当场掀飞，${rivalName}脸色瞬间煞白！`;
    }
    return line;
  }

  /* ==================== 随名声递增的路人议论池（保持 tier 0~4 兼容 + 融入 7 阶位阶吹捧） ==================== */
  const CHATTER_TIERS = [
    [
      '院口小孩嗤笑：「揣张战力 0 的破石头也敢蹲井盖？」',
      '二楼发小起哄：「阿满一掌就能送你回家写作业！」',
      '跳房子小孩偷笑：「一毛筐淘来的废纸，风一吹就飞吧？」'
    ],
    [
      '三号楼小孩惊呼：「就是他！堵门踢馆的石头反被掀翻了！」',
      '树荫下议论纷纷：「那张一毛破石头咋把铁井盖震得直抖？」',
      '院里小孩围上来：「教教我呗！刚才那招扣角灌风太帅了！」'
    ],
    [
      '梧桐小孩尖叫：「老大出门了！百人围观下夏燃都让位了！」',
      '实验小学门口议论：「梧桐新王跨北门了，飞仔敢去堵路？」',
      '小卖部传疯了：「六栋楼全服了，他那老灰卡背后有金影！」'
    ],
    [
      '文具街摊主咂舌：「连白砚都手抖了，那残卡绝对是孤品！」',
      '天桥烤摊沸腾：「高远十块悬赏被他轰穿了，少年宫要变天！」',
      '街区小孩跟了一路：「大哥签个名！我也要练你那连弹飞卡！」'
    ],
    [
      '少年宫看台沸腾：「青藤牌王来了！四百人都在等看神卡！」',
      '全街区疯狂膜拜：「陆峥双阵眼都碎了，江城联赛非你莫属！」',
      '江城大桥传来风声：「听说青藤出了尊准国运黑马，专炸大牛！」'
    ]
  ];

  function cloneFrames(frames) {
    return (frames || []).map((f) => ({
      ...f,
      ...(Array.isArray(f.choices) ? { choices: f.choices.map((c) => ({ ...c })) } : {})
    }));
  }

  /**
   * 玩家选择装逼回怼二选一后，生成无缝插入的 2 帧（主角回怼 + 对手变脸反应）
   */
  function resolveChoiceFrames(frame, choiceIdx = 0, sceneMeta = {}) {
    if (!frame || !Array.isArray(frame.choices) || !frame.choices.length) return [];
    const safeIdx = Math.max(0, Math.min(frame.choices.length - 1, Math.round(Number(choiceIdx) || 0)));
    const ch = frame.choices[safeIdx];
    const rivalName = sceneMeta.rival || '对手';
    const rivalAvatar = typeof sceneMeta.avatarIdx === 'number' ? sceneMeta.avatarIdx : 0;

    return [
      {
        speaker: '你',
        role: 'player',
        avatarIdx: -1,
        mood: ch.playerMood || 'cool',
        sfxWord: ch.playerSfx || '哼—',
        text: ch.reply || ch.label || ''
      },
      {
        speaker: rivalName,
        role: 'rival',
        avatarIdx: rivalAvatar,
        mood: ch.mood || 'angry',
        sfxWord: ch.sfxWord || '咔嚓!!',
        text: ch.rivalReact || '好小子嘴挺硬，看招！'
      }
    ];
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
    if (cleared.includes('palace') || rep >= 305) return 4;
    if (cleared.includes('alley') || cleared.includes('bridge') || rep >= 165) return 3;
    if (cleared.includes('court') || act >= 2 || rep >= 115) return 2;
    if (cleared.includes('shade') || cleared.includes('lid') || rep >= 16) return 1;
    return 0;
  }

  function isCrushMatch(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc || !state) return false;
    const cleared = Array.isArray(state.clearedNodes) && state.clearedNodes.includes(nodeId);
    if (!cleared) return false;
    const rank = getRankInfo(state);
    return rank.level >= (sc.rankThreshold || 0) + 2;
  }

  /**
   * 获取战前漫画分镜（4~6 帧 + 装逼回怼二选一 + 剧场版插画）
   * 100% 兼容旧签名返回结构：{ nodeId, act, rival, avatarIdx, place, isRematch, frames, ... }
   */
  function getPreScene(nodeId, state) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const cleared = Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId);
    const maxPeel = getHighestFakePeelStage(state);
    const isCrush = isCrushMatch(nodeId, state);

    let frames;
    if (cleared && sc.preRematch) {
      frames = cloneFrames(sc.preRematch);
      if (isCrush && sc.crushLine) {
        frames[0] = {
          ...frames[0],
          mood: 'shock',
          sfxWord: '嘘—',
          text: sc.crushLine.replace(/^[^「]+「/, '').replace(/」$/, '')
        };
      }
    } else if (sc.act === 1 && maxPeel >= 1 && sc.preAwakened) {
      frames = cloneFrames(sc.preAwakened);
    } else {
      frames = cloneFrames(sc.pre);
    }

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      triggerType: sc.triggerType,
      paperStyle: sc.paperStyle,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      place: sc.place,
      isRematch: cleared,
      isCrush,
      crushLine: getCrushLine(nodeId, state),
      dispatch: getDispatchEvent(nodeId),
      frames
    };
  }

  /**
   * 获取战后打脸分镜（4~6 帧 + 剧场版插画 + 加冕横幅）
   * 100% 兼容旧签名返回结构：{ nodeId, act, rival, avatarIdx, place, firstClear, frames, crown, ... }
   */
  function getPostScene(nodeId, state, meta = {}) {
    const sc = SCENES[nodeId];
    if (!sc) return null;
    const frames = cloneFrames(sc.post);

    if (meta && meta.risky && sc.postRiskyLine && frames.length > 0) {
      frames[0] = {
        ...frames[0],
        mood: 'shock',
        sfxWord: '轰!!',
        text: sc.postRiskyLine
      };
    }

    const firstClear = meta && typeof meta.firstClear === 'boolean'
      ? meta.firstClear
      : !(Array.isArray(state?.clearedNodes) && state.clearedNodes.includes(nodeId));

    const crowdCount = host.V4World?.getCrowdCount ? host.V4World.getCrowdCount(state) : (Number(state?.crowdCount) || 0);

    return {
      nodeId: sc.nodeId,
      act: sc.act,
      triggerType: sc.triggerType,
      rival: sc.rival,
      avatarIdx: sc.avatarIdx,
      place: sc.place,
      firstClear,
      crowdCount,
      crowdCheer: getCrowdCheer('kill', { rival: sc.rival, nodeId }),
      frames,
      crown: getCrownEvent(nodeId, firstClear)
    };
  }

  function getCrownEvent(nodeId, firstClear = true) {
    if (!firstClear) return null;
    const sc = SCENES[nodeId];
    if (!sc || !sc.crown) return null;
    return {
      ...sc.crown,
      panelObj: sc.crown.panel ? getScenePanel(sc.crown.panel) : null
    };
  }

  function getStreetChatterPool(state) {
    const tier = getChatterTier(state);
    const rank = getRankInfo(state);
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

    const crowd = host.V4World?.getCrowdCount ? host.V4World.getCrowdCount(state) : (Number(state?.crowdCount) || 0);
    if (crowd >= 16) {
      pool.push(`巷口围观已达 ${crowd} 人：「${rank.title}出场了，快占前排看掌风！」`);
    }

    const maxPeel = getHighestFakePeelStage(state);
    if (maxPeel >= 2) {
      pool.push('路人倒吸凉气：「那哪是破石头，碎钻金光闪得整条街都看傻了！」');
    }

    if (Array.isArray(rank.cheers)) {
      for (const line of rank.cheers) {
        if (!pool.includes(line)) pool.push(line);
      }
    }

    const tierLines = CHATTER_TIERS[tier] || CHATTER_TIERS[0];
    for (const line of tierLines) {
      if (!pool.includes(line)) pool.push(line);
    }
    return pool;
  }

  function getStreetChatter(state) {
    const pool = getStreetChatterPool(state);
    const idx = Math.max(0, Number(state?.rumorIdx) || 0) % Math.max(1, pool.length);
    return pool[idx] || CHATTER_TIERS[0][0];
  }

  host.V4Story = {
    // 兼容旧版导出
    BATTLE_NODE_IDS,
    SCENES,
    CROWN_EVENTS,
    CHATTER_TIERS,
    getChatterTier,
    getPreScene,
    getPostScene,
    getCrownEvent,
    getStreetChatterPool,
    getStreetChatter,

    // v4.4.0 剧场版插画、战书踢馆、教程、7 阶位阶、沈婆婆活人台词与围观弹幕
    SCENE_SHEETS,
    SCENE_PANELS,
    getScenePanel,
    CHAPTER_INTERLUDES,
    getChapterInterlude,
    PAPER_STYLES,
    DISPATCH_EVENTS,
    DISPATCH_MAP,
    getDispatchEvent,
    RANKS,
    getRankInfo,
    TUTORIAL_STEPS,
    getTutorialStep,
    AUNT_SHEN_LINES,
    getAuntShenLine,
    CRUSH_LINES,
    getCrushLine,
    CROWD_CHEERS,
    getCrowdCheer,
    resolveChoiceFrames,
    isCrushMatch
  };
})(globalThis);
