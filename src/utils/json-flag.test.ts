import { expect, test } from 'bun:test';
import { hasJsonFlag } from './json-flag';

test('--json counts as a flag only when it is on and before --', () => {
  expect(hasJsonFlag(['posts', 'list', '--json'])).toBe(true);
  expect(hasJsonFlag(['posts', 'list', '--json=true', '--', 'x'])).toBe(true);
  expect(hasJsonFlag(['posts', 'list', '--json=false'])).toBe(false);
  expect(hasJsonFlag(['posts', 'get', '--', '--json'])).toBe(false);
});
