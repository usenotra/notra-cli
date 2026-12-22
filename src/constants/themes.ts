export const DEFAULT_THEME_REGISTRY = 'https://notrathemes.com/r';

export const THEMES_DIR = 'themes';
export const THEME_MANIFEST_FILE = 'theme.json';

export const THEME_NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
export const THEME_CSS_FILE_PATTERN = /^[a-z0-9-]+\.css$/;

export const THEME_REGISTRY_TIMEOUT_MS = 15_000;

// Registry payloads are untrusted, so every read is capped before parsing.
export const MAX_THEME_INDEX_BYTES = 1024 * 1024;
export const MAX_THEME_ITEM_BYTES = 2 * 1024 * 1024;
export const MAX_THEME_FILE_BYTES = 512 * 1024;
export const MAX_THEME_FILES = 20;

// The CSS rules below match the dashboard's, in usenotra/notra packages/sites-core.
/** Comments, plus the strings and bare url()s that can hold comment marks. */
export const THEME_CSS_COMMENT_OR_TEXT =
  /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|url\(\s*[^"'\s)][^)]*\)|\/\*[\s\S]*?(?:\*\/|$)/gi;
export const THEME_CSS_ESCAPE = /\\(?:([0-9a-f]{1,6})\s?|([^\n]))/gi;
/** At-rules that pull in other files or, in Tailwind, run code at build time. */
export const THEME_CSS_BLOCKED_AT_RULES = /@(import|plugin|config|source|reference)\b/i;
/** An inline file, which loads nothing. */
export const THEME_CSS_DATA_URL = /^(?:["']|url\()\s*data:/i;
/** https:host, https://host or //host, wherever CSS takes a URL. */
export const THEME_CSS_REMOTE = /\b(?:https?|ftp|wss?):|[/\\]{2}/i;
