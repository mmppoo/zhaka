/* 《这卡我炸定了》v6.0.0 · 万界灵砂 · 国运真名 · 全链路总控引擎
 * 核心架构：
 * 1. 纯穿越快节奏 P5 半身立绘对话教学（开局 45 秒合拆第 1 包 + 1-1 井盖边聊边拍 3 步直白教学 + [跳过教学 ⏭]）
 * 2. 14 张华夏蒙尘真灵（h13~h26）全场景真名觉醒破屏撕假标演出（拆包/卡册/战场首次出牌自动或主动触发）
 * 3. 四幕 12 战真实放大世界地图（200m → 2km → 30km → 苍穹视野）+ 4-1【第 6 包·大夏国运神匣】唯一 ⑧SSR 封神高潮
 * 4. 全流程仅 6 包高珍惜拆包经济 + #2 连胜浮动彩池 + 5 槽左加右乘压桌旧物竹盘 + #5 战后三选一 + #18/#19 幕间烟火与铁箱彩蛋
 * 5. 对手总气血大血条（260 → 4,800,000 HP）×《小丑牌》红蓝三段跳表 HUD × 下半屏 1.45× 虚拟拉线 × 10 秒猎人 & 1.8s 压哨保护窗
 */
(function () {
  'use strict';

  const VERSION = '6.0.0';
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
  let relicPopTimers = [];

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
    tutorialStep: 0, // 0=关闭 | 1=下半屏翘边灌风 | 2=真名觉醒诸葛亮 | 3=满6格10秒猎人
    zhugeAwakenedInTut: false,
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

  function playP5Click() {
    if (SFX?.p5Click) SFX.p5Click();
    else if (SFX?.clack) SFX.clack(false, 0.35);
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
    return { def, entry, awakened, stage, info, stats };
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
    return state.handIds.map((cid) => {
      const entry = getEntry(cid) || { cardId: cid, awakened: !World.isCardDisguised(cid), peelStage: 0, modId: null, scars: null };
      const def = Cards.CARD_MAP[cid] || Cards.CARDS[0];
      const awakened = isEntryAwakened(cid, entry);
      return {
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

  function getShotOpts() {
    const st = getActiveStriker();
    const handDefs = getHandStrikers().map((h) => h.def);
    return {
      combo: battle.combo,
      hunterActive: Boolean(sim?.isHunterActive?.()),
      orderedRelics: (state.relics || []).slice(),
      relics: (state.relics || []).slice(),
      cardMod: st.modId || null,
      activeHandDefs: handDefs,
      comeback: isComebackActive(),
      isRisky: battle.isRisky,
      shotsUsed: battle.shotsUsed,
      shotsLeft: battle.shotsLeft,
      potMao: state.pot?.mao || 0,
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
    // 短屏顶栏 96px、底栏 114px，井盖中心精准卡在净空正中；长屏井盖微偏上留出下半屏舒适拉线带
    const cy = isShort
      ? Math.round((96 + (H - 114)) * 0.5) + 4
      : Math.round(H * 0.462);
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

  /* ==================== 音效开关 ==================== */
  function syncAudioButtons() {
    const on = SFX.isEnabled();
    const href = on ? '#sound' : '#sound-off';
    for (const id of ['homeAudioBtn', 'mapAudioBtn']) {
      const btn = $(id);
      if (!btn) continue;
      btn.innerHTML = `<svg><use href="${href}"></use></svg>`;
      btn.setAttribute('aria-label', on ? '关闭音效' : '开启音效');
    }
  }

  function toggleAudio() {
    SFX.setEnabled(!SFX.isEnabled());
    syncAudioButtons();
    if (SFX.isEnabled()) playP5Click();
    toast(SFX.isEnabled() ? '音效已开启' : '已静音', 1300);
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
    if (verPill) verPill.textContent = `v${VERSION} · 万界灵砂 · 国运真名`;
    const titleHost = $('homeRansomTitle');
    if (titleHost && !titleHost.dataset.ransomReady) {
      titleHost.innerHTML = ransomHtml('这卡我炸定了', 3);
      titleHost.dataset.ransomReady = '1';
    }
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续开拍!' : '开拍!';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · ${actMeta.name} · ${crowdStr}`
      : '穿越识破华夏真名 · 一掌轰穿国运神擂';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // 2. 世界大地图顶栏与底坞
    $('mapRepTitle').textContent = rep.title;
    $('mapRepBadge').textContent = rep.badge || '初识灵砂';
    $('mapActPill').textContent = `${actMeta.shortName || actMeta.name} ${actMeta.scaleLabel || ''}`.trim();
    $('mapRepBarFill').style.width = `${rep.progressPct || 0}%`;
    $('mapWallet').textContent = moneyStr;
    $('mapCrowdCount').textContent = crowdStr;
    $('mapPacksTag').textContent = `珍藏包 ${openedPacksCount}/6`;

    // 小卖部可购珍藏包 / 待开奇物匣 / #19 隐藏彩蛋红点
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

    // 动态热议与推荐下一战
    $('mapRumorText').textContent = Story.getStreetChatter(state);
    const dot = $('mapRumorDot');
    if (dot) dot.className = `rumor-dot tier-${clamp(state.act || 1, 1, 4)}`;

    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode ? (recNode.shortName || `${recNode.code} ${recNode.kid}`) : '去切磋';

    // 4 档视角按钮解锁态同步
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
    if (ui.view === 'battle' && v !== 'battle') {
      clearBuzzerWindow();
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
      $('albumGoBackText').textContent = ui.returnFromAlbum === 'battle' ? '回战场' : '回地图';
      renderAlbum();
    }
  }

  function switchView(v, opts = {}) {
    if (!booted || opts.immediate || opts.noSlash || v === ui.view || !Cine?.slashTransition) {
      applyViewSwitch(v, opts);
      return;
    }
    Cine.slashTransition(() => {
      applyViewSwitch(v, opts);
    });
  }

  function closeOverlay() {
    stopVictoryCounters(false);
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

  /**
   * 快节奏 P5 半身立绘对话播放器：点击任意处秒过下一句，右上角带低调 [跳过教学 ⏭] 或 [跳过 ⏭]
   */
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
      const roleLabel = role === 'player' ? '穿越者' : role === 'aunt' ? '小卖部' : '对手';

      if (mood === 'shock' || mood === 'angry') {
        SFX.clack(true, 0.48);
        SFX.vibrate(18);
      } else {
        playP5Click();
      }

      const leftAv = (typeof f.avatarIdx === 'number' && f.avatarIdx >= 0)
        ? f.avatarIdx
        : (typeof scene.avatarIdx === 'number' && scene.avatarIdx >= 0 ? scene.avatarIdx : 0);
      const leftName = (role === 'rival' && f.speaker) ? f.speaker : (scene.rival || '对手');
      const isRightAunt = role === 'aunt';
      const rightName = isRightAunt ? '沈婆婆' : '你';

      const leftSpeaking = role === 'rival';
      const rightSpeaking = role === 'player' || role === 'aunt';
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
        if (idx >= frames.length) finish();
        else renderFrame();
      });
    };

    renderFrame();
  }

  /* ==================== 开局 45 秒一气呵成：小卖部 4 句对话 + 亲手慢撕第 1 包 -> 直入 1-1 首战 ==================== */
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
    toast('已跳过开局教学：⑤HR 卧龙·诸葛亮与初始 4 卡已就绪！', 2500);
  }

  function startOpeningSequence45s() {
    // 切入沈婆婆小卖部实景背景，第 1 句对话后直接慢撕【第 1 包·合买灵砂包】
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
          // 撕完第 1 包（3兽卡 + ①N 摇扇村夫）-> 后 3 句点破穿越世界观 -> 直入 1-1 井盖首战！
          playComicScene(
            {
              rival: '阿满',
              avatarIdx: 0,
              place: '梧桐老小区 · 沈婆婆小卖部',
              frames: Story.OPENING_POST_PACK
            },
            () => {
              state.openingDone = true;
              // 首发槽 0 放野雀打第 1 步物理翘边，槽 1 放未觉醒诸葛亮打第 2 步真名撕标高潮！
              const order = ['b01_sparrow', 'h13_zhuge', 'b02_turtle', 'b03_frog'].filter((id) => Boolean(getEntry(id)));
              state.handIds = order.slice(0, World.HAND_SIZE);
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

  /* ==================== 所有 14 张华夏蒙尘卡（h13~h26）真名觉醒破屏撕假标仪式 ==================== */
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
    syncGlobalUI();

    const finishAwaken = () => {
      if (opts.inBattle && ui.view === 'battle') {
        renderHand();
        updateBattleHUD();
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
        trueCallQuote: res.trueCallQuote,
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
        stepTag: '真名破防!',
        showSkip: true,
        mood: 'shock'
      });
    } else if (awakenRes) {
      const meta = Story.getTrueNameMeta(awakenRes.cardId);
      showBattleInlineBubble({
        speaker: battle.config?.kid || '对手',
        avatarIdx: battle.config?.avatarIdx ?? 0,
        text: meta?.shockLine || `卧槽？！假标炸碎了——那竟是 ${awakenRes.gradeTag}【${awakenRes.trueTitle}】？！`
      }, {
        stepTag: '全场震惊!',
        showSkip: false,
        mood: 'shock',
        autoHideMs: 3600
      });
    }
  }

  /* ==================== 第四幕 4-1 最高潮：【第 6 包·大夏国运神匣】唯一 SSR 破屏觉醒 ==================== */
  function startAct4DestinyClimax() {
    playComicScene(
      {
        rival: '八岐神使',
        avatarIdx: 9,
        place: '云端国运天擂 · 6,200万全球直播',
        frames: Story.DESTINY_PRE_BOX_FRAMES
      },
      () => {
        // 切入黑金苍穹拆匣舞台，当着全球 6,200 万直播慢撕【第 6 包·大夏国运神匣】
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
              // 四大华夏神话真神全部唤出真名觉醒！以齐天大圣·孙悟空领衔播放红金 SSR 破屏撕标大演出！
              const ssrIds = ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'];
              for (const sid of ssrIds.slice(1)) {
                World.awakenTrueName(state, sid);
              }
              state.destinyBoxOpened = true;
              triggerTrueNameAwakening('h23_wukong', {}, () => {
                // 自动将齐天大圣、哪吒与玩家最强共鸣仙宝装入 4 首发席！
                const bestPartners = ['h22_bagua', 'h21_fenghuo', 'h20_bajiao', 'h25_yangjian', 'h26_xingtian']
                  .filter((id) => Boolean(getEntry(id)));
                const dreamHand = ['h23_wukong', 'h24_nezha', ...bestPartners].slice(0, World.HAND_SIZE);
                dreamHand.forEach((cid, slot) => World.equipCardToHand(state, slot, cid));
                state.activeSlot = 0;
                World.saveState(state);
                ui.specialPackFlow = null;
                toast('四大 ⑧SSR 华夏神话真神（底劲 650）已觉醒入阵！', 2800);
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
      playP5Click();
      ui.returnFromShop = 'map';
      switchView('shop');
      return;
    }

    if (!st.unlocked) {
      SFX.clack(false, 0.3);
      toast(st.lockReason || '先击败前序对手解锁！', 2000);
      return;
    }

    // 4-1 东瀛·八岐神使首次开战：触发【大夏国运神匣】唯一 SSR 封神剧情！
    if (nodeId === 'n4_yamata' && !state.destinyBoxOpened) {
      startAct4DestinyClimax();
      return;
    }

    // 先弹精炼 2~3 句 P5 战前人际交锋对话（重刷自动切 1 句熟人快台词，零复读！），随后展示 #1 明牌选路面板
    const preScene = Story.getPreScene(nodeId, state);
    if (preScene && preScene.frames.length > 0) {
      playComicScene(preScene, () => {
        openPreBattleOverlay(nodeId);
      });
    } else {
      openPreBattleOverlay(nodeId);
    }
  }

  /* ==================== #1 战前明牌选路（稳妥切磋 vs 豪赌踢馆）+ 4 首发快换 ==================== */
  function openPreBattleOverlay(nodeId, initRisky = false) {
    const pv = World.getBattlePreview(nodeId);
    let chooseRisky = Boolean(initRisky);
    let swapSlotIdx = -1;

    const renderModal = () => {
      const cfg = chooseRisky ? pv.risky : pv.safe;
      const st = World.getNodeStatus(state, nodeId);
      ensureStarterHand();

      const nextStreak = (state.pot?.streak || 0) + 1;
      const nextPotMult = World.getPotMultiplier(nextStreak);
      const handIds = state.handIds.slice(0, World.HAND_SIZE);
      const resonance = Cards.findMythResonance({
        hunterActive: true,
        hunterHandIds: handIds.filter((id) => isEntryAwakened(id))
      });

      const handSlotsHtml = handIds.map((cid, idx) => {
        const { def, awakened, info, stats } = getCardDisplay(cid);
        const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
        const isEditing = swapSlotIdx === idx;
        return `<button type="button" class="pre-hand-card ${isEditing ? 'editing' : ''}" data-pre-slot="${idx}" style="--tone:${sch.color}">
          <div class="pre-hand-thumb"><canvas id="preHandCv_${idx}" width="84" height="118"></canvas></div>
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
          const { def, info, stats } = getCardDisplay(entry.cardId, entry);
          const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
          const inHand = handIds.includes(entry.cardId);
          return `<button type="button" class="pre-swap-opt ${inHand ? 'in-hand' : ''}" data-swap-card="${escapeHtml(entry.cardId)}" style="--tone:${sch.color}">
            <b>底劲 ${stats.chips}</b>
            <small>${escapeHtml(info.title)}</small>
          </button>`;
        }).join('');
        swapDrawerHtml = `<div class="pre-swap-drawer">
          <div class="pre-swap-head">
            <span>选择替换首发槽 ${swapSlotIdx + 1} 的卡牌</span>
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
            <strong>${formatNum(cfg.bossMaxHp)} HP</strong>
          </div>

          ${cfg.enemyMove ? `<div class="intent-line">
            <svg><use href="#warn"></use></svg>
            <span>阵眼预告：<b>${escapeHtml(cfg.enemyMove.name)}</b>（${escapeHtml(cfg.enemyMove.desc)}）</span>
          </div>` : ''}

          <div class="pot-mini-line">
            本局获胜滚入连胜彩池（下一档 <b>×${nextPotMult.toFixed(1)}</b>）· ${escapeHtml(cfg.shortcutHint || '')}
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
            <div class="pre-hand-head">
              <span>4 张首发手牌（点卡槽快换）</span>
              <small>${resonance ? `共鸣 ${resonance.label} ×${resonance.xMult.toFixed(2)}` : '可凑名将+灵宝共鸣'}</small>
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

      handIds.forEach((cid, idx) => {
        paintCardToCanvas($(`preHandCv_${idx}`), cid);
      });

      $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
      $('pickSafeBtn').addEventListener('click', () => { chooseRisky = false; playP5Click(); renderModal(); });
      $('pickRiskyBtn').addEventListener('click', () => { chooseRisky = true; SFX.telegraphWarn(); renderModal(); });

      $('overlay').querySelectorAll('[data-pre-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.preSlot);
          swapSlotIdx = swapSlotIdx === idx ? -1 : idx;
          playP5Click();
          renderModal();
        });
      });

      const closeSwap = $('preCloseSwap');
      if (closeSwap) {
        closeSwap.addEventListener('click', () => { swapSlotIdx = -1; playP5Click(); renderModal(); });
      }

      $('overlay').querySelectorAll('[data-swap-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cid = btn.dataset.swapCard;
          if (swapSlotIdx >= 0 && cid) {
            World.equipCardToHand(state, swapSlotIdx, cid);
            swapSlotIdx = -1;
            playP5Click();
            renderModal();
          }
        });
      });

      $('preOpenAlbumBtn').addEventListener('click', () => {
        playP5Click();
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

  /* ==================== 井盖战斗总控：双轨大血条 × 小丑牌跳表 × 1-1 三步教学 × 10秒猎人 × 压哨窗 ==================== */
  let inlineBubbleTimer = null;
  function showBattleInlineBubble(data, opts = {}) {
    clearTimeout(inlineBubbleTimer);
    const box = $('battleInlineDlg');
    if (!box || !data) return;
    $('inlAvatarImg').src = rivalPortraitUrl(data.avatarIdx ?? battle.config?.avatarIdx ?? 0);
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
        stepTag: '教学 1/3 · 下半屏拉线撬边',
        showSkip: true
      });
    } else if (step === 2) {
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step2_mock, {
        stepTag: '教学 2/3 · 点选村夫唤出真名!',
        showSkip: true
      });
      renderHand();
    } else if (step === 3) {
      showBattleInlineBubble(Story.BATTLE_TUTORIAL_BUBBLES.step3_hunter, {
        stepTag: '教学 3/3 · 开启10秒猎人!',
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

  function clearRelicPopTimers() {
    while (relicPopTimers.length) {
      clearTimeout(relicPopTimers.pop());
    }
  }

  function startBattle(nodeId, isRisky = false, opts = {}) {
    clearBuzzerWindow();
    clearRelicPopTimers();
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
    battle.ended = false;
    dragAim = null;
    hunterPointer = null;

    $('kidEmoBadge')?.classList.add('hidden');
    $('battleRivalBtn')?.classList.remove('shock-shake');

    sim.loadBattle({
      ...cfg,
      bossMaxHp: cfg.bossMaxHp,
      bossHp: cfg.bossMaxHp,
      orderedRelics: (state.relics || []).slice(),
      tools: state.tools || {}
    });

    const launchArena = () => {
      switchView('battle', { immediate: true });
      const isTut11 = nodeId === 'n1_aman' && !state.tutorialDone;
      if (isTut11) {
        setBattleTutorialStep(1);
      } else {
        setBattleTutorialStep(0);
        if (cfg.intro) toast(cfg.intro, 2400);
      }
      updateBalatroFormulaBar(null);
    };

    if (opts.playCutIn !== false && Cine?.battleCutIn) {
      Cine.battleCutIn({
        rivalName: cfg.kid,
        rivalIdx: cfg.avatarIdx,
        rivalTag: cfg.isRisky ? `豪赌 ×${cfg.riskyMult}` : `${cfg.code} · ${formatNum(cfg.bossMaxHp)} HP`,
        slogan: cfg.act >= 4 ? '真名镇世!' : '这卡我炸定了!'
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
        <div><b>${escapeHtml(meta.name)}</b> <small>${escapeHtml(meta.sub)}</small></div>
      </button>`;
    }).join('');

    hostEl.querySelectorAll('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sim?.simulating || battle.ended || battle.cutsceneActive) return;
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

    hostEl.innerHTML = state.handIds.slice(0, World.HAND_SIZE).map((cid, idx) => {
      const { def, awakened, info, stats } = getCardDisplay(cid);
      const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
      const mat = Cards.MATERIALS[def.mat] || Cards.MATERIALS.thin;
      const chosen = !hunterOn && idx === state.activeSlot;
      const hunterRot = hunterOn && idx === battle.hunterRotSlot;
      const inRelay = relayIdSet.has(cid);
      const needsAwaken = !awakened && (def.isDisguisedCard || def.isFake);

      let topBadge = '';
      if (needsAwaken) topBadge = '<span class="hand-badge-top awaken">真名!</span>';
      else if (inRelay) topBadge = '<span class="hand-badge-top relay">留场</span>';

      return `<button type="button" class="hand-card ${chosen ? 'chosen' : ''} ${hunterRot ? 'hunter-rot' : ''}" data-slot="${idx}">
        <span class="hand-mat-corner" style="--mat-c:${mat.color}">${escapeHtml(mat.short || mat.name.slice(0, 1))}</span>
        ${topBadge}
        <div class="hand-card-art"><canvas id="handCv_${idx}" width="100" height="140"></canvas></div>
        <div class="hand-stat-pill" style="--tone:${sch.color}">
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
        if (sim?.simulating || battle.ended || battle.cutsceneActive || sim?.isHunterActive?.()) return;
        const idx = Number(btn.dataset.slot) || 0;
        state.activeSlot = idx;
        playP5Click();
        const cid = state.handIds[idx];
        // 若点选了未觉醒的华夏蒙尘卡（如 1-1 第 2 步点选摇扇村夫），当场触发真名觉醒破屏撕假标大演出！
        if (cid && World.isCardDisguised(cid) && !World.isCardAwakened(state, cid)) {
          triggerTrueNameAwakening(cid, { inBattle: true }, () => {
            // 顺便自动切为该名将最擅长的招牌手法（如诸葛亮拱掌借东风、关羽斜切拖刀斩）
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

  function animateRelicStepsSequence(relicSteps) {
    clearRelicPopTimers();
    if (!Array.isArray(relicSteps) || !relicSteps.length) return;
    let stepDelay = 0;
    relicSteps.forEach((step, idx) => {
      if (!step.triggered) return;
      const t = setTimeout(() => {
        const slotEl = $(`bRelicSlot_${idx}`);
        if (!slotEl) return;
        slotEl.classList.remove('pop');
        slotEl.querySelectorAll('.r-pop-val').forEach((n) => n.remove());
        void slotEl.offsetWidth;
        slotEl.classList.add('pop');

        const popTag = document.createElement('span');
        popTag.className = 'r-pop-val';
        if (step.xMult > 1.0) popTag.textContent = `×${step.xMult.toFixed(2)}`;
        else if (step.addMult > 0) popTag.textContent = `+${step.addMult}M`;
        else popTag.textContent = `+${step.addChips}C`;
        slotEl.appendChild(popTag);

        SFX?.relicPing?.(idx, step.kind === 'xmult' || step.xMult > 1.0);
        setTimeout(() => popTag.remove(), 650);
      }, stepDelay);
      relicPopTimers.push(t);
      stepDelay += 78;
    });
  }

  function bumpFormulaNode(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 160);
  }

  function updateBalatroFormulaBar(pvOrStats, animateFinal = false) {
    const row = $('balatroRow');
    if (!row) return;
    const st = getActiveStriker();
    const { stats: cardStats } = getCardDisplay(st.cardId, st.entry);

    const tally = pvOrStats?.tally || null;
    const chips = tally ? tally.totalChips : cardStats.chips;
    const addMult = tally ? Number(tally.additiveMult).toFixed(1) : '1.0';
    const xMult = tally ? Number(tally.totalXMult).toFixed(2) : (Phys.computeComboXMult ? Phys.computeComboXMult(battle.combo).toFixed(2) : '1.00');
    const finalDmg = tally ? tally.finalDamage : Math.round(chips * Number(addMult) * Number(xMult));

    $('bChips').textContent = formatNum(chips);
    $('bAddMult').textContent = addMult;
    $('bXMult').textContent = `×${xMult}`;

    if (animateFinal && Cine?.animateCount) {
      bumpFormulaNode('bChips');
      bumpFormulaNode('bAddMult');
      bumpFormulaNode('bXMult');
      bumpFormulaNode('bFinalDmg');
      Cine.animateCount($('bFinalDmg'), 0, finalDmg, 280, (v) => formatNum(Math.round(v)), { sound: false });
    } else {
      $('bFinalDmg').textContent = formatNum(finalDmg);
    }

    const isSweet = Boolean(pvOrStats?.sweet);
    const myth = tally?.mythResonance || pvOrStats?.mythResonance || null;
    row.classList.toggle('is-sweet', isSweet);
    row.classList.toggle('myth-fire', Boolean(myth));

    const gauge = $('aimGauge');
    const tagEl = $('bFormulaTag');
    if (dragAim && pvOrStats && pvOrStats.anchor && !animateFinal) {
      gauge.classList.remove('hidden');
      tagEl.classList.add('hidden');
      const band = pvOrStats.sweetBand || Phys.SWEET_BAND_DEFAULT || [0.72, 0.88];
      $('gaugeSweet').style.left = `${Math.round(band[0] * 100)}%`;
      $('gaugeSweet').style.width = `${Math.max(8, Math.round((band[1] - band[0]) * 100))}%`;
      const pct = clamp(Math.round((pvOrStats.power || 0) * 100), 0, 100);
      $('gaugeFill').style.width = `${pct}%`;
      $('gaugePin').style.left = `calc(${pct}% - 2px)`;
    } else {
      gauge.classList.add('hidden');
      tagEl.classList.remove('hidden');
      if (myth) {
        tagEl.textContent = `${myth.name} ×${myth.xMult.toFixed(2)}`;
      } else if (sim?.isHunterActive?.()) {
        tagEl.textContent = '狂点/短划井盖 · 4首发轮转!';
      } else if (isSweet && animateFinal) {
        tagEl.textContent = '巧劲暴击 ×1.50!';
      } else {
        const styleName = World.STYLE_META[battle.style]?.name || '拱掌';
        tagEl.textContent = `${styleName} · 下半屏拉线瞄翘边`;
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

    // 对手总气血大血条 + #16 历史最佳幽灵线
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

    // 拍数 / 猎人倒计时胶囊
    const hunterOn = Boolean(sim?.isHunterActive?.());
    const shotsBox = $('shotsBox');
    if (hunterOn) {
      shotsBox.classList.add('hunter-on');
      shotsBox.classList.remove('comeback');
      $('shotsPrefix').textContent = '猎人';
      $('shotsLeftNum').textContent = (sim.hunter.remainSec || 0).toFixed(1);
      $('shotsUnit').textContent = 's';
    } else {
      shotsBox.classList.remove('hunter-on');
      shotsBox.classList.toggle('comeback', isComebackActive());
      $('shotsPrefix').textContent = isComebackActive() ? '绝境' : '剩';
      $('shotsLeftNum').textContent = String(battle.shotsLeft);
      $('shotsUnit').textContent = '拍';
    }

    // 连招与彩池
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

    // 实时围观 / 6,200 万全球直播角标
    const liveCrowd = World.getCrowdCount(state, battle.nodeId);
    $('battleLiveText').textContent = World.formatCrowdCount(liveCrowd);
    $('battleLivePill').classList.toggle('is-global-live', cfg.act >= 4 || liveCrowd >= 10000000);

    // 6 格气势槽与 [稳盘+1拍(3格)] / [★10秒猎人!(6格)] 引擎钮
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
      hunterBtn.querySelector('.hunter-main').textContent = `★ ${(sim.hunter.remainSec || 0).toFixed(1)}s 狂轰!`;
      $('hunterSubText').textContent = `狂点井盖 · ${sim.hunter.combo || 1}连击`;
    } else {
      const canHunter = !battle.ended && battle.qi >= 6;
      hunterBtn.disabled = !canHunter;
      hunterBtn.classList.remove('active');
      hunterBtn.classList.toggle('ready', canHunter);
      hunterBtn.querySelector('.hunter-main').textContent = '★10秒猎人!';
      const hasWatch = (state.relics || []).includes('j12_stopwatch');
      $('hunterSubText').textContent = canHunter
        ? `点击引爆${hasWatch ? '12' : '10'}秒狂拍!`
        : '满6格免蓄狂轰';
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
    const col = eventType === 'true_name' || eventType === 'hunter' ? '#FFD43B' : eventType === 'sweet' ? '#3CE8D5' : '#E60012';
    bar.className = 'crowd-barrage';
    bar.style.setProperty('--cheer-c', col);
    bar.innerHTML = `<b>${battle.config?.act >= 4 ? '直播' : '围观'}</b>${escapeHtml(text)}`;
    track.appendChild(bar);
    setTimeout(() => bar.remove(), 3500);
  }

  /* ==================== 下半屏 1.45× 相对位移虚拟拉线瞄准 + 10 秒猎人极速点划 ==================== */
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

    // 下半屏舒适虚拟触控区：拇指完全不挡井盖，自动映射至目标敌卡迎风翘边并支持 360° 全向拉线！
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

    // 按玩家落指水平位置智能挑选左/中/右目标敌卡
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
      // 施力方向为 -rawDx, -rawDy；锚点自动落在目标卡迎风侧边缘外 16px 灌风最佳点！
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

      // 10 秒猎人时刻：极速点按 / 短划免蓄力连发！
      if (sim.isHunterActive()) {
        hunterPointer = { id: e.pointerId, start: pt, firedOnMove: false };
        return;
      }

      if (sim.simulating || battle.shotsLeft <= 0) return;

      // 若当前选中的是未觉醒华夏蒙尘卡，按下瞄准前先自动唤醒真名！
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
          // 点在下半屏外侧也能自动轰击场上最近敌卡！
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

      if (cancelled || battle.ended || sim.simulating || battle.shotsLeft <= 0) {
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

      // 1-1 教学第 2 步防误秒保护：若玩家用刚觉醒的诸葛亮一掌伤害足以直接秒杀阿满，且尚未体验第 3 步 10 秒猎人教学，
      // 保留阿满 55 HP 丝血进第 3 步满 6 格气体验 10 秒猎人狂轰终结！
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

  /* ==================== 激活 10 秒猎人时刻 & 3 格气稳盘+1拍 ==================== */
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
    battle._holdBossForTutHunter = false;

    // 开启猎人前若 4 首发中有未觉醒华夏卡，静默补全真身助战
    for (const cid of state.handIds) {
      if (World.isCardDisguised(cid) && !World.isCardAwakened(state, cid)) {
        World.awakenTrueName(state, cid);
      }
    }
    Cards.clearTextureCache?.();

    battle.qi = 0;
    battle.hunterUsed = true;
    battle.hunterRotSlot = 0;
    if (battle.tutorialStep === 3) {
      hideBattleInlineBubble();
    }

    const handStrikers = getHandStrikers();
    const hasStopwatch = (state.relics || []).includes('j12_stopwatch');
    const dur = hasStopwatch ? 12.0 : 10.0;

    spawnCrowdCheer('hunter');
    renderHand();

    sim.startHunterMode({
      durationSec: dur,
      handCards: handStrikers,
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

  /* ==================== 单拍物理结算回调：扣减 Boss 大血条、旧物逐槽跳表、清台补阵、胜负与 1.8s 压哨窗 ==================== */
  function handleShotSettled(stats) {
    if (!stats || battle.ended) return;

    const tally = stats.tally || { finalDamage: stats.totalDamage || 0, relicSteps: [] };
    const shotDmg = Math.max(0, Math.round(tally.finalDamage || stats.totalDamage || 0));

    // 统计单局表现与单卡贡献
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

    // 连招与气势更新
    if (stats.hunterActive) {
      battle.combo = stats.hunterCombo || battle.combo;
    } else {
      if (stats.comboGain > 0) battle.combo += stats.comboGain;
      else if (stats.comboGain < 0) battle.combo = 0;
      battle.qi = clamp(Number((battle.qi + (stats.qiGain || 0)).toFixed(2)), 0, 6);
    }

    // 扣减对手总气血大血条（含 1-1 第 2 步锁 55 HP 进猎人教学保护）
    let nextHp = Math.max(0, battle.bossHp - shotDmg);
    if (battle._holdBossForTutHunter && nextHp <= 0) {
      nextHp = 55;
      battle._holdBossForTutHunter = false;
      battle.qi = 6;
      sim.setBossHp(nextHp, battle.bossMaxHp);
      sim._battleEnded = false;
    } else {
      sim.setBossHp(nextHp, battle.bossMaxHp);
    }
    battle.dealtDamage += (battle.bossHp - nextHp);
    battle.bossHp = nextHp;

    // 血条受击闪光 + 5 槽旧物从左到右弹跳闪光 + 小丑牌三段跳表
    const hpBox = $('bossHpBox');
    if (hpBox && shotDmg > 0) {
      hpBox.classList.remove('hit-flash');
      void hpBox.offsetWidth;
      hpBox.classList.add('hit-flash');
      setTimeout(() => hpBox.classList.remove('hit-flash'), 240);
    }

    animateRelicStepsSequence(tally.relicSteps);
    updateBalatroFormulaBar(stats, true);
    renderHand();
    updateBattleHUD();

    // 触发弹幕欢呼
    if (tally.mythResonance) spawnCrowdCheer('myth');
    else if (stats.interruptedIntent) spawnCrowdCheer('interrupt');
    else if (stats.sweet) spawnCrowdCheer('sweet');
    else if ((stats.flippedCount || 0) >= 2) spawnCrowdCheer('multi_flip');

    // 1. 判定是否轰穿对手总气血 -> 立即获胜！
    if (battle.bossHp <= 0) {
      if (sim.isHunterActive()) sim.stopHunterMode('boss_defeated');
      finishBattleWin();
      return;
    }

    // 猎人模式下由猎人秒表继续驱动，不走常态回合推进
    if (stats.hunterActive || sim.isHunterActive()) {
      return;
    }

    // 2. 清台但 Boss 血条未空 -> 爽快补刷下一波带破绽敌阵！
    if (getRemainTargets().length === 0 && battle.bossHp > 0) {
      sim.refillFormation({ force: true, reason: 'wave_clear' });
    } else {
      // 常态推进敌方阵眼倒计时
      sim.advanceEnemyIntent();
    }

    // 3. 1-1 首战 3 步教学自动推进
    if (battle.nodeId === 'n1_aman' && !state.tutorialDone) {
      if (battle.tutorialStep === 1) {
        setBattleTutorialStep(2);
        // 高亮切到第 2 张手牌诸葛亮（若尚未点选）
        const zhugeIdx = state.handIds.indexOf('h13_zhuge');
        if (zhugeIdx >= 0 && !World.isCardAwakened(state, 'h13_zhuge')) {
          toast('点底部【摇扇村夫】手牌，当场唤出华夏真名！', 2400);
        }
      } else if (battle.tutorialStep === 2 && World.isCardAwakened(state, 'h13_zhuge')) {
        battle.qi = 6;
        setBattleTutorialStep(3);
      }
    }

    updateBattleHUD();

    // 4. 拍数耗尽判定（支持最后一拍满气 1.8s 压哨拔栓保护窗！）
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
  }

  /* ==================== 胜利闭环：ALL-OUT 定格 -> 1屏战绩&彩池 -> #5 三选一旧物/贴纸 -> #18 幕间&奇物匣 ==================== */
  function stopVictoryCounters(commitFinal) {
    while (activeVictoryCounters.length) {
      const c = activeVictoryCounters.pop();
      try { c.cancel?.(commitFinal); } catch (_) {}
    }
  }

  function finishBattleWin() {
    if (battle.ended) return;
    battle.ended = true;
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
        sub: `${cfg.code} ${cfg.kid} · ${formatNum(cfg.bossMaxHp)} HP 击破`,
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
    const comment = winInfo.hotComments?.[0] || { author: '围观牌友', tag: '现场热评', likes: 88, text: '左加右乘一掌清穿，太猛了！' };

    const badgesHtml = (gInfo.badges || []).map((b) => `<span class="p5-vic-badge-chip">${escapeHtml(b)}</span>`).join('');
    let newsParts = [];
    if (winInfo.droppedTool === 'magnetWrench') newsParts.push('获得【磁石扳手】（扣角撬边+5° & 可去小卖部撬老院重铁井盖）');
    if (winInfo.droppedTool === 'voltCutter') newsParts.push('获得【紫电裁卡刀】（斜切破膜+35% & 可去小卖部切老铁箱）');
    if (winInfo.giftedPackId) newsParts.push('馆主陆峥赠予【第4包·馆主奇物匣】');
    if (winInfo.scarUpdate?.newBossKill) newsParts.push(`卡牌铭刻永久战痕【斩·${winInfo.scarUpdate.newBossKill}】`);
    const newsText = newsParts.length ? newsParts.join(' · ') : `小卖部已刷新 3 件在售旧物/改卡贴 · 同幕继承余气 ${state.carryOverQi}/6`;

    $('overlay').innerHTML = `<div class="p5-victory-layer" id="victoryLayer">
      <div class="p5-vic-starburst"></div>
      <div class="p5-vic-slash-bg"></div>
      <img class="p5-vic-hero" src="assets/v5-hero-victory.webp" alt="">

      <div class="p5-vic-content">
        <div class="p5-vic-header">
          <div class="p5-vic-banner">
            <span class="p5-vic-kicker">VICTORY // ${escapeHtml(cfg.code)} 击破</span>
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
            <span class="p5-stat-lbl">总轰破气血 / 掀卡</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num cyan">${formatNum(cfg.bossMaxHp)} HP · ${battle.flipsTotal}翻</b></span>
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
        toast(`稳妥落袋 +${formatMoney(b.bankedMao)}！可去沈婆婆柜台买限购珍藏包！`, 2300);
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

  /* ==================== #5 战后三选一压桌旧物 / 手工改卡贴纸（含满 5 槽替换选择器） ==================== */
  function openDraftOverlay(onDone) {
    const choices = World.rollDraftChoices(state);

    const renderChoices = () => {
      const cardsHtml = choices.map((ch, idx) => {
        const isRelic = ch.type === 'relic';
        const relicObj = isRelic ? World.getRelicById(ch.relicId) : null;
        const visualHtml = isRelic
          ? renderRelicBadgeHtml(relicObj, 42)
          : `<div class="draft-emblem" style="--emblem-c:${escapeHtml(ch.color || '#FFD43B')}"><svg><use href="${ch.type === 'mod' ? '#wrench' : '#star'}"></use></svg></div>`;

        return `<button type="button" class="draft-card type-${escapeHtml(ch.type)} ${ch.relicKind === 'xmult' ? 'kind-xmult' : ''}" data-draft-idx="${idx}">
          ${visualHtml}
          <div class="draft-body">
            <div class="draft-kicker">
              <em>${escapeHtml(ch.badge || '奖励')}</em>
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
          <p class="draft-sub">压桌竹盘 (${(state.relics || []).length}/5) · 左摆【+加区】右摆【×连乘】伤害翻倍</p>
          <div class="draft-list">${cardsHtml}</div>
        </section>
      </div>`;

      $('overlay').querySelectorAll('[data-draft-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const picked = choices[Number(btn.dataset.draftIdx)];
          if (!picked) return;
          const res = World.applyDraftChoice(state, picked);
          if (res.needReplace) {
            openRelicReplaceOverlay(picked.relicId, () => {
              closeOverlay();
              syncGlobalUI();
              if (typeof onDone === 'function') onDone();
            });
            return;
          }
          SFX.perfectHit();
          closeOverlay();
          syncGlobalUI();
          toast(res.summary || '战利品已入袋！', 2200);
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
        <p class="draft-sub">新旧物：【${escapeHtml(newR.name)}】(${escapeHtml(newR.desc)})</p>
        <div class="draft-list">${listHtml}</div>
        <button type="button" class="simple-btn wide" id="cancelRepRelicBtn">放弃新旧物（保留原竹盘）</button>
      </section>
    </div>`;

    $('overlay').querySelectorAll('[data-rep-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.repIdx);
        const res = World.addRelicToTray(state, newRelicId, idx);
        SFX.perfectHit();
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
    // 1. 若有 #18 幕间烟火喘息（1-3 橘子汽水 / 2-3 夜市烤串+馆主奇物匣 / 3-3 沈婆婆热汤圆）
    if (winInfo?.pendingInterludeId) {
      const inter = Story.getInterludeById(winInfo.pendingInterludeId);
      if (inter) {
        openInterludeOverlay(inter, () => {
          if (inter.giftPackId && !World.isPackPurchased(state, inter.giftPackId)) {
            // 2-3 陆峥赠予【第 4 包·馆主奇物匣】：当场切入拆匣舞台免费开启！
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

    // 2. 若终局 4-3 雷霆主神使首通：弹出大夏国运封神终章加冕！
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
    SFX.mapZoom();
    const linesHtml = (inter.lines || []).map((ln) => `<p>${escapeHtml(ln)}</p>`).join('');

    $('overlay').innerHTML = `<div class="chapter-showcase">
      <div class="chapter-top">
        <span class="chapter-badge">${escapeHtml(inter.badge || '#18 幕间烟火喘息')}</span>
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
      playP5Click();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    };

    $('interSkipBtn').addEventListener('click', finish);
    $('interNextBtn').addEventListener('click', finish);
  }

  function openFinaleCrownOverlay(onDone) {
    SFX?.trueNameAwaken?.('SSR');
    $('overlay').innerHTML = `<div class="crown-showcase">
      <section class="crown-card" style="--crown-c:#FFD43B">
        <div class="crown-icon-ring"><svg><use href="#crown"></use></svg></div>
        <div class="crown-ribbon">GREAT XIA DESTINY // 国运封神终章</div>
        <h1 class="crown-title">${ransomHtml('大夏护国神主!', 0)}</h1>
        <p class="crown-sub">全球 6,200 万直播见证！你以华夏千古人杰与上古真神之真名，一掌轰穿 480 万苍穹至高神擂，定大夏百年国运无双！</p>
        <div class="crown-unlock">全 4 幕 12 战自由挑战已开放：可随时冲击全关卡【S+ 豪赌制霸】与更高千万级神掌纪录！</div>
        <button type="button" class="simple-btn gold-blaze wide" id="finaleAcceptBtn">荣耀归院 · 自由挑战!</button>
      </section>
    </div>`;
    $('finaleAcceptBtn').addEventListener('click', () => {
      SFX.perfectHit();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ==================== #13/#14 败北碎彩池演出 & [⚡0.3秒再拍一把] 零确认瞬重拍 ==================== */
  function finishBattleLoss() {
    if (battle.ended) return;
    battle.ended = true;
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
          <small style="color:var(--p5-muted);font-size:10.5px">剩余 ${formatNum(battle.bossHp)} / ${formatNum(battle.bossMaxHp)} HP · 巧劲满6格开10秒猎人可瞬间清穿！</small>
        </div>

        <button type="button" class="simple-btn sun instant-retry-btn" id="lossInstantRetryBtn"><svg><use href="#bolt"></use></svg> 0.3秒再拍一把!</button>
        <div class="btn-row">
          <button type="button" class="simple-btn" id="lossAlbumBtn">调换竹盘·手牌</button>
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
      playP5Click();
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

  /* ==================== 战中 [≡菜单]（含未落袋彩池防误炸确认）& 招式图解 & 对手共鸣情报 ==================== */
  function openBattleMenuOverlay() {
    if (sim?.simulating || battle.cutsceneActive || Cine?.isBusy?.()) return;
    playP5Click();
    const hasPot = (state.pot?.mao || 0) > 0;

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>战中战术菜单</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="menu-list">
          <button type="button" class="simple-btn sun" id="bmResumeBtn"><span>继续拍卡</span><svg><use href="#next"></use></svg></button>
          <button type="button" class="simple-btn" id="bmRetryBtn">
            <span>重新开拍本局</span>
            <small style="color:${hasPot ? 'var(--p5-gold)' : 'var(--p5-cyan)'}">${hasPot ? `护彩池 ${formatMoney(state.pot.mao)}` : '0.3s 瞬重开'}</small>
          </button>
          <button type="button" class="simple-btn" id="bmGuideBtn"><span>4 手法 & 元素反应图解</span><svg><use href="#help"></use></svg></button>
          <button type="button" class="simple-btn" id="bmIntelBtn"><span>5槽旧物 & 4组典故共鸣图鉴</span><svg><use href="#book"></use></svg></button>
          <button type="button" class="simple-btn" id="bmAudioBtn"><span>音效开关：${SFX.isEnabled() ? '已开启' : '已静音'}</span></button>
          <button type="button" class="simple-btn" id="bmMapBtn"><span>撤回世界大地图</span><svg><use href="#home"></use></svg></button>
          <button type="button" class="simple-btn danger" id="bmResetSaveBtn"><span>重置全部存档 (v6.0.0)</span></button>
        </div>
      </section>
    </div>`;

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmResumeBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmGuideBtn').addEventListener('click', openMoveGuideOverlay);
    $('bmIntelBtn').addEventListener('click', openBattleIntelOverlay);
    $('bmAudioBtn').addEventListener('click', () => { toggleAudio(); openBattleMenuOverlay(); });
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
    playP5Click();
    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>井盖物理破防 × 小丑牌跳表指南</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="guide-grid">
          <div class="guide-cell" style="--gc:#3CE8D5">
            <b>① 拱掌 · 灌风</b>
            <small>瞄准纸卡【翘边外侧】灌风掀翻，正中拍会压平；风流派触发风吹翘边 +1.5 倍率！</small>
          </div>
          <div class="guide-cell" style="--gc:#B87CFF">
            <b>② 斜切 · 破膜</b>
            <small>专克死吸桌面的【覆膜亮卡】与水洼推滑冰壶连撞；水洼配雷卡触发感电破膜！</small>
          </div>
          <div class="guide-cell" style="--gc:#FFB830">
            <b>③ 扣角 · 撬重</b>
            <small>专撬平贴不动【硬壳厚卡】撬出 +18°~+34° 大风口；铁流派触发震波连弹！</small>
          </div>
          <div class="guide-cell" style="--gc:#FF5533">
            <b>④ 飞卡 · 双桩留场</b>
            <small>把卡甩入井盖留场当跳板（最多2张，满2次接力弹回手 +30底劲）并激活名将灵宝共鸣！</small>
          </div>
        </div>
        <div class="formula-card">
          <div class="formula-left">
            <div class="formula-label">《小丑牌》三段跳表伤害公式（5槽竹盘从左到右结算）</div>
            <div class="formula-eq"><em>[卡牌底劲+物理加分]</em> × <strong>[左排+加倍率]</strong> × <strong>[右排×独立连乘]</strong></div>
          </div>
        </div>
        <button type="button" class="simple-btn sun wide" id="guideOkBtn">懂了 · 开拍!</button>
      </section>
    </div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('guideOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  function openBattleIntelOverlay() {
    playP5Click();
    const equippedHtml = (state.relics || []).length
      ? (state.relics || []).map((rid, idx) => {
          const r = World.getRelicById(rid);
          const isX = r?.kind === 'xmult';
          return `<div class="syn-row">
            <span class="syn-badge" style="--syn-c:${isX ? '#FFD43B' : '#3CE8D5'}">槽${idx + 1} ${isX ? '×乘' : '+加'}</span>
            <div><b>${escapeHtml(r?.name || rid)}</b><small>${escapeHtml(r?.desc || '')}</small></div>
          </div>`;
        }).join('')
      : '<div class="syn-row"><div><b>竹盘暂无压桌旧物</b><small>赢下对局三选一或去沈婆婆小卖部添置！</small></div></div>';

    const resHtml = (Cards.MYTH_RESONANCES || []).map((res) => `
      <div class="syn-row">
        <span class="syn-badge" style="--syn-c:${escapeHtml(res.color || '#FFD43B')}">×${res.xMult.toFixed(2)}</span>
        <div><b>${escapeHtml(res.name)}</b><small>${escapeHtml(res.desc)}</small></div>
      </div>
    `).join('');

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>竹盘旧物排序 & 典故共鸣</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="intel-block">
          <h2>当前 5 槽压桌竹盘（按槽 1 ➔ 槽 5 顺序结算）</h2>
          <div class="syn-list">${equippedHtml}</div>
        </div>
        <div class="intel-block">
          <h2>4 组华夏名将 × 传世灵宝典故共鸣（飞卡留场或猎人同席）</h2>
          <div class="syn-list">${resHtml}</div>
        </div>
        <button type="button" class="simple-btn sun wide" id="intelCloseBtn">返回</button>
      </section>
    </div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('intelCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 沈婆婆高珍惜小卖部（限购 1/1 卡包 + 5 槽左加右乘竹盘 + 3 件货架 + #19 彩蛋） ==================== */
  function refreshAuntShenBar(ctx = 'enter', opts = {}) {
    const line = Story.getAuntShenLine(state, ctx);
    $('auntMoodTag').textContent = line.tag || '高珍惜灵砂柜台';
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
        playP5Click();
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
        <small>${hasLeftXMult ? '建议左移到×乘旧物左边！' : '位置顺畅'}</small>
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
          SFX?.relicPing?.(ui.selectedTrayIdx, r?.kind === 'xmult');
        } else if (act === 'right' && World.moveRelic(state, idx, 1)) {
          ui.selectedTrayIdx = idx + 1;
          SFX?.relicPing?.(ui.selectedTrayIdx, r?.kind === 'xmult');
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

    // 剧情强制拆包时隐藏返回钮防误触中断，并同步顶栏仪式标题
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
        <em>领稀有×乘旧物</em>
      </button>`);
    }
    if (secretBtns.length) {
      secretBar.innerHTML = secretBtns.join('');
      secretBar.classList.remove('hidden');
      $('openYardLidBtn')?.addEventListener('click', () => {
        const res = World.openYardIronLid(state);
        if (res.ok) {
          SFX.awaken();
          syncGlobalUI();
          renderShopView();
          openSecretRewardModal(res.title, res.desc);
        }
      });
      $('openShopBoxBtn')?.addEventListener('click', () => {
        const res = World.openShopIronBox(state);
        if (res.ok) {
          SFX.awaken();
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
      // 1. 柜台限购 1/1 高珍惜灵砂包陈列
      const packs = World.getShopCounterPacks(state);
      $('counterPacksRow').innerHTML = packs.map((pk) => {
        const avail = World.checkPackAvailability(state, pk.id);
        const artSrc = pk.artSrc || PACK_ART_FALLBACK[pk.id] || 'assets/pack-v5-basic.webp';
        const cls = avail.soldOut ? 'sold-out' : avail.locked ? 'locked' : avail.ok ? 'available' : '';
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
          <span class="counter-pack-sub">${escapeHtml(pk.subtitle || `${pk.count}张唯一珍藏`)}</span>
        </button>`;
      }).join('');

      $('counterPacksRow').querySelectorAll('[data-buy-pack]').forEach((btn) => {
        btn.addEventListener('click', () => {
          tryBuyAndOpenShopPack(btn.dataset.buyPack);
        });
      });

      // 2. 5 槽压桌旧物竹盘
      renderBambooTray($('shopRelicTray'), $('shopRelicManageBar'), $('shopRelicCountTag'));

      // 3. 今日柜台在售 3 件压桌旧物 / 手工改卡贴纸
      if (!Array.isArray(state.shopStock) || !state.shopStock.length) {
        World.refreshShopStock(state);
      }
      $('shopItemShelf').innerHTML = (state.shopStock || []).map((slot, idx) => {
        const isRelic = slot.kind === 'relic';
        const item = isRelic ? World.getRelicById(slot.itemId) : World.getModById(slot.itemId);
        if (!item) return '';
        const alreadyOwnedRelic = isRelic && (state.relics || []).includes(item.id);
        const sold = Boolean(slot.sold || alreadyOwnedRelic);
        const isX = isRelic && item.kind === 'xmult';
        const badgeTxt = isRelic ? (isX ? '右排×乘旧物' : '左排+加旧物') : '手工改卡贴';

        return `<div class="shelf-item-card ${isX ? 'is-xmult' : ''} ${!isRelic ? 'is-mod' : ''} ${sold ? 'sold' : ''}">
          <div>
            <span class="si-badge">${badgeTxt}</span>
            <div class="si-title" style="margin-top:3px">${escapeHtml(item.name)}</div>
            <div class="si-desc" style="margin-top:2px">${escapeHtml(item.desc)}</div>
          </div>
          <button type="button" class="si-buy-btn" data-buy-shelf="${idx}" ${sold ? 'disabled' : ''}>
            ${sold ? '已入袋' : `${formatMoney(slot.price)} 购入`}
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
    $('packCapStrip').textContent = pk?.isDestinyPack
      ? '大夏国运神匣 · 6,200万全球直播见证唯一 ⑧SSR 真神降世'
      : `全流程限拆 1/1 · ${pk?.count || 4} 张 100% 不重复唯一卡`;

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

      // 开局包留到 1-1 战场当面打脸阿满，国运神匣由剧情台词统一破屏觉醒；其余常规包支持当场一键唤出真名！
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
        ? '揣好新卡 · 去井盖跟阿满开拍!'
        : ui.specialPackFlow === 'destiny_ssr'
          ? '踏上天擂 · 唤出四大华夏真神!'
          : ui.specialPackFlow === 'gift_curio'
            ? '收妥奇物 · 跨江赴省赛!'
            : '收进卡册 · 回柜台';

      $('packEventText').textContent = unawakenedIds.length > 0
        ? (ui.specialPackFlow === 'opening_coop'
            ? '抽到①N《摇扇村夫》！带去井盖当着阿满的面唤出真名！'
            : ui.specialPackFlow === 'destiny_ssr'
              ? '四幅尘封古画已出匣！准备当着全球直播唤出真神名号！'
              : `内含 ${unawakenedIds.length} 张蒙尘华夏真灵，可当场唤出真名撕碎假标！`)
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
    World.markPackPurchased(state, pk.id, specialFlow === null);
    syncGlobalUI();
    renderShopView();

    requestAnimationFrame(() => {
      if (!packExp) return;
      packExp.resize();
      packExp.startPack(pk, 0, ownedIds);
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
          ? `抽出「${info.title}」（标着无灵废画，却隐隐透出华夏英魂灼热感！）`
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
      toast(`购入「${res.relic.name}」并摆上压桌竹盘！`, 2000);
      return;
    }

    // 购买手工改卡贴纸 -> 解锁并立刻打开贴纸盒贴给心仪主力卡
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
    toast(`购入【${modObj?.name || '改卡贴'}】并贴上首发主卡（点贴纸盒可随时换贴）！`, 2300);
  }

  function openPacks6OverviewModal() {
    playP5Click();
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
      <h1>全游仅 6 包高珍惜灵砂图鉴</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="draft-sub">小局绝不爆廉价卡包 · 6 包共 23 张唯一卡 + 铁盒奖励 · ⑧SSR 唯国运神匣产出</p>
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
          playP5Click();
          renderBox();
        });
      });

      $('overlay').querySelectorAll('[data-tb-mod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mid = btn.dataset.tbMod;
          if (!(state.unlockedMods || []).includes(mid)) {
            toast('在战后三选一或沈婆婆柜台即可入手该贴纸！', 1900);
            return;
          }
          const nextMod = targetEntry?.modId === mid ? null : mid;
          World.applyModToCard(state, targetId, nextMod);
          Cards.clearTextureCache?.();
          SFX.perfectHit();
          renderBox();
        });
      });
    };

    renderBox();
  }

  /* ==================== 书包卡册 & 4 首发整备 & 卡牌详情真名觉醒 ==================== */
  function setAlbumFilter(flt) {
    ui.albumFilter = flt || 'all';
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === ui.albumFilter);
    });
    renderAlbum();
  }

  function renderAlbum() {
    ensureStarterHand();
    renderBambooTray($('albumRelicStrip'), $('albumRelicManageBar'), $('albumRelicCount'));

    const list = (state.collection || []).filter((e) => {
      const def = Cards.CARD_MAP[e.cardId];
      if (!def) return false;
      if (ui.albumFilter === 'all') return true;
      if (ui.albumFilter === 'fake') return Boolean(def.isDisguisedCard || def.isFake);
      return def.school === ui.albumFilter || def.secondarySchool === ui.albumFilter;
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
      grid.innerHTML = '<div class="album-empty">此分类下暂未收录灵砂卡</div>';
    } else {
      grid.innerHTML = list.map((e, idx) => {
        const { def, awakened, info, stats } = getCardDisplay(e.cardId, e);
        const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
        const mat = Cards.MATERIALS[def.mat] || Cards.MATERIALS.thin;
        const inHandIdx = state.handIds.indexOf(e.cardId);
        const needsAwaken = !awakened && (def.isDisguisedCard || def.isFake);

        let badgeHtml = '';
        if (needsAwaken) badgeHtml = '<em class="ac-status ready-tag">唤真名!</em>';
        else if (inHandIdx >= 0) badgeHtml = `<em class="ac-status">首发${inHandIdx + 1}</em>`;

        return `<button type="button" class="album-card ${needsAwaken ? 'is-unawakened' : ''}" data-album-card="${escapeHtml(e.cardId)}">
          ${badgeHtml}
          <div class="album-card-art"><canvas id="albCv_${idx}" width="110" height="154"></canvas></div>
          <div class="album-card-foot" style="--tone:${sch.color}">
            <span class="ac-grade">${escapeHtml(awakened ? def.grade : `${def.fakeGrade || 'N'}?`)}</span>
            <b class="ac-atk">${stats.chips}</b>
            <span class="ac-mat" style="--mat-c:${mat.color}">${escapeHtml(mat.short || mat.name.slice(0, 1))}</span>
          </div>
        </button>`;
      }).join('');

      list.forEach((e, idx) => {
        paintCardToCanvas($(`albCv_${idx}`), e.cardId, e);
      });

      grid.querySelectorAll('[data-album-card]').forEach((btn) => {
        btn.addEventListener('click', () => {
          playP5Click();
          openCardDetail(btn.dataset.albumCard);
        });
      });
    }

    // 底部 4 张首发缩略槽
    const crewEl = $('tinyCrew');
    crewEl.innerHTML = state.handIds.slice(0, World.HAND_SIZE).map((cid, i) => `
      <button type="button" data-crew-card="${escapeHtml(cid)}" title="首发槽 ${i + 1}">
        <canvas id="crewCv_${i}" width="58" height="82"></canvas>
      </button>
    `).join('');
    state.handIds.slice(0, World.HAND_SIZE).forEach((cid, i) => {
      paintCardToCanvas($(`crewCv_${i}`), cid);
    });
    crewEl.querySelectorAll('[data-crew-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        playP5Click();
        openCardDetail(btn.dataset.crewCard);
      });
    });
  }

  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const { def, awakened, info, stats } = getCardDisplay(cardId, entry);
    const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
    const mat = Cards.MATERIALS[def.mat] || Cards.MATERIALS.thin;
    const isDisguised = Boolean(def.isDisguisedCard || def.isFake);
    const needsAwaken = isDisguised && !awakened;
    const mod = entry.modId ? World.getModById(entry.modId) : null;

    const scars = entry.scars || { bossKills: [], totalFlips: 0, bestDmg: 0 };
    const hasScar = scars.bossKills?.length > 0 || scars.totalFlips > 0;
    const scarText = scars.bossKills?.length
      ? `斩落劲敌：${scars.bossKills.join(' / ')} · 累计掀翻 ${scars.totalFlips} 张 · 最高单拍 ${formatNum(scars.bestDmg)}`
      : hasScar
        ? `累计掀翻 ${scars.totalFlips} 张 · 最高单拍 ${formatNum(scars.bestDmg)}`
        : '尚未铭刻战绩，带上井盖击败对手即刻烙上朱砂「斩」字战痕！';

    const slotsHtml = [0, 1, 2, 3].map((slotIdx) => {
      const active = state.handIds[slotIdx] === cardId;
      return `<button type="button" class="slot-btn ${active ? 'active' : ''}" data-equip-slot="${slotIdx}">
        ${active ? `首发槽 ${slotIdx + 1} ✓` : `装入槽 ${slotIdx + 1}`}
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>${escapeHtml(info.title)}</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

        <div class="detail-top-hero">
          <div class="detail-card-mini"><canvas id="detailCardCv" width="140" height="196"></canvas></div>
          <div class="detail-hero-info">
            <div class="card-meta-line">
              <span class="badge">${escapeHtml(awakened ? def.grade : `${def.fakeGrade || 'N'} 错标`)}</span>
              <span class="tag-chip" style="--chip-c:${sch.color}">${escapeHtml(sch.name)}</span>
              <span class="mat-chip" style="--mat-c:${mat.color}">${escapeHtml(mat.name)}</span>
              ${mod ? `<span class="mod-chip" style="--mod-c:${mod.color}">${escapeHtml(mod.short)}</span>` : ''}
            </div>
            <p class="detail-perk-line">${escapeHtml(needsAwaken ? (def.fakeHint || '世人不识华夏英魂，误贴无灵废画假标……') : (def.perk || def.flavor || ''))}</p>
          </div>
        </div>

        ${needsAwaken ? `<button type="button" class="simple-btn teal wide" id="detailAwakenBtn" style="height:48px;font-size:16px;margin-bottom:9px"><svg><use href="#bolt"></use></svg> 唤出华夏真名 · 撕碎假标!</button>` : ''}

        <div class="formula-card">
          <div class="formula-left">
            <div class="formula-label">${needsAwaken ? '未觉醒受抑底劲（唤出真名瞬间暴涨！）' : '真实小丑牌基础底劲 (Chips)'}</div>
            <div class="formula-eq">${needsAwaken ? '世俗错标无灵态 · 唤出真名立即解封神威' : escapeHtml(def.epithet || `${sch.name}主力 · 零衰减直乘全倍率`)}</div>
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
          <span>调配至 4 张首发席</span>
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
        SFX.perfectHit();
        if (ui.view === 'album') renderAlbum();
        else if (ui.view === 'battle') renderHand();
        openCardDetail(cardId);
      });
    });
  }

  /* ==================== 战绩档案与 12 战手下败将战利品黑墙 ==================== */
  function openReputationOverlay() {
    playP5Click();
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
          <div class="dossier-rec-box"><b>${rec.bestStreak || 0}连</b><small>最高连胜</small></div>
          <div class="dossier-rec-box"><b>${(state.purchasedPacks || []).length}/6</b><small>珍藏卡包</small></div>
        </div>

        <div class="trophy-wall-head">
          <b>四幕 12 战手下败将黑墙</b>
          <span>已击破 ${summary.defeatedCount} / ${summary.total}</span>
        </div>
        <div class="trophy-wall-grid">${cellsHtml}</div>
      </div>
    </div>`;

    $('dossierCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 重置存档二次确认（独立存档键 zk.v60.p5.save） ==================== */
  function openResetConfirmOverlay() {
    SFX.telegraphWarn();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>重置 v6.0.0 存档？</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">将清空独立存档（<code>zk.v60.p5.save</code>）中的全部唯一珍藏卡、真名觉醒、5槽旧物与四幕进度，重新体验 45 秒穿越开局。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">保留进度</button>
        <button type="button" class="simple-btn danger" id="confirmReset">清空重开</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('cancelReset').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('confirmReset').addEventListener('click', () => {
      playP5Click();
      clearBuzzerWindow();
      state = World.resetSave();
      lastVictoryReport = null;
      ui.shopMode = 'browse';
      ui.specialPackFlow = null;
      ui.albumFilter = 'all';
      ui.selectedTrayIdx = -1;
      if (mapRenderer) {
        mapRenderer.setState(state);
        mapRenderer.setActZoom(1, { immediate: true });
      }
      syncZoomTabs('act1');
      closeOverlay();
      switchView('home');
      toast('存档已重置为全新 v6.0.0 初始状态！', 2000);
    });
  }

  /* ==================== 全局事件绑定与 60fps 主循环 ==================== */
  function bindAllEvents() {
    // 1. 封面
    $('homeAudioBtn').addEventListener('click', toggleAudio);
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
    $('mapAudioBtn').addEventListener('click', toggleAudio);
    $('mapHomeBtn').addEventListener('click', () => { playP5Click(); switchView('home'); });
    $('mapShopBtn').addEventListener('click', () => {
      playP5Click();
      ui.returnFromShop = 'map';
      switchView('shop');
    });
    $('mapAlbumBtn').addEventListener('click', () => {
      playP5Click();
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('mapBankPotBtn').addEventListener('click', () => {
      if (!state.pot || state.pot.mao <= 0) return;
      const res = World.bankPot(state);
      SFX.bankPot();
      syncGlobalUI();
      toast(`彩池揣兜落袋 +${formatMoney(res.bankedMao)}！快去沈婆婆柜台抢购限购珍藏包！`, 2400);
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
    $('battleMenuBtn').addEventListener('click', openBattleMenuOverlay);
    $('steadyBtn').addEventListener('click', activateSteadyPlusOne);
    $('hunterBtn').addEventListener('click', activateHunterMode);
    $('inlSkipTutBtn').addEventListener('click', () => {
      playP5Click();
      World.fastForwardOpening(state, true);
      Cards.clearTextureCache?.();
      setBattleTutorialStep(0);
      renderHand();
      updateBattleHUD();
      toast('教学已跳过：⑤HR 卧龙·诸葛亮已完全觉醒，自由开拍！', 2200);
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
      playP5Click();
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
      playP5Click();
      switchView(ui.returnFromAlbum || 'map');
    };
    $('albumBackBtn').addEventListener('click', leaveAlbum);
    $('albumGoBackBtn').addEventListener('click', leaveAlbum);
    $('albumShopBtn').addEventListener('click', () => {
      playP5Click();
      ui.returnFromShop = 'album';
      switchView('shop');
    });
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        playP5Click();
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
    SFX.load('../web/assets/');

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
      openPacks6OverviewModal
    };

    switchView('home', { immediate: true });
    booted = true;
    startLoop();
  }

  boot();
})();
