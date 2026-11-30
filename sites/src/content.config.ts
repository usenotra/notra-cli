import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";

import { params } from "./lib/params";
import { blogEntrySchema, changelogEntrySchema } from "./schemas/entries";
import { entryId } from "./utils/paths";

// A translation build reads its language's entries, written next to the originals.
const entries = `${params.workDir}/entries${params.segment ? `/${params.segment}` : ""}`;

const blog = defineCollection({
  loader: glob({
    pattern: "**/*.{md,mdx}",
    base: `${entries}/blog`,
    generateId: entryId,
  }),
  schema: blogEntrySchema,
});

const changelog = defineCollection({
  loader: glob({
    pattern: "**/*.{md,mdx}",
    base: `${entries}/changelog`,
    generateId: entryId,
  }),
  schema: changelogEntrySchema,
});

export const collections = { blog, changelog };
