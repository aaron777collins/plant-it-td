from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import functools
@functools.lru_cache(None)
def font(wght=700):
    import os, re, base64, io
    p = '/tmp/Fredoka_300-700.woff2'
    if not os.path.exists(p):
        css = open('/mnt/project-files/assets/theme.css').read()
        b = re.search(r"font-family:'Fredoka';src:url\(data:font/woff2;base64,([A-Za-z0-9+/=]+)", css).group(1)
        open(p, 'wb').write(base64.b64decode(b))
    f = TTFont(p)
    return instancer.instantiateVariableFont(f, {"wght": wght})
def text_path(s, x, y, size, anchor="middle", wght=700, track=0, width=None):
    """Return (svg path d, advance width) for string s, baseline at y."""
    f = font(wght); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    sc = size / upm
    names = [cmap.get(ord(c), '.notdef') for c in s]
    adv = [gs[n].width * sc + track for n in names]
    total = sum(adv) - track
    sx = 1.0
    if width: sx = width / total; total = width
    x0 = x - total / 2 if anchor == "middle" else (x - total if anchor == "end" else x)
    pen = SVGPathPen(gs); cx = x0
    for n, a in zip(names, adv):
        tp = TransformPen(pen, (sc * sx, 0, 0, -sc, cx, y))
        gs[n].draw(tp); cx += a * sx
    return pen.getCommands(), total
