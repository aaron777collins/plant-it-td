// Component: currency/lives capsule (pk-cap, .hearts variant). The number tweens when the store value changes;
// at the last heart the capsule pulses red (.last-heart class toggle). Under prefers-reduced-motion the tween
// snaps instead (no JS animation for motion-sensitive players; base.css kills the CSS pulse).
import '../../styles/components/capsule.css';
import { el, Disposer } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { AppState } from '../../app/state.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{icon: string, value: (s: AppState) => number, variant?: 'hearts' | 'sun' | 'seeds' | 'water'}} CapsuleProps */

/** Tween length in ms (rendering constant; lives next to its use). */
const TWEEN_MS = 300;

/** aria-label text key per variant (existing currency.* keys in strings.json). */
const ARIA_KEY = { hearts: 'currency.hearts', sun: 'currency.sunlight', seeds: 'currency.seeds', water: 'currency.water' };

/**
 * Ease-out cubic for the number tween. Pure: t is 0..1, returns 0..1 (tested).
 * @param {number} t
 * @returns {number}
 */
export function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

/**
 * @param {CapsuleProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function capsule(props, deps) {
  const bag = new Disposer();
  const num = el('span', { class: 'pk-cap-num' });
  const root = el('span', {
    class: `pk-cap${props.variant === 'hearts' ? ' hearts' : ''}`,
    'aria-label': props.variant ? deps.t(ARIA_KEY[props.variant]) : undefined,
  },
  el('img', { class: 'pk-ico', alt: '', src: deps.sprites.dataUrl(props.icon) }),
  num);

  /** @type {number | null} last painted value (null = nothing painted yet) */
  let shown = null;
  /** @type {number} */
  let raf = 0;
  const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** @param {number} target */
  const setValue = (target) => {
    cancelAnimationFrame(raf);
    if (shown == null || reduced()) { shown = target; num.textContent = String(Math.round(target)); return; }
    const from = shown;
    if (from === target) return;
    const start = performance.now();
    /** @param {number} now */
    const step = (now) => {
      const p = Math.min(1, (now - start) / TWEEN_MS);
      shown = from + (target - from) * easeOutCubic(p);
      num.textContent = String(Math.round(shown));
      if (p < 1) raf = requestAnimationFrame(step);
      else { shown = target; num.textContent = String(Math.round(target)); }
    };
    raf = requestAnimationFrame(step);
  };

  bag.add(deps.store.select(props.value, (v) => {
    setValue(v);
    if (props.variant === 'hearts') root.classList.toggle('last-heart', v <= 1);
  }));

  return { el: root, destroy() { cancelAnimationFrame(raf); bag.dispose(); root.remove(); } };
}