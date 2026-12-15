import sys, json
sys.path.insert(0, '.')
from sprites import SPR
B = json.load(open('/mnt/project-files/assets/biomes.json'))
base = B['grassColors']
def recol(s, g):
    for a, b in zip(base, g): s = s.replace(a, b).replace(a.upper(), b)
    return s
layout = [["tile_grass", "D0", "tile_grass", "tile_water_es", "tile_water_sw", "D1"],
          ["tile_path_h", "tile_path_h", "tile_path_sw", "tile_water_ne", "tile_water_nw", "tile_grass_flowers"],
          ["D1", "tile_grass", "tile_path_v", "tile_rock", "D0", "tile_grass"],
          ["tile_grass", "D2", "tile_path_ne", "tile_path_h", "tile_path_h", "tile_path_end_w"]]
cells = []
for i, (bid, b) in enumerate(B['biomes'].items()):
    ox, oy = (i % 4) * 400, (i // 4) * 300
    tiles = ""
    for r, row in enumerate(layout):
        for c, t in enumerate(row):
            if t.startswith("D"):
                k = int(t[1]); t = b['decor'][k % len(b['decor'])]
            s = SPR.get(t, SPR["tile_grass"])
            s = recol(s, b['grass']).replace('width="64" height="64"', f'x="{ox+c*64}" y="{oy+28+r*64}" width="65" height="65"', 1)
            tiles += s
    cells.append(f'<rect x="{ox-4}" y="{oy}" width="392" height="290" rx="14" fill="{b["tint"]}"/>{tiles}<text x="{ox+8}" y="{oy+20}" font: font-family="sans-serif" font-weight="700" font-size="16" fill="#fff">{b["name"]}</text>')
open('/tmp/biomes.html', 'w').write(f'<body style="margin:0;background:#222"><svg xmlns="http://www.w3.org/2000/svg" width="1600" height="600">{"".join(cells)}</svg>')
