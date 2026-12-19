import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCliProcess } from '../utils/cli-test';

describe('geo projects create', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  const bodies: unknown[] = [];
  const root = join(import.meta.dir, '../..');

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-projects-test-'));
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      async fetch(request) {
        if (request.method !== 'POST' || new URL(request.url).pathname !== '/v1/projects') {
          return Response.json({ error: 'Unexpected request' }, { status: 404 });
        }
        bodies.push(await request.json());
        return Response.json({ project: { id: 'project_1' } });
      },
    });
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function run(args: string[]) {
    bodies.length = 0;
    const child = Bun.spawn(['bun', 'src/run.ts', 'geo', 'projects', 'create', '--name', 'Acme', ...args, '--base-url', server.url.href, '--json'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    return readCliProcess(child);
  }

  test('creates an analytics-only project for a website', async () => {
    const result = await run(['--analytics-only', '--website-url', 'https://acme.com']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(bodies).toEqual([{ name: 'Acme', analyticsOnly: true, websiteUrl: 'https://acme.com' }]);
  });

  test('keeps the GEO project body without the new flags', async () => {
    const result = await run(['--brand-settings-id', 'brand_1']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(bodies).toEqual([{ name: 'Acme', brandSettingsId: 'brand_1' }]);
  });

  test('rejects --website-url without --analytics-only before any request', async () => {
    for (const args of [['--website-url', 'https://acme.com'], ['--analytics-only=false', '--website-url', 'https://acme.com']]) {
      const result = await run(args);
      expect(result.code, args.join(' ')).toBe(2);
      expect(bodies).toEqual([]);
    }
  });
  test('requires --yes before starting the first billed scan', async () => {
    const result = await run(['--start-scan']);
    expect(result.code).toBe(2);
    expect(result.stdout + result.stderr).toContain('Confirmation required');
    expect(bodies).toEqual([]);
  });

  test('starts the first scan when --start-scan is confirmed', async () => {
    const result = await run(['--start-scan', '--yes']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(bodies).toEqual([{ name: 'Acme', startScan: true }]);
  });
});
