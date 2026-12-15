#!/usr/bin/env node
// Balance simulator: plays every stage headlessly with simple bots and prints outcomes.
//   node tools/balance-sim.mjs                 sample courses (1..30), all bots, permanent level 1 and 10
//   node tools/balance-sim.mjs 1-10 day1       courses 1 to 10 / one bot   (also "3", "1,5,20")
//   --tracks                                   max every Reach/Special track (Power = the level column)
//   --early                                    bots call every wave early (default: wait the countdown)
// Bots are deliberately simple (no human placement skill), so treat results as a FLOOR:
// if the "mixed" bot clears a stage at the intended progression point, humans will too.
// Output columns: stage, bot, perm level, result, waves cleared, hearts left, seeds, match length.
import { loadGame, runMatch } from './harness.mjs';

const args = process.argv.slice(2);
const EARLY = args.includes('--early');   // call every wave early (harder: waves overlap)
const TRACKS = args.includes('--tracks'); // also max every Reach/Special track (design: they carry past course 10)
// Courses: "1-10", "1,5,20" or a single number. Default samples the curve.
const parseCourses = (s) => s.split(',').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const [courseArg, onlyBot] = args.filter((a) => !a.startsWith('--'));
const COURSES = courseArg ? parseCourses(courseArg.replace(/^(course|stage)_/, '')) : [1, 2, 3, 5, 7, 10, 15, 20, 30];

// TODO(sim): bots should also buy Reach/Special tracks (progression.buyTrack) and pick lanes on multi-entrance courses.
/** Score each buildable tile by how many path samples are inside the tower's range ring. */
function bestTile(m, P, towerId) {
  const s = P.td.towers.statsFor(towerId, 1);
  const r2 = s.range * s.range, mr2 = (s.minRange || 0) ** 2;
  let best = null, bestScore = 0;
  for (let y = 0; y < m.grid.H; y++) for (let x = 0; x < m.grid.W; x++) {
    if (!m.grid.buildable(x, y)) continue;
    let sc = 0;
    // every route (extra entrances, forks), weighted by how many routes share the sample (shared trunk counts more)
    const routes = m.grid.routes || [{ len: m.grid.pathLen, flyLen: m.grid.flyLen }];
    routes.forEach((R, ri) => {
      for (let d = 0; d < R.len; d += 0.5) {
        const p = m.grid.pointAt(d, ri), dd = (p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2;
        if (dd <= r2 && dd >= mr2) sc += 1 / routes.length;
      }
      // Anti-air towers also value covering the flyers' straight entrance→gate line (as a human would).
      if (s.targets.includes('air')) for (let d = 0; d < R.flyLen; d += 0.5) {
        const p = m.grid.flyPointAt(d, ri), dd = (p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2;
        if (dd <= r2 && dd >= mr2) sc += 0.75 / routes.length;
      }
    });
    // prefer coverage near the exit a little (last line of defence)
    if (sc > bestScore) { bestScore = sc; best = [x, y]; }
  }
  return best;
}

// Each bot declares its loadout (max 4 slots until stage 5 unlocks a 5th). The bot only places towers in m.loadout,
// and skips a build-order step it cannot do (not in loadout / no tile) instead of stalling.
const tryPlace = (m, P, id) => { if (!m.loadout.includes(id)) return 'skip'; const t = bestTile(m, P, id); if (!t) return 'skip'; return P.td.towers.place(m, id, ...t) ? 'ok' : 'wait'; };
const BOTS = {
  thornling_only(m, P) {
    if (m.sunlight >= 50) { const t = bestTile(m, P, 'thornling'); if (t) P.td.towers.place(m, 'thornling', ...t); }
  },
  /** Day-1 player: only Thornling + Frostmint (one Frostmint per 3 Thornlings), upgrades Thornlings when rich. */
  day1(m, P) {
    m._bi = m._bi || 0;
    const want = m._bi % 4 === 3 ? 'frostmint' : 'thornling';
    const upg = m.towers.find((t) => t.id === 'thornling' && P.td.towers.upgradeCost(t) != null);
    if (m.towers.length >= 6 && upg && m._bi % 3 === 2 && m.sunlight >= P.td.towers.upgradeCost(upg)) { P.td.towers.upgrade(m, upg); m._bi++; return; }
    if (m.sunlight >= P.td.towers.placeCost(want) && tryPlace(m, P, want) !== 'wait') m._bi++;
  },
  /** Mixed: cycles a build order (towers not in its loadout are skipped) that answers swarms, armor, slugs, flyers; upgrades when 3+ towers exist. */
  mixed(m, P) {
    const order = ['thornling', 'frostmint', 'spore_puffer', 'thornling', 'sunburst_daisy', 'snapjaw', 'spore_puffer', 'pinecone_mortar', 'thornling'];
    m._bi = m._bi || 0;
    const want = order[m._bi % order.length];
    const upg = m.towers.length >= 3 && m.towers.reduce((a, t) => (P.td.towers.upgradeCost(t) != null && (!a || P.td.towers.upgradeCost(t) < P.td.towers.upgradeCost(a)) ? t : a), null);
    if (upg && m._bi % 2 === 1 && m.sunlight >= P.td.towers.upgradeCost(upg)) { P.td.towers.upgrade(m, upg); m._bi++; return; }
    if (!m.loadout.includes(want)) { m._bi++; return; }
    if (m.sunlight >= P.td.towers.placeCost(want) && tryPlace(m, P, want) !== 'wait') m._bi++;
  },
};
BOTS.thornling_only.loadout = ['thornling'];
BOTS.day1.loadout = ['thornling', 'frostmint'];
BOTS.mixed.loadout = ['thornling', 'frostmint', 'spore_puffer', 'snapjaw'];   // 4 slots: dps, slow, poison, armor break
BOTS.mixed_splash = BOTS.mixed.bind(null);
BOTS.mixed_splash.loadout = ['thornling', 'frostmint', 'sunburst_daisy', 'pinecone_mortar'];

const rows = [];
for (const permLevel of [1, 10]) {
  for (const n of COURSES) {
    const stage = { id: 'course_' + n };
    for (const [name, bot] of Object.entries(BOTS)) {
      if (onlyBot && name !== onlyBot) continue;
      const P = loadGame();
      P.state = P.storage.fresh();
      P.B.towers.forEach((t) => { P.progression.unlockTower(t.id); P.state.levels[t.id] = permLevel; });
      if (TRACKS) for (const r of P.B.research) if (r.track && r.track !== 'power') P.state.tracks[r.id] = r.maxLevel;
      const m = runMatch(P, stage.id, bot, { callEarly: EARLY });
      rows.push({ stage: stage.id, bot: name, lvl: permLevel, result: m.result.won ? 'WIN' : 'lose', waves: m.wavesCleared,
        hearts: m.hearts, stars: m.result.stars, seeds: m.result.seeds, secs: Math.round(m.t) });
    }
  }
}
console.table(rows);
