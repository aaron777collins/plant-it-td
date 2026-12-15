import { defineConfig } from 'vitest/config';
export default defineConfig({ define: { __DEV__: 'true', __VERSION__: '"test"' }, test: { include: ['tests/**/*.test.js'] } });
