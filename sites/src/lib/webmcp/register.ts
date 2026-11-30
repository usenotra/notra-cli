import { WEBMCP_CONFIG_ELEMENT_ID } from "../../constants/webmcp";
import type { ModelContext, WebMcpConfig } from "../../types/webmcp";

function modelContext(): ModelContext | null {
  const context = document.modelContext ?? navigator.modelContext;
  return typeof context?.registerTool === "function" ? context : null;
}

function readConfig(): WebMcpConfig | null {
  const text = document.getElementById(WEBMCP_CONFIG_ELEMENT_ID)?.textContent;
  if (!text) {
    return null;
  }
  try {
    const config: WebMcpConfig = JSON.parse(text);
    return config.areas.length > 0 ? config : null;
  } catch {
    return null;
  }
}

export function registerWebMcpTools(): void {
  const context = modelContext();
  const config = context ? readConfig() : null;
  if (!(context && config)) {
    return;
  }
  import("./tools")
    .then(async ({ buildWebMcpTools }) => {
      const tools = buildWebMcpTools(config);
      const results = await Promise.allSettled(
        tools.map(async (tool) => context.registerTool(tool))
      );
      for (const [index, result] of results.entries()) {
        if (result.status === "rejected") {
          console.warn(
            `WebMCP: couldn't register ${tools[index]?.name}`,
            result.reason
          );
        }
      }
    })
    .catch((error: unknown) =>
      console.warn("WebMCP: couldn't load tools", error)
    );
}
