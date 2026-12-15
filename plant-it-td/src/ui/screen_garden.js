'use strict';
// THE GARDEN (hub screen). DOM, not canvas. Aaron: "it doesn't look like a plot… fun but premium". So it is drawn as a
// garden SCENE: a lawn (tile_grass texture), one raised wooden bed holding the soil plots (sprites, no cards), wooden
// name tags under each plot, the Rain Barrel standing on the lawn, built blueprint buildings beside it, and a
// cream "shed" side panel for upgrades. Layout/visuals live in assets/css/20-garden.css.
//   • plot card: sprite by stage (plot_<plantId>_0..3 while growing, ui_plot_<state> for empty/tilled/withered/locked),
//     name, timer or "Fully grown! Making Water", watering-can button while growing.
//   • empty plot -> seed packet picker (modal) listing packets with cost / grow time / lock reason.
//   • locked slots up to maxPlots show "Clear plot (N Seeds)".
//   • side panel: wallet, water rate, Rain Barrel (level + upgrade), tower levels (Water) with caps, Defend! button.
// TODO(ui): plant/grow animations; tower-level panel as its own tab on mobile; tutorial arrows for first session.
PIT.ui.screens.garden = {
  enter() {
    const { el, t } = PIT.util;
    PIT.garden.visit();
    this.wallet = PIT.ui.walletBar(['seeds', 'water']);
    this.rate = el('span', { class: 'rate' });
    this.grid = el('div', { class: 'plots' });
    this.yard = el('div', { class: 'yard' });   // Rain Barrel + built buildings standing on the lawn
    this.levels = el('div', { class: 'levels' });
    this.barrel = el('div', { class: 'barrel panel' });
    PIT.ui.root().append(
      el('header', { class: 'topbar' },
        el('h1', {}, t('garden.title', null, 'My Garden')), this.wallet.el, this.rate,
        PIT.ui.iconButton('icon_settings', '', () => PIT.ui.show('settings', { back: 'garden' }), 'btn-icon')),
      el('main', { class: 'garden-layout' },
        el('section', { class: 'garden-scene', style: `--lawn: url("${PIT.sprites.url('tile_grass')}"); --flowers: url("${PIT.sprites.url('tile_grass_flowers')}")` },
          el('div', { class: 'bed' }, this.grid), this.yard),
        el('aside', { class: 'side' },
          el('button', { class: 'btn btn-primary btn-big defend', onclick: () => PIT.ui.show('mapselect') },
            PIT.sprites.img('icon_map', 'icon'), t('menu.play', null, 'Defend!')),
          this.barrel, this.levels)));
    this.rebuild();
    this.offE = [PIT.events.on('garden:mature', () => this.rebuild()), PIT.events.on('unlock:tower', () => this.rebuild())];
    this.lastSlow = 0;
  },
  exit() { this.offE.forEach((f) => f()); PIT.fx.detachPrefix('ui:'); },

  /** Full rebuild of cards/panels: on enter and after any action. Timers are patched in render(). */
  rebuild() {
    const { el, t, fmt } = PIT.util;
    const G = PIT.garden, B = PIT.B;
    this.timers = [];
    this.grid.replaceChildren(...G.plots().map((plot, i) => {
      const card = el('div', { class: 'plot' + (plot.mature && !plot.withered ? ' grown' : '') });
      const stage = G.stageName(plot);
      const idx = { seedling: 0, sprout: 1, budding: 2, ready: 3, mature: 3 }[stage];
      const img = PIT.sprites.img(plot.plantId && idx != null ? `plot_${plot.plantId}_${idx}` : `ui_plot_${stage}`, 'plot-img');
      card.append(img);
      // Fully grown plants twinkle (particles are generated, not in the art).
      if (plot.mature && !plot.withered) PIT.fx.attach('ui:plot' + i, 'plant_grown_dew', PIT.fx.anchor(img, 0.5, 0.35), { layer: 'screen' });
      else PIT.fx.detach('ui:plot' + i);
      if (!plot.plantId) {
        card.append(el('div', { class: 'tag tag-plant' }, PIT.sprites.img('icon_seed', 'icon'), t('garden.plantHere', null, 'Plant')));
        card.classList.add('clickable');
        card.addEventListener('click', () => this.pickSeed(i));
      } else {
        const tag = el('div', { class: 'tag' }, el('b', {}, B.plant(plot.plantId).name));
        card.append(tag);
        if (plot.mature) tag.append(el('span', { class: 'tag-sub ok' }, PIT.sprites.img('icon_water', 'icon-sm'), t('garden.making', { n: PIT.util.fmt(B.plant(plot.plantId).waterPerSecond * 3600) }, `+${PIT.util.fmt(B.plant(plot.plantId).waterPerSecond * 3600)}/h`)));
        else {
          const timer = el('span', { class: 'tag-sub' });
          const bar = el('div', { class: 'bar' }, el('i'));
          const rush = el('button', { class: 'rush', title: t('garden.rush', null, 'Water it now'), onclick: (ev) => { ev.stopPropagation(); if (G.rush(i)) this.rebuild(); } });
          this.timers.push({ plot, timer, bar, rush, i });
          tag.append(bar, timer);
          card.append(rush);
        }
      }
      return card;
    }));
    // Locked plots up to the max
    const next = G.nextPlotCost();
    for (let i = G.plots().length; i < B.garden.maxPlots; i++) {
      const locked = el('div', { class: 'plot locked' }, PIT.sprites.img('ui_plot_empty', 'plot-img'), el('i', { class: 'weeds' }));
      if (i === G.plots().length && next != null) {
        locked.classList.add('next');
        locked.append(PIT.ui.price(el('button', { class: 'btn btn-small tag-buy', onclick: () => { if (G.buyPlot()) this.rebuild(); else PIT.ui.toast(t('hud.notEnough', null, 'Not enough Seeds')); } },
          t('garden.unlockPlot', { cost: fmt(next) }, `Clear plot (${fmt(next)} Seeds)`)), 'seeds', next));
      } else locked.append(el('div', { class: 'tag tag-dim' }, t('garden.plotLocked', null, 'Overgrown')));
      this.grid.append(locked);
    }

    // Rain barrel
    const bc = G.barrelNextCost();
    const barrelImg = PIT.sprites.img('building_rain_barrel', 'barrel-img');
    // The barrel also stands in the scene (yard); its drips are anchored there. Built blueprint buildings join it.
    const yardBarrel = PIT.sprites.img('building_rain_barrel', 'yard-item');
    this.yard.replaceChildren(el('div', { class: 'yard-slot' }, yardBarrel, el('div', { class: 'tag' }, el('b', {}, `${t('garden.rainBarrel', null, 'Rain Barrel')}`), el('span', { class: 'tag-sub' }, `Lv ${G.barrelLevel()}`))),
      ...G.built().map((id) => el('div', { class: 'yard-slot' }, PIT.sprites.img('building_' + id, 'yard-item'))));
    PIT.fx.attach('ui:barrel_drip', 'barrel_drip', PIT.fx.anchor(yardBarrel, 0.5, 0.5), { layer: 'screen', scale: 96 / 64 });
    PIT.fx.attach('ui:barrel_rain', 'barrel_rain', PIT.fx.anchor(yardBarrel, 0.5, 0.5), { layer: 'screen', scale: 96 / 64 });
    this.barrel.replaceChildren(
      barrelImg,
      el('div', {}, el('b', {}, `${t('garden.rainBarrel', null, 'Rain Barrel')} Lv ${G.barrelLevel()}`),
        el('div', { class: 'muted' }, t('garden.rainBarrelDesc', null, 'Collects Water while you are away.'))),
      // Aaron: when capped by the unlock, say where it unlocks ("Unlocks at course 6")
      bc == null ? el('div', { class: 'muted' }, G.barrelFullUnlocked() ? t('garden.barrelMax', null, 'Max')
        : t('garden.barrelUnlocksAt', { n: PIT.courses.num(PIT.B.garden.rainBarrel.unlockFullAt) }, `Unlocks at course ${PIT.courses.num(PIT.B.garden.rainBarrel.unlockFullAt)}`)) :
        PIT.ui.price(el('button', { class: 'btn btn-small', onclick: () => { if (G.upgradeBarrel()) this.rebuild(); } },
          t('garden.upgradeBarrel', { cost: fmt(bc) }, `Bigger barrel (${fmt(bc)} Water)`)), 'water', bc));

    // Compost heap: endless Seeds sink that boosts Water rate.
    const cc = G.compostNextCost();
    if (cc != null) this.barrel.append(el('div', { class: 'compost' },
      el('b', {}, `Compost Lv ${G.compostLevel()}`), el('span', { class: 'muted' }, ` Water ×${G.compostMult().toFixed(1)}`),
      PIT.ui.price(el('button', { class: 'btn btn-small', onclick: () => { if (G.buyCompost()) this.rebuild(); } }, PIT.sprites.img('icon_seed', 'icon'), fmt(cc)), 'seeds', cc)));   // TODO(strings/art): compost heap sprite + strings

    // Tower levels (permanent, Water). Cap shown from garden plants; ∞ once Overgrowth is open.
    const P = PIT.progression;
    // Each tower: name + 3 tracks (Power / Reach / Special) as icon buttons with level pips (art thread's design).
    const pips = (L, max) => {
      const shown = Math.min(max === Infinity ? 10 : max, 10);
      return el('span', { class: 'pips' }, ...Array.from({ length: shown }, (_, k) => el('i', { class: k < L ? 'on' : '' })),
        L > 10 ? el('span', { class: 'more' }, '+' + (L - 10)) : null);
    };
    const trackBtn = (icon, title, L, max, cost, cur, buy) => PIT.ui.price(el('button', { class: 'btn btn-small track', title, disabled: cost == null,
      onclick: () => { if (buy()) this.rebuild(); else PIT.ui.toast(t('hud.notEnoughWater', null, 'Not enough Water')); } },
      PIT.sprites.img(icon, 'icon'), pips(L, max),
      el('span', { class: 'cost' }, cost == null ? t('garden.max', null, 'Max') : [PIT.sprites.img(cur === 'seeds' ? 'icon_seed' : 'icon_water', 'icon-sm'), fmt(cost)])), cur, cost);
    this.levels.replaceChildren(el('h3', {}, t('garden.towerUpgrades', null, 'Tower upgrades')), ...B.towers.map((tw) => {
      const unlocked = P.isUnlocked(tw.id);
      const body = el('div', {}, el('b', {}, tw.name));
      if (!unlocked) body.append(el('div', { class: 'muted' }, t('tower.locked', null, 'Grow its seed packet to unlock')));
      else {
        const cap = P.levelCap(tw.id);
        body.append(el('div', { class: 'track-list' },
          trackBtn('icon_track_power', `${t('tracks.power', null, 'Power')}: Lv ${P.level(tw.id)} / ${cap === Infinity ? '∞' : cap} (cap grows with grown plants)`,
            P.level(tw.id), cap, P.levelCost(tw.id), P.levelCurrency(tw.id), () => P.buyLevel(tw.id)),
          ...PIT.B.tracksFor(tw.id).map((r) => trackBtn(r.track === 'reach' ? 'icon_track_reach' : 'icon_track_' + tw.id,
            `${r.name} ${P.trackLevel(r.id)}/${r.maxLevel}${r.desc ? ': ' + r.desc : ''}`, P.trackLevel(r.id), r.maxLevel, P.trackCost(r), r.currency, () => P.buyTrack(r.id)))));
      }
      // TODO(ui): tap a track for a detail card (strings.json `tracks`: name, description, science line).
      return el('div', { class: 'level-row' + (unlocked ? '' : ' dim') }, PIT.sprites.img('tower_' + tw.id, 'icon-lg'), body);
    }));
  },

  pickSeed(i) {
    const { el, t, fmt, fmtTime } = PIT.util;
    const G = PIT.garden;
    const list = el('div', { class: 'packets' }, PIT.B.plants.map((p) => {
      const pk = G.packet(p.id), unlocked = G.packetUnlocked(p.id), afford = PIT.storage.canAfford('seeds', pk.seedCost);
      const card = el('button', { class: 'packet' + (unlocked && afford ? '' : ' dim'),
        onclick: () => { if (G.plant(i, p.id)) { closeFn(); this.rebuild(); const r = this.grid.children[i]?.getBoundingClientRect(); if (r) PIT.fx.emit('leaf_burst', r.left + r.width / 2, r.top + r.height / 2, { layer: 'screen' }); } } },
        PIT.sprites.img('ui_packet_' + p.id, 'packet-img'),
        el('b', {}, p.name),
        el('span', {}, unlocked ? `${fmt(pk.seedCost)} Seeds · ${fmtTime(pk.growSeconds)}` : `Clear course ${PIT.courses.num(p.unlockReq)}`));
      if (!unlocked || !afford) card.disabled = true;
      return card;
    }));
    // closeFn is only called from click handlers, which run after this assignment.
    const closeFn = PIT.ui.modal({ title: t('garden.chooseSeed', null, 'Choose a seed packet'), body: list });
  },

  render() {
    this.wallet.update();
    PIT.ui.refreshPrices(PIT.ui.root());   // live "can I afford it?" as Water/Seeds tick up
    this.rate.textContent = `+${PIT.util.fmt(PIT.garden.waterRate() * 3600)} Water/h`;
    for (const tm of this.timers) {
      const p = PIT.garden.progress(tm.plot);
      tm.timer.textContent = PIT.util.t('garden.growing', { time: PIT.util.fmtTime(PIT.garden.secondsLeft(tm.plot)) }, 'Growing…');
      tm.bar.firstChild.style.width = (p * 100).toFixed(1) + '%';
      if (!tm.rush.firstChild) tm.rush.append(PIT.sprites.img('icon_watering_can', 'icon'), document.createElement('span'));
      const rc = PIT.garden.rushCost(tm.i);
      tm.rush.lastChild.textContent = PIT.util.fmt(rc);
      tm.rush.classList.toggle('cant', PIT.ui.have('water') < rc);   // rush cost shrinks as the plant grows
    }
  },
};
