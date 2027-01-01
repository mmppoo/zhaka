/* 《这卡我炸定了》v4.0 原型 · 10 级实体卡库、伪标破壳与纸卡程序化质感渲染
 * 重点解决：
 * 1. 卡级细分为 10 级（N/R/NR/SR/HR/PR/UR/SP/MR/SSR），SSR 仅作国运传说与伪标终极觉醒
 * 2. 统一纸卡印刷感（纸纹、裁切磨损、不同级别实体工艺），避免页游立绘割裂感
 * 3. 主角「慧眼识伪标」：表面印 N/R 廉价外号与战力 0，真身藏在漆面之下
 */
(function (host) {
  'use strict';

  const GRADES = [
    { id: 'N',   idx: 0, label: 'N',   title: '地摊白卡', bg: '#e8e2d0', rim: '#b8ae96', text: '#4a4337', glow: null,       craft: 'paper'  },
    { id: 'R',   idx: 1, label: 'R',   title: '铜边精印', bg: '#d9a472', rim: '#8f5932', text: '#3d1e0c', glow: '#e7a96d',  craft: 'copper' },
    { id: 'NR',  idx: 2, label: 'NR',  title: '镭射闪膜', bg: '#8ee3db', rim: '#2f8c8c', text: '#0b3838', glow: '#6ef2e6',  craft: 'holo'   },
    { id: 'SR',  idx: 3, label: 'SR',  title: '银烫稀卡', bg: '#d8e3f5', rim: '#6b7fa8', text: '#1d2a44', glow: '#b6d0ff',  craft: 'silver' },
    { id: 'HR',  idx: 4, label: 'HR',  title: '立体浮雕', bg: '#d7b2ff', rim: '#7b48b8', text: '#2e1354', glow: '#cf9eff',  craft: 'emboss' },
    { id: 'PR',  idx: 5, label: 'PR',  title: '满幅异画', bg: '#ff96a8', rim: '#b33252', text: '#450a18', glow: '#ff8da4',  craft: 'full'   },
    { id: 'UR',  idx: 6, label: 'UR',  title: '碎钻烫金', bg: '#ffdf78', rim: '#c47b14', text: '#4d2800', glow: '#ffd659',  craft: 'gold'   },
    { id: 'SP',  idx: 7, label: 'SP',  title: '赛事特典', bg: '#ff9c54', rim: '#a83316', text: '#3e0c02', glow: '#ff8438',  craft: 'prism'  },
    { id: 'MR',  idx: 8, label: 'MR',  title: '黑金秘藏', bg: '#262120', rim: '#f0c365', text: '#ffe7a6', glow: '#ffcf6b',  craft: 'obsidian'},
    { id: 'SSR', idx: 9, label: 'SSR', title: '国运唯一', bg: '#fff3b8', rim: '#ff7714', text: '#571200', glow: '#ffae2b',  craft: 'mythic' }
  ];

  const GRADE_MAP = Object.fromEntries(GRADES.map((g) => [g.id, g]));

  // 4 种实体物理材质，直接参与 2.5D 空气动力学与碰撞物理！
  const MATERIALS = {
    thin:  { id: 'thin',  name: '薄纸卡', tag: '薄', color: '#e6dec5', mass: 0.85, friction: 4.8, suction: 0.12, curlEase: 1.25, tip: '轻而吃风，小缝即可掀翻' },
    thick: { id: 'thick', name: '加厚卡', tag: '厚', color: '#9cd7ff', mass: 1.55, friction: 5.5, suction: 0.25, curlEase: 0.72, tip: '沉重难吹，需先扣角撬边或砸击' },
    film:  { id: 'film',  name: '覆膜滑卡', tag: '膜', color: '#6ff2e4', mass: 1.05, friction: 1.9, suction: 0.88, curlEase: 0.65, tip: '贴地吸真空且极滑，平拍不动，用斜切推滑借凸纹' },
    iron:  { id: 'iron',  name: '铁皮重卡', tag: '铁', color: '#f2b866', mass: 2.15, friction: 6.2, suction: 0.32, curlEase: 0.50, tip: '超重硬骨头，适合当炮弹撞散卡堆' }
  };

  // 流派标签（与物理机制联动）
  const SCHOOLS = {
    wind:    { id: 'wind',    name: '掀风', color: '#5be6d4', desc: '放大翘边进风，翻卡带起二次上升气流' },
    impact:  { id: 'impact',  name: '撞击', color: '#ffb84d', desc: '推滑撞卡传力倍增，把井盖打成弹珠台' },
    heavy:   { id: 'heavy',   name: '重压', color: '#ff7a52', desc: '砸边震翘范围加大，专克厚卡与叠堆' },
    ember:   { id: 'ember',   name: '爆燃', color: '#ff5238', desc: '翻卡或高速碰撞触发垂直气爆掀翻邻卡' },
    volt:    { id: 'volt',    name: '霜电', color: '#c48cff', desc: '水渍与覆膜感电，震起整片贴地卡的翘角' },
    echo:    { id: 'echo',    name: '接力', color: '#78ff9b', desc: '飞卡留场不消失，下一拍扫过触发二段接力' }
  };

  // 精选原型卡池（复用 web/assets/*.webp 3x3 精灵图集，加实体纸卡包装）
  // sheet 对应 ../web/assets/{sheet}.webp，tile 0~8
  const CARDS = [
    // --- 普通小区常见卡（N / R / NR / SR）---
    { id: 'n_bear',    name: '黑风壮汉',   grade: 'N',  mat: 'thick', school: 'heavy',  sheet: 'fire',      tile: 5, power: 18, flavor: '小卖部五毛包常客，纸板挺厚实，小朋友拿来当盾牌。', perk: '扣角撬边额外加 6° 翘角' },
    { id: 'n_fish',    name: '河滩老沙',   grade: 'N',  mat: 'thin',  school: 'wind',   sheet: 'wind',      tile: 6, power: 14, flavor: '边角有点毛，但风口大，拿来练拱掌很顺手。', perk: '拱掌气浪范围 +14%' },
    { id: 'n_wind',    name: '风箱小子',   grade: 'N',  mat: 'thin',  school: 'wind',   sheet: 'wind',      tile: 4, power: 16, flavor: '吹牛能吹翻井盖，其实经常把自己先吹跑。', perk: '进风钻缝系数 +18%' },
    { id: 'n_bug',     name: '九头水怪',   grade: 'N',  mat: 'film',  school: 'volt',   sheet: 'fire',      tile: 6, power: 19, flavor: '表面刷了一层亮漆，沾点水滑得像泥鳅。', perk: '在水洼里滑动几乎无阻力' },
    { id: 'r_horse',   name: '白龙快马',   grade: 'R',  mat: 'film',  school: 'impact', sheet: 'wind',      tile: 1, power: 34, flavor: '阿满最爱用来侧切撞卡的铜边卡，滑得飞快。', perk: '斜切推力 +35%，撞卡传力提升' },
    { id: 'r_pig',     name: '大肚天蓬',   grade: 'R',  mat: 'thick', school: 'heavy',  sheet: 'wind',      tile: 5, power: 36, flavor: '石头拿两层挂历纸粘加厚过，拍下去震得手麻。', perk: '震地波令周围卡集体轻翘' },
    { id: 'r_thunder', name: '闷雷阿公',   grade: 'R',  mat: 'thin',  school: 'volt',   sheet: 'thunder',   tile: 6, power: 38, flavor: '印着一对铁锤，碰上湿地面居然真会噼啪响。', perk: '水洼感电，把湿卡震出 16° 翘角' },
    { id: 'r_flash',   name: '电镜阿母',   grade: 'R',  mat: 'film',  school: 'volt',   sheet: 'thunder',   tile: 7, power: 35, flavor: '卡面反光晃眼，专门用来切贴地的覆膜卡。', perk: '破除覆膜卡 50% 真空吸附' },
    { id: 'nr_fire',   name: '红缨小将',   grade: 'NR', mat: 'thin',  school: 'ember',  sheet: 'fire',      tile: 2, power: 54, flavor: '在太阳下斜着看有彩虹条！小区里谁抽到都要显摆半天。', perk: '翻卡瞬间带起爆燃上升气流' },
    { id: 'nr_axe',    name: '双斧门神',   grade: 'NR', mat: 'iron',  school: 'heavy',  sheet: 'fire',      tile: 4, power: 58, flavor: '限量铁皮压边款，放书包里叮当响。', perk: '飞卡砸击动量 +45%，砸散叠堆' },
    { id: 'nr_rain',   name: '行雨纸伞',   grade: 'NR', mat: 'film',  school: 'volt',   sheet: 'moon',      tile: 4, power: 52, flavor: '雨桐套了两层透明卡膜的宝贝，怎么平拍都纹丝不动。', perk: '斜切风刃加宽，带起水花溅射' },
    { id: 'sr_bull',   name: '铁角蛮牛',   grade: 'SR', mat: 'iron',  school: 'impact', sheet: 'fire',      tile: 1, power: 78, flavor: '银烫浮边！据说是全小区只有三张的高级卡。', perk: '撞壁反弹后速度不减反增' },
    { id: 'sr_fan',    name: '芭蕉风女',   grade: 'SR', mat: 'thin',  school: 'wind',   sheet: 'wind',      tile: 3, power: 80, flavor: '一拍掀起整片尘土，翘边卡遇上它直接起飞。', perk: '掀翻一张后自动向旁吹出二段风' },
    { id: 'sr_bird',   name: '衔石青鸟',   grade: 'SR', mat: 'thick', school: 'echo',   sheet: 'moon',      tile: 1, power: 76, flavor: '纸质极硬，摔在地上还会回弹一下。', perk: '飞卡留场，被下拍扫过可二次弹射' },

    // --- 街区 / 赛事高阶卡（HR / PR / UR / SP / MR）---
    { id: 'hr_bow',    name: '射日长弓',   grade: 'HR', mat: 'thick', school: 'impact', sheet: 'creation',  tile: 1, power: 112, flavor: '摸上去有明显立体凹凸浮雕，文具街镇店货。', perk: '斜切贯穿超长直线，远端卡同受冲击' },
    { id: 'pr_snake',  name: '断桥白伞',   grade: 'PR', mat: 'film',  school: 'volt',   sheet: 'lake',      tile: 0, power: 138, flavor: '无边框满幅异画特种纸，手感冰凉顺滑。', perk: '全场留水膜并令硬卡自动微翘' },
    { id: 'ur_axe',    name: '开天巨斧',   grade: 'UR', mat: 'iron',  school: 'heavy',  sheet: 'creation',  tile: 0, power: 185, flavor: '碎钻烫金！区赛冠军才摸得着的狠货。', perk: '扣角震波席卷半个井盖，连厚叠卡一并震飞' },
    { id: 'sp_fan',    name: '卧龙羽扇',   grade: 'SP', mat: 'thin',  school: 'wind',   sheet: 'history',   tile: 3, power: 220, flavor: '折光变画赛事特典卡，轻轻一挥便有旋风。', perk: '无视地形阻碍，所有翘边卡风口扩大两倍' },
    { id: 'mr_sword',  name: '背水孤军',   grade: 'MR', mat: 'iron',  school: 'echo',   sheet: 'history',   tile: 0, power: 290, flavor: '黑金秘藏重卡，拿在手里像一块冷铁。', perk: '残局越少拍力道越爆裂，飞卡可连续二段接力' },

    // --- 主角特质专属：伪标残卡（表面 N/R 战力0，剥壳逐阶升至国运 SSR！）---
    {
      id: 'fake_wukong',
      isFake: true,
      fakeGrade: 'N',
      fakeName: '路边野石',
      fakeTag: '错版残卡 · 战力 0',
      fakeHint: '明明是张破白卡，掂在手里却沉得像块铁，边缝里透出一丝金毛光影……',
      name: '齐天大圣 · 孙悟空',
      shortTrueName: '孙悟空',
      grade: 'N', // 当前展示等级随 peelStage 动态变化：0->N, 1->SR, 2->UR, 3->SSR
      stages: [
        { grade: 'N',   title: '路边野石',       tag: 'N? 异样残卡', desc: '被机器误印成 0 战力废卡，但重量反常、边缘微烫。' },
        { grade: 'SR',  title: '石猴初醒',       tag: '一阶揭膜',   desc: '假漆裂开一角！砸卡时会震出一圈金色涟漪，轻松掀翻高阶卡。' },
        { grade: 'UR',  title: '美猴王 · 金箍',  tag: '二阶识名',   desc: '金箍横扫！任意手法都能同时引动气浪与强撞击，叠卡一击散架。' },
        { grade: 'SSR', title: '齐天大圣 · 孙悟空', tag: '国运真身', desc: '【国运唯一级】真名觉醒！拍落瞬间大圣虚影显形，掀翻全场并引爆金色气浪！' }
      ],
      mat: 'iron',
      school: 'ember',
      sheet: 'fire',
      tile: 0,
      power: 0,
      truePower: 999,
      perk: '伪标神物：重量反常，觉醒后大圣虚影掀翻全场'
    },
    {
      id: 'fake_nuwa',
      isFake: true,
      fakeGrade: 'N',
      fakeName: '补锅村姑',
      fakeTag: '地摊次品 · 战力 0',
      fakeHint: '一毛钱筐里没人要的“补锅图”，可那五块石头在逆光下居然在呼吸……',
      name: '补天神女 · 女娲',
      shortTrueName: '女娲',
      grade: 'N',
      stages: [
        { grade: 'N',   title: '补锅村姑',       tag: 'N? 异样残卡', desc: '小朋友笑它是补锅的废纸，可它总能莫名把旁边厚卡震松。' },
        { grade: 'SR',  title: '五色石影',       tag: '一阶揭膜',   desc: '漆面剥落！每拍都会弹射出彩石冲击，让全场贴地卡微微翘角。' },
        { grade: 'UR',  title: '炼石补天',       tag: '二阶识名',   desc: '五彩灵石连续点砸全场最重目标，制造绝佳进风口。' },
        { grade: 'SSR', title: '补天神女 · 女娲', tag: '国运真身', desc: '【国运唯一级】五色神光落井盖，无视真空吸附与铁壁，连环掀翻！' }
      ],
      mat: 'thick',
      school: 'volt',
      sheet: 'sky',
      tile: 0,
      power: 0,
      truePower: 999,
      perk: '伪标神物：五色彩石自动撬起全场贴地卡'
    },
    {
      id: 'fake_nezha',
      isFake: true,
      fakeGrade: 'N',
      fakeName: '卖轮子的小孩',
      fakeTag: '交通道具卡 · 战力 0',
      fakeHint: '被错分进“修车工具”类的废卡，搓开卡角时指尖居然烫了一下！',
      name: '三坛海会 · 哪吒',
      shortTrueName: '哪吒',
      grade: 'N',
      stages: [
        { grade: 'N',   title: '卖轮子的小孩',   tag: 'N? 异样残卡', desc: '旧图鉴说它只是轮子道具卡，滑行速度却快得离谱。' },
        { grade: 'SR',  title: '风火双轮',       tag: '一阶揭膜',   desc: '漆皮烧焦剥落！卡面滑过之处留下滚烫火痕，撞卡即燃爆。' },
        { grade: 'UR',  title: '混天绫 · 乾坤圈', tag: '二阶识名',   desc: '斜切与飞卡自带火环连撞，专收已经翘边的硬卡。' },
        { grade: 'SSR', title: '三坛海会 · 哪吒', tag: '国运真身', desc: '【国运唯一级】风火轮踏碎井盖，火浪连环引爆整桌卡牌！' }
      ],
      mat: 'film',
      school: 'ember',
      sheet: 'fire',
      tile: 8,
      power: 0,
      truePower: 999,
      perk: '伪标神物：滑行燃火，碰撞引爆上升气浪'
    },
    {
      id: 'fake_erlang',
      isFake: true,
      fakeGrade: 'R',
      fakeName: '遛狗大叔',
      fakeTag: '普通街坊卡 · 战力 1',
      fakeHint: '卡面印得灰蒙蒙的，可额头中间那道细纹在晃动时居然亮了一下！',
      name: '清源妙道 · 二郎神',
      shortTrueName: '二郎神',
      grade: 'R',
      stages: [
        { grade: 'R',   title: '遛狗大叔',         tag: 'R? 异样残卡', desc: '大家都当它是搞笑路人卡，但平拍覆盖范围比普通卡大一圈。' },
        { grade: 'SR',  title: '啸天牵影',         tag: '一阶揭膜',   desc: '缚妖索微微显现！拍出前会把远处的散卡悄悄拉拢到一起。' },
        { grade: 'UR',  title: '三尖两刃 · 破阵',  tag: '二阶识名',   desc: '无视叠压与吸附阻力，精准切开最硬的铁皮叠堆。' },
        { grade: 'SSR', title: '清源妙道 · 二郎神', tag: '国运真身', desc: '【国运唯一级】天眼洞开！聚拢全场、精准造缝并引发神威震荡！' }
      ],
      mat: 'thick',
      school: 'wind',
      sheet: 'wind',
      tile: 0,
      power: 1,
      truePower: 999,
      perk: '伪标神物：聚拢散卡，天眼洞穿一切贴地吸附'
    }
  ];

  const CARD_MAP = Object.fromEntries(CARDS.map((c) => [c.id, c]));

  // 图片资源池
  const images = {};
  const texCache = new Map();
  let paperGrainCanvas = null;

  function getPaperGrain() {
    if (paperGrainCanvas) return paperGrainCanvas;
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const g = cv.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 120 + (Math.random() * 50 - 25);
      img.data[i] = v;
      img.data[i + 1] = v - 4;
      img.data[i + 2] = v - 10;
      img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    paperGrainCanvas = cv;
    return cv;
  }

  async function loadImages(basePath = '../web/assets/') {
    const names = [
      'board', 'kiosk', 'hands', 'back', 'pack', 'packlake', 'packsky', 'packtime',
      'effects', 'rivals', 'fire', 'wind', 'thunder', 'creation', 'moon', 'sky', 'lake', 'history'
    ];
    await Promise.all(names.map((key) => new Promise((resolve) => {
      const im = new Image();
      im.onload = () => { images[key] = im; resolve(); };
      im.onerror = () => { resolve(); };
      im.src = basePath + key + '.webp';
    })));
  }

  function roundedRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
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

  // 渲染「实体纸卡」高清贴图（200×280 逻辑像素 × 1.5 = 300×420）
  // forceTrue=true 用于揭漆底图，直接画真身 SSR/高阶版；forceFake=true 用于揭漆顶层假漆
  function renderCardTexture(card, opts = {}) {
    const peelStage = opts.peelStage ?? 0;
    const forceBack = !!opts.back;
    const forceFake = !!opts.forceFake;
    const forceTrue = !!opts.forceTrue;
    const showAnomaly = opts.showAnomaly !== false;

    const key = forceBack
      ? 'BACK_V4'
      : `${card.id}_p${peelStage}_f${forceFake ? 1 : 0}_t${forceTrue ? 1 : 0}_a${showAnomaly ? 1 : 0}`;
    if (texCache.has(key)) return texCache.get(key);
    if (texCache.size > 90) texCache.delete(texCache.keys().next().value);

    const cv = document.createElement('canvas');
    cv.width = 300;
    cv.height = 420;
    const g = cv.getContext('2d');
    g.scale(1.5, 1.5);

    if (forceBack) {
      roundedRect(g, 2, 2, 196, 276, 10);
      g.save();
      g.clip();
      if (images.back) {
        g.drawImage(images.back, 0, 0, 200, 280);
      } else {
        g.fillStyle = '#251a2e';
        g.fillRect(0, 0, 200, 280);
      }
      // 纸背质感与微磨损边
      g.fillStyle = 'rgba(255,244,214,0.08)';
      g.fillRect(0, 0, 200, 280);
      g.drawImage(getPaperGrain(), 0, 0, 200, 280);
      g.restore();
      roundedRect(g, 3, 3, 194, 274, 9);
      g.lineWidth = 3;
      g.strokeStyle = '#d9b574';
      g.stroke();
      texCache.set(key, cv);
      return cv;
    }

    const effectiveStage = forceFake ? 0 : forceTrue ? 3 : peelStage;
    const info = displayInfo(card, effectiveStage);
    const gr = info.gradeObj;
    const mat = MATERIALS[card.mat];
    const sch = SCHOOLS[card.school];
    const isDisguised = card.isFake && effectiveStage === 0;

    // 1. 实体纸卡外框 & 工艺底色
    roundedRect(g, 2, 2, 196, 276, 10);
    const borderGrad = g.createLinearGradient(0, 0, 200, 280);
    if (gr.craft === 'paper') {
      borderGrad.addColorStop(0, '#f2ecdc');
      borderGrad.addColorStop(0.5, '#dfd6be');
      borderGrad.addColorStop(1, '#cfc3a5');
    } else if (gr.craft === 'holo') {
      borderGrad.addColorStop(0, '#72f0e4');
      borderGrad.addColorStop(0.35, '#fff4b8');
      borderGrad.addColorStop(0.7, '#b5a3ff');
      borderGrad.addColorStop(1, '#58d6d0');
    } else if (gr.craft === 'obsidian') {
      borderGrad.addColorStop(0, '#1c1817');
      borderGrad.addColorStop(0.45, '#3b3127');
      borderGrad.addColorStop(0.52, '#f5ca69');
      borderGrad.addColorStop(0.6, '#2b231e');
      borderGrad.addColorStop(1, '#141110');
    } else if (gr.craft === 'mythic') {
      borderGrad.addColorStop(0, '#fff7ba');
      borderGrad.addColorStop(0.28, '#ffb82e');
      borderGrad.addColorStop(0.55, '#fffbe0');
      borderGrad.addColorStop(0.78, '#ff6a14');
      borderGrad.addColorStop(1, '#ffe47a');
    } else {
      borderGrad.addColorStop(0, '#fff7e6');
      borderGrad.addColorStop(0.45, gr.bg);
      borderGrad.addColorStop(1, gr.rim);
    }
    g.fillStyle = borderGrad;
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = isDisguised ? '#696050' : '#241812';
    g.stroke();

    // 内印刷黑框（PR / SSR 满幅无粗边）
    const pad = gr.craft === 'full' || gr.craft === 'mythic' ? 6 : 10;
    const artH = gr.craft === 'full' || gr.craft === 'mythic' ? 268 : 206;
    roundedRect(g, pad, pad, 200 - pad * 2, artH, 5);
    g.save();
    g.clip();

    // 2. 卡面原画（加上实体印刷色调，伪标未剥壳时呈现旧地摊灰暗劣印感！）
    const sheetImg = images[card.sheet];
    if (sheetImg) {
      const cw = sheetImg.width / 3;
      const ch = sheetImg.height / 3;
      const tx = (card.tile % 3) * cw;
      const ty = Math.floor(card.tile / 3) * ch;
      if (isDisguised) {
        g.filter = 'grayscale(82%) contrast(86%) sepia(32%) brightness(88%)';
      } else if (gr.idx <= 1) {
        // N/R 卡略带复古地摊印刷褪色感，不刺眼
        g.filter = 'saturate(82%) contrast(95%) sepia(10%)';
      } else {
        g.filter = 'none';
      }
      g.drawImage(sheetImg, tx + 6, ty + 6, cw - 12, ch - 12, pad, pad, 200 - pad * 2, artH + 14);
      g.filter = 'none';
    } else {
      g.fillStyle = sch.color;
      g.fillRect(pad, pad, 200 - pad * 2, artH);
    }

    // 底部渐暗承托文字
    const shade = g.createLinearGradient(0, 145, 0, pad + artH);
    shade.addColorStop(0, 'rgba(12,10,14,0)');
    shade.addColorStop(0.65, 'rgba(12,10,14,0.52)');
    shade.addColorStop(1, 'rgba(12,10,14,0.92)');
    g.fillStyle = shade;
    g.fillRect(pad, 140, 200 - pad * 2, artH);

    // 3. 实体工艺光效（按 10 级明显区分！）
    if (!isDisguised) {
      if (gr.craft === 'holo' || gr.craft === 'prism') {
        const holo = g.createLinearGradient(0, 0, 200, 240);
        holo.addColorStop(0.15, 'rgba(255,255,255,0)');
        holo.addColorStop(0.32, 'rgba(120,255,240,0.28)');
        holo.addColorStop(0.48, 'rgba(255,170,245,0.24)');
        holo.addColorStop(0.62, 'rgba(255,245,140,0.22)');
        holo.addColorStop(0.75, 'rgba(255,255,255,0)');
        g.fillStyle = holo;
        g.fillRect(pad, pad, 200 - pad * 2, artH);
      } else if (gr.craft === 'gold' || gr.craft === 'mythic') {
        // 碎钻烫金斜扫光
        const sweep = g.createLinearGradient(20, 0, 180, 260);
        sweep.addColorStop(0.2, 'rgba(255,244,170,0)');
        sweep.addColorStop(0.48, 'rgba(255,242,165,0.34)');
        sweep.addColorStop(0.54, 'rgba(255,255,255,0.45)');
        sweep.addColorStop(0.62, 'rgba(255,210,80,0)');
        g.fillStyle = sweep;
        g.fillRect(pad, pad, 200 - pad * 2, artH);
      } else if (gr.craft === 'emboss') {
        g.strokeStyle = 'rgba(255,255,255,0.32)';
        g.lineWidth = 2;
        g.strokeRect(pad + 5, pad + 5, 200 - pad * 2 - 10, artH - 10);
      }
    }

    // 4. 实体纸卡磨损折痕 & 纸纹（核心！告别塑料感/页游感）
    g.drawImage(getPaperGrain(), 0, 0, 200, 280);
    if (isDisguised || gr.idx <= 2) {
      // 模拟被小朋友揣兜里的轻微旧折痕
      g.strokeStyle = isDisguised ? 'rgba(245,235,205,0.35)' : 'rgba(255,255,255,0.16)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(14, 178);
      g.lineTo(68, 214);
      g.stroke();
    }

    // 如果是伪标未剥壳，且处于主角视野：卡角有一道极细微、只有仔细看才察觉的暗金暗裂纹！
    if (isDisguised && showAnomaly) {
      g.save();
      g.strokeStyle = '#ffcf54';
      g.shadowColor = '#ffaa22';
      g.shadowBlur = 7;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(186, 170);
      g.lineTo(171, 185);
      g.lineTo(176, 194);
      g.lineTo(160, 210);
      g.stroke();
      g.restore();
    }
    g.restore(); // 结束插画裁切

    // 5. 下方实体信息条（非满幅卡）
    if (gr.craft !== 'full' && gr.craft !== 'mythic') {
      roundedRect(g, 10, 220, 180, 50, 5);
      g.fillStyle = isDisguised ? '#e3dbc7' : (gr.craft === 'obsidian' ? '#1c1715' : '#f7f1e1');
      g.fill();
      g.strokeStyle = isDisguised ? '#9b917c' : gr.rim;
      g.lineWidth = 1.5;
      g.stroke();
    }

    // 6. 左上角：10 级实体标级章
    const badgeW = gr.label.length >= 3 ? 58 : gr.label.length === 2 ? 46 : 36;
    g.save();
    g.beginPath();
    g.moveTo(6, 6);
    g.lineTo(6 + badgeW + 10, 6);
    g.lineTo(6 + badgeW, 34);
    g.lineTo(6, 36);
    g.closePath();
    g.fillStyle = isDisguised ? '#6b6558' : (gr.craft === 'obsidian' ? '#141110' : gr.rim);
    g.fill();
    g.lineWidth = 1.6;
    g.strokeStyle = isDisguised ? '#cfc6b0' : '#fff8e1';
    g.stroke();
    g.font = '900 18px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = isDisguised ? '#ece6d4' : '#fffdf0';
    g.fillText(isDisguised ? `${gr.label}?` : gr.label, 6 + badgeW * 0.5 + 2, 21);
    g.restore();

    // 7. 右上角：实体材质标 + 流派色点
    g.save();
    roundedRect(g, 152, 8, 40, 24, 5);
    g.fillStyle = 'rgba(20,16,18,0.82)';
    g.fill();
    g.strokeStyle = mat.color;
    g.lineWidth = 1.4;
    g.stroke();
    g.font = '800 12px "PingFang SC","Microsoft YaHei",sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = mat.color;
    g.fillText(mat.tag + '·' + sch.name[0], 172, 20.5);
    g.restore();

    // 8. 名字 + 廉价战力标（真实童年卡风格）
    g.save();
    const isFull = gr.craft === 'full' || gr.craft === 'mythic';
    const nameY = isFull ? 236 : 237;
    g.font = `900 ${info.title.length > 5 ? 16 : 20}px "PingFang SC","Microsoft YaHei",sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (isFull) {
      g.lineWidth = 5;
      g.strokeStyle = '#1b0f0a';
      g.strokeText(info.title, 100, nameY);
      g.fillStyle = gr.craft === 'mythic' ? '#fff3a8' : '#ffffff';
      g.fillText(info.title, 100, nameY);
    } else {
      g.fillStyle = gr.craft === 'obsidian' ? '#ffe8a8' : '#261e17';
      g.fillText(info.title, 100, nameY);
    }

    // 副标题 / 战力印章
    g.font = '700 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
    const subText = isDisguised
      ? card.fakeTag
      : `${info.tag} · 战力 ${info.power}`;
    if (isFull) {
      g.lineWidth = 3;
      g.strokeStyle = '#1a0d08';
      g.strokeText(subText, 100, 258);
      g.fillStyle = '#ffe59c';
      g.fillText(subText, 100, 258);
    } else {
      g.fillStyle = gr.craft === 'obsidian' ? '#c9a66b' : '#736553';
      g.fillText(subText, 100, 257);
    }
    g.restore();

    // 9. 如果是伪标卡且刚剥到第 1/2 阶，加一点撕裂金边装饰表示正在破壳
    if (card.isFake && effectiveStage > 0 && effectiveStage < 3) {
      g.save();
      g.strokeStyle = '#ffd159';
      g.lineWidth = 2;
      g.setLineDash([6, 4]);
      roundedRect(g, 5, 5, 190, 270, 9);
      g.stroke();
      g.restore();
    }

    texCache.set(key, cv);
    return cv;
  }

  // 把一张卡画到指定小预览 canvas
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
    CARDS,
    CARD_MAP,
    images,
    loadImages,
    displayInfo,
    renderCardTexture,
    paintPreview
  };
})(globalThis);
