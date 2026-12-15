'use strict';
// Target selection. Each tower has a mode the player can cycle in the tower panel.
//   first  = furthest along the path (default; best for most towers)
//   last   = least far along
//   strong = highest current HP
//   close  = nearest to the tower
// Rules: respects tower.targets (ground/air), range and minRange; skips burrowed (untargetable) enemies.
PIT.td.targeting = {
  MODES: ['first', 'last', 'strong', 'close'],

  canTarget(tower, e) {
    if (!e.alive || e.untargetable) return false;
    const T = tower.stats.targets;
    if (e.flying ? !T.includes('air') : !T.includes('ground')) return false;
    const d2 = PIT.util.dist2(tower.x, tower.y, e.x, e.y);
    const r = tower.stats.range, mr = tower.stats.minRange || 0;
    return d2 <= r * r && d2 >= mr * mr;
  },

  pick(m, tower, count = 1) {
    const cands = m.enemies.filter((e) => this.canTarget(tower, e));
    if (!cands.length) return [];
    const key = {
      first: (e) => -e.progress,
      last: (e) => e.progress,
      strong: (e) => -e.hp,
      close: (e) => PIT.util.dist2(tower.x, tower.y, e.x, e.y),
    }[tower.mode] || ((e) => -e.progress);
    cands.sort((a, b) => key(a) - key(b));
    return cands.slice(0, count);
  },

  /** Enemies within radius of a point (splash). */
  inRadius(m, x, y, r, { air = true, ground = true } = {}) {
    const r2 = r * r;
    return m.enemies.filter((e) => e.alive && !e.untargetable && (e.flying ? air : ground) && PIT.util.dist2(x, y, e.x, e.y) <= r2);
  },
};
