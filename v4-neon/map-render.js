/* 《这卡我炸定了》v6.0.0 · 四幕 12 战真实放大世界地图 Canvas 渲染器
 * 挂载：window.V4MapRenderer / globalThis.V4MapRenderer
 * 核心特性：
 * - 四级真实空间尺度平滑切换 & 通关自动 Zoom-Out：
 *   Act 1 梧桐老小区 (200m) → Act 2 青藤老街区 (2km) → Act 3 江城省市赛馆 (30km) → Act 4 云端国运天擂 (苍穹视野)
 * - 加载 r0.webp ~ r9.webp 10 张零裂缝独立高清立绘（含矢量剪影安全兜底，100% 离线零跨域报错）
 * - P5 倾斜 S+/S/A/B 评级印章、主被动冲突事件印章、苍穹国运金雷裂隙流光与 5人→6200万直播热浪
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const fonts = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  const AMBIENT_LIGHTS = [
    { x: 0.52, y: 0.86, r: 0.09, color: [255, 194, 88],  alpha: 0.34, act: 1, pulse: 2.1 },
    { x: 0.77, y: 0.82, r: 0.10, color: [255, 146, 74],  alpha: 0.24, act: 1, pulse: 1.5 },
    { x: 0.30, y: 0.89, r: 0.06, color: [255, 206, 118], alpha: 0.20, act: 1, pulse: 1.7 },
    { x: 0.63, y: 0.56, r: 0.10, color: [255, 178, 86],  alpha: 0.26, act: 2, pulse: 2.3 },
    { x: 0.73, y: 0.41, r: 0.11, color: [255, 224, 140], alpha: 0.26, act: 2, pulse: 1.6 },
    { x: 0.31, y: 0.30, r: 0.09, color: [255, 202, 92],  alpha: 0.24, act: 3, pulse: 1.8 },
    { x: 0.82, y: 0.23, r: 0.11, color: [126, 234, 218], alpha: 0.28, act: 3, pulse: 1.4 },
    { x: 0.53, y: 0.115, r: 0.18, color: [255, 208, 92], alpha: 0.36, act: 4, pulse: 1.2 },
    { x: 0.81, y: 0.095, r: 0.16, color: [230, 36, 54],  alpha: 0.32, act: 4, pulse: 1.9 }
  ];

  const NODE_EVENT_TAGS = {
    n1_aman: '首拍!',
    n1_shitou: '堵门!',
    n1_xiaran: '院王战!',
    n2_feizai: '护短!',
    n2_baiyan: '鉴卡!',
    n2_luzheng: '馆主战!',
    n3_zhouhuang: '打脸!',
    n3_yexiao: '高倍擂!',
    n3_qinyue: '省总决!',
    n4_yamata: '国运匣!',
    n4_anubis: '神域战!',
    n4_thor: '定国运!'
  };

  function drawMangaPlate(g, x, y, w, h, skew, fill, innerStroke, opts = {}) {
    const s = skew || 5;
    const sx = opts.shadowX ?? 2.8;
    const sy = opts.shadowY ?? 3.2;
    const inkWidth = opts.inkWidth ?? 2.4;

    g.beginPath();
    g.moveTo(x + s + sx, y + sy);
    g.lineTo(x + w + sx, y + sy);
    g.lineTo(x + w - s + sx, y + h + sy);
    g.lineTo(x + sx, y + h + sy);
    g.closePath();
    g.fillStyle = 'rgba(10, 6, 11, 0.88)';
    g.fill();

    g.beginPath();
    g.moveTo(x + s, y);
    g.lineTo(x + w, y);
    g.lineTo(x + w - s, y + h);
    g.lineTo(x, y + h);
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }

    g.lineJoin = 'round';
    g.strokeStyle = '#110a0d';
    g.lineWidth = inkWidth;
    g.stroke();

    if (innerStroke) {
      const ins = 1.5;
      g.beginPath();
      g.moveTo(x + s + ins * 0.6, y + ins);
      g.lineTo(x + w - ins * 1.1, y + ins);
      g.lineTo(x + w - s - ins * 0.6, y + h - ins);
      g.lineTo(x + ins * 1.1, y + h - ins);
      g.closePath();
      g.strokeStyle = innerStroke;
      g.lineWidth = opts.innerWidth || 1.25;
      g.stroke();
    }
  }

  function drawFourPointSpark(g, x, y, r, fill, ink = '#12090d') {
    g.beginPath();
    g.moveTo(x, y - r);
    g.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
    g.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
    g.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
    g.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    if (ink) {
      g.strokeStyle = ink;
      g.lineWidth = 1.1;
      g.stroke();
    }
  }

  function drawMangaEventStamp(g, cx, bottomY, text, stageW, opts = {}) {
    const isUrgent = !!opts.isUrgent;
    const isRecommended = !!opts.isRecommended;
    const isBoss = !!opts.isBoss;
    const now = opts.now || 0;
    const seed = opts.seed || 0;
    const pulse = (isUrgent || isRecommended) ? 1 + 0.055 * Math.sin(now * 0.0068 + seed) : 1;
    const tilt = isUrgent ? -0.055 : -0.03;

    g.save();
    g.font = `1000 ${isBoss ? 10.5 : 9.8}px ${fonts}`;
    const textW = g.measureText ? g.measureText(text).width : text.length * 10;
    const pw = Math.max(40, Math.ceil(textW) + 16);
    const ph = isBoss ? 18 : 16.5;
    const safeCx = (cx >= -20 && cx <= stageW + 20) ? clamp(cx, pw * 0.5 + 8, stageW - pw * 0.5 - 8) : cx;
    const midY = bottomY - ph * 0.5;

    g.translate(safeCx, midY);
    g.rotate(tilt);
    g.scale(pulse, pulse);

    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const sk = 4;

    const trace = (ox, oy) => {
      g.beginPath();
      g.moveTo(-hw + sk + ox, -hh + oy);
      g.lineTo(hw + ox, -hh + oy);
      g.lineTo(hw - sk + ox, hh + oy);
      g.lineTo(-hw + ox, hh + oy);
      g.closePath();
    };

    trace(2.4, 2.8);
    g.fillStyle = 'rgba(10, 5, 10, 0.90)';
    g.fill();

    const grad = g.createLinearGradient(0, -hh, 0, hh);
    if (isBoss || isUrgent) {
      grad.addColorStop(0, '#ff7738');
      grad.addColorStop(0.5, '#e60012');
      grad.addColorStop(1, '#920810');
    } else {
      grad.addColorStop(0, '#fff29c');
      grad.addColorStop(1, '#e69422');
    }
    trace(0, 0);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = '#12090d';
    g.lineWidth = 2.3;
    g.stroke();

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (isBoss || isUrgent) {
      g.lineWidth = 2.4;
      g.strokeStyle = '#1a0808';
      g.strokeText(text, 0, 0.5);
      g.fillStyle = '#fff3b8';
      g.fillText(text, 0, 0.3);
    } else {
      g.fillStyle = '#1e0c05';
      g.fillText(text, 0, 0.5);
    }
    g.restore();
  }

  function drawP5GradeStamp(g, x, y, grade, stageW, opts = {}) {
    const code = String(grade || '').trim().toUpperCase();
    if (!code) return;
    const isSPlus = code === 'S+';
    const isS = code === 'S';
    const isA = code === 'A';
    const now = opts.now || 0;
    const isRisky = !!opts.riskyCleared;

    const pw = isSPlus ? 28 : 22;
    const ph = isSPlus ? 19 : 17.5;
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const sk = 4;
    const safeX = (x >= -10 && x <= stageW + 10) ? clamp(x, hw + 5, stageW - hw - 5) : x;
    const pulse = isSPlus ? (1 + 0.045 * Math.sin(now * 0.0055)) : 1;

    g.save();
    g.translate(safeX, y);
    g.rotate(-0.18);
    g.scale(pulse, pulse);

    const trace = (ox, oy) => {
      g.beginPath();
      g.moveTo(-hw + sk + ox, -hh + oy);
      g.lineTo(hw + ox, -hh + oy);
      g.lineTo(hw - sk + ox, hh + oy);
      g.lineTo(-hw + ox, hh + oy);
      g.closePath();
    };

    trace(2.2, 2.5);
    g.fillStyle = 'rgba(11, 11, 15, 0.92)';
    g.fill();

    trace(0, 0);
    g.fillStyle = isSPlus ? '#FFD43B' : isS ? '#E60012' : isA ? '#FAF6EE' : '#181822';
    g.fill();
    g.strokeStyle = '#0B0B0F';
    g.lineWidth = 2.2;
    g.stroke();

    g.font = `italic 1000 ${isSPlus ? 11.2 : 11.6}px "Avenir Next Condensed",Impact,${fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = isS ? '#FAF6EE' : (isSPlus || isA) ? '#0B0B0F' : '#FFD43B';
    g.fillText(code, 0.2, 0.5);

    if (isSPlus || isRisky) {
      drawFourPointSpark(g, hw - 1, -hh - 1, 3.8, isRisky ? '#FF5533' : '#FFF8CC', '#0B0B0F');
    }
    g.restore();
  }

  function roundRectPath(g, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    g.beginPath();
    g.moveTo(x + rr, y);
    g.arcTo(x + w, y, x + w, y + h, rr);
    g.arcTo(x + w, y + h, x, y + h, rr);
    g.arcTo(x, y + h, x, y, rr);
    g.arcTo(x, y, x + w, y, rr);
    g.closePath();
  }

  function drawPadlock(g, cx, cy, scale = 1, col = '#d5dbe3', ink = '#121a26') {
    g.save();
    g.translate(cx, cy);
    g.scale(scale, scale);
    g.beginPath();
    g.arc(0, -3.5, 4.2, PI, 0, false);
    g.lineWidth = 2.3;
    g.strokeStyle = ink;
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = col;
    g.stroke();
    g.fillStyle = col;
    g.strokeStyle = ink;
    g.lineWidth = 1.4;
    roundRectPath(g, -6, -2.5, 12, 9.8, 2);
    g.fill();
    g.stroke();
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, 1.3, 1.4, 0, TAU);
    g.fill();
    g.fillRect(-0.7, 2.0, 1.4, 3);
    g.restore();
  }

  function drawLanternEmblem(g, cx, cy, r, now) {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
    g.save();
    g.translate(cx, cy);
    const stripeW = (r * 1.65) / 5;
    const x0 = -r * 0.825;
    const y0 = -r * 0.62;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 === 0 ? '#e60012' : '#fff3dc';
      g.fillRect(x0 + i * stripeW, y0, stripeW + 0.4, r * 0.46);
    }
    g.strokeStyle = '#110a0d';
    g.lineWidth = 1.4;
    g.strokeRect(x0, y0, r * 1.65, r * 0.46);

    const glow = g.createRadialGradient(0, r * 0.24, 1, 0, r * 0.24, r * 0.7);
    glow.addColorStop(0, '#fff9d6');
    glow.addColorStop(0.55, `rgba(255,204,78,${0.86 + pulse * 0.14})`);
    glow.addColorStop(1, '#c45e16');
    g.fillStyle = glow;
    roundRectPath(g, -r * 0.46, -r * 0.05, r * 0.92, r * 0.66, 4);
    g.fill();
    g.strokeStyle = '#2b1206';
    g.lineWidth = 1.3;
    g.stroke();

    g.fillStyle = '#381205';
    g.font = `1000 ${Math.round(r * 0.50)}px ${fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('珍', 0, r * 0.29);
    g.restore();
  }

  class V4MapRenderer {
    constructor(canvas, opts = {}) {
      this.canvas = canvas;
      this.g = canvas.getContext('2d', { alpha: false });
      this.opts = opts || {};

      this.W = 390;
      this.H = 844;
      this.dpr = 2;

      this.mapImg = null;
      this.mapReady = false;
      this.mapNaturalW = 1080;
      this.mapNaturalH = 1920;
      this.mapFadeIn = 0;

      this.rivalPortraits = new Array(10).fill(null);

      this.minZoom = 1.0;
      this.maxZoom = 2.4;
      this.actView = clamp(Number(opts.initialAct) || 1, 1, 4);

      const initPreset = this._getActPreset(this.actView);
      this.camX = initPreset.focusX;
      this.camY = initPreset.focusY;
      this.zoom = initPreset.zoom;
      this.targetCamX = this.camX;
      this.targetCamY = this.camY;
      this.targetZoom = this.zoom;

      this.revealAnim = null;
      this.state = opts.state || null;
      this.hitEntries = [];
      this.hoverId = null;

      this.leaves = this._createLeaves(18);
      this.motes = this._createMotes(18);
      this.timeSec = 0;

      this._pointers = new Map();
      this._dragStart = null;
      this._dragMoved = false;
      this._lastDragEndedAt = 0;
      this._pinchStartDist = 0;
      this._pinchStartZoom = 1;
      this._boundHandlers = [];

      this._loadAssets();
      this.resize();
      this.setActZoom(this.actView, { immediate: true });
      if (opts.interactive !== false) {
        this._bindPointerEvents();
      }
    }

    _getActPreset(actNum) {
      const a = clamp(Math.round(Number(actNum) || 1), 1, 4);
      const cfg = host.V4World?.ACTS?.[a];
      if (a === 1) {
        return { zoom: this._act1IdealZoom(), focusX: cfg?.focusX ?? 0.52, focusY: cfg?.focusY ?? 0.81 };
      }
      if (a === 2) {
        return { zoom: cfg?.zoom ?? 1.32, focusX: cfg?.focusX ?? 0.53, focusY: cfg?.focusY ?? 0.56 };
      }
      if (a === 3) {
        return { zoom: cfg?.zoom ?? 1.16, focusX: cfg?.focusX ?? 0.54, focusY: cfg?.focusY ?? 0.29 };
      }
      return { zoom: 1.0, focusX: 0.50, focusY: 0.45 };
    }

    _loadAssets() {
      const mapSrc = this.opts.mapSrc || 'assets/world-map.webp';
      if (typeof Image !== 'undefined') {
        const im = new Image();
        im.onload = () => {
          this.mapImg = im;
          this.mapReady = true;
          this.mapNaturalW = im.naturalWidth || im.width || 1080;
          this.mapNaturalH = im.naturalHeight || im.height || 1920;
        };
        im.onerror = () => { this.mapReady = false; };
        im.src = mapSrc;

        const baseDir = this.opts.rivalsDir || 'assets/rivals/';
        for (let i = 0; i < 10; i++) {
          const src = `${baseDir}r${i}.webp`;
          const pImg = new Image();
          pImg.onload = () => { this.rivalPortraits[i] = pImg; };
          pImg.onerror = () => {};
          pImg.src = src;
        }
      }
    }

    _getRivalPortrait(idx) {
      const i = Number(idx);
      if (Number.isInteger(i) && i >= 0 && i < this.rivalPortraits.length) {
        const im = this.rivalPortraits[i];
        if (im && im.complete !== false && (im.naturalWidth || im.width) > 0) return im;
        if (i === 9 && this.rivalPortraits[8]) return this.rivalPortraits[8];
      }
      return null;
    }

    _createLeaves(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push({
          x: Math.random(),
          y: Math.random(),
          size: 4.2 + Math.random() * 4.8,
          vx: -0.012 - Math.random() * 0.016,
          vy: 0.020 + Math.random() * 0.022,
          swayAmp: 0.008 + Math.random() * 0.01,
          swayFreq: 1.2 + Math.random() * 1.3,
          rot: Math.random() * TAU,
          spin: (Math.random() - 0.5) * 2.0,
          phase: Math.random() * TAU,
          hue: Math.random() < 0.7 ? 'ginkgo' : 'maple'
        });
      }
      return out;
    }

    _createMotes(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push({
          x: Math.random(),
          y: Math.random(),
          r: 1.2 + Math.random() * 2.0,
          vy: -0.006 - Math.random() * 0.009,
          phase: Math.random() * TAU,
          alpha: 0.26 + Math.random() * 0.42
        });
      }
      return out;
    }

    resize() {
      const w = 390;
      const h = host.V4Size?.H || this.canvas.clientHeight || 844;
      this.W = w;
      this.H = h;
      const stageScale = host.V4Size?.scale || 1;
      const rawDpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1.5;
      this.dpr = clamp(rawDpr * stageScale, 1.5, 3);
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this._clampCamera(true);
    }

    _baseMapDims() {
      const scale = Math.max(this.W / this.mapNaturalW, this.H / this.mapNaturalH);
      return {
        mapW: this.mapNaturalW * scale,
        mapH: this.mapNaturalH * scale
      };
    }

    _act1IdealZoom() {
      const { mapW } = this._baseMapDims();
      const nominal = 1.74;
      const fitAll = (this.W - 64) / (0.52 * mapW);
      return clamp(Math.min(nominal, fitAll), 1.42, nominal);
    }

    _clampCamera(alsoCurrent = false) {
      this.targetZoom = clamp(this.targetZoom, this.minZoom, this.maxZoom);
      this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);

      const { mapW, mapH } = this._baseMapDims();
      const clampPt = (cx, cy, z) => {
        const dw = mapW * z;
        const dh = mapH * z;
        const halfX = (this.W * 0.5) / dw;
        const halfY = (this.H * 0.5) / dh;
        const x = halfX >= 0.5 ? 0.5 : clamp(cx, halfX, 1 - halfX);
        const y = halfY >= 0.5 ? 0.5 : clamp(cy, halfY, 1 - halfY);
        return { x, y };
      };

      const tc = clampPt(this.targetCamX, this.targetCamY, this.targetZoom);
      this.targetCamX = tc.x;
      this.targetCamY = tc.y;
      if (alsoCurrent) {
        const cc = clampPt(this.camX, this.camY, this.zoom);
        this.camX = cc.x;
        this.camY = cc.y;
      }
    }

    normToScreen(nx, ny) {
      const { mapW, mapH } = this._baseMapDims();
      const dw = mapW * this.zoom;
      const dh = mapH * this.zoom;
      return {
        x: this.W * 0.5 + (nx - this.camX) * dw,
        y: this.H * 0.5 + (ny - this.camY) * dh
      };
    }

    clientToStage(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / (rect.width || 1)) * this.W,
        y: ((clientY - rect.top) / (rect.height || 1)) * this.H
      };
    }

    setState(state) {
      this.state = state;
    }

    setActZoom(act, opts = {}) {
      const targetAct = clamp(Math.round(Number(act) || 1), 1, 4);
      this.actView = targetAct;
      this.revealAnim = null;

      const preset = this._getActPreset(targetAct);
      this.targetZoom = opts.zoom || preset.zoom;
      this.targetCamX = opts.focusX ?? preset.focusX;
      this.targetCamY = opts.focusY ?? preset.focusY;
      this._clampCamera(false);

      if (opts.immediate) {
        this.zoom = this.targetZoom;
        this.camX = this.targetCamX;
        this.camY = this.targetCamY;
      }
      if (opts.sfx && host.V4SFX?.mapZoom) {
        host.V4SFX.mapZoom();
      }
      if (typeof this.opts.onCameraChange === 'function') {
        this.opts.onCameraChange(this.getCamera());
      }
    }

    playZoomOutToAct(newAct, onComplete) {
      const toAct = clamp(Math.round(Number(newAct) || 2), 2, 4);
      const fromPreset = this._getActPreset(Math.max(1, toAct - 1));
      const toPreset = this._getActPreset(toAct);
      this.actView = toAct;

      this.zoom = fromPreset.zoom;
      this.camX = fromPreset.focusX;
      this.camY = fromPreset.focusY;
      this._clampCamera(true);

      this.revealAnim = {
        elapsed: 0,
        duration: 1.65,
        fromZoom: this.zoom,
        fromX: this.camX,
        fromY: this.camY,
        toZoom: toPreset.zoom,
        toX: toPreset.focusX,
        toY: toPreset.focusY,
        onComplete: typeof onComplete === 'function' ? onComplete : null
      };
      if (host.V4SFX?.mapZoom) host.V4SFX.mapZoom();
    }

    playZoomOutReveal(onComplete) {
      this.playZoomOutToAct(this.state?.act || 2, onComplete);
    }

    focusNode(nodeId, opts = {}) {
      const node = host.V4World?.NODE_MAP?.[nodeId];
      if (!node) return false;
      this.revealAnim = null;
      const preset = this._getActPreset(node.act || 1);
      this.actView = node.act || 1;
      this.targetCamX = node.x;
      this.targetCamY = node.y;
      this.targetZoom = typeof opts.zoom === 'number' ? opts.zoom : preset.zoom;
      this._clampCamera(false);
      if (opts.immediate) {
        this.camX = this.targetCamX;
        this.camY = this.targetCamY;
        this.zoom = this.targetZoom;
      }
      return true;
    }

    setZoom(z, opts = {}) {
      this.revealAnim = null;
      this.targetZoom = clamp(Number(z) || 1.0, this.minZoom, this.maxZoom);
      this._clampCamera(false);
      if (opts.immediate) {
        this.zoom = this.targetZoom;
        this.camX = this.targetCamX;
        this.camY = this.targetCamY;
      }
      if (typeof this.opts.onCameraChange === 'function') {
        this.opts.onCameraChange(this.getCamera());
      }
    }

    getCamera() {
      return {
        camX: this.camX,
        camY: this.camY,
        zoom: this.zoom,
        targetZoom: this.targetZoom,
        actView: this.actView
      };
    }

    hitTestDetail(clientX, clientY) {
      const pt = this.clientToStage(clientX, clientY);
      if (!this.hitEntries.length) this._computeHitEntries(this.state);
      let best = null;
      let bestScore = Infinity;
      for (const h of this.hitEntries) {
        const dCirc = Math.hypot(pt.x - h.x, pt.y - h.y);
        const inLabel = pt.x >= h.lx && pt.x <= h.lx + h.lw && pt.y >= h.ly && pt.y <= h.ly + h.lh;
        if (dCirc <= h.r || inLabel) {
          const score = dCirc - (h.priority || 0) * 6;
          if (score < bestScore) {
            bestScore = score;
            best = h;
          }
        }
      }
      return best ? { id: best.id, kind: best.kind, data: best.data } : null;
    }

    _computeHitEntries(state) {
      const world = host.V4World;
      if (!world) return;
      const st = state || this.state || world.createInitialState();
      const maxVisibleAct = Math.max(st.act || 1, this.actView || 1);
      const entries = [];
      for (const node of world.NODES) {
        if (node.act > maxVisibleAct + 1 && this.zoom > 1.35) continue;
        const pos = this.normToScreen(node.x, node.y);
        const medR = node.isBoss ? 25 : 21;
        const cy = pos.y - 11;
        entries.push({
          id: node.id,
          kind: 'node',
          data: node,
          x: pos.x,
          y: cy,
          r: medR + 13,
          lx: pos.x - 46,
          ly: pos.y + 2,
          lw: 92,
          lh: 24,
          priority: node.isBoss ? 2 : 1
        });
      }
      this.hitEntries = entries;
    }

    _bindPointerEvents() {
      const cv = this.canvas;
      const onDown = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        this.revealAnim = null;
        if (cv.setPointerCapture) {
          try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const pt = this.clientToStage(e.clientX, e.clientY);
        this._pointers.set(e.pointerId, pt);
        if (this._pointers.size === 1) {
          this._dragStart = { x: pt.x, y: pt.y, camX: this.targetCamX, camY: this.targetCamY };
          this._dragMoved = false;
        } else if (this._pointers.size === 2) {
          const pts = Array.from(this._pointers.values());
          this._pinchStartDist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
          this._pinchStartZoom = this.targetZoom;
          this._dragMoved = true;
        }
      };

      const onMove = (e) => {
        const pt = this.clientToStage(e.clientX, e.clientY);
        if (!this._pointers.has(e.pointerId)) {
          const h = this.hitTestDetail(e.clientX, e.clientY);
          this.hoverId = h ? h.id : null;
          cv.style.cursor = h ? 'pointer' : 'grab';
          return;
        }
        this._pointers.set(e.pointerId, pt);
        if (this._pointers.size === 2) {
          const pts = Array.from(this._pointers.values());
          const d = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
          this.targetZoom = clamp(this._pinchStartZoom * (d / this._pinchStartDist), this.minZoom, this.maxZoom);
          this._clampCamera(false);
          return;
        }
        if (this._dragStart) {
          const dx = pt.x - this._dragStart.x;
          const dy = pt.y - this._dragStart.y;
          if (Math.hypot(dx, dy) > 8) this._dragMoved = true;
          if (this._dragMoved) {
            const { mapW, mapH } = this._baseMapDims();
            this.targetCamX = this._dragStart.camX - dx / (mapW * this.zoom);
            this.targetCamY = this._dragStart.camY - dy / (mapH * this.zoom);
            this._clampCamera(false);
            cv.style.cursor = 'grabbing';
          }
        }
      };

      const onUp = (e) => {
        const wasSingleTap = this._pointers.size === 1 && !this._dragMoved;
        this._pointers.delete(e.pointerId);
        if (this._dragMoved) this._lastDragEndedAt = Date.now();
        if (this._pointers.size === 0) {
          this._dragStart = null;
          cv.style.cursor = 'grab';
        }
        if (wasSingleTap) {
          const hit = this.hitTestDetail(e.clientX, e.clientY);
          if (hit && hit.kind === 'node' && typeof this.opts.onNodeClick === 'function') {
            this.opts.onNodeClick(hit.id, hit.data);
          }
        }
      };

      const onWheel = (e) => {
        e.preventDefault();
        this.revealAnim = null;
        this.setZoom(this.targetZoom * (e.deltaY > 0 ? 0.9 : 1.11));
      };

      cv.addEventListener('pointerdown', onDown);
      cv.addEventListener('pointermove', onMove);
      cv.addEventListener('pointerup', onUp);
      cv.addEventListener('pointercancel', onUp);
      cv.addEventListener('wheel', onWheel, { passive: false });
      this._boundHandlers = [
        ['pointerdown', onDown],
        ['pointermove', onMove],
        ['pointerup', onUp],
        ['pointercancel', onUp],
        ['wheel', onWheel]
      ];
    }

    destroy() {
      for (const [ev, fn] of this._boundHandlers) {
        this.canvas.removeEventListener(ev, fn);
      }
      this._boundHandlers = [];
    }

    step(dtRaw) {
      const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
      this.timeSec += dt;

      if (this.mapReady && this.mapFadeIn < 1) {
        this.mapFadeIn = Math.min(1, this.mapFadeIn + dt * 3.5);
      }

      if (this.revealAnim) {
        const anim = this.revealAnim;
        anim.elapsed += dt;
        const t = clamp(anim.elapsed / anim.duration, 0, 1);
        const e = easeOutCubic(t);
        this.zoom = lerp(anim.fromZoom, anim.toZoom, e);
        this.camX = lerp(anim.fromX, anim.toX, e);
        this.camY = lerp(anim.fromY, anim.toY, e);
        this.targetZoom = this.zoom;
        this.targetCamX = this.camX;
        this.targetCamY = this.camY;
        this._clampCamera(true);
        if (t >= 1) {
          const cb = anim.onComplete;
          this.revealAnim = null;
          if (cb) cb();
        }
      } else {
        const k = 1 - Math.exp(-dt * 8.5);
        this.zoom = lerp(this.zoom, this.targetZoom, k);
        this.camX = lerp(this.camX, this.targetCamX, k);
        this.camY = lerp(this.camY, this.targetCamY, k);
        this._clampCamera(true);
      }

      for (const lf of this.leaves) {
        lf.x += (lf.vx + Math.sin(this.timeSec * lf.swayFreq + lf.phase) * lf.swayAmp) * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.spin * dt;
        if (lf.y > 1.06 || lf.x < -0.08) {
          lf.y = -0.05 - Math.random() * 0.12;
          lf.x = 0.15 + Math.random() * 1.0;
        }
      }

      for (const m of this.motes) {
        m.y += m.vy * dt;
        m.x += Math.sin(this.timeSec * 0.7 + m.phase) * 0.004 * dt;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = Math.random();
        }
      }
    }

    draw(now = performance.now(), externalState) {
      const world = host.V4World;
      const state = externalState || this.state || (world ? world.createInitialState() : null);
      if (externalState) this.setState(externalState);

      const g = this.g;
      g.save();
      g.scale(this.dpr, this.dpr);

      this._drawBackgroundMap(g, now, state);
      this._drawAtmosphericLights(g, now, state);
      if (world && state) {
        this._drawPaths(g, now, state);
        this._drawUnreachedFog(g, now, state);
        this.hitEntries = [];
        this._drawWorldNodes(g, now, state);
      }
      this._drawLeavesAndMotes(g, now);
      this._drawEdgeVignette(g);

      g.restore();
    }

    _drawBackgroundMap(g, now, state) {
      const bg = g.createLinearGradient(0, 0, 0, this.H);
      bg.addColorStop(0, '#161b33');
      bg.addColorStop(0.25, '#4b3650');
      bg.addColorStop(0.58, '#8a523c');
      bg.addColorStop(1, '#241c24');
      g.fillStyle = bg;
      g.fillRect(0, 0, this.W, this.H);

      if (this.mapReady && this.mapImg) {
        const { mapW, mapH } = this._baseMapDims();
        const dw = mapW * this.zoom;
        const dh = mapH * this.zoom;
        const dx = this.W * 0.5 - this.camX * dw;
        const dy = this.H * 0.5 - this.camY * dh;
        g.save();
        g.globalAlpha = this.mapFadeIn;
        g.imageSmoothingEnabled = true;
        g.imageSmoothingQuality = 'high';
        g.drawImage(this.mapImg, dx, dy, dw, dh);
        g.restore();
      }

      // 第四幕苍穹裂隙金红神芒
      const heavenPos = this.normToScreen(0.52, 0.19);
      if (heavenPos.y > -80 && heavenPos.y < this.H * 0.65) {
        const act4Hot = (state?.act || 1) >= 4 ? 1.0 : 0.45;
        const pulse = 0.75 + 0.25 * Math.sin(now * 0.0022);
        const rift = g.createRadialGradient(heavenPos.x, heavenPos.y, 8, heavenPos.x, heavenPos.y, 175);
        rift.addColorStop(0, `rgba(255, 220, 108, ${0.34 * act4Hot * pulse})`);
        rift.addColorStop(0.45, `rgba(230, 0, 18, ${0.18 * act4Hot * pulse})`);
        rift.addColorStop(1, 'rgba(11, 11, 15, 0)');
        g.fillStyle = rift;
        g.fillRect(0, 0, this.W, this.H);
      }
    }

    _drawAtmosphericLights(g, now, state) {
      const act = state?.act || 1;
      const { mapW } = this._baseMapDims();
      const dw = mapW * this.zoom;

      g.save();
      g.globalCompositeOperation = 'screen';
      for (const l of AMBIENT_LIGHTS) {
        if (l.act > act + 1) continue;
        const pos = this.normToScreen(l.x, l.y);
        if (pos.x < -90 || pos.x > this.W + 90 || pos.y < -90 || pos.y > this.H + 90) continue;
        const rad = l.r * dw;
        const pulse = 0.78 + 0.22 * Math.sin(now * 0.001 * l.pulse + l.x * 11);
        const [r, gr, b] = l.color;
        const grad = g.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, rad);
        grad.addColorStop(0, `rgba(${r},${gr},${b},${l.alpha * pulse})`);
        grad.addColorStop(0.5, `rgba(${r},${gr},${b},${l.alpha * pulse * 0.4})`);
        grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(pos.x, pos.y, rad, 0, TAU);
        g.fill();
      }
      g.restore();
    }

    _drawUnreachedFog(g, _now, state) {
      const curAct = state?.act || 1;
      // 若玩家未解锁更高幕且未手动切远景，柔化远方云海层次
      if (curAct >= 4 || this.actView > curAct) return;
      const fogCutNormY = curAct === 1 ? 0.63 : curAct === 2 ? 0.35 : 0.18;
      const boundary = this.normToScreen(0.5, fogCutNormY);
      if (boundary.y <= 0) return;
      const mist = g.createLinearGradient(0, 0, 0, boundary.y + 38);
      mist.addColorStop(0, 'rgba(12, 16, 28, 0.72)');
      mist.addColorStop(0.68, 'rgba(34, 28, 46, 0.46)');
      mist.addColorStop(1, 'rgba(34, 28, 46, 0)');
      g.fillStyle = mist;
      g.fillRect(0, 0, this.W, boundary.y + 40);
    }

    _drawPaths(g, now, state) {
      const world = host.V4World;
      const curAct = Math.max(state.act || 1, this.actView || 1);
      const dashOffset = -(now * 0.016) % 16;

      g.save();
      g.lineCap = 'round';
      for (const p of world.MAP_PATHS) {
        if (p.act > curAct + 1) continue;
        const a = world.NODE_MAP[p.from];
        const b = world.NODE_MAP[p.to];
        if (!a || !b) continue;

        const pa = this.normToScreen(a.x, a.y);
        const pb = this.normToScreen(b.x, b.y);
        const mx = (pa.x + pb.x) * 0.5 + (pb.y - pa.y) * 0.06;
        const my = (pa.y + pb.y) * 0.5 - (pb.x - pa.x) * 0.04;

        const bothCleared = (state.clearedNodes.includes(p.from) || p.from === 'kiosk') &&
          (state.clearedNodes.includes(p.to) || p.to === 'kiosk');
        const bUnlocked = world.isNodeUnlocked(state, p.to);

        g.beginPath();
        g.moveTo(pa.x, pa.y);
        g.quadraticCurveTo(mx, my, pb.x, pb.y);
        g.strokeStyle = 'rgba(11, 15, 24, 0.52)';
        g.lineWidth = bothCleared ? 4.0 : 2.8;
        g.setLineDash(bothCleared ? [] : [5, 7]);
        g.lineDashOffset = dashOffset;
        g.stroke();

        g.strokeStyle = bothCleared
          ? 'rgba(255, 212, 59, 0.88)'
          : bUnlocked
            ? 'rgba(60, 232, 213, 0.78)'
            : 'rgba(235, 212, 175, 0.26)';
        g.lineWidth = bothCleared ? 2.0 : 1.5;
        g.stroke();
      }
      g.restore();
    }

    _drawWorldNodes(g, now, state) {
      const world = host.V4World;
      const maxShowAct = Math.max(state.act || 1, this.actView || 1);
      const hasSecret = (state.tools?.magnetWrench && !state.secretsOpened?.yardIronLid) ||
        (state.tools?.voltCutter && !state.secretsOpened?.shopIronBox);
      const hasPendingGift = Array.isArray(state.pendingGiftPacks) && state.pendingGiftPacks.length > 0;

      const ordered = world.NODES.slice().sort((a, b) => a.y - b.y);
      for (const node of ordered) {
        if (node.act > maxShowAct && this.zoom > 1.38) continue;

        const st = world.getNodeStatus(state, node.id);
        const pos = this.normToScreen(node.x, node.y);
        if (pos.x < -75 || pos.x > this.W + 75 || pos.y < -75 || pos.y > this.H + 75) continue;

        const isSelected = state.selectedNodeId === node.id;
        const isHovered = this.hoverId === node.id;
        const isShop = node.type === 'shop';
        const isBoss = !!node.isBoss;
        const isAct4 = node.act === 4;
        const eventTag = !isShop ? (node.triggerTag || NODE_EVENT_TAGS[node.id] || '') : '';

        const zoomScale = lerp(0.86, 1.06, clamp((this.zoom - 1.0) / 0.65, 0, 1));
        const medR = Math.round((isBoss ? 25 : isShop ? 22 : 20.5) * zoomScale);
        const bob = st.isRecommended ? Math.sin(now * 0.0046 + node.x * 7) * 2.5 : 0;
        const cx = pos.x;
        const cy = pos.y - medR * 0.54 + bob;

        g.save();

        // 地面底座辉光
        const footGrad = g.createRadialGradient(pos.x, pos.y + 2, 1, pos.x, pos.y + 2, medR);
        footGrad.addColorStop(0, isAct4 ? 'rgba(255,212,59,0.62)' : isBoss ? 'rgba(230,0,18,0.56)' : isShop ? 'rgba(255,196,86,0.55)' : 'rgba(9,16,28,0.68)');
        footGrad.addColorStop(1, 'rgba(9,16,28,0)');
        g.fillStyle = footGrad;
        g.beginPath();
        g.ellipse(pos.x, pos.y + 2, medR, medR * 0.42, 0, 0, TAU);
        g.fill();

        // 推荐目标双层呼吸光环
        if (st.isRecommended) {
          for (const off of [0, 0.5]) {
            const p = (now * 0.00095 + off) % 1;
            const rr = medR + 3 + p * 18;
            g.beginPath();
            g.arc(cx, cy, rr, 0, TAU);
            g.strokeStyle = (isBoss || isAct4)
              ? `rgba(230, 0, 18, ${(1 - p) * 0.92})`
              : `rgba(255, 212, 59, ${(1 - p) * 0.90})`;
            g.lineWidth = 2.6 * (1 - p * 0.5);
            g.stroke();
          }
        }

        // 定位针
        g.beginPath();
        g.moveTo(cx - 5, cy + medR - 3);
        g.lineTo(cx + 5, cy + medR - 3);
        g.lineTo(pos.x, pos.y + 2);
        g.closePath();
        g.fillStyle = st.unlocked ? (isBoss ? '#e60012' : '#ffd43b') : '#5d6a7a';
        g.fill();
        g.strokeStyle = '#110a0d';
        g.lineWidth = 2;
        g.stroke();

        // 徽章硬阴影与头像圆
        g.beginPath();
        g.arc(cx + 3, cy + 3.6, medR + 0.5, 0, TAU);
        g.fillStyle = 'rgba(10, 6, 12, 0.88)';
        g.fill();

        g.beginPath();
        g.arc(cx, cy, medR, 0, TAU);
        g.fillStyle = '#121622';
        g.fill();

        g.save();
        g.beginPath();
        g.arc(cx, cy, medR - 2.2, 0, TAU);
        g.clip();
        if (isShop) {
          g.fillStyle = '#3a1a12';
          g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
          drawLanternEmblem(g, cx, cy + 1, medR * 0.86, now);
        } else {
          const soloImg = this._getRivalPortrait(node.avatarIdx);
          const d = (medR - 1.5) * 2;
          if (!st.unlocked) g.filter = 'grayscale(100%) brightness(45%)';
          if (soloImg) {
            const sw = soloImg.naturalWidth || soloImg.width || 440;
            const sh = soloImg.naturalHeight || soloImg.height || 440;
            const crop = Math.min(sw, sh);
            g.drawImage(soloImg, (sw - crop) * 0.5, Math.max(0, (sh - crop) * 0.2), crop, crop, cx - d * 0.5, cy - d * 0.5, d, d);
          } else {
            g.fillStyle = isAct4 ? '#3c0d14' : '#1f2330';
            g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
            g.fillStyle = '#FFD43B';
            g.font = `1000 ${Math.round(medR * 0.72)}px ${fonts}`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(String(node.kid || '?').slice(0, 1), cx, cy + 1);
          }
          g.filter = 'none';
        }
        g.restore();

        // 金属浓墨外框
        g.beginPath();
        g.arc(cx, cy, medR - 1.2, 0, TAU);
        g.strokeStyle = !st.unlocked ? '#5a6475' : isAct4 ? '#FFD43B' : isBoss ? '#FF5533' : isSelected || isHovered ? '#3CE8D5' : '#e8b355';
        g.lineWidth = 2.6;
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, medR + 0.5, 0, TAU);
        g.strokeStyle = '#0B0B0F';
        g.lineWidth = 2.4;
        g.stroke();

        // 锁 / S+评级印章 / 小卖部彩蛋提醒红点
        const nodeGrade = (!isShop && state.nodeGrades?.[node.id]) ? state.nodeGrades[node.id] : '';
        if (!st.unlocked) {
          drawPadlock(g, cx, cy + 1, 0.95, '#d0d7e2', '#101824');
        } else if (st.cleared && !isShop && nodeGrade) {
          drawP5GradeStamp(g, cx + medR * 0.78, cy - medR * 0.78, nodeGrade, this.W, {
            riskyCleared: st.riskyCleared,
            now
          });
        } else if (isShop && (hasSecret || hasPendingGift)) {
          const bx = cx + medR * 0.74;
          const by = cy - medR * 0.74;
          const pulse = 1 + 0.16 * Math.sin(now * 0.007);
          g.beginPath();
          g.arc(bx, by, 6.5 * pulse, 0, TAU);
          g.fillStyle = '#E60012';
          g.fill();
          g.strokeStyle = '#FAF6EE';
          g.lineWidth = 2;
          g.stroke();
        }

        // 顶部事件印章
        if (!isShop && st.unlocked && !st.cleared && eventTag) {
          drawMangaEventStamp(g, cx, cy - medR - 5, eventTag, this.W, {
            isUrgent: st.isRecommended || isBoss || isAct4,
            isRecommended: st.isRecommended,
            isBoss: isBoss || isAct4,
            now,
            seed: node.x * 13 + node.y * 7
          });
        } else if (isShop && (hasSecret || hasPendingGift)) {
          drawMangaEventStamp(g, cx, cy - medR - 5, hasPendingGift ? '奇物匣!' : '开铁箱!', this.W, {
            isUrgent: true,
            isBoss: true,
            now
          });
        }

        // 底部名牌（带总血量微标）
        const hpShort = !isShop && node.bossMaxHp ? ` · ${world.formatBigNumber(node.bossMaxHp)}` : '';
        const titleText = isShop ? '沈婆婆小卖部' : `${node.shortName || node.kid}${st.unlocked && !st.cleared ? hpShort : ''}`;
        g.font = `900 ${isBoss ? 10.8 : 9.8}px ${fonts}`;
        const measured = g.measureText(titleText).width;
        const pw = Math.max(66, Math.ceil(measured) + 16);
        const ph = isBoss ? 20 : 18.5;
        const px = (cx >= -20 && cx <= this.W + 20) ? clamp(cx - pw * 0.5, 5, this.W - pw - 5) : (cx - pw * 0.5);
        const py = pos.y + 3;

        const plateBg = !st.unlocked ? 'rgba(13,20,30,0.88)' : isAct4 ? 'rgba(54,10,16,0.95)' : isBoss ? 'rgba(46,14,14,0.95)' : 'rgba(12,18,28,0.94)';
        const plateBorder = !st.unlocked ? 'rgba(132,148,168,0.5)' : isSelected ? '#3CE8D5' : isAct4 ? '#FFD43B' : isBoss ? '#FF5533' : '#f0c474';

        drawMangaPlate(g, px, py, pw, ph, 4.5, plateBg, plateBorder, { inkWidth: 2.3 });
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = !st.unlocked ? '#9aa8ba' : isAct4 || isBoss ? '#ffea9e' : '#fff5de';
        g.fillText(titleText, px + pw * 0.5, py + ph * 0.53);

        g.restore();

        this.hitEntries.push({
          id: node.id,
          kind: 'node',
          data: node,
          x: cx,
          y: cy,
          r: medR + 12,
          lx: px - 4,
          ly: py - 2,
          lw: pw + 8,
          lh: ph + 6,
          priority: isBoss ? 2 : 1
        });
      }
    }

    _drawLeavesAndMotes(g, now) {
      g.save();
      for (const m of this.motes) {
        const tw = 0.5 + 0.5 * Math.sin(now * 0.002 + m.phase);
        g.fillStyle = `rgba(255,226,145,${m.alpha * tw})`;
        g.beginPath();
        g.arc(m.x * this.W, m.y * this.H, m.r, 0, TAU);
        g.fill();
      }
      for (const lf of this.leaves) {
        const sx = lf.x * this.W;
        const sy = lf.y * this.H;
        const flip = 0.35 + 0.65 * Math.abs(Math.cos(this.timeSec * 1.9 + lf.phase));
        g.save();
        g.translate(sx, sy);
        g.rotate(lf.rot);
        g.scale(1, flip);
        const s = lf.size;
        g.beginPath();
        g.moveTo(0, s * 0.7);
        g.quadraticCurveTo(-s * 0.9, -s * 0.15, -s * 0.35, -s * 0.72);
        g.lineTo(0, -s * 0.36);
        g.lineTo(s * 0.35, -s * 0.72);
        g.quadraticCurveTo(s * 0.9, -s * 0.15, 0, s * 0.7);
        g.closePath();
        g.fillStyle = lf.hue === 'ginkgo' ? 'rgba(255,204,84,0.8)' : 'rgba(236,118,54,0.75)';
        g.fill();
        g.restore();
      }
      g.restore();
    }

    _drawEdgeVignette(g) {
      const topFade = g.createLinearGradient(0, 0, 0, 108);
      topFade.addColorStop(0, 'rgba(9,14,24,0.88)');
      topFade.addColorStop(0.55, 'rgba(9,14,24,0.32)');
      topFade.addColorStop(1, 'rgba(9,14,24,0)');
      g.fillStyle = topFade;
      g.fillRect(0, 0, this.W, 108);

      const botFade = g.createLinearGradient(0, this.H - 124, 0, this.H);
      botFade.addColorStop(0, 'rgba(9,14,24,0)');
      botFade.addColorStop(0.58, 'rgba(9,14,24,0.55)');
      botFade.addColorStop(1, 'rgba(9,14,24,0.92)');
      g.fillStyle = botFade;
      g.fillRect(0, this.H - 124, this.W, 124);
    }
  }

  V4MapRenderer.MapRenderer = V4MapRenderer;
  V4MapRenderer.create = (canvas, opts) => new V4MapRenderer(canvas, opts);
  V4MapRenderer.NODE_EVENT_TAGS = NODE_EVENT_TAGS;

  host.V4MapRenderer = V4MapRenderer;
})(globalThis);
