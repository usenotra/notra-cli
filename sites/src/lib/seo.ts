import { OG_IMAGE_HEIGHT, OG_IMAGE_WIDTH } from "../constants/og";
import {
  DEFAULT_THEME_COLORS,
  PROPERTY_META_TAG,
  TOUCH_ICON_EXTENSIONS,
  X_HOSTS,
} from "../constants/seo";
import type {
  ExtraMetaTag,
  JsonLdNode,
  SocialImage,
  ThemeColors,
} from "../types/seo";
import { isShareableImage } from "../utils/images";
import { mailtoAddress } from "../utils/mailto";
import { language } from "./i18n";
import { generatedAreaImage } from "./og";
import {
  absoluteAssetUrl,
  absoluteUrl,
  areaTitle,
  assetUrl,
  config,
  href,
  params,
} from "./params";
import { faviconFor, logoFor } from "./theme";

const origin = new URL(params.publicOrigin).origin;
const ORGANIZATION_ID = `${origin}/#organization`;
const WEBSITE_ID = `${origin}/#website`;

export function pageTitle(title: string, isAreaIndex = false): string {
  const named = title === config.name || title.startsWith(`${config.name} `);
  return isAreaIndex && named ? title : `${title} - ${config.name}`;
}

export function areaNodeId(): string {
  return `${absoluteUrl(href())}#${params.area}`;
}

function organization(): JsonLdNode {
  const override = config.seo.organization;
  if (override) {
    const logo = assetUrl(override.logo);
    return {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: override.name,
      legalName: override.legalName,
      url: override.url ?? `${origin}/`,
      logo: logo
        ? { "@type": "ImageObject", url: absoluteAssetUrl(logo) }
        : undefined,
      sameAs: override.sameAs.length > 0 ? override.sameAs : undefined,
      contactPoint: contactPoint(),
    };
  }
  const logo = logoFor("light");
  const companyUrl =
    typeof config.logo === "object" && config.logo.href
      ? absoluteUrl(config.logo.href)
      : `${origin}/`;
  const sameAs = socialUrls();
  return {
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: config.name,
    url: companyUrl,
    logo: logo
      ? { "@type": "ImageObject", url: absoluteAssetUrl(logo) }
      : undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    contactPoint: contactPoint(),
  };
}

function contactPoint(): JsonLdNode | undefined {
  const links = [
    ...config.navbar.links.flatMap((item) =>
      "items" in item ? item.items : [item]
    ),
    ...(config.navbar.cta ? [config.navbar.cta] : []),
    ...config.footer.links.flatMap((item) =>
      "items" in item ? item.items : [item]
    ),
  ];
  for (const link of links) {
    const email = mailtoAddress(link.href);
    if (email) {
      return { "@type": "ContactPoint", email };
    }
  }
  return undefined;
}

function socialUrls(): string[] {
  return Object.values(config.footer.socials).filter(
    (url): url is string => typeof url === "string"
  );
}

function website(): JsonLdNode {
  const home =
    params.mounts.blog === "/" || params.mounts.changelog === "/"
      ? "/"
      : (params.mounts.blog ?? params.mounts.changelog ?? "/");
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    name: config.name,
    description: config.description,
    url: absoluteUrl(home),
    inLanguage: language,
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export function publisherRef(): JsonLdNode {
  return { "@id": ORGANIZATION_ID };
}

export function websiteRef(): JsonLdNode {
  return { "@id": WEBSITE_ID };
}

export function breadcrumbs(title: string, url: string): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: areaTitle(params.area),
        item: absoluteUrl(href()),
      },
      { "@type": "ListItem", position: 2, name: title, item: url },
    ],
  };
}

export function structuredData(nodes: JsonLdNode[]): string {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [...nodes, website(), organization()],
  };
  return JSON.stringify(graph).replaceAll("<", "\\u003c");
}

function generatedSocialImage(path: string): SocialImage {
  return {
    url: absoluteAssetUrl(path),
    large: true,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
  };
}

function chosenImage(path: string, alt: string | undefined): SocialImage {
  return {
    url: absoluteAssetUrl(assetUrl(path) ?? path),
    large: true,
    alt: alt || undefined,
  };
}

/** The page's own image, its generated card, seo.image, the section card, then the logo. */
export function socialImage(
  image: string | undefined,
  generated?: string,
  imageAlt?: string
): SocialImage | undefined {
  // SVG covers are skipped: the build generates a PNG card for those pages.
  if (image && isShareableImage(image)) {
    return chosenImage(image, imageAlt);
  }
  if (generated) {
    return generatedSocialImage(generated);
  }
  if (config.seo.image && isShareableImage(config.seo.image)) {
    return chosenImage(config.seo.image, config.seo.imageAlt);
  }
  const areaImage = generatedAreaImage();
  if (areaImage) {
    return generatedSocialImage(areaImage);
  }
  const logo = logoFor("light");
  return logo && isShareableImage(logo)
    ? { url: absoluteAssetUrl(logo), large: false }
    : undefined;
}

export function extraMetaTags(): ExtraMetaTag[] {
  return Object.entries(config.seo.metatags).map(([value, content]) => ({
    key: PROPERTY_META_TAG.test(value) ? "property" : "name",
    value,
    content,
  }));
}

export function twitterHandle(): string | undefined {
  for (const url of socialUrls()) {
    try {
      const parsed = new URL(url);
      const handle = parsed.pathname.split("/").find(Boolean);
      if (X_HOSTS.has(parsed.hostname) && handle) {
        return `@${handle}`;
      }
    } catch {
      continue;
    }
  }
  return undefined;
}

export function themeColors(): ThemeColors {
  return {
    light: config.background.color?.light ?? DEFAULT_THEME_COLORS.light,
    dark: config.background.color?.dark ?? DEFAULT_THEME_COLORS.dark,
  };
}

export function touchIcon(): string | undefined {
  return [faviconFor("light"), logoFor("light")].find(
    (path) => path && TOUCH_ICON_EXTENSIONS.test(path)
  );
}
