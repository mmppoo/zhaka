/* 《这卡我炸定了》v4.0 原型 · 混合物理拟声引擎
 * 复用现有拟声采样 + Web Audio 实时合成撕袋、搓卡、刮漆、心跳、气浪、敲击等真实手感音效
 */
(function (host) {
  'use strict';

  const samples = {
    tap: [0.17, 0.26, 0.86, 0],
    slap: [1.94, 0.49, 0.96, 0],
    flick: [4.045, 0.34, 0.84, 0],
    heavy: [5.89, 0.62, 1.0, 0],
    flip: [8.32, 0.77, 1.45, 0],
    deal: [9.84, 0.69, 1.25, 0],
    dash: [1.37, 0.93, 0.55, 1],
    fire: [3.97, 1.75, 0.78, 1],
    metal: [7.96, 0.46, 0.82, 1],
    chain: [8.41, 0.74, 0.85, 1],
    rare: [11.96, 1.32, 0.72, 1],
    win: [13.94, 1.68, 0.78, 1]
  };

  let ctx = null;
  let buffers = null;
  let noiseBuf = null;
  let enabled = true;
  let lastRubAt = 0;
  let lastScratchAt = 0;

  function ensureCtx() {
    if (!ctx) {
      const AC = host.AudioContext || host.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // 预生成 1.5 秒白噪声缓冲供撕袋/风声/搓卡/刮漆使用
      const len = Math.floor(ctx.sampleRate * 1.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  async function load(basePath = '../web/assets/') {
    const c = ensureCtx();
    if (!c || buffers) return;
    try {
      const loadOne = async (name) => {
        const res = await fetch(typeof basePath === 'function' ? basePath(name) : basePath + name);
        if (!res.ok) throw new Error('fetch failed');
        const arr = await res.arrayBuffer();
        return c.decodeAudioData(arr);
      };
      buffers = await Promise.all([loadOne('cards.mp3'), loadOne('power.mp3')]);
    } catch (_) {
      // 离线 file:// 无法 fetch 时优雅降级为纯 Web Audio 合成拟声
      buffers = null;
    }
  }

  function playSample(name, rate = 1, vol = 1) {
    if (!enabled) return false;
    const c = ensureCtx();
    if (!c || !buffers || !samples[name]) return false;
    const [offset, length, gain, idx] = samples[name];
    const src = c.createBufferSource();
    const g = c.createGain();
    src.buffer = buffers[idx];
    src.playbackRate.value = rate;
    g.gain.value = gain * vol;
    src.connect(g);
    g.connect(c.destination);
    src.start(0, offset, length);
    return true;
  }

  // 合成清脆拍击气垫声
  function synthSlap(type, intensity = 1) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const p = Math.max(0.3, Math.min(1.5, intensity));

    if (type === 'cup') {
      // 拱掌闷响：低频胸腔共振 + 短促气压喷出
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165 * p, now);
      osc.frequency.exponentialRampToValueAtTime(46, now + 0.14);
      g.gain.setValueAtTime(0.42 * p, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.17);

      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'bandpass';
      f.frequency.setValueAtTime(920, now);
      f.Q.value = 1.4;
      ng.gain.setValueAtTime(0.28 * p, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.5, 0.12);
    } else if (type === 'slice') {
      // 侧手斜切：快速扫风啸声
      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'bandpass';
      f.frequency.setValueAtTime(2200, now);
      f.frequency.exponentialRampToValueAtTime(620, now + 0.16);
      f.Q.value = 2.6;
      ng.gain.setValueAtTime(0.26 * p, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.5, 0.19);
    } else if (type === 'knuckle') {
      // 扣角敲击：清脆硬木/铁盖顿响
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.075);
      g.gain.setValueAtTime(0.36 * p, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === 'throw') {
      // 飞卡甩出：轻快纸片破空
      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'highpass';
      f.frequency.setValueAtTime(1400, now);
      ng.gain.setValueAtTime(0.18 * p, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.5, 0.1);
    }
  }

  function slap(style, intensity = 1) {
    if (!enabled) return;
    ensureCtx();
    if (style === 'cup') {
      playSample('slap', 0.94 + Math.random() * 0.12, 0.78 * intensity);
      synthSlap('cup', intensity);
    } else if (style === 'slice') {
      playSample('flick', 1.05 + Math.random() * 0.15, 0.75 * intensity);
      synthSlap('slice', intensity);
    } else if (style === 'knuckle') {
      playSample('heavy', 1.18 + Math.random() * 0.1, 0.72 * intensity);
      synthSlap('knuckle', intensity);
    } else {
      playSample('deal', 1.15 + Math.random() * 0.1, 0.7 * intensity);
      synthSlap('throw', intensity);
    }
  }

  function flip(combo = 1) {
    if (!enabled) return;
    ensureCtx();
    const rate = Math.min(1.45, 0.96 + (combo - 1) * 0.09);
    if (!playSample('flip', rate, 0.75)) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360 * rate, now);
      osc.frequency.exponentialRampToValueAtTime(720 * rate, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
  }

  function clack(metal = false, vol = 0.6) {
    if (!enabled) return;
    ensureCtx();
    if (metal) {
      if (!playSample('metal', 0.95 + Math.random() * 0.25, vol)) {
        synthSlap('knuckle', vol);
      }
    } else if (!playSample('tap', 0.9 + Math.random() * 0.25, vol)) {
      synthSlap('knuckle', vol * 0.7);
    }
  }

  // 撕开铝箔卡包声（嘶啦——）
  function tearFoil(progressDelta = 0.08) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const dur = Math.min(0.18, Math.max(0.045, progressDelta * 0.45));
    const n = c.createBufferSource();
    const f = c.createBiquadFilter();
    const f2 = c.createBiquadFilter();
    const g = c.createGain();
    n.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(3200 + Math.random() * 1400, now);
    f.Q.value = 1.9;
    f2.type = 'highpass';
    f2.frequency.value = 1800;
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    n.connect(f);
    f.connect(f2);
    f2.connect(g);
    g.connect(c.destination);
    n.start(now, Math.random() * 0.9, dur + 0.01);
  }

  // 慢搓卡角纸面摩擦声（沙沙）
  function rubCard(speed = 1) {
    if (!enabled) return;
    const nowMs = performance.now();
    if (nowMs - lastRubAt < 58) return;
    lastRubAt = nowMs;
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const n = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    n.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = 1500 + Math.min(1200, speed * 550);
    f.Q.value = 2.4;
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    n.connect(f);
    f.connect(g);
    g.connect(c.destination);
    n.start(now, Math.random() * 0.9, 0.06);
  }

  // 伪标卡直觉心跳低频共鸣（咚-咚）
  function pulseFake() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    [0, 0.14].forEach((offset, idx) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 92 : 76, now + offset);
      osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.11);
      g.gain.setValueAtTime(idx === 0 ? 0.34 : 0.24, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
    // 加一丝暗金微鸣
    const chime = c.createOscillator();
    const cg = c.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(1180, now);
    chime.frequency.exponentialRampToValueAtTime(880, now + 0.28);
    cg.gain.setValueAtTime(0.07, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    chime.connect(cg);
    cg.connect(c.destination);
    chime.start(now);
    chime.stop(now + 0.31);
  }

  // 搓拭揭漆刮擦声
  function scratchPaint() {
    if (!enabled) return;
    const nowMs = performance.now();
    if (nowMs - lastScratchAt < 45) return;
    lastScratchAt = nowMs;
    const c = ensureCtx();
    if (!c || !noiseBuf) return;
    const now = c.currentTime;
    const n = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    n.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = 2400 + Math.random() * 900;
    f.Q.value = 3.2;
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    n.connect(f);
    f.connect(g);
    g.connect(c.destination);
    n.start(now, Math.random() * 0.9, 0.055);
  }

  // 高阶卡揭晓 / 觉醒和弦
  function reveal(tierIndex = 0) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    if (tierIndex >= 6) {
      playSample('rare', 1.0, 0.9);
    } else if (tierIndex >= 3) {
      playSample('chain', 1.08, 0.72);
    } else {
      playSample('deal', 1.05, 0.6);
    }
    if (tierIndex >= 3) {
      const now = c.currentTime;
      const notes = tierIndex >= 9 ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : tierIndex >= 6 ? [440, 554.37, 659.25, 880]
        : [392, 493.88, 587.33];
      notes.forEach((freq, i) => {
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = tierIndex >= 9 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        g.gain.setValueAtTime(0.11, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.45);
        osc.connect(g);
        g.connect(c.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.46);
      });
    }
  }

  function awaken() {
    if (!enabled) return;
    playSample('win', 1.02, 0.88);
    reveal(9);
  }

  function vibrate(ms) {
    if (enabled && host.GameDevice?.pulse) {
      host.GameDevice.pulse(Math.min(60, Array.isArray(ms) ? ms[0] : ms));
    } else if (enabled && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  host.V4SFX = {
    load,
    setEnabled(v) { enabled = !!v; },
    isEnabled() { return enabled; },
    slap,
    flip,
    clack,
    tearFoil,
    rubCard,
    pulseFake,
    scratchPaint,
    reveal,
    awaken,
    vibrate
  };
})(globalThis);
