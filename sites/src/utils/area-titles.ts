import type { SiteArea } from "@notra/sites-core/types/deployment";
import type { SiteConfig } from "@notra/sites-core/types/site-config";

import { siteLanguage, siteStrings } from "./site-language";

/** A section's name in the site's language, like "Blog" or "Novedades". */
export function defaultAreaTitle(
  config: Pick<SiteConfig, "language">,
  area: SiteArea
): string {
  return siteStrings(siteLanguage(config))[area];
}

export function configuredAreaTitle(
  config: SiteConfig,
  area: SiteArea
): string {
  return config[area]?.title ?? defaultAreaTitle(config, area);
}

export function withSiteName(
  siteName: string,
  title: string,
  separator = " "
): string {
  return title.startsWith(siteName) ? title : `${siteName}${separator}${title}`;
}
