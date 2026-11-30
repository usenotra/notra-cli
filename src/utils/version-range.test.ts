import { expect, test } from 'bun:test';
import { satisfiesRange } from './version-range';

test('exact ranges match only the same version', () => {
  expect(satisfiesRange('7.4.11', '7.4.11')).toBe(true);
  expect(satisfiesRange('7.4.12', '7.4.11')).toBe(false);
});

test('caret ranges follow npm rules', () => {
  expect(satisfiesRange('5.6.2', '^5.3.0')).toBe(true);
  expect(satisfiesRange('6.0.0', '^5.3.0')).toBe(false);
  expect(satisfiesRange('5.2.0', '^5.3.0')).toBe(false);
  expect(satisfiesRange('0.33.9', '^0.33.5')).toBe(true);
  expect(satisfiesRange('0.34.0', '^0.33.5')).toBe(false);
  expect(satisfiesRange('0.0.81', '^0.0.81')).toBe(true);
  expect(satisfiesRange('0.0.82', '^0.0.81')).toBe(false);
});

test('unknown range syntax never matches', () => {
  expect(satisfiesRange('1.2.3', '>=1.0.0')).toBe(false);
  expect(satisfiesRange('1.2.3', 'latest')).toBe(false);
});
