/* 《这卡我炸定了》v4.2 · 10 级全出血精印卡面渲染器 + 28 张实体卡库 + 物理元素协同 / 手工改卡 / 街区法宝
 * 彻底继承 3.0 原版精品全出血卡面结构（金属渐变框 + 凌厉斜切标级 + 流派燕尾旗 + 厚描边斜体卡名 + 金属星芒底饰），
 * 并精细区分 10 级稀有度（N→SSR）工艺与伪标残卡电影感灰阶裂纹。
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const fonts = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  // 10 级金属边框调色板（每级 5 色金属渐变 + 深底印色 + 辉光）
  const GRADES = [
    { id: 'N',   idx: 0, label: 'N',   title: '普卡',     metal: ['#e6e4dc', '#9ba3ad', '#e8ecf0', '#5a6370', '#cfd4da'], ink: '#29323d', glow: '#9ba3ad', nameCol: '#f2f4f7' },
    { id: 'R',   idx: 1, label: 'R',   title: '铜精印',   metal: ['#fff0da', '#d4955a', '#ffe6c4', '#7e4820', '#e3b07b'], ink: '#42200a', glow: '#e0a064', nameCol: '#fff5e4' },
    { id: 'NR',  idx: 2, label: 'NR',  title: '镭射闪',   metal: ['#dffffc', '#59e2d8', '#fff7cc', '#187c82', '#95f5ec'], ink: '#0a3d42', glow: '#5be8db', nameCol: '#e8fffc' },
    { id: 'SR',  idx: 3, label: 'SR',  title: '银紫烫',   metal: ['#ffeacd', '#c796ff', '#fdf3ff', '#824cc4', '#ffebff'], ink: '#461e5e', glow: '#c997ff', nameCol: '#fff7ff' },
    { id: 'HR',  idx: 4, label: 'HR',  title: '浮雕稀',   metal: ['#f2e6ff', '#9c6bff', '#ffffff', '#4e2794', '#d8bdff'], ink: '#2e125c', glow: '#b084ff', nameCol: '#f7eeff' },
    { id: 'PR',  idx: 5, label: 'PR',  title: '满幅异画', metal: ['#ffe5ec', '#ff6e8f', '#fff3f6', '#a82246', '#ffadc0'], ink: '#570d23', glow: '#ff7b9b', nameCol: '#fff5f8' },
    { id: 'UR',  idx: 6, label: 'UR',  title: '碎钻烫金', metal: ['#fff9c2', '#ffc136', '#fffce0', '#bd6c08', '#ffeb82'], ink: '#6e3202', glow: '#ffcf4d', nameCol: '#fff4bc' },
    { id: 'SP',  idx: 7, label: 'SP',  title: '赛事特典', metal: ['#ffe9cc', '#ff7b36', '#fff6dc', '#a82c0e', '#ffba75'], ink: '#5c1405', glow: '#ff8542', nameCol: '#ffedd1' },
    { id: 'MR',  idx: 8, label: 'MR',  title: '黑金秘藏', metal: ['#f5d27a', '#2c2520', '#ffe9a8', '#14110f', '#d9a441'], ink: '#14110f', glow: '#f5ca64', nameCol: '#ffeaa8' },
    { id: 'SSR', idx: 9, label: 'SSR', title: '国运唯一', metal: ['#fff9b8', '#ffaa18', '#fffde0', '#c74c04', '#ffe975'], ink: '#7a2000', glow: '#ffb82e', nameCol: '#fff2ae' }
  ];

  const GRADE_MAP = Object.fromEntries(GRADES.map((g) => [g.id, g]));

  const MATERIALS = {
    thin:  { id: 'thin',  name: '薄纸', tag: '薄', color: '#84f5be', mass: 0.85, friction: 4.8, suction: 0.12, curlEase: 1.25 },
    thick: { id: 'thick', name: '厚卡', tag: '厚', color: '#a8e3ff', mass: 1.55, friction: 5.5, suction: 0.25, curlEase: 0.72 },
    film:  { id: 'film',  name: '覆膜', tag: '膜', color: '#64ece0', mass: 1.05, friction: 1.9, suction: 0.88, curlEase: 0.65 },
    iron:  { id: 'iron',  name: '铁卡', tag: '铁', color: '#ffca44', mass: 2.15, friction: 6.2, suction: 0.32, curlEase: 0.50 }
  };

  const SCHOOLS = {
    wind:   { id: 'wind',   key: '风', name: '掀风', color: '#59e7d4', ink: '#065c5c' },
    impact: { id: 'impact', key: '撞', name: '撞击', color: '#ffba49', ink: '#804108' },
    heavy:  { id: 'heavy',  key: '重', name: '重压', color: '#ff824d', ink: '#8c2814' },
    ember:  { id: 'ember',  key: '火', name: '爆燃', color: '#ff6e42', ink: '#942212' },
    volt:   { id: 'volt',   key: '雷', name: '霜电', color: '#cba3ff', ink: '#532688' },
    echo:   { id: 'echo',   key: '影', name: '接力', color: '#78f5a3', ink: '#125c30' }
  };

  // 9 种物理×元素构筑标签（#6 Synergy & #20 Systems That Collide）
  const TAGS = {
    wind:  { id: 'wind',  name: '借风', short: '风', color: '#59e7d4' },
    oil:   { id: 'oil',   name: '油膜', short: '油', color: '#d48cff' },
    fire:  { id: 'fire',  name: '火星', short: '火', color: '#ff6e42' },
    water: { id: 'water', name: '水润', short: '水', color: '#64d8ff' },
    volt:  { id: 'volt',  name: '静电', short: '电', color: '#cba3ff' },
    heavy: { id: 'heavy', name: '沉压', short: '重', color: '#ff9452' },
    iron:  { id: 'iron',  name: '铁皮', short: '铁', color: '#ffca44' },
    echo:  { id: 'echo',  name: '留场', short: '影', color: '#78f5a3' },
    blade: { id: 'blade', name: '锋刃', short: '刃', color: '#7eeada' }
  };

  // 6 组乘法级联物理×元素反应定义（#6 / #20）
  const SYNERGIES = [
    {
      id: 'oil_fire',
      name: '闪燃气爆',
      pair: '油膜 + 火星',
      tags: ['oil', 'fire'],
      mult: 2.2,
      color: '#ff7d3b',
      desc: '火系/爆燃或高速撞击触碰油膜，引爆垂直气爆 ×2.2 并掀翻邻卡'
    },
    {
      id: 'water_volt',
      name: '湿面感电',
      pair: '水洼 + 静电',
      tags: ['water', 'volt'],
      mult: 1.8,
      color: '#cba3ff',
      desc: '雷电命中水洼或湿卡，连环电弧 ×1.8 震翘全场湿卡并破除吸地'
    },
    {
      id: 'water_slice',
      name: '冰壶弹珠',
      pair: '水洼 + 斜切',
      tags: ['water', 'blade'],
      mult: 1.55,
      color: '#5be8db',
      desc: '斜切水洼或覆膜卡阻力锐减，超高速滑撞引发连环弹珠碰撞'
    },
    {
      id: 'gap_cup',
      name: '风口暴击',
      pair: '翘边 + 拱掌',
      tags: ['wind'],
      mult: 2.8,
      color: '#ffdf6b',
      desc: '拱掌拍在高翘边外侧，高压灌风直冲最高 ×2.8 风口暴击'
    },
    {
      id: 'iron_impact',
      name: '重震连环',
      pair: '铁皮 + 撞击',
      tags: ['iron', 'heavy'],
      mult: 1.75,
      color: '#ffca44',
      desc: '铁卡/贴铁重卡砸击或碰撞，以质量震波震翘并重伤周围卡阵'
    },
    {
      id: 'relay_sweep',
      name: '二段接力',
      pair: '留场 + 扫过',
      tags: ['echo'],
      mult: 2.0,
      color: '#78f5a3',
      desc: '气浪扫过己方留场垫脚卡，二段借力弹射 ×2.0 直斩最近目标'
    }
  ];
  const SYNERGY_MAP = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));

  // 6 种手工改卡词条（真实改变物理参数或追加系统碰撞标签！）
  const MODS = [
    {
      id: 'swallow_fold',
      name: '折燕尾角',
      short: '燕尾',
      color: '#59e7d4',
      addTags: ['wind'],
      phys: { gapBonus: 6, reachMult: 1.12, dmgMult: 1.1 },
      desc: '卡角折出燕尾导风槽：进风判定 +6°，气浪覆盖 +12%，追加「风」标签'
    },
    {
      id: 'iron_plate',
      name: '背面贴铁片',
      short: '贴铁',
      color: '#ffca44',
      addTags: ['iron', 'heavy'],
      phys: { massMult: 1.55, impactMult: 1.35, pryBonus: 5 },
      desc: '背面贴一层薄铁片：质量 ×1.55，撞击与砸卡传力 ×1.35，撬角 +5°，追加「铁/重」标签'
    },
    {
      id: 'talc_powder',
      name: '撒滑石粉',
      short: '滑粉',
      color: '#7eeada',
      addTags: ['blade'],
      phys: { suctionMult: 0.35, slideMult: 1.45, frictionMult: 0.65 },
      desc: '卡面抹满滑石粉：无视 65% 覆膜真空吸力，斜切推滑速度 ×1.45，追加「刃」标签'
    },
    {
      id: 'kerosene_coat',
      name: '刷煤油膜',
      short: '煤油',
      color: '#ff7d3b',
      addTags: ['oil', 'fire'],
      phys: { igniteOil: true, oilSplash: true, wakeMult: 1.25 },
      desc: '卡边刷薄层煤油：命中溅油并引爆闪燃气爆，尾流增幅 25%，追加「油/火」标签'
    },
    {
      id: 'copper_wire',
      name: '绕铜丝导电',
      short: '铜丝',
      color: '#cba3ff',
      addTags: ['volt'],
      phys: { conductVolt: true, wetMult: 1.3, curlBonus: 6 },
      desc: '卡缘绕一圈细铜丝：打进水洼/湿卡必触发连环感电，湿面增伤 30%，追加「电」标签'
    },
    {
      id: 'bounce_glue',
      name: '贴回弹胶',
      short: '弹胶',
      color: '#78f5a3',
      addTags: ['echo'],
      phys: { bounceMult: 1.45, relayMult: 1.45, collisionMult: 1.3 },
      desc: '背面贴橡皮回弹胶：撞沿反弹与碰撞传力大增，留场二段接力 ×1.45，追加「影」标签'
    }
  ];
  const MOD_MAP = Object.fromEntries(MODS.map((m) => [m.id, m]));

  // 6 件街区法宝（局内/长期被动改写物理规则）
  const RELICS = [
    {
      id: 'old_magnet',
      name: '旧磁铁',
      tag: '破铁重击',
      iconIdx: 1,
      tile: 4,
      color: '#ff9452',
      effect: { armorMult: 1.32, collisionMult: 1.25 },
      desc: '从旧喇叭拆下的磁铁：对厚卡与铁卡伤害 ×1.32，撞击传力 +25%'
    },
    {
      id: 'marble_jar',
      name: '弹珠罐',
      tag: '弹珠连撞',
      iconIdx: 2,
      tile: 5,
      color: '#5be8db',
      effect: { collisionMult: 1.55, bankMult: 1.55, pushMult: 1.22 },
      desc: '装满玻璃弹珠的铁罐：撞卡与撞沿伤害 ×1.55，卡片推滑初速 +22%'
    },
    {
      id: 'jade_gourd',
      name: '青玉葫芦',
      tag: '回旋尾流',
      iconIdx: 3,
      tile: 6,
      color: '#78f5a3',
      effect: { wakeRadiusMult: 1.28, wakeDmgMult: 1.35, multiFlipBonus: 0.18 },
      desc: '小卖部玻璃柜镇摊物件：翻卡尾流范围 +28%、尾流伤害 ×1.35，多翻越震越猛'
    },
    {
      id: 'iron_beads',
      name: '铁念珠',
      tag: '重震连环',
      iconIdx: 0,
      tile: 3,
      color: '#ffca44',
      effect: { heavyFlipShock: true, shockDmg: 32, shockCurl: 10 },
      desc: '沉甸甸的乌铁珠串：每翻掉厚卡、铁卡或阵眼卡，向全场再震一圈重波并撬翘 +10°'
    },
    {
      id: 'folding_fan',
      name: '折扇',
      tag: '巧劲扩窗',
      iconIdx: 4,
      tile: 7,
      color: '#ffdf6b',
      effect: { wideSweet: true, windMult: 1.22 },
      desc: '凉亭借风竹骨折扇：巧劲完美窗口扩宽至 62%~94%，拱掌与风系伤害 ×1.22'
    },
    {
      id: 'chalk_dust',
      name: '粉笔灰',
      tag: '防滑巧劲',
      iconIdx: 5,
      tile: 8,
      color: '#d8e9ff',
      effect: { pryBonus: 5, sweetBonus: 0.2 },
      desc: '讲台蹭来的半盒白粉笔灰：出拍不打滑，所有手法撬角 +5°，巧劲暴击倍率再 +0.20×'
    }
  ];
  const RELIC_MAP = Object.fromEntries(RELICS.map((r) => [r.id, r]));

  // 28 张实体卡库（覆盖 N / R / NR / SR / HR / PR / UR / SP / MR + 4 张伪标残卡 → 国运 SSR）
  const CARDS = [
    // N 普卡 (4)
    { id: 'n_bear',       name: '黑熊精',   grade: 'N',  mat: 'thick', school: 'heavy',  tags: ['heavy'],          sheet: 'fire',     tile: 5, power: 18,  flavor: '小卖部五毛包常客，纸板厚实，石头爱拿来垫底。', perk: '扣角撬边额外增加 6° 翘角' },
    { id: 'n_fish',       name: '沙悟净',   grade: 'N',  mat: 'thin',  school: 'wind',   tags: ['wind', 'water'],  sheet: 'wind',     tile: 6, power: 14,  flavor: '薄纸轻卡，边角吃风，最适合练拱掌。', perk: '拱掌气浪范围扩大 14%' },
    { id: 'n_wind',       name: '黄风怪',   grade: 'N',  mat: 'thin',  school: 'wind',   tags: ['wind'],           sheet: 'wind',     tile: 4, power: 16,  flavor: '进风口大，顺缝一吹能带起一片尘土。', perk: '进风钻缝系数提升 18%' },
    { id: 'n_bug',        name: '九头虫',   grade: 'N',  mat: 'film',  school: 'volt',   tags: ['water', 'oil'],   sheet: 'fire',     tile: 6, power: 19,  flavor: '亮面滑卡，沾上水洼滑得像泥鳅。', perk: '水洼内滑动阻力大幅下降' },

    // R 铜精印 (4)
    { id: 'r_horse',      name: '白龙马',   grade: 'R',  mat: 'film',  school: 'impact', tags: ['blade', 'water'], sheet: 'wind',     tile: 1, power: 34,  flavor: '阿满最爱的铜边滑卡，侧切撞卡极其凶狠。', perk: '斜切推力提升 35%，撞卡传力大增' },
    { id: 'r_pig',        name: '猪八戒',   grade: 'R',  mat: 'thick', school: 'heavy',  tags: ['heavy', 'oil'],   sheet: 'wind',     tile: 5, power: 36,  flavor: '粘过两层硬纸板，拍下去井盖嗡嗡震。', perk: '震地波令周围卡集体微翘' },
    { id: 'r_thunder',    name: '雷公',     grade: 'R',  mat: 'thin',  school: 'volt',   tags: ['volt', 'wind'],   sheet: 'thunder',  tile: 6, power: 38,  flavor: '遇上雨后水洼居然真的会劈啪引电。', perk: '水洼感电，震起全水洼贴地卡' },
    { id: 'r_flash',      name: '电母',     grade: 'R',  mat: 'film',  school: 'volt',   tags: ['volt', 'blade'],  sheet: 'thunder',  tile: 7, power: 35,  flavor: '反光刺眼，专破贴地吸真空的覆膜卡。', perk: '无视覆膜卡半数真空减伤' },

    // NR 镭射闪 (4)
    { id: 'nr_fire',      name: '红孩儿',   grade: 'NR', mat: 'thin',  school: 'ember',  tags: ['fire'],           sheet: 'fire',     tile: 2, power: 54,  flavor: '斜着太阳看带彩虹镭射光，翻面带火浪。', perk: '翻卡瞬间爆燃，震翻邻近翘边卡' },
    { id: 'nr_axe',       name: '巨灵神',   grade: 'NR', mat: 'iron',  school: 'heavy',  tags: ['iron', 'heavy'],  sheet: 'fire',     tile: 4, power: 58,  flavor: '铁皮压边款，甩出去能把整摞叠卡砸散。', perk: '飞卡砸击动量提升 45%' },
    { id: 'nr_rain',      name: '雨师',     grade: 'NR', mat: 'film',  school: 'volt',   tags: ['water', 'volt'],  sheet: 'moon',     tile: 4, power: 52,  flavor: '雨桐套了两层透明膜，平拍几乎纹丝不动。', perk: '斜切破膜并溅射感电水花' },
    { id: 'nr_oil',       name: '火德星君', grade: 'NR', mat: 'film',  school: 'ember',  tags: ['oil', 'fire'],    sheet: 'fire',     tile: 3, power: 56,  flavor: '红漆油亮镭射卡，擦过井盖油膜瞬间轰出火柱。', perk: '命中溅油并直接引爆油膜闪燃气爆' },

    // SR 银紫烫 (4)
    { id: 'sr_bull',      name: '牛魔王',   grade: 'SR', mat: 'iron',  school: 'impact', tags: ['iron', 'fire'],   sheet: 'fire',     tile: 1, power: 78,  flavor: '银紫烫边稀卡，撞到井沿反弹越撞越猛。', perk: '撞击井沿反弹不减速' },
    { id: 'sr_fan',       name: '铁扇公主', grade: 'SR', mat: 'thin',  school: 'wind',   tags: ['wind', 'fire'],   sheet: 'wind',     tile: 3, power: 80,  flavor: '一掌掀起旋风，翘边卡遇上直接起飞。', perk: '掀翻后向四周再刮二段上升气流' },
    { id: 'sr_bird',      name: '精卫',     grade: 'SR', mat: 'thick', school: 'echo',   tags: ['echo', 'wind'],   sheet: 'moon',     tile: 1, power: 76,  flavor: '韧性十足，留在场上可借力二次弹射。', perk: '飞卡留场接力伤害翻倍' },
    { id: 'sr_roc',       name: '金翅大鹏', grade: 'SR', mat: 'thin',  school: 'wind',   tags: ['wind', 'blade'],  sheet: 'wind',     tile: 2, power: 84,  flavor: '双翼裁风如刃，贴地斜切能横穿整个井盖。', perk: '斜切风刃加长并触发水洼冰壶滑撞' },

    // HR 浮雕稀 (2)
    { id: 'hr_bow',       name: '后羿',     grade: 'HR', mat: 'thick', school: 'impact', tags: ['blade', 'fire'],  sheet: 'creation', tile: 1, power: 112, flavor: '立体浮雕压纹，文具街镇店珍藏。', perk: '斜切风道加长，贯穿远端目标' },
    { id: 'hr_zhurong',   name: '祝融',     grade: 'HR', mat: 'thick', school: 'ember',  tags: ['fire', 'oil'],    sheet: 'creation', tile: 3, power: 118, flavor: '赤金火纹浮雕，沾到一滴煤油便能连环闪燃。', perk: '翻卡爆发广域烈焰，连环引燃全场油膜' },

    // PR 满幅异画 (2)
    { id: 'pr_snake',     name: '白素贞',   grade: 'PR', mat: 'film',  school: 'volt',   tags: ['water', 'volt'],  sheet: 'lake',     tile: 0, power: 138, flavor: '满幅特种异画纸，触手冰凉极滑。', perk: '切风附带霜电破防' },
    { id: 'pr_leizhenzi', name: '雷震子',   grade: 'PR', mat: 'thin',  school: 'volt',   tags: ['volt', 'wind'],   sheet: 'thunder',  tile: 0, power: 144, flavor: '风雷双翼异画卡，打进水洼电弧串成整张雷网。', perk: '感电电弧范围大幅扩大并追加风力掀角' },

    // UR 碎钻烫金 (2)
    { id: 'ur_axe',       name: '盘古',     grade: 'UR', mat: 'iron',  school: 'heavy',  tags: ['iron', 'heavy'],  sheet: 'creation', tile: 0, power: 185, flavor: '碎钻烫金重卡，扣角一砸半桌起翘。', perk: '扣角震波扩大，无视叠压减伤' },
    { id: 'ur_xiangyu',   name: '项羽',     grade: 'UR', mat: 'iron',  school: 'heavy',  tags: ['iron', 'heavy'],  sheet: 'history',  tile: 1, power: 192, flavor: '烫金玄铁霸王重卡，撞上邻卡震得半桌同时弹起。', perk: '重震连环伤害翻倍，撞卡震翻周围残血卡' },

    // SP 赛事特典 (1)
    { id: 'sp_fan',       name: '诸葛亮',   grade: 'SP', mat: 'thin',  school: 'wind',   tags: ['wind', 'echo'],   sheet: 'history',  tile: 3, power: 220, flavor: '赛事折光特典，借风放大一切进风口。', perk: '翘边暴击倍率大幅提高，巧劲窗口加宽' },

    // MR 黑金秘藏 (1)
    { id: 'mr_sword',     name: '韩信',     grade: 'MR', mat: 'iron',  school: 'echo',   tags: ['echo', 'blade'],  sheet: 'history',  tile: 0, power: 290, flavor: '黑金秘藏，手感沉重如冷铁。', perk: '飞卡留场与借力爆发成倍提升' },

    // 主角特质：4 张伪标残卡（灰阶石雕质感 + N?/R? 廉价标签 + 暗金裂纹，剥壳逐阶升至国运 SSR）
    {
      id: 'fake_wukong',
      isFake: true,
      fakeName: '一块石头',
      fakeTag: '战力 0',
      fakeHint: '被机器印成 0 战力废卡，掂在手里却沉得像块铁，边缝透出一丝金芒。',
      name: '孙悟空',
      grade: 'N',
      stages: [
        { grade: 'N',   title: '一块石头', tag: 'N? 异样残卡', desc: '机器误标为 0 战力废卡，但重量反常、边缘微烫。' },
        { grade: 'SR',  title: '石猴初醒', tag: '一阶揭膜',   desc: '假漆剥落一角！砸卡震出金色涟漪，轻松打穿高阶卡。' },
        { grade: 'UR',  title: '齐天大圣', tag: '二阶识名',   desc: '金箍横扫！任意手法引动强气浪与撞击，叠卡一击散架。' },
        { grade: 'SSR', title: '孙悟空',   tag: '国运真身',   desc: '国运唯一级真身觉醒！出招显大圣金影，掀翻全场引爆连翻！' }
      ],
      mat: 'iron',
      school: 'ember',
      tags: ['fire', 'iron'],
      sheet: 'fire',
      tile: 0,
      power: 0,
      truePower: 999,
      perk: '伪标残卡 · 亲手擦漆可逐阶觉醒为国运 SSR'
    },
    {
      id: 'fake_nuwa',
      isFake: true,
      fakeName: '补锅姑娘',
      fakeTag: '战力 0',
      fakeHint: '一毛筐里没人要的灰卡，可那五块石头在逆光下隐约流光。',
      name: '女娲',
      grade: 'N',
      stages: [
        { grade: 'N',   title: '补锅姑娘', tag: 'N? 异样残卡', desc: '被嫌弃的三毛灰卡，却总能把旁边厚卡悄悄震松。' },
        { grade: 'SR',  title: '五色石影', tag: '一阶揭膜',   desc: '漆面剥落！出拍溅射灵石冲击，令贴地卡自行翘角。' },
        { grade: 'UR',  title: '补天神女', tag: '二阶识名',   desc: '五色神光点砸硬卡，制造绝佳进风口。' },
        { grade: 'SSR', title: '女娲',     tag: '国运真身',   desc: '国运唯一级！无视真空吸附与铁壁，连环掀翻全场！' }
      ],
      mat: 'thick',
      school: 'volt',
      tags: ['volt', 'heavy'],
      sheet: 'sky',
      tile: 0,
      power: 0,
      truePower: 999,
      perk: '伪标残卡 · 五色石自动撬起全场贴地卡'
    },
    {
      id: 'fake_nezha',
      isFake: true,
      fakeName: '卖轮子的',
      fakeTag: '战力 0',
      fakeHint: '被错归进交通道具类的旧卡，搓开卡角时指尖莫名发烫。',
      name: '哪吒',
      grade: 'N',
      stages: [
        { grade: 'N',   title: '卖轮子的', tag: 'N? 异样残卡', desc: '图鉴标成修车道具，滑行撞击却快得离谱。' },
        { grade: 'SR',  title: '风火双轮', tag: '一阶揭膜',   desc: '假漆烧焦剥落！滑过之处自带爆燃火浪。' },
        { grade: 'UR',  title: '三坛海会', tag: '二阶识名',   desc: '火环连撞，专收已经翘边的厚卡与铁卡。' },
        { grade: 'SSR', title: '哪吒',     tag: '国运真身',   desc: '国运唯一级！风火轮踏碎井盖，火浪连环引爆整桌！' }
      ],
      mat: 'film',
      school: 'ember',
      tags: ['fire', 'blade'],
      sheet: 'fire',
      tile: 8,
      power: 0,
      truePower: 999,
      perk: '伪标残卡 · 滑行燃火，撞卡引爆气浪'
    },
    {
      id: 'fake_erlang',
      isFake: true,
      fakeName: '遛狗的',
      fakeTag: '战力 1',
      fakeHint: '印得灰蒙蒙的路人卡，额头中间那道竖纹晃动时却闪过银光。',
      name: '二郎神',
      grade: 'R',
      stages: [
        { grade: 'R',   title: '遛狗的',   tag: 'R? 异样残卡', desc: '不起眼的街坊卡，平拍覆盖范围却比常卡宽一圈。' },
        { grade: 'SR',  title: '清源真君', tag: '一阶揭膜',   desc: '气浪大幅加宽，轻松扫穿散落卡阵。' },
        { grade: 'UR',  title: '天眼破阵', tag: '二阶识名',   desc: '洞穿一切覆膜真空吸附与叠压减伤。' },
        { grade: 'SSR', title: '二郎神',   tag: '国运真身',   desc: '国运唯一级！天眼洞开，破防收割全场！' }
      ],
      mat: 'thick',
      school: 'wind',
      tags: ['wind', 'blade'],
      sheet: 'wind',
      tile: 0,
      power: 1,
      truePower: 999,
      perk: '伪标残卡 · 天眼洞穿贴地吸附'
    }
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));
  const images = {};
  const texCache = new Map();

  async function loadImages(basePath = '../web/assets/') {
    const names = [
      'board', 'kiosk', 'hands', 'back', 'pack', 'packlake', 'packsky', 'packtime',
      'effects', 'rivals', 'relics', 'fire', 'wind', 'thunder', 'creation', 'moon', 'sky', 'lake', 'history'
    ];
    await Promise.all(names.map((key) => new Promise((resolve) => {
      const im = new Image();
      im.onload = () => { images[key] = im; resolve(); };
      im.onerror = () => { resolve(); };
      im.src = basePath + key + '.webp';
    })));
  }

  function poly(g, pts, fill, stroke, lw = 1) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw; g.strokeStyle = stroke; g.stroke(); }
  }

  function box(g, x, y, w, h, r, fill, stroke, lw = 1) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }

  function star(g, x, y, r, n, color, inner = 0.47) {
    const pts = [];
    for (let i = 0; i < 2 * n; i++) {
      const a = (PI * i) / n - PI * 0.5;
      pts.push([x + r * Math.cos(a) * (i % 2 ? inner : 1), y + r * Math.sin(a) * (i % 2 ? inner : 1)]);
    }
    poly(g, pts, color);
  }

  function strokeText(g, s, x, y, size, color, edge, lw = 3) {
    g.font = `1000 ${size}px ${fonts}`;
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (edge) { g.lineWidth = lw; g.strokeStyle = edge; g.strokeText(s, x, y); }
    g.fillStyle = color;
    g.fillText(s, x, y);
  }

  function displayInfo(card, peelStage = 0) {
    if (!card.isFake) {
      return {
        grade: card.grade,
        gradeObj: GRADE_MAP[card.grade],
        title: card.name,
        tag: GRADE_MAP[card.grade].title,
        power: card.power,
        isDisguised: false
      };
    }
    const st = card.stages[Math.min(3, Math.max(0, peelStage))];
    return {
      grade: st.grade,
      gradeObj: GRADE_MAP[st.grade],
      title: st.title,
      tag: st.tag,
      power: peelStage === 0 ? card.power : peelStage === 1 ? 88 : peelStage === 2 ? 210 : card.truePower,
      isDisguised: peelStage === 0
    };
  }

  /* 100% 沿用原版 3.0 精良全出血卡面构图（320×448 高清） */
  function renderCardTexture(card, opts = {}) {
    const peelStage = opts.peelStage ?? 0;
    const forceBack = !!opts.back;
    const showAnomaly = opts.showAnomaly !== false;
    const modObj = opts.modId ? MOD_MAP[opts.modId] || null : null;

    const key = forceBack
      ? 'BACK_ORIG'
      : `${card.id}_p${peelStage}_a${showAnomaly ? 1 : 0}${modObj ? `_m${modObj.id}` : ''}`;
    if (texCache.has(key)) return texCache.get(key);
    if (texCache.size > 112) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 448;
    const g = cv.getContext('2d');
    g.scale(1.6, 1.6);
    g.lineJoin = 'round';

    if (forceBack) {
      box(g, 1, 1, 198, 278, 9, null);
      g.save();
      g.clip();
      if (images.back) g.drawImage(images.back, 0, 0, 200, 280);
      else { g.fillStyle = '#241418'; g.fillRect(0, 0, 200, 280); }
      g.restore();
      box(g, 2, 2, 196, 276, 8, null, '#ffcf6c', 3);
      texCache.set(key, cv);
      return cv;
    }

    const info = displayInfo(card, peelStage);
    const gr = info.gradeObj;
    const sch = SCHOOLS[card.school];
    const isDisguised = info.isDisguised;

    // 1. 金属外框渐变（严格复刻原版精致金属反光）
    const ramp = g.createLinearGradient(10, 0, 182, 280);
    const palette = isDisguised ? ['#d8d4c8', '#7d7a72', '#dedbd2', '#4a4741', '#bab6aa'] : gr.metal;
    palette.forEach((v, i) => ramp.addColorStop(i / 4, v));

    box(g, 1.5, 1.5, 197, 277, 10, ramp, '#1c100b', 3);
    box(g, 7, 7, 186, 266, 5, '#1d1919', '#3a2517', 2);

    // 2. 全出血插画区（10, 10, 180, 259 —— 绝不截断！）
    g.save();
    const pad = gr.id === 'PR' || gr.id === 'SSR' ? 6 : 10;
    box(g, pad, pad, 200 - pad * 2, 280 - pad * 2 - 1, 3, null);
    g.clip();

    const sheetImg = images[card.sheet];
    if (sheetImg) {
      const cw = sheetImg.width / 3;
      const ch = sheetImg.height / 3;
      const tx = (card.tile % 3) * cw;
      const ty = Math.floor(card.tile / 3) * ch;
      if (isDisguised) {
        // 电影感灰阶旧卡（呼应原版灰卡的高级质感！）
        g.filter = 'grayscale(100%) contrast(106%) brightness(88%)';
      } else if (gr.idx === 0) {
        g.filter = 'saturate(84%) contrast(96%)';
      } else {
        g.filter = 'none';
      }
      g.drawImage(sheetImg, tx + 5, ty + 5, cw - 10, ch - 10, pad, pad - 2, 200 - pad * 2, 280 - pad * 2 + 4);
      g.filter = 'none';
    }

    // 底部柔和压暗承托卡名（完全沿用原版）
    const shadow = g.createLinearGradient(0, 154, 0, 272);
    shadow.addColorStop(0, '#10071100');
    shadow.addColorStop(0.64, '#10070d8c');
    shadow.addColorStop(1, '#090409f2');
    g.fillStyle = shadow;
    g.fillRect(pad, 152, 200 - pad * 2, 122);

    // 稀有度专属扫光工艺
    if (!isDisguised) {
      if (gr.id === 'NR' || gr.id === 'SP') {
        const holo = g.createLinearGradient(0, 10, 180, 250);
        holo.addColorStop(0.18, '#fff0');
        holo.addColorStop(0.38, '#72fff22e');
        holo.addColorStop(0.52, '#ffb5f026');
        holo.addColorStop(0.66, '#fff0');
        g.fillStyle = holo;
        g.fillRect(8, 8, 184, 264);
      } else {
        const sweep = g.createLinearGradient(0, 5, 160, 252);
        sweep.addColorStop(0, '#ffffff10');
        sweep.addColorStop(0.14, '#fff0');
        sweep.addColorStop(0.62, '#fff0');
        sweep.addColorStop(0.73, gr.idx >= 6 ? '#fff7ca38' : '#ffffff16');
        sweep.addColorStop(0.82, '#fff0');
        g.fillStyle = sweep;
        g.fillRect(8, 8, 184, 264);
      }
      // HR 浮雕细框
      if (gr.id === 'HR') {
        g.strokeStyle = 'rgba(255,255,255,0.28)';
        g.lineWidth = 1.6;
        g.strokeRect(14, 14, 172, 252);
      }
    } else if (showAnomaly) {
      // 伪标残卡：主角直觉可见的右下暗金微光裂纹（克制且高级！）
      g.save();
      g.strokeStyle = '#ffd55e';
      g.shadowColor = '#ffaa1e';
      g.shadowBlur = 9;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(188, 166);
      g.lineTo(171, 184);
      g.lineTo(177, 194);
      g.lineTo(157, 212);
      g.stroke();
      g.restore();
    }
    g.restore();

    // 3. 左上角：原版凌厉斜切等级牌（支持 10 级长度自适应）
    const lbl = isDisguised ? `${gr.label}?` : gr.label;
    const gw = lbl.length >= 3 ? 75 : lbl.length === 2 ? 59 : 46;
    const badgeInk = isDisguised ? '#3d3a34' : gr.ink;
    poly(g, [[5, 5], [gw + 10, 5], [gw - 1, 37], [5, 41]], badgeInk, ramp, 2);
    g.save();
    g.translate(gw * 0.5 + 4, 23);
    g.transform(1, 0, -0.13, 1, 0, 0);
    strokeText(g, lbl, 0, 0, lbl.length >= 3 ? 23 : 24, isDisguised ? '#f5e4a8' : palette[2], badgeInk, 2);
    g.restore();

    // 4. 右上角：原版流派燕尾旗
    poly(g, [[155, 8], [191, 8], [191, 49], [173, 42], [155, 49]], isDisguised ? '#3a3733' : sch.ink, ramp, 1.8);
    strokeText(g, sch.key, 173, 26, 20, '#fffce7', '#210906', 2);

    // 5. 底部原版斜体霸气卡名
    g.save();
    g.translate(101, 231);
    g.transform(1, -0.049, -0.12, 1, 0, 0);
    const sz = info.title.length > 4 ? 27 : info.title.length > 3 ? 33 : 40;
    strokeText(g, info.title, 0, 0, sz, isDisguised ? '#e8e2d4' : gr.nameCol, '#100b10', 6);
    g.restore();

    // 6. 原版底部金属双翼与星芒底饰
    for (const side of [1, -1]) {
      g.save();
      g.translate(100, 259);
      g.scale(side, 1);
      poly(g, [[4, 0], [24, -1], [69, -1], [83, -13], [83, -4], [76, 1], [19, 1]], ramp);
      star(g, 29, 0, 4, 4, palette[1]);
      g.restore();
    }
    poly(g, [[94, 259], [100, 254], [106, 259], [100, 264]], ramp);

    // 7. 可选：手工改卡金属小印记（仅显式传入 modId 时浮在左上等级牌下方，绝不破坏全出血插画！）
    if (modObj) {
      poly(g, [[9, 44], [55, 44], [49, 63], [9, 63]], '#0f1826e6', modObj.color, 1.6);
      strokeText(g, modObj.short, 30, 53.5, 11.5, modObj.color, '#0a0f18', 2);
    }

    texCache.set(key, cv);
    return cv;
  }

  function paintPreview(canvas, card, opts = {}) {
    const tex = renderCardTexture(card, opts);
    canvas.width = tex.width;
    canvas.height = tex.height;
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.drawImage(tex, 0, 0);
  }

  host.V4Cards = {
    GRADES,
    GRADE_MAP,
    MATERIALS,
    SCHOOLS,
    TAGS,
    SYNERGIES,
    SYNERGY_MAP,
    MODS,
    MOD_MAP,
    RELICS,
    RELIC_MAP,
    CARDS,
    CARD_MAP,
    images,
    loadImages,
    displayInfo,
    renderCardTexture,
    paintPreview
  };
})(globalThis);
