import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCliProcess } from '../utils/cli-test';
import { readGeoExportPage } from '../utils/geo-export';

const CSV_HEADER = 'checkId,prompt';
const PAGES = [
  [{ checkId: 'chk_1', prompt: 'best tool' }, { checkId: 'chk_2', prompt: 'line\r\nbreak, "quoted"' }],
  [{ checkId: 'chk_3', prompt: '=SUM(A1)' }],
  [{ checkId: 'chk_4', prompt: 'last' }],
];

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

describe('geo export', () => {
  let directory: string;
  let server: ReturnType<typeof Bun.serve>;
  let requests: URL[] = [];
  let rateLimitOnce = false;
  let failPage: number | undefined;
  const root = join(import.meta.dir, '../..');

  beforeAll(async () => {
    directory = await mkdtemp(join(tmpdir(), 'notra-cli-geo-export-'));
    server = Bun.serve({
      hostname: '127.0.0.1', port: 0,
      fetch(request) {
        const url = new URL(request.url);
        requests.push(url);
        if (rateLimitOnce) {
          rateLimitOnce = false;
          return Response.json({ error: 'Rate limit exceeded' }, { status: 429, headers: { 'Retry-After': '1' } });
        }
        if (url.pathname !== '/v1/projects/project_1/geo/checks') return Response.json({ error: 'Not found' }, { status: 404 });
        const index = Number(url.searchParams.get('cursor')?.slice('page_'.length) ?? 0);
        if (index === failPage) return Response.json({ error: 'Invalid cursor.' }, { status: 400 });
        const rows = PAGES[index] ?? [];
        const nextCursor = index + 1 < PAGES.length ? `page_${index + 1}` : null;
        const format = url.searchParams.get('format');
        if (format === 'json') return Response.json({ organization: { id: 'org_1' }, checks: rows, nextCursor });
        const headers: Record<string, string> = nextCursor ? { 'Notra-Next-Cursor': nextCursor } : {};
        if (format === 'ndjson') return new Response(rows.map((row) => `${JSON.stringify(row)}\n`).join(''), { headers });
        const lines = [CSV_HEADER, ...rows.map((row) => `${row.checkId},${csvCell(row.prompt)}`)];
        return new Response(`${lines.join('\r\n')}\r\n`, { headers });
      },
    });
  });

  beforeEach(() => {
    requests = [];
    rateLimitOnce = false;
    failPage = undefined;
  });

  afterAll(async () => {
    server?.stop(true);
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  function run(args: string[]) {
    const child = Bun.spawn(['bun', 'src/run.ts', 'geo', 'export', 'checks', 'project_1', ...args, '--base-url', server.url.href], {
      cwd: root, stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
      env: { ...process.env, HOME: directory, XDG_CONFIG_HOME: directory, NOTRA_API_KEY: 'test_key', NOTRA_BASE_URL: undefined, NOTRA_ORGANIZATION_ID: undefined },
    });
    child.stdin.end();
    return readCliProcess(child);
  }

  test('follows the cursor header and writes one CSV header', async () => {
    const result = await run(['--since', '2026-12-01', '--engine', 'chatgpt,perplexity', '--prompt', 'p1', '--prompt', 'p2']);
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toBe(
      `${CSV_HEADER}\r\nchk_1,best tool\r\nchk_2,"line\r\nbreak, ""quoted"""\r\nchk_3,=SUM(A1)\r\nchk_4,last\r\n`,
    );
    expect(requests.map((url) => url.searchParams.get('cursor'))).toEqual([null, 'page_1', 'page_2']);
    expect(Object.fromEntries(requests[0]!.searchParams)).toEqual({
      since: '2026-12-01', engine: 'chatgpt,perplexity', promptId: 'p1,p2', format: 'csv', limit: '1000',
    });
  });

  test('joins JSON pages into one array and NDJSON pages into one stream', async () => {
    const json = await run(['--format', 'json', '--json']);
    expect(json.code, json.stderr).toBe(0);
    expect(JSON.parse(json.stdout)).toEqual(PAGES.flat());
    const ndjson = await run(['--format', 'ndjson']);
    expect(ndjson.code, ndjson.stderr).toBe(0);
    expect(ndjson.stdout.trim().split('\n').map((line) => JSON.parse(line))).toEqual(PAGES.flat());
  });

  test('stops at --limit with the cursor to resume from, and resumes with --cursor', async () => {
    const first = await run(['--format', 'json', '--limit', '2']);
    expect(first.code, first.stderr).toBe(0);
    expect(JSON.parse(first.stdout)).toEqual(PAGES[0]!);
    expect(JSON.parse(first.stderr)).toEqual({ stoppedAt: 2, nextCursor: 'page_1' });
    expect(requests[0]!.searchParams.get('limit')).toBe('2');
    const rest = await run(['--format', 'json', '--cursor', 'page_1']);
    expect(JSON.parse(rest.stdout)).toEqual([...PAGES[1]!, ...PAGES[2]!]);
  });

  test('waits out a rate limit and continues', async () => {
    rateLimitOnce = true;
    const result = await run(['--format', 'ndjson']);
    expect(result.code, result.stderr).toBe(0);
    expect(requests).toHaveLength(4);
    expect(result.stdout.trim().split('\n')).toHaveLength(4);
  });

  test('writes --output only once every page arrived', async () => {
    const target = join(directory, 'checks.csv');
    const ok = await run(['--output', target]);
    expect(ok.code, ok.stderr).toBe(0);
    expect(ok.stdout).toBe('');
    expect(ok.stderr).toContain('Exported 4 checks rows (3 pages)');
    expect((await readFile(target, 'utf8')).startsWith(`${CSV_HEADER}\r\n`)).toBe(true);

    failPage = 2;
    const failed = await run(['--output', join(directory, 'failed.csv'), '--json']);
    expect(failed.code).toBe(1);
    expect(JSON.parse(failed.stdout).error).toBe('Invalid cursor.');
    expect((await readdir(directory)).filter((name) => name.includes('failed'))).toEqual([]);
  });
});

describe('readGeoExportPage', () => {
  test('counts CSV records with quoted line breaks once', () => {
    const text = `${CSV_HEADER}\r\nchk_1,"a\r\nb"\r\nchk_2,c\r\n`;
    const headers = new Headers({ 'Notra-Next-Cursor': 'next' });
    expect(readGeoExportPage('checks', 'csv', text, headers, { first: false })).toEqual({
      chunk: 'chk_1,"a\r\nb"\r\nchk_2,c\r\n', rows: 2, nextCursor: 'next',
    });
    expect(readGeoExportPage('checks', 'csv', `${CSV_HEADER}\r\n`, new Headers(), { first: true })).toEqual({
      chunk: `${CSV_HEADER}\r\n`, rows: 0, nextCursor: null,
    });
  });
});
