import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs';
const src = fs.readFileSync('/mnt/project-files/audio/sfx.js', 'utf8');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type()==='warning') errs.push(m.text()); });
await p.setContent('<html><body></body></html>');
await p.addScriptTag({ content: 'window.PIT={state:{settings:{sfx:0.7,music:0.4}}};' + src });
const res = await p.evaluate(async () => {
  const out = {};
  const enc = (buf) => { const d = buf.getChannelData(0); let peak = 0, sum = 0; for (const x of d) { const a = Math.abs(x); if (a > peak) peak = a; sum += x * x; } return { peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), len: +(d.length / buf.sampleRate).toFixed(2) }; };
  for (const n of PIT.sfx.list()) {
    const ac = new OfflineAudioContext(1, 44100 * 3, 44100);
    const len = PIT.sfx.render(ac, ac.destination, n, 0.01, { n: 3, tier: 3 }, 0.49);
    const buf = await ac.startRendering(); out[n] = { ...enc(buf), declared: +len.toFixed(2) };
  }
  for (const t of PIT.sfx.music.tracks()) {
    const sr = 22050, bars = 16, secs = bars * 8 * 30 / PIT.sfx.TRACKS[t].bpm + 2;
    const ac = new OfflineAudioContext(1, Math.ceil(sr * secs), sr);
    const g = ac.createGain(); g.gain.value = 0.16 * 0.55; g.connect(ac.destination);
    PIT.sfx.music.render(ac, g, t, bars, 0.05);
    const buf = await ac.startRendering(); out['music_' + t] = enc(buf);
  }
  return out;
});
console.log(JSON.stringify(res, null, 0).replace(/},/g, '},\n'));
console.log('ERRORS', errs);
await b.close();
