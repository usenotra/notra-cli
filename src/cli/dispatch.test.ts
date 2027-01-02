import { expect, test } from 'bun:test';
import { VERSION } from '../constants/version';
import { readCliProcess } from '../utils/cli-test';
import { hasVersionFlag } from '../utils/command-resolution';

function run(...args: string[]) {
  return readCliProcess(Bun.spawn(['bun', 'src/run.ts', ...args], {
    stdin: 'pipe', stdout: 'pipe', stderr: 'pipe',
  }));
}

test('bare topics show the same help as an explicit help request', async () => {
  for (const topic of [['geo'], ['geo', 'scans']]) {
    const result = await run(...topic);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain(`Usage: notra ${topic.join(' ')} <command>`);
    expect(result).toEqual(await run(...topic, '--help'));
  }
});

test('unknown commands still fail and suggest the closest command', async () => {
  const result = await run('posts', 'liss', '--json');
  expect(result.code).toBe(2);
  expect(JSON.parse(result.stdout)).toEqual({ error: 'Unknown command: posts liss', suggestion: 'posts list' });
  expect((await run('geo', '--bogus')).code).toBe(2);
});

test('version works before, between and after command segments', async () => {
  for (const args of [
    ['--version'], ['--json', '--version'], ['geo', '-v'],
    ['--version', 'posts', 'list'], ['posts', '--version', 'list'], ['posts', 'list', '--json', '--version'],
  ]) {
    expect(await run(...args)).toEqual({ code: 0, stdout: `${VERSION}\n`, stderr: '' });
  }
});

test('version tokens can be flag values and positional arguments', async () => {
  expect((await run('api', 'operations', '--search', '--version', '--json')).stdout).toBe('[]\n');
  expect((await run('api', 'operations', '--org', '--version', '--tag', 'missing', '--json')).stdout).toBe('[]\n');
  expect((await run('api', 'operations', '--', '--version')).code).toBe(2);
  expect(hasVersionFlag(['--version', '-v'], { flags: { version: { kind: 'boolean', char: 'v' } } })).toBe(false);
  expect(hasVersionFlag(['-o', '--version'], { flags: { output: { kind: 'string', char: 'o' } } })).toBe(false);
});
