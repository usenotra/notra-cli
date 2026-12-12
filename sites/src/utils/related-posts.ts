import { RELATED_POSTS_LIMIT } from "../constants/entries";
import type { TaggedEntry } from "../types/related-posts";
import { tagSlug } from "./tags";

export function relatedPosts<Entry extends TaggedEntry>(
  entry: Entry,
  entries: Entry[],
  limit = RELATED_POSTS_LIMIT
): Entry[] {
  const slugs = new Set(entry.data.tags.map(tagSlug).filter(Boolean));
  const others = entries.filter((other) => other.id !== entry.id);
  const sharedTags = (other: Entry) =>
    new Set(other.data.tags.map(tagSlug).filter((slug) => slugs.has(slug)))
      .size;
  const tagged = others
    .map((other) => ({ other, shared: sharedTags(other) }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .map(({ other }) => other);
  const picked = new Set(tagged.slice(0, limit));
  for (const other of others) {
    if (picked.size >= limit) {
      break;
    }
    picked.add(other);
  }
  return [...picked];
}
