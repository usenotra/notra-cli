import { GEO_EXPORT_NEXT_CURSOR_HEADER } from '../constants/http';
import { GEO_EXPORT_MAX_RETRY_WAIT_SECONDS } from '../constants/geo';
import type { GeoExportDataset, GeoExportFormat, GeoExportPage } from '../types/geo';
import { isRecord } from './records';

/**
 * Turns one API page into what the export appends: CSV keeps its header row
 * only on the first page, NDJSON is copied as is, and JSON rows become items
 * of one array that the caller opens and closes.
 */
export function readGeoExportPage(
  dataset: GeoExportDataset,
  format: GeoExportFormat,
  text: string,
  headers: Headers,
  options: { first: boolean },
): GeoExportPage {
  if (format === 'json') {
    const payload: unknown = JSON.parse(text);
    const rows = isRecord(payload) ? payload[dataset] : undefined;
    if (!isRecord(payload) || !Array.isArray(rows)) throw new Error(`Expected a ${dataset} array in the export response.`);
    const nextCursor = typeof payload.nextCursor === 'string' ? payload.nextCursor : null;
    const chunk = rows.map((row) => JSON.stringify(row)).join(',\n');
    return { chunk, rows: rows.length, nextCursor };
  }
  const nextCursor = headers.get(GEO_EXPORT_NEXT_CURSOR_HEADER) || null;
  if (format === 'ndjson') {
    return { chunk: text, rows: text.split('\n').filter(Boolean).length, nextCursor };
  }
  const headerEnd = text.indexOf('\r\n');
  const body = headerEnd === -1 ? '' : text.slice(headerEnd + 2);
  return { chunk: options.first ? text : body, rows: countCsvRecords(body), nextCursor };
}

// Line breaks inside quoted cells do not end a record.
function countCsvRecords(body: string): number {
  let records = 0;
  let quoted = false;
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === '"') quoted = !quoted;
    else if (!quoted && char === '\r' && body[index + 1] === '\n') records += 1;
  }
  return records;
}

export function geoExportRetryDelayMs(retryAfter: string | undefined): number {
  const seconds = Number(retryAfter);
  const wait = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 1;
  return Math.min(wait, GEO_EXPORT_MAX_RETRY_WAIT_SECONDS) * 1000;
}
