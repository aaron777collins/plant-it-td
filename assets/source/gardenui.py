import sys, re
OUT = sys.argv[1]
sp = open(f"{OUT}/sprites.js").read()
theme = open(f"{OUT}/theme.css").read()
fontfaces = "".join(re.findall(r"@font-face\{.*?\}", theme))
kit = open(f"{OUT}/match-ui-kit.css").read()

GARDEN_CSS = r"""
/* ===== garden scene additions (prefix pk-g) ===== */
.pk-g-plot{position:absolute;width:136px;height:136px;cursor:pointer;transition:transform .12s}
.pk-g-plot:hover{transform:translateY(-4px)}
.pk-g-plot>.spr{position:absolute;inset:-12px;filter:drop-shadow(0 8px 6px rgba(0,0,0,.35))}
.pk-g-tag{position:absolute;left:50%;bottom:-10px;transform:translateX(-50%);white-space:nowrap;display:flex;align-items:center;gap:6px;
 padding:3px 10px;border-radius:999px;border:2px solid var(--pk-ink);background:var(--pk-paper);box-shadow:0 3px 0 var(--pk-ink);font:600 14px var(--pk-disp)}
.pk-g-tag .ring{width:18px;height:18px;border-radius:50%;background:conic-gradient(var(--pk-leaf) calc(var(--p)*1%),#e3d2ab 0);border:2px solid var(--pk-ink)}
.pk-g-tag.ready{background:linear-gradient(180deg,#d9f5b8,#93d86a)}
.pk-g-tag.water{color:#1d6f96}
.pk-g-plot.sel .spr{filter:drop-shadow(0 0 0 #fff) drop-shadow(0 0 6px #fff) drop-shadow(0 6px 4px rgba(0,0,0,.28))}
.pk-g-plot.locked .spr{filter:saturate(.5) brightness(.9) drop-shadow(0 6px 4px rgba(0,0,0,.2))}
.pk-g-buy{position:absolute;left:50%;top:58%;transform:translate(-50%,-50%);display:flex;align-items:center;gap:4px;padding:6px 12px 6px 6px;border-radius:999px;border:2.5px solid var(--pk-ink);
 background:linear-gradient(180deg,#ffe08a,var(--pk-sun) 55%,var(--pk-sun2));box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 4px 0 var(--pk-ink);font:600 15px var(--pk-disp);white-space:nowrap}
.pk-g-buy>span{display:inline-block;width:24px;height:24px}
.pk-g-bld{position:absolute;width:120px;height:120px}
.pk-g-bld>.spr{position:absolute;inset:0;filter:drop-shadow(0 6px 4px rgba(0,0,0,.25))}
.pk-g-bld.ghost{border:3px dashed rgba(255,255,255,.85);border-radius:24px;background:rgba(255,255,255,.12)}
.pk-g-bld.ghost>.spr{inset:18px;filter:grayscale(1) brightness(2.2) opacity(.35)}
.pk-g-bld.ghost .bp{right:-12px;top:-12px}
.pk-g-bld .bp{position:absolute;right:-6px;top:-6px;width:42px;height:42px;filter:drop-shadow(0 3px 0 rgba(0,0,0,.25))}
.pk-g-pop{position:absolute;width:280px;border-radius:20px;border:2.5px solid var(--pk-ink);background:linear-gradient(180deg,var(--pk-paper),var(--pk-paper2));
 box-shadow:inset 0 2px 0 #fff,0 6px 0 var(--pk-ink),0 18px 34px rgba(0,0,0,.35);padding:12px 14px 14px}
.pk-g-pop:after{content:"";position:absolute;left:36px;bottom:-14px;width:22px;height:22px;background:var(--pk-paper2);border-right:2.5px solid var(--pk-ink);border-bottom:2.5px solid var(--pk-ink);transform:rotate(45deg)}
.pk-g-pop h3{margin:0;font:600 20px var(--pk-disp)}
.pk-g-pop p{margin:2px 0 10px;font:800 13px var(--pk-body);color:#7a6244}
.pk-g-prog{height:14px;border-radius:999px;border:2px solid var(--pk-ink);background:#e7d6b0;overflow:hidden;margin-bottom:10px}
.pk-g-prog i{display:block;height:100%;background:repeating-linear-gradient(135deg,#7fd36a 0 6px,#4fae45 6px 12px)}
.pk-g-row{display:flex;gap:8px}
.pk-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;height:42px;border-radius:14px;border:2.5px solid var(--pk-ink);font:600 15px var(--pk-disp);cursor:pointer;
 background:linear-gradient(180deg,#ffe08a,var(--pk-sun) 55%,var(--pk-sun2));box-shadow:inset 0 2px 0 rgba(255,255,255,.6),0 4px 0 var(--pk-ink)}
.pk-btn.blue{background:linear-gradient(180deg,#9fe0ff,#4fb8e6 55%,#2f8fc0);color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.25)}
.pk-btn>span{display:inline-block;width:26px;height:26px}
.pk-side{position:absolute;right:20px;top:92px;width:318px}
.pk-side .pk-head{padding:12px 16px}
.pk-trow{display:grid;grid-template-columns:52px 1fr;gap:10px;align-items:center;padding:8px 4px}
.pk-trow+.pk-trow{border-top:2px dashed var(--pk-edge)}
.pk-trow .por{width:52px;height:52px;border-radius:50%;border:2px solid var(--pk-ink);background:radial-gradient(circle at 50% 35%,#fffdf6,#f1e2bf);display:grid;place-items:center}
.pk-trow .por svg{width:46px;height:46px;margin-top:-3px}
.pk-trow b{font:600 16px var(--pk-disp)}
.pk-tracks{display:flex;gap:8px;margin-top:4px;flex-wrap:wrap}
.pk-track{display:flex;align-items:center;gap:4px}
.pk-track>span:first-child{display:inline-block;width:22px;height:22px}
.pk-pips{display:flex;gap:1.5px}
.pk-pips i{display:block;width:4px;height:12px;border-radius:2px;background:#e3d2ab;border:1px solid rgba(42,29,18,.5)}
.pk-pips i.on{background:var(--pk-leaf)}
.pk-trow.lock{opacity:.55;filter:grayscale(.8)}
.pk-trow.lock small{font:800 12px var(--pk-body);color:#7a6244}
.pk-defend{position:absolute;right:20px;bottom:20px;height:86px;padding:0 34px 0 20px;border-radius:26px;border:3px solid var(--pk-ink);display:flex;align-items:center;gap:12px;cursor:pointer;
 font:600 36px var(--pk-disp);color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.3);background:linear-gradient(180deg,#8be074,#4fae45 55%,#2f8a3a);
 box-shadow:inset 0 3px 0 rgba(255,255,255,.5),inset 0 -5px 0 rgba(0,0,0,.12),0 7px 0 var(--pk-ink),0 18px 30px rgba(0,0,0,.35)}
.pk-defend>span{display:inline-block;width:52px;height:52px}
.pk-defend small{display:block;font:800 14px var(--pk-body);text-shadow:none;opacity:.95;margin-top:-4px}
.pk-chip{display:inline-flex;align-items:center;height:30px;padding:0 12px;border-radius:999px;background:rgba(31,106,46,.92);color:#fff;font:600 14px var(--pk-disp);border:2px solid var(--pk-ink);box-shadow:0 3px 0 var(--pk-ink)}
"""

html = r"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Plant It garden UI</title>
<meta name="claude:search" content="Polished mockup of the idle garden hub in a cartoon plant tower defense game: a lawn scene with wooden raised beds growing tower plants, a rain barrel, locked blueprint buildings, seed and water counters, a tower upgrade list with track pips and a big Defend button.">
<style>""" + fontfaces + kit + GARDEN_CSS + r"""
html,body{margin:0;height:100%;background:#2b6a2f;overflow:hidden}
#stage{position:relative;width:1280px;height:800px;transform-origin:0 0;overflow:hidden}
#bg{position:absolute;inset:0}
.vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 45% 50%,transparent 55%,rgba(20,50,20,.45) 100%)}
.hudL{position:absolute;left:20px;top:16px;display:flex;gap:12px;align-items:center}
.hudC{position:absolute;left:44%;top:12px;transform:translateX(-50%)}
.hudR{position:absolute;right:20px;top:14px;display:flex;gap:10px}
</style></head><body><div id="stage" class="pk">
<svg id="bgsvg" viewBox="0 0 1280 800" width="1280" height="800" style="position:absolute;inset:0"></svg>
<div id="scene"></div>
<div class="hudL"><span class="pk-cap"><span class="pk-ico" data-s="icon_seed"></span>1,240</span><span class="pk-cap"><span class="pk-ico" data-s="icon_water"></span>386</span><span class="pk-chip">+42 Water/h</span></div>
<div class="hudC pk-wave"><div class="pk-ribbon">My Garden</div></div>
<div class="hudR"><button class="pk-round" aria-label="Settings"><span data-s="icon_settings" style="width:34px;height:34px;display:block"></span></button></div>
<div class="pk-side pk-panel" style="--c1:#c98a4b;--c2:#8a5a33">
 <div class="pk-head"><div><div class="pk-title">Tower upgrades</div><div class="pk-role">Spend Water to make towers stronger for good</div></div></div>
 <div class="pk-body" id="tlist" style="gap:0;padding-top:6px"></div>
</div>
<button class="pk-defend"><span data-s="icon_map"></span><div>Defend!<small>Course 7 · Veggie Patch</small></div></button>
</div>
<script>""" + sp + r"""
{
const S=window.SPRITES;
const fill=(e,id)=>{e.innerHTML=S[id];const v=e.firstChild;v.removeAttribute('width');v.removeAttribute('height');v.style.width='100%';v.style.height='100%'};
document.querySelectorAll('[data-s]').forEach(e=>fill(e,e.dataset.s));
// ---- illustrated backdrop (one continuous painting, no tiles) ----
const blob=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
let trees='';for(let i=0;i<22;i++){const x=i*64-20+(i%3)*14,r=46+(i*37%22);trees+=blob(x,118-(i*13%20),r,'#7fb86a')}
let trees2='';for(let i=0;i<26;i++){const x=i*54-10+(i%2)*18,r=34+(i*29%18);trees2+=blob(x,138-(i*7%14),r,'#5d9f4d')}
let pickets='';for(let x=-6;x<1290;x+=26)pickets+=`<path d="M${x} 196V150l9-9 9 9v46z" fill="#fff8ea" stroke="#2a1d12" stroke-width="2.5" stroke-linejoin="round"/>`;
let stripes='';for(let i=-2;i<16;i++)stripes+=`<path d="M${i*110} 800L${i*110+260} 190h55L${i*110+55} 800z" fill="#fff" opacity=".045"/>`;
let pebbles='';const R=(k)=>((Math.sin(k*91.7)*43758.5)%1+1)%1;for(let i=0;i<70;i++){const t=R(i),x=1040+(-520*t)+(R(i+9)-.5)*60,y=800-470*t+(R(i+3)-.5)*30;pebbles+=`<ellipse cx="${x}" cy="${y}" rx="${2+R(i+5)*3}" ry="${1.5+R(i+7)*2}" fill="#b9a27a" opacity=".8"/>`}
let mulch='';for(let i=0;i<260;i++){mulch+=`<rect x="${196+R(i)*620}" y="${226+R(i+1)*364}" width="${3+R(i+2)*5}" height="2" rx="1" fill="${R(i+4)>.5?'#8a5a33':'#4e2f1a'}" opacity=".55" transform="rotate(${R(i+3)*180} ${196+R(i)*620} ${226+R(i+1)*364})"/>`}
let tufts='';for(let i=0;i<40;i++){const x=R(i+11)*1280,y=230+R(i+13)*560;if(x>180&&x<830&&y>200&&y<600)continue;tufts+=`<path d="M${x} ${y}q-2-9 -6-12M${x} ${y}q0-10 2-14M${x} ${y}q3-8 7-10" stroke="#3f8f3a" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".55"/>`}
let flowers='';[[120,700],[160,730],[880,660],[930,700],[60,330],[905,250]].forEach(([x,y],i)=>{const c=['#ff7aa2','#fff','#ffc23c'][i%3];flowers+=`<path d="M${x} ${y}v12" stroke="#2f7a3a" stroke-width="2"/>`+[0,1,2,3,4].map(k=>`<circle cx="${x+4*Math.cos(k*1.256)}" cy="${y+4*Math.sin(k*1.256)}" r="3" fill="${c}" stroke="#2a1d12" stroke-width="1"/>`).join('')+`<circle cx="${x}" cy="${y}" r="2" fill="#ffc23c"/>`});
document.getElementById('bgsvg').innerHTML=`
<defs>
 <linearGradient id="gsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd8f5"/><stop offset="1" stop-color="#e3f5ff"/></linearGradient>
 <linearGradient id="glawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fcf62"/><stop offset=".45" stop-color="#6fbb4f"/><stop offset="1" stop-color="#4f9e3f"/></linearGradient>
 <radialGradient id="glight" cx=".38" cy=".45" r=".55"><stop offset="0" stop-color="#fff8c8" stop-opacity=".35"/><stop offset="1" stop-color="#fff8c8" stop-opacity="0"/></radialGradient>
 <radialGradient id="gvig" cx=".45" cy=".5" r=".75"><stop offset=".6" stop-color="#103010" stop-opacity="0"/><stop offset="1" stop-color="#103010" stop-opacity=".45"/></radialGradient>
 <linearGradient id="gmulch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4f2e"/><stop offset="1" stop-color="#5e3a1f"/></linearGradient>
</defs>
<rect width="1280" height="220" fill="url(#gsky)"/>
<g opacity=".9">${trees}</g><g>${trees2}</g>
<rect y="170" width="1280" height="630" fill="url(#glawn)"/>
${stripes}
<path d="M0 196H1280" stroke="#2a1d12" stroke-width="2.5"/>
<path d="M-10 166H1290M-10 186H1290" stroke="#2a1d12" stroke-width="9"/><path d="M-10 166H1290M-10 186H1290" stroke="#f3e6cc" stroke-width="4.5"/>
${pickets}
<rect y="196" width="1280" height="26" fill="#2a1d12" opacity=".12"/>
<path d="M1120 830C1060 700 900 690 760 640S600 560 560 600" fill="none" stroke="#2a1d12" stroke-width="74" stroke-linecap="round" opacity=".9"/>
<path d="M1120 830C1060 700 900 690 760 640S600 560 560 600" fill="none" stroke="#e9dbb8" stroke-width="66" stroke-linecap="round"/>
${pebbles}
<rect x="184" y="218" width="650" height="384" rx="46" fill="#2a1d12"/>
<rect x="188" y="222" width="642" height="376" rx="43" fill="url(#gmulch)"/>
${mulch}
<rect x="188" y="222" width="642" height="376" rx="43" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="6"/>
${tufts}${flowers}
<rect width="1280" height="800" fill="url(#glight)"/>
<rect width="1280" height="800" fill="url(#gvig)"/>`;
// ---- raised beds on the stone patio ----
const scene=document.getElementById('scene');
const plots=[
 {spr:'plot_thornling_3',name:'Thornling',tag:'ready',txt:'Making Water'},
 {spr:'plot_frostmint_3',name:'Frostmint',tag:'ready',txt:'Making Water'},
 {spr:'plot_sunburst_daisy_2',name:'Sunburst Daisy',p:72,txt:'38m',sel:1},
 {spr:'plot_snapjaw_1',name:'Snapjaw',p:30,txt:'2h 14m'},
 {spr:'plot_spore_puffer_3',name:'Spore Puffer',tag:'ready',txt:'Making Water'},
 {spr:'ui_plot_tilled',name:'Empty bed',txt:'Plant a seed'},
 {spr:'ui_plot_locked',locked:1,cost:'600'},
 {spr:'ui_plot_locked',locked:2}];
plots.forEach((p,i)=>{const x=204+(i%4)*156,y=236+Math.floor(i/4)*178;const d=document.createElement('div');d.className='pk-g-plot'+(p.sel?' sel':'')+(p.locked?' locked':'');d.style.left=x+'px';d.style.top=y+'px';
 const s=document.createElement('div');s.className='spr';fill(s,p.spr);d.appendChild(s);
 if(p.locked===1){d.insertAdjacentHTML('beforeend',`<div class="pk-g-buy"><span></span>Clear · ${p.cost}</div>`);fill(d.querySelector('.pk-g-buy span'),'icon_seed')}
 else if(!p.locked){d.insertAdjacentHTML('beforeend',p.tag?`<div class="pk-g-tag ready">${p.name}</div>`:p.p!=null?`<div class="pk-g-tag"><i class="ring" style="--p:${p.p}"></i>${p.name} · ${p.txt}</div>`:`<div class="pk-g-tag">${p.txt}</div>`)}
 scene.appendChild(d)});
// popup over the selected bed
scene.insertAdjacentHTML('beforeend',`<div class="pk-g-pop" style="left:752px;top:20px;display:none"></div>`);
const pop=document.createElement('div');pop.className='pk-g-pop';pop.style.cssText='left:452px;top:66px';
pop.innerHTML=`<h3>Sunburst Daisy</h3><p>Budding. Your first one unlocks the tower. 38m left.</p><div class="pk-g-prog"><i style="width:72%"></i></div><div class="pk-g-row"><button class="pk-btn blue"><span></span>Finish now · 25</button></div>`;
fill(pop.querySelector('.pk-btn span'),'icon_watering_can');scene.appendChild(pop);
// buildings
const blds=[{id:'building_rain_barrel',x:56,y:250,label:'Rain Barrel Lv 3'},{id:'building_beehive',x:46,y:440,label:'Beehive Lv 1',hive:1},{id:'building_greenhouse',x:250,y:640,ghost:1,label:'Greenhouse · Course 25'},{id:'building_worm_bin',x:410,y:640,ghost:1,label:'Worm Bin · Course 15'}];
blds.forEach(b=>{const d=document.createElement('div');d.className='pk-g-bld'+(b.ghost?' ghost':'');d.style.left=b.x+'px';d.style.top=b.y+'px';const s=document.createElement('div');s.className='spr';fill(s,b.id);d.appendChild(s);
 if(b.ghost){const bp=document.createElement('div');bp.className='bp';fill(bp,'icon_blueprint');d.appendChild(bp)}
 d.insertAdjacentHTML('beforeend',`<div class="pk-g-tag${b.ghost?'':' water'}" style="bottom:-14px">${b.label}</div>`);scene.appendChild(d)});
const deco=document.createElement('div');deco.className='pk-g-bld';deco.style.cssText='left:90px;top:640px;width:100px;height:100px';const ds=document.createElement('div');ds.className='spr';fill(ds,'deco_birdbath');deco.appendChild(ds);scene.appendChild(deco);

// ---- critters: flown by code from particles.json "critters" (setting: gardenCritters) ----
const crit=document.createElement('div');crit.style.cssText='position:absolute;inset:0;pointer-events:none';scene.appendChild(crit);
const mk=(w)=>{const e=document.createElement('div');e.style.cssText=`position:absolute;width:${w}px;height:${w}px;left:0;top:0`;crit.appendChild(e);return e};
const frame=(e,id)=>{if(e._f!==id){fill(e,id);e._f=id}};
const HOME={x:46+60,y:440+98};
const FLOWERS=[[204+96,236-6],[360+100,236-2],[516+100,236+4],[672+104,236+30],[204+100,414-4]];
const bees=[0,1,2].map(i=>({e:mk(36),st:'rest',t:i*1.1,x:HOME.x,y:HOME.y,ph:i*2}));
const rnd=(a,b)=>a+Math.random()*(b-a);
function flyTo(b,tx,ty){b.sx=b.x;b.sy=b.y;b.tx=tx;b.ty=ty;b.k=0;b.dur=Math.hypot(tx-b.x,ty-b.y)/rnd(22,32);b.cx=(b.x+tx)/2+rnd(-60,60);b.cy=Math.min(b.y,ty)-rnd(15,35)}
const bird={e:mk(54),st:'away',t:3,x:-60,y:560,pk:0};
const BATH={x:90+68,y:640+44};
let last=performance.now();
function tick(now){const dt=Math.min(.05,(now-last)/1000);last=now;const T=now/1000;
 bees.forEach(b=>{b.t-=dt;
  if(b.st==='rest'&&b.t<=0){const f=FLOWERS[Math.floor(Math.random()*FLOWERS.length)];flyTo(b,f[0]+rnd(-14,14),f[1]+rnd(-6,10));b.st='out'}
  else if((b.st==='out'||b.st==='home')){b.k+=dt/b.dur;const k=Math.min(1,b.k),u=1-k;const nx=u*u*b.sx+2*u*k*b.cx+k*k*b.tx,ny=u*u*b.sy+2*u*k*b.cy+k*k*b.ty;if(Math.abs(nx-b.x)>0.05)b.dir=nx>b.x?1:-1;b.x=nx;b.y=ny;
   if(k>=1){if(b.st==='out'){b.st='hover';b.t=rnd(3,6)}else{b.st='rest';b.t=rnd(2,5)}}}
  else if(b.st==='hover'&&b.t<=0){flyTo(b,HOME.x,HOME.y);b.st='home'}
  const vis=b.st!=='rest';b.e.style.opacity=vis?1:0;
  const wob=b.st==='hover'?Math.sin(T*0.5*6.28+b.ph)*8:0,bob=Math.sin(T*1.2*6.28+b.ph)*3;
  frame(b.e,(Math.floor(T*12+b.ph)%2)?'critter_bee':'critter_bee_flap');
  b.e.style.transform=`translate(${b.x-18+wob}px,${b.y-18+bob}px) scaleX(${b.dir>0?-1:1})`});
 bird.t-=dt;
 if(bird.st==='perch'&&bird.t<=0){bird.st='hop';bird.k=0;bird.hx=bird.x;bird.side=bird.side?0:1}
 if(bird.st==='in'||bird.st==='out'){bird.k+=dt/1.4;const k=Math.min(1,bird.k);
   const [ax,ay,bx,by]=bird.st==='in'?[bird.sx,bird.sy,BATH.x,BATH.y]:[BATH.x,BATH.y,-60,380];
   bird.x=ax+(bx-ax)*k;bird.y=ay+(by-ay)*k-Math.sin(k*3.14)*40;bird.dir=bx>ax?1:-1;
   frame(bird.e,(Math.floor(T*10)%2)?'critter_bird_fly':'critter_bird_fly2');
   if(k>=1){if(bird.st==='in'){bird.st='perch';bird.t=rnd(6,12);bird.pk=rnd(1,3)}else{bird.st='away';bird.t=rnd(12,25)}}}
 else if(bird.st==='hop'){bird.k+=dt/.5;const k=Math.min(1,bird.k),tx=BATH.x-(bird.side?44:0);bird.x=bird.hx+(tx-bird.hx)*k;bird.y=BATH.y-Math.sin(k*3.14)*22;bird.dir=tx>bird.hx?1:-1;frame(bird.e,(Math.floor(T*10)%2)?'critter_bird_fly':'critter_bird_fly2');if(k>=1){bird.st='perch';bird.t=rnd(6,12);bird.dir=bird.side?1:-1}}
 else if(bird.st==='perch'){bird.pk-=dt;frame(bird.e,bird.pk<0&&bird.pk>-.35?'critter_bird_peck':'critter_bird_perch');if(bird.pk<=-.35)bird.pk=rnd(1,3)}
 bird.e.style.opacity=1;
 bird.e.style.transform=`translate(${bird.x-27}px,${bird.y-47}px) scaleX(${bird.dir>0?-1:1})`;
 requestAnimationFrame(tick)}
// start the screenshot mid-scene: bees out, bird perched
bees.forEach((b,i)=>{const f=FLOWERS[[0,2,4][i]];b.x=f[0]-10+i*8;b.y=f[1]+i*4;b.st='hover';b.t=1+i;b.dir=-1});
bird.st='perch';bird.x=BATH.x;bird.y=BATH.y;bird.t=8;bird.pk=2;bird.dir=1;
requestAnimationFrame(tick);
// tower upgrade list
const tl=document.getElementById('tlist');
const tw=[['thornling',[6,10],[3,5],[2,5]],['frostmint',[4,10],[2,5],[1,5]],['spore_puffer',[3,10],[1,5],[0,5]],['sunburst_daisy',null],['snapjaw',null],['pinecone_mortar',null]];
const pips=(a,b)=>'<span class="pk-pips">'+Array.from({length:b},(_,i)=>`<i class="${i<a?'on':''}"></i>`).join('')+'</span>';
tw.forEach(([id,p,r,s])=>{const row=document.createElement('div');row.className='pk-trow'+(p?'':' lock');
 const name={thornling:'Thornling',frostmint:'Frostmint',spore_puffer:'Spore Puffer',sunburst_daisy:'Sunburst Daisy',snapjaw:'Snapjaw',pinecone_mortar:'Pinecone Mortar'}[id];
 row.innerHTML=`<div class="por"></div><div><b>${name}</b>${p?`<div class="pk-tracks"><span class="pk-track"><span class="a"></span>${pips(...p)}</span><span class="pk-track"><span class="b"></span>${pips(...r)}</span><span class="pk-track"><span class="c"></span>${pips(...s)}</span></div>`:`<br><small>${id==='snapjaw'?'Growing in your garden':'Grow its seed packet to unlock'}</small>`}</div>`;
 fill(row.querySelector('.por'),'tower_'+id);const por=row.querySelector('.por svg');por.style.width='46px';por.style.height='46px';
 if(p){fill(row.querySelector('.a'),'icon_track_power');fill(row.querySelector('.b'),'icon_track_reach');fill(row.querySelector('.c'),'icon_track_'+id)}
 tl.appendChild(row)});
function fit(){const s=Math.min(innerWidth/1280,innerHeight/800);const st=document.getElementById('stage');st.style.transform=`scale(${s})`;st.style.marginLeft=((innerWidth-1280*s)/2)+'px'}
addEventListener('resize',fit);fit();
}
</script></body></html>"""
open(f"{OUT}/garden-ui-mockup.html", "w").write(html)
open(f"{OUT}/garden-ui-kit.css", "w").write("/* Plant It premium garden scene additions. Use with match-ui-kit.css + theme.css fonts. Markup reference: garden-ui-mockup.html */\n" + GARDEN_CSS)
