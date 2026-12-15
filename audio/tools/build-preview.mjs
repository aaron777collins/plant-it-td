// Builds audio/preview.html: a single offline page that inlines sfx.js so every sound and music track can be auditioned.
// Usage: node /mnt/project-files/audio/tools/build-preview.mjs
import fs from 'fs';
import path from 'path';
const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = fs.readFileSync(path.join(dir, 'sfx.js'), 'utf8');
const spec = JSON.parse(fs.readFileSync(path.join(dir, '../assets/particles.json'), 'utf8')).nearbySounds;
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Plant It Tower Defense! Sound preview</title>
<meta name="claude:search" content="A sound board for a cartoon plant-themed tower defense game. Tap buttons to hear each synthesised sound effect, switch between garden, battle and boss music, play short scripted scenes that mix them, and move the pointer around a garden or battlefield to hear nearby sounds fade in. Green leafy header, cream background, rows of rounded buttons.">
<style>
:root{--leaf:#4f9a3a;--leaf-d:#2f6b25;--soil:#6b4a2f;--cream:#fff8e7;--ink:#2d2a22;--sun:#f6c445;--muted:#7a6f5c}
*{box-sizing:border-box}body{margin:0;font:15px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--cream);color:var(--ink)}
header{background:linear-gradient(#7cc35b,var(--leaf));color:#fff;padding:18px 20px 14px;border-bottom:6px solid var(--soil)}
h1{margin:0;font-size:24px;letter-spacing:.3px;text-shadow:0 2px 0 var(--leaf-d)}header p{margin:4px 0 0;opacity:.92}
main{max-width:980px;margin:0 auto;padding:16px 16px 60px}
section{background:#fff;border:2px solid #e7dcc2;border-radius:14px;padding:12px 14px;margin:14px 0}
h2{margin:0 0 8px;font-size:17px;color:var(--leaf-d)}
.grid{display:flex;flex-wrap:wrap;gap:8px}
button{font:inherit;border:2px solid var(--leaf-d);background:#eaf6e2;color:var(--ink);border-radius:10px;padding:7px 11px;cursor:pointer;box-shadow:0 2px 0 var(--leaf-d)}
button:hover{background:#d8efc9}button:active{transform:translateY(2px);box-shadow:none}
button.on{background:var(--sun);border-color:#b8860b;box-shadow:0 2px 0 #b8860b}
button small{display:block;color:var(--muted);font-size:11px}
.row{display:flex;gap:18px;flex-wrap:wrap;align-items:center}label{display:flex;gap:8px;align-items:center}
.note{color:var(--muted);font-size:13px;margin:6px 0 0}
#yard{position:relative;height:300px;margin-top:10px;border-radius:12px;background:#9fd07c;border:3px solid var(--soil);touch-action:none;overflow:hidden}
.obj{position:absolute;transform:translate(-50%,-50%);background:#fff8e7;border:2px solid var(--soil);border-radius:999px;padding:3px 9px;font-size:12px;pointer-events:none;white-space:nowrap}
#gate{position:fixed;inset:0;background:rgba(45,42,34,.55);display:flex;align-items:center;justify-content:center;z-index:9}
#gate button{font-size:20px;padding:14px 22px;background:var(--sun);border-color:#b8860b;box-shadow:0 3px 0 #b8860b}
.guess{background:#fff2c4;border-radius:6px;padding:0 4px;font-size:11px;color:#8a6500}
</style></head><body>
<div id="gate"><button id="start">🌱 Tap to turn on sound</button></div>
<header><h1>Plant It Tower Defense! Sound preview</h1><p>Every sound below is synthesised live with Web Audio. No audio files, about 30 KB of code.</p></header>
<main>
<section><h2>Volume</h2><div class="row">
<label>Sound effects <input id="vsfx" type="range" min="0" max="1" step="0.05" value="0.7"></label>
<label>Music <input id="vmus" type="range" min="0" max="1" step="0.05" value="0.4"></label>
<span class="note">Same sliders and defaults as the game's Settings screen.</span></div></section>
<section><h2>Music</h2><div class="grid" id="music"></div>
<p class="note">Each track is a fixed theme with bridges that change every 16 bars, so it never repeats exactly. Garden plays on the title, garden and course screens; Battle in a match; Boss while a Mole is on the field.</p></section>
<section><h2>Nearby sounds</h2>
<p class="note">Move the pointer, or drag a finger, around the scene. Each thing is silent until you're close, then fades in (the rules come from the art spec in particles.json). Switch between the garden and the battlefield.</p>
<div class="row"><span id="scenesw"></span><label><input id="nOn" type="checkbox" checked> Nearby sounds</label><label><input id="nCrit" type="checkbox" checked> Garden critters</label><span class="note" id="nNow"></span></div>
<div id="yard"></div></section>
<section><h2>Try it in context</h2><div class="grid" id="scenes"></div>
<p class="note">Fires the same events the game sends, at game speed, over the right music.</p></section>
<div id="groups"></div>
</main>
<script>
window.PIT = { state: { settings: { sfx: 0.7, music: 0.4 } }, match: null };
PIT.events = (() => { const m = new Map(); return { on(n, f) { if (!m.has(n)) m.set(n, new Set()); m.get(n).add(f); return () => m.get(n).delete(f); }, emit(n, p) { for (const f of m.get(n) || []) f(p); } }; })();
${src}
</script>
<script>
const $ = (s) => document.querySelector(s), E = PIT.events;
const el = (tag, attrs, ...kids) => { const e = document.createElement(tag); Object.assign(e, attrs || {}); kids.forEach((k) => e.append(k)); return e; };
PIT.sfx.bind();
$('#start').onclick = () => { PIT.sfx.unlock(); $('#gate').remove(); };
$('#vsfx').oninput = (e) => { PIT.state.settings.sfx = +e.target.value; };
$('#vmus').oninput = (e) => { PIT.state.settings.music = +e.target.value; };
const GROUPS = [
  ['Interface', { click: 'Button', toggle: 'Toggle', open: 'Panel open', close: 'Panel close', deny: "Can't afford / can't build", coin: 'Seeds earned', tick: 'Count-up tick', star1: 'Star 1', star2: 'Star 2', star3: 'Star 3' }],
  ['Garden', { plant: 'Plant a seed', drip: 'Water drop', water: 'Watering can (rush)', mature: 'Plant matures', unlock: 'New tower unlocked', level_up: 'Tower level up', barrel: 'Rain Barrel upgrade', compost: 'Compost', wither: 'Withered plant' }],
  ['Building', { place: 'Place tower', upgrade2: 'Upgrade to tier 2', upgrade3: 'Upgrade to tier 3', sell: 'Sell tower' }],
  ['Tower shots', { shoot_thornling: 'Thornling', shoot_frostmint: 'Frostmint', shoot_spore_puffer: 'Spore Puffer', shoot_sunburst_daisy: 'Sunburst Daisy', shoot_snapjaw: 'Snapjaw', shoot_pinecone_mortar: 'Pinecone Mortar', impact_pinecone_mortar: 'Mortar impact', impact_sunburst_daisy: 'Daisy burst', impact_spore_puffer: 'Spore cloud', hit: 'Hit', hit_armor: 'Hit on armor' }],
  ['Pests', { bee: 'One bee (hover)', kill_aphid: 'Aphid', kill_caterpillar: 'Caterpillar', kill_locust: 'Locust', kill_beetle: 'Beetle', kill_slug: 'Slug', kill_garden_snail: 'Garden Snail', kill_mole: 'Mole defeated', boss_arrive: 'Mole arrives', burrow: 'Mole burrows', unburrow: 'Mole resurfaces' }],
  ['Match', { wave_start: 'Pests incoming!', wave_clear: 'Wave cleared', send_early: 'Send early', leak: 'Pest got through', last_heart: 'Last heart', heart_restored: 'Heart restored', win: 'Victory', lose: 'Defeat' }],
];
const SPECIAL = { star1: ['star', { n: 1 }], star2: ['star', { n: 2 }], star3: ['star', { n: 3 }], upgrade2: ['upgrade', { tier: 2 }], upgrade3: ['upgrade', { tier: 3 }] };
for (const [title, items] of GROUPS) {
  const grid = el('div', { className: 'grid' });
  for (const [k, label] of Object.entries(items)) grid.append(el('button', { onclick: () => { const [n, o] = SPECIAL[k] || [k, {}]; PIT.sfx.play(n, o); } }, label, el('small', {}, k)));
  $('#groups').append(el('section', {}, el('h2', {}, title), grid));
}
const mbtn = {};
for (const t of [...PIT.sfx.music.tracks(), 'off']) {
  mbtn[t] = el('button', { onclick: () => { stopScene(); setMusic(t); } }, t === 'off' ? 'Stop' : t[0].toUpperCase() + t.slice(1));
  $('#music').append(mbtn[t]);
}
function setMusic(t) { if (t === 'off') PIT.sfx.music.stop(); else PIT.sfx.music.play(t); for (const k in mbtn) mbtn[k].classList.toggle('on', k === t); }
// scenes: fake event streams
let timers = [];
const later = (sec, fn) => timers.push(setTimeout(fn, sec * 1000));
function stopScene() { timers.forEach(clearTimeout); timers = []; }
const tower = (id, tier = 1) => ({ id, tier }), enemy = (id, o = {}) => ({ def: { id, armor: o.armor || 0 }, isBoss: !!o.boss, alive: true });
const SCENES = {
  'Garden visit': () => { setMusic('garden'); E.emit('screen', { name: 'garden' }); later(1, () => E.emit('garden:planted', {})); later(3, () => E.emit('garden:rush', {})); later(4.5, () => E.emit('garden:mature', {})); later(6.5, () => E.emit('unlock:tower', { towerId: 'snapjaw' })); },
  'Battle wave': () => {
    setMusic('battle'); PIT.match = { hearts: 20, enemies: [] }; E.emit('match:start', {});
    later(0.4, () => E.emit('td:place', { tower: tower('thornling') })); later(1.2, () => E.emit('td:place', { tower: tower('frostmint') }));
    later(2, () => E.emit('match:wave', { index: 0, total: 10 }));
    const pests = ['aphid', 'aphid', 'caterpillar', 'locust', 'aphid', 'beetle', 'slug', 'garden_snail', 'aphid', 'locust'];
    const towers = ['thornling', 'frostmint', 'spore_puffer', 'sunburst_daisy', 'snapjaw', 'pinecone_mortar'];
    for (let i = 0; i < 70; i++) { const t = 3 + i * 0.13, tw = towers[Math.floor(Math.random() * towers.length)];
      later(t, () => { E.emit('td:shoot', { tower: tower(tw, 1 + (i % 3)) }); later(0.15, () => { E.emit('td:hit', { enemy: enemy('x', { armor: i % 5 === 0 ? 4 : 0 }) }); if (tw === 'pinecone_mortar' || tw === 'sunburst_daisy') E.emit('td:impact', { kind: tw }); }); }); }
    pests.forEach((p, i) => later(3.6 + i * 0.85, () => E.emit('td:kill', { enemy: enemy(p) })));
    later(6.5, () => E.emit('td:upgrade', { tower: tower('thornling', 2) }));
    later(8.3, () => { PIT.match.hearts = 19; E.emit('td:leak', {}); });
    later(12.5, () => E.emit('match:waveCleared', {}));
  },
  'Mole boss': () => {
    setMusic('battle'); PIT.match = { hearts: 4, enemies: [] }; E.emit('match:start', {});
    later(0.5, () => E.emit('match:wave', { index: 9, total: 10 }));
    later(2, () => { const m = enemy('mole', { boss: true }); PIT.match.enemies.push(m); E.emit('td:spawn', { enemy: m }); });
    for (let i = 0; i < 50; i++) later(4 + i * 0.2, () => E.emit('td:shoot', { tower: tower(['snapjaw', 'pinecone_mortar', 'thornling'][i % 3]) }));
    later(5, () => E.emit('td:burrow', { down: true })); later(7, () => E.emit('td:burrow', { down: false }));
    later(8, () => { PIT.match.hearts = 1; E.emit('td:leak', {}); E.emit('match:lastHeart', { on: true }); });
    later(13, () => { PIT.match.enemies = []; E.emit('td:kill', { enemy: enemy('mole', { boss: true }) }); });
    later(15, () => { E.emit('match:end', { won: true, stars: 2 }); later(1, () => { E.emit('screen', { name: 'results' }); [1, 2].forEach((n) => later(0.4 * n, () => PIT.sfx.play('star', { n }))); }); });
    later(19.5, () => setMusic('garden'));
  },
  'Lose a match': () => { setMusic('battle'); later(1, () => { E.emit('match:end', { won: false }); for (const k in mbtn) mbtn[k].classList.remove('on'); }); },
};

// nearby sounds demo (layout in tiles, 64 px per tile like the game, scaled to the box)
const SPEC = ${JSON.stringify(spec)};
const LAYOUTS = {
  Garden: [['beehive', 'Beehive', 1.5, 1.3], ['birdbath', 'Birdbath', 5, 1], ['rain_barrel', 'Rain Barrel', 9, 1.4], ['drip_irrigation', 'Drip irrigation', 2.4, 3.9],
    ['greenhouse', 'Greenhouse', 6, 3.2], ['cold_frame', 'Cold frame', 9.2, 4], ['worm_bin', 'Worm bin', 3.6, 2.5], ['scarecrow', 'Scarecrow', 7.6, 4.8],
    ['trellis_arch', 'Trellis arch', 7.8, 2.2], ['plot_grown', 'Grown bed', 1.2, 5], ['plot_growing', 'Growing bed', 4.6, 4.9], ['lawn_wind', null, 0, 0]],
  Battlefield: [['water', 'Pond', 2, 1.2], ['bridge', 'Bridge (pest on it)', 4.2, 1.4], ['start_burrow', 'Burrow (wave soon)', 1.1, 4.4], ['end_bed', 'Veggie bed', 9.4, 3.6],
    ['tower_frostmint', 'Frostmint', 3.4, 4.6], ['tower_spore_puffer', 'Spore Puffer', 5.4, 2.6], ['tower_snapjaw', 'Snapjaw', 7, 4.7], ['tower_sunburst_daisy', 'Sunburst Daisy', 8.4, 1.3],
    ['pest:aphid', 'Aphid', 2.2, 3.3], ['pest:beetle', 'Beetle', 4, 3.3], ['pest:locust', 'Locust', 5.6, 3.7], ['pest:slug', 'Slug', 6.8, 3.3], ['pest:mole', 'Mole', 8.2, 3.4]],
};
const yard = $('#yard'); let layout = 'Garden', emitters = [], listener = null;
function buildYard() {
  yard.innerHTML = ''; emitters = [];
  const W = yard.clientWidth, sc = W / 10.5, grp = layout === 'Garden' ? SPEC.garden : SPEC.match;
  for (const [key, label, tx, ty] of LAYOUTS[layout]) {
    let def, sound;
    if (key.startsWith('pest:')) { def = grp.pest_crawl; sound = def.perEnemy[key.slice(5)]; } else { def = grp[key]; sound = def.sound; }
    const x = tx * 64, y = ty * 64;
    emitters.push({ sound, x, y, radiusPx: def.radiusPx, maxVolume: def.maxVolume, positional: def.positional });
    if (label) yard.append(el('div', { className: 'obj', style: 'left:' + tx * sc + 'px;top:' + ty * sc + 'px' }, label));
  }
  yard.style.height = 5.6 * sc + 'px';
  PIT.sfx.nearby.update(listener, emitters);
}
for (const k of Object.keys(LAYOUTS)) $('#scenesw').append(el('button', { onclick: (e) => { layout = k; document.querySelectorAll('#scenesw button').forEach((b) => b.classList.toggle('on', b === e.currentTarget)); buildYard(); } }, k));
$('#scenesw button').classList.add('on');
$('#nOn').onchange = (e) => { PIT.state.settings.nearbySounds = e.target.checked; };
$('#nCrit').onchange = (e) => { PIT.state.settings.gardenCritters = e.target.checked; };
const toGame = (ev) => { const r = yard.getBoundingClientRect(), sc = r.width / 10.5; return { x: (ev.clientX - r.left) / sc * 64, y: (ev.clientY - r.top) / sc * 64 }; };
yard.addEventListener('pointerdown', (e) => { PIT.sfx.unlock(); listener = toGame(e); });
yard.addEventListener('pointermove', (e) => { listener = toGame(e); });
yard.addEventListener('pointerleave', () => { listener = null; });
setInterval(() => { PIT.sfx.nearby.update(listener, emitters); $('#nNow').textContent = 'Playing: ' + (Object.entries(PIT.sfx.nearby.want).filter(([, v]) => v > 0.001).map(([k]) => k).join(', ') || 'nothing'); }, 50);
window.addEventListener('resize', buildYard); buildYard();
for (const [k, fn] of Object.entries(SCENES)) $('#scenes').append(el('button', { onclick: () => { stopScene(); PIT.sfx.unlock(); fn(); } }, k));
</script></body></html>`;
fs.writeFileSync(path.join(dir, 'preview.html'), html);
console.log('wrote', path.join(dir, 'preview.html'), (html.length / 1024).toFixed(1) + ' KB');
