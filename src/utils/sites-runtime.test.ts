import { afterEach, expect, test } from 'bun:test';
import { join, resolve } from 'node:path';
import packageJson from '../../package.json' with { type: 'json' };
import manifest from '../../sites/manifest.json' with { type: 'json' };
import { NOTRA_SITES_CACHE_DIR_ENV_VAR } from '../constants/sites';
import { sitesCacheRoot, sitesDependencies } from './sites-runtime';

const previous = process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR];
afterEach(() => {
  if (previous === undefined) delete process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR];
  else process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR] = previous;
});

test('the Sites toolchain is not a dependency of the notra package', () => {
  for (const name of Object.keys(manifest.added)) {
    if (name in packageJson.dependencies) continue;
    expect(packageJson.devDependencies).toHaveProperty(name);
  }
  expect(packageJson.dependencies).not.toHaveProperty('astro');
});

test('the lazily installed toolchain gets the CLI and Sites dependencies', () => {
  const dependencies = sitesDependencies(manifest);
  expect(dependencies.astro).toBe(manifest.added.astro);
  expect(dependencies.zod).toBe(packageJson.dependencies.zod);
});

test('NOTRA_SITES_CACHE_DIR overrides the toolchain cache folder', () => {
  process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR] = 'tmp/notra-sites';
  expect(sitesCacheRoot()).toBe(resolve('tmp/notra-sites'));
  delete process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR];
  expect(sitesCacheRoot().endsWith(join('notra', 'sites'))).toBe(true);
});
