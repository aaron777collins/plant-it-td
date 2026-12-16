// Particle system: interprets the art thread's particles.json (effects + towerAttacks). Particles are generated in code,
// never baked into sprites (Aaron). Cosmetic only: may use Math.random, never feeds back into the sim.
// Reference interpreter (complete, port it): plant-it-td/src/fx/particles.js. Attack behaviour: plant-it-td/docs/ATTACKS.md.
//
// Design:
//  - Pooled particle objects (free lists per layer): no allocation per particle per frame at steady state.
//  - Two layers: 'world' (battlefield; emit positions in TILES, drawn inside the camera transform at TILE_PX per tile)
//    and 'screen' (DOM screens, CSS px, drawn on the #fx overlay canvas every frame). Effect data is authored in px on
//    a 64 px grid, so the interpreter converts; one effect id works on both layers.
//  - Effects come from two sources, looked up in order: particles.json `effects[id]`, then PRESETS below (fallbacks for
//    anything the data doesn't define yet; world units = tiles, radians). Tune numbers in the data, never in this file.
//  - bindParticles() maps typed events to effects via towerAttacks (onFire, onHit, pulse, cloud, telegraph, ...).
//  - Honours settings.reducedMotion (fewer, calmer, no shake) and settings.screenShake.
/** @import { ParticleData, ParticleSpec, StatusOverlaySpec, TowerAttackSpec } from '../types/content.js' */
/** @import { EventBus } from '../core/events.js' */
/** @import { Vec, MatchState, Course } from '../types/world.js' */
/** @import { SpriteCache } from '../render/spriteCache.js' */

/** Extra emit options on top of the effect's own spec. */
/**
 * @typedef {object} FxOpts
 * @property {'world' | 'screen'} [layer]
 * @property {number} [scale]     size multiplier
 * @property {number} [aim]       radians, firing direction (cone effects fan out around it)
 * @property {string} [color]     override the effect's colours
 * @property {number} [count]     override the burst size
 * @property {string} [text]      text for 'text' shapes
 * @property {number} [splash]    impact radius, tiles (area / ring / hotspot sizing)
 * @property {number} [range]     tower range, tiles (ring radiusTo 'range')
 * @property {number} [area]      spread multiplier
 * @property {number} [duration]  seconds; turns a rate effect into a timed emitter
 */

/**
 * How one tower's attack LOOKS: particles.json towerAttacks merged over LEGACY (body-animation kinds). The render
 * layers read this; the sim never does. The sim owns motion — this is cosmetics only.
 * @typedef {object} AttackView
 * @property {string | null} muzzle    burst at the plant when it fires (aimed)
 * @property {string | null} trail     effect emitted along the projectile
 * @property {string | null} impact    effect where the shot lands
 * @property {string | null} [pulse]   aura ring (Frostmint)
 * @property {string | null} [cloud]   lingering cloud (Spore Puffer)
 * @property {string | null} [ambient] idle loop attached at placement
 * @property {'recoil' | 'puff' | 'lunge' | 'lob'} [anim]  body animation while animT(uid) > 0
 * @property {string} [extra]          second impact effect (snapjaw shell shards)
 * @property {string} [biteFrame]      sprite swapped in while attacking
 * @property {string} [telegraph]      effect id at the impact point ('fx_target' is a sprite -> the renderer draws it)
 * @property {string} [statusOverlay]  status-look effect id (see StatusOverlaySpec)
 * @property {string} [statusTint]
 * @property {string} [decal]          ground sprite left at the impact
 * @property {TowerAttackSpec | null} [spec]
 */

/**
 * @typedef {object} ParticleSystem
 * @property {(effectId: string, pos: Vec, opts?: FxOpts) => void} emit  one-off burst, or a timed emitter when the
 *   effect has `rate` and opts.duration (or the effect's own duration) is set
 * @property {(key: string, effectId: string, getPos: () => Vec | null, opts?: FxOpts & {rate?: number, until?: number, onEmit?: () => void}) => void}
 *   attach an ambient emitter; getPos() returning null (element/tower gone) removes it; `until` = clock expiry;
 *   `onEmit` fires once per spawned particle (the garden's barrel-drip 'drip' sound hangs off it)
 * @property {(key: string) => void} detach
 * @property {(prefix: string) => void} detachPrefix
 * @property {(layer?: 'world' | 'screen') => void} clear
 * @property {(dt: number) => void} update  step particles, emitters, shake and the anim/flash/trail clocks (real dt)
 * @property {(match: MatchState, dt: number) => void} tickMatch  per sim step: status breaths/sheds, shrapnel
 *   pellets, projectile trails. Cosmetic only — never mutates match state.
 * @property {(ctx: CanvasRenderingContext2D, layer: 'world' | 'screen') => void} draw  'world' positions are tiles,
 *   converted by TILE_PX inside (the camera transform maps world px -> screen px); 'screen' positions are CSS px
 * @property {() => void} drawOverlay  blit the 'screen' layer onto the #fx canvas (no-op when the canvas is absent)
 * @property {() => {x: number, y: number}} shakeOffset  random CSS px offset; 0 when calm or screenShake is off
 * @property {(uid: number) => number} animT  tower attack-anim clock, 1 -> 0 (~0.25 s); the towers layer plays AttackView.anim
 * @property {(uid: number) => boolean} flashing  true while the pest shows its white hit flash
 * @property {(uid: number, seconds: number) => void} markHit  open the pest hit-flash window (pest_hit.flashSprite)
 * @property {(uid: number) => void} markShoot  start the tower attack anim
 * @property {(id: string) => AttackView} attackSpec  merged attack visuals for a tower id ({} when unknown)
 * @property {(kind: 'slow' | 'poison') => StatusOverlaySpec | null} statusOverlay  status look by pest status type
 * @property {(id: string, pos: Vec, sizeTiles: number, life?: number, alpha?: number) => void} spriteAt
 *   one-shot sprite particle (hotspot decal, flash) sized in tiles; null-safe when the cache has no such sprite
 * @property {() => void} reset  clear the attack-anim / hit-flash / trail clocks (call on match start)
 * @property {(el: HTMLElement, fx?: number, fy?: number) => () => Vec | null} anchor  DOM-emitter helper: anchor at an
 *   element's box (fx, fy = 0..1 inside it); returns null once detached
 */

/** Code-side fallback effect (particles.json wins when it defines the id). World units: tiles, radians, seconds. */
/**
 * @typedef {object} Preset
 * @property {string} [shape]        circle|puff|ring|ringFill|bit|drop|leaf|spark|flake|chomp|text
 * @property {number} [count]        burst size
 * @property {number} [rate]         per second, for emitters
 * @property {number | [number, number]} [life]
 * @property {number | [number, number]} [speed]
 * @property {number | [number, number]} [angle]  radians; -pi/2 = up
 * @property {number} [angleFromAim] cone (± radians) around opts.aim
 * @property {number} [area]         spawn jitter radius (tiles)
 * @property {number} [ox]           x offset (tiles)
 * @property {number} [oy]           y offset (tiles)
 * @property {number | [number, number]} [size]
 * @property {number} [grow]         size multiplier at end of life
 * @property {number} [gravity]
 * @property {number} [drag]         velocity kept per frame (default 0.96)
 * @property {number} [spin]         random rotation speed
 * @property {string[]} [color]
 * @property {number} [alpha]
 * @property {boolean} [fade]
 * @property {boolean} [twinkle]
 */

/** One live particle. Preset: size/alpha; particles.json-driven (spec: 1): sz/alphaR ranges, w stroke, id sprite. */
/**
 * @typedef {object} Particle
 * @property {number} x @property {number} y
 * @property {number} vx @property {number} vy
 * @property {number} life @property {number} max
 * @property {number} rot @property {number} vr
 * @property {number} g @property {number} drag
 * @property {string} [shape] @property {string} [color] @property {string} [text] @property {string} [id]
 * @property {boolean} [fade] @property {boolean} [twinkle]
 * @property {number} [alpha] @property {number} [size] @property {number} [grow]
 * @property {1} [spec]
 * @property {number | number[]} [sz]       [from, to] size range
 * @property {number | number[]} [alphaR]   alpha: constant or [from, to]
 * @property {number} [w]          stroke width (ringGrow)
 */

const TILE_PX = 64;   // the art grid: px per tile. Emit positions are tiles; draw converts.
const DEG = Math.PI / 180;
const MAX = 600;      // live-particle cap per layer; pools keep steady-state allocation at 0

// Palette fallbacks mirroring vendor/palette.json (the art thread owns colours; these are its documented defaults).
const WHITE = '#ffffff', FROST = '#3aa6d0', FROST_LIGHT = '#9fe8ff', SPORE = '#cfb0ff', SPORE_DARK = '#9b6bd6',
  WATER = '#5cc3e8', SUN = '#ffe38a', SUN_DEEP = '#ffc23c', LEAF = '#4fae45', LEAF_LIGHT = '#93d86a',
  RED = '#e8484a', ORANGE = '#ff8a2a', SOIL = '#8a5a33';

// Pest body colours for death bits (main colour of each sprite; keyed by enemy id).
const PEST_COLOR = /** @type {Record<string, string>} */ ({
  aphid: LEAF_LIGHT, caterpillar: LEAF, locust: '#c8b44a', beetle: '#3b5bb8',
  slug: '#c49a6c', garden_snail: '#b07a4a', mole: '#5e3a1f',
});

// Fallback presets (world units: tiles, seconds). Angle: radians, -pi/2 = up. Kept byte-faithful to the prototype.
/** @type {Record<string, Preset>} */
const PRESETS = {
  // Ambient (attached)
  frost_flakes: { shape: 'flake', rate: 2.5, life: [1.2, 1.8], speed: [0.2, 0.4], angle: [-1.9, -1.2], area: 0.35, oy: -0.1, size: [0.05, 0.08], color: [WHITE, WHITE, FROST], drag: 0.98, spin: 2, fade: true },
  spore_puffs: { shape: 'puff', rate: 2, life: [1.4, 2], speed: [0.25, 0.45], angle: [-1.9, -1.2], area: 0.2, oy: -0.3, size: [0.05, 0.08], grow: 2, color: [SPORE], alpha: 0.75, fade: true },
  plant_grown_dew: { shape: 'drop', rate: 0.8, life: [0.7, 0.9], speed: 0, area: 0.2, oy: -0.28, gravity: 1.2, size: [0.035, 0.045], color: [WATER], fade: true },
  sparkle: { shape: 'spark', rate: 1.6, life: [0.6, 1], speed: 0, area: 0.3, oy: -0.25, size: [0.07, 0.12], color: [WHITE], twinkle: true },
  barrel_drip: { shape: 'drop', rate: 1, life: [0.6, 0.8], speed: [0, 0.1], angle: 1.57, area: 0.02, ox: 0.28, oy: 0.1, gravity: 3, size: [0.035, 0.05], color: [WATER], fade: true },
  barrel_rain: { shape: 'drop', rate: 0.6, life: [0.35, 0.5], speed: [1.6, 2], angle: 1.57, area: 0.15, oy: -0.75, size: [0.03, 0.045], color: [WATER], fade: true },
  // Bursts
  spore_cloud: { shape: 'puff', count: 10, life: [0.9, 1.4], speed: [0.1, 0.5], angle: [0, 6.28], area: 0.3, size: [0.1, 0.18], grow: 1.8, color: [SPORE, SPORE_DARK], alpha: 0.6, fade: true },
  death_bits: { shape: 'bit', count: 6, life: [0.4, 0.7], speed: [1.8, 3.2], angle: [0, 6.28], size: [0.04, 0.07], gravity: 5, spin: 10, color: [SUN], fade: true },
  hit_flash: { shape: 'ring', count: 1, life: 0.15, speed: 0, size: [0.12, 0.12], grow: 2.5, color: [SUN], fade: true },
  frost_hit: { shape: 'flake', count: 4, life: [0.4, 0.6], speed: [0.6, 1.2], angle: [0, 6.28], size: [0.04, 0.06], color: [WHITE, FROST_LIGHT], fade: true, spin: 4 },
  splash_boom: { shape: 'puff', count: 8, life: [0.3, 0.5], speed: [1, 2], angle: [0, 6.28], size: [0.06, 0.1], grow: 1.5, color: [ORANGE, SUN_DEEP], fade: true },
  ember: { shape: 'circle', count: 2, life: [0.4, 0.7], speed: [0.3, 0.6], angle: [-1.9, -1.2], area: 0.5, size: [0.03, 0.05], color: [ORANGE, SUN_DEEP], fade: true },
  // Mortar tier 3 'seed shrapnel' (theme rule: real biology, no fire): pellets pinging around the impact zone
  seed_shrapnel: { shape: 'bit', count: 2, life: [0.25, 0.45], speed: [1.2, 2.4], angle: [0, 6.28], area: 0.6, size: [0.025, 0.04], gravity: 2, spin: 14, color: ['#6b4a2a', '#c49a6c', '#3b2414'], fade: true },
  poison_bubble: { shape: 'ringFill', count: 1, life: [0.5, 0.8], speed: [0.3, 0.5], angle: [-1.8, -1.3], area: 0.15, size: [0.03, 0.05], grow: 1.3, color: [SPORE_DARK], fade: true },
  leaf_burst: { shape: 'leaf', count: 7, life: [0.5, 0.8], speed: [1.2, 2.2], angle: [-2.8, -0.3], size: [0.06, 0.09], gravity: 3, spin: 8, color: [LEAF, LEAF_LIGHT], fade: true },
  gold_burst: { shape: 'spark', count: 10, life: [0.5, 0.8], speed: [1, 2], angle: [0, 6.28], size: [0.06, 0.1], color: [SUN_DEEP, SUN, WHITE], fade: true },
  dirt: { shape: 'bit', count: 8, life: [0.4, 0.7], speed: [1, 2.2], angle: [-2.8, -0.3], size: [0.04, 0.07], gravity: 6, spin: 6, color: [SOIL], fade: true },
  leak_puff: { shape: 'puff', count: 6, life: [0.4, 0.6], speed: [0.5, 1], angle: [0, 6.28], size: [0.08, 0.12], grow: 1.6, color: [RED], alpha: 0.7, fade: true },
  // Attack effects (see LEGACY below and the prototype's docs/ATTACKS.md)
  spit: { shape: 'puff', count: 3, life: [0.15, 0.25], speed: [0.6, 1], angleFromAim: 0.5, size: [0.03, 0.05], grow: 1.5, color: [LEAF_LIGHT], fade: true },
  thorn_hit: { shape: 'bit', count: 3, life: [0.2, 0.35], speed: [1, 1.8], angle: [0, 6.28], size: [0.025, 0.04], spin: 12, color: [LEAF, SOIL], fade: true },
  frost_breath: { shape: 'puff', count: 4, life: [0.25, 0.4], speed: [0.6, 1.1], angleFromAim: 0.4, size: [0.04, 0.07], grow: 1.8, color: [WHITE, FROST_LIGHT], alpha: 0.8, fade: true },
  frost_trail: { shape: 'flake', count: 1, life: [0.25, 0.4], speed: [0, 0.2], angle: [0, 6.28], size: [0.03, 0.045], color: [WHITE, FROST_LIGHT], fade: true },
  spore_burst: { shape: 'puff', count: 5, life: [0.3, 0.5], speed: [0.4, 0.9], angle: [-2.4, -0.7], oy: -0.3, size: [0.04, 0.07], grow: 1.6, color: [SPORE], alpha: 0.8, fade: true },
  spore_trail: { shape: 'puff', count: 1, life: [0.3, 0.5], speed: [0, 0.15], angle: [0, 6.28], size: [0.025, 0.04], grow: 1.5, color: [SPORE], alpha: 0.6, fade: true },
  sun_flare: { shape: 'spark', count: 6, life: [0.2, 0.35], speed: [0.8, 1.4], angle: [0, 6.28], oy: -0.2, size: [0.04, 0.07], color: [SUN_DEEP, SUN, WHITE], fade: true },
  sun_trail: { shape: 'spark', count: 1, life: [0.15, 0.25], speed: 0, size: [0.03, 0.05], color: [SUN, WHITE], fade: true },
  sun_burst: { shape: 'ring', count: 1, life: 0.3, speed: 0, size: [0.2, 0.2], grow: 2.2, color: [SUN_DEEP], fade: true },
  chomp: { shape: 'chomp', count: 1, life: 0.22, speed: 0, size: [0.28, 0.28], grow: 0.7, color: [WHITE], fade: true },
  shell_shards: { shape: 'bit', count: 5, life: [0.3, 0.5], speed: [1.2, 2.2], angle: [0, 6.28], size: [0.03, 0.05], gravity: 4, spin: 14, color: ['#9a9a8a', '#c9c9bb'], fade: true },
  mortar_smoke: { shape: 'puff', count: 5, life: [0.4, 0.7], speed: [0.3, 0.7], angle: [-2, -1.1], oy: -0.35, size: [0.05, 0.08], grow: 2.2, color: ['#e9e2d0', '#c9c2b0'], alpha: 0.8, fade: true },
  mortar_boom: { shape: 'bit', count: 10, life: [0.4, 0.7], speed: [1.5, 3], angle: [-3, -0.1], size: [0.04, 0.07], gravity: 6, spin: 10, color: [SOIL, '#7a4e2a', '#c49a6c'], fade: true },
  float_text: { shape: 'text', count: 1, life: 0.9, speed: 0.8, angle: -1.57, drag: 0.92, size: [0.3, 0.3], color: [SUN], fade: true },
};

const ALIAS = /** @type {Record<string, string>} */ ({ sparkle: 'plant_grown_dew' });   // legacy preset name -> particles.json effect (grown plants drip dew)

// Numeric-spec helpers: a number is constant, [a, b] lerps over life, [a, b, c] is in-out (a..b..c).
/** @param {number | number[]} a @param {number} k @returns {number} */
const lerp = (a, k) => {
  if (!Array.isArray(a)) return a;
  const a0 = a[0] ?? 0, a1 = a[1] ?? a0;
  if (a.length === 3) {
    const a2 = a[2] ?? a1;
    return k < 0.5 ? a0 + (a1 - a0) * k * 2 : a1 + (a2 - a1) * (k - 0.5) * 2;
  }
  return a0 + (a1 - a0) * k;
};
/** @param {number | number[]} a @returns {number} random value from the range */
const R = (a) => {
  if (!Array.isArray(a)) return a;
  const lo = a[0] ?? 0, hi = a[1] ?? lo;
  return lo + Math.random() * (hi - lo);
};
/** @param {string | string[]} c @returns {string} */
const pickColor = (c) => (Array.isArray(c) ? c[Math.floor(Math.random() * c.length)] ?? WHITE : c ?? WHITE);
// Effect data is px on a 64 px grid; world layer = tiles, screen layer = CSS px. One spec works on both.
/** @param {'world' | 'screen'} layer @param {FxOpts} o */
const unit = (layer, o) => (o.scale || 1) * (layer === 'screen' ? 1 : 1 / TILE_PX);
/** @param {'world' | 'screen'} layer */
const tilesToLayer = (layer) => (layer === 'screen' ? TILE_PX : 1);

/**
 * @typedef {object} FxOptions
 * @property {number} [maxParticles]       live-particle cap per layer (default 600)
 * @property {() => boolean} [reducedMotion]  settings: fewer, calmer, no shake
 * @property {() => boolean} [screenShake]    settings: screen shake on/off
 * @property {SpriteCache} [sprites]           sprite particles (flashSprite, hotspot, dropCurrency)
 */

/**
 * Create a particle system. Effects/attacks come from particles.json (the art thread owns the data); opts wires the
 * live settings and the sprite cache. State is per-instance (tests can create isolated systems).
 * @param {ParticleData} spec @param {FxOptions} [opts] @returns {ParticleSystem}
 */
export function createParticles(spec, opts = {}) {
  const max = opts.maxParticles ?? MAX;
  const effects = spec.effects;
  const attacks = spec.towerAttacks;
  const calm = () => !!opts.reducedMotion?.();
  const shakeOn = () => (opts.screenShake ? opts.screenShake() : true);

  const parts = { world: /** @type {Particle[]} */ ([]), screen: /** @type {Particle[]} */ ([]) };
  const free = { world: /** @type {Particle[]} */ ([]), screen: /** @type {Particle[]} */ ([]) };
  /** @type {Map<string, {name: string, getPos: () => Vec | null, layer: 'world' | 'screen', rate: number, acc: number, o: FxOpts, until?: number, onEmit?: () => void}>} */
  const emitters = new Map();
  const anim = new Map();    // tower uid -> attack-anim clock 1 -> 0 (~0.25 s). Tower has no anim field; fx owns it.
  const flashes = new Map(); // pest uid -> clock time its white hit flash ends (pest_hit.flashSprite)
  const trails = new Map();  // projectile uid -> trail emit accumulator (Projectile has no fx field)
  /** @type {Map<string, AttackView>} */
  const attackViews = new Map();
  let clock = 0, shakeAmt = 0, seq = 0;

  /** @type {Particle} */
  const TEMPLATE = { x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, rot: 0, vr: 0, g: 0, drag: 1 };
  /** @param {'world' | 'screen'} layer @returns {Particle | null} pooled particle, or null when the layer is full */
  const acquire = (layer) => (parts[layer].length >= max ? null : free[layer].pop() ?? { ...TEMPLATE });

  /** One preset particle. s = px per unit (screen: TILE_PX; world: 1 — the camera transform scales tiles later). */
  /** @param {Preset} P @param {number} x @param {number} y @param {'world' | 'screen'} layer @param {FxOpts} o */
  const spawn = (P, x, y, layer, o) => {
    const p = acquire(layer);
    if (!p) return;
    const s = (o.scale || 1) * (layer === 'screen' ? TILE_PX : 1);
    // angleFromAim: cone (+/- value) around o.aim (the tower's firing direction)
    const a = P.angleFromAim != null ? (o.aim ?? -1.57) + (Math.random() * 2 - 1) * P.angleFromAim : R(P.angle ?? 0);
    const sp = R(P.speed ?? 0) * s;
    const ar = (P.area || 0) * s * (o.area || 1), ra = Math.random() * 6.283;
    const life = R(P.life ?? 0.5);
    const rr = Math.sqrt(Math.random()) * ar;
    p.spec = undefined; p.id = undefined; p.sz = undefined; p.alphaR = undefined; p.w = undefined;
    p.x = x + (P.ox || 0) * s + Math.cos(ra) * rr;
    p.y = y + (P.oy || 0) * s + Math.sin(ra) * rr;
    p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
    p.life = life; p.max = life;
    p.size = R(P.size ?? 0.05) * s;
    p.grow = P.grow || 1; p.g = (P.gravity || 0) * s; p.drag = P.drag ?? 0.96;
    p.rot = Math.random() * 6.283; p.vr = (Math.random() - 0.5) * (P.spin || 0);
    p.color = o.color ?? pickColor(P.color ?? [WHITE]);
    p.alpha = P.alpha ?? 1; p.fade = P.fade; p.twinkle = P.twinkle; p.text = o.text;
    p.shape = P.shape ?? 'circle';
    parts[layer].push(p);
  };

  // particles.json interpreter (matches the art thread's attack-demo.html so demo == game).
  /** @param {ParticleSpec} e @param {number} x @param {number} y @param {'world' | 'screen'} layer @param {FxOpts} o */
  const spawnSpec = (e, x, y, layer, o) => {
    const p = acquire(layer);
    if (!p) return;
    const u = unit(layer, o), life = R(e.life ?? 0.5);
    const offX = typeof e.offsetX === 'number' ? e.offsetX : 0;   // 'head' -> the caller passes the head pos
    const offY = typeof e.offsetY === 'number' ? e.offsetY : 0;
    let px = x + offX * u, py = y + offY * u, vx = 0, vy = 0;
    if (e.emitAt && Array.isArray(e.emitAt)) { px += ((e.emitAt[0] ?? 32) - 32) * u; py += ((e.emitAt[1] ?? 32) - 32) * u; }  // point inside a 64 px sprite box
    if (e.area) {
      const a = typeof e.area === 'number' ? e.area * u : (o.splash || 1) * 0.7 * tilesToLayer(layer);
      px += (Math.random() - 0.5) * 2 * a; py += (Math.random() - 0.5) * a;
    }
    if (e.inward) {   // starts on a circle, converges on the point over its life (charge-up)
      const a = Math.random() * 6.283, rad = (e.radius || 20) * u;
      px = x + Math.cos(a) * rad; py = y + offY * u + Math.sin(a) * rad;
      vx = (x - px) / life; vy = (y - py) / life;
    } else {
      const spread = e.spread ?? 360;
      const base = o.aim != null && spread < 360 && e.angle == null ? o.aim : (e.angle ?? 0) * DEG;
      const ang = base + (Math.random() - 0.5) * spread * DEG, sp = R(e.speed ?? 0) * u;
      vx = Math.cos(ang) * sp; vy = Math.sin(ang) * sp;
    }
    const c = pickColor(e.colors ?? [WHITE]);
    const shape = String(e.shape ?? 'circle');
    const sz = Array.isArray(e.size) ? e.size : [e.size ?? 4, e.size ?? 4];
    const al = e.alpha ?? [1, 0];
    p.spec = 1;
    p.x = px; p.y = py; p.vx = vx; p.vy = vy;
    p.life = life; p.max = life;
    p.g = (e.gravity || 0) * u; p.drag = 1;
    p.sz = [(sz[0] ?? 4) * u, (sz[1] ?? sz[0] ?? 4) * u];
    p.alphaR = Array.isArray(al) ? al : [al, 0];
    p.rot = Math.random() * 6.283; p.vr = 4;
    p.color = c === 'pestMainColor' ? o.color ?? LEAF_LIGHT : c;
    p.shape = shape.startsWith('sprite:') ? 'sprite' : shape;
    p.id = shape.startsWith('sprite:') ? shape.slice(7) : undefined;
    p.size = undefined; p.grow = undefined; p.fade = undefined; p.twinkle = undefined;
    p.w = undefined; p.text = undefined; p.alpha = undefined;
    parts[layer].push(p);
  };

  // One-shot extras of a particles.json effect: ring, sprite flash, text, shake, currency drop, timed emitter.
  // Extras are pushed unpooled (a couple per emit at most); bursts use the pool.
  /** @param {string} name @param {ParticleSpec} e @param {number} x @param {number} y @param {'world' | 'screen'} layer @param {FxOpts} o */
  const extrasSpec = (name, e, x, y, layer, o) => {
    const L = parts[layer], u = unit(layer, o);
    const ring = e.ring;
    if (ring) {
      const to = ring.radiusTo === 'range' ? (o.range || 2) * tilesToLayer(layer)
        : ring.radiusTo === 'splashRadius' ? (o.splash || 1) * tilesToLayer(layer)
        : (ring.radius || 40) * u;
      const lf = ring.life || 0.4;
      L.push({ ...TEMPLATE, spec: 1, shape: 'ringGrow', x, y, life: lf, max: lf, sz: [0, to], alphaR: ring.alpha || [1, 0], w: (ring.width || 4) * u, color: ring.color || WHITE });
    }
    if (e.sprite) {
      const lf = e.spriteLife || 0.2;
      L.push({ ...TEMPLATE, spec: 1, shape: 'sprite', id: e.sprite, x, y, life: lf, max: lf, sz: [24 * u, 32 * u], alphaR: [1, 0.4] });
    }
    const tx = e.text;
    if (tx && tx.value) {
      const lf = tx.life || 0.5;
      L.push({ ...TEMPLATE, spec: 1, shape: 'text', text: tx.value, x, y: y - 20 * u, vy: -(tx.rise || 20) * u / lf, life: lf, max: lf, sz: [20 * u, 20 * u], alphaR: [1, 0], color: tx.color || WHITE });
    }
    if (e.dropCurrency) {
      L.push({ ...TEMPLATE, spec: 1, shape: 'sprite', id: e.dropCurrency, x, y: y - 8 * u, vy: -50 * u, life: 0.7, max: 0.7, sz: [9 * u, 11 * u], alphaR: [1, 0] });
    }
    if (e.shake && !calm()) shakeAmt = Math.max(shakeAmt, e.shake);
    const dur = o.duration ?? e.duration;
    if (dur && e.rate) api.attach('dur:' + seq++, name, () => ({ x, y }), { layer, splash: o.splash, scale: o.scale, until: clock + dur });
  };

  /** @param {string} n effect or preset id @param {number} x @param {number} y @param {'world' | 'screen'} layer @param {FxOpts} o */
  const spawnOne = (n, x, y, layer, o) => {
    const S = effects[n];
    if (S) spawnSpec(S, x, y, layer, o);
    else {
      const P = PRESETS[n];
      if (P) spawn(P, x, y, layer, o);
    }
  };

  let displayFont = '';
  // theme.css defines --pit-fonts-display; node tests have no DOM, hence the guard.
  const font = () => displayFont || (displayFont = ((typeof document !== 'undefined' && typeof getComputedStyle === 'function'
    ? getComputedStyle(document.documentElement).getPropertyValue('--pit-fonts-display')
    : '') || "'Fredoka', 'Nunito', sans-serif").trim());

  /** Draw one particles.json-driven particle. k = px per unit (TILE_PX for world, 1 for screen). */
  /** @param {CanvasRenderingContext2D} g @param {Particle} p @param {number} k */
  const drawSpec = (g, p, k) => {
    const q = 1 - p.life / p.max;
    const r = Math.max(0, lerp(p.sz ?? [4, 4], q)) * k;
    const a = Math.max(0, Math.min(1, lerp(p.alphaR ?? [1, 0], q)));
    if (a <= 0.003) return;
    g.save();
    g.globalAlpha = a;
    g.translate(p.x * k, p.y * k);
    g.fillStyle = g.strokeStyle = p.color ?? WHITE;
    switch (p.shape) {
      case 'ringGrow':
        g.lineWidth = Math.max(1, (p.w ?? 2) * k);
        g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke();
        break;
      case 'sprite': {
        const img = p.id ? opts.sprites?.get(p.id, TILE_PX) : null;
        const s = r * 2;
        if (img && s > 0.5) g.drawImage(img, -s / 2, -s / 2, s, s);
        break;
      }
      case 'text':
        g.font = `900 ${Math.round(r)}px ${font()}`;
        g.textAlign = 'center';
        g.lineWidth = Math.max(2, r / 5); g.strokeStyle = '#2a1d12';
        g.strokeText(p.text ?? '', 0, 0); g.fillText(p.text ?? '', 0, 0);
        break;
      default:
        g.rotate(p.rot);
        switch (p.shape) {
          case 'square': g.fillRect(-r / 2, -r / 2, r, r); break;
          case 'star':
            g.beginPath();
            for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.4 : r; g.lineTo(Math.cos((i * Math.PI) / 4) * rr, Math.sin((i * Math.PI) / 4) * rr); }
            g.fill();
            break;
          case 'flake':
            g.lineWidth = Math.max(1, k / 40); g.lineCap = 'round'; g.beginPath();
            for (let i = 0; i < 3; i++) { const an = (i * Math.PI) / 3; g.moveTo(-Math.cos(an) * r, -Math.sin(an) * r); g.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
            g.stroke();
            break;
          case 'leaf': g.beginPath(); g.ellipse(0, 0, r, r * 0.5, 0, 0, 6.283); g.fill(); break;
          case 'seed':   // shrapnel seed, along its flight
            g.rotate(-p.rot + Math.atan2(p.vy, p.vx));
            g.beginPath(); g.ellipse(0, 0, r, r * 0.55, 0, 0, 6.283); g.fill();
            break;
          case 'streak':
            g.rotate(-p.rot + Math.atan2(p.vy, p.vx));
            g.lineWidth = Math.max(1, k / 32); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke();
            break;
          case 'ring': g.lineWidth = Math.max(1, r * 0.25); g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); break;
          default: g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.fill();
        }
    }
    g.restore();
  };

  /** Draw one preset particle. k = px per unit. */
  /** @param {CanvasRenderingContext2D} g @param {Particle} p @param {number} k */
  const drawShape = (g, p, k) => {
    if (p.spec) { drawSpec(g, p, k); return; }
    const rk = (p.size ?? 0.05) * (1 + ((p.grow ?? 1) - 1) * (1 - p.life / p.max)) * k;
    g.save();
    g.translate(p.x * k, p.y * k);
    g.rotate(p.rot);
    let a = (p.alpha ?? 1) * (p.fade ? Math.min(1, (p.life / p.max) * 1.6) : 1);
    if (p.twinkle) a *= 0.5 + 0.5 * Math.sin((1 - p.life / p.max) * Math.PI);
    g.globalAlpha = Math.max(0, a);
    g.fillStyle = g.strokeStyle = p.color ?? WHITE;
    switch (p.shape) {
      case 'circle': case 'puff': g.beginPath(); g.arc(0, 0, rk, 0, 6.283); g.fill(); break;
      case 'ringFill': g.lineWidth = Math.max(1, rk * 0.35); g.beginPath(); g.arc(0, 0, rk, 0, 6.283); g.stroke(); break;
      case 'ring': g.lineWidth = Math.max(1, rk * 0.25); g.beginPath(); g.arc(0, 0, rk, 0, 6.283); g.stroke(); break;
      case 'bit': g.fillRect(-rk, -rk * 0.6, rk * 2, rk * 1.2); break;
      case 'drop': g.beginPath(); g.moveTo(0, -rk * 1.6); g.quadraticCurveTo(rk, 0, 0, rk); g.quadraticCurveTo(-rk, 0, 0, -rk * 1.6); g.fill(); break;
      case 'leaf': g.beginPath(); g.ellipse(0, 0, rk * 1.4, rk * 0.6, 0, 0, 6.283); g.fill(); break;
      case 'spark':   // 4-point star
        g.beginPath();
        for (let i = 0; i < 8; i++) { const ang = (i * Math.PI) / 4, rad = i % 2 ? rk * 0.3 : rk; g.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); }
        g.closePath(); g.fill();
        break;
      case 'flake':   // 3 crossing strokes
        g.lineWidth = Math.max(1, rk * 0.3); g.lineCap = 'round'; g.beginPath();
        for (let i = 0; i < 3; i++) { const ang = (i * Math.PI) / 3; g.moveTo(-Math.cos(ang) * rk, -Math.sin(ang) * rk); g.lineTo(Math.cos(ang) * rk, Math.sin(ang) * rk); }
        g.stroke();
        break;
      case 'chomp':   // two tooth arcs closing
        g.rotate(-p.rot); g.lineWidth = Math.max(2, rk * 0.25);
        for (const sgn of [-1, 1]) { g.beginPath(); g.arc(0, sgn * rk * 0.35 * (p.life / p.max), rk, sgn > 0 ? 3.6 : 0.5, sgn > 0 ? 5.8 : 2.6); g.stroke(); }
        break;
      case 'text':
        g.rotate(-p.rot); g.font = `bold ${Math.round(rk)}px ${font()}`;
        g.textAlign = 'center'; g.lineWidth = Math.max(2, rk / 6); g.strokeStyle = '#2a1d12';
        g.strokeText(p.text ?? '', 0, 0); g.fillText(p.text ?? '', 0, 0);
        break;
    }
    g.restore();
  };

  // Status type -> status-look effect id (art-thread convention, docs/ATTACKS.md; both exist in particles.json).
  const STATUS_OVERLAY = { slow: 'status_chilled', poison: 'status_poisoned' };

  /** @type {ParticleSystem} */
  const api = {
    /** One-off burst, or a timed emitter when the effect has `rate` and a duration (opts or the effect's own). */
    emit(name, pos, o = {}) {
      const n = ALIAS[name] && effects[ALIAS[name]] ? ALIAS[name] : name;
      const layer = o.layer ?? 'world';
      const S = effects[n];
      if (S) {
        extrasSpec(n, S, pos.x, pos.y, layer, o);
        let count = o.count ?? S.count ?? 0;
        if (calm()) count = Math.ceil(count / 3);
        for (let i = 0; i < count; i++) spawnSpec(S, pos.x, pos.y, layer, o);
        return;
      }
      const P = PRESETS[n];
      if (!P) { console.warn('[fx] no effect', name); return; }
      let count = o.count ?? P.count ?? 1;
      if (calm()) count = Math.ceil(count / 3);
      for (let i = 0; i < count; i++) spawn(P, pos.x, pos.y, layer, o);
    },
    /** Ambient emitter. getPos() null (element/tower gone, or `until` passed) removes it. */
    attach(key, name, getPos, o = {}) {
      const n = ALIAS[name] && effects[ALIAS[name]] ? ALIAS[name] : name;
      const rate = o.rate ?? effects[n]?.rate ?? PRESETS[n]?.rate ?? 1;
      emitters.set(key, { name: n, getPos, layer: o.layer ?? 'world', rate, acc: Math.random(), o, until: o.until, onEmit: o.onEmit });
    },
    detach: (key) => emitters.delete(key),
    detachPrefix(prefix) { for (const k of [...emitters.keys()]) if (k.startsWith(prefix)) emitters.delete(k); },
    clear(layer) {
      if (layer) parts[layer].length = 0;
      else { parts.world.length = 0; parts.screen.length = 0; }
    },
    /** Step particles, emitters, shake and the anim/flash clocks. Call once per animation frame with the real dt. */
    update(dt) {
      clock += dt;
      shakeAmt *= Math.pow(0.85, dt * 60);
      for (const [uid, v] of anim) { const nv = v - dt * 4; if (nv <= 0) anim.delete(uid); else anim.set(uid, nv); }
      for (const [uid, t] of flashes) if (t <= clock) flashes.delete(uid);
      for (const [key, e] of emitters) {
        const pos = e.until != null && clock > e.until ? null : e.getPos();
        if (!pos) { emitters.delete(key); continue; }   // element/tower gone, or the timed emitter finished
        e.acc += dt * e.rate * (calm() ? 0.35 : 1);
        while (e.acc >= 1) { e.acc -= 1; spawnOne(e.name, pos.x, pos.y, e.layer, e.o); e.onEmit?.(); }
      }
      for (const layer of /** @type {Array<'world' | 'screen'>} */ (['world', 'screen'])) {
        const L = parts[layer], F = free[layer];
        let w = 0;
        for (let i = 0; i < L.length; i++) {
          const p = L[i];
          if (!p) continue;
          p.vy += p.g * dt; p.vx *= p.drag; p.vy *= p.drag;
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
          if (p.life > 0) L[w++] = p; else F.push(p);   // dead particles go back to the pool
        }
        L.length = w;
      }
    },
    /** Screen shake offset in CSS px (pinecone_blast, pest_reach_end). Random per call; 0 when calm or shake is off. */
    shakeOffset() {
      if (shakeAmt <= 0.2 || calm() || !shakeOn()) return { x: 0, y: 0 };
      return { x: (Math.random() * 2 - 1) * shakeAmt, y: (Math.random() * 2 - 1) * shakeAmt };
    },
    /** True while a pest shows its white hit flash (pest_hit.flashSprite seconds). */
    flashing: (uid) => (flashes.get(uid) ?? 0) > clock,
    /** Tower attack-anim clock (1 -> 0, ~0.25 s); the towers layer plays AttackView.anim while > 0. */
    animT: (uid) => anim.get(uid) ?? 0,
    markHit: (uid, seconds) => flashes.set(uid, clock + seconds),
    markShoot: (uid) => anim.set(uid, 1),
    /** Merged attack visuals per tower id: particles.json towerAttacks first, LEGACY_ATTACKS fallback. */
    attackSpec(id) {
      let v = attackViews.get(id);
      if (!v) { v = buildAttackView(id, attacks); attackViews.set(id, v); }
      return v;
    },
    /** Pest status look by status type ('slow' -> status_chilled, 'poison' -> status_poisoned); null when absent. */
    statusOverlay: (kind) => /** @type {StatusOverlaySpec | null} */ (effects[STATUS_OVERLAY[kind]] ?? null),
    /**
     * Per sim step: cold-breath puffs, spore sheds, seed-shrapnel pellets, projectile trails. Read-only over the
     * match; cosmetic state lives here (trails map — Projectile has no fx field). The status TINT/shiver/clinging
     * spores are drawn by the enemies layer from statusOverlay(); this only emits the periodic puffs.
     * @param {MatchState} match @param {number} dt
     */
    tickMatch(match, dt) {
      const chilled = api.statusOverlay('slow');
      const poisoned = api.statusOverlay('poison');
      /** @type {Map<number, import('../types/world.js').Tower>} */
      const byTower = new Map();
      for (const t of match.towers) byTower.set(t.uid, t);
      for (const e of match.enemies) {
        if (!e.alive) continue;
        const slowed = e.status.some((s) => s.type === 'slow' && s.timeLeft > 0);
        const stacks = e.status.reduce((n, s) => n + (s.type === 'poison' ? 1 : 0), 0);
        // offsetX 'head': emit at the pest's head (front side, ~0.3 tiles along its facing)
        if (chilled?.breathEffect && slowed && Math.random() < dt / (chilled.breathEvery || 0.6)) {
          api.emit(chilled.breathEffect, { x: e.pos.x + Math.cos(e.dir) * 0.3, y: e.pos.y + Math.sin(e.dir) * 0.3 - 0.05 });
        }
        if (poisoned?.shedEffect && stacks > 0 && Math.random() < dt / (poisoned.shedEvery || 0.9)) {
          api.emit(poisoned.shedEffect, { x: e.pos.x, y: e.pos.y - 0.1 });
        }
      }
      for (const p of match.patches) if (Math.random() < dt * 10) api.emit('seed_shrapnel', p.pos, { area: p.r });
      for (const pr of match.projectiles) {
        if (!pr.alive) { trails.delete(pr.uid); continue; }
        const tower = byTower.get(pr.towerUid);
        const tr = tower ? api.attackSpec(tower.id).trail : null;
        if (!tr) continue;
        const rate = effects[tr]?.rate;
        if (!rate) { if (Math.random() < 0.5) spawnOne(tr, pr.pos.x, pr.pos.y, 'world', {}); continue; }
        let acc = (trails.get(pr.uid) ?? 0) + dt * rate * (calm() ? 0.35 : 1);
        while (acc >= 1) { acc -= 1; spawnOne(tr, pr.pos.x, pr.pos.y, 'world', {}); }
        trails.set(pr.uid, acc);
      }
    },
    /** Draw one layer. 'world' positions are tiles (k = TILE_PX inside); 'screen' positions are CSS px. */
    draw(g, layer) {
      const k = layer === 'world' ? TILE_PX : 1;
      for (const p of parts[layer]) drawShape(g, p, k);
    },
    /** One-shot sprite particle at pos (hotspot decal, flash), sized in tiles. Unpooled (rare). */
    spriteAt(id, pos, sizeTiles, life = 0.3, alpha = 0.95) {
      parts.world.push({ ...TEMPLATE, spec: 1, shape: 'sprite', id, x: pos.x, y: pos.y, life, max: life, sz: [sizeTiles * 0.9, sizeTiles], alphaR: [alpha, 0] });
    },
    /** Clear the anim / flash / trail clocks (match start). Particles themselves: use clear('world'). */
    reset() { anim.clear(); flashes.clear(); trails.clear(); },
    /** Screen-layer overlay canvas (#fx), sized to the viewport. Called every frame; no-op when absent. */
    drawOverlay() {
      const overlay = /** @type {HTMLCanvasElement | null} */ (document.getElementById('fx'));
      if (!overlay) return;
      const og = overlay.getContext('2d');
      if (!og) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), w = window.innerWidth, h = window.innerHeight;
      if (overlay.width !== Math.round(w * dpr) || overlay.height !== Math.round(h * dpr)) {
        overlay.width = Math.round(w * dpr); overlay.height = Math.round(h * dpr);
      }
      og.setTransform(dpr, 0, 0, dpr, 0, 0);
      og.clearRect(0, 0, w, h);
      api.draw(og, 'screen');
    },
    /** Helper for DOM emitters: anchor at an element's box (fx, fy = 0..1 inside it). Null once detached. */
    anchor(el, fx = 0.5, fy = 0.5) {
      return () => {
        if (!el.isConnected) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width * fx, y: r.top + r.height * fy };
      };
    },
  };
  return api;
}

// Body-animation kinds (renderer side); particles.json has no anim field, LEGACY provides it. muzzle/trail/impact
// here are fallbacks for anything towerAttacks lacks. Full docs: the prototype's docs/ATTACKS.md.
const LEGACY_ATTACKS = /** @type {Record<string, AttackView>} */ ({
  thornling: { muzzle: 'spit', trail: null, impact: 'thorn_hit', anim: 'recoil' },
  frostmint: { muzzle: 'frost_breath', trail: 'frost_trail', impact: 'frost_hit', anim: 'recoil' },
  spore_puffer: { muzzle: 'spore_burst', trail: 'spore_trail', impact: 'spore_cloud', anim: 'puff' },
  sunburst_daisy: { muzzle: 'sun_flare', trail: 'sun_trail', impact: 'sun_burst', anim: 'puff' },
  snapjaw: { muzzle: null, trail: null, impact: 'chomp', anim: 'lunge', extra: 'shell_shards' },
  pinecone_mortar: { muzzle: 'mortar_smoke', trail: null, impact: 'mortar_boom', anim: 'lob' },
});

/** Merged attack visuals: particles.json towerAttacks first, LEGACY_ATTACKS supplies anim/extra fallbacks. */
/** @param {string} id @param {Record<string, TowerAttackSpec>} attacks @returns {AttackView} */
function buildAttackView(id, attacks) {
  const L = LEGACY_ATTACKS[id];
  const S = attacks[id];
  if (!S) return L ?? { muzzle: null, trail: null, impact: null };
  // When particles.json defines the tower, S is the ONLY source for muzzle/trail/impact: the prototype's merge
  // deliberately kept LEGACY out of that branch, else e.g. spore_puffer would emit its own cloud twice.
  return {
    muzzle: S.onFire ?? null,
    trail: S.projectile?.trail ?? null,
    impact: S.onHit ?? null,
    pulse: S.pulse ?? null,
    cloud: S.cloud ?? null,
    ambient: S.ambient ?? null,
    anim: L?.anim,
    biteFrame: S.biteFrame,
    telegraph: S.telegraph,
    statusOverlay: S.statusOverlay,
    statusTint: S.statusTint,
    decal: S.decal,
    spec: S,
  };
}

/**
 * Wire game events -> effects. Called once at boot; returns unbind. The sim emits facts, this decides the look.
 * opts.getMatch / opts.getCourse position the heart + wave-clear texts (bed / map centre); opts.towerHasEffect tells
 * the impact handler whether the sim already spawns a cloud (so it is never emitted twice).
 * @param {EventBus} events @param {ParticleSystem} fx @param {ParticleData} spec
 * @param {{getMatch?: () => MatchState | null, getCourse?: (n: number) => Course | null, towerHasEffect?: (towerId: string, type: string) => boolean}} [opts]
 * @returns {() => void}
 */
export function bindParticles(events, fx, spec, opts = {}) {
  const effects = spec.effects;
  /** @type {(n: string) => boolean} */
  const has = (n) => !!effects[n];
  /** @type {Array<() => void>} */
  const offs = [
    events.on('td:place', ({ tower: t }) => {
      fx.emit(has('build') ? 'build' : 'leaf_burst', { x: t.pos.x, y: t.pos.y + 0.2 });
      const amb = fx.attackSpec(t.id).ambient ?? /** @type {Record<string, string>} */ ({ frostmint: 'frost_flakes', spore_puffer: 'spore_puffs' })[t.id] ?? null;
      if (amb) {
        fx.attach('tower:' + t.uid, amb, () => {
          const live = opts.getMatch?.();
          return live && live.towers.some((tw) => tw.uid === t.uid) ? { x: t.pos.x, y: t.pos.y - 0.2 } : null;
        });
      }
    }),
    events.on('td:upgrade', ({ tower: t }) => fx.emit(has('upgrade') ? 'upgrade' : 'gold_burst', { x: t.pos.x, y: t.pos.y - 0.2 })),
    events.on('td:sell', ({ tower: t }) => { fx.detach('tower:' + t.uid); fx.emit('dirt', { x: t.pos.x, y: t.pos.y + 0.2 }); }),
    events.on('td:hit', ({ enemy }) => {
      const S = effects.pest_hit;
      if (!S) { if (Math.random() < 0.2) fx.emit('hit_flash', enemy.pos); return; }
      if (S.flashSprite) fx.markHit(enemy.uid, S.flashSprite);
      if (Math.random() < 0.5) fx.emit('pest_hit', enemy.pos);   // poison ticks hit a lot; halve the noise
    }),
    events.on('td:shoot', ({ tower: t, target }) => {
      const A = fx.attackSpec(t.id);
      // muzzle sits on the plant's head (~0.22 tiles above centre), nudged toward the aim
      if (A.muzzle) fx.emit(A.muzzle, { x: t.pos.x + Math.cos(t.aim) * 0.2, y: t.pos.y - 0.22 + Math.sin(t.aim) * 0.2 }, { aim: t.aim });
      if (A.pulse) fx.emit(A.pulse, { x: t.pos.x, y: t.pos.y }, { range: t.stats.range });   // Frostmint: ring to the range edge
      // Effect-name telegraph at the target spot (Sunburst heat shimmer). Sprite telegraphs (Mortar fx_target)
      // are drawn by the renderer instead.
      const tg = A.spec?.telegraph;
      if (tg && effects[tg] && target) fx.emit(tg, target.pos, { splash: t.stats.projectile?.splashRadius ?? 1 });
      fx.markShoot(t.uid);   // the towers layer plays A.anim while animT(uid) > 0
    }),
    events.on('td:impact', ({ pos, splash, kind }) => {
      const A = fx.attackSpec(kind);
      if (A.spec) {
        const hs = A.spec.hotspotSprite ?? A.decal;   // Sunburst: scorched hotspot on the ground, sized to the splash
        if (hs) fx.spriteAt(hs, pos, Math.max(splash, 0.5));
        if (A.impact) fx.emit(A.impact, { x: pos.x, y: pos.y - (A.impact === 'chomp' ? 0.15 : 0) }, { splash: splash || 1 });
        // Fallback when the sim has no cloud of its own (never double-emit with td:cloud).
        if (A.cloud && opts.towerHasEffect && !opts.towerHasEffect(kind, 'spore_cloud')) {
          fx.emit(A.cloud, pos, { splash: Math.max(splash, 0.8) });
        }
        return;
      }
      if (A.impact) {
        fx.emit(A.impact, pos, { area: Math.max(1, splash * 2), scale: A.impact === 'sun_burst' || A.impact === 'mortar_boom' ? Math.max(1, splash) : 1 });
      }
      if (A.extra) fx.emit(A.extra, pos);
      else if (!A.impact && splash) fx.emit('splash_boom', pos, { scale: Math.max(1, splash) });
    }),
    events.on('td:kill', ({ enemy, reward }) => {
      const color = PEST_COLOR[enemy.id] ?? LEAF_LIGHT;
      if (has('pest_death')) fx.emit('pest_death', enemy.pos, { color });
      else { fx.emit('death_bits', enemy.pos, { color }); fx.emit('death_bits', enemy.pos, { count: 2 }); }
      fx.emit('float_text', { x: enemy.pos.x, y: enemy.pos.y - 0.3 }, { text: '+' + reward });
    }),
    events.on('td:leak', ({ enemy }) => {
      fx.emit(has('pest_reach_end') ? 'pest_reach_end' : 'leak_puff', enemy.pos);
      fx.emit('float_text', { x: enemy.pos.x, y: enemy.pos.y - 0.3 }, { text: '-♥', color: RED });
    }),
    events.on('td:burrow', ({ enemy }) => fx.emit('dirt', { x: enemy.pos.x, y: enemy.pos.y + 0.2 })),
    // Spore cloud visual = the sim's cloud (radius r, duration); area 'splashRadius' spreads over 0.7 x splash tiles.
    events.on('td:cloud', ({ pos, r, duration, kind }) => {
      const cloud = fx.attackSpec(kind).cloud;
      if (cloud) fx.emit(cloud, pos, { splash: r / 0.7, duration });
    }),
    events.on('match:heartRestored', () => {
      const course = opts.getMatch ? opts.getCourse?.(opts.getMatch()?.courseN ?? -1) : null;
      const pos = course ? { x: course.bed.tx + 0.5, y: course.bed.ty + 0.2 } : { x: 1.2, y: 0.6 };
      fx.emit('float_text', pos, { text: '+♥', color: RED, scale: 1.2 });
    }),
    events.on('match:waveCleared', ({ bonus }) => {
      const width = (opts.getMatch ? opts.getCourse?.(opts.getMatch()?.courseN ?? -1)?.width : undefined) ?? 8;
      fx.emit('float_text', { x: width / 2, y: 1.2 }, { text: '+' + bonus + ' ☀', scale: 1.4 });
    }),
    events.on('match:start', () => {
      fx.clear('world'); fx.detachPrefix('tower:'); fx.detachPrefix('dur:'); fx.reset();
    }),
    events.on('screen', () => { fx.clear('screen'); fx.detachPrefix('ui:'); }),
  ];
  return () => { for (const off of offs) off(); };
}
