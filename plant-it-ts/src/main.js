// Entry point (bundled by tools/build.mjs into dist/plant-it-td.html).
import './styles/index.css';
import './styles/boot-error.css';
import { boot } from './app/boot.js';
import { content } from './data/content.js';
import { createStrings } from './data/strings.js';
import { SAVE_KEY } from './core/storage.js';
import { errorCard } from './app/errorCard.js';

const root = document.getElementById('ui');
const canvas = document.getElementById('world');
if (!(root instanceof HTMLElement) || !(canvas instanceof HTMLCanvasElement)) throw new Error('index markup missing #ui or #world');

try {
  boot({ root, canvas });
} catch (err) {
  // Boot died (while the scaffold fills in, that is the first todo() stub): the player gets a friendly card with
  // the error message, a way to copy their save out, and Reload; the full log stays in the console for us.
  console.error(err);
  root.replaceChildren();
  root.append(
    errorCard({
      error: err,
      t: createStrings(content.strings, { dev: __DEV__ }),
      // The stored save verbatim: storage.load()/exportCode() would need a freshSave template built from
      // balance.json (exactly what may have just failed) and mask a corrupt save as fresh defaults; importCode()
      // accepts raw JSON too, so the raw value is both faithful and importable.
      readSave: () => window.localStorage.getItem(SAVE_KEY),
    }).el,
  );
}