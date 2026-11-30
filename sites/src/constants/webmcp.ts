export const WEBMCP_CONFIG_ELEMENT_ID = "notra-webmcp";

export const WEBMCP_TOOL_NAMES = {
  search: "search_site",
  read: "read_site_page",
  open: "open_site_page",
} as const;

export const WEBMCP_SEARCH_DEFAULT_LIMIT = 5;
export const WEBMCP_SEARCH_MAX_LIMIT = 10;
export const WEBMCP_SEARCH_QUERY_MAX_CHARS = 500;
export const WEBMCP_SEARCH_RELATIVE_MIN_SCORE = 0.35;
export const WEBMCP_OUTPUT_MAX_CHARS = 3000;
export const WEBMCP_EXCERPT_MAX_CHARS = 220;
export const WEBMCP_MISSING_PAGE_STATUSES = new Set([404, 406, 410]);
export const WEBMCP_SECTION_TIMEOUT_MS = 3000;
export const WEBMCP_POLL_INTERVAL_MS = 100;

export const WEBMCP_INDEX_SKIPPED_GROUPS = new Set(["Optional"]);
export const WEBMCP_INDEX_ENTRY_REGEX =
  /^- \[([^\]]+)\]\((https?:\/\/[^)\s]+)\)(?:(?::\s*|\s+)(.*))?$/;
export const WEBMCP_INDEX_GROUP_REGEX = /^##\s+(.+)$/;
export const WEBMCP_MARKDOWN_HEADING_REGEX = /^(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/;
export const WEBMCP_CODE_FENCE_REGEX = /^\s*(`{3,}|~{3,})/;
export const WEBMCP_URL_SCHEME_REGEX = /^[a-z][a-z\d+.-]*:/i;
export const WEBMCP_WORD_REGEX = /[\p{L}\p{N}]+/gu;
export const WEBMCP_TEXT_FILE_REGEX = /\.(md|txt)$/;
export const WEBMCP_TWIN_SUFFIX_REGEX = /(\/index)?\.md$/;

export const WEBMCP_STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "about",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "to",
  "was",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
]);
