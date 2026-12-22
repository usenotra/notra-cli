import type { APIRoute } from "astro";

import type {
  AreaPageAuthor,
  AreaPageContent,
  AreaPages,
} from "../../compiler/types/agent-files";
import { authorsOf } from "../lib/authors";
import {
  getBlogEntries,
  getBlogRoutes,
  getChangelogRoutes,
} from "../lib/entries";
import { splitFeatured } from "../lib/featured";
import { language } from "../lib/i18n";
import { generatedImage } from "../lib/og";
import { blogOptions } from "../lib/options";
import {
  areaDescription,
  areaTitle,
  assetUrl,
  config,
  href,
  params,
} from "../lib/params";
import { socialImage } from "../lib/seo";
import { entryTags, entryTagNames } from "../lib/tags";
import type { ResolvedAuthor } from "../types/authors";
import type { BlogEntry, ChangelogEntry } from "../types/entries";
import { isoDate } from "../utils/dates";
import { excerpt } from "../utils/excerpt";
import { readingMinutes } from "../utils/reading-time";
import { languageName } from "../utils/site-language";

function contentAuthor(author: ResolvedAuthor): AreaPageAuthor {
  return {
    id: author.id,
    name: author.name,
    title: author.title ?? null,
    bio: author.bio ?? null,
    avatar: author.avatar ?? null,
    url: author.url ?? null,
    links: author.links,
  };
}

/** What the headless content API needs beyond the agent files. */
function entryContent(
  entry: BlogEntry | ChangelogEntry,
  authors: ResolvedAuthor[],
  featured: ReadonlySet<string> = new Set()
): AreaPageContent {
  return {
    slug: entry.id,
    authors: authors.map(contentAuthor),
    tags: entryTags(entry).map(({ name, slug }) => ({ name, slug })),
    image: assetUrl(entry.data.image) ?? null,
    imageAlt: entry.data.imageAlt ?? null,
    featured: featured.has(entry.id),
    noindex: entry.collection === "blog" ? entry.data.noindex : false,
    draft: entry.data.draft,
    readingMinutes: readingMinutes(entry.body),
  };
}

export const GET: APIRoute = async () => {
  // A translation's pages are listed under its language, like "Acme Blog (Deutsch)".
  const title = params.segment
    ? `${areaTitle(params.area)} (${languageName(config.language ?? params.segment)})`
    : areaTitle(params.area);
  const common = {
    area: params.area,
    title,
    sectionTitle: areaTitle(params.area),
    description: areaDescription(params.area),
    language,
  };
  // The posts the hosted index pins on top, in its order.
  const featured =
    params.area === "blog"
      ? splitFeatured(
          await getBlogEntries(),
          blogOptions.featured
        ).featured.map((entry) => entry.id)
      : [];
  const featuredIds = new Set(featured);
  const entries =
    params.area === "blog"
      ? (await getBlogRoutes()).map((entry) => ({
          content: entryContent(entry, authorsOf(entry), featuredIds),
          path: href(entry.id),
          title: entry.data.title,
          description: entry.data.description,
          summary: excerpt(entry.body),
          date: isoDate(entry.data.date),
          updated: entry.data.updated ? isoDate(entry.data.updated) : undefined,
          authors: authorsOf(entry).map((author) => author.name),
          tags: entryTagNames(entry),
          hidden: entry.data.hidden,
          indexable: !(
            entry.data.hidden ||
            entry.data.draft ||
            entry.data.noindex
          ),
          newsletter: !(
            entry.data.hidden ||
            entry.data.draft ||
            !entry.data.newsletter
          ),
          image: socialImage(
            entry.data.image,
            generatedImage(entry.id),
            entry.data.imageAlt
          )?.url,
          notraId: entry.data.notraId,
        }))
      : (await getChangelogRoutes()).map((entry) => ({
          content: entryContent(entry, []),
          path: href(entry.id),
          title: entry.data.title,
          description: entry.data.description,
          summary: excerpt(entry.body),
          date: isoDate(entry.data.date),
          version: entry.data.version,
          tags: entryTagNames(entry),
          hidden: entry.data.hidden,
          indexable: !(entry.data.hidden || entry.data.draft),
          newsletter: !(
            entry.data.hidden ||
            entry.data.draft ||
            !entry.data.newsletter
          ),
          image: socialImage(
            entry.data.image,
            generatedImage(entry.id),
            entry.data.imageAlt
          )?.url,
          notraId: entry.data.notraId,
        }));
  return new Response(
    JSON.stringify({
      ...common,
      indexPath: href(),
      featured,
      entries,
    } satisfies AreaPages),
    {
      headers: { "Content-Type": "application/json" },
    }
  );
};
