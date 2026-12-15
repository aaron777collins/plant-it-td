// Builds dist/plant-it-td.html: ONE self-contained offline file.
//   1. esbuild bundles src/main.js (+ every CSS file it imports, + JSON data) into memory.
//   2. The vendored classic scripts (sprites.js, sfx.js) are inlined before the bundle (they set window globals).
//   3. Vendored CSS (theme + UI kits) comes first, then our CSS, all in <style>.
// Flags: --dev (no minify, inline sourcemap), --watch (rebuild on change).
// TODO(build): add a size budget check and a "no http(s) URL in output" check (the file must work offline).
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';

const dev = process.argv.includes('--dev');
const watch = process.argv.includes('--watch');
const vendor = (f) => (existsSync('vendor/' + f) ? readFileSync('vendor/' + f, 'utf8') : '');
const noScriptEnd = (s) => s.replace(/<\/script/gi, '<\\/script');

/** @type {esbuild.BuildOptions} */
const options = {
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  platform: 'browser',
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  write: false,
  outdir: 'dist/.tmp',
  loader: { '.json': 'json' },
  define: { __DEV__: String(dev), __VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
  logLevel: 'warning',
};

function assemble(result) {
  const js = result.outputFiles.find((f) => f.path.endsWith('.js'))?.text ?? '';
  const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>Plant It Tower Defense!</title>
<style>${vendor('theme.css')}
${vendor('match-ui-kit.css')}
${vendor('garden-ui-kit.css')}
${css}</style>
</head><body>
<canvas id="world"></canvas><canvas id="fx"></canvas><div id="ui"></div><div id="toasts"></div>
<script>window.PIT=window.PIT||{};${noScriptEnd(vendor('sprites.js'))}
${noScriptEnd(vendor('sfx.js'))}</script>
<script>${noScriptEnd(js)}</script>
</body></html>`;
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/plant-it-td.html', html);
  console.log(`[build] dist/plant-it-td.html ${(html.length / 1024).toFixed(1)} KB${dev ? ' (dev)' : ''}`);
}

if (watch) {
  const ctx = await esbuild.context({ ...options, plugins: [{ name: 'assemble', setup(b) { b.onEnd((r) => { if (!r.errors.length) assemble(r); }); } }] });
  await ctx.watch();
  console.log('[build] watching src/ ...');
} else {
  assemble(await esbuild.build(options));
}
