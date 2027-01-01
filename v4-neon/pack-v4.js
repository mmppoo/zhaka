/* 《这卡我炸定了》v5.0 · 《炽灵纪元》透明阶梯卡池、实体拆包慢搓悬念、散卡筐淘货 & 锁态防误擦揭漆仪式
 * 透明画布直接浮在原版满屏木桌与旋转圣光之上，严格保持实体手工拆包爽感。
 * 铁律：
 * 1) 3 档潮灵卡包严格分区阶梯产出，五毛最高 SR、一元最高 HR、秘藏最高 UR/SP，SSR 100% 永不进任何卡包；
 * 2) PeelRitual 保持纯 24×34 逻辑网格统计（零像素回读），并内置锁定态检测严防前端误擦第 3 阶 SSR。
 */
(function (host) {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const fonts = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  const PITY_THRESHOLD = 5;
  const JACKPOT_GRADES = ['UR', 'SP'];
  const PACK_JACKPOT_GRADES = {
    cheap5: ['SR'],
    foil10: ['HR'],
    street20: ['UR', 'SP']
  };
  const SUSPENSE_DURATION = 1.5; // 大奖 / 伪标慢搓悬念升温时长（秒）

  const PACK_TYPES = [
    {
      id: 'cheap5',
      sub: '梧桐老院子  /  《炽灵纪元》平装款',
      name: '五毛平装潮灵包',
      price: 5,
      priceText: '5 毛',
      count: 3,
      unlockAct: 1,
      art: 'assets/pack-v5-basic.webp',
      artSrc: 'assets/pack-v5-basic.webp',
      fallbackArt: 'pack',
      allowedGrades: ['N', 'R', 'NR', 'SR'],
      jackpotGrades: ['SR'],
      guarantee: '主打 N / R / NR 潮灵 · 保底 SR 或错版残卡',
      note: '放学五毛潮灵包 · 主打 N / R / NR，保底概率出 SR 银紫烫与 0 阶伪标残卡（绝不出越级卡）',
      rates: [
        { label: 'N / R / NR 潮灵主力', pct: '70%' },
        { label: 'SR 银紫烫（大奖）', pct: '18%' },
        { label: '0 阶伪标潮灵残卡', pct: '12%' }
      ]
    },
    {
      id: 'foil10',
      sub: '老院子进阶  /  《炽灵纪元》闪膜款',
      name: '一元闪膜进化包',
      price: 10,
      priceText: '1 块',
      count: 4,
      unlockAct: 1,
      art: 'assets/pack-v5-foil.webp',
      artSrc: 'assets/pack-v5-foil.webp',
      fallbackArt: 'packsky',
      allowedGrades: ['R', 'NR', 'SR', 'HR'],
      jackpotGrades: ['HR'],
      guarantee: '保底 NR+ 闪膜 · 大奖 HR 浮雕或错版残卡',
      note: '保底 NR+ 闪膜进化 · 主打 R / NR / SR，大奖出 HR 浮雕稀或未拥有伪标残卡',
      rates: [
        { label: 'R / NR / SR 进化主力', pct: '68%' },
        { label: 'HR 浮雕稀（大奖）', pct: '18%' },
        { label: '0 阶伪标潮灵残卡', pct: '14%' }
      ]
    },
    {
      id: 'street20',
      sub: '第二幕青藤街区  /  《炽灵纪元》秘藏款',
      name: '文具街秘藏机甲包',
      price: 20,
      priceText: '2 块',
      count: 4,
      unlockAct: 2,
      art: 'assets/pack-v5-mecha.webp',
      artSrc: 'assets/pack-v5-mecha.webp',
      fallbackArt: 'packtime',
      allowedGrades: ['SR', 'HR', 'PR', 'UR', 'SP'],
      jackpotGrades: ['UR', 'SP'],
      guarantee: '保底 SR+ 机甲 · 大奖 UR / SP 或错版残卡',
      note: '青藤街区解锁 · 保底 SR+，主打 SR / HR / PR，大奖出 UR / SP 或 0 阶伪标残卡（SSR 永不进包）',
      rates: [
        { label: 'SR / HR / PR 机甲主力', pct: '63%' },
        { label: 'UR / SP（大奖）', pct: '22%' },
        { label: '0 阶伪标潮灵残卡', pct: '15%' }
      ]
    }
  ];

  const PACK_MAP = Object.fromEntries(PACK_TYPES.map((p) => [p.id, p]));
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
    const imgs = host.V4Cards && host.V4Cards.images;
    if (!imgs) return null;
    return imgs[pk.fallbackArt || pk.art] || imgs.pack || null;
  }

  preloadPackArts();

  function getPackRates(packOrId) {
    const pk = resolvePack(packOrId);
    return {
      packId: pk.id,
      name: pk.name,
      unlockAct: pk.unlockAct,
      allowedGrades: (pk.allowedGrades || []).slice(),
      jackpotGrades: (pk.jackpotGrades || []).slice(),
      guarantee: pk.guarantee || '',
      ssrExcluded: true,
      rates: (pk.rates || []).map((r) => ({ ...r }))
    };
  }

  function pickRandom(list) {
    if (!list || !list.length) return null;
    return list[Math.floor(Math.random() * list.length)];
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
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

  function normalizePity(pityCount) {
    if (typeof pityCount === 'object' && pityCount !== null) {
      const raw = pityCount.count ?? pityCount.pityCount ?? pityCount.pity ?? 0;
      return Math.max(0, Math.floor(Number(raw) || 0));
    }
    return Math.max(0, Math.floor(Number(pityCount) || 0));
  }

  function resolvePack(packOrId) {
    if (typeof packOrId === 'string') return PACK_MAP[packOrId] || PACK_TYPES[0];
    if (packOrId && typeof packOrId === 'object' && packOrId.id) {
      return PACK_MAP[packOrId.id] || packOrId;
    }
    return PACK_TYPES[0];
  }

  function safeSFX() {
    return host.V4SFX || null;
  }

  // 原版星芒同源四芒星绘制，拒绝粗糙圆点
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

  function isJackpotCard(card, isNew, packId = 'street20') {
    if (!card) return false;
    if (card.grade === 'SSR') return false;
    const tierJackpots = PACK_JACKPOT_GRADES[packId] || JACKPOT_GRADES;
    if (!card.isFake && tierJackpots.includes(card.grade)) return true;
    if (card.isFake && isNew) return true;
    return false;
  }

  /**
   * 透明阶梯卡池 + 5 包保底抽卡（严防低阶区越级出卡，SSR 100% 永不进池）
   * @param {string|object} packId
   * @param {number|object} pityCount 当前已累计未出大奖包数（0~4，第 5 包必出本档大奖）
   * @param {Array|Set} ownedIds 玩家已拥有卡牌 ID 列表
   * @returns {{ items: Array, isJackpot: boolean, nextPity: number, pityMax: number, wasPityGuaranteed: boolean, packId: string }}
   */
  function rollPackCards(packId, pityCount = 0, ownedIds = []) {
    const packDef = resolvePack(packId);
    const id = packDef.id;
    const curPity = normalizePity(pityCount);
    const ownedSet = normalizeOwnedSet(ownedIds);
    const forcedJackpot = curPity + 1 >= PITY_THRESHOLD;
    const allowedSet = new Set(packDef.allowedGrades || ['N', 'R', 'NR', 'SR']);
    const tierJackpotGrades = packDef.jackpotGrades || PACK_JACKPOT_GRADES[id] || ['SR'];

    // 铁律 1：SSR 100% 永不进任何卡包；铁律 2：本档包只允许本档允许的稀有度 + 0 阶伪标残卡
    const all = (host.V4Cards && Array.isArray(host.V4Cards.CARDS)) ? host.V4Cards.CARDS : [];
    const pullableRegular = all.filter((c) => c && !c.isFake && c.grade !== 'SSR' && allowedSet.has(c.grade));
    const byGrades = (gs) => pullableRegular.filter((c) => gs.includes(c.grade));
    const fakes = all.filter((c) => c && c.isFake && c.grade !== 'SSR');
    const unownedFakes = fakes.filter((c) => !ownedSet.has(c.id));
    const tierJackpotPool = byGrades(tierJackpotGrades);

    const pickedIds = new Set();
    const pickUnique = (pool, preferUnowned = false) => {
      let safe = (pool && pool.length ? pool : pullableRegular).filter((c) => c && c.grade !== 'SSR');
      if (!safe.length) safe = pullableRegular;
      const notDup = safe.filter((c) => !pickedIds.has(c.id));
      const base = notDup.length ? notDup : safe;
      if (preferUnowned) {
        const fresh = base.filter((c) => !ownedSet.has(c.id));
        if (fresh.length) {
          const picked = pickRandom(fresh);
          pickedIds.add(picked.id);
          return picked;
        }
      }
      const picked = pickRandom(base);
      if (picked) pickedIds.add(picked.id);
      return picked;
    };

    const pickFakeCard = (requireUnowned = false) => {
      const freshUnowned = unownedFakes.filter((c) => !pickedIds.has(c.id));
      if (requireUnowned) {
        if (freshUnowned.length) {
          const c = pickRandom(freshUnowned);
          pickedIds.add(c.id);
          return c;
        }
        return null;
      }
      if (freshUnowned.length && Math.random() < 0.80) {
        const c = pickRandom(freshUnowned);
        pickedIds.add(c.id);
        return c;
      }
      return pickUnique(fakes, true);
    };

    const pickTierJackpot = () => {
      const freshUnowned = unownedFakes.filter((c) => !pickedIds.has(c.id));
      const fakeChance = id === 'cheap5' ? 0.55 : id === 'foil10' ? 0.48 : 0.40;
      if (freshUnowned.length && Math.random() < fakeChance) {
        const c = pickRandom(freshUnowned);
        pickedIds.add(c.id);
        return c;
      }
      if (tierJackpotPool.length) {
        if (id === 'street20') {
          const spPool = byGrades(['SP']);
          const urPool = byGrades(['UR']);
          if (spPool.length && Math.random() < 0.34) return pickUnique(spPool, true);
          if (urPool.length) return pickUnique(urPool, true);
        }
        return pickUnique(tierJackpotPool, true);
      }
      return pickFakeCard(true) || pickUnique(fakes, true);
    };

    const rawCards = [];

    if (id === 'cheap5') {
      // 五毛平装潮灵包（老院子，3 张）：主打 N / R / NR，保底概率出 SR 与 0 阶伪标残卡（绝不出 HR/PR/UR/SP/MR/SSR）
      rawCards.push(Math.random() < 0.65 ? pickUnique(byGrades(['N'])) : pickUnique(byGrades(['R'])));
      const r2 = Math.random();
      if (r2 < 0.32) rawCards.push(pickUnique(byGrades(['N'])));
      else if (r2 < 0.74) rawCards.push(pickUnique(byGrades(['R'])));
      else rawCards.push(pickUnique(byGrades(['NR'])));

      if (forcedJackpot) {
        rawCards.push(pickTierJackpot());
      } else {
        const r3 = Math.random();
        if (r3 < 0.12 && fakes.length) rawCards.push(pickFakeCard(false));
        else if (r3 < 0.30) rawCards.push(pickUnique(byGrades(['SR']), true));
        else if (r3 < 0.75) rawCards.push(pickUnique(byGrades(['NR'])));
        else rawCards.push(pickUnique(byGrades(['R'])));
      }
    } else if (id === 'street20') {
      // 文具街秘藏机甲包（第二幕青藤街区，4 张）：保底 SR+，主打 SR / HR / PR，大奖出 UR / SP 或伪标残卡
      rawCards.push(pickUnique(byGrades(['SR']))); // 严格保底 SR+
      rawCards.push(Math.random() < 0.55 ? pickUnique(byGrades(['SR'])) : pickUnique(byGrades(['HR'])));
      rawCards.push(Math.random() < 0.58 ? pickUnique(byGrades(['HR'])) : pickUnique(byGrades(['PR'])));

      if (forcedJackpot) {
        rawCards.push(pickTierJackpot());
      } else {
        const r4 = Math.random();
        if (r4 < 0.15 && fakes.length) rawCards.push(pickFakeCard(false));
        else if (r4 < 0.30) rawCards.push(pickUnique(byGrades(['UR']), true));
        else if (r4 < 0.37) rawCards.push(pickUnique(byGrades(['SP']), true));
        else if (r4 < 0.73) rawCards.push(pickUnique(byGrades(['PR']), true));
        else rawCards.push(pickUnique(byGrades(['HR']), true));
      }
    } else {
      // 一元闪膜进化包（老院子进阶，4 张）：保底 NR+，主打 R / NR / SR，大奖出 HR 或未拥有伪标残卡（绝不出 PR/UR/SP/MR/SSR）
      rawCards.push(Math.random() < 0.55 ? pickUnique(byGrades(['R'])) : pickUnique(byGrades(['NR'])));
      rawCards.push(Math.random() < 0.62 ? pickUnique(byGrades(['NR'])) : pickUnique(byGrades(['SR']))); // 严格保底 NR+
      const r3 = Math.random();
      if (r3 < 0.32) rawCards.push(pickUnique(byGrades(['R'])));
      else if (r3 < 0.74) rawCards.push(pickUnique(byGrades(['NR'])));
      else rawCards.push(pickUnique(byGrades(['SR'])));

      if (forcedJackpot) {
        rawCards.push(pickTierJackpot());
      } else {
        const r4 = Math.random();
        if (r4 < 0.14 && fakes.length) rawCards.push(pickFakeCard(false));
        else if (r4 < 0.32) rawCards.push(pickUnique(byGrades(['HR']), true));
        else if (r4 < 0.76) rawCards.push(pickUnique(byGrades(['SR']), true));
        else rawCards.push(pickUnique(byGrades(['NR'])));
      }
    }

    const gradeMap = (host.V4Cards && host.V4Cards.GRADE_MAP) || {};
    const items = rawCards
      .filter((c) => c && c.grade !== 'SSR' && (c.isFake || allowedSet.has(c.grade)))
      .map((card) => {
        const isNew = !ownedSet.has(card.id);
        const cardJackpot = isJackpotCard(card, isNew, id);
        return {
          card,
          peelStage: 0, // 伪标残卡出包一律为 0 阶未破壳残卡
          isNew,
          isJackpot: cardJackpot,
          suspense: cardJackpot || Boolean(card.isFake)
        };
      });

    // 把压轴高阶卡 / 本档大奖 / 伪标残卡排在最后一张，拉满拆包递增节奏
    const dramaRank = (it) => {
      if (it.card.isFake) return it.isNew ? 102 : 92;
      if (it.isJackpot) return 94 + (gradeMap[it.card.grade]?.idx || 4);
      return gradeMap[it.card.grade]?.idx || 0;
    };
    items.sort((a, b) => dramaRank(a) - dramaRank(b));

    const isJackpot = forcedJackpot || items.some((it) => it.isJackpot);
    const nextPity = isJackpot ? 0 : curPity + 1;

    return {
      items,
      isJackpot,
      nextPity,
      pityMax: PITY_THRESHOLD,
      wasPityGuaranteed: forcedJackpot,
      packId: id
    };
  }

  /**
   * 一毛散卡筐生成器
   * 优先混入 1 张玩家尚未拥有的伪标残卡（若全齐则随机 1 张伪标残卡）与 7 张旧 N/R 纸卡
   * 适配 .bin-tray (~316x295) 与 .bin-item (82x115) 错落堆叠交互
   */
  function generateScatterBin(ownedIds = []) {
    const ownedSet = normalizeOwnedSet(ownedIds);
    const all = (host.V4Cards && Array.isArray(host.V4Cards.CARDS)) ? host.V4Cards.CARDS : [];
    const fakes = all.filter((c) => c && c.isFake && c.grade !== 'SSR');
    const commons = all.filter((c) => c && !c.isFake && ['N', 'R'].includes(c.grade));

    const unownedFakes = fakes.filter((c) => !ownedSet.has(c.id));
    const chosenFake = pickRandom(unownedFakes.length ? unownedFakes : fakes);

    const commonPool = shuffle(commons);
    const pickedCommons = [];
    for (let i = 0; i < 7; i++) {
      const c = commonPool[i % commonPool.length];
      if (c) pickedCommons.push(c);
    }

    // 2×4 错落槽位（确保 82x115 卡片不裁边且每张均可露出点击）
    const baseSlots = shuffle([
      { x: 14,  y: 16,  bias: -10 },
      { x: 82,  y: 26,  bias: 9 },
      { x: 148, y: 14,  bias: -8 },
      { x: 212, y: 24,  bias: 11 },
      { x: 20,  y: 146, bias: 8 },
      { x: 88,  y: 156, bias: -11 },
      { x: 154, y: 142, bias: 10 },
      { x: 210, y: 152, bias: -9 }
    ]);

    const commonFeels = [
      '普通潮灵纸面，边角发软',
      '薄脆五毛散卡，轻飘飘没分量',
      '旧版平装印纸，手感平淡',
      '压在筐底略微受潮，平平无奇'
    ];

    const fakeTactileProfiles = {
      fake_wukong: {
        feel: '沉得压手，灰壳裂纹缝里烫得惊人',
        badge: '沉得反常·灰壳发烫',
        hint: (w) => `印成 0 战力的裂纹灰壳废卡「灰壳残麟」，掂着沉得像块铁，指腹蹭过裂纹竟一阵滚烫！（克重 ${w}g，比普通潮灵卡沉了快四倍！）`
      },
      fake_nuwa: {
        feel: '冰冷压手，锈斑缝下透出炙热震动',
        badge: '沉钢压手·锈缝透金',
        hint: (w) => `被当成次品丢进一毛筐的 0 战力「生锈铁坯」，捏着硬如实心钢块，锈缝里隐约透出熔金微光！（克重 ${w}g，绝非普通纸卡！）`
      },
      fake_nezha: {
        feel: '卵壳微烫，裂口竟有青风嗖嗖钻出',
        badge: '壳面微烫·青风回旋',
        hint: (w) => `错印 0 战力的龟裂「残羽风卵」，捏住边角壳面微微发烫，指尖能感到青色气流顺缝打转！（克重 ${w}g，壳里藏着真灵！）`
      },
      fake_erlang: {
        feel: '指腹发麻，焦黑晶面蹦出细碎紫电',
        badge: '静电刺手·晶纹发烫',
        hint: (w) => `像被电焦的战力 1 废卡「焦黑电片」，掂着沉得出奇，指腹一搓竟然噼啪发麻透出紫光！（克重 ${w}g，必是母版真卡！）`
      }
    };

    const entries = [];
    for (let i = 0; i < pickedCommons.length; i++) {
      const card = pickedCommons[i];
      const weightNum = Number((2.8 + Math.random() * 0.6).toFixed(1)); // ~3.1g
      const weight = weightNum.toFixed(1);
      const feel = commonFeels[i % commonFeels.length];
      entries.push({
        card,
        cardId: card.id,
        isFake: false,
        isNew: !ownedSet.has(card.id),
        weight,
        weightNum,
        feel,
        intuitionTitle: `${card.name} · ${weight}g（普通潮灵卡）`,
        intuitionHint: `平平无奇的 ${card.grade} 级旧潮灵卡，${feel}，掂着轻飘飘的没有异样。`,
        bought: false
      });
    }

    if (chosenFake) {
      const fakeWeightNum = Number((11.7 + Math.random() * 1.1).toFixed(1)); // ~12.2g
      const fakeWeight = fakeWeightNum.toFixed(1);
      const isNewFake = !ownedSet.has(chosenFake.id);
      const profile = fakeTactileProfiles[chosenFake.id];
      const dispName = chosenFake.fakeName || chosenFake.name;
      const fakeEntry = {
        card: chosenFake,
        cardId: chosenFake.id,
        isFake: true,
        isNew: isNewFake,
        weight: fakeWeight,
        weightNum: fakeWeightNum,
        feel: profile ? profile.feel : '异常发沉，指腹透出滚烫微光',
        intuitionTitle: `${dispName} · ${fakeWeight}g（${profile ? profile.badge : '沉得反常·边缘发烫'}）`,
        intuitionHint: profile
          ? profile.hint(fakeWeight)
          : `${chosenFake.fakeHint || '掂在手里沉得像块铁，边缝隐约透出暗金微光。'}（克重 ${fakeWeight}g，比普通潮灵卡沉了快四倍！）`,
        bought: false
      };
      // 混入堆叠中段（索引 1~6），既有翻找感又不会完全埋死
      const insertIdx = 1 + Math.floor(Math.random() * Math.max(1, entries.length - 1));
      entries.splice(insertIdx, 0, fakeEntry);
    }

    return entries.map((item, idx) => {
      const slot = baseSlots[idx % baseSlots.length];
      const x = Math.round(clamp(slot.x + (Math.random() * 16 - 8), 8, 222));
      const y = Math.round(clamp(slot.y + (Math.random() * 18 - 9), 10, 166));
      const rot = Number((slot.bias + (Math.random() * 12 - 6)).toFixed(1));
      return {
        ...item,
        x,
        y,
        rot,
        zIndex: idx + 1
      };
    });
  }

  /* ==================== 实体撕包 & 慢搓悬念交互 ==================== */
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
      this.tearFly = 0;
      this._tearTimer = null;
      this.dragging = false;
      this.dragStart = null;
      this._lastPt = null;
      this.particles = [];
      this.pulseRings = [];

      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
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
      this.tearFly = 0;
      this.dragging = false;
      this.particles = [];
      this.cards = [];
      this.cardIdx = 0;
      this.shake = 0;
      if (opts && opts.pityCount !== undefined) {
        this.pityPreview = normalizePity(opts.pityCount);
      }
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
      return Boolean(item && (item.suspense || item.isJackpot || item.card?.isFake));
    }

    _suspensePalette(item) {
      if (!item || !item.card) {
        return { primary: '#ffcf4d', ring: '#ffe89c', spark: '#fff5cc', tag: '潮灵大奖升温' };
      }
      if (item.card.isFake) {
        return { primary: '#ffbe3d', ring: '#ffd86b', spark: '#ffea9e', tag: '错版真灵共鸣 · 烫得反常' };
      }
      if (item.card.grade === 'SR') {
        return { primary: '#c997ff', ring: '#e4ccff', spark: '#f6ecff', tag: '银紫烫潮灵 · 光泽升温' };
      }
      if (item.card.grade === 'HR') {
        return { primary: '#b084ff', ring: '#d8bdff', spark: '#f4ebff', tag: '浮雕稀大奖 · 紫金汇聚' };
      }
      if (item.card.grade === 'SP') {
        return { primary: '#ff8542', ring: '#ffbe70', spark: '#ffe3b3', tag: '赛事特典风龙 · 炽光汇聚' };
      }
      return { primary: '#ffcf4d', ring: '#fff099', spark: '#fff9cc', tag: '秘藏机甲大奖 · 金芒将破' };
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
            ? (70 + Math.random() * 145)
            : kind === 'spark'
              ? (65 + Math.random() * 180)
              : (55 + Math.random() * 145);
        this.particles.push({
          x,
          y,
          vx: kind === 'mote' ? (Math.random() - 0.5) * 28 : Math.cos(a) * v,
          vy: kind === 'mote' ? (-32 - Math.random() * 48) : (Math.sin(a) * v - (kind === 'spark' ? 60 : 45)),
          size: kind === 'star'
            ? (4 + Math.random() * 5)
            : kind === 'mote'
              ? (2.2 + Math.random() * 2.5)
              : kind === 'spark'
                ? (2.2 + Math.random() * 3)
                : (2.5 + Math.random() * 3.8),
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
      if (cur.card.isFake) this.pulsedFake = true;
      if (cur.isJackpot) this.pulsedJackpot = true;
      this._suspenseBeatIdx = 1;
      this.beatFlash = 0.85;
      this.shake = Math.max(this.shake, 6.5);

      const sfx = safeSFX();
      sfx?.pulseFake?.();
      sfx?.vibrate?.([22, 55, 28]);

      this._emitPulseRing(pal.ring, 185, 2.8);
      this._spawnFoilBits(this.W * 0.37, this.H * 0.31, pal.spark, 10, 'spark');
      this._spawnFoilBits(this.W * 0.37, this.H * 0.31, '#fff9d6', 3, 'star');

      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _enterSuspenseLock(cur) {
      if (this.suspenseLock || this.revealed) return;
      if (!this.pulsedSuspense) this._triggerSuspenseStart(cur);
      this.suspenseLock = true;
      this.rebounding = false;
      this.beatFlash = 1.0;
      const pal = this._suspensePalette(cur);
      this._emitPulseRing(pal.ring, 212, 3.4);
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _completeTear() {
      if (this.phase !== 'tear') return;
      if (this._tearTimer || this.tearFly > 0) return;
      this.tearProgress = 1;
      this.tearFly = 0.01;
      const sfx = safeSFX();
      sfx?.tearFoil?.(0.45);
      sfx?.vibrate?.(25);
      this._spawnFoilBits(this.W * 0.5, this.H * 0.24, '#ffe89e', 26, 'foil');
      this._spawnFoilBits(this.W * 0.5, this.H * 0.24, '#fff7cc', 12, 'spark');
      this._tearTimer = setTimeout(() => {
        this._tearTimer = null;
        if (this.phase === 'tear') {
          this.phase = 'rub';
          safeSFX()?.clack?.(false, 0.5);
          if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
        }
      }, 320);
    }

    _completeReveal() {
      if (this.phase !== 'rub' || this.revealed) return;
      this.coverFly = 0.01;
      this.coverFlyX = Math.max(0, this.rubX);
      this.coverFlyY = Math.max(0, this.rubY * 0.85);
      this.revealed = true;
      this.suspenseLock = false;
      this.rebounding = false;
      this.rubRatio = 1;
      this.revealPop = 0.01;

      const cur = this.cards[this.cardIdx];
      const gr = host.V4Cards.GRADE_MAP[cur.card.grade] || { idx: 0, glow: '#fff3cc' };
      const sfx = safeSFX();

      if (cur.card.isFake) {
        this.pulsedFake = true;
        this.revealFlash = 0.96;
        this.beatFlash = 1.0;
        this.shake = 10.5;
        sfx?.pulseFake?.();
        sfx?.perfectHit?.();
        sfx?.vibrate?.([25, 60, 35]);
        this._emitPulseRing('#ffd866', 238, 4.2);
        this._emitPulseRing('#fff5cc', 182, 2.2);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#ffcf54', 24, 'foil');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fff4b8', 22, 'spark');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fffbe0', 10, 'star');
      } else if (cur.isJackpot) {
        this.pulsedJackpot = true;
        this.revealFlash = 1.0;
        this.beatFlash = 1.0;
        this.shake = 11.5;
        sfx?.reveal?.(gr.idx);
        sfx?.perfectHit?.();
        sfx?.vibrate?.([25, 50, 45]);
        this._emitPulseRing(gr.glow || '#ffcf4d', 252, 4.4);
        this._emitPulseRing('#fff6cf', 192, 2.5);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, gr.glow || '#ffcf4d', 28, 'foil');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fff7cc', 24, 'spark');
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fffce3', 12, 'star');
      } else {
        sfx?.reveal?.(gr.idx);
        if (gr.idx >= 3) sfx?.vibrate?.(24);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, gr.glow || '#fff3cc', gr.idx >= 4 ? 28 : 14, 'foil');
        if (gr.idx >= 3) this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#fff7d4', 6, 'star');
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
          if (this.suspenseLock) return; // 悬念高潮中不误触打断
        }
        this.dragging = true;
        this.rebounding = false;
        this.dragStart = pt;
        this._lastPt = pt;
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const pt = toLocal(e);
        const dx = pt.x - this._lastPt.x;
        const dy = pt.y - this._lastPt.y;
        this._lastPt = pt;

        if (this.phase === 'tear' && this.tearFly === 0) {
          const delta = Math.max(0, dx) / (this.W * 0.46);
          if (delta > 0.005) {
            this.tearProgress = clamp(this.tearProgress + delta, 0, 1);
            safeSFX()?.tearFoil?.(delta);
            const sx = this.W * 0.24 + this.tearProgress * this.W * 0.52;
            const sy = this.H * 0.22;
            this._spawnFoilBits(sx, sy, '#ffd778', 2, 'foil');
            if (Math.random() < 0.48) this._spawnFoilBits(sx, sy, '#fff6cc', 1, 'spark');
            if (this.tearProgress >= 0.76) {
              this.dragging = false;
              this._completeTear();
            }
          }
        } else if (this.phase === 'rub' && !this.revealed && !this.suspenseLock) {
          this.rubX = clamp(pt.x - this.dragStart.x, -36, 210);
          this.rubY = clamp(pt.y - this.dragStart.y, -64, 155);
          this.rubRatio = clamp(Math.hypot(Math.max(0, this.rubX), Math.max(0, this.rubY)) / 145, 0, 1);
          const spd = Math.hypot(dx, dy);
          if (spd > 2) safeSFX()?.rubCard?.(spd / 12);

          const cur = this.cards[this.cardIdx];
          const isSus = this._isSuspenseCard(cur);
          if (isSus && this.rubRatio >= 0.16 && !this.pulsedSuspense) {
            this._triggerSuspenseStart(cur);
          }
          if (this.rubRatio >= 0.62) {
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
        if (this.phase === 'rub' && !this.revealed && !this.suspenseLock) {
          const cur = this.cards[this.cardIdx];
          const isSus = this._isSuspenseCard(cur);
          if (this.rubRatio >= 0.44) {
            if (isSus && this.suspenseTimer < SUSPENSE_DURATION) {
              this._enterSuspenseLock(cur);
            } else {
              this._completeReveal();
            }
          } else {
            // 偷瞄角标后松手：平滑弹性回弹，可再次慢搓！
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

      // 慢搓偷瞄回弹平滑插值
      if (this.phase === 'rub' && !this.revealed && this.rebounding && !this.dragging && !this.suspenseLock) {
        const k = Math.min(1, cdt * 14);
        this.rubX += (0 - this.rubX) * k;
        this.rubY += (0 - this.rubY) * k;
        this.rubRatio = clamp(Math.hypot(Math.max(0, this.rubX), Math.max(0, this.rubY)) / 145, 0, 1);
        if (Math.abs(this.rubX) < 0.6 && Math.abs(this.rubY) < 0.6) {
          this.rubX = 0;
          this.rubY = 0;
          this.rubRatio = 0;
          this.rebounding = false;
        }
      }

      // 大奖 / 伪标 1.5s 悬念升温 + 心跳脉冲节拍
      if (this.phase === 'rub' && !this.revealed && this.pulsedSuspense) {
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
          this.rubRatio = clamp(Math.hypot(Math.max(0, this.rubX), Math.max(0, this.rubY)) / 145, 0, 1);
          this.suspenseTimer = Math.min(SUSPENSE_DURATION, this.suspenseTimer + cdt);
        } else if (this.dragging && this.rubRatio >= 0.16) {
          const rate = 0.85 + this.rubRatio * 0.45;
          this.suspenseTimer = Math.min(SUSPENSE_DURATION, this.suspenseTimer + cdt * rate);
        } else if (!this.dragging && this.rubRatio < 0.08) {
          this.suspenseTimer = Math.max(0, this.suspenseTimer - cdt * 0.35);
          if (this.suspenseTimer === 0) this._suspenseBeatIdx = Math.min(this._suspenseBeatIdx, 1);
        }

        if (activelyHeating) {
          const beatTimes = [0, 0.50, 0.95, 1.28];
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

          // 缝隙持续飘散细密暗金火星
          this._emberAcc += cdt;
          const prog = clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1);
          const interval = 0.09 - prog * 0.052;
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

      // 揭晓大奖 / 伪标后，卡面背后持续升腾柔和金尘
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
        g.globalAlpha = p.kind === 'mote' ? a * 0.72 : a;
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

    _drawPackBag(g, now, tearingMode) {
      const pw = Math.min(238, this.H * 0.62);
      const ph = pw * 1.48;
      const cx = this.W * 0.5;
      const cy = this.H * 0.52 + (tearingMode ? 0 : Math.sin(now * 0.0022) * 3.5);
      const tilt = tearingMode ? -0.04 : -0.07 + Math.sin(now * 0.0018) * 0.015;
      const x0 = -pw * 0.5;
      const y0 = -ph * 0.5;
      const tearY = y0 + ph * 0.145;
      const teeth = 20;
      const toothAmp = 2.8;
      const packImg = getPackImage(this.packType);

      // 满保底预告暖光晕（第 5 包必出惊喜大奖时在木桌上透出克制金晕）
      const guaranteedSoon = (!tearingMode && this.pityPreview + 1 >= PITY_THRESHOLD) || (tearingMode && this.wasPityGuaranteed);
      if (guaranteedSoon) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0055);
        const rad = g.createRadialGradient(cx, cy, 24, cx, cy, pw * (0.84 + pulse * 0.1));
        rad.addColorStop(0, `rgba(255, 206, 98, ${(0.28 + pulse * 0.18).toFixed(3)})`);
        rad.addColorStop(0.6, `rgba(255, 168, 42, ${(0.12 + pulse * 0.08).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(255, 168, 42, 0)');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);
      }

      g.save();
      g.translate(cx, cy);
      g.rotate(tilt);

      // 下半袋体（带锯齿撕口与真实厚重阴影）
      g.save();
      g.shadowColor = 'rgba(12, 3, 2, 0.72)';
      g.shadowBlur = 18;
      g.shadowOffsetX = 4;
      g.shadowOffsetY = 14;
      g.beginPath();
      g.moveTo(x0, tearY);
      this._traceSerratedEdge(g, x0, tearY, pw, teeth, toothAmp, false);
      g.lineTo(x0 + pw, y0 + ph);
      g.lineTo(x0, y0 + ph);
      g.closePath();
      g.clip();
      if (packImg) {
        if (host.V4Cards.drawImageCover) host.V4Cards.drawImageCover(g, packImg, x0, y0, pw, ph, 0.5, 0.5);
        else g.drawImage(packImg, x0, y0, pw, ph);
      }
      g.restore();

      // 铝箔扫光（秘藏包追加暖金斜光质感）
      if (!tearingMode || this.tearProgress < 0.1) {
        const sw = ((now * 0.00055) % 1.8) - 0.4;
        g.save();
        g.globalCompositeOperation = 'screen';
        g.beginPath();
        g.rect(x0 + 10, y0 + 10, pw - 20, ph - 20);
        g.clip();
        const sg = g.createLinearGradient(x0 + sw * pw, y0, x0 + sw * pw + 58, y0 + ph);
        sg.addColorStop(0, '#fff0');
        sg.addColorStop(0.5, this.packType.id === 'street20' ? '#ffdf8566' : '#fff6d255');
        sg.addColorStop(1, '#fff0');
        g.fillStyle = sg;
        g.fillRect(x0, y0, pw, ph);
        g.restore();
      }

      // 撕口内层金芒裂隙
      if (this.tearProgress > 0.03) {
        const slitW = (pw - 10) * this.tearProgress;
        g.save();
        g.fillStyle = this.isJackpotPack ? '#ffe788' : '#fff5bd';
        g.shadowColor = this.isJackpotPack ? '#ffae26' : '#ffd25a';
        g.shadowBlur = this.isJackpotPack ? 15 : 10;
        g.fillRect(x0 + 5, tearY - 2.5, slitW, 5.5);
        g.restore();
      }

      // 上半锯齿撕裂封口
      g.save();
      const flyX = this.tearFly * 185;
      const flyY = -this.tearFly * 98;
      g.translate(x0 + pw + flyX, tearY + flyY);
      g.rotate(this.tearProgress * 0.26 + this.tearFly * 0.6);
      g.translate(-(x0 + pw), -tearY);
      g.globalAlpha = clamp(1 - this.tearFly, 0, 1);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + pw, y0);
      g.lineTo(x0 + pw, tearY);
      this._traceSerratedEdge(g, x0, tearY, pw, teeth, toothAmp, true);
      g.closePath();
      g.clip();
      if (packImg) {
        if (host.V4Cards.drawImageCover) host.V4Cards.drawImageCover(g, packImg, x0, y0, pw, ph, 0.5, 0.5);
        else g.drawImage(packImg, x0, y0, pw, ph);
      }
      g.restore();

      // 原版同款虚线撕口 + 琥珀标签
      if (this.tearFly === 0) {
        g.strokeStyle = '#ffd990';
        g.lineWidth = 2;
        g.setLineDash([7, 5]);
        g.beginPath();
        g.moveTo(x0 - 10, tearY);
        g.lineTo(x0 + pw + 10, tearY);
        g.stroke();
        g.setLineDash([]);

        const tagW = 88;
        const tagH = 24;
        const tx = x0 + pw - tagW + 8 + this.tearProgress * 14;
        g.fillStyle = '#ffc660';
        g.beginPath();
        g.roundRect(tx, tearY - 14, tagW, tagH, 3);
        g.fill();
        g.font = `900 12px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#431706';
        g.fillText(tearingMode ? '向右撕开 »' : '点击拆包 »', tx + tagW * 0.5, tearY - 2);
      }

      g.restore();
    }

    _drawRubCard(g, now) {
      const cur = this.cards[this.cardIdx];
      if (!cur) return;
      const ch = Math.min(318, this.H * 0.84);
      const cw = ch * (5 / 7);
      const cx = this.W * 0.5;
      const cy = this.H * 0.51;
      const gr = host.V4Cards.GRADE_MAP[cur.card.grade] || { idx: 0, glow: '#ffe89c' };
      const pal = this._suspensePalette(cur);
      const susProg = clamp(this.suspenseTimer / SUSPENSE_DURATION, 0, 1);

      // 1. 悬念心跳光环 + 揭晓圣光背景（纯透明叠加在 kiosk.webp 上）
      if (this.revealed || this.suspenseActive) {
        const glowColor = cur.card.isFake ? '#ffbe3d' : (cur.isJackpot ? pal.primary : gr.glow);
        const freq = this.revealed ? 0.008 : (0.009 + susProg * 0.016);
        const beat = 0.5 + 0.5 * Math.sin(now * freq);
        const thump = this.beatFlash * 24;
        const radSize = (this.revealed ? 182 : (138 + susProg * 62)) + beat * (this.revealed ? 12 : (14 + susProg * 14)) + thump;
        const alphaVal = this.revealed
          ? (cur.isJackpot || cur.card.isFake ? 0.56 : 0.40)
          : clamp(0.28 + susProg * 0.44 + beat * 0.14 + this.beatFlash * 0.22, 0, 0.92);
        const alphaHex = Math.round(alphaVal * 255).toString(16).padStart(2, '0');

        const rad = g.createRadialGradient(cx, cy, 20, cx, cy, radSize);
        rad.addColorStop(0, glowColor + alphaHex);
        rad.addColorStop(0.55, glowColor + (this.suspenseActive ? '3b' : '22'));
        rad.addColorStop(1, glowColor + '00');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);

        // 悬念升温期 & 揭晓高光：精致旋转金芒圣光射线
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

      // 2. 心跳扩散脉冲光环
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

      // 3. 剩余卡堆厚度感
      const remain = this.cards.length - this.cardIdx - 1;
      for (let i = Math.min(3, remain); i >= 1; i--) {
        g.save();
        g.translate(cx - i * 4, cy + i * 5);
        g.rotate(-i * 0.032);
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }

      // 4. 底卡卡面（带揭晓弹起、悬念微震 & 破晓金属扫光）
      const popScale = this.revealed ? 1 + Math.sin(this.revealPop * Math.PI) * 0.085 : (1 + this.beatFlash * 0.018);
      const tremor = (this.suspenseLock && !this.revealed) ? (1.2 + susProg * 3.6) : 0;
      const jx = tremor ? (Math.random() - 0.5) * tremor : 0;
      const jy = tremor ? (Math.random() - 0.5) * tremor : 0;

      g.save();
      g.translate(cx + jx, cy + jy);
      g.scale(popScale, popScale);
      g.shadowColor = (this.suspenseActive || this.revealed) && (cur.isJackpot || cur.card.isFake)
        ? pal.primary
        : 'rgba(0,0,0,0.65)';
      g.shadowBlur = (this.suspenseActive || this.revealed) && (cur.isJackpot || cur.card.isFake)
        ? (22 + susProg * 16 + this.beatFlash * 10)
        : 22;
      const faceTex = host.V4Cards.renderCardTexture(cur.card, { peelStage: cur.peelStage, showAnomaly: true });
      g.drawImage(faceTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      // 实体错位卡背投在底卡上的压影，拉满 3D 搓卡层次
      if (!this.revealed && this.rubRatio > 0.03) {
        const ox = Math.max(0, this.rubX);
        const oy = Math.max(0, this.rubY * 0.85);
        g.save();
        g.beginPath();
        g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 10);
        g.clip();
        g.fillStyle = 'rgba(4, 7, 14, 0.42)';
        g.fillRect(-cw * 0.5 + ox - 8, -ch * 0.5 + oy - 8, cw, ch);

        // 悬念升温时，沿左上偷瞄缝隙透出炽亮金边漏光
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

      // 揭晓大奖 / 伪标后卡面持续流动的暖金斜光
      if (this.revealed && (cur.isJackpot || cur.card.isFake || gr.idx >= 4)) {
        const sw = ((now * 0.0011) % 1.9) - 0.45;
        g.save();
        g.beginPath();
        g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 11);
        g.clip();
        const sg = g.createLinearGradient(-cw * 0.5 + sw * cw * 1.4, -ch * 0.5, -cw * 0.5 + sw * cw * 1.4 + 62, ch * 0.5);
        sg.addColorStop(0, '#fff0');
        sg.addColorStop(0.5, '#fff6cc66');
        sg.addColorStop(1, '#fff0');
        g.fillStyle = sg;
        g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }
      g.restore();

      // 悬念期环绕卡边的四芒星微光点阵
      if (!this.revealed && this.suspenseActive && susProg > 0.08) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 8; i++) {
          const ang = now * 0.0014 + (Math.PI * 2 * i) / 8;
          const rx = cx + Math.cos(ang) * (cw * 0.58 + 10);
          const ry = cy + Math.sin(ang) * (ch * 0.55 + 10);
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 0.008 + i * 1.7));
          g.globalAlpha = tw * (0.35 + susProg * 0.6);
          drawStar4(g, rx, ry, (3.5 + susProg * 3.8) * tw, i % 2 === 0 ? '#fff9d6' : pal.ring, ang);
        }
        g.restore();
      }

      // 5. 覆盖卡背（支持慢搓回弹 + 揭晓瞬间丝滑甩飞消失）
      if (!this.revealed || (this.coverFly > 0 && this.coverFly < 1)) {
        g.save();
        let ox = Math.max(0, this.rubX);
        let oy = Math.max(0, this.rubY * 0.85);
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
            // 1.5s 悬念升温金线标牌
            const bw = 152;
            const bh = 38;
            g.fillStyle = '#0e1726ee';
            g.strokeStyle = pal.ring;
            g.lineWidth = 1.6;
            g.beginPath();
            g.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 4);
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
            g.fillStyle = '#0e1726e8';
            g.strokeStyle = '#ffce62';
            g.lineWidth = 1.4;
            g.beginPath();
            g.roundRect(-62, -16, 124, 32, 4);
            g.fill();
            g.stroke();
            g.font = `900 12px ${fonts}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillStyle = '#ffefbd';
            g.fillText('向右下慢搓卡角', 0, 0.5);
          }
        }
        g.restore();
      }

      // 6. 大奖 / 伪标破晓闪光
      if (this.revealFlash > 0) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        const fr = g.createRadialGradient(cx, cy, 10, cx, cy, cw * 1.2);
        fr.addColorStop(0, `rgba(255, 248, 210, ${(this.revealFlash * 0.76).toFixed(3)})`);
        fr.addColorStop(0.55, `rgba(255, 206, 98, ${(this.revealFlash * 0.36).toFixed(3)})`);
        fr.addColorStop(1, 'rgba(255, 206, 98, 0)');
        g.fillStyle = fr;
        g.fillRect(0, 0, this.W, this.H);
        g.restore();
      }
    }
  }

  /* ==================== 破壳锁定态安全检测（严防前端误擦被锁定的第 3 阶 SSR） ==================== */
  function checkPeelLock(card, toStage, opts = {}) {
    if (!card || !card.isFake) {
      return {
        locked: true,
        lockedBy: 'not_fake',
        stage: 0,
        grade: card?.grade || 'N',
        unlockLabel: '',
        reason: '只有伪标残卡可以亲手擦漆破壳'
      };
    }

    const targetStage = clamp(Math.round(Number(toStage) || 0), 0, 3);
    const stageMeta = card.stages?.[targetStage] || host.V4Cards?.PEEL_UNLOCK_STAGES?.[targetStage] || null;
    const grade = stageMeta?.grade || (targetStage === 3 ? 'SSR' : targetStage === 2 ? 'UR' : targetStage === 1 ? 'SR' : 'N');
    const unlockLabel = stageMeta?.unlockLabel || (targetStage === 3 ? '国运天外擂终极觉醒（锁定）' : '');

    if (opts.locked === true) {
      return {
        locked: true,
        lockedBy: opts.lockedBy || 'explicit',
        stage: targetStage,
        grade,
        unlockLabel,
        reason: opts.lockReason || stageMeta?.lockReason || '当前破壳阶位尚未解封'
      };
    }

    // 铁律：第 3 阶 SSR（国运真身）默认硬锁，严防任何前端入口误擦偷跑！
    const allowSSR = Boolean(opts.allowSSR === true || opts.state?.nationWarUnlocked === true);
    if (targetStage >= 3 && !allowSSR) {
      const worldRule = host.V4World?.getPeelUnlockRule?.(targetStage, opts.state || null, opts.entry || null);
      return {
        locked: true,
        lockedBy: worldRule?.lockedBy || 'nation_war',
        stage: 3,
        grade: 'SSR',
        unlockLabel: unlockLabel || '国运天外擂终极觉醒（锁定）',
        reason: worldRule?.reason || stageMeta?.lockReason || '需踏上「云端天外擂 · 国运之战」方可解封最终 SSR 真身'
      };
    }

    // 若外部传入 state，则同步联动 V4World.getPeelUnlockRule 校验幕次/共鸣上限
    if (opts.state && host.V4World?.getPeelUnlockRule) {
      const worldRule = host.V4World.getPeelUnlockRule(targetStage, opts.state, opts.entry || null);
      if (worldRule && worldRule.allowed === false) {
        return {
          locked: true,
          lockedBy: worldRule.lockedBy || 'world_rule',
          stage: targetStage,
          grade: worldRule.grade || grade,
          unlockLabel,
          reason: worldRule.reason || '尚未达到该阶位破壳条件'
        };
      }
    }

    if (typeof opts.maxAllowedStage === 'number' && targetStage > opts.maxAllowedStage) {
      return {
        locked: true,
        lockedBy: 'stage_cap',
        stage: targetStage,
        grade,
        unlockLabel,
        reason: opts.lockReason || '当前幕次尚未开放该阶位破壳'
      };
    }

    return {
      locked: false,
      lockedBy: null,
      stage: targetStage,
      grade,
      unlockLabel,
      reason: ''
    };
  }

  /* ==================== 亲手搓拭揭漆仪式（纯 24×34 逻辑网格 · 零像素回读） ==================== */
  class PeelRitual {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.maskCanvas = document.createElement('canvas');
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
      return !!this.locked;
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

    open(card, fromStage, toStage, opts = {}) {
      this.card = card;
      this.fromStage = clamp(Math.round(Number(fromStage) || 0), 0, 3);
      this.toStage = clamp(Math.round(Number(toStage) || 1), 0, 3);
      this.opts = opts || {};

      const lockInfo = checkPeelLock(card, this.toStage, this.opts);
      this.locked = !!lockInfo.locked;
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

      this.mg.globalCompositeOperation = 'source-over';
      this.mg.clearRect(0, 0, 240, 336);
      const topTex = host.V4Cards.renderCardTexture(card, { peelStage: this.fromStage, showAnomaly: true, scars: this.opts?.scars });
      this.mg.drawImage(topTex, 0, 0, 240, 336);
      if (this.callbacks.onProgress) this.callbacks.onProgress(0, false);
      if (this.locked && this.callbacks.onLocked) this.callbacks.onLocked(lockInfo, card);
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
      this.mg.clearRect(0, 0, 240, 336);
      this._finish();
      return true;
    }

    _spawnRing(color, maxR, lw) {
      this.pulseRings.push({ r: 46, maxR, color, lw, age: 0, life: 0.68 });
    }

    _spawnScratchParticles(lx, ly, heated) {
      const paintPalette = ['#b8b09c', '#8f8778', '#cfc7b4', '#635d53'];
      const sparkPalette = ['#ffe478', '#ffbe33', '#ff8c24', '#fff7cc'];

      // 刮漆碎屑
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
          color: paintPalette[Math.floor(Math.random() * paintPalette.length)],
          age: 0,
          life: 0.38 + Math.random() * 0.24
        });
      }

      // 暗金火花粒子（超过 30% 共鸣后密度与亮度攀升）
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

      // 指腹擦过处残留炽热余温轨迹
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

      // 沿卡面边缘溅出暗金火花预告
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
          color: i % 2 === 0 ? '#ffe885' : '#ffaa28',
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
      this.shake = 12.5;

      const sfx = safeSFX();
      sfx?.awaken?.();
      sfx?.vibrate?.([30, 50, 60]);

      this._spawnRing('#ffe98a', 242, 4.5);
      this._spawnRing('#ffad2b', 184, 2.6);

      const { cw, ch } = this._cardBox();
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;

      // 22 片不规则假漆破壳碎片向四周崩裂飞溅
      for (let i = 0; i < 22; i++) {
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
          color: i % 3 === 0 ? '#7d776a' : (i % 3 === 1 ? '#b5ad99' : '#565149'),
          age: 0,
          life: 0.68 + Math.random() * 0.36
        });
      }

      // 46 道暗金与白金爆裂火花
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
          color: i % 3 === 0 ? '#fff9d6' : (i % 3 === 1 ? '#ffe066' : '#ff9f24'),
          age: 0,
          life: 0.62 + Math.random() * 0.38
        });
      }

      // 14 颗四芒星耀斑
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
    }

    _stampMask(mx, my) {
      this.mg.save();
      this.mg.globalCompositeOperation = 'destination-out';
      const grad = this.mg.createRadialGradient(mx, my, 6, mx, my, 30);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.95)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      this.mg.fillStyle = grad;
      this.mg.beginPath();
      this.mg.arc(mx, my, 30, 0, Math.PI * 2);
      this.mg.fill();
      this.mg.restore();

      const gxC = (mx / 240) * this.gridW;
      const gyC = (my / 336) * this.gridH;
      const rG = 2.9;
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

      // 连续笔触插值，快速搓拭不断档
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

      // 30% 触发心跳共鸣音预告
      if (this.progress >= 0.30 && !this.milestone30Fired) {
        this._triggerMilestone30();
      }

      if (this.callbacks.onProgress) this.callbacks.onProgress(this.progress, false);

      // 48% 轰然破壳爆裂
      if (this.progress >= 0.48) {
        this.mg.clearRect(0, 0, 240, 336);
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

      // 30% 共鸣后或破壳后，持续升腾细密暗金浮尘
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
      // 30% 共鸣后在假漆表层透出龟裂暗金裂纹，拉满“即将破壳”的层次压迫感
      const alpha = clamp(0.32 + heat * 0.56 + pulse * 0.16, 0, 0.95);
      const scale = 0.55 + heat * 0.45;
      const branches = [
        [[0, 0], [22, -34], [52, -52], [86, -98]],
        [[0, 0], [-28, -22], [-58, -68], [-94, -108]],
        [[0, 0], [36, 26], [66, 74], [98, 118]],
        [[0, 0], [-24, 38], [-62, 72], [-88, 126]],
        [[0, 0], [10, -56], [-18, -112]],
        [[0, 0], [-14, 52], [24, 108]]
      ];
      g.save();
      g.beginPath();
      g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 10);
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
      const heat = this.milestone30Fired ? clamp((this.progress - 0.30) / 0.18, 0, 1) : 0;
      const pulse = 0.5 + 0.5 * Math.sin(now * (0.011 + heat * 0.012));

      g.save();
      g.translate(sx, sy);

      // 30% 共鸣后：背后透出逐渐升温的暗金呼吸光环
      if (this.milestone30Fired && !this.done) {
        const rad = g.createRadialGradient(cx, cy, 30, cx, cy, 158 + pulse * 26 + heat * 24);
        rad.addColorStop(0, `rgba(255, 198, 66, ${(0.34 + heat * 0.26 + pulse * 0.16).toFixed(3)})`);
        rad.addColorStop(0.65, `rgba(255, 148, 32, ${(0.14 + heat * 0.14).toFixed(3)})`);
        rad.addColorStop(1, 'rgba(255, 148, 32, 0)');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);
      }

      // 共鸣 / 破壳脉冲光环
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

      // 底层：锁定态仅展示当前阶卡面，绝不透出被锁定的第 3 阶 SSR！
      const underStage = this.locked ? this.fromStage : this.toStage;
      const underTex = host.V4Cards.renderCardTexture(this.card, { peelStage: underStage, showAnomaly: this.locked, scars: this.opts?.scars });
      g.shadowColor = this.done ? '#ffbe2e' : (this.milestone30Fired ? '#ffae30' : 'rgba(0,0,0,0.72)');
      g.shadowBlur = this.done ? 34 : (this.milestone30Fired ? 26 : 18);
      g.drawImage(underTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      // 锁定态精美暗金封印遮罩（纯矢量锁头 + 明确解锁说明，零 Emoji）
      if (this.locked) {
        g.save();
        g.beginPath();
        g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 12);
        g.clip();
        g.fillStyle = 'rgba(10, 15, 25, 0.58)';
        g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);

        // 中央暗金菱形锁印
        g.fillStyle = 'rgba(18, 25, 38, 0.92)';
        g.strokeStyle = '#ffce62';
        g.lineWidth = 2.2;
        g.beginPath();
        g.roundRect(-cw * 0.42, -52, cw * 0.84, 108, 8);
        g.fill();
        g.stroke();

        // 矢量铁锁图标
        g.strokeStyle = '#ffce62';
        g.lineWidth = 2.6;
        g.beginPath();
        g.arc(0, -27, 9, Math.PI, 0);
        g.stroke();
        g.fillStyle = '#ffce62';
        g.beginPath();
        g.roundRect(-12, -26, 24, 17, 3);
        g.fill();
        g.fillStyle = '#121926';
        g.beginPath();
        g.arc(0, -17.5, 2.6, 0, Math.PI * 2);
        g.fill();

        g.font = `1000 13.5px ${fonts}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#ffe599';
        const lockTitle = this.lockInfo?.unlockLabel || '该破壳阶位尚未解封';
        g.fillText(lockTitle, 0, 8);

        g.font = `700 10.5px ${fonts}`;
        g.fillStyle = '#c9d7e8';
        const reason = this.lockReason || '请继续推进主线解锁';
        const mid = Math.ceil(reason.length / 2);
        if (reason.length > 16) {
          g.fillText(reason.slice(0, mid), 0, 28);
          g.fillText(reason.slice(mid), 0, 42);
        } else {
          g.fillText(reason, 0, 32);
        }
        g.restore();
        g.restore();
        g.restore();
        return;
      }

      // 中层：贴在真身卡面上的流光（擦开的每一道口子都会折射出底层的真金光泽！）
      const sweep = ((now * (this.done ? 0.0012 : 0.00095)) % 1.7) - 0.35;
      g.save();
      g.beginPath();
      g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 12);
      g.clip();
      const sg = g.createLinearGradient(-cw * 0.5 + sweep * cw * 1.4, -ch * 0.5, -cw * 0.5 + sweep * cw * 1.4 + 62, ch * 0.5);
      sg.addColorStop(0, '#fff0');
      sg.addColorStop(0.5, this.done ? '#fffad26e' : '#ffe89c4d');
      sg.addColorStop(1, '#fff0');
      g.fillStyle = sg;
      g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
      g.restore();

      // 顶层：可擦除的假漆涂层 + 30% 后龟裂金纹
      if (!this.done) {
        g.drawImage(this.maskCanvas, -cw * 0.5, -ch * 0.5, cw, ch);
        if (this.milestone30Fired) {
          this._drawFractureCracks(g, cw, ch, heat, pulse);
        }
      }

      if (this.done && this.burstAge > 0 && this.burstAge < 0.45) {
        // 破壳瞬间白金爆闪
        const flash = 1 - this.burstAge / 0.45;
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = `rgba(255, 246, 204, ${(flash * 0.68).toFixed(3)})`;
        g.beginPath();
        g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 12);
        g.fill();
        g.restore();
      }
      g.restore();

      // 搓拭摩擦余温辉光轨迹
      if (!this.done && this.heatTrails.length) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        for (const h of this.heatTrails) {
          const a = clamp(1 - h.age / h.life, 0, 1);
          const hr = g.createRadialGradient(h.x, h.y, 1, h.x, h.y, h.r);
          hr.addColorStop(0, `rgba(255, 232, 138, ${(a * 0.42).toFixed(3)})`);
          hr.addColorStop(0.55, `rgba(255, 168, 42, ${(a * 0.18).toFixed(3)})`);
          hr.addColorStop(1, 'rgba(255, 168, 42, 0)');
          g.fillStyle = hr;
          g.beginPath();
          g.arc(h.x, h.y, h.r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }

      // 刮漆碎屑、崩裂漆片、四芒星耀斑 & 暗金火花粒子层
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
          // 不规则多边形破壳漆片（带金属背光边缘）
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
    packImages,
    preloadPackArts,
    getPackImage,
    PITY_THRESHOLD,
    JACKPOT_GRADES,
    PACK_JACKPOT_GRADES,
    getPackRates,
    checkPeelLock,
    rollPackCards,
    generateScatterBin,
    PackExperience,
    PeelRitual
  };
})(globalThis);
