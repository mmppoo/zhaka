/* 《这卡我炸定了》· 梧桐巷。串联对战、收集、约战和街区故事。 */
(function () {
  'use strict';

  const VERSION = '5.1.0';
  const SFX = window.V4SFX;
  const Cine = window.V4Cine;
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
  let booted = false;
  let lastVictoryReport = null;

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

  // 单局战斗实时运行态（含 v5.0 全维度成绩感指标与单卡贡献追踪）
  const battle = {
    nodeId: 'lid',
    isRisky: false,
    config: null,
    shotsMax: 5,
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
    interrupted: 0,
    maxShotDmg: 0,
    sweetHits: 0,
    maxSingleFlip: 0,
    synergyCount: 0,
    cardContributions: {},
    bonusMao: 0,
    tutorialStep: 0, // 0=关闭 | 1=瞄准翘边 | 2=巧劲
    cutsceneActive: false,
    ended: false
  };

  function packGrade(pack) { return pack.jackpotGrades.join(' / '); }

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatMoney(mao) {
    return World.formatMoney(mao);
  }

  function rivalPortraitUrl(idx) {
    if (Story && typeof Story.getRivalPortrait === 'function') {
      return Story.getRivalPortrait(idx);
    }
    if (World && typeof World.getRivalPortrait === 'function') {
      return World.getRivalPortrait(idx);
    }
    const n = Number(idx);
    const safe = Number.isFinite(n) ? Math.max(0, Math.min(8, Math.floor(n))) : 0;
    return `assets/rivals/r${safe}.webp`;
  }

  function renderPortraitHtml(idx, extraCls = '', imgStyle = '') {
    const src = rivalPortraitUrl(idx);
    return `<span class="portrait ${extraCls}"><img src="${escapeHtml(src)}" alt=""${imgStyle ? ` style="${imgStyle}"` : ''}></span>`;
  }

  function renderRelicIconHtml(relic, sizePx = 30) {
    const rid = relic?.id || 'old_magnet';
    const col = relic?.color || '#FFD43B';
    const fs = Math.max(14, Math.round(sizePx * 0.56));
    return `<span class="relic-svg-badge" style="--relic-c:${escapeHtml(col)};width:${sizePx}px;height:${sizePx}px;font-size:${fs}px"><svg><use href="#relic-${escapeHtml(rid)}"></use></svg></span>`;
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
          ? `新收录残卡「${cardDef.fakeName || title}」`
          : `新收录「${title}」`
      };
    }
    if (res.type === 'star_up') {
      const pct = formatGainPct(res.oldAtk, res.newAtk);
      return {
        type: 'star_up',
        isStarUp: true,
        tag: `升至 ${res.newStars}级!`,
        headline: `升至 ${res.newStars}级！力道 ${res.oldAtk} → ${res.newAtk} (+${pct}%)`
      };
    }
    if (res.maxed) {
      return {
        type: 'maxed',
        isStarUp: false,
        tag: `已满级 退${formatMoney(res.refundMao)}`,
        headline: `「${title}」已满 3级，退还 ${formatMoney(res.refundMao)}`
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
      if (!entry.scars || typeof entry.scars !== 'object') {
        entry.scars = { bossKills: [], totalFlips: 0, bestDmg: 0 };
      }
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
      scars: entry.scars || null,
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
      btn.setAttribute('aria-label', on ? '声音设置' : '声音设置，已静音');
    }
  }

  function openSoundSettings() {
    SFX.tap();
    const current = SFX.settings();
    $('overlay').innerHTML = `<div class="layer"><section class="panel sound-options">
      <h1>声音和振动</h1>
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <label for="fxLevel">音效音量 <b id="fxReadout">${current.volume}%</b></label>
      <input id="fxLevel" type="range" min="0" max="100" value="${current.volume}">
      <div class="sound-row"><button id="muteAudio"></button><button id="togglePulse"></button></div>
      <button class="simple-btn sun wide" id="soundTest">试听拍卡声</button>
    </section></div>`;
    const refresh = () => {
      const prefs = SFX.settings();
      $('fxReadout').textContent = prefs.volume + '%';
      $('fxLevel').value = prefs.volume;
      $('muteAudio').textContent = SFX.isEnabled() ? '音效已开' : '已静音';
      $('muteAudio').setAttribute('aria-pressed', String(SFX.isEnabled()));
      $('togglePulse').textContent = prefs.tactile ? '振动已开' : '振动已关';
      $('togglePulse').setAttribute('aria-pressed', String(prefs.tactile));
      $('soundTest').disabled = !SFX.isEnabled();
      syncAudioButtons();
    };
    const save = () => {
      state.sound = SFX.settings();
      World.saveState(state);
    };
    $('fxLevel').oninput = e => { SFX.setLevel(Number(e.target.value)); refresh(); };
    $('fxLevel').onchange = () => { save(); SFX.choose(); };
    $('muteAudio').onclick = () => { SFX.setEnabled(!SFX.isEnabled()); refresh(); save(); SFX.tap(); };
    $('togglePulse').onclick = () => { SFX.setTactile(!SFX.settings().tactile); refresh(); save(); SFX.vibrate(24); };
    $('soundTest').onclick = () => { SFX.slap('cup'); SFX.flip(1); };
    $('ovClose').onclick = () => { save(); closeOverlay(); SFX.tap(); };
    refresh();
  }

  /* ==================== 全局 HUD 与 P5 刀锋斜扫切屏 ==================== */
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

    const prog = hasPlayProgress();
    $('homeStartText').textContent = state.pendingPrize ? '继续领奖' : state.pendingPack ? '继续拆包' : prog ? '继续游戏' : '去井盖拍卡';
    $('homeSubLabel').textContent = state.pendingPrize ? '上场赢的奖励还在等你' : state.pendingPack ? '上次没拆完的卡包还在柜台上' : prog
      ? World.ACTS[state.act || 1].name + '　' + state.clearedNodes.length + ' 场胜利'
      : '放学了，阿满在楼下等你';
    $('homeResetBtn').classList.toggle('hidden', !prog || !!state.pendingPrize || !!state.pendingPack);

    // 2. 地图江湖名牌（点开查看 3×3 战利品黑墙）
    $('mapRepTitle').textContent = rep.title;
    $('mapRepBadge').textContent = '我的战绩 ›';
    $('mapActPill').textContent = World.ACTS[state.act || 1].name;
    $('mapRepBarFill').style.width = `${rep.progressPct || 0}%`;
    $('mapWallet').textContent = moneyStr;
    $('mapCrowdCount').textContent = `${crowd}人围观`;
    $('mapPackPtsTag').textContent = state.freePacks > 0
      ? `赠包 ${state.freePacks} 个`
      : `积分 ${state.packPts || 0}/100`;

    // 底栏红点
    const shopBadge = $('mapShopBadge');
    const packHint = state.freePacks;
    shopBadge.textContent = '赠 ' + packHint;
    shopBadge.classList.toggle('hidden', packHint <= 0);
    shopBadge.classList.toggle('red', state.freePacks > 0);

    const fakeBadge = $('mapFakeBadge');
    if (readyFakes.length > 0) {
      fakeBadge.textContent = '破壳!';
      fakeBadge.classList.remove('hidden');
    } else {
      fakeBadge.classList.add('hidden');
    }

    // 连胜奖金条
    const hasPot = state.pot && state.pot.mao > 0;
    $('mapPotBar').classList.toggle('hidden', !hasPot);
    if (hasPot) {
      $('mapPotMult').textContent = `×${state.pot.mult.toFixed(1)}`;
      $('mapPotMoney').textContent = `待领 ${formatMoney(state.pot.mao)}`;
      $('mapPotMeta').textContent = `${state.pot.streak} 连胜 · 可随时领取`;
    }

    // 1 行动态院口热议
    $('mapRumorText').textContent = getStreetChatterText();
    const tier = Story?.getChatterTier ? Story.getChatterTier(state) : 0;
    const dot = $('mapRumorDot');
    if (dot) dot.className = `rumor-dot tier-${tier}`;

    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode?.kid ? `找${recNode.kid}拍卡` : '去拍卡';

    // 3. 小卖部计数与铁皮改卡盒徽标
    $('shopWallet').textContent = moneyStr;
    $('shopFreePill').classList.toggle('hidden', state.freePacks <= 0);
    $('shopFreeNum').textContent = `×${state.freePacks}`;
    $('shopPtsNum').textContent = `${state.packPts || 0}/100`;
    $('shopPtsPill').classList.toggle('hidden', state.freePacks > 0);
    const modCount = (state.unlockedMods || []).length;
    $('shopModBadge').textContent = `${modCount} 件可用`;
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

  function applyViewSwitch(v, opts = {}) {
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
            toast('青藤街区开放了', 3200);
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
      ui.lastPackCards = [];
      refreshAuntShenBar('enter');
      if (state.pendingPack) {
        resumePack();
      } else {
        ui.shopMode = 'browse';
        renderShopView();
        packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount || 0 });
      }
    } else if (v === 'album') {
      $('albumGoBackText').textContent = ui.returnFromAlbum === 'battle' ? '回井盖' : '回地图';
      renderAlbum();
    }
  }

  // ① 点击切屏统一经 V4Cine.slashTransition 刀锋斜扫（首屏初始化或显式 immediate 直切不扫）
  function switchView(v, opts = {}) {
    if (!booted || opts.immediate || opts.noSlash || v === ui.view || !Cine || typeof Cine.slashTransition !== 'function') {
      applyViewSwitch(v, opts);
      return;
    }
    Cine.slashTransition(() => {
      applyViewSwitch(v, opts);
    });
  }

  /* ==================== 幕间 P5 单色独白 & ③「预告信 / Calling Card」战书飞旋拍桌 ==================== */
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

    if (state.stats.totalWins > 0) return false;
    const pendingDispatch = World.getPendingDispatch(state);
    if (pendingDispatch) {
      openDispatchOverlay(pendingDispatch);
      return true;
    }
    return false;
  }

  function openChapterInterludeOverlay(chapter, onDone) {
    if (!chapter || chapter.id === 'ch_prologue') {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const full = Story?.getChapterInterlude ? Story.getChapterInterlude(chapter.id) : chapter;
    const ch = full || chapter;

    SFX.mapZoom();
    const linesHtml = (ch.lines || []).map((ln) => `<p>${escapeHtml(ln)}</p>`).join('');

    $('overlay').innerHTML = `<div class="chapter-showcase" id="chapterShowcase">
      <div class="chapter-top">
        <span class="chapter-badge">${escapeHtml(ch.badge || '幕间独白')}</span>
        <button type="button" class="comic-skip" id="chapterSkipBtn">跳过</button>
      </div>
      <div class="chapter-head">
        <h1>${escapeHtml(ch.title || '', 0)}</h1>
        ${ch.subtitle ? `<small>${escapeHtml(ch.subtitle)}</small>` : ''}
      </div>
      ${linesHtml ? `<div class="chapter-lines">${linesHtml}</div>` : ''}
      <button type="button" class="simple-btn sun wide" id="chapterNextBtn">翻页继续</button>
    </div>`;

    const finish = () => {
      World.markChapterSeen(state, ch.id);
      SFX.tap();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    };

    $('chapterSkipBtn').addEventListener('click', finish);
    $('chapterNextBtn').addEventListener('click', finish);
  }

  function sceneArt(nodeId) {
    const node = World.NODE_MAP[nodeId];
    if (nodeId === 'lid') return '<div class="summer-scene" role="img" aria-label="阿满拿着冰棍蹲在旧井盖边"></div>';
    const column = (node.avatarIdx - 1) % 4;
    return `<div class="summer-scene friends-print act-${node.act}" style="--person:${column}"
      role="img" aria-label="${escapeHtml(node.kid + '在' + node.name)}"></div>`;
  }

  function openDispatchOverlay(dispatch) {
    if (!dispatch) return;
    const first = dispatch.nodeId === 'lid';
    $('overlay').innerHTML = `<div class="dispatch-layer ${first ? 'first-summer' : ''}" id="dispatchLayer">
      ${sceneArt(dispatch.nodeId)}
      <section class="dispatch-paper" id="dispatchPaperCard">
        <div class="paper-place">${escapeHtml(dispatch.place)}</div>
        <h2>${escapeHtml(dispatch.title)}</h2>
        <p>“${escapeHtml(dispatch.quote)}”</p>
        <button type="button" class="ticket-cta" id="dispatchAcceptBtn">${escapeHtml(dispatch.acceptText)} <svg><use href="#next"></use></svg></button>
        <button type="button" class="plain-action" id="dispatchLaterBtn">先看看地图</button>
      </section>
    </div>`;

    const cardEl = $('dispatchPaperCard');
    if (Cine && typeof Cine.callingCardSlam === 'function') {
      Cine.callingCardSlam(cardEl);
    } else {
      SFX.telegraphWarn();
    }

    $('dispatchAcceptBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      SFX.tap();
      closeOverlay();
      if (mapRenderer && dispatch.nodeId) mapRenderer.focusNode(dispatch.nodeId);
      if (dispatch.nodeId) {
        // 第一局从邀约直接进入教学，后续对手先显示难度和可替换的手牌。
        if (!first) { openPreBattleOverlay(dispatch.nodeId); return; }
        startBattle(dispatch.nodeId, false, { playIntro: true, playCutIn: true });
      }
    });

    $('dispatchLaterBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      SFX.tap();
      closeOverlay();
      if (mapRenderer && dispatch.nodeId) mapRenderer.focusNode(dispatch.nodeId);
      toast('点地图上的头像，随时都能开打。', 2200);
    });
  }

  // 对话由玩家翻页。选择只改变回应，不消耗拍数。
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

      const hasChoices = !!f.choices?.length && !f._choiceResolved;
      const total = frames.length + (frames.some(x => x.choices?.length && !x._choiceResolved) ? 2 : 0);
      const avatar = f.role === 'player' ? Story.HERO_PORTRAIT
        : f.role === 'aunt' ? Story.AUNT_PORTRAIT : rivalPortraitUrl(scene.avatarIdx);
      const choices = hasChoices
        ? `<div class="comic-choices">${f.choices.map((choice, i) =>
          `<button type="button" data-comic-choice="${i}" class="comic-choice-btn">
            ${escapeHtml(choice.label)}<svg><use href="#next"></use></svg></button>`).join('')}</div>`
        : '';
      const next = idx + 1 < total ? '继续' : battle.ended ? '挑奖励' : '开始拍卡';
      if (idx > 0) SFX.page();
      $('overlay').innerHTML = `<div class="comic-layer ${scene.nodeId === 'lid' ? 'first-summer' : ''}" id="comicLayer">
        ${sceneArt(scene.nodeId)}
        <div class="comic-meta-row">
          <span class="comic-place">${escapeHtml(scene.place)}</span>
          <button type="button" class="comic-skip" id="comicSkipBtn">跳过对话</button>
        </div>
        <div class="comic-box">
          <header><img src="${escapeHtml(avatar)}" alt=""><b>${escapeHtml(f.speaker)}</b>
          <small>${idx + 1} / ${total}</small></header>
          <p class="comic-text">${escapeHtml(f.text)}</p>
          ${choices || `<button type="button" class="comic-next">${next} <svg><use href="#next"></use></svg></button>`}
        </div>
      </div>`;

      $('comicSkipBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        SFX.tap();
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

  /* ==================== 里程碑加冕 & 晋升横幅（主线大里程碑与调试兼容保留） ==================== */
  function openCrownOverlay(crown, onDone) {
    if (!crown) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    SFX.awaken();
    SFX.vibrate([30, 55, 45]);
    const accent = crown.accent || '#E60012';

    $('overlay').innerHTML = `<div class="crown-showcase">
      <div class="radiant"></div>
      <section class="crown-card" style="--crown-c:${escapeHtml(accent)}">
        <div class="crown-icon-ring"><svg><use href="#crown"></use></svg></div>
        <div class="crown-ribbon">${escapeHtml(crown.badge || '里程碑加冕')}</div>
        <h1 class="crown-title">${escapeHtml(crown.title || '', 0)}</h1>
        <p class="crown-sub">${escapeHtml(crown.subtitle || '')}</p>
        ${crown.unlockNote ? `<div class="crown-unlock">${escapeHtml(crown.unlockNote)}</div>` : ''}
        <button type="button" class="simple-btn sun wide" id="crownAcceptBtn">收下威名!</button>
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
      <section class="crown-card" style="--crown-c:#E60012">
        <div class="crown-icon-ring"><svg><use href="#lid"></use></svg></div>
        <div class="crown-ribbon">RANK UP // ${escapeHtml(rankUp.badge || '声名鹊起')}</div>
        <div class="rankup-arrow-row">
          <span class="rankup-old">${escapeHtml(rankUp.fromTitle || '')}</span>
          <svg style="color:#FFD43B"><use href="#next"></use></svg>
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
    SFX.tap();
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
        toast('赢过篮球场的夏燃后，可以去青藤街区。');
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
      SFX.tap();
      ui.returnFromShop = 'map';
      switchView('shop');
      return;
    }

    if (!st.unlocked) {
      SFX.telegraphWarn();
      openLockedNodeOverlay(st);
      return;
    }

    const dispatch = World.getPendingDispatch(state);
    if (dispatch?.nodeId === nodeId) {
      openDispatchOverlay(dispatch);
      return;
    }
    SFX.tap();
    openPreBattleOverlay(nodeId);
  }

  function openLockedNodeOverlay(st) {
    const node = st.node;
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(node.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="pre-head">
        ${renderPortraitHtml(node.avatarIdx, '', 'filter:grayscale(90%) brightness(.68)')}
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)}</b>
          <small>${escapeHtml(node.kidTitle)}</small>
        </div>
      </div>
      <div class="intent-line"><svg><use href="#lock"></use></svg><span>${escapeHtml(st.lockReason)}</span></div>
      <button type="button" class="simple-btn sun wide" id="lockedGoRec">去下一场</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('lockedGoRec').addEventListener('click', () => {
      SFX.tap();
      closeOverlay();
      const rec = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(rec);
      openPreBattleOverlay(rec);
    });
  }

  function openLandmarkOverlay(lm) {
    SFX.tap();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(lm.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc" style="color:#FFD43B">${escapeHtml(lm.subtitle)}</p>
      <div class="pre-quote">${escapeHtml(lm.teaser)}</div>
      <div class="card-callout">${escapeHtml(lm.unlockHint)}</div>
      <button type="button" class="simple-btn sun wide" id="lmCloseBtn">记下了</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('lmCloseBtn').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
  }

  /* ==================== 五、P5「怪盗档案 · 3×3 手下败将战利品黑墙」（openReputationOverlay） ==================== */
  function openReputationOverlay() {
    SFX.tap();
    const rep = World.getReputationInfo(state.reputation);
    const crowd = World.getCrowdCount ? World.getCrowdCount(state) : (state.crowdCount || 0);
    const rec = World.getCareerRecords ? World.getCareerRecords(state) : {
      bestShotDmg: 0, bestSingleFlip: 0, bestStreak: 0, totalWins: 0, totalFlips: 0, totalSPlus: 0
    };
    const trophySum = World.getTrophySummary ? World.getTrophySummary(state) : {
      defeatedCount: 0, total: 9, sPlusCount: 0, wall: []
    };
    const wall = trophySum.wall || (World.getTrophyWall ? World.getTrophyWall(state) : []);

    const styleTags = ['cup', 'knuckle', 'slice', 'throw'].map((k) => {
      const unlocked = (state.unlockedStyles || []).includes(k);
      const meta = World.STYLE_META[k];
      return `<span class="tag-chip" style="--chip-c:${unlocked ? '#FFD43B' : '#585668'}">${meta.name}${unlocked ? '' : ' · 未学'}</span>`;
    }).join('');

    const relicsHtml = (state.relics || []).length
      ? state.relics.map((id) => {
          const r = World.getRelicById(id);
          if (!r) return '';
          return `<div class="syn-row">
            ${renderRelicIconHtml(r, 32)}
            <div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div>
          </div>`;
        }).join('')
      : `<p class="card-desc" style="margin:2px 0;text-align:left;color:#A9A6B2">获胜后，可以从三件奖励里挑一件法宝。</p>`;

    const trophyCellsHtml = wall.map((item) => {
      const sigCard = Cards.CARD_MAP[item.cardId];
      const sigName = sigCard ? sigCard.name : '招牌潮灵';
      if (item.defeated) {
        const gCls = trophyGradeCssClass(item.grade);
        return `<div class="trophy-cell">
          <div class="trophy-art-box">
            <span class="trophy-grade ${gCls}">${escapeHtml(item.grade || 'A')}</span>
            <img src="${escapeHtml(item.portrait || rivalPortraitUrl(item.avatarIdx))}" alt="${escapeHtml(item.rival)}">
            <span class="trophy-tape">已取胜</span>
          </div>
          <div class="trophy-foot">
            <b>${escapeHtml(item.rival)}</b>
            <small>${escapeHtml(sigName)}</small>
          </div>
        </div>`;
      }
      return `<div class="trophy-cell locked">
        <div class="trophy-art-box">
          <img src="${escapeHtml(item.portrait || rivalPortraitUrl(item.avatarIdx))}" alt="${escapeHtml(item.rival)}">
          <div class="trophy-chains">
            <svg><use href="#lock"></use></svg>
            <small>未取胜</small>
          </div>
        </div>
        <div class="trophy-foot">
          <b>${escapeHtml(item.rival)}</b>
          <small>${item.act >= 2 ? '青藤街区' : '梧桐老院子'}</small>
        </div>
      </div>`;
    }).join('');

    const sPlusTotal = Math.max(rec.totalSPlus || 0, trophySum.sPlusCount || 0);

    $('overlay').innerHTML = `<div class="p5-dossier-layer" id="dossierLayer">
      <header class="topbar dossier-topbar">
        <h1>我的战绩</h1>
        <button type="button" class="round mini" id="ovClose" aria-label="关闭档案"><svg><use href="#close"></use></svg></button>
      </header>
      <div class="p5-dossier-scroll scroll-area">
        <div class="dossier-hero-bar">
          <div class="dossier-hero-thumb">
            <img src="assets/v5-hero-victory.webp" alt="主角">
          </div>
          <div class="dossier-hero-meta">
            <div class="dossier-rank-title">${escapeHtml(rep.title, 0)}</div>
            <div class="dossier-heat-row">
              <span class="dossier-heat-pill">${escapeHtml(rep.badge || '初蹲井盖')}</span>
              <span class="dossier-heat-pill gold">围观 ${crowd} 人 · ${escapeHtml(rep.crowdLabel || '巷口围圈')}</span>
            </div>
            ${rep.next
              ? `<div class="res-track" style="margin:2px 0 0"><i style="width:${rep.progressPct}%"></i></div>
                 <div class="dossier-desc">距下阶「${escapeHtml(rep.next.title)}」进度 ${rep.progressPct}%</div>`
              : `<div class="dossier-desc">${escapeHtml(rep.desc || '已登青藤街区巅峰！')}</div>`}
          </div>
        </div>

        <div class="dossier-records-grid">
          <div class="dossier-rec-box"><b>${rec.bestShotDmg || 0}</b><small>最高伤害</small></div>
          <div class="dossier-rec-box"><b>${rec.bestStreak || 0}连</b><small>最高连胜</small></div>
          <div class="dossier-rec-box"><b>${rec.totalFlips || 0}</b><small>累计翻牌</small></div>
          <div class="dossier-rec-box"><b>${sPlusTotal}</b><small>S+ 次数</small></div>
        </div>

        <div class="trophy-wall-head">
          <b>挑战记录</b>
          <span>${trophySum.defeatedCount} / ${trophySum.total || 9} 已取胜</span>
        </div>
        <div class="trophy-wall-grid">${trophyCellsHtml}</div>

        <div class="intel-block" style="margin-top:4px">
          <h2>拍卡手法</h2>
          <div class="feature-row">${styleTags}</div>
        </div>
        <div class="intel-block">
          <h2>法宝 (${(state.relics || []).length}/${World.getRelicList().length})</h2>
          <div class="syn-list">${relicsHtml}</div>
        </div>
      </div>
    </div>`;

    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
  }

  /* ==================== 约战弹层（零裂缝独立对手单图 + 战痕手牌快选） ==================== */
  function formatShortIntentWarn(move) {
    if (!move) return '';
    return `${move.desc}。提前翻掉红框卡就能阻止。`;
  }

  function openPreBattleOverlay(nodeId, defaultRisky = false) {
    const node = World.NODE_MAP[nodeId];
    const st = World.getNodeStatus(state, nodeId);
    if (!node || !st) return;

    const preview = World.getBattlePreview(nodeId);
    const safeCfg = preview.safe;
    const riskyCfg = preview.risky;
    let pickRisky = !!defaultRisky;
    let swapSlot = -1;
    const route = (cfg, id, label) => `<button type="button" class="route-card" id="${id}">
        <b>${label}</b><span>${cfg.maxShots} 拍内翻 ${cfg.cardCount} 张</span>
        <strong>奖金 ${formatMoney(cfg.rewardMao)}</strong>
      </button>`;
    $('overlay').innerHTML = `<div class="layer"><section class="panel match-sheet">
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <div class="pre-head">
        ${renderPortraitHtml(node.avatarIdx)}
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)}</b>
          <small>${escapeHtml(node.name)}${st.bestGrade ? `　最佳 ${escapeHtml(st.bestGrade)}` : ''}</small>
        </div>
      </div>
      <div class="pre-quote">${escapeHtml(node.intro)}</div>
      ${safeCfg.enemyMove ? `<div class="intent-line"><svg><use href="#warn"></use></svg>
        <span>${escapeHtml(formatShortIntentWarn(safeCfg.enemyMove))}</span></div>` : ''}
      ${state.pot?.mao ? `<div class="intent-line">输了将失去未领的 ${formatMoney(state.pot.mao)} 和积分。</div>` : ''}
      <div class="route-grid">
        ${route(safeCfg, 'routeSafe', '常规')}
        ${route(riskyCfg, 'routeRisky', '加难')}
      </div>
      <div class="pre-hand-section">
        <div class="pre-hand-head"><span>上场的卡</span><small>点一张更换</small></div>
        <div class="pre-hand-grid" id="preHandCards"></div>
        <div class="pre-swap-drawer hidden" id="preSwapDrawer"></div>
      </div>
      <button type="button" class="simple-btn sun wide" id="preStartBtn">开始拍卡</button>
      ${node.canShop ? '<button type="button" class="simple-btn wide" id="preOpenShopBtn">去小卖部</button>' : ''}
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
          <button type="button" id="preSwapClose" style="color:#3CE8D5;font-size:11px">收起</button>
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
            <span class="pre-hand-star">${entry.stars || 1}级</span>
            ${mat.tag ? `<span style="font-size:9px;color:${mat.color}">${mat.tag}</span>` : ''}
          </div>
          <b>${stats.atk}</b>
          <small>${escapeHtml(info.title)}</small>
        `;
        opt.addEventListener('click', () => {
          World.equipCardToHand(state, swapSlot, entry.cardId);
          SFX.tap();
          swapSlot = -1;
          paintPreHand();
          paintSwapDrawer();
        });
        list.appendChild(opt);
      });
      $('preSwapClose').addEventListener('click', () => {
        SFX.tap();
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
          <b>${escapeHtml(cardTitle(cid))}</b><small>${sch.key}系 · 力道 ${stats.atk}</small>
        `;
        const cv = btn.querySelector('canvas');
        Cards.paintPreview(cv, def, {
          peelStage: entry.peelStage,
          stars: entry.stars || 1,
          modId: entry.modId,
          scars: entry.scars,
          showAnomaly: true
        });
        btn.addEventListener('click', () => {
          SFX.tap();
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
      $('routeSafe').setAttribute('aria-pressed', String(!pickRisky));
      $('routeRisky').setAttribute('aria-pressed', String(pickRisky));
      $('preStartBtn').textContent = pickRisky ? '开始加难场' : '开始常规场';

    };
    refreshRouteUI();

    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('routeSafe').addEventListener('click', () => {
      pickRisky = false;
      SFX.tap();
      refreshRouteUI();
    });
    $('routeRisky').addEventListener('click', () => {
      pickRisky = true;
      SFX.clack(true, 0.5);
      refreshRouteUI();
    });
    $('preStartBtn').addEventListener('click', () => {
      closeOverlay();
      // ② 点「蹲下开拍」立刻触发 P5 眼神斩 Cut-in，无缝落入井盖战前分镜与实拍
      startBattle(nodeId, pickRisky, { playIntro: true, playCutIn: true });
    });
    if (node.canShop && $('preOpenShopBtn')) {
      $('preOpenShopBtn').addEventListener('click', () => {
        SFX.tap();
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

      $('battleTutStepTag').textContent = s === 1 ? '教学 1/2' : '教学 2/2';
      $('battleTutText').textContent = s === 1
        ? '按住金圈，沿箭头往后拖，再松手。'
        : '把力度拉进绿色区域再松手，打出巧劲。';
      $('hintSpan').textContent = s === 1 ? '手指按下的位置，就是落掌点' : '想取消，就把手指拖回原处';
      if (banner) banner.classList.remove('hidden');
    } else {
      if (sim && typeof sim.setTutorialGuide === 'function') {
        sim.setTutorialGuide(null);
      }
      if (banner) banner.classList.add('hidden');
      $('hintSpan').textContent = Phys.STYLES[battle.style].tip;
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

    if (battle.tutorialStep || dragAim) return;
    const el = document.createElement('div');
    el.className = 'crowd-barrage';
    el.textContent = line;
    track.replaceChildren(el);
    setTimeout(() => el.remove(), 2200);
  }

  function openMoveGuideOverlay() {
    SFX.tap();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>拍卡怎么玩</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="guide-grid">
        <div class="guide-cell" style="--gc:#3CE8D5">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="46" y="18" width="44" height="24" fill="#23232E" stroke="#FAF6EE" stroke-width="2"/>
              <path d="M46 18 L58 9 L90 18 Z" fill="#FFD43B" stroke="#0B0B0F" stroke-width="2"/>
              <circle cx="26" cy="28" r="11" fill="none" stroke="#FFD43B" stroke-width="2.5" stroke-dasharray="4 3"/>
              <path d="M26 28 L49 20" stroke="#3CE8D5" stroke-width="3.5" stroke-linecap="square"/>
              <polygon points="52,19 42,16 45,25" fill="#3CE8D5" stroke="#0B0B0F" stroke-width="1.2"/>
            </svg>
          </div>
          <b>1. 瞄准翘边</b>
          <small>按在翘边外侧<br>向外拖，再松手</small>
        </div>

        <div class="guide-cell" style="--gc:#4AF0A8">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="10" y="23" width="90" height="14" fill="#16161D" stroke="#FAF6EE" stroke-width="2"/>
              <rect x="68" y="21" width="16" height="18" fill="#3CE8D5" stroke="#0B0B0F" stroke-width="2"/>
              <rect x="12" y="25" width="64" height="10" fill="#E60012"/>
              <rect x="74" y="14" width="5" height="32" fill="#FAF6EE" stroke="#0B0B0F" stroke-width="2"/>
            </svg>
          </div>
          <b>2. 巧劲</b>
          <small>力度进绿区时松手<br>比拉满更有力</small>
        </div>

        <div class="guide-cell" style="--gc:#E60012">
          <div class="guide-svg-box">
            <svg viewBox="0 0 110 56" aria-hidden="true">
              <rect x="36" y="12" width="38" height="32" fill="#2A080C" stroke="#E60012" stroke-width="2.8"/>
              <polygon points="55,15 67,27 55,39 43,27" fill="#E60012" stroke="#FAF6EE" stroke-width="1.8"/>
              <text x="55" y="32" text-anchor="middle" fill="#FFD43B" font-size="16" font-weight="900">!</text>
              <path d="M22 44 L88 12" stroke="#FFD43B" stroke-width="3.2" stroke-linecap="square"/>
            </svg>
          </div>
          <b>3. 先翻红框</b>
          <small>倒计时结束前翻掉<br>能打断对手出招</small>
        </div>

        <div class="guide-cell" style="--gc:#FFD43B">
          <div class="guide-svg-box" style="padding:3px">
            <div class="guide-school-pills">
              <span class="guide-sp" style="--sp-c:#3CE8D5">风 · 翘边</span>
              <span class="guide-sp" style="--sp-c:#FF5533">火 · 油渍</span>
              <span class="guide-sp" style="--sp-c:#B87CFF">雷 · 积水</span>
              <span class="guide-sp" style="--sp-c:#FFB830">铁 · 厚卡</span>
            </div>
          </div>
          <b>4. 按场地换卡</b>
          <small>点下方手牌切换<br>例如火能点燃油渍</small>
        </div>
      </div>
      <button type="button" class="simple-btn sun wide" id="guideGotItBtn">继续拍卡</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('guideGotItBtn').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
  }

  /* ==================== 井盖 2.5D 战斗核心循环 + ② P5 眼神斩 Cut-in ==================== */
  function startBattle(nodeId, isRisky = false, opts = {}) {
    const cfg = World.buildBattleConfig(nodeId, isRisky);
    battle.nodeId = nodeId;
    battle.isRisky = !!isRisky;
    battle.config = cfg;
    battle.shotsMax = cfg.maxShots;
    battle.shotsUsed = 0;
    battle.shotsLeft = cfg.maxShots;
    battle.combo = 0;
    battle.qi = 0;
    battle.boostOn = false;
    battle.comebackTriggered = false;
    battle.prevSchool = null;
    battle.flipsTotal = 0;
    battle.interruptsTotal = 0;
    battle.interrupted = 0;
    battle.maxShotDmg = 0;
    battle.sweetHits = 0;
    battle.maxSingleFlip = 0;
    battle.synergyCount = 0;
    battle.cardContributions = {};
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
    const avatarImg = $('kidAvatarImg');
    if (avatarImg) avatarImg.src = rivalPortraitUrl(cfg.avatarIdx);
    $('kidBubble').textContent = cfg.intro;
    $('hintSpan').textContent = Phys.STYLES[battle.style].tip;

    // 立即在底层就位战斗视图，与 Cut-in 无缝衔接
    switchView('battle', { immediate: true });
    renderStyleTabs();
    renderHand();
    updateBattleHUD();

    const activateTutorialIfNeeded = () => {
      if (battle.nodeId === 'lid' && !battle.ended && World.isTutorialNeeded && World.isTutorialNeeded(state)) {
        setBattleTutorialStep(1);
      }
    };

    const enterPreSceneOrPlay = () => {
      if (battle.ended) return;
      const playIntro = opts.playIntro !== false;
      if (playIntro && Story && typeof Story.getPreScene === 'function') {
        const preScene = Story.getPreScene(nodeId, state);
        if (preScene && preScene.frames && preScene.frames.length) {
          playComicScene(preScene, activateTutorialIfNeeded);
          return;
        }
      }
      activateTutorialIfNeeded();
    };

    const playCutIn = opts.playCutIn !== false;
    if (playCutIn && Cine && typeof Cine.battleCutIn === 'function') {
      battle.cutsceneActive = true;
      Cine.battleCutIn({
        rivalName: cfg.kid,
        rivalTag: cfg.isRisky ? '加难挑战' : cfg.isBoss ? '擂主挑战' : cfg.place,
        rivalImg: rivalPortraitUrl(cfg.avatarIdx),
        slogan: cfg.maxShots + ' 拍内翻完所有卡'
      }).then(() => {
        battle.cutsceneActive = false;
        enterPreSceneOrPlay();
      });
      return;
    }

    enterPreSceneOrPlay();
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
        SFX.tap();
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
      const artWrap = document.createElement('div');
      artWrap.className = 'hand-card-art';
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, {
        peelStage: entry.peelStage,
        stars: entry.stars || 1,
        modId: entry.modId,
        scars: entry.scars,
        showAnomaly: true
      });
      artWrap.appendChild(cv);

      if (mat.tag) {
        const mc = document.createElement('span');
        mc.className = 'hand-mat-corner';
        mc.style.setProperty('--mat-c', mat.color);
        mc.textContent = mat.tag;
        artWrap.appendChild(mc);
      }
      btn.appendChild(artWrap);

      const pill = document.createElement('div');
      pill.className = 'hand-stat-pill';
      pill.innerHTML = `<em>${entry.stars || 1}级</em><b>${stats.atk}</b>`;
      btn.appendChild(pill);

      btn.addEventListener('click', () => {
        if (sim.simulating || dragAim || battle.ended) return;
        state.activeSlot = idx;
        SFX.choose();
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
    $('activeStarTag').textContent = `${st.stars || 1}级`;
    $('activeAtkTag').textContent = `力道 ${stats.atk}`;

    const matChip = $('activeMatTag');
    if (mat.tag) {
      matChip.textContent = mat.tag;
      matChip.style.setProperty('--mat-c', mat.color);
      matChip.classList.remove('hidden');
    } else {
      matChip.classList.add('hidden');
    }

    $('activePerk').textContent = '卡牌详情';

    const modObj = World.getModById(st.modId);
    const modChip = $('activeModChip');
    if (modObj) {
      modChip.textContent = modObj.short || modObj.name;
      modChip.style.setProperty('--mod-c', modObj.color || '#3CE8D5');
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
      $('battlePotNum').textContent = `待领 ${formatMoney(state.pot.mao)}`;
    } else {
      potBox.classList.remove('has-pot');
      $('battlePotNum').textContent = formatMoney(state.moneyMao);
    }

    const comeback = isComebackActive();
    const shotsBox = $('shotsBox');
    shotsBox.classList.toggle('comeback', comeback);
    $('shotsPrefix').textContent = '剩';

    const comboPill = $('comboPill');
    if (battle.combo >= 1) {
      const mult = [1.0, 1.3, 1.75, 2.3, 3.0, 4.0][Math.min(5, battle.combo)];
      comboPill.textContent = `连击 ×${mult.toFixed(mult % 1 === 0 ? 0 : mult === 1.75 ? 2 : 1)}`;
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
    boostBtn.querySelector('small').textContent = battle.boostOn ? '已准备' : '×1.65';

    extendBtn.disabled = !canSpend;
    extendBtn.classList.toggle('ready', canSpend);
  }

  function triggerComebackIfNeeded() {
    if (!battle.comebackTriggered && isComebackActive()) {
      battle.comebackTriggered = true;
      battle.qi = 3;
      SFX.reveal(4);
      SFX.vibrate([22, 30, 26]);
      $('kidBubble').textContent = '最后一拍，可以加力或多拍一次。';
      spawnCrowdCheer('comeback', { rival: battle.config.kid, nodeId: battle.nodeId });
      toast('气势已满，绿色力度区变宽了', 2400);
      updateBattleHUD();
    }
  }

  function setGaugeVisible(on) {
    if (!on) {
      $('aimGauge').classList.remove('is-sweet');
      $('hintSpan').textContent = battle.tutorialStep === 1 ? '手指按下的位置，就是落掌点'
        : battle.tutorialStep === 2 ? '想取消，就把手指拖回原处' : Phys.STYLES[battle.style].tip;
    }
    $('hintSpan').classList.toggle('hidden', on);
    $('aimGauge').classList.toggle('hidden', !on);
    $('view-battle').classList.toggle('aiming', on);
  }

  function bindTableInput() {
    const cv = $('field');

    cv.addEventListener('pointerdown', (e) => {
      if (dragAim || !e.isPrimary || e.button !== 0 || ui.view !== 'battle' || sim.simulating || battle.ended || battle.cutsceneActive || Cine?.isBusy?.()) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      const pt = sim.screenToTable(e.clientX, e.clientY);
      dragAim = { anchor: pt, pull: pt, pointerId: e.pointerId };
      sim.preview = Phys.evaluateShot(sim, { ...dragAim, style: battle.style }, getActiveStriker(), getShotOpts());
    });

    cv.addEventListener('pointermove', (e) => {
      if (!dragAim || e.pointerId !== dragAim.pointerId || sim.simulating || battle.ended || battle.cutsceneActive) return;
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
      if (pv.sweet && !$('aimGauge').classList.contains('is-sweet')) SFX.clack(false, .36);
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
        $('gaugeRight').textContent = `预计翻 ${totalFlips} 张`;
      } else if (totalDmg > 0) {
        $('gaugeRight').textContent = `伤害 ${totalDmg}`;
      } else {
        $('gaugeRight').textContent = '未命中';
      }
    });

    const release = (e) => {
      if (!dragAim || e.pointerId !== dragAim.pointerId) return;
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
    cv.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== dragAim?.pointerId) return;
      dragAim = null;
      sim.preview = null;
      setGaugeVisible(false);
    });
  }

  function handleShotSettled(stats) {
    if (battle.ended || !battle.config) return;
    const cfg = battle.config;
    const kid = cfg.kid;
    const synIds = Array.isArray(stats.synergyIds) ? stats.synergyIds : [];
    const shotFlips = Math.max(0, Math.round(Number(stats.flippedCount) || 0));
    const shotDmg = Math.max(0, Math.round(Number(stats.totalDamage) || 0));

    // v5.0 精准追踪单局战绩与每张出战卡贡献（供评级/破纪录/战痕结算）
    battle.flipsTotal += shotFlips;
    if (shotDmg > battle.maxShotDmg) battle.maxShotDmg = shotDmg;
    if (shotFlips > battle.maxSingleFlip) battle.maxSingleFlip = shotFlips;
    if (stats.sweet) battle.sweetHits += 1;
    if (synIds.length > 0) battle.synergyCount += synIds.length;
    if (stats.interruptedIntent) {
      battle.interruptsTotal += 1;
      battle.interrupted += 1;
      battle.bonusMao += 2;
    }

    const usedCardId = stats.usedCard?.cardId || stats.usedCard?.def?.id || getActiveStriker()?.cardId;
    if (usedCardId) {
      if (!battle.cardContributions[usedCardId]) {
        battle.cardContributions[usedCardId] = { flips: 0, bestDmg: 0, totalDmg: 0, shots: 0 };
      }
      const cc = battle.cardContributions[usedCardId];
      cc.shots += 1;
      cc.flips += shotFlips;
      cc.totalDmg += shotDmg;
      if (shotDmg > cc.bestDmg) cc.bestDmg = shotDmg;
    }

    const left = getRemainTargets().length;

    // 井盖围观高燃斜切弹幕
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
    } else if (shotFlips >= 2) {
      spawnCrowdCheer('multi_flip', { flips: shotFlips, rival: kid, nodeId: battle.nodeId });
    } else if (stats.sweet) {
      spawnCrowdCheer('sweet', { rival: kid, nodeId: battle.nodeId });
    } else if (stats.triggeredMyth) {
      spawnCrowdCheer('myth', { rival: kid, nodeId: battle.nodeId });
    }

    // 实操教程 2 步自动流转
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

    // 1. 清盘胜利 → ④ ALL-OUT FLIP 炸穿定格 → 战后短平快打脸分镜 → ⑤ 1 屏 P5 动感成绩结算剧场
    if (left === 0) {
      battle.ended = true;
      setBattleTutorialStep(0);
      updateBattleHUD();
      const activeId = getActiveStriker().cardId;
      const shotsUsedFinal = Math.max(1, battle.shotsUsed);
      const shotsLeftFinal = Math.max(0, battle.shotsLeft);

      const winInfo = World.recordBattleWin(state, battle.nodeId, {
        risky: battle.isRisky,
        flips: battle.flipsTotal,
        interrupts: battle.interruptsTotal,
        interrupted: battle.interrupted,
        shotsUsed: shotsUsedFinal,
        shotsLeft: shotsLeftFinal,
        shotsMax: battle.shotsMax || cfg.maxShots,
        sweetHits: battle.sweetHits,
        maxSingleFlip: battle.maxSingleFlip,
        maxShotDmg: battle.maxShotDmg,
        synergyCount: battle.synergyCount,
        activeCardId: activeId,
        cardContributions: battle.cardContributions,
        addToPot: false
      });

      const potRes = World.addWinToPot(
        state,
        cfg.rewardMao + battle.bonusMao,
        cfg.rewardPackPts
      );
      syncGlobalUI();

      const battleStats = {
        shotsUsed: shotsUsedFinal,
        shotsLeft: shotsLeftFinal,
        shotsMax: battle.shotsMax || cfg.maxShots,
        sweetHits: battle.sweetHits,
        maxSingleFlip: battle.maxSingleFlip,
        maxShotDmg: battle.maxShotDmg,
        synergyCount: battle.synergyCount,
        interrupted: battle.interrupted,
        flipsTotal: battle.flipsTotal,
        bonusMao: battle.bonusMao
      };

      const postSceneRaw = Story?.getPostScene
        ? Story.getPostScene(battle.nodeId, state, {
            risky: battle.isRisky,
            firstClear: winInfo.isFirstClear,
            shotsUsed: shotsUsedFinal,
            flips: battle.flipsTotal,
            grade: winInfo.gradeInfo?.grade,
            maxSingleFlip: battle.maxSingleFlip,
            maxShotDmg: battle.maxShotDmg,
            newRecords: winInfo.newRecords
          })
        : null;

      const postScene = winInfo.isFirstClear ? postSceneRaw : null;

      lastVictoryReport = {
        nodeId: battle.nodeId,
        cfg,
        winInfo,
        potRes,
        battleStats,
        postScene
      };

      preparePrize(cfg, winInfo, potRes, battleStats);
      const proceedToVictory = () => openVictoryOverlay(cfg, winInfo, potRes, battleStats);
      const afterAllOut = () => {
        if (postScene && postScene.frames && postScene.frames.length) {
          playComicScene(postScene, proceedToVictory);
        } else {
          proceedToVictory();
        }
      };

      if (Cine && typeof Cine.allOutFinish === 'function') {
        Cine.allOutFinish({
          title: '全翻了！',
          sub: cfg.kid + '的' + battle.flipsTotal + '张卡'
        }).then(afterAllOut);
      } else {
        SFX.awaken();
        afterAllOut();
      }
      return;
    }

    // 2. 连招与气势
    if (shotFlips > 0) {
      battle.combo = Math.min(5, battle.combo + (shotFlips >= 3 ? 2 : 1));
    } else if (!stats.interruptedIntent && (!stats.synergiesTriggered || !stats.synergiesTriggered.length)) {
      battle.combo = 0;
    }

    let qiGain = 0;
    if (shotFlips >= 2) qiGain += 2;
    else if (shotFlips === 1) qiGain += 1;
    if (stats.interruptedIntent) qiGain += 1;
    if (stats.sweet) qiGain += 1;
    if (qiGain === 0 && (stats.priedCount > 0 || shotDmg >= 30)) qiGain = 1;
    battle.qi = Math.min(3, battle.qi + qiGain);

    // 3. 对手阵眼倒计时
    const intentRes = sim.advanceEnemyIntent();
    const firedEv = intentRes.events.find((e) => e.fired);

    // 只留一句和这一拍有关的提示。拍数和剩余卡数由顶部计数器显示。
    const note = firedEv ? `${firedEv.name}，下一次先翻红框卡。`
      : stats.interruptedIntent ? '成功阻止对手出招，奖金多 2 毛。'
      : synIds.includes('oil_fire') ? '油渍被点燃，旁边的卡也会动。'
      : synIds.includes('water_volt') ? '电流传过去了，湿卡的边翘了起来。'
      : stats.relayTriggered || synIds.includes('iron_impact') ? '撞开了！看看后排还有哪张能碰到。'
      : stats.triggeredMyth ? '你看到了吗？刚才卡上有个影子。'
      : synIds.includes('gap_cup') ? '风钻进去了，再找一条翘边。'
      : stats.sweet ? '巧劲！就照这个力度拍。'
      : shotFlips >= 2 ? `一掌翻了 ${shotFlips} 张。`
      : stats.priedCount > 0 ? '边角撬起来了，换拱掌试试。'
      : shotFlips === 0 ? '试着拍在翘起的卡边外面。'
      : '翻过来了，再来！';
    $('kidBubble').textContent = note;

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

  // 先看三项各自的用途，再决定给哪张卡。预览只用计算副本，不写存档。
  function cardTitle(id) {
    return Cards.displayInfo(Cards.CARD_MAP[id], getEntry(id)?.peelStage || 0).title;
  }

  function skillTip(def) {
    const school = Cards.normalizeSchool(def.school);
    if (def.id === 'r_horse') return '斜切时滑得更远，适合撞开一排卡。';
    if (def.id === 'n_bear') return '用扣角撬起厚卡，再从翘边拍进去。';
    if (def.id === 'sp_fan') return '蓄力条的绿色区域更宽，更容易打出巧劲。';
    return {
      wind: '用拱掌拍在翘边外侧，风更容易掀翻卡。',
      fire: '拍中油迹会爆开，能把旁边的卡一起掀起。',
      volt: '拍进水洼时，电流会把湿卡的边角震起来。',
      iron: '用扣角或飞卡打厚卡，还能带动旁边的卡。'
    }[school];
  }

  function prizeView(ch, slot) {
    if (ch.type === 'mod') {
      const mod = World.getModById(ch.modId);
      const id = state.handIds[slot];
      const old = getEntry(id), from = getCardRealStats(id, old);
      const to = getCardRealStats(id, { ...old, modId: mod.id });
      const oldMod = World.getModById(old.modId);
      return {
        kind: '改装', name: mod.name, summary: mod.use, pick: '装到哪张卡上？',
        note: `${oldMod ? '替换' + oldMod.name + '，' : ''}力道 ${from.atk} → ${to.atk}。以后可在卡册换装。`,
        action: `给${cardTitle(id)}装上${mod.name}`,
        received: `${cardTitle(id)}已装上${mod.name}`, detail: `力道 ${from.atk} → ${to.atk}`,
        art: `<svg class="prize-tool"><use href="#tool-${mod.id}"></use></svg>`
      };
    }
    if (ch.type === 'relic') {
      const rel = World.getRelicById(ch.relicId);
      if (!rel) return {
        kind: '补给', name: '零花钱和卡包积分', summary: `${formatMoney(ch.fallbackMao)}，另加 ${ch.fallbackPackPts} 积分`,
        pick: '立即存入钱包', note: '法宝已集齐。每攒够 100 积分，小卖部送一包平装卡。',
        action: '领取补给', received: `已收下 ${formatMoney(ch.fallbackMao)}`,
        detail: `卡包积分 +${ch.fallbackPackPts}`, art: '<i class="prize-coins"></i>'
      };
      return {
        kind: '法宝', name: rel.name, summary: rel.use, pick: '每场自动生效',
        note: rel.desc + '。换卡也有效，不占手牌位置。', action: `收下${rel.name}`,
        received: `已获得${rel.name}`, detail: '每场自动生效', art: renderRelicIconHtml(rel, 52)
      };
    }
    const id = ch.cardId, def = Cards.CARD_MAP[id], old = getEntry(id);
    const name = cardTitle(id), stats = getCardRealStats(id, old);
    const art = '<canvas id="rewardCard"></canvas>';
    if (ch.isShard || ch.isUpgrade) {
      const next = (old.shards || 0) + 1, need = World.getStarNeed(old.stars);
      const upgrade = ch.isUpgrade || next >= need;
      const after = ch.isUpgrade
        ? getCardRealStats(id, { ...old, bonusPower: (old.bonusPower || 0) + ch.powerBonus }).atk
        : stats.nextStarAtk;
      const summary = upgrade ? `力道 ${stats.atk} → ${after}` : `升级进度 ${next - 1}/${need} → ${next}/${need}`;
      return {
        kind: upgrade ? '强化' : '同名卡', name, art, summary,
        pick: upgrade ? '立即强化这张卡' : `还差 ${need - next} 张同名卡就能升级`,
        note: upgrade ? `下次用${name}出手，力道增加 ${after - stats.atk}。`
          : `这次先攒进度，集齐后力道从 ${stats.atk} 提到 ${after}。`,
        action: upgrade ? `强化${name}` : `收下${name}`,
        received: upgrade ? `${name}强化成功` : `已收下${name}`, detail: summary
      };
    }
    const inHand = slot >= 0, out = state.handIds[slot];
    return {
      kind: '新卡', name, art, summary: `${def.grade} 级 · 力道 ${stats.atk}　${Cards.SCHOOLS[Cards.normalizeSchool(def.school)].key}系`,
      pick: '放进卡册，或替换一张首发卡',
      note: inHand ? `换下${cardTitle(out)}（力道 ${getCardRealStats(out).atk}），原卡仍在卡册。` : skillTip(def),
      action: inHand ? `让${name}上场` : `把${name}收进卡册`,
      received: `已获得${name}`, detail: inHand ? `已换下${cardTitle(out)}，下场可直接用` : '在卡册点这张卡，就能换进首发'
    };
  }

  function preparePrize(cfgArg, infoArg, potArg, statsArg) {
    const report = cfgArg ? { cfg: cfgArg, winInfo: infoArg, potRes: potArg, battleStats: statsArg } : lastVictoryReport;
    // Reopening a result must show the same offers, including after an interrupted animation.
    if (!state.pendingPrize && report) {
      const { cfg, winInfo, battleStats = battle } = report;
      state.pendingPrize = {
        node: winInfo.nodeId, kid: cfg.kid, grade: winInfo.gradeInfo.grade,
        shots: battleStats.shotsUsed, flips: battleStats.flipsTotal, best: battleStats.maxSingleFlip,
        damage: battleStats.maxShotDmg, sweet: battleStats.sweetHits,
        rep: winInfo.repEarned, crowd: winInfo.crowdCount,
        news: winInfo.newlyUnlockedStyles.map(id => '学会了' + World.STYLE_META[id].name),
        crown: winInfo.crownEvent, choices: World.rollDraftChoices(state)
      };
      if (winInfo.act2JustUnlocked) state.pendingPrize.news.push('青藤街区已开放');
      if (winInfo.craftJustUnlocked) state.pendingPrize.news.push('已解锁全部改装');
      if (winInfo.resonanceUpdates.some(u => u.justBecameReady)) state.pendingPrize.news.push('卡册里有残卡可以揭开了');
      World.saveState(state);
    }
  }

  function openVictoryOverlay(...args) {
    preparePrize(...args);
    if (!state.pendingPrize) return;
    if (state.pendingPrize.received) openReceipt();
    else openDraftOverlay(openReceipt);
  }

  function openDraftOverlay(onDone) {
    clearToast();
    const pending = state.pendingPrize;
    const choices = pending?.choices || World.rollDraftChoices(state);
    const slots = choices.map(ch => ch.type === 'mod' ? state.handIds.indexOf(ch.targetCardId) : -1);
    let selected = 0, accepted = false;
    const rows = choices.map((ch, i) => {
      const item = prizeView(ch, slots[i]);
      return `<button class="prize-row prize-${ch.type}" data-draft="${i}" type="button" aria-pressed="${i === selected}">
        <span class="prize-art">${item.art}</span>
        <span class="prize-text"><span><em>${escapeHtml(item.kind)}</em><b>${escapeHtml(item.name)}</b></span>
        <small>${escapeHtml(item.summary)}</small></span>
        <span class="punch"><svg><use href="#tick"></use></svg></span>
      </button>`;
    }).join('');
    $('overlay').innerHTML = `<div class="ticket-stage"><section class="ticket prize-sheet" aria-label="胜利奖励">
      <header class="prize-heading">
        <div><p>${pending ? `赢了${escapeHtml(pending.kid)}　${pending.shots} 拍翻了 ${pending.flips} 张` : '本场胜利'}</p>
        <h1>挑一件带走</h1></div>
        ${pending ? `<button class="grade-seal" id="scoreDetails" aria-label="查看本场成绩"><b>${escapeHtml(pending.grade)}</b><span>战绩</span></button>` : ''}
      </header>
      <div class="prize-list">${rows}</div>
      <div class="ticket-tear"></div>
      <div id="prizePreview" class="prize-preview" aria-live="polite"></div>
      <button class="ticket-cta" id="prizeConfirm" type="button"></button>
    </section></div>`;
    const card = choices[0], entry = getEntry(card.cardId);
    Cards.paintPreview($('rewardCard'), Cards.CARD_MAP[card.cardId], entry || { stars: 1, peelStage: 0 });
    function preview() {
      const ch = choices[selected], slot = slots[selected];
      const view = prizeView(ch, slot);
      const isNew = ch.type === 'card' && !ch.isUpgrade && !ch.isShard;
      const targets = isNew || ch.type === 'mod' ? [
        ...(isNew ? ['<button type="button" data-slot="-1" aria-pressed="' + (slot === -1) + '">只收藏</button>'] : []),
        ...state.handIds.map((id,i) => {
          const taken = ch.modId && ch.modId === getEntry(id).modId;
          return `<button type="button" data-slot="${i}" aria-pressed="${slot === i}" ${taken ? 'disabled' : ''}>${escapeHtml(cardTitle(id))}${taken ? '<small>已装</small>' : ''}</button>`;
        })
      ].join('') : '';
      $('prizePreview').innerHTML = `<b>${escapeHtml(view.pick)}</b>
        ${targets ? `<div class="target-line">${targets}</div>` : ''}
        <p>${escapeHtml(view.note)}</p>`;
      $('prizeConfirm').textContent = view.action;
    }
    $('scoreDetails')?.addEventListener('click', () => {
      SFX.page();
      const sheet = document.createElement('div');
      sheet.className = 'layer result-stats';
      sheet.innerHTML = `<section class="panel"><h1>这场打得怎么样</h1>
        <p>共用 ${pending.shots} 拍，翻了 ${pending.flips} 张卡。</p>
        <dl class="ledger"><dt>一拍最多翻卡</dt><dd>${pending.best} 张</dd><dt>单拍最高伤害</dt><dd>${pending.damage}</dd>
        <dt>击中绿色力度区</dt><dd>${pending.sweet} 次</dd><dt>名声</dt><dd>+${pending.rep}</dd><dt>围观</dt><dd>${pending.crowd} 人</dd></dl>
        <button class="simple-btn sun wide" id="scoreReturn">回去挑奖励</button></section>`;
      $('overlay').appendChild(sheet);
      $('scoreReturn').addEventListener('click', () => { SFX.tap(); sheet.remove(); $('scoreDetails').focus(); });
    });
    $('overlay').querySelectorAll('[data-draft]').forEach((btn, i) => {
      btn.addEventListener('click', () => {
        if (selected === i || accepted) return;
        $('overlay').querySelector('[data-draft][aria-pressed="true"]').setAttribute('aria-pressed','false');
        selected = i;
        btn.setAttribute('aria-pressed','true');
        SFX.choose();
        preview();
      });
    });
    $('prizePreview').addEventListener('click', e => {
      const target = e.target.closest('[data-slot]');
      if (!target || target.disabled || accepted) return;
      slots[selected] = Number(target.dataset.slot);
      SFX.tap();
      preview();
      $('prizePreview').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    });
    preview();
    $('prizeConfirm').addEventListener('click', () => {
      if (accepted) return;
      const ch = choices[selected], slot = slots[selected], item = prizeView(ch, slot);
      const beforeFree = state.freePacks || 0;
      accepted = true;
      if (pending) {
        pending.received = item.received;
        pending.detail = item.detail;
      }
      const res = World.applyDraftChoice(state, ch, state.handIds[slot]);
      if (!res.applied) {
        accepted = false;
        if (pending) { delete pending.received; delete pending.detail; }
        toast('没能领取，请换一张卡再试。');
        return;
      }
      if (ch.type === 'card' && slot >= 0) World.equipCardToHand(state, slot, ch.cardId);
      ensureExtendedFields();
      if (pending) {
        if (state.freePacks > beforeFree) pending.detail += '，另得 1 个免费卡包';
        delete pending.choices;
      }
      World.saveState(state);
      syncGlobalUI();
      SFX.stamp();
      SFX.vibrate(20);
      if (typeof onDone === 'function') onDone();
      else { closeOverlay(); toast(item.received); }
    });
  }

  function openReceipt() {
    const prize = state.pendingPrize;
    const node = World.NODE_MAP[World.getRecommendedNodeId(state)];
    const next = World.getPotMultiplier(state.pot.streak + 1);
    const base = World.getBattlePreview(node.id).safe.rewardMao;
    const potential = Math.round((state.pot.rawMao + base) * next);
    const left = state.pot.packPts, total = left + state.packPts;
    const bonus = Math.floor(total / 100);
    const receipt = `${formatMoney(state.pot.mao)} 和 ${left} 卡包积分`;
    $('overlay').innerHTML = `<div class="ticket-stage"><section class="ticket receipt" aria-label="连胜奖金">
      <div class="receipt-loot"><span><svg><use href="#tick"></use></svg></span>
        <div><h2>${escapeHtml(prize.received)}</h2><p>${escapeHtml(prize.detail)}</p></div></div>
      ${prize.news.length ? `<p class="prize-news">${prize.news.map(escapeHtml).join('　')}</p>` : ''}
      <div class="ticket-tear"></div>
      <small>${state.pot.streak} 连胜，奖金累计</small><h1>${formatMoney(state.pot.mao)}</h1>
      <p>另有 ${left} 卡包积分，${bonus ? `现在领取可换 ${bonus} 包卡。` : '攒够 100 分送一包卡。'}</p>
      <div class="next-opponent">${renderPortraitHtml(node.avatarIdx)}
        <div><b>下一场对手是${escapeHtml(node.kid)}</b>
        <p>常规场赢了，奖金至少涨到 ${formatMoney(potential)}。</p></div></div>
      <p class="risk-note">输了会失去这笔奖金和未领积分。<br>刚选的奖励始终保留。</p>
      <button type="button" class="ticket-cta" id="winCashOut">领取奖金，回地图</button>
      <button type="button" class="plain-action" id="winPressLuck">暂不领取，继续挑战</button>
    </section></div>`;
    let done = false;
    function finish(keepGoing) {
      if (done) return;
      done = true;
      delete state.pendingPrize;
      if (!keepGoing) { bankPotAndGrantTickets(); SFX.bankPot(); }
      else { World.saveState(state); SFX.page(); }
      const go = () => {
        closeOverlay();
        if (!keepGoing) {
          switchView('map', { skipIntercepts: !World.getPendingChapter(state) });
        } else {
          switchView('map', { immediate: true, skipIntercepts: true });
          const offer = () => {
            const dispatch = World.getPendingDispatch(state);
            if (dispatch?.nodeId === node.id) openDispatchOverlay(dispatch);
            else openPreBattleOverlay(node.id);
          };
          const chapter = World.getPendingChapter(state);
          if (chapter) openChapterInterludeOverlay(chapter, offer);
          else offer();
        }
        if (!keepGoing) toast('已领取 ' + receipt, 2000);
      };
      go();
    }
    $('winCashOut').addEventListener('click', () => finish(false));
    $('winPressLuck').addEventListener('click', () => finish(true));
  }

  function openWinPotOverlay(cfg, winInfo, potRes) {
    openVictoryOverlay(cfg, winInfo, potRes, lastVictoryReport?.battleStats);
  }

  /* ==================== 弹层 4：败北弹层（1秒极速重拍） ==================== */
  function openLossOverlay(cfg, lossInfo, remainCount) {
    const prog = lossInfo.progress;
    const busted = lossInfo.busted;
    const bestLeft = Math.min(96, Math.max(4, prog.bestPct));

    const bustHtml = busted.lostMao > 0
      ? `<div class="bust-callout">连炸待领 <b>${formatMoney(busted.lostMao)}</b> 已清零</div>`
      : '';

    const resNote = (lossInfo.resonanceUpdates && lossInfo.resonanceUpdates.length)
      ? `<div class="card-callout">首发残卡的觉醒进度 +12</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>差一口气！</h1>
      <p class="card-desc">还有 <b>${remainCount}</b> 张没翻过来</p>

      <div class="soclose-card">
        <div class="soclose-head">
          <b>${prog.currentPct}%</b>
          <span>${prog.isNewBest ? '刷新最高纪录！' : `${escapeHtml(cfg.kid)} · ${cfg.isRisky ? '加难' : '常规'}`}</span>
        </div>
        <div class="soclose-track">
          <div class="soclose-fill" style="width:${prog.currentPct}%"></div>
          <div class="soclose-best" style="left:${bestLeft}%"><em>最佳 ${prog.bestPct}%</em></div>
        </div>
      </div>

      ${bustHtml}
      ${resNote}

      <button type="button" class="simple-btn sun wide" id="lossQuickRetry">再试一次</button>
      <button type="button" class="simple-btn wide" id="lossBackMap">回地图换卡</button>
    </section></div>`;

    $('lossQuickRetry').addEventListener('click', () => {
      closeOverlay();
      SFX.clack(true, 0.5);
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
    });
    $('lossBackMap').addEventListener('click', () => {
      SFX.tap();
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 战斗法宝与 4 大物理反应速查弹层 ==================== */
  function openBattleIntelOverlay() {
    SFX.tap();
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    const relicsHtml = relics.length
      ? relics.map((r) => `<div class="syn-row">
          ${renderRelicIconHtml(r, 32)}
          <div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div>
        </div>`).join('')
      : `<p class="card-desc" style="margin:2px 0 6px;text-align:left;color:#A9A6B2">还没有法宝，赢一局就能选。</p>`;

    const synHtml = Cards.SYNERGIES.map((s) => `<div class="syn-row">
      <span class="syn-badge" style="--syn-c:${s.color}">${s.id === 'gap_cup' ? '随翘角变化' : `×${s.mult}`}</span>
      <div><b>${escapeHtml(s.name)}（${escapeHtml(s.pair)}）</b><small>${escapeHtml(s.desc)}</small></div>
    </div>`).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>法宝与卡牌搭配</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="intel-block">
        <h2>法宝 (${relics.length})</h2>
        <div class="syn-list">${relicsHtml}</div>
      </div>
      <div class="intel-block">
        <h2>怎么搭配</h2>
        <div class="syn-list">${synHtml}</div>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
  }

  function openBattleExitConfirm(retry = false) {
    if (sim.simulating || battle.ended || dragAim || battle.cutsceneActive || Cine?.isBusy?.()) return;
    SFX.tap();
    const leave = () => {
      closeOverlay();
      if (retry) startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
      else switchView('map', { skipIntercepts: true });
    };
    if (battle.shotsUsed === 0) return leave();
    const hasPot = state.pot && state.pot.mao > 0;
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${retry ? '重新拍这一局？' : '回到地图？'}</h1>
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">这一局会从头开始。${hasPot ? `上场的 ${formatMoney(state.pot.mao)} 奖金仍然保留。` : ''}</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="stayBattle">继续拍</button>
        <button type="button" class="simple-btn sun" id="confirmLeave">${retry ? '重新开始' : '回地图'}</button>
      </div>
    </section></div>`;
    for (const id of ['ovClose', 'stayBattle']) $(id).onclick = () => { SFX.tap(); closeOverlay(); };
    $('confirmLeave').onclick = () => { SFX.tap(); leave(); };
  }

  /* ==================== 沈婆婆高反差实景小卖部（裸摆实景木桌 + 尖角漫画气泡） ==================== */
  function syncPityUI() {
    const p = state.pityCount || 0;
    const max = Packs.PITY_THRESHOLD || 5;
    const hot = p + 1 >= max;
    $('pityBox').classList.toggle('hot', hot);
    $('pityLabel').textContent = hot ? '下一包必出大奖' : '连续未出大奖';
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
      : { tag: '沈婆婆', text: '零钱收好，看看今天想拆哪包？' };
    if (opts.cycle && lineObj?.text === curText && Story?.getAuntShenLine) {
      state.rumorIdx = prevRumor + ui.auntTalkSeed + 1;
      lineObj = Story.getAuntShenLine(state, { context: 'default', type: 'default', cycle: true, excludeText: curText });
    }
    if (opts.cycle) {
      state.rumorIdx = prevRumor;
    }

    $('auntSpeechText').textContent = lineObj.text || '';
    $('auntMoodTag').textContent = isIntro ? '沈婆婆' : (lineObj.tag || '沈婆婆');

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
      const free = pk.id === 'cheap5' && state.freePacks > 0;
      const price = !unlocked ? '赢过夏燃解锁' : free ? '免费拆包' : `${formatMoney(pk.price)}拆包`;
      return `<button type="button" class="counter-pack-btn ${unlocked ? '' : 'locked'}" data-buy-pack="${idx}">
        <div class="pack-art-wrap"><img src="${pk.art}" alt="" draggable="false"></div>
        <b class="counter-pack-name">${pk.name}</b>
        <small class="counter-pack-sub">${pk.count} 张 · 最高 ${packGrade(pk)}</small>
        <span class="pack-price-tag">${price}</span>
      </button>`;
    }).join('');

    row.querySelectorAll('[data-buy-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.buyPack) || 0;
        SFX.tap();
        markShopIntroDoneIfNeeded();
        buyAndTearPackByIdx(idx);
      });
    });
  }

  function renderTearHeaderAndCta() {
    const pk = Packs.PACK_TYPES[ui.packIdx] || Packs.PACK_TYPES[0];
    $('packTitleH1').textContent = pk.name;
    $('packCapStrip').textContent = `${pk.count} 张 · 最高 ${packGrade(pk)}`;

    const isDone = ui.shopMode === 'tear_done';
    $('shopTearStage').classList.toggle('complete', isDone);
    $('packActiveCta').classList.toggle('hidden', isDone);
    $('packDoneCta').classList.toggle('hidden', !isDone);
    $('packDoneStrip').classList.toggle('hidden', !isDone);

    if (isDone) {
      $('fakePulseTag').classList.add('hidden');
      $('packStarUpBanner').classList.add('hidden');
      const canUseFree = pk.id === 'cheap5' && state.freePacks > 0;
      $('packAgainBtn').textContent = canUseFree
        ? `免费再拆一包 (×${state.freePacks})`
        : `再拆一包 (${pk.priceText.replace(/\s+/g, '')})`;
      $('packEventText').textContent = '已放进卡册，点卡片查看详情。';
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
        scars: entry?.scars,
        showAnomaly: true
      });
      const lbl = document.createElement('span');
      lbl.textContent = out.tag;
      btn.appendChild(cv);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => { SFX.tap(); openCardDetail(def.id); });
      strip.appendChild(btn);
    });
  }

  function buyAndTearPackByIdx(idx) {
    const pk = Packs.PACK_TYPES[idx] || Packs.PACK_TYPES[0];
    const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
    if (!unlocked) {
      SFX.telegraphWarn();
      refreshAuntShenBar('after_lid', { shake: true });
      toast('赢过篮球场的夏燃，就能拆秘藏包。');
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
      toast(`零花钱不足 ${pk.priceText}，可以免费拆平装包。`, 2600);
      return;
    } else {
      SFX.telegraphWarn();
      refreshAuntShenBar('broke', { shake: true });
      toast(`零花钱不足 ${pk.priceText}，可以先去拍卡赢点零钱。`);
      return;
    }

    ui.lastFoundFakeId = null;
    ui.lastPackCards = [];
    ui.shopMode = 'tear';
    renderShopView();

    packExp.resize();
    const rolled = packExp.startPack(pk, state.pityCount || 0, state.collection);
    state.pityCount = rolled.nextPity;
    state.pendingPack = {
      packId: pk.id, next: 0, opened: false, wasPityGuaranteed: rolled.wasPityGuaranteed,
      cards: rolled.items.map(it => ({ id: it.card.id, isNew: it.isNew, isJackpot: it.isJackpot }))
    };
    World.saveState(state);
    syncGlobalUI();
    if (usedFree) toast('已使用一包赠送的平装包', 1600);
  }

  function resumePack() {
    const saved = state.pendingPack;
    ui.packIdx = Packs.PACK_TYPES.findIndex(p => p.id === saved.packId);
    ui.shopMode = 'tear';
    renderShopView();
    const items = saved.cards.map((data,i) => ({
      card: Cards.CARD_MAP[data.id], peelStage: 0, isNew: data.isNew,
      isJackpot: data.isJackpot, suspense: data.isJackpot || Cards.CARD_MAP[data.id].isFake,
      _settled: i < saved.next, shardResult: data.outcome
    }));
    packExp.resize();
    packExp.openRolledPack(Packs.PACK_TYPES[ui.packIdx], {
      items, nextPity: state.pityCount, wasPityGuaranteed: saved.wasPityGuaranteed,
      isJackpot: items.some(c => c.isJackpot)
    }, saved.next, saved.opened);
  }

  function collectPackCard(item) {
    if (item._settled) return;
    const saved = state.pendingPack;
    const record = saved.cards[saved.next];
    if (record.id !== item.card.id) throw new Error('待领取卡片与卡包顺序不一致');
    item._settled = true;
    // addCardOrShard 内部会写存档。让领取进度和入册结果同时保存。
    saved.next += 1;
    if (saved.next >= saved.cards.length) delete state.pendingPack;
    item.shardResult = World.addCardOrShard(state, item.card.id, 1);
    const { entry, ...outcome } = item.shardResult;
    record.outcome = outcome;
    World.saveState(state);
  }

  function showPackRules() {
    SFX.page();
    $('overlay').innerHTML = `<div class="layer"><section class="panel pack-guide">
      <button class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <h1>卡包与保底</h1>
      <p>连续 4 包没有大奖，第 5 包一定有。三种卡包一起计数，抽到大奖后重新计算。</p>
      ${Packs.PACK_TYPES.map(p => `<section><b>${p.name}　${p.count} 张　${formatMoney(p.price)}</b>
        <p>${p.guarantee}。</p>
        <small>${p.rates.map(r => r.label + ' ' + r.pct).join('　')}</small></section>`).join('')}
      <p>上面是普通包最后一个抽取位置的概率。翻开时会按稀有度重新排序。已收录的残卡不算大奖。</p>
      <p>SSR 只能在国运战中觉醒。</p>
    </section></div>`;
    $('ovClose').onclick = () => { closeOverlay(); SFX.tap(); };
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
        ? '这包有保底，沿虚线向右撕开。'
        : '沿虚线向右撕开封口';
      $('packActionBtn').textContent = '直接撕开';
      $('packPeelShortcut').classList.add('hidden');
      $('fakePulseTag').classList.add('hidden');
      starBanner.classList.add('hidden');
    } else if (snap.phase === 'rub') {
      if (state.pendingPack && !state.pendingPack.opened) {
        state.pendingPack.opened = true;
        World.saveState(state);
      }
      const cur = snap.current;
      const pulseEl = $('fakePulseTag');
      if (!snap.revealed) {
        starBanner.classList.add('hidden');
        if (snap.suspenseActive || snap.pulsedFake || snap.pulsedJackpot) {
          pulseEl.textContent = cur?.card?.isFake
            ? '这张卡有点沉'
            : '卡边亮了起来';
          pulseEl.classList.remove('hidden');
        } else {
          pulseEl.classList.add('hidden');
        }
        $('packEventText').textContent = `第 ${snap.cardIdx + 1}/${snap.total} 张 · 按住卡角，向右下方滑动`;
        $('packActionBtn').textContent = snap.suspenseLock ? '立即翻开' : '翻开这张';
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
            ? `「${def.fakeName}」可以擦掉旧漆了。`
            : `「${def.fakeName}」· 带去对战，攒满进度后可以觉醒。`;
          $('packPeelShortcut').textContent = canPeelNow ? '擦开看看' : '查看残卡';
          $('packPeelShortcut').classList.remove('hidden');
        } else {
          pulseEl.classList.add('hidden');
          $('packPeelShortcut').classList.add('hidden');
          $('packEventText').textContent = outcome.isStarUp
            ? '同名卡已合并，力道提升了。'
            : `${info.grade} ${info.title} · ${outcome.tag} · 力道 ${getCardRealStats(def.id, entry).atk}`;
        }
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '收进卡册';
      }
    }
  }

  /* ==================== 铁皮改卡盒快捷改装弹窗 ==================== */
  // 卡册和小卖部共用同一组装卸按钮，显示更换后的实际力道。
  function modOptions(entry) {
    const current = getCardRealStats(entry.cardId);
    return Cards.MODS.map(mod => {
      const equipped = entry.modId === mod.id;
      const unlocked = equipped || state.unlockedMods.includes(mod.id);
      const after = getCardRealStats(entry.cardId, { ...entry, modId: equipped ? null : mod.id });
      const action = !unlocked ? '未解锁' : equipped ? '卸下' : entry.modId ? '替换' : '装上';
      return `<button type="button" class="part-option" data-toggle-mod="${mod.id}" aria-pressed="${equipped}" ${unlocked ? '' : 'disabled'}>
        <svg><use href="#tool-${mod.id}"></use></svg>
        <span><b>${escapeHtml(mod.name)}${equipped ? ' · 已装' : ''}</b><small>${escapeHtml(mod.use)}</small></span>
        <span class="part-change">${action}<small>${current.atk} → ${after.atk}</small></span>
      </button>`;
    }).join('') + (state.unlockedMods.length < Cards.MODS.length
      ? '<p class="part-tip">赢一场可以选一种改装。打赢雨桐，四种都能用。</p>' : '');
  }
  function bindModOptions(entry, repaint) {
    $('overlay').querySelectorAll('[data-toggle-mod]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.toggleMod;
        if (btn.disabled || !state.unlockedMods.includes(id)) return;
        if (entry.modId === id) {
          entry.modId = null;
          World.saveState(state);
        } else World.applyModToCard(state, entry.cardId, id);
        SFX.clack(true, .6);
        if (ui.view === 'battle') renderHand();
        if (ui.view === 'album') renderAlbum();
        syncGlobalUI();
        repaint();
      };
    });
  }

  function openModToolboxOverlay(selectedCardId) {
    const owned = state.collection.slice().sort((a,b) =>
      Number(state.handIds.includes(b.cardId)) - Number(state.handIds.includes(a.cardId))
      || getCardRealStats(b.cardId).atk - getCardRealStats(a.cardId).atk);
    const id = getEntry(selectedCardId) ? selectedCardId : state.handIds[state.activeSlot];
    const entry = getEntry(id), stats = getCardRealStats(id);
    $('overlay').innerHTML = `<div class="layer"><section class="panel toolbox">
      <h1>改装卡牌</h1><button class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <div class="toolbox-cards" id="toolboxCardRow"></div>
      <h2>${escapeHtml(cardTitle(id))}<span>力道 ${stats.atk}</span></h2>
      <p>每张卡可装一件，随时能换。</p>
      <div class="parts">${modOptions(entry)}</div>
      <button type="button" class="simple-btn sun wide" id="tbDoneBtn">回到柜台</button>
    </section></div>`;
    const row = $('toolboxCardRow');
    for (const e of owned) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toolbox-card-btn' + (e.cardId === id ? ' active' : '');
      btn.innerHTML = `<canvas></canvas><b>${escapeHtml(cardTitle(e.cardId))}</b>`;
      Cards.paintPreview(btn.querySelector('canvas'), Cards.CARD_MAP[e.cardId], e);
      btn.onclick = () => { SFX.choose(); openModToolboxOverlay(e.cardId); };
      row.appendChild(btn);
    }
    row.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('ovClose').onclick = $('tbDoneBtn').onclick = () => { SFX.tap(); closeOverlay(); };
    bindModOptions(entry, () => openModToolboxOverlay(id));
  }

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
        <button type="button" class="relic-pill" data-relic="${escapeHtml(r.id)}">
          ${renderRelicIconHtml(r, 24)}
          <span><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.tag)}</small></span>
        </button>
      `).join('');
      strip.querySelectorAll('[data-relic]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = World.getRelicById(btn.dataset.relic);
          if (r) { SFX.tap(); toast(`${r.name}：${r.desc}`, 2600); }
        });
      });
    } else {
      strip.innerHTML = `<div class="relic-empty">获胜后，可以从三件奖励里挑一件法宝。</div>`;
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
      grid.innerHTML = `<div class="album-empty">还没收集到这类卡。可以去小卖部看看。</div>`;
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
          scars: entry.scars,
          showAnomaly: true
        });
        artWrap.appendChild(cv);
        btn.appendChild(artWrap);

        const foot = document.createElement('div');
        foot.className = 'album-card-foot';
        foot.innerHTML = `
          <span class="ac-stars">${entry.stars || 1}级</span>
          <b class="ac-atk">力道 ${stats.atk}</b>
          ${mat.tag ? `<span class="ac-mat" style="--mat-c:${mat.color}">${mat.tag}</span>` : ''}
        `;
        btn.appendChild(foot);

        if (readyPeel) {
          const tag = document.createElement('em');
          tag.className = 'ac-status ready-tag';
          tag.textContent = '可觉醒';
          btn.appendChild(tag);
        } else if (slotIdx >= 0) {
          const tag = document.createElement('em');
          tag.className = 'ac-status';
          tag.textContent = `首发 ${slotIdx + 1}`;
          btn.appendChild(tag);
        } else if (def.isFake && (entry.peelStage || 0) < 2) {
          const tag = document.createElement('em');
          tag.className = 'ac-status fake-tag';
          tag.textContent = '残卡';
          btn.appendChild(tag);
        }

        btn.addEventListener('click', () => { SFX.tap(); openCardDetail(entry.cardId); });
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
        scars: entry.scars,
        showAnomaly: true
      });
      b.appendChild(cv);
      b.addEventListener('click', () => { SFX.tap(); openCardDetail(entry.cardId); });
      crew.appendChild(b);
    });
  }

  /* ==================== 弹层 5：卡详「透明变强工作台」+ 永久实战战痕条 ==================== */
  function openCardDetail(cardId, section = '') {
    const entry = getEntry(cardId), def = Cards.CARD_MAP[cardId];
    if (!entry || !def) return;
    const { stars, shards, peelStage } = entry;
    const stats = getCardRealStats(cardId, entry);
    const info = Cards.displayInfo(def, peelStage, entry);
    const sch = Cards.SCHOOLS[Cards.normalizeSchool(def.school)];
    const mat = Cards.MATERIALS[Cards.normalizeMaterial(def.mat)];
    const slot = state.handIds.indexOf(cardId);
    const need = World.getStarNeed(stars);
    const sc = entry.scars;
    const next = stats.nextStarAtk;
    const eq = [`基础 ${stats.baseAtk}`];
    if (stats.peelMult > 1) eq.push(`觉醒 ×${stats.peelMult}`);
    eq.push(`等级 ×${stats.starMult}`);
    if (entry.bonusPower) eq.push(`强化 +${entry.bonusPower}`);
    if (stats.modBonus) eq.push(`${stats.modName} +${stats.modBonus}`);
    const slotRow = state.handIds.map((id,i) => `<button data-slot="${i}" aria-pressed="${slot === i}">
      <small>首发 ${i + 1}</small>${escapeHtml(cardTitle(id))}</button>`).join('');
    let awaken = '';
    if (def.isFake) {
      const check = World.canPeelFake(state, cardId);
      const target = World.getResonanceTarget(peelStage);
      const targetGrade = def.stages[peelStage + 1]?.grade;
      const current = entry.resonance || 0;
      const locked = peelStage >= 2 || check.lockedBy === 'nation_war';
      const message = locked ? 'SSR 要等国运战才能觉醒。'
        : check.allowed ? `擦掉旧漆，力道 ${stats.atk} → ${stats.nextPeelAtk}。`
        : check.lockedBy === 'act2' ? '打赢夏燃，进入青藤街区后可继续觉醒。'
        : `带进首发参加对战，攒满后可觉醒到 ${targetGrade}。`;
      awaken = `<div class="awaken-info">
        <b>${peelStage ? '下一次觉醒' : '这张残卡藏着另一幅画'}${locked ? '' : `<em>${current} / ${target}</em>`}</b>
        ${locked ? '' : `<div class="growth-track"><i style="width:${Math.min(100,100*current/target)}%"></i></div>`}
        <p>${escapeHtml(message)}</p>
        ${check.allowed ? `<button type="button" id="detailPeel" class="simple-btn sun wide">擦掉旧漆，觉醒到 ${targetGrade}</button>` : ''}
      </div>`;
    }
    const nextLine = next ? `再收集 ${need - shards} 张同名卡，力道升到 ${next}。` : '已经满级。每张多余同名卡可换 2 毛。';
    $('overlay').innerHTML = `<div class="layer"><section class="panel detail-sheet">
      <h1>${escapeHtml(info.title)}</h1>
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <div class="card-hero">
        <canvas id="detailCanvas"></canvas>
        <div><span class="detail-type">${def.isFake && !peelStage ? 'N？' : info.grade}　${sch.key}系 · ${mat.name} · ${stars}级</span>
          <strong>力道 <b>${stats.atk}</b></strong>
          <p>${escapeHtml(skillTip(def))}</p>
        </div>
      </div>
      <div class="lineup-caption">${slot >= 0 ? '点另一张首发卡交换位置' : '点一张首发卡，把它换下来'}</div>
      <div class="lineup-options">${slotRow}</div>
      ${awaken}
      <details id="partDetails" ${section === 'parts' ? 'open' : ''}>
        <summary>改装 <span>${escapeHtml(stats.modName || '未安装')}</span></summary>
        <div class="parts">${modOptions(entry)}</div>
      </details>
      <details><summary>升级和力道 <span>${next ? `同名卡 ${shards}/${need}` : '满级'}</span></summary>
        <p>${nextLine}</p><p>${escapeHtml(eq.join('　'))}</p>
        ${def.isFake ? `<p>觉醒顺序　N → SR → UR → SSR</p>` : ''}
      </details>
      <details><summary>对战记录 <span>翻了 ${sc.totalFlips} 张卡</span></summary>
        <p>单拍最高伤害 ${sc.bestDmg}</p>
        <p>${sc.bossKills.length ? '赢过的对手　' + escapeHtml(sc.bossKills.join('、')) : '带它赢下第一场，记住对手的名字。'}</p>
      </details>
    </section></div>`;
    Cards.paintPreview($('detailCanvas'), def, { ...entry, showAnomaly: true });
    $('ovClose').onclick = () => { SFX.tap(); closeOverlay(); };
    $('overlay').querySelectorAll('[data-slot]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.slot);
        World.equipCardToHand(state, idx, cardId);
        SFX.choose();
        if (ui.view === 'battle') renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
        toast(`${info.title}已在首发 ${idx + 1}`, 1350);
      };
    });
    $('overlay').querySelectorAll('details').forEach(el => {
      el.addEventListener('toggle', () => {
        if (!el.open || !el.isConnected) return;
        for (const other of $('overlay').querySelectorAll('details')) if (other !== el) other.open = false;
        el.scrollIntoView({ block: 'nearest' });
      });
    });
    bindModOptions(entry, () => openCardDetail(cardId, 'parts'));
    if ($('detailPeel')) $('detailPeel').onclick = () => { SFX.page(); openPeelShowcase(cardId); };
  }

  function openScatterBin() {
    ui.binCards = Packs.generateScatterBin(state.collection);
    ui.binSelected = -1;
    renderBinOverlay();
  }

  function renderBinOverlay() {
    const sel = ui.binCards[ui.binSelected];
    const title = !sel ? '点一张卡，掂掂轻重' : sel.intuitionTitle;
    const desc = !sel
      ? '普通纸卡约重 3 克。有些卡看着很旧，拿起来却很沉。'
      : sel.intuitionHint;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>一毛散卡筐</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="bin-tray" id="binTray"></div>
      <div class="bin-note"><b>${escapeHtml(title)}</b><p>${escapeHtml(desc)}</p></div>
      <div class="btn-row">
        <button type="button" class="simple-btn sun" style="flex:1.4" id="binBuy" ${!sel ? 'disabled' : ''}>1 毛买下</button>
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
        else SFX.tap();
        renderBinOverlay();
      });
      tray.appendChild(b);
    });

    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('binRefresh').addEventListener('click', () => { SFX.tap(); openScatterBin(); });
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
        toast(`${out.headline} · 带去对战，攒满进度后可以觉醒。`, 3000);
      } else {
        SFX.tap();
        refreshAuntShenBar('bin_normal');
        toast(out.headline, 2000);
      }
      ui.binSelected = -1;
      renderBinOverlay();
    });
  }

  /* ==================== ⑥ 全屏擦壳破封仪式 +「撕裂假面 AWAKENING」(严锁 SSR) ==================== */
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

    const oldTitle = def.stages[fromSt].title;
    const oldAtk = getCardRealStats(cardId, entry).atk;

    $('overlay').innerHTML = `<div class="showcase">
      <div class="radiant"></div>
      <button type="button" class="dismiss" id="ovClose" style="top:16px;right:16px;z-index:5"><svg><use href="#close"></use></svg></button>
      <div class="peel-top">
        <small id="peelSub">${escapeHtml(def.stages[fromSt].tag)} · 手指在卡面来回搓拭</small>
        <h1 id="peelHead">擦开卡面的旧漆</h1>
      </div>
      <div class="peel-host"><canvas id="peelCanvas"></canvas></div>
      <div class="peel-bar"><i id="peelFill"></i></div>
      <p class="peel-msg" id="peelMsg">即将觉醒：${def.stages[toSt].grade} · ${escapeHtml(def.stages[toSt].title)}</p>
      <div class="peel-actions">
        <button type="button" class="simple-btn" id="peelQuick">快速擦净</button>
        <button type="button" class="simple-btn sun hidden" id="peelEquipGo">放入首发</button>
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
        if (sub) sub.textContent = '图案露出来了，再擦几下。';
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
            ? '进入青藤街区，攒满进度可升至 UR'
            : 'SSR 只能在国运战中觉醒';
          $('peelHead').textContent = `${st.grade} · ${st.title}`;
          $('peelSub').textContent = `觉醒完成 · 实战力道跃升至 ${newStats.atk}`;
          $('peelMsg').textContent = `${st.desc}（${nextHint}）`;
          $('peelQuick').classList.add('hidden');
          $('peelEquipGo').classList.remove('hidden');
          syncGlobalUI();
          renderHand();
          if (ui.view === 'album') renderAlbum();

          // ⑥ 伪标破壳瞬间爆发 P5 蓝金电弧「撕裂假面 AWAKENING」过场＋力道飙升跳表！
          if (Cine && typeof Cine.awakeningMaskRip === 'function') {
            Cine.awakeningMaskRip({
              oldTitle,
              newTitle: st.title,
              grade: st.grade,
              oldAtk,
              newAtk: newStats.atk,
              cardImg: st.artSrc || Cards.getCardArtSrc(def, adv.peelStage),
              cardFit: 'cover'
            });
          }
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
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('peelQuick').addEventListener('click', () => {
      SFX.tap();
      if (peelRitual) peelRitual.instantComplete();
    });
    $('peelEquipGo').addEventListener('click', () => {
      SFX.tap();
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
      toast(`觉醒潮灵「${Cards.displayInfo(def, entry.peelStage).title}」已上场！`);
    });
    return true;
  }

  /* ==================== 重新开档二次确认 ==================== */
  function openResetConfirmOverlay() {
    SFX.telegraphWarn();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>重新开档？</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">将清空全部潮灵卡、星级、战痕、战利品黑墙与进度，回到旧井盖开局。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">保留</button>
        <button type="button" class="simple-btn danger" id="confirmReset">清空重来</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('cancelReset').addEventListener('click', () => { SFX.tap(); closeOverlay(); });
    $('confirmReset').addEventListener('click', () => {
      SFX.tap();
      state = World.resetSave();
      ensureExtendedFields();
      lastVictoryReport = null;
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
    $('homeAudioBtn').addEventListener('click', openSoundSettings);
    $('homeStartBtn').addEventListener('click', () => {
      if (state.pendingPrize) { SFX.page(); openVictoryOverlay(); return; }
      if (state.pendingPack) { SFX.page(); ui.returnFromShop = 'map'; switchView('shop'); return; }
      SFX.tap();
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
      SFX.tap();
      ui.returnFromShop = 'map';
      switchView('shop');
    });
    $('mapAlbumBtn').addEventListener('click', () => {
      SFX.tap();
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('mapAudioBtn').addEventListener('click', openSoundSettings);
    $('mapHomeBtn').addEventListener('click', () => {
      SFX.tap();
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
      SFX.tap();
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
    $('battleRetryBtn').addEventListener('click', () => openBattleExitConfirm(true));
    $('battleExitBtn').addEventListener('click', () => openBattleExitConfirm());
    $('activeCardInfo').addEventListener('click', () => {
      if (battle.cutsceneActive || Cine?.isBusy?.()) return;
      SFX.tap();
      const st = getActiveStriker();
      if (st) openCardDetail(st.cardId);
    });

    $('boostBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.cutsceneActive || battle.qi < 2) return;
      battle.boostOn = !battle.boostOn;
      if (battle.boostOn) {
        SFX.perfectHit();
        toast('下一拍伤害 ×1.65，再点一次取消', 1800);
      } else {
        SFX.tap();
      }
      updateBattleHUD();
    });

    $('extendBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.cutsceneActive || battle.qi < 2) return;
      battle.qi = Math.max(0, battle.qi - 2);
      battle.boostOn = false;
      battle.shotsLeft += 1;
      SFX.reveal(4);
      SFX.vibrate([16, 24, 16]);
      updateBattleHUD();
      toast('已增加 1 拍', 1400);
    });

    // Shop events
    $('packRules').addEventListener('click', showPackRules);
    $('shopBackBtn').addEventListener('click', () => {
      if (packExp && (packExp.phase === 'tear' || packExp.phase === 'rub') && Array.isArray(packExp.cards)) {
        for (const it of packExp.cards) collectPackCard(it);
        packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount });
        toast('这包卡已全部收进卡册。');
        renderShopView();
        syncGlobalUI();
        return;
      }
      SFX.tap();
      if (ui.shopMode !== 'browse') {
        ui.shopMode = 'browse';
        renderShopView();
        return;
      }
      switchView(ui.returnFromShop || 'map');
    });

    $('auntShenBar').addEventListener('click', () => {
      SFX.tap();
      refreshAuntShenBar('enter', { cycle: true, shake: true });
    });

    $('openBinBtn').addEventListener('click', () => {
      SFX.tap();
      markShopIntroDoneIfNeeded();
      openScatterBin();
    });

    $('openModBoxBtn').addEventListener('click', () => {
      SFX.tap();
      markShopIntroDoneIfNeeded();
      openModToolboxOverlay();
    });

    $('packActionBtn').addEventListener('click', () => {
      if (packExp && packExp.phase !== 'preview') {
        SFX.tap();
        packExp.quickAction();
      }
    });

    $('packAgainBtn').addEventListener('click', () => {
      SFX.tap();
      buyAndTearPackByIdx(ui.packIdx);
    });

    $('packReturnCounterBtn').addEventListener('click', () => {
      SFX.tap();
      ui.shopMode = 'browse';
      refreshAuntShenBar('enter');
      renderShopView();
    });

    $('packPeelShortcut').addEventListener('click', () => {
      if (!ui.lastFoundFakeId) return;
      SFX.tap();
      if (World.canPeelFake(state, ui.lastFoundFakeId).allowed) {
        openPeelShowcase(ui.lastFoundFakeId);
      } else {
        openCardDetail(ui.lastFoundFakeId);
      }
    });

    // Album events
    const leaveAlbum = () => {
      SFX.tap();
      switchView(ui.returnFromAlbum || 'map');
    };
    $('albumBackBtn').addEventListener('click', leaveAlbum);
    $('albumGoBackBtn').addEventListener('click', leaveAlbum);
    $('albumShopBtn').addEventListener('click', () => {
      SFX.tap();
      ui.returnFromShop = 'album';
      switchView('shop');
    });
    $('albumFilterBar').querySelectorAll('.flt-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        SFX.tap();
        setAlbumFilter(btn.dataset.filter);
      });
    });
  }

  function handleBack() {
    if (Cine.isBusy()) { Cine.skip(); return true; }
    if ($('overlay').childElementCount) {
      const close = $('scoreReturn') || $('ovClose') || $('comicSkipBtn') || $('dispatchLaterBtn')
        || $('chapterSkipBtn') || $('lossBackMap');
      if (close) close.click();
      // 已赢的三选一和未领取的奖金必须由玩家自己确认。
      return true;
    }
    if (ui.view === 'home') return false;
    if (ui.view === 'battle') openBattleExitConfirm();
    else if (ui.view === 'shop') $('shopBackBtn').click();
    else if (ui.view === 'album') $('albumBackBtn').click();
    else switchView('home');
    return true;
  }

  async function boot() {
    window.addEventListener('game-save-error', () => toast('存档失败，请检查可用空间或浏览器的存储权限。', 5000));
    state = World.loadState();
    ensureExtendedFields();

    resizeStage();
    if (Cine && typeof Cine.mount === 'function') {
      Cine.mount($('stage'));
    }

    await Cards.loadImages('../web/assets/');
    SFX.load(state.sound || {});

    sim = new Phys.TableSim($('field'), { onShotSettled: handleShotSettled });
    mapRenderer = new MapRendererCtor($('mapCanvas'), {
      initialAct: state.act || 1,
      state,
      mapSrc: 'assets/world-map.webp',
      rivalsDir: 'assets/rivals/',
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
          collectPackCard(item);
          syncGlobalUI();
          if (item.shardResult?.type === 'star_up') {
            SFX.awaken();
            SFX.vibrate([25, 45, 35]);
          }
        }
      },
      onComplete: (items, meta) => {
        if (Array.isArray(items)) {
          for (const it of items) collectPackCard(it);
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
    window.gameBack = handleBack;
    window.gameSuspend = paused => {
      SFX.quiet(paused);
      if (paused && dragAim) {
        dragAim = null;
        sim.preview = null;
        setGaugeVisible(false);
      }
    };
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && handleBack()) event.preventDefault();
    });
    syncAudioButtons();
    syncGlobalUI();
    window.addEventListener('resize', resizeStage);

    // 暴露调试与全链路 QA 验收钩子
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
      openVictoryOverlay,
      openWinPotOverlay,
      openReputationOverlay,
      openDraftOverlay,
      openLossOverlay,
      openCardDetail,
      openPeelShowcase,
      openScatterBin,
      openBattleIntelOverlay
    };

    // 开机首屏直出封面（不播放刀锋斜扫），随后开启用户切屏斜扫
    switchView('home', { immediate: true });
    $('homeStartBtn').disabled = false;
    booted = true;
    startLoop();
  }

  boot();
})();
