'use strict';
// Loads the design thread's balance.json (inlined by the build as PIT.BALANCE_JSON), fills defaults so the
// rest of the code can trust every field, and builds id lookups.
//
// Source of truth: /mnt/project-files/design/balance.json + the design doc
//   https://claude.ai/artifact/CMDstv8UBpCuB8EeSokYck
// Never hand-edit numbers in code. Change balance.json, `npm run sync`, rebuild.
//
// Read data ONLY through PIT.B:   PIT.B.tower('thornling'), PIT.B.enemy('aphid'), PIT.B.economy …
// Never mutate PIT.B at runtime. Per-match stats are computed by PIT.progression.towerBaseStats()
// and PIT.td.towers.statsFor().
(() => {
  const B = PIT.util.deepClone(PIT.BALANCE_JSON);

  B.economy = Object.assign({
    startSunlight: 150, startHearts: 20, sellRefund: 0.7, waveClearBonus: { base: 20, perWave: 5 },
    callEarlyBonus: 0.1, nextWaveDelay: 8, minDamageFraction: 0.2,
    seedReward: { base: 20, perWave: 3, perStar: 5 }, stars: { 1: 'win', 2: 15, 3: 20 }, loadoutSlots: 4,
    permanentDamagePerLevel: 0.08,
  }, B.economy);
  B.garden = Object.assign({
    startPlots: 4, maxPlots: 12, plotCosts: [], plotCurrency: 'seeds', repeatPlantCostMult: 2, repeatPlantGrowMult: 1.5,
    levelCapBase: 4, levelCapPerPlant: 3, levelCapMax: 10, offlineCapSeconds: 43200, wateringCanWaterPerMinute: 1,
    rainBarrel: { baseWaterPerHour: 10, perLevel: 10, maxLevel: 6, costs: [], currency: 'water' },
  }, B.garden);
  B.research = B.research || [];
  // Map/terrain knobs for src/gen/course.js (cosmetic + playability). Course rules/numbers are in B.courses (design).
  // Multiple entrances + forked routes (Aaron). balance.json courses.entrances (design) wins; procedural.routes overrides these.
  const PIT_ROUTE_DEFAULTS = () => ({   // fallbacks; design spec lives in balance.json courses.entrances
      maxEntrancesByCourse: [[1, 1], [6, 2], [15, 3]],              // [fromCourse, total entrances]
      altEntranceWaveChance: { start: 6, base: 0.15, perCourse: 0.05, max: 0.5 },
      splitWaveChance: { start: 10, base: 0.1, perCourse: 0.04, max: 0.6 },
      forkFromCourse: 8, forkChance: 0.35, maxForks: 1,             // fork = two branches that rejoin
    });
  const userRoutes = B.procedural?.routes;
  B.procedural = Object.assign({
    straightBias: 0.6,          // path prefers long straight runs
    minBuildableNearPath: 30,   // re-roll terrain until at least this many buildable cells sit within 2.5 tiles of the path
    themes: {},                 // per-biome terrain density overrides, see THEME_TERRAIN in course.js
  }, B.procedural);
  // merged key by key so a partial override keeps the other defaults
  B.procedural.routes = Object.assign({}, PIT_ROUTE_DEFAULTS(), userRoutes);

  for (const t of B.towers) {
    t.targets = t.targets || ['ground'];
    t.effects = t.effects || [];
    t.tiers = t.tiers || [];
    t.minRange = t.minRange || 0;
    t.splashRadius = t.projectile?.splashRadius || t.splashRadius || 0;   // kept even when there's no flying projectile
    t.projectile = t.projectile && t.projectile.speed > 0 ? t.projectile : null;   // speed 0 = instant (Snapjaw, Sunburst)
    // attack: 'projectile' (default) | 'aura_pulse' (hits every pest in range, Frostmint) | 'charged_beam' (Sunburst:
    // charges chargeSeconds, then splashes where the target stood when the charge began)
    t.attack = t.attack || 'projectile';
    t.chargeSeconds = t.chargeSeconds || 0;
    if (t.unlockedBy === undefined) t.unlockedBy = null;
  }
  for (const e of B.enemies) {
    e.armor = e.armor || 0;
    e.leak = e.leak ?? 1;
    // traits arrive as strings ("armored") or objects ({type:"regen",…}). Normalise to objects.
    e.traits = (e.traits || []).map((x) => (typeof x === 'string' ? { type: x } : x));
    e.flying = !!(e.flying || e.traits.some((x) => x.type === 'flying'));
    e.isBoss = e.traits.some((x) => x.type === 'boss');
    e.trait = (type) => e.traits.find((x) => x.type === type);
  }
  // Legacy "stage_k" references mean "course k" now that courses are generated.
  const toCourse = (id) => (id == null ? null : String(id).replace(/^stage_/, 'course_'));
  for (const p of B.plants) {
    p.waterPerSecond = p.waterPerSecond ?? (p.waterPerHour || 0) / 3600;
    p.unlockReq = toCourse(p.unlockReq);
  }
  B.stages = B.stages || [];   // design's hand-checked reference courses 1-7 (not used by the game)
  if (!B.courses) throw new Error('balance.json has no "courses" section (course generator spec)');
  for (const s of B.stages) {
    s.sunlightMult = s.sunlightMult ?? 1;
    s.seedMult = s.seedMult ?? 1;
    s.waves.forEach((w, i) => { w.hpWaveMult = w.hpWaveMult ?? 1; w.bonus = w.bonus ?? (B.economy.waveClearBonus.base + B.economy.waveClearBonus.perWave * (i + 1)); });
  }

  const idx = (arr) => PIT.util.byId(arr || []);
  const T = idx(B.towers), E = idx(B.enemies), P = idx(B.plants), R = idx(B.research);
  B.tower = (id) => T[id];
  B.enemy = (id) => E[id];
  B.plant = (id) => P[id];
  // Courses are generated: B.stage(id) is kept as an alias so older code paths keep working.
  B.stage = (id) => PIT.courses.get(id);
  // research: 3 tracks per tower (design + Aaron "upgrades to the actual towers, so they have to make choices"):
  //   power   = permanent level (state.levels, cap from mature plants, Overgrowth past 10)
  //   reach   = rangeMult, special = one stat per tower (entry.stat / perLevel). Levels in state.tracks[researchId].
  B.researchFor = (towerId) => B.research.find((r) => r.towerId === towerId && (!r.track || r.track === 'power'));
  B.tracksFor = (towerId) => B.research.filter((r) => r.towerId === towerId && r.track && r.track !== 'power');
  B.researchItem = (id) => R[id];

  PIT.B = B;
})();
