/* 《这卡我炸定了》v8.0.0 · 万古真名 · 梧桐拟音 · 全链路总控引擎
 * 核心架构：
 * 1. 《小丑牌》式 5 卡上阵席 × 五大阵营/四大定位双维羁绊 × 顶栏实时牌型跳灯面板 & 「羁绊牌型与兵书等级一览表」
 * 2. 灵魂结算演出：每拍结算「Step1 牌型亮灯 ➔ Step2 底栏 5 兄弟挨个弹跳助阵 ➔ Step3 顶栏 5 信物挨个弹跳连乘 ➔ 红蓝合体砸扣大血条」
 * 3. P5 质感「声音与触感调音抽屉」+ 1:1 真实物理拟音精细挂接（tap / choose / page / stamp / slap / bondStepPop）
 * 4. 全 18 张华夏蒙尘真灵真名觉醒撕假标演出 & 四幕 12 战烟火旅程 & 4-3「万古真名 · 荣归梧桐院」大结局终章
 */
(function () {
  'use strict';

  const VERSION = '8.0.0';
  const SFX = window.V4SFX;
  const Cine = window.V4Cine;
  const Cards = window.V4Cards;
  const Phys = window.V4Physics;
  const Packs = window.V4Packs;
  const World = window.V4World;
  const Story = window.V4Story;
  const MapRendererCtor = window.V4MapRenderer;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  let state = null;
  let sim = null;
  let mapRenderer = null;
  let packExp = null;
  let peelRitual = null;
  let dragAim = null;
  let hunterPointer = null;
  let toastTimer = null;
  let toastAt = 0;
  let booted = false;
  let lastVictoryReport = null;
  let activeVictoryCounters = [];
  let tallyPopTimers = [];
  let soundTestTimers = [];
  let scrollBannerTimer = null;
  let lastBondSignature = '';

  const ui = {
    view: 'home',
    returnFromAlbum: 'map',
    returnFromShop: 'map',
    shopMode: 'browse', // 'browse' | 'tear' | 'tear_done'
    activePackId: 'pack2_yard',
    specialPackFlow: null, // null | 'opening_coop' | 'gift_curio' | 'destiny_ssr'
    specialPackCallback: null,
    lastPackCards: [],
    lastUnawakenedIds: [],
    albumFilter: 'all',
    albumSwapSlot: -1, // 卡册底栏 5 上阵席一键换阵目标槽 (-1 表示未激活快捷换槽)
    selectedTrayIdx: -1,
    zoomMode: 'act1'
  };

  // 单局战斗实时运行态
  const battle = {
    nodeId: 'n1_aman',
    isRisky: false,
    config: null,
    bossMaxHp: 260,
    bossHp: 260,
    dealtDamage: 0,
    shotsMax: 5,
    shotsUsed: 0,
    shotsLeft: 5,
    combo: 0,
    qi: 0,
    style: 'cup',
    flipsTotal: 0,
    interruptsTotal: 0,
    maxShotDmg: 0,
    sweetHits: 0,
    maxSingleFlip: 0,
    hunterUsed: false,
    hunterRotSlot: -1,
    bonusPotMao: 0,
    cardContributions: {},
    tutorialStep: 0, // 0=关闭 | 1=下半屏翘边灌风&兽群连跳 | 2=真名觉醒诸葛亮 | 3=满6格10秒猎人5卡轮转
    zhugeAwakenedInTut: false,
    tallyAnimating: false,
    buzzerActive: false,
    buzzerTimer: null,
    cutsceneActive: false,
    ended: false
  };

  const PACK_ART_FALLBACK = {
    pack1_coop: 'assets/pack-v5-basic.webp',
    pack2_yard: 'assets/pack-v5-basic.webp',
    pack3_street: 'assets/pack-v5-foil.webp',
    pack4_curio: 'assets/pack-v5-foil.webp',
    pack5_prov: 'assets/pack-v5-mecha.webp',
    pack6_destiny: 'assets/pack-v6-destiny.webp'
  };

  /* ==================== 通用格式化与安全 DOM 辅助 ==================== */
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatMoney(mao) {
    return World.formatMoney(mao);
  }

  function formatNum(n) {
    return World.formatBigNumber(n);
  }

  function playTapSound() {
    if (SFX?.tap) SFX.tap();
    else if (SFX?.p5Click) SFX.p5Click();
    else if (SFX?.clack) SFX.clack(false, 0.35);
  }

  function playP5Click() {
    playTapSound();
  }

  function playChooseSound() {
    if (SFX?.choose) SFX.choose();
    else playP5Click();
  }

  function playPageSound() {
    if (SFX?.page) SFX.page();
    else playP5Click();
  }

  function playStampSound() {
    if (SFX?.stamp) SFX.stamp();
    else if (SFX?.awaken) SFX.awaken();
  }

  function ransomHtml(text, accentIdx) {
    if (Cine?.toRansomHTML) return Cine.toRansomHTML(text, accentIdx);
    return escapeHtml(text);
  }

  function rivalPortraitUrl(idx) {
    if (Story?.getRivalPortrait) return Story.getRivalPortrait(idx);
    if (World?.getRivalPortrait) return World.getRivalPortrait(idx);
    const n = Number(idx);
    const safe = Number.isFinite(n) ? clamp(Math.floor(n), 0, 9) : 0;
    return `assets/rivals/r${safe}.webp`;
  }

  function renderPortraitHtml(idx, extraCls = '') {
    const src = rivalPortraitUrl(idx);
    return `<span class="portrait ${extraCls}"><img src="${escapeHtml(src)}" alt=""></span>`;
  }

  function renderRelicBadgeHtml(relic, sizePx = 30) {
    if (relic?.artSrc || relic?.id === 'j11_yuxi') {
      const art = relic?.artSrc || 'assets/relic-yuxi.webp';
      return `<span class="relic-svg-badge" style="--relic-c:${escapeHtml(relic?.color || '#FFD43B')};width:${sizePx}px;height:${sizePx}px;overflow:hidden"><img src="${escapeHtml(art)}" alt="" style="width:112%;height:112%;object-fit:cover;transform:skewX(8deg)"></span>`;
    }
    const isX = relic?.kind === 'xmult';
    const col = relic?.color || (isX ? '#FFD43B' : '#3CE8D5');
    const sym = isX ? '#relic-xmult' : '#relic-add';
    const fs = Math.max(13, Math.round(sizePx * 0.54));
    return `<span class="relic-svg-badge" style="--relic-c:${escapeHtml(col)};width:${sizePx}px;height:${sizePx}px;font-size:${fs}px"><svg><use href="${sym}"></use></svg></span>`;
  }

  function gradeCssClass(grade) {
    if (grade === 'S+') return 'grade-Splus';
    if (grade === 'S') return 'grade-S';
    if (grade === 'A') return 'grade-A';
    return 'grade-B';
  }

  function trophyGradeCssClass(grade) {
    if (grade === 'S+') return 'g-Splus';
    if (grade === 'S') return 'g-S';
    if (grade === 'A') return 'g-A';
    return 'g-B';
  }

  function clearToast() {
    clearTimeout(toastTimer);
    const el = $('toast');
    if (el) el.classList.remove('show');
  }

  function toast(msg, ms = 2300) {
    clearTimeout(toastTimer);
    toastAt = Date.now();
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function resolvePackDef(packId) {
    return Packs?.PACK_MAP?.[packId] || World.getPackById(packId) || Packs?.PACK_TYPES?.[0];
  }

  function getEntry(cardId) {
    return World.getCollectionEntry(state, cardId);
  }

  function isEntryAwakened(cardId, entryOverride) {
    const def = Cards.CARD_MAP[cardId];
    if (!def || !(def.isDisguisedCard || def.isFake)) return true;
    const entry = entryOverride || getEntry(cardId);
    return Boolean(entry && (entry.awakened || (entry.peelStage || 0) >= 1));
  }

  function getCardFactionRoleMeta(def, awakened) {
    if (!def) {
      return {
        isUnawakened: false,
        facId: 'none',
        facShort: '散',
        facName: '散卡',
        facColor: '#8C92A4',
        roleId: 'none',
        roleShort: '散',
        roleName: '散卡',
        isWild: false,
        assistDesc: ''
      };
    }
    const disguised = Boolean(def.isDisguisedCard || def.isFake);
    if (disguised && !awakened) {
      return {
        isUnawakened: true,
        facId: 'none',
        facShort: '真名!',
        facName: '蒙尘古画',
        facColor: '#FFD43B',
        roleId: 'none',
        roleShort: '秘',
        roleName: '待唤真名',
        isWild: false,
        assistDesc: '唤出真名激活华夏阵营羁绊与在席助阵!'
      };
    }
    const facId = def.faction || (def.isRelicWild ? 'wild_relic' : String(def.id || '').startsWith('b') ? 'beast' : 'none');
    const facMeta = facId === 'wild_relic'
      ? { id: 'wild_relic', name: '仙家百搭', short: '百搭', color: '#32E6C5' }
      : World.getFactionMeta(facId);
    const roleMeta = World.getRoleMeta(def.role);
    const assistDesc = def.assistDesc || def.benchAssist?.desc || def.benchAssist?.label || '';
    return {
      isUnawakened: false,
      facId,
      facShort: def.isWildFaction ? '真神' : def.isRelicWild ? '百搭' : (facMeta.short || '散'),
      facName: facMeta.name || '散卡',
      facColor: facMeta.color || '#FFD43B',
      roleId: def.role || 'none',
      roleShort: roleMeta.short || '战',
      roleName: roleMeta.name || '',
      isWild: Boolean(def.isWildFaction || def.isRelicWild),
      assistDesc
    };
  }

  function getCardDisplay(cardId, entryOverride) {
    const def = Cards.CARD_MAP[cardId] || Cards.CARDS[0];
    const entry = entryOverride || getEntry(cardId);
    const awakened = isEntryAwakened(def.id, entry);
    const stage = awakened ? 1 : 0;
    const info = Cards.displayInfo(def, {
      awakened,
      peelStage: stage,
      modId: entry?.modId || null,
      scars: entry?.scars || null
    });
    const stats = Cards.getCardStats(def, {
      awakened,
      peelStage: stage,
      modId: entry?.modId || null
    });
    const facRole = getCardFactionRoleMeta(def, awakened);
    return { def, entry, awakened, stage, info, stats, facRole };
  }

  function paintCardToCanvas(canvas, cardId, entryOverride) {
    if (!canvas) return;
    const { def, entry, awakened, stage } = getCardDisplay(cardId, entryOverride);
    Cards.paintPreview(canvas, def, {
      awakened,
      peelStage: stage,
      stars: 1,
      modId: entry?.modId || null,
      scars: entry?.scars || null
    });
  }

  function hasPlayProgress() {
    if (!state) return false;
    return Boolean(
      state.openingDone ||
      (state.clearedNodes && state.clearedNodes.length > 0) ||
      (state.collection && state.collection.length > 0) ||
      (state.purchasedPacks && state.purchasedPacks.length > 0)
    );
  }

  function ensureStarterHand() {
    if (!state) return;
    if (!Array.isArray(state.handIds)) state.handIds = [];
    const ownedSet = new Set((state.collection || []).map((e) => e.cardId));
    state.handIds = state.handIds.filter((id) => ownedSet.has(id));
    for (const e of state.collection || []) {
      if (state.handIds.length >= World.HAND_SIZE) break;
      if (!state.handIds.includes(e.cardId)) state.handIds.push(e.cardId);
    }
    state.activeSlot = clamp(state.activeSlot || 0, 0, Math.max(0, state.handIds.length - 1));
  }

  function getHandStrikers() {
    ensureStarterHand();
    return state.handIds.slice(0, World.HAND_SIZE).map((cid, slotIdx) => {
      const entry = getEntry(cid) || { cardId: cid, awakened: !World.isCardDisguised(cid), peelStage: 0, modId: null, scars: null };
      const def = Cards.CARD_MAP[cid] || Cards.CARDS[0];
      const awakened = isEntryAwakened(cid, entry);
      return {
        slotIdx,
        cardId: def.id,
        id: def.id,
        def,
        awakened,
        peelStage: awakened ? 1 : 0,
        stars: 1,
        modId: entry.modId || null,
        scars: entry.scars || null,
        entry
      };
    });
  }

  function getActiveStriker() {
    const hand = getHandStrikers();
    return hand[state.activeSlot] || hand[0] || {
      slotIdx: 0,
      cardId: 'b01_sparrow',
      id: 'b01_sparrow',
      def: Cards.CARD_MAP.b01_sparrow || Cards.CARDS[0],
      awakened: true,
      peelStage: 0,
      stars: 1,
      modId: null,
      entry: null
    };
  }

  function getRemainTargets() {
    if (!sim) return [];
    return sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
  }

  function isComebackActive() {
    if (battle.ended || sim?.isHunterActive?.()) return false;
    const hpRatio = battle.bossMaxHp > 0 ? (battle.bossHp / battle.bossMaxHp) : 0;
    return battle.shotsLeft === 1 && hpRatio > 0.35;
  }

  function hasExtendedHunterRelic() {
    return (state?.relics || []).some((id) => id === 'j12_jiuzhou' || id === 'j12_stopwatch');
  }

  function getShotOpts() {
    const st = getActiveStriker();
    const handStrikers = getHandStrikers();
    const handDefs = handStrikers.map((h) => h.def);
    const lineupEntries = World.buildLineupEntries(state);
    const bondLevels = World.sanitizeBondLevels(state?.bondLevels);
    return {
      combo: battle.combo,
      hunterActive: Boolean(sim?.isHunterActive?.()),
      orderedRelics: (state.relics || []).slice(),
      relics: (state.relics || []).slice(),
      cardMod: st.modId || null,
      activeSlot: state.activeSlot || 0,
      lineupEntries,
      bondLevels,
      activeHandDefs: handDefs,
      comeback: isComebackActive(),
      isRisky: battle.isRisky,
      shotsUsed: battle.shotsUsed,
      shotsLeft: battle.shotsLeft,
      potMao: (state.pot?.mao || 0) + battle.bonusPotMao,
      tools: state.tools || {}
    };
  }

  /* ==================== 自适应舞台与极限短屏 390×660 零遮挡计算 ==================== */
  function resizeStage() {
    const safe = $('safe');
    const w = safe.clientWidth || 390;
    const h = safe.clientHeight || 844;
    const scale = Math.min(w / 390, h / 660);
    const H = Math.min(920, h / scale);
    const isShort = H < 720;
    // 短屏顶栏 97px、底栏 115px，井盖圆盘完美落于净空正中；长屏井盖微偏上留出下半屏舒适拉线区
    const cy = isShort
      ? Math.round((98 + (H - 115)) * 0.5) + 2
      : Math.round(H * 0.468);
    window.V4Size = { scale, H, cy };
    const st = $('stage');
    st.style.setProperty('--unit', String(scale));
    st.style.setProperty('--H', `${H}px`);
    st.style.setProperty('--cy', `${cy}px`);
    st.classList.toggle('short', isShort);
    if (sim) sim.resize();
    if (mapRenderer) mapRenderer.resize();
    if (packExp) packExp.resize();
    if (peelRitual) peelRitual.resize();
    if (Cine?.resize) Cine.resize();
  }

  /* ==================== P5 声音与触感调音抽屉 & 音效按钮同步 ==================== */
  function clearSoundTestTimers() {
    while (soundTestTimers.length) {
      clearTimeout(soundTestTimers.pop());
    }
  }

  function getAudioPrefsSafe() {
    const raw = (typeof SFX?.settings === 'function' ? SFX.settings() : null) || state?.sound || {};
    const enabled = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : !raw.muted;
    const volume = Number.isFinite(Number(raw.volume))
      ? clamp(Math.round(Number(raw.volume)), 0, 100)
      : (enabled ? 85 : 0);
    const muted = raw.muted !== undefined ? Boolean(raw.muted) : !enabled;
    const tactile = raw.tactile !== undefined ? Boolean(raw.tactile) : true;
    return { volume, muted, tactile, enabled };
  }

  function syncAudioButtons() {
    const on = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : true;
    const href = on ? '#sound' : '#sound-off';
    for (const id of ['homeAudioBtn', 'mapAudioBtn']) {
      const btn = $(id);
      if (!btn) continue;
      btn.innerHTML = `<svg><use href="${href}"></use></svg>`;
      btn.setAttribute('aria-label', on ? '声音与触感设置' : '声音与触感设置（已静音）');
      btn.classList.toggle('is-muted', !on);
    }
  }

  function openSoundSettingsOverlay() {
    clearToast();
    clearSoundTestTimers();
    playTapSound();
    const initPrefs = getAudioPrefsSafe();

    $('overlay').innerHTML = `<div class="layer" id="soundSettingsLayer">
      <section class="panel sound-options" aria-label="声音与触感设置">
        <h1>声音与触感</h1>
        <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
        <p class="sound-sub">梧桐老院实录纸卡、铸铁井盖与玻璃弹珠物理拟音</p>

        <div class="sound-vol-card">
          <label for="fxLevel">
            <span>拟音总音量</span>
            <b id="fxReadout">${initPrefs.volume}%</b>
          </label>
          <input id="fxLevel" type="range" min="0" max="100" value="${initPrefs.volume}" style="--vol-pct:${initPrefs.volume}%">
        </div>

        <div class="sound-row">
          <button type="button" id="muteAudio" aria-pressed="${String(initPrefs.enabled)}">${initPrefs.enabled ? '音效已开' : '已静音'}</button>
          <button type="button" id="togglePulse" aria-pressed="${String(initPrefs.tactile)}">${initPrefs.tactile ? '触感震动已开' : '触感震动已关'}</button>
        </div>

        <button type="button" class="simple-btn sun wide sound-test-btn" id="soundTest">
          <svg><use href="#sound"></use></svg>
          <span>试听：井盖拍卡 &amp; 弹珠连跳</span>
        </button>
      </section>
    </div>`;

    const persistSoundPrefs = () => {
      if (state) {
        state.sound = getAudioPrefsSafe();
        World.saveState(state);
      }
    };

    const refresh = () => {
      const prefs = getAudioPrefsSafe();
      const on = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : (!prefs.muted && prefs.volume > 0);
      const readoutEl = $('fxReadout');
      const sliderEl = $('fxLevel');
      const muteEl = $('muteAudio');
      const pulseEl = $('togglePulse');
      const testEl = $('soundTest');

      if (readoutEl) readoutEl.textContent = `${prefs.volume}%`;
      if (sliderEl) {
        sliderEl.value = String(prefs.volume);
        sliderEl.style.setProperty('--vol-pct', `${prefs.volume}%`);
      }
      if (muteEl) {
        muteEl.textContent = on ? '音效已开' : '已静音';
        muteEl.setAttribute('aria-pressed', String(on));
      }
      if (pulseEl) {
        pulseEl.textContent = prefs.tactile ? '触感震动已开' : '触感震动已关';
        pulseEl.setAttribute('aria-pressed', String(Boolean(prefs.tactile)));
      }
      if (testEl) {
        testEl.disabled = !on;
      }
      syncAudioButtons();
    };

    $('fxLevel').addEventListener('input', (e) => {
      const val = clamp(Math.round(Number(e.target.value) || 0), 0, 100);
      if (val > 0 && getAudioPrefsSafe().muted) {
        SFX?.setEnabled?.(true);
      }
      SFX?.setLevel?.(val);
      refresh();
    });

    $('fxLevel').addEventListener('change', () => {
      persistSoundPrefs();
      SFX?.tap?.();
    });

    $('muteAudio').addEventListener('click', () => {
      const curOn = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : true;
      const nextOn = !curOn;
      if (nextOn && getAudioPrefsSafe().volume <= 0) {
        SFX?.setLevel?.(80);
      }
      SFX?.setEnabled?.(nextOn);
      refresh();
      persistSoundPrefs();
      if (nextOn) playTapSound();
    });

    $('togglePulse').addEventListener('click', () => {
      const prefs = getAudioPrefsSafe();
      const nextTactile = !prefs.tactile;
      SFX?.setTactile?.(nextTactile);
      refresh();
      persistSoundPrefs();
      playTapSound();
      if (nextTactile) SFX?.vibrate?.(22);
    });

    $('soundTest').addEventListener('click', () => {
      clearSoundTestTimers();
      SFX?.unlock?.();
      const btn = $('soundTest');
      if (btn) {
        btn.classList.remove('is-testing');
        void btn.offsetWidth;
        btn.classList.add('is-testing');
      }
      SFX?.slap?.('cup', 1.15, -35);
      soundTestTimers.push(setTimeout(() => SFX?.flip?.(1, 15), 140));
      soundTestTimers.push(setTimeout(() => SFX?.bondStepPop?.(1, false), 270));
      soundTestTimers.push(setTimeout(() => SFX?.bondStepPop?.(3, false), 355));
      soundTestTimers.push(setTimeout(() => SFX?.bondStepPop?.(5, true), 445));
      soundTestTimers.push(setTimeout(() => btn?.classList.remove('is-testing'), 600));
    });

    $('ovClose').addEventListener('click', () => {
      clearSoundTestTimers();
      persistSoundPrefs();
      playTapSound();
      closeOverlay();
    });

    refresh();
  }

  /* ==================== 「兵书策论」行星牌式中央升级仪式特效横幅 ==================== */
  function clearScrollBanner() {
    clearTimeout(scrollBannerTimer);
    const hostEl = $('scrollBannerHost');
    if (hostEl) hostEl.innerHTML = '';
  }

  function playScrollUpgradeBanner(scrollRes) {
    if (!scrollRes || !scrollRes.ok) return;
    if (SFX?.scrollLevelUp) {
      SFX.scrollLevelUp(scrollRes.toLv || 2);
    } else {
      SFX?.awaken?.();
    }

    const hostEl = $('scrollBannerHost');
    if (!hostEl) {
      toast(scrollRes.bannerText, 2800);
      return;
    }

    clearTimeout(scrollBannerTimer);
    hostEl.innerHTML = '';

    const banner = document.createElement('div');
    banner.className = 'scroll-planet-banner';
    banner.style.setProperty('--sc-c', scrollRes.color || '#FFD43B');
    const multTxt = Number(scrollRes.addMult || 2.8).toFixed(1);
    banner.innerHTML = `
      <div class="spb-art"><img src="assets/scroll-war.webp" alt=""></div>
      <div class="spb-body">
        <div class="spb-kicker"><em>兵书策论生效!</em><span>永久升阶 · 不占槽位</span></div>
        <div class="spb-main">${escapeHtml(scrollRes.scrollName)}！【${escapeHtml(scrollRes.targetLabel)}】<b>Lv.${scrollRes.fromLv} ➔ Lv.${scrollRes.toLv}！</b></div>
        <div class="spb-gain">起手永久 +${scrollRes.addChips}底分 · +${multTxt}倍率</div>
      </div>
    `;
    hostEl.appendChild(banner);

    const dismiss = () => {
      clearTimeout(scrollBannerTimer);
      banner.classList.add('fade-away');
      setTimeout(() => {
        if (banner.parentNode === hostEl) banner.remove();
      }, 280);
    };
    banner.addEventListener('click', dismiss);
    scrollBannerTimer = setTimeout(dismiss, 2250);

    // 同步触发顶栏/卡册羁绊徽章弹簧闪光！
    syncBondBadgeUI(null, { forceFlash: true });
    if (ui.view === 'battle') {
      updateBalatroFormulaBar(null);
      spawnCrowdCheer('scroll_up');
    }
  }

  /* ==================== 顶栏《小丑牌》羁绊牌型跳灯面板同步 & 一览表弹窗 ==================== */
  function getBondPrimaryColor(bondInfo) {
    if (!bondInfo) return '#8C92A4';
    if (bondInfo.primaryFaction && bondInfo.primaryFaction !== 'none') {
      return World.getFactionMeta(bondInfo.primaryFaction)?.color || '#FFD43B';
    }
    if (bondInfo.activeRole) {
      return World.getRoleMeta(bondInfo.activeRole)?.color || '#3CE8D5';
    }
    return '#8C92A4';
  }

  function triggerElementFlash(el, cls = 'bond-flash') {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 440);
  }

  function syncBondBadgeUI(bondOverride = null, opts = {}) {
    if (!state) return null;
    const bondInfo = bondOverride || World.evaluateCurrentBonds(state);
    const bondCol = getBondPrimaryColor(bondInfo);
    const hasBond = (bondInfo.primaryCount >= 2 && bondInfo.primaryFaction !== 'none') || (bondInfo.activeRoleCount >= 2 && Boolean(bondInfo.activeRole));
    const sig = `${bondInfo.handTypeTitle}|${bondInfo.primaryLevel}|${bondInfo.bondBaseChips}|${bondInfo.bondBaseMult}`;
    const changed = Boolean(lastBondSignature && lastBondSignature !== sig);
    lastBondSignature = sig;

    // 1. 战斗顶栏羁绊徽章与胶囊
    const row = $('balatroRow');
    const badgeBtn = $('bondBadgeBtn');
    if (row) row.style.setProperty('--bond-c', bondCol);
    if (badgeBtn) {
      badgeBtn.style.setProperty('--bond-c', bondCol);
      $('bondTitleText').textContent = bondInfo.handTypeTitle || '散兵游勇 · 无羁绊';
      $('bondLevelPill').textContent = hasBond ? `Lv.${bondInfo.primaryLevel || 1}` : '散阵';
    }
    const capsEl = $('bondCapsules');
    if (capsEl) {
      const badges = Array.isArray(bondInfo.activeBadges) ? bondInfo.activeBadges.slice(0, 3) : [];
      capsEl.innerHTML = badges.length
        ? badges.map((b) => `<span class="bond-cap" style="--cap-c:${escapeHtml(b.color || bondCol)}" title="${escapeHtml(b.desc || b.label)}">${escapeHtml(b.shortLabel || b.label)}</span>`).join('')
        : '<span class="bond-cap" style="--cap-c:#5a5a6e">凑2同阵营激活</span>';
    }

    // 2. 卡册底栏实时羁绊条
    const albBtn = $('albumBondPreviewBtn');
    if (albBtn) {
      albBtn.style.setProperty('--bond-c', bondCol);
      $('albumBondTitle').textContent = hasBond
        ? `${bondInfo.handTypeTitle} Lv.${bondInfo.primaryLevel || 1}`
        : '暂未凑成阵营羁绊（凑≥2同阵营激活）';
      $('albumBondStats').textContent = hasBond
        ? `+${bondInfo.bondBaseChips || 0}底 · +${Number(bondInfo.bondBaseMult || 0).toFixed(1)}倍`
        : '+0底 · +0倍';
    }

    if ((changed && opts.flashOnChange !== false) || opts.forceFlash) {
      triggerElementFlash(badgeBtn, 'bond-flash');
      triggerElementFlash(albBtn, 'bond-flash');
      bumpFormulaNode('bChips');
      bumpFormulaNode('bAddMult');
    }
    return bondInfo;
  }

  function openBondCodexOverlay() {
    clearToast();
    playPageSound();
    const bondInfo = World.evaluateCurrentBonds(state);
    const levels = World.sanitizeBondLevels(state?.bondLevels);
    const bondCol = getBondPrimaryColor(bondInfo);
    const hasBond = (bondInfo.primaryCount >= 2 && bondInfo.primaryFaction !== 'none') || Boolean(bondInfo.activeRole);

    const scrollNameMap = {
      sanguo: '《武侯八阵图》+65/+2.8/级',
      chuhan: '《淮阴兵仙策》+65/+2.8/级',
      junhun: '《太公六韬卷》+65/+2.8/级',
      shenming: '《九州封神榜》+100/+4.0/级',
      role: '《百战奇略》+50/+2.2/级',
      beast: '《山海百兽谱》+35/+1.5/级'
    };

    let tableHtml = '';
    if (Cards?.getBondTableSnapshot) {
      const snap = Cards.getBondTableSnapshot(levels);
      tableHtml = snap.map((row) => {
        const tierStr = (row.tiers || []).map((t) => `${t.count}人:+${t.chips}/+${Number(t.mult).toFixed(1)}倍`).join(' · ');
        return `<div class="bond-table-card" style="--fac-c:${escapeHtml(row.color || '#FFD43B')}">
          <div class="bond-table-head">
            <b>【${escapeHtml(row.name)}】<small style="color:var(--p5-muted);font-weight:900;font-style:normal"> ${escapeHtml(scrollNameMap[row.id] || '')}</small></b>
            <em>Lv.${row.level || 1}</em>
          </div>
          <div class="bond-tiers-line">${escapeHtml(tierStr)}</div>
          ${row.physDesc ? `<div class="bond-perk-line">${escapeHtml(row.physDesc)}</div>` : ''}
        </div>`;
      }).join('');
    } else {
      tableHtml = ['sanguo', 'chuhan', 'junhun', 'shenming', 'beast'].map((k) => {
        const fm = World.getFactionMeta(k);
        const lv = levels[k] || 1;
        return `<div class="bond-table-card" style="--fac-c:${escapeHtml(fm.color)}">
          <div class="bond-table-head"><b>【${escapeHtml(fm.name)}】</b><em>Lv.${lv}</em></div>
          <div class="bond-perk-line">${escapeHtml(fm.perk || '')}</div>
        </div>`;
      }).join('');
    }

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>华夏羁绊牌型 & 兵书等级表</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

        <div class="bond-codex-active" style="--bond-c:${escapeHtml(bondCol)}">
          <div class="bca-top">
            <b>${escapeHtml(bondInfo.handTypeTitle || '散兵游勇')}</b>
            <em>${hasBond ? `当前 Lv.${bondInfo.primaryLevel || 1}` : '待凑阵'}</em>
          </div>
          <small>${hasBond
            ? `当前 5 席起手加成：+${bondInfo.bondBaseChips} 底分 · +${Number(bondInfo.bondBaseMult).toFixed(1)} 倍率 · 结算时 ${bondInfo.activeMemberSlots?.length || 0} 位在席同袍从左到右挨个跳分！`
            : '凑齐 ≥2 张已觉醒同阵营兄弟（或同定位人杰）上阵即可点亮羁绊，结算时整排兄弟依次弹跳翻倍！'}</small>
        </div>

        <div class="wild-rule-box">
          <b>【神佑大夏 · 百搭与觉醒铁律】</b><br>
          1. <b>未唤出真名</b>的蒙尘假标卡按散卡计；<b>唤出真名瞬间</b>立刻激活华夏阵营羁绊与在席助阵词条！<br>
          2. <b>⑧SSR 华夏诸神</b>（大圣/哪吒/杨戬/刑天）自动<b>百搭计入你场上人数最多的华夏历史阵营（三国/楚汉/军魂）</b>，直接顶上 4~5 人满编并继承兵书等级；3 件百搭仙宝（芭蕉扇/风火轮/八卦炉）同样可助历史阵营 <b>+1 人数</b>！
        </div>

        ${tableHtml}

        <button type="button" class="simple-btn sun wide" id="bondCodexOkBtn">懂了 · 凑齐同袍炸穿!</button>
      </section>
    </div>`;

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bondCodexOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 全局 UI 同步与视图切换 ==================== */
  function syncGlobalUI() {
    if (!state) return;
    const moneyStr = formatMoney(state.moneyMao);
    const rep = World.getReputationInfo(state.reputation);
    const crowd = World.getCrowdCount(state);
    const crowdStr = World.formatCrowdCount(crowd);
    const unawakened = World.getUnawakenedCards(state);
    const openedPacksCount = (state.purchasedPacks || []).length;
    const actMeta = World.ACTS[state.act || 1] || World.ACTS[1];

    // 1. 封面
    const verPill = $('homeVerPill');
    if (verPill) verPill.textContent = `v${VERSION} · 梧桐拟音`;
    const titleHost = $('homeRansomTitle');
    if (titleHost && !titleHost.dataset.ransomReady) {
      titleHost.innerHTML = ransomHtml('这卡我炸定了', 3);
      titleHost.dataset.ransomReady = '1';
    }
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续开拍!' : '开拍!';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · ${actMeta.name} · ${crowdStr}`
      : '放学后的旧井盖与无字古画 · 唯你识得华夏真名';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // 2. 世界大地图顶栏与底坞
    $('mapRepTitle').textContent = rep.title;
    $('mapRepBadge').textContent = rep.badge || '初识灵砂';
    $('mapActPill').textContent = `${actMeta.shortName || actMeta.name} ${actMeta.scaleLabel || ''}`.trim();
    $('mapRepBarFill').style.width = `${rep.progressPct || 0}%`;
    $('mapWallet').textContent = moneyStr;
    $('mapCrowdCount').textContent = crowdStr;
    $('mapPacksTag').textContent = `珍藏包 ${openedPacksCount}/6`;

    const hasSecret = (state.tools?.magnetWrench && !state.secretsOpened?.yardIronLid) ||
      (state.tools?.voltCutter && !state.secretsOpened?.shopIronBox);
    const pendingGiftCount = (state.pendingGiftPacks || []).length;
    const availShopPacks = World.getShopCounterPacks(state).filter((p) => World.checkPackAvailability(state, p.id).ok).length;
    const shopAlertCount = pendingGiftCount + availShopPacks + (hasSecret ? 1 : 0);
    const shopBadge = $('mapShopBadge');
    if (shopAlertCount > 0) {
      shopBadge.textContent = pendingGiftCount > 0 ? '赠匣!' : hasSecret ? '彩蛋!' : String(shopAlertCount);
      shopBadge.classList.remove('hidden');
      shopBadge.classList.add('red');
    } else {
      shopBadge.classList.add('hidden');
    }

    const fakeBadge = $('mapFakeBadge');
    if (unawakened.length > 0) {
      fakeBadge.textContent = `真名×${unawakened.length}`;
      fakeBadge.classList.remove('hidden');
    } else {
      fakeBadge.classList.add('hidden');
    }

    // #2 未落袋浮动彩池顶栏
    const hasPot = state.pot && state.pot.mao > 0;
    $('mapPotBar').classList.toggle('hidden', !hasPot);
    if (hasPot) {
      $('mapPotMult').textContent = `×${state.pot.mult.toFixed(1)}`;
      $('mapPotMoney').textContent = `彩池 ${formatMoney(state.pot.mao)}`;
      $('mapPotMeta').textContent = `连胜 ${state.pot.streak} 场 · 点右侧揣兜落袋（首败碎池）`;
    }

    $('mapRumorText').textContent = Story.getStreetChatter(state);
    const dot = $('mapRumorDot');
    if (dot) dot.className = `rumor-dot tier-${clamp(state.act || 1, 1, 4)}`;

    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode ? (recNode.shortName || `${recNode.code} ${recNode.kid}`) : '去切磋';

    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      const actNum = Number(String(btn.dataset.zoom || 'act1').replace('act', '')) || 1;
      btn.classList.toggle('locked-act', actNum > (state.act || 1));
    });

    // 3. 小卖部顶栏
    $('shopWallet').textContent = moneyStr;
    $('shopPacksCount').textContent = `${openedPacksCount}/6`;

    // 4. 卡册顶栏
    $('ownedNum').textContent = String((state.collection || []).length);
    $('totalCardsNum').textContent = String(Cards.CARDS.length);

    syncBondBadgeUI(null, { flashOnChange: false });

    if (mapRenderer) mapRenderer.setState(state);
  }

  function syncZoomTabs(mode) {
    ui.zoomMode = mode;
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.zoom === mode);
    });
  }

  function applyViewSwitch(v, opts = {}) {
    if (Date.now() - toastAt > 450) clearToast();
    clearScrollBanner();
    if (ui.view === 'battle' && v !== 'battle') {
      clearBuzzerWindow();
      clearTallyPopTimers();
      battle.tallyAnimating = false;
      if (sim?.isHunterActive?.()) sim.stopHunterMode('leave_battle');
      hideBattleInlineBubble();
      clearCrowdCheers();
    }
    ui.view = v;
    document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
    $('view-' + v).classList.add('active');

    if (v === 'home') $('edge').style.backgroundImage = 'var(--cover)';
    else if (v === 'map') $('edge').style.backgroundImage = 'var(--worldmap)';
    else if (v === 'shop') $('edge').style.backgroundImage = 'var(--shop-counter)';
    else $('edge').style.backgroundImage = 'var(--board)';

    syncGlobalUI();

    if (v === 'map') {
      requestAnimationFrame(() => {
        if (!mapRenderer) return;
        mapRenderer.resize();
        mapRenderer.setState(state);
        const unlockedAct = World.consumeActUnlockFlag(state);
        if (unlockedAct >= 2) {
          syncZoomTabs(`act${unlockedAct}`);
          mapRenderer.playZoomOutToAct(unlockedAct, () => {
            const actInfo = World.ACTS[unlockedAct];
            toast(`视野拉远至【${actInfo?.name || ''} · ${actInfo?.scaleLabel || ''}】！`, 3000);
            syncGlobalUI();
          });
        }
      });
    } else if (v === 'battle') {
      requestAnimationFrame(() => sim && sim.resize());
      renderStyleTabs();
      renderHand();
      renderBattleRelicSlots();
      syncBondBadgeUI(null, { flashOnChange: false });
      updateBattleHUD();
    } else if (v === 'shop') {
      if (!opts.keepShopMode) {
        ui.shopMode = 'browse';
        ui.specialPackFlow = null;
        ui.specialPackCallback = null;
      }
      refreshAuntShenBar('enter');
      renderShopView();
      requestAnimationFrame(() => packExp && packExp.resize());
    } else if (v === 'album') {
      ui.albumSwapSlot = -1;
      $('albumGoBackText').textContent = ui.returnFromAlbum === 'battle' ? '回战场' : '回地图';
      renderAlbum();
    }
  }

  let viewSwitchToken = 0;

  function switchView(v, opts = {}) {
    const token = ++viewSwitchToken;
    if (!booted || opts.immediate || opts.noSlash || v === ui.view || !Cine?.slashTransition) {
      if (opts.immediate && Cine?.isBusy?.()) Cine.skip();
      applyViewSwitch(v, opts);
      return;
    }
    Cine.slashTransition(() => {
      if (token !== viewSwitchToken) return;
      applyViewSwitch(v, opts);
    });
  }

  function closeOverlay() {
    stopVictoryCounters(false);
    clearSoundTestTimers();
    $('overlay').innerHTML = '';
    peelRitual = null;
    battle.cutsceneActive = false;
  }

  /* ==================== P5 高颜值斜切半身立绘快节奏对话气泡组件 ==================== */
  function getEmoSymbolForMood(mood) {
    if (mood === 'angry') return '#emo-angry';
    if (mood === 'shock') return '#emo-shock';
    if (mood === 'smug') return '#emo-sweat';
    if (mood === 'hype' || mood === 'cool') return '#emo-spark';
    return '';
  }

  function playComicScene(scene, onComplete, opts = {}) {
    if (!scene || !Array.isArray(scene.frames) || !scene.frames.length) {
      battle.cutsceneActive = false;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    battle.cutsceneActive = true;
    const frames = scene.frames.map((f) => ({ ...f }));
    let idx = 0;
    const isTutorialSkip = Boolean(opts.isTutorialSkip);
    const skipLabel = isTutorialSkip ? '跳过教学' : (opts.skipLabel || '跳过');

    const finish = () => {
      battle.cutsceneActive = false;
      closeOverlay();
      if (typeof onComplete === 'function') onComplete();
    };

    const renderFrame = () => {
      const f = frames[idx];
      if (!f) { finish(); return; }

      const total = frames.length;
      const mood = ['smug', 'cool', 'shock', 'hype', 'angry'].includes(f.mood) ? f.mood : 'cool';
      const role = f.role || 'rival';
      const speakerRoleMap = {
        '阿满': '竹马发小',
        '小豆豆': '老院小孩',
        '石头': '三号楼',
        '夏燃': '梧桐院大姐头',
        '飞仔': '后巷混混',
        '白砚': '老鉴卡师',
        '陆峥': '少年宫馆主',
        '周煌': '世家少爷',
        '夜枭': '暗庄擂主',
        '秦岳': '省队总队长',
        '八岐神使': '东瀛神使',
        '冥神祭司': '荒漠神官',
        '雷霆主神使': '苍穹主神使'
      };
      const roleLabel = f.roleTag || speakerRoleMap[f.speaker] || (
        role === 'player' ? '穿越少年' : role === 'aunt' ? '梧桐雨棚' : role === 'crowd' ? '街坊伙伴' : '劲敌'
      );

      if (mood === 'shock' || mood === 'angry') {
        SFX.clack(true, 0.48);
        if (!navigator.userActivation || navigator.userActivation.hasBeenActive) {
          SFX.vibrate(18);
        }
      } else {
        playPageSound();
      }

      const leftSpeaking = role !== 'player' && role !== 'aunt';
      const rightSpeaking = role === 'player' || role === 'aunt';
      const leftAv = (typeof f.avatarIdx === 'number' && f.avatarIdx >= 0)
        ? f.avatarIdx
        : (typeof scene.avatarIdx === 'number' && scene.avatarIdx >= 0 ? scene.avatarIdx : 0);
      const leftName = (leftSpeaking && f.speaker) ? f.speaker : (scene.rival || '对手');
      const isRightAunt = role === 'aunt';
      const rightName = isRightAunt ? '沈婆婆' : '你';
      const emoSym = getEmoSymbolForMood(mood);

      const leftEmoHtml = leftSpeaking && emoSym
        ? `<svg class="comic-emo-badge"><use href="${emoSym}"></use></svg>` : '';
      const rightEmoHtml = rightSpeaking && emoSym
        ? `<svg class="comic-emo-badge"><use href="${emoSym}"></use></svg>` : '';
      const sfxHtml = f.sfxWord
        ? `<div class="comic-sfx-pop mood-${mood}">${escapeHtml(f.sfxWord)}</div>` : '';

      const rightPortraitHtml = isRightAunt
        ? `<div class="duel-portrait side-right is-aunt ${rightSpeaking ? `speaking mood-${mood}` : 'dimmed'}">
             ${rightEmoHtml}
             <img class="dp-aunt-img" src="assets/aunt-shen.webp" alt="沈婆婆">
             <span class="dp-name">${escapeHtml(rightName)}</span>
           </div>`
        : `<div class="duel-portrait side-right is-hero ${rightSpeaking ? `speaking mood-${mood}` : 'dimmed'}">
             ${rightEmoHtml}
             <img class="dp-hero-cutout" src="assets/v5-hero-victory.webp" alt="主角">
             <span class="dp-name">${escapeHtml(rightName)}</span>
           </div>`;

      $('overlay').innerHTML = `<div class="comic-layer" id="comicLayer">
        <div class="comic-top-bar">
          <div class="comic-place">${escapeHtml(f.place || scene.place || '梧桐老小区')}</div>
          <button type="button" class="comic-skip" id="comicSkipBtn">${escapeHtml(skipLabel)} <svg><use href="#skip-fwd"></use></svg></button>
        </div>

        <div class="comic-stage-portraits">
          <div class="duel-portrait side-left ${leftSpeaking ? `speaking mood-${mood}` : 'dimmed'}">
            ${leftEmoHtml}
            <img class="dp-rival-img" src="${escapeHtml(rivalPortraitUrl(leftAv))}" alt="${escapeHtml(leftName)}">
            <span class="dp-name">${escapeHtml(leftName)}</span>
          </div>
          ${rightPortraitHtml}
        </div>

        <div class="comic-box mood-${mood}">
          ${sfxHtml}
          <div class="comic-nameplate">
            <span class="comic-speaker">${escapeHtml(f.speaker || '')}</span>
            <em class="comic-role-tag role-${role}">${roleLabel}</em>
          </div>
          <p class="comic-text">${escapeHtml(f.text || '')}</p>
          <div class="comic-foot">
            <span>${idx + 1} / ${total}</span>
            <span class="comic-next">${idx + 1 < total ? '轻点任意处下一句' : '开干!'} <svg><use href="#next"></use></svg></span>
          </div>
        </div>
      </div>`;

      $('comicSkipBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        playP5Click();
        if (isTutorialSkip && typeof opts.onSkipTutorial === 'function') {
          battle.cutsceneActive = false;
          closeOverlay();
          opts.onSkipTutorial();
          return;
        }
        finish();
      });

      $('comicLayer').addEventListener('click', () => {
        idx += 1;
        if (idx >= frames.length) {
          playPageSound();
          finish();
        } else {
          const nextMood = frames[idx]?.mood;
          if (nextMood === 'shock' || nextMood === 'angry') playPageSound();
          renderFrame();
        }
      });
    };

    renderFrame();
  }

  /* ==================== 开局 45 秒一气呵成：小卖部 4 句对话 + 亲手慢撕第 1 包（5张满席） -> 直入 1-1 ==================== */
  function skipOpeningTutorialToMap() {
    World.fastForwardOpening(state, true);
    ui.specialPackFlow = null;
    ui.specialPackCallback = null;
    setBattleTutorialStep(0);
    if (mapRenderer) {
      mapRenderer.setState(state);
      mapRenderer.setActZoom(1, { immediate: true });
    }
    syncZoomTabs('act1');
    switchView('map');
    toast('已跳过开局教学：⑤HR 卧龙·诸葛亮与初始 5 卡上阵席已就绪！', 2500);
  }

  function startOpeningSequence45s() {
    ui.activePackId = 'pack1_coop';
    ui.shopMode = 'browse';
    ui.specialPackFlow = 'opening_coop';
    switchView('shop', { keepShopMode: true, immediate: true });
    renderShopView();

    playComicScene(
      {
        rival: '阿满',
        avatarIdx: 0,
        place: '梧桐老小区 · 沈婆婆小卖部',
        frames: Story.OPENING_PRE_PACK
      },
      () => {
        launchPackTearSession('pack1_coop', 'opening_coop', () => {
          const mentorEntry = (state.collection || []).find((e) => World.isCardDisguised(e.cardId));
          const mentorId = mentorEntry?.cardId || 'h13_zhuge';
          const postFrames = Story.getOpeningPostPackFrames
            ? Story.getOpeningPostPackFrames(mentorId)
            : Story.OPENING_POST_PACK;

          playComicScene(
            {
              rival: '阿满',
              avatarIdx: 0,
              place: '梧桐老小区 · 沈婆婆小卖部',
              frames: postFrames
            },
            () => {
              state.openingDone = true;
              // 5 张上阵席：槽 0 放野雀打第 1 拍物理翘边并演示 4 凡兽在席叮叮叮跳分，槽 1 放蒙尘名将打第 2 拍当面唤真名！
              const beasts = (state.collection || []).map((e) => e.cardId).filter((id) => !World.isCardDisguised(id));
              const ordered = [beasts[0] || 'b01_sparrow', mentorId, ...beasts.slice(1)]
                .filter((id) => Boolean(getEntry(id)));
              state.handIds = Array.from(new Set(ordered)).slice(0, World.HAND_SIZE);
              ensureStarterHand();
              state.activeSlot = 0;
              World.saveState(state);
              ui.specialPackFlow = null;
              startBattle('n1_aman', false, { playIntro: false, playCutIn: true });
            },
            { isTutorialSkip: true, onSkipTutorial: skipOpeningTutorialToMap }
          );
        });
      },
      { isTutorialSkip: true, onSkipTutorial: skipOpeningTutorialToMap }
    );
  }

  /* ==================== 全 18 张华夏蒙尘卡真名觉醒破屏撕假标仪式 ==================== */
  function createAwakenedCardCanvas(cardId) {
    const cv = document.createElement('canvas');
    const def = Cards.CARD_MAP[cardId] || Cards.CARDS[0];
    const entry = getEntry(cardId);
    Cards.paintPreview(cv, def, {
      awakened: true,
      peelStage: 1,
      stars: 1,
      modId: entry?.modId || null,
      scars: entry?.scars || null
    });
    return cv;
  }

  function triggerTrueNameAwakening(cardId, opts = {}, onDone) {
    const res = World.awakenTrueName(state, cardId);
    if (!res) {
      if (typeof onDone === 'function') onDone(null);
      return;
    }
    Cards.clearTextureCache?.();
    const def = Cards.CARD_MAP[cardId];
    const facRole = getCardFactionRoleMeta(def, true);
    const storyMeta = Story.getTrueNameMeta?.(cardId);
    const factionTag = storyMeta?.factionLabel || `${facRole.facName}${facRole.roleName ? ` · ${facRole.roleName}` : ''}`;
    const cleanAssist = String(facRole.assistDesc || '').replace(/^助阵[：:]\s*/, '').trim();
    const assistText = cleanAssist ? `在席助阵：${cleanAssist}` : '已归入华夏阵营羁绊!';

    const finishAwaken = () => {
      syncGlobalUI();
      syncBondBadgeUI(null, { forceFlash: true });
      if (opts.inBattle && ui.view === 'battle') {
        renderHand();
        updateBattleHUD();
        updateBalatroFormulaBar(null);
        triggerRivalShockReaction(res);
        spawnCrowdCheer('true_name');
      } else if (ui.view === 'album') {
        renderAlbum();
      } else if (ui.view === 'shop') {
        renderShopView();
      }
      if (typeof onDone === 'function') onDone(res);
    };

    if (Cine?.awakeningMaskRip) {
      const cardCv = createAwakenedCardCanvas(cardId);
      Cine.awakeningMaskRip({
        oldTitle: res.fakeName,
        newTitle: res.trueTitle,
        grade: res.gradeTag,
        fakeGradeTag: res.fakeGradeTag,
        oldAtk: res.oldChips,
        newAtk: res.newChips,
        trueCallQuote: storyMeta?.trueCallQuote || res.trueCallQuote,
        factionTag,
        assistText,
        cardCanvas: cardCv,
        accent: res.trueGrade === 'SSR' ? '#FFD43B' : '#E60012'
      }).then(finishAwaken);
    } else {
      SFX?.trueNameAwaken?.(res.trueGrade);
      finishAwaken();
    }
  }

  function triggerBatchTrueNameAwakening(cardIds, onAllDone) {
    const queue = (cardIds || []).filter((id) => World.isCardDisguised(id) && !World.isCardAwakened(state, id));
    if (!queue.length) {
      if (typeof onAllDone === 'function') onAllDone();
      return;
    }
    const next = (i) => {
      if (i >= queue.length) {
        if (typeof onAllDone === 'function') onAllDone();
        return;
      }
      triggerTrueNameAwakening(queue[i], {}, () => next(i + 1));
    };
    next(0);
  }

  function triggerRivalShockReaction(awakenRes) {
    const btn = $('battleRivalBtn');
    const emo = $('kidEmoBadge');
    if (btn) {
      btn.classList.remove('shock-shake');
      void btn.offsetWidth;
      btn.classList.add('shock-shake');
    }
    if (emo) {
      emo.innerHTML = '<use href="#emo-shock"></use>';
      emo.classList.remove('hidden');
    }
    if (battle.nodeId === 'n1_aman' && battle.tutorialStep === 2) {
      battle.zhugeAwakenedInTut = true;
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step2_shock, {
        stepTag: '真名显圣 · 阵营引导!',
        showSkip: true,
        mood: 'shock'
      });
    } else if (awakenRes) {
      const meta = Story.getTrueNameMeta(awakenRes.cardId);
      showBattleInlineBubble({
        speaker: battle.config?.kid || '对手',
        avatarIdx: battle.config?.avatarIdx ?? 0,
        text: meta?.rivalShock || meta?.shockLine || `卧槽？！假标炸碎了——那竟是 ${awakenRes.gradeTag}【${awakenRes.trueTitle}】？！`
      }, {
        stepTag: '全场震惊!',
        showSkip: false,
        mood: 'shock',
        autoHideMs: 3600
      });
    }
  }

  /* ==================== 第四幕 4-1 最高潮：【第 6 包·大夏国运神匣】唯一 SSR 神佑百搭破屏觉醒 ==================== */
  function startAct4DestinyClimax() {
    playComicScene(
      {
        rival: '八岐神使',
        avatarIdx: 9,
        place: '云端国运天擂 · 6,200万全球直播',
        frames: Story.DESTINY_PRE_BOX_FRAMES
      },
      () => {
        ui.activePackId = 'pack6_destiny';
        ui.shopMode = 'tear';
        ui.specialPackFlow = 'destiny_ssr';
        switchView('shop', { keepShopMode: true, immediate: true });
        $('view-shop').classList.add('destiny-mode');
        renderShopView();

        launchPackTearSession('pack6_destiny', 'destiny_ssr', () => {
          $('view-shop').classList.remove('destiny-mode');
          playComicScene(
            {
              rival: '八岐神使',
              avatarIdx: 9,
              place: '云端国运天擂 · 6,200万全球直播',
              frames: Story.DESTINY_POST_BOX_FRAMES
            },
            () => {
              const ssrIds = ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'];
              for (const sid of ssrIds.slice(1)) {
                World.awakenTrueName(state, sid);
              }
              state.destinyBoxOpened = true;
              triggerTrueNameAwakening('h23_wukong', {}, () => {
                // 神佑大夏智能组阵：保留玩家等级最高主阵营的 3 位核心人杰/灵宝 + 齐天大圣 & 哪吒百搭顶满 5 席大羁绊！
                const prefFac = World.getPreferredFaction(state) || 'sanguo';
                const myFactionHeroes = (state.collection || [])
                  .filter((e) => {
                    const d = Cards.CARD_MAP[e.cardId];
                    return d && isEntryAwakened(e.cardId, e) && (d.faction === prefFac || d.isRelicWild) && !ssrIds.includes(e.cardId);
                  })
                  .sort((a, b) => (Cards.CARD_MAP[b.cardId]?.chips || 0) - (Cards.CARD_MAP[a.cardId]?.chips || 0))
                  .map((e) => e.cardId)
                  .slice(0, 3);

                const dreamHand = Array.from(new Set([
                  'h23_wukong',
                  'h24_nezha',
                  ...myFactionHeroes,
                  'h25_yangjian',
                  'h26_xingtian'
                ])).filter((id) => Boolean(getEntry(id))).slice(0, World.HAND_SIZE);

                dreamHand.forEach((cid, slot) => World.equipCardToHand(state, slot, cid));
                state.activeSlot = 0;
                World.saveState(state);
                ui.specialPackFlow = null;
                syncBondBadgeUI(null, { forceFlash: true });
                toast('神佑大夏激活：⑧SSR 真神百搭统领人间历史阵营满编入战！', 3000);
                openPreBattleOverlay('n4_yamata');
              });
            },
            { skipLabel: '立即唤醒真神' }
          );
        });
      },
      { skipLabel: '直奔拆神匣' }
    );
  }

  /* ==================== 四幕 12 战地图视角切换与节点点击 ==================== */
  function applyMapZoomMode(mode) {
    if (!mapRenderer) return;
    playP5Click();
    const actNum = clamp(Number(String(mode || 'act1').replace('act', '')) || 1, 1, 4);
    syncZoomTabs(`act${actNum}`);
    mapRenderer.setActZoom(actNum, { sfx: true });
    if (actNum > (state.act || 1)) {
      const actInfo = World.ACTS[actNum];
      toast(`远眺【${actInfo?.name || ''}】· 击败当前幕 Boss 解锁！`, 2100);
    }
  }

  function handleMapNodeClick(nodeId) {
    const st = World.getNodeStatus(state, nodeId);
    if (!st) return;
    state.selectedNodeId = nodeId;
    World.saveState(state);

    if (st.isShop) {
      playPageSound();
      ui.returnFromShop = 'map';
      switchView('shop');
      return;
    }

    if (!st.unlocked) {
      SFX.clack(false, 0.3);
      toast(st.lockReason || '先击败前序对手解锁！', 2000);
      return;
    }

    if (nodeId === 'n4_yamata' && !state.destinyBoxOpened) {
      startAct4DestinyClimax();
      return;
    }

    const preScene = Story.getPreScene(nodeId, state);
    if (preScene && preScene.frames.length > 0) {
      playComicScene(preScene, () => {
        openPreBattleOverlay(nodeId);
      });
    } else {
      openPreBattleOverlay(nodeId);
    }
  }

  /* ==================== #1 战前明牌选路（稳妥切磋 vs 豪赌踢馆）+ 5 席上阵快换与羁绊实时预览 ==================== */
  function openPreBattleOverlay(nodeId, initRisky = false) {
    const pv = World.getBattlePreview(nodeId);
    let chooseRisky = Boolean(initRisky);
    let swapSlotIdx = -1;
    let justSwapped = false;

    const renderModal = () => {
      const cfg = chooseRisky ? pv.risky : pv.safe;
      const st = World.getNodeStatus(state, nodeId);
      ensureStarterHand();

      const nextStreak = (state.pot?.streak || 0) + 1;
      const nextPotMult = World.getPotMultiplier(nextStreak);
      const handIds = state.handIds.slice(0, World.HAND_SIZE);
      const bondInfo = World.evaluateCurrentBonds(state, handIds);
      const bondCol = getBondPrimaryColor(bondInfo);
      const hasBond = (bondInfo.primaryCount >= 2 && bondInfo.primaryFaction !== 'none') || Boolean(bondInfo.activeRole);

      const handSlotsHtml = handIds.map((cid, idx) => {
        const { def, awakened, info, stats, facRole } = getCardDisplay(cid);
        const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
        const isEditing = swapSlotIdx === idx;
        return `<button type="button" class="pre-hand-card ${isEditing ? 'editing' : ''}" data-pre-slot="${idx}" style="--tone:${sch.color};--fac-c:${escapeHtml(facRole.facColor)}">
          <span class="pre-hand-fac ${facRole.isUnawakened ? 'awaken' : ''}">${escapeHtml(facRole.facShort)}</span>
          <div class="pre-hand-thumb"><canvas id="preHandCv_${idx}" width="76" height="106"></canvas></div>
          <b class="pre-hand-atk">${awakened ? stats.chips : `${info.chips}?`}</b>
          <span class="pre-hand-name">${escapeHtml(info.title)}</span>
        </button>`;
      }).join('');

      let swapDrawerHtml = '';
      if (swapSlotIdx >= 0) {
        const sortedCol = (state.collection || []).slice().sort((a, b) => {
          const sa = getCardDisplay(a.cardId).stats.chips;
          const sb = getCardDisplay(b.cardId).stats.chips;
          return sb - sa;
        });
        const optsHtml = sortedCol.map((entry) => {
          const { def, info, stats, facRole } = getCardDisplay(entry.cardId, entry);
          const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
          const inHand = handIds.includes(entry.cardId);
          return `<button type="button" class="pre-swap-opt ${inHand ? 'in-hand' : ''}" data-swap-card="${escapeHtml(entry.cardId)}" style="--tone:${escapeHtml(facRole.facColor || sch.color)}">
            <b>[${escapeHtml(facRole.facShort)}] ${stats.chips}</b>
            <small>${escapeHtml(info.title)}</small>
          </button>`;
        }).join('');
        swapDrawerHtml = `<div class="pre-swap-drawer">
          <div class="pre-swap-head">
            <span>点选卡牌换入上阵槽 ${swapSlotIdx + 1}（实时重算羁绊！）</span>
            <button type="button" id="preCloseSwap" style="color:var(--p5-cyan);font-size:10.5px">收起</button>
          </div>
          <div class="pre-swap-list">${optsHtml}</div>
        </div>`;
      }

      $('overlay').innerHTML = `<div class="layer" id="preBattleLayer">
        <section class="panel">
          <h1>${escapeHtml(cfg.code)} · ${escapeHtml(cfg.name)}</h1>
          <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

          <div class="pre-head">
            ${renderPortraitHtml(cfg.avatarIdx)}
            <div class="pre-head-txt">
              <b>${escapeHtml(cfg.kid)} ${st.bestGrade ? `<span class="badge">${escapeHtml(st.bestGrade)}</span>` : ''}</b>
              <small>${escapeHtml(cfg.kidTitle)} · ${escapeHtml(World.formatCrowdCount(cfg.crowdTarget))}</small>
            </div>
          </div>

          <div class="pre-boss-hp-banner">
            <span>对手总气血（清台自动补阵追击）</span>
            <strong>${formatNum(cfg.bossMaxHp)}</strong>
          </div>

          ${cfg.enemyMove ? `<div class="intent-line">
            <svg><use href="#warn"></use></svg>
            <span>阵眼预告：<b>${escapeHtml(cfg.enemyMove.name)}</b>（${escapeHtml(cfg.enemyMove.desc)}）</span>
          </div>` : ''}

          <div class="pot-mini-line">
            获胜滚入彩池（下一档 <b>×${nextPotMult.toFixed(1)}</b>）· ${escapeHtml(cfg.shortcutHint || '')}
          </div>

          <div class="route-grid">
            <button type="button" class="route-card ${!chooseRisky ? 'active' : ''}" id="pickSafeBtn">
              <div class="route-head"><b>稳妥切磋</b><span class="route-tag">1×赏金</span></div>
              <span class="route-meta">${pv.safe.maxShots} 拍上限 · ${pv.safe.cardCount} 张守阵</span>
              <span class="route-reward">+${formatMoney(pv.safe.rewardMao)} 进彩池</span>
            </button>
            <button type="button" class="route-card risky ${chooseRisky ? 'active' : ''}" id="pickRiskyBtn">
              <div class="route-head"><b>豪赌踢馆</b><span class="route-tag">×${pv.risky.riskyMult}暴利</span></div>
              <span class="route-meta">少 1 拍 (${pv.risky.maxShots}拍) · +重甲增援</span>
              <span class="route-reward">+${formatMoney(pv.risky.rewardMao)} 进彩池</span>
            </button>
          </div>

          <div class="pre-hand-section">
            <button type="button" class="pre-bond-banner ${justSwapped ? 'bond-flash' : ''}" id="preBondInfoBtn" style="--bond-c:${escapeHtml(bondCol)}">
              <div class="pre-bond-left">
                <svg><use href="#flame"></use></svg>
                <b>${escapeHtml(hasBond ? `${bondInfo.handTypeTitle} Lv.${bondInfo.primaryLevel}` : '未激活羁绊 · 凑≥2同阵营触发连跳')}</b>
              </div>
              <span class="pre-bond-right">${hasBond ? `+${bondInfo.bondBaseChips}底 · +${Number(bondInfo.bondBaseMult).toFixed(1)}倍` : '查看羁绊表 ›'}</span>
            </button>
            <div class="pre-hand-head">
              <span>5 张上阵手牌席（点槽快换凑同袍）</span>
              <small>在席同袍 ${bondInfo.activeMemberSlots?.length || 0} 人助阵</small>
            </div>
            <div class="pre-hand-grid">${handSlotsHtml}</div>
            ${swapDrawerHtml}
          </div>

          <div class="btn-row">
            <button type="button" class="simple-btn" id="preOpenAlbumBtn">卡册·竹盘</button>
            <button type="button" class="simple-btn ${chooseRisky ? 'danger' : 'sun'}" id="preGoBattleBtn">
              ${chooseRisky ? '押上豪赌 · 开拍!' : '亮牌 · 开拍!'}
            </button>
          </div>
        </section>
      </div>`;

      justSwapped = false;

      handIds.forEach((cid, idx) => {
        paintCardToCanvas($(`preHandCv_${idx}`), cid);
      });

      $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
      $('pickSafeBtn').addEventListener('click', () => { chooseRisky = false; playP5Click(); renderModal(); });
      $('pickRiskyBtn').addEventListener('click', () => { chooseRisky = true; SFX.telegraphWarn(); renderModal(); });
      $('preBondInfoBtn').addEventListener('click', () => {
        openBondCodexOverlay();
      });

      $('overlay').querySelectorAll('[data-pre-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.preSlot);
          swapSlotIdx = swapSlotIdx === idx ? -1 : idx;
          playChooseSound();
          renderModal();
        });
      });

      $('preCloseSwap')?.addEventListener('click', () => {
        swapSlotIdx = -1;
        playP5Click();
        renderModal();
      });

      $('overlay').querySelectorAll('[data-swap-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.swapCard;
          if (swapSlotIdx >= 0 && cid) {
            World.equipCardToHand(state, swapSlotIdx, cid);
            swapSlotIdx = -1;
            justSwapped = true;
            syncBondBadgeUI(null, { forceFlash: true });
            playChooseSound();
            renderModal();
          }
        });
      });

      $('preOpenAlbumBtn').addEventListener('click', () => {
        playPageSound();
        closeOverlay();
        ui.returnFromAlbum = 'map';
        switchView('album');
      });

      $('preGoBattleBtn').addEventListener('click', () => {
        playP5Click();
        closeOverlay();
        startBattle(nodeId, chooseRisky, { playIntro: false, playCutIn: true });
      });
    };

    renderModal();
  }

  /* ==================== 井盖战斗总控：5席兄弟+5槽信物双排连跳 × 大血条 × 10秒猎人5卡轮转 × 压哨窗 ==================== */
  let inlineBubbleTimer = null;
  function showBattleInlineBubble(data, opts = {}) {
    clearTimeout(inlineBubbleTimer);
    const box = $('battleInlineDlg');
    if (!box || !data) return;
    const isPlayerSpeaker = data.role === 'player' || data.avatarIdx === -1 || data.speaker === '你';
    $('inlAvatarImg').src = isPlayerSpeaker
      ? 'assets/v5-hero-victory.webp'
      : rivalPortraitUrl(data.avatarIdx ?? battle.config?.avatarIdx ?? 0);
    $('inlSpeaker').textContent = data.speaker || battle.config?.kid || '对手';
    $('inlStepTag').textContent = opts.stepTag || data.tag || '战况';
    $('inlText').textContent = data.text || '';
    $('inlSkipTutBtn').classList.toggle('hidden', !opts.showSkip);
    box.classList.toggle('mood-shock', opts.mood === 'shock' || data.mood === 'shock');
    box.classList.remove('hidden');

    if (opts.autoHideMs > 0) {
      inlineBubbleTimer = setTimeout(() => {
        hideBattleInlineBubble();
      }, opts.autoHideMs);
    }
  }

  function hideBattleInlineBubble() {
    clearTimeout(inlineBubbleTimer);
    const box = $('battleInlineDlg');
    if (box) box.classList.add('hidden');
  }

  function setBattleTutorialStep(step) {
    battle.tutorialStep = step;
    if (sim?.setTutorialGuide) {
      sim.setTutorialGuide(step === 1 ? { step: 1 } : null);
    }
    if (!step) {
      hideBattleInlineBubble();
      return;
    }
    if (step === 1) {
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step1, {
        stepTag: '教学 1/3 · 翘边×羁绊连跳',
        showSkip: true
      });
    } else if (step === 2) {
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step2_mock, {
        stepTag: '教学 2/3 · 点村夫唤出真名!',
        showSkip: true
      });
      renderHand();
    } else if (step === 3) {
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step3_hunter, {
        stepTag: '教学 3/3 · 10秒猎人5卡轮转!',
        showSkip: true
      });
    }
    updateBattleHUD();
  }

  function clearBuzzerWindow() {
    if (battle.buzzerTimer) {
      clearTimeout(battle.buzzerTimer);
      battle.buzzerTimer = null;
    }
    battle.buzzerActive = false;
    $('hunterBtn')?.classList.remove('buzzer-guard');
    $('steadyBtn')?.classList.remove('buzzer-guard');
  }

  function clearTallyPopTimers() {
    while (tallyPopTimers.length) {
      clearTimeout(tallyPopTimers.pop());
    }
  }

  function startBattle(nodeId, isRisky = false, opts = {}) {
    clearBuzzerWindow();
    clearTallyPopTimers();
    ensureStarterHand();

    const cfg = World.buildBattleConfig(nodeId, isRisky);
    battle.nodeId = cfg.nodeId;
    battle.isRisky = cfg.isRisky;
    battle.config = cfg;
    battle.bossMaxHp = cfg.bossMaxHp;
    battle.bossHp = cfg.bossMaxHp;
    battle.dealtDamage = 0;
    battle.shotsMax = cfg.maxShots;
    battle.shotsUsed = 0;
    battle.shotsLeft = cfg.maxShots;
    battle.combo = 0;
    battle.qi = clamp(Number(state.carryOverQi) || 0, 0, 6);
    battle.style = cfg.defaultStyle || 'cup';
    battle.flipsTotal = 0;
    battle.interruptsTotal = 0;
    battle.maxShotDmg = 0;
    battle.sweetHits = 0;
    battle.maxSingleFlip = 0;
    battle.hunterUsed = false;
    battle.hunterRotSlot = -1;
    battle.bonusPotMao = 0;
    battle.cardContributions = {};
    battle.zhugeAwakenedInTut = false;
    battle.tallyAnimating = false;
    battle.ended = false;
    dragAim = null;
    hunterPointer = null;

    $('kidEmoBadge')?.classList.add('hidden');
    $('battleRivalBtn')?.classList.remove('shock-shake');
    $('balatroRow')?.classList.remove('tally-finale-blast');

    sim.loadBattle({
      ...cfg,
      bossMaxHp: cfg.bossMaxHp,
      bossHp: cfg.bossMaxHp,
      orderedRelics: (state.relics || []).slice(),
      lineupEntries: World.buildLineupEntries(state),
      bondLevels: World.sanitizeBondLevels(state.bondLevels),
      tools: state.tools || {}
    });

    const launchArena = () => {
      switchView('battle', { immediate: true });
      const isTut11 = nodeId === 'n1_aman' && !state.tutorialDone;
      battle._holdBossForTutHunter = isTut11;
      if (isTut11) {
        setBattleTutorialStep(1);
      } else {
        setBattleTutorialStep(0);
        if (cfg.intro) toast(cfg.intro, 2400);
      }
      syncBondBadgeUI(null, { flashOnChange: false });
      updateBalatroFormulaBar(null);
    };

    if (opts.playCutIn !== false && Cine?.battleCutIn) {
      Cine.battleCutIn({
        rivalName: cfg.kid,
        rivalIdx: cfg.avatarIdx,
        rivalTag: cfg.isRisky ? `豪赌 ×${cfg.riskyMult}` : `${cfg.code} · 守势 ${formatNum(cfg.bossMaxHp)}`,
        slogan: cfg.act >= 4 ? '神佑大夏!' : '这卡我炸定了!'
      }).then(launchArena);
    } else {
      launchArena();
    }
  }

  function renderStyleTabs() {
    const hostEl = $('styleTabs');
    if (!hostEl) return;
    const styles = ['cup', 'slice', 'knuckle', 'throw'];
    hostEl.innerHTML = styles.map((key) => {
      const meta = World.STYLE_META[key];
      const active = battle.style === key;
      return `<button type="button" class="tab ${active ? 'active' : ''}" data-style="${key}">
        <i class="gesture g-${key}"></i>
        <div><b>${escapeHtml(meta.name)}</b> <small>${escapeHtml(meta.short || meta.sub || '')}</small></div>
      </button>`;
    }).join('');

    hostEl.querySelectorAll('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sim?.simulating || battle.tallyAnimating || battle.ended || battle.cutsceneActive) return;
        battle.style = btn.dataset.style;
        playP5Click();
        renderStyleTabs();
        updateBalatroFormulaBar(null);
      });
    });
  }

  function renderHand() {
    const hostEl = $('hand');
    if (!hostEl) return;
    ensureStarterHand();
    const activeRelays = sim?.getActiveRelays ? sim.getActiveRelays() : [];
    const relayIdSet = new Set(activeRelays.map((r) => r.cardId));
    const hunterOn = Boolean(sim?.isHunterActive?.());
    const bondInfo = World.evaluateCurrentBonds(state);
    const bondMemberSet = new Set(bondInfo.activeMemberSlots || []);

    hostEl.innerHTML = state.handIds.slice(0, World.HAND_SIZE).map((cid, idx) => {
      const { def, awakened, stats, facRole } = getCardDisplay(cid);
      const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
      const mat = Cards.MATERIALS[def.mat] || Cards.MATERIALS.thin;
      const chosen = !hunterOn && idx === state.activeSlot;
      const hunterRot = hunterOn && idx === battle.hunterRotSlot;
      const inRelay = relayIdSet.has(cid);
      const needsAwaken = facRole.isUnawakened;
      const inBond = !needsAwaken && bondMemberSet.has(idx);

      let topBadge = '';
      if (needsAwaken) {
        topBadge = '<span class="hand-badge-top awaken">真名!</span>';
      } else if (inRelay) {
        topBadge = '<span class="hand-badge-top relay">留场</span>';
      } else {
        topBadge = `<span class="hand-badge-top fac">${escapeHtml(facRole.facShort)}</span>`;
      }

      const cornerTxt = needsAwaken
        ? (mat.short || mat.name.slice(0, 1))
        : (facRole.roleShort || mat.short || '战');
      const cornerCol = needsAwaken ? mat.color : (sch.color || mat.color);

      return `<button type="button" class="hand-card ${chosen ? 'chosen' : ''} ${hunterRot ? 'hunter-rot' : ''} ${inBond ? 'in-bond' : ''}" id="handSlotBtn_${idx}" data-slot="${idx}" style="--fac-c:${escapeHtml(facRole.facColor)};--tone:${escapeHtml(sch.color)}">
        <span class="hand-mat-corner" style="--mat-c:${escapeHtml(cornerCol)}">${escapeHtml(cornerTxt)}</span>
        ${topBadge}
        <div class="hand-card-art"><canvas id="handCv_${idx}" width="92" height="128"></canvas></div>
        <div class="hand-stat-pill">
          <em>${escapeHtml(awakened ? def.grade : `${def.fakeGrade || 'N'}?`)}</em>
          <b>${stats.chips}</b>
        </div>
      </button>`;
    }).join('');

    state.handIds.slice(0, World.HAND_SIZE).forEach((cid, idx) => {
      paintCardToCanvas($(`handCv_${idx}`), cid);
    });

    hostEl.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sim?.simulating || battle.tallyAnimating || battle.ended || battle.cutsceneActive || sim?.isHunterActive?.()) return;
        const idx = Number(btn.dataset.slot) || 0;
        state.activeSlot = idx;
        playChooseSound();
        const cid = state.handIds[idx];
        // 点选未觉醒华夏蒙尘卡 -> 当场触发真名破屏撕假标 & 羁绊升级闪光！
        if (cid && World.isCardDisguised(cid) && !World.isCardAwakened(state, cid)) {
          triggerTrueNameAwakening(cid, { inBattle: true }, () => {
            const d = Cards.CARD_MAP[cid];
            if (d?.id === 'h13_zhuge' || d?.school === 'wind') battle.style = 'cup';
            else if (d?.id === 'h14_guanyu' || d?.mat === 'film') battle.style = 'slice';
            else if (d?.id === 'h17_xiangyu' || d?.mat === 'thick') battle.style = 'knuckle';
            renderStyleTabs();
            renderHand();
            updateBalatroFormulaBar(null);
          });
          return;
        }
        renderHand();
        updateBalatroFormulaBar(null);
      });
    });
  }

  function renderBattleRelicSlots() {
    const hostEl = $('battleRelicSlots');
    if (!hostEl) return;
    const equipped = state.relics || [];
    const slots = [];
    for (let i = 0; i < World.MAX_RELIC_SLOTS; i++) {
      const rid = equipped[i];
      const r = rid ? World.getRelicById(rid) : null;
      if (r) {
        const isX = r.kind === 'xmult';
        slots.push(`<div class="r-slot filled kind-${isX ? 'xmult' : 'add'}" id="bRelicSlot_${i}" data-ridx="${i}" title="${escapeHtml(r.name)}：${escapeHtml(r.desc)}">
          <span class="r-kind-dot">${isX ? '×' : '+'}</span>
          <span class="r-short">${escapeHtml(r.short || r.name.slice(0, 3))}</span>
        </div>`);
      } else {
        slots.push(`<div class="r-slot" id="bRelicSlot_${i}">${i < 3 ? '+加' : '×乘'}</div>`);
      }
    }
    hostEl.innerHTML = slots.join('');
    hostEl.onclick = () => {
      if (!sim?.simulating && !battle.cutsceneActive) openBattleIntelOverlay();
    };
  }

  /* ==================== 《小丑牌》灵魂结算演出：底栏 5 兄弟 ➔ 顶栏 5 信物 双排从左到右叮叮叮炸分！ ==================== */
  function bumpFormulaNode(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 155);
  }

  function setFormulaValues(chipsVal, addMultVal, xMultVal, finalDmgVal, bumpMask = {}) {
    const cEl = $('bChips');
    const mEl = $('bAddMult');
    const xEl = $('bXMult');
    const fEl = $('bFinalDmg');
    if (cEl) cEl.textContent = formatNum(Math.max(1, Math.round(chipsVal)));
    if (mEl) mEl.textContent = Number(addMultVal).toFixed(1);
    if (xEl) xEl.textContent = `×${Number(xMultVal).toFixed(2)}`;
    if (fEl) fEl.textContent = formatNum(Math.max(0, Math.round(finalDmgVal)));

    if (bumpMask.chips) bumpFormulaNode('bChips');
    if (bumpMask.mult) bumpFormulaNode('bAddMult');
    if (bumpMask.xmult) bumpFormulaNode('bXMult');
    if (bumpMask.total) bumpFormulaNode('bFinalDmg');
  }

  function formatPopBubbleLabel(step) {
    if (step?.label && String(step.label).trim()) {
      const compact = String(step.label).trim()
        .replace(/底劲/g, '底')
        .replace(/底分/g, '底')
        .replace(/倍率/g, '倍')
        .replace(/\s+/g, ' ');
      return compact.endsWith('!') ? compact : `${compact}!`;
    }
    const addC = Math.round(Number(step?.addChips) || 0);
    const addM = Number(step?.effectiveAddMult ?? step?.addMult) || 0;
    const xM = Number(step?.xMult) || 1;
    const qiB = Number(step?.qiBonus) || 0;

    if (xM > 1.001 && addC > 0) return `+${addC}底 ×${xM.toFixed(2)}!`;
    if (xM > 1.001 && addM > 0) return `+${addM.toFixed(1)}倍 ×${xM.toFixed(2)}!`;
    if (xM > 1.001) return `×${xM.toFixed(2)}!`;
    if (addC > 0 && addM > 0) return `+${addC}底 +${addM.toFixed(1)}倍!`;
    if (addM > 0) return `+${addM.toFixed(1)}倍率!`;
    if (addC > 0) return `+${addC}底分!`;
    if (qiB > 0) return `+${qiB.toFixed(1)}气!`;
    return '+助阵!';
  }

  function playStepSound(globalStepIdx, isXMult) {
    if (SFX && typeof SFX.bondStepPop === 'function') {
      SFX.bondStepPop(globalStepIdx, isXMult);
    } else if (SFX && typeof SFX.relicPing === 'function') {
      SFX.relicPing(globalStepIdx, isXMult);
    }
  }

  function playBalatroChainTally(stats, onComplete) {
    clearTallyPopTimers();
    const tally = stats?.tally || null;
    if (!tally) {
      updateBalatroFormulaBar(stats, true);
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    const isHunter = Boolean(stats.hunterActive || sim?.isHunterActive?.());
    const bondInfo = tally.bondInfo || World.evaluateCurrentBonds(state);
    syncBondBadgeUI(bondInfo, { flashOnChange: false });

    // 提取在席兄弟助阵步 benchSteps（排除仅记录主拍卡基础底分而无额外助阵词条的占位步）
    const activeSlotNow = typeof stats.activeSlot === 'number' ? stats.activeSlot : (state.activeSlot || 0);
    const rawBench = Array.isArray(tally.benchSteps) ? tally.benchSteps : [];
    const benchSteps = rawBench.filter((s) => {
      if (!s) return false;
      const hasGain = (Number(s.addChips) || 0) > 0 || (Number(s.addMult) || 0) > 0 || (Number(s.xMult) || 1) > 1.001 || (Number(s.qiBonus) || 0) > 0;
      if (s.isStriker || s.isMainStriker || (s.slotIdx === activeSlotNow && !s.isBenchAssist && !hasGain)) {
        return false;
      }
      return hasGain;
    });

    // 提取触发的顶栏 5 槽传世信物步 relicSteps
    const rawRelics = Array.isArray(tally.relicSteps) ? tally.relicSteps : [];
    const relicSteps = rawRelics
      .map((s, idx) => ({ ...s, _slotIdx: typeof s?.slotIdx === 'number' ? s.slotIdx : idx }))
      .filter((s) => s && s.triggered !== false && (
        (Number(s.addChips) || 0) > 0 ||
        (Number(s.addMult) || 0) > 0 ||
        (Number(s.xMult) || 1) > 1.001
      ));

    const finalChips = Math.max(1, Math.round(Number(tally.totalChips) || 20));
    const finalMult = Math.max(1, Number(tally.additiveMult) || 1);
    const finalXMult = Math.max(1, Number(tally.totalXMult) || 1);
    const finalDmg = Math.max(0, Math.round(Number(tally.finalDamage ?? stats.totalDamage) || 0));

    // 反推 Step 1 起手底盘，保证 Step1 ➔ Step2 ➔ Step3 逐项跳字终点与 finalDamage 100% 严丝合缝
    const sumBenchC = benchSteps.reduce((a, s) => a + (Number(s.addChips) || 0), 0);
    const sumBenchM = benchSteps.reduce((a, s) => a + (Number(s.addMult) || 0), 0);
    const prodBenchX = benchSteps.reduce((a, s) => a * ((Number(s.xMult) || 1) > 1.001 ? Number(s.xMult) : 1), 1);

    const sumRelicC = relicSteps.reduce((a, s) => a + (Number(s.addChips) || 0), 0);
    const sumRelicM = relicSteps.reduce((a, s) => a + (Number(s.effectiveAddMult ?? s.addMult) || 0), 0);
    const prodRelicX = relicSteps.reduce((a, s) => a * ((Number(s.xMult) || 1) > 1.001 ? Number(s.xMult) : 1), 1);

    let curChips = Math.max(1, Math.round(finalChips - sumBenchC - sumRelicC));
    let curMult = Math.max(1, Number((finalMult - sumBenchM - sumRelicM).toFixed(2)));
    let curXMult = Math.max(1, Number((finalXMult / Math.max(0.0001, prodBenchX * prodRelicX)).toFixed(3)));

    const totalChainSteps = benchSteps.length + relicSteps.length;
    const stepGap = isHunter
      ? 68
      : (totalChainSteps <= 0 ? 110 : clamp(Math.round(430 / Math.max(2, totalChainSteps + 1)), 74, 115));

    const row = $('balatroRow');
    const tagEl = $('bFormulaTag');
    $('aimGauge')?.classList.add('hidden');
    tagEl?.classList.remove('hidden');

    // ========== Step 1：顶栏【羁绊牌型徽章】脉冲点亮 + 蓝/红框起手底分倍率跳入 ==========
    triggerElementFlash($('bondBadgeBtn'), 'bond-flash');
    if (tagEl) {
      tagEl.textContent = totalChainSteps > 0
        ? `连跳×${totalChainSteps}步炸分!`
        : (stats.sweet ? '巧劲暴击 ×1.50!' : '起手结算!');
    }
    setFormulaValues(curChips, curMult, curXMult, Math.floor(curChips * curMult * curXMult), {
      chips: true,
      mult: true,
      xmult: curXMult > 1.01
    });

    let delayMs = totalChainSteps > 0 ? (isHunter ? 35 : 88) : 120;
    let pitchStep = 0;

    // ========== Step 2：底栏 5 席兄弟从左到右挨个向上弹起 12px 助阵 (.bond-pop) ==========
    benchSteps.forEach((step) => {
      const stepIdxCopy = pitchStep++;
      const t = setTimeout(() => {
        const addC = Number(step.addChips) || 0;
        const addM = Number(step.addMult) || 0;
        const xM = (Number(step.xMult) || 1) > 1.001 ? Number(step.xMult) : 1;
        const isX = Boolean(step.isXMult || xM > 1.001);

        curChips = Number.isFinite(step.afterChips) ? step.afterChips : (curChips + addC);
        curMult = Number.isFinite(step.afterAddMult) ? step.afterAddMult : Number((curMult + addM).toFixed(2));
        curXMult = Number.isFinite(step.afterXMult) ? step.afterXMult : Number((curXMult * xM).toFixed(3));

        const cardBtn = $(`handSlotBtn_${step.slotIdx}`) || document.querySelector(`#hand [data-slot="${step.slotIdx}"]`);
        if (cardBtn) {
          cardBtn.classList.remove('bond-pop');
          cardBtn.querySelectorAll('.bench-pop-bubble').forEach((n) => n.remove());
          void cardBtn.offsetWidth;
          cardBtn.classList.add('bond-pop');

          const bubble = document.createElement('span');
          bubble.className = `bench-pop-bubble ${isX ? 'is-xmult' : ''}`;
          bubble.textContent = formatPopBubbleLabel(step);
          cardBtn.appendChild(bubble);

          setTimeout(() => {
            cardBtn.classList.remove('bond-pop');
            bubble.remove();
          }, 620);
        }

        playStepSound(stepIdxCopy, isX);
        setFormulaValues(curChips, curMult, curXMult, Math.floor(curChips * curMult * curXMult), {
          chips: addC > 0,
          mult: addM > 0,
          xmult: isX,
          total: true
        });
      }, delayMs);
      tallyPopTimers.push(t);
      delayMs += stepGap;
    });

    // ========== Step 3：顶栏 5 槽传世信物 Joker 从左到右挨个剧烈弹跳连乘 ==========
    relicSteps.forEach((step) => {
      const stepIdxCopy = pitchStep++;
      const t = setTimeout(() => {
        const addC = Number(step.addChips) || 0;
        const addM = Number(step.effectiveAddMult ?? step.addMult) || 0;
        const xM = (Number(step.xMult) || 1) > 1.001 ? Number(step.xMult) : 1;
        const isX = Boolean(step.isXMult || step.kind === 'xmult' || xM > 1.001);

        curChips = Number.isFinite(step.afterChips) ? step.afterChips : (curChips + addC);
        curMult = Number.isFinite(step.afterAddMult) ? step.afterAddMult : Number((curMult + addM).toFixed(2));
        curXMult = Number.isFinite(step.afterXMult) ? step.afterXMult : Number((curXMult * xM).toFixed(3));

        const slotEl = $(`bRelicSlot_${step._slotIdx}`);
        if (slotEl) {
          slotEl.classList.remove('pop');
          slotEl.querySelectorAll('.r-pop-val').forEach((n) => n.remove());
          void slotEl.offsetWidth;
          slotEl.classList.add('pop');

          const popTag = document.createElement('span');
          popTag.className = 'r-pop-val';
          popTag.textContent = formatPopBubbleLabel(step);
          slotEl.appendChild(popTag);

          setTimeout(() => {
            slotEl.classList.remove('pop');
            popTag.remove();
          }, 620);
        }

        playStepSound(stepIdxCopy, isX);
        setFormulaValues(curChips, curMult, curXMult, Math.floor(curChips * curMult * curXMult), {
          chips: addC > 0,
          mult: addM > 0,
          xmult: isX,
          total: true
        });
      }, delayMs);
      tallyPopTimers.push(t);
      delayMs += stepGap;
    });

    // ========== Finale：红蓝火焰合体轰出 finalDamage 砸扣对手头顶大血条 ==========
    if (isHunter) {
      // 猎人态非阻塞：血条立刻响应不卡高频连拍，跳灯动画在 75ms 轨道上顺滑闪完
      const finT = setTimeout(() => {
        setFormulaValues(finalChips, finalMult, finalXMult, finalDmg, { total: true });
      }, delayMs);
      tallyPopTimers.push(finT);
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    battle.tallyAnimating = true;
    const finaleTimer = setTimeout(() => {
      battle.tallyAnimating = false;
      setFormulaValues(finalChips, finalMult, finalXMult, finalDmg, {
        chips: true,
        mult: true,
        xmult: finalXMult > 1.01,
        total: true
      });
      if (row) {
        row.classList.add('tally-finale-blast');
        setTimeout(() => row.classList.remove('tally-finale-blast'), 320);
      }
      const myth = tally.mythResonance || stats.mythResonance;
      if (tagEl) {
        if (myth) tagEl.textContent = `${myth.name} ×${Number(myth.xMult).toFixed(2)}!`;
        else if (totalChainSteps >= 3) tagEl.textContent = `${totalChainSteps}步连乘轰炸!`;
        else if (stats.sweet) tagEl.textContent = '巧劲暴击 ×1.50!';
      }
      if (typeof onComplete === 'function') onComplete();
    }, delayMs);
    tallyPopTimers.push(finaleTimer);
  }

  function updateBalatroFormulaBar(pvOrStats, animateFinal = false) {
    const row = $('balatroRow');
    if (!row) return;
    const st = getActiveStriker();
    const { stats: cardStats } = getCardDisplay(st.cardId, st.entry);

    const tally = pvOrStats?.tally || null;
    const bondInfo = tally?.bondInfo || World.evaluateCurrentBonds(state);
    syncBondBadgeUI(bondInfo, { flashOnChange: false });

    const chips = tally
      ? tally.totalChips
      : (cardStats.chips + (bondInfo.bondBaseChips || 0));
    const addMult = tally
      ? Number(tally.additiveMult).toFixed(1)
      : (1.0 + (bondInfo.bondBaseMult || 0)).toFixed(1);
    const xMult = tally
      ? Number(tally.totalXMult).toFixed(2)
      : (Phys.computeComboXMult ? Phys.computeComboXMult(battle.combo).toFixed(2) : '1.00');
    const finalDmg = tally
      ? tally.finalDamage
      : Math.floor(chips * Number(addMult) * Number(xMult));

    $('bChips').textContent = formatNum(chips);
    $('bAddMult').textContent = addMult;
    $('bXMult').textContent = `×${xMult}`;

    if (animateFinal && Cine?.animateCount) {
      bumpFormulaNode('bChips');
      bumpFormulaNode('bAddMult');
      bumpFormulaNode('bXMult');
      bumpFormulaNode('bFinalDmg');
      Cine.animateCount($('bFinalDmg'), 0, finalDmg, 240, (v) => formatNum(Math.round(v)), { sound: false });
    } else {
      $('bFinalDmg').textContent = formatNum(finalDmg);
    }

    const isSweet = Boolean(pvOrStats?.sweet);
    const myth = tally?.mythResonance || pvOrStats?.mythResonance || null;
    row.classList.toggle('is-sweet', isSweet);
    row.classList.toggle('myth-fire', Boolean(myth));

    const gauge = $('aimGauge');
    const caps = $('bondCapsules');
    const tagEl = $('bFormulaTag');
    if (dragAim && pvOrStats && pvOrStats.anchor && !animateFinal) {
      gauge.classList.remove('hidden');
      caps?.classList.add('hidden');
      const band = pvOrStats.sweetBand || Phys.SWEET_BAND_DEFAULT || [0.72, 0.88];
      $('gaugeSweet').style.left = `${Math.round(band[0] * 100)}%`;
      $('gaugeSweet').style.width = `${Math.max(8, Math.round((band[1] - band[0]) * 100))}%`;
      const pct = clamp(Math.round((pvOrStats.power || 0) * 100), 0, 100);
      $('gaugeFill').style.width = `${pct}%`;
      $('gaugePin').style.left = `calc(${pct}% - 2px)`;
      if (tagEl) {
        tagEl.textContent = isSweet ? '松手触发巧劲 ×1.50!' : `预估掀 ${pvOrStats.estimatedFlips || 0} 张`;
      }
    } else {
      gauge.classList.add('hidden');
      caps?.classList.remove('hidden');
      if (tagEl) {
        if (myth) {
          tagEl.textContent = `${myth.name} ×${Number(myth.xMult).toFixed(2)}`;
        } else if (sim?.isHunterActive?.()) {
          tagEl.textContent = '狂点井盖 · 5卡轮转!';
        } else if (isSweet && animateFinal) {
          tagEl.textContent = '巧劲暴击 ×1.50!';
        } else {
          const styleName = World.STYLE_META[battle.style]?.name || '拱掌';
          tagEl.textContent = `${styleName} · 下半屏拉线瞄翘边`;
        }
      }
    }
  }

  function updateBattleHUD() {
    if (!battle.config) return;
    const cfg = battle.config;
    $('kidAvatarImg').src = rivalPortraitUrl(cfg.avatarIdx);
    $('kidName').textContent = cfg.kid;
    $('stageCodeTag').textContent = cfg.code;
    $('riskyTag').classList.toggle('hidden', !battle.isRisky);

    const hpPct = battle.bossMaxHp > 0 ? clamp((battle.bossHp / battle.bossMaxHp) * 100, 0, 100) : 0;
    $('bossHpText').textContent = `${formatNum(battle.bossHp)} / ${formatNum(battle.bossMaxHp)}`;
    $('bossHpFill').style.width = `${hpPct.toFixed(2)}%`;
    setTimeout(() => {
      const delayEl = $('bossHpDelayFill');
      if (delayEl) delayEl.style.width = `${hpPct.toFixed(2)}%`;
    }, 90);

    const bestConqueredPct = state.bestProgress?.[battle.nodeId] || 0;
    const ghostPin = $('bossGhostPin');
    if (bestConqueredPct > 0 && bestConqueredPct < 100) {
      const remainGhostPct = clamp(100 - bestConqueredPct, 0, 100);
      ghostPin.style.left = `${remainGhostPct}%`;
      ghostPin.classList.remove('hidden');
    } else {
      ghostPin.classList.add('hidden');
    }

    const hunterOn = Boolean(sim?.isHunterActive?.());
    const shotsBox = $('shotsBox');
    if (hunterOn) {
      shotsBox.classList.add('hunter-on');
      shotsBox.classList.remove('comeback');
      $('shotsPrefix').textContent = '猎人';
      $('shotsLeftNum').textContent = (sim.hunter.remainSec || 0).toFixed(1);
      $('shotsUnit').textContent = '秒';
    } else {
      shotsBox.classList.remove('hunter-on');
      shotsBox.classList.toggle('comeback', isComebackActive());
      $('shotsPrefix').textContent = isComebackActive() ? '绝境' : '剩';
      $('shotsLeftNum').textContent = String(battle.shotsLeft);
      $('shotsUnit').textContent = '拍';
    }

    const comboPill = $('comboPill');
    if (battle.combo >= 2) {
      const cMult = Phys.computeComboXMult ? Phys.computeComboXMult(battle.combo) : 1.2;
      comboPill.textContent = `${battle.combo}连 ×${cMult.toFixed(2)}`;
      comboPill.classList.remove('hidden');
    } else {
      comboPill.classList.add('hidden');
    }

    const potVal = (state.pot?.mao || 0) + battle.bonusPotMao;
    $('battlePotNum').textContent = potVal > 0 ? `彩池 ${formatMoney(potVal)}` : `赏 ${formatMoney(cfg.rewardMao)}`;
    $('battlePotBox').classList.toggle('has-pot', potVal > 0);

    const liveCrowd = World.getCrowdCount(state, battle.nodeId);
    $('battleLiveText').textContent = World.formatCrowdCount(liveCrowd);
    $('battleLivePill').classList.toggle('is-global-live', cfg.act >= 4 || liveCrowd >= 10000000);

    const qiFloor = Math.floor(battle.qi + 0.001);
    $('qiNumText').textContent = `${Number.isInteger(battle.qi) ? battle.qi : battle.qi.toFixed(1)}/6`;
    const pips = $('qiMeter').querySelectorAll('i');
    pips.forEach((pip, idx) => {
      pip.classList.toggle('filled', idx < qiFloor);
      pip.classList.toggle('full-blaze', qiFloor >= 6);
    });

    const steadyBtn = $('steadyBtn');
    const hunterBtn = $('hunterBtn');
    const canSteady = !hunterOn && !battle.ended && battle.qi >= 3;
    steadyBtn.disabled = !canSteady;
    steadyBtn.classList.toggle('ready', canSteady);

    if (hunterOn) {
      hunterBtn.disabled = false;
      hunterBtn.classList.remove('ready');
      hunterBtn.classList.add('active');
      hunterBtn.querySelector('.hunter-main').textContent = `★ ${(sim.hunter.remainSec || 0).toFixed(1)}秒 狂轰!`;
      $('hunterSubText').textContent = `5卡轮转 · ${sim.hunter.combo || 1}连击`;
    } else {
      const canHunter = !battle.ended && battle.qi >= 6;
      hunterBtn.disabled = !canHunter;
      hunterBtn.classList.remove('active');
      hunterBtn.classList.toggle('ready', canHunter);
      hunterBtn.querySelector('.hunter-main').textContent = '★10秒猎人!';
      const ext = hasExtendedHunterRelic();
      $('hunterSubText').textContent = canHunter
        ? `点开${ext ? '12' : '10'}秒5卡狂拍!`
        : '满6格5卡轮转';
    }
  }

  /* ==================== 井盖围观实时弹幕 ==================== */
  function clearCrowdCheers() {
    const track = $('crowdCheerTrack');
    if (track) track.innerHTML = '';
  }

  function spawnCrowdCheer(eventType = 'default') {
    const track = $('crowdCheerTrack');
    if (!track || ui.view !== 'battle') return;
    if (track.children.length >= 3) track.firstElementChild?.remove();
    const text = Story.getCrowdCheer(eventType, { act: battle.config?.act || 1 });
    const bar = document.createElement('div');
    const col = ['true_name', 'hunter', 'bond_chain', 'scroll_up'].includes(eventType)
      ? '#FFD43B'
      : eventType === 'sweet' ? '#3CE8D5' : '#E60012';
    bar.className = 'crowd-barrage';
    bar.style.setProperty('--cheer-c', col);
    bar.innerHTML = `<b>${battle.config?.act >= 4 ? '直播' : '围观'}</b>${escapeHtml(text)}`;
    track.appendChild(bar);
    setTimeout(() => bar.remove(), 3500);
  }

  /* ==================== 下半屏 1.45× 相对位移虚拟拉线瞄准 + 10 秒猎人 5 卡极速点划 ==================== */
  function computeErgonomicAim(downPt, curPt) {
    const padScale = 1.45;
    const rawDx = (curPt.x - downPt.x) * padScale;
    const rawDy = (curPt.y - downPt.y) * padScale;
    const lidR = Phys.LID_RADIUS || 172;
    const inManhole = Math.hypot(downPt.x, downPt.y) <= lidR + 14;

    if (inManhole) {
      const anchor = {
        x: clamp(downPt.x, -lidR + 8, lidR - 8),
        y: clamp(downPt.y, -lidR + 8, lidR - 8)
      };
      return {
        anchor,
        pull: { x: anchor.x + rawDx, y: anchor.y + rawDy },
        style: battle.style
      };
    }

    if (battle.tutorialStep === 1 && sim?.getTutorialTargetPoint) {
      const tutPt = sim.getTutorialTargetPoint();
      if (tutPt) {
        return {
          anchor: { x: tutPt.x, y: tutPt.y },
          pull: { x: tutPt.x + rawDx, y: tutPt.y + rawDy },
          style: battle.style
        };
      }
    }

    const targets = getRemainTargets();
    if (!targets.length) {
      const vAim = sim.virtualPadToAim(downPt, curPt, padScale);
      return { ...vAim, style: battle.style };
    }

    const mappedX = clamp(downPt.x * 1.35, -lidR + 20, lidR - 20);
    let chosen = targets[0];
    let bestScore = Infinity;
    for (const c of targets) {
      const gap = Phys.bestGapEdge ? Phys.bestGapEdge(c, sim.cards, sim.hasRidges) : { lift: 8 };
      const sc = Math.abs(c.x - mappedX) * 1.15 + c.y * 0.15 - gap.lift * 1.2;
      if (sc < bestScore) {
        bestScore = sc;
        chosen = c;
      }
    }

    const pullLen = Math.hypot(rawDx, rawDy);
    let anchorX = chosen.x;
    let anchorY = chosen.y;
    if (pullLen > 6) {
      const dirX = -rawDx / pullLen;
      const dirY = -rawDy / pullLen;
      anchorX = clamp(chosen.x - dirX * 17, -lidR + 10, lidR - 10);
      anchorY = clamp(chosen.y - dirY * 17, -lidR + 10, lidR - 10);
    } else if (Phys.bestGapEdge) {
      const gap = Phys.bestGapEdge(chosen, sim.cards, sim.hasRidges);
      if (gap?.info) {
        anchorX = clamp(gap.info.wx + gap.info.nx * 16, -lidR + 10, lidR - 10);
        anchorY = clamp(gap.info.wy + gap.info.ny * 16, -lidR + 10, lidR - 10);
      }
    }

    return {
      anchor: { x: anchorX, y: anchorY },
      pull: { x: anchorX + rawDx, y: anchorY + rawDy },
      style: battle.style
    };
  }

  function bindTableInput() {
    const cv = $('field');
    if (!cv) return;

    cv.addEventListener('pointerdown', (e) => {
      if (ui.view !== 'battle' || battle.ended || battle.cutsceneActive || Cine?.isBusy?.()) return;
      if (e.button !== undefined && e.button !== 0) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}

      const pt = sim.screenToTable(e.clientX, e.clientY);

      if (sim.isHunterActive()) {
        hunterPointer = { id: e.pointerId, start: pt, firedOnMove: false };
        return;
      }

      if (sim.simulating || battle.tallyAnimating || battle.shotsLeft <= 0) return;

      const striker = getActiveStriker();
      if (World.isCardDisguised(striker.cardId) && !World.isCardAwakened(state, striker.cardId)) {
        triggerTrueNameAwakening(striker.cardId, { inBattle: true });
        return;
      }

      dragAim = { pointerId: e.pointerId, downPt: pt, curPt: pt };
      $('view-battle').classList.add('aiming');
    });

    cv.addEventListener('pointermove', (e) => {
      if (ui.view !== 'battle' || battle.ended) return;

      if (sim.isHunterActive() && hunterPointer && hunterPointer.id === e.pointerId && !hunterPointer.firedOnMove) {
        const cur = sim.screenToTable(e.clientX, e.clientY);
        const dx = cur.x - hunterPointer.start.x;
        const dy = cur.y - hunterPointer.start.y;
        if (Math.hypot(dx, dy) >= 24) {
          hunterPointer.firedOnMove = true;
          const lidR = Phys.LID_RADIUS || 172;
          const tx = Math.hypot(hunterPointer.start.x, hunterPointer.start.y) <= lidR
            ? hunterPointer.start.x
            : clamp(hunterPointer.start.x * 1.3, -120, 120);
          const ty = Math.hypot(hunterPointer.start.x, hunterPointer.start.y) <= lidR
            ? hunterPointer.start.y
            : 0;
          sim.fireHunterQuickSlap(tx, ty, true, { x: dx, y: dy });
        }
        return;
      }

      if (!dragAim || dragAim.pointerId !== e.pointerId) return;
      dragAim.curPt = sim.screenToTable(e.clientX, e.clientY);
      const aim = computeErgonomicAim(dragAim.downPt, dragAim.curPt);
      const pv = Phys.evaluateShot(sim, aim, getActiveStriker(), getShotOpts());
      sim.preview = pv;
      updateBalatroFormulaBar(pv, false);
    });

    const finishPointer = (e, cancelled = false) => {
      if (sim.isHunterActive() && hunterPointer && hunterPointer.id === e.pointerId) {
        if (!cancelled && !hunterPointer.firedOnMove) {
          const cur = sim.screenToTable(e.clientX, e.clientY);
          const lidR = Phys.LID_RADIUS || 172;
          let tx = cur.x;
          let ty = cur.y;
          if (Math.hypot(tx, ty) > lidR) {
            const t = getRemainTargets()[0];
            tx = t ? t.x : 0;
            ty = t ? t.y : 0;
          }
          sim.fireHunterQuickSlap(tx, ty, false);
        }
        hunterPointer = null;
        return;
      }

      if (!dragAim || dragAim.pointerId !== e.pointerId) return;
      const aim = computeErgonomicAim(dragAim.downPt, dragAim.curPt);
      dragAim = null;
      $('view-battle').classList.remove('aiming');
      sim.preview = null;

      if (cancelled || battle.ended || sim.simulating || battle.tallyAnimating || battle.shotsLeft <= 0) {
        updateBalatroFormulaBar(null);
        return;
      }

      const striker = getActiveStriker();
      const shotOpts = getShotOpts();
      const pv = Phys.evaluateShot(sim, aim, striker, shotOpts);
      if (!pv.valid) {
        updateBalatroFormulaBar(null);
        return;
      }

      battle._holdBossForTutHunter = Boolean(
        battle.nodeId === 'n1_aman' &&
        !state.tutorialDone &&
        battle.tutorialStep === 2 &&
        !battle.hunterUsed
      );

      battle.shotsUsed += 1;
      battle.shotsLeft = Math.max(0, battle.shotsLeft - 1);
      sim.executeShot(aim, striker, {
        ...shotOpts,
        shotsUsed: battle.shotsUsed - 1,
        shotsLeft: battle.shotsLeft + 1
      });
      updateBattleHUD();
    };

    cv.addEventListener('pointerup', (e) => finishPointer(e, false));
    cv.addEventListener('pointercancel', (e) => finishPointer(e, true));
  }

  /* ==================== 激活 10 秒猎人时刻（5 席顺时针轮转） & 3 格气稳盘+1拍 ==================== */
  function activateSteadyPlusOne() {
    if (battle.ended || battle.cutsceneActive || sim?.isHunterActive?.() || battle.qi < 3) return;
    clearBuzzerWindow();
    battle.qi = Math.max(0, Number((battle.qi - 3).toFixed(2)));
    battle.shotsLeft += 1;
    sim.shotsLeft = battle.shotsLeft;
    sim.hotRimActive = battle.shotsLeft <= 2;
    sim.stabilizeBoard(10);
    updateBattleHUD();
    toast('稳盘 +1 拍 · 全桌敌卡震翘 +10°！', 1800);
  }

  function activateHunterMode() {
    if (battle.ended || battle.cutsceneActive || sim?.isHunterActive?.() || battle.qi < 6) return;
    clearBuzzerWindow();
    clearTallyPopTimers();
    battle.tallyAnimating = false;
    battle._holdBossForTutHunter = false;

    for (const cid of state.handIds) {
      if (World.isCardDisguised(cid) && !World.isCardAwakened(state, cid)) {
        World.awakenTrueName(state, cid);
      }
    }
    Cards.clearTextureCache?.();
    syncBondBadgeUI(null, { flashOnChange: false });

    battle.qi = 0;
    battle.hunterUsed = true;
    battle.hunterRotSlot = 0;
    if (battle.tutorialStep === 3) {
      hideBattleInlineBubble();
    }

    const handStrikers = getHandStrikers();
    const dur = hasExtendedHunterRelic() ? 12.0 : 10.0;

    spawnCrowdCheer('hunter');
    renderHand();

    sim.startHunterMode({
      durationSec: dur,
      handCards: handStrikers,
      lineupEntries: World.buildLineupEntries(state),
      bondLevels: World.sanitizeBondLevels(state.bondLevels),
      orderedRelics: (state.relics || []).slice(),
      tools: state.tools || {},
      potMao: (state.pot?.mao || 0) + battle.bonusPotMao,
      isRisky: battle.isRisky,
      shotsUsed: battle.shotsUsed,
      shotsLeft: battle.shotsLeft,
      bossMaxHp: battle.bossMaxHp,
      bossHp: battle.bossHp,
      combo: Math.max(1, battle.combo),
      onHunterTick: (_remainSec, combo, nextSlotIdx) => {
        battle.combo = combo;
        if (battle.hunterRotSlot !== nextSlotIdx) {
          battle.hunterRotSlot = nextSlotIdx;
          renderHand();
        }
        updateBattleHUD();
      },
      onHunterEnd: (_summary) => {
        battle.hunterRotSlot = -1;
        renderHand();
        updateBattleHUD();
        updateBalatroFormulaBar(null);
        if (!battle.ended) {
          if (battle.bossHp <= 0) {
            finishBattleWin();
          } else if (battle.shotsLeft <= 0) {
            finishBattleLoss();
          } else if (getRemainTargets().length === 0) {
            sim.refillFormation({ force: true, reason: 'post_hunter' });
          }
        }
      }
    });
    updateBattleHUD();
  }

  /* ==================== 单拍物理结算回调：双排从左到右连环跳分 ➔ 砸扣对手大血条 ➔ 补阵 / 胜负 ==================== */
  function handleShotSettled(stats) {
    if (!stats || battle.ended) return;

    const tally = stats.tally || { finalDamage: stats.totalDamage || 0, benchSteps: [], relicSteps: [] };
    const shotDmg = Math.max(0, Math.round(tally.finalDamage ?? stats.totalDamage ?? 0));

    const usedId = stats.usedCard?.cardId || stats.usedCard?.id || getActiveStriker().cardId;
    if (usedId) {
      if (!battle.cardContributions[usedId]) {
        battle.cardContributions[usedId] = { flips: 0, totalDmg: 0, bestDmg: 0 };
      }
      battle.cardContributions[usedId].flips += stats.flippedCount || 0;
      battle.cardContributions[usedId].totalDmg += shotDmg;
      battle.cardContributions[usedId].bestDmg = Math.max(battle.cardContributions[usedId].bestDmg, shotDmg);
    }

    battle.flipsTotal += stats.flippedCount || 0;
    if (stats.interruptedIntent) battle.interruptsTotal += 1;
    if (stats.sweet) battle.sweetHits += 1;
    if ((stats.flippedCount || 0) > battle.maxSingleFlip) battle.maxSingleFlip = stats.flippedCount;
    if (shotDmg > battle.maxShotDmg) battle.maxShotDmg = shotDmg;
    if (stats.bonusPotMao > 0) battle.bonusPotMao += stats.bonusPotMao;

    if (stats.hunterActive) {
      battle.combo = stats.hunterCombo || battle.combo;
    } else {
      if (stats.comboGain > 0) battle.combo += stats.comboGain;
      else if (stats.comboGain < 0) battle.combo = 0;
      battle.qi = clamp(Number((battle.qi + (stats.qiGain || 0)).toFixed(2)), 0, 6);
    }

    // 计算目标剩余气血（1-1 首战未完成教学前分段保底锁血，确保玩家完整体验：1.翘边连跳 -> 2.当面唤出真名 -> 3.满气10秒猎人！）
    let nextHp = Math.max(0, battle.bossHp - shotDmg);
    if (battle._holdBossForTutHunter) {
      const hasUnawakenedInHand = state.handIds.some((id) => World.isCardDisguised(id) && !World.isCardAwakened(state, id));
      if (battle.tutorialStep === 1) {
        const floorHp1 = Math.max(260, Math.round(battle.bossMaxHp * 0.46));
        if (nextHp < floorHp1) nextHp = floorHp1;
      } else if (battle.tutorialStep === 2) {
        if (hasUnawakenedInHand) {
          const floorHpWaitAwaken = Math.max(220, Math.round(battle.bossMaxHp * 0.32));
          if (nextHp < floorHpWaitAwaken) nextHp = floorHpWaitAwaken;
        } else {
          const floorHpForHunter = Math.max(120, Math.min(220, Math.round(battle.bossMaxHp * 0.16)));
          if (nextHp < floorHpForHunter) nextHp = floorHpForHunter;
          battle._holdBossForTutHunter = false;
          battle.qi = 6;
        }
      } else if (nextHp <= 0) {
        nextHp = 95;
        battle._holdBossForTutHunter = false;
        battle.qi = 6;
      }
      sim.setBossHp(nextHp, battle.bossMaxHp);
      sim._battleEnded = false;
    } else {
      sim.setBossHp(nextHp, battle.bossMaxHp);
    }
    const prevHp = battle.bossHp;
    battle.dealtDamage += (prevHp - nextHp);
    battle.bossHp = nextHp;

    // 先刷新底栏状态（保留 DOM 供 Step 2 卡片逐个弹跳）
    renderHand();

    const chainStepsCount = (tally.benchSteps?.length || 0) + (tally.relicSteps?.length || 0);

    // 执行灵魂双排连跳演出，在合体轰出 finalDamage 瞬间砸扣对手大血条并判定胜负！
    playBalatroChainTally(stats, () => {
      if (battle.ended && battle.bossHp > 0) return;

      const hpBox = $('bossHpBox');
      if (hpBox && shotDmg > 0) {
        hpBox.classList.remove('hit-flash');
        void hpBox.offsetWidth;
        hpBox.classList.add('hit-flash');
        setTimeout(() => hpBox.classList.remove('hit-flash'), 240);
      }
      updateBattleHUD();

      if (tally.mythResonance) spawnCrowdCheer('myth');
      else if (chainStepsCount >= 3) spawnCrowdCheer('bond_chain');
      else if (stats.interruptedIntent) spawnCrowdCheer('interrupt');
      else if (stats.sweet) spawnCrowdCheer('sweet');
      else if ((stats.flippedCount || 0) >= 2) spawnCrowdCheer('multi_flip');

      // 1. 轰穿对手总气血 -> 获胜！
      if (battle.bossHp <= 0) {
        if (sim.isHunterActive()) sim.stopHunterMode('boss_defeated');
        finishBattleWin();
        return;
      }

      if (stats.hunterActive || sim.isHunterActive()) {
        return;
      }

      // 2. 清台但 Boss 未倒 -> 自动补阵追击！
      if (getRemainTargets().length === 0 && battle.bossHp > 0) {
        sim.refillFormation({ force: true, reason: 'wave_clear' });
      } else {
        sim.advanceEnemyIntent();
      }

      // 3. 1-1 首战 3 步教学自动推进
      if (battle.nodeId === 'n1_aman' && !state.tutorialDone) {
        const hasUnawakened = state.handIds.some((id) => World.isCardDisguised(id) && !World.isCardAwakened(state, id));
        if (battle.tutorialStep === 1) {
          setBattleTutorialStep(2);
          if (hasUnawakened) {
            toast('点底部发烫的古装手牌，当场唤出华夏真名！', 2400);
          }
        } else if (battle.tutorialStep === 2) {
          if (!hasUnawakened) {
            battle.qi = 6;
            battle._holdBossForTutHunter = false;
            setBattleTutorialStep(3);
          } else {
            toast('先点一下手牌里那张《摇扇村夫》唤出真名！', 2200);
          }
        }
      }

      updateBattleHUD();

      // 4. 拍数耗尽判定（含 1.8s 压哨拔栓保护窗）
      if (battle.shotsLeft <= 0 && battle.bossHp > 0) {
        if (battle.qi >= 6 || battle.qi >= 3) {
          battle.buzzerActive = true;
          if (battle.qi >= 6) $('hunterBtn')?.classList.add('buzzer-guard');
          else $('steadyBtn')?.classList.add('buzzer-guard');
          SFX.telegraphWarn();
          toast(
            battle.qi >= 6
              ? '压哨满气！1.8秒内快点右下【★10秒猎人!】逆天翻盘！'
              : '压哨余气！1.8秒内快点右下【稳盘+1拍】续命！',
            1850
          );
          battle.buzzerTimer = setTimeout(() => {
            battle.buzzerTimer = null;
            battle.buzzerActive = false;
            $('hunterBtn')?.classList.remove('buzzer-guard');
            $('steadyBtn')?.classList.remove('buzzer-guard');
            if (!battle.ended && !sim.isHunterActive() && battle.shotsLeft <= 0 && battle.bossHp > 0) {
              finishBattleLoss();
            }
          }, 1850);
        } else {
          finishBattleLoss();
        }
      }
    });
  }

  /* ==================== 胜利闭环：ALL-OUT 定格 -> 1屏战绩&彩池 -> #5 三选一(信物+兵书+贴纸) -> #18 幕间 ==================== */
  function stopVictoryCounters(commitFinal) {
    while (activeVictoryCounters.length) {
      const c = activeVictoryCounters.pop();
      try { c.cancel?.(commitFinal); } catch (_) {}
    }
  }

  function finishBattleWin() {
    if (battle.ended) return;
    battle.ended = true;
    battle.tallyAnimating = false;
    clearBuzzerWindow();
    hideBattleInlineBubble();

    const cfg = battle.config;
    const baseEarned = cfg.rewardMao + battle.bonusPotMao;
    const winInfo = World.recordBattleWin(state, battle.nodeId, {
      risky: battle.isRisky,
      shotsMax: battle.shotsMax,
      shotsUsed: Math.max(1, battle.shotsUsed),
      shotsLeft: battle.shotsLeft,
      sweetHits: battle.sweetHits,
      maxSingleFlip: battle.maxSingleFlip,
      maxShotDmg: battle.maxShotDmg,
      flips: battle.flipsTotal,
      interrupts: battle.interruptsTotal,
      hunterUsed: battle.hunterUsed,
      endQi: battle.qi,
      activeCardId: getActiveStriker().cardId,
      cardContributions: battle.cardContributions
    });
    const potInfo = World.addWinToPot(state, baseEarned);
    lastVictoryReport = { cfg, winInfo, potInfo, baseEarned };
    syncGlobalUI();

    const showPostAndSummary = () => {
      const postScene = winInfo?.isFirstClear ? Story.getPostScene(battle.nodeId, state) : null;
      if (postScene && postScene.frames.length > 0) {
        playComicScene(postScene, () => {
          openVictoryOverlay(cfg, winInfo, potInfo);
        });
      } else {
        openVictoryOverlay(cfg, winInfo, potInfo);
      }
    };

    if (Cine?.allOutFinish) {
      Cine.allOutFinish({
        title: cfg.act >= 4 ? '神擂轰穿!' : '炸穿全场!',
        sub: `${cfg.code} ${cfg.kid} · ${formatNum(cfg.bossMaxHp)} 守势攻克`,
        loserLine: cfg.winLine || ''
      }).then(showPostAndSummary);
    } else {
      SFX.awaken();
      showPostAndSummary();
    }
  }

  function openVictoryOverlay(cfg, winInfo, potInfo) {
    stopVictoryCounters(false);
    const gInfo = winInfo.gradeInfo;
    const comment = winInfo.hotComments?.[0] || { author: '围观牌友', tag: '现场热评', likes: 88, text: '双排连乘一掌清穿，太猛了！' };

    const badgesHtml = (gInfo.badges || []).map((b) => `<span class="p5-vic-badge-chip">${escapeHtml(b)}</span>`).join('');
    const newsParts = [];
    if (winInfo.droppedTool === 'magnetWrench') newsParts.push('获得【磁石扳手】（扣角撬边+5° & 可去小卖部撬老院重铁井盖）');
    if (winInfo.droppedTool === 'voltCutter') newsParts.push('获得【紫电裁卡刀】（斜切破膜+35% & 可去小卖部切老铁箱）');
    if (winInfo.giftedPackId) newsParts.push('馆主陆峥赠予【第4包·馆主奇物匣】');
    if (winInfo.scarUpdate?.newBossKill) newsParts.push(`卡牌铭刻永久战痕【斩·${winInfo.scarUpdate.newBossKill}】`);
    const newsText = newsParts.length ? newsParts.join(' · ') : `小卖部已刷新传世信物与兵书策论 · 同幕继承余气 ${state.carryOverQi}/6`;

    $('overlay').innerHTML = `<div class="p5-victory-layer" id="victoryLayer">
      <div class="p5-vic-starburst"></div>
      <div class="p5-vic-slash-bg"></div>
      <img class="p5-vic-hero" src="assets/v5-hero-victory.webp" alt="">

      <div class="p5-vic-content">
        <div class="p5-vic-header">
          <div class="p5-vic-banner">
            <span class="p5-vic-kicker">战局大捷 · ${escapeHtml(cfg.code)} 攻克</span>
            <div class="p5-vic-title-wrap">${ransomHtml(`${cfg.kid}败北!`, 0)}</div>
            <div class="p5-vic-sub">${escapeHtml(cfg.winLine || '一掌定乾坤！')}</div>
          </div>

          <div class="p5-grade-wrap ${gradeCssClass(gInfo.grade)}">
            ${winInfo.isNewBestGrade ? '<span class="p5-grade-newbest">新纪录!</span>' : ''}
            <div class="p5-grade-diamond"></div>
            <span class="p5-grade-letter">${escapeHtml(gInfo.grade)}</span>
            <span class="p5-grade-label">${escapeHtml(gInfo.label)}</span>
          </div>
        </div>

        <div class="p5-vic-badges">${badgesHtml}</div>

        <div class="p5-vic-stats">
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">单拍最高神伤</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num gold" id="vicMaxDmg">0</b></span>
          </div>
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">总破敌守势 / 掀卡</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num cyan">${formatNum(cfg.bossMaxHp)} · 掀翻 ${battle.flipsTotal} 张</b></span>
          </div>
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">现场热度飙升</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num">${escapeHtml(World.formatCrowdCount(winInfo.crowdCount))}</b></span>
          </div>
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">连胜彩池 (×${potInfo.mult.toFixed(1)})</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num gold">${formatMoney(potInfo.mao)}</b></span>
          </div>
        </div>

        <div class="p5-vic-bottom-stack">
          <div class="p5-vic-comment">
            <div class="p5-vic-comment-head">
              <em>${escapeHtml(comment.tag || '热评')}</em>
              <span>@${escapeHtml(comment.author || '观众')}</span>
            </div>
            <p>${escapeHtml(comment.text || '')}</p>
          </div>
          <div class="p5-vic-news"><b>战果快讯：</b>${escapeHtml(newsText)}</div>

          <div class="p5-vic-actions">
            <button type="button" class="simple-btn ivory" id="vicBankBtn">揣兜落袋 (${formatMoney(potInfo.mao)})</button>
            <button type="button" class="simple-btn sun" id="vicKeepPotBtn">押彩池冲 ×${potInfo.nextMult.toFixed(1)}</button>
          </div>
        </div>
      </div>
    </div>`;

    if (Cine?.animateCount) {
      activeVictoryCounters.push(
        Cine.animateCount($('vicMaxDmg'), 0, battle.maxShotDmg, 460, (v) => formatNum(Math.round(v)))
      );
    } else {
      $('vicMaxDmg').textContent = formatNum(battle.maxShotDmg);
    }

    const proceedToDraft = (bankNow) => {
      stopVictoryCounters(true);
      if (bankNow && state.pot?.mao > 0) {
        const b = World.bankPot(state);
        SFX.bankPot();
        toast(`稳妥落袋 +${formatMoney(b.bankedMao)}！可去沈婆婆柜台买珍藏包与兵书！`, 2300);
      } else {
        playP5Click();
      }
      syncGlobalUI();
      openDraftOverlay(() => {
        runPostWinSequence(winInfo);
      });
    };

    $('vicBankBtn').addEventListener('click', () => proceedToDraft(true));
    $('vicKeepPotBtn').addEventListener('click', () => proceedToDraft(false));
  }

  /* ==================== #5 战后三选一：1 契合传世信物 + 1 兵书策论(Planet) + 1 改卡贴纸 ==================== */
  function openDraftOverlay(onDone) {
    const choices = World.rollDraftChoices(state);

    const renderChoices = () => {
      const cardsHtml = choices.map((ch, idx) => {
        const isRelic = ch.type === 'relic';
        const isScroll = ch.type === 'scroll';
        const relicObj = isRelic ? World.getRelicById(ch.relicId) : null;

        let visualHtml = '';
        if (isRelic) {
          visualHtml = renderRelicBadgeHtml(relicObj, 42);
        } else if (isScroll) {
          visualHtml = `<div class="draft-scroll-art"><img src="assets/scroll-war.webp" alt=""></div>`;
        } else {
          visualHtml = `<div class="draft-emblem" style="--emblem-c:${escapeHtml(ch.color || '#FFD43B')}"><svg><use href="${ch.type === 'mod' ? '#wrench' : '#star'}"></use></svg></div>`;
        }

        return `<button type="button" class="draft-card type-${escapeHtml(ch.type)} ${ch.relicKind === 'xmult' ? 'kind-xmult' : ''}" data-draft-idx="${idx}">
          ${visualHtml}
          <div class="draft-body">
            <div class="draft-kicker">
              <em style="${isScroll ? 'background:var(--p5-gold);color:var(--p5-black)' : ''}">${escapeHtml(ch.badge || '奖励')}</em>
              <span>${escapeHtml(ch.categoryLabel || '')}</span>
            </div>
            <b>${escapeHtml(ch.title)}</b>
            <small>${escapeHtml(ch.subtitle ? `${ch.subtitle} · ` : '')}${escapeHtml(ch.desc)}</small>
          </div>
        </button>`;
      }).join('');

      $('overlay').innerHTML = `<div class="layer" id="draftLayer">
        <section class="panel">
          <h1>战利品三选一</h1>
          <p class="draft-sub">传世信物 (${(state.relics || []).length}/5) · 选【兵书策论】当场永久升级阵营羁绊 Lv！</p>
          <div class="draft-list">${cardsHtml}</div>
        </section>
      </div>`;

      $('overlay').querySelectorAll('[data-draft-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = choices[Number(btn.dataset.draftIdx)];
          if (!picked) return;
          playChooseSound();
          const res = World.applyDraftChoice(state, picked);
          if (res.needReplace) {
            openRelicReplaceOverlay(picked.relicId, () => {
              closeOverlay();
              syncGlobalUI();
              if (typeof onDone === 'function') onDone();
            });
            return;
          }
          closeOverlay();
          syncGlobalUI();
          if (res.type === 'scroll' && res.scrollResult) {
            playScrollUpgradeBanner(res.scrollResult);
          } else {
            toast(res.summary || '战利品已入袋！', 2200);
          }
          if (typeof onDone === 'function') onDone();
        });
      });
    };

    renderChoices();
  }

  function openRelicReplaceOverlay(newRelicId, onDone) {
    const newR = World.getRelicById(newRelicId);
    if (!newR) {
      if (typeof onDone === 'function') onDone();
      return;
    }

    const listHtml = (state.relics || []).map((rid, idx) => {
      const r = World.getRelicById(rid);
      const refund = r ? Math.max(3, Math.floor((r.price || 10) / 2)) : 4;
      return `<button type="button" class="draft-card ${r?.kind === 'xmult' ? 'kind-xmult' : ''}" data-rep-idx="${idx}">
        ${renderRelicBadgeHtml(r, 38)}
        <div class="draft-body">
          <div class="draft-kicker">
            <em>槽位 ${idx + 1} · 退 +${formatMoney(refund)}</em>
            <span>${r?.kind === 'xmult' ? '右排×乘' : '左排+加'}</span>
          </div>
          <b>替换掉「${escapeHtml(r?.name || rid)}」</b>
          <small>${escapeHtml(r?.desc || '')}</small>
        </div>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>5槽竹盘已满 · 选一件替换</h1>
        <p class="draft-sub">新传世信物：【${escapeHtml(newR.name)}】(${escapeHtml(newR.desc)})</p>
        <div class="draft-list">${listHtml}</div>
        <button type="button" class="simple-btn wide" id="cancelRepRelicBtn">放弃新信物（保留原竹盘）</button>
      </section>
    </div>`;

    $('overlay').querySelectorAll('[data-rep-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.repIdx);
        playChooseSound();
        const res = World.addRelicToTray(state, newRelicId, idx);
        toast(`已换上「${newR.name}」（旧件折现 +${formatMoney(res.refundMao || 4)}）！`, 2300);
        if (typeof onDone === 'function') onDone();
      });
    });

    $('cancelRepRelicBtn').addEventListener('click', () => {
      playP5Click();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ==================== #18 每幕 Boss 战后温暖烟火小幕间 & 庆功赠匣 & 终局封神加冕 ==================== */
  function runPostWinSequence(winInfo) {
    if (winInfo?.pendingInterludeId) {
      const inter = Story.getInterludeById(winInfo.pendingInterludeId);
      if (inter) {
        openInterludeOverlay(inter, () => {
          if (inter.giftPackId && !World.isPackPurchased(state, inter.giftPackId)) {
            switchView('shop', { keepShopMode: true });
            ui.shopMode = 'tear';
            ui.specialPackFlow = 'gift_curio';
            renderShopView();
            launchPackTearSession(inter.giftPackId, 'gift_curio', () => {
              ui.specialPackFlow = null;
              switchView('map');
            });
            return;
          }
          switchView('map');
        });
        return;
      }
    }

    if (winInfo?.isFinale && !state.finaleSeen) {
      state.finaleSeen = true;
      World.saveState(state);
      openFinaleCrownOverlay(() => {
        switchView('map');
      });
      return;
    }

    switchView('map');
  }

  function openInterludeOverlay(inter, onDone) {
    clearToast();
    clearScrollBanner();
    SFX?.mapZoom?.();
    const linesHtml = (inter.lines || []).map((ln) => `<p>${escapeHtml(ln)}</p>`).join('');
    const cleanBadge = String(inter.badge || '幕间烟火小憩').replace(/^#\d+\s*/, '').trim() || '幕间烟火小憩';

    $('overlay').innerHTML = `<div class="chapter-showcase">
      <div class="chapter-top">
        <span class="chapter-badge">${escapeHtml(cleanBadge)}</span>
        <button type="button" class="comic-skip" id="interSkipBtn">跳过 <svg><use href="#skip-fwd"></use></svg></button>
      </div>
      <div class="chapter-head">
        <h1>${ransomHtml(inter.title || '', 0)}</h1>
        ${inter.subtitle ? `<small>${escapeHtml(inter.subtitle)}</small>` : ''}
      </div>
      <div class="chapter-lines">${linesHtml}</div>
      <button type="button" class="simple-btn sun wide" id="interNextBtn">${escapeHtml(inter.ctaText || '整装出发!')}</button>
    </div>`;

    const finish = () => {
      if (!state.interludesSeen.includes(inter.id)) {
        state.interludesSeen.push(inter.id);
        World.saveState(state);
      }
      playPageSound();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    };

    $('interSkipBtn').addEventListener('click', finish);
    $('interNextBtn').addEventListener('click', finish);
  }

  function openFinaleCrownOverlay(onDone) {
    clearToast();
    clearScrollBanner();
    playStampSound();
    const ep = Story?.FINALE_EPILOGUE || {};
    const kicker = ep.kicker || '万古真名 · 荣归梧桐院';
    const title = ep.title || '大夏护国神主';
    const skyLine = ep.skyLine || ep.skyText || ep.lines?.[0] ||
      '九天云外，雷域散尽，全球六千两百万人记住了那些沉睡千年的华夏真名；自今日起百年之内，异域诸神无敢越雷池半步。';
    const homeLine = ep.homeLine || ep.homeText || ep.lines?.[1] ||
      '傍晚六点半，你背着那只磨白了边的书包推开梧桐老小区铁门。红白雨棚下沈婆婆给你留好了冰镇橘子汽水，阿满蹲在旧井盖边冲你使劲招手：「哥！路灯还没亮呢，再来拍一局？」';
    const unlockNote = ep.unlockNote || ep.note ||
      '全四幕十二战自由切磋已开放 · 可随时回老院拆阅卡册、研读兵书，刷新属于你的神掌传奇';
    const ctaText = ep.ctaText || ep.cta || '喝口冰汽水 · 回老院自由切磋';

    const awakenedHeroes = (state?.collection || []).filter(
      (e) => World.isCardDisguised(e.cardId) && isEntryAwakened(e.cardId, e)
    ).length;
    const rec = World.getCareerRecords(state);
    const bestShot = Math.max(Number(rec.bestShotDmg) || 0, Number(battle.maxShotDmg) || 0);

    $('overlay').innerHTML = `<div class="crown-showcase" id="finaleCrownLayer">
      <section class="crown-card" style="--crown-c:#FFD43B" aria-label="${escapeHtml(kicker)}">
        <div class="crown-head-top">
          <div class="crown-icon-ring"><svg><use href="#crown"></use></svg></div>
          <div class="crown-ribbon">${escapeHtml(kicker)}</div>
        </div>
        <h1 class="crown-title">${ransomHtml(title, 0)}</h1>

        <div class="crown-stats-grid">
          <div class="crown-stat-plaque">
            <b>${awakenedHeroes}<small>位</small></b>
            <span>唤醒华夏真灵</span>
          </div>
          <div class="crown-stat-plaque">
            <b>${formatNum(bestShot)}</b>
            <span>最高单掌纪录</span>
          </div>
          <div class="crown-stat-plaque">
            <b>6,200万</b>
            <span>大夏苍穹见证</span>
          </div>
        </div>

        <div class="crown-epilogue-stack">
          <div class="crown-story-block is-sky">
            <span class="crown-story-tag">苍穹定鼎</span>
            <p>${escapeHtml(skyLine)}</p>
          </div>
          <div class="crown-story-block is-home">
            <span class="crown-story-tag">傍晚归院</span>
            <p>${escapeHtml(homeLine)}</p>
          </div>
        </div>

        <div class="crown-unlock">${escapeHtml(unlockNote)}</div>
        <button type="button" class="simple-btn gold-blaze wide" id="finaleAcceptBtn">${escapeHtml(ctaText)}</button>
      </section>
    </div>`;

    $('finaleAcceptBtn').addEventListener('click', () => {
      playTapSound();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ==================== #13/#14 败北碎彩池演出 & [⚡0.3秒再拍一把] ==================== */
  function finishBattleLoss() {
    if (battle.ended) return;
    battle.ended = true;
    battle.tallyAnimating = false;
    clearBuzzerWindow();
    hideBattleInlineBubble();

    const conqueredPct = battle.bossMaxHp > 0
      ? clamp(Math.round(((battle.bossMaxHp - battle.bossHp) / battle.bossMaxHp) * 100), 0, 99)
      : 0;
    const lossRes = World.recordBattleLoss(state, battle.nodeId, conqueredPct, battle.bossMaxHp - battle.bossHp);
    if (lossRes.busted?.lostMao > 0) {
      SFX?.potShatter?.();
    } else {
      SFX?.clack?.(true, 0.5);
    }
    syncGlobalUI();
    openLossOverlay(conqueredPct, lossRes);
  }

  function openLossOverlay(conqueredPct, lossRes) {
    const cfg = battle.config;
    const busted = lossRes?.busted || { lostMao: 0, lostStreak: 0 };
    const bestPct = lossRes?.progress?.bestPct || conqueredPct;

    const bustHtml = busted.lostMao > 0
      ? `<div class="bust-callout"><b>首败碎彩池！</b>未揣兜的 ${busted.lostStreak} 连胜彩池 <b>${formatMoney(busted.lostMao)}</b> 当场炸碎清零！下次记得及时揣兜！</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer" id="lossLayer">
      <section class="panel">
        <h1>差一点就轰穿了!</h1>
        ${bustHtml}
        <div class="soclose-card">
          <div class="soclose-head">
            <span>已轰破 <b>${escapeHtml(cfg.kid)}</b> 总气血</span>
            <b>${conqueredPct}%</b>
          </div>
          <div class="soclose-track">
            <div class="soclose-fill" style="width:${conqueredPct}%"></div>
            <div class="soclose-best" style="left:${bestPct}%"><em>最佳 ${bestPct}%</em></div>
          </div>
          <small style="color:var(--p5-muted);font-size:10.5px">还差 ${formatNum(battle.bossHp)} / ${formatNum(battle.bossMaxHp)} 气血 · 凑齐同朝将相并研读古兵书可大幅翻番！</small>
        </div>

        <button type="button" class="simple-btn sun instant-retry-btn" id="lossInstantRetryBtn"><svg><use href="#bolt"></use></svg> 0.3秒再拍一把!</button>
        <div class="btn-row">
          <button type="button" class="simple-btn" id="lossAlbumBtn">调换5席·竹盘</button>
          <button type="button" class="simple-btn" id="lossBackMapBtn">撤回大地图</button>
        </div>
      </section>
    </div>`;

    $('lossInstantRetryBtn').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
    });
    $('lossAlbumBtn').addEventListener('click', () => {
      playPageSound();
      closeOverlay();
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('lossBackMapBtn').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 战中 [≡菜单] & 招式图解 & 传世信物情报 ==================== */
  function openBattleMenuOverlay() {
    if (sim?.simulating || battle.cutsceneActive || Cine?.isBusy?.()) return;
    clearToast();
    playP5Click();
    const hasPot = (state.pot?.mao || 0) > 0;
    const prefs = getAudioPrefsSafe();
    const audioOn = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : prefs.enabled;

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>战中战术菜单</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="menu-list">
          <button type="button" class="simple-btn sun" id="bmResumeBtn"><span>继续拍卡</span><svg><use href="#next"></use></svg></button>
          <button type="button" class="simple-btn" id="bmBondsBtn"><span>华夏羁绊牌型 & 兵书等级表</span><svg><use href="#scroll"></use></svg></button>
          <button type="button" class="simple-btn" id="bmRetryBtn">
            <span>重新开拍本局</span>
            <small style="color:${hasPot ? 'var(--p5-gold)' : 'var(--p5-cyan)'}">${hasPot ? `护彩池 ${formatMoney(state.pot.mao)}` : '即刻重摆'}</small>
          </button>
          <button type="button" class="simple-btn" id="bmGuideBtn"><span>4 手法 & 双排跳表指南</span><svg><use href="#help"></use></svg></button>
          <button type="button" class="simple-btn" id="bmIntelBtn"><span>5槽传世信物 & 典故共鸣</span><svg><use href="#book"></use></svg></button>
          <button type="button" class="simple-btn" id="bmAudioBtn">
            <span>声音与触感调音</span>
            <small style="color:${audioOn ? 'var(--p5-cyan)' : 'var(--p5-muted)'}">${audioOn ? `${prefs.volume}% · 已开启` : '已静音'}</small>
          </button>
          <button type="button" class="simple-btn" id="bmMapBtn"><span>撤回世界大地图</span><svg><use href="#home"></use></svg></button>
          <button type="button" class="simple-btn danger" id="bmResetSaveBtn"><span>清空进度 · 重新开局</span></button>
        </div>
      </section>
    </div>`;

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmResumeBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmBondsBtn').addEventListener('click', openBondCodexOverlay);
    $('bmGuideBtn').addEventListener('click', openMoveGuideOverlay);
    $('bmIntelBtn').addEventListener('click', openBattleIntelOverlay);
    $('bmAudioBtn').addEventListener('click', openSoundSettingsOverlay);
    $('bmResetSaveBtn').addEventListener('click', openResetConfirmOverlay);

    $('bmRetryBtn').addEventListener('click', () => {
      if (hasPot) {
        $('overlay').innerHTML = `<div class="layer"><section class="panel">
          <h1>重开本局确认</h1>
          <p class="card-desc">当前挂着未落袋彩池 <b style="color:var(--p5-gold)">${formatMoney(state.pot.mao)}</b>！现在重拍本关<b>不会</b>碎彩池，确定立即重摆井盖重拍吗？</p>
          <div class="btn-row">
            <button type="button" class="simple-btn" id="cancelRetry">返回继续打</button>
            <button type="button" class="simple-btn sun" id="confirmRetry">保池立即重拍!</button>
          </div>
        </section></div>`;
        $('cancelRetry').addEventListener('click', openBattleMenuOverlay);
        $('confirmRetry').addEventListener('click', () => {
          playP5Click();
          closeOverlay();
          startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
        });
        return;
      }
      playP5Click();
      closeOverlay();
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
    });

    $('bmMapBtn').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      switchView('map');
    });
  }

  function openMoveGuideOverlay() {
    clearToast();
    playPageSound();
    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>井盖物理破防 × 双排连乘指南</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="guide-grid">
          <div class="guide-cell" style="--gc:#3CE8D5">
            <b>① 拱掌 · 灌风</b>
            <small>瞄准纸卡【翘边外侧】灌风掀翻；【三国】羁绊扩宽扇面 +18%~32%！</small>
          </div>
          <div class="guide-cell" style="--gc:#B87CFF">
            <b>② 斜切 · 破膜</b>
            <small>专克死吸桌面的【覆膜亮卡】；【楚汉】羁绊穿透保留 88% 且掀卡回气！</small>
          </div>
          <div class="guide-cell" style="--gc:#FFB830">
            <b>③ 扣角 · 撬重</b>
            <small>专撬【硬壳厚卡】撬出大风口；【军魂】羁绊额外撬 +6° 并震波波及邻卡！</small>
          </div>
          <div class="guide-cell" style="--gc:#FF5533">
            <b>④ 飞卡 · 双桩留场</b>
            <small>甩卡入井盖当接力桩（满2次弹回手 +30底劲）并触发名将×灵宝典故共鸣！</small>
          </div>
        </div>
        <div class="formula-card">
          <div class="formula-left">
            <div class="formula-label">《小丑牌》双排从左到右连环跳表公式</div>
            <div class="formula-eq"><em>[起手羁绊底盘]</em> ➔ <strong>[底栏5兄弟依次跳分]</strong> ➔ <strong>[顶栏5信物左加右乘]</strong></div>
          </div>
        </div>
        <button type="button" class="simple-btn sun wide" id="guideOkBtn">懂了 · 开拍!</button>
      </section>
    </div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('guideOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  function openBattleIntelOverlay() {
    clearToast();
    playPageSound();
    const equippedHtml = (state.relics || []).length
      ? (state.relics || []).map((rid, idx) => {
          const r = World.getRelicById(rid);
          const isX = r?.kind === 'xmult';
          return `<div class="syn-row">
            <span class="syn-badge" style="--syn-c:${isX ? '#FFD43B' : '#3CE8D5'}">槽${idx + 1} ${isX ? '×乘' : '+加'}</span>
            <div><b>${escapeHtml(r?.name || rid)}</b><small>${escapeHtml(r?.desc || '')}</small></div>
          </div>`;
        }).join('')
      : '<div class="syn-row"><div><b>竹盘暂无传世信物</b><small>赢下对局三选一或去沈婆婆小卖部添置！</small></div></div>';

    const resHtml = (Cards.MYTH_RESONANCES || []).map((res) => `
      <div class="syn-row">
        <span class="syn-badge" style="--syn-c:${escapeHtml(res.color || '#FFD43B')}">×${Number(res.xMult || 2.2).toFixed(2)}</span>
        <div><b>${escapeHtml(res.name)}</b><small>${escapeHtml(res.desc)}</small></div>
      </div>
    `).join('');

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>传世信物排序 & 典故共鸣</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="intel-block">
          <h2>当前 5 槽传世信物竹盘（按槽 1 ➔ 槽 5 顺序结算）</h2>
          <div class="syn-list">${equippedHtml}</div>
        </div>
        ${resHtml ? `<div class="intel-block">
          <h2>华夏名将 × 传世灵宝典故共鸣（飞卡留场或同席）</h2>
          <div class="syn-list">${resHtml}</div>
        </div>` : ''}
        <div class="btn-row">
          <button type="button" class="simple-btn" id="intelOpenBondsBtn">查看羁绊·兵书表</button>
          <button type="button" class="simple-btn sun" id="intelCloseBtn">返回</button>
        </div>
      </section>
    </div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('intelCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('intelOpenBondsBtn').addEventListener('click', openBondCodexOverlay);
  }

  /* ==================== 沈婆婆高珍惜小卖部（智能阵营盲包 + 5槽竹盘 + 信物/兵书策论/贴纸 + #19彩蛋） ==================== */
  function refreshAuntShenBar(ctx = 'enter', opts = {}) {
    const line = Story.getAuntShenLine(state, ctx);
    $('auntMoodTag').textContent = line.tag || '高珍惜灵砂 & 兵书柜台';
    $('auntSpeechText').textContent = line.text;
    if (opts.shake) {
      const b = $('auntBubble');
      b.classList.remove('shake-pop');
      void b.offsetWidth;
      b.classList.add('shake-pop');
    }
  }

  function renderBambooTray(containerEl, manageBarEl, countEl) {
    if (!containerEl) return;
    const relics = state.relics || [];
    if (ui.selectedTrayIdx >= relics.length) ui.selectedTrayIdx = -1;
    if (countEl) countEl.textContent = `${relics.length} / ${World.MAX_RELIC_SLOTS}`;

    const slotsHtml = [];
    for (let i = 0; i < World.MAX_RELIC_SLOTS; i++) {
      const rid = relics[i];
      const r = rid ? World.getRelicById(rid) : null;
      if (r) {
        const isX = r.kind === 'xmult';
        const sel = ui.selectedTrayIdx === i;
        slotsHtml.push(`<button type="button" class="bamboo-slot filled kind-${isX ? 'xmult' : 'add'} ${sel ? 'selected' : ''}" data-tray-slot="${i}">
          <span class="bs-idx">${i + 1}</span>
          <span class="bs-kind">${isX ? '×乘' : '+加'}</span>
          <span class="bs-name">${escapeHtml(r.short || r.name.slice(0, 4))}</span>
        </button>`);
      } else {
        slotsHtml.push(`<div class="bamboo-slot">
          <span class="bs-idx">${i + 1}</span>
          <span class="bs-empty">${i < 3 ? '摆+加' : '摆×乘'}</span>
        </div>`);
      }
    }
    containerEl.innerHTML = slotsHtml.join('');

    containerEl.querySelectorAll('[data-tray-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.traySlot);
        ui.selectedTrayIdx = ui.selectedTrayIdx === idx ? -1 : idx;
        playChooseSound();
        if (ui.view === 'shop') renderShopView();
        else if (ui.view === 'album') renderAlbum();
      });
    });

    if (!manageBarEl) return;
    if (ui.selectedTrayIdx < 0 || !relics[ui.selectedTrayIdx]) {
      manageBarEl.classList.add('hidden');
      manageBarEl.innerHTML = '';
      return;
    }

    const idx = ui.selectedTrayIdx;
    const r = World.getRelicById(relics[idx]);
    const refund = r ? Math.max(3, Math.floor((r.price || 10) / 2)) : 4;
    const hasLeftXMult = r?.kind === 'add' && relics.slice(0, idx).some((id) => World.getRelicById(id)?.kind === 'xmult');

    manageBarEl.classList.remove('hidden');
    manageBarEl.innerHTML = `
      <div class="rm-info">
        <b>槽 ${idx + 1}：${escapeHtml(r?.name || '')} (${r?.kind === 'xmult' ? '右排×连乘' : '左排+加倍率'})</b>
        <small>${hasLeftXMult ? '建议左移到×乘信物左边！' : '位置顺畅'}</small>
      </div>
      <div class="rm-desc">${escapeHtml(r?.desc || '')}</div>
      <div class="rm-btns">
        <button type="button" class="rm-btn" data-rm-act="left" ${idx === 0 ? 'disabled' : ''}>◀ 左移</button>
        <button type="button" class="rm-btn" data-rm-act="right" ${idx >= relics.length - 1 ? 'disabled' : ''}>右移 ▶</button>
        <button type="button" class="rm-btn sell" data-rm-act="sell">半价卖 (+${formatMoney(refund)})</button>
      </div>
    `;

    manageBarEl.querySelectorAll('[data-rm-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.rmAct;
        if (act === 'left' && World.moveRelic(state, idx, -1)) {
          ui.selectedTrayIdx = idx - 1;
          playStepSound(ui.selectedTrayIdx, r?.kind === 'xmult');
        } else if (act === 'right' && World.moveRelic(state, idx, 1)) {
          ui.selectedTrayIdx = idx + 1;
          playStepSound(ui.selectedTrayIdx, r?.kind === 'xmult');
        } else if (act === 'sell') {
          const sold = World.sellRelic(state, idx);
          ui.selectedTrayIdx = -1;
          SFX.bankPot();
          if (sold) toast(`已出售「${sold.relic?.name || ''}」+${formatMoney(sold.refundMao)}！`, 1900);
        }
        syncGlobalUI();
        if (ui.view === 'shop') renderShopView();
        else if (ui.view === 'album') renderAlbum();
      });
    });
  }

  function renderShopView() {
    const isBrowse = ui.shopMode === 'browse';
    $('shopBrowseStage').classList.toggle('hidden', !isBrowse);
    $('shopTearStage').classList.toggle('hidden', isBrowse);

    const lockBack = Boolean(ui.specialPackFlow && ui.shopMode !== 'browse');
    $('shopBackBtn').classList.toggle('hidden', lockBack);
    $('auntShenBar').classList.toggle('hidden', ui.specialPackFlow === 'destiny_ssr');
    const shopH1 = document.querySelector('#view-shop .shop-topbar h1');
    if (shopH1) {
      shopH1.textContent = ui.specialPackFlow === 'destiny_ssr'
        ? '云端国运天擂'
        : ui.specialPackFlow === 'gift_curio'
          ? '少年宫庆功礼'
          : '沈婆婆小卖部';
    }

    // #19 磁石扳手 / 紫电裁卡刀隐藏彩蛋条
    const secretBar = $('shopSecretBar');
    const secretBtns = [];
    if (isBrowse && state.tools?.magnetWrench && !state.secretsOpened?.yardIronLid) {
      secretBtns.push(`<button type="button" class="secret-unlock-btn" id="openYardLidBtn">
        <span><svg><use href="#wrench"></use></svg> 用【磁石扳手】撬开老院生锈重铁井盖！</span>
        <em>领1元5毛+金奖章</em>
      </button>`);
    }
    if (isBrowse && state.tools?.voltCutter && !state.secretsOpened?.shopIronBox) {
      secretBtns.push(`<button type="button" class="secret-unlock-btn" id="openShopBoxBtn">
        <span><svg><use href="#bolt"></use></svg> 用【紫电裁卡刀】切开柜台尘封老铁箱！</span>
        <em>领稀有×乘信物</em>
      </button>`);
    }
    if (secretBtns.length) {
      secretBar.innerHTML = secretBtns.join('');
      secretBar.classList.remove('hidden');
      $('openYardLidBtn')?.addEventListener('click', () => {
        const res = World.openYardIronLid(state);
        if (res.ok) {
          playStampSound();
          syncGlobalUI();
          renderShopView();
          openSecretRewardModal(res.title, res.desc);
        }
      });
      $('openShopBoxBtn')?.addEventListener('click', () => {
        const res = World.openShopIronBox(state);
        if (res.ok) {
          playStampSound();
          syncGlobalUI();
          renderShopView();
          openSecretRewardModal(res.title, res.desc);
        }
      });
    } else {
      secretBar.classList.add('hidden');
      secretBar.innerHTML = '';
    }

    if (isBrowse) {
      // 1. 柜台限购 1/1 智能阵营倾向灵砂包
      const packs = World.getShopCounterPacks(state);
      const prefFac = World.getPreferredFaction(state);
      const prefMeta = prefFac ? World.getFactionMeta(prefFac) : null;
      $('counterPacksRow').innerHTML = packs.map((pk) => {
        const avail = World.checkPackAvailability(state, pk.id);
        const artSrc = pk.artSrc || PACK_ART_FALLBACK[pk.id] || 'assets/pack-v5-basic.webp';
        const cls = avail.soldOut ? 'sold-out' : avail.locked ? 'locked' : avail.ok ? 'available' : '';
        const subLabel = (!avail.soldOut && prefMeta)
          ? `倾向出【${prefMeta.short}】同袍`
          : (pk.subtitle || `${pk.count || 3}张唯一珍藏`);
        return `<button type="button" class="counter-pack-btn ${cls}" data-buy-pack="${escapeHtml(pk.id)}">
          <div class="pack-art-wrap">
            <img src="${escapeHtml(artSrc)}" alt="${escapeHtml(pk.name)}">
            <span class="pack-price-tag">${escapeHtml(avail.isGift ? '赠匣免费' : pk.priceText || formatMoney(pk.price))}</span>
            <span class="pack-limit-tag">限购 1/1</span>
            ${avail.isGift && !avail.soldOut ? '<span class="pack-gift-tag">待拆奇物匣!</span>' : ''}
            ${avail.soldOut ? '<div class="pack-soldout-stamp">已珍藏售罄 1/1</div>' : ''}
            ${avail.locked ? `<div class="pack-lock-seal">第${pk.unlockAct}幕解锁</div>` : ''}
          </div>
          <span class="counter-pack-name">${escapeHtml(pk.name)}</span>
          <span class="counter-pack-sub">${escapeHtml(subLabel)}</span>
        </button>`;
      }).join('');

      $('counterPacksRow').querySelectorAll('[data-buy-pack]').forEach((btn) => {
        btn.addEventListener('click', () => {
          tryBuyAndOpenShopPack(btn.dataset.buyPack);
        });
      });

      // 2. 5 槽传世信物竹盘
      renderBambooTray($('shopRelicTray'), $('shopRelicManageBar'), $('shopRelicCountTag'));

      // 3. 今日柜台在售：传世信物 + 兵书策论 + 改卡贴
      if (!Array.isArray(state.shopStock) || !state.shopStock.length) {
        World.refreshShopStock(state);
      }
      const levels = World.sanitizeBondLevels(state.bondLevels);
      $('shopItemShelf').innerHTML = (state.shopStock || []).map((slot, idx) => {
        const isRelic = slot.kind === 'relic';
        const isScroll = slot.kind === 'scroll';
        const item = isRelic
          ? World.getRelicById(slot.itemId)
          : isScroll
            ? World.getScrollById(slot.itemId)
            : World.getModById(slot.itemId);
        if (!item) return '';

        const alreadyOwnedRelic = isRelic && (state.relics || []).includes(item.id);
        const sold = Boolean(slot.sold || alreadyOwnedRelic);
        const isX = isRelic && item.kind === 'xmult';

        let badgeTxt = '手工改卡贴';
        if (isRelic) badgeTxt = isX ? '右排×乘信物' : '左排+加信物';
        else if (isScroll) {
          const tKey = item.targetKey || item.target || item.id.replace('sc_', '');
          const curLv = tKey === 'all_huaxia' ? (levels[prefFac || 'sanguo'] || 1) : (levels[tKey] || 1);
          badgeTxt = `兵书 Lv.${curLv}➔${curLv + 1}`;
        }

        const thumbHtml = isScroll
          ? '<img class="si-scroll-thumb" src="assets/scroll-war.webp" alt="">'
          : (item.id === 'j11_yuxi' || item.artSrc)
            ? `<img class="si-scroll-thumb" src="${escapeHtml(item.artSrc || 'assets/relic-yuxi.webp')}" alt="">`
            : '';

        return `<div class="shelf-item-card ${isX ? 'is-xmult' : ''} ${isScroll ? 'is-scroll' : ''} ${!isRelic && !isScroll ? 'is-mod' : ''} ${sold ? 'sold' : ''}">
          <div>
            ${thumbHtml}
            <span class="si-badge">${escapeHtml(badgeTxt)}</span>
            <div class="si-title" style="margin-top:3px">${escapeHtml(item.name)}</div>
            <div class="si-desc" style="margin-top:2px">${escapeHtml(item.desc)}</div>
          </div>
          <button type="button" class="si-buy-btn" data-buy-shelf="${idx}" ${sold ? 'disabled' : ''}>
            ${sold ? (isScroll ? '已研读' : '已入袋') : `${formatMoney(slot.price)} ${isScroll ? '研读' : '购入'}`}
          </button>
        </div>`;
      }).join('');

      $('shopItemShelf').querySelectorAll('[data-buy-shelf]').forEach((btn) => {
        btn.addEventListener('click', () => {
          buyShelfItem(Number(btn.dataset.buyShelf));
        });
      });
      return;
    }

    // 状态 B：神圣慢撕拆包舞台
    const pk = resolvePackDef(ui.activePackId);
    $('packTitleH1').textContent = pk?.name || '珍藏灵砂包';
    $('packCapStrip').textContent = pk?.isDestinyPack || pk?.id === 'pack6_destiny'
      ? '大夏国运神匣 · 6,200万全球直播见证唯一 ⑧SSR 真神降世'
      : `全流程限拆 1/1 · ${pk?.count || 3} 张 100% 不重复唯一卡`;

    const isDone = ui.shopMode === 'tear_done';
    $('packDoneStrip').classList.toggle('hidden', !isDone);
    $('packActiveCta').classList.toggle('hidden', isDone);
    $('packDoneCta').classList.toggle('hidden', !isDone);

    if (isDone) {
      $('fakePulseTag').classList.add('hidden');
      const unawakenedIds = ui.lastPackCards
        .map((it) => it?.card?.id)
        .filter((id) => id && World.isCardDisguised(id) && !World.isCardAwakened(state, id));
      ui.lastUnawakenedIds = unawakenedIds;

      const allowAwakenHere = unawakenedIds.length > 0 &&
        ui.specialPackFlow !== 'opening_coop' &&
        ui.specialPackFlow !== 'destiny_ssr';
      $('packAwakenAllBtn').classList.toggle('hidden', !allowAwakenHere);
      if (allowAwakenHere) {
        $('packAwakenAllBtn').innerHTML = unawakenedIds.length > 1
          ? `<svg><use href="#bolt"></use></svg>一键唤出 ${unawakenedIds.length} 张真名!`
          : '<svg><use href="#bolt"></use></svg>当场唤出真名!';
      }

      $('packReturnCounterBtn').textContent = ui.specialPackFlow === 'opening_coop'
        ? '凑满5席 · 去井盖跟阿满开拍!'
        : ui.specialPackFlow === 'destiny_ssr'
          ? '踏上天擂 · 唤出四大华夏真神!'
          : ui.specialPackFlow === 'gift_curio'
            ? '收妥奇物 · 跨江赴省赛!'
            : '收进卡册 · 回柜台';

      $('packEventText').textContent = unawakenedIds.length > 0
        ? (ui.specialPackFlow === 'opening_coop'
            ? '5 张卡凑满初始 5 席！带蒙尘古画去井盖当面唤真名！'
            : ui.specialPackFlow === 'destiny_ssr'
              ? '四幅神匣古画已出！准备当着全球直播激活【神佑大夏】！'
              : `内含 ${unawakenedIds.length} 张蒙尘华夏真灵，唤出真名即可加入阵营大羁绊！`)
        : '全数收录入书包卡册！';

      $('packDoneStrip').innerHTML = ui.lastPackCards.map((it, i) => {
        const cid = it.card.id;
        const { info } = getCardDisplay(cid);
        const dis = World.isCardDisguised(cid) && !World.isCardAwakened(state, cid);
        return `<div class="pack-done-mini ${dis ? 'is-disguised' : ''}" data-done-card="${escapeHtml(cid)}">
          <canvas id="doneMiniCv_${i}" width="70" height="98"></canvas>
          <span>${escapeHtml(info.title)}</span>
        </div>`;
      }).join('');

      ui.lastPackCards.forEach((it, i) => {
        paintCardToCanvas($(`doneMiniCv_${i}`), it.card.id);
      });

      $('packDoneStrip').querySelectorAll('[data-done-card]').forEach((el) => {
        el.addEventListener('click', () => {
          const cid = el.dataset.doneCard;
          playChooseSound();
          if (!ui.specialPackFlow && cid && World.isCardDisguised(cid) && !World.isCardAwakened(state, cid)) {
            triggerTrueNameAwakening(cid);
          }
        });
      });
    }
  }

  function openSecretRewardModal(title, desc) {
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(title)}</h1>
      <p class="card-desc">${escapeHtml(desc)}</p>
      <button type="button" class="simple-btn sun wide" id="secOkBtn">开心收下!</button>
    </section></div>`;
    $('secOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  function tryBuyAndOpenShopPack(packId) {
    const check = World.checkPackAvailability(state, packId);
    if (!check.ok) {
      SFX.clack(false, 0.35);
      refreshAuntShenBar(check.soldOut ? 'sold_out' : check.broke ? 'broke' : 'enter', { shake: true });
      toast(check.msg, 2200);
      return;
    }
    playP5Click();
    launchPackTearSession(packId, null, null);
  }

  function launchPackTearSession(packId, specialFlow = null, onFlowDone = null) {
    const pk = resolvePackDef(packId);
    ui.activePackId = pk.id;
    ui.specialPackFlow = specialFlow;
    ui.specialPackCallback = onFlowDone;
    ui.shopMode = 'tear';
    ui.lastPackCards = [];
    ui.lastUnawakenedIds = [];

    const ownedIds = (state.collection || []).map((e) => e.cardId);
    const preferredFaction = World.getPreferredFaction(state);
    World.markPackPurchased(state, pk.id, specialFlow === null);
    syncGlobalUI();
    renderShopView();

    requestAnimationFrame(() => {
      if (!packExp) return;
      packExp.resize();
      packExp.startPack(pk, 0, ownedIds, {
        preferredFaction,
        randomStarter: false
      });
    });
  }

  function onPackStateChange(snap) {
    if (!snap || ui.shopMode === 'browse') return;
    $('fakePulseTag').classList.toggle('hidden', !(snap.pulsedFake || snap.suspenseActive));
    $('packAwakenShortcut').classList.add('hidden');

    if (snap.phase === 'tear') {
      $('packEventText').textContent = '沿顶部金红锯齿向右慢撕拆封（或轻点直接撕开）';
      $('packActionBtn').textContent = '直接撕开';
    } else if (snap.phase === 'rub') {
      if (!snap.revealed) {
        $('packEventText').textContent = `第 ${snap.cardIdx + 1}/${snap.total} 张：慢搓偷瞄灵光，或轻点卡背 3D 翻牌！`;
        $('packActionBtn').textContent = '翻开此卡';
      } else {
        const curCard = snap.current?.card;
        const { info } = getCardDisplay(curCard.id);
        const isDis = World.isCardDisguised(curCard.id) && !World.isCardAwakened(state, curCard.id);
        $('packEventText').textContent = isDis
          ? `抽出「${info.title}」（标着无灵废画，唤出真名可归入华夏阵营大羁绊！）`
          : `收录唯一新卡：【${curCard.grade}】${info.title}（底劲 ${curCard.chips}）！`;
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '拆包汇总';

        if (isDis && !ui.specialPackFlow) {
          $('packAwakenShortcut').classList.remove('hidden');
          $('packAwakenShortcut').onclick = () => {
            triggerTrueNameAwakening(curCard.id);
          };
        }
      }
    }
  }

  function buyShelfItem(shelfIdx) {
    const slot = state.shopStock?.[shelfIdx];
    if (!slot || slot.sold) return;
    if ((state.moneyMao || 0) < slot.price) {
      SFX.clack(false, 0.35);
      refreshAuntShenBar('broke', { shake: true });
      toast(`零花钱不足 ${formatMoney(slot.price)}（去地图顶栏把彩池揣兜！）`, 2200);
      return;
    }

    // 1. 购买「兵书策论（类《小丑牌》行星牌）」 -> 当场永久升级阵营羁绊并弹出中央仪式横幅！
    if (slot.kind === 'scroll') {
      state.moneyMao = Math.max(0, state.moneyMao - slot.price);
      slot.sold = true;
      const up = World.applyScrollUpgrade(state, slot.itemId);
      World.saveState(state);
      syncGlobalUI();
      renderShopView();
      playScrollUpgradeBanner(up);
      return;
    }

    // 2. 购买「传世信物（小丑槽 Joker）」
    if (slot.kind === 'relic') {
      const res = World.addRelicToTray(state, slot.itemId);
      if (res.full) {
        openRelicReplaceOverlay(slot.itemId, () => {
          if ((state.relics || []).includes(slot.itemId)) {
            state.moneyMao = Math.max(0, state.moneyMao - slot.price);
            slot.sold = true;
            World.saveState(state);
          }
          closeOverlay();
          syncGlobalUI();
          renderShopView();
        });
        return;
      }
      if (!res.ok) {
        toast(res.msg || '无法购买', 1800);
        return;
      }
      state.moneyMao = Math.max(0, state.moneyMao - slot.price);
      slot.sold = true;
      World.saveState(state);
      SFX.bankPot();
      syncGlobalUI();
      renderShopView();
      toast(`购入传世信物「${res.relic.name}」并摆上压桌竹盘！`, 2000);
      return;
    }

    // 3. 购买手工改卡贴纸
    state.moneyMao = Math.max(0, state.moneyMao - slot.price);
    slot.sold = true;
    if (!state.unlockedMods.includes(slot.itemId)) state.unlockedMods.push(slot.itemId);
    const leadId = state.handIds?.[0] || state.collection?.[0]?.cardId;
    if (leadId) World.applyModToCard(state, leadId, slot.itemId);
    World.saveState(state);
    SFX.bankPot();
    syncGlobalUI();
    renderShopView();
    const modObj = World.getModById(slot.itemId);
    toast(`购入【${modObj?.name || '改卡贴'}】并贴上主力卡（点贴纸盒可随时换贴）！`, 2300);
  }

  function openPacks6OverviewModal() {
    playPageSound();
    const allPacks = World.getPackList();
    const rowsHtml = allPacks.map((pk, i) => {
      const opened = World.isPackPurchased(state, pk.id);
      return `<div class="syn-row">
        <span class="syn-badge" style="--syn-c:${opened ? '#3CE8D5' : '#FFD43B'}">${opened ? '已拆 1/1' : `第${i + 1}包`}</span>
        <div>
          <b>${escapeHtml(pk.name)} · ${escapeHtml(pk.price > 0 ? pk.priceText : (pk.badge || '剧情专供'))}</b>
          <small>${escapeHtml(pk.subtitle || pk.desc || '')}</small>
        </div>
      </div>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>全游仅 6 包智能阵营珍藏图鉴</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="draft-sub">65% 高权重倾向抽出你当前主阵营未拥有名将 · 极易凑出 3~5 人大羁绊 · 0% 重复</p>
      <div class="syn-list">${rowsHtml}</div>
      <button type="button" class="simple-btn sun wide" id="pk6CloseBtn">明白!</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('pk6CloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 贴纸盒（手工改卡贴纸自由换贴） ==================== */
  function openModToolboxOverlay(preselectCardId = null) {
    ensureStarterHand();
    let targetId = preselectCardId || state.handIds[0] || state.collection[0]?.cardId;

    const renderBox = () => {
      if (!targetId) {
        toast('先拆开第 1 包收录卡牌吧！');
        return;
      }
      const targetEntry = getEntry(targetId);
      const { info: tInfo } = getCardDisplay(targetId, targetEntry);

      const cardsStrip = (state.collection || []).map((e) => {
        const { info } = getCardDisplay(e.cardId, e);
        const mod = e.modId ? World.getModById(e.modId) : null;
        return `<button type="button" class="toolbox-card-btn ${e.cardId === targetId ? 'active' : ''}" data-tb-card="${escapeHtml(e.cardId)}">
          <canvas id="tbCv_${escapeHtml(e.cardId)}" width="64" height="90"></canvas>
          <b>${escapeHtml(info.title)}</b>
          <small>${escapeHtml(mod ? mod.short : '无贴纸')}</small>
        </button>`;
      }).join('');

      const modsHtml = World.getModList().map((m) => {
        const unlocked = (state.unlockedMods || []).includes(m.id);
        const active = targetEntry?.modId === m.id;
        return `<button type="button" class="mod-card-btn ${active ? 'active' : ''} ${!unlocked ? 'locked' : ''}" data-tb-mod="${escapeHtml(m.id)}" style="--mod-c:${escapeHtml(m.color || '#3CE8D5')}">
          <div class="mod-card-top">
            <span class="mod-card-name"><i class="mod-dot"></i>${escapeHtml(m.name)}</span>
            <span class="mod-gain">${active ? '已贴' : unlocked ? '点击贴' : '未购'}</span>
          </div>
          <div class="mod-card-sub">${escapeHtml(m.desc)}</div>
        </button>`;
      }).join('');

      $('overlay').innerHTML = `<div class="layer"><section class="panel">
        <h1>手工改卡贴纸盒</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <p class="draft-sub">选一张卡，随时免费换贴已拥有的手工改卡贴纸（正在改装：${escapeHtml(tInfo.title)}）</p>
        <div class="toolbox-cards">${cardsStrip}</div>
        <div class="mod-grid-4">${modsHtml}</div>
        <button type="button" class="simple-btn sun wide" id="tbDoneBtn">改装完毕</button>
      </section></div>`;

      for (const e of state.collection || []) {
        paintCardToCanvas($(`tbCv_${e.cardId}`), e.cardId, e);
      }

      $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
      $('tbDoneBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });

      $('overlay').querySelectorAll('[data-tb-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          targetId = btn.dataset.tbCard;
          playChooseSound();
          renderBox();
        });
      });

      $('overlay').querySelectorAll('[data-tb-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mid = btn.dataset.tbMod;
          if (!(state.unlockedMods || []).includes(mid)) {
            playTapSound();
            toast('在战后三选一或沈婆婆柜台即可入手该贴纸！', 1900);
            return;
          }
          const nextMod = targetEntry?.modId === mid ? null : mid;
          World.applyModToCard(state, targetId, nextMod);
          Cards.clearTextureCache?.();
          playChooseSound();
          renderBox();
        });
      });
    };

    renderBox();
  }

  /* ==================== 书包卡册 & 5 席上阵一键点选换阵 & 卡牌详情真名觉醒 ==================== */
  function setAlbumFilter(flt) {
    ui.albumFilter = flt || 'all';
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === ui.albumFilter);
    });
    renderAlbum();
  }

  function matchesAlbumFilter(def, flt) {
    if (!def || !flt || flt === 'all') return true;
    if (flt === 'sanguo' || flt === 'chuhan' || flt === 'junhun' || flt === 'beast') {
      const fac = def.faction || (String(def.id || '').startsWith('b') ? 'beast' : 'none');
      return fac === flt;
    }
    if (flt === 'myth') {
      return def.faction === 'shenming' || def.role === 'treasure' || Boolean(def.isWildFaction || def.isRelicWild);
    }
    if (flt === 'fake') return Boolean(def.isDisguisedCard || def.isFake);
    return def.school === flt || def.secondarySchool === flt;
  }

  function renderAlbum() {
    ensureStarterHand();
    renderBambooTray($('albumRelicStrip'), $('albumRelicManageBar'), $('albumRelicCount'));
    syncBondBadgeUI(null, { flashOnChange: false });

    const swapHintEl = $('albumSwapHint');
    if (swapHintEl) {
      if (ui.albumSwapSlot >= 0) {
        swapHintEl.textContent = `点上方任意卡换入【槽${ui.albumSwapSlot + 1}】!`;
        swapHintEl.classList.add('active');
      } else {
        swapHintEl.textContent = '点底槽一键换阵';
        swapHintEl.classList.remove('active');
      }
    }

    const list = (state.collection || []).filter((e) => {
      const def = Cards.CARD_MAP[e.cardId];
      return matchesAlbumFilter(def, ui.albumFilter);
    });

    list.sort((a, b) => {
      const ua = World.isCardDisguised(a.cardId) && !World.isCardAwakened(state, a.cardId) ? 1 : 0;
      const ub = World.isCardDisguised(b.cardId) && !World.isCardAwakened(state, b.cardId) ? 1 : 0;
      if (ua !== ub) return ub - ua;
      const sa = getCardDisplay(a.cardId, a).stats.chips;
      const sb = getCardDisplay(b.cardId, b).stats.chips;
      return sb - sa;
    });

    const grid = $('albumGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="album-empty">此阵营分类下暂未收录灵砂卡</div>';
    } else {
      grid.innerHTML = list.map((e, idx) => {
        const { def, awakened, stats, facRole } = getCardDisplay(e.cardId, e);
        const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
        const inHandIdx = state.handIds.indexOf(e.cardId);
        const needsAwaken = facRole.isUnawakened;

        let badgeHtml = '';
        if (needsAwaken) badgeHtml = '<em class="ac-status ready-tag">唤真名!</em>';
        else if (inHandIdx >= 0) badgeHtml = `<em class="ac-status">上阵${inHandIdx + 1}</em>`;

        return `<button type="button" class="album-card ${needsAwaken ? 'is-unawakened' : ''}" data-album-card="${escapeHtml(e.cardId)}">
          ${badgeHtml}
          <div class="album-card-art"><canvas id="albCv_${idx}" width="110" height="154"></canvas></div>
          <div class="album-card-foot" style="--tone:${escapeHtml(facRole.facColor || sch.color)}">
            <span class="ac-grade">${escapeHtml(awakened ? def.grade : `${def.fakeGrade || 'N'}?`)}</span>
            <b class="ac-atk">${stats.chips}</b>
            <span class="ac-mat" style="--mat-c:${escapeHtml(facRole.facColor)}">${escapeHtml(facRole.facShort)}</span>
          </div>
        </button>`;
      }).join('');

      list.forEach((e, idx) => {
        paintCardToCanvas($(`albCv_${idx}`), e.cardId, e);
      });

      grid.querySelectorAll('[data-album-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.albumCard;
          // 若开启了底栏 5 席一键换阵态，直接将该卡换入目标槽并实时跳灯预览新羁绊！
          if (ui.albumSwapSlot >= 0 && cid) {
            const targetSlot = ui.albumSwapSlot;
            ui.albumSwapSlot = -1;
            World.equipCardToHand(state, targetSlot, cid);
            playChooseSound();
            syncBondBadgeUI(null, { forceFlash: true });
            renderAlbum();
            const { info } = getCardDisplay(cid);
            toast(`已换上「${info.title}」至上阵槽 ${targetSlot + 1}！`, 1700);
            return;
          }
          playChooseSound();
          openCardDetail(cid);
        });
      });
    }

    // 底部 5 张上阵席缩略槽（点选切换一键换阵态）
    const crewEl = $('tinyCrew');
    crewEl.innerHTML = state.handIds.slice(0, World.HAND_SIZE).map((cid, i) => {
      const { facRole } = getCardDisplay(cid);
      const isTarget = ui.albumSwapSlot === i;
      return `<button type="button" class="${isTarget ? 'swap-target' : ''}" data-crew-slot="${i}" data-crew-card="${escapeHtml(cid)}" style="--fac-c:${escapeHtml(facRole.facColor)}" title="上阵槽 ${i + 1}（点选一键换阵）">
        <canvas id="crewCv_${i}" width="58" height="82"></canvas>
      </button>`;
    }).join('');
    state.handIds.slice(0, World.HAND_SIZE).forEach((cid, i) => {
      paintCardToCanvas($(`crewCv_${i}`), cid);
    });
    crewEl.querySelectorAll('[data-crew-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slotIdx = Number(btn.dataset.crewSlot);
        playChooseSound();
        ui.albumSwapSlot = ui.albumSwapSlot === slotIdx ? -1 : slotIdx;
        renderAlbum();
      });
    });
  }

  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const { def, awakened, info, stats, facRole } = getCardDisplay(cardId, entry);
    const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
    const mat = Cards.MATERIALS[def.mat] || Cards.MATERIALS.thin;
    const needsAwaken = facRole.isUnawakened;
    const mod = entry.modId ? World.getModById(entry.modId) : null;

    const scars = entry.scars || { bossKills: [], totalFlips: 0, bestDmg: 0 };
    const hasScar = scars.bossKills?.length > 0 || scars.totalFlips > 0;
    const scarText = scars.bossKills?.length
      ? `斩落劲敌：${scars.bossKills.join(' / ')} · 累计掀翻 ${scars.totalFlips} 张 · 最高单拍 ${formatNum(scars.bestDmg)}`
      : hasScar
        ? `累计掀翻 ${scars.totalFlips} 张 · 最高单拍 ${formatNum(scars.bestDmg)}`
        : '尚未铭刻战绩，带上井盖击败对手即刻烙上朱砂「斩」字战痕！';

    const slotsHtml = [0, 1, 2, 3, 4].map((slotIdx) => {
      const active = state.handIds[slotIdx] === cardId;
      return `<button type="button" class="slot-btn ${active ? 'active' : ''}" data-equip-slot="${slotIdx}">
        ${active ? `槽${slotIdx + 1}✓` : `上槽${slotIdx + 1}`}
      </button>`;
    }).join('');

    const cleanDetailAssist = String(facRole.assistDesc || '').replace(/^助阵[：:]\s*/, '').trim();
    const assistLine = !needsAwaken && cleanDetailAssist
      ? `在席助阵词条：${cleanDetailAssist}`
      : (needsAwaken ? '唤出真名后解封华夏阵营羁绊与在席助阵弹跳词条！' : `${facRole.facName}同袍 · 命中羁绊时在席弹跳助分`);

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>${escapeHtml(info.title)}</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

        <div class="detail-top-hero">
          <div class="detail-card-mini"><canvas id="detailCardCv" width="140" height="196"></canvas></div>
          <div class="detail-hero-info">
            <div class="card-meta-line">
              <span class="badge">${escapeHtml(awakened ? def.grade : `${def.fakeGrade || 'N'} 错标`)}</span>
              <span class="tag-chip" style="--chip-c:${escapeHtml(facRole.facColor)}">${escapeHtml(needsAwaken ? '蒙尘古画' : `${facRole.facName}·${facRole.roleName}`)}</span>
              <span class="tag-chip" style="--chip-c:${sch.color}">${escapeHtml(sch.name)}</span>
              <span class="mat-chip" style="--mat-c:${mat.color}">${escapeHtml(mat.name)}</span>
              ${mod ? `<span class="mod-chip" style="--mod-c:${mod.color}">${escapeHtml(mod.short)}</span>` : ''}
            </div>
            <p class="detail-perk-line">${escapeHtml(needsAwaken ? (def.fakeHint || '世人不识华夏英魂，误贴无灵废画假标……') : (def.perk || def.flavor || ''))}</p>
          </div>
        </div>

        ${needsAwaken ? `<button type="button" class="simple-btn teal wide" id="detailAwakenBtn" style="height:48px;font-size:16px;margin-bottom:9px"><svg><use href="#bolt"></use></svg> 唤出华夏真名 · 激活阵营羁绊!</button>` : ''}

        <div class="formula-card">
          <div class="formula-left">
            <div class="formula-label">${needsAwaken ? '未觉醒受抑底劲（唤出真名瞬间暴涨！）' : '主拍基础底劲 & 在席助阵跳分词条'}</div>
            <div class="formula-eq">${escapeHtml(assistLine)}</div>
          </div>
          <div class="formula-total">
            <small>底劲</small>
            <b>${stats.chips}</b>
          </div>
        </div>

        <div class="scar-banner ${hasScar ? '' : 'pristine'}">
          <em>${hasScar ? '实战战痕' : '新锐入册'}</em>
          <span>${escapeHtml(scarText)}</span>
        </div>

        <div class="detail-section-title">
          <span>调配至 5 张上阵手牌席</span>
          <button type="button" id="detailOpenModBtn" style="color:var(--p5-cyan);font-size:11px;text-decoration:underline">更换改卡贴纸</button>
        </div>
        <div class="slot-picker">${slotsHtml}</div>

        <button type="button" class="simple-btn sun wide" id="detailCloseBtn">收妥</button>
      </section>
    </div>`;

    paintCardToCanvas($('detailCardCv'), cardId, entry);

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('detailCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('detailOpenModBtn').addEventListener('click', () => {
      playP5Click();
      openModToolboxOverlay(cardId);
    });

    $('detailAwakenBtn')?.addEventListener('click', () => {
      closeOverlay();
      triggerTrueNameAwakening(cardId, {}, () => {
        openCardDetail(cardId);
      });
    });

    $('overlay').querySelectorAll('[data-equip-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = Number(btn.dataset.equipSlot);
        World.equipCardToHand(state, slot, cardId);
        playChooseSound();
        syncBondBadgeUI(null, { forceFlash: true });
        if (ui.view === 'album') renderAlbum();
        else if (ui.view === 'battle') renderHand();
        openCardDetail(cardId);
      });
    });
  }

  /* ==================== 战绩档案与 12 战手下败将战利品黑墙 ==================== */
  function openReputationOverlay() {
    clearScrollBanner();
    playPageSound();
    const rep = World.getReputationInfo(state.reputation);
    const rec = World.getCareerRecords(state);
    const summary = World.getTrophySummary(state);
    const crowdStr = World.formatCrowdCount(World.getCrowdCount(state));

    const cellsHtml = summary.wall.map((w) => {
      if (!w.defeated) {
        return `<div class="trophy-cell locked">
          <div class="trophy-art-box">
            <img src="${escapeHtml(w.portrait)}" alt="">
            <div class="trophy-chains"><svg><use href="#lock"></use></svg><small>${escapeHtml(w.code)}</small></div>
          </div>
          <div class="trophy-foot"><b>${escapeHtml(w.code)} ???</b><small>待挑战</small></div>
        </div>`;
      }
      return `<div class="trophy-cell">
        <div class="trophy-art-box">
          <span class="trophy-grade ${trophyGradeCssClass(w.grade)}">${escapeHtml(w.grade || 'A')}</span>
          <img src="${escapeHtml(w.portrait)}" alt="${escapeHtml(w.rival)}">
          <div class="trophy-tape">${w.risky ? '豪赌炸穿' : '已炸穿'}</div>
        </div>
        <div class="trophy-foot">
          <b>${escapeHtml(w.code)} ${escapeHtml(w.rival)}</b>
          <small>${escapeHtml(w.kidTitle)}</small>
        </div>
      </div>`;
    }).join('');

    $('overlay').innerHTML = `<div class="p5-dossier-layer">
      <header class="topbar dossier-topbar">
        <h1>穿越者战绩档案 · 12战黑墙</h1>
        <button type="button" class="round small" id="dossierCloseBtn"><svg><use href="#close"></use></svg></button>
      </header>
      <div class="p5-dossier-scroll scroll-area">
        <div class="dossier-hero-bar">
          <div class="dossier-hero-thumb"><img src="assets/v5-hero-victory.webp" alt=""></div>
          <div class="dossier-hero-meta">
            <div class="dossier-rank-title">${ransomHtml(rep.title, 0)}</div>
            <div class="dossier-heat-row">
              <span class="dossier-heat-pill">${escapeHtml(crowdStr)}</span>
              <span class="dossier-heat-pill gold">S+ 制霸 ${summary.sPlusCount}/12</span>
            </div>
            <div class="dossier-desc">${escapeHtml(rep.desc)}</div>
          </div>
        </div>

        <div class="dossier-records-grid">
          <div class="dossier-rec-box"><b>${formatNum(rec.bestShotDmg)}</b><small>最高单掌伤</small></div>
          <div class="dossier-rec-box"><b>${rec.bestSingleFlip || 0}张</b><small>单拍连掀</small></div>
          <div class="dossier-rec-box"><b>${state.scrollsUsed || 0}卷</b><small>已读兵书</small></div>
          <div class="dossier-rec-box"><b>${(state.purchasedPacks || []).length}/6</b><small>珍藏卡包</small></div>
        </div>

        <div class="trophy-wall-head">
          <b>四幕 12 战手下败将黑墙</b>
          <span>已击破 ${summary.defeatedCount} / ${summary.total}</span>
        </div>
        <div class="trophy-wall-grid">${cellsHtml}</div>
      </div>
    </div>`;

    $('dossierCloseBtn').addEventListener('click', () => { playPageSound(); closeOverlay(); });
  }

  /* ==================== 重置存档二次确认 ==================== */
  function openResetConfirmOverlay() {
    SFX?.telegraphWarn?.();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>重新回到刚放学的午后？</h1>
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">确定要清空当前书包卡册里的全部藏卡、已读古兵书、竹盘传世信物与四幕闯关记录，从沈婆婆小卖部和阿满合拆第一包重新开始吗？</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">保留进度</button>
        <button type="button" class="simple-btn danger" id="confirmReset">清空重开</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('cancelReset').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('confirmReset').addEventListener('click', () => {
      playStampSound();
      clearBuzzerWindow();
      clearTallyPopTimers();
      state = World.resetSave();
      lastVictoryReport = null;
      lastBondSignature = '';
      ui.shopMode = 'browse';
      ui.specialPackFlow = null;
      ui.albumFilter = 'all';
      ui.albumSwapSlot = -1;
      ui.selectedTrayIdx = -1;
      if (mapRenderer) {
        mapRenderer.setState(state);
        mapRenderer.setActZoom(1, { immediate: true });
      }
      syncZoomTabs('act1');
      closeOverlay();
      switchView('home');
      toast('已回到放学后的梧桐老院，随时和阿满重新开拍！', 2200);
    });
  }

  /* ==================== 全局事件绑定与 60fps 主循环 ==================== */
  function bindAllEvents() {
    // 1. 封面
    $('homeAudioBtn').addEventListener('click', openSoundSettingsOverlay);
    $('homeResetBtn').addEventListener('click', openResetConfirmOverlay);
    $('homeStartBtn').addEventListener('click', () => {
      playP5Click();
      if (!state.openingDone) {
        startOpeningSequence45s();
        return;
      }
      ensureStarterHand();
      if (mapRenderer) {
        const curAct = clamp(state.act || 1, 1, 4);
        mapRenderer.setActZoom(curAct, { immediate: true });
        syncZoomTabs(`act${curAct}`);
      }
      switchView('map');
    });

    // 2. 世界大地图
    $('mapRepBtn').addEventListener('click', openReputationOverlay);
    $('mapAudioBtn').addEventListener('click', openSoundSettingsOverlay);
    $('mapHomeBtn').addEventListener('click', () => { playP5Click(); switchView('home'); });
    $('mapShopBtn').addEventListener('click', () => {
      playPageSound();
      ui.returnFromShop = 'map';
      switchView('shop');
    });
    $('mapAlbumBtn').addEventListener('click', () => {
      playPageSound();
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('mapBankPotBtn').addEventListener('click', () => {
      if (!state.pot || state.pot.mao <= 0) return;
      const res = World.bankPot(state);
      SFX.bankPot();
      syncGlobalUI();
      toast(`彩池揣兜落袋 +${formatMoney(res.bankedMao)}！快去沈婆婆柜台抢购珍藏包与兵书！`, 2400);
    });
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.addEventListener('click', () => applyMapZoomMode(btn.dataset.zoom));
    });
    $('mapRumorBtn').addEventListener('click', () => {
      state.rumorIdx = (state.rumorIdx || 0) + 1;
      $('mapRumorText').textContent = Story.getStreetChatter(state);
      playP5Click();
    });
    $('mapQuickGoBtn').addEventListener('click', () => {
      const recId = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(recId);
      handleMapNodeClick(recId);
    });

    // 3. 井盖战场
    $('battleRivalBtn').addEventListener('click', openBattleIntelOverlay);
    $('bondBadgeBtn').addEventListener('click', () => {
      if (!sim?.simulating && !battle.cutsceneActive) openBondCodexOverlay();
    });
    $('battleMenuBtn').addEventListener('click', openBattleMenuOverlay);
    $('steadyBtn').addEventListener('click', activateSteadyPlusOne);
    $('hunterBtn').addEventListener('click', activateHunterMode);
    $('inlSkipTutBtn').addEventListener('click', () => {
      playP5Click();
      battle._holdBossForTutHunter = false;
      World.fastForwardOpening(state, true);
      Cards.clearTextureCache?.();
      setBattleTutorialStep(0);
      renderHand();
      syncBondBadgeUI(null, { forceFlash: true });
      updateBattleHUD();
      updateBalatroFormulaBar(null);
      toast('教学已跳过：⑤HR 卧龙·诸葛亮与 5 席手牌已就绪，自由开拍！', 2200);
    });

    // 4. 沈婆婆高珍惜小卖部
    $('shopBackBtn').addEventListener('click', () => {
      if (ui.specialPackFlow) return;
      if (packExp && (packExp.phase === 'tear' || packExp.phase === 'rub') && Array.isArray(packExp.cards)) {
        for (const it of packExp.cards) {
          if (it?.card && !it._settled) {
            it._settled = true;
            World.addCardToCollection(state, it.card.id, { awakened: false });
          }
        }
        World.saveState(state);
        syncGlobalUI();
      }
      playPageSound();
      if (ui.shopMode !== 'browse') {
        ui.shopMode = 'browse';
        renderShopView();
        return;
      }
      switchView(ui.returnFromShop || 'map');
    });
    $('shopPacksOverviewBtn').addEventListener('click', openPacks6OverviewModal);
    $('auntShenBar').addEventListener('click', () => {
      playP5Click();
      refreshAuntShenBar('enter', { shake: true });
    });
    $('shopBondTableBtn').addEventListener('click', openBondCodexOverlay);
    $('openModBoxBtn').addEventListener('click', () => {
      playP5Click();
      openModToolboxOverlay();
    });
    $('packActionBtn').addEventListener('click', () => {
      if (packExp && packExp.phase !== 'preview') {
        playP5Click();
        packExp.quickAction();
      }
    });
    $('packAwakenAllBtn').addEventListener('click', () => {
      playP5Click();
      triggerBatchTrueNameAwakening(ui.lastUnawakenedIds, () => {
        renderShopView();
      });
    });
    $('packReturnCounterBtn').addEventListener('click', () => {
      playP5Click();
      if (typeof ui.specialPackCallback === 'function') {
        const cb = ui.specialPackCallback;
        ui.specialPackCallback = null;
        cb();
        return;
      }
      ui.shopMode = 'browse';
      refreshAuntShenBar('enter');
      renderShopView();
    });

    // 5. 书包卡册
    const leaveAlbum = () => {
      playPageSound();
      ui.albumSwapSlot = -1;
      switchView(ui.returnFromAlbum || 'map');
    };
    $('albumBackBtn').addEventListener('click', leaveAlbum);
    $('albumGoBackBtn').addEventListener('click', leaveAlbum);
    $('albumBondPreviewBtn').addEventListener('click', openBondCodexOverlay);
    $('albumShopBtn').addEventListener('click', () => {
      playPageSound();
      ui.returnFromShop = 'album';
      switchView('shop');
    });
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        playPageSound();
        setAlbumFilter(btn.dataset.filter);
      });
    });
  }

  function startLoop() {
    let last = performance.now();
    function tick(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (ui.view === 'map' && mapRenderer) {
        mapRenderer.step(dt);
        mapRenderer.draw(now, state);
      }
      if (ui.view === 'battle' && sim) {
        sim.step(dt);
        sim.draw(now);
      }
      if (ui.view === 'shop' && ui.shopMode !== 'browse' && packExp) {
        packExp.step(dt);
        packExp.draw(now);
      }
      if (peelRitual) {
        peelRitual.step(dt);
        peelRitual.draw(now);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  async function boot() {
    state = World.loadState();
    resizeStage();
    if (Cine?.mount) Cine.mount($('stage'));

    await Cards.loadImages('../web/assets/');
    Cards.preloadCardArts?.();
    Packs.preloadPackArts?.();
    await (SFX?.load?.() || Promise.resolve());
    syncAudioButtons();

    sim = new Phys.TableSim($('field'), { onShotSettled: handleShotSettled });
    mapRenderer = new MapRendererCtor($('mapCanvas'), {
      initialAct: state.act || 1,
      state,
      mapSrc: 'assets/world-map.webp',
      rivalsDir: 'assets/rivals/',
      onNodeClick: (id) => handleMapNodeClick(id),
      onCameraChange: (cam) => {
        if (!cam) return;
        const actView = clamp(cam.actView || 1, 1, 4);
        syncZoomTabs(`act${actView}`);
      }
    });

    packExp = new Packs.PackExperience($('packCanvas'), {
      onStateChange: onPackStateChange,
      onRequestBuy: () => {
        if (ui.activePackId) tryBuyAndOpenShopPack(ui.activePackId);
      },
      onCardRevealed: (item) => {
        if (item?.card && !item._settled) {
          item._settled = true;
          World.addCardToCollection(state, item.card.id, { awakened: false });
          World.saveState(state);
          syncGlobalUI();
        }
      },
      onComplete: (items) => {
        if (Array.isArray(items)) {
          for (const it of items) {
            if (it?.card && !it._settled) {
              it._settled = true;
              World.addCardToCollection(state, it.card.id, { awakened: false });
            }
          }
          ui.lastPackCards = items.slice();
        }
        ui.shopMode = 'tear_done';
        World.saveState(state);
        syncGlobalUI();
        renderShopView();
      }
    });

    bindAllEvents();
    bindTableInput();
    syncAudioButtons();
    syncGlobalUI();
    window.addEventListener('resize', resizeStage);
    if (typeof ResizeObserver === 'function' && $('safe')) {
      new ResizeObserver(() => resizeStage()).observe($('safe'));
    }

    // 暴露 QA 自动化验收与调试总接口
    window.V4App = {
      version: VERSION,
      getState: () => state,
      getBattle: () => battle,
      getSim: () => sim,
      getMap: () => mapRenderer,
      getCine: () => Cine,
      getLastVictoryReport: () => lastVictoryReport,
      switchView,
      setAlbumFilter,
      playComicScene,
      startOpeningSequence45s,
      skipOpeningTutorialToMap,
      startAct4DestinyClimax,
      triggerTrueNameAwakening,
      playScrollUpgradeBanner,
      syncBondBadgeUI,
      playBalatroChainTally,
      openBondCodexOverlay,
      openPreBattleOverlay,
      startBattle,
      activateHunterMode,
      activateSteadyPlusOne,
      setBattleTutorialStep,
      spawnCrowdCheer,
      openBattleMenuOverlay,
      openMoveGuideOverlay,
      openModToolboxOverlay,
      openVictoryOverlay,
      openReputationOverlay,
      openDraftOverlay,
      openLossOverlay,
      openCardDetail,
      openBattleIntelOverlay,
      openPacks6OverviewModal,
      openSoundSettingsOverlay,
      openFinaleCrownOverlay
    };

    switchView('home', { immediate: true });
    booted = true;
    startLoop();
  }

  boot();
})();
