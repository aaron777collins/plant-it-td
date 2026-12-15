// Layer: projectiles. In-flight looks from particles.json towerAttacks.<id>.projectile (sprite, size px on the 64
// art grid, rotateToHeading, pulse, spin deg/s, shadow); the sim owns motion — p.z is its arc height. Zones draw
// first (seed-shrapnel patches, spore clouds), then mortar telegraph markers (fx_target is a sprite; effect
// telegraphs like sun_charge are emitted by fx), then the projectiles themselves, positions interpolated.
import { TILE } from '../renderer.js';
import { createInterp } from '../interp.js';
/** @import { View } from '../renderer.js' */
/** @import { AttackView } from '../../fx/particles.js' */
/** @import { Cloud } from '../../types/world.js' */

/** Render-side lerp state for projectile positions. */
const interp = createInterp();

/** Fallback projectile art when particles.json has no entry for a tower (the prototype's map). */
const FALLBACK = /** @type {Record<string, string>} */ ({
  thornling: 'proj_thorn', frostmint: 'proj_frost', spore_puffer: 'proj_spore',
  sunburst_daisy: 'proj_sunray', pinecone_mortar: 'proj_pinecone',
});

/**
 * The look of one projectile, or null when nothing flies: a tower the art knows without a `projectile` entry
 * (Frostmint pulse, Sunburst hotspot) draws nothing in flight — the sim's projectile still times the hit. Unknown
 * towers fall back to the proto map, then proj_thorn.
 * @param {AttackView} A @param {string} towerId
 * @returns {{sprite: string, known: boolean, size?: number, spin?: number, rotateToHeading?: boolean,
 *   shadow?: boolean} | null}
 */
export function projectileLook(A, towerId) {
  const P = A.spec?.projectile;
  if (A.spec && !P) return null;
  return {
    sprite: P?.sprite ?? FALLBACK[towerId] ?? 'proj_thorn',
    known: !!P,
    size: P?.size, spin: P?.spin, rotateToHeading: P?.rotateToHeading, shadow: P?.shadow,
  };
}
/**
 * Spore cloud zone: two soft Beauveria-purple ellipses (haze, not glow) breathing slowly, fading over the last
 * second of life.
 * @param {CanvasRenderingContext2D} g @param {Cloud} c @param {number} t
 */
function drawCloud(g, c, t) {
  const x = c.pos.x * TILE, y = c.pos.y * TILE, r = c.r * TILE;
  const fade = Math.min(1, c.timeLeft);
  const breathe = 1 + Math.sin(t * 1.6 + x * 0.01) * 0.04;
  g.globalAlpha = 0.16 * fade;
  g.fillStyle = '#cfb0ff';
  g.beginPath(); g.ellipse(x, y, r * breathe, r * 0.8 * breathe, 0, 0, 7); g.fill();
  g.globalAlpha = 0.14 * fade;
  g.fillStyle = '#9b6bd6';
  g.beginPath(); g.ellipse(x, y + r * 0.08, r * 0.62 * breathe, r * 0.5 * breathe, 0, 0, 7); g.fill();
  g.globalAlpha = 1;
}

/**
 * Everything projectile-shaped, in layer order: shrapnel patches (scuffed soil discs), spore clouds, telegraph
 * markers under lobbed shots, then the projectiles (interpolated, z above ground, spin or heading rotation).
 * @param {View} view
 */
export function drawProjectiles(view) {
  const g = view.ctx, { match, fx, sprites } = view, state = match.state;
  for (const p of state.patches) {
    g.fillStyle = 'rgba(94,58,31,0.22)';
    g.beginPath(); g.arc(p.pos.x * TILE, p.pos.y * TILE, p.r * TILE, 0, 7); g.fill();
  }
  for (const c of state.clouds) drawCloud(g, c, view.time);
  /** @type {Map<number, string>} */
  const towerOf = new Map();
  for (const t of state.towers) towerOf.set(t.uid, t.id);
  for (const p of state.projectiles) {
    if (!p.alive) continue;
    const towerId = towerOf.get(p.towerUid);
    if (towerId == null) continue;
    const A = fx.attackSpec(towerId);
    const tg = A.spec?.telegraph;
    if (p.arc && tg && sprites.dataUrl(tg) !== null) {   // sprite telegraph = landing marker (effect ones: fx emits)
      const s = (0.7 + 0.08 * Math.sin(view.time * 14)) * TILE;
      const m = sprites.get(tg, s);
      if (m) {
        g.globalAlpha = 0.85;
        g.drawImage(m, p.aim.x * TILE - s / 2, p.aim.y * TILE - s / 2, s, s);
        g.globalAlpha = 1;
      }
    }
    const look = projectileLook(A, towerId);
    if (!look) continue;
    const pos = interp.sample(p.uid, state.time, p.pos.x, p.pos.y, view.alpha);
    const z = p.z;
    const s = look.size ? (look.size / 64) * TILE : (p.arc ? 0.45 * TILE : 0.35 * TILE);
    if (p.arc && look.shadow !== false) {
      g.fillStyle = 'rgba(0,0,0,0.2)';
      g.beginPath();
      g.ellipse(pos.x * TILE, pos.y * TILE + 0.12 * TILE, 0.16 * TILE * (1 - z * 0.3), 0.06 * TILE, 0, 0, 7);
      g.fill();
    }
    const spr = sprites.get(look.sprite, s);
    if (!spr) continue;
    g.save();
    g.translate(pos.x * TILE, (pos.y - z) * TILE);
    if (p.arc && look.spin) g.rotate((p.t * look.spin * Math.PI) / 180);
    else if (look.rotateToHeading || !look.known) g.rotate(Math.atan2(p.aim.y - pos.y, p.aim.x - pos.x));
    g.drawImage(spr, -s / 2, -s / 2, s, s);
    g.restore();
  }
}