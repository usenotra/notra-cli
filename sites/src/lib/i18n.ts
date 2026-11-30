import type { SitePluralKey, SiteStringKey } from "../types/site-strings";
import {
  formatString,
  pluralString,
  siteLanguage,
  siteStrings,
  stringsLanguage,
} from "../utils/site-language";
import { config } from "./params";

/** The language tag of every page, from blog.json's `language`. */
export const language = siteLanguage(config);

export const strings = siteStrings(language);

/** The language of `strings`, whose plural rules pick their forms. */
export const pluralLanguage = stringsLanguage(language);

/** The theme's text for `key` in the site's language, with placeholders filled. */
export function t(
  key: SiteStringKey,
  values: Record<string, string | number> = {}
): string {
  return formatString(strings[key], values);
}

/** The theme's text for a count in the site's language. */
export function tCount(
  key: SitePluralKey,
  count: number,
  values: Record<string, string | number> = {}
): string {
  return pluralString(pluralLanguage, strings[key], count, values);
}
