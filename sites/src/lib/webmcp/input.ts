import {
  WEBMCP_SEARCH_DEFAULT_LIMIT,
  WEBMCP_SEARCH_MAX_LIMIT,
  WEBMCP_SEARCH_QUERY_MAX_CHARS,
} from "../../constants/webmcp";
import type {
  WebMcpOpenInput,
  WebMcpParsed,
  WebMcpReadInput,
  WebMcpSearchInput,
} from "../../types/webmcp";

function field(input: unknown, name: string): unknown {
  return typeof input === "object" && input !== null
    ? Reflect.get(input, name)
    : undefined;
}

function text(
  input: unknown,
  name: string,
  required: boolean
): WebMcpParsed<string> {
  const value = field(input, name);
  if (value === undefined || value === null) {
    return required
      ? { ok: false, error: `${name}: required` }
      : { ok: true, value: "" };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `${name}: expected a string` };
  }
  const trimmed = value.trim();
  return required && trimmed === ""
    ? { ok: false, error: `${name}: must not be empty` }
    : { ok: true, value: trimmed };
}

function integer(
  input: unknown,
  name: string,
  min: number,
  max: number,
  fallback: number
): WebMcpParsed<number> {
  const value = field(input, name);
  if (value === undefined || value === null) {
    return { ok: true, value: fallback };
  }
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    return {
      ok: false,
      error: `${name}: expected a whole number from ${min} to ${max}`,
    };
  }
  return { ok: true, value };
}

function invalid(
  errors: readonly (WebMcpParsed<unknown> | undefined)[]
): string | null {
  const messages = errors.flatMap((result) =>
    result && !result.ok ? [result.error] : []
  );
  return messages.length > 0 ? `Invalid input. ${messages.join("; ")}` : null;
}

export function parseSearchInput(
  input: unknown
): WebMcpParsed<WebMcpSearchInput> {
  const query = text(input, "query", true);
  const limit = integer(
    input,
    "limit",
    1,
    WEBMCP_SEARCH_MAX_LIMIT,
    WEBMCP_SEARCH_DEFAULT_LIMIT
  );
  const tooLong =
    query.ok && query.value.length > WEBMCP_SEARCH_QUERY_MAX_CHARS
      ? ({
          ok: false,
          error: `query: at most ${WEBMCP_SEARCH_QUERY_MAX_CHARS} characters`,
        } as const)
      : undefined;
  const error = invalid([query, limit, tooLong]);
  if (error || !query.ok || !limit.ok) {
    return { ok: false, error: error ?? "Invalid input." };
  }
  return { ok: true, value: { query: query.value, limit: limit.value } };
}

export function parseReadInput(input: unknown): WebMcpParsed<WebMcpReadInput> {
  const path = text(input, "path", true);
  const section = text(input, "section", false);
  const offset = integer(input, "offset", 0, Number.MAX_SAFE_INTEGER, 0);
  const error = invalid([path, section, offset]);
  if (error || !path.ok || !section.ok || !offset.ok) {
    return { ok: false, error: error ?? "Invalid input." };
  }
  return {
    ok: true,
    value: { path: path.value, section: section.value, offset: offset.value },
  };
}

export function parseOpenInput(input: unknown): WebMcpParsed<WebMcpOpenInput> {
  const path = text(input, "path", true);
  const section = text(input, "section", false);
  const error = invalid([path, section]);
  if (error || !path.ok || !section.ok) {
    return { ok: false, error: error ?? "Invalid input." };
  }
  return { ok: true, value: { path: path.value, section: section.value } };
}
