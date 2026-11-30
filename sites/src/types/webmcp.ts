export type WebMcpArea = "blog" | "changelog";

export interface WebMcpConfigArea {
  area: WebMcpArea;
  title: string;
  mount: string;
  baseMount: string;
}

export interface WebMcpConfig {
  siteName: string;
  publicOrigin: string;
  areas: WebMcpConfigArea[];
}

interface WebMcpToolAnnotations {
  readOnlyHint?: boolean;
}

export interface WebMcpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: WebMcpToolAnnotations;
  execute: (input: unknown) => Promise<string>;
}

export interface ModelContext {
  registerTool: (tool: WebMcpTool) => unknown;
}

export interface WebMcpIndexEntry {
  title: string;
  path: string;
  description: string;
  group: string;
}

export interface WebMcpSearchInput {
  query: string;
  limit: number;
}

export interface WebMcpReadInput {
  path: string;
  section: string;
  offset: number;
}

export interface WebMcpOpenInput {
  path: string;
  section: string;
}

export interface WebMcpPageTarget {
  pathname: string;
  search: string;
  section: string;
}

export interface WebMcpHeading {
  level: number;
  text: string;
  offset: number;
}

export interface WebMcpReadOptions {
  markdown: string;
  path: string;
  section: string;
  offset: number;
}

export type WebMcpParsed<T> =
  | { ok: true; value: T }
  | { ok: false; error: string };

declare global {
  interface Navigator {
    modelContext?: ModelContext;
  }
  interface Document {
    modelContext?: ModelContext;
  }
}
