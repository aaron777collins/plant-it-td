// Layer: overlays. Entrance warnings before a wave uses that lane — pulsing ring + mini icons of the pests that
// lane gets (the prototype's entrance-warning gap, done here) — fork chevrons where routes split, and a red
// last-heart edge glow (the DOM HUD vignette/pill is the match screen's job; this frames the map itself).
import { TILE } from '../renderer.js';
/** @import { View } from '../renderer.js' */
/** @import { Course, MatchState, Wave } from '../../types/world.js' */

/**
 * What to warn about right now: build/between shows the about-to-start wave's lanes (and its pest preview).
 * spawning/clearing have the pests already on the field; won/lost/over warn about nothing.
 * @param {MatchState} state @param {Course} course
 * @returns {{lanes: number[], wave: Wave} | null}
 */
export function warnInfo(state, course) {
  if (state.phase !== 'build' && state.phase !== 'between') return null;
  const wave = course.waves[state.waveIndex] ?? null;
  return wave ? { lanes: wave.lanes ?? [], wave } : null;
}

/**
 * The pests one lane gets in a wave (split waves spread across all lanes), unique, in spawn order.
 * @param {Wave} wave @param {number} lane @returns {string[]}
 */
export function laneEnemies(wave, lane) {
  /** @type {string[]} */
  const ids = [];
  for (const s of wave.spawns) {
    if (!wave.split && s.lane != null && s.lane !== lane) continue;
    if (!ids.includes(s.enemy)) ids.push(s.enemy);
  }
  return ids;
}

/**
 * Fork cells: for each pair of routes, the last cell of their shared prefix and the direction each route leaves
 * from it (radians, 0 = east). Courses are small, so computing per frame is fine.
 * @param {Course} course @returns {Array<{x: number, y: number, angles: number[]}>}
 */
export function forkPoints(course) {
  /** @type {Array<{x: number, y: number, angles: number[]}>} */
  const out = [];
  const routes = course.routes;
  for (let i = 0; i < routes.length; i++) {
    for (let k = i + 1; k < routes.length; k++) {
      const ra = routes[i], rk = routes[k];
      if (!ra || !rk) continue;
      const a = ra.cells, b = rk.cells;
      let j = 0;
      while (j < a.length && j < b.length && a[j]?.tx === b[j]?.tx && a[j]?.ty === b[j]?.ty) j++;
      const cell = a[j - 1], na = a[j], nb = b[j];
      if (!cell || !na || !nb || j >= a.length || j >= b.length) continue;
      out.push({
        x: cell.tx, y: cell.ty,
        angles: [Math.atan2(na.ty - cell.ty, na.tx - cell.tx), Math.atan2(nb.ty - cell.ty, nb.tx - cell.tx)],
      });
    }
  }
  return out;
}
/**
 * Warning over an entrance: a pulse ring expanding from the burrow plus the pests this lane gets next (up to 4
 * mini sprites in a row above it) — the wave preview, on the map.
 * @param {CanvasRenderingContext2D} g @param {View} view @param {number} lane @param {Wave} wave
 */
function drawWarning(g, view, lane, wave) {
  const e = view.match.course.entrances[lane];
  if (!e) return;
  const x = (e.tx + 0.5) * TILE, y = (e.ty + 0.5) * TILE;
  const t = (view.time % 1.1) / 1.1;
  g.strokeStyle = `rgba(232,72,74,${(0.75 * (1 - t)).toFixed(3)})`;
  g.lineWidth = 3;
  g.beginPath(); g.arc(x, y, (0.25 + t * 0.55) * TILE, 0, 7); g.stroke();
  const ids = laneEnemies(wave, lane).slice(0, 4);
  const s = TILE * 0.42, gap = s * 1.15;
  const x0 = x - ((ids.length - 1) * gap) / 2;
  ids.forEach((id, i) => {
    const spr = view.sprites.get('enemy_' + id, s);
    if (spr) g.drawImage(spr, x0 + i * gap - s / 2, y - TILE * 0.95 - s / 2, s, s);
  });
}

/** One chevron pointing along `angle` (alpha-blended warm white). */
/** @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} angle @param {number} size */
function chevron(g, x, y, angle, size) {
  g.save();
  g.translate(x, y); g.rotate(angle);
  g.fillStyle = 'rgba(255,246,224,0.55)';
  g.beginPath();
  g.moveTo(size, 0); g.lineTo(-size * 0.7, size * 0.6); g.lineTo(-size * 0.3, 0); g.lineTo(-size * 0.7, -size * 0.6);
  g.closePath(); g.fill();
  g.restore();
}

/**
 * Last-heart warning: layered red strokes around the map edge, breathing (the HUD's own vignette is DOM).
 * @param {CanvasRenderingContext2D} g @param {View} view
 */
function drawLastHeart(g, view) {
  const W = view.match.course.width * TILE, H = view.match.course.height * TILE;
  const pulse = 0.6 + 0.4 * (Math.sin(view.time * 3) * 0.5 + 0.5);
  g.lineWidth = 26;
  /** @type {Array<[number, number]>} */
  const bands = [[6, 0.22], [18, 0.12], [34, 0.05]];
  for (const [inset, alpha] of bands) {
    g.strokeStyle = `rgba(232,72,74,${(alpha * pulse).toFixed(3)})`;
    g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  }
}
/**
 * All map overlays in one pass: entrance warnings (build/between), fork chevrons while a match runs, and the
 * last-heart glow on top.
 * @param {View} view
 */
export function drawOverlays(view) {
  const g = view.ctx, state = view.match.state;
  const warn = warnInfo(state, view.match.course);
  if (warn) for (const lane of warn.lanes) drawWarning(g, view, lane, warn.wave);
  if (state.phase !== 'won' && state.phase !== 'lost' && state.phase !== 'over') {
    for (const f of forkPoints(view.match.course)) {
      const x = (f.x + 0.5) * TILE, y = (f.y + 0.5) * TILE;
      for (const ang of f.angles) chevron(g, x, y, ang, TILE * 0.16);
    }
  }
  if (state.lastHeart) drawLastHeart(g, view);
}