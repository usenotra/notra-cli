import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chmod, lstat, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

const KEY = 'NOTRA_GEO_TOKEN';
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
const posixOnly = process.platform === 'win32' || isRoot ? test.skip : test;

const REALISTIC_ENV = [
  '# App settings',
  ...Array.from({ length: 22 }, (_, index) => `SETTING_${index}=value_${index}`),
  '',
  'export DATABASE_URL="postgres://user:pass@localhost:5432/app?sslmode=disable"',
  "GREETING='hello # not a comment'",
  'PRIVATE_KEY="-----BEGIN PRIVATE KEY-----',
  'MIIBVQIBADANBgkqhkiG9w0BAQEFAASC',
  '-----END PRIVATE KEY-----"',
  '  INDENTED = spaced',
  'EMPTY=',
  'UNICODE=grüße',
].join('\r\n');

describe('geo traffic token --save-env end to end', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let failNext = false;
  let issued = 0;
  const requests: string[] = [];
  const root = join(import.meta.dir, '../..');

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-env-file-'));
    const build = await readCliProcess(Bun.spawn(['bun', 'run', 'build'], { cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' }));
    expect(build.code, build.stderr).toBe(0);
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      fetch(request) {
        const { pathname, searchParams } = new URL(request.url);
        requests.push(`${request.method} ${pathname}?${searchParams}`);
        if (failNext) return Response.json({ error: 'Traffic ingest is not configured' }, { status: 503 });
        if (request.method === 'POST' && (pathname === '/v1/geo/ingest/token' || pathname === '/v1/geo/ingest/rotate-token')) {
          issued++;
          const project = searchParams.get('projectId') ?? 'org';
          return Response.json({
            token: `org_1.${project}.g${issued}.0123456789abcdef`,
            ingestUrl: 'https://ingest.example/api/geo/ingest',
            snippets: { next: `process.env.${KEY}` },
          });
        }
        return Response.json({ error: 'Unexpected request' }, { status: 404 });
      },
    });
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  async function scratch(name: string) {
    const parent = join(directory, name);
    await mkdir(parent);
    return parent;
  }

  function run(args: string[]) {
    const child = Bun.spawn(['node', 'dist/run.js', 'geo', 'traffic', ...args, '--base-url', server.url.href], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    return readCliProcess(child);
  }

  function tokenLine(contents: string) {
    return contents.match(new RegExp(`^(?:export )?${KEY}=([^\\r\\n]*)`, 'm'))?.[1];
  }

  test.each([
    ['without our key', REALISTIC_ENV, false],
    ['with our key in the middle', REALISTIC_ENV.replace('EMPTY=', `export ${KEY}="old-token"\r\nEMPTY=`), true],
  ])('a realistic CRLF file %s keeps every other byte', async (_, before, hasKey) => {
    const file = join(await scratch(`realistic-${hasKey}`), '.env.local');
    await writeFile(file, before);
    const result = await run(['token', '--project', 'project_1', '--save-env', file, '--json']);
    expect(result.code, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({ envFile: file, envName: KEY, readableByOthers: expect.any(Boolean) });
    expect(result.stdout + result.stderr).not.toContain('0123456789abcdef');
    const after = await readFile(file, 'utf8');
    const token = tokenLine(after);
    expect(token).toStartWith('org_1.project_1.');
    if (hasKey) {
      expect(after).toBe(before.replace(`export ${KEY}="old-token"`, `export ${KEY}=${token}`));
    } else {
      expect(after).toBe(`${before}\r\n${KEY}=${token}\r\n`);
    }
  });

  test.each([
    ['a missing file', undefined, ''],
    ['an empty file', '', ''],
    ['a file without a trailing newline', 'A=1', 'A=1\n'],
  ])('%s gets just our line', async (_, before, prefix) => {
    const file = join(await scratch(`small-${prefix.length}-${before === undefined}`), '.env');
    if (before !== undefined) await writeFile(file, before);
    const result = await run(['token', '--save-env', file]);
    expect(result.code, result.stderr).toBe(0);
    const after = await readFile(file, 'utf8');
    expect(after).toBe(`${prefix}${KEY}=${tokenLine(after)}\n`);
  });

  posixOnly('a symlinked file is updated through the link', async () => {
    const parent = await scratch('symlink');
    await writeFile(join(parent, 'shared.env'), 'A=1\n');
    await symlink('shared.env', join(parent, '.env'));
    const result = await run(['token', '--save-env', join(parent, '.env')]);
    expect(result.code, result.stderr).toBe(0);
    expect((await lstat(join(parent, '.env'))).isSymbolicLink()).toBe(true);
    const shared = await readFile(join(parent, 'shared.env'), 'utf8');
    expect(shared).toBe(`A=1\n${KEY}=${tokenLine(shared)}\n`);
  });

  posixOnly('a read-only file or directory fails before any token is issued', async () => {
    const parent = await scratch('read-only');
    const file = join(parent, '.env');
    await writeFile(file, 'KEEP=1\n');
    await chmod(file, 0o400);
    const before = requests.length;
    const fileResult = await run(['rotate-token', '--yes', '--save-env', file]);
    expect(fileResult.code).not.toBe(0);
    expect(fileResult.stdout + fileResult.stderr).toContain('read-only');
    await chmod(file, 0o600);
    await chmod(parent, 0o500);
    try {
      const directoryResult = await run(['rotate-token', '--yes', '--save-env', file]);
      expect(directoryResult.code).not.toBe(0);
      expect(directoryResult.stdout + directoryResult.stderr).toContain('not writable');
    } finally {
      await chmod(parent, 0o700);
    }
    expect(requests.length).toBe(before);
    expect(await readFile(file, 'utf8')).toBe('KEEP=1\n');
  });

  test('an API failure leaves the file untouched', async () => {
    const file = join(await scratch('api-failure'), '.env');
    await writeFile(file, 'KEEP=1\n');
    failNext = true;
    try {
      const result = await run(['token', '--save-env', file]);
      expect(result.code).not.toBe(0);
    } finally {
      failNext = false;
    }
    expect(await readFile(file, 'utf8')).toBe('KEEP=1\n');
    expect(await readdir(join(directory, 'api-failure'))).toEqual(['.env']);
  });

  test('a bad env file stops rotate-token before anything is revoked', async () => {
    const file = join(await scratch('rotate-refused'), '.env');
    await writeFile(file, '\xff\xfeA\x00');
    const before = requests.length;
    const result = await run(['rotate-token', '--yes', '--save-env', file]);
    expect(result.code).not.toBe(0);
    expect(requests.length).toBe(before);
  });

  test('rotate-token replaces the saved token in place', async () => {
    const file = join(await scratch('rotate'), '.env');
    await writeFile(file, 'A=1\n');
    expect((await run(['token', '--save-env', file])).code).toBe(0);
    const first = tokenLine(await readFile(file, 'utf8'));
    const result = await run(['rotate-token', '--yes', '--project', 'project_2', '--save-env', file]);
    expect(result.code, result.stderr).toBe(0);
    const after = await readFile(file, 'utf8');
    expect(tokenLine(after)).not.toBe(first);
    expect(after).toBe(`A=1\n${KEY}=${tokenLine(after)}\n`);
    expect(requests.at(-1)).toBe('POST /v1/geo/ingest/rotate-token?projectId=project_2');
  });

  test('two runs at the same time keep the file whole', async () => {
    const parent = await scratch('parallel');
    const file = join(parent, '.env');
    const before = Array.from({ length: 25 }, (_, index) => `K${index}=${index}`).join('\n') + '\n';
    await writeFile(file, before);
    const results = await Promise.all([run(['token', '--save-env', file]), run(['token', '--save-env', file])]);
    for (const result of results) expect(result.code, result.stderr).toBe(0);
    const after = await readFile(file, 'utf8');
    expect(after).toBe(`${before}${KEY}=${tokenLine(after)}\n`);
    expect((await readdir(parent)).sort()).toEqual(['.env']);
  });

  test('--save-env cannot be combined with --show-token', async () => {
    const result = await run(['token', '--show-token', '--save-env', join(directory, 'x.env')]);
    expect(result.code).toBe(2);
    expect(result.stdout + result.stderr).not.toContain('0123456789abcdef');
  });
});
