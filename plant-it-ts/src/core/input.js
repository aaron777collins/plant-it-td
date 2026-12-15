// Pointer/keyboard input -> high-level intents. The only module that listens to raw DOM input on the canvas.
// Gesture rules (Aaron: "I can't middle mouse click or move around the level"), proven in the prototype's src/core/input.js:
//   - tap      press + release without moving > 8 px and without panning -> intent 'tap' (place / select)
//   - pan      middle or right drag; one-finger drag past 8 px on touch; two-finger drag; trackpad sideways swipe
//   - zoom     wheel at cursor (ctrl+wheel = trackpad pinch), two-finger pinch, + / - keys; 0 resets
//   - keys     1..6 pick a tower, Space start/send wave, Esc cancel/close, arrows pan, P pause, F speed
//   - after a pinch, the remaining finger becomes a pan (never a tap)
// Context menu is suppressed on the canvas (right drag pans).
import { todo } from './assert.js';

/**
 * @typedef {{type: 'tap', sx: number, sy: number}
 *   | {type: 'hover', sx: number, sy: number}
 *   | {type: 'pan', dx: number, dy: number}
 *   | {type: 'zoom', factor: number, sx: number, sy: number}
 *   | {type: 'key', code: string}} Intent
 */

/**
 * TODO(input): implement the gesture recogniser as a small state machine over pointer events (keep it DOM-light so
 *   it can be unit tested with synthetic events); port thresholds from the prototype.
 * @param {HTMLElement} target
 * @param {(intent: Intent) => void} onIntent
 * @returns {() => void}  detach
 */
export function attachInput(target, onIntent) {
  return todo('core/input.attachInput');
}
