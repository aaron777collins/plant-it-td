// Render-side interpolation: the sim only moves units at 30 Hz, but frames run at any refresh rate. The loop hands
// render() an alpha = progress towards the next step (loop.js); this keeps, per uid, the last two committed sim
// samples so a layer can draw lerp(prev, cur, alpha) — smooth motion with a one-step lag, no sim changes needed.
// A sample gap over 2 tiles (spawn, route change) or a sim clock that went backwards (new match) snaps instead.

/** One unit's last two committed samples. */
/**
 * @typedef {object} Interp
 * @property {(uid: number, t: number, x: number, y: number, alpha: number) => {x: number, y: number}} sample
 *   commit the current sim sample for `uid` and return the drawn position for this frame
 * @property {() => void} reset  drop all samples (e.g. on match start)
 */

/** @returns {Interp} */
export function createInterp() {
  /** @type {Map<number, {t: number, x: number, y: number, pt: number, px: number, py: number}>} */
  const recs = new Map();
  return {
    sample(uid, t, x, y, alpha) {
      let rec = recs.get(uid);
      if (!rec || rec.t > t) {                     // first sight, or the sim clock restarted (new match): snap
        rec = { t, x, y, pt: t, px: x, py: y };
        recs.set(uid, rec);
        return { x, y };
      }
      if (rec.t < t) {                             // a new sim step landed: the old sample becomes "prev"
        rec.pt = rec.t; rec.px = rec.x; rec.py = rec.y;
        rec.t = t; rec.x = x; rec.y = y;
      }
      const dx = rec.x - rec.px, dy = rec.y - rec.py;
      if (dx * dx + dy * dy > 4) return { x: rec.x, y: rec.y };   // teleport: no smear across the map
      return { x: rec.px + dx * alpha, y: rec.py + dy * alpha };
    },
    reset() { recs.clear(); },
  };
}