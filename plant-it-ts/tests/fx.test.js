// fx/particles against the REAL particles.json: bursts, cap, calm mode, emitters, clocks, shake, tickMatch
// (status breaths/sheds, shrapnel, projectile trails) and event wiring. Math.random is stubbed where exact
// counts matter; draw calls are counted with a mock ctx (fill/stroke/fillRect/fillText/drawImage = 1 particle).
import { describe, it, expect, vi, afterEach } from 'vitest';
import particles from '../vendor/particles.json';
import { createParticles, bindParticles } from '../src/fx/particles.js';
import { createEventBus } from '../src/core/events.js';

/** Mock 2d context counting the calls that mark one drawn particle. */
/** @returns {any} */
function fakeCtx() {
  const g = {
    calls: 0, globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', lineCap: '',
    save() {}, restore() {}, translate() {}, rotate() {}, beginPath() {}, closePath() {}, arc() {}, ellipse() {},
    moveTo() {}, lineTo() {}, quadraticCurveTo() {}, setTransform() {}, clearRect() {}, strokeText() {},
    fill() { g.calls++; }, stroke() { g.calls++; }, fillRect() { g.calls++; }, fillText() { g.calls++; },
    drawImage() { g.calls++; },
  };
  return g;
}

describe('fx/particles bursts', () => {
  afterEach(() => vi.restoreAllMocks());

  it('emits a data-driven burst and draws one call per particle', () => {
    const fx = createParticles(particles);
    fx.emit('build', { x: 2, y: 3 });
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(10);   // build: count 10, circles
  });

  it('caps live particles per layer', () => {
    const fx = createParticles(particles, { maxParticles: 4 });
    fx.emit('build', { x: 0, y: 0 });
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(4);
  });

  it('calm mode cuts bursts to ceil(count/3)', () => {
    const fx = createParticles(particles, { reducedMotion: () => true });
    fx.emit('build', { x: 0, y: 0 });
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(4);
  });

  it('screens layer uses CSS px units', () => {
    const fx = createParticles(particles);
    fx.emit('build', { x: 10, y: 10 }, { layer: 'screen' });
    const g = fakeCtx();
    fx.draw(g, 'screen');
    expect(g.calls).toBe(10);
  });

  it('warns (not throws) on unknown effect ids', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fx = createParticles(particles);
    fx.emit('no_such_effect', { x: 0, y: 0 });
    expect(warn).toHaveBeenCalled();
  });

  it('recycles pooled particles across lifetimes', () => {
    const fx = createParticles(particles, { maxParticles: 6 });
    for (let i = 0; i < 6; i++) fx.emit('build', { x: i, y: 0 });
    fx.update(2);   // everything is dead and back in the pool
    fx.emit('build', { x: 0, y: 0 });
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(6);
  });
});

describe('fx/particles emitters', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ambient emitters spawn while positioned and stop when detached', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const fx = createParticles(particles);
    fx.attach('a', 'frost_ambient', () => ({ x: 1, y: 1 }));   // rate 2/s
    fx.update(1);
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBeGreaterThan(0);
    fx.detach('a');
    fx.update(10);   // lifetimes run out; nothing respawns
    const g2 = fakeCtx();
    fx.draw(g2, 'world');
    expect(g2.calls).toBe(0);
  });

  it('drops an emitter once its position goes null', () => {
    const fx = createParticles(particles);
    /** @type {{x: number, y: number} | null} */
    let pos = { x: 1, y: 1 };
    fx.attach('g', 'frost_ambient', () => pos);
    pos = null;
    fx.update(0.1);
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(0);
  });

  it('detaches a whole prefix (tower: / dur: / ui:) at once', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const fx = createParticles(particles);
    fx.attach('tower:1', 'frost_ambient', () => ({ x: 1, y: 1 }));
    fx.attach('tower:2', 'frost_ambient', () => ({ x: 2, y: 2 }));
    fx.detachPrefix('tower:');
    fx.update(10);
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(0);
  });

  it('timed emitters expire via until', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const fx = createParticles(particles);
    fx.emit('frost_ambient', { x: 0, y: 0 }, { duration: 0.2 });
    fx.update(0.1);
    const mid = fakeCtx();
    fx.draw(mid, 'world');
    expect(mid.calls).toBeGreaterThan(0);
    fx.update(2);
    const end = fakeCtx();
    fx.draw(end, 'world');
    expect(end.calls).toBe(0);
  });
});

describe('fx/particles clocks & shake', () => {
  afterEach(() => vi.restoreAllMocks());

  it('marks hit flashes and anim clocks; update decays, reset clears', () => {
    const fx = createParticles(particles);
    fx.markHit(7, 0.5);
    fx.markShoot(3);
    expect(fx.flashing(7)).toBe(true);
    expect(fx.animT(3)).toBe(1);
    fx.update(0.6);   // flash window (0.5 s) passed; anim 1 - 0.6*4 gone
    expect(fx.flashing(7)).toBe(false);
    expect(fx.animT(3)).toBe(0);
    fx.markShoot(3);
    fx.reset();
    expect(fx.animT(3)).toBe(0);
  });

  it('shake offsets respect reducedMotion and the screenShake setting', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const fx = createParticles(particles);
    fx.emit('pest_reach_end', { x: 0, y: 0 });   // shake 4
    expect(fx.shakeOffset()).toEqual({ x: -4, y: -4 });   // (0*2-1)*4
    const calm = createParticles(particles, { reducedMotion: () => true });
    calm.emit('pest_reach_end', { x: 0, y: 0 });
    expect(calm.shakeOffset()).toEqual({ x: 0, y: 0 });
    const off = createParticles(particles, { screenShake: () => false });
    off.emit('pest_reach_end', { x: 0, y: 0 });
    expect(off.shakeOffset()).toEqual({ x: 0, y: 0 });
  });

  it('sprite particles draw through the sprite cache and skip when it has none', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const withSprites = createParticles(particles, { sprites: /** @type {any} */ ({ get: () => ({}) }) });
    withSprites.emit('pest_death', { x: 1, y: 1 });   // sprite fx_splat + dropCurrency icon_sunlight
    const g = fakeCtx();
    withSprites.draw(g, 'world');
    expect(g.calls).toBeGreaterThan(0);
    const without = createParticles(particles);
    without.emit('pest_death', { x: 1, y: 1 });
    const g2 = fakeCtx();
    without.draw(g2, 'world');
    // circles still draw (count 8); sprite extras (splat + currency) are skipped without a cache
    expect(g2.calls).toBe(8);
  });
});

describe('fx/particles tickMatch', () => {
  afterEach(() => vi.restoreAllMocks());

  it('emits cold breaths, spore sheds and shrapnel pellets from live match state', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const fx = createParticles(particles);
    /** @type {any} */
    const match = {
      towers: [],
      enemies: [
        { uid: 1, alive: true, pos: { x: 1, y: 1 }, dir: 0, status: [{ type: 'slow', timeLeft: 1 }] },
        { uid: 2, alive: true, pos: { x: 2, y: 1 }, dir: 0, status: [{ type: 'poison', timeLeft: 1 }] },
      ],
      projectiles: [],
      patches: [{ pos: { x: 3, y: 1 }, r: 0.6, timeLeft: 1 }],
    };
    fx.tickMatch(match, 1 / 30);
    const g = fakeCtx();
    fx.draw(g, 'world');
    // chill_breath (2) + spore_shed (1) + seed_shrapnel (2): random 0 passes every probability gate
    expect(g.calls).toBe(5);
  });

  it('ignores dead enemies and slow-free expired statuses', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const fx = createParticles(particles);
    /** @type {any} */
    const match = {
      towers: [],
      enemies: [
        { uid: 1, alive: false, pos: { x: 1, y: 1 }, dir: 0, status: [{ type: 'slow', timeLeft: 1 }] },
        { uid: 2, alive: true, pos: { x: 2, y: 1 }, dir: 0, status: [{ type: 'slow', timeLeft: 0 }] },
      ],
      projectiles: [],
      patches: [],
    };
    fx.tickMatch(match, 1 / 30);
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(0);
  });

  it('trails follow projectiles via their shooter tower and stop when it dies', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const fx = createParticles(particles);
    /** @type {any} */
    const tower = { uid: 5, id: 'thornling' };
    /** @type {any} */
    const pr = { uid: 9, towerUid: 5, alive: true, pos: { x: 3, y: 3 } };
    /** @type {any} */
    const match = { towers: [tower], enemies: [], projectiles: [pr], patches: [] };
    fx.tickMatch(match, 1 / 30);
    fx.tickMatch(match, 1 / 30);
    const g = fakeCtx();
    fx.draw(g, 'world');
    // thorn_trail rate 40/s -> acc 40/30 >= 1 each step: one spawn per tick
    expect(g.calls).toBe(2);
    pr.alive = false;
    fx.tickMatch(match, 1 / 30);
    fx.update(5);
    const g2 = fakeCtx();
    fx.draw(g2, 'world');
    expect(g2.calls).toBe(0);
  });
});

describe('fx/particles bindParticles', () => {
  afterEach(() => vi.restoreAllMocks());

  /** @returns {any} minimal tower-shaped object for event payloads */
  function towerFixture() {
    return { uid: 1, id: 'frostmint', pos: { x: 2.5, y: 2.5 }, aim: 0, stats: { range: 2.4, splashRadius: 0, projectile: null } };
  }

  /**
   * @param {number} uid @param {number} [x] @param {number} [y]
   * @returns {any} minimal pest-shaped object for event payloads
   */
  function enemyFixture(uid, x = 1, y = 1) {
    return { uid, id: 'aphid', pos: { x, y }, dir: 0, alive: true, status: [] };
  }

  it('shoot animates the tower, hit flashes the pest, place attaches a live ambient', () => {
    const events = createEventBus();
    const fx = createParticles(particles);
    const t = towerFixture();
    const unbind = bindParticles(events, fx, particles, /** @type {any} */ ({ getMatch: () => ({ towers: [t] }) }));
    events.emit('td:shoot', { tower: t, target: enemyFixture(2, 4, 2.5) });
    expect(fx.animT(1)).toBe(1);   // markShoot -> towers layer plays the anim
    events.emit('td:hit', { enemy: enemyFixture(2, 4, 2.5), pos: { x: 4, y: 2.5 }, damage: 5, armored: false });
    expect(fx.flashing(2)).toBe(true);
    events.emit('td:place', { tower: t });
    fx.clear('world');   // drop the shoot/hit particles; assert on the ambient alone
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    fx.update(1);        // frost_ambient rate 2/s -> exactly 2 spawns (acc starts < 1)
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(2);
    unbind();
    events.emit('td:hit', { enemy: enemyFixture(3), pos: { x: 1, y: 1 }, damage: 1, armored: false });
    expect(fx.flashing(3)).toBe(false);
  });

  it('ambient emitters drop when their tower leaves the match', () => {
    const events = createEventBus();
    const fx = createParticles(particles);
    const t = towerFixture();
    /** @type {any[]} */
    let live = [t];
    bindParticles(events, fx, particles, /** @type {any} */ ({ getMatch: () => ({ towers: live }) }));
    events.emit('td:place', { tower: t });
    live = [];   // sold / match over
    fx.update(0.5);
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(0);
  });

  it('match texts use the course; match:start clears the world', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const events = createEventBus();
    const fx = createParticles(particles);
    bindParticles(events, fx, particles, /** @type {any} */ ({ getCourse: () => ({ bed: { tx: 3, ty: 4 }, width: 10 }) }));
    events.emit('match:waveCleared', { index: 0, bonus: 12 });
    events.emit('match:heartRestored', { hearts: 2, amount: 1 });
    const g = fakeCtx();
    fx.draw(g, 'world');
    expect(g.calls).toBe(2);   // two float_texts
    events.emit('match:start', { courseN: 1 });
    const g2 = fakeCtx();
    fx.draw(g2, 'world');
    expect(g2.calls).toBe(0);
  });

  it('never double-emits the spore cloud when the sim spawns it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9);
    const events = createEventBus();
    const withFallback = createParticles(particles);
    const unbind = bindParticles(events, withFallback, particles, /** @type {any} */ ({ towerHasEffect: () => false }));
    events.emit('td:impact', { pos: { x: 1, y: 1 }, splash: 1, kind: 'spore_puffer' });
    withFallback.update(0.5);   // spore_cloud is a rate-12 timed emitter
    const g = fakeCtx();
    withFallback.draw(g, 'world');
    expect(g.calls).toBeGreaterThan(0);
    unbind();
    const noFallback = createParticles(particles);
    bindParticles(events, noFallback, particles, /** @type {any} */ ({ towerHasEffect: () => true }));
    events.emit('td:impact', { pos: { x: 1, y: 1 }, splash: 1, kind: 'spore_puffer' });
    noFallback.update(0.5);
    const g2 = fakeCtx();
    noFallback.draw(g2, 'world');
    expect(g2.calls).toBe(0);
  });
});
