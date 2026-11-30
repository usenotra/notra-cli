import {
  WEBMCP_SEARCH_MAX_LIMIT,
  WEBMCP_SEARCH_QUERY_MAX_CHARS,
} from "../constants/webmcp";

export const webMcpSearchInputSchema = {
  type: "object",
  properties: {
    query: {
      type: "string",
      minLength: 1,
      maxLength: WEBMCP_SEARCH_QUERY_MAX_CHARS,
      description:
        'What to look for, in plain words. Example: "pricing changes" or "v2.3".',
    },
    limit: {
      type: "integer",
      minimum: 1,
      maximum: WEBMCP_SEARCH_MAX_LIMIT,
      description: `How many results to return, from 1 to ${WEBMCP_SEARCH_MAX_LIMIT}. Defaults to 5.`,
    },
  },
  required: ["query"],
  additionalProperties: false,
} as const;

export const webMcpReadInputSchema = {
  type: "object",
  properties: {
    path: {
      type: "string",
      minLength: 1,
      description:
        'Page path or URL on this site, from a search result. Example: "/blog/launch-week".',
    },
    section: {
      type: "string",
      description: "Heading to read, from the sections list or as an #anchor.",
    },
    offset: {
      type: "integer",
      minimum: 0,
      description:
        "Where to continue reading, from the previous result. Defaults to 0.",
    },
  },
  required: ["path"],
  additionalProperties: false,
} as const;

export const webMcpOpenInputSchema = {
  type: "object",
  properties: {
    path: {
      type: "string",
      minLength: 1,
      description: 'Page path or URL on this site. Example: "/changelog".',
    },
    section: {
      type: "string",
      description: "Heading to scroll to after the page opens.",
    },
  },
  required: ["path"],
  additionalProperties: false,
} as const;
