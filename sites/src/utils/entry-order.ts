import type { DatedEntry } from "../types/entry-order";

/**
 * Newest first. Entries on the same day keep one order across builds: the
 * higher version, then the later file name, comes first; names that only
 * differ in leading zeros still get a fixed order.
 */
export function byDateDesc(a: DatedEntry, b: DatedEntry): number {
  return (
    b.data.date.getTime() - a.data.date.getTime() ||
    (b.data.version ?? "").localeCompare(a.data.version ?? "", "en", {
      numeric: true,
    }) ||
    b.id.localeCompare(a.id, "en", { numeric: true }) ||
    Number(b.id > a.id) - Number(b.id < a.id)
  );
}
