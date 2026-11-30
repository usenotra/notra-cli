import type { SiteMounts } from "@notra/sites-core/types/deployment";
import type { SiteConfig } from "@notra/sites-core/types/site-config";

import { FAVICON_HOST } from "../constants/favicons";

export function faviconHost(url: string): string | null {
  if (!URL.canParse(url)) {
    return null;
  }
  const { protocol, hostname } = new URL(url);
  return (protocol === "https:" || protocol === "http:") &&
    FAVICON_HOST.test(hostname)
    ? hostname
    : null;
}

/** The website social has no brand mark, so the footer shows its favicon. */
export function socialFaviconHost(
  platform: string,
  url: string
): string | null {
  return platform === "website" ? faviconHost(url) : null;
}

/** Host the footer shows a favicon for; the worker serves no other. */
export function footerFaviconHost(config: SiteConfig): string | undefined {
  const website = config.footer.socials.website;
  return (website && faviconHost(website)) || undefined;
}

function withoutWww(host: string): string {
  return host.replace(/^www\./, "");
}

/**
 * Host whose favicon is the tab icon when blog.json sets no favicon: the
 * website the site belongs to, from the project's Brand Identity, else the
 * footer's website link or the logo's link. Its own host only while it is
 * mounted below the website, like acme.com/blog: a site serving the host's
 * root would look itself up.
 */
export function fallbackFaviconHost(
  config: SiteConfig,
  target: { websiteHost?: string; publicOrigin: string; mounts: SiteMounts }
): string | undefined {
  if (config.favicon) {
    return undefined;
  }
  const ownsRoot = Object.values(target.mounts).includes("/");
  const own =
    ownsRoot && URL.canParse(target.publicOrigin)
      ? withoutWww(new URL(target.publicOrigin).hostname)
      : null;
  const website = config.footer.socials.website;
  const logoHref =
    typeof config.logo === "object" ? config.logo.href : undefined;
  const candidates = [
    target.websiteHost && FAVICON_HOST.test(target.websiteHost)
      ? target.websiteHost
      : null,
    website ? faviconHost(website) : null,
    logoHref ? faviconHost(logoHref) : null,
  ];
  return (
    candidates.find(
      (host): host is string => host !== null && withoutWww(host) !== own
    ) ?? undefined
  );
}
