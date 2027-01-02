import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

const root = join(import.meta.dir, '../..');
let directory: string;
let server: ReturnType<typeof Bun.serve>;
let requests = 0;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'notra-cli-input-'));
  await writeFile(join(directory, 'broken.json'), '{"name": ');
  server = Bun.serve({
    hostname: '127.0.0.1', port: 0,
    fetch(request) {
      requests += 1;
      const { pathname } = new URL(request.url);
      if (pathname.endsWith('/geo/checks')) return new Promise<Response>(() => {});
      return Response.json({ job: { id: 'job_1', status: 'running' }, events: [] });
    },
  });
});

afterAll(async () => {
  server.stop(true);
  await rm(directory, { recursive: true, force: true });
});

function env(overrides: Record<string, string | undefined> = {}) {
  return {
    ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key',
    NOTRA_BASE_URL: server.url.href, NOTRA_ORGANIZATION_ID: undefined, ...overrides,
  };
}

function run(args: string[], overrides?: Record<string, string | undefined>) {
  const child = Bun.spawn(['bun', 'src/run.ts', ...args], {
    cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe', env: env(overrides),
  });
  child.stdin.end();
  return readCliProcess(child);
}

describe('input errors name the input and exit 2 before any request', () => {
  const cases: Array<[string, () => string[], string, Record<string, string | undefined>?]> = [
    ['a missing body file', () => ['skills', 'create', '--body-file', join(directory, 'none.json')], 'none.json: there is no such file.'],
    ['a folder as body file', () => ['skills', 'create', '--body-file', directory], 'it is a folder'],
    ['broken JSON', () => ['skills', 'create', '--body-file', join(directory, 'broken.json')], 'broken.json is not valid JSON'],
    ['empty stdin', () => ['skills', 'create', '--body-file', '-'], 'The input on stdin is not valid JSON'],
    ['a parameter without a value', () => ['api', 'call', 'listPosts', '--param', 'nope'], 'NAME=VALUE'],
    ['a base URL flag', () => ['posts', 'list', '--base-url', 'nope'], 'must be a full address'],
    ['a base URL variable', () => ['posts', 'list'], 'NOTRA_BASE_URL', { NOTRA_BASE_URL: 'nope' }],
    ['a saved base URL', () => ['config', 'set', 'base-url', 'nope'], 'base-url must be a full address'],
    ['an empty base URL in init', () => ['init', '--api-key', 'made_up_key', '--base-url='], '--base-url must be a full address'],
    ['init without a key or terminal', () => ['init'], '--api-key'],
    ['a missing site folder with --json', () => ['sites', 'validate', '--source', join(directory, 'none'), '--json'], 'none'],
    ['a missing site folder with --json=true', () => ['sites', 'validate', '--source', join(directory, 'none'), '--json=true'], 'none'],
    ['themes add outside a site with --json', () => ['themes', 'add', '--source', directory, '--json'], 'No Notra site found'],
  ];
  for (const [name, args, message, overrides] of cases) {
    test(name, async () => {
      requests = 0;
      const result = await run(args(), overrides);
      expect(result.code, result.stdout + result.stderr).toBe(2);
      expect(JSON.parse(result.stdout).error).toContain(message);
      expect(requests).toBe(0);
    });
  }
});

test('init saves the key without asking for a base URL when there is no terminal', async () => {
  const result = await run(['init', '--api-key', 'made_up_key'], { NOTRA_API_KEY: undefined });
  expect(result.code, result.stdout + result.stderr).toBe(0);
  expect(JSON.parse(result.stdout).status).toBe('configured');
});

// In Node, because that is what users run.
test('a waiting command stops on Ctrl+C in a terminal that reports no width', async () => {
  const built = await Bun.build({
    entrypoints: [resolve('src/run.ts'), resolve('src/commands/posts/status.ts')],
    root: resolve('src'), outdir: join(directory, 'cli'), target: 'node', format: 'esm', splitting: true,
  });
  expect(built.success).toBe(true);
  await writeFile(join(directory, 'package.json'), '{"type":"module"}');
  await writeFile(join(directory, 'no-width.mjs'), "Object.defineProperty(process.stderr, 'columns', { value: 0 });");
  requests = 0;
  const child = Bun.spawn(['node', '--import', join(directory, 'no-width.mjs'), join(directory, 'cli/run.js'), 'posts', 'status', 'job_1', '--watch'], {
    cwd: root, env: env({ TERM: 'xterm', CI: undefined }), terminal: { cols: 80, rows: 24, data: () => {} },
  });
  const until = Date.now() + 15_000;
  while (requests === 0 && Date.now() < until) await Bun.sleep(50);
  await Bun.sleep(500);
  expect(child.exitCode).toBeNull();
  child.terminal!.write('\u0003');
  const stopped = await Promise.race([child.exited.then(() => true), Bun.sleep(5000).then(() => false)]);
  child.kill('SIGKILL');
  expect(stopped).toBe(true);
}, 30_000);

test('Ctrl+C during an export leaves no partial file', async () => {
  const child = Bun.spawn(['bun', 'src/run.ts', 'geo', 'export', 'checks', 'project_1', '--output', join(directory, 'checks.csv')], {
    cwd: root, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe', env: env(),
  });
  const files = async () => (await readdir(directory)).filter((name) => name.startsWith('checks.csv'));
  const until = Date.now() + 15_000;
  while ((await files()).length === 0 && Date.now() < until) await Bun.sleep(50);
  child.kill('SIGINT');
  expect(await child.exited).toBe(130);
  expect(await files()).toEqual([]);
}, 30_000);
