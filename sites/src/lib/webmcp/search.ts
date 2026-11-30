import {
  WEBMCP_EXCERPT_MAX_CHARS,
  WEBMCP_INDEX_ENTRY_REGEX,
  WEBMCP_INDEX_GROUP_REGEX,
  WEBMCP_INDEX_SKIPPED_GROUPS,
  WEBMCP_OUTPUT_MAX_CHARS,
  WEBMCP_SEARCH_RELATIVE_MIN_SCORE,
  WEBMCP_TOOL_NAMES,
} from "../../constants/webmcp";
import type {
  WebMcpConfig,
  WebMcpIndexEntry,
  WebMcpSearchInput,
} from "../../types/webmcp";
import { pagePathFor } from "./paths";
import { searchTokens, truncate } from "./text";

const indexCache = new Map<string, Promise<WebMcpIndexEntry[]>>();

function llmsPath(mount: string): string {
  return mount === "/" ? "/llms.txt" : `${mount}/llms.txt`;
}

function parseLlmsIndex(
  text: string,
  origins: ReadonlySet<string>
): WebMcpIndexEntry[] {
  let group = "";
  const entries: WebMcpIndexEntry[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    const heading = trimmed.match(WEBMCP_INDEX_GROUP_REGEX);
    if (heading?.[1]) {
      group = heading[1].trim();
      continue;
    }
    const entry = trimmed.match(WEBMCP_INDEX_ENTRY_REGEX);
    if (!(entry?.[1] && entry[2]) || WEBMCP_INDEX_SKIPPED_GROUPS.has(group)) {
      continue;
    }
    const url = new URL(entry[2]);
    if (!origins.has(url.origin)) {
      continue;
    }
    entries.push({
      title: entry[1].trim(),
      path: pagePathFor(url.pathname),
      description: entry[3]?.trim() ?? "",
      group,
    });
  }
  return entries;
}

function loadIndex(
  path: string,
  origins: ReadonlySet<string>
): Promise<WebMcpIndexEntry[]> {
  const cached = indexCache.get(path);
  if (cached) {
    return cached;
  }
  const pending = fetch(path, { headers: { Accept: "text/plain" } })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return parseLlmsIndex(await response.text(), origins);
    })
    .catch((error: unknown) => {
      indexCache.delete(path);
      throw error;
    });
  indexCache.set(path, pending);
  return pending;
}

function scoreEntry(entry: WebMcpIndexEntry, terms: readonly string[]): number {
  const title = searchTokens(entry.title);
  const path = searchTokens(entry.path.replaceAll("-", " "));
  const group = searchTokens(entry.group);
  const description = searchTokens(entry.description);
  const matches = (words: readonly string[], term: string) =>
    words.some(
      (word) => word === term || (term.length >= 4 && word.startsWith(term))
    );

  let score = 0;
  let covered = 0;
  for (const term of terms) {
    const termScore =
      (matches(title, term) ? 6 : 0) +
      (matches(path, term) ? 3 : 0) +
      (matches(group, term) ? 2 : 0) +
      (matches(description, term) ? 1 : 0);
    if (termScore > 0) {
      covered += 1;
    }
    score += termScore;
  }
  return covered === 0 ? 0 : score + covered ** 2 * 3;
}

function formatResults(
  query: string,
  hits: readonly WebMcpIndexEntry[]
): string {
  const header = query ? `Results for "${truncate(query, 100)}":` : "Pages:";
  const footer = `Read a result with ${WEBMCP_TOOL_NAMES.read}, or show it with ${WEBMCP_TOOL_NAMES.open}.`;
  const budget = Math.floor(
    (WEBMCP_OUTPUT_MAX_CHARS - header.length - footer.length) /
      Math.max(hits.length, 1)
  );
  const lines = hits.map((hit, index) => {
    const line = `${index + 1}. ${truncate(hit.title, 120)}${hit.group ? ` (${hit.group})` : ""}: ${hit.path}`;
    const room = Math.min(budget - line.length - 5, WEBMCP_EXCERPT_MAX_CHARS);
    return room > 20 && hit.description
      ? `${line}\n   ${truncate(hit.description, room)}`
      : line;
  });
  return [header, ...lines, footer].join("\n");
}

function uniqueByPath(
  entries: readonly WebMcpIndexEntry[]
): WebMcpIndexEntry[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.path)) {
      return false;
    }
    seen.add(entry.path);
    return true;
  });
}

export async function searchSite(
  { query, limit }: WebMcpSearchInput,
  config: WebMcpConfig
): Promise<string> {
  const paths = [...new Set(config.areas.map(({ mount }) => llmsPath(mount)))];
  const origins = new Set([window.location.origin, config.publicOrigin]);
  const settled = await Promise.allSettled(
    paths.map((path) => loadIndex(path, origins))
  );
  const entries = uniqueByPath(
    settled.flatMap((result) =>
      result.status === "fulfilled" ? result.value : []
    )
  );
  if (entries.length === 0) {
    return `Search is unavailable right now. Try again shortly, or read the site index with ${WEBMCP_TOOL_NAMES.read} and path "${paths[0] ?? "/llms.txt"}".`;
  }

  const terms = searchTokens(query);
  if (terms.length === 0) {
    return formatResults(query, entries.slice(0, limit));
  }
  const scored = entries
    .map((entry) => ({ entry, score: scoreEntry(entry, terms) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score);
  const minScore = (scored[0]?.score ?? 0) * WEBMCP_SEARCH_RELATIVE_MIN_SCORE;
  const hits = scored
    .filter(({ score }) => score >= minScore)
    .map(({ entry }) => entry)
    .slice(0, limit);

  if (hits.length === 0) {
    return `No results for "${truncate(query, 100)}". Try fewer or different words, or read the full list with ${WEBMCP_TOOL_NAMES.read} and path "${paths[0] ?? "/llms.txt"}".`;
  }
  return formatResults(query, hits);
}
