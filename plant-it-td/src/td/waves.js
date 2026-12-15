'use strict';
// Wave runner. A wave = list of spawn groups {enemy, count, interval, delay}. Each group starts `delay` s after
// the wave starts and spawns `count` pests every `interval` s. Groups run in parallel.
//
// Flow: build phase (before wave 1, waits for the player) -> spawning -> clearing (all spawned, pests alive)
//   -> cleared: pay wave.bonus × sunlightMult -> between (economy.nextWaveDelay s countdown, or player calls early)
//   -> next wave … after the last wave: win. (Courses are infinite instead of an endless mode.)
// Call early: the next wave starts now and that wave's clear bonus gets +callEarlyBonus (design: +10%).
PIT.td.waves = {
  get: (m, i) => m.stage.waves[i] || null,
  total: (m) => m.stage.waves.length,

  start(m) {
    const w = this.get(m, m.waveIndex);
    if (!w) return;
    m.wave = { def: w, t: 0, groups: w.spawns.map((g) => ({ ...g, spawned: 0, next: g.delay })), early: m.calledEarly };
    m.calledEarly = false;
    m.phase = 'spawning';
    PIT.events.emit('match:wave', { index: m.waveIndex, total: this.total(m) });
  },

  callEarly(m) {
    if (m.phase !== 'between' && m.phase !== 'build') return;
    // Wave 1 from the build phase is just "Start"; only skipping a between-wave countdown earns the bonus.
    if (m.phase === 'between') m.calledEarly = true;
    this.start(m);
  },

  update(m, dt) {
    if (m.phase === 'spawning') {
      const W = m.wave; W.t += dt;
      let done = true;
      for (const g of W.groups) {
        while (g.spawned < g.count && W.t >= g.next) {
          PIT.td.enemies.spawn(m, g.enemy, W.def, Math.min(g.lane || 0, (m.grid.entrances || 1) - 1));
          g.spawned++; g.next += g.interval;
        }
        if (g.spawned < g.count) done = false;
      }
      if (done) m.phase = 'clearing';
    }
    if (m.phase === 'clearing' && PIT.td.enemies.aliveCount(m) === 0) {
      // Aaron: "how do they get hearts back?" -> a wave with no leaks restores heartsPerPerfectWave, up to the start.
      const heal = PIT.B.economy.heartsPerPerfectWave || 0;
      if (heal && !m.wave.leaks && m.hearts < m.heartsStart) {
        m.hearts = Math.min(m.heartsStart, m.hearts + heal);
        PIT.events.emit('match:heartRestored', { hearts: m.hearts, amount: heal });
        PIT.td.enemies.lastHeartCheck(m);
      }
      const bonus = Math.round(m.wave.def.bonus * m.stage.sunlightMult * (m.wave.early ? 1 + PIT.B.economy.callEarlyBonus : 1));
      m.sunlight += bonus;
      m.wavesCleared = m.waveIndex + 1;
      PIT.events.emit('match:waveCleared', { index: m.waveIndex, bonus });
      m.waveIndex++;
      if (!this.get(m, m.waveIndex)) { m.phase = 'won'; return; }
      m.phase = 'between';
      m.betweenT = PIT.B.economy.nextWaveDelay;
    }
    if (m.phase === 'between') {
      m.betweenT -= dt;
      if (m.betweenT <= 0) this.start(m);
    }
  },
};
