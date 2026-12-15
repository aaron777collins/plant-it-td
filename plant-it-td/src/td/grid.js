'use strict';
// Map grid + path. Builds a per-match Grid from a generated course (PIT.courses.get(n).rows).
//   grid.tiles[ty][tx]   char: '.' grass, '*' decor grass, ',' sand, ':' stone (buildable) · '#','S','E' path · '~' water, 'x' rock, 'b' bush
//   grid.path            array of tile centres [{x, y}] in TILE units from S to E (ground route)
//   grid.pathLen         total length in tiles
//   grid.buildable(tx,ty) true for grass/flowers/sand tiles without a tower
//   grid.pointAt(d, r)   {x, y, dir} at distance d (tiles) along route r (default 0 = main); enemies store `d` + `route`
//   grid.routes[r]       { entrance, path, len, spawn, flyLen } (course.routes; extra entrances and forks)
//   grid.routesFrom(lane) route indices that start at entrance `lane`
//   grid.allPath         every path tile centre on any route (for placement helpers / bots)
// Flying enemies ignore the path: they fly a straight line from their entrance to the exit (grid.flyPointAt(d, r)).
PIT.td.grid = {
  BUILDABLE: '.*,:',   // grass, decor grass, sand, stone
  /** @param course  a course from PIT.courses.get(n) (needs .rows, .id, .name, .theme) */
  create(course) {
    const M = course, mapId = course.id;
    const tiles = M.rows.map((r) => r.split(''));
    const H = tiles.length, W = tiles[0].length;
    const find = (ch) => { const out = []; tiles.forEach((row, y) => row.forEach((c, x) => c === ch && out.push({ x, y }))); return out; };
    const E = find('E')[0];
    let S = find('S')[0];
    if (!S || !E) throw new Error(`map ${mapId}: needs an S and one E`);
    if (M.routes?.length) return this.fromRoutes(M, tiles, E);

    // Walk from S along path tiles until E. Requires a single, non-branching, 1-wide path.
    const walk = (c) => c === '#' || c === 'E';
    const path = [{ x: S.x + 0.5, y: S.y + 0.5 }];
    let cur = S, prev = null, guard = 0;
    while (!(cur.x === E.x && cur.y === E.y)) {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy }))
        .filter((p) => p.y >= 0 && p.y < H && p.x >= 0 && p.x < W && walk(tiles[p.y][p.x]) && !(prev && p.x === prev.x && p.y === prev.y));
      if (nb.length !== 1) throw new Error(`map ${mapId}: path ${nb.length ? 'branches' : 'dead-ends'} at ${cur.x},${cur.y}`);
      prev = cur; cur = nb[0];
      path.push({ x: cur.x + 0.5, y: cur.y + 0.5 });
      if (++guard > W * H) throw new Error(`map ${mapId}: path loops`);
    }
    // Cumulative distances for O(log n) pointAt.
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));

    return this.finish(M, tiles, [{ entrance: 0, cells: path.map((p) => ({ x: p.x - 0.5, y: p.y - 0.5 })) }], E);
  },

  /** Generated courses carry their routes; no walking needed (paths may branch/merge). */
  fromRoutes(M, tiles, E) { return this.finish(M, tiles, M.routes, E); },

  finish(M, tiles, routeDefs, E) {
    const mapId = M.id, H = tiles.length, W = tiles[0].length;
    const routes = routeDefs.map((r) => {
      const path = r.cells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
      const cum = [0];
      for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
      const S = r.cells[0];
      return { entrance: r.entrance, path, cum, len: cum[cum.length - 1], spawn: S, flyLen: Math.hypot(E.x - S.x, E.y - S.y) };
    });
    const seen = new Set(), allPath = [];
    for (const r of routes) for (const p of r.path) { const k = p.x + ',' + p.y; if (!seen.has(k)) { seen.add(k); allPath.push(p); } }
    const main = routes[0], path = main.path, S = main.spawn;
    const occupied = new Map();  // "tx,ty" -> tower
    const grid = {
      mapId, name: M.name, theme: M.theme, seed: M.seed, W, H, tiles, path, pathLen: main.len, spawn: S, exit: E,
      routes, allPath, entrances: 1 + Math.max(...routes.map((r) => r.entrance)),
      routesFrom: (lane) => { const out = []; routes.forEach((r, i) => r.entrance === lane && out.push(i)); return out.length ? out : [0]; },
      inBounds: (tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < H,
      buildable: (tx, ty) => grid.inBounds(tx, ty) && PIT.td.grid.BUILDABLE.includes(tiles[ty][tx]) && !occupied.has(tx + ',' + ty),
      towerAt: (tx, ty) => occupied.get(tx + ',' + ty) || null,
      occupy: (tx, ty, tower) => occupied.set(tx + ',' + ty, tower),
      free: (tx, ty) => occupied.delete(tx + ',' + ty),
      pointAt(d, r = 0) {
        const R = routes[r] || main, path = R.path, cum = R.cum;
        if (d <= 0) return { x: path[0].x, y: path[0].y, dir: 0 };
        if (d >= R.len) { const p = path[path.length - 1]; return { x: p.x, y: p.y, dir: 0 }; }
        let lo = 0, hi = cum.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= d) lo = mid; else hi = mid; }
        const a = path[lo], b = path[hi], t = (d - cum[lo]) / (cum[hi] - cum[lo]);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dir: Math.atan2(b.y - a.y, b.x - a.x) };
      },
      flyLen: main.flyLen,
      flyPointAt(d, r = 0) {
        const R = routes[r] || main, S = R.spawn, t = PIT.util.clamp(d / R.flyLen, 0, 1);
        return { x: S.x + 0.5 + (E.x - S.x) * t, y: S.y + 0.5 + (E.y - S.y) * t, dir: Math.atan2(E.y - S.y, E.x - S.x) };
      },
    };
    return grid;
  },
};
