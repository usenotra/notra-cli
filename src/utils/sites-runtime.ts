import { spawn, type StdioOptions } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { cp, mkdtemp, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import packageJson from '../../package.json' with { type: 'json' };
import { Errors } from '../cli/core';
import {
  NOTRA_SITES_CACHE_DIR_ENV_VAR,
  NOTRA_SITES_RUNTIME_ENV_VAR,
  SITES_ERROR_MAX_LENGTH,
  SITES_READY_FILE,
  SITES_STDERR_GRACE_MS,
} from '../constants/sites';
import type { SitesRuntimeResult } from '../types/sites';
import { satisfiesRange } from './version-range';
import { CLI } from './cli-command';

function packageRoot(): string {
  let directory = dirname(fileURLToPath(import.meta.url));
  while (!existsSync(join(directory, 'package.json'))) {
    const parent = dirname(directory);
    if (parent === directory) break;
    directory = parent;
  }
  return directory;
}

function shippedSitesDir(): string {
  const sites = join(packageRoot(), 'sites');
  if (!existsSync(join(sites, 'dist', 'cli.mjs')) || !existsSync(join(sites, 'manifest.json'))) {
    throw new Errors.CLIError('The Notra Sites renderer is missing from this installation. Reinstall notra.', { exit: 1 });
  }
  return sites;
}

function installedVersion(fromDir: string, name: string): string | null {
  let directory = fromDir;
  while (true) {
    const manifest = join(directory, 'node_modules', name, 'package.json');
    if (existsSync(manifest)) {
      try {
        const { version } = JSON.parse(readFileSync(manifest, 'utf8')) as { version?: unknown };
        return typeof version === 'string' ? version : null;
      } catch {
        return null;
      }
    }
    const parent = dirname(directory);
    if (parent === directory) return null;
    directory = parent;
  }
}

export function hasToolchain(sitesDir: string, dependencies: Record<string, string>): boolean {
  return Object.entries(dependencies).every(([name, range]) => {
    const version = installedVersion(sitesDir, name);
    return version !== null && satisfiesRange(version, range);
  });
}

async function readSitesDependencies(sitesDir: string): Promise<Record<string, string>> {
  const manifest = JSON.parse(await readFile(join(sitesDir, 'manifest.json'), 'utf8')) as { added?: Record<string, string> };
  return sitesDependencies(manifest);
}

export function sitesCacheRoot(): string {
  const override = process.env[NOTRA_SITES_CACHE_DIR_ENV_VAR];
  if (override) return resolve(override);
  const home = homedir();
  if (process.platform === 'win32') {
    return join(process.env.LOCALAPPDATA || join(home, 'AppData', 'Local'), 'notra', 'sites');
  }
  if (process.platform === 'darwin') return join(home, 'Library', 'Caches', 'notra', 'sites');
  return join(process.env.XDG_CACHE_HOME || join(home, '.cache'), 'notra', 'sites');
}

export function sitesDependencies(manifest: { added?: Record<string, string> }): Record<string, string> {
  return { ...packageJson.dependencies, ...manifest.added };
}

export function toolchainPackageJson(dependencies: Record<string, string>) {
  return {
    name: 'notra-sites-toolchain',
    private: true,
    type: 'module',
    dependencies,
    overrides: packageJson.overrides,
  };
}

async function toolchainKey(sitesDir: string, dependencies: Record<string, string>): Promise<string> {
  const hash = createHash('sha256').update(JSON.stringify(toolchainPackageJson(dependencies)));
  const files = (await readdir(sitesDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  for (const file of files) hash.update(relative(sitesDir, file)).update('\0').update(await readFile(file));
  return hash.digest('hex').slice(0, 16);
}

function runInstaller(cwd: string): Promise<void> {
  const [command, args] = process.versions.bun
    ? [process.execPath, ['install', '--production', '--no-save']]
    : [process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--omit=dev', '--no-audit', '--no-fund', '--no-package-lock', '--loglevel=error']];
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: ['ignore', 2, 2],
      shell: process.platform === 'win32' && !process.versions.bun,
    });
    child.once('error', (error) => reject(new Errors.CLIError(
      `Couldn't start ${command} to install the Notra Sites toolchain: ${error.message}`, { exit: 1 },
    )));
    child.once('exit', (code) => {
      if (code === 0) resolvePromise();
      else reject(new Errors.CLIError(`Installing the Notra Sites toolchain failed (${command} exited with code ${code ?? 1}).`, { exit: 1 }));
    });
  });
}

async function installToolchain(sitesDir: string, dependencies: Record<string, string>): Promise<string> {
  const target = join(sitesCacheRoot(), await toolchainKey(sitesDir, dependencies));
  if (existsSync(join(target, SITES_READY_FILE))) return target;

  process.stderr.write(`Installing the Notra Sites toolchain into ${target} (first run only)...\n`);
  const staging = `${target}.tmp-${randomBytes(4).toString('hex')}`;
  try {
    await cp(sitesDir, staging, { recursive: true });
    await writeFile(join(staging, 'package.json'), `${JSON.stringify(toolchainPackageJson(dependencies), null, 2)}\n`);
    await runInstaller(staging);
    await writeFile(join(staging, SITES_READY_FILE), `${new Date().toISOString()}\n`);
    if (!existsSync(join(target, SITES_READY_FILE))) {
      try {
        await rename(staging, target);
      } catch (error) {
        if (!existsSync(join(target, SITES_READY_FILE))) throw error;
      }
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  return target;
}

async function sitesRuntimePath(): Promise<string> {
  const override = process.env[NOTRA_SITES_RUNTIME_ENV_VAR];
  if (override) return resolve(override);
  const sitesDir = shippedSitesDir();
  const dependencies = await readSitesDependencies(sitesDir);
  const toolchain = hasToolchain(sitesDir, dependencies) ? sitesDir : await installToolchain(sitesDir, dependencies);
  return join(toolchain, 'dist', 'cli.mjs');
}

export function assertSitesNode(command: string): void {
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
  if (!process.versions.bun && (major < 22 || (major === 22 && minor < 12))) {
    throw new Errors.CLIError(
      `${CLI} ${command} needs Node.js 22.12 or newer, but this is Node.js ${process.versions.node}. Update Node.js or run bunx --bun notra ${command}.`,
      { exit: 1 },
    );
  }
}

export function mountArgs(mounts: ReadonlyArray<string> | undefined): string[] {
  return (mounts ?? []).flatMap((mount) => ['--mount', mount]);
}

/**
 * Runs a build or validation and returns its exit code. With `json`, a crash
 * that printed no result is thrown, so the command reports it as JSON.
 */
export async function runSitesReport(args: ReadonlyArray<string>, json: boolean): Promise<number> {
  if (!json) return (await runSitesRuntime(args)).code ?? 1;
  const directory = await mkdtemp(join(tmpdir(), 'notra-sites-'));
  // A file, because a renderer that exits right after writing can cut off a pipe.
  const path = join(directory, 'result.json');
  const output = await open(path, 'w');
  let errors = '';
  try {
    const { code, interrupted } = await runSitesRuntime([...args, '--json'], ['inherit', output.fd, 'pipe'], (text) => {
      process.stderr.write(text);
      errors = (errors + text).slice(-SITES_ERROR_MAX_LENGTH);
    });
    const result = await readFile(path, 'utf8');
    if (!result && code !== 0 && !interrupted) {
      throw new Errors.CLIError(errors.trim() || `The Notra Sites renderer exited with code ${code ?? 1}.`, { exit: code ?? 1 });
    }
    process.stdout.write(result);
    return code ?? 1;
  } finally {
    await output.close();
    await rm(directory, { recursive: true, force: true });
  }
}

export async function runSitesRuntime(
  args: ReadonlyArray<string>,
  stdio: StdioOptions = 'inherit',
  onStderr?: (text: string) => void,
): Promise<SitesRuntimeResult> {
  const runtime = await sitesRuntimePath();
  const child = spawn(process.execPath, [runtime, ...args], {
    stdio,
    detached: process.platform !== 'win32',
  });
  const stderrClosed = child.stderr && onStderr
    ? new Promise<void>((done) => child.stderr!.setEncoding('utf8').on('data', onStderr).once('close', done))
    : undefined;
  let interrupted = false;
  const stop = (signal: NodeJS.Signals) => {
    if (interrupted) return;
    interrupted = true;
    if (!child.pid) return;
    if (process.platform === 'win32') {
      const cleanup = spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      cleanup.once('error', () => child.kill(signal));
      return;
    }
    try {
      process.kill(-child.pid, signal);
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ESRCH')) throw error;
    }
  };
  const onInterrupt = () => stop('SIGINT');
  const onTerminate = () => stop('SIGTERM');
  process.on('SIGINT', onInterrupt);
  process.on('SIGTERM', onTerminate);
  process.on('SIGHUP', onTerminate);
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', resolve);
    });
    return { code, interrupted };
  } finally {
    process.removeListener('SIGINT', onInterrupt);
    process.removeListener('SIGTERM', onTerminate);
    process.removeListener('SIGHUP', onTerminate);
    if (child.pid && !interrupted && process.platform !== 'win32') {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ESRCH')) throw error;
      }
    }
    // A descendant that outlives the renderer can keep stderr open forever.
    if (stderrClosed) {
      await Promise.race([stderrClosed, sleep(SITES_STDERR_GRACE_MS, undefined, { ref: false })]);
      child.stderr?.destroy();
    }
  }
}
