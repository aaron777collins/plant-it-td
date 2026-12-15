'use strict';
// Boot. Order matters:
//   1. validate data (warn only)   2. load save + offline catch-up   3. renderer/input/audio
//   4. loop systems: garden (always), match (when PIT.match), active screen update/render
//   5. autosave timers   6. first screen (+ welcome-back modal if away > 60 s)
(function boot() {
  const errs = PIT.validate(PIT.B);
  if (errs.length) console.warn('[data] ' + errs.length + ' problem(s):\n  ' + errs.join('\n  '));

  PIT.state = PIT.storage.load();
  const away = PIT.offline.apply();

  PIT.renderer.init(document.getElementById('world'));
  PIT.input.init(document.getElementById('world'));
  PIT.sprites.preload();
  PIT.sfx.bind();
  PIT.fx.bind();
  window.addEventListener('pointerdown', () => PIT.sfx.unlock(), { once: true });

  PIT.loop.add({ update: (dt) => PIT.garden.update(dt) });
  PIT.loop.add({ update: (dt) => PIT.td.match.update(dt) });
  PIT.loop.add({
    update: (dt) => { PIT.ui.current?.update?.(dt); PIT.fx.update(dt); },
    render: (a) => { PIT.ui.current?.render?.(a); PIT.fx.drawOverlay(); },
  });

  // Autosave: periodic + when the tab is hidden/closed (mobile browsers kill background tabs without warning).
  setInterval(() => PIT.storage.save(), 10000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) PIT.storage.save(); });
  window.addEventListener('pagehide', () => PIT.storage.save());

  PIT.ui.show('title');
  PIT.loop.start();

  if (away.seconds > 60 && (away.water >= 1 || away.matured.length)) {
    const { t, fmt, fmtTime } = PIT.util;
    PIT.ui.modal({
      title: t('garden.welcomeBackTitle', null, 'Welcome back!'),
      body: t('garden.welcomeBack', { water: fmt(Math.floor(away.water)), time: fmtTime(away.cappedSeconds) },
        `While you were away (${fmtTime(away.cappedSeconds)}) your garden collected ${fmt(Math.floor(away.water))} Water.`)
        + (away.matured.length ? ` ${away.matured.length} plant(s) finished growing.` : ''),
    });
  }

  // Debug helpers (open with ?debug): PIT.cheat.seeds(1000), PIT.cheat.grow(), PIT.cheat.win()
  if (PIT.DEBUG) {
    PIT.cheat = {
      seeds: (n = 1000) => PIT.storage.add('seeds', n),
      water: (n = 1000) => PIT.storage.add('water', n),
      grow: () => { for (const p of PIT.state.garden.plots) if (p.plantId) p.plantedAt = 0; PIT.garden.updateMaturity(); },
      unlockAll: () => PIT.B.towers.forEach((tw) => PIT.progression.unlockTower(tw.id)),
      win: () => { if (PIT.match) { PIT.match.phase = 'won'; PIT.match.wavesCleared = PIT.match.stage.waves.length; } },
      away: (hours) => { PIT.state.lastSeen -= hours * 3600e3; console.log(PIT.offline.apply()); },
    };
    console.info('[debug] PIT.cheat available', Object.keys(PIT.cheat));
  }
})();
