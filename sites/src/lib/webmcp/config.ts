import type { WebMcpConfig } from "../../types/webmcp";
import { listedAreas } from "../entries";
import { areaTitle, config, params } from "../params";
import { sectionMount } from "../translations";

export async function webMcpConfig(): Promise<WebMcpConfig> {
  const areas = await listedAreas({ keepCurrent: false });
  return {
    siteName: config.name,
    publicOrigin: URL.parse(params.publicOrigin)?.origin ?? params.publicOrigin,
    areas: areas.flatMap((area) => {
      const mount = sectionMount(area);
      const baseMount = params.mounts[area] ?? mount;
      return mount && baseMount
        ? [{ area, title: areaTitle(area), mount, baseMount }]
        : [];
    }),
  };
}

export function webMcpConfigJson(value: WebMcpConfig): string {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
