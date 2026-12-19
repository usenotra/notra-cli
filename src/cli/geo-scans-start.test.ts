import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCliProcess } from '../utils/cli-test';
import { pollJob } from '../utils/poll';
import { setTimeout as sleep } from 'node:timers/promises';

describe('geo scans start --prompt --wait', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let finalStatus = 'completed';
  let polls = 0;
  let scanResponse: unknown;
  const requests: string[] = [];
  const bodies: string[] = [];
  const root = join(import.meta.dir, '../..');

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-scan-test-'));
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      async fetch(request) {
        const { pathname } = new URL(request.url);
        requests.push(`${request.method} ${pathname}`);
        if (request.method === 'POST') bodies.push(await request.text());
        if (request.method === 'POST' && pathname === '/v1/projects/project_1/geo/scans/prompts/prompt_1') {
          return Response.json({ scanId: 'scan_1' });
        }
        if (request.method === 'GET' && pathname === '/v1/projects/project_1/geo/scans/scan_1') {
          polls++;
          if (scanResponse !== undefined) return Response.json(scanResponse);
          return Response.json({ scan: { id: 'scan_1', status: polls === 1 ? 'running' : finalStatus } });
        }
        return Response.json({ error: 'Unexpected request' }, { status: 404 });
      },
    });
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function run(extra: string[] = [], response?: unknown) {
    polls = 0;
    scanResponse = response;
    requests.length = 0;
    bodies.length = 0;
    const child = Bun.spawn(['bun', 'src/run.ts', 'geo', 'scans', 'start', 'project_1', '--prompt', 'prompt_1', ...extra, '--wait', '--poll-interval', '1', '--yes', '--base-url', server.url.href, '--json'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    return readCliProcess(child);
  }

  test('polls the prompt rescan until it completes', async () => {
    finalStatus = 'completed';
    const result = await run();
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ scan: { id: 'scan_1', status: 'completed' } });
    expect(requests).toEqual([
      'POST /v1/projects/project_1/geo/scans/prompts/prompt_1',
      'GET /v1/projects/project_1/geo/scans/scan_1',
      'GET /v1/projects/project_1/geo/scans/scan_1',
    ]);
  });

  test('exits unsuccessfully when the prompt rescan fails', async () => {
    finalStatus = 'failed';
    const result = await run();
    expect(result.code).not.toBe(0);
    expect(JSON.parse(result.stdout).scan.status).toBe('failed');
  });

  test('rescans the prompt on only the engines passed with --engine', async () => {
    finalStatus = 'completed';
    const result = await run(['--engine', 'openai/chatgpt', '--engine', 'google/gemini']);
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(bodies.map((body) => JSON.parse(body))).toEqual([{ engines: ['openai/chatgpt', 'google/gemini'] }]);
  });

  test('sends no engine list without --engine', async () => {
    finalStatus = 'completed';
    const result = await run();
    expect(result.code, result.stdout + result.stderr).toBe(0);
    expect(bodies.map((body) => (body ? JSON.parse(body) : {}))).toEqual([{}]);
  });

  test.each([
    ['an empty value', ['--engine=']],
    ['a blank value', ['--engine', '   ']],
    ['an empty value after a valid one', ['--engine', 'openai/chatgpt', '--engine=']],
  ])('refuses %s for --engine without starting a scan', async (_, flags) => {
    const result = await run(flags);
    expect(result.code, result.stdout + result.stderr).toBe(2);
    expect(requests).toEqual([]);
  });
  test.each([
    ['a missing status', { scan: { id: 'scan_1' } }],
    ['a non-string status', { scan: { id: 'scan_1', status: 42 } }],
    ['a missing scan object', {}],
  ])('fails when polling returns %s', async (_, payload) => {
    const result = await run([], payload);
    expect(result.code).not.toBe(0);
    expect(result.stdout + result.stderr).toContain('The scan status response did not include a status.');
  });

  test('polling never sleeps or trusts a response past its deadline', async () => {
    const timeouts: number[] = [];
    const started = Date.now();
    const error = await pollJob({
      fetch: async (timeoutMs) => {
        timeouts.push(timeoutMs);
        await sleep(40);
        return { status: 'running' };
      },
      status: (snapshot) => snapshot.status,
      intervalMs: 10_000,
      timeoutMs: 150,
      spinner: false,
    }).catch((caught) => caught);
    expect(String(error)).toContain('Polling timed out');
    expect(Date.now() - started).toBeLessThan(1000);
    expect(timeouts[0]).toBeGreaterThan(0);
    expect(timeouts[0]).toBeLessThanOrEqual(150);

    const late = await pollJob({
      fetch: async () => {
        await sleep(80);
        return { status: 'completed' };
      },
      status: (snapshot) => snapshot.status,
      timeoutMs: 40,
      spinner: false,
    }).catch((caught) => caught);
    expect(String(late)).toContain('Polling timed out');
  });
});

