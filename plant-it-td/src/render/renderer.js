'use strict';
// Canvas renderer for the battlefield. The garden is DOM (see ui/screen_garden.js); only matches use the canvas.
// World units are tiles. TILE = logical pixels per tile on the backing canvas; the canvas is scaled with CSS to fit.
// Layers (back to front): ground tiles -> path -> shrapnel zones -> range ring / placement ghost -> towers ->
//   ground enemies -> flying enemies -> projectiles -> particles -> HP bars.
PIT.renderer = (() => {
  const TILE = 64, SEAM = 0.75;
  let canvas, g, dpr = 1, bg = null, bgKey = '', vw = 1, vh = 1;
  // CAMERA (Aaron: "can't middle mouse click or move around the level"). The canvas fills the space between HUD and
  // tray; the map is fitted (fit scale) and the player can zoom in up to MAX_ZOOM and pan. cam.cx/cy = view centre in
  // world px. Input: middle/right drag or two-finger drag = pan, wheel / pinch = zoom at the cursor, arrows pan,
  // +/- zoom, 0 resets (src/core/input.js).
  const MAX_ZOOM = 3;
  const cam = { zoom: 1, cx: 0, cy: 0, scale: 1, ox: 0, oy: 0 };
  const mapW = () => PIT.MAP_COLS * TILE, mapH = () => PIT.MAP_ROWS * TILE;
  function frame() {
    const fit = Math.min(vw / mapW(), vh / mapH());
    cam.scale = fit * cam.zoom;
    const w = mapW() * cam.scale, h = mapH() * cam.scale;
    cam.ox = w <= vw ? (vw - w) / 2 : PIT.util.clamp(vw / 2 - cam.cx * cam.scale, vw - w, 0);
    cam.oy = h <= vh ? (vh - h) / 2 : PIT.util.clamp(vh / 2 - cam.cy * cam.scale, vh - h, 0);
    cam.cx = (vw / 2 - cam.ox) / cam.scale; cam.cy = (vh / 2 - cam.oy) / cam.scale;   // keep centre consistent after clamping
  }
  const r = {
    TILE, cam,
    get canvas() { return canvas; },
    init(el) { canvas = el; g = canvas.getContext('2d'); this.resize(); window.addEventListener('resize', () => this.resize()); },

    resize() {
      // Backing store = CSS size × devicePixelRatio (capped at 2 for perf).
      dpr = Math.min(2, window.devicePixelRatio || 1);
      vw = Math.max(1, canvas.clientWidth); vh = Math.max(1, canvas.clientHeight);
      canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
      frame();
    },
    resetCamera() { cam.zoom = 1; cam.cx = mapW() / 2; cam.cy = mapH() / 2; frame(); },
    /** Pan by screen CSS px. */
    pan(dx, dy) { cam.cx -= dx / cam.scale; cam.cy -= dy / cam.scale; frame(); },
    /** Zoom by factor around a screen CSS point (keeps the world point under the cursor fixed). */
    zoomAt(f, sx = vw / 2, sy = vh / 2) {
      const wx = (sx - cam.ox) / cam.scale, wy = (sy - cam.oy) / cam.scale;
      cam.zoom = PIT.util.clamp(cam.zoom * f, 1, MAX_ZOOM);
      const fit = Math.min(vw / mapW(), vh / mapH()); cam.scale = fit * cam.zoom;
      cam.cx = wx + (vw / 2 - sx) / cam.scale; cam.cy = wy + (vh / 2 - sy) / cam.scale;
      frame();
    },
    /** Backing-store px -> world px (inverse of the draw transform; used by input.js). */
    screenToWorld: (sx, sy) => ({ x: (sx / dpr - cam.ox) / cam.scale, y: (sy / dpr - cam.oy) / cam.scale }),

    /** Pick the path sprite for a cell from which neighbours are path (art thread's autotile set). */
    pathTile(grid, x, y) {
      const isPath = (tx, ty) => grid.inBounds(tx, ty) && '#SE'.includes(grid.tiles[ty][tx]);
      // Spawn/exit are full tiles (grass + stub + burrow/gate). Suffix = side the path leaves from.
      const ch = grid.tiles[y][x];
      if (ch === 'S' || ch === 'E') {
        const side = isPath(x, y - 1) ? 'n' : isPath(x + 1, y) ? 'e' : isPath(x, y + 1) ? 's' : 'w';
        return (ch === 'S' ? 'tile_path_start_' : 'tile_path_end_') + side;
      }
      const c = { n: isPath(x, y - 1), s: isPath(x, y + 1), e: isPath(x + 1, y), w: isPath(x - 1, y) };
      const k = (c.n ? 'n' : '') + (c.s ? 's' : '') + (c.e ? 'e' : '') + (c.w ? 'w' : '');
      const TILES = {
        ew: 'h', ns: 'v', ne: 'ne', nw: 'nw', se: 'se', sw: 'sw',
        new: 't_n', sew: 't_s', nse: 't_e', nsw: 't_w', nsew: 'cross',
        e: 'h', w: 'h', n: 'v', s: 'v',
      };
      return TILES[k] ? 'tile_path_' + TILES[k] : 'tile_path';
    },

    /** Edge-aware terrain: tile_<kind>_<mask>, mask = sides (n,e,s,w order) bordering the SAME terrain
     *  ("none" for a lone patch). Map edges count as same so lakes run off-screen. Bridges count as water. */
    TERRAIN: { '~': 'water', ',': 'sand', ':': 'stone' },
    terrainSame(grid, ch, tx, ty) {
      if (!grid.inBounds(tx, ty)) return true;
      const o = grid.tiles[ty][tx];
      return o === ch || (ch === '~' && grid.bridges?.has(tx + ',' + ty));
    },
    terrainTile(grid, x, y, ch) {
      const kind = this.TERRAIN[ch], same = (dx, dy) => this.terrainSame(grid, ch, x + dx, y + dy);
      const mask = (same(0, -1) ? 'n' : '') + (same(1, 0) ? 'e' : '') + (same(0, 1) ? 's' : '') + (same(-1, 0) ? 'w' : '');
      const id = `tile_${kind}_${mask || 'none'}`;
      return PIT.sprites.has(id) ? id : 'tile_' + kind;
    },
    /** Inner-corner overlays: both orthogonal sides are the same terrain but the diagonal is not. */
    terrainNotches(grid, x, y, ch) {
      const kind = this.TERRAIN[ch], out = [];
      for (const [k, dx, dy] of [['ne', 1, -1], ['nw', -1, -1], ['se', 1, 1], ['sw', -1, 1]]) {
        if (this.terrainSame(grid, ch, x + dx, y) && this.terrainSame(grid, ch, x, y + dy) && !this.terrainSame(grid, ch, x + dx, y + dy)) out.push(`tile_${kind}_notch_${k}`);
      }
      return out;
    },

    /** Pre-render the static map once per match into an offscreen canvas. */
    buildBackground(grid) {
      const c = document.createElement('canvas');
      c.width = grid.W * TILE; c.height = grid.H * TILE;
      const b = c.getContext('2d');
      const has = (id) => PIT.sprites.has(id);
      const grass = has('tile_grass_' + grid.theme) ? 'tile_grass_' + grid.theme : 'tile_grass';   // optional theme variants
      // Deterministic per-cell variety (same course always looks the same).
      const pick = (x, y, list) => { const ok = list.filter(has); return ok.length ? ok[(((x * 73856093) ^ (y * 19349663) ^ (grid.seed || 0)) >>> 0) % ok.length] : null; };
      for (let y = 0; y < grid.H; y++) for (let x = 0; x < grid.W; x++) {
        const ch = grid.tiles[y][x];
        // 65.5 px, centred on the cell: overlaps neighbours by 0.75 px so CSS scaling never shows hairline seams.
        const draw = (id) => id && b.drawImage(PIT.sprites.get(id, TILE), x * TILE - SEAM, y * TILE - SEAM, TILE + 2 * SEAM, TILE + 2 * SEAM);
        switch (ch) {
          case '.': draw(grass); break;
          // buildable decor (cosmetic): all full tiles with grass underneath
          case '*': draw(pick(x, y, ['tile_grass_flowers', 'tile_tallgrass', 'tile_mushrooms', 'tile_flowerbed', 'tile_pebbles']) || grass); break;
          // blocked decor
          case 'x': draw(pick(x, y, ['tile_rock', 'tile_rock', 'tile_boulders']) || 'tile_rock'); break;
          case 'b': draw(pick(x, y, ['tile_bush', 'tile_tree', 'tile_stump', 'tile_log']) || 'tile_rock'); break;
          case '~': case ',': case ':': {
            let id = this.terrainTile(grid, x, y, ch);
            if (ch === '~' && id.endsWith('_nesw') && (((x * 31 + y * 17 + (grid.seed || 0)) >>> 0) % 7 === 0) && has('tile_lilypad')) id = 'tile_lilypad';
            draw(id);
            for (const n of this.terrainNotches(grid, x, y, ch)) draw(n);
            break;
          }
          default: draw(this.pathTile(grid, x, y));   // path tiles include their own grass edges
        }
      }
      return c;
    },

    draw(m, alpha) {
      if (canvas.clientWidth !== vw || canvas.clientHeight !== vh) this.resize();   // screen/layout changed
      const sh = PIT.fx.shake();   // pinecone_blast / pest_reach_end screen shake (0 with reducedMotion)
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, canvas.width, canvas.height);
      const k = dpr * cam.scale;
      g.setTransform(k, 0, 0, k, dpr * (cam.ox + (sh ? (Math.random() - 0.5) * sh : 0)), dpr * (cam.oy + (sh ? (Math.random() - 0.5) * sh : 0)));
      g.imageSmoothingEnabled = true;
      // Rebuild background when the map changes or sprites finish decoding (first frames use placeholders).
      const key = m.grid.mapId + (PIT.sprites.has('tile_grass') ? PIT.sprites.get('tile_grass', TILE).width : 0);
      if (!bg || bgKey !== key || m.t < 1) { bg = this.buildBackground(m.grid); bgKey = key; }
      // Map sits on the page like a framed garden plot: soft drop shadow + wooden frame (camera can show the edges).
      const MW = mapW(), MH = mapH();
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30; g.shadowOffsetY = 12; g.fillStyle = '#2a1d12';
      g.fillRect(-10, -10, MW + 20, MH + 20); g.restore();
      g.fillStyle = '#8a5a33'; g.fillRect(-8, -8, MW + 16, MH + 16);
      g.fillStyle = '#b97a40'; g.fillRect(-8, -8, MW + 16, 3);
      g.drawImage(bg, 0, 0);
      g.strokeStyle = '#2a1d12'; g.lineWidth = 2; g.strokeRect(-1, -1, MW + 2, MH + 2);

      const T = TILE;

      // Seed shrapnel zones (Mortar tier 3; sim calls them patches / perk burn_patch). Biology, not fire: a scuffed
      // soil disc; the flying pellets are particles (seed_shrapnel).
      for (const p of m.patches) { g.fillStyle = 'rgba(94,58,31,0.22)'; g.beginPath(); g.arc(p.x * T, p.y * T, p.r * T, 0, 7); g.fill(); }

      // Mortar telegraph: landing marker (towerAttacks.pinecone_mortar.telegraph = fx_target) under the lobbed shot
      for (const p of m.projectiles) {
        const tg = p.alive && p.arc && PIT.fx.attackSpec(p.kind).telegraph;
        if (!tg) continue;
        const s = (0.7 + 0.08 * Math.sin(m.t * 14)) * T;
        g.globalAlpha = 0.85; g.drawImage(PIT.sprites.get(tg, 64), p.tx * T - s / 2, p.ty * T - s / 2, s, s); g.globalAlpha = 1;
      }

      // Selected tower range / placement ghost
      const ring = (x, y, rad, ok = true) => {
        g.fillStyle = ok ? 'rgba(255,246,224,0.18)' : 'rgba(232,72,74,0.2)';
        g.strokeStyle = ok ? 'rgba(255,246,224,0.8)' : 'rgba(232,72,74,0.8)'; g.lineWidth = 2;
        g.beginPath(); g.arc(x * T, y * T, rad * T, 0, 7); g.fill(); g.stroke();
      };
      if (m.selected) ring(m.selected.x, m.selected.y, m.selected.stats.range);
      if (m.placing && m.hover) {
        const ok = PIT.td.towers.canPlace(m, m.placing, m.hover.tx, m.hover.ty);
        ring(m.hover.tx + 0.5, m.hover.ty + 0.5, PIT.td.towers.statsFor(m.placing, 1).range, ok);
        g.globalAlpha = 0.6; g.drawImage(PIT.sprites.get('tower_' + m.placing, T), m.hover.tx * T, m.hover.ty * T); g.globalAlpha = 1;
      }

      // Towers (tier pips under the pot)
      for (const t of m.towers) {
        // Attack animation (PIT.fx.ATTACKS[id].anim), driven by t.animT 1 -> 0 after each shot.
        const k = t.animT || 0, anim = PIT.fx.ATTACKS[t.id]?.anim;
        let sx = 1, sy = 1, dx = 0, dy = 0;
        if (k > 0) {
          const e = Math.sin(k * Math.PI);                       // 0 -> 1 -> 0
          if (anim === 'recoil') { dx = -Math.cos(t.aim) * 4 * e; dy = -Math.sin(t.aim) * 4 * e; sx = 1 + 0.06 * e; sy = 1 - 0.06 * e; }
          else if (anim === 'puff') { sx = 1 + 0.12 * e; sy = 1 - 0.1 * e; }
          else if (anim === 'lunge') { dx = Math.cos(t.aim) * 14 * e; dy = Math.sin(t.aim) * 14 * e; sx = sy = 1 + 0.08 * e; }
          else if (anim === 'lob') { sy = 1 - 0.15 * e; sx = 1 + 0.08 * e; }
        }
        const S = PIT.fx.attackSpec(t.id);
        // Sunburst Daisy: petals glow (sun_charge) right after it fires
        if (k > 0 && S.onFire === 'sun_charge') {
          g.fillStyle = 'rgba(255,227,138,0.5)'; g.beginPath(); g.arc(t.x * T, (t.y - 0.2) * T, (10 + 26 * (1 - k)) * (T / 64), 0, 7); g.fill();
        }
        // Snapjaw: swap to the bite frame for the first ~0.12 s of the lunge
        const spr = S.biteFrame && k > 0.5 && PIT.sprites.has(S.biteFrame) ? S.biteFrame : 'tower_' + t.id;
        g.save();
        g.translate(t.tx * T + T / 2 + dx, t.ty * T + T + dy);   // anchor at the pot's base so squash looks planted
        g.scale(sx, sy);
        g.drawImage(PIT.sprites.get(spr, T), -T / 2, -T);
        g.restore();
        for (let i = 0; i < t.tier; i++) { g.fillStyle = '#ffc23c'; g.beginPath(); g.arc(t.tx * T + 22 + i * 10, t.ty * T + T - 4, 3.5, 0, 7); g.fill(); }
      }

      // Enemies: ground first, then flying on top. Sprites face LEFT, so flip when heading right.
      const frost = PIT.fx.attackSpec('frostmint'), spore = PIT.fx.attackSpec('spore_puffer');
      const drawEnemy = (e) => {
        const size = (e.isBoss ? 1.4 : 0.8) * T;
        const bob = e.flying ? Math.sin(m.t * 8 + e.wobble) * 4 : 0;
        const ey = e.y * T + bob - (e.flying ? 10 : 0);
        const slowed = e.st.slow?.t > 0, poisoned = !!e.st.poison?.length;
        if (e.flying) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(e.x * T, e.y * T + 0.3 * T, 0.22 * T, 0.06 * T, 0, 0, 7); g.fill(); }
        g.save();
        g.translate(e.x * T, ey);
        if (Math.cos(e.dir) > 0.01) g.scale(-1, 1);
        if (e.untargetable) g.globalAlpha = 0.35;        // burrowed
        // Hit flash > slow tint > poison tint (same filters as assets/attack-demo.html).
        // TODO(perf): canvas filter is slow on some mobiles; swap for pre-tinted sprite copies if profiling says so.
        if (PIT.fx.flashing(e)) g.filter = 'brightness(2.2)';
        else if (slowed) g.filter = 'hue-rotate(160deg) saturate(0.5) brightness(1.2)';
        else if (poisoned) g.filter = 'hue-rotate(230deg) saturate(0.8)';
        g.drawImage(PIT.sprites.get('enemy_' + e.def.id, size), -size / 2, -size / 2);
        g.restore();
        // Status overlays from particles.json towerAttacks.*.statusOverlay (fx_frozen on the body, fx_poisoned above)
        if (!e.untargetable) {
          const sc = e.isBoss ? 1.5 : 1;
          if (slowed && frost.statusOverlay && PIT.sprites.has(frost.statusOverlay)) { const s = 0.62 * T * sc; g.globalAlpha = 0.9; g.drawImage(PIT.sprites.get(frost.statusOverlay, 64), e.x * T - s / 2, ey - s / 2, s, s); g.globalAlpha = 1; }
          if (poisoned && spore.statusOverlay && PIT.sprites.has(spore.statusOverlay)) { const s = 0.47 * T * sc; g.drawImage(PIT.sprites.get(spore.statusOverlay, 64), e.x * T - s / 2, ey - size * 0.45 - s / 2, s, s); }
        }
      };
      for (const e of m.enemies) if (e.alive && !e.flying) drawEnemy(e);
      for (const e of m.enemies) if (e.alive && e.flying) drawEnemy(e);

      // Projectiles
      // Look comes from particles.json towerAttacks.<id>.projectile (sprite, size px, rotateToHeading, pulse,
      // arcHeight px, spin deg/s, shadow). Sim speed/flight time stay in balance.json; only the look is art data.
      const projSprite = { thornling: 'proj_thorn', frostmint: 'proj_frost', spore_puffer: 'proj_spore', sunburst_daisy: 'proj_sunray', pinecone_mortar: 'proj_pinecone' };
      for (const p of m.projectiles) {
        if (!p.alive) continue;
        const S = PIT.fx.attackSpec(p.kind), P = S.projectile;
        // No `projectile` in the art spec = nothing drawn in flight (Frostmint pulse, Sunburst hotspot). The sim's
        // projectile still times the hit (Sunburst: travel time ≈ the 0.4 s aim).
        if (Object.keys(S).length && !P) continue;
        const id = P?.sprite || projSprite[p.kind] || 'proj_thorn';
        let s = P?.size ? (P.size / 64) * T : p.arc ? 0.45 * T : 0.35 * T;
        if (P?.pulse) s *= 1 + Math.sin(m.t * 16) * 0.12;
        let z = p.z || 0;
        if (p.arc) {
          const k = Math.min(1, p.t / p.flight);
          if (P?.arcHeight) z = Math.sin(k * Math.PI) * (P.arcHeight / 64);
          if (P?.shadow !== false) { g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(p.x * T, p.y * T + 0.12 * T, 0.16 * T * (1 - z * 0.3), 0.06 * T, 0, 0, 7); g.fill(); }
        }
        g.save();
        g.translate(p.x * T, (p.y - z) * T);
        if (p.arc && P?.spin) g.rotate(p.t * P.spin * Math.PI / 180);
        else if (!P || P.rotateToHeading || !p.arc) { if (!P || P.rotateToHeading) g.rotate(Math.atan2(p.ty - p.y, p.tx - p.x)); }
        g.drawImage(PIT.sprites.get(id, 64), -s / 2, -s / 2, s, s);
        g.restore();
      }

      // Particles (generated in code, src/fx/particles.js)
      PIT.fx.draw(g, 'world', T);
      g.globalAlpha = 1;

      // HP bars (only when damaged, always for bosses)
      for (const e of m.enemies) {
        if (!e.alive || (e.hp >= e.maxHp && !e.isBoss)) continue;
        const w = (e.isBoss ? 1.2 : 0.6) * T, x = e.x * T - w / 2, y = e.y * T - (e.isBoss ? 0.8 : 0.5) * T - (e.flying ? 10 : 0);
        g.fillStyle = '#2a1d12'; g.fillRect(x - 1, y - 1, w + 2, 7);
        g.fillStyle = e.st.poison?.length ? '#9b6bd6' : '#4fae45'; g.fillRect(x, y, w * Math.max(0, e.hp / e.maxHp), 5);
      }
    },

    clear() { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); },
  };
  return r;
})();
