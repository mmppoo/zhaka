/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 核心数学模型与五大神系全人物卡池 (math-core.js)
 * 所有数值严格取自 9,000 局蒙特卡洛仿真收敛结果：
 * - 8 张手牌上限，单关内牌库不洗回，默认 0 张勾选
 * - 仅构成战阵的有效编制卡牌参战计分（蒙尘废卡可随军观摩攒试炼破封）
 * - 二次凸函数物理连翻引爆律：Phi(0)=0, Phi(F)=1 + 0.65*(F-1) + 0.15*(F-1)^2
 * - 严格物理硬克制：0°死平厚卡/神盾必须先劈扣震翘(22°)，反光滑膜必须旋切/奇袭划破，扇风席卷一切已翘卡
 */
(function (global) {
  'use strict';

  // 五大神系阵营（对应《小丑牌》花色，但拥有各自神话特色与国色视觉）
  const NATIONS = {
    huaxia:   { id: 'huaxia',   name: '大夏历史', short: '大夏', badge: '夏', color: '#e03e2d', accent: '#ffd37a', bg: 'linear-gradient(145deg, #3b1212 0%, #1b090b 100%)' },
    shenxian: { id: 'shenxian', name: '大夏仙神', short: '仙神', badge: '仙', color: '#b76cff', accent: '#ffe58f', bg: 'linear-gradient(145deg, #271342 0%, #120921 100%)' },
    west:     { id: 'west',     name: '西方众神', short: '西神', badge: '西', color: '#3b82f6', accent: '#bae6fd', bg: 'linear-gradient(145deg, #102445 0%, #091326 100%)' },
    japan:    { id: 'japan',    name: '东瀛百鬼', short: '百鬼', badge: '鬼', color: '#ec4899', accent: '#fbcfe8', bg: 'linear-gradient(145deg, #381229 0%, #1a0814 100%)' },
    india:    { id: 'india',    name: '天竺吠陀', short: '天竺', badge: '梵', color: '#f59e0b', accent: '#fde68a', bg: 'linear-gradient(145deg, #3d2209 0%, #1c1005 100%)' },
    none:     { id: 'none',     name: '蒙尘无名', short: '蒙尘', badge: '？', color: '#9ca3af', accent: '#e5e7eb', bg: 'linear-gradient(145deg, #2b2927 0%, #171615 100%)' }
  };

  // 三大物理兵种职能
  const ROLES = {
    vanguard: { id: 'vanguard', name: '猛将', icon: '锤', tip: '重劈破甲：对0°死平厚卡与神盾破甲率大幅提升' },
    raider:   { id: 'raider',   name: '奇袭', icon: '刃', tip: '贴地破膜：点切与狂风可额外划破反光滑膜卡' },
    mage:     { id: 'mage',     name: '法神', icon: '扇', tip: '气旋扩风：扩大扇风伯努利低压半径与连掀稳定度' }
  };

  // 七大战阵（牌型 -> 2.5D 物理炸法 1:1 映射）
  const FORMATIONS = {
    single: {
      id: 'single', name: '单骑点切', rule: '任意 1 张主将计分',
      physName: '指尖点切', physType: 'poke',
      physDesc: '精准点掀 1 张微翘薄卡或已破甲翘卡（带奇袭可切 1 张滑膜）',
      baseChips: 5, baseMult: 1.0, lvChips: 8, lvMult: 0.8, color: '#94a3b8'
    },
    pair: {
      id: 'pair', name: '双将劈扣', rule: '2 张相同星级武将',
      physName: '重锤劈扣', physType: 'heavy',
      physDesc: '专破 0° 死平重甲厚卡与神盾！将其震翘至 22°（若已翘则直接砸翻）',
      baseChips: 10, baseMult: 1.8, lvChips: 10, lvMult: 1.0, color: '#f97316'
    },
    two_pair: {
      id: 'two_pair', name: '双翼震地', rule: '两对相同星级（4张）',
      physName: '双震裂地', physType: 'heavy_aoe',
      physDesc: '大范围重震波！可同时震翘或砸翻最多 3 张死平厚卡/神盾',
      baseChips: 18, baseMult: 2.2, lvChips: 14, lvMult: 1.2, color: '#fb923c'
    },
    trips: {
      id: 'trips', name: '本职三军', rule: '3 张相同星级武将',
      physName: '崩山重扣', physType: 'heavy_aoe',
      physDesc: '崩山重击！直接震翻已翘重甲并大范围破开死平铁板与神盾',
      baseChips: 26, baseMult: 3.0, lvChips: 18, lvMult: 1.6, color: '#ef4444'
    },
    ladder: {
      id: 'ladder', name: '兵将梯队', rule: '4~5 张连续星级 (如 1★-2★-3★-4★)',
      physName: '贴地旋切', physType: 'slice',
      physDesc: '飞盘贴地削底！专克反光妖膜滑卡，台球式连环折射铲翻滑膜',
      baseChips: 30, baseMult: 3.4, lvChips: 22, lvMult: 1.8, color: '#38bdf8'
    },
    nation: {
      id: 'nation', name: '举国狂风', rule: '5 张同一神系 (持白羽扇仅需 4 张)',
      physName: '伯努利狂风', physType: 'wind',
      physDesc: '全场巨风席卷一切薄卡与【已破甲翘边卡】！（吹不动未破甲0°厚卡与滑膜）',
      baseChips: 35, baseMult: 4.0, lvChips: 25, lvMult: 2.0, color: '#facc15'
    },
    epic_duo: {
      id: 'epic_duo', name: '宿命合击', rule: '同典故 CP 双将同出 + 至少4张且同国>=3',
      physName: '天威破阵风雷', physType: 'omni',
      physDesc: '先震地破开死平重甲，再化狂风连根掀翻全场敌卡！',
      baseChips: 50, baseMult: 5.5, lvChips: 32, lvMult: 2.8, color: '#e879f9'
    }
  };

  // 二次凸函数连翻乘区：F=0 严格 0 分！
  function calcFlipMultiplier(F) {
    if (F <= 0) return 0;
    return Number((1.0 + 0.65 * (F - 1) + 0.15 * (F - 1) * (F - 1)).toFixed(2));
  }

  // 敌方靶卡物理材质定义
  const ENEMY_TYPES = {
    thin: {
      type: 'thin', name: '轻甲斥候卡', tag: '微翘 15°',
      weakness: '狂风/点切易翻', angle: 15, layers: 1,
      borderColor: '#cbd5e1', badgeBg: '#334155',
      desc: '边缘自然微翘 15°，点切与举国狂风均可轻松掀翻。'
    },
    thick: {
      type: 'thick', name: '玄铁重甲卡', tag: '0° 死平铁板',
      weakness: '需【劈扣】破甲震翘', angle: 0, layers: 1,
      borderColor: '#f97316', badgeBg: '#7c2d12',
      desc: '0° 死平紧贴桌面！狂风与旋切完全吹不动（0%），必须先用对子/三条【劈扣】砸翘至 22°！'
    },
    film: {
      type: 'film', name: '妖膜诡滑卡', tag: '镜面滑膜',
      weakness: '需【梯队旋切/奇袭】破膜', angle: 4, layers: 1,
      borderColor: '#38bdf8', badgeBg: '#0c4a6e',
      desc: '覆有滑溜妖膜，重锤劈扣会打滑、狂风吹过无受力点！需用【兵将梯队】旋切或【奇袭】利刃铲翻。'
    },
    shield: {
      type: 'shield', name: '神域黄金盾卡', tag: '0° 双层神盾',
      weakness: '先劈扣破盾 ➔ 再狂风/重击掀翻', angle: 0, layers: 2,
      borderColor: '#facc15', badgeBg: '#713f12',
      desc: '外域主神赐福的极重圣盾！第 1 次劈扣必定只能震碎外盾使其翘起 22°，第 2 击才能彻底掀翻！'
    }
  };

  // 全图鉴人物模板（图片严格对齐人工核验后的 v4-neon/assets/cards/ 真实画面！）
  const HERO_CATALOG = [
    // === 大夏历史 (huaxia) ===
    { id: 'hx_qin1',    name: '秦锐士',       nation: 'huaxia', stars: 1, role: 'vanguard', chips: 5,  mult: 0, img: '../assets/cards/f08.webp', lore: '玄甲执戈，大夏最坚实的破阵步卒。' },
    { id: 'hx_qin2',    name: '藤甲盾兵',     nation: 'huaxia', stars: 1, role: 'vanguard', chips: 6,  mult: 0, img: '../assets/cards/f09.webp', lore: '浸油老藤编甲，落地如铁石砸桌。' },
    { id: 'hx_baima1',  name: '白马义从',     nation: 'huaxia', stars: 2, role: 'raider',   chips: 8,  mult: 0, img: '../assets/cards/h19.webp', lore: '轻骑疾驰贴地掠阵，专挑滑膜死角。' },
    { id: 'hx_nu',      name: '连弩校尉',     nation: 'huaxia', stars: 2, role: 'mage',     chips: 7,  mult: 1, img: '../assets/cards/h28.webp', lore: '十矢齐发引动破风气旋。' },
    { id: 'hx_mulan',   name: '巾帼·花木兰',  nation: 'huaxia', stars: 3, role: 'raider',   chips: 12, mult: 1, img: '../assets/cards/h29.webp', lore: '万里赴戎机，朔气传金柝。' },
    { id: 'hx_qinqiong',name: '门神·秦琼',    nation: 'huaxia', stars: 3, role: 'vanguard', chips: 13, mult: 1, img: '../assets/cards/h30.webp', lore: '双锏重逾百斤，一扣震裂石桌。' },
    { id: 'hx_zhaoyun', name: '常山·赵云',    nation: 'huaxia', stars: 4, role: 'raider',   chips: 16, mult: 2, img: '../assets/cards/h27.webp', cpGroup: 'shuhan', cpLabel: '蜀汉双璧', lore: '七进七出银枪破膜，与卧龙/关羽同出触发【宿命合击】。' },
    { id: 'hx_guanyu',  name: '武圣·关羽',    nation: 'huaxia', stars: 4, role: 'vanguard', chips: 20, mult: 3, img: '../assets/cards/h14.webp', cpGroup: 'shuhan', cpLabel: '蜀汉双璧', shopCost: 5, lore: '青龙偃月刀劈落，重甲神盾皆碎裂。' },
    { id: 'hx_huo',     name: '冠军侯·霍去病',nation: 'huaxia', stars: 4, role: 'raider',   chips: 18, mult: 3, img: '../assets/cards/h15.webp', cpGroup: 'hanfeng', cpLabel: '汉家兵仙', shopCost: 5, lore: '封狼居胥，疾风突袭连破诡膜。' },
    { id: 'hx_hanxin',  name: '兵仙·韩信',    nation: 'huaxia', stars: 4, role: 'mage',     chips: 17, mult: 3, img: '../assets/cards/h16.webp', cpGroup: 'hanfeng', cpLabel: '汉家兵仙', shopCost: 5, lore: '多多益善，统御兵将梯队如臂使指。' },
    { id: 'hx_yuefei',  name: '武穆·岳飞',    nation: 'huaxia', stars: 4, role: 'vanguard', chips: 19, mult: 3, img: '../assets/cards/h32.webp', shopCost: 5, lore: '撼山易，撼岳家军难！' },
    { id: 'hx_baiqi',   name: '人屠·白起',    nation: 'huaxia', stars: 5, role: 'vanguard', chips: 26, mult: 4, img: '../assets/cards/h31.webp', shopCost: 7, lore: '杀神降世，重锤震地令万神胆寒。' },
    { id: 'hx_xiangyu', name: '西楚霸王·项羽',nation: 'huaxia', stars: 5, role: 'vanguard', chips: 28, mult: 5, img: '../assets/cards/h17.webp', shopCost: 8, lore: '力拔山兮气盖世！单骑亦有破鼎神力。' },

    // === 蒙尘华夏废卡（开局自带，实战试炼当场真名破封！） ===
    {
      id: 'hx_zhuge',
      name: '坐木车村夫',
      trueName: '卧龙·诸葛亮',
      nation: 'none',
      trueNation: 'huaxia',
      stars: 1,
      trueStars: 4,
      role: 'mage',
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
      cpLabel: '蜀汉双璧',
      lore: '外域神使眼中的“灰扑扑无名废卡”。随军或观摩破防累计 4 点进度，当场洗尽铅华破封为【4★卧龙·诸葛亮】并赋予借东风气旋！'
    },
    {
      id: 'sx_nezha',
      name: '红肚兜顽童',
      trueName: '三坛海会·哪吒',
      nation: 'none',
      trueNation: 'shenxian',
      stars: 1,
      trueStars: 5,
      role: 'raider',
      chips: 2,
      trueChips: 28,
      mult: 0,
      trueMult: 4,
      img: '../assets/cards/h24.webp',
      disguised: true,
      awakened: false,
      trialProgress: 0,
      trialNeed: 4,
      cpGroup: 'tianting',
      cpLabel: '大闹天宫',
      lore: '被人嘲笑的1★孩童废画。随军累计掀翻/破甲 4 张敌卡，混天绫火尖枪冲破封印，觉醒为【5★哪吒三太子】！'
    },

    // === 大夏仙神 & 洪荒至圣 (shenxian) ===
    { id: 'sx_lishi',   name: '天庭力士',     nation: 'shenxian', stars: 1, role: 'vanguard', chips: 5,  mult: 0, img: '../assets/cards/f10.webp', lore: '搬山挪石的天门守卫。' },
    { id: 'sx_hou',     name: '花果山猴兵',   nation: 'shenxian', stars: 2, role: 'raider',   chips: 8,  mult: 0, img: '../assets/cards/f01.webp', lore: '灵巧敏捷，贴桌翻腾抓破妖膜。' },
    { id: 'sx_leibing', name: '雷部天兵',     nation: 'shenxian', stars: 3, role: 'mage',     chips: 11, mult: 1, img: '../assets/cards/w15.webp', lore: '掌引九霄紫电鼓荡风压。' },
    { id: 'sx_juling',  name: '巨灵神将',     nation: 'shenxian', stars: 4, role: 'vanguard', chips: 16, mult: 1, img: '../assets/cards/h26.webp', lore: '宣花大斧劈山裂石。' },
    { id: 'sx_yangjian',name: '二郎显圣·杨戬',nation: 'shenxian', stars: 4, role: 'vanguard', chips: 20, mult: 3, img: '../assets/cards/h25.webp', cpGroup: 'tianting', cpLabel: '大闹天宫', shopCost: 6, lore: '天眼洞穿虚妄，三尖两刃刀镇压八荒。' },
    { id: 'sx_wukong',  name: '齐天大圣·孙悟空',nation:'shenxian', stars: 5, role: 'raider',   chips: 28, mult: 5, img: '../assets/cards/h23.webp', cpGroup: 'tianting', cpLabel: '大闹天宫', shopCost: 8, lore: '如意金箍棒一万三千五百斤！与杨戬/哪吒同出触发【宿命合击】。' },
    // 6★ 洪荒概念至圣（绝不在普通卡池白送，仅能由【洪荒禁卷】献祭飞升召唤！）
    { id: 'hh_tongtian',name: '洪荒·通天教主',nation: 'shenxian', stars: 6, role: 'mage',     chips: 40, mult: 6, img: '../assets/cards/h22.webp', cpGroup: 'tianting', cpLabel: '洪荒圣威', isHonghuang: true, specialOnly: true, lore: '【6★洪荒至圣】非铜非铁亦非钢，曾须山下藏！参战计分时独立触发 ×1.40 圣人剑阵乘区！' },
    { id: 'hh_taiyi',   name: '洪荒·东皇太一',nation: 'shenxian', stars: 6, role: 'vanguard', chips: 42, mult: 6, img: '../assets/cards/w07.webp', cpGroup: 'tianting', cpLabel: '洪荒圣威', isHonghuang: true, specialOnly: true, lore: '【6★洪荒至圣】混沌钟响镇压诸天万神！参战计分时独立触发 ×1.40 圣人皇威乘区！' },

    // === 西方众神 (west) ===
    { id: 'ws_sparta',  name: '斯巴达重步',   nation: 'west', stars: 1, role: 'vanguard', chips: 6,  mult: 0, img: '../assets/cards/f11.webp', lore: '青铜圆盾长矛方阵。' },
    { id: 'ws_mino',    name: '迷宫牛头人',   nation: 'west', stars: 2, role: 'vanguard', chips: 9,  mult: 0, img: '../assets/cards/f06.webp', lore: '克里特巨斧蛮力砸击。' },
    { id: 'ws_medusa',  name: '蛇发·美杜莎',  nation: 'west', stars: 3, role: 'mage',     chips: 11, mult: 1, img: '../assets/cards/w05.webp', lore: '石化凝视凝滞空气流场。' },
    { id: 'ws_valk',    name: '女武神瓦尔基里',nation:'west', stars: 4, role: 'raider',   chips: 15, mult: 1, img: '../assets/rivals/r9.webp', lore: '英灵殿天马俯冲旋切。' },
    { id: 'ws_thor',    name: '雷霆主神·索尔',nation: 'west', stars: 5, role: 'vanguard', chips: 26, mult: 4, img: '../assets/cards/f15.webp', shopCost: 7, lore: '阿斯加德雷锤轰击，亦可被大夏禁卷吞噬神格！' },
    { id: 'ws_zeus',    name: '神王·宙斯',    nation: 'west', stars: 5, role: 'mage',     chips: 27, mult: 4, img: '../assets/cards/w12.webp', shopCost: 7, lore: '奥林匹斯至高雷霆风暴。' },

    // === 东瀛百鬼/高天原 (japan) ===
    { id: 'jp_kappa',   name: '水渊河童',     nation: 'japan', stars: 1, role: 'raider',   chips: 5,  mult: 0, img: '../assets/cards/w00.webp', lore: '潜伏湿滑水膜的低阶小妖。' },
    { id: 'jp_oni',     name: '赤鬼武士',     nation: 'japan', stars: 2, role: 'vanguard', chips: 9,  mult: 0, img: '../assets/cards/f02.webp', lore: '狼牙铁棒猛砸。' },
    { id: 'jp_tengu',   name: '鞍马大天狗',   nation: 'japan', stars: 3, role: 'mage',     chips: 11, mult: 1, img: '../assets/cards/w04.webp', lore: '团扇唤起山间妖风。' },
    { id: 'jp_yuki',    name: '九尾·玉藻前',  nation: 'japan', stars: 4, role: 'mage',     chips: 14, mult: 2, img: '../assets/cards/w03.webp', lore: '幻术妖狐惑乱牌桌气机。' },
    { id: 'jp_susanoo', name: '荒神·须佐之男',nation: 'japan', stars: 5, role: 'raider',   chips: 26, mult: 4, img: '../assets/cards/f04.webp', shopCost: 7, lore: '高天原暴风斩蛇之剑。' },

    // === 天竺吠陀 (india) ===
    { id: 'in_naga',    name: '娜迦蛇卫',     nation: 'india', stars: 1, role: 'raider',   chips: 5,  mult: 0, img: '../assets/cards/f13.webp', lore: '盘踞神庙石阶的蛇形护卫。' },
    { id: 'in_yaksha',  name: '夜叉鬼卒',     nation: 'india', stars: 2, role: 'vanguard', chips: 8,  mult: 0, img: '../assets/cards/w10.webp', lore: '迅猛凶悍的护法鬼众。' },
    { id: 'in_garuda',  name: '金翅迦楼罗',   nation: 'india', stars: 3, role: 'raider',   chips: 12, mult: 1, img: '../assets/cards/f05.webp', lore: '业火金翼专啄妖蛇滑膜。' },
    { id: 'in_asura',   name: '阿修罗战狂',   nation: 'india', stars: 4, role: 'vanguard', chips: 15, mult: 2, img: '../assets/cards/f12.webp', lore: '三头六臂重象踏阵。' },
    { id: 'in_shiva',   name: '毁灭主神·湿婆',nation: 'india', stars: 5, role: 'mage',     chips: 27, mult: 5, img: '../assets/cards/f07.webp', shopCost: 8, lore: '灭世业火之舞，焚尽残存敌牌。' }
  ];

  // 传世神器 / 镇场法宝池（对标《小丑牌》Jokers：严格遵循左加右乘！）
  const ARTIFACT_POOL = [
    {
      id: 'a_fan', name: '诸葛白羽扇', tag: '规则改写 · +倍率', kind: 'add', cost: 5,
      icon: '🪶', img: '../assets/cards/h20.webp',
      desc: '4 张同神系即可成【举国狂风】！每张计分大夏/仙神卡额外 +2.2 倍率。'
    },
    {
      id: 'a_hammer', name: '雷神碎甲锤', tag: '破甲神器 · +底劲', kind: 'phys', cost: 5,
      icon: '🔨', img: '../assets/cards/w14.webp',
      desc: '【劈扣】可直接砸翻 1 张死平厚卡并扩震邻卡，每次出击固定 +18 底劲。'
    },
    {
      id: 'a_blade', name: '草薙破膜刀', tag: '破膜利器 · +倍率', kind: 'add', cost: 5,
      icon: '⚔️', img: '../assets/cards/w13.webp',
      desc: '任何炸法均可额外划破 1 张妖膜滑卡；本拍连翻 ≥2 张时 +5.0 倍率。'
    },
    {
      id: 'a_wheel', name: '哪吒风火轮', tag: '巧劲增幅 · +底劲', kind: 'add', cost: 5,
      icon: '🔥', img: '../assets/cards/h21.webp',
      desc: '每张参战【奇袭】角色 +16 底劲，且战意积攒速度提升 30%。'
    },
    {
      id: 'a_drum', name: '湿婆毁灭鼓', tag: '献祭成长 · ×乘倍', kind: 'grow', cost: 6,
      icon: '🥁', img: '../assets/cards/f14.webp', xBase: 1.15,
      desc: '初始 ×1.15 独立乘倍；本局每裁减或献祭 1 张手牌，永久 +0.16 乘倍！（建议放右侧槽）'
    },
    {
      id: 'a_seal', name: '传国受命玉玺', tag: '国威镇场 · ×乘倍', kind: 'xmult', cost: 7,
      icon: '👑', img: '../assets/relic-yuxi.webp', xVal: 1.55,
      desc: '计分阵容中同一神系 ≥3 人时，总伤独立 ×1.55！（放最右侧放大前序所有倍率）'
    },
    {
      id: 'a_mirror', name: '昆仑古铜镜', tag: '法则复制 · ×乘倍', kind: 'xmult', cost: 8,
      icon: '🪞', img: '../assets/cards/w06.webp', xVal: 1.55,
      desc: '完整复制其【右侧相邻】法宝的触发效果！（无右侧法宝时保底 ×1.35）'
    },
    {
      id: 'a_zhuxian', name: '洪荒诛仙阵图', tag: '至圣杀阵 · ×乘倍', kind: 'xmult', cost: 9,
      icon: '✴️', img: '../assets/scroll-war.webp', xVal: 1.85,
      desc: '单拍连翻 ≥3 张敌卡时诛仙四剑齐落，总伤独立 ×1.85！'
    }
  ];

  // 消耗品池：① 阵书秘笈(星球牌) ② 军令修行符(塔罗牌) ③ 洪荒禁卷(幻灵牌 Spectral)
  const CONSUMABLE_POOL = [
    // 阵书秘笈 (Planet)
    { id: 'c_book_pair',   cat: 'book',   name: '《破甲重锤谱》', cost: 3, targetForm: 'pair',     desc: '永久升级【双将劈扣】等级 (+10底劲 +1.0倍率，增强震翘范围)' },
    { id: 'c_book_trips',  cat: 'book',   name: '《三军崩山策》', cost: 3, targetForm: 'trips',    desc: '永久升级【本职三军】等级 (+18底劲 +1.6倍率)' },
    { id: 'c_book_ladder', cat: 'book',   name: '《梯队旋切录》', cost: 3, targetForm: 'ladder',   desc: '永久升级【兵将梯队】等级 (+22底劲 +1.8倍率，破滑膜更稳)' },
    { id: 'c_book_nation', cat: 'book',   name: '《八阵借风图》', cost: 3, targetForm: 'nation',   desc: '永久升级【举国狂风】等级 (+25底劲 +2.0倍率，扇风主力必升)' },
    { id: 'c_book_epic',   cat: 'book',   name: '《宿命合击卷》', cost: 4, targetForm: 'epic_duo', desc: '永久升级【宿命合击】等级 (+32底劲 +2.8倍率)' },

    // 军令修行符 (Tarot)
    { id: 'c_talisman_cull',   cat: 'talisman', name: '精兵裁军令',   cost: 4, action: 'cull2',    needSelect: 2, maxSelect: 2, desc: '从当前手牌或牌库勾选 1~2 张低星异国杂兵永久裁撤（提纯抽牌率，养湿婆鼓！）' },
    { id: 'c_talisman_huaxia', cat: 'talisman', name: '大夏归化诏',   cost: 4, action: 'toHuaxia', needSelect: 1, maxSelect: 2, desc: '将勾选的 1~2 张外域神将归化为【大夏历史】国色，更容易凑齐举国狂风！' },
    { id: 'c_talisman_copper', cat: 'talisman', name: '督战铜皮甲符', cost: 4, action: 'copper',   needSelect: 1, maxSelect: 1, desc: '赋予 1 张人物【督战铜皮】：留在手中不出战时，每拍自动提供 ×1.30 独立乘倍！' },
    { id: 'c_talisman_glass',  cat: 'talisman', name: '狂暴琉璃战纹', cost: 4, action: 'glass',    needSelect: 1, maxSelect: 1, desc: '赋予 1 张主力【狂暴琉璃】：参战计分时独立 ×1.45 乘倍（高风险：出战后 15% 概率碎裂）' },

    // 洪荒禁卷 (Spectral 幻灵牌 —— 高风险逆天改命)
    { id: 'c_spec_redseal',   cat: 'spectral', name: '禁卷·双响朱砂印', cost: 5, action: 'redSeal',   needSelect: 1, maxSelect: 1, desc: '【幻灵禁术】消耗 2 铜钱祭礼，为 1 张神将盖上【红双响火漆】：每次参战连续结算 2 次全部底劲、倍率与琉璃乘区！' },
    { id: 'c_spec_devour',    cat: 'spectral', name: '禁卷·斩神夺格诀', cost: 5, action: 'devour',    needSelect: 2, maxSelect: 2, desc: '【幻灵禁术】勾选 2 张手牌：献祭销毁第 1 张卡，将其全部底劲与倍率永久吞噬缝合到第 2 张主将身上！' },
    { id: 'c_spec_honghuang', cat: 'spectral', name: '禁卷·封神榜降圣', cost: 6, action: 'summon6',   needSelect: 1, maxSelect: 1, desc: '【最高幻灵】献祭勾选的 1 张手牌，感召 6★ 洪荒概念至圣【通天教主】或【东皇太一】直接降临牌库（自带 ×1.40 圣威）！' }
  ];

  // 3 大赛段 9 关渐进高压试炼（数值 100% 锁定 9,000 局蒙特卡洛黄金中点！）
  const STAGES = [
    {
      code: '1-1', ante: 1, name: '旧院石桌 · 初试锋芒',
      rivalName: '邻院铁虎', rivalTitle: '本土街区擂主', rivalAvatar: '../assets/rivals/r0.webp',
      target: 800, shots: 4, discards: 3, reward: 5,
      enemies: ['thin', 'thin', 'thick', 'thick'],
      quoteStart: '“拿几张灰扑扑的华夏旧画就敢上桌？我这两块死平铁板卡，你扇断手也吹不动！”',
      quoteArmorBreak: '“嘶——双将劈扣？！居然把我的死平铁板震翘起来了？！”',
      quoteDefeat: '“连掀清台？！你那张村夫废卡刚刚闪了一下金光是怎么回事……”'
    },
    {
      code: '1-2', ante: 1, name: '青石巷口 · 铁甲连营',
      rivalName: '重甲阿猛', rivalTitle: '省青训守关人', rivalAvatar: '../assets/rivals/r2.webp',
      target: 2150, shots: 4, discards: 3, reward: 6,
      enemies: ['thin', 'thick', 'thick', 'thick', 'film'],
      quoteStart: '“三块 0° 死平玄铁加一张妖膜滑卡！光靠蛮力扇风，你连 1 分都拿不到！”',
      quoteArmorBreak: '“好狠的破甲劲道！不好，铁板全翘边了，他要起狂风了！”',
      quoteDefeat: '“先破甲再借风连掀……这套华夏古阵法到底是什么来头？！”'
    },
    {
      code: '1-3', ante: 1, isBoss: true, name: '【首领】镇院玄铁壁',
      rivalName: '黑曜执事·佐藤', rivalTitle: '东瀛驻赛观察使', rivalAvatar: '../assets/rivals/r4.webp',
      target: 4200, shots: 4, discards: 3, reward: 8,
      bossRule: 'heavy_armor', bossRuleDesc: '【首领威压】全场无微翘薄卡！4 张 0° 死平重甲 + 1 张妖膜，未破甲直接扇风必得 0 分！',
      enemies: ['thick', 'thick', 'thick', 'thick', 'film'],
      quoteStart: '“大夏早已失落神谱，满桌 0° 死平重甲，看你那张 1★ 废画如何翻天？”',
      quoteArmorBreak: '“纳尼？！四块重甲竟被硬生生震出破绽？！”',
      quoteDefeat: '“八嘎！那张坐木车的村夫……竟是千古智圣卧龙？！”'
    },
    {
      code: '2-1', ante: 2, name: '高天原外围 · 百鬼妖膜',
      rivalName: '阴阳师·晴明裔', rivalTitle: '东瀛神选队先锋', rivalAvatar: '../assets/rivals/r5.webp',
      target: 7400, shots: 4, discards: 3, reward: 7,
      enemies: ['film', 'film', 'film', 'thick', 'thick'],
      quoteStart: '“欢迎来到国运外卡赛！三张镜面妖膜滑卡，你的重锤劈扣只会打滑空拍！”',
      quoteArmorBreak: '“贴地旋切？！竟顺着桌面把我的妖膜从底下铲开了！”',
      quoteDefeat: '“可恶……大夏的兵将梯队，竟比式神结界还要精密！”'
    },
    {
      code: '2-2', ante: 2, name: '出云神社 · 八岐蛇鳞',
      rivalName: '鬼切丸', rivalTitle: '高天原斩妖司', rivalAvatar: '../assets/rivals/r6.webp',
      target: 12800, shots: 4, discards: 3, reward: 8,
      enemies: ['film', 'film', 'thick', 'thick', 'shield'],
      quoteStart: '“神域黄金双层盾首次登场！一锤破不开它的圣光！”',
      quoteArmorBreak: '“第一层神盾裂了！快挡住他下一拍的举国狂风！”',
      quoteDefeat: '“连双层神盾都被连根掀翻……快禀报须佐大人！”'
    },
    {
      code: '2-3', ante: 2, isBoss: true, name: '【首领】须佐暴风神域',
      rivalName: '荒神使·须佐御魂', rivalTitle: '东瀛国运镇场主将', rivalAvatar: '../assets/rivals/r7.webp',
      target: 20500, shots: 4, discards: 3, reward: 10,
      bossRule: 'wind_flatten', bossRuleDesc: '【八岐妖风】每拍结算后，妖风有 65% 概率把 1 张已破甲翘边卡重新吹回 0° 死平态！',
      enemies: ['film', 'film', 'thick', 'shield', 'shield'],
      quoteStart: '“在须佐之男的暴风里，就算你砸翘了神盾，我的妖风也会立刻把它压平！”',
      quoteArmorBreak: '“这股金色战意……你竟敢在神明面前蓄势反扑？！”',
      quoteDefeat: '“三坛海会大神……红肚兜孩童竟是莲花化身真神？！”'
    },
    {
      code: '3-1', ante: 3, name: '恒河业火 · 阿修罗界',
      rivalName: '婆罗门·迦尔纳', rivalTitle: '天竺吠陀神殿使', rivalAvatar: '../assets/rivals/r8.webp',
      target: 33000, shots: 4, discards: 3, reward: 9,
      enemies: ['thick', 'thick', 'film', 'shield', 'shield'],
      quoteStart: '“踏入万神国运决战圈！没有三万分以上的神威，休想越过湿婆业火！”',
      quoteArmorBreak: '“大夏神器共鸣的乘区……竟能把风压叠到如此恐怖的境地！”',
      quoteDefeat: '“天竺战象阵……全数翻面溃败！”'
    },
    {
      code: '3-2', ante: 3, name: '英灵圣殿 · 雷神金盾',
      rivalName: '女武神·布伦希尔德', rivalTitle: '阿斯加德神卫长', rivalAvatar: '../assets/rivals/r9.webp',
      target: 51000, shots: 4, discards: 3, reward: 10,
      enemies: ['shield', 'shield', 'shield', 'film', 'film'],
      quoteStart: '“三面阿斯加德双层黄金盾！哪怕奥丁亲至也休想一拍掀开！”',
      quoteArmorBreak: '“黄金圣盾在悲鸣？！大夏竟连洪荒时代的概念圣人都能唤出？！”',
      quoteDefeat: '“英灵殿向真正的弑神者致敬……众神之巅在等你。”'
    },
    {
      code: '3-3', ante: 3, isBoss: true, name: '【终局首领】万神黄昏圣坛',
      rivalName: '宙斯&湿婆联军神使', rivalTitle: '万国神权裁决者', rivalAvatar: '../assets/rivals/r9.webp',
      target: 78000, shots: 4, discards: 3, reward: 20,
      bossRule: 'god_domain', bossRuleDesc: '【万神神威】三面双层圣盾镇场，且单拍只翻 1 张敌卡时伤害减半（逼迫跨拍破盾连翻清台）！',
      enemies: ['shield', 'shield', 'shield', 'thick', 'film'],
      quoteStart: '“78,000 分神权天堑！单打独斗在众神面前皆为蝼蚁，接招吧大夏穿越者！”',
      quoteArmorBreak: '“诛仙剑气与举国狂风合流了？！快护住至高神座——！”',
      quoteDefeat: '“万神翻覆，华夏神谱重归苍穹之巅！！”'
    }
  ];

  // 生成标准 24 张初始牌库（五大神系低中阶齐全，含 2 张蒙尘华夏废卡，绝不白送 5★/6★！）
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
      // 大夏历史 7 张 (含 1 张蒙尘废卡《坐木车村夫》)
      'hx_qin1', 'hx_qin2', 'hx_baima1', 'hx_nu', 'hx_mulan', 'hx_zhaoyun', 'hx_zhuge',
      // 大夏仙神 5 张 (含 1 张蒙尘废卡《红肚兜顽童》)
      'sx_lishi', 'sx_hou', 'sx_leibing', 'sx_juling', 'sx_nezha',
      // 西方众神 4 张
      'ws_sparta', 'ws_mino', 'ws_medusa', 'ws_valk',
      // 东瀛百鬼 4 张
      'jp_kappa', 'jp_oni', 'jp_tengu', 'jp_yuki',
      // 天竺吠陀 4 张
      'in_naga', 'in_yaksha', 'in_garuda', 'in_asura'
    ];
    return starterIds.map(instantiateHero);
  }

  // 获取单张人物卡当前实战生效属性（区分蒙尘态 vs 真名破封态）
  function getCardEffective(c) {
    if (c.disguised && !c.awakened) {
      return {
        displayName: c.name,
        nation: 'none',
        stars: 0, // 蒙尘态未显露星级，不误触对子/三条，作为随军观摩试炼位！
        role: c.role,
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
      role: c.role,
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

  // 核心战阵识别 + 《小丑牌》有效计分编制提取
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
    // 若队伍中携带未破封的华夏智圣《坐木车村夫》且已有 >=4 张大夏历史同袍，暗藏借东风气旋视同举国狂风！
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

  // 生成《小丑牌》式逐卡弹跳算分时间轴步骤（用于 UI 逐拍声画演出！）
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
            label: '未掀翻敌卡 · 本拍 0 分（破甲翘边态与战意已保留！）'
          }
        ]
      };
    }

    let chips = evalRes.fChips;
    let mult = evalRes.fMult;
    let xMult = 1.0;

    // 1. 参战有效编制人物从左到右逐张弹跳计分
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
          label: `${t === 1 ? '【双响印连击】' : ''}${e.displayName} +${e.chips}底劲${e.mult > 0 ? ` +${e.mult}倍率` : ''}`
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
            label: `${e.displayName}【琉璃狂暴】×1.45`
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
            label: `${e.displayName}【洪荒圣威】×1.40`
          });
        }
      }
    }

    // 2. 物理连翻二次凸函数乘区引爆
    const flipMult = calcFlipMultiplier(flippedCount);
    xMult = Number((xMult * flipMult).toFixed(3));
    steps.push({
      kind: 'physics',
      flippedCount,
      flipMult,
      chips,
      mult,
      xMult,
      label: `连掀 ${flippedCount} 张敌卡！物理乘区 ×${flipMult}`
    });

    if (sweetSpot) {
      xMult = Number((xMult * 1.25).toFixed(3));
      steps.push({
        kind: 'sweet',
        chips,
        mult,
        xMult,
        label: '巧劲绿区完美发力！×1.25'
      });
    }

    // 3. 留手【督战铜皮】人物触发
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
          label: `留手督战【${e.displayName}】铜皮 ×1.30`
        });
      }
    }

    // 4. 顶栏法宝严格按【从左到右】槽位顺序触发（左加右乘！）
    const huaxiaPlayed = evalRes.scoringEffs.filter((e) => e.nation === 'huaxia' || e.nation === 'shenxian').length;
    const raiderPlayed = evalRes.scoringEffs.filter((e) => e.role === 'raider').length;

    function applySingleArtifact(art, slotIdx, isMirrored) {
      const prefix = isMirrored ? '【铜镜复制】' : '';
      if (art.id === 'a_hammer') {
        chips += 18;
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}雷神碎甲锤 +18底劲` });
      } else if (art.id === 'a_wheel' && raiderPlayed > 0) {
        const addC = raiderPlayed * 16;
        chips += addC;
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}风火轮 +${addC}底劲` });
      } else if (art.id === 'a_fan' && huaxiaPlayed > 0) {
        const addM = Number((huaxiaPlayed * 2.2).toFixed(1));
        mult = Number((mult + addM).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}诸葛白羽扇 +${addM}倍率` });
      } else if (art.id === 'a_blade' && flippedCount >= 2) {
        mult = Number((mult + 5.0).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}草薙破膜刀 +5.0倍率` });
      } else if (art.id === 'a_drum') {
        const xv = Number((art.xBase + sacrificedCount * 0.16).toFixed(2));
        xMult = Number((xMult * xv).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}湿婆毁灭鼓 ×${xv}` });
      } else if (art.id === 'a_seal' && evalRes.maxNation >= 3) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}传国玉玺 ×${art.xVal}` });
      } else if (art.id === 'a_zhuxian' && flippedCount >= 3) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, artId: art.id, chips, mult, xMult, label: `${prefix}洪荒诛仙阵图 ×${art.xVal}` });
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
          steps.push({ kind: 'artifact', slotIdx: i, artId: art.id, chips, mult, xMult, label: '昆仑古铜镜(无右邻保底) ×1.35' });
        }
      } else {
        applySingleArtifact(art, i, false);
      }
    }

    // 5. 终局 Boss 神域规则检验
    if (bossRule === 'god_domain' && flippedCount === 1) {
      xMult = Number((xMult * 0.5).toFixed(3));
      steps.push({ kind: 'boss_debuff', chips, mult, xMult, label: '【万神神威】仅单翻1张伤害减半 ×0.5' });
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
    ROLES,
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
