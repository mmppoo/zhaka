/* 《这卡我炸定了》v6.0.0 · 全流程「仅 6 包高珍惜卡包」引擎、金红慢撕仪式 & 零像素回读真名揭印
 * 核心铁律：
 * 1) 全流程仅 6 包（pack1_coop / pack2_yard / pack3_street / pack4_curio / pack5_prov / pack6_destiny）；
 * 2) 每包 maxPurchases: 1，拆出卡片 100% 固定精选不重复；
 * 3) 前 5 包 SSR 产出率严格 0.00%，唯独第 6 包【大夏国运神匣】产出 4 张 ⑧SSR 华夏神话真神！
 * 4) 100% 零像素回读 API，纯离线 file:// 双击零跨域报错；内置黑金龙纹神匣等全矢量封绘兜底。
 */
(function (host) {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const fonts = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const serifFonts = '"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';

  const PITY_THRESHOLD = 1; // v6 每包皆为唯一限购高珍惜精选包，张张必出核心真灵
  const JACKPOT_GRADES = ['HR', 'UR', 'MR', 'SSR'];
  const SUSPENSE_DURATION = 1.25; // 高阶真灵慢搓/翻牌心跳升温时长（秒）

  /* ==================== 1. 全流程「仅 6 包高珍惜卡包」契约定义 ==================== */
  const PACK_TYPES = [
    {
      id: 'pack1_coop',
      sub: '第一幕 · 沈婆婆小卖部 / 开局合买启蒙包',
      name: '合买灵砂包',
      price: 0,
      priceText: '合买剧情',
      count: 4,
      unlockAct: 1,
      maxPurchases: 1,
      shopVisible: false,
      sourceType: 'story_coop',
      isDestinyPack: false,
      ssrExcluded: true,
      ssrRate: 0,
      fixedCardIds: ['b01_sparrow', 'b02_turtle', 'b03_frog', 'h13_zhuge'],
      art: 'assets/pack-v5-basic.webp',
      artSrc: 'assets/pack-v5-basic.webp',
      fallbackArt: 'pack',
      theme: { bg0: '#3b2416', bg1: '#17100c', trim: '#e8b86d', seal: '#c93b2b', badge: '启蒙灵砂' },
      allowedGrades: ['N', 'HR'],
      jackpotGrades: ['HR'],
      guarantee: '限拆 1/1 · 3张启蒙兽卡 + 1张蒙尘古画（0% SSR）',
      note: '与发小阿满凑零花钱买下的第 1 包灵砂盲包 · 世人嫌弃的古画暗藏卧龙真名',
      rates: [
        { label: '①N 启蒙凡俗兽卡 ×3', pct: '75%' },
        { label: '蒙尘华夏名将古画 ×1', pct: '25%' },
        { label: '⑧SSR 神话真神', pct: '0.00%' }
      ]
    },
    {
      id: 'pack2_yard',
      sub: '第一幕 · 梧桐老小区小卖部 / 限购 1/1',
      name: '老院珍藏包',
      price: 15,
      priceText: '1元5毛',
      count: 3,
      unlockAct: 1,
      maxPurchases: 1,
      shopVisible: true,
      sourceType: 'shop',
      isDestinyPack: false,
      ssrExcluded: true,
      ssrRate: 0,
      fixedCardIds: ['b05_fox', 'h14_guanyu', 'h15_huo'],
      art: 'assets/pack-v5-basic.webp',
      artSrc: 'assets/pack-v5-basic.webp',
      fallbackArt: 'packsky',
      theme: { bg0: '#2d1c42', bg1: '#110b1c', trim: '#e2b45a', seal: '#9c5cff', badge: '老院珍藏' },
      allowedGrades: ['R', 'HR'],
      jackpotGrades: ['HR'],
      guarantee: '限购 1/1 · 必出 2 位蒙尘历史名将（0% SSR）',
      note: '沈婆婆柜台压箱底的老院珍藏包 · 一次性补齐关羽、霍去病双名将',
      rates: [
        { label: '②R 赤尾火狐 ×1', pct: '33.3%' },
        { label: '⑤HR 蒙尘历史名将 ×2', pct: '66.7%' },
        { label: '⑧SSR 神话真神', pct: '0.00%' }
      ]
    },
    {
      id: 'pack3_street',
      sub: '第二幕 · 青藤老街区 / 限购 1/1',
      name: '街区火漆包',
      price: 30,
      priceText: '3 元',
      count: 3,
      unlockAct: 2,
      maxPurchases: 1,
      shopVisible: true,
      sourceType: 'shop',
      isDestinyPack: false,
      ssrExcluded: true,
      ssrRate: 0,
      fixedCardIds: ['b08_ape', 'h16_hanxin', 'h17_xiangyu'],
      art: 'assets/pack-v5-foil.webp',
      artSrc: 'assets/pack-v5-foil.webp',
      fallbackArt: 'packtime',
      theme: { bg0: '#4a1812', bg1: '#180908', trim: '#ffbf36', seal: '#e60012', badge: '火漆秘封' },
      allowedGrades: ['SR', 'UR'],
      jackpotGrades: ['UR'],
      guarantee: '限购 1/1 · 必出 2 位 ⑥UR 千古无双统帅（0% SSR）',
      note: '文具街火漆封缄的高阶盲包 · 兵仙韩信与西楚霸王项羽横空出世',
      rates: [
        { label: '③SR 熔岩暴猿 ×1', pct: '33.3%' },
        { label: '⑥UR 蒙尘千古无双 ×2', pct: '66.7%' },
        { label: '⑧SSR 神话真神', pct: '0.00%' }
      ]
    },
    {
      id: 'pack4_curio',
      sub: '第二幕庆功 · 少年宫馆主陆峥唯一赠礼',
      name: '馆主奇物匣',
      price: 0,
      priceText: '馆主赠礼',
      count: 3,
      unlockAct: 2,
      maxPurchases: 1,
      shopVisible: false,
      sourceType: 'boss_gift',
      unlockBossId: 'n2_luzheng',
      isDestinyPack: false,
      ssrExcluded: true,
      ssrRate: 0,
      fixedCardIds: ['h18_lvbu', 'h19_chitu', 'h20_bajiao'],
      art: 'assets/pack-v5-foil.webp',
      artSrc: 'assets/pack-v5-foil.webp',
      fallbackArt: 'packlake',
      theme: { bg0: '#0b3d36', bg1: '#071717', trim: '#32e6c5', seal: '#eab84b', badge: '馆主奇物' },
      allowedGrades: ['UR', 'MR'],
      jackpotGrades: ['UR', 'MR'],
      guarantee: '唯一庆功木匣 · 必出飞将吕布与 2 件 ⑦MR 传世灵宝（0% SSR）',
      note: '击败少年宫馆主陆峥获赠的古董奇物匣 · 开启名将+名器独立乘区共鸣',
      rates: [
        { label: '⑥UR 飞将·吕布 ×1', pct: '33.3%' },
        { label: '⑦MR 传世灵宝 ×2', pct: '66.7%' },
        { label: '⑧SSR 神话真神', pct: '0.00%' }
      ]
    },
    {
      id: 'pack5_prov',
      sub: '第三幕 · 江城省市赛馆 / 限购 1/1',
      name: '省赛黑金包',
      price: 60,
      priceText: '6 元',
      count: 3,
      unlockAct: 3,
      maxPurchases: 1,
      shopVisible: true,
      sourceType: 'shop',
      isDestinyPack: false,
      ssrExcluded: true,
      ssrRate: 0,
      fixedCardIds: ['b12_goldlion', 'h21_fenghuo', 'h22_bagua'],
      art: 'assets/pack-v5-mecha.webp',
      artSrc: 'assets/pack-v5-mecha.webp',
      fallbackArt: 'packtime',
      theme: { bg0: '#241f18', bg1: '#0b0a09', trim: '#ffd24c', seal: '#d98a1c', badge: '省赛黑金' },
      allowedGrades: ['PR', 'MR'],
      jackpotGrades: ['MR'],
      guarantee: '限购 1/1 · 必出世家黄金战狮与 2 件 ⑦MR 仙家灵宝（0% SSR）',
      note: '省赛总决战前夜唯一特供黑金包 · 风火轮与兜率八卦炉静候真主',
      rates: [
        { label: '④PR 黄金战狮 ×1', pct: '33.3%' },
        { label: '⑦MR 传世仙家灵宝 ×2', pct: '66.7%' },
        { label: '⑧SSR 神话真神', pct: '0.00%' }
      ]
    },
    {
      id: 'pack6_destiny',
      sub: '第四幕 · 云端国运天擂 / 尘封三十年唯一开启',
      name: '大夏国运神匣',
      price: 0,
      priceText: '国运敕封',
      count: 4,
      unlockAct: 4,
      maxPurchases: 1,
      shopVisible: false,
      sourceType: 'destiny_vault',
      unlockBossId: 'n4_yamata',
      isDestinyPack: true,
      ssrExcluded: false,
      ssrRate: 1.0,
      fixedCardIds: ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'],
      art: 'assets/pack-v6-destiny.webp',
      artSrc: 'assets/pack-v6-destiny.webp',
      fallbackArt: 'destiny',
      theme: { bg0: '#2b0508', bg1: '#090507', trim: '#ffd447', seal: '#e60012', badge: '大夏国运' },
      allowedGrades: ['SSR'],
      jackpotGrades: ['SSR'],
      guarantee: '全游唯一 · 必出 4 位 ⑧SSR 华夏神话真神！',
      note: '大夏总署尘封三十载无人能唤响的终极神匣 · 唯穿越者唤出真名镇压诸神！',
      rates: [
        { label: '⑧SSR 华夏神话真神 ×4', pct: '100%' }
      ]
    }
  ];

  const PACK_MAP = Object.fromEntries(PACK_TYPES.map((p) => [p.id, p]));
  // 旧存档/旧调用非枚举兼容映射（全部指向 0% SSR 的人间卡包，严防偷跑）
  const LEGACY_PACK_ALIASES = {
    cheap5: 'pack2_yard',
    foil10: 'pack3_street',
    street20: 'pack5_prov'
  };
  for (const [alias, target] of Object.entries(LEGACY_PACK_ALIASES)) {
    Object.defineProperty(PACK_MAP, alias, {
      value: PACK_MAP[target],
      enumerable: false,
      configurable: true
    });
  }

  const PACK_JACKPOT_GRADES = Object.fromEntries(PACK_TYPES.map((p) => [p.id, p.jackpotGrades.slice()]));

  /* ==================== 2. 卡包图片预加载与黑金龙纹神匣矢量兜底 ==================== */
  const packArtCache = new Map();
  const packImages = {};

  function isPackImgReady(img) {
    return Boolean(img && (img.naturalWidth || img.width) > 0 && (img.naturalHeight || img.height) > 0);
  }

  function requestPackArt(src) {
    if (!src) return null;
    const hit = packArtCache.get(src);
    if (hit) return hit;
    if (typeof Image === 'undefined') return null;
    const im = new Image();
    const rec = { img: im, status: 'loading' };
    packArtCache.set(src, rec);
    im.onload = () => {
      rec.status = 'ready';
      packImages[src] = im;
    };
    im.onerror = () => {
      rec.status = 'error';
    };
    im.src = src;
    return rec;
  }

  function preloadPackArts() {
    for (const pk of PACK_TYPES) {
      if (pk.artSrc) requestPackArt(pk.artSrc);
    }
  }

  function resolvePack(packOrId) {
    if (typeof packOrId === 'string') return PACK_MAP[packOrId] || PACK_TYPES[0];
    if (packOrId && typeof packOrId === 'object' && packOrId.id) {
      return PACK_MAP[packOrId.id] || packOrId;
    }
    return PACK_TYPES[0];
  }

  function getPackImage(packType) {
    const pk = resolvePack(packType);
    const src = pk.artSrc || (pk.art && pk.art.includes('/') ? pk.art : '');
    if (src) {
      if (isPackImgReady(packImages[src])) return packImages[src];
      const rec = requestPackArt(src);
      if (rec && rec.status === 'ready' && isPackImgReady(rec.img)) {
        packImages[src] = rec.img;
        return rec.img;
      }
    }
    if (pk.isDestinyPack) return null; // 国运神匣无专门图时优先走专属黑金龙纹矢量神匣
    const imgs = host.V4Cards && host.V4Cards.images;
    if (!imgs) return null;
    const fallback = imgs[pk.fallbackArt || pk.art] || imgs.pack || null;
    return isPackImgReady(fallback) ? fallback : null;
  }

  preloadPackArts();

  function getPackRates(packOrId) {
    const pk = resolvePack(packOrId);
    return {
      packId: pk.id,
      name: pk.name,
      price: pk.price,
      priceText: pk.priceText,
      count: pk.count,
      maxPurchases: pk.maxPurchases,
      unlockAct: pk.unlockAct,
      shopVisible: pk.shopVisible,
      fixedCardIds: pk.fixedCardIds.slice(),
      allowedGrades: pk.allowedGrades.slice(),
      jackpotGrades: pk.jackpotGrades.slice(),
      guarantee: pk.guarantee || '',
      ssrExcluded: !pk.isDestinyPack,
      ssrRate: pk.ssrRate,
      rates: (pk.rates || []).map((r) => ({ ...r }))
    };
  }

  function getShopPacks(maxAct = 4) {
    return PACK_TYPES.filter((p) => p.shopVisible && p.unlockAct <= maxAct);
  }

  function canOpenPack(packOrId, purchasedRecord = {}) {
    const pk = resolvePack(packOrId);
    if (!purchasedRecord) return true;
    const map = purchasedRecord.packsBought || purchasedRecord.openedPacks || purchasedRecord;
    const used = Array.isArray(map)
      ? (map.includes(pk.id) ? 1 : 0)
      : Math.max(0, Number(map[pk.id]) || 0);
    return used < (pk.maxPurchases || 1);
  }

  function normalizeOwnedSet(ownedIds) {
    const set = new Set();
    if (!ownedIds) return set;
    if (ownedIds instanceof Set) {
      ownedIds.forEach((v) => { if (typeof v === 'string') set.add(v); });
      return set;
    }
    if (Array.isArray(ownedIds)) {
      for (const it of ownedIds) {
        if (typeof it === 'string') set.add(it);
        else if (it && typeof it.cardId === 'string') set.add(it.cardId);
        else if (it && typeof it.id === 'string') set.add(it.id);
      }
    }
    return set;
  }

  function safeSFX() {
    return host.V4SFX || null;
  }

  function drawStar4(g, x, y, r, color, rot = 0) {
    g.save();
    g.translate(x, y);
    if (rot) g.rotate(rot);
    g.fillStyle = color;
    g.beginPath();
    const inner = r * 0.28;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
    g.restore();
  }

  function fillRoundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* ==================== 3. 100% 固定精选不重复拆包 + 前5包 0.00% SSR 硬件铁闸 ==================== */
  function rollPackCards(packId, pityCount = 0, ownedIds = []) {
    const packDef = resolvePack(packId);
    const id = packDef.id;
    const isDestiny = id === 'pack6_destiny';
    const ownedSet = normalizeOwnedSet(ownedIds);
    const cardMap = (host.V4Cards && host.V4Cards.CARD_MAP) || {};
    const allCards = (host.V4Cards && Array.isArray(host.V4Cards.CARDS)) ? host.V4Cards.CARDS : [];

    const pickedIds = new Set();
    const rawCards = [];

    for (const cid of packDef.fixedCardIds) {
      const def = cardMap[cid] || allCards.find((c) => c.id === cid);
      if (!def || pickedIds.has(def.id)) continue;
      // 硬件铁闸：前 5 包绝对禁止任何 SSR 混入！
      if (!isDestiny && def.grade === 'SSR') continue;
      pickedIds.add(def.id);
      rawCards.push(def);
    }

    const items = rawCards.map((card) => {
      const isDisguised = Boolean(card.isDisguisedCard || card.isFake);
      const isNew = !ownedSet.has(card.id);
      const cardJackpot = isDisguised || ['PR', 'HR', 'UR', 'MR', 'SSR'].includes(card.grade);
      return {
        card,
        cardId: card.id,
        peelStage: 0,    // 出包时一律为未唤真名表象态（待主角对话/首拍/卡册唤出真名觉醒！）
        awakened: false,
        isDisguised,
        isNew,
        isJackpot: cardJackpot,
        suspense: cardJackpot
      };
    });

    const ssrCount = items.filter((it) => it.card.grade === 'SSR').length;

    return {
      items,
      cards: items.map((it) => it.card),
      cardIds: items.map((it) => it.cardId),
      isJackpot: items.some((it) => it.isJackpot),
      isDestinyPack: isDestiny,
      ssrCount,
      maxPurchases: packDef.maxPurchases || 1,
      nextPity: 0,
      pityMax: PITY_THRESHOLD,
      wasPityGuaranteed: true,
      packId: id
    };
  }

  // 保留兼容函数签名（v6 小卖部已砍掉无限淘筐，仅防旧代码调用报错）
  function generateScatterBin(ownedIds = []) {
    const ownedSet = normalizeOwnedSet(ownedIds);
    const all = (host.V4Cards && Array.isArray(host.V4Cards.CARDS)) ? host.V4Cards.CARDS : [];
    const beasts = all.filter((c) => c && !c.isDisguisedCard && ['N', 'R'].includes(c.grade));
    return beasts.slice(0, 6).map((card, idx) => ({
      card,
      cardId: card.id,
      isFake: false,
      isNew: !ownedSet.has(card.id),
      weight: '3.1',
      weightNum: 3.1,
      feel: '普通灵砂纸卡',
      intuitionTitle: `${card.name} · 3.1g`,
      intuitionHint: `${card.name}，表里一致的凡俗兽卡。`,
      bought: false,
      x: 16 + (idx % 3) * 86,
      y: 18 + Math.floor(idx / 3) * 136,
      rot: (idx % 2 === 0 ? -6 : 7),
      zIndex: idx + 1
    }));
  }

  /* ==================== 4. 黑金龙纹【大夏国运神匣】与高珍惜卡包矢量封绘兜底 ==================== */
  function drawProceduralPackFace(g, pk, x0, y0, pw, ph, now = 0) {
    const th = pk.theme || { bg0: '#2b1e16', bg1: '#120d0a', trim: '#e8b86d', seal: '#c93b2b', badge: '灵砂秘包' };
    const grad = g.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
    grad.addColorStop(0, th.bg0);
    grad.addColorStop(0.55, th.bg1);
    grad.addColorStop(1, '#070608');
    g.fillStyle = grad;
    g.fillRect(x0, y0, pw, ph);

    // P5 斜切暗纹底衬
    g.save();
    g.globalAlpha = pk.isDestinyPack ? 0.24 : 0.16;
    g.fillStyle = th.seal;
    g.beginPath();
    g.moveTo(x0 - 10, y0 + ph * 0.74);
    g.lineTo(x0 + pw + 10, y0 + ph * 0.28);
    g.lineTo(x0 + pw + 10, y0 + ph * 0.46);
    g.lineTo(x0 - 10, y0 + ph * 0.92);
    g.closePath();
    g.fill();
    g.restore();

    // 内外金属双边框与四角包铁
    g.strokeStyle = th.trim;
    g.lineWidth = pk.isDestinyPack ? 3.2 : 2.2;
    g.strokeRect(x0 + 6, y0 + 6, pw - 12, ph - 12);
    g.lineWidth = 1.1;
    g.globalAlpha = 0.65;
    g.strokeRect(x0 + 11, y0 + 11, pw - 22, ph - 22);
    g.globalAlpha = 1;

    const corner = 18;
    for (const [cx, cy, sx, sy] of [
      [x0 + 6, y0 + 6, 1, 1],
      [x0 + pw - 6, y0 + 6, -1, 1],
      [x0 + 6, y0 + ph - 6, 1, -1],
      [x0 + pw - 6, y0 + ph - 6, -1, -1]
    ]) {
      g.fillStyle = th.trim;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + sx * corner, cy);
      g.lineTo(cx, cy + sy * corner);
      g.closePath();
      g.fill();
    }

    const midX = x0 + pw * 0.5;
    const midY = y0 + ph * 0.52;

    if (pk.isDestinyPack) {
      // 【大夏国运神匣】黑金盘龙神印矢量图腾
      const pulse = 0.5 + 0.5 * Math.sin((now || 0) * 0.004);
      const aura = g.createRadialGradient(midX, midY - 6, 8, midX, midY - 6, pw * 0.46);
      aura.addColorStop(0, `rgba(255, 212, 71, ${(0.36 + pulse * 0.16).toFixed(3)})`);
      aura.addColorStop(0.55, 'rgba(230, 0, 18, 0.24)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = aura;
      g.fillRect(x0, y0, pw, ph);

      // 镇国八芒神环与盘龙S形龙脊金纹
      g.save();
      g.translate(midX, midY - 8);
      g.strokeStyle = '#FFD447';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, pw * 0.27, 0, Math.PI * 2);
      g.stroke();
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(0, 0, pw * 0.22, 0, Math.PI * 2);
      g.stroke();

      // 腾龙金纹曲线
      g.strokeStyle = '#FFE680';
      g.lineWidth = 4.2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-24, 34);
      g.bezierCurveTo(-44, 6, 42, -4, 18, -34);
      g.bezierCurveTo(4, -48, -18, -40, -14, -24);
      g.stroke();
      // 龙首金角与龙珠赤心
      drawStar4(g, 0, -2, 16, '#E60012', 0);
      drawStar4(g, 0, -2, 10, '#FFD447', Math.PI / 4);
      g.restore();

      // 朱红国运敕封竖章
      g.fillStyle = '#9e000c';
      g.strokeStyle = '#FFD447';
      g.lineWidth = 1.6;
      fillRoundRect(g, midX - 58, y0 + 22, 116, 22, 3);
      g.fill();
      g.stroke();
      g.font = `900 11px ${serifFonts}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#FFF0A8';
      g.fillText('大夏总署 · 尘封卅载', midX, y0 + 33);
    } else {
      // 常规 5 包专属火漆/木匣中心徽章
      g.save();
      g.translate(midX, midY - 10);
      g.fillStyle = '#0d0c10';
      g.strokeStyle = th.trim;
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, -44);
      g.lineTo(38, 0);
      g.lineTo(0, 44);
      g.lineTo(-38, 0);
      g.closePath();
      g.fill();
      g.stroke();

      drawStar4(g, 0, 0, 22, th.seal, 0);
      drawStar4(g, 0, 0, 13, th.trim, Math.PI / 4);
      g.restore();
    }

    // 顶部系列签 + 底部卡包大字名牌
    g.fillStyle = 'rgba(11, 11, 15, 0.86)';
    g.strokeStyle = th.trim;
    g.lineWidth = 1.5;
    fillRoundRect(g, x0 + 16, y0 + ph - 74, pw - 32, 52, 5);
    g.fill();
    g.stroke();

    g.font = `900 10.5px ${fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = th.trim;
    g.fillText(`${th.badge} · 精选 ${pk.count} 张`, midX, y0 + ph - 59);

    g.font = `900 ${pk.name.length >= 6 ? 17 : 19}px ${pk.isDestinyPack ? serifFonts : fonts}`;
    g.fillStyle = '#FAF6EE';
    g.fillText(pk.name, midX, y0 + ph - 38);
  }

  function drawPackIdentityOverlay(g, pk, x0, y0, pw, ph) {
    const th = pk.theme || { trim: '#ffd24c', seal: '#e60012', badge: '限拆 1/1' };
    const midX = x0 + pw * 0.5;
    g.save();
    g.fillStyle = 'rgba(11, 11, 15, 0.84)';
    g.strokeStyle = th.trim;
    g.lineWidth = 1.6;
    fillRoundRect(g, x0 + 14, y0 + ph - 56, pw - 28, 42, 5);
    g.fill();
    g.stroke();

    g.font = `900 ${pk.name.length >= 6 ? 15.5 : 17}px ${pk.isDestinyPack ? serifFonts : fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#FFF5D6';
    g.fillText(pk.name, midX, y0 + ph - 41);

    g.font = `800 10px ${fonts}`;
    g.fillStyle = th.trim;
    g.fillText(`限拆 1/1 · ${pk.price > 0 ? pk.priceText : pk.badge || th.badge}`, midX, y0 + ph - 23);
    g.restore();
  }

  /* ==================== 5. PackExperience：金红锯齿慢撕 & 搓牌/点击3D翻牌检视 ==================== */
  class PackExperience {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.phase = 'idle'; // 'preview' | 'tear' | 'rub' | 'done'
      this.packType = PACK_TYPES[0];
      this.cards = [];
      this.cardIdx = 0;

      this.isJackpotPack = false;
      this.nextPity = 0;
      this.wasPityGuaranteed = false;
      this.pityPreview = 0;

      this.tearProgress = 0;
      this.autoTearing = false;
      this.tearFly = 0;
      this._tearTimer = null;
      this.dragging = false;
      this.dragStart = null;
      this._lastPt = null;
      this._dragMovedDist = 0;
      this.particles = [];
      this.pulseRings = [];

      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
      this.flipAnim = 0; // 点击直接 3D 翻牌进度 (0 -> 1)
      this.flipping = false;
      this.rebounding = false;
      this.revealed = false;
      this.revealPop = 0;
      this.revealFlash = 0;
      this.coverFly = 0;
      this.coverFlyX = 0;
      this.coverFlyY = 0;

      this.pulsedFake = false;
      this.pulsedJackpot = false;
      this.pulsedSuspense = false;
      this.suspenseActive = false;
      this.suspenseLock = false;
      this.suspenseTimer = 0;
      this.beatFlash = 0;
      this._suspenseBeatIdx = 0;
      this._emberAcc = 0;
      this._moteAcc = 0;
      this.shake = 0;

      this.W = 360;
      this.H = 380;
      this.dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1.5);
      this.resize();
      this._bindEvents();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 360;
      this.H = rect.height || 380;
      this.dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
    }

    _clearTearTimer() {
      if (this._tearTimer) {
        clearTimeout(this._tearTimer);
        this._tearTimer = null;
      }
    }

    _resetCardRubState() {
      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
      this.flipAnim = 0;
      this.flipping = false;
      this.rebounding = false;
      this.revealed = false;
      this.revealPop = 0;
      this.revealFlash = 0;
      this.coverFly = 0;
      this.coverFlyX = 0;
      this.coverFlyY = 0;
      this.pulsedFake = false;
      this.pulsedJackpot = false;
      this.pulsedSuspense = false;
      this.suspenseActive = false;
      this.suspenseLock = false;
      this.suspenseTimer = 0;
      this.beatFlash = 0;
      this._suspenseBeatIdx = 0;
      this._emberAcc = 0;
      this._moteAcc = 0;
      this.pulseRings = [];
    }

    showShelfPreview(packType, opts = {}) {
      this._clearTearTimer();
      this.packType = resolvePack(packType);
      this.phase = 'preview';
      this.tearProgress = 0;
      this.autoTearing = false;
      this.tearFly = 0;
      this.dragging = false;
      this.particles = [];
      this.cards = [];
      this.cardIdx = 0;
      this.shake = 0;
      this.pityPreview = Number(opts?.pityCount) || 0;
      this._resetCardRubState();
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    startPack(packType, pityCount = 0, ownedIds = []) {
      this._clearTearTimer();
      const resolved = resolvePack(packType);
      const rolled = rollPackCards(resolved.id, pityCount, ownedIds);

      this.packType = resolved;
      this.cards = rolled.items;
      this.isJackpotPack = rolled.isJackpot;
      this.nextPity = rolled.nextPity;
      this.wasPityGuaranteed = rolled.wasPityGuaranteed;
      this.pityPreview = rolled.nextPity;

      this.cardIdx = 0;
      this.phase = 'tear';
      this.tearProgress = 0;
      this.autoTearing = false;
      this.tearFly = 0;
      this.dragging = false;
      this.particles = [];
      this.shake = 0;
      this._resetCardRubState();

      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
      return rolled;
    }

    quickAction() {
      if (this.phase === 'tear') {
        this._completeTear();
      } else if (this.phase === 'rub') {
        if (!this.revealed) {
          this.suspenseLock = false;
          this.flipping = false;
          this._completeReveal();
        } else {
          this.nextCard();
        }
      }
    }

    nextCard() {
      if (this.phase !== 'rub' || !this.revealed) return;
      if (this.cardIdx + 1 < this.cards.length) {
        this.cardIdx++;
        this._resetCardRubState();
        safeSFX()?.clack?.(false, 0.45);
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
      } else {
        this.phase = 'done';
        const meta = {
          packType: this.packType,
          packId: this.packType.id,
          isDestinyPack: Boolean(this.packType.isDestinyPack),
          isJackpot: this.isJackpotPack,
          nextPity: this.nextPity,
          pityMax: PITY_THRESHOLD,
          wasPityGuaranteed: this.wasPityGuaranteed
        };
        if (this.callbacks.onComplete) this.callbacks.onComplete(this.cards, meta);
        this.showShelfPreview(this.packType, { pityCount: this.nextPity });
      }
    }

    _isSuspenseCard(item) {
      return Boolean(item && (item.suspense || item.isJackpot || item.card?.isDisguisedCard || item.card?.isFake));
    }

    _suspensePalette(item) {
      if (!item || !item.card) {
        return { primary: '#ffcf4d', ring: '#ffe89c', spark: '#fff5cc', tag: '灵砂异象升温' };
      }
      if (this.packType.isDestinyPack || item.card.grade === 'SSR') {
        return { primary: '#ff2b14', ring: '#ffd447', spark: '#fff4b0', tag: '大夏国运共鸣 · 神威将破' };
      }
      if (item.card.isDisguisedCard || item.card.isFake) {
        return { primary: '#ffbe3d', ring: '#ffd86b', spark: '#ffea9e', tag: '画藏华夏英魂 · 灵砂滚烫' };
      }
      if (item.card.grade === 'PR') {
        return { primary: '#f2ba49', ring: '#ffe499', spark: '#fff7d6', tag: '鎏金强卡 · 金芒透缝' };
      }
      return { primary: '#ffcf4d', ring: '#fff099', spark: '#fff9cc', tag: '高阶灵光汇聚' };
    }

    _stateSnapshot() {
      const cur = this.cards[this.cardIdx] || null;
      return {
        phase: this.phase,
        packType: this.packType,
        cardIdx: this.cardIdx,
        total: this.cards.length,
        current: cur,
        revealed: this.revealed,
        rubRatio: this.rubRatio,
        pulsedFake: this.pulsedFake,
        pulsedJackpot: this.pulsedJackpot,
        pulsedSuspense: this.pulsedSuspense,
        suspenseActive: this.suspenseActive,
        suspenseLock: this.suspenseLock,
        suspenseProgress: clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1),
        isJackpot: this.isJackpotPack,
        isJackpotCard: Boolean(cur && cur.isJackpot),
        nextPity: this.nextPity,
        pityMax: PITY_THRESHOLD,
        wasPityGuaranteed: this.wasPityGuaranteed
      };
    }

    _spawnFoilBits(x, y, color = '#ffe59c', count = 10, kind = 'foil') {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = kind === 'mote'
          ? (18 + Math.random() * 34)
          : kind === 'star'
            ? (70 + Math.random() * 150)
            : kind === 'spark'
              ? (65 + Math.random() * 185)
              : (55 + Math.random() * 145);
        this.particles.push({
          x,
          y,
          vx: kind === 'mote' ? (Math.random() - 0.5) * 28 : Math.cos(a) * v,
          vy: kind === 'mote' ? (-32 - Math.random() * 48) : (Math.sin(a) * v - (kind === 'spark' ? 62 : 45)),
          size: kind === 'star'
            ? (4.2 + Math.random() * 5)
            : kind === 'mote'
              ? (2.2 + Math.random() * 2.5)
              : kind === 'spark'
                ? (2.3 + Math.random() * 3)
                : (2.6 + Math.random() * 3.8),
          color,
          kind,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          age: 0,
          life: kind === 'mote'
            ? (0.9 + Math.random() * 0.65)
            : kind === 'star'
              ? (0.52 + Math.random() * 0.35)
              : kind === 'spark'
                ? (0.42 + Math.random() * 0.34)
                : (0.45 + Math.random() * 0.35)
        });
      }
    }

    _emitPulseRing(color, maxR = 195, lw = 3) {
      this.pulseRings.push({
        r: 42,
        maxR,
        alpha: 0.92,
        color,
        lw,
        age: 0,
        life: 0.7
      });
    }

    _triggerSuspenseStart(cur) {
      const pal = this._suspensePalette(cur);
      this.pulsedSuspense = true;
      this.suspenseActive = true;
      if (cur.card.isDisguisedCard || cur.card.isFake) this.pulsedFake = true;
      if (cur.isJackpot) this.pulsedJackpot = true;
      this._suspenseBeatIdx = 1;
      this.beatFlash = 0.88;
      this.shake = Math.max(this.shake, 6.8);

      const sfx = safeSFX();
      sfx?.pulseFake?.();
      sfx?.vibrate?.([22, 55, 28]);

      this._emitPulseRing(pal.ring, 188, 3.0);
      this._spawnFoilBits(this.W * 0.37, this.H * 0.31, pal.spark, 12, 'spark');
      this._spawnFoilBits(this.W * 0.37, this.H * 0.31, '#fff9d6', 4, 'star');

      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _enterSuspenseLock(cur) {
      if (this.suspenseLock || this.revealed) return;
      if (!this.pulsedSuspense) this._triggerSuspenseStart(cur);
      this.suspenseLock = true;
      this.rebounding = false;
      this.beatFlash = 1.0;
      const pal = this._suspensePalette(cur);
      this._emitPulseRing(pal.ring, 216, 3.5);
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _completeTear() {
      if (this.phase !== 'tear') return;
      if (this._tearTimer || this.tearFly > 0) return;
      this.autoTearing = false;
      this.tearProgress = 1;
      this.tearFly = 0.01;
      this.shake = Math.max(this.shake, this.packType.isDestinyPack ? 11 : 7.5);
      const sfx = safeSFX();
      sfx?.tearFoil?.(0.55);
      sfx?.vibrate?.([25, 35]);

      const burstY = this.H * 0.25;
      this._spawnFoilBits(this.W * 0.5, burstY, '#ffd447', 28, 'foil');
      this._spawnFoilBits(this.W * 0.5, burstY, '#ff4020', 16, 'spark');
      this._spawnFoilBits(this.W * 0.5, burstY, '#fff8d6', 10, 'star');
      this._emitPulseRing(this.packType.isDestinyPack ? '#ff3b1d' : '#ffd447', 210, 3.4);

      this._tearTimer = setTimeout(() => {
        this._tearTimer = null;
        if (this.phase === 'tear') {
          this.phase = 'rub';
          safeSFX()?.clack?.(false, 0.5);
          if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
        }
      }, 300);
    }

    _completeReveal(fromFlip = false) {
      if (this.phase !== 'rub' || this.revealed) return;
      this.coverFly = fromFlip ? 1 : 0.01;
      this.coverFlyX = Math.max(0, this.rubX);
      this.coverFlyY = Math.max(0, this.rubY * 0.85);
      this.flipping = false;
      this.flipAnim = 1;
      this.revealed = true;
      this.suspenseLock = false;
      this.rebounding = false;
      this.rubRatio = 1;
      this.revealPop = 0.01;

      const cur = this.cards[this.cardIdx];
      const dispGrade = (cur.card.isDisguisedCard || cur.card.isFake)
        ? (cur.card.fakeGrade || 'N')
        : cur.card.grade;
      const gr = (host.V4Cards && host.V4Cards.GRADE_MAP[dispGrade]) || { idx: 0, glow: '#fff3cc' };
      const sfx = safeSFX();

      if (cur.card.isDisguisedCard || cur.card.isFake) {
        this.pulsedFake = true;
        this.revealFlash = 0.96;
        this.beatFlash = 1.0;
        this.shake = this.packType.isDestinyPack ? 13 : 10.5;
        sfx?.pulseFake?.();
        sfx?.perfectHit?.();
        sfx?.vibrate?.([25, 60, 35]);
        this._emitPulseRing(this.packType.isDestinyPack ? '#ff3818' : '#ffd866', 240, 4.2);
        this._emitPulseRing('#fff5cc', 184, 2.4);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#ffcf54', 26, 'foil');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#ff4522', 16, 'spark');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fffbe0', 12, 'star');
      } else if (cur.isJackpot) {
        this.pulsedJackpot = true;
        this.revealFlash = 1.0;
        this.beatFlash = 1.0;
        this.shake = 10.5;
        sfx?.reveal?.(gr.idx);
        sfx?.perfectHit?.();
        sfx?.vibrate?.([25, 50, 45]);
        this._emitPulseRing(gr.glow || '#ffcf4d', 248, 4.2);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, gr.glow || '#ffcf4d', 26, 'foil');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fffce3', 10, 'star');
      } else {
        sfx?.reveal?.(gr.idx);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, gr.glow || '#fff3cc', 16, 'foil');
      }

      if (this.callbacks.onCardRevealed) this.callbacks.onCardRevealed(cur);
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _bindEvents() {
      const toLocal = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: ((e.clientX - rect.left) / (rect.width || 1)) * this.W,
          y: ((e.clientY - rect.top) / (rect.height || 1)) * this.H
        };
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.phase === 'preview') {
          if (this.callbacks.onRequestBuy) this.callbacks.onRequestBuy();
          return;
        }
        if (this.phase !== 'tear' && this.phase !== 'rub') return;
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        const pt = toLocal(e);
        if (this.phase === 'rub') {
          if (this.revealed) {
            this.nextCard();
            return;
          }
          if (this.suspenseLock || this.flipping) return;
        }
        this.dragging = true;
        this.rebounding = false;
        this.dragStart = pt;
        this._lastPt = pt;
        this._dragMovedDist = 0;
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const pt = toLocal(e);
        const dx = pt.x - this._lastPt.x;
        const dy = pt.y - this._lastPt.y;
        this._dragMovedDist += Math.hypot(dx, dy);
        this._lastPt = pt;

        if (this.phase === 'tear' && this.tearFly === 0 && !this.autoTearing) {
          // 支持向右顺划或大幅横划撕开锯齿口
          const delta = Math.max(0, dx) / (this.W * 0.44);
          if (delta > 0.004) {
            this.tearProgress = clamp(this.tearProgress + delta, 0, 1);
            safeSFX()?.tearFoil?.(delta);
            const sx = this.W * 0.24 + this.tearProgress * this.W * 0.52;
            const sy = this.H * 0.23;
            this._spawnFoilBits(sx, sy, '#ffd778', 2, 'foil');
            if (Math.random() < 0.55) this._spawnFoilBits(sx, sy, '#ff4d28', 1, 'spark');
            if (this.tearProgress >= 0.74) {
              this.dragging = false;
              this._completeTear();
            }
          }
        } else if (this.phase === 'rub' && !this.revealed && !this.suspenseLock && !this.flipping) {
          this.rubX = clamp(pt.x - this.dragStart.x, -36, 210);
          this.rubY = clamp(pt.y - this.dragStart.y, -64, 155);
          this.rubRatio = clamp(Math.hypot(Math.abs(this.rubX), Math.abs(this.rubY)) / 138, 0, 1);
          const spd = Math.hypot(dx, dy);
          if (spd > 2) safeSFX()?.rubCard?.(spd / 12);

          const cur = this.cards[this.cardIdx];
          const isSus = this._isSuspenseCard(cur);
          if (isSus && this.rubRatio >= 0.16 && !this.pulsedSuspense) {
            this._triggerSuspenseStart(cur);
          }
          if (this.rubRatio >= 0.60) {
            this.dragging = false;
            if (isSus && this.suspenseTimer < SUSPENSE_DURATION) {
              this._enterSuspenseLock(cur);
            } else {
              this._completeReveal();
            }
          }
        }
      });

      const finishDrag = () => {
        if (!this.dragging) return;
        this.dragging = false;
        const isTap = this._dragMovedDist < 10;

        if (this.phase === 'tear' && this.tearFly === 0) {
          if (isTap || this.tearProgress >= 0.55) {
            // 轻点或撕过半程松手：自动顺滑沿锯齿慢撕到底！
            this.autoTearing = true;
          }
          return;
        }

        if (this.phase === 'rub' && !this.revealed && !this.suspenseLock && !this.flipping) {
          const cur = this.cards[this.cardIdx];
          const isSus = this._isSuspenseCard(cur);
          if (isTap) {
            // 轻点卡背：直接启动顺滑 3D 翻牌检视！
            this.flipping = true;
            this.flipAnim = 0.01;
            safeSFX()?.clack?.(false, 0.55);
            if (isSus && !this.pulsedSuspense) this._triggerSuspenseStart(cur);
            return;
          }
          if (this.rubRatio >= 0.42) {
            if (isSus && this.suspenseTimer < SUSPENSE_DURATION) {
              this._enterSuspenseLock(cur);
            } else {
              this._completeReveal();
            }
          } else {
            this.rebounding = true;
          }
        }
      };
      this.canvas.addEventListener('pointerup', finishDrag);
      this.canvas.addEventListener('pointercancel', finishDrag);
    }

    step(dt) {
      const cdt = Math.min(0.033, Math.max(0, dt || 0));
      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 26);
      if (this.tearFly > 0) this.tearFly = Math.min(1, this.tearFly + cdt * 3.2);
      if (this.revealPop > 0) this.revealPop = Math.min(1, this.revealPop + cdt * 3.6);
      if (this.revealFlash > 0) this.revealFlash = Math.max(0, this.revealFlash - cdt * 2.6);
      if (this.beatFlash > 0) this.beatFlash = Math.max(0, this.beatFlash - cdt * 3.4);
      if (this.coverFly > 0 && this.coverFly < 1) {
        this.coverFly = Math.min(1, this.coverFly + cdt * 3.5);
      }

      // 一键/轻点顺滑锯齿自动慢撕推进
      if (this.phase === 'tear' && this.autoTearing && this.tearFly === 0) {
        const prev = this.tearProgress;
        this.tearProgress = clamp(this.tearProgress + cdt * 2.45, 0, 1);
        safeSFX()?.tearFoil?.(this.tearProgress - prev);
        const sx = this.W * 0.24 + this.tearProgress * this.W * 0.52;
        const sy = this.H * 0.23;
        this._spawnFoilBits(sx, sy, '#ffd778', 2, 'foil');
        this._spawnFoilBits(sx, sy, '#ff4522', 1, 'spark');
        if (this.tearProgress >= 0.98) {
          this._completeTear();
        }
      }

      // 轻点 3D 翻牌动画
      if (this.phase === 'rub' && this.flipping && !this.revealed) {
        this.flipAnim = Math.min(1, this.flipAnim + cdt * 3.2);
        if (this.flipAnim >= 1) {
          this._completeReveal(true);
        }
      }

      // 慢搓偷瞄回弹插值
      if (this.phase === 'rub' && !this.revealed && this.rebounding && !this.dragging && !this.suspenseLock && !this.flipping) {
        const k = Math.min(1, cdt * 14);
        this.rubX += (0 - this.rubX) * k;
        this.rubY += (0 - this.rubY) * k;
        this.rubRatio = clamp(Math.hypot(Math.abs(this.rubX), Math.abs(this.rubY)) / 138, 0, 1);
        if (Math.abs(this.rubX) < 0.6 && Math.abs(this.rubY) < 0.6) {
          this.rubX = 0;
          this.rubY = 0;
          this.rubRatio = 0;
          this.rebounding = false;
        }
      }

      // 慢搓高潮悬念升温 + 心跳脉冲节拍
      if (this.phase === 'rub' && !this.revealed && this.pulsedSuspense && !this.flipping) {
        const cur = this.cards[this.cardIdx];
        const pal = this._suspensePalette(cur);
        const activelyHeating = this.suspenseLock || (this.dragging && this.rubRatio >= 0.16);

        if (this.suspenseLock) {
          const prog = clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1);
          const targetX = 76 + prog * 30;
          const targetY = 62 + prog * 24;
          const k = Math.min(1, cdt * 10);
          this.rubX += (targetX - this.rubX) * k;
          this.rubY += (targetY - this.rubY) * k;
          this.rubRatio = clamp(Math.hypot(Math.abs(this.rubX), Math.abs(this.rubY)) / 138, 0, 1);
          this.suspenseTimer = Math.min(SUSPENSE_DURATION, this.suspenseTimer + cdt);
        } else if (this.dragging && this.rubRatio >= 0.16) {
          const rate = 0.9 + this.rubRatio * 0.45;
          this.suspenseTimer = Math.min(SUSPENSE_DURATION, this.suspenseTimer + cdt * rate);
        } else if (!this.dragging && this.rubRatio < 0.08) {
          this.suspenseTimer = Math.max(0, this.suspenseTimer - cdt * 0.35);
          if (this.suspenseTimer === 0) this._suspenseBeatIdx = Math.min(this._suspenseBeatIdx, 1);
        }

        if (activelyHeating) {
          const beatTimes = [0, 0.42, 0.82, 1.10];
          while (this._suspenseBeatIdx < beatTimes.length && this.suspenseTimer >= beatTimes[this._suspenseBeatIdx]) {
            const idx = this._suspenseBeatIdx;
            this._suspenseBeatIdx++;
            const sfx = safeSFX();
            sfx?.pulseFake?.();
            sfx?.vibrate?.(18 + idx * 6);
            this.beatFlash = 1.0;
            this.shake = Math.max(this.shake, 4.8 + idx * 2.2);
            this._emitPulseRing(pal.ring, 178 + idx * 24, 2.5 + idx * 0.6);
            this._spawnFoilBits(this.W * 0.36, this.H * 0.31, pal.spark, 6 + idx * 3, 'spark');
            this._spawnFoilBits(this.W * 0.36, this.H * 0.31, '#fffbe0', 2 + idx, 'star');
          }

          this._emberAcc += cdt;
          const prog = clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1);
          const interval = 0.085 - prog * 0.048;
          if (this._emberAcc >= interval) {
            this._emberAcc = 0;
            const px = this.W * 0.36 + (Math.random() - 0.5) * 48;
            const py = this.H * 0.30 + (Math.random() - 0.5) * 38;
            this._spawnFoilBits(px, py, pal.spark, 1, 'spark');
          }

          if (this.suspenseLock && this.suspenseTimer >= SUSPENSE_DURATION) {
            this._completeReveal();
          }
        }
      }

      if (this.phase === 'rub' && this.revealed) {
        const cur = this.cards[this.cardIdx];
        if (this._isSuspenseCard(cur)) {
          this._moteAcc += cdt;
          if (this._moteAcc >= 0.14) {
            this._moteAcc = 0;
            const pal = this._suspensePalette(cur);
            const mx = this.W * 0.5 + (Math.random() - 0.5) * 180;
            const my = this.H * 0.72 + (Math.random() - 0.5) * 36;
            this._spawnFoilBits(mx, my, pal.spark, 1, 'mote');
          }
        }
      }

      for (let i = this.pulseRings.length - 1; i >= 0; i--) {
        const ring = this.pulseRings[i];
        ring.age += cdt;
        const t = clamp(ring.age / ring.life, 0, 1);
        ring.r = 42 + (ring.maxR - 42) * (1 - Math.pow(1 - t, 2.4));
        ring.alpha = (1 - t) * 0.9;
        if (ring.age >= ring.life) this.pulseRings.splice(i, 1);
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += cdt;
        if (p.kind === 'mote') {
          p.vx += Math.sin(p.age * 5 + p.rot) * 14 * cdt;
        } else {
          const grav = p.kind === 'spark' ? 140 : p.kind === 'star' ? 95 : 320;
          p.vy += grav * cdt;
          if (p.kind === 'spark' || p.kind === 'star') p.vx *= 1 - cdt * 1.4;
        }
        p.x += p.vx * cdt;
        p.y += p.vy * cdt;
        p.rot += p.vrot * cdt;
        if (p.age >= p.life) this.particles.splice(i, 1);
      }
    }

    draw(now) {
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.save();
      g.translate(sx, sy);

      if (this.phase === 'preview' || this.phase === 'tear') {
        this._drawPackBag(g, now, this.phase === 'tear');
      } else if (this.phase === 'rub') {
        this._drawRubCard(g, now);
      }

      for (const p of this.particles) {
        const a = clamp(1 - p.age / p.life, 0, 1);
        g.save();
        g.globalAlpha = p.kind === 'mote' ? a * 0.75 : a;
        if (p.kind === 'star') {
          g.globalCompositeOperation = 'lighter';
          g.shadowColor = p.color;
          g.shadowBlur = 10;
          drawStar4(g, p.x, p.y, p.size * (0.65 + a * 0.5), p.color, p.rot);
        } else if (p.kind === 'spark') {
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = p.color;
          g.shadowColor = p.color;
          g.shadowBlur = 8;
          g.translate(p.x, p.y);
          g.rotate(Math.atan2(p.vy, p.vx));
          g.fillRect(-p.size * 1.5, -p.size * 0.34, p.size * 3.0, p.size * 0.68);
        } else if (p.kind === 'mote') {
          g.globalCompositeOperation = 'lighter';
          drawStar4(g, p.x, p.y, p.size * 1.25, p.color, now * 0.002 + p.rot);
        } else {
          g.fillStyle = p.color;
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.65);
        }
        g.restore();
      }
      g.restore();
    }

    _traceSerratedEdge(g, x0, y, w, teeth, amp, reverse) {
      const step = w / teeth;
      if (!reverse) {
        g.lineTo(x0, y);
        for (let i = 1; i <= teeth; i++) {
          const x = x0 + i * step;
          const dy = (i % 2 === 1) ? -amp : amp;
          g.lineTo(x, i === teeth ? y : y + dy);
        }
      } else {
        g.lineTo(x0 + w, y);
        for (let i = teeth - 1; i >= 0; i--) {
          const x = x0 + i * step;
          const dy = (i % 2 === 1) ? -amp : amp;
          g.lineTo(x, i === 0 ? y : y + dy);
        }
      }
    }

    _renderPackGraphic(g, packImg, x0, y0, pw, ph, now) {
      if (packImg) {
        if (host.V4Cards && host.V4Cards.drawImageCover) {
          host.V4Cards.drawImageCover(g, packImg, x0, y0, pw, ph, 0.5, 0.5);
        } else {
          g.drawImage(packImg, x0, y0, pw, ph);
        }
        drawPackIdentityOverlay(g, this.packType, x0, y0, pw, ph);
      } else {
        drawProceduralPackFace(g, this.packType, x0, y0, pw, ph, now);
      }
    }

    _drawPackBag(g, now, tearingMode) {
      const pw = Math.min(238, this.H * 0.62);
      const ph = pw * 1.48;
      const cx = this.W * 0.5;
      const cy = this.H * 0.52 + (tearingMode ? 0 : Math.sin(now * 0.0022) * 3.5);
      const tilt = tearingMode ? -0.035 : -0.065 + Math.sin(now * 0.0018) * 0.015;
      const x0 = -pw * 0.5;
      const y0 = -ph * 0.5;
      const tearY = y0 + ph * 0.145;
      const teeth = 22;
      const toothAmp = 3.1;
      const packImg = getPackImage(this.packType);
      const isDestiny = Boolean(this.packType.isDestinyPack);

      // 高珍惜卡包暖金/国运赤金背光氛围晕
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0052);
      const rad = g.createRadialGradient(cx, cy, 24, cx, cy, pw * (0.86 + pulse * 0.1));
      if (isDestiny) {
        rad.addColorStop(0, `rgba(230, 0, 18, ${(0.34 + pulse * 0.18).toFixed(3)})`);
        rad.addColorStop(0.55, `rgba(255, 200, 60, ${(0.18 + pulse * 0.08).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        rad.addColorStop(0, `rgba(255, 206, 98, ${(0.24 + pulse * 0.15).toFixed(3)})`);
        rad.addColorStop(0.6, `rgba(255, 140, 36, ${(0.10 + pulse * 0.06).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(255, 140, 36, 0)');
      }
      g.fillStyle = rad;
      g.fillRect(0, 0, this.W, this.H);

      g.save();
      g.translate(cx, cy);
      g.rotate(tilt);

      // 下半袋体（锯齿撕口与立体投影）
      g.save();
      g.shadowColor = 'rgba(10, 3, 2, 0.75)';
      g.shadowBlur = 20;
      g.shadowOffsetX = 4;
      g.shadowOffsetY = 14;
      g.beginPath();
      g.moveTo(x0, tearY);
      this._traceSerratedEdge(g, x0, tearY, pw, teeth, toothAmp, false);
      g.lineTo(x0 + pw, y0 + ph);
      g.lineTo(x0, y0 + ph);
      g.closePath();
      g.clip();
      this._renderPackGraphic(g, packImg, x0, y0, pw, ph, now);
      g.restore();

      // 铝箔流光掠影
      if (!tearingMode || this.tearProgress < 0.15) {
        const sw = ((now * 0.00058) % 1.8) - 0.4;
        g.save();
        g.globalCompositeOperation = 'screen';
        g.beginPath();
        g.rect(x0 + 8, y0 + 8, pw - 16, ph - 16);
        g.clip();
        const sg = g.createLinearGradient(x0 + sw * pw, y0, x0 + sw * pw + 60, y0 + ph);
        sg.addColorStop(0, '#fff0');
        sg.addColorStop(0.5, isDestiny ? '#ffd44766' : '#fff6d250');
        sg.addColorStop(1, '#fff0');
        g.fillStyle = sg;
        g.fillRect(x0, y0, pw, ph);
        g.restore();
      }

      // 锯齿慢撕金红透光裂缝 + 射出神芒光束！
      if (this.tearProgress > 0.02) {
        const slitW = (pw - 8) * this.tearProgress;
        g.save();
        g.globalCompositeOperation = 'lighter';
        // 射向袋外的金红扇形透光光束
        const beamH = 26 + this.tearProgress * 44;
        const beamGrad = g.createLinearGradient(0, tearY + 4, 0, tearY - beamH);
        beamGrad.addColorStop(0, isDestiny ? 'rgba(255, 68, 24, 0.88)' : 'rgba(255, 206, 82, 0.80)');
        beamGrad.addColorStop(0.5, 'rgba(255, 232, 130, 0.35)');
        beamGrad.addColorStop(1, 'rgba(255, 232, 130, 0)');
        g.fillStyle = beamGrad;
        g.beginPath();
        g.moveTo(x0 + 4, tearY + 2);
        g.lineTo(x0 + 4 + slitW, tearY + 2);
        g.lineTo(x0 + 16 + slitW * 1.06, tearY - beamH);
        g.lineTo(x0 - 8, tearY - beamH * 0.7);
        g.closePath();
        g.fill();

        // 核心炽白+朱红裂隙线
        g.fillStyle = '#E60012';
        g.shadowColor = '#ff3818';
        g.shadowBlur = 16;
        g.fillRect(x0 + 4, tearY - 3.5, slitW, 7);
        g.fillStyle = '#FFF5BD';
        g.shadowColor = '#FFD447';
        g.shadowBlur = 12;
        g.fillRect(x0 + 4, tearY - 1.8, slitW, 3.6);
        drawStar4(g, x0 + 4 + slitW, tearY, 8 + this.tearProgress * 6, '#FFF8D6', now * 0.006);
        g.restore();
      }

      // 上半锯齿撕裂封口（随拖拽卷起剥离）
      g.save();
      const flyX = this.tearFly * 190;
      const flyY = -this.tearFly * 102;
      g.translate(x0 + pw + flyX, tearY + flyY);
      g.rotate(this.tearProgress * 0.28 + this.tearFly * 0.62);
      g.translate(-(x0 + pw), -tearY);
      g.globalAlpha = clamp(1 - this.tearFly, 0, 1);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + pw, y0);
      g.lineTo(x0 + pw, tearY);
      this._traceSerratedEdge(g, x0, tearY, pw, teeth, toothAmp, true);
      g.closePath();
      g.clip();
      this._renderPackGraphic(g, packImg, x0, y0, pw, ph, now);
      g.restore();

      // 虚线撕口引导线与高对比 P5 撕口标签
      if (this.tearFly === 0) {
        g.strokeStyle = isDestiny ? '#FFD447' : '#ffd990';
        g.lineWidth = 2;
        g.setLineDash([7, 5]);
        g.beginPath();
        g.moveTo(x0 - 10, tearY);
        g.lineTo(x0 + pw + 10, tearY);
        g.stroke();
        g.setLineDash([]);

        const tagW = 104;
        const tagH = 24;
        const tx = x0 + pw - tagW + 10 + this.tearProgress * 14;
        g.fillStyle = isDestiny ? '#E60012' : '#ffc660';
        g.strokeStyle = isDestiny ? '#FFD447' : '#431706';
        g.lineWidth = 1.4;
        fillRoundRect(g, tx, tearY - 13, tagW, tagH, 3);
        g.fill();
        g.stroke();

        g.font = `900 11.5px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = isDestiny ? '#FFF6CC' : '#3a1304';
        g.fillText(tearingMode ? '划开锯齿 / 点击撕 »' : '点击开启封缄 »', tx + tagW * 0.5, tearY - 1);
      }

      g.restore();
    }

    _drawRubCard(g, now) {
      const cur = this.cards[this.cardIdx];
      if (!cur) return;
      const ch = Math.min(318, this.H * 0.84);
      const cw = ch * (5 / 7);
      const cx = this.W * 0.5;
      const cy = this.H * 0.50;
      const isDisguised = Boolean(cur.card.isDisguisedCard || cur.card.isFake);
      const dispGrade = isDisguised ? (cur.card.fakeGrade || 'N') : cur.card.grade;
      const gr = (host.V4Cards && host.V4Cards.GRADE_MAP[dispGrade]) || { idx: 0, glow: '#ffe89c' };
      const pal = this._suspensePalette(cur);
      const susProg = clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1);

      // 1. 悬念心跳光环 & 揭晓背景圣光
      if (this.revealed || this.suspenseActive) {
        const glowColor = this.packType.isDestinyPack ? '#ff3818' : (isDisguised ? '#ffbe3d' : (cur.isJackpot ? pal.primary : gr.glow));
        const freq = this.revealed ? 0.008 : (0.009 + susProg * 0.016);
        const beat = 0.5 + 0.5 * Math.sin(now * freq);
        const thump = this.beatFlash * 24;
        const radSize = (this.revealed ? 184 : (140 + susProg * 62)) + beat * 13 + thump;
        const alphaVal = this.revealed
          ? (cur.isJackpot || isDisguised ? 0.56 : 0.40)
          : clamp(0.28 + susProg * 0.44 + beat * 0.14 + this.beatFlash * 0.22, 0, 0.92);
        const alphaHex = Math.round(alphaVal * 255).toString(16).padStart(2, '0');

        const rad = g.createRadialGradient(cx, cy, 20, cx, cy, radSize);
        rad.addColorStop(0, glowColor + alphaHex);
        rad.addColorStop(0.55, glowColor + (this.suspenseActive ? '3b' : '22'));
        rad.addColorStop(1, glowColor + '00');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);

        if ((this.suspenseActive && !this.revealed && susProg > 0.04) || (this.revealed && this._isSuspenseCard(cur))) {
          g.save();
          g.translate(cx, cy);
          g.rotate(now * (this.revealed ? 0.00038 : (0.0005 + susProg * 0.0011)));
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = pal.ring;
          g.globalAlpha = this.revealed ? 0.16 : clamp(0.08 + susProg * 0.24 + this.beatFlash * 0.15, 0, 0.44);
          const rays = 10;
          for (let i = 0; i < rays; i++) {
            g.rotate((Math.PI * 2) / rays);
            g.beginPath();
            g.moveTo(0, 0);
            const spread = i % 2 === 0 ? (11 + susProg * 8) : (5 + susProg * 4);
            g.lineTo(-spread, -radSize * 1.05);
            g.lineTo(spread, -radSize * 1.05);
            g.closePath();
            g.fill();
          }
          g.restore();
        }
      }

      // 2. 脉冲扩散环
      for (const ring of this.pulseRings) {
        g.save();
        g.globalAlpha = ring.alpha;
        g.strokeStyle = ring.color;
        g.lineWidth = ring.lw;
        g.shadowColor = ring.color;
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(cx, cy, ring.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // 3. 剩余卡堆厚度层
      const remain = this.cards.length - this.cardIdx - 1;
      for (let i = Math.min(3, remain); i >= 1; i--) {
        g.save();
        g.translate(cx - i * 4, cy + i * 5);
        g.rotate(-i * 0.032);
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }

      // 4A. 若处于轻点 3D 翻牌过渡中：绘制绕 Y 轴顺滑翻转（前半程卡背收窄，后半程卡面展开）
      if (this.flipping && !this.revealed) {
        const t = this.flipAnim;
        const scaleX = Math.max(0.04, Math.abs(Math.cos(t * Math.PI)));
        const showFace = t >= 0.5;
        g.save();
        g.translate(cx, cy - Math.sin(t * Math.PI) * 10);
        g.scale(scaleX, 1 + Math.sin(t * Math.PI) * 0.05);
        g.shadowColor = pal.primary;
        g.shadowBlur = 24;
        const tex = showFace
          ? host.V4Cards.renderCardTexture(cur.card, { peelStage: cur.peelStage, awakened: cur.awakened, showAnomaly: true })
          : host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(tex, -cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
        return;
      }

      // 4B. 常规慢搓偷瞄 & 揭晓检视底卡
      const popScale = this.revealed ? 1 + Math.sin(this.revealPop * Math.PI) * 0.085 : (1 + this.beatFlash * 0.018);
      const tremor = (this.suspenseLock && !this.revealed) ? (1.2 + susProg * 3.6) : 0;
      const jx = tremor ? (Math.random() - 0.5) * tremor : 0;
      const jy = tremor ? (Math.random() - 0.5) * tremor : 0;

      g.save();
      g.translate(cx + jx, cy + jy);
      g.scale(popScale, popScale);
      g.shadowColor = (this.suspenseActive || this.revealed) && (cur.isJackpot || isDisguised)
        ? pal.primary
        : 'rgba(0,0,0,0.65)';
      g.shadowBlur = (this.suspenseActive || this.revealed) && (cur.isJackpot || isDisguised)
        ? (22 + susProg * 16 + this.beatFlash * 10)
        : 22;
      const faceTex = host.V4Cards.renderCardTexture(cur.card, {
        peelStage: cur.peelStage,
        awakened: cur.awakened,
        showAnomaly: true
      });
      g.drawImage(faceTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      if (!this.revealed && this.rubRatio > 0.03) {
        const ox = Math.max(0, this.rubX);
        const oy = Math.max(0, this.rubY * 0.85);
        g.save();
        fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 10);
        g.clip();
        g.fillStyle = 'rgba(4, 7, 14, 0.42)';
        g.fillRect(-cw * 0.5 + ox - 8, -ch * 0.5 + oy - 8, cw, ch);

        if (this.suspenseActive && this.rubRatio > 0.14) {
          g.globalCompositeOperation = 'lighter';
          const cg = g.createRadialGradient(-cw * 0.34, -ch * 0.38, 4, -cw * 0.34, -ch * 0.38, 78 + susProg * 36 + this.beatFlash * 16);
          cg.addColorStop(0, pal.spark + 'aa');
          cg.addColorStop(0.55, pal.primary + '44');
          cg.addColorStop(1, pal.primary + '00');
          g.fillStyle = cg;
          g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        }
        g.restore();
      }

      if (this.revealed && (cur.isJackpot || isDisguised)) {
        const sw = ((now * 0.0011) % 1.9) - 0.45;
        g.save();
        fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 11);
        g.clip();
        const sg = g.createLinearGradient(-cw * 0.5 + sw * cw * 1.4, -ch * 0.5, -cw * 0.5 + sw * cw * 1.4 + 62, ch * 0.5);
        sg.addColorStop(0, '#fff0');
        sg.addColorStop(0.5, '#fff6cc60');
        sg.addColorStop(1, '#fff0');
        g.fillStyle = sg;
        g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }
      g.restore();

      // 5. 覆盖卡背
      if (!this.revealed || (this.coverFly > 0 && this.coverFly < 1)) {
        g.save();
        let ox = this.rubX;
        let oy = this.rubY * 0.85;
        let rot = ox * 0.0012;
        if (this.revealed) {
          const ease = 1 - Math.pow(1 - this.coverFly, 2.2);
          ox = this.coverFlyX + ease * 195;
          oy = this.coverFlyY + ease * 135;
          rot = this.coverFlyX * 0.0012 + ease * 0.38;
          g.globalAlpha = clamp(1 - this.coverFly * 1.15, 0, 1);
        }
        g.translate(cx + ox + jx * 0.6, cy + oy + jy * 0.6);
        g.rotate(rot);
        g.shadowColor = 'rgba(0,0,0,0.72)';
        g.shadowBlur = 16;
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);

        if (!this.revealed) {
          if (this.suspenseLock) {
            const bw = 162;
            const bh = 38;
            g.fillStyle = '#0e1320f0';
            g.strokeStyle = pal.ring;
            g.lineWidth = 1.6;
            fillRoundRect(g, -bw * 0.5, -bh * 0.5, bw, bh, 4);
            g.fill();
            g.stroke();

            g.font = `900 11.5px ${fonts}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillStyle = '#ffefbd';
            g.fillText(pal.tag, 0, -5);

            const barW = bw - 22;
            const bx = -barW * 0.5;
            const by = 8;
            g.fillStyle = '#253244';
            g.fillRect(bx, by, barW, 4);
            g.fillStyle = pal.ring;
            g.fillRect(bx, by, barW * susProg, 4);
          } else if (this.rubRatio < 0.05) {
            g.fillStyle = '#0b0c12eb';
            g.strokeStyle = '#ffce62';
            g.lineWidth = 1.4;
            fillRoundRect(g, -74, -16, 148, 32, 4);
            g.fill();
            g.stroke();
            g.font = `900 11.5px ${fonts}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillStyle = '#ffefbd';
            g.fillText('慢搓偷瞄 / 轻点翻牌', 0, 0.5);
          }
        }
        g.restore();
      }

      // 6. 揭晓后底部轻提示（进度 & 下一张指引）
      if (this.revealed) {
        g.save();
        const hintY = Math.min(this.H - 14, cy + ch * 0.5 + 16);
        g.font = `900 11.5px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = isDisguised ? '#ffd86b' : '#e6eef8';
        const stepTxt = `(${this.cardIdx + 1}/${this.cards.length}) `;
        const tailTxt = this.cardIdx + 1 < this.cards.length ? '点击检视下一张 »' : '点击收入卡册 »';
        g.fillText(stepTxt + (isDisguised ? '古画暗藏真名 · ' : '') + tailTxt, cx, hintY);
        g.restore();
      }

      // 7. 揭晓破晓闪光
      if (this.revealFlash > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const fr = g.createRadialGradient(cx, cy, 10, cx, cy, cw * 1.2);
        fr.addColorStop(0, `rgba(255, 248, 210, ${(this.revealFlash * 0.76).toFixed(3)})`);
        fr.addColorStop(0.55, `rgba(255, 196, 82, ${(this.revealFlash * 0.36).toFixed(3)})`);
        fr.addColorStop(1, 'rgba(255, 196, 82, 0)');
        g.fillStyle = fr;
        g.fillRect(0, 0, this.W, this.H);
        g.restore();
      }
    }
  }

  /* ==================== 6. 真名揭印锁定检测 & PeelRitual（纯 24×34 逻辑网格 · 零像素回读） ==================== */
  function checkPeelLock(card, toStage = 1, opts = {}) {
    const def = (host.V4Cards && host.V4Cards.resolveCard) ? host.V4Cards.resolveCard(card) : card;
    if (!def || (!def.isDisguisedCard && !def.isFake)) {
      return {
        locked: true,
        lockedBy: 'not_disguised',
        stage: 0,
        grade: def?.grade || 'N',
        unlockLabel: '',
        reason: '凡俗兽卡表里一致，无需揭除假标'
      };
    }

    const targetStage = clamp(Math.round(Number(toStage) || 1), 0, 1);
    if (opts.locked === true) {
      return {
        locked: true,
        lockedBy: opts.lockedBy || 'explicit',
        stage: targetStage,
        grade: def.grade,
        unlockLabel: opts.unlockLabel || '真名尚未唤醒',
        reason: opts.lockReason || '当前剧情节点尚未触发真名唤醒'
      };
    }

    // 若外部传入了自定义 V4World.getPeelUnlockRule 钩子且明确返回 allowed: false，则尊重外部规则
    if (opts.state && host.V4World?.getPeelUnlockRule) {
      const worldRule = host.V4World.getPeelUnlockRule(targetStage, opts.state, opts.entry || null);
      if (worldRule && worldRule.allowed === false) {
        return {
          locked: true,
          lockedBy: worldRule.lockedBy || 'world_rule',
          stage: targetStage,
          grade: def.grade,
          unlockLabel: worldRule.unlockLabel || '真名尚未解封',
          reason: worldRule.reason || '尚未达到真名唤醒时机'
        };
      }
    }

    return {
      locked: false,
      lockedBy: null,
      stage: targetStage,
      grade: def.grade,
      unlockLabel: `${def.trueTitle || def.name}`,
      reason: ''
    };
  }

  class PeelRitual {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.maskCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : { width: 240, height: 336, getContext: () => null };
      this.maskCanvas.width = 240;
      this.maskCanvas.height = 336;
      this.mg = this.maskCanvas.getContext('2d');
      this.gridW = 24;
      this.gridH = 34;
      this.grid = new Uint8Array(this.gridW * this.gridH);

      this.card = null;
      this.fromStage = 0;
      this.toStage = 1;
      this.opts = {};
      this.locked = false;
      this.lockInfo = null;
      this.lockReason = '';
      this.done = false;
      this.progress = 0;
      this.milestone30Fired = false;
      this.dragging = false;
      this.lastMaskPt = null;
      this.flakes = [];
      this.heatTrails = [];
      this.pulseRings = [];
      this.burstAge = 0;
      this.shake = 0;
      this._moteAcc = 0;
      this.W = 300;
      this.H = 380;
      this.dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1.5);
      this._bindEvents();
    }

    isLocked() {
      return Boolean(this.locked);
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 300;
      this.H = rect.height || 380;
      this.dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
    }

    _cardBox() {
      const ch = Math.min(330, Math.max(220, this.H - 24));
      const cw = Math.round(ch * (236 / 330));
      return { cw, ch, ox: (this.W - cw) * 0.5, oy: (this.H - ch) * 0.5 };
    }

    open(card, fromStage = 0, toStage = 1, opts = {}) {
      this.card = (host.V4Cards && host.V4Cards.resolveCard) ? host.V4Cards.resolveCard(card) : card;
      this.fromStage = Number(fromStage) >= 1 ? 1 : 0;
      this.toStage = Number(toStage) >= 1 ? 1 : 1;
      this.opts = opts || {};

      const lockInfo = checkPeelLock(this.card, this.toStage, this.opts);
      this.locked = Boolean(lockInfo.locked);
      this.lockInfo = lockInfo;
      this.lockReason = lockInfo.reason || '';

      this.done = false;
      this.progress = 0;
      this.milestone30Fired = false;
      this.dragging = false;
      this.lastMaskPt = null;
      this.grid.fill(0);
      this.flakes = [];
      this.heatTrails = [];
      this.pulseRings = [];
      this.burstAge = 0;
      this.shake = 0;
      this._moteAcc = 0;

      this.resize();

      if (this.mg) {
        this.mg.globalCompositeOperation = 'source-over';
        this.mg.clearRect(0, 0, 240, 336);
        const topTex = host.V4Cards.renderCardTexture(this.card, {
          peelStage: 0,
          awakened: false,
          showAnomaly: true,
          scars: this.opts?.scars
        });
        if (!topTex._mock) this.mg.drawImage(topTex, 0, 0, 240, 336);
      }

      if (this.callbacks.onProgress) this.callbacks.onProgress(0, false);
      if (this.locked && this.callbacks.onLocked) this.callbacks.onLocked(lockInfo, this.card);
      return {
        opened: !this.locked,
        locked: this.locked,
        reason: this.lockReason,
        lockInfo,
        fromStage: this.fromStage,
        toStage: this.toStage
      };
    }

    _notifyLockedAttempt() {
      this.shake = Math.max(this.shake, 5.5);
      safeSFX()?.telegraphWarn?.();
      safeSFX()?.vibrate?.([20, 30, 20]);
      if (this.callbacks.onLockedAttempt) this.callbacks.onLockedAttempt(this.lockInfo, this.card);
    }

    instantComplete() {
      if (!this.card || this.done) return false;
      if (this.locked) {
        this._notifyLockedAttempt();
        return false;
      }
      if (this.mg) this.mg.clearRect(0, 0, 240, 336);
      this._finish();
      return true;
    }

    _spawnRing(color, maxR, lw) {
      this.pulseRings.push({ r: 46, maxR, color, lw, age: 0, life: 0.68 });
    }

    _spawnScratchParticles(lx, ly, heated) {
      const paperPalette = ['#cfc3a6', '#a89a7e', '#9e231b', '#6e624f'];
      const sparkPalette = ['#ffe478', '#ffbe33', '#ff4d24', '#fff7cc'];

      for (let i = 0; i < 3; i++) {
        this.flakes.push({
          kind: 'flake',
          x: lx + (Math.random() - 0.5) * 18,
          y: ly + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 95,
          vy: 15 + Math.random() * 90,
          w: 2.8 + Math.random() * 3.5,
          h: 1.9 + Math.random() * 2.6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 16,
          color: paperPalette[Math.floor(Math.random() * paperPalette.length)],
          age: 0,
          life: 0.38 + Math.random() * 0.24
        });
      }

      const sparkCount = heated ? 4 : 2;
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 55 + Math.random() * (heated ? 155 : 100);
        this.flakes.push({
          kind: 'spark',
          x: lx + (Math.random() - 0.5) * 14,
          y: ly + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 32,
          w: 2.2 + Math.random() * 2.2,
          h: 2.0,
          rot: a,
          vrot: 0,
          color: sparkPalette[Math.floor(Math.random() * sparkPalette.length)],
          age: 0,
          life: 0.28 + Math.random() * 0.24
        });
      }

      this.heatTrails.push({
        x: lx,
        y: ly,
        r: heated ? 26 : 20,
        age: 0,
        life: 0.36
      });
      if (this.heatTrails.length > 28) this.heatTrails.shift();
    }

    _triggerMilestone30() {
      this.milestone30Fired = true;
      this.shake = 7.5;
      const sfx = safeSFX();
      sfx?.pulseFake?.();
      sfx?.vibrate?.([22, 48, 30]);
      this._spawnRing('#ffd55e', 180, 3.4);

      const { cw, ch } = this._cardBox();
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.2;
        const rx = cx + Math.cos(a) * (cw * 0.35);
        const ry = cy + Math.sin(a) * (ch * 0.35);
        const spd = 85 + Math.random() * 115;
        this.flakes.push({
          kind: i % 4 === 0 ? 'star' : 'spark',
          x: rx,
          y: ry,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 22,
          w: i % 4 === 0 ? 5.2 : (2.6 + Math.random() * 2.2),
          h: 2.2,
          rot: a,
          vrot: (Math.random() - 0.5) * 8,
          color: i % 2 === 0 ? '#ffe885' : '#ff4d24',
          age: 0,
          life: 0.48 + Math.random() * 0.26
        });
      }

      if (this.callbacks.onMilestone) this.callbacks.onMilestone(0.3, this.card);
    }

    _finish() {
      if (this.done) return;
      this.done = true;
      this.progress = 1;
      this.burstAge = 0.01;
      this.shake = 13;

      const sfx = safeSFX();
      if (sfx?.trueNameAwaken) sfx.trueNameAwaken();
      else sfx?.awaken?.();
      sfx?.vibrate?.([30, 50, 65]);

      this._spawnRing('#ffe98a', 246, 4.5);
      this._spawnRing('#e60012', 190, 2.8);

      const { cw, ch } = this._cardBox();
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;

      // 假标旧纸与朱砂残印崩裂飞溅
      for (let i = 0; i < 24; i++) {
        const px = cx + (Math.random() - 0.5) * cw * 0.86;
        const py = cy + (Math.random() - 0.5) * ch * 0.86;
        const a = Math.atan2(py - cy, px - cx) + (Math.random() - 0.5) * 0.5;
        const v = 95 + Math.random() * 185;
        this.flakes.push({
          kind: 'shard',
          x: px,
          y: py,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 58,
          w: 7 + Math.random() * 8,
          h: 4.5 + Math.random() * 6,
          skew: (Math.random() - 0.5) * 0.65,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 18,
          color: i % 4 === 0 ? '#9e231b' : (i % 2 === 0 ? '#cfc3a6' : '#7d725e'),
          age: 0,
          life: 0.68 + Math.random() * 0.36
        });
      }

      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 80 + Math.random() * 240;
        this.flakes.push({
          kind: 'spark',
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 50,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 45,
          w: 2.6 + Math.random() * 3.2,
          h: 2.5,
          rot: a,
          vrot: 0,
          color: i % 3 === 0 ? '#fff9d6' : (i % 3 === 1 ? '#ffe066' : '#ff3b1d'),
          age: 0,
          life: 0.62 + Math.random() * 0.38
        });
      }

      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
        const v = 65 + Math.random() * 145;
        this.flakes.push({
          kind: 'star',
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 42,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 30,
          w: 5.5 + Math.random() * 5,
          h: 5.5,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 7,
          color: i % 2 === 0 ? '#fffbe2' : '#ffd866',
          age: 0,
          life: 0.58 + Math.random() * 0.35
        });
      }

      if (this.callbacks.onProgress) this.callbacks.onProgress(1, true);
      if (this.callbacks.onAwakened) this.callbacks.onAwakened(this.card);
    }

    _stampMask(mx, my) {
      if (this.mg) {
        this.mg.save();
        this.mg.globalCompositeOperation = 'destination-out';
        const grad = this.mg.createRadialGradient(mx, my, 7, mx, my, 32);
        grad.addColorStop(0, 'rgba(0,0,0,1)');
        grad.addColorStop(0.72, 'rgba(0,0,0,0.96)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        this.mg.fillStyle = grad;
        this.mg.beginPath();
        this.mg.arc(mx, my, 32, 0, Math.PI * 2);
        this.mg.fill();
        this.mg.restore();
      }

      // 纯 24×34 逻辑网格统计擦除进度，100% 零像素回读！
      const gxC = (mx / 240) * this.gridW;
      const gyC = (my / 336) * this.gridH;
      const rG = 3.1;
      for (let gy = Math.max(0, Math.floor(gyC - rG)); gy <= Math.min(this.gridH - 1, Math.ceil(gyC + rG)); gy++) {
        for (let gx = Math.max(0, Math.floor(gxC - rG)); gx <= Math.min(this.gridW - 1, Math.ceil(gxC + rG)); gx++) {
          if ((gx + 0.5 - gxC) ** 2 + (gy + 0.5 - gyC) ** 2 <= rG * rG) {
            this.grid[gy * this.gridW + gx] = 1;
          }
        }
      }
    }

    _scratchAt(clientX, clientY) {
      if (!this.card || this.done) return;
      if (this.locked) {
        this._notifyLockedAttempt();
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const lx = ((clientX - rect.left) / (rect.width || 1)) * this.W;
      const ly = ((clientY - rect.top) / (rect.height || 1)) * this.H;
      const { cw, ch, ox, oy } = this._cardBox();
      const mx = ((lx - ox) / cw) * 240;
      const my = ((ly - oy) / ch) * 336;
      if (mx < -18 || mx > 258 || my < -18 || my > 354) {
        this.lastMaskPt = null;
        return;
      }

      if (this.lastMaskPt) {
        const dist = Math.hypot(mx - this.lastMaskPt.x, my - this.lastMaskPt.y);
        const steps = Math.max(1, Math.min(10, Math.ceil(dist / 9)));
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          this._stampMask(
            this.lastMaskPt.x + (mx - this.lastMaskPt.x) * t,
            this.lastMaskPt.y + (my - this.lastMaskPt.y) * t
          );
        }
      } else {
        this._stampMask(mx, my);
      }
      this.lastMaskPt = { x: mx, y: my };

      safeSFX()?.scratchPaint?.();
      this._spawnScratchParticles(lx, ly, this.milestone30Fired);

      let cleared = 0;
      for (let i = 0; i < this.grid.length; i++) cleared += this.grid[i];
      this.progress = clamp(cleared / this.grid.length, 0, 1);

      if (this.progress >= 0.28 && !this.milestone30Fired) {
        this._triggerMilestone30();
      }

      if (this.callbacks.onProgress) this.callbacks.onProgress(this.progress, false);

      if (this.progress >= 0.45) {
        if (this.mg) this.mg.clearRect(0, 0, 240, 336);
        this._finish();
      }
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.card || this.done) return;
        if (this.locked) {
          this._notifyLockedAttempt();
          return;
        }
        try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
        this.dragging = true;
        this.lastMaskPt = null;
        this._scratchAt(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (this.dragging && !this.locked) this._scratchAt(e.clientX, e.clientY);
      });
      const stop = () => {
        this.dragging = false;
        this.lastMaskPt = null;
      };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }

    step(dt) {
      const cdt = Math.min(0.033, Math.max(0, dt || 0));
      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 24);
      if (this.burstAge > 0 && this.burstAge < 1) {
        this.burstAge = Math.min(1, this.burstAge + cdt * 2.1);
      }

      if (this.card && (this.milestone30Fired || this.done)) {
        this._moteAcc += cdt;
        if (this._moteAcc >= (this.done ? 0.14 : 0.22)) {
          this._moteAcc = 0;
          const { cw, ch } = this._cardBox();
          this.flakes.push({
            kind: 'mote',
            x: this.W * 0.5 + (Math.random() - 0.5) * cw * 0.92,
            y: this.H * 0.5 + (Math.random() - 0.2) * ch * 0.55,
            vx: (Math.random() - 0.5) * 20,
            vy: -34 - Math.random() * 44,
            w: 2.2 + Math.random() * 2.4,
            h: 2.2,
            rot: Math.random() * Math.PI,
            vrot: 1.5,
            color: Math.random() < 0.5 ? '#ffe78a' : '#ffbd3a',
            age: 0,
            life: 0.95 + Math.random() * 0.55
          });
        }
      }

      for (let i = this.heatTrails.length - 1; i >= 0; i--) {
        const h = this.heatTrails[i];
        h.age += cdt;
        if (h.age >= h.life) this.heatTrails.splice(i, 1);
      }

      for (let i = this.pulseRings.length - 1; i >= 0; i--) {
        const r = this.pulseRings[i];
        r.age += cdt;
        const t = clamp(r.age / r.life, 0, 1);
        r.r = 46 + (r.maxR - 46) * (1 - Math.pow(1 - t, 2.3));
        if (r.age >= r.life) this.pulseRings.splice(i, 1);
      }

      for (let i = this.flakes.length - 1; i >= 0; i--) {
        const f = this.flakes[i];
        f.age += cdt;
        if (f.kind === 'mote') {
          f.vx += Math.sin(f.age * 5 + f.rot) * 12 * cdt;
        } else {
          const grav = f.kind === 'spark' ? 120 : f.kind === 'star' ? 85 : (f.kind === 'shard' ? 320 : 250);
          f.vy += grav * cdt;
          if (f.kind === 'spark' || f.kind === 'star') f.vx *= 1 - cdt * 1.5;
        }
        f.x += f.vx * cdt;
        f.y += f.vy * cdt;
        f.rot += f.vrot * cdt;
        if (f.age >= f.life) this.flakes.splice(i, 1);
      }
    }

    _drawFractureCracks(g, cw, ch, heat, pulse) {
      const alpha = clamp(0.35 + heat * 0.55 + pulse * 0.16, 0, 0.96);
      const scale = 0.55 + heat * 0.45;
      const branches = [
        [[0, 0], [22, -34], [52, -52], [86, -98]],
        [[0, 0], [-28, -22], [-58, -68], [-94, -108]],
        [[0, 0], [36, 26], [66, 74], [98, 118]],
        [[0, 0], [-24, 38], [-62, 72], [-88, 126]]
      ];
      g.save();
      fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 10);
      g.clip();
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = `rgba(255, 222, 112, ${alpha.toFixed(3)})`;
      g.shadowColor = '#ffaa22';
      g.shadowBlur = 10 + heat * 8;
      g.lineWidth = 1.6 + heat * 1.1;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const pts of branches) {
        g.beginPath();
        pts.forEach(([px, py], idx) => {
          const x = px * scale;
          const y = py * scale;
          if (idx === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        });
        g.stroke();
      }
      g.restore();
    }

    draw(now) {
      if (!this.card) return;
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      const { cw, ch } = this._cardBox();
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;
      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sc = this.done ? 1 + Math.sin(this.burstAge * Math.PI) * 0.085 : 1;
      const heat = this.milestone30Fired ? clamp((this.progress - 0.28) / 0.17, 0, 1) : 0;
      const pulse = 0.5 + 0.5 * Math.sin(now * (0.011 + heat * 0.012));

      g.save();
      g.translate(sx, sy);

      if (this.milestone30Fired && !this.done) {
        const rad = g.createRadialGradient(cx, cy, 30, cx, cy, 158 + pulse * 26 + heat * 24);
        rad.addColorStop(0, `rgba(255, 198, 66, ${(0.34 + heat * 0.26 + pulse * 0.16).toFixed(3)})`);
        rad.addColorStop(0.65, `rgba(230, 0, 18, ${(0.16 + heat * 0.14).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(230, 0, 18, 0)');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);
      }

      for (const r of this.pulseRings) {
        const a = clamp(1 - r.age / r.life, 0, 1);
        g.save();
        g.globalAlpha = a * 0.92;
        g.strokeStyle = r.color;
        g.lineWidth = r.lw;
        g.shadowColor = r.color;
        g.shadowBlur = 14;
        g.beginPath();
        g.arc(cx, cy, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      g.save();
      g.translate(cx, cy);
      g.scale(sc, sc);

      const underTex = host.V4Cards.renderCardTexture(this.card, {
        peelStage: this.locked ? 0 : 1,
        awakened: !this.locked,
        showAnomaly: this.locked,
        scars: this.opts?.scars
      });
      g.shadowColor = this.done ? '#ffbe2e' : (this.milestone30Fired ? '#ffae30' : 'rgba(0,0,0,0.72)');
      g.shadowBlur = this.done ? 34 : (this.milestone30Fired ? 26 : 18);
      if (!underTex._mock) g.drawImage(underTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      if (this.locked) {
        g.save();
        fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 12);
        g.clip();
        g.fillStyle = 'rgba(10, 15, 25, 0.62)';
        g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);

        g.fillStyle = 'rgba(18, 22, 32, 0.94)';
        g.strokeStyle = '#ffce62';
        g.lineWidth = 2.2;
        fillRoundRect(g, -cw * 0.42, -48, cw * 0.84, 96, 8);
        g.fill();
        g.stroke();

        g.font = `900 13.5px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ffe599';
        g.fillText(this.lockInfo?.unlockLabel || '真名尚未唤醒', 0, -10);

        g.font = `700 10.5px ${fonts}`;
        g.fillStyle = '#c9d7e8';
        g.fillText(this.lockReason || '请推进剧情唤出真名', 0, 16);
        g.restore();
        g.restore();
        g.restore();
        return;
      }

      const sweep = ((now * (this.done ? 0.0012 : 0.00095)) % 1.7) - 0.35;
      g.save();
      fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 12);
      g.clip();
      const sg = g.createLinearGradient(-cw * 0.5 + sweep * cw * 1.4, -ch * 0.5, -cw * 0.5 + sweep * cw * 1.4 + 62, ch * 0.5);
      sg.addColorStop(0, '#fff0');
      sg.addColorStop(0.5, this.done ? '#fffad26e' : '#ffe89c4d');
      sg.addColorStop(1, '#fff0');
      g.fillStyle = sg;
      g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
      g.restore();

      if (!this.done) {
        g.drawImage(this.maskCanvas, -cw * 0.5, -ch * 0.5, cw, ch);
        if (this.milestone30Fired) {
          this._drawFractureCracks(g, cw, ch, heat, pulse);
        }
      }

      if (this.done && this.burstAge > 0 && this.burstAge < 0.45) {
        const flash = 1 - this.burstAge / 0.45;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255, 246, 204, ${(flash * 0.68).toFixed(3)})`;
        fillRoundRect(g, -cw * 0.5, -ch * 0.5, cw, ch, 12);
        g.fill();
        g.restore();
      }
      g.restore();

      if (!this.done && this.heatTrails.length) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (const h of this.heatTrails) {
          const a = clamp(1 - h.age / h.life, 0, 1);
          const hr = g.createRadialGradient(h.x, h.y, 1, h.x, h.y, h.r);
          hr.addColorStop(0, `rgba(255, 232, 138, ${(a * 0.42).toFixed(3)})`);
          hr.addColorStop(0.55, `rgba(255, 120, 32, ${(a * 0.18).toFixed(3)})`);
          hr.addColorStop(1, 'rgba(255, 120, 32, 0)');
          g.fillStyle = hr;
          g.beginPath();
          g.arc(h.x, h.y, h.r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      for (const f of this.flakes) {
        const a = clamp(1 - f.age / f.life, 0, 1);
        g.save();
        g.globalAlpha = f.kind === 'mote' ? a * 0.78 : a;
        if (f.kind === 'star') {
          g.globalCompositeOperation = 'lighter';
          g.shadowColor = f.color;
          g.shadowBlur = 10;
          drawStar4(g, f.x, f.y, f.w * (0.65 + a * 0.5), f.color, f.rot);
        } else if (f.kind === 'mote') {
          g.globalCompositeOperation = 'lighter';
          drawStar4(g, f.x, f.y, f.w * 1.2, f.color, now * 0.002 + f.rot);
        } else if (f.kind === 'spark') {
          g.globalCompositeOperation = 'lighter';
          g.fillStyle = f.color;
          g.shadowColor = f.color;
          g.shadowBlur = 9;
          g.translate(f.x, f.y);
          g.rotate(Math.atan2(f.vy, f.vx));
          g.fillRect(-f.w * 1.6, -f.h * 0.32, f.w * 3.2, f.h * 0.64);
        } else if (f.kind === 'shard') {
          g.translate(f.x, f.y);
          g.rotate(f.rot);
          const hw = f.w * 0.5;
          const hh = f.h * 0.5;
          const sk = (f.skew || 0.25) * hw;
          g.fillStyle = f.color;
          g.beginPath();
          g.moveTo(-hw + sk, -hh);
          g.lineTo(hw, -hh * 0.72);
          g.lineTo(hw - sk, hh);
          g.lineTo(-hw * 0.85, hh * 0.78);
          g.closePath();
          g.fill();
          g.strokeStyle = 'rgba(255, 224, 128, 0.55)';
          g.lineWidth = 1;
          g.stroke();
        } else {
          g.fillStyle = f.color;
          g.translate(f.x, f.y);
          g.rotate(f.rot);
          g.fillRect(-f.w * 0.5, -f.h * 0.5, f.w, f.h);
        }
        g.restore();
      }

      g.restore();
    }
  }

  host.V4Packs = {
    PACK_TYPES,
    PACK_MAP,
    LEGACY_PACK_ALIASES,
    packImages,
    resolvePack,
    preloadPackArts,
    getPackImage,
    getShopPacks,
    canOpenPack,
    PITY_THRESHOLD,
    JACKPOT_GRADES,
    PACK_JACKPOT_GRADES,
    getPackRates,
    checkPeelLock,
    rollPackCards,
    generateScatterBin,
    drawProceduralPackFace,
    PackExperience,
    PeelRitual
  };
})(globalThis);
