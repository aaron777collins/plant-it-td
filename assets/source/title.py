import json, sys
OUT = sys.argv[1]
spr = json.loads(open(f"{OUT}/sprites.js").read().split("window.SPRITES = ",1)[1].split("\n// Pot skins")[0].rstrip().rstrip(";"))
css = open(f"{OUT}/palette.css").read()
st = json.load(open(f"{OUT}/strings.json"))
pal = json.load(open(f"{OUT}/palette.json"))
import urllib.parse
fav = "data:image/svg+xml," + urllib.parse.quote(spr["favicon"])
def ic(i): return spr[i]
towers = "".join(f'<div class="sway" style="--d:{d}s;left:{x}%">{spr[t]}</div>' for t, x, d in
  [("tower_sunburst_daisy", 6, 0), ("tower_frostmint", 18, .7), ("tower_spore_puffer", 76, .3), ("tower_snapjaw", 88, 1.1)])
html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{st['game']['title']}</title><link rel="icon" href="{fav}"><style>{css}
*{{box-sizing:border-box}} html,body{{margin:0;height:100%;overflow:hidden}}
body{{font-family:var(--pit-fonts-body);color:var(--pit-ink);background:linear-gradient(#8fd6ff,var(--pit-sky) 55%,#e9f8ff);}}
.sun{{position:absolute;top:6%;right:8%;width:120px;animation:spin 40s linear infinite}}
.cloud{{position:absolute;height:40px;width:130px;background:#fff;border-radius:40px;opacity:.9;animation:drift linear infinite}}
.cloud:before,.cloud:after{{content:"";position:absolute;background:#fff;border-radius:50%}} .cloud:before{{width:60px;height:60px;top:-28px;left:18px}} .cloud:after{{width:46px;height:46px;top:-18px;left:62px}}
.hill{{position:absolute;bottom:0;border-radius:50% 50% 0 0;}}
.h1{{left:-10%;width:70%;height:34%;background:var(--pit-leaf-300)}} .h2{{right:-10%;width:75%;height:30%;background:var(--pit-leaf-500)}}
.ground{{position:absolute;bottom:0;left:0;right:0;height:18%;background:var(--pit-leaf-700);border-top:5px solid var(--pit-ink)}}
.path{{position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:26%;height:18%;background:var(--pit-soil-300);clip-path:polygon(35% 0,65% 0,100% 100%,0 100%)}}
.sway{{position:absolute;bottom:13%;width:min(12vw,110px);transform-origin:50% 95%;animation:sway 3s ease-in-out infinite;animation-delay:var(--d)}}
.sway svg,.bug svg,.sun svg{{width:100%;height:auto;display:block}}
.bug{{position:absolute;bottom:3%;width:min(8vw,70px);animation:crawl 18s linear infinite}}
.wrap{{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:2vh;padding-bottom:12vh}}
.logo{{width:min(680px,92vw);animation:bob 4s ease-in-out infinite}} .logo svg{{width:100%;height:auto}}
.tag{{font-weight:800;font-size:clamp(16px,2.4vw,24px);color:var(--pit-leaf-900);background:var(--pit-paper);padding:6px 18px;border-radius:999px;border:3px solid var(--pit-ink)}}
.btns{{display:flex;gap:16px;flex-wrap:wrap;justify-content:center}}
button{{font:900 clamp(18px,2.6vw,26px) var(--pit-fonts-display);color:var(--pit-cream);background:var(--pit-roles-primaryButton);border:4px solid var(--pit-ink);border-radius:18px;padding:12px 26px 12px 14px;
 display:flex;align-items:center;gap:10px;cursor:pointer;box-shadow:0 6px 0 var(--pit-ink);text-shadow:0 2px 0 var(--pit-ink);transition:transform .08s}}
button:hover{{transform:translateY(-2px) rotate(-1deg)}} button:active{{transform:translateY(4px);box-shadow:0 2px 0 var(--pit-ink)}}
button svg{{width:42px;height:42px}} .b2{{background:var(--pit-leaf-700)}} .b3{{background:var(--pit-soil-500)}}
.seedbar{{position:absolute;top:14px;left:14px;z-index:3;display:flex;gap:10px}}
.pill{{display:flex;align-items:center;gap:6px;background:var(--pit-paper);border:3px solid var(--pit-ink);border-radius:999px;padding:2px 14px 2px 4px;font-weight:900;font-size:20px}} .pill svg{{width:34px;height:34px}}
.ver{{position:absolute;bottom:8px;right:12px;z-index:3;color:var(--pit-cream);font-size:12px;opacity:.8}}
.seedfall{{position:absolute;width:22px;animation:fall linear infinite;opacity:.9}} .seedfall svg{{width:100%;height:auto}}
@keyframes sway{{50%{{transform:rotate(-5deg)}}}} @keyframes bob{{50%{{transform:translateY(-8px)}}}} @keyframes spin{{to{{transform:rotate(360deg)}}}}
@keyframes drift{{from{{transform:translateX(-160px)}}to{{transform:translateX(110vw)}}}}
@keyframes crawl{{from{{left:105%}}to{{left:-10%}}}}
@keyframes fall{{from{{transform:translateY(-40px) rotate(0)}}to{{transform:translateY(110vh) rotate(540deg)}}}}
@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}
</style></head><body>
<div class="sun">{spr['icon_sunlight']}</div>
<div class="cloud" style="top:12%;animation-duration:60s"></div><div class="cloud" style="top:24%;animation-duration:85s;animation-delay:-40s;transform:scale(.7)"></div>
<div class="hill h1"></div><div class="hill h2"></div><div class="ground"></div><div class="path"></div>
{towers}
<div class="bug">{spr['enemy_aphid']}</div><div class="bug" style="animation-delay:-6s;animation-duration:24s">{spr['enemy_caterpillar']}</div>
<div class="seedbar"><div class="pill">{spr['icon_seed']}<span id="seeds">0</span></div><div class="pill">{spr['icon_water']}<span id="water">0</span></div></div>
<div class="wrap"><div class="logo" role="img" aria-label="{st['game']['title']}">{spr['ui_logo']}</div>
<div class="tag">{st['game']['tagline']}</div>
<div class="btns"><button id="btn-play">{ic('icon_play').replace('#4fae45','#2f7a3a')}{st['menu']['play']}</button>
<button class="b2" id="btn-garden">{ic('icon_garden')}{st['menu']['garden']}</button>
<button class="b3" id="btn-settings">{ic('icon_settings')}{st['menu']['settings']}</button></div></div>
<div class="ver">{st['game']['version'].replace('{version}','0.1')} · {st['game']['credits']}</div>
<script>
// Title screen mock. In the real build, buttons call the game's scene manager.
const seed={json.dumps(spr['icon_seed'])};
for(let i=0;i<10;i++){{const d=document.createElement('div');d.className='seedfall';d.innerHTML=seed;d.style.left=Math.random()*100+'%';
 d.style.animationDuration=(9+Math.random()*10)+'s';d.style.animationDelay=(-Math.random()*15)+'s';document.body.appendChild(d);}}
document.querySelectorAll('button').forEach(b=>b.onclick=()=>{{b.animate([{{transform:'scale(1.1)'}},{{transform:'scale(1)'}}],{{duration:200}})}});
</script></body></html>"""
open(f"{OUT}/title-screen.html", "w").write(html)
