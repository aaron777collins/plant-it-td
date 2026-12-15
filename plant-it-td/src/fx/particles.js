'use strict';
// =====================================================================================================
//  PARTICLE SYSTEM. All particles are generated in code (Aaron: "remove particles from the art, generate them in
//  game, separate thing"). Sprites contain no sparkles, snowflakes, spores or drips; this module draws them.
//
//  Two layers:
//    'world'  : battlefield, units = tiles, drawn by the renderer onto #world (PIT.fx.draw(g, 'world', TILE))
//    'screen' : DOM screens (garden, menus), units = CSS px, drawn onto the #fx overlay canvas every frame
//
//  API
//    PIT.fx.emit(preset, x, y, { layer, color, count, scale, text })     one-off burst
//    PIT.fx.attach(key, preset, getPos, { layer, rate })                 ambient emitter; getPos() -> {x,y} or null
//    PIT.fx.detach(key) / PIT.fx.detachPrefix('garden:') / PIT.fx.clear(layer)
//  Effects are data. Two sources, looked up in this order:
//    1. PIT.PARTICLES.effects (assets/particles.json, owned by the ART thread; px at a 64 px tile, degrees, seconds).
//       Also PIT.PARTICLES.towerAttacks: how each plant attacks (onFire / projectile / onHit / pulse / cloud /
//       statusOverlay / ambient / biteFrame / telegraph). See docs/ATTACKS.md.
//    2. PRESETS below (world units = tiles, radians): fallbacks for anything particles.json doesn't define yet.
//  Tune numbers in the data, never draw particles anywhere else.
//  Cosmetic only: uses Math.random, never touches sim state. Respects settings.reducedMotion (fewer, calmer).
// =====================================================================================================
PIT.fx = (() => {
  const MAX = 600;
  const parts = { world: [], screen: [] };
  const emitters = new Map();
  const PX = 64;   // screen-layer px per world unit, so one preset works on both layers
  const C = () => PIT.PALETTE || {};
  const col = {
    white: '#ffffff', frost: () => C().frost?.['700'] || '#3aa6d0', frostLight: () => C().frost?.['300'] || '#9fe8ff',
    spore: () => C().spore?.['300'] || '#cfb0ff', sporeDark: () => C().spore?.['500'] || '#9b6bd6',
    water: () => C().water || '#5cc3e8', sun: () => C().sun?.['300'] || '#ffe38a', sunDeep: () => C().sun?.['500'] || '#ffc23c',
    leaf: () => C().leaf?.['500'] || '#4fae45', leafLight: () => C().leaf?.['300'] || '#93d86a', red: () => C().red || '#e8484a',
    orange: () => C().orange || '#ff8a2a', soil: () => C().soil?.['500'] || '#8a5a33',
  };
  const SPEC = () => PIT.PARTICLES?.effects || {};
  const TA = () => PIT.PARTICLES?.towerAttacks || {};
  const ALIAS = { sparkle: 'plant_grown_dew' };   // legacy preset name -> particles.json effect (grown plants drip dew)
  const resolve = (n) => (ALIAS[n] && SPEC()[ALIAS[n]] ? ALIAS[n] : n);
  const DEG = Math.PI / 180;
  // [a,b] -> a..b over life; [a,b,c] -> a..b..c (in-out); number -> constant
  const lerp = (a, k) => !Array.isArray(a) ? a : a.length === 3 ? (k < 0.5 ? a[0] + (a[1] - a[0]) * k * 2 : a[1] + (a[2] - a[1]) * (k - 0.5) * 2) : a[0] + (a[1] - a[0]) * k;
  let clock = 0, shakeAmt = 0, seq = 0;
  const flashes = new WeakMap();   // enemy -> clock time its hit flash ends (pest_hit.flashSprite)
  const R = (a) => (Array.isArray(a) ? a[0] + Math.random() * (a[1] - a[0]) : a);
  const pickColor = (c) => { const v = Array.isArray(c) ? c[Math.floor(Math.random() * c.length)] : c; return typeof v === 'function' ? v() : v; };

  // Pest body colours for death bits (main colour of each sprite; GUESS, tweak to the art).
  const PEST_COLOR = { aphid: '#93d86a', caterpillar: '#4fae45', locust: '#c8b44a', beetle: '#3b5bb8', slug: '#c49a6c', garden_snail: '#b07a4a', mole: '#5e3a1f' };

  // ---- presets (world units: tiles, seconds). angle: radians, −π/2 = up.
  const PRESETS = {
    // Ambient (attached)
    frost_flakes: { shape: 'flake', rate: 2.5, life: [1.2, 1.8], speed: [0.2, 0.4], angle: [-1.9, -1.2], area: 0.35, oy: -0.1, size: [0.05, 0.08], color: [col.white, col.white, col.frost], drag: 0.98, spin: 2, fade: true },
    spore_puffs:  { shape: 'puff', rate: 2, life: [1.4, 2.0], speed: [0.25, 0.45], angle: [-1.9, -1.2], area: 0.2, oy: -0.3, size: [0.05, 0.08], grow: 2, color: [col.spore], alpha: 0.75, fade: true },
    plant_grown_dew: { shape: 'drop', rate: 0.8, life: [0.7, 0.9], speed: 0, area: 0.2, oy: -0.28, gravity: 1.2, size: [0.035, 0.045], color: [col.water], fade: true },   // fallback
    sparkle:      { shape: 'spark', rate: 1.6, life: [0.6, 1.0], speed: 0, area: 0.3, oy: -0.25, size: [0.07, 0.12], color: [col.white], twinkle: true },
    barrel_drip:  { shape: 'drop', rate: 1.0, life: [0.6, 0.8], speed: [0, 0.1], angle: 1.57, area: 0.02, ox: 0.28, oy: 0.1, gravity: 3, size: [0.035, 0.05], color: [col.water], fade: true },
    barrel_rain:  { shape: 'drop', rate: 0.6, life: [0.35, 0.5], speed: [1.6, 2.0], angle: 1.57, area: 0.15, oy: -0.75, size: [0.03, 0.045], color: [col.water], fade: true },
    // Bursts
    spore_cloud:  { shape: 'puff', count: 10, life: [0.9, 1.4], speed: [0.1, 0.5], angle: [0, 6.28], area: 0.3, size: [0.1, 0.18], grow: 1.8, color: [col.spore, col.sporeDark], alpha: 0.6, fade: true },
    death_bits:   { shape: 'bit', count: 6, life: [0.4, 0.7], speed: [1.8, 3.2], angle: [0, 6.28], size: [0.04, 0.07], gravity: 5, spin: 10, color: [col.sun], fade: true },
    hit_flash:    { shape: 'ring', count: 1, life: 0.15, speed: 0, size: [0.12, 0.12], grow: 2.5, color: [col.sun], fade: true },
    frost_hit:    { shape: 'flake', count: 4, life: [0.4, 0.6], speed: [0.6, 1.2], angle: [0, 6.28], size: [0.04, 0.06], color: [col.white, col.frostLight], fade: true, spin: 4 },
    splash_boom:  { shape: 'puff', count: 8, life: [0.3, 0.5], speed: [1, 2], angle: [0, 6.28], size: [0.06, 0.1], grow: 1.5, color: [col.orange, col.sunDeep], fade: true },
    ember:        { shape: 'circle', count: 2, life: [0.4, 0.7], speed: [0.3, 0.6], angle: [-1.9, -1.2], area: 0.5, size: [0.03, 0.05], color: [col.orange, col.sunDeep], fade: true },
    // Mortar tier 3 'seed shrapnel' (theme rule: real biology, no fire): pellets pinging around the impact zone
    seed_shrapnel:{ shape: 'bit', count: 2, life: [0.25, 0.45], speed: [1.2, 2.4], angle: [0, 6.28], area: 0.6, size: [0.025, 0.04], gravity: 2, spin: 14, color: ['#6b4a2a', '#c49a6c', '#3b2414'], fade: true },
    poison_bubble:{ shape: 'ringFill', count: 1, life: [0.5, 0.8], speed: [0.3, 0.5], angle: [-1.8, -1.3], area: 0.15, size: [0.03, 0.05], grow: 1.3, color: [col.sporeDark], fade: true },
    leaf_burst:   { shape: 'leaf', count: 7, life: [0.5, 0.8], speed: [1.2, 2.2], angle: [-2.8, -0.3], size: [0.06, 0.09], gravity: 3, spin: 8, color: [col.leaf, col.leafLight], fade: true },
    gold_burst:   { shape: 'spark', count: 10, life: [0.5, 0.8], speed: [1, 2], angle: [0, 6.28], size: [0.06, 0.1], color: [col.sunDeep, col.sun, col.white], fade: true },
    dirt:         { shape: 'bit', count: 8, life: [0.4, 0.7], speed: [1, 2.2], angle: [-2.8, -0.3], size: [0.04, 0.07], gravity: 6, spin: 6, color: [col.soil], fade: true },
    leak_puff:    { shape: 'puff', count: 6, life: [0.4, 0.6], speed: [0.5, 1], angle: [0, 6.28], size: [0.08, 0.12], grow: 1.6, color: [col.red], alpha: 0.7, fade: true },
    // Attack effects (see ATTACKS below and docs/ATTACKS.md)
    spit:         { shape: 'puff', count: 3, life: [0.15, 0.25], speed: [0.6, 1.0], angleFromAim: 0.5, size: [0.03, 0.05], grow: 1.5, color: [col.leafLight], fade: true },
    thorn_hit:    { shape: 'bit', count: 3, life: [0.2, 0.35], speed: [1, 1.8], angle: [0, 6.28], size: [0.025, 0.04], spin: 12, color: [col.leaf, col.soil], fade: true },
    frost_breath: { shape: 'puff', count: 4, life: [0.25, 0.4], speed: [0.6, 1.1], angleFromAim: 0.4, size: [0.04, 0.07], grow: 1.8, color: [col.white, col.frostLight], alpha: 0.8, fade: true },
    frost_trail:  { shape: 'flake', count: 1, life: [0.25, 0.4], speed: [0, 0.2], angle: [0, 6.28], size: [0.03, 0.045], color: [col.white, col.frostLight], fade: true },
    spore_burst:  { shape: 'puff', count: 5, life: [0.3, 0.5], speed: [0.4, 0.9], angle: [-2.4, -0.7], oy: -0.3, size: [0.04, 0.07], grow: 1.6, color: [col.spore], alpha: 0.8, fade: true },
    spore_trail:  { shape: 'puff', count: 1, life: [0.3, 0.5], speed: [0, 0.15], angle: [0, 6.28], size: [0.025, 0.04], grow: 1.5, color: [col.spore], alpha: 0.6, fade: true },
    sun_flare:    { shape: 'spark', count: 6, life: [0.2, 0.35], speed: [0.8, 1.4], angle: [0, 6.28], oy: -0.2, size: [0.04, 0.07], color: [col.sunDeep, col.sun, col.white], fade: true },
    sun_trail:    { shape: 'spark', count: 1, life: [0.15, 0.25], speed: 0, size: [0.03, 0.05], color: [col.sun, col.white], fade: true },
    sun_burst:    { shape: 'ring', count: 1, life: 0.3, speed: 0, size: [0.2, 0.2], grow: 2.2, color: [col.sunDeep], fade: true },
    chomp:        { shape: 'chomp', count: 1, life: 0.22, speed: 0, size: [0.28, 0.28], grow: 0.7, color: [col.white], fade: true },
    shell_shards: { shape: 'bit', count: 5, life: [0.3, 0.5], speed: [1.2, 2.2], angle: [0, 6.28], size: [0.03, 0.05], gravity: 4, spin: 14, color: ['#9a9a8a', '#c9c9bb'], fade: true },
    mortar_smoke: { shape: 'puff', count: 5, life: [0.4, 0.7], speed: [0.3, 0.7], angle: [-2.0, -1.1], oy: -0.35, size: [0.05, 0.08], grow: 2.2, color: ['#e9e2d0', '#c9c2b0'], alpha: 0.8, fade: true },
    mortar_boom:  { shape: 'bit', count: 10, life: [0.4, 0.7], speed: [1.5, 3], angle: [-3.0, -0.1], size: [0.04, 0.07], gravity: 6, spin: 10, color: [col.soil, '#7a4e2a', '#c49a6c'], fade: true },
    float_text:   { shape: 'text', count: 1, life: 0.9, speed: 0.8, angle: -1.57, drag: 0.92, size: [0.3, 0.3], color: [col.sun], fade: true },
  };

  function spawn(P, x, y, layer, o) {
    const list = parts[layer];
    if (list.length >= MAX) return;
    const s = (o.scale || 1) * (layer === 'screen' ? PX : 1);
    // angleFromAim: cone (± value) around o.aim (the tower's firing direction)
    const a = P.angleFromAim != null ? (o.aim ?? -1.57) + (Math.random() * 2 - 1) * P.angleFromAim : R(P.angle ?? 0), sp = R(P.speed ?? 0) * s;
    const ar = (P.area || 0) * s * (o.area || 1), ra = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * ar;
    const life = R(P.life);
    list.push({
      x: x + (P.ox || 0) * s + Math.cos(ra) * rr, y: y + (P.oy || 0) * s + Math.sin(ra) * rr,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life,
      size: R(P.size) * s, grow: P.grow || 1, g: (P.gravity || 0) * s, drag: P.drag ?? 0.96,
      rot: Math.random() * 6.283, vr: (Math.random() - 0.5) * (P.spin || 0),
      color: o.color || pickColor(P.color), alpha: P.alpha ?? 1, shape: P.shape, fade: P.fade, twinkle: P.twinkle, text: o.text,
    });
  }

  const calm = () => !!PIT.state?.settings?.reducedMotion;

  // ---- particles.json interpreter (matches assets/attack-demo.html so the art thread's demo == the game).
  // Layer units: world = tiles (px / 64), screen = CSS px. o: { aim (rad), splash, range (tiles), color, scale }.
  const unit = (layer, o) => (o.scale || 1) * (layer === 'screen' ? 1 : 1 / 64);
  const tilesToLayer = (layer) => (layer === 'screen' ? 64 : 1);
  function spawnSpec(e, x, y, layer, o) {
    const list = parts[layer];
    if (list.length >= MAX) return;
    const u = unit(layer, o), life = R(e.life ?? 0.5);
    let px = x + (e.offsetX || 0) * u, py = y + (e.offsetY || 0) * u, vx = 0, vy = 0;
    if (e.emitAt) { px += (e.emitAt[0] - 32) * u; py += (e.emitAt[1] - 32) * u; }   // point inside a 64 px sprite box
    if (e.area) {
      const a = typeof e.area === 'number' ? e.area * u : (o.splash || 1) * 0.7 * tilesToLayer(layer);
      px += (Math.random() - 0.5) * 2 * a; py += (Math.random() - 0.5) * a;
    }
    if (e.inward) {   // starts on a circle, converges on the point over its life (charge-up)
      const a = Math.random() * 6.283, rad = (e.radius || 20) * u;
      px = x + Math.cos(a) * rad; py = y + (e.offsetY || 0) * u + Math.sin(a) * rad;
      vx = (x - px) / life; vy = (y - py) / life;
    } else {
      const spread = e.spread ?? 360;
      const base = o.aim != null && spread < 360 && e.angle == null ? o.aim : (e.angle ?? 0) * DEG;
      const ang = base + (Math.random() - 0.5) * spread * DEG, sp = R(e.speed ?? 0) * u;
      vx = Math.cos(ang) * sp; vy = Math.sin(ang) * sp;
    }
    const c = pickColor(e.colors || ['#ffffff']);
    const shape = String(e.shape || 'circle');
    list.push({
      spec: 1, x: px, y: py, vx, vy, life, max: life, g: (e.gravity || 0) * u, drag: 1,
      sz: (Array.isArray(e.size) ? e.size : [e.size ?? 4, e.size ?? 4]).map((v) => v * u), alpha: e.alpha || [1, 0],
      rot: Math.random() * 6.283, vr: 4, color: c === 'pestMainColor' ? o.color || '#93d86a' : c,
      shape: shape.startsWith('sprite:') ? 'sprite' : shape, id: shape.startsWith('sprite:') ? shape.slice(7) : null,
    });
  }
  /** One-shot extras of a particles.json effect: ring, sprite flash, text, shake, currency drop, timed emitter. */
  function extrasSpec(name, e, x, y, layer, o) {
    const L = parts[layer], u = unit(layer, o);
    if (e.ring) {
      const r = e.ring, to = r.radiusTo === 'range' ? (o.range || 2) * tilesToLayer(layer) : r.radiusTo === 'splashRadius' ? (o.splash || 1) * tilesToLayer(layer) : (r.radius || 40) * u;
      L.push({ spec: 1, shape: 'ringGrow', x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, life: r.life || 0.4, max: r.life || 0.4, sz: [0, to], alpha: r.alpha || [1, 0], w: (r.width || 4) * u, color: r.color || '#ffffff' });
    }
    if (e.sprite) L.push({ spec: 1, shape: 'sprite', id: e.sprite, x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, life: e.spriteLife || 0.2, max: e.spriteLife || 0.2, sz: [24 * u, 32 * u], alpha: [1, 0.4] });
    if (e.text) { const tx = e.text, lf = tx.life || 0.5; L.push({ spec: 1, shape: 'text', text: tx.value, x, y: y - 20 * u, vx: 0, vy: -(tx.rise || 20) * u / lf, g: 0, drag: 1, rot: 0, vr: 0, life: lf, max: lf, sz: [20 * u, 20 * u], alpha: [1, 0], color: tx.color || '#ffffff' }); }
    if (e.dropCurrency) L.push({ spec: 1, shape: 'sprite', id: e.dropCurrency, x, y: y - 8 * u, vx: 0, vy: -50 * u, g: 0, drag: 1, rot: 0, vr: 0, life: 0.7, max: 0.7, sz: [9 * u, 11 * u], alpha: [1, 0] });
    if (e.shake && !calm()) shakeAmt = Math.max(shakeAmt, e.shake);
    const dur = o.duration ?? e.duration;
    if (dur && e.rate) api.attach('dur:' + seq++, name, () => ({ x, y }), { layer, splash: o.splash, scale: o.scale, until: clock + dur });
  }
  function spawnOne(name, x, y, layer, o) { const S = SPEC()[name]; if (S) spawnSpec(S, x, y, layer, o); else if (PRESETS[name]) spawn(PRESETS[name], x, y, layer, o); }

  function drawSpec(g, p, k) {
    const q = 1 - p.life / p.max, r = Math.max(0, lerp(p.sz, q)) * k;
    const a = Math.max(0, Math.min(1, lerp(p.alpha, q)));
    if (a <= 0.003) return;
    g.save();
    g.globalAlpha = a;
    g.translate(p.x * k, p.y * k);
    g.fillStyle = g.strokeStyle = p.color || '#fff';
    switch (p.shape) {
      case 'ringGrow': g.lineWidth = Math.max(1, p.w * k); g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); break;
      case 'sprite': { const s = r * 2; if (s > 0.5) g.drawImage(PIT.sprites.get(p.id, 64), -s / 2, -s / 2, s, s); break; }
      case 'text':
        g.font = `900 ${Math.round(r)}px ${getComputedStyle(document.documentElement).getPropertyValue('--pit-fonts-display') || 'Trebuchet MS, sans-serif'}`;
        g.textAlign = 'center'; g.lineWidth = Math.max(2, r / 5); g.strokeStyle = '#2a1d12'; g.strokeText(p.text, 0, 0); g.fillText(p.text, 0, 0); break;
      default:
        g.rotate(p.rot);
        switch (p.shape) {
          case 'square': g.fillRect(-r / 2, -r / 2, r, r); break;
          case 'star': g.beginPath(); for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.4 : r; g.lineTo(Math.cos((i * Math.PI) / 4) * rr, Math.sin((i * Math.PI) / 4) * rr); } g.fill(); break;
          case 'flake': g.lineWidth = Math.max(1, k / 40); g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 3; i++) { const an = (i * Math.PI) / 3; g.moveTo(-Math.cos(an) * r, -Math.sin(an) * r); g.lineTo(Math.cos(an) * r, Math.sin(an) * r); } g.stroke(); break;
          case 'leaf': g.beginPath(); g.ellipse(0, 0, r, r * 0.5, 0, 0, 6.283); g.fill(); break;
          case 'seed': g.rotate(-p.rot + Math.atan2(p.vy, p.vx)); g.beginPath(); g.ellipse(0, 0, r, r * 0.55, 0, 0, 6.283); g.fill(); break;   // shrapnel seed, along its flight
          case 'streak': g.rotate(-p.rot + Math.atan2(p.vy, p.vx)); g.lineWidth = Math.max(1, k / 32); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); break;
          case 'ring': g.lineWidth = Math.max(1, r * 0.25); g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); break;
          default: g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
        }
    }
    g.restore();
  }

  function drawShape(g, p, k) {
    if (p.spec) return drawSpec(g, p, k);
    const r = p.size * (1 + (p.grow - 1) * (1 - p.life / p.max));
    g.save();
    g.translate(p.x * k, p.y * k);
    g.rotate(p.rot);
    let a = p.alpha * (p.fade ? Math.min(1, (p.life / p.max) * 1.6) : 1);
    if (p.twinkle) a *= 0.5 + 0.5 * Math.sin((1 - p.life / p.max) * Math.PI);
    g.globalAlpha = Math.max(0, a);
    g.fillStyle = g.strokeStyle = p.color;
    const R = r * k;
    switch (p.shape) {
      case 'circle': case 'puff': g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill(); break;
      case 'ringFill': g.lineWidth = Math.max(1, R * 0.35); g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.stroke(); break;
      case 'ring': g.lineWidth = Math.max(1, R * 0.25); g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.stroke(); break;
      case 'bit': g.fillRect(-R, -R * 0.6, R * 2, R * 1.2); break;
      case 'drop': g.beginPath(); g.moveTo(0, -R * 1.6); g.quadraticCurveTo(R, 0, 0, R); g.quadraticCurveTo(-R, 0, 0, -R * 1.6); g.fill(); break;
      case 'leaf': g.beginPath(); g.ellipse(0, 0, R * 1.4, R * 0.6, 0, 0, 6.283); g.fill(); break;
      case 'spark': // 4-point star
        g.beginPath();
        for (let i = 0; i < 8; i++) { const ang = (i * Math.PI) / 4, rad = i % 2 ? R * 0.3 : R; g.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); }
        g.closePath(); g.fill(); break;
      case 'flake': // 3 crossing strokes
        g.lineWidth = Math.max(1, R * 0.3); g.lineCap = 'round'; g.beginPath();
        for (let i = 0; i < 3; i++) { const ang = (i * Math.PI) / 3; g.moveTo(-Math.cos(ang) * R, -Math.sin(ang) * R); g.lineTo(Math.cos(ang) * R, Math.sin(ang) * R); }
        g.stroke(); break;
      case 'chomp': // two tooth arcs closing
        g.rotate(-p.rot); g.lineWidth = Math.max(2, R * 0.25);
        for (const sgn of [-1, 1]) { g.beginPath(); g.arc(0, sgn * R * 0.35 * (p.life / p.max), R, sgn > 0 ? 3.6 : 0.5, sgn > 0 ? 5.8 : 2.6); g.stroke(); }
        break;
      case 'text':
        g.rotate(-p.rot); g.font = `bold ${Math.round(R)}px ${getComputedStyle(document.documentElement).getPropertyValue('--pit-fonts-display') || 'sans-serif'}`;
        g.textAlign = 'center'; g.lineWidth = Math.max(2, R / 6); g.strokeStyle = '#2a1d12'; g.strokeText(p.text, 0, 0); g.fillText(p.text, 0, 0); break;
    }
    g.restore();
  }

  let overlay = null, og = null;
  const api = {
    PRESETS, PEST_COLOR,
    emit(name, x, y, o = {}) {
      name = resolve(name);
      const layer = o.layer || 'world', S = SPEC()[name];
      if (S) {
        extrasSpec(name, S, x, y, layer, o);
        let n = o.count ?? S.count ?? 0;
        if (calm()) n = Math.ceil(n / 3);
        for (let i = 0; i < n; i++) spawnSpec(S, x, y, layer, o);
        return;
      }
      const P = PRESETS[name]; if (!P) return console.warn('[fx] no effect', name);
      let n = o.count ?? P.count ?? 1;
      if (calm()) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) spawn(P, x, y, layer, o);
    },
    attach(key, name, getPos, o = {}) {
      name = resolve(name);
      emitters.set(key, { name, getPos, layer: o.layer || 'world', rate: o.rate ?? SPEC()[name]?.rate ?? PRESETS[name]?.rate ?? 1, acc: Math.random(), o, until: o.until });
    },
    detach: (key) => emitters.delete(key),
    detachPrefix(prefix) { for (const k of [...emitters.keys()]) if (k.startsWith(prefix)) emitters.delete(k); },
    clear(layer) { if (layer) parts[layer].length = 0; else { parts.world.length = 0; parts.screen.length = 0; } },

    update(dt) {
      clock += dt;
      shakeAmt *= Math.pow(0.85, dt * 60);
      for (const [key, e] of emitters) {
        const pos = e.until != null && clock > e.until ? null : e.getPos();
        if (!pos) { emitters.delete(key); continue; }   // element/tower gone, or timed emitter (cloud) finished
        e.acc += dt * e.rate * (calm() ? 0.35 : 1);
        while (e.acc >= 1) { e.acc -= 1; spawnOne(e.name, pos.x, pos.y, e.layer, e.o); }
      }
      for (const layer of ['world', 'screen']) {
        const L = parts[layer];
        for (const p of L) { p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; }
        if (L.some((p) => p.life <= 0)) parts[layer] = L.filter((p) => p.life > 0);
      }
    },

    /** Screen shake in px (pinecone_blast, pest_reach_end). Renderer offsets the world by ±this. 0 when reducedMotion. */
    shake: () => (shakeAmt > 0.2 ? shakeAmt : 0),
    /** True while an enemy shows its white hit flash (pest_hit.flashSprite seconds). */
    flashing: (e) => (flashes.get(e) || 0) > clock,
    /** towerAttacks entry for a tower id (particles.json), or {}. */
    attackSpec: (id) => TA()[id] || {},

    /** Draw a layer. k = px per unit (TILE for world, 1 for screen). */
    draw(g, layer, k) { for (const p of parts[layer]) drawShape(g, p, k); },

    /** Screen layer overlay canvas (#fx), sized to the viewport. Called every frame from main.js. */
    drawOverlay() {
      if (!overlay) { overlay = document.getElementById('fx'); if (!overlay) return; og = overlay.getContext('2d'); }
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = innerWidth, h = innerHeight;
      if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) { overlay.width = Math.round(w * dpr); overlay.height = Math.round(h * dpr); }
      og.setTransform(dpr, 0, 0, dpr, 0, 0);
      og.clearRect(0, 0, w, h);
      this.draw(og, 'screen', 1);
    },

    /** Helper for DOM emitters: anchor at an element's box (fx, fy = 0..1 inside the box). Null once detached. */
    anchor(el, fx = 0.5, fy = 0.5) {
      return () => {
        if (!el.isConnected) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width * fx, y: r.top + r.height * fy };
      };
    },

    /** HOW EACH PLANT ATTACKS (visuals). Sim behaviour comes from balance.json; this is only the look.
     *  muzzle: burst at the tower when it fires (aimed) · trail: emitted along the projectile · impact: where it lands
     *  anim: tower body animation in renderer ('recoil' squash-back, 'puff' cap bounce, 'lunge' toward target, 'lob' dip)
     *  Full description: docs/ATTACKS.md. Keep the two in sync. */
    LEGACY_ATTACKS: {
      thornling:       { muzzle: 'spit',         trail: null,          impact: 'thorn_hit',   anim: 'recoil' },
      frostmint:       { muzzle: 'frost_breath', trail: 'frost_trail', impact: 'frost_hit',   anim: 'recoil' },
      spore_puffer:    { muzzle: 'spore_burst',  trail: 'spore_trail', impact: 'spore_cloud', anim: 'puff' },
      sunburst_daisy:  { muzzle: 'sun_flare',    trail: 'sun_trail',   impact: 'sun_burst',   anim: 'puff' },
      snapjaw:         { muzzle: null,           trail: null,          impact: 'chomp',       anim: 'lunge', extra: 'shell_shards' },
      pinecone_mortar: { muzzle: 'mortar_smoke', trail: null,          impact: 'mortar_boom', anim: 'lob' },   // tier 3: seed_shrapnel zone
    },
    /** Effective attack visuals per tower: particles.json towerAttacks first, LEGACY_ATTACKS as fallback. */
    get ATTACKS() {
      if (this._atk) return this._atk;
      const out = {};
      for (const id of new Set([...Object.keys(this.LEGACY_ATTACKS), ...Object.keys(TA())])) {
        const L = this.LEGACY_ATTACKS[id] || {}, S = TA()[id];
        out[id] = !S ? L : {
          muzzle: S.onFire || null, trail: S.projectile?.trail || null, impact: S.onHit || null,
          pulse: S.pulse || null, cloud: S.cloud || null, ambient: S.ambient || null, anim: L.anim, spec: S,
        };
      }
      return (this._atk = out);
    },

    /** Wire game events -> effects. Called once at boot. */
    bind() {
      const E = PIT.events;
      // battlefield
      const has = (n) => !!SPEC()[n];
      E.on('td:place', ({ tower: t }) => {
        api.emit(has('build') ? 'build' : 'leaf_burst', t.x, t.y + 0.2);
        const amb = api.ATTACKS[t.id]?.ambient || { frostmint: 'frost_flakes', spore_puffer: 'spore_puffs' }[t.id];
        if (amb) api.attach('tower:' + t.uid, amb, () => (PIT.match?.towers.includes(t) ? { x: t.x, y: t.y - 0.2 } : null));
      });
      E.on('td:upgrade', ({ tower: t }) => api.emit(has('upgrade') ? 'upgrade' : 'gold_burst', t.x, t.y - 0.2));
      E.on('td:sell', ({ tower: t }) => { api.detach('tower:' + t.uid); api.emit('dirt', t.x, t.y + 0.2); });
      E.on('td:hit', ({ enemy }) => {
        const S = SPEC().pest_hit;
        if (!S) { if (Math.random() < 0.2) api.emit('hit_flash', enemy.x, enemy.y); return; }
        if (S.flashSprite) flashes.set(enemy, clock + S.flashSprite);
        if (Math.random() < 0.5) api.emit('pest_hit', enemy.x, enemy.y);   // poison ticks hit a lot; halve the noise
      });
      E.on('td:shoot', ({ tower: t, target }) => {
        const A = api.ATTACKS[t.id] || {};
        // muzzle sits on the plant's head (≈ 0.25 tile above centre), nudged toward the aim
        if (A.muzzle) api.emit(A.muzzle, t.x + Math.cos(t.aim) * 0.2, t.y - 0.22 + Math.sin(t.aim) * 0.2, { aim: t.aim });
        if (A.pulse) api.emit(A.pulse, t.x, t.y, { range: t.stats.range });   // Frostmint: ring to range edge
        // Effect-name telegraph at the target spot (Sunburst: heat shimmer while the petals aim). Sprite telegraphs
        // (Mortar fx_target) are drawn by the renderer instead.
        const tg = A.spec?.telegraph;
        if (tg && SPEC()[tg] && target) api.emit(tg, target.x, target.y, { splash: t.stats.projectile?.splashRadius || 1 });
        t.animT = 1;   // renderer plays A.anim (and biteFrame / charge glow) while animT > 0
      });
      E.on('td:impact', ({ x, y, splash, kind }) => {
        const A = api.ATTACKS[kind] || {};
        if (A.spec) {
          // Sunburst: scorched hotspot sprite on the ground, sized to the splash, for 0.3 s
          const hs = A.spec.hotspotSprite;
          if (hs) parts.world.push({ spec: 1, shape: 'sprite', id: hs, x, y, vx: 0, vy: 0, g: 0, drag: 1, rot: 0, vr: 0, life: 0.3, max: 0.3, sz: [Math.max(splash, 0.5) * 0.9, Math.max(splash, 0.5)], alpha: [0.95, 0] });
          if (A.impact) api.emit(A.impact, x, y - (A.impact === 'chomp' ? 0.15 : 0), { splash: splash || 1 });
          if (A.cloud && !PIT.B?.tower(kind)?.effects?.some((f) => f.type === 'spore_cloud')) api.emit(A.cloud, x, y, { splash: Math.max(splash, 0.8) });   // fallback when the sim has no cloud
          return;
        }
        if (A.impact) api.emit(A.impact, x, y, { area: Math.max(1, splash * 2), scale: A.impact === 'sun_burst' || A.impact === 'mortar_boom' ? Math.max(1, splash) : 1 });
        if (A.extra) api.emit(A.extra, x, y);
        else if (!A.impact && splash) api.emit('splash_boom', x, y, { scale: Math.max(1, splash) });
      });
      E.on('td:kill', ({ enemy, reward }) => {
        if (has('pest_death')) api.emit('pest_death', enemy.x, enemy.y, { color: PEST_COLOR[enemy.def.id] });
        else { api.emit('death_bits', enemy.x, enemy.y, { color: PEST_COLOR[enemy.def.id] }); api.emit('death_bits', enemy.x, enemy.y, { count: 2 }); }
        api.emit('float_text', enemy.x, enemy.y - 0.3, { text: '+' + reward });
      });
      E.on('td:leak', ({ enemy }) => {
        api.emit(has('pest_reach_end') ? 'pest_reach_end' : 'leak_puff', enemy.x, enemy.y);
        api.emit('float_text', enemy.x, enemy.y - 0.3, { text: '-♥', color: col.red() });
      });
      E.on('td:burrow', ({ enemy }) => api.emit('dirt', enemy.x, enemy.y + 0.2));
      // Spore cloud visual = the sim's cloud (radius r, duration). area 'splashRadius' spreads over 0.7 × splash tiles.
      E.on('td:cloud', ({ x, y, r, duration, kind }) => { const A = api.ATTACKS[kind]; if (A?.cloud) api.emit(A.cloud, x, y, { splash: r / 0.7, duration }); });
      E.on('match:heartRestored', () => PIT.match && api.emit('float_text', 1.2, 0.6, { text: '+♥', color: col.red(), scale: 1.2 }));
      E.on('match:lastHeart', ({ on }) => on && PIT.ui?.toast?.(PIT.util.t('hud.lastHeart', null, 'Last heart!')));
      E.on('match:waveCleared', ({ bonus }) => PIT.match && api.emit('float_text', PIT.match.grid.W / 2, 1.2, { text: `+${bonus} ☀`, scale: 1.4 }));
      E.on('match:start', () => { api.clear('world'); api.detachPrefix('tower:'); api.detachPrefix('dur:'); shakeAmt = 0; });
      E.on('fx', ({ preset, x, y, layer }) => api.emit(preset, x, y, { layer }));
      E.on('screen', () => { api.clear('screen'); api.detachPrefix('ui:'); });
    },

    /** Per-step status particles for living enemies + shrapnel pellets (called from match screen update). */
    matchTick(m, dt = PIT.loop.DT) {
      const A = api.ATTACKS;
      // Status: sprite overlays (fx_frozen / fx_poisoned) are drawn by the renderer when the art defines them;
      // otherwise fall back to a few code particles.
      const ov = (id, key) => !!TA()[id]?.statusOverlay && PIT.sprites?.has?.(TA()[id][key]);
      const frozenSprite = ov('frostmint', 'statusOverlay'), poisonSprite = ov('spore_puffer', 'statusOverlay');
      for (const e of m.enemies) {
        if (!e.alive) continue;
        if (!poisonSprite && e.st.poison?.length && Math.random() < 0.08) api.emit('poison_bubble', e.x, e.y - 0.2);
        if (!frozenSprite && e.st.slow?.t > 0 && Math.random() < 0.05) api.emit('frost_hit', e.x, e.y, { count: 1 });
      }
      for (const p of m.patches) if (Math.random() < 0.35) api.emit('seed_shrapnel', p.x, p.y, { area: p.r });   // m.patches = shrapnel zones
      for (const p of m.projectiles) {
        const tr = p.alive && A[p.kind]?.trail;
        if (!tr) continue;
        const rate = SPEC()[tr]?.rate;
        if (!rate) { if (Math.random() < 0.5) api.emit(tr, p.x, p.y - (p.z || 0)); continue; }
        p.fxAcc = (p.fxAcc || 0) + dt * rate * (calm() ? 0.35 : 1);   // cosmetic field on the projectile
        while (p.fxAcc >= 1) { p.fxAcc -= 1; spawnSpec(SPEC()[tr], p.x, p.y - (p.z || 0), 'world', {}); }
      }
      for (const t of m.towers) if (t.animT > 0) t.animT = Math.max(0, t.animT - dt * 4);   // ~0.25 s animation
    },
  };
  return api;
})();
