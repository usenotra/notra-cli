import type { KnipConfig } from 'knip';
import { added } from './sites/manifest.json';

export default {
  // The dispatcher loads command modules by path, not through static imports.
  entry: ['src/commands/**/*.ts', '!src/commands/**/*.{test,spec}.ts'],
  // The Notra monorepo owns the renderer snapshot under sites/.
  project: ['{src,scripts}/**/*', '*'],
  // The CLI reads this manifest to install the renderer toolchain at runtime.
  ignoreDependencies: Object.keys(added),
} satisfies KnipConfig;
