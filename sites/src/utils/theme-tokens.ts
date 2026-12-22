import type { SiteResolvedTheme } from "@notra/sites-core/types/site-themes";

// Page colors go through --notra-*, which blog.json's background.color also sets.
const PAGE_TOKENS = new Set(["background", "card", "muted"]);

function declarations(tokens: Record<string, string> | undefined): string[] {
  return Object.entries(tokens ?? {}).map(([name, value]) =>
    PAGE_TOKENS.has(name) ? `--notra-${name}: ${value}` : `--${name}: ${value}`
  );
}

/**
 * CSS for a theme's tokens, empty without a theme. Colors use html.dark and
 * html:not(.dark), which beat the defaults in global.css and lose to
 * blog.json's colors in themeStyle().
 */
export function themeTokenStyle(theme: SiteResolvedTheme | undefined): string {
  if (!theme) {
    return "";
  }
  const { tokens } = theme;
  const rules: string[] = [];
  const light = declarations(tokens.light);
  const dark = declarations(tokens.dark);
  const root: string[] = [];
  if (tokens.fonts?.body) {
    root.push(`--font-body: ${tokens.fonts.body}`);
  }
  if (tokens.fonts?.heading) {
    root.push(`--font-heading: ${tokens.fonts.heading}`);
  }
  if (tokens.fonts?.code) {
    root.push(`--font-code: ${tokens.fonts.code}`);
  }
  if (tokens.headingWeight) {
    root.push(`--font-heading-weight: ${tokens.headingWeight}`);
  }
  if (root.length > 0) {
    rules.push(`html[data-notra-theme]{${root.join(";")}}`);
  }
  if (light.length > 0) {
    rules.push(`html:not(.dark){${light.join(";")}}`);
  }
  if (dark.length > 0) {
    rules.push(`html.dark{${dark.join(";")}}`);
  }
  return rules.join("").replaceAll("<", "\\3c ");
}
