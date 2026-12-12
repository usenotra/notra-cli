import type { ListedAuthor } from "../types/authors";
import type { BlogEntry, ChangelogEntry } from "../types/entries";
import type {
  SlotArea,
  SlotAuthor,
  SlotChangelogEntry,
  SlotCommonData,
  SlotPost,
  SlotSite,
} from "../types/site-files";
import { authorSocialLabel } from "../utils/author-social-label";
import { excerpt } from "../utils/excerpt";
import { mountPath } from "../utils/paths";
import { authorsOf } from "./authors";
import { formatDate } from "./dates";
import { getBlogEntries } from "./entries";
import { language } from "./i18n";
import {
  absoluteUrl,
  areaDescription,
  areaTitle,
  config,
  href,
  params,
} from "./params";
import { entryTagNames } from "./tags";
import { sectionMount } from "./translations";

function slotSite(): SlotSite {
  return { name: config.name, description: config.description };
}

export function slotArea(): SlotArea {
  const path = href();
  return {
    id: params.area,
    title: areaTitle(params.area),
    description: areaDescription(params.area),
    url: absoluteUrl(path),
    path,
  };
}

const slotPostCache = new WeakMap<BlogEntry, SlotPost>();

async function slotPosts(): Promise<SlotPost[]> {
  const mount = sectionMount("blog");
  if (!mount) {
    return [];
  }
  return (await getBlogEntries()).map((entry) => {
    const cached = slotPostCache.get(entry);
    if (cached) {
      return cached;
    }
    const post = slotPost(entry, authorsOf(entry), mount);
    slotPostCache.set(entry, post);
    return post;
  });
}

export async function slotCommonData(): Promise<SlotCommonData> {
  return {
    site: slotSite(),
    area: slotArea(),
    language,
    posts: await slotPosts(),
  };
}

export function slotPost(
  entry: BlogEntry,
  authors = authorsOf(entry),
  mount = params.mount
): SlotPost {
  const path = mountPath(mount, entry.id);
  return {
    title: entry.data.title,
    description: entry.data.description ?? excerpt(entry.body),
    date: formatDate(entry.data.date),
    tags: entryTagNames(entry),
    authors: authors.map((author) => ({
      name: author.name,
      title: author.title,
      url:
        author.href && author.id
          ? absoluteUrl(mountPath(mount, `author/${author.id}`))
          : author.url,
    })),
    url: absoluteUrl(path),
    path,
  };
}

export function slotAuthor(
  author: ListedAuthor,
  postCount: number
): SlotAuthor {
  const path = author.href ?? href(`author/${author.id}`);
  return {
    id: author.id,
    name: author.name,
    title: author.title,
    bio: author.bio,
    avatar: author.avatar,
    url: author.socials.find((social) => social.kind === "website")?.url,
    href: absoluteUrl(path),
    path,
    socials: author.socials.map((social) => ({
      ...social,
      label: authorSocialLabel(social),
    })),
    postCount,
  };
}

export function slotChangelogEntry(entry: ChangelogEntry): SlotChangelogEntry {
  const path = href(entry.id);
  return {
    title: entry.data.title,
    version: entry.data.version,
    date: formatDate(entry.data.date),
    url: absoluteUrl(path),
    path,
  };
}
