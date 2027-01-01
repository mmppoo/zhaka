/* 《这卡我炸定了》v4.0 · 2.5D 真物理 × 肉鸽血条引擎（继承原版 3.0 顶配视觉表现）
 * 视觉全面回归原版水准：
 * - 100% 满屏 board.webp 实景，绝不叠加丑陋 CAD 辅助圆线
 * - 接入原版 hands.webp 真实拍卡手掌与 effects.webp 冲击特效精灵图 + 漫画风命中大字
 * - 保留完整 v4.0 2.5D 真物理（四边翘角阴影、进风微光、叠压、外沿凸棱借力、水洼感电）与精致肉鸽血条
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

  const STYLES = {
    cup:     { id: 'cup',     name: '拱掌', short: '灌风', color: '#ffd36a', handIdx: 0, tip: '拍在翘边外侧，高压灌风触发暴击' },
    slice:   { id: 'slice',   name: '斜切', short: '破膜', color: '#5be1dd', handIdx: 2, tip: '贴地风刃破覆膜，高速推滑连撞' },
    knuckle: { id: 'knuckle', name: '扣角', short: '撬边', color: '#ff7b45', handIdx: 1, tip: '单点砸边，把贴平厚卡撬起大翘角' },
    throw:   { id: 'throw',   name: '飞卡', short: '留场', color: '#83f5a5', handIdx: 2, tip: '甩出实卡砸散叠堆，并留场借力' }
  };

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
    return matId === 'thin' ? 42 : matId === 'film' ? 58 : matId === 'thick' ? 98 : 145;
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
      flipped: false,
      isPlayerRelay: !!spec.isPlayerRelay
    };
  }

  function evaluateShot(world, aim, striker) {
    const { anchor, pull, style } = aim;
    const dx = anchor.x - pull.x;
    const dy = anchor.y - pull.y;
    const pullLen = Math.hypot(dx, dy);
    const valid = pullLen >= 16 && Math.hypot(anchor.x, anchor.y) <= LID_RADIUS + 16;
    const dir = pullLen > 0 ? { x: dx / pullLen, y: dy / pullLen } : { x: 0, y: -1 };
    const power = clamp(pullLen / 116, 0, 1);
    const angle = Math.atan2(dir.x, -dir.y);

    const sDef = striker?.def || host.V4Cards.CARDS[0];
    const sStage = striker?.peelStage ?? 0;
    const sMat = host.V4Cards.MATERIALS[sDef.mat];
    const school = sDef.school;
    const cardAtkMult = sDef.isFake
      ? [1.02, 1.38, 1.76, 2.5][sStage]
      : 1 + host.V4Cards.GRADE_MAP[sDef.grade].idx * 0.08;

    const impacts = [];
    const relayHits = [];
    if (!valid) return { valid, anchor, pull, dir, power, angle, style, impacts, relayHits, striker, sDef, sStage };

    const activeCards = world.cards.filter((c) => !c.flipped && !c.removed);
    const targetCards = activeCards.filter((c) => !c.isPlayerRelay);
    const relayCards = activeCards.filter((c) => c.isPlayerRelay);

    const reachScale = (0.65 + 0.35 * power) * (school === 'wind' ? 1.16 : 1) * (sDef.id === 'fake_erlang' && sStage >= 1 ? 1.2 : 1);
    const rx = (style === 'cup' ? 88 : style === 'slice' ? 43 : style === 'knuckle' ? 41 : 35) * reachScale;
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
        if (score > bestEntryAlign) { bestEntryAlign = score; bestEntryEdge = ei; bestEntryLift = lift; }
      }

      const cardMaxGap = bestGapEdge(c, activeCards, world.hasRidges);
      const usedGap = style === 'cup' ? Math.max(bestEntryLift, cardMaxGap.lift * 0.86) : bestEntryLift;

      const onWet = c.wet || inPuddle(c.x, c.y, world.puddles);
      let suction = c.mat.suction;
      if (onWet) suction *= 1.15;
      if (style === 'slice') suction *= 0.15;
      if (school === 'volt' && onWet) suction *= 0.15;
      if ((sDef.id === 'fake_erlang' && sStage >= 2) || (sDef.id === 'fake_nuwa' && sStage >= 3)) suction = 0;

      const buriedCount = targetCards.filter((o) => o !== c && o.stackZ > c.stackZ && dist(o.x, o.y, c.x, c.y) < c.w * 0.72).length;
      const buryDef = 1 + buriedCount * 0.5;

      let damage = 0, critTag = '', vx = 0, vy = 0, spin = 0;
      let curlDelta = [0, 0, 0, 0], outcome = 'none', reason = '';
      const gapCritMult = 1 + (usedGap / 10) * 0.95;

      if (style === 'cup') {
        if (pressedOnBody && dCenter < c.w * 0.36) {
          damage = Math.round(12 * power * field * cardAtkMult);
          outcome = 'press';
          reason = '正中压平减伤，改拍翘边外侧';
          curlDelta = [-7, -7, -7, -7];
        } else {
          const sweetRing = dCenter >= c.w * 0.42 && dCenter <= c.w * 1.48 ? 1.25 : 0.92;
          const schoolMult = school === 'wind' ? 1.28 : 1.0;
          damage = Math.round(((26 + 34 * power) * field * gapCritMult * sweetRing * schoolMult * cardAtkMult) / ((1 + suction * 1.35) * buryDef));
          const pushSpd = (85 + 150 * power) * field / c.mat.mass;
          vx = windVecX * pushSpd; vy = windVecY * pushSpd; spin = (side * 0.03) / c.mat.mass;
          curlDelta[bestEntryEdge] = clamp(11 * power * field * c.mat.curlEase, 3, 18);
          if (usedGap >= 14) critTag = `风口 ${gapCritMult.toFixed(1)}×`;
          outcome = damage >= c.hp ? 'flip' : 'pry';
          reason = outcome === 'flip' ? (critTag ? `${critTag} 斩翻` : '气垫掀翻') : (c.mat.id === 'film' && suction > 0.5 ? '覆膜吸地，换斜切' : '吹翘边角');
        }
      } else if (style === 'slice') {
        const filmMult = c.mat.id === 'film' ? 1.75 : 1.0;
        const schoolMult = school === 'impact' ? 1.25 : (school === 'volt' && onWet ? 1.4 : 1.0);
        damage = Math.round(((22 + 28 * power) * field * (0.85 + (usedGap / 14) * 0.85) * filmMult * schoolMult * cardAtkMult) / ((1 + suction * 0.3) * buryDef));
        const slipBoost = (c.mat.id === 'film' ? 1.78 : 1.0) * (onWet ? 1.48 : 1.0);
        const pushSpd = (230 + 275 * power) * field * slipBoost * (school === 'impact' ? 1.26 : 1) / Math.sqrt(c.mat.mass);
        vx = dir.x * pushSpd + side * 0.25 * dir.y; vy = dir.y * pushSpd - side * 0.25 * dir.x;
        spin = (2.8 + side * 0.04) / c.mat.mass;
        curlDelta[bestEntryEdge] = clamp(12 * power * field * c.mat.curlEase, 4, 20);
        if (c.mat.id === 'film') critTag = '破膜';
        outcome = damage >= c.hp ? 'flip' : 'slide';
        reason = outcome === 'flip' ? '风刃切翻' : '高速推滑撞卡';
      } else if (style === 'knuckle') {
        const edgeHit = !pressedOnBody && dCenter <= c.w * 1.08;
        const leverMult = edgeHit ? 1.4 : 0.9;
        const schoolMult = school === 'heavy' ? 1.35 : 1.0;
        const oppEdge = (bestEntryEdge + 2) % 4;
        const pryAngle = clamp((18 + 16 * power) * field * leverMult * schoolMult * cardAtkMult * c.mat.curlEase / Math.sqrt(c.mat.mass), 9, 34);
        curlDelta[oppEdge] = pryAngle; curlDelta[bestEntryEdge] = pryAngle * 0.4;
        damage = Math.round(((24 + 28 * power) * field * leverMult * schoolMult * cardAtkMult * (0.9 + usedGap / 26)) / (1 + suction * 0.45));
        const pushSpd = (55 + 95 * power) * field / c.mat.mass;
        vx = windVecX * pushSpd; vy = windVecY * pushSpd; spin = (Math.random() - 0.5) * 1.6;
        critTag = `撬 +${Math.round(pryAngle)}°`;
        outcome = damage >= c.hp ? 'flip' : 'pry';
        reason = outcome === 'flip' ? '重敲崩翻' : `撬翘 +${Math.round(pryAngle)}°`;
      } else {
        const throwMass = sMat.mass * (school === 'heavy' || school === 'impact' ? 1.35 : 1.0) * cardAtkMult;
        const directHit = Math.abs(side) < c.w * 0.72;
        damage = Math.round(((28 + 36 * power) * field * (directHit ? 1.38 : 0.78) * Math.sqrt(throwMass) * (0.9 + usedGap / 24)) / buryDef);
        const pushSpd = (210 + 285 * power) * field * Math.sqrt(throwMass) / c.mat.mass;
        vx = dir.x * pushSpd + (c.x - anchor.x) * 0.35; vy = dir.y * pushSpd + (c.y - anchor.y) * 0.35;
        spin = (side > 0 ? 1 : -1) * (3.2 + power * 2.5);
        const oppEdge = (bestEntryEdge + 2) % 4;
        curlDelta[bestEntryEdge] = clamp(16 * power * field, 6, 26); curlDelta[oppEdge] = clamp(12 * power * field, 4, 20);
        critTag = '砸击';
        outcome = damage >= c.hp ? 'flip' : 'slide';
        reason = outcome === 'flip' ? '砸翻并留场' : '砸散并留场垫脚';
      }

      if (school === 'volt' && onWet) {
        damage = Math.round(damage * 1.25);
        curlDelta = curlDelta.map((d) => Math.max(d, 16));
        critTag = '感电';
        if (outcome === 'none' || outcome === 'press') outcome = 'pry';
      }
      if (sDef.id === 'fake_wukong' && sStage >= 3) {
        damage = Math.round(damage * 1.85);
        critTag = '大圣真威';
      }
      if (sDef.id === 'fake_nuwa' && sStage >= 1) {
        curlDelta = curlDelta.map((d) => Math.max(d, 10 + sStage * 5));
      }

      const willFlip = damage >= c.hp;
      if (willFlip) outcome = 'flip';

      impacts.push({ card: c, field, usedGap, entryEdge: bestEntryEdge, damage, critTag, willFlip, vx, vy, spin, curlDelta, outcome, reason });
    }

    for (const rc of relayCards) {
      const rxp = rc.x - anchor.x, ryp = rc.y - anchor.y;
      const forward = rxp * dir.x + ryp * dir.y, side = ryp * dir.x - rxp * dir.y;
      const hitRelay = style === 'cup'
        ? dist(rc.x, rc.y, anchor.x, anchor.y) < rx * 1.15
        : (forward > -20 && forward < ry * 1.45 && Math.abs(side) < rx * 1.1);
      if (hitRelay && targetCards.length) {
        const nearest = targetCards.slice().sort((a, b) => dist(a.x, a.y, rc.x, rc.y) - dist(b.x, b.y, rc.x, rc.y))[0];
        relayHits.push({ from: rc, to: nearest, dmg: Math.round(70 * cardAtkMult) });
      }
    }

    return { valid, anchor, pull, dir, power, angle, style, rx, ry, offset, impacts, relayHits, striker, sDef, sStage };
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
      this.hasRidges = true;
      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.floatTexts = [];
      this.headline = null;
      this.strikeAnim = null;
      this.mythGhost = null;
      this.simulating = false;
      this.simTime = 0;
      this.shake = 0;
      this.shotStats = null;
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
      this.dpr = clamp((window.devicePixelRatio || 1.5) * (host.V4Size?.scale || 1), 1.5, 3);
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this._buildFloor();
    }

    _buildFloor() {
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

    loadLevel(level) {
      this.cards = level.cards.map((spec, i) => createBoardCard(spec, i));
      this.puddles = (level.puddles || []).map((p) => ({ ...p }));
      this.hasRidges = level.hasRidges !== false;
      this.particles = [];
      this.fxSprites = [];
      this.rings = [];
      this.floatTexts = [];
      this.headline = null;
      this.strikeAnim = null;
      this.mythGhost = null;
      this.simulating = false;
      this.preview = null;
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

    spawnRing(x, y, maxR, color, lw = 3.6) {
      this.rings.push({ x, y, r: 8, maxR, color, lw, age: 0, life: 0.34 });
    }

    spawnText(x, y, text, color = '#ffe585', size = 15) {
      this.floatTexts.push({ x, y, text, color, size, age: 0, life: 0.95 });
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

    executeShot(aim, striker) {
      const ev = evaluateShot(this, aim, striker);
      if (!ev.valid) return null;

      this.preview = null;
      this.simulating = true;
      this.simTime = 0;
      this.shotStats = {
        flippedCount: 0, priedCount: 0, collisions: 0, chainFlips: 0,
        totalDamage: 0, relayTriggered: false, triggeredMyth: false, usedCard: striker
      };

      const { anchor, dir, power, angle, style, sDef, sStage } = ev;
      const sch = host.V4Cards.SCHOOLS[sDef.school];
      const spriteIdx = sDef.school === 'volt' ? 8 : sDef.school === 'wind' || style === 'slice' ? 4 : 1;

      host.V4SFX.slap(style, 0.78 + power * 0.55);
      host.V4SFX.vibrate(style === 'knuckle' ? 28 : 18);

      this.shake = style === 'knuckle' ? 7 : style === 'cup' ? 5.5 : 4;
      this.spawnRing(anchor.x, anchor.y, style === 'cup' ? ev.rx * 1.05 : 64, STYLES[style].color, 4.2);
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
          cardId: sDef.id, peelStage: sStage,
          x: anchor.x - dir.x * 20, y: anchor.y - dir.y * 20,
          angle, w: 48, curls: [9, 6, 9, 6], isPlayerRelay: true
        }, 900 + Math.floor(Math.random() * 900));
        relayCard.vx = (destX - relayCard.x) * 3.9;
        relayCard.vy = (destY - relayCard.y) * 3.9;
        relayCard.vz = 155; relayCard.spin = 7.5;
        this.cards.push(relayCard);
      }

      // 神明虚影（仅在觉醒伪标或高阶多翻时震撼闪现）
      const bigFlip = ev.impacts.filter((x) => x.willFlip).length >= 2;
      if ((sDef.isFake && sStage >= 1) || sDef.grade === 'SSR' || (bigFlip && ['UR', 'SP', 'MR', 'SSR'].includes(sDef.grade))) {
        this.shotStats.triggeredMyth = true;
        this.mythGhost = {
          card: sDef, peelStage: Math.max(1, sStage),
          age: 0, life: 0.78, color: sch.color,
          title: sDef.isFake ? sDef.stages[sStage].title : sDef.name
        };
        if (sDef.isFake && sStage >= 2) host.V4SFX.reveal(sStage >= 3 ? 9 : 6);
      }

      for (const imp of ev.impacts) {
        const c = imp.card;
        for (let i = 0; i < 4; i++) c.curls[i] = clamp(c.curls[i] + imp.curlDelta[i], 0, 36);
        c.vx += imp.vx; c.vy += imp.vy; c.spin += imp.spin;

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

        if ((sDef.school === 'volt' || sDef.id === 'fake_nuwa') && (c.wet || inPuddle(c.x, c.y, this.puddles))) {
          for (const other of this.cards) {
            if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
            if (other.wet || inPuddle(other.x, other.y, this.puddles)) {
              other.curls = other.curls.map((v) => clamp(v + 16, 0, 34));
              other.vz = Math.max(other.vz, 125);
              this.spawnSprite(8, other.x, other.y, 92, 0.3);
              this.applyDamage(other, 24, angle, '感电', true);
            }
          }
        }
      }

      for (const rel of ev.relayHits) {
        this.shotStats.relayTriggered = true;
        const from = rel.from, to = rel.to;
        const ang = Math.atan2(to.x - from.x, -(to.y - from.y));
        const d = dist(from.x, from.y, to.x, to.y) || 1;
        from.vx = ((to.x - from.x) / d) * 340; from.vy = ((to.y - from.y) / d) * 340;
        from.vz = 150; from.spin = 11;
        this.spawnSprite(4, to.x, to.y, 110, 0.3);
        to.curls = to.curls.map((v) => clamp(v + 18, 0, 36));
        this.applyDamage(to, rel.dmg, ang, '借力弹射', true);
        from.removed = true;
      }

      // 原版漫画风大标题反馈
      const fc = this.shotStats.flippedCount;
      const headLabel = this.shotStats.relayTriggered ? '借力弹射！'
        : fc >= 3 ? `一拍 ${fc} 翻！`
        : fc === 2 ? '双翻！'
        : fc === 1 ? '翻面！'
        : this.shotStats.priedCount > 0 ? '撬出风口'
        : '';
      if (headLabel) {
        this.headline = { text: headLabel, sub: `总伤 ${this.shotStats.totalDamage}`, gold: fc > 0, age: 0, life: 0.72 };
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

        const isEmber = this.shotStats.usedCard?.def?.school === 'ember';
        const wakeRadius = isEmber ? 118 : 92;
        if (isEmber) {
          this.spawnSprite(0, c.x, c.y, wakeRadius * 1.6, 0.34);
          this.spawnDust(c.x, c.y, '#ff7d47', 16, 210);
        }
        for (const other of this.cards) {
          if (other === c || other.flipped || other.isPlayerRelay || other.removed) continue;
          const d = dist(c.x, c.y, other.x, other.y);
          if (d < wakeRadius) {
            const gap = bestGapEdge(other, this.cards, this.hasRidges).lift;
            const wakePower = (1 - d / wakeRadius) * (isEmber ? 1.45 : 0.95);
            other.curls = other.curls.map((v) => clamp(v + 12 * wakePower, 0, 36));
            const nx = (other.x - c.x) / (d || 1), ny = (other.y - c.y) / (d || 1);
            other.vx += (nx * 130 * wakePower) / other.mat.mass;
            other.vy += (ny * 130 * wakePower) / other.mat.mass;
            other.vz = Math.max(other.vz, 110 * wakePower);

            const wakeDmg = Math.round((isEmber ? 54 : 24) * wakePower * (1 + gap / 22));
            if (wakeDmg >= 8) {
              this.applyDamage(other, wakeDmg, Math.atan2(nx, -ny), isEmber ? '爆燃' : '尾流', true);
            }
          }
        }
      }
    }

    step(dt) {
      const cdt = Math.min(0.033, dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 24);
      for (const c of this.cards) {
        if (c.displayHp > c.hp) c.displayHp = Math.max(c.hp, c.displayHp - cdt * Math.max(90, (c.displayHp - c.hp) * 6));
      }
      if (this.strikeAnim) { this.strikeAnim.age += cdt; if (this.strikeAnim.age >= this.strikeAnim.life) this.strikeAnim = null; }
      if (this.mythGhost) { this.mythGhost.age += cdt; if (this.mythGhost.age >= this.mythGhost.life) this.mythGhost = null; }
      if (this.headline) { this.headline.age += cdt; if (this.headline.age >= this.headline.life) this.headline = null; }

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
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i]; f.age += cdt; f.y -= 28 * cdt;
        if (f.age >= f.life) this.floatTexts.splice(i, 1);
      }

      if (!this.simulating) return;
      this.simTime += cdt;

      const subSteps = 3, h = cdt / subSteps;
      let anyMoving = false;
      for (let s = 0; s < subSteps; s++) {
        const live = this.cards.filter((c) => !c.removed);
        for (const c of live) {
          const inAir = c.z > 0.5 || c.vz > 0;
          const onWet = c.wet || inPuddle(c.x, c.y, this.puddles);
          const drag = inAir ? 1.5 : c.mat.friction * (onWet ? 0.36 : 1.0);
          const damp = Math.exp(-drag * h);

          c.vx *= damp; c.vy *= damp; c.spin *= Math.exp(-(inAir ? 1.8 : 6.2) * h);
          c.x += c.vx * h; c.y += c.vy * h; c.angle += c.spin * h;

          if (inAir) {
            c.vz -= GRAVITY * h; c.z += c.vz * h; c.roll += c.omega * h;
            if (c.z <= 0 && c.vz < 0) {
              c.z = 0;
              if (!c.flipped && Math.abs(c.vz) > 120) {
                c.vz = -c.vz * 0.24; c.vx *= 0.58; c.vy *= 0.58;
                host.V4SFX.clack(c.mat.id === 'iron', 0.35);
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
              const bounce = c.def.school === 'impact' ? 1.15 : 0.72;
              c.vx -= (1 + bounce) * vn * nx; c.vy -= (1 + bounce) * vn * ny;
              c.spin += (ny * c.vx - nx * c.vy) * 0.015;
              if (vn > 72) {
                host.V4SFX.clack(true, clamp(vn / 240, 0.3, 0.85));
                this.spawnDust(c.x + nx * 16, c.y + ny * 16, '#ffd27a', 6, 90);
                c.curls = c.curls.map((v) => clamp(v + vn * 0.075, 0, 36));
                if (!c.flipped && !c.isPlayerRelay) {
                  const bankDmg = Math.round(vn * 0.22 * (this.shotStats?.usedCard?.def?.school === 'impact' ? 1.4 : 1));
                  this.applyDamage(c, bankDmg, Math.atan2(-nx, ny), '撞沿', true);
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
                const boost = this.shotStats?.usedCard?.def?.school === 'impact' ? 1.35 : 1.0;
                const jImp = (-(1 + 0.72) * rel * boost) / (invA + invB);
                a.vx -= jImp * invA * nx; a.vy -= jImp * invA * ny;
                b.vx += jImp * invB * nx; b.vy += jImp * invB * ny;
                a.spin -= 1.8; b.spin += 1.8;
                const sep = (minD - d) * 0.35;
                a.x -= nx * sep * (invA / (invA + invB)); a.y -= ny * sep * (invA / (invA + invB));
                b.x += nx * sep * (invB / (invA + invB)); b.y += ny * sep * (invB / (invA + invB));
                if (impactSpd > 65) {
                  this.shotStats.collisions++;
                  host.V4SFX.clack(a.mat.id === 'iron' || b.mat.id === 'iron', clamp(impactSpd / 250, 0.3, 0.85));
                  this.spawnDust((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, '#fff0b3', 8, 120);
                  for (const [target, other] of [[a, b], [b, a]]) {
                    if (target.isPlayerRelay || target.flipped) continue;
                    target.curls = target.curls.map((v) => clamp(v + impactSpd * 0.085, 0, 36));
                    const hitDmg = Math.round(impactSpd * 0.24 * Math.sqrt(other.mat.mass) * boost);
                    const killed = this.applyDamage(target, hitDmg, Math.atan2(nx, -ny), '撞击', true);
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
        if (this.callbacks.onShotSettled) this.callbacks.onShotSettled(this.shotStats);
      }
    }

    draw(now) {
      const g = this.g;
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (this.floor) g.drawImage(this.floor, 0, 0);
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      g.save();
      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.translate(this.cx + sx, this.cy + sy);

      // 井盖上的浅水洼（极其通透自然，不抢原画质感）
      for (const p of this.puddles) {
        g.save();
        g.translate(p.x, p.y);
        g.beginPath();
        g.ellipse(0, 0, p.rx, p.ry, p.rot || 0, 0, TAU);
        const pg = g.createRadialGradient(-p.rx * 0.2, -p.ry * 0.2, 6, 0, 0, p.rx);
        pg.addColorStop(0, 'rgba(155, 240, 255, 0.34)');
        pg.addColorStop(0.7, 'rgba(55, 160, 210, 0.24)');
        pg.addColorStop(1, 'rgba(30, 95, 145, 0.04)');
        g.fillStyle = pg;
        g.fill();
        g.strokeStyle = 'rgba(195, 248, 255, 0.38)';
        g.lineWidth = 1.2;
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

      // 借力虚线
      if (this.preview && this.preview.relayHits.length && !this.simulating) {
        for (const rel of this.preview.relayHits) {
          g.save();
          g.strokeStyle = '#82ffec';
          g.lineWidth = 2.5;
          g.setLineDash([5, 5]);
          g.lineDashOffset = -now * 0.03;
          g.beginPath();
          g.moveTo(rel.from.x, rel.from.y);
          g.lineTo(rel.to.x, rel.to.y);
          g.stroke();
          g.restore();
        }
      }

      // 瞄准准星与原版真实手掌！
      if (this.preview && this.preview.valid && !this.simulating) {
        this._drawAimStriker(g, this.preview);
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

      for (const r of this.rings) {
        const a = 1 - r.age / r.life;
        g.save();
        g.globalAlpha = a * 0.85;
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
      if (this.headline) this._drawHeadline(g, this.headline);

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

    _drawCard25D(g, c, allCards, now, previewImpact) {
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

      const thickness = c.mat.id === 'iron' ? 4 : c.mat.id === 'thick' ? 3 : 1;
      if (!showBack && c.z < 2 && thickness > 1) {
        g.fillStyle = c.mat.id === 'iron' ? '#7a5824' : '#9dc7db';
        g.beginPath();
        g.roundRect(-c.w * 0.5, -c.h * 0.5 + thickness, c.w, c.h, 4);
        g.fill();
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

      const tex = host.V4Cards.renderCardTexture(c.def, { peelStage: c.peelStage, back: showBack, showAnomaly: true });
      g.drawImage(tex, -c.w * 0.5, -c.h * 0.5, c.w, c.h);

      if (!showBack && c.mat.id === 'film') {
        g.fillStyle = '#c3faff45';
        g.beginPath();
        g.moveTo(-c.w * 0.49, 0); g.lineTo(c.w * 0.18, -c.h * 0.49);
        g.lineTo(c.w * 0.48, -c.h * 0.49); g.lineTo(-c.w * 0.49, c.h * 0.24);
        g.closePath(); g.fill();
      }

      // 原版同款右上小材质角标（厚/膜/铁，极精致！）
      if (!showBack && !c.isPlayerRelay && c.mat.id !== 'thin' && c.z < 2) {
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
        g.fillStyle = '#14afab';
        g.strokeStyle = '#10141c'; g.lineWidth = 1.6;
        g.beginPath(); g.roundRect(-22, 6, 44, 17, 3); g.fill(); g.stroke();
        g.font = `900 10.5px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = '#fff9db'; g.fillText('借力', 0, 15);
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
        g.strokeStyle = '#ffffff2a'; g.lineWidth = 0.8; g.stroke();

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
        const col = maxLift >= 16 ? '#ffdf6b' : '#73f0e5';
        g.save();
        g.translate(e.wx, e.wy);
        g.rotate(Math.atan2(e.ny, e.nx));
        g.strokeStyle = col;
        g.globalAlpha = 0.72 * pulse;
        g.lineWidth = maxLift >= 16 ? 2.6 : 1.8;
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

      // 5. 原版同款左上圆形预演角标（✓ 斩翻 / 撬 / 压）
      if (previewImpact && !this.simulating) {
        const col = previewImpact.willFlip ? '#ffd53c' : previewImpact.outcome === 'press' ? '#95a3b5' : '#73eeff';
        g.save();
        g.translate(c.x - c.w * 0.5 + 4, c.y - c.h * 0.5 + 4);
        g.fillStyle = col; g.strokeStyle = '#140f12'; g.lineWidth = 1.8;
        g.beginPath(); g.arc(0, 0, 9.5, 0, TAU); g.fill(); g.stroke();
        if (previewImpact.willFlip) {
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
      const { anchor, angle, style, rx, ry, offset } = pv;
      const col = STYLES[style].color;
      g.save();
      g.translate(anchor.x, anchor.y);
      g.rotate(angle);
      g.setLineDash([8, 5]); g.lineDashOffset = -now * 0.028;
      g.beginPath();
      if (style === 'cup') g.arc(0, -offset * 0.4, rx, 0, TAU);
      else if (style === 'knuckle') g.arc(0, 0, rx * 1.1, 0, TAU);
      else g.roundRect(-rx, -ry * 1.4, rx * 2, ry * 1.45, 16);
      g.strokeStyle = col; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = col + '22'; g.fill();
      g.setLineDash([]); g.globalAlpha = 0.82; g.fillStyle = col;
      const tipY = style === 'cup' ? -rx * 0.72 : style === 'knuckle' ? -24 : -ry * 1.24;
      g.beginPath();
      g.moveTo(-3, -10); g.lineTo(-3, tipY + 6); g.lineTo(-9, tipY + 8);
      g.lineTo(0, tipY - 8); g.lineTo(9, tipY + 8); g.lineTo(3, tipY + 6); g.lineTo(3, -10);
      g.closePath(); g.fill();
      g.restore();
    }

    _drawAimStriker(g, pv) {
      const { anchor, pull, dir, angle, style, sDef, sStage } = pv;
      const col = STYLES[style].color;
      const len = Math.min(dist(anchor.x, anchor.y, pull.x, pull.y), 120);

      // 准星
      g.save();
      g.translate(anchor.x, anchor.y);
      g.fillStyle = '#0b16348a'; g.strokeStyle = '#140f12'; g.lineWidth = 4;
      g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = col; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.stroke();
      for (let i = 0; i < 4; i++) { g.fillStyle = col; g.fillRect(-1.4, -20, 2.8, 11); g.rotate(PI / 2); }
      g.restore();

      // 拉力引导线 + 真实实体卡 + 原版真实拍卡手掌！
      const hx = anchor.x - len * dir.x, hy = anchor.y - len * dir.y;
      g.save();
      g.globalAlpha = 0.92;
      const tex = host.V4Cards.renderCardTexture(sDef, { peelStage: sStage });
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
      g.globalAlpha = alpha * 0.78;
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
      g.fillStyle = '#200e0ac9';
      g.beginPath();
      g.moveTo(-90, -14); g.lineTo(84, -17); g.lineTo(92, 13); g.lineTo(-84, 15); g.closePath(); g.fill();
      g.font = `1000 30px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 7; g.strokeStyle = '#140f12'; g.strokeText(hl.text, 0, 0);
      g.fillStyle = hl.gold ? '#ffde81' : '#fffce7'; g.fillText(hl.text, 0, -1);
      g.font = `1000 16px ${fonts}`; g.lineWidth = 4;
      g.strokeText(hl.sub, 0, 27); g.fillStyle = '#ffe990'; g.fillText(hl.sub, 0, 27);
      g.restore();
    }
  }

  host.V4Physics = { STYLES, LID_RADIUS, evaluateShot, bestGapEdge, terrainRidgeLift, TableSim };
})(globalThis);
