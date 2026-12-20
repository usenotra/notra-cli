import { lstat, mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Errors } from '../cli/core';
import { ExitCode } from '../constants/exit';
import { BLOG_JSON_SCHEMA_URL } from '../constants/sites';
import {
  MAX_THEME_FILE_BYTES,
  MAX_THEME_INDEX_BYTES,
  MAX_THEME_ITEM_BYTES,
  THEME_CSS_FILE_PATTERN,
  THEME_MANIFEST_FILE,
  THEME_NAME_PATTERN,
  THEME_REGISTRY_TIMEOUT_MS,
  THEMES_DIR,
} from '../constants/themes';
import { VERSION } from '../constants/version';
import { themeRegistryIndexSchema, themeRegistryItemSchema } from '../schemas/themes';
import type { ThemeInstallPlan, ThemeRegistryIndex, ThemeRegistryItem } from '../types/themes';
import { writeTextFileAtomically } from './files';
import { sanitizeTerminalText } from './output';
import { siteNameFromFolder } from './starter-site';

function parseRegistryUrl(value: string, label: string): URL {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (!url || !isAllowedRegistryUrl(url)) {
    throw new Errors.CLIError(
      `${label} must be an HTTPS URL (HTTP is only allowed for localhost): ${sanitizeTerminalText(value)}`,
      { exit: ExitCode.Usage },
    );
  }
  return url;
}

/** Resolves a registry name or a theme URL to the URL of its registry item. */
function themeItemUrl(theme: string, registry: string): { url: URL; name?: string } {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(theme)) return { url: parseRegistryUrl(theme, 'The theme URL') };
  if (!THEME_NAME_PATTERN.test(theme)) {
    throw new Errors.CLIError(
      `Invalid theme name: ${sanitizeTerminalText(theme)}. Use a registry name like "paper" or an https:// URL to a theme JSON file.`,
      { exit: ExitCode.Usage },
    );
  }
  return { url: new URL(`${theme}.json`, registryBase(registry)), name: theme };
}

export async function fetchThemeIndex(registry: string): Promise<ThemeRegistryIndex> {
  const url = new URL('index.json', registryBase(registry));
  const payload = await fetchRegistryJson(url, MAX_THEME_INDEX_BYTES, `No theme registry at ${url.href}.`);
  const parsed = themeRegistryIndexSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Errors.CLIError(`The registry returned an invalid index: ${describeIssues(parsed.error.issues)}`);
  }
  return parsed.data;
}

export async function fetchThemeItem(theme: string, registry: string): Promise<{ url: URL; item: ThemeRegistryItem }> {
  const { url, name } = themeItemUrl(theme, registry);
  const notFound = name === undefined
    ? `No theme at ${url.href}.`
    : `No theme named "${name}" in ${registryBase(registry).href}. Run notra themes list to see the available themes.`;
  const payload = await fetchRegistryJson(url, MAX_THEME_ITEM_BYTES, notFound);
  return { url, item: validateThemeItem(payload, name) };
}

/** Checks an untrusted registry item before any of it touches the disk. */
export function validateThemeItem(payload: unknown, expectedName?: string): ThemeRegistryItem {
  const parsed = themeRegistryItemSchema.safeParse(payload);
  if (!parsed.success) throw invalidTheme(describeIssues(parsed.error.issues));
  const item = parsed.data;
  if (expectedName !== undefined && item.name !== expectedName) {
    throw invalidTheme(`asked for "${expectedName}" but got "${item.name}"`);
  }
  const paths = new Set<string>();
  for (const file of item.files) {
    if (file.path !== THEME_MANIFEST_FILE && !THEME_CSS_FILE_PATTERN.test(file.path)) {
      throw invalidTheme(`unsupported file ${JSON.stringify(file.path)}; a theme only has theme.json and flat .css files`);
    }
    if (paths.has(file.path)) throw invalidTheme(`${file.path} is listed twice`);
    paths.add(file.path);
    const target = `${THEMES_DIR}/${item.name}/${file.path}`;
    if (file.target !== target) {
      throw invalidTheme(`${file.path} targets ${JSON.stringify(file.target)} instead of ${target}`);
    }
    if (Buffer.byteLength(file.content) > MAX_THEME_FILE_BYTES) {
      throw invalidTheme(`${file.path} is larger than ${MAX_THEME_FILE_BYTES / 1024} KB`);
    }
  }
  const manifest = item.files.find((file) => file.path === THEME_MANIFEST_FILE);
  if (!manifest) throw invalidTheme(`${THEME_MANIFEST_FILE} is missing`);
  let config: unknown;
  try {
    config = JSON.parse(manifest.content);
  } catch {
    throw invalidTheme(`${THEME_MANIFEST_FILE} is not valid JSON`);
  }
  if (!isPlainObject(config) || config.name !== item.name) {
    throw invalidTheme(`${THEME_MANIFEST_FILE} must have "name": "${item.name}"`);
  }
  return item;
}

/**
 * Sets `theme` in blog.json and keeps everything else as it was: key order,
 * indentation and line endings. Without a blog.json it returns a minimal one.
 */
export function setBlogJsonTheme(raw: string | undefined, theme: string, siteName: string): string {
  if (raw === undefined) {
    return `${JSON.stringify({ $schema: BLOG_JSON_SCHEMA_URL, theme, name: siteName }, null, 2)}\n`;
  }
  let config: unknown;
  try {
    config = JSON.parse(raw);
  } catch (error) {
    throw new Errors.CLIError(
      `blog.json is not valid JSON (${error instanceof Error ? error.message : String(error)}). Fix it, or pass --no-select to only copy the theme files.`,
    );
  }
  if (!isPlainObject(config)) {
    throw new Errors.CLIError('blog.json must contain a JSON object. Fix it, or pass --no-select to only copy the theme files.');
  }
  if (config.theme === theme) return raw;
  const entries = Object.entries(config);
  const existing = entries.findIndex(([key]) => key === 'theme');
  if (existing === -1) entries.splice(entries.findIndex(([key]) => key === '$schema') + 1, 0, ['theme', theme]);
  else entries[existing] = ['theme', theme];

  const indent = /\n([ \t]+)\S/.exec(raw)?.[1] ?? (raw.trim().includes('\n') ? 2 : 0);
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const body = JSON.stringify(Object.fromEntries(entries), null, indent).replaceAll('\n', eol);
  return /\r?\n$/.test(raw) ? `${body}${eol}` : body;
}

export async function planThemeInstall(root: string, item: ThemeRegistryItem, select: boolean): Promise<ThemeInstallPlan> {
  const directory = `${THEMES_DIR}/${item.name}`;
  const folder = join(root, THEMES_DIR, item.name);
  await assertNotSymlink(join(root, THEMES_DIR));
  await assertNotSymlink(folder);
  const files = await Promise.all(item.files.map(async (file) => {
    const absolute = join(folder, file.path);
    await assertNotSymlink(absolute);
    const existing = await readOptional(absolute);
    const status = existing === undefined ? 'created' : existing === file.content ? 'unchanged' : 'updated';
    return { target: `${directory}/${file.path}`, absolute, content: file.content, status } as const;
  }));
  const shipped = new Set(item.files.map((file) => file.path));
  const present = await readdir(folder).catch((error: unknown) => {
    if (isMissing(error)) return [];
    throw error;
  });
  const extraFiles = present.filter((name) => !shipped.has(name)).sort().map((name) => `${directory}/${name}`);
  if (!select) return { item, directory, files, extraFiles, blogJson: { status: 'skipped' } };

  const raw = await readOptional(join(root, 'blog.json'));
  const content = setBlogJsonTheme(raw, `./${directory}`, siteNameFromFolder(root));
  const status = raw === undefined ? 'created' : raw === content ? 'unchanged' : 'updated';
  return { item, directory, files, extraFiles, blogJson: { status, content } };
}

export async function writeThemeInstall(root: string, plan: ThemeInstallPlan): Promise<void> {
  await mkdir(join(root, plan.directory), { recursive: true });
  for (const file of plan.files) {
    if (file.status !== 'unchanged') await writeTextFileAtomically(pathToFileURL(file.absolute), file.content);
  }
  const { status, content } = plan.blogJson;
  if ((status === 'created' || status === 'updated') && content !== undefined) {
    await writeTextFileAtomically(pathToFileURL(join(root, 'blog.json')), content);
  }
}

async function fetchRegistryJson(url: URL, maxBytes: number, notFound: string): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { accept: 'application/json', 'user-agent': `notra-cli/${VERSION}` },
      signal: AbortSignal.timeout(THEME_REGISTRY_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
    throw new Errors.CLIError(
      timedOut
        ? `Timed out after ${THEME_REGISTRY_TIMEOUT_MS / 1000} seconds waiting for ${url.href}.`
        : `Could not reach ${url.href}: ${sanitizeTerminalText(error instanceof Error ? error.message : String(error))}`,
      { exit: ExitCode.Network },
    );
  }
  if (response.redirected && response.url && !isAllowedRegistryUrl(new URL(response.url))) {
    await response.body?.cancel();
    throw new Errors.CLIError(`${url.href} redirected to a URL that is not HTTPS.`);
  }
  if (response.status === 404) {
    await response.body?.cancel();
    throw new Errors.CLIError(notFound, { exit: ExitCode.NotFound });
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new Errors.CLIError(`${url.href} answered HTTP ${response.status}.`);
  }
  const text = await readCappedText(response, maxBytes, url);
  try {
    return JSON.parse(text);
  } catch {
    throw new Errors.CLIError(`${url.href} did not return JSON.`);
  }
}

async function readCappedText(response: Response, maxBytes: number, url: URL): Promise<string> {
  const tooLarge = () => new Errors.CLIError(`${url.href} is larger than ${maxBytes / 1024 / 1024} MB.`);
  if (Number(response.headers.get('content-length')) > maxBytes) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function registryBase(registry: string): URL {
  const url = parseRegistryUrl(registry, '--registry');
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  url.search = '';
  url.hash = '';
  return url;
}

function isAllowedRegistryUrl(url: URL): boolean {
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return (url.protocol === 'https:' || (url.protocol === 'http:' && loopback)) && !url.username && !url.password;
}

async function assertNotSymlink(path: string): Promise<void> {
  const stats = await lstat(path).catch((error: unknown) => {
    if (isMissing(error)) return undefined;
    throw error;
  });
  if (stats?.isSymbolicLink()) {
    throw new Errors.CLIError(`${path} is a symbolic link. Remove it before adding the theme.`);
  }
}

async function readOptional(path: string): Promise<string | undefined> {
  return readFile(path, 'utf8').catch((error: unknown) => {
    if (isMissing(error)) return undefined;
    throw error;
  });
}

function invalidTheme(reason: string): Errors.CLIError {
  return new Errors.CLIError(`The registry returned an invalid theme: ${sanitizeTerminalText(reason)}.`);
}

function describeIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): string {
  return sanitizeTerminalText(
    issues.slice(0, 3).map((issue) => `${issue.path.map(String).join('.') || 'payload'}: ${issue.message}`).join('; '),
  );
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}