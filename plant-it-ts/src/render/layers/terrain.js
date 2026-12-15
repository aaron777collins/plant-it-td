// Layer: terrain. The static map is pre-rendered once per course into an offscreen canvas (grass, masked terrain via
// autotile.js, path pieces, burrows/veggie bed, bridges, decor, biome flavour), then draws the map frame + drop
// shadow every frame. Port of the prototype renderer's buildBackground/pathTile/terrainTile/terrainNotches.
import { autotile } from '../autotile.js';
import { TILE } from '../renderer.js';
/** @import { View } from '../renderer.js' */
/** @import { Course } from '../../types/world.js' */
/** @import { SpriteCache } from '../spriteCache.js' */

/** Tiles are drawn SEAM px oversized so CSS scaling never shows hairline seams between cells. */
const SEAM = 0.75;
/** Biome decor sprinkled on plain grass (1 in SPRINKLE cells) so biomes read distinctly; purely cosmetic. */
const SPRINKLE = 14;

/**
 * Per-course background canvases, rebuilt while any sprite is still decoding (a holey frame must never stick),
 * then frozen. Courses are immutable.
 * @type {Map<string, {canvas: OffscreenCanvas | HTMLCanvasElement, ready: boolean}>}
 */
const backgrounds = new Map();

/** Deterministic per-cell variety: the same course always looks the same (no RNG at render time). */
/** @param {number} x @param {number} y @param {number} salt @returns {number} */
export function hashCell(x, y, salt) {
  return ((x * 73856093) ^ (y * 19349663) ^ ((salt + 1) * 2654435761)) >>> 0;
}

/** Walkable cells: path plus bridges (a bridge is a path cell over water). */
/** @param {Course} course @param {number} x @param {number} y @returns {boolean} */
export function isPathCell(course, x, y) {
  const k = course.terrain[y]?.[x];
  return k === 'path' || k === 'bridge';
}
/**
 * Path piece for a cell from which sides neighbour path (the prototype's TILES map): straights (h/v), corners
 * (ne/nw/se/sw), T-junctions (t_n = missing north), cross, or lone tile_path. Entrance cells become
 * tile_path_start_<side> and the bed tile_path_end_<side> — full tiles with grass + burrow/gate art; side = the
 * direction the path leaves, first of n/e/s/w.
 * @param {Course} course @param {number} x @param {number} y @returns {string}
 */
export function pathPieceId(course, x, y) {
  /** @param {number} dx @param {number} dy */
  const near = (dx, dy) => isPathCell(course, x + dx, y + dy);
  const special = course.entrances.some((e) => e.tx === x && e.ty === y) ? 'tile_path_start_'
    : course.bed.tx === x && course.bed.ty === y ? 'tile_path_end_' : null;
  if (special) {
    const side = near(0, -1) ? 'n' : near(1, 0) ? 'e' : near(0, 1) ? 's' : 'w';
    return special + side;
  }
  const c = { n: near(0, -1), s: near(0, 1), e: near(1, 0), w: near(-1, 0) };
  const k = (c.n ? 'n' : '') + (c.s ? 's' : '') + (c.e ? 'e' : '') + (c.w ? 'w' : '');
  /** @type {Record<string, string>} */
  const TILES = {
    ew: 'h', ns: 'v', ne: 'ne', nw: 'nw', se: 'se', sw: 'sw',
    new: 't_n', sew: 't_s', nse: 't_e', nsw: 't_w', nsew: 'cross',
    e: 'h', w: 'h', n: 'v', s: 'v',
  };
  return TILES[k] ? 'tile_path_' + TILES[k] : 'tile_path';
}
/**
 * Terrain cells counting bridges as water (world.js: 'bridge' is "counted as water for autotile masks"): lakes run
 * smoothly under bridges and the water's masked tiles blend into plank cells.
 * @param {Course} course @returns {import('../../types/world.js').TerrainKind[][]}
 */
export function maskCells(course) {
  return course.terrain.map((row) => row.map((k) => (k === 'bridge' ? 'water' : k)));
}

/**
 * Every sprite id drawn for one cell, in draw order (pure; the cache resolves ids at draw time and unknown ids are
 * skipped). water/sand/stone get masked bases + inner-corner notches (autotile.js); lone surrounded water cells
 * sometimes become a lilypad (deterministic 1-in-7). Bridges get the water base beneath plank tiles h/v by path
 * direction. Grass-based kinds draw tile_grass first, then decor: the generator's id for rock/bush, the biome's for
 * decor cells, and a deterministic sprinkle of biome decor on plain grass so biomes read distinctly.
 * @param {Course} course @param {number} x @param {number} y
 * @param {readonly string[]} [biomeDecor] biome decor ids (biomes.json decor list for course.theme)
 * @param {import('../../types/world.js').TerrainKind[][]} [masks] precomputed maskCells(course)
 * @returns {string[]}
 */
export function tileForCell(course, x, y, biomeDecor = [], masks) {
  const m = masks ?? maskCells(course);
  const kind = course.terrain[y]?.[x] ?? 'grass';
  const h = hashCell(x, y, course.n);
  if (kind === 'water' || kind === 'sand' || kind === 'stone') {
    const t = autotile(m, x, y);
    if (!t) return ['tile_' + kind];
    const base = kind === 'water' && t.base === 'tile_water_nesw' && h % 7 === 0 ? 'tile_lilypad' : t.base;
    return [base, ...t.notches];
  }
  if (kind === 'bridge') {
    /** @type {string[]} */
    const out = [];
    const t = autotile(m, x, y);
    if (t) out.push(t.base);
    const bw = m[y]?.[x - 1] === 'water', be = m[y]?.[x + 1] === 'water';
    const bn = m[y - 1]?.[x] === 'water', bs = m[y + 1]?.[x] === 'water';
    const bmask = (bn ? 'n' : '') + (be ? 'e' : '') + (bs ? 's' : '') + (bw ? 'w' : '');
    const horiz = isPathCell(course, x + 1, y) || isPathCell(course, x - 1, y);
    out.push(`tile_bridge_${horiz ? 'h' : 'v'}_${bmask || 'none'}`);
    return out;
  }
  if (kind === 'path') return [pathPieceId(course, x, y)];
  /** @type {string[]} */
  const out = ['tile_grass'];
  if (kind === 'decor') {
    const id = biomeDecor.length ? biomeDecor[(h >>> 4) % biomeDecor.length] : (course.decor[y]?.[x] ?? '');
    if (id) out.push(id);
  } else if (kind === 'rock' || kind === 'bush') {
    const id = course.decor[y]?.[x];
    if (id) out.push(id);
  } else if (biomeDecor.length && h % SPRINKLE === 0) {
    const extra = biomeDecor[(h >>> 8) % biomeDecor.length];
    if (extra) out.push(extra);
  }
  return out;
}
/** Offscreen canvas when available (worker-safe), DOM canvas otherwise. */
/** @param {number} w @param {number} h @returns {OffscreenCanvas | HTMLCanvasElement} */
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/**
 * Pre-render the static map: every cell's sprites drawn SEAM-oversized (no hairline seams when CSS-scaled), grass
 * recoloured for the course biome. Returns the count of ids still decoding — a background is only "ready" at 0, so
 * a holey first frame never sticks (truly missing ids are skipped by the caller's dataUrl check).
 * @param {Course} course @param {SpriteCache} sprites @param {readonly string[]} biomeDecor
 * @returns {{canvas: OffscreenCanvas | HTMLCanvasElement, pending: number}}
 */
function buildBackground(course, sprites, biomeDecor) {
  const canvas = makeCanvas(course.width * TILE, course.height * TILE);
  const g = canvas.getContext('2d');
  if (!g) return { canvas, pending: 0 };
  const masks = maskCells(course);
  let pending = 0;
  for (let y = 0; y < course.height; y++) {
    for (let x = 0; x < course.width; x++) {
      for (const id of tileForCell(course, x, y, biomeDecor, masks)) {
        const img = sprites.get(id, TILE, { biome: course.theme });
        if (img) g.drawImage(img, x * TILE - SEAM, y * TILE - SEAM, TILE + 2 * SEAM, TILE + 2 * SEAM);
        else if (sprites.dataUrl(id) !== null) pending++;
      }
    }
  }
  return { canvas, pending };
}

/**
 * The course's pre-rendered background, rebuilt while any sprite is still decoding.
 * @param {Course} course @param {SpriteCache} sprites @param {readonly string[]} biomeDecor
 * @returns {{canvas: OffscreenCanvas | HTMLCanvasElement, ready: boolean}}
 */
export function getBackground(course, sprites, biomeDecor) {
  const hit = backgrounds.get(course.id);
  if (hit && hit.ready) return hit;
  const built = buildBackground(course, sprites, biomeDecor);
  /** @type {{canvas: OffscreenCanvas | HTMLCanvasElement, ready: boolean}} */
  const entry = { canvas: built.canvas, ready: built.pending === 0 };
  backgrounds.set(course.id, entry);
  return entry;
}
/**
 * Draw the pre-rendered map, then the garden-plot frame it sits in: soft drop shadow, wooden border, top highlight
 * strip and inner outline (the prototype's chrome constants; the camera can show the edges when zoomed out).
 * @param {View} view
 */
export function drawTerrain(view) {
  const { course } = view.match;
  const biomeDecor = view.biomes?.biomes[course.theme]?.decor ?? [];
  const bg = getBackground(course, view.sprites, biomeDecor);
  const g = view.ctx;
  const MW = course.width * TILE, MH = course.height * TILE;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = '#2a1d12';
  g.fillRect(-10, -10, MW + 20, MH + 20);
  g.restore();
  g.fillStyle = '#8a5a33'; g.fillRect(-8, -8, MW + 16, MH + 16);
  g.fillStyle = '#b97a40'; g.fillRect(-8, -8, MW + 16, 3);
  g.drawImage(bg.canvas, 0, 0);
  g.strokeStyle = '#2a1d12'; g.lineWidth = 2; g.strokeRect(-1, -1, MW + 2, MH + 2);
}