import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgv } from './core';
import { readCliProcess } from '../utils/cli-test';
import ThemesAdd from '../commands/themes/add';
import ThemesList from '../commands/themes/list';

const roots: string[] = [];
const stdinIsTTY = process.stdin.isTTY;
let output = '';
const respondWith = (body: unknown) => (async () => Response.json(body)) as unknown as typeof fetch;
let fetchMock: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined;
let writeMock: ReturnType<typeof spyOn<typeof process.stdout, 'write'>> | undefined;

const paper = {
  name: 'paper',
  type: 'notra:theme',
  title: 'Paper',
  version: '1.2.0',
  files: [
    { path: 'theme.json', target: 'themes/paper/theme.json', content: '{\n  "name": "paper"\n}\n' },
    { path: 'theme.css', target: 'themes/paper/theme.css', content: 'body { color: black; }\n' },
  ],
};

beforeEach(() => {
  output = '';
  // Never prompt: the overwrite rule for scripts is what these tests check.
  process.stdin.isTTY = false;
  writeMock = spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    // The release job forces colors on.
    output += Bun.stripANSI(String(chunk));
    return true;
  });
  fetchMock = spyOn(globalThis, 'fetch').mockImplementation(respondWith(paper));
});

afterEach(async () => {
  writeMock?.mockRestore();
  fetchMock?.mockRestore();
  process.stdin.isTTY = stdinIsTTY;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function site(blogJson?: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'notra-themes-cli-'));
  roots.push(root);
  await mkdir(join(root, 'blog'));
  if (blogJson !== undefined) await writeFile(join(root, 'blog.json'), blogJson);
  return root;
}

async function add(...argv: string[]): Promise<void> {
  await new ThemesAdd(argv).run();
}

test('add and list parse their flags', () => {
  expect(parseArgv(['paper'], ThemesAdd.args, ThemesAdd.flags)).toEqual({
    args: { theme: 'paper' },
    flags: { source: '.', registry: 'https://notrathemes.com/r', select: true },
  });
  expect(parseArgv(['paper', '--no-select', '--dry-run', '--overwrite'], ThemesAdd.args, ThemesAdd.flags).flags)
    .toMatchObject({ select: false, 'dry-run': true, overwrite: true });
  expect(parseArgv(['--json'], {}, ThemesList.flags).flags).toEqual({ registry: 'https://notrathemes.com/r', json: true });
});

test('add writes the files, selects the theme and prints the next step', async () => {
  const root = await site('{\n    "$schema": "https://usenotra.com/schemas/blog.json",\n    "name": "Acme"\n}\n');
  await add('paper', '--source', root);
  expect(String(fetchMock!.mock.calls[0]![0])).toBe('https://notrathemes.com/r/paper.json');
  expect(await readFile(join(root, 'themes/paper/theme.json'), 'utf8')).toBe(paper.files[0]!.content);
  expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe(paper.files[1]!.content);
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe(
    '{\n    "$schema": "https://usenotra.com/schemas/blog.json",\n    "theme": "./themes/paper",\n    "name": "Acme"\n}\n',
  );
  expect(output).toContain('Added Paper 1.2.0 to themes/paper');
  expect(output).toContain('created    themes/paper/theme.css');
  expect(output).toContain('Set "theme": "./themes/paper" in blog.json');
  expect(output).toContain('notra dev --source');
});

test('add creates a minimal blog.json when the site has none', async () => {
  const root = await site();
  await add('paper', '--source', root, '--json');
  expect(JSON.parse(await readFile(join(root, 'blog.json'), 'utf8'))).toMatchObject({
    $schema: 'https://usenotra.com/schemas/blog.json', theme: './themes/paper',
  });
  expect(JSON.parse(output)).toMatchObject({ name: 'paper', blogJson: 'created', dryRun: false });
});

test('--no-select only copies the files and --dry-run writes nothing', async () => {
  const root = await site('{"name":"Acme"}');
  await add('paper', '--source', root, '--dry-run');
  await expect(readFile(join(root, 'themes/paper/theme.json'), 'utf8')).rejects.toThrow('ENOENT');
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{"name":"Acme"}');
  expect(output).toContain('Nothing was written');

  output = '';
  await add('paper', '--source', root, '--no-select');
  expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe(paper.files[1]!.content);
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{"name":"Acme"}');
  expect(output).toContain('Next: set "theme": "./themes/paper" in blog.json');
});

test('changed files need --overwrite when not interactive', async () => {
  const root = await site('{"name":"Acme"}');
  await mkdir(join(root, 'themes/paper'), { recursive: true });
  await writeFile(join(root, 'themes/paper/theme.css'), 'body { color: red; }\n');
  await expect(add('paper', '--source', root)).rejects.toMatchObject({
    message: expect.stringContaining('--overwrite to replace it'), oclif: { exit: 2 },
  });
  expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe('body { color: red; }\n');
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{"name":"Acme"}');

  await add('paper', '--source', root, '--overwrite', '--json');
  expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe(paper.files[1]!.content);
  expect(JSON.parse(output).files).toEqual([
    { path: 'themes/paper/theme.json', status: 'created' },
    { path: 'themes/paper/theme.css', status: 'updated' },
  ]);
});

test('re-adding an unchanged theme needs no --overwrite', async () => {
  const root = await site('{"name":"Acme"}');
  await add('paper', '--source', root);
  output = '';
  await add('paper', '--source', root, '--json');
  expect(JSON.parse(output)).toMatchObject({ blogJson: 'unchanged' });
  expect(JSON.parse(output).files.every((file: { status: string }) => file.status === 'unchanged')).toBe(true);
});

test('re-adding an unchanged theme says it is up to date', async () => {
  const root = await site('{"name":"Acme"}');
  await add('paper', '--source', root);
  expect(output).toContain('The files are yours to edit');
  output = '';
  await add('paper', '--source', root);
  expect(output).toContain('Paper 1.2.0 is already up to date in themes/paper');
});

test('an update names both versions', async () => {
  const root = await site('{"name":"Acme"}');
  await mkdir(join(root, 'themes/paper'), { recursive: true });
  await writeFile(join(root, 'themes/paper/theme.json'), '{ "name": "paper", "version": "1.1.0" }');
  await add('paper', '--source', root, '--overwrite');
  expect(output).toContain('Updated themes/paper from 1.1.0 to Paper 1.2.0');
});

test('--diff shows the changed lines and writes nothing', async () => {
  const root = await site('{"name":"Acme"}');
  await mkdir(join(root, 'themes/paper'), { recursive: true });
  await writeFile(join(root, 'themes/paper/theme.css'), 'body { color: red; }\n');
  await add('paper', '--source', root, '--diff');
  expect(output).toContain('- body { color: red; }');
  expect(output).toContain('+ body { color: black; }');
  expect(output).toContain('themes/paper/theme.json is new, 3 lines');
  expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe('body { color: red; }\n');
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{"name":"Acme"}');
});

test('without a name, a script gets told how to pass one', async () => {
  await expect(add('--source', await site())).rejects.toThrow('themes add plain');
});

test('an unknown name suggests the closest theme', async () => {
  const items = ['paper', 'plain'].map((name) => ({ name, title: name, kinds: ['blog'], version: '1.0.0' }));
  fetchMock!.mockImplementation((async (url: string | URL) => String(url).endsWith('index.json')
    ? Response.json({ items })
    : new Response(null, { status: 404 })) as unknown as typeof fetch);
  const root = await site();
  await expect(add('papr', '--source', root)).rejects.toThrow('Did you mean "paper"?');
  await expect(add('something-else', '--source', root)).rejects.toThrow('Available: paper, plain.');
});

test('an invalid registry payload writes nothing', async () => {
  const root = await site('{"name":"Acme"}');
  fetchMock!.mockImplementation(respondWith({
    ...paper,
    files: [...paper.files, { path: 'evil.css', target: '../evil.css', content: '' }],
  }));
  await expect(add('paper', '--source', root)).rejects.toThrow('invalid theme');
  await expect(readFile(join(root, 'themes/paper/theme.json'), 'utf8')).rejects.toThrow('ENOENT');
  expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{"name":"Acme"}');
});

test('list prints the registry index as a table or JSON', async () => {
  const index = {
    name: 'notra-themes',
    homepage: 'https://notrathemes.com',
    items: [{ name: 'paper', title: 'Paper', tag: 'Minimal', audience: 'Writers', kinds: ['blog', 'changelog'], version: '1.2.0', url: 'https://notrathemes.com/r/paper.json' }],
  };
  fetchMock!.mockImplementation(respondWith(index));
  await new ThemesList(['--registry', 'https://themes.example.com/r']).run();
  expect(String(fetchMock!.mock.calls[0]![0])).toBe('https://themes.example.com/r/index.json');
  for (const text of ['paper', '1.2.0', 'Paper', 'blog, changelog', 'notra themes add <name>']) expect(output).toContain(text);

  output = '';
  await new ThemesList(['--json']).run();
  expect(JSON.parse(output)).toEqual(index);
});

test('themes help works without authentication', async () => {
  const result = await readCliProcess(Bun.spawn([
    process.execPath, 'src/run.ts', 'themes', 'add', '--help',
  ], { stdout: 'pipe', stderr: 'pipe' }));
  expect(result.code).toBe(0);
  expect(result.stdout).toContain('Usage: notra themes add [theme]');
  for (const flag of ['--source', '--registry', '--no-select', '--overwrite', '--dry-run', '--diff']) expect(result.stdout).toContain(flag);
  expect(result.stdout).not.toContain('--api-key');
});

test('add outside a site fails before any request', async () => {
  const result = await readCliProcess(Bun.spawn([
    process.execPath, 'src/run.ts', 'themes', 'add', 'paper', '--registry', 'http://127.0.0.1:9/r',
  ], { stdout: 'pipe', stderr: 'pipe' }));
  expect(result.code).toBe(2);
  expect(result.stderr).toContain('No Notra site found');
});