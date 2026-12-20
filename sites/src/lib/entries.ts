import type { SiteArea } from "@notra/sites-core/types/deployment";
import { getCollection } from "astro:content";

import { THEME_AREAS } from "../constants/areas";
import type { BlogEntry, ChangelogEntry } from "../types/entries";
import { byDateDesc } from "../utils/entry-order";
import { params } from "./params";

let blogRoutes: Promise<BlogEntry[]> | undefined;
let changelogRoutes: Promise<ChangelogEntry[]> | undefined;

/**
 * A static build renders every page from the same content, so it sorts each
 * collection once. The dev server reloads edited content and reads it fresh.
 */
export function getBlogRoutes(): Promise<BlogEntry[]> {
  if (import.meta.env.DEV) {
    return loadBlogRoutes();
  }
  blogRoutes ??= loadBlogRoutes();
  return blogRoutes;
}

export function getChangelogRoutes(): Promise<ChangelogEntry[]> {
  if (import.meta.env.DEV) {
    return loadChangelogRoutes();
  }
  changelogRoutes ??= loadChangelogRoutes();
  return changelogRoutes;
}

async function loadBlogRoutes(): Promise<BlogEntry[]> {
  const entries = await getCollection(
    "blog",
    (entry) => params.includeDrafts || !entry.data.draft
  );
  return entries.sort(byDateDesc);
}

async function loadChangelogRoutes(): Promise<ChangelogEntry[]> {
  const entries = await getCollection(
    "changelog",
    (entry) => params.includeDrafts || !entry.data.draft
  );
  return entries.sort(byDateDesc);
}

export async function getBlogEntries(): Promise<BlogEntry[]> {
  return (await getBlogRoutes()).filter((entry) => !entry.data.hidden);
}

export async function getChangelogEntries(): Promise<ChangelogEntry[]> {
  return (await getChangelogRoutes()).filter((entry) => !entry.data.hidden);
}

export function getAreaEntries(): Promise<BlogEntry[] | ChangelogEntry[]> {
  return params.area === "blog" ? getBlogEntries() : getChangelogEntries();
}

export async function listedAreas({ keepCurrent = true } = {}): Promise<
  SiteArea[]
> {
  const [blog, changelog] = await Promise.all([
    params.mounts.blog ? getBlogEntries() : [],
    params.mounts.changelog ? getChangelogEntries() : [],
  ]);
  const counts: Record<SiteArea, number> = {
    blog: blog.length,
    changelog: changelog.length,
  };
  return THEME_AREAS.filter(
    (area) =>
      Boolean(params.mounts[area]) &&
      (counts[area] > 0 ||
        (keepCurrent && area === params.area) ||
        (area !== params.area && params.siteAreas?.includes(area)))
  );
}
