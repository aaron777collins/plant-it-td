// Entry point (bundled by tools/build.mjs into dist/plant-it-td.html).
import './styles/index.css';
import { boot } from './app/boot.js';

const root = document.getElementById('ui');
const canvas = document.getElementById('world');
if (!(root instanceof HTMLElement) || !(canvas instanceof HTMLCanvasElement)) throw new Error('index markup missing #ui or #world');

try {
  boot({ root, canvas });
} catch (err) {
  // While the scaffold is being filled in, boot stops at the first todo(); show which one instead of a blank page.
  // TODO(app): replace with a friendly "Something went wrong" card + save export button for players.
  console.error(err);
  root.replaceChildren();
  const box = document.createElement('pre');
  box.className = 'boot-error';
  box.textContent = `Plant It Tower Defense! could not start.\n\n${err instanceof Error ? err.message : String(err)}`;
  root.append(box);
}
