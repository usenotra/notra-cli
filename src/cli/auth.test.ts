import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { DEFAULT_OAUTH_CLIENT_ID, DEFAULT_OAUTH_ISSUER } from '../constants/auth';
import { readCliProcess } from '../utils/cli-test';

const root = join(import.meta.dir, '../..');
const agentEnvs = [
  ['Cursor', { CURSOR_AGENT: '1' }],
  ['Claude Code', { CLAUDE_CODE_CHILD_SESSION: '1' }],
  ['Codex', { CODEX_CI: '1', CODEX_THREAD_ID: 'test-thread' }],
] as const;

const cursorBridgeEnv = {
  CURSOR_AGENT: '1', SSH_CONNECTION: 'test', BROWSER: '/home/user/.cursor-server/bin/test/bin/helpers/browser.sh',
};

describe('environment-aware authentication', () => {
  let home: string;
  let server: Bun.Server<undefined>;
  let requests: string[];
  let tokenClients: (string | null)[];
  let registrationDelay: number;

  beforeEach(async () => {
    home = await mkdtemp(join(tmpdir(), 'notra-cli-auth-'));
    requests = [];
    tokenClients = [];
    registrationDelay = 0;
    server = Bun.serve({ hostname: '127.0.0.1', port: 0, async fetch(request) {
      const path = new URL(request.url).pathname;
      requests.push(path);
      if (path === '/oauth2/register') {
        if (registrationDelay) await sleep(registrationDelay);
        return Response.json({ client_id: 'test-client', token_endpoint_auth_method: 'none' });
      }
      if (path === '/oauth2/token') {
        const body = new URLSearchParams(await request.text());
        tokenClients.push(body.get('client_id'));
        if (body.get('grant_type') === 'refresh_token') {
          return Response.json({ access_token: 'refreshed-access', refresh_token: 'refreshed-refresh', expires_in: 3600 });
        }
        if (body.get('code') !== 'test-code' || !body.get('code_verifier')) {
          return Response.json({ error: 'invalid_grant' }, { status: 400 });
        }
        return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh', expires_in: 3600, organization_id: 'org_test' });
      }
      if (request.headers.get('authorization') === 'Bearer fixture-api-key') {
        return Response.json({ skills: [] });
      }
      return Response.json({ message: 'Unauthorized' }, { status: 401 });
    } });
  });

  afterEach(async () => {
    server.stop(true);
    await rm(home, { recursive: true, force: true });
  });

  function spawn(args: string[], env: Record<string, string> = {}, preload?: string) {
    const child = Bun.spawn([
      'bun', '--no-env-file', ...(preload ? ['--preload', preload] : []), 'src/run.ts', ...args,
    ], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: {
        HOME: home, XDG_CONFIG_HOME: home, PATH: process.env.PATH,
        NOTRA_OAUTH_ISSUER: server.url.origin, NOTRA_BASE_URL: server.url.origin, ...env,
      },
    });
    child.stdin.end();
    return child;
  }

  async function run(args: string[], env?: Record<string, string>, preload?: string) {
    return readCliProcess(spawn(args, env, preload));
  }

  async function preload(source: string) {
    const path = join(home, 'preload.js');
    await writeFile(path, source);
    return path;
  }

  async function withLogin(
    child: ReturnType<typeof spawn>,
    check: (line: string, remaining: () => Promise<string>) => Promise<void>,
  ) {
    const reader = child.stdout.getReader();
    const decoder = new TextDecoder();
    try {
      let output = '';
      while (!output.includes('\n')) {
        const chunk = await reader.read();
        if (chunk.done) throw new Error(`Missing auth output: ${output}`);
        output += decoder.decode(chunk.value, { stream: true });
      }
      const newline = output.indexOf('\n');
      await check(output.slice(0, newline), async () => {
        let remaining = output.slice(newline + 1);
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          remaining += decoder.decode(chunk.value, { stream: true });
        }
        return remaining + decoder.decode();
      });
    } finally {
      if (child.exitCode === null) child.kill();
      await child.exited;
      reader.releaseLock();
    }
  }

  function oauthCallback(authorizationUrl: string) {
    const auth = new URL(authorizationUrl);
    const callback = new URL(auth.searchParams.get('redirect_uri')!);
    expect(callback.hostname).toBe('127.0.0.1');
    callback.searchParams.set('state', auth.searchParams.get('state')!);
    return callback;
  }

  async function checkAgentLogin(env: Record<string, string>) {
    const child = spawn(['auth', 'login'], env);
    await withLogin(child, async (line, remaining) => {
      const pending = JSON.parse(line);
      expect(pending).toMatchObject({ status: 'pending', flow: 'authorization_code', expiresIn: 90 });
      expect(pending.guidance.join('\n')).toContain('keep this command running and give the user the auth URL');
      expect(pending.guidance.join('\n')).toContain('Have the user create a Notra API key');
      expect(pending.guidance.join('\n')).toContain('Never paste an API key into chat');
      expect(pending.guidance.join('\n')).toContain('NOTRA_API_KEY');
      expect(child.exitCode).toBeNull();
      const callback = oauthCallback(pending.authorizationUrl);
      callback.searchParams.set('code', 'test-code');
      expect((await fetch(callback)).status).toBe(200);
      expect(JSON.parse(await remaining())).toEqual({ status: 'ready', organizationId: 'org_test' });
      expect(await child.exited).toBe(0);
      expect(requests).toEqual(['/oauth2/register', '/oauth2/token']);
    });
  }

  test.each(agentEnvs)('%s hands off an auth URL and completes when the user approves', async (_name, env) => {
    await checkAgentLogin(env);
  });

  test.skipIf(process.platform === 'win32')('Cursor Remote-SSH hands off an auth URL with a known browser bridge', async () => {
    await checkAgentLogin(cursorBridgeEnv);
  });

  test.each([
    ['non-interactive', { DISPLAY: ':1' }, 'without an interactive terminal', 'from an interactive terminal'],
    ['SSH', { SSH_CONNECTION: 'test', CURSOR_AGENT: '1' }, 'over SSH', '127.0.0.1 on the remote host'],
    ['Claude cloud', { CLAUDE_CODE_REMOTE: 'true', CLAUDE_CODE_CHILD_SESSION: '1' }, 'in this cloud sandbox', 'as a sandbox secret'],
    ['Cursor cloud', { CURSOR_BACKGROUND_AGENT: 'true', CURSOR_AGENT: '1' }, 'in this cloud sandbox', 'as a sandbox secret'],
    ['Codex cloud', { CODEX_CLOUD: '1', CODEX_CI: '1', CODEX_THREAD_ID: 'test-thread' }, 'in this cloud sandbox', 'as a sandbox secret'],
    ['explicit cloud sandbox', { NOTRA_CLOUD_SANDBOX: '1', AI_AGENT: 'fixture' }, 'in this cloud sandbox', 'as a sandbox secret'],
    ['CI', { CI: 'true', SSH_TTY: 'test', CURSOR_AGENT: '1', CLAUDE_CODE_REMOTE: 'true' }, 'disabled in CI', 'your CI secrets'],
  ] as const)('%s exits without starting browser sign-in and gives next steps', async (_name, env, reason, hint) => {
    const login = await run(['auth', 'login', '--no-browser'], env);
    expect(login.code).toBe(3);
    const { error, guidance } = JSON.parse(login.stdout);
    expect(error).toContain(reason);
    expect(guidance).toContain(hint);
    expect(login.stdout).not.toContain('authorizationUrl');
    expect(guidance).toContain('NOTRA_API_KEY');
    if ('SSH_CONNECTION' in env) expect(guidance.indexOf('NOTRA_API_KEY')).toBeLessThan(guidance.indexOf(hint));
    expect(login.stderr).toBe('');
    const command = await run(['whoami'], env);
    expect(command.code).toBe(3);
    const missing = JSON.parse(command.stdout);
    expect(missing.error).toBe('Not signed in.');
    expect(missing.guidance).toBe(guidance);
    if (!('SSH_CONNECTION' in env)) expect(`${error}\n${guidance}`).not.toContain('notra auth login');
    expect(requests).toEqual([]);
  });

  test('an unattended agent times out, closes the callback, and stays signed out', async () => {
    const hook = await preload(`
      const schedule = globalThis.setTimeout;
      globalThis.setTimeout = (callback, delay, ...args) => schedule(callback, delay === 90_000 ? 100 : delay, ...args);
    `);
    const env = { CURSOR_AGENT: '1' };
    const result = await run(['auth', 'login'], env, hook);
    expect(result.code).toBe(3);
    const [pending, failure] = result.stdout.trim().split('\n').map(line => JSON.parse(line));
    expect(pending).toMatchObject({ status: 'pending', expiresIn: 90 });
    expect(failure.error).toContain('No new session was saved');
    expect(failure.detail).toBe('authorization_timeout');
    expect(failure.guidance).toContain('When the user can approve it');
    expect(failure.guidance).toContain('NOTRA_API_KEY');
    const callback = new URL(pending.authorizationUrl).searchParams.get('redirect_uri')!;
    await expect(fetch(callback)).rejects.toThrow();
    const whoami = await run(['whoami'], env);
    expect(JSON.parse(whoami.stdout).error).toBe('Not signed in.');
    expect(requests).toEqual(['/oauth2/register']);
  });

  async function defaultIssuer(config: Record<string, unknown>) {
    const hook = await preload(`
      const send = globalThis.fetch;
      globalThis.fetch = (url, init) => send(String(url).replace('${DEFAULT_OAUTH_ISSUER}', '${server.url.origin}'), init);
    `);
    const env = { CURSOR_AGENT: '1', NOTRA_OAUTH_ISSUER: DEFAULT_OAUTH_ISSUER };
    const { path } = JSON.parse((await run(['config', 'path'], env)).stdout);
    await writeFile(path, JSON.stringify(config));
    return { env, hook, saved: async () => JSON.parse(await readFile(path, 'utf8')) };
  }

  test.each([
    ['the Notra application instead of a saved registration', {}, DEFAULT_OAUTH_CLIENT_ID],
    ['the client ID override', { NOTRA_WORKOS_CLIENT_ID: 'override-client' }, 'override-client'],
  ])('the default issuer signs in with %s', async (_name, override, clientId) => {
    const { env, hook, saved } = await defaultIssuer({
      oauthIssuer: DEFAULT_OAUTH_ISSUER, oauthClientId: 'registered-client', oauthRedirectUri: 'http://127.0.0.1:0/callback',
    });
    const child = spawn(['auth', 'login'], { ...env, ...override }, hook);
    await withLogin(child, async (line, remaining) => {
      const { authorizationUrl } = JSON.parse(line);
      expect(new URL(authorizationUrl).searchParams.get('client_id')).toBe(clientId);
      const callback = oauthCallback(authorizationUrl);
      callback.searchParams.set('code', 'test-code');
      expect((await fetch(callback)).status).toBe(200);
      expect(JSON.parse(await remaining()).status).toBe('ready');
      expect(await child.exited).toBe(0);
    });
    expect(requests).toEqual(['/oauth2/token']);
    expect(tokenClients).toEqual([clientId]);
    expect(await saved()).toMatchObject({ authClientId: clientId, authIssuer: DEFAULT_OAUTH_ISSUER });
  });

  test('an existing session refreshes with the client it signed in with', async () => {
    const { env, hook, saved } = await defaultIssuer({
      accessToken: 'old-access', refreshToken: 'old-refresh', accessTokenExpiresAt: 0,
      authClientId: 'registered-client', authIssuer: DEFAULT_OAUTH_ISSUER,
    });
    await run(['skills', 'list'], env, hook);
    expect(requests).toEqual(['/oauth2/token', '/v1/skills']);
    expect(tokenClients).toEqual(['registered-client']);
    expect(await saved()).toMatchObject({ refreshToken: 'refreshed-refresh', authClientId: 'registered-client' });
  });

  test.todo('the default client ID is a real WorkOS client ID', () => {
    expect(DEFAULT_OAUTH_CLIENT_ID).toMatch(/^client_[0-9A-Z]{26}$/);
  });

  test('slow client registration does not consume the approval window', async () => {
    registrationDelay = 500;
    const hook = await preload(`
      const schedule = globalThis.setTimeout;
      globalThis.setTimeout = (callback, delay, ...args) => schedule(callback, delay === 90_000 ? 250 : delay, ...args);
    `);
    const child = spawn(['auth', 'login'], { CURSOR_AGENT: '1' }, hook);
    await withLogin(child, async (line, remaining) => {
      const pending = JSON.parse(line);
      expect(pending.expiresIn).toBe(90);
      const callback = oauthCallback(pending.authorizationUrl);
      callback.searchParams.set('code', 'test-code');
      expect((await fetch(callback)).status).toBe(200);
      expect(JSON.parse(await remaining()).status).toBe('ready');
      expect(await child.exited).toBe(0);
    });
  });

  test.skipIf(process.platform === 'win32')('a terminal uses its configured browser bridge', async () => {
    const hook = await preload('process.stdout.isTTY = true;');
    const browser = join(home, 'editor install', '.vscode-server', 'bin', 'test', 'bin', 'helpers', 'browser.sh');
    const log = join(home, 'opened');
    await mkdir(dirname(browser), { recursive: true });
    await writeFile(browser, '#!/bin/sh\nprintf "%s\\n" "$@" > "$BROWSER_LOG.tmp" && mv "$BROWSER_LOG.tmp" "$BROWSER_LOG"\n', { mode: 0o700 });
    const child = spawn(['auth', 'login'], {
      SSH_TTY: 'test', BROWSER: String.raw`"${browser}" --private-window 'Work Profile' escaped\ space '$HOME'`, BROWSER_LOG: log,
    }, hook);
    await withLogin(child, async (line) => {
      expect(line).toStartWith('Auth URL: ');
      const url = line.slice('Auth URL: '.length);
      const file = Bun.file(log);
      for (let attempt = 0; attempt < 30 && !await file.exists(); attempt++) await sleep(20);
      expect((await readFile(log, 'utf8')).trimEnd().split('\n')).toEqual([
        '--private-window', 'Work Profile', 'escaped space', '$HOME', url,
      ]);
      const callback = oauthCallback(url);
      callback.searchParams.set('code', 'test-code');
      expect((await fetch(callback)).status).toBe(200);
      expect(await child.exited).toBe(0);
    });
  });

  test('an interactive SSH shell with an ordinary browser does not start OAuth', async () => {
    const hook = await preload('process.stdout.isTTY = true;');
    const result = await run(['auth', 'login'], { SSH_TTY: 'test', DISPLAY: ':1', BROWSER: 'lynx' }, hook);
    expect(result.code).toBe(3);
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain('NOTRA_API_KEY');
    expect(result.stderr).toContain('127.0.0.1 on the remote host');
    expect(requests).toEqual([]);
  });

  test.each([
    ['local', { DISPLAY: ':1' }],
    ['SSH', { SSH_TTY: 'test' }],
  ] as const)('a %s terminal shows the URL in manual browser mode', async (kind, env) => {
    const hook = await preload(`
      process.stdout.isTTY = true;
      const schedule = globalThis.setTimeout;
      globalThis.setTimeout = (callback, delay, ...args) => schedule(callback, delay === 600_000 ? 200 : delay, ...args);
    `);
    const child = spawn(['auth', 'login', '--no-browser'], env, hook);
    if (kind === 'SSH') {
      await withLogin(child, async (line, remaining) => {
        expect(line).toContain('NOTRA_API_KEY');
        const output = await remaining();
        expect(output).toContain('Auth URL: ');
        expect(output).toContain('127.0.0.1 on the remote host');
      });
      return;
    }
    await withLogin(child, async (line) => {
      expect(line).toStartWith('Auth URL: ');
      const callback = oauthCallback(line.slice('Auth URL: '.length));
      callback.searchParams.set('error', 'access_denied');
      expect((await fetch(callback)).status).toBe(400);
      expect(await child.exited).toBe(3);
      expect(await new Response(child.stderr).text()).toContain('Login was not authorized');
      expect(requests).toEqual(['/oauth2/register']);
    });
  });

  test('CI uses the API key as-is and guides rejected and expired credentials without browser sign-in', async () => {
    const env = { CI: 'true' };
    expect((await run(['skills', 'list'], { ...env, NOTRA_API_KEY: 'fixture-api-key' })).code).toBe(0);
    const rejected = await run(['skills', 'list'], { ...env, NOTRA_API_KEY: 'fixture-rejected-key' });
    expect(rejected.code).toBe(3);
    expect(JSON.parse(rejected.stdout).detail).toContain('HTTP 401');
    const { path } = JSON.parse((await run(['config', 'path'], env)).stdout);
    await writeFile(path, JSON.stringify({ accessToken: 'expired', refreshToken: 'expired' }));
    const expired = await run(['skills', 'list'], env);
    expect(expired.code).toBe(3);
    expect(JSON.parse(expired.stdout).error).toBe('Your session has expired.');
    for (const result of [rejected, expired]) {
      expect(JSON.parse(result.stdout).guidance).toContain('NOTRA_API_KEY');
      expect(result.stdout).not.toContain('notra auth login');
      expect(result.stdout).not.toContain('fixture-rejected-key');
    }
    expect(requests).toEqual(['/v1/skills', '/v1/skills']);
  });

  test('rejected API key overrides do not send an agent into browser sign-in', async () => {
    const env = { CURSOR_AGENT: '1', NOTRA_API_KEY: 'fixture-rejected-key' };
    const credential = await run(['skills', 'list'], env);
    expect(credential.code).toBe(3);
    expect(JSON.parse(credential.stdout)).toMatchObject({
      detail: 'HTTP 401', guidance: expect.stringContaining('takes precedence over a saved sign-in'),
    });
    const flag = await run(['skills', 'list', '--api-key', 'fixture-flag-key'], env);
    expect(flag.code).toBe(3);
    expect(JSON.parse(flag.stdout).guidance).toContain('supplied with `--api-key`');
    const login = await run(['auth', 'login'], env);
    expect(login.code).toBe(3);
    expect(JSON.parse(login.stdout).guidance).toContain('unset `NOTRA_API_KEY`');
    for (const result of [credential, flag, login]) {
      expect(result.stdout).not.toContain('notra auth login');
      expect(result.stdout).not.toContain('fixture-rejected-key');
      expect(result.stdout).not.toContain('fixture-flag-key');
    }
    expect(requests).toEqual(['/v1/skills', '/v1/skills']);
  });

  test('a rejected OAuth session can recommend browser sign-in to an agent', async () => {
    const env = { CURSOR_AGENT: '1' };
    const { path } = JSON.parse((await run(['config', 'path'], env)).stdout);
    await writeFile(path, JSON.stringify({
      accessToken: 'fixture-access', refreshToken: 'fixture-refresh', accessTokenExpiresAt: Date.now() + 3_600_000,
      authClientId: 'test-client', authIssuer: server.url.origin,
    }));
    const result = await run(['skills', 'list'], env);
    expect(result.code).toBe(3);
    expect(JSON.parse(result.stdout)).toMatchObject({
      detail: 'HTTP 401', guidance: expect.stringContaining('notra auth login'),
    });
    expect(requests).toEqual(['/v1/skills']);
  });
});
