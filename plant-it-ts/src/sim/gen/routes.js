// Route layout: the main path from an edge entrance to the bed, extra entrances that join it, and forks.
// Port of the prototype's genPath/genRoutes/buildRoutes (plant-it-td/src/gen/course.js), proven over 1000 courses by
// its selftest: paths never touch themselves, extra entrances join 30-75% along the main path, forks leave and
// rejoin with >= 5 cells between, junctions stay >= 3 main-path cells apart. The best-of-N retry that guarantees
// the design's entrance count lives in course.js (it needs painted terrain to score playability).
import { at } from '../../core/math.js';
/** @import { Rng } from '../../core/rng.js' */
/** @import { Route, Tile } from '../../types/world.js' */
/** @import { CourseRules } from './rules.js' */

/**
 * @typedef {object} RouteLayout
 * @property {Tile[]} entrances   first cell of every entrance route, sorted by entrance index
 * @property {Tile} bed           last cell of the main path (the veggie bed / garden gate)
 * @property {Route[]} routes     every distinct entrance -> bed path (forks expand into separate routes); [0] is the main road
 * @property {Set<string>} pathCells   "tx,ty" keys, so terrain/decor stay off the path
 */

/**
 * One extra-entrance or fork linkage.
 * @typedef {object} Linkage
 * @property {Tile[]} cells   wiggly cells, entrance cell first, join/rejoin cell last
 * @property {number} join    main-path index an entrance joins, or a fork leaves from
 * @property {number} [to]    main-path index a fork rejoins
 */

/** @type {readonly (readonly [number, number])[]} */
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
/** @param {number} x @param {number} y @returns {string} */
const key = (x, y) => x + ',' + y;
/** @param {Tile} t @returns {string} */
const tkey = (t) => key(t.tx, t.ty);

/**
 * Main path: a self-avoiding walk from a left/top edge cell to a right/bottom edge cell. Path cells never touch
 * each other except consecutively, so the grid can walk it unambiguously and towers fit between parallel runs.
 * @param {Rng} rng @param {CourseRules} rules
 * @returns {Tile[]}
 */
function genPath(rng, rules) {
  const W = rules.width, H = rules.height;
  const minLen = rules.pathMin, maxLen = rules.pathMax, straightBias = rules.straightBias;
  for (let attempt = 0; attempt < 200; attempt++) {
    // start on the left edge (70%) or top edge; exit on the right (65%) or bottom edge
    const start = rng.chance(0.7) ? { tx: 0, ty: rng.int(1, H - 2) } : { tx: rng.int(1, W - 3), ty: 0 };
    const exitEast = rng.chance(0.65);
    /** @param {number} x @param {number} y @returns {boolean} */
    const isExit = (x, y) =>
      (exitEast && x === W - 1 && y > 0 && y < H - 1) || (!exitEast && y === H - 1 && x > 1 && x < W - 1);
    /** @param {number} x @param {number} y @returns {boolean} */
    const inner = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
    const path = [start];
    const used = new Set([tkey(start)]);
    /** @param {number} x @param {number} y @param {Tile} from @returns {boolean} */
    const touches = (x, y, from) =>
      N4.some(([dx, dy]) => {
        const k = key(x + dx, y + dy);
        return used.has(k) && k !== key(from.tx, from.ty);
      });
    let steps = 0;
    /** @type {readonly [number, number]} */
    let dir = start.tx === 0 ? [1, 0] : [0, 1];
    /** @param {Tile} cur @returns {boolean} */
    const dfs = (cur) => {
      if (++steps > 4000) return false;
      /** @type {readonly (readonly [number, number])[]} */
      const dirs = [[1, 0], [0, 1], [0, -1], [-1, 0]];
      // prefer going straight (long runs read better), else random turn
      /** @type {(readonly [number, number])[]} */
      const order = rng.chance(straightBias) ? [dir, ...dirs.filter((d) => d !== dir)] : dirs.slice();
      const keep = order[0] === dir ? 1 : 0; // if going straight first, shuffle only the rest
      for (let i = order.length - 1; i > keep; i--) {
        const j = rng.int(keep, i);
        const tmp = at(order, i);
        order[i] = at(order, j);
        order[j] = tmp;
      }
      for (const d of order) {
        const nx = cur.tx + d[0], ny = cur.ty + d[1], k = key(nx, ny);
        if (used.has(k) || touches(nx, ny, cur)) continue;
        const len = path.length + 1;
        if (isExit(nx, ny)) {
          if (len < minLen) continue;
          path.push({ tx: nx, ty: ny });
          return true;
        }
        if (!inner(nx, ny) || len >= maxLen) continue;
        path.push({ tx: nx, ty: ny });
        used.add(k);
        const saved = dir;
        dir = d;
        if (dfs({ tx: nx, ty: ny })) return true;
        dir = saved;
        path.pop();
        used.delete(k);
      }
      return false;
    };
    if (dfs(start)) return path;
  }
  throw new Error('course path generation failed'); // never seen in the prototype's 1000-course selftest
}

/**
 * Cheapest wiggly link (random cell weights) from any start cell to any goal cell, through cells that touch no
 * existing path. Weighted Dijkstra with a linear open list (the map is 16x10; clarity beats speed).
 * @param {Rng} rng @param {number} W @param {number} H
 * @param {Set<string>} used   cells already occupied by path
 * @param {Tile[]} starts
 * @param {(x: number, y: number) => boolean} isGoal
 * @param {(x: number, y: number) => boolean} okInterior
 * @returns {Tile[] | null}
 */
function link(rng, W, H, used, starts, isGoal, okInterior) {
  const wt = Array.from({ length: W * H }, () => 1 + rng.next() * 2.5);
  /** @param {number} x @param {number} y @returns {number} */
  const nk = (x, y) => y * W + x;
  const dist = new Map(), prev = new Map(), open = [];
  for (const s of starts) {
    dist.set(nk(s.tx, s.ty), at(wt, nk(s.tx, s.ty)));
    open.push(s);
  }
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) {
      if ((dist.get(nk(at(open, i).tx, at(open, i).ty)) ?? Infinity) < (dist.get(nk(at(open, bi).tx, at(open, bi).ty)) ?? Infinity)) bi = i;
    }
    const c = /** @type {Tile} */ (open.splice(bi, 1)[0]);
    const ck = nk(c.tx, c.ty);
    if (isGoal(c.tx, c.ty)) {
      const out = [c];
      let cur = ck;
      while (prev.has(cur)) {
        cur = /** @type {number} */ (prev.get(cur));
        out.unshift({ tx: cur % W, ty: Math.floor(cur / W) });
      }
      return out;
    }
    for (const [dx, dy] of N4) {
      const nx = c.tx + dx, ny = c.ty + dy, k = nk(nx, ny);
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || used.has(key(nx, ny))) continue;
      if (!okInterior(nx, ny) && !isGoal(nx, ny)) continue;
      const nd = (dist.get(ck) ?? 0) + at(wt, k);
      if (nd < (dist.get(k) ?? Infinity)) {
        if (!dist.has(k)) open.push({ tx: nx, ty: ny });
        dist.set(k, nd);
        prev.set(k, ck);
      }
    }
  }
  return null;
}

/** Path cells only touch their neighbours in the list (no 2x2 blobs / side-by-side runs). @param {Tile[]} cells */
const clean = (cells) =>
  cells.every((a, i) => cells.every((b, j) => Math.abs(i - j) <= 1 || Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty) > 1));

/**
 * Extra entrances + forks for this course (Aaron: "multiple entrances, but not every round … make it harder as we
 * go … can also have multiple routes"). Entrances: an edge cell (away from other spawns) wiggles to a side of the
 * main path between 30% and 75% along it. Forks: leave the main path, rejoin >= 5 cells later; pests split between
 * the two. Junctions stay >= 3 main-path cells apart. A map that cannot fit one simply gets fewer (course.js
 * re-rolls and scores those out).
 * @param {Tile[]} main @param {CourseRules} rules @param {Rng} rng
 * @returns {{entrances: Linkage[], forks: Linkage[]}}
 */
function genExtraRoutes(main, rules, rng) {
  const W = rules.width, H = rules.height, L = main.length;
  const used = new Set(main.map(tkey));
  const idx = new Map(main.map((p, i) => /** @type {[string, number]} */ ([tkey(p), i])));
  /** @param {number} x @param {number} y @returns {string[]} keys of the used (path) neighbours */
  const pathNb = (x, y) => N4.map(([dx, dy]) => key(x + dx, y + dy)).filter((k) => used.has(k));
  /** @param {number} x @param {number} y @returns {boolean} */
  const inner = (x, y) => x > 0 && y > 0 && x < W - 1 && y < H - 1;
  /** @param {number} x @param {number} y @returns {boolean} */
  const free = (x, y) => inner(x, y) && !used.has(key(x, y)) && pathNb(x, y).length === 0;
  /** @type {Linkage[]} */
  const entrances = [];
  /** @type {Linkage[]} */
  const forks = [];
  const junction = new Set();
  /** @param {number} i @returns {boolean} */
  const nearJunction = (i) => [...junction].some((j) => Math.abs(j - i) < 3);

  // The entrance count is fixed per course band (design), not a chance. Several tries each.
  const maxE = Math.max(0, rules.entrances - 1);
  for (let tries = 0; entrances.length < maxE && tries < 8 * maxE; tries++) {
    const spawns = [at(main, 0), ...entrances.map((e) => at(e.cells, 0))];
    const starts = [];
    for (let y = 1; y < H - 1; y++) starts.push({ tx: 0, ty: y });
    for (let x = 1; x < W - 3; x++) {
      starts.push({ tx: x, ty: 0 });
      starts.push({ tx: x, ty: H - 1 });
    }
    const ok = starts.filter(
      (s) =>
        !used.has(tkey(s)) &&
        pathNb(s.tx, s.ty).length === 0 &&
        spawns.every((p) => Math.abs(p.tx - s.tx) + Math.abs(p.ty - s.ty) >= 5)
    );
    if (!ok.length) break;
    const pick = [at(ok, rng.int(0, ok.length - 1))];
    const lo = Math.floor(L * 0.3), hi = Math.floor(L * 0.75);
    /** @param {number} x @param {number} y @returns {boolean} */
    const goal = (x, y) => {
      if (!inner(x, y) || used.has(key(x, y))) return false;
      const nb = pathNb(x, y);
      if (nb.length !== 1) return false;
      const i = idx.get(at(nb, 0));
      return i != null && i >= lo && i <= hi && !nearJunction(i);
    };
    const cells = link(rng, W, H, used, pick, goal, free);
    if (!cells || cells.length < 3 || !clean(cells)) continue;
    const end = at(cells, cells.length - 1);
    const join = idx.get(at(pathNb(end.tx, end.ty), 0));
    if (join == null) continue;
    cells.forEach((c) => used.add(tkey(c)));
    junction.add(join);
    entrances.push({ cells, join });
  }

  // Forks: leave main at i, rejoin at j (j - i >= 5).
  for (let f = 0; f < rules.maxForks; f++) {
    if (!rng.chance(rules.forkChance)) break;
    let done = false;
    for (let tries = 0; tries < 16 && !done; tries++) {
      const i = rng.int(Math.floor(L * 0.12), Math.floor(L * 0.6));
      if (nearJunction(i)) continue;
      const a = at(main, i);
      const starts = N4.map(([dx, dy]) => ({ tx: a.tx + dx, ty: a.ty + dy })).filter(
        (c) => inner(c.tx, c.ty) && !used.has(tkey(c)) && pathNb(c.tx, c.ty).length === 1
      );
      if (!starts.length) continue;
      /** @param {number} x @param {number} y @returns {boolean} */
      const goal = (x, y) => {
        if (!inner(x, y) || used.has(key(x, y))) return false;
        const nb = pathNb(x, y);
        if (nb.length !== 1) return false;
        const j = idx.get(at(nb, 0));
        return j != null && j >= i + 5 && j <= L - 3 && !nearJunction(j);
      };
      const cells = link(rng, W, H, used, starts, goal, free);
      if (!cells || cells.length < 3 || !clean(cells)) continue;
      const end = at(cells, cells.length - 1);
      const j = idx.get(at(pathNb(end.tx, end.ty), 0));
      if (j == null) continue;
      cells.forEach((c) => used.add(tkey(c)));
      junction.add(i);
      junction.add(j);
      forks.push({ cells, join: i, to: j });
      done = true;
    }
  }
  return { entrances, forks };
}

/**
 * All routes: each entrance × (no fork | each fork that starts after it joins). Route cells run from the entrance's
 * edge cell to the bed; a fork route detours through the fork cells and back onto the main road.
 * @param {Tile[]} main @param {{entrances: Linkage[], forks: Linkage[]}} extra
 * @returns {Route[]}
 */
function buildRoutes(main, extra) {
  const L = main.length;
  /** @type {{prefix: Tile[], join: number}[]} */
  const ents = [{ prefix: [], join: 0 }, ...extra.entrances.map((e) => ({ prefix: e.cells, join: e.join }))];
  /** @type {Route[]} */
  const routes = [];
  ents.forEach((en, ei) => {
    routes.push({ entrance: ei, cells: [...en.prefix, ...main.slice(en.join)] });
    for (const f of extra.forks) {
      if (f.join > en.join) {
        routes.push({
          entrance: ei,
          cells: [...en.prefix, ...main.slice(en.join, f.join + 1), ...f.cells, ...main.slice(f.to, L)],
        });
      }
    }
  });
  return routes;
}

/**
 * One layout attempt: main path + extra entrances/forks -> every route. course.js re-rolls this (best-of-N) until
 * the terrain score and the entrance count both meet the design's bar.
 * @param {CourseRules} rules @param {Rng} rng
 * @returns {RouteLayout}
 */
export function generateRoutes(rules, rng) {
  const main = genPath(rng, rules);
  const extra = genExtraRoutes(main, rules, rng);
  const routes = buildRoutes(main, extra);
  const pathCells = new Set();
  for (const r of routes) for (const c of r.cells) pathCells.add(tkey(c));
  // One entrance tile per entrance index, in index order (genExtraRoutes adds them in order, so no gaps).
  /** @type {Tile[]} */
  const entrances = [];
  for (const r of routes) {
    if (entrances.length <= r.entrance) entrances[r.entrance] = at(r.cells, 0);
  }
  return { entrances, bed: at(main, main.length - 1), routes, pathCells };
}