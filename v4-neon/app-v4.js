/* 《这卡我炸定了》v4.4.0 · 热血少年漫全前端总装引擎
 * 完整串联：
 * - V4SFX (sfx.js)
 * - V4Cards (cards-v4.js · 4流派×3材质×4反应×4改卡 + getCardStats)
 * - V4Physics (physics-v4.js · 顿帧/速度线/7大漫画拟声词/实操教学金靶引导)
 * - V4Packs (pack-v4.js · 分区阶梯卡池 + 锁态防误擦 PeelRitual)
 * - V4World (world-v4.js · 7阶位阶/围观热潮/踢馆战书/幕间剧场/分幕破壳硬锁/叠卡升星)
 * - V4Story (story-v4.js · 18幅剧场版插画/双立绘+28条装逼回怼/沈婆婆台词/围观弹幕/教程脚本)
 * - V4MapRenderer (map-render.js · 浓墨漫画地图节点与红金踢馆印章)
 */
(function () {
  'use strict';

  const VERSION = '4.4.0';
  const SFX = window.V4SFX;
  const Cards = window.V4Cards;
  const Phys = window.V4Physics;
  const Packs = window.V4Packs;
  const World = window.V4World;
  const Story = window.V4Story;
  const MapRendererCtor = window.V4MapRenderer;

  const $ = (id) => document.getElementById(id);

  let state = null;
  let sim = null;
  let mapRenderer = null;
  let packExp = null;
  let peelRitual = null;
  let dragAim = null;
  let toastTimer = null;
  let cheerLaneIdx = 0;

  const ui = {
    view: 'home',
    returnFromAlbum: 'map',
    returnFromShop: 'map',
    packIdx: 0,
    shopMode: 'browse', // 'browse' | 'tear' | 'tear_done'
    lastPackCards: [],
    auntContext: 'enter',
    auntTalkSeed: 0,
    albumFilter: 'all',
    lastFoundFakeId: null,
    binCards: [],
    binSelected: -1,
    zoomMode: 'act1'
  };

  // 单局战斗实时运行态（内存级，支持 1 秒极速重拍）
  const battle = {
    nodeId: 'lid',
    isRisky: false,
    config: null,
    shotsUsed: 0,
    shotsLeft: 5,
    combo: 0,
    qi: 0,
    boostOn: false,
    comebackTriggered: false,
    prevSchool: null,
    style: 'cup',
    flipsTotal: 0,
    interruptsTotal: 0,
    bonusMao: 0,
    tutorialStep: 0, // 0=关闭 | 1=翘边灌风 | 2=翡翠巧劲
    cutsceneActive: false,
    ended: false
  };

  const PACK_ART_SRC = {
    cheap5: '../web/assets/pack.webp',
    foil10: '../web/assets/packsky.webp',
    street20: '../web/assets/packtime.webp'
  };

  const PACK_CAPS_SHORT = {
    cheap5: { stamp: '最高SR', strip: '五毛包上限 SR · 0阶伪标 · 绝无越级', sub: '主打 N/R/NR · 3张' },
    foil10: { stamp: '最高HR', strip: '一元包保底 NR+ · 上限 HR · 0阶伪标', sub: '保底 NR+ · 4张' },
    street20: { stamp: '最高UR·SP', strip: '秘藏包保底 SR+ · 上限 UR·SP · SSR归国运战', sub: '保底 SR+ · 4张' }
  };

  /* ==================== 通用工具、透明数值与存档辅助 ==================== */
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatMoney(mao) {
    return World.formatMoney(mao);
  }

  let toastAt = 0;
  function clearToast() {
    clearTimeout(toastTimer);
    const el = $('toast');
    if (el) el.classList.remove('show');
  }

  function toast(msg, ms = 2400) {
    clearTimeout(toastTimer);
    toastAt = Date.now();
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function getEntry(cardId) {
    return World.getCollectionEntry(state, cardId);
  }

  function getCardRealStats(cardId, entryOverride) {
    const def = Cards.CARD_MAP[cardId] || Cards.CARDS[0];
    const entry = entryOverride || getEntry(cardId) || { cardId: def.id, peelStage: 0, stars: 1, modId: null, bonusPower: 0 };
    return Cards.getCardStats(def, {
      peelStage: entry.peelStage || 0,
      stars: entry.stars || 1,
      modId: entry.modId || null,
      bonusPower: entry.bonusPower || 0
    });
  }

  function formatGainPct(oldAtk, newAtk) {
    if (!oldAtk || oldAtk <= 0) return 0;
    return Math.max(1, Math.round(((newAtk - oldAtk) / oldAtk) * 100));
  }

  function formatShardOutcome(res, def) {
    const cardDef = def || Cards.CARD_MAP[res?.cardId] || Cards.CARDS[0];
    const title = Cards.displayInfo(cardDef, res?.entry?.peelStage || 0).title;
    if (!res || res.type === 'new') {
      return {
        type: 'new',
        isStarUp: false,
        tag: '新收录',
        headline: cardDef.isFake
          ? `新收录伪标「${cardDef.fakeName || title}」`
          : `新收录「${title}」`
      };
    }
    if (res.type === 'star_up') {
      const pct = formatGainPct(res.oldAtk, res.newAtk);
      return {
        type: 'star_up',
        isStarUp: true,
        tag: `升至 ${res.newStars}★!`,
        headline: `升至 ${res.newStars}★！力道 ${res.oldAtk} → ${res.newAtk} (+${pct}%)`
      };
    }
    if (res.maxed) {
      return {
        type: 'maxed',
        isStarUp: false,
        tag: `满3★ 退${formatMoney(res.refundMao)}`,
        headline: `「${title}」已满 3★，退还 ${formatMoney(res.refundMao)}`
      };
    }
    return {
      type: 'shard',
      isStarUp: false,
      tag: `碎片 +1 (${res.shards}/${res.need})`,
      headline: `「${title}」碎片 +1 (${res.shards}/${res.need})`
    };
  }

  function ensureExtendedFields() {
    if (!state) return;
    if (typeof state.freePacks !== 'number' || Number.isNaN(state.freePacks) || state.freePacks < 0) {
      state.freePacks = 0;
    }
    const validModIds = new Set((Cards.MODS || []).map((m) => m.id));
    const normMods = new Set();
    if (Array.isArray(state.unlockedMods)) {
      for (const raw of state.unlockedMods) {
        const nid = World.normalizeModId(raw);
        if (nid && validModIds.has(nid)) normMods.add(nid);
      }
    }
    for (const entry of state.collection || []) {
      if (typeof entry.stars !== 'number' || entry.stars < 1) entry.stars = 1;
      if (typeof entry.shards !== 'number' || entry.shards < 0) entry.shards = 0;
      if (entry.modId) {
        const nid = World.normalizeModId(entry.modId);
        entry.modId = validModIds.has(nid) ? nid : null;
        if (entry.modId) normMods.add(entry.modId);
      }
    }
    if ((state.clearedNodes || []).includes('rain') || (state.craftUnlocked && normMods.size === 0)) {
      for (const id of validModIds) normMods.add(id);
    }
    state.unlockedMods = Array.from(normMods);

    let converted = 0;
    while ((state.packPts || 0) >= 100) {
      state.packPts -= 100;
      state.freePacks += 1;
      converted++;
    }
    if (converted > 0) World.saveState(state);
  }

  function hasPlayProgress() {
    if (!state) return false;
    return (
      (state.clearedNodes && state.clearedNodes.length > 0) ||
      (state.stats && (state.stats.totalWins > 0 || state.stats.totalLosses > 0)) ||
      (state.reputation || 0) > 0 ||
      (state.collection && state.collection.length > 5) ||
      (state.pot && state.pot.mao > 0) ||
      (state.collection || []).some((e) => (e.peelStage || 0) > 0 || (e.stars || 1) > 1 || !!e.modId)
    );
  }

  function getActiveStriker() {
    const id = state.handIds[state.activeSlot] || state.handIds[0] || state.collection[0]?.cardId;
    const entry = getEntry(id) || state.collection[0];
    return {
      cardId: entry.cardId,
      def: Cards.CARD_MAP[entry.cardId] || Cards.CARDS[0],
      peelStage: entry.peelStage || 0,
      stars: entry.stars || 1,
      bonusPower: entry.bonusPower || 0,
      modId: entry.modId || null,
      entry
    };
  }

  function getRemainTargets() {
    if (!sim) return [];
    return sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
  }

  function isComebackActive() {
    return !battle.ended && battle.shotsLeft === 1 && getRemainTargets().length >= 2;
  }

  function getShotOpts() {
    const st = getActiveStriker();
    return {
      boosted: battle.boostOn && battle.qi >= 2,
      combo: battle.combo,
      relics: state.relics || [],
      cardMod: st.modId || null,
      stars: st.stars || 1,
      bonusPower: st.bonusPower || 0,
      comeback: isComebackActive(),
      prevSchool: battle.prevSchool
    };
  }

  function bankPotAndGrantTickets() {
    const res = World.bankPot(state);
    if (res.bonusPacks > 0) {
      if (state.moneyMao >= res.bonusPacks * 5) {
        state.moneyMao -= res.bonusPacks * 5;
      }
      state.freePacks = (state.freePacks || 0) + res.bonusPacks;
      World.saveState(state);
    }
    ensureExtendedFields();
    return res;
  }

  function resizeStage() {
    const safe = $('safe');
    const w = safe.clientWidth || 390;
    const h = safe.clientHeight || 844;
    const scale = Math.min(w / 390, h / 660);
    const H = Math.min(920, h / scale);
    const cy = Math.round(H * 0.435 + 12);
    window.V4Size = { scale, H, cy };
    const st = $('stage');
    st.style.setProperty('--unit', scale);
    st.style.setProperty('--H', H + 'px');
    st.style.setProperty('--cy', cy + 'px');
    st.classList.toggle('short', H < 720);
    if (sim) sim.resize();
    if (mapRenderer) mapRenderer.resize();
    if (packExp) packExp.resize();
    if (peelRitual) peelRitual.resize();
  }

  /* ==================== 音效图标同步 ==================== */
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
    if (SFX.isEnabled()) SFX.clack(false, 0.45);
    toast(SFX.isEnabled() ? '音效已开启' : '已静音', 1400);
  }

  /* ==================== 全局 HUD 与视图切换 ==================== */
  function getStreetChatterText() {
    if (Story && typeof Story.getStreetChatter === 'function') {
      return Story.getStreetChatter(state);
    }
    return World.getAmbientRumor(state);
  }

  function syncGlobalUI() {
    ensureExtendedFields();
    const moneyStr = formatMoney(state.moneyMao);
    const rep = World.getReputationInfo(state.reputation);
    const crowd = World.getCrowdCount ? World.getCrowdCount(state) : (state.crowdCount || 0);
    const readyFakes = World.getReadyFakes(state);

    // 1. 封面
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续开拍' : '开拍';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · ${World.ACTS[state.act || 1].name} · ${crowd}人围观`
      : '一毛破石头 · 炸穿整条街';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // 2. 地图江湖名牌（7 阶位阶 + 徽标 + 名声进度条 + 围观人数 + 钱包）
    $('mapRepTitle').textContent = rep.title;
    $('mapRepBadge').textContent = rep.badge || '初蹲井盖';
    $('mapActPill').textContent = World.ACTS[state.act || 1].name;
    $('mapRepBarFill').style.width = `${rep.progressPct || 0}%`;
    $('mapWallet').textContent = moneyStr;
    $('mapCrowdCount').textContent = `${crowd}人围观`;
    $('mapPackPtsTag').textContent = state.freePacks > 0
      ? `免拆 ×${state.freePacks}`
      : `赠包 ${state.packPts || 0}/100`;

    // 底栏红点
    const shopBadge = $('mapShopBadge');
    const affordable = Math.floor(state.moneyMao / 5);
    const packHint = state.freePacks > 0 ? state.freePacks : affordable;
    shopBadge.textContent = state.freePacks > 0 ? `免${state.freePacks}` : String(packHint);
    shopBadge.classList.toggle('hidden', packHint <= 0);
    shopBadge.classList.toggle('red', state.freePacks > 0 || affordable >= 1);

    const fakeBadge = $('mapFakeBadge');
    if (readyFakes.length > 0) {
      fakeBadge.textContent = '破壳!';
      fakeBadge.classList.remove('hidden');
    } else {
      fakeBadge.classList.add('hidden');
    }

    // 连炸彩池条
    const hasPot = state.pot && state.pot.mao > 0;
    $('mapPotBar').classList.toggle('hidden', !hasPot);
    if (hasPot) {
      $('mapPotMult').textContent = `×${state.pot.mult.toFixed(1)}`;
      $('mapPotMoney').textContent = `彩池 ${formatMoney(state.pot.mao)}`;
      $('mapPotMeta').textContent = `${state.pot.streak} 连炸 · 落袋或继续押`;
    }

    // 1 行动态路人议论
    $('mapRumorText').textContent = getStreetChatterText();
    const tier = Story?.getChatterTier ? Story.getChatterTier(state) : 0;
    const dot = $('mapRumorDot');
    if (dot) dot.className = `rumor-dot tier-${tier}`;

    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode ? (recNode.shortName || recNode.name) : '去切磋';

    // 3. 小卖部计数与铁皮改卡盒徽标
    $('shopWallet').textContent = moneyStr;
    $('shopFreePill').classList.toggle('hidden', state.freePacks <= 0);
    $('shopFreeNum').textContent = `×${state.freePacks}`;
    $('shopPtsNum').textContent = `${state.packPts || 0}/100`;
    $('shopPtsPill').classList.toggle('hidden', state.freePacks > 0);
    const modCount = (state.unlockedMods || []).length;
    $('shopModBadge').textContent = modCount > 0 ? `${modCount}/4 可用` : '4件改装';
    syncPityUI();

    // 4. 卡册计数
    $('ownedNum').textContent = String(state.collection.length);
    $('totalCardsNum').textContent = String(Cards.CARDS.length);

    // 5. 战斗法宝红点
    const relicCount = (state.relics || []).length;
    $('battleRelicCount').textContent = String(relicCount);
    $('battleRelicCount').classList.toggle('hidden', relicCount === 0);

    if (mapRenderer) mapRenderer.setState(state);
  }

  function syncZoomTabs(mode) {
    ui.zoomMode = mode;
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.zoom === mode);
    });
  }

  function switchView(v, opts = {}) {
    if (Date.now() - toastAt > 400) clearToast();
    if (ui.view === 'battle' && v !== 'battle') {
      setBattleTutorialStep(0);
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
        if (World.consumeActUnlockFlag(state)) {
          syncZoomTabs('world');
          mapRenderer.playZoomOutReveal(() => {
            toast('第二幕「青藤街区」散雾展开！文具街与少年宫已现身！', 3200);
            syncGlobalUI();
            if (!opts.skipIntercepts) checkMapStoryIntercepts();
          });
        } else if (!opts.skipIntercepts) {
          checkMapStoryIntercepts();
        }
      });
    } else if (v === 'battle') {
      requestAnimationFrame(() => sim && sim.resize());
      renderHand();
      renderStyleTabs();
      updateBattleHUD();
    } else if (v === 'shop') {
      ui.shopMode = 'browse';
      ui.lastPackCards = [];
      refreshAuntShenBar('enter');
      renderShopView();
      requestAnimationFrame(() => {
        if (packExp) {
          packExp.resize();
          packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount || 0 });
        }
      });
    } else if (v === 'album') {
      $('albumGoBackText').textContent = ui.returnFromAlbum === 'battle' ? '回井盖' : '回地图';
      renderAlbum();
    }
  }

  /* ==================== 幕间剧场大插画 & 实体踢馆战书拦截队列 ==================== */
  function checkMapStoryIntercepts() {
    if (ui.view !== 'map') return false;
    if ($('overlay').innerHTML.trim() !== '') return false;

    const pendingCh = World.getPendingChapter ? World.getPendingChapter(state) : null;
    if (pendingCh) {
      openChapterInterludeOverlay(pendingCh, () => {
        checkMapStoryIntercepts();
      });
      return true;
    }

    const pendingDispatch = World.getPendingDispatch ? World.getPendingDispatch(state) : null;
    if (pendingDispatch) {
      openDispatchOverlay(pendingDispatch);
      return true;
    }
    return false;
  }

  function openChapterInterludeOverlay(chapter, onDone) {
    if (!chapter) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const full = Story?.getChapterInterlude ? Story.getChapterInterlude(chapter.id) : chapter;
    const ch = full || chapter;
    const panels = Array.isArray(ch.panelObjs) && ch.panelObjs.length
      ? ch.panelObjs
      : (Array.isArray(ch.panels) && Story?.getScenePanel
          ? ch.panels.map((pid) => Story.getScenePanel(pid)).filter(Boolean)
          : []);

    SFX.mapZoom();

    const singleCls = panels.length <= 1 ? 'single' : '';
    const spreadHtml = panels.map((p) => `
      <div class="chapter-frame ${singleCls}">
        <div class="chapter-frame-art" style="background-image:url('${escapeHtml(p.src)}');background-position:${escapeHtml(p.bgPosition)}"></div>
        ${p.caption ? `<div class="chapter-frame-cap">${escapeHtml(p.caption)}</div>` : ''}
      </div>
    `).join('');

    const linesHtml = (ch.lines || []).map((ln) => `<p>${escapeHtml(ln)}</p>`).join('');

    $('overlay').innerHTML = `<div class="chapter-showcase" id="chapterShowcase">
      <div class="chapter-top">
        <span class="chapter-badge">${escapeHtml(ch.badge || '剧场幕间')}</span>
        <button type="button" class="comic-skip" id="chapterSkipBtn">跳过</button>
      </div>
      <div class="chapter-head">
        <h1>${escapeHtml(ch.title || '')}</h1>
        ${ch.subtitle ? `<small>${escapeHtml(ch.subtitle)}</small>` : ''}
      </div>
      <div class="chapter-spread">${spreadHtml}</div>
      ${linesHtml ? `<div class="chapter-lines">${linesHtml}</div>` : ''}
      <button type="button" class="simple-btn sun wide" id="chapterNextBtn">翻页继续</button>
    </div>`;

    const finish = () => {
      World.markChapterSeen(state, ch.id);
      SFX.clack(false, 0.4);
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    };

    $('chapterSkipBtn').addEventListener('click', finish);
    $('chapterNextBtn').addEventListener('click', finish);
  }

  function openDispatchOverlay(dispatch) {
    if (!dispatch) return;
    const styleKey = dispatch.paperStyle || 'chalk';
    const av = typeof dispatch.avatarIdx === 'number' && dispatch.avatarIdx >= 0 ? dispatch.avatarIdx : 0;
    const panelObj = dispatch.scenePanel && Story?.getScenePanel ? Story.getScenePanel(dispatch.scenePanel) : null;

    SFX.telegraphWarn();
    SFX.vibrate([26, 40, 32]);

    const panelHtml = panelObj
      ? `<div class="dispatch-panel-banner" style="background-image:url('${escapeHtml(panelObj.src)}');background-position:${escapeHtml(panelObj.bgPosition)}"></div>`
      : '';

    $('overlay').innerHTML = `<div class="dispatch-layer" id="dispatchLayer">
      <section class="dispatch-paper paper-${escapeHtml(styleKey)}">
        <div class="dispatch-stamp">${escapeHtml(dispatch.stamp || dispatch.kind || '踢馆')}</div>
        <div class="dispatch-badge">${escapeHtml(dispatch.badge || dispatch.kind || '战书登门')}</div>
        ${panelHtml}
        <div class="dispatch-head">
          <i class="portrait" style="background-position:${(av % 3) * 50}% ${Math.floor(av / 3) * 50}%"></i>
          <div class="dispatch-head-info">
            <h2>${escapeHtml(dispatch.title || `${dispatch.rival}下战书！`)}</h2>
            <small>${escapeHtml(dispatch.rival || '')} · ${escapeHtml(dispatch.place || '')}</small>
          </div>
        </div>
        <div class="dispatch-quote">「${escapeHtml(dispatch.quote || '')}」</div>
        <button type="button" class="simple-btn danger wide" id="dispatchAcceptBtn">${escapeHtml(dispatch.acceptText || '接下战书！立刻应战')}</button>
        <button type="button" class="simple-btn wide" id="dispatchLaterBtn">先去整备</button>
      </section>
    </div>`;

    $('dispatchAcceptBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      SFX.perfectHit();
      closeOverlay();
      if (mapRenderer && dispatch.nodeId) mapRenderer.focusNode(dispatch.nodeId);
      if (dispatch.nodeId) openPreBattleOverlay(dispatch.nodeId);
    });

    $('dispatchLaterBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      SFX.clack(false, 0.35);
      closeOverlay();
      toast('战书已收进书包，随时点据点应战！', 2000);
    });
  }

  /* ==================== 双立绘热血漫画剧场（18幅大插画 + 拟声词 + 二选一回怼） ==================== */
  function getEmoSymbolForMood(mood) {
    if (mood === 'angry') return '#emo-angry';
    if (mood === 'shock') return '#emo-shock';
    if (mood === 'smug') return '#emo-sweat';
    if (mood === 'hype' || mood === 'cool') return '#emo-spark';
    return '';
  }

  function playComicScene(scene, onComplete) {
    if (!scene || !Array.isArray(scene.frames) || !scene.frames.length) {
      battle.cutsceneActive = false;
      if (typeof onComplete === 'function') onComplete();
      return;
    }

    battle.cutsceneActive = true;
    const frames = scene.frames.map((f) => ({ ...f }));
    let idx = 0;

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
      const roleLabel = role === 'player' ? '主角' : role === 'aunt' ? '小卖部' : role === 'crowd' ? '围观' : '对手';
      const hasChoices = Array.isArray(f.choices) && f.choices.length > 0 && !f._choiceResolved;

      if (mood === 'shock' || mood === 'angry') {
        SFX.clack(true, 0.55);
        SFX.vibrate(24);
      } else if (mood === 'hype') {
        SFX.clack(false, 0.45);
      } else {
        SFX.clack(false, 0.32);
      }

      // 左侧对手立绘 & 右侧主角/沈婆婆立绘
      const leftAv = (typeof f.avatarIdx === 'number' && f.avatarIdx >= 0)
        ? f.avatarIdx
        : (typeof scene.avatarIdx === 'number' && scene.avatarIdx >= 0 ? scene.avatarIdx : 0);
      const leftName = (role === 'crowd' && typeof f.avatarIdx === 'number' && f.avatarIdx >= 0)
        ? f.speaker
        : (scene.rival || '对手');
      const isRightAunt = role === 'aunt';
      const rightName = isRightAunt ? '沈婆婆' : '你';

      const leftSpeaking = role === 'rival' || (role === 'crowd' && typeof f.avatarIdx === 'number' && f.avatarIdx >= 0);
      const rightSpeaking = role === 'player' || role === 'aunt';
      const emoSym = getEmoSymbolForMood(mood);

      const leftEmoHtml = leftSpeaking && emoSym
        ? `<svg class="comic-emo-badge"><use href="${emoSym}"></use></svg>` : '';
      const rightEmoHtml = rightSpeaking && emoSym
        ? `<svg class="comic-emo-badge"><use href="${emoSym}"></use></svg>` : '';

      // 18 幅剧场版大插画切入
      const panelObj = f.panel && Story?.getScenePanel ? Story.getScenePanel(f.panel) : null;
      const panelHtml = panelObj ? `<div class="comic-panel-cutin">
        <div class="comic-panel-art" style="background-image:url('${escapeHtml(panelObj.src)}');background-position:${escapeHtml(panelObj.bgPosition)}"></div>
        ${panelObj.caption ? `<div class="comic-panel-caption">${escapeHtml(panelObj.caption)}</div>` : ''}
      </div>` : '';

      // 倾斜手写拟声词
      const sfxHtml = f.sfxWord
        ? `<div class="comic-sfx-pop mood-${mood}">${escapeHtml(f.sfxWord)}</div>`
        : '';

      // 玩家装逼回怼二选一
      const choicesHtml = hasChoices
        ? `<div class="comic-choices">
            ${f.choices.map((ch, cIdx) => `
              <button type="button" class="comic-choice-btn" data-comic-choice="${cIdx}">
                <span class="comic-choice-key">${cIdx === 0 ? '回怼 A' : '回怼 B'}</span>
                <span>${escapeHtml(ch.label || ch.reply || '')}</span>
              </button>
            `).join('')}
          </div>`
        : '';

      const footHtml = hasChoices
        ? `<div class="comic-foot"><span>${idx + 1} / ${total}</span><span class="comic-next">选一句回怼亮气势!</span></div>`
        : `<div class="comic-foot"><span>${idx + 1} / ${total}</span><span class="comic-next">${idx + 1 < total ? '点屏继续' : '开拍!'} <svg><use href="#next"></use></svg></span></div>`;

      $('overlay').innerHTML = `<div class="comic-layer" id="comicLayer">
        <div class="comic-meta-row">
          <div class="comic-place">${escapeHtml(scene.place || '')}</div>
          <button type="button" class="comic-skip" id="comicSkipBtn">跳过</button>
        </div>

        ${panelHtml}

        <div class="comic-stage-portraits">
          <div class="duel-portrait side-left ${leftSpeaking ? `speaking mood-${mood}` : 'dimmed'}">
            ${leftEmoHtml}
            <div class="dp-img" style="background-position:${(leftAv % 3) * 50}% ${Math.floor(leftAv / 3) * 50}%"></div>
            <span class="dp-name">${escapeHtml(leftName)}</span>
          </div>
          <div class="duel-portrait side-right ${isRightAunt ? 'is-aunt' : ''} ${rightSpeaking ? `speaking mood-${mood}` : 'dimmed'}">
            ${rightEmoHtml}
            <div class="dp-img"></div>
            <span class="dp-name">${escapeHtml(rightName)}</span>
          </div>
        </div>

        <div class="comic-box mood-${mood}">
          ${sfxHtml}
          <div class="comic-speaker-row">
            <span class="comic-speaker">${escapeHtml(f.speaker || '')}</span>
            <em class="comic-role-tag role-${role}">${roleLabel}</em>
          </div>
          <p class="comic-text">${escapeHtml(f.text || '')}</p>
          ${choicesHtml}
          ${footHtml}
        </div>
      </div>`;

      $('comicSkipBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        SFX.clack(false, 0.3);
        finish();
      });

      if (hasChoices) {
        $('overlay').querySelectorAll('[data-comic-choice]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const cIdx = Number(btn.dataset.comicChoice) || 0;
            f._choiceResolved = true;
            const extra = Story?.resolveChoiceFrames
              ? Story.resolveChoiceFrames(f, cIdx, scene)
              : [];
            if (extra.length) {
              frames.splice(idx + 1, 0, ...extra);
            }
            SFX.perfectHit();
            idx += 1;
            if (idx >= frames.length) finish();
            else renderFrame();
          });
        });
      } else {
        $('comicLayer').addEventListener('click', () => {
          idx += 1;
          if (idx >= frames.length) finish();
          else renderFrame();
        });
      }
    };

    renderFrame();
  }

  /* ==================== 里程碑黑金斜切加冕横幅 & 名声晋升横幅 ==================== */
  function openCrownOverlay(crown, onDone) {
    if (!crown) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    SFX.awaken();
    SFX.vibrate([30, 55, 45]);
    const accent = crown.accent || '#ffce62';
    const panelObj = crown.panelObj || (crown.panel && Story?.getScenePanel ? Story.getScenePanel(crown.panel) : null);
    const panelHtml = panelObj
      ? `<div class="crown-panel-mini" style="background-image:url('${escapeHtml(panelObj.src)}');background-position:${escapeHtml(panelObj.bgPosition)}"></div>`
      : '';

    $('overlay').innerHTML = `<div class="crown-showcase">
      <div class="radiant"></div>
      <section class="crown-card" style="--crown-c:${escapeHtml(accent)}">
        <div class="crown-icon-ring"><svg><use href="#crown"></use></svg></div>
        <div class="crown-ribbon">${escapeHtml(crown.badge || '里程碑加冕')}</div>
        <h1 class="crown-title">${escapeHtml(crown.title || '')}</h1>
        ${panelHtml}
        <p class="crown-sub">${escapeHtml(crown.subtitle || '')}</p>
        ${crown.unlockNote ? `<div class="crown-unlock">${escapeHtml(crown.unlockNote)}</div>` : ''}
        <button type="button" class="simple-btn sun wide" id="crownAcceptBtn">收下威名</button>
      </section>
    </div>`;

    $('crownAcceptBtn').addEventListener('click', () => {
      SFX.perfectHit();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    });
  }

  function openRankUpOverlay(rankUp, crowdCount, onDone) {
    if (!rankUp) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    SFX.awaken();
    SFX.vibrate([25, 45, 40]);
    const crowd = Number(crowdCount) || (World.getCrowdCount ? World.getCrowdCount(state) : 0);

    $('overlay').innerHTML = `<div class="crown-showcase">
      <div class="radiant"></div>
      <section class="crown-card" style="--crown-c:#ffce62">
        <div class="crown-icon-ring"><svg><use href="#star"></use></svg></div>
        <div class="crown-ribbon">江湖位阶晋升 · ${escapeHtml(rankUp.badge || '声名鹊起')}</div>
        <div class="rankup-arrow-row">
          <span class="rankup-old">${escapeHtml(rankUp.fromTitle || '')}</span>
          <svg style="color:#ffce62"><use href="#next"></use></svg>
          <span class="rankup-new">${escapeHtml(rankUp.toTitle || '')}</span>
        </div>
        <div class="rankup-crowd-pill">
          <svg><use href="#crowd"></use></svg>
          <span>围观飙升至 ${crowd} 人沸腾!</span>
        </div>
        <p class="crown-sub">${escapeHtml(rankUp.desc || '你的名号已经传遍整条街！')}</p>
        <button type="button" class="simple-btn sun wide" id="rankUpAcceptBtn">威震全场!</button>
      </section>
    </div>`;

    $('rankUpAcceptBtn').addEventListener('click', () => {
      SFX.perfectHit();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ==================== 地图视角与据点交互 ==================== */
  function applyMapZoomMode(mode) {
    if (!mapRenderer) return;
    syncZoomTabs(mode);
    if (mode === 'act1') {
      mapRenderer.setActZoom(1, { sfx: true });
    } else if (mode === 'act2') {
      mapRenderer.revealAnim = null;
      mapRenderer.targetCamX = 0.56;
      mapRenderer.targetCamY = 0.49;
      mapRenderer.setZoom(1.24);
      SFX.mapZoom();
      if ((state.act || 1) < 2) {
        toast('称霸梧桐小区（打赢夏燃）即可跨出北门！');
      }
    } else {
      mapRenderer.setActZoom(2, { zoom: 1.0, sfx: true });
      if ((state.act || 1) < 2) {
        toast('远眺青藤街区与云端天外擂');
      }
    }
  }

  function handleMapNodeClick(nodeId) {
    const st = World.getNodeStatus(state, nodeId);
    if (!st) return;
    state.selectedNodeId = nodeId;
    World.saveState(state);

    if (st.isShop) {
      SFX.clack(false, 0.45);
      ui.returnFromShop = 'map';
      switchView('shop');
      return;
    }

    if (!st.unlocked) {
      SFX.telegraphWarn();
      openLockedNodeOverlay(st);
      return;
    }

    SFX.clack(false, 0.45);
    openPreBattleOverlay(nodeId);
  }

  function openLockedNodeOverlay(st) {
    const node = st.node;
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(node.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="pre-head">
        <i class="portrait" style="filter:grayscale(85%) brightness(.75);background-position:${(node.avatarIdx % 3) * 50}% ${Math.floor(node.avatarIdx / 3) * 50}%"></i>
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)}</b>
          <small>${escapeHtml(node.kidTitle)}</small>
        </div>
      </div>
      <div class="intent-line"><svg><use href="#lock"></use></svg><span>${escapeHtml(st.lockReason)}</span></div>
      <button type="button" class="simple-btn sun wide" id="lockedGoRec">去推荐据点</button>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('lockedGoRec').addEventListener('click', () => {
      closeOverlay();
      const rec = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(rec);
      openPreBattleOverlay(rec);
    });
  }

  function openLandmarkOverlay(lm) {
    SFX.clack(false, 0.4);
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(lm.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc" style="color:#ffdf95">${escapeHtml(lm.subtitle)}</p>
      <div class="pre-quote">${escapeHtml(lm.teaser)}</div>
      <div class="card-callout">${escapeHtml(lm.unlockHint)}</div>
      <button type="button" class="simple-btn sun wide" id="lmCloseBtn">知道了</button>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('lmCloseBtn').addEventListener('click', closeOverlay);
  }

  function openReputationOverlay() {
    SFX.clack(false, 0.4);
    const rep = World.getReputationInfo(state.reputation);
    const crowd = World.getCrowdCount ? World.getCrowdCount(state) : (state.crowdCount || 0);
    const styleTags = ['cup', 'knuckle', 'slice', 'throw'].map((k) => {
      const unlocked = (state.unlockedStyles || []).includes(k);
      const meta = World.STYLE_META[k];
      return `<span class="tag-chip" style="--chip-c:${unlocked ? '#ffce62' : '#6c7c8e'}">${meta.name}${unlocked ? '' : '·未悟'}</span>`;
    }).join('');

    const relicsHtml = (state.relics || []).length
      ? state.relics.map((id) => {
          const r = World.getRelicById(id);
          if (!r) return '';
          return `<div class="syn-row">
            <i class="relic-icon" style="width:30px;height:30px;background-position:${(r.tile % 3) * 50}% ${Math.floor(r.tile / 3) * 50}%"></i>
            <div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div>
          </div>`;
        }).join('')
      : `<p class="card-desc" style="margin:4px 0;color:#9db0c4">赢局后三选一可得街区法宝</p>`;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(rep.title)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="pre-dispatch-wrap">
        <span class="pre-dispatch-tag">${escapeHtml(rep.badge || '初蹲井盖')} · 围观 ${crowd} 人 (${escapeHtml(rep.crowdLabel || '巷口围圈')})</span>
      </div>
      <p class="card-desc">${escapeHtml(rep.desc || '')}</p>
      <div class="win-metrics">
        <div class="metric-box"><b>${rep.rep}</b><small>名声</small></div>
        <div class="metric-box"><b>${crowd}</b><small>围观人数</small></div>
        <div class="metric-box"><b>${state.stats?.totalWins || 0}</b><small>胜场</small></div>
      </div>
      ${rep.next ? `<div class="res-box"><div class="res-top"><span>下阶称号：${escapeHtml(rep.next.title)}</span><b>${rep.progressPct}%</b></div><div class="res-track"><i style="width:${rep.progressPct}%"></i></div></div>` : ''}
      <div class="intel-block">
        <h2>已悟手法</h2>
        <div class="feature-row">${styleTags}</div>
      </div>
      <div class="intel-block">
        <h2>街区法宝 (${(state.relics || []).length}/${World.getRelicList().length})</h2>
        <div class="syn-list">${relicsHtml}</div>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
  }

  /* ==================== 弹层 1：约战弹层（带战书来源印章 + 高阶碾压发怵提示） ==================== */
  function formatShortIntentWarn(move) {
    if (!move) return '';
    return `${move.turns}拍后「${move.name}」· 翻红框破招`;
  }

  function openPreBattleOverlay(nodeId, defaultRisky = false) {
    const node = World.NODE_MAP[nodeId];
    const st = World.getNodeStatus(state, nodeId);
    if (!node || !st) return;

    const preview = World.getBattlePreview(nodeId);
    const safeCfg = preview.safe;
    const riskyCfg = preview.risky;
    const dispatch = Story?.getDispatchEvent ? Story.getDispatchEvent(nodeId) : null;
    const isCrush = Story?.isCrushMatch ? Story.isCrushMatch(nodeId, state) : false;
    const crushLine = isCrush && Story?.getCrushLine ? Story.getCrushLine(nodeId, state) : '';
    let pickRisky = !!defaultRisky;
    let swapSlot = -1;

    const dispatchTagHtml = dispatch
      ? `<div class="pre-dispatch-wrap"><span class="pre-dispatch-tag">${escapeHtml(node.kid)} · ${escapeHtml(dispatch.kind || dispatch.stamp)}</span></div>`
      : '';

    const crushHtml = crushLine
      ? `<div class="pre-crush-callout">高阶碾压 · ${escapeHtml(crushLine)}</div>`
      : '';

    const intentHtml = safeCfg.enemyMove
      ? `<div class="intent-line">
           <svg><use href="#warn"></use></svg>
           <span>${escapeHtml(formatShortIntentWarn(safeCfg.enemyMove))}</span>
         </div>`
      : '';

    const potLine = (state.pot && state.pot.mao > 0)
      ? `<div class="pot-mini-line">彩池 <b>${formatMoney(state.pot.mao)}</b> (${state.pot.mult.toFixed(1)}×) · 再赢冲 <b>×${World.getPotMultiplier(state.pot.streak + 1).toFixed(1)}</b></div>`
      : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(node.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      ${dispatchTagHtml}

      <div class="pre-head">
        <i class="portrait" style="background-position:${(node.avatarIdx % 3) * 50}% ${Math.floor(node.avatarIdx / 3) * 50}%"></i>
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)} ${node.isBoss ? '<em class="badge" style="--g-col:#ffe48c;--g-ink:#8c1d10">首领</em>' : ''}</b>
          <small>${escapeHtml(node.kidTitle)}</small>
        </div>
      </div>

      ${crushHtml}
      <div class="pre-quote">${escapeHtml(node.intro)}</div>
      ${intentHtml}
      ${potLine}

      <div class="route-grid">
        <button type="button" class="route-card ${!pickRisky ? 'active' : ''}" id="routeSafe">
          <div class="route-head"><b>常规</b><span class="route-tag">稳</span></div>
          <div class="route-meta">${safeCfg.cardCount} 张 · ${safeCfg.maxShots} 拍</div>
          <div class="route-reward">赏 ${formatMoney(safeCfg.rewardMao)}</div>
        </button>

        <button type="button" class="route-card risky ${pickRisky ? 'active' : ''}" id="routeRisky">
          <div class="route-head"><b>豪赌</b><span class="route-tag">×2.5</span></div>
          <div class="route-meta">+1厚卡 · ${riskyCfg.maxShots} 拍</div>
          <div class="route-reward">赏 ${formatMoney(riskyCfg.rewardMao)}</div>
        </button>
      </div>

      <div class="pre-hand-section">
        <div class="pre-hand-head">
          <span>首发手牌</span>
          <small>点卡快换</small>
        </div>
        <div class="pre-hand-grid" id="preHandCards"></div>
        <div class="pre-swap-drawer hidden" id="preSwapDrawer"></div>
      </div>

      <button type="button" class="simple-btn sun wide" id="preStartBtn">蹲下开拍</button>
      ${node.canShop ? `<button type="button" class="simple-btn wide" id="preOpenShopBtn">逛秘藏摊</button>` : ''}
    </section></div>`;

    const paintSwapDrawer = () => {
      const drawer = $('preSwapDrawer');
      if (!drawer) return;
      if (swapSlot < 0) {
        drawer.classList.add('hidden');
        drawer.innerHTML = '';
        return;
      }
      const ownedSorted = (state.collection || []).slice().sort((a, b) => {
        return getCardRealStats(b.cardId, b).atk - getCardRealStats(a.cardId, a).atk;
      });
      drawer.classList.remove('hidden');
      drawer.innerHTML = `
        <div class="pre-swap-head">
          <span>换入首发 ${swapSlot + 1} 号位</span>
          <button type="button" id="preSwapClose" style="color:#8fd8cf;font-size:11px">收起</button>
        </div>
        <div class="pre-swap-list" id="preSwapList"></div>
      `;
      const list = $('preSwapList');
      ownedSorted.forEach((entry) => {
        const def = Cards.CARD_MAP[entry.cardId];
        if (!def) return;
        const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)] || Cards.SCHOOLS.wind;
        const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)] || Cards.MATERIALS.thin;
        const stats = getCardRealStats(entry.cardId, entry);
        const info = Cards.displayInfo(def, entry.peelStage);
        const inHand = state.handIds.includes(entry.cardId);

        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'pre-swap-opt' + (inHand ? ' in-hand' : '');
        opt.style.setProperty('--tone', sch.color);
        opt.innerHTML = `
          <div class="pre-swap-opt-top">
            <span class="pre-hand-sch" style="--tone:${sch.color}">${sch.key}</span>
            <span class="pre-hand-star">${entry.stars || 1}★</span>
            ${mat.tag ? `<span style="font-size:9px;color:${mat.color}">${mat.tag}</span>` : ''}
          </div>
          <b>${stats.atk}</b>
          <small>${escapeHtml(info.title)}</small>
        `;
        opt.addEventListener('click', () => {
          World.equipCardToHand(state, swapSlot, entry.cardId);
          SFX.clack(false, 0.4);
          swapSlot = -1;
          paintPreHand();
          paintSwapDrawer();
        });
        list.appendChild(opt);
      });
      $('preSwapClose').addEventListener('click', () => {
        swapSlot = -1;
        paintPreHand();
        paintSwapDrawer();
      });
    };

    const paintPreHand = () => {
      const box = $('preHandCards');
      if (!box) return;
      box.innerHTML = '';
      state.handIds.forEach((cid, idx) => {
        const entry = getEntry(cid) || state.collection[0];
        const def = Cards.CARD_MAP[entry.cardId];
        if (!def) return;
        const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)] || Cards.SCHOOLS.wind;
        const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)] || Cards.MATERIALS.thin;
        const stats = getCardRealStats(entry.cardId, entry);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pre-hand-card' + (swapSlot === idx ? ' editing' : '');
        btn.style.setProperty('--tone', sch.color);
        btn.setAttribute('aria-label', `更换 ${idx + 1} 号位首发卡`);
        btn.innerHTML = `
          <div class="pre-hand-thumb"><canvas></canvas></div>
          <div class="pre-hand-stats">
            <div class="pre-hand-top">
              <span class="pre-hand-sch">${sch.key}</span>
              <span class="pre-hand-star">${entry.stars || 1}★</span>
            </div>
            <b class="pre-hand-atk">${stats.atk}</b>
          </div>
          ${mat.tag ? `<span class="pre-hand-mat" style="--mat-c:${mat.color}">${mat.tag}</span>` : ''}
        `;
        const cv = btn.querySelector('canvas');
        Cards.paintPreview(cv, def, {
          peelStage: entry.peelStage,
          stars: entry.stars || 1,
          modId: entry.modId,
          showAnomaly: true
        });
        btn.addEventListener('click', () => {
          SFX.clack(false, 0.35);
          swapSlot = swapSlot === idx ? -1 : idx;
          paintPreHand();
          paintSwapDrawer();
        });
        box.appendChild(btn);
      });
    };
    paintPreHand();

    const refreshRouteUI = () => {
      $('routeSafe').classList.toggle('active', !pickRisky);
      $('routeRisky').classList.toggle('active', pickRisky);
      $('preStartBtn').textContent = pickRisky ? '豪赌 · 蹲下开拍' : '蹲下开拍';
      $('preStartBtn').className = `simple-btn ${pickRisky ? 'danger' : 'sun'} wide`;
    };
    refreshRouteUI();

    $('ovClose').addEventListener('click', closeOverlay);
    $('routeSafe').addEventListener('click', () => {
      pickRisky = false;
      SFX.clack(false, 0.35);
      refreshRouteUI();
    });
    $('routeRisky').addEventListener('click', () => {
      pickRisky = true;
      SFX.clack(true, 0.5);
      refreshRouteUI();
    });
    $('preStartBtn').addEventListener('click', () => {
      closeOverlay();
      startBattle(nodeId, pickRisky, { playIntro: true });
    });
    if (node.canShop && $('preOpenShopBtn')) {
      $('preOpenShopBtn').addEventListener('click', () => {
        closeOverlay();
        ui.returnFromShop = 'map';
        switchView('shop');
      });
    }
  }

  /* ==================== 沉浸式 2 步实操教学 & 围观高燃斜切弹幕 ==================== */
  function setBattleTutorialStep(step) {
    const s = Number(step) || 0;
    battle.tutorialStep = s;
    const banner = $('battleTutBanner');
    const battleView = $('view-battle');
    const active = s === 1 || s === 2;
    if (battleView) battleView.classList.toggle('has-tut', active);
    if (active) {
      if (sim && typeof sim.setTutorialGuide === 'function') {
        sim.setTutorialGuide({ step: s });
      }
      const stepMeta = Story?.getTutorialStep ? Story.getTutorialStep(s) : null;
      $('battleTutStepTag').textContent = s === 1 ? '教学 1/2' : '教学 2/2';
      $('battleTutText').textContent = s === 1
        ? '1/2 拍翘边灌风：按住向后拉，瞄准金圈外侧松手！'
        : '2/2 翡翠巧劲：蓄力停在绿色区域松手，盯紧卡下闪烁血条斩翻！';
      if (stepMeta && stepMeta.hint) {
        $('hintSpan').textContent = stepMeta.hint;
      }
      if (banner) banner.classList.remove('hidden');
    } else {
      if (sim && typeof sim.setTutorialGuide === 'function') {
        sim.setTutorialGuide(null);
      }
      if (banner) banner.classList.add('hidden');
    }
  }

  function clearCrowdCheers() {
    const track = $('crowdCheerTrack');
    if (track) track.innerHTML = '';
  }

  function spawnCrowdCheer(eventType, opts = {}) {
    const track = $('crowdCheerTrack');
    if (!track || ui.view !== 'battle') return;
    const line = opts.customText || (Story?.getCrowdCheer ? Story.getCrowdCheer(eventType, opts) : '');
    if (!line) return;

    const toneMap = {
      oil_fire: '#ff6e42',
      water_volt: '#cba3ff',
      gap_cup: '#59e7d4',
      iron_impact: '#ffba49',
      interrupt: '#7eeada',
      sweet: '#5effc8',
      multi_flip: '#ffd452',
      kill: '#ffeb7a',
      comeback: '#ff6442',
      myth: '#ffe57a'
    };
    const tagMap = {
      oil_fire: '爆燃!',
      water_volt: '感电!',
      gap_cup: '灌风!',
      iron_impact: '连弹!',
      interrupt: '破招!',
      sweet: '巧劲!',
      multi_flip: '连翻!',
      kill: '清桌!',
      comeback: '背水!',
      myth: '神影!'
    };
    const col = toneMap[eventType] || '#ffce62';
    const tag = tagMap[eventType] || '围观';

    const el = document.createElement('div');
    el.className = 'crowd-barrage';
    el.style.setProperty('--cheer-c', col);
    el.style.setProperty('--lane-y', `${(cheerLaneIdx % 2) * 28 + 2}px`);
    cheerLaneIdx += 1;
    el.innerHTML = `<b>${escapeHtml(tag)}</b>${escapeHtml(line)}`;
    track.appendChild(el);

    while (track.children.length > 4) {
      track.removeChild(track.firstChild);
    }
    setTimeout(() => {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3400);
  }

  /* ==================== 1 页纯视觉 4 格漫画招式图解 ==================== */
  function openMoveGuideOverlay() {
    SFX.clack(false, 0.4);
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>漫画招式图解</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="guide-grid">
        <div class="guide-cell" style="--gc:#59e7d4">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="46" y="18" width="44" height="24" rx="2" fill="#2d3f54" stroke="#090c12" stroke-width="2.5"/>
              <path d="M46 18 L58 9 L90 18 Z" fill="#ffe282" stroke="#090c12" stroke-width="2"/>
              <circle cx="26" cy="28" r="11" fill="none" stroke="#ffd859" stroke-width="2.5" stroke-dasharray="4 3"/>
              <path d="M26 28 L49 20" stroke="#59e7d4" stroke-width="3.5" stroke-linecap="round"/>
              <polygon points="52,19 42,16 45,25" fill="#59e7d4" stroke="#090c12" stroke-width="1.2"/>
            </svg>
          </div>
          <b>1. 翘边灌风</b>
          <small>拍金圈翘边外侧<br>风口暴击 ×2.4</small>
        </div>

        <div class="guide-cell" style="--gc:#5effc8">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="10" y="23" width="90" height="14" rx="2" fill="#1e2c40" stroke="#090c12" stroke-width="2.5"/>
              <rect x="68" y="21" width="16" height="18" rx="1" fill="#4af0a8" stroke="#090c12" stroke-width="2"/>
              <rect x="12" y="25" width="64" height="10" fill="#ffbe3b"/>
              <rect x="74" y="14" width="5" height="32" rx="2" fill="#ffffff" stroke="#090c12" stroke-width="2"/>
            </svg>
          </div>
          <b>2. 翡翠巧劲</b>
          <small>蓄力停进绿区松手<br>伤害暴涨稳斩翻</small>
        </div>

        <div class="guide-cell" style="--gc:#ff6e42">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="36" y="12" width="38" height="32" rx="3" fill="#401416" stroke="#ff4226" stroke-width="2.8"/>
              <polygon points="55,15 67,27 55,39 43,27" fill="#e82419" stroke="#090c12" stroke-width="2"/>
              <text x="55" y="32" text-anchor="middle" fill="#fff7cc" font-size="16" font-weight="900">!</text>
              <path d="M22 44 L88 12" stroke="#ffe46e" stroke-width="3.2" stroke-linecap="round"/>
            </svg>
          </div>
          <b>3. 破红框断招</b>
          <small>优先翻红框阵眼<br>打断大招 +2毛</small>
        </div>

        <div class="guide-cell" style="--gc:#ffce62">
          <div class="guide-svg-box" style="padding:3px">
            <div class="guide-school-pills">
              <span class="guide-sp" style="--sp-c:#59e7d4">风·灌翘</span>
              <span class="guide-sp" style="--sp-c:#ff6e42">火·炸油</span>
              <span class="guide-sp" style="--sp-c:#cba3ff">雷·导水</span>
              <span class="guide-sp" style="--sp-c:#ffba49">铁·撞厚</span>
            </div>
          </div>
          <b>4. 4 流派克制</b>
          <small>对地形切流派出牌<br>物理反应伤害翻倍</small>
        </div>
      </div>
      <button type="button" class="simple-btn sun wide" id="guideGotItBtn">秒懂，继续炸！</button>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('guideGotItBtn').addEventListener('click', closeOverlay);
  }

  /* ==================== 井盖 2.5D 战斗核心循环 ==================== */
  function startBattle(nodeId, isRisky = false, opts = {}) {
    const cfg = World.buildBattleConfig(nodeId, isRisky);
    battle.nodeId = nodeId;
    battle.isRisky = !!isRisky;
    battle.config = cfg;
    battle.shotsUsed = 0;
    battle.shotsLeft = cfg.maxShots;
    battle.combo = 0;
    battle.qi = 0;
    battle.boostOn = false;
    battle.comebackTriggered = false;
    battle.prevSchool = null;
    battle.flipsTotal = 0;
    battle.interruptsTotal = 0;
    battle.bonusMao = 0;
    battle.tutorialStep = 0;
    battle.cutsceneActive = false;
    battle.ended = false;

    const unlocked = state.unlockedStyles || ['cup'];
    battle.style = unlocked.includes(cfg.defaultStyle) ? cfg.defaultStyle : 'cup';

    sim.loadBattle(cfg);
    clearCrowdCheers();
    setBattleTutorialStep(0);

    $('kidName').textContent = cfg.kid;
    $('stageBadge').textContent = cfg.name;
    $('riskyTag').classList.toggle('hidden', !cfg.isRisky);
    $('stagePlace').textContent = cfg.place;
    $('kidAvatar').style.backgroundPosition = `${(cfg.avatarIdx % 3) * 50}% ${Math.floor(cfg.avatarIdx / 3) * 50}%`;
    $('kidBubble').textContent = cfg.intro;
    $('hintSpan').textContent = Phys.STYLES[battle.style].tip;

    switchView('battle');
    renderStyleTabs();
    renderHand();
    updateBattleHUD();

    const activateTutorialIfNeeded = () => {
      if (battle.nodeId === 'lid' && !battle.ended && World.isTutorialNeeded && World.isTutorialNeeded(state)) {
        setBattleTutorialStep(1);
      }
    };

    const playIntro = opts.playIntro !== false;
    if (playIntro && Story && typeof Story.getPreScene === 'function') {
      const preScene = Story.getPreScene(nodeId, state);
      if (preScene && preScene.frames && preScene.frames.length) {
        playComicScene(preScene, activateTutorialIfNeeded);
        return;
      }
    }
    activateTutorialIfNeeded();
  }

  function renderStyleTabs() {
    const order = ['cup', 'knuckle', 'slice', 'throw'];
    const unlocked = state.unlockedStyles || ['cup'];
    $('styleTabs').innerHTML = order.map((k) => {
      const s = Phys.STYLES[k];
      const isUnlocked = unlocked.includes(k);
      const isActive = isUnlocked && battle.style === k;
      return `<button type="button" class="tab ${isActive ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}" data-style="${k}">
        ${isUnlocked ? `<i class="gesture g-${k}"></i>` : `<svg><use href="#lock"></use></svg>`}
        <b>${s.name}</b>
        <small>${isUnlocked ? s.short : '待悟'}</small>
      </button>`;
    }).join('');

    $('styleTabs').querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.style;
        if (!(state.unlockedStyles || ['cup']).includes(k)) {
          const meta = World.STYLE_META[k];
          SFX.telegraphWarn();
          toast(`${meta ? meta.unlockText : '继续推进解锁该手法'}！`);
          return;
        }
        battle.style = k;
        SFX.clack(false, 0.35);
        renderStyleTabs();
        $('hintSpan').textContent = Phys.STYLES[k].tip;
      });
    });
  }

  function renderHand(flashSlot = -1) {
    const wrap = $('hand');
    wrap.innerHTML = '';
    state.handIds.forEach((id, idx) => {
      const entry = getEntry(id) || state.collection[0];
      const def = Cards.CARD_MAP[entry.cardId];
      if (!def) return;
      const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)] || Cards.SCHOOLS.wind;
      const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)] || Cards.MATERIALS.thin;
      const stats = getCardRealStats(entry.cardId, entry);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hand-card' + (idx === state.activeSlot ? ' chosen' : '') + (idx === flashSlot ? ' best-flash' : '');
      btn.style.setProperty('--tone', sch.color);
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, {
        peelStage: entry.peelStage,
        stars: entry.stars || 1,
        modId: entry.modId,
        showAnomaly: true
      });
      btn.appendChild(cv);

      if (mat.tag) {
        const mc = document.createElement('span');
        mc.className = 'hand-mat-corner';
        mc.style.setProperty('--mat-c', mat.color);
        mc.textContent = mat.tag;
        btn.appendChild(mc);
      }

      const pill = document.createElement('div');
      pill.className = 'hand-stat-pill';
      pill.innerHTML = `<em>${entry.stars || 1}★</em><b>${stats.atk}</b>`;
      btn.appendChild(pill);

      btn.addEventListener('click', () => {
        state.activeSlot = idx;
        SFX.clack(false, 0.35);
        renderHand();
      });
      wrap.appendChild(btn);
    });

    const st = getActiveStriker();
    const info = Cards.displayInfo(st.def, st.peelStage, { stars: st.stars, modId: st.modId });
    const sch = Cards.SCHOOLS[Cards.normalizeSchool(st.def.school)] || Cards.SCHOOLS.wind;
    const mat = Cards.MATERIALS[Cards.normalizeMaterial(st.def.mat)] || Cards.MATERIALS.thin;
    const stats = getCardRealStats(st.cardId, st.entry);

    $('activeSchool').textContent = sch.key;
    $('activeSchool').style.setProperty('--tone', sch.color);
    $('activeName').textContent = info.title;
    $('activeStarTag').textContent = `${st.stars || 1}★`;
    $('activeAtkTag').textContent = `力 ${stats.atk}`;

    const matChip = $('activeMatTag');
    if (mat.tag) {
      matChip.textContent = mat.tag;
      matChip.style.setProperty('--mat-c', mat.color);
      matChip.classList.remove('hidden');
    } else {
      matChip.classList.add('hidden');
    }

    $('activePerk').textContent = st.def.isFake ? st.def.stages[st.peelStage].desc : st.def.perk;

    const modObj = World.getModById(st.modId);
    const modChip = $('activeModChip');
    if (modObj) {
      modChip.textContent = modObj.short || modObj.name;
      modChip.style.setProperty('--mod-c', modObj.color || '#7eeada');
      modChip.classList.remove('hidden');
    } else {
      modChip.classList.add('hidden');
    }
  }

  function updateBattleHUD() {
    const left = getRemainTargets().length;
    $('remainNum').textContent = String(left);
    $('shotsLeftNum').textContent = String(Math.max(0, battle.shotsLeft));

    const potBox = $('battlePotBox');
    if (state.pot && state.pot.mao > 0) {
      potBox.classList.add('has-pot');
      $('battlePotNum').textContent = `彩池 ${formatMoney(state.pot.mao)}`;
    } else {
      potBox.classList.remove('has-pot');
      $('battlePotNum').textContent = formatMoney(state.moneyMao);
    }

    const comeback = isComebackActive();
    const shotsBox = $('shotsBox');
    shotsBox.classList.toggle('comeback', comeback);
    $('shotsPrefix').textContent = comeback ? '背水' : '剩';

    const comboPill = $('comboPill');
    if (battle.combo >= 1) {
      const mult = [1.0, 1.3, 1.75, 2.3, 3.0, 4.0][Math.min(5, battle.combo)];
      comboPill.textContent = `连炸 ×${mult.toFixed(mult % 1 === 0 ? 0 : mult === 1.75 ? 2 : 1)}`;
      comboPill.classList.remove('hidden');
    } else {
      comboPill.classList.add('hidden');
    }

    const pips = $('qiMeter').querySelectorAll('i');
    pips.forEach((el, idx) => el.classList.toggle('filled', idx < battle.qi));

    const canSpend = battle.qi >= 2 && !battle.ended && !sim?.simulating;
    const boostBtn = $('boostBtn');
    const extendBtn = $('extendBtn');

    if (battle.qi < 2) battle.boostOn = false;

    boostBtn.disabled = !canSpend;
    boostBtn.classList.toggle('ready', canSpend && !battle.boostOn);
    boostBtn.classList.toggle('on', battle.boostOn && canSpend);
    boostBtn.querySelector('small').textContent = battle.boostOn ? '已蓄爆气!' : '耗2 · ×1.65';

    extendBtn.disabled = !canSpend;
    extendBtn.classList.toggle('ready', canSpend);
  }

  function triggerComebackIfNeeded() {
    if (!battle.comebackTriggered && isComebackActive()) {
      battle.comebackTriggered = true;
      battle.qi = 3;
      SFX.reveal(4);
      SFX.vibrate([22, 30, 26]);
      $('kidBubble').textContent = `${battle.config.kid}：「最后 1 拍！气势补满——爆气翻盘还是续拍？」`;
      spawnCrowdCheer('comeback', { rival: battle.config.kid, nodeId: battle.nodeId });
      toast('背水一搏！气势补满 3 格 · 巧劲窗扩宽！', 2400);
      updateBattleHUD();
    }
  }

  function pickBestHandSlotForBoard() {
    const targets = getRemainTargets();
    if (!targets.length) return state.activeSlot;
    const hasWet = targets.some((t) => t.wet || Phys.inPuddle(t.x, t.y, sim.puddles));
    const hasOil = targets.some((t) => t.oil || Phys.inOilSpot(t.x, t.y, sim.oilSpots));
    const hasHeavy = targets.some((t) => t.mat.id === 'thick');

    let bestSlot = state.activeSlot;
    let bestScore = -1;
    state.handIds.forEach((cid, idx) => {
      const entry = getEntry(cid);
      const def = Cards.CARD_MAP[cid];
      if (!entry || !def) return;
      const sch = Cards.normalizeSchool(def.school);
      const modObj = World.getModById(entry.modId);
      const modSch = modObj?.school || '';
      const stats = getCardRealStats(cid, entry);
      let sc = stats.atk * 0.6;
      if (hasOil && (sch === 'fire' || modSch === 'fire')) sc += 55;
      if (hasWet && (sch === 'volt' || modSch === 'volt')) sc += 55;
      if (hasHeavy && (sch === 'iron' || modSch === 'iron')) sc += 36;
      if (sc > bestScore) { bestScore = sc; bestSlot = idx; }
    });
    return bestSlot;
  }

  function setGaugeVisible(on) {
    $('hintSpan').classList.toggle('hidden', on);
    $('aimGauge').classList.toggle('hidden', !on);
    $('view-battle').classList.toggle('aiming', on);
  }

  function bindTableInput() {
    const cv = $('field');

    cv.addEventListener('pointerdown', (e) => {
      if (ui.view !== 'battle' || sim.simulating || battle.ended || battle.cutsceneActive) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      const pt = sim.screenToTable(e.clientX, e.clientY);
      dragAim = { anchor: pt, pull: pt };
      sim.preview = Phys.evaluateShot(sim, { ...dragAim, style: battle.style }, getActiveStriker(), getShotOpts());
    });

    cv.addEventListener('pointermove', (e) => {
      if (!dragAim || sim.simulating || battle.ended || battle.cutsceneActive) return;
      dragAim.pull = sim.screenToTable(e.clientX, e.clientY);
      const pv = Phys.evaluateShot(sim, { ...dragAim, style: battle.style }, getActiveStriker(), getShotOpts());
      sim.preview = pv;

      if (!pv.valid) {
        setGaugeVisible(false);
        $('hintSpan').textContent = '往后拉蓄力 · 拖回取消';
        return;
      }

      setGaugeVisible(true);
      const pct = Math.round(pv.power * 100);
      const band = pv.sweetBand || [0.74, 0.88];
      const sweetEl = $('gaugeSweet');
      sweetEl.style.left = `${(band[0] * 100).toFixed(1)}%`;
      sweetEl.style.width = `${((band[1] - band[0]) * 100).toFixed(1)}%`;

      $('gaugeFill').style.width = `${pct}%`;
      $('gaugePin').style.left = `calc(${pct}% - 2px)`;
      $('aimGauge').classList.toggle('is-sweet', pv.sweet);
      $('gaugeLeft').textContent = pv.sweet
        ? `巧劲! ${pct}%`
        : `${Phys.STYLES[battle.style].name} ${pct}%`;

      const flips = pv.impacts.filter((x) => x.willFlip);
      const totalDmg = pv.impacts.reduce((s, x) => s + x.damage, 0) + pv.relayHits.reduce((s, r) => s + r.dmg, 0);

      if (pv.willInterrupt) {
        $('gaugeMid').textContent = '破招打断!';
      } else if (pv.synergies && pv.synergies.length > 0) {
        const topSyn = pv.synergies[0];
        $('gaugeMid').textContent = `${topSyn.name} ×${topSyn.mult}`;
      } else if (flips.length > 0) {
        $('gaugeMid').textContent = flips[0].critTag || flips[0].reason;
      } else if (pv.impacts.length > 0) {
        $('gaugeMid').textContent = pv.impacts[0].critTag || pv.impacts[0].reason;
      } else {
        $('gaugeMid').textContent = '移至卡边';
      }

      const totalFlips = flips.length + pv.relayHits.filter((r) => r.willFlip).length;
      if (totalFlips > 0) {
        $('gaugeRight').textContent = `斩翻 ${totalFlips} 张 (-${totalDmg})`;
      } else if (totalDmg > 0) {
        $('gaugeRight').textContent = `预计 -${totalDmg}`;
      } else {
        $('gaugeRight').textContent = '未命中';
      }
    });

    const release = () => {
      if (!dragAim) return;
      const aim = { ...dragAim, style: battle.style };
      dragAim = null;
      setGaugeVisible(false);

      const opts = getShotOpts();
      const st = getActiveStriker();
      const ev = sim.executeShot(aim, st, opts);
      if (ev) {
        if (opts.boosted) {
          battle.qi = Math.max(0, battle.qi - 2);
          battle.boostOn = false;
        }
        battle.shotsUsed += 1;
        battle.shotsLeft = Math.max(0, battle.shotsLeft - 1);
        battle.prevSchool = Cards.normalizeSchool(st.def.school);
        updateBattleHUD();
      } else {
        sim.preview = null;
      }
    };

    cv.addEventListener('pointerup', release);
    cv.addEventListener('pointercancel', release);
  }

  function handleShotSettled(stats) {
    if (battle.ended || !battle.config) return;
    const cfg = battle.config;
    const kid = cfg.kid;
    const synIds = stats.synergyIds || [];

    battle.flipsTotal += stats.flippedCount || 0;
    if (stats.interruptedIntent) {
      battle.interruptsTotal += 1;
      battle.bonusMao += 2;
    }

    const left = getRemainTargets().length;

    // 井盖围观高燃斜切弹幕（清桌 / 破招 / 4大物理反应 / 连翻>=2 / 巧劲 / 神影）
    if (left === 0) {
      spawnCrowdCheer('kill', { rival: kid, nodeId: battle.nodeId });
    } else if (stats.interruptedIntent) {
      spawnCrowdCheer('interrupt', { rival: kid, nodeId: battle.nodeId });
    } else if (synIds.includes('oil_fire')) {
      spawnCrowdCheer('oil_fire', { rival: kid, nodeId: battle.nodeId });
    } else if (synIds.includes('water_volt')) {
      spawnCrowdCheer('water_volt', { rival: kid, nodeId: battle.nodeId });
    } else if (stats.relayTriggered || synIds.includes('iron_impact')) {
      spawnCrowdCheer('iron_impact', { rival: kid, nodeId: battle.nodeId });
    } else if (synIds.includes('gap_cup')) {
      spawnCrowdCheer('gap_cup', { rival: kid, nodeId: battle.nodeId });
    } else if (stats.flippedCount >= 2) {
      spawnCrowdCheer('multi_flip', { flips: stats.flippedCount, rival: kid, nodeId: battle.nodeId });
    } else if (stats.sweet) {
      spawnCrowdCheer('sweet', { rival: kid, nodeId: battle.nodeId });
    } else if (stats.triggeredMyth) {
      spawnCrowdCheer('myth', { rival: kid, nodeId: battle.nodeId });
    }

    // 实操教程 2 步自动流转（拍 1 掌切 Step 2，拍 2 掌或清桌即完成）
    if (battle.tutorialStep === 1) {
      if (left === 0) {
        setBattleTutorialStep(0);
        World.completeTutorial(state);
      } else {
        setBattleTutorialStep(2);
      }
    } else if (battle.tutorialStep === 2) {
      setBattleTutorialStep(0);
      World.completeTutorial(state);
    }

    // 1. 清盘胜利 → 战后打脸分镜 → 加冕横幅（若有）→ 名声晋升横幅（若有）→ 胜利彩池
    if (left === 0) {
      battle.ended = true;
      setBattleTutorialStep(0);
      updateBattleHUD();
      const activeId = getActiveStriker().cardId;
      const winInfo = World.recordBattleWin(state, battle.nodeId, {
        risky: battle.isRisky,
        flips: battle.flipsTotal,
        interrupts: battle.interruptsTotal,
        activeCardId: activeId,
        addToPot: false
      });
      const potRes = World.addWinToPot(
        state,
        cfg.rewardMao + battle.bonusMao,
        cfg.rewardPackPts
      );
      syncGlobalUI();
      SFX.awaken();

      const postScene = Story?.getPostScene
        ? Story.getPostScene(battle.nodeId, state, {
            risky: battle.isRisky,
            firstClear: winInfo.isFirstClear,
            shotsUsed: battle.shotsUsed,
            flips: battle.flipsTotal
          })
        : null;

      const proceedToPot = () => openWinPotOverlay(cfg, winInfo, potRes);
      const proceedToRankUp = () => {
        if (winInfo.rankUp) {
          openRankUpOverlay(winInfo.rankUp, winInfo.crowdCount, proceedToPot);
        } else {
          proceedToPot();
        }
      };
      const proceedToCrown = () => {
        const crown = postScene?.crown || winInfo.crownEvent || null;
        if (crown) openCrownOverlay(crown, proceedToRankUp);
        else proceedToRankUp();
      };

      if (postScene && postScene.frames && postScene.frames.length) {
        playComicScene(postScene, proceedToCrown);
      } else {
        proceedToCrown();
      }
      return;
    }

    // 2. 连招与气势
    if (stats.flippedCount > 0) {
      battle.combo = Math.min(5, battle.combo + (stats.flippedCount >= 3 ? 2 : 1));
    } else if (!stats.interruptedIntent && (!stats.synergiesTriggered || !stats.synergiesTriggered.length)) {
      battle.combo = 0;
    }

    let qiGain = 0;
    if (stats.flippedCount >= 2) qiGain += 2;
    else if (stats.flippedCount === 1) qiGain += 1;
    if (stats.interruptedIntent) qiGain += 1;
    if (stats.sweet) qiGain += 1;
    if (qiGain === 0 && (stats.priedCount > 0 || stats.totalDamage >= 30)) qiGain = 1;
    battle.qi = Math.min(3, battle.qi + qiGain);

    // 3. 对手阵眼倒计时
    const intentRes = sim.advanceEnemyIntent();
    const firedEv = intentRes.events.find((e) => e.fired);

    // 4. 实时对战气泡
    if (firedEv) {
      $('kidBubble').textContent = `${kid}：「吃我一招『${firedEv.name}』！」`;
    } else if (stats.interruptedIntent) {
      $('kidBubble').textContent = `${kid}：「阵眼被破招打断了！(+1气势/+2毛)」`;
    } else if (synIds.includes('oil_fire')) {
      $('kidBubble').textContent = `${kid}：「火炸油膜 ×2.1！轰飞一片！」`;
    } else if (synIds.includes('water_volt')) {
      $('kidBubble').textContent = `${kid}：「雷导水洼 ×1.8！湿卡全震翘了！」`;
    } else if (stats.relayTriggered || synIds.includes('iron_impact')) {
      $('kidBubble').textContent = `${kid}：「铁撞连弹 ×1.7！半桌都在震！」`;
    } else if (stats.triggeredMyth) {
      $('kidBubble').textContent = `${kid}：「那道金影是什么？！这卡绝不简单！」`;
    } else if (synIds.includes('gap_cup')) {
      $('kidBubble').textContent = `${kid}：「风吹翘边 ×2.4！这掌风太狠！」`;
    } else if (stats.sweet) {
      $('kidBubble').textContent = `${kid}：「巧劲暴击！手感太准了！」`;
    } else if (stats.flippedCount >= 2) {
      $('kidBubble').textContent = `${kid}：「一拍连翻 ${stats.flippedCount} 张，还剩 ${left} 张！」`;
    } else if (stats.priedCount > 0) {
      $('kidBubble').textContent = `${kid}：「边角被撬翘了，小心被灌风！」`;
    } else if (stats.flippedCount === 0) {
      $('kidBubble').textContent = `${kid}：「瞄翘边外侧，或先扣角撬边！」`;
    } else {
      $('kidBubble').textContent = `${kid}：「翻了 1 张，还剩 ${left} 张！」`;
    }

    // 5. 拍数耗尽 → 败北
    if (battle.shotsLeft <= 0) {
      battle.ended = true;
      setBattleTutorialStep(0);
      updateBattleHUD();
      const pct = sim.getProgressPct();
      const lossInfo = World.recordBattleLoss(state, battle.nodeId, pct);
      syncGlobalUI();
      SFX.telegraphWarn();
      openLossOverlay(cfg, lossInfo, left);
      return;
    }

    updateBattleHUD();
    triggerComebackIfNeeded();
  }

  /* ==================== 弹层 2：胜利彩池抉择 ==================== */
  function openWinPotOverlay(cfg, winInfo, potRes) {
    const unlocks = [];
    if (winInfo.newlyUnlockedStyles && winInfo.newlyUnlockedStyles.length) {
      for (const s of winInfo.newlyUnlockedStyles) {
        const meta = World.STYLE_META[s];
        unlocks.push(`领悟手法<b>「${meta ? meta.name : s}」</b>`);
      }
    }
    if (winInfo.craftJustUnlocked) {
      ensureExtendedFields();
      World.saveState(state);
      unlocks.push('解锁<b>4 种手工改卡</b>');
    }
    if (winInfo.act2JustUnlocked) {
      unlocks.push('解锁第二幕<b>「青藤街区」</b> · 伪标解禁二阶 UR');
    }
    if (winInfo.crowdDelta > 0) {
      unlocks.push(`围观暴涨 <b>+${winInfo.crowdDelta} 人</b>（当前 ${winInfo.crowdCount} 人）`);
    }
    const readyNow = (winInfo.resonanceUpdates || []).filter((u) => u.justBecameReady);
    if (readyNow.length) {
      const def = Cards.CARD_MAP[readyNow[0].cardId];
      unlocks.push(`伪标<b>「${def?.fakeName || '残卡'}」</b>共鸣已满，回卡册破壳！`);
    }

    const unlockHtml = unlocks.length
      ? `<div class="unlock-banner">${unlocks.map((u) => `<div>· ${u}</div>`).join('')}</div>`
      : '';

    const recNextId = World.getRecommendedNodeId(state);
    const nextNode = World.NODE_MAP[recNextId] || World.NODE_MAP[battle.nodeId];
    const nextMult = potRes.nextMult;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>炸穿了！</h1>
      <div class="pre-head" style="margin-bottom:8px">
        <i class="portrait" style="background-position:${(cfg.avatarIdx % 3) * 50}% ${Math.floor(cfg.avatarIdx / 3) * 50}%"></i>
        <div class="pre-head-txt">
          <b>${escapeHtml(cfg.kid)} 认输</b>
          <small>${Math.max(1, battle.shotsUsed)} 拍收工 · 名声 +${winInfo.repEarned}（${escapeHtml(winInfo.reputationInfo.title)}）</small>
        </div>
      </div>
      ${unlockHtml}

      <div class="win-metrics">
        <div class="metric-box"><b>×${potRes.mult.toFixed(1)}</b><small>${potRes.streak} 连炸</small></div>
        <div class="metric-box"><b>${formatMoney(potRes.mao)}</b><small>彩池总额</small></div>
        <div class="metric-box"><b>+${potRes.packPts}</b><small>赠包进度</small></div>
      </div>

      <div class="pot-decision-box">
        再赢升 <b>×${nextMult.toFixed(1)}</b> · 败北未落袋彩池清零
      </div>

      <button type="button" class="simple-btn sun wide" id="winCashOut">落袋揣兜 (${formatMoney(potRes.mao)})</button>
      <button type="button" class="simple-btn danger wide" id="winPressLuck">连战冲 ×${nextMult.toFixed(1)} · ${escapeHtml(nextNode.shortName || nextNode.name)}</button>
    </section></div>`;

    $('winCashOut').addEventListener('click', () => {
      const banked = bankPotAndGrantTickets();
      SFX.bankPot();
      const extraMsg = banked.bonusPacks > 0
        ? `落袋 ${formatMoney(banked.bankedMao)} · 获免费赠包 ×${banked.bonusPacks}！`
        : `彩池 ${formatMoney(banked.bankedMao)} 已揣兜！`;
      toast(extraMsg, 2600);
      openDraftOverlay(() => {
        closeOverlay();
        switchView('map');
      });
    });

    $('winPressLuck').addEventListener('click', () => {
      SFX.clack(true, 0.55);
      openDraftOverlay(() => {
        closeOverlay();
        if (winInfo.act2JustUnlocked || (World.getPendingDispatch && World.getPendingDispatch(state)) || (World.getPendingChapter && World.getPendingChapter(state))) {
          switchView('map');
        } else {
          openPreBattleOverlay(nextNode.id, false);
        }
      });
    });
  }

  /* ==================== 弹层 3：三选一构筑（贯通叠卡升星） ==================== */
  function openDraftOverlay(onDone) {
    const choices = World.rollDraftChoices(state);

    const rowsHtml = choices.map((ch, idx) => {
      const typeClass = ch.type === 'mod' ? 'type-mod' : ch.type === 'relic' ? 'type-relic' : 'type-card';
      let visualHtml = '';
      let subLine = ch.subtitle || ch.badge || '';

      if (ch.type === 'card') {
        visualHtml = `<div class="draft-visual"><canvas id="draftCardCv_${idx}"></canvas></div>`;
        if (ch.cardId && !ch.isUpgrade) {
          const entry = getEntry(ch.cardId);
          const def = Cards.CARD_MAP[ch.cardId];
          if (entry && def) {
            const st = getCardRealStats(ch.cardId, entry);
            const need = World.getStarNeed(entry.stars || 1);
            if ((entry.shards || 0) + 1 >= need && st.nextStarAtk) {
              const pct = formatGainPct(st.atk, st.nextStarAtk);
              subLine = `力道 ${st.atk} → ${st.nextStarAtk} (+${pct}%)`;
            } else {
              subLine = `力道 ${st.atk} · 碎片 ${(entry.shards || 0) + 1}/${need}`;
            }
          } else if (def) {
            const st = Cards.getCardStats(def, { peelStage: 0, stars: 1 });
            subLine = `新收录 · 力道 ${st.atk}`;
          }
        }
      } else if (ch.type === 'mod') {
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:${ch.color || '#ffce62'}"><svg><use href="#wrench"></use></svg></div></div>`;
      } else if (ch.relicId && ch.tile !== undefined) {
        visualHtml = `<div class="draft-visual"><i class="relic-icon" style="width:46px;height:46px;background-position:${(ch.tile % 3) * 50}% ${Math.floor(ch.tile / 3) * 50}%"></i></div>`;
      } else {
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:#7eeada"><svg><use href="#star"></use></svg></div></div>`;
      }

      return `<button type="button" class="draft-card ${typeClass}" data-draft="${idx}">
        ${visualHtml}
        <div class="draft-body">
          <div class="draft-kicker">
            <em>${escapeHtml(ch.categoryLabel)}</em>
            <span>${escapeHtml(subLine)}</span>
          </div>
          <b>${escapeHtml(ch.title)}</b>
          <small>${escapeHtml(ch.desc)}</small>
        </div>
        <svg style="color:#e8bd75;flex-shrink:0"><use href="#next"></use></svg>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>战后三选一</h1>
      <p class="draft-sub">挑 1 项带走变强</p>
      <div class="draft-list">${rowsHtml}</div>
    </section></div>`;

    choices.forEach((ch, idx) => {
      if (ch.type === 'card' && ch.cardId) {
        const cv = $(`draftCardCv_${idx}`);
        const def = Cards.CARD_MAP[ch.cardId];
        const entry = getEntry(ch.cardId);
        if (cv && def) {
          Cards.paintPreview(cv, def, {
            peelStage: entry?.peelStage || 0,
            stars: entry?.stars || 1,
            modId: entry?.modId || null,
            showAnomaly: true
          });
        }
      }
    });

    $('overlay').querySelectorAll('[data-draft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = choices[Number(btn.dataset.draft)];
        const beforeFree = state.freePacks || 0;
        const res = World.applyDraftChoice(state, choice);
        if (choice.type === 'mod' && choice.modId) {
          const nid = World.normalizeModId(choice.modId);
          if (nid && !state.unlockedMods.includes(nid)) state.unlockedMods.push(nid);
        }
        ensureExtendedFields();
        World.saveState(state);

        if (res.shardResult?.type === 'star_up') {
          SFX.awaken();
          const out = formatShardOutcome(res.shardResult, Cards.CARD_MAP[choice.cardId]);
          toast(out.headline, 3200);
        } else {
          SFX.reveal(5);
          const freeHint = state.freePacks > beforeFree ? ' · 获赠包 ×1！' : '';
          toast((res.summary || '构筑已生效') + freeHint, 2500);
        }
        syncGlobalUI();
        if (typeof onDone === 'function') onDone();
      });
    });
  }

  /* ==================== 弹层 4：败北弹层（1秒重拍） ==================== */
  function openLossOverlay(cfg, lossInfo, remainCount) {
    const prog = lossInfo.progress;
    const busted = lossInfo.busted;
    const bestLeft = Math.min(96, Math.max(4, prog.bestPct));

    const bustHtml = busted.lostMao > 0
      ? `<div class="bust-callout">连炸彩池 <b>${formatMoney(busted.lostMao)}</b> 已清零</div>`
      : '';

    const resNote = (lossInfo.resonanceUpdates && lossInfo.resonanceUpdates.length)
      ? `<div class="card-callout">手牌伪标残卡共鸣 +12</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>差一口气！</h1>
      <p class="card-desc">只差最后 <b>${remainCount}</b> 张翻盘</p>

      <div class="soclose-card">
        <div class="soclose-head">
          <b>${prog.currentPct}%</b>
          <span>${prog.isNewBest ? '刷新最高纪录！' : `${escapeHtml(cfg.kid)} · ${cfg.isRisky ? '豪赌' : '常规'}`}</span>
        </div>
        <div class="soclose-track">
          <div class="soclose-fill" style="width:${prog.currentPct}%"></div>
          <div class="soclose-best" style="left:${bestLeft}%"><em>最佳 ${prog.bestPct}%</em></div>
        </div>
      </div>

      ${bustHtml}
      ${resNote}

      <button type="button" class="simple-btn sun wide" id="lossQuickRetry">1 秒重拍</button>
      <button type="button" class="simple-btn wide" id="lossBackMap">回地图整备</button>
    </section></div>`;

    $('lossQuickRetry').addEventListener('click', () => {
      closeOverlay();
      SFX.clack(true, 0.5);
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false });
    });
    $('lossBackMap').addEventListener('click', () => {
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 战斗法宝与 4 大物理反应速查弹层 ==================== */
  function openBattleIntelOverlay() {
    SFX.clack(false, 0.4);
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    const relicsHtml = relics.length
      ? relics.map((r) => `<div class="syn-row">
          <i class="relic-icon" style="width:30px;height:30px;background-position:${(r.tile % 3) * 50}% ${Math.floor(r.tile / 3) * 50}%"></i>
          <div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div>
        </div>`).join('')
      : `<p class="card-desc" style="margin:2px 0 6px;text-align:left;color:#9eb2c6">暂无法宝（三选一获得）</p>`;

    const synHtml = Cards.SYNERGIES.map((s) => `<div class="syn-row">
      <span class="syn-badge" style="--syn-c:${s.color}">×${s.mult}</span>
      <div><b>${escapeHtml(s.name)}（${escapeHtml(s.pair)}）</b><small>${escapeHtml(s.desc)}</small></div>
    </div>`).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>法宝与四大反应</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="intel-block">
        <h2>街区法宝 (${relics.length})</h2>
        <div class="syn-list">${relicsHtml}</div>
      </div>
      <div class="intel-block">
        <h2>四大核心物理反应</h2>
        <div class="syn-list">${synHtml}</div>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
  }

  function openBattleExitConfirm() {
    if (battle.shotsUsed === 0 || battle.ended) {
      switchView('map');
      return;
    }
    SFX.clack(false, 0.4);
    const hasPot = state.pot && state.pot.mao > 0;
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>撤回地图？</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">本局拍卡不保留${hasPot ? `，当前彩池 ${formatMoney(state.pot.mao)} 仍保留` : ''}。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="stayBattle">继续拍</button>
        <button type="button" class="simple-btn sun" id="confirmLeave">回地图</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('stayBattle').addEventListener('click', closeOverlay);
    $('confirmLeave').addEventListener('click', () => {
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 沈婆婆巷口小卖部（真实两态柜台 + 沈婆婆迎客 + 铁皮改卡盒） ==================== */
  function syncPityUI() {
    const p = state.pityCount || 0;
    const max = Packs.PITY_THRESHOLD || 5;
    const hot = p + 1 >= max;
    $('pityBox').classList.toggle('hot', hot);
    $('pityLabel').textContent = hot ? '下包必出本档大奖！' : '距本档大奖保底';
    $('pityCountText').textContent = `${p} / ${max} 包`;
    $('pitySegs').querySelectorAll('i').forEach((seg, idx) => {
      seg.classList.toggle('on', idx < p);
    });
  }

  function refreshAuntShenBar(ctx = 'enter', opts = {}) {
    ui.auntContext = ctx;
    const isIntro = World.isShopIntroNeeded && World.isShopIntroNeeded(state);
    const effectiveCtx = (ctx === 'enter' && isIntro) ? 'shop_intro' : ctx;
    const curText = ($('auntSpeechText')?.textContent || '').trim();

    // 传入 cycle + excludeText，确保每次点击沈婆婆 100% 切换新台词
    const prevRumor = state.rumorIdx || 0;
    if (opts.cycle) {
      ui.auntTalkSeed += 1;
      state.rumorIdx = prevRumor + ui.auntTalkSeed;
    }
    const reqArg = opts.cycle
      ? { context: effectiveCtx, type: effectiveCtx, cycle: true, excludeText: curText }
      : effectiveCtx;
    let lineObj = Story?.getAuntShenLine
      ? Story.getAuntShenLine(state, reqArg)
      : { tag: '老江湖奶奶', text: '放学啦？五毛平装码齐了，一毛筐刚倒进沉手老货，随便挑！' };
    if (opts.cycle && lineObj?.text === curText && Story?.getAuntShenLine) {
      state.rumorIdx = prevRumor + ui.auntTalkSeed + 1;
      lineObj = Story.getAuntShenLine(state, { context: 'default', type: 'default', cycle: true, excludeText: curText });
    }
    if (opts.cycle) {
      state.rumorIdx = prevRumor;
    }

    $('auntSpeechText').textContent = lineObj.text || '';
    $('auntMoodTag').textContent = isIntro ? '开张指引' : (lineObj.tag || '巷口老江湖');

    const bubble = $('auntBubble');
    if (bubble) {
      bubble.classList.toggle('intro-hot', !!isIntro);
      if (opts.shake) {
        bubble.classList.remove('shake-pop');
        void bubble.offsetWidth;
        bubble.classList.add('shake-pop');
      }
    }
  }

  function markShopIntroDoneIfNeeded() {
    if (World.isShopIntroNeeded && World.isShopIntroNeeded(state)) {
      World.completeShopIntro(state);
      refreshAuntShenBar('enter');
      renderShopView();
    }
  }

  function renderShopView() {
    const isBrowse = ui.shopMode === 'browse';
    const shopEl = $('view-shop');
    if (shopEl) shopEl.classList.toggle('shop-tearing', !isBrowse);
    $('shopBrowseStage').classList.toggle('hidden', !isBrowse);
    $('shopTearStage').classList.toggle('hidden', isBrowse);

    const isIntro = World.isShopIntroNeeded && World.isShopIntroNeeded(state);
    $('openBinBtn').classList.toggle('intro-spot', !!isIntro);

    if (isBrowse) {
      renderCounterPacks();
    } else {
      renderTearHeaderAndCta();
    }
    syncPityUI();
  }

  function renderCounterPacks() {
    const row = $('counterPacksRow');
    if (!row) return;
    const isIntro = World.isShopIntroNeeded && World.isShopIntroNeeded(state);

    row.innerHTML = Packs.PACK_TYPES.map((pk, idx) => {
      const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
      const cap = PACK_CAPS_SHORT[pk.id] || { stamp: '高阶卡', sub: `${pk.count}张` };
      const art = PACK_ART_SRC[pk.id] || PACK_ART_SRC.cheap5;
      const showFree = pk.id === 'cheap5' && (state.freePacks || 0) > 0;
      const spotCls = isIntro && pk.id === 'cheap5' ? 'intro-spot' : '';

      return `<button type="button" class="counter-pack-btn ${!unlocked ? 'locked' : ''} ${spotCls}" data-buy-pack="${idx}" aria-label="${escapeHtml(pk.name)}">
        <div class="pack-art-wrap">
          <span class="pack-price-tag">${escapeHtml(pk.priceText.replace(/\s+/g, ''))}</span>
          ${showFree ? `<span class="pack-free-sticker">免拆!</span>` : ''}
          <img src="${art}" alt="${escapeHtml(pk.name)}" draggable="false">
          <span class="pack-grade-stamp">${escapeHtml(cap.stamp)}</span>
          ${!unlocked ? `<span class="pack-kraft-seal">称霸梧桐解锁</span>` : ''}
        </div>
        <b class="counter-pack-name">${escapeHtml(pk.name)}</b>
        <small class="counter-pack-sub">${escapeHtml(cap.sub)}</small>
      </button>`;
    }).join('');

    row.querySelectorAll('[data-buy-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.buyPack) || 0;
        markShopIntroDoneIfNeeded();
        buyAndTearPackByIdx(idx);
      });
    });
  }

  function renderTearHeaderAndCta() {
    const pk = Packs.PACK_TYPES[ui.packIdx] || Packs.PACK_TYPES[0];
    const cap = PACK_CAPS_SHORT[pk.id];
    $('packTitleH1').textContent = pk.name;
    $('packCapStrip').textContent = cap ? cap.strip : (pk.guarantee || '');

    const isDone = ui.shopMode === 'tear_done';
    $('packActiveCta').classList.toggle('hidden', isDone);
    $('packDoneCta').classList.toggle('hidden', !isDone);
    $('packDoneStrip').classList.toggle('hidden', !isDone);

    if (isDone) {
      $('fakePulseTag').classList.add('hidden');
      $('packStarUpBanner').classList.add('hidden');
      const canUseFree = pk.id === 'cheap5' && state.freePacks > 0;
      $('packAgainBtn').textContent = canUseFree
        ? `免费再撕一包 (×${state.freePacks})`
        : `再撕一包 (${pk.priceText.replace(/\s+/g, '')})`;
      $('packEventText').textContent = '本包已收进书包！点小卡可看详情与叠星涨幅';
      renderPackDoneStrip();
    }
  }

  function renderPackDoneStrip() {
    const strip = $('packDoneStrip');
    if (!strip) return;
    strip.innerHTML = '';
    (ui.lastPackCards || []).forEach((item) => {
      if (!item || !item.card) return;
      const def = item.card;
      const entry = getEntry(def.id);
      const out = formatShardOutcome(item.shardResult, def);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-done-mini' + (out.isStarUp ? ' is-starup' : '');
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, {
        peelStage: entry?.peelStage || 0,
        stars: entry?.stars || 1,
        modId: entry?.modId || null,
        showAnomaly: true
      });
      const lbl = document.createElement('span');
      lbl.textContent = out.tag;
      btn.appendChild(cv);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => openCardDetail(def.id));
      strip.appendChild(btn);
    });
  }

  function buyAndTearPackByIdx(idx) {
    const pk = Packs.PACK_TYPES[idx] || Packs.PACK_TYPES[0];
    const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
    if (!unlocked) {
      SFX.telegraphWarn();
      refreshAuntShenBar('after_lid', { shake: true });
      toast('先在篮球场打赢夏燃，称霸梧桐即可解锁秘藏包！');
      return;
    }

    ui.packIdx = idx;
    let usedFree = false;
    if (pk.id === 'cheap5' && state.freePacks > 0) {
      state.freePacks -= 1;
      usedFree = true;
    } else if (state.moneyMao >= pk.price) {
      state.moneyMao -= pk.price;
    } else if (state.freePacks > 0) {
      SFX.telegraphWarn();
      toast(`零花钱不足 ${pk.priceText}，你有五毛免拆券，先点五毛包白撕！`, 2600);
      return;
    } else {
      SFX.telegraphWarn();
      refreshAuntShenBar('broke', { shake: true });
      toast(`零花钱不足 ${pk.priceText}，去井盖拍卡赢钱或揣兜彩池！`);
      return;
    }

    ui.lastFoundFakeId = null;
    ui.lastPackCards = [];
    ui.shopMode = 'tear';
    renderShopView();

    requestAnimationFrame(() => {
      if (packExp) packExp.resize();
      const rolled = packExp.startPack(pk, state.pityCount || 0, state.collection);
      state.pityCount = rolled.nextPity;
      World.saveState(state);
      syncGlobalUI();
      if (usedFree) toast('已用 1 张免费五毛赠包券！', 1600);
    });
  }

  function onPackStateChange(snap) {
    if (snap.phase === 'preview') {
      if (ui.shopMode === 'tear_done') {
        renderShopView();
      } else if (ui.shopMode !== 'browse') {
        ui.shopMode = 'browse';
        renderShopView();
      }
      return;
    }
    $('packActionBtn').disabled = false;
    $('packActionBtn').className = 'simple-btn sun';

    const starBanner = $('packStarUpBanner');
    if (snap.phase === 'tear') {
      $('packEventText').textContent = snap.wasPityGuaranteed
        ? '本档保底金芒已亮！向右撕开封口'
        : '沿虚线向右撕开封口';
      $('packActionBtn').textContent = '直接撕开';
      $('packPeelShortcut').classList.add('hidden');
      $('fakePulseTag').classList.add('hidden');
      starBanner.classList.add('hidden');
    } else if (snap.phase === 'rub') {
      const cur = snap.current;
      const pulseEl = $('fakePulseTag');
      if (!snap.revealed) {
        starBanner.classList.add('hidden');
        if (snap.suspenseActive || snap.pulsedFake || snap.pulsedJackpot) {
          pulseEl.textContent = cur?.card?.isFake
            ? '异样共鸣 · 沉得反常'
            : '本档大奖升温！';
          pulseEl.classList.remove('hidden');
        } else {
          pulseEl.classList.add('hidden');
        }
        $('packEventText').textContent = `第 ${snap.cardIdx + 1}/${snap.total} 张 · 向右下慢搓`;
        $('packActionBtn').textContent = snap.suspenseLock ? '悬念升温中…' : '直接揭晓';
        $('packPeelShortcut').classList.add('hidden');
      } else if (cur) {
        const def = cur.card;
        const entry = getEntry(def.id);
        const info = Cards.displayInfo(def, entry?.peelStage || 0, { stars: entry?.stars || 1 });
        const outcome = formatShardOutcome(cur.shardResult, def);

        if (outcome.isStarUp) {
          starBanner.textContent = outcome.headline;
          starBanner.classList.remove('hidden');
          refreshAuntShenBar('star_up', { shake: true });
        } else {
          starBanner.classList.add('hidden');
        }

        if (def.isFake) {
          ui.lastFoundFakeId = def.id;
          refreshAuntShenBar('bin_fake', { shake: true });
          const canPeelNow = World.canPeelFake(state, def.id).allowed;
          pulseEl.textContent = `${outcome.tag} · ${def.fakeName}`;
          pulseEl.classList.remove('hidden');
          $('packEventText').textContent = canPeelNow
            ? `「${def.fakeName}」共鸣已满，立即破壳！`
            : `「${def.fakeName}」· 带卡出战攒满 60 共鸣可破壳 SR`;
          $('packPeelShortcut').textContent = canPeelNow ? '去擦漆破壳' : '查看残卡';
          $('packPeelShortcut').classList.remove('hidden');
        } else {
          pulseEl.textContent = `${outcome.tag} · ${info.grade} ${info.title}`;
          pulseEl.classList.remove('hidden');
          $('packPeelShortcut').classList.add('hidden');
          $('packEventText').textContent = outcome.isStarUp
            ? '同名卡自动叠星 · 实战伤害即刻生效'
            : `${info.grade} ${info.title} · ${outcome.tag} · 力道 ${getCardRealStats(def.id, entry).atk}`;
        }
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '收进书包';
      }
    }
  }

  /* ==================== 铁皮改卡盒快捷改装弹窗（4件手工改卡即时装卸） ==================== */
  function openModToolboxOverlay(selectedCardId) {
    const owned = (state.collection || []).slice().sort((a, b) => {
      const ha = state.handIds.includes(a.cardId) ? 1 : 0;
      const hb = state.handIds.includes(b.cardId) ? 1 : 0;
      if (ha !== hb) return hb - ha;
      return getCardRealStats(b.cardId, b).atk - getCardRealStats(a.cardId, a).atk;
    });
    const activeId = (selectedCardId && getEntry(selectedCardId))
      ? selectedCardId
      : (state.handIds[state.activeSlot] || owned[0]?.cardId);
    const entry = getEntry(activeId) || owned[0];
    if (!entry) return;
    const def = Cards.CARD_MAP[entry.cardId];
    if (!def) return;

    const peelStage = def.isFake ? (entry.peelStage || 0) : 0;
    const stars = entry.stars || 1;
    const curStats = getCardRealStats(entry.cardId, entry);
    const baseNoMod = Cards.getCardStats(def, { peelStage, stars, modId: null, bonusPower: entry.bonusPower || 0 });
    const unlockedSet = new Set(state.unlockedMods || []);
    const info = Cards.displayInfo(def, peelStage, { stars, modId: entry.modId });

    const modGridHtml = (Cards.MODS || []).map((m) => {
      const isEquipped = entry.modId === m.id;
      const isUnlocked = unlockedSet.has(m.id) || isEquipped;
      const withMod = Cards.getCardStats(def, { peelStage, stars, modId: m.id, bonusPower: entry.bonusPower || 0 });
      const delta = withMod.atk - baseNoMod.atk;
      const modSch = Cards.SCHOOLS[m.school] || Cards.SCHOOLS.wind;
      return `<button type="button" class="mod-card-btn ${isEquipped ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}"
        data-tb-mod="${m.id}" data-unlocked="${isUnlocked ? '1' : '0'}" style="--mod-c:${m.color}">
        <div class="mod-card-top">
          <span class="mod-card-name"><i class="mod-dot" style="--mod-c:${m.color}"></i>${escapeHtml(m.name)}</span>
          <span class="mod-gain">+${delta}</span>
        </div>
        <span class="mod-card-sub">${isEquipped ? '已装 · 点此卸下' : isUnlocked ? `${modSch.key}系 · 点此装上` : '三选一/赢雨桐解锁'}</span>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>铁皮改卡盒</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">选 1 张书包卡，装卸 4 件童年手工改装，力道实时飙升！</p>
      <div class="toolbox-cards" id="toolboxCardRow"></div>
      <div class="formula-card">
        <div class="formula-left">
          <div class="formula-label">当前选中 · ${escapeHtml(info.title)} (${stars}★)</div>
          <div class="formula-eq">${entry.modId ? `已装 <strong>${escapeHtml(curStats.modName || '')} +${curStats.modBonus}</strong>` : '尚未装配手工改卡'}</div>
        </div>
        <div class="formula-total">
          <small>实时力道</small>
          <b>${curStats.atk}</b>
        </div>
      </div>
      <div class="detail-section-title">
        <span>4 件手工改装（单槽任切）</span>
        ${entry.modId ? `<button type="button" id="tbUnequipBtn">卸下改卡</button>` : `<small style="color:#8fd8cf">${unlockedSet.size}/4 已解锁</small>`}
      </div>
      <div class="mod-grid-4">${modGridHtml}</div>
      <button type="button" class="simple-btn sun wide" id="tbDoneBtn">改好了，收进书包</button>
    </section></div>`;

    const row = $('toolboxCardRow');
    owned.forEach((e) => {
      const cDef = Cards.CARD_MAP[e.cardId];
      if (!cDef) return;
      const st = getCardRealStats(e.cardId, e);
      const cInfo = Cards.displayInfo(cDef, e.peelStage || 0, { stars: e.stars || 1 });
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'toolbox-card-btn' + (e.cardId === entry.cardId ? ' active' : '');
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, cDef, { peelStage: e.peelStage || 0, stars: e.stars || 1, modId: e.modId, showAnomaly: true });
      const nm = document.createElement('b');
      nm.textContent = cInfo.title;
      const sm = document.createElement('small');
      sm.textContent = `力 ${st.atk}`;
      b.appendChild(cv);
      b.appendChild(nm);
      b.appendChild(sm);
      b.addEventListener('click', () => {
        SFX.clack(false, 0.35);
        openModToolboxOverlay(e.cardId);
      });
      row.appendChild(b);
    });

    $('ovClose').addEventListener('click', closeOverlay);
    $('tbDoneBtn').addEventListener('click', closeOverlay);

    if ($('tbUnequipBtn')) {
      $('tbUnequipBtn').addEventListener('click', () => {
        entry.modId = null;
        World.saveState(state);
        SFX.clack(false, 0.35);
        toast('已卸下改卡', 1400);
        openModToolboxOverlay(entry.cardId);
      });
    }

    $('overlay').querySelectorAll('[data-tb-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.tbMod;
        const unlocked = btn.dataset.unlocked === '1';
        const m = World.getModById(mid);
        if (!unlocked) {
          SFX.telegraphWarn();
          toast(`战后三选一或赢下巷口雨地解锁「${m ? m.name : mid}」`, 2200);
          return;
        }
        if (entry.modId === mid) {
          entry.modId = null;
          World.saveState(state);
          SFX.clack(false, 0.35);
          toast(`已卸下「${m ? m.name : mid}」`, 1400);
        } else {
          World.applyModToCard(state, entry.cardId, mid);
          SFX.clack(true, 0.48);
          const nextSt = getCardRealStats(entry.cardId, entry);
          toast(`「${info.title}」装上「${m ? m.name : mid}」· 力道 → ${nextSt.atk}`, 1800);
        }
        syncGlobalUI();
        openModToolboxOverlay(entry.cardId);
      });
    });
  }

  /* ==================== 书包卡册（全部 + 4 流派 + 伪标筛选） ==================== */
  function setAlbumFilter(filterKey) {
    ui.albumFilter = filterKey || 'all';
    const bar = $('albumFilterBar');
    if (bar) {
      bar.querySelectorAll('.flt-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.filter === ui.albumFilter);
      });
    }
    if (ui.view === 'album') renderAlbum();
  }

  function renderAlbum() {
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    $('albumRelicCount').textContent = `${relics.length}/${World.getRelicList().length}`;
    const strip = $('albumRelicStrip');
    if (relics.length) {
      strip.innerHTML = relics.map((r) => `
        <button type="button" class="relic-pill" data-relic="${r.id}">
          <i class="relic-icon" style="background-position:${(r.tile % 3) * 50}% ${Math.floor(r.tile / 3) * 50}%"></i>
          <span><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.tag)}</small></span>
        </button>
      `).join('');
      strip.querySelectorAll('[data-relic]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = World.getRelicById(btn.dataset.relic);
          if (r) { SFX.clack(false, 0.35); toast(`${r.name}：${r.desc}`, 2600); }
        });
      });
    } else {
      strip.innerHTML = `<div class="relic-empty">赢局后三选一可得街区法宝</div>`;
    }

    const bar = $('albumFilterBar');
    if (bar) {
      bar.querySelectorAll('.flt-tab').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.filter === ui.albumFilter);
      });
    }

    const filtered = (state.collection || []).filter((entry) => {
      const def = Cards.CARD_MAP[entry.cardId];
      if (!def) return false;
      if (ui.albumFilter === 'all') return true;
      if (ui.albumFilter === 'fake') return !!def.isFake;
      return Cards.normalizeSchool(def.school) === ui.albumFilter;
    });

    const sorted = filtered.slice().sort((a, b) => {
      const ca = Cards.CARD_MAP[a.cardId];
      const cb = Cards.CARD_MAP[b.cardId];
      const ra = World.isFakeReadyToPeel(a, state) ? 1 : 0;
      const rb = World.isFakeReadyToPeel(b, state) ? 1 : 0;
      if (ra !== rb) return rb - ra;
      if (!!ca.isFake !== !!cb.isFake) return ca.isFake ? -1 : 1;
      const ea = state.handIds.includes(a.cardId) ? 1 : 0;
      const eb = state.handIds.includes(b.cardId) ? 1 : 0;
      if (ea !== eb) return eb - ea;
      return getCardRealStats(b.cardId, b).atk - getCardRealStats(a.cardId, a).atk;
    });

    const grid = $('albumGrid');
    grid.innerHTML = '';

    if (!sorted.length) {
      grid.innerHTML = `<div class="album-empty">该流派暂未收录卡牌，去小卖部搓两包吧！</div>`;
    } else {
      sorted.forEach((entry) => {
        const def = Cards.CARD_MAP[entry.cardId];
        if (!def) return;
        const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)] || Cards.SCHOOLS.wind;
        const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)] || Cards.MATERIALS.thin;
        const stats = getCardRealStats(entry.cardId, entry);
        const slotIdx = state.handIds.indexOf(entry.cardId);
        const readyPeel = World.isFakeReadyToPeel(entry, state);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'album-card';
        btn.style.setProperty('--tone', sch.color);

        const artWrap = document.createElement('div');
        artWrap.className = 'album-card-art';
        const cv = document.createElement('canvas');
        Cards.paintPreview(cv, def, {
          peelStage: entry.peelStage,
          stars: entry.stars || 1,
          modId: entry.modId,
          showAnomaly: true
        });
        artWrap.appendChild(cv);
        btn.appendChild(artWrap);

        const foot = document.createElement('div');
        foot.className = 'album-card-foot';
        foot.innerHTML = `
          <span class="ac-stars">${entry.stars || 1}★</span>
          <b class="ac-atk">${stats.atk}</b>
          ${mat.tag ? `<span class="ac-mat" style="--mat-c:${mat.color}">${mat.tag}</span>` : ''}
        `;
        btn.appendChild(foot);

        if (readyPeel) {
          const tag = document.createElement('em');
          tag.className = 'ac-status ready-tag';
          tag.textContent = '可破壳!';
          btn.appendChild(tag);
        } else if (slotIdx >= 0) {
          const tag = document.createElement('em');
          tag.className = 'ac-status';
          tag.textContent = `首发 ${slotIdx + 1}`;
          btn.appendChild(tag);
        } else if (def.isFake && (entry.peelStage || 0) < 2) {
          const tag = document.createElement('em');
          tag.className = 'ac-status fake-tag';
          tag.textContent = '伪标';
          btn.appendChild(tag);
        }

        btn.addEventListener('click', () => openCardDetail(entry.cardId));
        grid.appendChild(btn);
      });
    }

    const crew = $('tinyCrew');
    crew.innerHTML = '';
    state.handIds.forEach((id, idx) => {
      const entry = getEntry(id) || state.collection[0];
      const def = Cards.CARD_MAP[entry.cardId];
      if (!def) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `查看首发 ${idx + 1} 号卡`);
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, {
        peelStage: entry.peelStage,
        stars: entry.stars || 1,
        modId: entry.modId,
        showAnomaly: true
      });
      b.appendChild(cv);
      b.addEventListener('click', () => openCardDetail(entry.cardId));
      crew.appendChild(b);
    });
  }

  /* ==================== 弹层 5：卡详「透明变强工作台」（100% 保留 v4.3 公式与防 SSR 偷跑锁） ==================== */
  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    if (!def) return;

    const stars = entry.stars || 1;
    const shards = entry.shards || 0;
    const peelStage = def.isFake ? (entry.peelStage || 0) : 0;
    const stats = getCardRealStats(cardId, entry);
    const info = Cards.displayInfo(def, peelStage, { stars, modId: entry.modId });
    const gr = info.gradeObj;
    const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)] || Cards.SCHOOLS.wind;
    const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)] || Cards.MATERIALS.thin;
    const curSlot = state.handIds.indexOf(cardId);

    const eqParts = [];
    if (def.isFake) {
      eqParts.push(`底劲 ${stats.baseAtk}`);
      if (peelStage > 0) eqParts.push(`× <em>破壳${stats.peelMult}</em>`);
    } else {
      eqParts.push(`基础 ${stats.baseAtk}`);
    }
    eqParts.push(`× <em>${stats.starMult.toFixed(2)}</em>`);
    if (entry.bonusPower > 0) eqParts.push(`+ 淬炼 ${entry.bonusPower}`);
    if (stats.modBonus > 0) eqParts.push(`+ <strong>${escapeHtml(stats.modName)} ${stats.modBonus}</strong>`);
    const formulaHtml = `<div class="formula-card">
      <div class="formula-left">
        <div class="formula-label">实打实力道公式${def.isFake && peelStage === 0 ? '（伪标隐匿底劲）' : ''}</div>
        <div class="formula-eq">${eqParts.join(' ')} = <strong>${stats.atk}</strong></div>
      </div>
      <div class="formula-total">
        <small>实战力道</small>
        <b>${stats.atk}</b>
      </div>
    </div>`;

    const need = World.getStarNeed(stars);
    const isMaxStar = stars >= World.STAR_MAX;
    const shardPct = isMaxStar ? 100 : Math.min(100, Math.round((shards / Math.max(1, need)) * 100));
    const nextStarPct = stats.nextStarAtk ? formatGainPct(stats.atk, stats.nextStarAtk) : 0;

    const starStepsHtml = [1, 2, 3].map((lv) => {
      const m = Cards.STAR_MULT[lv];
      const lvStats = Cards.getCardStats(def, { peelStage, stars: lv, modId: entry.modId, bonusPower: entry.bonusPower || 0 });
      const cls = lv === stars ? 'current' : lv < stars ? 'reached' : '';
      return `<div class="star-step ${cls}">
        <b>${lv}★ · ×${m.toFixed(2)}</b>
        <span>力道 ${lvStats.atk}</span>
      </div>`;
    }).join('');

    const starSectionHtml = `<div class="star-box">
      <div class="star-steps">${starStepsHtml}</div>
      <div class="star-bar-row">
        <span>${isMaxStar ? '已满 3★ 巅峰' : `升 ${stars + 1}★ 碎片进度`}</span>
        <b>${isMaxStar ? 'MAX' : `${shards}/${need} 片`}</b>
      </div>
      <div class="star-track"><i style="width:${shardPct}%"></i></div>
      <div class="star-preview-line">
        ${isMaxStar
          ? `<span>再得同名卡自动折算 2 毛</span><strong>×1.72</strong>`
          : `<span>下一星力道变化</span><strong>${stats.atk} → ${stats.nextStarAtk} (+${nextStarPct}%)</strong>`}
      </div>
      <div class="star-tip-note">拆包 / 三选一得同名卡自动升星</div>
    </div>`;

    const unlockedSet = new Set(state.unlockedMods || []);
    const baseNoMod = Cards.getCardStats(def, { peelStage, stars, modId: null, bonusPower: entry.bonusPower || 0 });
    const modGridHtml = (Cards.MODS || []).map((m) => {
      const isEquipped = entry.modId === m.id;
      const isUnlocked = unlockedSet.has(m.id) || isEquipped;
      const withMod = Cards.getCardStats(def, { peelStage, stars, modId: m.id, bonusPower: entry.bonusPower || 0 });
      const delta = withMod.atk - baseNoMod.atk;
      const modSch = Cards.SCHOOLS[m.school] || Cards.SCHOOLS.wind;
      return `<button type="button" class="mod-card-btn ${isEquipped ? 'active' : ''} ${!isUnlocked ? 'locked' : ''}"
        data-toggle-mod="${m.id}" data-unlocked="${isUnlocked ? '1' : '0'}" style="--mod-c:${m.color}">
        <div class="mod-card-top">
          <span class="mod-card-name"><i class="mod-dot" style="--mod-c:${m.color}"></i>${escapeHtml(m.name)}</span>
          <span class="mod-gain">+${delta}</span>
        </div>
        <span class="mod-card-sub">${isEquipped ? '已装 · 点此卸下' : isUnlocked ? `${modSch.key}系 · 点此装上` : '未解锁 · 三选一/雨桐'}</span>
      </button>`;
    }).join('');

    const modSectionHtml = `
      <div class="detail-section-title">
        <span>手工改卡单槽（4 选 1）</span>
        ${entry.modId ? `<button type="button" id="unequipModBtn">卸下改卡</button>` : `<small style="color:#8ea5bc">点选一键装卸</small>`}
      </div>
      <div class="mod-grid-4">${modGridHtml}</div>
    `;

    let fakeSectionHtml = '';
    if (def.isFake) {
      const stageMetaLabels = ['初始', '梧桐小区', '青藤街区', '天外擂·锁'];
      const evoNodes = [0, 1, 2, 3].map((stg) => {
        const stObj = def.stages[stg];
        const stAtk = Cards.getCardStats(def, { peelStage: stg, stars, modId: entry.modId, bonusPower: entry.bonusPower || 0 }).atk;
        const cls = stg === 3
          ? 'ssr-locked'
          : stg === peelStage
            ? 'current'
            : stg < peelStage
              ? 'done'
              : '';
        const gradeTxt = stg === 0 ? 'N?' : stObj.grade;
        return `<div class="peel-node ${cls}">
          <em>${gradeTxt}</em>
          <b>${stAtk}</b>
          <small>${stageMetaLabels[stg]}</small>
        </div>`;
      }).join('');

      const nextStage = peelStage + 1;
      const unlockRule = World.getPeelUnlockRule(nextStage, state, entry);
      const peelCheck = World.canPeelFake(state, cardId);

      let resTrackHtml = '';
      let peelBtnHtml = '';

      if (peelStage >= 2 || unlockRule.lockedBy === 'nation_war') {
        peelBtnHtml = `
          <button type="button" class="simple-btn locked-ssr wide" id="detailPeel" disabled>
            <svg><use href="#lock"></use></svg>
            <span>国运天外擂 · 终极 SSR 锁定</span>
          </button>
          <div class="peel-lock-note">${escapeHtml(unlockRule.reason)}</div>
        `;
      } else {
        const target = World.getResonanceTarget(peelStage);
        const curRes = entry.resonance || 0;
        const pct = Math.min(100, Math.round((curRes / Math.max(1, target)) * 100));
        resTrackHtml = `<div class="res-box" style="margin-bottom:6px">
          <div class="res-top">
            <span>${peelStage}阶 → ${nextStage}阶(${unlockRule.grade}) 实战共鸣</span>
            <b>${curRes} / ${target}</b>
          </div>
          <div class="res-track"><i style="width:${pct}%"></i></div>
          <div class="res-note">${escapeHtml(peelCheck.allowed ? `共鸣已满！立刻亲手擦漆破壳升至 ${unlockRule.grade}` : peelCheck.reason)}</div>
        </div>`;

        if (peelCheck.allowed) {
          peelBtnHtml = `<button type="button" class="simple-btn sun wide" id="detailPeel">亲手擦漆破壳 · 升至 ${unlockRule.grade}</button>`;
        } else {
          const shortLockBtn = peelCheck.lockedBy === 'act2'
            ? '称霸梧桐进街区解锁 2 阶 UR'
            : `共鸣 ${curRes}/${target} 未满 · 带卡出战解锁`;
          peelBtnHtml = `<button type="button" class="simple-btn locked-ssr wide" id="detailPeel" disabled>
            <svg><use href="#lock"></use></svg>
            <span>${escapeHtml(shortLockBtn)}</span>
          </button>`;
        }
      }

      fakeSectionHtml = `<div class="peel-evo-box">
        <div class="detail-section-title" style="margin-top:0">
          <span>伪标 4 阶分幕进化图</span>
          <small style="color:#ffdf95">当前 ${peelStage} 阶</small>
        </div>
        <div class="peel-evo-map">${evoNodes}</div>
        ${resTrackHtml}
        ${peelBtnHtml}
      </div>`;
    }

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(info.title)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

      <div class="detail-top-hero">
        <div class="detail-card-mini"><canvas id="detailCanvas"></canvas></div>
        <div class="detail-hero-info">
          <div class="card-meta-line">
            <em class="badge" style="--g-col:${gr.glow};--g-ink:${gr.ink}">${info.grade}</em>
            <strong class="faction" style="--tone:${sch.color}">${sch.key}</strong>
            <em class="star-chip">${stars}★</em>
            ${mat.tag ? `<em class="mat-chip" style="--mat-c:${mat.color}">${mat.name}</em>` : ''}
          </div>
          <div class="detail-perk-line">${escapeHtml(def.isFake ? def.stages[peelStage].desc : def.perk)}</div>
        </div>
      </div>

      ${formulaHtml}
      ${starSectionHtml}
      ${modSectionHtml}
      ${fakeSectionHtml}

      <div class="detail-section-title"><span>井盖出战首发槽位</span><small style="color:#ffdf95">${curSlot >= 0 ? `首发 ${curSlot + 1} 号位` : '未上场'}</small></div>
      <div class="slot-picker">
        ${[0, 1, 2].map((i) => `<button type="button" class="slot-btn ${curSlot === i ? 'active' : ''}" data-slot="${i}">首发 ${i + 1}</button>`).join('')}
      </div>
    </section></div>`;

    Cards.paintPreview($('detailCanvas'), def, {
      peelStage,
      stars,
      modId: entry.modId,
      showAnomaly: true
    });
    $('ovClose').addEventListener('click', closeOverlay);

    $('overlay').querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        World.equipCardToHand(state, idx, cardId);
        SFX.clack(false, 0.45);
        toast(`「${info.title}」已设首发 ${idx + 1} 号位`, 1600);
        renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
      });
    });

    if ($('unequipModBtn')) {
      $('unequipModBtn').addEventListener('click', () => {
        entry.modId = null;
        World.saveState(state);
        SFX.clack(false, 0.35);
        toast('已卸下改卡', 1400);
        renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
      });
    }

    $('overlay').querySelectorAll('[data-toggle-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.toggleMod;
        const unlocked = btn.dataset.unlocked === '1';
        const m = World.getModById(mid);
        if (!unlocked) {
          SFX.telegraphWarn();
          toast(`战后三选一或赢下巷口雨地解锁「${m ? m.name : mid}」`, 2200);
          return;
        }
        if (entry.modId === mid) {
          entry.modId = null;
          World.saveState(state);
          SFX.clack(false, 0.35);
          toast(`已卸下「${m ? m.name : mid}」`, 1400);
        } else {
          World.applyModToCard(state, cardId, mid);
          SFX.clack(true, 0.45);
          const nextSt = getCardRealStats(cardId, entry);
          toast(`已装「${m ? m.name : mid}」· 力道 → ${nextSt.atk}`, 1800);
        }
        renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
      });
    });

    if (def.isFake && $('detailPeel') && !$('detailPeel').disabled) {
      $('detailPeel').addEventListener('click', () => openPeelShowcase(cardId));
    }
  }

  /* ==================== 一毛散卡筐（统一 addCardOrShard · 沈婆婆互动） ==================== */
  function openScatterBin() {
    ui.binCards = Packs.generateScatterBin(state.collection);
    ui.binSelected = -1;
    renderBinOverlay();
  }

  function renderBinOverlay() {
    const sel = ui.binCards[ui.binSelected];
    const title = !sel ? '点旧卡掂一掂重量' : sel.intuitionTitle;
    const desc = !sel
      ? '普通纸卡约 3g；超 11g 带暗金缝的就是伪标残卡。'
      : sel.intuitionHint;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>一毛散卡筐</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="bin-tray" id="binTray"></div>
      <div class="bin-note"><b>${escapeHtml(title)}</b><p>${escapeHtml(desc)}</p></div>
      <div class="btn-row">
        <button type="button" class="simple-btn sun" style="flex:1.4" id="binBuy" ${!sel ? 'disabled' : ''}>${sel?.isFake ? '1 毛捡漏淘走' : '1 毛买下'}</button>
        <button type="button" class="simple-btn" id="binRefresh">换一筐</button>
      </div>
    </section></div>`;

    const tray = $('binTray');
    ui.binCards.forEach((item, idx) => {
      if (item.bought) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bin-item' + (idx === ui.binSelected ? ' selected' : '');
      b.style.left = `${item.x}px`;
      b.style.top = `${item.y}px`;
      b.style.zIndex = String(item.zIndex || idx + 1);
      b.style.transform = `rotate(${item.rot}deg)${idx === ui.binSelected ? ' scale(1.12)' : ''}`;
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, item.card, { peelStage: 0, showAnomaly: true });
      b.appendChild(cv);
      b.addEventListener('click', () => {
        ui.binSelected = idx;
        if (item.isFake) { SFX.pulseFake(); SFX.vibrate([20, 50, 30]); }
        else SFX.clack(false, 0.35);
        renderBinOverlay();
      });
      tray.appendChild(b);
    });

    $('ovClose').addEventListener('click', closeOverlay);
    $('binRefresh').addEventListener('click', () => { SFX.clack(false, 0.4); openScatterBin(); });
    $('binBuy').addEventListener('click', () => {
      if (!sel) return;
      if (state.moneyMao < 1) {
        SFX.telegraphWarn();
        refreshAuntShenBar('broke', { shake: true });
        toast('零花钱不足 1 毛');
        return;
      }
      state.moneyMao -= 1;
      sel.bought = true;
      const shardRes = World.addCardOrShard(state, sel.cardId, 1);
      World.saveState(state);
      syncGlobalUI();

      const out = formatShardOutcome(shardRes, sel.card);
      if (out.isStarUp) {
        SFX.awaken();
        refreshAuntShenBar('star_up', { shake: true });
        toast(out.headline, 3200);
      } else if (sel.isFake) {
        SFX.pulseFake();
        refreshAuntShenBar('bin_fake', { shake: true });
        toast(`${out.headline} · 带卡出战攒满 60 共鸣可破壳 SR！`, 3000);
      } else {
        SFX.clack(false, 0.5);
        refreshAuntShenBar('bin_normal');
        toast(out.headline, 2000);
      }
      ui.binSelected = -1;
      renderBinOverlay();
    });
  }

  /* ==================== 全屏圣光亲手擦漆破壳仪式（严格校验 canPeelFake，严锁 SSR） ==================== */
  function openPeelShowcase(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return false;
    const def = Cards.CARD_MAP[cardId];
    if (!def || !def.isFake) return false;

    const peelCheck = World.canPeelFake(state, cardId);
    const fromSt = entry.peelStage || 0;
    const toSt = fromSt + 1;
    if (!peelCheck || !peelCheck.allowed || fromSt >= 2 || toSt >= 3) {
      SFX.telegraphWarn();
      toast(peelCheck?.reason || '当前破壳阶位尚未解封', 2800);
      return false;
    }

    $('overlay').innerHTML = `<div class="showcase">
      <div class="radiant"></div>
      <button type="button" class="dismiss" id="ovClose" style="top:16px;right:16px;z-index:5"><svg><use href="#close"></use></svg></button>
      <div class="peel-top">
        <small id="peelSub">${escapeHtml(def.stages[fromSt].tag)} · 手指在卡面来回搓拭</small>
        <h1 id="peelHead">抹去假漆涂层</h1>
      </div>
      <div class="peel-host"><canvas id="peelCanvas"></canvas></div>
      <div class="peel-bar"><i id="peelFill"></i></div>
      <p class="peel-msg" id="peelMsg">即将破壳：${def.stages[toSt].grade} · ${escapeHtml(def.stages[toSt].title)}</p>
      <div class="peel-actions">
        <button type="button" class="simple-btn" id="peelQuick">快速擦净</button>
        <button type="button" class="simple-btn sun hidden" id="peelEquipGo">装入首发</button>
      </div>
    </div>`;

    peelRitual = new Packs.PeelRitual($('peelCanvas'), {
      onLocked: (info) => {
        SFX.telegraphWarn();
        toast(info?.reason || '该阶位尚未解封', 2600);
      },
      onLockedAttempt: (info) => {
        toast(info?.reason || '该阶位尚未解封', 2400);
      },
      onMilestone: () => {
        const sub = $('peelSub');
        if (sub) sub.textContent = '暗金龟裂已现 · 马上破壳觉醒！';
      },
      onProgress: (prog, finished) => {
        const bar = $('peelFill');
        if (bar) bar.style.width = `${Math.round(prog * 100)}%`;
        if (finished) {
          const adv = World.advanceFakePeel(state, cardId, toSt);
          if (!adv || adv.blocked) {
            SFX.telegraphWarn();
            toast(adv?.reason || '破壳条件未满足', 2600);
            closeOverlay();
            return;
          }
          const st = def.stages[adv.peelStage];
          const newStats = getCardRealStats(cardId, entry);
          const nextHint = adv.peelStage === 1
            ? '二阶 UR 需称霸梧桐进青藤街区攒满共鸣'
            : '终极 SSR 真身静待「云端天外擂 · 国运之战」';
          $('peelHead').textContent = `${st.grade} · ${st.title}`;
          $('peelSub').textContent = `破壳成功 · 实战力道跃升至 ${newStats.atk}`;
          $('peelMsg').textContent = `${st.desc}（${nextHint}）`;
          $('peelQuick').classList.add('hidden');
          $('peelEquipGo').classList.remove('hidden');
          syncGlobalUI();
          renderHand();
          if (ui.view === 'album') renderAlbum();
        }
      }
    });

    requestAnimationFrame(() => {
      if (!peelRitual) return;
      const openRes = peelRitual.open(def, fromSt, toSt, { state, entry });
      if (openRes && openRes.locked) {
        closeOverlay();
      }
    });
    $('ovClose').addEventListener('click', closeOverlay);
    $('peelQuick').addEventListener('click', () => peelRitual && peelRitual.instantComplete());
    $('peelEquipGo').addEventListener('click', () => {
      if (!state.handIds.includes(cardId)) {
        World.equipCardToHand(state, 0, cardId);
      } else {
        state.activeSlot = state.handIds.indexOf(cardId);
      }
      World.saveState(state);
      closeOverlay();
      if (ui.view === 'battle') {
        renderHand();
      } else {
        switchView('map');
      }
      toast(`破壳卡「${Cards.displayInfo(def, entry.peelStage).title}」已上场！`);
    });
    return true;
  }

  /* ==================== 重新开档二次确认 ==================== */
  function openResetConfirmOverlay() {
    SFX.telegraphWarn();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>重新开档？</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">将清空全部卡牌、星级、改卡与进度，回到旧井盖开局。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">保留</button>
        <button type="button" class="simple-btn danger" id="confirmReset">清空重来</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('cancelReset').addEventListener('click', closeOverlay);
    $('confirmReset').addEventListener('click', () => {
      state = World.resetSave();
      ensureExtendedFields();
      ui.packIdx = 0;
      ui.shopMode = 'browse';
      ui.albumFilter = 'all';
      if (mapRenderer) {
        mapRenderer.setState(state);
        mapRenderer.setActZoom(1, { immediate: true });
      }
      syncZoomTabs('act1');
      closeOverlay();
      syncGlobalUI();
      toast('存档已清空！');
    });
  }

  function closeOverlay() {
    $('overlay').innerHTML = '';
    peelRitual = null;
    battle.cutsceneActive = false;
  }

  /* ==================== 主渲染循环与启动 ==================== */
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

  function bindAllEvents() {
    // Home events
    $('homeAudioBtn').addEventListener('click', toggleAudio);
    $('homeStartBtn').addEventListener('click', () => {
      SFX.clack(false, 0.45);
      World.saveState(state);
      if (mapRenderer) {
        const initAct = (state.act || 1) >= 2 ? 2 : 1;
        mapRenderer.setActZoom(initAct, { immediate: true });
        syncZoomTabs(initAct >= 2 ? 'world' : 'act1');
      }
      switchView('map');
    });
    $('homeResetBtn').addEventListener('click', openResetConfirmOverlay);

    // Map events
    $('mapRepBtn').addEventListener('click', openReputationOverlay);
    $('mapShopBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      ui.returnFromShop = 'map';
      switchView('shop');
    });
    $('mapAlbumBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('mapAudioBtn').addEventListener('click', toggleAudio);
    $('mapHomeBtn').addEventListener('click', () => {
      SFX.clack(false, 0.35);
      switchView('home');
    });
    $('mapBankPotBtn').addEventListener('click', () => {
      if (!state.pot || state.pot.mao <= 0) return;
      const res = bankPotAndGrantTickets();
      SFX.bankPot();
      syncGlobalUI();
      const extra = res.bonusPacks > 0 ? ` · 获赠包 ×${res.bonusPacks}！` : '！';
      toast(`落袋 ${formatMoney(res.bankedMao)}${extra}`, 2400);
    });
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.addEventListener('click', () => applyMapZoomMode(btn.dataset.zoom));
    });
    $('mapRumorBtn').addEventListener('click', () => {
      state.rumorIdx = (state.rumorIdx || 0) + 1;
      $('mapRumorText').textContent = getStreetChatterText();
      SFX.clack(false, 0.25);
    });
    $('mapQuickGoBtn').addEventListener('click', () => {
      const recId = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(recId);
      handleMapNodeClick(recId);
    });

    // Battle events
    $('battleRivalBtn').addEventListener('click', openBattleIntelOverlay);
    $('battleHelpBtn').addEventListener('click', openMoveGuideOverlay);
    $('battleIntelBtn').addEventListener('click', openBattleIntelOverlay);
    $('battleRetryBtn').addEventListener('click', () => {
      if (sim.simulating || battle.cutsceneActive) return;
      SFX.clack(true, 0.45);
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false });
      toast('1 秒重拍！', 1200);
    });
    $('battleExitBtn').addEventListener('click', openBattleExitConfirm);
    $('activeCardInfo').addEventListener('click', () => {
      if (battle.cutsceneActive) return;
      const st = getActiveStriker();
      if (st) openCardDetail(st.cardId);
    });

    $('boostBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.cutsceneActive || battle.qi < 2) return;
      battle.boostOn = !battle.boostOn;
      if (battle.boostOn) {
        SFX.perfectHit();
        toast('爆气蓄满！下一拍 ×1.65！', 1800);
      } else {
        SFX.clack(false, 0.35);
      }
      updateBattleHUD();
    });

    $('extendBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.cutsceneActive || battle.qi < 2) return;
      battle.qi = Math.max(0, battle.qi - 2);
      battle.boostOn = false;
      battle.shotsLeft += 1;
      const bestSlot = pickBestHandSlotForBoard();
      state.activeSlot = bestSlot;
      const bestDef = Cards.CARD_MAP[state.handIds[bestSlot]];
      const bestEntry = getEntry(state.handIds[bestSlot]);
      const bestTitle = bestDef ? Cards.displayInfo(bestDef, bestEntry?.peelStage || 0).title : '手牌';
      SFX.reveal(4);
      SFX.vibrate([16, 24, 16]);
      renderHand(bestSlot);
      updateBattleHUD();
      toast(`续拍 +1！切换「${bestTitle}」`, 2000);
    });

    // Shop events
    $('shopBackBtn').addEventListener('click', () => {
      if (packExp && (packExp.phase === 'tear' || packExp.phase === 'rub') && Array.isArray(packExp.cards)) {
        for (const it of packExp.cards) {
          if (it && it.card && !it._settled) {
            it._settled = true;
            it.shardResult = World.addCardOrShard(state, it.card.id, 1);
          }
        }
        World.saveState(state);
        syncGlobalUI();
      }
      SFX.clack(false, 0.35);
      if (ui.shopMode !== 'browse') {
        ui.shopMode = 'browse';
        renderShopView();
        return;
      }
      switchView(ui.returnFromShop || 'map');
    });

    $('auntShenBar').addEventListener('click', () => {
      SFX.clack(false, 0.3);
      refreshAuntShenBar('enter', { cycle: true, shake: true });
    });

    $('openBinBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      markShopIntroDoneIfNeeded();
      openScatterBin();
    });

    $('openModBoxBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      markShopIntroDoneIfNeeded();
      openModToolboxOverlay();
    });

    $('packActionBtn').addEventListener('click', () => {
      if (packExp && packExp.phase !== 'preview') {
        packExp.quickAction();
      }
    });

    $('packAgainBtn').addEventListener('click', () => {
      buyAndTearPackByIdx(ui.packIdx);
    });

    $('packReturnCounterBtn').addEventListener('click', () => {
      SFX.clack(false, 0.35);
      ui.shopMode = 'browse';
      refreshAuntShenBar('enter');
      renderShopView();
    });

    $('packPeelShortcut').addEventListener('click', () => {
      if (!ui.lastFoundFakeId) return;
      if (World.canPeelFake(state, ui.lastFoundFakeId).allowed) {
        openPeelShowcase(ui.lastFoundFakeId);
      } else {
        openCardDetail(ui.lastFoundFakeId);
      }
    });

    // Album events
    const leaveAlbum = () => {
      SFX.clack(false, 0.35);
      switchView(ui.returnFromAlbum || 'map');
    };
    $('albumBackBtn').addEventListener('click', leaveAlbum);
    $('albumGoBackBtn').addEventListener('click', leaveAlbum);
    $('albumShopBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      ui.returnFromShop = 'album';
      switchView('shop');
    });
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.clack(false, 0.28);
        setAlbumFilter(btn.dataset.filter);
      });
    });
  }

  async function boot() {
    state = World.loadState();
    ensureExtendedFields();

    resizeStage();
    await Cards.loadImages('../web/assets/');
    SFX.load('../web/assets/');

    sim = new Phys.TableSim($('field'), { onShotSettled: handleShotSettled });
    mapRenderer = new MapRendererCtor($('mapCanvas'), {
      initialAct: state.act || 1,
      state,
      mapSrc: 'assets/world-map.webp',
      rivalsSrc: '../web/assets/rivals.webp',
      onNodeClick: (id) => handleMapNodeClick(id),
      onLandmarkClick: (_id, lm) => openLandmarkOverlay(lm),
      onCameraChange: (cam) => {
        if (!cam) return;
        if (cam.targetZoom >= 1.38) syncZoomTabs('act1');
        else if (cam.targetZoom >= 1.12) syncZoomTabs('act2');
        else syncZoomTabs('world');
      }
    });

    packExp = new Packs.PackExperience($('packCanvas'), {
      onStateChange: onPackStateChange,
      onRequestBuy: () => buyAndTearPackByIdx(ui.packIdx),
      onCardRevealed: (item) => {
        if (item && item.card && !item._settled) {
          item._settled = true;
          item.shardResult = World.addCardOrShard(state, item.card.id, 1);
          World.saveState(state);
          syncGlobalUI();
          if (item.shardResult?.type === 'star_up') {
            SFX.awaken();
            SFX.vibrate([25, 45, 35]);
          }
        }
      },
      onComplete: (items, meta) => {
        if (Array.isArray(items)) {
          for (const it of items) {
            if (it && it.card && !it._settled) {
              it._settled = true;
              it.shardResult = World.addCardOrShard(state, it.card.id, 1);
            }
          }
          ui.lastPackCards = items.slice();
        }
        if (meta && typeof meta.nextPity === 'number') {
          state.pityCount = meta.nextPity;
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

    // 暴露调试与自动化验收挂钩
    window.V4App = {
      version: VERSION,
      getState: () => state,
      getBattle: () => battle,
      getSim: () => sim,
      getMap: () => mapRenderer,
      switchView,
      setAlbumFilter,
      playComicScene,
      openCrownOverlay,
      openRankUpOverlay,
      openDispatchOverlay,
      openChapterInterludeOverlay,
      checkMapStoryIntercepts,
      openPreBattleOverlay,
      startBattle,
      setBattleTutorialStep,
      spawnCrowdCheer,
      openMoveGuideOverlay,
      openModToolboxOverlay,
      openWinPotOverlay,
      openDraftOverlay,
      openLossOverlay,
      openCardDetail,
      openPeelShowcase,
      openScatterBin,
      openBattleIntelOverlay
    };

    switchView('home');
    startLoop();
  }

  boot();
})();
