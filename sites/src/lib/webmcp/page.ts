import {
  WEBMCP_POLL_INTERVAL_MS,
  WEBMCP_SECTION_TIMEOUT_MS,
  WEBMCP_TOOL_NAMES,
} from "../../constants/webmcp";
import type { WebMcpPageTarget } from "../../types/webmcp";
import { anchorSlug, findHeadingIndex } from "./text";

function waitFor<T>(
  check: () => T | null,
  timeoutMs: number
): Promise<T | null> {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve) => {
    const poll = () => {
      const value = check();
      if (value !== null || Date.now() >= deadline) {
        resolve(value);
        return;
      }
      setTimeout(poll, WEBMCP_POLL_INTERVAL_MS);
    };
    poll();
  });
}

function pageHeadings(): HTMLElement[] {
  return [
    ...document.querySelectorAll<HTMLElement>(
      "#content h1, #content h2, #content h3, #content h4, #content h5, #content h6"
    ),
  ].filter((heading) => !heading.closest('nav, [role="dialog"]'));
}

function revealHeading(heading: HTMLElement): void {
  for (
    let details = heading.closest("details");
    details;
    details = details.parentElement?.closest("details") ?? null
  ) {
    details.open = true;
  }
  heading.scrollIntoView({ block: "start" });
  if (heading.id) {
    window.history.replaceState(window.history.state, "", `#${heading.id}`);
  }
}

function currentPath(): string {
  return `${window.location.pathname.replace(/\/+$/, "") || "/"}${window.location.search}`;
}

function currentPageLabel(): string {
  return document.title
    ? `"${document.title}" (${currentPath()})`
    : currentPath();
}

async function scrollToSection(section: string): Promise<string> {
  const heading = await waitFor(() => {
    const headings = pageHeadings();
    const index = findHeadingIndex(
      section,
      headings.map((element) => ({
        text: element.textContent ?? "",
        id: element.id,
      }))
    );
    return headings[index] ?? null;
  }, WEBMCP_SECTION_TIMEOUT_MS);
  if (!heading) {
    return `${currentPageLabel()} is open, but has no section matching "${section}". Use ${WEBMCP_TOOL_NAMES.read} to list its sections.`;
  }
  revealHeading(heading);
  return `Showing ${currentPageLabel()} at "${heading.textContent?.trim() ?? section}".`;
}

export async function openPage({
  pathname,
  search,
  section,
}: WebMcpPageTarget): Promise<string> {
  const href = `${pathname}${search}`;
  if (href === currentPath()) {
    return section
      ? scrollToSection(section)
      : `${currentPageLabel()} is already open.`;
  }
  const slug = section ? anchorSlug(section) : "";
  const anchor = slug ? `#${slug}` : "";
  window.location.assign(`${href}${anchor}`);
  return anchor
    ? `Opening ${href} in the user's current tab. If no heading on that page has the anchor ${anchor}, it opens at the top.`
    : `Opening ${href} in the user's current tab.`;
}
