import { DATE_TIME_WITHOUT_OFFSET } from "../constants/dates";

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function pad(value: string | undefined): string {
  return (value ?? "").padStart(2, "0");
}

/**
 * A frontmatter date or date and time without an offset, like `2026-8-1` or
 * `2026-08-01 00:30`, as UTC, so local and hosted builds show the same day.
 * Other strings are trimmed and left for the schema to read, as validation
 * reads them. Mirrors parseEntryDate in @notra/sites-core, which the theme
 * can't import at runtime.
 */
export function utcEntryDate(value: unknown): unknown {
  if (typeof value !== "string") {
    return value;
  }
  const text = value.trim();
  const match = DATE_TIME_WITHOUT_OFFSET.exec(text);
  if (!match) {
    return text;
  }
  const [, year, month, day, hour, minute, second, fraction] = match;
  return new Date(
    `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${minute ?? "00"}:${second ?? "00"}${fraction ?? ""}Z`
  );
}
