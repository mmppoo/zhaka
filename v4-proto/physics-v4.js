/* 《这卡我炸定了》v4.0 原型 · 2.5D 全仿真物理 × 肉鸽血条融合引擎
 * 核心设计：
 * 1. 每张卡同时具备【真实物理状态】（四边翘角、叠压、井盖凸棱架空、覆膜吸附）和【肉鸽血条 HP】
 * 2. 血条归零 = 卡片失稳直接被掀飞翻面！物理翘角/凸棱/手法精准度直接决定肉鸽暴击倍率与破防！
 * 3. 越残血的卡在物理上也越松动越容易翘边；瞄准预览会在血条上直接闪烁“预计扣血段”与斩杀提示
 * 4. 60fps 实时 2.5D 刚体模拟：腾空翻滚、弹跳、卡撞卡跳伤、撞井沿扣血弹翻、爆燃/感电/借力接力
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  const LID_RADIUS = 168;
  const GRAVITY = 1950;

  const STYLES = {
    cup: {
      id: 'cup',
      name: '拱掌气拍',
      short: '风口暴击',
      color: '#ffd25a',
      tip: '拍在翘起边外侧半指灌风，触发最高 3.2× 风口暴击！拍卡正中反而压平减伤！'
    },
    slice: {
      id: 'slice',
      name: '侧手斜切',
      short: '破膜推撞',
      color: '#5be8db',
      tip: '破除覆膜卡真空减伤，把卡高速推上井盖凸棱架空，或撞击邻卡打出台球连伤！'
    },
    knuckle: {
      id: 'knuckle',
      name: '扣角撬点',
      short: '砸边破防',
      color: '#ff8254',
      tip: '专克贴平厚卡与叠堆！敲击卡边撬出超大翘角（+22°~32°），给下拍铺垫风口暴击！'
    },
    throw: {
      id: 'throw',
      name: '飞卡砸击',
      short: '重砸留场',
      color: '#88ff9c',
      tip: '把出战卡甩出去按体重硬砸撞散卡堆，且会留在桌上当垫脚石/二段接力！'
    }
  };

  function terrainRidgeLift(x, y, hasRidges = true) {
    if (!hasRidges) return 0;
    const r = Math.hypot(x, y);
    let lift = 0;
    if (r > 132) {
      lift = Math.max(lift, clamp((r - 132) / 26, 0, 1) * 14);
    }
    const d1 = Math.abs(r - 72);
    if (d1 < 8) lift = Math.max(lift, (1 - d1 / 8) * 6.5);
    const d2 = Math.abs(r - 116);
    if (d2 < 8) lift = Math.max(lift, (1 - d2 / 8) * 7.5);
    const ang = Math.atan2(y, x);
    const spoke = Math.abs(Math.sin(ang * 4));
    if (r > 24 && r < 140 && spoke < 0.09) {
      lift = Math.max(lift, (1 - spoke / 0.09) * 5.2);
    }
    return lift;
  }

  function inPuddle(x, y, puddles) {
    if (!puddles || !puddles.length) return false;
    for (const p of puddles) {
      const dx = (x - p.x) / p.rx;
      const dy = (y - p.y) / p.ry;
      if (dx * dx + dy * dy <= 1) return true;
    }
    return false;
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
    // 血条越残，卡在物理上也越松动
    const looseBonus = c.maxHp > 0 ? (1 - clamp(c.hp / c.maxHp, 0, 1)) * 6 : 0;
    lift += looseBonus;
    for (const other of allCards) {
      if (other === c || other.flipped || other.removed) continue;
      if (other.z > 6) continue;
      const dEdge = dist(edge.wx, edge.wy, other.x, other.y);
      const dCenter = dist(c.x, c.y, other.x, other.y);
      if (c.stackZ > other.stackZ && dEdge < other.w * 0.65 && dCenter > 10) {
        lift += 11;
      } else if (other.isPlayerRelay && dEdge < other.w * 0.72) {
        lift += 13;
      }
    }
    return clamp(lift, 0, 42);
  }

  function bestGapEdge(c, allCards, hasRidges = true) {
    let bestIdx = 0;
    let bestVal = -1;
    for (let i = 0; i < 4; i++) {
      const v = effectiveEdgeLift(c, i, allCards, hasRidges);
      if (v > bestVal) {
        bestVal = v;
        bestIdx = i;
      }
    }
    return { idx: bestIdx, lift: bestVal, info: cardEdgeInfo(c, bestIdx) };
  }

  function defaultHpForMat(matId) {
    if (matId === 'thin') return 42;
    if (matId === 'film') return 58;
    if (matId === 'thick') return 98;
    if (matId === 'iron') return 145;
    return 50;
  }

  function createBoardCard(spec, idx) {
    const def = host.V4Cards.CARD_MAP[spec.cardId] || host.V4Cards.CARDS[0];
    const mat = host.V4Cards.MATERIALS[spec.mat || def.mat];
    const w = spec.w || 58;
    const h = w * 1.4;
    const maxHp = spec.hp ?? defaultHpForMat(mat.id);
    return {
      uid: idx + 1,
      cardId: def.id,
      def,
      peelStage: spec.peelStage ?? 0,
      mat,
      maxHp,
      hp: maxHp,
      displayHp: maxHp, // 缓动血条动画
      x: spec.x,
      y: spec.y,
      z: 0,
      stackZ: spec.stackZ || 0,
      w,
      h,
      radius: w * 0.76,
      angle: spec.angle || 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      roll: 0,
      omega: 0,
      flipAxis: 0,
      curls: spec.curls ? spec.curls.slice() : [2, 2, 2, 2],
      wet: !!spec.wet,
      flipped: false,
      isPlayerRelay: !!spec.isPlayerRelay
    };
  }

  /* ============================================================
   * 核心解算：真实物理状态 × 肉鸽伤害公式
   * ============================================================ */
  function evaluateShot(world, aim, striker) {
    const { anchor, pull, style } = aim;
    const dx = anchor.x - pull.x;
    const dy = anchor.y - pull.y;
    const pullLen = Math.hypot(dx, dy);
    const valid = pullLen >= 16 && Math.hypot(anchor.x, anchor.y) <= LID_RADIUS + 18;
    const dir = pullLen > 0 ? { x: dx / pullLen, y: dy / pullLen } : { x: 0, y: -1 };
    const power = clamp(pullLen / 118, 0, 1);
    const angle = Math.atan2(dir.x, -dir.y);

    const sDef = striker?.def || host.V4Cards.CARDS[0];
    const sStage = striker?.peelStage ?? 0;
    const sMat = host.V4Cards.MATERIALS[sDef.mat];
    const school = sDef.school;
    // 出战卡肉鸽攻击基数（伪标卡剥壳后倍率暴涨！）
    const cardAtkMult = sDef.isFake
      ? [1.02, 1.35, 1.72, 2.45][sStage]
      : 1 + host.V4Cards.GRADE_MAP[sDef.grade].idx * 0.08;

    const impacts = [];
    const relayHits = [];

    if (!valid) {
      return { valid, anchor, pull, dir, power, angle, style, impacts, relayHits, striker, sDef, sStage };
    }

    const activeCards = world.cards.filter((c) => !c.flipped && !c.removed);
    const targetCards = activeCards.filter((c) => !c.isPlayerRelay);
    const relayCards = activeCards.filter((c) => c.isPlayerRelay);

    const reachScale = (0.64 + 0.36 * power) * (school === 'wind' ? 1.16 : 1) * (sDef.id === 'fake_erlang' && sStage >= 1 ? 1.2 : 1);
    const rx = (style === 'cup' ? 88 : style === 'slice' ? 42 : style === 'knuckle' ? 40 : 34) * reachScale;
    const ry = (style === 'cup' ? 88 : style === 'slice' ? 148 : style === 'knuckle' ? 46 : 164) * reachScale;
    const offset = style === 'slice' ? ry * 0.65 : style === 'throw' ? ry * 0.72 : style === 'cup' ? 16 : 8;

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
        if (score > bestEntryAlign) {
          bestEntryAlign = score;
          bestEntryEdge = ei;
          bestEntryLift = lift;
        }
      }

      const cardMaxGap = bestGapEdge(c, activeCards, world.hasRidges);
      const usedGap = style === 'cup' ? Math.max(bestEntryLift, cardMaxGap.lift * 0.86) : bestEntryLift;

      const onWet = c.wet || inPuddle(c.x, c.y, world.puddles);
      let suction = c.mat.suction;
      if (onWet) suction *= 1.15;
      if (style === 'slice') suction *= 0.15;
      if (school === 'volt' && onWet) suction *= 0.15;
      if ((sDef.id === 'fake_erlang' && sStage >= 2) || (sDef.id === 'fake_nuwa' && sStage >= 3)) suction = 0;

      // 叠压减伤：上层有人压着时，底层享减伤（要先拆上面或靠扣角撬松）
      const buriedCount = targetCards.filter((o) => o !== c && o.stackZ > c.stackZ && dist(o.x, o.y, c.x, c.y) < c.w * 0.72).length;
      const buryDef = 1 + buriedCount * 0.5;

      // 肉鸽伤害与物理冲量共同解算！
      let damage = 0;
      let critTag = '';
      let vx = 0;
      let vy = 0;
      let spin = 0;
      let curlDelta = [0, 0, 0, 0];
      let outcome = 'none';
      let reason = '';

      // 进风暴击倍率：每翘 10° 多 95% 伤害！
      const gapCritMult = 1 + (usedGap / 10) * 0.95;

      if (style === 'cup') {
        if (pressedOnBody && dCenter < c.w * 0.36) {
          // 拍正中压平：伤害极低 + 压平翘角
          damage = Math.round(12 * power * field * cardAtkMult);
          outcome = 'press';
          reason = '拍在正中压平了！改拍翘边外侧';
          curlDelta = [-7, -7, -7, -7];
        } else {
          const sweetRing = dCenter >= c.w * 0.42 && dCenter <= c.w * 1.48 ? 1.25 : 0.92;
          const schoolMult = school === 'wind' ? 1.28 : 1.0;
          const rawDmg = (26 + 34 * power) * field * gapCritMult * sweetRing * schoolMult * cardAtkMult;
          damage = Math.round(rawDmg / ((1 + suction * 1.35) * buryDef));

          const pushSpd = (85 + 150 * power) * field / c.mat.mass;
          vx = windVecX * pushSpd;
          vy = windVecY * pushSpd;
          spin = (side * 0.03) / c.mat.mass;
          curlDelta[bestEntryEdge] = clamp(11 * power * field * c.mat.curlEase, 3, 18);

          if (usedGap >= 14) critTag = `风口暴击 ${gapCritMult.toFixed(1)}×`;
          if (damage >= c.hp) {
            outcome = 'flip';
            reason = critTag ? `${critTag}！一掌斩翻` : '气垫掀翻';
          } else {
            outcome = 'pry';
            reason = c.mat.id === 'film' && suction > 0.5 ? '覆膜吸地减伤，换侧手斜切！' : '气浪吹翘边角';
          }
        }
      } else if (style === 'slice') {
        const filmMult = c.mat.id === 'film' ? 1.75 : 1.0;
        const schoolMult = school === 'impact' ? 1.25 : (school === 'volt' && onWet ? 1.4 : 1.0);
        const rawDmg = (22 + 28 * power) * field * (0.85 + (usedGap / 14) * 0.85) * filmMult * schoolMult * cardAtkMult;
        damage = Math.round(rawDmg / ((1 + suction * 0.3) * buryDef));

        const slipBoost = (c.mat.id === 'film' ? 1.78 : 1.0) * (onWet ? 1.48 : 1.0);
        const pushSpd = (230 + 275 * power) * field * slipBoost * (school === 'impact' ? 1.26 : 1) / Math.sqrt(c.mat.mass);
        vx = dir.x * pushSpd + side * 0.25 * dir.y;
        vy = dir.y * pushSpd - side * 0.25 * dir.x;
        spin = (2.8 + side * 0.04) / c.mat.mass;
        curlDelta[bestEntryEdge] = clamp(12 * power * field * c.mat.curlEase, 4, 20);

        if (c.mat.id === 'film') critTag = '破膜特攻!';
        outcome = damage >= c.hp ? 'flip' : 'slide';
        reason = outcome === 'flip' ? '风刃切穿斩翻！' : '高速推滑撞卡/借凸棱';
      } else if (style === 'knuckle') {
        const edgeHit = !pressedOnBody && dCenter <= c.w * 1.08;
        const leverMult = edgeHit ? 1.4 : 0.9;
        const schoolMult = school === 'heavy' ? 1.35 : 1.0;
        const oppEdge = (bestEntryEdge + 2) % 4;
        const pryAngle = clamp((18 + 16 * power) * field * leverMult * schoolMult * cardAtkMult * c.mat.curlEase / Math.sqrt(c.mat.mass), 9, 34);
        curlDelta[oppEdge] = pryAngle;
        curlDelta[bestEntryEdge] = pryAngle * 0.4;

        // 扣角无视叠压减伤，专砸硬卡破防造缝！
        const rawDmg = (24 + 28 * power) * field * leverMult * schoolMult * cardAtkMult * (0.9 + usedGap / 26);
        damage = Math.round(rawDmg / (1 + suction * 0.45));

        const pushSpd = (55 + 95 * power) * field / c.mat.mass;
        vx = windVecX * pushSpd;
        vy = windVecY * pushSpd;
        spin = (Math.random() - 0.5) * 1.6;

        critTag = `撬起 +${Math.round(pryAngle)}°`;
        outcome = damage >= c.hp ? 'flip' : 'pry';
        reason = outcome === 'flip' ? '重敲直接崩翻！' : `砸出大翘角 +${Math.round(pryAngle)}°！下拍拱掌暴击`;
      } else if (style === 'throw') {
        const throwMass = sMat.mass * (school === 'heavy' || school === 'impact' ? 1.35 : 1.0) * cardAtkMult;
        const directHit = Math.abs(side) < c.w * 0.72;
        const hitMult = directHit ? 1.38 : 0.78;
        const rawDmg = (28 + 36 * power) * field * hitMult * Math.sqrt(throwMass) * (0.9 + usedGap / 24);
        damage = Math.round(rawDmg / buryDef);

        const pushSpd = (210 + 285 * power) * field * Math.sqrt(throwMass) / c.mat.mass;
        vx = dir.x * pushSpd + (c.x - anchor.x) * 0.35;
        vy = dir.y * pushSpd + (c.y - anchor.y) * 0.35;
        spin = (side > 0 ? 1 : -1) * (3.2 + power * 2.5);
        const oppEdge = (bestEntryEdge + 2) % 4;
        curlDelta[bestEntryEdge] = clamp(16 * power * field, 6, 26);
        curlDelta[oppEdge] = clamp(12 * power * field, 4, 20);

        critTag = '实体重砸!';
        outcome = damage >= c.hp ? 'flip' : 'slide';
        reason = outcome === 'flip' ? '重卡砸翻 + 留场接力' : '砸散卡堆并留卡垫脚';
      }

      // 水洼感电联动
      if (school === 'volt' && onWet) {
        damage = Math.round(damage * 1.25);
        curlDelta = curlDelta.map((d) => Math.max(d, 16));
        critTag = '⚡ 感电破防';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }
      if (sDef.id === 'fake_wukong' && sStage >= 3) {
        damage = Math.round(damage * 1.85);
        critTag = '大圣真威!';
      }
      if (sDef.id === 'fake_nuwa' && sStage >= 1) {
        curlDelta = curlDelta.map((d) => Math.max(d, 10 + sStage * 5));
      }

      const willFlip = damage >= c.hp;
      if (willFlip) outcome = 'flip';

      impacts.push({
        card: c,
        field,
        usedGap,
        entryEdge: bestEntryEdge,
        damage,
        critTag,
        willFlip,
        vx,
        vy,
        spin,
        curlDelta,
        outcome,
        reason
      });
    }

    // 检查留场己方卡的二段借力弹射
    for (const rc of relayCards) {
      const rxp = rc.x - anchor.x;
      const ryp = rc.y - anchor.y;
      const forward = rxp * dir.x + ryp * dir.y;
      const side = ryp * dir.x - rxp * dir.y;
      const hitRelay = style === 'cup'
        ? dist(rc.x, rc.y, anchor.x, anchor.y) < rx * 1.15
        : (forward > -20 && forward < ry * 1.45 && Math.abs(side) < rx * 1.1);
      if (hitRelay && targetCards.length) {
        const nearest = targetCards.slice().sort((a, b) => dist(a.x, a.y, rc.x, rc.y) - dist(b.x, b.y, rc.x, rc.y))[0];
        relayHits.push({ from: rc, to: nearest, dmg: Math.round(68 * cardAtkMult) });
      }
    }

    return { valid, anchor, pull, dir, power, angle, style, rx, ry, offset, impacts, relayHits, striker, sDef, sStage };
  }

  /* ============================================================
   * 实时 2.5D 物理世界 + 肉鸽血条与跳字渲染
   * ============================================================ */
  class TableSim {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.cards = [];
      this.puddles = [];
      this.hasRidges = true;
      this.particles = [];
      this.rings = [];
      this.floatTexts = [];
      this.flyingStriker = null;
      this.mythGhost = null;
      this.simulating = false;
      this.simTime = 0;
      this.shake = 0;
      this.shotStats = null;
      this.preview = null;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.W = 390;
      this.H = 440;
      this.cx = 195;
      this.cy = 220;
      this.resize();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const cw = rect.width || 390;
      const ch = rect.height || 430;
      this.W = cw;
      this.H = ch;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.canvas.width = Math.round(cw * this.dpr);
      this.canvas.height = Math.round(ch * this.dpr);
      this.scale = Math.min(cw / 390, ch / 420);
      this.cx = cw * 0.5;
      this.cy = ch * 0.5;
    }

    screenToTable(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - this.cx) / this.scale,
        y: (clientY - rect.top - this.cy) / this.scale
      };
    }

    loadLevel(level) {
      this.cards = level.cards.map((spec, i) => createBoardCard(spec, i));
      this.puddles = (level.puddles || []).map((p) => ({ ...p }));
      this.hasRidges = level.hasRidges !== false;
      this.particles = [];
      this.rings = [];
      this.floatTexts = [];
      this.flyingStriker = null;
      this.mythGhost = null;
      this.simulating = false;
      this.preview = null;
    }

    spawnDust(x, y, color, count = 12, speed = 130) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU;
        const v = (0.3 + Math.random() * 0.9) * speed;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          r: 1.8 + Math.random() * 3.2,
          color,
          life: 0.28 + Math.random() * 0.34,
          age: 0
        });
      }
    }

    spawnRing(x, y, maxR, color, lineWidth = 3.5) {
      this.rings.push({ x, y, r: 8, maxR, color, lineWidth, age: 0, life: 0.36 });
    }

    spawnText(x, y, text, color = '#ffe585', size = 15) {
      this.floatTexts.push({ x, y, text, color, size, age: 0, life: 1.0 });
    }

    // 统一给卡片施加肉鸽伤害，血条归零即触发 2.5D 翻面腾空！
    applyDamage(c, amount, axisAngle, tag = '', isChain = false) {
      if (c.flipped || c.removed || c.isPlayerRelay || amount <= 0) return false;
      const dmg = Math.max(1, Math.round(amount));
      c.hp = Math.max(0, c.hp - dmg);
      if (this.shotStats) this.shotStats.totalDamage += dmg;

      const isBig = dmg >= 60 || !!tag;
      const dmgText = tag ? `${tag} -${dmg}` : `-${dmg}`;
      this.spawnText(
        c.x + (Math.random() - 0.5) * 14,
        c.y - 22 - (isChain ? 14 : 0),
        dmgText,
        c.hp === 0 ? '#ffe56e' : isBig ? '#ff9d5c' : '#ffffff',
        c.hp === 0 ? 17 : isBig ? 15 : 13
      );

      if (c.hp <= 0) {
        if (isChain && this.shotStats) this.shotStats.chainFlips++;
        this._launchCard(c, 1.3, axisAngle, true);
        return true;
      }
      return false;
    }

    executeShot(aim, striker) {
      const ev = evaluateShot(this, aim, striker);
      if (!ev.valid) return null;

      this.preview = null;
      this.simulating = true;
      this.simTime = 0;
      this.shotStats = {
        flippedCount: 0,
        priedCount: 0,
        collisions: 0,
        chainFlips: 0,
        totalDamage: 0,
        relayTriggered: false,
        triggeredMyth: false,
        usedCard: striker
      };

      const { anchor, dir, power, angle, style, sDef, sStage } = ev;
      const sch = host.V4Cards.SCHOOLS[sDef.school];

      host.V4SFX.slap(style, 0.75 + power * 0.55);
      host.V4SFX.vibrate(style === 'knuckle' ? 28 : 18);

      this.shake = style === 'knuckle' ? 7 : style === 'cup' ? 5.5 : 4;
      this.spawnRing(anchor.x, anchor.y, style === 'cup' ? ev.rx * 1.1 : 66, STYLES[style].color, 4);
      this.spawnDust(anchor.x, anchor.y, STYLES[style].color, 16, 150);

      if (style === 'throw') {
        const flyDist = clamp(120 + power * 120, 90, 220);
        const destX = clamp(anchor.x + dir.x * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const destY = clamp(anchor.y + dir.y * flyDist, -LID_RADIUS + 34, LID_RADIUS - 34);
        const existingRelays = this.cards.filter((c) => c.isPlayerRelay && !c.removed);
        if (existingRelays.length >= 2) existingRelays[0].removed = true;

        const relayCard = createBoardCard({
          cardId: sDef.id,
          peelStage: sStage,
          x: anchor.x - dir.x * 20,
          y: anchor.y - dir.y * 20,
          angle,
          w: 50,
          curls: [9, 6, 9, 6],
          isPlayerRelay: true
        }, 900 + Math.floor(Math.random() * 900));
        relayCard.vx = (destX - relayCard.x) * 3.9;
        relayCard.vy = (destY - relayCard.y) * 3.9;
        relayCard.vz = 155;
        relayCard.spin = 7.5;
        this.cards.push(relayCard);
      } else {
        this.flyingStriker = {
          card: sDef,
          peelStage: sStage,
          x: anchor.x - dir.x * 65,
          y: anchor.y - dir.y * 65,
          tx: anchor.x,
          ty: anchor.y,
          angle,
          style,
          age: 0,
          life: 0.24
        };
      }

      const bigFlip = ev.impacts.filter((x) => x.willFlip).length >= 2;
      if ((sDef.isFake && sStage >= 1) || sDef.grade === 'SSR' || (bigFlip && ['UR', 'SP', 'MR', 'SSR'].includes(sDef.grade))) {
        this.shotStats.triggeredMyth = true;
        this.mythGhost = {
          card: sDef,
          peelStage: Math.max(1, sStage),
          age: 0,
          life: 0.75,
          color: sch.color,
          title: sDef.isFake ? sDef.stages[sStage].title : sDef.name
        };
        if (sDef.isFake && sStage >= 2) host.V4SFX.reveal(sStage >= 3 ? 9 : 6);
      }

      for (const imp of ev.impacts) {
        const c = imp.card;
        for (let i = 0; i < 4; i++) {
          c.curls[i] = clamp(c.curls[i] + imp.curlDelta[i], 0, 36);
        }
        c.vx += imp.vx;
        c.vy += imp.vy;
        c.spin += imp.spin;

        const flipped = this.applyDamage(c, imp.damage, angle, imp.critTag, false);
        if (!flipped) {
          if (imp.outcome === 'press') {
            this.spawnText(c.x, c.y - 36, '压平减伤！改拍边缘', '#c4c7d0', 12);
          } else if (imp.outcome === 'pry') {
            this.shotStats.priedCount++;
            c.vz = Math.max(c.vz, 130 + 60 * imp.field);
            c.omega = (Math.random() > 0.5 ? 1 : -1) * 2.1;
            c.flipAxis = angle;
          } else if (imp.outcome === 'slide') {
            c.vz = Math.max(c.vz, 60);
          }
        }

        // 水洼感电联动：同水洼内所有卡同步吃感电伤害 + 集体震翘！
        if ((sDef.school === 'volt' || sDef.id === 'fake_nuwa') && (c.wet || inPuddle(c.x, c.y, this.puddles))) {
          for (const other of this.cards) {
            if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
            if (other.wet || inPuddle(other.x, other.y, this.puddles)) {
              other.curls = other.curls.map((v) => clamp(v + 16, 0, 34));
              other.vz = Math.max(other.vz, 125);
              this.spawnRing(other.x, other.y, 44, '#c78cff', 2.4);
              this.applyDamage(other, 24, angle, '⚡ 感电', true);
            }
          }
        }
      }

      // 己方留场卡二段借力弹射！
      for (const rel of ev.relayHits) {
        this.shotStats.relayTriggered = true;
        const from = rel.from;
        const to = rel.to;
        const ang = Math.atan2(to.x - from.x, -(to.y - from.y));
        const d = dist(from.x, from.y, to.x, to.y) || 1;
        from.vx = ((to.x - from.x) / d) * 340;
        from.vy = ((to.y - from.y) / d) * 340;
        from.vz = 150;
        from.spin = 11;
        this.spawnRing(from.x, from.y, 58, '#85ff9e', 3);
        to.curls = to.curls.map((v) => clamp(v + 18, 0, 36));
        this.applyDamage(to, rel.dmg, ang, '借力弹射!', true);
        from.removed = true;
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
        this.spawnRing(c.x, c.y, 58, '#ffd966', 2.8);

        // 真实尾流 + 爆燃流范围伤害连锁！
        const isEmber = this.shotStats.usedCard?.def?.school === 'ember';
        const wakeRadius = isEmber ? 118 : 92;
        if (isEmber) {
          this.spawnRing(c.x, c.y, wakeRadius, '#ff683b', 4);
          this.spawnDust(c.x, c.y, '#ff7d47', 18, 220);
        }
        for (const other of this.cards) {
          if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
          const d = dist(c.x, c.y, other.x, other.y);
          if (d < wakeRadius) {
            const gap = bestGapEdge(other, this.cards, this.hasRidges).lift;
            const wakePower = (1 - d / wakeRadius) * (isEmber ? 1.45 : 0.95);
            other.curls = other.curls.map((v) => clamp(v + 12 * wakePower, 0, 36));
            const nx = (other.x - c.x) / (d || 1);
            const ny = (other.y - c.y) / (d || 1);
            other.vx += (nx * 130 * wakePower) / other.mat.mass;
            other.vy += (ny * 130 * wakePower) / other.mat.mass;
            other.vz = Math.max(other.vz, 110 * wakePower);

            const wakeDmg = Math.round((isEmber ? 54 : 24) * wakePower * (1 + gap / 22));
            if (wakeDmg >= 8) {
              this.applyDamage(
                other,
                wakeDmg,
                Math.atan2(nx, -ny),
                isEmber ? '💥 爆燃' : '💨 尾流',
                true
              );
            }
          }
        }
      }
    }

    step(dt) {
      const clampedDt = Math.min(0.033, dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - clampedDt * 24);

      // 血条丝滑跟随动画
      for (const c of this.cards) {
        if (c.displayHp > c.hp) {
          c.displayHp = Math.max(c.hp, c.displayHp - clampedDt * Math.max(90, (c.displayHp - c.hp) * 6));
        }
      }

      if (this.flyingStriker) {
        this.flyingStriker.age += clampedDt;
        if (this.flyingStriker.age >= this.flyingStriker.life) this.flyingStriker = null;
      }
      if (this.mythGhost) {
        this.mythGhost.age += clampedDt;
        if (this.mythGhost.age >= this.mythGhost.life) this.mythGhost = null;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += clampedDt;
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        if (p.age >= p.life) this.particles.splice(i, 1);
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.age += clampedDt;
        r.r = lerp(8, r.maxR, 1 - Math.pow(1 - r.age / r.life, 3));
        if (r.age >= r.life) this.rings.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i];
        f.age += clampedDt;
        f.y -= 28 * clampedDt;
        if (f.age >= f.life) this.floatTexts.splice(i, 1);
      }

      if (!this.simulating) return;
      this.simTime += clampedDt;

      const subSteps = 3;
      const h = clampedDt / subSteps;
      let anyMoving = false;

      for (let s = 0; s < subSteps; s++) {
        const live = this.cards.filter((c) => !c.removed);
        for (const c of live) {
          const inAir = c.z > 0.5 || c.vz > 0;
          const onWet = c.wet || inPuddle(c.x, c.y, this.puddles);
          const drag = inAir ? 1.5 : c.mat.friction * (onWet ? 0.36 : 1.0);
          const damp = Math.exp(-drag * h);

          c.vx *= damp;
          c.vy *= damp;
          c.spin *= Math.exp(-(inAir ? 1.8 : 6.2) * h);
          c.x += c.vx * h;
          c.y += c.vy * h;
          c.angle += c.spin * h;

          if (inAir) {
            c.vz -= GRAVITY * h;
            c.z += c.vz * h;
            c.roll += c.omega * h;
            if (c.z <= 0 && c.vz < 0) {
              c.z = 0;
              if (!c.flipped && Math.abs(c.vz) > 120) {
                c.vz = -c.vz * 0.24;
                c.vx *= 0.58;
                c.vy *= 0.58;
                host.V4SFX.clack(c.mat.id === 'iron', 0.35);
              } else {
                c.vz = 0;
                c.omega = 0;
                c.roll = c.flipped ? PI : 0;
                if (c.flipped) {
                  c.vx *= 0.35;
                  c.vy *= 0.35;
                }
                const rLift = terrainRidgeLift(c.x, c.y, this.hasRidges);
                if (!c.flipped && rLift > 4) {
                  c.curls[0] = clamp(c.curls[0] + rLift * 0.6, 0, 36);
                }
              }
            }
          } else {
            const goalRoll = c.flipped ? PI : 0;
            c.roll = lerp(c.roll, goalRoll, 0.28);
          }

          // 撞井沿铸铁框反弹 + 撞墙肉鸽伤害！
          const r = Math.hypot(c.x, c.y);
          const maxR = LID_RADIUS - c.w * 0.48;
          if (r > maxR) {
            const nx = c.x / r;
            const ny = c.y / r;
            c.x = nx * maxR;
            c.y = ny * maxR;
            const vn = c.vx * nx + c.vy * ny;
            if (vn > 0) {
              const bounce = c.def.school === 'impact' ? 1.15 : 0.72;
              c.vx -= (1 + bounce) * vn * nx;
              c.vy -= (1 + bounce) * vn * ny;
              c.spin += (ny * c.vx - nx * c.vy) * 0.015;
              if (vn > 72) {
                host.V4SFX.clack(true, clamp(vn / 240, 0.3, 0.85));
                this.spawnDust(c.x + nx * 16, c.y + ny * 16, '#ffd27a', 6, 90);
                c.curls = c.curls.map((v) => clamp(v + vn * 0.075, 0, 36));
                if (!c.flipped && !c.isPlayerRelay) {
                  const bankDmg = Math.round(vn * 0.22 * (this.shotStats?.usedCard?.def?.school === 'impact' ? 1.4 : 1));
                  this.applyDamage(c, bankDmg, Math.atan2(-nx, ny), '撞沿!', true);
                }
              }
            }
          }

          if (Math.hypot(c.vx, c.vy) > 22 || c.z > 0.6 || Math.abs(c.vz) > 20) {
            anyMoving = true;
          }
        }

        // 卡撞卡台球物理 + 实时碰撞伤害！
        for (let i = 0; i < live.length; i++) {
          const a = live[i];
          if (a.flipped) continue;
          for (let j = i + 1; j < live.length; j++) {
            const b = live[j];
            if (b.flipped) continue;
            if (Math.abs(a.z - b.z) > 22) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = (a.w + b.w) * 0.48;
            if (d < minD && d > 0.01) {
              const nx = dx / d;
              const ny = dy / d;
              const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (Math.abs(rel) < 25 && a.stackZ !== b.stackZ) continue;

              if (rel < -18) {
                const impactSpd = -rel;
                const invA = 1 / a.mat.mass;
                const invB = 1 / b.mat.mass;
                const boost = this.shotStats?.usedCard?.def?.school === 'impact' ? 1.35 : 1.0;
                const jImp = (-(1 + 0.72) * rel * boost) / (invA + invB);

                a.vx -= jImp * invA * nx;
                a.vy -= jImp * invA * ny;
                b.vx += jImp * invB * nx;
                b.vy += jImp * invB * ny;
                a.spin -= 1.8;
                b.spin += 1.8;

                const sep = (minD - d) * 0.35;
                a.x -= nx * sep * (invA / (invA + invB));
                a.y -= ny * sep * (invA / (invA + invB));
                b.x += nx * sep * (invB / (invA + invB));
                b.y += ny * sep * (invB / (invA + invB));

                if (impactSpd > 65) {
                  this.shotStats.collisions++;
                  host.V4SFX.clack(a.mat.id === 'iron' || b.mat.id === 'iron', clamp(impactSpd / 250, 0.3, 0.85));
                  this.spawnDust((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#fff0b3', 7, 110);
                  for (const [target, other] of [[a, b], [b, a]]) {
                    if (target.isPlayerRelay || target.flipped) continue;
                    target.curls = target.curls.map((v) => clamp(v + impactSpd * 0.085, 0, 36));
                    const hitDmg = Math.round(impactSpd * 0.24 * Math.sqrt(other.mat.mass) * boost);
                    const killed = this.applyDamage(target, hitDmg, Math.atan2(nx, -ny), '💥 撞击', true);
                    if (!killed) target.vz = Math.max(target.vz, 95);
                  }
                }
              }
            }
          }
        }
      }

      if ((!anyMoving && this.simTime > 0.48) || this.simTime > 1.45) {
        this.simulating = false;
        for (const c of this.cards) {
          c.vx = 0; c.vy = 0; c.vz = 0; c.z = 0; c.spin = 0; c.omega = 0;
          if (c.flipped) c.removed = true;
        }
        if (this.callbacks.onShotSettled) {
          this.callbacks.onShotSettled(this.shotStats);
        }
      }
    }

    /* ============================================================
     * 2.5D 高质感渲染 + 肉鸽预估血条
     * ============================================================ */
    draw(now) {
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      const bg = host.V4Cards.images.board;
      if (bg) {
        const sc = Math.max(this.W / bg.width, this.H / bg.height);
        const bw = bg.width * sc;
        const bh = bg.height * sc;
        g.drawImage(bg, (this.W - bw) * 0.5, (this.H - bh) * 0.5, bw, bh);
      } else {
        g.fillStyle = '#2a241f';
        g.fillRect(0, 0, this.W, this.H);
      }

      const vig = g.createRadialGradient(this.cx, this.cy, 80 * this.scale, this.cx, this.cy, 250 * this.scale);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.75, 'rgba(18,12,10,0.22)');
      vig.addColorStop(1, 'rgba(12,8,8,0.68)');
      g.fillStyle = vig;
      g.fillRect(0, 0, this.W, this.H);

      g.save();
      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.translate(this.cx + sx, this.cy + sy);
      g.scale(this.scale, this.scale);

      this._drawManholeLid(g);

      for (const p of this.puddles) {
        g.save();
        g.translate(p.x, p.y);
        g.beginPath();
        g.ellipse(0, 0, p.rx, p.ry, p.rot || 0, 0, TAU);
        const pg = g.createRadialGradient(-p.rx * 0.25, -p.ry * 0.25, 4, 0, 0, p.rx);
        pg.addColorStop(0, 'rgba(165,245,255,0.44)');
        pg.addColorStop(0.7, 'rgba(65,180,220,0.34)');
        pg.addColorStop(1, 'rgba(40,120,175,0.16)');
        g.fillStyle = pg;
        g.fill();
        g.strokeStyle = 'rgba(195,250,255,0.52)';
        g.lineWidth = 1.6;
        g.stroke();
        const wave = Math.sin(now * 0.003) * 3;
        g.strokeStyle = 'rgba(255,255,255,0.35)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(-p.rx * 0.2, -p.ry * 0.15, 10 + wave, 0.2, 1.9);
        g.stroke();
        g.restore();
      }

      if (this.preview && this.preview.valid && !this.simulating) {
        this._drawAimField(g, this.preview, now);
      }

      const visible = this.cards.filter((c) => !c.removed).slice().sort((a, b) => {
        if (Math.abs(a.z - b.z) > 2) return a.z - b.z;
        return a.stackZ - b.stackZ;
      });
      const impactMap = new Map();
      if (this.preview && this.preview.valid) {
        for (const imp of this.preview.impacts) impactMap.set(imp.card, imp);
      }

      for (const c of visible) {
        this._drawCard25D(g, c, visible, now, impactMap.get(c));
      }

      if (this.preview && this.preview.relayHits.length && !this.simulating) {
        for (const rel of this.preview.relayHits) {
          g.save();
          g.strokeStyle = '#85ff9e';
          g.lineWidth = 2.6;
          g.setLineDash([6, 5]);
          g.lineDashOffset = -now * 0.03;
          g.beginPath();
          g.moveTo(rel.from.x, rel.from.y);
          g.lineTo(rel.to.x, rel.to.y);
          g.stroke();
          g.restore();
        }
      }

      if (this.preview && this.preview.valid && !this.simulating) {
        this._drawAimHandle(g, this.preview);
      }

      if (this.flyingStriker) {
        const fs = this.flyingStriker;
        const t = clamp(fs.age / fs.life, 0, 1);
        const k = 1 - Math.pow(1 - t, 3);
        const x = lerp(fs.x, fs.tx, k);
        const y = lerp(fs.y, fs.ty, k);
        g.save();
        g.globalAlpha = 1 - Math.max(0, (t - 0.55) / 0.45);
        g.translate(x, y);
        g.rotate(fs.angle);
        const tex = host.V4Cards.renderCardTexture(fs.card, { peelStage: fs.peelStage });
        g.drawImage(tex, -22, -31, 44, 62);
        g.restore();
      }

      for (const r of this.rings) {
        const a = 1 - r.age / r.life;
        g.save();
        g.globalAlpha = a * 0.85;
        g.strokeStyle = r.color;
        g.lineWidth = r.lineWidth * a + 0.8;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, TAU);
        g.stroke();
        g.restore();
      }
      for (const p of this.particles) {
        const a = 1 - p.age / p.life;
        g.save();
        g.globalAlpha = a;
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r * a, 0, TAU);
        g.fill();
        g.restore();
      }

      if (this.mythGhost) {
        this._drawMythGhost(g, this.mythGhost);
      }

      for (const f of this.floatTexts) {
        const a = 1 - Math.max(0, (f.age - 0.45) / (f.life - 0.45));
        g.save();
        g.globalAlpha = a;
        g.font = `900 ${f.size}px "PingFang SC","Microsoft YaHei",sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 4;
        g.strokeStyle = '#140c0a';
        g.strokeText(f.text, f.x, f.y);
        g.fillStyle = f.color;
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      g.restore();
    }

    _drawManholeLid(g) {
      g.save();
      g.beginPath();
      g.arc(0, 0, LID_RADIUS + 4, 0, TAU);
      g.fillStyle = 'rgba(18, 22, 30, 0.34)';
      g.fill();

      g.beginPath();
      g.arc(0, 0, LID_RADIUS, 0, TAU);
      g.lineWidth = 10;
      g.strokeStyle = 'rgba(130, 148, 170, 0.24)';
      g.stroke();

      g.beginPath();
      g.arc(0, 0, LID_RADIUS, 0, TAU);
      g.lineWidth = 2.5;
      g.strokeStyle = 'rgba(255, 220, 165, 0.34)';
      g.stroke();

      if (this.hasRidges) {
        g.strokeStyle = 'rgba(220, 232, 248, 0.16)';
        g.lineWidth = 4;
        [72, 116].forEach((rr) => {
          g.beginPath();
          g.arc(0, 0, rr, 0, TAU);
          g.stroke();
        });
        for (let k = 0; k < 8; k++) {
          const a = (k * PI) / 4;
          g.beginPath();
          g.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
          g.lineTo(Math.cos(a) * 140, Math.sin(a) * 140);
          g.stroke();
        }
      }
      g.restore();
    }

    _drawCard25D(g, c, allCards, now, previewImpact) {
      const gapInfo = bestGapEdge(c, allCards, this.hasRidges);
      const maxLift = gapInfo.lift;
      const flutter = c.z < 1 && maxLift >= 8 ? Math.sin(now * 0.008 + c.uid) * (maxLift * 0.05) : 0;
      const totalLift = maxLift + flutter;

      const cosR = Math.cos(c.roll);
      const sinR = Math.sin(c.roll);
      const showBack = cosR < 0;
      const perspective = 1 + c.z / 290 + c.stackZ * 0.035;

      // 1. 真实 2.5D 翘边阴影
      g.save();
      const shadowDx = 2.5 + c.z * 0.22 + gapInfo.info.nx * totalLift * 0.28;
      const shadowDy = 3.5 + c.z * 0.34 + gapInfo.info.ny * totalLift * 0.28 + c.stackZ * 3.5;
      g.translate(c.x + shadowDx, c.y + shadowDy);
      g.rotate(c.angle);
      g.scale(perspective * 0.98, perspective * Math.max(0.24, Math.abs(cosR)));
      g.fillStyle = `rgba(6, 8, 16, ${clamp(0.55 - c.z / 320 + totalLift * 0.008, 0.14, 0.72)})`;
      g.beginPath();
      g.roundRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h, 5);
      g.fill();
      g.restore();

      // 2. 卡体 2.5D 透视本体
      g.save();
      g.translate(c.x, c.y - c.z * 0.85 - c.stackZ * 2.5 - totalLift * 0.16);
      if (c.z > 1 || Math.abs(c.roll) > 0.05) {
        g.rotate(c.flipAxis);
        g.transform(1, 0, sinR * 0.12, Math.sign(cosR || 1) * Math.max(0.04, Math.abs(cosR)), 0, 0);
        g.rotate(c.angle - c.flipAxis);
      } else {
        g.rotate(c.angle);
        const skewX = (c.curls[1] - c.curls[3]) * 0.0038;
        const skewY = (c.curls[2] - c.curls[0]) * 0.0038;
        g.transform(1 - Math.abs(skewX) * 0.35, skewY, skewX, 1 - Math.abs(skewY) * 0.35, 0, 0);
      }
      g.scale(perspective, perspective);
      if (showBack) g.scale(-1, 1);

      const thickness = c.mat.id === 'iron' ? 4.2 : c.mat.id === 'thick' ? 3.2 : 1.2;
      if (!showBack && c.z < 2) {
        g.fillStyle = c.mat.id === 'iron' ? '#7a5a30' : '#d6cab0';
        g.beginPath();
        g.roundRect(-c.w * 0.5, -c.h * 0.5 + thickness, c.w, c.h, 4);
        g.fill();
      }

      if (previewImpact && !this.simulating) {
        const ringColor = previewImpact.willFlip
          ? '#ffd54a'
          : previewImpact.outcome === 'press'
          ? '#98a0b0'
          : '#5ef2e6';
        g.save();
        g.shadowColor = ringColor;
        g.shadowBlur = previewImpact.willFlip ? 16 : 9;
        g.strokeStyle = ringColor;
        g.lineWidth = previewImpact.willFlip ? 3.4 : 2.4;
        g.beginPath();
        g.roundRect(-c.w * 0.5 - 2.5, -c.h * 0.5 - 2.5, c.w + 5, c.h + 5, 6);
        g.stroke();
        g.restore();
      }

      const tex = host.V4Cards.renderCardTexture(c.def, {
        peelStage: c.peelStage,
        back: showBack,
        showAnomaly: true
      });
      g.drawImage(tex, -c.w * 0.5, -c.h * 0.5, c.w, c.h);

      if (!showBack && c.mat.id === 'film') {
        g.fillStyle = 'rgba(185, 252, 255, 0.28)';
        g.beginPath();
        g.moveTo(-c.w * 0.48, -c.h * 0.1);
        g.lineTo(c.w * 0.15, -c.h * 0.48);
        g.lineTo(c.w * 0.44, -c.h * 0.48);
        g.lineTo(-c.w * 0.48, c.h * 0.16);
        g.closePath();
        g.fill();
      }

      if (c.isPlayerRelay && !showBack) {
        g.fillStyle = '#18a359';
        g.beginPath();
        g.roundRect(-22, 6, 44, 16, 4);
        g.fill();
        g.font = '900 10px "PingFang SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#fffce8';
        g.fillText('垫脚接力', 0, 14.5);
      }
      g.restore();

      // 3. 肉鸽血条（稳固度 HP）+ 瞄准预估扣血闪烁段！
      if (!c.flipped && !c.isPlayerRelay && c.z < 5) {
        const bw = c.w + 4;
        const bh = 9;
        const bx = c.x - bw * 0.5;
        const by = c.y + c.h * 0.5 + 4 - c.stackZ * 2;
        const hpRatio = clamp(c.hp / c.maxHp, 0, 1);
        const dispRatio = clamp(c.displayHp / c.maxHp, 0, 1);

        g.save();
        // 血条底槽
        g.fillStyle = 'rgba(15, 11, 14, 0.88)';
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 4);
        g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.22)';
        g.lineWidth = 1;
        g.stroke();

        // 掉血白缓动条
        if (dispRatio > hpRatio) {
          g.fillStyle = '#fff4c2';
          g.beginPath();
          g.roundRect(bx + 1.5, by + 1.5, Math.max(0, (bw - 3) * dispRatio), bh - 3, 2.5);
          g.fill();
        }

        // 当前血条主体（按材质区分色调，更直观）
        const barColor = hpRatio < 0.35 ? '#ff5f4a' : c.mat.id === 'iron' ? '#f5b849' : c.mat.id === 'film' ? '#58e8df' : c.mat.id === 'thick' ? '#7acbff' : '#6de38b';
        g.fillStyle = barColor;
        g.beginPath();
        g.roundRect(bx + 1.5, by + 1.5, Math.max(0, (bw - 3) * hpRatio), bh - 3, 2.5);
        g.fill();

        // 瞄准预演：在血条上直接闪烁“预计扣除血段”！
        if (previewImpact && !this.simulating && previewImpact.damage > 0) {
          const afterHp = Math.max(0, c.hp - previewImpact.damage);
          const afterRatio = clamp(afterHp / c.maxHp, 0, 1);
          const flash = 0.48 + 0.52 * Math.abs(Math.sin(now * 0.01));
          const cutX = bx + 1.5 + (bw - 3) * afterRatio;
          const cutW = (bw - 3) * (hpRatio - afterRatio);
          g.fillStyle = previewImpact.willFlip ? `rgba(255, 244, 140, ${flash})` : `rgba(255, 92, 66, ${flash})`;
          g.beginPath();
          g.roundRect(cutX, by + 1.5, Math.max(2, cutW), bh - 3, 2);
          g.fill();
        }

        // 清晰小号血量数字
        g.font = '800 8.5px "PingFang SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 2.4;
        g.strokeStyle = '#0f0a0c';
        g.strokeText(`${Math.ceil(c.hp)}/${c.maxHp}`, c.x, by + bh * 0.5 + 0.4);
        g.fillStyle = '#fffdf2';
        g.fillText(`${Math.ceil(c.hp)}/${c.maxHp}`, c.x, by + bh * 0.5 + 0.4);
        g.restore();
      }

      // 4. 翘起边进风口指示（物理×肉鸽双核心提示）
      if (!c.flipped && !c.isPlayerRelay && c.z < 2 && maxLift >= 8) {
        const e = gapInfo.info;
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.008 + c.uid);
        const isBigGap = maxLift >= 16;
        const gapColor = isBigGap ? '#ffd95e' : '#6af0e2';
        g.save();
        g.translate(e.wx, e.wy);
        g.rotate(Math.atan2(e.ny, e.nx));
        g.strokeStyle = gapColor;
        g.globalAlpha = 0.75 * pulse;
        g.lineWidth = isBigGap ? 3.2 : 2.2;
        g.beginPath();
        g.moveTo(2, -14);
        g.quadraticCurveTo(6 + maxLift * 0.2, 0, 2, 14);
        g.stroke();
        const shift = (now * 0.025) % 8;
        g.globalAlpha = (isBigGap ? 0.95 : 0.7) * pulse;
        g.fillStyle = gapColor;
        g.beginPath();
        g.moveTo(10 - shift, 0);
        g.lineTo(17 - shift, -4.5);
        g.lineTo(17 - shift, 4.5);
        g.closePath();
        g.fill();
        g.restore();
      }

      // 5. 瞄准预演顶部标签（斩翻 -128 / 撬翘 -36 / 压平 -8）
      if (previewImpact && !this.simulating) {
        const badgeText = previewImpact.willFlip
          ? `斩翻 -${previewImpact.damage}`
          : previewImpact.outcome === 'press'
          ? `压平 -${previewImpact.damage}`
          : previewImpact.outcome === 'pry'
          ? `撬边 -${previewImpact.damage}`
          : `推撞 -${previewImpact.damage}`;
        const bgCol = previewImpact.willFlip ? '#f5b82e' : previewImpact.outcome === 'press' ? '#636a78' : '#2bc4ba';
        g.save();
        g.translate(c.x, c.y - c.h * 0.5 - 12);
        g.fillStyle = bgCol;
        g.beginPath();
        g.roundRect(-31, -10, 62, 19, 6);
        g.fill();
        g.lineWidth = 1.5;
        g.strokeStyle = '#141016';
        g.stroke();
        g.font = '900 10.5px "PingFang SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = previewImpact.outcome === 'press' ? '#eef0f5' : '#1b1108';
        g.fillText(badgeText, 0, 0);
        g.restore();
      }
    }

    _drawAimField(g, pv, now) {
      const { anchor, angle, style, rx, ry, offset } = pv;
      const col = STYLES[style].color;
      g.save();
      g.translate(anchor.x, anchor.y);
      g.rotate(angle);
      g.strokeStyle = col;
      g.fillStyle = col + '24';
      g.lineWidth = 2.2;
      g.setLineDash([7, 5]);
      g.lineDashOffset = -now * 0.032;
      g.beginPath();
      if (style === 'cup') {
        g.arc(0, -offset * 0.4, rx, 0, TAU);
      } else if (style === 'knuckle') {
        g.arc(0, 0, rx * 1.1, 0, TAU);
      } else {
        g.roundRect(-rx, -ry * 1.4, rx * 2, ry * 1.45, 16);
      }
      g.fill();
      g.stroke();

      g.setLineDash([]);
      g.globalAlpha = 0.85;
      g.fillStyle = col;
      const tipY = style === 'cup' ? -rx * 0.75 : style === 'knuckle' ? -24 : -ry * 1.25;
      g.beginPath();
      g.moveTo(0, tipY - 12);
      g.lineTo(-8, tipY + 2);
      g.lineTo(8, tipY + 2);
      g.closePath();
      g.fill();
      g.restore();
    }

    _drawAimHandle(g, pv) {
      const { anchor, pull, style, power } = pv;
      const col = STYLES[style].color;
      g.save();
      g.strokeStyle = 'rgba(15,12,18,0.65)';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(anchor.x, anchor.y);
      g.lineTo(pull.x, pull.y);
      g.stroke();

      g.strokeStyle = col;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(anchor.x, anchor.y);
      g.lineTo(pull.x, pull.y);
      g.stroke();

      g.translate(anchor.x, anchor.y);
      g.fillStyle = 'rgba(14,12,18,0.6)';
      g.beginPath();
      g.arc(0, 0, 12, 0, TAU);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 2.4;
      g.stroke();
      g.fillStyle = '#fffce6';
      g.beginPath();
      g.arc(0, 0, 3.5, 0, TAU);
      g.fill();
      g.restore();

      g.save();
      g.translate(pull.x, pull.y + 20);
      g.fillStyle = 'rgba(18,14,18,0.82)';
      g.beginPath();
      g.roundRect(-36, -10, 72, 20, 8);
      g.fill();
      g.font = '800 11px "PingFang SC","Microsoft YaHei",sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = col;
      g.fillText(`${STYLES[style].name.slice(0, 2)} ${Math.round(power * 100)}%`, 0, 0.5);
      g.restore();
    }

    _drawMythGhost(g, ghost) {
      const u = clamp(ghost.age / ghost.life, 0, 1);
      const alpha = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
      const scale = 0.85 + u * 0.35;
      const sheet = host.V4Cards.images[ghost.card.sheet];
      g.save();
      g.globalAlpha = alpha * 0.72;
      g.globalCompositeOperation = 'screen';
      g.translate(0, -18 - u * 24);
      g.scale(scale, scale);
      if (sheet) {
        const cw = sheet.width / 3;
        const ch = sheet.height / 3;
        const tx = (ghost.card.tile % 3) * cw;
        const ty = Math.floor(ghost.card.tile / 3) * ch;
        g.beginPath();
        g.arc(0, 0, 128, 0, TAU);
        g.clip();
        g.drawImage(sheet, tx, ty, cw, ch, -135, -165, 270, 330);
      }
      g.restore();

      g.save();
      g.globalAlpha = alpha;
      g.font = '900 22px "PingFang SC","Microsoft YaHei",sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 6;
      g.strokeStyle = '#1d0d06';
      g.strokeText(`✦ ${ghost.title} 显威 ✦`, 0, -126 - u * 12);
      g.fillStyle = '#ffe994';
      g.fillText(`✦ ${ghost.title} 显威 ✦`, 0, -126 - u * 12);
      g.restore();
    }
  }

  host.V4Physics = {
    STYLES,
    LID_RADIUS,
    evaluateShot,
    bestGapEdge,
    terrainRidgeLift,
    TableSim
  };
})(globalThis);
