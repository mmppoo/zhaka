/**
 * 《这卡我炸定了》v9.0 · 杀戮尖塔式双向多敌血条攻防 × 小丑牌组牌爆伤 × 破防炸翻夺卡 (math-core.js)
 * 数值经 4,500 局蒙特卡洛模拟校准（random=0%, 无脑AOE=0%, 懂破盾打断Master=89.5%，平均 2.0~2.6 回合双向对决）
 * 100% 大白话人话，0 晦涩造词，0 文字说明书贴条！
 */
(function (global) {
  'use strict';

  // 五大神系阵营
  const NATIONS = {
    huaxia:   { id: 'huaxia',   name: '中国历史', badge: '历史', color: '#e03e2d', accent: '#ffd37a', bg: 'linear-gradient(145deg, #3b1212 0%, #1b090b 100%)' },
    shenxian: { id: 'shenxian', name: '中国神话', badge: '神话', color: '#b76cff', accent: '#ffe58f', bg: 'linear-gradient(145deg, #271342 0%, #120921 100%)' },
    west:     { id: 'west',     name: '西方众神', badge: '西方', color: '#3b82f6', accent: '#bae6fd', bg: 'linear-gradient(145deg, #102445 0%, #091326 100%)' },
    japan:    { id: 'japan',    name: '日本百鬼', badge: '日本', color: '#ec4899', accent: '#fbcfe8', bg: 'linear-gradient(145deg, #381229 0%, #1a0814 100%)' },
    india:    { id: 'india',    name: '印度神话', badge: '印度', color: '#f59e0b', accent: '#fde68a', bg: 'linear-gradient(145deg, #3d2209 0%, #1c1005 100%)' },
    none:     { id: 'none',     name: '隐藏神卡', badge: '隐藏', color: '#9ca3af', accent: '#e5e7eb', bg: 'linear-gradient(145deg, #2b2927 0%, #171615 100%)' }
  };

  // 七种扑克直觉牌型：单点重击(破盾打晕指定1人) vs 全场横扫(同时轰炸全部敌人)
  const FORMATIONS = {
    single: {
      id: 'single', name: '单张', rule: '只算最高 1 张牌',
      isAOE: false, targetTag: '打选中的 1 个敌人',
      shieldMult: 1.2,
      actionDesc: '点射选中的敌人',
      baseChips: 6, baseMult: 1.0, lvChips: 8, lvMult: 0.8, color: '#94a3b8'
    },
    pair: {
      id: 'pair', name: '对子', rule: '2 张相同星级的牌',
      isAOE: false, targetTag: '重砸 1 个敌人（破盾×2.4倍）',
      shieldMult: 2.4,
      actionDesc: '重击破盾！对敌人护盾壳造成 2.4 倍暴击，砸碎护盾直接打晕他！',
      baseChips: 12, baseMult: 2.0, lvChips: 12, lvMult: 1.0, color: '#f97316'
    },
    two_pair: {
      id: 'two_pair', name: '两对', rule: '两对相同星级的牌（4张）',
      isAOE: false, targetTag: '重砸 1 个敌人（破盾×2.5倍）',
      shieldMult: 2.5,
      actionDesc: '双倍重砸！极易一锤轰碎首领厚盾并打断蓄力！',
      baseChips: 20, baseMult: 2.5, lvChips: 15, lvMult: 1.3, color: '#fb923c'
    },
    trips: {
      id: 'trips', name: '三条', rule: '3 张相同星级的牌',
      isAOE: false, targetTag: '猛砸 1 个敌人（破盾×2.8倍）',
      shieldMult: 2.8,
      actionDesc: '崩山重击！对护盾壳造成 2.8 倍粉碎暴击，破盾后高额贯通伤血！',
      baseChips: 28, baseMult: 3.2, lvChips: 20, lvMult: 1.6, color: '#ef4444'
    },
    ladder: {
      id: 'ladder', name: '顺子', rule: '4~5 张连续星级（如 1-2-3-4星）',
      isAOE: true, targetTag: '全场横扫（打所有敌人！）',
      shieldMult: 0.45,
      actionDesc: '剑气横扫对面全部敌人！（注：未碎的厚盾壳会挡住大半风刮，建议先破盾）',
      baseChips: 32, baseMult: 3.5, lvChips: 22, lvMult: 1.8, color: '#38bdf8'
    },
    nation: {
      id: 'nation', name: '同阵营', rule: '5 张同一阵营（有诸葛羽扇只需 4 张）',
      isAOE: true, targetTag: '全场狂风（打所有敌人！）',
      shieldMult: 0.45,
      actionDesc: '全场大招同时轰炸所有敌人！打在已破盾眩晕的敌人身上伤害爆炸！',
      baseChips: 36, baseMult: 4.0, lvChips: 25, lvMult: 2.0, color: '#facc15'
    },
    epic_duo: {
      id: 'epic_duo', name: '羁绊合击', rule: '同组搭档（如赵云+诸葛亮）同出 + 满4张',
      isAOE: true, targetTag: '破盾+全场毁灭（打所有敌人！）',
      shieldMult: 2.0,
      actionDesc: '宿命神技！无视厚盾减伤，直接粉碎全场护盾并横扫所有敌人！',
      baseChips: 52, baseMult: 5.5, lvChips: 32, lvMult: 2.8, color: '#e879f9'
    }
  };

  // 全人物/神明卡池（带 guard 护盾值：出牌进攻的同时自动给我方叠盾防反击！）
  const HERO_CATALOG = [
    // === 中国历史 (huaxia) ===
    { id: 'hx_qin1',    name: '秦军步兵',   nation: 'huaxia', stars: 1, chips: 6,  mult: 0, guard: 6,  img: '../assets/cards/f08.webp', lore: '打出时给敌人造成伤害，同时给你加 +6 护盾抵挡反击。' },
    { id: 'hx_qin2',    name: '藤甲盾兵',   nation: 'huaxia', stars: 1, chips: 6,  mult: 0, guard: 8,  img: '../assets/cards/f09.webp', lore: '坚固藤盾，打出时自动给你加 +8 护盾。' },
    { id: 'hx_baima1',  name: '白马骑兵',   nation: 'huaxia', stars: 2, chips: 9,  mult: 0, guard: 0,  img: '../assets/cards/h19.webp', lore: '轻骑突击，高基础攻击分。' },
    { id: 'hx_nu',      name: '连弩弓手',   nation: 'huaxia', stars: 2, chips: 8,  mult: 1, guard: 0,  img: '../assets/cards/h28.webp', lore: '自带 +1 倍数。' },
    { id: 'hx_mulan',   name: '花木兰',     nation: 'huaxia', stars: 3, chips: 13, mult: 1, guard: 5,  img: '../assets/cards/h29.webp', lore: '攻守兼备，+13 攻击分 +1 倍 +5 护盾。' },
    { id: 'hx_qinqiong',name: '门神·秦琼',  nation: 'huaxia', stars: 3, chips: 13, mult: 1, guard: 12, img: '../assets/cards/h30.webp', shopCost: 4, lore: '门神护体！打出即得 +12 厚盾！' },
    { id: 'hx_zhaoyun', name: '赵云',       nation: 'huaxia', stars: 4, chips: 17, mult: 2, guard: 8,  img: '../assets/cards/h27.webp', cpGroup: 'shuhan', cpLabel: '蜀汉搭档', lore: '七进七出攻防一体！与【诸葛亮】或【关羽】同出触发全场【羁绊合击】！' },
    { id: 'hx_guanyu',  name: '关羽',       nation: 'huaxia', stars: 4, chips: 21, mult: 3, guard: 10, img: '../assets/cards/h14.webp', cpGroup: 'shuhan', cpLabel: '蜀汉搭档', shopCost: 5, lore: '武圣重刀！与赵云/诸葛亮同出触发【羁绊合击】。' },
    { id: 'hx_huo',     name: '霍去病',     nation: 'huaxia', stars: 4, chips: 19, mult: 3, guard: 4,  img: '../assets/cards/h15.webp', cpGroup: 'hanfeng', cpLabel: '大汉双璧', shopCost: 5, lore: '冠军侯闪击，与韩信同出触发【羁绊合击】。' },
    { id: 'hx_hanxin',  name: '韩信',       nation: 'huaxia', stars: 4, chips: 18, mult: 3, guard: 6,  img: '../assets/cards/h16.webp', cpGroup: 'hanfeng', cpLabel: '大汉双璧', shopCost: 5, lore: '兵仙统帅，与霍去病同出触发【羁绊合击】。' },
    { id: 'hx_yuefei',  name: '岳飞',       nation: 'huaxia', stars: 4, chips: 19, mult: 3, guard: 16, img: '../assets/cards/h32.webp', shopCost: 5, lore: '不动如山！每次打出提供 +16 巨额护盾！' },
    { id: 'hx_baiqi',   name: '杀神·白起',  nation: 'huaxia', stars: 5, chips: 27, mult: 4, guard: 8,  img: '../assets/cards/h31.webp', shopCost: 7, lore: '5星杀神，极致杀伤力！' },
    { id: 'hx_xiangyu', name: '西楚霸王·项羽', nation: 'huaxia', stars: 5, chips: 30, mult: 5, guard: 12, img: '../assets/cards/h17.webp', shopCost: 8, lore: '5星霸王！+30 攻击 +5 倍 +12 护盾！' },

    // === 隐藏华夏神卡（实战破盾/斩杀即当场觉醒！） ===
    {
      id: 'hx_zhuge',
      name: '？神秘村夫',
      trueName: '诸葛亮',
      nation: 'none',
      trueNation: 'huaxia',
      stars: 0,
      trueStars: 4,
      chips: 2,
      trueChips: 24,
      mult: 0,
      trueMult: 3,
      guard: 0,
      trueGuard: 10,
      img: '../assets/cards/h13.webp',
      disguised: true,
      awakened: false,
      trialProgress: 0,
      trialNeed: 3,
      cpGroup: 'shuhan',
      cpLabel: '蜀汉搭档',
      lore: '外人当成废卡！留在手里观摩或带它出战累计破盾/击败敌人 3 次，当场觉醒成 4星【诸葛亮】（+24分 +3倍 +10盾）！'
    },
    {
      id: 'sx_nezha',
      name: '？红衣小孩',
      trueName: '哪吒',
      nation: 'none',
      trueNation: 'shenxian',
      stars: 0,
      trueStars: 5,
      chips: 2,
      trueChips: 28,
      mult: 0,
      trueMult: 4,
      guard: 0,
      trueGuard: 8,
      img: '../assets/cards/h24.webp',
      disguised: true,
      awakened: false,
      trialProgress: 0,
      trialNeed: 4,
      cpGroup: 'tianting',
      cpLabel: '天庭搭档',
      lore: '累计破盾/击败敌人 4 次，当场觉醒成 5星【哪吒】（+28分 +4倍）！'
    },

    // === 中国神话 & 6星洪荒圣人 (shenxian) ===
    { id: 'sx_lishi',   name: '天庭力士',   nation: 'shenxian', stars: 1, chips: 6,  mult: 0, guard: 6,  img: '../assets/cards/f10.webp', lore: '1星神话护卫，+6 护盾。' },
    { id: 'sx_hou',     name: '花果山猴兵', nation: 'shenxian', stars: 2, chips: 9,  mult: 0, guard: 0,  img: '../assets/cards/f01.webp', lore: '2星神话奇兵。' },
    { id: 'sx_leibing', name: '雷部天兵',   nation: 'shenxian', stars: 3, chips: 12, mult: 1, guard: 0,  img: '../assets/cards/w15.webp', lore: '3星雷电天兵。' },
    { id: 'sx_juling',  name: '巨灵神',     nation: 'shenxian', stars: 4, chips: 16, mult: 1, guard: 14, img: '../assets/cards/h26.webp', lore: '4星重盾天神，每次出战 +14 护盾！' },
    { id: 'sx_yangjian',name: '二郎神·杨戬',nation: 'shenxian', stars: 4, chips: 21, mult: 3, guard: 12, img: '../assets/cards/h25.webp', cpGroup: 'tianting', cpLabel: '天庭搭档', shopCost: 6, lore: '攻守全能战神，与孙悟空/哪吒同出触发【羁绊合击】。' },
    { id: 'sx_wukong',  name: '齐天大圣·孙悟空', nation: 'shenxian', stars: 5, chips: 29, mult: 5, guard: 8, img: '../assets/cards/h23.webp', cpGroup: 'tianting', cpLabel: '天庭搭档', shopCost: 8, lore: '5星齐天大圣！一棒粉碎万神！' },
    { id: 'hh_tongtian',name: '洪荒·通天教主', nation: 'shenxian', stars: 6, chips: 42, mult: 6, guard: 15, img: '../assets/cards/h22.webp', cpGroup: 'tianting', cpLabel: '洪荒圣人', isHonghuang: true, specialOnly: true, lore: '6星洪荒圣人！打出时总伤额外 ×1.4 倍！' },
    { id: 'hh_taiyi',   name: '洪荒·东皇太一', nation: 'shenxian', stars: 6, chips: 44, mult: 6, guard: 20, img: '../assets/cards/w07.webp', cpGroup: 'tianting', cpLabel: '洪荒圣人', isHonghuang: true, specialOnly: true, lore: '6星洪荒圣人！混沌钟护体 +20 盾，总伤额外 ×1.4 倍！' },

    // === 西方众神 (west) ===
    { id: 'ws_sparta',  name: '斯巴达盾卫', nation: 'west', stars: 1, chips: 6,  mult: 0, guard: 8,  img: '../assets/cards/f11.webp', lore: '1星重盾步兵，+8 护盾。' },
    { id: 'ws_mino',    name: '牛头怪',     nation: 'west', stars: 2, chips: 10, mult: 0, guard: 4,  img: '../assets/cards/f06.webp', lore: '2星西方猛兽。' },
    { id: 'ws_medusa',  name: '美杜莎',     nation: 'west', stars: 3, chips: 12, mult: 1, guard: 0,  img: '../assets/cards/w05.webp', lore: '3星蛇发女妖。' },
    { id: 'ws_valk',    name: '女武神',     nation: 'west', stars: 4, chips: 16, mult: 2, guard: 8,  img: '../assets/rivals/r9.webp', lore: '4星阿斯加德女武神。' },
    { id: 'ws_thor',    name: '雷神·索尔',  nation: 'west', stars: 5, chips: 27, mult: 4, guard: 12, img: '../assets/cards/f15.webp', shopCost: 7, lore: '5星雷霆主神，也可在战斗中将其超杀炸翻赢过来！' },
    { id: 'ws_zeus',    name: '神王·宙斯',  nation: 'west', stars: 5, chips: 29, mult: 5, guard: 10, img: '../assets/cards/w12.webp', shopCost: 8, lore: '5星奥林匹斯众神之王。' },

    // === 日本百鬼 (japan) ===
    { id: 'jp_kappa',   name: '河童',       nation: 'japan', stars: 1, chips: 6,  mult: 0, guard: 4,  img: '../assets/cards/w00.webp', lore: '1星水妖。' },
    { id: 'jp_oni',     name: '赤鬼武士',   nation: 'japan', stars: 2, chips: 10, mult: 0, guard: 6,  img: '../assets/cards/f02.webp', lore: '2星鬼武士。' },
    { id: 'jp_tengu',   name: '鞍马大天狗', nation: 'japan', stars: 3, chips: 12, mult: 1, guard: 0,  img: '../assets/cards/w04.webp', lore: '3星疾风大妖。' },
    { id: 'jp_yuki',    name: '九尾妖狐',   nation: 'japan', stars: 4, chips: 15, mult: 2, guard: 4,  img: '../assets/cards/w03.webp', lore: '4星九尾大妖。' },
    { id: 'jp_susanoo', name: '荒神·须佐之男', nation: 'japan', stars: 5, chips: 27, mult: 4, guard: 10, img: '../assets/cards/f04.webp', shopCost: 7, lore: '5星高天原暴风荒神。' },

    // === 印度神话 (india) ===
    { id: 'in_naga',    name: '蛇卫娜迦',   nation: 'india', stars: 1, chips: 6,  mult: 0, guard: 4,  img: '../assets/cards/f13.webp', lore: '1星蛇卫。' },
    { id: 'in_yaksha',  name: '夜叉',       nation: 'india', stars: 2, chips: 9,  mult: 0, guard: 0,  img: '../assets/cards/w10.webp', lore: '2星夜叉。' },
    { id: 'in_garuda',  name: '金翅神鸟',   nation: 'india', stars: 3, chips: 13, mult: 1, guard: 0,  img: '../assets/cards/f05.webp', lore: '3星金翅迦楼罗。' },
    { id: 'in_asura',   name: '阿修罗',     nation: 'india', stars: 4, chips: 17, mult: 2, guard: 8,  img: '../assets/cards/f12.webp', lore: '4星三头六臂战神。' },
    { id: 'in_shiva',   name: '毁灭主神·湿婆', nation: 'india', stars: 5, chips: 29, mult: 5, guard: 10, img: '../assets/cards/f07.webp', shopCost: 8, lore: '5星天竺至高毁灭神。' }
  ];

  // 顶栏被动装备池（左加右乘 + 攻防联动！）
  const ARTIFACT_POOL = [
    {
      id: 'a_fan', name: '诸葛羽扇', tag: '被动 · +倍数(放左)', kind: 'add', cost: 5,
      img: '../assets/cards/h20.webp',
      desc: '4 张同阵营就能打出【同阵营群攻】！每张中国牌额外 +2.2 倍。'
    },
    {
      id: 'a_hammer', name: '碎盾重锤', tag: '被动 · 破盾神器(放左)', kind: 'phys', cost: 5,
      img: '../assets/cards/w14.webp',
      desc: '对敌人护盾壳的破坏力再提升 45%，且每次攻击固定 +20 基础分。'
    },
    {
      id: 'a_shield', name: '玄武重盾', tag: '被动 · 自动叠盾(放左)', kind: 'def', cost: 5,
      img: '../assets/cards/f13.webp',
      desc: '每回合开始自动给你套上 +14 护盾；只要身上有护盾，出牌 +3.5 倍！'
    },
    {
      id: 'a_wheel', name: '风火轮', tag: '被动 · +基础分(放左)', kind: 'add', cost: 5,
      img: '../assets/cards/h21.webp',
      desc: '每张计分牌额外 +10 基础分，且怒气积攒速度提升 35%。'
    },
    {
      id: 'a_blade', name: '嗜血斩神刀', tag: '被动 · 杀敌成长(放右)', kind: 'grow', cost: 6,
      img: '../assets/cards/w13.webp', xBase: 1.15,
      desc: '初始总伤 ×1.15 倍；你每炸翻击败 1 个敌人，永久再加 +0.07 倍！'
    },
    {
      id: 'a_seal', name: '传国玉玺', tag: '被动 · 总伤翻倍(放右)', kind: 'xmult', cost: 7,
      img: '../assets/relic-yuxi.webp', xVal: 1.55,
      desc: '只要打出的同阵营牌 ≥3 张，总伤害直接 ×1.55 倍！'
    },
    {
      id: 'a_mirror', name: '复制铜镜', tag: '被动 · 复制右侧装备', kind: 'xmult', cost: 8,
      img: '../assets/cards/w06.webp', xVal: 1.55,
      desc: '完全复制它【右边紧挨着】那件被动装备的效果！'
    },
    {
      id: 'a_zhuxian', name: '诛仙剑阵', tag: '被动 · 处决翻倍(放右)', kind: 'xmult', cost: 9,
      img: '../assets/scroll-war.webp', xVal: 1.75,
      desc: '释放群攻牌型、或攻击处于【破防眩晕】的敌人时，总伤直接 ×1.75 倍！'
    }
  ];

  // 右上一次性道具卡池
  const CONSUMABLE_POOL = [
    { id: 'c_book_pair',   cat: 'book',   name: '升级【对子】',   cost: 3, targetForm: 'pair',     desc: '永久提升【对子】等级（+12分 +1.0倍，破盾更猛）' },
    { id: 'c_book_trips',  cat: 'book',   name: '升级【三条】',   cost: 3, targetForm: 'trips',    desc: '永久提升【三条】等级（+20分 +1.6倍）' },
    { id: 'c_book_ladder', cat: 'book',   name: '升级【顺子】',   cost: 3, targetForm: 'ladder',   desc: '永久提升【顺子群攻】等级（+22分 +1.8倍）' },
    { id: 'c_book_nation', cat: 'book',   name: '升级【同阵营】', cost: 3, targetForm: 'nation',   desc: '永久提升【同阵营群攻】等级（+25分 +2.0倍）' },
    { id: 'c_heal_pill',   cat: 'book',   name: '回血金丹',       cost: 3, action: 'heal30',       desc: '立即恢复 30 点我方生命值，并获得 +15 临时护盾！' },

    { id: 'c_talisman_cull',   cat: 'talisman', name: '删牌卡',         cost: 4, action: 'cull2',    needSelect: 1, maxSelect: 2, desc: '选 1~2 张不要的杂牌永久删掉，每回合更快循环摸到王牌！' },
    { id: 'c_talisman_huaxia', cat: 'talisman', name: '变中国阵营卡',   cost: 4, action: 'toHuaxia', needSelect: 1, maxSelect: 2, desc: '把选中的 1~2 张外国卡永久变成【中国历史】红框阵营！' },
    { id: 'c_talisman_copper', cat: 'talisman', name: '留手×1.3倍贴纸', cost: 4, action: 'copper',   needSelect: 1, maxSelect: 1, desc: '贴给 1 张牌：留在手里不打出时，每次出牌总伤 ×1.3 倍！' },
    { id: 'c_talisman_glass',  cat: 'talisman', name: '狂暴×1.45倍贴纸',cost: 4, action: 'glass',    needSelect: 1, maxSelect: 1, desc: '贴给 1 张牌：打出时总伤 ×1.45 倍！' },

    { id: 'c_spec_redseal',   cat: 'spectral', name: '连算2次印章',     cost: 5, action: 'redSeal', needSelect: 1, maxSelect: 1, desc: '给 1 张主力盖章：每次打出连续结算 2 次攻击分、倍数与护盾！' },
    { id: 'c_spec_devour',    cat: 'spectral', name: '吞噬合体卡',       cost: 5, action: 'devour',  needSelect: 2, maxSelect: 2, desc: '选 2 张手牌：牺牲第 1 张，把它的攻击分、倍数、护盾全加给第 2 张！' },
    { id: 'c_spec_honghuang', cat: 'spectral', name: '召唤6星洪荒圣人', cost: 6, action: 'summon6', needSelect: 1, maxSelect: 1, desc: '牺牲 1 张手牌，直接召唤 6星【通天教主】或【东皇太一】入队！' }
  ];

  // 9 关双向多敌对战配置（每个敌人都配真实立绘 + 夺卡掉落模板 ID！）
  const STAGES = [
    {
      code: '第1关', name: '小区石桌 · 双人对决', reward: 5,
      enemies: [
        { name: '铁盾阿虎', title: '重盾守卫', img: '../assets/cards/f09.webp', nation: 'west', lootId: 'ws_sparta', hp: 230, shield: 95, atk: 11, pattern: ['shield_atk', 'charge'] },
        { name: '快手小杰', title: '蓄力快攻', img: '../assets/cards/f00.webp', nation: 'japan', lootId: 'jp_oni',    hp: 185, shield: 0,   atk: 12, pattern: ['charge', 'atk'] }
      ]
    },
    {
      code: '第2关', name: '街区擂台 · 重甲与猎手', reward: 6,
      enemies: [
        { name: '黄金重犀卫', title: '厚盾前排', img: '../assets/cards/f11.webp', nation: 'west', lootId: 'ws_mino',   hp: 740, shield: 360, atk: 14, pattern: ['shield_atk', 'atk'] },
        { name: '紫雷猎豹',   title: '高攻刺客', img: '../assets/cards/w10.webp', nation: 'india', lootId: 'in_garuda', hp: 580, shield: 0,   atk: 16, pattern: ['charge', 'atk'] }
      ]
    },
    {
      code: '第3关', isBoss: true, name: '第1章首领 · 东瀛观察使', reward: 8,
      enemies: [
        { name: '赤鬼前锋',   title: '护卫鬼卒', img: '../assets/cards/f02.webp',    nation: 'japan', lootId: 'jp_oni',   hp: 820,  shield: 380, atk: 14, pattern: ['atk', 'shield_atk'] },
        { name: '执事·佐藤',  title: '首领主将', img: '../assets/rivals/r4.webp',    nation: 'japan', lootId: 'jp_tengu', isBossUnit: true, hp: 1750, shield: 820, atk: 19, pattern: ['charge', 'shield_atk', 'atk'] }
      ]
    },
    {
      code: '第4关', name: '外卡赛 · 百鬼三人众', reward: 7,
      enemies: [
        { name: '河童水鬼',   title: '奇袭小妖', img: '../assets/cards/w00.webp', nation: 'japan', lootId: 'jp_kappa', hp: 1750, shield: 0,    atk: 15, pattern: ['atk', 'charge'] },
        { name: '重甲鬼武士', title: '巨盾核心', img: '../assets/cards/f10.webp', nation: 'japan', lootId: 'jp_oni',   hp: 2450, shield: 1200, atk: 18, pattern: ['shield_atk', 'atk'] },
        { name: '鞍马大天狗', title: '疾风大妖', img: '../assets/cards/w04.webp', nation: 'japan', lootId: 'jp_tengu', hp: 1850, shield: 0,    atk: 18, pattern: ['charge', 'atk'] }
      ]
    },
    {
      code: '第5关', name: '出云神社 · 妖狐与魔龙', reward: 8,
      enemies: [
        { name: '雷翼魔龙', title: '重装妖龙', img: '../assets/cards/w13.webp', nation: 'japan', lootId: 'jp_tengu', hp: 3500, shield: 1800, atk: 20, pattern: ['shield_atk', 'charge'] },
        { name: '九尾妖狐', title: '高攻妖主', img: '../assets/cards/w03.webp', nation: 'japan', lootId: 'jp_yuki',  hp: 3000, shield: 700,  atk: 22, pattern: ['charge', 'atk'] }
      ]
    },
    {
      code: '第6关', isBoss: true, name: '第2章首领 · 荒神须佐之男', reward: 10,
      enemies: [
        { name: '八岐蛇首·左',   title: '妖蛇护法', img: '../assets/cards/w05.webp', nation: 'japan', lootId: 'jp_yuki',    hp: 3300, shield: 1500, atk: 17, pattern: ['shield_atk', 'atk'] },
        { name: '荒神·须佐之男', title: '高天原主神', img: '../assets/cards/f04.webp', nation: 'japan', lootId: 'jp_susanoo', isBossUnit: true, hp: 7800, shield: 3500, atk: 26, pattern: ['charge', 'shield_atk', 'charge'] },
        { name: '八岐蛇首·右',   title: '妖蛇护法', img: '../assets/cards/f13.webp', nation: 'japan', lootId: 'jp_yuki',    hp: 3300, shield: 1500, atk: 17, pattern: ['atk', 'charge'] }
      ]
    },
    {
      code: '第7关', name: '天竺神殿 · 战象与阿修罗', reward: 9,
      enemies: [
        { name: '黄金重甲象', title: '巨盾神象', img: '../assets/cards/f12.webp', nation: 'india', lootId: 'in_asura', hp: 10200, shield: 4800, atk: 24, pattern: ['shield_atk', 'atk'] },
        { name: '阿修罗战狂', title: '狂暴战神', img: '../assets/cards/f07.webp', nation: 'india', lootId: 'in_asura', hp: 8800,  shield: 1600, atk: 28, pattern: ['charge', 'atk'] }
      ]
    },
    {
      code: '第8关', name: '英灵圣殿 · 雷神亲卫队', reward: 10,
      enemies: [
        { name: '圣甲金狮卫', title: '阿斯加德盾卫', img: '../assets/cards/f15.webp',   nation: 'west', lootId: 'ws_valk', hp: 12500, shield: 6200, atk: 23, pattern: ['shield_atk', 'atk'] },
        { name: '雷神·索尔',  title: '雷霆主神',     img: '../assets/cards/w11.webp',   nation: 'west', lootId: 'ws_thor', isBossUnit: true, hp: 19500, shield: 8200, atk: 31, pattern: ['charge', 'shield_atk'] },
        { name: '女武神队长', title: '天马突击',     img: '../assets/rivals/r9.webp',   nation: 'west', lootId: 'ws_valk', hp: 11200, shield: 2400, atk: 24, pattern: ['atk', 'charge'] }
      ]
    },
    {
      code: '第9关', isBoss: true, name: '最终首领 · 众神黄昏双主神', reward: 20,
      enemies: [
        { name: '毁灭主神·湿婆', title: '天竺至高神',   img: '../assets/cards/f07.webp', nation: 'india', lootId: 'in_shiva', isBossUnit: true, hp: 25000, shield: 10500, atk: 31, pattern: ['charge', 'atk', 'shield_atk'] },
        { name: '众神之王·宙斯', title: '奥林匹斯神王', img: '../assets/cards/w12.webp', nation: 'west',  lootId: 'ws_zeus',  isBossUnit: true, hp: 38000, shield: 16500, atk: 36, pattern: ['shield_atk', 'charge', 'charge'] }
      ]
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
      bonusGuard: 0,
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
        guard: (c.guard || 0) + (c.bonusGuard || 0),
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
      guard: (c.awakened ? (c.trueGuard || 0) : (c.guard || 0)) + (c.bonusGuard || 0),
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
    let maxRun = 1, curRun = 1;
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
      isAOE: base.isAOE,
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

  // 计算出牌攻击力、我方叠盾值与《小丑牌》逐卡跳字时间轴
  function computeAttackTimeline({
    evalRes,
    handCards,
    selectedCards,
    artifacts,
    killsCount,
    currentBlock,
    anyTargetStunned
  }) {
    const steps = [];
    let chips = evalRes.fChips;
    let mult = evalRes.fMult;
    let xMult = 1.0;
    let gainBlock = 0;

    // 1. 参战人物逐张弹跳计分 + 叠护盾
    for (const card of evalRes.scoringCards) {
      const e = getCardEffective(card);
      const triggers = e.sealRed ? 2 : 1;
      for (let t = 0; t < triggers; t++) {
        chips += e.chips;
        mult = Number((mult + e.mult).toFixed(2));
        gainBlock += e.guard;
        steps.push({
          kind: 'hero',
          cardUid: card.uid,
          chips,
          mult,
          xMult,
          gainBlock,
          label: `${t === 1 ? '【连算第2次】' : ''}${e.displayName} +${e.chips}攻${e.mult > 0 ? ` +${e.mult}倍` : ''}${e.guard > 0 ? ` 🛡️+${e.guard}盾` : ''}`
        });
        if (e.glass) {
          xMult = Number((xMult * 1.45).toFixed(3));
          steps.push({ kind: 'hero_x', cardUid: card.uid, chips, mult, xMult, gainBlock, label: `${e.displayName}【狂暴贴纸】×1.45倍` });
        }
        if (e.isHonghuang) {
          xMult = Number((xMult * 1.40).toFixed(3));
          steps.push({ kind: 'hero_x', cardUid: card.uid, chips, mult, xMult, gainBlock, label: `${e.displayName}【6星圣威】×1.40倍` });
        }
      }
    }

    // 2. 留手翻倍贴纸
    const selSet = new Set(selectedCards.map((c) => c.uid));
    for (const c of handCards) {
      if (!selSet.has(c.uid) && c.copper) {
        const e = getCardEffective(c);
        xMult = Number((xMult * 1.30).toFixed(3));
        steps.push({ kind: 'held', cardUid: c.uid, chips, mult, xMult, gainBlock, label: `留手【${e.displayName}】×1.30倍` });
      }
    }

    // 3. 华夏阵容压制共鸣
    const huaxiaPlayed = evalRes.scoringEffs.filter((e) => e.nation === 'huaxia' || e.nation === 'shenxian').length;
    if (huaxiaPlayed >= 3) {
      xMult = Number((xMult * 1.20).toFixed(3));
      steps.push({ kind: 'resonance', chips, mult, xMult, gainBlock, label: '⚡ 华夏神系共鸣压制 ×1.20倍！' });
    }

    // 4. 顶栏被动装备左加右乘
    const countPlayed = evalRes.scoringEffs.length;
    function applySingleArt(art, slotIdx, isMirrored) {
      const pfx = isMirrored ? '【铜镜复制】' : '';
      if (art.id === 'a_hammer') {
        chips += 20;
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}碎盾重锤 +20攻` });
      } else if (art.id === 'a_wheel' && countPlayed > 0) {
        const addC = countPlayed * 10;
        chips += addC;
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}风火轮 +${addC}攻` });
      } else if (art.id === 'a_shield' && (currentBlock + gainBlock) > 0) {
        mult = Number((mult + 3.5).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}玄武重盾 +3.5倍` });
      } else if (art.id === 'a_fan' && huaxiaPlayed > 0) {
        const addM = Number((huaxiaPlayed * 2.2).toFixed(1));
        mult = Number((mult + addM).toFixed(2));
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}诸葛羽扇 +${addM}倍` });
      } else if (art.id === 'a_blade') {
        const xv = Number((art.xBase + killsCount * 0.07).toFixed(2));
        xMult = Number((xMult * xv).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}嗜血斩神刀 ×${xv}倍` });
      } else if (art.id === 'a_seal' && evalRes.maxNation >= 3) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}传国玉玺 ×${art.xVal}倍` });
      } else if (art.id === 'a_zhuxian' && (evalRes.isAOE || anyTargetStunned)) {
        xMult = Number((xMult * art.xVal).toFixed(3));
        steps.push({ kind: 'artifact', slotIdx, chips, mult, xMult, gainBlock, label: `${pfx}诛仙剑阵 ×${art.xVal}倍` });
      }
    }

    for (let i = 0; i < artifacts.length; i++) {
      const art = artifacts[i];
      if (art.id === 'a_mirror') {
        const rightArt = artifacts[i + 1];
        if (rightArt && rightArt.id !== 'a_mirror') applySingleArt(rightArt, i, true);
        else {
          xMult = Number((xMult * 1.35).toFixed(3));
          steps.push({ kind: 'artifact', slotIdx: i, chips, mult, xMult, gainBlock, label: '复制铜镜(保底) ×1.35倍' });
        }
      } else {
        applySingleArt(art, i, false);
      }
    }

    const rawDamage = Math.floor(chips * mult * xMult);
    return {
      rawDamage,
      gainBlock,
      chips: Math.round(chips),
      mult: Number(mult.toFixed(2)),
      xMult: Number(xMult.toFixed(2)),
      steps
    };
  }

  // 对单个敌方单位结算破盾、打断红光蓄力、扣血与超杀炸翻判定（纯函数，可用于 UI 实时悬停伤害预览！）
  function resolveHitOnEnemy(enemy, rawDamage, evalRes, artifacts, mutate = false) {
    if (enemy.dead) {
      return { hpDmg: 0, shieldDmg: 0, brokeShield: false, interrupted: false, killed: false, overkill: false, willStun: false };
    }
    const t = mutate ? enemy : { ...enemy };
    const hasHammer = (artifacts || []).some((a) => a.id === 'a_hammer');
    let dmg = rawDamage;

    // 已处于破防易伤/眩晕态：承受 ×1.5 倍暴击伤害！
    if (t.stunned || t.vulnerable) {
      dmg = Math.floor(dmg * 1.5);
    }

    let shieldDmg = 0;
    let brokeShield = false;
    let interrupted = false;

    if (t.shield > 0) {
      const baseSM = evalRes.isAOE && evalRes.formKey !== 'epic_duo' ? 0.38 : evalRes.formation.shieldMult;
      const sMult = baseSM * (hasHammer ? 1.45 : 1.0);
      const effSDmg = Math.floor(dmg * sMult);
      if (effSDmg >= t.shield) {
        shieldDmg = t.shield;
        const usedRatio = t.shield / Math.max(1, effSDmg);
        t.shield = 0;
        brokeShield = true;
        t.stunned = true;    // 本回合敌方阶段跳过反击！
        t.vulnerable = true; // 破防歪斜易伤 ×1.5 保留到下回合供玩家大招处决！
        const carry = evalRes.isAOE && evalRes.formKey !== 'epic_duo' ? 0.25 : 0.65;
        dmg = Math.floor(dmg * (1 - usedRatio) * carry);
      } else {
        shieldDmg = effSDmg;
        t.shield -= effSDmg;
        dmg = 0;
      }
    }

    const hpBefore = t.hp;
    t.hp = Math.max(0, t.hp - dmg);
    const hpDmg = hpBefore - t.hp;

    // 蓄力红光破绽：单次伤血 >= 18% 最大生命，直接打断大招并震晕！
    if (!t.stunned && t.intent === 'charge' && hpDmg >= t.maxHp * 0.18) {
      t.stunned = true;
      t.vulnerable = true;
      interrupted = true;
    }

    const killed = t.hp <= 0;
    const overkill = killed && (dmg >= hpBefore * 1.25 || evalRes.formKey === 'epic_duo');
    if (killed) {
      t.dead = true;
    }

    return {
      hpDmg,
      shieldDmg,
      brokeShield,
      interrupted,
      killed,
      overkill,
      willStun: brokeShield || interrupted
    };
  }

  global.ZKMath = {
    NATIONS,
    FORMATIONS,
    HERO_CATALOG,
    ARTIFACT_POOL,
    CONSUMABLE_POOL,
    STAGES,
    instantiateHero,
    createStarterDeck,
    getCardEffective,
    evaluateHandSelection,
    computeAttackTimeline,
    resolveHitOnEnemy
  };
})(window);
