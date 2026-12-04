import type { CollectionEntry } from "astro:content";

export type BlogEntry = CollectionEntry<"blog">;
export type ChangelogEntry = CollectionEntry<"changelog">;

export interface DatedEntry {
  data: { date: Date };
}

export interface EntryIdOptions {
  entry: string;
}

export interface FeaturedEntries {
  featured: BlogEntry[];
  rest: BlogEntry[];
}

export interface BlogPostProps {
  entry: BlogEntry;
}

export interface ChangelogEntryProps {
  entry: ChangelogEntry;
  standalone?: boolean;
  layout?: "timeline" | "cards" | "compact";
}

export interface ChangelogMinimapItem {
  anchor: string;
  title: string;
  date: string;
  description?: string;
}

export interface ChangelogMinimapProps {
  items: ChangelogMinimapItem[];
}

export interface CardImages {
  show: boolean;
  placeholder: boolean;
}

export interface PostCardProps {
  entry: BlogEntry;
  headingLevel?: "h2" | "h3";
  variant?: "card" | "feature" | "row" | "box";
  featured?: boolean;
  images?: CardImages;
  showAuthor?: boolean;
  tile?: boolean;
  priority?: boolean;
}

export interface RelatedPostsProps {
  entries: BlogEntry[];
}

export interface PostPaginationProps {
  next?: BlogEntry;
  previous?: BlogEntry;
}

export type EntryPageProps =
  | { kind: "blog"; entry: BlogEntry }
  | { kind: "changelog"; entry: ChangelogEntry };
