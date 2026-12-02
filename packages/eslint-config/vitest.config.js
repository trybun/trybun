import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'eslint-config',
    include: ['src/**/*.spec.js'],
    // The command shims pnpm writes into `node_modules/.bin` (`vitest`, `eslint`) set NODE_PATH to
    // the folder that links every workspace package. The tests get it however they are started,
    // so the case of `configs.spec.js` for #625 guards the resolver also under plain `node`.
    env: { NODE_PATH: join(import.meta.dirname, '../../node_modules/.pnpm/node_modules') },
  },
});
