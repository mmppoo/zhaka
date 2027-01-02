/**
 * 《这卡我炸定了》全卡牌战斗极简 Demo · 卡牌渲染组件 (card-render.js)
 * 【人话极简版】：去掉多余难懂的“锤/刃/扇/猛将/奇袭/神箓”，每张卡只写最直白的【阵营】【星级】【人物】【+几分 / +几倍】！
 */
(function (global) {
  'use strict';

  const { NATIONS, getCardEffective } = global.ZKMath;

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
        <path d="M16 30 V16 H30 M150 16 H164 V30 M16 222 V236 H30 M150 236 H164 V222" fill="none" stroke="url(#zkGoldFoil)" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="90" cy="126" r="50" fill="rgba(12,18,32,0.82)" stroke="url(#zkGoldFoil)" stroke-width="2"/>
        <circle cx="90" cy="126" r="40" fill="none" stroke="rgba(250,225,156,0.45)" stroke-width="1" stroke-dasharray="4 3"/>
        <polygon points="90,80 101,114 136,126 101,138 90,172 79,138 44,126 79,114" fill="rgba(212,162,58,0.2)" stroke="url(#zkGoldFoil)" stroke-width="1.6"/>
        <circle cx="90" cy="126" r="10" fill="#fae19c"/>
      </svg>
    `;
  }

  function renderStarsHTML(stars, isHonghuang) {
    if (!stars || stars <= 0) {
      return `<span class="zk-stars">？星</span>`;
    }
    const cls = isHonghuang ? 'zk-stars honghuang' : 'zk-stars';
    if (stars <= 4) {
      return `<span class="${cls}">${'★'.repeat(stars)}</span>`;
    }
    return `<span class="${cls} high">${stars}星</span>`;
  }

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
    if (opts.compact) classes.push('is-compact');
    if (opts.scoringState === 'unscored') classes.push('is-unscored');
    if (opts.scoringState === 'scoring') classes.push('is-scoring-ready');

    let statusRibbon = '';
    if (opts.scoringState === 'scoring') {
      statusRibbon = `<div class="zk-score-flag flag-scoring">✓ 计分</div>`;
    } else if (opts.scoringState === 'trial') {
      statusRibbon = `<div class="zk-score-flag flag-trial">★ 带它觉醒</div>`;
    } else if (opts.scoringState === 'unscored') {
      statusRibbon = `<div class="zk-score-flag flag-unscored">没凑上·不计分</div>`;
    }

    const modBadges = [];
    if (eff.copper) modBadges.push(`<span class="zk-mod-pill copper" title="留在手里不出，总分×1.3倍">留手×1.3</span>`);
    if (eff.glass) modBadges.push(`<span class="zk-mod-pill glass" title="打出时总分×1.45倍">×1.45倍</span>`);
    if (eff.isHonghuang) modBadges.push(`<span class="zk-mod-pill saint" title="6星洪荒神明：打出总分×1.4倍">神威×1.4</span>`);
    if (eff.cpLabel && !eff.isDisguised) modBadges.push(`<span class="zk-mod-pill cp">${eff.cpLabel}</span>`);

    const sealHTML = eff.sealRed
      ? `<div class="zk-wax-seal" title="每次打出连续算分 2 次！"><span>×2次</span></div>`
      : '';

    const trialBarHTML = eff.isDisguised
      ? `<div class="zk-trial-strip" title="带着它破牌就能觉醒成高星真神！">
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
          <span class="zk-nat-char" style="width:auto;padding:0 5px;">${nat.badge}</span>
          ${renderStarsHTML(eff.stars, eff.isHonghuang)}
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
              <span class="zk-chip-val">+${eff.chips}分</span>
              ${eff.mult > 0 ? `<span class="zk-mult-val">+${eff.mult}倍</span>` : ''}
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderArtifactCardHTML(art, idx, total, sacrificedCount = 0, opts = {}) {
    const kindClass = art.kind === 'xmult' || art.kind === 'grow' ? 'kind-xmult' : (art.kind === 'phys' ? 'kind-phys' : 'kind-add');
    const dynamicX = art.id === 'a_drum' ? `当前 ×${(art.xBase + sacrificedCount * 0.16).toFixed(2)}倍` : art.tag;
    const reorderBtns = opts.inSlot && total > 1
      ? `<div class="zk-art-reorder">
           <button type="button" class="zk-mini-shift" data-shift="-1" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="往左移（先算加分）">◀左移</button>
           <button type="button" class="zk-mini-shift" data-shift="1" data-idx="${idx}" ${idx === total - 1 ? 'disabled' : ''} title="往右移（最后翻倍）">右移▶</button>
         </div>`
      : '';
    const sellBtn = opts.inSlot
      ? `<button type="button" class="zk-art-sell" data-sell-art="${idx}" title="卖掉换金币">卖${Math.max(2, Math.floor(art.cost / 2))}币</button>`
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
      book:     { label: '升级牌型', icon: '⬆️', cls: 'cat-book', emblem: '升级' },
      talisman: { label: '改造手牌', icon: '✨', cls: 'cat-talisman', emblem: '改造' },
      spectral: { label: '稀有神卡', icon: '🔥', cls: 'cat-spectral', emblem: '大招' }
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
    renderArtifactCardHTML,
    renderConsumableCardHTML
  };
})(window);
