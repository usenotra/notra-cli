import { expect, test } from 'bun:test';
import Conf from 'conf';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONFIG_SCHEMA } from './config';
import type { ConfigSchema } from '../types/config';

test('the bundled config schema passes Ajv schema validation', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'notra-schema-'));
  try {
    const store = new Conf<ConfigSchema>({ cwd, schema: CONFIG_SCHEMA });
    expect(store.store).toEqual({});
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
