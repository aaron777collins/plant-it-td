// Per-match grid built from a Course: buildable cells, occupancy, and route geometry (distance <-> position).
// Port of plant-it-td/src/td/grid.js (`finish`/`fromRoutes`): generated courses always carry their routes, so no
// single-path walk is needed (routes may branch and merge at forks). Distances are in tiles; pointAt is an O(log n)
// binary search on cumulative distance — it runs for every pest every step.
import { at } from '../../core/math.js';
import { BUILDABLE } from '../gen/terrain.js';
/** @import { Course, Vec } from '../../types/world.js' */

/** Position + facing along a route. @typedef {{x: number, y: number, dir: number}} PathPoint */

/**
 * @typedef {object} RouteGeometry
 * @property {number} entrance  index into Course.entrances this route starts at
 * @property {Vec[]} points     tile centres along the route
 * @property {number[]} cum     cumulative distance at each point
 * @property {number} length    total ground distance (tiles)
 * @property {number} flyLength straight-line distance entrance -> bed (flying pests)
 * @property {Vec} spawn        entrance tile (integer coords)
 */

/**
 * @typedef {object} Grid
 * @property {number} width
 * @property {number} height
 * @property {number} entrances
 * @property {RouteGeometry[]} routes
 * @property {(tx: number, ty: number) => boolean} buildable  terrain allows it AND no tower there
 * @property {(tx: number, ty: number, occupied: boolean) => void} setOccupied
 * @property {(route: number, d: number) => PathPoint} pointAt      ground position after d tiles
 * @property {(route: number, d: number) => PathPoint} flyPointAt   flying position after d tiles
 * @property {(lane: number) => number[]} routesFrom          route indices that start at entrance `lane`
 */

/** @param {number} tx @param {number} ty @returns {string} */
const key = (tx, ty) => `${tx},${ty}`;

/**
 * @param {Course} course
 * @returns {Grid}
 */
export function createGrid(course) {
  /** @type {Set<string>} */
  const occupied = new Set();
  /** @type {RouteGeometry[]} */
  const routes = course.routes.map((r) => {
    const first = r.cells[0];
    if (!first) throw new Error(`course ${course.id}: route ${r.entrance} has no cells`);
    /** @type {Vec[]} */
    const points = r.cells.map((c) => ({ x: c.tx + 0.5, y: c.ty + 0.5 }));
    /** @type {number[]} */
    const cum = [0];
    for (let i = 1; i < points.length; i++) {
      const a = at(points, i - 1), b = at(points, i);
      cum.push(at(cum, i - 1) + Math.hypot(b.x - a.x, b.y - a.y));
    }
    const spawn = { x: first.tx, y: first.ty };
    return {
      entrance: r.entrance,
      points,
      cum,
      length: at(cum, cum.length - 1) ?? 0,
      flyLength: Math.hypot(course.bed.tx - spawn.x, course.bed.ty - spawn.y),
      spawn,
    };
  });

  /** @param {number} ri @param {number} d @param {boolean} fly @returns {PathPoint} */
  const point = (ri, d, fly) => {
    const R = at(routes, ri);
    if (fly) {
      // Flying pests ignore the path: straight line from the entrance to the bed.
      const t = Math.min(1, Math.max(0, d / (R.flyLength || 1)));
      return {
        x: R.spawn.x + 0.5 + (course.bed.tx - R.spawn.x) * t,
        y: R.spawn.y + 0.5 + (course.bed.ty - R.spawn.y) * t,
        dir: Math.atan2(course.bed.ty - R.spawn.y, course.bed.tx - R.spawn.x),
      };
    }
    const pts = R.points;
    if (d <= 0) { const p = at(pts, 0); return { x: p.x, y: p.y, dir: 0 }; }
    if (d >= R.length) { const p = at(pts, pts.length - 1); return { x: p.x, y: p.y, dir: 0 }; }
    let lo = 0, hi = R.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (at(R.cum, mid) <= d) lo = mid; else hi = mid;
    }
    const a = at(pts, lo), b = at(pts, hi);
    const seg = at(R.cum, hi) - at(R.cum, lo);
    const t = seg > 0 ? (d - at(R.cum, lo)) / seg : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dir: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  /** @param {number} tx @param {number} ty */
  const inBounds = (tx, ty) => tx >= 0 && ty >= 0 && tx < course.width && ty < course.height;

  return {
    width: course.width,
    height: course.height,
    entrances: course.entrances.length,
    routes,
    buildable(tx, ty) {
      if (!inBounds(tx, ty)) return false;
      const row = course.terrain[ty];
      const kind = row?.[tx];
      if (!kind || !BUILDABLE.has(kind)) return false;
      return !occupied.has(key(tx, ty));
    },
    setOccupied(tx, ty, isOccupied) {
      if (isOccupied) occupied.add(key(tx, ty)); else occupied.delete(key(tx, ty));
    },
    pointAt: (ri, d) => point(ri, d, false),
    flyPointAt: (ri, d) => point(ri, d, true),
    routesFrom(lane) {
      /** @type {number[]} */
      const out = [];
      routes.forEach((r, i) => { if (r.entrance === lane) out.push(i); });
      return out.length ? out : [0];
    },
  };
}