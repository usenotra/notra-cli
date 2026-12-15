import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { access, lstat, open, readFile, realpath, rename, rm, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { lock } from 'proper-lockfile';
import { ENV_FILE_LOCK_OPTIONS, ENV_FILE_RENAME_RETRIES } from '../constants/env-file';

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
// A value written unquoted must survive every dotenv parser unchanged.
const SAFE_VALUE = /^[A-Za-z0-9._~:/+=@%-]+$/;
const ASSIGNMENT = /^(\s*)(export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*([^\n]*)$/;
const UTF8_BOM = '\xef\xbb\xbf';
const QUOTES = new Set(['"', "'", '`']);
const MAX_ATTEMPTS = 5;
const isWindows = process.platform === 'win32';

interface EnvLine {
  text: string;
  ending: string;
}

interface EnvTarget {
  path: string;
  exists: boolean;
  mode: number;
  uid?: number;
  gid?: number;
}

/**
 * Lines with their own endings, so joining them gives back the exact bytes.
 * The file is read as latin1, which maps every byte to one character.
 */
function splitLines(contents: string): EnvLine[] {
  const lines: EnvLine[] = [];
  for (const match of contents.matchAll(/([^\n]*?)(\r?\n|$)/g)) {
    if (match[0] === '') break;
    lines.push({ text: match[1] ?? '', ending: match[2] ?? '' });
  }
  return lines;
}

/** Only double quotes honour backslash escapes, as in dotenv and POSIX shells. */
function closesQuote(text: string, quote: string): boolean {
  for (let index = 0; index < text.length; index++) {
    if (quote === '"' && text[index] === '\\') index++;
    else if (text[index] === quote) return true;
  }
  return false;
}

/** Refuses files this parser can't edit without risking other lines. */
function assertEditable(contents: string): void {
  if (contents.startsWith('\xff\xfe') || contents.startsWith('\xfe\xff') || contents.includes('\0')) {
    throw new Error('The env file is not UTF-8 or plain text. Convert it to UTF-8 before saving the token.');
  }
  if (/\r(?!\n)/.test(contents)) {
    throw new Error('The env file has a carriage return that is not part of a line ending. Fix it before saving the token.');
  }
}

/**
 * Replaces every assignment of `name` in place, keeping its indentation,
 * `export` prefix, line ending and an unquoted value's trailing comment, or
 * appends one. Lines inside a quoted multiline value are never treated as
 * assignments, and every other byte of the file is kept as it was.
 */
export function upsertEnvValue(contents: string, name: string, value: string): string {
  assertEditable(contents);
  const bom = contents.startsWith(UTF8_BOM) ? UTF8_BOM : '';
  const body = contents.slice(bom.length);
  const lines = splitLines(body);
  let openQuote: string | undefined;
  let replacing = false;
  let replaced = false;
  const output: string[] = [];

  for (const line of lines) {
    if (openQuote) {
      if (closesQuote(line.text, openQuote)) openQuote = undefined;
      if (replacing) {
        if (!openQuote) replacing = false;
        continue;
      }
      output.push(line.text + line.ending);
      continue;
    }
    const match = ASSIGNMENT.exec(line.text);
    const rawValue = match?.[4] ?? '';
    const quote = rawValue[0];
    const quoted = quote !== undefined && QUOTES.has(quote);
    if (quoted && !closesQuote(rawValue.slice(1), quote)) openQuote = quote;
    if (match?.[3] !== name) {
      output.push(line.text + line.ending);
      continue;
    }
    replaced = true;
    replacing = openQuote !== undefined;
    const comment = quoted ? '' : (/\s+#.*$/.exec(rawValue)?.[0] ?? '');
    const ending = line.ending || (replacing ? (lines.at(-1)?.ending ?? '') : '');
    output.push(`${match[1] ?? ''}${match[2] ?? ''}${name}=${value}${comment}${ending}`);
  }
  if (openQuote) {
    throw new Error('The env file ends inside a quoted value. Fix it before saving the token.');
  }
  if (replaced) return bom + output.join('');

  const crlf = lines.some((line) => line.ending === '\r\n');
  const newline = crlf ? '\r\n' : '\n';
  const last = lines.at(-1);
  const separator = last && last.ending === '' ? newline : '';
  return `${contents}${separator}${name}=${value}${newline}`;
}

/** Follows a symlinked env file to the file it points to. */
async function resolveEnvTarget(filePath: string): Promise<EnvTarget> {
  if (filePath.trim() === '') throw new Error('Pass a path to --save-env, for example .env.local.');
  const link = await lstat(filePath).catch(() => null);
  if (link?.isSymbolicLink()) {
    const target = await realpath(filePath).catch(() => {
      throw new Error(`${filePath} is a symlink to a file that does not exist.`);
    });
    return resolveEnvTarget(target);
  }
  if (link && !link.isFile()) throw new Error(`${filePath} is not a file.`);
  const directory = dirname(filePath);
  const parent = await stat(directory).catch(() => null);
  if (!parent?.isDirectory()) throw new Error(`The directory ${directory} does not exist.`);
  await access(directory, constants.W_OK).catch(() => {
    throw new Error(`The directory ${directory} is not writable.`);
  });
  if (!link) return { path: filePath, exists: false, mode: 0o600 };
  await access(filePath, constants.R_OK | constants.W_OK).catch(() => {
    throw new Error(`${filePath} is read-only. Make it writable or pick another file.`);
  });
  if (link.nlink > 1) {
    throw new Error(`${filePath} has other hard links, which replacing it would break.`);
  }
  if (typeof process.getuid === 'function' && !isWindows) {
    if (link.uid !== process.getuid()) {
      throw new Error(`${filePath} belongs to another user, so replacing it would change its owner.`);
    }
    const groups = new Set([process.getgid?.(), ...(process.getgroups?.() ?? [])]);
    if (!groups.has(link.gid)) {
      throw new Error(`${filePath} belongs to a group you are not in, so replacing it would change its group.`);
    }
  }
  return { path: filePath, exists: true, mode: link.mode & 0o7777, uid: link.uid, gid: link.gid };
}

async function readEnvFile(target: EnvTarget): Promise<string> {
  return target.exists ? readFile(target.path, 'latin1') : '';
}

function temporaryPath(target: EnvTarget): string {
  return join(dirname(target.path), `${basename(target.path)}.notra-${randomUUID()}.tmp`);
}

/** Creates and removes a file next to the target, so a full or locked directory fails early. */
async function probeDirectory(target: EnvTarget): Promise<void> {
  const probe = temporaryPath(target);
  try {
    await (await open(probe, 'wx', 0o600)).close();
  } finally {
    await rm(probe, { force: true });
  }
}

async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await rename(from, to);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      const busy = isWindows && (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES');
      if (!busy || attempt >= ENV_FILE_RENAME_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
    }
  }
}

async function syncDirectory(directory: string): Promise<void> {
  if (isWindows) return;
  const handle = await open(directory, 'r').catch(() => null);
  await handle?.sync().catch(() => undefined);
  await handle?.close();
}

/**
 * Checks, before any token is issued or rotated, that the env file can be
 * updated: the path resolves to a writable file or a new file in a writable
 * directory, and the file is text this parser can edit.
 */
export async function assertEnvFileWritable(filePath: string): Promise<void> {
  const target = await resolveEnvTarget(filePath);
  upsertEnvValue(await readEnvFile(target), 'NOTRA_ENV_CHECK', 'x');
}

/**
 * Sets one variable in a dotenv file and keeps every other byte. `getValue`
 * runs only after the file is locked and checked, so a token is issued or
 * rotated only when it can be saved, and concurrent runs save their tokens in
 * the order they got them. A symlink is followed to its target. The new
 * contents go to a temporary file in the same directory with the original
 * file's permissions and group (0600 for a new file), are synced and renamed
 * over the target, so a failure leaves the old file whole. When another
 * program changes the file before the rename, the update is redone on the new
 * contents. Returns whether users other than the owner can read the file.
 */
export async function updateEnvFile(
  filePath: string,
  name: string,
  getValue: () => Promise<string>,
): Promise<{ readableByOthers: boolean }> {
  if (!ENV_NAME.test(name)) throw new Error(`Invalid environment variable name: ${name}`);

  const first = await resolveEnvTarget(filePath);
  upsertEnvValue(await readEnvFile(first), name, 'x');
  await probeDirectory(first);
  let compromised: Error | undefined;
  const release = await lock(first.path, {
    ...ENV_FILE_LOCK_OPTIONS,
    lockfilePath: `${first.path}.notra-lock`,
    onCompromised: (error: Error) => { compromised = error; },
  });
  try {
    const value = await getValue();
    if (!SAFE_VALUE.test(value)) throw new Error('The value contains characters an env file would need quoted.');
    for (let attempt = 1; ; attempt++) {
      if (compromised) throw compromised;
      const target = await resolveEnvTarget(filePath);
      const before = target.exists ? await stat(target.path) : null;
      const current = await readEnvFile(target);
      const next = upsertEnvValue(current, name, value);
      const readableByOthers = !isWindows && (target.mode & 0o077) !== 0;
      if (next === current) return { readableByOthers };
      const temporary = temporaryPath(target);
      try {
        const handle = await open(temporary, 'wx', 0o600);
        try {
          await handle.writeFile(next, 'latin1');
          await handle.chmod(target.mode);
          if (target.gid !== undefined && target.gid !== process.getgid?.()) {
            await handle.chown(target.uid ?? -1, target.gid);
          }
          await handle.sync();
        } finally {
          await handle.close();
        }
        const after = await stat(target.path).catch(() => null);
        const unchanged = before
          ? after?.ino === before.ino && after.size === before.size && after.mtimeMs === before.mtimeMs
            && after.ctimeMs === before.ctimeMs && (await readEnvFile(target)) === current
          : after === null;
        if (!unchanged) {
          if (attempt < MAX_ATTEMPTS) continue;
          throw new Error(`${filePath} kept changing while it was being updated.`);
        }
        await renameWithRetry(temporary, target.path);
        await syncDirectory(dirname(target.path));
        return { readableByOthers };
      } finally {
        await rm(temporary, { force: true });
      }
    }
  } finally {
    await release().catch(() => undefined);
  }
}

export function setEnvFileValue(filePath: string, name: string, value: string) {
  return updateEnvFile(filePath, name, async () => value);
}
