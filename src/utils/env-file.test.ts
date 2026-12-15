import { afterAll, beforeAll, expect, test } from 'bun:test';
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertEnvFileWritable, setEnvFileValue } from './env-file';

let directory: string;
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'notra-env-')); });
afterAll(async () => { if (directory) await rm(directory, { recursive: true, force: true }); });

test('creates a missing file readable by its owner only', async () => {
  const file = join(directory, 'new.env');
  await setEnvFileValue(file, 'NOTRA_GEO_TOKEN', 'ntt_one');
  expect(await readFile(file, 'utf8')).toBe('NOTRA_GEO_TOKEN=ntt_one\n');
  if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600);
});

test('replaces the existing line and keeps every other line', async () => {
  const file = join(directory, 'existing.env');
  await writeFile(file, '# comment\nexport NOTRA_GEO_TOKEN=old\nOTHER=1\nNOTRA_GEO_TOKEN_X=keep');
  await setEnvFileValue(file, 'NOTRA_GEO_TOKEN', 'ntt_two');
  expect(await readFile(file, 'utf8')).toBe(
    '# comment\nNOTRA_GEO_TOKEN=ntt_two\nOTHER=1\nNOTRA_GEO_TOKEN_X=keep\n',
  );
});

test('appends when the variable is missing', async () => {
  const file = join(directory, 'append.env');
  await writeFile(file, 'OTHER=1\n');
  await setEnvFileValue(file, 'NOTRA_GEO_TOKEN', 'ntt_three');
  expect(await readFile(file, 'utf8')).toBe('OTHER=1\nNOTRA_GEO_TOKEN=ntt_three\n');
});

test('refuses values that would add lines', async () => {
  await expect(setEnvFileValue(join(directory, 'bad.env'), 'NOTRA_GEO_TOKEN', 'a\nB=c'))
    .rejects.toThrow('line breaks');
});

test('restricts an existing readable file to its owner and leaves no temporary file', async () => {
  const parent = join(directory, 'existing-mode');
  await mkdir(parent);
  const file = join(parent, '.env');
  await writeFile(file, 'OTHER=1\n', { mode: 0o644 });
  await chmod(file, 0o644);
  await setEnvFileValue(file, 'NOTRA_GEO_TOKEN', 'ntt_four');
  expect(await readFile(file, 'utf8')).toBe('OTHER=1\nNOTRA_GEO_TOKEN=ntt_four\n');
  if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600);
  expect(await readdir(parent)).toEqual(['.env']);
});

test('a failed write keeps the existing file', async () => {
  const parent = join(directory, 'failed-write');
  await mkdir(parent);
  const file = join(parent, '.env');
  await writeFile(file, 'KEEP=1\n');
  await chmod(parent, 0o500);
  try {
    await expect(setEnvFileValue(file, 'NOTRA_GEO_TOKEN', 'ntt_five')).rejects.toThrow();
  } finally {
    await chmod(parent, 0o700);
  }
  expect(await readFile(file, 'utf8')).toBe('KEEP=1\n');
});

test('checks the destination before any token is issued', async () => {
  await expect(assertEnvFileWritable('')).rejects.toThrow('Pass a path');
  await expect(assertEnvFileWritable(join(directory, 'missing', '.env'))).rejects.toThrow('does not exist');
  await expect(assertEnvFileWritable(directory)).rejects.toThrow('is not a file');
  await assertEnvFileWritable(join(directory, 'fresh.env'));
});
