/* 《这卡我炸定了》v4.0 · 满屏沉浸式实体拆包、慢搓卡角 & 亲手搓拭揭漆
 * 透明画布直接叠在原版满屏 kiosk.webp 实景与旋转圣光之上，彻底告别丑陋弹窗套娃！
 */
(function (host) {
  'use strict';

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const fonts = '"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  const PACK_TYPES = [
    {
      id: 'cheap5',
      sub: '梧桐巷  /  平装五毛包',
      name: '五毛平装包',
      price: 5,
      priceText: '5 毛',
      count: 3,
      art: 'pack',
      note: 'N / R / NR 为主 · 偶混 0 战力伪标残卡'
    },
    {
      id: 'foil10',
      sub: '沈婆婆压箱  /  精装闪卡包',
      name: '一元闪卡包',
      price: 10,
      priceText: '1 块',
      count: 4,
      art: 'packsky',
      note: '保底 NR+ · 可搓出 HR / PR / UR / SP / MR'
    }
  ];

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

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
      out.push({ card: pickUnique(byGrades(['N', 'R'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['N', 'R', 'NR'])), peelStage: 0 });
      const r = Math.random();
      if (r < 0.45) out.push({ card: pickUnique(fakes), peelStage: 0 });
      else if (r < 0.8) out.push({ card: pickUnique(byGrades(['NR', 'SR'])), peelStage: 0 });
      else out.push({ card: pickUnique(byGrades(['HR', 'R'])), peelStage: 0 });
    } else {
      out.push({ card: pickUnique(byGrades(['R', 'NR'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['NR', 'SR'])), peelStage: 0 });
      out.push({ card: pickUnique(byGrades(['SR', 'HR', 'PR'])), peelStage: 0 });
      const r = Math.random();
      if (r < 0.3) out.push({ card: pickUnique(fakes), peelStage: 0 });
      else if (r < 0.58) out.push({ card: pickUnique(byGrades(['HR', 'PR'])), peelStage: 0 });
      else if (r < 0.85) out.push({ card: pickUnique(byGrades(['UR', 'SP'])), peelStage: 0 });
      else out.push({ card: pickUnique(byGrades(['MR', 'UR'])), peelStage: 0 });
    }
    return out;
  }

  class PackExperience {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.phase = 'idle'; // 'preview' | 'tear' | 'rub' | 'done'
      this.packType = PACK_TYPES[0];
      this.cards = [];
      this.cardIdx = 0;

      this.tearProgress = 0;
      this.tearFly = 0;
      this.dragging = false;
      this.dragStart = null;
      this.particles = [];

      this.rubX = 0;
      this.rubY = 0;
      this.rubRatio = 0;
      this.revealed = false;
      this.revealPop = 0;
      this.pulsedFake = false;
      this.shake = 0;

      this.W = 360;
      this.H = 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.resize();
      this._bindEvents();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 360;
      this.H = rect.height || 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);
    }

    showShelfPreview(packType) {
      this.packType = packType;
      this.phase = 'preview';
      this.tearProgress = 0;
      this.tearFly = 0;
      this.particles = [];
      this.cards = [];
      this.cardIdx = 0;
      this.revealed = false;
      if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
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
      if (this.phase === 'tear') this._completeTear();
      else if (this.phase === 'rub') {
        if (!this.revealed) this._completeReveal();
        else this.nextCard();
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
        this.showShelfPreview(this.packType);
      }
    }

    _stateSnapshot() {
      return {
        phase: this.phase,
        packType: this.packType,
        cardIdx: this.cardIdx,
        total: this.cards.length,
        current: this.cards[this.cardIdx] || null,
        revealed: this.revealed,
        rubRatio: this.rubRatio,
        pulsedFake: this.pulsedFake
      };
    }

    _spawnFoilBits(x, y, color = '#ffe59c', count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 55 + Math.random() * 145;
        this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 45, size: 2.5 + Math.random() * 3.5, color, age: 0, life: 0.45 + Math.random() * 0.35 });
      }
    }

    _completeTear() {
      if (this.phase !== 'tear') return;
      this.tearProgress = 1;
      this.tearFly = 0.01;
      host.V4SFX.tearFoil(0.45);
      host.V4SFX.vibrate(25);
      this._spawnFoilBits(this.W * 0.5, this.H * 0.24, '#ffe89e', 24);
      setTimeout(() => {
        if (this.phase === 'tear') {
          this.phase = 'rub';
          host.V4SFX.clack(false, 0.5);
          if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
        }
      }, 320);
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
        return { x: ((e.clientX - rect.left) / rect.width) * this.W, y: ((e.clientY - rect.top) / rect.height) * this.H };
      };
      this.canvas.addEventListener('pointerdown', (e) => {
        if (this.phase === 'preview') {
          if (this.callbacks.onRequestBuy) this.callbacks.onRequestBuy();
          return;
        }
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
        const dx = pt.x - this._lastPt.x, dy = pt.y - this._lastPt.y;
        this._lastPt = pt;

        if (this.phase === 'tear' && this.tearFly === 0) {
          const delta = Math.max(0, dx) / (this.W * 0.48);
          if (delta > 0.006) {
            this.tearProgress = clamp(this.tearProgress + delta, 0, 1);
            host.V4SFX.tearFoil(delta);
            this._spawnFoilBits(this.W * 0.24 + this.tearProgress * this.W * 0.52, this.H * 0.22, '#ffd778', 2);
            if (this.tearProgress >= 0.76) { this.dragging = false; this._completeTear(); }
          }
        } else if (this.phase === 'rub' && !this.revealed) {
          this.rubX = clamp(pt.x - this.dragStart.x, -36, 210);
          this.rubY = clamp(pt.y - this.dragStart.y, -64, 145);
          this.rubRatio = clamp(Math.hypot(Math.max(0, this.rubX), Math.max(0, this.rubY)) / 145, 0, 1);
          const spd = Math.hypot(dx, dy);
          if (spd > 2) host.V4SFX.rubCard(spd / 12);

          const cur = this.cards[this.cardIdx];
          if (cur?.card.isFake && this.rubRatio >= 0.18 && !this.pulsedFake) {
            this.pulsedFake = true;
            this.shake = 7;
            host.V4SFX.pulseFake();
            host.V4SFX.vibrate([22, 55, 28]);
            if (this.callbacks.onStateChange) this.callbacks.onStateChange(this._stateSnapshot());
          }
          if (this.rubRatio >= 0.62) { this.dragging = false; this._completeReveal(); }
        }
      });
      const finishDrag = () => {
        if (!this.dragging) return;
        this.dragging = false;
        if (this.phase === 'rub' && !this.revealed) {
          if (this.rubRatio >= 0.44) this._completeReveal();
          else { this.rubX = 0; this.rubY = 0; this.rubRatio = 0; }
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
        const p = this.particles[i]; p.age += cdt; p.vy += 320 * cdt; p.x += p.vx * cdt; p.y += p.vy * cdt;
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
        const a = 1 - p.age / p.life;
        g.save(); g.globalAlpha = a; g.fillStyle = p.color;
        g.translate(p.x, p.y); g.rotate(p.age * 10);
        g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.65);
        g.restore();
      }
      g.restore();
    }

    _drawPackBag(g, now, tearingMode) {
      const pw = Math.min(238, this.H * 0.62);
      const ph = pw * 1.48;
      const cx = this.W * 0.5;
      const cy = this.H * 0.52 + (tearingMode ? 0 : Math.sin(now * 0.0022) * 3.5);
      const tilt = tearingMode ? -0.04 : -0.07 + Math.sin(now * 0.0018) * 0.015;
      const x0 = -pw * 0.5, y0 = -ph * 0.5;
      const tearY = y0 + ph * 0.145;
      const packImg = host.V4Cards.images[this.packType.art] || host.V4Cards.images.pack;

      g.save();
      g.translate(cx, cy);
      g.rotate(tilt);

      // 下半袋体（带锯齿撕口与真实厚重阴影，复刻原版 tiny-pack.png！）
      g.save();
      g.shadowColor = 'rgba(12, 3, 2, 0.72)';
      g.shadowBlur = 18;
      g.shadowOffsetX = 4;
      g.shadowOffsetY = 14;
      g.beginPath();
      g.rect(x0, tearY, pw, ph - ph * 0.145);
      g.clip();
      if (packImg) g.drawImage(packImg, x0, y0, pw, ph);
      g.restore();

      // 铝箔扫光
      if (!tearingMode || this.tearProgress < 0.1) {
        const sw = ((now * 0.00055) % 1.8) - 0.4;
        g.save();
        g.globalCompositeOperation = 'screen';
        g.beginPath(); g.rect(x0 + 10, y0 + 10, pw - 20, ph - 20); g.clip();
        const sg = g.createLinearGradient(x0 + sw * pw, y0, x0 + sw * pw + 55, y0 + ph);
        sg.addColorStop(0, '#fff0'); sg.addColorStop(0.5, '#fff6d255'); sg.addColorStop(1, '#fff0');
        g.fillStyle = sg; g.fillRect(x0, y0, pw, ph);
        g.restore();
      }

      if (this.tearProgress > 0.04) {
        g.fillStyle = '#fff5bd';
        g.shadowColor = '#ffd25a'; g.shadowBlur = 10;
        g.fillRect(x0 + 6, tearY - 2, (pw - 12) * this.tearProgress, 5);
        g.shadowBlur = 0;
      }

      // 上半撕裂封口
      g.save();
      const flyX = this.tearFly * 180, flyY = -this.tearFly * 95;
      g.translate(x0 + pw + flyX, tearY + flyY);
      g.rotate(this.tearProgress * 0.25 + this.tearFly * 0.58);
      g.translate(-(x0 + pw), -tearY);
      g.globalAlpha = 1 - this.tearFly;
      g.beginPath(); g.rect(x0, y0, pw, ph * 0.145 + 1); g.clip();
      if (packImg) g.drawImage(packImg, x0, y0, pw, ph);
      g.restore();

      // 原版同款虚线撕口 + 琥珀标签
      if (this.tearFly === 0) {
        g.strokeStyle = '#ffd990';
        g.lineWidth = 2;
        g.setLineDash([7, 5]);
        g.beginPath(); g.moveTo(x0 - 10, tearY); g.lineTo(x0 + pw + 10, tearY); g.stroke();
        g.setLineDash([]);

        const tagW = 86, tagH = 24;
        const tx = x0 + pw - tagW + 8 + this.tearProgress * 14;
        g.fillStyle = '#ffc660';
        g.beginPath(); g.roundRect(tx, tearY - 14, tagW, tagH, 3); g.fill();
        g.font = `900 12px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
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
      const cx = this.W * 0.5, cy = this.H * 0.51;
      const gr = host.V4Cards.GRADE_MAP[cur.card.grade];

      // 剩余卡堆厚度感
      const remain = this.cards.length - this.cardIdx - 1;
      for (let i = Math.min(3, remain); i >= 1; i--) {
        g.save();
        g.translate(cx - i * 4, cy + i * 5);
        g.rotate(-i * 0.032);
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }

      if (this.revealed || (cur.card.isFake && this.pulsedFake)) {
        const glowColor = cur.card.isFake ? '#ffbe3d' : gr.glow;
        const rad = g.createRadialGradient(cx, cy, 24, cx, cy, 175 + Math.sin(now * 0.008) * 12);
        rad.addColorStop(0, glowColor + '66');
        rad.addColorStop(1, glowColor + '00');
        g.fillStyle = rad; g.fillRect(0, 0, this.W, this.H);
      }

      const popScale = this.revealed ? 1 + Math.sin(this.revealPop * Math.PI) * 0.08 : 1;
      g.save();
      g.translate(cx, cy);
      g.scale(popScale, popScale);
      g.shadowColor = 'rgba(0,0,0,0.65)'; g.shadowBlur = 22;
      const faceTex = host.V4Cards.renderCardTexture(cur.card, { peelStage: cur.peelStage, showAnomaly: true });
      g.drawImage(faceTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.restore();

      if (!this.revealed) {
        g.save();
        const ox = Math.max(0, this.rubX), oy = Math.max(0, this.rubY * 0.85);
        g.translate(cx + ox, cy + oy);
        g.rotate(ox * 0.0012);
        g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 16;
        const backTex = host.V4Cards.renderCardTexture(cur.card, { back: true });
        g.drawImage(backTex, -cw * 0.5, -ch * 0.5, cw, ch);

        if (this.rubRatio < 0.05) {
          g.fillStyle = '#0e1726e8';
          g.strokeStyle = '#ffce62'; g.lineWidth = 1.4;
          g.beginPath(); g.roundRect(-62, -16, 124, 32, 4); g.fill(); g.stroke();
          g.font = `900 12px ${fonts}`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillStyle = '#ffefbd'; g.fillText('向右下慢搓卡角', 0, 0.5);
        }
        g.restore();
      }
    }
  }

  class PeelRitual {
    constructor(canvas, callbacks = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.callbacks = callbacks;
      this.maskCanvas = document.createElement('canvas');
      this.maskCanvas.width = 240;
      this.maskCanvas.height = 336;
      this.mg = this.maskCanvas.getContext('2d');
      this.gridW = 24; this.gridH = 34;
      this.grid = new Uint8Array(this.gridW * this.gridH);
      this.card = null;
      this.fromStage = 0; this.toStage = 1;
      this.done = false; this.progress = 0;
      this.dragging = false; this.flakes = []; this.burstAge = 0;
      this.W = 300; this.H = 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this._bindEvents();
    }

    open(card, fromStage, toStage) {
      this.card = card;
      this.fromStage = fromStage;
      this.toStage = Math.min(3, toStage);
      this.done = false; this.progress = 0;
      this.grid.fill(0); this.flakes = []; this.burstAge = 0;

      const rect = this.canvas.getBoundingClientRect();
      this.W = rect.width || 300; this.H = rect.height || 380;
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1.5);
      this.canvas.width = Math.round(this.W * this.dpr);
      this.canvas.height = Math.round(this.H * this.dpr);

      this.mg.globalCompositeOperation = 'source-over';
      this.mg.clearRect(0, 0, 240, 336);
      const topTex = host.V4Cards.renderCardTexture(card, { peelStage: fromStage, showAnomaly: true });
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
      this.done = true; this.progress = 1; this.burstAge = 0.01;
      host.V4SFX.awaken(); host.V4SFX.vibrate([30, 50, 60]);
      for (let i = 0; i < 36; i++) {
        const a = Math.random() * Math.PI * 2, v = 70 + Math.random() * 190;
        this.flakes.push({ x: this.W * 0.5, y: this.H * 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2.5 + Math.random() * 4, color: i % 2 ? '#ffe478' : '#fff', age: 0, life: 0.75 + Math.random() * 0.3 });
      }
      if (this.callbacks.onProgress) this.callbacks.onProgress(1, true);
    }

    _scratchAt(clientX, clientY) {
      if (!this.card || this.done) return;
      const rect = this.canvas.getBoundingClientRect();
      const lx = ((clientX - rect.left) / rect.width) * this.W;
      const ly = ((clientY - rect.top) / rect.height) * this.H;
      const cw = 236, ch = 330;
      const ox = (this.W - cw) * 0.5, oy = (this.H - ch) * 0.5;
      const mx = ((lx - ox) / cw) * 240, my = ((ly - oy) / ch) * 336;
      if (mx < -18 || mx > 258 || my < -18 || my > 354) return;

      this.mg.save();
      this.mg.globalCompositeOperation = 'destination-out';
      const grad = this.mg.createRadialGradient(mx, my, 6, mx, my, 30);
      grad.addColorStop(0, 'rgba(0,0,0,1)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.95)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      this.mg.fillStyle = grad;
      this.mg.beginPath(); this.mg.arc(mx, my, 30, 0, Math.PI * 2); this.mg.fill();
      this.mg.restore();

      host.V4SFX.scratchPaint();
      for (let i = 0; i < 3; i++) {
        this.flakes.push({ x: lx + (Math.random() - 0.5) * 16, y: ly + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 70, vy: 20 + Math.random() * 80, r: 2 + Math.random() * 2.8, color: i === 0 ? '#ffd86b' : '#b8b09c', age: 0, life: 0.42 });
      }

      const gxC = (mx / 240) * this.gridW, gyC = (my / 336) * this.gridH, rG = 2.9;
      for (let gy = Math.max(0, Math.floor(gyC - rG)); gy <= Math.min(this.gridH - 1, Math.ceil(gyC + rG)); gy++) {
        for (let gx = Math.max(0, Math.floor(gxC - rG)); gx <= Math.min(this.gridW - 1, Math.ceil(gxC + rG)); gx++) {
          if ((gx + 0.5 - gxC) ** 2 + (gy + 0.5 - gyC) ** 2 <= rG * rG) this.grid[gy * this.gridW + gx] = 1;
        }
      }
      let cleared = 0;
      for (let i = 0; i < this.grid.length; i++) cleared += this.grid[i];
      this.progress = clamp(cleared / this.grid.length, 0, 1);
      if (this.callbacks.onProgress) this.callbacks.onProgress(this.progress, false);
      if (this.progress >= 0.48) { this.mg.clearRect(0, 0, 240, 336); this._finish(); }
    }

    _bindEvents() {
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.card || this.done) return;
        this.canvas.setPointerCapture(e.pointerId);
        this.dragging = true; this._scratchAt(e.clientX, e.clientY);
      });
      this.canvas.addEventListener('pointermove', (e) => { if (this.dragging) this._scratchAt(e.clientX, e.clientY); });
      const stop = () => { this.dragging = false; };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);
    }

    step(dt) {
      const cdt = Math.min(0.033, dt);
      if (this.burstAge > 0 && this.burstAge < 1) this.burstAge = Math.min(1, this.burstAge + cdt * 2.2);
      for (let i = this.flakes.length - 1; i >= 0; i--) {
        const f = this.flakes[i]; f.age += cdt; f.vy += 240 * cdt; f.x += f.vx * cdt; f.y += f.vy * cdt;
        if (f.age >= f.life) this.flakes.splice(i, 1);
      }
    }

    draw(now) {
      if (!this.card) return;
      const g = this.g;
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      g.clearRect(0, 0, this.W, this.H);

      const cw = 236, ch = 330;
      const sc = this.done ? 1 + Math.sin(this.burstAge * Math.PI) * 0.08 : 1;
      g.save();
      g.translate(this.W * 0.5, this.H * 0.5);
      g.scale(sc, sc);

      const underTex = host.V4Cards.renderCardTexture(this.card, { peelStage: this.toStage, showAnomaly: false });
      g.shadowColor = this.done ? '#ffbe2e' : 'rgba(0,0,0,0.72)';
      g.shadowBlur = this.done ? 30 : 18;
      g.drawImage(underTex, -cw * 0.5, -ch * 0.5, cw, ch);
      g.shadowBlur = 0;

      if (!this.done) g.drawImage(this.maskCanvas, -cw * 0.5, -ch * 0.5, cw, ch);

      if (this.done) {
        const sweep = ((now * 0.0012) % 1.6) - 0.3;
        g.save();
        g.beginPath(); g.roundRect(-cw * 0.5, -ch * 0.5, cw, ch, 12); g.clip();
        const sg = g.createLinearGradient(-cw * 0.5 + sweep * cw * 1.4, -ch * 0.5, -cw * 0.5 + sweep * cw * 1.4 + 60, ch * 0.5);
        sg.addColorStop(0, '#fff0'); sg.addColorStop(0.5, '#fffad266'); sg.addColorStop(1, '#fff0');
        g.fillStyle = sg; g.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        g.restore();
      }
      g.restore();

      for (const f of this.flakes) {
        const a = 1 - f.age / f.life;
        g.save(); g.globalAlpha = a; g.fillStyle = f.color;
        g.fillRect(f.x - f.r * 0.5, f.y - f.r * 0.5, f.r, f.r);
        g.restore();
      }
    }
  }

  host.V4Packs = { PACK_TYPES, rollPackCards, PackExperience, PeelRitual };
})(globalThis);
