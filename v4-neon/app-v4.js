/* 《这卡我炸定了》v4.0 · 主控（全屏原版质感布局 + 2.5D真物理肉鸽血条 + 满屏小卖部慢搓与揭漆） */
(function () {
  'use strict';

  const VERSION = 'v4.1.0-alpha.1';
  const Cards = window.V4Cards;
  const Phys = window.V4Physics;
  const Packs = window.V4Packs;
  const SFX = window.V4SFX;
  const $ = (id) => document.getElementById(id);

  const LEVELS = [
    {
      id: 'l1', name: '翘边灌风', place: '梧桐巷 · 旧井盖', kid: '阿满', avatarIdx: 0, rewardMao: 5,
      intro: '阿满：「拍在翘起边外侧，把风灌进去试试！」',
      winLine: '阿满服气了，把口袋里的五毛硬币拍在了井盖上。',
      defaultStyle: 'cup', puddles: [],
      cards: [
        { cardId: 'n_fish',  x: -66, y: -34, angle: -0.18, curls: [4, 20, 3, 2], hp: 42 },
        { cardId: 'n_wind',  x: 68,  y: -26, angle: 0.22,  curls: [2, 3, 5, 22], hp: 44 },
        { cardId: 'r_horse', x: 0,   y: 58,  angle: 0.06,  curls: [20, 3, 2, 4], hp: 52 }
      ]
    },
    {
      id: 'l2', name: '叠卡撬边', place: '三号楼 · 树荫下', kid: '石头', avatarIdx: 1, rewardMao: 5,
      intro: '石头：「贴了两层硬纸板还叠一起，先扣角撬翘再吹！」',
      winLine: '石头捂着他的厚纸卡直呼你手劲太邪门。',
      defaultStyle: 'knuckle', puddles: [],
      cards: [
        { cardId: 'n_bear', x: -58, y: -12, angle: -0.1, stackZ: 0, curls: [1, 1, 1, 1], hp: 96 },
        { cardId: 'r_pig',  x: -44, y: 2,   angle: 0.26, stackZ: 1, curls: [3, 2, 12, 2], hp: 90 },
        { cardId: 'nr_axe', x: 68,  y: 10,  angle: -0.14, stackZ: 0, curls: [1, 1, 1, 1], hp: 135 }
      ]
    },
    {
      id: 'l3', name: '覆膜雨洼', place: '小卖部门口 · 雨地', kid: '雨桐', avatarIdx: 3, rewardMao: 8,
      intro: '雨桐：「套了塑料膜吸得死紧，平拍不动，试试斜切！」',
      winLine: '覆膜卡滑进水洼撞成一团，雨桐笑着认输了。',
      defaultStyle: 'slice',
      puddles: [{ x: 0, y: 10, rx: 94, ry: 64, rot: 0.2 }],
      cards: [
        { cardId: 'nr_rain', x: -56, y: 18,  angle: 0.12,  curls: [1, 2, 1, 1], wet: true, hp: 58 },
        { cardId: 'n_bug',   x: 10,  y: 4,   angle: -0.15, curls: [1, 1, 2, 1], wet: true, hp: 56 },
        { cardId: 'r_flash', x: 74,  y: -12, angle: 0.2,   curls: [2, 1, 1, 1], wet: true, hp: 62 },
        { cardId: 'r_horse', x: 4,   y: -86, angle: 0.04,  curls: [10, 2, 2, 2], hp: 54 }
      ]
    },
    {
      id: 'l4', name: '飞卡借力', place: '车棚外 · 空地', kid: '飞仔', avatarIdx: 4, rewardMao: 10,
      intro: '飞仔：「摆这么散，直接甩卡砸散再借留场卡弹射！」',
      winLine: '飞仔围着你留在地上的垫脚卡研究了半天。',
      defaultStyle: 'throw', puddles: [],
      cards: [
        { cardId: 'sr_bull', x: -78, y: -74, angle: 0.28,  curls: [4, 6, 3, 2], hp: 118 },
        { cardId: 'r_pig',   x: 78,  y: -62, angle: -0.22, curls: [2, 4, 8, 2], hp: 92 },
        { cardId: 'n_bear',  x: -16, y: 42,  angle: 0.1,   curls: [3, 12, 2, 3], hp: 82 },
        { cardId: 'nr_fire', x: 58,  y: 66,  angle: -0.3,  curls: [14, 3, 2, 3], hp: 55 }
      ]
    },
    {
      id: 'l5', name: '伪标炸场', place: '篮球场 · 傍晚擂台', kid: '夏燃', avatarIdx: 2, rewardMao: 15,
      intro: '夏燃：「带那张一毛破石头来？擦完漆敢不敢炸我八张阵！」',
      winLine: '刚才从破卡里一闪而过的金影，让全场小孩彻底静了下来。',
      defaultStyle: 'cup',
      puddles: [{ x: -46, y: 44, rx: 64, ry: 48, rot: -0.25 }],
      cards: [
        { cardId: 'n_wind',    x: -88, y: -64, angle: -0.2,  curls: [2, 18, 4, 2], hp: 45 },
        { cardId: 'nr_fire',   x: 0,   y: -76, angle: 0.08,  curls: [4, 4, 18, 4], hp: 56 },
        { cardId: 'sr_fan',    x: 86,  y: -58, angle: 0.25,  curls: [3, 2, 4, 18], hp: 62 },
        { cardId: 'n_bear',    x: -14, y: -4,  angle: -0.1,  stackZ: 0, curls: [2, 2, 2, 2], hp: 98 },
        { cardId: 'sr_bull',   x: 4,   y: 6,   angle: 0.22,  stackZ: 1, curls: [4, 12, 4, 4], hp: 112 },
        { cardId: 'nr_rain',   x: -64, y: 48,  angle: 0.14,  curls: [2, 2, 2, 2], wet: true, hp: 60 },
        { cardId: 'r_thunder', x: -24, y: 78,  angle: -0.15, curls: [14, 2, 2, 2], wet: true, hp: 52 },
        { cardId: 'ur_axe',    x: 78,  y: 52,  angle: -0.28, curls: [16, 4, 4, 2], hp: 138 }
      ]
    }
  ];

  const state = {
    view: 'battle',
    moneyMao: 35,
    levelIdx: 0,
    style: 'cup',
    activeSlot: 0,
    shotsUsed: 0,
    wonCurrent: false,
    packIdx: 0,
    lastFoundFakeId: null,
    collection: [
      { cardId: 'fake_wukong', peelStage: 0 },
      { cardId: 'r_thunder', peelStage: 0 },
      { cardId: 'nr_fire', peelStage: 0 },
      { cardId: 'r_horse', peelStage: 0 },
      { cardId: 'nr_axe', peelStage: 0 }
    ],
    handIds: ['fake_wukong', 'r_thunder', 'nr_fire'],
    binCards: [],
    binSelected: -1
  };

  let sim = null, packExp = null, peelRitual = null, dragAim = null, toastTimer = null;

  function formatMoney(mao) {
    const y = Math.floor(mao / 10), m = mao % 10;
    return y && m ? `${y}元${m}毛` : y ? `${y}元` : `${m}毛`;
  }

  function toast(msg, ms = 2100) {
    clearTimeout(toastTimer);
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function resizeStage() {
    const safe = $('safe');
    const w = safe.clientWidth || 390, h = safe.clientHeight || 844;
    const scale = Math.min(w / 390, h / 660);
    const H = Math.min(920, h / scale);
    const cy = Math.round(H * 0.435 + 12);
    window.V4Size = { scale, H, cy };
    const st = $('stage');
    st.style.setProperty('--unit', scale);
    st.style.setProperty('--H', H + 'px');
    st.style.setProperty('--cy', cy + 'px');
    if (sim) sim.resize();
    if (packExp) packExp.resize();
  }

  const getEntry = (id) => state.collection.find((e) => e.cardId === id);
  function addCard(cardId) {
    if (!getEntry(cardId)) { state.collection.push({ cardId, peelStage: 0 }); return true; }
    return false;
  }
  function getActiveStriker() {
    const id = state.handIds[state.activeSlot] || state.handIds[0];
    const entry = getEntry(id) || state.collection[0];
    return { cardId: entry.cardId, def: Cards.CARD_MAP[entry.cardId], peelStage: entry.peelStage };
  }

  function syncCounters() {
    const moneyStr = formatMoney(state.moneyMao);
    $('walletNum').textContent = moneyStr;
    const canBuy = Math.floor(state.moneyMao / 5);
    $('walletBadge').textContent = canBuy > 0 ? String(canBuy) : '0';
    $('walletBadge').classList.toggle('hidden', canBuy === 0);
    $('shopWallet').textContent = moneyStr;
    const unpeeled = state.collection.filter((e) => Cards.CARD_MAP[e.cardId]?.isFake && e.peelStage < 3).length;
    $('fakeDot').textContent = String(unpeeled);
    $('fakeDot').classList.toggle('hidden', unpeeled === 0);
    $('ownedNum').textContent = String(state.collection.length);
  }

  function switchView(v) {
    state.view = v;
    document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
    $('view-' + v).classList.add('active');
    $('edge').style.backgroundImage = v === 'shop' ? 'var(--kiosk)' : 'var(--board)';
    if (v === 'battle') {
      requestAnimationFrame(() => sim && sim.resize());
      renderHand();
    } else if (v === 'shop') {
      renderShopShelf();
      requestAnimationFrame(() => {
        packExp.resize();
        packExp.showShelfPreview(Packs.PACK_TYPES[state.packIdx]);
      });
    } else if (v === 'album') {
      renderAlbum();
    }
  }

  /* ==================== 井盖拍卡台 ==================== */
  function renderStyleTabs() {
    const order = ['cup', 'slice', 'knuckle', 'throw'];
    $('styleTabs').innerHTML = order.map((k) => {
      const s = Phys.STYLES[k];
      return `<button type="button" class="tab ${state.style === k ? 'active' : ''}" data-style="${k}">
        <i class="gesture g-${k}"></i><b>${s.name}</b><small>${s.short}</small>
      </button>`;
    }).join('');
    $('styleTabs').querySelectorAll('.tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.style = btn.dataset.style;
        SFX.clack(false, 0.35);
        renderStyleTabs();
        $('hintSpan').textContent = Phys.STYLES[state.style].tip;
      });
    });
  }

  function renderHand() {
    const wrap = $('hand');
    wrap.innerHTML = '';
    state.handIds.forEach((id, idx) => {
      const entry = getEntry(id) || state.collection[0];
      const def = Cards.CARD_MAP[entry.cardId];
      const sch = Cards.SCHOOLS[def.school];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hand-card' + (idx === state.activeSlot ? ' chosen' : '');
      btn.style.setProperty('--tone', sch.color);
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage });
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

    const peelBtn = $('quickPeelBtn');
    if (st.def.isFake && st.peelStage < 3) {
      peelBtn.classList.add('ready');
      $('boostText').textContent = '擦漆';
      $('boostSub').textContent = `破壳 ${st.peelStage}/3`;
    } else {
      peelBtn.classList.remove('ready');
      $('boostText').textContent = '拆包';
      $('boostSub').textContent = '去小卖部';
    }
  }

  function updateStageHUD() {
    const left = sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay).length;
    $('remainNum').textContent = String(left);
    $('shotNum').textContent = String(state.shotsUsed + 1);
  }

  function loadLevel(idx) {
    state.levelIdx = idx;
    state.shotsUsed = 0;
    state.wonCurrent = false;
    const lv = LEVELS[idx];
    state.style = lv.defaultStyle || 'cup';
    sim.loadLevel(lv);
    $('kidName').textContent = lv.kid;
    $('stageBadge').textContent = `${lv.name} ▾`;
    $('stagePlace').textContent = lv.place;
    $('kidAvatar').style.backgroundPosition = `${(lv.avatarIdx % 3) * 50}% ${Math.floor(lv.avatarIdx / 3) * 50}%`;
    $('kidBubble').textContent = lv.intro;
    $('hintSpan').textContent = Phys.STYLES[state.style].tip;
    renderStyleTabs();
    updateStageHUD();
  }

  function setGaugeVisible(on) {
    $('hintSpan').classList.toggle('hidden', on);
    $('aimGauge').classList.toggle('hidden', !on);
  }

  function bindTableInput() {
    const cv = $('field');
    cv.addEventListener('pointerdown', (e) => {
      if (sim.simulating || state.wonCurrent) return;
      cv.setPointerCapture(e.pointerId);
      const pt = sim.screenToTable(e.clientX, e.clientY);
      dragAim = { anchor: pt, pull: pt };
      sim.preview = Phys.evaluateShot(sim, { ...dragAim, style: state.style }, getActiveStriker());
    });

    cv.addEventListener('pointermove', (e) => {
      if (!dragAim || sim.simulating) return;
      dragAim.pull = sim.screenToTable(e.clientX, e.clientY);
      const pv = Phys.evaluateShot(sim, { ...dragAim, style: state.style }, getActiveStriker());
      sim.preview = pv;
      if (!pv.valid) {
        setGaugeVisible(false);
        $('hintSpan').textContent = '往后拉蓄力 · 拖回起点可取消';
        return;
      }
      setGaugeVisible(true);
      const pct = Math.round(pv.power * 100);
      $('gaugeFill').style.width = pct + '%';
      $('gaugePin').style.left = `calc(${pct}% - 2px)`;
      $('gaugeLeft').textContent = `${Phys.STYLES[state.style].name} ${pct}%`;

      const flips = pv.impacts.filter((x) => x.willFlip);
      const totalDmg = pv.impacts.reduce((s, x) => s + x.damage, 0);
      if (flips.length > 0) {
        $('gaugeMid').textContent = flips[0].critTag || flips[0].reason;
        $('gaugeRight').textContent = `斩翻 ${flips.length} 张 (-${totalDmg})`;
      } else if (pv.relayHits.length > 0) {
        $('gaugeMid').textContent = '借力弹射';
        $('gaugeRight').textContent = `二段伤害 -${pv.relayHits[0].dmg}`;
      } else if (pv.impacts.length > 0) {
        $('gaugeMid').textContent = pv.impacts[0].reason;
        $('gaugeRight').textContent = `预计 -${totalDmg}`;
      } else {
        $('gaugeMid').textContent = '移至卡边';
        $('gaugeRight').textContent = '未命中';
      }
    });

    const release = () => {
      if (!dragAim) return;
      const aim = { ...dragAim, style: state.style };
      dragAim = null;
      setGaugeVisible(false);
      const ev = sim.executeShot(aim, getActiveStriker());
      if (ev) { state.shotsUsed++; updateStageHUD(); }
      else sim.preview = null;
    };
    cv.addEventListener('pointerup', release);
    cv.addEventListener('pointercancel', release);
  }

  function handleShotSettled(stats) {
    const lv = LEVELS[state.levelIdx];
    const left = sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay).length;
    updateStageHUD();

    if (left === 0) {
      state.wonCurrent = true;
      state.moneyMao += lv.rewardMao;
      syncCounters();
      SFX.awaken();
      openWinOverlay(lv);
      return;
    }

    if (stats.triggeredMyth) $('kidBubble').textContent = `${lv.kid}：「刚才那道金影是什么？！这绝不是普通 N 卡！」`;
    else if (stats.flippedCount >= 2) $('kidBubble').textContent = `${lv.kid}：「一拍连翻 ${stats.flippedCount} 张，你手劲太邪门了！」`;
    else if (stats.relayTriggered) $('kidBubble').textContent = `${lv.kid}：「还能借自己垫在地上的卡二段弹射？！」`;
    else if (stats.priedCount > 0) $('kidBubble').textContent = `${lv.kid}：「咦，我的厚卡怎么被你震翘这么高？」`;
    else if (stats.flippedCount === 0) $('kidBubble').textContent = `${lv.kid}：「没翻！瞄准翘起边外侧，或者先扣角撬边！」`;
    else $('kidBubble').textContent = `${lv.kid}：「翻了一张，还剩 ${left} 张！」`;
  }

  /* ==================== 沈婆婆小卖部 ==================== */
  function renderShopShelf() {
    const pk = Packs.PACK_TYPES[state.packIdx];
    $('packSeriesSub').textContent = pk.sub;
    $('packTitleH1').textContent = pk.name;
    $('packEventText').textContent = pk.note;
    $('packActionBtn').textContent = `花 ${pk.priceText} 拆一包`;
    $('packActionBtn').classList.remove('hidden');
    $('packPeelShortcut').classList.add('hidden');
    $('fakePulseTag').classList.add('hidden');
  }

  function buyAndTearCurrentPack() {
    const pk = Packs.PACK_TYPES[state.packIdx];
    if (state.moneyMao < pk.price) {
      toast('零花钱不够，点上方补试玩币或回井盖赢一把');
      return;
    }
    state.moneyMao -= pk.price;
    syncCounters();
    state.lastFoundFakeId = null;
    packExp.startPack(pk);
  }

  function onPackStateChange(snap) {
    if (snap.phase === 'preview') {
      renderShopShelf();
    } else if (snap.phase === 'tear') {
      $('packEventText').textContent = '沿锯齿虚线向右撕开封口';
      $('packActionBtn').textContent = '直接撕开';
      $('packPeelShortcut').classList.add('hidden');
      $('fakePulseTag').classList.add('hidden');
    } else if (snap.phase === 'rub') {
      const cur = snap.current;
      if (snap.pulsedFake && !snap.revealed) $('fakePulseTag').classList.remove('hidden');
      if (!snap.revealed) {
        $('packEventText').textContent = `第 ${snap.cardIdx + 1} / ${snap.total} 张 · 按住卡面向右下慢搓角标`;
        $('packActionBtn').textContent = '直接揭晓';
        $('packPeelShortcut').classList.add('hidden');
      } else {
        const def = cur.card;
        const info = Cards.displayInfo(def, cur.peelStage);
        if (def.isFake) {
          state.lastFoundFakeId = def.id;
          $('fakePulseTag').classList.remove('hidden');
          $('packEventText').textContent = `异样残卡「${def.fakeName}」· ${def.fakeHint}`;
          $('packPeelShortcut').classList.remove('hidden');
        } else {
          $('fakePulseTag').classList.add('hidden');
          $('packPeelShortcut').classList.add('hidden');
          $('packEventText').textContent = `${info.grade} · ${info.title} · ${def.flavor}`;
        }
        $('packActionBtn').textContent = snap.cardIdx + 1 < snap.total ? '下一张' : '全部收进书包';
      }
    }
  }

  /* ==================== 书包卡册 ==================== */
  function renderAlbum() {
    const grid = $('albumGrid');
    grid.innerHTML = '';
    const sorted = state.collection.slice().sort((a, b) => {
      const ca = Cards.CARD_MAP[a.cardId], cb = Cards.CARD_MAP[b.cardId];
      if (!!ca.isFake !== !!cb.isFake) return ca.isFake ? -1 : 1;
      return Cards.GRADE_MAP[Cards.displayInfo(cb, b.peelStage).grade].idx - Cards.GRADE_MAP[Cards.displayInfo(ca, a.peelStage).grade].idx;
    });

    sorted.forEach((entry) => {
      const def = Cards.CARD_MAP[entry.cardId];
      const equipped = state.handIds.includes(entry.cardId);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'album-card';
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage, showAnomaly: true });
      btn.appendChild(cv);
      if (def.isFake && entry.peelStage < 3) {
        const tag = document.createElement('em');
        tag.className = 'fake-tag';
        tag.textContent = '异样';
        btn.appendChild(tag);
      } else if (equipped) {
        const tag = document.createElement('em');
        tag.textContent = '首发';
        btn.appendChild(tag);
      }
      btn.addEventListener('click', () => openCardDetail(entry.cardId));
      grid.appendChild(btn);
    });

    const crew = $('tinyCrew');
    crew.innerHTML = '';
    state.handIds.forEach((id) => {
      const entry = getEntry(id) || state.collection[0];
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, Cards.CARD_MAP[entry.cardId], { peelStage: entry.peelStage });
      crew.appendChild(cv);
    });
  }

  /* ==================== 原版风格弹层：切关 / 胜利 / 卡详 / 散卡筐 / 擦漆 ==================== */
  function closeOverlay() {
    $('overlay').innerHTML = '';
    peelRitual = null;
  }

  function openStagePicker() {
    const rows = LEVELS.map((lv, idx) => `
      <button type="button" class="stage-row ${idx === state.levelIdx ? 'chosen' : ''}" data-pick="${idx}">
        <i class="portrait" style="background-position:${(lv.avatarIdx % 3) * 50}% ${Math.floor(lv.avatarIdx / 3) * 50}%"></i>
        <span><b>${idx + 1}. ${lv.kid} · ${lv.name}</b><small>${lv.place} · 赢局赏 ${formatMoney(lv.rewardMao)}</small></span>
        <svg><use href="#next"></use></svg>
      </button>
    `).join('');
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>梧桐小区 · 切磋</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="stage-list">${rows}</div>
      <p style="text-align:center;font-size:11.5px;color:#93a4b8;margin-top:10px">独立分支 neon-v4.1 · ${VERSION}</p>
    </section></div>`;
    $('ovClose').addEventListener('click', closeOverlay);
    $('overlay').querySelectorAll('[data-pick]').forEach((b) => {
      b.addEventListener('click', () => { closeOverlay(); loadLevel(Number(b.dataset.pick)); });
    });
  }

  function openWinOverlay(lv) {
    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>炸穿了！</h1>
      <p class="card-desc">${lv.winLine}</p>
      <div class="card-callout">共出 <b>${state.shotsUsed}</b> 拍 · 赢得 <b>${formatMoney(lv.rewardMao)}</b> 零花钱，可去沈婆婆小卖部撕包搓卡。</div>
      <button type="button" class="simple-btn sun wide" id="winNext">迎战下一位发小</button>
      <button type="button" class="simple-btn wide" id="winShop">去小卖部拆包</button>
    </section></div>`;
    $('winNext').addEventListener('click', () => { closeOverlay(); loadLevel((state.levelIdx + 1) % LEVELS.length); });
    $('winShop').addEventListener('click', () => { closeOverlay(); switchView('shop'); });
  }

  function openCardDetail(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    const info = Cards.displayInfo(def, entry.peelStage);
    const gr = info.gradeObj;
    const sch = Cards.SCHOOLS[def.school];
    const mat = Cards.MATERIALS[def.mat];
    const equipped = state.handIds.includes(cardId);

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>${info.title}</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="card-big"><canvas id="detailCanvas"></canvas></div>
      <div class="card-meta-line">
        <em class="badge" style="--g-col:${gr.glow};--g-ink:${gr.ink}">${info.grade}</em>
        <strong class="faction" style="--tone:${sch.color}">${sch.key}</strong>
        <span>${mat.name} · ${info.tag}</span>
      </div>
      <p class="card-desc">${def.isFake ? def.stages[entry.peelStage].desc : def.flavor}</p>
      <div class="card-callout">${def.perk}</div>
      ${def.isFake ? `<button type="button" class="simple-btn sun wide" id="detailPeel">${entry.peelStage < 3 ? `亲手搓拭揭漆（${entry.peelStage}/3）` : '重温 SSR 破壳觉醒'}</button>` : ''}
      <button type="button" class="simple-btn ${def.isFake ? '' : 'sun'} wide" id="detailEquip">${equipped ? '已在井盖首发 · 去实拍' : '换入当前井盖手牌'}</button>
    </section></div>`;

    Cards.paintPreview($('detailCanvas'), def, { peelStage: entry.peelStage, showAnomaly: true });
    $('ovClose').addEventListener('click', closeOverlay);
    $('detailEquip').addEventListener('click', () => {
      if (!equipped) {
        state.handIds[state.activeSlot] = cardId;
        SFX.clack(false, 0.45);
        toast(`已换上「${info.title}」`);
      }
      closeOverlay();
      switchView('battle');
    });
    if (def.isFake) {
      $('detailPeel').addEventListener('click', () => openPeelShowcase(cardId));
    }
  }

  function openScatterBin() {
    const fakes = Cards.CARDS.filter((c) => c.isFake);
    const commons = Cards.CARDS.filter((c) => !c.isFake && ['N', 'R'].includes(c.grade));
    const hiddenFake = fakes[Math.floor(Math.random() * fakes.length)];
    const list = [];
    for (let i = 0; i < 7; i++) {
      list.push({
        card: commons[i % commons.length],
        weight: (2.8 + Math.random() * 0.9).toFixed(1),
        x: 12 + (i % 4) * 72 + (Math.random() * 14 - 7),
        y: 16 + Math.floor(i / 4) * 122 + (Math.random() * 18 - 9),
        rot: Math.random() * 30 - 15,
        bought: false
      });
    }
    list.splice(Math.floor(Math.random() * 8), 0, {
      card: hiddenFake,
      weight: (11.6 + Math.random() * 2.1).toFixed(1),
      x: 54 + Math.random() * 155,
      y: 44 + Math.random() * 108,
      rot: Math.random() * 32 - 16,
      bought: false
    });
    state.binCards = list;
    state.binSelected = -1;
    renderBinOverlay();
  }

  function renderBinOverlay() {
    const sel = state.binCards[state.binSelected];
    const title = !sel ? '点筐里的旧卡掂一掂'
      : sel.card.isFake ? `${sel.card.fakeName} · ${sel.weight}g（沉得反常）`
      : `${sel.card.name} · ${sel.weight}g（普通纸卡）`;
    const desc = !sel ? '普通旧卡轻飘飘约 3 克；混进来的伪标残卡掂着发沉，边缝透出微弱暗金裂纹。'
      : sel.card.isFake ? sel.card.fakeHint : `平平无奇的 ${sel.card.grade} 级旧卡，没有异样。`;

    $('overlay').innerHTML = `<div class="layer"><section class="panel">
      <h1>一毛散卡筐</h1>
      <button type="button" class="dismiss" id="ovClose"><svg><use href="#close"></use></svg></button>
      <div class="bin-tray" id="binTray"></div>
      <div class="bin-note"><b>${title}</b><p>${desc}</p></div>
      <div style="display:flex;gap:10px">
        <button type="button" class="simple-btn sun" style="flex:1" id="binBuy" ${!sel ? 'disabled' : ''}>${sel?.card.isFake ? '1 毛捡漏淘走' : '花 1 毛买下'}</button>
        <button type="button" class="simple-btn" id="binRefresh">换一筐</button>
      </div>
    </section></div>`;

    const tray = $('binTray');
    state.binCards.forEach((item, idx) => {
      if (item.bought) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'bin-item' + (idx === state.binSelected ? ' selected' : '') + (item.card.isFake ? ' is-fake-item' : '');
      b.style.left = item.x + 'px';
      b.style.top = item.y + 'px';
      b.style.zIndex = String(idx + 1);
      b.style.transform = `rotate(${item.rot}deg)${idx === state.binSelected ? ' scale(1.12)' : ''}`;
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, item.card, { peelStage: 0, showAnomaly: true });
      b.appendChild(cv);
      b.addEventListener('click', () => {
        state.binSelected = idx;
        if (item.card.isFake) { SFX.pulseFake(); SFX.vibrate([20, 50, 30]); }
        else SFX.clack(false, 0.35);
        renderBinOverlay();
      });
      tray.appendChild(b);
    });

    $('ovClose').addEventListener('click', closeOverlay);
    $('binRefresh').addEventListener('click', openScatterBin);
    $('binBuy').addEventListener('click', () => {
      if (!sel) return;
      if (state.moneyMao < 1) { toast('零花钱不足 1 毛'); return; }
      state.moneyMao -= 1;
      sel.bought = true;
      addCard(sel.card.id);
      syncCounters();
      if (sel.card.isFake) {
        SFX.awaken();
        openPeelShowcase(sel.card.id);
      } else {
        SFX.clack(false, 0.5);
        state.binSelected = -1;
        renderBinOverlay();
      }
    });
  }

  function openPeelShowcase(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    const fromSt = entry.peelStage >= 3 ? 0 : entry.peelStage;
    const toSt = Math.min(3, fromSt + 1);

    $('overlay').innerHTML = `<div class="showcase">
      <div class="radiant"></div>
      <button type="button" class="dismiss" id="ovClose" style="top:16px;right:16px;z-index:5"><svg><use href="#close"></use></svg></button>
      <div class="peel-top">
        <small id="peelSub">${def.stages[fromSt].tag}  ·  用手指在卡面来回搓拭</small>
        <h1 id="peelHead">抹去假漆涂层</h1>
      </div>
      <div class="peel-host"><canvas id="peelCanvas"></canvas></div>
      <div class="peel-bar"><i id="peelFill"></i></div>
      <p class="peel-msg" id="peelMsg">即将显现：${def.stages[toSt].grade} · ${def.stages[toSt].title}</p>
      <div class="peel-actions">
        <button type="button" class="simple-btn" id="peelQuick">快速擦净</button>
        <button type="button" class="simple-btn sun hidden" id="peelNext">继续破壳</button>
        <button type="button" class="simple-btn hidden" id="peelGoBattle">带上井盖</button>
      </div>
    </div>`;

    peelRitual = new Packs.PeelRitual($('peelCanvas'), {
      onProgress: (prog, finished) => {
        const bar = $('peelFill');
        if (bar) bar.style.width = Math.round(prog * 100) + '%';
        if (finished) {
          entry.peelStage = Math.max(entry.peelStage, toSt);
          const st = def.stages[toSt];
          $('peelHead').textContent = `${st.grade} · ${st.title}`;
          $('peelSub').textContent = st.tag + '  ·  破壳显现';
          $('peelMsg').textContent = st.desc;
          $('peelQuick').classList.add('hidden');
          $('peelGoBattle').classList.remove('hidden');
          if (toSt < 3) {
            const nxt = def.stages[toSt + 1];
            $('peelNext').textContent = `再擦一阶 · ${nxt.grade}`;
            $('peelNext').classList.remove('hidden');
          }
          syncCounters();
          renderHand();
          if (state.view === 'album') renderAlbum();
        }
      }
    });

    requestAnimationFrame(() => peelRitual && peelRitual.open(def, fromSt, toSt));
    $('ovClose').addEventListener('click', closeOverlay);
    $('peelQuick').addEventListener('click', () => peelRitual && peelRitual.instantComplete());
    $('peelNext').addEventListener('click', () => openPeelShowcase(cardId));
    $('peelGoBattle').addEventListener('click', () => {
      if (!state.handIds.includes(cardId)) state.handIds[0] = cardId;
      state.activeSlot = state.handIds.indexOf(cardId);
      closeOverlay();
      switchView('battle');
      toast('破壳卡已装入首发，快往井盖上拍一掌试试！');
    });
  }

  /* ==================== 主循环与启动 ==================== */
  function startLoop() {
    let last = performance.now();
    function tick(now) {
      const dt = (now - last) / 1000;
      last = now;
      if (state.view === 'battle' && sim) { sim.step(dt); sim.draw(now); }
      if (state.view === 'shop' && packExp) { packExp.step(dt); packExp.draw(now); }
      if (peelRitual) { peelRitual.step(dt); peelRitual.draw(now); }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  async function boot() {
    resizeStage();
    await Cards.loadImages('../web/assets/');
    SFX.load('../web/assets/');

    sim = new Phys.TableSim($('field'), { onShotSettled: handleShotSettled });
    packExp = new Packs.PackExperience($('packCanvas'), {
      onStateChange: onPackStateChange,
      onRequestBuy: buyAndTearCurrentPack,
      onCardRevealed: (item) => { addCard(item.card.id); syncCounters(); }
    });

    $('rivalPickerBtn').addEventListener('click', openStagePicker);
    $('openShopBtn').addEventListener('click', () => switchView('shop'));
    $('openBagBtn').addEventListener('click', () => switchView('album'));
    $('resetBtn').addEventListener('click', () => loadLevel(state.levelIdx));
    $('swapBtn').addEventListener('click', () => switchView('album'));
    $('activeCardInfo').addEventListener('click', () => openCardDetail(getActiveStriker().cardId));
    $('quickPeelBtn').addEventListener('click', () => {
      const st = getActiveStriker();
      if (st.def.isFake && st.peelStage < 3) openPeelShowcase(st.cardId);
      else switchView('shop');
    });

    $('shopBackBtn').addEventListener('click', () => switchView('battle'));
    $('openBinBtn').addEventListener('click', openScatterBin);
    $('refillBtn').addEventListener('click', () => {
      state.moneyMao += 20; syncCounters(); SFX.reveal(3); toast('补了 2 元试玩零花钱');
    });
    $('prevPackBtn').addEventListener('click', () => {
      if (packExp.phase !== 'preview') return;
      state.packIdx = (state.packIdx + Packs.PACK_TYPES.length - 1) % Packs.PACK_TYPES.length;
      renderShopShelf(); packExp.showShelfPreview(Packs.PACK_TYPES[state.packIdx]);
    });
    $('nextPackBtn').addEventListener('click', () => {
      if (packExp.phase !== 'preview') return;
      state.packIdx = (state.packIdx + 1) % Packs.PACK_TYPES.length;
      renderShopShelf(); packExp.showShelfPreview(Packs.PACK_TYPES[state.packIdx]);
    });
    $('packActionBtn').addEventListener('click', () => {
      if (packExp.phase === 'preview') buyAndTearCurrentPack();
      else packExp.quickAction();
    });
    $('packPeelShortcut').addEventListener('click', () => {
      if (state.lastFoundFakeId) openPeelShowcase(state.lastFoundFakeId);
    });

    $('albumBackBtn').addEventListener('click', () => switchView('battle'));
    $('albumGoBattleBtn').addEventListener('click', () => switchView('battle'));
    $('albumShopBtn').addEventListener('click', () => switchView('shop'));

    window.addEventListener('resize', resizeStage);
    bindTableInput();
    syncCounters();
    renderHand();
    loadLevel(0);
    startLoop();
  }

  boot();
})();
