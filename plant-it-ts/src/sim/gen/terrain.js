// Terrain and decor around the routes: water ponds, sand, stone patios, rocks, trees, bushes, flowers, and bridges
// where a stream crosses the path. Port of the prototype's paint() (plant-it-td/src/gen/course.js) plus its open
// "Bridges" item (docs/TODO.md Phase 2), implemented here: a path cell whose water noise would have flooded it
// becomes a bridge instead — the path runs over the stream.
// Visual autotiling (masks + notches) is NOT done here; render/autotile.js derives it from these cells.
import { at as idx } from '../../core/math.js';
/** @import { Rng } from '../../core/rng.js' */
/** @import { TerrainKind } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */
/** @import { RouteLayout } from './routes.js' */

/** Which terrain kinds a tower can be planted on (the prototype's BUILDABLE '.*,:': grass, decor grass, sand, stone). */
export const BUILDABLE = /** @type {ReadonlySet<TerrainKind>} */ (new Set(['grass', 'decor', 'sand', 'stone']));

/**
 * Decor sprite ids per blocker/decor kind (assets/README.md "Decor"). The generator picks one per cell with the
 * course RNG, so a course looks the same for every player. Biome-specific decor (tile_cabbage, tile_hedge, ...) is
 * the renderer's business: it knows biomes.json and recolours tiles per biome.
 */
export const DECOR = /** @type {const} */ ({
  decor: ['tile_grass_flowers', 'tile_tallgrass', 'tile_mushrooms', 'tile_pebbles', 'tile_flowerbed'],
  rock: ['tile_boulders', 'tile_rock'],
  bush: ['tile_tree', 'tile_bush', 'tile_stump', 'tile_log'],
});

/**
 * Smooth 2D value noise in [0,1], seeded. Used for terrain blobs.
 * @param {Rng} rng @param {number} scale @param {number} W @param {number} H
 * @returns {(x: number, y: number) => number}
 */
function makeNoise(rng, scale, W, H) {
  const GW = Math.ceil(W / scale) + 2, GH = Math.ceil(H / scale) + 2;
  /** @type {number[]} */
  const g = [];
  for (let i = 0; i < GW * GH; i++) g.push(rng.next());
  /** @param {number} x @param {number} y @returns {number} */
  const at = (x, y) => /** @type {number} */ (g[y * GW + x]);
  /** @param {number} t */
  const sm = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / scale, fy = y / scale, ix = Math.floor(fx), iy = Math.floor(fy), tx = sm(fx - ix), ty = sm(fy - iy);
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx;
    const b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
    return a + (b - a) * ty;
  };
}

/**
 * @typedef {object} TerrainPaint
 * @property {TerrainKind[][]} cells   [y][x] terrain kind per cell
 * @property {string[][]} decor        [y][x] decor sprite id or '' (renderer draws it over the base tile)
 */

/** "x,y" -> [x, y]. @param {string} k @returns {[number, number]} */
function parseKey(k) {
  const p = k.split(',').map(Number);
  return [idx(p, 0), idx(p, 1)];
}

/**
 * Paint terrain + decor. Path cells (from the layout) are never repainted, except that a path cell whose water
 * noise exceeds the water threshold becomes a bridge (the prototype's open "Bridges" item: "let the generator run
 * the path across water (a stream crossing)"). Bridges stay walkable — routes are geometric, terrain is only the
 * buildable/decor surface — and are not buildable (BUILDABLE below), per the TerrainKind contract in types/world.js.
 * @param {CourseRules} rules @param {RouteLayout} layout @param {Rng} rng
 * @returns {TerrainPaint}
 */
export function generateTerrain(rules, layout, rng) {
  const W = rules.width, H = rules.height;
  const T = rules.themeTerrain;
  const cells = /** @type {TerrainKind[][]} */ (Array.from({ length: H }, () => Array(W).fill('grass')));
  const decor = /** @type {string[][]} */ (Array.from({ length: H }, () => Array(W).fill('')));
  // Rows are filled by construction; `row` casts away noUncheckedIndexedAccess for these known-good reads.
  /** @param {number} y @returns {TerrainKind[]} */
  const row = (y) => /** @type {TerrainKind[]} */ (cells[y]);
  /** @param {number} y @returns {string[]} */
  const drow = (y) => /** @type {string[]} */ (decor[y]);
  // 1. Path from the layout (routes overlap at junctions; same cells either way).
  for (const k of layout.pathCells) {
    const [x, y] = parseKey(k);
    row(y)[x] = 'path';
  }
  // 2. Noise blobs for water/sand/stone, quantile thresholds so roughly T.water/T.sand/T.stone of the free cells
  //    get that terrain. Path cells are excluded from the quantile (they are not repainted) but still sampled for
  //    bridges below.
  const nWater = makeNoise(rng, 3.5, W, H), nSand = makeNoise(rng, 3, W, H), nStone = makeNoise(rng, 2.5, W, H);
  /** @type {{x: number, y: number, w: number, s: number, st: number}[]} */
  const free = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (row(y)[x] !== 'grass') continue;
      free.push({ x, y, w: nWater(x, y), s: nSand(x, y), st: nStone(x, y) });
    }
  }
  /** @param {'w' | 's' | 'st'} key @param {number} frac */
  const q = (key, frac) => {
    const v = free.map((c) => c[key]).sort((a, b) => b - a);
    return v[Math.floor(v.length * frac)] ?? 2;
  };
  const wT = T.water > 0 ? q('w', T.water) : 2;
  const sT = T.sand > 0 ? q('s', T.sand) : 2;
  const stT = T.stone > 0 ? q('st', T.stone) : 2;
  for (const c of free) {
    if (c.w > wT) row(c.y)[c.x] = 'water';
    else if (c.s > sT) row(c.y)[c.x] = 'sand';
    else if (c.st > stT) row(c.y)[c.x] = 'stone';
    else if (rng.chance(T.rock)) { row(c.y)[c.x] = 'rock'; drow(c.y)[c.x] = pick(DECOR.rock, rng); }
    else if (rng.chance(T.bush)) { row(c.y)[c.x] = 'bush'; drow(c.y)[c.x] = pick(DECOR.bush, rng); }
    else if (rng.chance(T.flowers)) { row(c.y)[c.x] = 'decor'; drow(c.y)[c.x] = pick(DECOR.decor, rng); }
  }
  // 3. Bridges: path cells that the water noise would have flooded become bridges (the path runs over the stream).
  for (const k of layout.pathCells) {
    const [x, y] = parseKey(k);
    if (nWater(x, y) > wT) row(y)[x] = 'bridge';
  }
  return { cells, decor };
}

/** @param {readonly string[]} list @param {Rng} rng @returns {string} */
function pick(list, rng) {
  return /** @type {string} */ (list[rng.int(0, list.length - 1)]);
}

/**
 * Buildable cells within reach of any path/route cell (so every course is playable; course.js scores layouts with
 * this and re-rolls until it meets rules.minBuildableNearPath).
 * @param {TerrainKind[][]} cells @param {Set<string>} pathCells @param {number} [reach]
 */
export function countBuildableNear(cells, pathCells, reach = 2.5) {
  let n = 0;
  const r2 = reach * reach;
  /** @type {[number, number][]} */
  const path = [...pathCells].map(parseKey);
  for (let y = 0; y < cells.length; y++) {
    const rowArr = /** @type {TerrainKind[]} */ (cells[y]);
    for (let x = 0; x < rowArr.length; x++) {
      const kind = /** @type {TerrainKind} */ (rowArr[x]);
      if (!BUILDABLE.has(kind)) continue;
      if (path.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 <= r2)) n++;
    }
  }
  return n;
}