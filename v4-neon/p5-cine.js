/* 井盖拓印、纸卡与手写约战。原有入口保留，实际转场在舞台上按比例绘制。 */
(function (host) {
  'use strict';
  let stage, active;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sfx = host.V4SFX;
  function mount(parent) { stage = parent; }
  function skip() {
    if (!active) return false;
    active.finish();
    return true;
  }
  // An interruption still performs the promised screen change, exactly once.
  function play(name, ms, makeContent, midway) {
    skip();
    if (reduced()) {
      midway?.();
      return Promise.resolve();
    }
    return new Promise(resolve => {
      const layer = document.createElement('div');
      layer.className = 'print-fx fx-' + name;
      layer.setAttribute('aria-hidden','true');
      layer.style.setProperty('--duration', ms + 'ms');
      let changed = false;
      const change = () => {
        if (changed) return;
        changed = true;
        midway?.();
      };
      const mid = setTimeout(change, ms * .48);
      const end = setTimeout(finish, ms);
      const job = { finish };
      function finish() {
        if (job !== active) return;
        clearTimeout(mid);
        clearTimeout(end);
        layer.remove();
        active = null;
        change();
        resolve();
      }
      active = job;
      layer.addEventListener('click', finish);
      makeContent(layer);
      stage.appendChild(layer);
    });
  }
  function add(parent, tag, cls, content) {
    const el = document.createElement(tag);
    el.className = cls;
    if (tag === 'img') { el.alt = ''; el.src = content; }
    else if (content) el.textContent = content;
    parent.appendChild(el);
    return el;
  }
  function slashTransition(onMidSwitch) {
    sfx.page();
    return play('page', 300, layer => {
      const lid = add(layer, 'div', 'ink-lid');
      add(lid, 'i', 'lid-stroke');
    }, onMidSwitch);
  }
  function battleCutIn(opts) {
    sfx.choose();
    return play('face', 735, layer => {
      const banner = add(layer, 'div', 'match-banner');
      add(banner, 'img', 'match-avatar', opts.rivalImg);
      const copy = add(banner, 'div', 'match-copy');
      add(copy, 'small', '', opts.rivalTag);
      add(copy, 'strong', '', opts.rivalName);
      add(copy, 'span', '', opts.slogan);
    });
  }
  function allOutFinish(opts) {
    sfx.awaken();
    return play('victory', 825, layer => {
      add(layer, 'div', 'ripples');
      const round = add(layer, 'div', 'victory-mark');
      add(round, 'span', '', opts.sub);
      add(round, 'strong', '', opts.title);
    });
  }
  function callingCardSlam(el) {
    sfx.page();
    if (!el || reduced()) return;
    el.animate([
      { transform: 'translate(0,38px) rotate(-6deg) scale(.88)', opacity: 0 },
      { transform: 'translate(0,-3px) rotate(1.4deg) scale(1.02)', opacity: 1, offset: .78 },
      { transform: 'none', opacity: 1 }
    ], { duration: 300, easing: 'cubic-bezier(.24,.74,.31,1)' });
  }
  function awakeningMaskRip(opts) {
    return play('wake', 1230, layer => {
      add(layer, 'div', 'ripples');
      const card = add(layer, 'div', 'new-print');
      add(card, 'small', '', opts.oldTitle + ' 露出了真容');
      if (opts.cardImg) add(card, 'img', '', opts.cardImg);
      add(card, 'strong', '', opts.grade + '  ' + opts.newTitle);
      add(card, 'span', '', '力道 ' + opts.oldAtk + ' → ' + opts.newAtk);
    });
  }
  host.V4Cine = { mount, skip, isBusy: () => Boolean(active),
    slashTransition, battleCutIn, allOutFinish, callingCardSlam, awakeningMaskRip };
})(globalThis);
