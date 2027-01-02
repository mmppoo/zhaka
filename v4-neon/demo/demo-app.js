/**
 * 《这卡我炸定了》v9.0 · 双向多敌回合制 × 小丑牌组牌 × 破防炸翻夺卡 主控制器 (demo-app.js)
 */
(function (global) {
  'use strict';

  const {
    NATIONS,
    FORMATIONS,
    HERO_CATALOG,
    ARTIFACT_POOL,
    CONSUMABLE_POOL,
    STAGES,
    instantiateHero,
    createStarterDeck,
    getCardEffective,
    evaluateHandSelection,
    computeAttackTimeline,
    resolveHitOnEnemy
  } = global.ZKMath;

  const {
    renderCardBackSVG,
    renderHeroCardHTML,
    renderEnemyUnitHTML,
    renderArtifactCardHTML,
    renderConsumableCardHTML
  } = global.ZKRender;

  const HAND_SIZE = 8;
  const MAX_ARTIFACTS = 5;
  const MAX_CONSUMABLES = 2;

  const state = {
    stageIdx: 0,
    playerHp: 85,
    playerMaxHp: 85,
    playerBlock: 0,
    coins: 5,
    killsCount: 0,

    deck: [],
    drawPile: [],
    discardPile: [],
    hand: [],
    selectedUids: new Set(),
    artifacts: [],
    consumables: [],
    formationLevels: {
      single: 1, pair: 1, two_pair: 1, trips: 1, ladder: 1, nation: 1, epic_duo: 1
    },

    enemies: [],
    targetEnemyIdx: 0,
    turn: 1,
    discardsLeft: 2,
    rage: 0,
    sortMode: 'nation',
    busy: false,

    // 超杀炸翻夺卡战利品队列
    capturedLootTemplateId: null,

    // 10秒免费狂拍模式
    hunterActive: false,
    hunterSecLeft: 0,
    hunterTimer: null,

    // 第1关3步极简直白引导
    tutorialEnabled: true,
    tutorialStep: 1, // 1:选对子砸阿虎破盾打晕+叠盾 -> 2:点出牌看双向攻防 -> 3:换杂牌凑大夏群攻双杀炸翻夺卡!

    rerollCost: 2,
    shopSingles: [],
    shopPacks: [],
    cullBoughtThisShop: false,
    activePack: null
  };

  let fx = null;
  const el = {};

  function $(id) {
    return document.getElementById(id);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function sfx(method, ...args) {
    if (global.V4SFX && typeof global.V4SFX[method] === 'function') {
      try { global.V4SFX[method](...args); } catch (_) {}
    }
  }

  function initDOMRefs() {
    [
      'stage-badge', 'stage-title', 'player-hp-fill', 'player-hp-text', 'player-shield-pill',
      'turn-status-note', 'artifact-count', 'artifact-slots', 'cons-count', 'cons-slots',
      'form-title', 'form-sub', 'box-chips', 'box-mult', 'box-dmg', 'step-log',
      'rage-fill', 'rage-label', 'btn-hunter',
      'arena-stage', 'tutorial-bar', 'tut-step', 'tut-msg', 'btn-tut-assist', 'btn-tut-skip',
      'enemy-lineup', 'fx-canvas', 'inspect-line', 'hand-row',
      'val-discards', 'val-coins', 'val-deck-count',
      'btn-slap', 'btn-discard', 'btn-clear', 'btn-howto', 'btn-sort', 'btn-guide', 'btn-deck',
      'howto-overlay', 'btn-start-play',
      'loot-overlay', 'loot-desc', 'loot-card-slot', 'btn-loot-take', 'btn-loot-salvage',
      'shop-overlay', 'shop-reward-note', 'shop-coins', 'shop-singles', 'shop-packs',
      'btn-reroll', 'btn-next-stage',
      'pack-overlay', 'pack-stage-title', 'pack-stage-sub', 'pack-stage-body', 'btn-pack-skip',
      'awaken-overlay', 'awaken-title', 'awaken-desc', 'awaken-card-slot', 'btn-awaken-ok',
      'modal-overlay', 'modal-title', 'modal-body', 'btn-modal-close'
    ].forEach((id) => {
      el[id] = $(id);
    });
  }

  function startNewRun() {
    state.stageIdx = 0;
    state.playerHp = 85;
    state.playerMaxHp = 85;
    state.coins = 5;
    state.killsCount = 0;
    state.deck = createStarterDeck();
    state.artifacts = [];
    state.consumables = [
      { ...CONSUMABLE_POOL.find((c) => c.id === 'c_book_nation') }
    ];
    state.formationLevels = {
      single: 1, pair: 1, two_pair: 1, trips: 1, ladder: 1, nation: 1, epic_duo: 1
    };
    state.tutorialStep = state.tutorialEnabled ? 1 : 0;
    startStage(0);
  }

  function drawFromDeck(count) {
    const drawn = [];
    while (drawn.length < count) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = shuffle(state.discardPile);
        state.discardPile = [];
      }
      drawn.push(state.drawPile.pop());
    }
    return drawn;
  }

  function startStage(idx) {
    state.stageIdx = idx;
    const st = STAGES[idx];
    state.turn = 1;
    state.discardsLeft = 2;
    state.playerBlock = state.artifacts.some((a) => a.id === 'a_shield') ? 14 : 0;
    state.selectedUids.clear();
    state.discardPile = [];
    state.capturedLootTemplateId = null;
    state.busy = false;
    stopHunterMode();

    state.enemies = st.enemies.map((e, i) => ({
      ...e,
      idx: i,
      maxHp: e.hp,
      maxShield: e.shield,
      dead: false,
      overkilled: false,
      stunned: false,
      turnStep: 0,
      intent: e.pattern[0]
    }));
    state.targetEnemyIdx = 0;

    if (idx === 0 && state.tutorialEnabled && state.tutorialStep === 1) {
      const findCard = (id) => state.deck.find((c) => c.id === id);
      const firstHandIds = ['hx_qin1', 'hx_qin2', 'hx_baima1', 'hx_nu', 'hx_zhuge', 'ws_sparta', 'jp_kappa', 'in_naga'];
      const topNextIds = ['hx_zhaoyun', 'hx_mulan', 'sx_lishi']; // pop从末尾取，反转压栈
      const firstHand = firstHandIds.map(findCard).filter(Boolean);
      const nextDraws = topNextIds.map(findCard).filter(Boolean);
      const usedSet = new Set([...firstHand, ...nextDraws].map((c) => c.uid));
      const rest = shuffle(state.deck.filter((c) => !usedSet.has(c.uid)));
      state.hand = firstHand;
      state.drawPile = [...rest, ...nextDraws.reverse()];
    } else {
      state.drawPile = shuffle(state.deck);
      state.hand = drawFromDeck(HAND_SIZE);
    }

    sortHandInPlace();
    el['shop-overlay'].hidden = true;
    el['loot-overlay'].hidden = true;
    el['step-log'].textContent = '点选下方手牌轰炸敌人 · 回合结束存活且未晕的敌人会反击打你！';
    renderAll();
  }

  function ensureValidTarget() {
    const cur = state.enemies[state.targetEnemyIdx];
    if (cur && !cur.dead) return;
    const firstAlive = state.enemies.find((e) => !e.dead);
    if (firstAlive) state.targetEnemyIdx = firstAlive.idx;
  }

  function sortHandInPlace() {
    const natOrder = { huaxia: 1, shenxian: 2, west: 3, japan: 4, india: 5, none: 6 };
    state.hand.sort((a, b) => {
      const ea = getCardEffective(a);
      const eb = getCardEffective(b);
      if (state.sortMode === 'nation') {
        if (natOrder[ea.nation] !== natOrder[eb.nation]) return natOrder[ea.nation] - natOrder[eb.nation];
        return eb.stars - ea.stars;
      }
      if (eb.stars !== ea.stars) return eb.stars - ea.stars;
      return natOrder[ea.nation] - natOrder[eb.nation];
    });
  }

  function getSelectedCards() {
    return state.hand.filter((c) => state.selectedUids.has(c.uid));
  }

  function getEnemyRageScale() {
    return 1 + Math.max(0, state.turn - 3) * 0.15;
  }

  function renderAll() {
    ensureValidTarget();
    const st = STAGES[state.stageIdx];

    // 1. 顶栏左侧：关卡与我方生命/护盾
    el['stage-badge'].textContent = `${st.code}${st.isBoss ? '·首领' : ''}`;
    el['stage-badge'].className = `zk-stage-badge ${st.isBoss ? 'is-boss' : ''}`;
    el['stage-title'].textContent = st.name;

    const hpPct = Math.max(0, Math.min(100, Math.round((state.playerHp / state.playerMaxHp) * 100)));
    el['player-hp-fill'].style.width = `${hpPct}%`;
    el['player-hp-text'].textContent = `❤️ 我方生命 ${state.playerHp} / ${state.playerMaxHp}`;
    el['player-shield-pill'].textContent = `🛡️ ${state.playerBlock} 盾`;
    el['player-shield-pill'].className = `zk-shield-pill ${state.playerBlock > 0 ? 'has-shield' : ''}`;

    const targetName = state.enemies[state.targetEnemyIdx]?.name || '敌人';
    el['turn-status-note'].textContent = `第 ${state.turn} 回合 · 当前瞄准：【${targetName}】（点敌人可切换）`;

    // 2. 顶栏被动装备席
    el['artifact-count'].textContent = `${state.artifacts.length}/${MAX_ARTIFACTS}`;
    const artCells = [];
    for (let i = 0; i < MAX_ARTIFACTS; i++) {
      if (state.artifacts[i]) {
        artCells.push(renderArtifactCardHTML(state.artifacts[i], i, state.artifacts.length, state.killsCount, { inSlot: true }));
      } else {
        artCells.push(`<div class="zk-empty-slot"><span>空装备位 ${i + 1}</span><small>${i < 2 ? '推荐放+攻/+倍' : '推荐放×翻倍'}</small></div>`);
      }
    }
    el['artifact-slots'].innerHTML = artCells.join('');

    // 3. 顶栏道具席
    el['cons-count'].textContent = `${state.consumables.length}/${MAX_CONSUMABLES}`;
    const consCells = [];
    for (let i = 0; i < MAX_CONSUMABLES; i++) {
      if (state.consumables[i]) {
        consCells.push(renderConsumableCardHTML(state.consumables[i], i, { inSlot: true }));
      } else {
        consCells.push(`<div class="zk-empty-slot"><span>空道具位 ${i + 1}</span><small>强化/回血/改造</small></div>`);
      }
    }
    el['cons-slots'].innerHTML = consCells.join('');

    // 4. 实时预览当前选牌战阵、预计总伤害、叠盾值与每个敌人身上的破盾/斩杀结果！
    const selected = getSelectedCards();
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    let previewTimeline = null;

    if (evalRes) {
      const aliveTargets = evalRes.isAOE
        ? state.enemies.filter((e) => !e.dead)
        : [state.enemies[state.targetEnemyIdx]].filter(Boolean);
      const anyStunned = aliveTargets.some((e) => e.stunned || e.vulnerable);

      previewTimeline = computeAttackTimeline({
        evalRes,
        handCards: state.hand,
        selectedCards: selected,
        artifacts: state.artifacts,
        killsCount: state.killsCount,
        currentBlock: state.playerBlock,
        anyTargetStunned: anyStunned
      });

      const shieldNote = previewTimeline.gainBlock > 0 ? ` · 🛡️叠+${previewTimeline.gainBlock}盾` : '';
      el['form-title'].textContent = `${evalRes.formation.name} Lv.${evalRes.lv}（${evalRes.formation.targetTag}）`;
      el['form-sub'].textContent = evalRes.formation.actionDesc;
      el['box-chips'].innerHTML = `<small>基础攻击</small>${previewTimeline.chips}`;
      el['box-mult'].innerHTML = `<small>总倍数</small>×${Number((previewTimeline.mult * previewTimeline.xMult).toFixed(1))}`;
      el['box-dmg'].innerHTML = `<small>轰炸伤害${shieldNote}</small>${previewTimeline.rawDamage.toLocaleString()}`;
      el['btn-slap'].textContent = evalRes.isAOE
        ? `出牌横扫全场 (${previewTimeline.rawDamage}伤)`
        : `轰炸【${targetName}】(${previewTimeline.rawDamage}伤)`;
      fx.setAimMode(true, evalRes.isAOE);
    } else {
      el['form-title'].textContent = '还没选牌（点下方选 1~5 张牌）';
      el['form-sub'].textContent = '对子/三条=重砸单人碎盾打晕 · 顺子/同阵营=横扫全场所有敌人！';
      el['box-chips'].innerHTML = `<small>基础攻击</small>0`;
      el['box-mult'].innerHTML = `<small>总倍数</small>0`;
      el['box-dmg'].innerHTML = `<small>轰炸伤害</small>0`;
      el['btn-slap'].textContent = '出牌轰炸';
      fx.setAimMode(false, false);
    }

    // 5. 渲染桌面中央 1~3 张活生生的敌方角色实体卡！
    const rageScale = getEnemyRageScale();
    el['enemy-lineup'].innerHTML = state.enemies
      .map((enemy) => {
        const isSingleTarget = Boolean(evalRes ? (!evalRes.isAOE && enemy.idx === state.targetEnemyIdx) : (enemy.idx === state.targetEnemyIdx));
        const isAoeTarget = Boolean(evalRes && evalRes.isAOE && !enemy.dead);
        let hitPreview = null;
        if (evalRes && previewTimeline && !enemy.dead && (evalRes.isAOE || enemy.idx === state.targetEnemyIdx)) {
          hitPreview = resolveHitOnEnemy(enemy, previewTimeline.rawDamage, evalRes, state.artifacts, false);
        }
        return renderEnemyUnitHTML(enemy, {
          targeted: isSingleTarget,
          aoeTargeted: isAoeTarget,
          rageScale,
          preview: hitPreview
        });
      })
      .join('');

    // 6. 怒气槽与免费狂拍
    const ragePct = Math.min(100, Math.round(state.rage));
    el['rage-fill'].style.width = `${ragePct}%`;
    el['rage-label'].textContent = state.hunterActive ? `⚡狂拍 ${state.hunterSecLeft}秒!` : `怒气 ${ragePct}%`;
    el['btn-hunter'].hidden = !(ragePct >= 100 && !state.hunterActive && !state.busy);

    // 7. 底部 8 张手牌
    const scoringUidSet = new Set(evalRes ? evalRes.scoringCards.map((c) => c.uid) : []);
    el['hand-row'].innerHTML = state.hand
      .map((card) => {
        const isSel = state.selectedUids.has(card.uid);
        let scoringState = null;
        if (isSel && evalRes) {
          if (scoringUidSet.has(card.uid)) scoringState = 'scoring';
          else if (card.disguised && !card.awakened) scoringState = 'trial';
          else scoringState = 'unscored';
        }
        return renderHeroCardHTML(card, { selected: isSel, scoringState });
      })
      .join('');

    // 8. 底部资源
    el['val-discards'].textContent = `${state.discardsLeft}`;
    el['val-coins'].textContent = `${state.coins}`;
    el['val-deck-count'].textContent = `抽牌堆 ${state.drawPile.length} / 弃牌 ${state.discardPile.length}`;

    el['btn-slap'].disabled = state.busy || state.hunterActive || selected.length === 0;
    el['btn-discard'].disabled = state.busy || state.hunterActive || selected.length === 0 || state.discardsLeft <= 0;
    el['btn-clear'].disabled = state.busy || selected.length === 0;

    renderTutorialBanner(evalRes);
  }

  function renderTutorialBanner(evalRes) {
    if (!state.tutorialEnabled || state.stageIdx !== 0 || state.tutorialStep === 0) {
      el['tutorial-bar'].hidden = true;
      return;
    }
    el['tutorial-bar'].hidden = false;

    if (state.tutorialStep === 1) {
      if (evalRes && evalRes.formKey === 'pair') {
        state.tutorialStep = 2;
      } else {
        el['tut-step'].textContent = '第 1/3 步 · 破盾晕他';
        el['tut-msg'].textContent = '左边【铁盾阿虎】套着厚护盾！点下面两张 1星牌（秦军步兵+藤甲盾兵）凑【对子】砸碎盾打晕他，还能叠 +14 护盾挡右边反击！';
        el['btn-tut-assist'].textContent = '帮我选对子';
        return;
      }
    }

    if (state.tutorialStep === 2) {
      el['tut-step'].textContent = '第 2/3 步 · 双向交锋';
      el['tut-msg'].textContent = '看阿虎头顶已提示“一击砸碎护盾并打晕”！点下方橙色【轰炸铁盾阿虎】（或按住拖向阿虎松手）！';
      el['btn-tut-assist'].textContent = '立即轰炸阿虎';
      return;
    }

    if (state.tutorialStep === 3) {
      el['tut-step'].textContent = '第 3/3 步 · 横扫炸翻夺卡';
      el['tut-msg'].textContent = '爽！阿虎被震晕没法打你，你的护盾还挡下了右边大半反击！现在换掉外国杂牌，凑【历史红框牌 + ？神秘村夫】全场横扫把他们全炸翻！';
      el['btn-tut-assist'].textContent = '帮我凑全场大招';
    }
  }

  function handleTutorialAssist() {
    if (state.busy) return;
    sfx('choose');
    if (state.tutorialStep === 1) {
      state.targetEnemyIdx = 0;
      state.selectedUids.clear();
      const pair = state.hand.filter((c) => !c.disguised && getCardEffective(c).stars === 1).slice(0, 2);
      pair.forEach((c) => state.selectedUids.add(c.uid));
      state.tutorialStep = 2;
      renderAll();
    } else if (state.tutorialStep === 2) {
      state.targetEnemyIdx = 0;
      handlePlayerTurnAttack();
    } else if (state.tutorialStep === 3) {
      let huaxiaCards = state.hand.filter((c) => getCardEffective(c).nation === 'huaxia');
      let zhuge = state.hand.find((c) => c.id === 'hx_zhuge' && !c.awakened);
      if (huaxiaCards.length < 4 && state.discardsLeft > 0) {
        state.selectedUids.clear();
        const trash = state.hand.filter((c) => {
          const e = getCardEffective(c);
          return !e.isDisguised && e.nation !== 'huaxia';
        }).slice(0, 3);
        trash.forEach((c) => state.selectedUids.add(c.uid));
        handleDiscard();
        huaxiaCards = state.hand.filter((c) => getCardEffective(c).nation === 'huaxia');
        zhuge = state.hand.find((c) => c.id === 'hx_zhuge' && !c.awakened);
      }
      state.selectedUids.clear();
      if (zhuge && huaxiaCards.length >= 4) {
        huaxiaCards.slice(0, 4).forEach((c) => state.selectedUids.add(c.uid));
        state.selectedUids.add(zhuge.uid);
      } else {
        huaxiaCards.slice(0, 5).forEach((c) => state.selectedUids.add(c.uid));
      }
      renderAll();
    }
  }

  function toggleCardSelection(uid) {
    if (state.busy || state.hunterActive) return;
    const card = state.hand.find((c) => c.uid === uid);
    if (!card) return;

    if (state.selectedUids.has(uid)) {
      state.selectedUids.delete(uid);
      sfx('tap');
    } else {
      if (state.selectedUids.size >= 5) {
        el['step-log'].textContent = '单次最多选 5 张牌出战！';
        sfx('clack');
        return;
      }
      state.selectedUids.add(uid);
      sfx('choose');
    }

    const eff = getCardEffective(card);
    const nat = NATIONS[eff.nation] || NATIONS.none;
    const starTxt = eff.stars > 0 ? `${eff.stars}星` : '未觉醒';
    el['inspect-line'].innerHTML = `<span><strong>${eff.displayName}</strong>（${nat.name} · ${starTxt}）：${card.lore || ''}</span>`;
    renderAll();
  }

  function handleDiscard() {
    if (state.busy || state.discardsLeft <= 0) return;
    const selected = getSelectedCards();
    if (!selected.length) return;

    sfx('page');
    const removeSet = new Set(selected.map((c) => c.uid));
    state.discardPile.push(...selected);
    state.hand = state.hand.filter((c) => !removeSet.has(c.uid));
    state.selectedUids.clear();

    const newCards = drawFromDeck(HAND_SIZE - state.hand.length);
    state.hand.push(...newCards);
    state.discardsLeft--;
    sortHandInPlace();
    el['step-log'].textContent = `已换来 ${newCards.length} 张新牌（本回合剩余换牌 ${state.discardsLeft} 次）`;
    renderAll();
  }

  /* ==================== 核心双向回合：我方轰炸 -> 破盾/炸翻 -> 敌方反炸 ==================== */
  async function handlePlayerTurnAttack() {
    if (state.busy || state.hunterActive) return;
    const selected = getSelectedCards();
    if (!selected.length) return;

    state.busy = true;
    ensureValidTarget();
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    const hitEnemies = evalRes.isAOE
      ? state.enemies.filter((e) => !e.dead)
      : [state.enemies[state.targetEnemyIdx]].filter((e) => e && !e.dead);

    // 1. 播放《小丑牌》逐卡跳字 + 我方武将自动叠盾！
    const timeline = computeAttackTimeline({
      evalRes,
      handCards: state.hand,
      selectedCards: selected,
      artifacts: state.artifacts,
      killsCount: state.killsCount,
      currentBlock: state.playerBlock,
      anyTargetStunned: hitEnemies.some((e) => e.stunned || e.vulnerable)
    });

    await playAttackScoringSteps(timeline);
    state.playerBlock += timeline.gainBlock;
    renderAll();

    // 2. 飞卡撞击敌人特效！
    await fx.playPlayerStrike({
      targetIndices: hitEnemies.map((e) => e.idx),
      cardCount: evalRes.scoringCards.length,
      color: evalRes.formation.color,
      isAOE: evalRes.isAOE
    });
    sfx('slap', 0.92);

    // 3. 对每个命中敌人结算碎盾、打断红光蓄力、扣血、180°物理炸翻与超杀夺卡！
    let eventsCount = 0;
    for (const enemy of hitEnemies) {
      const res = resolveHitOnEnemy(enemy, timeline.rawDamage, evalRes, state.artifacts, true);
      const center = fx.getEnemyCenter(enemy.idx);
      const node = el['enemy-lineup'].querySelector(`[data-enemy-idx="${enemy.idx}"]`);
      if (node) {
        node.classList.add('is-hit-shake');
        setTimeout(() => node.classList.remove('is-hit-shake'), 300);
      }

      if (res.killed) {
        enemy.overkilled = res.overkill;
        state.killsCount++;
        eventsCount += 2;
        state.rage = Math.min(100, state.rage + 26);
        if (res.overkill && enemy.lootId) {
          state.capturedLootTemplateId = enemy.lootId;
        }
        sfx('flip', enemy.idx);
        fx.addFloatText(center.x, center.y - 22, res.overkill ? `🔥 -${res.hpDmg} 超杀炸翻夺卡!` : `💥 -${res.hpDmg} 炸翻斩杀!`, '#fde047');
      } else if (res.brokeShield) {
        eventsCount++;
        state.rage = Math.min(100, state.rage + 28);
        sfx('perfectHit');
        fx.addFloatText(center.x, center.y - 22, `🔨 护盾粉碎! 破防眩晕!`, '#fdba74');
      } else if (res.interrupted) {
        eventsCount++;
        state.rage = Math.min(100, state.rage + 25);
        sfx('interrupt');
        fx.addFloatText(center.x, center.y - 22, `⚡ 打断大招! 眩晕!`, '#fde047');
      } else if (res.hpDmg > 0) {
        fx.addFloatText(center.x, center.y - 16, `-${res.hpDmg}`, '#fca5a5');
      } else if (res.shieldDmg > 0) {
        fx.addFloatText(center.x, center.y - 16, `护盾 -${res.shieldDmg}`, '#93c5fd');
      }
    }

    renderAll();
    await sleep(480);

    // 4. 华夏隐藏神卡实战觉醒检验！
    if (eventsCount > 0) {
      const newlyAwakened = [];
      for (const c of state.hand) {
        if (c.disguised && !c.awakened) {
          const inSel = state.selectedUids.has(c.uid);
          const gain = inSel ? Math.max(2, eventsCount) : 1;
          c.trialProgress = (c.trialProgress || 0) + gain;
          if (c.trialProgress >= c.trialNeed) {
            c.awakened = true;
            newlyAwakened.push(c);
          }
        }
      }
      for (const awk of newlyAwakened) {
        await showAwakenCeremony(awk);
        // 若《神秘村夫》刚在手里或随军觉醒为诸葛亮且敌人还没死光，给全军补一次卧龙雷火追击！
        if (state.enemies.some((e) => !e.dead)) {
          for (const enemy of state.enemies) {
            if (!enemy.dead) {
              const bonusRes = resolveHitOnEnemy(enemy, 260, { isAOE: true, formKey: 'epic_duo', formation: FORMATIONS.epic_duo }, state.artifacts, true);
              if (bonusRes.killed) {
                enemy.overkilled = true;
                state.killsCount++;
                if (enemy.lootId) state.capturedLootTemplateId = enemy.lootId;
              }
            }
          }
          renderAll();
          await sleep(420);
        }
      }
    }

    // 5. 打出牌进弃牌堆
    const playedSet = new Set(selected.map((c) => c.uid));
    state.discardPile.push(...selected);
    state.hand = state.hand.filter((c) => !playedSet.has(c.uid));
    state.selectedUids.clear();

    // 6. 检查是否全部敌人已被炸翻击败！
    if (state.enemies.every((e) => e.dead)) {
      if (state.stageIdx === 0) state.tutorialStep = 0;
      el['step-log'].textContent = '🎉 敌方全员被炸翻镇压！本场胜利！';
      renderAll();
      await sleep(580);
      onStageVictory();
      return;
    }

    // 7. === 敌方反击回合（活生生的双向对战！） ===
    await executeEnemyCounterTurn();

    if (state.playerHp <= 0) {
      state.busy = false;
      renderAll();
      showRunEndModal(false);
      return;
    }

    // 8. 进入下一回合：刷新护盾、补满 8 张手牌、恢复 2 次换牌！
    state.turn++;
    state.discardsLeft = 2;
    state.playerBlock = state.artifacts.some((a) => a.id === 'a_shield') ? 14 : 0;
    state.hand.push(...drawFromDeck(HAND_SIZE - state.hand.length));
    sortHandInPlace();

    if (state.stageIdx === 0 && state.tutorialStep === 2) {
      state.tutorialStep = 3;
    }

    state.busy = false;
    renderAll();
  }

  async function executeEnemyCounterTurn() {
    const rageScale = getEnemyRageScale();
    for (const enemy of state.enemies) {
      if (enemy.dead) continue;

      if (enemy.stunned) {
        const c = fx.getEnemyCenter(enemy.idx);
        fx.addFloatText(c.x, c.y - 10, '💫 眩晕跳过反击! (下回合仍易伤×1.5)', '#fde047');
        el['step-log'].textContent = `【${enemy.name}】被震晕跳过反击，且下回合处于 ×1.5 破防易伤！`;
        await sleep(360);
        enemy.stunned = false;
      } else {
        enemy.vulnerable = false; // 正常行动回合后解除上一轮的破防易伤
        const node = el['enemy-lineup'].querySelector(`[data-enemy-idx="${enemy.idx}"]`);
        if (node) node.classList.add('is-lunging');

        const isBig = enemy.intent === 'charge';
        let incoming = Math.round(enemy.atk * rageScale * (isBig ? 1.75 : 1.0));

        if (enemy.intent === 'shield_atk') {
          const addS = Math.max(40, Math.round(enemy.maxShield * 0.35));
          enemy.shield = Math.min(enemy.maxShield, enemy.shield + addS);
        }

        el['step-log'].textContent = `⚔️【${enemy.name}】反扑轰炸你 ${incoming} 点伤害！`;
        await fx.playEnemyCounterAttack(enemy.idx, isBig);
        if (node) node.classList.remove('is-lunging');

        const blocked = Math.min(state.playerBlock, incoming);
        state.playerBlock -= blocked;
        const netLoss = incoming - blocked;
        state.playerHp = Math.max(0, state.playerHp - netLoss);

        const hasWheel = state.artifacts.some((a) => a.id === 'a_wheel');
        if (netLoss > 0) {
          state.rage = Math.min(100, state.rage + Math.round(22 * (hasWheel ? 1.35 : 1.0)));
          sfx('slap', 0.88);
          fx.addFloatText(fx.width / 2, fx.height - 26, blocked > 0 ? `🛡️挡${blocked} · 掉血 -${netLoss}!` : `💥 受到反击 -${netLoss} 血!`, '#f87171');
        } else {
          sfx('clack');
          fx.addFloatText(fx.width / 2, fx.height - 26, `🛡️ 护盾完美挡下 ${blocked} 伤！`, '#7dd3fc');
        }

        renderAll();
        await sleep(420);
        if (state.playerHp <= 0) return;
      }

      // 推进该敌人下一回合新意图
      enemy.turnStep++;
      enemy.intent = enemy.pattern[enemy.turnStep % enemy.pattern.length];
    }
  }

  async function playAttackScoringSteps(timeline) {
    let idx = 0;
    for (const step of timeline.steps) {
      el['step-log'].textContent = step.label;
      el['box-chips'].innerHTML = `<small>基础攻击</small>${Math.round(step.chips)}`;
      el['box-mult'].innerHTML = `<small>总倍数</small>×${Number((step.mult * step.xMult).toFixed(1))}`;
      el['box-dmg'].innerHTML = `<small>轰炸伤害</small>${Math.floor(step.chips * step.mult * step.xMult).toLocaleString()}`;

      let domNode = null;
      if (step.cardUid) domNode = el['hand-row'].querySelector(`[data-uid="${step.cardUid}"]`);
      else if (typeof step.slotIdx === 'number') domNode = el['artifact-slots'].querySelector(`[data-slot-idx="${step.slotIdx}"]`);

      if (domNode) domNode.classList.add('is-popping');
      if (step.kind === 'artifact') sfx('relicPing', step.slotIdx);
      else sfx('bondStepPop', idx);

      idx++;
      await sleep(140);
      if (domNode) domNode.classList.remove('is-popping');
    }
  }

  function showAwakenCeremony(card) {
    return new Promise((resolve) => {
      sfx('trueNameAwaken');
      el['awaken-title'].textContent = `✦ 隐藏神卡觉醒：${card.trueName}！✦`;
      el['awaken-desc'].textContent = `别人当废卡的《${card.name}》觉醒真身，永久变成 ${card.trueStars}星【${card.trueName}】（+${card.trueChips}攻 +${card.trueMult}倍 🛡️+${card.trueGuard || 8}盾）！`;
      el['awaken-card-slot'].innerHTML = renderHeroCardHTML(card, {});
      el['awaken-overlay'].hidden = false;

      const done = () => {
        el['awaken-overlay'].hidden = true;
        el['btn-awaken-ok'].removeEventListener('click', done);
        resolve();
      };
      el['btn-awaken-ok'].addEventListener('click', done);
    });
  }

  /* ==================== 10秒免费狂拍模式（不结束我方回合，狂点桌面强行破盾炸翻！） ==================== */
  function startHunterMode() {
    if (state.rage < 100 || state.hunterActive || state.busy) return;
    state.rage = 0;
    state.hunterActive = true;
    state.hunterSecLeft = 10;
    fx.setHunterMode(true);
    sfx('hunterStart');
    el['step-log'].textContent = '⚡【免费狂拍 10 秒】快连点对面的敌方卡牌！不花出牌机会连续重砸！';
    renderAll();

    state.hunterTimer = setInterval(() => {
      state.hunterSecLeft--;
      if (state.hunterSecLeft <= 3 && state.hunterSecLeft > 0) sfx('hunterWarnTick', state.hunterSecLeft);
      else sfx('hunterBeat', 10 - state.hunterSecLeft);
      renderAll();
      if (state.hunterSecLeft <= 0) finishHunterMode();
    }, 1000);
  }

  function stopHunterMode() {
    if (state.hunterTimer) {
      clearInterval(state.hunterTimer);
      state.hunterTimer = null;
    }
    state.hunterActive = false;
    if (fx) fx.setHunterMode(false);
  }

  function onHunterTapEnemy(hitIdx) {
    if (!state.hunterActive) return;
    const alive = state.enemies.filter((e) => !e.dead);
    if (!alive.length) return;
    const enemy = (hitIdx >= 0 && !state.enemies[hitIdx]?.dead) ? state.enemies[hitIdx] : alive[0];

    // 每次狂拍按当前关卡强度造成可观的碎盾重击！
    const baseSlap = Math.round(65 * Math.pow(1.55, state.stageIdx));
    const res = resolveHitOnEnemy(enemy, baseSlap, { isAOE: false, formKey: 'pair', formation: FORMATIONS.pair }, state.artifacts, true);
    const c = fx.getEnemyCenter(enemy.idx);
    fx.spawnSparks(c.x, c.y, '#fde047', 14);
    sfx('slap', 0.92);

    if (res.killed) {
      enemy.overkilled = true;
      state.killsCount++;
      if (enemy.lootId) state.capturedLootTemplateId = enemy.lootId;
      sfx('flip', 1);
      fx.addFloatText(c.x, c.y - 20, '💥 狂拍炸翻!', '#fde047');
    } else if (res.brokeShield) {
      sfx('perfectHit');
      fx.addFloatText(c.x, c.y - 20, '🔨 狂拍碎盾眩晕!', '#fdba74');
    } else {
      fx.addFloatText(c.x, c.y - 16, res.hpDmg > 0 ? `-${res.hpDmg}!` : `盾-${res.shieldDmg}!`, '#fef08a');
    }

    renderAll();
    if (state.enemies.every((e) => e.dead)) {
      stopHunterMode();
      setTimeout(() => onStageVictory(), 480);
    }
  }

  function finishHunterMode() {
    stopHunterMode();
    renderAll();
  }

  /* ==================== 装备调序、道具卡使用 ==================== */
  function shiftArtifact(idx, dir) {
    const t = idx + dir;
    if (t < 0 || t >= state.artifacts.length) return;
    [state.artifacts[idx], state.artifacts[t]] = [state.artifacts[t], state.artifacts[idx]];
    sfx('tap');
    renderAll();
  }

  function sellArtifact(idx) {
    const art = state.artifacts[idx];
    if (!art) return;
    state.artifacts.splice(idx, 1);
    state.coins += Math.max(2, Math.floor(art.cost / 2));
    sfx('bankPot');
    renderAll();
  }

  function useConsumable(idx) {
    if (state.busy) return;
    const item = state.consumables[idx];
    if (!item) return;

    if (item.action === 'heal30') {
      state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 30);
      state.playerBlock += 15;
      state.consumables.splice(idx, 1);
      sfx('scrollLevelUp');
      el['step-log'].textContent = '💊 服用回血金丹！恢复 +30 生命并获得 +15 护盾！';
      renderAll();
      return;
    }

    if (item.cat === 'book' && item.targetForm) {
      const fk = item.targetForm;
      state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
      state.consumables.splice(idx, 1);
      sfx('scrollLevelUp');
      el['step-log'].textContent = `⬆️【${FORMATIONS[fk].name}】永久升到 Lv.${state.formationLevels[fk]}！`;
      renderAll();
      return;
    }

    const selected = getSelectedCards();
    if (selected.length < (item.needSelect || 1) || selected.length > (item.maxSelect || 1)) {
      sfx('clack');
      el['step-log'].textContent = `⚠️ 使用【${item.name}】前，请先点选下方 ${item.needSelect === item.maxSelect ? item.needSelect : `${item.needSelect}~${item.maxSelect}`} 张手牌！`;
      return;
    }

    if (item.action === 'cull2') {
      const uids = new Set(selected.map((c) => c.uid));
      state.deck = state.deck.filter((c) => !uids.has(c.uid));
      state.hand = state.hand.filter((c) => !uids.has(c.uid));
      state.selectedUids.clear();
      state.hand.push(...drawFromDeck(HAND_SIZE - state.hand.length));
      el['step-log'].textContent = `✂️ 已永久删掉 ${selected.length} 张杂牌！牌库精简为 ${state.deck.length} 张！`;
    } else if (item.action === 'toHuaxia') {
      selected.forEach((c) => {
        c.overrideNation = 'huaxia';
        const d = state.deck.find((x) => x.uid === c.uid);
        if (d) d.overrideNation = 'huaxia';
      });
      state.selectedUids.clear();
      el['step-log'].textContent = `🚩 已把 ${selected.length} 张牌永久变为【中国历史】红框阵营！`;
    } else if (item.action === 'copper') {
      selected[0].copper = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.copper = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `🛡️【${getCardEffective(selected[0]).displayName}】贴上留手×1.3倍贴纸！`;
    } else if (item.action === 'glass') {
      selected[0].glass = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.glass = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `💎【${getCardEffective(selected[0]).displayName}】贴上狂暴×1.45倍贴纸！`;
    } else if (item.action === 'redSeal') {
      selected[0].sealRed = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.sealRed = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `🔴【${getCardEffective(selected[0]).displayName}】盖上连算2次印章！`;
    } else if (item.action === 'devour') {
      const [victim, host] = selected;
      const ve = getCardEffective(victim);
      host.bonusChips = (host.bonusChips || 0) + ve.chips;
      host.bonusMult = (host.bonusMult || 0) + Math.max(1, ve.mult);
      host.bonusGuard = (host.bonusGuard || 0) + ve.guard;
      const dHost = state.deck.find((x) => x.uid === host.uid);
      if (dHost) {
        dHost.bonusChips = host.bonusChips;
        dHost.bonusMult = host.bonusMult;
        dHost.bonusGuard = host.bonusGuard;
      }
      state.deck = state.deck.filter((x) => x.uid !== victim.uid);
      state.hand = state.hand.filter((x) => x.uid !== victim.uid);
      state.selectedUids.clear();
      el['step-log'].textContent = `⚡ 合体成功！【${getCardEffective(host).displayName}】吸收了 ${ve.displayName} 的全部攻防属性！`;
    } else if (item.action === 'summon6') {
      const victim = selected[0];
      state.deck = state.deck.filter((x) => x.uid !== victim.uid);
      state.hand = state.hand.filter((x) => x.uid !== victim.uid);
      const saintId = Math.random() < 0.55 ? 'hh_tongtian' : 'hh_taiyi';
      const saintCard = instantiateHero(saintId);
      state.deck.push(saintCard);
      state.hand.push(saintCard);
      state.selectedUids.clear();
      sfx('trueNameAwaken');
      el['step-log'].textContent = `🌌 6星洪荒圣人【${saintCard.name}】降临手牌！`;
    }

    state.consumables.splice(idx, 1);
    sfx('stamp');
    sortHandInPlace();
    renderAll();
  }

  /* ==================== 战后炸翻夺卡战利品 & 过关商店 ==================== */
  function onStageVictory() {
    state.busy = false;
    const st = STAGES[state.stageIdx];
    if (state.stageIdx >= STAGES.length - 1) {
      showRunEndModal(true);
      return;
    }

    // 过关回 12 血 + 发赏金与利息
    state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 12);
    const interest = Math.min(4, Math.floor(state.coins / 5));
    const gain = st.reward + interest + 2;
    state.coins += gain;
    state.rerollCost = 2;
    state.cullBoughtThisShop = false;

    el['shop-reward-note'].textContent = `${st.code}获胜！生命恢复 +12 · 赏金与利息共 +${gain} 金币`;

    // 若本场触发了【超杀炸翻夺卡】，先弹出赢走对手卡牌的爽快二选一！
    if (state.capturedLootTemplateId) {
      const lootCard = instantiateHero(state.capturedLootTemplateId);
      el['loot-desc'].textContent = `你在对决中一击超杀把对手的【${lootCard.name}】彻底炸翻扣死！按炸卡规矩，这张牌归你处置：`;
      el['loot-card-slot'].innerHTML = renderHeroCardHTML(lootCard, {});
      el['loot-overlay'].hidden = false;
      sfx('trueNameAwaken');

      el['btn-loot-take'].onclick = () => {
        state.deck.push(lootCard);
        sfx('choose');
        el['loot-overlay'].hidden = true;
        openShopModal();
      };
      el['btn-loot-salvage'].onclick = () => {
        state.coins += 3;
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 10);
        sfx('bankPot');
        el['loot-overlay'].hidden = true;
        openShopModal();
      };
      return;
    }

    openShopModal();
  }

  function openShopModal() {
    sfx('bankPot');
    generateShopInventory();
    renderShop();
    el['shop-overlay'].hidden = false;
  }

  function generateShopInventory() {
    const ownedArtIds = new Set(state.artifacts.map((a) => a.id));
    const availArts = shuffle(ARTIFACT_POOL.filter((a) => !ownedArtIds.has(a.id)));
    const highHeroes = shuffle(HERO_CATALOG.filter((h) => !h.disguised && !h.specialOnly && h.stars >= 4));
    const availCons = shuffle(CONSUMABLE_POOL.filter((c) => !(state.cullBoughtThisShop && c.id === 'c_talisman_cull')));

    state.shopSingles = [];
    if (availArts[0]) state.shopSingles.push({ kind: 'artifact', data: { ...availArts[0] }, price: availArts[0].cost, sold: false });
    if (highHeroes[0]) state.shopSingles.push({ kind: 'hero', data: instantiateHero(highHeroes[0].id), price: highHeroes[0].shopCost || 5, sold: false });
    if (availCons[0]) state.shopSingles.push({ kind: 'cons', data: { ...availCons[0] }, price: availCons[0].cost, sold: false });

    state.shopPacks = [
      {
        id: 'pack_heroes',
        name: '名将神仙卡包',
        desc: '撕开翻出 3 张 3~5星攻防名将（有概率自带翻倍贴纸），3 选 1！',
        price: 4,
        img: '../assets/pack-v6-destiny.webp',
        packType: 'hero',
        sold: false
      },
      state.stageIdx >= 2
        ? {
            id: 'pack_spectral',
            name: '洪荒神卷卡包',
            desc: '撕开翻出 3 张稀有神卷（含召唤6星洪荒圣人、连算2次印章），3 选 1！',
            price: 6,
            img: '../assets/pack-v5-mecha.webp',
            packType: 'spectral',
            isSpectral: true,
            sold: false
          }
        : {
            id: 'pack_scrolls',
            name: '强化与删牌卡包',
            desc: '撕开翻出 3 张【升级牌型 / 回血 / 删牌】道具卡，3 选 1！',
            price: 4,
            img: '../assets/pack-v5-foil.webp',
            packType: 'cons',
            sold: false
          }
    ];
  }

  function renderShop() {
    el['shop-coins'].textContent = `${state.coins}币`;
    el['btn-reroll'].textContent = `换一批 (${state.rerollCost}币)`;
    el['btn-reroll'].disabled = state.coins < state.rerollCost;

    el['shop-singles'].innerHTML = state.shopSingles
      .map((slot, idx) => {
        if (slot.sold) return `<div class="zk-empty-slot" style="width:146px;height:172px;"><span>已买走</span></div>`;
        let cardHTML = '';
        if (slot.kind === 'hero') cardHTML = renderHeroCardHTML(slot.data, { showPrice: true, price: slot.price });
        else if (slot.kind === 'artifact') cardHTML = renderArtifactCardHTML(slot.data, idx, 1, state.killsCount, { showPrice: true, price: slot.price });
        else cardHTML = renderConsumableCardHTML(slot.data, idx, { showPrice: true, price: slot.price });

        const canAfford = state.coins >= slot.price;
        return `
          <div class="zk-shop-item-wrap">
            ${cardHTML}
            <button type="button" class="zk-btn zk-btn-slap" style="padding:5px 12px;font-size:11.5px;" data-buy-single="${idx}" ${!canAfford ? 'disabled' : ''}>
              购买 (${slot.price}币)
            </button>
          </div>
        `;
      })
      .join('');

    el['shop-packs'].innerHTML = state.shopPacks
      .map((pack, idx) => {
        if (pack.sold) return `<div class="zk-empty-slot" style="width:148px;height:218px;"><span>已拆完</span></div>`;
        const canAfford = state.coins >= pack.price;
        return `
          <div class="zk-foil-pack ${pack.isSpectral ? 'pack-spectral' : ''}" data-buy-pack="${idx}">
            <div class="zk-price-tag">${pack.price}币</div>
            <img class="zk-pack-img" src="${pack.img}" alt="${pack.name}" draggable="false"/>
            <div class="zk-pack-name">${pack.name}</div>
            <div class="zk-pack-desc">${pack.desc}</div>
            <button type="button" class="zk-btn zk-btn-slap" style="padding:4px 10px;font-size:11px;width:100%;" ${!canAfford ? 'disabled' : ''}>
              买包拆开
            </button>
          </div>
        `;
      })
      .join('');
  }

  function buySingleItem(idx) {
    const slot = state.shopSingles[idx];
    if (!slot || slot.sold || state.coins < slot.price) return;

    if (slot.kind === 'artifact' && state.artifacts.length >= MAX_ARTIFACTS) {
      sfx('clack');
      alert('被动装备槽已满(5/5)！可把鼠标移到旧装备上卖掉腾位置。');
      return;
    }
    if (slot.kind === 'cons') {
      if (slot.data.action === 'heal30') {
        state.coins -= slot.price;
        slot.sold = true;
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 30);
        sfx('scrollLevelUp');
        renderShop();
        renderAll();
        return;
      }
      if (slot.data.cat === 'book' && slot.data.targetForm && state.consumables.length >= MAX_CONSUMABLES) {
        state.coins -= slot.price;
        slot.sold = true;
        const fk = slot.data.targetForm;
        state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
        sfx('scrollLevelUp');
        renderShop();
        renderAll();
        return;
      }
      if (state.consumables.length >= MAX_CONSUMABLES) {
        sfx('clack');
        alert('右上角道具槽满了(2/2)！');
        return;
      }
    }

    state.coins -= slot.price;
    slot.sold = true;
    if (slot.kind === 'hero') state.deck.push(slot.data);
    else if (slot.kind === 'artifact') {
      if (slot.data.kind === 'xmult' || slot.data.kind === 'grow') state.artifacts.push(slot.data);
      else state.artifacts.unshift(slot.data);
    } else if (slot.kind === 'cons') {
      if (slot.data.id === 'c_talisman_cull') state.cullBoughtThisShop = true;
      state.consumables.push(slot.data);
    }

    sfx('choose');
    renderShop();
    renderAll();
  }

  function buyAndOpenPack(idx) {
    const pack = state.shopPacks[idx];
    if (!pack || pack.sold || state.coins < pack.price) return;
    state.coins -= pack.price;
    pack.sold = true;
    renderShop();
    renderAll();

    let options = [];
    if (pack.packType === 'hero') {
      const pool = shuffle(HERO_CATALOG.filter((h) => !h.disguised && !h.specialOnly && h.stars >= 3));
      options = pool.slice(0, 3).map((tpl) => {
        const inst = instantiateHero(tpl.id);
        const r = Math.random();
        if (r < 0.16) inst.copper = true;
        else if (r < 0.30) inst.glass = true;
        else if (r < 0.36) inst.sealRed = true;
        return { kind: 'hero', data: inst };
      });
    } else if (pack.packType === 'spectral') {
      const pool = shuffle(CONSUMABLE_POOL.filter((c) => c.cat === 'spectral' || c.cat === 'book'));
      options = pool.slice(0, 3).map((c) => ({ kind: 'cons', data: { ...c } }));
    } else {
      const pool = shuffle(CONSUMABLE_POOL.filter((c) => c.cat !== 'spectral' && !(state.cullBoughtThisShop && c.id === 'c_talisman_cull')));
      options = pool.slice(0, 3).map((c) => ({ kind: 'cons', data: { ...c } }));
    }

    state.activePack = { pack, torn: false, flippedFlags: [false, false, false], options };
    sfx('tap');
    renderPackStage();
    el['pack-overlay'].hidden = false;
  }

  function renderPackStage() {
    const ap = state.activePack;
    if (!ap) return;
    el['pack-stage-title'].textContent = `✦ ${ap.pack.name} ✦`;

    if (!ap.torn) {
      el['pack-stage-sub'].textContent = '点一下卡包上面的虚线，撕开包装！';
      el['pack-stage-body'].innerHTML = `
        <div class="zk-tear-box" id="btn-tear-foil">
          <div class="zk-tear-line">✂ 点这里撕开卡包 ✂</div>
          <img src="${ap.pack.img}" alt="${ap.pack.name}" style="width:108px;height:132px;object-fit:cover;border-radius:10px;margin-top:34px;border:1px solid rgba(253,224,71,0.5);"/>
          <div style="font-size:13px;font-weight:900;color:#fef08a;">${ap.pack.name}</div>
        </div>
      `;
      const tearEl = $('btn-tear-foil');
      if (tearEl) {
        tearEl.onclick = () => {
          ap.torn = true;
          sfx('tearFoil');
          renderPackStage();
        };
      }
      return;
    }

    const allFlipped = ap.flippedFlags.every(Boolean);
    el['pack-stage-sub'].textContent = allFlipped ? '从这 3 张卡里选 1 张带走！' : '点卡背翻开看看是什么卡！';

    const cardsHTML = ap.options
      .map((opt, i) => {
        const flipped = ap.flippedFlags[i];
        const frontInner = opt.kind === 'hero' ? renderHeroCardHTML(opt.data, {}) : renderConsumableCardHTML(opt.data, i, {});
        return `
          <div class="zk-shop-item-wrap">
            <div class="zk-flip-slot ${flipped ? 'is-flipped' : ''}" data-flip-idx="${i}">
              <div class="zk-flip-inner">
                <div class="zk-flip-back">${renderCardBackSVG()}</div>
                <div class="zk-flip-front">${frontInner}</div>
              </div>
            </div>
            ${flipped
              ? `<button type="button" class="zk-btn zk-btn-slap" style="padding:5px 14px;font-size:11.5px;" data-pick-pack="${i}">就要这张</button>`
              : `<button type="button" class="zk-btn zk-btn-ghost" data-flip-btn="${i}">翻开</button>`
            }
          </div>
        `;
      })
      .join('');

    el['pack-stage-body'].innerHTML = `
      <div class="zk-pack-reveal-row">${cardsHTML}</div>
      ${!allFlipped ? `<button type="button" class="zk-btn zk-btn-ghost" id="btn-flip-all" style="margin-top:8px;">一键全部翻开</button>` : ''}
    `;

    const flipAllBtn = $('btn-flip-all');
    if (flipAllBtn) {
      flipAllBtn.onclick = () => {
        ap.flippedFlags = [true, true, true];
        sfx('reveal');
        renderPackStage();
      };
    }
  }

  function pickPackOption(optIdx) {
    const ap = state.activePack;
    if (!ap) return;
    const opt = ap.options[optIdx];
    if (!opt) return;

    if (opt.kind === 'hero') {
      state.deck.push(opt.data);
      sfx('choose');
    } else if (opt.kind === 'cons') {
      if (opt.data.action === 'heal30') {
        state.playerHp = Math.min(state.playerMaxHp, state.playerHp + 30);
        sfx('scrollLevelUp');
      } else if (opt.data.cat === 'book' && opt.data.targetForm) {
        const fk = opt.data.targetForm;
        state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
        sfx('scrollLevelUp');
      } else if (state.consumables.length < MAX_CONSUMABLES) {
        if (opt.data.id === 'c_talisman_cull') state.cullBoughtThisShop = true;
        state.consumables.push(opt.data);
        sfx('choose');
      } else {
        state.consumables[0] = opt.data;
        sfx('choose');
      }
    }

    state.activePack = null;
    el['pack-overlay'].hidden = true;
    renderShop();
    renderAll();
  }

  function showFormationsGuideModal() {
    sfx('tap');
    el['modal-title'].textContent = '📖 全部牌型与单点/群攻效果一览';
    const rows = Object.values(FORMATIONS)
      .map((f) => {
        const lv = state.formationLevels[f.id] || 1;
        const ch = f.baseChips + (lv - 1) * f.lvChips;
        const mu = (f.baseMult + (lv - 1) * f.lvMult).toFixed(1);
        return `
          <tr>
            <td><strong style="color:${f.color}">${f.name} Lv.${lv}</strong><br/><small style="color:#94a3b8">${f.rule}</small></td>
            <td><span style="color:#60a5fa;font-weight:800;">${ch}攻</span> × <span style="color:#fb7185;font-weight:800;">${mu}倍</span></td>
            <td><strong>【${f.targetTag}】</strong>${f.actionDesc}</td>
          </tr>
        `;
      })
      .join('');

    el['modal-body'].innerHTML = `
      <div style="font-size:12.5px;color:#fde047;margin-bottom:8px;">
        ★ 攻防诀窍：用【对子/三条】砸碎敌人金属护盾壳或打断红光蓄力，可将其震晕 1 回合（不攻击且受伤×1.5倍），再放【同阵营/顺子】全场炸翻夺卡！
      </div>
      <table class="zk-guide-table">
        <thead><tr><th>牌型（怎么凑）</th><th>当前基础攻击×倍数</th><th>单点破盾 / 全场群攻效果</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showDeckModal() {
    sfx('tap');
    el['modal-title'].textContent = `🗂️ 我的牌库（共 ${state.deck.length} 张 · 抽牌堆 ${state.drawPile.length} / 弃牌堆 ${state.discardPile.length}）`;
    const sorted = state.deck.slice().sort((a, b) => getCardEffective(b).stars - getCardEffective(a).stars);
    el['modal-body'].innerHTML = `
      <div style="font-size:12px;color:#cbd5e1;text-align:center;">
        抽牌堆抽完会自动把弃牌堆洗回来继续抽！删掉低星杂牌能让你的高星神将每回合更快循环上手！
      </div>
      <div class="zk-deck-grid">
        ${sorted.map((c) => renderHeroCardHTML(c, {})).join('')}
      </div>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showRunEndModal(won) {
    const st = STAGES[state.stageIdx];
    el['modal-title'].textContent = won ? '🏆 众神翻覆 · 恭喜通关全部 9 关！' : `💔 生命耗尽（倒在 ${st.code}）`;
    el['modal-body'].innerHTML = `
      <div style="text-align:center;padding:16px 8px;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <div style="font-size:15px;color:#fef08a;font-weight:800;">
          ${won
            ? '太猛了！你在正面双向对决中把各路妖魔与众神王牌全部炸翻镇压！'
            : '小窍门：优先集火正在闪红光蓄大招的敌人打断他，或者用【对子/三条】砸碎敌人的护盾壳让他眩晕跳过攻击！'
          }
        </div>
        <button type="button" class="zk-btn zk-btn-slap" id="btn-restart-run">重新开战</button>
      </div>
    `;
    el['modal-overlay'].hidden = false;
    const btn = $('btn-restart-run');
    if (btn) {
      btn.onclick = () => {
        el['modal-overlay'].hidden = true;
        startNewRun();
      };
    }
  }

  function bindUIEvents() {
    el['btn-start-play'].addEventListener('click', () => {
      sfx('choose');
      el['howto-overlay'].hidden = true;
    });
    el['btn-howto'].addEventListener('click', () => {
      sfx('tap');
      el['howto-overlay'].hidden = false;
    });

    // 点击对面敌方角色卡切换集火目标（猎人模式下则是直接猛拍该敌人！）
    el['enemy-lineup'].addEventListener('click', (e) => {
      const unit = e.target.closest('.zk-enemy-unit');
      if (!unit) return;
      const idx = Number(unit.dataset.enemyIdx);
      if (state.hunterActive) {
        onHunterTapEnemy(idx);
        return;
      }
      if (state.busy || state.enemies[idx]?.dead) return;
      state.targetEnemyIdx = idx;
      sfx('tap');
      renderAll();
    });

    el['hand-row'].addEventListener('click', (e) => {
      const cardEl = e.target.closest('.zk-hero-card');
      if (!cardEl) return;
      toggleCardSelection(Number(cardEl.dataset.uid));
    });

    el['hand-row'].addEventListener('mouseover', (e) => {
      const cardEl = e.target.closest('.zk-hero-card');
      if (!cardEl) return;
      const card = state.hand.find((c) => c.uid === Number(cardEl.dataset.uid));
      if (!card) return;
      const eff = getCardEffective(card);
      const nat = NATIONS[eff.nation] || NATIONS.none;
      const starTxt = eff.stars > 0 ? `${eff.stars}星` : '未觉醒';
      el['inspect-line'].innerHTML = `<span><strong>${eff.displayName}</strong>（${nat.name} · ${starTxt}）：${card.lore || ''}</span>`;
    });

    el['artifact-slots'].addEventListener('click', (e) => {
      const shiftBtn = e.target.closest('[data-shift]');
      if (shiftBtn) {
        shiftArtifact(Number(shiftBtn.dataset.idx), Number(shiftBtn.dataset.shift));
        return;
      }
      const sellBtn = e.target.closest('[data-sell-art]');
      if (sellBtn) sellArtifact(Number(sellBtn.dataset.sellArt));
    });

    el['cons-slots'].addEventListener('click', (e) => {
      const useBtn = e.target.closest('[data-use-cons]');
      if (useBtn) useConsumable(Number(useBtn.dataset.useCons));
    });

    el['btn-slap'].addEventListener('click', handlePlayerTurnAttack);
    el['btn-discard'].addEventListener('click', handleDiscard);
    el['btn-clear'].addEventListener('click', () => {
      state.selectedUids.clear();
      sfx('tap');
      renderAll();
    });
    el['btn-sort'].addEventListener('click', () => {
      state.sortMode = state.sortMode === 'nation' ? 'stars' : 'nation';
      el['btn-sort'].textContent = state.sortMode === 'nation' ? '按阵营排' : '按星级排';
      sortHandInPlace();
      sfx('tap');
      renderAll();
    });
    el['btn-guide'].addEventListener('click', showFormationsGuideModal);
    el['btn-deck'].addEventListener('click', showDeckModal);
    el['btn-hunter'].addEventListener('click', startHunterMode);

    el['btn-tut-assist'].addEventListener('click', handleTutorialAssist);
    el['btn-tut-skip'].addEventListener('click', () => {
      state.tutorialEnabled = false;
      state.tutorialStep = 0;
      sfx('tap');
      renderAll();
    });

    el['shop-singles'].addEventListener('click', (e) => {
      const btn = e.target.closest('[data-buy-single]');
      if (btn) buySingleItem(Number(btn.dataset.buySingle));
    });
    el['shop-packs'].addEventListener('click', (e) => {
      const packEl = e.target.closest('[data-buy-pack]');
      if (packEl) buyAndOpenPack(Number(packEl.dataset.buyPack));
    });
    el['btn-reroll'].addEventListener('click', () => {
      if (state.coins < state.rerollCost) return;
      state.coins -= state.rerollCost;
      state.rerollCost += 1;
      sfx('page');
      generateShopInventory();
      renderShop();
      renderAll();
    });
    el['btn-next-stage'].addEventListener('click', () => {
      sfx('choose');
      startStage(state.stageIdx + 1);
    });

    el['pack-stage-body'].addEventListener('click', (e) => {
      const pickBtn = e.target.closest('[data-pick-pack]');
      if (pickBtn) {
        pickPackOption(Number(pickBtn.dataset.pickPack));
        return;
      }
      const flipSlot = e.target.closest('[data-flip-idx]') || e.target.closest('[data-flip-btn]');
      if (flipSlot && state.activePack) {
        const i = Number(flipSlot.dataset.flipIdx ?? flipSlot.dataset.flipBtn);
        if (!state.activePack.flippedFlags[i]) {
          state.activePack.flippedFlags[i] = true;
          sfx('flip', i);
          renderPackStage();
        }
      }
    });
    el['btn-pack-skip'].addEventListener('click', () => {
      state.activePack = null;
      el['pack-overlay'].hidden = true;
    });
    el['btn-modal-close'].addEventListener('click', () => {
      el['modal-overlay'].hidden = true;
    });
  }

  function boot() {
    initDOMRefs();
    if (global.V4SFX && typeof global.V4SFX.load === 'function') {
      global.V4SFX.load();
    }

    fx = new global.ZKBattleFX(el['fx-canvas'], el['arena-stage'], {
      onSelectTarget: (idx) => {
        if (!state.busy && !state.enemies[idx]?.dead) {
          state.targetEnemyIdx = idx;
          renderAll();
        }
      },
      onDragFire: () => {
        if (!state.busy && state.selectedUids.size > 0) {
          handlePlayerTurnAttack();
        }
      },
      onHunterTap: (idx) => onHunterTapEnemy(idx)
    });

    bindUIEvents();
    startNewRun();
  }

  window.addEventListener('DOMContentLoaded', boot);
  global.ZKDemo = { state, startNewRun, startStage };
})(window);
