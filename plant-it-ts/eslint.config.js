// Lint rules: correctness first, then the architecture boundaries (see docs/ARCHITECTURE.md "Layers").
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'vendor/**', 'node_modules/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser, __DEV__: 'readonly', __VERSION__: 'readonly' } },
    rules: {
      'no-unused-vars': ['error', { args: 'none' }],
      eqeqeq: ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // The sim is pure and deterministic: no DOM, no wall clock, no Math.random, no UI/render/audio imports.
    files: ['src/sim/**/*.js', 'src/core/rng.js', 'src/core/storage.js', 'src/data/gameData.js'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'performance', 'requestAnimationFrame'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random', message: 'Use the seeded Rng from the SimContext.' }, { object: 'Date', property: 'now', message: 'Pass `now` in.' }],
      'no-restricted-imports': ['error', { patterns: ['**/ui/**', '**/render/**', '**/audio/**', '**/fx/**', '**/app/**'] }],
    },
  },
  {
    files: ['src/ui/**/*.js'],
    // UI reads state through the store (app/selectors.js) and changes it only through actions.
    rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/sim/**'], message: 'UI must not call the sim: use actions and app/selectors.js.' }] }] },
  },
  { files: ['tools/**/*.mjs', 'tests/**/*.js', '*.config.js'], languageOptions: { globals: { ...globals.node } }, rules: { 'no-console': 'off' } },
];
