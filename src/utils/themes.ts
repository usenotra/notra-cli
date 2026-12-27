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
import { editDistance } from './edit-distance';
import { writeTextFileAtomically } from './files';
import { sanitizeTerminalText } from './output';
import { siteNameFromFolder } from './starter-site';
import { themeCssProblem } from './theme-css';
import { CLI } from './cli-command';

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
      `Invalid theme name: ${sanitizeTerminalText(theme)}. Use a registry name like "plain" or an https:// URL to a theme JSON file.`,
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
  const notFound = name === undefined ? `No theme at ${url.href}.` : `No theme named "${name}" in ${registryBase(registry).href}.`;
  const payload = await fetchRegistryJson(url, MAX_THEME_ITEM_BYTES, notFound).catch(async (error: unknown) => {
    if (name === undefined || !(error instanceof Errors.CLIError) || error.message !== notFound) throw error;
    throw new Errors.CLIError(`${notFound} ${await themeSuggestion(name, registry)}`, { exit: ExitCode.NotFound });
  });
  return { url, item: validateThemeItem(payload, name) };
}

/** What to try instead of a theme name the registry does not have. */
async function themeSuggestion(name: string, registry: string): Promise<string> {
  const names = await fetchThemeIndex(registry).then((index) => index.items.map((item) => item.name), () => []);
  const [closest] = names
    .map((candidate) => ({ candidate, distance: editDistance(name, candidate) }))
    .sort((a, b) => a.distance - b.distance);
  if (closest && closest.distance <= Math.max(2, Math.floor(name.length / 3))) return `Did you mean "${closest.candidate}"?`;
  return names.length > 0 ? `Available: ${names.join(', ')}.` : `Run ${CLI} themes list to see the available themes.`;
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
    const problem = file.path === THEME_MANIFEST_FILE ? undefined : themeCssProblem(file.content);
    if (problem) throw invalidTheme(`${file.path} ${problem}`);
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

/** Where the top-level values of a valid JSON object start and end, by key. */
function topLevelValues(raw: string): Map<string, { start: number; end: number }> {
  const values = new Map<string, { start: number; end: number }>();
  let depth = 0;
  let key: string | undefined;
  let start = -1;
  let end = -1;
  const close = () => {
    if (key !== undefined && start !== -1) values.set(key, { start, end });
    key = undefined;
    start = -1;
  };
  for (const { 0: token, index } of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\]:,]|[^\s"{}[\]:,]+/g)) {
    if (depth === 1 && token === ',') {
      close();
      continue;
    }
    if (depth === 1 && token === '}') close();
    if (depth === 1 && token === ':') continue;
    if (depth === 1 && token !== '}') {
      if (key === undefined) {
        key = JSON.parse(token) as string;
        continue;
      }
      if (start === -1) start = index;
    }
    if (token === '{' || token === '[') depth += 1;
    if (token === '}' || token === ']') depth -= 1;
    end = index + token.length;
  }
  return values;
}

/**
 * Sets `theme` in blog.json and leaves every other character as it was.
 * Without a blog.json it returns a minimal one.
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
  const values = topLevelValues(raw);
  const value = JSON.stringify(theme);
  const existing = values.get('theme');
  if (existing) return raw.slice(0, existing.start) + value + raw.slice(existing.end);

  // The new line copies the spacing before the first key and after its colon.
  const open = raw.indexOf('{') + 1;
  const gap = /^\s*/.exec(raw.slice(open))![0];
  const member = `"theme":${/^\s*"(?:[^"\\]|\\.)*"\s*:(\s*)/.exec(raw.slice(open))?.[1] ?? ' '}${value}`;
  const schema = values.get('$schema');
  if (schema) return `${raw.slice(0, schema.end)},${gap}${member}${raw.slice(schema.end)}`;
  if (values.size === 0) return `${raw.slice(0, open)} ${member} ${raw.slice(open).trimStart()}`;
  return `${raw.slice(0, open)}${gap}${member},${raw.slice(open)}`;
}

/** The version in a theme.json, which its owner may have edited into anything. */
function manifestVersion(raw: string | undefined): string | undefined {
  try {
    const manifest: unknown = JSON.parse(raw ?? '');
    return isPlainObject(manifest) && typeof manifest.version === 'string' ? manifest.version : undefined;
  } catch {
    return undefined;
  }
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
    return { target: `${directory}/${file.path}`, absolute, content: file.content, before: existing, status } as const;
  }));
  const shipped = new Set(item.files.map((file) => file.path));
  const present = await readdir(folder).catch((error: unknown) => {
    if (isMissing(error)) return [];
    throw error;
  });
  const extraFiles = present.filter((name) => !shipped.has(name)).sort().map((name) => `${directory}/${name}`);
  const currentVersion = manifestVersion(files.find((file) => file.target.endsWith(`/${THEME_MANIFEST_FILE}`))?.before);
  if (!select) return { item, directory, currentVersion, files, extraFiles, blogJson: { status: 'skipped' } };

  const raw = await readOptional(join(root, 'blog.json'));
  const content = setBlogJsonTheme(raw, `./${directory}`, siteNameFromFolder(root));
  const status = raw === undefined ? 'created' : raw === content ? 'unchanged' : 'updated';
  return { item, directory, currentVersion, files, extraFiles, blogJson: { status, content, before: raw } };
}

export async function writeThemeInstall(root: string, plan: ThemeInstallPlan): Promise<void> {
  const { status, before } = plan.blogJson;
  let { content } = plan.blogJson;
  if (status !== 'skipped') {
    // The overwrite prompt can stay open for a while, so apply the theme to what blog.json says now.
    const current = await readOptional(join(root, 'blog.json'));
    if (current !== before) content = setBlogJsonTheme(current, `./${plan.directory}`, siteNameFromFolder(root));
    if (current === content) content = undefined;
  }
  await mkdir(join(root, plan.directory), { recursive: true });
  for (const file of plan.files) {
    if (file.status !== 'unchanged') await writeTextFileAtomically(pathToFileURL(file.absolute), file.content);
  }
  if (status !== 'skipped' && content !== undefined) {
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