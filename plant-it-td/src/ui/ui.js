'use strict';
// Screen manager + shared DOM helpers. Screens are objects in PIT.ui.screens:
//   { enter(params), exit(), update?(dt) (sim rate), render?() (frame rate), usesCanvas?: bool }
// Only one screen is active. #ui is cleared on every switch; screens build their own DOM into it.
// Keep DOM updates cheap: build once in enter(), then update text nodes in render() (no innerHTML per frame).
PIT.ui.root = () => document.getElementById('ui');
PIT.ui.current = null;
PIT.ui.currentName = null;

PIT.ui.show = function (name, params = {}) {
  const next = PIT.ui.screens[name];
  if (!next) throw new Error('No screen ' + name);
  PIT.ui.current?.exit?.();
  PIT.input.setHandler(null);
  PIT.input.clearKeys();
  const root = PIT.ui.root();
  root.innerHTML = '';
  root.className = 'screen screen-' + name;
  document.body.dataset.screen = name;   // CSS hook, e.g. match layout leaves room for the HUD and tray
  document.getElementById('world').style.display = next.usesCanvas ? 'block' : 'none';
  PIT.ui.current = next;
  PIT.ui.currentName = name;
  next.enter(params);
  PIT.events.emit('screen', { name });
};

/** Small transient message, bottom centre. */
PIT.ui.toast = function (text, ms = 2200) {
  const box = document.getElementById('toasts');
  if (!box) return;
  const t = PIT.util.el('div', { class: 'toast' }, text);
  box.append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
};

/** Modal dialog. buttons: [{label, onclick, primary}] . Returns close(). No browser alert/confirm anywhere. */
PIT.ui.modal = function ({ title, body, buttons = [{ label: PIT.util.t('menu.back', null, 'Back') }] }) {
  const { el } = PIT.util;
  const overlay = el('div', { class: 'modal-overlay' });
  const close = () => overlay.remove();
  const box = el('div', { class: 'modal panel' },
    title ? el('h2', {}, title) : null,
    typeof body === 'string' ? el('p', {}, body) : body,
    el('div', { class: 'modal-buttons' }, buttons.map((b) =>
      el('button', { class: 'btn' + (b.primary ? ' btn-primary' : ''), onclick: () => { PIT.sfx.play('click'); if (b.onclick?.() !== false) close(); } }, b.label))));
  overlay.append(box);
  document.getElementById('app').append(overlay);
  return close;
};

/** Wallet pill row: [icon value] for the given currency keys. Returns {el, update()}. */
PIT.ui.walletBar = function (keys = ['seeds', 'water']) {
  const { el, fmt } = PIT.util;
  const vals = {};
  const bar = el('div', { class: 'wallet' }, keys.map((k) => {
    vals[k] = el('span', { class: 'pill-val' }, '0');
    return el('span', { class: 'pill pill-' + k, title: PIT.util.t('currency.' + k, null, k) }, PIT.sprites.img({ seeds: 'icon_seed', sunlight: 'icon_sunlight', water: 'icon_water', hearts: 'icon_health' }[k] || 'icon_' + k, 'icon'), vals[k]);
  }));
  return { el: bar, update() { for (const k of keys) vals[k].textContent = fmt(Math.floor(PIT.state.wallet[k] || 0)); } };
};

PIT.ui.iconButton = (icon, label, onclick, cls = '') =>
  PIT.util.el('button', { class: 'btn ' + cls, onclick: (e) => { PIT.sfx.play('click'); onclick(e); } }, PIT.sprites.img(icon, 'icon'), label ? PIT.util.el('span', {}, label) : null);

/**
 * Live affordability. Any button that costs something is tagged once with PIT.ui.price(btn, currency, cost);
 * each screen's render() calls PIT.ui.refreshPrices(root), which flips the `.cant` class as the wallet changes.
 * This is the fix for "when you get more money, the UI doesn't say you can buy the upgrade": never compute
 * affordability only when the DOM is built. currency: 'seeds' | 'water' | 'sunlight' (match-local, PIT.match).
 * TODO(rebuild): in the modular rewrite this becomes a reactive store subscription (see docs/TODO.md "Rebuild").
 */
PIT.ui.price = function (btn, currency, cost) {
  if (!btn || cost == null) return btn;
  btn.dataset.cur = currency;
  btn.dataset.cost = String(cost);
  return btn;
};
PIT.ui.have = (currency) => currency === 'sunlight' ? (PIT.match?.sunlight || 0) : (PIT.state?.wallet?.[currency] || 0);
PIT.ui.refreshPrices = function (root) {
  if (!root) return;
  for (const b of root.querySelectorAll('[data-cost]')) b.classList.toggle('cant', PIT.ui.have(b.dataset.cur) < +b.dataset.cost);
};
