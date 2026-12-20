export const GEO_SNAPSHOT_ITEM_LIMIT = 5;
export const GEO_SNAPSHOT_OPTIONAL_TIMEOUT_MS = 5_000;

export const GEO_EXPORT_OPERATIONS = { checks: 'listGeoChecks', citations: 'listGeoCitations' } as const;
export const GEO_EXPORT_FORMATS = ['csv', 'ndjson', 'json'] as const;
export const GEO_EXPORT_PAGE_SIZE = 1000;
// The export endpoints allow 60 requests a minute per workspace.
export const GEO_EXPORT_RATE_LIMIT_RETRIES = 5;
export const GEO_EXPORT_MAX_RETRY_WAIT_SECONDS = 60;
