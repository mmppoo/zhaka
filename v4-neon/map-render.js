/* 《这卡我炸定了》v5.0 · 浓墨漫画硬核质感 × P5 征服评级印章 × 独立零缝头像大地图 Canvas 渲染器
 * - 优先铺满 9:16 高清手绘暖夕阳全景图 `assets/world-map.webp`（1080×1920）
 * - 零 Emoji：2.5px 浓墨描边 + 硬质实心偏移投影、独立零裂缝单图头像（assets/rivals/r0..r8.webp）、P5 倾斜 S+/S/A/B 评级印章
 * - 动态联动踢馆/战书/叫阵/请柬印章与随 crowdCount/通关数暴涨的围观热浪及荣耀星芒
 * - 支持两幕电影级平滑 Zoom-Out（第一幕聚焦梧桐小区 ↔ 第二幕拉远展露青藤街区与远方江城/天外擂）
 * - 支持拖拽平移、滚轮/双指缩放、一键切换视角、精准屏幕空间 hitTest、飘落金黄银杏叶与暖灯微光
 */
(function (host) {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const fonts = '"PingFang SC","Hiragino Sans GB","Noto Sans CJK SC","Microsoft YaHei",sans-serif';

  // 与 world-map.webp 暖夕阳实景一一对应的环境暖灯与波光锚点（归一化坐标）
  const AMBIENT_LIGHTS = [
    { x: 0.51, y: 0.86, r: 0.09, color: [255, 194, 88],  alpha: 0.34, act: 1, pulse: 2.1 }, // 沈婆婆小卖部暖灯
    { x: 0.775, y: 0.845, r: 0.11, color: [255, 146, 74],  alpha: 0.22, act: 1, pulse: 1.5 }, // 傍晚篮球场夕阳余晖
    { x: 0.32, y: 0.895, r: 0.06, color: [255, 206, 118], alpha: 0.18, act: 1, pulse: 1.7 }, // 旧井盖巷口微光
    { x: 0.64, y: 0.59, r: 0.10, color: [255, 178, 86],  alpha: 0.28, act: 2, pulse: 2.4 }, // 文具一条街灯火
    { x: 0.81, y: 0.47, r: 0.10, color: [255, 152, 76],  alpha: 0.28, act: 2, pulse: 2.8 }, // 天桥夜市灯串
    { x: 0.73, y: 0.39, r: 0.11, color: [255, 224, 140], alpha: 0.24, act: 2, pulse: 1.6 }, // 少年宫广场灯辉
    { x: 0.84, y: 0.24, r: 0.10, color: [126, 234, 218], alpha: 0.24, act: 2, pulse: 1.4 }, // 江城体育馆流光
    { x: 0.79, y: 0.11, r: 0.15, color: [255, 214, 110], alpha: 0.34, act: 2, pulse: 1.1 }  // 天外擂台霞光
  ];

  // 飘动云雾团种子（用于第一幕未解锁街区夕阳薄雾 & 远方天际薄云）
  const CLOUD_PUFFS = [
    { x: 0.16, y: 0.46, rx: 0.26, ry: 0.075, speed: 0.008,  phase: 0.2, layer: 'act2' },
    { x: 0.48, y: 0.50, rx: 0.30, ry: 0.080, speed: -0.006, phase: 1.4, layer: 'act2' },
    { x: 0.80, y: 0.44, rx: 0.28, ry: 0.085, speed: 0.007,  phase: 2.6, layer: 'act2' },
    { x: 0.32, y: 0.36, rx: 0.32, ry: 0.085, speed: 0.005,  phase: 3.9, layer: 'act2' },
    { x: 0.68, y: 0.34, rx: 0.30, ry: 0.080, speed: -0.007, phase: 5.1, layer: 'act2' },
    { x: 0.22, y: 0.21, rx: 0.26, ry: 0.060, speed: 0.006,  phase: 0.9, layer: 'far'  },
    { x: 0.58, y: 0.16, rx: 0.30, ry: 0.065, speed: -0.005, phase: 2.2, layer: 'far'  },
    { x: 0.86, y: 0.15, rx: 0.24, ry: 0.055, speed: 0.004,  phase: 4.3, layer: 'far'  }
  ];

  // 对战节点「踢馆/战书/叫阵/请柬」事件印章兜底映射（优先读取 node.triggerTag）
  const NODE_EVENT_TAGS = {
    lid: '热身',
    shade: '踢馆!',
    slide: '战书!',
    rain: '邀战',
    court: '叫阵!',
    school: '踢馆!',
    alley: '鉴卡',
    bridge: '悬赏!',
    palace: '请柬!'
  };

  function drawSkewPlate(g, x, y, w, h, skew, fill, stroke, lw = 1.2) {
    const s = skew || 5;
    g.beginPath();
    g.moveTo(x + s, y);
    g.lineTo(x + w, y);
    g.lineTo(x + w - s, y + h);
    g.lineTo(x, y + h);
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }

  // 浓墨漫画硬核质感斜切标牌：硬质实心偏移投影 + 2.5px 浓墨外框 + 金属内嵌高亮边
  function drawMangaPlate(g, x, y, w, h, skew, fill, innerStroke, opts = {}) {
    const s = skew || 5;
    const sx = opts.shadowX ?? 3;
    const sy = opts.shadowY ?? 3.5;
    const inkWidth = opts.inkWidth ?? 2.5;
    const inkColor = opts.inkColor || '#110a0d';

    // 1. 硬质实心偏移投影（告别软糊 shadowBlur）
    g.beginPath();
    g.moveTo(x + s + sx, y + sy);
    g.lineTo(x + w + sx, y + sy);
    g.lineTo(x + w - s + sx, y + h + sy);
    g.lineTo(x + sx, y + h + sy);
    g.closePath();
    g.fillStyle = 'rgba(10, 6, 11, 0.88)';
    g.fill();

    // 2. 主体底色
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

    // 3. 2.5px 浓墨外描边
    g.lineJoin = 'round';
    g.strokeStyle = inkColor;
    g.lineWidth = inkWidth;
    g.stroke();

    // 4. 金属/荧光内嵌锐边
    if (innerStroke) {
      const ins = 1.6;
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

  // 漫画锯齿/斜切红金事件印章（用于「踢馆!」「战书!」「叫阵!」「悬赏!」「请柬!」等动态事件标签）
  function drawMangaEventStamp(g, cx, bottomY, text, stageW, opts = {}) {
    const isUrgent = !!opts.isUrgent;
    const isRecommended = !!opts.isRecommended;
    const isBoss = !!opts.isBoss;
    const now = opts.now || 0;
    const seed = opts.seed || 0;

    const pulse = (isUrgent || isRecommended)
      ? 1 + 0.055 * Math.sin(now * 0.0068 + seed)
      : 1;
    const tilt = isUrgent ? -0.055 : isRecommended ? -0.035 : 0;

    g.save();
    g.font = `1000 ${isBoss || isUrgent ? 10.5 : 10}px ${fonts}`;
    const textW = g.measureText ? g.measureText(text).width : text.length * 10;
    const pw = Math.max(40, Math.ceil(textW) + (isUrgent ? 20 : 16));
    const ph = isBoss || isUrgent ? 18.5 : 17;
    const safeCx = (cx >= -20 && cx <= stageW + 20) ? clamp(cx, pw * 0.5 + 8, stageW - pw * 0.5 - 8) : cx;
    const midY = bottomY - ph * 0.5;

    g.translate(safeCx, midY);
    g.rotate(tilt);
    g.scale(pulse, pulse);

    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const sk = 4.2;

    const traceBadge = (ox, oy) => {
      g.beginPath();
      if (isUrgent || isBoss) {
        // 漫画锯齿斜切爆裂印章轮廓
        g.moveTo(-hw + sk + ox, -hh + oy);
        g.lineTo(0 + ox, -hh - 2.2 + oy);
        g.lineTo(hw + ox, -hh + oy);
        g.lineTo(hw + 3.2 + ox, -1.5 + oy);
        g.lineTo(hw - sk + ox, hh + oy);
        g.lineTo(0 + ox, hh + 2.0 + oy);
        g.lineTo(-hw + ox, hh + oy);
        g.lineTo(-hw - 3.2 + ox, 1.5 + oy);
      } else {
        g.moveTo(-hw + sk + ox, -hh + oy);
        g.lineTo(hw + ox, -hh + oy);
        g.lineTo(hw - sk + ox, hh + oy);
        g.lineTo(-hw + ox, hh + oy);
      }
      g.closePath();
    };

    // 硬质实心投影
    traceBadge(2.6, 3.2);
    g.fillStyle = 'rgba(10, 5, 10, 0.90)';
    g.fill();

    // 高对比红金 / 炽金渐变填充
    const grad = g.createLinearGradient(0, -hh, 0, hh);
    if (isBoss || isUrgent) {
      grad.addColorStop(0, '#ff8838');
      grad.addColorStop(0.45, '#e8291a');
      grad.addColorStop(1, '#9e1010');
    } else if (isRecommended) {
      grad.addColorStop(0, '#fff29c');
      grad.addColorStop(0.55, '#ffae2b');
      grad.addColorStop(1, '#d96914');
    } else {
      grad.addColorStop(0, '#ffea94');
      grad.addColorStop(1, '#e69422');
    }
    traceBadge(0, 0);
    g.fillStyle = grad;
    g.fill();

    // 2.5px 浓墨漫画外描边 + 亮金内嵌装饰线
    g.lineJoin = 'round';
    g.strokeStyle = '#12090d';
    g.lineWidth = 2.5;
    g.stroke();

    if (isUrgent || isBoss || isRecommended) {
      g.beginPath();
      g.moveTo(-hw + sk + 2.5, -hh + 2.2);
      g.lineTo(hw - 3, -hh + 2.2);
      g.strokeStyle = isUrgent || isBoss ? 'rgba(255, 232, 138, 0.85)' : 'rgba(255, 250, 214, 0.85)';
      g.lineWidth = 1.25;
      g.stroke();
    }

    // 印章大字（红底金白字带黑墨边 / 金底深墨字）
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (isBoss || isUrgent) {
      g.lineWidth = 2.6;
      g.strokeStyle = '#1a0808';
      g.strokeText(text, 0, 0.6);
      g.fillStyle = '#fff3b8';
      g.fillText(text, 0, 0.3);
    } else {
      g.fillStyle = '#240f06';
      g.fillText(text, 0, 0.5);
    }
    g.restore();
  }

  // 四角漫画荣耀星芒（用于已打穿据点周围与高热度擂台）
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

  // P5 倾斜猩红/鎏金评级小印章（S+ 熔金黑字 / S 猩红白字 / A 象牙白黑字 / B 深炭金字）
  function drawP5GradeStamp(g, x, y, grade, stageW, opts = {}) {
    const code = String(grade || '').trim().toUpperCase();
    if (!code) return;
    const isSPlus = code === 'S+';
    const isS = code === 'S';
    const isA = code === 'A';
    const now = opts.now || 0;
    const isRisky = !!opts.riskyCleared;

    const pw = isSPlus ? 29 : 23;
    const ph = isSPlus ? 20 : 18.5;
    const hw = pw * 0.5;
    const hh = ph * 0.5;
    const sk = 4.2;
    const safeX = (x >= -10 && x <= stageW + 10) ? clamp(x, hw + 5, stageW - hw - 5) : x;
    const pulse = isSPlus ? (1 + 0.045 * Math.sin(now * 0.0055)) : 1;

    g.save();
    g.translate(safeX, y);
    g.rotate(-0.19);
    g.scale(pulse, pulse);

    const traceStamp = (ox, oy) => {
      g.beginPath();
      g.moveTo(-hw + sk + ox, -hh + oy);
      g.lineTo(hw + ox, -hh + oy);
      g.lineTo(hw - sk + ox, hh + oy);
      g.lineTo(-hw + ox, hh + oy);
      g.closePath();
    };

    // 1. 硬质死黑偏移阴影
    traceStamp(2.5, 2.8);
    g.fillStyle = 'rgba(11, 11, 15, 0.92)';
    g.fill();

    // 2. 分级高对比 P5 底色
    const grad = g.createLinearGradient(-hw, -hh, hw, hh);
    if (isSPlus) {
      grad.addColorStop(0, '#FFF4A8');
      grad.addColorStop(0.45, '#FFD43B');
      grad.addColorStop(1, '#E08C12');
    } else if (isS) {
      grad.addColorStop(0, '#FF2C3E');
      grad.addColorStop(0.55, '#E60012');
      grad.addColorStop(1, '#98000D');
    } else if (isA) {
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.65, '#FAF6EE');
      grad.addColorStop(1, '#DFD6C6');
    } else {
      grad.addColorStop(0, '#2A2A36');
      grad.addColorStop(0.6, '#16161F');
      grad.addColorStop(1, '#0B0B0F');
    }
    traceStamp(0, 0);
    g.fillStyle = grad;
    g.fill();

    // S+ / A 左侧猩红锐角切边点缀
    if (isSPlus || isA) {
      g.save();
      traceStamp(0, 0);
      g.clip();
      g.beginPath();
      g.moveTo(-hw + sk - 1, -hh);
      g.lineTo(-hw + sk + 4.2, -hh);
      g.lineTo(-hw + 4.2, hh);
      g.lineTo(-hw - 1, hh);
      g.closePath();
      g.fillStyle = '#E60012';
      g.fill();
      g.restore();
    }

    // 3. 2.4px 死黑硬描边 + 内嵌高对比细边
    traceStamp(0, 0);
    g.lineJoin = 'miter';
    g.strokeStyle = '#0B0B0F';
    g.lineWidth = 2.4;
    g.stroke();

    const ins = 1.6;
    g.beginPath();
    g.moveTo(-hw + sk + ins * 0.7, -hh + ins);
    g.lineTo(hw - ins * 1.1, -hh + ins);
    g.lineTo(hw - sk - ins * 0.7, hh - ins);
    g.lineTo(-hw + ins * 1.1, hh - ins);
    g.closePath();
    g.strokeStyle = isSPlus ? 'rgba(255, 250, 224, 0.88)'
      : isS ? 'rgba(250, 246, 238, 0.9)'
        : isA ? 'rgba(11, 11, 15, 0.25)'
          : 'rgba(255, 212, 59, 0.72)';
    g.lineWidth = 1.15;
    g.stroke();

    // 4. P5 粗斜体评级大字
    g.font = `italic 1000 ${isSPlus ? 11.8 : 12.2}px "Avenir Next Condensed",Impact,${fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const textX = (isSPlus || isA) ? 1.2 : 0.2;
    const textY = 0.6;
    if (isS) {
      g.lineWidth = 2.4;
      g.strokeStyle = '#0B0B0F';
      g.strokeText(code, textX, textY);
      g.fillStyle = '#FAF6EE';
      g.fillText(code, textX, textY);
    } else if (isSPlus) {
      g.fillStyle = '#0B0B0F';
      g.fillText(code, textX, textY);
    } else if (isA) {
      g.fillStyle = '#0B0B0F';
      g.fillText(code, textX, textY);
    } else {
      g.fillStyle = '#FFD43B';
      g.fillText(code, textX, textY);
    }

    // S+ 或豪赌通关追加一颗极锐星芒角标
    if (isSPlus || isRisky) {
      drawFourPointSpark(g, hw - 1, -hh - 1, isSPlus ? 4.4 : 3.6, isRisky ? '#FF5533' : '#FFF8CC', '#0B0B0F');
    }
    g.restore();
  }

  function drawStar(g, cx, cy, outerR, innerR, fill, stroke) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -PI * 0.5 + (i * PI) / 5;
      const r = i % 2 === 0 ? outerR : innerR;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.2; g.stroke(); }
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
    // 锁环
    g.beginPath();
    g.arc(0, -3.5, 4.4, PI, 0, false);
    g.lineWidth = 2.4;
    g.strokeStyle = ink;
    g.stroke();
    g.lineWidth = 1.6;
    g.strokeStyle = col;
    g.stroke();
    // 锁身
    g.fillStyle = col;
    g.strokeStyle = ink;
    g.lineWidth = 1.4;
    roundRectPath(g, -6.5, -2.5, 13, 10.2, 2.2);
    g.fill();
    g.stroke();
    // 锁孔
    g.fillStyle = ink;
    g.beginPath();
    g.arc(0, 1.4, 1.5, 0, TAU);
    g.fill();
    g.fillRect(-0.8, 2.2, 1.6, 3.2);
    g.restore();
  }

  function drawLanternEmblem(g, cx, cy, r, now) {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.004);
    g.save();
    g.translate(cx, cy);
    // 红白雨棚屋檐顶饰
    const stripeW = (r * 1.65) / 5;
    const x0 = -r * 0.825;
    const y0 = -r * 0.62;
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 === 0 ? '#d94528' : '#fff3dc';
      g.fillRect(x0 + i * stripeW, y0, stripeW + 0.4, r * 0.48);
    }
    g.strokeStyle = '#33150b';
    g.lineWidth = 1.4;
    g.strokeRect(x0, y0, r * 1.65, r * 0.48);

    // 暖黄橱窗灯笼
    const glow = g.createRadialGradient(0, r * 0.25, 1, 0, r * 0.25, r * 0.72);
    glow.addColorStop(0, '#fff9d6');
    glow.addColorStop(0.55, `rgba(255,198,84,${0.86 + pulse * 0.14})`);
    glow.addColorStop(1, '#c45e16');
    g.fillStyle = glow;
    roundRectPath(g, -r * 0.46, -r * 0.06, r * 0.92, r * 0.68, 4);
    g.fill();
    g.strokeStyle = '#3a1a0a';
    g.lineWidth = 1.3;
    g.stroke();

    // 简炼“包”字印记
    g.fillStyle = '#4a1b08';
    g.font = `1000 ${Math.round(r * 0.52)}px ${fonts}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('拆', 0, r * 0.30);
    g.restore();
  }

  function drawCelestialCrest(g, cx, cy, r, now) {
    const rot = now * 0.0005;
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.strokeStyle = 'rgba(255,222,125,0.72)';
    g.lineWidth = 1.2;
    g.setLineDash([4, 4]);
    g.beginPath();
    g.arc(0, 0, r + 5, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    g.restore();

    g.save();
    g.translate(cx, cy);
    drawStar(g, 0, 0, r * 0.56, r * 0.24, '#ffe58f', '#6b2f06');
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

      // 图像资源（优先高清手绘底图 world-map.webp）
      this.mapImg = null;
      this.mapReady = false;
      this.mapNaturalW = 1080;
      this.mapNaturalH = 1920;
      this.mapFadeIn = 0;

      this.rivalsImg = null;
      this.rivalPortraits = new Array(9).fill(null);

      // 相机状态（归一化焦点 + 缩放倍率）
      this.minZoom = 1.0;
      this.maxZoom = 2.35;
      this.actView = opts.initialAct >= 2 ? 2 : 1;
      this.camX = this.actView === 2 ? 0.50 : 0.525;
      this.camY = this.actView === 2 ? 0.50 : 0.80;
      this.zoom = this.actView === 2 ? 1.0 : 1.72;
      this.targetCamX = this.camX;
      this.targetCamY = this.camY;
      this.targetZoom = this.zoom;

      // 电影级 Zoom-Out 演出状态
      this.revealAnim = null;
      this.act2Fog = this.actView >= 2 ? 0 : 1;
      this.targetAct2Fog = this.act2Fog;

      // 绑定状态与命中缓存
      this.state = opts.state || null;
      this.hitEntries = [];
      this.hoverId = null;

      // 飘落银杏叶与夕阳微尘粒子
      this.leaves = this._createLeaves(22);
      this.motes = this._createMotes(18);
      this.timeSec = 0;

      // 手势交互状态（拖拽平移 / 双指缩放 / 滚轮缩放 / 点击判别）
      this._pointers = new Map();
      this._dragStart = null;
      this._dragMoved = false;
      this._lastDragEndedAt = 0;
      this._pinchStartDist = 0;
      this._pinchStartZoom = 1;
      this._boundHandlers = [];

      this._loadAssets();
      this.resize();
      // 初始化适配当前屏幕宽高的 Act1 最佳默认缩放
      if (this.actView === 1) {
        this.zoom = this._act1IdealZoom();
        this.targetZoom = this.zoom;
        this._clampCamera(true);
      }
      if (opts.interactive !== false) {
        this._bindPointerEvents();
      }
    }

    _loadAssets() {
      const mapSrc = this.opts.mapSrc || 'assets/world-map.webp';
      if (host.V4Cards?.images?.worldMap) {
        this.mapImg = host.V4Cards.images.worldMap;
        this.mapReady = true;
        this.mapNaturalW = this.mapImg.naturalWidth || this.mapImg.width || 1080;
        this.mapNaturalH = this.mapImg.naturalHeight || this.mapImg.height || 1920;
        this.mapFadeIn = 1;
      } else if (typeof Image !== 'undefined') {
        const im = new Image();
        im.onload = () => {
          this.mapImg = im;
          this.mapReady = true;
          this.mapNaturalW = im.naturalWidth || im.width || 1080;
          this.mapNaturalH = im.naturalHeight || im.height || 1920;
        };
        im.onerror = () => {
          this.mapReady = false;
        };
        im.src = mapSrc;
      }

      // 优先加载 9 张零裂缝独立高清对手单图 assets/rivals/r0.webp ~ r8.webp
      if (typeof Image !== 'undefined') {
        const baseDir = this.opts.rivalsDir || 'assets/rivals/';
        for (let i = 0; i < 9; i++) {
          const src = (host.V4Story && typeof host.V4Story.getRivalPortrait === 'function')
            ? host.V4Story.getRivalPortrait(i)
            : `${baseDir}r${i}.webp`;
          const pImg = new Image();
          pImg.onload = () => {
            this.rivalPortraits[i] = pImg;
          };
          pImg.onerror = () => {
            // 单图加载失败时保持 null，走安全兜底
          };
          pImg.src = src;
        }
      }

      if (host.V4Cards?.images?.rivals) {
        this.rivalsImg = host.V4Cards.images.rivals;
      }
    }

    _getRivalPortrait(idx) {
      const i = Number(idx);
      if (Number.isInteger(i) && i >= 0 && i < this.rivalPortraits.length) {
        const im = this.rivalPortraits[i];
        if (im && im.complete !== false && (im.naturalWidth || im.width) > 0) {
          return im;
        }
      }
      return null;
    }

    _getRivalsImage() {
      return (host.V4Cards && host.V4Cards.images && host.V4Cards.images.rivals) || this.rivalsImg;
    }

    _createLeaves(count) {
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push({
          x: Math.random(),
          y: Math.random(),
          size: 4.5 + Math.random() * 5.2,
          vx: -0.014 - Math.random() * 0.018,
          vy: 0.022 + Math.random() * 0.024,
          swayAmp: 0.008 + Math.random() * 0.012,
          swayFreq: 1.2 + Math.random() * 1.4,
          rot: Math.random() * TAU,
          spin: (Math.random() - 0.5) * 2.2,
          phase: Math.random() * TAU,
          hue: Math.random() < 0.72 ? 'ginkgo' : 'maple'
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
          r: 1.2 + Math.random() * 2.1,
          vy: -0.006 - Math.random() * 0.009,
          phase: Math.random() * TAU,
          alpha: 0.28 + Math.random() * 0.45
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

    // 第一幕默认「小区」温暖沉浸特写：完全藏起远方江城/天外擂，同时保证 6 个小区据点满屏完整无裁切
    _act1IdealZoom() {
      const { mapW } = this._baseMapDims();
      const nominal = host.V4World?.ACTS?.[1]?.zoom || 1.72;
      const fitAll6 = (this.W - 60) / (0.50 * mapW);
      return clamp(Math.min(nominal, fitAll6), 1.40, nominal);
    }

    _clampCamera(alsoCurrent = false) {
      this.targetZoom = clamp(this.targetZoom, this.minZoom, this.maxZoom);
      this.zoom = clamp(this.zoom, this.minZoom, this.maxZoom);

      const { mapW, mapH } = this._baseMapDims();
      const clampPoint = (cx, cy, z) => {
        const dw = mapW * z;
        const dh = mapH * z;
        const halfX = (this.W * 0.5) / dw;
        const halfY = (this.H * 0.5) / dh;
        const x = halfX >= 0.5 ? 0.5 : clamp(cx, halfX, 1 - halfX);
        const y = halfY >= 0.5 ? 0.5 : clamp(cy, halfY, 1 - halfY);
        return { x, y };
      };

      const tc = clampPoint(this.targetCamX, this.targetCamY, this.targetZoom);
      this.targetCamX = tc.x;
      this.targetCamY = tc.y;

      if (alsoCurrent) {
        const cc = clampPoint(this.camX, this.camY, this.zoom);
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

    screenToNorm(sx, sy) {
      const { mapW, mapH } = this._baseMapDims();
      const dw = mapW * this.zoom;
      const dh = mapH * this.zoom;
      return {
        x: this.camX + (sx - this.W * 0.5) / dw,
        y: this.camY + (sy - this.H * 0.5) / dh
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
      if (state && !this.revealAnim) {
        this.targetAct2Fog = (state.act || 1) >= 2 ? 0 : 1;
      }
    }

    setActZoom(act, opts = {}) {
      const targetAct = act >= 2 ? 2 : 1;
      this.actView = targetAct;
      this.revealAnim = null;

      if (targetAct === 1) {
        const actCfg = host.V4World?.ACTS?.[1] || { focusX: 0.52, focusY: 0.80, zoom: 1.72 };
        this.targetZoom = opts.zoom || this._act1IdealZoom();
        this.targetCamX = actCfg.focusX;
        this.targetCamY = actCfg.focusY;
      } else {
        const actCfg = host.V4World?.ACTS?.[2] || { focusX: 0.50, focusY: 0.50, zoom: 1.0 };
        this.targetZoom = opts.zoom || actCfg.zoom || 1.0;
        this.targetCamX = actCfg.focusX;
        this.targetCamY = actCfg.focusY;
      }

      this._clampCamera(false);
      if (opts.immediate) {
        this.zoom = this.targetZoom;
        this.camX = this.targetCamX;
        this.camY = this.targetCamY;
        this.act2Fog = this.state && (this.state.act || 1) >= 2 ? 0 : (targetAct >= 2 ? 0 : 1);
        this.targetAct2Fog = this.act2Fog;
      }
      if (opts.sfx && host.V4SFX && typeof host.V4SFX.mapZoom === 'function') {
        host.V4SFX.mapZoom();
      }
      if (typeof this.opts.onCameraChange === 'function') {
        this.opts.onCameraChange(this.getCamera());
      }
    }

    playZoomOutReveal(onComplete) {
      // 从第一幕梧桐小区平滑拉远至整幅青藤街区 + 夕阳云雾散开
      this.actView = 2;
      this.act2Fog = 1;
      this.targetAct2Fog = 0;
      const startZoom = Math.max(1.72, this._act1IdealZoom());
      this.zoom = startZoom;
      this.camX = 0.52;
      this.camY = 0.80;
      this._clampCamera(true);

      this.revealAnim = {
        elapsed: 0,
        duration: 1.75,
        fromZoom: this.zoom,
        fromX: this.camX,
        fromY: this.camY,
        toZoom: 1.0,
        toX: 0.50,
        toY: 0.50,
        onComplete: typeof onComplete === 'function' ? onComplete : null
      };
      if (host.V4SFX && typeof host.V4SFX.mapZoom === 'function') {
        host.V4SFX.mapZoom();
      }
    }

    focusNode(nodeId, opts = {}) {
      const world = host.V4World;
      const node = world?.NODE_MAP?.[nodeId] || world?.LANDMARK_MAP?.[nodeId];
      if (!node) return false;
      this.revealAnim = null;
      this.targetCamX = node.x;
      this.targetCamY = node.y;
      if (typeof opts.zoom === 'number') {
        this.targetZoom = opts.zoom;
      } else if (node.act === 1 && this.targetZoom < 1.32) {
        this.targetZoom = this._act1IdealZoom();
      } else if (node.act === 2 && this.targetZoom > 1.25) {
        this.targetZoom = 1.08;
      }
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
      this.actView = this.targetZoom >= 1.24 ? 1 : 2;
      if (typeof this.opts.onCameraChange === 'function') {
        this.opts.onCameraChange(this.getCamera());
      }
    }

    toggleZoom() {
      const isClose = this.targetZoom > 1.18;
      this.setActZoom(isClose ? 2 : 1, { sfx: true });
      return this.actView;
    }

    getCamera() {
      return {
        camX: this.camX,
        camY: this.camY,
        zoom: this.zoom,
        targetZoom: this.targetZoom,
        minZoom: this.minZoom,
        maxZoom: this.maxZoom,
        actView: this.actView
      };
    }

    wasDragged() {
      return this._dragMoved || (Date.now() - this._lastDragEndedAt < 180);
    }

    hitTestDetail(clientX, clientY) {
      const pt = this.clientToStage(clientX, clientY);
      // 若尚未绘制过首帧，实时计算所有点坐标
      if (!this.hitEntries.length) {
        this._computeHitEntries(this.state);
      }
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

    hitTest(clientX, clientY) {
      const hit = this.hitTestDetail(clientX, clientY);
      return hit ? hit.id : null;
    }

    _computeHitEntries(state) {
      const world = host.V4World;
      if (!world) return;
      const st = state || this.state || world.createInitialState();
      const entries = [];

      for (const node of world.NODES) {
        if (node.act === 2 && this.act2Fog > 0.72 && (st.act || 1) < 2) continue;
        const pos = this.normToScreen(node.x, node.y);
        const medR = node.isBoss ? 27 : node.type === 'shop' ? 24 : 23;
        const cy = pos.y - 12;
        const labelW = 92;
        const labelH = 22;
        entries.push({
          id: node.id,
          kind: 'node',
          data: node,
          x: pos.x,
          y: cy,
          r: medR + 14,
          lx: pos.x - labelW * 0.5,
          ly: cy + medR + 1,
          lw: labelW,
          lh: labelH + 6,
          priority: node.isBoss ? 2 : 1
        });
      }

      if ((st.act || 1) >= 2 || this.zoom <= 1.28) {
        for (const lm of world.DISTANT_LANDMARKS) {
          const pos = this.normToScreen(lm.x, lm.y);
          entries.push({
            id: lm.id,
            kind: 'landmark',
            data: lm,
            x: pos.x,
            y: pos.y,
            r: 32,
            lx: pos.x - 46,
            ly: pos.y + 12,
            lw: 92,
            lh: 24,
            priority: 0
          });
        }
      }
      this.hitEntries = entries;
    }

    /* ==================== 触摸 / 鼠标拖拽平移与缩放绑定 ==================== */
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
          this._dragStart = { x: pt.x, y: pt.y, camX: this.targetCamX, camY: this.targetCamY, clientX: e.clientX, clientY: e.clientY };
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
          if (hit) {
            if (hit.kind === 'node' && typeof this.opts.onNodeClick === 'function') {
              this.opts.onNodeClick(hit.id, hit.data);
            } else if (hit.kind === 'landmark' && typeof this.opts.onLandmarkClick === 'function') {
              this.opts.onLandmarkClick(hit.id, hit.data);
            }
          }
        }
      };

      const onWheel = (e) => {
        e.preventDefault();
        this.revealAnim = null;
        const factor = e.deltaY > 0 ? 0.9 : 1.11;
        this.setZoom(this.targetZoom * factor);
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

    /* ==================== 每帧物理步进（缓动镜头、云雾消散、银杏叶飘落） ==================== */
    step(dtRaw) {
      const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
      this.timeSec += dt;

      if (this.mapReady && this.mapFadeIn < 1) {
        this.mapFadeIn = Math.min(1, this.mapFadeIn + dt * 3.2);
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
        this.act2Fog = clamp(1 - easeOutCubic(clamp((t - 0.12) / 0.78, 0, 1)), 0, 1);
        this._clampCamera(true);
        if (t >= 1) {
          const cb = anim.onComplete;
          this.revealAnim = null;
          this.targetZoom = 1.0;
          this.targetCamX = 0.50;
          this.targetCamY = 0.50;
          this.act2Fog = 0;
          this.targetAct2Fog = 0;
          if (cb) cb();
        }
      } else {
        const k = 1 - Math.exp(-dt * 8.5);
        this.zoom = lerp(this.zoom, this.targetZoom, k);
        this.camX = lerp(this.camX, this.targetCamX, k);
        this.camY = lerp(this.camY, this.targetCamY, k);
        this._clampCamera(true);

        const fogK = 1 - Math.exp(-dt * 2.6);
        this.act2Fog = lerp(this.act2Fog, this.targetAct2Fog, fogK);
      }

      // 飘落金黄银杏与红叶
      for (const lf of this.leaves) {
        lf.x += (lf.vx + Math.sin(this.timeSec * lf.swayFreq + lf.phase) * lf.swayAmp) * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.spin * dt;
        if (lf.y > 1.06 || lf.x < -0.08) {
          lf.y = -0.05 - Math.random() * 0.12;
          lf.x = 0.15 + Math.random() * 1.0;
        }
      }

      // 暮光微尘
      for (const m of this.motes) {
        m.y += m.vy * dt;
        m.x += Math.sin(this.timeSec * 0.7 + m.phase) * 0.004 * dt;
        if (m.y < -0.04) {
          m.y = 1.04;
          m.x = Math.random();
        }
      }
    }

    /* ==================== 主渲染流程 ==================== */
    draw(now = performance.now(), externalState) {
      const world = host.V4World;
      const state = externalState || this.state || (world ? world.createInitialState() : null);
      if (externalState) this.setState(externalState);

      const g = this.g;
      g.save();
      g.scale(this.dpr, this.dpr);

      // 1. 电影级高清暖夕阳底图（world-map.webp）与优雅暮色渐层兜底
      this._drawBackgroundMap(g, now);

      // 2. 环境暖灯呼吸光晕、江面波光、天外霞光与雨洼涟漪
      this._drawAtmosphericLights(g, now, state);

      // 3. 手绘暗金点线路径（贴合实景道路，绝不喧宾夺主）
      if (world && state) {
        this._drawPaths(g, now, state);
      }

      // 4. 未解锁街区半透明夕阳薄雾（打赢夏燃 Zoom-Out 时丝滑散去）& 天际轻云
      this._drawCloudsAndMist(g, now, state);

      // 5. 远方史诗地标标牌（江城大桥 / 江城体育馆 / 天外擂台）
      this.hitEntries = [];
      if (world && state) {
        this._drawDistantLandmarks(g, now, state);
        // 6. 原版金属斜切据点底座 + 发小原画头像 + 状态星标/铁锁/呼吸推荐环
        this._drawWorldNodes(g, now, state);
      }

      // 7. 飘落金黄银杏叶与夕阳金尘
      this._drawLeavesAndMotes(g, now);

      // 8. 顶部与底部深藏青羽化暗角（让顶部/底部 UI 浮层自然融合）
      this._drawEdgeVignette(g);

      g.restore();
    }

    _drawBackgroundMap(g, now) {
      // 精致暮色渐变底（仅在底图加载前瞬间兜底）
      const bg = g.createLinearGradient(0, 0, 0, this.H);
      bg.addColorStop(0, '#1b2640');
      bg.addColorStop(0.28, '#5f4656');
      bg.addColorStop(0.55, '#8c533c');
      bg.addColorStop(1, '#261e26');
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

        // 淡淡暖夕阳空气透视微光（随时间柔和呼吸）
        const duskGlow = g.createRadialGradient(this.W * 0.78, this.H * 0.14, 12, this.W * 0.78, this.H * 0.14, this.W * 0.95);
        const shimmer = 0.06 + 0.03 * Math.sin(now * 0.0009);
        duskGlow.addColorStop(0, `rgba(255,214,126,${shimmer + 0.05})`);
        duskGlow.addColorStop(0.55, `rgba(255,164,84,${shimmer * 0.5})`);
        duskGlow.addColorStop(1, 'rgba(11,19,30,0)');
        g.fillStyle = duskGlow;
        g.fillRect(0, 0, this.W, this.H);
      }
    }

    _drawAtmosphericLights(g, now, state) {
      const act = state ? (state.act || 1) : 1;
      const { mapW } = this._baseMapDims();
      const dw = mapW * this.zoom;

      g.save();
      g.globalCompositeOperation = 'screen';
      for (const l of AMBIENT_LIGHTS) {
        if (l.act === 2 && act < 2 && this.act2Fog > 0.85) continue;
        const pos = this.normToScreen(l.x, l.y);
        if (pos.x < -80 || pos.x > this.W + 80 || pos.y < -80 || pos.y > this.H + 80) continue;
        const rad = l.r * dw;
        const pulse = 0.78 + 0.22 * Math.sin(now * 0.001 * l.pulse + l.x * 11);
        const fogMul = l.act === 2 ? clamp(1 - this.act2Fog * 0.75, 0.2, 1) : 1;
        const a = l.alpha * pulse * fogMul;
        const [r, gr, b] = l.color;
        const grad = g.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, rad);
        grad.addColorStop(0, `rgba(${r},${gr},${b},${a})`);
        grad.addColorStop(0.5, `rgba(${r},${gr},${b},${a * 0.42})`);
        grad.addColorStop(1, `rgba(${r},${gr},${b},0)`);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(pos.x, pos.y, rad, 0, TAU);
        g.fill();
      }

      // 江面夕阳波光（仅江面进入视野时）
      const riverPt = this.normToScreen(0.58, 0.285);
      if (riverPt.y > -30 && riverPt.y < this.H + 30 && this.act2Fog < 0.75) {
        const alphaBase = (1 - this.act2Fog) * 0.32;
        for (let i = 0; i < 9; i++) {
          const rx = 0.30 + ((i * 0.073 + Math.sin(now * 0.0007 + i) * 0.015) % 0.56);
          const ry = 0.265 + (i % 4) * 0.014;
          const p = this.normToScreen(rx, ry);
          const tw = 10 + (i % 3) * 8;
          const flicker = 0.45 + 0.55 * Math.sin(now * 0.003 + i * 2.1);
          g.fillStyle = `rgba(255,224,142,${alphaBase * flicker})`;
          g.fillRect(p.x - tw * 0.5, p.y, tw, 1.5);
        }
      }
      g.restore();

      // 巷口雨地细微水涟漪
      const rainPos = this.normToScreen(0.49, 0.675);
      if (rainPos.y > 0 && rainPos.y < this.H) {
        const ripple = (now * 0.00075) % 1;
        g.save();
        g.strokeStyle = `rgba(148,236,245,${(1 - ripple) * 0.38})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(rainPos.x, rainPos.y, 4 + ripple * 16, 2 + ripple * 7, 0, 0, TAU);
        g.stroke();
        g.restore();
      }
    }

    _drawPaths(g, now, state) {
      const world = host.V4World;
      const act = state.act || 1;
      const dashOffset = -(now * 0.015) % 16;

      g.save();
      g.lineCap = 'round';
      for (const p of world.MAP_PATHS) {
        if (p.act === 3 && act < 2) continue;
        if (p.act === 2 && act < 2 && this.act2Fog > 0.8) continue;

        const a = world.NODE_MAP[p.from] || world.LANDMARK_MAP[p.from];
        const b = world.NODE_MAP[p.to] || world.LANDMARK_MAP[p.to];
        if (!a || !b) continue;

        const pa = this.normToScreen(a.x, a.y);
        const pb = this.normToScreen(b.x, b.y);
        const mx = (pa.x + pb.x) * 0.5 + (pb.y - pa.y) * 0.06;
        const my = (pa.y + pb.y) * 0.5 - (pb.x - pa.x) * 0.04;

        const aUnlocked = world.NODE_MAP[p.from] ? world.isNodeUnlocked(state, p.from) : false;
        const bUnlocked = world.NODE_MAP[p.to] ? world.isNodeUnlocked(state, p.to) : false;
        const bothCleared = state.clearedNodes.includes(p.from) && (state.clearedNodes.includes(p.to) || p.to === 'kiosk');

        const fogAlpha = p.act === 2 ? clamp(1 - this.act2Fog, 0, 1) : p.act === 3 ? 0.45 : 1;
        if (fogAlpha <= 0.02) continue;

        g.save();
        g.globalAlpha = fogAlpha;
        // 暗底描边让路线在亮色路面也清晰
        g.beginPath();
        g.moveTo(pa.x, pa.y);
        g.quadraticCurveTo(mx, my, pb.x, pb.y);
        g.strokeStyle = 'rgba(11,19,30,0.42)';
        g.lineWidth = bothCleared ? 3.8 : 2.8;
        g.setLineDash(bothCleared ? [] : [5, 7]);
        g.lineDashOffset = dashOffset;
        g.stroke();

        // 金线 / 青线主色
        g.strokeStyle = p.style === 'mist'
          ? 'rgba(255,214,126,0.42)'
          : bothCleared
            ? 'rgba(255,214,112,0.82)'
            : (aUnlocked && bUnlocked)
              ? 'rgba(126,234,218,0.68)'
              : 'rgba(235,212,175,0.28)';
        g.lineWidth = bothCleared ? 1.8 : 1.4;
        g.stroke();
        g.restore();
      }
      g.restore();
    }

    _drawCloudsAndMist(g, now, state) {
      const act = state ? (state.act || 1) : 1;
      const { mapW, mapH } = this._baseMapDims();
      const dw = mapW * this.zoom;
      const dh = mapH * this.zoom;

      // 第一幕未解锁青藤街区的柔美暮色云雾带（第一幕特写时柔掩小区北界，打赢夏燃 Zoom-Out 时丝滑散去）
      if (this.act2Fog > 0.015) {
        const boundary = this.normToScreen(0.5, 0.625);
        const topEdge = this.normToScreen(0.5, 0.0);
        const mistGrad = g.createLinearGradient(0, Math.min(0, topEdge.y), 0, boundary.y + 46);
        mistGrad.addColorStop(0, `rgba(14,22,40,${0.76 * this.act2Fog})`);
        mistGrad.addColorStop(0.56, `rgba(42,36,58,${0.62 * this.act2Fog})`);
        mistGrad.addColorStop(0.84, `rgba(116,74,64,${0.34 * this.act2Fog})`);
        mistGrad.addColorStop(1, 'rgba(116,74,64,0)');
        g.fillStyle = mistGrad;
        g.fillRect(0, 0, this.W, Math.max(0, boundary.y + 50));
      }

      // 缓缓飘动的云朵薄雾团
      for (const c of CLOUD_PUFFS) {
        const isAct2Layer = c.layer === 'act2';
        const layerAlpha = isAct2Layer ? this.act2Fog * 0.42 : (act >= 2 ? 0.16 : 0.28);
        if (layerAlpha <= 0.015) continue;

        const driftX = (c.x + Math.sin(this.timeSec * 0.22 + c.phase) * 0.04 + this.timeSec * c.speed) % 1.2;
        const nx = driftX < -0.1 ? driftX + 1.2 : driftX;
        const pos = this.normToScreen(nx, c.y);
        const rx = c.rx * dw;
        const ry = c.ry * dh;
        if (pos.y + ry < -20 || pos.y - ry > this.H + 20) continue;

        g.save();
        g.translate(pos.x, pos.y);
        g.scale(1, ry / Math.max(1, rx));
        const cg = g.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        if (isAct2Layer) {
          cg.addColorStop(0, `rgba(255,204,148,${layerAlpha * 0.92})`);
          cg.addColorStop(0.55, `rgba(74,60,86,${layerAlpha * 0.65})`);
          cg.addColorStop(1, 'rgba(30,36,58,0)');
        } else {
          cg.addColorStop(0, `rgba(255,232,182,${layerAlpha})`);
          cg.addColorStop(0.6, `rgba(240,180,126,${layerAlpha * 0.45})`);
          cg.addColorStop(1, 'rgba(240,180,126,0)');
        }
        g.fillStyle = cg;
        g.beginPath();
        g.arc(0, 0, rx, 0, TAU);
        g.fill();
        g.restore();
      }
    }

    _drawDistantLandmarks(g, now, state) {
      const world = host.V4World;
      const act = state.act || 1;
      // 第一幕聚焦小区时完全隐藏远方江城/天外擂，仅在第二幕或玩家手动切至全景远眺（zoom<=1.18）时惊艳显现
      const vis = act >= 2 ? 1 : clamp((1.18 - this.zoom) / 0.16, 0, 0.85);
      if (vis <= 0.04) return;

      for (const lm of world.DISTANT_LANDMARKS) {
        const pos = this.normToScreen(lm.x, lm.y);
        if (pos.x < -60 || pos.x > this.W + 60 || pos.y < -40 || pos.y > this.H + 40) continue;

        const isHeaven = lm.id === 'heaven';
        const pulse = 0.5 + 0.5 * Math.sin(now * 0.0024 + lm.x * 9);
        const hovered = this.hoverId === lm.id;

        g.save();
        g.globalAlpha = vis;

        // 雾中金环底座
        const ringR = isHeaven ? 19 : 15;
        const glow = g.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, ringR * 2.1);
        glow.addColorStop(0, isHeaven ? `rgba(255,222,118,${0.48 + pulse * 0.22})` : `rgba(126,234,218,${0.26 + pulse * 0.14})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(pos.x, pos.y, ringR * 2.1, 0, TAU);
        g.fill();

        // 徽章本体（2.5px 浓墨漫画框 + 硬质实心投影）
        g.beginPath();
        g.arc(pos.x + 2.5, pos.y + 3, ringR, 0, TAU);
        g.fillStyle = 'rgba(10, 6, 12, 0.82)';
        g.fill();

        g.beginPath();
        g.arc(pos.x, pos.y, ringR, 0, TAU);
        g.fillStyle = isHeaven ? 'rgba(54,28,12,0.88)' : 'rgba(13,24,38,0.86)';
        g.fill();
        g.strokeStyle = '#110a0d';
        g.lineWidth = 2.6;
        g.stroke();
        g.beginPath();
        g.arc(pos.x, pos.y, ringR - 1.5, 0, TAU);
        g.strokeStyle = isHeaven ? '#ffdf7e' : hovered ? '#7eeada' : 'rgba(232,189,117,0.82)';
        g.lineWidth = hovered ? 2.0 : 1.4;
        g.stroke();

        if (isHeaven) {
          drawCelestialCrest(g, pos.x, pos.y, ringR, now);
        } else {
          drawPadlock(g, pos.x, pos.y + 0.5, 0.85, '#e8d4a6', '#101824');
        }

        // 斜切远景铭牌（屏幕左右贴边自动内收防裁切，浓墨漫画质地）
        const label = isHeaven ? '天外擂台 · SSR' : lm.name;
        g.font = `900 10.5px ${fonts}`;
        const tw = g.measureText(label).width;
        const pw = Math.max(62, tw + 18);
        const ph = 18;
        const px = (pos.x >= 0 && pos.x <= this.W) ? clamp(pos.x - pw * 0.5, 6, this.W - pw - 6) : (pos.x - pw * 0.5);
        const py = pos.y + ringR + 4;

        drawMangaPlate(
          g, px, py, pw, ph, 4.5,
          isHeaven ? 'rgba(48,22,8,0.92)' : 'rgba(11,19,30,0.90)',
          isHeaven ? '#ffcf62' : 'rgba(232,189,117,0.72)',
          { shadowX: 2.5, shadowY: 3, inkWidth: 2.4 }
        );
        g.fillStyle = isHeaven ? '#ffea9e' : '#f2dfc0';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, px + pw * 0.5, py + ph * 0.52);

        g.restore();

        this.hitEntries.push({
          id: lm.id,
          kind: 'landmark',
          data: lm,
          x: pos.x,
          y: pos.y,
          r: ringR + 14,
          lx: px - 4,
          ly: py - 2,
          lw: pw + 8,
          lh: ph + 6,
          priority: 0
        });
      }
    }

    _drawWorldNodes(g, now, state) {
      const world = host.V4World;
      const act = state.act || 1;
      const rivalsImg = this._getRivalsImage();
      const readyFakes = world.getReadyFakes ? world.getReadyFakes(state) : [];

      // 围观热浪与晋升声势：联动 state.crowdCount 与已打穿据点数
      const clearedCount = Array.isArray(state.clearedNodes) ? state.clearedNodes.length : 0;
      const rawCrowd = Number(state.crowdCount);
      const effectiveCrowd = (Number.isFinite(rawCrowd) && rawCrowd > 0)
        ? rawCrowd
        : (clearedCount * 24 + Math.round((state.reputation || 0) * 0.4));
      const crowdHeat = clamp(effectiveCrowd / 180, 0, 1.5);

      // 按屏幕 Y 从上到下排序绘制，确保近景节点永远压在远景节点上方
      const ordered = world.NODES.slice().sort((a, b) => a.y - b.y);

      for (const node of ordered) {
        if (node.act === 2 && act < 2 && this.act2Fog > 0.78) continue;

        const st = world.getNodeStatus(state, node.id);
        const pos = this.normToScreen(node.x, node.y);
        if (pos.x < -70 || pos.x > this.W + 70 || pos.y < -70 || pos.y > this.H + 70) continue;

        const nodeAlpha = node.act === 2 && act < 2 ? clamp(1 - this.act2Fog, 0, 1) : 1;
        const isSelected = state.selectedNodeId === node.id;
        const isHovered = this.hoverId === node.id;
        const isShop = node.type === 'shop';
        const isBoss = !!node.isBoss;
        const isHybrid = node.type === 'hybrid';
        const eventTag = !isShop ? (node.triggerTag || NODE_EVENT_TAGS[node.id] || '') : '';
        const isUrgentEvent = !isShop && st.unlocked && !st.cleared && (
          /[!！]$/.test(eventTag) ||
          ['ambush', 'letter', 'arena_call', 'bounty', 'grand_letter'].includes(node.triggerType)
        );

        // 在全景 zoom=1.0 时略微收紧一点半径防止视觉拥挤，近景时饱满大气
        const zoomScale = lerp(0.90, 1.06, clamp((this.zoom - 1.0) / 0.5, 0, 1));
        const medR = Math.round((isBoss ? 25 : isShop ? 22 : 21) * zoomScale);
        const bob = (st.isRecommended || isUrgentEvent) ? Math.sin(now * 0.0044 + node.x * 7) * 2.4 : 0;
        const cx = pos.x;
        const cy = pos.y - medR * 0.52 + bob;

        g.save();
        g.globalAlpha = nodeAlpha;

        // 1. 地面底座光圈与定位三角针（严丝合缝钉在原画建筑正上方）
        const footGrad = g.createRadialGradient(pos.x, pos.y + 2, 1, pos.x, pos.y + 2, medR * 0.95);
        footGrad.addColorStop(0, isShop ? 'rgba(255,196,86,0.58)' : isBoss ? 'rgba(250,84,48,0.52)' : st.cleared ? 'rgba(255,190,82,0.44)' : 'rgba(9,16,28,0.68)');
        footGrad.addColorStop(1, 'rgba(9,16,28,0)');
        g.fillStyle = footGrad;
        g.beginPath();
        g.ellipse(pos.x, pos.y + 2, medR * 0.95, medR * 0.42, 0, 0, TAU);
        g.fill();

        // 1B. 已打穿据点周围：细微金红荣耀星芒（随晋升进度亮出一路战绩！）
        if (st.cleared && !isShop) {
          this._drawClearedGlory(g, cx, cy, medR, now, node, st, clearedCount);
        }

        // 1C. 当前激战 / 叫阵 / 踢馆擂台周围：随围观热度增长的温暖流动漫画欢呼光点
        if (!isShop && st.unlocked && !st.cleared && (st.isRecommended || isUrgentEvent || isBoss)) {
          this._drawCrowdHeatAura(g, cx, cy, medR, now, node, crowdHeat, st.isRecommended || isBoss);
        }

        // 底部金色短指针（2.5px 浓墨边）
        g.beginPath();
        g.moveTo(cx - 5.5, cy + medR - 3);
        g.lineTo(cx + 5.5, cy + medR - 3);
        g.lineTo(pos.x, pos.y + 2);
        g.closePath();
        g.fillStyle = st.unlocked ? (isBoss ? '#fa5430' : '#ffce62') : '#5d6a7a';
        g.fill();
        g.strokeStyle = '#110a0d';
        g.lineWidth = 2.2;
        g.lineJoin = 'round';
        g.stroke();

        // 2. 当前推荐/叫阵目标：双层呼吸金红环扩散！
        if (st.isRecommended) {
          const p1 = (now * 0.00095) % 1;
          const p2 = (now * 0.00095 + 0.5) % 1;
          for (const p of [p1, p2]) {
            const rr = medR + 3 + p * 18;
            g.beginPath();
            g.arc(cx, cy, rr, 0, TAU);
            g.strokeStyle = (isBoss || isUrgentEvent)
              ? `rgba(255,104,58,${(1 - p) * 0.90})`
              : `rgba(255,212,102,${(1 - p) * 0.90})`;
            g.lineWidth = 2.6 * (1 - p * 0.5);
            g.stroke();
          }
        }

        // 3. 选中态青金光环 / 小卖部常驻暖灯晕
        if (isSelected || isHovered) {
          g.beginPath();
          g.arc(cx, cy, medR + 4.8, 0, TAU);
          g.strokeStyle = isSelected ? '#7eeada' : 'rgba(255,224,142,0.88)';
          g.lineWidth = isSelected ? 2.6 : 2.0;
          g.stroke();
        }
        if (isShop) {
          const shopPulse = 0.5 + 0.5 * Math.sin(now * 0.0032);
          const sg = g.createRadialGradient(cx, cy, medR * 0.4, cx, cy, medR * 1.9);
          sg.addColorStop(0, `rgba(255,204,98,${0.42 + shopPulse * 0.16})`);
          sg.addColorStop(1, 'rgba(255,160,50,0)');
          g.fillStyle = sg;
          g.beginPath();
          g.arc(cx, cy, medR * 1.9, 0, TAU);
          g.fill();
        }

        // 4. Boss 两侧赤金双翼角饰（浓墨硬核描边 + 硬质投影）
        if (isBoss && st.unlocked) {
          for (const side of [-1, 1]) {
            g.save();
            g.translate(cx, cy);
            g.scale(side, 1);
            // 硬质投影
            g.beginPath();
            g.moveTo(medR - 2 + side * 2, -6 + 3);
            g.lineTo(medR + 9 + side * 2, -11 + 3);
            g.lineTo(medR + 6 + side * 2, 0 + 3);
            g.lineTo(medR + 10 + side * 2, 6 + 3);
            g.lineTo(medR - 2 + side * 2, 7 + 3);
            g.closePath();
            g.fillStyle = 'rgba(10,6,11,0.82)';
            g.fill();

            g.beginPath();
            g.moveTo(medR - 2, -6);
            g.lineTo(medR + 9, -11);
            g.lineTo(medR + 6, 0);
            g.lineTo(medR + 10, 6);
            g.lineTo(medR - 2, 7);
            g.closePath();
            g.fillStyle = '#ffbe4d';
            g.strokeStyle = '#140a0c';
            g.lineWidth = 2.4;
            g.lineJoin = 'round';
            g.fill();
            g.stroke();
            g.restore();
          }
        }

        // 5. 徽章底圆（硬质实心偏移投影，告别软糊 shadowBlur）+ 发小原画头像 / 小卖部雨棚灯徽
        g.beginPath();
        g.arc(cx + 3.2, cy + 4.0, medR + 0.6, 0, TAU);
        g.fillStyle = 'rgba(10, 6, 12, 0.88)';
        g.fill();

        g.beginPath();
        g.arc(cx, cy, medR, 0, TAU);
        g.fillStyle = '#121b28';
        g.fill();

        g.save();
        g.beginPath();
        g.arc(cx, cy, medR - 2.4, 0, TAU);
        g.clip();
        if (isShop) {
          const shopBg = g.createLinearGradient(cx, cy - medR, cx, cy + medR);
          shopBg.addColorStop(0, '#4f2416');
          shopBg.addColorStop(1, '#1d1216');
          g.fillStyle = shopBg;
          g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
          drawLanternEmblem(g, cx, cy + 1, medR * 0.86, now);
        } else if (node.avatarIdx >= 0) {
          const soloImg = this._getRivalPortrait(node.avatarIdx);
          const d = (medR - 1.5) * 2;
          if (!st.unlocked) {
            g.filter = 'grayscale(100%) brightness(48%) contrast(95%)';
          }
          if (soloImg) {
            // 等比居中偏上裁切（零裂缝、零拉伸）
            const sw = soloImg.naturalWidth || soloImg.width || 384;
            const sh = soloImg.naturalHeight || soloImg.height || 384;
            const crop = Math.min(sw, sh);
            const sx = (sw - crop) * 0.5;
            const sy = Math.max(0, (sh - crop) * 0.25);
            g.drawImage(soloImg, sx, sy, crop, crop, cx - d * 0.5, cy - d * 0.5, d, d);
          } else if (rivalsImg) {
            const cw = rivalsImg.width / 3;
            const ch = rivalsImg.height / 3;
            const tx = (node.avatarIdx % 3) * cw;
            const ty = Math.floor(node.avatarIdx / 3) * ch;
            g.drawImage(rivalsImg, tx + 10, ty + 8, cw - 20, ch - 20, cx - d * 0.5, cy - d * 0.5, d, d);
          } else {
            g.fillStyle = st.unlocked ? '#22222e' : '#15151e';
            g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
            if (node.kid) {
              g.fillStyle = st.unlocked ? '#FAF6EE' : '#7f8998';
              g.font = `1000 ${Math.round(medR * 0.78)}px ${fonts}`;
              g.textAlign = 'center';
              g.textBaseline = 'middle';
              g.fillText(String(node.kid).slice(0, 1), cx, cy + 1);
            }
          }
          g.filter = 'none';
          if (!st.unlocked) {
            g.fillStyle = 'rgba(11,18,28,0.42)';
            g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
          }
        } else {
          g.fillStyle = st.unlocked ? '#25374d' : '#18202c';
          g.fillRect(cx - medR, cy - medR, medR * 2, medR * 2);
        }
        g.restore();

        // 浓墨漫画硬核双层外框（2.5px 浓墨外圈 + 金属高光内圈 + 细墨内分界）
        const rimGrad = g.createLinearGradient(cx - medR, cy - medR, cx + medR, cy + medR);
        if (!st.unlocked) {
          rimGrad.addColorStop(0, '#8a96a6');
          rimGrad.addColorStop(0.5, '#4b5563');
          rimGrad.addColorStop(1, '#2d3540');
        } else if (isBoss) {
          rimGrad.addColorStop(0, '#fff3b0');
          rimGrad.addColorStop(0.45, '#ff8e3c');
          rimGrad.addColorStop(1, '#b82a14');
        } else if (isShop) {
          rimGrad.addColorStop(0, '#fff4be');
          rimGrad.addColorStop(0.5, '#ffbe44');
          rimGrad.addColorStop(1, '#a84d18');
        } else {
          rimGrad.addColorStop(0, '#fff1b5');
          rimGrad.addColorStop(0.5, '#e8b355');
          rimGrad.addColorStop(1, '#7c4c1c');
        }
        g.beginPath();
        g.arc(cx, cy, medR - 1.4, 0, TAU);
        g.strokeStyle = rimGrad;
        g.lineWidth = 2.8;
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, medR + 0.6, 0, TAU);
        g.strokeStyle = '#110a0d';
        g.lineWidth = 2.6;
        g.stroke();
        g.beginPath();
        g.arc(cx, cy, medR - 3.0, 0, TAU);
        g.strokeStyle = 'rgba(14, 9, 13, 0.85)';
        g.lineWidth = 1.2;
        g.stroke();

        // 6. 锁定灰锁图标 / 已通关 P5 倾斜评级小印章（S+/S/A/B，无评级时回退金星） / 文具街鉴卡角标 / 小卖部提示红点
        const nodeGrade = (!isShop && state.nodeGrades && state.nodeGrades[node.id])
          ? String(state.nodeGrades[node.id]).trim().toUpperCase()
          : '';
        if (!st.unlocked) {
          drawPadlock(g, cx, cy + 1, 1.0, '#d0d7e2', '#101824');
        } else if (st.cleared && !isShop && (nodeGrade === 'S+' || nodeGrade === 'S' || nodeGrade === 'A' || nodeGrade === 'B')) {
          drawP5GradeStamp(g, cx + medR * 0.78, cy - medR * 0.78, nodeGrade, this.W, {
            riskyCleared: st.riskyCleared,
            now
          });
        } else if (st.cleared) {
          const sx = cx + medR * 0.72;
          const sy = cy - medR * 0.72;
          g.beginPath();
          g.arc(sx + 1.8, sy + 2.2, 8.8, 0, TAU);
          g.fillStyle = 'rgba(10,6,11,0.85)';
          g.fill();
          g.beginPath();
          g.arc(sx, sy, 8.8, 0, TAU);
          g.fillStyle = st.riskyCleared ? '#b82012' : '#1a2330';
          g.fill();
          g.strokeStyle = '#110a0d';
          g.lineWidth = 2.4;
          g.stroke();
          g.beginPath();
          g.arc(sx, sy, 7.4, 0, TAU);
          g.strokeStyle = '#ffdf78';
          g.lineWidth = 1.3;
          g.stroke();
          drawStar(g, sx, sy, 6.2, 2.8, '#ffe26a', '#592906');
          if (st.riskyCleared) {
            drawStar(g, sx - 9.5, sy - 4.5, 4.6, 2.1, '#ff8e47', '#260a06');
          }
        }

        if (isHybrid && st.unlocked) {
          const tx = cx - medR * 0.76;
          const ty = cy - medR * 0.72;
          drawMangaPlate(g, tx - 10, ty - 7.5, 20, 15, 3, '#103940', '#7eeada', { shadowX: 2, shadowY: 2.2, inkWidth: 2.2 });
          g.fillStyle = '#d6fff8';
          g.font = `1000 9.5px ${fonts}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('鉴', tx, ty + 0.5);
        }

        if (isShop && ((state.pot && state.pot.mao > 0) || readyFakes.length > 0)) {
          const bx = cx + medR * 0.74;
          const by = cy - medR * 0.74;
          const dotPulse = 1 + 0.16 * Math.sin(now * 0.007);
          g.beginPath();
          g.arc(bx + 1.5, by + 2, 6.4 * dotPulse, 0, TAU);
          g.fillStyle = 'rgba(10,6,11,0.82)';
          g.fill();
          g.beginPath();
          g.arc(bx, by, 6.4 * dotPulse, 0, TAU);
          g.fillStyle = readyFakes.length > 0 ? '#fa5430' : '#ffce62';
          g.fill();
          g.strokeStyle = '#110a0d';
          g.lineWidth = 2.4;
          g.stroke();
        }

        // 7. 动态对手事件漫画印章（「踢馆!」「战书!」「叫阵!」「悬赏!」「请柬!」等，替代纯「推荐」）
        if (!isShop && st.unlocked && !st.cleared && eventTag) {
          drawMangaEventStamp(g, cx, cy - medR - 6, eventTag, this.W, {
            isUrgent: isUrgentEvent,
            isRecommended: st.isRecommended,
            isBoss,
            now,
            seed: node.x * 13 + node.y * 7
          });
        } else if (st.isRecommended) {
          drawMangaEventStamp(g, cx, cy - medR - 6, isBoss ? '首领战' : '推荐', this.W, {
            isUrgent: isBoss,
            isRecommended: true,
            isBoss,
            now,
            seed: node.x * 13
          });
        }

        // 8. 节点下方浓墨漫画硬核名牌（保留 shortName 防截字与自适应宽，2.5px 浓墨描边 + 硬质投影）
        const shortPlace = node.shortName || node.name;
        const titleText = isShop ? shortPlace : `${node.kid} · ${shortPlace}`;
        g.font = `900 ${isBoss ? 11.5 : 10.5}px ${fonts}`;
        const measured = g.measureText(titleText).width;
        const pw = Math.max(70, Math.ceil(measured) + 20);
        const ph = isBoss ? 22 : 20;
        const px = (cx >= -20 && cx <= this.W + 20) ? clamp(cx - pw * 0.5, 6, this.W - pw - 6) : (cx - pw * 0.5);
        const py = pos.y + 4;

        const plateBg = !st.unlocked
          ? 'rgba(13,20,30,0.88)'
          : isBoss
            ? 'rgba(46,15,13,0.96)'
            : isShop
              ? 'rgba(44,25,13,0.96)'
              : 'rgba(13,21,34,0.94)';
        const plateBorder = !st.unlocked
          ? 'rgba(132,148,168,0.55)'
          : isSelected
            ? '#7eeada'
            : isBoss
              ? '#ff7d47'
              : '#f0c474';

        drawMangaPlate(g, px, py, pw, ph, 5, plateBg, plateBorder, {
          shadowX: 3,
          shadowY: 3.5,
          inkWidth: 2.5,
          innerWidth: isSelected ? 1.55 : 1.15
        });
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineJoin = 'round';
        g.lineWidth = 2.2;
        g.strokeStyle = '#0e090d';
        g.strokeText(titleText, px + pw * 0.5, py + ph * 0.53);
        g.fillStyle = !st.unlocked ? '#a5b3c4' : isBoss ? '#ffeaab' : isShop ? '#ffdc8a' : '#fff5de';
        g.fillText(titleText, px + pw * 0.5, py + ph * 0.53);

        g.restore();

        // 注册屏幕空间点击命中盒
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

    _drawClearedGlory(g, cx, cy, medR, now, node, st, clearedCount) {
      const seed = node.x * 19 + node.y * 11;
      const boost = clamp(0.75 + clearedCount * 0.08, 0.75, 1.35);

      g.save();
      // 金红暖辉底晕
      const auraR = medR * 1.62;
      const aura = g.createRadialGradient(cx, cy, medR * 0.55, cx, cy, auraR);
      aura.addColorStop(0, st.riskyCleared ? 'rgba(255, 118, 62, 0.34)' : 'rgba(255, 212, 102, 0.28)');
      aura.addColorStop(0.6, 'rgba(255, 130, 58, 0.14)');
      aura.addColorStop(1, 'rgba(255, 130, 58, 0)');
      g.fillStyle = aura;
      g.beginPath();
      g.arc(cx, cy, auraR, 0, TAU);
      g.fill();

      // 细微旋转金红荣耀星芒（四角漫画星）
      const sparkCount = st.riskyCleared ? 5 : 4;
      for (let i = 0; i < sparkCount; i++) {
        const ang = (i / sparkCount) * TAU + now * 0.00055 + seed;
        const distR = medR + 7.5 + (i % 2) * 4.5 + Math.sin(now * 0.003 + i * 2 + seed) * 1.6;
        const sx = cx + Math.cos(ang) * distR;
        const sy = cy + Math.sin(ang) * distR;
        const tw = 0.55 + 0.45 * Math.sin(now * 0.0048 + i * 1.7 + seed);
        const r = (3.4 + (i % 2) * 1.4) * boost * (0.72 + 0.28 * tw);
        g.globalAlpha = 0.55 + 0.42 * tw;
        drawFourPointSpark(g, sx, sy, r, i % 2 === 0 ? '#ffe57a' : '#ff7b47', '#180a08');
      }
      g.restore();
    }

    _drawCrowdHeatAura(g, cx, cy, medR, now, node, crowdHeat, isPrimary) {
      const seed = node.x * 23 + node.y * 17;
      // 围观欢呼光点数随 crowdCount / 通关数自然增多（5 ~ 15 颗）
      const count = Math.round(clamp((isPrimary ? 6 : 4) + crowdHeat * (isPrimary ? 7 : 4), 4, 15));

      g.save();
      // 温暖围观热浪扩散光晕
      const heatR = medR * (1.75 + crowdHeat * 0.35);
      const pulse = 0.72 + 0.28 * Math.sin(now * 0.0042 + seed);
      const hg = g.createRadialGradient(cx, cy, medR * 0.4, cx, cy, heatR);
      hg.addColorStop(0, `rgba(255, 168, 72, ${(0.20 + crowdHeat * 0.14) * pulse})`);
      hg.addColorStop(0.55, `rgba(255, 96, 48, ${(0.12 + crowdHeat * 0.09) * pulse})`);
      hg.addColorStop(1, 'rgba(255, 96, 48, 0)');
      g.fillStyle = hg;
      g.beginPath();
      g.arc(cx, cy, heatR, 0, TAU);
      g.fill();

      // 温暖流动漫画欢呼光点（绕擂台上升涌动）
      for (let i = 0; i < count; i++) {
        const phase = ((now * 0.00058 + i / count + (seed % 1)) % 1);
        const arcA = -PI * 0.85 + ((i * 1.618) % 1) * TAU + Math.sin(now * 0.002 + i) * 0.22;
        const radial = medR + 6 + phase * (18 + crowdHeat * 8);
        const px = cx + Math.cos(arcA) * radial;
        const py = cy + Math.sin(arcA) * radial * 0.78 - phase * 11;
        const alpha = Math.sin(phase * PI) * (0.62 + crowdHeat * 0.25);
        const sz = (1.8 + (i % 3) * 0.85) * (0.75 + Math.sin(phase * PI) * 0.4);

        g.globalAlpha = clamp(alpha, 0, 0.92);
        const col = i % 3 === 0 ? '#ffeb8a' : i % 3 === 1 ? '#ff9642' : '#ff5e3a';
        if (i % 4 === 0 && isPrimary) {
          drawFourPointSpark(g, px, py, sz * 1.55, col, '#180a08');
        } else {
          g.beginPath();
          g.arc(px, py, sz, 0, TAU);
          g.fillStyle = col;
          g.fill();
          g.strokeStyle = 'rgba(18, 9, 12, 0.72)';
          g.lineWidth = 0.9;
          g.stroke();
        }
      }
      g.restore();
    }

    _drawLeavesAndMotes(g, now) {
      // 夕阳微尘
      g.save();
      for (const m of this.motes) {
        const sx = m.x * this.W;
        const sy = m.y * this.H;
        const tw = 0.5 + 0.5 * Math.sin(now * 0.002 + m.phase);
        g.fillStyle = `rgba(255,226,145,${m.alpha * tw})`;
        g.beginPath();
        g.arc(sx, sy, m.r, 0, TAU);
        g.fill();
      }

      // 飘落银杏/梧桐叶（带自然扇形弧度与轻盈翻转）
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
        if (lf.hue === 'ginkgo') {
          // 银杏扇叶剪影
          g.moveTo(0, s * 0.7);
          g.quadraticCurveTo(-s * 0.95, -s * 0.15, -s * 0.35, -s * 0.75);
          g.lineTo(0, -s * 0.38);
          g.lineTo(s * 0.35, -s * 0.75);
          g.quadraticCurveTo(s * 0.95, -s * 0.15, 0, s * 0.7);
          g.fillStyle = 'rgba(255,204,84,0.82)';
        } else {
          // 暖红梧桐叶剪影
          g.moveTo(0, s * 0.75);
          g.lineTo(-s * 0.8, 0);
          g.lineTo(-s * 0.25, -s * 0.2);
          g.lineTo(0, -s * 0.85);
          g.lineTo(s * 0.25, -s * 0.2);
          g.lineTo(s * 0.8, 0);
          g.fillStyle = 'rgba(236,118,54,0.78)';
        }
        g.closePath();
        g.fill();
        g.restore();
      }
      g.restore();
    }

    _drawEdgeVignette(g) {
      const topFade = g.createLinearGradient(0, 0, 0, 118);
      topFade.addColorStop(0, 'rgba(9,18,30,0.86)');
      topFade.addColorStop(0.55, 'rgba(9,18,30,0.34)');
      topFade.addColorStop(1, 'rgba(9,18,30,0)');
      g.fillStyle = topFade;
      g.fillRect(0, 0, this.W, 118);

      const botFade = g.createLinearGradient(0, this.H - 132, 0, this.H);
      botFade.addColorStop(0, 'rgba(9,18,30,0)');
      botFade.addColorStop(0.58, 'rgba(9,18,30,0.52)');
      botFade.addColorStop(1, 'rgba(9,18,30,0.92)');
      g.fillStyle = botFade;
      g.fillRect(0, this.H - 132, this.W, 132);
    }
  }

  // 兼容 `new V4MapRenderer(canvas, opts)`、`new V4MapRenderer.MapRenderer(...)` 与 `V4MapRenderer.create(...)`
  V4MapRenderer.MapRenderer = V4MapRenderer;
  V4MapRenderer.create = (canvas, opts) => new V4MapRenderer(canvas, opts);
  V4MapRenderer.NODE_EVENT_TAGS = NODE_EVENT_TAGS;

  host.V4MapRenderer = V4MapRenderer;
})(globalThis);
