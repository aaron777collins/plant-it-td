// Particle system: interprets the art thread's particles.json (effects + towerAttacks). Particles are generated in code,
// never baked into sprites (Aaron). Cosmetic only: may use Math.random, never feeds back into the sim.
// Reference interpreter (complete, port it): plant-it-td/src/fx/particles.js. Attack behaviour: plant-it-td/docs/ATTACKS.md.
//
// Design:
//  - Fixed-size pools (struct of arrays or reused objects): no allocation per particle per frame.
//  - Two layers: 'world' (drawn inside the camera transform) and 'screen' (UI-anchored, e.g. Rain Barrel drips).
//  - bindParticles() maps typed events to effects via towerAttacks (onFire, onHit, pulse, cloud, telegraph, ...).
//  - Honours settings.reducedMotion (halve counts, no shake) and settings.screenShake.
import { todo } from '../core/assert.js';
/** @import { ParticleData } from '../types/content.js' */
/** @import { EventBus } from '../core/events.js' */
/** @import { Vec } from '../types/world.js' */

/**
 * @typedef {object} ParticleSystem
 * @property {(effectId: string, pos: Vec, opts?: {layer?: 'world' | 'screen', scale?: number, angle?: number}) => void} emit
 * @property {(dt: number) => void} update
 * @property {(ctx: CanvasRenderingContext2D, layer: 'world' | 'screen') => void} draw
 * @property {() => {x: number, y: number}} shakeOffset
 * @property {() => void} clear
 */

/**
 * TODO(fx): port spawnSpec/extrasSpec/drawSpec, rings, sprite flashes, text, shake, timed emitters, shapes
 *   (circle, square, star, streak, seed), aliases (sparkle -> plant_grown_dew).
 * @param {ParticleData} spec @param {{maxParticles?: number, reducedMotion?: () => boolean}} [opts]
 * @returns {ParticleSystem}
 */
export function createParticles(spec, opts = {}) {
  return todo('fx/particles.createParticles');
}

/**
 * TODO(fx): event wiring (td:shoot -> onFire + telegraph, td:impact -> onHit + hotspot, td:cloud -> cloud,
 *   match:heartRestored -> "+♥" text, td:kill -> splat). Returns unbind.
 * @param {EventBus} events @param {ParticleSystem} fx @param {ParticleData} spec
 * @returns {() => void}
 */
export function bindParticles(events, fx, spec) {
  return todo('fx/particles.bindParticles');
}
