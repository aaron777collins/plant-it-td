import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import fs from 'fs'; import { execFileSync } from 'child_process';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const p = await b.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.setContent('<html></html>');
await p.addScriptTag({ content: 'window.PIT={};' + fs.readFileSync('/mnt/project-files/audio/sfx.js','utf8') });
const out = await p.evaluate(async () => { const r = {}; for (const n of PIT.sfx.ambient.names()) { const ac = new OfflineAudioContext(1, 32000*8, 32000);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value=-14; comp.knee.value=12; comp.ratio.value=4; const m = ac.createGain(); m.gain.value=1.3; comp.connect(m).connect(ac.destination);
  const g = ac.createGain(); g.gain.value = 0.49; g.connect(comp); PIT.sfx.ambient.render(ac, g, n, 8, 1);
  const d = (await ac.startRendering()).getChannelData(0); let pk=0,ss=0; for (const x of d){pk=Math.max(pk,Math.abs(x)); ss+=x*x;}
  const u8=new Uint8Array(d.buffer); let s=''; for (let i=0;i<u8.length;i+=0x8000) s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));
  r[n]={pk, rms:Math.sqrt(ss/d.length), b64:btoa(s)}; } return r; });
for (const [k,v] of Object.entries(out)) { console.log(k, v.pk.toFixed(3), v.rms.toFixed(4)); fs.writeFileSync('/tmp/a.f32', Buffer.from(v.b64,'base64')); execFileSync('ffmpeg',['-y','-loglevel','error','-f','f32le','-ar','32000','-ac','1','-i','/tmp/a.f32','-b:a','96k',`/mnt/project-files/audio/demos/ambient_${k}.mp3`]); }
console.log('ERR', errs); await b.close();
