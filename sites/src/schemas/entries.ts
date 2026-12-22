import { z } from "astro/zod";

import { AUTHOR_AVATAR, AUTHOR_ID, HTTP_PROTOCOL } from "../constants/entries";
import { utcEntryDate } from "../utils/dates";

const linkSchema = z.url({
  protocol: HTTP_PROTOCOL,
  error: "Use a full http(s):// URL",
});

export const entryAuthorSchema = z.object({
  id: z
    .string()
    .trim()
    .regex(AUTHOR_ID, "Use lowercase letters, digits and dashes for author ids")
    .optional(),
  name: z.string().trim().min(1),
  title: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  avatar: z
    .string()
    .trim()
    .regex(AUTHOR_AVATAR, "Use a path like /images/jan.jpg or an https:// URL")
    .optional(),
  url: linkSchema.optional(),
  x: linkSchema.optional(),
  linkedin: linkSchema.optional(),
  github: linkSchema.optional(),
  youtube: linkSchema.optional(),
  bluesky: linkSchema.optional(),
  mastodon: linkSchema.optional(),
  threads: linkSchema.optional(),
  instagram: linkSchema.optional(),
});

// Validation rejects dates it can't read before Astro runs.
const entryDate = z.preprocess(utcEntryDate, z.coerce.date());

const authorRefSchema = z.union([z.string(), entryAuthorSchema]);

export const blogEntrySchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
  date: entryDate,
  updated: entryDate.optional(),
  author: z.union([authorRefSchema, z.array(authorRefSchema)]).optional(),
  image: z.string().optional(),
  imageAlt: z.string().trim().optional(),
  tags: z.array(z.string()).default([]),
  featured: z.boolean().default(false),
  draft: z.boolean().default(false),
  hidden: z.boolean().default(false),
  noindex: z.boolean().default(false),
  /** false keeps the post out of the newsletter. */
  newsletter: z.boolean().default(true),
  notraId: z.string().trim().optional(),
});

export const changelogEntrySchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().optional(),
  date: entryDate,
  version: z.string().trim().optional(),
  tags: z.array(z.string()).default([]),
  image: z.string().optional(),
  imageAlt: z.string().trim().optional(),
  draft: z.boolean().default(false),
  hidden: z.boolean().default(false),
  /** false keeps the entry out of the newsletter. */
  newsletter: z.boolean().default(true),
  notraId: z.string().trim().optional(),
});
