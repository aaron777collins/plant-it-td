// Fixed-timestep game loop: the sim ticks at exactly SIM_HZ regardless of frame rate (deterministic, matches the
// prototype's 30 Hz so balance numbers hold); rendering runs once per animation frame with an interpolation alpha.
// Speed (1x/2x/3x, Aaron) multiplies sim steps per real second; it never changes the step size.

export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
/** Never run more than this many sim steps per frame (tab was asleep, debugger pause...). */
const MAX_STEPS_PER_FRAME = 30;

/**
 * @typedef {object} LoopHooks
 * @property {(dt: number) => void} step     one fixed sim step
 * @property {(alpha: number, frameDt: number) => void} render
 */

/**
 * @typedef {object} Loop
 * @property {() => void} start
 * @property {() => void} stop
 * @property {(paused: boolean) => void} setPaused
 * @property {() => boolean} isPaused
 * @property {(scale: 1 | 2 | 3) => void} setSpeed
 * @property {() => 1 | 2 | 3} getSpeed
 */

/**
 * @param {LoopHooks} hooks
 * @param {{now?: () => number, raf?: (cb: FrameRequestCallback) => number, caf?: (id: number) => void}} [env]
 *   injectable clock/scheduler for tests
 * @returns {Loop}
 */
export function createLoop(hooks, env = {}) {
  const now = env.now ?? (() => performance.now());
  const raf = env.raf ?? ((cb) => requestAnimationFrame(cb));
  const caf = env.caf ?? ((id) => cancelAnimationFrame(id));
  let running = false, paused = false, rafId = 0, last = 0, acc = 0;
  /** @type {1 | 2 | 3} */
  let speed = 1;

  /** @param {number} t */
  const frame = (t) => {
    if (!running) return;
    const frameDt = Math.min((t - last) / 1000, 0.25);
    last = t;
    if (!paused) {
      acc += frameDt * speed;
      let steps = 0;
      while (acc >= SIM_DT && steps < MAX_STEPS_PER_FRAME) { hooks.step(SIM_DT); acc -= SIM_DT; steps++; }
      if (steps === MAX_STEPS_PER_FRAME) acc = 0;
    }
    hooks.render(paused ? 0 : acc / SIM_DT, frameDt);
    rafId = raf(frame);
  };

  return {
    start() { if (running) return; running = true; last = now(); acc = 0; rafId = raf(frame); },
    stop() { running = false; caf(rafId); },
    setPaused(p) { paused = p; },
    isPaused: () => paused,
    setSpeed(s) { speed = s; },
    getSpeed: () => speed,
  };
}
