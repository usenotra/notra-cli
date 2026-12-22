import type {
  C15T_HOST_STORAGE_KEY,
  C15T_SCRIPT_CATEGORIES,
} from "@notra/sites-core/constants/integrations";
import type { SiteMounts } from "@notra/sites-core/types/deployment";
import type { SiteConfig } from "@notra/sites-core/types/site-config";
import type {
  SiteC15t,
  SiteDatabuddy,
  SiteHeadScript,
} from "@notra/sites-core/types/site-integrations";
import type { SiteResolvedTheme } from "@notra/sites-core/types/site-themes";

import type { FontFallback } from "./theme";

/** Everything the theme's signup form needs, resolved by the compiler. */
export interface SiteNewsletterForm {
  action: string;
  language: string;
  honeypot: string;
  emailMaxLength: number;
  heading: string;
  text: string;
  emailLabel: string;
  subscribe: string;
  messages: Record<
    "sent" | "invalid" | "limited" | "unavailable" | "error",
    string
  >;
}

export interface SiteConsentAnalytics {
  capless?: { key: string; scriptUrl: string };
  databuddy?: {
    clientId: string;
    scriptUrl?: string;
    apiUrl?: string;
    replay?: SiteDatabuddy["replay"];
    options: Record<string, unknown>;
  };
  datafast?: { src: string; attributes: Record<string, string> };
  gtag?: { id: string };
  onedollarstats?: { src: string; attributes: Record<string, string> };
  posthog?: { id: string; apiHost: string; disableSessionRecording: boolean };
  plausible?: { domain: string; scriptUrl?: string };
  rybbit?: { src: string; attributes: Record<string, string> };
  simpleAnalytics?: { src: string; attributes: Record<string, string> };
  umami?: { websiteId: string; scriptUrl?: string; hostUrl?: string };
}

interface SiteConsentCustomScript {
  fileName: string;
  category: (typeof C15T_SCRIPT_CATEGORIES)[number];
}

interface SiteConsentOptions {
  ui: "react";
  colorScheme: "none";
  presentation: Pick<SiteC15t, "prompt" | "preferences">;
  legalLinks?: SiteC15t["legalLinks"];
  i18n?: { locale: NonNullable<SiteC15t["locale"]>; detectLanguage: false };
  storageConfig: {
    defaultDomain?: string;
    defaultExpiryDays?: number;
    storageKey?: typeof C15T_HOST_STORAGE_KEY;
  };
  consentCategories?: string[];
  disableAnimation?: boolean;
  theme: {
    colors: Record<string, string>;
    dark: Record<string, string>;
    typography: { fontFamily: string };
    radius: { sm: string; md: string; lg: string };
    shadows: { sm: string; md: string; lg: string };
  };
}

export interface SiteConsentParams {
  backendURL: string | null;
  devTools: boolean;
  hideBranding: boolean;
  analytics: SiteConsentAnalytics | null;
  scripts: SiteConsentCustomScript[];
  options: SiteConsentOptions;
}

/** A section built in one language: the site's own, or a translation. */
export interface BuildUnit {
  area: "blog" | "changelog";
  mount: string;
  /** The language tag, like `de` or `pt-BR`. */
  language: string;
  /** The URL segment of a translation, like `pt-br`; absent for the site's language. */
  segment?: string;
}

/** A translated page, for hreflang links, the language switcher and the sitemap. */
export interface BuildTranslatedPage {
  area: "blog" | "changelog";
  slug: string;
  language: string;
  segment: string;
  /** YYYY-MM-DD of the translation's `updated`, else the original's date. */
  lastModified: string;
  /** Listed and indexed: not a draft, hidden or noindex. */
  indexable: boolean;
  /** Reachable at its URL but not listed, like its original. */
  hidden: boolean;
}

export interface BuildTranslations {
  /** Every built section in every language, the site's own first. */
  units: BuildUnit[];
  pages: BuildTranslatedPage[];
}

export interface BuildParams {
  area: "blog" | "changelog";
  mount: string;
  /**
   * The URL segment of the translation this build renders, like `de`; absent
   * when it renders the site's own language. `config.language` is the
   * translation's language then.
   */
  segment?: string;
  /** The section's own path, where its public files are served, also for its translations. */
  assetMount?: string;
  /**
   * Sections with listed pages in the site's language. A translation's build
   * only loads its own language, so this tells it which sections to link to.
   */
  siteAreas?: ("blog" | "changelog")[];
  translations?: BuildTranslations;
  publicOrigin: string;
  /** Where the deployment's files are served when that isn't publicOrigin (a headless frontend). */
  assetOrigin?: string;
  hostingDomain?: string;
  /** Host of the website the site belongs to, from the project's Brand Identity. */
  websiteHost?: string;
  siteId: string;
  deploymentId: string;
  noindex: boolean;
  includeDrafts: boolean;
  branding: boolean;
  /** The newsletter signup form, when the site has a connected provider on a paid plan. */
  newsletter?: SiteNewsletterForm;
  workDir: string;
  publicFiles: string[];
  fontStylesheet?: string;
  fontFallbacks?: FontFallback[];
  mounts: SiteMounts;
  config: SiteConfig;
  /** The theme the site picked; absent for the default Notra theme. */
  theme?: SiteResolvedTheme;
  headScripts: SiteHeadScript[];
  consent: SiteConsentParams | null;
  hasReactComponents: boolean;
}
