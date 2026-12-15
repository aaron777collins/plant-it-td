'use strict';
// Enemies (pests). Plain objects in m.enemies; positions in TILE units.
// Enemy: { uid, def, hp, maxHp, d (distance travelled), progress 0..1, x, y, dir, flying, alive, st (statuses),
//          lastHitT, untargetable, burrowClock, reward, isBoss }
PIT.td.enemies = {
  _uid: 1,

  /** HP formula from the design: base × wave.hpWaveMult × stage.hpMult (bosses skip hpWaveMult). */
  spawn(m, enemyId, wave, lane = 0) {
    const def = PIT.B.enemy(enemyId);
    const hpMult = m.stage.hpMult * (def.isBoss ? 1 : wave.hpWaveMult);
    const hp = def.hp * hpMult;
    const e = {
      uid: this._uid++, def, hp, maxHp: hp, d: 0, progress: 0, x: 0, y: 0, dir: 0,
      flying: def.flying, alive: true, st: {}, lastHitT: -99, untargetable: false, burrowClock: 0,
      reward: Math.round(def.reward * m.stage.sunlightMult), isBoss: def.isBoss,
      wobble: Math.random() * Math.PI * 2,   // cosmetic phase for bobbing animation
      lane, route: 0,
    };
    // Pick a route from this entrance; forks alternate so pests split evenly (deterministic per match).
    const rs = m.grid.routesFrom ? m.grid.routesFrom(lane) : [0];
    m.routeTurn = (m.routeTurn || 0) + 1;
    e.route = rs[m.routeTurn % rs.length];
    this.place(m, e);
    m.enemies.push(e);
    PIT.events.emit('td:spawn', { enemy: e });
    return e;
  },

  place(m, e) {
    const R = m.grid.routes?.[e.route];
    const len = e.flying ? (R?.flyLen ?? m.grid.flyLen) : (R?.len ?? m.grid.pathLen);
    const p = e.flying ? m.grid.flyPointAt(e.d, e.route) : m.grid.pointAt(e.d, e.route);
    e.x = p.x; e.y = p.y; e.dir = p.dir; e.progress = e.d / len;
  },

  kill(m, e, src) {
    if (!e.alive) return;
    e.alive = false;
    m.sunlight += e.reward;
    m.kills++;
    if (src) src.kills = (src.kills || 0) + 1;
    PIT.events.emit('td:kill', { enemy: e, reward: e.reward });
  },

  leak(m, e) {
    e.alive = false;
    m.hearts = Math.max(0, m.hearts - e.def.leak);
    if (m.wave) m.wave.leaks = (m.wave.leaks || 0) + 1;   // a perfect wave (0 leaks) restores a heart (waves.js)
    PIT.events.emit('td:leak', { enemy: e, hearts: e.def.leak });
    this.lastHeartCheck(m);
  },

  /** economy.lastHeartWarning: 'match:lastHeart' {on} when hearts reach 1 / leave 1. The sound thread repeats a
   *  two-tone warning chime every 4 s while on; the HUD shows strings hud.lastHeart. */
  lastHeartCheck(m) {
    if (!PIT.B.economy.lastHeartWarning) return;
    const on = m.hearts === 1;
    if (on !== !!m.lastHeart) { m.lastHeart = on; PIT.events.emit('match:lastHeart', { on }); }
  },

  update(m, dt) {
    for (const e of m.enemies) {
      if (!e.alive) continue;
      PIT.td.effects.tick(m, e, dt);
      if (!e.alive) continue;

      // Trait: regen {amount (fraction of max HP per s), delay (s without being hit)}
      const regen = e.def.trait('regen');
      if (regen && m.t - e.lastHitT >= regen.delay) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * regen.amount * dt);

      // Trait: burrow {every, duration}: untargetable but keeps moving.
      const burrow = e.def.trait('burrow');
      if (burrow) {
        e.burrowClock += dt;
        const cyc = e.burrowClock % (burrow.every + burrow.duration);
        const down = cyc >= burrow.every;
        if (down !== e.untargetable) PIT.events.emit('td:burrow', { enemy: e, down });
        e.untargetable = down;
      }

      e.d += e.def.speed * PIT.td.effects.speedMult(e) * dt;
      this.place(m, e);
      if (e.progress >= 1) this.leak(m, e);
    }
    // Compact dead enemies (keep the array small; projectiles hold refs and check .alive).
    if (m.enemies.length > 64 && m.enemies.some((e) => !e.alive)) m.enemies = m.enemies.filter((e) => e.alive);
  },

  aliveCount: (m) => m.enemies.reduce((n, e) => n + (e.alive ? 1 : 0), 0),
};
