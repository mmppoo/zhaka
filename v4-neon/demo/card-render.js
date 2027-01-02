/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 高精致全卡牌视觉组件与玄金星盘卡背 (card-render.js)
 * 彻底摒弃旧版模糊红龙背与黑梯形遮挡框，实现四类高清实体卡牌与拆包丝绒特写视觉
 */
(function (global) {
  'use strict';

  const { NATIONS, ROLES, FORMATIONS, getCardEffective } = global.ZKMath;

  // 高精密矢量【万界神箓 · 玄金双环星盘卡背】SVG
  function renderCardBackSVG(extraClass = '') {
    return `
      <svg class="zk-card-back-svg ${extraClass}" viewBox="0 0 180 252" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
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
        <!-- 四角古典回纹金饰 -->
        <path d="M16 30 V16 H30 M150 16 H164 V30 M16 222 V236 H30 M150 236 H164 V222" fill="none" stroke="url(#zkGoldFoil)" stroke-width="2.4" stroke-linecap="round"/>
        <!-- 中央星盘双环 -->
        <circle cx="90" cy="126" r="54" fill="rgba(12,18,32,0.82)" stroke="url(#zkGoldFoil)" stroke-width="2"/>
        <circle cx="90" cy="126" r="44" fill="none" stroke="rgba(250,225,156,0.45)" stroke-width="1" stroke-dasharray="4 3"/>
        <polygon points="90,78 102,114 138,126 102,138 90,174 78,138 42,126 78,114" fill="rgba(212,162,58,0.16)" stroke="url(#zkGoldFoil)" stroke-width="1.6"/>
        <polygon points="90,92 114,102 124,126 114,150 90,160 66,150 56,126 66,102" fill="none" stroke="rgba(250,225,156,0.5)" stroke-width="1.1"/>
        <circle cx="90" cy="126" r="15" fill="#131c2e" stroke="url(#zkGoldFoil)" stroke-width="2"/>
        <text x="90" y="131" text-anchor="middle" fill="#fae19c" font-size="14" font-weight="800" font-family="'PingFang SC','STSong',serif">神箓</text>
      </svg>
    `;
  }

  function renderStarsHTML(stars, isHonghuang) {
    if (!stars || stars <= 0) {
      return `<span class="zk-stars">？★</span>`;
    }
    const cls = isHonghuang ? 'zk-stars honghuang' : 'zk-stars';
    if (stars <= 4) {
      return `<span class="${cls}">${'★'.repeat(stars)}</span>`;
    }
    return `<span class="${cls} high">${stars}★</span>`;
  }

  /**
   * 渲染主战人物/神明实体卡 HTML
   * opts: { selected, scoringState: 'scoring'|'trial'|'unscored'|null, compact, showPrice }
   */
  function renderHeroCardHTML(card, opts = {}) {
    const eff = getCardEffective(card);
    const nat = NATIONS[eff.nation] || NATIONS.none;
    const role = ROLES[eff.role] || ROLES.vanguard;

    const classes = ['zk-hero-card', `nat-${eff.nation}`];
    if (opts.selected) classes.push('is-selected');
    if (eff.isDisguised) classes.push('is-disguised');
    if (card.awakened) classes.push('is-awakened');
    if (eff.isHonghuang) classes.push('is-honghuang');
    if (eff.copper) classes.push('mod-copper');
    if (eff.glass) classes.push('mod-glass');
    if (opts.compact) classes.push('is-compact');
    if (opts.scoringState === 'unscored') classes.push('is-unscored');
    if (opts.scoringState === 'scoring') classes.push('is-scoring-ready');

    let statusRibbon = '';
    if (opts.scoringState === 'scoring') {
      statusRibbon = `<div class="zk-score-flag flag-scoring">★ 参战计分</div>`;
    } else if (opts.scoringState === 'trial') {
      statusRibbon = `<div class="zk-score-flag flag-trial">✦ 观摩破封</div>`;
    } else if (opts.scoringState === 'unscored') {
      statusRibbon = `<div class="zk-score-flag flag-unscored">未入阵·不计分</div>`;
    }

    const modBadges = [];
    if (eff.copper) modBadges.push(`<span class="zk-mod-pill copper" title="留手不出战时自动 ×1.30">铜皮×1.3</span>`);
    if (eff.glass) modBadges.push(`<span class="zk-mod-pill glass" title="参战计分独立 ×1.45">琉璃×1.45</span>`);
    if (eff.isHonghuang) modBadges.push(`<span class="zk-mod-pill saint" title="洪荒至圣参战 ×1.40">圣威×1.4</span>`);
    if (eff.cpLabel && !eff.isDisguised) modBadges.push(`<span class="zk-mod-pill cp">${eff.cpLabel}</span>`);

    const sealHTML = eff.sealRed
      ? `<div class="zk-wax-seal" title="双响朱砂火漆印：每次参战连续触发 2 次！"><span>双响</span></div>`
      : '';

    const trialBarHTML = eff.isDisguised
      ? `<div class="zk-trial-strip" title="随军破甲或掀翻敌卡即可揭开华夏真名！">
           <span class="zk-trial-txt">破封试炼 ${card.trialProgress || 0}/${card.trialNeed}</span>
           <div class="zk-trial-track"><i style="width:${Math.min(100, Math.round(((card.trialProgress || 0) / card.trialNeed) * 100))}%"></i></div>
         </div>`
      : '';

    const priceTag = opts.showPrice
      ? `<div class="zk-price-tag">$${opts.price || card.shopCost || 5}</div>`
      : '';

    return `
      <div class="${classes.join(' ')}" data-uid="${card.uid}" data-id="${card.id}" style="--nat-color:${nat.color}; --nat-accent:${nat.accent}; --nat-bg:${nat.bg};">
        ${statusRibbon}
        ${priceTag}
        ${sealHTML}
        <div class="zk-card-top">
          <div class="zk-nat-chip">
            <span class="zk-nat-char">${nat.badge}</span>
            ${renderStarsHTML(eff.stars, eff.isHonghuang)}
          </div>
          <div class="zk-role-chip role-${role.id}" title="${role.name}：${role.tip}">${role.icon}</div>
        </div>

        <div class="zk-art-frame">
          <img class="zk-art-img" src="${card.img}" alt="${eff.displayName}" loading="eager" draggable="false"/>
          ${eff.isDisguised ? `<div class="zk-disguise-mask"><span>蒙尘旧画</span></div>` : ''}
          ${modBadges.length ? `<div class="zk-mod-stack">${modBadges.join('')}</div>` : ''}
        </div>

        <div class="zk-card-bottom">
          <div class="zk-hero-name">${eff.displayName}</div>
          ${trialBarHTML || `
            <div class="zk-stat-row">
              <span class="zk-chip-val">+${eff.chips} 底</span>
              <span class="zk-mult-val">${eff.mult > 0 ? `+${eff.mult} 倍` : `${role.name}`}</span>
            </div>
          `}
        </div>
      </div>
    `;
  }

  /**
   * 渲染顶栏【传世神器/镇场法宝】实体卡 HTML
   */
  function renderArtifactCardHTML(art, idx, total, sacrificedCount = 0, opts = {}) {
    const kindClass = art.kind === 'xmult' || art.kind === 'grow' ? 'kind-xmult' : (art.kind === 'phys' ? 'kind-phys' : 'kind-add');
    const dynamicX = art.id === 'a_drum' ? `当前 ×${(art.xBase + sacrificedCount * 0.16).toFixed(2)}` : art.tag;
    const reorderBtns = opts.inSlot && total > 1
      ? `<div class="zk-art-reorder">
           <button type="button" class="zk-mini-shift" data-shift="-1" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="左移（先触发加分）">◀</button>
           <button type="button" class="zk-mini-shift" data-shift="1" data-idx="${idx}" ${idx === total - 1 ? 'disabled' : ''} title="右移（后触发乘区）">▶</button>
         </div>`
      : '';
    const sellBtn = opts.inSlot
      ? `<button type="button" class="zk-art-sell" data-sell-art="${idx}" title="典当腾出槽位 (+$${Math.max(2, Math.floor(art.cost / 2))})">卖$${Math.max(2, Math.floor(art.cost / 2))}</button>`
      : '';

    const showcaseArt = opts.showPrice
      ? `<div class="zk-shop-art-banner"><img src="${art.img}" alt="${art.name}" draggable="false"/></div>`
      : '';

    return `
      <div class="zk-artifact-card ${kindClass} ${opts.showPrice ? 'is-shop-card' : ''}" data-art-id="${art.id}" data-slot-idx="${idx}" title="${art.name}：${art.desc}">
        ${opts.showPrice ? `<div class="zk-price-tag">$${opts.price || art.cost}</div>` : ''}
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

  /**
   * 渲染右上消耗席【阵书秘笈 / 军令符 / 洪荒禁卷】实体卡 HTML
   */
  function renderConsumableCardHTML(item, idx, opts = {}) {
    const catMeta = {
      book:     { label: '阵书秘笈', icon: '📜', cls: 'cat-book', emblem: '阵谱' },
      talisman: { label: '军令修行', icon: '🧧', cls: 'cat-talisman', emblem: '敕令' },
      spectral: { label: '洪荒禁卷', icon: '🔮', cls: 'cat-spectral', emblem: '禁术' }
    }[item.cat] || { label: '秘卷', icon: '📜', cls: 'cat-book', emblem: '秘卷' };

    const emblemHTML = opts.showPrice
      ? `<div class="zk-cons-emblem"><span>${catMeta.emblem}</span></div>`
      : '';

    return `
      <div class="zk-cons-card ${catMeta.cls} ${opts.showPrice ? 'is-shop-card' : ''}" data-cons-id="${item.id}" data-cons-idx="${idx}" title="${item.desc}">
        ${opts.showPrice ? `<div class="zk-price-tag">$${opts.price || item.cost}</div>` : ''}
        <div class="zk-cons-top">
          <span class="zk-cons-icon">${catMeta.icon}</span>
          <span class="zk-cons-cat">${catMeta.label}</span>
        </div>
        ${emblemHTML}
        <div class="zk-cons-name">${item.name}</div>
        <div class="zk-cons-desc">${item.desc}</div>
        ${opts.inSlot ? `<button type="button" class="zk-cons-use-btn" data-use-cons="${idx}">捏碎施展</button>` : ''}
      </div>
    `;
  }

  global.ZKRender = {
    renderCardBackSVG,
    renderHeroCardHTML,
    renderArtifactCardHTML,
    renderConsumableCardHTML
  };
})(window);
