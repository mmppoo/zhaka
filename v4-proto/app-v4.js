/* 《这卡我炸定了》v4.0 原型主控 · 串联 2.5D 物理拍卡台、发小日常氛围、拆包搓卡、散卡淘货与亲手擦漆 */
(function () {
  'use strict';

  const Cards = window.V4Cards;
  const Phys = window.V4Physics;
  const Packs = window.V4Packs;
  const SFX = window.V4SFX;

  const $ = (id) => document.getElementById(id);

  // 5 个精心编排的物理手感靶场局（展示纯真小区氛围 + 各种真实物理状态）
  const LEVELS = [
    {
      id: 'l1',
      chip: '1. 翘边灌风',
      kid: '阿满',
      avatarIdx: 0,
      rewardMao: 5,
      intro: '“刚放学！我摆了三张边角微翘的卡，拍在翘边外侧吹进去试试！”',
      winLine: '“我靠！你这掌风怎么直接往缝里钻啊！拿去，五毛归你！”',
      tip: '试着对比：拍在卡正中会压平减伤，拍在亮着金/青箭头的翘边外侧会触发风口暴击！',
      defaultStyle: 'cup',
      puddles: [],
      cards: [
        { cardId: 'n_fish', x: -64, y: -34, angle: -0.18, curls: [4, 20, 3, 2], hp: 42 },
        { cardId: 'n_wind', x: 66, y: -26, angle: 0.22, curls: [2, 3, 5, 22], hp: 44 },
        { cardId: 'r_horse', x: 0, y: 58, angle: 0.06, curls: [20, 3, 2, 4], hp: 52 }
      ]
    },
    {
      id: 'l2',
      chip: '2. 叠卡撬边',
      kid: '石头',
      avatarIdx: 1,
      rewardMao: 5,
      intro: '“我这几张全是贴了两层硬纸板的厚卡，还叠在一起，你平拍根本吹不动！”',
      winLine: '“嘶——先敲翘再灌风？你从哪儿学来的阴招啊！”',
      tip: '完全贴平的厚卡/叠卡先用【扣角撬点】砸边撬出 +24° 翘角，下一拍换【拱掌气拍】暴击收割！',
      defaultStyle: 'knuckle',
      puddles: [],
      cards: [
        { cardId: 'n_bear', x: -58, y: -12, angle: -0.1, stackZ: 0, curls: [1, 1, 1, 1], hp: 96 },
        { cardId: 'r_pig',  x: -44, y: 2,   angle: 0.26, stackZ: 1, curls: [3, 2, 12, 2], hp: 90 },
        { cardId: 'nr_axe', x: 68,  y: 10,  angle: -0.14, stackZ: 0, curls: [1, 1, 1, 1], hp: 135 }
      ]
    },
    {
      id: 'l3',
      chip: '3. 覆膜雨洼',
      kid: '雨桐',
      avatarIdx: 3,
      rewardMao: 8,
      intro: '“刚下过雨，我的卡都套了透明塑料膜，贴地吸得死紧，你平拍试试看？”',
      winLine: '“哎呀全滑进水洼撞一块儿去了！你怎么这么会切风呀！”',
      tip: '覆膜卡平拍减伤极大！换【侧手斜切】破膜推滑撞卡/借井盖外铁沿架空，或派霜电卡触发水洼感电！',
      defaultStyle: 'slice',
      puddles: [
        { x: 0, y: 12, rx: 95, ry: 66, rot: 0.2 }
      ],
      cards: [
        { cardId: 'nr_rain', x: -56, y: 18, angle: 0.12, curls: [1, 2, 1, 1], wet: true, hp: 58 },
        { cardId: 'n_bug',   x: 10,  y: 4,  angle: -0.15, curls: [1, 1, 2, 1], wet: true, hp: 56 },
        { cardId: 'r_flash', x: 74,  y: -12, angle: 0.2, curls: [2, 1, 1, 1], wet: true, hp: 62 },
        { cardId: 'r_horse', x: 4,   y: -86, angle: 0.04, curls: [10, 2, 2, 2], hp: 54 }
      ]
    },
    {
      id: 'l4',
      chip: '4. 飞卡借力',
      kid: '飞仔',
      avatarIdx: 4,
      rewardMao: 10,
      intro: '“卡摆这么散，我看你光靠掌风怎么够得着？敢不敢直接甩重卡砸？”',
      winLine: '“好家伙！自己卡垫在地上还能借力二次弹射，服了服了！”',
      tip: '切换【飞卡砸击】把出战卡甩过去砸撞卡堆并留在场上，下一拍气浪扫过己方留场卡可触发借力二段弹射！',
      defaultStyle: 'throw',
      puddles: [],
      cards: [
        { cardId: 'sr_bull', x: -78, y: -74, angle: 0.28, curls: [4, 6, 3, 2], hp: 118 },
        { cardId: 'r_pig',   x: 78,  y: -62, angle: -0.22, curls: [2, 4, 8, 2], hp: 92 },
        { cardId: 'n_bear',  x: -16, y: 42,  angle: 0.1, curls: [3, 12, 2, 3], hp: 82 },
        { cardId: 'nr_fire', x: 58,  y: 66,  angle: -0.3, curls: [14, 3, 2, 3], hp: 55 }
      ]
    },
    {
      id: 'l5',
      chip: '5. 伪标炸全场',
      kid: '夏燃',
      avatarIdx: 2,
      rewardMao: 15,
      intro: '“听说你在小卖部捡了张一毛钱的破石头？来，敢用它炸我这桌八张大阵吗？”',
      winLine: '“卧槽！！刚才卡面上闪过去的是什么金影？！这绝对不是 N 卡！！”',
      tip: '先去【书包卡册】给「路边野石」亲手擦漆觉醒，再带进这局体验一拍神明显威 + 满屏肉鸽连锁！',
      defaultStyle: 'cup',
      puddles: [
        { x: -46, y: 44, rx: 64, ry: 48, rot: -0.25 }
      ],
      cards: [
        { cardId: 'n_wind',  x: -88, y: -64, angle: -0.2, curls: [2, 18, 4, 2], hp: 45 },
        { cardId: 'nr_fire', x: 0,   y: -76, angle: 0.08, curls: [4, 4, 18, 4], hp: 56 },
        { cardId: 'sr_fan',  x: 86,  y: -58, angle: 0.25, curls: [3, 2, 4, 18], hp: 62 },
        { cardId: 'n_bear',  x: -14, y: -4,  angle: -0.1, stackZ: 0, curls: [2, 2, 2, 2], hp: 98 },
        { cardId: 'sr_bull', x: 4,   y: 6,   angle: 0.22, stackZ: 1, curls: [4, 12, 4, 4], hp: 112 },
        { cardId: 'nr_rain', x: -64, y: 48,  angle: 0.14, curls: [2, 2, 2, 2], wet: true, hp: 60 },
        { cardId: 'r_thunder', x: -24, y: 78, angle: -0.15, curls: [14, 2, 2, 2], wet: true, hp: 52 },
        { cardId: 'ur_axe',  x: 78,  y: 52,  angle: -0.28, curls: [16, 4, 4, 2], hp: 138 }
      ]
    }
  ];

  // 应用状态（零花钱以“毛”为单位，35 = 3元5毛）
  const state = {
    tab: 'table',
    moneyMao: 35,
    levelIdx: 0,
    style: 'cup',
    activeSlot: 0,
    shotsUsed: 0,
    wonCurrent: false,
    // 玩家书包收藏：{ cardId, peelStage }
    collection: [
      { cardId: 'r_horse', peelStage: 0 },
      { cardId: 'r_thunder', peelStage: 0 },
      { cardId: 'nr_fire', peelStage: 0 },
      { cardId: 'nr_axe', peelStage: 0 },
      { cardId: 'fake_wukong', peelStage: 0 } // 开局自带一张刚从1毛筐捡到的 N? 路边野石，方便直接体验！
    ],
    // 当前带去井盖的三张出战手牌（指向 collection 索引）
    handIds: ['fake_wukong', 'r_thunder', 'nr_fire'],
    // 散卡筐状态
    binCards: [],
    binSelectedIdx: -1,
    // 当前拆包刚翻出的伪标卡
    lastFoundFakeId: null,
    // 当前正在揭漆的卡
    peelTargetId: null
  };

  let sim = null;
  let packExp = null;
  let peelRitual = null;
  let toastTimer = null;
  let dragAim = null;

  function formatMoney(mao) {
    const yuan = Math.floor(mao / 10);
    const rem = mao % 10;
    if (yuan && rem) return `${yuan}元${rem}毛`;
    if (yuan) return `${yuan}元`;
    return `${rem}毛`;
  }

  function toast(msg, ms = 2200) {
    clearTimeout(toastTimer);
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function getEntry(cardId) {
    return state.collection.find((e) => e.cardId === cardId);
  }

  function addOrUpgradeCard(cardId, peelStage = 0) {
    const exist = getEntry(cardId);
    if (!exist) {
      state.collection.push({ cardId, peelStage });
      return true;
    }
    return false;
  }

  function getActiveStriker() {
    const id = state.handIds[state.activeSlot] || state.handIds[0];
    const entry = getEntry(id) || state.collection[0];
    return {
      cardId: entry.cardId,
      def: Cards.CARD_MAP[entry.cardId],
      peelStage: entry.peelStage
    };
  }

  function updateWalletUI() {
    $('walletPill').textContent = `🪙 零花钱 ${formatMoney(state.moneyMao)}`;
    const unpeeledCount = state.collection.filter((e) => Cards.CARD_MAP[e.cardId]?.isFake && e.peelStage < 3).length;
    const dot = $('fakeBadge');
    dot.textContent = String(unpeeledCount);
    dot.classList.toggle('hidden', unpeeledCount === 0);
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $('view-' + tab).classList.add('active');
    if (tab === 'table') {
      requestAnimationFrame(() => sim && sim.resize());
      renderHand();
    } else if (tab === 'bag') {
      renderBag();
    }
  }

  /* ==================== 井盖拍卡台 ==================== */
  function renderLevelStrip() {
    const wrap = $('levelStrip');
    wrap.innerHTML = LEVELS.map((lv, idx) =>
      `<button type="button" class="lvl-chip ${idx === state.levelIdx ? 'active' : ''}" data-lvl="${idx}">${lv.chip}</button>`
    ).join('');
    wrap.querySelectorAll('.lvl-chip').forEach((btn) => {
      btn.addEventListener('click', () => loadLevel(Number(btn.dataset.lvl)));
    });
  }

  function renderStyleRow() {
    const wrap = $('styleRow');
    const order = ['cup', 'slice', 'knuckle', 'throw'];
    wrap.innerHTML = order.map((k) => {
      const s = Phys.STYLES[k];
      return `<button type="button" class="style-btn ${state.style === k ? 'active' : ''}" data-style="${k}" style="--st-color:${s.color}">
        <strong>${s.name}</strong><small>${s.short}</small>
      </button>`;
    }).join('');
    wrap.querySelectorAll('.style-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.style = btn.dataset.style;
        SFX.clack(false, 0.35);
        renderStyleRow();
        $('aimBanner').textContent = Phys.STYLES[state.style].tip;
      });
    });
  }

  function renderHand() {
    const wrap = $('handCards');
    wrap.innerHTML = '';
    state.handIds.forEach((id, idx) => {
      const entry = getEntry(id) || state.collection[0];
      const def = Cards.CARD_MAP[entry.cardId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hand-slot' + (idx === state.activeSlot ? ' active' : '');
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
    const mat = Cards.MATERIALS[st.def.mat];
    const sch = Cards.SCHOOLS[st.def.school];
    $('handPerk').innerHTML = `<b>${info.title}</b>（${info.grade} · ${mat.name} · ${sch.name}流）<br>${
      st.def.isFake ? st.def.stages[st.peelStage].desc : st.def.perk
    }`;
  }

  function setKidSpeech(text) {
    $('kidBubble').textContent = text;
  }

  function updateStageCounter() {
    const left = sim.cards.filter((c) => !c.flipped && !c.removed && !c.isPlayerRelay).length;
    $('stageGoal').textContent = left > 0 ? `剩 ${left} 张 · 第 ${state.shotsUsed + 1} 拍` : '全盘翻完！';
  }

  function loadLevel(idx) {
    state.levelIdx = idx;
    state.shotsUsed = 0;
    state.wonCurrent = false;
    const lv = LEVELS[idx];
    state.style = lv.defaultStyle || 'cup';
    sim.loadLevel(lv);
    $('winBanner').classList.add('hidden');
    $('kidName').textContent = lv.kid;
    const av = $('kidAvatar');
    const col = lv.avatarIdx % 3;
    const row = Math.floor(lv.avatarIdx / 3);
    av.style.backgroundPosition = `${col * 50}% ${row * 50}%`;
    setKidSpeech(lv.intro);
    $('aimBanner').textContent = lv.tip;
    renderLevelStrip();
    renderStyleRow();
    updateStageCounter();
  }

  function bindTableInput() {
    const cv = $('tableCanvas');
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
        $('aimBanner').textContent = '继续往后拉调整方向与力道，拖回原点松手可取消';
      } else if (pv.impacts.length === 0 && pv.relayHits.length === 0) {
        $('aimBanner').textContent = '这一拍没打到卡，把准星移到卡边再拉！';
      } else {
        const flips = pv.impacts.filter((x) => x.willFlip);
        const totalDmg = pv.impacts.reduce((s, x) => s + x.damage, 0);
        if (flips.length > 0) {
          const top = flips[0];
          $('aimBanner').textContent = `🎯 预计斩翻 ${flips.length} 张（总伤 ${totalDmg}）· ${top.reason}`;
        } else if (pv.relayHits.length > 0) {
          $('aimBanner').textContent = `⚡ 扫过留场垫脚卡！触发二段借力弹射 -${pv.relayHits[0].dmg}`;
        } else {
          const top = pv.impacts[0];
          $('aimBanner').textContent = `总伤 ${totalDmg} · ${top.reason}`;
        }
      }
    });

    const release = () => {
      if (!dragAim) return;
      const aim = { ...dragAim, style: state.style };
      dragAim = null;
      const ev = sim.executeShot(aim, getActiveStriker());
      if (ev) {
        state.shotsUsed++;
        updateStageCounter();
      } else {
        sim.preview = null;
      }
    };
    cv.addEventListener('pointerup', release);
    cv.addEventListener('pointercancel', release);
  }

  function handleShotSettled(stats) {
    const lv = LEVELS[state.levelIdx];
    const left = sim.cards.filter((c) => !c.removed && !c.isPlayerRelay).length;
    updateStageCounter();

    if (left === 0) {
      state.wonCurrent = true;
      state.moneyMao += lv.rewardMao;
      updateWalletUI();
      SFX.awaken();
      setKidSpeech(lv.winLine);
      $('winTitle').textContent = `炸穿了！（共 ${state.shotsUsed} 拍）`;
      $('winSub').textContent = `${lv.kid}服气了，赢到 ${formatMoney(lv.rewardMao)} 零花钱，快去沈婆婆小卖部拆包！`;
      $('winBanner').classList.remove('hidden');
      return;
    }

    // 发小实时鲜活反应嘴炮！
    if (stats.triggeredMyth) {
      setKidSpeech('“等等！！你那张破卡刚才闪出金光了？！这绝对不是普通卡吧！！”');
    } else if (stats.flippedCount >= 2) {
      setKidSpeech(`“卧槽！一拍连翻 ${stats.flippedCount} 张，打了 ${stats.totalDamage} 点伤害，你手劲太邪门了！”`);
    } else if (stats.relayTriggered) {
      setKidSpeech('“还能借自己留在地上的卡二段弹射？！太赖皮了！”');
    } else if (stats.collisions >= 2) {
      setKidSpeech('“哐当哐当打台球呢这是！撞飞一片！”');
    } else if (stats.priedCount > 0) {
      setKidSpeech('“切，没翻过来嘛……咦，我这张卡边怎么被你震翘这么高？！”');
    } else if (stats.flippedCount === 0) {
      setKidSpeech('“哈哈没翻！看看亮箭头的翘起边，或者先敲撬边再灌风！”');
    } else {
      setKidSpeech(`“翻了一张！还剩 ${left} 张，看你下一拍怎么打！”`);
    }
  }

  /* ==================== 沈婆婆小卖部 ==================== */
  function renderShop() {
    const shelf = $('packShelf');
    shelf.innerHTML = Packs.PACK_TYPES.map((p) => `
      <article class="pack-item">
        <div class="pack-thumb" style="background-image:url('../web/assets/${p.art}.webp')"></div>
        <div class="pack-info">
          <h3>${p.name} <span class="pack-tag">${p.tag}</span></h3>
          <p>${p.desc}</p>
          <button type="button" class="primary-btn buy-pack-btn" data-pack="${p.id}">花 ${p.priceText} ${p.id === 'bin1' ? '翻散卡筐' : '买一包拆'}</button>
        </div>
      </article>
    `).join('');

    shelf.querySelectorAll('.buy-pack-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pk = Packs.PACK_TYPES.find((x) => x.id === btn.dataset.pack);
        if (pk.id === 'bin1') {
          openScatterBin();
          return;
        }
        if (state.moneyMao < pk.price) {
          toast('零花钱不够啦！回井盖赢一把或点右上角补试玩币');
          return;
        }
        state.moneyMao -= pk.price;
        updateWalletUI();
        openPackModal(pk);
      });
    });

    // 10 级金字塔色卡
    $('gradePills').innerHTML = Cards.GRADES.map((g) =>
      `<span class="g-pill" style="background:${g.bg};color:${g.text};border-color:${g.rim}">${g.label} ${g.title}</span>`
    ).join('');
  }

  function openPackModal(packType) {
    state.lastFoundFakeId = null;
    $('packModal').classList.remove('hidden');
    $('fakeAlertBanner').classList.add('hidden');
    $('packPeelNowBtn').classList.add('hidden');
    $('packModalTitle').textContent = packType.name;
    requestAnimationFrame(() => {
      packExp.resize();
      packExp.startPack(packType);
    });
  }

  function updatePackModalUI(snap) {
    if (snap.phase === 'tear') {
      $('packModalSub').textContent = '按住虚线向右撕开铝箔封口';
      $('packCardDesc').textContent = '左右搓撕听清脆铝箔声，也可以点下方一键撕开';
      $('packQuickBtn').textContent = '一键撕开';
      $('packQuickBtn').classList.remove('hidden');
      $('fakeAlertBanner').classList.add('hidden');
    } else if (snap.phase === 'rub') {
      const cur = snap.current;
      $('packModalSub').textContent = `第 ${snap.cardIdx + 1} / ${snap.total} 张 · ${snap.revealed ? '已揭晓' : '按住卡面往右下慢搓偷瞄角标！'}`;
      if (snap.pulsedFake && !snap.revealed) {
        $('fakeAlertBanner').classList.remove('hidden');
      }
      if (!snap.revealed) {
        $('packCardDesc').textContent = '像拆真盲盒一样慢慢搓开左上角，先看等级色与反光工艺！';
        $('packQuickBtn').textContent = '直接翻开这张';
        $('packPeelNowBtn').classList.add('hidden');
      } else {
        const def = cur.card;
        const info = Cards.displayInfo(def, cur.peelStage);
        if (def.isFake) {
          state.lastFoundFakeId = def.id;
          $('fakeAlertBanner').classList.remove('hidden');
          $('packCardDesc').innerHTML = `<strong style="color:#ffd86b">【伪标异常！】</strong>${def.fakeHint}`;
          $('packPeelNowBtn').classList.remove('hidden');
        } else {
          $('fakeAlertBanner').classList.add('hidden');
          $('packPeelNowBtn').classList.add('hidden');
          $('packCardDesc').textContent = `【${info.grade} · ${info.title}】${def.flavor}`;
        }
        $('packQuickBtn').textContent = snap.cardIdx + 1 < snap.total ? '搓下一张 »' : '全部收入书包';
      }
    } else if (snap.phase === 'done') {
      $('packModal').classList.add('hidden');
      toast('新卡全部装进书包啦！可在卡册装配上井盖');
    }
  }

  /* ==================== 一毛散卡筐淘货 ==================== */
  function generateBin() {
    const fakes = Cards.CARDS.filter((c) => c.isFake);
    const commons = Cards.CARDS.filter((c) => !c.isFake && ['N', 'R'].includes(c.grade));
    const hiddenFake = fakes[Math.floor(Math.random() * fakes.length)];
    const list = [];
    for (let i = 0; i < 7; i++) {
      const c = commons[i % commons.length];
      list.push({
        card: c,
        weight: (2.8 + Math.random() * 0.9).toFixed(1),
        x: 16 + (i % 4) * 74 + (Math.random() * 18 - 9),
        y: 22 + Math.floor(i / 4) * 124 + (Math.random() * 24 - 12),
        rot: Math.random() * 34 - 17,
        bought: false
      });
    }
    // 把伪标残卡混进纸箱中间某处
    const insertAt = Math.floor(Math.random() * 8);
    list.splice(insertAt, 0, {
      card: hiddenFake,
      weight: (11.4 + Math.random() * 2.2).toFixed(1),
      x: 56 + Math.random() * 170,
      y: 54 + Math.random() * 115,
      rot: Math.random() * 36 - 18,
      bought: false
    });
    state.binCards = list;
    state.binSelectedIdx = -1;
    renderBin();
  }

  function openScatterBin() {
    $('binModal').classList.remove('hidden');
    generateBin();
  }

  function renderBin() {
    const box = $('binBox');
    box.innerHTML = '';
    state.binCards.forEach((item, idx) => {
      if (item.bought) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bin-card' +
        (idx === state.binSelectedIdx ? ' selected' : '') +
        (item.card.isFake ? ' is-fake-glow' : '');
      btn.style.left = `${item.x}px`;
      btn.style.top = `${item.y}px`;
      btn.style.zIndex = String(idx + 1);
      btn.style.transform = `rotate(${item.rot}deg)${idx === state.binSelectedIdx ? ' scale(1.12)' : ''}`;
      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, item.card, { peelStage: 0, showAnomaly: true });
      btn.appendChild(cv);
      btn.addEventListener('click', () => {
        state.binSelectedIdx = idx;
        if (item.card.isFake) {
          SFX.pulseFake();
          SFX.vibrate([20, 50, 30]);
        } else {
          SFX.clack(false, 0.35);
        }
        renderBin();
      });
      box.appendChild(btn);
    });

    const sel = state.binCards[state.binSelectedIdx];
    const buyBtn = $('buyBinCardBtn');
    if (!sel || sel.bought) {
      $('inspectTitle').textContent = '点筐里的旧卡掂一下';
      $('inspectDesc').textContent = '普通纸卡轻飘飘大约 3 克；伪标神卡被误印成 N 废卡，却会重得反常、边缘透出暗金裂纹！';
      buyBtn.disabled = true;
      buyBtn.textContent = '花 1 毛淘走';
    } else if (sel.card.isFake) {
      $('inspectTitle').innerHTML = `💓 ${sel.card.fakeName}（${sel.weight}g · 异常沉重微烫！）`;
      $('inspectDesc').textContent = `主角直觉：${sel.card.fakeHint}`;
      buyBtn.disabled = false;
      buyBtn.textContent = '捡漏！花 1 毛淘走';
    } else {
      $('inspectTitle').textContent = `${sel.card.name}（${sel.weight}g · 普通纸片）`;
      $('inspectDesc').textContent = `平平无奇的 ${sel.card.grade} 级旧卡，手感轻飘飘，没什么异样。`;
      buyBtn.disabled = false;
      buyBtn.textContent = '花 1 毛买下';
    }
  }

  /* ==================== 书包卡册 & 亲手搓拭揭漆 ==================== */
  function renderBag() {
    const grid = $('bagGrid');
    $('bagCount').textContent = `已收 ${state.collection.length} 张 · 绿色边框为当前井盖出战手牌`;
    grid.innerHTML = '';

    // 伪标卡排在最前面方便测试
    const sorted = state.collection.slice().sort((a, b) => {
      const ca = Cards.CARD_MAP[a.cardId];
      const cb = Cards.CARD_MAP[b.cardId];
      if (!!ca.isFake !== !!cb.isFake) return ca.isFake ? -1 : 1;
      return Cards.GRADE_MAP[Cards.displayInfo(cb, b.peelStage).grade].idx -
        Cards.GRADE_MAP[Cards.displayInfo(ca, a.peelStage).grade].idx;
    });

    sorted.forEach((entry) => {
      const def = Cards.CARD_MAP[entry.cardId];
      const equipped = state.handIds.includes(entry.cardId);
      const wrap = document.createElement('div');
      wrap.className = 'bag-card' + (equipped ? ' equipped' : '') + (def.isFake ? ' is-fake' : '');

      const cv = document.createElement('canvas');
      Cards.paintPreview(cv, def, { peelStage: entry.peelStage, showAnomaly: true });
      wrap.appendChild(cv);

      const acts = document.createElement('div');
      acts.className = 'bag-card-actions';

      const eqBtn = document.createElement('button');
      eqBtn.type = 'button';
      eqBtn.className = 'btn-equip' + (equipped ? ' on' : '');
      eqBtn.textContent = equipped ? '已上井盖 ✓' : '装进手牌';
      eqBtn.addEventListener('click', () => {
        if (!equipped) {
          state.handIds[state.activeSlot] = entry.cardId;
          SFX.clack(false, 0.45);
          toast(`已把「${Cards.displayInfo(def, entry.peelStage).title}」装进井盖手牌！`);
          renderBag();
          renderHand();
        } else {
          switchTab('table');
        }
      });
      acts.appendChild(eqBtn);

      if (def.isFake) {
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = 'btn-peel';
        pBtn.textContent = entry.peelStage < 3
          ? `✨ 擦漆破壳 (${entry.peelStage}/3)`
          : '🌟 SSR 真身(重温)';
        pBtn.addEventListener('click', () => openPeelModal(entry.cardId));
        acts.appendChild(pBtn);
      }

      wrap.appendChild(acts);
      grid.appendChild(wrap);
    });
  }

  function openPeelModal(cardId) {
    const entry = getEntry(cardId);
    if (!entry) return;
    const def = Cards.CARD_MAP[cardId];
    state.peelTargetId = cardId;
    const fromSt = entry.peelStage >= 3 ? 0 : entry.peelStage;
    const toSt = Math.min(3, fromSt + 1);

    $('peelModal').classList.remove('hidden');
    $('peelTitle').textContent = `亲手搓拭揭漆 · ${def.stages[fromSt].tag} → ${def.stages[toSt].tag}`;
    $('peelSub').textContent = '用手指在假漆表面来回搓擦，亲手抹掉伪装涂层！';
    $('peelDesc').textContent = `即将揭露：${def.stages[toSt].grade} · ${def.stages[toSt].title}`;
    $('peelBarFill').style.width = '0%';
    $('peelAutoBtn').classList.remove('hidden');
    $('peelNextStageBtn').classList.add('hidden');
    $('peelUseBtn').classList.add('hidden');

    requestAnimationFrame(() => {
      peelRitual.open(def, fromSt, toSt);
    });
  }

  /* ==================== 主循环与初始化 ==================== */
  function startLoop() {
    let last = performance.now();
    function frame(now) {
      const dt = (now - last) / 1000;
      last = now;
      if (state.tab === 'table' && sim) {
        sim.step(dt);
        sim.draw(now);
      }
      if (!$('packModal').classList.contains('hidden') && packExp) {
        packExp.step(dt);
        packExp.draw(now);
      }
      if (!$('peelModal').classList.contains('hidden') && peelRitual) {
        peelRitual.step(dt);
        peelRitual.draw(now);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  async function boot() {
    await Cards.loadImages('../web/assets/');
    SFX.load('../web/assets/');

    sim = new Phys.TableSim($('tableCanvas'), { onShotSettled: handleShotSettled });
    packExp = new Packs.PackExperience($('packCanvas'), {
      onStateChange: updatePackModalUI,
      onCardRevealed: (item) => {
        addOrUpgradeCard(item.card.id, item.peelStage);
        updateWalletUI();
      }
    });
    peelRitual = new Packs.PeelRitual($('peelCanvas'), {
      onProgress: (prog, finished) => {
        $('peelBarFill').style.width = `${Math.round(prog * 100)}%`;
        if (finished && state.peelTargetId) {
          const entry = getEntry(state.peelTargetId);
          const def = Cards.CARD_MAP[state.peelTargetId];
          entry.peelStage = Math.max(entry.peelStage, peelRitual.toStage);
          const st = def.stages[peelRitual.toStage];
          $('peelTitle').textContent = `✦ 破壳成功！${st.grade} · ${st.title} ✦`;
          $('peelSub').textContent = peelRitual.toStage < 3
            ? '假漆已剥落！可立刻带去井盖实拍，或继续体验下一阶擦漆觉醒'
            : '传说级国运真身已彻底觉醒！快带上井盖一掌试威！';
          $('peelDesc').textContent = st.desc;
          $('peelAutoBtn').classList.add('hidden');
          $('peelUseBtn').classList.remove('hidden');
          if (peelRitual.toStage < 3) {
            const nextSt = def.stages[peelRitual.toStage + 1];
            $('peelNextStageBtn').textContent = `继续体验擦漆 → ${nextSt.grade} ${nextSt.tag}`;
            $('peelNextStageBtn').classList.remove('hidden');
          } else {
            $('peelNextStageBtn').classList.add('hidden');
          }
          updateWalletUI();
          renderHand();
          renderBag();
        }
      }
    });

    // 绑定所有按钮事件
    document.querySelectorAll('.mode-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $('sfxBtn').addEventListener('click', () => {
      SFX.setEnabled(!SFX.isEnabled());
      $('sfxBtn').textContent = SFX.isEnabled() ? '🔊 有声' : '🔇 静音';
    });
    $('resetStageBtn').addEventListener('click', () => loadLevel(state.levelIdx));
    $('goBagPickBtn').addEventListener('click', () => switchTab('bag'));
    $('winNextBtn').addEventListener('click', () => loadLevel((state.levelIdx + 1) % LEVELS.length));
    $('winShopBtn').addEventListener('click', () => switchTab('shop'));
    $('refillCoinBtn').addEventListener('click', () => {
      state.moneyMao += 20;
      updateWalletUI();
      SFX.reveal(3);
      toast('补了 2 元试玩零花钱！尽情撕包吧');
    });

    $('closePackBtn').addEventListener('click', () => $('packModal').classList.add('hidden'));
    $('packQuickBtn').addEventListener('click', () => packExp.quickAction());
    $('packPeelNowBtn').addEventListener('click', () => {
      if (state.lastFoundFakeId) {
        $('packModal').classList.add('hidden');
        openPeelModal(state.lastFoundFakeId);
      }
    });

    $('closeBinBtn').addEventListener('click', () => $('binModal').classList.add('hidden'));
    $('shuffleBinBtn').addEventListener('click', () => generateBin());
    $('buyBinCardBtn').addEventListener('click', () => {
      const sel = state.binCards[state.binSelectedIdx];
      if (!sel || sel.bought) return;
      if (state.moneyMao < 1) {
        toast('零花钱连 1 毛都没了！先补点试玩币吧');
        return;
      }
      state.moneyMao -= 1;
      sel.bought = true;
      addOrUpgradeCard(sel.card.id, 0);
      updateWalletUI();
      if (sel.card.isFake) {
        SFX.awaken();
        toast(`捡到大漏！「${sel.card.fakeName}」收入书包，快去亲手擦漆！`, 2800);
        $('binModal').classList.add('hidden');
        openPeelModal(sel.card.id);
      } else {
        SFX.clack(false, 0.5);
        toast(`花 1 毛买下「${sel.card.name}」`);
        state.binSelectedIdx = -1;
        renderBin();
      }
    });

    $('closePeelBtn').addEventListener('click', () => $('peelModal').classList.add('hidden'));
    $('peelAutoBtn').addEventListener('click', () => peelRitual.instantComplete());
    $('peelNextStageBtn').addEventListener('click', () => {
      if (state.peelTargetId) openPeelModal(state.peelTargetId);
    });
    $('peelUseBtn').addEventListener('click', () => {
      if (state.peelTargetId) {
        if (!state.handIds.includes(state.peelTargetId)) {
          state.handIds[0] = state.peelTargetId;
        }
        state.activeSlot = state.handIds.indexOf(state.peelTargetId);
        $('peelModal').classList.add('hidden');
        switchTab('table');
        renderHand();
        toast('已把破壳卡装进首发手牌！快往井盖上拍一掌试试！', 2500);
      }
    });

    window.addEventListener('resize', () => {
      if (sim) sim.resize();
      if (packExp) packExp.resize();
    });

    bindTableInput();
    updateWalletUI();
    renderShop();
    renderHand();
    renderBag();
    loadLevel(0);
    startLoop();
  }

  boot();
})();
