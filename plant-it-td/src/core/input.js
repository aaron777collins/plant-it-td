'use strict';
// Unified pointer input for the world canvas (mouse + touch via Pointer Events).
// Converts screen px -> world tile coords using the renderer's current transform.
// Screens subscribe with PIT.input.setHandler({ down(p), move(p), up(p), cancel() }) — one active handler at a time.
// p = { x, y (world px), tx, ty (tile ints), button, isTouch }
// Keyboard shortcuts: PIT.input.onKey('Space', fn). Suggested: Space=next wave, 1-6=select tower, Esc=cancel/pause, F=fast forward.
PIT.input = (() => {
  let handler = null;
  const keys = new Map();

  function toWorld(ev) {
    const r = PIT.renderer;
    const rect = r.canvas.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (r.canvas.width / rect.width);
    const sy = (ev.clientY - rect.top) * (r.canvas.height / rect.height);
    const { x, y } = r.screenToWorld(sx, sy);
    return { x, y, tx: Math.floor(x / r.TILE), ty: Math.floor(y / r.TILE), button: ev.button, isTouch: ev.pointerType === 'touch' };
  }

  // ---- camera gestures (see renderer camera). A tap is a press+release that didn't move (< TAP_SLOP px) and wasn't
  // part of a pan/pinch; screens get handler.tap(p). handler.down/up/move still fire for hover/drag uses.
  const TAP_SLOP = 8;
  const ptrs = new Map();   // pointerId -> {x, y, sx, sy, button, panning}
  let gesture = null;       // {dist, mx, my} while two pointers are down
  const mid = () => { const a = [...ptrs.values()]; return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; };
  const local = (canvas, e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  return {
    init(canvas) {
      const R = () => PIT.renderer;
      canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        const l = local(canvas, e);
        ptrs.set(e.pointerId, { x: l.x, y: l.y, sx: l.x, sy: l.y, button: e.button, panning: e.button === 1 || e.button === 2 });
        if (ptrs.size === 2) { gesture = mid(); handler?.cancel?.(); return; }
        if (e.button === 1 || e.button === 2) { e.preventDefault(); return; }   // middle/right = pan only
        handler?.down?.(toWorld(e));
      });
      canvas.addEventListener('pointermove', (e) => {
        const p = ptrs.get(e.pointerId), l = local(canvas, e);
        if (p) {
          const dx = l.x - p.x, dy = l.y - p.y;
          p.x = l.x; p.y = l.y;
          if (gesture && ptrs.size === 2) {            // pinch + two-finger pan
            const g2 = mid();
            R().pan(g2.x - gesture.x, g2.y - gesture.y);
            if (gesture.d > 0) R().zoomAt(g2.d / gesture.d, g2.x, g2.y);
            gesture = g2; return;
          }
          // one-finger / left drag pans once it moves past the slop (only matters when zoomed in)
          if (!p.panning && Math.hypot(l.x - p.sx, l.y - p.sy) > TAP_SLOP && (p.isTouch || e.pointerType === 'touch')) p.panning = true;
          p.isTouch = e.pointerType === 'touch';
          if (p.panning) { R().pan(dx, dy); return; }
        }
        handler?.move?.(toWorld(e));
      });
      const end = (e, cancelled) => {
        const p = ptrs.get(e.pointerId);
        ptrs.delete(e.pointerId);
        if (gesture && ptrs.size < 2) { gesture = null; for (const q of ptrs.values()) q.panning = true; }   // the finger left after a pinch never taps
        if (cancelled) { handler?.cancel?.(); return; }
        if (!p) return;
        const w = toWorld(e);
        handler?.up?.(w);
        const moved = Math.hypot(p.x - p.sx, p.y - p.sy) > TAP_SLOP;
        if (!p.panning && !moved && p.button === 0 && ptrs.size === 0) handler?.tap?.(w);
      };
      canvas.addEventListener('pointerup', (e) => end(e, false));
      canvas.addEventListener('pointercancel', (e) => end(e, true));
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('auxclick', (e) => e.preventDefault());
      canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const l = local(canvas, e);
        if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) R().zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), l.x, l.y);
        else R().pan(-e.deltaX, 0);                     // trackpad sideways swipe pans
      }, { passive: false });
      window.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        const fn = keys.get(e.code); if (fn) { e.preventDefault(); fn(e); }
      });
    },
    setHandler(h) { handler?.cancel?.(); handler = h; },
    onKey(code, fn) { keys.set(code, fn); return () => keys.delete(code); },
    clearKeys() { keys.clear(); },
  };
})();
