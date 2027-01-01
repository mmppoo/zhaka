/* 《这卡我炸定了》v4.0 原型 · 沈婆婆小卖部实体拆包、慢搓卡角、散卡筐淘货 & 亲手擦漆揭伪标
 * 核心手感：
 * 1. 撕锯齿铝箔袋：按住虚线向右拉撕，袋顶真实折裂飞离 + 碎箔粒子 + 嘶啦音效
 * 2. 慢搓卡角：手指推动遮挡层慢慢露出角标与边框反光（N/R/NR/SR/HR/PR/UR/SP/MR），搓到伪标卡时心跳震颤
 * 3. 一毛散卡筐淘货：8 张旧卡堆在纸箱里，拨开卡堆、掂重量/看暗金裂纹，凭主角直觉掏出 N? 伪标真神卡
 * 4. 亲手搓拭揭漆：全屏 Canvas destination-out 实体刮漆，擦掉假涂层露出真身并跨阶晋升（可体验直达国运 SSR！）
 */
(function (host) {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // 三种小卖部真实货品
  const PACK_TYPES = [
    {
      id: 'cheap5',
      name: '五毛平装包',
      price: 5, // 单位：毛（5 = 5毛）
      priceText: '5 毛',
      count: 3,
      art: 'pack',
      tag: '小区畅销 · 偶混伪标残卡',
      desc: '主打 N / R / NR，小概率出 SR，偶尔混进厂里错印的 0 战力伪标破卡！'
    },
    {
      id: 'foil10',
      name: '一元闪卡包',
      price: 10,
      priceText: '1 块',
      count: 4,
      art: 'packsky',
      tag: '保底 NR+ · 可出 UR/SP',
      desc: '沈婆婆压箱底的精装包！能搓出立体浮雕 HR、异画 PR、碎钻烫金 UR 与黑金 MR！'
    },
    {
      id: 'bin1',
      name: '一毛散卡筐',
      price: 1,
      priceText: '1 毛/张',
      count: 1,
      art: 'packlake',
      tag: '主角直觉 · 淘伪标专场',
      desc: '别的小孩嫌占地方丢进来的旧纸片。掂掂重量、仔细看卡角，藏着 1 张伪标神卡！'
    }
  ];

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  // 按卡包真实概率表抽卡（绝不直接抽到 SSR！SSR 只从伪标卡层层觉醒诞生！）
  function rollPackCards(packId) {
    const all = host.V4Cards.CARDS;
    const byGrades = (gs) => all.filter((c) => !c.isFake && gs.includes(c.grade));
    const fakes = all.filter((c) => c.isFake);
    const out = [];
    const pickUnique = (pool) => {
      const fresh = pool.filter((c) => !out.some((x) => x.card.id === c.id));
      return pickRandom(fresh.length ? fresh : pool);
    };

    if (packId === 'cheap5') {
      // 3 张：前 2 张 N/R/NR，最后 1 张高概率出 NR/SR 或 38% 混进一张伪标残卡！
      out.push({ card: pickUnique(byGrades(['N', 'R'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['N', 'R', 'NR'])), peelStage: 0 });
      const r = Math.random();
      if (r < 0.42) {
        out.push({ card: pickUnique(fakes), peelStage: 0 });
      } else if (r < 0.78) {
        out.push({ card: pickUnique(byGrades(['NR', 'SR'])), peelStage: 0 });
      } else {
        out.push({ card: pickUnique(byGrades(['HR', 'R'])), peelStage: 0 });
      }
    } else {
      // 一元闪卡包 4 张：逐张递进，最后一张超有悬念（SR/HR/PR/UR/SP/MR 或伪标！）
      out.push({ card: pickUnique(byGrades(['R', 'NR'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['NR', 'SR'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['SR', 'HR', 'PR'])), peelStage: 0 });
      const r = Math.random();
      if (r < 0.28) {
        out.push({ card: pickUnique(fakes), peelStage: 0 });
      } else if (r < 0.56) {
        out.push({ card: pickUnique(byGrades(['HR', 'PR'])), peelStage: 0 });
      } else if (r < 0.84) {
        out.push({ card: pickUnique(byGrades(['UR', 'SP'])), peelStage: 0 });
      } else {
        out.push({ card: pickUnique(byGrades(['MR', 'UR'])), peelStage: 0 });
      }
    }
    return out;
  }

  /* ============================================================
   * 1. 撕铝箔袋 + 慢搓卡角交互控制器（渲染到专用高清 Canvas）
   * ============================================================ */
  class PackExperience {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.phase = 'idle'; // 'tear' | 'rub' | 'done'
      this.packType = PACK_TYPES[0];
      this.cards = [];
      this.cardIdx = 0;

      // 撕袋进度 0~1
      this.tearProgress = 0;
      this.tearFly = 0;
      this.dragging = false;
      this.dragStart = null;
      this.particles = [];

      // 慢搓卡角进度 0~1（0=全盖住，0.25=露出角标与边框色，>0.54=啪地弹开！）
      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
      this.revealed = false;
      this.revealPop = 0;
      this.pulsedFake = false;
      this.shake = 0;

      this.W = 360;
      this.H = 420;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.resize();
      this._bindEvents();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 360;
      this.H = rect.height || 420;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
    }

    startPack(packType) {
      this.packType = packType;
      this.cards = rollPackCards(packType.id);
      this.cardIdx = 0;
      this.phase = 'tear';
      this.tearProgress = 0;
      this.tearFly = 0;
      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
      this.revealed = false;
      this.revealPop = 0;
      this.pulsedFake = false;
      this.particles = [];
      this.shake = 0;
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    quickAction() {
      if (this.phase === 'tear') {
        this._completeTear();
      } else if (this.phase === 'rub') {
        if (!this.revealed) {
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
        this.rubX = 0;
        this.rubY = 0;
        this.rubRatio = 0;
        this.revealed = false;
        this.revealPop = 0;
        this.pulsedFake = false;
        host.V4SFX.clack(false, 0.45);
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
      } else {
        this.phase = 'done';
        if (this.callbacks.onComplete) this.callbacks.onComplete(this.cards);
        if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
      }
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
        pulsedFake: this.pulsedFake
      };
    }

    _spawnFoilBits(x, y, color = '#ffe59c', count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 50 + Math.random() * 140;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 45,
          size: 2.5 + Math.random() * 3.5,
          color,
          age: 0,
          life: 0.45 + Math.random() * 0.35
        });
      }
    }

    _completeTear() {
      if (this.phase !== 'tear') return;
      this.tearProgress = 1;
      this.tearFly = 0.01;
      host.V4SFX.tearFoil(0.45);
      host.V4SFX.vibrate(25);
      this._spawnFoilBits(this.W * 0.5, this.H * 0.25, '#ffe89e', 22);
      setTimeout(() => {
        if (this.phase === 'tear') {
          this.phase = 'rub';
          host.V4SFX.clack(false, 0.5);
          if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
        }
      }, 340);
    }

    _completeReveal() {
      if (this.phase !== 'rub' || this.revealed) return;
      this.revealed = true;
      this.rubRatio = 1;
      this.revealPop = 0.01;
      const cur = this.cards[this.cardIdx];
      const gr = host.V4Cards.GRADE_MAP[cur.card.grade];
      if (cur.card.isFake) {
        host.V4SFX.pulseFake();
        host.V4SFX.vibrate([25, 60, 35]);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, '#ffcf54', 24);
      } else {
        host.V4SFX.reveal(gr.idx);
        if (gr.idx >= 3) host.V4SFX.vibrate(24);
        this._spawnFoilBits(this.W * 0.5, this.H * 0.5, gr.glow || '#fff3cc', gr.idx >= 4 ? 28 : 14);
      }
      if (this.callbacks.onCardRevealed) this.callbacks.onCardRevealed(cur);
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
    }

    _bindEvents() {
      const toLocal = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
      };
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.phase !== 'tear' && this.phase !== 'rub') return;
        this.canvas.setPointerCapture(e.pointerId);
        const pt = toLocal(e);
        if (this.phase === 'rub' && this.revealed) {
          this.nextCard();
          return;
        }
        this.dragging = true;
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
          // 向右划撕开铝箔锯齿封口
          const delta = Math.max(0, dx) / (this.W * 0.52);
          if (delta > 0.006) {
            this.tearProgress = clamp(this.tearProgress + delta, 0, 1);
            host.V4SFX.tearFoil(delta);
            this._spawnFoilBits(this.W * 0.24 + this.tearProgress * this.W * 0.52, this.H * 0.25, '#ffd778', 2);
            if (this.tearProgress >= 0.78) {
              this.dragging = false;
              this._completeTear();
            }
          }
        } else if (this.phase === 'rub' && !this.revealed) {
          // 慢搓卡角：手指往右/往外拉动遮挡纸套，慢慢偷看左上方卡级与反光！
          this.rubX = clamp(pt.x - this.dragStart.x, -40, 210);
          this.rubY = clamp(pt.y - this.dragStart.y, -70, 140);
          const distRub = Math.hypot(Math.max(0, this.rubX), Math.max(0, this.rubY));
          this.rubRatio = clamp(distRub / 145, 0, 1);
          const spd = Math.hypot(dx, dy);
          if (spd > 2) host.V4SFX.rubCard(spd / 12);

          // 搓到 18% 露出伪标卡角时，触发主角直觉心跳共鸣！
          const cur = this.cards[this.cardIdx];
          if (cur?.card.isFake && this.rubRatio >= 0.18 && !this.pulsedFake) {
            this.pulsedFake = true;
            this.shake = 7;
            host.V4SFX.pulseFake();
            host.V4SFX.vibrate([22, 55, 28]);
            if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
          }
          if (this.rubRatio >= 0.62) {
            this.dragging = false;
            this._completeReveal();
          }
        }
      });
      const finishDrag = () => {
        if (!this.dragging) return;
        this.dragging = false;
        if (this.phase === 'rub' && !this.revealed) {
          if (this.rubRatio >= 0.44) {
            this._completeReveal();
          } else {
            // 没搓够，轻弹回遮盖位（让玩家可以反复搓边偷瞄！）
            this.rubX = 0;
            this.rubY = 0;
            this.rubRatio = 0;
          }
        }
      };
      this.canvas.addEventListener('pointerup', finishDrag);
      this.canvas.addEventListener('pointercancel', finishDrag);
    }

    step(dt) {
      const cdt = Math.min(0.033, dt);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - cdt * 26);
      if (this.tearFly > 0) this.tearFly = Math.min(1, this.tearFly + cdt * 3.2);
      if (this.revealPop > 0) this.revealPop = Math.min(1, this.revealPop + cdt * 3.6);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.age += cdt;
        p.vy += 320 * cdt;
        p.x += p.vx * cdt;
        p.y += p.vy * cdt;
        if (p.age >= p.life) this.particles.splice(i, 1);
      }
    }

    draw(now) {
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      // 小卖部木桌背景
      const kiosk = host.V4Cards.images.kiosk;
      if (kiosk) {
        const sc = Math.max(this.W / kiosk.width, this.H / kiosk.height);
        const bw = kiosk.width * sc;
        const bh = kiosk.height * sc;
        g.drawImage(kiosk, (this.W - bw) * 0.5, (this.H - bh) * 0.5, bw, bh);
      } else {
        g.fillStyle = '#2d1c14';
        g.fillRect(0, 0, this.W, this.H);
      }
      g.fillStyle = 'rgba(16, 10, 8, 0.48)';
      g.fillRect(0, 0, this.W, this.H);

      const sx = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      const sy = this.shake ? (Math.random() - 0.5) * this.shake : 0;
      g.save();
      g.translate(sx, sy);

      if (this.phase === 'tear') {
        this._drawTearPhase(g, now);
      } else if (this.phase === 'rub') {
        this._drawRubPhase(g, now);
      }

      for (const p of this.particles) {
        const a = 1 - p.age / p.life;
        g.save();
        g.globalAlpha = a;
        g.fillStyle = p.color;
        g.translate(p.x, p.y);
        g.rotate(p.age * 10);
        g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.65);
        g.restore();
      }
      g.restore();
    }

    _drawTearPhase(g, now) {
      const pw = 196;
      const ph = 292;
      const cx = this.W * 0.5;
      const cy = this.H * 0.52;
      const x0 = cx - pw * 0.5;
      const y0 = cy - ph * 0.5;
      const tearY = y0 + 52;
      const packImg = host.V4Cards.images[this.packType.art] || host.V4Cards.images.pack;

      // 袋身暖光
      const rad = g.createRadialGradient(cx, cy, 20, cx, cy, 185);
      rad.addColorStop(0, 'rgba(255, 206, 108, 0.32)');
      rad.addColorStop(1, 'rgba(255, 206, 108, 0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, this.W, this.H);

      // 下半袋体
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.65)';
      g.shadowBlur = 24;
      g.shadowOffsetY = 12;
      g.beginPath();
      g.rect(x0, tearY, pw, ph - 52);
      g.clip();
      if (packImg) g.drawImage(packImg, x0, y0, pw, ph);
      else {
        g.fillStyle = '#8b241c';
        g.fillRect(x0, y0, pw, ph);
      }
      g.restore();

      // 撕开裂缝透出的内部卡背微光
      if (this.tearProgress > 0.04) {
        g.fillStyle = '#ffe99c';
        g.fillRect(x0 + 6, tearY - 2, (pw - 12) * this.tearProgress, 5);
      }

      // 上半撕裂封口（随进度向右上方真实掀卷飞离！）
      g.save();
      const flyOffX = this.tearFly * 190;
      const flyOffY = -this.tearFly * 95;
      const pivotX = x0 + pw;
      const pivotY = tearY;
      g.translate(pivotX + flyOffX, pivotY + flyOffY);
      g.rotate(this.tearProgress * 0.24 + this.tearFly * 0.6);
      g.translate(-pivotX, -pivotY);
      g.globalAlpha = 1 - this.tearFly;
      g.beginPath();
      g.rect(x0, y0, pw, 52);
      g.clip();
      if (packImg) g.drawImage(packImg, x0, y0, pw, ph);
      else {
        g.fillStyle = '#a62e24';
        g.fillRect(x0, y0, pw, 52);
      }
      g.restore();

      // 引导虚线 + 动态向右划手势提示
      if (this.tearFly === 0) {
        g.save();
        g.strokeStyle = '#fff5bd';
        g.lineWidth = 2.5;
        g.setLineDash([7, 5]);
        g.beginPath();
        g.moveTo(x0 - 8, tearY);
        g.lineTo(x0 + pw + 8, tearY);
        g.stroke();
        g.setLineDash([]);

        const handProg = (now % 1500) / 1500;
        const hx = x0 + Math.max(this.tearProgress, handProg) * pw;
        g.fillStyle = '#ffd557';
        g.beginPath();
        g.roundRect(hx - 36, tearY - 30, 72, 22, 11);
        g.fill();
        g.font = '900 11px "PingFang SC","Microsoft YaHei",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#2b1404';
        g.fillText('向右撕开 »', hx, tearY - 19);
        g.restore();
      }
    }

    _drawRubPhase(g, now) {
      const cur = this.cards[this.cardIdx];
      if (!cur) return;
      const cw = 204;
      const ch = 286;
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;
      const gr = host.V4Cards.GRADE_MAP[cur.card.grade];

      // 剩余未搓的卡叠在底下营造真实一叠卡厚度！
      const remain = this.cards.length - this.cardIdx - 1;
      for (let i = Math.min(3, remain); i >= 1; i--) {
        g.save();
        g.translate(cx - i * 4, cy + i * 5);
        g.rotate(-i * 0.03);
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }

      // 揭晓光晕（高阶卡 / 伪标卡有明显气氛！）
      if (this.revealed || (cur.card.isFake && this.pulsedFake)) {
        const glowColor = cur.card.isFake ? '#ffbe3d' : (gr.glow || '#fff3cc');
        const rPulse = 145 + Math.sin(now * 0.008) * 14;
        const rad = g.createRadialGradient(cx, cy, 30, cx, cy, rPulse);
        rad.addColorStop(0, glowColor + '66');
        rad.addColorStop(1, glowColor + '00');
        g.fillStyle = rad;
        g.fillRect(0, 0, this.W, this.H);
      }

      // 当前这张真实卡面（在底层，等你搓开遮挡卡一点点露出真容！）
      const popScale = this.revealed ? 1 + Math.sin(this.revealPop * Math.PI) * 0.09 : 1;
      g.save();
      g.translate(cx, cy);
      g.scale(popScale, popScale);
      g.shadowColor = 'rgba(0,0,0,0.6)';
      g.shadowBlur = 22;
      const faceTex = host.V4Cards.renderCardTexture(cur.card, { peelStage: cur.peelStage, showAnomaly: true });
      g.drawImage(faceTex, -cw * 0.5, -ch * 0.5, cw, ch);

      // 搓角偷瞄高光（搓开一角时边框工艺光泽闪过）
      if (!this.revealed && this.rubRatio > 0.06 && (gr.idx >= 2 || cur.card.isFake)) {
        g.save();
        g.globalAlpha = clamp(this.rubRatio * 1.4, 0, 0.85);
        g.strokeStyle = cur.card.isFake ? '#ffcf54' : gr.glow;
        g.lineWidth = 4;
        g.strokeRect(-cw * 0.5 + 2, -ch * 0.5 + 2, cw - 4, ch - 4);
        g.restore();
      }
      g.restore();

      // 覆盖在上面的「遮挡卡背」（随你手指搓动向右下方平移错开，露出左上角卡级和边光！）
      if (!this.revealed) {
        g.save();
        const coverOffX = Math.max(0, this.rubX);
        const coverOffY = Math.max(0, this.rubY * 0.85);
        const rot = coverOffX * 0.0012;
        g.translate(cx + coverOffX, cy + coverOffY);
        g.rotate(rot);
        g.shadowColor = 'rgba(0,0,0,0.65)';
        g.shadowBlur = 16;
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);

        // 搓卡提示箭头（仅未拖动时出现）
        if (this.rubRatio < 0.05) {
          const shift = Math.sin(now * 0.006) * 7;
          g.fillStyle = 'rgba(18, 12, 16, 0.78)';
          g.beginPath();
          g.roundRect(-64, -15, 128, 30, 15);
          g.fill();
          g.strokeStyle = '#ffd96e';
          g.lineWidth = 1.6;
          g.stroke();
          g.font = '900 12px "PingFang SC","Microsoft YaHei",sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = '#fff5cc';
          g.fillText(`按住向右下慢搓 ↘`, shift * 0.4, 0.5);
        }
        g.restore();
      }
    }
  }

  /* ============================================================
   * 2. 亲手「搓拭揭漆」觉醒仪式（全屏刮刮乐 destination-out）
   * ============================================================ */
  class PeelRitual {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.maskCanvas = document.createElement('canvas');
      this.maskCanvas.width = 240;
      this.maskCanvas.height = 336;
      this.mg = this.maskCanvas.getContext('2d');
      // 24x34 纯逻辑擦除网格，彻底避免 file:// 下 getImageData 跨源报错且零开销
      this.gridW = 24;
      this.gridH = 34;
      this.grid = new Uint8Array(this.gridW * this.gridH);
      this.card = null;
      this.fromStage = 0;
      this.toStage = 1;
      this.scratched = false;
      this.done = false;
      this.progress = 0;
      this.dragging = false;
      this.flakes = [];
      this.burstAge = 0;

      this.W = 280;
      this.H = 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this._bindEvents();
    }

    open(card, fromStage, toStage) {
      this.card = card;
      this.fromStage = fromStage;
      this.toStage = Math.min(3, toStage);
      this.done = false;
      this.progress = 0;
      this.grid.fill(0);
      this.flakes = [];
      this.burstAge = 0;

      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 280;
      this.H = rect.height || 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);

      // 把当前阶段的“假漆/旧涂层”绘制到可擦除遮罩层
      this.mg.globalCompositeOperation = 'source-over';
      this.mg.clearRect(0, 0, 240, 336);
      const topTex = host.V4Cards.renderCardTexture(card, {
        peelStage: fromStage,
        showAnomaly: true
      });
      this.mg.drawImage(topTex, 0, 0, 240, 336);
      if (this.callbacks.onProgress) this.callbacks.onProgress(0, false);
    }

    instantComplete() {
      if (!this.card || this.done) return;
      this.mg.clearRect(0, 0, 240, 336);
      this._finish();
    }

    _finish() {
      if (this.done) return;
      this.done = true;
      this.progress = 1;
      this.burstAge = 0.01;
      host.V4SFX.awaken();
      host.V4SFX.vibrate([30, 50, 60]);
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 70 + Math.random() * 190;
        this.flakes.push({
          x: this.W * 0.5,
          y: this.H * 0.5,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 40,
          r: 2.5 + Math.random() * 4,
          color: i % 2 ? '#ffe478' : '#ffffff',
          age: 0,
          life: 0.75 + Math.random() * 0.3
        });
      }
      if (this.callbacks.onProgress) this.callbacks.onProgress(1, true);
    }

    _scratchAt(clientX, clientY) {
      if (!this.card || this.done) return;
      const rect = this.canvas.getBoundingClientRect();
      const lx = clientX - rect.left;
      const ly = clientY - rect.top;
      const cw = 236;
      const ch = 330;
      const ox = (this.W - cw) * 0.5;
      const oy = (this.H - ch) * 0.5;
      const mx = ((lx - ox) / cw) * 240;
      const my = ((ly - oy) / ch) * 336;
      if (mx < -18 || mx > 258 || my < -18 || my > 354) return;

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

      host.V4SFX.scratchPaint();
      // 脱落的灰色旧漆屑 + 金粉
      for (let i = 0; i < 3; i++) {
        this.flakes.push({
          x: lx + (Math.random() - 0.5) * 16,
          y: ly + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 70,
          vy: 20 + Math.random() * 80,
          r: 2 + Math.random() * 2.8,
          color: i === 0 ? '#ffd86b' : '#b8b09c',
          age: 0,
          life: 0.42
        });
      }

      // 更新 24x34 擦除网格（半径 30px 对应约 3 格）
      const gxCenter = (mx / 240) * this.gridW;
      const gyCenter = (my / 336) * this.gridH;
      const rGrid = 2.9;
      for (let gy = Math.max(0, Math.floor(gyCenter - rGrid)); gy <= Math.min(this.gridH - 1, Math.ceil(gyCenter + rGrid)); gy++) {
        for (let gx = Math.max(0, Math.floor(gxCenter - rGrid)); gx <= Math.min(this.gridW - 1, Math.ceil(gxCenter + rGrid)); gx++) {
          const ddx = gx + 0.5 - gxCenter;
          const ddy = gy + 0.5 - gyCenter;
          if (ddx * ddx + ddy * ddy <= rGrid * rGrid) {
            this.grid[gy * this.gridW + gx] = 1;
          }
        }
      }
      let cleared = 0;
      for (let i = 0; i < this.grid.length; i++) cleared += this.grid[i];
      this.progress = clamp(cleared / this.grid.length, 0, 1);
      if (this.callbacks.onProgress) this.callbacks.onProgress(this.progress, false);
      if (this.progress >= 0.48) {
        this.mg.clearRect(0, 0, 240, 336);
        this._finish();
      }
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.card || this.done) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.dragging = true;
        this._scratchAt(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        this._scratchAt(e.clientX, e.clientY);
      });
      const stop = () => { this.dragging = false; };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }

    step(dt) {
      const cdt = Math.min(0.033, dt);
      if (this.burstAge > 0 && this.burstAge < 1) {
        this.burstAge = Math.min(1, this.burstAge + cdt * 2.2);
      }
      for (let i = this.flakes.length - 1; i >= 0; i--) {
        const f = this.flakes[i];
        f.age += cdt;
        f.vy += 240 * cdt;
        f.x += f.vx * cdt;
        f.y += f.vy * cdt;
        if (f.age >= f.life) this.flakes.splice(i, 1);
      }
    }

    draw(now) {
      if (!this.card) return;
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      const cw = 236;
      const ch = 330;
      const ox = (this.W - cw) * 0.5;
      const oy = (this.H - ch) * 0.5;

      // 底层觉醒光环
      const glow = 0.25 + this.progress * 0.75;
      const rad = g.createRadialGradient(this.W * 0.5, this.H * 0.5, 30, this.W * 0.5, this.H * 0.5, 195);
      rad.addColorStop(0, `rgba(255, 212, 82, ${glow * 0.65})`);
      rad.addColorStop(1, 'rgba(255, 212, 82, 0)');
      g.fillStyle = rad;
      g.fillRect(0, 0, this.W, this.H);

      const sc = this.done ? 1 + Math.sin(this.burstAge * Math.PI) * 0.08 : 1;
      g.save();
      g.translate(this.W * 0.5, this.H * 0.5);
      g.scale(sc, sc);

      // 1. 底层：揭漆后显露的高阶/真身卡面！
      const underTex = host.V4Cards.renderCardTexture(this.card, {
        peelStage: this.toStage,
        showAnomaly: false
      });
      g.shadowColor = this.done ? '#ffbe2e' : 'rgba(0,0,0,0.65)';
      g.shadowBlur = this.done ? 28 : 16;
      g.drawImage(underTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      // 2. 顶层：正在被手指一点点擦掉的假漆遮罩！
      if (!this.done) {
        g.drawImage(this.maskCanvas, -cw * 0.5, -ch * 0.5, cw, ch);
      }

      // 动态金色扫光（觉醒完成时流光溢彩！）
      if (this.done) {
        const sweep = ((now * 0.0012) % 1.6) - 0.3;
        g.save();
        g.beginPath();
        g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 12);
        g.clip();
        const sg = g.createLinearGradient(-cw * 0.5 + sweep * cw * 1.4, -ch * 0.5, -cw * 0.5 + sweep * cw * 1.4 + 60, ch * 0.5);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,250,210,0.45)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = sg;
        g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }
      g.restore();

      for (const f of this.flakes) {
        const a = 1 - f.age / f.life;
        g.save();
        g.globalAlpha = a;
        g.fillStyle = f.color;
        g.fillRect(f.x - f.r * 0.5, f.y - f.r * 0.5, f.r, f.r);
        g.restore();
      }
    }
  }

  host.V4Packs = {
    PACK_TYPES,
    rollPackCards,
    PackExperience,
    PeelRitual
  };
})(globalThis);
