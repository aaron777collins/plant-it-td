'use strict';
PIT.util = {
  clamp: (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v),
  lerp: (a, b, t) => a + (b - a) * t,
  dist2: (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
  dist: (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by),
  now: () => Date.now(),

  /** 1234 -> "1.23K", 12_500_000 -> "12.5M". Idle numbers get big; always display through this. */
  fmt(n) {
    if (!isFinite(n)) return '∞';
    const a = Math.abs(n);
    if (a < 1000) return (Math.round(n * 10) / 10).toString();
    const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
    let i = -1, v = a;
    while (v >= 1000 && i < units.length - 1) { v /= 1000; i++; }
    return (n < 0 ? '-' : '') + (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : v.toFixed(0)) + units[i];
  },

  /** 3725 -> "1h 2m", 59 -> "59s" */
  fmtTime(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const d = Math.floor(sec / 86400), h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = sec % 60;
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    if (m) return `${m}m ${s}s`;
    return `${s}s`;
  },

  /** Look up a UI string from strings.json by dot path ("menu.play"), with {name} substitution and a fallback.
   *  Always pass a fallback so a missing key never shows raw ids to players. */
  t(key, vars, fallback) {
    let v = PIT.STRINGS;
    for (const part of key.split('.')) v = v == null ? undefined : v[part];
    let s = typeof v === 'string' ? v : fallback || key;
    if (vars) for (const k in vars) s = s.split(`{${k}}`).join(vars[k]);
    return s;
  },

  deepClone: (o) => JSON.parse(JSON.stringify(o)),
  byId: (arr) => Object.fromEntries(arr.map((x) => [x.id, x])),
  el(tag, attrs, ...children) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      if (attrs[k] == null || attrs[k] === false) continue;   // lets callers write disabled: cond ? '' : null
      if (k === 'class') e.className = attrs[k];
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'html') e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    for (const c of children.flat()) if (c != null) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  },
};
