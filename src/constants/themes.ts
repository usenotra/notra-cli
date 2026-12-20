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