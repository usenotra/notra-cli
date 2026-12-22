import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BLOG_JSON_SCHEMA_URL } from '../constants/sites';
import type { ThemeRegistryFile } from '../types/themes';
import {
  fetchThemeIndex,
  fetchThemeItem,
  planThemeInstall,
  setBlogJsonTheme,
  validateThemeItem,
  writeThemeInstall,
} from './themes';

let fetchMock: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined;
const roots: string[] = [];

afterEach(async () => {
  fetchMock?.mockRestore();
  fetchMock = undefined;
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function themeItem(name = 'paper', files?: ThemeRegistryFile[]) {
  return {
    name,
    type: 'notra:theme',
    title: 'Paper',
    version: '1.0.0',
    files: files ?? [
      { path: 'theme.json', target: `themes/${name}/theme.json`, content: JSON.stringify({ name }) },
      { path: 'theme.css', target: `themes/${name}/theme.css`, content: ':root { --primary: red; }\n' },
    ],
  };
}

async function tempSite(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'notra-themes-'));
  roots.push(root);
  return root;
}

describe('validateThemeItem', () => {
  test('accepts theme.json with flat CSS files', () => {
    expect(validateThemeItem(themeItem(), 'paper').name).toBe('paper');
    expect(validateThemeItem(themeItem('a')).name).toBe('a');
  });

  const cases: Array<[string, unknown, string | undefined, string]> = [
    ['a payload that is no theme', { name: 'paper' }, 'paper', 'invalid theme'],
    ['another type', { ...themeItem(), type: 'registry:ui' }, 'paper', 'type'],
    ['an invalid name', themeItem('Paper'), undefined, 'name'],
    ['a name ending in a dash', themeItem('paper-'), undefined, 'name'],
    ['a name over 40 characters', themeItem('a'.repeat(41)), undefined, 'name'],
    ['another theme than requested', themeItem('ink'), 'paper', 'asked for "paper" but got "ink"'],
    ['no files', themeItem('paper', []), 'paper', 'files'],
    ['a path with a parent segment', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: '../evil.css', target: 'themes/paper/../evil.css', content: '' },
    ]), 'paper', 'unsupported file'],
    ['a nested path', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'fonts/a.css', target: 'themes/paper/fonts/a.css', content: '' },
    ]), 'paper', 'unsupported file'],
    ['a file that is no CSS', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'script.js', target: 'themes/paper/script.js', content: '' },
    ]), 'paper', 'unsupported file'],
    ['a target outside the theme folder', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'theme.css', target: '../../.bashrc', content: '' },
    ]), 'paper', 'targets'],
    ['a duplicated file', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
    ]), 'paper', 'listed twice'],
    ['no theme.json', themeItem('paper', [
      { path: 'theme.css', target: 'themes/paper/theme.css', content: '' },
    ]), 'paper', 'theme.json is missing'],
    ['a theme.json that is no JSON', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{name: paper}' },
    ]), 'paper', 'not valid JSON'],
    ['a theme.json for another theme', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"ink"}' },
    ]), 'paper', 'must have "name": "paper"'],
    ['an oversized file', themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'theme.css', target: 'themes/paper/theme.css', content: 'a'.repeat(512 * 1024 + 1) },
    ]), 'paper', 'larger than'],
  ];
  for (const [label, payload, name, message] of cases) {
    test(`rejects ${label}`, () => {
      expect(() => validateThemeItem(payload, name)).toThrow(message);
    });
  }

  test('strips terminal escapes from registry text in errors', () => {
    const payload = themeItem('paper', [
      { path: 'theme.json', target: 'themes/paper/theme.json', content: '{"name":"paper"}' },
      { path: 'theme.css', target: '\u001b[31mred', content: '' },
    ]);
    expect(() => validateThemeItem(payload, 'paper')).toThrow(/^(?!.*\u001b)/);
  });
});

describe('setBlogJsonTheme', () => {
  test('creates a minimal blog.json', () => {
    expect(JSON.parse(setBlogJsonTheme(undefined, './themes/paper', 'acme'))).toEqual({
      $schema: BLOG_JSON_SCHEMA_URL, theme: './themes/paper', name: 'acme',
    });
  });

  test('adds the theme after $schema and keeps the rest of the file', () => {
    const raw = '{\n    "$schema": "x",\n    "name": "Acme",\n    "blog": {\n        "title": "Blog"\n    }\n}\n';
    expect(setBlogJsonTheme(raw, './themes/paper', 'ignored')).toBe(
      '{\n    "$schema": "x",\n    "theme": "./themes/paper",\n    "name": "Acme",\n    "blog": {\n        "title": "Blog"\n    }\n}\n',
    );
  });

  test('replaces an existing theme in place', () => {
    const raw = '{\n\t"name": "Acme",\n\t"theme": "notra",\n\t"language": "de"\n}';
    expect(setBlogJsonTheme(raw, './themes/paper', 'ignored'))
      .toBe('{\n\t"name": "Acme",\n\t"theme": "./themes/paper",\n\t"language": "de"\n}');
  });

  test('adds the theme first without $schema and keeps minified files and CRLF endings', () => {
    expect(setBlogJsonTheme('{"name":"Acme"}', './themes/paper', 'x')).toBe('{"theme":"./themes/paper","name":"Acme"}');
    expect(setBlogJsonTheme('{\r\n  "name": "Acme"\r\n}\r\n', './themes/paper', 'x'))
      .toBe('{\r\n  "theme": "./themes/paper",\r\n  "name": "Acme"\r\n}\r\n');
  });

  test('changes nothing but the theme in hand-formatted files', () => {
    expect(setBlogJsonTheme('{ "name": "Acme", "theme": "notra" }', './themes/paper', 'x'))
      .toBe('{ "name": "Acme", "theme": "./themes/paper" }');
    const raw = '{\n  "$schema": "x",\n  "name" : "A \\"theme\\": {,}",\n  "tags": ["a", "b"],\n\n  "blog": { "theme": "inner" }\n}\n';
    expect(setBlogJsonTheme(raw, './themes/paper', 'x')).toBe(raw.replace('"x",', '"x",\n  "theme": "./themes/paper",'));
    expect(setBlogJsonTheme('{\n  "theme": { "old": [1, {}] },\n  "name": "Acme"\n}', './themes/paper', 'x'))
      .toBe('{\n  "theme": "./themes/paper",\n  "name": "Acme"\n}');
    expect(setBlogJsonTheme('{ "$schema": "x" }', './themes/paper', 'x')).toBe('{ "$schema": "x", "theme": "./themes/paper" }');
    expect(JSON.parse(setBlogJsonTheme('{}', './themes/paper', 'x'))).toEqual({ theme: './themes/paper' });
  });

  test('leaves the file untouched when the theme is already set', () => {
    const raw = '{ "theme": "./themes/paper",   "name": "Acme" }';
    expect(setBlogJsonTheme(raw, './themes/paper', 'x')).toBe(raw);
  });

  test('refuses invalid JSON and non-objects', () => {
    expect(() => setBlogJsonTheme('{ "name": ', './themes/paper', 'x')).toThrow('blog.json is not valid JSON');
    expect(() => setBlogJsonTheme('[]', './themes/paper', 'x')).toThrow('must contain a JSON object');
  });
});

describe('registry requests', () => {
  test('fetches an item by name from the registry with a timeout', async () => {
    fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(themeItem()));
    const { url, item } = await fetchThemeItem('paper', 'https://themes.example.com/r/');
    expect(url.href).toBe('https://themes.example.com/r/paper.json');
    expect(item.files).toHaveLength(2);
    const [requested, init] = fetchMock.mock.calls[0]!;
    expect(String(requested)).toBe('https://themes.example.com/r/paper.json');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  test('fetches an item from a third-party URL and checks the name it returns', async () => {
    fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(themeItem('ink')));
    const { item } = await fetchThemeItem('https://example.com/themes/ink.json', 'https://notrathemes.com/r');
    expect(item.name).toBe('ink');
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://example.com/themes/ink.json');
  });

  test('rejects invalid names and insecure URLs before fetching', async () => {
    fetchMock = spyOn(globalThis, 'fetch');
    await expect(fetchThemeItem('../paper', 'https://notrathemes.com/r')).rejects.toMatchObject({ oclif: { exit: 2 } });
    await expect(fetchThemeItem('http://example.com/paper.json', 'https://notrathemes.com/r')).rejects.toThrow('HTTPS');
    await expect(fetchThemeItem('file:///etc/passwd', 'https://notrathemes.com/r')).rejects.toThrow('HTTPS');
    await expect(fetchThemeItem('paper', 'http://example.com/r')).rejects.toThrow('--registry must be an HTTPS URL');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('maps missing themes, network failures and bad responses to exit codes', async () => {
    fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(new Response('nope', { status: 404 }));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toMatchObject({
      message: expect.stringContaining('notra themes list'), oclif: { exit: 5 },
    });
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toMatchObject({ oclif: { exit: 6 } });
    fetchMock.mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toThrow('Timed out');
    fetchMock.mockResolvedValue(new Response('boom', { status: 500 }));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toThrow('HTTP 500');
    fetchMock.mockResolvedValue(new Response('<html>'));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toThrow('did not return JSON');
  });

  test('stops reading oversized responses', async () => {
    fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(new Response('x'.repeat(2 * 1024 * 1024 + 1)));
    await expect(fetchThemeItem('paper', 'https://notrathemes.com/r')).rejects.toThrow('larger than 2 MB');
  });

  test('reads and validates the index', async () => {
    const items = [{ name: 'paper', title: 'Paper', tag: 'Minimal', audience: 'Writers', kinds: ['blog'], version: '1.0.0', url: '/r/paper.json' }];
    fetchMock = spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ name: 'notra-themes', homepage: 'https://notrathemes.com', items }));
    expect((await fetchThemeIndex('https://notrathemes.com/r')).items).toEqual(items);
    expect(String(fetchMock.mock.calls[0]![0])).toBe('https://notrathemes.com/r/index.json');
    fetchMock.mockResolvedValue(Response.json({ items: [{ name: '../x' }] }));
    await expect(fetchThemeIndex('https://notrathemes.com/r')).rejects.toThrow('invalid index');
  });
});

describe('installing', () => {
  test('writes the theme files and selects the theme in blog.json', async () => {
    const root = await tempSite();
    await writeFile(join(root, 'blog.json'), '{\n  "name": "Acme"\n}\n');
    const item = validateThemeItem(themeItem(), 'paper');
    const plan = await planThemeInstall(root, item, true);
    expect(plan.files.map((file) => [file.target, file.status])).toEqual([
      ['themes/paper/theme.json', 'created'], ['themes/paper/theme.css', 'created'],
    ]);
    expect(plan.blogJson.status).toBe('updated');
    await writeThemeInstall(root, plan);
    expect(await readFile(join(root, 'themes/paper/theme.css'), 'utf8')).toBe(':root { --primary: red; }\n');
    expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{\n  "theme": "./themes/paper",\n  "name": "Acme"\n}\n');

    const again = await planThemeInstall(root, item, true);
    expect(again.files.every((file) => file.status === 'unchanged')).toBe(true);
    expect(again.blogJson.status).toBe('unchanged');
  });

  test('keeps edits made to blog.json after the plan', async () => {
    const root = await tempSite();
    await writeFile(join(root, 'blog.json'), '{\n  "name": "Acme"\n}\n');
    const plan = await planThemeInstall(root, validateThemeItem(themeItem(), 'paper'), true);
    await writeFile(join(root, 'blog.json'), '{\n  "name": "New name"\n}\n');
    await writeThemeInstall(root, plan);
    expect(await readFile(join(root, 'blog.json'), 'utf8')).toBe('{\n  "theme": "./themes/paper",\n  "name": "New name"\n}\n');
  });

  test('reports changed and extra files and leaves blog.json alone without select', async () => {
    const root = await tempSite();
    await mkdir(join(root, 'themes/paper'), { recursive: true });
    await writeFile(join(root, 'themes/paper/theme.css'), 'mine');
    await writeFile(join(root, 'themes/paper/old.css'), 'old');
    const plan = await planThemeInstall(root, validateThemeItem(themeItem(), 'paper'), false);
    expect(plan.files.find((file) => file.target.endsWith('theme.css'))?.status).toBe('updated');
    expect(plan.extraFiles).toEqual(['themes/paper/old.css']);
    expect(plan.blogJson).toEqual({ status: 'skipped' });
    await writeThemeInstall(root, plan);
    await expect(readFile(join(root, 'blog.json'), 'utf8')).rejects.toThrow('ENOENT');
    expect(await readFile(join(root, 'themes/paper/old.css'), 'utf8')).toBe('old');
  });

  test('refuses to write through a symbolic link', async () => {
    const root = await tempSite();
    const elsewhere = await tempSite();
    await symlink(elsewhere, join(root, 'themes'));
    await expect(planThemeInstall(root, validateThemeItem(themeItem(), 'paper'), true)).rejects.toThrow('symbolic link');
  });
});