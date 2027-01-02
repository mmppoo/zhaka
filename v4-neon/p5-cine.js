/* 《这卡我炸定了》v7.0.0 · Persona 5 电影级过场动画引擎 (window.V4Cine)
 * 纯前端、60fps、100% 离线 file:// 零依赖、纯矢量零像素回读、零 Emoji、空闲零 rAF
 */
(function (host) {
  'use strict';

  const PALETTE = {
    red: '#E60012',
    redBright: '#FF2436',
    redDeep: '#98000C',
    black: '#0B0B0F',
    ink: '#14141C',
    white: '#FAF6EE',
    pureWhite: '#FFFFFF',
    cyan: '#3CE8D5',
    cyanFlash: '#D8FFF9',
    gold: '#FFD43B'
  };

  const STYLE_ID = 'p5CineStyles';
  const CANVAS_ID = 'p5FxCanvas';
  const LAYER_ID = 'p5CineLayer';

  let stageEl = null;
  let canvasEl = null;
  let ctx = null;
  let layerEl = null;
  let W = 390;
  let H = 844;
  let dpr = 1;

  // 当前主阻塞过场任务（slashTransition / battleCutIn / allOutFinish / awakeningMaskRip）
  let activeJob = null;
  // 独立非阻塞特效任务（callingCardSlam，不锁输入，若被新过场抢占则自动和平结束）
  let activeFxJob = null;
  // 跳表计数器映射（防止同一元素重复叠加）
  const counterMap = new WeakMap();
  // 当前过场内部启动的跳表计数器，skip 时统一收口
  const internalCounters = new Set();

  /* ==================== 基础工具函数 ==================== */

  function nowMs() {
    return (host.performance && typeof host.performance.now === 'function')
      ? host.performance.now()
      : Date.now();
  }

  function raf(fn) {
    if (typeof host.requestAnimationFrame === 'function') {
      return { id: host.requestAnimationFrame(fn), viaRaf: true };
    }
    return { id: setTimeout(() => fn(nowMs()), 16), viaRaf: false };
  }

  function caf(handle) {
    if (!handle) return;
    if (handle.viaRaf && typeof host.cancelAnimationFrame === 'function') {
      host.cancelAnimationFrame(handle.id);
    } else {
      clearTimeout(handle.id);
    }
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeOutCubic(t) {
    const k = 1 - clamp(t, 0, 1);
    return 1 - k * k * k;
  }

  function easeOutQuart(t) {
    const k = 1 - clamp(t, 0, 1);
    return 1 - k * k * k * k;
  }

  function easeOutExpo(t) {
    const c = clamp(t, 0, 1);
    return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
  }

  function easeInOutCubic(t) {
    const c = clamp(t, 0, 1);
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  function easeOutBack(t, overshoot = 1.65) {
    const c = clamp(t, 0, 1);
    const c3 = overshoot + 1;
    return 1 + c3 * Math.pow(c - 1, 3) + overshoot * Math.pow(c - 1, 2);
  }

  function escapeChar(ch) {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      case "'": return '&#39;';
      default: return ch;
    }
  }

  function escapeHtml(str) {
    const s = str == null ? '' : String(str);
    return s.replace(/[&<>"']/g, escapeChar);
  }

  function safeColor(c, fallback) {
    if (typeof c === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(c.trim())) {
      return c.trim();
    }
    return fallback;
  }

  function safeImgSrc(src) {
    if (typeof src !== 'string') return '';
    const trimmed = src.trim();
    if (!trimmed) return '';
    if (/^(javascript|vbscript):/i.test(trimmed)) return '';
    return trimmed;
  }

  function sfx(method, arg) {
    try {
      if (method === 'vibrate' && host.navigator && host.navigator.userActivation && !host.navigator.userActivation.hasBeenActive) {
        return;
      }
      const api = host.V4SFX;
      if (api && typeof api[method] === 'function') {
        if (arg !== undefined) api[method](arg);
        else api[method]();
      }
    } catch (_) {}
  }

  function seededNoise(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  /* ==================== 自包含 GPU 样式注入 ==================== */

  function ensureStyles() {
    const doc = host.document;
    if (!doc || typeof doc.getElementById !== 'function') return;
    if (doc.getElementById(STYLE_ID)) return;
    const head = doc.head || doc.documentElement;
    if (!head || typeof doc.createElement !== 'function') return;

    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#' + CANVAS_ID + '{position:absolute;inset:0;width:100%;height:100%;z-index:65;pointer-events:none;display:block;overflow:hidden;overflow:clip;}',
      '#' + LAYER_ID + '{position:absolute;inset:0;width:100%;height:100%;z-index:66;pointer-events:none;overflow:hidden;overflow:clip;display:none;contain:layout style paint;}',
      '#' + LAYER_ID + '.p5-cine-active{display:block;pointer-events:auto;}',
      '#' + LAYER_ID + '.p5-cine-passthrough{display:block;pointer-events:none;}',
      /* 勒索信错位排版 */
      '.p5-ransom{display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:2px;line-height:1;vertical-align:middle;font-weight:1000;font-style:italic;letter-spacing:0;}',
      '.p5-r-ch{display:inline-block;padding:0.06em 0.17em 0.08em;color:#FAF6EE;background:#0B0B0F;border:2px solid #0B0B0F;box-shadow:2.5px 2.5px 0 #0B0B0F;transform:rotate(var(--p5-rot,-4deg)) translateY(var(--p5-ty,0px)) scale(var(--p5-sc,1));transform-origin:center center;text-shadow:none;line-height:1.02;}',
      '.p5-r-ch.p5-r-inv{color:#0B0B0F;background:#FAF6EE;box-shadow:2.5px 2.5px 0 #0B0B0F;}',
      '.p5-r-ch.p5-r-accent{color:#FAF6EE;background:#E60012;border:2.5px solid #FAF6EE;box-shadow:3px 3px 0 #0B0B0F;z-index:2;position:relative;}',
      '.p5-r-sp{display:inline-block;width:0.3em;}',
      /* 眼神斩 Cut-in DOM 层 */
      '.p5-cutin-root{position:absolute;inset:0;overflow:hidden;overflow:clip;will-change:opacity;}',
      '.p5-cutin-band{position:absolute;left:-44px;right:-44px;height:216px;background:#0B0B0F;border-top:4px solid #FAF6EE;border-bottom:4px solid #FAF6EE;box-shadow:0 0 0 4px #0B0B0F,0 10px 26px rgba(0,0,0,0.68);overflow:hidden;will-change:transform,opacity;}',
      '.p5-cutin-band.top{top:106px;background:linear-gradient(115deg,#190609 0%,#0B0B0F 58%,#2b080e 100%);}',
      '.p5-cutin-band.bot{bottom:118px;background:linear-gradient(115deg,#0B0B0F 0%,#1f060a 56%,#0B0B0F 100%);}',
      '.p5-cutin-band-accent{position:absolute;inset:0;border-top:3px solid var(--p5-accent,#E60012);border-bottom:3px solid var(--p5-accent,#E60012);pointer-events:none;z-index:3;}',
      '.p5-cutin-img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:cover;filter:contrast(1.16) saturate(1.12);}',
      '.p5-cutin-band.top .p5-cutin-img{object-position:center 25%;}',
      '.p5-cutin-band.bot .p5-cutin-img{object-position:center 35%;}',
      '.p5-cutin-band::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(11,11,15,0.62) 0%,rgba(11,11,15,0.08) 38%,rgba(11,11,15,0.08) 65%,rgba(11,11,15,0.68) 100%);pointer-events:none;z-index:2;}',
      '.p5-cutin-fallback{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:repeating-linear-gradient(-24deg,#0B0B0F 0 18px,#1b070a 18px 36px);color:#FAF6EE;font-size:34px;font-weight:1000;font-style:italic;letter-spacing:6px;opacity:0.9;}',
      '.p5-cutin-name{position:absolute;left:58px;bottom:14px;z-index:4;display:inline-flex;align-items:center;gap:6px;padding:4px 12px;background:#0B0B0F;border:2.5px solid #FAF6EE;box-shadow:4px 4px 0 var(--p5-accent,#E60012);color:#FAF6EE;font-size:17px;font-weight:1000;font-style:italic;letter-spacing:1.5px;transform:skewX(-10deg);}',
      '.p5-cutin-name em{font-size:10px;letter-spacing:1.5px;color:#FFD43B;font-style:normal;text-transform:uppercase;}',
      '.p5-cutin-slogan{position:absolute;right:58px;top:14px;z-index:4;font-size:24px;filter:drop-shadow(3px 3px 0 #0B0B0F);}',
      '.p5-cutin-vs{position:absolute;left:50%;top:50%;z-index:6;font-size:52px;pointer-events:none;will-change:transform,opacity;filter:drop-shadow(0 0 14px rgba(230,0,18,0.85)) drop-shadow(5px 5px 0 #0B0B0F);}',
      '.p5-cutin-vs .p5-r-ch{padding:0.05em 0.16em;border-width:3px;}',
      /* ALL-OUT FLIP 终结技 DOM 层 */
      '.p5-allout-root{position:absolute;inset:0;overflow:hidden;overflow:clip;will-change:transform,opacity;}',
      '.p5-allout-hero-wrap{position:absolute;left:-14px;bottom:-10px;width:308px;height:488px;z-index:3;will-change:transform,opacity;pointer-events:none;}',
      '.p5-allout-hero-plinth{position:absolute;inset:0;background:transparent;overflow:visible;}',
      '.p5-allout-hero-rim{display:none;}',
      '.p5-allout-hero-img{position:relative;z-index:2;width:100%;height:100%;display:block;object-fit:contain;object-position:left bottom;mix-blend-mode:normal;filter:drop-shadow(5px 5px 0 #0B0B0F);}',
      '.p5-allout-hero-fallback{position:relative;z-index:2;width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#FAF6EE;font-size:46px;font-weight:1000;font-style:italic;letter-spacing:4px;transform:rotate(-8deg);}',
      '.p5-allout-copy{position:absolute;left:16px;right:12px;top:128px;z-index:5;display:flex;flex-direction:column;align-items:flex-end;gap:12px;pointer-events:none;}',
      '.p5-allout-title{font-size:40px;transform:rotate(-8deg);will-change:transform,opacity;filter:drop-shadow(5px 5px 0 #0B0B0F);}',
      '.p5-allout-title .p5-r-ch{border-width:3px;padding:0.06em 0.16em;}',
      '.p5-allout-sub{display:inline-flex;align-items:center;gap:8px;padding:6px 16px 6px 14px;background:#0B0B0F;color:#FAF6EE;border:2.5px solid #FAF6EE;border-left:8px solid #FFD43B;box-shadow:5px 5px 0 #0B0B0F;font-size:13px;font-weight:1000;font-style:italic;letter-spacing:1.4px;transform:skewX(-12deg) rotate(-5deg);will-change:transform,opacity;}',
      '.p5-allout-loser{position:absolute;right:16px;bottom:48px;max-width:236px;z-index:6;padding:8px 14px;background:#0B0B0F;color:#FAF6EE;border:2.5px solid #FAF6EE;border-right:6px solid #E60012;box-shadow:4px 4px 0 rgba(11,11,15,0.85);font-size:13px;font-weight:900;font-style:italic;line-height:1.35;transform:rotate(-2.5deg) skewX(-6deg);will-change:transform,opacity;}',
      /* 撕裂假面 AWAKENING / 真名觉醒撕假标 DOM 层 */
      '.p5-awaken-root{position:absolute;inset:0;overflow:hidden;overflow:clip;display:flex;flex-direction:column;align-items:center;justify-content:center;will-change:opacity;}',
      '.p5-awaken-ghost{position:absolute;top:43%;left:50%;transform:translate(-50%,-50%) rotate(-6deg);display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 20px;background:#1d1b18;color:#b8b0a0;border:2.5px dashed #8c8270;box-shadow:5px 5px 0 #0B0B0F;z-index:4;will-change:transform,opacity;}',
      '.p5-awaken-ghost-tag{padding:2px 8px;background:#3a352f;color:#d6cec0;border:1.5px solid #0B0B0F;font-size:11px;font-weight:1000;letter-spacing:1.5px;transform:rotate(4deg);}',
      '.p5-awaken-ghost-name{font-size:21px;font-weight:1000;font-style:italic;letter-spacing:2px;color:#e6dfd3;white-space:nowrap;}',
      '.p5-awaken-ghost-seal{font-size:11px;font-weight:1000;color:#d9483b;border:1.5px solid #d9483b;padding:1px 7px;transform:rotate(-8deg);letter-spacing:2px;}',
      '.p5-awaken-quote{position:absolute;top:64px;left:12px;right:12px;z-index:8;padding:8px 13px;background:#0B0B0F;color:#FAF6EE;border:2.5px solid #FAF6EE;border-left:7px solid #E60012;box-shadow:4px 4px 0 #E60012,7px 7px 0 #0B0B0F;font-size:13.5px;font-weight:1000;font-style:italic;line-height:1.38;text-align:center;transform:skewX(-6deg);will-change:transform,opacity;}',
      '.p5-awaken-quote b{color:#FFD43B;}',
      '.p5-awaken-ribbon{position:absolute;left:-46px;right:-46px;height:34px;display:flex;align-items:center;justify-content:center;font-size:13.5px;font-weight:1000;font-style:italic;letter-spacing:2.2px;white-space:nowrap;z-index:7;will-change:transform,opacity;}',
      '.p5-awaken-ribbon.r1{top:calc(50% - 252px);background:#E60012;color:#FAF6EE;border-top:3px solid #0B0B0F;border-bottom:3px solid #FAF6EE;box-shadow:0 5px 0 #0B0B0F;}',
      '.p5-awaken-ribbon.r2{bottom:calc(50% - 282px);background:#0B0B0F;color:#FFD43B;border-top:3px solid #FFD43B;border-bottom:3px solid #E60012;box-shadow:0 5px 0 rgba(11,11,15,0.85);}',
      '.p5-awaken-card-stage{position:relative;z-index:5;width:168px;height:235px;border-radius:4px;background:#0B0B0F;border:3.5px solid #FFD43B;box-shadow:0 0 0 3px #0B0B0F,0 0 32px rgba(255,212,59,0.78),8px 10px 0 #0B0B0F;overflow:hidden;will-change:transform,opacity;margin-top:26px;margin-bottom:14px;}',
      '.p5-awaken-card-stage.is-ssr{border-color:#FF2436;box-shadow:0 0 0 3px #FFD43B,0 0 42px rgba(230,0,18,0.92),8px 10px 0 #0B0B0F;}',
      '.p5-awaken-card-img{width:100%;height:100%;display:block;object-fit:cover;object-position:center 20%;}',
      '.p5-awaken-card-img.fit-contain{object-fit:contain;object-position:center center;background:#0B0B0F;}',
      '.p5-awaken-card-canvas{width:100%;height:100%;display:block;}',
      '.p5-awaken-card-fallback{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:radial-gradient(circle at 50% 40%,#4a1219 0%,#0B0B0F 82%);color:#FFD43B;font-size:24px;font-weight:1000;font-style:italic;padding:8px;text-align:center;}',
      '.p5-awaken-grade{position:absolute;top:7px;left:7px;z-index:4;padding:3px 9px;background:#E60012;color:#FFD43B;border:2.5px solid #0B0B0F;box-shadow:3px 3px 0 #0B0B0F;font-size:13.5px;font-weight:1000;font-style:italic;transform:skewX(-10deg);letter-spacing:1px;}',
      '.p5-awaken-meta{position:relative;z-index:6;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0 16px;text-align:center;will-change:transform,opacity;}',
      '.p5-awaken-old{font-size:12px;font-weight:900;color:#FAF6EE;opacity:0.88;text-decoration:line-through;background:#0B0B0F;padding:2px 10px;border:1.5px solid #E60012;transform:skewX(-8deg);}',
      '.p5-awaken-new{font-size:27px;filter:drop-shadow(4px 4px 0 #0B0B0F);}',
      '.p5-awaken-atk{display:inline-flex;align-items:center;gap:8px;padding:5px 15px;background:#0B0B0F;border:2.5px solid #FFD43B;box-shadow:4px 4px 0 #E60012;transform:skewX(-10deg);font-family:"Avenir Next Condensed",Impact,sans-serif;}',
      '.p5-awaken-atk .lbl{font-size:11px;color:#3CE8D5;font-weight:1000;letter-spacing:1px;}',
      '.p5-awaken-atk .old-n{font-size:18px;color:#9ea8b8;font-weight:900;}',
      '.p5-awaken-atk .arr{display:inline-flex;align-items:center;color:#E60012;width:18px;height:14px;}',
      '.p5-awaken-atk .new-n{font-size:29px;color:#FFD43B;font-weight:1000;min-width:2.1ch;text-align:right;text-shadow:2px 2px 0 #0B0B0F;}',
      '.p5-awaken-atk .delta{font-size:13px;color:#FAF6EE;background:#E60012;padding:1px 6px;font-weight:1000;}',
      '.p5-awaken-bond-pill{display:inline-flex;align-items:center;gap:6px;padding:3px 11px;background:#140c10;border:2px solid #FFD43B;box-shadow:3px 3px 0 #0B0B0F;color:#FFD43B;font-size:11.5px;font-weight:1000;font-style:italic;transform:skewX(-8deg);letter-spacing:.6px;}',
      '.p5-awaken-bond-pill em{color:#FAF6EE;background:#E60012;padding:1px 5px;font-style:normal;font-size:10px;}',
      /* 预告信 3D 飞旋拍桌与震屏 */
      '@keyframes p5CardSlam3D{0%{opacity:0;transform:perspective(900px) translate3d(96px,-180px,140px) rotateX(46deg) rotateY(-24deg) rotateZ(-30deg) scale(1.42);}62%{opacity:1;transform:perspective(900px) translate3d(-4px,8px,0) rotateX(-6deg) rotateY(4deg) rotateZ(2.5deg) scale(0.95);}80%{opacity:1;transform:perspective(900px) translate3d(2px,-3px,0) rotateX(2deg) rotateY(-1deg) rotateZ(-1.2deg) scale(1.02);}100%{opacity:1;transform:perspective(900px) translate3d(0,0,0) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1);}}',
      '.p5-card-slam-anim{animation:p5CardSlam3D 460ms cubic-bezier(.16,.88,.24,1.02) both;transform-origin:center center;will-change:transform,opacity;}',
      '@keyframes p5StampSmash{0%{opacity:0;transform:scale(2.8) rotate(-28deg);}55%{opacity:1;transform:scale(0.88) rotate(-8deg);}82%{transform:scale(1.08) rotate(-12deg);}100%{opacity:1;transform:scale(1) rotate(-10deg);}}',
      '.p5-stamp-smash-anim{animation:p5StampSmash 260ms cubic-bezier(.18,.9,.3,1.2) both;will-change:transform,opacity;}',
      '@keyframes p5StageShake{0%{transform:translate(-50%,-50%) scale(var(--unit,1)) translate3d(0,0,0);}20%{transform:translate(-50%,-50%) scale(var(--unit,1)) translate3d(-5px,4px,0);}45%{transform:translate(-50%,-50%) scale(var(--unit,1)) translate3d(5px,-3px,0);}70%{transform:translate(-50%,-50%) scale(var(--unit,1)) translate3d(-3px,2px,0);}100%{transform:translate(-50%,-50%) scale(var(--unit,1)) translate3d(0,0,0);}}',
      '.p5-stage-shake{animation:p5StageShake 200ms linear 1;}'
    ].join('\n');

    head.appendChild(style);
  }

  /* ==================== 挂载与尺寸同步 ==================== */

  function resize() {
    if (!canvasEl) return;
    const sw = (stageEl && stageEl.clientWidth) ? stageEl.clientWidth : 390;
    const sh = (stageEl && stageEl.clientHeight)
      ? stageEl.clientHeight
      : ((host.V4Size && host.V4Size.H) ? host.V4Size.H : 844);
    W = Math.max(1, Math.round(sw));
    H = Math.max(1, Math.round(sh));
    dpr = Math.min(2, Math.max(1, Number(host.devicePixelRatio) || 1));

    const bw = Math.round(W * dpr);
    const bh = Math.round(H * dpr);
    if (canvasEl.width !== bw) canvasEl.width = bw;
    if (canvasEl.height !== bh) canvasEl.height = bh;
    if (canvasEl.style) {
      canvasEl.style.width = W + 'px';
      canvasEl.style.height = H + 'px';
    }
    if (ctx && typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  function clearCanvas() {
    if (!ctx) return;
    if (typeof ctx.setTransform === 'function') {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (typeof ctx.clearRect === 'function') {
      ctx.clearRect(0, 0, W, H);
    }
  }

  function onLayerTap() {
    if (!activeJob) return;
    if (activeJob.tapToSkip === false) return;
    // 防触发瞬间误连点：160ms 后点任意处可安全跳过
    if (nowMs() - activeJob.startedAt >= 160) {
      skip();
    }
  }

  function mount(targetStage) {
    const doc = host.document;
    if (!doc) return null;
    ensureStyles();

    const target = targetStage
      || (typeof doc.getElementById === 'function' ? doc.getElementById('stage') : null)
      || doc.body;
    if (!target) return null;

    stageEl = target;

    // 复用或创建 #p5FxCanvas
    let cv = (typeof doc.getElementById === 'function') ? doc.getElementById(CANVAS_ID) : null;
    if (!cv && typeof doc.createElement === 'function') {
      cv = doc.createElement('canvas');
      cv.id = CANVAS_ID;
      cv.className = 'p5-fx-canvas';
      if (typeof cv.setAttribute === 'function') cv.setAttribute('aria-hidden', 'true');
    }
    if (cv && cv.parentNode !== stageEl && typeof stageEl.appendChild === 'function') {
      stageEl.appendChild(cv);
    }
    canvasEl = cv;
    ctx = (canvasEl && typeof canvasEl.getContext === 'function') ? canvasEl.getContext('2d') : null;

    // 复用或创建 #p5CineLayer
    let ly = (typeof doc.getElementById === 'function') ? doc.getElementById(LAYER_ID) : null;
    if (!ly && typeof doc.createElement === 'function') {
      ly = doc.createElement('div');
      ly.id = LAYER_ID;
      ly.className = 'p5-cine-layer';
      if (typeof ly.setAttribute === 'function') ly.setAttribute('aria-hidden', 'true');
    }
    if (ly && ly.parentNode !== stageEl && typeof stageEl.appendChild === 'function') {
      stageEl.appendChild(ly);
    }
    if (ly && !ly._p5TapBound && typeof ly.addEventListener === 'function') {
      ly.addEventListener('pointerdown', onLayerTap);
      ly._p5TapBound = true;
    }
    layerEl = ly;

    resize();
    clearCanvas();
    return { canvas: canvasEl, layer: layerEl, stage: stageEl };
  }

  function ensureMounted() {
    if (!stageEl || !canvasEl || !layerEl) {
      mount();
    } else {
      resize();
    }
  }

  function setLayerMode(mode) {
    if (!layerEl) return;
    const cl = layerEl.classList;
    if (cl && typeof cl.remove === 'function') {
      cl.remove('p5-cine-active', 'p5-cine-passthrough');
      if (mode === 'active') cl.add('p5-cine-active');
      else if (mode === 'passthrough') cl.add('p5-cine-passthrough');
    } else if (layerEl.style) {
      layerEl.style.display = mode === 'idle' ? 'none' : 'block';
      layerEl.style.pointerEvents = mode === 'active' ? 'auto' : 'none';
    }
    if (mode === 'idle') {
      layerEl.innerHTML = '';
    }
  }

  /* ==================== Canvas 矢量绘图原语（纯矢量无像素回读） ==================== */

  function drawStar(g, cx, cy, points, outerR, innerR, rotRad, fill, stroke, lineW) {
    if (!g || outerR <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.rotate(rotRad);
    g.beginPath();
    const total = points * 2;
    for (let i = 0; i < total; i++) {
      const r = (i % 2 === 0) ? outerR : innerR;
      const a = (i * Math.PI) / points - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke && lineW > 0) {
      g.strokeStyle = stroke;
      g.lineWidth = lineW;
      g.stroke();
    }
    g.restore();
  }

  function drawAngledRibbon(g, cx, cy, angleDeg, thickness, length, fill, stroke, lineW) {
    if (!g || thickness <= 0 || length <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.rotate((angleDeg * Math.PI) / 180);
    g.beginPath();
    const hw = length * 0.5;
    const hh = thickness * 0.5;
    g.moveTo(-hw, -hh);
    g.lineTo(hw, -hh);
    g.lineTo(hw, hh);
    g.lineTo(-hw, hh);
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke && lineW > 0) {
      g.strokeStyle = stroke;
      g.lineWidth = lineW;
      g.stroke();
    }
    g.restore();
  }

  function drawSpeedLines(g, w, h, elapsedMs, angleDeg, count, accent) {
    if (!g) return;
    g.save();
    g.translate(w * 0.5, h * 0.5);
    g.rotate((angleDeg * Math.PI) / 180);
    const spanW = w * 1.9;
    const spanH = h * 1.3;
    const speed = elapsedMs * 2.4;

    for (let i = 0; i < count; i++) {
      const r1 = seededNoise(i * 13.7 + 1);
      const r2 = seededNoise(i * 29.3 + 7);
      const r3 = seededNoise(i * 53.1 + 19);
      const y = (r1 - 0.5) * spanH;
      const len = 90 + r2 * 230;
      const dir = (i % 2 === 0) ? 1 : -1;
      const travel = ((speed * (0.7 + r3 * 0.9) + r2 * spanW) % (spanW + len)) - (spanW * 0.5 + len * 0.5);
      const x = dir * travel;
      const thick = 1.6 + r3 * 6.5;

      g.fillStyle = (i % 5 === 0) ? PALETTE.white : (i % 2 === 0 ? accent : PALETTE.redDeep);
      g.globalAlpha = (i % 5 === 0) ? 0.78 : (0.42 + r2 * 0.44);
      g.beginPath();
      g.moveTo(x - len * 0.5, y);
      g.lineTo(x + len * 0.35, y - thick * 0.5);
      g.lineTo(x + len * 0.5, y);
      g.lineTo(x + len * 0.35, y + thick * 0.5);
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawJaggedArc(g, x1, y1, x2, y2, seed, progress, tickIndex, outerColor, coreColor, width) {
    if (!g || progress <= 0.01) return;
    const segs = 11;
    const maxSeg = Math.max(1, Math.ceil(segs * clamp(progress, 0, 1)));
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i <= maxSeg; i++) {
      const frac = Math.min(progress, i / segs);
      const amp = (i === segs ? 0 : (14 + seededNoise(seed + i * 7.3) * 22)) * (1 - Math.abs(frac - 0.5));
      const jitter = (seededNoise(seed * 3.1 + i * 19.7 + tickIndex * 1.37) - 0.5) * 2;
      const px = x1 + dx * frac + nx * amp * jitter;
      const py = y1 + dy * frac + ny * amp * jitter;
      pts.push({ x: px, y: py });
    }

    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'miter';

    // 外层电弧光带
    g.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.strokeStyle = outerColor;
    g.lineWidth = width;
    g.stroke();

    // 细枝裂纹
    if (pts.length >= 4) {
      for (let b = 2; b < pts.length - 1; b += 3) {
        const bp = pts[b];
        const bAng = Math.atan2(dy, dx) + ((b % 2 === 0 ? 1 : -1) * (0.45 + seededNoise(seed + b) * 0.45));
        const bLen = 18 + seededNoise(seed * 2 + b * 5) * 28;
        g.beginPath();
        g.moveTo(bp.x, bp.y);
        g.lineTo(bp.x + Math.cos(bAng) * bLen * 0.55, bp.y + Math.sin(bAng) * bLen * 0.55);
        g.lineTo(bp.x + Math.cos(bAng + 0.28) * bLen, bp.y + Math.sin(bAng + 0.28) * bLen);
        g.strokeStyle = outerColor;
        g.lineWidth = Math.max(1.5, width * 0.42);
        g.stroke();
      }
    }

    // 极亮电弧核心
    g.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.strokeStyle = coreColor;
    g.lineWidth = Math.max(1.4, width * 0.36);
    g.stroke();
    g.restore();
  }

  /* ==================== 通用任务调度器（防卡死 / 抗连点 / skip） ==================== */

  function stopFxJob() {
    if (!activeFxJob) return;
    const fx = activeFxJob;
    activeFxJob = null;
    caf(fx.rafHandle);
    clearTimeout(fx.safetyTimer);
    if (fx.shakeTimer) clearTimeout(fx.shakeTimer);
    if (typeof fx.cleanup === 'function') {
      try { fx.cleanup(); } catch (_) {}
    }
    if (!activeJob) clearCanvas();
    if (typeof fx.onDone === 'function') {
      try { fx.onDone(); } catch (_) {}
    }
    fx.resolve();
  }

  function finishActiveJob(skipped) {
    if (!activeJob) return false;
    const job = activeJob;
    activeJob = null;

    caf(job.rafHandle);
    clearTimeout(job.safetyTimer);
    if (job.midTimer) clearTimeout(job.midTimer);

    // 内部计数器收口
    internalCounters.forEach((cancelFn) => {
      try { cancelFn(true); } catch (_) {}
    });
    internalCounters.clear();

    if (typeof job.onFinish === 'function') {
      try { job.onFinish(!!skipped); } catch (_) {}
    }

    clearCanvas();
    setLayerMode('idle');

    if (typeof job.onDone === 'function') {
      try { job.onDone(); } catch (_) {}
    }
    job.resolve();
    return true;
  }

  function startBlockingJob(cfg) {
    ensureMounted();
    // 若有未完成非阻塞特效，和平清场；若有旧过场，先安全完播并保证其 midSwitch 与 Promise 落地
    if (activeFxJob) stopFxJob();
    if (activeJob) finishActiveJob(true);

    return new Promise((resolve) => {
      const duration = Math.max(60, Number(cfg.duration) || 360);
      const job = {
        kind: cfg.kind,
        startedAt: nowMs(),
        duration,
        tapToSkip: cfg.tapToSkip !== false,
        rafHandle: null,
        safetyTimer: null,
        midTimer: null,
        onFinish: cfg.onFinish || null,
        onDone: cfg.onDone || null,
        resolve
      };
      activeJob = job;

      setLayerMode(cfg.layerMode || 'active');

      if (typeof cfg.setup === 'function') {
        try { cfg.setup(job); } catch (_) {}
      }

      // 安全超时兜底：即使页面切后台 rAF 暂停，绝不永久锁死输入
      job.safetyTimer = setTimeout(() => {
        if (activeJob === job) finishActiveJob(false);
      }, duration + 260);

      const step = (ts) => {
        if (activeJob !== job) return;
        const now = typeof ts === 'number' && ts >= job.startedAt ? ts : nowMs();
        const elapsed = Math.max(0, now - job.startedAt);
        try {
          cfg.render(elapsed, job);
        } catch (_) {
          finishActiveJob(false);
          return;
        }
        if (elapsed >= duration) {
          finishActiveJob(false);
          return;
        }
        job.rafHandle = raf(step);
      };

      // 首帧同步渲染（0ms 立即生效无白闪），随后按 rAF 60fps 步进
      try {
        cfg.render(0, job);
      } catch (_) {
        finishActiveJob(false);
        return;
      }
      job.rafHandle = raf(step);
    });
  }

  /* ==================== 辅助：安全挂载图片 + 失败自动降级 ==================== */

  function bindImgFallback(imgEl, fallbackSrc, fallbackBoxEl) {
    if (!imgEl || typeof imgEl.addEventListener !== 'function') return;
    let triedFallback = false;
    imgEl.addEventListener('error', () => {
      if (!triedFallback && fallbackSrc && imgEl.getAttribute('src') !== fallbackSrc) {
        triedFallback = true;
        imgEl.src = fallbackSrc;
        return;
      }
      if (imgEl.style) imgEl.style.display = 'none';
      if (fallbackBoxEl && fallbackBoxEl.style) fallbackBoxEl.style.display = 'flex';
    });
  }

  /* ==================== API 6A: P5 勒索信错位排版 ==================== */

  function toRansomHTML(text, accentIdx) {
    const chars = Array.from(text == null ? '' : String(text));
    if (chars.length === 0) return '<span class="p5-ransom"></span>';

    let nonSpaceTotal = 0;
    for (let i = 0; i < chars.length; i++) {
      if (!/\s/.test(chars[i])) nonSpaceTotal++;
    }

    let targetAccent = -1;
    if (nonSpaceTotal > 0) {
      if (typeof accentIdx === 'number' && Number.isFinite(accentIdx)) {
        const idx = Math.trunc(accentIdx);
        targetAccent = ((idx % nonSpaceTotal) + nonSpaceTotal) % nonSpaceTotal;
      } else {
        targetAccent = nonSpaceTotal >= 4 ? 1 : 0;
      }
    }

    const rotTable = [-6.5, 5.2, -4.4, 6.8, -5.8, 4.1];
    const tyTable = [-1.5, 1.8, -1.0, 2.0, -1.6, 1.2];
    const scTable = [1.03, 0.98, 1.05, 0.97, 1.02, 1.0];

    let nonSpaceIdx = 0;
    const out = ['<span class="p5-ransom">'];
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (/\s/.test(ch)) {
        out.push('<span class="p5-r-sp">&nbsp;</span>');
        continue;
      }
      const isAccent = nonSpaceIdx === targetAccent;
      const isInv = !isAccent && (nonSpaceIdx % 2 === 1);
      const rot = isAccent ? -8.5 : rotTable[nonSpaceIdx % rotTable.length];
      const ty = isAccent ? -2.2 : tyTable[nonSpaceIdx % tyTable.length];
      const sc = isAccent ? 1.12 : scTable[nonSpaceIdx % scTable.length];
      const cls = isAccent
        ? 'p5-r-ch p5-r-accent'
        : (isInv ? 'p5-r-ch p5-r-inv' : 'p5-r-ch');
      out.push(
        '<span class="' + cls + '" style="--p5-rot:' + rot + 'deg;--p5-ty:' + ty + 'px;--p5-sc:' + sc + '">' +
        escapeChar(ch) +
        '</span>'
      );
      nonSpaceIdx++;
    }
    out.push('</span>');
    return out.join('');
  }

  /* ==================== API 6B: 60fps 成绩跳表计数 ==================== */

  function animateCount(el, from, to, ms, fmt, opts) {
    const startVal = Number(from) || 0;
    const endVal = Number(to) || 0;
    const duration = typeof ms === 'number' ? Math.max(0, ms) : 480;
    const formatter = typeof fmt === 'function' ? fmt : (v) => String(Math.round(v));
    const options = opts && typeof opts === 'object' ? opts : {};
    const useSound = options.sound !== false;
    const isInternal = !!options._internal;

    const writeVal = (v) => {
      if (!el) return;
      const txt = formatter(v);
      if ('textContent' in el) el.textContent = txt;
      else if ('innerText' in el) el.innerText = txt;
    };

    // 取消同一元素上的旧计数动画
    if (el && typeof el === 'object' && counterMap.has(el)) {
      const prevCancel = counterMap.get(el);
      try { prevCancel(false); } catch (_) {}
    }

    if (duration <= 0 || startVal === endVal) {
      writeVal(endVal);
      if (typeof options.onDone === 'function') {
        try { options.onDone(endVal); } catch (_) {}
      }
      const p = Promise.resolve(endVal);
      p.cancel = () => {};
      return p;
    }

    let rafHandle = null;
    let safetyTimer = null;
    let done = false;
    let resolveFn = null;

    const finalize = (commitFinal) => {
      if (done) return;
      done = true;
      caf(rafHandle);
      clearTimeout(safetyTimer);
      if (el && typeof el === 'object' && counterMap.get(el) === finalize) {
        counterMap.delete(el);
      }
      if (isInternal) internalCounters.delete(finalize);
      if (commitFinal) writeVal(endVal);
      if (typeof options.onDone === 'function') {
        try { options.onDone(endVal); } catch (_) {}
      }
      if (resolveFn) resolveFn(endVal);
    };

    const promise = new Promise((resolve) => {
      resolveFn = resolve;
      if (el && typeof el === 'object') counterMap.set(el, finalize);
      if (isInternal) internalCounters.add(finalize);

      const startedAt = nowMs();
      let lastInt = Math.round(startVal);
      let lastTickAt = 0;

      writeVal(startVal);

      safetyTimer = setTimeout(() => finalize(true), duration + 180);

      const tick = (ts) => {
        if (done) return;
        const now = typeof ts === 'number' && ts >= startedAt ? ts : nowMs();
        const elapsed = Math.max(0, now - startedAt);
        const p = clamp(elapsed / duration, 0, 1);
        const cur = lerp(startVal, endVal, easeOutCubic(p));
        const curInt = Math.round(cur);
        writeVal(p >= 1 ? endVal : cur);

        if (useSound && curInt !== lastInt && (now - lastTickAt >= 36)) {
          lastInt = curInt;
          lastTickAt = now;
          sfx('p5Tick', 0.92 + p * 0.36);
        }

        if (p >= 1) {
          finalize(true);
          return;
        }
        rafHandle = raf(tick);
      };

      rafHandle = raf(tick);
    });

    promise.cancel = (commitFinal = true) => finalize(commitFinal);
    return promise;
  }

  /* ==================== API 1: 点击切屏「红黑星芒刀锋斜扫」(360ms) ==================== */

  function slashTransition(onMidSwitch, opts) {
    let midFn = onMidSwitch;
    let options = opts || {};
    if (onMidSwitch && typeof onMidSwitch === 'object') {
      options = onMidSwitch;
      midFn = options.onMidSwitch;
    }

    const duration = Math.max(180, Number(options.duration) || 360);
    const scaleT = duration / 360;
    const midAt = Math.round((Number(options.midAt) || 155) * scaleT);
    const holdEnd = Math.round(midAt + (Number(options.holdMs) || 25) * scaleT);
    const accent = safeColor(options.accent, PALETTE.red);

    let midFired = false;
    const fireMidOnce = () => {
      if (midFired) return;
      midFired = true;
      if (typeof midFn === 'function') {
        try { midFn(); } catch (_) {}
      }
    };

    const drawCoveredPattern = (g) => {
      g.fillStyle = PALETTE.black;
      g.fillRect(-W, -H, W * 3, H * 3);
      // 交叉猩红刀锋色带与锐角星芒
      drawAngledRibbon(g, W * 0.5, H * 0.44, -24, 240, W * 2.8, accent, PALETTE.black, 4);
      drawAngledRibbon(g, W * 0.5, H * 0.62, -24, 72, W * 2.8, PALETTE.black, PALETTE.white, 2.5);
      drawStar(g, W * 0.5, H * 0.5, 5, Math.max(W, H) * 0.58, Math.max(W, H) * 0.21, 0.24, PALETTE.black, PALETTE.white, 4);
      drawStar(g, W * 0.5, H * 0.5, 5, Math.max(W, H) * 0.39, Math.max(W, H) * 0.14, 0.24, accent, PALETTE.black, 3);
    };

    return startBlockingJob({
      kind: 'slashTransition',
      duration,
      tapToSkip: options.tapToSkip !== false,
      onDone: options.onDone,
      layerMode: 'active',
      setup(job) {
        sfx('p5Slash');
        // 中点切换兜底计时器：确保哪怕首几帧跳帧也在 midAt 准时换视图
        job.midTimer = setTimeout(fireMidOnce, midAt + 40);
      },
      render(t) {
        if (!ctx) {
          if (t >= midAt) fireMidOnce();
          return;
        }
        clearCanvas();
        const cx = W * 0.5;
        const cy = H * 0.5;
        const diag = Math.hypot(W, H);

        if (t < midAt) {
          // 0~155ms: 3 条 -24deg 猩红/死黑/象牙白刀锋色带高速交叉横扫 + 中心锐角五角星旋转放大盖死画面
          const p = clamp(t / Math.max(1, midAt), 0, 1);
          const e1 = easeOutQuart(p);
          const e2 = easeOutQuart(clamp((p - 0.08) / 0.92, 0, 1));
          const e3 = easeOutCubic(clamp((p - 0.14) / 0.86, 0, 1));

          // 幕底快速压黑
          ctx.fillStyle = PALETTE.black;
          ctx.globalAlpha = clamp(p * 1.15, 0, 0.96);
          ctx.fillRect(0, 0, W, H);
          ctx.globalAlpha = 1;

          // 色带 1：猩红主刀锋 (-24deg，从右上高速劈向左下)
          const r1Shift = lerp(diag * 0.95, 0, e1);
          drawAngledRibbon(ctx, cx + r1Shift * 0.9, cy - r1Shift * 0.42, -24, 240 * (0.45 + 0.75 * e1), diag * 1.6, accent, PALETTE.black, 4);

          // 色带 2：死黑反切刀锋 (-24deg，从左下高速交错右上)
          const r2Shift = lerp(-diag * 0.95, 0, e2);
          drawAngledRibbon(ctx, cx + r2Shift * 0.9, cy + 74 - r2Shift * 0.42, -24, 175 * (0.4 + 0.7 * e2), diag * 1.6, PALETTE.black, PALETTE.white, 2.5);

          // 色带 3：象牙白寒光细刃 (-24deg，中轴高速斜切)
          const r3Shift = lerp(diag * 1.05, -diag * 0.12, e3);
          drawAngledRibbon(ctx, cx + r3Shift * 0.88, cy - 36 - r3Shift * 0.4, -24, 34 * (1.1 - 0.25 * e3), diag * 1.5, PALETTE.white, PALETTE.black, 2);

          // 中心锐角五角星旋转放大，在 150ms 前完全盖死全屏
          const starScale = Math.pow(p, 1.85);
          const outerR = lerp(18, diag * 1.28, starScale);
          const rot = lerp(-1.18, 0.24, easeOutCubic(p));
          drawStar(ctx, cx, cy, 5, outerR, outerR * 0.36, rot, PALETTE.black, PALETTE.white, 4);
          drawStar(ctx, cx, cy, 5, outerR * 0.74, outerR * 0.26, rot, accent, PALETTE.black, 3);
        } else if (t < holdEnd) {
          // 155~180ms: 瞬间切换视图 DOM + 稳态停留 25ms + -18deg 白色刀锋切线蓄势闪光
          fireMidOnce();
          drawCoveredPattern(ctx);
          const hp = clamp((t - midAt) / Math.max(1, holdEnd - midAt), 0, 1);
          drawAngledRibbon(ctx, cx, cy, -18, 6 + hp * 5, diag * 1.5, PALETTE.white);
        } else {
          // 180~360ms: 沿 -18deg 对角线如刀切纸双向滑开，丝滑揭示新视图
          fireMidOnce();
          const q = clamp((t - holdEnd) / Math.max(1, duration - holdEnd), 0, 1);
          const sepE = easeInOutCubic(q);
          const rad = (-18 * Math.PI) / 180;
          const tx = Math.cos(rad);
          const ty = Math.sin(rad);
          // 对角线法向量
          const nx = -ty;
          const ny = tx;
          const sep = sepE * (diag * 0.66);
          const shear = sepE * 84;

          // 上半片向左上滑开
          ctx.save();
          ctx.translate(-nx * sep - tx * shear, -ny * sep - ty * shear);
          ctx.beginPath();
          ctx.moveTo(cx - tx * diag, cy - ty * diag);
          ctx.lineTo(cx + tx * diag, cy + ty * diag);
          ctx.lineTo(cx + tx * diag - nx * diag, cy + ty * diag - ny * diag);
          ctx.lineTo(cx - tx * diag - nx * diag, cy - ty * diag - ny * diag);
          ctx.closePath();
          ctx.clip();
          drawCoveredPattern(ctx);
          // 切口象牙白与猩红锐边
          drawAngledRibbon(ctx, cx, cy, -18, 12, diag * 1.5, accent);
          drawAngledRibbon(ctx, cx, cy, -18, 4.5, diag * 1.5, PALETTE.white);
          ctx.restore();

          // 下半片向右下滑开
          ctx.save();
          ctx.translate(nx * sep + tx * shear, ny * sep + ty * shear);
          ctx.beginPath();
          ctx.moveTo(cx - tx * diag, cy - ty * diag);
          ctx.lineTo(cx + tx * diag, cy + ty * diag);
          ctx.lineTo(cx + tx * diag + nx * diag, cy + ty * diag + ny * diag);
          ctx.lineTo(cx - tx * diag + nx * diag, cy - ty * diag + ny * diag);
          ctx.closePath();
          ctx.clip();
          drawCoveredPattern(ctx);
          drawAngledRibbon(ctx, cx, cy, -18, 12, diag * 1.5, accent);
          drawAngledRibbon(ctx, cx, cy, -18, 4.5, diag * 1.5, PALETTE.white);
          ctx.restore();
        }
      },
      onFinish() {
        fireMidOnce();
      }
    });
  }

  /* ==================== API 2: 开战瞬间「P5 眼神斩 Cut-in」(620ms) ==================== */

  function battleCutIn(opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const duration = Math.max(320, Number(options.duration) || 620);
    const scaleT = duration / 620;
    const tInEnd = Math.round(150 * scaleT);
    const tHoldEnd = Math.round(360 * scaleT);
    const tFlashEnd = Math.round(430 * scaleT);

    const rivalName = String(options.rivalName || '街头劲敌');
    const rivalImg = safeImgSrc(
      options.rivalImg || (typeof options.rivalIdx === 'number' ? 'assets/rivals/r' + options.rivalIdx + '.webp' : '')
    );
    const heroEyesImg = safeImgSrc(options.heroEyesImg || 'assets/v5-hero-eyes-cutin.webp');
    const heroFallback = safeImgSrc(options.heroFallbackImg || 'assets/hero-portrait.webp');
    const slogan = String(options.slogan || '拍 定 了 !');
    const rivalTag = String(options.rivalTag || 'CHALLENGER');
    const accent = safeColor(options.accent, PALETTE.red);

    let rootEl = null;
    let topBandEl = null;
    let botBandEl = null;
    let vsEl = null;
    let vibratedHit = false;

    return startBlockingJob({
      kind: 'battleCutIn',
      duration,
      tapToSkip: options.tapToSkip !== false,
      onDone: options.onDone,
      layerMode: 'active',
      setup() {
        sfx('p5CutIn');
        if (!layerEl) return;

        const rivalImgHtml = rivalImg
          ? '<img class="p5-cutin-img" data-role="rival-img" src="' + escapeHtml(rivalImg) + '" alt="">'
          : '';
        const rivalFbDisplay = rivalImg ? 'none' : 'flex';

        layerEl.innerHTML =
          '<div class="p5-cutin-root" style="--p5-accent:' + accent + '">' +
            '<div class="p5-cutin-band top" data-role="top-band">' +
              rivalImgHtml +
              '<div class="p5-cutin-fallback" data-role="rival-fb" style="display:' + rivalFbDisplay + '">' + escapeHtml(rivalName) + '</div>' +
              '<div class="p5-cutin-band-accent"></div>' +
              '<div class="p5-cutin-name"><em>' + escapeHtml(rivalTag) + '</em><span>' + escapeHtml(rivalName) + '</span></div>' +
            '</div>' +
            '<div class="p5-cutin-vs" data-role="vs">' + toRansomHTML('VS', 0) + '</div>' +
            '<div class="p5-cutin-band bot" data-role="bot-band">' +
              '<img class="p5-cutin-img" data-role="hero-img" src="' + escapeHtml(heroEyesImg) + '" alt="">' +
              '<div class="p5-cutin-fallback" data-role="hero-fb" style="display:none">ALL-IN</div>' +
              '<div class="p5-cutin-band-accent"></div>' +
              '<div class="p5-cutin-slogan">' + toRansomHTML(slogan, 0) + '</div>' +
            '</div>' +
          '</div>';

        if (typeof layerEl.querySelector === 'function') {
          rootEl = layerEl.querySelector('.p5-cutin-root');
          topBandEl = layerEl.querySelector('[data-role="top-band"]');
          botBandEl = layerEl.querySelector('[data-role="bot-band"]');
          vsEl = layerEl.querySelector('[data-role="vs"]');
          bindImgFallback(
            layerEl.querySelector('[data-role="rival-img"]'),
            '',
            layerEl.querySelector('[data-role="rival-fb"]')
          );
          bindImgFallback(
            layerEl.querySelector('[data-role="hero-img"]'),
            heroFallback,
            layerEl.querySelector('[data-role="hero-fb"]')
          );
        }
      },
      render(t) {
        const cx = W * 0.5;
        const cy = H * 0.5;

        if (t >= tInEnd && !vibratedHit) {
          vibratedHit = true;
          sfx('vibrate', 22);
        }

        // 1. Canvas 层：60fps 红黑速度线 + 中央白电裂弧 + 2 帧红白高反差瞬闪 + 双向切开
        if (ctx) {
          clearCanvas();
          if (t < tFlashEnd) {
            const darkAlpha = t < tInEnd ? lerp(0.25, 0.95, easeOutCubic(t / Math.max(1, tInEnd))) : 0.95;
            ctx.fillStyle = PALETTE.black;
            ctx.globalAlpha = darkAlpha;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;

            // 60fps 红黑高速集中速度线 (-7deg)
            drawSpeedLines(ctx, W, H, t, -7, 28, accent);

            // 150~360ms: 中央白电劈开对撞缝
            if (t >= tInEnd && t < tHoldEnd) {
              const hp = (t - tInEnd) / Math.max(1, tHoldEnd - tInEnd);
              const tickIdx = Math.floor(t / 24);
              drawAngledRibbon(ctx, cx, cy, -7, 14 * (1 - hp * 0.25), W * 1.6, accent);
              drawJaggedArc(ctx, -18, cy + 28, W + 18, cy - 28, 11, 1, tickIdx, accent, PALETTE.pureWhite, 7.5);
              drawJaggedArc(ctx, -10, cy + 16, W + 10, cy - 38, 29, 1, tickIdx + 3, PALETTE.white, PALETTE.pureWhite, 3.2);
            }

            // 360~430ms: 2 帧高反差红白瞬闪
            if (t >= tHoldEnd && t < tFlashEnd) {
              const flashMid = (tHoldEnd + tFlashEnd) * 0.5;
              if (t < flashMid) {
                ctx.fillStyle = PALETTE.white;
                ctx.fillRect(0, 0, W, H);
                drawStar(ctx, cx, cy, 8, W * 0.92, W * 0.24, 0.12, PALETTE.black);
                drawAngledRibbon(ctx, cx, cy, -7, 56, W * 1.7, accent);
              } else {
                ctx.fillStyle = accent;
                ctx.fillRect(0, 0, W, H);
                drawStar(ctx, cx, cy, 8, W * 0.85, W * 0.2, -0.18, PALETTE.black);
                drawAngledRibbon(ctx, cx, cy, -7, 22, W * 1.7, PALETTE.white);
              }
            }
          } else {
            // 430~620ms: 双向切开消散露出井盖战场
            const ep = clamp((t - tFlashEnd) / Math.max(1, duration - tFlashEnd), 0, 1);
            const eOut = easeInOutCubic(ep);
            const offset = eOut * (H * 0.65);

            ctx.save();
            ctx.translate(0, -offset);
            ctx.fillStyle = PALETTE.black;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(W, 0);
            ctx.lineTo(W, cy - 26);
            ctx.lineTo(0, cy + 26);
            ctx.closePath();
            ctx.fill();
            drawAngledRibbon(ctx, cx, cy, -7, 8, W * 1.6, accent);
            ctx.restore();

            ctx.save();
            ctx.translate(0, offset);
            ctx.fillStyle = PALETTE.black;
            ctx.beginPath();
            ctx.moveTo(0, cy + 26);
            ctx.lineTo(W, cy - 26);
            ctx.lineTo(W, H);
            ctx.lineTo(0, H);
            ctx.closePath();
            ctx.fill();
            drawAngledRibbon(ctx, cx, cy, -7, 8, W * 1.6, PALETTE.white);
            ctx.restore();
          }
        }

        // 2. DOM GPU 层：纯 transform / opacity 驱动上下 -7deg 斜切通道与中央 VS
        if (topBandEl && botBandEl && vsEl) {
          if (t < tInEnd) {
            const p = easeOutQuart(t / Math.max(1, tInEnd));
            const txTop = lerp(450, 0, p);
            const txBot = lerp(-450, 0, p);
            topBandEl.style.transform = 'translate3d(' + txTop.toFixed(1) + 'px,0,0) rotate(-7deg)';
            botBandEl.style.transform = 'translate3d(' + txBot.toFixed(1) + 'px,0,0) rotate(-7deg)';
            topBandEl.style.opacity = '1';
            botBandEl.style.opacity = '1';
            vsEl.style.opacity = '0';
            vsEl.style.transform = 'translate(-50%,-50%) scale(2.2) rotate(-14deg)';
          } else if (t < tHoldEnd) {
            const hp = clamp((t - tInEnd) / Math.max(1, tHoldEnd - tInEnd), 0, 1);
            // 对撞微震 (150~260ms 衰减)
            const damp = Math.max(0, 1 - hp * 1.65);
            const sx = Math.sin(t * 0.16) * 4.2 * damp;
            const sy = Math.cos(t * 0.21) * 3.2 * damp;
            const drift = hp * 14;
            topBandEl.style.transform = 'translate3d(' + (-drift + sx).toFixed(1) + 'px,' + sy.toFixed(1) + 'px,0) rotate(-7deg)';
            botBandEl.style.transform = 'translate3d(' + (drift - sx).toFixed(1) + 'px,' + (-sy).toFixed(1) + 'px,0) rotate(-7deg)';
            topBandEl.style.opacity = '1';
            botBandEl.style.opacity = '1';

            const vsPop = easeOutBack(clamp(hp * 2.6, 0, 1), 1.8);
            const vsScale = lerp(1.95, 1.0, vsPop);
            vsEl.style.opacity = '1';
            vsEl.style.transform = 'translate(-50%,-50%) translate3d(' + (sx * 1.3).toFixed(1) + 'px,' + (sy * 1.3).toFixed(1) + 'px,0) scale(' + vsScale.toFixed(3) + ') rotate(-7deg)';
          } else if (t < tFlashEnd) {
            // 瞬闪帧隐去图像凸显高反差闪白/闪红
            topBandEl.style.opacity = '0.18';
            botBandEl.style.opacity = '0.18';
            vsEl.style.opacity = '1';
            vsEl.style.transform = 'translate(-50%,-50%) scale(1.16) rotate(-7deg)';
          } else {
            const ep = clamp((t - tFlashEnd) / Math.max(1, duration - tFlashEnd), 0, 1);
            const eOut = easeInOutCubic(ep);
            const txTop = lerp(-14, -470, eOut);
            const txBot = lerp(14, 470, eOut);
            const alpha = (1 - ep).toFixed(3);
            topBandEl.style.transform = 'translate3d(' + txTop.toFixed(1) + 'px,-24px,0) rotate(-7deg)';
            botBandEl.style.transform = 'translate3d(' + txBot.toFixed(1) + 'px,24px,0) rotate(-7deg)';
            topBandEl.style.opacity = alpha;
            botBandEl.style.opacity = alpha;
            vsEl.style.opacity = alpha;
            vsEl.style.transform = 'translate(-50%,-50%) scale(' + lerp(1.16, 1.65, eOut).toFixed(3) + ') rotate(-7deg)';
            if (rootEl) rootEl.style.opacity = alpha;
          }
        }
      }
    });
  }

  /* ==================== API 3: 拍卡终结技「ALL-OUT FLIP / 炸穿定格」(700ms) ==================== */

  function allOutFinish(opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const duration = Math.max(420, Number(options.duration) || 700);
    const scaleT = duration / 700;
    const tSlashEnd = Math.round(90 * scaleT);
    const tExitStart = Math.round(635 * scaleT);

    const title = String(options.title || '炸穿全场!');
    const sub = String(options.sub || 'ALL-OUT FLIP // 拍翻清桌');
    const heroImg = safeImgSrc(options.heroImg || 'assets/v5-hero-victory.webp');
    const heroFallback = safeImgSrc(options.heroFallbackImg || 'assets/hero-portrait.webp');
    const loserLine = String(options.loserLine || '').trim();
    const accent = safeColor(options.accent, PALETTE.red);

    // 预生成 22 颗漂浮白色锐角星屑（零每帧分配）
    const starShards = [];
    for (let i = 0; i < 22; i++) {
      starShards.push({
        x0: seededNoise(i * 17.3 + 2) * 390,
        y0: seededNoise(i * 31.9 + 5) * 844,
        vx: 38 + seededNoise(i * 41.1 + 9) * 95,
        vy: -(52 + seededNoise(i * 59.7 + 13) * 110),
        size: 5.5 + seededNoise(i * 71.3 + 3) * 13.5,
        pts: (i % 3 === 0) ? 5 : 4,
        rot0: seededNoise(i * 83.7) * Math.PI * 2,
        vRot: (i % 2 === 0 ? 1 : -1) * (1.8 + seededNoise(i * 97.1) * 3.4)
      });
    }

    let rootEl = null;
    let heroEl = null;
    let titleEl = null;
    let subEl = null;
    let loserEl = null;
    let vibratedBoom = false;

    return startBlockingJob({
      kind: 'allOutFinish',
      duration,
      tapToSkip: options.tapToSkip !== false,
      onDone: options.onDone,
      layerMode: 'active',
      setup() {
        sfx('p5AllOut');
        if (!layerEl) return;

        const loserHtml = loserLine
          ? '<div class="p5-allout-loser" data-role="loser">' + escapeHtml(loserLine) + '</div>'
          : '';

        layerEl.innerHTML =
          '<div class="p5-allout-root" data-role="root">' +
            '<div class="p5-allout-hero-wrap" data-role="hero">' +
              '<div class="p5-allout-hero-plinth">' +
                '<img class="p5-allout-hero-img" data-role="hero-img" src="' + escapeHtml(heroImg) + '" alt="">' +
                '<div class="p5-allout-hero-fallback" data-role="hero-fb" style="display:none">FINISH</div>' +
              '</div>' +
              '<div class="p5-allout-hero-rim"></div>' +
            '</div>' +
            '<div class="p5-allout-copy">' +
              '<div class="p5-allout-title" data-role="title">' + toRansomHTML(title, 0) + '</div>' +
              '<div class="p5-allout-sub" data-role="sub">' + escapeHtml(sub) + '</div>' +
            '</div>' +
            loserHtml +
          '</div>';

        if (typeof layerEl.querySelector === 'function') {
          rootEl = layerEl.querySelector('[data-role="root"]');
          heroEl = layerEl.querySelector('[data-role="hero"]');
          titleEl = layerEl.querySelector('[data-role="title"]');
          subEl = layerEl.querySelector('[data-role="sub"]');
          loserEl = layerEl.querySelector('[data-role="loser"]');
          bindImgFallback(
            layerEl.querySelector('[data-role="hero-img"]'),
            heroFallback,
            layerEl.querySelector('[data-role="hero-fb"]')
          );
        }
      },
      render(t) {
        const cx = W * 0.5;
        const cy = H * 0.5;
        const diag = Math.hypot(W, H);

        if (t >= tSlashEnd && !vibratedBoom) {
          vibratedBoom = true;
          sfx('vibrate', 35);
        }

        const exitAlpha = t >= tExitStart
          ? clamp(1 - (t - tExitStart) / Math.max(1, duration - tExitStart), 0, 1)
          : 1;

        // 1. Canvas 层：0~90ms 猩红斜劈锋线 -> 90~680ms 纯正 P5 猩红 + 旋转黑色 16 瓣锐角星芒 + 漂浮白色锐角星屑
        if (ctx) {
          clearCanvas();
          ctx.globalAlpha = exitAlpha;

          if (t < tSlashEnd) {
            const p = clamp(t / Math.max(1, tSlashEnd), 0, 1);
            ctx.fillStyle = PALETTE.black;
            ctx.globalAlpha = 0.72 * p;
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;

            const slashLen = lerp(120, diag * 1.65, easeOutExpo(p));
            const slashW = lerp(10, 118, p * p);
            drawAngledRibbon(ctx, cx, cy, -22, slashW, slashLen, accent);
            drawAngledRibbon(ctx, cx, cy, -22, Math.max(4, slashW * 0.24), slashLen, PALETTE.pureWhite);
          } else {
            const bt = t - tSlashEnd;
            const bp = clamp(bt / Math.max(1, duration - tSlashEnd), 0, 1);

            // 全屏纯正 P5 猩红 #E60012
            ctx.fillStyle = accent;
            ctx.fillRect(0, 0, W, H);

            // 冲击瞬微震
            const shakeDamp = Math.max(0, 1 - bt / 120);
            const sx = Math.sin(bt * 0.22) * 5 * shakeDamp;
            const sy = Math.cos(bt * 0.27) * 4 * shakeDamp;

            // 旋转黑色 16 瓣锐角星芒
            const starPop = easeOutBack(clamp(bt / 140, 0, 1), 1.35);
            const starR = lerp(diag * 0.42, diag * 0.86, starPop);
            const starRot = 0.14 + (bt / 1000) * 0.48;
            drawStar(ctx, cx + 22 + sx, cy - 34 + sy, 16, starR, starR * 0.24, starRot, PALETTE.black);

            // 内圈猩红反衬小星芒增加层次
            drawStar(ctx, cx + 22 + sx, cy - 34 + sy, 16, starR * 0.22, starR * 0.09, -starRot * 0.7, accent);

            // 上下极锐黑边斜条（漫画镜头黑框感）
            drawAngledRibbon(ctx, cx, 12, -5, 42, W * 1.5, PALETTE.black, PALETTE.white, 2);
            drawAngledRibbon(ctx, cx, H - 10, -5, 46, W * 1.5, PALETTE.black, PALETTE.white, 2);

            // 22 颗漂浮白色锐角星屑
            const sec = bt / 1000;
            for (let i = 0; i < starShards.length; i++) {
              const s = starShards[i];
              const px = ((s.x0 + s.vx * sec) % (W + 40) + (W + 40)) % (W + 40) - 20;
              const py = ((s.y0 + s.vy * sec) % (H + 40) + (H + 40)) % (H + 40) - 20;
              const rot = s.rot0 + s.vRot * sec;
              drawStar(ctx, px, py, s.pts, s.size, s.size * 0.26, rot, PALETTE.white, PALETTE.black, 1.5);
            }

            // 90~124ms 爆发瞬闪
            if (bt < 34) {
              ctx.fillStyle = PALETTE.pureWhite;
              ctx.globalAlpha = (1 - bt / 34) * 0.78;
              ctx.fillRect(0, 0, W, H);
            }
          }
          ctx.globalAlpha = 1;
        }

        // 2. DOM GPU 层：破框滑入主角立绘 + 跨屏巨字 + 副标斜带 + 败者反应条
        if (rootEl) {
          if (t < tSlashEnd) {
            rootEl.style.opacity = '0';
          } else {
            const bt = t - tSlashEnd;
            rootEl.style.opacity = exitAlpha.toFixed(3);
            if (t >= tExitStart) {
              const ex = 1 - exitAlpha;
              rootEl.style.transform = 'translate3d(' + (ex * 36).toFixed(1) + 'px,' + (-ex * 18).toFixed(1) + 'px,0)';
            } else {
              rootEl.style.transform = 'translate3d(0,0,0)';
            }

            if (heroEl) {
              const hp = easeOutBack(clamp(bt / 170, 0, 1), 1.25);
              const hx = lerp(-240, 0, hp);
              const hy = lerp(32, 0, hp);
              heroEl.style.transform = 'translate3d(' + hx.toFixed(1) + 'px,' + hy.toFixed(1) + 'px,0)';
              heroEl.style.opacity = clamp(bt / 55, 0, 1).toFixed(3);
            }
            if (titleEl) {
              const tp = easeOutBack(clamp((bt - 20) / 160, 0, 1), 1.55);
              const tsc = lerp(1.85, 1.0, tp);
              const tx = lerp(110, 0, tp);
              titleEl.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0) rotate(-8deg) scale(' + tsc.toFixed(3) + ')';
              titleEl.style.opacity = clamp((bt - 15) / 50, 0, 1).toFixed(3);
            }
            if (subEl) {
              const sp = easeOutQuart(clamp((bt - 65) / 140, 0, 1));
              const sx = lerp(280, 0, sp);
              subEl.style.transform = 'translate3d(' + sx.toFixed(1) + 'px,0,0) skewX(-12deg) rotate(-5deg)';
              subEl.style.opacity = clamp((bt - 60) / 60, 0, 1).toFixed(3);
            }
            if (loserEl) {
              const lp = easeOutQuart(clamp((bt - 125) / 130, 0, 1));
              const lx = lerp(180, 0, lp);
              loserEl.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,0,0) rotate(-2.5deg) skewX(-6deg)';
              loserEl.style.opacity = clamp((bt - 120) / 65, 0, 1).toFixed(3);
            }
          }
        }
      }
    });
  }

  /* ==================== API 4: 预告信/战书 3D 飞旋拍桌粒子与红带演出 ==================== */

  function callingCardSlam(cardEl, opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const impactAt = Math.max(120, Number(options.impactAt) || 340);
    const duration = Math.max(impactAt + 260, Number(options.duration) || 760);
    const accent = safeColor(options.accent, PALETTE.red);

    ensureMounted();
    if (activeFxJob) stopFxJob();

    // 触发 DOM 卡片 3D 飞旋拍桌动画
    if (cardEl && cardEl.classList && typeof cardEl.classList.remove === 'function') {
      cardEl.classList.remove('p5-card-slam-anim');
      // 强制触发一次重排以便重复播放
      void cardEl.offsetWidth;
      cardEl.classList.add('p5-card-slam-anim');
    }

    // 预生成 18 颗锐角白/红纸屑星粒（在 340ms 拍桌瞬间迸发）
    const particles = [];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (seededNoise(i * 11.7) - 0.5) * 0.34;
      const spd = 175 + seededNoise(i * 23.9 + 4) * 235;
      particles.push({
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: 6.5 + seededNoise(i * 37.3 + 2) * 8.5,
        pts: (i % 3 === 0) ? 5 : 4,
        rot0: seededNoise(i * 51.1) * Math.PI * 2,
        vRot: (i % 2 === 0 ? 1 : -1) * (4.2 + seededNoise(i * 67.3) * 5.2),
        color: (i % 2 === 0) ? PALETTE.white : accent
      });
    }

    return new Promise((resolve) => {
      let impacted = false;
      let stampTarget = null;
      const fx = {
        startedAt: nowMs(),
        rafHandle: null,
        safetyTimer: null,
        shakeTimer: null,
        cleanup() {
          if (stageEl && stageEl.classList) stageEl.classList.remove('p5-stage-shake');
          if (cardEl && cardEl.classList) cardEl.classList.remove('p5-card-slam-anim');
          if (stampTarget && stampTarget.classList) stampTarget.classList.remove('p5-stamp-smash-anim');
        },
        onDone: options.onDone || null,
        resolve
      };
      activeFxJob = fx;

      const triggerImpact = () => {
        if (impacted) return;
        impacted = true;
        sfx('p5Stamp');
        sfx('vibrate', 28);

        // 震屏微抖
        if (stageEl && stageEl.classList && typeof stageEl.classList.add === 'function') {
          stageEl.classList.remove('p5-stage-shake');
          void stageEl.offsetWidth;
          stageEl.classList.add('p5-stage-shake');
          fx.shakeTimer = setTimeout(() => {
            if (stageEl && stageEl.classList) stageEl.classList.remove('p5-stage-shake');
          }, 220);
        }

        // 若战书内含印章节点，同步触发砸印动效
        if (cardEl && typeof cardEl.querySelector === 'function') {
          const stampEl = cardEl.querySelector('.dispatch-stamp, .p5-stamp, [data-stamp]');
          if (stampEl && stampEl.classList) {
            stampTarget = stampEl;
            stampEl.classList.remove('p5-stamp-smash-anim');
            void stampEl.offsetWidth;
            stampEl.classList.add('p5-stamp-smash-anim');
          }
        }
      };

      const renderFx = (t) => {
        // 若此时有全屏主过场抢占 Canvas，自动退让并清场
        if (activeJob) {
          stopFxJob();
          return;
        }
        if (t >= impactAt && !impacted) triggerImpact();
        if (!ctx) return;

        clearCanvas();
        const cx = W * 0.5;
        const cy = H * 0.46;
        const diag = Math.hypot(W, H);

        if (t < impactAt) {
          // 0~340ms: -11deg 猩红警告斜带高速横扫
          const p = clamp(t / Math.max(1, impactAt), 0, 1);
          const e = easeOutQuart(p);
          const sweepX = lerp(-diag * 0.72, 0, e);
          const bandH = lerp(24, 92, e);
          ctx.globalAlpha = 0.88;
          drawAngledRibbon(ctx, cx + sweepX, cy, -11, bandH, diag * 1.4, accent, PALETTE.black, 3.5);
          drawAngledRibbon(ctx, cx + sweepX, cy - bandH * 0.42, -11, 5, diag * 1.4, PALETTE.white);
          drawAngledRibbon(ctx, cx + sweepX, cy + bandH * 0.42, -11, 5, diag * 1.4, PALETTE.white);
          ctx.globalAlpha = 1;
        } else {
          // 340ms+: 拍桌冲击波 + 18 颗锐角白/红纸屑星粒迸发 + 红带收束消失
          const pt = t - impactAt;
          const pp = clamp(pt / Math.max(1, duration - impactAt), 0, 1);
          const sec = pt / 1000;

          // 红带瞬间压细退场
          if (pp < 0.42) {
            const rp = pp / 0.42;
            ctx.globalAlpha = 1 - rp;
            drawAngledRibbon(ctx, cx, cy, -11, lerp(92, 6, easeOutQuart(rp)), diag * 1.4, accent, PALETTE.black, 2);
            ctx.globalAlpha = 1;
          }

          // 拍桌菱形星环冲击波
          if (pp < 0.34) {
            const ringP = easeOutQuart(pp / 0.34);
            ctx.globalAlpha = (1 - ringP) * 0.88;
            drawStar(ctx, cx, cy, 4, lerp(28, 175, ringP), lerp(14, 128, ringP), -0.19, null, PALETTE.white, lerp(6, 1.5, ringP));
            ctx.globalAlpha = 1;
          }

          // 18 颗锐角白/红纸屑星粒（带真实阻力与重力下坠）
          const drag = 1 - Math.exp(-3.4 * sec);
          const alpha = clamp(1 - Math.pow(pp, 1.9), 0, 1);
          ctx.globalAlpha = alpha;
          for (let i = 0; i < particles.length; i++) {
            const k = particles[i];
            const px = cx + (k.vx / 3.4) * drag;
            const py = cy + (k.vy / 3.4) * drag + 280 * sec * sec;
            const rot = k.rot0 + k.vRot * sec;
            const sz = k.size * (1 - pp * 0.35);
            drawStar(ctx, px, py, k.pts, sz, sz * 0.28, rot, k.color, PALETTE.black, 1.6);
          }
          ctx.globalAlpha = 1;
        }
      };

      fx.safetyTimer = setTimeout(() => {
        if (activeFxJob === fx) {
          triggerImpact();
          stopFxJob();
        }
      }, duration + 240);

      const step = (ts) => {
        if (activeFxJob !== fx) return;
        const now = typeof ts === 'number' && ts >= fx.startedAt ? ts : nowMs();
        const elapsed = Math.max(0, now - fx.startedAt);
        try {
          renderFx(elapsed);
        } catch (_) {
          stopFxJob();
          return;
        }
        if (elapsed >= duration) {
          stopFxJob();
          return;
        }
        fx.rafHandle = raf(step);
      };

      try {
        renderFx(0);
      } catch (_) {
        stopFxJob();
        return;
      }
      fx.rafHandle = raf(step);
    });
  }

  /* ==================== API 5: 真名觉醒撕假标「不呼真名不显圣 · AWAKENING」(1080ms) ==================== */

  function awakeningMaskRip(opts) {
    const options = opts && typeof opts === 'object' ? opts : {};
    const duration = Math.max(560, Number(options.duration) || 1080);
    const scaleT = duration / 1080;
    const tCrackEnd = Math.round(330 * scaleT);
    const tFlashEnd = Math.round(410 * scaleT);
    const tExitStart = Math.round(990 * scaleT);

    const oldTitle = String(options.oldTitle || '摇扇村夫');
    const newTitle = String(options.newTitle || '卧龙·诸葛亮');
    const grade = String(options.grade || '⑤HR');
    const fakeGradeTag = String(options.fakeGradeTag || '①N · 世俗错标');
    const trueCallQuote = String(options.trueCallQuote || '').trim();
    const isSSR = /SSR/i.test(grade);
    const oldAtk = Number(options.oldAtk != null ? options.oldAtk : 20) || 0;
    const newAtk = Number(options.newAtk != null ? options.newAtk : 135) || 0;
    const deltaAtk = newAtk - oldAtk;
    const tag = String(options.tag || (isSSR ? 'DESTINY SSR // 国运真神降世' : 'TRUE NAME // 真名破标显圣'));

    // 优先直接挂载外部绘制好的 Canvas（零 toDataURL 脏画布跨域风险！）
    const directCanvas = (options.cardCanvas && typeof options.cardCanvas.getContext === 'function')
      ? options.cardCanvas
      : ((options.cardImg && typeof options.cardImg.getContext === 'function') ? options.cardImg : null);

    let resolvedImgSrc = '';
    let useContain = false;
    if (!directCanvas && typeof options.cardImg === 'string') {
      resolvedImgSrc = safeImgSrc(options.cardImg);
      useContain = /^data:image\//i.test(resolvedImgSrc);
    }
    if (options.cardFit === 'contain') useContain = true;
    else if (options.cardFit === 'cover') useContain = false;

    // 预生成 26 颗爆发火花星屑与撕碎的假标贴纸残片
    const sparks = [];
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + (seededNoise(i * 19.3) - 0.5) * 0.25;
      const spd = 175 + seededNoise(i * 31.7 + 3) * 310;
      sparks.push({
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 5.5 + seededNoise(i * 47.1 + 7) * 10,
        rot0: seededNoise(i * 61.9) * Math.PI * 2,
        isPaperShard: i % 4 === 0,
        color: isSSR
          ? (i % 2 === 0 ? PALETTE.gold : PALETTE.redBright)
          : (i % 3 === 0 ? PALETTE.gold : (i % 3 === 1 ? PALETTE.redBright : PALETTE.white))
      });
    }

    let rootEl = null;
    let ghostEl = null;
    let quoteEl = null;
    let r1El = null;
    let r2El = null;
    let cardEl = null;
    let metaEl = null;
    let atkNumEl = null;
    let countStarted = false;
    let vibratedRip = false;

    return startBlockingJob({
      kind: 'awakeningMaskRip',
      duration,
      tapToSkip: options.tapToSkip !== false,
      onDone: options.onDone,
      layerMode: 'active',
      setup() {
        if (host.V4SFX && typeof host.V4SFX.trueNameAwaken === 'function') {
          sfx('trueNameAwaken');
        } else {
          sfx('p5Awaken');
        }
        if (!layerEl) return;

        const imgClass = useContain ? 'p5-awaken-card-img fit-contain' : 'p5-awaken-card-img';
        const imgHtml = (!directCanvas && resolvedImgSrc)
          ? '<img class="' + imgClass + '" data-role="card-img" src="' + escapeHtml(resolvedImgSrc) + '" alt="">'
          : '';
        const fbDisplay = (directCanvas || resolvedImgSrc) ? 'none' : 'flex';
        const deltaHtml = deltaAtk > 0 ? '<span class="delta">+' + deltaAtk + '</span>' : '';
        const oldTitleHtml = oldTitle ? '<div class="p5-awaken-old">撕碎伪标：' + escapeHtml(fakeGradeTag) + ' · ' + escapeHtml(oldTitle) + '</div>' : '';
        const factionTag = String(options.factionTag || '').trim();
        const assistText = String(options.assistText || '').trim();
        const bondPillHtml = (factionTag || assistText)
          ? '<div class="p5-awaken-bond-pill">' +
              (factionTag ? '<em>' + escapeHtml(factionTag) + '</em>' : '') +
              '<span>' + escapeHtml(assistText || '已归入华夏阵营羁绊!') + '</span>' +
            '</div>'
          : '';
        const quoteHtml = trueCallQuote
          ? '<div class="p5-awaken-quote" data-role="quote">' + escapeHtml(trueCallQuote) + '</div>'
          : '';
        const arrowSvg = '<svg viewBox="0 0 20 14" aria-hidden="true"><path d="M1 7h12M9 2l6 5-6 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square" stroke-linejoin="miter"/></svg>';

        layerEl.innerHTML =
          '<div class="p5-awaken-root" data-role="root">' +
            quoteHtml +
            '<div class="p5-awaken-ghost" data-role="ghost">' +
              '<span class="p5-awaken-ghost-tag">' + escapeHtml(fakeGradeTag) + '</span>' +
              '<span class="p5-awaken-ghost-name">' + escapeHtml(oldTitle || newTitle) + '</span>' +
              '<span class="p5-awaken-ghost-seal">无灵废画</span>' +
            '</div>' +
            '<div class="p5-awaken-ribbon r1" data-role="r1">' + escapeHtml(tag) + '</div>' +
            '<div class="p5-awaken-ribbon r2" data-role="r2">' + escapeHtml(grade) + ' // ' + escapeHtml(newTitle) + '</div>' +
            '<div class="p5-awaken-card-stage' + (isSSR ? ' is-ssr' : '') + '" data-role="card">' +
              (directCanvas ? '' : '<span class="p5-awaken-grade">' + escapeHtml(grade) + '</span>') +
              imgHtml +
              '<div class="p5-awaken-card-fallback" data-role="card-fb" style="display:' + fbDisplay + '">' +
                '<span>' + escapeHtml(grade) + '</span>' +
                '<small style="font-size:15px;color:#FAF6EE">' + escapeHtml(newTitle) + '</small>' +
              '</div>' +
            '</div>' +
            '<div class="p5-awaken-meta" data-role="meta">' +
              oldTitleHtml +
              '<div class="p5-awaken-new">' + toRansomHTML(newTitle, 0) + '</div>' +
              bondPillHtml +
              '<div class="p5-awaken-atk">' +
                '<span class="lbl">底劲</span>' +
                '<span class="old-n">' + oldAtk + '</span>' +
                '<span class="arr">' + arrowSvg + '</span>' +
                '<span class="new-n" data-role="atk-num">' + oldAtk + '</span>' +
                deltaHtml +
              '</div>' +
            '</div>' +
          '</div>';

        if (typeof layerEl.querySelector === 'function') {
          rootEl = layerEl.querySelector('[data-role="root"]');
          ghostEl = layerEl.querySelector('[data-role="ghost"]');
          quoteEl = layerEl.querySelector('[data-role="quote"]');
          r1El = layerEl.querySelector('[data-role="r1"]');
          r2El = layerEl.querySelector('[data-role="r2"]');
          cardEl = layerEl.querySelector('[data-role="card"]');
          metaEl = layerEl.querySelector('[data-role="meta"]');
          atkNumEl = layerEl.querySelector('[data-role="atk-num"]');
          if (directCanvas && cardEl) {
            directCanvas.className = 'p5-awaken-card-canvas';
            cardEl.insertBefore(directCanvas, cardEl.firstChild);
          } else {
            bindImgFallback(
              layerEl.querySelector('[data-role="card-img"]'),
              '',
              layerEl.querySelector('[data-role="card-fb"]')
            );
          }
        }
      },
      render(t) {
        const cx = W * 0.5;
        const cy = H * 0.46;
        const diag = Math.hypot(W, H);

        if (t >= tCrackEnd && !vibratedRip) {
          vibratedRip = true;
          sfx('vibrate', 40);
        }

        const exitAlpha = t >= tExitStart
          ? clamp(1 - (t - tExitStart) / Math.max(1, duration - tExitStart), 0, 1)
          : 1;

        if (ctx) {
          clearCanvas();
          ctx.globalAlpha = exitAlpha;

          if (t < tCrackEnd) {
            const p = clamp(t / Math.max(1, tCrackEnd), 0, 1);
            const tickIdx = Math.floor(t / 22);

            ctx.fillStyle = PALETTE.black;
            ctx.globalAlpha = lerp(0.62, 0.95, easeOutCubic(p));
            ctx.fillRect(0, 0, W, H);
            ctx.globalAlpha = 1;

            const coreR = lerp(12, 68, p) + Math.sin(t * 0.08) * 6;
            drawStar(ctx, cx, cy, 6, coreR, coreR * 0.34, t * 0.008, isSSR ? PALETTE.red : PALETTE.gold, PALETTE.white, 2);

            drawJaggedArc(ctx, cx, cy, -24, cy - 290, 7, clamp(p * 1.15, 0, 1), tickIdx, PALETTE.gold, PALETTE.pureWhite, 7.8);
            drawJaggedArc(ctx, cx, cy, W + 28, cy - 120, 19, clamp((p - 0.14) / 0.86, 0, 1), tickIdx + 2, PALETTE.redBright, PALETTE.pureWhite, 7.2);
            drawJaggedArc(ctx, cx, cy, cx + 48, H + 30, 31, clamp((p - 0.26) / 0.74, 0, 1), tickIdx + 5, PALETTE.gold, PALETTE.pureWhite, 8.0);
          } else if (t < tFlashEnd) {
            const flashMid = (tCrackEnd + tFlashEnd) * 0.5;
            if (t < flashMid) {
              ctx.fillStyle = isSSR ? PALETTE.red : PALETTE.gold;
              ctx.fillRect(0, 0, W, H);
              drawStar(ctx, cx, cy, 12, diag * 0.84, diag * 0.18, 0.22, PALETTE.black);
              drawStar(ctx, cx, cy, 12, diag * 0.45, diag * 0.12, -0.1, PALETTE.pureWhite);
            } else {
              ctx.fillStyle = PALETTE.pureWhite;
              ctx.fillRect(0, 0, W, H);
              drawStar(ctx, cx, cy, 16, diag * 0.9, diag * 0.14, 0.35, PALETTE.red);
            }
          } else {
            const rt = t - tFlashEnd;
            const rp = clamp(rt / Math.max(1, duration - tFlashEnd), 0, 1);
            const sec = rt / 1000;

            ctx.fillStyle = PALETTE.black;
            ctx.fillRect(0, 0, W, H);

            const rayCount = 18;
            const baseRot = sec * 0.72;
            ctx.save();
            ctx.translate(cx, cy);
            for (let i = 0; i < rayCount; i++) {
              const a = baseRot + (i / rayCount) * Math.PI * 2;
              const spread = (i % 2 === 0) ? 0.088 : 0.048;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(Math.cos(a - spread) * diag, Math.sin(a - spread) * diag);
              ctx.lineTo(Math.cos(a + spread) * diag, Math.sin(a + spread) * diag);
              ctx.closePath();
              ctx.fillStyle = (i % 3 === 0) ? PALETTE.gold : (i % 3 === 1 ? PALETTE.red : PALETTE.white);
              ctx.globalAlpha = exitAlpha * ((i % 2 === 0) ? 0.36 : 0.22);
              ctx.fill();
            }
            ctx.restore();
            ctx.globalAlpha = exitAlpha;

            const burstPop = easeOutBack(clamp(rt / 160, 0, 1), 1.3);
            drawStar(ctx, cx, cy, 12, lerp(65, 224, burstPop), lerp(26, 98, burstPop), -baseRot * 0.5, PALETTE.ink, PALETTE.gold, 2.5);

            const drag = 1 - Math.exp(-3.0 * sec);
            for (let i = 0; i < sparks.length; i++) {
              const sp = sparks[i];
              const px = cx + (sp.vx / 3.0) * drag;
              const py = cy + (sp.vy / 3.0) * drag + (sp.isPaperShard ? 240 * sec * sec : 0);
              const sz = sp.size * (1 - rp * 0.52);
              if (sz > 0.6) {
                if (sp.isPaperShard) {
                  // 炸碎飞散的灰白假标纸片
                  ctx.save();
                  ctx.translate(px, py);
                  ctx.rotate(sp.rot0 + sec * 7);
                  ctx.fillStyle = '#c8c0b0';
                  ctx.strokeStyle = '#0B0B0F';
                  ctx.lineWidth = 1.4;
                  ctx.beginPath();
                  ctx.moveTo(-sz, -sz * 0.6);
                  ctx.lineTo(sz * 0.8, -sz * 0.4);
                  ctx.lineTo(sz * 0.5, sz * 0.7);
                  ctx.lineTo(-sz * 0.7, sz * 0.5);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                } else {
                  drawStar(ctx, px, py, 4, sz, sz * 0.24, sp.rot0 + sec * 5, sp.color, PALETTE.black, 1.2);
                }
              }
            }
          }
          ctx.globalAlpha = 1;
        }

        if (rootEl) {
          rootEl.style.opacity = exitAlpha.toFixed(3);
          if (quoteEl) {
            const qp = easeOutQuart(clamp(t / 120, 0, 1));
            quoteEl.style.opacity = clamp(t / 60, 0, 1).toFixed(3);
            quoteEl.style.transform = 'translate3d(' + lerp(-60, 0, qp).toFixed(1) + 'px,0,0) skewX(-6deg)';
          }

          if (t < tCrackEnd) {
            const p = t / Math.max(1, tCrackEnd);
            const jx = (seededNoise(Math.floor(t / 18) * 13.3) - 0.5) * 18 * p;
            const jy = (seededNoise(Math.floor(t / 18) * 29.1) - 0.5) * 12 * p;
            if (ghostEl) {
              ghostEl.style.opacity = '1';
              ghostEl.style.transform = 'translate(-50%,-50%) translate3d(' + jx.toFixed(1) + 'px,' + jy.toFixed(1) + 'px,0) rotate(' + (-6 + jx * 0.4).toFixed(1) + 'deg) scale(' + (1 + p * 0.16).toFixed(3) + ')';
            }
            if (r1El) r1El.style.opacity = '0';
            if (r2El) r2El.style.opacity = '0';
            if (cardEl) cardEl.style.opacity = '0';
            if (metaEl) metaEl.style.opacity = '0';
          } else if (t < tFlashEnd) {
            if (ghostEl) ghostEl.style.opacity = '0';
            if (r1El) r1El.style.opacity = '0';
            if (r2El) r2El.style.opacity = '0';
            if (cardEl) cardEl.style.opacity = '0';
            if (metaEl) metaEl.style.opacity = '0';
          } else {
            const rt = t - tFlashEnd;
            if (ghostEl) ghostEl.style.opacity = '0';

            if (!countStarted) {
              countStarted = true;
              if (atkNumEl) {
                animateCount(atkNumEl, oldAtk, newAtk, Math.round(380 * scaleT), null, { _internal: true, sound: true });
              }
            }

            if (r1El) {
              const p1 = easeOutQuart(clamp(rt / 150, 0, 1));
              r1El.style.opacity = clamp(rt / 50, 0, 1).toFixed(3);
              r1El.style.transform = 'translate3d(' + lerp(-420, 0, p1).toFixed(1) + 'px,0,0) rotate(-7deg)';
            }
            if (r2El) {
              const p2 = easeOutQuart(clamp((rt - 30) / 150, 0, 1));
              r2El.style.opacity = clamp((rt - 25) / 50, 0, 1).toFixed(3);
              r2El.style.transform = 'translate3d(' + lerp(420, 0, p2).toFixed(1) + 'px,0,0) rotate(5deg)';
            }
            if (cardEl) {
              const cp = easeOutBack(clamp(rt / 210, 0, 1), 1.85);
              const sc = lerp(1.78, 1.0, cp);
              const rot = lerp(-12, -2, cp);
              cardEl.style.opacity = clamp(rt / 45, 0, 1).toFixed(3);
              cardEl.style.transform = 'scale(' + sc.toFixed(3) + ') rotate(' + rot.toFixed(2) + 'deg)';
            }
            if (metaEl) {
              const mp = easeOutQuart(clamp((rt - 70) / 160, 0, 1));
              metaEl.style.opacity = clamp((rt - 65) / 60, 0, 1).toFixed(3);
              metaEl.style.transform = 'translate3d(0,' + lerp(32, 0, mp).toFixed(1) + 'px,0)';
            }
          }
        }
      },
      onFinish() {
        if (atkNumEl && 'textContent' in atkNumEl) {
          atkNumEl.textContent = String(newAtk);
        }
      }
    });
  }

  /* ==================== 控制 API ==================== */

  function skip() {
    let did = false;
    if (activeJob) {
      finishActiveJob(true);
      did = true;
    }
    if (activeFxJob) {
      stopFxJob();
      did = true;
    }
    return did;
  }

  function isBusy() {
    return !!activeJob;
  }

  host.V4Cine = {
    mount,
    resize,
    slashTransition,
    battleCutIn,
    allOutFinish,
    callingCardSlam,
    awakeningMaskRip,
    toRansomHTML,
    animateCount,
    skip,
    isBusy,
    PALETTE
  };
})(globalThis);
