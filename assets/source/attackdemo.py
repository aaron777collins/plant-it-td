import json, sys
OUT = sys.argv[1]
sp = open(f"{OUT}/sprites.js").read()
pj = open(f"{OUT}/particles.json").read()
html = r"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Plant It attack demo</title>
<meta name="claude:search" content="Animated demo of how each potted plant tower attacks garden pests in a cartoon tower defense game: thorn shots, sun bursts, frost pulses, chomps, lobbed pinecones and poison spore clouds, all with generated particles.">
<style>body{margin:0;background:#2f7a3a;font-family:'Nunito','Trebuchet MS',system-ui,sans-serif;color:#fff6e0;display:flex;flex-direction:column;align-items:center}
h1{font-size:22px;margin:12px 0 4px}p{margin:0 0 10px;font-size:14px;opacity:.9;text-align:center;padding:0 12px}
canvas{width:min(960px,100vw);height:auto;border-top:4px solid #2a1d12;border-bottom:4px solid #2a1d12;image-rendering:auto}
.row{display:flex;gap:8px;margin:10px;flex-wrap:wrap;justify-content:center}
button{font:800 15px inherit;font-family:inherit;padding:10px 16px;border-radius:12px;border:3px solid #2a1d12;background:#fff6e0;color:#2a1d12;cursor:pointer;min-height:44px}
button.on{background:#ffc23c}</style></head><body>
<h1>How the plants attack</h1><p>Each plant fires at pests in range. No magic: thorns fired by water pressure, sunlight focused by petals, menthol vapor, snap-shut leaves, spring-loaded pinecones and insect-killing fungus spores. All effects are particles from particles.json.</p>
<div class="row" id="btns"></div>
<canvas id="c" width="960" height="448"></canvas>
<h2 style="margin:18px 0 6px;font:700 22px var(--disp,Fredoka,sans-serif)">Close-up: status effects and the snap</h2><canvas id="s" width="960" height="340"></canvas>
<script>""" + sp + "\nconst PART=" + pj + r""";
{
const cv=document.getElementById('c');let cx=cv.getContext('2d'),T=64,W=15,H=7;
const img={};for(const k in SPRITES){const i=new Image();i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(SPRITES[k]);img[k]=i}
const PATHROW=3;
const towers=[{id:'thornling',x:2,y:2,range:3.2,rate:.35,dmg:1},{id:'sunburst_daisy',x:4,y:4,range:3,rate:1.4,dmg:2,splash:1},{id:'frostmint',x:6,y:2,range:1.8,rate:1.6,dmg:0},
{id:'snapjaw',x:8,y:4,range:1.2,rate:1.1,dmg:5},{id:'pinecone_mortar',x:10,y:1,range:5,rate:2.2,dmg:4,splash:1},{id:'spore_puffer',x:12,y:4,range:2.6,rate:2.4,dmg:0}];
towers.forEach(t=>{t.cd=Math.random();t.sq=0;t.bite=0;t.charge=0;t.lx=0;t.ly=0});
let only=null;
const btns=document.getElementById('btns');
[['All',null],...towers.map(t=>[PART.towerAttacks[t.id]?t.id.replace('_',' '):t.id,t.id])].forEach(([l,v])=>{const b=document.createElement('button');b.textContent=l.replace(/\b\w/g,c=>c.toUpperCase());b.onclick=()=>{only=v;[...btns.children].forEach(x=>x.classList.toggle('on',x===b))};if(v===null)b.classList.add('on');btns.appendChild(b)});
const types=['aphid','caterpillar','beetle','locust','garden_snail','slug','mole'];
let pests=[],spawnT=0,ti=0;
function spawn(){const ty=types[ti++%types.length];pests.push({ty,x:-.5,y:PATHROW+.5,hp:ty==='mole'?120:28,max:ty==='mole'?120:28,sp:ty==='aphid'?1.5:ty==='garden_snail'||ty==='mole'?.55:1,slow:0,poison:0,flash:0,fly:ty==='locust'})}
let hots=[],parts=[],rings=[],projs=[],clouds=[],texts=[],shake=0;
const R=(a)=>Array.isArray(a)?a[0]+Math.random()*(a[1]-a[0]):a;
function emit(name,x,y,opt={}){const e=PART.effects[name];if(!e)return;
 if(e.ring)rings.push({x,y,r:0,to:e.ring.radiusTo==='range'?(opt.range||2)*T:e.ring.radiusTo==='splashRadius'?(opt.splash||1)*T:40,life:e.ring.life,t:0,c:e.ring.color,w:e.ring.width});
 if(e.sprite)parts.push({spr:e.sprite,x,y,t:0,life:e.spriteLife||.2,size:[48,64],vx:0,vy:0});
 if(e.text)texts.push({x,y,t:0,...e.text});
 if(e.shake)shake=Math.max(shake,e.shake);
 for(let i=0;i<(e.count||0);i++)part(e,x,y,opt)}
function part(e,x,y,opt={}){let ang=(e.angle??0)+(Math.random()-.5)*(e.spread??360),sp=R(e.speed||[0,0]);if(opt.dir!=null&&e.spread<360)ang=opt.dir+(Math.random()-.5)*(e.spread);
 let px=x,py=y;if(e.area){const a=typeof e.area==='number'?e.area:(opt.splash||1)*T*.7;px+=(Math.random()-.5)*2*a;py+=(Math.random()-.5)*a}
 if(e.inward){const a=Math.random()*6.28;px=x+Math.cos(a)*e.radius;py=y+Math.sin(a)*e.radius;const d=Math.hypot(x-px,y-py);parts.push({x:px,y:py,vx:(x-px)/e.life,vy:(y-py)/e.life,t:0,life:e.life,size:e.size,shape:e.shape,c:pick(e.colors,opt),g:0,alpha:e.alpha||[1,1],rot:0});return}
 const r=ang*Math.PI/180;parts.push({x:px,y:py+(e.offsetY||0),vx:Math.cos(r)*sp,vy:Math.sin(r)*sp,t:0,life:e.life,size:e.size,shape:e.shape,c:pick(e.colors,opt),g:e.gravity||0,alpha:e.alpha||[1,0],rot:Math.random()*6})}
function pick(cs,opt){const c=cs[Math.floor(Math.random()*cs.length)];return c==='pestMainColor'?(opt.color||'#93d86a'):c}
const PCOL={aphid:'#93d86a',caterpillar:'#4fae45',beetle:'#3b4a8a',locust:'#b8c85a',garden_snail:'#ff7aa2',slug:'#ff8a2a',mole:'#6b5a6e'};
const amb={};
function hurt(p,d){if(p.dead)return;p.hp-=d;p.flash=.08;emit('pest_hit',p.x*T,p.y*T)}
function inRange(t,p){return Math.hypot(p.x-(t.x+.5),p.y-(t.y+.5))<=t.range}
function fire(t){const cxp=(t.x+.5)*T,cyp=(t.y+.5)*T;const targets=pests.filter(p=>inRange(t,p)&&p.hp>0);if(!targets.length)return false;const p=targets.sort((a,b)=>b.x-a.x)[0];const a=PART.towerAttacks[t.id];t.sq=.1;
 const dir=Math.atan2(p.y*T-cyp,p.x*T-cxp)*180/Math.PI;
 if(t.id==='frostmint'){emit('frost_pulse',cxp,cyp,{range:t.range});targets.forEach(q=>q.slow=2);return true}
 if(t.id==='snapjaw'){t.bite=.38;later(.08,()=>{t.lx=(p.x*T-cxp)*.12;t.sq=.12;emit('chomp',p.x*T,p.y*T-10);hurt(p,t.dmg)});return true}
 if(t.id==='sunburst_daisy'){t.charge=.5;const hx=p.x*T,hy=p.y*T;hots.push({x:hx,y:hy+10,t:0,fx:cxp,fy:cyp-10});emit('sun_charge',hx,hy,{splash:.6});later(.5,()=>{emit('sun_burst',hx,hy,{splash:.6});pests.forEach(q=>{if(Math.hypot(q.x*T-hx,q.y*T-hy)<T*t.splash)hurt(q,t.dmg)})});return true}
 if(t.id==='pinecone_mortar'){const tx=p.x*T-p.sp*T*.6,ty=p.y*T;emit('mortar_puff',cxp,cyp-20);projs.push({t,spr:'proj_pinecone',x0:cxp,y0:cyp-20,tx,ty,arc:1,ft:a.projectile.flightTime,k:0,size:22,hit:'pinecone_blast'});return true}
 if(t.id==='spore_puffer'){emit('spore_puff',cxp,cyp-18);projs.push({t,spr:'proj_spore',x:cxp,y:cyp-18,tg:p,sp:a.projectile.speed,size:26,hit:null,cloud:true});return true}
 emit('thorn_muzzle',cxp+14,cyp-10,{dir});projs.push({t,spr:'proj_thorn',x:cxp+14,y:cyp-10,tg:p,sp:a.projectile.speed,size:20,rot:true,hit:'thorn_hit',trail:'thorn_trail'});return true}
let last=performance.now(),simT=0,timers=[];const later=(sec,f)=>timers.push({at:simT+sec,f});
function step(dt){simT+=dt;const due=timers.filter(x=>x.at<=simT);timers=timers.filter(x=>x.at>simT);due.forEach(x=>x.f());spawnT-=dt;if(spawnT<=0){spawn();spawnT=1.3}
 for(const p of pests){const s=p.slow>0?.45:1;p.x+=p.sp*s*dt;p.slow-=dt;p.flash-=dt;if(p.slow>0){p.br=(p.br||0)+dt;if(p.br>PART.effects.status_chilled.breathEvery){p.br=0;emit('chill_breath',p.x*T+20,p.y*T-8+(p.fly?-18:0))}}if(p.poison>0){p.poison-=dt;p.hp-=dt*2*Math.ceil(p.stk||1);p.shed=(p.shed||0)+dt;if(p.shed>.9){p.shed=0;part(PART.effects.spore_shed,p.x*T,p.y*T-14,{})}}else p.stk=Math.max(0,(p.stk||0)-dt*1.5)}
 for(const p of pests)if(p.hp<=0&&!p.dead){p.dead=1;emit('pest_death',p.x*T,p.y*T,{color:PCOL[p.ty]})}
 for(const p of pests)if(p.x>W+.5&&!p.dead){p.dead=1;emit('pest_reach_end',W*T-20,p.y*T)}
 pests=pests.filter(p=>!p.dead);
 for(const t of towers){if(only&&t.id!==only)continue;t.cd-=dt;t.sq=Math.max(0,t.sq-dt);t.bite=Math.max(0,t.bite-dt);t.charge=Math.max(0,t.charge-dt);t.lx*=.85;if(t.cd<=0&&fire(t))t.cd=t.rate;
  const ambName=PART.towerAttacks[t.id].ambient;if(ambName){amb[t.id]=(amb[t.id]||0)+dt*PART.effects[ambName].rate;while(amb[t.id]>1){amb[t.id]--;part(PART.effects[ambName],(t.x+.5)*T,(t.y+.3)*T)}}}
 for(const q of projs){
  if(q.arc){q.k+=dt/q.ft;q.x=q.x0+(q.tx-q.x0)*q.k;q.y=q.y0+(q.ty-q.y0)*q.k-Math.sin(Math.PI*q.k)*90;q.r=(q.r||0)+dt*9;if(q.k>=1){q.done=1;emit(q.hit,q.tx,q.ty);pests.forEach(p=>{if(Math.hypot(p.x*T-q.tx,p.y*T-q.ty)<T)hurt(p,q.t.dmg)})}continue}
  const tx=q.tg.x*T,ty=q.tg.y*T,dx=tx-q.x,dy=ty-q.y,d=Math.hypot(dx,dy);q.ang=Math.atan2(dy,dx);
  if(q.trail){const e=PART.effects[q.trail];q.tr=(q.tr||0)+dt*e.rate;while(q.tr>1){q.tr--;part(e,q.x,q.y)}}
  if(d<10||q.tg.dead&&d<30){q.done=1;if(q.cloud){clouds.push({x:tx,y:ty,t:0,dur:3});}else{emit(q.hit,tx,ty,{splash:q.t.splash});if(q.t.splash)pests.forEach(p=>{if(Math.hypot(p.x*T-tx,p.y*T-ty)<T*q.t.splash)hurt(p,q.t.dmg)});else hurt(q.tg,q.t.dmg)}}
  else{q.x+=dx/d*q.sp*dt;q.y+=dy/d*q.sp*dt}}
 projs=projs.filter(q=>!q.done);
 for(const c of clouds){c.t+=dt;const e=PART.effects.spore_cloud;c.acc=(c.acc||0)+dt*e.rate;while(c.acc>1){c.acc--;part(e,c.x,c.y,{splash:1})}pests.forEach(p=>{if(Math.hypot(p.x*T-c.x,p.y*T-c.y)<T*.9){p.poison=1.2;p.stk=Math.min(6,(p.stk||0)+dt*2.5)}})}
 clouds=clouds.filter(c=>c.t<c.dur);
 for(const p of parts){p.t+=dt;p.vy+=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot=(p.rot||0)+dt*4}
 parts=parts.filter(p=>p.t<p.life);for(const r of rings)r.t+=dt;rings=rings.filter(r=>r.t<r.life);for(const h of hots)h.t+=dt;hots=hots.filter(h=>h.t<2.15);for(const x of texts)x.t+=dt;texts=texts.filter(x=>x.t<x.life);shake*=.85}
function lerp(a,k){if(a.length===3)return k<.5?a[0]+(a[1]-a[0])*k*2:a[1]+(a[2]-a[1])*(k-.5)*2;return a[0]+(a[1]-a[0])*k}
function shapeDraw(p){const k=p.t/p.life,s=Math.max(0,lerp(p.size,k));cx.globalAlpha=Math.max(0,lerp(p.alpha||[1,0],k));cx.fillStyle=cx.strokeStyle=p.c;cx.save();cx.translate(p.x,p.y);cx.rotate(p.rot||0);
 switch(p.shape){case'square':cx.fillRect(-s/2,-s/2,s,s);break;
 case'star':cx.beginPath();for(let i=0;i<8;i++){const r=i%2?s*.4:s;cx.lineTo(Math.cos(i*Math.PI/4)*r,Math.sin(i*Math.PI/4)*r)}cx.fill();break;
 case'flake':cx.lineWidth=1.6;cx.beginPath();for(let i=0;i<3;i++){const a=i*Math.PI/3;cx.moveTo(-Math.cos(a)*s,-Math.sin(a)*s);cx.lineTo(Math.cos(a)*s,Math.sin(a)*s)}cx.stroke();break;
 case'seed':cx.rotate(Math.atan2(p.vy,p.vx)-(p.rot||0));cx.strokeStyle='#2a1d12';cx.lineWidth=1;cx.beginPath();cx.ellipse(0,0,s*1.3,s*.75,0,0,7);cx.fill();cx.stroke();break;
 case'leaf':cx.beginPath();cx.ellipse(0,0,s,s*.5,0,0,7);cx.fill();break;
 case'streak':cx.lineWidth=2;cx.beginPath();cx.moveTo(-s,0);cx.lineTo(s,0);cx.stroke();break;
 default:cx.beginPath();cx.arc(0,0,s,0,7);cx.fill()}cx.restore();cx.globalAlpha=1}
const tints={};function tinted(id,col,al){const k=id+col+al;if(tints[k])return tints[k];const i=img[id];if(!i||!i.complete)return null;const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.drawImage(i,0,0,128,128);g.globalCompositeOperation='source-atop';g.globalAlpha=al;g.fillStyle=col;g.fillRect(0,0,128,128);tints[k]=c;return c}
function spriteT(id,col,al,x,y,s,flip){const c=tinted(id,col,al);if(!c)return sprite(id,x,y,s,flip);cx.save();cx.translate(x,y);cx.scale(flip?-1:1,1);cx.drawImage(c,-s/2,-s/2,s,s);cx.restore()}
function sprite(id,x,y,s,flip,sx=1,sy=1){const i=img[id];if(!i||!i.complete)return;cx.save();cx.translate(x,y);cx.scale((flip?-1:1)*sx,sy);cx.drawImage(i,-s/2,-s/2,s,s);cx.restore()}
function draw(){cx.save();cx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){sprite(y===PATHROW?'tile_path_h':((x*5+y*3)%7===0?'tile_grass_flowers':'tile_grass'),x*T+32,y*T+32,65.5)}
 sprite('tile_path_end_w',(W-1)*T+32,PATHROW*T+32,64);
 for(const c of clouds){}
 for(const t of towers){const on=!only||t.id===only;cx.globalAlpha=on?1:.35;const s=t.sq>0?[1.1,.9]:[1,1];const id=t.id==='snapjaw'&&t.bite>.3?'tower_snapjaw_open':t.bite>0?'tower_snapjaw_bite':'tower_'+t.id;
  
  sprite(id,(t.x+.5)*T+t.lx,(t.y+.5)*T+(s[1]<1?3:0),64,false,s[0],s[1]);cx.globalAlpha=1;
  if(only===t.id){cx.strokeStyle='rgba(255,255,255,.6)';cx.setLineDash([8,6]);cx.lineWidth=3;cx.beginPath();cx.arc((t.x+.5)*T,(t.y+.5)*T,t.range*T,0,7);cx.stroke();cx.setLineDash([])}}
 for(const q of projs)if(q.arc)sprite('fx_target',q.tx,q.ty,48);for(const h of hots){const F=PART.effects.sun_focus;
  if(h.t>F.duration){const k=(h.t-F.duration)/F.decalLife;if(k<1){cx.globalAlpha=1-k;sprite('fx_scorch',h.x,h.y-6,80);cx.globalAlpha=1}}}
 for(const p of pests){const bob=Math.sin(performance.now()/120+p.x*3)*2;const y=p.y*T+(p.fly?-18:0)+bob;
  if(p.fly){cx.fillStyle='rgba(0,0,0,.18)';cx.beginPath();cx.ellipse(p.x*T,p.y*T+20,14,4,0,0,7);cx.fill()}
  const C=PART.effects.status_chilled,PZ=PART.effects.status_poisoned;const sx=p.x*T+(p.slow>0?Math.sin(performance.now()/1000*C.shiver.hz*6.283)*C.shiver.px:0),sz=p.ty==='mole'?60:50;
  if(p.flash>0){cx.filter='brightness(2.2)';sprite('enemy_'+p.ty,sx,y,sz,true);cx.filter='none'}else if(p.slow>0)spriteT('enemy_'+p.ty,C.tint.color,C.tint.alpha,sx,y,sz,true);else if(p.poison>0)spriteT('enemy_'+p.ty,PZ.tint.color,PZ.tint.alpha,sx,y,sz,true);else sprite('enemy_'+p.ty,sx,y,sz,true);
  {const n=Math.ceil(p.stk||0),tt=performance.now()/1000;for(let i=0;i<n;i++){const a=i*1.047+tt*.61,f=Math.min(1,((p.stk||0)-i)/.4);sprite('fx_spore',p.x*T+Math.cos(a)*19,y-10+Math.sin(a)*12,11*f*(1+.12*Math.sin(tt*8.8+i)))}}
  cx.fillStyle='#2a1d12';cx.fillRect(p.x*T-18,y-34,36,6);cx.fillStyle='#4fae45';cx.fillRect(p.x*T-17,y-33,34*Math.max(0,p.hp/p.max),4)}
 for(const q of projs){if(q.arc){cx.fillStyle='rgba(0,0,0,.2)';const gx=q.x0+(q.tx-q.x0)*q.k,gy=q.y0+(q.ty-q.y0)*q.k;cx.beginPath();cx.ellipse(gx,gy+8,10,4,0,0,7);cx.fill();cx.save();cx.translate(q.x,q.y);cx.rotate(q.r);sprite(q.spr,0,0,q.size);cx.restore()}
  else{cx.save();cx.translate(q.x,q.y);if(q.rot)cx.rotate(q.ang);const pul=q.spr==='proj_sunray'?1+Math.sin(performance.now()/60)*.12:1;sprite(q.spr,0,0,q.size*pul);cx.restore()}}

 for(const h of hots){const F=PART.effects.sun_focus,d=F.duration;
  if(h.t<d){const k=h.t/d,ek=k*k*(3-2*k),r=T*(F.spotRadius[0]+(F.spotRadius[1]-F.spotRadius[0])*ek),al=F.spotAlpha[0]+(F.spotAlpha[1]-F.spotAlpha[0])*ek;
   cx.save();cx.globalCompositeOperation='lighter';
   const w=T*F.coneWidthAtFlower/2;cx.globalAlpha=F.coneAlpha[1]*ek;cx.fillStyle=F.coneColor;cx.beginPath();cx.moveTo(h.fx-w,h.fy);cx.lineTo(h.fx+w,h.fy);cx.lineTo(h.x+r,h.y);cx.lineTo(h.x-r,h.y);cx.closePath();cx.fill();
   cx.globalAlpha=al;cx.fillStyle=F.spotColor;cx.beginPath();cx.ellipse(h.x,h.y,r,r*.45,0,0,7);cx.fill();
   cx.globalAlpha=Math.min(1,al*1.1);cx.fillStyle=F.coreColor;cx.beginPath();cx.ellipse(h.x,h.y,r*.4,r*.18,0,0,7);cx.fill();cx.restore()}
  else if(h.t<d+F.flash.life){const k=(h.t-d)/F.flash.life;cx.save();cx.globalCompositeOperation='lighter';cx.globalAlpha=1-k;cx.fillStyle='#fff';cx.beginPath();cx.ellipse(h.x,h.y,T*F.flash.radius*(1+k),T*F.flash.radius*.5*(1+k),0,0,7);cx.fill();cx.restore()}}
 for(const r of rings){const k=r.t/r.life;cx.strokeStyle=r.c;cx.globalAlpha=1-k;cx.lineWidth=r.w;cx.beginPath();cx.arc(r.x,r.y,r.to*k,0,7);cx.stroke();cx.globalAlpha=1}
 for(const p of parts){if(p.spr){const k=p.t/p.life;cx.globalAlpha=1-k*.6;sprite(p.spr,p.x,p.y,lerp(p.size,k));cx.globalAlpha=1}else shapeDraw(p)}
 for(const x of texts){const k=x.t/x.life;cx.globalAlpha=1-k;cx.font='900 20px Trebuchet MS, sans-serif';cx.textAlign='center';cx.lineWidth=4;cx.strokeStyle='#2a1d12';cx.strokeText(x.value,x.x,x.y-x.rise*k-20);cx.fillStyle=x.color;cx.fillText(x.value,x.x,x.y-x.rise*k-20);cx.globalAlpha=1}
 cx.restore()}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;step(reduce?dt*.5:dt);draw();showStep(reduce?dt*.5:dt);showDraw();requestAnimationFrame(loop)}

// ---- close-up showcase (2x zoom): every status as the game should draw it ----
const sv=document.getElementById('s'),scx=sv.getContext('2d');let sparts=[],sT=0,shots=[];
const SL=[{lbl:'Poisoned ×1',ty:'aphid',stk:1},{lbl:'Poisoned ×3',ty:'beetle',stk:3},{lbl:'Poisoned ×6',ty:'caterpillar',stk:6},{lbl:'Chilled (menthol)',ty:'garden_snail',chill:1},{lbl:'Sunlight focus',ty:'slug',sun:1},{lbl:'Snapjaw snap',ty:'aphid',snap:1,dx:10}];
SL.forEach(o=>{o.acc=0;o.flash=0});
function showStep(dt){sT+=dt;const mp=parts,mc=cx;parts=sparts;cx=scx;
 SL.forEach((o,i)=>{const x=40+i*80,y=106;o.flash-=dt;
  if(o.stk){o.acc+=dt;if(o.acc>PART.effects.status_poisoned.shedEvery){o.acc=0;part(PART.effects.spore_shed,x,y-12,{})}}
  if(o.chill){o.acc+=dt;if(o.acc>PART.effects.status_chilled.breathEvery){o.acc=0;emit('chill_breath',x+16,y-6)}}
  if(o.sun){const c=sT%2.4;if(c<dt){shots.push({x,y:y+10,t:0,fx:x-30,fy:y-85})}}
  if(o.snap){const c=sT%1.4;o.ph=c;if(c>=.88&&c-dt<.88){o.flash=.08;emit('chomp',x+6,y-6)}}});
 for(const h of shots){h.t+=dt;if(h.t>=.5&&h.t-dt<.5){emit('sun_burst',h.x,h.y-10,{splash:.4});SL[4].flash=.08}}shots=shots.filter(h=>h.t<2.15);
 for(const p of sparts){p.t+=dt;p.vy+=(p.g||0)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot=(p.rot||0)+dt*4}sparts=parts.filter(p=>p.t<p.life);parts=mp;cx=mc}
function showDraw(){const mp=parts,mc=cx,mh=hots;parts=sparts;cx=scx;hots=shots;
 cx.setTransform(2,0,0,2,0,0);for(let y=0;y<3;y++)for(let x=0;x<8;x++)sprite(y===1?'tile_path_h':'tile_grass',x*64+32,y*64+42,65.5);
 for(const h of shots){const F=PART.effects.sun_focus;if(h.t>F.duration){const k=(h.t-F.duration)/F.decalLife;if(k<1){cx.globalAlpha=1-k;sprite('fx_scorch',h.x,h.y-6,64);cx.globalAlpha=1}}}
 const now=performance.now()/1000;
 SL.forEach((o,i)=>{const x=40+i*80,y=106,C=PART.effects.status_chilled,PZ=PART.effects.status_poisoned;
  if(o.sun)sprite('tower_sunburst_daisy',x-30,y-78,44);
  if(o.snap){const id=o.ph>.8&&o.ph<.88?'tower_snapjaw_open':o.ph>=.88&&o.ph<1.18?'tower_snapjaw_bite':'tower_snapjaw';sprite(id,x-26+(o.ph>=.88&&o.ph<.95?3:0),y-14,46)}
  const sx=x+(o.dx||0)+(o.chill?Math.sin(now*C.shiver.hz*6.283)*C.shiver.px:0);
  if(o.flash>0){cx.filter='brightness(2.2)';sprite('enemy_'+o.ty,sx,y,40,true);cx.filter='none'}
  else if(o.chill)spriteT('enemy_'+o.ty,C.tint.color,C.tint.alpha,sx,y,40,true);else if(o.stk)spriteT('enemy_'+o.ty,PZ.tint.color,PZ.tint.alpha,sx,y,40,true);else sprite('enemy_'+o.ty,sx,y,40,true);
  if(o.stk){const O=PZ.orbit;for(let k=0;k<o.stk;k++){const a=k*6.283/o.stk+now*O.speedDeg*Math.PI/180,z=Math.sin(a);sprite('fx_spore',x+Math.cos(a)*O.rx*64,y+O.offsetY*64+z*O.ry*64,(PZ.size[0]+(PZ.size[1]-PZ.size[0])*(z+1)/2)*(1+PZ.pulse.amp*Math.sin(now*PZ.pulse.hz*6.283+k)))}}
  cx.font='700 9px Nunito, sans-serif';cx.textAlign='center';cx.lineWidth=3;cx.strokeStyle='#2a1d12';cx.strokeText(o.lbl,x,160);cx.fillStyle='#fff';cx.fillText(o.lbl,x,160)});
 for(const h of shots){const F=PART.effects.sun_focus,d=F.duration;
  if(h.t<d){const k=h.t/d,ek=k*k*(3-2*k),r=64*(F.spotRadius[0]+(F.spotRadius[1]-F.spotRadius[0])*ek)*.7,al=F.spotAlpha[0]+(F.spotAlpha[1]-F.spotAlpha[0])*ek;cx.save();cx.globalCompositeOperation='lighter';const w=64*F.coneWidthAtFlower/2*.6;cx.globalAlpha=F.coneAlpha[1]*ek;cx.fillStyle=F.coneColor;cx.beginPath();cx.moveTo(h.fx-w,h.fy);cx.lineTo(h.fx+w,h.fy);cx.lineTo(h.x+r,h.y);cx.lineTo(h.x-r,h.y);cx.closePath();cx.fill();cx.globalAlpha=al;cx.fillStyle=F.spotColor;cx.beginPath();cx.ellipse(h.x,h.y,r,r*.45,0,0,7);cx.fill();cx.globalAlpha=Math.min(1,al*1.1);cx.fillStyle=F.coreColor;cx.beginPath();cx.ellipse(h.x,h.y,r*.4,r*.18,0,0,7);cx.fill();cx.restore()}
  else if(h.t<d+F.flash.life){const k=(h.t-d)/F.flash.life;cx.save();cx.globalCompositeOperation='lighter';cx.globalAlpha=1-k;cx.fillStyle='#fff';cx.beginPath();cx.ellipse(h.x,h.y,16*(1+k),8*(1+k),0,0,7);cx.fill();cx.restore()}}
 for(const p of sparts){if(p.spr){const k=p.t/p.life;cx.globalAlpha=1-k*.6;sprite(p.spr,p.x,p.y,lerp(p.size,k)*.6);cx.globalAlpha=1}else shapeDraw(p)}
 cx.setTransform(1,0,0,1,0,0);parts=mp;cx=mc;hots=mh}
const pre=+new URLSearchParams(location.search).get('t')||0;if(pre){const q=new URLSearchParams(location.search).get('only');if(q)only=q;for(let i=0;i<pre*60;i++){step(1/60);showStep(1/60)}}
requestAnimationFrame(loop);
}
</script></body></html>"""
open(f"{OUT}/attack-demo.html", "w").write(html)
