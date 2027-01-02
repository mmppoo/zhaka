/* 《这卡我炸定了》v8.1.0 · 极简高重点 UI × 真·小丑牌抽牌选牌消耗循环 · 总控引擎
 * 核心架构：
 * 1. 开局 0 黑屏弹窗直接撕开第 1 包，认出古人名将直入 1-1 井盖战场
 * 2. 真·《小丑牌》手牌状态机：10+ 张出战牌库洗牌 -> 抽满 6 张手牌 -> 点选 1~5 张凑阵营 -> 换牌重抽 / 拉线拍出消耗进弃牌堆并自动补抽
 * 3. 极简双色大计分块：[蓝框：战力] × [红框：倍数] = 总伤害，选中手牌与已带宝物从左到右依次弹跳加分
 * 4. 全界面 100% 大白话：3 层战前卡、极简胜利页、极简三选一、按需展示宝物栏
 */
(function () {
  'use strict';

  const VERSION = '8.1.0';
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
    albumTrimMode: false,
    selectedTrayIdx: -1,
    zoomMode: 'act1'
  };

  // 单局战斗实时运行态（含真·《小丑牌》抽牌堆 / 6张手牌 / 弃牌堆 / 1~5张点选 / 换牌次数）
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
    discardsMax: 3,
    discardsLeft: 3,
    deckUidSeq: 0,
    totalDeckSize: 10,
    drawPile: [],
    handCards: [],
    discardPile: [],
    selectedUids: [],
    playingUids: [],
    combo: 0,
    qi: 0,
    style: 'cup',
    flipsTotal: 0,
    interruptsTotal: 0,
    maxShotDmg: 0,
    sweetHits: 0,
    maxSingleFlip: 0,
    hunterUsed: false,
    bonusPotMao: 0,
    cardContributions: {},
    tutorialStep: 0, // 0=关闭 | 1=拉线拍卡 | 2=点废卡认出真名 | 3=换牌凑同阵营
    zhugeAwakenedInTut: false,
    tallyAnimating: false,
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

  function toast(msg, ms = 2200) {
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
        facShort: '散卡',
        facName: '散卡',
        facColor: '#8C92A4',
        roleId: 'none',
        roleShort: '战',
        roleName: '',
        isWild: false,
        assistDesc: ''
      };
    }
    const disguised = Boolean(def.isDisguisedCard || def.isFake);
    if (disguised && !awakened) {
      return {
        isUnawakened: true,
        facId: 'none',
        facShort: '认出真名',
        facName: '未认出废卡',
        facColor: '#FFD43B',
        roleId: 'none',
        roleShort: '废',
        roleName: '未认出',
        isWild: false,
        assistDesc: '点一下认出真名，战力暴涨并激活阵营加成！'
      };
    }
    const facId = def.faction || (def.isRelicWild ? 'wild_relic' : String(def.id || '').startsWith('b') ? 'beast' : 'none');
    const facMeta = facId === 'wild_relic'
      ? { id: 'wild_relic', name: '百搭宝物', short: '百搭', color: '#32E6C5' }
      : World.getFactionMeta(facId);
    const roleMeta = World.getRoleMeta(def.role);
    const assistDesc = def.assistDesc || def.benchAssist?.desc || def.benchAssist?.label || '';
    return {
      isUnawakened: false,
      facId,
      facShort: def.isWildFaction ? '神明' : def.isRelicWild ? '百搭' : (facMeta.short || '散卡'),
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
      (state.purchasedPacks && state.purchasedPacks.length > 0)
    );
  }

  /* ==================== 真·《小丑牌》牌库洗牌、抽满 6 张、点选 1~5 张、换牌与消耗 ==================== */
  function shuffleList(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function pickAutoStyleForStriker(def, targetCard = null) {
    if (!def) return 'cup';
    if (targetCard) {
      if ((targetCard.wet || targetCard.mat === 'film') && (def.role === 'raider' || def.school === 'volt' || def.mat === 'film' || def.isWildFaction)) {
        return 'slice';
      }
      if (targetCard.mat === 'thick' && (def.role === 'vanguard' || def.school === 'iron' || def.mat === 'thick' || def.isWildFaction)) {
        return 'knuckle';
      }
    }
    if (def.role === 'vanguard' || def.school === 'iron' || def.mat === 'thick') return 'knuckle';
    if (def.role === 'raider' || def.school === 'volt' || def.mat === 'film') return 'slice';
    return 'cup';
  }

  function drawCardsToHandLimit() {
    const limit = World.HAND_LIMIT || 6;
    while (battle.handCards.length < limit) {
      if (battle.drawPile.length === 0) {
        // 严格遵循小丑牌规则：仅当手牌和抽牌堆同时为 0 且对局仍未结束时，才重洗弃牌堆防死局
        if (battle.handCards.length === 0 && battle.discardPile.length > 0 && !battle.ended) {
          battle.drawPile = shuffleList(battle.discardPile);
          battle.discardPile = [];
          toast('牌库抽空，弃牌堆已重洗继续补牌！', 1700);
        } else {
          break;
        }
      }
      const next = battle.drawPile.shift();
      if (next) battle.handCards.push(next);
    }
  }

  function autoPreselectBestHand() {
    const hand = battle.handCards || [];
    if (!hand.length) {
      battle.selectedUids = [];
      return;
    }
    const maxSel = World.MAX_PLAY_CARDS || 5;
    const awakenedItems = hand
      .map((c, handIdx) => ({ ...c, handIdx, disp: getCardDisplay(c.cardId) }))
      .filter((x) => !x.disp.facRole.isUnawakened);

    if (!awakenedItems.length) {
      battle.selectedUids = [hand[0].uid];
      return;
    }

    // 尝试按各阵营（含百搭）枚举最佳同阵营组合，选预览伤害最高的一组（1~5张）
    const candidateFactions = ['shenming', 'sanguo', 'chuhan', 'junhun', 'beast'];
    let bestGroup = null;
    let bestScore = -1;

    for (const fac of candidateFactions) {
      const matched = awakenedItems
        .filter((x) => x.disp.facRole.facId === fac || x.disp.def.isWildFaction || (x.disp.def.isRelicWild && ['sanguo', 'chuhan', 'junhun'].includes(fac)))
        .sort((a, b) => b.disp.stats.chips - a.disp.stats.chips)
        .slice(0, maxSel);
      if (!matched.length) continue;
      const ev = World.evaluateSelectedCards(state, matched);
      const score = ev.previewTotal + (matched.length >= 2 ? 120 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestGroup = matched;
      }
    }

    if (bestGroup && bestGroup.length > 0) {
      const uidSet = new Set(bestGroup.map((x) => x.uid));
      battle.selectedUids = hand.filter((c) => uidSet.has(c.uid)).map((c) => c.uid).slice(0, maxSel);
    } else {
      const topOne = awakenedItems.slice().sort((a, b) => b.disp.stats.chips - a.disp.stats.chips)[0];
      battle.selectedUids = [topOne.uid];
    }

    const striker = getActiveStriker();
    battle.style = pickAutoStyleForStriker(striker?.def);
  }

  function initBattleDeckAndDeal(nodeId) {
    const deckIds = World.getActiveDeckIds(state);
    battle.deckUidSeq = 0;
    let deckItems = shuffleList(
      deckIds.map((cardId) => ({
        uid: `dc_${++battle.deckUidSeq}`,
        cardId
      }))
    );

    // 1-1 首战或牌库含未认出古人卡时，保底让 1 张未认出废卡在起手前 6 张必上手
    const unawakenedIdx = deckItems.findIndex(
      (it) => (nodeId === 'n1_aman' && it.cardId === 'h13_zhuge') ||
        (World.isCardDisguised(it.cardId) && !World.isCardAwakened(state, it.cardId))
    );
    const limit = World.HAND_LIMIT || 6;
    if (unawakenedIdx >= limit) {
      const targetPos = Math.min(2, deckItems.length - 1);
      const [picked] = deckItems.splice(unawakenedIdx, 1);
      deckItems.splice(targetPos, 0, picked);
    }

    battle.totalDeckSize = deckItems.length;
    battle.drawPile = deckItems;
    battle.handCards = [];
    battle.discardPile = [];
    battle.selectedUids = [];
    battle.playingUids = [];
    battle.discardsMax = World.getMaxDiscards(state);
    battle.discardsLeft = battle.discardsMax;

    drawCardsToHandLimit();
    autoPreselectBestHand();
  }

  function getSelectedHandItems() {
    const selSet = new Set(battle.selectedUids || []);
    const out = [];
    battle.handCards.forEach((item, handIdx) => {
      if (selSet.has(item.uid) && out.length < (World.MAX_PLAY_CARDS || 5)) {
        out.push({
          uid: item.uid,
          cardId: item.cardId,
          handIdx,
          slotIdx: handIdx
        });
      }
    });
    return out;
  }

  function getActiveStriker() {
    const selected = getSelectedHandItems();
    const pool = selected.length
      ? selected
      : battle.handCards.slice(0, 1).map((it, idx) => ({ uid: it.uid, cardId: it.cardId, handIdx: idx, slotIdx: idx }));

    let bestItem = pool[0];
    let bestPower = -1;
    for (const it of pool) {
      const { stats, awakened } = getCardDisplay(it.cardId);
      const score = stats.chips + (awakened ? 10 : -50);
      if (score > bestPower) {
        bestPower = score;
        bestItem = it;
      }
    }

    const cid = bestItem?.cardId || 'b01_sparrow';
    const slotIdx = bestItem?.handIdx ?? 0;
    const entry = getEntry(cid) || { cardId: cid, awakened: !World.isCardDisguised(cid), peelStage: 0, modId: null, scars: null };
    const def = Cards.CARD_MAP[cid] || Cards.CARDS[0];
    const awakened = isEntryAwakened(cid, entry);
    return {
      slotIdx,
      uid: bestItem?.uid,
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
  }

  function discardSelectedHandCards() {
    if (sim?.simulating || battle.tallyAnimating || battle.ended || battle.cutsceneActive) return;
    if (battle.discardsLeft <= 0) {
      toast('本局换牌次数已用完！', 1600);
      return;
    }
    const selected = getSelectedHandItems();
    if (!selected.length) {
      toast('先点选 1~5 张不想要的手牌再点换牌！', 1700);
      return;
    }
    if (battle.drawPile.length === 0 && battle.handCards.length - selected.length > 0) {
      toast('牌库已经抽空，没新牌可换啦！', 1700);
      return;
    }

    const discardSet = new Set(selected.map((x) => x.uid));
    const kept = [];
    for (const c of battle.handCards) {
      if (discardSet.has(c.uid)) battle.discardPile.push(c);
      else kept.push(c);
    }
    battle.handCards = kept;
    battle.selectedUids = [];
    battle.discardsLeft = Math.max(0, battle.discardsLeft - 1);

    drawCardsToHandLimit();
    autoPreselectBestHand();
    playPageSound();

    if (battle.nodeId === 'n1_aman' && battle.tutorialStep === 3) {
      hideBattleInlineBubble();
    }

    renderHand();
    updateBattleHUD();
    updateBalatroFormulaBar(null);
    toast(`已换掉 ${selected.length} 张牌，补抽新牌到手！`, 1500);
  }

  function consumePlayedCardsAndRefill() {
    const playedSet = new Set(
      (battle.playingUids && battle.playingUids.length)
        ? battle.playingUids
        : battle.selectedUids
    );
    if (playedSet.size > 0) {
      const remain = [];
      for (const c of battle.handCards) {
        if (playedSet.has(c.uid)) battle.discardPile.push(c);
        else remain.push(c);
      }
      battle.handCards = remain;
    }
    battle.playingUids = [];
    battle.selectedUids = [];

    drawCardsToHandLimit();
    autoPreselectBestHand();
    renderHand();
    updateBattleHUD();
    updateBalatroFormulaBar(null);
  }

  function getRemainTargets() {
    if (!sim) return [];
    return sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay);
  }

  function isComebackActive() {
    if (battle.ended) return false;
    const hpRatio = battle.bossMaxHp > 0 ? (battle.bossHp / battle.bossMaxHp) : 0;
    return battle.shotsLeft === 1 && hpRatio > 0.35;
  }

  function getShotOpts() {
    const selectedItems = getSelectedHandItems();
    const st = getActiveStriker();
    const lineupEntries = World.buildLineupEntries(state, selectedItems);
    const handDefs = lineupEntries.map((h) => h.def).filter(Boolean);
    const bondLevels = World.sanitizeBondLevels(state?.bondLevels);
    return {
      combo: battle.combo,
      hunterActive: false,
      orderedRelics: (state.relics || []).slice(),
      relics: (state.relics || []).slice(),
      cardMod: st.modId || null,
      activeSlot: st.slotIdx,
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
    const cy = isShort
      ? Math.round((94 + (H - 134)) * 0.5) + 2
      : Math.round(H * 0.455);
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

  /* ==================== 声音和震动设置（全界面大白话） ==================== */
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
      btn.setAttribute('aria-label', on ? '声音和震动' : '声音和震动（已静音）');
      btn.classList.toggle('is-muted', !on);
    }
  }

  function openSoundSettingsOverlay() {
    clearToast();
    clearSoundTestTimers();
    playTapSound();
    const initPrefs = getAudioPrefsSafe();

    $('overlay').innerHTML = `<div class="layer" id="soundSettingsLayer">
      <section class="panel sound-options" aria-label="声音和震动">
        <h1>声音和震动</h1>
        <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
        <p class="sound-sub">真实纸卡与井盖拍击音效</p>

        <div class="sound-vol-card">
          <label for="fxLevel">
            <span>音量</span>
            <b id="fxReadout">${initPrefs.volume}%</b>
          </label>
          <input id="fxLevel" type="range" min="0" max="100" value="${initPrefs.volume}" style="--vol-pct:${initPrefs.volume}%">
        </div>

        <div class="sound-row">
          <button type="button" id="muteAudio" aria-pressed="${String(initPrefs.enabled)}">${initPrefs.enabled ? '声音已开' : '已静音'}</button>
          <button type="button" id="togglePulse" aria-pressed="${String(initPrefs.tactile)}">${initPrefs.tactile ? '震动已开' : '震动已关'}</button>
        </div>

        <button type="button" class="simple-btn sun wide sound-test-btn" id="soundTest">
          <svg><use href="#sound"></use></svg>
          <span>试听拍卡音效</span>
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
        muteEl.textContent = on ? '声音已开' : '已静音';
        muteEl.setAttribute('aria-pressed', String(on));
      }
      if (pulseEl) {
        pulseEl.textContent = prefs.tactile ? '震动已开' : '震动已关';
        pulseEl.setAttribute('aria-pressed', String(Boolean(prefs.tactile)));
      }
      if (testEl) testEl.disabled = !on;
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

  /* ==================== 兵书升级中央提示横幅 ==================== */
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
      toast(scrollRes.bannerText, 2600);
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
        <div class="spb-kicker"><em>兵书升级!</em><span>永久生效</span></div>
        <div class="spb-main">${escapeHtml(scrollRes.scrollName)}！【${escapeHtml(scrollRes.targetLabel)}】<b>升到 Lv.${scrollRes.toLv}！</b></div>
        <div class="spb-gain">战力 +${scrollRes.addChips} · 倍数 +${multTxt}</div>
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
    scrollBannerTimer = setTimeout(dismiss, 2200);

    syncBondBadgeUI(null, { forceFlash: true });
    if (ui.view === 'battle') {
      updateBalatroFormulaBar(null);
    }
  }

  /* ==================== 顶栏阵营牌型徽章同步 & 阵营等级表弹窗 ==================== */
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

  function getActiveBattleBondEval() {
    if (ui.view === 'battle' && battle.handCards.length > 0) {
      return World.evaluateSelectedCards(state, getSelectedHandItems());
    }
    const deckSample = World.getActiveDeckIds(state).slice(0, 5);
    return World.evaluateSelectedCards(state, deckSample);
  }

  function syncBondBadgeUI(bondOverride = null, opts = {}) {
    if (!state) return null;
    const bondInfo = bondOverride || getActiveBattleBondEval().bonds;
    const bondCol = getBondPrimaryColor(bondInfo);
    const hasBond = (bondInfo.primaryCount >= 2 && bondInfo.primaryFaction !== 'none') ||
      (bondInfo.activeRoleCount >= 2 && Boolean(bondInfo.activeRole));
    const sig = `${bondInfo.handTypeTitle}|${bondInfo.primaryLevel}|${bondInfo.bondBaseChips}|${bondInfo.bondBaseMult}`;
    const changed = Boolean(lastBondSignature && lastBondSignature !== sig);
    lastBondSignature = sig;

    const row = $('balatroRow');
    const badgeBtn = $('bondBadgeBtn');
    if (row) row.style.setProperty('--bond-c', bondCol);
    if (badgeBtn) {
      badgeBtn.style.setProperty('--bond-c', bondCol);
      $('bondTitleText').textContent = bondInfo.handTypeTitle || '点选 1~5 张手牌出拍';
      $('bondLevelPill').textContent = hasBond ? `Lv.${bondInfo.primaryLevel || 1}` : '单出';
    }

    if ((changed && opts.flashOnChange !== false) || opts.forceFlash) {
      triggerElementFlash(badgeBtn, 'bond-flash');
      bumpFormulaNode('bChipsBox');
      bumpFormulaNode('bMultBox');
    }
    return bondInfo;
  }

  function openBondCodexOverlay() {
    clearToast();
    playPageSound();
    const curEval = getActiveBattleBondEval();
    const bondInfo = curEval.bonds;
    const levels = World.sanitizeBondLevels(state?.bondLevels);
    const bondCol = getBondPrimaryColor(bondInfo);
    const hasBond = (bondInfo.primaryCount >= 2 && bondInfo.primaryFaction !== 'none') || Boolean(bondInfo.activeRole);

    const scrollNameMap = {
      sanguo: '《三国兵书》每级 +65战力 / +2.8倍',
      chuhan: '《楚汉兵书》每级 +65战力 / +2.8倍',
      junhun: '《名将兵书》每级 +65战力 / +2.8倍',
      shenming: '《封神天书》每级 +100战力 / +4.0倍',
      role: '《猛将兵书》每级 +50战力 / +2.2倍',
      beast: '《猛兽兵书》每级 +35战力 / +1.5倍'
    };

    let tableHtml = '';
    if (Cards?.getBondTableSnapshot) {
      const snap = Cards.getBondTableSnapshot(levels);
      tableHtml = snap.map((row) => {
        const tierStr = (row.tiers || []).map((t) => `${t.count}张:+${t.chips}战力/+${Number(t.mult).toFixed(1)}倍`).join(' · ');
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
        <h1>五大阵营加成 &amp; 兵书等级</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

        <div class="bond-codex-active" style="--bond-c:${escapeHtml(bondCol)}">
          <div class="bca-top">
            <b>${escapeHtml(bondInfo.handTypeTitle || '未凑成阵营')}</b>
            <em>${hasBond ? `Lv.${bondInfo.primaryLevel || 1}` : '选2张同队激活'}</em>
          </div>
          <small>${hasBond
            ? `当前选中牌阵营加成：战力 +${bondInfo.bondBaseChips} · 倍数 +${Number(bondInfo.bondBaseMult).toFixed(1)}`
            : '在手牌里同时点选 ≥2 张同阵营卡一起拍出，就能触发阵营高额战力与倍数加成！'}</small>
        </div>

        <div class="wild-rule-box">
          <b>【凑阵营小窍门】</b><br>
          1. 标着<b>废卡</b>的古人卡先点一下<b>认出真名</b>，立刻变回高战力名将并加入阵营！<br>
          2. <b>华夏神明</b>（孙悟空/哪吒/二郎神/刑天）和<b>百搭宝物</b>（芭蕉扇/风火轮/八卦炉）能自动当成任意历史阵营凑人数！
        </div>

        ${tableHtml}

        <button type="button" class="simple-btn sun wide" id="bondCodexOkBtn">明白了</button>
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
    const unawakened = World.getUnawakenedCards(state);
    const openedPacksCount = (state.purchasedPacks || []).length;
    const actMeta = World.ACTS[state.act || 1] || World.ACTS[1];

    // 1. 封面（一眼抓人，零废话）
    const verPill = $('homeVerPill');
    if (verPill) verPill.textContent = 'v8.1';
    const titleHost = $('homeRansomTitle');
    if (titleHost && !titleHost.dataset.ransomReady) {
      titleHost.innerHTML = ransomHtml('这卡我炸定了', 3);
      titleHost.dataset.ransomReady = '1';
    }
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续拍卡' : '开始拍卡';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · 零钱 ${moneyStr} · ${actMeta.name}`
      : '穿越到全民拍卡的世界，这里居然没人认识诸葛亮和孙悟空？';
    $('homeResetBtn').textContent = '重新开始';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // 2. 大地图顶栏（只显示 头衔 + 零钱，砍掉杂项）
    $('mapRepTitle').textContent = rep.title;
    $('mapWallet').textContent = moneyStr;

    const hasSecret = (state.tools?.magnetWrench && !state.secretsOpened?.yardIronLid) ||
      (state.tools?.voltCutter && !state.secretsOpened?.shopIronBox);
    const pendingGiftCount = (state.pendingGiftPacks || []).length;
    const availShopPacks = World.getShopCounterPacks(state).filter((p) => World.checkPackAvailability(state, p.id).ok).length;
    const shopAlertCount = pendingGiftCount + availShopPacks + (hasSecret ? 1 : 0);
    const shopBadge = $('mapShopBadge');
    if (shopAlertCount > 0) {
      shopBadge.textContent = pendingGiftCount > 0 ? '赠盒!' : hasSecret ? '宝箱!' : String(shopAlertCount);
      shopBadge.classList.remove('hidden');
      shopBadge.classList.add('red');
    } else {
      shopBadge.classList.add('hidden');
    }

    const fakeBadge = $('mapFakeBadge');
    if (unawakened.length > 0) {
      fakeBadge.textContent = `认出×${unawakened.length}`;
      fakeBadge.classList.remove('hidden');
    } else {
      fakeBadge.classList.add('hidden');
    }

    const hasPot = state.pot && state.pot.mao > 0;
    $('mapPotBar').classList.toggle('hidden', !hasPot);
    if (hasPot) {
      $('mapPotMult').textContent = `×${state.pot.mult.toFixed(1)}`;
      $('mapPotMoney').textContent = `奖金池 ${formatMoney(state.pot.mao)}`;
      $('mapPotMeta').textContent = `连胜 ${state.pot.streak} 场 · 点右边装兜里（输一局清零）`;
    }

    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode ? `挑战 ${recNode.code} ${recNode.kid}` : '挑战下一关';

    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      const actNum = Number(String(btn.dataset.zoom || 'act1').replace('act', '')) || 1;
      btn.classList.toggle('locked-act', actNum > (state.act || 1));
    });

    // 3. 小卖部顶栏
    $('shopWallet').textContent = moneyStr;
    $('shopPacksCount').textContent = `${openedPacksCount}/6`;

    // 4. 我的卡册顶栏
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
    clearScrollBanner();
    if (ui.view === 'battle' && v !== 'battle') {
      clearTallyPopTimers();
      battle.tallyAnimating = false;
      if (sim?.isHunterActive?.()) sim.stopHunterMode('leave_battle');
      hideBattleInlineBubble();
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
            toast(`解锁新地图：【${actInfo?.name || ''}】！`, 2600);
            syncGlobalUI();
          });
        }
      });
    } else if (v === 'battle') {
      requestAnimationFrame(() => sim && sim.resize());
      renderHand();
      renderBattleRelicSlots();
      updateBattleHUD();
      updateBalatroFormulaBar(null);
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
      ui.albumTrimMode = false;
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

  /* ==================== 漫画对话组件（仅用于 4-1 国运神盒高潮，去掉名字旁尴尬身份小黑标） ==================== */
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
    const skipLabel = opts.skipLabel || '跳过';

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
          <div class="comic-place">${escapeHtml(f.place || scene.place || '拍卡擂台')}</div>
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
          </div>
          <p class="comic-text">${escapeHtml(f.text || '')}</p>
          <div class="comic-foot">
            <span>${idx + 1} / ${total}</span>
            <span class="comic-next">${idx + 1 < total ? '点任意处继续' : '开始!'} <svg><use href="#next"></use></svg></span>
          </div>
        </div>
      </div>`;

      $('comicSkipBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        playP5Click();
        finish();
      });

      $('comicLayer').addEventListener('click', () => {
        idx += 1;
        if (idx >= frames.length) {
          playPageSound();
          finish();
        } else {
          renderFrame();
        }
      });
    };

    renderFrame();
  }

  /* ==================== 开局前 30 秒：0 黑屏对话弹窗！直接撕开第 1 包 -> 直入 1-1 井盖开拍！ ==================== */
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
    toast('已跳过教学：诸葛亮与 10 张初始牌库已准备好！', 2300);
  }

  function startOpeningSequence45s() {
    ui.activePackId = 'pack1_coop';
    ui.shopMode = 'tear';
    ui.specialPackFlow = 'opening_coop';
    switchView('shop', { keepShopMode: true, immediate: true });

    launchPackTearSession('pack1_coop', 'opening_coop', () => {
      const mentorEntry = (state.collection || []).find((e) => World.isCardDisguised(e.cardId));
      const mentorId = mentorEntry?.cardId || 'h13_zhuge';
      World.ensureStarterDeck(state, mentorId, false);
      state.openingDone = true;
      World.saveState(state);
      ui.specialPackFlow = null;
      startBattle('n1_aman', false, { playIntro: false, playCutIn: true });
    });
  }

  /* ==================== 认出真名觉醒仪式（极简展示：废卡名 ➔ 真名 + 战力暴涨） ==================== */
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
    const factionTag = storyMeta?.factionLabel || facRole.facName;

    const finishAwaken = () => {
      syncGlobalUI();
      if (opts.inBattle && ui.view === 'battle') {
        renderHand();
        updateBattleHUD();
        updateBalatroFormulaBar(null);
        triggerRivalShockReaction(res);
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
      const shockBubble = Story.BATTLE_TUTORIAL_BUBBLES?.['2_after'] || Story.BATTLE_TUTORIAL_BUBBLES?.step2_shock;
      showBattleInlineBubble(shockBubble, {
        stepTag: '真名觉醒!',
        showSkip: true,
        mood: 'shock'
      });
    } else if (awakenRes) {
      const meta = Story.getTrueNameMeta?.(awakenRes.cardId);
      showBattleInlineBubble({
        speaker: battle.config?.kid || '对手',
        avatarIdx: battle.config?.avatarIdx ?? 0,
        text: meta?.rivalShock || meta?.shockLine || `什么？！那张废卡居然是【${awakenRes.trueTitle}】？！`
      }, {
        stepTag: '对手傻眼!',
        showSkip: false,
        mood: 'shock',
        autoHideMs: 3200
      });
    }
  }

  /* ==================== 第四章 4-1 高潮：亲手拆开【大夏国运神盒】唤醒华夏四大神明 ==================== */
  function startAct4DestinyClimax() {
    playComicScene(
      {
        rival: '八岐神使',
        avatarIdx: 9,
        place: '国运擂台 · 全球直播',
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
          const ssrIds = ['h23_wukong', 'h24_nezha', 'h25_yangjian', 'h26_xingtian'];
          for (const sid of ssrIds.slice(1)) {
            World.awakenTrueName(state, sid);
          }
          state.destinyBoxOpened = true;
          triggerTrueNameAwakening('h23_wukong', {}, () => {
            World.saveState(state);
            ui.specialPackFlow = null;
            toast('四大华夏神明已加入你的出战牌库！', 2800);
            openPreBattleOverlay('n4_yamata');
          });
        });
      },
      { skipLabel: '直接拆神盒' }
    );
  }

  /* ==================== 大地图视角切换与节点点击（免除战前黑屏弹窗！） ==================== */
  function applyMapZoomMode(mode) {
    if (!mapRenderer) return;
    playP5Click();
    const actNum = clamp(Number(String(mode || 'act1').replace('act', '')) || 1, 1, 4);
    syncZoomTabs(`act${actNum}`);
    mapRenderer.setActZoom(actNum, { sfx: true });
    if (actNum > (state.act || 1)) {
      const actInfo = World.ACTS[actNum];
      toast(`打赢本章关底解锁【${actInfo?.name || ''}】！`, 2000);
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
      toast(st.lockReason || '先打赢前面的对手解锁！', 1900);
      return;
    }

    if (nodeId === 'n4_yamata' && !state.destinyBoxOpened) {
      startAct4DestinyClimax();
      return;
    }

    // 直接弹出清爽 3 层战前卡，不再弹黑屏漫画遮罩！
    openPreBattleOverlay(nodeId);
  }

  /* ==================== 极简 3 段式战前弹窗（①对手+挑衅话 ②二选一难度 ③主力牌组+开拍大红按钮） ==================== */
  function openPreBattleOverlay(nodeId, initRisky = false) {
    const pv = World.getBattlePreview(nodeId);
    let chooseRisky = Boolean(initRisky);
    playPageSound();

    const renderModal = () => {
      const cfg = chooseRisky ? pv.risky : pv.safe;
      const st = World.getNodeStatus(state, nodeId);
      const deckIds = World.getActiveDeckIds(state);

      // 取牌库战力最高的 5 张主力卡做一眼预览
      const top5Ids = Array.from(new Set(deckIds))
        .sort((a, b) => getCardDisplay(b).stats.chips - getCardDisplay(a).stats.chips)
        .slice(0, 5);

      const tauntText = Story.getPreLine?.(nodeId, state) ||
        Story.getPreScene?.(nodeId, state)?.frames?.[0]?.text ||
        cfg.intro ||
        '敢来我的井盖拍一局？';

      const cardsHtml = top5Ids.map((cid, idx) => {
        const { def, stats, facRole } = getCardDisplay(cid);
        const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
        return `<button type="button" class="pre-hand-card" data-pre-card="${escapeHtml(cid)}" style="--tone:${sch.color};--fac-c:${escapeHtml(facRole.facColor)}">
          <span class="pre-hand-fac ${facRole.isUnawakened ? 'awaken' : ''}">${escapeHtml(facRole.facShort)}</span>
          <div class="pre-hand-thumb"><canvas id="preHandCv_${idx}" width="76" height="106"></canvas></div>
          <b class="pre-hand-atk">${stats.chips}</b>
        </button>`;
      }).join('');

      $('overlay').innerHTML = `<div class="layer" id="preBattleLayer">
        <section class="panel">
          <h1>${escapeHtml(cfg.code)} · ${escapeHtml(cfg.kid)}</h1>
          <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>

          <!-- 第 1 层：对手头像 + 血量 + 一句大白话挑衅气泡 -->
          <div class="pre-rival-card">
            <div class="pre-head">
              ${renderPortraitHtml(cfg.avatarIdx)}
              <div class="pre-head-txt">
                <b>${escapeHtml(cfg.kid)} ${st.bestGrade ? `<span class="badge">${escapeHtml(st.bestGrade)}</span>` : ''}</b>
                <span class="pre-hp-pill">血量 ${formatNum(cfg.bossMaxHp)}</span>
              </div>
            </div>
            <div class="pre-taunt-bubble">「${escapeHtml(String(tauntText).replace(/^[「『"]|[」』"]$/g, ''))}」</div>
          </div>

          <!-- 第 2 层：二选一难度大卡片 -->
          <div class="route-grid">
            <button type="button" class="route-card ${!chooseRisky ? 'active' : ''}" id="pickSafeBtn">
              <div class="route-head"><b>普通打</b></div>
              <span class="route-reward">${pv.safe.maxShots}拍 · 赢 ${formatMoney(pv.safe.rewardMao)}</span>
            </button>
            <button type="button" class="route-card risky ${chooseRisky ? 'active' : ''}" id="pickRiskyBtn">
              <div class="route-head"><b>翻倍赌</b></div>
              <span class="route-reward">${pv.risky.maxShots}拍 · 赢 ${formatMoney(pv.risky.rewardMao)}</span>
            </button>
          </div>

          <!-- 第 3 层：我的主力卡预览（点卡可去卡册调整）+ 唯一大红按钮 开拍！ -->
          <div class="pre-hand-section">
            <div class="pre-hand-head">
              <span>出战牌库 ${deckIds.length} 张（开局抽 6 张上手）</span>
              <button type="button" id="preOpenAlbumLink">调整牌库 ›</button>
            </div>
            <div class="pre-hand-grid">${cardsHtml}</div>
          </div>

          <button type="button" class="simple-btn ${chooseRisky ? 'danger' : 'sun'} wide" id="preGoBattleBtn" style="height:48px;font-size:18px;letter-spacing:2px">
            开拍！
          </button>
        </section>
      </div>`;

      top5Ids.forEach((cid, idx) => {
        paintCardToCanvas($(`preHandCv_${idx}`), cid);
      });

      $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
      $('pickSafeBtn').addEventListener('click', () => { chooseRisky = false; playP5Click(); renderModal(); });
      $('pickRiskyBtn').addEventListener('click', () => { chooseRisky = true; SFX?.telegraphWarn?.(); renderModal(); });

      const goAlbum = () => {
        playPageSound();
        closeOverlay();
        ui.returnFromAlbum = 'map';
        switchView('album');
      };
      $('preOpenAlbumLink').addEventListener('click', goAlbum);
      $('overlay').querySelectorAll('[data-pre-card]').forEach((btn) => {
        btn.addEventListener('click', goAlbum);
      });

      $('preGoBattleBtn').addEventListener('click', () => {
        playP5Click();
        closeOverlay();
        startBattle(nodeId, chooseRisky, { playIntro: false, playCutIn: true });
      });
    };

    renderModal();
  }

  /* ==================== 井盖战斗总控：双色大计分块 × 6 卡手牌点选 × 换牌与打出消耗 ==================== */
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
    $('inlStepTag').textContent = opts.stepTag || data.tag || '提示';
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
    const tut = Story.BATTLE_TUTORIAL_BUBBLES || {};
    if (step === 1) {
      showBattleInlineBubble(tut['1'] || tut.step1, {
        stepTag: '第 1 步 · 拉线拍卡',
        showSkip: true
      });
    } else if (step === 2) {
      showBattleInlineBubble(tut['2'] || tut.step2_mock, {
        stepTag: '第 2 步 · 点废卡认出真名!',
        showSkip: true
      });
      renderHand();
    } else if (step === 3) {
      showBattleInlineBubble(tut.step3_discard || tut['3'] || tut.step3_hunter, {
        stepTag: '第 3 步 · 换牌凑同阵营',
        showSkip: true
      });
    }
    updateBattleHUD();
  }

  function clearTallyPopTimers() {
    while (tallyPopTimers.length) {
      clearTimeout(tallyPopTimers.pop());
    }
  }

  function startBattle(nodeId, isRisky = false, opts = {}) {
    clearTallyPopTimers();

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
    battle.qi = 0;
    battle.style = cfg.defaultStyle || 'cup';
    battle.flipsTotal = 0;
    battle.interruptsTotal = 0;
    battle.maxShotDmg = 0;
    battle.sweetHits = 0;
    battle.maxSingleFlip = 0;
    battle.hunterUsed = false;
    battle.bonusPotMao = 0;
    battle.cardContributions = {};
    battle.zhugeAwakenedInTut = false;
    battle.tallyAnimating = false;
    battle.ended = false;
    dragAim = null;

    initBattleDeckAndDeal(cfg.nodeId);

    $('kidEmoBadge')?.classList.add('hidden');
    $('battleRivalBtn')?.classList.remove('shock-shake');
    $('balatroRow')?.classList.remove('tally-finale-blast');

    sim.loadBattle({
      ...cfg,
      bossMaxHp: cfg.bossMaxHp,
      bossHp: cfg.bossMaxHp,
      orderedRelics: (state.relics || []).slice(),
      lineupEntries: World.buildLineupEntries(state, getSelectedHandItems()),
      bondLevels: World.sanitizeBondLevels(state.bondLevels),
      tools: state.tools || {}
    });

    const launchArena = () => {
      switchView('battle', { immediate: true });
      const isTut11 = nodeId === 'n1_aman' && !state.tutorialDone;
      if (isTut11) {
        setBattleTutorialStep(1);
      } else {
        setBattleTutorialStep(0);
      }
      updateBalatroFormulaBar(null);
    };

    if (opts.playCutIn !== false && Cine?.battleCutIn) {
      Cine.battleCutIn({
        rivalName: cfg.kid,
        rivalIdx: cfg.avatarIdx,
        rivalTag: cfg.isRisky ? `翻倍赌 ×${cfg.riskyMult}` : `血量 ${formatNum(cfg.bossMaxHp)}`,
        slogan: '这卡我炸定了!'
      }).then(launchArena);
    } else {
      launchArena();
    }
  }

  function renderHand() {
    const hostEl = $('hand');
    if (!hostEl) return;

    const selectedItems = getSelectedHandItems();
    const selSet = new Set(selectedItems.map((x) => x.uid));
    const selEval = World.evaluateSelectedCards(state, selectedItems);
    const activeSlotSet = new Set(
      (selEval.bonds.activeMemberSlots || []).map((idxInSel) => selectedItems[idxInSel]?.handIdx).filter((v) => typeof v === 'number')
    );

    hostEl.innerHTML = battle.handCards.map((item, idx) => {
      const cid = item.cardId;
      const { def, stats, facRole } = getCardDisplay(cid);
      const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
      const isSelected = selSet.has(item.uid);
      const needsAwaken = facRole.isUnawakened;
      const inBond = isSelected && !needsAwaken && activeSlotSet.has(idx);

      const topBadge = needsAwaken
        ? '<span class="hand-badge-top awaken">认出真名</span>'
        : `<span class="hand-badge-top fac">${escapeHtml(facRole.facShort)}</span>`;

      return `<button type="button" class="hand-card ${isSelected ? 'selected' : ''} ${inBond ? 'in-bond' : ''} ${needsAwaken ? 'needs-awaken' : ''}" id="handSlotBtn_${idx}" data-slot="${idx}" data-uid="${escapeHtml(item.uid)}" style="--fac-c:${escapeHtml(facRole.facColor)};--tone:${escapeHtml(sch.color)}">
        ${topBadge}
        <div class="hand-card-art"><canvas id="handCv_${idx}" width="92" height="128"></canvas></div>
        <div class="hand-stat-pill"><b>${stats.chips}</b></div>
      </button>`;
    }).join('');

    battle.handCards.forEach((item, idx) => {
      paintCardToCanvas($(`handCv_${idx}`), item.cardId);
    });

    hostEl.querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (sim?.simulating || battle.tallyAnimating || battle.ended || battle.cutsceneActive) return;
        const idx = Number(btn.dataset.slot) || 0;
        const cardItem = battle.handCards[idx];
        if (!cardItem) return;
        playChooseSound();

        // 点未认出的古人废卡 -> 当场触发认出真名动画并自动选中！
        if (World.isCardDisguised(cardItem.cardId) && !World.isCardAwakened(state, cardItem.cardId)) {
          triggerTrueNameAwakening(cardItem.cardId, { inBattle: true }, () => {
            if (!battle.selectedUids.includes(cardItem.uid)) {
              if (battle.selectedUids.length >= (World.MAX_PLAY_CARDS || 5)) {
                battle.selectedUids.pop();
              }
              battle.selectedUids.unshift(cardItem.uid);
            }
            const striker = getActiveStriker();
            battle.style = pickAutoStyleForStriker(striker?.def);
            renderHand();
            updateBattleHUD();
            updateBalatroFormulaBar(null);
          });
          return;
        }

        const pos = battle.selectedUids.indexOf(cardItem.uid);
        if (pos >= 0) {
          battle.selectedUids.splice(pos, 1);
        } else {
          if (battle.selectedUids.length >= (World.MAX_PLAY_CARDS || 5)) {
            toast('一次最多选 5 张手牌一起出拍！', 1600);
            return;
          }
          battle.selectedUids.push(cardItem.uid);
        }

        const striker = getActiveStriker();
        battle.style = pickAutoStyleForStriker(striker?.def);
        renderHand();
        updateBattleHUD();
        updateBalatroFormulaBar(null);
      });
    });
  }

  function renderBattleRelicSlots() {
    const rowEl = $('hudRowRelics');
    const hostEl = $('battleRelicSlots');
    if (!hostEl) return;
    const equipped = (state.relics || [])
      .map((rid, idx) => ({ rid, idx, r: World.getRelicById(rid) }))
      .filter((x) => Boolean(x.r));

    if (rowEl) rowEl.classList.toggle('hidden', equipped.length === 0);
    if (!equipped.length) {
      hostEl.innerHTML = '';
      return;
    }

    hostEl.innerHTML = equipped.map(({ idx, r }) => {
      const isX = r.kind === 'xmult';
      return `<div class="r-slot filled kind-${isX ? 'xmult' : 'add'}" id="bRelicSlot_${idx}" data-ridx="${idx}" title="${escapeHtml(r.name)}：${escapeHtml(r.desc)}">
        <span class="r-kind-dot">${isX ? '×' : '+'}</span>
        <span class="r-short">${escapeHtml(r.short || r.name.slice(0, 4))}</span>
      </div>`;
    }).join('');

    hostEl.onclick = () => {
      if (!sim?.simulating && !battle.cutsceneActive) openBattleIntelOverlay();
    };
  }

  /* ==================== 双色大计分块结算演出：打出卡牌跳分 ➔ 已带宝物跳分 ➔ 扣对手血量 ➔ 消耗补牌 ==================== */
  function bumpFormulaNode(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
    setTimeout(() => el.classList.remove('bump'), 165);
  }

  function setFormulaValues(chipsVal, addMultVal, xMultVal, finalDmgVal, bumpMask = {}) {
    const cEl = $('bChips');
    const mEl = $('bAddMult');
    const fEl = $('bFinalDmg');
    const mBox = $('bMultBox');
    const effMult = Math.max(0, Number(addMultVal) || 0) * Math.max(1, Number(xMultVal) || 1);

    if (cEl) cEl.textContent = formatNum(Math.max(0, Math.round(chipsVal)));
    if (mEl) {
      mEl.textContent = effMult >= 100
        ? formatNum(Math.round(effMult))
        : Number(effMult).toFixed(1);
    }
    if (fEl) fEl.textContent = formatNum(Math.max(0, Math.round(finalDmgVal)));

    if (bumpMask.chips) bumpFormulaNode('bChipsBox');
    if (bumpMask.mult || bumpMask.xmult) bumpFormulaNode('bMultBox');
    if (bumpMask.xmult && mBox) {
      mBox.classList.remove('xmult-flare');
      void mBox.offsetWidth;
      mBox.classList.add('xmult-flare');
      setTimeout(() => mBox.classList.remove('xmult-flare'), 420);
    }
    if (bumpMask.total) bumpFormulaNode('bFinalDmg');
  }

  function formatPopBubbleLabel(step) {
    const addC = Math.round(Number(step?.addChips) || 0);
    const addM = Number(step?.effectiveAddMult ?? step?.addMult) || 0;
    const xM = Number(step?.xMult) || 1;

    if (xM > 1.001 && addC > 0) return `+${addC} ×${xM.toFixed(1)}!`;
    if (xM > 1.001 && addM > 0) return `+${addM.toFixed(1)}倍 ×${xM.toFixed(1)}!`;
    if (xM > 1.001) return `×${xM.toFixed(2)}!`;
    if (addC > 0 && addM > 0) return `+${addC} +${addM.toFixed(1)}倍!`;
    if (addM > 0) return `+${addM.toFixed(1)}倍!`;
    if (addC > 0) return `+${addC}!`;
    return '+加成!';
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

    const bondInfo = tally.bondInfo || getActiveBattleBondEval().bonds;
    syncBondBadgeUI(bondInfo, { flashOnChange: false });

    const activeSlotNow = typeof stats.activeSlot === 'number' ? stats.activeSlot : getActiveStriker().slotIdx;
    const rawBench = Array.isArray(tally.benchSteps) ? tally.benchSteps : [];
    const benchSteps = rawBench.filter((s) => {
      if (!s) return false;
      const hasGain = (Number(s.addChips) || 0) > 0 || (Number(s.addMult) || 0) > 0 || (Number(s.xMult) || 1) > 1.001;
      if (s.isStriker || s.isMainStriker || (s.slotIdx === activeSlotNow && !s.isBenchAssist && !hasGain)) {
        return false;
      }
      return hasGain;
    });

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
    const stepGap = totalChainSteps <= 0 ? 105 : clamp(Math.round(420 / Math.max(2, totalChainSteps + 1)), 74, 112);

    const row = $('balatroRow');
    const tagEl = $('bFormulaTag');
    $('aimGauge')?.classList.add('hidden');
    tagEl?.classList.remove('hidden');

    triggerElementFlash($('bondBadgeBtn'), 'bond-flash');
    if (tagEl) {
      tagEl.textContent = totalChainSteps > 0
        ? `连跳 ×${totalChainSteps} 步!`
        : (stats.sweet ? '暴击 ×1.5!' : '命中结算!');
    }
    setFormulaValues(curChips, curMult, curXMult, Math.floor(curChips * curMult * curXMult), {
      chips: true,
      mult: true,
      xmult: curXMult > 1.01
    });

    let delayMs = totalChainSteps > 0 ? 86 : 115;
    let pitchStep = 0;

    // Step 1：本次选中打出的手牌从左到右挨个弹起加分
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
          }, 560);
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

    // Step 2：已带宝物从左到右挨个弹跳翻倍（红框倍数直接翻倍暴涨！）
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
          }, 560);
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
        setTimeout(() => row.classList.remove('tally-finale-blast'), 300);
      }
      if (tagEl) {
        if (stats.sweet) tagEl.textContent = '暴击 ×1.5!';
        else tagEl.textContent = '按住往后拉线';
      }
      if (typeof onComplete === 'function') onComplete();
    }, delayMs);
    tallyPopTimers.push(finaleTimer);
  }

  function updateBalatroFormulaBar(pvOrStats, animateFinal = false) {
    const row = $('balatroRow');
    if (!row) return;

    const tally = pvOrStats?.tally || null;
    const selEval = World.evaluateSelectedCards(state, getSelectedHandItems());
    const bondInfo = tally?.bondInfo || selEval.bonds;
    syncBondBadgeUI(bondInfo, { flashOnChange: false });

    const chips = tally ? tally.totalChips : selEval.previewChips;
    const addMult = tally ? Number(tally.additiveMult) : selEval.previewAddMult;
    const xMult = tally
      ? Number(tally.totalXMult)
      : (selEval.count > 0 && Phys.computeComboXMult ? Phys.computeComboXMult(battle.combo) * selEval.previewXMult : 1.0);
    const finalDmg = tally
      ? tally.finalDamage
      : (selEval.count > 0 ? Math.floor(chips * addMult * xMult) : 0);

    setFormulaValues(chips, addMult, xMult, finalDmg, animateFinal ? {
      chips: true,
      mult: true,
      xmult: xMult > 1.01,
      total: true
    } : {});

    if (animateFinal && Cine?.animateCount) {
      Cine.animateCount($('bFinalDmg'), 0, finalDmg, 220, (v) => formatNum(Math.round(v)), { sound: false });
    }

    const isSweet = Boolean(pvOrStats?.sweet);
    const myth = tally?.mythResonance || pvOrStats?.mythResonance || null;
    row.classList.toggle('is-sweet', isSweet);
    row.classList.toggle('myth-fire', Boolean(myth));

    const gauge = $('aimGauge');
    const tagEl = $('bFormulaTag');
    if (dragAim && pvOrStats && pvOrStats.anchor && !animateFinal) {
      gauge?.classList.remove('hidden');
      const band = pvOrStats.sweetBand || Phys.SWEET_BAND_DEFAULT || [0.72, 0.88];
      $('gaugeSweet').style.left = `${Math.round(band[0] * 100)}%`;
      $('gaugeSweet').style.width = `${Math.max(8, Math.round((band[1] - band[0]) * 100))}%`;
      const pct = clamp(Math.round((pvOrStats.power || 0) * 100), 0, 100);
      $('gaugeFill').style.width = `${pct}%`;
      $('gaugePin').style.left = `calc(${pct}% - 2px)`;
      if (tagEl) {
        tagEl.textContent = isSweet ? '松手暴击 ×1.5!' : `预计掀翻 ${pvOrStats.estimatedFlips || 0} 张`;
      }
    } else {
      gauge?.classList.add('hidden');
      if (tagEl) {
        if (selEval.count === 0) tagEl.textContent = '先点选1~5张卡';
        else if (isSweet && animateFinal) tagEl.textContent = '暴击 ×1.5!';
        else tagEl.textContent = '按住往后拉线';
      }
    }
  }

  function updateBattleHUD() {
    if (!battle.config) return;
    const cfg = battle.config;
    $('kidAvatarImg').src = rivalPortraitUrl(cfg.avatarIdx);
    $('kidName').textContent = cfg.kid;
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

    const comeback = isComebackActive();
    const shotsBox = $('shotsBox');
    if (shotsBox) {
      shotsBox.classList.toggle('comeback', comeback);
      $('shotsPrefix').textContent = comeback ? '最后' : '剩';
      $('shotsLeftNum').textContent = String(battle.shotsLeft);
      $('shotsUnit').textContent = '拍';
    }

    // 底部三格真·小丑牌操作栏同步
    const btmShots = $('btmShotsBox');
    if (btmShots) {
      btmShots.classList.toggle('comeback', comeback);
      $('btmShotsNum').textContent = String(battle.shotsLeft);
    }

    const selCount = getSelectedHandItems().length;
    const discardBtn = $('discardBtn');
    if (discardBtn) {
      $('discardsLeftNum').textContent = String(battle.discardsLeft);
      const canDiscard = !battle.ended && !battle.tallyAnimating && !sim?.simulating &&
        battle.discardsLeft > 0 && selCount > 0 &&
        (battle.drawPile.length > 0 || battle.handCards.length - selCount === 0);
      discardBtn.disabled = !canDiscard;
    }

    const selHint = $('selectedHintText');
    if (selHint) {
      selHint.textContent = selCount > 0
        ? `已选 ${selCount} 张 · 拉线出拍`
        : '点选 1~5 张手牌';
    }

    const deckTxt = $('deckRemainText');
    if (deckTxt) {
      deckTxt.textContent = `${battle.drawPile.length}/${battle.totalDeckSize}`;
    }

    renderBattleRelicSlots();

    const comboPill = $('comboPill');
    if (comboPill) {
      if (battle.combo >= 2 && (state.relics || []).length > 0) {
        comboPill.textContent = `${battle.combo}连击`;
        comboPill.classList.remove('hidden');
      } else {
        comboPill.classList.add('hidden');
      }
    }
  }

  function spawnCrowdCheer() {
    // v8.1 极简战场：彻底关闭挡视线的飘字弹幕
  }

  /* ==================== 局内牌库剩余与已出弃牌堆查看弹窗 ==================== */
  function openDeckPileOverlay() {
    if (sim?.simulating || battle.cutsceneActive || Cine?.isBusy?.()) return;
    playPageSound();

    // 牌库剩余按战力排序展示，既清晰又不剧透下一张抽牌顺序
    const sortedDraw = battle.drawPile.slice().sort(
      (a, b) => getCardDisplay(b.cardId).stats.chips - getCardDisplay(a.cardId).stats.chips
    );
    const spent = battle.discardPile.slice();

    const renderGroup = (items, prefix, isSpent) => {
      if (!items.length) {
        return `<div style="font-size:11.5px;color:var(--p5-muted);padding:6px 2px">${isSpent ? '本局还没有打出或换掉的牌' : '牌库已全部抽完'}</div>`;
      }
      return `<div class="deck-pile-grid">${items.map((it, idx) => {
        const { info, stats } = getCardDisplay(it.cardId);
        return `<div class="deck-pile-mini ${isSpent ? 'is-spent' : ''}">
          <canvas id="${prefix}_${idx}" width="64" height="90"></canvas>
          <b>${stats.chips}</b>
          <small>${escapeHtml(info.title)}</small>
        </div>`;
      }).join('')}</div>`;
    };

    $('overlay').innerHTML = `<div class="layer" id="deckPileLayer">
      <section class="panel">
        <h1>本局牌库 (${battle.drawPile.length}/${battle.totalDeckSize})</h1>
        <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>

        <div class="deck-pile-section">
          <h2>待抽牌库（剩 ${battle.drawPile.length} 张 · 打出或换牌后自动补抽）</h2>
          ${renderGroup(sortedDraw, 'dpDrawCv', false)}
        </div>

        <div class="deck-pile-section">
          <h2>已打出 / 已换走（${spent.length} 张）</h2>
          ${renderGroup(spent, 'dpSpentCv', true)}
        </div>

        <button type="button" class="simple-btn sun wide" id="dpOkBtn">返回拍卡</button>
      </section>
    </div>`;

    sortedDraw.forEach((it, idx) => paintCardToCanvas($(`dpDrawCv_${idx}`), it.cardId));
    spent.forEach((it, idx) => paintCardToCanvas($(`dpSpentCv_${idx}`), it.cardId));

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('dpOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 井盖拉线瞄准（自动智能匹配最佳物理破防手法） ==================== */
  function computeErgonomicAim(downPt, curPt) {
    const padScale = 1.45;
    const rawDx = (curPt.x - downPt.x) * padScale;
    const rawDy = (curPt.y - downPt.y) * padScale;
    const lidR = Phys.LID_RADIUS || 172;
    const inManhole = Math.hypot(downPt.x, downPt.y) <= lidR + 14;
    const striker = getActiveStriker();

    if (inManhole) {
      const anchor = {
        x: clamp(downPt.x, -lidR + 8, lidR - 8),
        y: clamp(downPt.y, -lidR + 8, lidR - 8)
      };
      let nearest = null;
      let nearestD = Infinity;
      for (const c of getRemainTargets()) {
        const d = Math.hypot(c.x - anchor.x, c.y - anchor.y);
        if (d < nearestD) { nearestD = d; nearest = c; }
      }
      battle.style = pickAutoStyleForStriker(striker?.def, nearest);
      return {
        anchor,
        pull: { x: anchor.x + rawDx, y: anchor.y + rawDy },
        style: battle.style
      };
    }

    if (battle.tutorialStep === 1 && sim?.getTutorialTargetPoint) {
      const tutPt = sim.getTutorialTargetPoint();
      if (tutPt) {
        battle.style = pickAutoStyleForStriker(striker?.def);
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
      battle.style = pickAutoStyleForStriker(striker?.def);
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

    battle.style = pickAutoStyleForStriker(striker?.def, chosen);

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
      if (sim.simulating || battle.tallyAnimating || battle.shotsLeft <= 0) return;

      const selected = getSelectedHandItems();
      if (!selected.length) {
        toast('先在底下点选 1~5 张手牌再拉线拍卡！', 1700);
        return;
      }

      const unawakenedSel = selected.find(
        (it) => World.isCardDisguised(it.cardId) && !World.isCardAwakened(state, it.cardId)
      );
      if (unawakenedSel) {
        triggerTrueNameAwakening(unawakenedSel.cardId, { inBattle: true });
        return;
      }

      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      const pt = sim.screenToTable(e.clientX, e.clientY);
      dragAim = { pointerId: e.pointerId, downPt: pt, curPt: pt };
      $('view-battle').classList.add('aiming');
    });

    cv.addEventListener('pointermove', (e) => {
      if (ui.view !== 'battle' || battle.ended) return;
      if (!dragAim || dragAim.pointerId !== e.pointerId) return;
      dragAim.curPt = sim.screenToTable(e.clientX, e.clientY);
      const aim = computeErgonomicAim(dragAim.downPt, dragAim.curPt);
      const pv = Phys.evaluateShot(sim, aim, getActiveStriker(), getShotOpts());
      sim.preview = pv;
      updateBalatroFormulaBar(pv, false);
    });

    const finishPointer = (e, cancelled = false) => {
      if (!dragAim || dragAim.pointerId !== e.pointerId) return;
      const aim = computeErgonomicAim(dragAim.downPt, dragAim.curPt);
      dragAim = null;
      $('view-battle').classList.remove('aiming');
      sim.preview = null;

      if (cancelled || battle.ended || sim.simulating || battle.tallyAnimating || battle.shotsLeft <= 0) {
        updateBalatroFormulaBar(null);
        return;
      }

      const selected = getSelectedHandItems();
      if (!selected.length) {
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

      battle.playingUids = selected.map((x) => x.uid);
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

  /* ==================== 单拍结算回调：跳分 ➔ 扣对手血量 ➔ 打出的牌真正进入弃牌堆并补抽新牌 ==================== */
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

    if (stats.comboGain > 0) battle.combo += stats.comboGain;
    else if (stats.comboGain < 0) battle.combo = 0;

    let nextHp = Math.max(0, battle.bossHp - shotDmg);
    // 1-1 首战第 1 拍若还没点开《坐木车的村夫》，留一丝血让玩家亲手体验点卡认出诸葛亮一拍清场！
    const hasUnawakenedZhuge = battle.nodeId === 'n1_aman' &&
      !state.tutorialDone &&
      battle.tutorialStep === 1 &&
      !World.isCardAwakened(state, 'h13_zhuge');
    if (hasUnawakenedZhuge && nextHp < 80) {
      nextHp = 80;
      sim.setBossHp(nextHp, battle.bossMaxHp);
      sim._battleEnded = false;
    } else {
      sim.setBossHp(nextHp, battle.bossMaxHp);
    }

    const prevHp = battle.bossHp;
    battle.dealtDamage += (prevHp - nextHp);
    battle.bossHp = nextHp;

    // 先保持当前手牌 DOM 供本次打出的 1~5 张牌逐个向上弹跳加分
    renderHand();

    playBalatroChainTally(stats, () => {
      if (battle.ended && battle.bossHp > 0) return;

      const hpBox = $('bossHpBox');
      if (hpBox && shotDmg > 0) {
        hpBox.classList.remove('hit-flash');
        void hpBox.offsetWidth;
        hpBox.classList.add('hit-flash');
        setTimeout(() => hpBox.classList.remove('hit-flash'), 240);
      }

      // 1. 击败对手 -> 立即获胜！
      if (battle.bossHp <= 0) {
        updateBattleHUD();
        finishBattleWin();
        return;
      }

      // 2. 刚刚打出的 1~5 张手牌真正消耗进入弃牌堆，并从抽牌堆自动补抽新牌！
      consumePlayedCardsAndRefill();

      // 3. 井盖桌上的卡掀空但对手还有血 -> 自动补一桌新靶卡继续追击
      if (getRemainTargets().length === 0 && battle.bossHp > 0) {
        sim.refillFormation({ force: true, reason: 'wave_clear' });
      } else {
        sim.advanceEnemyIntent();
      }

      // 4. 1-1 首战简洁 3 步教学提示推进
      if (battle.nodeId === 'n1_aman' && !state.tutorialDone) {
        const hasUnawakenedInHand = battle.handCards.some(
          (c) => World.isCardDisguised(c.cardId) && !World.isCardAwakened(state, c.cardId)
        );
        if (battle.tutorialStep === 1) {
          if (hasUnawakenedInHand) {
            setBattleTutorialStep(2);
          } else {
            setBattleTutorialStep(3);
          }
        } else if (battle.tutorialStep === 2 && !hasUnawakenedInHand) {
          setBattleTutorialStep(3);
        }
      }

      updateBattleHUD();

      // 5. 拍数用尽判定
      if (battle.shotsLeft <= 0 && battle.bossHp > 0) {
        finishBattleLoss();
      }
    });
  }

  /* ==================== 极简胜利页（砍掉战后黑屏弹窗、网友热评与杂乱快讯，只留破防话+2项核心爽感数据） ==================== */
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
      hunterUsed: false,
      endQi: 0,
      activeCardId: getActiveStriker().cardId,
      cardContributions: battle.cardContributions
    });
    const potInfo = World.addWinToPot(state, baseEarned);
    lastVictoryReport = { cfg, winInfo, potInfo, baseEarned };
    syncGlobalUI();

    const showSummary = () => {
      openVictoryOverlay(cfg, winInfo, potInfo);
    };

    if (Cine?.allOutFinish) {
      Cine.allOutFinish({
        title: '一拍清场!',
        sub: `赢下 ${cfg.kid}`,
        loserLine: cfg.winLine || ''
      }).then(showSummary);
    } else {
      SFX?.awaken?.();
      showSummary();
    }
  }

  function openVictoryOverlay(cfg, winInfo, potInfo) {
    stopVictoryCounters(false);
    const gInfo = winInfo.gradeInfo;
    const defeatQuote = Story.getPostLine?.(battle.nodeId, state) ||
      Story.getPostScene?.(battle.nodeId, state)?.frames?.[0]?.text ||
      cfg.winLine ||
      '服了服了，你这名将卡真猛！';

    const unlockParts = [];
    if (winInfo.droppedTool === 'magnetWrench') unlockParts.push('获得新工具【磁石扳手】（去小卖部可撬开铁井盖宝箱）');
    if (winInfo.droppedTool === 'voltCutter') unlockParts.push('获得新工具【紫电裁卡刀】（去小卖部可切开老铁箱）');
    if (winInfo.giftedPackId) unlockParts.push('获赠【少年宫宝物盒】');
    if (winInfo.unlockedNewAct >= 2) {
      const nextActName = World.ACTS[winInfo.unlockedNewAct]?.name || '新地图';
      unlockParts.push(`解锁【${nextActName}】`);
    }

    $('overlay').innerHTML = `<div class="p5-victory-layer" id="victoryLayer">
      <div class="p5-vic-starburst"></div>
      <div class="p5-vic-slash-bg"></div>
      <img class="p5-vic-hero" src="assets/v5-hero-victory.webp" alt="">

      <div class="p5-vic-content">
        <div class="p5-vic-header">
          <div class="p5-vic-banner">
            <span class="p5-vic-kicker">${escapeHtml(cfg.code)} 过关</span>
            <div class="p5-vic-title-wrap">${ransomHtml(`赢下${cfg.kid}!`, 0)}</div>
          </div>

          <div class="p5-grade-wrap ${gradeCssClass(gInfo.grade)}">
            ${winInfo.isNewBestGrade ? '<span class="p5-grade-newbest">新纪录!</span>' : ''}
            <div class="p5-grade-diamond"></div>
            <span class="p5-grade-letter">${escapeHtml(gInfo.grade)}</span>
            <span class="p5-grade-label">${escapeHtml(gInfo.label)}</span>
          </div>
        </div>

        <!-- 只保留最爽的 2 行大字核心数据 -->
        <div class="p5-vic-stats">
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">最高一拍伤害</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num gold" id="vicMaxDmg">0</b></span>
          </div>
          <div class="p5-stat-row">
            <span class="p5-stat-lbl">连胜奖金池 (×${potInfo.mult.toFixed(1)})</span>
            <span class="p5-stat-val-box"><b class="p5-stat-num gold">${formatMoney(potInfo.mao)}</b></span>
          </div>
        </div>

        <div class="p5-vic-bottom-stack">
          <div class="p5-vic-rival-quote">
            ${renderPortraitHtml(cfg.avatarIdx)}
            <p>${escapeHtml(cfg.kid)}：「${escapeHtml(String(defeatQuote).replace(/^[「『"]|[」』"]$/g, ''))}」</p>
          </div>
          ${unlockParts.length ? `<div class="p5-vic-unlock-line">★ ${escapeHtml(unlockParts.join(' · '))}</div>` : ''}

          <div class="p5-vic-actions">
            <button type="button" class="simple-btn ivory" id="vicBankBtn">奖金装兜里 (${formatMoney(potInfo.mao)})</button>
            <button type="button" class="simple-btn sun" id="vicKeepPotBtn">继续连胜翻倍 (×${potInfo.nextMult.toFixed(1)})</button>
          </div>
        </div>
      </div>
    </div>`;

    if (Cine?.animateCount) {
      activeVictoryCounters.push(
        Cine.animateCount($('vicMaxDmg'), 0, battle.maxShotDmg, 420, (v) => formatNum(Math.round(v)))
      );
    } else {
      $('vicMaxDmg').textContent = formatNum(battle.maxShotDmg);
    }

    const proceedToDraft = (bankNow) => {
      stopVictoryCounters(true);
      if (bankNow && state.pot?.mao > 0) {
        const b = World.bankPot(state);
        SFX?.bankPot?.();
        toast(`奖金 +${formatMoney(b.bankedMao)} 已装进兜里！`, 2000);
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

  /* ==================== 极简战后三选一（每项只显示：图标 + 大名 + 一句大白话效果） ==================== */
  function openDraftOverlay(onDone) {
    const choices = World.rollDraftChoices(state);

    const cardsHtml = choices.map((ch, idx) => {
      const isRelic = ch.type === 'relic';
      const isScroll = ch.type === 'scroll';
      const relicObj = isRelic ? World.getRelicById(ch.relicId) : null;

      let visualHtml = '';
      if (isRelic) {
        visualHtml = renderRelicBadgeHtml(relicObj, 44);
      } else if (isScroll) {
        visualHtml = '<div class="draft-scroll-art"><img src="assets/scroll-war.webp" alt=""></div>';
      } else {
        visualHtml = `<div class="draft-emblem" style="--emblem-c:${escapeHtml(ch.color || '#FFD43B')}"><svg><use href="${ch.type === 'mod' ? '#wrench' : '#star'}"></use></svg></div>`;
      }

      return `<button type="button" class="draft-card type-${escapeHtml(ch.type)} ${ch.relicKind === 'xmult' ? 'kind-xmult' : ''}" data-draft-idx="${idx}">
        ${visualHtml}
        <div class="draft-body">
          <b>${escapeHtml(ch.title)}</b>
          <small>${escapeHtml(ch.desc)}</small>
        </div>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer" id="draftLayer">
      <section class="panel">
        <h1>挑一件战利品</h1>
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
          toast(res.summary || '已收好战利品！', 2000);
        }
        if (typeof onDone === 'function') onDone();
      });
    });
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
        ${renderRelicBadgeHtml(r, 40)}
        <div class="draft-body">
          <b>换掉「${escapeHtml(r?.name || rid)}」（退 +${formatMoney(refund)}）</b>
          <small>${escapeHtml(r?.desc || '')}</small>
        </div>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>宝物已满 5 件 · 选一件换掉</h1>
        <p class="draft-sub">新宝物：【${escapeHtml(newR.name)}】(${escapeHtml(newR.desc)})</p>
        <div class="draft-list">${listHtml}</div>
        <button type="button" class="simple-btn wide" id="cancelRepRelicBtn">放弃新宝物</button>
      </section>
    </div>`;

    $('overlay').querySelectorAll('[data-rep-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.repIdx);
        playChooseSound();
        const res = World.addRelicToTray(state, newRelicId, idx);
        toast(`已换上「${newR.name}」（退回零钱 +${formatMoney(res.refundMao || 4)}）！`, 2100);
        if (typeof onDone === 'function') onDone();
      });
    });

    $('cancelRepRelicBtn').addEventListener('click', () => {
      playP5Click();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ==================== 章节过场 & 赠盒 & 4-3 终章荣归 ==================== */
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
    const cleanBadge = String(inter.badge || '新章节开启').replace(/^#\d+\s*/, '').trim() || '新章节开启';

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
      <button type="button" class="simple-btn sun wide" id="interNextBtn">${escapeHtml(inter.ctaText || '继续出发!')}</button>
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
    const kicker = ep.kicker || '全游通关 · 荣归老院';
    const title = ep.title || '天下第一卡王';
    const skyLine = ep.skyLine || ep.skyText || ep.lines?.[0] ||
      '神明擂台之上，全球六千两百万人记住了孙悟空、诸葛亮与华夏历代名将的名字！';
    const homeLine = ep.homeLine || ep.homeText || ep.lines?.[1] ||
      '傍晚六点半，你背着书包回到老小区。沈婆婆给你留好了冰镇橘子汽水，阿满蹲在井盖边冲你招手：「哥！路灯还没亮，再来拍一局？」';
    const unlockNote = ep.unlockNote || ep.note ||
      '全部 12 关自由挑战已开放，随时回小卖部与卡册刷新你的最高一拍纪录！';
    const ctaText = ep.ctaText || ep.cta || '喝口冰汽水 · 回老院自由拍卡';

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
            <b>${awakenedHeroes}<small>张</small></b>
            <span>认出名将神明</span>
          </div>
          <div class="crown-stat-plaque">
            <b>${formatNum(bestShot)}</b>
            <span>最高一拍伤害</span>
          </div>
          <div class="crown-stat-plaque">
            <b>12 / 12</b>
            <span>全关卡制霸</span>
          </div>
        </div>

        <div class="crown-epilogue-stack">
          <div class="crown-story-block is-sky">
            <span class="crown-story-tag">神擂夺冠</span>
            <p>${escapeHtml(skyLine)}</p>
          </div>
          <div class="crown-story-block is-home">
            <span class="crown-story-tag">傍晚归家</span>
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

  /* ==================== 惜败结算 & 0.3 秒再来一局 ==================== */
  function finishBattleLoss() {
    if (battle.ended) return;
    battle.ended = true;
    battle.tallyAnimating = false;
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
      ? `<div class="bust-callout"><b>奖金池清零！</b>没装进兜里的 ${busted.lostStreak} 连胜奖金 <b>${formatMoney(busted.lostMao)}</b> 掉光了，下次赢了记得及时装兜里！</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer" id="lossLayer">
      <section class="panel">
        <h1>差一点就赢了！</h1>
        ${bustHtml}
        <div class="soclose-card">
          <div class="soclose-head">
            <span>已打掉 <b>${escapeHtml(cfg.kid)}</b> 血量</span>
            <b>${conqueredPct}%</b>
          </div>
          <div class="soclose-track">
            <div class="soclose-fill" style="width:${conqueredPct}%"></div>
            <div class="soclose-best" style="left:${bestPct}%"><em>最佳 ${bestPct}%</em></div>
          </div>
          <small style="color:var(--p5-muted);font-size:11px">还剩 ${formatNum(battle.bossHp)} 血 · 善用【换牌】凑齐同阵营名将一起拍伤害翻倍！</small>
        </div>

        <button type="button" class="simple-btn sun instant-retry-btn" id="lossInstantRetryBtn"><svg><use href="#bolt"></use></svg> 再来一局！</button>
        <div class="btn-row">
          <button type="button" class="simple-btn" id="lossAlbumBtn">我的卡册</button>
          <button type="button" class="simple-btn" id="lossBackMapBtn">回地图</button>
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

  /* ==================== 战中菜单 & 玩法说明 & 宝物详情 ==================== */
  function openBattleMenuOverlay() {
    if (sim?.simulating || battle.cutsceneActive || Cine?.isBusy?.()) return;
    clearToast();
    playP5Click();
    const hasPot = (state.pot?.mao || 0) > 0;
    const prefs = getAudioPrefsSafe();
    const audioOn = typeof SFX?.isEnabled === 'function' ? Boolean(SFX.isEnabled()) : prefs.enabled;

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>战斗菜单</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="menu-list">
          <button type="button" class="simple-btn sun" id="bmResumeBtn"><span>继续拍卡</span><svg><use href="#next"></use></svg></button>
          <button type="button" class="simple-btn" id="bmDeckBtn"><span>查看本局牌库 (${battle.drawPile.length}/${battle.totalDeckSize})</span><svg><use href="#bag"></use></svg></button>
          <button type="button" class="simple-btn" id="bmBondsBtn"><span>五大阵营加成 &amp; 兵书等级</span><svg><use href="#scroll"></use></svg></button>
          <button type="button" class="simple-btn" id="bmRetryBtn">
            <span>重开本局</span>
            <small style="color:${hasPot ? 'var(--p5-gold)' : 'var(--p5-cyan)'}">${hasPot ? `保住奖金池 ${formatMoney(state.pot.mao)}` : '重新发牌'}</small>
          </button>
          <button type="button" class="simple-btn" id="bmGuideBtn"><span>一分钟玩法说明</span><svg><use href="#help"></use></svg></button>
          <button type="button" class="simple-btn" id="bmAudioBtn">
            <span>声音和震动</span>
            <small style="color:${audioOn ? 'var(--p5-cyan)' : 'var(--p5-muted)'}">${audioOn ? `${prefs.volume}%` : '已静音'}</small>
          </button>
          <button type="button" class="simple-btn" id="bmMapBtn"><span>返回大地图</span><svg><use href="#home"></use></svg></button>
          <button type="button" class="simple-btn danger" id="bmResetSaveBtn"><span>重新开始游戏</span></button>
        </div>
      </section>
    </div>`;

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmResumeBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('bmDeckBtn').addEventListener('click', openDeckPileOverlay);
    $('bmBondsBtn').addEventListener('click', openBondCodexOverlay);
    $('bmGuideBtn').addEventListener('click', openMoveGuideOverlay);
    $('bmAudioBtn').addEventListener('click', openSoundSettingsOverlay);
    $('bmResetSaveBtn').addEventListener('click', openResetConfirmOverlay);

    $('bmRetryBtn').addEventListener('click', () => {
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
        <h1>一分钟拍卡秘诀</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="guide-grid">
          <div class="guide-cell" style="--gc:#FFD43B">
            <b>① 认出废卡真名</b>
            <small>看到标着「认出真名」的旧画卡直接点它，秒变诸葛亮、关羽等高战力名将！</small>
          </div>
          <div class="guide-cell" style="--gc:#3CE8D5">
            <b>② 选 1~5 张同阵营</b>
            <small>同时选中 2~5 张同阵营手牌（如三国）一起拍出，战力与倍数暴涨！</small>
          </div>
          <div class="guide-cell" style="--gc:#1B6EF3">
            <b>③ 换牌找强卡</b>
            <small>手牌杂乱时，点选不要的牌按蓝色「换牌」，立刻从牌库补抽新牌！</small>
          </div>
          <div class="guide-cell" style="--gc:#FF5533">
            <b>④ 宝物左加右乘</b>
            <small>打出的牌每拍都会进入弃牌堆并补抽新牌；宝物按从左到右顺序把倍数翻上天！</small>
          </div>
        </div>
        <button type="button" class="simple-btn sun wide" id="guideOkBtn">懂了，继续拍卡！</button>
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
            <span class="syn-badge" style="--syn-c:${isX ? '#FFD43B' : '#3CE8D5'}">第${idx + 1}件 ${isX ? '×翻倍' : '+倍数'}</span>
            <div><b>${escapeHtml(r?.name || rid)}</b><small>${escapeHtml(r?.desc || '')}</small></div>
          </div>`;
        }).join('')
      : '<div class="syn-row"><div><b>暂未携带宝物</b><small>打赢关卡三选一或去小卖部即可拿到强力宝物！</small></div></div>';

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>已带宝物（按从左到右顺序结算）</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <div class="intel-block">
          <div class="syn-list">${equippedHtml}</div>
        </div>
        <div class="btn-row">
          <button type="button" class="simple-btn" id="intelOpenBondsBtn">查看阵营表</button>
          <button type="button" class="simple-btn sun" id="intelCloseBtn">返回</button>
        </div>
      </section>
    </div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('intelCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('intelOpenBondsBtn').addEventListener('click', openBondCodexOverlay);
  }

  /* ==================== 沈婆婆小卖部（空宝物栏自动隐藏，拆包态干干净净只有一包卡！） ==================== */
  function refreshAuntShenBar(ctx = 'enter', opts = {}) {
    const line = Story.getAuntShenLine(state, ctx);
    $('auntSpeechText').textContent = line.text;
    if (opts.shake) {
      const b = $('auntBubble');
      b.classList.remove('shake-pop');
      void b.offsetWidth;
      b.classList.add('shake-pop');
    }
  }

  function renderBambooTray(containerEl, manageBarEl, zoneEl, titleEl) {
    if (!containerEl) return;
    const relics = (state.relics || []).filter((rid) => Boolean(World.getRelicById(rid)));
    if (ui.selectedTrayIdx >= relics.length) ui.selectedTrayIdx = -1;

    if (zoneEl) zoneEl.classList.toggle('hidden', relics.length === 0);
    if (titleEl) titleEl.textContent = `已带宝物 (${relics.length}/${World.MAX_RELIC_SLOTS} · 点选调顺序)`;

    if (!relics.length) {
      containerEl.innerHTML = '';
      if (manageBarEl) {
        manageBarEl.classList.add('hidden');
        manageBarEl.innerHTML = '';
      }
      return;
    }

    containerEl.innerHTML = relics.map((rid, i) => {
      const r = World.getRelicById(rid);
      const isX = r.kind === 'xmult';
      const sel = ui.selectedTrayIdx === i;
      return `<button type="button" class="bamboo-slot filled kind-${isX ? 'xmult' : 'add'} ${sel ? 'selected' : ''}" data-tray-slot="${i}">
        <span class="bs-idx">${i + 1}</span>
        <span class="bs-kind">${isX ? '×翻倍' : '+倍数'}</span>
        <span class="bs-name">${escapeHtml(r.short || r.name.slice(0, 4))}</span>
      </button>`;
    }).join('');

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
        <b>第 ${idx + 1} 件：${escapeHtml(r?.name || '')}</b>
        <small>${hasLeftXMult ? '建议移到×翻倍宝物左边！' : '左加右乘伤害更高'}</small>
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
          SFX?.bankPot?.();
          if (sold) toast(`已卖掉「${sold.relic?.name || ''}」+${formatMoney(sold.refundMao)}！`, 1800);
        }
        syncGlobalUI();
        if (ui.view === 'shop') renderShopView();
        else if (ui.view === 'album') renderAlbum();
      });
    });
  }

  function renderShopView() {
    const isBrowse = ui.shopMode === 'browse' && !ui.specialPackFlow;
    $('shopBrowseStage').classList.toggle('hidden', !isBrowse);
    $('shopTearStage').classList.toggle('hidden', isBrowse);

    const lockBack = Boolean(ui.specialPackFlow);
    $('shopBackBtn').classList.toggle('hidden', lockBack);
    // 拆包态彻底隐藏沈婆婆气泡与右上角「全游6包」按钮，画面干干净净只有一包卡！
    $('auntShenBar').classList.toggle('hidden', !isBrowse);
    $('shopPacksOverviewBtn').classList.toggle('hidden', !isBrowse);
    $('shopWalletChip')?.classList.toggle('hidden', Boolean(ui.specialPackFlow));

    const shopH1 = document.querySelector('#view-shop .shop-topbar h1');
    if (shopH1) {
      shopH1.textContent = ui.specialPackFlow === 'opening_coop'
        ? '第一包卡 · 和阿满合买'
        : ui.specialPackFlow === 'destiny_ssr'
          ? '大夏国运神盒'
          : ui.specialPackFlow === 'gift_curio'
            ? '少年宫宝物盒'
            : '小卖部';
    }

    const secretBar = $('shopSecretBar');
    const secretBtns = [];
    if (isBrowse && state.tools?.magnetWrench && !state.secretsOpened?.yardIronLid) {
      secretBtns.push(`<button type="button" class="secret-unlock-btn" id="openYardLidBtn">
        <span><svg><use href="#wrench"></use></svg> 用【磁石扳手】撬开老院铁井盖宝箱！</span>
        <em>领1元5毛+金贴纸</em>
      </button>`);
    }
    if (isBrowse && state.tools?.voltCutter && !state.secretsOpened?.shopIronBox) {
      secretBtns.push(`<button type="button" class="secret-unlock-btn" id="openShopBoxBtn">
        <span><svg><use href="#bolt"></use></svg> 用【紫电裁卡刀】切开柜台老铁箱！</span>
        <em>领稀有翻倍宝物</em>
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
      const packs = World.getShopCounterPacks(state);
      const prefFac = World.getPreferredFaction(state);
      const prefMeta = prefFac ? World.getFactionMeta(prefFac) : null;
      $('counterPacksRow').innerHTML = packs.map((pk) => {
        const avail = World.checkPackAvailability(state, pk.id);
        const artSrc = pk.artSrc || PACK_ART_FALLBACK[pk.id] || 'assets/pack-v5-basic.webp';
        const cls = avail.soldOut ? 'sold-out' : avail.locked ? 'locked' : avail.ok ? 'available' : '';
        const subLabel = (!avail.soldOut && prefMeta)
          ? `优先出【${prefMeta.short}】名将`
          : (pk.subtitle || `${pk.count || 3}张新卡`);
        return `<button type="button" class="counter-pack-btn ${cls}" data-buy-pack="${escapeHtml(pk.id)}">
          <div class="pack-art-wrap">
            <img src="${escapeHtml(artSrc)}" alt="${escapeHtml(pk.name)}">
            <span class="pack-price-tag">${escapeHtml(avail.isGift ? '免费赠盒' : pk.priceText || formatMoney(pk.price))}</span>
            <span class="pack-limit-tag">限买1次</span>
            ${avail.isGift && !avail.soldOut ? '<span class="pack-gift-tag">点击拆盒!</span>' : ''}
            ${avail.soldOut ? '<div class="pack-soldout-stamp">已买完</div>' : ''}
            ${avail.locked ? `<div class="pack-lock-seal">第${pk.unlockAct}章解锁</div>` : ''}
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

      renderBambooTray($('shopRelicTray'), $('shopRelicManageBar'), $('shopBambooZone'), $('shopRelicTitle'));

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

        let badgeTxt = '贴纸';
        if (isRelic) badgeTxt = isX ? '×翻倍宝物' : '+倍数宝物';
        else if (isScroll) {
          const tKey = item.targetKey || item.target || item.id.replace('sc_', '');
          const curLv = tKey === 'all_huaxia' ? (levels[prefFac || 'sanguo'] || 1) : (levels[tKey] || 1);
          badgeTxt = `兵书 升Lv.${curLv + 1}`;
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
            ${sold ? '已买' : `${formatMoney(slot.price)} 买下`}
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

    // 状态 B：干净拆包舞台
    const pk = resolvePackDef(ui.activePackId);
    $('packTitleH1').textContent = pk?.name || '卡包';
    $('packCapStrip').textContent = ui.specialPackFlow === 'opening_coop'
      ? '这世界没人认识中国历史——撕开看看能出啥！'
      : (pk?.isDestinyPack || pk?.id === 'pack6_destiny')
        ? '全球直播 · 撕开唤醒四大华夏真神！'
        : `${pk?.name || '限量卡包'} · 必出不重复新卡`;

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
          ? `<svg><use href="#bolt"></use></svg>一键认出 ${unawakenedIds.length} 张真名！`
          : '<svg><use href="#bolt"></use></svg>当场认出真名！';
      }

      $('packReturnCounterBtn').textContent = ui.specialPackFlow === 'opening_coop'
        ? '拿去井盖拍给他看！'
        : ui.specialPackFlow === 'destiny_ssr'
          ? '唤醒四大华夏神明！'
          : ui.specialPackFlow === 'gift_curio'
            ? '收进牌库 · 出发省赛！'
            : '收进牌库 · 回小卖部';

      $('packEventText').textContent = ui.specialPackFlow === 'opening_coop'
        ? '阿满笑喷：「最后这张坐木车的村夫连武器都没，纯废卡！」'
        : ui.specialPackFlow === 'destiny_ssr'
          ? '四张华夏神明卡齐聚！准备当场认出真名！'
          : unawakenedIds.length > 0
            ? `开出 ${unawakenedIds.length} 张别人不认识的古人卡，快认出他们的真名！`
            : '新卡已全部加入出战牌库！';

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
      <button type="button" class="simple-btn sun wide" id="secOkBtn">开心收下！</button>
    </section></div>`;
    $('secOkBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  function tryBuyAndOpenShopPack(packId) {
    const check = World.checkPackAvailability(state, packId);
    if (!check.ok) {
      SFX.clack(false, 0.35);
      refreshAuntShenBar(check.soldOut ? 'sold_out' : check.broke ? 'broke' : 'enter', { shake: true });
      toast(check.msg, 2100);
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

    // 首包合买包传入空已拥有列表，稳出 4 基础兽卡 + 坐木车的村夫（诸葛亮）
    const ownedIds = pk.id === 'pack1_coop'
      ? []
      : (state.collection || []).map((e) => e.cardId);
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
    if (!snap || (ui.shopMode === 'browse' && !ui.specialPackFlow)) return;
    $('fakePulseTag').classList.toggle('hidden', !(snap.pulsedFake || snap.suspenseActive));
    $('packAwakenShortcut').classList.add('hidden');

    if (snap.phase === 'tear') {
      $('packEventText').textContent = '向右划（或点按钮）撕开卡包，看看能开出啥！';
      $('packActionBtn').textContent = '撕开卡包';
    } else if (snap.phase === 'rub') {
      if (!snap.revealed) {
        $('packEventText').textContent = `第 ${snap.cardIdx + 1}/${snap.total} 张：点卡牌直接翻开！`;
        $('packActionBtn').textContent = '翻开这张卡';
      } else {
        const curCard = snap.current?.card;
        const { info } = getCardDisplay(curCard.id);
        const isDis = World.isCardDisguised(curCard.id) && !World.isCardAwakened(state, curCard.id);
        $('packEventText').textContent = isDis
          ? `开出《${info.title}》（别人当废卡，你一眼认出他是谁！）`
          : `开出新卡：${info.title}（战力 ${curCard.chips}）！`;
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '看全部新卡';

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
      toast(`零钱不够 ${formatMoney(slot.price)}（先把连胜奖金池装进兜里！）`, 2100);
      return;
    }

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
      SFX?.bankPot?.();
      syncGlobalUI();
      renderShopView();
      toast(`买下宝物「${res.relic.name}」！`, 1900);
      return;
    }

    state.moneyMao = Math.max(0, state.moneyMao - slot.price);
    slot.sold = true;
    if (!state.unlockedMods.includes(slot.itemId)) state.unlockedMods.push(slot.itemId);
    const deckIds = World.getActiveDeckIds(state);
    const leadId = deckIds.slice().sort((a, b) => getCardDisplay(b).stats.chips - getCardDisplay(a).stats.chips)[0] || state.collection?.[0]?.cardId;
    if (leadId) World.applyModToCard(state, leadId, slot.itemId);
    World.saveState(state);
    SFX?.bankPot?.();
    syncGlobalUI();
    renderShopView();
    const modObj = World.getModById(slot.itemId);
    toast(`买下【${modObj?.name || '贴纸'}】并贴在主力卡上（点贴纸盒可随时换）！`, 2100);
  }

  function openPacks6OverviewModal() {
    playPageSound();
    const allPacks = World.getPackList();
    const rowsHtml = allPacks.map((pk, i) => {
      const opened = World.isPackPurchased(state, pk.id);
      return `<div class="syn-row">
        <span class="syn-badge" style="--syn-c:${opened ? '#3CE8D5' : '#FFD43B'}">${opened ? '已拆' : `第${i + 1}包`}</span>
        <div>
          <b>${escapeHtml(pk.name)} · ${escapeHtml(pk.price > 0 ? pk.priceText : (pk.badge || '免费赠礼'))}</b>
          <small>${escapeHtml(pk.subtitle || pk.desc || '')}</small>
        </div>
      </div>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>全游戏 6 袋限量卡包</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="draft-sub">优先开出你当前主力阵营的新名将 · 绝不重复</p>
      <div class="syn-list">${rowsHtml}</div>
      <button type="button" class="simple-btn sun wide" id="pk6CloseBtn">知道了</button>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('pk6CloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
  }

  /* ==================== 贴纸盒（自由给卡牌换贴纸） ==================== */
  function openModToolboxOverlay(preselectCardId = null) {
    let targetId = preselectCardId || World.getActiveDeckIds(state)[0] || state.collection?.[0]?.cardId;

    const renderBox = () => {
      if (!targetId) {
        toast('先拆开卡包收集卡牌吧！');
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
            <span class="mod-gain">${active ? '已贴' : unlocked ? '贴上' : '未买'}</span>
          </div>
          <div class="mod-card-sub">${escapeHtml(m.desc)}</div>
        </button>`;
      }).join('');

      $('overlay').innerHTML = `<div class="layer"><section class="panel">
        <h1>改卡贴纸盒</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
        <p class="draft-sub">选一张卡，随时免费换贴已拥有的贴纸（当前：${escapeHtml(tInfo.title)}）</p>
        <div class="toolbox-cards">${cardsStrip}</div>
        <div class="mod-grid-4">${modsHtml}</div>
        <button type="button" class="simple-btn sun wide" id="tbDoneBtn">贴好了</button>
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
            toast('在战后三选一或小卖部就能买到这张贴纸！', 1800);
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

  /* ==================== 我的卡册（出战牌库管理 + 精简弱卡 + 认出真名） ==================== */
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
    return true;
  }

  function renderAlbum() {
    renderBambooTray($('albumRelicStrip'), $('albumRelicManageBar'), $('albumRelicShelf'), $('albumRelicTitle'));

    const deckIds = World.getActiveDeckIds(state);
    const deckCountEl = $('albumDeckCountText');
    if (deckCountEl) deckCountEl.textContent = `出战牌库 ${deckIds.length} 张`;

    const trimBtn = $('albumQuickTrimBtn');
    const hintEl = $('albumSwapHint');
    if (trimBtn) {
      trimBtn.classList.toggle('active', ui.albumTrimMode);
      trimBtn.textContent = ui.albumTrimMode ? '完成精简' : '点卡精简';
    }
    if (hintEl) {
      hintEl.textContent = ui.albumTrimMode
        ? '点击任意卡移出或加回出战牌库（最少保留8张）'
        : '点卡牌查看详情或认出真名';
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
      grid.innerHTML = '<div class="album-empty">这个阵营还没有收集到卡牌</div>';
      return;
    }

    grid.innerHTML = list.map((e, idx) => {
      const { def, stats, facRole } = getCardDisplay(e.cardId, e);
      const sch = Cards.SCHOOLS[def.school] || Cards.SCHOOLS.wind;
      const needsAwaken = facRole.isUnawakened;
      const copyCount = World.getCardDeckCount(state, e.cardId);
      const inDeck = copyCount > 0;

      let badgeHtml = '';
      if (needsAwaken) badgeHtml = '<em class="ac-status ready-tag">认出真名</em>';
      else if (!inDeck) badgeHtml = '<em class="ac-status rest-tag">已移出</em>';
      else if (copyCount > 1) badgeHtml = `<em class="ac-status">×${copyCount}张</em>`;

      return `<button type="button" class="album-card ${needsAwaken ? 'is-unawakened' : ''} ${!inDeck ? 'is-resting' : ''}" data-album-card="${escapeHtml(e.cardId)}">
        ${badgeHtml}
        <div class="album-card-art"><canvas id="albCv_${idx}" width="110" height="154"></canvas></div>
        <div class="album-card-foot" style="--tone:${escapeHtml(facRole.facColor || sch.color)}">
          <span class="ac-fac">${escapeHtml(facRole.facShort)}</span>
          <b class="ac-atk">${stats.chips}</b>
        </div>
      </button>`;
    }).join('');

    list.forEach((e, idx) => {
      paintCardToCanvas($(`albCv_${idx}`), e.cardId, e);
    });

    grid.querySelectorAll('[data-album-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.albumCard;
        if (ui.albumTrimMode) {
          const res = World.toggleCardInDeck(state, cid);
          playChooseSound();
          toast(res.msg, 1600);
          renderAlbum();
          return;
        }
        playChooseSound();
        openCardDetail(cid);
      });
    });
  }

  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const { def, info, stats, facRole } = getCardDisplay(cardId, entry);
    const needsAwaken = facRole.isUnawakened;
    const mod = entry.modId ? World.getModById(entry.modId) : null;
    const copyCount = World.getCardDeckCount(state, cardId);
    const inDeck = copyCount > 0;

    const cleanDetailAssist = String(facRole.assistDesc || '').replace(/^助阵[：:]\s*/, '').trim();
    const assistLine = !needsAwaken && cleanDetailAssist
      ? `选中一起出拍效果：${cleanDetailAssist}`
      : (needsAwaken ? '点上方按钮认出真名后，战力暴涨并解锁阵营加成！' : `${facRole.facName} · 凑齐 2 张以上同阵营一起拍出伤害翻倍`);

    $('overlay').innerHTML = `<div class="layer">
      <section class="panel">
        <h1>${escapeHtml(info.title)}</h1>
        <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

        <div class="detail-top-hero">
          <div class="detail-card-mini"><canvas id="detailCardCv" width="140" height="196"></canvas></div>
          <div class="detail-hero-info">
            <div class="card-meta-line">
              <span class="tag-chip" style="--chip-c:${escapeHtml(facRole.facColor)}">${escapeHtml(needsAwaken ? '未认出废卡' : `${facRole.facName}${facRole.roleName ? ` · ${facRole.roleName}` : ''}`)}</span>
              ${mod ? `<span class="mod-chip" style="--mod-c:${mod.color}">${escapeHtml(mod.name)}</span>` : ''}
            </div>
            <p class="detail-perk-line">${escapeHtml(needsAwaken ? '这世界没人认识他，当成废卡扔在角落——快认出他的真名！' : (def.perk || def.flavor || assistLine))}</p>
          </div>
        </div>

        ${needsAwaken ? `<button type="button" class="simple-btn teal wide" id="detailAwakenBtn" style="height:46px;font-size:16px;margin-bottom:9px"><svg><use href="#bolt"></use></svg> 认出真名！</button>` : ''}

        <div class="formula-card">
          <div class="formula-left">
            <div class="formula-label">${needsAwaken ? '当前废卡战力（认出真名立即暴涨）' : '单卡战力 &amp; 出拍特效'}</div>
            <div class="formula-eq">${escapeHtml(assistLine)}</div>
          </div>
          <div class="formula-total">
            <small>战力</small>
            <b>${stats.chips}</b>
          </div>
        </div>

        <div class="btn-row">
          <button type="button" class="simple-btn ${inDeck ? '' : 'teal'}" id="detailToggleDeckBtn">
            ${inDeck ? (copyCount > 1 ? `移出1张 (当前×${copyCount})` : '移出出战牌库') : '加入出战牌库'}
          </button>
          <button type="button" class="simple-btn" id="detailOpenModBtn">贴纸盒</button>
        </div>

        <button type="button" class="simple-btn sun wide" id="detailCloseBtn">返回卡册</button>
      </section>
    </div>`;

    paintCardToCanvas($('detailCardCv'), cardId, entry);

    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('detailCloseBtn').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('detailOpenModBtn').addEventListener('click', () => {
      playP5Click();
      openModToolboxOverlay(cardId);
    });

    $('detailToggleDeckBtn').addEventListener('click', () => {
      const res = World.toggleCardInDeck(state, cardId);
      playChooseSound();
      toast(res.msg, 1600);
      if (ui.view === 'album') renderAlbum();
      openCardDetail(cardId);
    });

    $('detailAwakenBtn')?.addEventListener('click', () => {
      closeOverlay();
      triggerTrueNameAwakening(cardId, {}, () => {
        openCardDetail(cardId);
      });
    });
  }

  /* ==================== 战绩档案与 12 关对手墙 ==================== */
  function openReputationOverlay() {
    clearScrollBanner();
    playPageSound();
    const rep = World.getReputationInfo(state.reputation);
    const rec = World.getCareerRecords(state);
    const summary = World.getTrophySummary(state);

    const cellsHtml = summary.wall.map((w) => {
      if (!w.defeated) {
        return `<div class="trophy-cell locked">
          <div class="trophy-art-box">
            <img src="${escapeHtml(w.portrait)}" alt="">
            <div class="trophy-chains"><svg><use href="#lock"></use></svg><small>${escapeHtml(w.code)}</small></div>
          </div>
          <div class="trophy-foot"><b>${escapeHtml(w.code)} ???</b><small>未击败</small></div>
        </div>`;
      }
      return `<div class="trophy-cell">
        <div class="trophy-art-box">
          <span class="trophy-grade ${trophyGradeCssClass(w.grade)}">${escapeHtml(w.grade || 'A')}</span>
          <img src="${escapeHtml(w.portrait)}" alt="${escapeHtml(w.rival)}">
          <div class="trophy-tape">${w.risky ? '翻倍过关' : '已击败'}</div>
        </div>
        <div class="trophy-foot">
          <b>${escapeHtml(w.code)} ${escapeHtml(w.rival)}</b>
          <small>${escapeHtml(w.kidTitle)}</small>
        </div>
      </div>`;
    }).join('');

    $('overlay').innerHTML = `<div class="p5-dossier-layer">
      <header class="topbar dossier-topbar">
        <h1>我的战绩档案</h1>
        <button type="button" class="round small" id="dossierCloseBtn"><svg><use href="#close"></use></svg></button>
      </header>
      <div class="p5-dossier-scroll scroll-area">
        <div class="dossier-hero-bar">
          <div class="dossier-hero-thumb"><img src="assets/v5-hero-victory.webp" alt=""></div>
          <div class="dossier-hero-meta">
            <div class="dossier-rank-title">${ransomHtml(rep.title, 0)}</div>
            <div class="dossier-heat-row">
              <span class="dossier-heat-pill">零钱 ${escapeHtml(formatMoney(state.moneyMao))}</span>
              <span class="dossier-heat-pill gold">S+ 评级 ${summary.sPlusCount}/12</span>
            </div>
            <div class="dossier-desc">${escapeHtml(rep.desc)}</div>
          </div>
        </div>

        <div class="dossier-records-grid">
          <div class="dossier-rec-box"><b>${formatNum(rec.bestShotDmg)}</b><small>最高一拍</small></div>
          <div class="dossier-rec-box"><b>${rec.bestSingleFlip || 0}张</b><small>单拍连掀</small></div>
          <div class="dossier-rec-box"><b>${state.scrollsUsed || 0}本</b><small>已买兵书</small></div>
          <div class="dossier-rec-box"><b>${(state.purchasedPacks || []).length}/6</b><small>已拆卡包</small></div>
        </div>

        <div class="trophy-wall-head">
          <b>12 关对手击败墙</b>
          <span>已赢 ${summary.defeatedCount} / ${summary.total}</span>
        </div>
        <div class="trophy-wall-grid">${cellsHtml}</div>
      </div>
    </div>`;

    $('dossierCloseBtn').addEventListener('click', () => { playPageSound(); closeOverlay(); });
  }

  /* ==================== 重新开始二次确认 ==================== */
  function openResetConfirmOverlay() {
    SFX?.telegraphWarn?.();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>确定重新开始吗？</h1>
      <button type="button" class="dismiss" id="ovClose" aria-label="关闭"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">清空当前所有卡牌、兵书等级、宝物和闯关进度，从第一包合买卡重新开始拍卡？</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">保留进度</button>
        <button type="button" class="simple-btn danger" id="confirmReset">重新开始</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('cancelReset').addEventListener('click', () => { playP5Click(); closeOverlay(); });
    $('confirmReset').addEventListener('click', () => {
      playStampSound();
      clearTallyPopTimers();
      state = World.resetSave();
      lastVictoryReport = null;
      lastBondSignature = '';
      ui.shopMode = 'browse';
      ui.specialPackFlow = null;
      ui.albumFilter = 'all';
      ui.albumTrimMode = false;
      ui.selectedTrayIdx = -1;
      if (mapRenderer) {
        mapRenderer.setState(state);
        mapRenderer.setActZoom(1, { immediate: true });
      }
      syncZoomTabs('act1');
      closeOverlay();
      switchView('home');
      toast('已重置进度，随时开始拍卡！', 2000);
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
      if (mapRenderer) {
        const curAct = clamp(state.act || 1, 1, 4);
        mapRenderer.setActZoom(curAct, { immediate: true });
        syncZoomTabs(`act${curAct}`);
      }
      switchView('map');
    });

    // 2. 大地图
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
      SFX?.bankPot?.();
      syncGlobalUI();
      toast(`奖金 +${formatMoney(res.bankedMao)} 已装进兜里！去小卖部买卡包和兵书吧！`, 2200);
    });
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.addEventListener('click', () => applyMapZoomMode(btn.dataset.zoom));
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
    $('discardBtn')?.addEventListener('click', discardSelectedHandCards);
    $('deckPileBtn')?.addEventListener('click', openDeckPileOverlay);
    $('inlSkipTutBtn').addEventListener('click', () => {
      playP5Click();
      World.fastForwardOpening(state, true);
      Cards.clearTextureCache?.();
      setBattleTutorialStep(0);
      renderHand();
      updateBattleHUD();
      updateBalatroFormulaBar(null);
      toast('已跳过教学，自由选牌开拍！', 1900);
    });

    // 4. 小卖部与拆包台
    $('shopBackBtn').addEventListener('click', () => {
      if (ui.specialPackFlow) return;
      if (packExp && (packExp.phase === 'tear' || packExp.phase === 'rub') && Array.isArray(packExp.cards)) {
        for (const it of packExp.cards) {
          if (it?.card && !it._settled) {
            it._settled = true;
            World.addCardToCollection(state, it.card.id, {
              awakened: false,
              allowDeckCopy: ui.activePackId === 'pack1_coop'
            });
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

    // 5. 我的卡册
    const leaveAlbum = () => {
      playPageSound();
      ui.albumTrimMode = false;
      switchView(ui.returnFromAlbum || 'map');
    };
    $('albumBackBtn').addEventListener('click', leaveAlbum);
    $('albumGoBackBtn').addEventListener('click', leaveAlbum);
    $('albumQuickTrimBtn')?.addEventListener('click', () => {
      playP5Click();
      ui.albumTrimMode = !ui.albumTrimMode;
      renderAlbum();
    });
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
      if (ui.view === 'shop' && (ui.shopMode !== 'browse' || ui.specialPackFlow) && packExp) {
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
          World.addCardToCollection(state, item.card.id, {
            awakened: false,
            allowDeckCopy: ui.activePackId === 'pack1_coop'
          });
          World.saveState(state);
          syncGlobalUI();
        }
      },
      onComplete: (items) => {
        if (Array.isArray(items)) {
          for (const it of items) {
            if (it?.card && !it._settled) {
              it._settled = true;
              World.addCardToCollection(state, it.card.id, {
                awakened: false,
                allowDeckCopy: ui.activePackId === 'pack1_coop'
              });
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
      discardSelectedHandCards,
      openDeckPileOverlay,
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
