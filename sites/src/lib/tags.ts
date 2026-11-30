import { BLOG_CATEGORY_PARAM } from "../constants/blog-filter";
import type { BlogEntry, ChangelogEntry } from "../types/entries";
import type { SiteTag, TagLink } from "../types/tags";
import { isCategoryTag } from "../utils/blog-filter";
import { tagSlug } from "../utils/tags";
import { language, tCount } from "./i18n";
import { blogOptions } from "./options";
import { config, href, params } from "./params";

// A translation's tag names from `localized`, by slug, so pages keep their URLs.
const localizedTags = new Map(
  Object.entries(
    Object.entries(config.localized ?? {}).find(
      ([tag]) => tag.toLowerCase() === language.toLowerCase()
    )?.[1]?.tags ?? {}
  ).map(([tag, name]) => [tagSlug(tag), name])
);

/** The name a tag shows in the page's language. */
export function tagName(tag: string): string {
  return localizedTags.get(tagSlug(tag)) ?? tag.trim();
}

export function entryTagNames(entry: BlogEntry | ChangelogEntry): string[] {
  return entry.data.tags.map(tagName);
}

export function tagsHref(): string {
  return href("tags");
}

// A tag that is also a category tab opens the filtered blog index, like the tab does.
function tagLink(name: string, slug: string): TagLink {
  if (params.area === "blog" && isCategoryTag(blogOptions.categories, slug)) {
    return {
      name,
      slug,
      href: `${href()}?${BLOG_CATEGORY_PARAM}=${slug}`,
      category: slug,
    };
  }
  return { name, slug, href: href(`tags/${slug}`) };
}

export function entryTags(
  entry: BlogEntry | ChangelogEntry,
  listedEntries?: (BlogEntry | ChangelogEntry)[]
): TagLink[] {
  const listedSlugs = listedEntries
    ? new Set(listedEntries.flatMap((listed) => listed.data.tags.map(tagSlug)))
    : null;
  const seen = new Set<string>();
  const links: TagLink[] = [];
  for (const name of entry.data.tags) {
    const slug = tagSlug(name);
    if (slug && !seen.has(slug)) {
      seen.add(slug);
      const link = tagLink(tagName(name), slug);
      if (listedSlugs && !listedSlugs.has(slug)) {
        link.href = undefined;
        link.category = undefined;
      }
      links.push(link);
    }
  }
  return links;
}

export function collectTags<Entry extends BlogEntry | ChangelogEntry>(
  entries: Entry[]
): SiteTag<Entry>[] {
  const tags = new Map<string, SiteTag<Entry>>();
  for (const entry of entries) {
    for (const link of entryTags(entry)) {
      const tag = tags.get(link.slug) ?? {
        ...link,
        href: href(`tags/${link.slug}`),
        category: undefined,
        entries: [],
      };
      tag.entries.push(entry);
      tags.set(link.slug, tag);
    }
  }
  return [...tags.values()].sort(
    (a, b) =>
      b.entries.length - a.entries.length || a.name.localeCompare(b.name)
  );
}

export function entryCount(count: number): string {
  return tCount(params.area === "blog" ? "posts" : "updates", count);
}
