import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

describe('retry keys, approvals and notification toggles', () => {
  const root = join(import.meta.dir, '../..');
  const workflow = {
    name: 'Monday report', description: 'Check visibility', schedule: { frequency: 'weekly', dayOfWeek: 1 },
    nodes: [
      { id: 'start', type: 'core.trigger', title: 'Start' },
      { id: 'compare', type: 'autopilot.compare-visibility', title: 'Compare', config: { days: 7 } },
    ],
    edges: [{ source: 'start', target: 'compare' }],
  };
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let calls: Array<{ method: string; path: string; key: string | null; body: unknown }> = [];

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-new-'));
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      async fetch(request) {
        calls.push({
          method: request.method, path: new URL(request.url).pathname,
          key: request.headers.get('idempotency-key'), body: await request.json().catch(() => null),
        });
        return Response.json({ scanId: 'scan_1' });
      },
    });
  });

  afterAll(async () => {
    server.stop(true);
    await rm(directory, { recursive: true, force: true });
  });

  function run(...args: string[]) {
    calls = [];
    const child = Bun.spawn(['bun', 'src/run.ts', ...args, '--base-url', server.url.href, '--json'], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    return readCliProcess(child);
  }

  test('a retry key is sent as the Idempotency-Key header', async () => {
    for (const args of [
      ['geo', 'scans', 'start', 'project_1', '--yes'],
      ['autopilot', 'run', '--yes'],
      ['posts', 'create', '--title', 'T', '--content-type', 'blog_post', '--markdown', '# T'],
    ]) {
      const result = await run(...args, '--idempotency-key', 'retry-1');
      expect(result.code, result.stdout + result.stderr).toBe(0);
      expect(calls.map(({ key }) => key)).toEqual(['retry-1']);
    }
  });

  test('creating a workflow sends the retry key, and editing one has none', async () => {
    const file = join(directory, 'workflow.json');
    await Bun.write(file, JSON.stringify(workflow));
    const created = await run('autopilot', 'workflows', 'create', '--body-file', file, '--yes', '--idempotency-key', 'retry-1');
    expect(created.code, created.stdout + created.stderr).toBe(0);
    expect(calls.map(({ method, key }) => [method, key])).toEqual([['POST', 'retry-1']]);
    const edited = await run('autopilot', 'workflows', 'edit', 'wf', '--body-file', file, '--yes', '--idempotency-key', 'retry-1');
    expect(edited.code).toBe(2);
    expect(calls).toEqual([]);
  });

  test('a retry key with a space is refused before any request', async () => {
    const result = await run('autopilot', 'run', '--yes', '--idempotency-key', 'two words');
    expect(result.code).toBe(2);
    expect(JSON.parse(result.stdout).error).toContain('--idempotency-key');
    expect(calls).toEqual([]);
  });

  test('feedback keeps its own key in the body', async () => {
    const result = await run('feedback', 'submit', '--message', 'Hi', '--idempotency-key', 'k1');
    expect(result.code, result.stdout).toBe(0);
    expect(calls[0]).toMatchObject({ key: null, body: { message: 'Hi', idempotencyKey: 'k1' } });
  });

  test('approving asks first, and needs the version to send a pitch', async () => {
    const unconfirmed = await run('autopilot', 'approvals', 'approve', 'item_1', '--action', 'merge', '--head-sha', 'abcdef1');
    expect(unconfirmed.code).toBe(2);
    expect(JSON.parse(unconfirmed.stdout).error).toContain('--yes');
    const noCommit = await run('autopilot', 'approvals', 'approve', 'item_1', '--action', 'merge', '--yes');
    expect(noCommit.code).toBe(2);
    expect(JSON.parse(noCommit.stdout).error).toContain('--head-sha');
    const noVersion = await run('autopilot', 'approvals', 'approve', 'item_1', '--action', 'send', '--yes');
    expect(noVersion.code).toBe(2);
    expect(JSON.parse(noVersion.stdout).error).toContain('--item-version');
    const notWrite = await run('autopilot', 'approvals', 'approve', 'item_1', '--action', 'merge', '--head-sha', 'abcdef1', '--draft-only', '--yes');
    expect(notWrite.code).toBe(2);
    expect(JSON.parse(notWrite.stdout).error).toContain('--draft-only');
    expect(calls).toEqual([]);
    const sent = await run('autopilot', 'approvals', 'approve', 'item_1', '--action', 'send', '--item-version', 'v1', '--yes');
    expect(sent.code, sent.stdout).toBe(0);
    expect(calls[0]?.body).toEqual({ action: 'send', version: 'v1' });
  });

  test('notification updates need a toggle', async () => {
    const result = await run('notifications', 'update', '--expected-workspace-id', 'org_1');
    expect(result.code).toBe(2);
    expect(JSON.parse(result.stdout).error).toContain('at least one email');
    expect(calls).toEqual([]);
  });
});
