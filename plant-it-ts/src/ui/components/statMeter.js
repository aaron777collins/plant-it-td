// Component: one stat row in the tower panel (pk-stat): icon, label, meter (i = current fill, em = striped
// next-tier gain) and value with a small +delta. Values arrive as plain numbers per the stub contract — the parent
// (towerPanel) owns liveness and re-creates rows when its selection changes. Pure width maths is exported for tests.
import '../../styles/components/statMeter.css';
import { el } from '../dom.js';
import { clamp } from '../../core/math.js';
/** @import { Component } from '../dom.js' */
/** @import { UiDeps } from '../deps.js' */

/** @typedef {{icon: string, label: string, value: number, next: number | null, max: number, format: (n: number) => string}} StatMeterProps */

/**
 * Meter segment widths in percent. Pure and clamped: fill = value/max, gain = (next-value)/max without
 * overlapping the fill or exceeding the bar. @param {number} value @param {number | null} next @param {number} max
 * @returns {{fill: number, gain: number}}
 */
export function meterWidths(value, next, max) {
  if (max <= 0) return { fill: 0, gain: 0 };
  const fill = clamp(value / max, 0, 1) * 100;
  const gain = next == null ? 0 : clamp(clamp((next - value) / max, 0, 1) * 100, 0, 100 - fill);
  return { fill, gain };
}

/**
 * @param {StatMeterProps} props
 * @param {UiDeps} deps
 * @returns {Component}
 */
export function statMeter(props, deps) {
  const { fill, gain } = meterWidths(props.value, props.next, props.max);
  const delta = props.next == null ? 0 : props.next - props.value;
  const root = el('div', { class: 'pk-stat' },
    el('img', { class: 'pk-stat-ico', alt: '', src: deps.sprites.dataUrl(props.icon) }),
    el('span', {}, props.label),
    el('div', { class: 'pk-meter' },
      el('i', { style: { width: `${fill}%` } }),
      gain > 0 ? el('em', { style: { width: `${gain}%` } }) : null),
    el('div', { class: 'pk-val' },
      props.format(props.value),
      delta > 0 ? el('small', {}, `+${props.format(delta)}`) : null));
  return { el: root, destroy() { root.remove(); } };
}