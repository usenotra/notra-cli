import { afterEach, beforeEach, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

let home: string;
let path: string;
let server: Bun.Server<undefined>;
let requests: string[];
let body: Record<string, string>;
let storedDuringRequest: string;
let response: Response;

function run(...args: string[]) {
  return readCliProcess(Bun.spawn(['bun', '--no-env-file', 'src/run.ts', ...args, '--json'], {
    cwd: join(import.meta.dir, '../..'), stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
    env: {
      HOME: home, XDG_CONFIG_HOME: home, PATH: process.env.PATH,
      NOTRA_OAUTH_ISSUER: 'http://127.0.0.1:1', NOTRA_WORKOS_CLIENT_ID: 'wrong-client',
    },
  }));
}

const saved = async () => JSON.parse(await readFile(path, 'utf8'));

beforeEach(async () => {
  home = await mkdtemp(join(tmpdir(), 'notra-cli-logout-'));
  path = JSON.parse((await run('config', 'path')).stdout).path;
  requests = [];
  response = new Response(null, { status: 200 });
  server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
    requests.push(`${request.method} ${new URL(request.url).pathname}`);
    storedDuringRequest = (await saved()).refreshToken;
    body = Object.fromEntries(await request.formData()) as Record<string, string>;
    return response;
  } });
  await writeFile(path, JSON.stringify({
    accessToken: 'expired', refreshToken: 'refresh+&', authClientId: 'bound',
    authIssuer: server.url.origin, apiKey: 'legacy-key', selectedOrganizationId: 'keep',
  }));
});

afterEach(async () => {
  server.stop(true);
  await rm(home, { recursive: true, force: true });
});

test('logout revokes the saved chain before clearing credentials and never refreshes', async () => {
  const result = await run('auth', 'logout');
  expect(result.code).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual({ status: 'cleared', revocation: 'revoked' });
  expect(storedDuringRequest).toBe('refresh+&');
  expect(body).toEqual({ client_id: 'bound', token: 'refresh+&', token_type_hint: 'refresh_token' });
  expect(await saved()).toEqual({ selectedOrganizationId: 'keep' });
  expect(JSON.parse((await run('auth', 'logout')).stdout).status).toBe('no-op');
  expect(requests).toEqual(['POST /oauth2/revoke']);
});

test.each([400, 307])('logout reports server failure %i without leaking tokens or following redirects', async status => {
  response = new Response('refresh+&', { status, headers: { location: '/other' } });
  const result = await run('auth', 'logout');
  expect(result.code).not.toBe(0);
  expect(JSON.parse(result.stdout).error).toContain('could not confirm logout on the server');
  expect(result.stdout + result.stderr).not.toContain('refresh+&');
  expect(requests).toEqual(['POST /oauth2/revoke']);
  expect(await saved()).toEqual({ selectedOrganizationId: 'keep' });
});

test('legacy sessions never send tokens to a fallback issuer', async () => {
  await writeFile(path, JSON.stringify({ accessToken: 'access', refreshToken: 'refresh' }));
  expect((await run('auth', 'logout')).code).not.toBe(0);
  expect(await saved()).toEqual({});
  expect(requests).toEqual([]);
});

test('an API key alone is only removed locally', async () => {
  await writeFile(path, JSON.stringify({ apiKey: 'legacy-key' }));
  const result = await run('auth', 'logout');
  expect(JSON.parse(result.stdout).revocation).toBe('local-only');
  expect(await saved()).toEqual({});
  expect(requests).toEqual([]);
});
