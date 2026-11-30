import { FAVICON_DIR } from "../constants/favicons";
import { PLATFORM_LABELS } from "../constants/navigation";
import type {
  FooterColumn,
  NavbarLink,
  PlainLink,
  ResolvedDropdown,
  ResolvedLink,
} from "../types/navigation";
import { defaultAreaTitle } from "../utils/area-titles";
import { socialFaviconHost } from "../utils/favicons";
import { brandIcon, lucideIcon } from "../utils/icons";
import { resolveNavbarAreas } from "../utils/navbar-areas";
import { listedAreas } from "./entries";
import { config, href, params } from "./params";
import { sectionMount } from "./translations";

function plainLink(link: PlainLink): ResolvedLink {
  return {
    label: link.label,
    href: link.href,
    icon: lucideIcon(link.icon),
    iconOnly: false,
  };
}

function navbarLink(link: NavbarLink): ResolvedLink {
  if ("type" in link) {
    return {
      label: link.label ?? PLATFORM_LABELS[link.type],
      href: link.href,
      icon: brandIcon(link.type),
      iconOnly: !link.label,
    };
  }
  return plainLink(link);
}

export function navbarLinks(): (ResolvedLink | ResolvedDropdown)[] {
  return config.navbar.links.map((item) =>
    "items" in item
      ? {
          label: item.label,
          icon: lucideIcon(item.icon),
          items: item.items.map(navbarLink),
        }
      : navbarLink(item)
  );
}

export async function navbarAreas() {
  return resolveNavbarAreas(
    config.navbar.areas,
    config.navbar.areas === undefined ? await listedAreas() : [],
    {
      ...params.mounts,
      ...Object.fromEntries(
        (["blog", "changelog"] as const).map((area) => [
          area,
          params.mounts[area] && sectionMount(area),
        ])
      ),
      [params.area]: href(),
    },
    params.area,
    (area) => defaultAreaTitle(config, area)
  );
}

export function navbarCta(): ResolvedLink | undefined {
  return config.navbar.cta ? plainLink(config.navbar.cta) : undefined;
}

export function navbarPrimary(): ResolvedLink | undefined {
  const primary = config.navbar.primary;
  if (!primary) {
    return undefined;
  }
  return {
    label: PLATFORM_LABELS[primary.type],
    href: primary.href,
    icon: brandIcon(primary.type),
    iconOnly: false,
  };
}

export function footerColumns(): FooterColumn[] {
  return config.footer.links.flatMap((item) =>
    "items" in item
      ? [{ header: item.header, items: item.items.map(plainLink) }]
      : []
  );
}

export function footerFlatLinks(): ResolvedLink[] {
  return config.footer.links.flatMap((item) =>
    "items" in item ? [] : [plainLink(item)]
  );
}

export function footerSocials(): ResolvedLink[] {
  return Object.entries(config.footer.socials).flatMap(([platform, url]) => {
    if (!url) {
      return [];
    }
    const host = socialFaviconHost(platform, url);
    return [
      {
        label:
          PLATFORM_LABELS[platform as keyof typeof PLATFORM_LABELS] ?? platform,
        href: url,
        icon: host
          ? { kind: "favicon", src: href(`${FAVICON_DIR}/${host}`) }
          : brandIcon(platform),
        iconOnly: true,
      },
    ];
  });
}
