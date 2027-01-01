/* 《这卡我炸定了》v4.2.0 · 全 UI 总装与 20 法则交互总控
 * 完整串联：
 * - V4SFX (sfx.js)
 * - V4Cards (cards-v4.js)
 * - V4Physics (physics-v4.js)
 * - V4Packs (pack-v4.js)
 * - V4World (world-v4.js)
 * - V4MapRenderer (map-render.js)
 */
(function () {
  'use strict';

  const VERSION = '4.2.0';
  const SFX = window.V4SFX;
  const Cards = window.V4Cards;
  const Phys = window.V4Physics;
  const Packs = window.V4Packs;
  const World = window.V4World;
  const MapRendererCtor = window.V4MapRenderer;

  const $ = (id) => document.getElementById(id);

  let state = null;
  let sim = null;
  let mapRenderer = null;
  let packExp = null;
  let peelRitual = null;
  let dragAim = null;
  let toastTimer = null;

  const ui = {
    view: 'home',
    returnFromAlbum: 'map',
    returnFromShop: 'map',
    packIdx: 0,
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
    ended: false
  };

  /* ==================== 通用工具与存档辅助 ==================== */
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

  function toast(msg, ms = 2200) {
    clearTimeout(toastTimer);
    toastAt = Date.now();
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function ensureExtendedFields() {
    if (!state) return;
    if (typeof state.freePacks !== 'number' || Number.isNaN(state.freePacks) || state.freePacks < 0) {
      state.freePacks = 0;
    }
    if (!Array.isArray(state.unlockedMods)) {
      state.unlockedMods = [];
    }
    // 把已装在卡牌上的改卡同步回 unlockedMods
    for (const entry of state.collection || []) {
      if (entry.modId && !state.unlockedMods.includes(entry.modId)) {
        state.unlockedMods.push(entry.modId);
      }
    }
    if (state.craftUnlocked && state.unlockedMods.length === 0) {
      state.unlockedMods.push('swallow_fold', 'talc_powder');
    }
    // 满 100 拆包进度自动折算为免费赠包券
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
      (state.collection || []).some((e) => (e.peelStage || 0) > 0 || !!e.modId)
    );
  }

  function getEntry(cardId) {
    return World.getCollectionEntry(state, cardId);
  }

  function getActiveStriker() {
    const id = state.handIds[state.activeSlot] || state.handIds[0] || state.collection[0]?.cardId;
    const entry = getEntry(id) || state.collection[0];
    return {
      cardId: entry.cardId,
      def: Cards.CARD_MAP[entry.cardId] || Cards.CARDS[0],
      peelStage: entry.peelStage || 0,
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
      comeback: isComebackActive(),
      prevSchool: battle.prevSchool
    };
  }

  function bankPotAndGrantTickets() {
    const res = World.bankPot(state);
    // world-v4.js bankPot 会按每 100 拆包进度折 5 毛，此处将其转为真正的免费赠包券 state.freePacks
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
    toast(SFX.isEnabled() ? '音效已开启' : '已静音');
  }

  /* ==================== 全局 HUD 与视图切换 ==================== */
  function syncGlobalUI() {
    ensureExtendedFields();
    const moneyStr = formatMoney(state.moneyMao);
    const rep = World.getReputationInfo(state.reputation);
    const readyFakes = World.getReadyFakes(state);
    const unpeeledFakes = (state.collection || []).filter((e) => Cards.CARD_MAP[e.cardId]?.isFake && (e.peelStage || 0) < 3);

    // Home
    const prog = hasPlayProgress();
    $('homeStartText').textContent = prog ? '继续放学炸卡' : '走进梧桐巷';
    $('homeSubLabel').textContent = prog
      ? `${rep.title} · ${World.ACTS[state.act || 1].name} · 已收 ${state.collection.length}/${Cards.CARDS.length} 卡`
      : '放学后的旧井盖 · 梧桐小区';
    $('homeResetBtn').classList.toggle('hidden', !prog);

    // Map HUD
    $('mapRepTitle').textContent = rep.title;
    $('mapActPill').textContent = World.ACTS[state.act || 1].name;
    $('mapWallet').textContent = moneyStr;
    $('mapPackPtsTag').textContent = state.freePacks > 0
      ? `赠包 ×${state.freePacks}`
      : `赠包 ${state.packPts || 0}/100`;

    const shopBadge = $('mapShopBadge');
    const packCountHint = state.freePacks > 0 ? state.freePacks : Math.floor(state.moneyMao / 5);
    shopBadge.textContent = state.freePacks > 0 ? `免${state.freePacks}` : String(packCountHint);
    shopBadge.classList.toggle('hidden', packCountHint <= 0);
    shopBadge.classList.toggle('red', state.freePacks > 0);

    const fakeBadge = $('mapFakeBadge');
    if (readyFakes.length > 0) {
      fakeBadge.textContent = '擦!';
      fakeBadge.classList.remove('hidden');
    } else if (unpeeledFakes.length > 0) {
      fakeBadge.textContent = String(unpeeledFakes.length);
      fakeBadge.classList.remove('hidden');
    } else {
      fakeBadge.classList.add('hidden');
    }

    // Pot bar on map
    const hasPot = state.pot && state.pot.mao > 0;
    $('mapPotBar').classList.toggle('hidden', !hasPot);
    if (hasPot) {
      $('mapPotMult').textContent = `×${state.pot.mult.toFixed(1)}`;
      $('mapPotMoney').textContent = `连炸彩池 ${formatMoney(state.pot.mao)}`;
      $('mapPotMeta').textContent = `连胜 ${state.pot.streak} 场 · +${state.pot.packPts} 赠包进度`;
    }

    // Map bottom rumor & recommended node
    $('mapRumorText').textContent = World.getAmbientRumor(state);
    const recId = World.getRecommendedNodeId(state);
    const recNode = World.NODE_MAP[recId];
    $('mapQuickGoLabel').textContent = recNode ? recNode.name : '去切磋';

    // Shop counters
    $('shopWallet').textContent = moneyStr;
    $('shopFreePill').classList.toggle('hidden', state.freePacks <= 0);
    $('shopFreeNum').textContent = `×${state.freePacks}`;
    $('shopPtsNum').textContent = `${state.packPts || 0}/100`;
    $('shopPtsPill').classList.toggle('hidden', state.freePacks > 0);
    syncPityUI();

    // Album counters
    $('ownedNum').textContent = String(state.collection.length);
    $('totalCardsNum').textContent = String(Cards.CARDS.length);

    // Battle relic count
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

  function switchView(v) {
    if (Date.now() - toastAt > 400) clearToast();
    ui.view = v;
    document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
    $('view-' + v).classList.add('active');

    if (v === 'home') $('edge').style.backgroundImage = 'var(--cover)';
    else if (v === 'map') $('edge').style.backgroundImage = 'var(--worldmap)';
    else if (v === 'shop') $('edge').style.backgroundImage = 'var(--kiosk)';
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
            toast('第二幕「青藤街区」豁然展开！文具街与少年宫已现身！', 3400);
            syncGlobalUI();
          });
        }
      });
    } else if (v === 'battle') {
      requestAnimationFrame(() => sim && sim.resize());
      renderHand();
      renderStyleTabs();
      updateBattleHUD();
    } else if (v === 'shop') {
      renderShopShelf();
      requestAnimationFrame(() => {
        if (!packExp) return;
        packExp.resize();
        packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount || 0 });
      });
    } else if (v === 'album') {
      $('albumGoBackText').textContent = ui.returnFromAlbum === 'battle' ? '回到井盖' : '回到地图';
      renderAlbum();
    }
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
        toast('远眺青藤街区：击败篮球场·夏燃后即可跨出北门！');
      }
    } else {
      mapRenderer.setActZoom(2, { zoom: 1.0, sfx: true });
      if ((state.act || 1) < 2) {
        toast('全景远眺：云端天外擂台与江城大桥正待强者破雾');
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
      if (state.act >= 2 && ui.packIdx === 0) ui.packIdx = 1;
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
          <small>${escapeHtml(node.kidTitle)} · ${escapeHtml(node.place)}</small>
        </div>
      </div>
      <div class="intent-box">
        <svg><use href="#lock"></use></svg>
        <div><b>尚未解锁</b><p>${escapeHtml(st.lockReason)}</p></div>
      </div>
      <div class="card-callout">解锁后可得：${escapeHtml(st.unlockRewardText || '丰厚赏金与肉鸽构筑')}</div>
      <button type="button" class="simple-btn sun wide" id="lockedGoRec">前往当前推荐据点</button>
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
      <p class="card-desc" style="color:#ffdf95;margin-bottom:8px">${escapeHtml(lm.subtitle)}</p>
      <div class="pre-quote">${escapeHtml(lm.teaser)}</div>
      <div class="card-callout"><b>解封前路：</b>${escapeHtml(lm.unlockHint)}</div>
      <button type="button" class="simple-btn sun wide" id="lmCloseBtn">收回目光</button>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('lmCloseBtn').addEventListener('click', closeOverlay);
  }

  function openReputationOverlay() {
    SFX.clack(false, 0.4);
    const rep = World.getReputationInfo(state.reputation);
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
            <i class="relic-icon" style="width:32px;height:32px;background-position:${(r.tile % 3) * 50}% ${Math.floor(r.tile / 3) * 50}%"></i>
            <div><b>${escapeHtml(r.name)} · ${escapeHtml(r.tag)}</b><small>${escapeHtml(r.desc)}</small></div>
          </div>`;
        }).join('')
      : `<p class="card-desc" style="margin:4px 0">尚未收集街区法宝，打赢发小触发三选一即可带走。</p>`;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(rep.title)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">${escapeHtml(rep.desc)}</p>
      <div class="win-metrics">
        <div class="metric-box"><b>${rep.rep}</b><small>名声值</small></div>
        <div class="metric-box"><b>${state.stats?.totalWins || 0}</b><small>胜场</small></div>
        <div class="metric-box"><b>${state.stats?.maxStreak || 0}</b><small>最高连炸</small></div>
      </div>
      ${rep.next ? `<div class="res-box"><div class="res-top"><span>下一称号：${escapeHtml(rep.next.title)}</span><b>${rep.progressPct}%</b></div><div class="res-track"><i style="width:${rep.progressPct}%"></i></div></div>` : ''}
      <div class="intel-block">
        <h2>已领悟手法</h2>
        <div class="feature-row">${styleTags}</div>
      </div>
      <div class="intel-block">
        <h2>街区法宝 (${(state.relics || []).length}/${World.getRelicList().length})</h2>
        <div class="syn-list">${relicsHtml}</div>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
  }

  /* ==================== 弹层 1：约战前确认 (#1 风险回报 + #9 事前透明) ==================== */
  function openPreBattleOverlay(nodeId, defaultRisky = false) {
    const node = World.NODE_MAP[nodeId];
    const st = World.getNodeStatus(state, nodeId);
    if (!node || !st) return;

    const preview = World.getBattlePreview(nodeId);
    const safeCfg = preview.safe;
    const riskyCfg = preview.risky;
    let pickRisky = !!defaultRisky;

    const features = [];
    if (safeCfg.hasRidges) features.push({ label: '井盖凸棱', col: '#ffce62' });
    if (safeCfg.puddles.length) features.push({ label: `浅水洼 ×${safeCfg.puddles.length}`, col: '#64d8ff' });
    if (safeCfg.oilSpots.length) features.push({ label: `暗虹油膜 ×${safeCfg.oilSpots.length}`, col: '#d48cff' });
    if (safeCfg.cards.some((c) => (c.stackZ || 0) > 0)) features.push({ label: '叠卡压阵', col: '#ff9452' });
    if (safeCfg.cards.some((c) => Cards.CARD_MAP[c.cardId]?.mat === 'film' || c.wet)) features.push({ label: '覆膜吸地', col: '#7eeada' });
    if (safeCfg.cards.some((c) => Cards.CARD_MAP[c.cardId]?.mat === 'iron' || c.mat === 'iron')) features.push({ label: '重铁卡阵', col: '#ffca44' });

    const featHtml = features.map((f) => `<span class="tag-chip" style="--chip-c:${f.col}">${f.label}</span>`).join('');
    const intentHtml = safeCfg.enemyMove
      ? `<div class="intent-box">
           <svg><use href="#warn"></use></svg>
           <div>
             <b>对手阵眼招式 · ${escapeHtml(safeCfg.enemyMove.name)}（${safeCfg.enemyMove.turns} 拍蓄势）</b>
             <p>${escapeHtml(safeCfg.enemyMove.desc)}。提前翻掉红框阵眼卡可破招打断，奖 +1 气势与额外零花钱！</p>
           </div>
         </div>`
      : '';

    const potBanner = (state.pot && state.pot.mao > 0)
      ? `<div class="pot-decision-box">当前连炸彩池：<b>${formatMoney(state.pot.mao)}（${state.pot.mult.toFixed(1)}×）</b>，再胜升至 <b>${World.getPotMultiplier(state.pot.streak + 1).toFixed(1)}×</b>；若败北未落袋彩池清零！</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(node.name)} · 约战</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>

      <div class="pre-head">
        <i class="portrait" style="background-position:${(node.avatarIdx % 3) * 50}% ${Math.floor(node.avatarIdx / 3) * 50}%"></i>
        <div class="pre-head-txt">
          <b>${escapeHtml(node.kid)} ${node.isBoss ? '<em class="badge" style="--g-col:#ffe48c;--g-ink:#8c1d10">首领</em>' : ''}</b>
          <small>${escapeHtml(node.kidTitle)} · ${st.cleared ? `已胜 ${st.winCount} 场` : `最佳进度 ${st.bestPct}%`}</small>
        </div>
      </div>

      <div class="pre-quote">${escapeHtml(World.getNodeDialogue(state, nodeId))}</div>
      <div class="feature-row">${featHtml}</div>
      ${intentHtml}
      <div class="shortcut-box"><b>巧解思路：</b>${escapeHtml(safeCfg.shortcutHint)}</div>
      ${potBanner}

      <div class="route-grid">
        <button type="button" class="route-card ${!pickRisky ? 'active' : ''}" id="routeSafe">
          <div class="route-head"><b>常规切磋</b><span class="route-tag">稳</span></div>
          <div class="route-meta">${safeCfg.cardCount} 张卡阵 · 共 ${safeCfg.maxShots} 拍<br>标准手感磨合</div>
          <div class="route-reward">赏 ${formatMoney(safeCfg.rewardMao)} · +${safeCfg.rewardPackPts} 包进度</div>
        </button>

        <button type="button" class="route-card risky ${pickRisky ? 'active' : ''}" id="routeRisky">
          <div class="route-head"><b>加码豪赌</b><span class="route-tag">险 ×2.5</span></div>
          <div class="route-meta">加插铁卡 (${riskyCfg.cardCount}张) · 少 1 拍 (${riskyCfg.maxShots}拍)<br>高危高爆事前透明</div>
          <div class="route-reward">赏 ${formatMoney(riskyCfg.rewardMao)} · +${riskyCfg.rewardPackPts} 包进度</div>
        </button>
      </div>

      <div class="pre-hand-bar">
        <span>首发手牌<br><small style="color:#9eb2c6">点卡快速更换</small></span>
        <div class="pre-hand-cards" id="preHandCards"></div>
      </div>

      <button type="button" class="simple-btn sun wide" id="preStartBtn">蹲下开拍</button>
      ${node.canShop ? `<button type="button" class="simple-btn wide" id="preOpenShopBtn">先逛文具街秘藏摊拆包</button>` : ''}
    </section></div>`;

    const paintPreHand = () => {
      const box = $('preHandCards');
      if (!box) return;
      box.innerHTML = '';
      state.handIds.forEach((cid, idx) => {
        const entry = getEntry(cid) || state.collection[0];
        const def = Cards.CARD_MAP[entry.cardId];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pre-hand-slot';
        btn.setAttribute('aria-label', `更换 ${idx + 1} 号位手牌`);
        const cv = document.createElement('canvas');
        Cards.paintPreview(cv, def, { peelStage: entry.peelStage, modId: entry.modId, showAnomaly: true });
        btn.appendChild(cv);
        btn.addEventListener('click', () => {
          closeOverlay();
          ui.returnFromAlbum = 'map';
          state.activeSlot = idx;
          switchView('album');
          toast(`点选任意卡牌可换入 ${idx + 1} 号首发位`);
        });
        box.appendChild(btn);
      });
    };
    paintPreHand();

    const refreshRouteUI = () => {
      $('routeSafe').classList.toggle('active', !pickRisky);
      $('routeRisky').classList.toggle('active', pickRisky);
      $('preStartBtn').textContent = pickRisky ? '加码豪赌 · 蹲下开拍' : '蹲下开拍';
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
      startBattle(nodeId, pickRisky);
    });
    if (node.canShop && $('preOpenShopBtn')) {
      $('preOpenShopBtn').addEventListener('click', () => {
        closeOverlay();
        ui.returnFromShop = 'map';
        ui.packIdx = Packs.PACK_TYPES.findIndex((p) => p.id === (node.shopPackId || 'street20'));
        if (ui.packIdx < 0) ui.packIdx = 0;
        switchView('shop');
      });
    }
  }

  /* ==================== 井盖 2.5D 战斗核心循环 ==================== */
  function startBattle(nodeId, isRisky = false) {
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
    battle.ended = false;

    const unlocked = state.unlockedStyles || ['cup'];
    battle.style = unlocked.includes(cfg.defaultStyle) ? cfg.defaultStyle : 'cup';

    sim.loadBattle(cfg);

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
      const sch = Cards.SCHOOLS[def.school];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hand-card' + (idx === state.activeSlot ? ' chosen' : '') + (idx === flashSlot ? ' best-flash' : '');
      btn.style.setProperty('--tone', sch.color);
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage, modId: entry.modId, showAnomaly: true });
      btn.appendChild(cv);
      btn.addEventListener('click', () => {
        state.activeSlot = idx;
        SFX.clack(false, 0.35);
        renderHand();
      });
      wrap.appendChild(btn);
    });

    const st = getActiveStriker();
    const info = Cards.displayInfo(st.def, st.peelStage);
    const sch = Cards.SCHOOLS[st.def.school];
    $('activeSchool').textContent = sch.key;
    $('activeSchool').style.setProperty('--tone', sch.color);
    $('activeName').textContent = info.title;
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

    // 彩池 / 零花钱格
    const potBox = $('battlePotBox');
    if (state.pot && state.pot.mao > 0) {
      potBox.classList.add('has-pot');
      $('battlePotNum').textContent = `彩池 ${formatMoney(state.pot.mao)}`;
    } else {
      potBox.classList.remove('has-pot');
      $('battlePotNum').textContent = formatMoney(state.moneyMao);
    }

    // #11 背水一搏判定与高亮
    const comeback = isComebackActive();
    const shotsBox = $('shotsBox');
    shotsBox.classList.toggle('comeback', comeback);
    $('shotsPrefix').textContent = comeback ? '背水' : '剩';

    // #3 实时连招徽章
    const comboPill = $('comboPill');
    if (battle.combo >= 1) {
      const mult = [1.0, 1.3, 1.75, 2.3, 3.0, 4.0][Math.min(5, battle.combo)];
      comboPill.textContent = `连炸 ×${mult.toFixed(mult % 1 === 0 ? 0 : mult === 1.75 ? 2 : 1)}`;
      comboPill.classList.remove('hidden');
    } else {
      comboPill.classList.add('hidden');
    }

    // #8 一源两用气势槽渲染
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
      $('kidBubble').textContent = `${battle.config.kid}：「只剩最后 1 拍了！气势补满——爆气翻盘还是续拍稳局？」`;
      toast('背水一搏！气势补满 3 格 · 巧劲窗大幅扩宽！', 2800);
      updateBattleHUD();
    }
  }

  function pickBestHandSlotForBoard() {
    const targets = getRemainTargets();
    if (!targets.length) return state.activeSlot;
    const hasWet = targets.some((t) => t.wet || Phys.inPuddle(t.x, t.y, sim.puddles));
    const hasOil = targets.some((t) => t.oil || Phys.inOilSpot(t.x, t.y, sim.oilSpots));
    const hasHeavy = targets.some((t) => t.mat.id === 'iron' || t.mat.id === 'thick');

    let bestSlot = state.activeSlot;
    let bestScore = -1;
    state.handIds.forEach((cid, idx) => {
      const entry = getEntry(cid);
      const def = Cards.CARD_MAP[cid];
      if (!entry || !def) return;
      const tags = new Set(def.tags || []);
      let sc = (def.isFake ? (entry.peelStage || 0) * 28 + 16 : Cards.GRADE_MAP[def.grade].idx * 8);
      if (hasOil && (tags.has('fire') || def.school === 'ember')) sc += 45;
      if (hasWet && (tags.has('volt') || def.school === 'volt')) sc += 45;
      if (hasHeavy && (tags.has('iron') || tags.has('heavy') || def.school === 'heavy')) sc += 25;
      if (entry.modId) sc += 14;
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
      if (ui.view !== 'battle' || sim.simulating || battle.ended) return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      const pt = sim.screenToTable(e.clientX, e.clientY);
      dragAim = { anchor: pt, pull: pt };
      sim.preview = Phys.evaluateShot(sim, { ...dragAim, style: battle.style }, getActiveStriker(), getShotOpts());
    });

    cv.addEventListener('pointermove', (e) => {
      if (!dragAim || sim.simulating || battle.ended) return;
      dragAim.pull = sim.screenToTable(e.clientX, e.clientY);
      const pv = Phys.evaluateShot(sim, { ...dragAim, style: battle.style }, getActiveStriker(), getShotOpts());
      sim.preview = pv;

      if (!pv.valid) {
        setGaugeVisible(false);
        $('hintSpan').textContent = '往后拉蓄力 · 拖回起点可取消';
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

      // 中间协同/破招提示（按优先级显示最强亮点）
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

      // 右侧斩翻与总伤预估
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
        battle.prevSchool = st.def.school;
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

    battle.flipsTotal += stats.flippedCount || 0;
    if (stats.interruptedIntent) {
      battle.interruptsTotal += 1;
      battle.bonusMao += 2;
    }

    // 1. 先检查是否清盘胜利！
    const left = getRemainTargets().length;
    if (left === 0) {
      battle.ended = true;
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
      openWinPotOverlay(cfg, winInfo, potRes);
      return;
    }

    // 2. 更新 #3 连招倍率 & #8 气势积攒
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

    // 3. 未清盘：先推进 #9 对手阵眼招式倒计时！
    const intentRes = sim.advanceEnemyIntent();
    const firedEv = intentRes.events.find((e) => e.fired);

    // 4. 更新发小鲜活实时气泡台词
    const synIds = stats.synergyIds || [];
    if (firedEv) {
      $('kidBubble').textContent = `${kid}：「倒计时归零——吃我一招『${firedEv.name}』！」`;
    } else if (stats.interruptedIntent) {
      $('kidBubble').textContent = `${kid}：「哎呀！我的阵眼被你抢先破招打断了！(+1气势/+2毛)」`;
    } else if (synIds.includes('oil_fire')) {
      $('kidBubble').textContent = `${kid}：「哇靠！油膜遇火直接轰飞了一整片？！」`;
    } else if (synIds.includes('water_volt')) {
      $('kidBubble').textContent = `${kid}：「水洼导电把覆膜卡全震翘了，好刁的联动！」`;
    } else if (synIds.includes('water_slice')) {
      $('kidBubble').textContent = `${kid}：「斜切借水当冰壶撞飞一串，这谁顶得住！」`;
    } else if (stats.relayTriggered || synIds.includes('relay_sweep')) {
      $('kidBubble').textContent = `${kid}：「还能借自己垫在地上的卡二段接力？！」`;
    } else if (stats.triggeredMyth) {
      $('kidBubble').textContent = `${kid}：「刚才那道神明金影是什么？！这绝不是普通废卡！」`;
    } else if (synIds.includes('iron_impact')) {
      $('kidBubble').textContent = `${kid}：「这一记铁卡重震，半个井盖都在发抖！」`;
    } else if (synIds.includes('gap_cup')) {
      $('kidBubble').textContent = `${kid}：「翘边风口全被你灌穿了，手劲太狠！」`;
    } else if (stats.sweet) {
      $('kidBubble').textContent = `${kid}：「听见那声脆响没？巧劲拿捏得太准了！」`;
    } else if (stats.flippedCount >= 2) {
      $('kidBubble').textContent = `${kid}：「一拍连翻 ${stats.flippedCount} 张，还剩 ${left} 张！」`;
    } else if (stats.priedCount > 0) {
      $('kidBubble').textContent = `${kid}：「卡边被你撬翘了，趁现在换拱掌灌风！」`;
    } else if (stats.flippedCount === 0) {
      $('kidBubble').textContent = `${kid}：「没翻动！避开卡正中，瞄翘起边外侧或先扣角！」`;
    } else {
      $('kidBubble').textContent = `${kid}：「翻了 1 张，还剩 ${left} 张！」`;
    }

    // 5. 再检查拍数耗尽 → 败北 (#13 功亏一篑 + #14 1 秒极速重拍)
    if (battle.shotsLeft <= 0) {
      battle.ended = true;
      updateBattleHUD();
      const pct = sim.getProgressPct();
      const lossInfo = World.recordBattleLoss(state, battle.nodeId, pct);
      syncGlobalUI();
      SFX.telegraphWarn();
      openLossOverlay(cfg, lossInfo, left);
      return;
    }

    // 6. 检查是否进入 #11 背水一搏
    updateBattleHUD();
    triggerComebackIfNeeded();
  }

  /* ==================== 弹层 2：胜利彩池抉择 (#2 Press Your Luck) ==================== */
  function openWinPotOverlay(cfg, winInfo, potRes) {
    const unlocks = [];
    if (winInfo.newlyUnlockedStyles && winInfo.newlyUnlockedStyles.length) {
      for (const s of winInfo.newlyUnlockedStyles) {
        const meta = World.STYLE_META[s];
        unlocks.push(`领悟新手法<b>「${meta ? meta.name : s}」</b>（${Phys.STYLES[s]?.tip || ''}）`);
      }
    }
    if (winInfo.craftJustUnlocked) {
      if (!state.unlockedMods.length) state.unlockedMods.push('swallow_fold', 'talc_powder');
      World.saveState(state);
      unlocks.push('解锁<b>手工改卡</b>！可在书包卡册自由给手牌贴铁、抹粉、折燕尾！');
    }
    if (winInfo.act2JustUnlocked) {
      unlocks.push('冲出梧桐小区北门！解锁第二幕<b>「青藤街区」</b>，回地图见证全景拉远！');
    }
    const readyNow = (winInfo.resonanceUpdates || []).filter((u) => u.justBecameReady);
    if (readyNow.length) {
      const def = Cards.CARD_MAP[readyNow[0].cardId];
      unlocks.push(`伪标<b>「${def?.fakeName || '残卡'}」</b>实战共鸣已满，回书包即可亲手擦漆破壳！`);
    }

    const unlockHtml = unlocks.length
      ? `<div class="unlock-banner">${unlocks.map((u) => `<div>· ${u}</div>`).join('')}</div>`
      : '';

    // 寻找下一场推荐连战据点
    const recNextId = World.getRecommendedNodeId(state);
    const nextNode = World.NODE_MAP[recNextId] || World.NODE_MAP[battle.nodeId];
    const nextMult = potRes.nextMult;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>炸穿了！</h1>
      <div class="pre-head" style="margin-bottom:8px">
        <i class="portrait" style="background-position:${(cfg.avatarIdx % 3) * 50}% ${Math.floor(cfg.avatarIdx / 3) * 50}%"></i>
        <div class="pre-head-txt">
          <b>${escapeHtml(cfg.kid)} 认输了</b>
          <small>共出 ${Math.max(1, battle.shotsUsed)} 拍 · 名声 +${winInfo.repEarned}（${escapeHtml(winInfo.reputationInfo.title)}）</small>
        </div>
      </div>
      <p class="card-desc">${escapeHtml(cfg.winLine)}</p>
      ${unlockHtml}

      <div class="win-metrics">
        <div class="metric-box"><b>×${potRes.mult.toFixed(1)}</b><small>连炸 ${potRes.streak} 胜倍率</small></div>
        <div class="metric-box"><b>${formatMoney(potRes.mao)}</b><small>当前彩池总额</small></div>
        <div class="metric-box"><b>+${potRes.packPts}</b><small>彩池赠包进度</small></div>
      </div>

      <div class="pot-decision-box">
        本局入池 ${formatMoney(potRes.addedMao)}${battle.bonusMao > 0 ? `（含破招赏 ${formatMoney(battle.bonusMao)}）` : ''}。
        若继续乘胜连战，下一胜彩池升至 <b>×${nextMult.toFixed(1)}</b>；若败北未落袋彩池清零！
      </div>

      <button type="button" class="simple-btn sun wide" id="winCashOut">见好就收 · 落袋回巷 (${formatMoney(potRes.mao)})</button>
      <button type="button" class="simple-btn danger wide" id="winPressLuck">乘胜连战 · 彩池冲 ×${nextMult.toFixed(1)} (${escapeHtml(nextNode.name)})</button>
    </section></div>`;

    $('winCashOut').addEventListener('click', () => {
      const banked = bankPotAndGrantTickets();
      SFX.bankPot();
      const extraMsg = banked.bonusPacks > 0
        ? `彩池 ${formatMoney(banked.bankedMao)} 已揣兜，并获免费赠包 ×${banked.bonusPacks}！`
        : `彩池 ${formatMoney(banked.bankedMao)} 已稳稳揣兜！`;
      toast(extraMsg, 2800);
      openDraftOverlay(() => {
        closeOverlay();
        switchView('map');
      });
    });

    $('winPressLuck').addEventListener('click', () => {
      SFX.clack(true, 0.55);
      openDraftOverlay(() => {
        closeOverlay();
        if (winInfo.act2JustUnlocked) {
          // 刚打赢夏燃解锁第二幕，先回地图欣赏电影级 Zoom-Out 拉远，同时保留连炸彩池！
          switchView('map');
        } else {
          openPreBattleOverlay(nextNode.id, false);
        }
      });
    });
  }

  /* ==================== 弹层 3：肉鸽三选一构筑 (#5 绝不重复同类) ==================== */
  function openDraftOverlay(onDone) {
    const choices = World.rollDraftChoices(state);

    const rowsHtml = choices.map((ch, idx) => {
      const typeClass = ch.type === 'mod' ? 'type-mod' : ch.type === 'relic' ? 'type-relic' : 'type-card';
      let visualHtml = '';
      if (ch.type === 'card') {
        visualHtml = `<div class="draft-visual"><canvas id="draftCardCv_${idx}"></canvas></div>`;
      } else if (ch.type === 'mod') {
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:${ch.color || '#ffce62'}"><svg><use href="#wrench"></use></svg></div></div>`;
      } else if (ch.relicId && ch.tile !== undefined) {
        visualHtml = `<div class="draft-visual"><i class="relic-icon" style="width:50px;height:50px;background-position:${(ch.tile % 3) * 50}% ${Math.floor(ch.tile / 3) * 50}%"></i></div>`;
      } else {
        visualHtml = `<div class="draft-visual"><div class="draft-emblem" style="--emblem-c:#7eeada"><svg><use href="#star"></use></svg></div></div>`;
      }

      return `<button type="button" class="draft-card ${typeClass}" data-draft="${idx}">
        ${visualHtml}
        <div class="draft-body">
          <div class="draft-kicker">
            <em>${escapeHtml(ch.categoryLabel)}</em>
            <span>${escapeHtml(ch.subtitle || ch.badge)}</span>
          </div>
          <b>${escapeHtml(ch.title)}</b>
          <small>${escapeHtml(ch.desc)}</small>
        </div>
        <svg style="color:#e8bd75;flex-shrink:0"><use href="#next"></use></svg>
      </button>`;
    }).join('');

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>战后三选一构筑</h1>
      <p class="draft-sub">新卡 · 手工改卡 · 街区法宝，挑一件改写物理规则</p>
      <div class="draft-list">${rowsHtml}</div>
    </section></div>`;

    choices.forEach((ch, idx) => {
      if (ch.type === 'card' && ch.cardId) {
        const cv = $(`draftCardCv_${idx}`);
        const def = Cards.CARD_MAP[ch.cardId];
        const entry = getEntry(ch.cardId);
        if (cv && def) {
          Cards.paintPreview(cv, def, { peelStage: entry?.peelStage || 0, modId: entry?.modId || null, showAnomaly: true });
        }
      }
    });

    $('overlay').querySelectorAll('[data-draft]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = choices[Number(btn.dataset.draft)];
        const beforeFree = state.freePacks || 0;
        const res = World.applyDraftChoice(state, choice);
        if (choice.type === 'mod' && choice.modId && !state.unlockedMods.includes(choice.modId)) {
          state.unlockedMods.push(choice.modId);
        }
        ensureExtendedFields();
        World.saveState(state);
        SFX.reveal(5);
        const freeHint = state.freePacks > beforeFree ? ' · 赠包进度已满，小卖部可免费拆 1 包！' : '';
        toast((res.summary || '构筑已生效') + freeHint, 2700);
        syncGlobalUI();
        if (typeof onDone === 'function') onDone();
      });
    });
  }

  /* ==================== 弹层 4：败北功亏一篑 (#13 + #14 1秒重拍) ==================== */
  function openLossOverlay(cfg, lossInfo, remainCount) {
    const prog = lossInfo.progress;
    const busted = lossInfo.busted;
    const bestLeft = Math.min(96, Math.max(4, prog.bestPct));

    const bustHtml = busted.lostMao > 0
      ? `<div class="bust-callout">未落袋的 <b>${busted.lostStreak} 连炸彩池（${formatMoney(busted.lostMao)}）</b> 已爆仓清零！下次记得见好就收。</div>`
      : '';

    const resNote = (lossInfo.resonanceUpdates && lossInfo.resonanceUpdates.length)
      ? `<div class="card-callout">不甘的战意让手牌伪标残卡获得了实战共鸣 +12！</div>`
      : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>差一口气！</h1>
      <p class="card-desc">${escapeHtml(cfg.kid)} 擦了擦额头：「就差最后 ${remainCount} 张，敢不敢立刻再来一把？」</p>

      <div class="soclose-card">
        <div class="soclose-head">
          <b>${prog.currentPct}%</b>
          <span>${prog.isNewBest ? '刷新本关最高进度！' : `距翻盘仅差 ${remainCount} 张`}</span>
        </div>
        <div class="soclose-track">
          <div class="soclose-fill" style="width:${prog.currentPct}%"></div>
          <div class="soclose-best" style="left:${bestLeft}%"><em>最佳 ${prog.bestPct}%</em></div>
        </div>
        <div class="soclose-foot">
          <span>${escapeHtml(cfg.place)}</span>
          <span>${cfg.isRisky ? '加码豪赌局' : '常规切磋局'}</span>
        </div>
      </div>

      ${bustHtml}
      ${resNote}

      <button type="button" class="simple-btn sun wide" id="lossQuickRetry">1 秒重拍</button>
      <button type="button" class="simple-btn wide" id="lossBackMap">回小区整备</button>
    </section></div>`;

    $('lossQuickRetry').addEventListener('click', () => {
      closeOverlay();
      SFX.clack(true, 0.5);
      startBattle(battle.nodeId, battle.isRisky);
    });
    $('lossBackMap').addEventListener('click', () => {
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 战斗法宝与 6 大系统碰撞速查弹层 ==================== */
  function openBattleIntelOverlay() {
    SFX.clack(false, 0.4);
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    const relicsHtml = relics.length
      ? relics.map((r) => `<div class="syn-row">
          <i class="relic-icon" style="width:32px;height:32px;background-position:${(r.tile % 3) * 50}% ${Math.floor(r.tile / 3) * 50}%"></i>
          <div><b>${escapeHtml(r.name)} · ${escapeHtml(r.tag)}</b><small>${escapeHtml(r.desc)}</small></div>
        </div>`).join('')
      : `<p class="card-desc" style="margin:2px 0 6px;text-align:left;color:#9eb2c6">暂未收集法宝（赢局后在三选一中选择街区法宝即可永久生效）。</p>`;

    const synHtml = Cards.SYNERGIES.map((s) => `<div class="syn-row">
      <span class="syn-badge" style="--syn-c:${s.color}">×${s.mult}</span>
      <div><b>${escapeHtml(s.name)}（${escapeHtml(s.pair)}）</b><small>${escapeHtml(s.desc)}</small></div>
    </div>`).join('');

    const cfg = battle.config;
    const hintHtml = cfg ? `<div class="shortcut-box"><b>本局巧解：</b>${escapeHtml(cfg.shortcutHint)}</div>` : '';

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>法宝与物理法则</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      ${hintHtml}
      <div class="intel-block">
        <h2>已装备街区法宝 (${relics.length})</h2>
        <div class="syn-list">${relicsHtml}</div>
      </div>
      <div class="intel-block">
        <h2>六大物理 × 元素涌现反应</h2>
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
      <p class="card-desc">本局拍卡进度不会保留${hasPot ? `（当前未落袋连炸彩池 ${formatMoney(state.pot.mao)} 仍会保留在地图顶栏，可先回巷揣兜）` : ''}。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="stayBattle">继续实拍</button>
        <button type="button" class="simple-btn sun" id="confirmLeave">返回地图</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('stayBattle').addEventListener('click', closeOverlay);
    $('confirmLeave').addEventListener('click', () => {
      closeOverlay();
      switchView('map');
    });
  }

  /* ==================== 沈婆婆小卖部（3 档卡包 + #15 保底 + 一毛筐） ==================== */
  function syncPityUI() {
    const p = state.pityCount || 0;
    const max = Packs.PITY_THRESHOLD || 5;
    const hot = p + 1 >= max;
    $('pityBox').classList.toggle('hot', hot);
    $('pityLabel').textContent = hot ? '下包必出惊喜大奖！' : '距惊喜大奖保底';
    $('pityCountText').textContent = `${p} / ${max} 包`;
    $('pitySegs').querySelectorAll('i').forEach((seg, idx) => {
      seg.classList.toggle('on', idx < p);
    });
  }

  function renderShopShelf() {
    const pk = Packs.PACK_TYPES[ui.packIdx];
    const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
    $('packSeriesSub').textContent = pk.sub;
    $('packTitleH1').textContent = pk.name;
    $('packEventText').textContent = pk.note;
    $('packLockChip').classList.toggle('hidden', unlocked);

    const btn = $('packActionBtn');
    btn.classList.remove('hidden');
    if (!unlocked) {
      btn.textContent = '青藤街区解锁后可拆';
      btn.disabled = true;
      btn.className = 'simple-btn';
    } else if (state.freePacks > 0) {
      btn.disabled = false;
      btn.textContent = `免费拆一包（赠券 ×${state.freePacks}）`;
      btn.className = 'simple-btn sun';
    } else {
      btn.disabled = false;
      btn.textContent = `花 ${pk.priceText} 拆一包`;
      btn.className = 'simple-btn sun';
    }

    $('packPeelShortcut').classList.add('hidden');
    $('fakePulseTag').classList.add('hidden');
    syncPityUI();
  }

  function buyAndTearCurrentPack() {
    const pk = Packs.PACK_TYPES[ui.packIdx];
    const unlocked = (state.act || 1) >= (pk.unlockAct || 1);
    if (!unlocked) {
      SFX.telegraphWarn();
      toast('先在傍晚篮球场击败夏燃，解锁第二幕「青藤街区」即可拆秘藏包！');
      return;
    }

    let usedFree = false;
    if (state.freePacks > 0) {
      state.freePacks -= 1;
      usedFree = true;
    } else {
      if (state.moneyMao < pk.price) {
        SFX.telegraphWarn();
        toast(`零花钱不足 ${pk.priceText}，去井盖赢一把或把彩池揣兜再来！`);
        return;
      }
      state.moneyMao -= pk.price;
    }

    ui.lastFoundFakeId = null;
    const rolled = packExp.startPack(pk, state.pityCount || 0, state.collection);
    state.pityCount = rolled.nextPity;
    World.saveState(state);
    syncGlobalUI();
    if (usedFree) toast('已使用 1 张免费赠包券！');
  }

  function onPackStateChange(snap) {
    if (snap.phase === 'preview') {
      renderShopShelf();
      return;
    }
    $('packActionBtn').disabled = false;
    $('packActionBtn').className = 'simple-btn sun';

    if (snap.phase === 'tear') {
      $('packEventText').textContent = snap.wasPityGuaranteed
        ? '保底金芒已亮！沿锯齿虚线向右撕开封口'
        : '沿锯齿虚线向右撕开封口';
      $('packActionBtn').textContent = '直接撕开';
      $('packPeelShortcut').classList.add('hidden');
      $('fakePulseTag').classList.add('hidden');
    } else if (snap.phase === 'rub') {
      const cur = snap.current;
      const pulseEl = $('fakePulseTag');
      if (!snap.revealed) {
        if (snap.suspenseActive || snap.pulsedFake || snap.pulsedJackpot) {
          pulseEl.textContent = cur?.card?.isFake
            ? '直觉共鸣 · 这张残卡沉得反常，继续慢搓！'
            : '惊喜大奖心跳升温 · 金芒即将破晓！';
          pulseEl.classList.remove('hidden');
        } else {
          pulseEl.classList.add('hidden');
        }
        $('packEventText').textContent = `第 ${snap.cardIdx + 1} / ${snap.total} 张 · 按住卡面向右下慢搓偷瞄角标`;
        $('packActionBtn').textContent = snap.suspenseLock ? '悬念升温中…' : '直接揭晓';
        $('packPeelShortcut').classList.add('hidden');
      } else if (cur) {
        const def = cur.card;
        const info = Cards.displayInfo(def, cur.peelStage);
        if (def.isFake) {
          ui.lastFoundFakeId = def.id;
          pulseEl.textContent = `异样残卡 · ${def.fakeName}（边缝透金芒）`;
          pulseEl.classList.remove('hidden');
          $('packEventText').textContent = `「${def.fakeName}」· ${def.fakeHint}`;
          $('packPeelShortcut').classList.remove('hidden');
        } else if (cur.isJackpot) {
          pulseEl.textContent = `惊喜大奖！${info.grade} · ${info.title}`;
          pulseEl.classList.remove('hidden');
          $('packPeelShortcut').classList.add('hidden');
          $('packEventText').textContent = `${info.grade} · ${info.title} · ${def.flavor}`;
        } else {
          pulseEl.classList.add('hidden');
          $('packPeelShortcut').classList.add('hidden');
          $('packEventText').textContent = `${info.grade} · ${info.title} · ${def.flavor}`;
        }
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '全部收进书包';
      }
    }
  }

  /* ==================== 书包卡册 & 法宝栏 ==================== */
  function renderAlbum() {
    // 1. 街区法宝栏
    const relics = (state.relics || []).map((id) => World.getRelicById(id)).filter(Boolean);
    $('albumRelicCount').textContent = `${relics.length} / ${World.getRelicList().length}`;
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
          if (r) { SFX.clack(false, 0.35); toast(`${r.name}：${r.desc}`, 3000); }
        });
      });
    } else {
      strip.innerHTML = `<div class="relic-empty">赢下发小切磋触发三选一即可收集街区法宝</div>`;
    }

    // 2. 3 列全出血大卡网格
    const grid = $('albumGrid');
    grid.innerHTML = '';
    const sorted = (state.collection || []).slice().sort((a, b) => {
      const ca = Cards.CARD_MAP[a.cardId];
      const cb = Cards.CARD_MAP[b.cardId];
      const ra = World.isFakeReadyToPeel(a) ? 1 : 0;
      const rb = World.isFakeReadyToPeel(b) ? 1 : 0;
      if (ra !== rb) return rb - ra;
      if (!!ca.isFake !== !!cb.isFake) return ca.isFake ? -1 : 1;
      const ea = state.handIds.includes(a.cardId) ? 1 : 0;
      const eb = state.handIds.includes(b.cardId) ? 1 : 0;
      if (ea !== eb) return eb - ea;
      return Cards.GRADE_MAP[Cards.displayInfo(cb, b.peelStage).grade].idx - Cards.GRADE_MAP[Cards.displayInfo(ca, a.peelStage).grade].idx;
    });

    sorted.forEach((entry) => {
      const def = Cards.CARD_MAP[entry.cardId];
      if (!def) return;
      const slotIdx = state.handIds.indexOf(entry.cardId);
      const readyPeel = World.isFakeReadyToPeel(entry);
      const modObj = World.getModById(entry.modId);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'album-card';
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage, modId: entry.modId, showAnomaly: true });
      btn.appendChild(cv);

      if (readyPeel) {
        const tag = document.createElement('em');
        tag.className = 'ready-tag';
        tag.textContent = '可擦漆!';
        btn.appendChild(tag);
      } else if (def.isFake && entry.peelStage < 3) {
        const tag = document.createElement('em');
        tag.className = 'fake-tag';
        tag.textContent = slotIdx >= 0 ? `异样·${slotIdx + 1}` : '异样';
        btn.appendChild(tag);
      } else if (slotIdx >= 0) {
        const tag = document.createElement('em');
        tag.textContent = `首发 ${slotIdx + 1}`;
        btn.appendChild(tag);
      }

      if (modObj) {
        const mb = document.createElement('span');
        mb.className = 'mod-badge-corner';
        mb.style.setProperty('--mod-c', modObj.color || '#7eeada');
        mb.textContent = `改·${modObj.short || modObj.name}`;
        btn.appendChild(mb);
      }

      btn.addEventListener('click', () => openCardDetail(entry.cardId));
      grid.appendChild(btn);
    });

    // 3. 底部出战首发缩略图
    const crew = $('tinyCrew');
    crew.innerHTML = '';
    state.handIds.forEach((id, idx) => {
      const entry = getEntry(id) || state.collection[0];
      const def = Cards.CARD_MAP[entry.cardId];
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `查看首发 ${idx + 1} 号卡`);
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage, modId: entry.modId, showAnomaly: true });
      b.appendChild(cv);
      b.addEventListener('click', () => openCardDetail(entry.cardId));
      crew.appendChild(b);
    });
  }

  /* ==================== 弹层 5：卡详 + 改卡切换 + 槽位装配 + 伪标共鸣 ==================== */
  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    if (!def) return;
    const info = Cards.displayInfo(def, entry.peelStage);
    const gr = info.gradeObj;
    const sch = Cards.SCHOOLS[def.school];
    const mat = Cards.MATERIALS[def.mat];
    const curSlot = state.handIds.indexOf(cardId);

    // 物理×元素标签
    const tagsHtml = (def.tags || []).map((tid) => {
      const t = Cards.TAGS?.[tid];
      return t ? `<span class="tag-chip" style="--chip-c:${t.color}">${t.name}</span>` : '';
    }).join('');

    // 伪标实战共鸣区块
    let resHtml = '';
    let peelBtnHtml = '';
    if (def.isFake) {
      if (entry.peelStage < 3) {
        const target = World.getResonanceTarget(entry.peelStage);
        const curRes = entry.resonance || 0;
        const pct = Math.min(100, Math.round((curRes / Math.max(1, target)) * 100));
        const ready = World.isFakeReadyToPeel(entry);
        resHtml = `<div class="res-box">
          <div class="res-top"><span>伪标实战共鸣（${entry.peelStage} → ${entry.peelStage + 1} 阶）</span><b>${curRes} / ${target}</b></div>
          <div class="res-track"><i style="width:${pct}%"></i></div>
          <div class="res-note">${ready
            ? '共鸣已满！漆面微烫龟裂，立刻亲手搓拭揭开真身！'
            : '带它上井盖实拍可快速攒满共鸣；如需抢先体验，也可点击下方试擦一阶。'}</div>
        </div>`;
        peelBtnHtml = `<button type="button" class="simple-btn ${ready ? 'sun' : 'teal'} wide" id="detailPeel">
          ${ready ? `亲手搓拭揭漆（破壳 ${entry.peelStage + 1}/3）` : `亲手试擦一阶（共鸣 ${pct}%）`}
        </button>`;
      } else {
        peelBtnHtml = `<button type="button" class="simple-btn sun wide" id="detailPeel">重温国运 SSR 破壳仪式</button>`;
      }
    }

    // 手工改卡切换区
    const unlockedMods = state.unlockedMods || [];
    const curMod = World.getModById(entry.modId);
    let modSectionHtml = '';
    if (unlockedMods.length > 0) {
      const modBtns = unlockedMods.map((mid) => {
        const m = World.getModById(mid);
        if (!m) return '';
        return `<button type="button" class="mod-opt ${entry.modId === mid ? 'active' : ''}" data-set-mod="${mid}" style="--mod-c:${m.color || '#ffce62'}">${escapeHtml(m.name)}</button>`;
      }).join('');
      modSectionHtml = `
        <div class="detail-section-title">
          <span>手工改卡词条</span>
          <small style="color:${curMod ? curMod.color : '#8ea0b5'}">${curMod ? curMod.name : '未改装'}</small>
        </div>
        <div class="mod-picker">
          <button type="button" class="mod-opt ${!entry.modId ? 'active' : ''}" data-set-mod="">原版素卡</button>
          ${modBtns}
        </div>
        ${curMod ? `<div class="card-callout" style="border-left-color:${curMod.color};color:#e7f6f4">${escapeHtml(curMod.desc)}</div>` : ''}
      `;
    } else {
      modSectionHtml = `<div class="detail-section-title"><span>手工改卡</span><small style="color:#8ea0b5">战后三选一或赢下巷口雨地解锁</small></div>`;
    }

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${escapeHtml(info.title)}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="card-big"><canvas id="detailCanvas"></canvas></div>
      <div class="card-meta-line">
        <em class="badge" style="--g-col:${gr.glow};--g-ink:${gr.ink}">${info.grade}</em>
        <strong class="faction" style="--tone:${sch.color}">${sch.key}</strong>
        <span>${mat.name} · ${info.tag}</span>
        ${tagsHtml}
      </div>
      <p class="card-desc">${escapeHtml(def.isFake ? def.stages[entry.peelStage].desc : def.flavor)}</p>
      <div class="card-callout">${escapeHtml(def.perk)}${entry.bonusPower ? ` · 淬炼底劲 +${entry.bonusPower}` : ''}</div>

      ${resHtml}
      ${modSectionHtml}

      <div class="detail-section-title"><span>井盖出战首发槽位</span><small style="color:#ffdf95">${curSlot >= 0 ? `当前第 ${curSlot + 1} 号位` : '未上场'}</small></div>
      <div class="slot-picker">
        ${[0, 1, 2].map((i) => `<button type="button" class="slot-btn ${curSlot === i ? 'active' : ''}" data-slot="${i}">首发 ${i + 1} 号位</button>`).join('')}
      </div>

      ${peelBtnHtml}
    </section></div>`;

    Cards.paintPreview($('detailCanvas'), def, { peelStage: entry.peelStage, modId: entry.modId, showAnomaly: true });
    $('ovClose').addEventListener('click', closeOverlay);

    $('overlay').querySelectorAll('[data-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.slot);
        World.equipCardToHand(state, idx, cardId);
        SFX.clack(false, 0.45);
        toast(`「${info.title}」已装入首发 ${idx + 1} 号位`);
        renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
      });
    });

    $('overlay').querySelectorAll('[data-set-mod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mid = btn.dataset.setMod;
        if (!mid) {
          entry.modId = null;
          World.saveState(state);
          toast('已恢复原版素卡状态');
        } else {
          World.applyModToCard(state, cardId, mid);
          const m = World.getModById(mid);
          toast(`已改装「${m ? m.name : mid}」`);
        }
        SFX.clack(true, 0.45);
        renderHand();
        if (ui.view === 'album') renderAlbum();
        openCardDetail(cardId);
      });
    });

    if (def.isFake && $('detailPeel')) {
      $('detailPeel').addEventListener('click', () => openPeelShowcase(cardId));
    }
  }

  /* ==================== 一毛散卡筐 ==================== */
  function openScatterBin() {
    ui.binCards = Packs.generateScatterBin(state.collection);
    ui.binSelected = -1;
    renderBinOverlay();
  }

  function renderBinOverlay() {
    const sel = ui.binCards[ui.binSelected];
    const title = !sel ? '点筐里的旧卡掂一掂' : sel.intuitionTitle;
    const desc = !sel
      ? '普通旧卡轻飘飘约 3 克；混进来的伪标残卡掂着发沉（超 11g），边缝透出微弱暗金裂纹。'
      : sel.intuitionHint;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>一毛散卡筐</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="bin-tray" id="binTray"></div>
      <div class="bin-note"><b>${escapeHtml(title)}</b><p>${escapeHtml(desc)}</p></div>
      <div class="btn-row">
        <button type="button" class="simple-btn sun" style="flex:1.4" id="binBuy" ${!sel ? 'disabled' : ''}>${sel?.isFake ? '1 毛捡漏淘走' : '花 1 毛买下'}</button>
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
        toast('零花钱不足 1 毛');
        return;
      }
      state.moneyMao -= 1;
      sel.bought = true;
      World.addCardToCollection(state, sel.cardId);
      World.saveState(state);
      syncGlobalUI();

      if (sel.isFake) {
        SFX.awaken();
        openPeelShowcase(sel.cardId);
      } else {
        SFX.clack(false, 0.5);
        ui.binSelected = -1;
        renderBinOverlay();
      }
    });
  }

  /* ==================== 全屏圣光亲手擦漆破壳仪式 ==================== */
  function openPeelShowcase(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    if (!def || !def.isFake) return;

    const replay = entry.peelStage >= 3;
    const fromSt = replay ? 0 : entry.peelStage;
    const toSt = Math.min(3, fromSt + 1);

    $('overlay').innerHTML = `<div class="showcase">
      <div class="radiant"></div>
      <button type="button" class="dismiss" id="ovClose" style="top:16px;right:16px;z-index:5"><svg><use href="#close"></use></svg></button>
      <div class="peel-top">
        <small id="peelSub">${escapeHtml(def.stages[fromSt].tag)}  ·  用手指在卡面来回搓拭</small>
        <h1 id="peelHead">抹去假漆涂层</h1>
      </div>
      <div class="peel-host"><canvas id="peelCanvas"></canvas></div>
      <div class="peel-bar"><i id="peelFill"></i></div>
      <p class="peel-msg" id="peelMsg">即将显现：${def.stages[toSt].grade} · ${escapeHtml(def.stages[toSt].title)}</p>
      <div class="peel-actions">
        <button type="button" class="simple-btn" id="peelQuick">快速擦净</button>
        <button type="button" class="simple-btn sun hidden" id="peelNext">继续破壳</button>
        <button type="button" class="simple-btn hidden" id="peelEquipGo">装入首发</button>
      </div>
    </div>`;

    peelRitual = new Packs.PeelRitual($('peelCanvas'), {
      onMilestone: () => {
        const sub = $('peelSub');
        if (sub) sub.textContent = '暗金龟裂已现 · 马上破壳觉醒！';
      },
      onProgress: (prog, finished) => {
        const bar = $('peelFill');
        if (bar) bar.style.width = `${Math.round(prog * 100)}%`;
        if (finished) {
          if (!replay) {
            World.advanceFakePeel(state, cardId, toSt);
          }
          const st = def.stages[toSt];
          $('peelHead').textContent = `${st.grade} · ${st.title}`;
          $('peelSub').textContent = `${st.tag}  ·  破壳显现`;
          $('peelMsg').textContent = st.desc;
          $('peelQuick').classList.add('hidden');
          $('peelEquipGo').classList.remove('hidden');
          if (!replay && toSt < 3) {
            const nxt = def.stages[toSt + 1];
            $('peelNext').textContent = `再擦一阶 · ${nxt.grade}`;
            $('peelNext').classList.remove('hidden');
          }
          syncGlobalUI();
          renderHand();
          if (ui.view === 'album') renderAlbum();
        }
      }
    });

    requestAnimationFrame(() => peelRitual && peelRitual.open(def, fromSt, toSt));
    $('ovClose').addEventListener('click', closeOverlay);
    $('peelQuick').addEventListener('click', () => peelRitual && peelRitual.instantComplete());
    $('peelNext').addEventListener('click', () => openPeelShowcase(cardId));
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
      toast(`破壳卡「${Cards.displayInfo(def, entry.peelStage).title}」已备战！`);
    });
  }

  /* ==================== 重新开档二次确认 ==================== */
  function openResetConfirmOverlay() {
    SFX.telegraphWarn();
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>重新开档？</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <p class="card-desc">将清空当前全部名声、收集卡牌、改卡词条、法宝与通关进度，回到放学后的第一把旧井盖。</p>
      <div class="btn-row">
        <button type="button" class="simple-btn" id="cancelReset">先保留存档</button>
        <button type="button" class="simple-btn danger" id="confirmReset">确认清空重来</button>
      </div>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('cancelReset').addEventListener('click', closeOverlay);
    $('confirmReset').addEventListener('click', () => {
      state = World.resetSave();
      ensureExtendedFields();
      ui.packIdx = 0;
      if (mapRenderer) {
        mapRenderer.setState(state);
        mapRenderer.setActZoom(1, { immediate: true });
      }
      syncZoomTabs('act1');
      closeOverlay();
      syncGlobalUI();
      toast('存档已清空，随时重新走进梧桐巷！');
    });
  }

  function closeOverlay() {
    $('overlay').innerHTML = '';
    peelRitual = null;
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
      if (ui.view === 'shop' && packExp) {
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
      switchView('map');
      if (mapRenderer) {
        const initAct = (state.act || 1) >= 2 ? 2 : 1;
        mapRenderer.setActZoom(initAct, { immediate: true });
        syncZoomTabs(initAct >= 2 ? 'world' : 'act1');
      }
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
      const extra = res.bonusPacks > 0 ? `，并获免费赠包 ×${res.bonusPacks}！` : '！';
      toast(`已将 ${formatMoney(res.bankedMao)} 彩池稳稳揣兜${extra}`, 2800);
    });
    $('mapZoomDock').querySelectorAll('.zoom-tab').forEach((btn) => {
      btn.addEventListener('click', () => applyMapZoomMode(btn.dataset.zoom));
    });
    $('mapRumorBtn').addEventListener('click', () => {
      state.rumorIdx = (state.rumorIdx || 0) + 1;
      $('mapRumorText').textContent = World.getAmbientRumor(state);
      SFX.clack(false, 0.25);
    });
    $('mapQuickGoBtn').addEventListener('click', () => {
      const recId = World.getRecommendedNodeId(state);
      if (mapRenderer) mapRenderer.focusNode(recId);
      handleMapNodeClick(recId);
    });

    // Battle events
    $('battleRivalBtn').addEventListener('click', openBattleIntelOverlay);
    $('battleIntelBtn').addEventListener('click', openBattleIntelOverlay);
    $('battleRetryBtn').addEventListener('click', () => {
      if (sim.simulating) return;
      SFX.clack(true, 0.45);
      startBattle(battle.nodeId, battle.isRisky);
      toast('1 秒重摆开拍！', 1400);
    });
    $('battleExitBtn').addEventListener('click', openBattleExitConfirm);
    $('activeCardInfo').addEventListener('click', () => {
      const st = getActiveStriker();
      if (st) openCardDetail(st.cardId);
    });

    // #8 一源两用气势按钮：爆气 vs 续拍
    $('boostBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.qi < 2) return;
      battle.boostOn = !battle.boostOn;
      if (battle.boostOn) {
        SFX.perfectHit();
        toast('爆气蓄满！下一拍强攻 ×1.65 并必显神明虚影！', 2000);
      } else {
        SFX.clack(false, 0.35);
      }
      updateBattleHUD();
    });

    $('extendBtn').addEventListener('click', () => {
      if (sim.simulating || battle.ended || battle.qi < 2) return;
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
      toast(`稳手续拍 +1 拍！已切换最佳应对卡「${bestTitle}」`, 2400);
    });

    // Shop events
    $('shopBackBtn').addEventListener('click', () => {
      SFX.clack(false, 0.35);
      switchView(ui.returnFromShop || 'map');
    });
    $('openBinBtn').addEventListener('click', () => {
      SFX.clack(false, 0.4);
      openScatterBin();
    });
    $('prevPackBtn').addEventListener('click', () => {
      if (packExp.phase !== 'preview') return;
      ui.packIdx = (ui.packIdx + Packs.PACK_TYPES.length - 1) % Packs.PACK_TYPES.length;
      SFX.clack(false, 0.3);
      renderShopShelf();
      packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount || 0 });
    });
    $('nextPackBtn').addEventListener('click', () => {
      if (packExp.phase !== 'preview') return;
      ui.packIdx = (ui.packIdx + 1) % Packs.PACK_TYPES.length;
      SFX.clack(false, 0.3);
      renderShopShelf();
      packExp.showShelfPreview(Packs.PACK_TYPES[ui.packIdx], { pityCount: state.pityCount || 0 });
    });
    $('packActionBtn').addEventListener('click', () => {
      if (packExp.phase === 'preview') buyAndTearCurrentPack();
      else packExp.quickAction();
    });
    $('packPeelShortcut').addEventListener('click', () => {
      if (ui.lastFoundFakeId) openPeelShowcase(ui.lastFoundFakeId);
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
      onRequestBuy: buyAndTearCurrentPack,
      onCardRevealed: (item) => {
        if (item && item.card) {
          World.addCardToCollection(state, item.card.id);
          World.saveState(state);
          syncGlobalUI();
        }
      },
      onComplete: (items, meta) => {
        if (Array.isArray(items)) {
          for (const it of items) {
            if (it && it.card) World.addCardToCollection(state, it.card.id);
          }
        }
        if (meta && typeof meta.nextPity === 'number') {
          state.pityCount = meta.nextPity;
        }
        World.saveState(state);
        syncGlobalUI();
      }
    });

    bindAllEvents();
    bindTableInput();
    syncAudioButtons();
    syncGlobalUI();
    window.addEventListener('resize', resizeStage);

    // 暴露轻巧调试/测试挂钩，便于自动化验收与自检
    window.V4App = {
      version: VERSION,
      getState: () => state,
      getBattle: () => battle,
      getSim: () => sim,
      getMap: () => mapRenderer,
      switchView,
      openPreBattleOverlay,
      startBattle,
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
