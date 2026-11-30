import type { SiteArea, SiteMounts } from "@notra/sites-core/types/deployment";
import type { SiteConfig } from "@notra/sites-core/types/site-config";

import type { NavbarArea } from "../types/navigation";

export function resolveNavbarAreas(
  configured: SiteConfig["navbar"]["areas"],
  automatic: SiteArea[],
  mounts: SiteMounts,
  currentArea: SiteArea,
  areaTitle: (area: SiteArea) => string
): NavbarArea[] {
  const areas = configured ?? automatic.map((area) => ({ area }));
  const sections = areas.flatMap((item) => {
    const mount = mounts[item.area];
    return mount
      ? [
          {
            label:
              ("label" in item ? item.label : undefined) ??
              areaTitle(item.area),
            href: mount,
            active: item.area === currentArea,
          },
        ]
      : [];
  });
  return configured === undefined && sections.length < 2 ? [] : sections;
}
