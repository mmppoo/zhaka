/* 《这卡我炸定了》v4.4.0 · 2.5D 真物理 × 漫画打击爽感（顿帧/速度线/拟声大字）× 沉浸式教程指引引擎
 * 视觉全面恪守原版水准并拉满少年漫跨页冲击力：
 * - 100% 满屏 board.webp 实景，绝不叠加丑陋 CAD 辅助圆线
 * - 原版 hands.webp 真实拍卡手掌 + effects.webp 特效精灵图 + 顿帧 Hit-stop + 全屏集中速度线 + 巨幅手绘漫画拟声词
 * - 沉浸式开局教程指引（setTutorialGuide / getTutorialTargetPoint）：纯叠加渲染，guide=null 时 0 开销
 * - 4 流派（风/火/雷/铁）× 3 卡质（纸/厚/膜）× 4 物理反应（风吹翘边 ×2.4 / 火炸油膜 ×2.1 / 雷导水洼 ×1.8 / 铁撞连弹 ×1.7）
 * - 无缝接入 V4Cards.getCardStats（升星 / 破壳 / 改卡）真实战力，单张上限 450 收敛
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
  const GRAVITY = 1980;
  const SWEET_BAND_DEFAULT = [0.74, 0.88];
  const SWEET_BAND_WIDE = [0.62, 0.94];

  const STYLES = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', color: '#ffd36a', handIdx: 0, tip: '拍在翘边外侧，灌风触发风吹翘边 ×2.4' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', color: '#5be1dd', handIdx: 2, tip: '侧手贴地切入，破覆膜吸地并高速滑撞' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', color: '#ff7b45', handIdx: 1, tip: '单点砸边撬起厚卡，配铁卡打出重震连弹' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', color: '#83f5a5', handIdx: 2, tip: '甩出实卡砸散叠堆，留场扫过触发二段连弹' }
  };

  const INTENT_DEFAULTS = {
    press: { name: '重掌压阵', desc: '压平全场卡片翘角' },
    armor: { name: '厚甲加固', desc: '加固最硬两张卡血量' },
    wet:   { name: '泼水覆膜', desc: '泼水增膜提高真空吸力' },
    oil:   { name: '泼洒煤油', desc: '在井盖泼洒暗虹油膜' },
    wind:  { name: '阵风移阵', desc: '旋风偏转并移位残阵' }
  };

  const MOD_ALIASES = {
    fold: 'swallow_fold', swallow: 'swallow_fold', talc: 'swallow_fold', powder: 'swallow_fold',
    talc_powder: 'swallow_fold', '折燕尾': 'swallow_fold', '折燕尾角': 'swallow_fold', '撒滑石粉': 'swallow_fold', '抹滑石粉': 'swallow_fold',
    oil: 'kerosene_coat', kerosene: 'kerosene_coat', '刷煤油': 'kerosene_coat', '刷煤油膜': 'kerosene_coat',
    copper: 'copper_wire', wire: 'copper_wire', '绕铜丝': 'copper_wire', '绕铜丝导电': 'copper_wire',
    iron: 'iron_plate', plate: 'iron_plate', glue: 'iron_plate', bounce: 'iron_plate',
    bounce_glue: 'iron_plate', '贴铁片': 'iron_plate', '背面贴铁片': 'iron_plate', '贴回弹胶': 'iron_plate', '双面回弹胶': 'iron_plate'
  };

  const RELIC_ALIASES = {
    magnet: 'old_magnet', '旧磁铁': 'old_magnet',
    marble: 'marble_jar', marbles: 'marble_jar', '弹珠罐': 'marble_jar',
    gourd: 'jade_gourd', '青玉葫芦': 'jade_gourd',
    beads: 'iron_beads', '铁念珠': 'iron_beads',
    fan: 'folding_fan', '折扇': 'folding_fan',
    chalk: 'chalk_dust', '粉笔灰': 'chalk_dust'
  };

  function normSchool(schoolId) {
    if (host.V4Cards?.normalizeSchool) return host.V4Cards.normalizeSchool(schoolId);
    if (schoolId === 'ember') return 'fire';
    if (schoolId === 'impact' || schoolId === 'heavy' || schoolId === 'echo') return 'iron';
    return schoolId || 'wind';
  }

  function resolveMod(modInput) {
    if (!modInput) return null;
    if (host.V4Cards?.resolveMod) return host.V4Cards.resolveMod(modInput);
    const modMap = host.V4Cards?.MOD_MAP || {};
    if (typeof modInput === 'object') {
      if (modInput.id && modMap[modInput.id]) return modMap[modInput.id];
      return modInput.phys ? modInput : null;
    }
    const key = String(modInput);
    return modMap[key] || modMap[MOD_ALIASES[key]] || null;
  }

  function resolveRelics(relicsInput) {
    if (!Array.isArray(relicsInput) || !relicsInput.length) return [];
    const relicMap = host.V4Cards?.RELIC_MAP || {};
    const out = [];
    const seen = new Set();
    for (const item of relicsInput) {
      let r = null;
      if (typeof item === 'object' && item) {
        r = (item.id && relicMap[item.id]) || (item.effect ? item : null);
      } else if (item != null) {
        const key = String(item);
        r = relicMap[key] || relicMap[RELIC_ALIASES[key]] || null;
      }
      if (r && !seen.has(r.id)) {
        seen.add(r.id);
        out.push(r);
      }
    }
    return out;
  }

  function comboMultiplier(combo) {
    const c = Math.max(0, Math.floor(Number(combo) || 0));
    if (c <= 0) return 1.0;
    if (c === 1) return 1.3;
    if (c === 2) return 1.75;
    if (c === 3) return 2.3;
    if (c === 4) return 3.0;
    return 4.0;
  }

  // 乘法倍率平滑收束曲线：
  // 3.2× 以内保持 100% 原始乘法（单反应、巧劲、单反应×巧劲完整保真）；
  // 超过 3.2× 后平滑收益递减（渐近 9.0×），确保极限满协同单张落在 260~450，杜绝数千溢出感
  function compressMultiplier(m) {
    if (m <= 3.2) return m;
    const excess = m - 3.2;
    return 3.2 + (5.8 * excess) / (excess + 7.5);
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

  function effectiveEdgeLift(c, edgeIdx, allCards, hasRidges = true) {
    let lift = c.curls[edgeIdx] || 0;
    const edge = cardEdgeInfo(c, edgeIdx);
    const centerRidge = terrainRidgeLift(c.x, c.y, hasRidges);
    const edgeRidge = terrainRidgeLift(edge.wx, edge.wy, hasRidges);
    lift += Math.max(0, edgeRidge - centerRidge * 0.35) * 1.15;
    const looseBonus = c.maxHp > 0 ? (1 - clamp(c.hp / c.maxHp, 0, 1)) * 6 : 0;
    lift += looseBonus;
    for (const other of allCards) {
      if (other === c || other.flipped || other.removed || other.z > 6) continue;
      const dEdge = dist(edge.wx, edge.wy, other.x, other.y);
      const dCenter = dist(c.x, c.y, other.x, other.y);
      if (c.stackZ > other.stackZ && dEdge < other.w * 0.65 && dCenter > 10) lift += 11;
      else if (other.isPlayerRelay && dEdge < other.w * 0.72) lift += 13;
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

  function defaultHpForMat(matId) {
    if (matId === 'iron') return 140;
    return matId === 'thin' ? 42 : matId === 'film' ? 58 : 104;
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
    const def = host.V4Cards.CARD_MAP[spec.cardId] || host.V4Cards.CARDS[0];
    const rawMatKey = spec.mat || def.mat;
    const mat = host.V4Cards.MATERIALS[rawMatKey] || host.V4Cards.MATERIALS.thin;
    const w = spec.w || 58;
    const h = w * 1.4;
    const maxHp = spec.hp ?? defaultHpForMat(rawMatKey);
    return {
      uid: idx + 1,
      cardId: def.id,
      def,
      peelStage: spec.peelStage ?? 0,
      stars: clamp(Math.round(Number(spec.stars) || 1), 1, 3),
      modId: spec.modId || null,
      mat,
      maxHp,
      initialMaxHp: maxHp,
      hp: maxHp,
      displayHp: maxHp,
      x: spec.x,
      y: spec.y,
      z: 0,
      stackZ: spec.stackZ || 0,
      w,
      h,
      angle: spec.angle || 0,
      vx: 0, vy: 0, vz: 0,
      spin: 0, roll: 0, omega: 0, flipAxis: 0,
      curls: spec.curls ? spec.curls.slice() : [2, 2, 2, 2],
      wet: !!spec.wet,
      oil: !!spec.oil,
      intent: normalizeIntent(spec.intent),
      flipped: false,
      isPlayerRelay: !!spec.isPlayerRelay,
      _curlingBoost: false,
      _curlingTrail: 0,
      _oilDetonated: false
    };
  }

  function getProgressPct(world) {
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
    set.add(normSchool(sDef?.school));
    if (modObj?.school) set.add(normSchool(modObj.school));
    return set;
  }

  function computeCombatAtkMult(cardStats) {
    // 透明战力映射：
    // 1) 基础档位与破壳阶段按柔和幂曲线拉开阶差（重盾铁熊 base 34 = 1.00×，N 约 0.78×，SR 约 1.26×，UR 约 1.61×，MR 约 1.83×）；
    // 2) 升星（1★=1.00 / 2★=1.32 / 3★=1.72）、改卡加成与淬炼底劲 100% 线性无损放大，让每次变强肉眼可见！
    const baseEffective = Math.max(10, (cardStats.baseAtk || 34) * (cardStats.peelMult || 1));
    const tierScale = Math.pow(baseEffective / 34, 0.28);
    const upgradeRatio = Math.max(0.5, (cardStats.atk || baseEffective) / baseEffective);
    return tierScale * upgradeRatio;
  }

  function pushSynergy(list, seen, id, multOverride) {
    if (seen.has(id)) return;
    seen.add(id);
    const def = host.V4Cards?.SYNERGY_MAP?.[id];
    if (def) {
      list.push({
        id: def.id,
        name: def.name,
        mult: multOverride ?? def.mult,
        color: def.color,
        desc: def.desc
      });
    }
  }

  function evaluateShot(world, aim, striker, opts = {}) {
    const { anchor, pull, style } = aim;
    const dx = anchor.x - pull.x;
    const dy = anchor.y - pull.y;
    const pullLen = Math.hypot(dx, dy);
    const valid = pullLen >= 16 && Math.hypot(anchor.x, anchor.y) <= LID_RADIUS + 16;
    const dir = pullLen > 0 ? { x: dx / pullLen, y: dy / pullLen } : { x: 0, y: -1 };
    const power = clamp(pullLen / 116, 0, 1);
    const angle = Math.atan2(dir.x, -dir.y);

    const sDef = striker?.def || (striker?.cardId && host.V4Cards.CARD_MAP[striker.cardId]) || host.V4Cards.CARDS[0];
    const sStage = clamp(Math.round(Number(striker?.peelStage ?? striker?.entry?.peelStage ?? 0) || 0), 0, 3);
    const sStars = clamp(Math.round(Number(striker?.stars ?? striker?.entry?.stars ?? opts.stars ?? 1) || 1), 1, 3);
    const sBonusPower = Math.max(0, Math.round(Number(striker?.bonusPower ?? striker?.entry?.bonusPower ?? opts.bonusPower ?? 0) || 0));
    const sMat = host.V4Cards.MATERIALS[sDef.mat] || host.V4Cards.MATERIALS.thin;
    const school = normSchool(sDef.school);

    const modObj = resolveMod(opts.cardMod !== undefined ? opts.cardMod : (striker?.modId ?? striker?.entry?.modId));
    const modPhys = modObj?.phys || {};
    const relics = resolveRelics(opts.relics);
    const hasRelic = (id) => relics.some((r) => r.id === id);

    // 统一读取 V4Cards.getCardStats 透明战力（涵盖基础力道 × 破壳 × 升星 + 改卡加成）
    const cardStats = host.V4Cards.getCardStats
      ? host.V4Cards.getCardStats(sDef, { peelStage: sStage, stars: sStars, modId: modObj?.id || null, bonusPower: sBonusPower })
      : {
          atk: sDef.power || 34,
          baseAtk: sDef.power || 34,
          starMult: [1.0, 1.0, 1.32, 1.72][sStars] || 1.0,
          peelMult: sDef.isFake ? [1.0, 2.45, 5.85, 10.0][sStage] : 1.0,
          modBonus: 0,
          nextStarAtk: null,
          nextPeelAtk: null,
          summary: ''
        };
    const cardAtkMult = computeCombatAtkMult(cardStats);

    const boosted = !!opts.boosted;
    const comeback = !!opts.comeback;
    const combo = Math.max(0, Math.floor(Number(opts.combo) || 0));
    const comboMult = comboMultiplier(combo);

    // 完美时机窗口（巧劲）
    const wideSweet = comeback || hasRelic('folding_fan') || sDef.id === 'sp_fan';
    const sweetBand = wideSweet ? SWEET_BAND_WIDE.slice() : SWEET_BAND_DEFAULT.slice();
    const sweet = valid && power >= sweetBand[0] && power <= sweetBand[1];
    const sweetMult = sweet ? (1.45 + (hasRelic('chalk_dust') ? 0.2 : 0)) : 1.0;

    const comebackMult = comeback ? 1.25 : 1.0;
    const boostMult = boosted ? 1.65 : 1.0;

    const strikerSchools = getStrikerSchools(sDef, modObj);
    const effectiveStrikerMass = sMat.mass * (modPhys.massMult || 1.0);

    const impacts = [];
    const relayHits = [];
    const synergies = [];
    const synergySeen = new Set();

    const normOpts = {
      boosted,
      combo,
      relics: relics.map((r) => r.id),
      cardMod: modObj?.id || null,
      comeback,
      prevSchool: opts.prevSchool ? normSchool(opts.prevSchool) : null,
      stars: sStars
    };

    if (!valid) {
      return {
        valid, anchor, pull, dir, power, angle, style,
        impacts, relayHits, striker, sDef, sStage, sStars, cardStats,
        sweet: false, sweetBand, sweetMult: 1, comboMult, boosted, comeback,
        synergies, willInterrupt: false, modObj, relics, opts: normOpts
      };
    }

    const activeCards = world.cards.filter((c) => !c.flipped && !c.removed);
    const targetCards = activeCards.filter((c) => !c.isPlayerRelay);
    const relayCards = activeCards.filter((c) => c.isPlayerRelay);
    const puddles = world.puddles || [];
    const oilSpots = world.oilSpots || [];

    const reachScale =
      (0.65 + 0.35 * power) *
      (strikerSchools.has('wind') ? 1.16 : 1) *
      (sDef.id === 'fake_erlang' && sStage >= 1 ? 1.2 : 1) *
      (sDef.id === 'sr_roc' || sDef.id === 'hr_bow' ? 1.12 : 1) *
      (modPhys.reachMult || 1.0) *
      (boosted ? 1.22 : 1.0);

    const rx = (style === 'cup' ? 88 : style === 'slice' ? 43 : style === 'knuckle' ? 41 : 35) * reachScale;
    const ry = (style === 'cup' ? 88 : style === 'slice' ? 148 : style === 'knuckle' ? 46 : 164) * reachScale;
    const offset = style === 'slice' ? ry * 0.65 : style === 'throw' ? ry * 0.72 : style === 'cup' ? 16 : 8;

    const relicPryBonus = (hasRelic('chalk_dust') ? 5 : 0) + (modPhys.pryBonus || 0) + (boosted ? 6 : 0);
    const relicPushMult = hasRelic('marble_jar') ? 1.22 : 1.0;

    // 跨拍 4 流派轮转衔接小额增幅（火→风→雷→铁→火）
    let flowMult = 1.0;
    if (normOpts.prevSchool) {
      if ((normOpts.prevSchool === 'fire' && school === 'wind') ||
          (normOpts.prevSchool === 'wind' && school === 'volt') ||
          (normOpts.prevSchool === 'volt' && school === 'iron') ||
          (normOpts.prevSchool === 'iron' && school === 'fire')) {
        flowMult = 1.15;
      }
    }

    const canIgniteOil = school === 'fire' || !!modPhys.igniteOil || sDef.id === 'nr_oil' || sDef.id === 'hr_zhurong';
    const canConductVolt = school === 'volt' || !!modPhys.conductVolt || sDef.id === 'fake_nuwa';
    const isIronStriker = school === 'iron' || modObj?.id === 'iron_plate' || !!modPhys.impactMult;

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
      const pressedOnBody = Math.abs(localAnchorX) < c.w * 0.34 && Math.abs(localAnchorY) < c.h * 0.34;

      const u = (forward - offset) / ry;
      const v = side / rx;
      let field = 0;
      if (style === 'cup') {
        const dRing = Math.hypot(rxp - dir.x * offset * 0.4, ryp - dir.y * offset * 0.4) / (rx * 1.12);
        field = clamp(1 - dRing * dRing, 0, 1);
      } else if (style === 'knuckle') {
        const dPt = dCenter / (rx * 1.38);
        field = clamp(1 - dPt * dPt, 0, 1);
      } else {
        if (forward > -22 && forward < ry * 1.48 && Math.abs(side) < rx * 1.08) {
          field = clamp(1 - v * v * 0.85 - Math.max(0, u * u * 0.32), 0, 1);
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
        const lift = effectiveEdgeLift(c, ei, activeCards, world.hasRidges);
        const score = align * 0.65 + (lift / 40) * 0.55;
        if (score > bestEntryAlign) { bestEntryAlign = score; bestEntryEdge = ei; bestEntryLift = lift; }
      }

      const cardMaxGap = bestGapEdge(c, activeCards, world.hasRidges);
      const usedGap = clamp(
        (style === 'cup' ? Math.max(bestEntryLift, cardMaxGap.lift * 0.86) : bestEntryLift) + (modPhys.gapBonus || 0),
        0,
        46
      );

      const onWet = c.wet || inPuddle(c.x, c.y, puddles);
      const onOil = c.oil || inOilSpot(c.x, c.y, oilSpots);
      const willOilSplash = !!modPhys.oilSplash || sDef.id === 'nr_oil' || sDef.id === 'hr_zhurong';
      const hasOilPresent = onOil || willOilSplash;

      let suction = c.mat.suction;
      if (onWet) suction *= 1.15;
      if (style === 'slice') suction *= 0.15;
      if (canConductVolt && onWet) suction *= 0.1;
      if (sDef.id === 'r_flash') suction *= 0.5;
      if ((sDef.id === 'fake_erlang' && sStage >= 2) || (sDef.id === 'fake_nuwa' && sStage >= 3)) suction = 0;

      const buriedCount = targetCards.filter((o) => o !== c && o.stackZ > c.stackZ && dist(o.x, o.y, c.x, c.y) < c.w * 0.72).length;
      let buryDef = 1 + buriedCount * 0.5;
      if (sDef.id === 'ur_axe' || (sDef.id === 'fake_erlang' && sStage >= 2)) buryDef = 1;
      else if (isIronStriker && (style === 'knuckle' || style === 'throw')) buryDef = 1 + buriedCount * 0.2;

      let baseDamage = 0, critTag = '', vx = 0, vy = 0, spin = 0;
      let curlDelta = [0, 0, 0, 0], outcome = 'none', reason = '';
      const triggeredForCard = [];
      let rawMult = 1.0;

      // 反应 1：风吹翘边 ×2.4（拱掌拍在翘边外侧，风卡 / 折燕尾进一步放大）
      let gapCritMult = 1 + (usedGap / 14) * 0.62;
      let trigGapCup = false;
      if (style === 'cup' && !pressedOnBody && usedGap >= 14) {
        trigGapCup = true;
        const windBonus = (school === 'wind' || sDef.id === 'sp_fan') ? 0.22 : 0;
        const swallowBonus = modPhys.gapDmgMult ? (modPhys.gapDmgMult - 1) : 0;
        gapCritMult = clamp(2.15 + (usedGap - 14) * 0.035 + windBonus, 2.15, 2.45) * (1 + swallowBonus);
        pushSynergy(synergies, synergySeen, 'gap_cup', 2.4);
        triggeredForCard.push('gap_cup');
      }

      if (style === 'cup') {
        if (pressedOnBody && dCenter < c.w * 0.36) {
          baseDamage = 11 * power * field * cardAtkMult;
          outcome = 'press';
          reason = '正中压平减伤，改拍翘边外侧';
          curlDelta = [-7, -7, -7, -7];
        } else {
          const sweetRing = dCenter >= c.w * 0.42 && dCenter <= c.w * 1.48 ? 1.18 : 0.92;
          const schoolMult = (school === 'wind' ? 1.16 : 1.0) * (hasRelic('folding_fan') ? 1.18 : 1.0);
          baseDamage = ((20 + 26 * power) * field * sweetRing * cardAtkMult) / ((1 + suction * 1.35) * buryDef);
          rawMult *= gapCritMult * schoolMult;
          const pushSpd = (85 + 150 * power) * field * relicPushMult / c.mat.mass;
          vx = windVecX * pushSpd; vy = windVecY * pushSpd; spin = (side * 0.03) / c.mat.mass;
          curlDelta[bestEntryEdge] = clamp(11 * power * field * c.mat.curlEase + relicPryBonus, 3, 24);
          if (trigGapCup) critTag = '风吹翘边 ×2.4';
          else if (usedGap >= 12) critTag = `进风 ${gapCritMult.toFixed(1)}×`;
          outcome = 'pry';
          reason = c.mat.id === 'film' && suction > 0.5 ? '膜卡吸地，换斜切' : '吹翘边角';
        }
      } else if (style === 'slice') {
        const filmMult = c.mat.id === 'film' ? 1.55 : 1.0;
        const schoolMult = (school === 'iron' && sDef.id === 'r_horse') ? 1.18 : (canConductVolt && onWet ? 1.18 : 1.0);
        const wetSlide = onWet || c.mat.id === 'film';
        const slideBonus = onWet ? 1.32 : 1.0;
        baseDamage = ((19 + 23 * power) * field * (0.88 + (usedGap / 18) * 0.6) * cardAtkMult) / ((1 + suction * 0.3) * buryDef);
        rawMult *= filmMult * schoolMult * slideBonus;
        const slipBoost = (c.mat.id === 'film' ? 1.78 : 1.0) * (onWet ? 1.62 : 1.0) * (sDef.id === 'r_horse' || sDef.id === 'sr_roc' ? 1.24 : 1.0);
        const pushSpd = (230 + 275 * power) * field * slipBoost * relicPushMult / Math.sqrt(c.mat.mass);
        vx = dir.x * pushSpd + side * 0.25 * dir.y; vy = dir.y * pushSpd - side * 0.25 * dir.x;
        spin = (2.8 + side * 0.04) / c.mat.mass;
        curlDelta[bestEntryEdge] = clamp(12 * power * field * c.mat.curlEase + relicPryBonus, 4, 24);
        if (c.mat.id === 'film') critTag = '破膜推滑';
        else if (onWet) critTag = '水洼滑撞';
        outcome = 'slide';
        reason = wetSlide ? '高速推滑撞卡' : '贴地斜切推滑';
      } else if (style === 'knuckle') {
        const edgeHit = !pressedOnBody && dCenter <= c.w * 1.08;
        const leverMult = edgeHit ? 1.32 : 0.92;
        const schoolMult = (school === 'iron' ? 1.16 : 1.0) * (modPhys.impactMult || 1.0);
        const oppEdge = (bestEntryEdge + 2) % 4;
        const bearBonus = sDef.id === 'n_bear' ? 6 : 0;
        const pryAngle = clamp((18 + 16 * power) * field * leverMult * Math.sqrt(cardAtkMult) * c.mat.curlEase / Math.sqrt(c.mat.mass) + relicPryBonus + bearBonus, 9, 36);
        curlDelta[oppEdge] = pryAngle; curlDelta[bestEntryEdge] = pryAngle * 0.4;
        baseDamage = ((20 + 23 * power) * field * leverMult * cardAtkMult * (0.9 + usedGap / 30)) / ((1 + suction * 0.45) * Math.sqrt(buryDef));
        rawMult *= schoolMult;
        const pushSpd = (55 + 95 * power) * field * relicPushMult / c.mat.mass;
        vx = windVecX * pushSpd; vy = windVecY * pushSpd; spin = (side >= 0 ? 1 : -1) * 0.9;
        critTag = `撬 +${Math.round(pryAngle)}°`;
        outcome = 'pry';
        reason = `撬翘 +${Math.round(pryAngle)}°`;
      } else {
        const throwMass = effectiveStrikerMass * (school === 'iron' ? 1.24 : 1.0) * (modPhys.impactMult || 1.0);
        const directHit = Math.abs(side) < c.w * 0.72;
        baseDamage = ((22 + 28 * power) * field * (directHit ? 1.3 : 0.78) * Math.sqrt(throwMass) * cardAtkMult * (0.9 + usedGap / 28)) / buryDef;
        const pushSpd = (210 + 285 * power) * field * relicPushMult * Math.sqrt(throwMass) / c.mat.mass;
        vx = dir.x * pushSpd + (c.x - anchor.x) * 0.35; vy = dir.y * pushSpd + (c.y - anchor.y) * 0.35;
        spin = (side > 0 ? 1 : -1) * (3.2 + power * 2.5);
        const oppEdge = (bestEntryEdge + 2) % 4;
        curlDelta[bestEntryEdge] = clamp(16 * power * field + relicPryBonus, 6, 30);
        curlDelta[oppEdge] = clamp(12 * power * field + relicPryBonus * 0.6, 4, 24);
        critTag = '重砸';
        outcome = 'slide';
        reason = '砸散叠卡并留场';
      }

      // 街区法宝：旧磁铁（对厚卡 ×1.32）
      if (hasRelic('old_magnet') && c.mat.id === 'thick') {
        rawMult *= 1.32;
      }
      // 街区法宝：折扇（风卡增伤）
      if (hasRelic('folding_fan') && style !== 'cup' && strikerSchools.has('wind')) {
        rawMult *= 1.22;
      }

      // 反应 4：铁撞连弹 ×1.7（铁流派或贴铁片使用扣角/飞卡重砸触发）
      let trigIronImpact = false;
      if (isIronStriker && (style === 'knuckle' || style === 'throw')) {
        trigIronImpact = true;
        rawMult *= 1.7;
        curlDelta = curlDelta.map((d) => Math.max(d, 14));
        pushSynergy(synergies, synergySeen, 'iron_impact', 1.7);
        triggeredForCard.push('iron_impact');
        critTag = '铁撞连弹 ×1.7';
      }

      // 反应 3：雷导水洼 ×1.8（雷流派或绕铜丝打进水洼/湿卡触发）
      let trigWaterVolt = false;
      if (canConductVolt && onWet) {
        trigWaterVolt = true;
        const wetExtra = modPhys.wetMult || 1.0;
        rawMult *= 1.8 * wetExtra;
        curlDelta = curlDelta.map((d) => Math.max(d, 18 + (modPhys.curlBonus || 0)));
        pushSynergy(synergies, synergySeen, 'water_volt', 1.8);
        triggeredForCard.push('water_volt');
        critTag = '雷导水洼 ×1.8';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }

      // 反应 2：火炸油膜 ×2.1（火流派或刷煤油命中油膜触发）
      let trigOilFire = false;
      if (hasOilPresent && canIgniteOil) {
        trigOilFire = true;
        rawMult *= 2.1;
        curlDelta = curlDelta.map((d) => Math.max(d, 22));
        pushSynergy(synergies, synergySeen, 'oil_fire', 2.1);
        triggeredForCard.push('oil_fire');
        critTag = '火炸油膜 ×2.1';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }

      // 伪标残卡觉醒专属加成
      if (sDef.id === 'fake_wukong' && sStage >= 3) {
        rawMult *= 1.35;
        critTag = '煌麟真威';
      }
      if (sDef.id === 'fake_nuwa' && sStage >= 1) {
        curlDelta = curlDelta.map((d) => Math.max(d, 10 + sStage * 5));
      }

      // 乘法级联总倍率（带平滑软上限收束，单张硬顶 450）
      rawMult *= sweetMult * comboMult * boostMult * comebackMult * flowMult;
      const effMult = compressMultiplier(rawMult);
      const damage = Math.min(450, Math.max(1, Math.round(baseDamage * effMult)));

      const willFlip = damage >= c.hp;
      if (willFlip) {
        outcome = 'flip';
        reason = c.intent
          ? '破招打断！'
          : trigOilFire ? '火炸油膜斩翻'
          : trigWaterVolt ? '雷导水洼斩翻'
          : trigIronImpact ? '铁撞连弹斩翻'
          : trigGapCup ? '风吹翘边斩翻'
          : sweet ? '巧劲斩翻'
          : '掀翻！';
      }

      impacts.push({
        card: c,
        field,
        usedGap,
        entryEdge: bestEntryEdge,
        damage,
        critTag,
        willFlip,
        willInterrupt: willFlip && !!c.intent,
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

    // 留场接力（归属铁系连弹：扫过己方留场卡二段弹射斩向最近目标）
    for (const rc of relayCards) {
      const rxp = rc.x - anchor.x, ryp = rc.y - anchor.y;
      const forward = rxp * dir.x + ryp * dir.y, side = ryp * dir.x - rxp * dir.y;
      const hitRelay = style === 'cup'
        ? dist(rc.x, rc.y, anchor.x, anchor.y) < rx * 1.18
        : (forward > -20 && forward < ry * 1.48 && Math.abs(side) < rx * 1.15);
      if (hitRelay && targetCards.length) {
        const nearest = targetCards.slice().sort((a, b) => dist(a.x, a.y, rc.x, rc.y) - dist(b.x, b.y, rc.x, rc.y))[0];
        const ironRelayBonus = (school === 'iron' || sDef.id === 'sr_bird' || sDef.id === 'mr_sword') ? 1.25 : 1.0;
        const modRelayMult = modPhys.relayMult || 1.0;
        const relayMult = compressMultiplier(1.7 * ironRelayBonus * modRelayMult * sweetMult * comboMult * boostMult * comebackMult);
        const relayDmg = Math.min(380, Math.round(52 * cardAtkMult * relayMult));
        pushSynergy(synergies, synergySeen, 'iron_impact', 1.7);
        relayHits.push({ from: rc, to: nearest, dmg: relayDmg, willFlip: relayDmg >= nearest.hp });
      }
    }

    const willInterrupt = impacts.some((x) => x.willInterrupt) || relayHits.some((r) => r.willFlip && !!r.to.intent);

    return {
      valid, anchor, pull, dir, power, angle, style, rx, ry, offset,
      impacts, relayHits, striker, sDef, sStage, sStars, cardStats,
      sweet, sweetBand, sweetMult, comboMult, boosted, comeback,
      synergies, willInterrupt, modObj, relics, opts: normOpts
    };
  }

  // 缓存原版 hands.webp 透明渐隐手掌切片
  const handCache = {};
  function getHandSprite(type) {
    if (handCache[type]) return handCache[type];
    const im = host.V4Cards.images.hands;
    if (!im) return null;
    const cv = document.createElement('canvas');
    cv.width = im.width / 3;
    cv.height = im.height;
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
  }

  class TableSim {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.callbacks = callbacks;
      this.cards = [];
      this.puddles = [];
      this.oilSpots = [];
      this.hasRidges = true;
      this.maxShots = 0;
      this.isRisky = false;
      this.autoAdvanceIntent = false;

      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.arcs = [];
      this.pillars = [];
      this.trails = [];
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
      this.shake = 0;
      this.tutorialGuide = null;
      this.shotStats = null;
      this._shotCtx = null;
      this._shockDepth = 0;
      this.preview = null;
      this.floor = null;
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
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this._buildFloor();
    }

    _buildFloor() {
      if (typeof document === 'undefined') return;
      const floor = document.createElement('canvas');
      floor.width = this.canvas.width;
      floor.height = this.canvas.height;
      const g = floor.getContext('2d', { alpha: false });
      g.scale(this.dpr, this.dpr);
      g.fillStyle = '#09121e';
      g.fillRect(0, 0, 391, this.H + 1);
      const bg = host.V4Cards.images.board;
      if (bg) {
        g.drawImage(bg, -1, this.cy - 348.5, 392, 697);
      }
      // 完全沿用原版 3.0 顶部与底部深蓝暗渐隐（与 UI 无缝衔接！）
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
      const rect = this.canvas.getBoundingClientRect();
      const sx = ((clientX - rect.left) / rect.width) * 390;
      const sy = ((clientY - rect.top) / rect.height) * this.H;
      return { x: sx - this.cx, y: sy - this.cy };
    }

    loadBattle(config) {
      const cfg = config || {};
      this.cards = (cfg.cards || []).map((spec, i) => createBoardCard(spec, i));
      this.puddles = (cfg.puddles || []).map((p) => ({ rx: 64, ry: 48, rot: 0, ...p }));
      this.oilSpots = (cfg.oilSpots || []).map((o) => ({ rx: 52, ry: 38, rot: 0, ...o }));
      this.hasRidges = cfg.hasRidges !== false;
      this.maxShots = cfg.maxShots || 0;
      this.isRisky = !!cfg.isRisky;
      this.autoAdvanceIntent = !!cfg.autoAdvanceIntent;

      // 若关卡级配置传入 enemyMove 且卡阵中尚无自带 intent 的阵眼卡，自动绑定到目标阵眼卡
      if (cfg.enemyMove) {
        const alreadyHasIntent = this.cards.some((c) => !c.isPlayerRelay && c.intent);
        if (!alreadyHasIntent) {
          const targets = this.cards.filter((c) => !c.isPlayerRelay);
          if (targets.length) {
            const idx = typeof cfg.enemyMove === 'object' && Number.isInteger(cfg.enemyMove.targetIdx)
              ? clamp(cfg.enemyMove.targetIdx, 0, targets.length - 1)
              : targets.reduce((bestI, c, i, arr) => (c.maxHp > arr[bestI].maxHp ? i : bestI), 0);
            targets[idx].intent = normalizeIntent(cfg.enemyMove);
          }
        }
      }

      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.arcs = [];
      this.pillars = [];
      this.trails = [];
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
      this.tutorialGuide = null;
      this.shotStats = null;
      this._shotCtx = null;
      this._shockDepth = 0;
      this.preview = null;
    }

    loadLevel(level) {
      return this.loadBattle(level);
    }

    getProgressPct() {
      return getProgressPct(this);
    }

    _recordSynergy(id) {
      if (!this.shotStats) return;
      const def = host.V4Cards?.SYNERGY_MAP?.[id];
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
      const dur = clamp(Number(sec) || 0.055, 0.045, 0.085);
      this.hitStop = Math.max(this.hitStop, dur);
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

      // 与已有拟声词自动错开，避免重叠糊成一团
      for (const prev of this.mangaSfx) {
        if (Math.hypot(prev.x - safeX, prev.y - safeY) < 52) {
          const candUp = safeY - 48;
          const candDown = safeY + 48;
          safeY = candUp >= -76 ? candUp : clamp(candDown, -76, 114);
        }
      }

      // 若是清桌大字（高优先级），压住同帧小字让画面霸气干净
      if (priority >= 10) {
        this.mangaSfx = this.mangaSfx.filter((m) => m.priority >= 8);
      } else if (this.mangaSfx.length >= 3) {
        this.mangaSfx.sort((a, b) => a.priority - b.priority || b.age - a.age);
        this.mangaSfx.shift();
      }

      // 预生成确定性手绘锯齿底星顶点参数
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
      if (step === 1 || step === 2) {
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
      const outOffset = 18;
      const maxR = LID_RADIUS - 18;

      // 若场上卡全平，优先取第一张活卡朝井盖内侧最安全的一条边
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
      this.triggerHitStop(0.068);
      this.triggerSpeedLines('#ff6a2b', 1.18, 0.43);
      this._fireShotSfxOnce('oil_fire', '轰!!', cx, cy, 'red', { scale: 1.08, priority: 6 });
      this.shake = Math.max(this.shake, 11);
      this.spawnFlash('#ff8838', 0.34, 0.28);
      this.spawnPillar(cx, cy, '#ff7d30', 64 * scale, 185 * scale, 0.4);
      this.spawnRing(cx, cy, 132 * scale, '#ff6e2b', 6.2, 0.42);
      this.spawnRing(cx, cy, 86 * scale, '#fff2ad', 3.8, 0.3);
      this.spawnSprite(0, cx, cy, 205 * scale, 0.4);
      this.spawnDust(cx, cy, '#ff8e3c', 28, 255);
      this.spawnDust(cx, cy, '#fff3b0', 14, 195);
      this.spawnText(cx, cy - 34, '火炸油膜！', '#ffae52', 19);
      host.V4SFX.slap('cup', 1.25);
      host.V4SFX.vibrate([26, 28, 35]);

      const blastRadius = 124 * scale;
      for (const other of this.cards) {
        if (other === sourceCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const d = dist(cx, cy, other.x, other.y);
        if (d < blastRadius) {
          const falloff = 1 - (d / blastRadius) * 0.55;
          const nx = (other.x - cx) / (d || 1);
          const ny = (other.y - cy) / (d || 1);
          other.curls = other.curls.map((v) => clamp(v + 22 * falloff, 0, 38));
          other.vx += (nx * 195 * falloff) / Math.sqrt(other.mat.mass);
          other.vy += (ny * 195 * falloff) / Math.sqrt(other.mat.mass);
          other.vz = Math.max(other.vz, 175 * falloff);
          const blastDmg = Math.round(58 * falloff * scale);
          const killed = this.applyDamage(other, blastDmg, Math.atan2(nx, -ny), '气爆', true);
          // 连锁引爆邻近带油卡（单拍每卡限爆一次，杜绝死循环）
          if (!killed && (other.oil || inOilSpot(other.x, other.y, this.oilSpots)) && !other._oilDetonated && this._shockDepth < 2) {
            other._oilDetonated = true;
            this._shockDepth++;
            this._detonateOil(other.x, other.y, axisAngle, other, 0.85);
            this._shockDepth--;
          }
        }
      }
    }

    _triggerVoltChain(originCard, axisAngle, scale = 1.0) {
      this._recordSynergy('water_volt');
      this.triggerHitStop(0.056);
      this.triggerSpeedLines('#cfa0ff', 1.02, 0.40);
      this._fireShotSfxOnce('water_volt', '滋啦!!', originCard.x, originCard.y, 'volt', { priority: 5 });
      this.spawnFlash('#b994ff', 0.24, 0.24);
      this.spawnRing(originCard.x, originCard.y, 118, '#cba3ff', 4.5, 0.34);
      this.spawnSprite(8, originCard.x, originCard.y, 138, 0.34);
      this.spawnDust(originCard.x, originCard.y, '#d6b4ff', 18, 195);
      host.V4SFX.clack(true, 0.65);

      const extendedRange = this._shotCtx?.sDef?.id === 'pr_leizhenzi' ? 140 : 96;
      for (const other of this.cards) {
        if (other === originCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const otherWet = other.wet || inPuddle(other.x, other.y, this.puddles);
        const nearOrigin = dist(originCard.x, originCard.y, other.x, other.y) <= extendedRange;
        if (otherWet || nearOrigin) {
          other.curls = other.curls.map((v) => clamp(v + 18, 0, 36));
          other.vz = Math.max(other.vz, 145);
          this.spawnArc(originCard.x, originCard.y, other.x, other.y, '#d2a8ff', 0.4);
          this.spawnSprite(8, other.x, other.y, 104, 0.32);
          this.spawnDust(other.x, other.y, '#9ff2ff', 10, 145);
          this.applyDamage(other, Math.round(36 * scale), axisAngle, '感电链', true);
        }
      }
    }

    _triggerIronShockwave(cx, cy, radius, dmg, curlAdd, excludeCard = null, label = '重震') {
      if (this._shockDepth >= 2) return;
      this._shockDepth++;
      this._recordSynergy('iron_impact');
      this.triggerHitStop(0.056);
      this.triggerSpeedLines('#ffba49', 1.02, 0.40);
      this._fireShotSfxOnce('iron_impact', '咚!! 连弹!!', cx, cy, 'iron', { priority: 5 });
      this.shake = Math.max(this.shake, 9.5);
      this.spawnRing(cx, cy, radius, '#ffca44', 5.4, 0.38);
      this.spawnRing(cx, cy, radius * 0.62, '#ff8e42', 3.2, 0.28);
      this.spawnDust(cx, cy, '#ffcf5c', 18, 190);
      host.V4SFX.clack(true, 0.85);

      for (const other of this.cards) {
        if (other === excludeCard || other.flipped || other.isPlayerRelay || other.removed) continue;
        const d = dist(cx, cy, other.x, other.y);
        if (d <= radius) {
          const falloff = 1 - (d / radius) * 0.45;
          const nx = (other.x - cx) / (d || 1);
          const ny = (other.y - cy) / (d || 1);
          other.curls = other.curls.map((v) => clamp(v + curlAdd * falloff, 0, 36));
          other.vx += (nx * 115 * falloff) / Math.sqrt(other.mat.mass);
          other.vy += (ny * 115 * falloff) / Math.sqrt(other.mat.mass);
          other.vz = Math.max(other.vz, 120 * falloff);
          this.applyDamage(other, Math.round(dmg * falloff), Math.atan2(nx, -ny), label, true);
        }
      }
      this._shockDepth--;
    }

    applyDamage(c, amount, axisAngle, tag = '', isChain = false) {
      if (c.flipped || c.removed || c.isPlayerRelay || amount <= 0) return false;
      const dmg = Math.max(1, Math.round(amount));
      c.hp = Math.max(0, c.hp - dmg);
      if (this.shotStats) this.shotStats.totalDamage += dmg;

      const isBig = dmg >= 60 || !!tag;
      this.spawnText(
        c.x + (Math.random() - 0.5) * 14,
        c.y - 22 - (isChain ? 14 : 0),
        tag ? `${tag} -${dmg}` : `-${dmg}`,
        c.hp === 0 ? '#ffdf6b' : isBig ? '#ff9d5c' : '#fffce7',
        c.hp === 0 ? 18 : isBig ? 15 : 13
      );

      if (c.hp <= 0) {
        if (isChain && this.shotStats) this.shotStats.chainFlips++;
        this._launchCard(c, 1.32, axisAngle, true);
        return true;
      }
      return false;
    }

    executeShot(aim, striker, opts = {}) {
      const ev = evaluateShot(this, aim, striker, opts);
      if (!ev.valid) return null;

      this.preview = null;
      this.simulating = true;
      this.simTime = 0;
      this._shockDepth = 0;
      for (const c of this.cards) {
        c._oilDetonated = false;
        c._curlingBoost = false;
      }

      const relics = ev.relics || [];
      const hasRelic = (id) => relics.some((r) => r.id === id);
      const modObj = ev.modObj || null;
      const strikerSchool = normSchool(ev.sDef.school);
      this._shotCtx = {
        ev,
        sDef: ev.sDef,
        sStage: ev.sStage,
        sStars: ev.sStars,
        school: strikerSchool,
        modObj,
        modPhys: modObj?.phys || {},
        relics,
        hasRelic,
        strikerSchools: getStrikerSchools(ev.sDef, modObj),
        _sfxFired: new Set()
      };

      this.shotStats = {
        flippedCount: 0,
        priedCount: 0,
        collisions: 0,
        chainFlips: 0,
        totalDamage: 0,
        relayTriggered: false,
        triggeredMyth: false,
        usedCard: striker,
        cardStats: ev.cardStats,
        sweet: ev.sweet,
        sweetMult: ev.sweetMult,
        comboMult: ev.comboMult,
        boosted: ev.boosted,
        comeback: ev.comeback,
        interruptedIntent: false,
        intentTriggered: false,
        synergiesTriggered: [],
        synergyIds: [],
        progressPct: this.getProgressPct()
      };

      const { anchor, dir, power, angle, style, sDef, sStage, sStars } = ev;
      const sch = host.V4Cards.SCHOOLS[strikerSchool] || host.V4Cards.SCHOOLS.wind;
      const spriteIdx = strikerSchool === 'volt' ? 8 : strikerSchool === 'wind' || style === 'slice' ? 4 : strikerSchool === 'fire' ? 0 : 1;

      host.V4SFX.slap(style, 0.78 + power * 0.55);
      host.V4SFX.vibrate(style === 'knuckle' ? 28 : 18);

      // #4 巧劲完美时机反馈：顿帧 + 集中速度线 + 手绘拟声「啪!!」+ 屏幕金闪 + 清脆金鸣！
      if (ev.sweet) {
        host.V4SFX.perfectHit();
        host.V4SFX.vibrate([18, 25, 22]);
        this.triggerHitStop(0.048);
        this.triggerSpeedLines('#7effb8', 0.94, 0.38);
        this._fireShotSfxOnce('sweet', '啪!!', anchor.x, anchor.y, 'jade', { priority: 3 });
        this.spawnFlash('#ffe67a', 0.36, 0.28);
        this.spawnRing(anchor.x, anchor.y, 128, '#8affbc', 5.0, 0.36);
        this.spawnDust(anchor.x, anchor.y, '#ffe882', 18, 210);
        this.spawnText(anchor.x, anchor.y - 30, `巧劲 ×${ev.sweetMult.toFixed(2)}`, '#8affbc', 16);
      }

      // #3 连招升调与漂浮倍率徽章
      if (ev.opts.combo >= 1 && (ev.impacts.length > 0 || ev.relayHits.length > 0)) {
        host.V4SFX.comboUp(Math.min(5, ev.opts.combo));
        this.comboBadge = {
          combo: ev.opts.combo,
          mult: ev.comboMult,
          age: 0,
          life: 1.05
        };
      }

      // #8 爆气金浪与强攻特效
      if (ev.boosted) {
        this.triggerHitStop(0.062);
        this.triggerSpeedLines('#ffd24c', 1.25, 0.45);
        this.shake = Math.max(this.shake, 10);
        this.spawnFlash('#ffd452', 0.42, 0.34);
        this.spawnRing(anchor.x, anchor.y, 178, '#ffd24c', 6.5, 0.45);
        this.spawnRing(anchor.x, anchor.y, 118, '#fff7cc', 3.6, 0.32);
        this.spawnSprite(0, anchor.x, anchor.y, 195, 0.38);
        this.spawnDust(anchor.x, anchor.y, '#ffd866', 28, 240);
      }

      this.shake = Math.max(this.shake, style === 'knuckle' ? 7.5 : style === 'cup' ? 5.5 : 4.2);
      this.spawnRing(anchor.x, anchor.y, style === 'cup' ? ev.rx * 1.05 : 64, ev.sweet ? '#8affbc' : STYLES[style].color, 4.2);
      this.spawnSprite(spriteIdx, anchor.x, anchor.y, 130 + 60 * power, 0.3);
      this.spawnDust(anchor.x, anchor.y, sch.color, 20, 175);

      // 原版真实手掌拍击动画！
      this.strikeAnim = {
        anchor, dir, angle, style, card: sDef, peelStage: sStage,
        pullLen: Math.min(120, dist(anchor.x, anchor.y, aim.pull.x, aim.pull.y)),
        age: 0, life: 0.28
      };

      if (style === 'throw') {
        const flyDist = clamp(120 + power * 120, 90, 220);
        const destX = clamp(anchor.x + dir.x * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const destY = clamp(anchor.y + dir.y * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const existingRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);
        if (existingRelays.length >= 2) existingRelays[0].removed = true;

        const relayCard = createBoardCard({
          cardId: sDef.id, peelStage: sStage, stars: sStars, modId: modObj?.id || null,
          x: anchor.x - dir.x * 20, y: anchor.y - dir.y * 20,
          angle, w: 48, curls: [9, 6, 9, 6], isPlayerRelay: true
        }, 900 + Math.floor(Math.random() * 900));
        relayCard.vx = (destX - relayCard.x) * 3.9;
        relayCard.vy = (destY - relayCard.y) * 3.9;
        relayCard.vz = 155; relayCard.spin = 7.5;
        this.cards.push(relayCard);
      }

      // 神明虚影（爆气高光 / 觉醒伪标 / 高阶多翻）
      const bigFlip = ev.impacts.filter((x) => x.willFlip).length >= 2;
      if (ev.boosted || (sDef.isFake && sStage >= 1) || sDef.grade === 'SSR' || (bigFlip && ['UR', 'SP', 'MR', 'SSR'].includes(sDef.grade))) {
        this.shotStats.triggeredMyth = true;
        this.mythGhost = {
          card: sDef, peelStage: Math.max(1, sStage),
          age: 0, life: ev.boosted ? 0.92 : 0.78, color: ev.boosted ? '#ffcf4d' : sch.color,
          title: sDef.isFake ? sDef.stages[sStage].title : sDef.name
        };
        if (ev.boosted || (sDef.isFake && sStage >= 2)) host.V4SFX.reveal(sStage >= 3 || ev.boosted ? 9 : 6);
      }

      for (const imp of ev.impacts) {
        const c = imp.card;
        for (let i = 0; i < 4; i++) c.curls[i] = clamp(c.curls[i] + imp.curlDelta[i], 0, 38);
        c.vx += imp.vx; c.vy += imp.vy; c.spin += imp.spin;
        if (imp.willOilSplash) c.oil = true;

        // 记录水洼/覆膜高速滑撞轨迹状态
        if (imp.trigWaterSlice) {
          c._curlingBoost = true;
          c._curlingTrail = 0.72;
          this.spawnDust(c.x, c.y, '#7eeada', 12, 185);
        }

        // 记录翘边风口暴击气浪
        if (imp.trigGapCup) {
          this._recordSynergy('gap_cup');
          this.triggerHitStop(0.052);
          this.triggerSpeedLines('#6bf2e6', 1.0, 0.40);
          this._fireShotSfxOnce('gap_cup', '呼—掀翻!!', c.x, c.y, 'cyan', { priority: 5 });
          this.spawnSprite(4, c.x, c.y, 175, 0.34);
          this.spawnRing(c.x, c.y, 108, '#ffdf6b', 4.4, 0.34);
          this.spawnDust(c.x, c.y, '#7eeada', 16, 215);
          for (const other of this.cards) {
            if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
            if (dist(c.x, c.y, other.x, other.y) < 102) {
              other.curls = other.curls.map((v) => clamp(v + 10, 0, 36));
            }
          }
        }

        const flipped = this.applyDamage(c, imp.damage, angle, imp.critTag, false);
        if (!flipped) {
          if (imp.outcome === 'press') this.spawnText(c.x, c.y - 36, '压平减伤', '#bcc6d4', 12);
          else if (imp.outcome === 'pry') {
            this.shotStats.priedCount++;
            c.vz = Math.max(c.vz, 130 + 60 * imp.field);
            c.omega = (Math.random() > 0.5 ? 1 : -1) * 2.1;
            c.flipAxis = angle;
          } else if (imp.outcome === 'slide') c.vz = Math.max(c.vz, 60);
        }

        // 反应 1：油膜 + 火星 = 闪燃气爆（真实垂直气爆掀翻邻卡！）
        if (imp.trigOilFire && !c._oilDetonated) {
          c._oilDetonated = true;
          this._detonateOil(c.x, c.y, angle, c, ev.boosted ? 1.18 : 1.0);
        }

        // 反应 2：水洼 + 静电 = 湿面感电连环电弧
        if (imp.trigWaterVolt) {
          this._triggerVoltChain(c, angle, ev.comboMult * (ev.boosted ? 1.25 : 1.0));
        }

        // 反应 5：铁皮 + 撞击 = 重震连环
        if (imp.trigIronImpact) {
          const shockDmg = sDef.id === 'ur_xiangyu' ? 42 : 26;
          this._triggerIronShockwave(c.x, c.y, 102, shockDmg, 13, c, '重震');
        }
      }

      // 留场二段接力弹射（铁撞连弹）
      for (const rel of ev.relayHits) {
        this.shotStats.relayTriggered = true;
        this._recordSynergy('iron_impact');
        this.triggerHitStop(0.058);
        this.triggerSpeedLines('#ffba49', 1.06, 0.42);
        const from = rel.from, to = rel.to;
        this._fireShotSfxOnce('iron_impact', '咚!! 连弹!!', to.x, to.y, 'iron', { priority: 5 });
        const ang = Math.atan2(to.x - from.x, -(to.y - from.y));
        const d = dist(from.x, from.y, to.x, to.y) || 1;
        this.trails.push({ x1: from.x, y1: from.y, x2: to.x, y2: to.y, color: '#78f5a3', width: 8, age: 0, life: 0.42 });
        from.vx = ((to.x - from.x) / d) * 340; from.vy = ((to.y - from.y) / d) * 340;
        from.vz = 150; from.spin = 11;
        this.spawnRing(to.x, to.y, 96, '#78f5a3', 4.5, 0.34);
        this.spawnSprite(4, to.x, to.y, 135, 0.34);
        this.spawnDust(to.x, to.y, '#8affbc', 18, 200);
        to.curls = to.curls.map((v) => clamp(v + 20, 0, 36));
        this.applyDamage(to, rel.dmg, ang, '二段接力', true);
        from.removed = true;
      }

      // 原版漫画风大标题反馈（紧扣 4 大清晰反应与高光时刻！）
      const fc = this.shotStats.flippedCount;
      if (fc >= 2) {
        this.triggerHitStop(0.064);
        this.triggerSpeedLines('#ffd85c', 1.12, 0.42);
      }
      const synList = this.shotStats.synergiesTriggered;
      const headLabel = this.shotStats.interruptedIntent ? '破招打断！'
        : this.shotStats.synergyIds.includes('oil_fire') ? '火炸油膜！'
        : ev.boosted ? '爆气炸拍！'
        : this.shotStats.relayTriggered ? '二段连弹！'
        : this.shotStats.synergyIds.includes('water_volt') ? '雷导水洼！'
        : this.shotStats.synergyIds.includes('iron_impact') ? '铁撞连弹！'
        : fc >= 3 ? `一拍 ${fc} 翻！`
        : ev.sweet && fc > 0 ? '巧劲斩翻！'
        : fc === 2 ? '双翻！'
        : fc === 1 ? '翻面！'
        : ev.sweet ? '巧劲命中！'
        : this.shotStats.priedCount > 0 ? '撬出风口'
        : '';

      if (headLabel) {
        const subParts = [];
        if (synList.length) subParts.push(synList.slice(0, 2).join(' · '));
        if (ev.sweet) subParts.push(`巧劲 ×${ev.sweetMult.toFixed(2)}`);
        subParts.push(`总伤 ${this.shotStats.totalDamage}`);
        this.headline = {
          text: headLabel,
          sub: subParts.join(' · '),
          gold: fc > 0 || ev.sweet || ev.boosted || this.shotStats.interruptedIntent,
          danger: false,
          age: 0,
          life: 0.88
        };
      }

      return ev;
    }

    _launchCard(c, strength, axisAngle, flipped) {
      if (c.flipped) return;
      c.flipped = !!flipped;
      c.flipAxis = axisAngle;
      c.vz = clamp(240 + strength * 170, 220, 520) / Math.sqrt(c.mat.mass);
      const flightTime = (2 * c.vz) / GRAVITY;
      c.omega = (flipped ? PI * 1.08 : 1.6) / Math.max(0.22, flightTime);
      c.roll = 0;

      if (flipped) {
        this.shotStats.flippedCount++;
        host.V4SFX.flip(this.shotStats.flippedCount);
        this.spawnDust(c.x, c.y, '#ffe178', 14, 175);
        this.spawnSprite(1, c.x, c.y, 108, 0.28);

        // #9 提前翻掉阵眼卡 → 破招打断！
        const hadIntent = !!c.intent;
        if (hadIntent) {
          c.intent = null;
          this.shotStats.interruptedIntent = true;
          this.triggerHitStop(0.072);
          this.triggerSpeedLines('#5ff5e6', 1.22, 0.44);
          this._fireShotSfxOnce('interrupt', '破招!!', c.x, c.y, 'cyan', { scale: 1.1, priority: 8 });
          host.V4SFX.interrupt();
          host.V4SFX.vibrate([24, 34, 30]);
          this.spawnFlash('#7eeada', 0.34, 0.28);
          this.spawnRing(c.x, c.y, 134, '#7eeada', 5.2, 0.38);
          this.spawnDust(c.x, c.y, '#7eeada', 24, 235);
          this.spawnText(c.x, c.y - 38, '破招打断！', '#7eeada', 19);
        }

        if (this.shotStats.flippedCount >= 2) {
          this.triggerHitStop(0.064);
          this.triggerSpeedLines('#ffd85c', 1.12, 0.42);
        }

        // 绝杀清桌最后一张目标卡 → 最强顿帧 + 赤红速度线 + 巨幅「炸翻全场!!」
        const remainLiveTargets = this.cards.filter((t) => !t.flipped && !t.removed && !t.isPlayerRelay).length;
        if (remainLiveTargets === 0) {
          this.triggerHitStop(0.085);
          this.triggerSpeedLines('#ff4b2b', 1.38, 0.46);
          this._fireShotSfxOnce('table_clear', '炸翻全场!!', 0, -14, 'red', { scale: 1.18, life: 0.94, priority: 10 });
          this.shake = Math.max(this.shake, 12.5);
          this.spawnFlash('#ff7638', 0.42, 0.34);
        }

        const ctx = this._shotCtx;
        const sDef = ctx?.sDef || this.shotStats.usedCard?.def;
        const isFire = normSchool(sDef?.school) === 'fire' || !!ctx?.modPhys?.igniteOil;
        const hasGourd = ctx?.hasRelic?.('jade_gourd');
        const hasIronBeads = ctx?.hasRelic?.('iron_beads');
        const modWakeMult = ctx?.modPhys?.wakeMult || 1.0;

        // 街区法宝：铁念珠（翻掉厚卡或阵眼卡触发全场重震波）
        if (hasIronBeads && (c.mat.id === 'thick' || hadIntent)) {
          this._triggerIronShockwave(c.x, c.y, 152, 32, 10, c, '铁念珠');
        }

        const wakeRadius = (isFire ? 118 : 92) * (hasGourd ? 1.28 : 1.0);
        const multiBoost = hasGourd && this.shotStats.flippedCount >= 2 ? 1 + 0.18 * (this.shotStats.flippedCount - 1) : 1.0;
        const gourdDmgMult = (hasGourd ? 1.35 : 1.0) * multiBoost * modWakeMult;

        if (isFire) {
          this.spawnSprite(0, c.x, c.y, wakeRadius * 1.6, 0.34);
          this.spawnDust(c.x, c.y, '#ff7d47', 16, 210);
        }
        for (const other of this.cards) {
          if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
          const d = dist(c.x, c.y, other.x, other.y);
          if (d < wakeRadius) {
            const gap = bestGapEdge(other, this.cards, this.hasRidges).lift;
            const wakePower = (1 - d / wakeRadius) * (isFire ? 1.45 : 0.95);
            other.curls = other.curls.map((v) => clamp(v + 12 * wakePower, 0, 36));
            const nx = (other.x - c.x) / (d || 1), ny = (other.y - c.y) / (d || 1);
            other.vx += (nx * 130 * wakePower) / other.mat.mass;
            other.vy += (ny * 130 * wakePower) / other.mat.mass;
            other.vz = Math.max(other.vz, 110 * wakePower);

            const wakeDmg = Math.round((isFire ? 54 : 24) * wakePower * (1 + gap / 22) * gourdDmgMult);
            if (wakeDmg >= 8) {
              this.applyDamage(other, wakeDmg, Math.atan2(nx, -ny), isFire ? '爆燃' : '尾流', true);
            }
            // 火系尾流碰到带油卡/油膜直接引爆火炸油膜！
            if (isFire && (other.oil || inOilSpot(other.x, other.y, this.oilSpots)) && !other._oilDetonated && !other.flipped) {
              other._oilDetonated = true;
              this._detonateOil(other.x, other.y, Math.atan2(nx, -ny), other, 0.92);
            }
          }
        }
      }
    }

    // #9 对手阵眼预告倒计时推进 & 招式真实发动
    advanceEnemyIntent() {
      const events = [];
      let triggered = false;
      const liveTargets = this.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
      const intentCards = liveTargets.filter((c) => c.intent);

      for (const anchor of intentCards) {
        anchor.intent.turns -= 1;
        if (anchor.intent.turns > 0) {
          host.V4SFX.telegraphWarn();
          this.spawnRing(anchor.x, anchor.y, 76, '#ff4938', 3.4, 0.36);
          this.spawnText(
            anchor.x,
            anchor.y - 34,
            anchor.intent.turns === 1 ? '下拍发动！' : `蓄势 ${anchor.intent.turns} 拍`,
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

        // 倒计时归零：真实发动招式！
        triggered = true;
        const move = anchor.intent.move;
        host.V4SFX.telegraphWarn();
        host.V4SFX.vibrate([30, 40, 30]);
        this.shake = Math.max(this.shake, 7.5);
        this.spawnFlash('#ff422e', 0.28, 0.32);
        this.spawnRing(anchor.x, anchor.y, 148, '#ff4938', 5.2, 0.44);
        this.spawnDust(anchor.x, anchor.y, '#ff6452', 20, 180);

        if (move === 'press') {
          // 压平全场翘角
          for (const t of liveTargets) {
            t.curls = t.curls.map((v) => Math.max(0, v - 12));
            this.spawnRing(t.x, t.y, 44, '#ff7866', 2.4, 0.28);
          }
          this.spawnText(anchor.x, anchor.y - 32, '压平全场翘角', '#ff8c7a', 15);
        } else if (move === 'armor') {
          // 加固最硬两张卡血量
          const hardest = liveTargets
            .slice()
            .sort((a, b) => (b.maxHp - a.maxHp) || (b.hp - a.hp))
            .slice(0, 2);
          for (const t of hardest) {
            t.hp += 35;
            t.maxHp = Math.max(t.maxHp, t.hp);
            t.displayHp = t.hp;
            this.spawnRing(t.x, t.y, 54, '#ffca44', 3.4, 0.34);
            this.spawnText(t.x, t.y - 26, '+35 加固', '#ffdf78', 14);
          }
        } else if (move === 'wet') {
          // 泼水增膜
          for (const t of liveTargets) {
            t.wet = true;
            this.spawnDust(t.x, t.y, '#7ee8ff', 8, 120);
          }
          if (this.puddles.length < 3) {
            this.puddles.push({ x: anchor.x, y: anchor.y, rx: 72, ry: 52, rot: (Math.random() - 0.5) * 0.5 });
          }
          this.spawnText(anchor.x, anchor.y - 32, '泼水增膜！', '#7ee8ff', 15);
        } else if (move === 'oil') {
          // 泼油覆膜
          const oilTargets = liveTargets
            .slice()
            .sort((a, b) => dist(a.x, a.y, anchor.x, anchor.y) - dist(b.x, b.y, anchor.x, anchor.y))
            .slice(0, 2);
          for (const t of oilTargets) {
            t.oil = true;
            this.spawnDust(t.x, t.y, '#d68aff', 10, 120);
          }
          if (this.oilSpots.length < 3) {
            this.oilSpots.push({ x: anchor.x, y: anchor.y, rx: 58, ry: 42, rot: (Math.random() - 0.5) * 0.6 });
          }
          this.spawnText(anchor.x, anchor.y - 32, '泼洒油膜！', '#e1a8ff', 15);
        } else if (move === 'wind') {
          // 阵风偏移阵型
          for (const t of liveTargets) {
            const ang = Math.atan2(t.y, t.x) + 0.35;
            const r = clamp(Math.hypot(t.x, t.y) + 12, 18, LID_RADIUS - 42);
            t.x = Math.cos(ang) * r;
            t.y = Math.sin(ang) * r;
            t.angle += 0.32;
          }
          this.spawnText(anchor.x, anchor.y - 32, '阵风移阵！', '#7eeada', 15);
        }

        this.headline = {
          text: `${anchor.intent.name}！`,
          sub: anchor.intent.desc,
          gold: false,
          danger: true,
          age: 0,
          life: 0.96
        };

        // 阵眼未破则进入下一轮蓄势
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

    step(dt) {
      const cdt = Math.min(0.033, dt);

      // 漫画打击顿帧（Hit-stop）：暂停物理位移推进，保留高频屏幕震颤、闪光、速度线与拟声词弹入
      if (this.hitStop > 0) {
        this.hitStop = Math.max(0, this.hitStop - cdt);
        if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 4);
        if (this.flash) {
          this.flash.age += cdt * 0.45;
          if (this.flash.age >= this.flash.life) this.flash = null;
        }
        if (this.speedLines) {
          this.speedLines.age += cdt * 0.35;
          if (this.speedLines.age >= this.speedLines.life) this.speedLines = null;
        }
        for (let i = this.mangaSfx.length - 1; i >= 0; i--) {
          const ms = this.mangaSfx[i];
          ms.age += cdt * 0.55;
          if (ms.age >= ms.life) this.mangaSfx.splice(i, 1);
        }
        return;
      }

      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 24);
      for (const c of this.cards) {
        if (c.displayHp > c.hp) c.displayHp = Math.max(c.hp, c.displayHp - cdt * Math.max(90, (c.displayHp - c.hp) * 6));
        if (c._curlingTrail > 0) c._curlingTrail = Math.max(0, c._curlingTrail - cdt);
      }
      if (this.strikeAnim) { this.strikeAnim.age += cdt; if (this.strikeAnim.age >= this.strikeAnim.life) this.strikeAnim = null; }
      if (this.mythGhost) { this.mythGhost.age += cdt; if (this.mythGhost.age >= this.mythGhost.life) this.mythGhost = null; }
      if (this.headline) { this.headline.age += cdt; if (this.headline.age >= this.headline.life) this.headline = null; }
      if (this.comboBadge) { this.comboBadge.age += cdt; if (this.comboBadge.age >= this.comboBadge.life) this.comboBadge = null; }
      if (this.flash) { this.flash.age += cdt; if (this.flash.age >= this.flash.life) this.flash = null; }
      if (this.speedLines) { this.speedLines.age += cdt; if (this.speedLines.age >= this.speedLines.life) this.speedLines = null; }

      for (let i = this.mangaSfx.length - 1; i >= 0; i--) {
        const ms = this.mangaSfx[i];
        ms.age += cdt;
        if (ms.age >= ms.life) this.mangaSfx.splice(i, 1);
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
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i]; f.age += cdt; f.y -= 28 * cdt;
        if (f.age >= f.life) this.floatTexts.splice(i, 1);
      }

      if (!this.simulating) return;
      this.simTime += cdt;

      const ctx = this._shotCtx;
      const hasMarbleJar = ctx?.hasRelic?.('marble_jar');
      const hasMagnet = ctx?.hasRelic?.('old_magnet');
      const modBounceMult = ctx?.modPhys?.bounceMult || 1.0;
      const modCollMult = ctx?.modPhys?.collisionMult || 1.0;

      const subSteps = 3, h = cdt / subSteps;
      let anyMoving = false;
      for (let s = 0; s < subSteps; s++) {
        const live = this.cards.filter((c) => !c.removed);
        for (const c of live) {
          const prevX = c.x, prevY = c.y;
          const inAir = c.z > 0.5 || c.vz > 0;
          const onWet = c.wet || inPuddle(c.x, c.y, this.puddles);
          const onOil = c.oil || inOilSpot(c.x, c.y, this.oilSpots);
          let drag = inAir ? 1.5 : c.mat.friction;
          if (!inAir) {
            if (c._curlingBoost && (onWet || c.mat.id === 'film')) drag *= 0.22;
            else if (onWet) drag *= 0.36;
            if (onOil) drag *= 0.45;
          }
          const damp = Math.exp(-drag * h);

          c.vx *= damp; c.vy *= damp; c.spin *= Math.exp(-(inAir ? 1.8 : 6.2) * h);
          c.x += c.vx * h; c.y += c.vy * h; c.angle += c.spin * h;

          // 冰壶弹珠高速滑行拖尾光带
          if (s === 0 && c._curlingTrail > 0 && Math.hypot(c.vx, c.vy) > 95) {
            this.trails.push({ x1: prevX, y1: prevY, x2: c.x, y2: c.y, color: '#6df5ff', width: 10, age: 0, life: 0.22 });
          }

          if (inAir) {
            c.vz -= GRAVITY * h; c.z += c.vz * h; c.roll += c.omega * h;
            if (c.z <= 0 && c.vz < 0) {
              c.z = 0;
              if (!c.flipped && Math.abs(c.vz) > 120) {
                c.vz = -c.vz * 0.24; c.vx *= 0.58; c.vy *= 0.58;
                host.V4SFX.clack(c.mat.id === 'thick', 0.35);
              } else {
                c.vz = 0; c.omega = 0; c.roll = c.flipped ? PI : 0;
                if (c.flipped) { c.vx *= 0.35; c.vy *= 0.35; }
                const rLift = terrainRidgeLift(c.x, c.y, this.hasRidges);
                if (!c.flipped && rLift > 4) c.curls[0] = clamp(c.curls[0] + rLift * 0.6, 0, 36);
              }
            }
          } else {
            c.roll = lerp(c.roll, c.flipped ? PI : 0, 0.28);
          }

          const r = Math.hypot(c.x, c.y), maxR = LID_RADIUS - c.w * 0.48;
          if (r > maxR) {
            const nx = c.x / r, ny = c.y / r;
            c.x = nx * maxR; c.y = ny * maxR;
            const vn = c.vx * nx + c.vy * ny;
            if (vn > 0) {
              const baseBounce = normSchool(c.def.school) === 'iron' ? 1.12 : 0.72;
              const bounce = Math.min(1.38, baseBounce * modBounceMult);
              c.vx -= (1 + bounce) * vn * nx; c.vy -= (1 + bounce) * vn * ny;
              c.spin += (ny * c.vx - nx * c.vy) * 0.015;
              if (vn > 72) {
                host.V4SFX.clack(true, clamp(vn / 240, 0.3, 0.85));
                this.spawnDust(c.x + nx * 16, c.y + ny * 16, c._curlingBoost ? '#6df5ff' : '#ffd27a', 8, 105);
                c.curls = c.curls.map((v) => clamp(v + vn * 0.075, 0, 36));
                if (!c.flipped && !c.isPlayerRelay) {
                  const bankMult =
                    (normSchool(this.shotStats?.usedCard?.def?.school) === 'iron' ? 1.38 : 1) *
                    (hasMarbleJar ? 1.55 : 1) *
                    (c._curlingBoost ? 1.4 : 1);
                  const bankDmg = Math.round(vn * 0.22 * bankMult);
                  this.applyDamage(c, bankDmg, Math.atan2(-nx, ny), c._curlingBoost ? '滑撞井沿' : '撞沿', true);
                }
              }
            }
          }
          if (Math.hypot(c.vx, c.vy) > 22 || c.z > 0.6 || Math.abs(c.vz) > 20) anyMoving = true;
        }

        for (let i = 0; i < live.length; i++) {
          const a = live[i]; if (a.flipped) continue;
          for (let j = i + 1; j < live.length; j++) {
            const b = live[j]; if (b.flipped || Math.abs(a.z - b.z) > 22) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), minD = (a.w + b.w) * 0.48;
            if (d < minD && d > 0.01) {
              const nx = dx / d, ny = dy / d, rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (Math.abs(rel) < 25 && a.stackZ !== b.stackZ) continue;
              if (rel < -18) {
                const impactSpd = -rel, invA = 1 / a.mat.mass, invB = 1 / b.mat.mass;
                const boost =
                  (normSchool(this.shotStats?.usedCard?.def?.school) === 'iron' ? 1.35 : 1.0) *
                  modCollMult *
                  (hasMarbleJar ? 1.55 : 1.0) *
                  (hasMagnet ? 1.25 : 1.0) *
                  ((a._curlingBoost || b._curlingBoost) ? 1.4 : 1.0);
                const jImp = (-(1 + Math.min(1.1, 0.72 * modBounceMult)) * rel * Math.min(1.85, boost)) / (invA + invB);
                a.vx -= jImp * invA * nx; a.vy -= jImp * invA * ny;
                b.vx += jImp * invB * nx; b.vy += jImp * invB * ny;
                a.spin -= 1.8; b.spin += 1.8;
                const sep = (minD - d) * 0.35;
                a.x -= nx * sep * (invA / (invA + invB)); a.y -= ny * sep * (invA / (invA + invB));
                b.x += nx * sep * (invB / (invA + invB)); b.y += ny * sep * (invB / (invA + invB));

                if (impactSpd > 65) {
                  this.shotStats.collisions++;
                  const midX = (a.x + b.x) * 0.5, midY = (a.y + b.y) * 0.5;
                  const heavyCollision = a.mat.id === 'thick' || b.mat.id === 'thick' || ctx?.school === 'iron';
                  host.V4SFX.clack(heavyCollision, clamp(impactSpd / 250, 0.3, 0.85));
                  this.spawnDust(midX, midY, (a._curlingBoost || b._curlingBoost) ? '#7eeada' : '#fff0b3', 10, 145);

                  for (const [target, other] of [[a, b], [b, a]]) {
                    if (target.isPlayerRelay || target.flipped) continue;
                    target.curls = target.curls.map((v) => clamp(v + impactSpd * 0.085, 0, 36));
                    const hitDmg = Math.round(impactSpd * 0.24 * Math.sqrt(other.mat.mass) * boost);
                    const tag = (a._curlingBoost || b._curlingBoost) ? '滑撞' : heavyCollision ? '重撞' : '撞击';
                    const killed = this.applyDamage(target, hitDmg, Math.atan2(nx, -ny), tag, true);
                    if (!killed) target.vz = Math.max(target.vz, 95);
                  }

                  // 高速撞击碰到油膜 → 摩擦火星引爆火炸油膜！
                  const oilTouch = a.oil || b.oil || inOilSpot(midX, midY, this.oilSpots);
                  if (oilTouch && impactSpd > 110 && !a._oilDetonated && !b._oilDetonated) {
                    a._oilDetonated = true;
                    b._oilDetonated = true;
                    this._detonateOil(midX, midY, Math.atan2(nx, -ny), null, 0.95);
                  }

                  // 厚卡 / 铁系高速碰撞 → 触发铁撞连弹震波
                  if (heavyCollision && impactSpd > 100 && this._shockDepth < 1) {
                    this._triggerIronShockwave(midX, midY, 88, 22, 10, null, '连弹');
                  }
                }
              }
            }
          }
        }
      }

      if ((!anyMoving && this.simTime > 0.48) || this.simTime > 1.55) {
        this.simulating = false;
        for (const c of this.cards) {
          c.vx = 0; c.vy = 0; c.vz = 0; c.z = 0; c.spin = 0; c.omega = 0;
          c._curlingBoost = false;
          if (c.flipped) c.removed = true;
        }
        if (this.autoAdvanceIntent && this.cards.some((c) => !c.flipped && !c.removed && !c.isPlayerRelay)) {
          this.advanceEnemyIntent();
        }
        if (this.shotStats) {
          this.shotStats.progressPct = this.getProgressPct();
        }
        if (this.callbacks.onShotSettled) this.callbacks.onShotSettled(this.shotStats);
      }
    }

    draw(now = (typeof performance !== 'undefined' ? performance.now() : Date.now())) {
      const g = this.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.floor) g.drawImage(this.floor, 0, 0);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      g.save();
      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.translate(this.cx + sx, this.cy + sy);

      // 1. 井盖上的浅水洼（通透清澈，保留 board.webp 质感）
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
        // 微弱水波反光
        const rip = 0.72 + 0.14 * Math.sin(now * 0.0032 + p.x);
        g.beginPath();
        g.ellipse(-p.rx * 0.15, -p.ry * 0.12, p.rx * 0.42 * rip, p.ry * 0.26 * rip, -0.2, 0, TAU);
        g.strokeStyle = 'rgba(215, 252, 255, 0.22)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }

      // 2. 井盖上的暗虹反光油膜（#6/#20 Systems That Collide）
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

        // 暗虹煤油反光层（随光线缓慢流动）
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

      if (this.preview && this.preview.valid && !this.simulating) {
        this._drawAimField(g, this.preview, now);
      }

      // 滑行/接力拖尾光带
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

      const visible = this.cards.filter((c) => !c.removed).slice().sort((a, b) => {
        if (Math.abs(a.z - b.z) > 2) return a.z - b.z;
        return a.stackZ - b.stackZ;
      });
      const impactMap = new Map();
      if (this.preview && this.preview.valid) {
        for (const imp of this.preview.impacts) impactMap.set(imp.card, imp);
      }
      const litRelays = new Set();
      if (this.preview && this.preview.relayHits.length && !this.simulating) {
        for (const rel of this.preview.relayHits) litRelays.add(rel.from);
      }

      // 瞄准阶段：感电联动 / 油膜气爆范围预警（克制且直观，多点命中时仅标核心 2 个爆点防视觉杂乱）
      if (this.preview && this.preview.valid && !this.simulating) {
        const pulse = 0.55 + 0.45 * Math.sin(now * 0.01);
        const oilPreviewImpacts = this.preview.impacts
          .filter((imp) => imp.trigOilFire)
          .slice()
          .sort((a, b) => b.damage - a.damage)
          .slice(0, 2);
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

      // 借力虚线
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

      // 沉浸式开局教程指引底座（脉冲双环金靶与拉弓手势，guide===null 时 0 开销）
      if (this.tutorialGuide && !this.simulating) {
        this._drawTutorialGuideBase(g, now);
      }

      // 瞄准准星与原版真实手掌！
      if (this.preview && this.preview.valid && !this.simulating) {
        this._drawAimStriker(g, this.preview, now);
      }

      // 沉浸式开局教程指引漫画标牌（悬浮在手掌与准星之上确保清晰可读）
      if (this.tutorialGuide && !this.simulating) {
        this._drawTutorialGuideLabel(g, now);
      }

      // 出拍瞬间的手掌与卡飞掠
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

      // 闪燃气爆冲天火柱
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

      // 原版 effects.webp 炫酷屏风特效精灵
      const eff = host.V4Cards.images.effects;
      if (eff) {
        const cw = eff.width / 3, ch = eff.height / 3;
        for (const f of this.fxSprites) {
          const u = clamp(f.age / f.life, 0, 1);
          const sz = f.size * (0.45 + 0.7 * easeOut(u * 1.6));
          g.save();
          g.globalCompositeOperation = 'screen';
          g.globalAlpha = (1 - u) * 0.92;
          g.translate(f.x, f.y);
          g.rotate(f.rot + u * 0.6);
          g.drawImage(eff, cw * (f.index % 3) + 8, ch * Math.floor(f.index / 3) + 8, cw - 16, ch - 16, -sz * 0.5, -sz * 0.5, sz, sz);
          g.restore();
        }
      }

      // 湿面感电连环电弧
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

      if (this.mythGhost) this._drawMythGhost(g, this.mythGhost);
      if (this.comboBadge) this._drawComboBadge(g, this.comboBadge);
      if (this.headline) this._drawHeadline(g, this.headline);
      if (this.mangaSfx.length) this._drawMangaSfx(g, now);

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

      // 巧劲金闪 / 爆气金浪 / 破招青闪 / 气爆火闪（全屏柔和光晕，绝不刺眼）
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

      // 少年 JUMP 跨页打击张力：顶层全屏放射状漫画集中速度线（仅沿井盖与视口四周内射，绝不遮挡核心卡面）
      if (this.speedLines) {
        this._drawSpeedLines(g, now);
      }
    }

    _drawHand(g, type, x, y, angle, back = 0) {
      const hand = getHandSprite(type);
      if (!hand) return;
      const w = [104, 110, 108][type], h = w * 2;
      const ax = [0.53, 0.49, 0.16][type], ay = [0.03, 0.055, 0.042][type];
      const wrist = angle + [0.075, -0.045, 0.025][type] + (type === 2 ? back * 0.65 : 0);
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

      const cosR = Math.cos(c.roll), sinR = Math.sin(c.roll), showBack = cosR < 0;
      const perspective = 1 + c.z / 290 + c.stackZ * 0.035;

      // 1. 真实 2.5D 翘边深影
      g.save();
      const shadowDx = 2.5 + c.z * 0.22 + gapInfo.info.nx * totalLift * 0.28;
      const shadowDy = 4 + c.z * 0.34 + gapInfo.info.ny * totalLift * 0.28 + c.stackZ * 3.5;
      g.translate(c.x + shadowDx, c.y + shadowDy);
      g.rotate(c.angle);
      g.scale(perspective * 0.98, perspective * Math.max(0.24, Math.abs(cosR)));
      g.fillStyle = `rgba(3, 8, 22, ${clamp(0.58 - c.z / 320 + totalLift * 0.008, 0.14, 0.74)})`;
      g.beginPath();
      g.roundRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h, 4);
      g.fill();
      g.restore();

      // 2. 卡体 2.5D 透视本体
      g.save();
      g.translate(c.x, c.y - c.z * 0.85 - c.stackZ * 2.5 - totalLift * 0.16);
      if (c.z > 1 || Math.abs(c.roll) > 0.05) {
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
      if (!showBack && c.z < 2 && thickness > 1) {
        g.fillStyle = '#c49844';
        g.beginPath();
        g.roundRect(-c.w * 0.5, -c.h * 0.5 + thickness, c.w, c.h, 4);
        g.fill();
      }

      // 留场卡接力点亮炫光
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

      // 原版同款炫光瞄准描边（金=斩翻，青=撬/滑，暗=压平）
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

      const tex = host.V4Cards.renderCardTexture(c.def, { peelStage: c.peelStage, stars: c.stars, back: showBack, showAnomaly: true, modId: c.modId });
      g.drawImage(tex, -c.w * 0.5, -c.h * 0.5, c.w, c.h);

      if (!showBack && c.mat.id === 'film') {
        g.fillStyle = '#c3faff45';
        g.beginPath();
        g.moveTo(-c.w * 0.49, 0); g.lineTo(c.w * 0.18, -c.h * 0.49);
        g.lineTo(c.w * 0.48, -c.h * 0.49); g.lineTo(-c.w * 0.49, c.h * 0.24);
        g.closePath(); g.fill();
      }

      // 带油膜卡片：卡面暗虹反光薄膜 + 右下小油滴角标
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

      // #9 对手红框倒计时预告阵眼（严格复刻原版 3.0 红框 + 菱形 `!` + 剩余拍数！）
      if (!showBack && !c.flipped && !c.isPlayerRelay && c.intent && c.z < 3) {
        const urgent = c.intent.turns <= 1;
        const speed = urgent ? 0.015 : 0.008;
        const glow = 0.65 + 0.35 * Math.sin(now * speed + c.uid);
        g.save();
        g.shadowColor = '#ff321b';
        g.shadowBlur = (urgent ? 18 : 13) * glow;
        g.strokeStyle = urgent ? '#ff5944' : '#ff4938';
        g.lineWidth = urgent ? 3.6 : 3.1;
        g.beginPath();
        g.roundRect(-c.w * 0.5 - 3, -c.h * 0.5 - 3, c.w + 6, c.h + 6, 4.5);
        g.stroke();

        // 左上角原版朱红菱形 `!`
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

        // 紧贴菱形右侧的紧凑倒计时牌（剩余拍数）
        const pillText = `${c.intent.turns}拍`;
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

      // 精简 3 材质角标：纸卡清爽无角标，仅厚卡（厚）与膜卡（膜）显示精致角标
      if (!showBack && !c.isPlayerRelay && c.mat.id !== 'thin' && c.mat.tag && c.z < 2) {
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
        g.fillStyle = relayLit ? '#ffd260' : '#14afab';
        g.strokeStyle = '#10141c'; g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(-22, 6, 44, 17, 3); g.fill(); g.stroke();
        g.font = `900 10.5px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = relayLit ? '#4e1c00' : '#fff9db';
        g.fillText(relayLit ? '接力！' : '借力', 0, 15);
      }
      g.restore();

      // 3. 精致克制的肉鸽血条（贴合原版深藏青金属美感！）
      if (!c.flipped && !c.isPlayerRelay && c.z < 4) {
        const bw = c.w * 0.96, bh = 7;
        const bx = c.x - bw * 0.5, by = c.y + c.h * 0.5 + 3 - c.stackZ * 2;
        const hpRatio = clamp(c.hp / c.maxHp, 0, 1);
        const dispRatio = clamp(c.displayHp / c.maxHp, 0, 1);

        g.save();
        g.fillStyle = '#0d1421';
        g.beginPath(); g.roundRect(bx, by, bw, bh, 3); g.fill();
        g.strokeStyle = c.intent ? '#ff5c4a88' : '#ffffff2a'; g.lineWidth = 0.85; g.stroke();

        if (dispRatio > hpRatio) {
          g.fillStyle = '#fff2c2';
          g.beginPath(); g.roundRect(bx + 1, by + 1, Math.max(0, (bw - 2) * dispRatio), bh - 2, 2); g.fill();
        }
        const barCol = hpRatio < 0.35 ? '#ff5c42' : c.mat.color;
        g.fillStyle = barCol;
        g.beginPath(); g.roundRect(bx + 1, by + 1, Math.max(0, (bw - 2) * hpRatio), bh - 2, 2); g.fill();

        if (previewImpact && !this.simulating && previewImpact.damage > 0) {
          const afterRatio = clamp(Math.max(0, c.hp - previewImpact.damage) / c.maxHp, 0, 1);
          const flash = 0.52 + 0.48 * Math.abs(Math.sin(now * 0.011));
          g.fillStyle = previewImpact.willFlip ? `rgba(255,244,142,${flash})` : `rgba(255,86,58,${flash})`;
          g.beginPath(); g.roundRect(bx + 1 + (bw - 2) * afterRatio, by + 1, Math.max(2, (bw - 2) * (hpRatio - afterRatio)), bh - 2, 1.5); g.fill();
        }
        g.restore();
      }

      // 4. 纤细进风微光弧线（只在翘起足够高时浮现，高级不突兀）
      if (!c.flipped && !c.isPlayerRelay && c.z < 2 && maxLift >= 9) {
        const e = gapInfo.info;
        const pulse = 0.58 + 0.42 * Math.sin(now * 0.008 + c.uid);
        const col = maxLift >= 14 ? '#ffdf6b' : '#73f0e5';
        g.save();
        g.translate(e.wx, e.wy);
        g.rotate(Math.atan2(e.ny, e.nx));
        g.strokeStyle = col;
        g.globalAlpha = 0.75 * pulse;
        g.lineWidth = maxLift >= 14 ? 2.6 : 1.8;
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

      // 5. 原版同款左上圆形预演角标（对勾斩翻 / 破 / 撬 / 压；遇阵眼卡时错开到左侧中部，绝不遮挡红菱形 `!`）
      if (previewImpact && !this.simulating) {
        const col = previewImpact.willInterrupt ? '#7eeada' : previewImpact.willFlip ? '#ffd53c' : previewImpact.outcome === 'press' ? '#95a3b5' : '#73eeff';
        const badgeY = c.intent ? c.y - c.h * 0.5 + 25 : c.y - c.h * 0.5 + 4;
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
      const { anchor, angle, style, rx, ry, offset, sweet, boosted } = pv;
      const col = sweet ? '#8affbc' : boosted ? '#ffcf48' : STYLES[style].color;
      g.save();
      g.translate(anchor.x, anchor.y);
      g.rotate(angle);
      if (sweet || boosted) {
        g.shadowColor = col;
        g.shadowBlur = sweet ? 14 : 10;
      }
      g.setLineDash([8, 5]); g.lineDashOffset = -now * 0.028;
      g.beginPath();
      if (style === 'cup') g.arc(0, -offset * 0.4, rx, 0, TAU);
      else if (style === 'knuckle') g.arc(0, 0, rx * 1.1, 0, TAU);
      else g.roundRect(-rx, -ry * 1.4, rx * 2, ry * 1.45, 16);
      g.strokeStyle = col; g.lineWidth = sweet || boosted ? 2.8 : 2.4; g.stroke();
      g.fillStyle = col + (sweet ? '2a' : '22'); g.fill();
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
      const { anchor, pull, dir, angle, style, sDef, sStage, sStars, sweet, boosted, modObj } = pv;
      const col = sweet ? '#70ffb7' : boosted ? '#ffcf48' : STYLES[style].color;
      const len = Math.min(dist(anchor.x, anchor.y, pull.x, pull.y), 120);

      // 准星（进入巧劲窗立刻亮翡翠金光！）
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
        g.strokeText('巧劲!', 0, -29);
        g.fillStyle = '#8affbc';
        g.fillText('巧劲!', 0, -29);
      }
      g.restore();

      // 拉力引导线 + 真实实体卡 + 原版真实拍卡手掌！
      const hx = anchor.x - len * dir.x, hy = anchor.y - len * dir.y;
      g.save();
      g.globalAlpha = 0.92;
      const tex = host.V4Cards.renderCardTexture(sDef, { peelStage: sStage, stars: sStars, modId: modObj?.id || null });
      g.save();
      g.translate(hx, hy - 8);
      g.rotate(angle - 0.12);
      g.drawImage(tex, -22, -31, 44, 62);
      g.restore();
      if (len > 30) this._drawHand(g, STYLES[style].handIdx, hx, hy - 2, angle, 0);
      g.restore();
    }

    _drawMythGhost(g, ghost) {
      const u = clamp(ghost.age / ghost.life, 0, 1);
      const alpha = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
      const sheet = host.V4Cards.images[ghost.card.sheet];
      g.save();
      g.globalAlpha = alpha * 0.8;
      g.globalCompositeOperation = 'screen';
      g.translate(0, -16 - u * 26);
      g.scale(0.88 + u * 0.34, 0.88 + u * 0.34);
      if (sheet) {
        const cw = sheet.width / 3, ch = sheet.height / 3;
        g.beginPath(); g.arc(0, 0, 132, 0, TAU); g.clip();
        g.drawImage(sheet, (ghost.card.tile % 3) * cw, Math.floor(ghost.card.tile / 3) * ch, cw, ch, -138, -168, 276, 336);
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
      g.moveTo(-48, -15); g.lineTo(48, -15); g.lineTo(42, 15); g.lineTo(-54, 15);
      g.closePath();
      g.fill(); g.stroke();
      g.font = `1000 14px ${fonts}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 3.5; g.strokeStyle = '#140c10';
      const txt = `连招 ×${cb.mult.toFixed(cb.mult % 1 === 0 ? 0 : 1)}`;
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
      g.moveTo(-104, -15); g.lineTo(98, -18); g.lineTo(106, 14); g.lineTo(-98, 16); g.closePath(); g.fill();
      g.font = `1000 29px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.strokeStyle = '#140f12'; g.strokeText(hl.text, 0, 0);
      g.fillStyle = hl.danger ? '#ff7c68' : hl.gold ? '#ffde81' : '#fffce7'; g.fillText(hl.text, 0, -1);
      g.font = `1000 14.5px ${fonts}`; g.lineWidth = 4;
      g.strokeText(hl.sub, 0, 27); g.fillStyle = hl.danger ? '#ffd0c4' : '#ffe990'; g.fillText(hl.sub, 0, 27);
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

        // 1. 硬质实心漫画黑影偏移
        traceBurst(4.5, 5.5, 1.03);
        g.fillStyle = 'rgba(10, 6, 10, 0.90)';
        g.fill();

        // 2. 锯齿爆裂底星 + 粗黑漫画墨边
        traceBurst(0, 0, 1.0);
        g.fillStyle = ms.palette.burst;
        g.fill();
        g.lineJoin = 'round';
        g.lineWidth = 3.6;
        g.strokeStyle = ms.palette.ink;
        g.stroke();

        // 3. 内层炽亮闪星（拉出双层厚涂爆发感）
        traceBurst(0, 0, 0.68);
        g.fillStyle = ms.palette.spark;
        g.globalAlpha = clamp(fade, 0, 1) * 0.85;
        g.fill();
        g.globalAlpha = clamp(fade, 0, 1);

        // 4. 外围手绘黑金飞溅墨点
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

        // 5. 漫画拟声大字：硬黑偏移影 + lineWidth 6 粗墨边 + 厚涂渐变填色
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
      // 严格保底内圈半径，绝不遮挡井盖中心核心卡面
      const baseInnerR = clamp(152 - (intensity - 1.0) * 18 + u * 24, 134, 192);
      const microRot = Math.sin(now * 0.045) * 0.014;

      g.save();
      g.translate(this.cx, this.cy);
      g.rotate(microRot);

      // 边缘极浅墨金聚光晕（增强四周速度线对比，中心 100% 透明）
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

      // 硬质漫画黑影
      traceSkew(3, 3.5);
      g.fillStyle = 'rgba(10, 6, 10, 0.90)';
      g.fill();

      // 主体渐变与 2.5px 浓墨描边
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
        // 脉冲双环金靶（命中/靠近灌风点即变亮青绿！）
        for (const p of [p1, p2]) {
          const rr = 14 + p * 26;
          g.beginPath();
          g.arc(target.x, target.y, rr, 0, TAU);
          g.strokeStyle = `rgba(${ringRgba}, ${(1 - p) * 0.88})`;
          g.lineWidth = (lockedOn ? 3.2 : 2.6) * (1 - p * 0.45);
          g.stroke();
        }

        // 内靶实心墨边十字环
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

        // 靶心亮点
        g.beginPath();
        g.arc(target.x, target.y, 4.2, 0, TAU);
        g.fillStyle = col;
        g.fill();

        // 尚未拖拽时：绘制动态循环的虚线拉弓指示手势（从靶点向反方向拉开再指向靶点）
        if (!isDragging) {
          let pdx = target.nx || 0;
          let pdy = target.ny || 1;
          const pullMax = 76;
          // 确保拉弓手势终点完全落在井盖可视安全区内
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

          // 虚线拉弓轨迹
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

          // 指向靶点的漫画粗箭头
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

          // 虚拟按压指尖圆标（零 Emoji，矢量漫画触点）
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
        // Step 2 进入翡翠巧劲窗：在准星外围追加亮翡翠呼吸环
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
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '按住向后拉 · 拍这儿灌风！', {
            fillTop: '#fff3a8',
            fillBot: '#ffb833',
            textCol: '#1b0d06',
            fontSize: 12
          });
        } else if (lockedOn) {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '对！松手开拍！', {
            fillTop: '#b8ffea',
            fillBot: '#29d89c',
            textCol: '#07241a',
            fontSize: 12.5
          });
        } else if (ts.nearTarget) {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '继续向后拉蓄力！', {
            fillTop: '#fff0a6',
            fillBot: '#f5a830',
            textCol: '#1c0e06',
            fontSize: 12
          });
        } else {
          this._drawMangaCalloutTag(g, target.x, labelY + bob, '拖向后方蓄力 · 瞄金靶灌风', {
            fillTop: '#ffe9a6',
            fillBot: '#f09d30',
            textCol: '#1c0e06',
            fontSize: 11.5
          });
        }
      } else if (ts.step === 2) {
        if (ts.pv && ts.pv.valid && ts.pv.sweet) {
          const ax = ts.pv.anchor.x;
          const ay = ts.pv.anchor.y;
          const tagY = ay < -86 ? ay + 44 : ay - 54;
          this._drawMangaCalloutTag(g, ax, tagY + bob, '绿区巧劲 · 立刻松手！', {
            fillTop: '#c4ffe1',
            fillBot: '#28dc8a',
            textCol: '#062618',
            fontSize: 12.5
          });
        } else if (ts.pv && ts.pv.valid) {
          const ax = ts.pv.anchor.x;
          const ay = ts.pv.anchor.y;
          const tagY = ay < -86 ? ay + 44 : ay - 52;
          const band = ts.pv.sweetBand || SWEET_BAND_DEFAULT;
          const hint = ts.pv.power > band[1] ? '拉过头啦 · 略微收回进绿区！' : '继续慢拉 · 进入上方绿区巧劲！';
          this._drawMangaCalloutTag(g, ax, tagY, hint, {
            fillTop: '#fff0a8',
            fillBot: '#f5ad31',
            textCol: '#1c0e06',
            fontSize: 11.5
          });
        } else if (ts.target) {
          const labelY = ts.target.y < -82 ? ts.target.y + 38 : ts.target.y - 36;
          this._drawMangaCalloutTag(g, ts.target.x, labelY + bob, '拉进绿区巧劲窗 · 触发爆击！', {
            fillTop: '#c4ffe1',
            fillBot: '#34d48c',
            textCol: '#072418',
            fontSize: 11.5
          });
        }
      }
    }
  }

  host.V4Physics = {
    STYLES,
    LID_RADIUS,
    SWEET_BAND_DEFAULT,
    SWEET_BAND_WIDE,
    inPuddle,
    inOilSpot,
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
