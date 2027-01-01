export const MAX_NDJSON_EVENT_BYTES = 1024 * 1024;
export const NDJSON_INITIAL_BUFFER_BYTES = 1024;

// Account API keys work in every workspace the user belongs to; this header picks
// the workspace per request. Organization keys only accept their own workspace;
// OAuth tokens ignore it.
export const ORGANIZATION_ID_HEADER = 'X-Notra-Organization-Id';

// Matched case-insensitively against the API's 403 messages, as prefixes, so
// added detail after them keeps the CLI hint working.
export const ORGANIZATION_SELECTION_REQUIRED_PREFIX = 'organization selection required';
export const WORKSPACE_ACCESS_REVOKED_PREFIX = 'workspace access revoked';
// Web analytics, journey stats and imports answer this until the workspace has the beta flag.
export const WEB_ANALYTICS_UNAVAILABLE_PREFIX = 'web analytics is not available';

// The agent session stream returns its recorded tail index here when asked with includeTailIndex.
export const STREAM_TAIL_INDEX_HEADER = 'x-eve-stream-tail-index';

// GEO exports in CSV or NDJSON return the next page's cursor here instead of in the body.
export const GEO_EXPORT_NEXT_CURSOR_HEADER = 'Notra-Next-Cursor';

// Lets the API replay the first result of a write instead of running it again.
export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
export const IDEMPOTENCY_KEY_FLAG = 'idempotency-key';
