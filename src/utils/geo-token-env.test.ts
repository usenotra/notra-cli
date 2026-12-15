import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveGeoTokenToEnvFile } from './geo-token-env';

let directory: string;
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'notra-geo-token-')); });
afterAll(async () => { if (directory) await rm(directory, { recursive: true, force: true }); });

test('saves the token as NOTRA_GEO_TOKEN', async () => {
  const file = join(directory, '.env.local');
  await saveGeoTokenToEnvFile(file, async () => ({ token: 'ntt_saved', ingestUrl: 'https://ingest.example' }), {
    rotated: false,
  });
  expect(await readFile(file, 'utf8')).toBe('NOTRA_GEO_TOKEN=ntt_saved\n');
});

test('fails without a token in the response', async () => {
  await expect(saveGeoTokenToEnvFile(join(directory, 'empty.env'), async () => ({ token: '' }), { rotated: false }))
    .rejects.toThrow('did not return a tracking token');
});

test('never requests a token when the file cannot be saved', async () => {
  let requested = false;
  const file = join(directory, 'broken.env');
  await writeFile(file, 'A="never closed\n');
  await expect(saveGeoTokenToEnvFile(file, async () => {
    requested = true;
    return { token: 'ntt_unused' };
  }, { rotated: true })).rejects.toThrow('quoted value');
  expect(requested).toBe(false);
});

test('after a rotation, a failed save says not to rotate again and keeps the project', async () => {
  const message = await saveGeoTokenToEnvFile(
    join(directory, 'rotated.env'),
    async () => ({ token: 'has spaces' }),
    { projectId: 'project_1', rotated: true },
  ).then(() => '', (cause: unknown) => (cause as Error).message);
  expect(message).toContain('WAS rotated');
  expect(message).toContain('notra geo traffic token --project project_1 --save-env');
  expect(message).not.toContain('has spaces');
});
