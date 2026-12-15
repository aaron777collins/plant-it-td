// The only .d.ts in the project: build-time constants injected by esbuild `define` (tools/build.mjs) and CSS imports.
declare const __DEV__: boolean;
declare const __VERSION__: string;
declare module '*.css';
