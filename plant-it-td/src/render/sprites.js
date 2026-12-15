'use strict';
// Sprite cache. Turns PIT.ASSETS.svg strings (art thread's window.SPRITES) into pre-rasterised canvases,
// once per (id, size). Drawing a cached canvas is much faster than drawing an SVG Image every frame.
//
//   PIT.sprites.get(id, sizePx)  -> HTMLCanvasElement (or a placeholder canvas while the SVG decodes / if missing)
//   PIT.sprites.url(id)          -> data: URL for <img src> in DOM UI
//   PIT.sprites.img(id, cls)     -> <img> element for DOM UI (falls back to a coloured dot)
//   PIT.sprites.has(id)
// Ids: <kind>_<dataId>: tower_, enemy_ (face LEFT; flip to walk right), proj_ (point RIGHT; rotate to heading),
//      tile_, plot_<plantId>_0..3, ui_plot_<state>, ui_packet_<plantId>, icon_, building_rain_barrel, ui_logo, fx_splat.
PIT.sprites = (() => {
  const raw = () => (PIT.ASSETS && PIT.ASSETS.svg) || {};
  const images = new Map();   // id -> HTMLImageElement (decoding)
  const cache = new Map();    // id@size -> canvas
  const urls = new Map();

  const url = (id) => {
    if (!urls.has(id)) urls.set(id, raw()[id] ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(raw()[id]) : null);
    return urls.get(id);
  };

  function image(id) {
    if (!images.has(id)) {
      const u = url(id);
      if (!u) { images.set(id, null); return null; }
      const img = new Image();
      img.onload = () => { for (const k of [...cache.keys()]) if (k.startsWith(id + '@')) cache.delete(k); };  // re-rasterise
      img.src = u;
      images.set(id, img);
    }
    return images.get(id);
  }

  // Deterministic colour per id so missing sprites are still distinguishable.
  function placeholder(id, size) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
    g.fillStyle = `hsl(${h} 60% 55%)`; g.strokeStyle = '#2a1d12'; g.lineWidth = Math.max(1, size / 24);
    g.beginPath(); g.arc(size / 2, size / 2, size * 0.38, 0, Math.PI * 2); g.fill(); g.stroke();
    return c;
  }

  return {
    has: (id) => !!raw()[id],
    url,
    // TODO(cosmetics): pot skins. window.POT_SKINS (sprites.js) maps skin id -> colour swaps for the default pot/rim
    //   colours; get('tower_x', size, skin) should rasterise a recoloured copy (cache key id@size@skin). README snippet.
    get(id, size = 64) {
      size = Math.round(size);
      const key = id + '@' + size;
      let c = cache.get(key);
      if (c) return c;
      const img = image(id);
      if (!img || !img.complete || !img.naturalWidth) return placeholder(id, size);   // not cached: retried next frame
      c = document.createElement('canvas');
      const aspect = img.naturalWidth / img.naturalHeight || 1;
      c.width = aspect >= 1 ? size : Math.round(size * aspect);
      c.height = aspect >= 1 ? Math.round(size / aspect) : size;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      cache.set(key, c);
      return c;
    },
    img(id, cls = '') {
      const u = url(id);
      if (!u) return PIT.util.el('span', { class: 'sprite-missing ' + cls, title: id });
      return PIT.util.el('img', { src: u, class: 'sprite ' + cls, alt: '', draggable: 'false' });
    },
    /** Kick off decoding of everything (call at boot so the first match frame isn't placeholders). */
    preload() { for (const id in raw()) image(id); },
  };
})();
