import { expect, test } from 'bun:test';
import { cliCommand } from './cli-command';

test.each([
  ['/Users/a/.npm/_npx/1a2b/node_modules/notra/dist/run.js', 'npx notra'],
  ['C:\\Users\\a\\AppData\\Local\\npm-cache\\_npx\\1a2b\\node_modules\\notra\\dist\\run.js', 'npx notra'],
  ['/private/tmp/bunx-501-notra@latest/node_modules/notra/dist/run.js', 'bunx notra'],
  ['/Users/a/Library/Caches/pnpm/dlx/1a2b/node_modules/notra/dist/run.js', 'pnpm dlx notra'],
  ['/private/tmp/xfs-1a2b/dlx-123/node_modules/notra/dist/run.js', 'yarn dlx notra'],
  ['/usr/local/lib/node_modules/notra/dist/run.js', 'notra'],
])('%s runs again as %s', (entry, command) => {
  expect(cliCommand(entry, {})).toBe(command);
});

test('a project install started with npx runs again with npx', () => {
  expect(cliCommand('/repo/node_modules/notra/dist/run.js', { npm_command: 'exec' })).toBe('npx notra');
});

test('a project install started with bunx runs again with bunx', () => {
  const env = { npm_command: 'exec', npm_config_user_agent: 'bun/1.4.5 npm/? node/v26.3.0' };
  expect(cliCommand('/repo/node_modules/notra/dist/run.js', env)).toBe('bunx notra');
});
