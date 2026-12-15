// Layer: enemies. Pests at interpolated positions (render/interp.js — the sim only moves at 30 Hz), facing their
// travel direction (sprites face LEFT, flipped when heading right), walk bob / flying hover + shadow, status looks
// from particles.json (chilled: tint + shiver; poisoned: purple tint + clinging fx_spore orbit), white hit flash,
// burrowed Moles as a dirt mound, HP bars only when damaged (bosses always), sorted by y.
import { TILE } from '../renderer.js';
import { createInterp } from '../interp.js';
/** @import { View } from '../renderer.js' */
/** @import { Enemy, StatusEffect } from '../../types/world.js' */
/** @import { SpriteCache } from '../spriteCache.js' */
/** @import { StatusOverlaySpec } from '../../types/content.js' */

/** Render-side lerp state. Module-level: layers are (view) => void, so this persists across frames by design. */
const interp = createInterp();

/** Tinted sprite copies (status tints painted source-atop), keyed by sprite + size + flip + colours. */
const tintCache = new Map();

/** @param {number} w @param {number} h @returns {OffscreenCanvas | HTMLCanvasElement} */
function makeCanvas(w, h) {
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
/**
 * The pest's sprite with the status tints painted on (source-atop fill per colour, the status_chilled "_how":
 * "sprite tinted with source-atop fill at tint.alpha, cache per sprite"). Cached; null while the base decodes.
 * @param {string} id @param {number} size @param {boolean} flip
 * @param {readonly {color: string, alpha: number}[]} tints @param {SpriteCache} sprites
 * @returns {CanvasImageSource | null}
 */
function tinted(id, size, flip, tints, sprites) {
  if (!tints.length) return sprites.get(id, size, { flipX: flip });
  const key = id + '|' + Math.round(size) + '|' + (flip ? 'f' : 'n') + '|' + tints.map((t) => t.color + t.alpha).join('+');
  const hit = tintCache.get(key);
  if (hit) return hit;
  const base = sprites.get(id, size, { flipX: flip });
  if (!base) return null;
  // the cache only ever returns canvases; the CanvasImageSource union just hides .width/.height
  const bw = /** @type {OffscreenCanvas | HTMLCanvasElement} */ (base);
  const c = makeCanvas(bw.width, bw.height);
  const g = c.getContext('2d');
  if (!g) return base;
  g.drawImage(base, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  for (const t of tints) { g.globalAlpha = t.alpha; g.fillStyle = t.color; g.fillRect(0, 0, c.width, c.height); }
  if (tintCache.size > 96) tintCache.clear();
  tintCache.set(key, c);
  return c;
}

/**
 * What the pest's statuses need drawn (particles.json status_chilled / status_poisoned via fx.statusOverlay):
 * sprite tints (chilled first, then poison), shiver px + Hz, and how many clinging spore sprites (perStack x
 * stacks, capped by maxShown). Pure; pop-in/out and shed puffs are fx's (tickMatch), not drawn here.
 * @param {readonly StatusEffect[]} status @param {StatusOverlaySpec | null} chilled @param {StatusOverlaySpec | null} poisoned
 */
export function statusVisuals(status, chilled, poisoned) {
  /** @type {{color: string, alpha: number}[]} */
  const tints = [];
  let shiverPx = 0, shiverHz = 0;
  if (status.some((s) => s.type === 'slow' && s.timeLeft > 0)) {
    if (chilled?.tint) tints.push(chilled.tint);
    if (chilled?.shiver) { shiverPx = chilled.shiver.px; shiverHz = chilled.shiver.hz; }
  }
  let stacks = 0;
  for (const s of status) if (s.type === 'poison' && s.timeLeft > 0) stacks++;
  if (stacks > 0 && poisoned?.sprite) {
    if (poisoned.tint) tints.push(poisoned.tint);
    const shown = stacks * (poisoned.perStack ?? 1);
    return { tints, shiverPx, shiverHz, cling: Math.min(shown, poisoned.maxShown ?? shown) };
  }
  return { tints, shiverPx, shiverHz, cling: 0 };
}

/** HP bars only when damaged — bosses always show theirs. */
/** @param {Enemy} e @returns {boolean} */
export function showHpBar(e) {
  return e.hp < e.maxHp || e.isBoss;
}

/**
 * Deterministic sideways offset (tiles, ±0.11) per pest so stacks don't render as one sprite (the prototype TODO
 * "enemy separation"). Applied at draw time, perpendicular to travel; the sim never sees it.
 * @param {number} uid @returns {number}
 */
export function lateralOffset(uid) {
  return (((Math.imul(uid + 1, 2654435761) >>> 0) % 1000) / 1000 - 0.5) * 0.22;
}
/**
 * One pest. A burrowed Mole draws a dirt mound instead (it keeps moving underground). Otherwise: flying gets a
 * ground shadow + hover bob, walkers a subtle bob; the sprite (tinted for statuses, flipped when heading right —
 * art faces LEFT) with the chilled shiver offset; white hit flash via canvas filter; clinging spores orbit the body
 * on their flat ellipse (deterministic per-stack phase + size pulse; pop-in/out are fx's job, tickMatch sheds).
 * @param {CanvasRenderingContext2D} g @param {Enemy} e @param {number} x ground px @param {number} yg ground y px
 * @param {View} view @param {ReturnType<typeof statusVisuals>} sv @param {StatusOverlaySpec | null} poisonedSpec
 */
function drawEnemy(g, e, x, yg, view, sv, poisonedSpec) {
  const t = view.time;
  if (e.untargetable) {
    g.fillStyle = 'rgba(94,58,31,0.9)';
    g.beginPath(); g.ellipse(x, yg + TILE * 0.1, TILE * 0.3, TILE * 0.15, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(42,29,18,0.45)';
    g.beginPath(); g.ellipse(x, yg + TILE * 0.06, TILE * 0.16, TILE * 0.06, 0, 0, 7); g.fill();
    return;
  }
  const size = (e.isBoss ? 1.4 : 0.8) * TILE;
  const bob = e.flying
    ? -TILE * 0.16 + Math.sin(t * 8 + e.uid * 2.4) * 4
    : -Math.abs(Math.sin(t * 9 + e.uid * 1.7)) * 2;
  if (e.flying) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.beginPath(); g.ellipse(x, yg + TILE * 0.28, TILE * 0.22, TILE * 0.06, 0, 0, 7); g.fill();
  }
  const flip = Math.cos(e.dir) > 0.01;
  const ey = yg + bob;
  const ex = x + sv.shiverPx * Math.sin(t * sv.shiverHz * Math.PI * 2);
  const spr = tinted('enemy_' + e.id, size, flip, sv.tints, view.sprites);
  g.save();
  if (view.fx.flashing(e.uid)) g.filter = 'brightness(2.2)';
  if (spr) g.drawImage(spr, ex - size / 2, ey - size / 2, size, size);
  g.restore();
  if (sv.cling > 0 && poisonedSpec?.sprite && poisonedSpec.orbit) {
    const orb = poisonedSpec.orbit;
    const rng = Array.isArray(poisonedSpec.size) ? poisonedSpec.size : [poisonedSpec.size ?? 9];
    const lo = rng[0] ?? 9, hi = rng[1] ?? lo;
    for (let i = 0; i < sv.cling; i++) {
      const ang = (t * orb.speedDeg + (i * 360) / sv.cling) * Math.PI / 180;
      const pulse = poisonedSpec.pulse
        ? 1 + Math.sin(t * poisonedSpec.pulse.hz * Math.PI * 2 + i * 1.7) * poisonedSpec.pulse.amp
        : 1;
      const s = (lo + (hi - lo) * ((i * 0.618) % 1)) * pulse;
      const sp = view.sprites.get(poisonedSpec.sprite, s);
      if (!sp) continue;
      g.drawImage(sp, ex + Math.cos(ang) * orb.rx * TILE - s / 2,
        ey + orb.offsetY * TILE + Math.sin(ang) * orb.ry * TILE - s / 2, s, s);
    }
  }
}
/**
 * HP bar over a pest: dark frame, green fill — violet while poisoned (the Beauveria purple, as the prototype).
 * @param {CanvasRenderingContext2D} g @param {Enemy} e @param {number} x @param {number} yg @param {boolean} flying
 */
function drawHpBar(g, e, x, yg, flying) {
  const w = (e.isBoss ? 1.2 : 0.6) * TILE;
  const y = yg - (e.isBoss ? 0.8 : 0.5) * TILE - (flying ? TILE * 0.16 : 0);
  g.fillStyle = '#2a1d12'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
  const poisoned = e.status.some((s) => s.type === 'poison' && s.timeLeft > 0);
  g.fillStyle = poisoned ? '#9b6bd6' : '#4fae45';
  g.fillRect(x - w / 2, y, w * Math.max(0, e.hp / e.maxHp), 5);
}

/**
 * Every live pest sorted by y (painter's order); HP bars draw after all pests so they never sit under a neighbour.
 * @param {View} view
 */
export function drawEnemies(view) {
  const g = view.ctx, state = view.match.state;
  const chilled = view.fx.statusOverlay('slow');
  const poisonedSpec = view.fx.statusOverlay('poison');
  /** @type {{e: Enemy, x: number, yg: number}[]} */
  const list = [];
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const p = interp.sample(e.uid, state.time, e.pos.x, e.pos.y, view.alpha);
    const lat = lateralOffset(e.uid) * TILE;
    list.push({ e, x: p.x * TILE - Math.sin(e.dir) * lat, yg: p.y * TILE + Math.cos(e.dir) * lat });
  }
  list.sort((a, b) => a.yg - b.yg || a.x - b.x);
  for (const it of list) {
    drawEnemy(g, it.e, it.x, it.yg, view, statusVisuals(it.e.status, chilled, poisonedSpec), poisonedSpec);
  }
  for (const it of list) if (showHpBar(it.e)) drawHpBar(g, it.e, it.x, it.yg, it.e.flying);
}