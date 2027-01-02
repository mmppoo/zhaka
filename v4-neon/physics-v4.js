/* 《这卡我炸定了》v7.0.0 · 华夏阵营双维羁绊 × 《小丑牌》双排连环跳表 × 2.5D 刚体物理 × 5首发轮转猎人引擎
 * 核心架构（100% 死守 v7_balatro_bonds_contract.md）：
 * 1) 《小丑牌》正宗双排连环跳分数学引擎（evaluateShot 预览与 onShotSettled 结算 100% 同源闭环）：
 *    - 羁绊牌型底盘 bondInfo (V4Cards.evaluateLineupBonds) -> 底栏 5 席兄弟依次助阵 benchSteps[] -> 顶栏 5 槽传世信物左加右乘 relicSteps[]
 *    - 总公式严格恒等：
 *      totalChips   = baseChips + bondInfo.bondBaseChips + physChips + modChips + benchAddChips + relicAddChips
 *      additiveMult = 1.0 + bondInfo.bondBaseMult + reactMult + modMult + benchAddMult + relicAddMult
 *      totalXMult   = flipXMult * timingXMult * comboXMult * hunterXMult * mythXMult * cardSkillXMult * benchXMultProduct * relicXMultProduct
 *      finalDamage  = Math.floor(totalChips * additiveMult * totalXMult)（零衰减、零封顶！）
 * 2) 五大时代阵营专属 2.5D 物理特技：
 *    - 【三国群雄 ≥2】：拱掌进风扇面 +18%（≥3人 +32% 且风尾流掀邻卡更容易）
 *    - 【楚汉风云 ≥2】：穿透动量保留升至 88%（≥3人每掀 1 张额外回 +0.25格气）
 *    - 【铁血军魂 ≥2】：扣角撬厚卡额外 +6°（≥3人重撞震波波及周围邻卡 +8°）
 *    - 【华夏诸神 ≥1】：神威压制敌阵，全场敌卡初始吸力降低 25%
 * 3) 10 秒猎人时刻升级为 5 张上阵卡（0->1->2->3->4->0）顺时针轮转狂轰 + 准星旁 5 格阵营弹鼓环（镇国九州鼎延长至 12.0s）。
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const fonts = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  const LID_RADIUS = 172;
  const HOT_RIM_WIDTH = 42;
  const HOT_RIM_INNER_R = LID_RADIUS - HOT_RIM_WIDTH; // 130px 外圈 42px 灼热高压圈
  const SOFT_MAGNET_RADIUS = 10;                      // 10px 翘边风口软磁吸半径
  const RIM_NOTCH_ANGLES = [-PI * 0.25, PI * 0.75];   // #17 铸铁井沿双缺口隐藏绕后捷径
  const GRAVITY = 1980;

  // #4 135ms 等效黄金巧劲带（常态 18% 宽带；竹骨旧折扇 +35% 扩窗；#11 绝境红眼再扩宽）
  const SWEET_BAND_DEFAULT = [0.70, 0.88];
  const SWEET_BAND_FAN     = [0.63, 0.89];
  const SWEET_BAND_WIDE    = [0.58, 0.93];
  const SWEET_BAND_ULTRA   = [0.53, 0.95];

  const STYLES = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', color: '#ffd36a', handIdx: 0, tip: '瞄翘边外侧拍下灌风，触发风吹翘边 +1.5 倍率' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', color: '#5be1dd', handIdx: 2, tip: '侧手贴地铲底破除覆膜真空吸力，冰壶高速滑撞' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', color: '#ff7b45', handIdx: 1, tip: '指节重砸厚卡边角撬出 +18°~+26° 大翘口并震波连弹' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', color: '#83f5a5', handIdx: 2, tip: '甩卡入阵留场当跳板/灵宝共鸣桩（满2张自动回手+30底劲）' }
  };

  const INTENT_DEFAULTS = {
    press: { name: '重掌压阵', desc: '压平全场卡片翘角' },
    armor: { name: '厚甲镇压', desc: '加固前排卡片定力' },
    wet:   { name: '泼水覆膜', desc: '泼水增膜提高真空吸力' },
    oil:   { name: '泼洒煤油', desc: '在井盖泼洒暗虹油膜' },
    wind:  { name: '阵风移阵', desc: '旋风偏转并移位残阵' }
  };

  const GRADE_BASE_CHIPS = {
    N: 20, R: 35, NR: 35, SR: 55, PR: 85, HR: 135, UR: 220, SP: 220, MR: 320, SSR: 650
  };

  const FALLBACK_MATERIALS = {
    thin:  { id: 'thin',  name: '纸卡', short: '纸', tag: '',   color: '#84f5be', mass: 0.85, friction: 4.6, suction: 0.12, curlEase: 1.28 },
    thick: { id: 'thick', name: '厚卡', short: '厚', tag: '厚', color: '#FFB830', mass: 1.74, friction: 5.5, suction: 0.26, curlEase: 0.68 },
    film:  { id: 'film',  name: '膜卡', short: '膜', tag: '膜', color: '#3CE8D5', mass: 1.05, friction: 1.8, suction: 0.90, curlEase: 0.66 }
  };

  const FALLBACK_SCHOOLS = {
    wind: { id: 'wind', key: '风', name: '掀风', color: '#3CE8D5' },
    fire: { id: 'fire', key: '火', name: '爆燃', color: '#FF5533' },
    volt: { id: 'volt', key: '雷', name: '感电', color: '#B87CFF' },
    iron: { id: 'iron', key: '铁', name: '重撞', color: '#FFB830' }
  };

  const FALLBACK_SYNERGIES = {
    gap_cup:     { id: 'gap_cup',     name: '风吹翘边', addMult: 1.5, mult: 1.5, color: '#3CE8D5', desc: '拱掌灌入翘边风口 +1.5 倍率' },
    oil_fire:    { id: 'oil_fire',    name: '火炸油膜', addMult: 1.8, mult: 1.8, color: '#FF5533', desc: '火系引爆煤油膜气浪 +1.8 倍率' },
    water_volt:  { id: 'water_volt',  name: '雷导水洼', addMult: 1.5, mult: 1.5, color: '#B87CFF', desc: '雷系打入水洼清零吸力 +1.5 倍率' },
    iron_impact: { id: 'iron_impact', name: '铁撞连弹', addMult: 1.5, mult: 1.5, color: '#FFB830', desc: '铁系重砸碰撞或接力震波 +1.5 倍率' }
  };

  // v6.0 契约 2.5：6 种手工改卡贴纸完整物理与结算定义
  const FALLBACK_MOD_META = {
    swallow_fold: {
      id: 'swallow_fold', name: '折燕尾角', short: '燕尾', school: 'wind', color: '#3CE8D5',
      addChips: 12, addMult: 1.0, condSchool: 'wind',
      phys: { gapThresholdDrop: 5, gapBonus: 5, reachMult: 1.14 }
    },
    kerosene_coat: {
      id: 'kerosene_coat', name: '刷煤油膜', short: '煤油', school: 'fire', color: '#FF5533',
      addChips: 12, addMult: 1.0, condReact: 'oil_fire',
      phys: { igniteOil: true, oilSplash: true, autoDetonateOil: true, wakeMult: 1.25 }
    },
    copper_wire: {
      id: 'copper_wire', name: '绕细铜丝', short: '铜丝', school: 'volt', color: '#B87CFF',
      addChips: 15, addMult: 1.0, condReact: 'water_volt',
      phys: { conductVolt: true, wetCurlShock: 16, curlBonus: 6 }
    },
    iron_plate: {
      id: 'iron_plate', name: '背贴铁片', short: '贴铁', school: 'iron', color: '#FFB830',
      addChips: 15, addMult: 1.0, alwaysMult: true,
      phys: { massMult: 1.55, pryBonus: 7, maxRelayHits: 2, impactMult: 1.20, collisionMult: 1.28 }
    },
    talc_powder: {
      id: 'talc_powder', name: '抹滑石粉', short: '滑石', school: 'wind', color: '#98f8ff',
      addChips: 0, rimBounceChips: 25, addMult: 0,
      phys: { frictionMult: 0.45, sliceSpeedMult: 1.35, losslessRim: true, bounceMult: 1.35 }
    },
    gold_medal: {
      id: 'gold_medal', name: '贴烫金奖章', short: '奖章', school: 'iron', color: '#FFD43B',
      addChips: 0, addMult: 0, sweetOrClearXMult: 1.30, bonusPotMao: 3,
      phys: { pryBonus: 3 }
    }
  };

  const MOD_ALIASES = {
    fold: 'swallow_fold', swallow: 'swallow_fold', '折燕尾': 'swallow_fold', '折燕尾角': 'swallow_fold',
    talc: 'talc_powder', powder: 'talc_powder', '撒滑石粉': 'talc_powder', '抹滑石粉': 'talc_powder',
    oil: 'kerosene_coat', kerosene: 'kerosene_coat', '刷煤油': 'kerosene_coat', '刷煤油膜': 'kerosene_coat',
    copper: 'copper_wire', wire: 'copper_wire', '绕铜丝': 'copper_wire', '绕细铜丝': 'copper_wire', '绕铜丝导电': 'copper_wire',
    iron: 'iron_plate', plate: 'iron_plate', glue: 'iron_plate', bounce: 'iron_plate', bounce_glue: 'iron_plate',
    '贴铁片': 'iron_plate', '背贴铁片': 'iron_plate', '背面贴铁片': 'iron_plate',
    medal: 'gold_medal', gold: 'gold_medal', '贴烫金奖章': 'gold_medal', '烫金奖章': 'gold_medal'
  };

  // v7.0 契约 2.2 & 2.3：五大时代阵营与四大兵种定位兜底元数据
  const FALLBACK_FACTIONS = {
    beast:    { id: 'beast',    name: '山野凡兽', short: '兽',   drumKey: '兽', color: '#7EEADA' },
    sanguo:   { id: 'sanguo',   name: '三国群雄', short: '三国', drumKey: '蜀', color: '#FF4D3A' },
    chuhan:   { id: 'chuhan',   name: '楚汉风云', short: '楚汉', drumKey: '汉', color: '#B87CFF' },
    junhun:   { id: 'junhun',   name: '铁血军魂', short: '军魂', drumKey: '军', color: '#FFB830' },
    shenming: { id: 'shenming', name: '华夏诸神', short: '真神', drumKey: '神', color: '#FFD43B', isWildFaction: true },
    none:     { id: 'none',     name: '蒙尘散卡', short: '散',   drumKey: '封', color: '#8C96A6' }
  };

  const FALLBACK_ROLES = {
    vanguard:   { id: 'vanguard',   name: '猛将', short: '猛', color: '#FF6B4A' },
    strategist: { id: 'strategist', name: '谋圣', short: '谋', color: '#3CE8D5' },
    raider:     { id: 'raider',     name: '奇袭', short: '奇', color: '#B87CFF' },
    treasure:   { id: 'treasure',   name: '灵宝', short: '宝', color: '#FFD43B' }
  };

  // v7.0 契约 2.4：30 张黄金卡池 (+2 兼容兽卡) 阵营/定位/底劲兜底映射
  const FALLBACK_CARD_BOND_META = {
    // 10+2 凡俗战兽 (beast)
    b01_sparrow:  { name: '疾风野雀', faction: 'beast', role: 'strategist', grade: 'N',  chips: 20, school: 'wind', mat: 'thin',  isDisguisedCard: false },
    b02_turtle:   { name: '硬壳岩龟', faction: 'beast', role: 'vanguard',   grade: 'N',  chips: 20, school: 'iron', mat: 'thick', isDisguisedCard: false },
    b03_frog:     { name: '水泽电蛙', faction: 'beast', role: 'raider',     grade: 'N',  chips: 20, school: 'volt', mat: 'film',  isDisguisedCard: false },
    b04_bear:     { name: '重甲铁熊', faction: 'beast', role: 'vanguard',   grade: 'R',  chips: 35, school: 'iron', mat: 'thick', isDisguisedCard: false },
    b05_fox:      { name: '赤尾火狐', faction: 'beast', role: 'raider',     grade: 'R',  chips: 35, school: 'fire', mat: 'thin',  isDisguisedCard: false },
    b06_hawk:     { name: '紫电雷鹰', faction: 'beast', role: 'raider',     grade: 'R',  chips: 35, school: 'volt', mat: 'thin',  isDisguisedCard: false },
    b07_wolf:     { name: '狂飙风狼', faction: 'beast', role: 'strategist', grade: 'SR', chips: 55, school: 'wind', mat: 'thin',  isDisguisedCard: false },
    b08_ape:      { name: '爆炎火猿', faction: 'beast', role: 'raider',     grade: 'SR', chips: 55, school: 'fire', mat: 'thick', isDisguisedCard: false },
    b09_wyvern:   { name: '覆膜紫电龙', faction: 'beast', role: 'raider',   grade: 'SR', chips: 55, school: 'volt', mat: 'film',  isDisguisedCard: false },
    b10_rhino:    { name: '玄铁重犀', faction: 'beast', role: 'vanguard',   grade: 'PR', chips: 85, school: 'iron', mat: 'thick', isDisguisedCard: false },
    b11_falcon:   { name: '裂空风隼', faction: 'beast', role: 'strategist', grade: 'PR', chips: 85, school: 'wind', mat: 'thin',  isDisguisedCard: false },
    b12_goldlion: { name: '黄金战狮', faction: 'beast', role: 'vanguard',   grade: 'PR', chips: 85, school: 'iron', mat: 'thick', isDisguisedCard: false },
    // 12 华夏历史人杰 (三国 4 + 楚汉 4 + 军魂 4 · HR=135 / UR=220)
    h13_zhuge:      { name: '卧龙·诸葛亮',     faction: 'sanguo', role: 'strategist', grade: 'HR', chips: 135, fakeChips: 20, school: 'wind', mat: 'thin',  isDisguisedCard: true },
    h14_guanyu:     { name: '美髯公·关羽',     faction: 'sanguo', role: 'vanguard',   grade: 'HR', chips: 135, fakeChips: 20, school: 'iron', mat: 'thick', isDisguisedCard: true },
    h27_zhaoyun:    { name: '常山龙胆·赵云',   faction: 'sanguo', role: 'raider',     grade: 'HR', chips: 135, fakeChips: 20, school: 'wind', mat: 'film',  isDisguisedCard: true },
    h18_lvbu:       { name: '飞将·吕布',       faction: 'sanguo', role: 'vanguard',   grade: 'UR', chips: 220, fakeChips: 35, school: 'fire', mat: 'thick', isDisguisedCard: true },
    h28_zhangliang: { name: '谋圣·张良',       faction: 'chuhan', role: 'strategist', grade: 'HR', chips: 135, fakeChips: 20, school: 'wind', mat: 'thin',  isDisguisedCard: true },
    h15_huo:        { name: '冠军侯·霍去病',   faction: 'chuhan', role: 'raider',     grade: 'HR', chips: 135, fakeChips: 35, school: 'volt', mat: 'film',  isDisguisedCard: true },
    h16_hanxin:     { name: '兵仙·韩信',       faction: 'chuhan', role: 'strategist', grade: 'UR', chips: 220, fakeChips: 20, school: 'wind', mat: 'thin',  isDisguisedCard: true },
    h17_xiangyu:    { name: '西楚霸王·项羽',   faction: 'chuhan', role: 'vanguard',   grade: 'UR', chips: 220, fakeChips: 35, school: 'iron', mat: 'thick', isDisguisedCard: true },
    h29_mulan:      { name: '巾帼将军·花木兰', faction: 'junhun', role: 'raider',     grade: 'HR', chips: 135, fakeChips: 20, school: 'fire', mat: 'film',  isDisguisedCard: true },
    h30_qinqiong:   { name: '门神双锏·秦琼',   faction: 'junhun', role: 'vanguard',   grade: 'HR', chips: 135, fakeChips: 35, school: 'volt', mat: 'thick', isDisguisedCard: true },
    h31_baiqi:      { name: '武安人屠·白起',   faction: 'junhun', role: 'vanguard',   grade: 'UR', chips: 220, fakeChips: 35, school: 'iron', mat: 'thick', isDisguisedCard: true },
    h32_yuefei:     { name: '武穆元帅·岳飞',   faction: 'junhun', role: 'raider',     grade: 'UR', chips: 220, fakeChips: 35, school: 'iron', mat: 'thick', isDisguisedCard: true },
    // 4 传世神兵仙宝 (MR=320)
    h19_chitu:   { name: '胭脂赤兔',   faction: 'sanguo', role: 'treasure', grade: 'MR', chips: 320, fakeChips: 20, school: 'fire', mat: 'thick', isDisguisedCard: true, isRelicWild: false },
    h20_bajiao:  { name: '翠云芭蕉扇', faction: 'none',   role: 'treasure', grade: 'MR', chips: 320, fakeChips: 20, school: 'wind', mat: 'thin',  isDisguisedCard: true, isRelicWild: true },
    h21_fenghuo: { name: '乾坤风火轮', faction: 'none',   role: 'treasure', grade: 'MR', chips: 320, fakeChips: 35, school: 'fire', mat: 'film',  isDisguisedCard: true, isRelicWild: true },
    h22_bagua:   { name: '兜率八卦炉', faction: 'none',   role: 'treasure', grade: 'MR', chips: 320, fakeChips: 35, school: 'fire', mat: 'thick', isDisguisedCard: true, isRelicWild: true },
    // 4 国运神话真神 (唯一 SSR=650 · isWildFaction: true 百搭统领历史阵营)
    h23_wukong:   { name: '齐天大圣·孙悟空',   faction: 'shenming', role: 'vanguard', grade: 'SSR', chips: 650, fakeChips: 20, school: 'iron', mat: 'thick', isDisguisedCard: true, isWildFaction: true },
    h24_nezha:    { name: '三坛海会大神·哪吒', faction: 'shenming', role: 'raider',   grade: 'SSR', chips: 650, fakeChips: 20, school: 'fire', mat: 'film',  isDisguisedCard: true, isWildFaction: true },
    h25_yangjian: { name: '二郎显圣真君·杨戬', faction: 'shenming', role: 'raider',   grade: 'SSR', chips: 650, fakeChips: 35, school: 'volt', mat: 'thick', isDisguisedCard: true, isWildFaction: true },
    h26_xingtian: { name: '上古战神·刑天',     faction: 'shenming', role: 'vanguard', grade: 'SSR', chips: 650, fakeChips: 35, school: 'iron', mat: 'thick', isDisguisedCard: true, isWildFaction: true }
  };

  // v7.0 契约 2.7：12 件传世信物（小丑槽 Joker，上限 5 槽从左到右：左加右乘）+ 旧 ID 兼容
  const FALLBACK_RELIC_META = {
    j01_taoyuan:  { id: 'j01_taoyuan',  name: '桃园结义盏', kind: 'add',   color: '#FF4D3A' },
    j02_pojun:    { id: 'j02_pojun',    name: '破釜沉舟鼎', kind: 'add',   color: '#B87CFF' },
    j03_hubao:    { id: 'j03_hubao',    name: '玄甲虎贲符', kind: 'add',   color: '#FFB830' },
    j04_jinnang:  { id: 'j04_jinnang',  name: '卧龙锦囊',   kind: 'add',   color: '#3CE8D5' },
    j05_langqi:   { id: 'j05_langqi',   name: '冠军狼头旗', kind: 'add',   color: '#78F5A3' },
    j06_abacus:   { id: 'j06_abacus',   name: '沈婆婆算盘', kind: 'add',   color: '#FFD260' },
    j07_beads:    { id: 'j07_beads',    name: '鲁班铁算珠', kind: 'add',   color: '#FFB830' },
    j08_dongfeng: { id: 'j08_dongfeng', name: '赤壁东风令', kind: 'xmult', color: '#FF5533' },
    j09_beishui:  { id: 'j09_beishui',  name: '兵仙背水印', kind: 'xmult', color: '#C78CFF' },
    j10_jingu:    { id: 'j10_jingu',    name: '武穆破阵鼓', kind: 'xmult', color: '#FFB830' },
    j11_yuxi:     { id: 'j11_yuxi',     name: '传国玉玺角', kind: 'xmult', color: '#FFE066' },
    j12_jiuzhou:  { id: 'j12_jiuzhou',  name: '镇国九州鼎', kind: 'xmult', color: '#FFD43B' },
    // 旧版 v6 信物 ID 兜底兼容
    j01_marble:    { id: 'j01_marble',    name: '铁皮弹珠罐',   kind: 'add',   color: '#3CE8D5' },
    j02_fan:       { id: 'j02_fan',       name: '竹骨旧折扇',   kind: 'add',   color: '#ffdf6b' },
    j03_flint:     { id: 'j03_flint',     name: '打火石砂轮',   kind: 'add',   color: '#FF5533' },
    j04_kettle:    { id: 'j04_kettle',    name: '破洞洒水壶',   kind: 'add',   color: '#7ee8ff' },
    j05_windmill:  { id: 'j05_windmill',  name: '塑料小风车',   kind: 'add',   color: '#78f5a3' },
    j08_chalk:     { id: 'j08_chalk',     name: '赛事防滑粉笔', kind: 'xmult', color: '#d8e9ff' },
    j09_magnet:    { id: 'j09_magnet',    name: '马蹄旧磁铁',   kind: 'xmult', color: '#ff9452' },
    j10_cracker:   { id: 'j10_cracker',   name: '爆竹红纸屑',   kind: 'xmult', color: '#ff4e36' },
    j11_bracer:    { id: 'j11_bracer',    name: '冠军破风护腕', kind: 'xmult', color: '#ffe066' },
    j12_stopwatch: { id: 'j12_stopwatch', name: '广播站秒表',   kind: 'xmult', color: '#c78cff' }
  };

  const RELIC_ALIASES = {
    taoyuan: 'j01_taoyuan', '桃园结义盏': 'j01_taoyuan',
    pojun: 'j02_pojun', '破釜沉舟鼎': 'j02_pojun',
    hubao: 'j03_hubao', '玄甲虎贲符': 'j03_hubao',
    jinnang: 'j04_jinnang', '卧龙锦囊': 'j04_jinnang',
    langqi: 'j05_langqi', '冠军狼头旗': 'j05_langqi',
    abacus: 'j06_abacus', '沈婆婆算盘': 'j06_abacus', '沈婆婆记账算盘': 'j06_abacus',
    beads: 'j07_beads', iron_beads: 'j07_beads', '铁念珠': 'j07_beads', '铸铁算盘珠': 'j07_beads', '鲁班铁算珠': 'j07_beads',
    dongfeng: 'j08_dongfeng', '赤壁东风令': 'j08_dongfeng',
    beishui: 'j09_beishui', '兵仙背水印': 'j09_beishui',
    jingu: 'j10_jingu', '武穆破阵鼓': 'j10_jingu',
    yuxi: 'j11_yuxi', '传国玉玺角': 'j11_yuxi', '传国玉玺': 'j11_yuxi',
    jiuzhou: 'j12_jiuzhou', '镇国九州鼎': 'j12_jiuzhou',
    // 旧版简写兼容
    marble: 'j01_marble', marbles: 'j01_marble', marble_jar: 'j01_marble', '弹珠罐': 'j01_marble', '铁皮弹珠罐': 'j01_marble',
    fan: 'j02_fan', folding_fan: 'j02_fan', '折扇': 'j02_fan', '竹骨旧折扇': 'j02_fan',
    flint: 'j03_flint', '打火石砂轮': 'j03_flint',
    kettle: 'j04_kettle', '破洞洒水壶': 'j04_kettle',
    windmill: 'j05_windmill', gourd: 'j05_windmill', jade_gourd: 'j05_windmill', '塑料小风车': 'j05_windmill',
    chalk: 'j08_chalk', chalk_dust: 'j08_chalk', '粉笔灰': 'j08_chalk', '赛事防滑粉笔': 'j08_chalk',
    magnet: 'j09_magnet', old_magnet: 'j09_magnet', '旧磁铁': 'j09_magnet', '马蹄旧磁铁': 'j09_magnet',
    cracker: 'j10_cracker', '爆竹红纸屑': 'j10_cracker',
    bracer: 'j11_bracer', '冠军破风护腕': 'j11_bracer',
    stopwatch: 'j12_stopwatch', '广播站秒表': 'j12_stopwatch'
  };

  // 4 组「名将名器 / 神话灵宝」典故共鸣
  const FALLBACK_MYTH_RESONANCES = [
    { id: 'res_chitu',   name: '人中吕布 · 千里单骑', relicCardId: 'h19_chitu',   partners: ['h14_guanyu', 'h18_lvbu'],   xMult: 2.20 },
    { id: 'res_bajiao',  name: '卧龙大圣 · 狂风漫卷', relicCardId: 'h20_bajiao',  partners: ['h13_zhuge', 'h23_wukong'],  xMult: 2.20 },
    { id: 'res_fenghuo', name: '陈塘闹海 · 风火焚海', relicCardId: 'h21_fenghuo', partners: ['h24_nezha'],                xMult: 2.40 },
    { id: 'res_bagua',   name: '火眼金睛 · 大闹兜率', relicCardId: 'h22_bagua',   partners: ['h23_wukong'],               xMult: 2.50 }
  ];

  // 塑料小风车跨拍累计成长层数（旧信物兼容）
  let globalWindmillBonus = 0;

  function normSchool(schoolId) {
    if (host.V4Cards?.normalizeSchool) return host.V4Cards.normalizeSchool(schoolId);
    if (schoolId === 'ember') return 'fire';
    if (schoolId === 'impact' || schoolId === 'heavy' || schoolId === 'echo') return 'iron';
    return FALLBACK_SCHOOLS[schoolId] ? schoolId : 'wind';
  }

  function getMaterialDef(matKey) {
    const k = matKey === 'iron' ? 'thick' : (matKey || 'thin');
    return host.V4Cards?.MATERIALS?.[k] || FALLBACK_MATERIALS[k] || FALLBACK_MATERIALS.thin;
  }

  function getSchoolDef(schoolKey) {
    const k = normSchool(schoolKey);
    return host.V4Cards?.SCHOOLS?.[k] || FALLBACK_SCHOOLS[k] || FALLBACK_SCHOOLS.wind;
  }

  function getFactionDef(factionKey) {
    const k = factionKey || 'none';
    const ext = host.V4Cards?.FACTIONS?.[k];
    const fb = FALLBACK_FACTIONS[k] || FALLBACK_FACTIONS.none;
    return ext ? { ...fb, ...ext } : fb;
  }

  function resolveMod(modInput) {
    if (!modInput) return null;
    const rawKey = typeof modInput === 'object' ? modInput.id : String(modInput);
    const canonId = MOD_ALIASES[rawKey] || rawKey;
    const ext = host.V4Cards?.resolveMod ? host.V4Cards.resolveMod(canonId) : (host.V4Cards?.MOD_MAP?.[canonId] || null);
    const fb = FALLBACK_MOD_META[canonId] || null;
    if (!ext && !fb) {
      return (typeof modInput === 'object' && modInput.phys) ? modInput : null;
    }
    return {
      ...(fb || {}),
      ...(ext || {}),
      id: canonId,
      phys: { ...(fb?.phys || {}), ...(ext?.phys || {}) }
    };
  }

  function resolveRelics(relicsInput) {
    if (!Array.isArray(relicsInput) || !relicsInput.length) return [];
    const relicMap = host.V4Cards?.RELIC_MAP || {};
    const out = [];
    const seen = new Set();
    for (const item of relicsInput) {
      if (out.length >= 5) break;
      let rawId = null;
      let obj = null;
      if (typeof item === 'object' && item) {
        rawId = item.id || item.relicId || null;
        obj = item;
      } else if (item != null) {
        rawId = String(item);
      }
      const aliasId = (rawId && (RELIC_ALIASES[rawId] || rawId)) || null;
      if (!aliasId) continue;
      const ext = relicMap[aliasId] || relicMap[rawId] || null;
      // 若 V4Cards.RELIC_MAP 已将旧 ID 别名指向 v7 新信物 ID（如 j01_marble -> j01_taoyuan），优先采用 ext.id
      const canonId = ext?.id || aliasId;
      if (!canonId || seen.has(canonId)) continue;
      const fb = FALLBACK_RELIC_META[canonId] || FALLBACK_RELIC_META[aliasId] || null;
      if (ext || fb || obj) {
        seen.add(canonId);
        out.push({
          ...(fb || {}),
          ...(ext || {}),
          ...(obj || {}),
          id: canonId,
          rawId,
          kind: ext?.kind || fb?.kind || obj?.kind || 'add',
          name: ext?.name || fb?.name || obj?.name || canonId
        });
      }
    }
    return out;
  }

  function isDisguisedCardDef(def) {
    if (!def) return false;
    if (typeof def.isDisguisedCard === 'boolean') return def.isDisguisedCard;
    if (typeof def.isFake === 'boolean') return def.isFake;
    const cid = String(def.id || '');
    if (FALLBACK_CARD_BOND_META[cid]) return !!FALLBACK_CARD_BOND_META[cid].isDisguisedCard;
    return /^h(1[3-9]|2[0-9]|3[0-2])_/.test(cid);
  }

  function isStrikerAwakened(striker, sDef, opts = {}) {
    if (!isDisguisedCardDef(sDef)) return true;
    if (typeof opts.awakened === 'boolean') return opts.awakened;
    if (typeof striker?.awakened === 'boolean') return striker.awakened;
    if (typeof striker?.entry?.awakened === 'boolean') return striker.entry.awakened;
    const stage = Number(striker?.peelStage ?? striker?.entry?.peelStage ?? opts.peelStage ?? 0) || 0;
    if (stage >= 1) return true;
    if (striker && striker.id && (striker.chips || FALLBACK_CARD_BOND_META[striker.id]) && striker.awakened === undefined && striker.peelStage === undefined && !striker.entry) {
      return true;
    }
    return false;
  }

  // 100% 原值面板底劲读取（零幂函数暗削！未觉醒蒙尘卡严格按假标 20/35 计，「不呼真名不显圣」！）
  function resolveTrueBaseChips(striker, sDef, awakened) {
    const fb = sDef?.id ? FALLBACK_CARD_BOND_META[sDef.id] : null;
    if (!sDef && !fb) return 20;
    if (isDisguisedCardDef(sDef || fb) && !awakened) {
      if (typeof sDef?.fakeChips === 'number' && sDef.fakeChips > 0) return Math.round(sDef.fakeChips);
      if (typeof fb?.fakeChips === 'number' && fb.fakeChips > 0) return Math.round(fb.fakeChips);
      const fg = sDef?.fakeGrade || 'N';
      return GRADE_BASE_CHIPS[fg] || 20;
    }
    if (typeof sDef?.chips === 'number' && sDef.chips > 0) return Math.round(sDef.chips);
    if (typeof sDef?.baseChips === 'number' && sDef.baseChips > 0) return Math.round(sDef.baseChips);
    if (typeof striker?.chips === 'number' && striker.chips > 0) return Math.round(striker.chips);
    if (typeof fb?.chips === 'number' && fb.chips > 0) return Math.round(fb.chips);
    const gradeChips = GRADE_BASE_CHIPS[sDef?.grade || fb?.grade];
    if (gradeChips) return gradeChips;
    if (typeof sDef?.power === 'number' && sDef.power > 0) return Math.round(sDef.power);
    return 20;
  }

  // 获取单卡在当前觉醒态下的真实阵营/定位/百搭属性（未觉醒蒙尘伪标卡一律按 faction:'none' 散卡计！）
  function getCardFactionRoleMeta(def, awakened) {
    const cid = def?.id || '';
    const fb = FALLBACK_CARD_BOND_META[cid] || {};
    const disguised = isDisguisedCardDef(def || fb);
    if (disguised && !awakened) {
      return {
        cardId: cid,
        name: def?.fakeName || def?.name || fb.name || '蒙尘古卡',
        faction: 'none',
        role: 'none',
        grade: def?.fakeGrade || 'N',
        isWildFaction: false,
        isRelicWild: false,
        awakened: false
      };
    }
    const rawFaction = def?.faction || fb.faction || (cid.startsWith('b') ? 'beast' : 'none');
    const isRelicWild = Boolean(def?.isRelicWild ?? fb.isRelicWild ?? ['h20_bajiao', 'h21_fenghuo', 'h22_bagua'].includes(cid));
    const isWildFaction = Boolean(def?.isWildFaction ?? fb.isWildFaction ?? (rawFaction === 'shenming'));
    const faction = (isRelicWild && (!rawFaction || rawFaction === 'treasure')) ? 'none' : rawFaction;
    const role = def?.role || fb.role || (isRelicWild || cid === 'h19_chitu' ? 'treasure' : 'vanguard');
    const grade = def?.grade || fb.grade || 'N';
    const name = def?.trueTitle || def?.name || fb.name || cid;
    return {
      cardId: cid,
      name,
      faction,
      role,
      grade,
      isWildFaction,
      isRelicWild,
      awakened: true
    };
  }

  // 归一化 5 席上阵列表 lineupEntries 与当前主拍槽位 activeSlot (0..4)
  function normalizeLineupEntries(rawLineup, striker, sDef, sAwakened, modObj, opts = {}) {
    const cardMap = host.V4Cards?.CARD_MAP || {};
    const srcList = Array.isArray(rawLineup) && rawLineup.length ? rawLineup : [];
    const entries = [];

    for (let i = 0; i < Math.min(5, srcList.length); i++) {
      const item = srcList[i];
      if (!item) continue;
      const cid = typeof item === 'string'
        ? item
        : (item.cardId || item.id || item.def?.id || null);
      if (!cid) continue;
      const fb = FALLBACK_CARD_BOND_META[cid];
      const def = cardMap[cid] || item.def || (typeof item === 'object' && item.chips ? item : null) || (fb ? { id: cid, ...fb } : { id: cid, name: cid, grade: 'N', chips: 20, school: 'wind', mat: 'thin' });
      const slotIdx = (typeof item === 'object' && Number.isInteger(item.slotIdx) && item.slotIdx >= 0 && item.slotIdx < 5)
        ? item.slotIdx
        : i;
      const awakened = typeof item === 'string'
        ? true
        : isStrikerAwakened(item, def, {});
      const modId = typeof item === 'object' ? (item.modId ?? item.entry?.modId ?? null) : null;
      entries.push({ slotIdx, cardId: def.id || cid, def, awakened, modId });
    }

    entries.sort((a, b) => a.slotIdx - b.slotIdx);

    if (!entries.length && sDef) {
      entries.push({
        slotIdx: 0,
        cardId: sDef.id,
        def: sDef,
        awakened: sAwakened,
        modId: modObj?.id || null
      });
    }

    let activeSlot = -1;
    if (Number.isInteger(opts.activeSlot) && entries.some((e) => e.slotIdx === opts.activeSlot)) {
      activeSlot = opts.activeSlot;
    } else if (Number.isInteger(striker?.slotIdx) && entries.some((e) => e.slotIdx === striker.slotIdx)) {
      activeSlot = striker.slotIdx;
    } else if (sDef?.id) {
      const found = entries.find((e) => e.cardId === sDef.id);
      if (found) activeSlot = found.slotIdx;
    }
    if (activeSlot < 0 && entries.length > 0 && Number.isInteger(opts.activeSlot) && opts.activeSlot >= 0 && opts.activeSlot < entries.length) {
      activeSlot = entries[opts.activeSlot].slotIdx;
    }

    // 同步主拍槽位的最新觉醒与改卡贴纸态
    if (activeSlot >= 0 && sDef?.id) {
      const mainEntry = entries.find((e) => e.slotIdx === activeSlot);
      if (mainEntry && mainEntry.cardId === sDef.id) {
        mainEntry.def = sDef;
        mainEntry.awakened = sAwakened;
        if (modObj?.id) mainEntry.modId = modObj.id;
      }
    }

    return { entries, activeSlot };
  }

  // 内置契约 2.5 羁绊牌型兜底识别器（当 V4Cards.evaluateLineupBonds 已加载时优先调用 V4Cards 同源方法）
  function evaluateLineupBondsFallback(entries, rawLevels) {
    const levels = {
      beast: 1, sanguo: 1, chuhan: 1, junhun: 1, role: 1, shenming: 1,
      ...(rawLevels || {})
    };
    const metas = (entries || []).map((e) => ({
      slotIdx: e.slotIdx,
      ...getCardFactionRoleMeta(e.def, e.awakened)
    }));

    const rawCounts = { beast: 0, sanguo: 0, chuhan: 0, junhun: 0, shenming: 0 };
    const roleCounts = { vanguard: 0, strategist: 0, raider: 0, treasure: 0 };
    let relicWildCount = 0;

    for (const m of metas) {
      if (!m.awakened) continue;
      if (rawCounts[m.faction] !== undefined) rawCounts[m.faction] += 1;
      if (roleCounts[m.role] !== undefined) roleCounts[m.role] += 1;
      if (m.isRelicWild) relicWildCount += 1;
    }

    const godCount = rawCounts.shenming;
    const wildBonus = godCount + relicWildCount;

    // 找场上人数最多的华夏历史阵营以承接【神佑大夏】百搭真神与百搭灵宝
    const histOrder = ['sanguo', 'chuhan', 'junhun'];
    let bestHist = null;
    let bestHistRaw = 0;
    for (const hf of histOrder) {
      const c = rawCounts[hf];
      if (c > bestHistRaw || (c > 0 && c === bestHistRaw && (levels[hf] || 1) > (levels[bestHist] || 1))) {
        bestHist = hf;
        bestHistRaw = c;
      }
    }

    const effCounts = {
      sanguo: rawCounts.sanguo > 0 ? Math.min(5, rawCounts.sanguo + (bestHist === 'sanguo' ? wildBonus : 0)) : 0,
      chuhan: rawCounts.chuhan > 0 ? Math.min(5, rawCounts.chuhan + (bestHist === 'chuhan' ? wildBonus : 0)) : 0,
      junhun: rawCounts.junhun > 0 ? Math.min(5, rawCounts.junhun + (bestHist === 'junhun' ? wildBonus : 0)) : 0,
      shenming: godCount,
      beast: rawCounts.beast
    };

    let primaryFaction = 'none';
    let primaryCount = 0;
    for (const hf of histOrder) {
      if (effCounts[hf] >= 2 && effCounts[hf] > primaryCount) {
        primaryFaction = hf;
        primaryCount = effCounts[hf];
      }
    }
    if (godCount >= 2 && (godCount > primaryCount || primaryCount < 2)) {
      primaryFaction = 'shenming';
      primaryCount = godCount;
    }
    if (primaryFaction === 'none' && effCounts.beast >= 2) {
      primaryFaction = 'beast';
      primaryCount = effCounts.beast;
    }
    if (primaryFaction === 'none' && godCount === 1) {
      primaryFaction = 'shenming';
      primaryCount = 1;
    }

    const primaryLevel = primaryFaction !== 'none' ? Math.max(1, Math.floor(Number(levels[primaryFaction]) || 1)) : 1;

    let activeRole = null;
    let activeRoleCount = 0;
    for (const rk of ['vanguard', 'strategist', 'raider', 'treasure']) {
      if (roleCounts[rk] >= 2 && roleCounts[rk] > activeRoleCount) {
        activeRole = rk;
        activeRoleCount = roleCounts[rk];
      }
    }
    const roleLevel = Math.max(1, Math.floor(Number(levels.role) || 1));
    const isDualBond = Boolean(primaryFaction !== 'none' && primaryCount >= 2 && activeRole && activeRoleCount >= 2);

    // 羁绊牌型起手底分与倍率（契约 2.5 & 2.6）
    let bondBaseChips = 0;
    let bondBaseMult = 0;
    if (primaryFaction === 'sanguo' || primaryFaction === 'chuhan' || primaryFaction === 'junhun') {
      const chipsByCnt = [0, 0, 40, 85, 145, 220];
      const multByCnt = [0, 0, 2.0, 4.5, 8.0, 13.0];
      bondBaseChips += (chipsByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 65;
      bondBaseMult += (multByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 2.8;
    } else if (primaryFaction === 'shenming') {
      const chipsByCnt = [0, 55, 140, 260, 420, 560];
      const multByCnt = [0, 2.5, 6.5, 11.5, 18.0, 24.0];
      bondBaseChips += (chipsByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 100;
      bondBaseMult += (multByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 4.0;
    } else if (primaryFaction === 'beast') {
      const chipsByCnt = [0, 0, 15, 28, 45, 70];
      const multByCnt = [0, 0, 1.0, 1.8, 2.8, 4.2];
      bondBaseChips += (chipsByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 35;
      bondBaseMult += (multByCnt[clamp(primaryCount, 0, 5)] || 0) + (primaryLevel - 1) * 1.5;
    }

    if (activeRole && activeRoleCount >= 2) {
      const rChips = [0, 0, 25, 50, 85, 125];
      const rMult = [0, 0, 1.4, 2.8, 4.6, 6.8];
      bondBaseChips += (rChips[clamp(activeRoleCount, 0, 5)] || 0) + (roleLevel - 1) * 50;
      bondBaseMult += (rMult[clamp(activeRoleCount, 0, 5)] || 0) + (roleLevel - 1) * 2.2;
    }

    const activeMemberSlots = [];
    for (const m of metas) {
      if (!m.awakened) continue;
      const inPrimary = primaryFaction !== 'none' && (
        m.faction === primaryFaction ||
        m.isWildFaction ||
        (m.isRelicWild && ['sanguo', 'chuhan', 'junhun', 'shenming'].includes(primaryFaction))
      );
      const inSubFaction = (m.faction !== 'none' && effCounts[m.faction] >= 2);
      const inRole = (activeRole && m.role === activeRole) || (m.role !== 'none' && roleCounts[m.role] >= 2);
      if (inPrimary || inSubFaction || inRole || m.isWildFaction || m.isRelicWild) {
        activeMemberSlots.push(m.slotIdx);
      }
    }

    const fName = FALLBACK_FACTIONS[primaryFaction]?.name || '散阵起手';
    const titleSuffix = primaryCount >= 5 ? '万世无双'
      : primaryCount === 4 ? '将星满堂'
      : primaryCount === 3 ? '三杰鼎立'
      : primaryCount === 2 ? '双星并耀'
      : activeRole ? `${FALLBACK_ROLES[activeRole]?.name || ''}合击`
      : '单骑破阵';
    const handTypeTitle = primaryFaction !== 'none'
      ? (primaryFaction === 'shenming' && primaryCount >= 3 ? '神州万神阵' : `${fName} · ${titleSuffix}`)
      : (activeRole ? `${FALLBACK_ROLES[activeRole]?.name || '奇兵'} · 同袍合击` : '散卡单拍');

    const activeBadges = [];
    if (primaryFaction !== 'none' && primaryCount >= (primaryFaction === 'shenming' ? 1 : 2)) {
      const fDef = getFactionDef(primaryFaction);
      activeBadges.push({
        id: primaryFaction,
        label: `${fDef.short} ${primaryCount}`,
        count: primaryCount,
        level: primaryLevel,
        color: fDef.color,
        desc: fDef.name
      });
    }
    if (activeRole && activeRoleCount >= 2) {
      const rDef = FALLBACK_ROLES[activeRole] || { short: '兵', color: '#FFD43B', name: '兵种' };
      activeBadges.push({
        id: activeRole,
        label: `${rDef.short} ${activeRoleCount}`,
        count: activeRoleCount,
        level: roleLevel,
        color: rDef.color,
        desc: rDef.name
      });
    }

    return {
      handTypeTitle,
      primaryFaction,
      primaryCount,
      primaryLevel,
      activeRole,
      activeRoleCount,
      godCount,
      isDualBond,
      bondBaseChips: Math.round(bondBaseChips),
      bondBaseMult: Number(bondBaseMult.toFixed(2)),
      activeMemberSlots,
      activeBadges
    };
  }

  function summarizeLineupCounts(entries, bondInfo) {
    const metas = (entries || []).map((e) => ({
      slotIdx: e.slotIdx,
      ...getCardFactionRoleMeta(e.def, e.awakened)
    }));

    const rawFaction = { beast: 0, sanguo: 0, chuhan: 0, junhun: 0, shenming: 0 };
    const roleCounts = { vanguard: 0, strategist: 0, raider: 0, treasure: 0 };
    let wildGods = 0;
    let wildRelics = 0;

    for (const m of metas) {
      if (!m.awakened) continue;
      if (rawFaction[m.faction] !== undefined) rawFaction[m.faction] += 1;
      if (roleCounts[m.role] !== undefined) roleCounts[m.role] += 1;
      if (m.isWildFaction) wildGods += 1;
      if (m.isRelicWild) wildRelics += 1;
    }

    let wildTargetHist = bondInfo?.topHistoryFaction || null;
    if (!wildTargetHist && ['sanguo', 'chuhan', 'junhun'].includes(bondInfo?.primaryFaction)) {
      wildTargetHist = bondInfo.primaryFaction;
    } else if (!wildTargetHist) {
      for (const hf of ['sanguo', 'chuhan', 'junhun']) {
        if (rawFaction[hf] > (wildTargetHist ? rawFaction[wildTargetHist] : 0)) {
          wildTargetHist = hf;
        }
      }
    }

    const totalWild = wildGods + wildRelics;
    const extFc = bondInfo?.factionCounts;
    const calcHistCount = (hf) => {
      if (extFc && typeof extFc[hf] === 'number') return extFc[hf];
      let c = rawFaction[hf] > 0 ? Math.min(5, rawFaction[hf] + (wildTargetHist === hf ? totalWild : 0)) : 0;
      if (bondInfo?.primaryFaction === hf && typeof bondInfo.primaryCount === 'number') {
        c = Math.max(c, bondInfo.primaryCount);
      }
      return c;
    };

    const sanguoCount = calcHistCount('sanguo');
    const chuhanCount = calcHistCount('chuhan');
    const junhunCount = calcHistCount('junhun');
    const godCount = Math.max(wildGods, Number(bondInfo?.godCount) || 0);
    const beastCount = bondInfo?.primaryFaction === 'beast'
      ? Math.max(rawFaction.beast, Number(bondInfo.primaryCount) || 0)
      : rawFaction.beast;

    let junhunOrVanguardCount = 0;
    let hasSanguoVanguard = false;
    for (const m of metas) {
      if (!m.awakened) continue;
      const countsAsJunhun = m.faction === 'junhun' || ((m.isWildFaction || m.isRelicWild) && wildTargetHist === 'junhun');
      const countsAsSanguo = m.faction === 'sanguo' || ((m.isWildFaction || m.isRelicWild) && wildTargetHist === 'sanguo');
      if (countsAsJunhun || m.role === 'vanguard') {
        junhunOrVanguardCount += 1;
      }
      if (countsAsSanguo && m.role === 'vanguard') {
        hasSanguoVanguard = true;
      }
    }

    return {
      metas,
      sanguoCount,
      chuhanCount,
      junhunCount,
      beastCount,
      godCount,
      vanguardCount: roleCounts.vanguard,
      strategistCount: roleCounts.strategist,
      raiderCount: roleCounts.raider,
      treasureCount: roleCounts.treasure,
      junhunOrVanguardCount,
      hasSanguoVanguard,
      wildTargetHist
    };
  }

  function resolveLineupBondContext(rawLineup, rawBondLevels, striker, sDef, sAwakened, modObj, opts = {}) {
    const { entries, activeSlot } = normalizeLineupEntries(rawLineup, striker, sDef, sAwakened, modObj, opts);
    const bondLevels = {
      beast: 1, sanguo: 1, chuhan: 1, junhun: 1, role: 1, shenming: 1,
      ...(rawBondLevels || {})
    };

    let rawBond = null;
    if (typeof host.V4Cards?.evaluateLineupBonds === 'function') {
      try {
        const cardInputs = entries.map((e) => ({
          slotIdx: e.slotIdx,
          cardId: e.cardId,
          id: e.cardId,
          def: e.def,
          awakened: e.awakened,
          peelStage: e.awakened ? 1 : 0,
          modId: e.modId || null
        }));
        rawBond = host.V4Cards.evaluateLineupBonds(cardInputs, bondLevels);
      } catch (_) {
        rawBond = null;
      }
    }

    const fbBond = evaluateLineupBondsFallback(entries, bondLevels);
    const bondInfo = rawBond ? {
      ...fbBond,
      ...rawBond,
      bondBaseChips: Math.max(0, Math.round(Number(rawBond.bondBaseChips ?? fbBond.bondBaseChips) || 0)),
      bondBaseMult: Math.max(0, Number((Number(rawBond.bondBaseMult ?? fbBond.bondBaseMult) || 0).toFixed(4))),
      primaryLevel: Math.max(1, Math.floor(Number(rawBond.primaryLevel ?? fbBond.primaryLevel) || 1)),
      activeMemberSlots: Array.isArray(rawBond.activeMemberSlots) ? rawBond.activeMemberSlots : fbBond.activeMemberSlots,
      activeBadges: Array.isArray(rawBond.activeBadges) ? rawBond.activeBadges : fbBond.activeBadges
    } : fbBond;

    const lineupCounts = summarizeLineupCounts(entries, bondInfo);
    return { entries, activeSlot, bondLevels, bondInfo, lineupCounts };
  }

  function computeDynamicSweetBand({ comeback, sDef, sAwakened, orderedRelics, lineupCounts }) {
    let expand = 0;
    const hasRelic = (id) => (orderedRelics || []).some((r) => r.id === id);
    if (sAwakened && sDef?.id === 'h28_zhangliang') expand += 0.30; // 张良主拍：巧劲窗扩宽 30%
    if (hasRelic('j04_jinnang') && lineupCounts?.strategistCount > 0) {
      expand += lineupCounts.strategistCount * 0.25; // 卧龙锦囊：每位谋圣上阵扩宽 25%
    }
    if (hasRelic('j02_fan')) expand += 0.35; // 旧折扇兼容
    if (comeback) expand += 0.50; // #11 绝境红眼

    if (expand <= 0.001) return SWEET_BAND_DEFAULT.slice();
    const center = 0.79;
    const half = clamp(0.09 * (1 + expand), 0.09, 0.24);
    return [
      Number(clamp(center - half, 0.50, 0.70).toFixed(3)),
      Number(clamp(center + half, 0.88, 0.96).toFixed(3))
    ];
  }

  function formatStepLabel({ addChips = 0, addMult = 0, xMult = 1.0, qiBonus = 0 }) {
    const parts = [];
    if (addChips > 0) parts.push(`+${Math.round(addChips)}底劲`);
    if (addMult > 0) parts.push(`+${Number(addMult).toFixed(1)}倍率`);
    if (qiBonus > 0 && parts.length === 0 && xMult <= 1.0001) {
      parts.push(`+${Number(qiBonus.toFixed(2))}气`);
    } else if (qiBonus > 0 && addChips <= 0 && addMult <= 0) {
      parts.push(`+${Number(qiBonus.toFixed(2))}气`);
    }
    if (xMult > 1.0001) parts.push(`×${Number(xMult).toFixed(2)}`);
    return parts.join(' ');
  }

  // 契约 2.4：执行单张在席兄弟卡的 benchAssist 跳分词条
  function computeBenchAssistForEntry(entry, ctx) {
    const cid = entry.cardId;
    const def = entry.def;
    const meta = getCardFactionRoleMeta(def, entry.awakened);
    if (!meta.awakened) return null;

    const {
      strikerMeta,
      strikerSchools,
      lineupCounts,
      flippedCount,
      flippedAnchorCount,
      flippedThickCount,
      curledFlippedCount,
      totalCollisions,
      sweet,
      hasFire,
      hasIron,
      shotsUsed,
      thickEnemyCount
    } = ctx;

    let addChips = 0;
    let addMult = 0;
    let xMult = 1.00;
    let qiBonus = 0;

    switch (cid) {
      // ---------- 三国群雄 4 杰 ----------
      case 'h13_zhuge': // 卧龙·诸葛亮：+4.0 Mult（若本拍掀翻翘边卡额外 +2.0 Mult/张）
        addMult = 4.0 + curledFlippedCount * 2.0;
        break;
      case 'h14_guanyu': // 美髯公·关羽：+35 Chips，若本拍掀翻敌卡赋予独立乘 ×1.30
        addChips = 35;
        if (flippedCount > 0) xMult = 1.30;
        break;
      case 'h27_zhaoyun': // 常山龙胆·赵云：+30 Chips & +3.0 Mult（碰撞≥1次再回 +0.4格气）
        addChips = 30;
        addMult = 3.0;
        if (totalCollisions >= 1) qiBonus = 0.4;
        break;
      case 'h18_lvbu': { // 飞将·吕布：×1.50（若出战卡同为【三国】或【猛将】升至 ×1.68）
        const isPartnerMatch = strikerMeta.faction === 'sanguo' || strikerMeta.isWildFaction || strikerMeta.role === 'vanguard';
        xMult = isPartnerMatch ? 1.68 : 1.50;
        break;
      }

      // ---------- 楚汉风云 4 杰 ----------
      case 'h28_zhangliang': // 谋圣·张良：+4.5 Mult（掐中完美巧劲再 +3.5 Mult）
        addMult = sweet ? 8.0 : 4.5;
        break;
      case 'h15_huo': // 冠军侯·霍去病：+35 Chips & +3.0 Mult，每掀翻 1 张回 +0.3格气
        addChips = 35;
        addMult = 3.0;
        if (flippedCount > 0) qiBonus = Number((flippedCount * 0.3).toFixed(2));
        break;
      case 'h16_hanxin': // 兵仙·韩信：本关已耗每 1 拍提供 +3.0 Mult，且独立乘 ×1.48
        addMult = Math.max(0, shotsUsed) * 3.0;
        xMult = 1.48;
        break;
      case 'h17_xiangyu': { // 西楚霸王·项羽：+50 Chips 且 ×1.55（掀翻厚卡/阵眼升至 ×1.75）
        addChips = 50;
        const hitHeavyOrAnchor = flippedAnchorCount > 0 || flippedThickCount > 0 || (thickEnemyCount > 0 && flippedCount > 0);
        xMult = hitHeavyOrAnchor ? 1.75 : 1.55;
        break;
      }

      // ---------- 铁血军魂 4 杰 ----------
      case 'h29_mulan': // 巾帼将军·花木兰：+30 Chips & +4.0 Mult
        addChips = 30;
        addMult = 4.0;
        break;
      case 'h30_qinqiong': // 门神双锏·秦琼：+45 Chips & +3.0 Mult
        addChips = 45;
        addMult = 3.0;
        break;
      case 'h31_baiqi': // 武安人屠·白起：每掀翻 1 张敌卡 +35 Chips 且独立乘 ×1.55
        addChips = flippedCount * 35;
        xMult = 1.55;
        break;
      case 'h32_yuefei': // 武穆元帅·岳飞：同阵营每有 1 人 +3.0 Mult 且独立乘 ×1.55
        addMult = Math.max(1, lineupCounts.junhunCount) * 3.0;
        xMult = 1.55;
        break;

      // ---------- 传世神兵仙宝 4 件 (MR) ----------
      case 'h19_chitu': { // 胭脂赤兔：×1.70（配三国猛将 ×2.10）
        const withSanguoVanguard = (strikerMeta.faction === 'sanguo' && strikerMeta.role === 'vanguard') || lineupCounts.hasSanguoVanguard;
        xMult = withSanguoVanguard ? 2.10 : 1.70;
        break;
      }
      case 'h20_bajiao': // 翠云芭蕉扇：+6.0 Mult & ×1.65
        addMult = 6.0;
        xMult = 1.65;
        break;
      case 'h21_fenghuo': // 乾坤风火轮：+60 Chips & ×1.70
        addChips = 60;
        xMult = 1.70;
        break;
      case 'h22_bagua': // 兜率八卦炉：火/铁反应 +5.0 Mult & ×1.75
        if (hasFire || hasIron || strikerSchools.has('fire') || strikerSchools.has('iron')) {
          addMult = 5.0;
        }
        xMult = 1.75;
        break;

      // ---------- 国运神话真神 4 尊 (唯一 SSR) ----------
      case 'h23_wukong': // 齐天大圣·孙悟空：+120 Chips & ×2.10
        addChips = 120;
        xMult = 2.10;
        break;
      case 'h24_nezha': // 三坛海会大神·哪吒：+8.0 Mult & ×2.10
        addMult = 8.0;
        xMult = 2.10;
        break;
      case 'h25_yangjian': // 二郎显圣真君·杨戬：回 +0.8格气 & ×2.05
        qiBonus = 0.8;
        xMult = 2.05;
        break;
      case 'h26_xingtian': // 上古战神·刑天：+150 Chips & ×2.15
        addChips = 150;
        xMult = 2.15;
        break;

      // ---------- 凡俗战兽 / 自定义 benchAssist 读取 ----------
      default: {
        const ba = def?.benchAssist;
        if (ba && typeof ba === 'object') {
          addChips = Math.max(0, Math.round(Number(ba.addChips) || 0));
          addMult = Math.max(0, Number(ba.addMult) || 0);
          xMult = Math.max(1.0, Number(ba.xMult) || 1.0);
          qiBonus = Math.max(0, Number(ba.qiBonus) || 0);
        } else if (meta.faction === 'beast') {
          if (meta.grade === 'PR') { addChips = 20; addMult = 1.0; }
          else if (meta.grade === 'SR') { addChips = 12; addMult = 0.5; }
          else if (meta.grade === 'R') { addChips = 8; }
          else { addChips = 5; }
        }
        break;
      }
    }

    return {
      slotIdx: entry.slotIdx,
      cardId: cid,
      name: meta.name,
      faction: meta.faction,
      role: meta.role,
      addChips: Math.round(addChips),
      addMult: Number(addMult.toFixed(2)),
      xMult: Number(xMult.toFixed(4)),
      qiBonus: Number(qiBonus.toFixed(2))
    };
  }

  // 契约第五节：连招独立乘区 1连1.0 -> 2连1.20 -> 3连1.45 -> 4连1.75 -> 5连2.10 -> 每多1连 +0.40
  function computeComboXMult(combo) {
    const c = Math.max(0, Math.floor(Number(combo) || 0));
    if (c <= 1) return 1.00;
    if (c === 2) return 1.20;
    if (c === 3) return 1.45;
    if (c === 4) return 1.75;
    if (c === 5) return 2.10;
    return Number((2.10 + (c - 5) * 0.40).toFixed(2));
  }

  function resolveMythResonance(sDef, sAwakened, relayCards, hunterActive, activeHandDefs) {
    const list = (Array.isArray(host.V4Cards?.MYTH_RESONANCES) && host.V4Cards.MYTH_RESONANCES.length)
      ? host.V4Cards.MYTH_RESONANCES
      : FALLBACK_MYTH_RESONANCES;

    const strikerId = sAwakened ? (sDef?.id || '') : '';
    const relayIdSet = new Set();
    for (const rc of (relayCards || [])) {
      if (rc && !rc.removed && rc.isPlayerRelay && rc.awakened !== false) {
        relayIdSet.add(rc.cardId || rc.def?.id);
      }
    }

    const handIdSet = new Set();
    if (hunterActive && Array.isArray(activeHandDefs)) {
      for (const hc of activeHandDefs) {
        if (!hc) continue;
        const hDef = hc.def || (hc.cardId && host.V4Cards?.CARD_MAP?.[hc.cardId]) || hc;
        const hId = hc.cardId || hDef?.id;
        const hAwakened = isStrikerAwakened(hc, hDef, {});
        if (hId && hAwakened) handIdSet.add(hId);
      }
      if (strikerId) handIdSet.add(strikerId);
    }

    let best = null;
    for (const raw of list) {
      const fb = FALLBACK_MYTH_RESONANCES.find((x) => x.id === raw.id) || raw;
      const relicCardId = raw.relicCardId || raw.treasureId || fb.relicCardId;
      const partners = raw.partnerIds || raw.partners || raw.heroes || raw.cards || fb.partners || [];
      const xMult = Number(raw.xMult || fb.xMult || 2.20);
      const name = raw.name || fb.name;

      // 条件 ①：井盖已有留场飞卡 A，本拍用 B 出击（双向均可）
      let matched = false;
      let involvesStriker = false;
      if (strikerId === relicCardId && partners.some((p) => relayIdSet.has(p))) {
        matched = true;
        involvesStriker = true;
      } else if (partners.includes(strikerId) && relayIdSet.has(relicCardId)) {
        matched = true;
        involvesStriker = true;
      }

      // 条件 ②：10 秒猎人时刻 5 张上阵手牌同时包含该组合双卡
      if (!matched && hunterActive && handIdSet.has(relicCardId) && partners.some((p) => handIdSet.has(p))) {
        matched = true;
        involvesStriker = strikerId === relicCardId || partners.includes(strikerId);
      }

      if (matched) {
        const cand = { id: raw.id || fb.id, name, xMult, _prio: (involvesStriker ? 10 : 0) + xMult };
        if (!best || cand._prio > best._prio) best = cand;
      }
    }

    return best ? { id: best.id, name: best.name, xMult: best.xMult } : null;
  }

  function terrainRidgeLift(x, y, hasRidges = true) {
    if (!hasRidges) return 0;
    const r = Math.hypot(x, y);
    let lift = 0;
    if (r > 134) lift = Math.max(lift, clamp((r - 134) / 26, 0, 1) * 14);
    const d1 = Math.abs(r - 74);
    if (d1 < 8) lift = Math.max(lift, (1 - d1 / 8) * 6.5);
    const d2 = Math.abs(r - 118);
    if (d2 < 8) lift = Math.max(lift, (1 - d2 / 8) * 7.5);
    const ang = Math.atan2(y, x);
    const spoke = Math.abs(Math.sin(ang * 4));
    if (r > 24 && r < 142 && spoke < 0.09) lift = Math.max(lift, (1 - spoke / 0.09) * 5.2);
    return lift;
  }

  function isNearRimNotch(x, y) {
    const r = Math.hypot(x, y);
    if (r < LID_RADIUS - 54) return false;
    const ang = Math.atan2(y, x);
    for (const na of RIM_NOTCH_ANGLES) {
      let diff = Math.abs(ang - na) % TAU;
      if (diff > PI) diff = TAU - diff;
      if (diff <= 0.28) return true;
    }
    return false;
  }

  function inEllipseList(x, y, list, defRx = 56, defRy = 42) {
    if (!list || !list.length) return false;
    for (const p of list) {
      const rx = p.rx || defRx;
      const ry = p.ry || defRy;
      const rot = p.rot || 0;
      const dx0 = x - p.x;
      const dy0 = y - p.y;
      const cr = Math.cos(-rot);
      const sr = Math.sin(-rot);
      const lx = (dx0 * cr - dy0 * sr) / rx;
      const ly = (dx0 * sr + dy0 * cr) / ry;
      if (lx * lx + ly * ly <= 1) return true;
    }
    return false;
  }

  function inPuddle(x, y, puddles) {
    return inEllipseList(x, y, puddles, 64, 48);
  }

  function inOilSpot(x, y, oilSpots) {
    return inEllipseList(x, y, oilSpots, 50, 38);
  }

  function cardEdgeInfo(c, edgeIdx) {
    const ca = Math.cos(c.angle);
    const sa = Math.sin(c.angle);
    const hw = c.w * 0.5;
    const hh = c.h * 0.5;
    const locals = [
      { lx: 0, ly: -hh, nx: 0, ny: -1 },
      { lx: hw, ly: 0, nx: 1, ny: 0 },
      { lx: 0, ly: hh, nx: 0, ny: 1 },
      { lx: -hw, ly: 0, nx: -1, ny: 0 }
    ];
    const e = locals[edgeIdx];
    return {
      wx: c.x + e.lx * ca - e.ly * sa,
      wy: c.y + e.lx * sa + e.ly * ca,
      nx: e.nx * ca - e.ny * sa,
      ny: e.nx * sa + e.ny * ca
    };
  }

  function countLiveEnemyCards(allCards) {
    let n = 0;
    for (const c of (allCards || [])) {
      if (!c.flipped && !c.removed && !c.isPlayerRelay) n++;
    }
    return n;
  }

  function effectiveEdgeLift(c, edgeIdx, allCards, hasRidges = true) {
    let lift = c.curls[edgeIdx] || 0;
    const edge = cardEdgeInfo(c, edgeIdx);
    const centerRidge = terrainRidgeLift(c.x, c.y, hasRidges);
    const edgeRidge = terrainRidgeLift(edge.wx, edge.wy, hasRidges);
    lift += Math.max(0, edgeRidge - centerRidge * 0.35) * 1.15;
    const looseBonus = c.maxHp > 0 ? (1 - clamp(c.hp / c.maxHp, 0, 1)) * 7 : 0;
    lift += looseBonus;

    // 残局孤卡防坐牢：场上仅剩 1 张未翻孤卡时自动松动翘边 +12°
    if (!c.isPlayerRelay && !c.flipped && !c.removed && countLiveEnemyCards(allCards) === 1) {
      lift += c._loneCurlApplied ? 0 : 12;
    }

    for (const other of (allCards || [])) {
      if (other === c || other.flipped || other.removed || other.z > 6) continue;
      const dEdge = dist(edge.wx, edge.wy, other.x, other.y);
      const dCenter = dist(c.x, c.y, other.x, other.y);
      if (c.stackZ > other.stackZ && dEdge < other.w * 0.65 && dCenter > 10) lift += 11;
      else if (other.isPlayerRelay && dEdge < other.w * 0.75) lift += 13;
    }
    return clamp(lift, 0, 42);
  }

  function bestGapEdge(c, allCards, hasRidges = true) {
    let bestIdx = 0;
    let bestVal = -1;
    for (let i = 0; i < 4; i++) {
      const v = effectiveEdgeLift(c, i, allCards, hasRidges);
      if (v > bestVal) { bestVal = v; bestIdx = i; }
    }
    return { idx: bestIdx, lift: bestVal, info: cardEdgeInfo(c, bestIdx) };
  }

  // 双轨制核心：单卡只算归一化 2.5D 物理破防阈值（46~140），绝不堆几万血条在单卡上！
  function normalizedPoiseForCard(matId, hasIntent, rawSpecPoise) {
    const base = matId === 'thick' || matId === 'iron' ? 106 : matId === 'film' ? 66 : 46;
    const anchorMult = hasIntent ? 1.22 : 1.0;
    if (typeof rawSpecPoise === 'number' && rawSpecPoise >= 24 && rawSpecPoise <= 175) {
      return Math.round(clamp(rawSpecPoise, 36, 165));
    }
    return Math.round(base * anchorMult);
  }

  function normalizeIntent(specIntent) {
    if (!specIntent) return null;
    if (typeof specIntent === 'string') {
      const def = INTENT_DEFAULTS[specIntent] || INTENT_DEFAULTS.press;
      return { move: specIntent, turns: 2, maxTurns: 2, name: def.name, desc: def.desc };
    }
    const move = specIntent.move || 'press';
    const def = INTENT_DEFAULTS[move] || INTENT_DEFAULTS.press;
    const turns = Math.max(1, Math.round(specIntent.turns ?? 2));
    return {
      move,
      turns,
      maxTurns: Math.max(1, Math.round(specIntent.maxTurns ?? turns)),
      name: specIntent.name || def.name,
      desc: specIntent.desc || def.desc
    };
  }

  function createBoardCard(spec, idx) {
    const cardMap = host.V4Cards?.CARD_MAP || {};
    const fb = spec.cardId ? FALLBACK_CARD_BOND_META[spec.cardId] : null;
    const fallbackDef = host.V4Cards?.CARDS?.[0] || (fb ? { id: spec.cardId, ...fb } : {
      id: spec.cardId || 'b01_sparrow',
      name: '灵卡',
      grade: 'N',
      chips: 20,
      mat: spec.mat || 'thin',
      school: 'wind'
    });
    const def = cardMap[spec.cardId] || (spec.def || fallbackDef);
    const rawMatKey = spec.mat || def.mat || 'thin';
    const mat = getMaterialDef(rawMatKey);
    const w = spec.w || 58;
    const h = w * 1.4;
    const intent = normalizeIntent(spec.intent);
    const maxPoise = normalizedPoiseForCard(mat.id, !!intent, spec.poise ?? spec.hp);
    const peelStage = spec.peelStage ?? (spec.awakened ? 1 : 0);
    return {
      uid: idx + 1,
      cardId: def.id,
      def,
      peelStage,
      awakened: spec.awakened !== undefined ? !!spec.awakened : (isDisguisedCardDef(def) ? peelStage >= 1 : true),
      stars: clamp(Math.round(Number(spec.stars) || 1), 1, 3),
      modId: spec.modId || null,
      mat,
      maxHp: maxPoise,
      initialMaxHp: maxPoise,
      hp: maxPoise,
      displayHp: maxPoise,
      x: Number(spec.x) || 0,
      y: Number(spec.y) || 0,
      z: Number(spec.z) || 0,
      stackZ: spec.stackZ || 0,
      w,
      h,
      angle: spec.angle || 0,
      vx: 0, vy: 0, vz: 0,
      spin: 0, roll: 0, omega: 0, flipAxis: 0,
      curls: Array.isArray(spec.curls) ? spec.curls.slice(0, 4) : [3, 3, 3, 3],
      wet: !!spec.wet,
      oil: !!spec.oil,
      intent,
      _intentAnim: null,
      _vulnerableRecovery: 0,
      _loneCurlApplied: false,
      flipped: false,
      removed: false,
      isPlayerRelay: !!spec.isPlayerRelay,
      relayCount: 0,
      maxRelayHits: spec.maxRelayHits || 2,
      _curlingBoost: false,
      _curlingTrail: 0,
      _oilDetonated: false,
      _hotRimBounced: false
    };
  }

  function getProgressPct(world) {
    if (world && typeof world.bossMaxHp === 'number' && world.bossMaxHp > 0 && typeof world.bossHp === 'number') {
      if (world.bossHp <= 0) return 100;
      const dealt = clamp(world.bossMaxHp - world.bossHp, 0, world.bossMaxHp);
      const pct = Math.round((dealt / world.bossMaxHp) * 100);
      return dealt > 0 && pct === 0 ? 1 : clamp(pct, 0, 99);
    }
    const targets = (world?.cards || []).filter((c) => !c.isPlayerRelay);
    if (!targets.length) return 100;
    let flipped = 0;
    let totalMax = 0;
    let totalDealt = 0;
    for (const c of targets) {
      const m = Math.max(1, c.maxHp || c.initialMaxHp || 1);
      totalMax += m;
      if (c.flipped || c.removed) {
        flipped++;
        totalDealt += m;
      } else {
        totalDealt += clamp(m - c.hp, 0, m);
      }
    }
    if (flipped >= targets.length) return 100;
    const hpRatio = totalMax > 0 ? totalDealt / totalMax : 0;
    const flipRatio = flipped / targets.length;
    let pct = Math.round((hpRatio * 0.55 + flipRatio * 0.45) * 100);
    if (totalDealt > 0 && pct === 0) pct = 1;
    return clamp(pct, 0, 99);
  }

  function getStrikerSchools(sDef, modObj) {
    const set = new Set();
    set.add(normSchool(sDef?.school || FALLBACK_CARD_BOND_META[sDef?.id]?.school));
    // 复合流派历史名将/真神支持（含新增赵云/张良/花木兰/秦琼/白起/岳飞）
    const id = sDef?.id || '';
    if (id === 'b12_goldlion' || id === 'h14_guanyu' || id === 'h18_lvbu' || id === 'h19_chitu' || id === 'h22_bagua' || id === 'h23_wukong' || id === 'h26_xingtian') {
      set.add('fire'); set.add('iron');
    } else if (id === 'h15_huo' || id === 'h27_zhaoyun') {
      set.add('wind'); if (id === 'h15_huo') set.add('volt');
    } else if (id === 'h16_hanxin' || id === 'h32_yuefei') {
      set.add('wind'); set.add('iron');
    } else if (id === 'h24_nezha' || id === 'h29_mulan') {
      set.add('fire'); set.add('wind');
    } else if (id === 'h25_yangjian' || id === 'h30_qinqiong') {
      set.add('volt'); set.add('iron');
    } else if (id === 'h31_baiqi') {
      set.add('iron');
    }
    if (sDef?.secondarySchool) set.add(normSchool(sDef.secondarySchool));
    if (modObj?.school) set.add(normSchool(modObj.school));
    return set;
  }

  function pushSynergy(list, seen, id) {
    if (seen.has(id)) return;
    seen.add(id);
    const ext = host.V4Cards?.SYNERGY_MAP?.[id];
    const fb = FALLBACK_SYNERGIES[id];
    const def = ext || fb;
    if (def) {
      list.push({
        id: def.id,
        name: def.name,
        mult: fb?.addMult ?? def.addMult ?? def.mult ?? 1.5,
        addMult: fb?.addMult ?? def.addMult ?? 1.5,
        color: def.color || '#ffd36a',
        desc: def.desc || ''
      });
    }
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    if (len2 <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // 10px 翘边风口软磁吸：拇指瞄准靠近任意敌卡翘边或最佳进风口 10px 内自动柔和吸附最佳灌风点
  function snapAimAnchor(world, rawAnchor, style = 'cup', magnetRadius = SOFT_MAGNET_RADIUS) {
    if (!rawAnchor || !world || !Array.isArray(world.cards)) {
      return { anchor: rawAnchor ? { x: rawAnchor.x, y: rawAnchor.y } : { x: 0, y: 0 }, snapped: false, target: null };
    }
    let ax = Number(rawAnchor.x) || 0;
    let ay = Number(rawAnchor.y) || 0;
    const r0 = Math.hypot(ax, ay);
    if (r0 > LID_RADIUS + 4 && r0 <= LID_RADIUS + 42) {
      const k = (LID_RADIUS + 4) / r0;
      ax *= k;
      ay *= k;
    }

    const active = world.cards.filter((c) => !c.flipped && !c.removed);
    const targets = active.filter((c) => !c.isPlayerRelay);
    if (!targets.length || magnetRadius <= 0) {
      return { anchor: { x: ax, y: ay }, snapped: false, target: null };
    }

    const outOffset = style === 'knuckle' ? 8 : 16;
    let bestTarget = null;
    let bestDist = magnetRadius;

    for (const c of targets) {
      const gap = bestGapEdge(c, active, world.hasRidges !== false);
      if (gap.lift < 7) continue;
      for (let ei = 0; ei < 4; ei++) {
        const lift = effectiveEdgeLift(c, ei, active, world.hasRidges !== false);
        if (lift < 7) continue;
        const info = cardEdgeInfo(c, ei);
        const sx = clamp(info.wx + info.nx * outOffset, -LID_RADIUS + 8, LID_RADIUS - 8);
        const sy = clamp(info.wy + info.ny * outOffset, -LID_RADIUS + 8, LID_RADIUS - 8);
        const d = distToSegment(ax, ay, info.wx, info.wy, sx, sy);
        if (d <= bestDist) {
          bestDist = d;
          bestTarget = { x: sx, y: sy, wx: info.wx, wy: info.wy, nx: info.nx, ny: info.ny, card: c, edgeIdx: ei, lift };
        }
      }
    }

    if (bestTarget) {
      return {
        anchor: { x: Number(bestTarget.x.toFixed(2)), y: Number(bestTarget.y.toFixed(2)) },
        snapped: true,
        target: bestTarget
      };
    }
    return { anchor: { x: ax, y: ay }, snapped: false, target: null };
  }

  /* ==================== v7.0《小丑牌》双排连环跳分唯一真源数学引擎 computeBalatroTally ==================== */
  function computeBalatroTally(params) {
    const {
      sDef,
      sAwakened,
      baseChips: rawBaseChips,
      modObj,
      orderedRelics,
      relayCards,
      hunterActive,
      activeHandDefs,
      lineupEntries: paramLineupEntries,
      activeSlot: paramActiveSlot,
      bondInfo: paramBondInfo,
      lineupCounts: paramLineupCounts,
      bondLevels: paramBondLevels,
      combo,
      sweet,
      flippedCount,
      flippedAnchorCount = 0,
      flippedThickCount = 0,
      curledFlippedCount = 0,
      priedCount = 0,
      cardCollisions = 0,
      rimCollisions = 0,
      returnedRelays = 0,
      reactionSet = new Set(),
      interruptedIntent = false,
      hotRimHit = false,
      loneBreak = false,
      tableCleared = false,
      oilAffectedCount = 0,
      wetOrVoltCount = 0,
      thickEnemyCount = 0,
      baguaOnBoard = false,
      apeRelayOnBoard = false,
      guanyuInstantSlash = false,
      styleChanged = false,
      shotsUsed = 0,
      shotsLeft = 5,
      comeback = false,
      isRisky = false,
      potMao = 0
    } = params;

    const baseChips = Math.max(1, Math.round(Number(rawBaseChips) || resolveTrueBaseChips(null, sDef, sAwakened)));
    const resolvedCtx = (paramBondInfo && paramLineupCounts && Array.isArray(paramLineupEntries))
      ? {
          entries: paramLineupEntries,
          activeSlot: paramActiveSlot ?? 0,
          bondInfo: paramBondInfo,
          lineupCounts: paramLineupCounts
        }
      : resolveLineupBondContext(
          paramLineupEntries || activeHandDefs,
          paramBondLevels,
          null,
          sDef,
          sAwakened,
          modObj,
          { activeSlot: paramActiveSlot }
        );

    const lineupEntries = resolvedCtx.entries;
    const activeSlot = resolvedCtx.activeSlot;
    const bondInfo = resolvedCtx.bondInfo;
    const lineupCounts = resolvedCtx.lineupCounts;

    const bondBaseChips = Math.max(0, Math.round(Number(bondInfo?.bondBaseChips) || 0));
    const bondBaseMult = Math.max(0, Number((Number(bondInfo?.bondBaseMult) || 0).toFixed(4)));

    const cardId = sAwakened ? (sDef?.id || '') : '';
    const strikerMeta = getCardFactionRoleMeta(sDef, sAwakened);
    const strikerSchools = getStrikerSchools(sDef, modObj);
    const hasWind = reactionSet.has('gap_cup');
    const hasFire = reactionSet.has('oil_fire');
    const hasVolt = reactionSet.has('water_volt');
    const hasIron = reactionSet.has('iron_impact');
    const reactionCount = reactionSet.size;
    const totalCollisions = cardCollisions + rimCollisions;

    // 1. 物理动作与主拍卡专属 +Chips（严格独立于 modChips / benchAddChips / relicAddChips / bondBaseChips！）
    const normalFlips = Math.max(0, flippedCount - flippedAnchorCount);
    const flipChips = normalFlips * 15 + flippedAnchorCount * 30;
    const collisionChips = cardCollisions * 8 + rimCollisions * 10;
    const pryChips = priedCount * 6;
    const relayReturnChips = returnedRelays * 30;

    let cardBonusChips = 0;
    if (cardId === 'b01_sparrow' && hasWind) cardBonusChips += 12;
    if (cardId === 'b05_fox' && (hasFire || oilAffectedCount > 0)) cardBonusChips += 15;
    if (cardId === 'b09_wyvern' && wetOrVoltCount > 0) cardBonusChips += wetOrVoltCount * 20;
    if (cardId === 'b10_rhino' && rimCollisions > 0) cardBonusChips += rimCollisions * 35;
    if (cardId === 'b12_goldlion' && (cardCollisions > 0 || hasIron)) cardBonusChips += 50;
    if (cardId === 'h26_xingtian' && thickEnemyCount > 0) cardBonusChips += thickEnemyCount * 30;
    if (cardId === 'h30_qinqiong' && (hasVolt || hasIron)) cardBonusChips += 30;

    const physChips = Math.round(flipChips + collisionChips + pryChips + relayReturnChips + cardBonusChips);

    // 改卡贴纸 +Chips
    let modChips = 0;
    if (modObj) {
      modChips += Math.round(Number(modObj.addChips || 0));
      if (modObj.id === 'talc_powder' && rimCollisions > 0) {
        modChips += rimCollisions * 25;
      }
    }

    // 2. 反应与主拍人杰加区倍率 reactMult + 改卡加区 modMult
    const baseMult = 1.0;
    let reactMult = 0;
    if (hasWind) reactMult += 1.5;
    if (hasFire) reactMult += (baguaOnBoard || cardId === 'h22_bagua') ? 3.6 : 1.8;
    if (hasVolt) reactMult += 1.5;
    if (hasIron) reactMult += 1.5;
    if (hotRimHit) reactMult += 3.0;
    if (interruptedIntent) reactMult += 2.0;

    // 主拍卡专属 +Mult 词条
    if (cardId === 'b07_wolf' && curledFlippedCount > 0) reactMult += curledFlippedCount * 1.5;
    if ((cardId === 'b08_ape' || apeRelayOnBoard) && hasFire) reactMult += 2.0;
    if (cardId === 'b11_falcon' && curledFlippedCount >= 2) reactMult += 3.0;
    if (cardId === 'h13_zhuge' && curledFlippedCount > 0) reactMult += curledFlippedCount * 2.0;
    if (cardId === 'h14_guanyu' && guanyuInstantSlash) reactMult += 2.0;
    if (cardId === 'h16_hanxin' && shotsUsed > 0) reactMult += shotsUsed * 2.5;
    if (cardId === 'h28_zhangliang' && sweet) reactMult += 3.0;
    if (cardId === 'h29_mulan' && (styleChanged || hunterActive)) reactMult += 4.5;
    reactMult = Number(reactMult.toFixed(4));

    let modMult = 0;
    if (modObj) {
      if (modObj.id === 'swallow_fold' && (hasWind || strikerSchools.has('wind'))) modMult += 1.0;
      else if (modObj.id === 'kerosene_coat' && hasFire) modMult += 1.0;
      else if (modObj.id === 'copper_wire' && hasVolt) modMult += 1.0;
      else if (modObj.id === 'iron_plate') modMult += 1.0;
    }
    modMult = Number(modMult.toFixed(4));

    // 3. 基础独立连乘区（主拍物理与共鸣）
    const flipXMult = Number(Math.pow(1.20, flippedCount).toFixed(4));
    const timingXMult = sweet ? 1.50 : 1.00;
    const comboXMult = computeComboXMult(combo);
    const hunterXMult = hunterActive ? 1.75 : 1.00;
    const handDefsForMyth = (Array.isArray(activeHandDefs) && activeHandDefs.length)
      ? activeHandDefs
      : lineupEntries;
    const mythResonance = resolveMythResonance(sDef, sAwakened, relayCards, hunterActive, handDefsForMyth);
    const mythXMult = mythResonance ? Number(mythResonance.xMult) : 1.00;

    let cardSkillXMult = 1.00;
    if (cardId === 'h16_hanxin' && (shotsLeft <= 2 || comeback)) cardSkillXMult *= 1.50;
    if (cardId === 'h17_xiangyu' && (flippedAnchorCount > 0 || flippedThickCount > 0 || (thickEnemyCount > 0 && flippedCount > 0))) cardSkillXMult *= 1.65;
    if (cardId === 'h18_lvbu' && (totalCollisions >= 2 || flippedCount >= 2)) cardSkillXMult *= 1.60;
    if (cardId === 'h31_baiqi' && flippedCount >= 1) {
      // 白起主拍特技：单拍掀翻越多乘区越狠！
      cardSkillXMult *= (1.25 + 0.22 * flippedCount);
    }
    if (cardId === 'h32_yuefei') {
      cardSkillXMult *= (interruptedIntent || tableCleared) ? 1.72 : 1.50;
    }
    if (cardId === 'h23_wukong') cardSkillXMult *= 1.40;
    if (cardId === 'h24_nezha') cardSkillXMult *= 1.45;
    if (cardId === 'h25_yangjian') cardSkillXMult *= 1.40;
    if (cardId === 'h26_xingtian') {
      cardSkillXMult *= (shotsUsed >= 2 || isRisky || comeback || thickEnemyCount >= 2) ? 1.85 : 1.40;
    }
    if (modObj?.id === 'gold_medal' && (sweet || tableCleared)) {
      cardSkillXMult *= 1.30;
    }
    if (!hunterActive && loneBreak) {
      cardSkillXMult *= 1.60;
    } else if (!hunterActive && tableCleared && flippedCount >= 2) {
      cardSkillXMult *= 1.50;
    }
    cardSkillXMult = Number(cardSkillXMult.toFixed(4));

    // 4. 底栏 5 席兄弟从左到右依次助阵跳步 tally.benchSteps[] (slotIdx: 0 -> 1 -> 2 -> 3 -> 4)
    let runningChips = baseChips + bondBaseChips + physChips + modChips;
    let runningAddMult = Number((1.0 + bondBaseMult + reactMult + modMult).toFixed(4));
    let runningXMult = Number((flipXMult * timingXMult * comboXMult * hunterXMult * mythXMult * cardSkillXMult).toFixed(6));

    let benchAddChips = 0;
    let benchAddMult = 0;
    let benchXMultProduct = 1.00;
    let benchQiBonus = 0;
    const benchSteps = [];
    const memberSlotSet = new Set(Array.isArray(bondInfo?.activeMemberSlots) ? bondInfo.activeMemberSlots : []);

    const assistCtx = {
      strikerMeta,
      strikerSchools,
      lineupCounts,
      flippedCount,
      flippedAnchorCount,
      flippedThickCount,
      curledFlippedCount,
      totalCollisions,
      sweet,
      hasFire,
      hasIron,
      shotsUsed,
      thickEnemyCount
    };

    for (const entry of lineupEntries) {
      if (!entry || entry.slotIdx === activeSlot) continue; // 主拍卡已记入 baseChips
      const meta = getCardFactionRoleMeta(entry.def, entry.awakened);
      if (!meta.awakened) continue; // 未唤真名伪标卡绝不触发历史/神明助阵

      const hitActiveSlot = memberSlotSet.has(entry.slotIdx);
      const hitFaction =
        (meta.faction === 'sanguo' && lineupCounts.sanguoCount >= 2) ||
        (meta.faction === 'chuhan' && lineupCounts.chuhanCount >= 2) ||
        (meta.faction === 'junhun' && lineupCounts.junhunCount >= 2) ||
        (meta.faction === 'beast' && lineupCounts.beastCount >= 2) ||
        (meta.faction === 'shenming' && lineupCounts.godCount >= 1);
      const hitRole =
        (meta.role === 'vanguard' && lineupCounts.vanguardCount >= 2) ||
        (meta.role === 'strategist' && lineupCounts.strategistCount >= 2) ||
        (meta.role === 'raider' && lineupCounts.raiderCount >= 2) ||
        (meta.role === 'treasure' && lineupCounts.treasureCount >= 2);
      const hitWild = meta.isWildFaction || meta.isRelicWild;

      if (!hitActiveSlot && !hitFaction && !hitRole && !hitWild) continue;

      const assist = computeBenchAssistForEntry(entry, assistCtx);
      if (!assist) continue;
      const hasEffect = assist.addChips > 0 || assist.addMult > 0 || assist.xMult > 1.0001 || assist.qiBonus > 0;
      if (!hasEffect) continue;

      if (assist.addChips > 0) {
        benchAddChips += assist.addChips;
        runningChips += assist.addChips;
      }
      if (assist.addMult > 0) {
        benchAddMult = Number((benchAddMult + assist.addMult).toFixed(4));
        runningAddMult = Number((runningAddMult + assist.addMult).toFixed(4));
      }
      if (assist.xMult > 1.0001) {
        benchXMultProduct = Number((benchXMultProduct * assist.xMult).toFixed(6));
        runningXMult = Number((runningXMult * assist.xMult).toFixed(6));
      }
      if (assist.qiBonus > 0) {
        benchQiBonus = Number((benchQiBonus + assist.qiBonus).toFixed(2));
      }

      const label = formatStepLabel(assist);
      benchSteps.push({
        slotIdx: assist.slotIdx,
        cardId: assist.cardId,
        name: assist.name,
        faction: assist.faction,
        role: assist.role,
        addChips: assist.addChips,
        addMult: assist.addMult,
        xMult: Number(assist.xMult.toFixed(2)),
        qiBonus: assist.qiBonus,
        isXMult: assist.xMult > 1.0001,
        triggered: true,
        label,
        afterChips: runningChips,
        afterAddMult: runningAddMult,
        afterXMult: runningXMult
      });
    }

    // 5. 顶栏 5 槽传世信物（Joker）从左到右逐槽结算 tally.relicSteps[]（左加右乘！）
    let relicAddChips = 0;
    let relicAddMult = 0;
    let relicXMultProduct = 1.00;
    let relicQiBonus = 0;
    const relicSteps = [];
    const activeRelayCount = (relayCards || []).filter((r) => r && !r.removed && r.isPlayerRelay).length;
    let bonusPotMao = (modObj?.id === 'gold_medal' && (sweet || tableCleared)) ? 3 : 0;

    for (let rIdx = 0; rIdx < (orderedRelics || []).length; rIdx++) {
      const r = orderedRelics[rIdx];
      let addChips = 0;
      let rawAddMult = 0;
      let xMult = 1.00;
      let qiBonus = 0;
      let kind = r.kind || 'add';

      switch (r.id) {
        // ---------- v7.0 契约 2.7：全部 12 件新阵营传世信物 ----------
        case 'j01_taoyuan': // 桃园结义盏：每位【三国】上阵 +3.5 倍率（满 3 三国再 +70 底分）
          kind = 'add';
          rawAddMult = lineupCounts.sanguoCount * 3.5;
          if (lineupCounts.sanguoCount >= 3) addChips = 70;
          break;
        case 'j02_pojun': // 破釜沉舟鼎：每位【楚汉】上阵 +3.5 倍率（每耗 1 拍再 +2.0 倍率）
          kind = 'add';
          rawAddMult = lineupCounts.chuhanCount * 3.5 + Math.max(0, shotsUsed) * 2.0;
          break;
        case 'j03_hubao': // 玄甲虎贲符：每位【军魂】或【猛将】上阵 +35 底分 & +2.5 倍率
          kind = 'add';
          addChips = lineupCounts.junhunOrVanguardCount * 35;
          rawAddMult = lineupCounts.junhunOrVanguardCount * 2.5;
          break;
        case 'j04_jinnang': // 卧龙锦囊：每位【谋圣】上阵，巧劲窗扩宽 25% 且 +4.5 倍率
          kind = 'add';
          rawAddMult = lineupCounts.strategistCount * 4.5;
          break;
        case 'j05_langqi': // 冠军狼头旗：每位【奇袭】上阵，掀卡回 +0.3格气 且 +4.0 倍率
          kind = 'add';
          rawAddMult = lineupCounts.raiderCount * 4.0;
          if (flippedCount > 0 && lineupCounts.raiderCount > 0) {
            qiBonus = Number((lineupCounts.raiderCount * 0.3).toFixed(2));
          }
          break;
        case 'j06_abacus': // 沈婆婆算盘：未揣兜连胜彩池每有 5毛 转化为 +2.5 倍率（上限 +65）
          kind = 'add';
          if (potMao >= 5) {
            rawAddMult = clamp(Math.floor(potMao / 5) * 2.5, 0, 65.0);
          }
          break;
        case 'j07_beads': // 鲁班铁算珠：结算到本槽时，当前累计每满 120 底分自动转 +3.0 倍率
          kind = 'add';
          if (runningChips >= 120) {
            rawAddMult = Math.floor(runningChips / 120) * 3.0;
          }
          break;
        case 'j08_dongfeng': // 赤壁东风令：激活【三国 ≥2】×1.95（【三国 ≥3】且掀翻翘边卡飙至 ×2.65）
          kind = 'xmult';
          if (lineupCounts.sanguoCount >= 3 && curledFlippedCount > 0) xMult = 2.65;
          else if (lineupCounts.sanguoCount >= 2) xMult = 1.95;
          break;
        case 'j09_beishui': // 兵仙背水印：激活【楚汉 ≥2】×1.95（剩 ≤2 拍或豪赌局飙至 ×2.75）
          kind = 'xmult';
          if (lineupCounts.chuhanCount >= 2) {
            xMult = (shotsLeft <= 2 || isRisky || comeback) ? 2.75 : 1.95;
          }
          break;
        case 'j10_jingu': // 武穆破阵鼓：激活【军魂 ≥2】或【猛将 ≥3】独立乘 ×2.25
          kind = 'xmult';
          if (lineupCounts.junhunCount >= 2 || lineupCounts.vanguardCount >= 3) {
            xMult = 2.25;
          }
          break;
        case 'j11_yuxi': { // 传国玉玺角：主羁绊每有 1 级(Lv)，独立乘 ×(1.25 + 0.35 * Lv)
          kind = 'xmult';
          const lv = Math.max(1, Number(bondInfo?.primaryLevel) || 1);
          xMult = Number((1.25 + 0.35 * lv).toFixed(4));
          break;
        }
        case 'j12_jiuzhou': // 镇国九州鼎：10秒猎人延至 12秒；同时激活「阵营+定位」双羁绊时 ×2.50
          kind = 'xmult';
          if (bondInfo?.isDualBond) {
            xMult = 2.50;
          }
          break;

        // ---------- 旧版 v6 信物 ID 后向兼容 ----------
        case 'j01_marble':
          kind = 'add';
          addChips = totalCollisions * 12;
          if (totalCollisions >= 2) rawAddMult = 1.5;
          break;
        case 'j02_fan':
          kind = 'add';
          if (hasWind) { addChips = 12; rawAddMult = 1.8; }
          break;
        case 'j03_flint':
          kind = 'add';
          if (hasFire) { rawAddMult = 1.8; addChips = Math.max(1, oilAffectedCount) * 12; }
          break;
        case 'j04_kettle':
          kind = 'add';
          if (wetOrVoltCount > 0) addChips = wetOrVoltCount * 15;
          if (hasVolt) rawAddMult = 1.5;
          break;
        case 'j05_windmill':
          kind = 'add';
          if (flippedCount >= 2) rawAddMult = clamp(Number((2.4 + globalWindmillBonus).toFixed(2)), 2.4, 12.0);
          break;
        case 'j08_chalk':
          kind = 'xmult';
          if (sweet) xMult = 1.60;
          break;
        case 'j09_magnet':
          kind = 'xmult';
          if (activeRelayCount >= 2) xMult = 2.40;
          else if (activeRelayCount === 1) xMult = 1.55;
          break;
        case 'j10_cracker':
          kind = 'xmult';
          if ((reactionCount >= 1 && flippedCount >= 1) || reactionCount >= 2) xMult = 2.10;
          break;
        case 'j11_bracer':
          kind = 'xmult';
          if (flippedCount >= 3) xMult = 2.40;
          else if (flippedCount >= 2) xMult = 1.75;
          if (tableCleared && flippedCount > 0) bonusPotMao += 10;
          break;
        case 'j12_stopwatch':
          kind = 'xmult';
          if (combo >= 3) xMult = Number(Math.pow(1.22, combo - 2).toFixed(4));
          break;
        default:
          break;
      }

      addChips = Math.round(addChips);
      if (addChips > 0) {
        runningChips += addChips;
        relicAddChips += addChips;
      }

      const orderSuboptimal = rawAddMult > 0 && relicXMultProduct > 1.0001;
      let effectiveAddMult = rawAddMult;
      if (orderSuboptimal) {
        // 摆在右乘信物右侧的加区信物不享受左侧已结算的乘区（调换到左排立即暴涨！）
        effectiveAddMult = Number((rawAddMult / relicXMultProduct).toFixed(4));
      } else {
        effectiveAddMult = Number(rawAddMult.toFixed(4));
      }

      if (effectiveAddMult > 0) {
        relicAddMult = Number((relicAddMult + effectiveAddMult).toFixed(4));
        runningAddMult = Number((runningAddMult + effectiveAddMult).toFixed(4));
      }
      if (xMult > 1.0001) {
        relicXMultProduct = Number((relicXMultProduct * xMult).toFixed(6));
        runningXMult = Number((runningXMult * xMult).toFixed(6));
      }
      if (qiBonus > 0) {
        relicQiBonus = Number((relicQiBonus + qiBonus).toFixed(2));
      }

      const triggered = addChips > 0 || rawAddMult > 0 || xMult > 1.0001;
      const label = triggered
        ? formatStepLabel({ addChips, addMult: rawAddMult, xMult, qiBonus })
        : '';

      relicSteps.push({
        slotIdx: rIdx,
        relicId: r.id,
        name: r.name,
        kind,
        addChips,
        addMult: Number(rawAddMult.toFixed(2)),
        effectiveAddMult,
        xMult: Number(xMult.toFixed(3)),
        qiBonus,
        isXMult: kind === 'xmult' || xMult > 1.0001,
        triggered,
        orderSuboptimal,
        label,
        afterChips: runningChips,
        afterAddMult: runningAddMult,
        afterXMult: runningXMult
      });
    }

    // 6. 总公式 100% 恒等闭环（零衰减、零封顶！）
    const totalChips = Math.max(1, Math.round(
      baseChips + bondBaseChips + physChips + modChips + benchAddChips + relicAddChips
    ));
    const additiveMult = Number((
      1.0 + bondBaseMult + reactMult + modMult + benchAddMult + relicAddMult
    ).toFixed(4));
    const totalXMult = Number((
      flipXMult *
      timingXMult *
      comboXMult *
      hunterXMult *
      mythXMult *
      cardSkillXMult *
      benchXMultProduct *
      relicXMultProduct
    ).toFixed(6));

    const finalDamage = Math.max(0, Math.floor(totalChips * additiveMult * totalXMult));

    return {
      tally: {
        bondInfo,
        activeSlot,
        baseChips,
        bondBaseChips,
        physChips,
        modChips,
        benchAddChips,
        relicAddChips,
        totalChips,
        baseMult,
        bondBaseMult,
        reactMult,
        modMult,
        benchAddMult,
        relicAddMult,
        additiveMult,
        flipXMult,
        timingXMult,
        comboXMult,
        hunterXMult,
        mythResonance,
        mythXMult,
        cardSkillXMult,
        benchXMultProduct,
        relicXMultProduct,
        loneXMult: (!hunterActive && loneBreak) ? 1.60 : 1.00,
        clearXMult: (!hunterActive && !loneBreak && tableCleared && flippedCount >= 2) ? 1.50 : 1.00,
        benchSteps,
        relicSteps,
        benchQiBonus,
        relicQiBonus,
        totalXMult,
        finalDamage
      },
      bonusPotMao
    };
  }

  /* ==================== 瞄准预演与物理破防力矩评估 evaluateShot ==================== */
  function evaluateShot(world, aim, striker, opts = {}) {
    const style = STYLES[aim?.style] ? aim.style : 'cup';
    const rawAnchor = aim?.anchor || { x: 0, y: 0 };
    const pull = aim?.pull || rawAnchor;

    // 10px 翘边软磁吸（除非显式关闭）
    const snapRes = opts.disableMagnet
      ? { anchor: { x: rawAnchor.x, y: rawAnchor.y }, snapped: false, target: null }
      : snapAimAnchor(world, rawAnchor, style, opts.magnetRadius ?? SOFT_MAGNET_RADIUS);
    const anchor = snapRes.anchor;

    const dx = anchor.x - pull.x;
    const dy = anchor.y - pull.y;
    const pullLen = Math.hypot(dx, dy);
    const hunterActive = !!(opts.hunterActive || world?.hunter?.active);
    const valid = hunterActive
      ? (Math.hypot(anchor.x, anchor.y) <= LID_RADIUS + 28)
      : (pullLen >= 14 && Math.hypot(anchor.x, anchor.y) <= LID_RADIUS + 28);
    const dir = pullLen > 0.001 ? { x: dx / pullLen, y: dy / pullLen } : (aim?.dir || { x: 0, y: -1 });
    const power = hunterActive ? clamp(opts.hunterPower ?? 0.92, 0.78, 1.0) : clamp(pullLen / 114, 0, 1);
    const angle = Math.atan2(dir.x, -dir.y);

    const cardMap = host.V4Cards?.CARD_MAP || {};
    const fbStriker = (striker?.cardId && FALLBACK_CARD_BOND_META[striker.cardId]) || (striker?.id && FALLBACK_CARD_BOND_META[striker.id]);
    const sDef = striker?.def || (striker?.cardId && cardMap[striker.cardId]) || (striker?.id && (striker.chips || fbStriker) ? { ...(fbStriker || {}), ...striker } : (fbStriker ? { id: striker.cardId || striker.id, ...fbStriker } : (host.V4Cards?.CARDS?.[0] || { id: 'b01_sparrow', name: '疾风野雀', grade: 'N', chips: 20, school: 'wind', mat: 'thin' })));
    const sAwakened = isStrikerAwakened(striker, sDef, opts);
    const sStage = sAwakened ? Math.max(1, Number(striker?.peelStage ?? striker?.entry?.peelStage ?? 1) || 1) : 0;
    const sStars = clamp(Math.round(Number(striker?.stars ?? striker?.entry?.stars ?? opts.stars ?? 1) || 1), 1, 3);
    const sMat = getMaterialDef(sDef.mat || fbStriker?.mat);
    const school = normSchool(sDef.school || fbStriker?.school);
    const activeCardId = sAwakened ? (sDef.id || '') : '';

    const modObj = resolveMod(opts.cardMod !== undefined ? opts.cardMod : (striker?.modId ?? striker?.entry?.modId));
    const modPhys = modObj?.phys || {};
    const orderedRelics = resolveRelics(opts.orderedRelics || opts.relics);
    const hasRelic = (id) => orderedRelics.some((r) => r.id === id);
    const tools = opts.tools || world?.tools || {};

    // 解析 5 席上阵列表与羁绊牌型底盘 bondInfo
    const rawLineup = opts.lineupEntries || opts.handEntries || opts.activeHandDefs || world?.lineupEntries || (hunterActive ? world?.hunter?.handCards : null);
    const rawBondLevels = opts.bondLevels || world?.bondLevels || (hunterActive ? world?.hunter?.opts?.bondLevels : null);
    const {
      entries: lineupEntries,
      activeSlot,
      bondLevels,
      bondInfo,
      lineupCounts
    } = resolveLineupBondContext(rawLineup, rawBondLevels, striker, sDef, sAwakened, modObj, opts);

    // 破洞洒水壶（兼容旧信物）：若携带且场上尚无水洼，自动补导电水洼
    if (hasRelic('j04_kettle') && world && Array.isArray(world.puddles) && world.puddles.length === 0) {
      world.puddles.push({ x: -16, y: 10, rx: 74, ry: 54, rot: 0.16, fromKettle: true });
    }

    const baseChips = resolveTrueBaseChips(striker, sDef, sAwakened);
    const cardStats = {
      atk: baseChips,
      chips: baseChips,
      baseChips,
      baseAtk: baseChips,
      awakened: sAwakened
    };

    const shotsUsed = Math.max(0, Math.floor(Number(opts.shotsUsed ?? world?.shotsUsed ?? 0) || 0));
    const shotsLeft = Math.max(0, Math.floor(Number(opts.shotsLeft ?? world?.shotsLeft ?? 5) || 0));
    const isRisky = !!(opts.isRisky ?? world?.isRisky);
    const potMao = Math.max(0, Number(opts.potMao ?? 0) || 0);
    const bossHpRatio = (world?.bossMaxHp > 0 && typeof world.bossHp === 'number')
      ? (world.bossHp / world.bossMaxHp)
      : 0;
    // #11 绝境红眼：末拍落后 >35%（或显式 comeback）拓宽巧劲窗与进风口，绝不暗削 Boss
    const comeback = !!(opts.comeback || (!hunterActive && shotsLeft <= 1 && bossHpRatio > 0.35));
    const boosted = !!opts.boosted;
    const combo = Math.max(0, Math.floor(Number(opts.combo ?? (hunterActive ? world?.hunter?.combo : 0)) || 0));

    // #4 黄金巧劲窗（含张良 +30%、卧龙锦囊每位谋圣 +25%、旧折扇 +35%、绝境红眼扩窗）
    const sweetBand = computeDynamicSweetBand({ comeback, sDef, sAwakened, orderedRelics, lineupCounts });
    const sweet = hunterActive
      ? !!(opts.forceSweet || (world?.hunter && world.hunter.remainSec <= 3.0))
      : (valid && power >= sweetBand[0] && power <= sweetBand[1]);

    // #12 末 2 拍铸铁井沿外圈 42px 灼热高压圈
    const hotRimActive = !!(world?.hotRimActive || shotsLeft <= 2);

    // #3 防复读看破预检 & 花木兰切换手法检测
    const moveSig = `${style}:${school}`;
    const prevSig = opts.prevMoveSig || world?._repeatGuard?.lastSig || null;
    const prevStyle = opts.prevStyle || (prevSig ? prevSig.split(':')[0] : (world?._repeatGuard?.lastStyle || null));
    const styleChanged = !!(prevStyle && prevStyle !== style);
    const repeatStale = !hunterActive && !!prevSig && prevSig === moveSig;

    const strikerSchools = getStrikerSchools(sDef, modObj);
    const effectiveStrikerMass = sMat.mass * (modPhys.massMult || 1.0);

    const impacts = [];
    const relayHits = [];
    const synergies = [];
    const synergySeen = new Set();

    const normOpts = {
      boosted,
      combo,
      hunterActive,
      orderedRelics: orderedRelics.map((r) => r.id),
      relics: orderedRelics.map((r) => r.id),
      cardMod: modObj?.id || null,
      activeSlot,
      bondLevels,
      comeback,
      isRisky,
      shotsUsed,
      shotsLeft,
      potMao,
      tools
    };

    const activeCards = (world?.cards || []).filter((c) => !c.flipped && !c.removed);
    const targetCards = activeCards.filter((c) => !c.isPlayerRelay);
    const relayCards = activeCards.filter((c) => c.isPlayerRelay);

    if (!valid) {
      const emptyTally = computeBalatroTally({
        sDef, sAwakened, baseChips, modObj, orderedRelics, relayCards,
        hunterActive, activeHandDefs: opts.activeHandDefs || world?.hunter?.handCards || [],
        lineupEntries, activeSlot, bondInfo, lineupCounts, bondLevels,
        combo, sweet: false, flippedCount: 0, flippedAnchorCount: 0, flippedThickCount: 0, curledFlippedCount: 0,
        priedCount: 0, cardCollisions: 0, rimCollisions: 0, returnedRelays: 0,
        reactionSet: new Set(), interruptedIntent: false, hotRimHit: false,
        loneBreak: false, tableCleared: false, oilAffectedCount: 0, wetOrVoltCount: 0,
        thickEnemyCount: 0, baguaOnBoard: false, apeRelayOnBoard: false, guanyuInstantSlash: false,
        styleChanged, shotsUsed, shotsLeft, comeback, isRisky, potMao
      }).tally;

      return {
        valid: false, anchor, pull, dir, power, angle, style,
        magnetSnapped: snapRes.snapped, magnetTarget: snapRes.target,
        impacts, relayHits, striker, sDef, sStage, sStars, awakened: sAwakened, cardStats,
        sweet: false, sweetBand, sweetMult: 1.0, comboMult: emptyTally.comboXMult,
        boosted, comeback, repeatStale, styleChanged, hotRimHit: false,
        synergies, willInterrupt: false, modObj, relics: orderedRelics,
        bondInfo, lineupEntries, activeSlot, lineupCounts,
        tally: emptyTally, estimatedDamage: 0, estimatedFlips: 0, opts: normOpts
      };
    }

    const puddles = world.puddles || [];
    const oilSpots = world.oilSpots || [];
    const isLoneTargetBoard = targetCards.length === 1;
    const baguaOnBoard = relayCards.some((r) => r.cardId === 'h22_bagua' && r.awakened !== false);
    const apeRelayOnBoard = relayCards.some((r) => r.cardId === 'b08_ape');

    // 阵营专属物理特技 1：【三国群雄 ≥2】拱掌进风扇面 +18%（≥3人 +32% 且风尾流更易掀邻卡）
    const sanguoCupFanBoost = (style === 'cup')
      ? (lineupCounts.sanguoCount >= 3 ? 1.32 : lineupCounts.sanguoCount >= 2 ? 1.18 : 1.0)
      : 1.0;

    // 作用扇面与攻击半径（含三国羁绊扩扇、野雀+20%、诸葛亮+40%、赵云七进七出+25%、吕布+35%、猎人态宽幅）
    const reachScale =
      (0.68 + 0.34 * power) *
      sanguoCupFanBoost *
      (strikerSchools.has('wind') ? 1.12 : 1.0) *
      (activeCardId === 'b01_sparrow' && style === 'cup' ? 1.20 : 1.0) *
      (activeCardId === 'h13_zhuge' && style === 'cup' ? 1.40 : 1.0) *
      (activeCardId === 'h27_zhaoyun' && (style === 'slice' || style === 'cup') ? 1.25 : 1.0) *
      (activeCardId === 'h18_lvbu' ? 1.35 : 1.0) *
      (comeback ? 1.14 : 1.0) *
      (hunterActive ? 1.24 : 1.0) *
      (modPhys.reachMult || 1.0);

    const rx = (style === 'cup' ? 64 : style === 'slice' ? 44 : style === 'knuckle' ? 42 : 38) * reachScale;
    const ry = (style === 'cup' ? 64 : style === 'slice' ? 148 : style === 'knuckle' ? 46 : 164) * reachScale;
    const offset = style === 'slice' ? ry * 0.65 : style === 'throw' ? ry * 0.72 : style === 'cup' ? 16 : 8;

    // 阵营专属物理特技 3：【铁血军魂 ≥2】扣角撬厚卡额外 +6°
    const junhunThickPryBonus = lineupCounts.junhunCount >= 2 ? 6 : 0;
    const toolPryBonus = (tools?.magnetWrench ? 5 : 0) + (activeCardId === 'b02_turtle' ? 6 : 0);
    const toolFilmSliceMult = tools?.voltCutter ? 1.35 : 1.0;
    const relicPryBonus = (modPhys.pryBonus || 0) + toolPryBonus + (boosted ? 6 : 0);
    const relicPushMult = (hasRelic('j01_marble') ? 1.22 : 1.0) * (activeCardId === 'h19_chitu' ? 1.30 : 1.0);

    // 物理破防力矩微阶梯
    const tierPhysForce = 1.0 + clamp((baseChips - 20) / 630, 0, 1) * 0.28;

    const canIgniteOil = strikerSchools.has('fire') || !!modPhys.igniteOil || activeCardId === 'b05_fox' || activeCardId === 'h21_fenghuo' || activeCardId === 'h29_mulan';
    const canConductVolt = strikerSchools.has('volt') || !!modPhys.conductVolt || activeCardId === 'b03_frog' || activeCardId === 'b06_hawk' || activeCardId === 'h25_yangjian' || activeCardId === 'h30_qinqiong';
    const isIronStriker = strikerSchools.has('iron') || modObj?.id === 'iron_plate' || !!modPhys.impactMult;

    const bajiaoMult = activeCardId === 'h20_bajiao' ? 2.0 : 1.0;
    const yangjianAllThunder = activeCardId === 'h25_yangjian';
    const qinqiongHeavyVolt = activeCardId === 'h30_qinqiong' && (style === 'knuckle' || style === 'throw');
    const wukongIgnoreImpedance = activeCardId === 'h23_wukong';
    const xiangyuIgnoreHeavy = activeCardId === 'h17_xiangyu';
    const yuefeiIgnoreGuard = activeCardId === 'h32_yuefei'; // 岳飞主拍：无视一切护卫叠压
    const mulanSwitchBoost = activeCardId === 'h29_mulan' && (styleChanged || hunterActive);

    const gapWindThreshold = Math.max(
      6,
      13 - (modPhys.gapThresholdDrop || modPhys.gapThresholdDropDeg || 0) - (comeback ? 3 : 0) - (lineupCounts.sanguoCount >= 3 ? 2 : 0)
    );
    let guanyuInstantSlashUsed = false;
    let oilAffectedCount = 0;
    let wetOrVoltCount = 0;
    let hotRimHit = hotRimActive && Math.hypot(anchor.x, anchor.y) >= HOT_RIM_INNER_R - 8;

    for (const c of targetCards) {
      const rxp = c.x - anchor.x;
      const ryp = c.y - anchor.y;
      const forward = rxp * dir.x + ryp * dir.y;
      const side = ryp * dir.x - rxp * dir.y;
      const dCenter = Math.hypot(rxp, ryp);

      const ca = Math.cos(-c.angle);
      const sa = Math.sin(-c.angle);
      const localAnchorX = (anchor.x - c.x) * ca - (anchor.y - c.y) * sa;
      const localAnchorY = (anchor.x - c.x) * sa + (anchor.y - c.y) * ca;
      const pressedOnBody = !hunterActive && Math.abs(localAnchorX) < c.w * 0.33 && Math.abs(localAnchorY) < c.h * 0.33;

      const u = (forward - offset) / ry;
      const v = side / rx;
      let field = 0;
      if (yangjianAllThunder) {
        field = Math.max(0.45, clamp(1 - (dCenter / (LID_RADIUS * 1.45)), 0.45, 1));
      } else if (style === 'cup') {
        const dRing = Math.hypot(rxp - dir.x * offset * 0.4, ryp - dir.y * offset * 0.4) / (rx * 1.14);
        field = clamp(1 - dRing * dRing, 0, 1);
      } else if (style === 'knuckle') {
        const dPt = dCenter / (rx * 1.42);
        field = clamp(1 - dPt * dPt, 0, 1);
      } else {
        if (forward > -24 && forward < ry * 1.50 && Math.abs(side) < rx * 1.10) {
          field = clamp(1 - v * v * 0.84 - Math.max(0, u * u * 0.30), 0, 1);
        }
      }
      if (field <= 0.04) continue;

      const windVecX = style === 'cup' ? (c.x - anchor.x) / (dCenter || 1) : dir.x;
      const windVecY = style === 'cup' ? (c.y - anchor.y) / (dCenter || 1) : dir.y;

      let bestEntryEdge = 0;
      let bestEntryAlign = -2;
      let bestEntryLift = 0;
      for (let ei = 0; ei < 4; ei++) {
        const eInfo = cardEdgeInfo(c, ei);
        const align = -(eInfo.nx * windVecX + eInfo.ny * windVecY);
        const lift = effectiveEdgeLift(c, ei, activeCards, world.hasRidges !== false) * bajiaoMult;
        const score = align * 0.65 + (clamp(lift, 0, 42) / 40) * 0.58;
        if (score > bestEntryAlign) {
          bestEntryAlign = score;
          bestEntryEdge = ei;
          bestEntryLift = clamp(lift, 0, 42);
        }
      }

      const cardMaxGap = bestGapEdge(c, activeCards, world.hasRidges !== false);
      const usedGap = clamp(
        (style === 'cup' ? Math.max(bestEntryLift, cardMaxGap.lift * bajiaoMult * 0.88) : bestEntryLift) + (modPhys.gapBonus || 0),
        0,
        46
      );

      const onWet = c.wet || inPuddle(c.x, c.y, puddles) || (hasRelic('j04_kettle') && inPuddle(c.x, c.y, world.puddles));
      const onOil = c.oil || inOilSpot(c.x, c.y, oilSpots);
      const willOilSplash = !!modPhys.oilSplash || activeCardId === 'h21_fenghuo' || activeCardId === 'b08_ape';
      const hasOilPresent = onOil || willOilSplash;

      if (onWet || yangjianAllThunder || qinqiongHeavyVolt) wetOrVoltCount++;
      if (hasOilPresent) oilAffectedCount++;

      // 真空吸地与叠压阻抗计算
      // 阵营专属物理特技 4：【华夏诸神 ≥1】神威压制敌阵，全场敌卡初始吸力降低 25%！
      let suction = c.mat.suction * (lineupCounts.godCount >= 1 ? 0.75 : 1.0);
      if (onWet) suction *= 1.12;
      if (isLoneTargetBoard) suction *= 0.50;
      if (style === 'slice') suction *= 0.12;
      if ((canConductVolt && onWet) || yangjianAllThunder || qinqiongHeavyVolt || wukongIgnoreImpedance) suction = 0;

      const buriedCount = targetCards.filter((o) => o !== c && o.stackZ > c.stackZ && dist(o.x, o.y, c.x, c.y) < c.w * 0.72).length;
      let buryDef = 1 + buriedCount * 0.48;
      if (wukongIgnoreImpedance || xiangyuIgnoreHeavy || yuefeiIgnoreGuard) buryDef = 1;
      else if (isIronStriker && (style === 'knuckle' || style === 'throw')) buryDef = 1 + buriedCount * 0.16;

      let poiseTorque = 0;
      let critTag = '';
      let vx = 0, vy = 0, spin = 0;
      let curlDelta = [0, 0, 0, 0];
      let outcome = 'none';
      let reason = '';
      const triggeredForCard = [];

      // 反应 1：风吹翘边
      let trigGapCup = false;
      let gapTorqueMult = 1 + (usedGap / 16) * 0.58;
      if (style === 'cup' && !pressedOnBody && usedGap >= gapWindThreshold) {
        trigGapCup = true;
        gapTorqueMult = clamp(
          2.15 + (usedGap - gapWindThreshold) * 0.045 + (strikerSchools.has('wind') ? 0.25 : 0) + (lineupCounts.sanguoCount >= 3 ? 0.22 : 0),
          2.15,
          3.15
        );
        pushSynergy(synergies, synergySeen, 'gap_cup');
        triggeredForCard.push('gap_cup');
      }

      if (style === 'cup') {
        if (pressedOnBody && dCenter < c.w * 0.35) {
          poiseTorque = 13 * power * field;
          outcome = 'press';
          reason = '正中压平，改瞄翘边外侧灌风';
          curlDelta = [-6, -6, -6, -6];
        } else {
          const sweetRing = dCenter >= c.w * 0.38 && dCenter <= c.w * 1.55 ? 1.18 : 0.94;
          const massResist = (wukongIgnoreImpedance || xiangyuIgnoreHeavy || yuefeiIgnoreGuard) ? 1.0 : Math.pow(c.mat.mass, 0.75);
          const zhaoyunCup = activeCardId === 'h27_zhaoyun' ? 1.28 : 1.0;
          poiseTorque = ((24 + 30 * power) * field * sweetRing * tierPhysForce * gapTorqueMult * zhaoyunCup) / ((1 + suction * 1.75) * buryDef * massResist);
          const pushSpd = (95 + 165 * power) * field * relicPushMult / c.mat.mass;
          vx = windVecX * pushSpd;
          vy = windVecY * pushSpd;
          spin = (side * 0.032) / c.mat.mass;
          curlDelta[bestEntryEdge] = clamp(12 * power * field * c.mat.curlEase + relicPryBonus + (lineupCounts.sanguoCount >= 3 ? 4 : 0), 4, 28);
          if (trigGapCup) critTag = '风吹翘边 +1.5M';
          else if (usedGap >= 10) critTag = `灌风 +${Math.round(usedGap)}°`;
          outcome = 'pry';
          reason = c.mat.id === 'film' && suction > 0.45 ? '膜卡吸地，换斜切/水电破膜' : '吹翘边角';
        }
      } else if (style === 'slice') {
        const isFilm = c.mat.id === 'film';
        const filmMult = (isFilm ? 1.78 * toolFilmSliceMult : 1.05) * (activeCardId === 'b09_wyvern' && isFilm ? 1.35 : 1.0);
        const frogMult = (activeCardId === 'b03_frog' && onWet) ? 1.25 : 1.0;
        const guanyuMult = (activeCardId === 'h14_guanyu' && (sweet || hunterActive)) ? 1.60 : 1.0;
        const zhaoyunSlice = activeCardId === 'h27_zhaoyun' ? 1.32 : 1.0;
        poiseTorque = ((24 + 30 * power) * field * (0.92 + (usedGap / 20) * 0.62) * tierPhysForce * filmMult * guanyuMult * zhaoyunSlice) / ((1 + suction * 0.25) * buryDef);

        const slipBoost = (isFilm ? 1.82 : 1.08) * (onWet ? 1.58 : 1.0) * frogMult * (activeCardId === 'h27_zhaoyun' ? 1.22 : 1.0) * (modPhys.sliceSpeedMult || 1.0);
        const pushSpd = (240 + 295 * power) * field * slipBoost * relicPushMult / Math.sqrt(c.mat.mass);
        vx = dir.x * pushSpd + side * 0.25 * dir.y;
        vy = dir.y * pushSpd - side * 0.25 * dir.x;
        spin = (3.0 + side * 0.045) / c.mat.mass;
        curlDelta[bestEntryEdge] = clamp(13 * power * field * c.mat.curlEase + relicPryBonus, 5, 25);

        if (activeCardId === 'h14_guanyu' && (sweet || hunterActive) && usedGap >= 8 && !guanyuInstantSlashUsed) {
          guanyuInstantSlashUsed = true;
          poiseTorque = Math.max(poiseTorque, c.hp + 25);
          critTag = '拖刀秒斩!';
        } else if (activeCardId === 'h27_zhaoyun') {
          critTag = '龙胆破阵!';
        } else if (isFilm) {
          critTag = '斜切破膜';
        } else if (onWet) {
          critTag = '水洼滑撞';
        }
        outcome = 'slide';
        reason = isFilm || onWet ? '破膜冰壶推滑撞阵' : '贴地斜切推滑';
      } else if (style === 'knuckle') {
        const edgeHit = !pressedOnBody && dCenter <= c.w * 1.15;
        const leverMult = edgeHit ? 1.35 : 0.96;
        const isThickCard = c.mat.id === 'thick';
        const thickBonus = (isThickCard ? 1.25 : 1.0) * (isThickCard && junhunThickPryBonus > 0 ? 1.18 : 1.0);
        const oppEdge = (bestEntryEdge + 2) % 4;
        // 扣角撬厚卡：基础 +18°~+26° 大翘口，【铁血军魂 ≥2】撬厚卡额外 +6°！
        const basePry = (19 + 11 * power) * clamp(field * 1.22, 0.75, 1.15) * leverMult;
        const extraThickPry = isThickCard ? (3 + junhunThickPryBonus) : 0;
        const pryAngle = clamp(basePry + relicPryBonus + extraThickPry, 18, 38);
        curlDelta[oppEdge] = pryAngle;
        curlDelta[bestEntryEdge] = Math.round(pryAngle * 0.45);
        poiseTorque = ((25 + 28 * power) * field * leverMult * thickBonus * tierPhysForce * (0.92 + usedGap / 26)) / ((1 + suction * 0.4) * Math.sqrt(buryDef));
        const pushSpd = (62 + 105 * power) * field * relicPushMult / c.mat.mass;
        vx = windVecX * pushSpd;
        vy = windVecY * pushSpd;
        spin = (side >= 0 ? 1 : -1) * 1.05;
        critTag = `撬 +${Math.round(pryAngle)}°`;
        outcome = 'pry';
        reason = `撬出 +${Math.round(pryAngle)}° 大风口`;
      } else {
        // 飞卡留场重砸
        const throwMass = effectiveStrikerMass * (isIronStriker ? 1.25 : 1.0);
        const directHit = Math.abs(side) < c.w * 0.76;
        poiseTorque = ((26 + 32 * power) * field * (directHit ? 1.34 : 0.84) * Math.sqrt(throwMass) * tierPhysForce * (0.92 + usedGap / 26)) / buryDef;
        const pushSpd = (220 + 295 * power) * field * relicPushMult * Math.sqrt(throwMass) / c.mat.mass;
        vx = dir.x * pushSpd + (c.x - anchor.x) * 0.35;
        vy = dir.y * pushSpd + (c.y - anchor.y) * 0.35;
        spin = (side > 0 ? 1 : -1) * (3.4 + power * 2.5);
        const oppEdge = (bestEntryEdge + 2) % 4;
        curlDelta[bestEntryEdge] = clamp(17 * power * field + relicPryBonus, 8, 30);
        curlDelta[oppEdge] = clamp(13 * power * field + relicPryBonus * 0.6, 6, 24);
        critTag = '飞卡破阵';
        outcome = 'slide';
        reason = '砸散叠阵并留场共鸣';
      }

      // 信物、阵营与神权对物理破防力矩的加成
      if (hasRelic('j09_magnet') && c.mat.id === 'thick') poiseTorque *= 1.40;
      if ((xiangyuIgnoreHeavy || yuefeiIgnoreGuard || activeCardId === 'h26_xingtian' || activeCardId === 'h31_baiqi' || wukongIgnoreImpedance) && c.mat.id === 'thick') {
        poiseTorque *= 1.55;
      }
      if (mulanSwitchBoost) poiseTorque *= 1.35;
      if (isLoneTargetBoard) poiseTorque *= 1.60;
      if (c._vulnerableRecovery > 0) poiseTorque *= 1.45;

      // 反应 4：铁撞连弹
      let trigIronImpact = false;
      if (isIronStriker && (style === 'knuckle' || style === 'throw')) {
        trigIronImpact = true;
        poiseTorque *= 1.42;
        const ironCurlFloor = 16 + (lineupCounts.junhunCount >= 3 ? 6 : 0);
        curlDelta = curlDelta.map((d) => Math.max(d, ironCurlFloor));
        pushSynergy(synergies, synergySeen, 'iron_impact');
        triggeredForCard.push('iron_impact');
        if (!critTag.startsWith('撬')) critTag = '铁撞连弹 +1.5M';
      }

      // 反应 3：雷导水洼（含杨戬紫霄神雷 & 秦琼金锏紫雷震翘）
      let trigWaterVolt = false;
      if ((canConductVolt && onWet) || yangjianAllThunder || qinqiongHeavyVolt) {
        trigWaterVolt = true;
        poiseTorque *= 1.52;
        const voltCurl = modPhys.wetCurlShock || modPhys.wetCurlBonus || (activeCardId === 'b06_hawk' ? 12 : 18);
        curlDelta = curlDelta.map((d) => Math.max(d, voltCurl));
        pushSynergy(synergies, synergySeen, 'water_volt');
        triggeredForCard.push('water_volt');
        critTag = yangjianAllThunder ? '天眼紫雷!' : qinqiongHeavyVolt ? '金锏紫雷!' : '雷导水洼 +1.5M';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }

      // 反应 2：火炸油膜
      let trigOilFire = false;
      if (hasOilPresent && canIgniteOil) {
        trigOilFire = true;
        poiseTorque *= (baguaOnBoard || activeCardId === 'h22_bagua') ? 1.95 : 1.65;
        curlDelta = curlDelta.map((d) => Math.max(d, 22));
        pushSynergy(synergies, synergySeen, 'oil_fire');
        triggeredForCard.push('oil_fire');
        critTag = '火炸油膜 +1.8M';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }

      if (sweet) poiseTorque *= 1.38;
      if (hunterActive) poiseTorque *= 1.35;
      if (boosted) poiseTorque *= 1.45;

      const predEndX = c.x + vx * 0.22;
      const predEndY = c.y + vy * 0.22;
      if (hotRimActive && Math.hypot(predEndX, predEndY) >= HOT_RIM_INNER_R) {
        hotRimHit = true;
      }

      const damage = Math.max(1, Math.round(poiseTorque));
      const willFlip = damage >= c.hp;
      const cardHasIntent = !!(c.intent || (c._intentAnim && c._intentAnim.phase === 'windup'));
      if (willFlip) {
        outcome = 'flip';
        reason = cardHasIntent
          ? '破招打断！(+2.0M)'
          : trigOilFire ? '火炸油膜斩翻'
          : trigWaterVolt ? '雷导水洼斩翻'
          : trigIronImpact ? '铁撞连弹斩翻'
          : trigGapCup ? '风吹翘边斩翻'
          : sweet ? '巧劲斩翻'
          : '物理掀翻！';
      }

      impacts.push({
        card: c,
        field,
        usedGap,
        entryEdge: bestEntryEdge,
        damage,
        poiseDamage: damage,
        critTag,
        willFlip,
        willInterrupt: willFlip && cardHasIntent,
        wasCurled: usedGap >= 8,
        vx, vy, spin,
        curlDelta,
        outcome,
        reason,
        trigOilFire,
        trigWaterVolt,
        trigWaterSlice: style === 'slice' && (onWet || c.mat.id === 'film'),
        trigGapCup,
        trigIronImpact,
        willOilSplash,
        synergies: triggeredForCard
      });
    }

    // 留场接力二段弹射
    let predictedReturnedRelays = (style === 'throw' && relayCards.length >= 2) ? 1 : 0;
    for (const rc of relayCards) {
      const rxp = rc.x - anchor.x;
      const ryp = rc.y - anchor.y;
      const forward = rxp * dir.x + ryp * dir.y;
      const side = ryp * dir.x - rxp * dir.y;
      const hitRelay = style === 'cup'
        ? dist(rc.x, rc.y, anchor.x, anchor.y) < rx * 1.20
        : (forward > -22 && forward < ry * 1.52 && Math.abs(side) < rx * 1.18);
      if (hitRelay && targetCards.length) {
        const nearest = targetCards.slice().sort((a, b) => dist(a.x, a.y, rc.x, rc.y) - dist(b.x, b.y, rc.x, rc.y))[0];
        const relayPoise = Math.round(74 * tierPhysForce * (sweet ? 1.35 : 1.0));
        pushSynergy(synergies, synergySeen, 'iron_impact');
        const nextCount = (rc.relayCount || 0) + 1;
        if (nextCount >= (rc.maxRelayHits || 2)) predictedReturnedRelays += 1;
        relayHits.push({
          from: rc,
          to: nearest,
          dmg: relayPoise,
          willFlip: relayPoise >= nearest.hp,
          willReturn: nextCount >= (rc.maxRelayHits || 2)
        });
      }
    }

    // 汇总预演统计，送入统一《小丑牌》双排连环跳分计算器（100% 同源）！
    const flippedCardSet = new Set();
    let flippedAnchorCount = 0;
    let flippedThickCount = 0;
    let curledFlippedCount = 0;
    let priedCount = 0;
    for (const imp of impacts) {
      if (imp.willFlip) {
        flippedCardSet.add(imp.card);
        if (imp.card.intent || imp.card._intentAnim?.phase === 'windup') flippedAnchorCount++;
        if (imp.card.mat?.id === 'thick') flippedThickCount++;
        if (imp.wasCurled) curledFlippedCount++;
      } else if (imp.outcome === 'pry' || imp.outcome === 'slide') {
        priedCount++;
      }
    }
    for (const rel of relayHits) {
      if (rel.willFlip && !flippedCardSet.has(rel.to)) {
        flippedCardSet.add(rel.to);
        if (rel.to.intent || rel.to._intentAnim?.phase === 'windup') flippedAnchorCount++;
        if (rel.to.mat?.id === 'thick') flippedThickCount++;
      }
    }

    const estFlips = flippedCardSet.size;
    const estCardCollisions = relayHits.length + (style === 'slice' || style === 'throw' ? Math.min(targetCards.length - 1, Math.max(0, impacts.length)) : 0);
    const estRimCollisions = (hotRimHit || (style === 'slice' && impacts.length > 0 && modObj?.id === 'talc_powder')) ? 1 : 0;
    const willInterrupt = impacts.some((x) => x.willInterrupt) || relayHits.some((r) => r.willFlip && !!(r.to.intent || r.to._intentAnim?.phase === 'windup'));
    const tableCleared = targetCards.length > 0 && estFlips >= targetCards.length;
    const loneBreak = isLoneTargetBoard && (impacts.length > 0 || relayHits.length > 0);
    const thickEnemyCount = targetCards.filter((t) => t.mat.id === 'thick').length;

    const { tally, bonusPotMao } = computeBalatroTally({
      sDef,
      sAwakened,
      baseChips,
      modObj,
      orderedRelics,
      relayCards,
      hunterActive,
      activeHandDefs: opts.activeHandDefs || world?.hunter?.handCards || [],
      lineupEntries,
      activeSlot,
      bondInfo,
      lineupCounts,
      bondLevels,
      combo,
      sweet,
      flippedCount: estFlips,
      flippedAnchorCount,
      flippedThickCount,
      curledFlippedCount,
      priedCount,
      cardCollisions: Math.max(0, estCardCollisions),
      rimCollisions: estRimCollisions,
      returnedRelays: predictedReturnedRelays,
      reactionSet: synergySeen,
      interruptedIntent: willInterrupt,
      hotRimHit,
      loneBreak,
      tableCleared,
      oilAffectedCount,
      wetOrVoltCount,
      thickEnemyCount,
      baguaOnBoard,
      apeRelayOnBoard,
      guanyuInstantSlash: guanyuInstantSlashUsed,
      styleChanged,
      shotsUsed,
      shotsLeft,
      comeback,
      isRisky,
      potMao
    });

    return {
      valid,
      anchor,
      pull,
      dir,
      power,
      angle,
      style,
      rx,
      ry,
      offset,
      magnetSnapped: snapRes.snapped,
      magnetTarget: snapRes.target,
      impacts,
      relayHits,
      striker,
      sDef,
      sStage,
      sStars,
      awakened: sAwakened,
      cardStats,
      sweet,
      sweetBand,
      sweetMult: tally.timingXMult,
      comboMult: tally.comboXMult,
      boosted,
      comeback,
      repeatStale,
      styleChanged,
      hotRimHit,
      synergies,
      willInterrupt,
      modObj,
      relics: orderedRelics,
      bondInfo,
      lineupEntries,
      activeSlot,
      lineupCounts,
      tally,
      bonusPotMao,
      estimatedDamage: tally.finalDamage,
      estimatedFlips: estFlips,
      opts: normOpts
    };
  }

  // 缓存原版 hands.webp 透明渐隐手掌切片（零 getImageData，100% 兼容 file:// 双击离线运行）
  const handCache = {};
  function getHandSprite(type) {
    if (handCache[type]) return handCache[type];
    const im = host.V4Cards?.images?.hands;
    if (!im || !im.width || typeof document === 'undefined') return null;
    try {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.floor(im.width / 3));
      cv.height = Math.max(1, im.height);
      const g = cv.getContext('2d');
      g.drawImage(im, cv.width * type, 0, cv.width, cv.height, 0, 0, cv.width, cv.height);
      const fade = g.createLinearGradient(0, cv.height * 0.62, 0, cv.height);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, '#0000');
      g.globalCompositeOperation = 'destination-in';
      g.fillStyle = fade;
      g.fillRect(0, 0, cv.width, cv.height);
      handCache[type] = cv;
      return cv;
    } catch (_) {
      return null;
    }
  }

  /* ==================== 2.5D 物理牌桌与 10 秒猎人时刻主状态机 TableSim ==================== */
  class TableSim {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas || null;
      this.g = (canvas && typeof canvas.getContext === 'function')
        ? canvas.getContext('2d', { alpha: false })
        : null;
      this.callbacks = callbacks;
      this.cards = [];
      this.puddles = [];
      this.oilSpots = [];
      this.hasRidges = true;
      this.maxShots = 5;
      this.shotsUsed = 0;
      this.shotsLeft = 5;
      this.isRisky = false;
      this.autoAdvanceIntent = false;
      this.bossMaxHp = 0;
      this.bossHp = 0;
      this.tools = {};
      this.hotRimActive = false;
      this._initialCardSpecs = [];
      this._initialEnemyMove = null;
      this._waveIndex = 0;
      this._lastRefillMs = 0;
      this._battleEnded = false;
      this._repeatGuard = { lastSig: null, sameCount: 0 };

      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.arcs = [];
      this.pillars = [];
      this.trails = [];
      this.returnBeams = [];
      this.hunterGhosts = [];
      this.screenCracks = [];
      this.floatTexts = [];
      this.mangaSfx = [];
      this.speedLines = null;
      this.headline = null;
      this.comboBadge = null;
      this.flash = null;
      this.strikeAnim = null;
      this.mythGhost = null;

      this.simulating = false;
      this.simTime = 0;
      this.hitStop = 0;
      this.slowMoTimer = 0;
      this.timeScale = 1.0;
      this.shake = 0;
      this.tutorialGuide = null;
      this.shotStats = null;
      this._shotCtx = null;
      this._shockDepth = 0;
      this.preview = null;
      this.floor = null;

      // #10 10 秒猎人时刻实时状态机
      this.hunter = {
        active: false,
        duration: 10.0,
        remainSec: 0,
        cooldown: 0,
        slotIdx: 0,
        drumAngle: 0,
        targetDrumAngle: 0,
        handCards: [],
        combo: 0,
        comboTimer: 0,
        maxCombo: 0,
        slaps: 0,
        totalDamage: 0,
        totalFlips: 0,
        beatAcc: 0,
        beatIdx: 0,
        warnAcc: 0,
        finalCritDone: false,
        cursorX: 0,
        cursorY: 0,
        opts: {},
        onHunterTick: null,
        onHunterEnd: null
      };

      this.resize();
    }

    resize() {
      const w = 390;
      const h = host.V4Size?.H || 844;
      const cy = host.V4Size?.cy || Math.round(h * 0.44 + 10);
      this.W = w;
      this.H = h;
      this.cx = 195;
      this.cy = cy;
      this.dpr = clamp((host.devicePixelRatio || 1.5) * (host.V4Size?.scale || 1), 1.5, 3);
      if (this.canvas) {
        this.canvas.width = Math.round(w * this.dpr);
        this.canvas.height = Math.round(h * this.dpr);
      }
      this._buildFloor();
    }

    _buildFloor() {
      if (typeof document === 'undefined' || !this.canvas) return;
      const floor = document.createElement('canvas');
      floor.width = this.canvas.width;
      floor.height = this.canvas.height;
      const g = floor.getContext('2d', { alpha: false });
      g.scale(this.dpr, this.dpr);
      g.fillStyle = '#09121e';
      g.fillRect(0, 0, 391, this.H + 1);
      const bg = host.V4Cards?.images?.board;
      if (bg && (bg.naturalWidth > 0 || bg.width > 0)) {
        try { g.drawImage(bg, -1, this.cy - 348.5, 392, 697); } catch (_) {}
      }
      const shade = g.createLinearGradient(0, 0, 0, this.H);
      const zero = Math.max(0, this.cy - 348.5) / this.H;
      shade.addColorStop(zero, '#09121e');
      shade.addColorStop(Math.max(zero + 0.01, 68 / this.H), '#09121ec4');
      shade.addColorStop(132 / this.H, '#09121e48');
      shade.addColorStop(180 / this.H, '#09121e00');
      shade.addColorStop(0.65, '#09121e00');
      shade.addColorStop(Math.min(0.88, (this.cy + 346) / this.H), '#09121e');
      g.fillStyle = shade;
      g.fillRect(0, 0, 391, this.H + 1);
      this.floor = floor;
    }

    screenToTable(clientX, clientY) {
      if (!this.canvas || typeof this.canvas.getBoundingClientRect !== 'function') {
        return { x: clientX - this.cx, y: clientY - this.cy };
      }
      const rect = this.canvas.getBoundingClientRect();
      const sx = ((clientX - rect.left) / (rect.width || 390)) * 390;
      const sy = ((clientY - rect.top) / (rect.height || this.H)) * this.H;
      return { x: sx - this.cx, y: sy - this.cy };
    }

    // 下半屏 1.45× 相对位移虚拟拉线辅助转换（供触控层直接调用，拇指全程不挡井盖）
    virtualPadToAim(startTablePt, curTablePt, padScale = 1.45) {
      const s = Number(padScale) || 1.45;
      const anchorX = clamp(startTablePt.x, -LID_RADIUS + 10, LID_RADIUS - 10);
      const anchorY = clamp(startTablePt.y > LID_RADIUS * 0.72 ? 24 : startTablePt.y, -LID_RADIUS + 10, LID_RADIUS - 10);
      const dx = (curTablePt.x - startTablePt.x) * s;
      const dy = (curTablePt.y - startTablePt.y) * s;
      return {
        anchor: { x: anchorX, y: anchorY },
        pull: { x: anchorX + dx, y: anchorY + dy }
      };
    }

    setBossHp(hp, maxHp) {
      if (typeof maxHp === 'number' && maxHp > 0) this.bossMaxHp = maxHp;
      if (typeof hp === 'number') this.bossHp = Math.max(0, hp);
      if (this.bossMaxHp > 0 && this.bossHp <= 0) this._battleEnded = true;
    }

    loadBattle(config) {
      const cfg = config || {};
      const rawSpecs = Array.isArray(cfg.cards) && cfg.cards.length
        ? cfg.cards
        : [
            { cardId: 'b01_sparrow', x: -42, y: -18, curls: [14, 6, 4, 8] },
            { cardId: 'b04_bear', x: 38, y: -24, mat: 'thick', curls: [5, 12, 5, 6] },
            { cardId: 'b03_frog', x: 2, y: 42, mat: 'film', curls: [8, 8, 12, 6] }
          ];
      this._initialCardSpecs = rawSpecs.map((s) => ({ ...s, curls: Array.isArray(s.curls) ? s.curls.slice() : [4, 4, 4, 4] }));
      this._initialEnemyMove = cfg.enemyMove || null;
      this._waveIndex = 0;
      this._battleEnded = false;
      this._repeatGuard = { lastSig: null, lastStyle: null, sameCount: 0 };
      this.lineupEntries = Array.isArray(cfg.lineupEntries) ? cfg.lineupEntries : null;
      this.bondLevels = cfg.bondLevels || null;

      this.cards = this._initialCardSpecs.map((spec, i) => createBoardCard(spec, i));
      this.puddles = (cfg.puddles || []).map((p) => ({ rx: 64, ry: 48, rot: 0, ...p }));
      this.oilSpots = (cfg.oilSpots || []).map((o) => ({ rx: 52, ry: 38, rot: 0, ...o }));
      this.hasRidges = cfg.hasRidges !== false;
      this.maxShots = cfg.maxShots || cfg.shots || 5;
      this.shotsUsed = 0;
      this.shotsLeft = this.maxShots;
      this.isRisky = !!cfg.isRisky;
      this.autoAdvanceIntent = !!cfg.autoAdvanceIntent;
      this.bossMaxHp = Number(cfg.bossMaxHp || cfg.maxHp || 0) || 0;
      this.bossHp = Number(cfg.bossHp ?? this.bossMaxHp) || 0;
      this.tools = cfg.tools || {};
      this.hotRimActive = this.shotsLeft <= 2;

      const initRelics = resolveRelics(cfg.orderedRelics || cfg.relics || []);
      if (initRelics.some((r) => r.id === 'j04_kettle') && this.puddles.length === 0) {
        this.puddles.push({ x: -16, y: 10, rx: 74, ry: 54, rot: 0.16, fromKettle: true });
      }

      this._bindAnchorIntentIfMissing(this._initialEnemyMove);
      this._checkLoneCardVulnerability(false);

      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.arcs = [];
      this.pillars = [];
      this.trails = [];
      this.returnBeams = [];
      this.hunterGhosts = [];
      this.screenCracks = [];
      this.floatTexts = [];
      this.mangaSfx = [];
      this.speedLines = null;
      this.headline = null;
      this.comboBadge = null;
      this.flash = null;
      this.strikeAnim = null;
      this.mythGhost = null;
      this.simulating = false;
      this.hitStop = 0;
      this.slowMoTimer = 0;
      this.timeScale = 1.0;
      this.tutorialGuide = null;
      this.shotStats = null;
      this._shotCtx = null;
      this._shockDepth = 0;
      this.preview = null;
      if (this.hunter.active) {
        this.hunter.active = false;
      }
    }

    loadLevel(level) {
      return this.loadBattle(level);
    }

    _bindAnchorIntentIfMissing(enemyMove) {
      if (!enemyMove) return;
      const alreadyHasIntent = this.cards.some((c) => !c.isPlayerRelay && !c.flipped && !c.removed && c.intent);
      if (alreadyHasIntent) return;
      const targets = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (!targets.length) return;
      const idx = typeof enemyMove === 'object' && Number.isInteger(enemyMove.targetIdx)
        ? clamp(enemyMove.targetIdx, 0, targets.length - 1)
        : targets.reduce((bestI, c, i, arr) => (c.maxHp > arr[bestI].maxHp ? i : bestI), 0);
      targets[idx].intent = normalizeIntent(enemyMove);
    }

    // 清台破阵但 Boss HP > 0 时，爽快补刷下一波带破绽敌卡阵（防 150ms 内重复双刷幂等保护）
    refillFormation(opts = {}) {
      const nowMs = Date.now();
      const liveEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (!opts.force && nowMs - this._lastRefillMs < 150 && liveEnemies.length >= 2) {
        return liveEnemies;
      }
      this._lastRefillMs = nowMs;
      this._waveIndex += 1;

      // 保留己方在场留场桩，清理已翻面的旧敌卡
      const keptRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);
      const baseSpecs = (Array.isArray(opts.cards) && opts.cards.length)
        ? opts.cards
        : (this._initialCardSpecs.length ? this._initialCardSpecs : [
            { cardId: 'b01_sparrow', x: -44, y: -20, curls: [16, 8, 6, 10] },
            { cardId: 'b04_bear', x: 42, y: -18, mat: 'thick', curls: [8, 16, 8, 8] },
            { cardId: 'b03_frog', x: 0, y: 44, mat: 'film', curls: [12, 10, 16, 8] }
          ]);

      const rotShift = (this._waveIndex % 4) * (PI * 0.16);
      const cr = Math.cos(rotShift);
      const sr = Math.sin(rotShift);
      const spawned = baseSpecs.map((spec, idx) => {
        const rx = (Number(spec.x) || 0) * cr - (Number(spec.y) || 0) * sr;
        const ry = (Number(spec.x) || 0) * sr + (Number(spec.y) || 0) * cr;
        const baseCurls = Array.isArray(spec.curls) ? spec.curls : [6, 6, 6, 6];
        // 新补刷的破绽阵自带 +10° ~ +15° 破绽翘角，立刻能爽快连拍！
        const flawEdge = (idx + this._waveIndex) % 4;
        const flawCurls = baseCurls.map((v, ei) => clamp(v + (ei === flawEdge ? 14 : 6), 6, 30));
        const card = createBoardCard({
          ...spec,
          x: clamp(rx, -LID_RADIUS + 42, LID_RADIUS - 42),
          y: clamp(ry, -LID_RADIUS + 42, LID_RADIUS - 42),
          angle: (spec.angle || 0) + (this._waveIndex % 2 === 0 ? 0.12 : -0.12),
          curls: flawCurls
        }, this._waveIndex * 100 + idx + 1);
        card.z = 54 + idx * 14;
        card.vz = -40;
        return card;
      });

      this.cards = [...keptRelays, ...spawned];
      this._bindAnchorIntentIfMissing(this._initialEnemyMove);
      this._checkLoneCardVulnerability(false);

      this.spawnRing(0, 0, 142, '#ffd452', 4.2, 0.36);
      this.spawnDust(0, 0, '#ffe17d', 16, 175);
      this.spawnText(0, -18, '破阵追击 · 新阵露破绽!', '#ffe27a', 16);
      if (host.V4SFX?.clack) host.V4SFX.clack(false, 0.52);
      return spawned;
    }

    // #8 一源二用（3格气救命）：稳盘 +1拍 & 全桌震翘 +10°
    stabilizeBoard(curlAdd = 10) {
      const add = clamp(Number(curlAdd) || 10, 4, 24);
      const targets = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      this.shake = Math.max(this.shake, 9);
      this.spawnFlash('#7effc4', 0.30, 0.28);
      this.spawnRing(0, 0, 158, '#7effc4', 5.2, 0.40);
      for (const c of targets) {
        c.curls = c.curls.map((v) => clamp(v + add, 0, 38));
        c.vz = Math.max(c.vz, 135);
        this.spawnDust(c.x, c.y, '#8affbc', 10, 140);
      }
      this.spawnMangaSfx(`震翘+${add}°!`, 0, -12, 'jade', { scale: 1.0, priority: 6 });
      if (host.V4SFX?.perfectHit) host.V4SFX.perfectHit();
      return targets.length;
    }

    shakeBoardCurls(curlAdd = 10) {
      return this.stabilizeBoard(curlAdd);
    }

    getActiveRelays() {
      return this.cards
        .filter((c) => c.isPlayerRelay && !c.removed)
        .map((c) => ({ uid: c.uid, cardId: c.cardId, x: c.x, y: c.y, relayCount: c.relayCount || 0 }));
    }

    _checkLoneCardVulnerability(showFx = true) {
      const liveEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (liveEnemies.length === 1) {
        const lone = liveEnemies[0];
        if (!lone._loneCurlApplied) {
          lone._loneCurlApplied = true;
          lone.curls = lone.curls.map((v) => clamp(v + 12, 12, 38));
          if (showFx) {
            this.spawnRing(lone.x, lone.y, 68, '#ffdf6b', 3.4, 0.32);
            this.spawnText(lone.x, lone.y - 28, '孤阵破绽 +12° (×1.6)', '#ffe27a', 13.5);
          }
        }
      }
    }

    _returnRelayToHand(rc, reason = '双桩满回手') {
      if (!rc || rc.removed) return false;
      rc.removed = true;
      this.returnBeams.push({
        x1: rc.x,
        y1: rc.y,
        x2: clamp(rc.x * 0.4, -85, 85),
        y2: LID_RADIUS + 46,
        age: 0,
        life: 0.38,
        title: rc.def?.name || '留场卡'
      });
      this.spawnRing(rc.x, rc.y, 64, '#ffd859', 3.6, 0.28);
      this.spawnDust(rc.x, rc.y, '#ffe680', 14, 170);
      this.spawnText(rc.x, rc.y - 22, `${reason} +30底劲!`, '#ffe680', 14);
      if (this.shotStats) {
        this.shotStats.returnedRelays = (this.shotStats.returnedRelays || 0) + 1;
      }
      return true;
    }

    getProgressPct() {
      return getProgressPct(this);
    }

    _recordSynergy(id) {
      if (!this.shotStats) return;
      const def = host.V4Cards?.SYNERGY_MAP?.[id] || FALLBACK_SYNERGIES[id];
      const name = def ? def.name : id;
      if (!this.shotStats.synergyIds.includes(id)) this.shotStats.synergyIds.push(id);
      if (!this.shotStats.synergiesTriggered.includes(name)) this.shotStats.synergiesTriggered.push(name);
    }

    spawnDust(x, y, color, count = 14, speed = 155) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const v = (0.3 + Math.random() * 0.9) * speed;
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: 1.4 + Math.random() * 2.8, color, life: 0.28 + Math.random() * 0.34, age: 0, theta: a });
      }
    }

    spawnSprite(index, x, y, size, life = 0.32) {
      this.fxSprites.push({ index, x, y, size, age: 0, life, rot: Math.random() * TAU });
    }

    spawnRing(x, y, maxR, color, lw = 3.6, life = 0.34) {
      this.rings.push({ x, y, r: 8, maxR, color, lw, age: 0, life });
    }

    spawnArc(x1, y1, x2, y2, color = '#d6a8ff', life = 0.38) {
      const segs = 6;
      const pts = [{ x: x1, y: y1 }];
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jit = (Math.random() - 0.5) * Math.min(24, len * 0.22);
        pts.push({ x: x1 + dx * t + nx * jit, y: y1 + dy * t + ny * jit });
      }
      pts.push({ x: x2, y: y2 });
      this.arcs.push({ pts, color, age: 0, life });
    }

    spawnPillar(x, y, color = '#ff8533', width = 56, height = 160, life = 0.36) {
      this.pillars.push({ x, y, color, width, height, age: 0, life });
    }

    spawnFlash(color = '#ffdf6e', alpha = 0.36, life = 0.26) {
      this.flash = { color, alpha, age: 0, life };
    }

    spawnText(x, y, text, color = '#ffe585', size = 15) {
      this.floatTexts.push({ x, y, text, color, size, age: 0, life: 0.95 });
    }

    triggerHitStop(sec = 0.055) {
      const dur = clamp(Number(sec) || 0.055, 0.04, 0.095);
      this.hitStop = Math.max(this.hitStop, dur);
    }

    _triggerCrackScreenSlowMo(cx, cy) {
      this.triggerHitStop(0.085);
      this.slowMoTimer = 0.34;
      this.timeScale = 0.36;
      this.shake = Math.max(this.shake, 15);
      this.spawnFlash('#fff4d4', 0.52, 0.34);
      this.triggerSpeedLines('#ff2d1f', 1.45, 0.52);
      this.spawnMangaSfx('裂屏终结!!', cx, cy, 'red', { scale: 1.26, life: 1.05, priority: 12 });

      const branches = [];
      const count = 9;
      for (let i = 0; i < count; i++) {
        const baseAng = (i / count) * TAU + (i % 2) * 0.18;
        const pts = [{ x: cx, y: cy }];
        let px = cx, py = cy;
        const segs = 4;
        for (let s = 1; s <= segs; s++) {
          const stepLen = 36 + s * 22;
          const jitter = ((i * 7 + s * 13) % 5 - 2) * 0.12;
          px += Math.cos(baseAng + jitter) * stepLen;
          py += Math.sin(baseAng + jitter) * stepLen;
          pts.push({ x: px, y: py });
        }
        branches.push(pts);
      }
      this.screenCracks.push({ cx, cy, branches, age: 0, life: 0.72 });
    }

    triggerSpeedLines(color = '#ffd452', intensity = 1.0, life = 0.42) {
      const nextInt = clamp(Number(intensity) || 1.0, 0.6, 1.5);
      const nextLife = clamp(Number(life) || 0.42, 0.28, 0.55);
      if (this.speedLines && this.speedLines.age < 0.08 && this.speedLines.intensity > nextInt) {
        return this.speedLines;
      }
      const rayCount = 44;
      const rays = [];
      for (let i = 0; i < rayCount; i++) {
        const baseA = (i / rayCount) * TAU;
        const jitter = Math.sin(i * 12.9898 + 4.1414) * 0.055;
        const frac = Math.abs(Math.sin(i * 78.233 + 1.3));
        const width = (i % 3 === 0 ? 4.4 : i % 2 === 0 ? 2.6 : 1.5) + frac * 3.2;
        const innerOff = (i % 4 === 0 ? -12 : i % 2 === 0 ? 8 : 22) + frac * 18;
        const isInk = i % 3 === 1;
        rays.push({ angle: baseA + jitter, width, innerOff, isInk, isWhite: i % 7 === 0 });
      }
      this.speedLines = {
        age: 0,
        life: nextLife,
        color: color || '#ffd452',
        intensity: nextInt,
        rays
      };
      return this.speedLines;
    }

    spawnMangaSfx(text, x, y, tone = 'gold', opts = {}) {
      const label = String(text || '').trim();
      if (!label) return null;

      const palettes = {
        gold:      { top: '#fff9cc', mid: '#ffd347', bot: '#ff8a1f', burst: '#ffae2b', spark: '#fff4b0', ink: '#120a0d' },
        red:       { top: '#fff3a8', mid: '#ff5c2e', bot: '#c91612', burst: '#ff3b1f', spark: '#ffe078', ink: '#14080b' },
        fire:      { top: '#fff3a8', mid: '#ff5c2e', bot: '#c91612', burst: '#ff3b1f', spark: '#ffe078', ink: '#14080b' },
        clear:     { top: '#fff7b8', mid: '#ff4e26', bot: '#b81010', burst: '#ff361c', spark: '#ffe680', ink: '#14070a' },
        cyan:      { top: '#edffff', mid: '#63f0e5', bot: '#139db8', burst: '#32dfd6', spark: '#d9fffc', ink: '#0a141c' },
        wind:      { top: '#edffff', mid: '#63f0e5', bot: '#139db8', burst: '#32dfd6', spark: '#d9fffc', ink: '#0a141c' },
        interrupt: { top: '#edffff', mid: '#63f0e5', bot: '#139db8', burst: '#32dfd6', spark: '#d9fffc', ink: '#0a141c' },
        jade:      { top: '#f2fff7', mid: '#78ffb8', bot: '#19b86c', burst: '#3be893', spark: '#fff59e', ink: '#0b1912' },
        sweet:     { top: '#f2fff7', mid: '#78ffb8', bot: '#19b86c', burst: '#3be893', spark: '#fff59e', ink: '#0b1912' },
        volt:      { top: '#f7edff', mid: '#c78cff', bot: '#7538eb', burst: '#b16aff', spark: '#8ef6ff', ink: '#120a1e' },
        purple:    { top: '#f7edff', mid: '#c78cff', bot: '#7538eb', burst: '#b16aff', spark: '#8ef6ff', ink: '#120a1e' },
        iron:      { top: '#fff5c7', mid: '#ffbe45', bot: '#d45e12', burst: '#ff9429', spark: '#ffe88a', ink: '#180c08' }
      };
      const palette = palettes[tone] || palettes.gold;
      const scale = clamp(Number(opts.scale) || 1.0, 0.78, 1.32);
      const life = clamp(Number(opts.life) || 0.74, 0.5, 1.15);
      const priority = Number(opts.priority) || 1;

      const baseFontSize = label.length <= 3 ? 33 : label.length <= 5 ? 29 : 25;
      const fontSize = Math.round(baseFontSize * scale);
      const estHalfW = clamp(label.length * fontSize * 0.44 + 30, 56, 126);
      const maxX = Math.max(24, 182 - estHalfW);

      let safeX = clamp(Number(x) || 0, -maxX, maxX);
      let safeY = clamp((Number(y) || 0) - 24, -76, 114);

      for (const prev of this.mangaSfx) {
        if (Math.hypot(prev.x - safeX, prev.y - safeY) < 52) {
          const candUp = safeY - 48;
          const candDown = safeY + 48;
          safeY = candUp >= -76 ? candUp : clamp(candDown, -76, 114);
        }
      }

      if (priority >= 10) {
        this.mangaSfx = this.mangaSfx.filter((m) => m.priority >= 8);
      } else if (this.mangaSfx.length >= 3) {
        this.mangaSfx.sort((a, b) => a.priority - b.priority || b.age - a.age);
        this.mangaSfx.shift();
      }

      const spikes = label.length >= 5 ? 18 : 14;
      const spikeFactors = [];
      const seed = label.charCodeAt(0) * 13 + Math.round(Math.abs(safeX + safeY));
      for (let i = 0; i < spikes * 2; i++) {
        const isOuter = i % 2 === 0;
        const n = Math.abs(Math.sin((i + 1) * 19.19 + seed * 0.37));
        spikeFactors.push(isOuter ? (0.94 + n * 0.34) : (0.52 + n * 0.16));
      }

      const item = {
        text: label,
        x: Number(safeX.toFixed(1)),
        y: Number(safeY.toFixed(1)),
        tone,
        palette,
        fontSize,
        scale,
        tilt: (safeX >= 0 ? -1 : 1) * (0.06 + (seed % 5) * 0.014),
        age: 0,
        life,
        priority,
        spikes,
        spikeFactors,
        seed
      };
      this.mangaSfx.push(item);
      return item;
    }

    _fireShotSfxOnce(key, text, x, y, tone, opts = {}) {
      if (this._shotCtx) {
        if (!this._shotCtx._sfxFired) this._shotCtx._sfxFired = new Set();
        if (this._shotCtx._sfxFired.has(key)) return null;
        this._shotCtx._sfxFired.add(key);
      }
      return this.spawnMangaSfx(text, x, y, tone, opts);
    }

    setTutorialGuide(guide) {
      if (!guide) {
        this.tutorialGuide = null;
        return;
      }
      const norm = typeof guide === 'number' ? { step: guide } : guide;
      const step = Number(norm.step);
      if (step >= 1 && step <= 3) {
        this.tutorialGuide = { ...norm, step };
      } else {
        this.tutorialGuide = null;
      }
    }

    getTutorialTargetPoint() {
      const active = this.cards.filter((c) => !c.flipped && !c.removed);
      const targets = active.filter((c) => !c.isPlayerRelay);
      if (!targets.length) return null;

      let bestCard = targets[0];
      let bestGap = bestGapEdge(bestCard, active, this.hasRidges);
      for (let i = 1; i < targets.length; i++) {
        const gap = bestGapEdge(targets[i], active, this.hasRidges);
        if (gap.lift > bestGap.lift + 0.05) {
          bestCard = targets[i];
          bestGap = gap;
        }
      }

      let chosenIdx = bestGap.idx;
      let info = bestGap.info;
      const outOffset = 16;
      const maxR = LID_RADIUS - 18;

      if (bestGap.lift <= 0.1) {
        let bestScore = -Infinity;
        for (let ei = 0; ei < 4; ei++) {
          const e = cardEdgeInfo(bestCard, ei);
          const cx0 = e.wx + e.nx * outOffset;
          const cy0 = e.wy + e.ny * outOffset;
          const score = -Math.hypot(cx0, cy0);
          if (score > bestScore) {
            bestScore = score;
            chosenIdx = ei;
            info = e;
          }
        }
      }

      let tx = info.wx + info.nx * outOffset;
      let ty = info.wy + info.ny * outOffset;
      const distR = Math.hypot(tx, ty);
      if (distR > maxR) {
        const s = maxR / distR;
        tx *= s;
        ty *= s;
      }

      return {
        x: Number(tx.toFixed(1)),
        y: Number(ty.toFixed(1)),
        cardId: bestCard.cardId,
        edgeIdx: chosenIdx,
        nx: Number(info.nx.toFixed(4)),
        ny: Number(info.ny.toFixed(4)),
        lift: Number(bestGap.lift.toFixed(2))
      };
    }

    _detonateOil(cx, cy, axisAngle, sourceCard = null, scale = 1.0) {
      this._recordSynergy('oil_fire');
      if (this.shotStats) this.shotStats.oilAffectedCount = (this.shotStats.oilAffectedCount || 0) + 1;
      this.triggerHitStop(0.064);
      this.triggerSpeedLines('#ff6a2b', 1.18, 0.43);
      this._fireShotSfxOnce('oil_fire', '轰!!', cx, cy, 'red', { scale: 1.08, priority: 6 });
      this.shake = Math.max(this.shake, 11);
      this.spawnFlash('#ff8838', 0.34, 0.28);
      this.spawnPillar(cx, cy, '#ff7d30', 64 * scale, 185 * scale, 0.4);
      this.spawnRing(cx, cy, 132 * scale, '#ff6e2b', 6.2, 0.42);
      this.spawnRing(cx, cy, 86 * scale, '#fff2ad', 3.8, 0.3);
      this.spawnSprite(0, cx, cy, 205 * scale, 0.4);
      this.spawnDust(cx, cy, '#ff8e3c', 26, 250);
      this.spawnText(cx, cy - 34, '火炸油膜！', '#ffae52', 18);
      if (host.V4SFX) {
        host.V4SFX.slap('cup', 1.22);
        host.V4SFX.vibrate([24, 24, 32]);
      }

      const blastRadius = 126 * scale;
      for (const other of this.cards) {
        if (other === sourceCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const d = dist(cx, cy, other.x, other.y);
        if (d < blastRadius) {
          if (this.shotStats) this.shotStats.oilAffectedCount++;
          const falloff = 1 - (d / blastRadius) * 0.52;
          const nx = (other.x - cx) / (d || 1);
          const ny = (other.y - cy) / (d || 1);
          other.curls = other.curls.map((v) => clamp(v + 22 * falloff, 0, 38));
          other.vx += (nx * 195 * falloff) / Math.sqrt(other.mat.mass);
          other.vy += (ny * 195 * falloff) / Math.sqrt(other.mat.mass);
          other.vz = Math.max(other.vz, 175 * falloff);
          const blastPoise = Math.round(62 * falloff * scale);
          const killed = this.applyDamage(other, blastPoise, Math.atan2(nx, -ny), '油爆', true);
          if (!killed && (other.oil || inOilSpot(other.x, other.y, this.oilSpots)) && !other._oilDetonated && this._shockDepth < 2) {
            other._oilDetonated = true;
            this._shockDepth++;
            this._detonateOil(other.x, other.y, axisAngle, other, 0.86);
            this._shockDepth--;
          }
        }
      }
    }

    _triggerVoltChain(originCard, axisAngle, scale = 1.0) {
      this._recordSynergy('water_volt');
      if (this.shotStats) this.shotStats.wetOrVoltCount = (this.shotStats.wetOrVoltCount || 0) + 1;
      this.triggerHitStop(0.054);
      this.triggerSpeedLines('#cfa0ff', 1.02, 0.40);
      this._fireShotSfxOnce('water_volt', '滋啦!!', originCard.x, originCard.y, 'volt', { priority: 5 });
      this.spawnFlash('#b994ff', 0.24, 0.24);
      this.spawnRing(originCard.x, originCard.y, 118, '#cba3ff', 4.5, 0.34);
      this.spawnSprite(8, originCard.x, originCard.y, 138, 0.34);
      this.spawnDust(originCard.x, originCard.y, '#d6b4ff', 16, 190);
      if (host.V4SFX) host.V4SFX.clack(true, 0.65);

      const activeId = this._shotCtx?.activeCardId || '';
      const extendedRange = activeId === 'h25_yangjian' ? 240 : activeId === 'b09_wyvern' ? 140 : 104;
      for (const other of this.cards) {
        if (other === originCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const otherWet = other.wet || inPuddle(other.x, other.y, this.puddles);
        const nearOrigin = dist(originCard.x, originCard.y, other.x, other.y) <= extendedRange;
        if (otherWet || nearOrigin) {
          if (this.shotStats) this.shotStats.wetOrVoltCount++;
          other.curls = other.curls.map((v) => clamp(v + 18, 0, 38));
          other.vz = Math.max(other.vz, 145);
          this.spawnArc(originCard.x, originCard.y, other.x, other.y, '#d2a8ff', 0.4);
          this.spawnSprite(8, other.x, other.y, 104, 0.32);
          this.applyDamage(other, Math.round(40 * clamp(scale, 0.8, 1.8)), axisAngle, '感电破膜', true);
        }
      }
    }

    _triggerIronShockwave(cx, cy, radius, poiseDmg, curlAdd, excludeCard = null, label = '重震') {
      if (this._shockDepth >= 2) return;
      this._shockDepth++;
      this._recordSynergy('iron_impact');
      // 【铁血军魂 ≥3】重撞震波波及周围邻卡额外 +8°！
      const junhunShockBonus = (this._shotCtx?.lineupCounts?.junhunCount || 0) >= 3 ? 8 : 0;
      const effCurlAdd = curlAdd + junhunShockBonus;
      const effRadius = junhunShockBonus > 0 ? radius * 1.12 : radius;
      this.triggerHitStop(0.052);
      this.triggerSpeedLines('#ffba49', 1.02, 0.40);
      this._fireShotSfxOnce('iron_impact', '咚!! 连弹!!', cx, cy, 'iron', { priority: 5 });
      this.shake = Math.max(this.shake, 9.5);
      this.spawnRing(cx, cy, effRadius, '#ffca44', 5.4, 0.38);
      this.spawnRing(cx, cy, effRadius * 0.62, '#ff8e42', 3.2, 0.28);
      this.spawnDust(cx, cy, '#ffcf5c', 16, 185);
      if (host.V4SFX) host.V4SFX.clack(true, 0.85);

      for (const other of this.cards) {
        if (other === excludeCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const d = dist(cx, cy, other.x, other.y);
        if (d <= effRadius) {
          const falloff = 1 - (d / effRadius) * 0.45;
          const nx = (other.x - cx) / (d || 1);
          const ny = (other.y - cy) / (d || 1);
          other.curls = other.curls.map((v) => clamp(v + effCurlAdd * falloff, 0, 38));
          other.vx += (nx * 118 * falloff) / Math.sqrt(other.mat.mass);
          other.vy += (ny * 118 * falloff) / Math.sqrt(other.mat.mass);
          other.vz = Math.max(other.vz, 120 * falloff);
          this.applyDamage(other, Math.round(poiseDmg * falloff), Math.atan2(nx, -ny), label, true);
        }
      }
      this._shockDepth--;
    }

    // applyDamage 仅扣减单卡归一化 2.5D 刚体破防槽（c.hp），翻面后计入 flippedCount 驱动《小丑牌》跳表乘区！
    applyDamage(c, poiseAmount, axisAngle, tag = '', isChain = false) {
      if (c.flipped || c.removed || c.isPlayerRelay || poiseAmount <= 0) return false;
      const dmg = Math.max(1, Math.round(poiseAmount));
      const wasCurled = bestGapEdge(c, this.cards, this.hasRidges).lift >= 8;
      c.hp = Math.max(0, c.hp - dmg);
      if (this.shotStats) this.shotStats.poiseDamage = (this.shotStats.poiseDamage || 0) + dmg;

      if (tag) {
        this.spawnText(
          c.x + (Math.random() - 0.5) * 14,
          c.y - 22 - (isChain ? 14 : 0),
          c.hp === 0 ? `${tag} · 掀翻!` : tag,
          c.hp === 0 ? '#ffdf6b' : '#ffad66',
          c.hp === 0 ? 16 : 13.5
        );
      }

      if (c.hp <= 0) {
        if (isChain && this.shotStats) this.shotStats.chainFlips++;
        if (wasCurled && this.shotStats) this.shotStats.curledFlippedCount = (this.shotStats.curledFlippedCount || 0) + 1;
        this._launchCard(c, 1.34, axisAngle, true);
        return true;
      }
      return false;
    }

    _finalizeShotStats(stats, ctx) {
      if (!stats || !ctx) return stats;
      const ev = ctx.ev;
      const remainEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed).length;
      const tableCleared = ctx.initialEnemyCount > 0 && remainEnemies === 0;
      const loneBreak = ctx.initialEnemyCount === 1 && (stats.flippedCount > 0 || stats.priedCount > 0);
      const reactionSet = new Set(stats.synergyIds || []);
      const activeRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);
      const baguaOnBoard = activeRelays.some((r) => r.cardId === 'h22_bagua' && r.awakened !== false);
      const apeRelayOnBoard = activeRelays.some((r) => r.cardId === 'b08_ape');

      // 塑料小风车成长更新
      if (ctx.hasRelic('j05_windmill') && stats.flippedCount >= 2) {
        globalWindmillBonus = Math.min(9.6, globalWindmillBonus + 1.2);
      }

      const { tally, bonusPotMao } = computeBalatroTally({
        sDef: ctx.sDef,
        sAwakened: ctx.sAwakened,
        baseChips: ev.tally.baseChips,
        modObj: ctx.modObj,
        orderedRelics: ctx.relics,
        relayCards: activeRelays,
        hunterActive: !!ctx.isHunterSlap,
        activeHandDefs: ctx.activeHandDefs,
        lineupEntries: ctx.lineupEntries,
        activeSlot: ctx.activeSlot,
        bondInfo: ctx.bondInfo,
        lineupCounts: ctx.lineupCounts,
        bondLevels: ctx.bondLevels,
        combo: ev.opts.combo,
        sweet: ev.sweet,
        flippedCount: stats.flippedCount,
        flippedAnchorCount: stats.flippedAnchorCount || 0,
        flippedThickCount: stats.flippedThickCount || 0,
        curledFlippedCount: stats.curledFlippedCount ?? 0,
        priedCount: stats.priedCount,
        cardCollisions: stats.cardCollisions || 0,
        rimCollisions: stats.rimCollisions || 0,
        returnedRelays: stats.returnedRelays || 0,
        reactionSet,
        interruptedIntent: stats.interruptedIntent,
        hotRimHit: !!stats.hotRimHit,
        loneBreak,
        tableCleared,
        oilAffectedCount: Math.max(stats.oilAffectedCount || 0, reactionSet.has('oil_fire') ? 1 : 0),
        wetOrVoltCount: Math.max(stats.wetOrVoltCount || 0, reactionSet.has('water_volt') ? 1 : 0),
        thickEnemyCount: ctx.thickEnemyCount || 0,
        baguaOnBoard,
        apeRelayOnBoard,
        guanyuInstantSlash: !!ctx.guanyuInstantSlash,
        styleChanged: !!ctx.styleChanged,
        shotsUsed: ev.opts.shotsUsed,
        shotsLeft: ev.opts.shotsLeft,
        comeback: ev.comeback,
        isRisky: ev.opts.isRisky,
        potMao: ev.opts.potMao
      });

      stats.tally = tally;
      stats.bondInfo = tally.bondInfo;
      stats.benchSteps = tally.benchSteps;
      stats.relicSteps = tally.relicSteps;
      stats.totalDamage = tally.finalDamage;
      stats.finalDamage = tally.finalDamage;
      stats.mythResonance = tally.mythResonance;
      stats.bonusPotMao = (stats.bonusPotMao || 0) + bonusPotMao;
      stats.tableCleared = tableCleared;
      stats.loneBreak = loneBreak;
      stats.remainEnemies = remainEnemies;

      // 6 格气势获取计算（#4 巧劲 +1.5、#9 破招 +1.5、【楚汉风云≥3】每掀1张+0.25、在席兄弟/信物回气、霍去病/杨戬回气）
      if (ctx.isHunterSlap) {
        stats.qiGain = 0;
      } else {
        let qi = 0;
        if (stats.flippedCount >= 2) qi += 1.8;
        else if (stats.flippedCount === 1) qi += 1.0;
        if (ev.sweet) qi += 1.5;
        if (stats.interruptedIntent) qi += 1.5;
        if (reactionSet.size > 0) qi += 0.5;
        if ((ctx.lineupCounts?.chuhanCount || 0) >= 3 && stats.flippedCount > 0) {
          qi += stats.flippedCount * 0.25;
        }
        if (ctx.activeCardId === 'h15_huo' && stats.flippedCount > 0) qi += stats.flippedCount * 0.5;
        if (ctx.activeCardId === 'h25_yangjian' && (stats.paralyzedCount || 0) > 0) qi += stats.paralyzedCount * 1.0;
        qi += (tally.benchQiBonus || 0) + (tally.relicQiBonus || 0);
        if (qi === 0 && stats.priedCount > 0) qi = 0.5;
        stats.qiGain = Number(clamp(qi, 0, 6).toFixed(2));
      }

      // #3 防复读看破：连续 2 拍同 [style + school] 不涨连
      if (ctx.isHunterSlap) {
        stats.repeatStale = false;
        stats.comboGain = Math.max(1, stats.flippedCount >= 2 ? 2 : 1);
      } else if (stats.repeatStale) {
        stats.comboGain = 0;
      } else if (stats.flippedCount > 0 || stats.interruptedIntent || reactionSet.size > 0) {
        stats.comboGain = stats.flippedCount >= 3 ? 2 : 1;
      } else {
        stats.comboGain = -1; // 断连信号
      }

      if (this.bossMaxHp > 0) {
        this.bossHp = Math.max(0, this.bossHp - tally.finalDamage);
        if (this.bossHp <= 0) this._battleEnded = true;
      }
      stats.progressPct = this.getProgressPct();
      this._checkLoneCardVulnerability(true);
      return stats;
    }

    executeShot(aim, striker, opts = {}) {
      // 防空盘死锁：若开拍前场上已无未翻敌卡且战斗未结束，自动补刷破绽阵
      const preEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (preEnemies.length === 0 && !this._battleEnded) {
        this.refillFormation({ force: true, reason: 'pre_shot_guard' });
      }

      const ev = evaluateShot(this, aim, striker, opts);
      if (!ev.valid) return null;

      const isHunterSlap = !!(opts.hunterActive || this.hunter.active);
      this.preview = null;
      this.simulating = true;
      this.simTime = 0;
      this._shockDepth = 0;
      for (const c of this.cards) {
        c._oilDetonated = false;
        c._curlingBoost = false;
        c._hotRimBounced = false;
      }

      if (!isHunterSlap) {
        this.shotsUsed += 1;
        this.shotsLeft = opts.shotsLeft !== undefined ? Math.max(0, Number(opts.shotsLeft) - 1) : Math.max(0, this.shotsLeft - 1);
        this.hotRimActive = this.shotsLeft <= 2;
      }
      if (opts.tools) this.tools = opts.tools;

      const relics = ev.relics || [];
      const hasRelic = (id) => relics.some((r) => r.id === id);
      const modObj = ev.modObj || null;
      const strikerSchool = normSchool(ev.sDef.school || FALLBACK_CARD_BOND_META[ev.sDef.id]?.school);
      const activeCardId = ev.awakened ? (ev.sDef.id || '') : '';
      const moveSig = `${ev.style}:${strikerSchool}`;
      const repeatStale = !isHunterSlap && this._repeatGuard.lastSig === moveSig;
      if (!isHunterSlap) {
        this._repeatGuard.sameCount = repeatStale ? (this._repeatGuard.sameCount + 1) : 1;
        this._repeatGuard.lastSig = moveSig;
        this._repeatGuard.lastStyle = ev.style;
      }
      if (Array.isArray(opts.lineupEntries)) this.lineupEntries = opts.lineupEntries;
      if (opts.bondLevels) this.bondLevels = opts.bondLevels;

      const liveEnemiesAtStart = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);

      this._shotCtx = {
        ev,
        isHunterSlap,
        sDef: ev.sDef,
        sAwakened: ev.awakened,
        activeCardId,
        sStage: ev.sStage,
        sStars: ev.sStars,
        school: strikerSchool,
        modObj,
        modPhys: modObj?.phys || {},
        relics,
        hasRelic,
        activeHandDefs: opts.activeHandDefs || this.hunter.handCards || [],
        lineupEntries: ev.lineupEntries,
        activeSlot: ev.activeSlot,
        bondInfo: ev.bondInfo,
        lineupCounts: ev.lineupCounts,
        bondLevels: ev.opts.bondLevels,
        styleChanged: ev.styleChanged,
        initialEnemyCount: liveEnemiesAtStart.length,
        thickEnemyCount: liveEnemiesAtStart.filter((c) => c.mat.id === 'thick').length,
        guanyuInstantSlash: ev.impacts.some((x) => x.critTag === '拖刀秒斩!'),
        strikerSchools: getStrikerSchools(ev.sDef, modObj),
        _sfxFired: new Set()
      };

      this.shotStats = {
        flippedCount: 0,
        flippedAnchorCount: 0,
        flippedThickCount: 0,
        curledFlippedCount: 0,
        priedCount: 0,
        collisions: 0,
        cardCollisions: 0,
        rimCollisions: 0,
        returnedRelays: 0,
        chainFlips: 0,
        poiseDamage: 0,
        totalDamage: ev.tally.finalDamage,
        finalDamage: ev.tally.finalDamage,
        tally: ev.tally,
        bondInfo: ev.bondInfo,
        benchSteps: ev.tally.benchSteps,
        relicSteps: ev.tally.relicSteps,
        relayTriggered: false,
        triggeredMyth: !!ev.tally.mythResonance,
        mythResonance: ev.tally.mythResonance,
        usedCard: striker,
        cardStats: ev.cardStats,
        sweet: ev.sweet,
        sweetMult: ev.sweetMult,
        comboMult: ev.comboMult,
        boosted: ev.boosted,
        comeback: ev.comeback,
        repeatStale,
        hotRimHit: ev.hotRimHit,
        isHunterSlap,
        interruptedIntent: false,
        intentTriggered: false,
        synergiesTriggered: [],
        synergyIds: [],
        oilAffectedCount: 0,
        wetOrVoltCount: 0,
        paralyzedCount: 0,
        bonusPotMao: 0,
        progressPct: this.getProgressPct()
      };

      const { anchor, pull, dir, power, angle, style, sDef, sStage, sStars } = ev;
      const sch = getSchoolDef(strikerSchool);
      const spriteIdx = strikerSchool === 'volt' ? 8 : strikerSchool === 'wind' || style === 'slice' ? 4 : strikerSchool === 'fire' ? 0 : 1;

      if (host.V4SFX) {
        host.V4SFX.slap(style, 0.8 + power * 0.55);
        host.V4SFX.vibrate(style === 'knuckle' ? 26 : 16);
      }

      // #3 防复读看破提示
      if (repeatStale) {
        this.spawnText(anchor.x, anchor.y - 44, '看破！换手法/流派涨连招', '#ff9b85', 13.5);
      }

      // #4 完美巧劲命中
      if (ev.sweet) {
        if (host.V4SFX) {
          host.V4SFX.perfectHit();
          host.V4SFX.vibrate([18, 24, 20]);
        }
        this.triggerHitStop(0.048);
        this.triggerSpeedLines('#7effb8', 0.96, 0.38);
        this._fireShotSfxOnce('sweet', '啪!!', anchor.x, anchor.y, 'jade', { priority: 3 });
        this.spawnFlash('#ffe67a', 0.34, 0.26);
        this.spawnRing(anchor.x, anchor.y, 128, '#8affbc', 5.0, 0.36);
        this.spawnText(anchor.x, anchor.y - 30, `巧劲 ×${ev.tally.timingXMult.toFixed(2)}`, '#8affbc', 16);
      }

      // #3 连招升调与徽章
      if (!isHunterSlap && ev.opts.combo >= 2 && (ev.impacts.length > 0 || ev.relayHits.length > 0) && !repeatStale) {
        if (host.V4SFX) host.V4SFX.comboUp(ev.opts.combo);
        this.comboBadge = {
          combo: ev.opts.combo,
          mult: ev.tally.comboXMult,
          age: 0,
          life: 1.05
        };
      }

      // 传世灵宝专属入场规则：芭蕉扇全场翘角翻倍、风火轮铺设爆燃火径、杨戬全桌降下紫霄神雷
      if (activeCardId === 'h20_bajiao') {
        for (const t of liveEnemiesAtStart) {
          t.curls = t.curls.map((v) => clamp(Math.max(v * 2, v + 12), 0, 38));
        }
        this.spawnRing(anchor.x, anchor.y, 165, '#3CE8D5', 5.5, 0.42);
        this.spawnText(0, -34, '芭蕉狂飙 · 全场翘角翻倍!', '#73f5e8', 17);
      } else if (activeCardId === 'h21_fenghuo') {
        const midX = clamp(anchor.x + dir.x * 58, -LID_RADIUS + 40, LID_RADIUS - 40);
        const midY = clamp(anchor.y + dir.y * 58, -LID_RADIUS + 40, LID_RADIUS - 40);
        if (this.oilSpots.length < 4) {
          this.oilSpots.push({ x: midX, y: midY, rx: 64, ry: 42, rot: angle });
        }
        this.trails.push({ x1: anchor.x, y1: anchor.y, x2: midX + dir.x * 46, y2: midY + dir.y * 46, color: '#ff642e', width: 16, age: 0, life: 0.48 });
      } else if (activeCardId === 'h25_yangjian') {
        this.spawnFlash('#cfa0ff', 0.42, 0.32);
        this.spawnMangaSfx('天眼紫雷!!', 0, -18, 'volt', { scale: 1.15, priority: 8 });
        for (const t of liveEnemiesAtStart) {
          t.curls = t.curls.map((v) => clamp(v + 14, 14, 38));
          this.spawnArc(anchor.x, anchor.y - 40, t.x, t.y, '#d7a8ff', 0.44);
          this.shotStats.paralyzedCount++;
        }
        // 哮天犬追扑残卡
        const prey = liveEnemiesAtStart.slice().sort((a, b) => a.hp - b.hp)[0];
        if (prey) {
          this.trails.push({ x1: anchor.x, y1: anchor.y, x2: prey.x, y2: prey.y, color: '#e2c4ff', width: 9, age: 0, life: 0.38 });
          this.applyDamage(prey, 64, angle, '哮天逐猎', true);
        }
      } else if (activeCardId === 'h27_zhaoyun' && (style === 'slice' || style === 'cup')) {
        this.spawnText(anchor.x, anchor.y - 36, '七进七出 · 无损穿透!', '#73f5e8', 15);
      } else if (activeCardId === 'h29_mulan' && (ev.styleChanged || isHunterSlap)) {
        this.spawnText(anchor.x, anchor.y - 36, '易帜奇袭 +4.5倍率!', '#ff925c', 15.5);
      } else if (activeCardId === 'h30_qinqiong' && (style === 'knuckle' || style === 'throw')) {
        this.spawnFlash('#cfa0ff', 0.28, 0.22);
        this.spawnText(anchor.x, anchor.y - 36, '双锏紫雷 · 破甲震翘!', '#d7a8ff', 15.5);
      } else if (activeCardId === 'h32_yuefei') {
        this.spawnText(anchor.x, anchor.y - 36, '撼山易 · 破尽叠压!', '#ffe178', 15.5);
      }

      // 典故共鸣爆发特效
      if (ev.tally.mythResonance) {
        this.shotStats.triggeredMyth = true;
        this.spawnFlash('#ffd24c', 0.36, 0.30);
        this.spawnText(0, -52, `【${ev.tally.mythResonance.name}】×${ev.tally.mythResonance.xMult.toFixed(2)}!`, '#ffe37a', 17);
      }

      this.shake = Math.max(this.shake, style === 'knuckle' ? 7.5 : style === 'cup' ? 5.5 : 4.2);
      this.spawnRing(anchor.x, anchor.y, style === 'cup' ? ev.rx * 1.05 : 64, ev.sweet ? '#8affbc' : STYLES[style].color, 4.2);
      this.spawnSprite(spriteIdx, anchor.x, anchor.y, 130 + 60 * power, 0.3);
      this.spawnDust(anchor.x, anchor.y, sch.color, 18, 175);

      this.strikeAnim = {
        anchor, dir, angle, style, card: sDef, peelStage: sStage,
        pullLen: Math.min(120, Math.max(36, dist(anchor.x, anchor.y, pull.x, pull.y))),
        age: 0, life: isHunterSlap ? 0.20 : 0.28
      };

      // [飞卡·留场] 双留场回手环：最多同时保留 2 张留场桩，第 3 张自动顶回最早旧桩化作金光回手 +30 Chips！
      if (style === 'throw') {
        const flyDist = clamp(118 + power * 118, 86, 216);
        const destX = clamp(anchor.x + dir.x * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const destY = clamp(anchor.y + dir.y * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const existingRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);
        if (existingRelays.length >= 2) {
          this._returnRelayToHand(existingRelays[0], '双桩轮转回手');
        }

        const relayCard = createBoardCard({
          cardId: sDef.id,
          def: sDef,
          peelStage: sStage,
          awakened: ev.awakened,
          stars: sStars,
          modId: modObj?.id || null,
          x: anchor.x - dir.x * 18,
          y: anchor.y - dir.y * 18,
          angle,
          w: 48,
          curls: [9, 6, 9, 6],
          isPlayerRelay: true,
          maxRelayHits: 2
        }, 900 + Math.floor(Math.random() * 9000));
        relayCard.vx = (destX - relayCard.x) * 3.9;
        relayCard.vy = (destY - relayCard.y) * 3.9;
        relayCard.vz = 155;
        relayCard.spin = 7.5;
        this.cards.push(relayCard);
      }

      // 历史名将 / 国运真神法相残影（兼容独立单图 WebP 与矢量水墨大印，零旧宫格依赖！）
      if (ev.awakened && (isDisguisedCardDef(sDef) || ['HR', 'UR', 'MR', 'SSR'].includes(sDef.grade))) {
        this.shotStats.triggeredMyth = true;
        const trueTitle = sDef.trueTitle || sDef.name || '英魂显圣';
        if (isHunterSlap) {
          this.hunterGhosts.push({
            card: sDef,
            title: trueTitle,
            color: sch.color,
            x: clamp(anchor.x, -110, 110),
            y: clamp(anchor.y - 26, -115, 85),
            age: 0,
            life: 0.52
          });
        } else {
          this.mythGhost = {
            card: sDef,
            peelStage: Math.max(1, sStage),
            age: 0,
            life: sDef.grade === 'SSR' ? 0.96 : 0.78,
            color: sDef.grade === 'SSR' ? '#ffd24c' : sch.color,
            title: trueTitle
          };
        }
      }

      // 应用直接命中物理冲量与四大元素反应
      for (const imp of ev.impacts) {
        const c = imp.card;
        if (c.flipped || c.removed) continue;
        for (let i = 0; i < 4; i++) c.curls[i] = clamp(c.curls[i] + imp.curlDelta[i], 0, 38);
        c.vx += imp.vx;
        c.vy += imp.vy;
        c.spin += imp.spin;
        if (imp.willOilSplash) {
          c.oil = true;
          if (this.oilSpots.length < 4 && modObj?.id === 'kerosene_coat') {
            this.oilSpots.push({ x: c.x, y: c.y, rx: 52, ry: 38, rot: angle });
          }
        }

        // #17 井沿缺口斜切双倍角动量绕后
        if (style === 'slice' && isNearRimNotch(c.x, c.y)) {
          c.spin *= 2.0;
          const tangX = -c.y / (Math.hypot(c.x, c.y) || 1);
          const tangY = c.x / (Math.hypot(c.x, c.y) || 1);
          c.vx += tangX * 145;
          c.vy += tangY * 145;
          this.spawnText(c.x, c.y - 32, '缺口绕后 ×2角动量!', '#63f5ea', 13.5);
        }

        if (imp.trigWaterSlice) {
          c._curlingBoost = true;
          c._curlingTrail = 0.75;
          this.spawnDust(c.x, c.y, '#7eeada', 12, 185);
        }

        if (imp.trigGapCup) {
          this._recordSynergy('gap_cup');
          this.triggerHitStop(0.050);
          this.triggerSpeedLines('#6bf2e6', 1.0, 0.40);
          this._fireShotSfxOnce('gap_cup', '呼—掀翻!!', c.x, c.y, 'cyan', { priority: 5 });
          this.spawnSprite(4, c.x, c.y, 175, 0.34);
          const sanguoWindWake = (ev.lineupCounts?.sanguoCount || 0) >= 3;
          const gustRadius = sanguoWindWake ? 132 : 108;
          const gustCurl = (activeCardId === 'b07_wolf' ? 14 : 10) + (sanguoWindWake ? 6 : 0);
          this.spawnRing(c.x, c.y, gustRadius, '#ffdf6b', 4.4, 0.34);
          for (const other of this.cards) {
            if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
            if (dist(c.x, c.y, other.x, other.y) < gustRadius) {
              other.curls = other.curls.map((v) => clamp(v + gustCurl, 0, 38));
            }
          }
        }

        const flipped = this.applyDamage(c, imp.damage, angle, imp.critTag, false);
        if (!flipped) {
          if (imp.outcome === 'press') {
            this.spawnText(c.x, c.y - 34, '正中压平', '#bcc6d4', 12);
          } else if (imp.outcome === 'pry') {
            this.shotStats.priedCount++;
            c.vz = Math.max(c.vz, 130 + 60 * imp.field);
            c.omega = (Math.random() > 0.5 ? 1 : -1) * 2.1;
            c.flipAxis = angle;
          } else if (imp.outcome === 'slide') {
            this.shotStats.priedCount++;
            c.vz = Math.max(c.vz, 62);
          }
        }

        if (imp.trigOilFire && !c._oilDetonated) {
          c._oilDetonated = true;
          this._detonateOil(c.x, c.y, angle, c, activeCardId === 'h22_bagua' ? 1.25 : 1.0);
        }

        if (imp.trigWaterVolt) {
          this._triggerVoltChain(c, angle, 1.15);
        }

        if (imp.trigIronImpact) {
          const shockPoise = activeCardId === 'h17_xiangyu' || activeCardId === 'h26_xingtian' ? 46 : 30;
          this._triggerIronShockwave(c.x, c.y, 106, shockPoise, 14, c, '重震');
        }
      }

      // 留场二段接力弹射（每张留场桩可接力 2 次，满 2 次自动化金光回手 +30 Chips！）
      for (const rel of ev.relayHits) {
        this.shotStats.relayTriggered = true;
        this.shotStats.cardCollisions++;
        this.shotStats.collisions++;
        this._recordSynergy('iron_impact');
        this.triggerHitStop(0.054);
        const from = rel.from;
        const to = rel.to;
        this._fireShotSfxOnce('iron_impact', '咚!! 接力!!', to.x, to.y, 'iron', { priority: 5 });
        const ang = Math.atan2(to.x - from.x, -(to.y - from.y));
        const d = dist(from.x, from.y, to.x, to.y) || 1;
        this.trails.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, color: '#78f5a3', width: 8.5, age: 0, life: 0.42 });
        from.vx = ((to.x - from.x) / d) * 260;
        from.vy = ((to.y - from.y) / d) * 260;
        from.vz = 135;
        from.spin = 9;
        from.relayCount = (from.relayCount || 0) + 1;
        this.spawnRing(to.x, to.y, 96, '#78f5a3', 4.5, 0.34);
        to.curls = to.curls.map((v) => clamp(v + 20, 0, 38));
        this.applyDamage(to, rel.dmg, ang, '留场接力', true);
        if (from.relayCount >= (from.maxRelayHits || 2)) {
          this._returnRelayToHand(from, '接力满回手');
        }
      }

      // 猎人模式下立即结算本掌跳表（确保 220ms 极速连发零丢伤、顶栏大血条逐掌实时跳扣！）
      if (isHunterSlap) {
        this._finalizeShotStats(this.shotStats, this._shotCtx);
      } else {
        // 常态模式下先刷新初版 headline 预览
        const fc = this.shotStats.flippedCount;
        const headLabel = this.shotStats.interruptedIntent ? '破招打断！'
          : ev.tally.mythResonance ? ev.tally.mythResonance.name
          : this.shotStats.synergyIds.includes('oil_fire') ? '火炸油膜！'
          : this.shotStats.synergyIds.includes('water_volt') ? '雷导水洼！'
          : this.shotStats.synergyIds.includes('iron_impact') ? '铁撞连弹！'
          : fc >= 3 ? `一拍 ${fc} 翻！`
          : ev.sweet && fc > 0 ? '巧劲斩翻！'
          : fc === 2 ? '双翻！'
          : fc === 1 ? '掀翻！'
          : this.shotStats.priedCount > 0 ? '撬开风口！'
          : '';
        if (headLabel) {
          this.headline = {
            text: headLabel,
            sub: `${ev.tally.totalChips} 底劲 × ${ev.tally.additiveMult} × ${ev.tally.totalXMult.toFixed(2)}`,
            gold: fc > 0 || ev.sweet || !!ev.tally.mythResonance,
            danger: false,
            age: 0,
            life: 0.88
          };
        }
      }

      return ev;
    }

    _launchCard(c, strength, axisAngle, flipped) {
      if (c.flipped) return;
      c.flipped = !!flipped;
      c.flipAxis = axisAngle;
      // 被掀飞敌卡获得充足水平动量向后排旋转撞击扫射！
      const pushDirX = Math.sin(axisAngle);
      const pushDirY = -Math.cos(axisAngle);
      c.vx = c.vx * 0.85 + pushDirX * 210 / Math.sqrt(c.mat.mass);
      c.vy = c.vy * 0.85 + pushDirY * 210 / Math.sqrt(c.mat.mass);
      c.vz = clamp(245 + strength * 170, 220, 520) / Math.sqrt(c.mat.mass);
      const flightTime = (2 * c.vz) / GRAVITY;
      c.omega = (flipped ? PI * 1.08 : 1.6) / Math.max(0.22, flightTime);
      c.roll = 0;

      if (flipped && this.shotStats) {
        this.shotStats.flippedCount++;
        if (c.mat?.id === 'thick') {
          this.shotStats.flippedThickCount = (this.shotStats.flippedThickCount || 0) + 1;
        }
        if (host.V4SFX) host.V4SFX.flip(this.shotStats.flippedCount);
        this.spawnDust(c.x, c.y, '#ffe178', 14, 175);
        this.spawnSprite(1, c.x, c.y, 108, 0.28);

        // #9 提前掀翻阵眼卡（或 0.6s 前摇蓄力中打断）→ 破招打断（+2.0 Mult & +1.5 气势）！
        const hadIntent = !!(c.intent || (c._intentAnim && c._intentAnim.phase === 'windup'));
        if (hadIntent) {
          c.intent = null;
          c._intentAnim = null;
          this.shotStats.flippedAnchorCount = (this.shotStats.flippedAnchorCount || 0) + 1;
          this.shotStats.interruptedIntent = true;
          this.triggerHitStop(0.072);
          this.triggerSpeedLines('#5ff5e6', 1.22, 0.44);
          this._fireShotSfxOnce('interrupt', '破招!!', c.x, c.y, 'cyan', { scale: 1.1, priority: 8 });
          if (host.V4SFX) {
            host.V4SFX.interrupt();
            host.V4SFX.vibrate([24, 34, 30]);
          }
          this.spawnFlash('#7eeada', 0.34, 0.28);
          this.spawnRing(c.x, c.y, 134, '#7eeada', 5.2, 0.38);
          this.spawnText(c.x, c.y - 38, '破招打断! +2.0倍率', '#7eeada', 18);
        }

        const ctx = this._shotCtx;
        const activeId = ctx?.activeCardId || '';

        // 重甲铁熊招牌：撞翻敌卡顺带震翘邻卡 +10°
        if (activeId === 'b04_bear') {
          for (const other of this.cards) {
            if (other !== c && !other.flipped && !other.isPlayerRelay && !other.removed && dist(c.x, c.y, other.x, other.y) < 120) {
              other.curls = other.curls.map((v) => clamp(v + 10, 0, 38));
            }
          }
        }

        // 齐天大圣·孙悟空【法天象地·身外身】：每掀翻 1 张卡分化金毫幻影自动追砸邻卡！
        if (activeId === 'h23_wukong' && this._shockDepth < 2) {
          const nextTarget = this.cards
            .filter((o) => o !== c && !o.flipped && !o.removed && !o.isPlayerRelay)
            .sort((a, b) => dist(a.x, a.y, c.x, c.y) - dist(b.x, b.y, c.x, c.y))[0];
          if (nextTarget) {
            this._shockDepth++;
            this.trails.push({ x1: c.x, y1: c.y, x2: nextTarget.x, y2: nextTarget.y, color: '#ffd954', width: 10, age: 0, life: 0.38 });
            this.spawnPillar(nextTarget.x, nextTarget.y, '#ffbe30', 44, 135, 0.32);
            this.applyDamage(nextTarget, 72, axisAngle, '金毫分身!', true);
            this._shockDepth--;
          }
        }

        const remainLiveTargets = this.cards.filter((t) => !t.flipped && !t.removed && !t.isPlayerRelay).length;
        if (remainLiveTargets === 0) {
          this.triggerHitStop(0.080);
          this.triggerSpeedLines('#ff4b2b', 1.36, 0.46);
          this._fireShotSfxOnce('table_clear', '清台破阵!!', 0, -14, 'red', { scale: 1.16, life: 0.92, priority: 10 });
          this.shake = Math.max(this.shake, 12);
          this.spawnFlash('#ff7638', 0.38, 0.32);
        }

        // 掀翻气浪尾流扰动后排（【三国群雄 ≥3】风尾流范围扩宽且掀邻卡更容易！）
        const isFire = ctx?.strikerSchools?.has('fire');
        const sanguoWakeBoost = (ctx?.lineupCounts?.sanguoCount || 0) >= 3;
        const wakeRadius = (isFire ? 116 : 94) + (sanguoWakeBoost ? 24 : 0);
        for (const other of this.cards) {
          if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
          const d = dist(c.x, c.y, other.x, other.y);
          if (d < wakeRadius) {
            const wakePower = (1 - d / wakeRadius) * (isFire ? 1.35 : (sanguoWakeBoost ? 1.32 : 0.95));
            other.curls = other.curls.map((v) => clamp(v + (sanguoWakeBoost ? 17 : 12) * wakePower, 0, 38));
            const nx = (other.x - c.x) / (d || 1);
            const ny = (other.y - c.y) / (d || 1);
            other.vx += (nx * 135 * wakePower) / other.mat.mass;
            other.vy += (ny * 135 * wakePower) / other.mat.mass;
            other.vz = Math.max(other.vz, 105 * wakePower);
            const wakePoise = Math.round((isFire ? 42 : (sanguoWakeBoost ? 34 : 22)) * wakePower);
            if (wakePoise >= 8) {
              this.applyDamage(other, wakePoise, Math.atan2(nx, -ny), isFire ? '爆燃尾流' : (sanguoWakeBoost ? '借风尾流' : '气浪尾流'), true);
            }
            if (isFire && (other.oil || inOilSpot(other.x, other.y, this.oilSpots)) && !other._oilDetonated && !other.flipped) {
              other._oilDetonated = true;
              this._detonateOil(other.x, other.y, Math.atan2(nx, -ny), other, 0.92);
            }
          }
        }
      }
    }

    /* ==================== #9 敌方阵眼招式三段式（0.6s前摇 -> 0.1s施放 -> 0.8s反翘+16°硬直破绽） ==================== */
    advanceEnemyIntent() {
      const events = [];
      let triggered = false;
      const liveTargets = this.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
      const intentCards = liveTargets.filter((c) => c.intent && !c._intentAnim);

      for (const anchor of intentCards) {
        anchor.intent.turns -= 1;
        if (anchor.intent.turns > 0) {
          if (host.V4SFX) host.V4SFX.telegraphWarn();
          this.spawnRing(anchor.x, anchor.y, 76, '#ff4938', 3.4, 0.36);
          this.spawnText(
            anchor.x,
            anchor.y - 34,
            anchor.intent.turns === 1 ? '下拍发动！快掀翻破招！' : `蓄势 ${anchor.intent.turns} 拍`,
            '#ff7866',
            13
          );
          events.push({
            cardId: anchor.cardId,
            move: anchor.intent.move,
            name: anchor.intent.name,
            desc: anchor.intent.desc,
            turnsLeft: anchor.intent.turns,
            fired: false
          });
          continue;
        }

        // 启动三段式可视化前摇 -> 快击施放 -> 反翘 +16° 硬直破绽！（热圈激活时敌招提速 20%）
        triggered = true;
        const move = anchor.intent.move;
        const speedUp = this.hotRimActive ? 0.8 : 1.0;
        anchor._intentAnim = {
          phase: 'windup',
          timer: 0,
          windupDur: 0.60 * speedUp,
          castDur: 0.10,
          recoveryDur: 0.80,
          move,
          name: anchor.intent.name,
          desc: anchor.intent.desc
        };
        if (host.V4SFX) host.V4SFX.telegraphWarn();
        this.spawnRing(anchor.x, anchor.y, 110, '#ff3b24', 4.4, 0.55);
        this.spawnText(anchor.x, anchor.y - 38, `⚠ ${anchor.intent.name} 蓄力!`, '#ff6a55', 15);

        anchor.intent.turns = anchor.intent.maxTurns || 2;
        events.push({
          cardId: anchor.cardId,
          move,
          name: anchor.intent.name,
          desc: anchor.intent.desc,
          turnsLeft: anchor.intent.turns,
          fired: true
        });
      }

      if (triggered && this.shotStats) {
        this.shotStats.intentTriggered = true;
      }
      return { triggered, events, progressPct: this.getProgressPct() };
    }

    _executeEnemyCastNow(anchor, anim) {
      if (!anchor || anchor.flipped || anchor.removed) return;
      const liveTargets = this.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
      const move = anim.move;
      if (host.V4SFX) {
        host.V4SFX.slap('knuckle', 1.15);
        host.V4SFX.vibrate([26, 35, 26]);
      }
      this.shake = Math.max(this.shake, 8);
      this.spawnFlash('#ff422e', 0.26, 0.28);
      this.spawnRing(anchor.x, anchor.y, 148, '#ff4938', 5.2, 0.40);
      this.spawnDust(anchor.x, anchor.y, '#ff6452', 18, 175);

      if (move === 'press') {
        for (const t of liveTargets) {
          if (t === anchor) continue;
          t.curls = t.curls.map((v) => Math.max(0, v - 10));
          this.spawnRing(t.x, t.y, 44, '#ff7866', 2.4, 0.28);
        }
        this.spawnText(anchor.x, anchor.y - 32, '压平友阵翘角!', '#ff8c7a', 14.5);
      } else if (move === 'armor') {
        const hardest = liveTargets.slice().sort((a, b) => b.hp - a.hp).slice(0, 2);
        for (const t of hardest) {
          t.hp = Math.min(165, t.hp + 24);
          t.maxHp = Math.max(t.maxHp, t.hp);
          t.displayHp = t.hp;
          this.spawnRing(t.x, t.y, 52, '#ffca44', 3.2, 0.32);
        }
        this.spawnText(anchor.x, anchor.y - 32, '厚甲定力加固!', '#ffdf78', 14.5);
      } else if (move === 'wet') {
        for (const t of liveTargets) t.wet = true;
        if (this.puddles.length < 3) {
          this.puddles.push({ x: anchor.x, y: anchor.y, rx: 70, ry: 50, rot: (Math.random() - 0.5) * 0.5 });
        }
        this.spawnText(anchor.x, anchor.y - 32, '泼水增膜!', '#7ee8ff', 14.5);
      } else if (move === 'oil') {
        for (const t of liveTargets.slice(0, 2)) t.oil = true;
        if (this.oilSpots.length < 3) {
          this.oilSpots.push({ x: anchor.x, y: anchor.y, rx: 58, ry: 42, rot: (Math.random() - 0.5) * 0.6 });
        }
        this.spawnText(anchor.x, anchor.y - 32, '泼洒暗虹油膜!', '#e1a8ff', 14.5);
      } else if (move === 'wind') {
        for (const t of liveTargets) {
          const ang = Math.atan2(t.y, t.x) + 0.34;
          const r = clamp(Math.hypot(t.x, t.y) + 12, 18, LID_RADIUS - 42);
          t.x = Math.cos(ang) * r;
          t.y = Math.sin(ang) * r;
          t.angle += 0.30;
        }
        this.spawnText(anchor.x, anchor.y - 32, '旋风移阵!', '#7eeada', 14.5);
      }
    }

    /* ==================== #10 10 秒猎人时刻引擎（startHunterMode / fireHunterQuickSlap / stopHunterMode） ==================== */
    isHunterActive() {
      return !!this.hunter.active;
    }

    startHunterMode(cfg = {}) {
      const orderedRelics = resolveRelics(cfg.orderedRelics || cfg.relics || []);
      // 带 j12_jiuzhou 镇国九州鼎（或旧版 j12_stopwatch）时延长猎人时刻至 12.0 秒！
      const hasExtendedHunter = orderedRelics.some(
        (r) => r.id === 'j12_jiuzhou' || r.id === 'j12_stopwatch' || (r.effect && r.effect.hunterDurationSec >= 12)
      );
      const duration = Number(cfg.durationSec) > 0
        ? Number(cfg.durationSec)
        : (hasExtendedHunter ? 12.0 : 10.0);

      // v7.0：支持 5 张上阵手牌 (0 -> 1 -> 2 -> 3 -> 4 -> 0 顺时针轮转狂轰！)
      const rawInputHand = (Array.isArray(cfg.handCards) && cfg.handCards.length)
        ? cfg.handCards
        : (Array.isArray(cfg.lineupEntries) && cfg.lineupEntries.length ? cfg.lineupEntries : null);
      const rawHand = rawInputHand
        ? rawInputHand.slice(0, 5)
        : [{ id: 'b01_sparrow', name: '疾风野雀', chips: 20, school: 'wind', mat: 'thin' }];

      const normalizedLineup = Array.isArray(cfg.lineupEntries) && cfg.lineupEntries.length
        ? cfg.lineupEntries.slice(0, 5)
        : rawHand.map((item, idx) => ({
            slotIdx: Number.isInteger(item?.slotIdx) ? item.slotIdx : idx,
            cardId: item?.cardId || item?.id || item?.def?.id || 'b01_sparrow',
            def: item?.def || null,
            awakened: isStrikerAwakened(item, item?.def || item, {}),
            modId: item?.modId ?? item?.entry?.modId ?? null
          }));
      const bondLevels = cfg.bondLevels || this.bondLevels || null;

      if (typeof cfg.bossMaxHp === 'number' && cfg.bossMaxHp > 0) this.bossMaxHp = cfg.bossMaxHp;
      if (typeof cfg.bossHp === 'number') this.bossHp = cfg.bossHp;

      this.hunter = {
        active: true,
        duration,
        remainSec: duration,
        cooldown: 0,
        slotIdx: 0,
        drumAngle: 0,
        targetDrumAngle: 0,
        handCards: rawHand,
        combo: Math.max(1, Number(cfg.combo) || 1),
        comboTimer: 2.0,
        maxCombo: Math.max(1, Number(cfg.combo) || 1),
        slaps: 0,
        totalDamage: 0,
        totalFlips: 0,
        beatAcc: 0,
        beatIdx: 0,
        warnAcc: 0,
        finalCritDone: false,
        cursorX: 0,
        cursorY: 0,
        opts: {
          orderedRelics: orderedRelics.map((r) => r.id),
          lineupEntries: normalizedLineup,
          bondLevels,
          tools: cfg.tools || this.tools || {},
          potMao: cfg.potMao || 0,
          isRisky: cfg.isRisky ?? this.isRisky,
          shotsUsed: cfg.shotsUsed ?? this.shotsUsed,
          shotsLeft: cfg.shotsLeft ?? this.shotsLeft
        },
        onHunterTick: typeof cfg.onHunterTick === 'function' ? cfg.onHunterTick : null,
        onHunterEnd: typeof cfg.onHunterEnd === 'function' ? cfg.onHunterEnd : null
      };

      this.preview = null;
      if (host.V4SFX?.hunterStart) host.V4SFX.hunterStart();
      this.spawnFlash('#ffd042', 0.44, 0.34);
      this.triggerSpeedLines('#ff4b2b', 1.32, 0.48);
      this.spawnRing(0, 0, 170, '#ffd042', 6.4, 0.45);
      this.spawnMangaSfx(`★${Math.round(duration)}秒猎人!!`, 0, -22, 'gold', { scale: 1.18, life: 0.9, priority: 10 });

      const liveEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (liveEnemies.length < 2 && !this._battleEnded) {
        this._spawnHunterTargets(3 - liveEnemies.length);
      }

      if (this.hunter.onHunterTick) {
        this.hunter.onHunterTick(this.hunter.remainSec, this.hunter.combo, this.hunter.slotIdx);
      }
      return this.hunter;
    }

    _spawnHunterTargets(count = 2) {
      const num = clamp(Math.round(count) || 2, 1, 4);
      const templates = this._initialCardSpecs.length
        ? this._initialCardSpecs
        : [
            { cardId: 'b01_sparrow', mat: 'thin' },
            { cardId: 'b03_frog', mat: 'film' },
            { cardId: 'b04_bear', mat: 'thick' }
          ];
      const existing = this.cards.filter((c) => !c.removed && !c.flipped);
      const spawned = [];
      for (let i = 0; i < num; i++) {
        const tpl = templates[(this._waveIndex + i) % templates.length];
        this._waveIndex++;
        let px = 0, py = 0;
        for (let tries = 0; tries < 10; tries++) {
          const ang = ((this._waveIndex * 2.39996) + tries * 0.9) % TAU;
          const rad = 34 + ((this._waveIndex * 37 + tries * 23) % 76);
          const cx = Math.cos(ang) * rad;
          const cy = Math.sin(ang) * rad;
          if (!existing.some((e) => dist(e.x, e.y, cx, cy) < 52)) {
            px = cx; py = cy;
            break;
          }
          px = cx; py = cy;
        }
        const card = createBoardCard({
          ...tpl,
          x: px,
          y: py,
          angle: ((this._waveIndex % 5) - 2) * 0.16,
          curls: [15, 12, 16, 12]
        }, 5000 + this._waveIndex * 10 + i);
        card.z = 48 + i * 12;
        this.cards.push(card);
        existing.push(card);
        spawned.push(card);
        this.spawnRing(px, py, 52, '#ffd866', 2.8, 0.26);
      }
      return spawned;
    }

    fireHunterQuickSlap(targetX = 0, targetY = 0, isSwipe = false, swipeDir = null) {
      if (!this.hunter.active || this._battleEnded) return null;
      if (this.hunter.cooldown > 0.001) return null;

      let tx = 0, ty = 0, swipe = !!isSwipe, sDir = swipeDir;
      if (typeof targetX === 'object' && targetX !== null) {
        tx = Number(targetX.x) || 0;
        ty = Number(targetX.y) || 0;
        swipe = !!targetX.isSwipe;
        sDir = targetX.dir || targetX.swipeDir || null;
      } else {
        tx = Number(targetX) || 0;
        ty = Number(targetY) || 0;
      }

      // 若场上敌卡 <2 自动补靶，绝不空拍
      let liveEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      if (liveEnemies.length < 2 && !this._battleEnded) {
        this._spawnHunterTargets(3 - liveEnemies.length);
        liveEnemies = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed);
      }

      // 220ms 极速冷却
      this.hunter.cooldown = 0.22;

      // 按 0 -> 1 -> 2 -> 3 -> 4 -> 0 顺时针自动轮转 5 张上阵手牌！
      const hand = this.hunter.handCards;
      const chamberCount = Math.max(1, Math.min(5, hand.length));
      const usedSlot = this.hunter.slotIdx % chamberCount;
      const striker = hand[usedSlot];
      this.hunter.slotIdx = (usedSlot + 1) % chamberCount;
      this.hunter.targetDrumAngle += TAU / chamberCount;

      const cardMap = host.V4Cards?.CARD_MAP || {};
      const sDef = striker?.def || (striker?.cardId && cardMap[striker.cardId]) || striker;
      const school = normSchool(sDef?.school);
      const isTreasure = ['h19_chitu', 'h20_bajiao', 'h21_fenghuo', 'h22_bagua'].includes(sDef?.id);
      const activeRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);

      // 找最近目标敌卡辅助智能吸附与手法选择
      const nearest = liveEnemies.slice().sort((a, b) => dist(a.x, a.y, tx, ty) - dist(b.x, b.y, tx, ty))[0] || null;
      let ax = clamp(tx, -LID_RADIUS + 12, LID_RADIUS - 12);
      let ay = clamp(ty, -LID_RADIUS + 12, LID_RADIUS - 12);
      if (nearest && dist(ax, ay, nearest.x, nearest.y) <= 58) {
        const gap = bestGapEdge(nearest, this.cards, this.hasRidges);
        ax = clamp(nearest.x + gap.info.nx * 15, -LID_RADIUS + 12, LID_RADIUS - 12);
        ay = clamp(nearest.y + gap.info.ny * 15, -LID_RADIUS + 12, LID_RADIUS - 12);
      }
      this.hunter.cursorX = ax;
      this.hunter.cursorY = ay;

      // 点按触发拱掌/扣角爆发；短划触发极速斜切/飞卡留场
      let style = 'cup';
      if (swipe) {
        style = (isTreasure && activeRelays.length < 2) ? 'throw' : 'slice';
      } else if (isTreasure && activeRelays.length === 0) {
        style = 'throw';
      } else if (nearest && nearest.mat.id === 'film' && !nearest.wet) {
        style = 'slice';
      } else if ((nearest && nearest.mat.id === 'thick' && bestGapEdge(nearest, this.cards, this.hasRidges).lift < 10) || school === 'iron') {
        style = 'knuckle';
      }

      let dirX = 0, dirY = -1;
      if (sDir && (Math.abs(sDir.x) > 0.01 || Math.abs(sDir.y) > 0.01)) {
        const dl = Math.hypot(sDir.x, sDir.y) || 1;
        dirX = sDir.x / dl; dirY = sDir.y / dl;
      } else if (nearest) {
        const dx0 = nearest.x - ax;
        const dy0 = nearest.y - ay;
        const dl = Math.hypot(dx0, dy0);
        if (dl > 2) { dirX = dx0 / dl; dirY = dy0 / dl; }
      }

      // 2.0s 实时连招槽全速狂飙 + 逐半音升调！
      this.hunter.slaps += 1;
      this.hunter.combo = this.hunter.slaps === 1 ? Math.max(1, this.hunter.combo) : (this.hunter.combo + 1);
      this.hunter.comboTimer = 2.0;
      if (this.hunter.combo > this.hunter.maxCombo) this.hunter.maxCombo = this.hunter.combo;
      if (host.V4SFX?.comboUp) host.V4SFX.comboUp(this.hunter.combo);

      const isFinalWindow = this.hunter.remainSec <= 3.0;
      const aim = {
        anchor: { x: ax, y: ay },
        pull: { x: ax - dirX * 96, y: ay - dirY * 96 },
        dir: { x: dirX, y: dirY },
        style
      };

      const shotOpts = {
        ...this.hunter.opts,
        activeSlot: usedSlot,
        hunterActive: true,
        hunterTimeLeft: this.hunter.remainSec,
        hunterPower: isFinalWindow ? 1.0 : 0.92,
        forceSweet: isFinalWindow,
        disableMagnet: true,
        combo: this.hunter.combo,
        cardMod: striker?.modId ?? striker?.entry?.modId ?? null,
        activeHandDefs: hand
      };

      this.executeShot(aim, striker, shotOpts);
      const stats = this.shotStats;
      if (stats) {
        stats.hunterActive = true;
        stats.hunterSlotIdx = usedSlot;
        stats.hunterNextSlotIdx = this.hunter.slotIdx;
        stats.hunterRemainSec = Number(this.hunter.remainSec.toFixed(2));
        stats.hunterCombo = this.hunter.combo;

        this.hunter.totalDamage += stats.tally.finalDamage;
        this.hunter.totalFlips += stats.flippedCount;

        this.comboBadge = {
          combo: this.hunter.combo,
          mult: stats.tally.comboXMult,
          age: 0,
          life: 0.95
        };

        // 末 3.0s 最后一击或击破 Boss 触发裂屏慢镜暴击！
        if (!this.hunter.finalCritDone && (this.hunter.remainSec <= 1.35 || (this.bossMaxHp > 0 && this.bossHp <= 0))) {
          this.hunter.finalCritDone = true;
          this._triggerCrackScreenSlowMo(ax, ay);
        }

        // 场上未翻敌卡 <2 且 Boss 未死时立即自动补刷 2~3 张破绽靶卡
        const afterLive = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed).length;
        if (afterLive < 2 && !this._battleEnded) {
          this._spawnHunterTargets(3 - afterLive);
        }

        if (this.callbacks.onHunterSlap) this.callbacks.onHunterSlap(stats);
        if (this.callbacks.onShotSettled) this.callbacks.onShotSettled(stats);

        if (this._battleEnded) {
          this.stopHunterMode('boss_defeated');
        }
      }

      return stats;
    }

    stopHunterMode(reason = 'timeout') {
      if (!this.hunter.active) return null;
      this.hunter.active = false;
      this.timeScale = 1.0;
      this.slowMoTimer = 0;
      const summary = {
        slaps: this.hunter.slaps,
        totalDamage: this.hunter.totalDamage,
        totalFlips: this.hunter.totalFlips,
        maxCombo: this.hunter.maxCombo,
        duration: this.hunter.duration,
        reason
      };
      const endCb = this.hunter.onHunterEnd || this.callbacks.onHunterEnd;
      if (typeof endCb === 'function') endCb(summary);
      return summary;
    }

    /* ==================== 60fps 刚体物理与实时状态机推进 step(dt) ==================== */
    step(dt) {
      const rawDt = Math.min(0.05, Math.max(0, Number(dt) || 0.016));

      // #10 10 秒猎人真实时间倒计时（不受顿帧/慢镜拖慢真实秒表，保证 10.0s 紧凑刺激！）
      if (this.hunter.active) {
        this.hunter.remainSec = Math.max(0, this.hunter.remainSec - rawDt);
        this.hunter.cooldown = Math.max(0, this.hunter.cooldown - rawDt);
        this.hunter.drumAngle = lerp(this.hunter.drumAngle, this.hunter.targetDrumAngle, Math.min(1, rawDt * 18));

        // 2.0s 实时连招掉槽
        if (this.hunter.slaps > 0 && this.hunter.comboTimer > 0) {
          this.hunter.comboTimer = Math.max(0, this.hunter.comboTimer - rawDt);
          if (this.hunter.comboTimer <= 0 && this.hunter.combo > 1) {
            this.hunter.combo = 1;
          }
        }

        // 紧凑猎人鼓点与末 3.0s 红白频闪警报滴答
        if (this.hunter.remainSec <= 3.0 && this.hunter.remainSec > 0) {
          const warnInterval = this.hunter.remainSec <= 1.2 ? 0.28 : 0.48;
          this.hunter.warnAcc += rawDt;
          if (this.hunter.warnAcc >= warnInterval) {
            this.hunter.warnAcc = 0;
            if (host.V4SFX?.hunterWarnTick) host.V4SFX.hunterWarnTick(this.hunter.remainSec);
          }
        } else if (this.hunter.remainSec > 3.0) {
          this.hunter.beatAcc += rawDt;
          if (this.hunter.beatAcc >= 0.45) {
            this.hunter.beatAcc = 0;
            this.hunter.beatIdx++;
            if (host.V4SFX?.hunterBeat) host.V4SFX.hunterBeat(this.hunter.beatIdx);
          }
        }

        const liveCount = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed).length;
        if (liveCount < 2 && !this._battleEnded) {
          this._spawnHunterTargets(3 - liveCount);
        }

        if (this.hunter.onHunterTick) {
          this.hunter.onHunterTick(this.hunter.remainSec, this.hunter.combo, this.hunter.slotIdx);
        }

        if (this.hunter.remainSec <= 0) {
          if (!this.hunter.finalCritDone && this.hunter.slaps > 0) {
            this.hunter.finalCritDone = true;
            this._triggerCrackScreenSlowMo(this.hunter.cursorX, this.hunter.cursorY);
          }
          this.stopHunterMode('timeout');
        }
      }

      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
        if (this.slowMoTimer <= 0) this.timeScale = 1.0;
      }
      const cdt = Math.min(0.033, rawDt) * (this.timeScale || 1.0);

      // Hit-stop 漫画打击顿帧
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - rawDt);
        if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 4);
        if (this.flash) {
          this.flash.age += rawDt * 0.45;
          if (this.flash.age >= this.flash.life) this.flash = null;
        }
        if (this.speedLines) {
          this.speedLines.age += rawDt * 0.35;
          if (this.speedLines.age >= this.speedLines.life) this.speedLines = null;
        }
        for (let i = this.mangaSfx.length - 1; i >= 0; i--) {
          const ms = this.mangaSfx[i];
          ms.age += rawDt * 0.55;
          if (ms.age >= ms.life) this.mangaSfx.splice(i, 1);
        }
        return;
      }

      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 24);

      // 推进 #9 敌方阵眼招式三段式状态机（0.6s 前摇 -> 0.1s 施放 -> 0.8s 反翘+16°硬直）
      for (const c of this.cards) {
        if (c.displayHp > c.hp) c.displayHp = Math.max(c.hp, c.displayHp - cdt * Math.max(90, (c.displayHp - c.hp) * 6));
        if (c._curlingTrail > 0) c._curlingTrail = Math.max(0, c._curlingTrail - cdt);
        if (c._vulnerableRecovery > 0) c._vulnerableRecovery = Math.max(0, c._vulnerableRecovery - cdt);

        // 补牌下落着陆动画（即使非 simulating 态也平滑落桌）
        if (!this.simulating && c.z > 0 && !c.removed) {
          c.vz -= GRAVITY * cdt;
          c.z = Math.max(0, c.z + c.vz * cdt);
          if (c.z === 0) c.vz = 0;
        }

        if (c._intentAnim && !c.flipped && !c.removed) {
          const ia = c._intentAnim;
          ia.timer += rawDt;
          if (ia.phase === 'windup' && ia.timer >= ia.windupDur) {
            ia.phase = 'cast';
            ia.timer = 0;
            this._executeEnemyCastNow(c, ia);
          } else if (ia.phase === 'cast' && ia.timer >= ia.castDur) {
            ia.phase = 'recovery';
            ia.timer = 0;
            // 0.8s 反翘 +16° 硬直大破绽！
            c.curls = c.curls.map((v) => clamp(v + 16, 16, 38));
            c._vulnerableRecovery = ia.recoveryDur;
            this.spawnRing(c.x, c.y, 72, '#73f5e8', 3.4, 0.36);
            this.spawnText(c.x, c.y - 30, '反翘破绽 +16°!', '#73f5e8', 14);
          } else if (ia.phase === 'recovery' && ia.timer >= ia.recoveryDur) {
            c._intentAnim = null;
          }
        }
      }

      if (this.strikeAnim) { this.strikeAnim.age += cdt; if (this.strikeAnim.age >= this.strikeAnim.life) this.strikeAnim = null; }
      if (this.mythGhost) { this.mythGhost.age += cdt; if (this.mythGhost.age >= this.mythGhost.life) this.mythGhost = null; }
      if (this.headline) { this.headline.age += cdt; if (this.headline.age >= this.headline.life) this.headline = null; }
      if (this.comboBadge) { this.comboBadge.age += cdt; if (this.comboBadge.age >= this.comboBadge.life) this.comboBadge = null; }
      if (this.flash) { this.flash.age += cdt; if (this.flash.age >= this.flash.life) this.flash = null; }
      if (this.speedLines) { this.speedLines.age += cdt; if (this.speedLines.age >= this.speedLines.life) this.speedLines = null; }

      for (let i = this.mangaSfx.length - 1; i >= 0; i--) {
        const ms = this.mangaSfx[i]; ms.age += cdt; if (ms.age >= ms.life) this.mangaSfx.splice(i, 1);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i]; p.age += cdt; p.x += p.vx * cdt; p.y += p.vy * cdt; p.vx *= 0.92; p.vy *= 0.92;
        if (p.age >= p.life) this.particles.splice(i, 1);
      }
      for (let i = this.fxSprites.length - 1; i >= 0; i--) {
        const f = this.fxSprites[i]; f.age += cdt; if (f.age >= f.life) this.fxSprites.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.age += cdt; r.r = lerp(8, r.maxR, easeOut(r.age / r.life));
        if (r.age >= r.life) this.rings.splice(i, 1);
      }
      for (let i = this.arcs.length - 1; i >= 0; i--) {
        const a = this.arcs[i]; a.age += cdt; if (a.age >= a.life) this.arcs.splice(i, 1);
      }
      for (let i = this.pillars.length - 1; i >= 0; i--) {
        const pl = this.pillars[i]; pl.age += cdt; if (pl.age >= pl.life) this.pillars.splice(i, 1);
      }
      for (let i = this.trails.length - 1; i >= 0; i--) {
        const tr = this.trails[i]; tr.age += cdt; if (tr.age >= tr.life) this.trails.splice(i, 1);
      }
      for (let i = this.returnBeams.length - 1; i >= 0; i--) {
        const rb = this.returnBeams[i]; rb.age += cdt; if (rb.age >= rb.life) this.returnBeams.splice(i, 1);
      }
      for (let i = this.hunterGhosts.length - 1; i >= 0; i--) {
        const hg = this.hunterGhosts[i]; hg.age += cdt; if (hg.age >= hg.life) this.hunterGhosts.splice(i, 1);
      }
      for (let i = this.screenCracks.length - 1; i >= 0; i--) {
        const sc = this.screenCracks[i]; sc.age += rawDt; if (sc.age >= sc.life) this.screenCracks.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i]; f.age += cdt; f.y -= 28 * cdt;
        if (f.age >= f.life) this.floatTexts.splice(i, 1);
      }

      if (!this.simulating) return;
      this.simTime += cdt;

      const ctx = this._shotCtx;
      const activeId = ctx?.activeCardId || '';
      const hasMarbleJar = ctx?.hasRelic?.('j01_marble');
      const hasMagnet = ctx?.hasRelic?.('j09_magnet');
      const modPhys = ctx?.modPhys || {};
      const losslessRim = !!(modPhys.losslessRim || modPhys.losslessRimBounce) || activeId === 'b10_rhino' || activeId === 'h24_nezha' || activeId === 'h27_zhaoyun';
      const modBounceMult = modPhys.bounceMult || 1.0;
      const modCollMult = modPhys.collisionMult || 1.0;
      const frictionMult = modPhys.frictionMult || 1.0;

      const subSteps = 3;
      const h = cdt / subSteps;
      let anyMoving = false;

      for (let s = 0; s < subSteps; s++) {
        const live = this.cards.filter((c) => !c.removed);
        for (const c of live) {
          const prevX = c.x, prevY = c.y;
          const inAir = c.z > 0.5 || c.vz > 0;
          const onWet = c.wet || inPuddle(c.x, c.y, this.puddles);
          const onOil = c.oil || inOilSpot(c.x, c.y, this.oilSpots);
          let drag = (inAir ? 1.35 : c.mat.friction) * frictionMult;
          if (!inAir) {
            if (c._curlingBoost && (onWet || c.mat.id === 'film')) drag *= 0.20;
            else if (onWet) drag *= 0.35;
            if (onOil) drag *= 0.42;
          }
          const damp = Math.exp(-drag * h);

          c.vx *= damp;
          c.vy *= damp;
          c.spin *= Math.exp(-(inAir ? 1.7 : 5.8) * h);
          c.x += c.vx * h;
          c.y += c.vy * h;
          c.angle += c.spin * h;

          if (s === 0 && c._curlingTrail > 0 && Math.hypot(c.vx, c.vy) > 95) {
            this.trails.push({ x1: prevX, y1: prevY, x2: c.x, y2: c.y, color: '#6df5ff', width: 9.5, age: 0, life: 0.22 });
          }

          if (inAir) {
            c.vz -= GRAVITY * h;
            c.z += c.vz * h;
            c.roll += c.omega * h;
            if (c.z <= 0 && c.vz < 0) {
              c.z = 0;
              if (!c.flipped && Math.abs(c.vz) > 120) {
                c.vz = -c.vz * 0.24;
                c.vx *= 0.62;
                c.vy *= 0.62;
                if (host.V4SFX) host.V4SFX.clack(c.mat.id === 'thick', 0.35);
              } else {
                c.vz = 0;
                c.omega = 0;
                c.roll = c.flipped ? PI : 0;
                if (c.flipped) { c.vx *= 0.45; c.vy *= 0.45; }
                const rLift = terrainRidgeLift(c.x, c.y, this.hasRidges);
                if (!c.flipped && rLift > 4) c.curls[0] = clamp(c.curls[0] + rLift * 0.6, 0, 38);
              }
            }
          } else {
            c.roll = lerp(c.roll, c.flipped ? PI : 0, 0.28);
          }

          // #12 末 2 拍外圈 42px 灼热高压圈触发判定：滑入热环反弹速度 ×1.5 且 +3.0 Mult！
          const r = Math.hypot(c.x, c.y);
          if (this.hotRimActive && r >= HOT_RIM_INNER_R && Math.hypot(c.vx, c.vy) > 65 && !c._hotRimBounced) {
            c._hotRimBounced = true;
            if (this.shotStats) this.shotStats.hotRimHit = true;
            this.spawnDust(c.x, c.y, '#ff5930', 8, 130);
          }

          const maxR = LID_RADIUS - c.w * 0.48;
          if (r > maxR) {
            const nx = c.x / r, ny = c.y / r;
            c.x = nx * maxR;
            c.y = ny * maxR;
            const vn = c.vx * nx + c.vy * ny;
            if (vn > 0) {
              const hotBoost = this.hotRimActive ? 1.50 : 1.0;
              const baseBounce = losslessRim ? 1.02 : (normSchool(c.def?.school) === 'iron' ? 1.05 : 0.76);
              const bounce = Math.min(1.65, baseBounce * modBounceMult * hotBoost);
              c.vx -= (1 + bounce) * vn * nx;
              c.vy -= (1 + bounce) * vn * ny;
              const notchMult = isNearRimNotch(c.x, c.y) ? 2.0 : 1.0;
              c.spin += (ny * c.vx - nx * c.vy) * 0.016 * notchMult;

              if (vn > 68) {
                if (this.shotStats) {
                  this.shotStats.rimCollisions = (this.shotStats.rimCollisions || 0) + 1;
                  this.shotStats.collisions++;
                  if (this.hotRimActive) this.shotStats.hotRimHit = true;
                }
                if (host.V4SFX) host.V4SFX.clack(true, clamp(vn / 240, 0.3, 0.85));
                this.spawnDust(c.x + nx * 16, c.y + ny * 16, this.hotRimActive ? '#ff552e' : '#ffd27a', 9, 120);
                c.curls = c.curls.map((v) => clamp(v + vn * 0.08, 0, 38));
                if (!c.flipped && !c.isPlayerRelay) {
                  const bankPoise = Math.round(vn * 0.24 * (hasMarbleJar ? 1.5 : 1.0) * hotBoost);
                  this.applyDamage(c, bankPoise, Math.atan2(-nx, ny), this.hotRimActive ? '灼热反弹×1.5' : '撞沿', true);
                }
              }
            }
          }
          if (Math.hypot(c.vx, c.vy) > 22 || c.z > 0.6 || Math.abs(c.vz) > 20) anyMoving = true;
        }

        // 卡撞卡物理动量传递（含被掀飞的旋转敌卡继续撞击后排 & 78% 动量穿透保留！）
        for (let i = 0; i < live.length; i++) {
          const a = live[i];
          for (let j = i + 1; j < live.length; j++) {
            const b = live[j];
            if (a.flipped && b.flipped) continue;
            if (Math.abs(a.z - b.z) > 34) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = (a.w + b.w) * 0.48;
            if (d < minD && d > 0.01) {
              const nx = dx / d, ny = dy / d;
              const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (Math.abs(rel) < 22 && a.stackZ !== b.stackZ) continue;
              if (rel < -16) {
                const impactSpd = -rel;
                const preAvx = a.vx, preAvy = a.vy;
                const preBvx = b.vx, preBvy = b.vy;
                const invA = 1 / a.mat.mass, invB = 1 / b.mat.mass;
                const boost =
                  (ctx?.school === 'iron' ? 1.32 : 1.0) *
                  modCollMult *
                  (hasMarbleJar ? 1.48 : 1.0) *
                  (hasMagnet ? 1.25 : 1.0) *
                  ((a._curlingBoost || b._curlingBoost) ? 1.38 : 1.0);
                const jImp = (-(1 + Math.min(1.1, 0.74 * modBounceMult)) * rel * Math.min(1.85, boost)) / (invA + invB);
                a.vx -= jImp * invA * nx; a.vy -= jImp * invA * ny;
                b.vx += jImp * invB * nx; b.vy += jImp * invB * ny;
                a.spin -= 1.9; b.spin += 1.9;
                const sep = (minD - d) * 0.36;
                a.x -= nx * sep * (invA / (invA + invB)); a.y -= ny * sep * (invA / (invA + invB));
                b.x += nx * sep * (invB / (invA + invB)); b.y += ny * sep * (invB / (invA + invB));

                if (impactSpd > 60) {
                  if (this.shotStats) {
                    this.shotStats.cardCollisions = (this.shotStats.cardCollisions || 0) + 1;
                    this.shotStats.collisions++;
                  }
                  const midX = (a.x + b.x) * 0.5;
                  const midY = (a.y + b.y) * 0.5;
                  const heavyCollision = a.mat.id === 'thick' || b.mat.id === 'thick' || ctx?.school === 'iron';
                  if (host.V4SFX) host.V4SFX.clack(heavyCollision, clamp(impactSpd / 250, 0.3, 0.85));
                  this.spawnDust(midX, midY, (a._curlingBoost || b._curlingBoost) ? '#7eeada' : '#fff0b3', 10, 145);

                  const isFullPenetrate = activeId === 'h15_huo' || activeId === 'h24_nezha' ||
                    (activeId === 'h27_zhaoyun' && (ctx?.ev?.style === 'slice' || ctx?.ev?.style === 'cup'));
                  // 【楚汉风云 ≥2】穿透动量保留升至 88%！（赵云斜切/拱掌、霍去病、哪吒 100% 无损穿透）
                  const penetrationKeep = isFullPenetrate
                    ? 1.0
                    : ((ctx?.lineupCounts?.chuhanCount || 0) >= 2 ? 0.88 : 0.78);
                  for (const [target, hitter, preHvx, preHvy] of [[a, b, preBvx, preBvy], [b, a, preAvx, preAvy]]) {
                    if (target.isPlayerRelay || target.flipped) continue;
                    target.curls = target.curls.map((v) => clamp(v + impactSpd * 0.09, 0, 38));
                    const hitPoise = Math.round(impactSpd * 0.28 * Math.sqrt(hitter.mat.mass) * boost);
                    const tag = hitter.flipped ? '飞旋连撞' : (a._curlingBoost || b._curlingBoost) ? '破膜滑撞' : heavyCollision ? '重撞' : '撞击';
                    const killed = this.applyDamage(target, hitPoise, Math.atan2(nx, -ny), tag, true);
                    if (killed) {
                      // 动量穿透铁律：撞翻敌卡保留 78%（霍去病/哪吒 100%）动量继续扫射后排！
                      hitter.vx = preHvx * penetrationKeep;
                      hitter.vy = preHvy * penetrationKeep;
                    } else {
                      target.vz = Math.max(target.vz, 95);
                    }
                  }

                  // 哪吒【三头六臂·红莲业火】：每次撞击自动溅射二段业火连环殉爆！
                  if (activeId === 'h24_nezha' && !a._oilDetonated && !b._oilDetonated && this._shockDepth < 2) {
                    a._oilDetonated = true;
                    this._detonateOil(midX, midY, Math.atan2(nx, -ny), null, 0.82);
                  }

                  // 高速摩擦碰撞引爆煤油膜
                  const oilTouch = a.oil || b.oil || inOilSpot(midX, midY, this.oilSpots);
                  if (oilTouch && impactSpd > 105 && !a._oilDetonated && !b._oilDetonated) {
                    a._oilDetonated = true;
                    b._oilDetonated = true;
                    this._detonateOil(midX, midY, Math.atan2(nx, -ny), null, 0.94);
                  }

                  if (heavyCollision && impactSpd > 98 && this._shockDepth < 1) {
                    this._triggerIronShockwave(midX, midY, 90, 26, 11, null, '连弹');
                  }
                }
              }
            }
          }
        }
      }

      if ((!anyMoving && this.simTime > 0.44) || this.simTime > 1.48) {
        this.simulating = false;
        for (const c of this.cards) {
          c.vx = 0; c.vy = 0; c.vz = 0; c.z = 0; c.spin = 0; c.omega = 0;
          c._curlingBoost = false;
          if (c.flipped) c.removed = true;
        }

        // 猎人模式的单掌跳表已在 fireHunterQuickSlap 即时回调过，此处绝不重复二次结算
        if (ctx && ctx.isHunterSlap) {
          this._checkLoneCardVulnerability(true);
          return;
        }

        if (this.autoAdvanceIntent && this.cards.some((c) => !c.flipped && !c.removed && !c.isPlayerRelay)) {
          this.advanceEnemyIntent();
        }

        const settledStats = this._finalizeShotStats(this.shotStats, ctx);
        if (settledStats && this.headline) {
          this.headline.sub = `${settledStats.tally.totalChips} × ${settledStats.tally.additiveMult} × ${settledStats.tally.totalXMult.toFixed(2)} = ${settledStats.tally.finalDamage}`;
        }

        if (this.callbacks.onShotSettled) {
          this.callbacks.onShotSettled(settledStats);
        }

        // 若一掌清台但对手头顶总气血 Boss HP > 0 且 UI 未立刻补阵，自动补刷下一波破绽敌卡阵！
        if (settledStats?.tableCleared && !this._battleEnded && this.bossMaxHp > 0 && this.bossHp > 0) {
          const remainNow = this.cards.filter((c) => !c.isPlayerRelay && !c.flipped && !c.removed).length;
          if (remainNow === 0) {
            this.refillFormation({ reason: 'auto_pursuit_refill' });
          }
        }
      }
    }

    /* ==================== 60fps 2.5D 画布渲染（含灼热高压圈、金色进风扇形弧、四色猎人轮转弹鼓、裂屏慢镜） ==================== */
    draw(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
      const g = this.g;
      if (!g) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.floor) g.drawImage(this.floor, 0, 0);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      g.save();
      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.translate(this.cx + sx, this.cy + sy);

      // 0. #12 铸铁井沿外圈 42px 灼热高压圈（绝不缩小井盖半径！）& #17 双绕后缺口标记
      this._drawRimFeatures(g, now);

      // 1. 导电浅水洼
      for (const p of this.puddles) {
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot || 0);
        g.beginPath();
        g.ellipse(0, 0, p.rx, p.ry, 0, 0, TAU);
        const pg = g.createRadialGradient(-p.rx * 0.2, -p.ry * 0.2, 6, 0, 0, p.rx);
        pg.addColorStop(0, 'rgba(155, 240, 255, 0.36)');
        pg.addColorStop(0.7, 'rgba(55, 160, 210, 0.25)');
        pg.addColorStop(1, 'rgba(30, 95, 145, 0.04)');
        g.fillStyle = pg;
        g.fill();
        g.strokeStyle = 'rgba(195, 248, 255, 0.42)';
        g.lineWidth = 1.2;
        g.stroke();
        const rip = 0.72 + 0.14 * Math.sin(now * 0.0032 + p.x);
        g.beginPath();
        g.ellipse(-p.rx * 0.15, -p.ry * 0.12, p.rx * 0.42 * rip, p.ry * 0.26 * rip, -0.2, 0, TAU);
        g.strokeStyle = 'rgba(215, 252, 255, 0.22)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }

      // 2. 暗虹煤油斑
      for (const o of this.oilSpots) {
        g.save();
        g.translate(o.x, o.y);
        g.rotate(o.rot || 0);
        g.beginPath();
        g.ellipse(0, 0, o.rx, o.ry, 0, 0, TAU);
        const og = g.createRadialGradient(-o.rx * 0.18, -o.ry * 0.18, 4, 0, 0, o.rx);
        og.addColorStop(0, 'rgba(26, 20, 42, 0.66)');
        og.addColorStop(0.55, 'rgba(22, 16, 36, 0.46)');
        og.addColorStop(1, 'rgba(14, 10, 24, 0.05)');
        g.fillStyle = og;
        g.fill();
        g.save();
        g.clip();
        const drift = Math.sin(now * 0.0018 + o.x * 0.05) * o.rx * 0.25;
        const irid = g.createLinearGradient(-o.rx + drift, -o.ry, o.rx + drift, o.ry);
        irid.addColorStop(0.05, 'rgba(72, 240, 232, 0.04)');
        irid.addColorStop(0.28, 'rgba(196, 104, 255, 0.30)');
        irid.addColorStop(0.50, 'rgba(255, 198, 78, 0.28)');
        irid.addColorStop(0.72, 'rgba(84, 238, 224, 0.26)');
        irid.addColorStop(0.95, 'rgba(180, 96, 255, 0.04)');
        g.fillStyle = irid;
        g.fillRect(-o.rx, -o.ry, o.rx * 2, o.ry * 2);
        g.restore();
        g.strokeStyle = 'rgba(222, 166, 255, 0.38)';
        g.lineWidth = 1.15;
        g.stroke();
        g.restore();
      }

      if (this.preview && this.preview.valid && !this.simulating && !this.hunter.active) {
        this._drawAimField(g, this.preview, now);
      }

      // 滑行拖尾与飞卡回手金弧
      for (const tr of this.trails) {
        const a = 1 - tr.age / tr.life;
        g.save();
        g.globalAlpha = a * 0.72;
        g.strokeStyle = tr.color;
        g.lineCap = 'round';
        g.lineWidth = tr.width * a;
        g.shadowColor = tr.color;
        g.shadowBlur = 10;
        g.beginPath();
        g.moveTo(tr.x1, tr.y1);
        g.lineTo(tr.x2, tr.y2);
        g.stroke();
        g.restore();
      }

      for (const rb of this.returnBeams) {
        const u = clamp(rb.age / rb.life, 0, 1);
        const px = lerp(rb.x1, rb.x2, easeOut(u));
        const py = lerp(rb.y1, rb.y2, u * u);
        g.save();
        g.globalAlpha = 1 - u * 0.65;
        g.strokeStyle = '#ffe066';
        g.lineWidth = 4.5 * (1 - u * 0.5);
        g.shadowColor = '#ffb82e';
        g.shadowBlur = 12;
        g.beginPath();
        g.moveTo(rb.x1, rb.y1);
        g.quadraticCurveTo(rb.x1 * 0.2, (rb.y1 + rb.y2) * 0.4 - 28, px, py);
        g.stroke();
        g.fillStyle = '#fff6c4';
        g.beginPath();
        g.arc(px, py, 6.5 * (1 - u * 0.4), 0, TAU);
        g.fill();
        g.restore();
      }

      const visible = this.cards.filter((c) => !c.removed).slice().sort((a, b) => {
        if (Math.abs(a.z - b.z) > 2) return a.z - b.z;
        return a.stackZ - b.stackZ;
      });
      const impactMap = new Map();
      if (this.preview && this.preview.valid && !this.hunter.active) {
        for (const imp of this.preview.impacts) impactMap.set(imp.card, imp);
      }
      const litRelays = new Set();
      if (this.preview && this.preview.relayHits.length && !this.simulating) {
        for (const rel of this.preview.relayHits) litRelays.add(rel.from);
      }

      // 瞄准阶段感电与油爆预警圈
      if (this.preview && this.preview.valid && !this.simulating && !this.hunter.active) {
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.01);
        const oilPreviewImpacts = this.preview.impacts.filter((imp) => imp.trigOilFire).slice(0, 2);
        for (let oi = 0; oi < oilPreviewImpacts.length; oi++) {
          const imp = oilPreviewImpacts[oi];
          g.save();
          g.strokeStyle = `rgba(255, 134, 62, ${(oi === 0 ? 0.48 : 0.28) + 0.28 * pulse})`;
          g.fillStyle = oi === 0 ? 'rgba(255, 114, 48, 0.10)' : 'rgba(255, 114, 48, 0.05)';
          g.lineWidth = oi === 0 ? 2.2 : 1.5;
          g.setLineDash([6, 5]);
          g.lineDashOffset = -now * 0.04;
          g.beginPath();
          g.arc(imp.card.x, imp.card.y, 82, 0, TAU);
          g.fill();
          g.stroke();
          g.restore();
        }
        for (const imp of this.preview.impacts) {
          if (imp.trigWaterVolt) {
            for (const other of visible) {
              if (other === imp.card || other.flipped || other.isPlayerRelay) continue;
              if (other.wet || inPuddle(other.x, other.y, this.puddles)) {
                g.save();
                g.strokeStyle = `rgba(206, 162, 255, ${0.5 + 0.35 * pulse})`;
                g.lineWidth = 2.2;
                g.setLineDash([4, 4]);
                g.lineDashOffset = -now * 0.05;
                g.beginPath();
                g.moveTo(imp.card.x, imp.card.y);
                g.lineTo(other.x, other.y);
                g.stroke();
                g.restore();
              }
            }
          }
        }
      }

      for (const c of visible) {
        this._drawCard25D(g, c, visible, now, impactMap.get(c), litRelays.has(c));
      }

      // 留场接力虚线
      if (this.preview && this.preview.relayHits.length && !this.simulating) {
        for (const rel of this.preview.relayHits) {
          g.save();
          g.strokeStyle = '#82ffec';
          g.shadowColor = '#78f5a3';
          g.shadowBlur = 8;
          g.lineWidth = 2.8;
          g.setLineDash([5, 5]);
          g.lineDashOffset = -now * 0.04;
          g.beginPath();
          g.moveTo(rel.from.x, rel.from.y);
          g.lineTo(rel.to.x, rel.to.y);
          g.stroke();
          g.restore();
        }
      }

      if (this.tutorialGuide && !this.simulating && !this.hunter.active) {
        this._drawTutorialGuideBase(g, now);
      }

      if (this.preview && this.preview.valid && !this.simulating && !this.hunter.active) {
        this._drawAimStriker(g, this.preview, now);
      }

      if (this.tutorialGuide && !this.simulating && !this.hunter.active) {
        this._drawTutorialGuideLabel(g, now);
      }

      if (this.strikeAnim) {
        const sa = this.strikeAnim;
        const t = clamp(sa.age / sa.life, 0, 1);
        const k = 1 - Math.pow(t, 2);
        const x = sa.anchor.x - k * sa.dir.x * sa.pullLen * 0.7;
        const y = sa.anchor.y - k * sa.dir.y * sa.pullLen * 0.7;
        g.save();
        g.globalAlpha = 1 - t;
        this._drawHand(g, STYLES[sa.style].handIdx, x, y, sa.angle, t);
        g.restore();
      }

      // 猎人水墨英雄/真神残影
      for (const hg of this.hunterGhosts) {
        this._drawHunterInkGhost(g, hg);
      }

      // 气爆冲天火柱
      for (const pl of this.pillars) {
        const u = clamp(pl.age / pl.life, 0, 1);
        const a = (1 - u) * 0.86;
        const w = pl.width * (0.65 + 0.7 * easeOut(u * 1.4));
        const h = pl.height * (0.4 + 0.8 * easeOut(u * 1.5));
        g.save();
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = a;
        const grad = g.createLinearGradient(pl.x, pl.y, pl.x, pl.y - h);
        grad.addColorStop(0, '#fff4b8');
        grad.addColorStop(0.35, pl.color);
        grad.addColorStop(1, 'rgba(255, 90, 20, 0)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(pl.x - w * 0.5, pl.y + 10);
        g.quadraticCurveTo(pl.x - w * 0.3, pl.y - h * 0.55, pl.x, pl.y - h);
        g.quadraticCurveTo(pl.x + w * 0.3, pl.y - h * 0.55, pl.x + w * 0.5, pl.y + 10);
        g.closePath();
        g.fill();
        g.restore();
      }

      const eff = host.V4Cards?.images?.effects;
      if (eff && eff.width > 0) {
        const cw = eff.width / 3, ch = eff.height / 3;
        for (const f of this.fxSprites) {
          const u = clamp(f.age / f.life, 0, 1);
          const sz = f.size * (0.45 + 0.7 * easeOut(u * 1.6));
          g.save();
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = (1 - u) * 0.92;
          g.translate(f.x, f.y);
          g.rotate(f.rot + u * 0.6);
          try {
            g.drawImage(eff, cw * (f.index % 3) + 8, ch * Math.floor(f.index / 3) + 8, cw - 16, ch - 16, -sz * 0.5, -sz * 0.5, sz, sz);
          } catch (_) {}
          g.restore();
        }
      }

      for (const arc of this.arcs) {
        const a = 1 - arc.age / arc.life;
        g.save();
        g.globalAlpha = a;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.shadowColor = arc.color;
        g.shadowBlur = 14;
        g.strokeStyle = arc.color;
        g.lineWidth = 4.6 * a + 1.2;
        g.beginPath();
        arc.pts.forEach((p, idx) => (idx ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
        g.shadowBlur = 0;
        g.strokeStyle = '#f5fdff';
        g.lineWidth = 1.6 * a + 0.6;
        g.stroke();
        g.restore();
      }

      for (const r of this.rings) {
        const a = 1 - r.age / r.life;
        g.save();
        g.globalAlpha = a * 0.88;
        g.strokeStyle = r.color;
        g.lineWidth = r.lw * a + 1;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, TAU);
        g.stroke();
        g.restore();
      }

      for (const p of this.particles) {
        const a = 1 - p.age / p.life;
        g.save();
        g.globalAlpha = a;
        g.translate(p.x, p.y);
        g.rotate(p.theta);
        g.fillStyle = p.color;
        g.beginPath();
        g.moveTo(-p.size * 3, 0);
        g.lineTo(0, -p.size * 0.5);
        g.lineTo(p.size * 1.4, 0);
        g.lineTo(0, p.size * 0.5);
        g.closePath();
        g.fill();
        g.restore();
      }

      // #10 10 秒猎人时刻：准星旁四色轮转弹鼓 + 2.0s 实时连招掉槽 + 末 3 秒大字警报
      if (this.hunter.active) {
        this._drawHunterOverlay(g, now);
      }

      if (this.mythGhost) this._drawMythGhost(g, this.mythGhost);
      if (this.comboBadge) this._drawComboBadge(g, this.comboBadge);
      if (this.headline) this._drawHeadline(g, this.headline);
      if (this.mangaSfx.length) this._drawMangaSfx(g, now);

      // 裂屏慢镜终结裂纹
      for (const sc of this.screenCracks) {
        const u = clamp(sc.age / sc.life, 0, 1);
        const alpha = 1 - u * u;
        g.save();
        g.globalAlpha = alpha;
        for (const pts of sc.branches) {
          g.strokeStyle = '#ff2818';
          g.lineWidth = 4.2 * (1 - u * 0.5);
          g.beginPath();
          pts.forEach((pt, i) => (i === 0 ? g.moveTo(pt.x, pt.y) : g.lineTo(pt.x, pt.y)));
          g.stroke();
          g.strokeStyle = '#fff9e2';
          g.lineWidth = 1.8 * (1 - u * 0.4);
          g.stroke();
        }
        g.restore();
      }

      for (const f of this.floatTexts) {
        const a = 1 - Math.max(0, (f.age - 0.45) / (f.life - 0.45));
        g.save();
        g.globalAlpha = a;
        g.font = `1000 ${f.size}px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 4.5;
        g.strokeStyle = '#120a0d';
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      g.restore();

      // 末 3.0s 猎人红白频闪警报边框
      if (this.hunter.active && this.hunter.remainSec <= 3.0) {
        const strobe = Math.sin(now * 0.032) > 0;
        g.save();
        g.strokeStyle = strobe ? 'rgba(230, 0, 18, 0.72)' : 'rgba(255, 250, 240, 0.58)';
        g.lineWidth = 7;
        g.strokeRect(3.5, 3.5, this.W - 7, this.H - 7);
        g.restore();
      }

      if (this.flash) {
        const u = clamp(this.flash.age / this.flash.life, 0, 1);
        const a = this.flash.alpha * (1 - u) * (1 - u);
        g.save();
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = a;
        const rad = g.createRadialGradient(this.cx, this.cy, 20, this.cx, this.cy, 290);
        rad.addColorStop(0, this.flash.color);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rad;
        g.fillRect(0, 0, 390, this.H);
        g.restore();
      }

      if (this.speedLines) {
        this._drawSpeedLines(g, now);
      }
    }

    _drawRimFeatures(g, now) {
      // #17 铸铁井沿双绕后缺口标记（低调精致的青金切槽）
      for (const na of RIM_NOTCH_ANGLES) {
        g.save();
        g.rotate(na);
        g.strokeStyle = 'rgba(99, 245, 234, 0.34)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, LID_RADIUS - 3, -0.14, 0.14);
        g.stroke();
        g.restore();
      }

      // #12 末 2 拍外圈 42px 灼热高压圈（泛红升温，绝不缩小井盖半径！）
      if (!this.hotRimActive) return;
      const pulse = 0.62 + 0.38 * Math.sin(now * 0.008);
      g.save();
      const grad = g.createRadialGradient(0, 0, HOT_RIM_INNER_R, 0, 0, LID_RADIUS);
      grad.addColorStop(0, 'rgba(255, 65, 25, 0.0)');
      grad.addColorStop(0.45, `rgba(255, 78, 30, ${0.14 * pulse})`);
      grad.addColorStop(1, `rgba(235, 32, 16, ${0.38 * pulse})`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, LID_RADIUS, 0, TAU);
      g.arc(0, 0, HOT_RIM_INNER_R, 0, TAU, true);
      g.fill();

      g.strokeStyle = `rgba(255, 118, 54, ${0.55 * pulse})`;
      g.lineWidth = 2.2;
      g.setLineDash([10, 7]);
      g.lineDashOffset = -now * 0.03;
      g.beginPath();
      g.arc(0, 0, LID_RADIUS - 2, 0, TAU);
      g.stroke();
      g.restore();
    }

    _drawHunterOverlay(g, now) {
      const h = this.hunter;
      const hand = h.handCards || [];
      const urgent = h.remainSec <= 3.0;

      // 1. 末 3.0s 井盖中央半透明倾斜倒计时巨字
      if (urgent) {
        const secNum = Math.max(1, Math.ceil(h.remainSec));
        const pulse = 1 + 0.12 * Math.sin(now * 0.025);
        g.save();
        g.globalAlpha = 0.28;
        g.scale(pulse, pulse);
        g.rotate(-0.1);
        g.font = `1000 128px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = Math.sin(now * 0.032) > 0 ? '#ff2418' : '#ffffff';
        g.fillText(String(secNum), 0, -6);
        g.restore();
      }

      // 2. 井盖上沿紧凑猎人计时 & 2.0s 实时连招槽
      g.save();
      g.translate(0, -LID_RADIUS + 18);
      g.fillStyle = urgent ? 'rgba(64, 8, 12, 0.90)' : 'rgba(14, 14, 22, 0.86)';
      g.strokeStyle = urgent ? '#ff4636' : '#ffd24c';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-108, -14, 216, 28, 6);
      g.fill();
      g.stroke();

      // 2.0s 连招实时衰减底条
      const comboRatio = clamp(h.comboTimer / 2.0, 0, 1);
      if (comboRatio > 0) {
        g.fillStyle = urgent ? '#ff5238' : '#ffbe30';
        g.beginPath();
        g.roundRect(-104, 8, 208 * comboRatio, 3.5, 2);
        g.fill();
      }

      g.font = `1000 12.5px ${fonts}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = urgent ? '#fff2a6' : '#ffe47a';
      g.fillText(`★ 猎人 ${h.remainSec.toFixed(1)}s · ${h.combo}连 (×${computeComboXMult(h.combo).toFixed(2)})`, 0, -2);
      g.restore();

      // 3. 准星旁酷炫 5 格阵营弹鼓环（0 -> 1 -> 2 -> 3 -> 4 -> 0 顺时针轮转 5 张上阵手牌）
      const drumX = clamp(h.cursorX + (h.cursorX > 92 ? -56 : 56), -134, 134);
      const drumY = clamp(h.cursorY + (h.cursorY < -92 ? 50 : -46), -124, 124);
      const cardMap = host.V4Cards?.CARD_MAP || {};
      const chamberCount = Math.max(1, Math.min(5, hand.length || 5));
      const stepAng = TAU / chamberCount;
      const curSlot = h.slotIdx % Math.max(1, hand.length);

      g.save();
      g.translate(drumX, drumY);

      // 弹鼓重金属底盘与 2.0s 连招能量外环
      g.fillStyle = 'rgba(10, 12, 22, 0.90)';
      g.strokeStyle = '#140c10';
      g.lineWidth = 3.2;
      g.beginPath();
      g.arc(0, 0, 29, 0, TAU);
      g.fill();
      g.stroke();

      // 内圈机械刻度细环与中心准星轴
      g.strokeStyle = 'rgba(255, 220, 120, 0.22)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(0, 0, 16, 0, TAU);
      g.stroke();

      g.fillStyle = '#ffd24c';
      g.beginPath();
      g.arc(0, 0, 3.2, 0, TAU);
      g.fill();

      // 外圈连招倒计时弧
      g.strokeStyle = urgent ? '#ff3b24' : '#ffd24c';
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(0, 0, 29, -PI * 0.5, -PI * 0.5 + TAU * comboRatio);
      g.stroke();

      // 顶部待击发金色击针三角
      g.fillStyle = '#fff3a8';
      g.strokeStyle = '#120a0e';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, -25.5);
      g.lineTo(-4.2, -31.5);
      g.lineTo(4.2, -31.5);
      g.closePath();
      g.fill();
      g.stroke();

      // 5 格顺时针轮转阵营色膛
      const FACTION_DRUM_TAG = {
        sanguo: '三',
        chuhan: '楚',
        junhun: '军',
        shenming: '神',
        beast: '兽',
        none: '封'
      };
      for (let i = 0; i < chamberCount; i++) {
        const item = hand[i % Math.max(1, hand.length)];
        const cid = item?.cardId || item?.id || item?.def?.id;
        const cDef = item?.def || (cid && cardMap[cid]) || (cid && FALLBACK_CARD_BOND_META[cid] ? { id: cid, ...FALLBACK_CARD_BOND_META[cid] } : item);
        const cAwakened = isStrikerAwakened(item, cDef, {});
        const fMeta = getCardFactionRoleMeta(cDef, cAwakened);
        const fDef = getFactionDef(fMeta.faction);
        const chamberCol = fMeta.isRelicWild ? '#32E6C5' : (fDef.color || '#7EEADA');
        const chamberKey = !fMeta.awakened ? '封' : fMeta.isRelicWild ? '宝' : (FACTION_DRUM_TAG[fMeta.faction] || '灵');

        const isNext = (i === curSlot);
        const chamberAng = -PI * 0.5 + (i - curSlot) * stepAng + (h.targetDrumAngle - h.drumAngle);
        const cx = Math.cos(chamberAng) * 16;
        const cy = Math.sin(chamberAng) * 16;

        g.save();
        g.translate(cx, cy);
        g.beginPath();
        g.arc(0, 0, isNext ? 8.5 : 6.0, 0, TAU);
        g.fillStyle = chamberCol;
        if (isNext) {
          g.shadowColor = '#fff2a6';
          g.shadowBlur = 11;
        }
        g.fill();
        g.lineWidth = isNext ? 2.2 : 1.4;
        g.strokeStyle = isNext ? '#fff9d6' : '#120a0e';
        g.stroke();
        g.shadowBlur = 0;
        g.font = `1000 ${isNext ? 9.5 : 7.5}px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#0d0a10';
        g.fillText(chamberKey, 0, 0.5);
        g.restore();
      }

      // 当前待发上阵卡短名签
      const nextItem = hand[curSlot];
      const nextCid = nextItem?.cardId || nextItem?.id || nextItem?.def?.id;
      const nextDef = nextItem?.def || (nextCid && cardMap[nextCid]) || (nextCid && FALLBACK_CARD_BOND_META[nextCid]) || nextItem;
      const rawTitle = String(nextDef?.name || '首发').replace(/^.*·/, '');
      const shortName = rawTitle.slice(0, 4);
      g.font = `1000 10.5px ${fonts}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3.2;
      g.strokeStyle = '#0d080c';
      g.strokeText(`下掌:${shortName}`, 0, 38);
      g.fillStyle = '#ffe885';
      g.fillText(`下掌:${shortName}`, 0, 38);
      g.restore();
    }

    _drawHunterInkGhost(g, hg) {
      const u = clamp(hg.age / hg.life, 0, 1);
      const alpha = (1 - u) * 0.82;
      const sc = 0.86 + 0.34 * easeOut(u);
      g.save();
      g.globalAlpha = alpha;
      g.translate(hg.x, hg.y - u * 18);
      g.scale(sc, sc);

      const artImg = host.V4Cards?.getCardArtImage ? host.V4Cards.getCardArtImage(hg.card, 1) : null;
      if (artImg && (artImg.naturalWidth > 0 || artImg.width > 0)) {
        g.save();
        g.beginPath();
        g.arc(0, 0, 44, 0, TAU);
        g.clip();
        try { g.drawImage(artImg, -46, -46, 92, 92); } catch (_) {}
        g.restore();
      }

      g.strokeStyle = hg.color || '#ffd24c';
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(0, 0, 44, 0, TAU);
      g.stroke();

      g.font = `1000 15px ${fonts}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = '#12080c';
      g.strokeText(hg.title, 0, 34);
      g.fillStyle = '#ffe682';
      g.fillText(hg.title, 0, 34);
      g.restore();
    }

    _drawHand(g, type, x, y, angle, back = 0) {
      const hand = getHandSprite(type);
      if (!hand) return;
      const w = [104, 110, 108][type] || 106;
      const h = w * 2;
      const ax = [0.53, 0.49, 0.16][type] || 0.5;
      const ay = [0.03, 0.055, 0.042][type] || 0.04;
      const wrist = angle + ([0.075, -0.045, 0.025][type] || 0) + (type === 2 ? back * 0.65 : 0);
      g.save();
      g.translate(x, y);
      g.rotate(wrist);
      g.translate(back * (type === 2 ? 64 : 6), back * back * 125);
      g.drawImage(hand, -w * ax, -h * ay, w, h);
      g.restore();
    }

    _drawCard25D(g, c, allCards, now, previewImpact, relayLit = false) {
      const gapInfo = bestGapEdge(c, allCards, this.hasRidges);
      const maxLift = gapInfo.lift;
      const flutter = c.z < 1 && maxLift >= 8 ? Math.sin(now * 0.008 + c.uid) * (maxLift * 0.05) : 0;
      const totalLift = maxLift + flutter;

      // #9 敌招 0.6s 蓄力前摇抖动抬升
      const inWindup = c._intentAnim && c._intentAnim.phase === 'windup';
      const windupJitterX = inWindup ? Math.sin(now * 0.065 + c.uid) * 2.8 : 0;
      const windupLiftZ = inWindup ? 8 * Math.sin(clamp(c._intentAnim.timer / c._intentAnim.windupDur, 0, 1) * PI * 0.5) : 0;

      const cosR = Math.cos(c.roll), sinR = Math.sin(c.roll), showBack = cosR < 0;
      const effZ = c.z + windupLiftZ;
      const perspective = 1 + effZ / 290 + c.stackZ * 0.035;

      // 1. 2.5D 翘边深影
      g.save();
      const shadowDx = 2.5 + effZ * 0.22 + gapInfo.info.nx * totalLift * 0.28;
      const shadowDy = 4 + effZ * 0.34 + gapInfo.info.ny * totalLift * 0.28 + c.stackZ * 3.5;
      g.translate(c.x + windupJitterX + shadowDx, c.y + shadowDy);
      g.rotate(c.angle);
      g.scale(perspective * 0.98, perspective * Math.max(0.24, Math.abs(cosR)));
      g.fillStyle = `rgba(3, 8, 22, ${clamp(0.58 - effZ / 320 + totalLift * 0.008, 0.14, 0.74)})`;
      g.beginPath();
      g.roundRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h, 4);
      g.fill();
      g.restore();

      // 2. 卡体 2.5D 透视本体
      g.save();
      g.translate(c.x + windupJitterX, c.y - effZ * 0.85 - c.stackZ * 2.5 - totalLift * 0.16);
      if (effZ > 1 || Math.abs(c.roll) > 0.05) {
        g.rotate(c.flipAxis);
        g.transform(1, 0, sinR * 0.11, Math.sign(cosR || 1) * Math.max(0.03, Math.abs(cosR)), 0, 0);
        g.rotate(c.angle - c.flipAxis);
      } else {
        g.rotate(c.angle);
        const skewX = (c.curls[1] - c.curls[3]) * 0.0038;
        const skewY = (c.curls[2] - c.curls[0]) * 0.0038;
        g.transform(1 - Math.abs(skewX) * 0.35, skewY, skewX, 1 - Math.abs(skewY) * 0.35, 0, 0);
      }
      g.scale(perspective, perspective);
      if (showBack) g.scale(-1, 1);

      const thickness = c.mat.id === 'thick' ? 3.5 : 1;
      if (!showBack && effZ < 2 && thickness > 1) {
        g.fillStyle = '#c49844';
        g.beginPath();
        g.roundRect(-c.w * 0.5, -c.h * 0.5 + thickness, c.w, c.h, 4);
        g.fill();
      }

      if (c.isPlayerRelay && !showBack) {
        g.save();
        g.shadowColor = relayLit ? '#fff581' : '#6cfff0';
        g.shadowBlur = relayLit ? 22 : 10;
        g.strokeStyle = relayLit ? '#ffed88' : '#77f6e8';
        g.lineWidth = relayLit ? 3 : 2;
        g.beginPath();
        g.roundRect(-c.w * 0.5 - 2, -c.h * 0.5 - 2, c.w + 4, c.h + 4, 5);
        g.stroke();
        g.restore();
      }

      if (previewImpact && !this.simulating) {
        const ringColor = previewImpact.willFlip ? '#ffd53c' : previewImpact.outcome === 'press' ? '#8694a8' : '#73eeff';
        g.save();
        g.shadowColor = ringColor;
        g.shadowBlur = previewImpact.willFlip ? 15 : 9;
        g.strokeStyle = ringColor;
        g.lineWidth = previewImpact.willFlip ? 3 : 2.1;
        g.beginPath();
        g.roundRect(-c.w * 0.5 - 2, -c.h * 0.5 - 2, c.w + 4, c.h + 4, 5);
        g.stroke();
        g.restore();
      }

      if (host.V4Cards?.renderCardTexture) {
        const tex = host.V4Cards.renderCardTexture(c.def, {
          peelStage: c.peelStage,
          awakened: c.awakened,
          stars: c.stars,
          back: showBack,
          showAnomaly: true,
          modId: c.modId
        });
        if (tex) g.drawImage(tex, -c.w * 0.5, -c.h * 0.5, c.w, c.h);
      } else {
        g.fillStyle = showBack ? '#1c2436' : '#262938';
        g.beginPath();
        g.roundRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h, 4);
        g.fill();
      }

      if (!showBack && c.mat.id === 'film') {
        g.fillStyle = '#c3faff45';
        g.beginPath();
        g.moveTo(-c.w * 0.49, 0); g.lineTo(c.w * 0.18, -c.h * 0.49);
        g.lineTo(c.w * 0.48, -c.h * 0.49); g.lineTo(-c.w * 0.49, c.h * 0.24);
        g.closePath(); g.fill();
      }

      if (!showBack && c.oil && !c.isPlayerRelay) {
        const sheen = g.createLinearGradient(-c.w * 0.5, -c.h * 0.5, c.w * 0.5, c.h * 0.5);
        sheen.addColorStop(0, 'rgba(186, 98, 255, 0.22)');
        sheen.addColorStop(0.5, 'rgba(255, 198, 76, 0.20)');
        sheen.addColorStop(1, 'rgba(72, 238, 224, 0.22)');
        g.fillStyle = sheen;
        g.fillRect(-c.w * 0.48, -c.h * 0.48, c.w * 0.96, c.h * 0.96);

        g.fillStyle = '#b96eff';
        g.strokeStyle = '#140f12';
        g.lineWidth = 1.4;
        g.beginPath();
        g.roundRect(c.w * 0.5 - 15, c.h * 0.5 - 16, 16, 14, 3);
        g.fill(); g.stroke();
        g.font = `1000 9.5px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#fff5ff';
        g.fillText('油', c.w * 0.5 - 7, c.h * 0.5 - 9);
      }

      // #9 对手阵眼红框预警 + 0.6s 前摇红圈
      if (!showBack && !c.flipped && !c.isPlayerRelay && (c.intent || inWindup) && effZ < 12) {
        const urgent = inWindup || (c.intent && c.intent.turns <= 1);
        const speed = inWindup ? 0.032 : (urgent ? 0.015 : 0.008);
        const glow = 0.65 + 0.35 * Math.sin(now * speed + c.uid);
        g.save();
        g.shadowColor = '#ff321b';
        g.shadowBlur = (urgent ? 20 : 13) * glow;
        g.strokeStyle = inWindup ? '#fff08a' : (urgent ? '#ff5944' : '#ff4938');
        g.lineWidth = inWindup ? 4.2 : (urgent ? 3.6 : 3.1);
        g.beginPath();
        g.roundRect(-c.w * 0.5 - 3, -c.h * 0.5 - 3, c.w + 6, c.h + 6, 4.5);
        g.stroke();

        g.translate(-c.w * 0.5 + 4, -c.h * 0.5 + 2);
        g.fillStyle = '#bd180e';
        g.strokeStyle = '#fff3ce';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(0, -12.5); g.lineTo(12.5, 0); g.lineTo(0, 12.5); g.lineTo(-12.5, 0);
        g.closePath();
        g.fill(); g.stroke();
        g.shadowBlur = 0;
        g.font = `1000 15px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#fffde7';
        g.fillText('!', 0, 0.5);

        const pillText = inWindup ? '蓄!' : `${c.intent.turns}拍`;
        g.fillStyle = urgent ? '#e02419' : '#260b0ce8';
        g.strokeStyle = urgent ? '#fff0a6' : '#ff5e4d';
        g.lineWidth = 1.3;
        g.beginPath();
        g.roundRect(10, -8.5, 25, 16, 3);
        g.fill(); g.stroke();
        g.font = `1000 9.5px ${fonts}`;
        g.fillStyle = '#fff5cf';
        g.fillText(pillText, 22.5, 0);
        g.restore();
      }

      if (!showBack && !c.isPlayerRelay && c.mat.id !== 'thin' && c.mat.tag && effZ < 2) {
        g.fillStyle = c.mat.color;
        g.strokeStyle = '#140f12';
        g.lineWidth = 1.6;
        g.beginPath();
        g.roundRect(c.w * 0.5 - 15, -c.h * 0.5 - 5, 19, 17, 3);
        g.fill(); g.stroke();
        g.font = `1000 11px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#140f12';
        g.fillText(c.mat.tag, c.w * 0.5 - 5.5, -c.h * 0.5 + 4);
      }

      if (c.isPlayerRelay && !showBack) {
        const leftHits = Math.max(1, (c.maxRelayHits || 2) - (c.relayCount || 0));
        g.fillStyle = relayLit ? '#ffd260' : '#14afab';
        g.strokeStyle = '#10141c';
        g.lineWidth = 1.6;
        g.beginPath();
        g.roundRect(-24, 6, 48, 17, 3);
        g.fill(); g.stroke();
        g.font = `900 10px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = relayLit ? '#4e1c00' : '#fff9db';
        g.fillText(relayLit ? '接力！' : `留场×${leftHits}`, 0, 15);
      }
      g.restore();

      // 3. 单卡轻薄 2.5D 定力破防槽（非 RPG 血牛条，仅反馈物理破防力矩剩余定力！）
      if (!c.flipped && !c.isPlayerRelay && effZ < 4) {
        const bw = c.w * 0.92, bh = 5.5;
        const bx = c.x - bw * 0.5, by = c.y + c.h * 0.5 + 3 - c.stackZ * 2;
        const hpRatio = clamp(c.hp / c.maxHp, 0, 1);
        const dispRatio = clamp(c.displayHp / c.maxHp, 0, 1);

        g.save();
        g.fillStyle = '#0d1421cc';
        g.beginPath(); g.roundRect(bx, by, bw, bh, 2.5); g.fill();
        g.strokeStyle = c._vulnerableRecovery > 0 ? '#73f5e8aa' : (c.intent ? '#ff5c4a88' : '#ffffff24');
        g.lineWidth = 0.85; g.stroke();

        if (dispRatio > hpRatio) {
          g.fillStyle = '#fff2c2';
          g.beginPath(); g.roundRect(bx + 1, by + 1, Math.max(0, (bw - 2) * dispRatio), bh - 2, 2); g.fill();
        }
        const barCol = c._vulnerableRecovery > 0 ? '#73f5e8' : (hpRatio < 0.38 ? '#ff5c42' : c.mat.color);
        g.fillStyle = barCol;
        g.beginPath(); g.roundRect(bx + 1, by + 1, Math.max(0, (bw - 2) * hpRatio), bh - 2, 2); g.fill();

        if (previewImpact && !this.simulating && previewImpact.damage > 0) {
          const afterRatio = clamp(Math.max(0, c.hp - previewImpact.damage) / c.maxHp, 0, 1);
          const flash = 0.52 + 0.48 * Math.abs(Math.sin(now * 0.011));
          g.fillStyle = previewImpact.willFlip ? `rgba(255,244,142,${flash})` : `rgba(255,86,58,${flash})`;
          g.beginPath();
          g.roundRect(bx + 1 + (bw - 2) * afterRatio, by + 1, Math.max(2, (bw - 2) * (hpRatio - afterRatio)), bh - 2, 1.5);
          g.fill();
        }
        g.restore();
      }

      // 4. 金色进风扇形微光弧线（翘边足够高时自动亮起引导灌风！）
      if (!c.flipped && !c.isPlayerRelay && effZ < 2 && maxLift >= 8) {
        const e = gapInfo.info;
        const pulse = 0.58 + 0.42 * Math.sin(now * 0.008 + c.uid);
        const col = maxLift >= 13 ? '#ffdf6b' : '#73f0e5';
        g.save();
        g.translate(e.wx, e.wy);
        g.rotate(Math.atan2(e.ny, e.nx));
        if (maxLift >= 13) {
          const fanGrad = g.createRadialGradient(0, 0, 2, 6, 0, 26);
          fanGrad.addColorStop(0, `rgba(255, 223, 107, ${0.32 * pulse})`);
          fanGrad.addColorStop(1, 'rgba(255, 223, 107, 0)');
          g.fillStyle = fanGrad;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, 24, -0.62, 0.62);
          g.closePath();
          g.fill();
        }
        g.strokeStyle = col;
        g.globalAlpha = 0.78 * pulse;
        g.lineWidth = maxLift >= 13 ? 2.6 : 1.8;
        g.beginPath();
        g.moveTo(2, -13); g.quadraticCurveTo(5 + maxLift * 0.16, 0, 2, 13);
        g.stroke();
        const shift = (now * 0.022) % 7;
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(9 - shift, 0); g.lineTo(15 - shift, -3.6); g.lineTo(15 - shift, 3.6);
        g.closePath(); g.fill();
        g.restore();
      }

      // 5. 左上圆形预演角标（破 / ✓斩翻 / 撬 / 滑 / 压）
      if (previewImpact && !this.simulating) {
        const col = previewImpact.willInterrupt ? '#7eeada' : previewImpact.willFlip ? '#ffd53c' : previewImpact.outcome === 'press' ? '#95a3b5' : '#73eeff';
        const badgeY = (c.intent || inWindup) ? c.y - c.h * 0.5 + 25 : c.y - c.h * 0.5 + 4;
        g.save();
        g.translate(c.x - c.w * 0.5 + 4, badgeY);
        g.fillStyle = col; g.strokeStyle = '#140f12'; g.lineWidth = 1.8;
        g.beginPath(); g.arc(0, 0, 9.5, 0, TAU); g.fill(); g.stroke();
        if (previewImpact.willInterrupt) {
          g.font = `1000 10px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#092226';
          g.fillText('破', 0, 0.5);
        } else if (previewImpact.willFlip) {
          g.strokeStyle = '#140f12'; g.lineWidth = 2.4;
          g.beginPath(); g.moveTo(-4, 0); g.lineTo(-1, 3.2); g.lineTo(4.5, -3); g.stroke();
        } else {
          g.font = `1000 10px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#140f12';
          g.fillText(previewImpact.outcome === 'press' ? '压' : previewImpact.outcome === 'pry' ? '撬' : '滑', 0, 0.5);
        }
        g.restore();
      }
    }

    _drawAimField(g, pv, now) {
      const { anchor, angle, style, rx, ry, offset, sweet, boosted, magnetSnapped, magnetTarget } = pv;
      const hasGapWind = pv.impacts && pv.impacts.some((x) => x.trigGapCup);
      const col = sweet ? '#8affbc' : (hasGapWind || magnetSnapped) ? '#ffd859' : boosted ? '#ffcf48' : STYLES[style].color;

      // 金色进风扇形预演弧（软磁吸锁定或拱掌触发风吹翘边时点亮金色灌风流线扇弧！）
      if (magnetTarget || hasGapWind) {
        const gapImp = pv.impacts.find((x) => x.trigGapCup);
        const tx = magnetTarget ? magnetTarget.wx : (gapImp ? gapImp.card.x : anchor.x);
        const ty = magnetTarget ? magnetTarget.wy : (gapImp ? gapImp.card.y : anchor.y);
        const angToGap = Math.atan2(ty - anchor.y, tx - anchor.x);
        const pulse = 0.68 + 0.32 * Math.sin(now * 0.012);
        g.save();
        g.translate(anchor.x, anchor.y);
        g.rotate(angToGap);
        const fanGrad = g.createRadialGradient(0, 0, 4, 0, 0, 56);
        fanGrad.addColorStop(0, `rgba(255, 224, 102, ${0.46 * pulse})`);
        fanGrad.addColorStop(0.7, `rgba(255, 198, 58, ${0.22 * pulse})`);
        fanGrad.addColorStop(1, 'rgba(255, 180, 40, 0)');
        g.fillStyle = fanGrad;
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 54, -0.52, 0.52);
        g.closePath();
        g.fill();
        g.strokeStyle = `rgba(255, 232, 128, ${0.85 * pulse})`;
        g.lineWidth = 2.2;
        g.beginPath();
        g.arc(0, 0, 38, -0.46, 0.46);
        g.stroke();
        g.restore();
      }

      g.save();
      g.translate(anchor.x, anchor.y);
      g.rotate(angle);
      if (sweet || boosted || hasGapWind) {
        g.shadowColor = col;
        g.shadowBlur = sweet ? 14 : 10;
      }
      g.setLineDash([8, 5]); g.lineDashOffset = -now * 0.028;
      g.beginPath();
      if (style === 'cup') g.arc(0, -offset * 0.4, rx, 0, TAU);
      else if (style === 'knuckle') g.arc(0, 0, rx * 1.1, 0, TAU);
      else g.roundRect(-rx, -ry * 1.4, rx * 2, ry * 1.45, 16);
      g.strokeStyle = col; g.lineWidth = sweet || hasGapWind ? 2.8 : 2.4; g.stroke();
      g.fillStyle = col + (sweet ? '2a' : '20'); g.fill();
      g.shadowBlur = 0;
      g.setLineDash([]); g.globalAlpha = 0.85; g.fillStyle = col;
      const tipY = style === 'cup' ? -rx * 0.72 : style === 'knuckle' ? -24 : -ry * 1.24;
      g.beginPath();
      g.moveTo(-3, -10); g.lineTo(-3, tipY + 6); g.lineTo(-9, tipY + 8);
      g.lineTo(0, tipY - 8); g.lineTo(9, tipY + 8); g.lineTo(3, tipY + 6); g.lineTo(3, -10);
      g.closePath(); g.fill();
      g.restore();
    }

    _drawAimStriker(g, pv, now) {
      const { anchor, pull, dir, angle, style, sDef, sStage, sStars, awakened, sweet, boosted, modObj, magnetSnapped } = pv;
      const col = sweet ? '#70ffb7' : magnetSnapped ? '#ffd859' : boosted ? '#ffcf48' : STYLES[style].color;
      const len = Math.min(dist(anchor.x, anchor.y, pull.x, pull.y), 120);

      g.save();
      g.translate(anchor.x, anchor.y);
      if (sweet) {
        g.shadowColor = '#70ffb7';
        g.shadowBlur = 14 + 4 * Math.sin(now * 0.015);
      }
      g.fillStyle = '#0b16348a'; g.strokeStyle = '#140f12'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = col; g.lineWidth = sweet ? 2.6 : 2;
      g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.stroke();
      for (let i = 0; i < 4; i++) { g.fillStyle = col; g.fillRect(-1.4, -20, 2.8, 11); g.rotate(PI / 2); }
      g.shadowBlur = 0;
      if (sweet) {
        g.font = `1000 11.5px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3.5; g.strokeStyle = '#0d1822';
        g.strokeText('巧劲 ×1.5!', 0, -29);
        g.fillStyle = '#8affbc';
        g.fillText('巧劲 ×1.5!', 0, -29);
      } else if (magnetSnapped) {
        g.font = `1000 10.5px ${fonts}`;
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3.2; g.strokeStyle = '#0d1822';
        g.strokeText('风口锁定', 0, -28);
        g.fillStyle = '#ffe27a';
        g.fillText('风口锁定', 0, -28);
      }
      g.restore();

      const hx = anchor.x - len * dir.x, hy = anchor.y - len * dir.y;
      g.save();
      g.globalAlpha = 0.92;
      if (host.V4Cards?.renderCardTexture) {
        const tex = host.V4Cards.renderCardTexture(sDef, { peelStage: sStage, awakened, stars: sStars, modId: modObj?.id || null });
        if (tex) {
          g.save();
          g.translate(hx, hy - 8);
          g.rotate(angle - 0.12);
          g.drawImage(tex, -22, -31, 44, 62);
          g.restore();
        }
      }
      if (len > 30) this._drawHand(g, STYLES[style].handIdx, hx, hy - 2, angle, 0);
      g.restore();
    }

    // 独立单图 WebP + 国潮金印英雄/真神显圣虚影（彻底修复旧宫格 sheet 引用！）
    _drawMythGhost(g, ghost) {
      const u = clamp(ghost.age / ghost.life, 0, 1);
      const alpha = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
      const artImg = host.V4Cards?.getCardArtImage ? host.V4Cards.getCardArtImage(ghost.card, ghost.peelStage || 1) : null;

      g.save();
      g.globalAlpha = alpha * 0.76;
      g.globalCompositeOperation = 'screen';
      g.translate(0, -18 - u * 24);
      g.scale(0.88 + u * 0.30, 0.88 + u * 0.30);

      if (artImg && (artImg.naturalWidth > 0 || artImg.width > 0)) {
        g.save();
        g.beginPath();
        g.arc(0, 0, 118, 0, TAU);
        g.clip();
        try {
          if (host.V4Cards?.drawImageCover) {
            host.V4Cards.drawImageCover(g, artImg, -118, -118, 236, 236);
          } else {
            g.drawImage(artImg, -118, -118, 236, 236);
          }
        } catch (_) {}
        g.restore();
      }

      g.strokeStyle = ghost.color || '#ffd24c';
      g.lineWidth = 3.2;
      g.beginPath();
      g.arc(0, 0, 118, 0, TAU);
      g.stroke();

      if (ghost.title) {
        g.globalCompositeOperation = 'source-over';
        g.font = `1000 22px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 5.5;
        g.strokeStyle = '#12080b';
        g.strokeText(ghost.title, 0, 88);
        g.fillStyle = '#ffe580';
        g.fillText(ghost.title, 0, 88);
      }
      g.restore();
    }

    _drawComboBadge(g, cb) {
      const u = clamp(cb.age / cb.life, 0, 1);
      const fade = 1 - Math.max(0, (u - 0.65) / 0.35);
      const sc = 0.78 + 0.22 * easeOut(u * 5);
      g.save();
      g.globalAlpha = fade;
      g.translate(114, -148 - u * 10);
      g.scale(sc, sc);
      g.transform(1, -0.04, -0.14, 1, 0, 0);
      g.fillStyle = '#181020db';
      g.strokeStyle = '#ffcf5c';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-52, -15); g.lineTo(52, -15); g.lineTo(46, 15); g.lineTo(-58, 15);
      g.closePath();
      g.fill(); g.stroke();
      g.font = `1000 13.5px ${fonts}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3.5; g.strokeStyle = '#140c10';
      const txt = `${cb.combo}连 ×${cb.mult.toFixed(2)}`;
      g.strokeText(txt, -3, 0.5);
      g.fillStyle = '#ffe37a';
      g.fillText(txt, -3, 0);
      g.restore();
    }

    _drawHeadline(g, hl) {
      const u = clamp(hl.age / hl.life, 0, 1);
      const fade = 1 - Math.max(0, (u - 0.72) / 0.28);
      const sc = 0.72 + 0.28 * easeOut(u * 4) + 0.1 * Math.sin(Math.min(1, u / 0.28) * PI);
      g.save();
      g.globalAlpha = fade;
      g.translate(0, -120 - 22 * u);
      g.rotate(-0.08);
      g.scale(sc, sc);
      g.transform(1, 0, -0.13, 1, 0, 0);
      g.fillStyle = hl.danger ? '#4a0b0ee0' : '#200e0ac9';
      g.beginPath();
      g.moveTo(-112, -15); g.lineTo(106, -18); g.lineTo(114, 14); g.lineTo(-106, 16); g.closePath(); g.fill();
      g.font = `1000 27px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.strokeStyle = '#140f12'; g.strokeText(hl.text, 0, 0);
      g.fillStyle = hl.danger ? '#ff7c68' : hl.gold ? '#ffde81' : '#fffce7'; g.fillText(hl.text, 0, -1);
      g.font = `1000 13.5px ${fonts}`; g.lineWidth = 4;
      g.strokeText(hl.sub, 0, 26); g.fillStyle = hl.danger ? '#ffd0c4' : '#ffe990'; g.fillText(hl.sub, 0, 26);
      g.restore();
    }

    _drawMangaSfx(g, now) {
      for (const ms of this.mangaSfx) {
        const u = clamp(ms.age / ms.life, 0, 1);
        const popT = clamp(u / 0.18, 0, 1);
        const overshoot = popT < 0.65
          ? lerp(0.28, 1.24, easeOut(popT / 0.65))
          : lerp(1.24, 1.0, (popT - 0.65) / 0.35);
        const fade = u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1;
        const rattle = u < 0.22 ? (1 - u / 0.22) * 3.8 : 0;
        const rx = rattle ? Math.sin(now * 0.12 + ms.seed) * rattle : 0;
        const ry = rattle ? Math.cos(now * 0.14 + ms.seed) * rattle : 0;

        g.save();
        g.globalAlpha = clamp(fade, 0, 1);
        g.translate(ms.x + rx, ms.y - u * 12 + ry);
        g.rotate(ms.tilt);
        g.scale(overshoot, overshoot);
        g.transform(1, -0.05, -0.18, 1, 0, 0);

        g.font = `1000 ${ms.fontSize}px ${fonts}`;
        const textW = g.measureText ? g.measureText(ms.text).width : ms.text.length * ms.fontSize * 0.9;
        const starRx = Math.max(46, textW * 0.66 + 18);
        const starRy = Math.max(26, ms.fontSize * 0.88 + 10);

        const traceBurst = (dx, dy, mult) => {
          g.beginPath();
          const totalPts = ms.spikes * 2;
          for (let i = 0; i < totalPts; i++) {
            const a = (i / totalPts) * TAU - PI * 0.5;
            const rf = ms.spikeFactors[i] * mult;
            const px = dx + Math.cos(a) * starRx * rf;
            const py = dy + Math.sin(a) * starRy * rf;
            if (i === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
        };

        traceBurst(4.5, 5.5, 1.03);
        g.fillStyle = 'rgba(10, 6, 10, 0.90)';
        g.fill();

        traceBurst(0, 0, 1.0);
        g.fillStyle = ms.palette.burst;
        g.fill();
        g.lineJoin = 'round';
        g.lineWidth = 3.6;
        g.strokeStyle = ms.palette.ink;
        g.stroke();

        traceBurst(0, 0, 0.68);
        g.fillStyle = ms.palette.spark;
        g.globalAlpha = clamp(fade, 0, 1) * 0.85;
        g.fill();
        g.globalAlpha = clamp(fade, 0, 1);

        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + (ms.seed % 7) * 0.28;
          const distM = 1.12 + u * 0.26 + (k % 2) * 0.14;
          const dx = Math.cos(a) * starRx * distM;
          const dy = Math.sin(a) * starRy * distM;
          const rDot = (k % 2 === 0 ? 3.4 : 2.3) * (1 - u * 0.4);
          g.beginPath();
          g.arc(dx, dy, Math.max(0.8, rDot), 0, TAU);
          g.fillStyle = k % 2 === 0 ? ms.palette.spark : ms.palette.ink;
          g.fill();
        }

        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.fillStyle = 'rgba(10, 5, 9, 0.92)';
        g.fillText(ms.text, 3.5, 4.5);

        g.lineWidth = 6.5;
        g.strokeStyle = ms.palette.ink;
        g.strokeText(ms.text, 0, 0);

        const tGrad = g.createLinearGradient(0, -ms.fontSize * 0.55, 0, ms.fontSize * 0.55);
        tGrad.addColorStop(0, ms.palette.top);
        tGrad.addColorStop(0.52, ms.palette.mid);
        tGrad.addColorStop(1, ms.palette.bot);
        g.fillStyle = tGrad;
        g.fillText(ms.text, 0, -0.5);
        g.restore();
      }
    }

    _drawSpeedLines(g, now) {
      const sl = this.speedLines;
      if (!sl) return;
      const u = clamp(sl.age / sl.life, 0, 1);
      const fade = u < 0.15 ? easeOut(u / 0.15) : Math.pow(1 - (u - 0.15) / 0.85, 1.55);
      if (fade <= 0.01) return;

      const intensity = sl.intensity || 1.0;
      const outerR = Math.hypot(this.W, this.H) * 0.68;
      const baseInnerR = clamp(152 - (intensity - 1.0) * 18 + u * 24, 134, 192);
      const microRot = Math.sin(now * 0.045) * 0.014;

      g.save();
      g.translate(this.cx, this.cy);
      g.rotate(microRot);

      const rim = g.createRadialGradient(0, 0, baseInnerR - 6, 0, 0, outerR * 0.88);
      rim.addColorStop(0, 'rgba(0,0,0,0)');
      rim.addColorStop(0.45, `rgba(10, 6, 12, ${0.14 * fade})`);
      rim.addColorStop(1, `rgba(10, 6, 12, ${0.42 * fade})`);
      g.fillStyle = rim;
      g.fillRect(-this.cx - 20, -this.cy - 20, this.W + 40, this.H + 40);

      for (const ray of sl.rays) {
        const innerR = baseInnerR + ray.innerOff;
        const halfSpread = ((ray.width * intensity) / outerR) * (1.05 - u * 0.25);
        const a0 = ray.angle - halfSpread;
        const a1 = ray.angle + halfSpread;
        const tipX = Math.cos(ray.angle) * innerR;
        const tipY = Math.sin(ray.angle) * innerR;
        const p1x = Math.cos(a0) * outerR;
        const p1y = Math.sin(a0) * outerR;
        const p2x = Math.cos(a1) * outerR;
        const p2y = Math.sin(a1) * outerR;

        g.beginPath();
        g.moveTo(tipX, tipY);
        g.lineTo(p1x, p1y);
        g.lineTo(p2x, p2y);
        g.closePath();

        if (ray.isInk) {
          g.globalAlpha = fade * 0.78;
          g.fillStyle = '#0c070b';
        } else if (ray.isWhite) {
          g.globalAlpha = fade * 0.72;
          g.fillStyle = '#fff8de';
        } else {
          g.globalAlpha = fade * 0.82;
          g.fillStyle = sl.color;
        }
        g.fill();
      }
      g.restore();
    }

    _drawMangaCalloutTag(g, cx, cy, text, opts = {}) {
      const fillTop = opts.fillTop || '#fff2a8';
      const fillBot = opts.fillBot || '#ffbc3b';
      const textCol = opts.textCol || '#1a0c08';
      const inkCol = opts.inkCol || '#120a0d';
      const fontSize = opts.fontSize || 12;
      const skew = opts.skew ?? 5;

      g.save();
      g.font = `1000 ${fontSize}px ${fonts}`;
      const tw = g.measureText ? g.measureText(text).width : text.length * fontSize;
      const pw = Math.ceil(tw) + 22;
      const ph = fontSize + 13;
      const safeX = clamp(cx, -182 + pw * 0.5, 182 - pw * 0.5);
      const safeY = clamp(cy, -158 + ph * 0.5, 148 - ph * 0.5);
      const x0 = safeX - pw * 0.5;
      const y0 = safeY - ph * 0.5;

      const traceSkew = (ox, oy) => {
        g.beginPath();
        g.moveTo(x0 + skew + ox, y0 + oy);
        g.lineTo(x0 + pw + ox, y0 + oy);
        g.lineTo(x0 + pw - skew + ox, y0 + ph + oy);
        g.lineTo(x0 + ox, y0 + ph + oy);
        g.closePath();
      };

      traceSkew(3, 3.5);
      g.fillStyle = 'rgba(10, 6, 10, 0.90)';
      g.fill();

      const grad = g.createLinearGradient(x0, y0, x0, y0 + ph);
      grad.addColorStop(0, fillTop);
      grad.addColorStop(1, fillBot);
      traceSkew(0, 0);
      g.fillStyle = grad;
      g.fill();
      g.lineWidth = 2.5;
      g.lineJoin = 'round';
      g.strokeStyle = inkCol;
      g.stroke();

      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (opts.lightText) {
        g.lineWidth = 2.6;
        g.strokeStyle = inkCol;
        g.strokeText(text, safeX, safeY + 0.5);
      }
      g.fillStyle = textCol;
      g.fillText(text, safeX, safeY + 0.5);
      g.restore();
    }

    _getTutorialState() {
      if (!this.tutorialGuide) return null;
      const step = this.tutorialGuide.step;
      const target = this.getTutorialTargetPoint();
      const pv = this.preview;
      const isDragging = !!(pv && pv.anchor);
      const hitsGapCup = !!(pv && pv.valid && pv.impacts && pv.impacts.some((x) => x.trigGapCup));
      const nearTarget = !!(isDragging && target && dist(pv.anchor.x, pv.anchor.y, target.x, target.y) <= 44);
      const lockedOn = hitsGapCup || (!!(pv && pv.valid) && nearTarget);
      return { step, target, pv, isDragging, hitsGapCup, nearTarget, lockedOn };
    }

    _drawTutorialGuideBase(g, now) {
      const ts = this._getTutorialState();
      if (!ts) return;

      if (ts.step === 1 && ts.target) {
        const { target, isDragging, lockedOn } = ts;
        const p1 = (now * 0.0012) % 1;
        const p2 = (now * 0.0012 + 0.5) % 1;
        const col = lockedOn ? '#5effc8' : '#ffd859';
        const ringRgba = lockedOn ? '94, 255, 200' : '255, 216, 89';

        g.save();
        for (const p of [p1, p2]) {
          const rr = 14 + p * 26;
          g.beginPath();
          g.arc(target.x, target.y, rr, 0, TAU);
          g.strokeStyle = `rgba(${ringRgba}, ${(1 - p) * 0.88})`;
          g.lineWidth = (lockedOn ? 3.2 : 2.6) * (1 - p * 0.45);
          g.stroke();
        }

        g.beginPath();
        g.arc(target.x, target.y, 13, 0, TAU);
        g.fillStyle = lockedOn ? 'rgba(18, 66, 54, 0.55)' : 'rgba(42, 24, 8, 0.52)';
        g.fill();
        g.strokeStyle = '#120a0d';
        g.lineWidth = 4.2;
        g.stroke();
        g.strokeStyle = col;
        g.lineWidth = 2.4;
        g.stroke();

        g.beginPath();
        g.arc(target.x, target.y, 4.2, 0, TAU);
        g.fillStyle = col;
        g.fill();

        if (!isDragging) {
          let pdx = target.nx || 0;
          let pdy = target.ny || 1;
          const pullMax = 76;
          let endX = target.x + pdx * pullMax;
          let endY = target.y + pdy * pullMax;
          if (Math.hypot(endX, endY) > LID_RADIUS - 14) {
            const toCenterX = -target.x;
            const toCenterY = 26 - target.y;
            const dLen = Math.hypot(toCenterX, toCenterY) || 1;
            pdx = pdx * 0.45 + (toCenterX / dLen) * 0.55;
            pdy = pdy * 0.45 + (toCenterY / dLen) * 0.55;
            const nLen = Math.hypot(pdx, pdy) || 1;
            pdx /= nLen;
            pdy /= nLen;
            endX = target.x + pdx * pullMax;
            endY = target.y + pdy * pullMax;
          }

          const cyc = (now * 0.00085) % 1;
          const pullFrac = cyc < 0.16 ? 0 : cyc < 0.72 ? easeOut((cyc - 0.16) / 0.56) : 1;
          const handAlpha = cyc > 0.84 ? 1 - (cyc - 0.84) / 0.16 : 1;
          const curX = lerp(target.x, endX, pullFrac);
          const curY = lerp(target.y, endY, pullFrac);

          g.save();
          g.globalAlpha = clamp(handAlpha, 0, 1);
          g.strokeStyle = '#120a0d';
          g.lineWidth = 5.2;
          g.setLineDash([7, 6]);
          g.lineDashOffset = -now * 0.035;
          g.beginPath();
          g.moveTo(curX, curY);
          g.lineTo(target.x, target.y);
          g.stroke();
          g.strokeStyle = '#ffe173';
          g.lineWidth = 2.8;
          g.stroke();
          g.setLineDash([]);

          if (pullFrac > 0.12) {
            const angToTarget = Math.atan2(target.y - curY, target.x - curX);
            const tipX = target.x - Math.cos(angToTarget) * 16;
            const tipY = target.y - Math.sin(angToTarget) * 16;
            g.save();
            g.translate(tipX, tipY);
            g.rotate(angToTarget);
            g.beginPath();
            g.moveTo(4, 0);
            g.lineTo(-10, -7.5);
            g.lineTo(-7, 0);
            g.lineTo(-10, 7.5);
            g.closePath();
            g.fillStyle = '#ffe173';
            g.strokeStyle = '#120a0d';
            g.lineWidth = 2.2;
            g.fill();
            g.stroke();
            g.restore();
          }

          const pressScale = cyc < 0.16 ? 0.85 + 0.15 * Math.sin((cyc / 0.16) * PI) : 1.0;
          g.beginPath();
          g.arc(curX, curY, 12 * pressScale, 0, TAU);
          g.fillStyle = 'rgba(255, 232, 128, 0.28)';
          g.fill();
          g.beginPath();
          g.arc(curX, curY, 6.8 * pressScale, 0, TAU);
          g.fillStyle = '#fff5cc';
          g.strokeStyle = '#120a0d';
          g.lineWidth = 2.4;
          g.fill();
          g.stroke();
          g.restore();
        }
        g.restore();
      } else if (ts.step === 2 && ts.pv && ts.pv.valid && ts.pv.sweet) {
        const ax = ts.pv.anchor.x;
        const ay = ts.pv.anchor.y;
        const pulse = (now * 0.0018) % 1;
        g.save();
        g.beginPath();
        g.arc(ax, ay, 18 + pulse * 22, 0, TAU);
        g.strokeStyle = `rgba(98, 255, 186, ${(1 - pulse) * 0.92})`;
        g.lineWidth = 3.2 * (1 - pulse * 0.45);
        g.stroke();
        g.restore();
      }
    }

    _drawTutorialGuideLabel(g, now) {
      const ts = this._getTutorialState();
      if (!ts) return;

      const bob = Math.sin(now * 0.006) * 2.2;
      if (ts.step === 1 && ts.target) {
        const { target, isDragging, lockedOn } = ts;
        const labelY = target.y < -82 ? target.y + 38 : target.y - 36;
        if (!isDragging) {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '瞄翘边金靶 · 向后拉灌风！', {
            fillTop: '#fff3a8', fillBot: '#ffb833', textCol: '#1b0d06', fontSize: 12
          });
        } else if (lockedOn) {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '风口锁定 · 松手掀翻！', {
            fillTop: '#b8ffea', fillBot: '#29d89c', textCol: '#07241a', fontSize: 12.5
          });
        } else {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '继续向后拉蓄力 · 瞄金靶灌风', {
            fillTop: '#ffe9a6', fillBot: '#f09d30', textCol: '#1c0e06', fontSize: 11.5
          });
        }
      } else if (ts.step === 2) {
        if (ts.pv && ts.pv.valid && ts.pv.sweet) {
          const ax = ts.pv.anchor.x;
          const ay = ts.pv.anchor.y;
          const tagY = ay < -86 ? ay + 44 : ay - 54;
          this._drawMangaCalloutTag(g, ax, tagY + bob, '巧劲 ×1.5 · 立刻松手！', {
            fillTop: '#c4ffe1', fillBot: '#28dc8a', textCol: '#062618', fontSize: 12.5
          });
        } else if (ts.pv && ts.pv.valid) {
          const ax = ts.pv.anchor.x;
          const ay = ts.pv.anchor.y;
          const tagY = ay < -86 ? ay + 44 : ay - 52;
          const band = ts.pv.sweetBand || SWEET_BAND_DEFAULT;
          const hint = ts.pv.power > band[1] ? '拉过头啦 · 略微收回进金绿窗！' : '继续拉 · 掐进 135ms 巧劲窗！';
          this._drawMangaCalloutTag(g, ax, tagY, hint, {
            fillTop: '#fff0a8', fillBot: '#f5ad31', textCol: '#1c0e06', fontSize: 11.5
          });
        }
      }
    }
  }

  host.V4Physics = {
    STYLES,
    LID_RADIUS,
    HOT_RIM_WIDTH,
    HOT_RIM_INNER_R,
    SOFT_MAGNET_RADIUS,
    SWEET_BAND_DEFAULT,
    SWEET_BAND_FAN,
    SWEET_BAND_WIDE,
    SWEET_BAND_ULTRA,
    inPuddle,
    inOilSpot,
    snapAimAnchor,
    computeComboXMult,
    computeBalatroTally,
    computeDynamicSweetBand,
    getCardFactionRoleMeta,
    evaluateLineupBondsFallback,
    resolveLineupBondContext,
    resolveMythResonance,
    evaluateShot,
    bestGapEdge,
    terrainRidgeLift,
    getProgressPct,
    resolveMod,
    resolveRelics,
    TableSim,
    PhysicsWorld: TableSim
  };
})(globalThis);
