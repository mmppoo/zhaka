/**
 * 《这卡我炸定了》v9.0 · 实体卡牌渲染组件 (card-render.js)
 * 包含：
 * 1) 我方手牌人物卡（阵营 + 星级 + 立绘 + 攻击分/倍数/护盾🛡️）
 * 2) 桌面敌方出战角色实体卡（正面高清立绘 + 实体装甲护盾外框 + 红光蓄力破绽光环 + 头顶意图 + 底部血条&盾条 + 斩杀时 3D 180° 物理炸翻卡背！）
 * 3) 顶栏被动装备卡 & 右上一次性道具卡
 */
(function (global) {
  'use strict';

  const { NATIONS, getCardEffective } = global.ZKMath;

  function renderCardBackSVG(stampText = '') {
    return `
      <svg class="zk-card-back-svg" viewBox="0 0 180 252" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="zkBackBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#141e30"/>
            <stop offset="50%" stop-color="#0b111e"/>
            <stop offset="100%" stop-color="#1a1429"/>
          </linearGradient>
          <linearGradient id="zkGoldFoil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fae19c"/>
            <stop offset="45%" stop-color="#d4a23a"/>
            <stop offset="100%" stop-color="#8d6216"/>
          </linearGradient>
          <pattern id="zkLattice" width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M9 0 L18 9 L9 18 L0 9 Z" fill="none" stroke="rgba(238,198,108,0.09)" stroke-width="0.8"/>
          </pattern>
        </defs>
        <rect x="2" y="2" width="176" height="248" rx="14" fill="url(#zkBackBg)" stroke="url(#zkGoldFoil)" stroke-width="3"/>
        <rect x="9" y="9" width="162" height="234" rx="10" fill="url(#zkLattice)" stroke="rgba(248,217,136,0.42)" stroke-width="1.2"/>
        <path d="M16 30 V16 H30 M150 16 H164 V30 M16 222 V236 H30 M150 236 H164 V222" fill="none" stroke="url(#zkGoldFoil)" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="90" cy="126" r="50" fill="rgba(12,18,32,0.86)" stroke="url(#zkGoldFoil)" stroke-width="2"/>
        <polygon points="90,78 102,114 138,126 102,138 90,174 78,138 42,126 78,114" fill="rgba(212,162,58,0.22)" stroke="url(#zkGoldFoil)" stroke-width="1.6"/>
        <circle cx="90" cy="126" r="10" fill="#fae19c"/>
        ${stampText ? `
          <g transform="translate(90, 126) rotate(-14)">
            <rect x="-58" y="-22" width="116" height="44" rx="8" fill="rgba(153, 27, 27, 0.92)" stroke="#fde047" stroke-width="2.5"/>
            <text x="0" y="7" text-anchor="middle" fill="#fef08a" font-size="20" font-weight="900" font-family="'PingFang SC',sans-serif">${stampText}</text>
          </g>
        ` : ''}
      </svg>
    `;
  }

  function renderStarsHTML(stars, isHonghuang) {
    if (!stars || stars <= 0) return `<span class="zk-stars">？星</span>`;
    const cls = isHonghuang ? 'zk-stars honghuang' : 'zk-stars';
    if (stars <= 4) return `<span class="${cls}">${'★'.repeat(stars)}</span>`;
    return `<span class="${cls} high">${stars}星</span>`;
  }

  /**
   * 我方手牌人物实体卡
   */
  function renderHeroCardHTML(card, opts = {}) {
    const eff = getCardEffective(card);
    const nat = NATIONS[eff.nation] || NATIONS.none;

    const classes = ['zk-hero-card', `nat-${eff.nation}`];
    if (opts.selected) classes.push('is-selected');
    if (eff.isDisguised) classes.push('is-disguised');
    if (card.awakened) classes.push('is-awakened');
    if (eff.isHonghuang) classes.push('is-honghuang');
    if (eff.copper) classes.push('mod-copper');
    if (eff.glass) classes.push('mod-glass');
    if (opts.scoringState === 'unscored') classes.push('is-unscored');
    if (opts.scoringState === 'scoring') classes.push('is-scoring-ready');

    let statusRibbon = '';
    if (opts.scoringState === 'scoring') {
      statusRibbon = `<div class="zk-score-flag flag-scoring">✓ 出战计分</div>`;
    } else if (opts.scoringState === 'trial') {
      statusRibbon = `<div class="zk-score-flag flag-trial">★ 随军觉醒</div>`;
    } else if (opts.scoringState === 'unscored') {
      statusRibbon = `<div class="zk-score-flag flag-unscored">没凑上·不计分</div>`;
    }

    const modBadges = [];
    if (eff.copper) modBadges.push(`<span class="zk-mod-pill copper">留手×1.3</span>`);
    if (eff.glass) modBadges.push(`<span class="zk-mod-pill glass">×1.45倍</span>`);
    if (eff.isHonghuang) modBadges.push(`<span class="zk-mod-pill saint">圣威×1.4</span>`);
    if (eff.cpLabel && !eff.isDisguised) modBadges.push(`<span class="zk-mod-pill cp">${eff.cpLabel}</span>`);

    const sealHTML = eff.sealRed
      ? `<div class="zk-wax-seal" title="每次打出连续结算 2 次！"><span>×2次</span></div>`
      : '';

    const guardCorner = eff.guard > 0 && !eff.isDisguised
      ? `<span class="zk-guard-mini" title="打出时自动给你加 +${eff.guard} 护盾">🛡️+${eff.guard}</span>`
      : '';

    const trialBarHTML = eff.isDisguised
      ? `<div class="zk-trial-strip">
           <span class="zk-trial-txt">觉醒进度 ${card.trialProgress || 0}/${card.trialNeed}</span>
           <div class="zk-trial-track"><i style="width:${Math.min(100, Math.round(((card.trialProgress || 0) / card.trialNeed) * 100))}%"></i></div>
         </div>`
      : '';

    const priceTag = opts.showPrice
      ? `<div class="zk-price-tag">${opts.price || card.shopCost || 5}币</div>`
      : '';

    return `
      <div class="${classes.join(' ')}" data-uid="${card.uid}" data-id="${card.id}" style="--nat-color:${nat.color}; --nat-accent:${nat.accent}; --nat-bg:${nat.bg};">
        ${statusRibbon}
        ${priceTag}
        ${sealHTML}
        <div class="zk-card-top">
          <div style="display:flex;align-items:center;gap:3px;">
            <span class="zk-nat-char" style="width:auto;padding:0 5px;">${nat.badge}</span>
            ${renderStarsHTML(eff.stars, eff.isHonghuang)}
          </div>
          ${guardCorner}
        </div>

        <div class="zk-art-frame">
          <img class="zk-art-img" src="${card.img}" alt="${eff.displayName}" loading="eager" draggable="false"/>
          ${eff.isDisguised ? `<div class="zk-disguise-mask"><span>未觉醒神卡</span></div>` : ''}
          ${modBadges.length ? `<div class="zk-mod-stack">${modBadges.join('')}</div>` : ''}
        </div>

        <div class="zk-card-bottom">
          <div class="zk-hero-name">${eff.displayName}</div>
          ${trialBarHTML || `
            <div class="zk-stat-row">
              <span class="zk-chip-val">+${eff.chips}攻</span>
              ${eff.mult > 0 ? `<span class="zk-mult-val">+${eff.mult}倍</span>` : ''}
            </div>
          `}
        </div>
      </div>
    `;
  }

  /**
   * 牌桌对面：活生生的【敌方出战角色实体卡】（类《杀戮尖塔》+ 实体护盾外壳 + 红光破绽 + 180°物理炸翻！）
   * 0 文字说明书贴条！纯靠直觉视觉呈现护盾硬壳、蓄力红光破绽、眩晕歪斜与被炸翻扣死！
   */
  function renderEnemyUnitHTML(enemy, opts = {}) {
    const nat = NATIONS[enemy.nation] || NATIONS.west;
    const classes = ['zk-enemy-unit'];
    if (enemy.isBossUnit) classes.push('is-boss-unit');
    if (enemy.dead) classes.push('is-flipped-dead');
    if (!enemy.dead && enemy.shield > 0) classes.push('has-armor-shell');
    const isBroken = !enemy.dead && (enemy.stunned || enemy.vulnerable);
    if (isBroken) classes.push('is-stunned');
    if (!enemy.dead && !enemy.stunned && enemy.intent === 'charge') classes.push('is-charging-weakpoint');
    if (!enemy.dead && opts.targeted) classes.push('is-targeted');
    if (!enemy.dead && opts.aoeTargeted) classes.push('is-aoe-targeted');

    // 头顶意图图标（像《杀戮尖塔》一样直观！）
    let intentHTML = '';
    if (enemy.dead) {
      intentHTML = `<div class="zk-intent-pill intent-dead">已炸翻击败</div>`;
    } else if (enemy.stunned) {
      intentHTML = `<div class="zk-intent-pill intent-stun">💫 破防眩晕 (不攻击 · 受伤×1.5)</div>`;
    } else if (enemy.intent === 'charge') {
      const bigAtk = Math.round(enemy.atk * opts.rageScale * 1.75);
      intentHTML = `<div class="zk-intent-pill intent-charge" title="正在憋大招全身破绽！重创即可打断眩晕！">⚡ 蓄力大招 ${bigAtk}</div>`;
    } else if (enemy.intent === 'shield_atk') {
      const curAtk = Math.round(enemy.atk * opts.rageScale);
      intentHTML = `<div class="zk-intent-pill intent-shield">🛡️ 架盾 + 反击 ${curAtk}</div>`;
    } else {
      const curAtk = Math.round(enemy.atk * opts.rageScale);
      intentHTML = `<div class="zk-intent-pill intent-atk">⚔️ 即将攻击 ${curAtk}</div>`;
    }

    // 实时伤害预览浮签（当玩家选好手牌瞄准时，直接看到这一击能不能碎盾/打断/炸翻！）
    let previewBadge = '';
    if (!enemy.dead && opts.preview) {
      const p = opts.preview;
      if (p.killed) {
        previewBadge = `<div class="zk-hit-preview preview-kill">${p.overkill ? '🔥 超杀炸翻夺卡!' : '💥 一击炸翻斩杀!'}</div>`;
      } else if (p.brokeShield) {
        previewBadge = `<div class="zk-hit-preview preview-break">🔨 一击砸碎护盾并打晕!</div>`;
      } else if (p.interrupted) {
        previewBadge = `<div class="zk-hit-preview preview-break">⚡ 打断大招并打晕!</div>`;
      } else if (p.hpDmg > 0) {
        previewBadge = `<div class="zk-hit-preview">预计伤血 -${p.hpDmg.toLocaleString()}</div>`;
      } else if (p.shieldDmg > 0) {
        previewBadge = `<div class="zk-hit-preview preview-shield">削减护盾 -${p.shieldDmg.toLocaleString()}</div>`;
      }
    }

    const hpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / enemy.maxHp) * 100)));
    const shieldBarHTML = enemy.shield > 0
      ? `<div class="zk-enemy-shield-bar">
           <span>🛡️ 护盾壳 ${enemy.shield.toLocaleString()}</span>
         </div>`
      : '';

    const stamp = enemy.overkilled ? '炸翻夺卡!' : '已炸翻';

    return `
      <div class="${classes.join(' ')}" data-enemy-idx="${enemy.idx}" style="--en-color:${nat.color};">
        ${intentHTML}
        ${previewBadge}

        <div class="zk-enemy-3d-wrap">
          <div class="zk-enemy-3d-inner">
            <!-- 正面：活生生的敌方神将角色卡 -->
            <div class="zk-enemy-front">
              ${enemy.shield > 0 ? `<div class="zk-armor-frame-overlay"></div>` : ''}
              ${!enemy.stunned && enemy.intent === 'charge' ? `<div class="zk-weakpoint-reticle"></div>` : ''}
              <div class="zk-enemy-head">
                <span class="zk-nat-char" style="background:${nat.color};width:auto;padding:0 5px;">${nat.badge}</span>
                <span class="zk-enemy-title">${enemy.title}</span>
              </div>
              <div class="zk-enemy-art">
                <img src="${enemy.img}" alt="${enemy.name}" draggable="false"/>
                ${isBroken ? `<div class="zk-stun-stars">💫 破防易伤 ×1.5</div>` : ''}
              </div>
              <div class="zk-enemy-name">${enemy.name}</div>
            </div>

            <!-- 背面：血条打空瞬间 180° 物理腾空炸翻扣死在桌面上！ -->
            <div class="zk-enemy-back">
              ${renderCardBackSVG(stamp)}
            </div>
          </div>
        </div>

        <!-- 底部真实血条与护盾条 -->
        <div class="zk-enemy-bars">
          ${shieldBarHTML}
          <div class="zk-enemy-hp-track">
            <div class="zk-enemy-hp-fill" style="width:${hpPct}%"></div>
            <span class="zk-enemy-hp-txt">❤️ ${enemy.hp.toLocaleString()} / ${enemy.maxHp.toLocaleString()}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderArtifactCardHTML(art, idx, total, killsCount = 0, opts = {}) {
    const kindClass = art.kind === 'xmult' || art.kind === 'grow' ? 'kind-xmult' : (art.kind === 'def' ? 'kind-phys' : 'kind-add');
    const dynamicX = art.id === 'a_blade' ? `当前 ×${(art.xBase + killsCount * 0.07).toFixed(2)}倍` : art.tag;
    const reorderBtns = opts.inSlot && total > 1
      ? `<div class="zk-art-reorder">
           <button type="button" class="zk-mini-shift" data-shift="-1" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>◀左移</button>
           <button type="button" class="zk-mini-shift" data-shift="1" data-idx="${idx}" ${idx === total - 1 ? 'disabled' : ''}>右移▶</button>
         </div>`
      : '';
    const sellBtn = opts.inSlot
      ? `<button type="button" class="zk-art-sell" data-sell-art="${idx}">卖${Math.max(2, Math.floor(art.cost / 2))}币</button>`
      : '';

    const showcaseArt = opts.showPrice
      ? `<div class="zk-shop-art-banner"><img src="${art.img}" alt="${art.name}" draggable="false"/></div>`
      : '';

    return `
      <div class="zk-artifact-card ${kindClass} ${opts.showPrice ? 'is-shop-card' : ''}" data-art-id="${art.id}" data-slot-idx="${idx}" title="${art.name}：${art.desc}">
        ${opts.showPrice ? `<div class="zk-price-tag">${opts.price || art.cost}币</div>` : ''}
        ${sellBtn}
        <div class="zk-artifact-head">
          ${opts.showPrice ? '' : `<div class="zk-artifact-thumb"><img src="${art.img}" alt="${art.name}" draggable="false"/></div>`}
          <div class="zk-artifact-meta">
            <div class="zk-artifact-name">${art.name}</div>
            <div class="zk-artifact-tag">${dynamicX}</div>
          </div>
        </div>
        ${showcaseArt}
        <div class="zk-artifact-desc">${art.desc}</div>
        ${reorderBtns}
      </div>
    `;
  }

  function renderConsumableCardHTML(item, idx, opts = {}) {
    const catMeta = {
      book:     { label: '强化/恢复', icon: '⬆️', cls: 'cat-book', emblem: '强化' },
      talisman: { label: '改造手牌', icon: '✨', cls: 'cat-talisman', emblem: '改造' },
      spectral: { label: '稀有神卷', icon: '🔥', cls: 'cat-spectral', emblem: '神卷' }
    }[item.cat] || { label: '道具卡', icon: '✨', cls: 'cat-book', emblem: '道具' };

    const emblemHTML = opts.showPrice
      ? `<div class="zk-cons-emblem"><span>${catMeta.emblem}</span></div>`
      : '';

    return `
      <div class="zk-cons-card ${catMeta.cls} ${opts.showPrice ? 'is-shop-card' : ''}" data-cons-id="${item.id}" data-cons-idx="${idx}" title="${item.desc}">
        ${opts.showPrice ? `<div class="zk-price-tag">${opts.price || item.cost}币</div>` : ''}
        <div class="zk-cons-top">
          <span class="zk-cons-icon">${catMeta.icon}</span>
          <span class="zk-cons-cat">${catMeta.label}</span>
        </div>
        ${emblemHTML}
        <div class="zk-cons-name">${item.name}</div>
        <div class="zk-cons-desc">${item.desc}</div>
        ${opts.inSlot ? `<button type="button" class="zk-cons-use-btn" data-use-cons="${idx}">使用</button>` : ''}
      </div>
    `;
  }

  global.ZKRender = {
    renderCardBackSVG,
    renderHeroCardHTML,
    renderEnemyUnitHTML,
    renderArtifactCardHTML,
    renderConsumableCardHTML
  };
})(window);
