import type { APIRoute } from "astro";

import type { AreaPages } from "../../compiler/types/agent-files";
import { authorsOf } from "../lib/authors";
import { getBlogRoutes, getChangelogRoutes } from "../lib/entries";
import {
  areaDescription,
  areaTitle,
  config,
  href,
  params,
} from "../lib/params";
import { entryTagNames } from "../lib/tags";
import { isoDate } from "../utils/dates";
import { excerpt } from "../utils/excerpt";
import { languageName } from "../utils/site-language";

export const GET: APIRoute = async () => {
  // A translation's pages are listed under its language, like "Acme Blog (Deutsch)".
  const title = params.segment
    ? `${areaTitle(params.area)} (${languageName(config.language ?? params.segment)})`
    : areaTitle(params.area);
  const common = {
    area: params.area,
    title,
    description: areaDescription(params.area),
  };
  const entries =
    params.area === "blog"
      ? (await getBlogRoutes()).map((entry) => ({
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
        }))
      : (await getChangelogRoutes()).map((entry) => ({
          path: href(entry.id),
          title: entry.data.title,
          description: entry.data.description,
          summary: excerpt(entry.body),
          date: isoDate(entry.data.date),
          version: entry.data.version,
          tags: entryTagNames(entry),
          hidden: entry.data.hidden,
          indexable: !(entry.data.hidden || entry.data.draft),
        }));
  return new Response(
    JSON.stringify({
      ...common,
      indexPath: href(),
      entries,
    } satisfies AreaPages),
    {
      headers: { "Content-Type": "application/json" },
    }
  );
};
