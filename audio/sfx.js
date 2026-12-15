'use strict';
// Plant It Tower Defense! procedural audio. No audio files: every sound and every note of music is
// synthesised with WebAudio when it plays, so the single HTML file stays small and works offline.
//
// OWNER: sound thread. Source of truth is /mnt/project-files/audio/sfx.js; `node tools/sync.mjs` copies it
// to src/audio/sfx.js. Edit it there, not in the skeleton.
//
// Public API (unchanged from the skeleton, plus music):
//   PIT.sfx.unlock()             create/resume the AudioContext. Idempotent. Call from a user gesture.
//   PIT.sfx.play(name, opts?)    one-shot sound. opts: { pitch: mult, gain: mult, n, tier, kind }.
//   PIT.sfx.bind()               wire game events to sounds + music, once at boot.
//   PIT.sfx.music.play(track)    'garden' | 'battle' | 'boss' | null. Cross-fades. Remembered until unlock.
//   PIT.sfx.music.stop(fade?)
//   PIT.sfx.nearby.update(listener, emitters)  positional ambience, every frame (spec: assets/particles.json nearbySounds).
//   PIT.sfx.nearby.set(id, vol)                one nearby sound id directly. Settings: nearbySounds, gardenCritters.
//   PIT.sfx.list()               names of every sound (for the preview page / debug).
//   PIT.sfx.render(ac, out, name, t, opts)        schedule a sound on any (Offline)AudioContext.
//   PIT.sfx.music.render(ac, out, track, bars, t) schedule N bars of a track (offline render / tests).
//
// Volumes come from PIT.state?.settings.sfx / .music (0..1), read every play / every 50 ms.
// Guarded so the file can load in Node (no window, no AudioContext): everything just no-ops.
PIT.sfx = (() => {
  const W = typeof window !== 'undefined' ? window : null;
  const AC = W && (W.AudioContext || W.webkitAudioContext);
  let ctx = null, sfxBus = null, musicBus = null, duckBus = null, ambBus = null, watchId = 0;
  const last = {};          // name -> last play time (rate limit)
  let voices = [];          // end times of live one-shots (voice cap)
  const MAX_VOICES = 28;
  const LAST_HEART_REPEAT = 4; // seconds between warning chimes while at 1 heart (guess)
  const SFX_BASE = 2.2;     // sfx bus scale (settings.sfx² × this)
  const MUSIC_BASE = 5;     // music bus scale (settings.music² × this); sits under the sfx

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const level = (k, d) => { const v = PIT.state?.settings?.[k]; const s = typeof v === 'number' ? v : d; return Math.max(0, Math.min(1, s)) ** 2; };

  // ---------------------------------------------------------------- synth primitives
  // Every primitive takes a = { ac, out, t, p (pitch mult), v (gain mult) } and an options object,
  // and returns the time (relative to a.t) when it has finished, so recipes can return their length.
  const noiseCache = new WeakMap();
  function noiseBuf(ac) {
    let b = noiseCache.get(ac);
    if (!b) {
      b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      noiseCache.set(ac, b);
    }
    return b;
  }
  function env(ac, t, peak, atk, dur, hold) {
    const g = ac.createGain(), G = g.gain, pk = Math.max(0.0002, peak);
    G.value = 0;   // silent before t: a source can start one sample before the first automation event (click)
    G.setValueAtTime(0.0001, t);
    G.exponentialRampToValueAtTime(pk, t + atk);
    if (hold) G.setValueAtTime(pk, t + atk + hold);
    G.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, atk + (hold || 0) + 0.01));
    return g;
  }
  function filt(ac, type, f, q) { const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q ?? 0.7; return fl; }
  function vibrato(ac, param, t, dur, rate, depth) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = rate; lg.gain.value = depth; l.connect(lg).connect(param); l.start(t); l.stop(t + dur + 0.05);
  }
  /** Oscillator with pitch glide. o: { type, f, f1, glide, dur, gain, atk, hold, at, lp, q, vib:[rate, depthHz], detune } */
  function tone(a, o) {
    const ac = a.ac, t = a.t + (o.at || 0), dur = o.dur || 0.1, f = o.f * a.p;
    const osc = ac.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1 * a.p), t + (o.glide || dur));
    if (o.detune) osc.detune.value = o.detune;
    if (o.vib) vibrato(ac, osc.frequency, t, dur, o.vib[0], o.vib[1] * a.p);
    const g = env(ac, t, (o.gain ?? 0.1) * a.v, o.atk || 0.004, dur, o.hold);
    let n = osc;
    if (o.lp) { const fl = filt(ac, 'lowpass', o.lp, o.q); if (o.lp1) fl.frequency.exponentialRampToValueAtTime(o.lp1, t + dur); n.connect(fl); n = fl; }
    n.connect(g); g.connect(o.out || a.out);
    osc.start(t); osc.stop(t + dur + 0.05);
    return (o.at || 0) + dur;
  }
  /** Filtered noise. o: { filter, f, f1, q, dur, gain, atk, hold, at, trem:[rate, depth0..1] } */
  function noise(a, o) {
    const ac = a.ac, t = a.t + (o.at || 0), dur = o.dur || 0.1;
    const s = ac.createBufferSource(); s.buffer = noiseBuf(ac);
    const fl = filt(ac, o.filter || 'bandpass', o.f || 1000, o.q ?? 1);
    if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    const g = env(ac, t, (o.gain ?? 0.1) * a.v, o.atk || 0.002, dur, o.hold);
    let n = g;
    if (o.trem) { const tg = ac.createGain(); tg.gain.value = 1 - o.trem[1] / 2; vibrato(ac, tg.gain, t, dur, o.trem[0], o.trem[1] / 2); g.connect(tg); n = tg; }
    s.connect(fl).connect(g); n.connect(o.out || a.out);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return (o.at || 0) + dur;
  }
  /** 2-operator FM: bells, kalimba, marimba, wood. o: { f, ratio, index, idur, dur, gain, atk, at } */
  function fm(a, o) {
    const ac = a.ac, t = a.t + (o.at || 0), dur = o.dur || 0.3, f = o.f * a.p;
    const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain();
    car.frequency.value = f; mod.frequency.value = f * (o.ratio ?? 2);
    const idx = f * (o.index ?? 1.5);
    mg.gain.setValueAtTime(idx, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(0.01, idx * 0.04), t + (o.idur || dur * 0.4));
    mod.connect(mg).connect(car.frequency);
    const g = env(ac, t, (o.gain ?? 0.1) * a.v, o.atk || 0.002, dur);
    car.connect(g).connect(o.out || a.out);
    car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
    return (o.at || 0) + dur;
  }
  const A = (ac, out, t, p = 1, v = 1) => ({ ac, out, t, p, v });
  const at = (a, dt) => ({ ...a, t: a.t + dt });
  const N = { C4: 60, D4: 62, E4: 64, F4: 65, G4: 67, A4: 69, B4: 71, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81, B5: 83, C6: 84, D6: 86, E6: 88, G6: 91, A6: 93, C7: 96 };
  const hz = (n) => mtof(N[n] ?? n);
  // little building blocks used by several recipes
  const droplet = (a, f = 700, g = 0.12, dt = 0) => tone(a, { f, f1: f * 2.3, dur: 0.07, glide: 0.05, gain: g, at: dt });
  const rustle = (a, g = 0.05, dt = 0) => noise(a, { filter: 'highpass', f: 3500, q: 0.5, dur: 0.09, gain: g, atk: 0.01, at: dt });
  const dirt = (a, g = 0.3, dt = 0) => noise(a, { filter: 'lowpass', f: 420, q: 0.8, dur: 0.09, gain: g, at: dt });
  const bell = (a, n, g = 0.09, dt = 0, dur = 0.5) => fm(a, { f: hz(n), ratio: 3, index: 0.9, idur: 0.04, dur: Math.min(dur, 0.45), gain: g, at: dt });   // soft wooden tone (not a magic chime)
  const mallet = (a, n, g = 0.12, dt = 0, dur = 0.35) => fm(a, { f: hz(n), ratio: 4, index: 1.6, idur: 0.03, dur, gain: g, at: dt });
  // leaves shaking: used where a cartoon game would put a sparkle (theme rule: real biology, no magic)
  const leaves = (a, g = 0.04, dt = 0) => { [0, 0.05, 0.11].forEach((d) => noise(a, { filter: 'bandpass', f: 3000 + Math.random() * 1500, q: 1.2, dur: 0.07, gain: g, atk: 0.01, at: dt + d })); return dt + 0.2; };

  // ---------------------------------------------------------------- sound recipes
  // meta: gap = min seconds between two plays (rate limit), vary = random pitch ±, pri = ignores the voice cap,
  // duck = music level while it plays (0..1). Names with a suffix fall back to their prefix (kill_x -> kill).
  const S = {};
  const def = (name, meta, fn) => { S[name] = { fn, ...meta }; };

  // UI
  def('click', { gap: 0.04, vary: 0.02, pri: 1 }, (a) => {   // soft rounded wooden "pop", not a tick
    tone(a, { f: 520, f1: 820, glide: 0.03, dur: 0.075, gain: 0.15, atk: 0.003 });
    fm(a, { f: 760, ratio: 1.5, index: 0.5, idur: 0.015, dur: 0.05, gain: 0.05 });
    return tone(a, { f: 190, f1: 140, dur: 0.045, gain: 0.07 });
  });
  def('toggle', { gap: 0.05, pri: 1 }, (a) => { fm(a, { f: 900, ratio: 2, index: 0.6, dur: 0.04, gain: 0.1 }); return fm(a, { f: 1350, ratio: 2, index: 0.6, dur: 0.05, gain: 0.1, at: 0.05 }); });
  def('open', { gap: 0.05, pri: 1 }, (a) => tone(a, { f: 480, f1: 900, dur: 0.09, gain: 0.08 }));
  def('close', { gap: 0.05, pri: 1 }, (a) => tone(a, { f: 900, f1: 480, dur: 0.09, gain: 0.07 }));
  def('deny', { gap: 0.25, pri: 1 }, (a) => { tone(a, { type: 'square', f: 196, dur: 0.08, gain: 0.07, lp: 900 }); return tone(a, { type: 'square', f: 185, dur: 0.12, gain: 0.07, lp: 900, at: 0.1 }); });
  def('coin', { gap: 0.04, vary: 0.02 }, (a) => { bell(a, 'B5', 0.07, 0, 0.15); return bell(a, 'E6', 0.08, 0.06, 0.35); });
  def('tick', { gap: 0.03 }, (a) => fm({ ...a, p: a.p * (1 + Math.min(20, a.o.n || 0) * 0.03) }, { f: 1760, ratio: 3, index: 0.5, dur: 0.04, gain: 0.05 }));
  def('star', { gap: 0.1, pri: 1, duck: 0.5 }, (a) => {   // opts.n = 1..3 (which star pops in)
    const n = Math.max(1, Math.min(3, a.o.n || 1)), notes = [['C6', 'E6'], ['E6', 'G6'], ['G6', 'C7']][n - 1];
    bell(a, notes[0], 0.09, 0, 0.6); bell(a, notes[1], 0.08, 0.05, 0.7); leaves(a, 0.05, 0.03);
    return 0.75;
  });

  // Garden
  def('plant', { gap: 0.1, vary: 0.03 }, (a) => { dirt(a, 0.32); dirt(a, 0.25, 0.08); return tone(a, { f: 300, f1: 720, dur: 0.14, glide: 0.1, gain: 0.12, at: 0.14 }); });
  def('drip', { gap: 0.08, vary: 0.08 }, (a) => droplet(a, 760, 0.1));
  def('water', { gap: 0.4, pri: 1 }, (a) => {   // watering can rush
    noise(a, { filter: 'bandpass', f: 1300, f1: 2400, q: 1.5, dur: 0.8, gain: 0.1, atk: 0.08, trem: [13, 0.5] });
    [0.1, 0.27, 0.41, 0.58, 0.7].forEach((d, i) => droplet(a, 620 + i * 90 + Math.random() * 120, 0.07, d));
    return 0.85;
  });
  def('mature', { gap: 0.3, pri: 1, duck: 0.6 }, (a) => {   // a plant finishes growing: bloom
    ['G5', 'A5', 'C6', 'D6', 'E6'].forEach((n, i) => bell(a, n, 0.08, i * 0.07, 0.7));
    tone(a, { f: hz('C5'), dur: 0.9, gain: 0.04, atk: 0.15 }); tone(a, { f: hz('G5'), dur: 0.9, gain: 0.03, atk: 0.15 });
    return leaves(a, 0.04, 0.3) + 0.6;
  });
  // one-shots the UI can trigger next to nearby loops (particles.json _how notes): bird pecks, barrel drips, bites
  def('bird_splash', { gap: 0.2, vary: 0.1 }, (a) => { [0, 0.05].forEach((d) => noise(a, { filter: 'bandpass', f: 1500 + Math.random() * 800, q: 2, dur: 0.05, gain: 0.12, at: d })); return 0.1; });
  // one bee when the pointer is over a flying bee critter: the same muffled pass as the hive, at the hive's loudness
  def('bee', { gap: 0.8 }, (a) => beePass({ ...a, v: a.v * 0.35 * 1.8 * 2.1 / 2.2 }));
  def('jaw_reopen', { gap: 0.3, vary: 0.08 }, (a) => noise(a, { filter: 'bandpass', f: 900, f1: 1800, q: 1.2, dur: 0.12, gain: 0.08, atk: 0.03 }));   // leafy lobes swinging open
  def('wither', { gap: 0.5 }, (a) => tone(a, { type: 'triangle', f: 520, f1: 240, dur: 0.5, gain: 0.08, vib: [6, 8] }));
  def('barrel', { gap: 0.3, pri: 1 }, (a) => { fm(a, { f: 140, ratio: 1.5, index: 3, idur: 0.05, dur: 0.22, gain: 0.25 }); noise(a, { filter: 'lowpass', f: 700, dur: 0.4, gain: 0.12, atk: 0.04, at: 0.05, trem: [9, 0.6] }); return droplet(a, 500, 0.08, 0.3); });
  def('compost', { gap: 0.3 }, (a) => { noise(a, { filter: 'lowpass', f: 300, f1: 900, q: 3, dur: 0.3, gain: 0.25 }); return tone(a, { f: 220, f1: 110, dur: 0.2, gain: 0.12, at: 0.12 }); });
  def('unlock', { gap: 0.5, pri: 1, duck: 0.3 }, (a) => {   // new tower unlocked: short fanfare
    ['C5', 'E5', 'G5'].forEach((n, i) => mallet(a, n, 0.13, i * 0.1, 0.3));
    ['C6', 'E6', 'G6'].forEach((n) => mallet(a, n, 0.08, 0.32, 1.1));
    tone(a, { type: 'triangle', f: hz('C4'), dur: 1.2, gain: 0.08, atk: 0.02, at: 0.32 });
    tone(a, { f: hz('G4'), dur: 1.2, gain: 0.05, atk: 0.05, at: 0.32 });
    leaves(a, 0.06, 0.32); leaves(a, 0.04, 0.6);
    return 1.5;
  });
  def('level_up', { gap: 0.2, pri: 1 }, (a) => { ['G5', 'C6', 'E6'].forEach((n, i) => mallet(a, n, 0.1, i * 0.06, 0.3)); return 0.5; });

  // Building towers
  def('place', { gap: 0.06, vary: 0.03, pri: 1 }, (a) => { dirt(a, 0.3); rustle(a, 0.05, 0.03); return tone(a, { f: 220, f1: 560, dur: 0.13, glide: 0.09, gain: 0.13, at: 0.03 }); });
  def('sell', { gap: 0.06, pri: 1 }, (a) => { rustle(a, 0.06); tone(a, { f: 560, f1: 200, dur: 0.14, gain: 0.11 }); bell(a, 'B5', 0.06, 0.12, 0.15); return bell(a, 'E6', 0.07, 0.17, 0.35) + 0.17; });
  def('upgrade', { gap: 0.08, pri: 1 }, (a) => {   // opts.tier: new tier (2 or 3)
    const big = (a.o.tier || 2) >= 3, notes = big ? ['C5', 'E5', 'G5', 'C6'] : ['E5', 'G5', 'C6'];
    notes.forEach((n, i) => mallet(a, n, 0.12, i * 0.055, 0.35));
    leaves(a, big ? 0.06 : 0.04, notes.length * 0.055);
    return notes.length * 0.055 + 0.35;
  });

  // Tower shots: each follows the plant's real mechanism (ATTACKS.md). No zaps, chimes or sparkles.
  def('shoot', { gap: 0.04, vary: 0.05 }, (a) => noise(a, { filter: 'bandpass', f: 1200, q: 2, dur: 0.05, gain: 0.12 }));
  def('shoot_thornling', { gap: 0.045, vary: 0.06 }, (a) => {   // turgor pressure: wet "pthk" + water spritz + fibre flick
    noise(a, { filter: 'bandpass', f: 900, q: 2, dur: 0.045, gain: 0.16 });
    noise(a, { filter: 'highpass', f: 5000, dur: 0.05, gain: 0.04, at: 0.008 });
    return tone(a, { f: 260, f1: 140, dur: 0.04, gain: 0.07 });
  });
  def('shoot_frostmint', { gap: 0.12, vary: 0.05 }, (a) => {   // menthol vapour puffed out: breathy "fsssh"
    noise(a, { filter: 'bandpass', f: 5200, f1: 2200, q: 1.2, dur: 0.32, gain: 0.08, atk: 0.04 });
    noise(a, { filter: 'lowpass', f: 700, dur: 0.12, gain: 0.08, atk: 0.01 });
    return 0.32;
  });
  def('shoot_spore_puffer', { gap: 0.08, vary: 0.08 }, (a) => {   // cap squeezed: soft "pfff" of spores
    tone(a, { f: 160, f1: 110, dur: 0.06, gain: 0.07 });
    return noise(a, { filter: 'lowpass', f: 1100, f1: 280, q: 1.5, dur: 0.16, gain: 0.16, atk: 0.012 });
  });
  def('shoot_sunburst_daisy', { gap: 0.1, vary: 0.04 }, (a) =>   // flower head focuses sunlight: rising heat-shimmer hiss
    noise(a, { filter: 'bandpass', f: 700, f1: 2600, q: 3, dur: 0.35, gain: 0.22, atk: 0.2 }));
  def('shoot_snapjaw', { gap: 0.1, vary: 0.05 }, (a) => {   // trigger hairs fire, lobes snap shut: leafy chomp
    noise(a, { filter: 'bandpass', f: 1500, q: 1, dur: 0.05, gain: 0.2 });
    tone(a, { type: 'square', f: 170, f1: 60, dur: 0.11, gain: 0.12, lp: 700, at: 0.01 });
    return noise(a, { filter: 'bandpass', f: 2400, q: 2, dur: 0.04, gain: 0.14, at: 0.07 });
  });
  def('shoot_pinecone_mortar', { gap: 0.12, vary: 0.04 }, (a) => {   // springy stalk whips: woody creak + whoosh
    fm(a, { f: 120, ratio: 1.5, index: 2, idur: 0.05, dur: 0.15, gain: 0.22 });
    return noise(a, { filter: 'bandpass', f: 350, f1: 1600, q: 1.5, dur: 0.22, gain: 0.14, atk: 0.03, at: 0.03 }) + 0.03;
  });

  // Impacts (event td:impact, kind = tower id)
  def('impact', { gap: 0.05 }, () => 0);   // default: silent (single-target hits use 'hit')
  def('impact_pinecone_mortar', { gap: 0.08, vary: 0.06 }, (a) => {   // cone cracks open: woody crack, dust thud, seed patter
    noise(a, { filter: 'bandpass', f: 1800, q: 1.5, dur: 0.05, gain: 0.25 });
    tone(a, { f: 110, f1: 40, dur: 0.3, gain: 0.3 });
    noise(a, { filter: 'lowpass', f: 900, f1: 180, dur: 0.38, gain: 0.2 });
    for (let i = 0; i < 7; i++) noise(a, { filter: 'bandpass', f: 2500 + Math.random() * 2000, q: 4, dur: 0.015, gain: 0.08, at: 0.08 + Math.random() * 0.3 });
    return 0.45;
  });
  def('impact_sunburst_daisy', { gap: 0.1, vary: 0.05 }, (a) => {   // focused heat on the ground: sizzle + crackle, then smoke
    noise(a, { filter: 'highpass', f: 3000, dur: 0.3, gain: 0.07, atk: 0.01 });
    for (let i = 0; i < 6; i++) noise(a, { filter: 'bandpass', f: 3000 + Math.random() * 3000, q: 5, dur: 0.01, gain: 0.07, at: Math.random() * 0.25 });
    return noise(a, { filter: 'lowpass', f: 400, dur: 0.2, gain: 0.06, atk: 0.05 });
  });
  def('impact_spore_puffer', { gap: 0.1, vary: 0.1 }, (a) => noise(a, { filter: 'lowpass', f: 520, dur: 0.16, gain: 0.25, atk: 0.02 }));

  // Hits
  def('hit', { gap: 0.035, vary: 0.08 }, (a) => tone(a, { type: 'triangle', f: 300, f1: 150, dur: 0.04, gain: 0.045 }));
  def('hit_armor', { gap: 0.06, vary: 0.05 }, (a) => noise(a, { filter: 'bandpass', f: 2800, q: 6, dur: 0.03, gain: 0.3 }));   // tap on chitin/shell

  // Pest deaths (td:kill -> kill_<enemy id>)
  def('kill', { gap: 0.04, vary: 0.08 }, (a) => { tone(a, { f: 900, f1: 1800, dur: 0.05, gain: 0.09 }); return noise(a, { filter: 'highpass', f: 3000, dur: 0.03, gain: 0.04 }); });
  def('kill_aphid', { gap: 0.04, vary: 0.1 }, (a) => tone(a, { f: 1000, f1: 2000, dur: 0.045, gain: 0.08 }));
  def('kill_caterpillar', { gap: 0.06, vary: 0.08 }, (a) => { noise(a, { filter: 'bandpass', f: 800, f1: 300, q: 4, dur: 0.13, gain: 0.2 }); return tone(a, { f: 420, f1: 190, dur: 0.12, gain: 0.07 }); });
  def('kill_locust', { gap: 0.06, vary: 0.06 }, (a) => tone(a, { type: 'sawtooth', f: 220, f1: 90, dur: 0.2, gain: 0.07, lp: 2200, lp1: 500, vib: [38, 30] }));
  def('kill_beetle', { gap: 0.07, vary: 0.06 }, (a) => {
    noise(a, { filter: 'bandpass', f: 2600, q: 1, dur: 0.08, gain: 0.16 });
    [0.03, 0.06].forEach((d) => noise(a, { filter: 'bandpass', f: 3500, q: 3, dur: 0.02, gain: 0.1, at: d }));
    return tone(a, { f: 320, f1: 120, dur: 0.12, gain: 0.08 });
  });
  def('kill_slug', { gap: 0.07, vary: 0.08 }, (a) => { noise(a, { filter: 'lowpass', f: 1300, f1: 200, q: 2, dur: 0.18, gain: 0.24 }); return tone(a, { f: 360, f1: 120, dur: 0.16, gain: 0.08, at: 0.02 }); });
  def('kill_garden_snail', { gap: 0.08, vary: 0.06 }, (a) => {
    fm(a, { f: 2600, ratio: 1.7, index: 2.5, idur: 0.02, dur: 0.06, gain: 0.07 });
    noise(a, { filter: 'bandpass', f: 3400, q: 1.5, dur: 0.05, gain: 0.12 });
    return noise(a, { filter: 'lowpass', f: 900, f1: 200, q: 2, dur: 0.15, gain: 0.18, at: 0.06 });
  });
  def('kill_mole', { pri: 1, duck: 0.3 }, (a) => {   // boss defeated
    tone(a, { type: 'triangle', f: 620, f1: 150, dur: 0.85, gain: 0.14, vib: [7, 14] });
    tone(a, { f: 90, f1: 35, dur: 0.6, gain: 0.3, at: 0.15 });
    noise(a, { filter: 'lowpass', f: 900, f1: 150, dur: 0.7, gain: 0.22, at: 0.15 });
    ['C6', 'E6', 'G6'].forEach((n, i) => bell(a, n, 0.08, 0.95 + i * 0.08, 0.6));
    return 1.8;
  });

  // Match flow
  def('leak', { gap: 0.15, pri: 1 }, (a) => {   // a pest reached the garden gate
    tone(a, { type: 'square', f: hz('E5'), dur: 0.12, gain: 0.06, lp: 1600 });
    tone(a, { type: 'square', f: hz('C5'), dur: 0.22, gain: 0.07, lp: 1400, at: 0.13 });
    return tone(a, { f: 140, f1: 70, dur: 0.18, gain: 0.18, at: 0.13 }) + 0.05;
  });
  def('last_heart', { gap: 1, pri: 1, duck: 0.3 }, (a) => {   // high warning chime: "dee-no nee-no nee-no"
    const hi = hz('E6'), lo = hz('B5');
    [0, 0.34, 0.68].forEach((d) => {
      fm(a, { f: hi, ratio: 2, index: 0.6, idur: 0.05, dur: 0.17, gain: 0.2, at: d });
      tone(a, { type: 'triangle', f: hi, dur: 0.15, gain: 0.06, at: d });
      fm(a, { f: lo, ratio: 2, index: 0.6, idur: 0.05, dur: 0.2, gain: 0.19, at: d + 0.17 });
      tone(a, { type: 'triangle', f: lo, dur: 0.18, gain: 0.05, at: d + 0.17 });
    });
    return 1.05;
  });
  def('heart_restored', { gap: 0.5, pri: 1 }, (a) => { mallet(a, 'C6', 0.11, 0, 0.25); return mallet(a, 'G6', 0.12, 0.09, 0.4); });
  def('wave_start', { gap: 0.5, pri: 1 }, (a) => {   // "Pests incoming!": little garden horn + shaker
    tone(a, { type: 'sawtooth', f: hz('G4'), dur: 0.16, gain: 0.08, lp: 1500, atk: 0.02 });
    tone(a, { type: 'sawtooth', f: hz('C5'), dur: 0.42, gain: 0.09, lp: 1700, atk: 0.02, at: 0.18, vib: [5, 4] });
    [0, 0.09, 0.18, 0.27].forEach((d) => noise(a, { filter: 'bandpass', f: 6000, q: 0.8, dur: 0.05, gain: 0.04, atk: 0.01, at: 0.2 + d }));
    return 0.62;
  });
  def('wave_clear', { gap: 0.5, pri: 1 }, (a) => { ['C6', 'E6', 'G6'].forEach((n, i) => mallet(a, n, 0.09, i * 0.07, 0.4)); return 0.6; });
  def('send_early', { gap: 0.3, pri: 1 }, (a) => {   // same garden horn as wave_start, but a quick, higher "ta-ta-taa!" + shaker
    tone(a, { type: 'sawtooth', f: hz('C5'), dur: 0.09, gain: 0.08, lp: 1700, atk: 0.015 });
    tone(a, { type: 'sawtooth', f: hz('E5'), dur: 0.09, gain: 0.08, lp: 1800, atk: 0.015, at: 0.11 });
    tone(a, { type: 'sawtooth', f: hz('G5'), dur: 0.32, gain: 0.09, lp: 1900, atk: 0.015, at: 0.22, vib: [6, 5] });
    [0.22, 0.28, 0.34].forEach((d) => noise(a, { filter: 'bandpass', f: 6000, q: 0.8, dur: 0.05, gain: 0.04, atk: 0.01, at: d }));
    return 0.56;
  });
  def('boss_arrive', { gap: 3, pri: 1, duck: 0.25 }, (a) => {   // "A Mole is digging this way!"
    noise(a, { filter: 'lowpass', f: 160, q: 1, dur: 1.8, gain: 0.45, atk: 0.3, trem: [11, 0.6] });
    tone(a, { f: 55, dur: 1.6, gain: 0.25, atk: 0.4 });
    tone(a, { type: 'sawtooth', f: hz(57), dur: 0.3, gain: 0.1, lp: 900, at: 0.5 });
    tone(a, { type: 'sawtooth', f: hz(53), dur: 0.7, gain: 0.11, lp: 800, at: 0.85, vib: [5, 3] });
    return 1.8;
  });
  def('burrow', { gap: 0.5, pri: 1 }, (a) => { [0, 0.09, 0.2, 0.3, 0.42].forEach((d) => noise(a, { filter: 'lowpass', f: 380 + Math.random() * 200, dur: 0.08, gain: 0.25, at: d })); return 0.5; });
  def('unburrow', { gap: 0.5, pri: 1 }, (a) => { noise(a, { filter: 'lowpass', f: 900, f1: 300, dur: 0.25, gain: 0.3 }); return tone(a, { f: 200, f1: 500, dur: 0.12, gain: 0.12, at: 0.05 }); });
  def('win', { pri: 1 }, (a) => {   // jingle, music is stopped by bind() first
    const mel = [['C5', 0], ['E5', 0.15], ['G5', 0.3], ['C6', 0.45], ['A5', 0.75], ['C6', 0.9], ['E6', 1.05]];
    mel.forEach(([n, d]) => mallet(a, n, 0.13, d, 0.4));
    ['C5', 'G5', 'C6', 'E6'].forEach((n) => mallet(a, n, 0.08, 1.35, 1.4));
    [['C3', 0], ['G3', 0.45], ['F3', 0.75], ['C3', 1.35]].forEach(([n, d]) => tone(a, { type: 'triangle', f: hz(n === 'C3' ? 48 : n === 'G3' ? 55 : 53), dur: n === 'C3' && d ? 1.2 : 0.3, gain: 0.14, at: d }));
    leaves(a, 0.06, 1.35); leaves(a, 0.04, 1.7);
    return 2.8;
  });
  def('lose', { pri: 1 }, (a) => {   // wilting "wah wah wah waaah"
    [[67, 0, 0.3], [66, 0.35, 0.3], [65, 0.7, 0.3], [64, 1.05, 1.0]].forEach(([m, d, l]) =>
      tone(a, { type: 'sawtooth', f: mtof(m - 12), dur: l, gain: 0.1, lp: 1100, atk: 0.04, at: d, vib: l > 0.5 ? [5.5, 6] : null }));
    return 2.1;
  });

  function resolve(name) {
    if (S[name]) return [name, S[name]];
    const i = name.lastIndexOf('_');
    return i > 0 ? resolve(name.slice(0, i)) : [null, null];
  }
  /** Schedule a sound on any context. Returns its length in seconds (0 if unknown). */
  function render(ac, out, name, t, opts = {}, vol = 1) {
    const [, r] = resolve(name); if (!r) return 0;
    const p = (opts.pitch || 1) * (1 + (r.vary || 0) * (Math.random() * 2 - 1)) * (opts.tier ? 1 + (opts.tier - 1) * 0.04 : 1);
    const a = { ac, out, t, p, v: vol * (opts.gain ?? 1), o: opts };
    return r.fn(a) || 0;
  }

  // ---------------------------------------------------------------- music
  // Generative but composed: each track has a fixed theme (A, seeded) and rotating bridges (B),
  // form A A' B A = 16 bars, then the bridge seed advances so long sessions don't repeat exactly.
  // Grid = eighth notes, 8 per 4/4 bar. Chords are semitone offsets from the track root.
  const I = [0, 4, 7], ii = [2, 5, 9], iii = [4, 7, 11], IV = [5, 9, 12], V = [7, 11, 14], vi = [-3, 0, 4];
  const TRACKS = {
    garden: { bpm: 84, swing: 0.14, root: 60, scale: [0, 2, 4, 7, 9], prog: [I, vi, IV, V], bprog: [IV, iii, ii, V],
      lead: 'kalimba', bass: 'soft', drums: 'garden', pad: 0.03, density: 0.55, seed: 7, birds: true },
    battle: { bpm: 112, swing: 0.08, root: 55, scale: [0, 2, 4, 7, 9], prog: [I, IV, vi, V], bprog: [vi, IV, I, V],
      lead: 'marimba', bass: 'bouncy', drums: 'battle', pad: 0.02, density: 0.7, seed: 21 },
    boss: { bpm: 126, swing: 0, root: 57, scale: [0, 3, 5, 7, 10], prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [0, 3, 7]],
      bprog: [[5, 8, 12], [3, 7, 10], [-2, 2, 5], [-5, -1, 2]], lead: 'pluck', bass: 'drive', drums: 'boss', pad: 0.018, density: 0.75, seed: 99 },
  };
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const RHYTHMS = ['10101010', '10010010', '11010100', '10001010', '10100110', '10101100', '11001010', '10010100'];
  const ENDINGS = ['10001000', '10100000', '11001000'];
  /** One 4-bar phrase: [{bar, step, midi, len}] in eighths. */
  function phrase(def, seed, prog) {
    const r = rng(seed), lo = def.root + 12, notes = [];
    for (let m = lo - 2; m <= lo + 19; m++) if (def.scale.includes(((m - def.root) % 12 + 12) % 12)) notes.push(m);
    let idx = Math.floor(notes.length / 2), out = [];
    for (let bar = 0; bar < 4; bar++) {
      let rh = bar === 3 ? ENDINGS[Math.floor(r() * ENDINGS.length)] : RHYTHMS[Math.floor(r() * RHYTHMS.length)];
      if (r() > def.density + 0.3 && bar !== 3) rh = rh.replace(/1(?=[01]*$)/g, (c, i) => (i > 0 && r() < 0.4 ? '0' : c));
      const pcs = prog[bar].map((c) => ((c % 12) + 12) % 12);
      for (let s = 0; s < 8; s++) {
        if (rh[s] !== '1') continue;
        const last = bar === 3 && rh.indexOf('1', s + 1) < 0;
        if (s % 4 === 0 || last) {   // strong beat: nearest chord tone (phrase end: the root)
          const want = last ? [0] : pcs;
          let best = idx, bd = 99;
          notes.forEach((m, i) => { const pc = ((m - def.root) % 12 + 12) % 12; const d = Math.abs(i - idx) + (r() < 0.3 ? r() * 2 : 0); if (want.includes(pc) && d < bd) { bd = d; best = i; } });
          idx = best;
        } else {
          const step = (r() < 0.7 ? 1 : 2) * (r() < 0.5 + (idx < notes.length / 2 ? 0.15 : -0.15) ? 1 : -1);
          idx = Math.max(0, Math.min(notes.length - 1, idx + step));
        }
        const nxt = rh.indexOf('1', s + 1);
        out.push({ bar, step: s, midi: notes[idx], len: Math.min(4, (nxt < 0 ? 8 : nxt) - s) });
      }
    }
    return out;
  }
  // instruments: (a, midi, dur, vel)
  const INST = {
    kalimba: (a, m, d, v) => { fm(a, { f: mtof(m), ratio: 5.4, index: 1.1, idur: 0.04, dur: 0.9, gain: 0.085 * v }); tone(a, { f: mtof(m), dur: 0.6, gain: 0.03 * v }); },
    marimba: (a, m, d, v) => { fm(a, { f: mtof(m), ratio: 4, index: 1.6, idur: 0.03, dur: Math.min(0.5, d + 0.15), gain: 0.1 * v }); },
    pluck: (a, m, d, v) => { tone(a, { type: 'square', f: mtof(m), dur: Math.min(0.35, d), gain: 0.05 * v, lp: 2600, lp1: 500, q: 2 }); },
  };
  const DRUM = {
    kick: (a, g = 1) => { tone(a, { f: 150, f1: 45, glide: 0.12, dur: 0.2, gain: 0.32 * g }); noise(a, { filter: 'lowpass', f: 2000, dur: 0.01, gain: 0.08 * g }); },
    snare: (a, g = 1) => { noise(a, { filter: 'bandpass', f: 1900, q: 0.8, dur: 0.12, gain: 0.11 * g }); tone(a, { type: 'triangle', f: 190, dur: 0.06, gain: 0.08 * g }); },
    hat: (a, g = 1) => noise(a, { filter: 'highpass', f: 7500, dur: 0.03, gain: 0.04 * g }),
    shaker: (a, g = 1) => noise(a, { filter: 'bandpass', f: 6200, q: 0.8, dur: 0.06, gain: 0.035 * g, atk: 0.015 }),
    wood: (a, g = 1) => fm(a, { f: 1150, ratio: 1.5, index: 1, idur: 0.02, dur: 0.07, gain: 0.07 * g }),
    tom: (a, g = 1, f = 180) => tone(a, { f, f1: f * 0.6, dur: 0.22, gain: 0.2 * g }),
    bird: (a) => { const f = 2400 + Math.random() * 900; [0, 0.09].forEach((d) => tone(a, { f, f1: f * 1.35, dur: 0.06, glide: 0.05, gain: 0.025, at: d })); },
  };

  /** A running (or offline) track player. pump(untilT) schedules every eighth that starts before untilT. */
  function makePlayer(ac, out, name, t0) {
    const def = TRACKS[name];
    const gain = ac.createGain(); gain.gain.value = 1; gain.connect(out);
    // shared dotted-eighth echo on the lead
    const dly = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(), dlp = filt(ac, 'lowpass', 2500);
    const e8 = 30 / def.bpm;
    dly.delayTime.value = e8 * 1.5; fb.gain.value = 0.28; wet.gain.value = 0.22;
    dly.connect(dlp).connect(fb).connect(dly); dlp.connect(wet).connect(gain);
    const leadBus = ac.createGain(); leadBus.connect(gain); leadBus.connect(dly);
    const theme = phrase(def, def.seed, def.prog);
    const P = { name, def, gain, step: 0, nextT: t0, cycle: 0, cache: {} };
    const section = (bar16) => {   // returns [notes, prog] for the 4-bar block
      const blk = Math.floor(bar16 / 4), c = P.cycle;
      if (blk === 2) return [P.cache['b' + c] ||= phrase(def, def.seed * 31 + 100 + (c % 3), def.bprog), def.bprog];
      if (blk === 1) return [P.cache['a' + c] ||= theme.filter((n) => n.bar < 2).concat(phrase(def, def.seed * 17 + c, def.prog).filter((n) => n.bar >= 2)), def.prog];
      return [theme, def.prog];
    };
    P.pump = (untilT, musicOn = true) => {
      while (P.nextT < untilT) {
        const s = P.step % 8, bar16 = Math.floor(P.step / 8) % 16, bar4 = bar16 % 4;
        const t = P.nextT + (s % 2 ? def.swing * e8 : 0);
        if (musicOn) scheduleStep(ac, gain, leadBus, def, P, s, bar16, bar4, t, e8, section);
        P.step++; P.nextT += e8;
        if (P.step % 128 === 0) { P.cycle++; P.cache = {}; }
      }
    };
    P.fadeOut = (sec) => { const now = ac.currentTime; gain.gain.cancelScheduledValues(now); gain.gain.setValueAtTime(gain.gain.value, now); gain.gain.linearRampToValueAtTime(0, now + sec); setTimeout(() => { try { gain.disconnect(); } catch (_) {} }, (sec + 0.5) * 1000); };
    return P;
  }
  function scheduleStep(ac, out, leadBus, def, P, s, bar16, bar4, t, e8, section) {
    const [notes, prog] = section(bar16), chord = prog[bar4], R = def.root;
    const a = A(ac, out, t);
    // pad: whole-bar chord
    if (s === 0 && def.pad) chord.forEach((c, i) => tone(a, { type: 'triangle', f: mtof(R + c), dur: e8 * 8.2, atk: e8 * 2, gain: def.pad * (i ? 0.8 : 1), lp: 1100, detune: i === 1 ? 4 : -3 }));
    // bass
    const b0 = R - 12 + chord[0];
    if (def.bass === 'soft') { if (s === 0) tone(a, { f: mtof(b0), dur: e8 * 3, gain: 0.13, atk: 0.01 }); if (s === 4) tone(a, { f: mtof(b0 + 7), dur: e8 * 2.5, gain: 0.09, atk: 0.01 }); }
    if (def.bass === 'bouncy') { const pat = [0, null, 7, 0, null, 0, 7, 12]; if (pat[s] != null) tone(a, { type: 'triangle', f: mtof(b0 + pat[s]), dur: e8 * 0.9, gain: 0.14, lp: 900 }); }
    if (def.bass === 'drive') tone(a, { type: 'square', f: mtof(b0 + (s % 2 ? 12 : 0)), dur: e8 * 0.8, gain: 0.05, lp: 500 });
    // drums
    const fill = bar4 === 3 && bar16 === 15;
    if (def.drums === 'garden') {
      if (s % 2) DRUM.shaker(a, s === 3 || s === 7 ? 1 : 0.6);
      if (s === 6 && bar4 % 2 === 1) DRUM.wood(a);
      if (s === 0 && bar4 === 0) DRUM.kick(a, 0.35);
      if (def.birds && Math.random() < 0.025) DRUM.bird(A(ac, out, t + Math.random() * e8));
    } else if (def.drums === 'battle') {
      if (fill && s >= 4) DRUM.tom(a, 0.8, [220, 190, 160, 130][s - 4]);
      else { if (s === 0 || s === 4 || (s === 5 && bar4 === 3)) DRUM.kick(a, 0.8); if (s === 2 || s === 6) DRUM.snare(a, 0.8); }
      DRUM.hat(a, s % 2 ? 0.6 : 1);
    } else if (def.drums === 'boss') {
      if (fill && s >= 4) DRUM.tom(a, 1, [200, 170, 140, 110][s - 4]);
      else { if (s % 2 === 0) DRUM.kick(a, s === 0 ? 1 : 0.75); if (s === 2 || s === 6) DRUM.snare(a, 0.9); }
      DRUM.hat(a, s % 2 ? 1 : 0.5);
      if (s === 0 && bar4 === 0) tone(a, { f: 55, dur: e8 * 6, gain: 0.12, atk: 0.05 });
    }
    // lead
    for (const n of notes) if (n.bar === bar4 && n.step === s) INST[def.lead](A(ac, leadBus, t), n.midi, n.len * e8, s % 4 === 0 ? 1 : 0.8);
  }

  const music = {
    want: null, cur: null, pending: 0,
    play(name, { delay = 0 } = {}) {
      clearTimeout(this.pending);
      if (delay > 0) { this.pending = setTimeout(() => this.play(name), delay * 1000); return; }
      this.want = name && TRACKS[name] ? name : null;
      if (!ctx) return;
      if (this.cur && this.cur.name === this.want) return;
      if (this.cur) { this.cur.fadeOut(0.9); this.cur = null; }
      if (this.want) {
        const p = makePlayer(ctx, musicBus, this.want, ctx.currentTime + 0.12);
        p.gain.gain.setValueAtTime(0, ctx.currentTime); p.gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2);
        this.cur = p;
      }
    },
    stop(fade = 0.6) { clearTimeout(this.pending); this.want = null; if (this.cur) { this.cur.fadeOut(fade); this.cur = null; } },
    tracks: () => Object.keys(TRACKS),
    /** Offline: schedule `bars` bars of a track on ac starting at t. Returns the length in seconds. */
    render(ac, out, name, bars, t = 0) { const p = makePlayer(ac, out, name, t); const len = bars * 8 * 30 / TRACKS[name].bpm; p.pump(t + len); return len; },
  };

  // ---------------------------------------------------------------- nearby sounds (positional ambience)
  // Spec: /mnt/project-files/assets/particles.json "nearbySounds" (art thread): emitters, sound ids, radius, max volume.
  // Every source is a real garden noise (buzz, chirp, drip, creak, rustle, squelch, scrape): no chimes, shimmer or pads.
  // Use nearby.update(listener, emitters) every frame; it applies the spec rules (volume curve, one voice per sound id,
  // max 4 positional voices, 0.3 s fades). Settings: nearbySounds (bool, default on), gardenCritters (bool, default on),
  // and the SFX volume scales them. Sources only exist while audible, so they cost nothing when silent.
  const NEARBY_BASE = 1.5, NEARBY_MAX_VOICES = 4;
  // per-sound loudness trim so every id at its spec maxVolume sits at a similar level (measured with tools/render.mjs)
  const NEARBY_TRIM = {bee_buzz: 1.8, bird_chirp: 2.0, water_trickle: 8.2, drip: 2.3, soil_squish: 3.2, glass_tick: 5.5, wood_creak: 4.5, leaf_rustle: 10.0, soil_crackle: 5.7, wind_soft: 4.4, stream_babble: 6.0, dirt_rumble: 2.1, cool_hiss: 2.8, spore_soft: 7.5, jaw_creak: 2.6, petal_rustle: 9.6, crawl_patter: 8.6, shell_patter: 5.5, wing_buzz: 3.2, slime_squelch: 4.3, dig_scrape: 6.0};
  const CRITTERS = ['bee_buzz', 'bird_chirp'];   // + the bird_splash one-shot: animals the game spawns (settings.gardenCritters)
  // scheduled source: optional continuous bed + random one-shot events every [min, max] seconds
  function scheduled(events, min, max, bed) {
    return (ac, out) => {
      const g = ac.createGain(); g.gain.value = 0; g.connect(out);
      const stopBed = bed ? bed(ac, g) : null;
      let next = ac.currentTime + 0.05 + Math.random() * Math.min(min, 1);
      return {
        gain: g,
        pump(t) { while (events.length && next < t) { events[Math.floor(Math.random() * events.length)](A(ac, g, next, 0.92 + Math.random() * 0.16)); next += min + Math.random() * (max - min); } },
        stop() { stopBed?.(); setTimeout(() => { try { g.disconnect(); } catch (_) {} }, 2500); },
      };
    };
  }
  // looping filtered noise bed (wind, hiss, rumble); returns a stop function
  function noiseBed(ac, out, type, f, q, gain, wobble, wobbleDepth = 0.6) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf(ac); s.loop = true;
    const fl = filt(ac, type, f, q), g = ac.createGain(); g.gain.value = gain;
    const nodes = [s];
    if (wobble) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = wobble; lg.gain.value = gain * wobbleDepth; l.connect(lg).connect(g.gain); nodes.push(l); }
    s.connect(fl).connect(g).connect(out); nodes.forEach((n) => n.start());
    return () => nodes.forEach((n) => { try { n.stop(); } catch (_) {} });
  }
  const both = (...beds) => (ac, out) => { const st = beds.map((b) => b(ac, out)); return () => st.forEach((f) => f()); };
  const chirp = (a, f, n = 3, gap = 0.1, g = 0.13) => { for (let i = 0; i < n; i++) tone(a, { f, f1: f * 1.3, dur: 0.06, glide: 0.05, gain: g, at: i * gap }); return n * gap; };
  const creak = (a, g = 0.06, f = 140) => tone(a, { type: 'sawtooth', f: f + Math.random() * 60, f1: f * 0.8, dur: 0.4, gain: g, lp: 900, atk: 0.1, vib: [23, 6] });
  const bubble = (a, g = 0.05, lo = 600, hi = 1400) => { const f = lo + Math.random() * (hi - lo); return tone(a, { f, f1: f * 1.9, dur: 0.05, glide: 0.04, gain: g }); };
  const plink = (a, g = 0.1) => { const f = 900 + Math.random() * 500; tone(a, { f, f1: f * 1.8, dur: 0.06, glide: 0.04, gain: g }); return noise(a, { filter: 'bandpass', f: f * 2, q: 3, dur: 0.03, gain: g * 0.5, at: 0.01 }); };
  const leafRustle = (a, g = 0.05, f = 3000) => { [0, 0.05, 0.11].forEach((d) => noise(a, { filter: 'bandpass', f: f + Math.random() * 1500, q: 1.2, dur: 0.07, gain: g, atk: 0.01, at: d })); return 0.2; };
  const pTick = (a, f, g, q = 4, dur = 0.015) => noise(a, { filter: 'bandpass', f, q, dur, gain: g });
  const squelch = (a, g = 0.2) => { noise(a, { filter: 'lowpass', f: 700, f1: 220, q: 3, dur: 0.16, gain: g }); return bubble(a, g * 0.25, 250, 500); };
  const breeze = (ac, out) => noiseBed(ac, out, 'bandpass', 2600, 0.6, 0.012, 0.13);
  const STREAM = (dense, g) => scheduled([(a) => bubble(a, g), (a) => bubble(a, g * 0.7, 900, 2000)], dense, dense * 3,
    (ac, out) => noiseBed(ac, out, 'bandpass', 1400, 0.8, 0.012, 0.7, 0.5));
  // Bee fly-by, LOCKED by Aaron (Dec 15): cartoon, lower, muffled like a bee a little way off; random pitch only downward;
  // no wobble. Same sound for the hive loop and for hovering a single flying bee.
  const BEE = { f: [145, 158], type: 'triangle', saw: 0.2, lp: 650, vib: [5, 0.006], bend: [0.98, 1.02, 0.96], dur: [0.25, 0.45] };   // short and quick (Aaron: long passes felt spooky)
  function beePass(a) {
    const B = BEE, ac = a.ac, t = a.t;
    const dur = B.dur[0] + Math.random() * (B.dur[1] - B.dur[0]);
    // random pitch per bee (Aaron likes the variety) but only downward from the top of the range, so none get shrill
    const f0 = (B.f[0] + Math.random() * (B.f[1] - B.f[0])) * (0.84 + Math.random() * 0.16);
    const lp = filt(ac, 'lowpass', B.lp, 0.8), g = ac.createGain(), G = g.gain, pk = 0.06 * a.v;
    G.value = 0; G.setValueAtTime(0, t);
    G.linearRampToValueAtTime(pk, t + dur * 0.35); G.linearRampToValueAtTime(pk * 0.8, t + dur * 0.65); G.linearRampToValueAtTime(0, t + dur);
    lp.connect(g).connect(a.out);
    [[B.type, 1 - B.saw], ['sawtooth', B.saw]].forEach(([type, v]) => {
      const o = ac.createOscillator(), og = ac.createGain(); o.type = type; og.gain.value = v;
      o.frequency.setValueAtTime(f0 * B.bend[0], t);
      o.frequency.linearRampToValueAtTime(f0 * B.bend[1], t + dur * 0.4);
      o.frequency.linearRampToValueAtTime(f0 * B.bend[2], t + dur);
      vibrato(ac, o.frequency, t, dur, B.vib[0], f0 * B.vib[1]);   // barely-there flutter (Aaron: no audible wobble)
      o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.05);
    });
    return dur;
  }
  const miniNom = (a) => { noise(a, { filter: 'bandpass', f: 1500, q: 1, dur: 0.03, gain: 0.1 }); return tone(a, { type: 'triangle', f: 260, f1: 150, dur: 0.07, gain: 0.1, at: 0.01 }) + 0.01; };
  const NEARBY = {
    // single bees flying past the hive now and then: a short "bzzzz" that swells in and out with a small
    // pitch bend as it passes (like a real fly-by), never a constant drone
    bee_buzz: scheduled([(a) => beePass(a)], 0.5, 1.5),
    bird_chirp: scheduled([
      (a) => chirp(a, 2600 + Math.random() * 600),
      (a) => { tone(a, { f: 3200, f1: 2200, dur: 0.16, gain: 0.14 }); return tone(a, { f: 2400, f1: 3400, dur: 0.12, gain: 0.12, at: 0.2 }); },
      (a) => { for (let i = 0; i < 6; i++) tone(a, { f: 4000 - i * 150, f1: 3000 - i * 150, dur: 0.035, gain: 0.1, at: i * 0.05 }); return 0.3; },
      (a) => tone(a, { f: 1900, f1: 2300, dur: 0.12, gain: 0.13, vib: [30, 120] }),
    ], 2, 5),
    water_trickle: STREAM(0.12, 0.05),
    drip: scheduled([(a) => plink(a, 0.12)], 0.6, 1.4),
    soil_squish: scheduled([(a) => squelch(a, 0.25)], 4, 8),
    glass_tick: scheduled([(a) => pTick(a, 3200 + Math.random() * 1500, 0.25, 8, 0.012), (a) => { pTick(a, 2800, 0.18, 8, 0.012); return pTick(at(a, 0.09), 3400, 0.15, 8, 0.012); }], 2.5, 6),
    wood_creak: scheduled([(a) => { creak(a, 0.06); return leafRustle(at(a, 0.3), 0.03, 2000) + 0.3; }], 5, 9),
    leaf_rustle: scheduled([(a) => leafRustle(a, 0.045), (a) => noise(a, { filter: 'bandpass', f: 2200, q: 0.8, dur: 0.45, gain: 0.035, atk: 0.15 })], 0.8, 2.5, breeze),
    soil_crackle: scheduled([(a) => pTick(a, 1500 + Math.random() * 2500, 0.12, 3, 0.008)], 0.15, 0.7),
    wind_soft: scheduled([(a) => chirp({ ...a, v: a.v * 0.35 }, 2400 + Math.random() * 800, 2, 0.12)], 4, 10,
      both((ac, out) => noiseBed(ac, out, 'lowpass', 500, 0.5, 0.05, 0.07, 0.7), (ac, out) => noiseBed(ac, out, 'bandpass', 1800, 0.5, 0.01, 0.11))),
    stream_babble: STREAM(0.04, 0.045),
    dirt_rumble: scheduled([(a) => pTick(a, 300 + Math.random() * 200, 0.2, 1.5, 0.05)], 0.2, 0.6,
      both((ac, out) => noiseBed(ac, out, 'lowpass', 140, 0.8, 0.25, 7, 0.4), (ac, out) => noiseBed(ac, out, 'lowpass', 400, 0.8, 0.04, 3))),
    cool_hiss: scheduled([], 99, 99, (ac, out) => noiseBed(ac, out, 'bandpass', 4200, 0.7, 0.04, 0.6, 0.5)),
    spore_soft: scheduled([(a) => noise(a, { filter: 'lowpass', f: 700, f1: 300, dur: 0.12, gain: 0.14, atk: 0.02 })], 1.5, 4),
    // Snapjaw idling: a tiny, soft cartoon "nom" (a mini version of its bite), sometimes "nom-nom". Soft and short like
    // the other plants' idle sounds (petal_rustle, spore_soft)
    jaw_creak: scheduled([
      (a) => miniNom(a),
      (a) => { miniNom(a); return miniNom(at(a, 0.16)) + 0.16; },
    ], 1.8, 4),
    petal_rustle: scheduled([(a) => leafRustle(a, 0.04, 3800)], 0.4, 1.1),
    crawl_patter: scheduled([(a) => pTick(a, 3500 + Math.random() * 2500, 0.08, 5, 0.006)], 0.03, 0.09),
    shell_patter: scheduled([(a) => pTick(a, 1600 + Math.random() * 900, 0.14, 4, 0.01)], 0.06, 0.14),
    wing_buzz: scheduled([], 99, 99, (ac, out) => noiseBed(ac, out, 'bandpass', 2600, 1.5, 0.05, 27, 0.9)),
    slime_squelch: scheduled([(a) => squelch(a, 0.16)], 0.5, 1.2),
    dig_scrape: scheduled([(a) => noise(a, { filter: 'bandpass', f: 900 + Math.random() * 600, q: 1.2, dur: 0.18, gain: 0.12, atk: 0.04, trem: [40, 0.7] })], 0.3, 0.7,
      (ac, out) => noiseBed(ac, out, 'lowpass', 160, 0.8, 0.08, 5, 0.5)),
  };
  const nearby = {
    want: {}, live: {},
    /** Set one sound id's volume 0..1 directly (spec maxVolume units). 0 fades it out and frees it. */
    set(id, vol) { if (NEARBY[id]) this.want[id] = Math.max(0, Math.min(1, +vol || 0)); },
    stopAll() { for (const k in this.want) this.want[k] = 0; },
    /**
     * Apply the spec every frame. listener {x, y} (cursor / last touch, same units as emitters) or null (no listener:
     * positional sounds fade out). emitters: [{ sound, x, y, radiusPx, maxVolume, positional?: false, active?: false }].
     * volume = maxVolume × (1 − d/radius)², one voice per sound id (closest wins), max 4 positional voices.
     */
    update(listener, emitters) {
      const best = {}, flat = {};
      for (const e of emitters || []) {
        if (e.active === false || !NEARBY[e.sound]) continue;
        if (e.positional === false) { flat[e.sound] = Math.max(flat[e.sound] || 0, e.maxVolume); continue; }
        if (!listener) continue;
        const d = Math.hypot(listener.x - e.x, listener.y - e.y);
        if (d >= e.radiusPx) continue;
        const v = e.maxVolume * (1 - d / e.radiusPx) ** 2;
        if (v > (best[e.sound] || 0)) best[e.sound] = v;
      }
      const keep = Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, NEARBY_MAX_VOICES);
      for (const k in this.want) this.want[k] = 0;
      for (const [k, v] of keep) this.want[k] = v;
      for (const k in flat) this.want[k] = Math.max(this.want[k] || 0, flat[k]);
    },
    ids: () => Object.keys(NEARBY),
    CRITTERS,
    /** Offline: render one sound id at a fixed volume for `secs` seconds. */
    render(ac, out, id, secs, vol = 0.3, t = 0) { const src = NEARBY[id](ac, out); src.gain.gain.setValueAtTime(vol * NEARBY_BASE * (NEARBY_TRIM[id] || 1), t); src.pump?.(t + secs); return secs; },
  };
  function nearbyTick() {
    const S_ = PIT.state?.settings || {}, on = S_.nearbySounds !== false, critters = S_.gardenCritters !== false;
    const master = on ? level('sfx', 0.7) * NEARBY_BASE : 0, now = ctx.currentTime;
    for (const id of Object.keys(NEARBY)) {
      const target = (!critters && CRITTERS.includes(id)) ? 0 : (nearby.want[id] || 0) * master * (NEARBY_TRIM[id] || 1);
      if (target > 0.0005 && !nearby.live[id]) nearby.live[id] = { s: NEARBY[id](ctx, ambBus), idle: 0 };
      const L = nearby.live[id]; if (!L) continue;
      L.s.gain.gain.setTargetAtTime(target, now, 0.1);   // ≈0.3 s fade
      L.s.pump?.(now + 0.2);
      L.idle = target > 0.0005 ? 0 : L.idle + 0.05;
      if (L.idle > 1.5) { L.s.stop(); delete nearby.live[id]; }
    }
  }

  function duck(to, sec) {
    if (!duckBus) return;
    const g = duckBus.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setTargetAtTime(to, now, 0.05); g.setTargetAtTime(1, now + sec, 0.4);
  }
  function tick() {   // every 50 ms while unlocked: volumes + music scheduling
    if (!ctx || ctx.state !== 'running') return;
    const mv = level('music', 0.4) * MUSIC_BASE;
    musicBus.gain.setTargetAtTime(mv, ctx.currentTime, 0.1);
    if (music.cur) music.cur.pump(ctx.currentTime + 0.2, mv > 0.0001);
    nearbyTick();
  }

  return {
    RECIPES: S, TRACKS, music, nearby, render, _prim: { tone, noise, fm, A },
    list: () => Object.keys(S).filter((k) => k !== 'impact'),
    get ctx() { return ctx; },
    unlock() {
      if (!AC) return;
      if (ctx) { if (ctx.state === 'suspended' && !(W.document && W.document.hidden)) ctx.resume().catch(() => {}); return; }
      try {
        ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
        const master = ctx.createGain(); master.gain.value = 1.3;
        comp.connect(master).connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_BASE; sfxBus.connect(comp);
        duckBus = ctx.createGain(); duckBus.connect(comp);
        musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(duckBus);
        ambBus = ctx.createGain(); ambBus.connect(comp);
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        try { const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start(0); } catch (_) {}
        watchId = setInterval(tick, 50);
        // lifecycle (here, not in bind(), so hosts that map events themselves still get it):
        // suspend while hidden; any later gesture resumes (iOS/Safari can re-suspend the context)
        if (W.document) W.document.addEventListener('visibilitychange', () => { if (W.document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); });
        W.addEventListener('pointerdown', () => this.unlock());
        W.addEventListener('keydown', () => this.unlock());
        if (music.want) { const w = music.want; music.want = null; music.play(w); }
      } catch (e) { ctx = null; console.warn('[sfx] audio unavailable', e); }
    },
    play(name, opts = {}) {
      if (!ctx || ctx.state !== 'running') return;
      const [key, r] = resolve(name); if (!r) return;
      if ((key === 'bird_splash' || key === 'bee') && PIT.state?.settings?.gardenCritters === false) return;
      const vol = level('sfx', 0.7); if (vol <= 0) return;
      const now = ctx.currentTime;
      if (last[name] != null && now - last[name] < (r.gap ?? 0.02)) return;
      voices = voices.filter((e) => e > now);
      if (!r.pri && voices.length >= MAX_VOICES) return;
      last[name] = now;
      const len = render(ctx, sfxBus, name, now + 0.005, opts, vol);
      voices.push(now + len);
      if (r.duck != null) duck(r.duck, len);
      return key;
    },
    /** Wire game events to sounds once at boot. Safe to call before unlock(). */
    bind() {
      const E = PIT.events, on = (ev, fn) => E.on(ev, (e) => { try { fn(e || {}); } catch (err) { console.error('[sfx]', ev, err); } });
      let lastHeartId = 0;
      on('td:shoot', (e) => this.play('shoot_' + (e.tower?.id || ''), { tier: e.tower?.tier }));
      on('td:impact', (e) => this.play('impact_' + (e.kind || '')));
      on('td:hit', (e) => this.play(e.enemy?.def?.armor > 0 && !e.enemy?.st?.armorBreak ? 'hit_armor' : 'hit'));
      on('td:kill', (e) => this.play('kill_' + (e.enemy?.def?.id || '')));
      on('td:leak', () => { if (PIT.match?.hearts > 0) this.play('leak'); });
      // match:lastHeart {on}: warning chime now, then again every LAST_HEART_REPEAT s (a bit softer) until off
      on('match:lastHeart', (e) => {
        clearInterval(lastHeartId); lastHeartId = 0;
        if (!e.on) return;
        this.play('last_heart');
        lastHeartId = setInterval(() => this.play('last_heart', { gain: 0.6 }), LAST_HEART_REPEAT * 1000);
      });
      on('match:heartRestored', () => this.play('heart_restored'));
      on('milestone', () => this.play('unlock'));
      on('garden:build', () => this.play('barrel'));
      on('research:track', () => this.play('level_up'));
      on('td:place', () => this.play('place'));
      on('td:sell', () => this.play('sell'));
      on('td:upgrade', (e) => this.play('upgrade', { tier: e.tower?.tier }));
      on('td:spawn', (e) => { if (e.enemy?.isBoss) { this.play('boss_arrive'); if (music.want === 'battle') music.play('boss'); } });
      on('td:burrow', (e) => this.play(e.down ? 'burrow' : 'unburrow'));
      on('ui:deny', () => this.play('deny'));
      on('match:wave', () => { this.play('wave_start'); if (music.want === 'boss' && !PIT.match?.enemies?.some((x) => x.alive && x.isBoss)) music.play('battle'); });
      on('match:waveCleared', () => { this.play('wave_clear'); if (music.want === 'boss') music.play('battle'); });
      on('match:end', (e) => { clearInterval(lastHeartId); lastHeartId = 0; music.stop(0.3); this.play(e.won ? 'win' : 'lose'); });
      on('garden:planted', () => this.play('plant'));
      on('garden:mature', () => this.play('mature'));
      on('garden:rush', () => this.play('water'));
      on('unlock:tower', () => this.play('unlock'));
      on('screen', (e) => {
        const n = e.name;
        if (n === 'match') music.play('battle');
        else if (n === 'results') music.play('garden', { delay: 3 });
        else if (n === 'title' || n === 'garden' || n === 'mapselect') music.play('garden');
        nearby.stopAll();   // each screen feeds its own emitters via nearby.update()
        // settings and unknown screens keep whatever is playing
      });
    },
  };
})();
