import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))
from sprites import GROUPS
OUT = sys.argv[1]
spr = json.loads(open(f"{OUT}/sprites.js").read().split("window.SPRITES = ",1)[1].split("\n// Pot skins")[0].rstrip().rstrip(";"))
pal = json.load(open(f"{OUT}/palette.json"))
css = open(f"{OUT}/palette.css").read()
sw = []
def walk(d, p=""):
    for k, v in d.items():
        if k.startswith("_") or k in ("roles", "fonts"): continue
        if isinstance(v, dict): walk(v, p + k + " ")
        else: sw.append(f'<div class="sw"><i style="background:{v}"></i><b>{p}{k}</b><code>{v}</code></div>')
walk(pal)
sec = []
for name, ids in GROUPS:
    cells = "".join(f'<figure><div class="t">{spr[i]}</div><figcaption>{i}</figcaption></figure>' for i in ids)
    sec.append(f"<h2>{name}</h2><div class='grid'>{cells}</div>")
html = f"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>Plant It Tower Defense! Asset sheet</title><style>{css}
body{{margin:0;background:var(--pit-paper);color:var(--pit-ink);font-family:var(--pit-fonts-body,system-ui);}}
header{{background:var(--pit-sky);text-align:center;padding:20px}} header svg{{width:min(640px,92vw);height:auto}}
main{{max-width:1100px;margin:auto;padding:0 20px 40px}} h2{{font-family:{pal['fonts']['display']};color:var(--pit-leaf-700);border-bottom:3px dashed var(--pit-soil-300);padding-bottom:4px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:12px}}
figure{{margin:0;background:#fff;border:2px solid var(--pit-soil-300);border-radius:12px;padding:8px;text-align:center}}
.t svg{{width:80px;height:80px}} figcaption{{font:11px ui-monospace,monospace;word-break:break-all}}
.sws{{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}} .sw{{display:flex;align-items:center;gap:8px;font-size:13px}} .sw i{{width:32px;height:32px;border-radius:8px;border:2px solid var(--pit-ink)}} .sw code{{margin-left:auto;font-size:11px}}
</style></head><body><header>{spr['ui_logo']}</header><main><h2>Palette</h2><div class="sws">{''.join(sw)}</div>{''.join(sec)}</main></body></html>"""
open(f"{OUT}/asset-sheet.html", "w").write(html)
