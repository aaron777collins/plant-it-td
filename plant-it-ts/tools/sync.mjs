// Copies the shared design/art/audio files into vendor/. Run from the repo root: `npm run sync`.
// Source root defaults to the parent folder (the shared project folder); override with SRC=/path.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SRC = resolve(process.env.SRC || '..');
const FILES = [
  ['design/balance.json', 'balance.json'],
  ['assets/strings.json', 'strings.json'],
  ['assets/particles.json', 'particles.json'],
  ['assets/palette.json', 'palette.json'],
  ['assets/biomes.json', 'biomes.json'],
  ['assets/sprites.js', 'sprites.js'],
  ['assets/theme.css', 'theme.css'],
  ['assets/match-ui-kit.css', 'match-ui-kit.css'],
  ['assets/garden-ui-kit.css', 'garden-ui-kit.css'],
  ['audio/sfx.js', 'sfx.js'],
];
mkdirSync('vendor', { recursive: true });
let missing = 0;
for (const [from, to] of FILES) {
  const src = join(SRC, from);
  if (!existsSync(src)) { console.warn(`[sync] missing ${src}`); missing++; continue; }
  copyFileSync(src, join('vendor', to));
  console.log(`[sync] ${from} -> vendor/${to}`);
}
if (missing) process.exitCode = 1;
