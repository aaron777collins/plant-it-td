import json, sys, math, urllib.parse
OUT = sys.argv[1]
spr = json.loads(open(f"{OUT}/sprites.js").read().split("window.SPRITES = ", 1)[1].split("\n// Pot skins")[0].rstrip().rstrip(";"))
st = json.load(open(f"{OUT}/strings.json"))
theme = open(f"{OUT}/theme.css").read()
fontfaces = "".join(b + "}" for b in theme.split("}") if "@font-face" in b)
fav = "data:image/svg+xml," + urllib.parse.quote(spr["favicon"])
tips = st["tips"] if isinstance(st["tips"], list) else list(st["tips"].values())

def R(k): return ((math.sin(k * 91.7) * 43758.5) % 1 + 1) % 1
trees = "".join(f'<circle cx="{i*58-20+(i%3)*12}" cy="{440-(i*13%22)}" r="{44+(i*37%24)}" fill="#8cc576"/>' for i in range(24))
trees2 = "".join(f'<circle cx="{i*50-10+(i%2)*16}" cy="{462-(i*7%14)}" r="{32+(i*29%18)}" fill="#64a852"/>' for i in range(28))
pickets = "".join(f'<path d="M{x} 540V494l9-9 9 9v46z" fill="#fff8ea" stroke="#2a1d12" stroke-width="2.5" stroke-linejoin="round"/>' for x in range(-6, 1290, 26) if not 560 < x < 700)
stripes = "".join(f'<path d="M{i*120} 800L{i*120+200} 530h60L{i*120+60} 800z" fill="#fff" opacity=".05"/>' for i in range(-2, 14))
tufts = "".join(f'<path d="M{x:.0f} {y:.0f}q-2-9 -6-12M{x:.0f} {y:.0f}q0-10 2-14M{x:.0f} {y:.0f}q3-8 7-10" stroke="#3f8f3a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".5"/>' for i in range(30) for x, y in [(R(i+11)*1280, 560+R(i+13)*230)] if not 470 < x < 810)
pebbles = "".join(f'<ellipse cx="{640+(R(i)-.5)*(60+R(i+2)*300*(R(i+5))):.0f}" cy="{540+R(i+5)*260:.0f}" rx="{2+R(i+5)*3:.1f}" ry="{1.5+R(i+7)*2:.1f}" fill="#b9a27a" opacity=".8"/>' for i in range(60))
clouds = "".join(f'<g class="cl" style="--d:{d}s;--y:{y}px"><path d="M0 40c-18 0-18-26 0-26 4-16 30-20 40-6 10-12 34-6 34 10 16 0 16 22 0 22z" fill="#fff" stroke="#2a1d12" stroke-width="3" stroke-opacity=".15" transform="scale({sc})"/></g>' for d, y, sc in [(-10, 90, 1.4), (-55, 170, 1.0), (-90, 60, .8)])
bg = f'''<svg class="bg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fcaf2"/><stop offset=".7" stop-color="#cdeeff"/><stop offset="1" stop-color="#f2fbff"/></linearGradient>
<linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93d266"/><stop offset=".5" stop-color="#6fbb4f"/><stop offset="1" stop-color="#4c9a3d"/></linearGradient>
<radialGradient id="light" cx=".5" cy=".38" r=".6"><stop offset="0" stop-color="#fff8c8" stop-opacity=".45"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
<radialGradient id="vig" cx=".5" cy=".5" r=".75"><stop offset=".62" stop-color="#103010" stop-opacity="0"/><stop offset="1" stop-color="#103010" stop-opacity=".5"/></radialGradient></defs>
<rect width="1280" height="560" fill="url(#sky)"/>
<g transform="translate(1090 110)"><circle r="62" fill="#ffd54a" stroke="#2a1d12" stroke-width="4"/><circle r="62" fill="#fff3b0" opacity=".35" transform="translate(-12 -12) scale(.6)"/></g>
{clouds}
<g>{trees}</g><g>{trees2}</g>
<rect y="500" width="1280" height="300" fill="url(#lawn)"/>{stripes}
<path d="M-10 510H570M710 510H1290M-10 530H570M710 530H1290" stroke="#2a1d12" stroke-width="9"/><path d="M-10 510H570M710 510H1290M-10 530H570M710 530H1290" stroke="#f3e6cc" stroke-width="4.5"/>
{pickets}
<path d="M570 540V478M710 540V478" stroke="#2a1d12" stroke-width="16" stroke-linecap="round"/><path d="M570 540V478M710 540V478" stroke="#c98a4b" stroke-width="10" stroke-linecap="round"/>
<path d="M600 540L520 800H760L680 540z" fill="#2a1d12" opacity=".9"/><path d="M604 540L527 800H753L676 540z" fill="#e9dbb8"/>{pebbles}
{tufts}
<rect width="1280" height="800" fill="url(#light)"/><rect width="1280" height="800" fill="url(#vig)"/></svg>'''

def bed(x, ids):
    pots = "".join(f'<div class="sway" style="left:{20+i*118}px;--d:{i*0.7+x/500:.2f}s">{spr[t]}</div>' for i, t in enumerate(ids))
    return f'<div class="bed" style="left:{x}px">{pots}</div>'
beds = bed(40, ["tower_sunburst_daisy", "tower_frostmint", "tower_thornling"]) + bed(880, ["tower_spore_puffer", "tower_snapjaw", "tower_pinecone_mortar"])

html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="claude:search" content="Premium title screen and loading screen for a cartoon plant tower defense game: painted garden backdrop, glossy logo, potted plant towers swaying, bees, Defend and My Garden buttons, and a sprout-growing loading bar with tips.">
<title>{st['game']['title']}</title><link rel="icon" href="{fav}"><style>{fontfaces}
:root{{--ink:#2a1d12;--paper:#fffaf0;--paper2:#f3e4c4;--disp:'Fredoka','Arial Rounded MT Bold',sans-serif;--body:'Nunito',system-ui,sans-serif}}
*{{box-sizing:border-box}}html,body{{margin:0;height:100%;overflow:hidden;background:#2b4a22}}
#stage{{position:absolute;left:0;top:0;width:1280px;height:800px;transform-origin:0 0;overflow:hidden;font-family:var(--body);color:var(--ink)}}
.bg{{position:absolute;inset:0;width:100%;height:100%}}
.cl{{transform:translate(-200px,var(--y));animation:drift 120s linear infinite;animation-delay:var(--d)}}
@keyframes drift{{to{{transform:translate(1400px,var(--y))}}}}
.bed{{position:absolute;bottom:40px;width:380px;height:150px}}
.bed:before{{content:"";position:absolute;left:0;right:0;bottom:0;height:70px;border-radius:16px;border:4px solid var(--ink);
 background:repeating-linear-gradient(180deg,#a8683a 0 20px,#8a5229 20px 23px);box-shadow:inset 0 4px 0 rgba(255,255,255,.25),0 8px 0 rgba(0,0,0,.2)}}
.bed:after{{content:"";position:absolute;left:12px;right:12px;bottom:56px;height:16px;border-radius:10px;background:#5e3a1f;border:3px solid var(--ink)}}
.sway{{position:absolute;bottom:52px;width:112px;height:112px;transform-origin:50% 92%;animation:sway 3.2s ease-in-out infinite;animation-delay:var(--d);z-index:1;filter:drop-shadow(0 6px 4px rgba(0,0,0,.3))}}
.sway svg{{width:100%;height:100%}}
@keyframes sway{{50%{{transform:rotate(-3deg) scaleY(1.02)}}}}
.logo{{position:absolute;left:50%;top:40px;width:760px;margin-left:-380px;animation:bob 4.5s ease-in-out infinite;filter:drop-shadow(0 10px 10px rgba(0,0,0,.25))}}
.logo svg{{width:100%;height:auto;display:block}}
@keyframes bob{{50%{{transform:translateY(-8px)}}}}
.tag{{position:absolute;left:50%;top:400px;transform:translateX(-50%);white-space:nowrap;font:800 20px var(--body);color:#3d2a17;padding:8px 26px;border-radius:999px;border:3px solid var(--ink);
 background:linear-gradient(180deg,#fffdf6,#f5e6c6);box-shadow:inset 0 2px 0 #fff,0 4px 0 var(--ink),0 10px 18px rgba(0,0,0,.2)}}
.btns{{position:absolute;left:50%;top:478px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:16px}}
.btn{{display:flex;align-items:center;gap:12px;border:3px solid var(--ink);border-radius:26px;cursor:pointer;font:700 26px var(--disp);color:#fff;padding:0 30px 0 18px;height:72px;
 text-shadow:0 2px 0 rgba(0,0,0,.35);transition:transform .12s cubic-bezier(.34,1.56,.64,1),box-shadow .12s;position:relative}}
.btn:hover{{transform:translateY(-2px)}}.btn:active{{transform:translateY(3px)}}
.btn>span{{width:46px;height:46px;display:block}}.btn>span svg{{width:100%;height:100%}}
.go{{height:92px;font-size:40px;padding:0 44px 0 22px;background:linear-gradient(180deg,#8be074,#4fae45 55%,#2f8a3a);
 box-shadow:inset 0 3px 0 rgba(255,255,255,.5),inset 0 -5px 0 rgba(0,0,0,.15),0 6px 0 var(--ink),0 16px 24px rgba(0,0,0,.3);animation:pulse 3s ease-in-out infinite}}
.go>span{{width:60px;height:60px}}
.go:active{{box-shadow:inset 0 3px 0 rgba(255,255,255,.5),0 2px 0 var(--ink)}}
@keyframes pulse{{0%,80%,100%{{box-shadow:inset 0 3px 0 rgba(255,255,255,.5),inset 0 -5px 0 rgba(0,0,0,.15),0 6px 0 var(--ink),0 16px 24px rgba(0,0,0,.3)}}90%{{box-shadow:inset 0 3px 0 rgba(255,255,255,.5),inset 0 -5px 0 rgba(0,0,0,.15),0 6px 0 var(--ink),0 16px 24px rgba(0,0,0,.3),0 0 0 10px rgba(255,255,255,.35)}}}}
.paper{{color:#3d2a17;text-shadow:none;background:linear-gradient(180deg,#fffdf6,#f5e6c6);box-shadow:inset 0 2px 0 #fff,inset 0 -3px 0 rgba(0,0,0,.07),0 5px 0 var(--ink),0 12px 18px rgba(0,0,0,.25)}}
.round{{position:absolute;width:64px;height:64px;border-radius:50%;border:3px solid var(--ink);display:grid;place-items:center;cursor:pointer;
 background:linear-gradient(180deg,#ffe27a,#ffc23c 60%,#f29a1a);box-shadow:inset 0 2px 0 rgba(255,255,255,.7),0 4px 0 var(--ink),0 10px 16px rgba(0,0,0,.25)}}
.round span{{width:40px;height:40px;display:block}}.round svg{{width:100%;height:100%}}
.pills{{position:absolute;left:20px;top:20px;display:flex;gap:12px}}
.pill{{display:flex;align-items:center;gap:8px;height:50px;padding:0 20px 0 8px;border-radius:999px;border:3px solid var(--ink);font:700 24px var(--disp);
 background:linear-gradient(180deg,#fffdf6,#f5e6c6);box-shadow:inset 0 2px 0 #fff,0 4px 0 var(--ink),0 10px 18px rgba(0,0,0,.2)}}
.pill span{{width:36px;height:36px;display:block}}.pill svg{{width:100%;height:100%}}
.foot{{position:absolute;bottom:10px;left:50%;transform:translateX(-50%);font:800 12px var(--body);color:#fff;opacity:.85;text-shadow:0 1px 2px rgba(0,0,0,.5);white-space:nowrap}}
.bee{{position:absolute;width:34px;height:34px;pointer-events:none;z-index:3}}.bee svg{{width:100%;height:100%}}
/* ---- loading screen ---- */
#load{{position:absolute;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
 background:radial-gradient(ellipse at 50% 40%,#fffaf0 0,#f3e4c4 60%,#d9c08e 100%);transition:opacity .45s ease,transform .45s ease}}
#load.done{{opacity:0;transform:scale(1.04);pointer-events:none}}
#load .lg{{width:520px}}#load .lg svg{{width:100%;height:auto;display:block}}
.grow{{position:relative;width:120px;height:150px}}
.grow .pot{{position:absolute;left:10px;bottom:0;width:100px;height:100px}}.grow .pot svg{{width:100%;height:100%}}
.grow .stem{{position:absolute;left:57px;bottom:58px;width:6px;border-radius:3px;background:#2f7a3a;border:2px solid var(--ink);height:0;transition:height .25s ease}}
.grow .lf{{position:absolute;width:34px;height:18px;border-radius:100% 0;background:#93d86a;border:2.5px solid var(--ink);transform:scale(0);transition:transform .35s cubic-bezier(.34,1.56,.64,1)}}
.grow .lf.on{{transform:scale(1)}}
.bar{{width:420px;height:26px;border-radius:999px;border:3px solid var(--ink);background:rgba(42,29,18,.15);overflow:hidden;box-shadow:inset 0 3px 0 rgba(0,0,0,.12),0 4px 0 var(--ink)}}
.bar i{{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(180deg,#8be074,#4fae45 60%,#2f8a3a);box-shadow:inset 0 3px 0 rgba(255,255,255,.45);transition:width .25s ease}}
.step{{font:700 18px var(--disp);color:#5e3a1f;height:22px}}
.tip{{max-width:560px;text-align:center;font:800 15px var(--body);color:#7a6244;min-height:40px}}.tip b{{color:#2f7a3a}}
.tap{{font:700 26px var(--disp);color:#2f7a3a;opacity:0;animation:none}}.tap.on{{opacity:1;animation:blink 1.4s ease-in-out infinite}}
@keyframes blink{{50%{{opacity:.45}}}}
@media (prefers-reduced-motion:reduce){{*{{animation:none!important;transition:none!important}}}}
</style></head><body><div id="stage">
{bg}
{beds}
<div class="logo" role="img" aria-label="{st['game']['title']}">{spr['ui_logo']}</div>
<div class="tag">{st['game']['tagline']}</div>
<div class="btns">
 <div class="btn go" id="btn-play"><span>{spr['icon_play']}</span>{st['menu']['play']}</div>
 <div class="btn paper" id="btn-garden"><span>{spr['icon_garden']}</span>{st['menu']['garden']}</div>
</div>
<div class="pills"><div class="pill"><span>{spr['icon_seed']}</span>1,240</div><div class="pill"><span>{spr['icon_water']}</span>386</div></div>
<div class="round" style="right:20px;top:20px"><span>{spr['icon_settings']}</span></div>
<div class="round" style="right:96px;top:20px;background:linear-gradient(180deg,#c9a6f2,#9b6bd6 60%,#7a4fb8)"><span>{spr['icon_music_on']}</span></div>
<div class="foot">{st['game']['version'].replace('{version}','1.0')} · {st['game']['credits']}</div>
<div id="load">
 <div class="lg">{spr['ui_logo']}</div>
 <div class="grow"><div class="stem" id="stem"></div><div class="lf" id="l1" style="left:28px;bottom:86px;transform-origin:100% 50%"></div><div class="lf" id="l2" style="left:62px;bottom:110px;border-radius:0 100%;transform-origin:0 50%"></div><div class="lf" id="l3" style="left:30px;bottom:132px;transform-origin:100% 50%"></div><div class="pot">{spr['ui_plot_tilled'] if False else spr['tower_thornling'].split('<path d="M32 42V30"')[0] + '</svg>'}</div></div>
 <div class="bar"><i id="bar"></i></div>
 <div class="step" id="step"></div>
 <div class="tip" id="tip"></div>
 <div class="tap" id="tap">{st['menu']['pressToStart']}</div>
</div>
</div>
<script>
const S={json.dumps({k: spr[k] for k in ['critter_bee', 'critter_bee_flap']})};
const TIPS={json.dumps(tips)};
function fit(){{const s=Math.min(innerWidth/1280,innerHeight/800);const st=document.getElementById('stage');st.style.transform=`scale(${{s}})`;st.style.left=((innerWidth-1280*s)/2)+'px';st.style.top=((innerHeight-800*s)/2)+'px'}}
addEventListener('resize',fit);fit();
// Loading: the real game advances this as it rasterizes sprites, recolors biome tiles and builds sounds.
// The final "tap to start" is needed anyway: browsers only allow music after a tap/click.
const steps=['Drawing sprites','Growing the 7 biomes','Tuning the sounds','Watering the garden'];
let p=0;const tipEl=document.getElementById('tip');tipEl.innerHTML='<b>Tip:</b> '+TIPS[Math.floor(Math.random()*TIPS.length)];
const skip=new URLSearchParams(location.search).has('title');
function tick(){{p=Math.min(1,p+0.012+Math.random()*0.02);document.getElementById('bar').style.width=(p*100)+'%';
 document.getElementById('stem').style.height=(p*80)+'px';['l1','l2','l3'].forEach((id,i)=>document.getElementById(id).classList.toggle('on',p>(i+1)/3.2));
 document.getElementById('step').textContent=p<1?steps[Math.min(3,Math.floor(p*4))]+'…':'Ready!';
 if(p<1)setTimeout(tick,40);else document.getElementById('tap').classList.add('on')}}
const hold=new URLSearchParams(location.search).get('load');
if(new URLSearchParams(location.search).has('static'))document.body.insertAdjacentHTML('beforeend','<style>*{{transition:none!important}}</style>');
if(skip)document.getElementById('load').classList.add('done');else if(hold){{p=+hold;document.getElementById('bar').style.width=(p*100)+'%';document.getElementById('stem').style.height=(p*80)+'px';['l1','l2','l3'].forEach((id,i)=>document.getElementById(id).classList.toggle('on',p>(i+1)/3.2));document.getElementById('step').textContent=steps[Math.min(3,Math.floor(p*4))]+'…'}}else tick();
document.getElementById('load').addEventListener('click',()=>{{if(p>=1)document.getElementById('load').classList.add('done')}});
// calm bees between the beds
const bees=[0,1,2].map(i=>{{const e=document.createElement('div');e.className='bee';document.getElementById('stage').appendChild(e);return {{e,ph:i*2.1,cx:[200,1060,350][i],cy:[560,560,600][i]}}}});
function loop(now){{const t=now/1000;bees.forEach(b=>{{const x=b.cx+Math.sin(t*.35+b.ph)*90,y=b.cy+Math.sin(t*.7+b.ph)*24+Math.sin(t*7)*1.5;const dx=Math.cos(t*.35+b.ph);
 b.e.innerHTML=S[(Math.floor(t*12+b.ph)%2)?'critter_bee':'critter_bee_flap'];b.e.style.transform=`translate(${{x}}px,${{y}}px) scaleX(${{dx>0?-1:1}})`}});requestAnimationFrame(loop)}}
requestAnimationFrame(loop);
</script></body></html>"""
open(f"{OUT}/title-screen.html", "w").write(html)
