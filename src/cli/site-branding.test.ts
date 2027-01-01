import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCliProcess } from '../utils/cli-test';

let server: ReturnType<typeof Bun.serve>;
let home: string;
let requests: Array<{ route: string; body: unknown }> = [];

beforeAll(async () => {
  home = await mkdtemp(join(tmpdir(), 'notra-branding-'));
  server = Bun.serve({
    hostname: '127.0.0.1',
    port: 0,
    async fetch(request) {
      let body: unknown;
      if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
        const file = (await request.formData()).get('file') as File;
        body = { name: file.name, text: await file.text() };
      } else {
        const text = await request.text();
        body = text ? JSON.parse(text) : undefined;
      }
      requests.push({ route: `${request.method} ${new URL(request.url).pathname}`, body });
      return Response.json({ ok: true });
    },
  });
});

afterAll(async () => {
  server?.stop(true);
  await rm(home, { recursive: true, force: true });
});

async function run(args: string[]) {
  requests = [];
  const child = Bun.spawn([process.execPath, 'src/run.ts', ...args, '--base-url', server.url.href, '--json'], {
    stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
    env: { ...process.env, HOME: home, XDG_CONFIG_HOME: home, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
  });
  child.stdin.end();
  return readCliProcess(child);
}

test('branding update sends only the passed fields, and empty values clear', async () => {
  const result = await run([
    'sites', 'branding', 'update', 'site_1', '--revision', 'rev_1', '--logo-light', '',
    '--background-dark', '#000000', '--use-brand-identity',
  ]);
  expect(result.code, result.stderr).toBe(0);
  expect(requests).toEqual([{
    route: 'PATCH /v1/sites/site_1/branding',
    body: { revision: 'rev_1', logoLight: '', backgroundDark: '#000000', useBrandIdentity: true },
  }]);
});

test('branding update without a change sends nothing', async () => {
  const result = await run(['sites', 'branding', 'update', 'site_1', '--revision', 'rev_1']);
  expect(result.code).toBe(2);
  expect(requests).toEqual([]);
});

test('upload-image sends a local Site file as base64 with its name', async () => {
  const path = join(home, 'logo.svg');
  await writeFile(path, '<svg/>');
  const result = await run(['sites', 'upload-image', 'site_1', '--kind', 'logo', '--file', path]);
  expect(result.code, result.stderr).toBe(0);
  expect(requests).toEqual([{
    route: 'POST /v1/sites/site_1/images',
    body: { kind: 'logo', fileName: 'logo.svg', base64: Buffer.from('<svg/>').toString('base64') },
  }]);
});

test('posts upload-image sends a local file as multipart with only its base name', async () => {
  const path = join(home, 'cover.png');
  await writeFile(path, 'png');
  const result = await run(['posts', 'upload-image', '--file', path]);
  expect(result.code, result.stderr).toBe(0);
  expect(requests).toEqual([{ route: 'POST /v1/posts/images', body: { name: 'cover.png', text: 'png' } }]);
});

test('uploads refuse a missing, oversized or doubled source before any request', async () => {
  const large = join(home, 'large.png');
  await writeFile(large, Buffer.alloc(3 * 1024 * 1024 + 1));
  for (const source of [
    ['--file', join(home, 'missing.png')],
    ['--file', large],
    ['--file', large, '--url', 'https://example.com/logo.png'],
    [],
  ]) {
    const result = await run(['sites', 'upload-image', 'site_1', '--kind', 'logo', ...source]);
    expect(result.code, result.stdout).toBe(2);
    expect(requests).toEqual([]);
  }
});

test('publish-design passes the revision', async () => {
  const result = await run(['sites', 'publish-design', 'site_1', '--revision', 'rev_2', '--yes']);
  expect(result.code, result.stderr).toBe(0);
  expect(requests).toEqual([{ route: 'POST /v1/sites/site_1/publish', body: { revision: 'rev_2' } }]);
});
