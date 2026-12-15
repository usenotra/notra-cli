import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveGeoTokenToEnvFile } from './geo-token-env';

let directory: string;
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'notra-geo-token-')); });
afterAll(async () => { if (directory) await rm(directory, { recursive: true, force: true }); });

test('saves the token as NOTRA_GEO_TOKEN', async () => {
  const file = join(directory, '.env.local');
  await saveGeoTokenToEnvFile({ token: 'ntt_saved', ingestUrl: 'https://ingest.example' }, file);
  expect(await readFile(file, 'utf8')).toBe('NOTRA_GEO_TOKEN=ntt_saved\n');
});

test('fails without a token in the response', async () => {
  await expect(saveGeoTokenToEnvFile({ token: '' }, join(directory, 'empty.env')))
    .rejects.toThrow('did not return a tracking token');
});

test('explains how to recover when the file cannot be written', async () => {
  const message = await saveGeoTokenToEnvFile(
    { token: 'ntt_lost' },
    join(directory, 'missing', '.env'),
    'project_1',
  ).then(() => '', (cause: unknown) => (cause as Error).message);
  expect(message).toContain('notra geo traffic token --project project_1 --env-file');
  expect(message).not.toContain('ntt_lost');
});
