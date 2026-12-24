import { expect, test } from 'bun:test';
import { lineDiff } from './line-diff';

test('equal texts have no diff', () => {
  expect(lineDiff('a\nb', 'a\nb')).toEqual([]);
});

test('changed lines come with context and leave out the rest', () => {
  const lines = Array.from({ length: 9 }, (_, index) => String(index));
  expect(lineDiff(lines.join('\n'), lines.join('\n').replace('4', 'x')))
    .toEqual(['…', '  2', '  3', '- 4', '+ x', '  5', '  6', '…']);
});

test('added and dropped lines keep the lines around them', () => {
  expect(lineDiff('a\nb\nc', 'a\nc\nd')).toEqual(['  a', '- b', '  c', '+ d']);
});

test('huge changes stay fast', () => {
  const text = (word: string) => Array.from({ length: 20_000 }, (_, index) => `${word}${index}`).join('\n');
  expect(lineDiff(text('a'), text('b'))).toHaveLength(40_000);
});
