// Pointer/keyboard input -> high-level intents. The only module that listens to raw DOM input on the canvas.
// Gesture rules (Aaron: "I can't middle mouse click or move around the level"), proven in the prototype's src/core/input.js:
//   - tap      press + release without moving > 8 px and without panning -> intent 'tap' (place / select)
//   - pan      middle or right drag; one-finger drag past 8 px on touch; two-finger drag; trackpad sideways swipe
//   - zoom     wheel at cursor (ctrl+wheel = trackpad pinch), two-finger pinch, + / - keys; 0 resets
//   - keys     1..6 pick a tower, Space start/send wave, Esc cancel/close, arrows pan, P pause, F speed
//   - after a pinch, the remaining finger becomes a pan (never a tap)
// Context menu is suppressed on the canvas (right drag pans).

/**
 * @typedef {{type: 'tap', sx: number, sy: number}
 *   | {type: 'hover', sx: number, sy: number}
 *   | {type: 'pan', dx: number, dy: number}
 *   | {type: 'zoom', factor: number, sx: number, sy: number}
 *   | {type: 'key', code: string}} Intent
 */

/** One pointer while it is pressed on the target. sx/sy = where the press started. */
/** @typedef {{x: number, y: number, sx: number, sy: number, button: number, panning: boolean}} TrackedPointer */

// Gesture constants ported from the prototype (plant-it-td/src/core/input.js).
const TAP_SLOP = 8; // px of drift a press may have and still count as a tap
const WHEEL_ZOOM = 0.0015; // zoom exponent per wheel px (plain wheel / trackpad scroll)
const PINCH_ZOOM = 0.01; // ctrl+wheel is how trackpads report pinch: stronger per-px exponent
const KEY_ZOOM_STEP = 1.2; // zoom step for the + / - keys

/** Key codes that surface as {type:'key'} intents; the app layer decides what each one does. */
const KEY_CODES = new Set([
  'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6',
  'Space', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyP', 'KeyF',
]);
const ZOOM_IN_CODES = new Set(['Equal', 'NumpadAdd']); // + (Equal is + without Shift on US layouts)
const ZOOM_OUT_CODES = new Set(['Minus', 'NumpadSubtract']); // -
const ZOOM_RESET_CODES = new Set(['Digit0', 'Numpad0']); // 0 resets the view

/**
 * @param {HTMLElement} target
 * @param {(intent: Intent) => void} onIntent
 * @returns {() => void}  detach
 */
export function attachInput(target, onIntent) {
  /** @type {Map<number, TrackedPointer>} */
  const ptrs = new Map();
  /** Midpoint + finger distance while exactly two pointers are down. */
  /** @type {{mx: number, my: number, d: number} | null} */
  let gesture = null;
  /** Last cursor position in target-local px; anchors keyboard zoom when the mouse has not moved. */
  /** @type {{x: number, y: number} | null} */
  let lastCursor = null;

  /** @param {{clientX: number, clientY: number}} e */
  const local = (e) => {
    const r = target.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** @returns {{mx: number, my: number, d: number} | null} */
  const midGesture = () => {
    const [a, b] = [...ptrs.values()];
    if (!a || !b) return null;
    return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };

  /** @param {PointerEvent} e */
  const onPointerDown = (e) => {
    const l = local(e);
    lastCursor = l;
    ptrs.set(e.pointerId, { x: l.x, y: l.y, sx: l.x, sy: l.y, button: e.button, panning: e.button === 1 || e.button === 2 });
    if (typeof target.setPointerCapture === 'function') target.setPointerCapture(e.pointerId);
    if (ptrs.size === 2) { gesture = midGesture(); return; } // second finger: pinch / two-finger pan, never a tap
    if (e.button === 1 || e.button === 2) e.preventDefault(); // middle/right drag pans only; stops autoscroll + text selection
  };

  /** @param {PointerEvent} e */
  const onPointerMove = (e) => {
    const l = local(e);
    lastCursor = l;
    const p = ptrs.get(e.pointerId);
    if (!p) {
      // No button pressed: hover. Emitting one intent per move is fine; consumers may throttle themselves.
      if (e.buttons === 0) onIntent({ type: 'hover', sx: l.x, sy: l.y });
      return;
    }
    const dx = l.x - p.x;
    const dy = l.y - p.y;
    p.x = l.x;
    p.y = l.y;
    if (gesture && ptrs.size === 2) {
      const g = midGesture();
      if (!g) return;
      if (g.mx !== gesture.mx || g.my !== gesture.my) onIntent({ type: 'pan', dx: g.mx - gesture.mx, dy: g.my - gesture.my });
      if (gesture.d > 0 && g.d !== gesture.d) onIntent({ type: 'zoom', factor: g.d / gesture.d, sx: g.mx, sy: g.my });
      gesture = g;
      return;
    }
    // One-finger touch drag becomes a pan once it passes the tap slop (a mouse left-drag pans nothing).
    if (!p.panning && e.pointerType === 'touch' && Math.hypot(l.x - p.sx, l.y - p.sy) > TAP_SLOP) p.panning = true;
    if (p.panning) onIntent({ type: 'pan', dx, dy });
  };

  /**
   * @param {PointerEvent} e
   * @param {boolean} cancelled
   */
  const endPointer = (e, cancelled) => {
    const p = ptrs.get(e.pointerId);
    ptrs.delete(e.pointerId);
    if (gesture && ptrs.size < 2) {
      gesture = null;
      for (const q of ptrs.values()) q.panning = true; // the finger left after a pinch never taps
    }
    if (cancelled || !p) return;
    const l = local(e);
    const moved = Math.hypot(l.x - p.sx, l.y - p.sy) > TAP_SLOP;
    if (!p.panning && !moved && p.button === 0 && ptrs.size === 0) onIntent({ type: 'tap', sx: l.x, sy: l.y });
  };

  /** @param {WheelEvent} e */
  const onWheel = (e) => {
    e.preventDefault(); // the canvas owns the wheel: zoom/pan, never page scroll
    const l = local(e);
    lastCursor = l;
    if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? PINCH_ZOOM : WHEEL_ZOOM));
      onIntent({ type: 'zoom', factor, sx: l.x, sy: l.y });
    } else {
      onIntent({ type: 'pan', dx: -e.deltaX, dy: 0 }); // trackpad sideways swipe pans (sign ported from the prototype)
    }
  };

  /** Keyboard zoom anchors at the last cursor position, else the target centre. */
  const zoomAnchor = () => {
    if (lastCursor) return lastCursor;
    const r = target.getBoundingClientRect();
    return { x: r.width / 2, y: r.height / 2 };
  };

  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (ZOOM_IN_CODES.has(e.code) || ZOOM_OUT_CODES.has(e.code) || ZOOM_RESET_CODES.has(e.code)) {
      e.preventDefault();
      let factor;
      if (ZOOM_RESET_CODES.has(e.code)) factor = 0; // factor 0 is the reset convention: the camera snaps back to the default view
      else if (ZOOM_IN_CODES.has(e.code)) factor = KEY_ZOOM_STEP;
      else factor = 1 / KEY_ZOOM_STEP;
      const a = zoomAnchor();
      onIntent({ type: 'zoom', factor, sx: a.x, sy: a.y });
      return;
    }
    if (KEY_CODES.has(e.code)) {
      e.preventDefault();
      onIntent({ type: 'key', code: e.code });
    }
  };

  /** @param {MouseEvent} e */
  const onContextMenu = (e) => e.preventDefault(); // right drag pans, so the menu must never open

  /** @param {PointerEvent} e */
  const onPointerUp = (e) => endPointer(e, false);
  /** @param {PointerEvent} e */
  const onPointerCancel = (e) => endPointer(e, true);

  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerup', onPointerUp);
  target.addEventListener('pointercancel', onPointerCancel);
  target.addEventListener('wheel', onWheel, { passive: false });
  target.addEventListener('keydown', onKey);
  target.addEventListener('contextmenu', onContextMenu);

  return () => {
    target.removeEventListener('pointerdown', onPointerDown);
    target.removeEventListener('pointermove', onPointerMove);
    target.removeEventListener('pointerup', onPointerUp);
    target.removeEventListener('pointercancel', onPointerCancel);
    target.removeEventListener('wheel', onWheel);
    target.removeEventListener('keydown', onKey);
    target.removeEventListener('contextmenu', onContextMenu);
    ptrs.clear();
    gesture = null;
  };
}