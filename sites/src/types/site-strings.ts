import type { SITE_UI_LANGUAGES } from "../constants/site-strings";

/** A language the theme ships its own text in. */
export type SiteUiLanguage = (typeof SITE_UI_LANGUAGES)[number];

/** Text that depends on a count; `{count}` is replaced with the number. */
export interface SitePlural {
  one: string;
  other: string;
}

/**
 * The theme's own text in one language. `{name}` placeholders are filled in
 * by `formatString`; plurals are picked with the language's plural rules.
 */
export interface SiteStrings {
  blog: string;
  changelog: string;
  skipToContent: string;
  sections: string;
  mainNavigation: string;
  menu: string;
  language: string;
  theme: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  dismissAnnouncement: string;
  privacySettings: string;
  reportAbuse: string;
  poweredBy: string;
  rssFeed: string;
  tags: string;
  categories: string;
  allCategories: string;
  searchPosts: string;
  clearSearch: string;
  searchPlaceholder: string;
  noPostsInCategory: string;
  noPostsMatchSearch: string;
  /** A filter whose only match is the post shown large above the category bar. */
  onlyFeaturedMatches: string;
  onlyFeaturedMatchesOther: string;
  postsFound: SitePlural;
  noPostsYet: string;
  followRss: string;
  firstPostSoon: string;
  nothingShipped: string;
  firstUpdateSoon: string;
  featured: string;
  draft: string;
  published: string;
  updated: string;
  lastEdited: string;
  minRead: string;
  onThisPage: string;
  tocSections: SitePlural;
  /** Joins the last two names of a list, with spaces, like " and ". */
  listAnd: string;
  authorsAndMore: SitePlural;
  writtenBy: string;
  copyPage: string;
  copyArticle: string;
  copied: string;
  copiedAsMarkdown: string;
  copyFailed: string;
  copyCode: string;
  copyCodeFailed: string;
  pageActions: string;
  morePageActions: string;
  openIn: string;
  openInAssistant: string;
  viewAsMarkdown: string;
  assistantPrompt: string;
  backTo: string;
  backToBlog: string;
  morePosts: string;
  relatedPosts: string;
  previous: string;
  next: string;
  previousEntry: string;
  nextEntry: string;
  changelogEntries: string;
  allTags: string;
  everyTag: string;
  taggedWith: string;
  posts: SitePlural;
  updates: SitePlural;
  postsBy: string;
  pageNotFound: string;
  pageMissing: string;
  pageMissingHint: string;
  calloutNote: string;
  calloutInfo: string;
  calloutTip: string;
  calloutCheck: string;
  calloutWarning: string;
  calloutDanger: string;
  chartNumbers: string;
  chartSource: string;
}

export type SiteStringKey = {
  [K in keyof SiteStrings]: SiteStrings[K] extends string ? K : never;
}[keyof SiteStrings];

export type SitePluralKey = {
  [K in keyof SiteStrings]: SiteStrings[K] extends SitePlural ? K : never;
}[keyof SiteStrings];
