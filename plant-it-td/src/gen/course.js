'use strict';
// =====================================================================================================
//  COURSE GENERATOR: infinite, deterministic courses (Aaron: "generate the courses dynamically, it's basically infinite").
//
//  PIT.courses.get(n)  -> Course for course number n (1, 2, 3, … no upper bound). Same n = same course for every
//                         player and every visit (seeded from n + SALT). Cached.
//  PIT.courses.id(n)   -> 'course_<n>'   (save keys, stage records)   PIT.courses.num('course_7') -> 7
//
//  Course = { id, n, name, theme, seed, rows (MAP_ROWS strings of MAP_COLS chars), pathLength, hpMult, sunlightMult,
//             seedMult, unlocks, waves[], entrances, routes[] }
//  routes[i] = { entrance (0 = main spawn), cells: [{x,y}] from that entrance's S to the single E }. routes[0] is the
//  main path. Extra entrances join the main path partway; forks leave it and rejoin later (Aaron: "multiple entrances,
//  but not every round … make it harder as we go … can also have multiple routes"). Each wave group has a `lane`
//  (entrance index); a pest picks one of the routes from its lane.  Ramp knobs: balance.procedural.routes.
//  The layout uses the same chars as before plus terrain:
//     .  grass   *  decor grass: flowers/tall grass/mushrooms/pebbles (buildable)   ,  sand   :  stone (buildable)
//     #  path    S  spawn (edge)   E  exit / garden gate (edge)
//     ~  water (not buildable)   x  rock/boulders (blocked)   b  bush/tree/stump/log (blocked)
//  Rules + numbers: balance.json → "courses" (design thread's spec: scaling curves, wave budget, pest pool, themes,
//  biomes, milestones, Bloom courses). Map/terrain knobs (ours): balance.procedural, defaults in data/balance.js.
// =====================================================================================================
PIT.MAP_COLS = 16;
PIT.MAP_ROWS = 10;

PIT.courses = (() => {
  const SALT = 0x5eed;   // change = every course in the game changes. Never change after release.
  const cache = new Map();
  const P = () => PIT.B.procedural;

  // ---------- helpers ----------
  const hash = (n) => { let h = (n ^ SALT) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); return (h ^ (h >>> 16)) >>> 0; };
  /** Smooth 2D value noise in [0,1], seeded. Used for terrain blobs. */
  function makeNoise(rng, scale) {
    const g = [];
    const GW = Math.ceil(PIT.MAP_COLS / scale) + 2, GH = Math.ceil(PIT.MAP_ROWS / scale) + 2;
    for (let i = 0; i < GW * GH; i++) g.push(rng.next());
    const at = (x, y) => g[y * GW + x];
    const sm = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
      const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
      return a + (b - a) * ty;
    };
  }

  // ---------- path ----------
  /** Self-avoiding walk from a left/top edge cell to a right/bottom edge cell. Path cells never touch each other
   *  except consecutively (so grid.js can walk it unambiguously and towers fit between parallel runs). */
  function genPath(rng, minLen, maxLen) {
    const W = PIT.MAP_COLS, H = PIT.MAP_ROWS;
    const inner = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
    for (let attempt = 0; attempt < 200; attempt++) {
      // start on the left edge (70%) or top edge; exit on the right or bottom edge
      const start = rng.chance(0.7) ? { x: 0, y: rng.int(1, H - 2) } : { x: rng.int(1, W - 3), y: 0 };
      const exitEdges = rng.chance(0.65) ? ['e'] : ['s', 'e'];
      const isExit = (x, y) => (exitEdges.includes('e') && x === W - 1 && y > 0 && y < H - 1) || (exitEdges.includes('s') && y === H - 1 && x > 1 && x < W - 1);
      const path = [start];
      const used = new Set([start.x + ',' + start.y]);
      const touches = (x, y, from) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const k = (x + dx) + ',' + (y + dy); return used.has(k) && k !== from.x + ',' + from.y;
      });
      let steps = 0, dir = start.x === 0 ? [1, 0] : [0, 1];
      const straightBias = P().straightBias;
      const dfs = (cur) => {
        if (++steps > 4000) return false;
        const dirs = [[1, 0], [0, 1], [0, -1], [-1, 0]];
        // prefer going straight (long runs read better), else random turn
        const order = rng.chance(straightBias) ? [dir, ...dirs.filter((d) => d !== dir)] : dirs.slice();
        const keep = order[0] === dir ? 1 : 0;   // if going straight first, shuffle only the rest
        for (let i = order.length - 1; i > keep; i--) { const j = rng.int(keep, i); [order[i], order[j]] = [order[j], order[i]]; }
        for (const d of order) {
          const nx = cur.x + d[0], ny = cur.y + d[1], k = nx + ',' + ny;
          if (used.has(k) || touches(nx, ny, cur)) continue;
          const len = path.length + 1;
          if (isExit(nx, ny)) {
            if (len < minLen) continue;
            path.push({ x: nx, y: ny }); return true;
          }
          if (!inner(nx, ny) || len >= maxLen) continue;
          path.push({ x: nx, y: ny }); used.add(k);
          const saved = dir; dir = d;
          if (dfs({ x: nx, y: ny })) return true;
          dir = saved; path.pop(); used.delete(k);
        }
        return false;
      };
      if (dfs(start)) return path;
    }
    throw new Error('course path generation failed');  // never seen in selftest (1000 courses); keeps us honest
  }

  // TODO(bridges): let genPath cross water: paint a stream after the path, mark crossed path cells as grid.bridges and
  //   draw tile_bridge_h|v_<mask>. See docs/TODO.md Phase 2 "Bridges".
  // TODO(forks): forks land on ~20% of courses >= 8 (design wants 35%); see docs/TODO.md Phase 2.
  // ---------- extra entrances + forks ----------
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  /** Cheapest wiggly link (random cell weights) from any start cell to any goal cell through cells that touch no
   *  existing path. starts: [{x,y}], isGoal(x,y) -> truthy. Returns [{x,y}] or null. */
  function link(rng, used, starts, isGoal, okInterior) {
    const W = PIT.MAP_COLS, H = PIT.MAP_ROWS, key = (x, y) => y * W + x;
    const wt = Array.from({ length: W * H }, () => 1 + rng.next() * 2.5);
    const dist = new Map(), prev = new Map(), open = [];
    for (const s of starts) { dist.set(key(s.x, s.y), wt[key(s.x, s.y)]); open.push(s); }
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (dist.get(key(open[i].x, open[i].y)) < dist.get(key(open[bi].x, open[bi].y))) bi = i;
      const c = open.splice(bi, 1)[0], ck = key(c.x, c.y);
      if (isGoal(c.x, c.y)) { const out = [c]; let k = ck; while (prev.has(k)) { k = prev.get(k); out.unshift({ x: k % W, y: Math.floor(k / W) }); } return out; }
      for (const [dx, dy] of N4) {
        const nx = c.x + dx, ny = c.y + dy, nk = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || used.has(nx + ',' + ny)) continue;
        if (!okInterior(nx, ny) && !isGoal(nx, ny)) continue;
        const nd = dist.get(ck) + wt[nk];
        if (nd < (dist.get(nk) ?? Infinity)) { if (!dist.has(nk)) open.push({ x: nx, y: ny }); dist.set(nk, nd); prev.set(nk, ck); }
      }
    }
    return null;
  }
  /** Path cells only touch their neighbours in the list (no 2x2 blobs / side-by-side runs). */
  const clean = (cells) => cells.every((a, i) => cells.every((b, j) => Math.abs(i - j) <= 1 || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1));

  /** Returns { entrances: [{cells (S..join, exclusive of the main cell), join}], forks: [{i, j, cells}] }. */
  function genRoutes(rng, main, n) {
    const R = routeRules(), W = PIT.MAP_COLS, H = PIT.MAP_ROWS, L = main.length;
    const used = new Set(main.map((p) => p.x + ',' + p.y));
    const idx = new Map(main.map((p, i) => [p.x + ',' + p.y, i]));
    const pathNb = (x, y) => N4.map(([dx, dy]) => (x + dx) + ',' + (y + dy)).filter((k) => used.has(k));
    const inner = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
    const free = (x, y) => inner(x, y) && !used.has(x + ',' + y) && pathNb(x, y).length === 0;
    const upTo = (steps) => steps.reduce((v, [from, k]) => (n >= from ? k : v), 0);
    const out = { entrances: [], forks: [] };
    const junction = new Set();   // main indices already used as a junction (keep them apart)
    const nearJunction = (i) => [...junction].some((j) => Math.abs(j - i) < 3);

    // Extra entrances: from an edge cell (left/top/bottom, away from other spawns) to a side of the main path.
    // Design: the entrance count is fixed per course band (not a chance). Several tries each; a map that can't fit
    // one simply has fewer (rare; selftest counts them).
    const maxE = Math.max(0, upTo(R.maxEntrancesByCourse) - 1);
    for (let k = 0, tries = 0; out.entrances.length < maxE && tries < 8 * maxE; tries++) {
      const spawns = [main[0], ...out.entrances.map((e) => e.cells[0])];
      const starts = [];
      for (let y = 1; y < H - 1; y++) starts.push({ x: 0, y });
      for (let x = 1; x < W - 3; x++) { starts.push({ x, y: 0 }); starts.push({ x, y: H - 1 }); }
      const ok = starts.filter((s) => !used.has(s.x + ',' + s.y) && pathNb(s.x, s.y).length === 0 && spawns.every((p) => Math.abs(p.x - s.x) + Math.abs(p.y - s.y) >= 5));
      if (!ok.length) break;
      const pick = [ok[rng.int(0, ok.length - 1)]];
      const lo = Math.floor(L * 0.3), hi = Math.floor(L * 0.75);
      const goal = (x, y) => { if (!inner(x, y) || used.has(x + ',' + y)) return false; const nb = pathNb(x, y); if (nb.length !== 1) return false; const i = idx.get(nb[0]); return i != null && i >= lo && i <= hi && !nearJunction(i); };
      const cells = link(rng, used, pick, goal, free);
      if (!cells || cells.length < 3 || !clean(cells)) continue;
      const end = cells[cells.length - 1], join = idx.get(pathNb(end.x, end.y)[0]);
      cells.forEach((c) => used.add(c.x + ',' + c.y)); junction.add(join);
      out.entrances.push({ cells, join });
    }
    // Forks: leave main at i, rejoin at j (j - i >= 5); pests split between the two.
    const maxF = n >= R.forkFromCourse ? R.maxForks : 0;
    for (let k = 0; k < maxF; k++) {
      if (!rng.chance(R.forkChance)) break;
      let done = false;
      for (let tries = 0; tries < 16 && !done; tries++) {
        const i = rng.int(Math.floor(L * 0.12), Math.floor(L * 0.6));
        if (nearJunction(i)) continue;
        const a = main[i];
        const starts = N4.map(([dx, dy]) => ({ x: a.x + dx, y: a.y + dy })).filter((c) => inner(c.x, c.y) && !used.has(c.x + ',' + c.y) && pathNb(c.x, c.y).length === 1);
        if (!starts.length) continue;
        const goal = (x, y) => { if (!inner(x, y) || used.has(x + ',' + y)) return false; const nb = pathNb(x, y); if (nb.length !== 1) return false; const j = idx.get(nb[0]); return j != null && j >= i + 5 && j <= L - 3 && !nearJunction(j); };
        const cells = link(rng, used, starts, goal, free);
        if (!cells || cells.length < 3 || !clean(cells)) continue;
        const end = cells[cells.length - 1], j = idx.get(pathNb(end.x, end.y)[0]);
        cells.forEach((c) => used.add(c.x + ',' + c.y)); junction.add(i); junction.add(j);
        out.forks.push({ i, j, cells }); done = true;
      }
    }
    return out;
  }

  /** All routes: each entrance × (no fork | each fork that starts after it joins). */
  function buildRoutes(main, extra) {
    const L = main.length, routes = [];
    const ents = [{ prefix: [], join: 0 }, ...extra.entrances.map((e) => ({ prefix: e.cells, join: e.join }))];
    ents.forEach((en, ei) => {
      routes.push({ entrance: ei, cells: [...en.prefix, ...main.slice(en.join)] });
      for (const f of extra.forks) if (f.i > en.join) routes.push({ entrance: ei, cells: [...en.prefix, ...main.slice(en.join, f.i + 1), ...f.cells, ...main.slice(f.j, L)] });
    });
    return routes;
  }

  /** Route rules: design spec balance.courses.entrances, with our fallbacks in balance.procedural.routes. */
  function routeRules() {
    const D = PIT.B.courses?.entrances || {}, F = P().routes;
    return {
      maxEntrancesByCourse: D.maxEntrancesByCourse || F.maxEntrancesByCourse,
      altEntranceWaveChance: D.altEntranceWaveChance || F.altEntranceWaveChance,
      splitWaveChance: D.splitWaveChance || F.splitWaveChance,
      forkFromCourse: D.routes?.forkFromCourse ?? F.forkFromCourse,
      forkChance: D.routes?.forkChance ?? F.forkChance,
      maxForks: D.routes?.maxForks ?? F.maxForks,
    };
  }
  const rampChance = (r, n) => (!r || n < r.start ? 0 : Math.min(r.max, r.base + r.perCourse * (n - r.start)));

  /** Lanes per wave (design: from course 6 a wave may come from the other entrance; from 10 a wave may split
   *  across entrances at once). Each group gets `lane` = entrance index; wave.lanes lists the ones used. */
  function assignLanes(rng, waves, k, n) {
    const R = routeRules();
    waves.forEach((w) => {
      const boss = w.spawns.some((g) => PIT.B.enemy(g.enemy)?.isBoss);
      let lanes = [0];
      if (k > 1) {
        if (rng.chance(rampChance(R.splitWaveChance, n))) {   // split: every entrance at once, budget × splitBudgetMult
          lanes = Array.from({ length: k }, (_, i) => i);
          const mult = PIT.B.courses?.entrances?.splitBudgetMult ?? 1;
          if (mult !== 1) w.spawns.forEach((g) => { if (!PIT.B.enemy(g.enemy)?.isBoss) g.count = Math.max(1, Math.round(g.count * mult)); });
          w.split = true;
        }
        else if (!boss && rng.chance(rampChance(R.altEntranceWaveChance, n))) lanes = [rng.int(1, k - 1)];  // alternate
      }
      w.spawns.forEach((g, gi) => { g.lane = PIT.B.enemy(g.enemy)?.isBoss ? 0 : lanes[gi % lanes.length]; });
      w.lanes = [...new Set(w.spawns.map((g) => g.lane))].sort();
    });
  }

  // ---------- terrain ----------
  const THEMES = ['meadow', 'veggie', 'greenhouse', 'orchard', 'compost', 'hedge', 'rotwood'];
  // GUESS cosmetic densities per theme: fraction of non-path cells. water/sand use noise blobs, rock/bush scatter.
  const THEME_TERRAIN = {
    meadow:     { water: 0.10, sand: 0.04, stone: 0.02, rock: 0.03, bush: 0.02, flowers: 0.12 },
    veggie:     { water: 0.05, sand: 0.10, stone: 0.03, rock: 0.02, bush: 0.04, flowers: 0.05 },
    greenhouse: { water: 0.04, sand: 0.06, stone: 0.1, rock: 0.05, bush: 0.03, flowers: 0.10 },
    orchard:    { water: 0.05, sand: 0.04, stone: 0.03, rock: 0.02, bush: 0.09, flowers: 0.08 },
    compost:    { water: 0.03, sand: 0.16, stone: 0.02, rock: 0.06, bush: 0.02, flowers: 0.02 },
    hedge:      { water: 0.06, sand: 0.03, stone: 0.06, rock: 0.03, bush: 0.12, flowers: 0.06 },
    rotwood:    { water: 0.14, sand: 0.05, stone: 0.05, rock: 0.07, bush: 0.06, flowers: 0.02 },
  };

  function paint(rng, rows, theme) {
    const T = Object.assign({}, THEME_TERRAIN[theme], P().themes?.[theme]);
    const W = PIT.MAP_COLS, H = PIT.MAP_ROWS;
    const free = (x, y) => rows[y][x] === '.';
    const nWater = makeNoise(rng, 3.5), nSand = makeNoise(rng, 3), nStone = makeNoise(rng, 2.5);
    // Pick thresholds so roughly T.water / T.sand of the free cells get that terrain (quantile of the noise).
    const cells = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (free(x, y)) cells.push({ x, y, w: nWater(x, y), s: nSand(x, y), st: nStone(x, y) });
    const q = (key, frac) => { const v = cells.map((c) => c[key]).sort((a, b) => b - a); return v[Math.floor(v.length * frac)] ?? 2; };
    const wT = T.water > 0 ? q('w', T.water) : 2, sT = T.sand > 0 ? q('s', T.sand) : 2, stT = T.stone > 0 ? q('st', T.stone) : 2;
    for (const c of cells) {
      if (c.w > wT) rows[c.y][c.x] = '~';
      else if (c.s > sT) rows[c.y][c.x] = ',';
      else if (c.st > stT) rows[c.y][c.x] = ':';
      else if (rng.chance(T.rock)) rows[c.y][c.x] = 'x';
      else if (rng.chance(T.bush)) rows[c.y][c.x] = 'b';
      else if (rng.chance(T.flowers)) rows[c.y][c.x] = '*';
    }
  }

  /** Buildable cells within reach of the path (so every course is playable). */
  function buildableNearPath(rows, path, reach = 2.5) {
    let n = 0;
    for (let y = 0; y < PIT.MAP_ROWS; y++) for (let x = 0; x < PIT.MAP_COLS; x++) {
      if (!'.*,'.includes(rows[y][x])) continue;
      if (path.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 <= reach * reach)) n++;
    }
    return n;
  }

  // ---------- scaling (design spec: balance.courses) ----------
  /** growth^(min(n,softcap)-1) × growthAfter^(max(0,n-softcap)) — fast early, soft-capped after. */
  const curve = (spec, n) => Math.pow(spec.growth, Math.min(n, spec.softcapCourse) - 1) * Math.pow(spec.growthAfter, Math.max(0, n - spec.softcapCourse));

  // ---------- waves (design spec: balance.courses) ----------
  function genWaves(rng, n) {
    const C = PIT.B.courses, E = PIT.B.economy;
    const enemy = (id) => PIT.B.enemy(id);
    const pool = C.pestPool.filter((p) => p.fromCourse <= n && enemy(p.enemy));
    const themes = C.themes.filter((th) => (th.fromCourse ?? 1) <= n);
    const waves = [];
    let lastTheme = null;
    for (let w = 1; w <= C.wavesPerCourse; w++) {
      let budget = C.waveBudget.base + C.waveBudget.perWave * (w - 1);   // base pest HP, before multipliers
      const spawns = [];
      let themeId = null;
      if (w === C.bossWave) {
        spawns.push({ enemy: C.boss, count: 1, interval: 1, delay: 0 });
        budget *= C.bossWaveAddsShare;
      }
      let picks;
      if (w <= C.introWaves.count) {
        picks = C.introWaves.pool.filter((id) => pool.some((p) => p.enemy === id));
      } else {
        // theme: seeded, never the same twice in a row
        const choices = C.noSameThemeTwiceInARow ? themes.filter((th) => th.id !== lastTheme) : themes;
        const th = rng.pick(choices.length ? choices : themes);
        themeId = lastTheme = th.id;
        const weight = (p) => {
          let wt = p.weight * (th.weightMult[p.enemy] ?? 1);
          if (enemy(p.enemy).armor > 0) wt *= 1 + C.armorWeightGrowthPerCourse * (n - 1);
          return wt;
        };
        const k = rng.int(C.typesPerWave[0], C.typesPerWave[1]);
        const bag = pool.slice();
        picks = [];
        while (picks.length < k && bag.length) {
          const total = bag.reduce((s, p) => s + weight(p), 0);
          let r = rng.next() * total, i = 0;
          for (; i < bag.length - 1; i++) { r -= weight(bag[i]); if (r <= 0) break; }
          picks.push(bag.splice(i, 1)[0].enemy);
        }
      }
      // split budget evenly (no type above maxTypeShareOfBudget); count = max(1, round(share / (hp × threatMult))); cap total
      const share = Math.min(budget / picks.length, budget * (C.maxTypeShareOfBudget ?? 1));
      const threat = (id) => enemy(id).hp * (C.threatMult?.[id] ?? 1);
      let counts = picks.map((id) => Math.max(1, Math.round(share / threat(id))));
      const total = counts.reduce((a, b) => a + b, 0);
      if (total > C.maxPestsPerWave) counts = counts.map((c) => Math.max(1, Math.floor((c * C.maxPestsPerWave) / total)));
      let delay = spawns.length ? 0.5 : 0;
      picks.forEach((id, i) => {
        spawns.push({ enemy: id, count: counts[i], interval: +(C.spawnWindowSeconds / counts[i]).toFixed(2), delay: +delay.toFixed(1) });
        const [g0, g1] = C.spawnGroupGapSeconds || [2, 6];
        delay += rng.range(g0, g1);
      });
      waves.push({ wave: w, theme: themeId, hpWaveMult: +Math.pow(C.hpWaveGrowth, w - 1).toFixed(4),
        bonus: E.waveClearBonus.base + E.waveClearBonus.perWave * w, spawns });
    }
    return waves;
  }

  // ---------- course ----------
  function generate(n) {
    const PR = P(), C = PIT.B.courses;
    const rng = PIT.makeRng(hash(n));
    const [theme, biomeName] = C.biomes[(n - 1) % C.biomes.length];      // biome cycles every course
    const [minLen, maxLen] = C.map.pathTiles;
    let rows, path, routes, best = null;
    // Separate stream for routes so adding/changing route rules never reshuffles the main path of every course.
    const rngR = PIT.makeRng(hash(n) ^ 0x2b0e7);
    for (let tries = 0; tries < 20; tries++) {
      path = genPath(rng, minLen, maxLen);
      const extra = genRoutes(rngR, path, n);
      routes = buildRoutes(path, extra);
      rows = Array.from({ length: PIT.MAP_ROWS }, () => Array(PIT.MAP_COLS).fill('.'));
      for (const r of routes) r.cells.forEach((p, i) => { if (rows[p.y][p.x] === '.') rows[p.y][p.x] = i === 0 ? 'S' : '#'; });
      path.forEach((p, i) => { rows[p.y][p.x] = i === 0 ? 'S' : i === path.length - 1 ? 'E' : '#'; });
      paint(rng, rows, theme);
      const allCells = routes.flatMap((r) => r.cells);
      const wantE = routeRules().maxEntrancesByCourse.reduce((v, [from, k]) => (n >= from ? k : v), 1);
      const gotE = 1 + Math.max(0, ...routes.map((r) => r.entrance));
      // keep the first layout that is playable AND has every entrance the design asks for (else best so far)
      const score = (buildableNearPath(rows, allCells) >= PR.minBuildableNearPath ? 10 : 0) + gotE;
      if (!best || score > best.score) best = { score, rows, path, routes };
      if (score >= 10 + wantE) break;
    }
    ({ rows, path, routes } = best);
    const entrances = 1 + Math.max(0, ...routes.map((r) => r.entrance));
    const waves = genWaves(rng, n);
    assignLanes(rngR, waves, entrances, n);
    const bloom = C.bloomCourseEvery > 0 && n % C.bloomCourseEvery === 0;
    return {
      id: 'course_' + n, n, theme, seed: hash(n), bloom,
      name: n > C.biomes.length ? `${biomeName} ${Math.floor((n - 1) / C.biomes.length) + 1}` : biomeName,
      rows: rows.map((r) => r.join('')),
      pathLength: path.length,
      hpMult: curve(C.hpMult, n) * (n === 1 ? C.hpMult.course1Mult ?? 1 : 1),
      sunlightMult: curve(C.sunlightMult, n),
      seedMult: curve(C.seedMult, n) * (bloom ? C.bloomSeedMult : 1),
      unlocks: C.milestones[n] ?? null,
      waves, entrances,
      routes: routes.map((r) => ({ entrance: r.entrance, cells: r.cells.map((c) => ({ x: c.x, y: c.y })) })),
    };
  }

  return {
    THEMES,
    id: (n) => 'course_' + n,
    num: (id) => +String(id).replace(/^(course|stage)_/, ''),
    get(nOrId) {
      const n = typeof nOrId === 'number' ? nOrId : this.num(nOrId);
      if (!(n >= 1) || !Number.isInteger(n)) throw new Error('bad course ' + nOrId);
      if (!cache.has(n)) cache.set(n, generate(n));
      return cache.get(n);
    },
    /** Highest course the player may start (1 + highest course with a star). */
    frontier() {
      let best = 0;
      for (const id in PIT.state.stages) if ((PIT.state.stages[id].stars || 0) > 0) best = Math.max(best, this.num(id));
      return best + 1;
    },
    clearCache: () => cache.clear(),
  };
})();
