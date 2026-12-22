import {
  THEME_CSS_BLOCKED_AT_RULES,
  THEME_CSS_COMMENT_OR_TEXT,
  THEME_CSS_DATA_URL,
  THEME_CSS_ESCAPE,
  THEME_CSS_REMOTE,
} from '../constants/themes';

/**
 * Why a theme's CSS can't be installed, if there is a reason. A theme only styles
 * the site: it may not load other files at build time (Tailwind's `@plugin` and
 * `@config` run code) or make visitors' browsers call another host.
 */
export function themeCssProblem(css: string): string | undefined {
  const plain = css
    .replace(THEME_CSS_COMMENT_OR_TEXT, (match) =>
      match.startsWith('/*') || THEME_CSS_DATA_URL.test(match) ? ' ' : match)
    .replace(THEME_CSS_ESCAPE, (_match, hex?: string, char?: string) => {
      if (!hex) return char ?? '';
      const code = Number.parseInt(hex, 16);
      return String.fromCodePoint(code <= 0x10ffff ? code : 0xfffd);
    });
  const rule = THEME_CSS_BLOCKED_AT_RULES.exec(plain)?.[1];
  if (rule) return `uses @${rule.toLowerCase()}, which themes can't use`;
  // Browsers drop tabs and line breaks inside a URL.
  return THEME_CSS_REMOTE.test(plain.replace(/[\t\n\r\f]/g, '')) ? 'loads a file from another website' : undefined;
}
