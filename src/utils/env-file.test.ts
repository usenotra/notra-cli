import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setEnvFileValue } from './env-file';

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
