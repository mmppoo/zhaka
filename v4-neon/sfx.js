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
  let lastP5TickAt = 0;

  function nowMsSafe() {
    return (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
  }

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

  // 连招升级：支持 1~24+ 连逐半音无上限飙升音阶（适配常态连招与 10 秒猎人狂飙）
  function comboUp(level = 1) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const rawLv = Math.max(1, Math.round(Number(level) || 1));
    const semi = Math.min(24, rawLv - 1);
    const now = c.currentTime;
    const base = 523.25 * Math.pow(2, semi / 12);
    playSample('chain', Math.min(1.85, 0.96 + semi * 0.045), Math.min(0.85, 0.36 + semi * 0.025));

    const chord = rawLv >= 8
      ? [base, base * 1.2599, base * 1.4983, base * 2.0]
      : rawLv >= 4
        ? [base, base * 1.2599, base * 1.4983]
        : [base, base * 1.4983];
    chord.forEach((freq, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = i === 0 ? 'triangle' : (i === 3 ? 'sawtooth' : 'sine');
      const t0 = now + i * 0.028;
      osc.frequency.setValueAtTime(Math.min(7040, freq), t0);
      const peak = Math.min(0.20, (0.105 + Math.min(10, rawLv) * 0.008) * (i === 3 ? 0.45 : 1));
      const dur = 0.20 + Math.min(8, rawLv) * 0.018;
      g.gain.setValueAtTime(peak, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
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

  /* ==================== P5 电影过场与高频清脆拟声（纯 Web Audio 离线合成） ==================== */

  // 1. 高频清脆纸牌切音 + 紧实微击
  function p5Click() {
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
      f.frequency.setValueAtTime(4800, now);
      f.frequency.exponentialRampToValueAtTime(2200, now + 0.036);
      f.Q.value = 2.1;
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.8, 0.045);
    }

    const body = c.createOscillator();
    const bg = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(920, now);
    body.frequency.exponentialRampToValueAtTime(280, now + 0.032);
    bg.gain.setValueAtTime(0.22, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    body.connect(bg);
    bg.connect(c.destination);
    body.start(now);
    body.stop(now + 0.042);

    const sheen = c.createOscillator();
    const sg = c.createGain();
    sheen.type = 'sine';
    sheen.frequency.setValueAtTime(2950, now);
    sheen.frequency.exponentialRampToValueAtTime(1880, now + 0.024);
    sg.gain.setValueAtTime(0.085, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    sheen.connect(sg);
    sg.connect(c.destination);
    sheen.start(now);
    sheen.stop(now + 0.032);
  }

  // 2. 140ms 带通白噪高速刀锋扫屏音 + 150ms 低频闷扣
  function p5Slash() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 140ms 带通白噪高速刀锋扫屏
    if (noiseBuf) {
      const n = c.createBufferSource();
      const f = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      f.type = 'bandpass';
      f.Q.value = 2.6;
      f.frequency.setValueAtTime(3800, now);
      f.frequency.exponentialRampToValueAtTime(760, now + 0.14);
      ng.gain.setValueAtTime(0.015, now);
      ng.gain.linearRampToValueAtTime(0.34, now + 0.022);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
      n.connect(f);
      f.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.6, 0.155);

      // 刀锋边缘高亮掠风
      const nHi = c.createBufferSource();
      const fHi = c.createBiquadFilter();
      const gHi = c.createGain();
      nHi.buffer = noiseBuf;
      fHi.type = 'highpass';
      fHi.frequency.setValueAtTime(2800, now);
      gHi.gain.setValueAtTime(0.14, now);
      gHi.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      nHi.connect(fHi);
      fHi.connect(gHi);
      gHi.connect(c.destination);
      nHi.start(now, Math.random() * 0.6, 0.12);
    }

    // 刀锋金属扫频寒光
    const edge = c.createOscillator();
    const ef = c.createBiquadFilter();
    const eg = c.createGain();
    edge.type = 'sawtooth';
    edge.frequency.setValueAtTime(1920, now);
    edge.frequency.exponentialRampToValueAtTime(540, now + 0.11);
    ef.type = 'bandpass';
    ef.frequency.setValueAtTime(1650, now);
    ef.Q.value = 2.2;
    eg.gain.setValueAtTime(0.11, now);
    eg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    edge.connect(ef);
    ef.connect(eg);
    eg.connect(c.destination);
    edge.start(now);
    edge.stop(now + 0.125);

    // 150ms 低频闷扣（卡在 140ms 切屏定格点砸落）
    const tThud = now + 0.14;
    const sub = c.createOscillator();
    const lp = c.createBiquadFilter();
    const sg = c.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(158, tThud);
    sub.frequency.exponentialRampToValueAtTime(42, tThud + 0.15);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(280, tThud);
    sg.gain.setValueAtTime(0.38, tThud);
    sg.gain.exponentialRampToValueAtTime(0.001, tThud + 0.155);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(c.destination);
    sub.start(tThud);
    sub.stop(tThud + 0.165);
  }

  // 3. 锐利金属拔刀扫频 + Sub-bass 重低音撞击
  function p5CutIn() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 0~155ms 锐利金属拔刀扫频
    [980, 1480].forEach((baseFreq, idx) => {
      const osc = c.createOscillator();
      const bp = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 3.1, now + 0.15);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 + idx * 500, now);
      bp.frequency.exponentialRampToValueAtTime(4600, now + 0.15);
      bp.Q.value = 4.2;
      g.gain.setValueAtTime(0.015, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.18 : 0.13, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    });

    if (noiseBuf) {
      const n = c.createBufferSource();
      const hp = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, now);
      ng.gain.setValueAtTime(0.16, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.5, 0.15);
    }

    // 145ms VS 对撞 Sub-bass 重低音撞击 + 白电劈响
    const tHit = now + 0.145;
    const sub = c.createOscillator();
    const subG = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(132, tHit);
    sub.frequency.exponentialRampToValueAtTime(34, tHit + 0.28);
    subG.gain.setValueAtTime(0.52, tHit);
    subG.gain.exponentialRampToValueAtTime(0.001, tHit + 0.3);
    sub.connect(subG);
    subG.connect(c.destination);
    sub.start(tHit);
    sub.stop(tHit + 0.32);

    const punch = c.createOscillator();
    const pf = c.createBiquadFilter();
    const pg = c.createGain();
    punch.type = 'sawtooth';
    punch.frequency.setValueAtTime(280, tHit);
    punch.frequency.exponentialRampToValueAtTime(64, tHit + 0.12);
    pf.type = 'lowpass';
    pf.frequency.setValueAtTime(520, tHit);
    pg.gain.setValueAtTime(0.26, tHit);
    pg.gain.exponentialRampToValueAtTime(0.001, tHit + 0.13);
    punch.connect(pf);
    pf.connect(pg);
    pg.connect(c.destination);
    punch.start(tHit);
    punch.stop(tHit + 0.14);

    if (noiseBuf) {
      const snap = c.createBufferSource();
      const sf = c.createBiquadFilter();
      const sg = c.createGain();
      snap.buffer = noiseBuf;
      sf.type = 'bandpass';
      sf.frequency.setValueAtTime(2100, tHit);
      sf.Q.value = 1.6;
      sg.gain.setValueAtTime(0.32, tHit);
      sg.gain.exponentialRampToValueAtTime(0.001, tHit + 0.08);
      snap.connect(sf);
      sf.connect(sg);
      sg.connect(c.destination);
      snap.start(tHit, Math.random() * 0.5, 0.09);
    }

    // 刀鸣余振泛音
    [2093, 3136].forEach((freq, i) => {
      const ring = c.createOscillator();
      const rg = c.createGain();
      ring.type = 'sine';
      ring.frequency.setValueAtTime(freq, tHit + i * 0.014);
      rg.gain.setValueAtTime(i === 0 ? 0.09 : 0.06, tHit + i * 0.014);
      rg.gain.exponentialRampToValueAtTime(0.001, tHit + 0.28);
      ring.connect(rg);
      rg.connect(c.destination);
      ring.start(tHit + i * 0.014);
      ring.stop(tHit + 0.3);
    });
  }

  // 4. 厚重红印章砸桌咔嗒脆响
  function p5Stamp() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 沉重砸桌闷响
    const thump = c.createOscillator();
    const tg = c.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(192, now);
    thump.frequency.exponentialRampToValueAtTime(46, now + 0.14);
    tg.gain.setValueAtTime(0.48, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.155);
    thump.connect(tg);
    tg.connect(c.destination);
    thump.start(now);
    thump.stop(now + 0.165);

    const sub = c.createOscillator();
    const subG = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    subG.gain.setValueAtTime(0.34, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.175);
    sub.connect(subG);
    subG.connect(c.destination);
    sub.start(now);
    sub.stop(now + 0.185);

    // 印章硬壳双响「咔-嗒」
    [
      { t: 0,     f: 680,  end: 210, nFreq: 1800, dur: 0.052, vol: 0.28 },
      { t: 0.028, f: 1180, end: 460, nFreq: 2950, dur: 0.032, vol: 0.18 }
    ].forEach((hit) => {
      const t0 = now + hit.t;
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(hit.f, t0);
      osc.frequency.exponentialRampToValueAtTime(hit.end, t0 + hit.dur);
      og.gain.setValueAtTime(hit.vol * 0.65, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + hit.dur + 0.008);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + hit.dur + 0.012);

      if (noiseBuf) {
        const n = c.createBufferSource();
        const f = c.createBiquadFilter();
        const ng = c.createGain();
        n.buffer = noiseBuf;
        f.type = 'bandpass';
        f.frequency.setValueAtTime(hit.nFreq, t0);
        f.Q.value = 2.2;
        ng.gain.setValueAtTime(hit.vol, t0);
        ng.gain.exponentialRampToValueAtTime(0.001, t0 + hit.dur);
        n.connect(f);
        f.connect(ng);
        ng.connect(c.destination);
        n.start(t0, Math.random() * 0.6, hit.dur + 0.01);
      }
    });
  }

  // 5. 极短真空停顿后核爆撕裂和弦 + 高亢铜管胜利三音阶
  function p5AllOut() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 0~65ms 极短真空抽吸，随后 25ms 真空静默停顿
    if (noiseBuf) {
      const inhale = c.createBufferSource();
      const ihf = c.createBiquadFilter();
      const ihg = c.createGain();
      inhale.buffer = noiseBuf;
      ihf.type = 'bandpass';
      ihf.Q.value = 2.4;
      ihf.frequency.setValueAtTime(520, now);
      ihf.frequency.exponentialRampToValueAtTime(2600, now + 0.062);
      ihg.gain.setValueAtTime(0.01, now);
      ihg.gain.linearRampToValueAtTime(0.18, now + 0.056);
      ihg.gain.exponentialRampToValueAtTime(0.001, now + 0.066);
      inhale.connect(ihf);
      ihf.connect(ihg);
      ihg.connect(c.destination);
      inhale.start(now, 0.08, 0.07);
    }

    // 90ms 核爆撕裂重击与摇滚和弦爆发
    const tBoom = now + 0.09;
    const sub = c.createOscillator();
    const subG = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(148, tBoom);
    sub.frequency.exponentialRampToValueAtTime(32, tBoom + 0.36);
    subG.gain.setValueAtTime(0.56, tBoom);
    subG.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.39);
    sub.connect(subG);
    subG.connect(c.destination);
    sub.start(tBoom);
    sub.stop(tBoom + 0.41);

    if (noiseBuf) {
      const rip = c.createBufferSource();
      const rf = c.createBiquadFilter();
      const rg = c.createGain();
      rip.buffer = noiseBuf;
      rf.type = 'bandpass';
      rf.Q.value = 1.1;
      rf.frequency.setValueAtTime(1850, tBoom);
      rf.frequency.exponentialRampToValueAtTime(480, tBoom + 0.24);
      rg.gain.setValueAtTime(0.36, tBoom);
      rg.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.25);
      rip.connect(rf);
      rf.connect(rg);
      rg.connect(c.destination);
      rip.start(tBoom, Math.random() * 0.4, 0.26);

      const glass = c.createBufferSource();
      const gf = c.createBiquadFilter();
      const gg = c.createGain();
      glass.buffer = noiseBuf;
      gf.type = 'highpass';
      gf.frequency.setValueAtTime(4100, tBoom);
      gg.gain.setValueAtTime(0.18, tBoom);
      gg.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.16);
      glass.connect(gf);
      gf.connect(gg);
      gg.connect(c.destination);
      glass.start(tBoom, Math.random() * 0.4, 0.17);
    }

    // 撕裂强力和弦（D4 + A4 + D5 + F#5）
    [293.66, 440.0, 587.33, 739.99].forEach((freq, i) => {
      const osc = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, tBoom);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(2900, tBoom);
      f.frequency.exponentialRampToValueAtTime(1150, tBoom + 0.32);
      g.gain.setValueAtTime(i < 2 ? 0.11 : 0.085, tBoom);
      g.gain.exponentialRampToValueAtTime(0.001, tBoom + 0.35);
      osc.connect(f);
      f.connect(g);
      g.connect(c.destination);
      osc.start(tBoom);
      osc.stop(tBoom + 0.37);
    });

    // 高亢铜管胜利三音阶（D5 -> F#5 -> A5 + 高八度闪耀）
    const fanfare = [
      { t: 0.21, freq: 587.33, dur: 0.13, vol: 0.15 },
      { t: 0.32, freq: 739.99, dur: 0.13, vol: 0.16 },
      { t: 0.43, freq: 880.00, dur: 0.34, vol: 0.19, top: true }
    ];
    fanfare.forEach((n) => {
      const t0 = now + n.t;
      [-4, 4].forEach((det) => {
        const osc = c.createOscillator();
        const bf = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.freq, t0);
        if (osc.detune && typeof osc.detune.setValueAtTime === 'function') {
          osc.detune.setValueAtTime(det, t0);
        }
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(950, t0);
        bf.frequency.exponentialRampToValueAtTime(3600, t0 + 0.035);
        bf.frequency.exponentialRampToValueAtTime(1750, t0 + n.dur);
        bf.Q.value = 1.6;
        g.gain.setValueAtTime(0.005, t0);
        g.gain.linearRampToValueAtTime(n.vol * 0.55, t0 + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
        osc.connect(bf);
        bf.connect(g);
        g.connect(c.destination);
        osc.start(t0);
        osc.stop(t0 + n.dur + 0.02);
      });
      if (n.top) {
        const hi = c.createOscillator();
        const hg = c.createGain();
        hi.type = 'triangle';
        hi.frequency.setValueAtTime(1760, t0);
        hg.gain.setValueAtTime(0.09, t0);
        hg.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
        hi.connect(hg);
        hg.connect(c.destination);
        hi.start(t0);
        hi.stop(t0 + n.dur + 0.02);
      }
    });
  }

  // 6. 成绩跳表清脆机械滴答音
  function p5Tick(pitch = 1) {
    if (!enabled) return;
    const nowMs = nowMsSafe();
    if (nowMs - lastP5TickAt < 28) return;
    lastP5TickAt = nowMs;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const p = Math.max(0.75, Math.min(1.6, Number(pitch) || 1));

    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1520 * p, now);
    osc.frequency.exponentialRampToValueAtTime(740 * p, now + 0.022);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.03);

    if (noiseBuf) {
      const n = c.createBufferSource();
      const hp = c.createBiquadFilter();
      const ng = c.createGain();
      n.buffer = noiseBuf;
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3600, now);
      ng.gain.setValueAtTime(0.085, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(c.destination);
      n.start(now, Math.random() * 0.85, 0.02);
    }
  }

  // 7. 电流蓄压攀升 + 纸瓷脆裂 + 宏大五度和弦绽放
  function p5Awaken() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 阶段一 (0~300ms)：电流蓄压攀升
    [185, 277.5].forEach((f0, idx) => {
      const osc = c.createOscillator();
      const bp = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 4.8, now + 0.30);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.30);
      bp.Q.value = 3.2;
      g.gain.setValueAtTime(0.012, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.16 : 0.10, now + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.33);
    });

    if (noiseBuf) {
      [0.05, 0.14, 0.22].forEach((offset) => {
        const zap = c.createBufferSource();
        const zf = c.createBiquadFilter();
        const zg = c.createGain();
        zap.buffer = noiseBuf;
        zf.type = 'highpass';
        zf.frequency.setValueAtTime(3100, now + offset);
        zg.gain.setValueAtTime(0.14, now + offset);
        zg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.028);
        zap.connect(zf);
        zf.connect(zg);
        zg.connect(c.destination);
        zap.start(now + offset, Math.random() * 0.7, 0.032);
      });
    }

    // 阶段二 (300~410ms)：纸瓷脆裂与假面撕碎
    const tCrack = now + 0.30;
    [
      { dt: 0,     f: 2680 },
      { dt: 0.032, f: 3920 },
      { dt: 0.062, f: 5180 }
    ].forEach((pk) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pk.f, tCrack + pk.dt);
      osc.frequency.exponentialRampToValueAtTime(pk.f * 0.62, tCrack + pk.dt + 0.048);
      g.gain.setValueAtTime(0.17, tCrack + pk.dt);
      g.gain.exponentialRampToValueAtTime(0.001, tCrack + pk.dt + 0.055);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(tCrack + pk.dt);
      osc.stop(tCrack + pk.dt + 0.06);
    });

    if (noiseBuf) {
      const tear = c.createBufferSource();
      const tf = c.createBiquadFilter();
      const tg = c.createGain();
      tear.buffer = noiseBuf;
      tf.type = 'bandpass';
      tf.Q.value = 1.8;
      tf.frequency.setValueAtTime(2900, tCrack);
      tf.frequency.exponentialRampToValueAtTime(1050, tCrack + 0.12);
      tg.gain.setValueAtTime(0.32, tCrack);
      tg.gain.exponentialRampToValueAtTime(0.001, tCrack + 0.13);
      tear.connect(tf);
      tf.connect(tg);
      tg.connect(c.destination);
      tear.start(tCrack, Math.random() * 0.5, 0.14);
    }

    // 阶段三 (370~1020ms)：低频降临 + 宏大纯五度与泛音和弦绽放 (C4-G4-C5-G5-D6)
    const tBloom = now + 0.37;
    const sub = c.createOscillator();
    const subG = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(130.81, tBloom);
    sub.frequency.exponentialRampToValueAtTime(65.41, tBloom + 0.44);
    subG.gain.setValueAtTime(0.42, tBloom);
    subG.gain.exponentialRampToValueAtTime(0.001, tBloom + 0.48);
    sub.connect(subG);
    subG.connect(c.destination);
    sub.start(tBloom);
    sub.stop(tBloom + 0.5);

    const fifthChord = [
      { dt: 0,     freq: 261.63, type: 'triangle', vol: 0.15, dur: 0.62 },
      { dt: 0.022, freq: 392.00, type: 'triangle', vol: 0.14, dur: 0.62 },
      { dt: 0.045, freq: 523.25, type: 'sawtooth', vol: 0.09, dur: 0.58 },
      { dt: 0.068, freq: 783.99, type: 'sine',     vol: 0.12, dur: 0.56 },
      { dt: 0.095, freq: 1174.66, type: 'sine',    vol: 0.085, dur: 0.52 }
    ];
    fifthChord.forEach((n) => {
      const t0 = tBloom + n.dt;
      const osc = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq * 0.992, t0);
      osc.frequency.exponentialRampToValueAtTime(n.freq, t0 + 0.08);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(n.type === 'sawtooth' ? 2400 : 4800, t0);
      g.gain.setValueAtTime(0.005, t0);
      g.gain.linearRampToValueAtTime(n.vol, t0 + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
      osc.connect(f);
      f.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    });
  }

  /* ==================== v6.0 国运真名觉醒 × 10秒猎人时刻 × 旧物跳表拟声（纯 WebAudio 零请求合成） ==================== */

  // 8. 真名觉醒金石炸裂音：古剑蓄鸣 -> 假标纸石崩碎 -> 洪钟大吕五声金石绽放
  function trueNameAwaken(gradeId = 'HR') {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const isSSR = gradeId === 'SSR' || gradeId === 8;

    // 阶段一 (0~190ms)：古青铜剑鸣蓄势攀升
    [220, 330].forEach((f0, idx) => {
      const osc = c.createOscillator();
      const bp = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(f0 * 5.2, now + 0.19);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.19);
      bp.Q.value = 3.8;
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.20 : 0.14, now + 0.17);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.23);
    });

    // 阶段二 (185~290ms)：假 N/R 封标金石炸裂（清脆三叠金属碎裂 + 撕纸爆响）
    const tShatter = now + 0.185;
    [
      { dt: 0,     f: 2480, dur: 0.065, vol: 0.22 },
      { dt: 0.024, f: 3720, dur: 0.072, vol: 0.19 },
      { dt: 0.048, f: 5280, dur: 0.085, vol: 0.16 }
    ].forEach((hit) => {
      const t0 = tShatter + hit.dt;
      const osc = c.createOscillator();
      const hi = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      hi.type = 'sine';
      osc.frequency.setValueAtTime(hit.f, t0);
      osc.frequency.exponentialRampToValueAtTime(hit.f * 0.54, t0 + hit.dur);
      hi.frequency.setValueAtTime(hit.f * 1.414, t0);
      g.gain.setValueAtTime(hit.vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + hit.dur);
      osc.connect(g);
      hi.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      hi.start(t0);
      osc.stop(t0 + hit.dur + 0.01);
      hi.stop(t0 + hit.dur + 0.01);
    });

    if (noiseBuf) {
      const burst = c.createBufferSource();
      const bf = c.createBiquadFilter();
      const bg = c.createGain();
      burst.buffer = noiseBuf;
      bf.type = 'bandpass';
      bf.Q.value = 1.5;
      bf.frequency.setValueAtTime(3400, tShatter);
      bf.frequency.exponentialRampToValueAtTime(920, tShatter + 0.14);
      bg.gain.setValueAtTime(0.38, tShatter);
      bg.gain.exponentialRampToValueAtTime(0.001, tShatter + 0.15);
      burst.connect(bf);
      bf.connect(bg);
      bg.connect(c.destination);
      burst.start(tShatter, Math.random() * 0.4, 0.16);
    }

    // 阶段三 (235~1150ms)：青铜洪钟重锤低音 + 华夏宫商角徵羽金石大吕和弦 (D4-A4-D5-E5-A5-D6)
    const tBell = now + 0.235;
    const sub = c.createOscillator();
    const subG = c.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(146.83, tBell);
    sub.frequency.exponentialRampToValueAtTime(48.99, tBell + 0.55);
    subG.gain.setValueAtTime(isSSR ? 0.56 : 0.46, tBell);
    subG.gain.exponentialRampToValueAtTime(0.001, tBell + 0.60);
    sub.connect(subG);
    subG.connect(c.destination);
    sub.start(tBell);
    sub.stop(tBell + 0.62);

    const bronzeNotes = [
      { dt: 0,     freq: 293.66, type: 'triangle', vol: 0.17, dur: 0.72 },
      { dt: 0.018, freq: 440.00, type: 'triangle', vol: 0.15, dur: 0.70 },
      { dt: 0.036, freq: 587.33, type: 'sawtooth', vol: 0.10, dur: 0.66 },
      { dt: 0.056, freq: 659.25, type: 'sine',     vol: 0.13, dur: 0.64 },
      { dt: 0.078, freq: 880.00, type: 'triangle', vol: 0.14, dur: 0.68 },
      { dt: 0.102, freq: 1174.66, type: 'sine',    vol: 0.12, dur: 0.72 }
    ];
    if (isSSR) {
      bronzeNotes.push(
        { dt: 0.130, freq: 1760.00, type: 'sine', vol: 0.10, dur: 0.78 },
        { dt: 0.158, freq: 2349.32, type: 'sine', vol: 0.08, dur: 0.82 }
      );
    }
    bronzeNotes.forEach((n) => {
      const t0 = tBell + n.dt;
      const osc = c.createOscillator();
      const f = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.freq * 1.006, t0);
      osc.frequency.exponentialRampToValueAtTime(n.freq, t0 + 0.07);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(n.type === 'sawtooth' ? 2800 : 5600, t0);
      g.gain.setValueAtTime(0.005, t0);
      g.gain.linearRampToValueAtTime(n.vol, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
      osc.connect(f);
      f.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    });

    vibrate(isSSR ? [35, 30, 60] : [25, 25, 42]);
  }

  // 9. 10秒猎人时刻拔栓觉醒：双连重锤心跳 + 金属拔栓脆响 + 紧凑战鼓铜管点火
  function hunterStart() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // 双连胸腔重锤心跳（咚-咚！）
    [0, 0.125].forEach((off, idx) => {
      const t0 = now + off;
      const heart = c.createOscillator();
      const hg = c.createGain();
      heart.type = 'sine';
      heart.frequency.setValueAtTime(idx === 0 ? 104 : 124, t0);
      heart.frequency.exponentialRampToValueAtTime(36, t0 + 0.11);
      hg.gain.setValueAtTime(idx === 0 ? 0.44 : 0.52, t0);
      hg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      heart.connect(hg);
      hg.connect(c.destination);
      heart.start(t0);
      heart.stop(t0 + 0.13);
    });

    // 175ms 金属保险栓弹开脆响（咔-嚓！）
    [
      { dt: 0.175, f1: 1680, f2: 2940, vol: 0.20 },
      { dt: 0.210, f1: 2350, f2: 4120, vol: 0.24 }
    ].forEach((pin) => {
      const t0 = now + pin.dt;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(pin.f1, t0);
      osc.frequency.exponentialRampToValueAtTime(pin.f2, t0 + 0.028);
      g.gain.setValueAtTime(pin.vol * 0.6, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.036);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.04);

      if (noiseBuf) {
        const n = c.createBufferSource();
        const hp = c.createBiquadFilter();
        const ng = c.createGain();
        n.buffer = noiseBuf;
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3400, t0);
        ng.gain.setValueAtTime(pin.vol, t0);
        ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.032);
        n.connect(hp);
        hp.connect(ng);
        ng.connect(c.destination);
        n.start(t0, Math.random() * 0.6, 0.036);
      }
    });

    // 255ms 战鼓重拍点火 + 猎人疾走号角 (E5 + B5 + E6)
    const tDrop = now + 0.255;
    const kick = c.createOscillator();
    const kg = c.createGain();
    kick.type = 'triangle';
    kick.frequency.setValueAtTime(190, tDrop);
    kick.frequency.exponentialRampToValueAtTime(42, tDrop + 0.16);
    kg.gain.setValueAtTime(0.50, tDrop);
    kg.gain.exponentialRampToValueAtTime(0.001, tDrop + 0.18);
    kick.connect(kg);
    kg.connect(c.destination);
    kick.start(tDrop);
    kick.stop(tDrop + 0.19);

    [659.25, 987.77, 1318.51].forEach((freq, i) => {
      const osc = c.createOscillator();
      const lp = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.98, tDrop);
      osc.frequency.exponentialRampToValueAtTime(freq, tDrop + 0.03);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3400, tDrop);
      lp.frequency.exponentialRampToValueAtTime(1600, tDrop + 0.28);
      g.gain.setValueAtTime(i === 0 ? 0.15 : 0.11, tDrop);
      g.gain.exponentialRampToValueAtTime(0.001, tDrop + 0.30);
      osc.connect(lp);
      lp.connect(g);
      g.connect(c.destination);
      osc.start(tDrop);
      osc.stop(tDrop + 0.32);
    });

    vibrate([30, 20, 45]);
  }

  // 10. 10秒猎人紧凑鼓点节拍与末 3 秒倒计时警报心跳
  function hunterBeat(stepIdx = 0) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const isSnare = (stepIdx % 2) === 1;

    const kick = c.createOscillator();
    const kg = c.createGain();
    kick.type = 'sine';
    kick.frequency.setValueAtTime(isSnare ? 168 : 132, now);
    kick.frequency.exponentialRampToValueAtTime(44, now + 0.075);
    kg.gain.setValueAtTime(isSnare ? 0.18 : 0.26, now);
    kg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    kick.connect(kg);
    kg.connect(c.destination);
    kick.start(now);
    kick.stop(now + 0.09);

    if (noiseBuf) {
      const hat = c.createBufferSource();
      const hf = c.createBiquadFilter();
      const hg = c.createGain();
      hat.buffer = noiseBuf;
      hf.type = isSnare ? 'bandpass' : 'highpass';
      hf.frequency.setValueAtTime(isSnare ? 2400 : 5200, now);
      hf.Q.value = 1.6;
      hg.gain.setValueAtTime(isSnare ? 0.14 : 0.08, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + (isSnare ? 0.065 : 0.032));
      hat.connect(hf);
      hf.connect(hg);
      hg.connect(c.destination);
      hat.start(now, Math.random() * 0.7, 0.07);
    }
  }

  function hunterWarnTick(remainSec = 3.0) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const rem = Math.max(0.1, Math.min(3.5, Number(remainSec) || 3.0));
    const urgency = 1 - Math.min(1, (rem - 0.3) / 2.7);

    // 紧迫重锤心跳
    const beat = c.createOscillator();
    const bg = c.createGain();
    beat.type = 'triangle';
    beat.frequency.setValueAtTime(125 + urgency * 38, now);
    beat.frequency.exponentialRampToValueAtTime(42, now + 0.095);
    bg.gain.setValueAtTime(0.32 + urgency * 0.14, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.105);
    beat.connect(bg);
    bg.connect(c.destination);
    beat.start(now);
    beat.stop(now + 0.115);

    // 红白频闪高频急促双音警报滴答
    const basePing = 1567.98 + urgency * 525;
    [0, 0.055].forEach((dt, idx) => {
      const t0 = now + dt;
      const ping = c.createOscillator();
      const pg = c.createGain();
      ping.type = idx === 0 ? 'triangle' : 'sine';
      ping.frequency.setValueAtTime(basePing * (idx === 1 ? 1.25 : 1.0), t0);
      pg.gain.setValueAtTime(0.13 + urgency * 0.05, t0);
      pg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.052);
      ping.connect(pg);
      pg.connect(c.destination);
      ping.start(t0);
      ping.stop(t0 + 0.06);
    });
  }

  // 11. 压桌旧物逐槽跳表叮当升调音（左加清脆玉算珠，右乘璀璨高八度金铃）
  function relicPing(idx = 0, isXMult = false) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const slot = Math.max(0, Math.min(8, Math.round(Number(idx) || 0)));
    const scale = [1046.50, 1174.66, 1318.51, 1567.98, 1760.00, 2093.00, 2349.32, 2637.02, 3135.96];
    const freq = scale[slot];

    // 玉石/铜算珠清脆敲击瞬态
    const body = c.createOscillator();
    const bg = c.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq, now);
    body.frequency.exponentialRampToValueAtTime(freq * 1.012, now + 0.14);
    bg.gain.setValueAtTime(isXMult ? 0.19 : 0.15, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + (isXMult ? 0.28 : 0.18));
    body.connect(bg);
    bg.connect(c.destination);
    body.start(now);
    body.stop(now + 0.30);

    // 泛音金鸣（右排 xMult 旧物叠加纯五度 + 高八度璀璨双泛音）
    const overtones = isXMult ? [freq * 1.4983, freq * 2.0] : [freq * 1.4983];
    overtones.forEach((ofreq, i) => {
      const hi = c.createOscillator();
      const hg = c.createGain();
      hi.type = i === 1 ? 'triangle' : 'sine';
      const t0 = now + i * 0.018;
      hi.frequency.setValueAtTime(Math.min(7500, ofreq), t0);
      hg.gain.setValueAtTime(isXMult ? 0.12 : 0.08, t0);
      hg.gain.exponentialRampToValueAtTime(0.001, t0 + (isXMult ? 0.26 : 0.15));
      hi.connect(hg);
      hg.connect(c.destination);
      hi.start(t0);
      hi.stop(t0 + 0.28);
    });
  }

  // 11.5 v7.0 正宗《小丑牌》双排连环跳表升调音：支持连续 1~12+ 步大调五声/Lydian 阶梯清脆上扬
  // add 为清脆硬木琴/玉算珠泛音，xmult 为带金属共鸣的铜管+金石编钟重音，越往右音调越高越燃！
  const BOND_STEP_FREQS = [
    523.25,  // 0: C5
    587.33,  // 1: D5
    659.25,  // 2: E5
    783.99,  // 3: G5
    880.00,  // 4: A5
    1046.50, // 5: C6
    1174.66, // 6: D6
    1318.51, // 7: E6
    1479.98, // 8: F#6 (高燃明亮色彩)
    1567.98, // 9: G6
    1760.00, // 10: A6
    1975.53, // 11: B6
    2093.00, // 12: C7
    2349.32, // 13: D7
    2637.02, // 14: E7
    3135.96  // 15: G7
  ];

  function bondStepPop(stepIdx = 0, isXMult = false) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const rawIdx = Math.max(0, Math.round(Number(stepIdx) || 0));
    const baseFreq = rawIdx < BOND_STEP_FREQS.length
      ? BOND_STEP_FREQS[rawIdx]
      : Math.min(5274, 3135.96 * Math.pow(2, Math.min(9, rawIdx - (BOND_STEP_FREQS.length - 1)) / 12));
    const hype = Math.min(1, rawIdx / 11);

    if (!isXMult) {
      // 【左加 / 助阵加区】清脆硬木琴 (Marimba) + 玉算珠脆击泛音
      const body = c.createOscillator();
      const bg = c.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(baseFreq * 1.18, now);
      body.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.014);
      bg.gain.setValueAtTime(0.004, now);
      bg.gain.linearRampToValueAtTime(0.17 + hype * 0.04, now + 0.004);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.165);
      body.connect(bg);
      bg.connect(c.destination);
      body.start(now);
      body.stop(now + 0.175);

      // 木琴标志性清透谐波（纯五度 + 十二度木槌脆音）
      [1.4983, 3.0].forEach((ratio, i) => {
        const fHi = Math.min(7600, baseFreq * ratio);
        const harm = c.createOscillator();
        const hg = c.createGain();
        harm.type = 'sine';
        harm.frequency.setValueAtTime(fHi, now);
        hg.gain.setValueAtTime(i === 0 ? (0.085 + hype * 0.025) : 0.055, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + (i === 0 ? 0.13 : 0.068));
        harm.connect(hg);
        hg.connect(c.destination);
        harm.start(now);
        harm.stop(now + 0.14);
      });

      // 算珠极短促颗粒敲击声
      if (noiseBuf) {
        const n = c.createBufferSource();
        const bp = c.createBiquadFilter();
        const ng = c.createGain();
        n.buffer = noiseBuf;
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(Math.min(6400, 2600 + rawIdx * 240), now);
        bp.Q.value = 3.0;
        ng.gain.setValueAtTime(0.095, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
        n.connect(bp);
        bp.connect(ng);
        ng.connect(c.destination);
        n.start(now, Math.random() * 0.8, 0.026);
      }
    } else {
      // 【独立连乘 XMult】金属共鸣铜管 (Brass) + 金石编钟重锤爆发音！
      // 1) 低八度金石重音托底（胸腔力道感）
      const sub = c.createOscillator();
      const sg = c.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(Math.max(130, baseFreq * 0.5), now);
      sub.frequency.exponentialRampToValueAtTime(Math.max(98, baseFreq * 0.485), now + 0.22);
      sg.gain.setValueAtTime(0.19 + hype * 0.05, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      sub.connect(sg);
      sg.connect(c.destination);
      sub.start(now);
      sub.stop(now + 0.25);

      // 2) 双声部微失谐明亮铜管吐音
      [-6, 6].forEach((det) => {
        const brass = c.createOscillator();
        const lp = c.createBiquadFilter();
        const bg = c.createGain();
        brass.type = 'sawtooth';
        brass.frequency.setValueAtTime(baseFreq * 0.988, now);
        brass.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.022);
        if (brass.detune && typeof brass.detune.setValueAtTime === 'function') {
          brass.detune.setValueAtTime(det, now);
        }
        lp.type = 'lowpass';
        lp.Q.value = 2.2;
        lp.frequency.setValueAtTime(980, now);
        lp.frequency.exponentialRampToValueAtTime(Math.min(7200, 3800 + hype * 2400), now + 0.028);
        lp.frequency.exponentialRampToValueAtTime(1950 + hype * 900, now + 0.28);
        bg.gain.setValueAtTime(0.005, now);
        bg.gain.linearRampToValueAtTime(0.115 + hype * 0.035, now + 0.012);
        bg.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
        brass.connect(lp);
        lp.connect(bg);
        bg.connect(c.destination);
        brass.start(now);
        brass.stop(now + 0.31);
      });

      // 3) 璀璨金石编钟泛音（纯五度 + 高八度闪耀金属余鸣）
      [1.4983, 2.0, 2.9966].forEach((ratio, i) => {
        if (i === 2 && rawIdx < 5) return;
        const fBell = Math.min(7800, baseFreq * ratio);
        const bell = c.createOscillator();
        const gBell = c.createGain();
        bell.type = i === 1 ? 'triangle' : 'sine';
        const t0 = now + i * 0.012;
        bell.frequency.setValueAtTime(fBell, t0);
        gBell.gain.setValueAtTime((i === 0 ? 0.12 : i === 1 ? 0.10 : 0.065) * (0.85 + hype * 0.3), t0);
        gBell.gain.exponentialRampToValueAtTime(0.001, t0 + 0.30);
        bell.connect(gBell);
        gBell.connect(c.destination);
        bell.start(t0);
        bell.stop(t0 + 0.32);
      });

      if (noiseBuf) {
        const clink = c.createBufferSource();
        const hp = c.createBiquadFilter();
        const cg = c.createGain();
        clink.buffer = noiseBuf;
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(3800, now);
        cg.gain.setValueAtTime(0.12 + hype * 0.04, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
        clink.connect(hp);
        hp.connect(cg);
        cg.connect(c.destination);
        clink.start(now, Math.random() * 0.7, 0.04);
      }

      vibrate(14 + Math.round(hype * 12));
    }
  }

  // 11.6 v7.0 兵书策论（类《小丑牌》行星牌）升级阵营羁绊等级华丽和弦升阶音
  function scrollLevelUp(newLevel = 2) {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const lv = Math.max(2, Math.round(Number(newLevel) || 2));
    const semiShift = Math.min(12, lv - 2);
    const root = 261.63 * Math.pow(2, semiShift / 12); // C4 随等级逐级升调

    // 阶段一 (0~100ms)：古竹简兵书刷啦铺展 + 金印落定
    if (noiseBuf) {
      const unroll = c.createBufferSource();
      const bf = c.createBiquadFilter();
      const ug = c.createGain();
      unroll.buffer = noiseBuf;
      bf.type = 'bandpass';
      bf.Q.value = 1.8;
      bf.frequency.setValueAtTime(1100, now);
      bf.frequency.exponentialRampToValueAtTime(3400, now + 0.095);
      ug.gain.setValueAtTime(0.01, now);
      ug.gain.linearRampToValueAtTime(0.20, now + 0.035);
      ug.gain.exponentialRampToValueAtTime(0.001, now + 0.115);
      unroll.connect(bf);
      bf.connect(ug);
      ug.connect(c.destination);
      unroll.start(now, Math.random() * 0.5, 0.125);
    }

    // 阶段二 (45~255ms)：清亮大调五声快速上行琶音 (1 -> 2 -> 3 -> 5 -> 6 -> 8)
    const arpRatios = [2.0, 2.2449, 2.5198, 2.9966, 3.3636, 4.0];
    arpRatios.forEach((r, idx) => {
      const t0 = now + 0.045 + idx * 0.038;
      const freq = Math.min(7200, root * r);
      const osc = c.createOscillator();
      const og = c.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      og.gain.setValueAtTime(0.12 + idx * 0.008, t0);
      og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(og);
      og.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.23);
    });

    // 阶段三 (250~920ms)：辉煌大调九和弦铜管+编钟绽放 (Root + 5th + Octave + Maj10th + 12th + Maj9th)
    const tChord = now + 0.25;
    const bass = c.createOscillator();
    const bassG = c.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(root * 0.5, tChord);
    bassG.gain.setValueAtTime(0.32, tChord);
    bassG.gain.exponentialRampToValueAtTime(0.001, tChord + 0.62);
    bass.connect(bassG);
    bassG.connect(c.destination);
    bass.start(tChord);
    bass.stop(tChord + 0.65);

    const chordNotes = [
      { r: 1.0,    type: 'triangle', vol: 0.14, dur: 0.64 },
      { r: 1.4983, type: 'sawtooth', vol: 0.085, dur: 0.60 },
      { r: 2.0,    type: 'triangle', vol: 0.13, dur: 0.64 },
      { r: 2.5198, type: 'sawtooth', vol: 0.075, dur: 0.58 },
      { r: 2.9966, type: 'sine',     vol: 0.11, dur: 0.62 },
      { r: 4.4898, type: 'sine',     vol: 0.08, dur: 0.56 }
    ];
    chordNotes.forEach((n, i) => {
      const t0 = tChord + i * 0.014;
      const freq = Math.min(7600, root * n.r);
      const osc = c.createOscillator();
      const lp = c.createBiquadFilter();
      const g = c.createGain();
      osc.type = n.type;
      osc.frequency.setValueAtTime(freq * 0.994, t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.045);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(n.type === 'sawtooth' ? 3200 : 6200, t0);
      g.gain.setValueAtTime(0.005, t0);
      g.gain.linearRampToValueAtTime(n.vol, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + n.dur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.02);
    });

    vibrate([18, 22, 34]);
  }

  // 12. 首败浮动彩池碎裂音效（纯 WebAudio 兜底）
  function potShatter() {
    if (!enabled) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    if (noiseBuf) {
      const n = c.createBufferSource();
      const bp = c.createBiquadFilter();
      const g = c.createGain();
      n.buffer = noiseBuf;
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, now);
      bp.frequency.exponentialRampToValueAtTime(750, now + 0.26);
      bp.Q.value = 1.4;
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      n.connect(bp);
      bp.connect(g);
      g.connect(c.destination);
      n.start(now, Math.random() * 0.5, 0.3);
    }
    [2860, 2140, 1620, 1180].forEach((f, i) => {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle';
      const t0 = now + i * 0.038;
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t0 + 0.09);
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.10);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.11);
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
    p5Click,
    p5Slash,
    p5CutIn,
    p5Stamp,
    p5AllOut,
    p5Tick,
    p5Awaken,
    trueNameAwaken,
    hunterStart,
    hunterBeat,
    hunterWarnTick,
    relicPing,
    bondStepPop,
    scrollLevelUp,
    potShatter,
    vibrate
  };
})(globalThis);
