import json, os, sys, html
sys.path.insert(0, os.path.dirname(__file__))
from sprites import SPR, GROUPS, P, S, S2, leaf, inner, INK
OUT = sys.argv[1]
os.makedirs(OUT + "/svg", exist_ok=True)

FONT = "'Arial Rounded MT Bold','Baloo 2','Nunito','Trebuchet MS','Segoe UI',system-ui,sans-serif"
vine = "".join(leaf(x, y, r, P["leaf300"] if i % 2 else P["leaf500"], 16, 7) for i, (x, y, r) in enumerate(
    [(90, 176, -70), (150, 188, 110), (230, 196, -60), (320, 200, 120), (410, 196, -110), (490, 188, 60), (560, 176, -120)]))
from logo import build as _logo
LOGO = _logo()
SPR["ui_logo"] = LOGO

PALETTE = {
  "_note": "Plant It Tower Defense! palette. Outline everything in ink at ~2.5px per 64px sprite.",
  "ink": INK, "cream": P["cream"], "paper": P["paper"],
  "leaf": {"900": P["leaf900"], "700": P["leaf700"], "500": P["leaf500"], "300": P["leaf300"], "100": P["leaf100"]},
  "soil": {"900": P["soil900"], "700": P["soil700"], "500": P["soil500"], "300": P["soil300"]},
  "pot": P["pot"], "potRim": P["potrim"],
  "sun": {"500": P["sun500"], "300": P["sun300"]}, "orange": P["orange"],
  "pink": P["pink"], "red": P["red"], "frost": {"300": P["frost"], "700": P["frost700"]},
  "spore": {"500": P["spore"], "300": P["spore300"]}, "water": "#5cc3e8", "sky": P["sky"], "stone": P["grey"],
  "roles": {"background": P["sky"], "panel": P["paper"], "panelBorder": P["soil700"], "text": INK, "textOnDark": P["cream"],
            "primaryButton": P["leaf500"], "secondaryButton": P["sun500"], "dangerButton": P["red"],
            "currencySeeds": P["soil300"], "currencySunlight": P["sun500"], "currencyWater": "#5cc3e8", "health": P["red"],
            "rangeCircle": "rgba(255,255,255,0.25)", "rangeCircleInvalid": "rgba(232,72,74,0.3)", "path": P["soil300"], "grass": P["leaf500"]},
  "fonts": {"display": FONT, "body": "'Nunito','Segoe UI','Trebuchet MS',system-ui,sans-serif"},
}
json.dump(PALETTE, open(f"{OUT}/palette.json", "w"), indent=2)
def css_vars(d, pre="--pit"):
    out = []
    for k, v in d.items():
        if k.startswith("_"): continue
        if isinstance(v, dict): out += css_vars(v, f"{pre}-{k}")
        else: out.append(f"  {pre}-{k}: {v};")
    return out
open(f"{OUT}/palette.css", "w").write(":root {\n" + "\n".join(css_vars(PALETTE)) + "\n}\n")

for k, v in SPR.items():
    open(f"{OUT}/svg/{k}.svg", "w").write(v)
js = ("// Plant It Tower Defense! sprites. Generated. id = <kind>_<dataId>. All 64x64 viewBox except ui_logo (640x300).\n"
      "// Usage: img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.SPRITES[id]); enemies face LEFT.\n"
      "window.SPRITES = " + json.dumps(SPR, indent=0) + ";\n"
      "// Pot skins: to skin a tower, replace the pot colours in its SVG string before rasterizing: svg.split(POT_SKINS.terracotta.pot).join(skin.pot).split(POT_SKINS.terracotta.rim).join(skin.rim)\n"
      "window.POT_SKINS = " + json.dumps(__import__("sprites").POT_SKINS) + ";\n")
open(f"{OUT}/sprites.js", "w").write(js)
print("sprites", len(SPR), "bytes", len(js))
