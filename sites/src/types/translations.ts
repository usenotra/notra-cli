/** The same page in another language, or in the current one. */
export interface PageLanguage {
  /** The language tag, like `de`. */
  language: string;
  /** The language's name in itself, like "Deutsch". */
  name: string;
  href: string;
  current: boolean;
  /**
   * True when `href` is this page in that language, false when the page
   * isn't translated and `href` is that language's section home.
   */
  translated: boolean;
}

export interface LanguageSwitcherProps {
  languages: PageLanguage[];
}

export interface FooterProps {
  languages?: PageLanguage[];
}
