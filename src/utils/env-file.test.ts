import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { chmod, link, lstat, mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertEnvFileWritable, setEnvFileValue, upsertEnvValue } from './env-file';

const KEY = 'NOTRA_GEO_TOKEN';
const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
const posixOnly = process.platform === 'win32' || isRoot ? test.skip : test;

let directory: string;
beforeAll(async () => { directory = await mkdtemp(join(tmpdir(), 'notra-env-')); });
afterAll(async () => { if (directory) await rm(directory, { recursive: true, force: true }); });

async function scratch(name: string) {
  const parent = join(directory, name);
  await mkdir(parent);
  return parent;
}

describe('upsertEnvValue', () => {
  test.each([
    ['an empty file', '', `${KEY}=new\n`],
    ['a file without a trailing newline', 'A=1', `A=1\n${KEY}=new\n`],
    ['a file with a trailing newline', 'A=1\n', `A=1\n${KEY}=new\n`],
    ['a file ending in a blank line', 'A=1\n\n', `A=1\n\n${KEY}=new\n`],
    ['a CRLF file', 'A=1\r\nB=2\r\n', `A=1\r\nB=2\r\n${KEY}=new\r\n`],
    ['a CRLF file without a trailing newline', 'A=1\r\nB=2', `A=1\r\nB=2\r\n${KEY}=new\r\n`],
  ])('appends to %s', (_, before, after) => {
    expect(upsertEnvValue(before, KEY, 'new')).toBe(after);
  });

  test.each([
    ['a plain line', `A=1\n${KEY}=old\nB=2\n`, `A=1\n${KEY}=new\nB=2\n`],
    ['an export line', `export ${KEY}="old"\n`, `export ${KEY}=new\n`],
    ['an indented line with spaces', `  ${KEY} = old # note\n`, `  ${KEY}=new # note\n`],
    ['a CRLF line', `A=1\r\n${KEY}=old\r\nB=2\r\n`, `A=1\r\n${KEY}=new\r\nB=2\r\n`],
    ['the last line without a newline', `A=1\n${KEY}=old`, `A=1\n${KEY}=new`],
    ['every duplicate', `${KEY}=a\nB=2\n${KEY}=b\n`, `${KEY}=new\nB=2\n${KEY}=new\n`],
    ['a quoted multiline value', `A=1\n${KEY}="old\nstill old"\nB=2\n`, `A=1\n${KEY}=new\nB=2\n`],
  ])('replaces %s in place', (_, before, after) => {
    expect(upsertEnvValue(before, KEY, 'new')).toBe(after);
  });

  test('leaves our key alone inside another multiline value and comments', () => {
    const before = `CERT="-----BEGIN-----\n${KEY}=not-a-line\n-----END-----"\n# ${KEY}=commented\n`;
    expect(upsertEnvValue(before, KEY, 'new')).toBe(`${before}${KEY}=new\n`);
  });

  test('does not touch keys that only share a prefix', () => {
    expect(upsertEnvValue(`${KEY}_OLD=1\nX${KEY}=2\n`, KEY, 'new'))
      .toBe(`${KEY}_OLD=1\nX${KEY}=2\n${KEY}=new\n`);
  });

  test('treats backslashes in single quotes as literal', () => {
    expect(upsertEnvValue(`A='C:\\'\n${KEY}=old\nB='x'\n`, KEY, 'new')).toBe(`A='C:\\'\n${KEY}=new\nB='x'\n`);
  });

  test('replaces our key on the first line after a UTF-8 byte order mark', () => {
    expect(upsertEnvValue(`\xef\xbb\xbf${KEY}=old\nA=1\n`, KEY, 'new')).toBe(`\xef\xbb\xbf${KEY}=new\nA=1\n`);
  });

  test('keeps a trailing comment on an unquoted value', () => {
    expect(upsertEnvValue(`${KEY}=old # from the dashboard\n`, KEY, 'new')).toBe(`${KEY}=new # from the dashboard\n`);
  });

  test.each([
    ['UTF-16', '\xff\xfeA\x00=\x001\x00'],
    ['NUL bytes', 'A=1\x00\n'],
    ['a lone carriage return', `${KEY}=old\r\r\nA=1\n`],
  ])('refuses a file with %s', (_, before) => {
    expect(() => upsertEnvValue(before, KEY, 'new')).toThrow();
  });

  test('refuses a file that ends inside a quoted value', () => {
    expect(() => upsertEnvValue('A="never closed\nB=2\n', KEY, 'new')).toThrow('quoted value');
  });

  test('keeps every other byte of a large real-world file', () => {
    const others = Array.from({ length: 25 }, (_, index) => `KEY_${index}=value_${index}`);
    const before = [
      '# Database',
      ...others.slice(0, 10),
      '',
      'export QUOTED="a b # not a comment"',
      "SINGLE='x=y'",
      'PRIVATE_KEY="-----BEGIN KEY-----',
      'abc',
      '-----END KEY-----"',
      ...others.slice(10),
      'UNICODE=grüße',
      '\tTABBED=1',
      '',
    ].join('\r\n');
    const after = upsertEnvValue(before, KEY, 'new');
    expect(after.startsWith(before)).toBe(true);
    expect(after.slice(before.length)).toBe(`${KEY}=new\r\n`);
  });
});

describe('setEnvFileValue', () => {
  test('creates a missing file readable by its owner only', async () => {
    const file = join(await scratch('missing'), '.env');
    expect(await setEnvFileValue(file, KEY, 'ntt_one')).toEqual({ readableByOthers: false });
    expect(await readFile(file, 'utf8')).toBe(`${KEY}=ntt_one\n`);
    if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600);
  });

  test('keeps non-UTF-8 bytes and the file mode, and reports a readable file', async () => {
    const parent = await scratch('bytes');
    const file = join(parent, '.env');
    const before = Buffer.concat([Buffer.from('LATIN='), Buffer.from([0xe9, 0xff]), Buffer.from('\nA=1\n')]);
    await writeFile(file, before);
    await chmod(file, 0o640);
    const beforeGid = (await stat(file)).gid;
    expect(await setEnvFileValue(file, KEY, 'ntt_two')).toEqual({ readableByOthers: process.platform !== 'win32' });
    if (process.platform !== 'win32') expect((await stat(file)).gid).toBe(beforeGid);
    expect(await readFile(file)).toEqual(Buffer.concat([before, Buffer.from(`${KEY}=ntt_two\n`)]));
    if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o640);
    expect(await readdir(parent)).toEqual(['.env']);
  });

  test('running twice does not touch the file the second time', async () => {
    const file = join(await scratch('twice'), '.env');
    await writeFile(file, 'A=1\r\n');
    await setEnvFileValue(file, KEY, 'ntt_same');
    const once = await stat(file);
    await setEnvFileValue(file, KEY, 'ntt_same');
    const twice = await stat(file);
    expect(await readFile(file, 'utf8')).toBe(`A=1\r\n${KEY}=ntt_same\r\n`);
    expect([twice.ino, twice.mtimeMs]).toEqual([once.ino, once.mtimeMs]);
  });

  test('concurrent runs keep every other line and leave one value', async () => {
    const parent = await scratch('concurrent');
    const file = join(parent, '.env');
    const before = Array.from({ length: 30 }, (_, index) => `K${index}=${index}`).join('\n');
    await writeFile(file, before);
    await Promise.all(Array.from({ length: 8 }, (_, index) => setEnvFileValue(file, KEY, `ntt_${index}`)));
    const after = await readFile(file, 'utf8');
    expect(after.startsWith(`${before}\n${KEY}=ntt_`)).toBe(true);
    expect(after.match(new RegExp(`^${KEY}=`, 'gm'))).toHaveLength(1);
    expect((await readdir(parent)).sort()).toEqual(['.env']);
  });

  posixOnly('writes through a symlink and keeps the link', async () => {
    const parent = await scratch('symlink');
    const target = join(parent, 'shared.env');
    const linkPath = join(parent, '.env');
    await writeFile(target, 'A=1\n');
    await symlink('shared.env', linkPath);
    await setEnvFileValue(linkPath, KEY, 'ntt_link');
    expect((await lstat(linkPath)).isSymbolicLink()).toBe(true);
    expect(await readFile(target, 'utf8')).toBe(`A=1\n${KEY}=ntt_link\n`);
  });

  posixOnly('a failed write keeps the existing file', async () => {
    const parent = await scratch('failed-write');
    const file = join(parent, '.env');
    await writeFile(file, 'KEEP=1\n');
    await chmod(parent, 0o500);
    try {
      await expect(setEnvFileValue(file, KEY, 'ntt_five')).rejects.toThrow('not writable');
    } finally {
      await chmod(parent, 0o700);
    }
    expect(await readFile(file, 'utf8')).toBe('KEEP=1\n');
  });

  test('refuses values that would need quoting', async () => {
    await expect(setEnvFileValue(join(directory, 'bad.env'), KEY, 'a\nB=c')).rejects.toThrow('quoted');
    await expect(setEnvFileValue(join(directory, 'bad.env'), KEY, 'a b')).rejects.toThrow('quoted');
  });
});

describe('assertEnvFileWritable', () => {
  test('rejects destinations it could not update', async () => {
    const parent = await scratch('assert');
    await expect(assertEnvFileWritable('')).rejects.toThrow('Pass a path');
    await expect(assertEnvFileWritable(join(parent, 'missing', '.env'))).rejects.toThrow('does not exist');
    await expect(assertEnvFileWritable(parent)).rejects.toThrow('is not a file');
    const broken = join(parent, 'broken.env');
    await writeFile(broken, 'A="open\n');
    await expect(assertEnvFileWritable(broken)).rejects.toThrow('quoted value');
    const original = join(parent, 'original.env');
    await writeFile(original, 'A=1\n');
    await link(original, join(parent, 'hardlink.env'));
    await expect(assertEnvFileWritable(original)).rejects.toThrow('hard links');
    await assertEnvFileWritable(join(parent, 'fresh.env'));
  });

  posixOnly('rejects a read-only file and a dangling symlink', async () => {
    const parent = await scratch('assert-posix');
    const readOnly = join(parent, 'readonly.env');
    await writeFile(readOnly, 'A=1\n');
    await chmod(readOnly, 0o400);
    await expect(assertEnvFileWritable(readOnly)).rejects.toThrow('read-only');
    await symlink('nowhere.env', join(parent, 'dangling.env'));
    await expect(assertEnvFileWritable(join(parent, 'dangling.env'))).rejects.toThrow('does not exist');
  });
});
