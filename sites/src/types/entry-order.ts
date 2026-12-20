/** The fields the newest-first order reads from a blog post or changelog entry. */
export interface DatedEntry {
  id: string;
  data: { date: Date; version?: string };
}
