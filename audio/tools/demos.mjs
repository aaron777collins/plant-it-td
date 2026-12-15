import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs'; import { execFileSync } from 'child_process';
const src = fs.readFileSync('/mnt/project-files/audio/sfx.js', 'utf8');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const p = await b.newPage(); await p.setContent('<html></html>');
await p.addScriptTag({ content: 'window.PIT={};' + src });
const jobs = await p.evaluate(async () => {
  const SR = 32000;
  const chain = (ac) => { const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    const m = ac.createGain(); m.gain.value = 1.3; comp.connect(m).connect(ac.destination);
    const sfx = ac.createGain(); sfx.gain.value = 2.2; sfx.connect(comp); const mus = ac.createGain(); mus.gain.value = 0.16 * 5; mus.connect(comp); return { sfx, mus }; };
  const SV = 0.49;
  const out = {};
  const run = async (name, secs, fn) => { const ac = new OfflineAudioContext(1, Math.ceil(SR * secs), SR); fn(ac, chain(ac)); const d = (await ac.startRendering()).getChannelData(0);
    const u8 = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); out[name] = btoa(s); };
  for (const t of PIT.sfx.music.tracks()) { const len = 16 * 8 * 30 / PIT.sfx.TRACKS[t].bpm; await run('music_' + t, len + 2, (ac, c) => PIT.sfx.music.render(ac, c.mus, t, 16, 0.05)); }
  const names = PIT.sfx.list().filter((n) => n !== 'shoot' && n !== 'kill');
  let T = 0.2; const plan = names.map((n) => { const at = T; T += ({ win: 3, lose: 2.4, kill_mole: 2, boss_arrive: 2, unlock: 1.7, mature: 1.3 }[n] || 0.75); return [n, at]; });
  await run('sfx_reel', T + 1, (ac, c) => plan.forEach(([n, at]) => PIT.sfx.render(ac, c.sfx, n, at, { n: 3, tier: 2 }, SV)));
  await run('battle_mix', 26, (ac, c) => {
    PIT.sfx.music.render(ac, c.mus, 'battle', 11, 0.05);
    const R = (n, t, o) => PIT.sfx.render(ac, c.sfx, n, t, o || {}, SV);
    R('place', 0.6); R('place', 1.6); R('wave_start', 3);
    const tw = ['thornling', 'thornling', 'frostmint', 'spore_puffer', 'sunburst_daisy', 'snapjaw', 'pinecone_mortar'];
    for (let i = 0; i < 120; i++) { const t = 4 + i * 0.15, w = tw[i % tw.length]; R('shoot_' + w, t); if (i % 2 === 0) R(i % 5 ? 'hit' : 'hit_armor', t + 0.12); if (w === 'pinecone_mortar' || w === 'sunburst_daisy') R('impact_' + w, t + 0.4); }
    ['aphid', 'aphid', 'caterpillar', 'locust', 'aphid', 'beetle', 'slug', 'garden_snail', 'aphid', 'locust', 'caterpillar', 'beetle', 'aphid', 'slug'].forEach((p, i) => R('kill_' + p, 4.6 + i * 0.95));
    R('upgrade', 9, { tier: 2 }); R('leak', 12.2); R('wave_clear', 22.5);
  });
  return out;
});
for (const [k, b64] of Object.entries(jobs)) {
  const raw = `/tmp/${k}.f32`; fs.writeFileSync(raw, Buffer.from(b64, 'base64'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', '32000', '-ac', '1', '-i', raw, '-b:a', '96k', `/mnt/project-files/audio/demos/${k}.mp3`]);
  const st = execFileSync('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', '32000', '-ac', '1', '-i', raw, '-af', 'volumedetect', '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
}
await b.close();
