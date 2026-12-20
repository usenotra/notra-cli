import { afterAll, afterEach, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import packageJson from '../../package.json' with { type: 'json' };
import manifest from '../../sites/manifest.json' with { type: 'json' };
import { NOTRA_SITES_CACHE_DIR_ENV_VAR } from '../constants/sites';
import { hasToolchain, sitesCacheRoot, sitesDependencies, toolchainPackageJson } from './sites-runtime';

const root = await mkdtemp(join(tmpdir(), 'notra-sites-toolchain-'));
afterAll(() => rm(root, { recursive: true, force: true }));

async function fakePackage(directory: string, name: string, version: string) {
  await mkdir(join(directory, 'node_modules', name), { recursive: true });
  await writeFile(join(directory, 'node_modules', name, 'package.json'), JSON.stringify({ name, version }));
}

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

test('the lazily installed toolchain keeps the security overrides', () => {
  expect(toolchainPackageJson(sitesDependencies(manifest)).overrides).toEqual(packageJson.overrides);
});

test('NOTRA_SITES_CACHE_DIR overrides the toolchain cache folder', () => {
  process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR] = 'tmp/notra-sites';
  expect(sitesCacheRoot()).toBe(resolve('tmp/notra-sites'));
  delete process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR];
  expect(sitesCacheRoot().endsWith(join('notra', 'sites'))).toBe(true);
});

test('the shipped renderer is used in place only when every dependency matches', async () => {
  const project = join(root, 'astro-project');
  const sitesDir = join(project, 'node_modules', 'notra', 'sites');
  await mkdir(sitesDir, { recursive: true });
  await fakePackage(project, 'astro', '7.4.11');
  const dependencies = { astro: '7.4.11', satori: '^0.33.5' };
  expect(hasToolchain(sitesDir, dependencies)).toBe(false);

  await fakePackage(project, 'satori', '0.34.0');
  expect(hasToolchain(sitesDir, dependencies)).toBe(false);

  await fakePackage(project, 'satori', '0.33.9');
  expect(hasToolchain(sitesDir, dependencies)).toBe(true);
});

test('this repo resolves the full Sites toolchain next to the renderer', () => {
  expect(hasToolchain(resolve(import.meta.dir, '..', '..', 'sites'), sitesDependencies(manifest))).toBe(true);
});
