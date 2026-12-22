import { describe, expect, test } from 'bun:test';
import { themeCssProblem } from './theme-css';

describe('themeCssProblem', () => {
  test.each([
    '@import "./other.css";',
    '@plugin "./code.js";',
    '@config "./code.js";',
    String.raw`@\69mport "x.css";`,
    'a { background: url(https://evil.example/x); }',
    'a { background: url(//evil.example/x); }',
    'a { background: image-set("//evil.example/x" 1x); }',
    'a { background: url("/\t/evil.example/x"); }',
    String.raw`a { background: \75 rl(\2f\2f evil.example); }`,
  ])('refuses %s', (css) => {
    expect(themeCssProblem(css)).toBeString();
  });

  test('allows local files, inline files and links in comments', () => {
    expect(themeCssProblem(`
      /* Based on https://example.com */
      @font-face { font-family: Acme; src: url("/fonts/acme.woff2"); }
      @media (width > 40rem) { a { background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>"); } }
    `)).toBeUndefined();
  });
});
