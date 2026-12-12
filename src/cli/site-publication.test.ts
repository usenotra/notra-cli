import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

const organization = { id: 'org_1', slug: 'acme', name: 'Acme', logo: null };
const pullRequest = {
  operation: 'created', branchName: 'notra/blog-launch', path: 'blog/launch.md',
  pullRequestNumber: 42, pullRequestUrl: 'https://github.com/acme/blog/pull/42', autoMerge: false,
};
const queued = {
  organization, jobId: 'job_1', status: 'queued', error: null, operation: null, branchName: null, path: null,
  pullRequestNumber: null, pullRequestUrl: null, autoMerge: false,
};

let server: ReturnType<typeof Bun.serve>;
let home: string;
let requests: string[] = [];
let tokens: Array<string | null> = [];
let reads = 0;

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'notra-publication-'));
  server = Bun.serve({
    port: 0,
    fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === '/oauth2/token') {
        return Response.json({ access_token: 'refreshed-access', refresh_token: 'refreshed-refresh', expires_in: 3600 });
      }
      requests.push(`${request.method} ${pathname}`);
      tokens.push(request.headers.get('authorization'));
      const site = pathname.split('/')[3];
      if (request.method === 'POST') {
        // Before usenotra/notra#3755 the call answered 200 with the pull request.
        if (site === 'site_sync') return Response.json({ organization, ...pullRequest });
        if (site === 'site_sync_null') return Response.json({ organization, jobId: null, status: null, error: null, ...pullRequest });
        return Response.json(queued, { status: 202 });
      }
      reads += 1;
      if (site === 'site_failed') return Response.json({ ...queued, status: 'failed', error: 'Branch protection rejected the push' });
      if (site === 'site_never') return Response.json({ ...queued, jobId: null, status: null });
      // Running on the first read, done with its pull request on the second.
      if (reads < 2) return Response.json({ ...queued, status: 'running' });
      return Response.json({ ...queued, status: 'succeeded', ...pullRequest });
    },
  });
});

afterAll(async () => {
  server?.stop(true);
  await rm(home, { recursive: true, force: true });
});

async function run(args: string[], { oauth = false } = {}) {
  requests = [];
  tokens = [];
  reads = 0;
  const child = Bun.spawn([process.execPath, 'src/run.ts', ...args, '--base-url', server.url.href, '--json'], {
    stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
    env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home, NOTRA_API_KEY: oauth ? undefined : 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
  });
  child.stdin.end();
  const result = await readCliProcess(child);
  return { ...result, json: JSON.parse(result.stdout) as Record<string, unknown> };
}

test('publish-post waits for the queued job and prints its pull request', async () => {
  const result = await run(['sites', 'publish-post', 'site_async', '--post-id', 'post_1', '--poll-interval', '1']);
  expect(result.code, result.stderr).toBe(0);
  expect(result.json).toMatchObject({ jobId: 'job_1', status: 'succeeded', pullRequestNumber: 42 });
  expect(requests).toEqual([
    'POST /v1/sites/site_async/publications',
    'GET /v1/sites/site_async/publications/post_1',
    'GET /v1/sites/site_async/publications/post_1',
  ]);
});

test('publish-post --no-wait prints the queued job with null pull request fields', async () => {
  const result = await run(['sites', 'publish-post', 'site_async', '--post-id', 'post_1', '--no-wait']);
  expect(result.code, result.stderr).toBe(0);
  expect(result.json).toEqual(queued);
  expect(requests).toEqual(['POST /v1/sites/site_async/publications']);
});

test('publish-post still accepts the synchronous 200 with the pull request', async () => {
  const result = await run(['sites', 'publish-post', 'site_sync', '--post-id', 'post_1']);
  expect(result.code, result.stderr).toBe(0);
  expect(result.json).toEqual({ organization, ...pullRequest });
  expect(requests).toEqual(['POST /v1/sites/site_sync/publications']);
});

test('a synchronous 200 that sends null job fields is done, not failed', async () => {
  const result = await run(['sites', 'publish-post', 'site_sync_null', '--post-id', 'post_1']);
  expect(result.code, result.stderr).toBe(0);
  expect(requests).toEqual(['POST /v1/sites/site_sync_null/publications']);
});

test('publish-post refreshes an OAuth token that expires while it waits', async () => {
  const { path } = (await run(['config', 'path'])).json as { path: string };
  await writeFile(path, JSON.stringify({
    accessToken: 'startup-access', refreshToken: 'startup-refresh',
    // Fresh at startup, inside the one-minute refresh leeway a second later.
    accessTokenExpiresAt: Date.now() + 60_500,
    authClientId: 'client_test', authIssuer: server.url.origin,
  }));
  try {
    const result = await run(['sites', 'publish-post', 'site_async', '--post-id', 'post_1', '--poll-interval', '1'], { oauth: true });
    expect(result.code, result.stderr).toBe(0);
    expect(tokens).toEqual(['Bearer startup-access', 'Bearer startup-access', 'Bearer refreshed-access']);
  } finally {
    await rm(path, { force: true });
  }
});

test('publish-post exits non-zero when the job fails, and prints why', async () => {
  const result = await run(['sites', 'publish-post', 'site_failed', '--post-id', 'post_1']);
  expect(result.code).toBe(1);
  expect(result.json).toMatchObject({ status: 'failed', error: 'Branch protection rejected the push', pullRequestNumber: null });
});

test('publication-status reads the job, and --watch waits until it is done', async () => {
  const once = await run(['sites', 'publication-status', 'site_async', 'post_1']);
  expect(once.code, once.stderr).toBe(0);
  expect(once.json).toMatchObject({ status: 'running', pullRequestNumber: null });

  const watched = await run(['sites', 'publication-status', 'site_async', 'post_1', '--watch', '--poll-interval', '1']);
  expect(watched.code, watched.stderr).toBe(0);
  expect(watched.json).toMatchObject({ status: 'succeeded', pullRequestUrl: pullRequest.pullRequestUrl });
  expect(requests).toHaveLength(2);

  const never = await run(['sites', 'publication-status', 'site_never', 'post_1', '--watch']);
  expect(never.code).toBe(1);
  expect(never.json).toMatchObject({ jobId: null, status: null });
});
