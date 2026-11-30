import { WEBMCP_STOP_WORDS, WEBMCP_WORD_REGEX } from "../../constants/webmcp";

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

function compactKey(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
}

export function searchTokens(value: string): string[] {
  return [
    ...new Set(
      (value.toLocaleLowerCase().match(WEBMCP_WORD_REGEX) ?? []).filter(
        (word) => word.length > 1 && !WEBMCP_STOP_WORDS.has(word)
      )
    ),
  ];
}

export function anchorSlug(value: string): string {
  return value
    .trim()
    .replace(/^#/, "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

export function findHeadingIndex(
  query: string,
  headings: readonly { text: string; id?: string }[]
): number {
  const key = compactKey(query);
  if (key === "") {
    return -1;
  }
  const keys = headings.map(({ text, id }) => ({
    text: compactKey(text),
    id: id ? compactKey(id) : "",
  }));
  const exact = keys.findIndex(({ text, id }) => text === key || id === key);
  return exact === -1
    ? keys.findIndex(({ text }) => text.includes(key))
    : exact;
}
