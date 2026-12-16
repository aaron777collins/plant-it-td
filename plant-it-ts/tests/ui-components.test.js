// @vitest-environment happy-dom
// Tests for the simple UI widgets (package 04): pure width/easing helpers plus light DOM smoke tests.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { createStore } from '../src/core/store.js';
import { easeOutCubic, capsule } from '../src/ui/components/capsule.js';
import { meterWidths, statMeter } from '../src/ui/components/statMeter.js';
import { segmented } from '../src/ui/components/segmented.js';
import { roundButton } from '../src/ui/components/roundButton.js';
import { toast, TOAST_MS, TOAST_OUT_MS } from '../src/ui/components/toast.js';
import { modal } from '../src/ui/components/modal.js';

/** Minimal UiDeps for component tests (tests may use any; components only touch these fields). */
/** @type {(key: string) => string} */
const tKey = (key) => key;
/** @type {(n: number) => string} */
const fmt = (n) => String(n);
/** @param {object} state */
const makeDeps = (state) => /** @type {any} */ ({
  store: createStore(state),
  sprites: { dataUrl: () => null },
  t: tKey,
  format: fmt,
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('pure helpers', () => {
  it('easeOutCubic pins the endpoints and eases out', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });

  it('meterWidths maps value/max to percent', () => {
    expect(meterWidths(14, 19, 40)).toEqual({ fill: 35, gain: 12.5 });
    expect(meterWidths(5, null, 10)).toEqual({ fill: 50, gain: 0 });
  });

  it('meterWidths clamps: over max, negative delta, zero max, gain never overlaps the fill', () => {
    expect(meterWidths(100, 120, 40)).toEqual({ fill: 100, gain: 0 });
    expect(meterWidths(10, 5, 20)).toEqual({ fill: 50, gain: 0 });
    expect(meterWidths(5, 8, 0)).toEqual({ fill: 0, gain: 0 });
    expect(meterWidths(0, 200, 10)).toEqual({ fill: 0, gain: 100 });
  });
});

describe('capsule', () => {
  it('renders the store value, snaps under reduced motion, and pulses at the last heart', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const deps = makeDeps({ hearts: 18 });
    const c = capsule({ icon: 'icon_health', value: (/** @type {any} */ s) => s.hearts, variant: 'hearts' }, deps);
    document.body.append(c.el);
    expect(c.el.classList.contains('hearts')).toBe(true);
    expect(c.el.textContent).toContain('18');
    deps.store.update((/** @type {any} */ s) => ({ ...s, hearts: 1 }));
    expect(c.el.textContent).toContain('1');
    expect(c.el.classList.contains('last-heart')).toBe(true);
    deps.store.update((/** @type {any} */ s) => ({ ...s, hearts: 5 }));
    expect(c.el.textContent).toContain('5');
    expect(c.el.classList.contains('last-heart')).toBe(false);
    c.destroy();
    expect(c.el.isConnected).toBe(false);
  });

  it('tweens to the new value through rAF', async () => {
    const deps = makeDeps({ sunlight: 100 });
    const c = capsule({ icon: 'icon_sunlight', value: (/** @type {any} */ s) => s.sunlight }, deps);
    document.body.append(c.el);
    deps.store.update((/** @type {any} */ s) => ({ ...s, sunlight: 200 }));
    await new Promise((r) => setTimeout(r, 450));
    expect(c.el.textContent).toContain('200');
    c.destroy();
  });
});

describe('roundButton', () => {
  it('renders icon and label variants and calls onPress', () => {
    const deps = makeDeps({ speed: 1 });
    const onPress = vi.fn();
    const iconBtn = roundButton({ kind: 'round', icon: 'icon_pause', onPress }, deps);
    const speedBtn = roundButton({ kind: 'round', label: (/** @type {any} */ s) => `${s.speed}x`, onPress }, deps);
    const goBtn = roundButton({ kind: 'go', label: () => 'Send early', onPress }, deps);
    document.body.append(iconBtn.el, speedBtn.el, goBtn.el);
    expect(iconBtn.el.className).toBe('pk-round');
    expect(speedBtn.el.className).toBe('pk-round speed');
    expect(speedBtn.el.textContent).toBe('1x');
    expect(goBtn.el.className).toBe('pk-go');
    iconBtn.el.click();
    speedBtn.el.click();
    goBtn.el.click();
    expect(onPress).toHaveBeenCalledTimes(3);
  });

  it('keeps the label live via the store', () => {
    const deps = makeDeps({ speed: 2 });
    const btn = roundButton({ kind: 'round', label: (/** @type {any} */ s) => `${s.speed}x`, onPress: () => {} }, deps);
    document.body.append(btn.el);
    deps.store.update((/** @type {any} */ s) => ({ ...s, speed: 3 }));
    expect(btn.el.textContent).toBe('3x');
  });

  it('rejects a go button without a label', () => {
    expect(() => roundButton({ kind: 'go', onPress: () => {} }, makeDeps({}))).toThrow(/label/);
  });
});

describe('segmented', () => {
  const options = [
    { id: 'first', label: 'First' },
    { id: 'last', label: 'Last' },
    { id: 'strong', label: 'Strong' },
  ];

  it('marks the selected option and emits onChange on click', () => {
    const deps = makeDeps({ mode: 'first' });
    const onChange = vi.fn();
    const seg = segmented({ options, value: (/** @type {any} */ s) => s.mode, onChange }, deps);
    document.body.append(seg.el);
    const buttons = /** @type {NodeListOf<HTMLButtonElement>} */ (seg.el.querySelectorAll('button'));
    expect(buttons[0]?.classList.contains('on')).toBe(true);
    expect(buttons[0]?.getAttribute('aria-checked')).toBe('true');
    buttons[1]?.click();
    expect(onChange).toHaveBeenCalledWith('last');
  });

  it('follows the store and moves with arrow keys (wrapping)', () => {
    const deps = makeDeps({ mode: 'last' });
    const onChange = vi.fn();
    const seg = segmented({ options, value: (/** @type {any} */ s) => s.mode, onChange }, deps);
    document.body.append(seg.el);
    const buttons = /** @type {NodeListOf<HTMLButtonElement>} */ (seg.el.querySelectorAll('button'));
    expect(buttons[1]?.classList.contains('on')).toBe(true);
    buttons[1]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('strong');
    deps.store.update((/** @type {any} */ s) => ({ ...s, mode: 'strong' }));
    expect(buttons[2]?.classList.contains('on')).toBe(true);
    buttons[2]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(onChange).toHaveBeenCalledWith('first');   // wraps around
    deps.store.update((/** @type {any} */ s) => ({ ...s, mode: 'first' }));
    expect(buttons[0]?.classList.contains('on')).toBe(true);
    expect(buttons[1]?.classList.contains('on')).toBe(false);
  });
});

describe('statMeter', () => {
  it('renders fill, gain segment and the +delta', () => {
    const deps = makeDeps({});
    const m = statMeter({ icon: 'icon_damage', label: 'Damage', value: 14, next: 19, max: 40, format: (n) => String(n) }, deps);
    document.body.append(m.el);
    const [i, em] = m.el.querySelectorAll('.pk-meter i, .pk-meter em');
    expect(/** @type {HTMLElement} */ (i)?.style.width).toBe('35%');
    expect(/** @type {HTMLElement} */ (em)?.style.width).toBe('12.5%');
    expect(m.el.querySelector('.pk-val')?.textContent).toBe('14+5');
    const noGain = statMeter({ icon: 'icon_range', label: 'Range', value: 3, next: null, max: 10, format: (n) => String(n) }, deps);
    expect(noGain.el.querySelectorAll('.pk-meter em')).toHaveLength(0);
    expect(noGain.el.querySelector('.pk-val')?.textContent).toBe('3');
  });
});

describe('toast', () => {
  it('shows a message, auto-dismisses it, and clears timers on destroy', () => {
    const t = toast({}, makeDeps({}));
    document.body.append(t.el);
    vi.useFakeTimers();
    t.show('Not enough Sunlight');
    expect(t.el.querySelectorAll('.toast')).toHaveLength(1);
    expect(t.el.textContent).toContain('Not enough Sunlight');
    vi.advanceTimersByTime(TOAST_MS - 1);
    expect(t.el.querySelector('.toast')?.classList.contains('out')).toBe(false);
    vi.advanceTimersByTime(1);
    expect(t.el.querySelector('.toast')?.classList.contains('out')).toBe(true);
    vi.advanceTimersByTime(TOAST_OUT_MS);
    expect(t.el.querySelectorAll('.toast')).toHaveLength(0);

    t.show('bye', 100);
    t.destroy();
    vi.advanceTimersByTime(5000);   // pending timers were cleared: nothing throws, root stays detached
    expect(t.el.isConnected).toBe(false);
  });
});

describe('modal', () => {
  it('focuses the primary button, closes on Escape, and restores focus', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const onPress = vi.fn();
    const m = modal({
      title: 'Dig up everything?',
      body: document.createElement('p'),
      buttons: [{ label: 'Cancel', onPress: () => {} }, { label: 'Reset', primary: true, onPress }],
    }, makeDeps({}));
    document.body.append(m.el);
    await new Promise((r) => requestAnimationFrame(r));
    expect(document.activeElement?.textContent).toBe('Reset');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(m.el.isConnected).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('closes on backdrop click and on button press (which calls onPress)', async () => {
    const onPress = vi.fn();
    const m = modal({ title: 'Sure?', body: document.createElement('p'), buttons: [{ label: 'Yes', primary: true, onPress }] }, makeDeps({}));
    document.body.append(m.el);
    m.el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(m.el.isConnected).toBe(false);

    const m2 = modal({ title: 'Sure?', body: document.createElement('p'), buttons: [{ label: 'Yes', primary: true, onPress }] }, makeDeps({}));
    document.body.append(m2.el);
    /** @type {HTMLButtonElement} */ (m2.el.querySelector('button'))?.click();
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(m2.el.isConnected).toBe(false);
  });
});