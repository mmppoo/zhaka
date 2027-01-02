/**
 * 《这卡我炸定了》v9.0 · 牌桌双向飞卡撞击、碎盾粒子与拖拽瞄准特效引擎 (table-physics.js)
 * 与中央 DOM 3D 实体敌方角色卡精密配合：
 * - 支持从牌桌任意位置拖拽瞄准具体某个敌方角色卡松手发射
 * - 渲染我方卡牌高速飞砸、群攻风暴横扫、护盾崩碎飞石、敌方俯冲反炸弹道与伤害飘字！
 */
(function (global) {
  'use strict';

  class BattleFXEngine {
    constructor(canvas, arenaEl, callbacks = {}) {
      this.canvas = canvas;
      this.arenaEl = arenaEl;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks;
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.width = 800;
      this.height = 280;

      this.drag = { active: false, sx: 0, sy: 0, cx: 0, cy: 0, hoveredEnemyIdx: -1 };
      this.canAim = false;
      this.isAOE = false;
      this.hunterMode = false;

      this.projectiles = [];
      this.shockwaves = [];
      this.particles = [];
      this.floatTexts = [];
      this.shakeTime = 0;
      this.shakeMag = 0;

      this._bindDragAim();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      this._loop = this._loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    resize() {
      const rect = this.arenaEl.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      this.width = rect.width;
      this.height = rect.height;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
    }

    setAimMode(canAim, isAOE) {
      this.canAim = Boolean(canAim);
      this.isAOE = Boolean(isAOE);
    }

    setHunterMode(active) {
      this.hunterMode = Boolean(active);
    }

    getEnemyCenter(enemyIdx) {
      const node = this.arenaEl.querySelector(`.zk-enemy-unit[data-enemy-idx="${enemyIdx}"]`);
      if (!node) return { x: this.width / 2, y: this.height * 0.48 };
      const aRect = this.arenaEl.getBoundingClientRect();
      const nRect = node.getBoundingClientRect();
      return {
        x: nRect.left - aRect.left + nRect.width / 2,
        y: nRect.top - aRect.top + nRect.height * 0.46
      };
    }

    _hitTestEnemy(localX, localY) {
      const aRect = this.arenaEl.getBoundingClientRect();
      const gx = aRect.left + localX;
      const gy = aRect.top + localY;
      const nodes = Array.from(this.arenaEl.querySelectorAll('.zk-enemy-unit:not(.is-flipped-dead)'));
      let bestIdx = -1;
      let bestDist = 9999;
      for (const n of nodes) {
        const r = n.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const d = Math.hypot(gx - cx, gy - cy);
        if (gx >= r.left - 16 && gx <= r.right + 16 && gy >= r.top - 16 && gy <= r.bottom + 16) {
          return Number(n.dataset.enemyIdx);
        }
        if (d < bestDist) {
          bestDist = d;
          bestIdx = Number(n.dataset.enemyIdx);
        }
      }
      return bestDist < 150 ? bestIdx : -1;
    }

    _toLocal(e) {
      const rect = this.arenaEl.getBoundingClientRect();
      const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]) || e;
      return { x: t.clientX - rect.left, y: t.clientY - rect.top };
    }

    _bindDragAim() {
      const onMove = (e) => {
        if (!this.drag.active) return;
        const p = this._toLocal(e);
        this.drag.cx = p.x;
        this.drag.cy = p.y;
        const hitIdx = this._hitTestEnemy(p.x, p.y);
        if (hitIdx >= 0 && hitIdx !== this.drag.hoveredEnemyIdx) {
          this.drag.hoveredEnemyIdx = hitIdx;
          if (this.cb.onSelectTarget) this.cb.onSelectTarget(hitIdx);
        }
      };

      const onUp = (e) => {
        if (!this.drag.active) return;
        const p = this._toLocal(e);
        const dist = Math.hypot(p.x - this.drag.sx, p.y - this.drag.sy);
        const hitIdx = this._hitTestEnemy(p.x, p.y);
        this.drag.active = false;
        if (dist > 28 && this.canAim) {
          if (hitIdx >= 0 && this.cb.onSelectTarget) this.cb.onSelectTarget(hitIdx);
          if (this.cb.onDragFire) this.cb.onDragFire();
        }
      };

      this.arenaEl.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) return;
        const p = this._toLocal(e);
        if (this.hunterMode) {
          const hitIdx = this._hitTestEnemy(p.x, p.y);
          if (this.cb.onHunterTap) this.cb.onHunterTap(hitIdx);
          return;
        }
        if (!this.canAim) return;
        this.drag.active = true;
        this.drag.sx = this.width / 2;
        this.drag.sy = this.height - 10;
        this.drag.cx = p.x;
        this.drag.cy = p.y;
        this.drag.hoveredEnemyIdx = this._hitTestEnemy(p.x, p.y);
      });

      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    }

    // 播放我方卡牌飞砸敌人的弹道与命中爆裂特效
    playPlayerStrike({ targetIndices, cardCount = 2, color = '#f97316', isAOE = false }) {
      const centers = targetIndices.map((idx) => this.getEnemyCenter(idx));
      if (!centers.length) return Promise.resolve();

      centers.forEach((c) => {
        const cnt = isAOE ? Math.min(3, cardCount) : Math.min(5, cardCount);
        for (let i = 0; i < cnt; i++) {
          const spread = (i - (cnt - 1) / 2) * 38;
          this.projectiles.push({
            sx: this.width / 2 + spread,
            sy: this.height + 30,
            tx: c.x + spread * 0.18,
            ty: c.y,
            progress: -i * 0.07,
            color,
            isEnemyAtk: false
          });
        }
      });

      return new Promise((resolve) => {
        setTimeout(() => {
          this.shakeTime = isAOE ? 15 : 11;
          this.shakeMag = isAOE ? 6 : 4.5;
          centers.forEach((c) => {
            this.shockwaves.push({ x: c.x, y: c.y, r: 12, maxR: isAOE ? 145 : 96, color, alpha: 0.95 });
            this.spawnSparks(c.x, c.y, color, 16);
          });
          resolve();
        }, 210);
      });
    }

    // 播放敌方角色卡反扑轰炸我方的双向攻击特效！
    playEnemyCounterAttack(enemyIdx, isBigCharge = false) {
      const c = this.getEnemyCenter(enemyIdx);
      const tx = this.width * 0.16;
      const ty = 12; // 飞向左上我方血条/护盾区或底部中央
      const bottomTx = this.width / 2;
      const bottomTy = this.height - 8;

      this.projectiles.push({
        sx: c.x,
        sy: c.y,
        tx: bottomTx,
        ty: bottomTy,
        progress: 0,
        color: isBigCharge ? '#ef4444' : '#fb923c',
        isEnemyAtk: true
      });

      return new Promise((resolve) => {
        setTimeout(() => {
          this.shakeTime = isBigCharge ? 16 : 10;
          this.shakeMag = isBigCharge ? 7 : 4;
          this.shockwaves.push({
            x: bottomTx,
            y: bottomTy - 14,
            r: 10,
            maxR: isBigCharge ? 135 : 85,
            color: isBigCharge ? '#ef4444' : '#fb923c',
            alpha: 0.95
          });
          this.spawnSparks(bottomTx, bottomTy - 14, isBigCharge ? '#fca5a5' : '#fdba74', 16);
          resolve();
        }, 200);
      });
    }

    spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 2.0 + Math.random() * 4.2;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          r: 2.2 + Math.random() * 2.6,
          color,
          life: 1.0
        });
      }
    }

    addFloatText(x, y, text, color = '#fde047') {
      this.floatTexts.push({ x, y, text, color, life: 1.0 });
    }

    _loop() {
      this._update();
      this._draw();
      requestAnimationFrame(this._loop);
    }

    _update() {
      if (this.shakeTime > 0) this.shakeTime--;

      this.projectiles = this.projectiles.filter((p) => {
        p.progress += 0.13;
        return p.progress < 1.0;
      });

      this.shockwaves = this.shockwaves.filter((s) => {
        s.r += (s.maxR - s.r) * 0.22;
        s.alpha *= 0.85;
        return s.alpha > 0.04;
      });

      this.particles = this.particles.filter((pt) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.14;
        pt.life -= 0.036;
        return pt.life > 0;
      });

      this.floatTexts = this.floatTexts.filter((ft) => {
        ft.y -= 0.85;
        ft.life -= 0.02;
        return ft.life > 0;
      });
    }

    _draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      ctx.clearRect(0, 0, this.width, this.height);

      if (this.shakeTime > 0) {
        this.arenaEl.style.transform = `translate(${((Math.random() - 0.5) * this.shakeMag).toFixed(1)}px, ${((Math.random() - 0.5) * this.shakeMag).toFixed(1)}px)`;
      } else if (this.arenaEl.style.transform) {
        this.arenaEl.style.transform = '';
      }

      // 飞卡弹道
      for (const p of this.projectiles) {
        if (p.progress < 0) continue;
        const x = p.sx + (p.tx - p.sx) * p.progress;
        const y = p.sy + (p.ty - p.sy) * p.progress;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(p.progress * 0.8);
        ctx.fillStyle = p.isEnemyAtk ? '#450a0a' : '#141e30';
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-24, -32, 48, 64, 7);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 冲击波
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

      // 拖拽瞄准指示弧线
      if (this.drag.active && this.canAim) {
        ctx.save();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(this.drag.sx, this.drag.sy);
        ctx.lineTo(this.drag.cx, this.drag.cy);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(this.drag.cx, this.drag.cy, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 粒子火花
      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 战斗飘字
      for (const ft of this.floatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = "900 14px 'PingFang SC', system-ui, sans-serif";
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(7, 10, 18, 0.94)';
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      ctx.restore();
    }
  }

  global.ZKBattleFX = BattleFXEngine;
})(window);
