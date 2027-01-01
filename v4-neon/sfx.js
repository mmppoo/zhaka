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
    // 离线双击 file:// 下避免对本地 mp3 发起触发 CORS 红字的 fetch，直接零报错使用 Web Audio 合成拟声
    if (typeof location !== 'undefined' && location.protocol === 'file:') return;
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

  // 巧劲完美时机命中：清脆金鸣 + 短促力感冲击
  function perfectHit() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    playSample('metal', 1.32, 0.56);

    // 贴手短促低频力道
    const punch = c.createOscillator();
    const pg = c.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(240, now);
    punch.frequency.exponentialRampToValueAtTime(88, now + 0.065);
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    punch.connect(pg);
    pg.connect(c.destination);
    punch.start(now);
    punch.stop(now + 0.08);

    // 三声部清脆金鸣泛音
    const notes = [1318.5, 1760, 2637];
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i === 1 ? 'triangle' : 'sine';
      const t0 = now + i * 0.018;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.015, t0 + 0.24);
      g.gain.setValueAtTime(i === 0 ? 0.16 : 0.11, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    });
  }

  // 连招升级：1~5 阶逐级升调
  function comboUp(level = 1) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const lv = Math.max(1, Math.min(5, Math.round(level || 1)));
    const now = c.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 1046.5];
    const base = scale[lv - 1];
    playSample('chain', 0.94 + lv * 0.1, 0.36 + lv * 0.05);

    const chord = lv >= 4 ? [base, base * 1.25, base * 1.5] : [base, base * 1.5];
    chord.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      const t0 = now + i * 0.042;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.11 + lv * 0.012, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24 + lv * 0.03);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.28 + lv * 0.03);
    });
  }

  // 对手阵眼预告警示低音
  function telegraphWarn() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    [0, 0.15].forEach((offset, idx) => {
      const osc = c.createOscillator();
      const sub = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = 'sawtooth';
      sub.type = 'sine';
      const startFreq = idx === 0 ? 152 : 136;
      const endFreq = idx === 0 ? 116 : 92;
      osc.frequency.setValueAtTime(startFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + 0.13);
      sub.frequency.setValueAtTime(startFreq * 0.5, now + offset);
      sub.frequency.exponentialRampToValueAtTime(endFreq * 0.5, now + offset + 0.13);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(560, now + offset);
      g.gain.setValueAtTime(0.16, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(f);
      sub.connect(f);
      f.connect(g);
      g.connect(c.destination);
      osc.start(now + offset);
      sub.start(now + offset);
      osc.stop(now + offset + 0.16);
      sub.stop(now + offset + 0.16);
    });
  }

  // 破招打断清脆震音
  function interrupt() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    playSample('metal', 1.48, 0.64);

    if (noiseBuf) {
      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'highpass';
      f.frequency.setValueAtTime(2100, now);
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.6, 0.09);
    }

    const notes = [659.25, 987.77, 1318.5, 1975.5];
    notes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + i * 0.032;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.31);
    });
  }

  // 彩池落袋硬币连响
  function bankPot() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const clinks = [
      { t: 0,     f: 2093 },
      { t: 0.052, f: 2349 },
      { t: 0.104, f: 2637 },
      { t: 0.158, f: 3136 },
      { t: 0.218, f: 3520 }
    ];
    clinks.forEach((k) => {
      const osc = c.createOscillator();
      const hi = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      hi.type = 'triangle';
      osc.frequency.setValueAtTime(k.f, now + k.t);
      hi.frequency.setValueAtTime(k.f * 1.498, now + k.t);
      g.gain.setValueAtTime(0.13, now + k.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + k.t + 0.16);
      osc.connect(g);
      hi.connect(g);
      g.connect(c.destination);
      osc.start(now + k.t);
      hi.start(now + k.t);
      osc.stop(now + k.t + 0.17);
      hi.stop(now + k.t + 0.17);
    });
    // 落袋暖金尾音
    const tail = c.createOscillator();
    const tg = c.createGain();
    tail.type = 'triangle';
    tail.frequency.setValueAtTime(1046.5, now + 0.24);
    tg.gain.setValueAtTime(0.12, now + 0.24);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    tail.connect(tg);
    tg.connect(c.destination);
    tail.start(now + 0.24);
    tail.stop(now + 0.64);
  }

  // 地图 Zoom-Out 镜头拉远氛围和弦
  function mapZoom() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    if (noiseBuf) {
      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'bandpass';
      f.Q.value = 1.6;
      f.frequency.setValueAtTime(260, now);
      f.frequency.exponentialRampToValueAtTime(1150, now + 0.42);
      f.frequency.exponentialRampToValueAtTime(420, now + 0.85);
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.28);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, 0.1, 0.9);
    }

    const padNotes = [261.63, 329.63, 392.0, 493.88, 587.33];
    padNotes.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      const t0 = now + i * 0.075;
      osc.frequency.setValueAtTime(freq * 0.985, t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.18);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.96);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.98);
    });
  }

  function vibrate(ms) {
    if (enabled && host.GameDevice?.pulse) {
      host.GameDevice.pulse(Math.min(60, Array.isArray(ms) ? ms[0] : ms));
    } else if (enabled && typeof navigator !== 'undefined' && navigator.vibrate) {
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
    perfectHit,
    comboUp,
    telegraphWarn,
    interrupt,
    bankPot,
    mapZoom,
    vibrate
  };
})(globalThis);
