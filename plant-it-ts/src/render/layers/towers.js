// Layer: towers. Planted towers drawn from tower_<id> art with the attack animation played at the pot base
// (recoil/lunge/puff/lob via fx.animT), the Snapjaw bite-frame swap, a Sunburst charge glow + lean while a charged
// shot winds up, a subtle idle sway and tier pips. Selected tower: dashed white range circle + gold base ring
// (match-ui-mockup). Placement ghost: green/red tile highlight + tier-1 range circle + translucent sprite.
import { TILE } from '../renderer.js';
/** @import { View } from '../renderer.js' */
/** @import { Tower } from '../../types/world.js' */

/**
 * Body transform for the attack animation (prototype port; offsets are world px at TILE=64). e = sin(k*PI) runs
 * 0 -> 1 -> 0 while animT counts 1 -> 0: recoil pushes back along the aim, lunge pushes forward along it, puff and
 * lob squash. k = 0 (or no anim) is the identity.
 * @param {'recoil' | 'puff' | 'lunge' | 'lob' | undefined} anim @param {number} k @param {number} aim
 * @returns {{dx: number, dy: number, sx: number, sy: number}}
 */
export function animOffset(anim, k, aim) {
  if (!anim || k <= 0) return { dx: 0, dy: 0, sx: 1, sy: 1 };
  const e = Math.sin(k * Math.PI);
  if (anim === 'recoil') return { dx: -Math.cos(aim) * 4 * e, dy: -Math.sin(aim) * 4 * e, sx: 1 + 0.06 * e, sy: 1 - 0.06 * e };
  if (anim === 'puff') return { dx: 0, dy: 0, sx: 1 + 0.12 * e, sy: 1 - 0.1 * e };
  if (anim === 'lunge') return { dx: Math.cos(aim) * 14 * e, dy: Math.sin(aim) * 14 * e, sx: 1 + 0.08 * e, sy: 1 + 0.08 * e };
  return { dx: 0, dy: 0, sx: 1 + 0.08 * e, sy: 1 - 0.15 * e };   // lob
}
/**
 * Range circle (the prototype's ring()): soft fill + stroke; dashed when it marks the selected tower.
 * @param {CanvasRenderingContext2D} g @param {number} cx @param {number} cy @param {number} rad tiles
 * @param {boolean} ok @param {boolean} [dashed]
 */
function drawRing(g, cx, cy, rad, ok, dashed = false) {
  g.fillStyle = ok ? 'rgba(255,246,224,0.16)' : 'rgba(232,72,74,0.2)';
  g.strokeStyle = ok ? 'rgba(255,246,224,0.85)' : 'rgba(232,72,74,0.85)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cy, rad, 0, 7);
  g.fill();
  if (dashed) g.setLineDash([7, 6]);
  g.stroke();
  g.setLineDash([]);
}

/**
 * One tower: idle sway (plus a charge lean) around the pot base, the attack animation, the charge glow that grows
 * with wind-up progress, the bite frame while Snapjaw lunges, then tier pips under the pot.
 * @param {CanvasRenderingContext2D} g @param {Tower} t @param {View} view
 */
function drawTower(g, t, view) {
  const A = view.fx.attackSpec(t.id);
  const k = view.fx.animT(t.uid);
  const { dx, dy, sx, sy } = animOffset(A.anim, k, t.aim);
  const ch = t.charging;
  const prog = ch && t.stats.chargeSeconds > 0 ? Math.min(1, 1 - ch.left / t.stats.chargeSeconds) : 0;
  g.save();
  g.translate(t.tx * TILE + TILE / 2 + dx, t.ty * TILE + TILE + dy);
  g.rotate(Math.sin(view.time * 1.3 + t.uid * 2.1) * 0.015
    + (ch ? Math.sin(prog * Math.PI) * 0.1 * (Math.cos(t.aim) >= 0 ? 1 : -1) : 0));
  if (ch) {   // charge glow: the prototype's sun_charge halo, driven by wind-up progress
    g.fillStyle = 'rgba(255,227,138,0.45)';
    g.beginPath(); g.arc(0, -TILE * 0.7, 8 + 22 * prog, 0, 7); g.fill();
  }
  g.scale(sx, sy);
  const spr = view.sprites.get(bite(A, k) ? A.biteFrame ?? '' : 'tower_' + t.id, TILE);
  if (spr) g.drawImage(spr, -TILE / 2, -TILE);
  g.restore();
  for (let i = 0; i < t.tier; i++) {
    g.fillStyle = '#ffc23c';
    g.beginPath(); g.arc(t.tx * TILE + 22 + i * 10, t.ty * TILE + TILE - 4, 3.5, 0, 7); g.fill();
  }
}

/** Bite frame only while the lunge anim is in its first half (the prototype's k > 0.5 swap). */
/** @param {import('../../fx/particles.js').AttackView} A @param {number} k @returns {boolean} */
function bite(A, k) {
  return !!A.biteFrame && k > 0.5;
}
/**
 * Towers sorted by y (painter's order); the selection range ring sits under the art and the gold base ring over the
 * pot; the placement ghost draws last (tile highlight + tier-1 range + translucent sprite, red when unwalkable).
 * @param {View} view
 */
export function drawTowers(view) {
  const g = view.ctx, { match, ui } = view;
  const towers = [...match.state.towers].sort((a, b) => a.ty - b.ty || a.tx - b.tx);
  const sel = ui.selectedUid == null ? null : towers.find((t) => t.uid === ui.selectedUid) ?? null;
  if (sel) drawRing(g, sel.pos.x * TILE, sel.pos.y * TILE, sel.stats.range * TILE, true, true);
  for (const t of towers) drawTower(g, t, view);
  if (sel) {
    g.strokeStyle = '#ffc23c'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(sel.pos.x * TILE, sel.ty * TILE + TILE - 5, TILE * 0.4, TILE * 0.14, 0, 0, 7); g.stroke();
  }
  if (ui.placing && ui.hover) {
    const { tx, ty } = ui.hover;
    const ok = match.grid.buildable(tx, ty);
    const range = match.towerStats[ui.placing]?.range ?? 0;
    g.fillStyle = ok ? 'rgba(124,195,90,0.32)' : 'rgba(232,72,74,0.3)';
    g.fillRect(tx * TILE + 2, ty * TILE + 2, TILE - 4, TILE - 4);
    if (range > 0) drawRing(g, (tx + 0.5) * TILE, (ty + 0.5) * TILE, range * TILE, ok);
    const spr = view.sprites.get('tower_' + ui.placing, TILE);
    if (spr) { g.globalAlpha = 0.55; g.drawImage(spr, tx * TILE, ty * TILE); g.globalAlpha = 1; }
  }
}