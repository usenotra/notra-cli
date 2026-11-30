import {
  WEBMCP_CODE_FENCE_REGEX,
  WEBMCP_MARKDOWN_HEADING_REGEX,
  WEBMCP_OUTPUT_MAX_CHARS,
  WEBMCP_TOOL_NAMES,
} from "../../constants/webmcp";
import type { WebMcpHeading, WebMcpReadOptions } from "../../types/webmcp";
import { findHeadingIndex, truncate } from "./text";

function cleanHeading(value: string): string {
  return value
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .replace(/\s*(\(#[^)]+\)|\{#[^}]+\})\s*$/, "")
    .trim();
}

function markdownHeadings(markdown: string): WebMcpHeading[] {
  const headings: WebMcpHeading[] = [];
  let fence: string | null = null;
  let offset = 0;
  for (const line of markdown.split("\n")) {
    const fenceMatch = line.match(WEBMCP_CODE_FENCE_REGEX)?.[1];
    if (fenceMatch) {
      if (fence === null) {
        fence = fenceMatch;
      } else if (
        fenceMatch[0] === fence[0] &&
        fenceMatch.length >= fence.length
      ) {
        fence = null;
      }
    } else if (fence === null) {
      const heading = line.match(WEBMCP_MARKDOWN_HEADING_REGEX);
      if (heading?.[1] && heading[2]) {
        headings.push({
          level: heading[1].length,
          text: cleanHeading(heading[2]),
          offset,
        });
      }
    }
    offset += line.length + 1;
  }
  return headings;
}

function sectionsLine(headings: readonly WebMcpHeading[]): string {
  const names = headings
    .filter(({ level }) => level === 2)
    .map(({ text }) => text);
  return names.length === 0
    ? ""
    : `Sections: ${truncate(names.join(" · "), 400)}`;
}

function chunkEnd(body: string, start: number, size: number): number {
  if (start + size >= body.length) {
    return body.length;
  }
  const window = body.slice(start, start + size);
  for (const separator of ["\n\n", "\n", " "]) {
    const index = window.lastIndexOf(separator);
    if (index > size / 2) {
      return start + index;
    }
  }
  return start + size;
}

export function readMarkdownPage({
  markdown,
  path,
  section,
  offset,
}: WebMcpReadOptions): string {
  const text = markdown.replace(/\r\n/g, "\n").trim();
  const headings = markdownHeadings(text);
  const title = headings.find(({ level }) => level === 1)?.text ?? path;

  let body = text;
  let selected: WebMcpHeading | null = null;
  if (section) {
    const index = findHeadingIndex(section, headings);
    const heading = headings[index];
    if (!heading) {
      return truncate(
        `${path} has no section matching "${section}". ${sectionsLine(headings) || "It has no sections."}`,
        WEBMCP_OUTPUT_MAX_CHARS
      );
    }
    selected = heading;
    const next = headings
      .slice(index + 1)
      .find(({ level }) => level <= heading.level);
    body = text.slice(heading.offset, next?.offset).trim();
  }

  if (offset > 0 && offset >= body.length) {
    return `offset ${offset} is past the end of ${selected ? `"${selected.text}"` : path} (${body.length} characters). Start again from offset 0.`;
  }

  const header = [
    selected ? `${title} > ${selected.text} (${path})` : `${title} (${path})`,
    offset === 0 && !selected ? sectionsLine(headings) : "",
  ]
    .filter(Boolean)
    .join("\n");
  const end = chunkEnd(
    body,
    offset,
    WEBMCP_OUTPUT_MAX_CHARS - header.length - 200
  );
  let next = end;
  while (next < body.length && /\s/.test(body[next] ?? "")) {
    next += 1;
  }
  const footer =
    next < body.length
      ? `[Characters ${offset}–${end} of ${body.length}. To continue, call ${WEBMCP_TOOL_NAMES.read} with offset ${next}${selected ? ` and section "${truncate(selected.text, 60)}"` : ""}.]`
      : `[End of ${selected ? "section" : "page"}.]`;

  return [header, body.slice(offset, end).trim(), footer].join("\n\n");
}
