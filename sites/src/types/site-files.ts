import type { SITE_SLOT_NAMES } from "@notra/sites-core/constants/site-layout";

import type { AuthorSocialKind } from "./authors";
import type { PageLanguage } from "./translations";

export type SlotName = (typeof SITE_SLOT_NAMES)[number];

export interface SiteMdxModule {
  default: (props: Record<string, unknown>) => unknown;
}

export interface SlotSite {
  name: string;
  description?: string;
}

export interface SlotArea {
  id: "blog" | "changelog";
  title: string;
  description?: string;
  url: string;
  /** Root-relative path on the serving host, like `/blog`, built like the theme's own links. */
  path: string;
}

export interface SlotPost {
  title: string;
  description?: string;
  date: string;
  tags: string[];
  authors: { name: string; title?: string; url?: string }[];
  url: string;
  path: string;
}

export interface SlotAuthor {
  id: string;
  name: string;
  title?: string;
  bio?: string;
  /** The avatar as the theme's own `<img>` loads it. */
  avatar?: string;
  /** The author's own website. */
  url?: string;
  /** The author page's full address. */
  href: string;
  /** The author page without the domain, like `area.path`. */
  path: string;
  socials: { kind: AuthorSocialKind; url: string; label: string }[];
  postCount: number;
}

export interface SlotChangelogEntry {
  title: string;
  version?: string;
  date: string;
  url: string;
  path: string;
}

/** Data every slot gets; a slot's own data (like `before-footer`'s `area` id) takes precedence. */
export interface SlotCommonData {
  site: SlotSite;
  area: SlotArea;
  /** The page's language tag, like `en` or, on a translation, `de`. */
  language: string;
  posts: SlotPost[];
}

/** The kind of page being rendered, passed to header.mdx, footer.mdx and page-wide slots. */
export type SitePageKind = "index" | "entry" | "author" | "tag" | "not-found";

export interface SitePageContext {
  page: SitePageKind;
  area: "blog" | "changelog";
  path: string;
  /** The page's language tag, like `en` or, on a translation, `de`. */
  language: string;
  /** This page in each language of the site, empty without translations. */
  languages: PageLanguage[];
}

export interface CustomChromeProps {
  part: "header" | "footer";
  context: SitePageContext;
}

export interface SiteSlotProps {
  name: SlotName;
  data?: Record<string, unknown>;
  class?: string;
}
