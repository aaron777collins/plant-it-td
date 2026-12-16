// Nearby ambience integration (audio/README.md item 2): the listener point and the emitter lists for
// the garden and match screens. The spec (sound ids, radiusPx, maxVolume, positional, perEnemy, `_how` conditionals)
// is the art thread's particles.json `nearbySounds` (typed in types/content.js); all synthesis, voicing, fades and
// settings handling live in vendor/sfx.js behind Audio.nearby — this module only builds lists and tracks the
// listener. Screens refresh ~every 100 ms and on pointer moves; bindAudio stops nearby on screen changes.
import { content } from '../data/content.js';
/** @import { NearbyEmitter } from './audio.js' */
/** @import { Match } from '../sim/td/match.js' */
/** @import { Enemy, Tower } from '../types/world.js' */
/** @import { SaveData, Plot } from '../types/save.js' */
/** @import { NearbySoundSpec } from '../types/content.js' */

/** Refresh cadence for Audio.nearby (audio/README.md: ~every 100 ms + on pointer move). */
export const NEARBY_TICK_MS = 100;
/** The last touch point stays the listener this long after the finger lifts, then null (positional sounds fade). */
export const TOUCH_HOLD_MS = 3000;
/** World px per tile (rendering constant, next to its use). */
const TILE = 64;
/** dirt_rumble swells over the 2 s before a wave spawns from that burrow (spec `_how`). */
const BURROW_RAMP_S = 2;
/** Sunburst Daisy "turning to track a target" = its aim moved since the last refresh (radians). */
const DAISY_TURN_RAD = 0.02;
/** Garden kit box sizes (vendor/garden-ui-kit.css): pk-g-plot 136 px, pk-g-bld 120 px. */
const BED_PX = 136;
const BUILDING_PX = 120;

/**
 * Listener state: the mouse cursor (world px) or the last touch point, kept TOUCH_HOLD_MS after the finger lifts,
 * then null. `mouse` wins over a held touch point (a mouse user never waits out the hold).
 * @returns {{mouse: (x: number, y: number) => void, touch: (x: number, y: number) => void, listener: () => {x: number, y: number} | null}}
 */
export function createNearbyListener() {
  /** @type {{x: number, y: number} | null} */
  let point = null;
  let touching = false;
  let touchUntil = 0;
  return {
    mouse(x, y) { point = { x, y }; touching = false; },
    touch(x, y) { point = { x, y }; touching = true; touchUntil = performance.now() + TOUCH_HOLD_MS; },
    listener() {
      if (touching && performance.now() > touchUntil) { point = null; touching = false; }
      return point;
    },
  };
}

/**
 * Garden emitters, one per on-screen object (spec: particles.json `nearbySounds.garden`). Buildings sound once
 * built (the Rain Barrel always is); the birdbath counts while its deco is unlocked (a resident bird is always
 * there, per its `_how`); grown/growing beds rustle/crackle; lawn_wind is the always-on non-positional bed.
 * @param {object} o
 * @param {SaveData} o.save
 * @param {Array<{id: string, x: number, y: number}>} o.buildings  yard buildings (design px, top-left of the 120 px box)
 * @param {Array<{x: number, y: number}>} o.beds                   one anchor per owned plot (design px, top-left of the 136 px box)
 * @param {{x: number, y: number} | null} o.birdbath               birdbath deco centre when the cosmetic is unlocked
 * @returns {NearbyEmitter[]}
 */
export function gardenEmitters(o) {
  const spec = content.particles.nearbySounds.garden;
  /** @type {NearbyEmitter[]} */
  const out = [];
  /** @param {string} key @param {number} x @param {number} y */
  const add = (key, x, y) => {
    const s = /** @type {NearbySoundSpec | undefined} */ (spec[key]);
    if (!s) throw new Error(`gardenEmitters: nearbySounds.garden has no "${key}"`);
    out.push({ sound: s.sound, x, y, radiusPx: s.radiusPx, maxVolume: s.maxVolume, positional: s.positional !== false, active: true });
  };
  for (const b of o.buildings) {
    const built = b.id === 'rain_barrel' || o.save.buildings.includes(b.id);
    if (built) add(b.id, b.x + BUILDING_PX / 2, b.y + BUILDING_PX / 2);
  }
  if (o.birdbath) add('birdbath', o.birdbath.x, o.birdbath.y);
  o.beds.forEach((bed, i) => {
    /** @type {Plot | undefined} */
    const plot = o.save.plots[i];
    if (!plot?.plantId || plot.withered) return;
    const cx = bed.x + BED_PX / 2, cy = bed.y + BED_PX / 2;
    if (plot.mature) add('plot_grown', cx, cy);
    else add('plot_growing', cx, cy);
  });
  const wind = /** @type {NearbySoundSpec | undefined} */ (spec.lawn_wind);
  if (wind) out.push({ sound: wind.sound, x: 0, y: 0, radiusPx: wind.radiusPx, maxVolume: wind.maxVolume, positional: false, active: true });
  return out;
}

/**
 * Match emitters, one per on-screen object (spec: particles.json `nearbySounds.match`). Conditional sources follow
 * their `_how`: bridge creak only while a pest stands on that bridge tile; burrow rumble only in the 2 s before a
 * wave spawns from that lane (maxVolume ramps up over the window for the swell); Frostmint hiss only while it has
 * targets; Spore Puffer's soft puffs while its ambient loop is attached (placement -> sell); Daisy rustle only while
 * its aim is turning; one patter emitter per live pest (sound = perEnemy[enemyId]). `daisyAims` remembers each
 * Daisy's aim between refreshes (uid -> radians); sold Daisies simply drop out of it.
 * @param {Match} live
 * @param {Map<number, number>} daisyAims
 * @returns {NearbyEmitter[]}
 */
export function matchEmitters(live, daisyAims) {
  const spec = content.particles.nearbySounds.match;
  const st = live.state;
  const course = live.course;
  /** @type {NearbyEmitter[]} */
  const out = [];
  /** @param {string} key @param {number} x @param {number} y @param {boolean} [active] @param {number} [maxVolume] */
  const add = (key, x, y, active = true, maxVolume) => {
    const s = /** @type {NearbySoundSpec | undefined} */ (spec[key]);
    if (!s) throw new Error(`matchEmitters: nearbySounds.match has no "${key}"`);
    out.push({
      sound: s.sound, x, y, radiusPx: s.radiusPx,
      maxVolume: maxVolume ?? s.maxVolume, positional: s.positional !== false, active,
    });
  };

  // Terrain: water babble per water tile; bridge creak only while a pest is on that bridge tile.
  for (let y = 0; y < course.height; y++) {
    for (let x = 0; x < course.width; x++) {
      const kind = course.terrain[y]?.[x];
      if (kind === 'water') add('water', (x + 0.5) * TILE, (y + 0.5) * TILE);
      else if (kind === 'bridge') {
        const pestOn = st.enemies.some((e) => e.alive && Math.floor(e.pos.x) === x && Math.floor(e.pos.y) === y);
        add('bridge', (x + 0.5) * TILE, (y + 0.5) * TILE, pestOn);
      }
    }
  }

  // Burrows: rumble only in the 2 s before a wave spawns from that lane; the swell ramps maxVolume up over it.
  course.entrances.forEach((ent, lane) => {
    let until = Number.POSITIVE_INFINITY;
    if ((st.phase === 'spawning' || st.phase === 'clearing') && st.wave) {
      for (const g of st.wave.groups) {
        if (g.lane === lane && g.spawned < g.count) until = Math.min(until, g.next - st.wave.t);
      }
    } else if (st.phase === 'between') {
      const next = course.waves[st.waveIndex];
      for (const g of next?.spawns ?? []) {
        if ((g.lane ?? 0) === lane) until = Math.min(until, st.betweenT + g.delay);
      }
    }
    if (until <= BURROW_RAMP_S) {
      add('start_burrow', (ent.tx + 0.5) * TILE, (ent.ty + 0.5) * TILE, true,
        (/** @type {NearbySoundSpec} */ (spec.start_burrow).maxVolume) * Math.max(0, 1 - until / BURROW_RAMP_S));
    }
  });

  // The veggie bed rustles gently.
  add('end_bed', (course.bed.tx + 0.5) * TILE, (course.bed.ty + 0.5) * TILE);

  // Towers: Frostmint hisses only while it has targets (canTarget mirrored — this layer may not import the sim);
  // Snapjaw idles open; Sunburst Daisy rustles only while its aim is turning.
  for (const t of st.towers) {
    const x = t.pos.x * TILE, y = t.pos.y * TILE;
    if (t.id === 'frostmint') add('tower_frostmint', x, y, hasTarget(t, st.enemies));
    else if (t.id === 'spore_puffer') add('tower_spore_puffer', x, y);
    else if (t.id === 'snapjaw') add('tower_snapjaw', x, y);
    else if (t.id === 'sunburst_daisy') {
      const prev = daisyAims.get(t.uid);
      daisyAims.set(t.uid, t.aim);
      add('tower_sunburst_daisy', x, y, prev != null && Math.abs(t.aim - prev) > DAISY_TURN_RAD);
    }
  }

  // Pests: one emitter per live pest, sound per the spec's perEnemy map (pest ids it does not list stay silent).
  const crawl = /** @type {NearbySoundSpec | undefined} */ (spec.pest_crawl);
  if (crawl) {
    for (const e of st.enemies) {
      const sound = e.alive ? crawl.perEnemy?.[e.id] : undefined;
      if (!sound) continue;
      out.push({ sound, x: e.pos.x * TILE, y: e.pos.y * TILE, radiusPx: crawl.radiusPx, maxVolume: crawl.maxVolume, positional: true, active: true });
    }
  }
  return out;
}

/**
 * Mirror of sim/td/targeting.canTarget (the audio/UI layer may not import the sim): a live, targetable pest of the
 * tower's target kinds within its range band.
 * @param {Tower} t @param {Enemy[]} enemies @returns {boolean}
 */
function hasTarget(t, enemies) {
  const s = t.stats;
  return enemies.some((e) => {
    if (!e.alive || e.untargetable) return false;
    if (e.flying ? !s.targets.includes('air') : !s.targets.includes('ground')) return false;
    const d2 = (t.pos.x - e.pos.x) ** 2 + (t.pos.y - e.pos.y) ** 2;
    return d2 <= s.range * s.range && d2 >= s.minRange * s.minRange;
  });
}