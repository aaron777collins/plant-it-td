'use strict';
// Match screen: canvas battlefield + DOM HUD.
//   top bar: hearts, sunlight, wave n/total, speed toggle (1x/2x/3x, remembered), pause, quit
//   bottom tray: loadout tower buttons (cost, disabled if unaffordable). Tap a button -> placing mode -> tap a tile.
//   tower panel (when a placed tower is selected): stats, upgrade (cost), sell (refund), target mode cycle.
//   Next-wave button: "Start" in build phase, "Send early (+bonus)" during the between-wave countdown.
// Input: desktop hover shows ghost + range; touch = tap tile to preview, tap again to confirm (TODO(ui): implement
// two-tap confirm for touch; right now a tap places immediately).
// Keys: Space next wave, 1..5 pick tower, Esc cancel/deselect, F speed, P pause, U upgrade, S sell.
PIT.ui.screens.match = {
  usesCanvas: true,

  enter() {
    const { el, t } = PIT.util;
    const m = PIT.match;
    PIT.loop.timeScale = PIT.state.settings.speedDefault || 1;
    queueMicrotask(() => this.updateSpeedLabel?.());   // button shows the remembered speed
    PIT.loop.pause(false);

    this.hearts = el('span', { class: 'pill-val' });
    this.sun = el('span', { class: 'pill-val' });
    this.waveTxt = el('span', { class: 'pill-val' });
    this.nextBtn = el('button', { class: 'btn btn-primary', onclick: () => { if (m.phase !== 'build') PIT.sfx?.play?.('send_early'); PIT.td.waves.callEarly(m); } });
    this.speedBtn = PIT.ui.iconButton('icon_fast', '1x', () => this.toggleSpeed(), 'btn-icon');
    this.pauseBtn = PIT.ui.iconButton('icon_pause', '', () => this.togglePause(), 'btn-icon');
    this.panel = el('div', { class: 'tower-panel panel hidden' });
    this.tray = el('div', { class: 'tray' });

    PIT.ui.root().append(
      el('header', { class: 'hud' },
        el('span', { class: 'pill' }, PIT.sprites.img('icon_health', 'icon'), this.hearts),
        el('span', { class: 'pill' }, PIT.sprites.img('icon_sunlight', 'icon'), this.sun),
        el('span', { class: 'pill' }, PIT.sprites.img('icon_wave', 'icon'), this.waveTxt),
        el('span', { class: 'spacer' }),
        this.nextBtn, this.speedBtn, this.pauseBtn,
        PIT.ui.iconButton('icon_close', '', () => this.confirmQuit(), 'btn-icon')),
      this.panel, this.tray);

    this.trayButtons = m.loadout.map((id, i) => {
      const b = el('button', { class: 'tray-btn', onclick: () => this.startPlacing(id) },
        PIT.sprites.img('tower_' + id, 'icon-lg'), el('span', { class: 'cost' }, String(PIT.td.towers.placeCost(id))));
      PIT.input.onKey('Digit' + (i + 1), () => this.startPlacing(id));
      this.tray.append(b);
      return { id, b };
    });
    this.updateSpeedLabel();

    PIT.input.setHandler({
      move: (p) => { m.hover = p; },
      tap: (p) => this.onTap(p),   // tap = press + release without panning (camera gestures in input.js)
      cancel: () => { m.hover = null; },
    });
    PIT.input.onKey('Space', () => PIT.td.waves.callEarly(m));
    PIT.input.onKey('Escape', () => { m.placing = null; this.select(null); });
    PIT.input.onKey('KeyF', () => this.toggleSpeed());
    PIT.input.onKey('KeyP', () => this.togglePause());
    // Camera keys: arrows pan, +/- zoom, 0 resets (renderer camera).
    const R = PIT.renderer, step = 80;
    PIT.input.onKey('ArrowLeft', () => R.pan(step, 0)); PIT.input.onKey('ArrowRight', () => R.pan(-step, 0));
    PIT.input.onKey('ArrowUp', () => R.pan(0, step)); PIT.input.onKey('ArrowDown', () => R.pan(0, -step));
    PIT.input.onKey('Equal', () => R.zoomAt(1.25)); PIT.input.onKey('NumpadAdd', () => R.zoomAt(1.25));
    PIT.input.onKey('Minus', () => R.zoomAt(0.8)); PIT.input.onKey('NumpadSubtract', () => R.zoomAt(0.8));
    PIT.input.onKey('Digit0', () => R.resetCamera());
    requestAnimationFrame(() => { R.resize(); R.resetCamera(); });
    PIT.input.onKey('KeyU', () => m.selected && PIT.td.towers.upgrade(m, m.selected) && this.select(m.selected));
    PIT.input.onKey('KeyS', () => m.selected && (PIT.td.towers.sell(m, m.selected), this.select(null)));

    this.offEnd = PIT.events.on('match:end', (res) => setTimeout(() => PIT.ui.show('results', res), 900));
  },
  exit() { if (PIT.match?.lastHeart) { PIT.match.lastHeart = false; PIT.events.emit('match:lastHeart', { on: false }); } this.offEnd?.(); PIT.loop.timeScale = 1; PIT.loop.pause(false); PIT.renderer.clear(); },

  startPlacing(id) {
    const m = PIT.match;
    if (m.sunlight < PIT.td.towers.placeCost(id)) { PIT.events.emit('ui:deny', { reason: 'sunlight' }); PIT.ui.toast(PIT.util.t('hud.notEnoughSunlight', null, 'Not enough Sunlight')); return; }
    m.placing = m.placing === id ? null : id;
    this.select(null);
  },

  onTap(p) {
    const m = PIT.match;
    if (m.placing) {
      if (PIT.td.towers.place(m, m.placing, p.tx, p.ty)) {
        if (m.sunlight < PIT.td.towers.placeCost(m.placing)) m.placing = null;   // keep placing while affordable (desktop-friendly)
      } else if (!m.grid.towerAt(p.tx, p.ty)) { PIT.events.emit('ui:deny', { reason: 'tile' }); PIT.ui.toast(PIT.util.t('hud.cantPlaceHere', null, "Can't plant here")); }
      return;
    }
    this.select(m.grid.towerAt(p.tx, p.ty));
  },

  /** Show/refresh the tower panel. */
  select(tower) {
    const { el, t, fmt } = PIT.util;
    const m = PIT.match;
    if (!!tower !== !!m.selected) PIT.sfx?.play?.(tower ? 'open' : 'close');   // tower panel open/close sound
    m.selected = tower;
    this.panel.classList.toggle('hidden', !tower);
    if (!tower) return;
    // Premium tower card (Aaron: "the per match ui for upgrading looks cheap"). Layout:
    //   header: portrait medallion + name + role + tier stars + close · stat tiles with the next tier's change ·
    //   upgrade path (3 nodes, names + science-y description from strings) · big upgrade button with Sunlight cost ·
    //   targeting segmented control · sell. Styles: assets/css/30-garden.css (.tp-*).
    const T = PIT.td.towers, s = tower.stats, up = T.upgradeCost(tower);
    const S = PIT.STRINGS?.towers?.[tower.id] || {};
    const names = S.upgrades || [], descs = S.upgradeDesc || [];
    const next = up != null ? T.statsFor(tower.id, tower.tier + 1) : null;
    const stat = (icon, label, cur, nxt, f) => el('div', { class: 'tp-stat' },
      PIT.sprites.img(icon, 'icon'), el('span', { class: 'tp-stat-label' }, label),
      el('b', {}, f(cur)), nxt != null && f(nxt) !== f(cur) ? el('span', { class: 'tp-delta' }, '→ ' + f(nxt)) : null);
    const node = (k) => el('div', { class: 'tp-node' + (tower.tier > k ? ' done' : tower.tier === k ? ' next' : '') },
      el('i', {}, tower.tier > k ? '✓' : String(k + 1)),
      el('span', {}, k === 0 ? t('tower.planted', null, 'Planted') : names[k - 1] || `Tier ${k + 1}`));
    const afford = up != null && m.sunlight >= up;
    const modes = PIT.td.targeting.MODES;
    this.panel.replaceChildren(
      el('div', { class: 'tp-head' },
        el('div', { class: 'tp-medal' }, PIT.sprites.img('tower_' + tower.id, 'tp-portrait'),
          el('div', { class: 'tp-stars' }, ...[1, 2, 3].map((k) => PIT.sprites.img(k <= tower.tier ? 'icon_star' : 'icon_star_empty', 'icon-sm')))),
        el('div', { class: 'tp-title' }, el('b', {}, S.name || PIT.B.tower(tower.id).name),
          el('span', { class: 'tp-role' }, S.role || ''),
          el('span', { class: 'tp-kills' }, `${tower.kills} ${t('tower.kills', null, 'pests squashed')}`)),
        el('button', { class: 'tp-close', title: t('menu.close', null, 'Close'), onclick: () => this.select(null) }, PIT.sprites.img('icon_close', 'icon'))),
      el('div', { class: 'tp-stats' },
        stat('icon_damage', t('tower.damage', null, 'Damage'), s.damage, next?.damage, (v) => fmt(Math.round(v * 10) / 10)),
        stat('icon_speed', t('tower.speed', null, 'Speed'), s.fireRate, next?.fireRate, (v) => v.toFixed(2) + '/s'),
        stat('icon_range', t('tower.range', null, 'Range'), s.range, next?.range, (v) => v.toFixed(1))),
      el('div', { class: 'tp-path' }, node(0), node(1), node(2)),
      up != null ? el('p', { class: 'tp-desc' }, descs[tower.tier - 1] || '') : null,
      up != null
        ? PIT.ui.price(el('button', { class: 'btn btn-primary tp-upgrade' + (afford ? '' : ' cant'), onclick: () => { if (!T.upgrade(m, tower)) { PIT.events.emit('ui:deny', { reason: 'sunlight' }); PIT.ui.toast(t('hud.notEnoughSunlight', null, 'Not enough Sunlight')); } this.select(tower); } },
          el('span', { class: 'tp-up-label' }, names[tower.tier - 1] || t('tower.upgrade', { level: tower.tier + 1 }, 'Upgrade')),
          el('span', { class: 'tp-cost' }, PIT.sprites.img('icon_sunlight', 'icon'), fmt(up))), 'sunlight', up)
        : el('div', { class: 'tp-maxed' }, PIT.sprites.img('icon_star', 'icon'), t('tower.maxLevel', null, 'Fully grown')),
      el('div', { class: 'tp-foot' },
        el('div', { class: 'tp-seg', role: 'group', title: t('tower.target', null, 'Target') }, ...modes.map((md) =>
          el('button', { class: md === tower.mode ? 'on' : '', onclick: () => { tower.mode = md; this.select(tower); } },
            t('tower.target' + md[0].toUpperCase() + md.slice(1), null, md)))),
        el('button', { class: 'btn btn-danger btn-small tp-sell', onclick: () => { T.sell(m, tower); this.select(null); } },
          t('tower.sellShort', null, 'Sell'), el('span', { class: 'tp-cost' }, PIT.sprites.img('icon_sunlight', 'icon-sm'), '+' + T.sellValue(tower)))));
  },

  // Aaron: up to 3x. Cycles 1x -> 2x -> 3x and remembers the choice (settings.speedDefault).
  toggleSpeed() { const s = PIT.loop.timeScale >= 3 ? 1 : PIT.loop.timeScale + 1; PIT.loop.timeScale = s; PIT.state.settings.speedDefault = s; PIT.storage?.save?.(); this.updateSpeedLabel(); },
  updateSpeedLabel() { this.speedBtn.querySelector('span') && (this.speedBtn.querySelector('span').textContent = PIT.loop.timeScale + 'x'); },
  togglePause() { PIT.loop.pause(!PIT.loop.paused); this.pauseBtn.classList.toggle('on', PIT.loop.paused); },
  confirmQuit() {
    PIT.loop.pause(true);
    PIT.ui.modal({
      title: PIT.util.t('menu.quit', null, 'Back to Garden'),
      body: 'Leave this defense? You keep the Seeds for waves cleared so far.',   // TODO(strings): add key
      buttons: [
        { label: PIT.util.t('menu.back', null, 'Back'), onclick: () => PIT.loop.pause(false) },
        { label: PIT.util.t('menu.quit', null, 'Leave'), primary: true, onclick: () => { PIT.loop.pause(false); PIT.td.match.quit(); } },
      ],
    });
  },

  // TODO(entrances): before each wave pulse the entrance(s) in m.stage.waves[i].lanes (grid.routes[r].spawn) and show
  //   lane icons in the wave preview. TODO(ui): wave preview of the next wave's pests (Phase 4).
  update(dt) { if (PIT.match) PIT.fx.matchTick(PIT.match, dt); },

  render() {
    const m = PIT.match;
    if (!m) return;
    PIT.renderer.draw(m);
    const { t } = PIT.util;
    this.hearts.textContent = m.hearts;
    this.hearts.parentElement?.classList.toggle('last-heart', !!m.lastHeart);   // pulsing red pill (CSS)
    this.sun.textContent = Math.floor(m.sunlight);
    const total = PIT.td.waves.total(m);
    this.waveTxt.textContent = t('hud.wave', { n: Math.min(m.waveIndex + 1, total), total }, `Wave ${m.waveIndex + 1}`);
    if (m.phase === 'build') { this.nextBtn.hidden = false; this.nextBtn.textContent = t('match.start', null, 'Start'); }
    else if (m.phase === 'between') {
      const next = PIT.td.waves.get(m, m.waveIndex);
      const bonus = Math.round((next?.bonus || 0) * m.stage.sunlightMult * PIT.B.economy.callEarlyBonus);
      this.nextBtn.hidden = false;
      this.nextBtn.textContent = `${t('hud.nextWaveEarly', { bonus }, 'Send early')} (${Math.ceil(m.betweenT)})`;
    } else this.nextBtn.hidden = true;
    for (const { id, b } of this.trayButtons) {
      b.classList.toggle('dim', m.sunlight < PIT.td.towers.placeCost(id));
      b.classList.toggle('on', m.placing === id);
    }
    // Bug fix (Aaron): the upgrade button must light up as soon as Sunlight reaches the cost, not only on re-open.
    // The panel is built once per select(); here we only flip the affordability class each frame (cheap, no DOM rebuild).
    PIT.ui.refreshPrices(this.panel);
  },
};
