import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { cp, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import packageJson from '../../package.json' with { type: 'json' };
import { Errors } from '../cli/core';
import {
  NOTRA_SITES_CACHE_DIR_ENV_VAR,
  NOTRA_SITES_RUNTIME_ENV_VAR,
  SITES_PROBE_PACKAGE,
  SITES_READY_FILE,
} from '../constants/sites';
import type { SitesRuntimeResult } from '../types/sites';

// The folder of the installed notra package (or of this repo in development).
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

function hasToolchain(sitesDir: string): boolean {
  try {
    createRequire(join(sitesDir, 'package.json')).resolve(SITES_PROBE_PACKAGE);
    return true;
  } catch {
    return false;
  }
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

// The renderer imports a few packages the CLI already depends on (zod, for
// one), so the toolchain gets the CLI's dependencies plus the Sites ones.
export function sitesDependencies(manifest: { added?: Record<string, string> }): Record<string, string> {
  return { ...packageJson.dependencies, ...manifest.added };
}

// Keyed by the renderer's files and dependencies, so a new renderer gets a
// fresh toolchain and an unchanged one is reused across notra releases.
async function toolchainKey(sitesDir: string, dependencies: Record<string, string>): Promise<string> {
  const hash = createHash('sha256').update(JSON.stringify(dependencies));
  const files = (await readdir(sitesDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
  for (const file of files) hash.update(relative(sitesDir, file)).update('\0').update(await readFile(file));
  return hash.digest('hex').slice(0, 16);
}

function runInstaller(cwd: string): Promise<void> {
  // Bun installs with the Bun that started the CLI; Node uses the npm next to
  // it. Installer output goes to stderr so --json output stays parseable.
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

// Copies the shipped renderer into the cache and installs its dependencies
// there, once per renderer version. API commands never pay for this.
async function installToolchain(sitesDir: string): Promise<string> {
  const manifest = JSON.parse(await readFile(join(sitesDir, 'manifest.json'), 'utf8')) as { added?: Record<string, string> };
  const dependencies = sitesDependencies(manifest);
  const target = join(sitesCacheRoot(), await toolchainKey(sitesDir, dependencies));
  if (existsSync(join(target, SITES_READY_FILE))) return target;

  process.stderr.write(`Installing the Notra Sites toolchain into ${target} (first run only)...\n`);
  const staging = `${target}.tmp-${randomBytes(4).toString('hex')}`;
  try {
    await cp(sitesDir, staging, { recursive: true });
    await writeFile(join(staging, 'package.json'), `${JSON.stringify({
      name: 'notra-sites-toolchain',
      private: true,
      type: 'module',
      dependencies,
    }, null, 2)}\n`);
    await runInstaller(staging);
    await writeFile(join(staging, SITES_READY_FILE), `${new Date().toISOString()}\n`);
    if (existsSync(target)) await rm(target, { recursive: true, force: true });
    try {
      await rename(staging, target);
    } catch (error) {
      // Another notra process finished the same install first.
      if (!existsSync(join(target, SITES_READY_FILE))) throw error;
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
  return target;
}

// The Sites renderer ships in the package's sites/ folder, exported from the
// Notra monorepo. Its Astro toolchain is installed on first use (see
// installToolchain) unless it already resolves next to the renderer, as it
// does in this repo. NOTRA_SITES_RUNTIME points at an unreleased build instead.
export async function sitesRuntimePath(): Promise<string> {
  const override = process.env[NOTRA_SITES_RUNTIME_ENV_VAR];
  if (override) return resolve(override);
  const sitesDir = shippedSitesDir();
  const toolchain = hasToolchain(sitesDir) ? sitesDir : await installToolchain(sitesDir);
  return join(toolchain, 'dist', 'cli.mjs');
}

export function assertSitesNode(command: string): void {
  const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
  if (!process.versions.bun && (major < 22 || (major === 22 && minor < 12))) {
    throw new Errors.CLIError(
      `notra ${command} needs Node.js 22.12 or newer, but this is Node.js ${process.versions.node}. Update Node.js or run bunx --bun notra ${command}.`,
      { exit: 1 },
    );
  }
}

export function mountArgs(mounts: ReadonlyArray<string> | undefined): string[] {
  return (mounts ?? []).flatMap((mount) => ['--mount', mount]);
}

// Runs the renderer with the Node or Bun that started the CLI, in its own
// process group so Ctrl+C or a closed terminal also stops Astro and the other
// processes it starts.
export async function runSitesRuntime(args: ReadonlyArray<string>): Promise<SitesRuntimeResult> {
  const runtime = await sitesRuntimePath();
  const child = spawn(process.execPath, [runtime, ...args], {
    stdio: 'inherit',
    detached: process.platform !== 'win32',
  });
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
  // Closing the terminal hangs up this process only; the detached renderer
  // would keep running and hold its port.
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
  }
}
