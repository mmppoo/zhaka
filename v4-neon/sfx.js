/* 梧桐巷的声音。整组拟音在手势前解码，离线、网页和安卓共用。
 * 音量在单一总线上调节。真实碰撞按物体限频，给翻起和落地留出间隔。 */
(function (host) {
  'use strict';
  const { cues, mp3 } = host.YardFoley;
  const Audio = host.AudioContext || host.webkitAudioContext;
  let ctx, master, bus, bank, decoding, lastVibration = 0;
  let volume = 78, muted = false, tactile = true, hidden = false;
  const voices = new Set();
  const recent = new Map();
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const jitter = amount => 1 + (Math.random() - .5) * amount;
  const gain = () => muted || hidden ? 0 : Math.pow(volume / 100, 1.5);
  function updateGain() {
    if (!master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(gain(), now, .006);
    if (!gain()) {
      for (const voice of voices) voice.stop(now + .022);
      recent.clear();
    }
  }
  function setLevel(value) {
    volume = clamp(Math.round(value), 0, 100);
    muted = false;
    updateGain();
  }
  function setEnabled(on) {
    muted = !on;
    if (on && volume === 0) volume = 78;
    updateGain();
  }
  function setTactile(on) { tactile = Boolean(on); }
  function settings() { return { volume, muted, tactile }; }
  function load(prefs = {}) {
    if (Number.isFinite(prefs.volume)) volume = clamp(prefs.volume, 0, 100);
    muted = prefs.muted === true;
    tactile = prefs.tactile !== false;
    updateGain();
    if (!Audio || decoding) return decoding;
    // OfflineAudioContext only decodes the recording. The live context starts on a gesture.
    const Decoder = host.OfflineAudioContext || host.webkitOfflineAudioContext;
    const decoder = new Decoder(1, 1, 44100);
    const bytes = Uint8Array.from(atob(mp3), c => c.charCodeAt(0));
    decoding = decoder.decodeAudioData(bytes.buffer).then(buffer => {
      bank = buffer;
      return true;
    }, err => {
      console.error('无法解码纸卡拟音', err);
      return false;
    });
    return decoding;
  }
  function unlock() {
    if (!Audio) return;
    if (!ctx) {
      ctx = new Audio({ latencyHint: 'interactive' });
      bus = ctx.createDynamicsCompressor();
      bus.threshold.value = -9;
      bus.knee.value = 5;
      bus.ratio.value = 7;
      bus.attack.value = .002;
      bus.release.value = .085;
      master = ctx.createGain();
      master.gain.value = gain();
      bus.connect(master).connect(ctx.destination);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume();
  }
  function allow(key, ms) {
    if (!gain() || !Audio) return false;
    const now = performance.now();
    if (now - (recent.get(key) ?? -Infinity) < ms) return false;
    recent.set(key, now);
    unlock();
    return true;
  }
  function track(source) {
    voices.add(source);
    source.onended = () => { voices.delete(source); source.disconnect(); };
  }
  function play(name, level, rate = 1, delay = 0, pan = 0) {
    if (!bank || !gain() || voices.size >= 22) return;
    const [offset, length] = cues[name];
    const source = ctx.createBufferSource(), fader = ctx.createGain();
    source.buffer = bank;
    source.playbackRate.value = rate;
    fader.gain.value = level;
    source.connect(fader);
    if (pan && ctx.createStereoPanner) {
      const position = ctx.createStereoPanner();
      position.pan.value = clamp(pan, -.55, .55);
      fader.connect(position).connect(bus);
    } else fader.connect(bus);
    track(source);
    source.start(ctx.currentTime + delay, offset, length);
  }
  // A short decaying resonance under the recorded material, audible on phone speakers.
  function ring(hz, level, decay, delay = 0, end = hz) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), fader = ctx.createGain();
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + decay * .86);
    fader.gain.setValueAtTime(.0001, t);
    fader.gain.exponentialRampToValueAtTime(level, t + .004);
    fader.gain.exponentialRampToValueAtTime(.0001, t + decay);
    osc.connect(fader).connect(bus);
    track(osc);
    osc.start(t);
    osc.stop(t + decay + .01);
  }
  function tap() {
    if (!allow('ui', 48)) return;
    play('tick', .36, .88 * jitter(.12));
    ring(480, .045, .055, 0, 265);
  }
  function choose() {
    if (!allow('paper', 66)) return;
    play('snap', .45, .96 * jitter(.15));
    play('slip', .14, 1.46, .004);
  }
  function page() {
    if (!allow('page', 145)) return;
    play(Math.random() > .5 ? 'deal' : 'turn', .34, 1.23);
  }
  function stamp() {
    if (!allow('stamp', 210)) return;
    play('stamp', .58, .97);
    ring(180, .16, .175, .023, 93);
  }
  function slap(style, intensity = 1, x = 0) {
    if (!allow('slap', 85)) return;
    const strength = clamp(intensity, .36, 1.36);
    const pan = x / 375, speed = jitter(.065) * (1.095 - strength * .09);
    const variant = Math.random() < .5;
    if (style === 'knuckle') {
      play('knock', .62 * strength, .81 * speed, 0, pan);
      play('lid', .39 * strength, 1.13 * speed, .012, pan);
      ring(330, .1 * strength, .19, .015, 286);
    } else if (style === 'slice') {
      play('turn', .42, 1.45 * speed, 0, pan);
      play(variant ? 'flat' : 'snap', .65 * strength, 1.08 * speed, .042, pan);
      ring(255, .1 * strength, .12, .048, 115);
    } else if (style === 'throw') {
      play('deal', .38, 1.65 * speed, 0, pan);
      play('pop', .66 * strength, .94 * speed, .084, pan);
      play('knock', .24 * strength, .72, .097, pan);
      ring(195, .16 * strength, .145, .09, 82);
    } else {
      play(variant ? 'hit' : 'rap', .67 * strength, .87 * speed, 0, pan);
      play('lid', .29 * strength, .82 * speed, .008, pan);
      ring(212, .22 * strength, .18, .004, 82);
    }
  }
  function flip(combo = 1, x = 0) {
    const i = clamp(combo - 1, 0, 4);
    if (!allow('flip' + i, 120)) return;
    play(i % 2 ? 'turn' : 'slide', .42 - i * .035, 1.13 + i * .085, .075 + i * .054, x / 360);
    play('tick', .29, .85 + i * .11, .204 + i * .05, x / 360);
  }
  function clack(metal = false, vol = .6) {
    if (!allow(metal ? 'iron' : 'paper', 84)) return;
    play(metal ? 'knock' : 'tick', clamp(vol, .16, .83) * .62, (metal ? .75 : 1.05) * jitter(.2));
  }
  function tearFoil(amount) {
    if (amount >= .4) {
      if (allow('rip', 225)) play('rip', .69, jitter(.09));
    } else if (allow('foil', 124)) play('foil', .32, 1.33 * jitter(.18));
  }
  function rubCard(speed) {
    if (allow('rub', 132)) play('slip', clamp(speed * .22, .08, .28), 1.32 * jitter(.14));
  }
  function scratchPaint() {
    if (allow('scratch', 105)) play('foil', .24, 1.8 * jitter(.26));
  }
  function pulseFake() {
    if (!allow('pulse', 370)) return;
    ring(132, .16, .21, 0, 88);
    ring(162, .105, .18, .155, 92);
  }
  function perfectHit() {
    if (!allow('perfect', 160)) return;
    play('pearl', .33, .92, .092);
    ring(875, .058, .31, .127, 865);
  }
  function comboUp(level) {
    if (allow('combo', 210)) play('pearl', .23, .83 + Math.min(5, level) * .108, .255);
  }
  function telegraphWarn() {
    if (!allow('warning', 260)) return;
    play('knock', .42, .64);
    ring(245, .115, .24, .035, 131);
  }
  function interrupt() {
    if (!allow('break', 220)) return;
    play('snap', .46, .84, .065);
    play('glass', .33, 1.23, .124);
  }
  function bankPot() {
    if (allow('cash', 285)) play('glass', .5, .94);
  }
  function mapZoom() {
    if (allow('paper', 380)) play('fan', .21, 1.56);
  }
  function reveal(tier = 0) {
    if (!allow('reveal', 170)) return;
    play('deal', .39, 1.29);
    play('pop', .32, 1.17, .115);
    if (tier >= 3) play('pearl', .3, 1.04, .155);
    if (tier >= 5) ring(650, .064, .45, .182, 664);
  }
  function awaken() {
    if (!allow('awaken', 460)) return;
    play('fan', .35, 1.49);
    play('glass', .43, 1.12, .18);
    ring(165, .11, .39, .09, 103);
    ring(785, .055, .59, .22, 782);
  }
  function vibrate(ms) {
    if (!tactile || hidden || performance.now() - lastVibration < 76) return;
    lastVibration = performance.now();
    const duration = Math.min(42, Array.isArray(ms) ? ms[0] : ms);
    if (host.GameDevice?.pulse) host.GameDevice.pulse(duration);
    else if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(duration);
  }
  function quiet(value) { hidden = value; updateGain(); }
  document.addEventListener('visibilitychange', () => quiet(document.hidden));
  document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
  document.addEventListener('keydown', unlock, { capture: true });
  host.V4SFX = {
    load, unlock, quiet, setLevel, setEnabled, setTactile, settings,
    isEnabled: () => !muted && volume > 0,
    tap, choose, page, stamp, slap, flip, clack, tearFoil, rubCard, pulseFake, scratchPaint,
    reveal, awaken, perfectHit, comboUp, telegraphWarn, interrupt, bankPot, mapZoom, vibrate
  };
})(globalThis);
