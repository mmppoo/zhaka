/* 《这卡我炸定了》v5.0.0 · 接地气老院子逆袭剧本、《炽灵纪元 · 潮兽卡》语境、P5 预告战书与全城热议弹幕
 * 挂载：window.V4Story / globalThis.V4Story
 * 核心设计：
 * - 从放学后夕阳老院子井盖边一步步拍穿老院子、跨进青藤街区、直指远景云端国运天外擂
 * - 彻底清零旧版神话文本与拉伸扭曲的 2x3 宫格幕间图，全部对手立绘统一使用独立高清单图 assets/rivals/r0~r8.webp
 * - 保留 100% 旧导出兼容，新增 getRivalPortrait(idx) 与全城贴吧/院口热议弹幕 getHotComments(nodeId, meta)
 */
(function (host) {
  'use strict';

  const BATTLE_NODE_IDS = ['lid', 'shade', 'slide', 'rain', 'court', 'school', 'alley', 'bridge', 'palace'];

  /* ==================== 独立高清单图立绘路径（零宫格缝隙、零拉伸） ==================== */
  const RIVAL_PORTRAITS = [
    'assets/rivals/r0.webp',
    'assets/rivals/r1.webp',
    'assets/rivals/r2.webp',
    'assets/rivals/r3.webp',
    'assets/rivals/r4.webp',
    'assets/rivals/r5.webp',
    'assets/rivals/r6.webp',
    'assets/rivals/r7.webp',
    'assets/rivals/r8.webp'
  ];
  const HERO_PORTRAIT = 'assets/hero-portrait.webp';
  const AUNT_PORTRAIT = 'assets/aunt-shen.webp';

  function getRivalPortrait(idx) {
    const n = Number(idx);
    if (!Number.isFinite(n) || n < 0) return RIVAL_PORTRAITS[0];
    const safe = Math.max(0, Math.min(RIVAL_PORTRAITS.length - 1, Math.floor(n)));
    return RIVAL_PORTRAITS[safe];
  }

  /* ==================== 彻底废弃旧 2x3 拉伸宫格图（保留兼容空表与 null 返回） ==================== */
  const SCENE_SHEETS = {};
  const SCENE_PANELS = {};

  function getScenePanel(_panelId) {
    return null;
  }

  /* ==================== 精炼电影独白幕间（已废弃 ch_prologue，开局前 30 秒直入夕阳老院子） ==================== */
  const CHAPTER_INTERLUDES = [
    {
      id: 'ch_aunt_secret',
      act: 1,
      mode: 'monologue',
      badge: '幕间 · 老院子烟火',
      title: '红塑料筐底下的发烫废卡',
      subtitle: '沈婆婆擦着玻璃柜台，眼角闪过一丝藏不住的笑意',
      panels: [],
      lines: [
        '放学后的红白雨棚亮起暖黄灯泡，沈婆婆把一毛筐往你手边推了推。',
        '「标着 0 战力的《灰壳残麟》搁筐底三年没人要，偏偏到你掌心烫得冒红光——咱这老院子，很快装不下你喽。」'
      ]
    },
    {
      id: 'ch_wutong_king',
      act: 2,
      mode: 'monologue',
      badge: '第一幕制霸 · 走出老院子',
      title: '百人呐喊！新老大推开北门',
      subtitle: '从旧井盖一路拍穿傍晚篮球场，青藤街区向你敞开更大舞台',
      panels: [],
      lines: [
        '夏燃八卡全阵在晚霞里轰然炸散，六栋楼一百多号小孩把你的名字喊遍整个老院子！',
        '铁门吱呀推开，门外实验小学、文具一条街、天桥夜市与少年宫的狠人，早就盯着你兜里那张残卡摩拳擦掌。'
      ]
    },
    {
      id: 'ch_appraise_truth',
      act: 2,
      mode: 'monologue',
      badge: '幕间 · 零号母版钢印',
      title: '鉴卡师白砚手抖揭开的秘密',
      subtitle: '放大镜下，斑驳灰漆裂缝里竟压着首印厂失踪的「ZERO-00」钢印',
      panels: [],
      lines: [
        '向来眼高于顶的文具街鉴卡师白砚头一回捏不稳放大镜，嗓音都在打颤。',
        '「这不是五毛包错版废纸……这是《炽灵纪元》当年流落民间的零号潮灵母版残卡！」'
      ]
    },
    {
      id: 'ch_palace_finale',
      act: 2,
      mode: 'monologue',
      badge: '第二幕巅峰 · 青藤街区之王',
      title: '四百人沸腾！直指云端天外擂',
      subtitle: '街区王座只是序曲，真正的终极 SSR 真身静候国运天外擂唤醒',
      panels: [],
      lines: [
        '少年宫穹顶掌声雷动，陆峥双阵眼碎裂认输，整座青藤街区彻底拜服在你的掌风之下！',
        '江城大桥与全国赛场已在前方——唯有踏上云端天外擂 · 国运之战，才能唤醒《烬世煌麟 · 零号》终极 SSR 真身！'
      ]
    }
  ];

  function getChapterInterlude(chapterId) {
    if (!chapterId || chapterId === 'ch_prologue') return null;
    const ch = CHAPTER_INTERLUDES.find((c) => c.id === chapterId);
    if (!ch) return null;
    return {
      ...ch,
      panels: [],
      panelObjs: []
    };
  }

  /* ==================== P5 预告战书样式表 & 9 大接地气登门战书事件 ==================== */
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

  const DISPATCH_EVENTS = [
    {
      id: 'dispatch_lid',
      nodeId: 'lid',
      act: 1,
      triggerType: 'tease',
      kind: '发小邀拍',
      badge: '放学夕阳 · 老院子旧井盖',
      stamp: '开拍',
      rival: '阿满',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      paperStyle: 'chalk',
      place: '梧桐老院子 · 旧井盖',
      title: '阿满叼着冰棍在井盖边喊你开拍！',
      quote: '噗！真花一毛从沈婆婆筐里淘了张标 0 的《灰壳残麟》？别愣着啦，蹲下哥摆三张逗你玩，顺便教你咋灌风！',
      acceptText: '蹲旧井盖，拍飞他的冰棍！',
      scenePanel: null,
      requiresCleared: []
    },
    {
      id: 'dispatch_shade',
      nodeId: 'shade',
      act: 1,
      triggerType: 'ambush',
      kind: '堵门战书',
      badge: '第一张预告战书 · 三号楼口',
      stamp: '战书',
      rival: '石头',
      avatarIdx: 1,
      portrait: getRivalPortrait(1),
      paperStyle: 'notebook',
      place: '梧桐老院子 · 三号楼树荫',
      title: '石头带俩小弟堵门，啪地拍出黑红作业本战书！',
      quote: '听说新人把院口掀翻了？接好我涂了一节课的预告战书——敢把阿满拍懵，今晚三号楼拿我叠卡阵验验你几斤几两！',
      acceptText: '扯下战书，三号楼硬刚！',
      scenePanel: null,
      requiresCleared: ['lid']
    },
    {
      id: 'dispatch_slide',
      nodeId: 'slide',
      act: 1,
      triggerType: 'letter',
      kind: '机油战书',
      badge: '滑梯沙坑 · 机油挑衅条',
      stamp: '挑衅',
      rival: '小漆',
      avatarIdx: 6,
      portrait: getRivalPortrait(6),
      paperStyle: 'oil_note',
      place: '梧桐老院子 · 滑梯沙坑',
      title: '井盖沿被贴了张黑漆漆的机油战书！',
      quote: '石头那堆死沉厚纸板算啥本事？小爷在滑梯铁板刷满自行车机油，敢不敢来跟我的《焰拳火猴》碰一碰！',
      acceptText: '撕下油条，滑梯沙坑赴约',
      scenePanel: null,
      requiresCleared: ['shade']
    },
    {
      id: 'dispatch_rain',
      nodeId: 'rain',
      act: 1,
      triggerType: 'invite',
      kind: '测卡邀约',
      badge: '黄伞拦路 · 学霸方格测卡函',
      stamp: '测卡',
      rival: '雨桐',
      avatarIdx: 3,
      portrait: getRivalPortrait(3),
      paperStyle: 'grid_note',
      place: '梧桐老院子 · 巷口雨地',
      title: '撑黄伞的学霸雨桐递来一张工整方格纸！',
      quote: '我记了你前三局所有出掌落点——你兜里那张标 0 的《灰壳残麟》每次触地都在低频共振，来巷口雨地让我亲手测测！',
      acceptText: '接下方格函，巷口雨地应约',
      scenePanel: null,
      requiresCleared: ['shade', 'slide']
    },
    {
      id: 'dispatch_court',
      nodeId: 'court',
      act: 1,
      triggerType: 'arena_call',
      kind: '全院叫阵',
      badge: '称霸老院子 · 篮球场猩红战帖',
      stamp: '决战',
      rival: '夏燃',
      avatarIdx: 2,
      portrait: getRivalPortrait(2),
      paperStyle: 'red_banner',
      place: '梧桐老院子 · 傍晚篮球场',
      title: '老院子大姐头夏燃在篮架挂起红战帖点名！',
      quote: '六栋楼一百多号小孩全围满中圈了！阿满石头雨桐全栽你手里，今晚敢不敢上篮球场，一战定谁才是梧桐老院子老大！',
      acceptText: '踏进中圈，今晚称霸老院子！',
      scenePanel: null,
      requiresCleared: ['shade', 'slide', 'rain']
    },
    {
      id: 'dispatch_school',
      nodeId: 'school',
      act: 2,
      triggerType: 'ambush',
      kind: '跨街踢馆',
      badge: '踏出院门 · 青藤街区下马威',
      stamp: '踢馆',
      rival: '飞仔',
      avatarIdx: 4,
      portrait: getRivalPortrait(4),
      paperStyle: 'street_warn',
      place: '青藤街区 · 实验小学后门',
      title: '刚踏出老院子北门，跨街飞仔带高年级堵路！',
      quote: '老院子称王就敢往青藤街闯？不懂外头规矩的小鬼，先接住我实验小学《赤焰战狼》四角散阵再往前走！',
      acceptText: '迎面硬刚，串穿后门散阵！',
      scenePanel: null,
      requiresCleared: ['court']
    },
    {
      id: 'dispatch_alley',
      nodeId: 'alley',
      act: 2,
      triggerType: 'appraise',
      kind: '鉴卡验货',
      badge: '文具一条街 · 火漆秘封鉴卡函',
      stamp: '验货',
      rival: '白砚',
      avatarIdx: 5,
      portrait: getRivalPortrait(5),
      paperStyle: 'wax_seal',
      place: '青藤街区 · 文具一条街',
      title: '文具街王牌鉴卡师白砚派人送来火漆函！',
      quote: '听说有张标 0 灰壳废卡把整条巷子拍震了？我盯上你手里那张绝版潮灵卡了，来文具街暖灯下过我双池阵验真货！',
      acceptText: '拆开火漆函，暖灯下验真货',
      scenePanel: null,
      requiresCleared: ['court', 'school']
    },
    {
      id: 'dispatch_bridge',
      nodeId: 'bridge',
      act: 2,
      triggerType: 'bounty',
      kind: '夜市悬赏',
      badge: '天桥夜市 · 十元大钞悬赏擂',
      stamp: '悬赏',
      rival: '高远',
      avatarIdx: 7,
      portrait: getRivalPortrait(7),
      paperStyle: 'bounty_bill',
      place: '青藤街区 · 天桥夜市',
      title: '高远在天桥夜市拍下十元悬赏喊话全街！',
      quote: '听说老院子杀出个连白砚都看呆的黑马？我这《霸钢战皇》油铁壁七连胜，拍得穿，桌上这叠悬赏全归你！',
      acceptText: '揭下悬赏令，轰碎夜市铁壁！',
      scenePanel: null,
      requiresCleared: ['alley']
    },
    {
      id: 'dispatch_palace',
      nodeId: 'palace',
      act: 2,
      triggerType: 'grand_letter',
      kind: '黑金请柬',
      badge: '街区之王终局 · 黑金预告请柬',
      stamp: '请柬',
      rival: '陆峥',
      avatarIdx: 8,
      portrait: getRivalPortrait(8),
      paperStyle: 'gold_edict',
      place: '青藤街区 · 少年宫擂台',
      title: '少年宫街区王陆峥派人送来烫金黑红预告请柬！',
      quote: '整座青藤街四百观众已聚满少年宫看台。今夜主擂一决街区之王——赢我，我亲口告诉你「零号潮灵母版」与天外擂的真相！',
      acceptText: '接下黑金请柬，决战少年宫！',
      scenePanel: null,
      requiresCleared: ['school', 'alley', 'bridge']
    }
  ];

  const DISPATCH_MAP = Object.fromEntries(DISPATCH_EVENTS.map((d) => [d.id, d]));

  function getDispatchEvent(nodeIdOrId) {
    if (!nodeIdOrId) return null;
    const found = DISPATCH_MAP[nodeIdOrId] || DISPATCH_EVENTS.find((d) => d.nodeId === nodeIdOrId);
    if (!found) return null;
    return {
      ...found,
      portrait: found.portrait || getRivalPortrait(found.avatarIdx),
      paperMeta: { ...(PAPER_STYLES[found.paperStyle] || PAPER_STYLES.chalk) }
    };
  }

  /* ==================== 7 阶少年江湖位阶（与 V4World.REPUTATION_RANKS 100% 同步） ==================== */
  const RANKS = host.V4World?.REPUTATION_RANKS || [
    { level: 0, min: 0,   title: '井盖新手',   badge: '初蹲井盖', crowdMin: 0,   crowdLabel: '寥寥路人', desc: '放学刚从沈婆婆一毛筐淘出《灰壳残麟》，全院小孩都当废纸笑。', cheers: ['院口小孩起哄：「揣张标 0 的《灰壳残麟》也敢蹲井盖？」'] },
    { level: 1, min: 16,  title: '院口狠手',   badge: '红光初现', crowdMin: 5,   crowdLabel: '巷口围圈', desc: '一掌红光把阿满的《重盾铁熊》震飞，三号楼已经坐不住了！', cheers: ['院口小孩咋舌：「卧槽刚才那张灰壳废卡闪赤焰红光了！」'] },
    { level: 2, min: 38,  title: '树荫破阵王', badge: '名震六栋', crowdMin: 16,  crowdLabel: '全院围观', desc: '一掌拍散石头两层厚叠卡，滑梯沙坑与巷口雨地连发战书！', cheers: ['三号楼目击者：「石头脸都绿了，两层厚卡一掌拍散架！」'] },
    { level: 3, min: 115, title: '老院子霸主', badge: '称霸梧桐', crowdMin: 110, crowdLabel: '全院呐喊', desc: '夕阳篮球场百人围观下掀翻夏燃，六栋楼齐喊老大，跨出北门！', cheers: ['梧桐老院子欢呼：「老大出院门了！连夏燃都替他推开铁门！」'] },
    { level: 4, min: 165, title: '跨街踢馆手', badge: '横扫青藤', crowdMin: 175, crowdLabel: '满街轰动', desc: '反杀实验小学堵门、震服文具街鉴卡师，整条青藤街疯传你的名字！', cheers: ['文具街摊主咂舌：「连白砚都捏不稳放大镜，那真是零号母版！」'] },
    { level: 5, min: 305, title: '青藤街区王', badge: '街区顶峰', crowdMin: 420, crowdLabel: '全街膜拜', desc: '少年宫四百观众见证下掀翻陆峥，整座青藤街区彻底服气！', cheers: ['少年宫看台炸雷：「青藤新王诞生！！从一毛废卡打穿整条街！」'] },
    { level: 6, min: 400, title: '准国运黑马', badge: '直指天外', crowdMin: 520, crowdLabel: '跨江震动', desc: '江城大桥已递来风声，云端天外擂终极 SSR 真身静候唤醒！', cheers: ['校门口群聊刷屏：「青藤街区王要跨江冲云端天外擂国运战了！」'] }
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

  /* ==================== 开局零说教实拍引导（发小阿满自然衔接 + 沈婆婆小卖部开张） ==================== */
  const TUTORIAL_STEPS = [
    {
      id: 'tut_gap_cup',
      step: 1,
      view: 'battle',
      nodeId: 'lid',
      badge: '发小带练 1/2',
      title: '瞄准翘边外侧拉弓灌风',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      mood: 'smug',
      sfxWord: '滋溜—',
      targetEvent: 'gap_cup',
      highlight: 'card_curl_edge',
      text: '别傻拍卡背呀！按住翘边外侧往后拉弓，顺风口灌进去一掌拍！',
      hint: '按住翘起卡边外侧向后拉弓，打出「风吹翘边 ×2.4」红光震翻！',
      successLine: '阿满冰棍啪嗒掉地上：「卧槽？！你这灰壳废卡怎么冒红光了？！」'
    },
    {
      id: 'tut_sweet_kill',
      step: 2,
      view: 'battle',
      nodeId: 'lid',
      badge: '发小带练 2/2',
      title: '掐准绿色巧劲窗一掌炸翻',
      speaker: '阿满',
      role: 'rival',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      mood: 'shock',
      sfxWord: '嗡—',
      targetEvent: 'sweet_or_flip',
      highlight: 'gauge_sweet_band',
      text: '等等手劲太狠了！拉到绿条「巧劲窗」松手，红条一闪直接斩翻！',
      hint: '松手停在绿色巧劲窗触发暴击，血条闪红即可一掌炸翻《重盾铁熊》！',
      successLine: '院口小孩全炸了：「一掌清桌！！阿满的《重盾铁熊》飞出井盖了！」'
    },
    {
      id: 'tut_shop_intro',
      step: 3,
      view: 'shop',
      nodeId: 'kiosk',
      badge: '小卖部开张',
      title: '先掂一毛筐，再撕五毛潮灵包',
      speaker: '沈婆婆',
      role: 'aunt',
      avatarIdx: -1,
      portrait: AUNT_PORTRAIT,
      mood: 'hype',
      sfxWord: '叮铃—',
      panel: null,
      targetEvent: 'shop_visit',
      highlight: 'bin_and_pack',
      text: '把阿满冰棍都拍掉啦？先去红塑料「一毛筐」掂漏货，再撕五毛包叠星！',
      hint: '一毛筐超 11g 带裂纹微烫的是伪标残卡；同名潮灵卡自动升星暴涨力道！',
      successLine: '沈婆婆笑眯眯提醒：「换好主力卡再出门，三号楼石头正拿战书堵你呢！」'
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

  /* ==================== 全图 9 人活人烟火气漫画分镜（老院子 → 青藤街区 → 天外擂伏笔） ==================== */
  const SCENES = {
    // -------------------- 第一幕：梧桐老院子（5 位对手） --------------------
    lid: {
      nodeId: 'lid',
      act: 1,
      triggerType: 'tease',
      paperStyle: 'chalk',
      rankThreshold: 0,
      rival: '阿满',
      avatarIdx: 0,
      portrait: getRivalPortrait(0),
      place: '梧桐老院子 · 旧井盖',
      pre: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', sfxWord: '滋溜—', text: '噗——你真花一毛从沈婆婆筐里淘了张《灰壳残麟》？' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'smug', text: '战力标个 0 还掉漆，全院小孩早把它当残次废纸扔啦！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'cool', sfxWord: '啪—', text: '行吧发小，我摆三张含《重盾铁熊》逗你玩，教你拍翘边灌风！' },
        { speaker: '院口小孩', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '嘘—', text: '哈哈输了明天请阿满喝橘子汽水，快看废纸怎么飞！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '不对，灰壳裂缝底下在发烫……红光藏不住了！',
          choices: [
            {
              label: '冰棍咬稳了，一掌掀翻重盾铁熊',
              reply: '把嘴里冰棍咬稳了，我这就用标 0 灰卡掀翻你的《重盾铁熊》！',
              rivalReact: '哈？吹牛不打草稿！蹲下，哥先看你怎么顺翘边灌风！',
              mood: 'hype',
              sfxWord: '哈哈!!'
            },
            {
              label: '是不是废纸，听井盖响声说话',
              reply: '是不是残次品废纸，三秒后听这铁井盖响声就知道！',
              rivalReact: '嘿发小今天挺横啊！来来来，把卡拍响算我请汽水！',
              mood: 'smug',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '嗡—', text: '卧槽！！你那张灰壳废卡搓出银紫《赤焰幼麟》了？！' },
        { speaker: '院口小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '离两步远都能感到热风！一毛筐里真藏着绝版炽灵！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', text: '管它破没破壳，发小我练了三天新站位，照样敢接！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '啪!!',
          text: '好胆色，正好拿旧井盖试试《赤焰幼麟》的第一掌！',
          choices: [
            {
              label: '站稳点，别又震掉手中冰棍',
              reply: '站稳点阿满，破壳后的红焰掌风我怕又震掉你冰棍！',
              rivalReact: '呸！今天老子咬死棍儿不松口，放马拍过来！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '你先摆阵，正好热热手感',
              reply: '你随便摆阵，正好拿咱老院子井盖热热破壳手感！',
              rivalReact: '少小看发小！今天《重盾铁熊》可不会轻易飞！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'hype', text: '刚又撕了包五毛《炽灵纪元》，大佬赏脸再蹲两拍？' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，正好拿你试试新凑的潮灵阵容！' }
      ],
      post: [
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', sfxWord: '啪嗒!!', text: '我冰棍掉地上了！！《重盾铁熊》闪膜卡怎么被标 0 灰壳炸飞半米？！' },
        { speaker: '院口小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '卧槽你们看见没？！灰壳拍下去那瞬间爆出赤焰红光了！！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'cool', text: '服了服了！这招「扣角」教给你——惨了，三号楼石头刚听说院口翻天！' },
        { speaker: '阿满', role: 'rival', avatarIdx: 0, mood: 'shock', text: '那家伙放学最爱堵路发战书，快去沈婆婆小卖部撕两包五毛卡备着！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', sfxWord: '嗡—', text: '兜里《灰壳残麟》越来越烫手……谁递战书，我照单全拍！' }
      ],
      postRiskyLine: '豪赌加厚卡少一拍照样炸穿井盖？！发小我彻底跪服了！',
      crushLine: '阿满赶紧护住手里冰棍：「大哥饶命！您都称霸街区了还回井盖虐我！」',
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
      portrait: getRivalPortrait(1),
      place: '梧桐老院子 · 三号楼树荫',
      pre: [
        { speaker: '三号楼跟班', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '踏!!', text: '石头哥，就是他！放学在井盖拿张灰废卡把阿满拍傻了！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', sfxWord: '啪!!', text: '站住！接好我画了一节课的黑红作业本预告战书！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', text: '老院子三号楼我守了半学期，两层浆糊压死的《磐钢战犀》叠卡阵，有种来撬！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '完了！石头带俩小弟堵在楼口贴战书，新人这下悬了！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '咔嚓!!',
          text: '作业本涂得挺帅，可惜叠卡糊得再厚也扛不住我一掌！',
          choices: [
            {
              label: '两层厚卡？让你先笑三秒',
              reply: '就这两层浆糊粘的厚卡？行，三号楼口让你先笑三秒！',
              rivalReact: '哈？！敢在三号楼撕我预告战书，哥几个看我叠纸压死他！',
              mood: 'angry',
              sfxWord: '轰!!'
            },
            {
              label: '把阿满叫上，省得我拍两趟',
              reply: '要不把阿满也叫来凑一桌，省得我待会儿多跑一趟！',
              rivalReact: '狂得没边了！全围紧了，今天非让你哭着交出灰卡！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'smug', sfxWord: '啪!!', text: '听说你那灰卡破壳出《赤焰幼麟》了？堵门照样拿厚卡硬压！' },
        { speaker: '围观小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '快看！银紫赤焰幼麟硬刚石头两层《磐钢战犀》叠卡阵！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'angry', text: '花哨闪卡顶啥用！我糊死两层铁板卡，有种当场拍散！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '硬碰硬正合我意，一记扣角把你厚卡全撬翻！',
          choices: [
            {
              label: '两层不够厚，再糊两层吧',
              reply: '两层厚纸扛不住《赤焰幼麟》一掌，要不要再去拿浆糊？',
              rivalReact: '少瞧不起人！今天拍红手掌也要守住三号楼招牌！',
              mood: 'angry',
              sfxWord: '轰!!'
            },
            {
              label: '预告战书收下了，蹲下接招',
              reply: '战书画得挺有架势，待会儿翻天时记得捡好你的《磐钢战犀》！',
              rivalReact: '废话少说！开拍，看谁先服软！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', text: '我又给《磐钢战犀》多加了层硬纸壳，再来碰两拍！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '糊十层也一样，摆出来让我炸穿！' }
      ],
      post: [
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'shock', sfxWord: '轰!!', text: '不可能！！我糊了两层浆糊的《磐钢战犀》叠卡怎么一掌全散架了？！' },
        { speaker: '三号楼小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '卧槽他把石头叠卡拍散架了！！快喊六栋楼的人下来看！' },
        { speaker: '阿满', role: 'crowd', avatarIdx: 0, mood: 'hype', text: '石头哥我早说过吧！那张标 0 《灰壳残麟》底下藏着赤焰真灵！' },
        { speaker: '石头', role: 'rival', avatarIdx: 1, mood: 'cool', text: '输得心服口服！这招「斜切」送你——滑梯沙坑小漆刚派人给你贴机油战书了！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '三号楼归我了！老院子谁还想递战书，尽管放马过来！' }
      ],
      postRiskyLine: '连我压箱豪赌厚卡都一锅端？！三号楼彻底归您了！',
      crushLine: '石头赶紧捂紧铁皮卡盒：「大佬别拍！三号楼板凳早给您擦亮了！」',
      crown: {
        id: 'crown_shade',
        nodeId: 'shade',
        act: 1,
        badge: '反杀预告战书',
        title: '树荫破阵王！',
        subtitle: '石头带人堵在三号楼口拍战书，反被你一记扣角把两层叠卡拍得粉碎！',
        unlockNote: '领悟手法「斜切」· 滑梯坑机油战书与学霸测卡函接踵而至',
        accent: '#ffba49',
        panel: null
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
      portrait: getRivalPortrait(6),
      place: '梧桐老院子 · 滑梯沙坑',
      pre: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '刷—', text: '井盖边那张沾满黑机油的战书收到了？你还真敢一个人来沙坑！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', text: '石头那堆呆笨厚卡算老几？我给滑梯铁板刷满车链油，专治蛮力拍！' },
        { speaker: '沙坑围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '嘘—', text: '三十多号小孩挤爆沙坑了！听说他把石头叠卡都拍碎了，快看！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '满铁板机油碰上赤焰火星，今天免费请全院看场烟花！',
          choices: [
            {
              label: '刷满机油，正好省我找引火',
              reply: '铁板抹这么厚机油太客气了，正好省得我的赤焰找引子！',
              rivalReact: '大言不惭！普通纸卡沾油就打滑，看你拍空摔大跟头！',
              mood: 'angry',
              sfxWord: '刷!!'
            },
            {
              label: '油条贴得挺横，摆齐你的卡',
              reply: '趁放学贴张机油纸条就想唬住我？把你《焰拳火猴》全摆齐！',
              rivalReact: '嘿嘿有胆！等会儿滑得你连卡边都摸不着可别哭！',
              mood: 'smug',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'smug', sfxWord: '刷—', text: '哇哦，灰壳破出《赤焰幼麟》了？进我机油铁板照样打滑！' },
        { speaker: '沙坑围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '那张卡发红发烫！碰上小漆刷满油的滑梯铁板不会炸锅吧！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '越烫越带劲！来来来，看谁先把这片滑梯沙坑点着！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '站远点小漆，别把你棒球帽檐给热浪烤卷边了！',
          choices: [
            {
              label: '今天请你免费看场火浪烟花',
              reply: '刷这么厚煤油膜，今天免费请沙坑全场看场冲天火浪！',
              rivalReact: '哈哈够狂！接我泼油造滑，真炸得穿我认你当哥！',
              mood: 'hype',
              sfxWord: '刷!!'
            },
            {
              label: '把你油刷收背后，要清桌了',
              reply: '油刷先藏好吧，待会儿一掌下去连油膜带《焰拳火猴》全起飞！',
              rivalReact: '嘴炮谁都会打，拍得响才算老院子狠人，开局！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '嘿嘿，滑梯铁板又抹了新油膜，大佬再来炸一场过瘾！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好拿你这滑油锅试试新抽的潮灵卡！' }
      ],
      post: [
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'shock', sfxWord: '轰!!', text: '哇靠！！油膜碰火星砰地炸翻一整排？！我《焰拳火猴》直接贴树上了！' },
        { speaker: '沙坑围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '太燃了！！刚才那道赤焰气浪差点掀翻滑梯铁顶棚！' },
        { speaker: '小漆', role: 'rival', avatarIdx: 6, mood: 'hype', text: '服气服气！刚看见巷口撑黄伞的学霸雨桐拿着方格本找你呢！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '连全年级第一都递方格纸测卡了？走，去巷口雨地会会她！' }
      ],
      postRiskyLine: '豪赌重卡都被火浪炸上滑梯顶，你比过年二踢脚还猛！',
      crushLine: '小漆把油刷藏背后直摆手：「别点别点！上次的火浪把我滑梯漆都烤掉啦！」',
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
      portrait: getRivalPortrait(3),
      place: '梧桐老院子 · 巷口雨地',
      pre: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', sfxWord: '滴答—', text: '准时赴约。方格本上记满你前三战的数据，出掌风压完全不合常理。' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'smug', text: '蛮力与火浪只能唬住石头和小漆，我给《雷翼暴龙》套了双层膜，水洼真空吸死。' },
        { speaker: '屋檐围观群', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '六十多号人挤满红砖屋檐！学霸雨桐亲手设水洼阵测新人！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '而且你兜里那张标 0 《灰壳残麟》一直在共振……亮出来让我亲手验算。' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '滋啦!!',
          text: '水洼导电又打滑，正好一记斜切穿烂你的力学算式！',
          choices: [
            {
              label: '算式再准，算过雷导水洼吗',
              reply: '你方格本写满气压公式，可算过水洼通电全员震翘吗？',
              rivalReact: '哼，纸上谈兵谁不会？接得住我泼水增膜再说大话！',
              mood: 'angry',
              sfxWord: '哗!!'
            },
            {
              label: '眼镜扶稳，待会儿别震起雾',
              reply: '把眼镜扶稳点学霸，我怕下一掌直接把你镜片震起水雾！',
              rivalReact: '够狂的实验样本……正好拿你验证我的镜面覆膜阵！',
              mood: 'cool',
              sfxWord: '咔嚓!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '嗡—', text: '那张 0 战力残卡竟然破壳出《赤焰幼麟》……读数彻底超出我笔记范围！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '但水洼覆膜靠大气压死吸砖地，硬砸绝占不到便宜。' },
        { speaker: '屋檐围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', text: '巷口挤水泄不通了！破壳潮灵对决学霸《雷翼暴龙》水洼阵！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '滋啦!!',
          text: '少念物理题了，看我斜切带电一串全掀！',
          choices: [
            {
              label: '今天给你算式添道超纲题',
              reply: '钢笔握紧，今天我给你的方格本添一道超纲雷电破膜题！',
              rivalReact: '有意思，那就让我看看你怎么破我的泼水增膜！',
              mood: 'cool',
              sfxWord: '哗!!'
            },
            {
              label: '赢完你，顺路去篮球场挑夏燃',
              reply: '收好你的水膜，赢完这局我正好去篮球场找夏燃！',
              rivalReact: '先跨过我这片巷口雨地，再谈称霸老院子吧！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '我重算了水膜摩擦系数，再来让我采一组新数据。' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '管你怎么算，一记斜切照样全穿！' }
      ],
      post: [
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '滋啦!!', text: '斜切推滑顺带水洼感电……我写满三页的力学计算全作废了！' },
        { speaker: '屋檐围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '学霸眼镜真震歪了！！整个老院子现在只剩夏燃没打！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'cool', text: '我认输。这册「飞卡」手法与「4 种手工改卡」笔记送你！' },
        { speaker: '雨桐', role: 'rival', avatarIdx: 3, mood: 'shock', sfxWord: '嗡—', text: '快看篮球场方向——夏燃把红战帖挂篮架上了，全院一百多号人都在等你！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '正合我意！改完主力卡就登中圈，今晚称霸梧桐老院子！' }
      ],
      postRiskyLine: '少一拍还把豪赌重卡全电翘，我的方格本彻底服气了！',
      crushLine: '雨桐默默合上计算本：「你的掌力早超我公式上限……今天只求偷师一拍。」',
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
      portrait: getRivalPortrait(2),
      place: '梧桐老院子 · 傍晚篮球场',
      pre: [
        { speaker: '全院围观群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '来了来了！！全院六栋楼百十号小孩把篮球场围了两圈！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '啪!!', text: '六栋楼的都睁大眼睛！今天就在中圈定梧桐老院子新老大！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'smug', text: '阿满石头小漆雨桐全栽在你手里？那张一毛淘来的《灰壳残麟》真那么邪乎？' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '我的《星铁巨象》配《御风白虎》八卡全阵在此！赢我，北门我亲手替你推开！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '嗡—',
          text: '今晚夕阳落山前，梧桐老院子老大换我来当！',
          choices: [
            {
              label: '北门钥匙备好，八卡阵我全收',
              reply: '把北门铁锁钥匙备好吧，你这八卡全阵今晚我一锅端！',
              rivalReact: '哈哈哈哈够爽快！全院把嗓子喊响，接我旋风压阵！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '是不是废卡，阵眼炸碎时低头看',
              reply: '一毛废卡有多狠，等你《星铁巨象》阵眼炸飞时自己抬头看！',
              rivalReact: '狂得我热血直冲脑门！来，谁输谁让出老院子王座！',
              mood: 'angry',
              sfxWord: '锵!!'
            }
          ]
        }
      ],
      preAwakened: [
        { speaker: '全院百余小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '快看那道赤焰紫光！！他把一毛灰卡破壳出《赤焰幼麟》来挑夏燃了！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', sfxWord: '锵!!', text: '一阶 SR 破壳潮灵？痛快！这才配站进我傍晚篮球场中圈！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'cool', text: '水洼油膜八卡压满，全院百人作证，接住我再谈踏出老院子！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '把北门推开吧夏燃，今晚我掀翻整个中圈！',
          choices: [
            {
              label: '今晚称霸老院子，明早闯青藤街',
              reply: '今晚先掀翻你的八卡中圈阵，明天一早我就跨北门闯青藤街！',
              rivalReact: '够烈！全院给我喊破天，看紧这场老院子王座战！',
              mood: 'hype',
              sfxWord: '轰!!'
            },
            {
              label: '让你亲眼见识赤焰幼麟的底劲',
              reply: '一阶破壳只是热身，今晚让你亲眼见识《赤焰幼麟》的真正爆发！',
              rivalReact: '少藏着掖着，全力拍过来！看我旋风压阵挡不挡得住！',
              mood: 'angry',
              sfxWord: '啪!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '老院子新王回院切磋？正好让我报那一掌清桌之仇！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '随时奉陪，再来把傍晚篮球场炸响！' }
      ],
      post: [
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'shock', sfxWord: '轰!!', text: '八卡全阵轰然炸天？！你卡片背后闪过去那头赤焰巨兽虚影是什么？！' },
        { speaker: '全院百余小孩', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '新老大诞生！！梧桐老院子第一狠人！！以后六栋楼全听你的！' },
        { speaker: '沈婆婆', role: 'aunt', avatarIdx: -1, mood: 'hype', text: '好小子！压在红筐底下三年的残麟卡，总算又在咱院里响起来喽！' },
        { speaker: '夏燃', role: 'rival', avatarIdx: 2, mood: 'hype', text: '北门铁闩替你拉开啦！门外青藤街区那帮眼高于顶的家伙正等你去炸！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', sfxWord: '嗡—', text: '老院子只是第一步——青藤街区，我带这张残卡踏出门了！' }
      ],
      postRiskyLine: '豪赌九卡阵都被你拍穿！整个梧桐老院子彻底服你了！',
      crushLine: '夏燃甩着马尾大笑：「大人物回老院子巡场？行，六栋楼全给您喊好！」',
      crown: {
        id: 'crown_court',
        nodeId: 'court',
        act: 1,
        badge: '第一幕制霸 · 老院子封王',
        title: '称霸梧桐老院子！',
        subtitle: '全院百余小孩围满夕阳篮球场齐声呐喊，你正式踏出老院子北门！',
        unlockNote: '解锁第二幕「青藤街区」· 伪标解禁二阶 UR 破壳',
        accent: '#ff5533',
        panel: null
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
      portrait: getRivalPortrait(4),
      place: '青藤街区 · 实验小学后门',
      pre: [
        { speaker: '高年级跟班', role: 'crowd', avatarIdx: -1, mood: 'smug', sfxWord: '嘘—', text: '飞哥，这就是刚称霸梧桐老院子的土老大？手里拿的啥旧卡呀！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', sfxWord: '啪!!', text: '站住！刚出老院子北门不先拜街区码头，野路子也敢往青藤街闯？' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'smug', text: '我这《赤焰战狼》四角散阵专克井盖蛮拍，过不了趁早回院子跳房子！' },
        { speaker: '放学学生群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '快看校门口群都炸了！实验小学飞仔带高年级跨街堵门踢馆！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗖!!',
          text: '散阵而已，拿飞卡二段弹射把你后门串成糖葫芦！',
          choices: [
            {
              label: '码头免拜，拿你散阵当垫脚石',
              reply: '青藤街码头我从来不拜，倒挺需要你这散阵给我当垫脚石！',
              rivalReact: '找茬是吧？！高年级的站稳看好了，接我扫堂压角！',
              mood: 'angry',
              sfxWord: '啪!!'
            },
            {
              label: '放学别溜，十秒清穿你后门',
              reply: '放学铃刚响别急着溜，十秒内把你《赤焰战狼》阵串穿！',
              rivalReact: '吹牛不打草稿！连老街好手都绕着我走，放马过来！',
              mood: 'angry',
              sfxWord: '咔嚓!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'cool', text: '老大又路过小学后门？兄弟们刚拆了新潮灵包，再过两招！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '行，正好帮我给残卡再攒点实战共鸣！' }
      ],
      post: [
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'shock', sfxWord: '轰!!', text: '留场卡二段连弹？！卧槽老院子里哪学来的邪门飞卡手法？！' },
        { speaker: '放学学生群', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '飞仔被秒穿了！！刚才拍的视频发校门口群，全街都在问他是谁！' },
        { speaker: '飞仔', role: 'rival', avatarIdx: 4, mood: 'hype', text: '大哥我服了！刚看见文具街鉴卡师白砚递了火漆函，他盯上你那张怪卡了！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '连青藤街王牌鉴卡师都坐不住了？走，去文具一条街让他掌眼！' }
      ],
      postRiskyLine: '刚踏进街区就敢豪赌还一拍清穿？！大哥受我一拜！',
      crushLine: '飞仔立马立正敬礼：「老大慢走！后门这帮高年级现在全是您的头号迷弟！」',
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
      portrait: getRivalPortrait(5),
      place: '青藤街区 · 文具一条街',
      pre: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', sfxWord: '咔嚓—', text: '火漆函没白发。青藤街每天拆上千包《炽灵纪元》，唯有你兜里那张卡在低鸣。' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'smug', text: '但街上做旧假卡太多了——过不了我《超导雷狮》双池阵，别碰秘藏柜台。' },
        { speaker: '文具街摊主', role: 'crowd', avatarIdx: -1, mood: 'shock', sfxWord: '嘘—', text: '稀奇！白砚亲手摆双池水膜阵验货，两百多号玩家把整条文具街堵严实了！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '标 0 灰壳却透出炙热赤芒……亮出真卡，让我暖灯底下验个分明！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'cool',
          sfxWord: '嗡—',
          text: '把放大镜握紧了，待会儿看见真货别吓得手抖！',
          choices: [
            {
              label: '放大镜握稳，待会儿别手抖',
              reply: '把你放大镜握稳点，待会儿裂壳露钢印别吓得砸了台灯！',
              rivalReact: '哼，敢在鉴卡师面前夸口？先破我双池覆水再谈绝版！',
              mood: 'angry',
              sfxWord: '哗!!'
            },
            {
              label: '秘藏柜先腾空，两分钟后归我',
              reply: '话放这儿，两分钟后你这文具街秘藏柜得亲自替我拉开！',
              rivalReact: '好大的口气！让我见识见识老院子出来的卡到底几成火候！',
              mood: 'cool',
              sfxWord: '锵!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '那张零号母版越看越不可思议，再来打一局让我细细观察！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '尽管掌眼，今天再让你看个明白！' }
      ],
      post: [
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', sfxWord: '嗡—', text: '等等！！裂纹底下压着「ZERO-00」钢印……我竟然真见到活的母版残卡了！！' },
        { speaker: '文具街摊主', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '头一回见白砚捏放大镜手抖！！听说那是当年印厂失踪的零号潮灵卡！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'shock', text: '难怪五毛包开不出——它是唯一能进化至终极 SSR 的零号潮灵母版原胚！' },
        { speaker: '白砚', role: 'rival', avatarIdx: 5, mood: 'cool', text: '秘藏柜台为你全开！快去天桥夜市，高远正拍十元大钞悬赏全街呢！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '零号潮灵母版……先去天桥夜市把高远悬赏揭了，再一步步唤醒真身！' }
      ],
      postRiskyLine: '豪赌冰壶一穿六还亮出零号钢印，整条文具街都看傻了！',
      crushLine: '白砚推稳镜框低声感叹：「这等零号母版威压，整条文具街再没人敢质疑半句。」',
      crown: {
        id: 'crown_alley',
        nodeId: 'alley',
        act: 2,
        badge: '震动文具一条街',
        title: '鉴卡师都手抖了！',
        subtitle: '两百余摊主与玩家亲眼见证：白砚在放大镜下验出你的「ZERO-00」绝版母版钢印！',
        unlockNote: '文具街秘藏包全面敞开 · 天桥夜市甩出十元重金悬赏令',
        accent: '#b87cff',
        panel: null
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
      portrait: getRivalPortrait(7),
      place: '青藤街区 · 天桥夜市',
      pre: [
        { speaker: '夜市围观客', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '让开让开！把文具街白砚震手抖的老院子黑马真来揭悬赏令了！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', sfxWord: '啪!!', text: '哈哈来得好！十元大钞压在铁箱上，掀翻我阵连钱带名全归你！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'smug', text: '我这《霸钢战皇》配《星铁巨象》油铁壁七连胜，夜风一吹普通卡全飞桥底！' },
        { speaker: '烤肠摊大叔', role: 'crowd', avatarIdx: -1, mood: 'shock', text: '三百多号人把天桥堵死啦，烤肠都快焦了，快看他怎么破这铁壁！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '七连胜今晚清零，桌上那叠悬赏金我替全院收下了！',
          choices: [
            {
              label: '大叔烤肠别急，一拍给你炸散',
              reply: '大叔烤肠先别翻，看我借满地油斑一掌把他的铁壁炸散架！',
              rivalReact: '小子眼够毒啊！那就别拖过两拍，接我铁壁重铸！',
              mood: 'hype',
              sfxWord: '锵!!'
            },
            {
              label: '十块大钞压稳，待会儿全归我',
              reply: '铁箱上那叠悬赏压稳了，别待会儿连钱带卡一起被我掀飞！',
              rivalReact: '狂得合我胃口！满桥三百兄弟作证，今晚硬碰硬炸痛快！',
              mood: 'angry',
              sfxWord: '轰!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '哈哈哈！敢回天桥再碰铁壁，我就喜欢你这种硬骨头！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'cool', text: '少吹牛，把你那烤摊油铁阵摆出来再炸一回！' }
      ],
      post: [
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'shock', sfxWord: '轰!!', text: '轰隆一声《霸钢战皇》铁壁全碎？！老子七连胜真断在你手里了！！' },
        { speaker: '夜市群众', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '天桥封神！！烤肠全焦了没人管，快把这段拍下来发贴吧！！' },
        { speaker: '高远', role: 'rival', avatarIdx: 7, mood: 'hype', text: '痛快！十块悬赏归你！快回头——少年宫街区王亲自派人送黑金请柬了！' },
        { speaker: '少年宫使者', role: 'crowd', avatarIdx: -1, mood: 'cool', sfxWord: '锵!!', text: '青藤街区王陆峥亲签黑金预告请柬，邀梧桐新王今夜登少年宫主擂！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '从夕阳老院子井盖一路炸到少年宫……陆峥，这封黑金请柬我接了！' }
      ],
      postRiskyLine: '夜市豪赌一拍掀飞我铁壁，你小子简直是人形拆迁队！',
      crushLine: '高远连忙抱拳大笑：「新王驾到！烤肠管够，千万别再一掌掀翻我铁箱了！」',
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
      portrait: getRivalPortrait(8),
      place: '青藤街区 · 少年宫擂台',
      pre: [
        { speaker: '看台四百观众', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '少年宫主擂座无虚席！街区王陆峥亲发黑金预告请柬迎战老院子黑马！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '嗡—', text: '从老院子一毛筐的《灰壳残麟》，一路拍穿夏燃、白砚与天桥高远，确实耀眼。' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'smug', text: '但我这《陨铁龙甲》配《超导雷狮》双阵眼，镇守青藤街两年未尝一败！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '赢下今夜主擂，青藤街区之王归你，我也亲口揭晓「零号潮灵母版」的终极归宿。' },
        { speaker: '夏燃与阿满', role: 'crowd', avatarIdx: 2, mood: 'hype', text: '老院子六栋楼全来前排助威了！！把咱院里的掌风炸给整座街看！！' },
        {
          speaker: '你',
          role: 'player',
          avatarIdx: -1,
          mood: 'hype',
          sfxWord: '轰!!',
          text: '青藤街区之王的位置，今晚我连卡带座一起收下！',
          choices: [
            {
              label: '街区王座归我，天外擂等我闯',
              reply: '青藤王座今晚换人坐，拿你双阵眼当我踏向江城与天外擂的礼炮！',
              rivalReact: '好气魄！配得上我的黑金秘藏《陨铁龙甲》，四百人见证——开拍！',
              mood: 'hype',
              sfxWord: '锵!!'
            },
            {
              label: '笑我标 0 废卡的全服了，轮到你',
              reply: '从老院子到少年宫，笑我揣标 0 废卡的人全服了，陆峥，轮到你了！',
              rivalReact: '狂傲得像当年冲上云端擂的那批传奇！来，接我龙威压阵！',
              mood: 'angry',
              sfxWord: '轰!!'
            }
          ]
        }
      ],
      preRematch: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', text: '江城大桥赛帖快到了，跨江出征前再登少年宫主擂热身一局？' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '正好热手，再把少年宫穹顶震得嗡嗡响！' }
      ],
      post: [
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'shock', sfxWord: '轰!!', text: '双阵眼齐碎、穹顶都在震鸣……你手里真是当年失踪的「零号潮灵母版残卡」！！' },
        { speaker: '看台四百余人', role: 'crowd', avatarIdx: -1, mood: 'hype', sfxWord: '哗—', text: '青藤新王封神！！从老院子一毛筐废卡一路拍穿整个街区！！' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'hype', text: '我心服口服！青藤之王归你，是时候告诉你那张标 0 残卡的真正来历了。' },
        { speaker: '陆峥', role: 'rival', avatarIdx: 8, mood: 'cool', sfxWord: '嗡—', text: '当年印厂流出的零号母版，唯有踏上江城尽头的「云端天外擂 · 国运之战」，才能解封终极 SSR 真身《烬世煌麟 · 零号》！' },
        { speaker: '沈婆婆', role: 'aunt', avatarIdx: -1, mood: 'hype', text: '去吧孩子！从放学后的旧井盖拍到云端天外擂，咱老院子的少年绝不认怂！' },
        { speaker: '你', role: 'player', avatarIdx: -1, mood: 'hype', text: '这卡我炸定了！江城大桥与云端天外擂，等着我唤醒终极 SSR 掀翻苍穹！' }
      ],
      postRiskyLine: '主擂豪赌都能绝杀我双阵眼，整座江城都要因你震动了！',
      crushLine: '陆峥起身拱手：「青藤街早已装不下你，这局权当为你跨江冲天外擂壮行！」',
      crown: {
        id: 'crown_palace',
        nodeId: 'palace',
        act: 2,
        badge: '第二幕巅峰 · 街区之王',
        title: '青藤街区王封神！',
        subtitle: '少年宫主擂满场飞牌欢呼震天，四百余观众起立高呼老院子黑马之名！',
        unlockNote: '零号母版真相揭晓 · 终极 SSR 真身永久静待「云端天外擂 · 国运之战」',
        accent: '#ffd43b',
        panel: null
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

  /* ==================== 沈婆婆小卖部 13 类鲜活老江湖台词（每类 ≥3 句，≤28 字，点婆婆必换新词） ==================== */
  const AUNT_SHEN_LINES = {
    shop_intro: [
      { mood: 'hype', sfxWord: '叮铃—', panel: null, text: '把阿满冰棍震掉啦？先掂一毛筐漏货，再撕五毛潮灵包叠星！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '左下红塑料筐压着沉手残卡，一毛钱摸摸手气，保准不亏！' },
      { mood: 'hype', sfxWord: '叮铃—', panel: null, text: '首胜零花钱别捂发霉，拆两包《炽灵纪元》叠星再收拾石头！' }
    ],
    peel_ready: [
      { mood: 'shock', sfxWord: '嗡—', panel: null, text: '嘶，书包怎么烫手冒红光？残麟卡共鸣满了，快回卡册破壳！' },
      { mood: 'hype', sfxWord: '嗡—', panel: null, text: '婆婆眼神毒着呢，你兜里残卡裂壳啦，赶紧搓漆显真灵！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: null, text: '那张灰壳残卡直颤悠！趁热回卡册把表层假漆擦干净吧！' }
    ],
    star_up: [
      { mood: 'hype', sfxWord: '锵!!', panel: null, text: '啧啧，同名潮灵卡叠出金星啦！今晚老院子没人接得住你！' },
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '好家伙又升星！力道涨得实打实，拍两层厚叠卡像拍豆腐！' },
      { mood: 'hype', sfxWord: '嘿—', panel: null, text: '金星一闪手感暴涨，看三号楼谁还敢拿浆糊厚卡唬弄你！' }
    ],
    bin_fake: [
      { mood: 'shock', sfxWord: '嗡—', panel: null, text: '哎呀专挑沉手残卡！压筐底三年的标 0 老货居然全认你？' },
      { mood: 'mystery', sfxWord: '嗡—', panel: null, text: '这批《炽灵纪元》错版搁筐底好几年，独独到你掌心发烫！' },
      { mood: 'hype', sfxWord: '嘿—', panel: null, text: '好手气！超十一克带裂纹的零号残卡，全院就你一摸一个准！' }
    ],
    bin_normal: [
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '一毛钱买不了吃亏，攒两张同名照样叠星，婆婆绝不坑娃！' },
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '别小看红塑料一毛筐，老院子多少狠人靠散卡叠满三星翻身！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '挑顺手的潮灵卡揣兜，凑齐碎片自动升星，比冰棍还解馋！' }
    ],
    broke: [
      { mood: 'tease', sfxWord: '哼—', panel: null, text: '哟，兜比脸还干净？小卖部概不赊账，赢了钢镚再来撕包！' },
      { mood: 'tease', sfxWord: '嘿—', panel: null, text: '想空手套五毛潮灵包呀？回井盖连炸两局彩池揣兜再来！' },
      { mood: 'tease', sfxWord: '哼—', panel: null, text: '钱不够别扒玻璃柜啦，赢完阿满石头再来请婆婆数零钱！' }
    ],
    pot_ready: [
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '连炸彩池滚那么肥还不揣兜？落袋换两包叠星更踏实！' },
      { mood: 'hype', sfxWord: '嘿—', panel: null, text: '外面彩池越滚越烫手，见好就收撕两包闪膜进化卡不香吗？' },
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '连胜手风真旺！落袋搓包把主力叠星，回头把彩池滚翻倍！' }
    ],
    after_palace: [
      { mood: 'hype', sfxWord: '哗—', panel: null, text: '青藤街区王还回老院子蹲一毛筐？喝瓶冰汽水，江城在前头呢！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '整条青藤街都在传你封王，婆婆这红白雨棚今天排老长队喽！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: null, text: '莫骄傲小子，跨过江城大桥冲云端天外擂，得多攒满星狠卡！' }
    ],
    after_alley: [
      { mood: 'hype', sfxWord: '嘿—', panel: null, text: '连文具街眼高于顶的白砚都手抖啦？我就说这零号残卡不凡！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: null, text: '白砚肯把秘藏机甲柜敞开，说明你那张卡真惊到行家喽！' },
      { mood: 'hype', sfxWord: '叮铃—', panel: null, text: '全街贴吧都在刷你名字！多叠几颗星，天桥高远甩十块悬赏呢！' }
    ],
    after_court: [
      { mood: 'hype', sfxWord: '锵!!', panel: null, text: '六栋楼全服你啦！柜台底下这批青藤秘藏包专门留给新老大！' },
      { mood: 'warm', sfxWord: '哗—', panel: null, text: '夕阳篮球场百人喊你老大，婆婆在雨棚底下听得直乐呵！' },
      { mood: 'hype', sfxWord: '叮铃—', panel: null, text: '出了老院子北门狠人扎堆，别省那两块钱，直接撕秘藏包！' }
    ],
    after_shade: [
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '把三号楼石头两层叠卡拍散啦？今天五毛包全院都来抢疯了！' },
      { mood: 'tease', sfxWord: '叮铃—', panel: null, text: '石头刚灰头土脸买冰棍走呢！快补手牌，沙坑小漆可鬼精！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '反杀预告战书别松劲，右下铁皮改卡盒也能给主力加狠料！' }
    ],
    after_lid: [
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '阿满捡完冰棍直奔三号楼喽！快撕两包《炽灵纪元》备战！' },
      { mood: 'hype', sfxWord: '嗡—', panel: null, text: '一掌把旧井盖拍得嗡嗡响，那张《灰壳残麟》果然挑对主人！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '赢了钢镚先摸红塑料筐再撕五毛包，石头叠卡可硬着呢！' }
    ],
    default: [
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '放学啦？五毛《炽灵纪元》码齐了，一毛筐刚倒进新残卡！' },
      { mood: 'warm', sfxWord: '嘿—', panel: null, text: '同名潮灵卡自动叠星，普通平装卡叠满三星照样拍出响雷！' },
      { mood: 'warm', sfxWord: '叮铃—', panel: null, text: '别光顾着拆包，右下铁皮盒折燕尾贴铁片，掌力涨一大截！' },
      { mood: 'mystery', sfxWord: '嗡—', panel: null, text: '老规矩，五毛最高 SR，终极 SSR 只归云端天外擂！' }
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
    const pool = primaryBucket.slice();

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
      portrait: AUNT_PORTRAIT,
      tag: '红白雨棚老江湖',
      mood: picked.mood || 'warm',
      sfxWord: picked.sfxWord || '叮铃—',
      panel: null,
      text: picked.text
    };
  }

  /* ==================== 新增：全城贴吧 / 院口热议弹幕 getHotComments(nodeId, meta) ==================== */
  const HOT_COMMENTS = {
    lid: [
      { author: '二楼趴窗发小', tag: '现场', text: '阿满冰棍真掉地上了！他那张《重盾铁熊》被标 0 灰卡一掌震飞半米！', likes: 46 },
      { author: '小卖部排队哥', tag: '热议', text: '沈婆婆一毛筐刚才差点被抢空，全院小孩都在翻《灰壳残麟》！', likes: 62 },
      { author: '院口板凳王', tag: '爆料', text: '三号楼石头刚听完气炸了，拿红黑记号笔狂写预告战书呢！', likes: 53 }
    ],
    shade: [
      { author: '三号楼目击者', tag: '热评', text: '石头脸都绿了，两层浆糊糊死的厚卡一掌拍散架！', likes: 128 },
      { author: '沈婆婆小卖部', tag: '实况', text: '沈婆婆小卖部今天《炽灵纪元》五毛包全被抢空了！', likes: 145 },
      { author: '四号楼课代表', tag: '群聊', text: '刚拍了视频发校门口群，全院都在问这哥们手里那张灰卡是哪版！', likes: 112 }
    ],
    slide: [
      { author: '沙坑前排观众', tag: '热评', text: '小漆刷满机油的铁板直接炸出赤焰气浪，帽子差点吹进沙坑！', likes: 186 },
      { author: '单车修车大叔', tag: '现场', text: '谁家小孩借我半壶机油结果被人家一掌点爆？太离谱了！', likes: 164 },
      { author: '五栋八卦王', tag: '速报', text: '全年级第一雨桐撑着黄伞去巷口雨地拦人了，说要拿公式测他那张卡！', likes: 193 }
    ],
    rain: [
      { author: '屋檐避雨路人', tag: '热评', text: '学霸雨桐三页力学笔记当场报废，双层覆膜水洼阵被电得全翘边！', likes: 248 },
      { author: '物理课代表', tag: '惊叹', text: '求问一下，标 0 的《灰壳残麟》斜切带感电这符合牛顿定律吗？！', likes: 274 },
      { author: '篮球场哨兵', tag: '爆了', text: '全院都在篮球场围观快来看！夏燃把猩红战帖挂篮架上了！', likes: 312 }
    ],
    court: [
      { author: '六栋楼喇叭王', tag: '置顶', text: '夕阳篮球场百人亲眼见证！夏燃八卡全阵轰然飞天，老院子换新老大啦！', likes: 560 },
      { author: '沈婆婆常客', tag: '热评', text: '从一毛筐废纸一路拍穿整个梧桐老院子，刚才卡片背后真闪出红焰巨兽！', likes: 618 },
      { author: '青藤街路透', tag: '跨街', text: '老院子北门开了！听说实验小学飞仔已经带高年级在后门堵人！', likes: 482 }
    ],
    school: [
      { author: '实验小学六班', tag: '热评', text: '刚拍了视频发校门口群，全街都在问老院子出来的这哥们是谁！', likes: 740 },
      { author: '后门保安大爷', tag: '目击', text: '飞仔吹了半年的四角散阵，人家甩张飞卡二段连弹十秒清穿！', likes: 685 },
      { author: '文具街线人', tag: '重磅', text: '鉴卡师白砚刚才连夜封了火漆函，说他手里有传说里的漏网绝版！', likes: 812 }
    ],
    alley: [
      { author: '文具一条街摊主', tag: '置顶', text: '活久见！眼高于顶的白砚捏着放大镜手直抖，喊出「ZERO-00 零号母版」！', likes: 1180 },
      { author: '潮灵贴吧吧主', tag: '爆帖', text: '全城贴吧炸锅了！《炽灵纪元》首印失踪的零号残卡居然藏在老院子一毛筐！', likes: 1390 },
      { author: '天桥烤肠摊', tag: '叫板', text: '高远在天桥甩出十块大钞喊话全街，点名要跟零号母版硬碰硬！', likes: 960 }
    ],
    bridge: [
      { author: '天桥夜市食客', tag: '热评', text: '高远七连胜《霸钢战皇》铁壁一掌轰碎！大叔烤肠全烤黑了都没人管！', likes: 1580 },
      { author: '青藤街吧老哥', tag: '实拍', text: '亲眼看见少年宫使者分开三百人群递上黑金预告请柬，排面拉满了！', likes: 1720 },
      { author: '老院子助威团', tag: '泪目', text: '阿满石头雨桐夏燃全买了橘子汽水坐前排，咱老院子今晚杀进少年宫！', likes: 1840 }
    ],
    palace: [
      { author: '少年宫看台402号', tag: '置顶', text: '四百人集体起立尖叫！！陆峥双阵眼碎裂认输，青藤街区新王封神！', likes: 3280 },
      { author: '江城潮灵速报', tag: '头条', text: '从老院子一毛筐《灰壳残麟》打穿青藤街，江城大桥那边已经彻底炸锅！', likes: 2940 },
      { author: '资深鉴卡玩家', tag: '热议', text: '听说零号母版的终极 SSR 真身《烬世煌麟 · 零号》只有在云端天外擂才醒！', likes: 3560 }
    ]
  };

  function makeCommentObj(id, author, tag, text, likes, hot = false) {
    const fullText = `${author}：${text}`;
    const obj = { id, author, tag, text, fullText, likes, hot };
    Object.defineProperty(obj, 'toString', {
      value: function () { return this.fullText; },
      enumerable: false,
      configurable: true
    });
    return obj;
  }

  function getHotComments(nodeId, meta = {}) {
    const baseList = HOT_COMMENTS[nodeId] || HOT_COMMENTS.lid;
    const rivalName = meta.rival || SCENES[nodeId]?.rival || '对手';
    const act = SCENES[nodeId]?.act || 1;
    const likeBoost = act >= 2 ? 420 : 65;

    const list = baseList.map((item, i) =>
      makeCommentObj(
        `hc_${nodeId || 'lid'}_${i}`,
        item.author,
        item.tag,
        item.text,
        item.likes + (meta.risky ? Math.round(likeBoost * 0.6) : 0),
        i === 0
      )
    );

    // 根据战绩表现动态强化第 2 条热评，拉满炫耀感与成绩感！
    const newRecs = Array.isArray(meta.newRecords) ? meta.newRecords : [];
    if (newRecs.includes('bestShotDmg') && Number(meta.maxShotDmg) > 0) {
      list[1] = makeCommentObj(
        `hc_${nodeId}_rec_dmg`,
        act >= 2 ? '青藤数据党' : '院口记分员',
        '新纪录',
        `刚才单掌轰出 ${Math.round(meta.maxShotDmg)} 惊天掌力破生涯纪录，把铁井盖拍出火星子了！`,
        list[1].likes + likeBoost,
        true
      );
    } else if (Number(meta.maxSingleFlip) >= 3) {
      list[1] = makeCommentObj(
        `hc_${nodeId}_multi`,
        act >= 2 ? '贴吧前排直播' : '井盖前排小孩',
        '神操作',
        `一掌连翻 ${Math.round(meta.maxSingleFlip)} 张直接把${rivalName}看呆，这手掌里装弹簧了吧！`,
        list[1].likes + likeBoost,
        true
      );
    } else if (meta.grade === 'S+') {
      list[1] = makeCommentObj(
        `hc_${nodeId}_splus`,
        act >= 2 ? '全街围观党' : '六栋楼老粉',
        'S+神掌',
        `全场零失误打出 S+ 炸穿神掌！${rivalName}收卡时手都在抖，太炸了！`,
        list[1].likes + likeBoost,
        true
      );
    } else if (meta.risky) {
      list[1] = makeCommentObj(
        `hc_${nodeId}_risky`,
        act >= 2 ? '夜市下注老哥' : '院口起哄王',
        '豪赌赢麻',
        `少一拍还敢接豪赌加厚卡，反手把${rivalName}一锅端了，胆子太肥了！`,
        list[1].likes + likeBoost,
        true
      );
    }

    return list.slice(0, 3);
  }

  function getHotCommentStrings(nodeId, meta = {}) {
    return getHotComments(nodeId, meta).map((c) => c.fullText);
  }

  /* ==================== 井盖围观实时起哄弹幕（getCrowdCheer） ==================== */
  const CROWD_CHEERS = {
    sweet: [
      '手掌带风啊哥们！这声巧劲清脆得像放炮！',
      '正中巧劲绿窗，井盖铁皮都在嗡嗡颤！',
      '快看他压腕得多稳，这哪是院口新手啊！',
      '这一拍听响就知道稳了，对面要糟！',
      '啪的一声直冲天灵盖，掌风太毒了！'
    ],
    multi_flip: [
      '卧槽连翻三张！！这还是人手拍出来的？！',
      '一掌全掀飞了！后排站稳别被气浪吹倒！',
      '炸了炸了！！对面潮灵阵直接缺了一大块！',
      '连环起飞！刚才那股风刮得我刘海都竖起来了！',
      '谁说一毛筐《灰壳残麟》没劲的？快出来挨打！！'
    ],
    interrupt: [
      '帅呆了！直接把对面蓄力大招拍哑火了！',
      '红框阵眼当场掀飞，对面脸色瞬间煞白！',
      '神预判破招！一巴掌把对面干沉默了！',
      '哈哈哈叫他摆架子，阵眼直接炸成纸花！',
      '零伤破招！！全院起哄声快掀翻屋顶了！'
    ],
    gap_cup: [
      '精准灌进翘边风口！那张卡直接原地起飞！',
      '风口吃得太死了，卡面翻得都拉出残影了！',
      '教科书级拱掌灌风，对面看得目瞪口呆！'
    ],
    oil_fire: [
      '轰隆起火浪了！油膜全炸上天，太燃了！',
      '跟放二踢脚似的，火炸油膜一整排全掀翻！',
      '好烫的赤焰气浪！！小漆看了都要直呼内行！'
    ],
    water_volt: [
      '水洼冒电花了！贴地覆膜全被震得直翘！',
      '雷导水洼一串全麻！学霸真空阵秒散架！',
      '滋啦一声全桌起翘，这连锁反应太爽了！'
    ],
    iron_impact: [
      '哐当连弹撞飞！像打玻璃弹珠一样爽爆！',
      '重钢震波！连旁边没碰到的卡都震翘了！',
      '硬碰硬直接砸散叠堆，铁系潮灵就该这么横！'
    ],
    kill: [
      '绝杀清桌！！全场起立鼓掌！！',
      '赢麻了！对面一张没留，脸都憋绿了！',
      '石头脸色都绿了！这新人简直是井盖推土机！',
      '封神一掌！！明天校门口群都要传爆这一局！',
      '最后一拍直接清场，送对面回家写作业！'
    ],
    comeback: [
      '背水一搏气势拉满！全场心脏都要停跳了！',
      '别眨眼！主角要爆气绝地翻盘了！',
      '空气怎么突然变烫了？！灰壳残麟要爆发了！'
    ],
    myth: [
      '刚才卡缝闪过一道赤焰真灵虚影！我没眼花吧？！',
      '那哪是一毛残次品，分明藏着绝版零号炽灵啊！',
      '全体静音三秒！井盖上居然炸出红金炽芒了！'
    ],
    default: [
      '好掌风！围观圈又挤进来十几个放学小孩！',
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
      line = `${rivalName}脸色都绿了！这新人简直是井盖推土机！`;
    } else if (key === 'interrupt' && rivalName && idx === 1) {
      line = `红框阵眼当场掀飞，${rivalName}脸色瞬间煞白！`;
    }
    return line;
  }

  /* ==================== 随名声递增的接地气院口/街区热议池 ==================== */
  const CHATTER_TIERS = [
    [
      '院口小孩笑疯：「拿一毛淘的《灰壳残麟》凑热闹？标 0 废纸吧！」',
      '二楼发小起哄：「阿满一掌就能把你吹回沈婆婆小卖部！」',
      '跳房子小孩偷笑：「五毛包都买不起，揣张掉漆残卡蹲井盖？」'
    ],
    [
      '三号楼目击者：「卧槽他把石头两层厚叠卡一掌拍散架了！」',
      '小卖部传疯了：「沈婆婆今天五毛《炽灵纪元》全被抢空了！」',
      '院里小孩围上来：「哥教教我呗！刚才那招扣角灌风太帅了！」'
    ],
    [
      '全院欢呼沸腾：「老大出门了！百人围观下夏燃都让出篮球场！」',
      '实验小学群聊：「老院子新老大跨北门了，飞仔真敢去堵路？」',
      '六栋楼热议：「他那张一毛《灰壳残麟》背后真闪过赤焰巨兽！」'
    ],
    [
      '文具街摊主咂舌：「连白砚都捏不稳放大镜，那真是零号母版！」',
      '天桥烤摊沸腾：「高远十块悬赏被他轰穿了，少年宫要变天！」',
      '校门口群刷屏：「刚拍了视频发群里，全街都在问这哥们是谁！」'
    ],
    [
      '少年宫看台沸腾：「青藤街区王来了！四百人都在等看零号炽麟！」',
      '全街贴吧置顶：「陆峥双阵眼都碎了，江城大桥挡不住他了！」',
      '跨江最新风声：「青藤出了尊专炸老牌高手的准国运黑马！」'
    ]
  ];

  function cloneFrames(frames) {
    return (frames || []).map((f) => ({
      ...f,
      ...(Array.isArray(f.choices) ? { choices: f.choices.map((c) => ({ ...c })) } : {})
    }));
  }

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
        portrait: HERO_PORTRAIT,
        mood: ch.playerMood || 'cool',
        sfxWord: ch.playerSfx || '哼—',
        text: ch.reply || ch.label || ''
      },
      {
        speaker: rivalName,
        role: 'rival',
        avatarIdx: rivalAvatar,
        portrait: getRivalPortrait(rivalAvatar),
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
      portrait: sc.portrait || getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      isRematch: cleared,
      isCrush,
      crushLine: getCrushLine(nodeId, state),
      dispatch: getDispatchEvent(nodeId),
      frames
    };
  }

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
      portrait: sc.portrait || getRivalPortrait(sc.avatarIdx),
      place: sc.place,
      firstClear,
      crowdCount,
      crowdCheer: getCrowdCheer('kill', { rival: sc.rival, nodeId }),
      hotComments: getHotComments(nodeId, meta),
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
      panelObj: null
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
        const fakeTitle = def?.fakeName || '灰壳残麟';
        pool.push(`兜里「${fakeTitle}」烫得冒红光：「共鸣满了，快回卡册擦漆破壳！」`);
      }
    }

    if (state?.lastBattleNodeId && HOT_COMMENTS[state.lastBattleNodeId]) {
      const latestGrade = state.nodeGrades?.[state.lastBattleNodeId] || null;
      const hot = getHotComments(state.lastBattleNodeId, { grade: latestGrade });
      if (hot[0] && !pool.includes(hot[0].fullText)) {
        pool.push(hot[0].fullText);
      }
    }

    const crowd = host.V4World?.getCrowdCount ? host.V4World.getCrowdCount(state) : (Number(state?.crowdCount) || 0);
    if (crowd >= 16) {
      pool.push(`现场围观飙至 ${crowd} 人：「${rank.title}出场了，快占前排看掌风！」`);
    }

    const maxPeel = getHighestFakePeelStage(state);
    if (maxPeel >= 2) {
      pool.push('路人倒吸凉气：「那哪是一毛废卡，《焚天炽麟》金焰闪得整条街都看傻了！」');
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

    // v4.4 / v5.0 立绘、幕间、战书、教程、7 阶位阶、沈婆婆活人台词、围观弹幕与热议系统
    RIVAL_PORTRAITS,
    HERO_PORTRAIT,
    AUNT_PORTRAIT,
    getRivalPortrait,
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
    HOT_COMMENTS,
    getHotComments,
    getHotCommentStrings,
    resolveChoiceFrames,
    isCrushMatch
  };
})(globalThis);
