/* 《这卡我炸定了》v5.0.0 · Persona 5 主机级视觉、6 套 60fps 过场与成绩感系统总装引擎
 * 完整串联：
 * - V4SFX (sfx.js · 含 7 个 P5 清脆高反差拟声)
 * - V4Cine (p5-cine.js · 6 套 60fps P5 电影级过场 + 勒索信排版 + 跳表计数)
 * - V4Cards (cards-v4.js · 28 张《炽灵纪元 · 潮兽卡》独立单图零扭曲 + 永久战痕烫印)
 * - V4Physics (physics-v4.js · 2.5D 物理井盖拍卡 + 顿帧/速度线/实操金靶引导)
 * - V4Packs (pack-v4.js · 分区阶梯卡池 + 0% SSR 泄露 + 锁态 PeelRitual)
 * - V4World (world-v4.js · S+/S/A/B 评级/生涯纪录/永久战痕/3×3 战利品黑墙/存档 v5)
 * - V4Story (story-v4.js · 9 人接地气老院子递增剧本/零裂缝单图立绘/贴吧活人热评)
 * - V4MapRenderer (map-render.js · 零裂缝单图头像与 S+/S/A/B 评级据点大地图)
 */
(function () {
  'use strict';

  const VERSION = '5.0.0';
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
  let cheerLaneIdx = 0;
  let booted = false;
  let lastVictoryReport = null;
  let activeVictoryCounters = [];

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
    tutorialStep: 0, // 0=关闭 | 1=翘边灌风 | 2=翡翠巧劲
    cutsceneActive: false,
    ended: false
  };

  const PACK_ART_SRC = {
    cheap5: 'assets/pack-v5-basic.webp',
    foil10: 'assets/pack-v5-foil.webp',
    street20: 'assets/pack-v5-mecha.webp'
  };

  const PACK_CAPS_SHORT = {
    cheap5: { stamp: '最高SR', strip: '五毛潮灵包上限 SR · 0阶伪标 · 绝无越级', sub: '主打 N/R/NR · 3张' },
    foil10: { stamp: '最高HR', strip: '一元闪膜包保底 NR+ · 上限 HR · 0阶伪标', sub: '保底 NR+ · 4张' },
    street20: { stamp: '最高UR·SP', strip: '秘藏机甲包保底 SR+ · 上限 UR·SP · SSR归天外擂', sub: '保底 SR+ · 4张' }
  };

  /* ==================== 通用工具、零裂缝单图辅助与 P5 拟声 ==================== */
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatMoney(mao) {
    return World.formatMoney(mao);
  }

  function playP5Click() {
    if (SFX && typeof SFX.p5Click === 'function') SFX.p5Click();
    else if (SFX) SFX.clack(false, 0.35);
  }

  function ransomHtml(text, accentIdx) {
    if (Cine && typeof Cine.toRansomHTML === 'function') {
      return Cine.toRansomHTML(text, accentIdx);
    }
    return escapeHtml(text);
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
    if (Cine && typeof Cine.resize === 'function') Cine.resize();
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
    if (SFX.isEnabled()) playP5Click();
    toast(SFX.isEnabled() ? '音效已开启' : '已静音', 1400);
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

    // 1. 电影海报级开机封面
    const titleHost = $('homeRansomTitle');
    if (titleHost && !titleHost.dataset.ransomReady) {
      titleHost.innerHTML = ransomHtml('这卡我炸定了', 3);
      titleHost.dataset.ransomReady = '1';
    }
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续开拍!' : '开拍!';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · ${World.ACTS[state.act || 1].name} · ${crowd}人围观`
      : '放学旧井盖 · 炸穿整条街';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // 2. 地图江湖名牌（点开查看 3×3 战利品黑墙）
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

    // 1 行动态院口热议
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

    const pendingDispatch = World.getPendingDispatch ? World.getPendingDispatch(state) : null;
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
        <h1>${ransomHtml(ch.title || '', 0)}</h1>
        ${ch.subtitle ? `<small>${escapeHtml(ch.subtitle)}</small>` : ''}
      </div>
      ${linesHtml ? `<div class="chapter-lines">${linesHtml}</div>` : ''}
      <button type="button" class="simple-btn sun wide" id="chapterNextBtn">翻页继续</button>
    </div>`;

    const finish = () => {
      World.markChapterSeen(state, ch.id);
      playP5Click();
      closeOverlay();
      if (typeof onDone === 'function') onDone();
    };

    $('chapterSkipBtn').addEventListener('click', finish);
    $('chapterNextBtn').addEventListener('click', finish);
  }

  // ③ 纯正 P5 预告信 / CALLING CARD 战书飞旋拍桌（零拉伸横图，高清独立单图 + 勒索信标题 + 3D 拍桌震屏纸屑）
  function openDispatchOverlay(dispatch) {
    if (!dispatch) return;
    const styleKey = dispatch.paperStyle || 'chalk';
    const av = typeof dispatch.avatarIdx === 'number' && dispatch.avatarIdx >= 0 ? dispatch.avatarIdx : 0;
    const headlineRansom = dispatch.nodeId === 'lid'
      ? `${dispatch.rival}喊你开拍!`
      : `${dispatch.rival}下战书!`;

    $('overlay').innerHTML = `<div class="dispatch-layer" id="dispatchLayer">
      <section class="dispatch-paper paper-${escapeHtml(styleKey)}" id="dispatchPaperCard">
        <div class="dispatch-banner-strip">
          <span>CALLING CARD // ${escapeHtml(dispatch.badge || '预告战书')}</span>
          <em>${escapeHtml(dispatch.kind || '踢馆')}</em>
        </div>
        <div class="dispatch-stamp" data-stamp="1">${escapeHtml(dispatch.stamp || dispatch.kind || '战书')}</div>
        <div class="dispatch-ransom-head">${ransomHtml(headlineRansom, 0)}</div>
        <div class="dispatch-head">
          <div class="dispatch-diamond-portrait">
            <img src="${escapeHtml(rivalPortraitUrl(av))}" alt="${escapeHtml(dispatch.rival || '')}">
          </div>
          <div class="dispatch-head-info">
            <h2>${escapeHtml(dispatch.title || `${dispatch.rival}递来战书！`)}</h2>
            <small>${escapeHtml(dispatch.place || '')}</small>
          </div>
        </div>
        <div class="dispatch-quote">「${escapeHtml(dispatch.quote || '')}」</div>
        <button type="button" class="simple-btn sun wide" id="dispatchAcceptBtn">${escapeHtml(dispatch.acceptText || '接下战书，立刻开拍!')}</button>
        <button type="button" class="simple-btn wide" id="dispatchLaterBtn">先去整备 / 选难度</button>
      </section>
    </div>`;

    const cardEl = $('dispatchPaperCard');
    if (Cine && typeof Cine.callingCardSlam === 'function') {
      Cine.callingCardSlam(cardEl, { accent: dispatch.paperMeta?.stampBg || '#E60012' });
    } else {
      SFX.telegraphWarn();
    }

    $('dispatchAcceptBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      playP5Click();
      closeOverlay();
      if (mapRenderer && dispatch.nodeId) mapRenderer.focusNode(dispatch.nodeId);
      if (dispatch.nodeId) {
        // 接下踢馆战书：立刻触发 ② P5 眼神斩 Cut-in，无缝落入井盖战前分镜与实拍！
        startBattle(dispatch.nodeId, false, { playIntro: true, playCutIn: true });
      }
    });

    $('dispatchLaterBtn').addEventListener('click', () => {
      World.markDispatchSeen(state, dispatch.id);
      playP5Click();
      closeOverlay();
      if (mapRenderer && dispatch.nodeId) mapRenderer.focusNode(dispatch.nodeId);
      toast('战书已收进书包，随时点据点应战或选豪赌！', 2200);
    });
  }

  /* ==================== P5 高反差破框双立绘漫画剧场（#comicLayer） ==================== */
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
        SFX.clack(true, 0.52);
        SFX.vibrate(22);
      } else {
        playP5Click();
      }

      // 左侧高清独立零缝对手单图 & 右侧透明底破框主角半身立绘（沈婆婆发言时切 aunt-shen.webp）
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

      const sfxHtml = f.sfxWord
        ? `<div class="comic-sfx-pop mood-${mood}">${escapeHtml(f.sfxWord)}</div>`
        : '';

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
        : `<div class="comic-foot"><span>${idx + 1} / ${total}</span><span class="comic-next">${idx + 1 < total ? '点屏继续' : '继续!'} <svg><use href="#next"></use></svg></span></div>`;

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
        <div class="comic-meta-row">
          <div class="comic-place">${escapeHtml(scene.place || '')}</div>
          <button type="button" class="comic-skip" id="comicSkipBtn">跳过</button>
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
          ${choicesHtml}
          ${footHtml}
        </div>
      </div>`;

      $('comicSkipBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        playP5Click();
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
        <h1 class="crown-title">${ransomHtml(crown.title || '', 0)}</h1>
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
        <div class="crown-icon-ring"><svg><use href="#star"></use></svg></div>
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
    playP5Click();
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
        toast('称霸梧桐老院子（打赢夏燃）即可推开北门！');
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
      playP5Click();
      ui.returnFromShop = 'map';
      switchView('shop');
      return;
    }

    if (!st.unlocked) {
      SFX.telegraphWarn();
      openLockedNodeOverlay(st);
      return;
    }

    playP5Click();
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
      <button type="button" class="simple-btn sun wide" id="lockedGoRec">去推荐据点</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('lockedGoRec').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      const rec = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(rec);
      openPreBattleOverlay(rec);
    });
  }

  function openLandmarkOverlay(lm) {
    playP5Click();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(lm.name)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc" style="color:#FFD43B">${escapeHtml(lm.subtitle)}</p>
      <div class="pre-quote">${escapeHtml(lm.teaser)}</div>
      <div class="card-callout">${escapeHtml(lm.unlockHint)}</div>
      <button type="button" class="simple-btn sun wide" id="lmCloseBtn">记下了</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('lmCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 五、P5「怪盗档案 · 3×3 手下败将战利品黑墙」（openReputationOverlay） ==================== */
  function openReputationOverlay() {
    playP5Click();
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
      return `<span class="tag-chip" style="--chip-c:${unlocked ? '#FFD43B' : '#585668'}">${meta.name}${unlocked ? '' : '·未悟'}</span>`;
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
      : `<p class="card-desc" style="margin:2px 0;text-align:left;color:#A9A6B2">赢局后三选一可得街区法宝</p>`;

    const trophyCellsHtml = wall.map((item) => {
      const sigCard = Cards.CARD_MAP[item.cardId];
      const sigName = sigCard ? sigCard.name : '招牌潮灵';
      if (item.defeated) {
        const gCls = trophyGradeCssClass(item.grade);
        return `<div class="trophy-cell">
          <div class="trophy-art-box">
            <span class="trophy-grade ${gCls}">${escapeHtml(item.grade || 'A')}</span>
            <img src="${escapeHtml(item.portrait || rivalPortraitUrl(item.avatarIdx))}" alt="${escapeHtml(item.rival)}">
            <span class="trophy-tape">已炸穿</span>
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
            <small>未征服</small>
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
        <h1>怪盗档案 · 战利品黑墙</h1>
        <button type="button" class="round mini" id="ovClose" aria-label="关闭档案"><svg><use href="#close"></use></svg></button>
      </header>
      <div class="p5-dossier-scroll scroll-area">
        <div class="dossier-hero-bar">
          <div class="dossier-hero-thumb">
            <img src="assets/v5-hero-victory.webp" alt="主角">
          </div>
          <div class="dossier-hero-meta">
            <div class="dossier-rank-title">${ransomHtml(rep.title, 0)}</div>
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
          <div class="dossier-rec-box"><b>${rec.bestShotDmg || 0}</b><small>单掌最高伤</small></div>
          <div class="dossier-rec-box"><b>${rec.bestStreak || 0}连</b><small>最高连炸</small></div>
          <div class="dossier-rec-box"><b>${rec.totalFlips || 0}</b><small>累计翻牌</small></div>
          <div class="dossier-rec-box"><b>${sPlusTotal}</b><small>S+ 神掌</small></div>
        </div>

        <div class="trophy-wall-head">
          <b>手下败将 · 战利品黑墙</b>
          <span>${trophySum.defeatedCount} / ${trophySum.total || 9} 已炸穿</span>
        </div>
        <div class="trophy-wall-grid">${trophyCellsHtml}</div>

        <div class="intel-block" style="margin-top:4px">
          <h2>已悟手法</h2>
          <div class="feature-row">${styleTags}</div>
        </div>
        <div class="intel-block">
          <h2>街区法宝 (${(state.relics || []).length}/${World.getRelicList().length})</h2>
          <div class="syn-list">${relicsHtml}</div>
        </div>
      </div>
    </div>`;

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 约战弹层（零裂缝独立对手单图 + 战痕手牌快选） ==================== */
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
    const bestGrade = st.bestGrade;
    let pickRisky = !!defaultRisky;
    let swapSlot = -1;

    const dispatchTagHtml = dispatch
      ? `<div class="pre-dispatch-wrap"><span class="pre-dispatch-tag">${escapeHtml(node.kid)} · ${escapeHtml(dispatch.kind || dispatch.stamp)}${bestGrade ? ` · 最高 ${escapeHtml(bestGrade)}` : ''}</span></div>`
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
        ${renderPortraitHtml(node.avatarIdx)}
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)} ${node.isBoss ? '<em class="badge" style="--g-col:#FFD43B;--g-ink:#E60012">首领</em>' : ''}</b>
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

      <button type="button" class="simple-btn sun wide" id="preStartBtn">蹲下开拍!</button>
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
            <span class="pre-hand-star">${entry.stars || 1}★</span>
            ${mat.tag ? `<span style="font-size:9px;color:${mat.color}">${mat.tag}</span>` : ''}
          </div>
          <b>${stats.atk}</b>
          <small>${escapeHtml(info.title)}</small>
        `;
        opt.addEventListener('click', () => {
          World.equipCardToHand(state, swapSlot, entry.cardId);
          playP5Click();
          swapSlot = -1;
          paintPreHand();
          paintSwapDrawer();
        });
        list.appendChild(opt);
      });
      $('preSwapClose').addEventListener('click', () => {
        playP5Click();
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
          scars: entry.scars,
          showAnomaly: true
        });
        btn.addEventListener('click', () => {
          playP5Click();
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
      $('preStartBtn').textContent = pickRisky ? '豪赌 · 蹲下开拍!' : '蹲下开拍!';
      $('preStartBtn').className = `simple-btn ${pickRisky ? 'danger' : 'sun'} wide`;
    };
    refreshRouteUI();

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('routeSafe').addEventListener('click', () => {
      pickRisky = false;
      playP5Click();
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
        playP5Click();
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
      const rawTutText = s === 1
        ? '拍翘边灌风：按住向后拉，瞄准金圈外侧松手！'
        : '翡翠巧劲：蓄力停在绿色区域松手，盯紧卡下闪烁血条斩翻！';
      $('battleTutText').textContent = String(rawTutText).replace(/^\s*\d+\s*\/\s*\d+\s*/, '');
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
      oil_fire: '#FF5533',
      water_volt: '#B87CFF',
      gap_cup: '#3CE8D5',
      iron_impact: '#FFB830',
      interrupt: '#3CE8D5',
      sweet: '#4AF0A8',
      multi_flip: '#FFD43B',
      kill: '#E60012',
      comeback: '#E60012',
      myth: '#FFD43B'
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
      myth: '炽灵!'
    };
    const col = toneMap[eventType] || '#FFD43B';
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
    playP5Click();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>漫画招式图解</h1>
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
          <b>1. 翘边灌风</b>
          <small>拍金圈翘边外侧<br>风口暴击 ×2.4</small>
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
          <b>2. 翡翠巧劲</b>
          <small>蓄力停进绿区松手<br>伤害暴涨稳斩翻</small>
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
          <b>3. 破红框断招</b>
          <small>优先翻红框阵眼<br>打断大招 +2毛</small>
        </div>

        <div class="guide-cell" style="--gc:#FFD43B">
          <div class="guide-svg-box" style="padding:3px">
            <div class="guide-school-pills">
              <span class="guide-sp" style="--sp-c:#3CE8D5">风·灌翘</span>
              <span class="guide-sp" style="--sp-c:#FF5533">火·炸油</span>
              <span class="guide-sp" style="--sp-c:#B87CFF">雷·导水</span>
              <span class="guide-sp" style="--sp-c:#FFB830">铁·撞厚</span>
            </div>
          </div>
          <b>4. 4 流派克制</b>
          <small>对地形切流派出牌<br>物理反应伤害翻倍</small>
        </div>
      </div>
      <button type="button" class="simple-btn sun wide" id="guideGotItBtn">秒懂，继续炸!</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('guideGotItBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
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
        rivalTag: cfg.isRisky ? 'ALL-IN // 豪赌' : (cfg.isBoss ? 'BOSS // 首领战' : 'CHALLENGER'),
        rivalImg: rivalPortraitUrl(cfg.avatarIdx),
        heroEyesImg: 'assets/v5-hero-eyes-cutin.webp',
        slogan: cfg.isRisky ? '押命拍翻!' : '拍定了!'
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
        playP5Click();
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
      pill.innerHTML = `<em>${entry.stars || 1}★</em><b>${stats.atk}</b>`;
      btn.appendChild(pill);

      btn.addEventListener('click', () => {
        state.activeSlot = idx;
        playP5Click();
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
      if (ui.view !== 'battle' || sim.simulating || battle.ended || battle.cutsceneActive || Cine?.isBusy?.()) return;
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

      // 首通演完整活人打脸分镜；重复刷图自动精简为 2 帧短平快，不拖节奏
      const postScene = postSceneRaw
        ? {
            ...postSceneRaw,
            frames: winInfo.isFirstClear
              ? postSceneRaw.frames
              : (postSceneRaw.frames || []).slice(0, 2)
          }
        : null;

      lastVictoryReport = {
        nodeId: battle.nodeId,
        cfg,
        winInfo,
        potRes,
        battleStats,
        postScene
      };

      const firstRivalFrame = postSceneRaw?.frames?.find((f) => f.role === 'rival') || postSceneRaw?.frames?.[0];
      const rawLoser = firstRivalFrame?.text || cfg.winLine || '';
      const loserLine = rawLoser
        ? `${cfg.kid}：「${rawLoser.length > 34 ? rawLoser.slice(0, 34) + '…' : rawLoser}」`
        : '';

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
          title: '炸穿全场!',
          sub: 'ALL-OUT FLIP // 拍翻清桌',
          heroImg: 'assets/v5-hero-victory.webp',
          loserLine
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
      $('kidBubble').textContent = `${kid}：「那道炽焰虚影是什么？！这卡绝不简单！」`;
    } else if (synIds.includes('gap_cup')) {
      $('kidBubble').textContent = `${kid}：「风吹翘边 ×2.4！这掌风太狠！」`;
    } else if (stats.sweet) {
      $('kidBubble').textContent = `${kid}：「巧劲暴击！手感太准了！」`;
    } else if (shotFlips >= 2) {
      $('kidBubble').textContent = `${kid}：「一拍连翻 ${shotFlips} 张，还剩 ${left} 张！」`;
    } else if (stats.priedCount > 0) {
      $('kidBubble').textContent = `${kid}：「边角被撬翘了，小心被灌风！」`;
    } else if (shotFlips === 0) {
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

  /* ==================== ⑤ P5 动感 1 屏战后成绩结算剧场（核心拉满成绩感！） ==================== */
  function stopVictoryCounters(commitFinal = true) {
    if (!activeVictoryCounters.length) return;
    const list = activeVictoryCounters.slice();
    activeVictoryCounters = [];
    list.forEach((h) => {
      try { if (h && typeof h.cancel === 'function') h.cancel(commitFinal); } catch (_) {}
    });
  }

  function buildFallbackVictoryReport() {
    if (lastVictoryReport) return lastVictoryReport;
    const nodeId = battle.nodeId || state.lastBattleNodeId || 'lid';
    const cfg = World.buildBattleConfig(nodeId, false);
    const rep = World.getReputationInfo(state.reputation || 0);
    const crowd = World.getCrowdCount ? World.getCrowdCount(state) : (state.crowdCount || 5);
    const gradeInfo = World.evaluateBattleGrade
      ? World.evaluateBattleGrade({ shotsLeft: 2, shotsMax: 5, shotsUsed: 3, sweetHits: 2, maxSingleFlip: 2, maxShotDmg: 128, synergyCount: 1 })
      : { grade: 'S', label: '绝杀', badges: ['巧劲神掌', '双飞连翻'] };
    const hotComments = Story?.getHotComments ? Story.getHotComments(nodeId, { grade: gradeInfo.grade }) : [];
    return {
      nodeId,
      cfg,
      winInfo: {
        nodeId,
        isFirstClear: false,
        repEarned: cfg.rewardRep || 18,
        reputationInfo: rep,
        rankUp: null,
        prevCrowdCount: Math.max(0, crowd - 5),
        crowdCount: crowd,
        crowdDelta: 5,
        newlyUnlockedStyles: [],
        craftJustUnlocked: false,
        act2JustUnlocked: false,
        resonanceUpdates: [],
        crownEvent: null,
        gradeInfo,
        isNewBestGrade: true,
        newRecords: ['bestShotDmg'],
        scarUpdate: null,
        hotComments
      },
      potRes: {
        mao: Math.max(cfg.rewardMao || 5, state.pot?.mao || 0),
        packPts: Math.max(cfg.rewardPackPts || 25, state.pot?.packPts || 0),
        streak: Math.max(1, state.pot?.streak || 1),
        mult: Math.max(1.0, state.pot?.mult || 1.0),
        nextMult: World.getPotMultiplier((state.pot?.streak || 1) + 1)
      },
      battleStats: {
        shotsUsed: 3,
        shotsLeft: 2,
        shotsMax: 5,
        sweetHits: 2,
        maxSingleFlip: 2,
        maxShotDmg: 128,
        synergyCount: 1,
        interrupted: 0,
        flipsTotal: 3,
        bonusMao: 0
      }
    };
  }

  function openVictoryOverlay(cfgArg, winInfoArg, potResArg, battleStatsArg) {
    stopVictoryCounters(false);
    const fb = (!cfgArg || !winInfoArg || !potResArg) ? buildFallbackVictoryReport() : null;
    const cfg = cfgArg || fb.cfg;
    const winInfo = winInfoArg || fb.winInfo;
    const potRes = potResArg || fb.potRes;
    const bStats = battleStatsArg || fb?.battleStats || {
      shotsUsed: Math.max(1, battle.shotsUsed),
      shotsLeft: Math.max(0, battle.shotsLeft),
      shotsMax: battle.shotsMax || cfg.maxShots || 5,
      sweetHits: battle.sweetHits || 0,
      maxSingleFlip: battle.maxSingleFlip || 1,
      maxShotDmg: battle.maxShotDmg || 0,
      synergyCount: battle.synergyCount || 0,
      flipsTotal: battle.flipsTotal || 0
    };

    const gradeInfo = winInfo.gradeInfo || { grade: 'A', label: '狠人', badges: ['破阵过关', '手感在线'] };
    const gradeCode = gradeInfo.grade || 'A';
    const newRecords = Array.isArray(winInfo.newRecords) ? winInfo.newRecords : [];
    const sweetPct = Math.min(100, Math.round(((bStats.sweetHits || 0) / Math.max(1, bStats.shotsUsed || 1)) * 100));
    const maxShotDmg = Math.max(0, Math.round(bStats.maxShotDmg || gradeInfo.breakdown?.maxShotDmg || 0));
    const maxSingleFlip = Math.max(1, Math.round(bStats.maxSingleFlip || gradeInfo.breakdown?.maxSingleFlip || 1));
    const rep = winInfo.reputationInfo || World.getReputationInfo(state.reputation || 0);
    const prevCrowd = Math.max(0, Math.round(winInfo.prevCrowdCount ?? Math.max(0, (winInfo.crowdCount || 0) - (winInfo.crowdDelta || 0))));
    const crowdNow = Math.max(prevCrowd, Math.round(winInfo.crowdCount ?? (World.getCrowdCount ? World.getCrowdCount(state) : 0)));
    const crowdDelta = Math.max(0, crowdNow - prevCrowd);

    // 提炼 1 条院口/贴吧活人热评
    const comments = (Array.isArray(winInfo.hotComments) && winInfo.hotComments.length)
      ? winInfo.hotComments
      : (Story?.getHotComments ? Story.getHotComments(winInfo.nodeId || cfg.nodeId || battle.nodeId, {
          rival: cfg.kid,
          grade: gradeCode,
          risky: !!cfg.isRisky,
          maxSingleFlip,
          maxShotDmg,
          newRecords
        }) : []);
    const hotComment = comments.find((c) => c && c.hot && c.tag !== '置顶') || comments[1] || comments[0] || null;

    // 提炼解锁与永久战痕快讯
    const newsItems = [];
    if (winInfo.newlyUnlockedStyles && winInfo.newlyUnlockedStyles.length) {
      for (const s of winInfo.newlyUnlockedStyles) {
        const meta = World.STYLE_META[s];
        newsItems.push(`领悟手法<b>「${escapeHtml(meta ? meta.name : s)}」</b>`);
      }
    }
    if (winInfo.craftJustUnlocked) {
      ensureExtendedFields();
      World.saveState(state);
      newsItems.push('解锁<b>4 种手工改卡</b>');
    }
    if (winInfo.act2JustUnlocked) {
      newsItems.push('推开北门！解锁第二幕<b>「青藤街区」</b> · 二阶 UR 解禁');
    }
    const readyNow = (winInfo.resonanceUpdates || []).filter((u) => u.justBecameReady);
    if (readyNow.length) {
      const def = Cards.CARD_MAP[readyNow[0].cardId];
      newsItems.push(`残卡<b>「${escapeHtml(def?.fakeName || '灰壳残麟')}」</b>共鸣已满，回卡册撕壳觉醒！`);
    }
    if (winInfo.scarUpdate && winInfo.scarUpdate.newBossKill) {
      const sDef = Cards.CARD_MAP[winInfo.scarUpdate.cardId];
      const sEntry = getEntry(winInfo.scarUpdate.cardId);
      const sTitle = sDef ? Cards.displayInfo(sDef, sEntry?.peelStage || 0).title : '主力卡';
      newsItems.push(`战痕铭刻：<b>《${escapeHtml(sTitle)}》</b>永久烫印斩落 ${escapeHtml(winInfo.scarUpdate.newBossKill)}`);
    }

    const badgesHtml = (gradeInfo.badges || []).slice(0, 3)
      .map((b) => `<span class="p5-vic-badge-chip">${escapeHtml(b)}</span>`).join('');

    const recNextId = World.getRecommendedNodeId(state);
    const nextNode = World.NODE_MAP[recNextId] || World.NODE_MAP[battle.nodeId] || World.NODES[0];
    const nextMult = potRes.nextMult || World.getPotMultiplier((potRes.streak || 1) + 1);

    const commentHtml = hotComment
      ? `<div class="p5-vic-comment">
          <div class="p5-vic-comment-head">
            <em>${escapeHtml(hotComment.tag || '热评')}</em>
            <span>${escapeHtml(hotComment.author || '院口目击者')}</span>
            <b>赞 ${hotComment.likes || 99}</b>
          </div>
          <p>${escapeHtml(hotComment.text || '')}</p>
        </div>`
      : '';

    const newsHtml = newsItems.length
      ? `<div class="p5-vic-news">${newsItems.slice(0, 2).join(' · ')}</div>`
      : '';

    $('overlay').innerHTML = `<div class="p5-victory-layer" id="p5VictoryLayer">
      <div class="p5-vic-starburst" aria-hidden="true"></div>
      <div class="p5-vic-slash-bg" aria-hidden="true"></div>
      <img class="p5-vic-hero" src="assets/v5-hero-victory.webp" alt="">

      <div class="p5-vic-content">
        <div class="p5-vic-header">
          <div class="p5-vic-banner">
            <span class="p5-vic-kicker">STAGE CLEAR // 据点制霸</span>
            <div class="p5-vic-title-wrap">${ransomHtml(`${cfg.kid}认输!`, 0)}</div>
            <div class="p5-vic-sub">${escapeHtml(cfg.place || '')} · ${bStats.shotsUsed} 拍清桌</div>
          </div>
          <div class="p5-grade-wrap ${gradeCssClass(gradeCode)}">
            ${winInfo.isNewBestGrade ? '<span class="p5-grade-newbest">NEW BEST!</span>' : ''}
            <div class="p5-grade-diamond"></div>
            <span class="p5-grade-letter">${escapeHtml(gradeCode)}</span>
            <span class="p5-grade-label">${escapeHtml(gradeInfo.label || '制霸')}</span>
          </div>
        </div>

        <div class="p5-vic-badges">${badgesHtml}</div>

        <div class="p5-vic-stats">
          <div class="p5-stat-row">
            ${newRecords.includes('bestShotDmg') ? '<span class="p5-rec-stamp">NEW RECORD!</span>' : ''}
            <span class="p5-stat-lbl">一掌最高伤</span>
            <div class="p5-stat-val-wrap">
              <b class="p5-stat-num gold" id="vicNumDmg">0</b>
              <span class="p5-stat-sub">MAX DMG</span>
            </div>
          </div>

          <div class="p5-stat-row">
            ${newRecords.includes('bestSingleFlip') ? '<span class="p5-rec-stamp">NEW RECORD!</span>' : ''}
            <span class="p5-stat-lbl">巧劲率 / 连翻</span>
            <div class="p5-stat-val-wrap">
              <b class="p5-stat-num cyan" id="vicNumSweet">0%</b>
              <span class="p5-stat-sub">单拍最高 ${maxSingleFlip} 翻</span>
            </div>
          </div>

          <div class="p5-stat-row">
            <span class="p5-stat-lbl">围观人数飙升</span>
            <div class="p5-stat-val-wrap">
              <b class="p5-stat-num" id="vicNumCrowd">${prevCrowd}人</b>
              <span class="p5-stat-sub">${crowdDelta > 0 ? `+${crowdDelta}人沸腾` : '全员膜拜'}</span>
            </div>
          </div>

          <div class="p5-stat-row">
            <div class="p5-stat-row-top">
              <span class="p5-stat-lbl">声望 · ${escapeHtml(rep.title)} (+${winInfo.repEarned || 0})</span>
              ${winInfo.rankUp
                ? `<span class="p5-rankup-stamp">RANK UP!</span>`
                : `<span class="p5-stat-sub">${rep.progressPct || 0}%</span>`}
            </div>
            <div class="p5-vic-rep-track"><i id="vicRepFill" style="width:${winInfo.rankUp ? 100 : (rep.progressPct || 0)}%"></i></div>
          </div>

          <div class="p5-stat-row">
            ${newRecords.includes('bestStreak') ? '<span class="p5-rec-stamp">NEW RECORD!</span>' : ''}
            <span class="p5-stat-lbl">彩池 ×${(potRes.mult || 1).toFixed(1)} (${potRes.streak || 1}连炸)</span>
            <div class="p5-stat-val-wrap">
              <b class="p5-stat-num gold" id="vicNumPot">0毛</b>
              <span class="p5-stat-sub">赠包 +${potRes.packPts || 0}</span>
            </div>
          </div>
        </div>

        <div class="p5-vic-bottom-stack">
          ${commentHtml}
          ${newsHtml}
          <div class="p5-vic-actions">
            <button type="button" class="simple-btn ivory" id="winCashOut">落袋揣兜 (${formatMoney(potRes.mao)})</button>
            <button type="button" class="simple-btn sun" id="winPressLuck">押命冲 ×${nextMult.toFixed(1)} · ${escapeHtml(nextNode.shortName || nextNode.name)}</button>
          </div>
          <div class="p5-vic-tap-hint">轻触空白处快进数字跳表 · 败北未落袋彩池清零</div>
        </div>
      </div>
    </div>`;

    // 巨型评级章砸落音效 + 震屏微抖
    setTimeout(() => {
      if ($('p5VictoryLayer')) {
        if (SFX?.p5Stamp) SFX.p5Stamp();
        SFX?.vibrate?.(24);
        const stEl = $('stage');
        if (stEl) {
          stEl.classList.remove('p5-stage-shake');
          void stEl.offsetWidth;
          stEl.classList.add('p5-stage-shake');
          setTimeout(() => stEl.classList.remove('p5-stage-shake'), 210);
        }
      }
    }, 150);

    // 60fps 错位战绩数字跳表
    const runCount = (el, from, to, ms, fmt) => {
      if (!el) return;
      if (Cine && typeof Cine.animateCount === 'function') {
        const handle = Cine.animateCount(el, from, to, ms, fmt, { sound: true });
        activeVictoryCounters.push(handle);
      } else {
        el.textContent = fmt ? fmt(to) : String(Math.round(to));
      }
    };
    runCount($('vicNumDmg'), 0, maxShotDmg, 520, (v) => String(Math.round(v)));
    runCount($('vicNumSweet'), 0, sweetPct, 460, (v) => `${Math.round(v)}%`);
    runCount($('vicNumCrowd'), prevCrowd, crowdNow, 580, (v) => `${Math.round(v)}人`);
    runCount($('vicNumPot'), 0, potRes.mao || 0, 620, (v) => formatMoney(Math.round(v)));

    // 点击空白区快进数字跳表
    $('p5VictoryLayer').addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      stopVictoryCounters(true);
    });

    const isMajorCrown = Boolean(winInfo.crownEvent && (winInfo.nodeId === 'court' || winInfo.nodeId === 'palace'));
    const finishAfterDraft = (goNextBattle) => {
      const finalizeNav = () => {
        closeOverlay();
        if (!goNextBattle || winInfo.act2JustUnlocked || (World.getPendingDispatch && World.getPendingDispatch(state)) || (World.getPendingChapter && World.getPendingChapter(state))) {
          switchView('map');
        } else {
          openPreBattleOverlay(nextNode.id, false);
        }
      };
      if (isMajorCrown) {
        openCrownOverlay(winInfo.crownEvent, finalizeNav);
      } else {
        finalizeNav();
      }
    };

    $('winCashOut').addEventListener('click', () => {
      stopVictoryCounters(true);
      const banked = bankPotAndGrantTickets();
      SFX.bankPot();
      const extraMsg = banked.bonusPacks > 0
        ? `落袋 ${formatMoney(banked.bankedMao)} · 获免费赠包 ×${banked.bonusPacks}！`
        : `彩池 ${formatMoney(banked.bankedMao)} 已揣兜！`;
      toast(extraMsg, 2600);
      openDraftOverlay(() => finishAfterDraft(false));
    });

    $('winPressLuck').addEventListener('click', () => {
      stopVictoryCounters(true);
      playP5Click();
      openDraftOverlay(() => finishAfterDraft(true));
    });
  }

  // 保留旧函数别名兼容外部调试钩子
  function openWinPotOverlay(cfg, winInfo, potRes) {
    openVictoryOverlay(cfg, winInfo, potRes);
  }

  /* ==================== 弹层 3：三选一构筑（贯通叠卡升星与战痕预览） ==================== */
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
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:${ch.color || '#FFD43B'}"><svg><use href="#wrench"></use></svg></div></div>`;
      } else if (ch.relicId) {
        const relObj = World.getRelicById(ch.relicId) || { id: ch.relicId, color: ch.color || '#3CE8D5' };
        visualHtml = `<div class="draft-visual">${renderRelicIconHtml(relObj, 46)}</div>`;
      } else {
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:#3CE8D5"><svg><use href="#star"></use></svg></div></div>`;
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
        <svg style="color:#E60012;flex-shrink:0"><use href="#next"></use></svg>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>战后三选一</h1>
      <p class="draft-sub">挑 1 项战利品带走变强</p>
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
            scars: entry?.scars,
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

  /* ==================== 弹层 4：败北弹层（1秒极速重拍） ==================== */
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

      <button type="button" class="simple-btn sun wide" id="lossQuickRetry">1 秒重拍!</button>
      <button type="button" class="simple-btn wide" id="lossBackMap">回地图整备</button>
    </section></div>`;

    $('lossQuickRetry').addEventListener('click', () => {
      closeOverlay();
      SFX.clack(true, 0.5);
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
    });
    $('lossBackMap').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 战斗法宝与 4 大物理反应速查弹层 ==================== */
  function openBattleIntelOverlay() {
    playP5Click();
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    const relicsHtml = relics.length
      ? relics.map((r) => `<div class="syn-row">
          ${renderRelicIconHtml(r, 32)}
          <div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div>
        </div>`).join('')
      : `<p class="card-desc" style="margin:2px 0 6px;text-align:left;color:#A9A6B2">暂无法宝（三选一获得）</p>`;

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
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  function openBattleExitConfirm() {
    if (battle.shotsUsed === 0 || battle.ended) {
      playP5Click();
      switchView('map');
      return;
    }
    playP5Click();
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
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('stayBattle').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('confirmLeave').addEventListener('click', () => {
      playP5Click();
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 沈婆婆高反差实景小卖部（裸摆实景木桌 + 尖角漫画气泡） ==================== */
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
      : { tag: '红白雨棚老江湖', text: '放学啦？五毛《炽灵纪元》码齐了，一毛筐刚倒进新残卡！' };
    if (opts.cycle && lineObj?.text === curText && Story?.getAuntShenLine) {
      state.rumorIdx = prevRumor + ui.auntTalkSeed + 1;
      lineObj = Story.getAuntShenLine(state, { context: 'default', type: 'default', cycle: true, excludeText: curText });
    }
    if (opts.cycle) {
      state.rumorIdx = prevRumor;
    }

    $('auntSpeechText').textContent = lineObj.text || '';
    $('auntMoodTag').textContent = isIntro ? '开张指引' : (lineObj.tag || '红白雨棚老江湖');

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
          ${!unlocked ? `<span class="pack-kraft-seal">称霸老院子解锁</span>` : ''}
        </div>
        <b class="counter-pack-name">${escapeHtml(pk.name)}</b>
        <small class="counter-pack-sub">${escapeHtml(cap.sub)}</small>
      </button>`;
    }).join('');

    row.querySelectorAll('[data-buy-pack]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.buyPack) || 0;
        playP5Click();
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
        scars: entry?.scars,
        showAnomaly: true
      });
      const lbl = document.createElement('span');
      lbl.textContent = out.tag;
      btn.appendChild(cv);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => { playP5Click(); openCardDetail(def.id); });
      strip.appendChild(btn);
    });
  }

  function buyAndTearPackByIdx(idx) {
    const pk = Packs.PACK_TYPES[idx] || Packs.PACK_TYPES[0];
    const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
    if (!unlocked) {
      SFX.telegraphWarn();
      refreshAuntShenBar('after_lid', { shake: true });
      toast('先在傍晚篮球场打赢夏燃，称霸老院子即可解锁秘藏包！');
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
          $('packPeelShortcut').textContent = canPeelNow ? '去撕壳觉醒' : '查看残卡';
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

  /* ==================== 铁皮改卡盒快捷改装弹窗 ==================== */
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
        ${entry.modId ? `<button type="button" id="tbUnequipBtn">卸下改卡</button>` : `<small style="color:#3CE8D5">${unlockedSet.size}/4 已解锁</small>`}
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
      Cards.paintPreview(cv, cDef, {
        peelStage: e.peelStage || 0,
        stars: e.stars || 1,
        modId: e.modId,
        scars: e.scars,
        showAnomaly: true
      });
      const nm = document.createElement('b');
      nm.textContent = cInfo.title;
      const sm = document.createElement('small');
      sm.textContent = `力 ${st.atk}`;
      b.appendChild(cv);
      b.appendChild(nm);
      b.appendChild(sm);
      b.addEventListener('click', () => {
        playP5Click();
        openModToolboxOverlay(e.cardId);
      });
      row.appendChild(b);
    });

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('tbDoneBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });

    if ($('tbUnequipBtn')) {
      $('tbUnequipBtn').addEventListener('click', () => {
        entry.modId = null;
        World.saveState(state);
        playP5Click();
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
          playP5Click();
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

  /* ==================== 书包卡册（全部 + 4 流派 + 伪标筛选 + 全量战痕烫印） ==================== */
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
          if (r) { playP5Click(); toast(`${r.name}：${r.desc}`, 2600); }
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
      grid.innerHTML = `<div class="album-empty">该流派暂未收录潮灵卡，去沈婆婆小卖部撕两包吧！</div>`;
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

        btn.addEventListener('click', () => { playP5Click(); openCardDetail(entry.cardId); });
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
      b.addEventListener('click', () => { playP5Click(); openCardDetail(entry.cardId); });
      crew.appendChild(b);
    });
  }

  /* ==================== 弹层 5：卡详「透明变强工作台」+ 永久实战战痕条 ==================== */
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

    // 简洁 1 行「实战战痕」展示
    const sc = entry.scars || { bossKills: [], totalFlips: 0, bestDmg: 0 };
    const kills = Array.isArray(sc.bossKills) ? sc.bossKills.filter(Boolean) : [];
    const totalFlips = Math.max(0, Number(sc.totalFlips) || 0);
    const bestDmg = Math.max(0, Number(sc.bestDmg) || 0);
    const hasScars = kills.length > 0 || totalFlips > 0 || bestDmg > 0;
    const scarParts = [];
    if (kills.length > 0) scarParts.push(`已斩落：${kills.slice(0, 3).join('、')}${kills.length > 3 ? '等' : ''}`);
    if (totalFlips > 0) scarParts.push(`累计翻牌 ${totalFlips}`);
    if (!kills.length && bestDmg > 0) scarParts.push(`单掌最高 ${bestDmg}`);
    const scarHtml = hasScars
      ? `<div class="scar-banner"><em>实战战痕</em><span>${escapeHtml(scarParts.join(' · '))}</span></div>`
      : `<div class="scar-banner pristine"><em>实战战痕</em><span>尚未开锋 · 带卡拍翻对手即可铭刻永久击坠星标</span></div>`;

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
      <div class="star-tip-note">拆包 / 三选一得同名潮灵卡自动升星</div>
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
        ${entry.modId ? `<button type="button" id="unequipModBtn">卸下改卡</button>` : `<small style="color:#A9A6B2">点选一键装卸</small>`}
      </div>
      <div class="mod-grid-4">${modGridHtml}</div>
    `;

    let fakeSectionHtml = '';
    if (def.isFake) {
      const stageMetaLabels = ['初始', '梧桐老院子', '青藤街区', '天外擂·锁'];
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
          <div class="res-note">${escapeHtml(peelCheck.allowed ? `共鸣已满！立刻亲手擦壳破封升至 ${unlockRule.grade}` : peelCheck.reason)}</div>
        </div>`;

        if (peelCheck.allowed) {
          peelBtnHtml = `<button type="button" class="simple-btn sun wide" id="detailPeel">撕壳觉醒 · 升至 ${unlockRule.grade}!</button>`;
        } else {
          const shortLockBtn = peelCheck.lockedBy === 'act2'
            ? '称霸老院子进街区解锁 2 阶 UR'
            : `共鸣 ${curRes}/${target} 未满 · 带卡出战解锁`;
          peelBtnHtml = `<button type="button" class="simple-btn locked-ssr wide" id="detailPeel" disabled>
            <svg><use href="#lock"></use></svg>
            <span>${escapeHtml(shortLockBtn)}</span>
          </button>`;
        }
      }

      fakeSectionHtml = `<div class="peel-evo-box">
        <div class="detail-section-title" style="margin-top:0">
          <span>零号伪标 4 阶分幕进化图</span>
          <small style="color:#FFD43B">当前 ${peelStage} 阶</small>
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
      ${scarHtml}
      ${starSectionHtml}
      ${modSectionHtml}
      ${fakeSectionHtml}

      <div class="detail-section-title"><span>井盖出战首发槽位</span><small style="color:#FFD43B">${curSlot >= 0 ? `首发 ${curSlot + 1} 号位` : '未上场'}</small></div>
      <div class="slot-picker">
        ${[0, 1, 2].map((i) => `<button type="button" class="slot-btn ${curSlot === i ? 'active' : ''}" data-slot="${i}">首发 ${i + 1}</button>`).join('')}
      </div>
    </section></div>`;

    Cards.paintPreview($('detailCanvas'), def, {
      peelStage,
      stars,
      modId: entry.modId,
      scars: entry.scars,
      showAnomaly: true
    });
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });

    $('overlay').querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        World.equipCardToHand(state, idx, cardId);
        playP5Click();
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
        playP5Click();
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
          playP5Click();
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
      $('detailPeel').addEventListener('click', () => {
        playP5Click();
        openPeelShowcase(cardId);
      });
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
      ? '普通潮灵纸卡约 3g；超 11g 带裂纹发烫的就是零号伪标残卡。'
      : sel.intuitionHint;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>一毛散卡筐</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="bin-tray" id="binTray"></div>
      <div class="bin-note"><b>${escapeHtml(title)}</b><p>${escapeHtml(desc)}</p></div>
      <div class="btn-row">
        <button type="button" class="simple-btn sun" style="flex:1.4" id="binBuy" ${!sel ? 'disabled' : ''}>${sel?.isFake ? '1 毛捡漏淘走!' : '1 毛买下'}</button>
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
        else playP5Click();
        renderBinOverlay();
      });
      tray.appendChild(b);
    });

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('binRefresh').addEventListener('click', () => { playP5Click(); openScatterBin(); });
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
        playP5Click();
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
        <h1 id="peelHead">撕裂伪标假壳</h1>
      </div>
      <div class="peel-host"><canvas id="peelCanvas"></canvas></div>
      <div class="peel-bar"><i id="peelFill"></i></div>
      <p class="peel-msg" id="peelMsg">即将觉醒：${def.stages[toSt].grade} · ${escapeHtml(def.stages[toSt].title)}</p>
      <div class="peel-actions">
        <button type="button" class="simple-btn" id="peelQuick">快速擦净</button>
        <button type="button" class="simple-btn sun hidden" id="peelEquipGo">装入首发!</button>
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
        if (sub) sub.textContent = '炽焰电弧已现 · 马上撕裂假面觉醒！';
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
            ? '二阶 UR 需称霸老院子进青藤街区攒满共鸣'
            : '终极 SSR 真身静待「云端天外擂 · 国运之战」';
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
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('peelQuick').addEventListener('click', () => {
      playP5Click();
      if (peelRitual) peelRitual.instantComplete();
    });
    $('peelEquipGo').addEventListener('click', () => {
      playP5Click();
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
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('cancelReset').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('confirmReset').addEventListener('click', () => {
      playP5Click();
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
    stopVictoryCounters(false);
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
      playP5Click();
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
      playP5Click();
      ui.returnFromShop = 'map';
      switchView('shop');
    });
    $('mapAlbumBtn').addEventListener('click', () => {
      playP5Click();
      ui.returnFromAlbum = 'map';
      switchView('album');
    });
    $('mapAudioBtn').addEventListener('click', toggleAudio);
    $('mapHomeBtn').addEventListener('click', () => {
      playP5Click();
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
      playP5Click();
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
      if (sim.simulating || battle.cutsceneActive || Cine?.isBusy?.()) return;
      SFX.clack(true, 0.45);
      startBattle(battle.nodeId, battle.isRisky, { playIntro: false, playCutIn: false });
      toast('1 秒重拍！', 1200);
    });
    $('battleExitBtn').addEventListener('click', openBattleExitConfirm);
    $('activeCardInfo').addEventListener('click', () => {
      if (battle.cutsceneActive || Cine?.isBusy?.()) return;
      playP5Click();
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
        playP5Click();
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
      playP5Click();
      if (ui.shopMode !== 'browse') {
        ui.shopMode = 'browse';
        renderShopView();
        return;
      }
      switchView(ui.returnFromShop || 'map');
    });

    $('auntShenBar').addEventListener('click', () => {
      playP5Click();
      refreshAuntShenBar('enter', { cycle: true, shake: true });
    });

    $('openBinBtn').addEventListener('click', () => {
      playP5Click();
      markShopIntroDoneIfNeeded();
      openScatterBin();
    });

    $('openModBoxBtn').addEventListener('click', () => {
      playP5Click();
      markShopIntroDoneIfNeeded();
      openModToolboxOverlay();
    });

    $('packActionBtn').addEventListener('click', () => {
      if (packExp && packExp.phase !== 'preview') {
        playP5Click();
        packExp.quickAction();
      }
    });

    $('packAgainBtn').addEventListener('click', () => {
      playP5Click();
      buyAndTearPackByIdx(ui.packIdx);
    });

    $('packReturnCounterBtn').addEventListener('click', () => {
      playP5Click();
      ui.shopMode = 'browse';
      refreshAuntShenBar('enter');
      renderShopView();
    });

    $('packPeelShortcut').addEventListener('click', () => {
      if (!ui.lastFoundFakeId) return;
      playP5Click();
      if (World.canPeelFake(state, ui.lastFoundFakeId).allowed) {
        openPeelShowcase(ui.lastFoundFakeId);
      } else {
        openCardDetail(ui.lastFoundFakeId);
      }
    });

    // Album events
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

  async function boot() {
    state = World.loadState();
    ensureExtendedFields();

    resizeStage();
    if (Cine && typeof Cine.mount === 'function') {
      Cine.mount($('stage'));
    }

    await Cards.loadImages('../web/assets/');
    SFX.load('../web/assets/');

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
    booted = true;
    startLoop();
  }

  boot();
})();
