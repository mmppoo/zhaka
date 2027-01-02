/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 主控循环、4步交互教程、小丑牌算分演出与万界卡铺 (demo-app.js)
 */
(function (global) {
  'use strict';

  const {
    NATIONS,
    ROLES,
    FORMATIONS,
    HERO_CATALOG,
    ARTIFACT_POOL,
    CONSUMABLE_POOL,
    STAGES,
    calcFlipMultiplier,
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
    sortMode: 'nation', // 'nation' | 'stars'
    busy: false,

    // 10秒猎人时刻状态
    hunterActive: false,
    hunterSecLeft: 0,
    hunterTimer: null,
    hunterFlips: 0,

    // 第 1 关牌桌内 4 步交互教程状态
    tutorialEnabled: true,
    tutorialStep: 1, // 1:选双将劈扣 -> 2:拍卡破厚卡 -> 3:选异国卡换牌 -> 4:凑举国狂风带废卡清台破封 -> 0:完成

    // 万界卡铺状态
    rerollCost: 2,
    shopSingles: [],
    shopPacks: [],
    cullBoughtThisShop: false,

    // 拆包舞台状态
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
      'btn-slap', 'btn-discard', 'btn-clear', 'btn-sort', 'btn-guide', 'btn-deck',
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
    // 开局赠送 1 卷《八阵借风图》，让玩家第 1 关随时体验捏碎秘卷升级战阵！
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
    state.selectedUids.clear(); // 铁律：每关开局严格 0 张勾选！
    state.discardPile = [];
    state.busy = false;
    stopHunterMode();

    // 若是第 1 关且开启新手教程，精心编排前 12 张牌序，确保玩家 100% 流畅体验【劈扣破厚卡 -> 换牌凑狂风 -> 村夫破封诸葛亮】！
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
    el['step-log'].textContent = '点选下方 1~5 张人物结阵 · 掀翻敌卡才可爆分！';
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

    // 1. 盲注与对手面板
    el['stage-badge'].textContent = `${st.code} ${st.isBoss ? '首领盲注' : `第${st.ante}赛段`}`;
    el['stage-badge'].className = `zk-stage-badge ${st.isBoss ? 'is-boss' : ''}`;
    el['stage-title'].textContent = st.name;
    const pct = Math.min(100, Math.round((state.score / st.target) * 100));
    el['progress-fill'].style.width = `${pct}%`;
    el['progress-text'].textContent = `${state.score.toLocaleString()} / ${st.target.toLocaleString()} 分`;
    el['rival-avatar'].src = st.rivalAvatar;

    if (st.bossRuleDesc) {
      el['boss-banner'].hidden = false;
      el['boss-banner'].textContent = st.bossRuleDesc;
    } else {
      el['boss-banner'].hidden = true;
    }

    // 2. 顶栏法宝特等席 (0/5)
    el['artifact-count'].textContent = `${state.artifacts.length}/${MAX_ARTIFACTS}`;
    const artCells = [];
    for (let i = 0; i < MAX_ARTIFACTS; i++) {
      if (state.artifacts[i]) {
        artCells.push(renderArtifactCardHTML(state.artifacts[i], i, state.artifacts.length, state.sacrificedCount, { inSlot: true }));
      } else {
        artCells.push(`<div class="zk-empty-slot"><span>法宝槽 ${i + 1}</span><small>${i < 2 ? '宜放+底/+倍' : '宜放×乘区'}</small></div>`);
      }
    }
    el['artifact-slots'].innerHTML = artCells.join('');

    // 3. 右上消耗席 (0/2)
    el['cons-count'].textContent = `${state.consumables.length}/${MAX_CONSUMABLES}`;
    const consCells = [];
    for (let i = 0; i < MAX_CONSUMABLES; i++) {
      if (state.consumables[i]) {
        consCells.push(renderConsumableCardHTML(state.consumables[i], i, { inSlot: true }));
      } else {
        consCells.push(`<div class="zk-empty-slot"><span>秘卷槽 ${i + 1}</span><small>阵书/军令/禁卷</small></div>`);
      }
    }
    el['cons-slots'].innerHTML = consCells.join('');

    // 4. 实时战阵识别与算分预览
    const selected = getSelectedCards();
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    if (evalRes) {
      el['form-title'].textContent = `${evalRes.formation.name} Lv.${evalRes.lv}`;
      el['form-sub'].textContent = `【${evalRes.formation.physName}】${evalRes.formation.physDesc}`;
      el['box-chips'].innerHTML = `<small>底劲 Chips</small>${evalRes.fChips}`;
      el['box-mult'].innerHTML = `<small>倍率 Mult</small>${evalRes.fMult}`;
      el['box-flipx'].innerHTML = `<small>连翻乘区</small>待拍翻`;
      physics.setPreviewPhysType(evalRes.physType);
      el['btn-slap'].textContent = `拍卡出击 · ${evalRes.formation.physName}`;
    } else {
      el['form-title'].textContent = '未结阵（请选 1~5 张牌）';
      el['form-sub'].textContent = '对子=重劈破厚卡 · 4连星=旋切破滑膜 · 5同国(羽扇4)=狂风席卷翘卡';
      el['box-chips'].innerHTML = `<small>底劲 Chips</small>0`;
      el['box-mult'].innerHTML = `<small>倍率 Mult</small>0`;
      el['box-flipx'].innerHTML = `<small>连翻乘区</small>×0`;
      physics.setPreviewPhysType(null);
      el['btn-slap'].textContent = '拍卡出击';
    }

    // 5. 战意槽与 10 秒猎人按钮
    const ragePct = Math.min(100, Math.round(state.rage));
    el['rage-fill'].style.width = `${ragePct}%`;
    el['rage-label'].textContent = state.hunterActive ? `⚡猎人 ${state.hunterSecLeft}s!` : `战意 ${ragePct}%`;
    el['btn-hunter'].hidden = !(ragePct >= 100 && !state.hunterActive && !state.busy);

    // 6. 底部 8 张全人物手牌席（精确标注每张选中卡是【参战计分】【观摩破封】还是【未入阵】！）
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

    // 7. 底部资源胶囊与按钮可用态
    el['val-shots'].textContent = `${state.shotsLeft}`;
    el['val-discards'].textContent = `${state.discardsLeft}`;
    el['val-coins'].textContent = `$${state.coins}`;
    el['val-deck-count'].textContent = `牌库 ${state.drawPile.length}/${state.deck.length}`;

    el['btn-slap'].disabled = state.busy || state.hunterActive || selected.length === 0 || state.shotsLeft <= 0;
    el['btn-discard'].disabled = state.busy || state.hunterActive || selected.length === 0 || state.discardsLeft <= 0 || state.drawPile.length === 0;
    el['btn-clear'].disabled = state.busy || selected.length === 0;

    // 8. 教程横幅同步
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
        el['tut-step'].textContent = '教学 1/4 · 认准破甲';
        el['tut-msg'].textContent = '桌上有 2 张【0°死平重甲卡】，扇风吹不动！请先点选下方 2 张 1★ 猛将（秦锐士+藤甲盾兵）结成【双将劈扣】！';
        el['btn-tut-assist'].hidden = false;
        el['btn-tut-assist'].textContent = '帮我选对子';
        return;
      }
    }

    if (state.tutorialStep === 2) {
      el['tut-step'].textContent = '教学 2/4 · 劈扣破厚卡';
      el['tut-msg'].textContent = '已结成【双将劈扣】！按住上方牌桌死平重甲卡拖拽松手（或直点橙色【拍卡出击】），把铁板震翘至 22°！';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '立即劈扣破甲';
      return;
    }

    if (state.tutorialStep === 3) {
      el['tut-step'].textContent = '教学 3/4 · 换牌凑同国';
      el['tut-msg'].textContent = '看！死平重甲已被震翘起 22°！现在勾选 2~3 张外域杂兵（西/鬼/梵），点【换牌重摸】摸出大夏主力！';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '帮我换掉杂兵';
      return;
    }

    if (state.tutorialStep === 4) {
      el['tut-step'].textContent = '教学 4/4 · 狂风清台&废卡破封';
      el['tut-msg'].textContent = '高潮时刻！点选 5 张【夏】大夏卡（或4张大夏+灰色《坐木车村夫》随军试炼），一记狂风连掀清台并唤醒诸葛卧龙！';
      el['btn-tut-assist'].hidden = false;
      el['btn-tut-assist'].textContent = '帮我凑大夏狂风';
    }
  }

  // 教程一键辅助按钮（新手懒得点牌也能一键看懂每步效果）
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
      // 优先选中 4 张大夏主力 + 《坐木车村夫》，一拍借东风清台并当场觉醒诸葛亮 + 触发赵云诸葛【宿命合击】！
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

  // 点击手牌选/取消（最多选 5 张）
  function toggleCardSelection(uid) {
    if (state.busy || state.hunterActive) return;
    const card = state.hand.find((c) => c.uid === uid);
    if (!card) return;

    if (state.selectedUids.has(uid)) {
      state.selectedUids.delete(uid);
      sfx('tap');
    } else {
      if (state.selectedUids.size >= 5) {
        el['step-log'].textContent = '单拍最多出战 5 张人物卡！';
        sfx('clack');
        return;
      }
      state.selectedUids.add(uid);
      sfx('choose');
    }

    const eff = getCardEffective(card);
    const nat = NATIONS[eff.nation] || NATIONS.none;
    const role = ROLES[eff.role] || ROLES.vanguard;
    el['inspect-line'].innerHTML = `<span><strong>${eff.displayName}</strong> [${nat.name} · ${eff.stars}★ · ${role.name}]：${card.lore || ''}</span>`;
    renderAll();
  }

  // 换牌重摸（限 3 次，打进弃牌堆不洗回）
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
    el['step-log'].textContent = `已换 ${drawCnt} 张新牌（本关剩余换牌 ${state.discardsLeft} 次）`;
    renderAll();
  }

  // 快捷按钮拍卡出击
  function triggerQuickSlap() {
    if (state.busy || state.hunterActive) return;
    const selected = getSelectedCards();
    if (!selected.length || state.shotsLeft <= 0) return;
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    const aim = physics.findOptimalAimPoint(evalRes.physType);
    handleExecuteShot(aim);
  }

  // 核心出牌拍击 -> 2.5D物理破防翻转 -> 废卡破封判定 -> 《小丑牌》逐卡弹跳算分！
  async function handleExecuteShot({ aimX, aimY, sweetSpot }) {
    if (state.busy || state.hunterActive) return;
    const selected = getSelectedCards();
    if (!selected.length || state.shotsLeft <= 0) return;

    state.busy = true;
    const st = STAGES[state.stageIdx];
    const evalRes = evaluateHandSelection(selected, state.formationLevels, state.artifacts);
    renderAll();

    // 1. 执行中央牌桌 2.5D 物理碰撞与翻转动画
    const physRes = await physics.executeShot({
      evalRes,
      artifacts: state.artifacts,
      sweetSpot,
      hasAwakenedZhuge: hasAwakenedZhuge(),
      aimX,
      aimY
    });

    // 对手实时情绪气泡反应
    if (physRes.priedCount > 0 && physRes.flippedCount <= 1) {
      el['rival-quote'].textContent = st.quoteArmorBreak;
    }

    // 2. 华夏蒙尘废卡实战试炼进度累积（随军出战加破防张数，留手观摩本拍有破甲/连翻则感悟+1！）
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

    // 若有废卡当场破封，立即上演真名觉醒金光仪式，并重算当前出战面板！
    for (const awkCard of newlyAwakened) {
      await showAwakenCeremony(awkCard);
    }

    const finalEval = evaluateHandSelection(selected, state.formationLevels, state.artifacts);

    // 3. 计算并逐拍播放《小丑牌》式算分碰撞动画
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

    // 4. 积攒战意槽（破甲每张 +24，掀翻每张 +12，风火轮 +30%）
    const hasWheel = state.artifacts.some((a) => a.id === 'a_wheel');
    const rageGain = (physRes.priedCount * 24 + physRes.flippedCount * 12) * (hasWheel ? 1.3 : 1.0);
    state.rage = Math.min(100, state.rage + rageGain);

    // 5. 狂暴琉璃碎裂判定（高倍高风险）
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
      el['step-log'].textContent = `💥【狂暴琉璃碎裂】${brokenGlassNames.join('、')} 化作星屑（湿婆鼓成长+1）！`;
      await sleep(450);
    }

    // 6. 消耗已打出卡牌进弃牌堆，并从抽牌堆补满 8 张手牌（绝不洗回！）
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

    // 教程步骤推进
    if (state.stageIdx === 0 && state.tutorialStep === 2) {
      state.tutorialStep = 3;
    } else if (state.stageIdx === 0 && state.tutorialStep === 4) {
      state.tutorialStep = 0;
    }

    // 7. 检查是否已过关！
    if (state.score >= st.target) {
      el['rival-quote'].textContent = st.quoteDefeat;
      renderAll();
      await sleep(520);
      onStageVictory();
      return;
    }

    // 若桌面敌卡被全部掀光但分数还没够，立即刷新下一波敌阵并奖励 +28 战意！
    if (physRes.allCleared) {
      el['step-log'].textContent = '★ 清台刷新敌阵！战意暴涨 +28%！';
      state.rage = Math.min(100, state.rage + 28);
      physics.setBoard(st.enemies);
    } else if (st.bossRule === 'wind_flatten' && Math.random() < 0.65) {
      physics.bossFlattenOne();
    }

    state.busy = false;
    renderAll();

    // 若拍数耗尽且战意满了，给玩家最后一次开【10秒猎人狂拍】逆天改命的机会！
    if (state.shotsLeft <= 0 || state.hand.length === 0) {
      if (state.rage >= 100) {
        el['step-log'].textContent = '⚡ 绝境满战意！快点击右侧【10秒猎人狂拍】逆转胜局！';
      } else {
        await sleep(420);
        showRunEndModal(false);
      }
    }
  }

  async function playScoringTimeline(timeline) {
    if (timeline.totalScore === 0) {
      el['box-flipx'].innerHTML = `<small>连翻乘区</small>×0`;
      el['step-log'].textContent = timeline.steps[0].label;
      sfx('clack');
      await sleep(420);
      return;
    }

    let stepIdx = 0;
    for (const step of timeline.steps) {
      el['step-log'].textContent = step.label;
      el['box-chips'].innerHTML = `<small>底劲 Chips</small>${Math.round(step.chips)}`;
      el['box-mult'].innerHTML = `<small>倍率 Mult</small>${Number((step.mult * step.xMult).toFixed(1))}`;
      if (step.flipMult) {
        el['box-flipx'].innerHTML = `<small>连翻乘区</small>×${step.flipMult}`;
      }

      // 对应实体卡牌弹跳发光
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

    el['step-log'].textContent = `🔥 本拍轰出 +${timeline.totalScore.toLocaleString()} 分！`;
    sfx('bankPot');
    await sleep(260);
  }

  // 华夏蒙尘废卡当场真名破封仪式
  function showAwakenCeremony(card) {
    return new Promise((resolve) => {
      sfx('trueNameAwaken');
      el['awaken-title'].textContent = `✦ 华夏真名破封 · ${card.trueName} ✦`;
      el['awaken-desc'].textContent = `外域神使弃如敝履的《${card.name}》泥封碎裂，化作 ${card.trueStars}★ 真神名将（+${card.trueChips}底劲 +${card.trueMult}倍率）！`;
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

  /* ==================== 10秒猎人狂拍逆转系统 ==================== */
  function startHunterMode() {
    if (state.rage < 100 || state.hunterActive) return;
    state.rage = 0;
    state.hunterActive = true;
    state.hunterSecLeft = 10;
    state.hunterFlips = 0;
    physics.setHunterMode(true);
    sfx('hunterStart');
    el['step-log'].textContent = '⚡【10秒猎人时刻】狂点牌桌上的敌卡！不扣拍数强行掀翻清台！';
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
      // 若全桌面掀光了，直接提前结算猎人大爆发！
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
      // 取当前手牌最强 5 张自动按最高战阵结算一次猎人追击伤害！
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
      el['step-log'].textContent = `⚡ 猎人狂拍连掀 ${state.hunterFlips} 张！逆转追击 +${burst.toLocaleString()} 分！`;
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

  /* ==================== 顶栏法宝调序/典当 & 消耗秘卷捏碎施展 ==================== */
  function shiftArtifact(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= state.artifacts.length) return;
    const tmp = state.artifacts[idx];
    state.artifacts[idx] = state.artifacts[targetIdx];
    state.artifacts[targetIdx] = tmp;
    sfx('tap');
    el['step-log'].textContent = '已调整法宝触发顺序（记住：左加 +底/+倍 ➔ 右乘 ×独立乘区！）';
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

    // 1) 阵书秘笈（星球牌）：直接升级战阵等级！
    if (item.cat === 'book') {
      const fk = item.targetForm;
      state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
      state.consumables.splice(idx, 1);
      sfx('scrollLevelUp');
      const f = FORMATIONS[fk];
      el['step-log'].textContent = `📜 研读${item.name}！【${f.name}】升至 Lv.${state.formationLevels[fk]}！`;
      renderAll();
      return;
    }

    // 2) 需要勾选目标手牌的军令修行符与洪荒禁卷
    const selected = getSelectedCards();
    if (selected.length < (item.needSelect || 1) || selected.length > (item.maxSelect || 1)) {
      sfx('clack');
      el['step-log'].textContent = `⚠️ 施展【${item.name}】前，请先在下方手牌勾选 ${item.needSelect === item.maxSelect ? item.needSelect : `${item.needSelect}~${item.maxSelect}`} 张目标卡！`;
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
      el['step-log'].textContent = `✂️ 已永久裁撤 ${selected.length} 张杂兵！牌库精简至 ${state.deck.length} 张！`;
    } else if (item.action === 'toHuaxia') {
      selected.forEach((c) => {
        c.overrideNation = 'huaxia';
        const d = state.deck.find((x) => x.uid === c.uid);
        if (d) d.overrideNation = 'huaxia';
      });
      state.selectedUids.clear();
      el['step-log'].textContent = `🚩 已将 ${selected.length} 名神将归化【大夏历史】阵营！`;
    } else if (item.action === 'copper') {
      selected[0].copper = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.copper = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `🛡️【${getCardEffective(selected[0]).displayName}】披挂督战铜皮（留手自动 ×1.30）！`;
    } else if (item.action === 'glass') {
      selected[0].glass = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.glass = true;
      state.selectedUids.clear();
      el['step-log'].textContent = `💎【${getCardEffective(selected[0]).displayName}】铭刻狂暴琉璃（参战 ×1.45）！`;
    } else if (item.action === 'redSeal') {
      selected[0].sealRed = true;
      const d = state.deck.find((x) => x.uid === selected[0].uid);
      if (d) d.sealRed = true;
      state.coins = Math.max(0, state.coins - 2);
      state.selectedUids.clear();
      el['step-log'].textContent = `🔴 禁卷成！【${getCardEffective(selected[0]).displayName}】盖上双响朱砂火漆印（参战连发2次）！`;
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
      el['step-log'].textContent = `⚡ 斩神夺格！【${getCardEffective(host).displayName}】吞噬了 ${ve.displayName} 的全部神力！`;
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
      el['step-log'].textContent = `🌌 封神榜震动！6★洪荒至圣【${saintCard.name}】降临手牌！`;
    }

    state.consumables.splice(idx, 1);
    sfx('stamp');
    sortHandInPlace();
    renderAll();
  }

  /* ==================== 赛后结算与全卡牌【万界卡铺】 ==================== */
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
      `攻克【${st.name}】！赏金 +$${st.reward} · 余拍奖 +$${shotBonus} · 存款利息 +$${interest}（共入账 +$${totalGain}）`;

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
        name: '万国神将盲盒包',
        desc: '撕包翻开 3 张各国 3★~5★ 名将/主神，任选 1 张入队（含附魔闪卡概率！）',
        price: 4,
        img: '../assets/pack-v6-destiny.webp',
        packType: 'hero',
        sold: false
      },
      state.stageIdx >= 2
        ? {
            id: 'pack_spectral',
            name: '洪荒禁卷幻灵匣',
            desc: '【高风险逆天改命】撕开 3 卷洪荒禁卷/高阶阵书，任选 1 卷当场带走！',
            price: 6,
            img: '../assets/pack-v5-mecha.webp',
            packType: 'spectral',
            isSpectral: true,
            sold: false
          }
        : {
            id: 'pack_scrolls',
            name: '奇门阵书秘笈匣',
            desc: '撕开 3 卷阵书秘笈与军令修行符，任选 1 卷强化战阵或提纯牌库！',
            price: 4,
            img: '../assets/pack-v5-foil.webp',
            packType: 'cons',
            sold: false
          }
    ];
  }

  function renderShop() {
    el['shop-coins'].textContent = `$${state.coins}`;
    el['btn-reroll'].textContent = `刷新货架 ($${state.rerollCost})`;
    el['btn-reroll'].disabled = state.coins < state.rerollCost;

    el['shop-singles'].innerHTML = state.shopSingles
      .map((slot, idx) => {
        if (slot.sold) {
          return `<div class="zk-empty-slot" style="width:142px;height:186px;"><span>已购入</span></div>`;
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
              购入 ($${slot.price})
            </button>
          </div>
        `;
      })
      .join('');

    el['shop-packs'].innerHTML = state.shopPacks
      .map((pack, idx) => {
        if (pack.sold) {
          return `<div class="zk-empty-slot" style="width:138px;height:186px;"><span>已拆封</span></div>`;
        }
        const canAfford = state.coins >= pack.price;
        return `
          <div class="zk-foil-pack ${pack.isSpectral ? 'pack-spectral' : ''}" data-buy-pack="${idx}">
            <div class="zk-price-tag">$${pack.price}</div>
            <img class="zk-pack-img" src="${pack.img}" alt="${pack.name}" draggable="false"/>
            <div class="zk-pack-name">${pack.name}</div>
            <div class="zk-pack-desc">${pack.desc}</div>
            <button type="button" class="zk-btn zk-btn-slap" style="padding:4px 10px;font-size:11px;width:100%;" ${!canAfford ? 'disabled' : ''}>
              撕包抽选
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
      alert('顶栏法宝槽已满(5/5)！可先在顶栏悬停旧法宝典当腾出槽位。');
      return;
    }
    if (slot.kind === 'cons' && state.consumables.length >= MAX_CONSUMABLES) {
      // 若是阵书秘笈且槽满，贴心允许直接当场研读升级！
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
      alert('右上秘卷消耗槽已满(2/2)！请下一关施展后再购入。');
      return;
    }

    state.coins -= slot.price;
    slot.sold = true;
    if (slot.kind === 'hero') {
      state.deck.push(slot.data);
    } else if (slot.kind === 'artifact') {
      // 自动帮玩家遵循“左加右乘”习惯插入（+底/+倍放左，×乘倍放右）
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

  /* ==================== 丝绒聚光灯拆卡包特写舞台 ==================== */
  function buyAndOpenPack(idx) {
    const pack = state.shopPacks[idx];
    if (!pack || pack.sold || state.coins < pack.price) return;
    state.coins -= pack.price;
    pack.sold = true;
    renderShop();
    renderAll();

    // 生成包内 3 张候选实体卡
    let options = [];
    if (pack.packType === 'hero') {
      const pool = shuffle(HERO_CATALOG.filter((h) => !h.disguised && !h.specialOnly && h.stars >= 3));
      options = pool.slice(0, 3).map((tpl) => {
        const inst = instantiateHero(tpl.id);
        // 35% 概率自带附魔闪卡惊喜！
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
      el['pack-stage-sub'].textContent = '点击或划过下方金色封口虚线，亲手撕开铝箔包装！';
      el['pack-stage-body'].innerHTML = `
        <div class="zk-tear-box" id="btn-tear-foil">
          <div class="zk-tear-line">✂ 划此撕开铝箔封口 ✂</div>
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
      ? '请从 3 张神箓卡中任选 1 张收入囊中！'
      : '点击玄金星盘卡背逐张翻开（或点下方一键全翻）！';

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
              ? `<button type="button" class="zk-btn zk-btn-slap" style="padding:5px 14px;font-size:11.5px;" data-pick-pack="${i}">选这张入库</button>`
              : `<button type="button" class="zk-btn zk-btn-ghost" data-flip-btn="${i}">翻开此卡</button>`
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
        // 阵书当场研读升级，不占槽位更爽快！
        const fk = opt.data.targetForm;
        state.formationLevels[fk] = (state.formationLevels[fk] || 1) + 1;
        sfx('scrollLevelUp');
      } else if (state.consumables.length < MAX_CONSUMABLES) {
        if (opt.data.id === 'c_talisman_cull') state.cullBoughtThisShop = true;
        state.consumables.push(opt.data);
        sfx('choose');
      } else {
        // 消耗槽已满则替换第 1 槽
        state.consumables[0] = opt.data;
        sfx('choose');
      }
    }

    state.activePack = null;
    el['pack-overlay'].hidden = true;
    renderShop();
    renderAll();
  }

  /* ==================== 战阵速查表 & 牌库全览弹窗 & 终局结算 ==================== */
  function showFormationsGuideModal() {
    sfx('tap');
    el['modal-title'].textContent = '📖 七大战阵 × 2.5D 物理破防速查表';
    const rows = Object.values(FORMATIONS)
      .map((f) => {
        const lv = state.formationLevels[f.id] || 1;
        const ch = f.baseChips + (lv - 1) * f.lvChips;
        const mu = (f.baseMult + (lv - 1) * f.lvMult).toFixed(1);
        return `
          <tr>
            <td><strong style="color:${f.color}">${f.name} Lv.${lv}</strong><br/><small style="color:#94a3b8">${f.rule}</small></td>
            <td><span style="color:#60a5fa;font-weight:800;">${ch} 底</span> × <span style="color:#fb7185;font-weight:800;">${mu} 倍</span></td>
            <td><strong>【${f.physName}】</strong>${f.physDesc}</td>
          </tr>
        `;
      })
      .join('');

    el['modal-body'].innerHTML = `
      <div style="font-size:12.5px;color:#fde047;margin-bottom:8px;">
        ★ 生死铁律：不掀翻敌卡 = 0 分！连翻乘区 Φ(1)=1.0x · Φ(2)=1.8x · Φ(3)=2.9x · Φ(4)=4.3x · Φ(5)=6.0x！
      </div>
      <table class="zk-guide-table">
        <thead><tr><th>战阵与组牌规则</th><th>当前等级数值</th><th>2.5D 物理克制效果</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showDeckModal() {
    sfx('tap');
    el['modal-title'].textContent = `🗂️ 当前全人物牌库总览（共 ${state.deck.length} 张 · 本关抽牌堆余 ${state.drawPile.length} 张）`;
    const sorted = state.deck.slice().sort((a, b) => getCardEffective(b).stars - getCardEffective(a).stars);
    el['modal-body'].innerHTML = `
      <div style="font-size:12px;color:#cbd5e1;text-align:center;">
        提示：通过【精兵裁军令】裁撤异国低星杂兵，可将凑出 5 张大夏【举国狂风】的概率从 18.5% 提纯至 93.4%+！
      </div>
      <div class="zk-deck-grid">
        ${sorted.map((c) => renderHeroCardHTML(c, {})).join('')}
      </div>
    `;
    el['modal-overlay'].hidden = false;
  }

  function showRunEndModal(won) {
    const st = STAGES[state.stageIdx];
    el['modal-title'].textContent = won ? '🏆 万神翻覆 · 大夏神谱重登绝巅！' : `💔 折戟于【${st.code} ${st.name}】`;
    el['modal-body'].innerHTML = `
      <div style="text-align:center;padding:16px 8px;display:flex;flex-direction:column;align-items:center;gap:14px;">
        <div style="font-size:15px;color:#fef08a;font-weight:800;">
          ${won
            ? '恭喜通关全部 3 大赛段 9 场国运神战！你用跨拍物理破防与华夏真神羁绊正面掀翻了众神圣坛！'
            : `本关得分 ${state.score.toLocaleString()} / 目标 ${st.target.toLocaleString()} 分。记住：遇 0°死平重甲先用【双将劈扣】破甲震翘，遇妖膜用【梯队旋切/奇袭】，再起【举国狂风】清台！`
          }
        </div>
        <button type="button" class="zk-btn zk-btn-slap" id="btn-restart-run">开启新一轮牌桌征程</button>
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

  /* ==================== 全局事件绑定 ==================== */
  function bindUIEvents() {
    // 手牌点击与悬停检视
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
      const role = ROLES[eff.role] || ROLES.vanguard;
      el['inspect-line'].innerHTML = `<span><strong>${eff.displayName}</strong> [${nat.name} · ${eff.stars}★ · ${role.name}]：${card.lore || ''}</span>`;
    });

    // 顶栏法宝调序与典当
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

    // 右上秘卷捏碎施展
    el['cons-slots'].addEventListener('click', (e) => {
      const useBtn = e.target.closest('[data-use-cons]');
      if (useBtn) {
        useConsumable(Number(useBtn.dataset.useCons));
      }
    });

    // 底部主控按钮
    el['btn-slap'].addEventListener('click', triggerQuickSlap);
    el['btn-discard'].addEventListener('click', handleDiscard);
    el['btn-clear'].addEventListener('click', () => {
      state.selectedUids.clear();
      sfx('tap');
      renderAll();
    });
    el['btn-sort'].addEventListener('click', () => {
      state.sortMode = state.sortMode === 'nation' ? 'stars' : 'nation';
      el['btn-sort'].textContent = state.sortMode === 'nation' ? '理牌：按神系' : '理牌：按星级';
      sortHandInPlace();
      sfx('tap');
      renderAll();
    });
    el['btn-guide'].addEventListener('click', showFormationsGuideModal);
    el['btn-deck'].addEventListener('click', showDeckModal);
    el['btn-hunter'].addEventListener('click', startHunterMode);

    // 教程辅助与跳过
    el['btn-tut-assist'].addEventListener('click', handleTutorialAssist);
    el['btn-tut-skip'].addEventListener('click', () => {
      state.tutorialEnabled = false;
      state.tutorialStep = 0;
      sfx('tap');
      renderAll();
    });

    // 万界卡铺事件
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

    // 丝绒聚光撕包舞台事件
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
        el['step-log'].textContent = '请先从下方点选 1~5 张人物结成战阵，再拍击桌面敌卡！';
      }
    });

    bindUIEvents();
    startNewRun();
  }

  window.addEventListener('DOMContentLoaded', boot);
  global.ZKDemo = { state, startNewRun, startStage };
})(window);
