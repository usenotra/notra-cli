import type { SiteConfig } from "@notra/sites-core/types/site-config";

import {
  SITE_DEFAULT_LANGUAGE,
  SITE_STRINGS,
  SITE_UI_LANGUAGES,
  STRING_PLACEHOLDER,
} from "../constants/site-strings";
import type {
  SitePlural,
  SiteStrings,
  SiteUiLanguage,
} from "../types/site-strings";

/** The language tag a site's pages are in: blog.json's `language`, else English. */
export function siteLanguage(config: Pick<SiteConfig, "language">): string {
  return config.language ?? SITE_DEFAULT_LANGUAGE;
}

function isUiLanguage(language: string): language is SiteUiLanguage {
  return (SITE_UI_LANGUAGES as readonly string[]).includes(language);
}

/**
 * The language the theme's text is in for a tag: `pt-BR` uses Portuguese,
 * a language without its own text English. Plurals follow this language.
 */
export function stringsLanguage(language: string): SiteUiLanguage {
  const base = new Intl.Locale(language).language;
  return isUiLanguage(base) ? base : SITE_DEFAULT_LANGUAGE;
}

/** The theme's text for a language tag. */
export function siteStrings(language: string): SiteStrings {
  return SITE_STRINGS[stringsLanguage(language)];
}

/** Fills `{name}` placeholders; unknown ones stay as written. */
export function formatString(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(STRING_PLACEHOLDER, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

/** The text for a count, picked with the language's plural rules. */
export function pluralString(
  language: string,
  plural: SitePlural,
  count: number,
  values: Record<string, string | number> = {}
): string {
  const form = new Intl.PluralRules(language).select(count);
  return formatString(form === "one" ? plural.one : plural.other, {
    ...values,
    count: count.toLocaleString(language),
  });
}

/**
 * The text before and after a placeholder, for wrapping the value in markup
 * like `<time>`. Without the placeholder, the value goes after the text.
 */
export function splitString(
  template: string,
  key: string
): [before: string, after: string] {
  const marker = `{${key}}`;
  const index = template.indexOf(marker);
  return index === -1
    ? [`${template} `, ""]
    : [template.slice(0, index), template.slice(index + marker.length)];
}

/** Open Graph's `language_TERRITORY` form, like `de_DE` for `de`. */
export function ogLocale(language: string): string {
  const locale = new Intl.Locale(language).maximize();
  return locale.region
    ? `${locale.language}_${locale.region}`
    : locale.language;
}

/** A language's name in itself, like "Deutsch" for `de`, or the tag when unknown. */
export function languageName(tag: string): string {
  try {
    const name = new Intl.DisplayNames([tag], { type: "language" }).of(tag);
    return name ? name.charAt(0).toLocaleUpperCase(tag) + name.slice(1) : tag;
  } catch {
    return tag;
  }
}

/** Whether a language is written right to left, like Arabic or Hebrew. */
export function textDirection(tag: string): "ltr" | "rtl" {
  try {
    const locale = new Intl.Locale(tag) as Intl.Locale & {
      getTextInfo?: () => { direction?: string };
      textInfo?: { direction?: string };
    };
    const info = locale.getTextInfo?.() ?? locale.textInfo;
    return info?.direction === "rtl" ? "rtl" : "ltr";
  } catch {
    return "ltr";
  }
}
