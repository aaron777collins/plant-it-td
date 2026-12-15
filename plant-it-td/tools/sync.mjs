#!/usr/bin/env node
// Pull the latest shared design data and art from the project folder into this skeleton.
//   node tools/sync.mjs [sharedRoot]      default sharedRoot = ../  (i.e. /mnt/project-files when the skeleton lives there)
// Copies:  <shared>/design/balance.json        -> assets/balance.json
//          <shared>/assets/sprites.js          -> assets/sprites.js
//          <shared>/assets/strings.json        -> assets/strings.json
//          <shared>/assets/palette.json        -> assets/palette.json
//          <shared>/assets/palette.css         -> assets/css/00-palette.css   (loads before game.css)
//          <shared>/audio/sfx.js               -> src/audio/sfx.js            (sound thread's module)
// Missing sources are skipped with a note. Never edit the copies by hand: change the source and re-sync.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHARED = path.resolve(process.argv[2] || path.join(ROOT, '..'));
const pairs = [
  ['design/balance.json', 'assets/balance.json'],
  ['assets/sprites.js', 'assets/sprites.js'],
  ['assets/strings.json', 'assets/strings.json'],
  ['assets/palette.json', 'assets/palette.json'],
  ['assets/palette.css', 'assets/css/00-palette.css'],
  ['assets/particles.json', 'assets/particles.json'],
  ['assets/theme.css', 'assets/css/20-theme.css'],      // art thread's premium theme (fonts + restyle), loads after 10-game.css   // art thread's particle + attack visuals spec
  ['assets/garden-ui-kit.css', 'assets/css/31-garden-ui-kit.css'],  // art thread's pk-g- garden kit (reference for the rebuild)
  ['assets/match-ui-kit.css', 'assets/css/30-match-ui-kit.css'],   // art thread's pk- match UI kit (reference for the rebuild)
  ['audio/sfx.js', 'src/audio/sfx.js'],             // sound thread owns the audio module
];
for (const [src, dst] of pairs) {
  const s = path.join(SHARED, src), d = path.join(ROOT, dst);
  if (!fs.existsSync(s)) { console.log(`[sync] skip  ${src} (not found)`); continue; }
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.copyFileSync(s, d);
  console.log(`[sync] copy  ${src} -> ${dst}`);
}
