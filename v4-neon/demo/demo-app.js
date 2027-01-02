/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 主控逻辑 (demo-app.js)
 * 【100% 大白话人话版】：零黑话、零中二造词，每一步提示都像朋友在旁边用一句大白话教你打牌！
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
    computeScoringTimeline
  } = global.ZKMath;

  const {
    renderCardBackSVG,
    renderHeroCardHTML,
    renderArtifactCardHTML,
    renderConsumableCardHTML
  } = global.ZKRender;

  const HAND_SIZE = 8;
  const MAX_ARTIFACTS = 5;
  const MAX_CONSUMABLES = 2;

  const state = {
    stageIdx: 0,
    coins: 5,
    deck: [],
    drawPile: [],
    discardPile: [],
    hand: [],
    selectedUids: new Set(),
    artifacts: [],
    consumables: [],
    formationLevels: {
      single: 1,
      pair: 1,
      two_pair: 1,
      trips: 1,
      ladder: 1,
      nation: 1,
      epic_duo: 1
    },
    sacrificedCount: 0,
    score: 0,
    shotsLeft: 4,
    discardsLeft: 3,
    rage: 0,
    sortMode: 'nation',
    busy: false,

    hunterActive: false,
    hunterSecLeft: 0,
    hunterTimer: null,
    hunterFlips: 0,

    tutorialEnabled: true,
    tutorialStep: 1,

    rerollCost: 2,
    shopSingles: [],
    shopPacks: [],
    cullBoughtThisShop: false,

    activePack: null
  };

  let physics = null;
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
      'stage-badge', 'stage-title', 'progress-fill', 'progress-text',
      'rival-avatar', 'rival-quote', 'artifact-count', 'artifact-slots',
      'cons-count', 'cons-slots', 'form-title', 'form-sub',
      'box-chips', 'box-mult', 'box-flipx', 'step-log',
      'rage-fill', 'rage-label', 'btn-hunter', 'boss-banner',
      'tutorial-bar', 'tut-step', 'tut-msg', 'btn-tut-assist', 'btn-tut-skip',
      'table-canvas', 'inspect-line', 'hand-row',
      'val-shots', 'val-discards', 'val-coins', 'val-deck-count',
      'btn-slap', 'btn-discard', 'btn-clear', 'btn-howto', 'btn-sort', 'btn-guide', 'btn-deck',
      'howto-overlay', 'btn-start-play',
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
    state.coins = 5;
    state.deck = createStarterDeck();
    state.artifacts = [];
    // 开局送 1 张《升级【同阵营】》道具卡，点“使用”立刻升1级！
    state.consumables = [
      { ...CONSUMABLE_POOL.find((c) => c.id === 'c_book_nation') }
    ];
    state.formationLevels = {
      single: 1, pair: 1, two_pair: 1, trips: 1, ladder: 1, nation: 1, epic_duo: 1
    };
    state.sacrificedCount = 0;
    state.tutorialStep = state.tutorialEnabled ? 1 : 0;
    startStage(0);
  }

  function startStage(idx) {
    state.stageIdx = idx;
    const st = STAGES[idx];
    state.score = 0;
    state.shotsLeft = st.shots;
    state.discardsLeft = st.discards;
    state.rage = 0;
    state.selectedUids.clear();
    state.discardPile = [];
    state.busy = false;
    stopHunterMode();

    if (idx === 0 && state.tutorialEnabled && state.tutorialStep === 1) {
      const findCard = (id) => state.deck.find((c) => c.id === id);
      const firstHandIds = ['hx_qin1', 'hx_qin2', 'hx_baima1', 'hx_nu', 'hx_zhuge', 'ws_sparta', 'jp_kappa', 'in_naga'];
      const nextDrawsIds = ['hx_zhaoyun', 'hx_mulan', 'sx_lishi', 'sx_hou'];
      const firstHand = firstHandIds.map(findCard).filter(Boolean);
      const nextDraws = nextDrawsIds.map(findCard).filter(Boolean);
      const usedSet = new Set([...firstHand, ...nextDraws].map((c) => c.uid));
      const rest = shuffle(state.deck.filter((c) => !usedSet.has(c.uid)));
      state.hand = firstHand;
      state.drawPile = [...nextDraws, ...rest];
    } else {
      state.drawPile = shuffle(state.deck);
      state.hand = state.drawPile.splice(0, HAND_SIZE);
    }

    sortHandInPlace();
    physics.setBoard(st.enemies);
    physics.setPreviewPhysType(null);

    el['rival-quote'].textContent = st.quoteStart;
    el['step-log'].textContent = '把桌上反扣的牌【拍翻过来】才算分！没翻开 = 0 分';
    el['shop-overlay'].hidden = true;
    renderAll();
  }

  function sortHandInPlace() {
    const natOrder = { huaxia: 1, shenxian: 2, west: 3, japan: 4, india: 5, none: 6 };
    state.hand.sort((a, b) => {
      const ea = getCardEffective(a);
      const eb = getCardEffective(b);
      if (state.sortMode === 'nation') {
        if (natOrder[ea.nation] !== natOrder[eb.nation]) {
          return natOrder[ea.nation] - natOrder[eb.nation];
        }
        return eb.stars - ea.stars;
      }
      if (eb.stars !== ea.stars) return eb.stars - ea.stars;
      return natOrder[ea.nation] - natOrder[eb.nation];
    });
  }

  function getSelectedCards() {
    return state.hand.filter((c) => state.selectedUids.has(c.uid));
  }

  function hasAwakenedZhuge() {
    return state.deck.some((c) => c.id === 'hx_zhuge' && c.awakened);
  }

  function renderAll() {
    const st = STAGES[state.stageIdx];

    el['stage-badge'].textContent = `${st.code}${st.isBoss ? '·首领' : ''}`;
    el['stage-badge'].className = `zk-stage-badge ${st.isBoss ? 'is-boss' : ''}`;
    el['stage-title'].textContent = st.name;
    const pct = Math.min(100, Math.round((state.score / st.target) * 100));
    el['progress-fill'].style.width = `${pct}%`;
    el['progress-text'].textContent = `目标分数：${state.score.toLocaleString()} / ${st.target.toLocaleString()} 分`;
    el['rival-avatar'].src = st.rivalAvatar;

    if (st.bossRuleDesc) {
      el['boss-banner'].hidden = false;
      el['boss-banner'].textContent = st.bossRuleDesc;
    } else {
      el['boss-banner'].hidden = true;
    }

    el['artifact-count'].textContent = `${state.artifacts.length}/${MAX_ARTIFACTS}`;
    const artCells = [];
    for (let i = 0; i < MAX_ARTIFACTS; i++) {
      if (state.artifacts[i]) {
        artCells.push(renderArtifactCardHTML(state.artifacts[i], i, state.artifacts.length, state.sacrificedCount, { inSlot: true }));
      } else {
        artCells.push(`<div class="zk-empty-slot"><span>空装备位 ${i + 1}</span><small>${i < 2 ? '推荐放+分/+倍' : '推荐放×翻倍'}</small></div>`);
      }
    }
    el['artifact-slots'].innerHTML = artCells.join('');

    el['cons-count'].textContent = `${state.consumables.length}/${MAX_CONSUMABLES}`;
    const consCells = [];
    for (let i = 0; i < MAX_CONSUMABLES; i++) {
      if (state.consumables[i]) {
        consCells.push(renderConsumableCardHTML(state.consumables[i], i, { inSlot: true }));
      } else {
        consCells.push(`<div class="zk-empty-slot"><span>空道具位 ${i + 1}</span><small>商店购买道具</small></div>`);
      }
    }
    el['cons-slots'].innerHTML = consCells.join('');

    const selected = getSelectedCards();
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    if (evalRes) {
      el['form-title'].textContent = `当前牌型：${evalRes.formation.name} Lv.${evalRes.lv}（${evalRes.formation.physName}）`;
      el['form-sub'].textContent = evalRes.formation.physDesc;
      el['box-chips'].innerHTML = `<small>基础分</small>${evalRes.fChips}`;
      el['box-mult'].innerHTML = `<small>倍数</small>${evalRes.fMult}`;
      el['box-flipx'].innerHTML = `<small>翻牌奖励</small>翻越多越高`;
      physics.setPreviewPhysType(evalRes.physType);
      el['btn-slap'].textContent = `出牌拍卡（${evalRes.formation.physName}）`;
    } else {
      el['form-title'].textContent = '还没选牌（点下方选 1~5 张牌）';
      el['form-sub'].textContent = '对子=重砸厚牌 · 顺子=横削滑牌 · 同阵营5张=扇大风吹翻所有翘边牌';
      el['box-chips'].innerHTML = `<small>基础分</small>0`;
      el['box-mult'].innerHTML = `<small>倍数</small>0`;
      el['box-flipx'].innerHTML = `<small>翻牌奖励</small>×0`;
      physics.setPreviewPhysType(null);
      el['btn-slap'].textContent = '出牌拍卡';
    }

    const ragePct = Math.min(100, Math.round(state.rage));
    el['rage-fill'].style.width = `${ragePct}%`;
    el['rage-label'].textContent = state.hunterActive ? `⚡狂拍剩余 ${state.hunterSecLeft}秒!` : `怒气 ${ragePct}%`;
    el['btn-hunter'].hidden = !(ragePct >= 100 && !state.hunterActive && !state.busy);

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

    el['val-shots'].textContent = `${state.shotsLeft}`;
    el['val-discards'].textContent = `${state.discardsLeft}`;
    el['val-coins'].textContent = `${state.coins}`;
    el['val-deck-count'].textContent = `剩余牌库 ${state.drawPile.length}/${state.deck.length}`;

    el['btn-slap'].disabled = state.busy || state.hunterActive || selected.length === 0 || state.shotsLeft <= 0;
    el['btn-discard'].disabled = state.busy || state.hunterActive || selected.length === 0 || state.discardsLeft <= 0 || state.drawPile.length === 0;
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
        el['tut-step'].textContent = '新手第 1/4 步';
        el['tut-msg'].textContent = '桌上右边有 2 张【厚铁牌】风吹不动！先点下面两张 1星牌（秦军步兵+藤甲盾兵）凑个【对子】';
        el['btn-tut-assist'].hidden = false;
        el['btn-tut-assist'].textContent = '帮我选对子';
        return;
      }
    }

    if (state.tutorialStep === 2) {
      el['tut-step'].textContent = '新手第 2/4 步';
      el['tut-msg'].textContent = '凑好【对子】了！直接点下面橙色【出牌拍卡】，先把那 2 张厚铁牌砸翘边！';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '帮我拍出去';
      return;
    }

    if (state.tutorialStep === 3) {
      el['tut-step'].textContent = '新手第 3/4 步';
      el['tut-msg'].textContent = '看！厚铁牌被砸翘边了！现在选 3 张外国杂牌（西方/日本/印度），点【弃牌重抽】换中国红框牌';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '帮我换掉杂牌';
      return;
    }

    if (state.tutorialStep === 4) {
      el['tut-step'].textContent = '新手第 4/4 步';
      el['tut-msg'].textContent = '最后一步！选 4 张【历史】红框牌 + 最右边的【？神秘村夫】，一扇大风全吹翻过关，村夫还会觉醒成诸葛亮！';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '帮我选好大招';
    }
  }

  function handleTutorialAssist() {
    if (state.busy) return;
    sfx('choose');
    if (state.tutorialStep === 1) {
      state.selectedUids.clear();
      const pair = state.hand.filter((c) => !c.disguised && getCardEffective(c).stars === 1).slice(0, 2);
      pair.forEach((c) => state.selectedUids.add(c.uid));
      state.tutorialStep = 2;
      renderAll();
    } else if (state.tutorialStep === 2) {
      triggerQuickSlap();
    } else if (state.tutorialStep === 3) {
      state.selectedUids.clear();
      const foreign = state.hand.filter((c) => {
        const e = getCardEffective(c);
        return !e.isDisguised && e.nation !== 'huaxia';
      }).slice(0, 3);
      foreign.forEach((c) => state.selectedUids.add(c.uid));
      renderAll();
      handleDiscard();
    } else if (state.tutorialStep === 4) {
      state.selectedUids.clear();
      const huaxiaCards = state.hand.filter((c) => getCardEffective(c).nation === 'huaxia');
      const zhuge = state.hand.find((c) => c.id === 'hx_zhuge' && !c.awakened);
      if (zhuge && huaxiaCards.length >= 4) {
        huaxiaCards.slice(0, 4).forEach((c) => state.selectedUids.add(c.uid));
        state.selectedUids.add(zhuge.uid);
      } else {
        huaxiaCards.slice(0, 5).forEach((c) => state.selectedUids.add(c.uid));
        if (zhuge && state.selectedUids.size < 5) state.selectedUids.add(zhuge.uid);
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
        el['step-log'].textContent = '一次最多只能选 5 张牌！';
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
    if (!selected.length || state.drawPile.length === 0) return;

    sfx('page');
    const removeSet = new Set(selected.map((c) => c.uid));
    state.discardPile.push(...selected);
    state.hand = state.hand.filter((c) => !removeSet.has(c.uid));
    state.selectedUids.clear();

    const drawCnt = Math.min(HAND_SIZE - state.hand.length, state.drawPile.length);
    if (drawCnt > 0) {
      state.hand.push(...state.drawPile.splice(0, drawCnt));
    }
    state.discardsLeft--;
    sortHandInPlace();

    if (state.stageIdx === 0 && state.tutorialStep === 3) {
      state.tutorialStep = 4;
    }
    el['step-log'].textContent = `已换来 ${drawCnt} 张新牌（本关还能换 ${state.discardsLeft} 次）`;
    renderAll();
  }

  function triggerQuickSlap() {
    if (state.busy || state.hunterActive) return;
    const selected = getSelectedCards();
    if (!selected.length || state.shotsLeft <= 0) return;
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    const aim = physics.findOptimalAimPoint(evalRes.physType);
    handleExecuteShot(aim);
  }

  async function handleExecuteShot({ aimX, aimY, sweetSpot }) {
    if (state.busy || state.hunterActive) return;
    const selected = getSelectedCards();
    if (!selected.length || state.shotsLeft <= 0) return;

    state.busy = true;
    const st = STAGES[state.stageIdx];
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    renderAll();

    const physRes = await physics.executeShot({
      evalRes,
      artifacts: state.artifacts,
      sweetSpot,
      hasAwakenedZhuge: hasAwakenedZhuge(),
      aimX,
      aimY
    });

    if (physRes.priedCount > 0 && physRes.flippedCount <= 1) {
      el['rival-quote'].textContent = st.quoteArmorBreak;
    }

    const newlyAwakened = [];
    const gain = physRes.flippedCount + physRes.priedCount;
    if (gain > 0) {
      for (const c of state.hand) {
        if (c.disguised && !c.awakened) {
          const inSelected = state.selectedUids.has(c.uid);
          const addProg = inSelected ? Math.max(2, gain) : 1;
          if (addProg > 0) {
            c.trialProgress = (c.trialProgress || 0) + addProg;
            if (c.trialProgress >= c.trialNeed) {
              c.awakened = true;
              newlyAwakened.push(c);
            }
          }
        }
      }
    }

    for (const awkCard of newlyAwakened) {
      await showAwakenCeremony(awkCard);
    }

    const finalEval = evaluateHandSelection(selected, state.formationLevels, state.artifacts);

    const timeline = computeScoringTimeline({
      evalRes: finalEval,
      handCards: state.hand,
      selectedCards: selected,
      artifacts: state.artifacts,
      flippedCount: physRes.flippedCount,
      sweetSpot,
      sacrificedCount: state.sacrificedCount,
      bossRule: st.bossRule
    });

    await playScoringTimeline(timeline);

    state.score += timeline.totalScore;

    const hasWheel = state.artifacts.some((a) => a.id === 'a_wheel');
    const rageGain = (physRes.priedCount * 24 + physRes.flippedCount * 12) * (hasWheel ? 1.3 : 1.0);
    state.rage = Math.min(100, state.rage + rageGain);

    const brokenGlassNames = [];
    for (const c of finalEval.scoringCards) {
      if (c.glass && Math.random() < 0.15) {
        brokenGlassNames.push(getCardEffective(c).displayName);
        state.deck = state.deck.filter((d) => d.uid !== c.uid);
        state.sacrificedCount++;
      }
    }
    if (brokenGlassNames.length) {
      sfx('potShatter');
      el['step-log'].textContent = `💥【高倍贴纸碎了】${brokenGlassNames.join('、')} 消失了（献祭战鼓永久加倍）！`;
      await sleep(450);
    }

    const playedSet = new Set(selected.map((c) => c.uid));
    state.discardPile.push(...selected.filter((c) => state.deck.some((d) => d.uid === c.uid)));
    state.hand = state.hand.filter((c) => !playedSet.has(c.uid));
    state.selectedUids.clear();

    const needDraw = Math.min(HAND_SIZE - state.hand.length, state.drawPile.length);
    if (needDraw > 0) {
      state.hand.push(...state.drawPile.splice(0, needDraw));
    }
    sortHandInPlace();

    state.shotsLeft--;

    if (state.stageIdx === 0 && state.tutorialStep === 2) {
      state.tutorialStep = 3;
    } else if (state.stageIdx === 0 && state.tutorialStep === 4) {
      state.tutorialStep = 0;
    }

    if (state.score >= st.target) {
      el['rival-quote'].textContent = st.quoteDefeat;
      renderAll();
      await sleep(520);
      onStageVictory();
      return;
    }

    if (physRes.allCleared) {
      el['step-log'].textContent = '★ 桌上全拍翻了！自动铺上新的一波牌，怒气 +28%！';
      state.rage = Math.min(100, state.rage + 28);
      physics.setBoard(st.enemies);
    } else if (st.bossRule === 'wind_flatten' && Math.random() < 0.65) {
      physics.bossFlattenOne();
    }

    state.busy = false;
    renderAll();

    if (state.shotsLeft <= 0 || state.hand.length === 0) {
      if (state.rage >= 100) {
        el['step-log'].textContent = '⚡ 没出牌次数了，但怒气满了！快点右边【免费狂拍10秒】逆转过关！';
      } else {
        await sleep(420);
        showRunEndModal(false);
      }
    }
  }

  async function playScoringTimeline(timeline) {
    if (timeline.totalScore === 0) {
      el['box-flipx'].innerHTML = `<small>翻牌奖励</small>×0`;
      el['step-log'].textContent = timeline.steps[0].label;
      sfx('clack');
      await sleep(420);
      return;
    }

    let stepIdx = 0;
    for (const step of timeline.steps) {
      el['step-log'].textContent = step.label;
      el['box-chips'].innerHTML = `<small>基础分</small>${Math.round(step.chips)}`;
      el['box-mult'].innerHTML = `<small>倍数</small>${Number((step.mult * step.xMult).toFixed(1))}`;
      if (step.flipMult) {
        el['box-flipx'].innerHTML = `<small>翻牌奖励</small>×${step.flipMult}`;
      }

      let domNode = null;
      if (step.cardUid) {
        domNode = el['hand-row'].querySelector(`[data-uid="${step.cardUid}"]`);
      } else if (typeof step.slotIdx === 'number') {
        domNode = el['artifact-slots'].querySelector(`[data-slot-idx="${step.slotIdx}"]`);
      }

      if (domNode) domNode.classList.add('is-popping');
      if (step.kind === 'artifact') sfx('relicPing', step.slotIdx);
      else if (step.kind === 'physics') sfx('comboUp', step.flippedCount);
      else sfx('bondStepPop', stepIdx);

      stepIdx++;
      await sleep(155);
      if (domNode) domNode.classList.remove('is-popping');
    }

    el['step-log'].textContent = `🔥 这一拍拿到 +${timeline.totalScore.toLocaleString()} 分！`;
    sfx('bankPot');
    await sleep(260);
  }

  function showAwakenCeremony(card) {
    return new Promise((resolve) => {
      sfx('trueNameAwaken');
      el['awaken-title'].textContent = `✦ 隐藏神卡觉醒：${card.trueName}！✦`;
      el['awaken-desc'].textContent = `别人不识货的《${card.name}》觉醒真身，永久变成 ${card.trueStars}星【${card.trueName}】（+${card.trueChips}分 +${card.trueMult}倍）！`;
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

  function startHunterMode() {
    if (state.rage < 100 || state.hunterActive) return;
    state.rage = 0;
    state.hunterActive = true;
    state.hunterSecLeft = 10;
    state.hunterFlips = 0;
    physics.setHunterMode(true);
    sfx('hunterStart');
    el['step-log'].textContent = '⚡【免费狂拍 10 秒】快连点桌面上反扣的牌！不用花出牌次数直接拍翻！';
    renderAll();

    state.hunterTimer = setInterval(() => {
      state.hunterSecLeft--;
      if (state.hunterSecLeft <= 3 && state.hunterSecLeft > 0) sfx('hunterWarnTick', state.hunterSecLeft);
      else sfx('hunterBeat', 10 - state.hunterSecLeft);
      renderAll();

      if (state.hunterSecLeft <= 0) {
        finishHunterBurst();
      }
    }, 1000);
  }

  function stopHunterMode() {
    if (state.hunterTimer) {
      clearInterval(state.hunterTimer);
      state.hunterTimer = null;
    }
    state.hunterActive = false;
    if (physics) physics.setHunterMode(false);
  }

  function onHunterSlapCard(target) {
    if (!state.hunterActive) return;
    const res = physics.hunterSlapTarget(target);
    if (res && res.flipped) {
      state.hunterFlips++;
      if (physics.targets.every((t) => t.flipped)) {
        setTimeout(() => finishHunterBurst(), 260);
      }
    }
  }

  async function finishHunterBurst() {
    if (!state.hunterActive) return;
    stopHunterMode();
    state.busy = true;
    const st = STAGES[state.stageIdx];

    if (state.hunterFlips > 0) {
      const sample = state.hand.slice(0, Math.min(5, state.hand.length));
      const ev = evaluateHandSelection(sample, state.formationLevels, state.artifacts) || {
        fChips: 25, fMult: 3, maxNation: 3, scoringCards: [], scoringEffs: []
      };
      const tl = computeScoringTimeline({
        evalRes: ev,
        handCards: state.hand,
        selectedCards: sample,
        artifacts: state.artifacts,
        flippedCount: state.hunterFlips,
        sweetSpot: true,
        sacrificedCount: state.sacrificedCount,
        bossRule: null
      });
      const burst = Math.max(260, Math.floor(tl.totalScore * 0.85));
      state.score += burst;
      el['step-log'].textContent = `⚡ 免费狂拍翻开 ${state.hunterFlips} 张牌！追击拿到 +${burst.toLocaleString()} 分！`;
      sfx('bankPot');
      renderAll();
      await sleep(550);
    }

    if (state.score >= st.target) {
      el['rival-quote'].textContent = st.quoteDefeat;
      onStageVictory();
      return;
    }

    if (physics.targets.every((t) => t.flipped)) {
      physics.setBoard(st.enemies);
    }

    state.busy = false;
    renderAll();
    if (state.shotsLeft <= 0 || state.hand.length === 0) {
      showRunEndModal(false);
    }
  }

  function shiftArtifact(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= state.artifacts.length) return;
    const tmp = state.artifacts[idx];
    state.artifacts[idx] = state.artifacts[targetIdx];
    state.artifacts[targetIdx] = tmp;
    sfx('tap');
    el['step-log'].textContent = '已调整装备顺序（加分的放左边，总分翻倍的放右边！）';
    renderAll();
  }

  function sellArtifact(idx) {
    const art = state.artifacts[idx];
    if (!art) return;
    const refund = Math.max(2, Math.floor(art.cost / 2));
    state.artifacts.splice(idx, 1);
    state.coins += refund;
    sfx('bankPot');
    renderAll();
  }

  function useConsumable(idx) {
    if (state.busy) return;
    const item = state.consumables[idx];
    if (!item) return;

    if (item.cat === 'book') {
      const fk = item.targetForm;
      state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
      state.consumables.splice(idx, 1);
      sfx('scrollLevelUp');
      const f = FORMATIONS[fk];
      el['step-log'].textContent = `⬆️ 使用成功！【${f.name}】永久升到 Lv.${state.formationLevels[fk]}！`;
      renderAll();
      return;
    }

    const selected = getSelectedCards();
    if (selected.length < (item.needSelect || 1) || selected.length > (item.maxSelect || 1)) {
      sfx('clack');
      el['step-log'].textContent = `⚠️ 要用【${item.name}】，请先在下面点选 ${item.needSelect === item.maxSelect ? item.needSelect : `${item.needSelect}~${item.maxSelect}`} 张手牌！`;
      return;
    }

    if (item.action === 'cull2') {
      const uids = new Set(selected.map((c) => c.uid));
      state.deck = state.deck.filter((c) => !uids.has(c.uid));
      state.hand = state.hand.filter((c) => !uids.has(c.uid));
      state.sacrificedCount += selected.length;
      state.selectedUids.clear();
      const drawCnt = Math.min(HAND_SIZE - state.hand.length, state.drawPile.length);
      if (drawCnt > 0) state.hand.push(...state.drawPile.splice(0, drawCnt));
      el['step-log'].textContent = `✂️ 已永久删掉 ${selected.length} 张杂牌！牌库只剩 ${state.deck.length} 张，更好抽好牌了！`;
    } else if (item.action === 'toHuaxia') {
      selected.forEach((c) => {
        c.overrideNation = 'huaxia';
        const d = state.deck.find((x) => x.uid === c.uid);
        if (d) d.overrideNation = 'huaxia';
      });
      state.selectedUids.clear();
      el['step-log'].textContent = `🚩 已把 ${selected.length} 张牌永久变成【中国历史】红框阵营！`;
    } else if (item.action === 'copper') {
      selected[0].copper = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.copper = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `🛡️【${getCardEffective(selected[0]).displayName}】贴上留手翻倍（留在手里不出就 ×1.3倍）！`;
    } else if (item.action === 'glass') {
      selected[0].glass = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.glass = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `💎【${getCardEffective(selected[0]).displayName}】贴上高倍贴纸（打出时 ×1.45倍）！`;
    } else if (item.action === 'redSeal') {
      selected[0].sealRed = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.sealRed = true;
      state.coins = Math.max(0, state.coins - 2);
      state.selectedUids.clear();
      el['step-log'].textContent = `🔴【${getCardEffective(selected[0]).displayName}】盖上连算2次印章（每次打出算2遍分）！`;
    } else if (item.action === 'devour') {
      const [victim, host] = selected;
      const ve = getCardEffective(victim);
      host.bonusChips = (host.bonusChips || 0) + ve.chips;
      host.bonusMult = (host.bonusMult || 0) + Math.max(1, ve.mult);
      const dHost = state.deck.find((x) => x.uid === host.uid);
      if (dHost) {
        dHost.bonusChips = host.bonusChips;
        dHost.bonusMult = host.bonusMult;
      }
      state.deck = state.deck.filter((x) => x.uid !== victim.uid);
      state.hand = state.hand.filter((x) => x.uid !== victim.uid);
      state.sacrificedCount++;
      state.selectedUids.clear();
      el['step-log'].textContent = `⚡ 合体成功！【${getCardEffective(host).displayName}】吸收了 ${ve.displayName} 的全部分数和倍数！`;
    } else if (item.action === 'summon6') {
      const victim = selected[0];
      state.deck = state.deck.filter((x) => x.uid !== victim.uid);
      state.hand = state.hand.filter((x) => x.uid !== victim.uid);
      state.sacrificedCount++;
      const saintId = Math.random() < 0.55 ? 'hh_tongtian' : 'hh_taiyi';
      const saintCard = instantiateHero(saintId);
      state.deck.push(saintCard);
      state.hand.push(saintCard);
      state.selectedUids.clear();
      sfx('trueNameAwaken');
      el['step-log'].textContent = `🌌 召唤成功！6星洪荒圣人【${saintCard.name}】直接加入你的手牌！`;
    }

    state.consumables.splice(idx, 1);
    sfx('stamp');
    sortHandInPlace();
    renderAll();
  }

  function onStageVictory() {
    state.busy = false;
    const st = STAGES[state.stageIdx];
    if (state.stageIdx >= STAGES.length - 1) {
      showRunEndModal(true);
      return;
    }

    const interest = Math.min(4, Math.floor(state.coins / 5));
    const shotBonus = state.shotsLeft;
    const totalGain = st.reward + shotBonus + interest;
    state.coins += totalGain;
    state.rerollCost = 2;
    state.cullBoughtThisShop = false;

    sfx('bankPot');
    el['shop-reward-note'].textContent =
      `${st.code}过关！过关奖 +${st.reward}币 · 剩余出牌奖 +${shotBonus}币 · 存钱利息 +${interest}币（共得 +${totalGain}币）`;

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
        desc: '撕开翻出 3 张 3星~5星强力人物（有概率自带翻倍贴纸），3 选 1 带走！',
        price: 4,
        img: '../assets/pack-v6-destiny.webp',
        packType: 'hero',
        sold: false
      },
      state.stageIdx >= 2
        ? {
            id: 'pack_spectral',
            name: '洪荒神卡卡包',
            desc: '撕开翻出 3 张强力改造卡（含召唤 6星洪荒圣人、连算2次印章），3 选 1！',
            price: 6,
            img: '../assets/pack-v5-mecha.webp',
            packType: 'spectral',
            isSpectral: true,
            sold: false
          }
        : {
            id: 'pack_scrolls',
            name: '升级与删牌卡包',
            desc: '撕开翻出 3 张【升级牌型】或【删牌/改阵营】道具卡，3 选 1！',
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
        if (slot.sold) {
          return `<div class="zk-empty-slot" style="width:146px;height:172px;"><span>已买走</span></div>`;
        }
        let cardHTML = '';
        if (slot.kind === 'hero') cardHTML = renderHeroCardHTML(slot.data, { showPrice: true, price: slot.price });
        else if (slot.kind === 'artifact') cardHTML = renderArtifactCardHTML(slot.data, idx, 1, state.sacrificedCount, { showPrice: true, price: slot.price });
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
        if (pack.sold) {
          return `<div class="zk-empty-slot" style="width:148px;height:218px;"><span>已拆完</span></div>`;
        }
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
      alert('上面被动装备槽满了(5/5)！可以把鼠标移到旧装备上卖掉腾位置。');
      return;
    }
    if (slot.kind === 'cons' && state.consumables.length >= MAX_CONSUMABLES) {
      if (slot.data.cat === 'book') {
        state.coins -= slot.price;
        slot.sold = true;
        const fk = slot.data.targetForm;
        state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
        sfx('scrollLevelUp');
        renderShop();
        renderAll();
        return;
      }
      sfx('clack');
      alert('右上角道具位满了(2/2)！下一关用掉再来买吧。');
      return;
    }

    state.coins -= slot.price;
    slot.sold = true;
    if (slot.kind === 'hero') {
      state.deck.push(slot.data);
    } else if (slot.kind === 'artifact') {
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
        const roll = Math.random();
        if (roll < 0.16) inst.copper = true;
        else if (roll < 0.30) inst.glass = true;
        else if (roll < 0.36) inst.sealRed = true;
        return { kind: 'hero', data: inst };
      });
    } else if (pack.packType === 'spectral') {
      const pool = shuffle(CONSUMABLE_POOL.filter((c) => c.cat === 'spectral' || c.cat === 'book'));
      options = pool.slice(0, 3).map((c) => ({ kind: 'cons', data: { ...c } }));
    } else {
      const pool = shuffle(CONSUMABLE_POOL.filter((c) => c.cat !== 'spectral' && !(state.cullBoughtThisShop && c.id === 'c_talisman_cull')));
      options = pool.slice(0, 3).map((c) => ({ kind: 'cons', data: { ...c } }));
    }

    state.activePack = {
      pack,
      torn: false,
      flippedFlags: [false, false, false],
      options
    };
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
    el['pack-stage-sub'].textContent = allFlipped
      ? '从这 3 张卡里选 1 张带走！'
      : '点卡背翻开看看是什么卡（也可以点一键全翻）！';

    const cardsHTML = ap.options
      .map((opt, i) => {
        const flipped = ap.flippedFlags[i];
        let frontInner = '';
        if (opt.kind === 'hero') frontInner = renderHeroCardHTML(opt.data, {});
        else frontInner = renderConsumableCardHTML(opt.data, i, {});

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
      if (opt.data.cat === 'book') {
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
    el['modal-title'].textContent = '📖 所有牌型与拍卡效果一览';
    const rows = Object.values(FORMATIONS)
      .map((f) => {
        const lv = state.formationLevels[f.id] || 1;
        const ch = f.baseChips + (lv - 1) * f.lvChips;
        const mu = (f.baseMult + (lv - 1) * f.lvMult).toFixed(1);
        return `
          <tr>
            <td><strong style="color:${f.color}">${f.name} Lv.${lv}</strong><br/><small style="color:#94a3b8">${f.rule}</small></td>
            <td><span style="color:#60a5fa;font-weight:800;">${ch}分</span> × <span style="color:#fb7185;font-weight:800;">${mu}倍</span></td>
            <td><strong>【${f.physName}】</strong>${f.physDesc}</td>
          </tr>
        `;
      })
      .join('');

    el['modal-body'].innerHTML = `
      <div style="font-size:12.5px;color:#fde047;margin-bottom:8px;">
        ★ 翻牌奖励：没翻开牌=0分 · 翻1张=×1倍 · 翻2张=×1.8倍 · 翻3张=×2.9倍 · 翻4张=×4.3倍 · 翻5张=×6倍！
      </div>
      <table class="zk-guide-table">
        <thead><tr><th>牌型（怎么凑）</th><th>当前基础分×倍数</th><th>打出去能翻什么牌</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showDeckModal() {
    sfx('tap');
    el['modal-title'].textContent = `🗂️ 我的全部卡牌（共 ${state.deck.length} 张 · 本关还能抽 ${state.drawPile.length} 张）`;
    const sorted = state.deck.slice().sort((a, b) => getCardEffective(b).stars - getCardEffective(a).stars);
    el['modal-body'].innerHTML = `
      <div style="font-size:12px;color:#cbd5e1;text-align:center;">
        小窍门：在商店买【删牌卡】删掉低星外国杂牌，每把就都能轻松摸到 5 张同阵营大风牌了！
      </div>
      <div class="zk-deck-grid">
        ${sorted.map((c) => renderHeroCardHTML(c, {})).join('')}
      </div>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showRunEndModal(won) {
    const st = STAGES[state.stageIdx];
    el['modal-title'].textContent = won ? '🏆 恭喜通关全部 9 关！' : `💔 差一点过关（停在 ${st.code}）`;
    el['modal-body'].innerHTML = `
      <div style="text-align:center;padding:16px 8px;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <div style="font-size:15px;color:#fef08a;font-weight:800;">
          ${won
            ? '太强了！你把 9 关全部对手的反扣牌都掀翻了！'
            : `本关拿了 ${state.score.toLocaleString()} 分（目标 ${st.target.toLocaleString()} 分）。记住窍门：遇到厚铁牌先用【对子】砸翘边，下一把再凑【同阵营】扇风一次全吹翻！`
          }
        </div>
        <button type="button" class="zk-btn zk-btn-slap" id="btn-restart-run">再来一局</button>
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
      if (sellBtn) {
        sellArtifact(Number(sellBtn.dataset.sellArt));
      }
    });

    el['cons-slots'].addEventListener('click', (e) => {
      const useBtn = e.target.closest('[data-use-cons]');
      if (useBtn) {
        useConsumable(Number(useBtn.dataset.useCons));
      }
    });

    el['btn-slap'].addEventListener('click', triggerQuickSlap);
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

    physics = new global.ZKTablePhysics(el['table-canvas'], {
      onReleaseShot: (aim) => handleExecuteShot(aim),
      onHunterSlap: (target) => onHunterSlapCard(target),
      onNeedSelectHint: () => {
        sfx('clack');
        el['step-log'].textContent = '先从下面选 1~5 张手牌，再来拍桌上的牌！';
      }
    });

    bindUIEvents();
    startNewRun();
  }

  window.addEventListener('DOMContentLoaded', boot);
  global.ZKDemo = { state, startNewRun, startStage };
})(window);
