import {
  WEBMCP_TEXT_FILE_REGEX,
  WEBMCP_TWIN_SUFFIX_REGEX,
  WEBMCP_URL_SCHEME_REGEX,
} from "../../constants/webmcp";
import type { WebMcpConfig, WebMcpPageTarget } from "../../types/webmcp";

function within(pathname: string, mount: string): boolean {
  return (
    mount === "/" || pathname === mount || pathname.startsWith(`${mount}/`)
  );
}

function toUrl(input: string, origin: string): URL {
  if (WEBMCP_URL_SCHEME_REGEX.test(input)) {
    return new URL(input);
  }
  return new URL(input.startsWith("/") ? input : `/${input}`, origin);
}

export function resolveSitePath(
  input: string,
  origin: string,
  config: WebMcpConfig
): WebMcpPageTarget | string {
  const refusal = `${input} isn't a page of ${config.siteName}. Pass a path from ${config.areas.map(({ baseMount }) => baseMount).join(" or ")}, such as a search result.`;
  let url: URL;
  try {
    url = toUrl(input, origin);
  } catch {
    return refusal;
  }
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  if (
    url.origin !== origin ||
    pathname.startsWith("//") ||
    !config.areas.some(({ baseMount }) => within(pathname, baseMount))
  ) {
    return refusal;
  }
  return {
    pathname,
    search: url.search,
    section: decodedHash(url.hash.slice(1)),
  };
}

function decodedHash(hash: string): string {
  try {
    return decodeURIComponent(hash);
  } catch {
    return hash;
  }
}

export function markdownPathFor(pathname: string): string {
  if (WEBMCP_TEXT_FILE_REGEX.test(pathname)) {
    return pathname;
  }
  return pathname === "/" ? "/index.md" : `${pathname}/index.md`;
}

export function pagePathFor(markdownPath: string): string {
  return markdownPath.replace(WEBMCP_TWIN_SUFFIX_REGEX, "") || "/";
}
