import {
  WEBMCP_MISSING_PAGE_STATUSES,
  WEBMCP_TOOL_NAMES,
} from "../../constants/webmcp";
import {
  webMcpOpenInputSchema,
  webMcpReadInputSchema,
  webMcpSearchInputSchema,
} from "../../schemas/webmcp";
import type { WebMcpConfig, WebMcpTool } from "../../types/webmcp";
import { parseOpenInput, parseReadInput, parseSearchInput } from "./input";
import { readMarkdownPage } from "./markdown";
import { openPage } from "./page";
import { markdownPathFor, pagePathFor, resolveSitePath } from "./paths";
import { searchSite } from "./search";

function guarded(
  run: (input: unknown) => Promise<string>,
  fallback: string
): (input: unknown) => Promise<string> {
  return async (input) => {
    try {
      return await run(input ?? {});
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      return fallback;
    }
  };
}

function sectionsSummary(config: WebMcpConfig): string {
  return config.areas.map(({ title }) => title).join(" and ");
}

export function buildWebMcpTools(config: WebMcpConfig): WebMcpTool[] {
  const origin = window.location.origin;
  const sections = sectionsSummary(config);

  const search = async (input: unknown) => {
    const parsed = parseSearchInput(input);
    return parsed.ok ? searchSite(parsed.value, config) : parsed.error;
  };

  const read = async (input: unknown) => {
    const parsed = parseReadInput(input);
    if (!parsed.ok) {
      return parsed.error;
    }
    const target = resolveSitePath(parsed.value.path, origin, config);
    if (typeof target === "string") {
      return target;
    }
    const markdownPath = markdownPathFor(target.pathname);
    const response = await fetch(markdownPath, {
      headers: { Accept: "text/markdown, text/plain" },
    });
    if (WEBMCP_MISSING_PAGE_STATUSES.has(response.status)) {
      return `${target.pathname} has no Markdown version, so it may not exist. Find pages with ${WEBMCP_TOOL_NAMES.search}.`;
    }
    if (response.status === 429) {
      return `The site is receiving too many requests. Wait a minute before reading ${target.pathname} again, or show it to the user with ${WEBMCP_TOOL_NAMES.open}.`;
    }
    if (
      !response.ok ||
      (response.headers.get("content-type") ?? "").includes("text/html")
    ) {
      return `Couldn't read ${target.pathname} (HTTP ${response.status}). Try again, or show it with ${WEBMCP_TOOL_NAMES.open}.`;
    }
    return readMarkdownPage({
      markdown: await response.text(),
      path:
        markdownPath === target.pathname
          ? markdownPath
          : pagePathFor(markdownPath),
      section: parsed.value.section || target.section,
      offset: parsed.value.offset,
    });
  };

  const open = async (input: unknown) => {
    const parsed = parseOpenInput(input);
    if (!parsed.ok) {
      return parsed.error;
    }
    const target = resolveSitePath(parsed.value.path, origin, config);
    if (typeof target === "string") {
      return target;
    }
    return openPage({
      ...target,
      section: parsed.value.section || target.section,
    });
  };

  return [
    {
      name: WEBMCP_TOOL_NAMES.search,
      title: `Search ${config.siteName}`,
      description: `Search the ${sections} of ${config.siteName} for posts and entries that answer a question. Matches titles, descriptions, versions and publish dates. Returns each match with its path and a short excerpt, ready to read with ${WEBMCP_TOOL_NAMES.read}.`,
      inputSchema: webMcpSearchInputSchema,
      annotations: { readOnlyHint: true },
      execute: guarded(
        search,
        `Search couldn't be reached. Try again shortly.`
      ),
    },
    {
      name: WEBMCP_TOOL_NAMES.read,
      title: `Read a ${config.siteName} page`,
      description: `Read a page of the ${sections} of ${config.siteName} as Markdown, with its publish date, authors and tags, while the user stays on the current page. The first call returns the page's sections and opening text. Long pages come back in parts: pass the offset from the previous result to continue, or a section name to jump to it. A section's own path, like ${config.areas[0]?.baseMount ?? "/blog"}, lists its newest entries.`,
      inputSchema: webMcpReadInputSchema,
      annotations: { readOnlyHint: true },
      execute: guarded(
        read,
        `The page couldn't be loaded. Try again shortly, or show it to the user with ${WEBMCP_TOOL_NAMES.open}.`
      ),
    },
    {
      name: WEBMCP_TOOL_NAMES.open,
      title: `Open a ${config.siteName} page`,
      description: `Open a page of the ${sections} of ${config.siteName} in the user's current tab, optionally at a section. Use it when the user wants to see a post or entry.`,
      inputSchema: webMcpOpenInputSchema,
      execute: guarded(
        open,
        "The page couldn't be opened. Give the user its link to open themselves."
      ),
    },
  ];
}
