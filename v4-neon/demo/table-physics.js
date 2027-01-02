/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 中央桌面拍卡物理引擎 (table-physics.js)
 * 【人话直白版】：桌面反扣牌直接用大白话写清“这是什么牌、该出什么牌型拍翻它”，绝不让玩家猜词！
 */
(function (global) {
  'use strict';

  const { ENEMY_TYPES } = global.ZKMath;

  class TablePhysicsEngine {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.width = 680;
      this.height = 290;

      this.targets = [];
      this.previewPhysType = null;
      this.drag = { active: false, sx: 0, sy: 0, cx: 0, cy: 0, power: 0, sweet: false };
      this.projectiles = [];
      this.particles = [];
      this.floatTexts = [];
      this.shockwaves = [];
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.hunterMode = false;
      this.animating = false;
      this.time = 0;

      this._bindEvents();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this._layoutTargets();
    }

    setBoard(enemyTypes) {
      this.targets = enemyTypes.map((type, i) => {
        const meta = ENEMY_TYPES[type] || ENEMY_TYPES.thin;
        return {
          idx: i,
          type,
          meta,
          curled: type === 'thin',
          angle: type === 'thin' ? 15 : (type === 'film' ? 4 : 0),
          targetAngle: type === 'thin' ? 15 : (type === 'film' ? 4 : 0),
          shieldBroken: false,
          flipped: false,
          flipAnim: 0,
          flipVel: 0,
          jumpZ: 0,
          wobble: 0,
          x: 0,
          y: 0,
          w: 94,
          h: 130
        };
      });
      this._layoutTargets();
    }

    _layoutTargets() {
      const n = this.targets.length;
      if (!n) return;
      const compact = this.width < 520;
      const maxCardW = Math.min(98, Math.floor((this.width - (compact ? 20 : 48)) / n) - (compact ? 6 : 14));
      const cardW = Math.max(54, maxCardW);
      const cardH = Math.round(cardW * 1.35);
      const gap = Math.min(22, Math.max(6, Math.floor((this.width - n * cardW) / (n + 1))));
      const totalW = n * cardW + (n - 1) * gap;
      const startX = (this.width - totalW) / 2;
      const centerY = this.height * (compact ? 0.42 : 0.53);

      this.targets.forEach((t, i) => {
        t.w = cardW;
        t.h = cardH;
        t.x = startX + i * (cardW + gap) + cardW / 2;
        t.y = centerY + (i % 2 === 0 ? -2 : 3);
      });
    }

    setPreviewPhysType(physType) {
      this.previewPhysType = physType;
    }

    setHunterMode(active) {
      this.hunterMode = Boolean(active);
    }

    _toLocal(e) {
      const rect = this.canvas.getBoundingClientRect();
      const touch = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e);
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top
      };
    }

    _bindEvents() {
      const onDown = (e) => {
        if (this.animating) return;
        const p = this._toLocal(e);

        if (this.hunterMode) {
          const hit = this._findNearestTarget(p.x, p.y, 9999);
          if (hit && this.cb.onHunterSlap) {
            this.cb.onHunterSlap(hit);
          }
          return;
        }

        if (!this.previewPhysType) {
          if (this.cb.onNeedSelectHint) this.cb.onNeedSelectHint();
          return;
        }
        e.preventDefault();
        this.drag.active = true;
        this.drag.sx = p.x;
        this.drag.sy = p.y;
        this.drag.cx = p.x;
        this.drag.cy = p.y;
        this.drag.power = 0.78;
        this.drag.sweet = true;
      };

      const onMove = (e) => {
        if (!this.drag.active) return;
        const p = this._toLocal(e);
        this.drag.cx = p.x;
        this.drag.cy = p.y;
        const dist = Math.hypot(p.x - this.drag.sx, p.y - this.drag.sy);
        const norm = dist < 14 ? 0.78 : Math.min(1, dist / 108);
        this.drag.power = norm;
        this.drag.sweet = norm >= 0.65 && norm <= 0.90;
      };

      const onUp = () => {
        if (!this.drag.active) return;
        this.drag.active = false;
        if (this.cb.onReleaseShot) {
          this.cb.onReleaseShot({
            aimX: this.drag.sx,
            aimY: this.drag.sy,
            power: this.drag.power,
            sweetSpot: this.drag.sweet
          });
        }
      };

      this.canvas.addEventListener('mousedown', onDown);
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
      this.canvas.addEventListener('touchstart', onDown, { passive: false });
      window.addEventListener('touchmove', onMove, { passive: false });
      window.addEventListener('touchend', onUp);
    }

    _findNearestTarget(x, y, maxDist = 9999) {
      let best = null;
      let bestD = maxDist;
      for (const t of this.targets) {
        if (t.flipped) continue;
        const d = Math.hypot(t.x - x, t.y - y);
        if (d < bestD) {
          bestD = d;
          best = t;
        }
      }
      return best;
    }

    findOptimalAimPoint(physType) {
      const unflipped = this.targets.filter((t) => !t.flipped);
      if (!unflipped.length) return { aimX: this.width / 2, aimY: this.height / 2, power: 0.78, sweetSpot: true };

      let pick = unflipped[0];
      if (physType === 'heavy' || physType === 'heavy_aoe') {
        pick = unflipped.find((t) => (t.type === 'thick' || t.type === 'shield') && !t.curled) ||
               unflipped.find((t) => t.curled) || unflipped[0];
      } else if (physType === 'slice') {
        pick = unflipped.find((t) => t.type === 'film') || unflipped[0];
      } else if (physType === 'wind') {
        pick = unflipped.find((t) => t.type === 'thin' || t.curled) || unflipped[Math.floor(unflipped.length / 2)];
      }
      return { aimX: pick.x, aimY: pick.y, power: 0.78, sweetSpot: true };
    }

    executeShot({ evalRes, artifacts, sweetSpot, hasAwakenedZhuge, aimX, aimY }) {
      this.animating = true;
      const physType = evalRes.physType;
      const hasHammer = artifacts.some((a) => a.id === 'a_hammer');
      const hasFan = artifacts.some((a) => a.id === 'a_fan') || hasAwakenedZhuge;
      const hasBlade = artifacts.some((a) => a.id === 'a_blade');

      const unflipped = this.targets
        .filter((t) => !t.flipped)
        .slice()
        .sort((a, b) => Math.hypot(a.x - aimX, a.y - aimY) - Math.hypot(b.x - aimX, b.y - aimY));

      const flippedTargets = [];
      const priedTargets = [];
      const blockedTargets = [];

      for (const target of unflipped) {
        if (physType === 'poke') {
          if (flippedTargets.length < 1) {
            if (target.type === 'thin' || target.curled) {
              flippedTargets.push(target);
            } else if (target.type === 'film' && hasBlade) {
              flippedTargets.push(target);
            } else {
              blockedTargets.push({ target, reason: target.type === 'film' ? '太滑!出顺子削' : '太重!先出对子砸' });
            }
          }
        } else if (physType === 'heavy' || physType === 'heavy_aoe') {
          const cap = physType === 'heavy_aoe' ? 3 : 2;
          if (target.type === 'thick') {
            if (target.curled && flippedTargets.length < cap) {
              flippedTargets.push(target);
            } else if (hasHammer && flippedTargets.length < 1) {
              flippedTargets.push(target);
            } else if (priedTargets.length < cap + (hasHammer ? 1 : 0)) {
              priedTargets.push(target);
            }
          } else if (target.type === 'shield') {
            if (target.curled && flippedTargets.length < cap) {
              flippedTargets.push(target);
            } else if (!target.curled && priedTargets.length < cap) {
              priedTargets.push(target);
            }
          } else if (target.type === 'thin' && flippedTargets.length < (physType === 'heavy_aoe' ? 2 : 1)) {
            flippedTargets.push(target);
          } else if (target.type === 'film') {
            if (hasBlade && flippedTargets.length < 1) flippedTargets.push(target);
            else if (blockedTargets.length < 1) blockedTargets.push({ target, reason: '重砸打滑!出顺子削' });
          }
        } else if (physType === 'slice') {
          if (target.type === 'film') {
            flippedTargets.push(target);
          } else if ((target.type === 'thin' || target.curled) && flippedTargets.length < 3) {
            flippedTargets.push(target);
          } else if ((target.type === 'thick' || target.type === 'shield') && !target.curled && blockedTargets.length < 2) {
            blockedTargets.push({ target, reason: '厚牌需出对子砸!' });
          }
        } else if (physType === 'wind') {
          if (target.type === 'thin' || target.curled) {
            if (hasFan || sweetSpot || flippedTargets.length < 4) {
              flippedTargets.push(target);
            }
          } else if (target.type === 'film' && hasBlade && flippedTargets.length < 2) {
            flippedTargets.push(target);
          } else {
            blockedTargets.push({
              target,
              reason: target.type === 'film' ? '滑牌吹不动!出顺子' : '厚牌吹不动!先出对子砸'
            });
          }
        } else if (physType === 'omni') {
          if ((target.type === 'thick' || target.type === 'shield') && !target.curled) {
            priedTargets.push(target);
            flippedTargets.push(target);
          } else {
            flippedTargets.push(target);
          }
        }
      }

      const cardCount = Math.min(5, evalRes.scoringCards.length);
      for (let i = 0; i < cardCount; i++) {
        const spread = (i - (cardCount - 1) / 2) * 44;
        this.projectiles.push({
          sx: this.width / 2 + spread,
          sy: this.height + 45,
          tx: aimX + spread * 0.32,
          ty: aimY,
          progress: -i * 0.08,
          color: evalRes.formation.color
        });
      }

      return new Promise((resolve) => {
        setTimeout(() => {
          this.shakeTime = physType === 'heavy' || physType === 'heavy_aoe' || physType === 'omni' ? 16 : 10;
          this.shakeMag = physType === 'heavy_aoe' || physType === 'omni' ? 7 : 4;
          this.shockwaves.push({
            x: aimX,
            y: aimY,
            r: 12,
            maxR: physType === 'wind' || physType === 'omni' ? 220 : 145,
            color: evalRes.formation.color,
            alpha: 0.95
          });

          if (global.V4SFX) {
            global.V4SFX.slap(sweetSpot ? 0.95 : 0.72);
            if (sweetSpot) global.V4SFX.perfectHit();
          }

          priedTargets.forEach((t, idx) => {
            if (!flippedTargets.includes(t)) {
              t.curled = true;
              t.shieldBroken = true;
              t.targetAngle = 22;
              t.jumpZ = 18;
              t.wobble = 14;
              this._spawnSparks(t.x, t.y, '#fb923c', 14);
              this.addFloatText(t.x, t.y - 24 - idx * 8, '砸翘边了！下把扇风能吹翻！', '#fdba74');
            }
          });

          flippedTargets.forEach((t, idx) => {
            setTimeout(() => {
              t.curled = true;
              t.flipped = true;
              t.flipVel = 0.09;
              t.jumpZ = 34;
              this._spawnSparks(t.x, t.y, '#fde047', 18);
              this.addFloatText(t.x, t.y - 32, `拍翻第 ${idx + 1} 张！`, '#fde047');
              if (global.V4SFX) global.V4SFX.flip(idx);
            }, idx * 75);
          });

          blockedTargets.slice(0, 3).forEach(({ target, reason }) => {
            target.wobble = 7;
            this.addFloatText(target.x, target.y + 10, reason, '#cbd5e1');
            if (global.V4SFX) global.V4SFX.clack();
          });

          const settleDelay = 340 + flippedTargets.length * 80;
          setTimeout(() => {
            this.animating = false;
            resolve({
              flippedCount: flippedTargets.length,
              priedCount: priedTargets.filter((t) => !flippedTargets.includes(t)).length,
              allCleared: this.targets.every((t) => t.flipped)
            });
          }, settleDelay);
        }, 210);
      });
    }

    hunterSlapTarget(target) {
      if (!target || target.flipped) return false;
      this.shakeTime = 7;
      this.shakeMag = 4;
      this.shockwaves.push({ x: target.x, y: target.y, r: 8, maxR: 88, color: '#facc15', alpha: 0.9 });

      if (target.type === 'shield' && !target.curled) {
        target.curled = true;
        target.shieldBroken = true;
        target.targetAngle = 22;
        target.jumpZ = 16;
        target.wobble = 12;
        this._spawnSparks(target.x, target.y, '#fb923c', 12);
        this.addFloatText(target.x, target.y - 20, '护盾碎了！再点一下拍翻！', '#fdba74');
        if (global.V4SFX) global.V4SFX.slap(0.85);
        return { flipped: false, pried: true };
      }

      target.flipped = true;
      target.flipVel = 0.11;
      target.jumpZ = 32;
      this._spawnSparks(target.x, target.y, '#fde047', 16);
      this.addFloatText(target.x, target.y - 26, '直接拍翻！', '#fde047');
      if (global.V4SFX) {
        global.V4SFX.slap(0.95);
        global.V4SFX.flip(1);
      }
      return { flipped: true, pried: false };
    }

    bossFlattenOne() {
      const cand = this.targets.find((t) => !t.flipped && t.curled && t.type !== 'thin');
      if (!cand) return false;
      cand.curled = false;
      cand.targetAngle = 0;
      cand.wobble = 10;
      this._spawnSparks(cand.x, cand.y, '#ec4899', 12);
      this.addFloatText(cand.x, cand.y - 18, '被妖风重新压平了！', '#f472b6');
      return true;
    }

    addFloatText(x, y, text, color = '#fde047') {
      this.floatTexts.push({ x, y, text, color, life: 1.0 });
    }

    _spawnSparks(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 1.8 + Math.random() * 3.8;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          r: 2 + Math.random() * 2.5,
          color,
          life: 1.0
        });
      }
    }

    _loop() {
      this.time += 0.03;
      this._update();
      this._draw();
      requestAnimationFrame(this._loop);
    }

    _update() {
      if (this.shakeTime > 0) this.shakeTime--;

      for (const t of this.targets) {
        t.angle += (t.targetAngle - t.angle) * 0.22;
        if (t.jumpZ > 0) t.jumpZ = Math.max(0, t.jumpZ * 0.84 - 0.5);
        if (t.wobble > 0) t.wobble *= 0.85;
        if (t.flipped && t.flipAnim < 1) {
          t.flipAnim = Math.min(1, t.flipAnim + (t.flipVel || 0.08));
        }
      }

      this.projectiles = this.projectiles.filter((p) => {
        p.progress += 0.12;
        return p.progress < 1.0;
      });

      this.shockwaves = this.shockwaves.filter((s) => {
        s.r += (s.maxR - s.r) * 0.22;
        s.alpha *= 0.86;
        return s.alpha > 0.04;
      });

      this.particles = this.particles.filter((pt) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.12;
        pt.life -= 0.035;
        return pt.life > 0;
      });

      this.floatTexts = this.floatTexts.filter((ft) => {
        ft.y -= 0.75;
        ft.life -= 0.022;
        return ft.life > 0;
      });
    }

    _draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      if (this.shakeTime > 0) {
        const dx = (Math.random() - 0.5) * this.shakeMag * 2;
        const dy = (Math.random() - 0.5) * this.shakeMag * 2;
        ctx.translate(dx, dy);
      }

      this._drawTableMat(ctx);

      for (const t of this.targets) {
        this._drawEnemyTargetCard(ctx, t);
      }

      for (const s of this.shockwaves) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = s.alpha;
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.projectiles) {
        if (p.progress < 0) continue;
        const x = p.sx + (p.tx - p.sx) * p.progress;
        const y = p.sy + (p.ty - p.sy) * p.progress;
        const sc = 1.15 - p.progress * 0.25;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sc, sc);
        ctx.fillStyle = '#141e30';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        this._roundRect(ctx, -28, -38, 56, 76, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (this.drag.active && this.previewPhysType) {
        this._drawAimOverlay(ctx);
      }

      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = "800 13px 'PingFang SC', system-ui, sans-serif";
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(7, 10, 18, 0.92)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawTableMat(ctx) {
      const cx = this.width / 2;
      const cy = this.height * 0.52;
      ctx.save();
      ctx.strokeStyle = this.hunterMode ? 'rgba(250, 204, 21, 0.36)' : 'rgba(214, 178, 98, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, this.width * 0.43, this.height * 0.39, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = "600 11.5px 'PingFang SC', system-ui, sans-serif";
      ctx.fillStyle = this.hunterMode ? '#fde047' : 'rgba(226, 232, 240, 0.65)';
      ctx.textAlign = 'center';
      const hint = this.hunterMode
        ? '⚡【免费狂拍 10 秒中】连点上方桌面任意位置，把所有反扣牌全拍翻！'
        : (this.previewPhysType
            ? '▼ 直接点下方橙色【出牌拍卡】，或按住上面反扣的牌往下拉线松手（拉到绿圈额外 ×1.25倍）'
            : '▲ 桌上是反扣的目标牌（拍翻过来才得分！）· 先从下方选 1~5 张手牌');
      ctx.fillText(hint, cx, this.height - 9);
      ctx.restore();
    }

    _drawEnemyTargetCard(ctx, t) {
      const { w, h } = t;
      const lift = t.jumpZ + (t.curled && !t.flipped ? 8 : 0);
      const wobX = Math.sin(this.time * 12 + t.idx) * t.wobble;
      const flipCos = Math.cos(Math.PI * t.flipAnim);
      const scaleX = Math.max(0.08, Math.abs(flipCos));
      const showingFront = t.flipAnim >= 0.5;

      ctx.save();
      ctx.translate(t.x + wobX, t.y - lift);

      // 悬空阴影（翘边的牌明显离开桌面有一道阴影缝）
      ctx.save();
      const shadowOffset = t.flipped ? 4 : (t.curled ? 11 : 2);
      ctx.fillStyle = t.curled && !t.flipped ? 'rgba(0, 0, 0, 0.62)' : 'rgba(0, 0, 0, 0.36)';
      this._roundRect(ctx, (-w / 2) * scaleX + (t.curled && !t.flipped ? 5 : 1), -h / 2 + shadowOffset + lift * 0.5, w * scaleX, h, 10);
      ctx.fill();
      ctx.restore();

      // 已翘边可吹翻的发光虚线提示框
      if (t.curled && !t.flipped) {
        const pulse = 0.55 + 0.35 * Math.sin(this.time * 3.5 + t.idx);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 3]);
        this._roundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 12);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      if (!t.flipped && t.angle > 0) {
        ctx.rotate((-t.angle * Math.PI) / 680);
      }
      ctx.scale(scaleX, 1);

      const thickness = t.type === 'shield' ? 6 : (t.type === 'thick' ? 5 : 2);
      ctx.fillStyle = t.type === 'shield' ? '#b45309' : (t.type === 'thick' ? '#7c2d12' : '#334155');
      this._roundRect(ctx, -w / 2, -h / 2 + thickness, w, h, 10);
      ctx.fill();

      if (!showingFront) {
        const grad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        if (t.type === 'thick') {
          grad.addColorStop(0, '#2c1810');
          grad.addColorStop(1, '#140c08');
        } else if (t.type === 'film') {
          grad.addColorStop(0, '#0f2942');
          grad.addColorStop(1, '#091526');
        } else if (t.type === 'shield') {
          grad.addColorStop(0, '#3b280a');
          grad.addColorStop(1, '#1a1205');
        } else {
          grad.addColorStop(0, '#172236');
          grad.addColorStop(1, '#0d1321');
        }
        ctx.fillStyle = grad;
        ctx.strokeStyle = t.curled ? '#facc15' : t.meta.borderColor;
        ctx.lineWidth = t.type === 'thick' || t.type === 'shield' ? 2.8 : 2.0;
        this._roundRect(ctx, -w / 2, -h / 2, w, h, 10);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 224, 150, 0.28)';
        ctx.lineWidth = 1;
        this._roundRect(ctx, -w / 2 + 6, -h / 2 + 6, w - 12, h - 12, 7);
        ctx.stroke();

        if (t.type === 'thick' && !t.curled) {
          ctx.fillStyle = '#fb923c';
          for (const [rx, ry] of [[-w / 2 + 10, -h / 2 + 10], [w / 2 - 10, -h / 2 + 10], [-w / 2 + 10, h / 2 - 10], [w / 2 - 10, h / 2 - 10]]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (t.type === 'film') {
          const shimmer = ((this.time * 40) % (w + h)) - w;
          ctx.save();
          ctx.beginPath();
          this._roundRect(ctx, -w / 2, -h / 2, w, h, 10);
          ctx.clip();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.moveTo(shimmer - 20, -h / 2);
          ctx.lineTo(shimmer + 35, h / 2);
          ctx.stroke();
          ctx.restore();
        }

        // 卡背中央两行大白话（一秒看懂是什么牌！）
        let mainName = '普通牌';
        let subTip = '好拍翻';
        if (t.type === 'thick') {
          mainName = t.curled ? '已翘边!' : '厚铁牌';
          subTip = t.curled ? '扇风能翻' : '风吹不动';
        } else if (t.type === 'film') {
          mainName = '滑溜牌';
          subTip = '重砸打滑';
        } else if (t.type === 'shield') {
          mainName = t.curled ? '盾已碎!' : '护盾牌';
          subTip = t.curled ? '扇风能翻' : '双层护盾';
        }

        ctx.fillStyle = t.curled ? '#fef08a' : '#f8fafc';
        ctx.font = "900 14px 'PingFang SC', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText(mainName, 0, -4);

        ctx.fillStyle = t.curled ? '#fde047' : '#94a3b8';
        ctx.font = "700 10.5px 'PingFang SC', sans-serif";
        ctx.fillText(subTip, 0, 14);
      } else {
        const frontGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
        frontGrad.addColorStop(0, '#422006');
        frontGrad.addColorStop(0.5, '#713f12');
        frontGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = frontGrad;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        this._roundRect(ctx, -w / 2, -h / 2, w, h, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = "900 14px 'PingFang SC', sans-serif";
        ctx.textAlign = 'center';
        ctx.fillText('✓ 已拍翻', 0, -4);
        ctx.font = "700 10.5px 'PingFang SC', sans-serif";
        ctx.fillStyle = '#fef9c3';
        ctx.fillText('得分翻倍!', 0, 15);
      }
      ctx.restore();

      // 卡牌正下方行动提示胶囊（直接教你怎么破它！）
      const isCompact = w < 72;
      let pillText = '';
      let pillBg = 'rgba(15, 23, 42, 0.88)';
      let pillBorder = '#64748b';
      let pillColor = '#f8fafc';

      if (t.flipped) {
        pillText = isCompact ? '✓已翻开' : '✓ 已翻开得分';
        pillBg = 'rgba(113, 63, 18, 0.92)';
        pillBorder = '#fde047';
        pillColor = '#fef08a';
      } else if (t.curled && t.type !== 'thin') {
        pillText = isCompact ? '扇风能翻!' : '出【同阵营】吹翻!';
        pillBg = 'rgba(120, 53, 15, 0.95)';
        pillBorder = '#facc15';
        pillColor = '#fde047';
      } else if (t.type === 'thin') {
        pillText = isCompact ? '直接能翻' : '随便拍都能翻';
        pillBg = 'rgba(30, 41, 59, 0.9)';
        pillBorder = '#94a3b8';
      } else if (t.type === 'thick') {
        pillText = isCompact ? '对子砸翘' : '先出【对子】砸翘';
        pillBg = 'rgba(124, 45, 18, 0.92)';
        pillBorder = '#fb923c';
        pillColor = '#fed7aa';
      } else if (t.type === 'film') {
        pillText = isCompact ? '顺子削翻' : '出【顺子】削翻';
        pillBg = 'rgba(12, 74, 110, 0.92)';
        pillBorder = '#38bdf8';
        pillColor = '#bae6fd';
      } else if (t.type === 'shield') {
        pillText = isCompact ? '对子破盾' : '先出【对子】破盾';
        pillBg = 'rgba(113, 63, 18, 0.94)';
        pillBorder = '#facc15';
        pillColor = '#fef08a';
      }

      ctx.save();
      const pw = isCompact ? w + 4 : Math.max(w + 14, 96);
      const ph = isCompact ? 18 : 20;
      const py = h / 2 + 6;
      ctx.fillStyle = pillBg;
      ctx.strokeStyle = pillBorder;
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, -pw / 2, py, pw, ph, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pillColor;
      ctx.font = isCompact ? "700 9px 'PingFang SC', system-ui, sans-serif" : "700 10.5px 'PingFang SC', system-ui, sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(pillText, 0, py + (isCompact ? 12.2 : 13.8));
      ctx.restore();

      ctx.restore();
    }

    _drawAimOverlay(ctx) {
      const { sx, sy, cx, cy, power, sweet } = this.drag;
      const type = this.previewPhysType;
      const ringColor = sweet ? '#4ade80' : '#facc15';

      ctx.save();
      if (type === 'heavy' || type === 'heavy_aoe') {
        const r = (type === 'heavy_aoe' ? 115 : 82) * (0.65 + power * 0.45);
        ctx.fillStyle = sweet ? 'rgba(74, 222, 128, 0.12)' : 'rgba(249, 115, 22, 0.14)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (type === 'wind' || type === 'omni') {
        const r = 175 * (0.65 + power * 0.4);
        ctx.fillStyle = sweet ? 'rgba(74, 222, 128, 0.13)' : 'rgba(250, 204, 21, 0.14)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(sx, sy + 36, r, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.lineTo(sx, sy + 36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (type === 'slice') {
        const ang = Math.atan2(sy - cy, sx - cx);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(sx - Math.cos(ang) * 40, sy - Math.sin(ang) * 40);
        ctx.lineTo(sx + Math.cos(ang) * 145, sy + Math.sin(ang) * 145);
        ctx.stroke();
      } else {
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 46, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.fillStyle = ringColor;
      ctx.font = "800 12px 'PingFang SC', sans-serif";
      ctx.textAlign = 'center';
      ctx.fillText(
        sweet ? `★ 力度正好 (${Math.round(power * 100)}%) 松手多得 ×1.25倍!` : `拉线力度 ${Math.round(power * 100)}% (拉到65~90%变绿更强)`,
        sx,
        Math.max(18, sy - 48)
      );
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }
  }

  global.ZKTablePhysics = TablePhysicsEngine;
})(window);
