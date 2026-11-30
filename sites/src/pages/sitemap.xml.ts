import type { APIRoute } from "astro";

import { allAuthors, authoredBy } from "../lib/authors";
import { getAreaEntries } from "../lib/entries";
import { absoluteUrl, config, href, params } from "../lib/params";
import { collectTags, tagsHref } from "../lib/tags";
import {
  entryTranslations,
  listedTranslations,
  pageLanguages,
} from "../lib/translations";
import type { BlogEntry, ChangelogEntry } from "../types/entries";
import { isoDate } from "../utils/dates";

function listingPaths(indexable: (BlogEntry | ChangelogEntry)[]): string[] {
  if (config.seo.indexing !== "all" || indexable.length === 0) {
    return [];
  }
  const tags = collectTags(indexable);
  const tagPaths =
    tags.length > 0 ? [tagsHref(), ...tags.map((tag) => tag.href)] : [];
  const posts = indexable.filter(
    (entry): entry is BlogEntry => entry.collection === "blog"
  );
  const authorPaths = allAuthors(posts)
    .filter((author) => posts.some((entry) => authoredBy(entry, author.id)))
    .flatMap((author) => (author.href ? [author.href] : []));
  return [...authorPaths, ...tagPaths];
}

/**
 * Tag and author pages, and those of each translation: a translation has the
 * original's tags and authors, so its listing pages follow from the posts it
 * translates, below its own path.
 */
function listingUrls(
  indexable: (BlogEntry | ChangelogEntry)[],
  withTranslations: boolean
): string[] {
  const own = href();
  const paths = [
    ...listingPaths(indexable),
    ...(withTranslations ? listedTranslations() : []).flatMap((unit) =>
      listingPaths(
        indexable.filter((entry) =>
          entryTranslations(entry.id).some(
            (page) => page.segment === unit.segment && page.indexable
          )
        )
      )
        .filter(
          (path) =>
            path === own || path.startsWith(`${own === "/" ? "" : own}/`)
        )
        .map(
          (path) => `${unit.mount}${path.slice(own === "/" ? 0 : own.length)}`
        )
    ),
  ];
  return paths.map((path) => `<url><loc>${absoluteUrl(path)}</loc></url>`);
}

export const GET: APIRoute = async () => {
  const entries = await getAreaEntries();
  const indexable = params.noindex
    ? []
    : entries.filter(
        (entry) =>
          !(entry.data.draft || ("noindex" in entry.data && entry.data.noindex))
      );
  const lastModified = indexable.map((entry) =>
    "updated" in entry.data && entry.data.updated
      ? entry.data.updated
      : entry.data.date
  );
  const newest = lastModified.reduce<Date | null>(
    (latest, date) => (latest && latest > date ? latest : date),
    null
  );
  // The site's own sitemap also lists the translations, each URL with all of
  // its languages; a translation's build keeps a sitemap only for itself.
  const listsTranslations = !params.segment;
  const alternateLinks = (
    links: { language: string; href: string }[],
    fallback: string
  ) =>
    links.length > 1
      ? [
          ...links.map(
            (link) =>
              `<xhtml:link rel="alternate" hreflang="${link.language}" href="${absoluteUrl(link.href)}"/>`
          ),
          `<xhtml:link rel="alternate" hreflang="x-default" href="${absoluteUrl(fallback)}"/>`,
        ].join("")
      : "";
  const homes = listsTranslations
    ? pageLanguages("index", href()).filter((home) => !home.current)
    : [];
  const homeLinks = listsTranslations
    ? alternateLinks(pageLanguages("index", href()), href())
    : "";
  const urls = [
    `<url><loc>${absoluteUrl(href())}</loc>${newest ? `<lastmod>${isoDate(newest)}</lastmod>` : ""}${homeLinks}</url>`,
    ...homes.map(
      (home) => `<url><loc>${absoluteUrl(home.href)}</loc>${homeLinks}</url>`
    ),
    ...indexable.flatMap((entry, index) => {
      const lastmod = isoDate(lastModified[index] ?? entry.data.date);
      const translated = listsTranslations
        ? entryTranslations(entry.id).filter((page) => page.indexable)
        : [];
      const links = alternateLinks(
        [
          { language: config.language ?? "en", href: href(entry.id) },
          ...translated,
        ],
        href(entry.id)
      );
      return [
        `<url><loc>${absoluteUrl(href(entry.id))}</loc><lastmod>${lastmod}</lastmod>${links}</url>`,
        ...translated.map(
          (page) =>
            `<url><loc>${absoluteUrl(page.href)}</loc><lastmod>${page.lastModified}</lastmod>${links}</url>`
        ),
      ];
    }),
    ...listingUrls(indexable, listsTranslations),
  ];
  const list = params.noindex ? "" : urls.join("");
  // The xhtml namespace only appears with translations, so other sitemaps stay as they were.
  const xhtml = list.includes("<xhtml:link")
    ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    : "";
  const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${xhtml}>${list}</urlset>`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
