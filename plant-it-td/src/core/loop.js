'use strict';
// Fixed-timestep loop. Simulation runs at SIM_HZ regardless of frame rate so balance is deterministic;
// rendering happens once per animation frame with an interpolation alpha (renderers may ignore it).
//
// Systems register: PIT.loop.add({ update(dt), render(alpha) }) — both optional.
// Time scale (1x/2x/3x fast-forward) multiplies how many sim steps run per frame, not dt.
PIT.loop = (() => {
  const SIM_HZ = 30, DT = 1 / SIM_HZ, MAX_STEPS = 12;    // 12 steps covers 3x speed at ~25fps without spiral of death
  const systems = new Set();
  let acc = 0, last = 0, running = false, paused = false;

  function frame(t) {
    if (!running) return;
    const elapsed = Math.min(0.25, (t - last) / 1000);  // clamp after tab switches
    last = t;
    if (!paused) {
      acc += elapsed * api.timeScale;
      let steps = 0;
      while (acc >= DT && steps < MAX_STEPS) {
        for (const s of systems) s.update && s.update(DT);
        acc -= DT; steps++;
      }
      if (steps === MAX_STEPS) acc = 0;
    }
    for (const s of systems) s.render && s.render(acc / DT);
    requestAnimationFrame(frame);
  }

  const api = {
    DT, SIM_HZ,
    timeScale: 1,
    add: (s) => (systems.add(s), () => systems.delete(s)),
    remove: (s) => systems.delete(s),
    start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(frame); },
    stop() { running = false; },
    pause(p = true) { paused = p; },
    get paused() { return paused; },
  };
  return api;
})();
