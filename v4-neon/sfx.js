/* 《这卡我炸定了》v8.0.0 · 梧桐老院真实物理拟音引擎
 * 基于 YardFoley 18 段真实物理采样（纸卡弹击/铸铁井盖/铝箔撕裂/木台朱印/玻璃弹珠）
 * OfflineAudioContext 预解码 + DynamicsCompressor 防爆音总线 + StereoPanner 立体声声像
 * 音频与触感偏好持久化键：zk.v80.audio.prefs
 */
(function (host) {
  'use strict';

  const PREFS_KEY = 'zk.v80.audio.prefs';
  const MAX_VOICES = 32;
  const BOND_SCALE = [0.92, 1.03, 1.15, 1.30, 1.46, 1.64, 1.84, 2.06, 2.24, 2.45, 2.66, 2.88];

  const AudioCtx = host.AudioContext || host.webkitAudioContext;
  const OfflineCtx = host.OfflineAudioContext || host.webkitOfflineAudioContext;

  let ctx = null;
  let master = null;
  let bus = null;
  let bank = null;
  let decoding = null;
  let lastVibration = -Infinity;

  let volume = 78;
  let muted = false;
  let tactile = true;
  let hidden = false;

  const voices = new Set();
  const recent = new Map();

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const jitter = (amount) => 1 + (Math.random() - 0.5) * amount;
  const nowMs = () => (
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? performance.now()
      : Date.now()
  );

  function getFoley() {
    return host.YardFoley || { cues: {}, mp3: '' };
  }

  function gain() {
    return (muted || hidden || volume <= 0) ? 0 : Math.pow(volume / 100, 1.5);
  }

  function readStoredPrefs() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object') ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function savePrefs() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(PREFS_KEY, JSON.stringify({ volume, muted, tactile }));
    } catch (_) {}
  }

  function applyPrefsObject(obj, persist) {
    if (!obj || typeof obj !== 'object') return false;
    let touched = false;
    if (Number.isFinite(obj.volume)) {
      volume = clamp(Math.round(obj.volume), 0, 100);
      touched = true;
    }
    if (typeof obj.muted === 'boolean') {
      muted = obj.muted;
      touched = true;
    }
    if (typeof obj.tactile === 'boolean') {
      tactile = obj.tactile;
      touched = true;
    }
    if (touched && persist) savePrefs();
    return touched;
  }

  // 模块初始化时同步一次本地持久化音频偏好
  applyPrefsObject(readStoredPrefs(), false);

  function stopVoiceSafe(node, when) {
    try {
      if (when !== undefined) node.stop(when);
      else node.stop();
    } catch (_) {}
  }

  function updateGain() {
    if (!master || !ctx) return;
    const now = ctx.currentTime;
    const target = gain();
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(target, now, 0.006);
    if (!target) {
      for (const voice of voices) stopVoiceSafe(voice, now + 0.022);
      recent.clear();
    }
  }

  function setLevel(value) {
    const num = Number(value);
    volume = clamp(Math.round(Number.isFinite(num) ? num : volume), 0, 100);
    if (volume > 0) muted = false;
    savePrefs();
    updateGain();
  }

  function setEnabled(on) {
    const nextOn = Boolean(on);
    muted = !nextOn;
    if (nextOn && volume === 0) volume = 78;
    savePrefs();
    updateGain();
  }

  function setTactile(on) {
    tactile = Boolean(on);
    savePrefs();
  }

  function settings() {
    return { volume, muted, tactile };
  }

  function isEnabled() {
    return !muted && volume > 0;
  }

  function decodeAudioBuffer(decoder, arrayBuffer) {
    return new Promise((resolve, reject) => {
      try {
        const p = decoder.decodeAudioData(
          arrayBuffer,
          (buf) => resolve(buf),
          (err) => reject(err)
        );
        if (p && typeof p.then === 'function') {
          p.then(resolve, reject);
        }
      } catch (err) {
        reject(err);
      }
    });
  }

  function ensureDecoding() {
    if (decoding) return decoding;
    const { mp3 } = getFoley();
    if (!AudioCtx || !mp3 || typeof host.atob !== 'function') {
      return Promise.resolve(false);
    }
    const decoder = OfflineCtx ? new OfflineCtx(1, 1, 44100) : (ctx || new AudioCtx({ latencyHint: 'interactive' }));
    if (!OfflineCtx && !ctx) ctx = decoder;
    try {
      const bin = host.atob(mp3);
      const len = bin.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
      decoding = decodeAudioBuffer(decoder, bytes.buffer).then((buffer) => {
        bank = buffer;
        return true;
      }, (err) => {
        console.error('无法解码梧桐院物理拟音采样', err);
        return false;
      });
    } catch (err) {
      console.error('无法解析梧桐院物理拟音数据', err);
      decoding = Promise.resolve(false);
    }
    return decoding;
  }

  function load(prefs) {
    const stored = readStoredPrefs();
    if (stored) applyPrefsObject(stored, false);
    if (prefs && typeof prefs === 'object') {
      applyPrefsObject(prefs, true);
    }
    updateGain();
    return ensureDecoding();
  }

  function unlock() {
    if (!AudioCtx) return;
    if (!ctx) {
      ctx = new AudioCtx({ latencyHint: 'interactive' });
      bus = ctx.createDynamicsCompressor();
      bus.threshold.value = -9;
      bus.knee.value = 5;
      bus.ratio.value = 7;
      bus.attack.value = 0.002;
      bus.release.value = 0.085;
      master = ctx.createGain();
      master.gain.value = gain();
      bus.connect(master).connect(ctx.destination);
    } else if (!bus || !master) {
      bus = ctx.createDynamicsCompressor();
      bus.threshold.value = -9;
      bus.knee.value = 5;
      bus.ratio.value = 7;
      bus.attack.value = 0.002;
      bus.release.value = 0.085;
      master = ctx.createGain();
      master.gain.value = gain();
      bus.connect(master).connect(ctx.destination);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      try {
        const res = ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch (_) {}
    }
    if (!decoding && !bank) ensureDecoding();
  }

  function allow(key, ms) {
    if (!gain() || !AudioCtx) return false;
    const now = nowMs();
    if (now - (recent.get(key) ?? -Infinity) < ms) return false;
    recent.set(key, now);
    unlock();
    return Boolean(ctx && bus);
  }

  function allocateVoiceSlot() {
    if (voices.size >= MAX_VOICES) {
      const oldest = voices.values().next().value;
      if (oldest) {
        voices.delete(oldest);
        stopVoiceSafe(oldest);
        try { oldest.disconnect(); } catch (_) {}
      }
    }
  }

  function track(source) {
    allocateVoiceSlot();
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      try { source.disconnect(); } catch (_) {}
    };
  }

  function connectWithPan(node, pan) {
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner();
      position.pan.value = clamp(pan, -0.55, 0.55);
      node.connect(position).connect(bus);
    } else {
      node.connect(bus);
    }
  }

  function play(name, level, rate = 1, delay = 0, pan = 0) {
    const { cues } = getFoley();
    const cue = cues && cues[name];
    if (!bank || !cue || !ctx || !bus || !gain()) return;
    const offset = clamp(cue[0], 0, Math.max(0, bank.duration - 0.01));
    const length = Math.max(0.01, Math.min(cue[1], bank.duration - offset));
    const source = ctx.createBufferSource();
    const fader = ctx.createGain();
    source.buffer = bank;
    source.playbackRate.value = clamp(rate, 0.25, 3.8);
    fader.gain.value = clamp(level, 0.001, 1.5);
    source.connect(fader);
    connectWithPan(fader, pan);
    track(source);
    source.start(ctx.currentTime + Math.max(0, delay), offset, length);
  }

  // 仅作为真实物理采样底层的短促木台/铁井盖/钟体余振（纯正弦温润共振，禁用刺耳方波/锯齿波）
  function ring(hz, level, decay, delay = 0, end = hz, pan = 0) {
    if (!ctx || !bus || !gain()) return;
    const t = ctx.currentTime + Math.max(0, delay);
    const dur = Math.max(0.018, decay);
    const f0 = clamp(hz, 24, 3600);
    const f1 = clamp(end, 24, 3600);
    const peak = clamp(level, 0.0002, 0.5);

    const osc = ctx.createOscillator();
    const fader = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.86);
    fader.gain.setValueAtTime(0.0001, t);
    fader.gain.exponentialRampToValueAtTime(peak, t + 0.004);
    fader.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(fader);
    connectWithPan(fader, pan);
    track(osc);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  /* ==================== 1. UI 纸感与木台交互类 ==================== */

  function tap() {
    if (!allow('uiTap', 45)) return;
    play('tick', 0.36, 0.88 * jitter(0.12));
    ring(460, 0.04, 0.05, 0, 260);
  }

  function p5Click() {
    tap();
  }

  function choose() {
    if (!allow('choose', 58)) return;
    play('snap', 0.46, 0.96 * jitter(0.14));
    play('slip', 0.15, 1.44, 0.005);
  }

  function page() {
    if (!allow('page', 95)) return;
    play(Math.random() > 0.5 ? 'deal' : 'turn', 0.35, 1.22 * jitter(0.08));
  }

  function stamp() {
    if (!allow('stamp', 180)) return;
    play('stamp', 0.62, 0.96 * jitter(0.04));
    ring(175, 0.15, 0.17, 0.02, 90);
  }

  function p5Stamp() {
    stamp();
  }

  /* ==================== 2. 井盖 2.5D 四手法真实物理碰撞类 ==================== */

  function slap(style, intensity = 1, x = 0) {
    if (!allow('slap', 75)) return;
    const strength = clamp(Number(intensity) || 1, 0.36, 1.36);
    const pan = clamp((Number(x) || 0) / 375, -0.5, 0.5);
    const speed = jitter(0.065) * (1.095 - strength * 0.09);
    const variant = Math.random() < 0.5;

    if (style === 'knuckle') {
      play('knock', 0.62 * strength, 0.81 * speed, 0, pan);
      play('lid', 0.39 * strength, 1.13 * speed, 0.012, pan);
      ring(330, 0.10 * strength, 0.19, 0.015, 286, pan);
    } else if (style === 'slice') {
      play('turn', 0.42, 1.45 * speed, 0, pan);
      play(variant ? 'flat' : 'snap', 0.65 * strength, 1.08 * speed, 0.042, pan);
      ring(255, 0.10 * strength, 0.12, 0.048, 115, pan);
    } else if (style === 'throw') {
      play('deal', 0.38, 1.65 * speed, 0, pan);
      play('pop', 0.66 * strength, 0.94 * speed, 0.084, pan);
      play('knock', 0.24 * strength, 0.72, 0.097, pan);
      ring(195, 0.16 * strength, 0.145, 0.09, 82, pan);
    } else {
      play(variant ? 'hit' : 'rap', 0.67 * strength, 0.87 * speed, 0, pan);
      play('lid', 0.29 * strength, 0.82 * speed, 0.008, pan);
      ring(212, 0.22 * strength, 0.18, 0.004, 82, pan);
    }
  }

  function flip(combo = 1, x = 0) {
    const i = clamp((Number(combo) || 1) - 1, 0, 5);
    if (!allow('flip' + i, 105)) return;
    const pan = clamp((Number(x) || 0) / 360, -0.5, 0.5);
    play(i % 2 ? 'turn' : 'slide', 0.42 - i * 0.03, 1.13 + i * 0.085, 0.068 + i * 0.048, pan);
    play('tick', 0.29, 0.85 + i * 0.11, 0.19 + i * 0.045, pan);
  }

  function clack(metal = false, vol = 0.6) {
    if (!allow(metal ? 'clackIron' : 'clackPaper', 75)) return;
    const v = clamp(Number(vol) || 0.6, 0.16, 0.85);
    play(metal ? 'knock' : 'tick', v * 0.62, (metal ? 0.75 : 1.05) * jitter(0.2));
    if (metal && v >= 0.7) {
      play('lid', v * 0.18, 1.06 * jitter(0.08), 0.012);
    }
  }

  function perfectHit() {
    if (!allow('perfect', 140)) return;
    play('snap', 0.36, 1.06 * jitter(0.06));
    play('pearl', 0.36, 0.95, 0.072);
    ring(880, 0.05, 0.28, 0.11, 868);
  }

  function comboUp(level = 1) {
    const lv = Math.max(1, Number(level) || 1);
    if (!allow('combo', 110)) return;
    const rate = 0.85 + Math.min(8, lv) * 0.09;
    play('pearl', 0.27 + Math.min(6, lv) * 0.015, rate, 0.12);
    if (lv >= 5) {
      play('pearl', 0.18, rate * 1.24, 0.175);
    }
  }

  function telegraphWarn() {
    if (!allow('warning', 240)) return;
    play('knock', 0.44, 0.64);
    play('knock', 0.34, 0.58, 0.13);
    ring(235, 0.11, 0.23, 0.03, 128);
  }

  function interrupt() {
    if (!allow('interrupt', 180)) return;
    play('snap', 0.48, 0.86, 0.03);
    play('glass', 0.36, 1.23, 0.095);
  }

  /* ==================== 3. 慢撕铝箔拆包与蒙尘揭印类 ==================== */

  function tearFoil(amount = 0.1) {
    const amt = Number(amount) || 0.1;
    if (amt >= 0.38) {
      if (allow('rip', 200)) play('rip', 0.68, jitter(0.09));
    } else if (allow('foil', 115)) {
      play('foil', clamp(0.26 + amt * 0.6, 0.26, 0.44), 1.33 * jitter(0.18));
    }
  }

  function rubCard(speed = 1) {
    const spd = Number(speed) || 1;
    if (allow('rub', 120)) {
      play('slip', clamp(spd * 0.22, 0.08, 0.29), 1.32 * jitter(0.14));
    }
  }

  function scratchPaint() {
    if (allow('scratch', 95)) {
      play('foil', 0.25, 1.80 * jitter(0.25));
    }
  }

  function pulseFake() {
    if (!allow('pulse', 340)) return;
    ring(132, 0.16, 0.21, 0, 88);
    ring(162, 0.108, 0.18, 0.155, 92);
  }

  function reveal(tier = 0) {
    if (!allow('reveal', 145)) return;
    const t = Number(tier) || 0;
    play('deal', 0.39, 1.29 * jitter(0.05));
    play('pop', 0.33, 1.17, 0.11);
    if (t >= 3) play('pearl', 0.31, 1.05, 0.15);
    if (t >= 5) {
      play('glass', 0.32, 1.16, 0.18);
      ring(650, 0.055, 0.42, 0.182, 664);
    }
  }

  /* ==================== 4. 《小丑牌》双排连跳 · 兵书升阶 · 真名觉醒 · 猎人时刻 ==================== */

  function bondStepPop(stepIdx = 0, isXMult = false) {
    if (!allow('bondPop', 24)) return;
    const idx = Math.max(0, Math.round(Number(stepIdx) || 0));
    const rate = BOND_SCALE[Math.min(BOND_SCALE.length - 1, idx)];
    const pan = clamp(-0.36 + idx * 0.085, -0.45, 0.45);

    if (!isXMult) {
      // 左加 / 同袍助阵：真实纸牌脆弹出列 + 玻璃弹珠五声音阶逐级升调
      play('deal', 0.34, 1.18 * jitter(0.05), 0, pan);
      play('pearl', 0.36, rate, 0.014, pan);
    } else {
      // 右乘 / 无双统帅与传世重器连乘：脆扣拍桌 + 水晶玻璃 + 高八度弹珠双层清越炸裂
      play('snap', 0.44, 0.96 * jitter(0.04), 0, pan);
      play('glass', 0.45, rate * 0.96, 0.012, pan);
      play('pearl', 0.32, rate * 1.25, 0.032, pan);
      vibrate(14);
    }
  }

  function relicPing(stepIdx = 0, isXMult = false) {
    bondStepPop(stepIdx, isXMult);
  }

  function scrollLevelUp(toLv = 2) {
    if (!allow('scrollLv', 260)) return;
    const lv = Math.max(2, Math.round(Number(toLv) || 2));
    const lift = 1 + Math.min(6, lv - 2) * 0.035;
    play('fan', 0.42, 1.28);
    play('turn', 0.36, 1.05, 0.07);
    const pearls = [
      { delay: 0.08, rate: 1.02 * lift, pan: -0.21 },
      { delay: 0.14, rate: 1.16 * lift, pan: -0.07 },
      { delay: 0.20, rate: 1.32 * lift, pan: 0.07 },
      { delay: 0.27, rate: 1.52 * lift, pan: 0.21 }
    ];
    for (let i = 0; i < pearls.length; i++) {
      const p = pearls[i];
      play('pearl', 0.33 + i * 0.02, p.rate, p.delay, p.pan);
    }
    play('stamp', 0.54, 0.98, 0.28);
    play('glass', 0.44, 1.18 * lift, 0.31);
    ring(182, 0.13, 0.26, 0.28, 96);
    vibrate(24);
  }

  function trueNameAwaken(grade = 'HR') {
    if (!allow('awaken', 300)) return;
    const isSSR = grade === 'SSR' || grade === 8;
    play('rip', 0.48, 1.06);
    play('fan', 0.42, 1.42, 0.05);
    play('stamp', 0.58, 0.94, 0.14);
    play('glass', 0.48, isSSR ? 1.04 : 1.14, 0.18);
    play('pearl', 0.38, 1.32, 0.24);
    if (isSSR) {
      play('pearl', 0.32, 1.58, 0.30);
    }
    ring(166, isSSR ? 0.16 : 0.12, 0.38, 0.14, 98);
    ring(785, 0.05, 0.52, 0.21, 780);
    vibrate(isSSR ? 36 : 26);
  }

  function awaken() {
    trueNameAwaken('HR');
  }

  function p5Awaken() {
    trueNameAwaken('HR');
  }

  function p5Slash() {
    if (!allow('p5Slash', 110)) return;
    play('fan', 0.38, 1.68);
    play('turn', 0.34, 1.52, 0.03);
    play('hit', 0.36, 0.92, 0.13);
  }

  function p5CutIn() {
    if (!allow('p5CutIn', 180)) return;
    play('snap', 0.52, 1.12);
    play('fan', 0.42, 1.48, 0.02);
    play('stamp', 0.62, 0.90, 0.14);
    ring(128, 0.18, 0.22, 0.14, 52);
  }

  function p5AllOut() {
    if (!allow('p5AllOut', 220)) return;
    play('fan', 0.46, 1.35);
    play('stamp', 0.66, 0.88, 0.08);
    play('glass', 0.48, 1.08, 0.14);
    play('pearl', 0.34, 1.36, 0.20);
    ring(146, 0.16, 0.26, 0.08, 68);
  }

  function p5Tick(pitch = 1) {
    if (!allow('p5Tick', 42)) return;
    const p = clamp(Number(pitch) || 1, 0.78, 1.45);
    play('tick', 0.22, 1.25 * p * jitter(0.1));
  }

  function hunterStart() {
    if (!allow('hunterStart', 240)) return;
    play('stamp', 0.58, 0.95);
    play('fan', 0.44, 1.45, 0.03);
    play('glass', 0.40, 1.22, 0.09);
    ring(156, 0.15, 0.22, 0.01, 68);
    vibrate(32);
  }

  function hunterBeat(beatIdx = 0) {
    if (!allow('hunterBeat', 68)) return;
    const b = Math.max(0, Math.round(Number(beatIdx) || 0));
    const accent = (b % 4) === 0;
    play(accent ? 'rap' : 'tick', accent ? 0.34 : 0.22, accent ? 0.84 : 1.18);
  }

  function hunterWarnTick(sec = 3) {
    if (!allow('hunterWarn', 135)) return;
    const s = clamp(Number(sec) || 3, 0, 3);
    play('knock', 0.42, 1.18 + (3 - Math.min(3, s)) * 0.12);
    play('pearl', 0.26, 1.45, 0.03);
  }

  function bankPot() {
    if (!allow('bankPot', 180)) return;
    play('glass', 0.50, 0.96);
    play('pearl', 0.36, 1.18, 0.07);
    play('pearl', 0.32, 1.38, 0.14);
  }

  function potShatter() {
    if (!allow('potShatter', 220)) return;
    play('glass', 0.58, 1.38);
    play('rip', 0.42, 1.15, 0.03);
    play('knock', 0.38, 0.72, 0.09);
  }

  function mapZoom() {
    if (!allow('mapZoom', 280)) return;
    play('fan', 0.26, 1.48);
    play('turn', 0.22, 0.96, 0.08);
  }

  /* ==================== 5. 触感震动与后台可见性控制 ==================== */

  function vibrate(ms = 18) {
    if (!tactile || hidden) return;
    const now = nowMs();
    if (now - lastVibration < 76) return;
    lastVibration = now;
    const raw = Array.isArray(ms) ? ms[0] : (Number(ms) || 18);
    const duration = clamp(Math.round(raw), 6, 42);
    if (host.GameDevice?.pulse) {
      host.GameDevice.pulse(duration);
    } else if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function' &&
      (!navigator.userActivation || navigator.userActivation.hasBeenActive)
    ) {
      try { navigator.vibrate(duration); } catch (_) {}
    }
  }

  function quiet(value) {
    hidden = Boolean(value);
    updateGain();
  }

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => quiet(document.hidden));
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    document.addEventListener('keydown', unlock, { capture: true });
  }

  host.V4SFX = {
    load,
    unlock,
    quiet,
    setLevel,
    setEnabled,
    setTactile,
    settings,
    isEnabled,
    vibrate,
    tap,
    choose,
    page,
    stamp,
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
    potShatter
  };
})(globalThis);
