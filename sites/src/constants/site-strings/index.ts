import type { SiteStrings, SiteUiLanguage } from "../../types/site-strings";
import { DE_STRINGS } from "./de";
import { EN_STRINGS } from "./en";
import { ES_STRINGS } from "./es";
import { FR_STRINGS } from "./fr";
import { IT_STRINGS } from "./it";
import { NL_STRINGS } from "./nl";
import { PT_STRINGS } from "./pt";

/** Languages the theme has its own text in. Others fall back to English. */
export const SITE_UI_LANGUAGES = [
  "en",
  "de",
  "es",
  "fr",
  "it",
  "nl",
  "pt",
] as const;

export const SITE_STRINGS: Record<SiteUiLanguage, SiteStrings> = {
  en: EN_STRINGS,
  de: DE_STRINGS,
  es: ES_STRINGS,
  fr: FR_STRINGS,
  it: IT_STRINGS,
  nl: NL_STRINGS,
  pt: PT_STRINGS,
};

/** The language a site is in when blog.json sets none. */
export const SITE_DEFAULT_LANGUAGE = "en";

export const STRING_PLACEHOLDER = /\{(\w+)\}/g;
