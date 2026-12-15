# Architecture and engineering rules

This is the codebase the final game is built in. It's modular JavaScript (ES modules) typed with JSDoc and checked
by the TypeScript compiler in strict mode. It compiles into **one self-contained offline HTML file**.

Aaron's bar: *"Follow the best programming principles. Do not be lazy. Maintainable code and methodology is key."*
Every rule below serves that. If a rule blocks good work, change the rule in this file first, with the reason.

## Commands
```bash
npm install          # dev tools only (esbuild, typescript, vitest, eslint, prettier); the game has no runtime deps
npm run sync         # copy shared data/art/audio into vendor/ (SRC=/path/to/shared/folder to override)
npm run dev          # watch build, unminified + sourcemap -> dist/plant-it-td.html
npm run build        # production build -> dist/plant-it-td.html
npm run typecheck    # tsc over JSDoc types (strict)
npm run lint         # eslint, including the architecture boundary rules
npm run test         # vitest
npm run check        # all of the above; must pass before every commit
npm run todos        # regenerate docs/TODO-CODE.md from todo() stubs and TODO(...) comments
```

## Layers (one direction only)
```
 types/        typedef-only modules: balance, world (course + match), save, events, content
   │
 data/         content.js (the ONLY reader of vendor JSON + window globals) · gameData.js · strings.js
   │
 core/         rng · events · store · loop · storage · math · assert · input (DOM, but no game rules)
   │
 sim/          PURE + DETERMINISTIC. gen/ (courses) · td/ (match) · garden/ (idle meta)
   │           no DOM, no Date.now, no Math.random, no imports from ui/render/audio/fx/app (lint-enforced)
 actions/      the only writers: validate via sim -> commit to store -> emit events -> persist
   │
 app/          boot.js (composition root) · state.js (AppState + selectors)
   │
 render/ fx/ audio/   read-only views of state + event listeners (canvas, particles, sound)
   │
 ui/           dom.js helpers · router · components/ · screens/   (no sim imports: lint-enforced)
```
- **Dependency injection.** `app/boot.js` creates every service once and passes them down (`SimContext`, `UiDeps`,
  `Services`). No module-level singletons, no `window.PIT` namespace. Tests build their own contexts.
- **Sim purity.** Sim functions take `(data, state, ...)` and return new state or a `Result`. Time and randomness
  are inputs. That keeps matches reproducible, lets the balance bots run headless in Node, and makes bugs replayable.
  The one exception is that the match mutates its own `MatchState` in `stepMatch` for speed. It's still deterministic.
- **Events are facts, not commands.** The sim emits `td:kill`, and audio, particles and UI react. Event names and
  payloads are typed in `types/events.js`; add an event there before emitting it.
- **One store, selectors everywhere.** The UI never computes "can I afford this?" once when it builds. It subscribes
  with `store.select` and updates when the value changes. See `ui/components/priceButton.js`, the reference
  component. Copy its pattern.
- **Actions are the only writers.** UI calls `deps.actions.x()`. Actions return `Result`; failures emit `ui:deny`.

## Conventions
- **Files:** one concern per file, under ~300 lines. Split by responsibility before a file grows past that.
  camelCase file names, named exports only (no default exports).
- **Types:** every exported function has JSDoc `@param`/`@returns`; shared shapes live in `types/`. No `any` outside
  adapters (`data/content.js`, `audio/audio.js`) and tests. Import types with `/** @import { X } from '...' */`.
- **Numbers:** every gameplay number comes from `balance.json` through `GameData`. Defaults for missing blocks live
  in `data/gameData.js` `DEFAULTS` only. Rendering constants (TILE = 64) live next to their use.
- **Text:** every visible string goes through `t()` (strings.json, owned by the art thread). Missing keys show as ⟦key⟧ in dev.
- **Look:** follow `/mnt/project-files/assets/STYLE_GUIDE.md` (premium rules, motion specs) and copy the art thread's mockups (`match-ui-mockup.html`, `garden-ui-mockup.html`) and kits (`pk-`,
  `pk-g-` classes). Colours, radii, shadows and fonts only through tokens (`styles/tokens.css`). One CSS file per
  component, imported by that component's module. Every press gets a press animation and a sound.
- **Errors:** fail loudly on programmer errors (unknown ids throw, `assert`, `unreachable` in switches). Recover
  gracefully only from user/environment errors (corrupt save, storage full, audio blocked), and tell the player.
- **Performance:** no allocation per entity per step in the sim or per particle per frame (pools). Rasterise
  sprites once (`render/spriteCache.js`). Pre-render static map layers. Target 60 fps on a mid-range phone.
- **Accessibility:** buttons are `<button>`, focus visible, keyboard shortcuts, `prefers-reduced-motion`
  respected, and settings for screen shake, ambient sounds and garden critters.
- **Comments:** explain *why* and owner decisions (quote Aaron where a rule came from him). Don't narrate code.
- **Unfinished work:** `todo('module.fn')` throws; `// TODO(area): ...` for smaller gaps. Run `npm run todos`.
  Never leave a silent no-op where behaviour is missing.

## Testing
- Unit test every pure module (sim, core, camera, autotile, economy, storage). Pin frozen algorithms (RNG,
  course seeds) with known values from the prototype (`tests/core.test.js`).
- Port the prototype's headless self-test (`plant-it-td/tools/selftest.mjs`) to vitest as each sim module lands.
  The `describe.todo` entries in `tests/pure.test.js` list them.
- Port the balance bots (`plant-it-td/tools/balance-sim.mjs`) to `tools/balance-sim.mjs` and compare with the
  prototype's `docs/balance-sim-latest.txt`.
- Add a Playwright smoke test (title → garden → plant → match → upgrade → results) with desktop and phone
  screenshots before calling any screen done.

## Ownership of inputs (do not edit in this repo)
| Input | Owner | Arrives via |
|---|---|---|
| `balance.json` | design thread | `npm run sync` → `vendor/` |
| sprites, strings, particles, palette, theme, UI kits, mockups | art thread | `npm run sync` → `vendor/` (mockups: read in place) |
| `sfx.js` (sounds, music, nearby ambience) | sound thread | `npm run sync` → `vendor/`; integration steps in `/mnt/project-files/audio/README.md` "TODO(audio)" |

## Workflow per feature
1. Read the matching item in `/mnt/project-files/plant-it-td/docs/TODO.md` and the prototype's reference code.
2. Write or extend the types, then a failing test.
3. Implement the pure part in `sim/`, then the action, then the view.
4. `npm run check`, then a browser check on desktop and phone sizes.
5. `npm run todos`, and tick the item in TODO.md.
