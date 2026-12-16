// @vitest-environment happy-dom
/** @import { Intent } from '../src/core/input.js' */
import { describe, it, expect } from 'vitest';
import { attachInput } from '../src/core/input.js';

const setup = () => {
  const target = document.createElement('div');
  document.body.appendChild(target);
  /** @type {Intent[]} */
  const intents = [];
  const detach = attachInput(target, (i) => intents.push(i));
  return { target, intents, detach };
};

/** @param {HTMLElement} target @param {string} type @param {PointerEventInit} [init] */
const fire = (target, type, init = {}) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, ...init }));

/** @param {HTMLElement} target @param {WheelEventInit} [init] */
const wheel = (target, init = {}) => {
  // happy-dom's WheelEvent ignores clientX/clientY in its constructor; real browsers honour them.
  const ev = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(ev, 'clientX', { value: init.clientX ?? 0 });
  Object.defineProperty(ev, 'clientY', { value: init.clientY ?? 0 });
  return target.dispatchEvent(ev);
};

/** @param {HTMLElement} target @param {string} code */
const key = (target, code) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, code }));

/** @param {Intent[]} intents @returns {Array<{factor: number, sx: number, sy: number}>} */
const zoomOf = (intents) => {
  /** @type {Array<{factor: number, sx: number, sy: number}>} */
  const out = [];
  for (const i of intents) if (i.type === 'zoom') out.push({ factor: i.factor, sx: i.sx, sy: i.sy });
  return out;
};

/** @param {Intent[]} intents @returns {Array<{dx: number, dy: number}>} */
const panOf = (intents) => {
  /** @type {Array<{dx: number, dy: number}>} */
  const out = [];
  for (const i of intents) if (i.type === 'pan') out.push({ dx: i.dx, dy: i.dy });
  return out;
};

/** @param {Intent[]} intents @param {'tap' | 'pan' | 'zoom' | 'key' | 'hover'} type */
const countOf = (intents, type) => intents.filter((i) => i.type === type).length;

describe('attachInput', () => {
  it('tap: press + release within the 8 px slop', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, button: 0, buttons: 1, clientX: 100, clientY: 80 });
    fire(target, 'pointermove', { pointerId: 1, button: 0, buttons: 1, clientX: 103, clientY: 82 });
    fire(target, 'pointerup', { pointerId: 1, button: 0, buttons: 0, clientX: 102, clientY: 81 });
    expect(intents).toEqual([{ type: 'tap', sx: 102, sy: 81 }]);
  });

  it('mouse left-drag past the slop is neither a tap nor a pan', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 1, button: 0, buttons: 1, clientX: 160, clientY: 100 });
    fire(target, 'pointerup', { pointerId: 1, button: 0, buttons: 0, clientX: 160, clientY: 100 });
    expect(intents).toEqual([]);
  });

  it('one-finger touch drag past the slop pans by per-event deltas', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 1, pointerType: 'touch', buttons: 1, clientX: 120, clientY: 110 });
    fire(target, 'pointermove', { pointerId: 1, pointerType: 'touch', buttons: 1, clientX: 130, clientY: 120 });
    fire(target, 'pointerup', { pointerId: 1, pointerType: 'touch', buttons: 0, clientX: 130, clientY: 120 });
    expect(panOf(intents)).toEqual([
      { dx: 20, dy: 10 },
      { dx: 10, dy: 10 },
    ]);
    expect(countOf(intents, 'tap')).toBe(0);
  });

  it('touch press within the slop is still a tap', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: 50, clientY: 60 });
    fire(target, 'pointermove', { pointerId: 1, pointerType: 'touch', buttons: 1, clientX: 54, clientY: 63 });
    fire(target, 'pointerup', { pointerId: 1, pointerType: 'touch', buttons: 0, clientX: 54, clientY: 63 });
    expect(countOf(intents, 'tap')).toBe(1);
    expect(countOf(intents, 'pan')).toBe(0);
  });

  it('middle drag pans and never taps; right drag pans too', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, button: 1, buttons: 4, clientX: 100, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 1, buttons: 4, clientX: 130, clientY: 115 });
    fire(target, 'pointermove', { pointerId: 1, buttons: 4, clientX: 145, clientY: 115 });
    fire(target, 'pointerup', { pointerId: 1, button: 1, buttons: 0, clientX: 145, clientY: 115 });
    expect(panOf(intents)).toEqual([
      { dx: 30, dy: 15 },
      { dx: 15, dy: 0 },
    ]);
    expect(countOf(intents, 'tap')).toBe(0);

    fire(target, 'pointerdown', { pointerId: 2, button: 2, buttons: 2, clientX: 10, clientY: 10 });
    fire(target, 'pointermove', { pointerId: 2, buttons: 2, clientX: 0, clientY: 20 });
    fire(target, 'pointerup', { pointerId: 2, button: 2, buttons: 0, clientX: 0, clientY: 20 });
    expect(panOf(intents)).toContainEqual({ dx: -10, dy: 10 });
    expect(countOf(intents, 'tap')).toBe(0);
  });

  it('wheel zoom: deltaY < 0 zooms in (factor > 1), deltaY > 0 zooms out, at the cursor', () => {
    const { target, intents } = setup();
    wheel(target, { deltaY: -100, clientX: 70, clientY: 90 });
    wheel(target, { deltaY: 100, clientX: 70, clientY: 90 });
    const zooms = zoomOf(intents);
    expect(zooms).toHaveLength(2);
    expect(zooms.map((z) => z.factor > 1)).toEqual([true, false]);
    for (const z of zooms) expect(z).toMatchObject({ sx: 70, sy: 90 });
  });

  it('ctrl+wheel (trackpad pinch) zooms, and the wheel never scrolls the page', () => {
    const { target, intents } = setup();
    const ev = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -50 });
    target.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    const zooms = zoomOf(intents);
    expect(zooms).toHaveLength(1);
    for (const z of zooms) expect(z.factor).toBeGreaterThan(1);
  });

  it('trackpad sideways swipe pans', () => {
    const { target, intents } = setup();
    wheel(target, { deltaX: 30, deltaY: 0 });
    expect(panOf(intents)).toEqual([{ dx: -30, dy: 0 }]);
  });

  it('two-finger drag pans and pinches zoom', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fire(target, 'pointerdown', { pointerId: 2, pointerType: 'touch', button: 0, buttons: 1, clientX: 200, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 1, pointerType: 'touch', buttons: 1, clientX: 50, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 2, pointerType: 'touch', buttons: 1, clientX: 250, clientY: 100 });
    const zooms = zoomOf(intents);
    expect(zooms.length).toBeGreaterThan(0);
    for (const z of zooms) expect(z.factor).toBeGreaterThan(1); // spreading fingers = zoom in
    const totalDx = panOf(intents).reduce((sum, p) => sum + p.dx, 0);
    expect(totalDx).toBe(0); // fingers spread symmetrically about the midpoint
    fire(target, 'pointerup', { pointerId: 1, pointerType: 'touch', buttons: 0, clientX: 50, clientY: 100 });
    fire(target, 'pointerup', { pointerId: 2, pointerType: 'touch', buttons: 0, clientX: 250, clientY: 100 });
    expect(countOf(intents, 'tap')).toBe(0);
  });

  it('after a pinch the remaining finger pans and never taps', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, clientX: 100, clientY: 100 });
    fire(target, 'pointerdown', { pointerId: 2, pointerType: 'touch', button: 0, buttons: 1, clientX: 180, clientY: 100 });
    fire(target, 'pointermove', { pointerId: 2, pointerType: 'touch', buttons: 1, clientX: 220, clientY: 100 }); // pinch out
    fire(target, 'pointerup', { pointerId: 2, pointerType: 'touch', buttons: 0, clientX: 220, clientY: 100 });   // one finger left
    fire(target, 'pointermove', { pointerId: 1, pointerType: 'touch', buttons: 1, clientX: 140, clientY: 100 });
    fire(target, 'pointerup', { pointerId: 1, pointerType: 'touch', buttons: 0, clientX: 140, clientY: 100 });
    expect(countOf(intents, 'tap')).toBe(0);
    expect(panOf(intents)).toContainEqual({ dx: 40, dy: 0 });
  });

  it('pointer cancel ends the press without a tap', () => {
    const { target, intents } = setup();
    fire(target, 'pointerdown', { pointerId: 1, button: 0, buttons: 1, clientX: 10, clientY: 10 });
    fire(target, 'pointercancel', { pointerId: 1 });
    expect(intents).toEqual([]);
  });

  it('keys: Digit1..6, Space, Escape, arrows, P, F emit key intents; others are ignored', () => {
    const { target, intents } = setup();
    for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Space', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyP', 'KeyF']) {
      key(target, code);
    }
    key(target, 'KeyA');
    expect(countOf(intents, 'key')).toBe(14);
    expect(intents[0]).toEqual({ type: 'key', code: 'Digit1' });
    expect(intents[13]).toEqual({ type: 'key', code: 'KeyF' });
  });

  it('+/0 keys zoom (factor > 1 / < 1 / 0 = reset) anchored at the last cursor position', () => {
    const { target, intents } = setup();
    fire(target, 'pointermove', { pointerId: 1, buttons: 0, clientX: 70, clientY: 90 }); // hover sets the anchor
    key(target, 'Equal');
    key(target, 'Minus');
    key(target, 'Digit0');
    const zooms = zoomOf(intents);
    expect(zooms).toHaveLength(3);
    for (const z of zooms) expect(z).toMatchObject({ sx: 70, sy: 90 });
    expect(zooms.map((z) => z.factor > 1)).toEqual([true, false, false]);
    expect(zooms.map((z) => z.factor)).toContain(0); // 0 is the reset convention
    expect(zooms.map((z) => z.factor).some((f) => Math.abs(f - 1 / 1.2) < 1e-9)).toBe(true);
  });

  it('pointer move without buttons hovers', () => {
    const { target, intents } = setup();
    fire(target, 'pointermove', { pointerId: 1, buttons: 0, clientX: 12, clientY: 34 });
    expect(intents).toEqual([{ type: 'hover', sx: 12, sy: 34 }]);
  });

  it('suppresses the context menu on the target', () => {
    const { target } = setup();
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });

  it('detach removes every listener', () => {
    const { target, intents, detach } = setup();
    detach();
    fire(target, 'pointerdown', { pointerId: 1, button: 0, buttons: 1, clientX: 10, clientY: 10 });
    fire(target, 'pointermove', { pointerId: 1, buttons: 0, clientX: 60, clientY: 60 });
    fire(target, 'pointerup', { pointerId: 1, button: 0, buttons: 0, clientX: 60, clientY: 60 });
    wheel(target, { deltaY: -100 });
    key(target, 'Digit1');
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target.dispatchEvent(ev);
    expect(intents).toEqual([]);
    expect(ev.defaultPrevented).toBe(false);
  });
});