# Sprite definitions for Plant It Tower Defense! All 64x64, self-contained, no ids/defs.
INK = "#2a1d12"
P = {
    "ink": INK, "cream": "#fff6e0", "paper": "#fdf3d6",
    "leaf900": "#1f4d2b", "leaf700": "#2f7a3a", "leaf500": "#4fae45", "leaf300": "#93d86a", "leaf100": "#d9f5b8",
    "soil900": "#3b2414", "soil700": "#5e3a1f", "soil500": "#8a5a33", "soil300": "#c49a6c",
    "pot": "#c8693a", "potrim": "#e3844c",
    "sun500": "#ffc23c", "sun300": "#ffe38a", "orange": "#ff8a2a",
    "pink": "#ff7aa2", "red": "#e8484a", "frost": "#9fe8ff", "frost700": "#3aa6d0",
    "spore": "#9b6bd6", "spore300": "#cfb0ff", "sky": "#bfe8ff", "grey": "#9a9a8a",
}
S = f'stroke="{INK}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"'
S2 = f'stroke="{INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'

def svg(body, vb="0 0 64 64"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="64" height="64">{body}</svg>'

def eyes(x1, x2, y, r=2.6):
    return (f'<circle cx="{x1}" cy="{y}" r="{r+1.4}" fill="#fff" {S2}/><circle cx="{x2}" cy="{y}" r="{r+1.4}" fill="#fff" {S2}/>'
            f'<circle cx="{x1+0.6}" cy="{y+0.4}" r="{r-0.6}" fill="{INK}"/><circle cx="{x2+0.6}" cy="{y+0.4}" r="{r-0.6}" fill="{INK}"/>')

SHADOW = '<ellipse cx="32" cy="60" rx="17" ry="3" fill="#000" opacity=".18"/>'
POT = (SHADOW + f'<path d="M19 46h26l-3 13H22z" fill="{P["pot"]}" {S}/>'
       f'<rect x="16" y="41" width="32" height="7" rx="2.5" fill="{P["potrim"]}" {S}/>'
       f'<path d="M21 44h10" stroke="#fff" stroke-width="2" opacity=".45" stroke-linecap="round"/>')
STEM = f'<path d="M32 42V30" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="round"/>'

SPR = {}

# ---------------- TOWERS ----------------
spikes = "".join(
    f'<path d="M{32+13*c:.1f} {24+13*s:.1f}L{32+19*c:.1f} {24+19*s:.1f}L{32+13*c2:.1f} {24+13*s2:.1f}z" fill="{P["leaf100"]}" {S2}/>'
    for c, s, c2, s2 in [
        (__import__("math").cos(a - .28), __import__("math").sin(a - .28), __import__("math").cos(a + .28), __import__("math").sin(a + .28))
        for a in [i * 0.785 - 1.57 for i in range(8) if i not in (2,)]
    ])
SPR["tower_thornling"] = svg(POT + STEM +
    f'<path d="M24 38c-6 0-9-4-8-8 4 0 8 3 8 8zM40 38c6 0 9-4 8-8-4 0-8 3-8 8z" fill="{P["leaf500"]}" {S2}/>' + spikes +
    f'<circle cx="32" cy="24" r="13" fill="{P["leaf500"]}" {S}/>'
    f'<rect x="42" y="20" width="10" height="8" rx="2" fill="{P["leaf700"]}" {S}/><circle cx="52" cy="24" r="2" fill="{INK}"/>'
    f'<path d="M24 17a9 9 0 0 1 8-4" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>'
    + eyes(27, 35, 23, 2.4) + f'<path d="M28 30q4 2 7 0" fill="none" {S2}/>')

import math
petals = "".join(
    f'<ellipse cx="{32+11*math.cos(a):.1f}" cy="{22+11*math.sin(a):.1f}" rx="6.5" ry="4" transform="rotate({math.degrees(a):.0f} {32+11*math.cos(a):.1f} {22+11*math.sin(a):.1f})" fill="{P["sun500"]}" {S2}/>'
    for a in [i * math.pi / 5 for i in range(10)])
SPR["tower_sunburst"] = svg(POT + STEM +
    f'<path d="M32 38c-8 1-12-3-12-7 5-1 10 2 12 7z" fill="{P["leaf500"]}" {S2}/>' + petals +
    f'<circle cx="32" cy="22" r="8.5" fill="{P["orange"]}" {S}/>'
    + eyes(29, 35, 21, 1.8) + f'<path d="M29 25.5q3 2 6 0" fill="none" {S2}/>'
    f'<circle cx="26.5" cy="24.5" r="1.6" fill="{P["pink"]}" opacity=".8"/><circle cx="37.5" cy="24.5" r="1.6" fill="{P["pink"]}" opacity=".8"/>')

def leaf(cx, cy, rot, fill, l=12, w=6):
    return (f'<path d="M0 0C{w} {-l*0.3} {w} {-l*0.8} 0 {-l}C{-w} {-l*0.8} {-w} {-l*0.3} 0 0z" transform="translate({cx} {cy}) rotate({rot})" fill="{fill}" {S2}/>'
            f'<path d="M0 -1L0 {-l+2}" transform="translate({cx} {cy}) rotate({rot})" stroke="{INK}" stroke-width="1.2" opacity=".5"/>')

def flake(x, y, r, col="#fff"):
    return "".join(f'<path d="M{x} {y}l{r*math.cos(a):.1f} {r*math.sin(a):.1f}" stroke="{col}" stroke-width="1.8" stroke-linecap="round"/>' for a in [i*math.pi/3 for i in range(6)])

SPR["tower_frostmint"] = svg(POT +
    leaf(32, 42, -45, P["frost"], 20, 9) + leaf(32, 42, 45, P["frost"], 20, 9) + leaf(32, 42, -18, "#c9f3ff", 26, 10) + leaf(32, 42, 18, "#c9f3ff", 26, 10) +
    f'<circle cx="32" cy="27" r="8" fill="#e8fbff" {S}/>' + eyes(29, 35, 26, 1.8) + f'<path d="M30 30.5h4" {S2}/>' +
    '')

teeth_top = "".join(f'<path d="M{x} 23l2 4 2-4" fill="#fff" {S2}/>' for x in range(20, 44, 5))
teeth_bot = "".join(f'<path d="M{x} 31l2-4 2 4" fill="#fff" {S2}/>' for x in range(22, 44, 5))
SPR["tower_snapjaw"] = svg(POT + STEM +
    f'<path d="M16 25c0-12 14-17 26-12 6 3 8 7 8 10H16z" fill="{P["leaf500"]}" {S}/>'
    f'<path d="M16 29h34c0 7-8 11-18 11-10 0-16-5-16-11z" fill="{P["leaf500"]}" {S}/>'
    f'<path d="M18 23h31v6H18z" fill="{P["pink"]}" {S2}/>' + teeth_top + teeth_bot +
    f'<path d="M22 16q3-3 7-3" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>'
    f'<circle cx="38" cy="15" r="4" fill="#fff" {S2}/><circle cx="38.8" cy="15.6" r="2" fill="{INK}"/>'
    f'<path d="M34 10l7 2" {S2}/>')

scales = "".join(f'<path d="M{x-4} {y}q4 4 8 0" fill="none" stroke="{P["soil900"]}" stroke-width="1.8" stroke-linecap="round"/>' for x, y in
                 [(28,14),(36,14),(24,20),(32,20),(40,20),(24,26),(32,26),(40,26),(28,32),(36,32)])
SPR["tower_pinecone"] = svg(POT +
    f'<path d="M27 42l4-8h6l-2 8z" fill="{P["soil500"]}" {S2}/>'
    f'<path d="M32 6c10 4 14 14 12 22-1 6-6 9-12 9s-11-3-12-9c-2-8 2-18 12-22z" fill="{P["soil500"]}" {S}/>' + scales +
    f'<path d="M26 12q3-4 6-5" stroke="#fff" stroke-width="2" opacity=".4" fill="none" stroke-linecap="round"/>'
    + leaf(24, 42, -60, P["leaf500"], 11, 5) + leaf(40, 42, 60, P["leaf500"], 11, 5) +
    eyes(28, 36, 24, 1.8) + f'<path d="M29.5 29q2.5 1.5 5 0" fill="none" {S2}/>')

SPR["tower_spore"] = svg(POT +
    f'<path d="M26 42c0-6 1-10 2-14h8c1 4 2 8 2 14z" fill="{P["cream"]}" {S}/>'
    f'<path d="M12 29c0-12 9-20 20-20s20 8 20 20c0 2-2 3-4 3H16c-2 0-4-1-4-3z" fill="{P["spore"]}" {S}/>'
    f'<circle cx="22" cy="20" r="3.5" fill="{P["spore300"]}"/><circle cx="34" cy="15" r="3" fill="{P["spore300"]}"/><circle cx="43" cy="23" r="3.5" fill="{P["spore300"]}"/><circle cx="28" cy="26" r="2.2" fill="{P["spore300"]}"/>'
    + eyes(29, 35, 36, 1.6) + f'<path d="M30 40q2 1.5 4 0" fill="none" {S2}/>'
    '')

# ---------------- ENEMIES (face left; flip in code for right) ----------------
SH = '<ellipse cx="32" cy="56" rx="18" ry="3" fill="#000" opacity=".18"/>'
def legs(xs, y, h=6):
    return "".join(f'<path d="M{x} {y}l-2 {h}" fill="none" {S2}/>' for x in xs)

SPR["enemy_aphid"] = svg(SH + legs([24, 31, 38], 44, 8) +
    f'<ellipse cx="34" cy="38" rx="16" ry="11" fill="{P["leaf300"]}" {S}/>'
    f'<path d="M30 30q8-4 16 2" stroke="#fff" stroke-width="2.5" opacity=".55" fill="none" stroke-linecap="round"/>'
    f'<circle cx="19" cy="36" r="8" fill="{P["leaf500"]}" {S}/>'
    f'<path d="M16 29q-6-10-10-8M20 29q0-10-4-12" fill="none" {S2}/>' + eyes(15, 21, 35, 1.6))

shell_spiral = f'<path d="M38 36a4 4 0 1 1 4 4 8 8 0 1 1-8-8 12 12 0 1 1 12 12" fill="none" stroke="{P["soil900"]}" stroke-width="2.2" stroke-linecap="round"/>'
SPR["enemy_snail"] = svg(SH +
    f'<path d="M8 52c0-6 4-12 8-14l40 0c4 2 4 14 0 14z" fill="#e8d28a" {S}/>'
    f'<path d="M15 39c-2-7-2-13 0-17M19 38c0-6 2-11 4-14" fill="none" {S2}/><circle cx="15" cy="21" r="3.2" fill="#fff" {S2}/><circle cx="23" cy="23.5" r="3.2" fill="#fff" {S2}/><circle cx="14.6" cy="21.4" r="1.6" fill="{INK}"/><circle cx="22.6" cy="23.9" r="1.6" fill="{INK}"/>'
    f'<circle cx="40" cy="34" r="16" fill="{P["pink"]}" {S}/>' + shell_spiral +
    f'<path d="M30 24q6-6 14-4" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>'
    f'<path d="M12 48q3 2 6 0" fill="none" {S2}/>')

SPR["enemy_beetle"] = svg(SH + legs([22, 32, 42], 46, 7) +
    f'<path d="M10 34q-4-10 2-14l4 8" fill="{P["grey"]}" {S2}/>'
    f'<circle cx="17" cy="38" r="8" fill="#2b2f4a" {S}/>'
    f'<path d="M20 38c0-11 9-18 18-18s16 7 16 18v4c0 3-2 5-5 5H25c-3 0-5-2-5-5z" fill="#3b4a8a" {S}/>'
    f'<path d="M37 21v26" stroke="{INK}" stroke-width="2"/>'
    f'<path d="M27 28q4-5 9-6M41 25q5 1 8 5" stroke="#9fb6ff" stroke-width="2.5" opacity=".8" fill="none" stroke-linecap="round"/>'
    f'<circle cx="14" cy="37" r="2.6" fill="#ffd34d" {S2}/>')

seg = "".join(f'<circle cx="{x}" cy="{40 - (3 if i%2 else 0)}" r="8" fill="{P["leaf300"] if i%2 else P["leaf500"]}" {S}/>' for i, x in reversed(list(enumerate([22, 31, 39, 47, 54]))))
SPR["enemy_caterpillar"] = svg(SH + legs([28, 36, 44, 51], 46, 5) + seg +
    f'<circle cx="14" cy="36" r="10" fill="{P["sun500"]}" {S}/>'
    f'<path d="M10 27q-3-6-1-8M16 26q1-6 4-7" fill="none" {S2}/><circle cx="9" cy="19" r="2" fill="{P["red"]}" {S2}/><circle cx="20" cy="19" r="2" fill="{P["red"]}" {S2}/>'
    + eyes(10, 17, 35, 1.7) + f'<path d="M10 41q3 2 6 0" fill="none" {S2}/>')

SPR["enemy_locust"] = svg('<ellipse cx="32" cy="58" rx="14" ry="2.5" fill="#000" opacity=".12"/>' +
    f'<path d="M30 30c6-14 22-18 28-14-4 8-16 14-28 14z" fill="#fff" opacity=".75" {S2}/>'
    f'<path d="M22 44l-6 10M40 44l10 8 4-4" fill="none" {S2}/>'
    f'<ellipse cx="34" cy="38" rx="18" ry="7.5" fill="#b8c85a" {S}/>'
    f'<path d="M26 34h14M30 41h12" stroke="#7c8a2c" stroke-width="2" stroke-linecap="round"/>'
    f'<circle cx="15" cy="36" r="8" fill="#9aae3a" {S}/>'
    f'<path d="M12 29q-4-9-10-10M15 28q0-9-4-13" fill="none" {S2}/>'
    f'<path d="M26 32c4-14 18-20 26-18-2 8-14 16-26 18z" fill="#e8f6ff" opacity=".9" {S2}/>'
    f'<circle cx="12" cy="35" r="3.2" fill="#fff" {S2}/><circle cx="11.4" cy="35.5" r="1.6" fill="{INK}"/>')

SPR["enemy_slug"] = svg(SH +
    f'<path d="M8 52c0-12 6-20 16-20h18c10 0 16 8 18 20z" fill="{P["orange"]}" {S}/>'
    f'<path d="M24 36q12-4 26 4" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>'
    f'<circle cx="32" cy="44" r="2" fill="#c65a14"/><circle cx="42" cy="47" r="2.4" fill="#c65a14"/><circle cx="50" cy="44" r="1.6" fill="#c65a14"/>'
    f'<path d="M16 35q-4-12-2-16M22 33q0-12 4-15" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="round"/>'
    f'<circle cx="14" cy="18" r="3.2" fill="#fff" {S2}/><circle cx="26" cy="17" r="3.2" fill="#fff" {S2}/><circle cx="13.6" cy="18.4" r="1.6" fill="{INK}"/><circle cx="25.6" cy="17.4" r="1.6" fill="{INK}"/>'
    f'<path d="M14 45q3 2 6 0" fill="none" {S2}/>'
    '')

SPR["boss_moleking"] = svg('<ellipse cx="34" cy="58" rx="26" ry="3.5" fill="#000" opacity=".2"/>' +
    f'<path d="M54 40q6 0 8-4" fill="none" stroke="{P["pink"]}" stroke-width="3" stroke-linecap="round"/>'
    f'<path d="M14 36c0-12 12-20 26-20s18 10 18 22c0 10-6 16-18 16H24c-6 0-10-6-10-12z" fill="#6b5a6e" {S}/>'
    f'<path d="M22 26q8-8 20-7" stroke="#fff" stroke-width="2.5" opacity=".35" fill="none" stroke-linecap="round"/>'
    f'<path d="M16 32c-6 0-10 2-12 5 2 3 6 4 12 4z" fill="#a993a8" {S}/>'
    f'<circle cx="4.5" cy="37" r="3" fill="{P["pink"]}" {S2}/>'
    f'<path d="M8 41l3 1M7 34l3-1" stroke="{INK}" stroke-width="1.2" opacity=".6"/>'
    f'<circle cx="20" cy="30" r="3" fill="#fff" {S2}/><circle cx="19.4" cy="30.4" r="1.5" fill="{INK}"/><path d="M16 26l7 1" {S2}/>'
    f'<path d="M20 46c-6 0-10 4-10 8l4 1 1-3 2 4 3-1 0-3 3 2 2-3c-1-3-3-5-5-5z" fill="#f0d9c0" {S2}/>'
    f'<path d="M18 44c2-4 8-4 10 0l-2 6h-6z" fill="#a993a8" {S2}/>'
    f'<path d="M42 52l-2 5h8l-1-5" fill="#f0d9c0" {S2}/>')

# ---------------- PROJECTILES (16 units drawn in 64 box) ----------------
SPR["proj_thorn"] = svg(f'<path d="M14 32l30-6 8 6-8 6z" fill="{P["leaf100"]}" {S}/><path d="M44 26l8 6-8 6" fill="{P["leaf500"]}" {S2}/>')
SPR["proj_sunray"] = svg(f'<circle cx="32" cy="32" r="16" fill="{P["sun300"]}" opacity=".6"/><circle cx="32" cy="32" r="10" fill="{P["sun500"]}" {S}/><circle cx="28" cy="28" r="3" fill="#fff" opacity=".8"/>')
SPR["proj_frost"] = svg(f'<path d="M32 10l8 22-8 22-8-22z" fill="{P["frost"]}" {S}/><path d="M32 14v36" stroke="#fff" stroke-width="2" opacity=".8"/>')
SPR["proj_pinecone"] = svg(f'<ellipse cx="32" cy="32" rx="12" ry="16" fill="{P["soil500"]}" {S}/>' + "".join(f'<path d="M{x-4} {y}q4 4 8 0" fill="none" stroke="{P["soil900"]}" stroke-width="2"/>' for x,y in [(32,22),(27,29),(37,29),(32,36),(32,42)]))
SPR["proj_spore"] = svg(f'<circle cx="24" cy="34" r="12" fill="{P["spore300"]}" opacity=".75"/><circle cx="40" cy="30" r="14" fill="{P["spore300"]}" opacity=".75"/><circle cx="34" cy="42" r="10" fill="{P["spore"]}" opacity=".6"/><circle cx="36" cy="26" r="3" fill="#fff" opacity=".7"/>')
SPR["fx_splat"] = svg(f'<path d="M32 12l5 12 13-4-8 11 11 7-13 2 2 13-10-9-10 9 2-13-13-2 11-7-8-11 13 4z" fill="{P["sun300"]}" {S2}/>')

# ---------------- TILES (top-down, seamless-ish) ----------------
grass_tufts = "".join(f'<path d="M{x} {y}l2-5 2 5" fill="none" stroke="{P["leaf700"]}" stroke-width="1.8" stroke-linecap="round"/>' for x, y in [(8,14),(40,10),(22,34),(50,44),(10,52),(34,56)])
SPR["tile_grass"] = svg(f'<rect width="64" height="64" fill="{P["leaf500"]}"/><rect width="64" height="64" fill="{P["leaf300"]}" opacity=".25"/>' + grass_tufts)
def daisy(x, y):
    stem = (f'<path d="M{x} {y}q-1 5 0 9" fill="none" stroke="{P["leaf700"]}" stroke-width="1.8" stroke-linecap="round"/>'
            f'<path d="M{x-0.3} {y+6}q3-3 5-1q-2 3-5 1z" fill="{P["leaf300"]}" stroke="{P["leaf700"]}" stroke-width=".8"/>')
    return stem + "".join(f'<circle cx="{x+2.6*math.cos(a):.1f}" cy="{y+2.6*math.sin(a):.1f}" r="1.6" fill="#fff"/>' for a in [i*math.pi/3 for i in range(6)]) + f'<circle cx="{x}" cy="{y}" r="1.4" fill="{P["sun500"]}"/>'
SPR["tile_grass_flowers"] = svg(SPR["tile_grass"][SPR["tile_grass"].index(">")+1:-6] + daisy(50, 14) + daisy(18, 38) + daisy(42, 44))
SPR["tile_path"] = svg(f'<rect width="64" height="64" fill="{P["soil300"]}"/>' +
                       "".join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*0.7:.1f}" fill="{P["soil500"]}" opacity=".55"/>' for x, y, r in [(12,14,3),(40,22,2.5),(26,44,3.5),(52,52,2),(8,40,2),(48,8,1.8)]))
SPR["tile_buildspot"] = svg(SPR["tile_grass"][SPR["tile_grass"].index(">")+1:-6] +
                            f'<rect x="8" y="8" width="48" height="48" rx="8" fill="{P["soil500"]}" stroke="{P["soil700"]}" stroke-width="3" stroke-dasharray="6 4"/>'
                            f'<path d="M32 24v16M24 32h16" stroke="{P["cream"]}" stroke-width="4" stroke-linecap="round" opacity=".8"/>')
SPR["tile_water"] = svg(f'<rect width="64" height="64" fill="#5cc3e8"/><path d="M6 18q6-4 12 0t12 0M30 40q6-4 12 0t12 0M4 52q5-3 10 0" fill="none" stroke="#fff" stroke-width="2.5" opacity=".6" stroke-linecap="round"/>')
SPR["tile_rock"] = svg(SPR["tile_grass"][SPR["tile_grass"].index(">")+1:-6] +
                       f'<path d="M12 46c-2-10 6-20 18-22 12-1 22 6 22 16 0 6-4 10-10 10H20c-4 0-7-1-8-4z" fill="#b5b0a4" {S}/><path d="M22 32q6-5 14-4" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>')

# ---------------- GARDEN PLOTS (idle garden) ----------------
def plot(extra="", wet=False, tilled=True):
    soil = P["soil700"] if wet else P["soil500"]
    rows = "".join(f'<path d="M12 {y}h40" stroke="{P["soil900"]}" stroke-width="2" opacity=".45" stroke-linecap="round"/>' for y in (36, 44, 52)) if tilled else \
        "".join(f'<circle cx="{x}" cy="{y}" r="1.6" fill="{P["soil900"]}" opacity=".4"/>' for x, y in [(18,40),(30,48),(44,38),(48,52),(24,54)])
    return svg(f'<rect x="4" y="28" width="56" height="32" rx="6" fill="{P["soil700"]}" {S}/>'
               f'<rect x="7" y="30" width="50" height="26" rx="4" fill="{soil}"/>' + rows + extra)
SPR["plot_empty"] = plot(tilled=False)
SPR["plot_tilled"] = plot()
SPR["plot_seeded"] = plot(f'<ellipse cx="32" cy="42" rx="3.5" ry="2.5" fill="{P["sun300"]}" {S2}/><ellipse cx="22" cy="46" rx="3" ry="2" fill="{P["sun300"]}" {S2}/><ellipse cx="42" cy="46" rx="3" ry="2" fill="{P["sun300"]}" {S2}/>')
SPR["plot_sprout"] = plot(f'<path d="M32 44V32" stroke="{P["leaf700"]}" stroke-width="3" stroke-linecap="round"/>' + leaf(32, 34, -50, P["leaf300"], 10, 5) + leaf(32, 34, 50, P["leaf300"], 10, 5), wet=True)
SPR["plot_growing"] = plot(f'<path d="M32 46V18" stroke="{P["leaf700"]}" stroke-width="3.5" stroke-linecap="round"/>' + leaf(32, 38, -60, P["leaf500"], 14, 6) + leaf(32, 30, 60, P["leaf500"], 14, 6) + leaf(32, 22, -40, P["leaf300"], 11, 5) +
                          f'<ellipse cx="32" cy="16" rx="4" ry="5" fill="{P["leaf300"]}" {S2}/>', wet=True)
SPR["plot_ready"] = plot(f'<path d="M32 46V20" stroke="{P["leaf700"]}" stroke-width="3.5" stroke-linecap="round"/>' + leaf(32, 40, -60, P["leaf500"], 14, 6) + leaf(32, 32, 60, P["leaf500"], 14, 6) +
                         "".join(f'<ellipse cx="{32+8*math.cos(a):.1f}" cy="{14+8*math.sin(a):.1f}" rx="5" ry="3.2" transform="rotate({math.degrees(a):.0f} {32+8*math.cos(a):.1f} {14+8*math.sin(a):.1f})" fill="{P["pink"]}" {S2}/>' for a in [i*math.pi/3 for i in range(6)]) +
                         f'<circle cx="32" cy="14" r="5" fill="{P["sun500"]}" {S2}/>', wet=True)
SPR["plot_withered"] = plot(f'<path d="M32 46c0-8 2-14-2-20" stroke="#8a7a4a" stroke-width="3.5" fill="none" stroke-linecap="round"/>' + leaf(31, 38, -110, "#b9a76a", 12, 5) + leaf(31, 32, 120, "#b9a76a", 10, 5) +
                            f'<circle cx="28" cy="25" r="4" fill="#9a8a5a" {S2}/>')
SPR["plot_locked"] = plot(f'<rect x="4" y="28" width="56" height="32" rx="6" fill="{INK}" opacity=".45"/>'
                          f'<rect x="24" y="38" width="16" height="13" rx="3" fill="{P["sun500"]}" {S}/><path d="M27 38v-4a5 5 0 0 1 10 0v4" fill="none" {S}/>', tilled=False)

# ---------------- UI ICONS ----------------
SPR["icon_seed"] = svg(f'<path d="M32 6c12 8 18 20 16 32-2 12-10 18-16 18s-14-6-16-18C14 26 20 14 32 6z" fill="{P["soil300"]}" {S}/>'
                       f'<path d="M32 12c-2 14-2 28 0 40" stroke="{P["soil700"]}" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
                       f'<path d="M24 22q2-6 6-9" stroke="#fff" stroke-width="3" opacity=".55" fill="none" stroke-linecap="round"/>' + leaf(32, 12, 35, P["leaf500"], 12, 5))
rays = "".join(f'<path d="M{32+17*math.cos(a):.1f} {32+17*math.sin(a):.1f}L{32+27*math.cos(a):.1f} {32+27*math.sin(a):.1f}" stroke="{P["orange"]}" stroke-width="5" stroke-linecap="round"/>' for a in [i*math.pi/4 for i in range(8)])
SPR["icon_sunlight"] = svg(rays + f'<circle cx="32" cy="32" r="14" fill="{P["sun500"]}" {S}/><path d="M24 28a9 9 0 0 1 6-6" stroke="#fff" stroke-width="3" opacity=".6" fill="none" stroke-linecap="round"/>')
SPR["icon_water"] = svg(f'<path d="M32 6C22 22 14 30 14 40a18 18 0 0 0 36 0c0-10-8-18-18-34z" fill="#5cc3e8" {S}/><path d="M22 40a10 10 0 0 0 6 10" stroke="#fff" stroke-width="3.5" opacity=".7" fill="none" stroke-linecap="round"/>')
SPR["icon_health"] = svg(f'<path d="M32 56C14 44 6 34 6 22 6 14 12 8 20 8c6 0 10 4 12 8 2-4 6-8 12-8 8 0 14 6 14 14 0 12-8 22-26 34z" fill="{P["red"]}" {S}/>'
                         f'<path d="M32 50V24" stroke="{P["leaf700"]}" stroke-width="3" stroke-linecap="round"/>' + leaf(32, 34, -45, P["leaf300"], 10, 5) + leaf(32, 30, 45, P["leaf300"], 10, 5) +
                         f'<path d="M14 20q2-6 8-6" stroke="#fff" stroke-width="3" opacity=".55" fill="none" stroke-linecap="round"/>')
BTN = lambda fill: f'<circle cx="32" cy="32" r="26" fill="{fill}" {S}/><path d="M16 24a18 18 0 0 1 12-12" stroke="#fff" stroke-width="3" opacity=".45" fill="none" stroke-linecap="round"/>'
SPR["icon_play"] = svg(BTN(P["leaf500"]) + f'<path d="M26 20l18 12-18 12z" fill="{P["cream"]}" {S}/>')
SPR["icon_pause"] = svg(BTN(P["sun500"]) + f'<rect x="22" y="20" width="7" height="24" rx="2" fill="{P["cream"]}" {S2}/><rect x="35" y="20" width="7" height="24" rx="2" fill="{P["cream"]}" {S2}/>')
SPR["icon_fast"] = svg(BTN(P["orange"]) + f'<path d="M16 22l14 10-14 10zM32 22l14 10-14 10z" fill="{P["cream"]}" {S2}/>')
gear_teeth = "".join(f'<rect x="28" y="6" width="8" height="10" rx="2" transform="rotate({i*45} 32 32)" fill="{P["grey"]}" {S2}/>' for i in range(8))
SPR["icon_settings"] = svg(gear_teeth + f'<circle cx="32" cy="32" r="17" fill="{P["grey"]}" {S}/><circle cx="32" cy="32" r="6" fill="{P["cream"]}" {S}/>' + leaf(32, 26, 20, P["leaf500"], 8, 4))
SPKR = f'<path d="M10 26h10l12-10v32L20 38H10z" fill="{P["cream"]}" {S}/>'
SPR["icon_sound_on"] = svg(SPKR + f'<path d="M40 24q6 8 0 16M46 18q12 14 0 28" fill="none" {S}/>')
SPR["icon_sound_off"] = svg(SPKR + f'<path d="M40 24l14 16M54 24L40 40" fill="none" stroke="{P["red"]}" stroke-width="4.5" stroke-linecap="round"/>')
SPR["icon_upgrade"] = svg(BTN(P["leaf500"]) + f'<path d="M32 14l14 16h-8v14H26V30h-8z" fill="{P["sun300"]}" {S}/>')
SPR["icon_sell"] = svg(f'<path d="M30 8h4v26h-4z" fill="{P["soil500"]}" {S2}/><rect x="24" y="4" width="16" height="6" rx="3" fill="{P["soil700"]}" {S2}/>'
                       f'<path d="M20 34h24v8c0 10-6 16-12 18-6-2-12-8-12-18z" fill="#c0c6cc" {S}/><path d="M25 39v8" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>')
SPR["icon_lock"] = svg(f'<path d="M20 30v-8a12 12 0 0 1 24 0v8" fill="none" stroke="{P["grey"]}" stroke-width="6"/><path d="M20 30v-8a12 12 0 0 1 24 0v8" fill="none" {S}/>'
                       f'<rect x="14" y="28" width="36" height="28" rx="5" fill="{P["sun500"]}" {S}/><circle cx="32" cy="40" r="4" fill="{INK}"/><path d="M32 42v7" {S}/>')
SPR["icon_wave"] = svg(f'<path d="M16 6v54" stroke="{P["soil700"]}" stroke-width="4" stroke-linecap="round"/><path d="M16 6v54" fill="none" {S2} opacity=".0"/>'
                       f'<path d="M18 8c10-4 18 4 30 0v24c-12 4-20-4-30 0z" fill="{P["red"]}" {S}/>'
                       f'<path d="M26 14l6 8-6 4" fill="none" stroke="#fff" stroke-width="2.5" opacity=".0"/>' + leaf(33, 26, 0, P["leaf300"], 12, 5))
SPR["icon_close"] = svg(BTN(P["red"]) + f'<path d="M22 22l20 20M42 22L22 42" stroke="{P["cream"]}" stroke-width="6" stroke-linecap="round"/>')
SPR["icon_check"] = svg(BTN(P["leaf500"]) + f'<path d="M20 33l8 8 16-18" fill="none" stroke="{P["cream"]}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')
SPR["icon_back"] = svg(BTN(P["soil500"]) + f'<path d="M36 18L22 32l14 14" fill="none" stroke="{P["cream"]}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>')
SPR["icon_damage"] = svg(f'<path d="M10 54L46 12l8 0 0 8-42 36z" fill="{P["leaf100"]}" {S}/><path d="M14 50l32-36" stroke="{P["leaf500"]}" stroke-width="3"/><path d="M46 12l8 0 0 8z" fill="{P["leaf500"]}" {S2}/>')
SPR["icon_range"] = svg(f'<circle cx="32" cy="32" r="24" fill="none" stroke="{P["frost700"]}" stroke-width="4" stroke-dasharray="7 5"/><circle cx="32" cy="32" r="13" fill="{P["sky"]}" {S}/><circle cx="32" cy="32" r="4" fill="{P["red"]}" {S2}/>')
SPR["icon_speed"] = svg(f'<circle cx="32" cy="34" r="22" fill="{P["cream"]}" {S}/><path d="M32 34V20M32 34l10 6" {S} fill="none"/><rect x="27" y="6" width="10" height="6" rx="2" fill="{P["grey"]}" {S2}/><path d="M52 14l4-4" {S}/>')
SPR["icon_star"] = svg(f'<path d="M32 6l7.6 16.5 18 2-13.4 12.3 3.7 17.8L32 45.5l-15.9 9.1 3.7-17.8L6.4 24.5l18-2z" fill="{P["sun500"]}" {S}/><path d="M24 26l6-1" stroke="#fff" stroke-width="3" opacity=".6" stroke-linecap="round"/>')
SPR["icon_star_empty"] = svg(f'<path d="M32 6l7.6 16.5 18 2-13.4 12.3 3.7 17.8L32 45.5l-15.9 9.1 3.7-17.8L6.4 24.5l18-2z" fill="#d9cfb5" {S}/>')
SPR["icon_trophy"] = svg(f'<path d="M18 8h28v14c0 10-6 16-14 16S18 32 18 22z" fill="{P["sun500"]}" {S}/><path d="M18 14H8c0 10 6 14 12 14M46 14h10c0 10-6 14-12 14" fill="none" {S}/>'
                         f'<path d="M28 38h8l2 10H26z" fill="{P["sun500"]}" {S2}/><rect x="18" y="48" width="28" height="8" rx="2" fill="{P["soil500"]}" {S}/>' + leaf(32, 30, 0, P["leaf500"], 14, 6))
SPR["icon_watering_can"] = svg(f'<path d="M14 24h28v26c0 4-3 6-6 6H20c-3 0-6-2-6-6z" fill="#7fb7c9" {S}/><path d="M42 30l14-12 3 3-11 15" fill="#7fb7c9" {S}/>'
                               f'<path d="M14 30c-8 0-10 12 0 14" fill="none" {S}/><path d="M18 30v18" stroke="#fff" stroke-width="3" opacity=".5" stroke-linecap="round"/>'
                               f'<circle cx="60" cy="24" r="1.8" fill="#5cc3e8"/><circle cx="58" cy="30" r="1.8" fill="#5cc3e8"/><circle cx="62" cy="30" r="1.4" fill="#5cc3e8"/>')
SPR["icon_trowel"] = svg(f'<path d="M30 34L12 56" stroke="{P["soil500"]}" stroke-width="7" stroke-linecap="round"/><path d="M30 34L12 56" fill="none" stroke="{INK}" stroke-width="2" opacity=".0"/>'
                         f'<path d="M28 36c-2-10 6-24 26-30-4 20-16 30-26 30z" fill="#c0c6cc" {S}/><path d="M36 26l12-12" stroke="#fff" stroke-width="2.5" opacity=".6" stroke-linecap="round"/>')
SPR["icon_home"] = svg(BTN(P["leaf700"]) + f'<path d="M16 32l16-14 16 14M21 28v16h22V28" fill="{P["cream"]}" {S}/><rect x="28" y="34" width="8" height="10" fill="{P["soil500"]}" {S2}/>')
SPR["icon_garden"] = svg(BTN(P["leaf300"]) + f'<path d="M32 46V26" stroke="{P["leaf700"]}" stroke-width="4" stroke-linecap="round"/>' + leaf(32, 38, -55, P["leaf500"], 14, 7) + leaf(32, 32, 55, P["leaf500"], 14, 7) +
                         f'<circle cx="32" cy="22" r="6" fill="{P["pink"]}" {S2}/><circle cx="32" cy="22" r="2.4" fill="{P["sun500"]}"/>')
SPR["icon_map"] = svg(f'<path d="M8 14l16-6 16 6 16-6v42l-16 6-16-6-16 6z" fill="{P["cream"]}" {S}/><path d="M24 8v42M40 14v42" stroke="{INK}" stroke-width="2" opacity=".5"/>'
                      f'<path d="M12 40q8-14 16-6t16-12" fill="none" stroke="{P["red"]}" stroke-width="3" stroke-dasharray="4 4" stroke-linecap="round"/><path d="M46 18l4 4M50 18l-4 4" stroke="{P["red"]}" stroke-width="3" stroke-linecap="round"/>')

# Favicon: seed sprouting in a pot (reuse thornling mini? simple)
SPR["favicon"] = svg(f'<rect width="64" height="64" rx="14" fill="{P["leaf700"]}"/>' + leaf(32, 40, -40, P["leaf300"], 22, 10) + leaf(32, 40, 40, P["leaf500"], 22, 10) +
                     f'<path d="M18 40h28l-4 18H22z" fill="{P["pot"]}" {S}/><rect x="15" y="36" width="34" height="7" rx="2" fill="{P["potrim"]}" {S}/>')

GROUPS = [
    ("Towers", [k for k in SPR if k.startswith("tower_")]),
    ("Enemies", [k for k in SPR if k.startswith(("enemy_", "boss_"))]),
    ("Projectiles and effects", [k for k in SPR if k.startswith(("proj_", "fx_"))]),
    ("Map tiles", [k for k in SPR if k.startswith("tile_")]),
    ("Garden plots", [k for k in SPR if k.startswith("plot_")]),
    ("UI icons", [k for k in SPR if k.startswith("icon_")] + ["favicon"]),
]

# ---- id alignment with game data ids ----
RENAME = {"tower_sunburst": "tower_sunburst_daisy", "tower_pinecone": "tower_pinecone_mortar", "tower_spore": "tower_spore_puffer",
          "enemy_snail": "enemy_garden_snail", "boss_moleking": "enemy_mole"}
for a, b in RENAME.items():
    SPR[b] = SPR.pop(a)
# generic plot stages are ui_ (garden UI); per-species plot_<id>_0..3 built below
for k in [k for k in list(SPR) if k.startswith("plot_")]:
    SPR["ui_" + k] = SPR.pop(k)

def inner(s):
    return s[s.index(">")+1:-6]

TOWER_IDS = ["thornling", "sunburst_daisy", "frostmint", "snapjaw", "pinecone_mortar", "spore_puffer"]
TINT = {"thornling": P["leaf500"], "sunburst_daisy": P["sun500"], "frostmint": P["frost"], "snapjaw": P["pink"], "pinecone_mortar": P["soil500"], "spore_puffer": P["spore"]}
for t in TOWER_IDS:
    c = TINT[t]
    SPR[f"plot_{t}_0"] = inner_svg = svg(inner(SPR["ui_plot_seeded"]))
    SPR[f"plot_{t}_1"] = svg(inner(SPR["ui_plot_sprout"]))
    SPR[f"plot_{t}_2"] = svg(inner(SPR["ui_plot_growing"]).replace(f'<ellipse cx="32" cy="16" rx="4" ry="5" fill="{P["leaf300"]}"', f'<ellipse cx="32" cy="16" rx="5" ry="6" fill="{c}"'))
    SPR[f"plot_{t}_3"] = svg(inner(SPR["ui_plot_tilled"]) + f'<svg x="10" y="-2" width="44" height="44" viewBox="0 0 64 64">{inner(SPR["tower_"+t])}</svg>')
    # seed packet
    SPR[f"ui_packet_{t}"] = svg(f'<path d="M12 6h40v52H12z" fill="{P["cream"]}" {S}/><path d="M12 6h40v8H12z" fill="{c}" {S2}/>'
                                f'<path d="M12 14l4 2 4-2 4 2 4-2 4 2 4-2 4 2 4-2 4 2 4-2" fill="none" {S2}/>'
                                f'<svg x="14" y="16" width="36" height="36" viewBox="0 0 64 64">{inner(SPR["tower_"+t])}</svg>'
                                f'<rect x="12" y="50" width="40" height="8" fill="{c}" {S2}/>')

SPR["building_rain_barrel"] = svg(SHADOW +
    f'<path d="M14 18h36l-2 38c0 2-2 3-4 3H20c-2 0-4-1-4-3z" fill="{P["soil500"]}" {S}/>'
    f'<path d="M15 28h34M15.5 46h33" stroke="{P["grey"]}" stroke-width="4"/><path d="M15 28h34M15.5 46h33" stroke="{INK}" stroke-width="1" opacity=".5"/>'
    f'<path d="M24 20v36M40 20v36" stroke="{P["soil700"]}" stroke-width="2" opacity=".6"/>'
    f'<ellipse cx="32" cy="18" rx="18" ry="5" fill="#5cc3e8" {S}/><path d="M24 17q4-2 8 0" stroke="#fff" stroke-width="2" opacity=".7" fill="none" stroke-linecap="round"/>'
    f'<path d="M48 38h8v4h-3v3" fill="{P["grey"]}" {S2}/>')

GROUPS = [
    ("Towers", [k for k in SPR if k.startswith("tower_")]),
    ("Enemies", [k for k in SPR if k.startswith("enemy_")]),
    ("Projectiles and effects", [k for k in SPR if k.startswith(("proj_", "fx_"))]),
    ("Map tiles", [k for k in SPR if k.startswith("tile_")]),
    ("Garden: generic plot stages", [k for k in SPR if k.startswith("ui_plot_")]),
    ("Garden: per-tower growth (plot_id_0..3)", [k for k in SPR if k.startswith("plot_")]),
    ("Garden: seed packets and buildings", [k for k in SPR if k.startswith(("ui_packet_", "building_"))]),
    ("UI icons", [k for k in SPR if k.startswith("icon_")] + ["favicon"]),
]

# ---- path pieces (drawn over grass). Directions: n,e,s,w ----
PT = {"n": (32, 0), "s": (32, 64), "e": (64, 32), "w": (0, 32)}
GRASS = SPR["tile_grass"][SPR["tile_grass"].index(">")+1:-6]
def path_tile(*dirs):
    pts = [PT[d] for d in dirs]
    if len(pts) == 2:
        d = f"M{pts[0][0]} {pts[0][1]}L32 32L{pts[1][0]} {pts[1][1]}"
    else:
        d = "".join(f"M32 32L{x} {y}" for x, y in pts)
    pebbles = "".join(f'<ellipse cx="{x}" cy="{y}" rx="2.2" ry="1.6" fill="{P["soil500"]}" opacity=".6"/>' for x, y in [(26, 28), (38, 37), (30, 40)])
    return svg(GRASS + f'<path d="{d}" fill="none" stroke="{P["soil700"]}" stroke-width="46" stroke-linejoin="round" stroke-linecap="square" opacity=".55"/>'
               f'<path d="{d}" fill="none" stroke="{P["soil300"]}" stroke-width="40" stroke-linejoin="round" stroke-linecap="square"/>' + pebbles)
for name, dirs in {"h": "we", "v": "ns", "ne": "ne", "nw": "nw", "se": "se", "sw": "sw",
                   "t_n": "wen", "t_s": "wes", "t_e": "nse", "t_w": "nsw", "cross": "nesw"}.items():
    SPR[f"tile_path_{name}"] = path_tile(*dirs)
SPR["tile_path_start"] = svg(  # pest burrow overlay, transparent background, put on a path tile
    f'<ellipse cx="32" cy="36" rx="22" ry="14" fill="{P["soil500"]}" {S}/>'
    f'<ellipse cx="32" cy="38" rx="14" ry="8" fill="{P["soil900"]}" {S2}/>'
    f'<circle cx="27" cy="37" r="1.8" fill="#ffd34d"/><circle cx="35" cy="37" r="1.8" fill="#ffd34d"/>'
    f'<circle cx="14" cy="26" r="3" fill="{P["soil500"]}" {S2}/><circle cx="50" cy="24" r="2.4" fill="{P["soil500"]}" {S2}/>')
SPR["tile_path_end"] = svg(  # garden gate overlay; pests reaching it cost a heart
    f'<path d="M10 54V22M54 54V22" stroke="{P["soil700"]}" stroke-width="6" stroke-linecap="round"/><path d="M10 54V22M54 54V22" fill="none" {S} opacity=".0"/>'
    + "".join(f'<path d="M{x} 54V28l4-4 4 4v26z" fill="#e8c48a" {S2}/>' for x in (14, 23, 32, 41))
    + f'<path d="M12 34h40M12 48h40" stroke="#c9a064" stroke-width="4"/><path d="M12 34h40M12 48h40" fill="none" stroke="{INK}" stroke-width="1" opacity=".5"/>'
    f'<path d="M32 22c-6-6-12-2-10 3 1 3 6 6 10 9 4-3 9-6 10-9 2-5-4-9-10-3z" fill="{P["red"]}" {S2}/>')

GROUPS[3] = ("Map tiles", [k for k in SPR if k.startswith("tile_")])

# ---- start/end as full tiles: path stub from centre toward <dir>, plus burrow or gate ----
_burrow = inner(SPR.pop("tile_path_start")); _gate = inner(SPR.pop("tile_path_end"))
def stub(dirn):
    x, y = PT[dirn]
    d = f"M32 32L{x} {y}"
    return (GRASS + f'<path d="{d}" fill="none" stroke="{P["soil700"]}" stroke-width="46" stroke-linecap="round" opacity=".55"/>'
            f'<path d="{d}" fill="none" stroke="{P["soil300"]}" stroke-width="40" stroke-linecap="round"/>')
for dn in "nesw":
    SPR[f"tile_path_start_{dn}"] = svg(stub(dn) + _burrow)
    SPR[f"tile_path_end_{dn}"] = svg(stub(dn) + _gate)
GROUPS[3] = ("Map tiles", [k for k in SPR if k.startswith("tile_")])

# ---- clearer start/end (v2) ----
_burrow2 = (
    "".join(f'<circle cx="{32+21*math.cos(a):.1f}" cy="{36+12*math.sin(a):.1f}" r="5" fill="{P["soil500"]}" {S2}/>' for a in [i*math.pi/5 for i in range(10)])
    + f'<ellipse cx="32" cy="36" rx="19" ry="11" fill="{P["soil700"]}" {S}/>'
    f'<ellipse cx="32" cy="38" rx="14" ry="7.5" fill="#120a05"/>'
    f'<ellipse cx="26" cy="37" rx="2.6" ry="2" fill="#ffd34d"/><ellipse cx="38" cy="37" rx="2.6" ry="2" fill="#ffd34d"/>'
    f'<path d="M23 34l5 1.5M41 34l-5 1.5" stroke="#ffd34d" stroke-width="1.5" stroke-linecap="round"/>'
    # warning sign
    f'<path d="M54 30V8" stroke="{P["soil700"]}" stroke-width="3.5" stroke-linecap="round"/>'
    f'<path d="M54 2l9 15H45z" fill="{P["sun500"]}" {S2}/><path d="M54 7v5" stroke="{INK}" stroke-width="2.5" stroke-linecap="round"/><circle cx="54" cy="14.6" r="1.3" fill="{INK}"/>')
_gate2 = (
    f'<path d="M8 56V26M56 56V26" stroke="{P["soil700"]}" stroke-width="6" stroke-linecap="round"/>'
    + "".join(f'<path d="M{x} 56V34l4-4 4 4v22z" fill="#e8c48a" {S2}/>' for x in (12, 21, 30, 39, 48) if x < 50)
    + f'<path d="M10 40h44M10 52h44" stroke="#c9a064" stroke-width="4"/>'
    f'<path d="M8 28Q32 6 56 28" fill="none" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="round"/>'
    + "".join(f'<circle cx="{x}" cy="{y}" r="2.6" fill="{c}" {S2}/>' for x, y, c in [(13, 22, P["pink"]), (24, 15, P["sun500"]), (40, 15, P["pink"]), (51, 22, P["sun500"])])
    + f'<path d="M32 26c-7-8-16-3-13 4 2 4 8 8 13 12 5-4 11-8 13-12 3-7-6-12-13-4z" fill="{P["red"]}" {S}/>'
    f'<path d="M24 28q1-3 4-3" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>')
for dn in "nesw":
    SPR[f"tile_path_start_{dn}"] = svg(stub(dn) + _burrow2)
    SPR[f"tile_path_end_{dn}"] = svg(stub(dn) + _gate2)

# ================= TERRAIN SETS (autotile on grass) =================
# variant naming: full; n/e/s/w = grass on that side; outer_xy = convex corner (grass on x and y sides);
# inner_xy = concave corner (only a small grass notch in that corner); single = isolated patch.
SHAPES = {
 "full": ("M0 0H64V64H0z", ""),
 "n": ("M0 12H64V64H0z", "M0 12H64"), "s": ("M0 0H64V52H0z", "M0 52H64"),
 "e": ("M0 0H52V64H0z", "M52 0V64"), "w": ("M12 0H64V64H12z", "M12 0V64"),
 "outer_ne": ("M0 12H38A14 14 0 0 1 52 26V64H0z", "M0 12H38A14 14 0 0 1 52 26V64"),
 "outer_nw": ("M64 12H26A14 14 0 0 0 12 26V64H64z", "M64 12H26A14 14 0 0 0 12 26V64"),
 "outer_se": ("M0 52H38A14 14 0 0 0 52 38V0H0z", "M0 52H38A14 14 0 0 0 52 38V0"),
 "outer_sw": ("M64 52H26A14 14 0 0 1 12 38V0H64z", "M64 52H26A14 14 0 0 1 12 38V0"),
 "inner_ne": ("M0 0H52A12 12 0 0 0 64 12V64H0z", "M52 0A12 12 0 0 0 64 12"),
 "inner_nw": ("M12 0H64V64H0V12A12 12 0 0 0 12 0z", "M0 12A12 12 0 0 0 12 0"),
 "inner_se": ("M0 0H64V52A12 12 0 0 0 52 64H0z", "M64 52A12 12 0 0 0 52 64"),
 "inner_sw": ("M0 0H64V64H12A12 12 0 0 0 0 52z", "M12 64A12 12 0 0 0 0 52"),
 "single": ("M14 18Q32 6 50 16Q60 32 50 48Q32 60 14 48Q4 32 14 18z", "M14 18Q32 6 50 16Q60 32 50 48Q32 60 14 48Q4 32 14 18z"),
}
import random
def _tex(kind):
    rnd = random.Random(kind)
    if kind == "water":
        return "".join(f'<path d="M{x} {y}q4-3 8 0t8 0" fill="none" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>' for x, y in [(6,20),(34,10),(20,40),(40,52),(44,30),(4,56)])
    if kind == "sand":
        return "".join(f'<circle cx="{rnd.randint(2,62)}" cy="{rnd.randint(2,62)}" r="{rnd.choice([0.9,1.2,1.5])}" fill="#c9a865" opacity=".7"/>' for _ in range(22)) + \
               f'<path d="M40 44l3-2 2 3-3 1z" fill="#fff" opacity=".8"/>'
    if kind == "stone":
        cells = [(0,0,22,18),(22,0,22,14),(44,0,20,20),(0,18,16,22),(16,14,24,20),(40,20,24,18),(0,40,24,24),(24,34,18,16),(42,38,22,26),(24,50,18,14)]
        return "".join(f'<rect x="{x+1.5}" y="{y+1.5}" width="{w-3}" height="{h-3}" rx="4" fill="{rnd.choice(["#c4beb0","#b3ad9f","#cfc9bb"])}" stroke="#8d877a" stroke-width="1.5"/>' for x, y, w, h in cells)
TER = {"water": ("#5cc3e8", "#3a9cc4", "#fff"), "sand": ("#f0d79a", "#c9a865", None), "stone": ("#a8a294", "#6f6a5f", None)}
for kind, (fill, edge, foam) in TER.items():
    for v, (reg, shore) in SHAPES.items():
        cid = f"pitclip_{kind}_{v}"
        body = GRASS + f'<defs><clipPath id="{cid}"><path d="{reg}"/></clipPath></defs><path d="{reg}" fill="{fill}"/><g clip-path="url(#{cid})">{_tex(kind)}</g>'
        if shore:
            body += f'<path d="{shore}" fill="none" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="square" opacity=".6"/>'
            body += f'<path d="{shore}" fill="none" stroke="{edge}" stroke-width="2.5" stroke-linecap="square"/>'
            if foam:
                body += f'<g clip-path="url(#{cid})"><path d="{shore}" fill="none" stroke="{foam}" stroke-width="7" opacity=".45"/></g>'
        SPR[f"tile_{kind}_{v}"] = svg(body)
SPR.pop("tile_water", None)

# ================= DECOR (full tiles on grass; block building) =================
SPR["tile_tree"] = svg(GRASS + '<ellipse cx="34" cy="56" rx="20" ry="5" fill="#000" opacity=".2"/>' +
    f'<path d="M28 58V40h8v18z" fill="{P["soil500"]}" {S}/>'
    f'<path d="M32 4c12 0 22 8 22 18 0 4-2 7-4 9 3 3 3 10-3 13-4 2-10 1-15 0-5 1-11 2-15 0-6-3-6-10-3-13-2-2-4-5-4-9 0-10 10-18 22-18z" fill="{P["leaf700"]}" {S}/>'
    f'<path d="M18 14q6-7 16-7M44 26q4 4 2 10" stroke="{P["leaf300"]}" stroke-width="3" opacity=".7" fill="none" stroke-linecap="round"/>'
    f'<circle cx="24" cy="28" r="2.6" fill="{P["red"]}" {S2}/><circle cx="40" cy="18" r="2.6" fill="{P["red"]}" {S2}/><circle cx="36" cy="34" r="2.6" fill="{P["red"]}" {S2}/>')
SPR["tile_bush"] = svg(GRASS + '<ellipse cx="32" cy="52" rx="22" ry="5" fill="#000" opacity=".18"/>' +
    f'<path d="M10 48c-4-8 2-16 10-14 0-8 10-12 16-6 6-4 16 0 14 8 6 2 8 10 2 14z" fill="{P["leaf500"]}" {S}/>'
    f'<path d="M18 38q4-4 8-3M34 30q5-2 8 2" stroke="{P["leaf100"]}" stroke-width="2.5" opacity=".7" fill="none" stroke-linecap="round"/>'
    f'<circle cx="22" cy="44" r="2" fill="{P["pink"]}"/><circle cx="40" cy="40" r="2" fill="{P["pink"]}"/><circle cx="31" cy="46" r="2" fill="{P["sun500"]}"/>')
SPR["tile_stump"] = svg(GRASS + '<ellipse cx="32" cy="50" rx="18" ry="5" fill="#000" opacity=".18"/>' +
    f'<path d="M16 30v14c0 5 7 8 16 8s16-3 16-8V30z" fill="{P["soil500"]}" {S}/>'
    f'<ellipse cx="32" cy="30" rx="16" ry="7" fill="#e8c48a" {S}/><ellipse cx="32" cy="30" rx="9" ry="3.6" fill="none" stroke="#c9a064" stroke-width="1.6"/><ellipse cx="32" cy="30" rx="3.5" ry="1.4" fill="none" stroke="#c9a064" stroke-width="1.6"/>'
    + leaf(46, 44, 40, P["leaf300"], 10, 4))
SPR["tile_log"] = svg(GRASS + '<ellipse cx="32" cy="46" rx="26" ry="5" fill="#000" opacity=".18"/>' +
    f'<path d="M12 26h40v18H12z" fill="{P["soil500"]}" {S}/><path d="M16 32h26M20 38h28" stroke="{P["soil700"]}" stroke-width="1.8" stroke-linecap="round"/>'
    f'<ellipse cx="12" cy="35" rx="5" ry="9" fill="#e8c48a" {S}/><ellipse cx="12" cy="35" rx="2" ry="4" fill="none" stroke="#c9a064" stroke-width="1.5"/>'
    f'<path d="M40 26c2-4 6-4 8-1" fill="{P["leaf300"]}" {S2}/>')
SPR["tile_tallgrass"] = svg(GRASS + "".join(
    f'<path d="M{x} {y}q-3-12 -6-16M{x} {y}q0-14 2-20M{x} {y}q4-10 8-14" fill="none" stroke="{c}" stroke-width="3" stroke-linecap="round"/>'
    for x, y, c in [(16, 30, P["leaf700"]), (40, 26, P["leaf700"]), (28, 50, P["leaf300"]), (52, 54, P["leaf300"]), (10, 58, P["leaf700"])]))
SPR["tile_mushrooms"] = svg(GRASS + "".join(
    f'<path d="M{x-2} {y}v-{h}h4v{h}z" fill="{P["cream"]}" {S2}/><path d="M{x-r} {y-h}a{r} {r*0.8} 0 0 1 {2*r} 0z" fill="{P["red"]}" {S2}/><circle cx="{x-r/3:.1f}" cy="{y-h-r/3:.1f}" r="1.4" fill="#fff"/>'
    for x, y, h, r in [(22, 44, 8, 8), (40, 50, 6, 6), (34, 30, 5, 5)]))
SPR["tile_flowerbed"] = svg(GRASS + f'<rect x="6" y="14" width="52" height="40" rx="8" fill="{P["soil700"]}" {S}/>' + "".join(
    f'<path d="M{x} {y+8}v-8" stroke="{P["leaf700"]}" stroke-width="2"/>' + "".join(f'<circle cx="{x+3*math.cos(a):.1f}" cy="{y+3*math.sin(a):.1f}" r="2.2" fill="{c}"/>' for a in [i*math.pi/2.5 for i in range(5)]) + f'<circle cx="{x}" cy="{y}" r="1.6" fill="{P["sun500"]}"/>'
    for x, y, c in [(16, 24, P["pink"]), (32, 22, "#fff"), (48, 24, P["spore300"]), (22, 40, "#fff"), (40, 40, P["pink"])]))
SPR["tile_pebbles"] = svg(GRASS + "".join(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*0.7:.1f}" fill="#c4beb0" {S2}/>' for x, y, r in [(18, 22, 5), (40, 18, 3.5), (30, 42, 6), (50, 48, 4), (14, 50, 3)]))
SPR["tile_boulders"] = svg(GRASS + f'<path d="M6 50c-2-10 4-18 14-18 4-8 16-10 22-2 10-2 18 6 16 16 0 4-3 6-6 6H12c-3 0-6-1-6-2z" fill="#b5b0a4" {S}/>'
    f'<path d="M20 32c4 0 8 4 8 10M42 30c-4 4-4 10-2 14" stroke="{INK}" stroke-width="1.8" fill="none" opacity=".5"/><path d="M14 40q3-5 8-5M30 28q6-3 10 0" stroke="#fff" stroke-width="2.5" opacity=".5" fill="none" stroke-linecap="round"/>')
WATERBG = inner(SPR["tile_water_full"])
SPR["tile_lilypad"] = svg(WATERBG + f'<path d="M32 30L46 26A16 12 0 1 1 44 22z" fill="{P["leaf500"]}" {S}/>'
    f'<path d="M14 48a8 6 0 1 1 6 4l-4-6z" fill="{P["leaf300"]}" {S2}/><circle cx="36" cy="34" r="3" fill="{P["pink"]}" {S2}/>')
def bridge(vertical):
    planks = "".join(f'<rect x="{6 if not vertical else y}" y="{y if not vertical else 6}" width="{52 if not vertical else 6}" height="{6 if not vertical else 52}" fill="#d9a865" {S2}/>' for y in range(10, 58, 8)) if False else ""
    if not vertical:
        planks = "".join(f'<rect x="{x}" y="12" width="7" height="40" rx="1" fill="#d9a865" {S2}/>' for x in range(0, 64, 8))
        rails = f'<path d="M0 12H64M0 52H64" stroke="{P["soil700"]}" stroke-width="4"/>'
    else:
        planks = "".join(f'<rect x="12" y="{y}" width="40" height="7" rx="1" fill="#d9a865" {S2}/>' for y in range(0, 64, 8))
        rails = f'<path d="M12 0V64M52 0V64" stroke="{P["soil700"]}" stroke-width="4"/>'
    return svg(WATERBG + planks + rails)
SPR["tile_bridge_h"] = bridge(False)
SPR["tile_bridge_v"] = bridge(True)

GROUPS[3] = ("Map tiles: grass, path, decor", [k for k in SPR if k.startswith("tile_") and not any(k.startswith(f"tile_{t}_") for t in TER)])
GROUPS.insert(4, ("Terrain sets: water, sand, stone (edges blend into grass)", [k for k in SPR if any(k.startswith(f"tile_{t}_") for t in TER)]))

# ---- v2 terrain: 4-bit neighbour mask scheme requested by the build (tile_<kind>_<mask>, mask = same-terrain sides in n,e,s,w order) ----
for k in [k for k in list(SPR) if any(k.startswith(f"tile_{t}_") for t in TER) and k.split("_", 2)[2] in SHAPES]:
    SPR.pop(k)
def mask_region(mask):
    I, O, R = 12, 10, 14
    t = -O if "n" in mask else I; b = 64 + O if "s" in mask else 64 - I
    l = -O if "w" in mask else I; r = 64 + O if "e" in mask else 64 - I
    rtl = R if ("n" not in mask and "w" not in mask) else 0
    rtr = R if ("n" not in mask and "e" not in mask) else 0
    rbr = R if ("s" not in mask and "e" not in mask) else 0
    rbl = R if ("s" not in mask and "w" not in mask) else 0
    if not mask:  # isolated: a soft blob
        return SHAPES["single"][0]
    return (f"M{l+rtl} {t}H{r-rtr}" + (f"A{rtr} {rtr} 0 0 1 {r} {t+rtr}" if rtr else "") +
            f"V{b-rbr}" + (f"A{rbr} {rbr} 0 0 1 {r-rbr} {b}" if rbr else "") +
            f"H{l+rbl}" + (f"A{rbl} {rbl} 0 0 1 {l} {b-rbl}" if rbl else "") +
            f"V{t+rtl}" + (f"A{rtl} {rtl} 0 0 1 {l+rtl} {t}" if rtl else "") + "z")
from itertools import product
MASKS = ["".join(d for d, on in zip("nesw", bits) if on) for bits in product([0, 1], repeat=4)]
for kind, (fill, edge, foam) in TER.items():
    for m in MASKS:
        reg = mask_region(m)
        cid = f"pitclip_{kind}_{m or 'x'}"
        body = GRASS + f'<defs><clipPath id="{cid}"><path d="{reg}"/></clipPath></defs><path d="{reg}" fill="{fill}"/><g clip-path="url(#{cid})">{_tex(kind)}</g>'
        if m != "nesw":
            body += f'<path d="{reg}" fill="none" stroke="{P["leaf700"]}" stroke-width="5" opacity=".6"/><path d="{reg}" fill="none" stroke="{edge}" stroke-width="2.5"/>'
            if foam:
                body += f'<g clip-path="url(#{cid})"><path d="{reg}" fill="none" stroke="{foam}" stroke-width="7" opacity=".45"/></g>'
        SPR[f"tile_{kind}_{m or 'none'}"] = svg(body)
    SPR[f"tile_{kind}"] = SPR[f"tile_{kind}_nesw"]
GROUPS[3] = ("Map tiles: grass, path, decor", [k for k in SPR if k.startswith("tile_") and not any(k == f"tile_{t}" or k.startswith(f"tile_{t}_") for t in TER)])
GROUPS[4] = ("Terrain sets: tile_<water|sand|stone>_<mask> (mask = sides touching the same terrain, n,e,s,w order)", [k for k in SPR if any(k == f"tile_{t}" or k.startswith(f"tile_{t}_") for t in TER)])

# ---- inner-corner notches: transparent overlays. Draw tile_<kind>_notch_<c> on top when both sides next to corner c are the same terrain but the diagonal is not ----
NOTCH = {"ne": ("M52 0A12 12 0 0 0 64 12V0z", "M52 0A12 12 0 0 0 64 12"),
         "nw": ("M0 12A12 12 0 0 0 12 0H0z", "M0 12A12 12 0 0 0 12 0"),
         "se": ("M64 52A12 12 0 0 0 52 64H64z", "M64 52A12 12 0 0 0 52 64"),
         "sw": ("M12 64A12 12 0 0 0 0 52V64z", "M12 64A12 12 0 0 0 0 52")}
for kind, (fill, edge, foam) in TER.items():
    for c, (reg, arc) in NOTCH.items():
        body = (f'<path d="{reg}" fill="{P["leaf500"]}"/><path d="{reg}" fill="{P["leaf300"]}" opacity=".25"/>'
                f'<path d="{arc}" fill="none" stroke="{P["leaf700"]}" stroke-width="5" opacity=".6"/><path d="{arc}" fill="none" stroke="{edge}" stroke-width="2.5"/>')
        if foam:
            body += f'<path d="{arc}" fill="none" stroke="{foam}" stroke-width="3" opacity=".45" transform="translate({-2 if "e" in c else 2} {2 if "n" in c else -2})"/>'
        SPR[f"tile_{kind}_notch_{c}"] = svg(body)
GROUPS[4] = (GROUPS[4][0], [k for k in SPR if any(k == f"tile_{t}" or k.startswith(f"tile_{t}_") for t in TER)])

# ---- bridges v2: water under the bridge uses the same mask shapes as the stream; banks show path dirt under the planks ----
def bridge2(vertical, m):
    fill, edge, foam = TER["water"]
    reg = mask_region(m)
    cid = f"pitclip_bridge_{'v' if vertical else 'h'}_{m or 'x'}"
    band = "M32 -10V74" if vertical else "M-10 32H74"
    body = GRASS + (f'<path d="{band}" stroke="{P["soil700"]}" stroke-width="46" opacity=".55"/><path d="{band}" stroke="{P["soil300"]}" stroke-width="40"/>')
    body += f'<defs><clipPath id="{cid}"><path d="{reg}"/></clipPath></defs><path d="{reg}" fill="{fill}"/><g clip-path="url(#{cid})">{_tex("water")}</g>'
    if m != "nesw":
        body += f'<path d="{reg}" fill="none" stroke="{P["leaf700"]}" stroke-width="5" opacity=".6"/><path d="{reg}" fill="none" stroke="{edge}" stroke-width="2.5"/>'
        body += f'<g clip-path="url(#{cid})"><path d="{reg}" fill="none" stroke="{foam}" stroke-width="7" opacity=".45"/></g>'
    body += '<ellipse cx="32" cy="32" rx="30" ry="22" fill="#000" opacity=".12"/>' if not vertical else '<ellipse cx="32" cy="32" rx="22" ry="30" fill="#000" opacity=".12"/>'
    if not vertical:
        body += "".join(f'<rect x="{x}" y="14" width="7" height="36" rx="1" fill="#d9a865" {S2}/>' for x in range(1, 64, 8))
        body += f'<path d="M0 14H64M0 50H64" stroke="{P["soil700"]}" stroke-width="4"/>' + "".join(f'<rect x="{x}" y="9" width="5" height="10" rx="1" fill="{P["soil700"]}" {S2}/><rect x="{x}" y="45" width="5" height="10" rx="1" fill="{P["soil700"]}" {S2}/>' for x, side in ((2, "w"), (57, "e")) if side not in m)
    else:
        body += "".join(f'<rect x="14" y="{y}" width="36" height="7" rx="1" fill="#d9a865" {S2}/>' for y in range(1, 64, 8))
        body += f'<path d="M14 0V64M50 0V64" stroke="{P["soil700"]}" stroke-width="4"/>' + "".join(f'<rect x="9" y="{y}" width="10" height="5" rx="1" fill="{P["soil700"]}" {S2}/><rect x="45" y="{y}" width="10" height="5" rx="1" fill="{P["soil700"]}" {S2}/>' for y, side in ((2, "n"), (57, "s")) if side not in m)
    return svg(body)
for m in MASKS:
    SPR[f"tile_bridge_h_{m or 'none'}"] = bridge2(False, m)
    SPR[f"tile_bridge_v_{m or 'none'}"] = bridge2(True, m)
SPR["tile_bridge_h"] = SPR["tile_bridge_h_ns"]
SPR["tile_bridge_v"] = SPR["tile_bridge_v_ew"]
GROUPS[3] = ("Map tiles: grass, path, decor", [k for k in SPR if k.startswith("tile_") and not any(k == f"tile_{t}" or k.startswith(f"tile_{t}_") for t in TER) and not k.startswith("tile_bridge_")] + ["tile_bridge_h", "tile_bridge_v"])
GROUPS.insert(5, ("Bridges: tile_bridge_<h|v>_<water mask>", [k for k in SPR if k.startswith("tile_bridge_") and k.count("_") == 3]))

# ---- end v3: fenced veggie patch (what the pests are after) ----
def _carrot(x, y):
    return (f'<path d="M{x} {y}l-3-8M{x} {y}l0-9M{x} {y}l3-8" stroke="{P["leaf500"]}" stroke-width="3" stroke-linecap="round"/>'
            f'<path d="M{x-3.5} {y}h7l-3.5 5z" fill="{P["orange"]}" {S2}/>')
_veg = (
    f'<rect x="6" y="22" width="52" height="34" rx="6" fill="{P["soil700"]}" {S}/>'
    f'<path d="M10 34h44M10 46h44" stroke="{P["soil900"]}" stroke-width="2" opacity=".4" stroke-linecap="round"/>'
    + _carrot(16, 34) + _carrot(48, 34) + _carrot(16, 50) + _carrot(48, 50) +
    # cabbage
    f'<circle cx="32" cy="40" r="11" fill="{P["leaf300"]}" {S}/>'
    f'<path d="M24 36q8 8 16 0M26 44q6-10 12 0" fill="none" stroke="{P["leaf700"]}" stroke-width="2" stroke-linecap="round"/>'
    f'<path d="M27 34q3-3 7-2" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>'
    # picket fence along the top edge
    + "".join(f'<path d="M{x} 26V14l3-3 3 3v12z" fill="#e8c48a" {S2}/>' for x in (6, 15, 24, 34, 43, 52))
    + f'<path d="M6 18H58" stroke="#c9a064" stroke-width="3"/>')
for dn in "nesw":
    SPR[f"tile_path_end_{dn}"] = svg(stub(dn) + _veg)

# ---- end v4: wooden raised veggie bed (cabbage, carrots, tomato plant) ----
def _carrot2(x, y):
    return (f'<path d="M{x} {y}l-3-7M{x} {y}l0-8M{x} {y}l3-7" stroke="{P["leaf500"]}" stroke-width="2.6" stroke-linecap="round"/>'
            f'<ellipse cx="{x}" cy="{y+1}" rx="3.2" ry="2.2" fill="{P["orange"]}" {S2}/>')
_bed = (f'<ellipse cx="32" cy="57" rx="27" ry="4" fill="#000" opacity=".2"/>'
  f'<path d="M6 32h52v18c0 3-2 5-5 5H11c-3 0-5-2-5-5z" fill="#c98a4b" {S}/>'
  f'<path d="M6 43h52" stroke="{P["soil700"]}" stroke-width="2"/><path d="M14 35v18M50 35v18" stroke="{P["soil700"]}" stroke-width="1.6" opacity=".5"/>'
  f'<path d="M8 37h10" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>'
  f'<path d="M6 32l3-8h46l3 8z" fill="{P["soil700"]}" {S}/>'
  + _carrot2(13, 27) + _carrot2(51, 27) + _carrot2(36, 29) +
  f'<path d="M45 27V6" stroke="{P["soil500"]}" stroke-width="2.5" stroke-linecap="round"/>'
  + leaf(45, 20, -50, P["leaf500"], 9, 4) + leaf(45, 14, 50, P["leaf500"], 9, 4) +
  f'<circle cx="41" cy="13" r="4.5" fill="{P["red"]}" {S2}/><circle cx="49.5" cy="20" r="4" fill="{P["red"]}" {S2}/>'
  f'<circle cx="24" cy="23" r="10" fill="{P["leaf300"]}" {S}/><path d="M17 20q7 7 14 0M19 27q5-8 10 0" fill="none" stroke="{P["leaf700"]}" stroke-width="2" stroke-linecap="round"/>'
  f'<path d="M19 18q3-3 6-2" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>')
for dn in "nesw":
    SPR[f"tile_path_end_{dn}"] = svg(stub(dn) + _bed)

# ---- end v5: centre the bed on the path (path band is y12..52 / x12..52) ----
_bed5 = (f'<ellipse cx="32" cy="52" rx="27" ry="4" fill="#000" opacity=".2"/>'
  f'<path d="M6 28h52v18c0 3-2 5-5 5H11c-3 0-5-2-5-5z" fill="#c98a4b" {S}/>'
  f'<path d="M6 39h52" stroke="{P["soil700"]}" stroke-width="2"/><path d="M14 31v18M50 31v18" stroke="{P["soil700"]}" stroke-width="1.6" opacity=".5"/>'
  f'<path d="M9 33h10" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>'
  f'<path d="M6 28l3-8h46l3 8z" fill="{P["soil700"]}" {S}/>'
  + _carrot2(13, 23) + _carrot2(51, 23) +
  f'<path d="M42 24V5" stroke="{P["soil500"]}" stroke-width="2.5" stroke-linecap="round"/>'
  + leaf(42, 17, -50, P["leaf500"], 8, 4) + leaf(42, 12, 50, P["leaf500"], 8, 4) +
  f'<circle cx="38.5" cy="10" r="4" fill="{P["red"]}" {S2}/><circle cx="46" cy="16" r="3.6" fill="{P["red"]}" {S2}/>'
  f'<circle cx="28" cy="19" r="9.5" fill="{P["leaf300"]}" {S}/><path d="M21.5 16q6.5 6.5 13 0M23 23q5-7.5 10 0" fill="none" stroke="{P["leaf700"]}" stroke-width="2" stroke-linecap="round"/>'
  f'<path d="M23 14q3-3 6-2" stroke="#fff" stroke-width="2" opacity=".6" fill="none" stroke-linecap="round"/>')
for dn in "nesw":
    SPR[f"tile_path_end_{dn}"] = svg(stub(dn) + _bed5)

# ---- watering can v2 ----
_wc = "#5fa8c8"; _wcd = "#3f7f9c"
SPR["icon_watering_can"] = svg(
    f'<path d="M40 38L54 18" stroke="{INK}" stroke-width="8.5" stroke-linecap="round"/><path d="M40 38L54 18" stroke="{_wc}" stroke-width="4" stroke-linecap="round"/>'
    f'<path d="M49 16l9-7 4 5-7 8z" fill="{_wcd}" {S2}/><path d="M57 10l4 5" stroke="#fff" stroke-width="1.5" stroke-dasharray="1.5 2" opacity=".8"/>'
    f'<path d="M14 26c2-10 26-10 28 0" fill="none" stroke="{INK}" stroke-width="7.5" stroke-linecap="round"/><path d="M14 26c2-10 26-10 28 0" fill="none" stroke="{_wcd}" stroke-width="3" stroke-linecap="round"/>'
    f'<path d="M12 28h32l3 22c0 4-3 6-7 6H16c-4 0-7-2-7-6z" fill="{_wc}" {S}/>'
    f'<ellipse cx="28" cy="28" rx="16" ry="4" fill="{_wcd}" {S}/>'
    f'<path d="M11 40h35" stroke="{_wcd}" stroke-width="2.5"/>'
    f'<path d="M16 34v14" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>'
    + leaf(36, 50, -30, P["leaf500"], 8, 4))

# ---- watering can v3: handle at the back, spout from lower front ----
SPR["icon_watering_can"] = svg(
    f'<path d="M42 46L55 20" stroke="{INK}" stroke-width="8.5" stroke-linecap="round"/><path d="M42 46L55 20" stroke="{_wc}" stroke-width="4" stroke-linecap="round"/>'
    f'<path d="M50 18l8-8 5 4-6 9z" fill="{_wcd}" {S2}/>'
    f'<path d="M16 24C4 22 2 44 12 46" fill="none" stroke="{INK}" stroke-width="7.5" stroke-linecap="round"/><path d="M16 24C4 22 2 44 12 46" fill="none" stroke="{_wcd}" stroke-width="3" stroke-linecap="round"/>'
    f'<path d="M14 24c0-4 8-6 15-6s15 2 15 6v26c0 4-4 6-8 6H22c-4 0-8-2-8-6z" fill="{_wc}" {S}/>'
    f'<ellipse cx="29" cy="22" rx="8" ry="2.6" fill="{_wcd}" {S2}/>'
    f'<path d="M14 36h30" stroke="{_wcd}" stroke-width="2.5"/>'
    f'<path d="M19 28v20" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>'
    + leaf(33, 50, -30, P["leaf500"], 8, 4))

# ---- damage icon v2: impact burst with a thorn striking it ----
SPR["icon_damage"] = svg(
    f'<path d="M30 10l5 10 10-6-2 11 11 2-9 7 7 9-11-1-1 11-7-8-8 7-1-11-11 1 7-9-9-7 11-2-2-11 10 6z" fill="{P["orange"]}" {S}/>'
    f'<path d="M30 20l3 7 7-3-2 7 7 2-6 4 4 6-7-1-1 7-5-5-5 5-1-7-7 1 4-6-6-4 7-2-2-7 7 3z" fill="{P["sun500"]}"/>'
    f'<path d="M8 56L30 34l6 2-2 6L12 60z" fill="{P["leaf100"]}" {S}/><path d="M30 34l6 2-2 6z" fill="{P["leaf500"]}" {S2}/>')

# ---- attack sprites ----
SPR["tower_snapjaw_bite"] = SPR["tower_snapjaw"].replace("M16 25c0-12 14-17 26-12 6 3 8 7 8 10H16z", "M16 28c0-12 14-17 26-12 6 3 8 7 8 10H16z").replace(
    "M16 29h34c0 7-8 11-18 11-10 0-16-5-16-11z", "M16 28h34c0 7-8 11-18 11-10 0-16-5-16-11z").replace(
    '<path d="M18 23h31v6H18z"', '<path d="M18 27h31v1H18z"')
SPR["fx_explosion"] = svg(
    f'<circle cx="32" cy="34" r="22" fill="{P["soil300"]}" opacity=".7"/>'
    f'<path d="M32 8l6 12 13-5-4 13 12 6-12 6 4 13-13-5-6 12-6-12-13 5 4-13-12-6 12-6-4-13 13 5z" fill="{P["orange"]}" {S}/>'
    f'<circle cx="32" cy="34" r="9" fill="{P["sun300"]}"/>')
SPR["fx_target"] = svg(f'<ellipse cx="32" cy="40" rx="22" ry="10" fill="{P["red"]}" opacity=".18" stroke="{P["red"]}" stroke-width="2.5" stroke-dasharray="6 5"/><path d="M32 34v12M26 40h12" stroke="{P["red"]}" stroke-width="2.5" stroke-linecap="round"/>')
SPR["fx_frozen"] = svg(f'<path d="M14 50l6-18 10 4 6-14 8 12 8-4-2 20z" fill="{P["frost"]}" opacity=".75" {S2}/><path d="M22 40l4-4M38 32l2 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>')
SPR["fx_poisoned"] = svg("".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{P["spore300"]}" {S2}/>' for x, y, r in [(24, 44, 5), (36, 36, 4), (30, 26, 3)]) + f'<path d="M40 18c4 0 4 6 0 6" fill="none" stroke="{P["spore"]}" stroke-width="2.5" stroke-linecap="round"/>')
GROUPS[2] = ("Projectiles and effects", [k for k in SPR if k.startswith(("proj_", "fx_"))] + ["tower_snapjaw_bite"])
SPR["icon_watering_can"] = SPR["icon_watering_can"].replace(inner(svg(leaf(33, 50, -30, P["leaf500"], 8, 4))), "")

# ---- no-magic pass: dust cloud instead of fiery burst; sunlight hot spot ----
SPR["fx_explosion"] = svg("".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {S2}/>' for x, y, r, c in
    [(20, 40, 11, "#d9c3a0"), (44, 40, 11, "#d9c3a0"), (32, 30, 14, "#e8d9c0"), (26, 46, 9, "#c49a6c"), (40, 47, 9, "#c49a6c")]) +
    "".join(f'<ellipse cx="{x}" cy="{y}" rx="3" ry="2" fill="{P["soil700"]}" {S2} transform="rotate({a} {x} {y})"/>' for x, y, a in [(8, 26, 30), (56, 24, -30), (14, 56, 60), (54, 54, -60), (32, 10, 90)]))
SPR["fx_hotspot"] = svg(f'<ellipse cx="32" cy="40" rx="24" ry="11" fill="#fff6e0" opacity=".35"/><ellipse cx="32" cy="40" rx="14" ry="6.5" fill="#ffe38a" opacity=".7"/><ellipse cx="32" cy="40" rx="6" ry="3" fill="#fff"/>')
SPR["fx_frozen"] = SPR["fx_frozen"]  # frost on shell from evaporative chill; unchanged
GROUPS[2] = ("Projectiles and effects", [k for k in SPR if k.startswith(("proj_", "fx_"))] + ["tower_snapjaw_bite"])

# ---- cosmetics: pot skins (recolor by string replace of the two pot colours) + blueprint ----
POT_SKINS = {
 "terracotta": {"name": "Terracotta Pot", "pot": P["pot"], "rim": P["potrim"]},
 "glazed_blue": {"name": "Glazed Blue Pot", "pot": "#3f7fb8", "rim": "#5fa0d6"},
 "mossy_stone": {"name": "Mossy Stone Pot", "pot": "#8d877a", "rim": "#93d86a"},
 "copper": {"name": "Copper Pot", "pot": "#b8692e", "rim": "#e0a060"},
 "golden_clay": {"name": "Golden Clay Pot", "pot": "#d9a520", "rim": "#ffe38a"},
}
for k, v in POT_SKINS.items():
    SPR[f"ui_skin_{k}"] = svg(POT.replace(P["pot"], v["pot"]).replace(P["potrim"], v["rim"]).replace('cx="32" cy="60"', 'cx="32" cy="60"').replace("M19 46", "M19 46"), "0 28 64 36").replace('width="64" height="64"', 'width="64" height="36"')
SPR["icon_blueprint"] = svg(
    f'<path d="M10 10h40l4 4v42H14l-4-4z" fill="#2f6fb5" {S}/><path d="M50 10v4h4" fill="none" {S2}/>'
    f'<path d="M14 18h32M14 50h36" stroke="#9fd0ff" stroke-width="1.2" opacity=".7"/>'
    + "".join(f'<path d="M{x} 16v38" stroke="#9fd0ff" stroke-width=".8" opacity=".5"/>' for x in range(18, 54, 6))
    + f'<g fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 40h20l-3 10H25z"/><path d="M32 40V28"/><circle cx="32" cy="24" r="6"/><path d="M26 30q-5 0-6-4 4 0 6 4M38 30q5 0 6-4-4 0-6 4"/></g>'
    f'<path d="M44 26h6M47 23v6" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M16 14l4 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>')
GROUPS[-1] = ("UI icons", [k for k in SPR if k.startswith("icon_")] + ["favicon"])
GROUPS.append(("Cosmetics: pot skins (ui_skin_<id>)", [k for k in SPR if k.startswith("ui_skin_")]))

# ================= garden buildings (blueprints) =================
SH2 = '<ellipse cx="32" cy="58" rx="24" ry="4" fill="#000" opacity=".18"/>'
SPR["building_beehive"] = svg(SH2 +
    f'<path d="M14 54h36v4H14z" fill="{P["soil700"]}" {S2}/>'
    + "".join(f'<rect x="{16-i}" y="{46-i*9}" width="{32+2*i}" height="9" rx="4" fill="{P["sun500"] if i%2==0 else "#f0b030"}" {S2}/>' for i in range(4))
    + f'<path d="M20 18q12-12 24 0z" fill="#f0b030" {S2}/><path d="M28 46h8v8h-8z" fill="{INK}"/>'
    + "".join(f'<g transform="translate({x} {y})"><ellipse cx="0" cy="0" rx="3.5" ry="2.6" fill="{P["sun500"]}" {S2}/><path d="M-1 -2.4v4.8M1.5 -2.2v4.4" stroke="{INK}" stroke-width="1.2"/><ellipse cx="-1" cy="-3.5" rx="2.2" ry="1.4" fill="#fff" opacity=".85"/></g>' for x, y in [(52, 22), (10, 30), (48, 10)]))
SPR["building_drip_irrigation"] = svg(SH2 +
    f'<path d="M6 30h52" stroke="{INK}" stroke-width="7" stroke-linecap="round"/><path d="M6 30h52" stroke="#4a4f55" stroke-width="3.5" stroke-linecap="round"/>'
    + "".join(f'<path d="M{x} 30v6" stroke="{INK}" stroke-width="2.5"/><path d="M{x} 40q-2.5 3 0 4.5q2.5-1.5 0-4.5z" fill="#5cc3e8" {S2}/>' for x in (16, 32, 48))
    + "".join(f'<path d="M{x} 56V48" stroke="{P["leaf700"]}" stroke-width="2.5" stroke-linecap="round"/>' + leaf(x, 50, -50, P["leaf300"], 8, 4) + leaf(x, 50, 50, P["leaf300"], 8, 4) for x in (16, 32, 48))
    + f'<path d="M4 56h56" stroke="{P["soil500"]}" stroke-width="4" stroke-linecap="round"/>'
    f'<rect x="2" y="18" width="10" height="16" rx="2" fill="#5cc3e8" {S2}/>')
SPR["building_worm_bin"] = svg(SH2 +
    f'<path d="M10 24h44v30c0 2-2 4-4 4H14c-2 0-4-2-4-4z" fill="{P["soil500"]}" {S}/>'
    f'<path d="M10 36h44M10 46h44" stroke="{P["soil700"]}" stroke-width="2"/>'
    f'<path d="M12 24c0-6 8-8 20-8s20 2 20 8z" fill="{P["soil900"]}" {S}/>'
    f'<path d="M22 18q3-6 6 0t6 0" fill="none" stroke="{P["pink"]}" stroke-width="3.5" stroke-linecap="round"/><path d="M22 18q3-6 6 0t6 0" fill="none" stroke="{INK}" stroke-width="1" opacity=".0"/>'
    f'<circle cx="35" cy="17.5" r="1" fill="{INK}"/><path d="M40 20q2-5 5-2" fill="none" stroke="{P["pink"]}" stroke-width="3" stroke-linecap="round"/>'
    + leaf(18, 20, -30, "#b9a76a", 7, 3) + leaf(44, 19, 40, P["leaf300"], 7, 3))
glass = "#bfe8ff"
SPR["building_cold_frame"] = svg(SH2 +
    f'<path d="M6 40h52v16H6z" fill="#c98a4b" {S}/><path d="M6 48h52" stroke="{P["soil700"]}" stroke-width="2"/>'
    f'<path d="M6 40l8-18h44v18z" fill="{glass}" opacity=".75" {S}/><path d="M14 22v18M32 22v18M48 22v18" stroke="#fff" stroke-width="2.5"/><path d="M14 22v18M32 22v18M48 22v18" stroke="{INK}" stroke-width="1.2" opacity=".5"/>'
    f'<path d="M18 36l8-10M36 36l6-8" stroke="#fff" stroke-width="2.5" opacity=".8" stroke-linecap="round"/>'
    + leaf(24, 40, -30, P["leaf500"], 9, 4) + leaf(40, 40, 30, P["leaf500"], 9, 4))
SPR["building_greenhouse"] = svg(SH2 +
    f'<path d="M6 30L32 8l26 22v26H6z" fill="{glass}" opacity=".8" {S}/>'
    f'<path d="M6 30h52M19 19v37M32 8v48M45 19v37M6 43h52" stroke="#fff" stroke-width="2.5"/><path d="M6 30h52M19 19v37M32 8v48M45 19v37M6 43h52" stroke="{INK}" stroke-width="1" opacity=".45"/>'
    f'<path d="M26 56V40h12v16z" fill="{P["leaf700"]}" opacity=".9" {S2}/>'
    + leaf(13, 54, -20, P["leaf500"], 10, 4) + leaf(51, 54, 20, P["leaf500"], 10, 4) +
    f'<circle cx="13" cy="44" r="2.5" fill="{P["red"]}" {S2}/><circle cx="51" cy="45" r="2.5" fill="{P["pink"]}" {S2}/>'
    f'<path d="M10 28l10-8M36 14l8 6" stroke="#fff" stroke-width="3" opacity=".8" stroke-linecap="round"/>'
    f'<path d="M40 6h6v10h-6z" fill="#b5b0a4" {S2}/>')

# ================= decorations =================
SPR["deco_scarecrow"] = svg(SH2 +
    f'<path d="M32 58V20M14 30h36" stroke="{P["soil700"]}" stroke-width="4" stroke-linecap="round"/>'
    f'<path d="M20 26h24l-3 20H23z" fill="#d9534f" {S}/><path d="M26 30h12M25 36h14" stroke="#fff" stroke-width="1.5" opacity=".6"/>'
    f'<path d="M14 30l-4 4M14 30l-4-2M50 30l4 4M50 30l4-2" stroke="#e8c76a" stroke-width="2.5" stroke-linecap="round"/>'
    f'<circle cx="32" cy="18" r="8" fill="#f0e0b0" {S}/><circle cx="29" cy="17" r="1.4" fill="{INK}"/><circle cx="35" cy="17" r="1.4" fill="{INK}"/><path d="M29 21q3 2 6 0" fill="none" {S2}/>'
    f'<path d="M20 12h24l-4-3h-16z" fill="{P["soil500"]}" {S2}/><path d="M26 9q6-8 12 0z" fill="{P["soil500"]}" {S2}/>'
    f'<path d="M24 46l-2 6M40 46l2 6" stroke="#e8c76a" stroke-width="2.5" stroke-linecap="round"/>')
SPR["deco_birdbath"] = svg(SH2 +
    f'<path d="M24 58h16l-3-6H27z" fill="#b5b0a4" {S}/><path d="M28 52V34h8v18z" fill="#c4beb0" {S}/>'
    f'<path d="M10 28h44c0 6-10 10-22 10S10 34 10 28z" fill="#c4beb0" {S}/><ellipse cx="32" cy="28" rx="22" ry="5" fill="#5cc3e8" {S}/>'
    f'<path d="M22 27q4-2 8 0" stroke="#fff" stroke-width="2" opacity=".7" fill="none" stroke-linecap="round"/>'
    f'<g transform="translate(44 16)"><ellipse cx="0" cy="4" rx="6" ry="4.5" fill="#8a5a33" {S2}/><circle cx="-4" cy="-1" r="3.5" fill="#8a5a33" {S2}/><path d="M-7.5 -1l-3 1 3 1" fill="{P["sun500"]}" {S2}/><circle cx="-4.5" cy="-1.6" r=".9" fill="{INK}"/><path d="M5 2l4-2" {S2}/></g>')
SPR["deco_trellis_arch"] = svg(SH2 +
    f'<path d="M12 58V26a20 20 0 0 1 40 0v32" fill="none" stroke="{INK}" stroke-width="8"/><path d="M12 58V26a20 20 0 0 1 40 0v32" fill="none" stroke="#e8c48a" stroke-width="4"/>'
    + "".join(leaf(x, y, r, P["leaf500"] if i % 2 else P["leaf300"], 8, 4) for i, (x, y, r) in enumerate([(12, 50, -60), (12, 38, 60), (14, 24, -40), (22, 12, 10), (32, 7, 80), (42, 12, -10), (50, 24, 40), (52, 38, -60), (52, 50, 60)]))
    + "".join(f'<circle cx="{x}" cy="{y}" r="2.6" fill="{P["pink"]}" {S2}/>' for x, y in [(16, 30), (28, 9), (44, 16), (50, 44), (12, 44)]))
SPR["deco_sundial"] = svg(SH2 +
    f'<path d="M24 58h16l-3-8H27z" fill="#b5b0a4" {S}/><path d="M27 50V36h10v14z" fill="#c4beb0" {S}/>'
    f'<ellipse cx="32" cy="32" rx="22" ry="8" fill="#d9a520" {S}/><ellipse cx="32" cy="31" rx="18" ry="6" fill="#ffe38a"/>'
    + "".join(f'<path d="M{32+15*math.cos(a):.1f} {31+5*math.sin(a):.1f}l{2*math.cos(a):.1f} {0.7*math.sin(a):.1f}" stroke="{INK}" stroke-width="1.5"/>' for a in [i*math.pi/6 for i in range(12)])
    + f'<path d="M32 31L42 20v11z" fill="#b8692e" {S2}/><path d="M32 31l14 4" stroke="{INK}" stroke-width="2" opacity=".3"/>')

# ================= upgrade track icons =================
def badge(fill, inner_art):
    return svg(f'<path d="M32 4l24 10v16c0 14-10 24-24 30C18 54 8 44 8 30V14z" fill="{fill}" {S}/><path d="M14 18l18-8" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>' + inner_art)
SPR["icon_track_power"] = badge(P["red"], f'<path d="M20 44l14-24 4 4 6-6v14l-6-2-12 18z" fill="{P["cream"]}" {S2}/>')
SPR["icon_track_reach"] = badge(P["frost700"], f'<circle cx="32" cy="32" r="13" fill="none" stroke="{P["cream"]}" stroke-width="3" stroke-dasharray="5 4"/><circle cx="32" cy="32" r="4" fill="{P["cream"]}" {S2}/><path d="M32 32l13-8" stroke="{P["cream"]}" stroke-width="3" stroke-linecap="round"/>')
def mini(t, s=34, y=12):
    return f'<svg x="{32-s/2}" y="{y}" width="{s}" height="{s}" viewBox="0 0 64 64">{inner(SPR["tower_"+t])}</svg>'
SPR["icon_track_thornling"] = badge(P["leaf500"], f'<path d="M18 40l22-14 6 2-4 6-22 10z" fill="{P["leaf100"]}" {S2}/><path d="M42 24l6 2-4 6z" fill="{P["leaf700"]}" {S2}/><path d="M30 40l6 6M36 38l6 6" stroke="{P["cream"]}" stroke-width="2.5" stroke-linecap="round"/>')
SPR["icon_track_frostmint"] = badge(P["frost700"], leaf(26, 46, -20, P["frost"], 22, 9) + leaf(38, 46, 20, "#c9f3ff", 22, 9) + f'<circle cx="32" cy="22" r="3" fill="#fff"/><circle cx="40" cy="16" r="2" fill="#fff"/>')
SPR["icon_track_spore_puffer"] = badge(P["spore"], "".join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{P["spore300"]}" {S2}/>' for x, y, r in [(24, 38, 7), (38, 36, 8), (31, 26, 6), (42, 24, 4), (20, 26, 3.5)]))
SPR["icon_track_sunburst_daisy"] = badge(P["sun500"], "".join(f'<ellipse cx="{32+9*math.cos(a):.1f}" cy="{30+9*math.sin(a):.1f}" rx="5.5" ry="3.4" transform="rotate({math.degrees(a):.0f} {32+9*math.cos(a):.1f} {30+9*math.sin(a):.1f})" fill="#fff" {S2}/>' for a in [i*math.pi/4 for i in range(8)]) + f'<circle cx="32" cy="30" r="5.5" fill="{P["orange"]}" {S2}/><path d="M24 22l4 3M40 22l-4 3" stroke="{P["sun300"]}" stroke-width="1.5"/>')
SPR["icon_track_snapjaw"] = badge(P["pink"], f'<path d="M16 30c0-10 10-14 18-12 6 2 10 6 12 12z" fill="{P["leaf500"]}" {S2}/><path d="M16 34h30c-2 8-8 10-15 10-8 0-15-4-15-10z" fill="{P["leaf500"]}" {S2}/>' + "".join(f'<path d="M{x} 30l2 3 2-3M{x} 34l2-3 2 3" fill="#fff" {S2}/>' for x in (20, 26, 32, 38)) + f'<path d="M48 18a8 8 0 1 1-3-6" fill="none" stroke="{P["cream"]}" stroke-width="2.5" stroke-linecap="round"/><path d="M45 9l0 4 4 0" fill="none" stroke="{P["cream"]}" stroke-width="2.5" stroke-linecap="round"/>')
SPR["icon_track_pinecone_mortar"] = badge(P["soil700"], f'<ellipse cx="32" cy="32" rx="10" ry="13" fill="{P["soil500"]}" {S2}/>' + "".join(f'<path d="M{x-3} {y}q3 3 6 0" fill="none" stroke="{P["soil900"]}" stroke-width="1.6"/>' for x, y in [(32, 24), (28, 30), (36, 30), (32, 36), (32, 41)]) + "".join(f'<ellipse cx="{x}" cy="{y}" rx="2.2" ry="1.5" fill="{P["soil300"]}" {S2}/>' for x, y in [(16, 22), (48, 22), (14, 42), (50, 42)]))
GROUPS.append(("Garden buildings (blueprints) and decorations", [k for k in SPR if k.startswith(("building_", "deco_"))]))
GROUPS.append(("Upgrade tracks (icon_track_*)", [k for k in SPR if k.startswith("icon_track_")]))
GROUPS[[g[0] for g in GROUPS].index("UI icons")] = ("UI icons", [k for k in SPR if k.startswith("icon_") and not k.startswith("icon_track_")] + ["favicon"])
SPR["icon_track_power"] = badge(P["red"], f'<path d="M32 14l4 9 9-4-3 10 9 4-9 4 3 10-9-4-4 9-4-9-9 4 3-10-9-4 9-4-3-10 9 4z" fill="{P["sun300"]}" {S2}/><circle cx="32" cy="31" r="5" fill="{P["orange"]}"/>')

# ================= critters (animated in game, never baked into buildings) =================
# Beehive: bees removed from the art; the game spawns critter_bee sprites (see particles.json "critters").
SPR["building_beehive"] = svg(SH2 +
    f'<path d="M14 54h36v4H14z" fill="{P["soil700"]}" {S2}/>'
    + "".join(f'<rect x="{16-i}" y="{46-i*9}" width="{32+2*i}" height="9" rx="4" fill="{P["sun500"] if i%2==0 else "#f0b030"}" {S2}/>' for i in range(4))
    + f'<path d="M20 18q12-12 24 0z" fill="#f0b030" {S2}/>'
    f'<path d="M26 54v-4a6 6 0 0 1 12 0v4z" fill="{INK}"/>'
    f'<path d="M22 54h20" stroke="{P["soil500"]}" stroke-width="2.5" stroke-linecap="round"/>'
    f'<path d="M22 24h6M22 33h4" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>')
def _bee(wing):
    # side view, facing left; wing = "up" or "down"
    wings = ('<ellipse cx="36" cy="18" rx="7" ry="12" transform="rotate(-20 36 18)" fill="#e8f6ff" opacity=".9" ' + S2 + '/>'
             '<ellipse cx="44" cy="20" rx="6" ry="10" transform="rotate(10 44 20)" fill="#e8f6ff" opacity=".75" ' + S2 + '/>') if wing == "up" else \
            ('<ellipse cx="42" cy="26" rx="12" ry="6" transform="rotate(-8 42 26)" fill="#e8f6ff" opacity=".9" ' + S2 + '/>'
             '<ellipse cx="48" cy="30" rx="10" ry="5" transform="rotate(12 48 30)" fill="#e8f6ff" opacity=".75" ' + S2 + '/>')
    return svg(
        f'<path d="M53 40l7 2-7 3z" fill="{INK}"/>'
        f'<clipPath id="bb{wing}"><ellipse cx="38" cy="40" rx="16" ry="12"/></clipPath>'
        f'<ellipse cx="38" cy="40" rx="16" ry="12" fill="{P["sun500"]}"/>'
        f'<g clip-path="url(#bb{wing})"><path d="M36 26v30M45 26v30" stroke="{INK}" stroke-width="5"/></g>'
        f'<ellipse cx="38" cy="40" rx="16" ry="12" fill="none" {S}/>'
        f'<path d="M30 33q6-3 12-1" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/>'
        f'<path d="M18 30q-4-8-9-9M21 29q-1-8-5-11" fill="none" {S2}/><circle cx="9" cy="21" r="1.8" fill="{INK}"/><circle cx="16" cy="18" r="1.8" fill="{INK}"/>'
        f'<circle cx="18" cy="39" r="10" fill="#3b2c20" {S}/>'
        f'<circle cx="14.5" cy="37" r="3.6" fill="#fff"/><circle cx="13.6" cy="37.4" r="2" fill="{INK}"/><circle cx="14.6" cy="36.2" r=".8" fill="#fff"/>'
        f'<path d="M30 51l-2 5M38 52l-1 5M45 50l1 5" {S2}/>'
        + wings)
SPR["critter_bee"] = _bee("up")
SPR["critter_bee_flap"] = _bee("down")
GROUPS.append(("Critters (critter_*, flown by the game, 2 wing frames)", [k for k in SPR if k.startswith("critter_")]))
# Birdbath: bird removed from the art; the game spawns critter_bird (see particles.json "critters").
SPR["deco_birdbath"] = svg(SH2 +
    f'<path d="M24 58h16l-3-6H27z" fill="#b5b0a4" {S}/><path d="M28 52V34h8v18z" fill="#c4beb0" {S}/>'
    f'<path d="M10 28h44c0 6-10 10-22 10S10 34 10 28z" fill="#c4beb0" {S}/><ellipse cx="32" cy="28" rx="22" ry="5" fill="#5cc3e8" {S}/>'
    f'<path d="M22 27q4-2 8 0" stroke="#fff" stroke-width="2" opacity=".7" fill="none" stroke-linecap="round"/>')
BR, BR2, BELLY = "#8a5a33", "#6b4226", "#f0d9b0"
def _bird(pose):
    # sparrow, side view facing left. pose: perch | peck | fly | fly2
    tail = f'<path d="M44 40l14-6-2 8z" fill="{BR2}" {S2}/>'
    body = f'<ellipse cx="36" cy="42" rx="14" ry="11" fill="{BR}" {S}/><path d="M26 46q8 8 18 2" fill="{BELLY}"/><ellipse cx="36" cy="42" rx="14" ry="11" fill="none" {S}/>'
    if pose == "peck":
        head = f'<circle cx="22" cy="46" r="8" fill="{BR}" {S}/><path d="M15 49l-6 4 7 0z" fill="{P["sun500"]}" {S2}/><circle cx="20" cy="44.5" r="1.6" fill="{INK}"/>'
    else:
        head = f'<circle cx="24" cy="32" r="9" fill="{BR}" {S}/><path d="M16 33l-8 2 8 3z" fill="{P["sun500"]}" {S2}/><circle cx="21" cy="30" r="2" fill="{INK}"/><circle cx="21.6" cy="29.4" r=".7" fill="#fff"/><path d="M27 37q3 2 6 0" stroke="{BELLY}" stroke-width="2" fill="none"/>'
    if pose in ("perch", "peck"):
        wing = f'<path d="M32 38q10-4 16 4q-8 6-16 2z" fill="{BR2}" {S2}/>'
        legs = f'<path d="M33 52v6M39 52v6M30 58h6M36 58h6" {S2}/>'
    elif pose == "fly":
        wing = f'<path d="M34 38q4-18 16-24q-2 14-8 26z" fill="{BR2}" {S2}/>'; legs = ''
    else:
        wing = f'<path d="M34 42q6 14 18 18q-4-12-10-20z" fill="{BR2}" {S2}/>'; legs = ''
    return svg(tail + legs + body + wing + head)
for _p in ("perch", "peck", "fly", "fly2"):
    SPR[f"critter_bird_{_p}"] = _bird(_p)
GROUPS[-1] = ("Critters (critter_*, moved by the game; bees 2 wing frames, bird perch/peck/fly frames)", [k for k in SPR if k.startswith("critter_")])

# ================= completeness pass: missing icons =================
NOTE = f'<path d="M26 44V18l20-6v26" fill="none" {S}/><ellipse cx="21" cy="44" rx="6" ry="5" fill="{P["cream"]}" {S}/><ellipse cx="41" cy="38" rx="6" ry="5" fill="{P["cream"]}" {S}/><path d="M26 22l20-6" {S}/>'
SPR["icon_music_on"] = svg(BTN(P["spore"]) + NOTE)
SPR["icon_music_off"] = svg(BTN(P["grey"]) + NOTE + f'<path d="M14 14l36 36" stroke="{P["red"]}" stroke-width="5" stroke-linecap="round"/>')
SPR["icon_info"] = svg(BTN(P["frost700"]) + f'<circle cx="32" cy="19" r="4" fill="{P["cream"]}" {S2}/><path d="M27 28h7v16h4" fill="none" stroke="{P["cream"]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
SPR["icon_restart"] = svg(BTN(P["orange"]) + f'<path d="M44 30a12 12 0 1 1-4-9" fill="none" stroke="{P["cream"]}" stroke-width="5" stroke-linecap="round"/><path d="M42 12l1 11-11-1z" fill="{P["cream"]}" {S2}/>')
SPR["icon_plus"] = svg(BTN(P["leaf500"]) + f'<path d="M32 18v28M18 32h28" stroke="{INK}" stroke-width="9" stroke-linecap="round"/><path d="M32 18v28M18 32h28" stroke="{P["cream"]}" stroke-width="5" stroke-linecap="round"/>')
SPR["icon_menu"] = svg(BTN(P["soil500"]) + "".join(f'<rect x="18" y="{y}" width="28" height="6" rx="3" fill="{P["cream"]}" {S2}/>' for y in (20, 29, 38)))
SPR["icon_clock"] = svg(f'<circle cx="32" cy="34" r="22" fill="{P["cream"]}" {S}/><path d="M32 20v14l9 6" fill="none" {S}/><circle cx="32" cy="34" r="2.5" fill="{INK}"/><path d="M26 8h12M32 8v4" {S}/>' + "".join(f'<circle cx="{32+17*__import__("math").cos(a*0.5236)}" cy="{34+17*__import__("math").sin(a*0.5236)}" r="1.4" fill="{INK}"/>' for a in range(12)))
CRATE = lambda arrow: svg(f'<path d="M10 30h44v22c0 2-2 4-4 4H14c-2 0-4-2-4-4z" fill="{P["soil300"]}" {S}/><path d="M10 40h44" stroke="{P["soil500"]}" stroke-width="2.5"/>' + arrow)
SPR["icon_export"] = CRATE(f'<path d="M32 36V8M22 18l10-10 10 10" fill="none" stroke="{INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 36V8M22 18l10-10 10 10" fill="none" stroke="{P["leaf500"]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
SPR["icon_import"] = CRATE(f'<path d="M32 6v28M22 24l10 10 10-10" fill="none" stroke="{INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M32 6v28M22 24l10 10 10-10" fill="none" stroke="{P["frost700"]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
SPR["icon_copy"] = svg(f'<rect x="20" y="8" width="30" height="36" rx="5" fill="{P["cream"]}" {S}/><rect x="12" y="18" width="30" height="38" rx="5" fill="#fff" {S}/>' + "".join(f'<path d="M19 {y}h16" stroke="{P["grey"]}" stroke-width="3" stroke-linecap="round"/>' for y in (28, 36, 44)))
# boss warning: mole silhouette on a red sign
SPR["icon_boss"] = svg(f'<path d="M32 6l28 50H4z" fill="{P["red"]}" {S}/><path d="M14 50l18-34" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/>'
    f'<ellipse cx="34" cy="40" rx="12" ry="8" fill="{INK}"/><circle cx="22" cy="38" r="6" fill="{INK}"/><circle cx="16" cy="39" r="2.5" fill="{P["pink"]}"/><path d="M40 47l4 3M30 47l-2 3" {S2}/>')
SPR["icon_critters"] = svg(BTN(P["sun300"]) + f'<g transform="translate(8 8) scale(.75)">' + inner(SPR["critter_bee"]) + '</g>')
# target priority modes (first / last / strong / close)
TGT = lambda art: svg(f'<rect x="6" y="6" width="52" height="52" rx="14" fill="{P["paper"]}" {S}/>' + art)
_pest = lambda x, y, c=P["leaf500"], r=5: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" {S2}/>'
SPR["icon_target_first"] = TGT(f'<path d="M12 32h40" stroke="{P["soil300"]}" stroke-width="8" stroke-linecap="round"/>' + _pest(18, 32) + _pest(30, 32) + _pest(44, 32, P["red"], 6.5) + f'<path d="M44 18v6M44 40v6" {S}/>')
SPR["icon_target_last"] = TGT(f'<path d="M12 32h40" stroke="{P["soil300"]}" stroke-width="8" stroke-linecap="round"/>' + _pest(20, 32, P["red"], 6.5) + _pest(34, 32) + _pest(46, 32) + f'<path d="M20 18v6M20 40v6" {S}/>')
SPR["icon_target_strong"] = TGT(_pest(18, 40, P["leaf500"], 5) + _pest(40, 32, P["red"], 12) + f'<path d="M34 30h12" stroke="{INK}" stroke-width="2"/><path d="M33 26h14" stroke="{P["sun300"]}" stroke-width="3" stroke-linecap="round"/>')
SPR["icon_target_close"] = TGT(f'<circle cx="32" cy="32" r="18" fill="none" stroke="{P["frost700"]}" stroke-width="3" stroke-dasharray="5 4"/><path d="M26 26h12v12H26z" fill="{P["pot"]}" {S2}/>' + _pest(44, 22, P["red"], 5.5) + _pest(14, 50))
# infinite meta
SPR["icon_overgrowth"] = badge(P["leaf700"], f'<path d="M32 46V24" stroke="{P["leaf300"]}" stroke-width="4" stroke-linecap="round"/>' + leaf(26, 30, -40, P["leaf300"], 12, 6) + leaf(38, 24, 40, P["leaf300"], 12, 6) + leaf(27, 18, -20, P["leaf100"], 9, 4.5) + f'<path d="M24 46h16" {S}/>')
SPR["icon_compost"] = svg(f'<path d="M12 26h40l-4 30H16z" fill="{P["leaf700"]}" {S}/><path d="M14 32h36" stroke="{P["leaf900"]}" stroke-width="2.5"/><path d="M14 26c2-10 10-14 18-14s16 4 18 14z" fill="{P["soil700"]}" {S}/>'
    f'<path d="M22 18q4-6 10-3" fill="none" stroke="#f2e6b0" stroke-width="3.5" stroke-linecap="round"/><path d="M36 14l6 4-4 4z" fill="#fff8ea" {S2}/><path d="M24 44l6-6 4 4 6-6" fill="none" stroke="{P["leaf300"]}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>')

# ================= biome decor tiles (full tiles on grass; grass recolored per biome, see biomes.json) =================
SH = lambda cx, cy, rx: f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="5" fill="#000" opacity=".18"/>'
SPR["tile_cabbage"] = svg(GRASS + SH(32, 50, 20) + "".join(f'<path d="M{x} 46c-10-2-14-14-6-20 8-4 16 0 18 8" fill="{c}" {S}/>' for x, c in [(20, "#8fd07a"), (34, "#7cc066")]) +
    f'<circle cx="32" cy="36" r="13" fill="#b9e8a0" {S}/><path d="M32 24v24M24 30q8 4 16 0M24 42q8-4 16 0" fill="none" stroke="#7cc066" stroke-width="2"/><path d="M26 30q2-4 6-5" stroke="#fff" stroke-width="2.5" opacity=".6" fill="none" stroke-linecap="round"/>')
SPR["tile_carrots"] = svg(GRASS + f'<path d="M6 44h52" stroke="{P["soil700"]}" stroke-width="12" stroke-linecap="round" opacity=".55"/>' + "".join(
    f'<path d="M{x} 44q-6-14-2-22M{x} 44q0-16 4-24M{x} 44q6-12 10-16" fill="none" stroke="{P["leaf700"]}" stroke-width="3" stroke-linecap="round"/><path d="M{x-5} 42h10l-2 6h-6z" fill="{P["orange"]}" {S2}/>' for x in (16, 32, 48)))
SPR["tile_seed_tray"] = svg(GRASS + SH(32, 52, 24) + f'<path d="M8 30h48l-4 20H12z" fill="#3a3f46" {S}/><path d="M12 36h40" stroke="#5a6068" stroke-width="2"/>' +
    "".join(f'<path d="M{x} 34v-8" stroke="{P["leaf700"]}" stroke-width="2"/>' + leaf(x - 3, 26, -60, P["leaf300"], 6, 3) + leaf(x + 3, 26, 60, P["leaf300"], 6, 3) for x in (16, 26, 38, 48)))
SPR["tile_pot_stack"] = svg(GRASS + SH(32, 54, 22) + "".join(f'<path d="M{x-12} {y}h24l-3 14h-18z" fill="{P["pot"]}" {S}/><path d="M{x-13} {y}h26v4h-26z" fill="{P["potrim"]}" {S2}/>' for x, y in [(20, 38), (44, 38), (32, 22)]))
SPR["tile_fruit_tree"] = svg(GRASS + SH(32, 56, 18) + f'<path d="M28 58V36h8v22z" fill="{P["soil500"]}" {S}/>'
    f'<circle cx="32" cy="24" r="20" fill="{P["leaf500"]}" {S}/><path d="M18 18a16 16 0 0 1 12-10" stroke="#fff" stroke-width="3" opacity=".4" fill="none" stroke-linecap="round"/>' +
    "".join(f'<circle cx="{x}" cy="{y}" r="3.8" fill="{P["red"]}" {S2}/><circle cx="{x-1}" cy="{y-1.2}" r="1" fill="#fff" opacity=".8"/>' for x, y in [(22, 26), (38, 18), (42, 32), (30, 36)]))
SPR["tile_fallen_apples"] = svg(GRASS + "".join(f'<ellipse cx="{x}" cy="{y+5}" rx="7" ry="2" fill="#000" opacity=".15"/><circle cx="{x}" cy="{y}" r="6" fill="{c}" {S2}/><path d="M{x} {y-6}l1-4" {S2}/><circle cx="{x-2}" cy="{y-2}" r="1.5" fill="#fff" opacity=".7"/>' for x, y, c in [(20, 24, P["red"]), (42, 36, P["red"]), (26, 46, "#c9a23a")]) + leaf(46, 20, 30, P["leaf500"], 8, 4))
SPR["tile_compost_pile"] = svg(GRASS + SH(32, 54, 26) + f'<path d="M6 54c2-18 14-30 26-30s24 12 26 30z" fill="{P["soil700"]}" {S}/>'
    f'<path d="M18 40q6-6 12 0" fill="none" stroke="#f2d64b" stroke-width="5" stroke-linecap="round"/><path d="M18 40q6-6 12 0" fill="none" {S2}/>'
    f'<path d="M36 34l7 3-3 6z" fill="#fff8ea" {S2}/><path d="M38 46q4-4 8 0" fill="none" stroke="{P["orange"]}" stroke-width="4" stroke-linecap="round"/>' + leaf(26, 30, -30, "#9a8a4a", 8, 4) + leaf(44, 50, 20, P["leaf500"], 7, 3.5))
SPR["tile_peels"] = svg(GRASS + f'<path d="M14 40q8-14 20-8q-10-2-16 10z" fill="#f2d64b" {S}/><path d="M34 32l4-2" {S2}/>'
    f'<path d="M36 46l8-4 8 4-2 6h-12z" fill="#fff8ea" {S2}/><path d="M38 46l3 2 3-3 3 3 3-2" fill="none" {S2}/>')
SPR["tile_hedge"] = svg(GRASS + SH(32, 56, 28) + f'<rect x="6" y="18" width="52" height="38" rx="10" fill="{P["leaf700"]}" {S}/>' +
    "".join(f'<circle cx="{x}" cy="{y}" r="3" fill="{P["leaf500"]}"/>' for x, y in [(14, 26), (24, 32), (36, 24), (48, 30), (18, 44), (32, 42), (46, 46), (40, 36)]) +
    f'<path d="M12 22h40" stroke="#fff" stroke-width="3" opacity=".3" stroke-linecap="round"/>')
SPR["tile_bramble"] = svg(GRASS + SH(32, 52, 24) + f'<path d="M8 52q8-30 24-30t24 30" fill="none" stroke="#6b3a4a" stroke-width="4" stroke-linecap="round"/><path d="M14 50q10-22 22-20" fill="none" stroke="#6b3a4a" stroke-width="3.5" stroke-linecap="round"/>' +
    "".join(leaf(x, y, r, P["leaf500"], 9, 4.5) for x, y, r in [(16, 36, -40), (44, 30, 40), (30, 24, 0)]) +
    "".join(f'<circle cx="{x}" cy="{y}" r="2.6" fill="#3b1e4a" {S2}/><circle cx="{x+3}" cy="{y+1}" r="2.6" fill="#3b1e4a" {S2}/><circle cx="{x+1.5}" cy="{y+3.5}" r="2.6" fill="#3b1e4a" {S2}/>' for x, y in [(22, 40), (38, 38)]))
SPR["tile_rotten_log"] = svg(GRASS + SH(32, 50, 28) + f'<rect x="4" y="30" width="50" height="18" rx="9" fill="#6b5a44" {S}/><ellipse cx="54" cy="39" rx="6" ry="9" fill="#a8916a" {S}/><ellipse cx="54" cy="39" rx="2.5" ry="4" fill="none" stroke="#6b5a44" stroke-width="1.5"/>'
    f'<path d="M10 36h30M14 42h22" stroke="#4e4030" stroke-width="2" stroke-linecap="round"/>' + "".join(f'<path d="M{x-7} {y}q7-7 14 0z" fill="#e8b46a" {S2}/>' for x, y in [(18, 30), (32, 30)]) + f'<path d="M40 30q4-6 10-2" fill="none" stroke="{P["leaf500"]}" stroke-width="3" stroke-linecap="round"/>')
SPR["tile_fern"] = svg(GRASS + "".join(f'<path d="M32 54Q{32+dx*0.5} 30 {32+dx} {16+abs(dx)*0.3}" fill="none" stroke="{P["leaf700"]}" stroke-width="2.5" stroke-linecap="round"/>' + "".join(leaf(32 + dx * t, 54 - (38 - abs(dx) * 0.3) * t, (-60 if dx < 0 else 60) + (0 if k else 180) * 0, P["leaf500"], 7 - 3 * t, 3) for t in (0.3, 0.5, 0.7, 0.85) for k in (0,)) for dx in (-18, -6, 6, 18)))

# ================= match end banners (640x200) =================
def banner(text, base, dark, deco):
    return svg(f'<path d="M40 70h560l-30 40 30 40H40l30-40z" fill="{dark}" {S}/>'
        f'<rect x="70" y="40" width="500" height="110" rx="26" fill="{base}" stroke="{INK}" stroke-width="5"/>'
        f'<path d="M96 58h440" stroke="#fff" stroke-width="7" opacity=".35" stroke-linecap="round"/>'
        f'<text x="320" y="118" text-anchor="middle" font-family="Fredoka, Nunito, Arial Rounded MT Bold, sans-serif" font-weight="700" font-size="64" fill="{P["cream"]}" stroke="{INK}" stroke-width="10" paint-order="stroke" textLength="380" lengthAdjust="spacingAndGlyphs">{text}</text>' + deco, "0 0 640 200")
SPR["ui_banner_victory"] = banner("GARDEN SAVED!", P["leaf500"], P["leaf700"],
    "".join(f'<g transform="translate({x} {y}) rotate({r})">' + leaf(0, 0, 0, P["leaf300"], 22, 10) + '</g>' for x, y, r in [(70, 40, -40), (570, 40, 40), (92, 150, 30), (548, 150, -30)]))
SPR["ui_banner_defeat"] = banner("PESTS GOT IN!", "#b8543a", "#7a3324",
    f'<g transform="translate(560 30) scale(1.2)"><circle cx="0" cy="0" r="12" fill="{P["leaf500"]}" {S}/><path d="M-4 -3h1M4 -3h1" {S}/><path d="M-5 5q5-4 10 0" fill="none" {S2}/></g>')
SPR["ui_banner_boss"] = banner("THE MOLE!", P["soil500"], P["soil700"], f'<g transform="translate(66 96)">' + f'<ellipse cx="0" cy="0" rx="22" ry="16" fill="#4a3a30" {S}/><circle cx="-18" cy="-2" r="5" fill="{P["pink"]}" {S2}/></g>')
GROUPS.append(("Biome decor tiles (grass recolors per biome via biomes.json)", ["tile_cabbage", "tile_carrots", "tile_seed_tray", "tile_pot_stack", "tile_fruit_tree", "tile_fallen_apples", "tile_compost_pile", "tile_peels", "tile_hedge", "tile_bramble", "tile_rotten_log", "tile_fern"]))
GROUPS.append(("Banners (640x200)", ["ui_banner_victory", "ui_banner_defeat", "ui_banner_boss"]))
_ui = [g[0] for g in GROUPS].index("UI icons")
GROUPS[_ui] = ("UI icons", [k for k in SPR if k.startswith("icon_") and not k.startswith("icon_track_")] + ["favicon"])
GROUPS[3] = (GROUPS[3][0], [k for k in GROUPS[3][1] if k not in GROUPS[-2][1]])
# ---- redo pass for weak shapes ----
LF = lambda x, y, r, c, l=14, w=7: f'<path d="M0 0q{l*0.5} {-w} {l} 0q{-l*0.5} {w} {-l} 0z" transform="translate({x} {y}) rotate({r})" fill="{c}" {S2}/>'
SPR["tile_cabbage"] = svg(GRASS + SH(32, 52, 22) +
    f'<path d="M10 40c-4-10 4-20 12-18 2-8 18-8 20 0 8-2 16 8 12 18-2 8-10 12-22 12s-20-4-22-12z" fill="#6fbf5a" {S}/>'
    f'<circle cx="32" cy="36" r="13" fill="#c6ecaa" {S}/><path d="M32 24q-6 12 0 24M24 32q8 2 16 0" fill="none" stroke="#86cc6c" stroke-width="2"/>'
    f'<path d="M14 40q6 4 10 0M40 40q6 4 10 0" fill="none" stroke="#4e9a3e" stroke-width="2"/><path d="M26 29q3-4 7-4" stroke="#fff" stroke-width="2.5" opacity=".7" fill="none" stroke-linecap="round"/>')
SPR["tile_seed_tray"] = svg(GRASS + SH(32, 52, 24) + f'<path d="M8 32h48l-4 18H12z" fill="#3a3f46" {S}/><path d="M8 32h48" stroke="#5a6068" stroke-width="3"/><path d="M10 34h44" stroke="{P["soil700"]}" stroke-width="3"/>' +
    "".join(f'<path d="M{x} 33v-10" stroke="{P["leaf700"]}" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="{x-5}" cy="22" rx="5" ry="3" fill="{P["leaf300"]}" transform="rotate(-20 {x-5} 22)" {S2}/><ellipse cx="{x+5}" cy="22" rx="5" ry="3" fill="{P["leaf300"]}" transform="rotate(20 {x+5} 22)" {S2}/>' for x in (16, 32, 48)))
SPR["tile_peels"] = svg(GRASS + f'<path d="M8 44q10-24 30-14q-16-2-24 18z" fill="#f2d64b" {S}/><path d="M38 30l5-3" {S}/><path d="M14 46q-4 4-8 2q2-4 8-6" fill="#f2d64b" {S2}/>'
    f'<path d="M34 50l10-6 12 6-2 8H36z" fill="#fff8ea" {S}/><path d="M35 50l4 3 4-4 4 4 4-3 4 2" fill="none" {S2}/>')
SPR["tile_bramble"] = svg(GRASS + SH(32, 54, 26) + f'<path d="M6 52c-2-14 8-24 18-22 4-10 20-10 24 0 10 0 14 12 10 22z" fill="{P["leaf700"]}" {S}/>' +
    "".join(LF(x, y, r, P["leaf500"], 12, 6) for x, y, r in [(12, 40, -50), (26, 30, -20), (40, 30, 10), (48, 40, 50)]) +
    f'<path d="M4 34q14-20 34-12M30 18q16-6 28 10" fill="none" stroke="#7a3a4a" stroke-width="3" stroke-linecap="round"/>' +
    "".join(f'<path d="M{x} {y}l-2-4" stroke="#7a3a4a" stroke-width="2"/>' for x, y in [(12, 28), (22, 22), (40, 18), (50, 22)]) +
    "".join("".join(f'<circle cx="{x+dx}" cy="{y+dy}" r="2.6" fill="#3b1e4a" {S2}/>' for dx, dy in [(0, 0), (4, 0), (2, 3.5), (-2, 3.5), (6, 3.5), (2, 7)]) + f'<circle cx="{x+1}" cy="{y}" r=".9" fill="#fff" opacity=".7"/>' for x, y in [(16, 42), (34, 44), (44, 36)]))
def _frond(x, y, ang, L):
    import math
    a = math.radians(ang); ex, ey = x + L * math.cos(a), y + L * math.sin(a)
    out = f'<path d="M{x} {y}L{ex:.1f} {ey:.1f}" stroke="{P["leaf700"]}" stroke-width="2.5" stroke-linecap="round"/>'
    for i in range(1, 6):
        t = i / 6.4; px, py = x + (ex - x) * t, y + (ey - y) * t; l = 11 * (1 - t) + 4
        for s in (-1, 1):
            out += LF(round(px, 1), round(py, 1), ang + s * 70, P["leaf500"], round(l, 1), 4)
    return out
SPR["tile_fern"] = svg(GRASS + SH(32, 54, 18) + _frond(32, 54, -150, 30) + _frond(32, 54, -30, 30) + _frond(32, 54, -112, 38) + _frond(32, 54, -68, 38))
SPR["icon_overgrowth"] = badge(P["leaf700"], f'<path d="M32 48V18" stroke="{INK}" stroke-width="6" stroke-linecap="round"/><path d="M32 48V18" stroke="{P["leaf300"]}" stroke-width="3" stroke-linecap="round"/>' + LF(32, 38, -150, P["leaf300"], 14, 7) + LF(32, 30, -30, P["leaf300"], 14, 7) + LF(32, 22, -120, P["leaf100"], 11, 6) + LF(32, 18, -60, P["leaf100"], 11, 6))
_bigleaves = "".join(LF(x, y, r, P["leaf300"], 34, 15) for x, y, r in [(78, 52, -150), (562, 52, -30), (80, 150, 150), (560, 150, 30)])
SPR["ui_banner_victory"] = banner("GARDEN SAVED!", P["leaf500"], P["leaf700"], _bigleaves)
SPR["ui_banner_defeat"] = banner("PESTS GOT IN!", "#b8543a", "#7a3324", "".join(LF(x, y, r, "#c9a23a", 30, 13) for x, y, r in [(80, 150, 150), (560, 150, 30)]))
SPR["ui_banner_boss"] = banner("THE MOLE!", P["soil500"], P["soil700"], f'<g transform="translate(16 40) scale(1.6)">' + inner(SPR["enemy_mole"]) + '</g>')
for _k in ("ui_banner_victory", "ui_banner_defeat", "ui_banner_boss"):
    SPR[_k] = SPR[_k].replace('width="64" height="64"', 'width="640" height="200"', 1)
def _frond2(x, y, ang, L, w):
    import math
    a = math.radians(ang); ex, ey = x + L * math.cos(a), y + L * math.sin(a)
    nx, ny = -math.sin(a), math.cos(a)
    pts_l, pts_r = [], []
    for i in range(0, 9):
        t = i / 8; px, py = x + (ex - x) * t, y + (ey - y) * t
        ww = w * math.sin(math.pi * min(1, t * 1.15)) * (1.0 if i % 2 else 0.82)
        pts_l.append(f"{px+nx*ww:.1f} {py+ny*ww:.1f}"); pts_r.append(f"{px-nx*ww:.1f} {py-ny*ww:.1f}")
    d = "M" + " L".join(pts_l + pts_r[::-1]) + "Z"
    return f'<path d="{d}" fill="{P["leaf500"]}" {S2}/><path d="M{x} {y}L{ex:.1f} {ey:.1f}" stroke="{P["leaf700"]}" stroke-width="2" stroke-linecap="round"/>'
SPR["tile_fern"] = svg(GRASS + SH(32, 54, 20) + _frond2(32, 54, -160, 26, 8) + _frond2(32, 54, -20, 26, 8) + _frond2(32, 54, -120, 36, 9) + _frond2(32, 54, -60, 36, 9) + _frond2(32, 54, -90, 40, 9))
# Poison status: ONE spore, stacked by the game (one per poison stack). fx_poisoned kept only as a legacy alias.
SPR["fx_spore"] = svg(f'<circle cx="32" cy="32" r="20" fill="{P["spore300"]}" {S}/><circle cx="26" cy="36" r="4" fill="{P["spore"]}" opacity=".55"/><circle cx="38" cy="40" r="3" fill="{P["spore"]}" opacity=".55"/><circle cx="37" cy="27" r="2.5" fill="{P["spore"]}" opacity=".45"/>'
    f'<path d="M22 24a12 12 0 0 1 9-6" stroke="#fff" stroke-width="3.5" opacity=".7" fill="none" stroke-linecap="round"/>')
SPR["fx_poisoned"] = SPR["fx_spore"]

# ================= Snapjaw redo: real Venus flytrap hinge, 3 frames =================
def _snapjaw(open_deg, squash=1.0):
    hx, hy = 15, 29  # hinge (midrib) at the back of the trap
    up = (f'<path d="M{hx} {hy}C{hx} 14 50 12 50 {hy}z" fill="{P["leaf500"]}" {S}/>'
          + "".join(f'<path d="M{x} {hy}l1.5 6 1.5-6" fill="#fff" {S2}/>' for x in range(20, 49, 5))  # cilia (trigger bristles)
          + f'<path d="M22 19q4-4 9-4" stroke="#fff" stroke-width="2.5" opacity=".55" fill="none" stroke-linecap="round"/>'
          f'<circle cx="38" cy="18" r="4.2" fill="#fff" {S2}/><circle cx="39" cy="18.6" r="2.1" fill="{INK}"/><path d="M33.5 12.5l8 2" {S2}/>')
    lo = (f'<path d="M{hx} {hy}C{hx} 42 50 44 50 {hy}z" fill="{P["leaf500"]}" {S}/>'
          + "".join(f'<path d="M{x} {hy}l1.5-6 1.5 6" fill="#fff" {S2}/>' for x in range(22, 49, 5)))
    inside = ""
    if open_deg > 2:
        import math
        L = 50 - hx
        ux, uy = hx + L*math.cos(math.radians(-open_deg*0.7)), hy + L*math.sin(math.radians(-open_deg*0.7))
        lx, ly = hx + L*math.cos(math.radians(open_deg*0.3)), hy + L*math.sin(math.radians(open_deg*0.3))
        inside = f'<path d="M{hx} {hy}L{ux:.1f} {uy:.1f}Q{(ux+lx)/2+3:.1f} {(uy+ly)/2:.1f} {lx:.1f} {ly:.1f}z" fill="#e8607a" {S2}/><path d="M{hx+6} {hy}L{ux-4:.1f} {uy+3:.1f}L{lx-4:.1f} {ly-2:.1f}z" fill="#ff9ab2"/>'
    head = (inside + f'<g transform="rotate({open_deg*0.3:.1f} {hx} {hy})">{lo}</g>'
            f'<g transform="rotate({-open_deg*0.7:.1f} {hx} {hy})">{up}</g>')
    stem = f'<path d="M32 44Q30 40 26 {hy+8}" stroke="{P["leaf700"]}" stroke-width="5" stroke-linecap="round" fill="none"/>'
    sq = f'<g transform="translate(32 {hy}) scale({1/squash:.2f} {squash:.2f}) translate(-32 -{hy})">{head}</g>'
    return svg(POT + stem + sq)
SPR["tower_snapjaw"] = _snapjaw(26)          # idle: open, waiting
SPR["tower_snapjaw_open"] = _snapjaw(40)     # telegraph: wide open just before the snap (0.12s)
SPR["tower_snapjaw_bite"] = _snapjaw(0, 0.9) # snapped shut, bristles interlocked, slight squash
GROUPS[2] = ("Projectiles and effects", [k for k in SPR if k.startswith(("proj_", "fx_"))] + ["tower_snapjaw_open", "tower_snapjaw_bite"])
# Sun hotspot: the focus itself is drawn in code (converging light, see particles.json sun_focus). Only the scorch decal is art.
SPR["fx_scorch"] = svg(f'<path d="M10 40c0-8 10-12 22-12s22 4 22 12-10 12-22 12-22-4-22-12z" fill="#3b2414" opacity=".45"/>'
    f'<path d="M18 40c0-4 6-7 14-7s14 3 14 7-6 7-14 7-14-3-14-7z" fill="#2a1d12" opacity=".35"/>'
    + "".join(f'<path d="M{x} {y}q-1-5 2-7" fill="none" stroke="#5e3a1f" stroke-width="2" stroke-linecap="round" opacity=".7"/>' for x, y in [(16, 40), (26, 36), (40, 37), (48, 42), (33, 46)]))
SPR["fx_hotspot"] = SPR["fx_scorch"]  # legacy id: old egg-like hotspot art removed
