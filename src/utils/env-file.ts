import { randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import { access, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Fails before any remote change when the env file can't be written. */
export async function assertEnvFileWritable(filePath: string): Promise<void> {
  if (filePath.trim() === '') throw new Error('Pass a path to --env-file, for example .env.local.');
  const directory = dirname(filePath);
  const info = await stat(directory).catch(() => null);
  if (!info?.isDirectory()) throw new Error(`The directory ${directory} does not exist.`);
  await access(directory, constants.W_OK).catch(() => {
    throw new Error(`The directory ${directory} is not writable.`);
  });
  const existing = await stat(filePath).catch(() => null);
  if (existing && !existing.isFile()) throw new Error(`${filePath} is not a file.`);
}

/**
 * Sets one variable in a dotenv file: replaces its line when the file has one
 * (with or without `export`), otherwise appends it. Other lines stay as they
 * are. The new contents go to a private temporary file that replaces the old
 * one, so a failed write leaves the file untouched and the result is readable
 * by its owner only.
 */
export async function setEnvFileValue(filePath: string, name: string, value: string): Promise<void> {
  if (!ENV_NAME.test(name)) throw new Error(`Invalid environment variable name: ${name}`);
  if (/[\r\n]/.test(value)) throw new Error('Environment values cannot contain line breaks.');

  let current = '';
  try {
    current = await readFile(filePath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const line = `${name}=${value}`;
  const pattern = new RegExp(`^(?:export\\s+)?${name}\\s*=`);
  const lines = current === '' ? [] : current.replace(/\r?\n$/, '').split(/\r?\n/);
  let replaced = false;
  const next = lines.map((existing) => {
    if (!pattern.test(existing)) return existing;
    replaced = true;
    return line;
  });
  if (!replaced) next.push(line);

  const temporary = join(dirname(filePath), `.${randomUUID()}.env.tmp`);
  try {
    await writeFile(temporary, `${next.join('\n')}\n`, { flag: 'wx', mode: 0o600 });
    await rename(temporary, filePath);
  } finally {
    await rm(temporary, { force: true });
  }
}
