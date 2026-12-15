#!/usr/bin/env node
// Self-test: data validation, map paths, save round-trip, offline math, and a full headless match per stage.
// Run: npm run check   (exit code 1 on failure). Add a test whenever you fix a bug.
import { loadGame, runMatch } from './harness.mjs';

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ok   ' : '  FAIL ') + msg); if (!cond) fails++; };

const PIT = loadGame();
console.log('data');
const errs = PIT.validate(PIT.B);
ok(errs.length === 0, 'balance.json validates' + (errs.length ? ':\n    ' + errs.join('\n    ') : ''));

console.log('generated courses');
{
  const N = 1000, bad = [];
  let minPath = 1e9, maxPath = 0, minBuild = 1e9, waterCells = 0;
  const t0 = Date.now();
  for (let n = 1; n <= N; n++) {
    try {
      const c = PIT.courses.get(n), g = PIT.td.grid.create(c);
      minPath = Math.min(minPath, g.path.length); maxPath = Math.max(maxPath, g.path.length);
      let build = 0;
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        if (c.rows[y][x] === '~') waterCells++;
        if (g.buildable(x, y) && g.path.some((p) => (p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2 <= 6.25)) build++;
      }
      minBuild = Math.min(minBuild, build);
      if (c.waves.length !== PIT.B.courses.wavesPerCourse) bad.push(`${n}: ${c.waves.length} waves`);
      if (!c.waves.at(-1).spawns.some((s) => PIT.B.enemy(s.enemy).isBoss)) bad.push(`${n}: last wave has no boss`);
    } catch (e) { bad.push(`${n}: ${e.message}`); }
  }
  ok(bad.length === 0, `${N} courses generate, parse, and end in a boss wave (${Date.now() - t0} ms)` + (bad.length ? ':\n    ' + bad.slice(0, 10).join('\n    ') : ''));
  ok(minPath >= PIT.B.courses.map.pathTiles[0] && maxPath <= PIT.B.courses.map.pathTiles[1] + 1, `path length ${minPath}..${maxPath} tiles`);
  ok(minBuild >= 20, `every course has >= 20 buildable tiles near the path (min ${minBuild})`);
  ok(waterCells > 0, 'terrain: water appears');
  const a = JSON.stringify(PIT.courses.get(37)); PIT.courses.clearCache();
  ok(a === JSON.stringify(PIT.courses.get(37)), 'course 37 is identical after regenerating (deterministic)');
  ok(PIT.courses.get(2).hpMult > PIT.courses.get(1).hpMult, 'difficulty rises with course number');
}

console.log('save');
PIT.state = PIT.storage.fresh();
ok(PIT.state.garden.plots.some((p) => p.plantId === 'thornling' && p.mature), 'starter Thornling plot is mature');
ok(PIT.progression.isUnlocked('thornling'), 'Thornling unlocked at start');
const code = PIT.storage.exportText();
const back = PIT.storage.importText(code);
ok(JSON.stringify(back) === JSON.stringify(PIT.state), 'export/import round-trip is lossless');
ok(PIT.storage.migrate({ wallet: { seeds: 5 } }).garden.plots.length === PIT.B.garden.startPlots, 'migrate fills missing keys');
let threw = false; try { PIT.storage.importText('not a save'); } catch (_) { threw = true; }
ok(threw, 'garbage import throws (UI shows an error instead of wiping the save)');

console.log('garden');
PIT.state = PIT.storage.fresh();
PIT.state.wallet.seeds = 30;
const empty = PIT.state.garden.plots.findIndex((p) => !p.plantId);
ok(PIT.garden.plant(empty, 'frostmint'), 'plant Frostmint for 30 seeds');
ok(PIT.state.wallet.seeds === 0, 'seeds spent');
ok(!PIT.garden.plant(empty, 'frostmint'), 'cannot plant in an occupied plot');
ok(Math.round(PIT.garden.packet('frostmint').seedCost) === 60, 'second Frostmint costs 2x');
PIT.state.garden.plots[empty].plantedAt -= 60 * 3600e3;   // matured long ago (before the away window)
PIT.garden.updateMaturity();
ok(PIT.progression.isUnlocked('frostmint'), 'mature Frostmint unlocks the tower');
ok(PIT.progression.levelCap('frostmint') === 7, 'level cap 4 + 3x1 = 7');
// offline: away longer than the cap. Rate = barrel 10/h + thornling 6/h + frostmint 8/h = 24/h -> 288 water.
// The credited window is the FIRST 12h after leaving (the garden "fills up" then stops), so a plant that
// matured late in the absence earns less. Design formula rate × min(away, cap) is the same when nothing changes.
PIT.state.wallet.water = 0;
// Cap comes from balance.json garden.offlineCapSeconds (Aaron: 24 h). Away for cap + 12 h; expect rate × cap.
const capH = PIT.B.garden.offlineCapSeconds / 3600;
PIT.state.lastSeen = Date.now() - (capH + 12) * 3600e3;
const away = PIT.offline.apply();
ok(Math.abs(away.water - 24 * capH) < 1, `offline ${capH + 12}h capped to ${capH}h = ~${24 * capH} water (got ${away.water.toFixed(1)})`);

console.log('infinite progression');
{
  PIT.state = PIT.storage.fresh();
  const O = PIT.B.infinite.overgrowth;
  PIT.state.levels.thornling = 10;
  ok(PIT.progression.levelCost('thornling') === null, 'level 11 locked with only 1 mature Thornling');
  PIT.state.garden.plots[1] = { plantId: 'thornling', plantedAt: 0, growSeconds: 1, mature: true };
  ok(PIT.progression.levelCap('thornling') === Infinity, 'Overgrowth opens with 2 mature Thornlings');
  ok(PIT.progression.levelCost('thornling') === Math.round(O.costBase * O.costGrowth), `level 11 costs ${Math.round(O.costBase * O.costGrowth)} Water`);
  PIT.state.levels.thornling = 12;
  const m10 = 1 + PIT.B.researchFor('thornling').perLevel * 9;
  ok(Math.abs(PIT.progression.damageMultFromLevel('thornling') - m10 * O.damageMultPerLevel ** 2) < 1e-9, 'level 12 damage = level-10 mult × 1.04²');
  const r0 = PIT.garden.waterRate();
  PIT.state.wallet.seeds = 1e6; PIT.garden.buyCompost();
  ok(Math.abs(PIT.garden.waterRate() / r0 - (1 + PIT.B.infinite.compost.waterRateMultPerLevel)) < 1e-9, 'Compost level 1 = +10% Water rate');
  ok(PIT.garden.compostNextCost() === Math.round(PIT.B.infinite.compost.costBase * PIT.B.infinite.compost.costGrowth), 'Compost level 2 cost');
  ok(PIT.courses.get(10).bloom && PIT.courses.get(10).seedMult > PIT.courses.get(11).seedMult, 'course 10 is a Bloom course (×2 Seeds)');
  ok(PIT.courses.get(1).unlocks === 'plant:spore_puffer', 'course 1 milestone unlocks Spore Puffer');
}

console.log('rewards (design doc examples)');
ok(PIT.progression.seedReward({ stageId: 'course_1', wavesCleared: 10, stars: 3 }) === 65, 'course 1 3-star win = 65 seeds');
ok(PIT.progression.seedReward({ stageId: 'course_1', wavesCleared: 4, stars: 0 }) === 32, 'course 1 loss on wave 5 = 32 seeds');
ok(PIT.progression.starsFor(true, 20) === 3 && PIT.progression.starsFor(true, 15) === 2 && PIT.progression.starsFor(true, 3) === 1, 'star thresholds');

console.log('entrances, forks, hearts, spore cloud, research tracks');
{
  const want = (n) => PIT.B.courses.entrances?.maxEntrancesByCourse?.reduce((v, [f, k]) => (n >= f ? k : v), 1) ?? 1;
  let miss = 0, forks = 0, laneErr = 0;
  for (let n = 1; n <= 300; n++) {
    const c = PIT.courses.get(n), g = PIT.td.grid.create(c);
    if (c.entrances !== want(n)) miss++;
    if (c.routes.filter((r) => r.entrance === 0).length > 1) forks++;
    if (n <= 5 && c.routes.length !== 1) laneErr++;
    for (const w of c.waves) for (const s of w.spawns) if (s.lane >= c.entrances) laneErr++;
    for (const r of g.routes) if (r.path.length < 6) laneErr++;
  }
  ok(miss === 0, `every course has the design's entrance count (courses 1-5: 1, 6+: 2, 15+: 3); missing on ${miss}`);
  ok(laneErr === 0, `courses 1-5 single route; wave lanes valid (${laneErr} errors)`);
  ok(forks > 20, `forks appear from course 8 (${forks} of 300 courses)`);
  PIT.state = PIT.storage.fresh();
  const m = PIT.td.match.start(1);
  m.hearts = 15; m.wave = { def: m.stage.waves[0], leaks: 0, groups: [], early: false }; m.phase = 'clearing'; m.waveIndex = 0;
  PIT.td.waves.update(m, 0.03);
  ok(m.hearts === 15 + (PIT.B.economy.heartsPerPerfectWave || 0), `perfect wave restores a heart (hearts ${m.hearts})`);
  let lh = null; PIT.events.on('match:lastHeart', ({ on }) => (lh = on));
  m.hearts = 2; PIT.td.enemies.leak(m, { def: { leak: 1 }, alive: true });
  ok(lh === true, 'last heart fires match:lastHeart {on:true}');
  // spore cloud: shot leaves a zone that adds poison stacks
  PIT.state.unlocked.towers.push('spore_puffer');
  const sp = PIT.td.towers.statsFor('spore_puffer', 1);
  const tw = { id: 'spore_puffer', stats: sp, x: 0, y: 0 };
  PIT.td.projectiles.impact(m, tw, null, 3, 3);
  ok(m.clouds.length === 1 && Math.abs(m.clouds[0].r - 0.6) < 1e-9, 'Spore Puffer shot leaves a 0.6-radius cloud');
  // research tracks
  const reach = PIT.B.tracksFor('thornling').find((r) => r.track === 'reach');
  const r0 = PIT.td.towers.statsFor('thornling', 1).range;
  PIT.state.wallet.water = 1e6; PIT.progression.buyTrack(reach.id); PIT.progression.buyTrack(reach.id);
  ok(Math.abs(PIT.td.towers.statsFor('thornling', 1).range - r0 * (1 + 2 * reach.perLevel)) < 1e-9, 'Reach track: +5% range per level');
  const sp2 = PIT.B.tracksFor('spore_puffer').find((r) => r.track === 'special');
  PIT.progression.buyTrack(sp2.id);
  const cl = PIT.td.towers.statsFor('spore_puffer', 1).effects.find((f) => f.type === 'spore_cloud');
  ok(Math.abs(cl.radius - 0.7) < 1e-9 && Math.abs(cl.duration - 1.8) < 1e-9, 'Spore Load: cloud radius +0.1, duration +0.3 s');
}

console.log('match sim (greedy Thornling spam, smoke test only; see balance-sim for real numbers)');
const greedy = (m, P) => {
  if (m.sunlight < 50) return;
  // place on the buildable tile with the most path tiles within range 3
  let best = null, bestScore = -1;
  for (let y = 0; y < m.grid.H; y++) for (let x = 0; x < m.grid.W; x++) {
    if (!m.grid.buildable(x, y)) continue;
    let s = 0; for (const p of m.grid.path) if ((p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2 <= 9) s++;
    if (s > bestScore) { bestScore = s; best = [x, y]; }
  }
  if (best) P.td.towers.place(m, 'thornling', best[0], best[1]);
};
for (const n of [1, 2, 3, 5, 8, 13, 21]) {
  const s = { id: 'course_' + n };
  PIT.state = PIT.storage.fresh();
  try {
    const m = runMatch(PIT, s.id, greedy, { loadout: ['thornling'] });
    ok(m.phase === 'over', `${s.id}: finished (${m.result.won ? 'won' : 'lost'} at wave ${m.wavesCleared}, ${m.hearts} hearts, ${Math.round(m.t)}s, +${m.result.seeds} seeds)`);
  } catch (e) { ok(false, `${s.id}: crashed ${e.stack}`); }
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
