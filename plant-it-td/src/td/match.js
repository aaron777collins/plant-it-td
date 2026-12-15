'use strict';
// One tower-defense match: the short session that pays Seeds into the idle garden.
// PIT.match holds the live match state (null outside a match). Nothing here is saved; quitting forfeits
// (pays the loss reward for waves cleared, see quit()).
//
// Match state m:
// { stageId, stage (generated course), courseN, grid, loadout[], sunlight, hearts, heartsStart, t (sim seconds), phase,
//   waveIndex, wave, wavesCleared, betweenT, calledEarly, enemies[], towers[], projectiles[], patches[], kills,
//   selected (tower|null), placing (towerId|null), result }
// phase: 'build' (before wave 1) | 'spawning' | 'clearing' | 'between' | 'won' | 'lost' | 'over'
PIT.td.match = {
  /** @param stageId  course id ('course_12') or number (12). `m.stage` is the generated course object. */
  start(stageId, { loadout } = {}) {
    const stage = PIT.courses.get(stageId), E = PIT.B.economy;
    stageId = stage.id;
    const m = {
      stageId, stage, courseN: stage.n, grid: PIT.td.grid.create(stage),
      loadout: (loadout || PIT.state.loadout).filter((id) => PIT.progression.isUnlocked(id)).slice(0, PIT.progression.loadoutSlots()),
      // Design: start Sunlight = 150 × 1.15^(stage−1) which equals startSunlight × stage.sunlightMult.
      sunlight: Math.round(E.startSunlight * stage.sunlightMult),
      hearts: E.startHearts, heartsStart: E.startHearts,
      t: 0, phase: 'build', waveIndex: 0, wave: null, wavesCleared: 0, betweenT: 0, calledEarly: false,
      enemies: [], towers: [], projectiles: [], patches: [], clouds: [], kills: 0,
      selected: null, placing: null, result: null,
    };
    PIT.match = m;
    PIT.events.emit('match:start', { stageId });
    return m;
  },

  /** Fixed-step update; registered on PIT.loop by main.js. No-op outside a match. */
  update(dt) {
    const m = PIT.match;
    if (!m || m.phase === 'over') return;
    m.t += dt;
    PIT.td.waves.update(m, dt);
    PIT.td.towers.update(m, dt);
    PIT.td.projectiles.update(m, dt);
    PIT.td.enemies.update(m, dt);
    // Seed shrapnel zones (Mortar tier-3 perk; data type stays burn_patch). Theme rule: real biology, no fire.
    for (const p of m.patches) {
      p.t -= dt;
      for (const e of PIT.td.targeting.inRadius(m, p.x, p.y, p.r, { air: false })) PIT.td.effects.damage(m, e, p.dps * dt, { src: p.src });
    }
    if (m.patches.length) m.patches = m.patches.filter((p) => p.t > 0);
    // Spore clouds (Spore Puffer effect spore_cloud; Aaron: "per shot, slight linger for aoe"). Every tickEvery s,
    // each ground pest inside gets `stacks` poison stacks from the tower's poison effect.
    for (const c of m.clouds) {
      c.t -= dt; c.acc += dt;
      if (c.acc >= c.tickEvery) {
        c.acc -= c.tickEvery;
        for (const e of PIT.td.targeting.inRadius(m, c.x, c.y, c.r, { air: false })) for (let k = 0; k < c.stacks; k++) PIT.td.effects.apply(m, e, c.poison, c.src);
      }
    }
    if (m.clouds.length) m.clouds = m.clouds.filter((c) => c.t > 0);

    if (m.hearts <= 0 && m.phase !== 'lost') m.phase = 'lost';
    if (m.lastHeart && (m.phase === 'lost' || m.phase === 'won')) { m.lastHeart = false; PIT.events.emit('match:lastHeart', { on: false }); }
    if (m.phase === 'won' || m.phase === 'lost') this.finish(m);
  },

  finish(m) {
    m.result = {
      stageId: m.stageId, won: m.phase === 'won',
      wavesCleared: m.wavesCleared, heartsLeft: m.hearts, heartsStart: m.heartsStart, kills: m.kills,
    };
    Object.assign(m.result, PIT.progression.recordMatch(m.result));
    m.phase = 'over';
    PIT.events.emit('match:end', m.result);
  },

  /** Player gives up: counts as a loss with waves cleared so far (losses still pay Seeds, per design). */
  quit() { const m = PIT.match; if (m && m.phase !== 'over') { m.phase = 'lost'; this.finish(m); } },
  leave() { PIT.match = null; },
};
