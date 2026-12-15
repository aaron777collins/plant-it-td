import sys, re
OUT = sys.argv[1]
sp = open(f"{OUT}/sprites.js").read()
theme = open(f"{OUT}/theme.css").read()
fontfaces = "".join(re.findall(r"@font-face\{.*?\}", theme))

UI_CSS = r"""
/* ===== Plant It premium match UI kit (prefix pk-) ===== */
:root{--pk-ink:#2a1d12;--pk-paper:#fffaf0;--pk-paper2:#f3e4c4;--pk-edge:#e0cc9f;--pk-leaf:#4fae45;--pk-leaf2:#2f8a3a;--pk-leaf3:#1f6a2e;
 --pk-sun:#ffc23c;--pk-sun2:#f29a1a;--pk-red:#e8484a;--pk-red2:#b8292c;--pk-wood:#b97a40;--pk-wood2:#7d4f2a;
 --pk-disp:'Fredoka','Arial Rounded MT Bold','Trebuchet MS',sans-serif;--pk-body:'Nunito','Segoe UI',system-ui,sans-serif}
.pk{font-family:var(--pk-body);color:var(--pk-ink)}
.pk *{box-sizing:border-box}
/* capsules (currency / lives) */
.pk-cap{display:inline-flex;align-items:center;gap:8px;height:46px;padding:0 18px 0 6px;border-radius:999px;border:2.5px solid var(--pk-ink);
 background:linear-gradient(180deg,#fffdf6 0%,#f5e6c6 100%);box-shadow:inset 0 2px 0 #fff,inset 0 -3px 0 rgba(0,0,0,.07),0 4px 0 var(--pk-ink),0 10px 18px rgba(0,0,0,.25);
 font:600 22px/1 var(--pk-disp);font-variant-numeric:tabular-nums}
.pk-cap .pk-ico{width:40px;height:40px;margin-left:-2px;filter:drop-shadow(0 2px 0 rgba(0,0,0,.18))}
.pk-cap.hearts{color:#b8292c}
/* wave ribbon */
.pk-wave{position:relative;display:flex;flex-direction:column;align-items:center;gap:5px}
.pk-ribbon{position:relative;padding:8px 34px 9px;font:600 21px/1 var(--pk-disp);color:#fff;letter-spacing:.3px;
 text-shadow:0 2px 0 rgba(0,0,0,.3);background:linear-gradient(180deg,#5fbf52,#2f8a3a);border:2.5px solid var(--pk-ink);border-radius:10px;
 box-shadow:inset 0 2px 0 rgba(255,255,255,.35),0 4px 0 var(--pk-ink),0 10px 18px rgba(0,0,0,.25)}
.pk-ribbon:before,.pk-ribbon:after{content:"";position:absolute;top:9px;width:22px;height:30px;background:#26742f;border:2.5px solid var(--pk-ink);z-index:-1}
.pk-ribbon:before{left:-14px;clip-path:polygon(0 0,100% 0,100% 100%,0 100%,40% 50%);border-right:0}
.pk-ribbon:after{right:-14px;clip-path:polygon(0 0,100% 0,60% 50%,100% 100%,0 100%);border-left:0}
.pk-wavebar{width:200px;height:12px;border-radius:999px;background:rgba(42,29,18,.55);border:2px solid var(--pk-ink);overflow:hidden;box-shadow:0 3px 8px rgba(0,0,0,.25)}
.pk-wavebar i{display:block;height:100%;background:linear-gradient(180deg,#ffe08a,#f29a1a)}
/* round buttons */
.pk-round{width:52px;height:52px;border-radius:50%;border:2.5px solid var(--pk-ink);display:grid;place-items:center;cursor:pointer;
 background:radial-gradient(circle at 50% 30%,#fff3c4 0%,var(--pk-sun) 45%,var(--pk-sun2) 100%);
 box-shadow:inset 0 2px 0 rgba(255,255,255,.7),inset 0 -4px 0 rgba(0,0,0,.12),0 4px 0 var(--pk-ink),0 10px 16px rgba(0,0,0,.25);
 font:600 15px var(--pk-disp);color:var(--pk-ink);transition:transform .08s}
.pk-round:hover{transform:translateY(-2px)}.pk-round:active{transform:translateY(3px);box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 1px 0 var(--pk-ink)}
.pk-round svg{width:30px;height:30px}
.pk-round.speed{font-size:18px}
.pk-go{height:52px;padding:0 22px;border-radius:999px;border:2.5px solid var(--pk-ink);font:600 20px var(--pk-disp);color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.3);
 background:linear-gradient(180deg,#8be074,#4fae45 55%,#2f8a3a);box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 4px 0 var(--pk-ink),0 10px 16px rgba(0,0,0,.25);cursor:pointer;display:flex;align-items:center;gap:8px}
/* dock of seed-packet cards */
.pk-dock{display:flex;gap:12px;padding:10px 14px 12px;border-radius:26px;border:2.5px solid var(--pk-ink);
 background:linear-gradient(180deg,rgba(255,250,240,.96),rgba(243,228,196,.96));box-shadow:inset 0 2px 0 #fff,0 6px 0 var(--pk-ink),0 18px 30px rgba(0,0,0,.35)}
.pk-card{position:relative;width:84px;height:104px;border-radius:16px;border:2.5px solid var(--pk-ink);cursor:pointer;overflow:hidden;
 background:linear-gradient(180deg,var(--c1),var(--c2));box-shadow:inset 0 2px 0 rgba(255,255,255,.5),0 4px 0 var(--pk-ink);transition:transform .12s}
.pk-card:before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.12) 0 6px,transparent 6px 12px);height:14px;border-bottom:2px solid rgba(42,29,18,.35)}
.pk-card:hover{transform:translateY(-5px)}
.pk-card.sel{transform:translateY(-8px);box-shadow:0 0 0 3px #fff,0 0 0 6px var(--pk-sun),0 6px 0 var(--pk-ink)}
.pk-card .pk-tw{position:absolute;left:6px;top:12px;width:68px;height:68px;filter:drop-shadow(0 3px 0 rgba(0,0,0,.2))}
.pk-card .pk-cost{position:absolute;left:4px;right:4px;bottom:4px;height:24px;border-radius:999px;background:var(--pk-paper);border:2px solid var(--pk-ink);
 display:flex;align-items:center;justify-content:center;gap:2px;font:600 15px var(--pk-disp)}
.pk-card .pk-cost svg{width:18px;height:18px}
.pk-card .pk-key{position:absolute;top:16px;right:5px;width:20px;height:20px;border-radius:50%;background:var(--pk-ink);color:#fff;font:600 11px/20px var(--pk-disp);text-align:center}
.pk-card.poor{filter:saturate(.35) brightness(.92)}.pk-card.poor .pk-cost{color:var(--pk-red2)}
.pk-card.locked{filter:grayscale(1) brightness(.85);cursor:default}
/* tower panel */
.pk-panel{width:330px;border-radius:24px;border:2.5px solid var(--pk-ink);overflow:hidden;
 background:linear-gradient(180deg,var(--pk-paper),var(--pk-paper2));box-shadow:inset 0 2px 0 #fff,0 6px 0 var(--pk-ink),0 22px 40px rgba(0,0,0,.4)}
.pk-head{position:relative;display:flex;gap:12px;align-items:center;padding:14px 16px 12px 14px;color:#fff;
 background:linear-gradient(180deg,var(--c1),var(--c2));border-bottom:2.5px solid var(--pk-ink)}
.pk-head:after{content:"";position:absolute;inset:0 0 auto;height:45%;background:linear-gradient(rgba(255,255,255,.28),transparent);pointer-events:none}
.pk-medal{flex:none;width:74px;height:74px;border-radius:50%;border:2.5px solid var(--pk-ink);display:grid;place-items:center;
 background:radial-gradient(circle at 50% 35%,#fffdf6,#f1e2bf);box-shadow:inset 0 -4px 0 rgba(0,0,0,.08),0 3px 0 var(--pk-ink)}
.pk-medal svg{width:64px;height:64px;margin-top:-4px}
.pk-title{font:600 24px/1.05 var(--pk-disp);text-shadow:0 2px 0 rgba(0,0,0,.3)}
.pk-role{font:800 13px var(--pk-body);opacity:.95;margin-top:3px}
.pk-tiers{display:flex;gap:4px;margin-top:7px}
.pk-tiers b{width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);border:2px solid var(--pk-ink);background:rgba(255,255,255,.35)}
.pk-tiers b.on{background:linear-gradient(135deg,#c8f5a8,#4fae45)}
.pk-x{position:absolute;right:10px;top:10px;width:30px;height:30px;border-radius:50%;border:2px solid var(--pk-ink);background:var(--pk-paper);color:var(--pk-ink);font:600 16px/26px var(--pk-disp);text-align:center;cursor:pointer;z-index:1}
.pk-body{padding:12px 16px 16px;display:flex;flex-direction:column;gap:12px}
.pk-stat{display:grid;grid-template-columns:28px 70px 1fr 52px;align-items:center;gap:8px;font:800 14px var(--pk-body)}
.pk-stat svg{width:28px;height:28px}
.pk-meter{height:12px;border-radius:999px;background:#e7d6b0;border:2px solid var(--pk-ink);overflow:hidden;display:flex}
.pk-meter i{background:linear-gradient(180deg,#ffd76a,#f29a1a)}
.pk-meter em{background:repeating-linear-gradient(135deg,#7fd36a 0 5px,#4fae45 5px 10px)}
.pk-val{text-align:right;font:600 16px var(--pk-disp);font-variant-numeric:tabular-nums}
.pk-val small{display:block;font:800 11px var(--pk-body);color:var(--pk-leaf3)}
.pk-up{display:flex;align-items:center;gap:12px;padding:10px 12px 10px 10px;border-radius:18px;border:2.5px solid var(--pk-ink);cursor:pointer;text-align:left;width:100%;
 background:linear-gradient(180deg,#8be074,#4fae45 55%,#2f8a3a);color:#fff;box-shadow:inset 0 2px 0 rgba(255,255,255,.5),inset 0 -3px 0 rgba(0,0,0,.12),0 5px 0 var(--pk-ink),0 10px 16px rgba(0,0,0,.2);transition:transform .08s}
.pk-up:hover{transform:translateY(-2px)}.pk-up:active{transform:translateY(3px);box-shadow:0 2px 0 var(--pk-ink)}
.pk-up .pk-upico{flex:none;width:44px;height:44px;border-radius:12px;background:rgba(255,255,255,.25);border:2px solid rgba(42,29,18,.5);display:grid;place-items:center}
.pk-up .pk-upico svg{width:34px!important;height:34px!important}
.pk-up .pk-upname{font:600 18px/1.1 var(--pk-disp);text-shadow:0 2px 0 rgba(0,0,0,.25)}
.pk-up .pk-updesc{font:800 12px/1.25 var(--pk-body);opacity:.95;margin-top:2px}
.pk-up .pk-price{margin-left:auto;flex:none;display:flex;align-items:center;gap:2px;padding:4px 10px 4px 4px;border-radius:999px;background:var(--pk-paper);border:2px solid var(--pk-ink);color:var(--pk-ink);font:600 17px var(--pk-disp)}
.pk-up .pk-price>span{display:inline-block;width:24px;height:24px}
.pk-seg{display:grid;grid-template-columns:repeat(4,1fr);border:2.5px solid var(--pk-ink);border-radius:14px;overflow:hidden;background:#ead9b4}
.pk-seg button{all:unset;text-align:center;padding:8px 0;font:600 13px var(--pk-disp);cursor:pointer;color:#6b553a}
.pk-seg button+button{border-left:2px solid rgba(42,29,18,.25)}
.pk-seg button.on{background:linear-gradient(180deg,#fff,#fff3c4);color:var(--pk-ink);box-shadow:inset 0 -3px 0 var(--pk-sun)}
.pk-lbl{font:800 12px var(--pk-body);color:#8a6f4c;margin-bottom:-6px}
.pk-foot{display:flex;justify-content:space-between;align-items:center}
.pk-kills{font:800 13px var(--pk-body);color:#8a6f4c}
.pk-sell{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:2px solid var(--pk-red2);color:var(--pk-red2);font:600 14px var(--pk-disp);background:#fff0ee}
.pk-sell:hover{background:#ffe0dc}
.pk-sell>span{display:inline-block;width:20px;height:20px}
@media (prefers-reduced-motion:reduce){.pk-card,.pk-up,.pk-round{transition:none}}
"""

html = r"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Plant It match UI</title>
<meta name="claude:search" content="Polished mockup of a cartoon garden tower defense battle screen: floating health, sunlight and wave counters, round speed and pause buttons, a dock of seed-packet tower cards, and a selected plant tower's upgrade panel with tier leaves, stat meters showing the next upgrade, an upgrade button and target modes.">
<style>""" + fontfaces + UI_CSS + r"""
html,body{margin:0;height:100%;background:radial-gradient(ellipse at center,#3f8a39 0%,#2b6a2f 55%,#1d4a24 100%);overflow:hidden}
#stage{position:relative;width:1280px;height:800px;transform-origin:0 0}
#field{position:absolute;left:40px;top:84px;width:1200px;height:640px;border-radius:20px;overflow:hidden;box-shadow:0 0 0 3px #2a1d12,0 0 0 10px #8a5a33,0 0 0 12.5px #2a1d12,0 24px 50px rgba(0,0,0,.5)}
#field canvas{display:block}
.hudL{position:absolute;left:24px;top:16px;display:flex;gap:14px}
.hudC{position:absolute;left:50%;top:12px;transform:translateX(-50%)}
.hudR{position:absolute;right:24px;top:14px;display:flex;gap:12px;align-items:center}
.dock{position:absolute;left:calc(50% - 175px);bottom:14px;transform:translateX(-50%)}
.tp{position:absolute;right:58px;top:108px}
.note{position:absolute;left:58px;bottom:22px;color:#fffaf0;font:700 13px var(--pk-body);opacity:.85}
</style></head><body><div id="stage" class="pk">
<div id="field"><canvas id="cv" width="1200" height="640"></canvas></div>
<div class="hudL"><span class="pk-cap hearts"><span class="pk-ico" data-s="icon_health"></span>18</span><span class="pk-cap"><span class="pk-ico" data-s="icon_sunlight"></span>245</span></div>
<div class="hudC pk-wave"><div class="pk-ribbon">Wave 4 of 10</div><div class="pk-wavebar"><i style="width:62%"></i></div></div>
<div class="hudR"><button class="pk-go">Send early <span style="font-size:14px;opacity:.9">+12</span></button><button class="pk-round speed">2x</button><button class="pk-round" aria-label="Pause"><svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#2a1d12"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#2a1d12"/></svg></button><button class="pk-round" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" stroke="#2a1d12" stroke-width="3" stroke-linecap="round"/></svg></button></div>
<div class="dock pk-dock" id="dock"></div>
<div class="tp pk-panel" id="panel" style="--c1:#6cc45a;--c2:#2f8a3a">
 <div class="pk-head"><div class="pk-medal" data-s="tower_thornling"></div><div><div class="pk-title">Thornling</div><div class="pk-role">Rapid shooter · Garden Lv 4</div><div class="pk-tiers"><b class="on"></b><b class="on"></b><b></b></div></div><button class="pk-x" aria-label="Close">✕</button></div>
 <div class="pk-body">
  <div class="pk-stat"><span data-s="icon_damage"></span>Damage<div class="pk-meter"><i style="width:46%"></i><em style="width:18%"></em></div><div class="pk-val">14<small>+5</small></div></div>
  <div class="pk-stat"><span data-s="icon_speed"></span>Speed<div class="pk-meter"><i style="width:58%"></i><em style="width:14%"></em></div><div class="pk-val">2.8/s<small>+0.7</small></div></div>
  <div class="pk-stat"><span data-s="icon_range"></span>Range<div class="pk-meter"><i style="width:52%"></i></div><div class="pk-val">3.2</div></div>
  <button class="pk-up"><span class="pk-upico" data-s="icon_upgrade"></span><span><div class="pk-upname">Rapid Refill</div><div class="pk-updesc">Faster water uptake, shorter waits between shots.</div></span><span class="pk-price"><span data-s="icon_sunlight"></span>120</span></button>
  <div class="pk-lbl">Target</div>
  <div class="pk-seg"><button class="on">First</button><button>Last</button><button>Strong</button><button>Close</button></div>
  <div class="pk-foot"><span class="pk-kills">37 pests squashed</span><button class="pk-sell"><span data-s="icon_sell"></span>Dig up +84</button></div>
 </div></div>
</div>
<script>""" + sp + r"""
{
const S=window.SPRITES;
document.querySelectorAll('[data-s]').forEach(e=>{e.innerHTML=S[e.dataset.s];const v=e.firstChild;v.removeAttribute('width');v.removeAttribute('height');v.style.width='100%';v.style.height='100%'});
const towers=[['thornling','#6cc45a','#2f8a3a',60],['frostmint','#9fe8ff','#3aa6d0',90],['sunburst_daisy','#ffd76a','#f29a1a',110],['snapjaw','#ff9fbd','#e0567f',130],['pinecone_mortar','#c49a6c','#7d4f2a',160],['spore_puffer','#cfb0ff','#8a5ad0',140]];
const dock=document.getElementById('dock');
towers.forEach(([id,c1,c2,cost],i)=>{const d=document.createElement('div');d.className='pk-card'+(i===0?' sel':'')+(cost>245?' poor':'');d.style.setProperty('--c1',c1);d.style.setProperty('--c2',c2);
 d.innerHTML=`<span class="pk-tw">${S['tower_'+id]}</span><span class="pk-key">${i+1}</span><span class="pk-cost">${S.icon_sunlight}${cost}</span>`;d.querySelector('.pk-tw svg').setAttribute('width',68);d.querySelector('.pk-tw svg').setAttribute('height',68);dock.appendChild(d)});
// battlefield from tiles
const cv=document.getElementById('cv'),cx=cv.getContext('2d'),T=80;const img={};
const need=new Set();
const rows=[
"S...f..WW......",
"1---2..WWW.k..B",
"....|...WW.....",
".T..|.b..W..m..",
"....3----=---5.",
".f...b.ooW...|.",
"..m......W...6E",
".........W....."];
const P={S:'tile_path_start_s',E:'tile_path_end_w','-':'tile_path_h','|':'tile_path_v','1':'tile_path_ne','2':'tile_path_sw','3':'tile_path_ne','5':'tile_path_sw','6':'tile_path_ne'};
const D={T:'tile_tree',B:'tile_bush',k:'tile_stump',m:'tile_mushrooms',f:'tile_grass_flowers',b:'tile_grass','.':'tile_grass'};
const TT={W:'water',o:'stone'};
const at=(x,y)=>(rows[y]||'')[x];const same=(c,x,y)=>{const d=at(x,y);return d===c||(c==='W'&&d==='=')};
const cells=[];
rows.forEach((r,y)=>[...r].forEach((c,x)=>{let id;const cc=c==='='?'W':c;
 const m=TT[cc]?(same(cc,x,y-1)?'n':'')+(same(cc,x+1,y)?'e':'')+(same(cc,x,y+1)?'s':'')+(same(cc,x-1,y)?'w':''):'';
 if(c==='=')id='tile_bridge_h_'+(m||'none');else if(TT[c])id=`tile_${TT[c]}_${m||'none'}`;else id=P[c]||D[c]||'tile_grass';
 cells.push([id,x,y]);if(TT[cc])for(const [k,dx,dy] of [['ne',1,-1],['nw',-1,-1],['se',1,1],['sw',-1,1]])if(same(cc,x+dx,y)&&same(cc,x,y+dy)&&!same(cc,x+dx,y+dy))cells.push([`tile_${TT[cc]}_notch_${k}`,x,y])}));
const ents=[['tower_thornling',5,3,1],['tower_frostmint',6,5,1],['tower_sunburst_daisy',8,3,1],['tower_spore_puffer',11,3,1],['tower_snapjaw',12,5,1],
 ['enemy_aphid',2.6,1,.62,1],['enemy_aphid',3.3,1,.62,1],['enemy_caterpillar',4,2.3,.7],['enemy_beetle',6.6,4,.7,1],['enemy_garden_snail',10.6,4,.7,1],['enemy_locust',8.6,1.8,.75,1]];
const all=[...cells.map(c=>c[0]),...ents.map(e=>e[0]),'proj_thorn','fx_frozen'];let n=0;
all.forEach(id=>{if(img[id])return;const i=new Image();i.onload=()=>{if(++n===Object.keys(img).length)draw()};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(S[id]);img[id]=i});
function draw(){cells.forEach(([id,x,y])=>cx.drawImage(img[id],x*T-0.5,y*T-0.5,T+1,T+1));
 // selected range
 cx.save();cx.beginPath();cx.arc(5.5*T,3.5*T,3.2*T,0,7);cx.fillStyle='rgba(255,255,255,.14)';cx.fill();cx.setLineDash([12,9]);cx.lineWidth=3;cx.strokeStyle='rgba(255,255,255,.85)';cx.stroke();cx.restore();
 cx.save();cx.beginPath();cx.ellipse(5.5*T,3.5*T+30,34,12,0,0,7);cx.strokeStyle='#ffc23c';cx.lineWidth=4;cx.stroke();cx.restore();
 ents.forEach(([id,x,y,s,f])=>{const w=T*s*1.25;cx.save();cx.translate(x*T+T/2,y*T+T/2);if(f)cx.scale(-1,1);cx.drawImage(img[id],-w/2,-w/2-6,w,w);cx.restore();
  if(id.startsWith('enemy')){cx.fillStyle='#2a1d12';cx.fillRect(x*T+T/2-20,y*T+T/2-40,40,8);cx.fillStyle='#7fd36a';cx.fillRect(x*T+T/2-18,y*T+T/2-38,36*(.4+((x*7)%5)/8),4)}});
 cx.save();cx.translate(4.5*T,2.2*T);cx.rotate(-2.4);cx.drawImage(img.proj_thorn,-14,-14,28,28);cx.restore();
 cx.drawImage(img.fx_frozen,6.6*T+12,4*T+8,46,46);
}
function fit(){const s=Math.min(innerWidth/1280,innerHeight/800);const st=document.getElementById('stage');st.style.transform=`scale(${s})`;st.style.marginLeft=((innerWidth-1280*s)/2)+'px'}
addEventListener('resize',fit);fit();
document.querySelectorAll('.pk-seg button').forEach(b=>b.onclick=()=>{b.parentNode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
document.querySelectorAll('.pk-card').forEach(c=>c.onclick=()=>{document.querySelectorAll('.pk-card').forEach(x=>x.classList.toggle('sel',x===c))});
}
</script></body></html>"""
open(f"{OUT}/match-ui-mockup.html", "w").write(html)
open(f"{OUT}/match-ui-kit.css", "w").write("/* Plant It premium match UI kit. Needs the Fredoka/Nunito @font-face from theme.css. Markup reference: match-ui-mockup.html */\n" + UI_CSS)
