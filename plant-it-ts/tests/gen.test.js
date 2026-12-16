import { describe, it, expect } from 'vitest';
import { createGameData } from '../src/data/gameData.js';
import { generateCourse, createCourseCache } from '../src/sim/gen/course.js';
import { courseRules, curve } from '../src/sim/gen/rules.js';
import { countBuildableNear, BUILDABLE } from '../src/sim/gen/terrain.js';
import balance from '../vendor/balance.json';

const data = createGameData(/** @type {any} */ (balance));
const C = balance.courses;
/** @type {[number, number][]} */
const MAX_ENTRANCES = /** @type {any} */ (C.entrances.maxEntrancesByCourse);
/** @type {[number, number]} */
const PATH_TILES = /** @type {any} */ (C.map.pathTiles);
/** @type {[string, string][]} */
const BIOMES = /** @type {any} */ (C.biomes);
/** Biome i (always present: 7 biomes in balance.json). @param {number} i @returns {[string, string]} */
const biome = (i) => BIOMES[i] ?? /** @type {[string, string]} */ (['missing', 'missing']);
const N = 300;

/** Entrances the design asks for on course n (balance.courses.entrances.maxEntrancesByCourse).
 * @param {number} n @returns {number} */
const wantEntrances = (n) => MAX_ENTRANCES.reduce((v, [f, k]) => (n >= f ? k : v), 1);

describe('gen/course', () => {
  it(`${N} courses generate, are playable, and end in a boss wave`, () => {
    const bad = [];
    let minPath = Infinity, maxPath = 0, minBuild = Infinity, forks = 0;
    for (let n = 1; n <= N; n++) {
      const c = generateCourse(data, n);
      const main = c.routes.find((r) => r.entrance === 0);
      if (!main) { bad.push(`${n}: no main route`); continue; }
      minPath = Math.min(minPath, main.cells.length);
      maxPath = Math.max(maxPath, main.cells.length);
      if (main.cells.length < PATH_TILES[0] || main.cells.length > PATH_TILES[1] + 1) {
        bad.push(`${n}: path ${main.cells.length} outside [${PATH_TILES}]`);
      }
      /** @type {Set<string>} */
      const pathCells = new Set();
      for (const r of c.routes) for (const p of r.cells) pathCells.add(`${p.tx},${p.ty}`);
      const build = countBuildableNear(c.terrain, pathCells);
      minBuild = Math.min(minBuild, build);
      if (build < 20) bad.push(`${n}: only ${build} buildable near path`);
      if (c.waves.length !== C.wavesPerCourse) bad.push(`${n}: ${c.waves.length} waves`);
      const last = c.waves.at(-1);
      if (!last || !last.boss || !last.spawns.some((g) => data.enemy(g.enemy).isBoss)) bad.push(`${n}: last wave has no boss`);
      if (c.entrances.length !== wantEntrances(n)) bad.push(`${n}: ${c.entrances.length} entrances, want ${wantEntrances(n)}`);
      if (n <= 5 && c.routes.length !== 1) bad.push(`${n}: ${c.routes.length} routes on courses 1-5`);
      if (c.routes.filter((r) => r.entrance === 0).length > 1) forks++;
      // Routes: start on their entrance tile, end on the bed, adjacent steps, no revisits, long enough.
      for (const r of c.routes) {
        if (r.cells.length < 6) bad.push(`${n}: route ${r.entrance} has ${r.cells.length} cells`);
        const ent = c.entrances[r.entrance];
        const start = r.cells[0];
        if (!ent || !start || start.tx !== ent.tx || start.ty !== ent.ty) bad.push(`${n}: route ${r.entrance} starts off its entrance`);
        /** @type {{tx: number, ty: number} | null} */
        let prev = null;
        const seen = new Set();
        for (const p of r.cells) {
          const k = `${p.tx},${p.ty}`;
          if (seen.has(k)) bad.push(`${n}: route ${r.entrance} revisits ${k}`);
          seen.add(k);
          if (prev && Math.abs(prev.tx - p.tx) + Math.abs(prev.ty - p.ty) !== 1) bad.push(`${n}: route ${r.entrance} jumps at ${k}`);
          prev = p;
        }
        if (!prev || prev.tx !== c.bed.tx || prev.ty !== c.bed.ty) bad.push(`${n}: route ${r.entrance} misses the bed`);
      }
      // Waves: shape, lanes, pest cap, clear bonus.
      for (const [i, w] of c.waves.entries()) {
        if (w.index !== i) bad.push(`${n}: wave index ${w.index} != ${i}`);
        let pests = 0;
        const spawnLanes = new Set();
        for (const g of w.spawns) {
          pests += g.count;
          if (g.count < 1 || !(g.gap > 0) || g.delay < 0) bad.push(`${n}: wave ${i} bad spawn shape`);
          if (g.lane == null || g.lane >= c.entrances.length) bad.push(`${n}: wave ${i} bad lane ${g.lane}`);
          else spawnLanes.add(g.lane);
          if (data.enemy(g.enemy).isBoss && g.lane !== 0) bad.push(`${n}: boss off lane 0`);
        }
        const cap = C.maxPestsPerWave + (w.boss ? 1 : 0);
        if (pests > cap) bad.push(`${n}: wave ${i} has ${pests} pests (cap ${cap})`);
        const bounty = balance.economy.waveClearBonus.base + balance.economy.waveClearBonus.perWave * (i + 1);
        if (w.bonus !== bounty) bad.push(`${n}: wave ${i} bonus ${w.bonus} != ${bounty}`);
        if (w.lanes.length !== spawnLanes.size || w.lanes.some((l) => !spawnLanes.has(l))) bad.push(`${n}: wave ${i} lanes != spawn lanes`);
        if (w.split && w.lanes.length < 2) bad.push(`${n}: split wave ${i} uses ${w.lanes.length} lanes`);
      }
      // Terrain + decor grids are full and rectangular.
      if (c.terrain.length !== c.height || c.decor.length !== c.height) bad.push(`${n}: grid height`);
      for (const row of c.terrain) {
        if (row.length !== c.width) { bad.push(`${n}: grid width`); break; }
      }
    }
    expect(bad.slice(0, 10).join('\n')).toBe('');
    expect(minPath).toBeGreaterThanOrEqual(PATH_TILES[0]);
    expect(maxPath).toBeLessThanOrEqual(PATH_TILES[1] + 1);
    expect(minBuild).toBeGreaterThanOrEqual(20);
     
    console.info(`gen: path ${minPath}..${maxPath} tiles, min buildable near path ${minBuild}, forked courses ${forks}/${N}`);
  });

  it('streams crossing the path become bridges: on the path, not buildable, nothing else changes', () => {
    // TerrainKind contract (types/world.js): 'bridge' = path cell over water — walkable (routes are geometric,
    // terrain is not consulted for walking) and NOT buildable (BUILDABLE is the buildability reference).
    expect(BUILDABLE.has('bridge')).toBe(false);
    let coursesWithBridges = 0, bridgeCells = 0;
    for (let n = 1; n <= N; n++) {
      const c = generateCourse(data, n);
      /** @type {Set<string>} */
      const pathCells = new Set();
      for (const r of c.routes) for (const p of r.cells) pathCells.add(`${p.tx},${p.ty}`);
      let path = 0, bridges = 0;
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          const kind = /** @type {string} */ (c.terrain[y]?.[x]);
          if (kind === 'path') path++;
          else if (kind === 'bridge') {
            bridges++;
            // Every bridge sits on a route cell (walkable); bridges are carved out of the path, so nothing
            // else in the grid changes when a stream crosses it.
            expect(pathCells.has(`${x},${y}`), `course ${n}: bridge off the path at ${x},${y}`).toBe(true);
          }
        }
      }
      expect(path + bridges, `course ${n}: path+bridge cells != route cells`).toBe(pathCells.size);
      if (bridges > 0) coursesWithBridges++;
      bridgeCells += bridges;
    }
    expect(coursesWithBridges).toBeGreaterThan(0);
     
    console.info(`gen: bridges on ${coursesWithBridges}/${N} courses (${bridgeCells} cells)`);
  });

  it('is deterministic and the cache memoises (and evicts)', () => {
    expect(JSON.stringify(generateCourse(data, 37))).toBe(JSON.stringify(generateCourse(data, 37)));
    const get = createCourseCache(data);
    expect(get(3)).toBe(get(3));
    const small = createCourseCache(data, 2);
    const a = small(1);
    small(2);
    small(3); // cache full (2, 3): course 1 evicted
    expect(small(1)).not.toBe(a);
  });

  it('difficulty rises with course number (soft-capped late, course 1 gentler)', () => {
    /** @param {number} n */
    const m = (n) => generateCourse(data, n).mult.hp;
    expect(generateCourse(data, 1).mult.hp).toBeCloseTo(curve(C.hpMult, 1) * (C.hpMult.course1Mult ?? 1), 10);
    expect(m(2)).toBeGreaterThan(m(1));
    expect(m(20)).toBeGreaterThan(m(10));
    expect(m(40)).toBeGreaterThan(m(20));
    expect(m(21) / m(20)).toBeLessThan(m(2) / m(1)); // growthAfter < growth: per-course rise soft-caps
  });

  it('bloom courses multiply seeds (course 10, every bloomCourseEvery)', () => {
    const c10 = generateCourse(data, 10), c11 = generateCourse(data, 11), c20 = generateCourse(data, 20);
    expect(c10.mult.seeds).toBeCloseTo(curve(C.seedMult, 10) * C.bloomSeedMult, 10);
    expect(c10.mult.seeds).toBeGreaterThan(c11.mult.seeds);
    expect(c20.mult.seeds).toBeCloseTo(curve(C.seedMult, 20) * C.bloomSeedMult, 10);
    expect(courseRules(data, 10).bloom).toBe(true);
    expect(courseRules(data, 11).bloom).toBe(false);
  });

  it('names cycle the biomes and append the loop number past the first cycle', () => {
    expect(generateCourse(data, 1).name).toBe(biome(0)[1]);
    expect(generateCourse(data, 8).name).toBe(`${biome(0)[1]} 2`);
    expect(generateCourse(data, 9).name).toBe(`${biome(1)[1]} 2`);
    expect(generateCourse(data, 15).name).toBe(`${biome(0)[1]} 3`);
  });

  it('extra entrances join partway; forks rejoin; lanes ramp up with course number', () => {
    // Multi-entrance courses: some wave uses an alternate entrance (lanes length 2) from course 6, splits from 10.
    const c12 = generateCourse(data, 12);
    expect(c12.entrances.length).toBe(2);
    expect(c12.waves.some((w) => w.lanes.length >= 2)).toBe(true);
    const c30 = generateCourse(data, 30);
    expect(c30.entrances.length).toBe(3);
    expect(c30.waves.some((w) => w.split && w.lanes.length === 3)).toBe(true);
    // Forks exist from course 8 (design: forkChance 0.35; prototype landed ~20% of courses >= 8).
    let forked = 0;
    for (let n = 8; n <= 300; n++) {
      const c = generateCourse(data, n);
      if (c.routes.filter((r) => r.entrance === 0).length > 1) forked++;
    }
    expect(forked).toBeGreaterThan(0);
     
    console.info(`gen: ${forked}/293 courses >= 8 carry a fork`);
  });

  it('rejects course numbers that are not positive integers', () => {
    expect(() => generateCourse(data, 0)).toThrow(/positive integer/);
    expect(() => generateCourse(data, -3)).toThrow(/positive integer/);
    expect(() => generateCourse(data, 1.5)).toThrow(/positive integer/);
  });
});