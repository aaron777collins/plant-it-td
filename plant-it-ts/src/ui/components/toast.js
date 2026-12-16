// Component: transient message stack (bottom centre); used for deny reasons and unlocks. show(text, ms?) adds a
// message that fades out and removes itself; destroy() clears every pending timer and the root. The slide-in/out
// animations live in styles/components/toast.css and are silenced by base.css under prefers-reduced-motion, so no
// JS motion check is needed here. Timing mirrors the prototype (plant-it-td/src/ui/ui.js PIT.ui.toast).
import '../../styles/components/toast.css';
import { el } from '../dom.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {Record<string, never>} ToastProps */

/** Default visible time before the toast starts leaving (prototype value). */
export const TOAST_MS = 2200;
/** Extra time for the leave animation before the node is removed. */
export const TOAST_OUT_MS = 400;

/**
 * @param {ToastProps} props
 * @param {UiDeps} deps
 * @returns {Component & {show: (text: string, ms?: number) => void}}
 */
export function toast(props, deps) {
  const root = el('div', { class: 'toast-stack' });
  /** @type {Set<ReturnType<typeof setTimeout>>} */
  const timers = new Set();
  /** @param {string} text @param {number} [ms] */
  const show = (text, ms = TOAST_MS) => {
    const item = el('div', { class: 'toast' }, text);
    root.append(item);
    const leave = setTimeout(() => item.classList.add('out'), ms);
    const remove = setTimeout(() => { item.remove(); timers.delete(leave); timers.delete(remove); }, ms + TOAST_OUT_MS);
    timers.add(leave);
    timers.add(remove);
  };
  return {
    el: root,
    show,
    destroy() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      root.remove();
    },
  };
}