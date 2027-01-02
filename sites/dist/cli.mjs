#!/usr/bin/env node

// compiler/cli.ts
import { randomBytes as randomBytes2 } from "node:crypto";
import { renameSync, watch as watch2 } from "node:fs";
import { mkdtemp as mkdtemp2, realpath, rm as rm6, writeFile as writeFile6 } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join as join16, resolve as resolve4 } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// ../../packages/sites-compiler/src/constants/validate.ts
var TEXT_SOURCE_FILE = /\.(?:mdx?|jsx?|json|txt|css|svg)$/i;
var MDX_FILE = /\.mdx$/i;
var SCRIPT_FILE = /\.jsx?$/i;
var SKIPPED_SCRIPT_MAX_WARNINGS = 50;
var MARKDOWN_CACHE_MAX_FILES = 512;
var MARKDOWN_CACHE_MAX_CHARS = 16384;
var MARKDOWN_CACHE_MAX_RESULTS = 128;
var COLLAPSED_WARNING_CODES = new Set([
  "unknown_prop",
  "frontmatter_unknown_key"
]);
var COLLAPSED_WARNING_EXAMPLES = 3;
var REDIRECT_LOOP_EXAMPLES = 5;
var ANY_SCHEME_AUTHOR_LINK_FIELDS = [
  "url",
  "x",
  "linkedin",
  "github",
  "youtube"
];
var BYTE_ORDER_MARK_FILE = /\.(?:mdx?|jsx?|json)$/i;
var RESERVED_ENTRY_SLUGS = [
  { pattern: /^tags(?:\/[^/]+)?$/, page: "the section's tag pages" },
  { pattern: /^author\/[^/]+$/, page: "author pages", areas: ["blog"] },
  { pattern: /^404$/, page: "the page for missing addresses" }
];

// ../../packages/sites-compiler/src/utils/diagnostics.ts
function hasErrors(diagnostics) {
  return diagnostics.some((diagnostic) => diagnostic.severity === "error");
}
function location(diagnostic) {
  return diagnostic.line ? `${diagnostic.file}:${diagnostic.line}` : String(diagnostic.file);
}
function collapseRepeatedWarnings(diagnostics) {
  const groups = new Map;
  for (const diagnostic of diagnostics) {
    if (COLLAPSED_WARNING_CODES.has(diagnostic.code)) {
      const key = `${diagnostic.code}\x00${diagnostic.message}`;
      const group = groups.get(key);
      if (group) {
        group.push(diagnostic);
      } else {
        groups.set(key, [diagnostic]);
      }
    }
  }
  return diagnostics.flatMap((diagnostic) => {
    const group = groups.get(`${diagnostic.code}\x00${diagnostic.message}`);
    if (!group) {
      return [diagnostic];
    }
    if (group[0] !== diagnostic) {
      return [];
    }
    const rest = group.slice(1);
    if (rest.length === 0) {
      return [diagnostic];
    }
    const examples = rest.slice(0, COLLAPSED_WARNING_EXAMPLES).map(location).join(", ");
    const more = rest.length > COLLAPSED_WARNING_EXAMPLES ? ", …" : "";
    return [
      {
        ...diagnostic,
        message: `${diagnostic.message} Also in ${rest.length} more place${rest.length === 1 ? "" : "s"}: ${examples}${more}.`
      }
    ];
  });
}

// ../../packages/sites-core/src/constants/entries.ts
var SITE_ENTRY_ID_PATTERN = String.raw`sent\_%`;
var SITE_ENTRY_FILE = /^(blog|changelog)\/(.+)\.(mdx?)$/;
var SITE_ENTRY_SLUG = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*$/;
var SITE_ENTRY_INDEX_SUFFIX = "/index";
var SITE_ENTRY_LANGUAGE_SUFFIX = /\.([a-z]{2,3}(?:-[a-z0-9]{1,8})*)$/i;
var SITE_ENTRY_CALENDAR_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/;
var SITE_ENTRY_DATE_TIME_WITHOUT_OFFSET = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[Tt ](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?$/;
var SITE_ENTRY_PADDED_DATE = /^\d{4}-\d{2}-\d{2}(?!\d)/;
var SITE_ENTRY_DATE_EXAMPLE = "2026-11-01";

// ../../packages/sites-core/src/constants/site-layout.ts
var SITE_NAVBAR_LINK_TYPES = [
  "github",
  "discord",
  "x",
  "linkedin",
  "youtube",
  "slack"
];
var SITE_SOCIAL_PLATFORMS = [
  "x",
  "github",
  "linkedin",
  "youtube",
  "discord",
  "slack",
  "instagram",
  "facebook",
  "bluesky",
  "threads",
  "reddit",
  "medium",
  "telegram",
  "hacker-news",
  "website"
];
var SITE_CONTEXTUAL_OPTIONS = [
  "copy",
  "view",
  "chatgpt",
  "claude",
  "t3chat",
  "perplexity",
  "grok"
];
var SITE_CHROME_FILES = ["header.mdx", "footer.mdx"];
var SITE_SLOTS_DIR = "slots";
var SITE_SLOT_NAMES = [
  "blog-hero",
  "changelog-hero",
  "author-hero",
  "before-post",
  "after-post",
  "sidebar",
  "after-changelog-entry",
  "before-footer"
];
var SITE_ICON_NAMES = [
  "arrow-left",
  "arrow-right",
  "arrow-up-right",
  "bell",
  "book",
  "book-marked",
  "book-open",
  "bookmark",
  "box",
  "briefcase",
  "building-2",
  "calendar",
  "chart-line",
  "check",
  "chevron-down",
  "circle-check",
  "circle-help",
  "clock",
  "close",
  "cloud",
  "code",
  "compass",
  "copy",
  "cpu",
  "credit-card",
  "database",
  "dollar-sign",
  "download",
  "external-link",
  "file-text",
  "flag",
  "gift",
  "git-branch",
  "github",
  "globe",
  "graduation-cap",
  "handshake",
  "headphones",
  "heart",
  "house",
  "image",
  "info",
  "layers",
  "layout-dashboard",
  "library",
  "life-buoy",
  "lightbulb",
  "link",
  "linkedin",
  "list",
  "lock",
  "mail",
  "map",
  "megaphone",
  "menu",
  "message-circle",
  "message-square",
  "mic",
  "monitor",
  "moon",
  "newspaper",
  "notebook-pen",
  "octagon-alert",
  "package",
  "palette",
  "pen-line",
  "play",
  "plus",
  "puzzle",
  "rocket",
  "rss",
  "search",
  "settings",
  "shield",
  "sparkles",
  "star",
  "sticky-note",
  "sun",
  "tag",
  "terminal",
  "text-align-start",
  "triangle-alert",
  "trophy",
  "user",
  "users",
  "video",
  "wrench",
  "x",
  "youtube",
  "zap"
];
var SITE_AUTHOR_PAGE_LAYOUTS = ["inline", "stacked"];

// ../../packages/sites-core/src/constants/sites.ts
var SITE_AREAS = ["blog", "changelog"];
var SITE_CONFIG_FILENAME = "blog.json";
var SITE_ASSETS_DIR = "_notra/assets";
var SITE_IMAGE_COPIES_DIR = `${SITE_ASSETS_DIR}/images`;
var SITE_IMAGE_COPY_PATH = new RegExp(`/${SITE_IMAGE_COPIES_DIR}/([a-z0-9-]+-[0-9a-f]{10}-\\d+\\.webp)$`);
var SITE_IMAGE_CACHE_DIR = "image-cache";
var SITE_PREVIEW_HOST_SEPARATOR = "--";
var SITE_SLUG_MIN_LENGTH = 3;
var SITE_SLUG_MAX_LENGTH = 40;
var DNS_HOSTNAME_MAX_LENGTH = 253;
var SITE_RESERVED_SLUGS = new Set([
  "www",
  "app",
  "api",
  "admin",
  "assets",
  "cdn",
  "docs",
  "mail",
  "notra",
  "preview",
  "previews",
  "static",
  "status"
]);
var SITE_UNAVAILABLE_SLUGS = new Set([
  "abuse",
  "account",
  "accounts",
  "administrator",
  "auth",
  "autoconfig",
  "autodiscover",
  "billing",
  "checkout",
  "cname",
  "console",
  "dashboard",
  "dns",
  "email",
  "fallback",
  "ftp",
  "gateway",
  "help",
  "hostmaster",
  "identity",
  "imap",
  "ingest",
  "internal",
  "intranet",
  "invoice",
  "invoices",
  "localhost",
  "login",
  "logout",
  "mta-sts",
  "no-reply",
  "noreply",
  "ns1",
  "ns2",
  "oauth",
  "oauth2",
  "origin",
  "password",
  "pay",
  "payment",
  "payments",
  "pop3",
  "portal",
  "postmaster",
  "recovery",
  "register",
  "reset",
  "root",
  "secure",
  "security",
  "sftp",
  "signin",
  "signout",
  "signup",
  "sites",
  "smtp",
  "sso",
  "staging",
  "support",
  "verify",
  "vpn",
  "wallet",
  "webmail",
  "webmaster"
]);
var SITE_MOUNT_MAX_SEGMENTS = 3;
var SITE_PREVIEW_SESSION_SECONDS = 60 * 60 * 12;
var SITE_PREVIEW_MEMBER_SESSION_SECONDS = 60 * 60;
var SITE_PREVIEW_MEMBER_RENEW_SECONDS = 60 * 60 * 24 * 7;
var SITE_PREVIEW_SHARE_LINK_SECONDS = 60 * 60 * 24 * 7;
var POST_PREVIEW_LIFETIMES = {
  "1h": 60 * 60,
  "1d": 60 * 60 * 24,
  "3d": 60 * 60 * 24 * 3,
  "7d": 60 * 60 * 24 * 7
};
var SITE_PREVIEW_SIGN_IN_STATE_SECONDS = 60 * 15;
var SITE_PREVIEW_SILENT_PAUSE_SECONDS = 60 * 10;
var SITE_PREVIEW_REVIEW_MAX_BODY_BYTES = 96 * 1024;
var SITE_PREVIEW_PASSWORD_ALGORITHM = "PBKDF2-SHA256";
var SITE_BUILD_LIMITS = {
  buildTimeoutSeconds: 10 * 60,
  maxOutputBytes: 500 * 1024 * 1024,
  maxOutputFiles: 20000,
  maxSingleFileBytes: 25 * 1024 * 1024,
  maxSourceBytes: 200 * 1024 * 1024,
  maxSourceFiles: 1e4,
  maxBuildLogBytes: 512 * 1024,
  maxConcurrentBuilds: 20,
  maxConcurrentBuildsPerSite: 2,
  maxDeploymentsPerOrganizationPerDay: 300
};
var SITE_SOURCE_ROOT_ENTRIES = [
  SITE_CONFIG_FILENAME,
  "blog",
  "changelog",
  "snippets",
  "public",
  "style.css",
  "styles",
  "script.js",
  "scripts",
  ...SITE_CHROME_FILES,
  SITE_SLOTS_DIR
];
var SITE_SOURCE_ROOTS = new Set(SITE_SOURCE_ROOT_ENTRIES);
var SITE_CUSTOM_SCRIPT_FILENAME = "script.js";
var SITE_CUSTOM_SCRIPTS_DIR = "scripts";
var SITE_SOURCE_EXTENSIONS = [
  ".md",
  ".mdx",
  ".jsx",
  ".js",
  ".json",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".svg",
  ".ico",
  ".mp4",
  ".webm",
  ".pdf",
  ".txt",
  ".woff",
  ".woff2",
  ".ttf",
  ".otf",
  ".css",
  ".riv",
  ".wasm"
];
var SITE_INJECTED_REACT_HOOKS = [
  "useState",
  "useEffect",
  "useRef",
  "useCallback",
  "useMemo",
  "useContext",
  "useReducer",
  "useId",
  "useLayoutEffect",
  "useTransition",
  "useDeferredValue"
];
var SITE_PREVIEW_VISIBILITIES = ["public", "protected"];
var SITE_STATUSES = ["active", "suspended"];
var SITE_SUSPENSION_CATEGORIES = [
  "phishing",
  "malware",
  "deceptive_redirects",
  "spam",
  "terms"
];
var SITE_FAVICON_DIR = "_notra/favicon";
var SITE_FAVICON_HOST = /^(?=.{1,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
var SITE_FAVICON_MAX_HOSTS = 2;
var SITE_FAVICON_MAX_BYTES = 256 * 1024;
var SITE_FAVICON_FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#71717a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;
var SITE_ENGAGEMENT_MAX_VISIBLE_MS = 30 * 60 * 1000;

// ../../packages/sites-core/src/constants/source.ts
var SITE_IGNORE_FILENAME = ".notraignore";
var SITE_IGNORE_MAX_BYTES = 512 * 1024;
var SITE_GIT_ATTRIBUTES_MAX_BYTES = 64 * 1024;
var SITE_SOURCE_ALLOWED_EXTENSIONS = new Set(SITE_SOURCE_EXTENSIONS);
var SITE_ARD_SOURCE_DIRECTORY = "public/.well-known";
var SITE_ARD_SOURCE_PATHS = new Set([
  `${SITE_ARD_SOURCE_DIRECTORY}/ard.json`,
  `${SITE_ARD_SOURCE_DIRECTORY}/ai-catalog.json`
]);
var SITE_SOURCE_SAFE_SEGMENT = /^[A-Za-z0-9._@()+ -]+$/;
var SITE_SOURCE_BYTE_ORDER_MARK = "\uFEFF";

// ../../packages/sites-core/src/constants/site-config.ts
var SITE_HEX_COLOR = /^#(?:[0-9a-fA-F]{3}){1,2}$/;
var SITE_LINK_HREF = /^(?:\/(?!\/)|https?:\/\/|mailto:)/;
var SITE_REDIRECT_PLACEHOLDER = /^:[A-Za-z_]\w*$/;
var SITE_REDIRECT_PLACEHOLDER_IN_TEXT = /:([A-Za-z_]\w*)/;
var SITE_REDIRECT_DESTINATION_ORIGIN = /^[a-z][a-z\d+.-]*:(?:\/\/[^/?#]*)?/i;
var SITE_BY_MODE_SETTINGS = new Set([
  "logo",
  "favicon",
  "background.image",
  "banner.color"
]);
var SITE_REDIRECT_MAX_HOPS = 20;
var SITE_REDIRECT_RELATIVE_ORIGIN = "https://site.invalid";
var SITE_REDIRECT_ANY_VALUE = "";
var SITE_REDIRECT_SAMPLE_SEGMENT = "example";
var SITE_ICON_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
var SITE_META_TAG_NAME = /^[a-z][a-z0-9:_.-]*$/i;
var SITE_AUTHOR_ID = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
var SITE_AUTHOR_AVATAR = /^(?:\/(?!\/)|https:\/\/)/;
var SITE_DEFAULT_PRIMARY_COLOR = "#8B5CF6";
var SITE_APPEARANCE_STORAGE_KEY = /^[A-Za-z0-9._-]{1,64}$/;
var SITE_DEFAULT_APPEARANCE_STORAGE_KEY = "notra-theme";
var SITE_FONT_WEIGHT_RANGE = /^(?:[1-8]\d\d|900) (?:[1-8]\d\d|900)$/;
var SITE_FONT_FACES_MAX = 12;
var SITE_COOKIE_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
var SITE_LANGUAGE_TAG = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/;

// ../../packages/sites-core/src/constants/site-themes.ts
var SITE_DEFAULT_THEME = "notra";
var SITE_BUILTIN_THEME_IDS = ["notra"];
var SITE_THEMES_DIR = "themes";
var SITE_THEME_MANIFEST = "theme.json";
var SITE_THEME_NAME = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;
var SITE_THEME_PATH = /^\.\/themes\/([a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?)$/;
var SITE_THEME_MANIFEST_PATH = /^themes\/[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?\/theme\.json$/;
var SITE_THEME_TOKEN_KEYS = [
  "background",
  "foreground",
  "card",
  "muted",
  "muted-foreground",
  "border",
  "success",
  "warning",
  "info",
  "destructive"
];
var SITE_BUILTIN_THEMES = {
  notra: {
    name: "notra",
    version: "1.0.0",
    description: "The Notra Sites theme.",
    tokens: {}
  }
};

// ../../packages/sites-core/src/constants/integrations.ts
var UMAMI_SCRIPT_URL = "https://cloud.umami.is/script.js";
var UMAMI_CONNECT_ORIGIN = "https://gateway.umami.is";
var GOOGLE_TAG_ORIGIN = "https://www.googletagmanager.com";
var GOOGLE_ANALYTICS_CONNECT_ORIGINS = [
  GOOGLE_TAG_ORIGIN,
  "https://*.google-analytics.com",
  "https://*.google.com"
];
var GA4_MEASUREMENT_ID = /^G-[A-Z0-9]{4,16}$/;
var DATABUDDY_SCRIPT_URL = "https://cdn.databuddy.cc/databuddy.js";
var DATABUDDY_REPLAY_SCRIPT_URL = "https://cdn.databuddy.cc/replay.js";
var DATABUDDY_API_URL = "https://basket.databuddy.cc";
var DATABUDDY_CLIENT_ID = /^[A-Za-z0-9_-]{8,64}$/;
var DATABUDDY_CLIENT_ID_MESSAGE = "Copy the Client ID from your Databuddy website settings";
var DATABUDDY_PATH_PATTERN = /^\/[^\s"'<>]{0,199}$/;
var DATABUDDY_MAX_PATH_PATTERNS = 50;
var DATABUDDY_MAX_BATCH_SIZE = 50;
var DATABUDDY_MAX_RETRIES = 10;
var DATABUDDY_MAX_DELAY_MS = 60000;
var CAMEL_CASE_BOUNDARY = /[A-Z]/g;
var TRAILING_SLASHES = /\/+$/;
var CAPLESS_SCRIPT_URL = "https://c.capless.sh/c.js";
var CAPLESS_KEY = /^cs_[A-Za-z0-9_-]{8,128}$/;
var RYBBIT_SCRIPT_URL = "https://app.rybbit.io/api/script.js";
var RYBBIT_SITE_ID = /^[A-Za-z0-9]{1,32}$/;
var RYBBIT_SITE_ID_MESSAGE = "Copy the Site ID from your Rybbit tracking code";
var RYBBIT_PATH_PATTERN = /^(?:\/[^\s"'<>]{0,199}|re:\S{1,200})$/;
var RYBBIT_NAMESPACE = /^[A-Za-z_$][\w$]{0,63}$/;
var RYBBIT_CSS_CLASS = /^-?[_A-Za-z][\w-]{0,99}$/;
var RYBBIT_MAX_PATTERNS = 50;
var RYBBIT_MAX_TAG_LENGTH = 256;
var RYBBIT_MAX_SELECTOR_LENGTH = 500;
var RYBBIT_MAX_DELAY_MS = 60000;
var RYBBIT_MIN_REPLAY_BATCH_INTERVAL_MS = 1000;
var RYBBIT_MAX_REPLAY_BATCH_SIZE = 1000;
var DATAFAST_SCRIPT_URL = "https://datafa.st/js/script.js";
var DATAFAST_API_URL = "https://datafa.st/api/events";
var DATAFAST_WEBSITE_ID = /^dfid_[A-Za-z0-9_-]{6,64}$/;
var DATAFAST_WEBSITE_ID_MESSAGE = "Copy the website ID (dfid_…) from your DataFast tracking code";
var DATAFAST_MAX_ALLOWED_HOSTNAMES = 50;
var ONEDOLLARSTATS_SCRIPT_URL = "https://assets.onedollarstats.com/stonks.js";
var ONEDOLLARSTATS_COLLECTOR_URL = "https://collector.onedollarstats.com/events";
var ONEDOLLARSTATS_HOSTNAME_MESSAGE = "Use the domain as added in OneDollarStats, e.g. acme.com";
var ONEDOLLARSTATS_PROP_NAME = /^[^\s;=]{1,64}$/;
var ONEDOLLARSTATS_PROP_VALUE = /^[^;=]{1,200}$/;
var SIMPLE_ANALYTICS_SCRIPT_URL = "https://scripts.simpleanalyticscdn.com/latest.js";
var SIMPLE_ANALYTICS_QUEUE_ORIGIN = "https://queue.simpleanalyticscdn.com";
var SIMPLE_ANALYTICS_HOSTNAME_MESSAGE = "Use the domain as added in Simple Analytics, e.g. acme.com";
var SIMPLE_ANALYTICS_PAGE_PATTERN = /^\/?[^\s"'<>,]{1,200}$/;
var SIMPLE_ANALYTICS_PARAM = /^[A-Za-z0-9_.~-]{1,100}$/;
var SIMPLE_ANALYTICS_GLOBAL = /^[A-Za-z_$][\w$]{0,63}$/;
var SIMPLE_ANALYTICS_METRICS = [
  "referrer",
  "utm",
  "country",
  "session",
  "timeonpage",
  "scrolled",
  "useragent",
  "screensize",
  "viewportsize",
  "language",
  "querykeys"
];
var SIMPLE_ANALYTICS_MAX_ITEMS = 50;
var SIMPLE_ANALYTICS_MAX_PING_SECONDS = 86400;
var PLAUSIBLE_SCRIPT_URL = "https://plausible.io/js/script.js";
var POSTHOG_DEFAULT_API_HOST = "https://us.i.posthog.com";
var POSTHOG_CSP_ORIGIN = "https://*.posthog.com";
var POSTHOG_LOADER = '!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);';
var HOST = String.raw`(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}`;
var PORT = String.raw`(?::(?:\d{1,4}|[0-5]\d{4}|6[0-4]\d{3}|65[0-4]\d{2}|655[0-2]\d|6553[0-5]))?`;
var HOSTNAME = new RegExp(`^${HOST}$`);
var HOSTNAME_WITH_PORT = new RegExp(`^${HOST}${PORT}$`);
var HTTPS_BASE_URL = new RegExp(String.raw`^https:\/\/${HOST}${PORT}(?:\/[A-Za-z0-9._~-]+)*\/*$`);
var HTTPS_SCRIPT_URL = new RegExp(String.raw`^https:\/\/${HOST}${PORT}(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9._~-]+)+$`);
var RYBBIT_SCRIPT_URL_PATTERN = new RegExp(String.raw`^https:\/\/${HOST}${PORT}(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9._~-]+)*\/script\.js$`);
var SIMPLE_ANALYTICS_SCRIPT_URL_PATTERN = new RegExp(String.raw`^https:\/\/${HOST}${PORT}(?:\/(?!\.{1,2}(?:\/|$))[A-Za-z0-9._~-]+)*\/[A-Za-z0-9._~-]+\.js$`);
var CSP_ORIGIN = new RegExp(String.raw`^(?:https|wss):\/\/(?:\*\.)?${HOST}${PORT}$`);
var POSTHOG_API_KEY = /^phc_[A-Za-z0-9]{20,64}$/;
var C15T_ANALYTICS_CATEGORY = "measurement";
var C15T_HOST_STORAGE_KEY = "__Host-c15t";
var C15T_SCRIPT_CATEGORIES = [
  "measurement",
  "marketing",
  "functionality",
  "experience"
];
var C15T_SCRIPT_PATH = /^(?!\/)(?!.*\.\.)[\w./-]+\.js$/i;
var C15T_LOCALES = [
  "bg",
  "cs",
  "cy",
  "da",
  "de",
  "el",
  "en",
  "es",
  "et",
  "fi",
  "fr",
  "ga",
  "gu",
  "he",
  "hi",
  "hr",
  "hu",
  "id",
  "is",
  "it",
  "lb",
  "lt",
  "lv",
  "mt",
  "nb",
  "nl",
  "nn",
  "pl",
  "pt",
  "rm",
  "ro",
  "sk",
  "sl",
  "sv",
  "zh"
];
var C15T_ACTION_DIRECTIONS = ["row", "column"];
var C15T_UI_PROFILES = ["compact", "balanced", "strict"];
var C15T_FLOATING_POSITIONS = [
  "bottom-left",
  "bottom-right",
  "top-left",
  "top-right",
  "bottom-center",
  "top-center"
];
var C15T_BAR_POSITIONS = ["top", "bottom"];
var C15T_WIDGET_POSITIONS = [
  "bottom-left",
  "bottom-right",
  "top-left",
  "top-right"
];
var C15T_STORAGE_MAX_EXPIRY_DAYS = 730;
var C15T_COLOR_TOKENS = [
  "primary",
  "primaryHover",
  "textOnPrimary",
  "surface",
  "surfaceHover",
  "border",
  "borderHover",
  "text",
  "textMuted",
  "overlay",
  "switchTrack",
  "switchTrackActive",
  "switchThumb"
];
var C15T_RADII = ["none", "small", "medium", "large"];

// ../../packages/sites-core/src/constants/security.ts
var SITE_CSP_MAX_SCRIPT_HASHES = 100;
var SITE_CSP_MAX_LENGTH = 16384;
var SITE_CSP_MAX_ALLOWED_ORIGINS = 32;
var SITE_CSP_STATIC_DIRECTIVES = [
  "object-src 'none'",
  "base-uri 'self'"
];

// ../../packages/sites-core/src/schemas/site-integrations.ts
import { z } from "zod";
var httpsScriptUrlSchema = z.string().trim().regex(HTTPS_SCRIPT_URL, "Use the full https:// script URL including its path, without query or hash").optional();
var httpsBaseUrlSchema = z.string().trim().regex(HTTPS_BASE_URL, "Use an https:// URL without query or hash").overwrite((value) => value.replace(TRAILING_SLASHES, "")).optional();
var optionalBooleanSchema = z.boolean().optional();
var caplessSchema = z.strictObject({
  key: z.string({
    error: "Copy the public key (cs_…) from your Capless tracking code"
  }).trim().regex(CAPLESS_KEY, "Copy the public key (cs_…) from your Capless tracking code").describe("Public Capless ingest key (cs_…) from your tracking code (data-key). It can only write events, so it is safe in HTML.")
});
var datafastSchema = z.strictObject({
  websiteId: z.string({ error: DATAFAST_WEBSITE_ID_MESSAGE }).trim().regex(DATAFAST_WEBSITE_ID, DATAFAST_WEBSITE_ID_MESSAGE).describe("Public DataFast website ID (dfid_…) from your tracking code (data-website-id). No API key is needed."),
  domain: z.string({ error: "Use the domain as added in DataFast, e.g. acme.com" }).trim().toLowerCase().regex(HOSTNAME, "Use the domain as added in DataFast, e.g. acme.com").describe("Root domain registered in DataFast, without https:// (e.g. acme.com). DataFast sets its visitor cookies on this domain so subdomains share one visitor."),
  allowedHostnames: z.array(z.string().trim().toLowerCase().regex(HOSTNAME, "Use a hostname without https://, e.g. app.acme.io")).max(DATAFAST_MAX_ALLOWED_HOSTNAMES).optional().describe('Up to 50 other domains for cross-domain tracking, e.g. ["app.acme.io"]. Links to them carry the visitor and session IDs so a visit counts as one journey.'),
  apiUrl: z.string().trim().regex(HTTPS_SCRIPT_URL, "Use the full https:// URL of your events proxy, e.g. https://stats.acme.com/api/events").optional().describe("Full HTTPS URL that receives events instead of https://datafa.st/api/events, such as a proxy on your own domain."),
  disablePayments: optionalBooleanSchema.describe("Stop detecting Stripe, Polar and Lemon Squeezy checkout IDs in the page URL as payments (default: false)."),
  disableConsole: optionalBooleanSchema.describe("Silence the tracker's console messages (default: false)."),
  debug: optionalBooleanSchema.describe("Also track when the site is shown inside an iframe (default: false)."),
  allowLocalhost: optionalBooleanSchema.describe("Also track on localhost and *.localhost hostnames, which DataFast skips by default (default: false).")
});
var rybbitPathPatternsSchema = z.array(z.string().trim().regex(RYBBIT_PATH_PATTERN, "Use a path glob starting with /, e.g. /drafts/**, or a regex starting with re:")).max(RYBBIT_MAX_PATTERNS).optional();
var rybbitCssClassSchema = z.string().trim().regex(RYBBIT_CSS_CLASS, "Use a single CSS class name without the dot").optional();
var rybbitSelectorSchema = z.string().trim().min(1).max(RYBBIT_MAX_SELECTOR_LENGTH).optional();
var rybbitMaskInputOptionsSchema = z.strictObject({
  color: optionalBooleanSchema,
  date: optionalBooleanSchema,
  "datetime-local": optionalBooleanSchema,
  email: optionalBooleanSchema,
  month: optionalBooleanSchema,
  number: optionalBooleanSchema,
  password: optionalBooleanSchema,
  range: optionalBooleanSchema,
  search: optionalBooleanSchema,
  select: optionalBooleanSchema,
  tel: optionalBooleanSchema,
  text: optionalBooleanSchema,
  textarea: optionalBooleanSchema,
  time: optionalBooleanSchema,
  url: optionalBooleanSchema,
  week: optionalBooleanSchema
}).optional().describe(`Input types to mask when maskAllInputs is false, e.g. {"password": true, "email": true, "tel": true}. Replaces Rybbit's default of {"password": true, "email": true}.`);
var rybbitMouseInteractionsSchema = z.strictObject({
  MouseUp: optionalBooleanSchema,
  MouseDown: optionalBooleanSchema,
  Click: optionalBooleanSchema,
  ContextMenu: optionalBooleanSchema,
  DblClick: optionalBooleanSchema,
  Focus: optionalBooleanSchema,
  Blur: optionalBooleanSchema,
  TouchStart: optionalBooleanSchema,
  TouchMove_Departed: optionalBooleanSchema,
  TouchEnd: optionalBooleanSchema,
  TouchCancel: optionalBooleanSchema
});
var rybbitReplaySamplingSchema = z.strictObject({
  mousemove: z.union([z.boolean(), z.number().int().min(0).max(RYBBIT_MAX_DELAY_MS)]).optional().describe("Record mouse movement: false, true or the milliseconds between samples (default: false)."),
  mouseInteraction: z.union([z.boolean(), rybbitMouseInteractionsSchema]).optional().describe("Record mouse and touch interactions: true, false or one switch per interaction (default: Click, DblClick, Focus and Blur only)."),
  scroll: z.number().int().min(0).max(RYBBIT_MAX_DELAY_MS).optional().describe("Milliseconds between scroll samples (default: 500)."),
  media: z.number().int().min(0).max(RYBBIT_MAX_DELAY_MS).optional().describe("Milliseconds between media playback samples (default: 800)."),
  input: z.enum(["all", "last"]).optional().describe('Record every input change ("all") or only the final value ("last", default).')
}).optional().describe("How often the recorder samples visitor activity. Replaces Rybbit's defaults as a whole, so set every key you care about.");
var rybbitSlimDomOptionsSchema = z.strictObject({
  script: optionalBooleanSchema,
  comment: optionalBooleanSchema,
  headFavicon: optionalBooleanSchema,
  headWhitespace: optionalBooleanSchema,
  headMetaDescKeywords: optionalBooleanSchema,
  headMetaSocial: optionalBooleanSchema,
  headMetaRobots: optionalBooleanSchema,
  headMetaHttpEquiv: optionalBooleanSchema,
  headMetaAuthorship: optionalBooleanSchema,
  headMetaVerification: optionalBooleanSchema,
  headTitleMutations: optionalBooleanSchema
}).optional().describe("Parts of the page left out of recordings to keep them small. Replaces Rybbit's defaults (everything but script and headTitleMutations) as a whole.");
var rybbitReplaySchema = z.strictObject({
  sampleRate: z.number().int().min(0).max(100).optional().describe("Percentage of sessions to record, from 0 to 100 (default: 100)."),
  batchSize: z.number().int().min(1).max(RYBBIT_MAX_REPLAY_BATCH_SIZE).optional().describe("Recording events per upload (default: 250)."),
  batchInterval: z.number().int().min(RYBBIT_MIN_REPLAY_BATCH_INTERVAL_MS).max(RYBBIT_MAX_DELAY_MS).optional().describe("Milliseconds between uploads, at least 1000 (default: 5000)."),
  maskAllInputs: optionalBooleanSchema.describe("Mask every form input in recordings (default: true)."),
  maskInputOptions: rybbitMaskInputOptionsSchema,
  maskTextSelectors: z.array(z.string().trim().min(1).max(RYBBIT_MAX_SELECTOR_LENGTH)).max(RYBBIT_MAX_PATTERNS).optional().describe('CSS selectors whose text is masked in recordings, e.g. [".author-email"].'),
  maskTextClass: rybbitCssClassSchema.describe(`Class that masks an element's text in recordings (default: "rr-mask").`),
  blockClass: rybbitCssClassSchema.describe('Class that replaces an element with a placeholder in recordings (default: "rr-block").'),
  blockSelector: rybbitSelectorSchema.describe("CSS selector for elements replaced with a placeholder in recordings."),
  ignoreClass: rybbitCssClassSchema.describe('Class whose inputs are not recorded (default: "rr-ignore").'),
  ignoreSelector: rybbitSelectorSchema.describe("CSS selector for inputs that are not recorded."),
  collectFonts: optionalBooleanSchema.describe("Record web fonts so replays look like the live page (default: true)."),
  sampling: rybbitReplaySamplingSchema,
  slimDomOptions: rybbitSlimDomOptionsSchema
}).optional().describe("Session replay recorder options. Turn session replay on in your Rybbit site settings; these options only tune it.");
var rybbitSchema = z.strictObject({
  siteId: z.string({ error: RYBBIT_SITE_ID_MESSAGE }).trim().regex(RYBBIT_SITE_ID, RYBBIT_SITE_ID_MESSAGE).describe("Public Rybbit Site ID from your tracking code (the siteId in the script URL). No API key is needed."),
  scriptUrl: z.string().trim().regex(RYBBIT_SCRIPT_URL_PATTERN, "Use the URL of your Rybbit instance's script.js, e.g. https://stats.acme.com/api/script.js").optional().describe("Tracker script URL ending in /script.js. Defaults to https://app.rybbit.io/api/script.js; set it for a self-hosted or proxied Rybbit. Events and replays go to the same host."),
  skipPatterns: rybbitPathPatternsSchema.describe('Up to 50 path globs (* and **) or re: regexes that are never tracked, e.g. ["/drafts/**"]. Session replay ignores them.'),
  maskPatterns: rybbitPathPatternsSchema.describe('Up to 50 path globs or re: regexes whose matching paths are replaced by the pattern before sending, e.g. ["/authors/*"].'),
  debounce: z.number().int().min(0).max(RYBBIT_MAX_DELAY_MS).optional().describe("Milliseconds to wait after a client-side navigation before counting the page view; 0 turns debouncing off (default: 500)."),
  tag: z.string().trim().min(1).max(RYBBIT_MAX_TAG_LENGTH).optional().describe("Label added to every event, up to 256 characters, e.g. a site section or release."),
  namespace: z.string().trim().regex(RYBBIT_NAMESPACE, "Use a JavaScript identifier, e.g. analytics").optional().describe('Global name of the tracker API (window.<namespace>) and of its opt-out key disable-<namespace> (default: "rybbit").'),
  replay: rybbitReplaySchema
});
var oneDollarStatsSchema = z.strictObject({
  hostname: z.string({ error: ONEDOLLARSTATS_HOSTNAME_MESSAGE }).trim().toLowerCase().regex(HOSTNAME, ONEDOLLARSTATS_HOSTNAME_MESSAGE).describe("Domain as added in OneDollarStats, without https:// (data-hostname). Every page view is reported under this domain, so visits on your custom domain and your Notra subdomain land in the same OneDollarStats site."),
  scriptUrl: httpsScriptUrlSchema.describe("Tracker script URL. Defaults to https://assets.onedollarstats.com/stonks.js; set it when you proxy the script through your own domain."),
  collectorUrl: httpsBaseUrlSchema.describe("Endpoint the script sends events to (data-url). Defaults to https://collector.onedollarstats.com/events; set it when you proxy events through your own domain."),
  autocollect: optionalBooleanSchema.describe("Report a page view on every page load and client-side navigation (default: true). Set false to send only the events you trigger with window.stonks."),
  hashRouting: optionalBooleanSchema.describe("Treat the URL hash as the page path, e.g. /#/pricing is reported as /pricing (default: false)."),
  props: z.record(z.string().regex(ONEDOLLARSTATS_PROP_NAME, "Use a property name without spaces, ; or ="), z.string().trim().regex(ONEDOLLARSTATS_PROP_VALUE, "Use a value without ; or =")).optional().describe('Custom properties added to every page view (data-props), e.g. {"section": "blog"}. Names have no spaces, and neither names nor values may contain ; or =.')
});
var simpleAnalyticsGlobalSchema = z.string().trim().regex(SIMPLE_ANALYTICS_GLOBAL, "Use a JavaScript identifier, e.g. sa").optional();
var simpleAnalyticsSchema = z.strictObject({
  hostname: z.string({ error: SIMPLE_ANALYTICS_HOSTNAME_MESSAGE }).trim().toLowerCase().regex(HOSTNAME, SIMPLE_ANALYTICS_HOSTNAME_MESSAGE).describe("Website domain as added in Simple Analytics, without https:// (e.g. blog.acme.com). Page views from every domain your Site is served on are counted for this website."),
  scriptUrl: z.string().trim().regex(SIMPLE_ANALYTICS_SCRIPT_URL_PATTERN, "Use the https:// URL of the script on your custom domain, e.g. https://api.acme.com/latest.js").optional().describe("Tracker script URL. Defaults to https://scripts.simpleanalyticscdn.com/latest.js; set it to the latest.js on your ad-blocker bypass subdomain, e.g. https://api.acme.com/latest.js. Events go to the same host."),
  mode: z.enum(["hash"]).optional().describe('Set to "hash" to count every #hash change as its own page view (default: hashes are ignored).'),
  collectDnt: optionalBooleanSchema.describe("Count visitors who enabled Do Not Track in their browser (default: false)."),
  autoCollect: optionalBooleanSchema.describe("Count page views automatically. Set to false to send them yourself through the sa_pageview function (default: true)."),
  ignorePages: z.array(z.string().trim().regex(SIMPLE_ANALYTICS_PAGE_PATTERN, "Use a path like /drafts/* without commas or spaces")).max(SIMPLE_ANALYTICS_MAX_ITEMS).optional().describe('Up to 50 paths that are never tracked, where * matches any characters, e.g. ["/drafts/*", "/search"].'),
  allowParams: z.array(z.string().trim().regex(SIMPLE_ANALYTICS_PARAM, "Use a query parameter name, e.g. page")).max(SIMPLE_ANALYTICS_MAX_ITEMS).optional().describe('Up to 50 query parameters whose values are collected next to the UTM parameters, e.g. ["page", "category"].'),
  nonUniqueHostnames: z.array(z.string().trim().toLowerCase().regex(HOSTNAME, "Use a domain without https://, e.g. app.acme.com")).max(SIMPLE_ANALYTICS_MAX_ITEMS).optional().describe('Up to 50 referrer domains whose visitors are not counted as unique, e.g. ["app.acme.com"] when people arrive from your own app.'),
  ignoreMetrics: z.array(z.enum(SIMPLE_ANALYTICS_METRICS)).max(SIMPLE_ANALYTICS_METRICS.length).optional().describe('Metrics the script never collects, e.g. ["useragent", "timeonpage"] (default: every metric is collected).'),
  strictUtm: optionalBooleanSchema.describe("Only collect utm_-prefixed campaign parameters, so source, medium and similar plain parameters are ignored (default: false)."),
  pings: z.array(z.number().int().min(1).max(SIMPLE_ANALYTICS_MAX_PING_SECONDS)).max(SIMPLE_ANALYTICS_MAX_ITEMS).optional().describe("Seconds of visible time after which the time on page is sent even when no leave event fires, e.g. [5, 60] (default: no pings)."),
  detect404: optionalBooleanSchema.describe("Send a page_404 event when a page that mentions 404 really returns a 404 status (default: false)."),
  referrer: z.string().trim().min(1).max(500).optional().describe("Referrer reported for every page view instead of the browser's referrer. Usually left empty."),
  namespace: simpleAnalyticsGlobalSchema.describe('Prefix of the global functions the script defines, such as sa_event and sa_pageview (default: "sa").'),
  saGlobal: simpleAnalyticsGlobalSchema.describe('Global name of the event function (default: "<namespace>_event").'),
  pathOverwriter: simpleAnalyticsGlobalSchema.describe("Name of a window function that receives { path } and returns the path to report, e.g. from a custom script."),
  metadataCollector: simpleAnalyticsGlobalSchema.describe("Name of a window function that returns metadata to attach to every page view and event.")
});
var ga4Schema = z.strictObject({
  measurementId: z.string({ error: "Use the measurement ID (G-…)" }).trim().regex(GA4_MEASUREMENT_ID, "Use the measurement ID (G-…)").describe("Google Analytics 4 web stream Measurement ID (G-…). Find it in Admin > Data streams > your web stream.")
});
var plausibleSchema = z.strictObject({
  domain: z.string({ error: "Use the domain as added in Plausible, e.g. acme.com" }).trim().toLowerCase().regex(HOSTNAME, "Use the domain as added in Plausible, e.g. acme.com").describe("Site domain registered in Plausible, without https:// (e.g. docs.acme.com)."),
  server: z.string().trim().toLowerCase().regex(HOSTNAME_WITH_PORT, "Use a hostname with an optional port, without https://, e.g. plausible.acme.com:8443").optional().describe("Self-hosted Plausible hostname with an optional port, without https://. Omit to use plausible.io.")
});
var posthogSchema = z.strictObject({
  apiKey: z.string({ error: "Use the project API key (phc_…)" }).trim().regex(POSTHOG_API_KEY, "Use the project API key (phc_…)").describe("Public PostHog project API key (phc_…), not a personal API key."),
  apiHost: httpsBaseUrlSchema.describe("PostHog ingestion URL. Defaults to https://us.i.posthog.com; use https://eu.i.posthog.com for EU Cloud or your self-hosted HTTPS endpoint."),
  sessionRecording: optionalBooleanSchema.describe("Enable session recording (default: true). Authorize your site domain in PostHog project settings. Set false to keep analytics without recordings.")
});
var umamiSchema = z.strictObject({
  websiteId: z.string({ error: "Copy the Website ID from Umami's tracking code" }).trim().uuid("Copy the Website ID from Umami's tracking code").describe("Public Umami Website ID (UUID) from your website's Tracking code. No API key is needed."),
  scriptUrl: httpsScriptUrlSchema.describe("Tracker script URL including a non-root path. Defaults to https://cloud.umami.is/script.js; use your self-hosted HTTPS script URL when needed."),
  hostUrl: httpsBaseUrlSchema.describe("Optional collection endpoint base URL (data-host-url). Only needed when events should go to a different endpoint, such as a reverse proxy.")
});
var c15tSurfaceSchema = {
  direction: z.enum(C15T_ACTION_DIRECTIONS).optional().describe("Lay the buttons out in a row (default) or a column."),
  uiProfile: z.enum(C15T_UI_PROFILES).optional().describe("compact (default) sizes buttons to their labels; balanced and strict stretch every button to full width.")
};
var c15tPromptSchema = z.discriminatedUnion("variant", [
  z.strictObject({
    variant: z.literal("floating"),
    position: z.enum(C15T_FLOATING_POSITIONS).optional(),
    blocking: z.boolean().optional(),
    ...c15tSurfaceSchema
  }),
  z.strictObject({
    variant: z.literal("bar"),
    position: z.enum(C15T_BAR_POSITIONS).optional(),
    blocking: z.boolean().optional(),
    ...c15tSurfaceSchema
  }),
  z.strictObject({
    variant: z.literal("widget"),
    position: z.enum(C15T_WIDGET_POSITIONS).optional(),
    blocking: z.boolean().optional(),
    ...c15tSurfaceSchema
  }),
  z.strictObject({ variant: z.literal("wall"), ...c15tSurfaceSchema })
]).describe("Shape and position of the consent banner. floating is a card, bar spans the viewport edge, widget is a compact corner card, wall blocks the page until the visitor chooses.");
var c15tLegalLinkSchema = z.strictObject({
  href: z.string().trim().regex(SITE_LINK_HREF, "Use an absolute https:// URL or a path"),
  label: z.string().trim().min(1).max(80).optional().describe("Link text. Defaults to the translated name of the link.")
});
var c15tColorsSchema = z.partialRecord(z.enum(C15T_COLOR_TOKENS), z.string().regex(SITE_HEX_COLOR, "Use a hex color like #8B5CF6"));
var c15tSchema = z.strictObject({
  backendURL: z.string({
    error: "Use your Inth project URL or self-hosted c15t backend, e.g. https://acme.inth.app"
  }).trim().regex(HTTPS_BASE_URL, "Use an https:// URL without query or hash").overwrite((value) => value.replace(/\/+$/, "")).describe("Your Inth project URL (https://your-project.inth.app) or the URL of your self-hosted c15t backend, including any path prefix. Visitors save consent there."),
  scripts: z.record(z.string().regex(C15T_SCRIPT_PATH, "Use the script's path in your repository, like scripts/hotjar.js"), z.enum(C15T_SCRIPT_CATEGORIES)).optional().describe('Custom scripts that load only after the visitor allows a category, keyed by their path, like { "scripts/hotjar.js": "measurement" }. Scripts you leave out load on every page.'),
  prompt: c15tPromptSchema.optional(),
  preferences: z.strictObject({
    blocking: z.boolean().optional().describe("Dim the page and trap focus while open (default: true)."),
    ...c15tSurfaceSchema
  }).optional().describe("Layout of the privacy settings dialog."),
  legalLinks: z.strictObject({
    privacyPolicy: c15tLegalLinkSchema.optional(),
    cookiePolicy: c15tLegalLinkSchema.optional(),
    termsOfService: c15tLegalLinkSchema.optional()
  }).optional().describe("Legal pages linked from the banner and the dialog."),
  locale: z.enum(C15T_LOCALES).optional().describe("Force the banner language. Omit to use the site's language when the banner has it, or else the visitor's browser language."),
  crossSubdomain: z.boolean().optional().describe("Share the consent cookie with every subdomain of the site's domain (default: false)."),
  expiryDays: z.number().int().min(1).max(C15T_STORAGE_MAX_EXPIRY_DAYS).optional().describe("Days until the stored choice expires (default: 365)."),
  disableAnimation: z.boolean().optional().describe("Show the banner and dialog without animations."),
  theme: z.strictObject({
    colors: c15tColorsSchema.optional().describe("Light mode colors as hex values. Unset colors follow your site's theme."),
    dark: c15tColorsSchema.optional().describe("Dark mode colors as hex values. Unset colors follow your site's dark theme."),
    radius: z.enum(C15T_RADII).optional().describe("Corner rounding of the banner, dialog and buttons (default: medium).")
  }).optional().describe("Banner and dialog styling. By default they use your site's colors, fonts and dark mode."),
  hideBranding: z.boolean().optional().describe("Hide the 'Secured by c15t' badge on the banner. Check that your Inth plan allows it."),
  devTools: z.boolean().default(true).describe("Show the c15t DevTools panel during local development with notra-sites dev (default: true). Never included in previews or the live site.")
}).describe("c15t cookie banner and privacy settings, backed by Inth or your self-hosted c15t backend. Live deployments only; previews and local development show the banner without saving consent.");
var databuddyPathPatternsSchema = z.array(z.string().trim().regex(DATABUDDY_PATH_PATTERN, "Use a path glob starting with /, e.g. /changelog/*")).max(DATABUDDY_MAX_PATH_PATTERNS);
var databuddyDelaySchema = z.number().int().min(0).max(DATABUDDY_MAX_DELAY_MS);
var databuddySchema = z.strictObject({
  clientId: z.string({ error: DATABUDDY_CLIENT_ID_MESSAGE }).trim().regex(DATABUDDY_CLIENT_ID, DATABUDDY_CLIENT_ID_MESSAGE).describe("Public Databuddy Client ID from your website's tracking code (data-client-id). No API key is needed."),
  scriptUrl: httpsScriptUrlSchema.describe("Tracker script URL. Defaults to https://cdn.databuddy.cc/databuddy.js; set it for a self-hosted or proxied script."),
  apiUrl: httpsBaseUrlSchema.describe("Event ingestion URL. Defaults to https://basket.databuddy.cc; set it for a self-hosted or proxied endpoint."),
  trackWebVitals: optionalBooleanSchema.describe("Send Core Web Vitals (LCP, CLS, INP, FCP, TTFB) for each page (default: false)."),
  trackErrors: optionalBooleanSchema.describe("Send uncaught JavaScript errors (default: false)."),
  trackOutgoingLinks: optionalBooleanSchema.describe("Send an event when visitors click links to other domains (default: false)."),
  trackInteractions: optionalBooleanSchema.describe("Send clicks, rage clicks and dead clicks (default: false)."),
  trackAttributes: optionalBooleanSchema.describe("Send a custom event when visitors click elements with a data-track attribute, using other data-* attributes as properties (default: false)."),
  trackHashChanges: optionalBooleanSchema.describe("Count URL hash changes as page views (default: false)."),
  samplingRate: z.number().min(0).max(1).optional().describe("Share of events to send, from 0 to 1 (default: 1)."),
  skipPatterns: databuddyPathPatternsSchema.optional().describe('Path globs that are never tracked, e.g. ["/drafts/**"].'),
  maskPatterns: databuddyPathPatternsSchema.optional().describe('Path globs whose matching segments are masked before sending, e.g. ["/authors/*"].'),
  anonymizeVisitorIds: z.union([z.boolean(), z.literal("auto")]).optional().describe('Anonymize visitor IDs before storage, or "auto" to let Databuddy decide (default: true).'),
  ignoreBotDetection: optionalBooleanSchema.describe("Also track visits that look like bots (default: false)."),
  usePixel: optionalBooleanSchema.describe("Send events with a 1x1 image request instead of fetch (default: false)."),
  enableBatching: optionalBooleanSchema.describe("Send events in batches (default: true)."),
  batchSize: z.number().int().min(1).max(DATABUDDY_MAX_BATCH_SIZE).optional().describe("Events per batch, from 1 to 50 (default: 10)."),
  batchTimeout: databuddyDelaySchema.optional().describe("Milliseconds before a partial batch is sent (default: 5000)."),
  enableRetries: optionalBooleanSchema.describe("Retry failed requests (default: true)."),
  maxRetries: z.number().int().min(0).max(DATABUDDY_MAX_RETRIES).optional().describe("Retries per failed request (default: 3)."),
  initialRetryDelay: databuddyDelaySchema.optional().describe("Milliseconds before the first retry (default: 500)."),
  replay: z.union([
    z.boolean(),
    z.strictObject({
      maskText: optionalBooleanSchema.describe("Mask page text in recordings (default: true). Set false only on pages that show no personal data; typed input stays masked."),
      recordIframes: optionalBooleanSchema.describe("Record your own embedded pages into the parent page's recording. Set it on the framed page too (default: false)."),
      scriptUrl: httpsScriptUrlSchema.describe("Recorder script URL. Defaults to https://cdn.databuddy.cc/replay.js; set it for a self-hosted or proxied script.")
    })
  ]).optional().describe("Record session replays with Databuddy's recorder (default: false). Turn session replay on for the website in Databuddy too.")
});
var siteIntegrationUpdateSchema = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("capless"),
    settings: caplessSchema.nullable()
  }),
  z.object({
    provider: z.literal("databuddy"),
    settings: databuddySchema.nullable()
  }),
  z.object({
    provider: z.literal("datafast"),
    settings: datafastSchema.nullable()
  }),
  z.object({ provider: z.literal("ga4"), settings: ga4Schema.nullable() }),
  z.object({
    provider: z.literal("onedollarstats"),
    settings: oneDollarStatsSchema.nullable()
  }),
  z.object({
    provider: z.literal("umami"),
    settings: umamiSchema.nullable()
  }),
  z.object({
    provider: z.literal("plausible"),
    settings: plausibleSchema.nullable()
  }),
  z.object({
    provider: z.literal("posthog"),
    settings: posthogSchema.nullable()
  }),
  z.object({
    provider: z.literal("rybbit"),
    settings: rybbitSchema.nullable()
  }),
  z.object({
    provider: z.literal("simpleAnalytics"),
    settings: simpleAnalyticsSchema.nullable()
  })
]);
var siteIntegrationsSchema = z.strictObject({
  capless: caplessSchema.optional(),
  databuddy: databuddySchema.optional(),
  datafast: datafastSchema.optional(),
  ga4: ga4Schema.optional(),
  onedollarstats: oneDollarStatsSchema.optional(),
  plausible: plausibleSchema.optional(),
  posthog: posthogSchema.optional(),
  rybbit: rybbitSchema.optional(),
  simpleAnalytics: simpleAnalyticsSchema.optional(),
  umami: umamiSchema.optional(),
  c15t: c15tSchema.optional(),
  indexnow: z.boolean().optional().describe("Submit new and changed pages to IndexNow search engines such as Bing after each production deployment. It is on by default, and false turns it off.")
}).default({}).describe("Analytics providers and the c15t consent banner for the live site. Notra installs their scripts automatically. Preview deployments and local development do not send provider events.");
var siteSecuritySchema = z.strictObject({
  contentSecurityPolicy: z.boolean().default(true),
  allowedOrigins: z.array(z.string().trim().toLowerCase().regex(CSP_ORIGIN, "Use an origin like https://cdn.example.com (no path), optionally https://*.example.com")).max(SITE_CSP_MAX_ALLOWED_ORIGINS).default([]),
  webAssembly: z.boolean().default(false).describe("Let scripts compile WebAssembly, for runtimes like Rive or Lottie. Adds 'wasm-unsafe-eval' to script-src; JavaScript eval stays blocked.")
}).default({
  contentSecurityPolicy: true,
  allowedOrigins: [],
  webAssembly: false
});

// ../../packages/sites-core/src/constants/tags.ts
var COMBINING_MARKS = /\p{M}+/gu;
var NON_WORD_RUN = /[^\p{L}\p{N}]+/gu;
var EDGE_DASHES = /^-+|-+$/g;
var SITE_BLOG_CATEGORY_LIMIT = 12;

// ../../packages/sites-core/src/schemas/site-layout.ts
import { z as z2 } from "zod";
var sitePathSchema = z2.string().trim().min(1).max(300);
var href = z2.string().trim().regex(SITE_LINK_HREF, "Use an absolute https:// URL or a path");
var icon = z2.string().trim().regex(SITE_ICON_NAME, "Use a Lucide icon name like book-open");
var colorByMode = z2.union([
  z2.string().regex(SITE_HEX_COLOR),
  z2.object({
    light: z2.string().regex(SITE_HEX_COLOR),
    dark: z2.string().regex(SITE_HEX_COLOR)
  })
]);
var siteLinkSchema = z2.object({
  label: z2.string().trim().min(1).max(60),
  href,
  icon: icon.optional()
});
var platformHref = z2.url().regex(/^https?:\/\//, "Use an http:// or https:// URL");
var siteNavbarLinkSchema = z2.union([
  siteLinkSchema.strict(),
  z2.strictObject({
    type: z2.enum(SITE_NAVBAR_LINK_TYPES),
    href: platformHref,
    label: z2.string().trim().min(1).max(60).optional()
  })
]);
var siteNavbarAreaSchema = z2.strictObject({
  area: z2.enum(["blog", "changelog"]),
  label: z2.string().trim().min(1).max(60).regex(/\S/).optional()
});
var blogNavbarAreaSchema = siteNavbarAreaSchema.extend({
  area: z2.literal("blog")
});
var changelogNavbarAreaSchema = siteNavbarAreaSchema.extend({
  area: z2.literal("changelog")
});
var navbarAreasSchema = z2.union([
  z2.tuple([]),
  z2.tuple([siteNavbarAreaSchema]),
  z2.tuple([blogNavbarAreaSchema, changelogNavbarAreaSchema]),
  z2.tuple([changelogNavbarAreaSchema, blogNavbarAreaSchema])
]);
var navbarLinksSchema = z2.array(z2.union([
  siteNavbarLinkSchema,
  z2.strictObject({
    label: z2.string().trim().min(1).max(60),
    icon: icon.optional(),
    items: z2.array(siteNavbarLinkSchema).min(1).max(8)
  })
])).max(8);
var siteNavbarSchema = z2.object({
  areas: navbarAreasSchema.optional(),
  links: navbarLinksSchema.default([]),
  cta: siteLinkSchema.optional(),
  primary: z2.discriminatedUnion("type", [
    z2.object({
      type: z2.enum(SITE_NAVBAR_LINK_TYPES),
      href: platformHref
    }),
    siteLinkSchema.extend({ type: z2.literal("button") })
  ], {
    error: `Use one of ${SITE_NAVBAR_LINK_TYPES.join(", ")}. For a button with your own label, use navbar.cta`
  }).optional()
}).transform(({ primary, ...navbar }) => {
  if (primary?.type !== "button") {
    return primary ? { ...navbar, primary } : { ...navbar };
  }
  const { type: _type, ...button } = primary;
  return { ...navbar, cta: navbar.cta ?? button };
}).default({ links: [] });
var footerColumnSchema = z2.object({
  header: z2.string().trim().min(1).max(60).optional(),
  items: z2.array(siteLinkSchema).min(1).max(12)
});
var footerLinksSchema = z2.union([
  z2.array(siteLinkSchema).max(16),
  z2.array(footerColumnSchema).max(6)
]);
var siteFooterSchema = z2.object({
  links: footerLinksSchema.default([]),
  socials: z2.partialRecord(z2.enum(SITE_SOCIAL_PLATFORMS), platformHref).default({})
}).default({ links: [], socials: {} });
var siteLocalizedNavbarSchema = z2.strictObject({
  areas: navbarAreasSchema.optional(),
  links: navbarLinksSchema.optional(),
  cta: siteLinkSchema.optional()
});
var siteLocalizedFooterSchema = z2.strictObject({
  links: footerLinksSchema.optional()
});
var siteBannerSchema = z2.object({
  content: z2.string().trim().min(1).max(300),
  dismissible: z2.boolean().default(false),
  type: z2.enum(["info", "warning", "critical"]).default("info"),
  color: colorByMode.optional()
});
var siteContextualSchema = z2.object({
  options: z2.array(z2.union([
    z2.enum(SITE_CONTEXTUAL_OPTIONS),
    z2.object({
      title: z2.string().trim().min(1).max(60),
      description: z2.string().trim().max(120).optional(),
      icon: icon.optional(),
      href: z2.string().trim().max(500).regex(/^(?:https?:\/\/|\/(?!\/)|mailto:)/, "Use an https:// URL or a path. Notra fills in {url} and {markdownUrl}.")
    })
  ])).max(12).default(["copy", "view", "chatgpt", "claude", "perplexity", "grok"]),
  display: z2.enum(["meta", "none"]).default("meta")
}).default({
  options: ["copy", "view", "chatgpt", "claude", "perplexity", "grok"],
  display: "meta"
});
var siteSeoSchema = z2.object({
  metatags: z2.record(z2.string().regex(SITE_META_TAG_NAME), z2.string().max(500)).default({}),
  indexing: z2.enum(["navigable", "all"]).default("navigable"),
  image: sitePathSchema.optional(),
  imageAlt: z2.string().trim().max(200).optional(),
  organization: z2.object({
    name: z2.string().trim().min(1).max(120),
    legalName: z2.string().trim().max(160).optional(),
    url: z2.url().optional(),
    logo: sitePathSchema.optional(),
    sameAs: z2.array(z2.url()).max(12).default([])
  }).optional()
}).default({ metatags: {}, indexing: "navigable" });
var siteErrorsSchema = z2.object({
  404: z2.object({
    title: z2.string().trim().max(120).optional(),
    description: z2.string().trim().max(300).optional(),
    redirect: z2.boolean().default(false)
  }).default({ redirect: false })
}).default({ 404: { redirect: false } });
var siteThumbnailsSchema = z2.object({
  enabled: z2.boolean().default(true),
  appearance: z2.enum(["light", "dark"]).default("light"),
  background: sitePathSchema.optional(),
  framed: z2.boolean().optional().describe("On author cards, use a full-size background that already contains the logo and domain."),
  font: z2.string().trim().max(80).optional(),
  layout: z2.enum(["default", "author", "article"]).default("default"),
  label: z2.string().trim().min(1).max(40).optional()
}).default({ enabled: true, appearance: "light", layout: "default" });
var siteMarkdownSchema = z2.object({
  instructions: z2.union([
    z2.string().trim().max(2000),
    z2.array(z2.string().trim().max(500)).max(20)
  ]).optional()
}).default({});
var siteVariablesSchema = z2.record(z2.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,39}$/), z2.string().max(500)).default({});
var siteLayoutSchema = z2.object({
  width: z2.union([z2.number().min(40).max(120), z2.literal("full")]).default(72)
}).default({ width: 72 });
var blogHeroSchema = z2.object({
  style: z2.enum(["wash", "plain", "image", "dither", "none"]).default("plain"),
  eyebrow: z2.string().trim().max(60).optional(),
  image: sitePathSchema.optional()
}).default({ style: "plain" });
var siteBlogSchema = z2.object({
  title: z2.string().trim().min(1).max(120).optional(),
  description: z2.string().trim().max(400).optional(),
  layout: z2.enum(["grid", "list", "magazine", "cards"]).default("grid"),
  hero: blogHeroSchema,
  featured: z2.union([
    z2.enum(["latest", "none"]),
    z2.array(z2.string().trim().min(1)).max(6)
  ]).default("none"),
  categories: z2.union([
    z2.boolean(),
    z2.array(z2.string().trim().min(1).max(40)).min(1).max(SITE_BLOG_CATEGORY_LIMIT)
  ]).default(false),
  search: z2.boolean().default(false),
  card: z2.object({
    image: z2.union([z2.boolean(), z2.literal("auto")]).default("auto"),
    excerpt: z2.boolean().default(true),
    author: z2.boolean().default(true),
    date: z2.boolean().default(true),
    readingTime: z2.boolean().default(false),
    style: z2.enum(["auto", "tile", "plain"]).default("auto")
  }).default({
    image: "auto",
    excerpt: true,
    author: true,
    date: true,
    readingTime: false,
    style: "auto"
  }),
  authorPage: z2.enum(SITE_AUTHOR_PAGE_LAYOUTS).default("inline"),
  post: z2.object({
    toc: z2.boolean().default(true),
    authorCard: z2.boolean().default(true),
    readingTime: z2.boolean().default(true),
    pagination: z2.boolean().default(true),
    related: z2.boolean().default(false),
    width: z2.enum(["narrow", "wide"]).default("wide"),
    header: z2.enum(["stacked", "compact"]).default("stacked"),
    cover: z2.boolean().default(true)
  }).default({
    toc: true,
    authorCard: true,
    readingTime: true,
    pagination: true,
    related: false,
    width: "wide",
    header: "stacked",
    cover: true
  })
});
var siteChangelogSchema = z2.object({
  title: z2.string().trim().min(1).max(120).optional(),
  description: z2.string().trim().max(400).optional(),
  layout: z2.enum(["timeline", "cards", "compact"]).default("timeline"),
  hero: blogHeroSchema,
  pageActions: z2.boolean().default(false),
  minimap: z2.boolean().default(true)
});
var siteMetadataSchema = z2.object({
  timestamp: z2.boolean().default(true),
  dateFormat: z2.enum(["short", "long"]).default("short")
}).default({ timestamp: true, dateFormat: "short" });

// ../../packages/sites-core/src/constants/mounts.ts
var MOUNT_SEGMENT = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

// ../../packages/sites-core/src/utils/mounts.ts
class SiteMountError extends Error {
  name = "SiteMountError";
}
function normalizeMountPath(input) {
  const trimmed = input.trim().toLowerCase();
  const segments = trimmed.split("/").filter(Boolean);
  if (segments.length === 0) {
    return "/";
  }
  if (segments.length > SITE_MOUNT_MAX_SEGMENTS) {
    throw new SiteMountError(`Mount "${input}" is nested too deep (max ${SITE_MOUNT_MAX_SEGMENTS} segments)`);
  }
  for (const segment of segments) {
    if (!MOUNT_SEGMENT.test(segment) || segment === "_notra") {
      throw new SiteMountError(`Mount "${input}" may only contain lowercase letters, digits and dashes`);
    }
  }
  return `/${segments.join("/")}`;
}
function isWithin(path, mount) {
  if (mount === "/") {
    return true;
  }
  return path === mount || path.startsWith(`${mount}/`);
}
function normalizeSiteMounts(mounts) {
  const normalized = {};
  for (const area of SITE_AREAS) {
    const value = mounts[area];
    if (value !== undefined) {
      normalized[area] = normalizeMountPath(value);
    }
  }
  if (normalized.blog && normalized.changelog) {
    if (normalized.blog === normalized.changelog) {
      throw new SiteMountError("Blog and changelog need different paths");
    }
    const nestedNonRoot = normalized.blog !== "/" && isWithin(normalized.changelog, normalized.blog) || normalized.changelog !== "/" && isWithin(normalized.blog, normalized.changelog);
    if (nestedNonRoot) {
      throw new SiteMountError("Blog and changelog paths may not be nested inside each other");
    }
  }
  if (!(normalized.blog ?? normalized.changelog)) {
    throw new SiteMountError("At least one area needs a path");
  }
  return normalized;
}
function listMountedAreas(mounts) {
  const areas = [];
  for (const area of SITE_AREAS) {
    const mount = mounts[area];
    if (mount) {
      areas.push({ area, mount });
    }
  }
  return areas;
}
function resolveAreaForPath(mounts, pathname) {
  let best = null;
  for (const entry of listMountedAreas(mounts)) {
    if (!isWithin(pathname, entry.mount)) {
      continue;
    }
    if (!best || entry.mount.length > best.mount.length) {
      best = entry;
    }
  }
  return best;
}
function joinMountPath(mount, path) {
  const tail = path.replace(/^\/+/, "");
  if (mount === "/") {
    return `/${tail}`;
  }
  return tail ? `${mount}/${tail}` : mount;
}
function pathCollidesWithOtherMount(mounts, area, urlPath) {
  const owner = resolveAreaForPath(mounts, urlPath);
  return owner !== null && owner.area !== area;
}

// ../../packages/sites-core/src/schemas/site-sections.ts
import { z as z3 } from "zod";
var sectionPathSchema = z3.string().trim().startsWith("/", "Start the path with /, like /changelog").max(200);
var siteSectionsSchema = z3.strictObject({
  blog: sectionPathSchema.optional().describe("Path the blog is served at, like /blog. Leave out to turn the blog off."),
  changelog: sectionPathSchema.optional().describe("Path the changelog is served at, like /changelog. Leave out to turn the changelog off.")
}).superRefine((sections, ctx) => {
  try {
    normalizeSiteMounts(sections);
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      message: error instanceof Error ? error.message : String(error)
    });
  }
}).describe("Turns the blog and changelog on and sets their paths. When set, these replace the Sections setting in the dashboard and apply when a production build goes live.");

// ../../packages/sites-core/src/utils/entry-dates.ts
var FORMAT_HINT = `Use a date in YYYY-MM-DD format, like ${SITE_ENTRY_DATE_EXAMPLE}`;
function pad(value) {
  return value.padStart(2, "0");
}
function parseEntryDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? { error: FORMAT_HINT } : { date: value };
  }
  if (typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? { error: FORMAT_HINT } : { date };
  }
  if (typeof value !== "string" || !value.trim()) {
    return { error: `The date is empty. ${FORMAT_HINT}` };
  }
  const text = value.trim();
  const calendar = SITE_ENTRY_CALENDAR_DATE.exec(text);
  if (calendar) {
    const [, year = "", month = "", day = ""] = calendar;
    const utc = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (utc.getUTCFullYear() !== Number(year) || utc.getUTCMonth() !== Number(month) - 1 || utc.getUTCDate() !== Number(day)) {
      return {
        error: `${year}-${pad(month)}-${pad(day)} is not a day in the calendar. Check the month and the day.`
      };
    }
  }
  const local = SITE_ENTRY_DATE_TIME_WITHOUT_OFFSET.exec(text);
  const date = local ? new Date(`${local[1]}-${pad(local[2] ?? "")}-${pad(local[3] ?? "")}T${pad(local[4] ?? "")}:${local[5] ?? "00"}:${local[6] ?? "00"}${local[7] ?? ""}Z`) : new Date(text);
  return Number.isNaN(date.getTime()) ? { error: FORMAT_HINT } : { date };
}
function isCalendarEntryDate(value) {
  if (value instanceof Date) {
    return true;
  }
  if (typeof value !== "string") {
    return false;
  }
  const text = value.trim();
  return SITE_ENTRY_DATE_TIME_WITHOUT_OFFSET.test(text) || SITE_ENTRY_PADDED_DATE.test(text);
}

// ../../packages/sites-core/src/utils/redirect-patterns.ts
function redirectDestinationParts(destination) {
  const origin = SITE_REDIRECT_DESTINATION_ORIGIN.exec(destination)?.[0] ?? "";
  const parts = destination.slice(origin.length).split(SITE_REDIRECT_PLACEHOLDER_IN_TEXT);
  parts[0] = `${origin}${parts[0]}`;
  return parts;
}
function redirectPatternIssues(source, destination) {
  const issues = [];
  const defined = new Set;
  for (const segment of source.split("/")) {
    if (!segment.startsWith(":")) {
      continue;
    }
    if (!SITE_REDIRECT_PLACEHOLDER.test(segment)) {
      issues.push({
        path: "source",
        severity: "warning",
        message: `"${segment}" is matched literally because it isn't a valid placeholder. Placeholders start with a letter or underscore and use letters, digits and underscores, like :slug`
      });
      continue;
    }
    const name = segment.slice(1);
    if (defined.has(name)) {
      issues.push({
        path: "source",
        severity: "error",
        message: `:${name} is used more than once. Give each placeholder its own name`
      });
    }
    defined.add(name);
  }
  const undefinedNames = new Set(redirectDestinationParts(destination).filter((part, index) => index % 2 === 1 && !defined.has(part)));
  for (const name of undefinedNames) {
    issues.push({
      path: "destination",
      severity: "warning",
      message: `:${name} is kept as written because source doesn't define it. To insert a segment, add :${name} to source as a whole segment, like /blog/:${name}`
    });
  }
  return issues;
}

// ../../packages/sites-core/src/schemas/site-config.ts
import { z as z4 } from "zod";
var redirectSchema = z4.object({
  source: z4.string().trim().startsWith("/").describe("Full path on your domain. A segment like :slug matches any one segment, and a trailing /* matches everything below the path."),
  destination: z4.string().trim().regex(SITE_LINK_HREF, "Use an absolute https:// URL or a path").describe("A path or https:// URL. :slug inserts the segment that the same placeholder matched in source, and a trailing /* keeps the rest of the path."),
  permanent: z4.boolean().default(true)
}).superRefine((rule, ctx) => {
  for (const issue of redirectPatternIssues(rule.source, rule.destination)) {
    if (issue.severity !== "error") {
      continue;
    }
    ctx.addIssue({
      code: "custom",
      path: [issue.path],
      message: issue.message
    });
  }
});
var webLinkSchema = z4.url({
  protocol: /^https?$/,
  error: "Use a full http(s):// URL"
});
var siteAuthorSchema = z4.strictObject({
  name: z4.string().trim().min(1).max(80),
  title: z4.string().trim().max(80).optional(),
  avatar: z4.string().trim().regex(SITE_AUTHOR_AVATAR, "Use a path like /images/jan.jpg or an https:// URL").optional(),
  bio: z4.string().trim().max(300).optional(),
  url: z4.url().optional(),
  x: z4.url().optional(),
  linkedin: z4.url().optional(),
  github: z4.url().optional(),
  youtube: z4.url().optional(),
  bluesky: webLinkSchema.optional(),
  mastodon: webLinkSchema.optional(),
  threads: webLinkSchema.optional(),
  instagram: webLinkSchema.optional()
});
var imageByModeSchema = z4.object({
  light: sitePathSchema,
  dark: sitePathSchema
});
var logoHrefSchema = z4.string().trim().regex(SITE_LINK_HREF);
var fontWeightSchema = z4.number().int().min(100).max(900);
var fontFormatSchema = z4.enum(["woff", "woff2"]);
var fontFileSchema = z4.strictObject({
  source: z4.string().trim().min(1),
  weight: z4.union([
    fontWeightSchema,
    z4.string().regex(SITE_FONT_WEIGHT_RANGE, 'Use a weight like 500 or a range like "100 900"')
  ]).optional().describe('The weight in this file, or a range like "100 900" for a variable font. Defaults to the full range.'),
  style: z4.enum(["normal", "italic"]).optional(),
  format: fontFormatSchema.optional()
});
var fontSpecSchema = z4.object({
  family: z4.string().trim().min(1).max(80),
  weight: fontWeightSchema.optional(),
  source: z4.string().trim().min(1).optional(),
  format: fontFormatSchema.optional(),
  faces: z4.array(fontFileSchema).min(1).max(SITE_FONT_FACES_MAX).optional().describe("More files of the same family, such as other weights or italics.")
});
var appearanceSchema = z4.union([
  z4.enum(["light", "dark", "system"]),
  z4.object({
    default: z4.enum(["light", "dark", "system"]).default("system"),
    strict: z4.boolean().default(false),
    storageKey: z4.string().trim().regex(SITE_APPEARANCE_STORAGE_KEY, "Use letters, digits, dashes, underscores or dots").default(SITE_DEFAULT_APPEARANCE_STORAGE_KEY)
  })
]).default("system").transform((value) => typeof value === "string" ? {
  default: value,
  strict: false,
  storageKey: SITE_DEFAULT_APPEARANCE_STORAGE_KEY
} : value);
var languageSchema = z4.string().trim().regex(SITE_LANGUAGE_TAG, "Use a language tag like en, de or pt-BR").transform((value, ctx) => {
  try {
    return Intl.getCanonicalLocales(value)[0] ?? value;
  } catch {
    ctx.addIssue({
      code: "custom",
      message: "Use a language tag like en, de or pt-BR"
    });
    return z4.NEVER;
  }
});
var localizedSectionSchema = z4.strictObject({
  title: z4.string().trim().min(1).max(120).optional(),
  description: z4.string().trim().max(400).optional(),
  hero: z4.strictObject({ eyebrow: z4.string().trim().max(60).optional() }).optional()
});
var localizedAuthorSchema = z4.strictObject({
  name: z4.string().trim().min(1).max(80).optional(),
  title: z4.string().trim().max(80).optional(),
  bio: z4.string().trim().max(300).optional()
});
var siteLocalizedSchema = z4.strictObject({
  description: z4.string().trim().max(300).optional(),
  blog: localizedSectionSchema.optional(),
  changelog: localizedSectionSchema.optional(),
  navbar: siteLocalizedNavbarSchema.optional(),
  footer: siteLocalizedFooterSchema.optional(),
  authors: z4.record(z4.string().regex(SITE_AUTHOR_ID, "Use lowercase letters, digits and dashes for author ids"), localizedAuthorSchema).optional(),
  tags: z4.record(z4.string().trim().min(1).max(100), z4.string().trim().min(1).max(100)).optional().describe('The name each tag shows, keyed by the tag as the posts write it, like { "Product": "Produkt" }. Tag pages keep their URLs.'),
  thumbnails: z4.strictObject({ label: z4.string().trim().min(1).max(40).optional() }).optional(),
  banner: z4.strictObject({ content: z4.string().trim().min(1).max(300).optional() }).optional(),
  errors: z4.strictObject({
    "404": z4.strictObject({
      title: z4.string().trim().max(120).optional(),
      description: z4.string().trim().max(300).optional()
    }).optional()
  }).optional()
});
var shikiThemeName = z4.string().trim().regex(/^[a-z0-9-]+$/);
var siteConfigSchema = z4.object({
  $schema: z4.string().optional(),
  theme: z4.union([
    z4.enum(SITE_BUILTIN_THEME_IDS),
    z4.string().regex(SITE_THEME_PATH, 'Use "notra" or a theme folder like "./themes/acme"')
  ]).default(SITE_DEFAULT_THEME).describe('The theme: "notra", or "./themes/<name>" for a theme folder with a theme.json in the site. A theme changes colors, fonts and CSS, never blog.json settings.'),
  name: z4.string().trim().min(1).max(80),
  description: z4.string().trim().max(300).optional(),
  language: languageSchema.optional().describe(`The language your posts are written in, as a language tag like de or pt-BR. Sets the page language for browsers and search engines, the date format and the theme's own text, like "Written by". Defaults to English.`),
  translations: z4.array(languageSchema).max(20).superRefine((languages, ctx) => {
    const seen = new Set;
    for (const [index, language] of languages.entries()) {
      const segment = language.toLowerCase();
      if (seen.has(segment)) {
        ctx.addIssue({
          code: "custom",
          path: [index],
          message: `${language} is listed twice`
        });
      }
      seen.add(segment);
    }
  }).default([]).meta({ uniqueItems: true }).describe("Languages your posts can be translated into, as language tags like de or fr. A file like blog/launch.de.mdx then translates blog/launch.mdx and is published at /blog/de/launch."),
  languageCookie: z4.string().trim().regex(SITE_COOKIE_NAME, "Use a cookie name like site_language").optional().describe("A cookie your website sets to the reader's language, like de. A reader with it opens the translation of an original page, and the language switcher sets it. Search engines don't send cookies, so they always get the original."),
  localized: z4.record(languageSchema, siteLocalizedSchema).optional().describe('Text for each translation, keyed by a language in translations, like { "de": { "blog": { "title": "Der Acme Blog" } } }. Covers description, blog and changelog title, description and hero.eyebrow, navbar labels and links, footer links, author names, titles and bios, tag names, banner.content, errors.404 and thumbnails.label. Anything left out uses the setting itself.'),
  sections: siteSectionsSchema.optional(),
  logo: z4.union([
    sitePathSchema,
    imageByModeSchema.extend({ href: logoHrefSchema.optional() }),
    z4.object({
      light: z4.never().optional(),
      dark: z4.never().optional(),
      href: logoHrefSchema
    })
  ]).optional(),
  favicon: z4.union([sitePathSchema, imageByModeSchema]).optional(),
  colors: z4.object({
    primary: z4.string().regex(SITE_HEX_COLOR).default(SITE_DEFAULT_PRIMARY_COLOR),
    light: z4.string().regex(SITE_HEX_COLOR).optional(),
    dark: z4.string().regex(SITE_HEX_COLOR).optional()
  }).default({ primary: SITE_DEFAULT_PRIMARY_COLOR }),
  appearance: appearanceSchema,
  fonts: fontSpecSchema.partial({ family: true }).extend({
    heading: fontSpecSchema.optional(),
    body: fontSpecSchema.optional()
  }).optional(),
  background: z4.object({
    decoration: z4.enum(["none", "grid", "dots", "gradient"]).default("none"),
    image: z4.union([sitePathSchema, imageByModeSchema]).optional(),
    color: z4.object({
      light: z4.string().regex(SITE_HEX_COLOR).optional(),
      dark: z4.string().regex(SITE_HEX_COLOR).optional()
    }).optional()
  }).default({ decoration: "none" }),
  styling: z4.object({
    codeblocks: z4.union([
      z4.enum(["system", "dark"]),
      shikiThemeName,
      z4.object({ light: shikiThemeName, dark: shikiThemeName })
    ]).default("system"),
    smartQuotes: z4.boolean().default(true).describe("Turn straight quotes, apostrophes, dashes and ellipses into typographic ones. Set false to keep the characters exactly as written.")
  }).default({ codeblocks: "system", smartQuotes: true }),
  layout: siteLayoutSchema,
  banner: siteBannerSchema.optional(),
  navbar: siteNavbarSchema,
  footer: siteFooterSchema,
  authors: z4.record(z4.string().regex(SITE_AUTHOR_ID, "Use lowercase letters, digits and dashes for author ids"), siteAuthorSchema).default({}),
  blog: siteBlogSchema.optional(),
  changelog: siteChangelogSchema.optional(),
  contextual: siteContextualSchema,
  seo: siteSeoSchema,
  errors: siteErrorsSchema,
  thumbnails: siteThumbnailsSchema,
  metadata: siteMetadataSchema,
  markdown: siteMarkdownSchema,
  variables: siteVariablesSchema,
  redirects: z4.array(redirectSchema).max(500).default([]),
  integrations: siteIntegrationsSchema,
  security: siteSecuritySchema
});
var frontmatterAuthorSchema = z4.object({
  id: z4.string().trim().regex(SITE_AUTHOR_ID, "Use lowercase letters, digits and dashes for author ids").optional(),
  name: z4.string().trim().min(1),
  title: z4.string().trim().optional(),
  bio: z4.string().trim().optional(),
  avatar: z4.string().trim().regex(SITE_AUTHOR_AVATAR, "Use a path like /images/jan.jpg or an https:// URL").optional(),
  url: webLinkSchema.optional(),
  x: webLinkSchema.optional(),
  linkedin: webLinkSchema.optional(),
  github: webLinkSchema.optional(),
  youtube: webLinkSchema.optional(),
  bluesky: webLinkSchema.optional(),
  mastodon: webLinkSchema.optional(),
  threads: webLinkSchema.optional(),
  instagram: webLinkSchema.optional()
});
var frontmatterDate = z4.preprocess((value, context) => {
  const parsed = parseEntryDate(value);
  if ("error" in parsed) {
    context.addIssue({ code: "custom", message: parsed.error });
    return value;
  }
  return parsed.date;
}, z4.date({ error: "Use a date in YYYY-MM-DD format, like 2026-11-01" }));
var frontmatterAuthorRefSchema = z4.union([
  z4.string(),
  frontmatterAuthorSchema
]);
var blogFrontmatterSchema = z4.object({
  title: z4.string().trim().min(1),
  description: z4.string().trim().optional(),
  date: frontmatterDate,
  updated: frontmatterDate.optional(),
  author: z4.union([frontmatterAuthorRefSchema, z4.array(frontmatterAuthorRefSchema)]).optional(),
  image: z4.string().optional(),
  imageAlt: z4.string().trim().optional(),
  tags: z4.array(z4.string()).default([]),
  featured: z4.boolean().default(false),
  draft: z4.boolean().default(false),
  hidden: z4.boolean().default(false),
  noindex: z4.boolean().default(false),
  newsletter: z4.boolean().default(true),
  notraId: z4.string().trim().min(1).max(200).optional()
});
var changelogFrontmatterSchema = z4.object({
  title: z4.string().trim().min(1),
  description: z4.string().trim().optional(),
  date: frontmatterDate,
  version: z4.string().trim().optional(),
  tags: z4.array(z4.string()).default([]),
  image: z4.string().optional(),
  imageAlt: z4.string().trim().optional(),
  draft: z4.boolean().default(false),
  hidden: z4.boolean().default(false),
  newsletter: z4.boolean().default(true),
  notraId: z4.string().trim().min(1).max(200).optional()
});

// ../../packages/sites-core/src/utils/custom-scripts.ts
function isCustomScriptPath(path) {
  if (!/\.js$/i.test(path)) {
    return false;
  }
  return path === SITE_CUSTOM_SCRIPT_FILENAME || path.startsWith(`${SITE_CUSTOM_SCRIPTS_DIR}/`);
}
function sortCustomScriptPaths(paths) {
  return [...paths].filter(isCustomScriptPath).sort((a, b) => {
    if (a === SITE_CUSTOM_SCRIPT_FILENAME) {
      return -1;
    }
    if (b === SITE_CUSTOM_SCRIPT_FILENAME) {
      return 1;
    }
    if (a < b) {
      return -1;
    }
    return a > b ? 1 : 0;
  });
}

// ../../packages/sites-core/src/utils/entries.ts
function parseSiteEntryFile(path) {
  const match = SITE_ENTRY_FILE.exec(path);
  if (!match) {
    return null;
  }
  const [, area, rest, format] = match;
  if (!(area && rest && format)) {
    return null;
  }
  if (rest.split("/").some((segment) => segment.startsWith("_"))) {
    return null;
  }
  const language = SITE_ENTRY_LANGUAGE_SUFFIX.exec(rest)?.[1]?.toLowerCase();
  const page = language ? rest.slice(0, -(language.length + 1)) : rest;
  const slug = page.endsWith(SITE_ENTRY_INDEX_SUFFIX) ? page.slice(0, -SITE_ENTRY_INDEX_SUFFIX.length) : page;
  return {
    area,
    slug,
    format,
    ...language ? { language } : {}
  };
}

// ../../packages/sites-core/src/utils/site-ignore.ts
import ignore from "ignore";
function createSiteIgnore(content = "") {
  const matcher = ignore({ ignorecase: false }).add(content);
  return (path) => path !== SITE_CONFIG_FILENAME && path !== SITE_IGNORE_FILENAME && matcher.ignores(path);
}
function filterSiteFiles(files) {
  const isIgnored = createSiteIgnore(files.get(SITE_IGNORE_FILENAME) ?? "");
  return new Map([...files].filter(([path]) => path !== SITE_IGNORE_FILENAME && !isIgnored(path)));
}

// ../../packages/sites-core/src/utils/source-files.ts
function isSiteContentPath(path) {
  return SITE_SOURCE_ROOTS.has(path.split("/")[0] ?? "");
}
function isSiteStylesheet(path) {
  return path.toLowerCase().endsWith(".css");
}
function isSiteSourcePath(path) {
  return path === SITE_IGNORE_FILENAME || isSiteContentPath(path) || isSiteStylesheet(path) || SITE_THEME_MANIFEST_PATH.test(path);
}
function isTraversedSourcePath(path) {
  return path.split("/").every((segment) => segment !== "" && !segment.startsWith(".") && segment !== "node_modules" && SITE_SOURCE_SAFE_SEGMENT.test(segment));
}
function isSkippedScriptPath(path) {
  return /\.js$/i.test(path) && !isSiteContentPath(path) && isTraversedSourcePath(path);
}
function isCollectedSiteSourcePath(path) {
  if (SITE_ARD_SOURCE_PATHS.has(path)) {
    return true;
  }
  if (!isTraversedSourcePath(path)) {
    return false;
  }
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot >= 0 && SITE_SOURCE_ALLOWED_EXTENSIONS.has(name.slice(dot).toLowerCase()) && isSiteSourcePath(path);
}
function withoutByteOrderMark(text) {
  return text.startsWith(SITE_SOURCE_BYTE_ORDER_MARK) ? text.slice(SITE_SOURCE_BYTE_ORDER_MARK.length) : text;
}

// ../../packages/sites-core/src/utils/tags.ts
function tagSlug(tag) {
  return tag.normalize("NFKD").replace(COMBINING_MARKS, "").toLowerCase().replace(NON_WORD_RUN, "-").replace(EDGE_DASHES, "");
}

// ../../packages/sites-compiler/src/validate.ts
import { Parser as Parser2 } from "acorn";
import { fromMarkdown as fromMarkdown4 } from "mdast-util-from-markdown";

// ../../packages/sites-compiler/src/constants/frontmatter.ts
var FRONTMATTER_BLOCK = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
var TRANSLATED_FRONTMATTER_KEYS = {
  blog: ["title", "description", "image", "imageAlt", "updated", "draft"],
  changelog: ["title", "description", "image", "imageAlt", "draft"]
};
var YAML_KEY = /^(["']?)(.+?)\1\s*:(?:\s|$)/;
var FRONTMATTER_EXAMPLES = {
  title: "title: Launch week recap",
  date: "date: 2026-11-01"
};

// ../../packages/sites-compiler/src/constants/links.ts
var LINK_ATTRIBUTE = "href";
var ASSET_ATTRIBUTES = {
  img: ["src"],
  video: ["src", "poster"],
  source: ["src"],
  Card: ["img"],
  Video: ["src", "poster"]
};
var SRCSET_ELEMENTS = new Set(["img", "source"]);
var URL_SCHEME = /^[a-z][a-z\d+.-]*:/i;
var HTML_TAG = /<([a-z][a-z\d-]*)\b([^>]*)>/gi;
var HTML_ATTRIBUTE = /\s([a-z][a-z\d-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;
var FRAGMENT_DIRECTIVE = ":~:";
var SUGGESTION_MAX_LENGTH_DIFFERENCE = 2;
var AUTHOR_PAGES_PATH = "author";
var BUILT_ROUTE_SEGMENTS = new Set([
  "tags",
  AUTHOR_PAGES_PATH,
  "_notra",
  ".well-known",
  "404"
]);
var MEDIA_FILE = /\.(?:avif|bmp|gif|ico|jpe?g|png|svg|tiff?|webp|m4v|mov|mp4|ogv|webm)$/i;
var CHROME_AREAS = ["blog", "changelog"];
var SLOT_PAGES = {
  "blog-hero": { area: "blog", on: "index" },
  "changelog-hero": { area: "changelog", on: "index" },
  "author-hero": { area: "blog", on: "authors" },
  "before-post": { area: "blog", on: "entries" },
  "after-post": { area: "blog", on: "entries" },
  sidebar: { area: "blog", on: "entries" },
  "after-changelog-entry": { area: "changelog", on: "entries" },
  "before-footer": "every"
};

// ../../packages/sites-compiler/src/frontmatter.ts
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

// ../../packages/sites-compiler/src/utils/closest-name.ts
function editDistance(a, b, limit = Infinity) {
  if (Math.abs(a.length - b.length) > limit) {
    return limit + 1;
  }
  let start = 0;
  while (start < a.length && a[start] === b[start]) {
    start += 1;
  }
  const width = b.length - start;
  const height = a.length - start;
  if (!width || !height) {
    return width + height;
  }
  const row = [];
  for (let j = 0;j <= Math.min(width, limit); j += 1) {
    row.push(j);
  }
  for (let i = 1;i <= height; i += 1) {
    const first = Math.max(1, i - limit);
    const last = Math.min(width, i + limit);
    let previous = row[first - 1] ?? Infinity;
    let left = first === 1 ? i : Infinity;
    row[0] = i;
    let minimum = left;
    for (let j = first;j <= last; j += 1) {
      const current = row[j] ?? Infinity;
      left = Math.min(current + 1, left + 1, previous + (a[start + i - 1] === b[start + j - 1] ? 0 : 1));
      minimum = Math.min(minimum, left);
      row[j] = left;
      previous = current;
    }
    if (minimum > limit) {
      return minimum;
    }
  }
  return row[width] ?? Infinity;
}
function closestName(name, candidates) {
  const target = name.toLowerCase();
  let best;
  let limit = 2;
  for (const candidate of candidates) {
    const score = editDistance(target, candidate.toLowerCase(), limit);
    if (score === 0) {
      return candidate;
    }
    if (score <= limit) {
      best = candidate;
      limit = score - 1;
    }
  }
  return best;
}

// ../../packages/sites-compiler/src/constants/errors.ts
var ACORN_LOCATION_SUFFIX = /\s*\(\d+:\d+\)$/;

// ../../packages/sites-compiler/src/utils/errors.ts
function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
function errorSummary(error) {
  return errorMessage(error).split(`
`)[0] ?? "";
}
function acornSyntaxError(error) {
  return {
    message: errorMessage(error).replace(ACORN_LOCATION_SUFFIX, ""),
    offset: error.pos ?? 0
  };
}
function micromarkErrorPosition(error) {
  const place = error.place;
  const line = place?.line ?? place?.start?.line;
  const column = place?.column ?? place?.start?.column;
  return { ...line ? { line } : {}, ...column ? { column } : {} };
}

// ../../packages/sites-compiler/src/frontmatter.ts
function frontmatterError(path, code, message) {
  return { severity: "error", file: path, line: 1, code, message };
}
function keyLine(yaml, key) {
  const index = yaml.split(/\r?\n/).findIndex((line) => YAML_KEY.exec(line)?.[2] === key);
  return index === -1 ? 1 : index + 2;
}
function frontmatterYamlError(path, source) {
  const yaml = FRONTMATTER_BLOCK.exec(source)?.[1];
  if (yaml === undefined) {
    return null;
  }
  try {
    parseYaml(yaml);
    return null;
  } catch (error) {
    return frontmatterError(path, "frontmatter_yaml", `Frontmatter is not valid YAML: ${errorSummary(error)}`);
  }
}
function readFrontmatterFields(source) {
  const yaml = FRONTMATTER_BLOCK.exec(source)?.[1];
  if (yaml === undefined) {
    return null;
  }
  try {
    const raw = parseYaml(yaml) ?? {};
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : null;
  } catch {
    return null;
  }
}
function withFrontmatterFields(source, fields) {
  const yaml = stringifyYaml(fields, {
    customTags: ["timestamp"],
    defaultStringType: "QUOTE_DOUBLE",
    defaultKeyType: "PLAIN"
  });
  const block = `---
${yaml.trimEnd()}
---
`;
  return FRONTMATTER_BLOCK.test(source) ? source.replace(FRONTMATTER_BLOCK, () => block) : `${block}${source}`;
}
function dateFormatWarnings(path, yaml, fields) {
  return ["date", "updated"].flatMap((key) => {
    const value = fields[key];
    if (value === undefined || isCalendarEntryDate(value)) {
      return [];
    }
    const parsed = parseEntryDate(value);
    if (!("date" in parsed)) {
      return [];
    }
    const { date } = parsed;
    const day = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
    return [
      {
        severity: "warning",
        file: path,
        line: keyLine(yaml, key),
        code: "date_format",
        message: `${key}: ${JSON.stringify(value)} is read in the time zone of the machine that builds the site, so it can show a different day. Write it as YYYY-MM-DD, like ${day}.`
      }
    ];
  });
}
function frontmatterKeyLine(source, key) {
  return keyLine(FRONTMATTER_BLOCK.exec(source)?.[1] ?? "", key);
}
function parseEntryFrontmatter(path, area, source) {
  const yaml = FRONTMATTER_BLOCK.exec(source)?.[1];
  if (yaml === undefined) {
    return {
      data: null,
      diagnostics: [
        frontmatterError(path, "frontmatter_missing", "Missing frontmatter. Start the file with ---, a title and a date, then ---.")
      ]
    };
  }
  let raw;
  try {
    raw = parseYaml(yaml) ?? {};
  } catch (error) {
    return {
      data: null,
      diagnostics: [
        frontmatterError(path, "frontmatter_yaml", `Frontmatter is not valid YAML: ${errorSummary(error)}`)
      ]
    };
  }
  const schema = area === "blog" ? blogFrontmatterSchema : changelogFrontmatterSchema;
  const known = Object.keys(schema.shape);
  const fields = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const warnings = Object.keys(fields).filter((key) => !known.includes(key)).map((key) => {
    const suggestion = closestName(key, known);
    return {
      severity: "warning",
      file: path,
      line: keyLine(yaml, key),
      code: "frontmatter_unknown_key",
      message: `Frontmatter key "${key}" is not supported in ${area} entries and is ignored.${suggestion ? ` Did you mean "${suggestion}"?` : ""}`
    };
  });
  const parsed = schema.safeParse(raw);
  if (parsed.success) {
    return {
      data: parsed.data,
      diagnostics: [...warnings, ...dateFormatWarnings(path, yaml, fields)]
    };
  }
  return {
    data: null,
    diagnostics: [
      ...parsed.error.issues.map((issue) => {
        const [key] = issue.path;
        const example = typeof key === "string" && fields[key] === undefined ? FRONTMATTER_EXAMPLES[key] : undefined;
        return example ? frontmatterError(path, "frontmatter_invalid", `${path} is missing "${String(key)}" in its frontmatter. Add a line like ${example} between the --- lines.`) : frontmatterError(path, "frontmatter_invalid", `Frontmatter ${issue.path.join(".") || "value"}: ${issue.message}`);
      }),
      ...warnings
    ]
  };
}

// ../../packages/sites-compiler/src/utils/estree.ts
import { EXIT, visit as visitEstree } from "estree-util-visit";

// ../../packages/sites-compiler/src/constants/builtins.ts
var BUILTIN_COMPONENTS = [
  "Note",
  "Tip",
  "Info",
  "Warning",
  "Check",
  "Danger",
  "Callout",
  "Card",
  "CardGroup",
  "Columns",
  "Tabs",
  "Tab",
  "Accordion",
  "AccordionGroup",
  "Steps",
  "Step",
  "CodeGroup",
  "Frame",
  "Chart",
  "Badge",
  "Update",
  "Video",
  "YouTube",
  "ThemeToggle",
  "SiteAreas",
  "PrivacySettings"
];
var BUILTIN_COMPONENT_PROPS = {
  Note: ["title"],
  Tip: ["title"],
  Info: ["title"],
  Warning: ["title"],
  Check: ["title"],
  Danger: ["title"],
  Callout: ["variant", "title"],
  Card: ["title", "href", "img", "cta"],
  CardGroup: ["cols"],
  Columns: ["cols"],
  Tabs: [],
  Tab: ["title"],
  Accordion: ["title", "defaultOpen"],
  AccordionGroup: [],
  Steps: [],
  Step: ["title"],
  CodeGroup: [],
  Frame: ["caption"],
  Chart: ["type", "title", "source"],
  Badge: [],
  Update: ["label", "description"],
  Video: ["src", "poster", "title"],
  YouTube: ["id", "title"],
  ThemeToggle: [],
  SiteAreas: ["sections"],
  PrivacySettings: ["class", "className"]
};
var BUILTIN_COMPONENT_NAMES = new Set(BUILTIN_COMPONENTS);
var INJECTED_HOOK_NAMES = new Set(SITE_INJECTED_REACT_HOOKS);
var BUILTINS_IMPORT_SOURCE = "@notra/builtins";
var SITE_IMPORT_ALIAS = "@site";
var INLINE_MODULE_SUFFIX = ".notra-inline.jsx";
var IMPORTABLE_EXTENSIONS = [".mdx", ".md", ".jsx", ".js"];
var COMPONENT_NAME = /^[A-Z]/;
var KNOWN_GLOBALS = new Set([
  "props",
  "Math",
  "Date",
  "JSON",
  "Number",
  "String",
  "Boolean",
  "Array",
  "Object",
  "Intl",
  "undefined",
  "NaN",
  "Infinity",
  "console",
  "window",
  "document",
  "navigator",
  "frontmatter"
]);
var NODE_ONLY_GLOBALS = new Set([
  "process",
  "require",
  "module",
  "exports",
  "__dirname",
  "__filename",
  "Bun",
  "Deno",
  "Buffer"
]);

// ../../packages/sites-compiler/src/utils/estree.ts
function nodeRange(node) {
  const ranged = node;
  return { start: ranged.start ?? 0, end: ranged.end ?? 0 };
}
function patternNames(pattern) {
  if (!pattern) {
    return [];
  }
  switch (pattern.type) {
    case "Identifier":
      return [pattern.name];
    case "ObjectPattern":
      return pattern.properties.flatMap((property) => property.type === "RestElement" ? patternNames(property.argument) : patternNames(property.value));
    case "ArrayPattern":
      return pattern.elements.flatMap((element) => patternNames(element));
    case "RestElement":
      return patternNames(pattern.argument);
    case "AssignmentPattern":
      return patternNames(pattern.left);
    default:
      return [];
  }
}
function exportedDeclarationNames(statement) {
  if (statement.type !== "ExportNamedDeclaration" || !statement.declaration) {
    return [];
  }
  const { declaration } = statement;
  if (declaration.type === "VariableDeclaration") {
    return declaration.declarations.flatMap((declarator) => declarator.id.type === "Identifier" ? [declarator.id.name] : []);
  }
  if (declaration.type === "FunctionDeclaration" || declaration.type === "ClassDeclaration") {
    return declaration.id ? [declaration.id.name] : [];
  }
  return [];
}
function declaredNames(root) {
  const names = new Set;
  visitEstree(root, (node) => {
    const current = node;
    switch (current.type) {
      case "VariableDeclarator":
        for (const name of patternNames(current.id)) {
          names.add(name);
        }
        break;
      case "FunctionDeclaration":
      case "FunctionExpression":
      case "ArrowFunctionExpression":
        if ("id" in current && current.id) {
          names.add(current.id.name);
        }
        for (const param of current.params) {
          for (const name of patternNames(param)) {
            names.add(name);
          }
        }
        break;
      case "ClassDeclaration":
        if (current.id) {
          names.add(current.id.name);
        }
        break;
      case "CatchClause":
        for (const name of patternNames(current.param)) {
          names.add(name);
        }
        break;
      default:
        break;
    }
  });
  return names;
}
function referencedIdentifiers(root) {
  const references = [];
  visitEstree(root, (node, key, _index, ancestors) => {
    const current = node;
    const parent = ancestors.at(-1);
    if (current.type === "Identifier") {
      if (parent?.type === "MemberExpression" && key === "property" && !parent.computed) {
        return;
      }
      if (parent?.type === "Property" && key === "key" && !parent.computed) {
        return;
      }
      references.push({
        name: current.name,
        start: current.start ?? -1,
        end: current.end ?? -1,
        shorthand: parent?.type === "Property" && parent.shorthand && key === "value"
      });
      return;
    }
    const jsx = node;
    if (jsx.type === "JSXIdentifier" && key === "name" && parent?.type === "JSXOpeningElement" && jsx.name && COMPONENT_NAME.test(jsx.name)) {
      references.push({
        name: jsx.name,
        start: jsx.start ?? -1,
        end: jsx.end ?? -1
      });
    }
  });
  return references;
}
function containsJsxOrFunction(root) {
  let found = false;
  visitEstree(root, (node) => {
    const { type } = node;
    if (type === "JSXElement" || type === "JSXFragment" || type === "ArrowFunctionExpression" || type === "FunctionExpression" || type === "FunctionDeclaration") {
      found = true;
      return EXIT;
    }
    return;
  });
  return found;
}
function findForbiddenSyntax(root) {
  const found = [];
  visitEstree(root, (node) => {
    const current = node;
    const { start } = nodeRange(current);
    if (current.type === "ImportExpression") {
      found.push({ message: "Dynamic import() is not supported", start });
    }
    if (current.type === "CallExpression" && current.callee.type === "Identifier" && (current.callee.name === "require" || current.callee.name === "eval")) {
      found.push({
        message: `${current.callee.name}() is not supported`,
        start
      });
    }
    if (current.type === "NewExpression" && current.callee.type === "Identifier" && current.callee.name === "Function") {
      found.push({ message: "new Function() is not supported", start });
    }
    if (current.type === "MetaProperty") {
      found.push({
        message: "import.meta is not available in site code",
        start
      });
    }
  });
  return found;
}
function findNodeApiUsage(root, declared) {
  return referencedIdentifiers(root).filter((reference) => NODE_ONLY_GLOBALS.has(reference.name) && !declared.has(reference.name)).map((reference) => ({
    message: `${reference.name} is a Node.js API and is not available in site components`,
    start: reference.start
  }));
}
function forbiddenUsage(root, declared = new Set) {
  return [...findForbiddenSyntax(root), ...findNodeApiUsage(root, declared)];
}
function jsxElementName(name) {
  if (name.type === "JSXIdentifier") {
    return name.name;
  }
  if (name.type === "JSXMemberExpression") {
    return `${jsxElementName(name.object)}.${name.property.name}`;
  }
  return `${name.namespace.name}:${name.name.name}`;
}
function jsxClientDirectives(root) {
  const elements = [];
  visitEstree(root, (node) => {
    if (node.type !== "JSXOpeningElement") {
      return;
    }
    const directives = node.attributes.flatMap((attribute) => {
      if (attribute.type !== "JSXAttribute" || attribute.name.type !== "JSXNamespacedName" || attribute.name.namespace.name !== "client") {
        return [];
      }
      return [
        {
          ...nodeRange(attribute),
          name: `client:${attribute.name.name.name}`,
          hasValue: attribute.value !== null
        }
      ];
    });
    if (directives.length > 0) {
      elements.push({
        name: jsxElementName(node.name),
        start: nodeRange(node).start,
        directives
      });
    }
  });
  return elements;
}

// ../../packages/sites-compiler/src/utils/jsx.ts
import { Parser } from "acorn";
import jsx from "acorn-jsx";
var JsxParser = Parser.extend(jsx());
function parseJsxModule(source) {
  return JsxParser.parse(source, {
    ecmaVersion: "latest",
    sourceType: "module"
  });
}
function missingHookImports(program, ownNames) {
  const missing = new Set;
  for (const reference of referencedIdentifiers(program)) {
    if (INJECTED_HOOK_NAMES.has(reference.name) && !ownNames.has(reference.name)) {
      missing.add(reference.name);
    }
  }
  return [...missing].sort();
}

// ../../packages/sites-compiler/src/utils/paths.ts
import { posix } from "node:path";
function resolveSiteImport(fromPath, source, files) {
  if (!(source.startsWith("/") || source.startsWith("./") || source.startsWith("../"))) {
    return {
      ok: false,
      message: `Cannot import "${source}": only files from this repository can be imported (start the path with / or ./). npm packages are not supported.`
    };
  }
  const joined = source.startsWith("/") ? posix.normalize(source.slice(1)) : posix.normalize(posix.join(posix.dirname(fromPath), source));
  if (joined.startsWith("..") || posix.isAbsolute(joined)) {
    return {
      ok: false,
      message: `Cannot import "${source}": the path leaves the site root`
    };
  }
  const extension = posix.extname(joined).toLowerCase();
  const candidates = IMPORTABLE_EXTENSIONS.includes(extension) ? [joined] : IMPORTABLE_EXTENSIONS.map((ext) => `${joined}${ext}`);
  for (const candidate of candidates) {
    if (files.has(candidate)) {
      const candidateExtension = posix.extname(candidate).toLowerCase();
      return {
        ok: true,
        path: candidate,
        kind: candidateExtension === ".jsx" || candidateExtension === ".js" ? "component" : "content"
      };
    }
  }
  if (extension === ".json") {
    return {
      ok: false,
      message: `Cannot import "${source}": JSON imports are not supported`
    };
  }
  return { ok: false, message: `Cannot import "${source}": file not found` };
}
var cachedSource;
var cachedLineBreaks = [];
function lineBreaks(source) {
  if (source !== cachedSource) {
    const breaks = [];
    for (let index = 0;index < source.length; index += 1) {
      if (source.charCodeAt(index) === 10) {
        breaks.push(index);
      }
    }
    cachedSource = source;
    cachedLineBreaks = breaks;
  }
  return cachedLineBreaks;
}
function offsetToLineColumn(source, offset) {
  const breaks = lineBreaks(source);
  const end = Math.min(offset, source.length);
  let low = 0;
  let high = breaks.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if ((breaks[middle] ?? end) < end) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  const lastBreak = low > 0 ? breaks[low - 1] ?? -1 : -1;
  return { line: low + 1, column: offset - lastBreak };
}
function isTextSourceFile(path) {
  return TEXT_SOURCE_FILE.test(path);
}

// ../../packages/sites-compiler/src/jsx.ts
function analyzeJsxSnippet(path, source) {
  const diagnostics = [];
  const error = (code, message, offset) => {
    diagnostics.push({
      severity: "error",
      code,
      message,
      file: path,
      ...offsetToLineColumn(source, offset)
    });
  };
  let program;
  try {
    program = parseJsxModule(source);
  } catch (parseError) {
    const syntax = acornSyntaxError(parseError);
    error("jsx_syntax", `Syntax error: ${syntax.message}`, syntax.offset);
    return { diagnostics, exportedNames: [], output: null };
  }
  const ownNames = new Set;
  const exportedNames = [];
  for (const statement of program.body) {
    const { start } = nodeRange(statement);
    switch (statement.type) {
      case "ImportDeclaration":
        if (statement.source.value !== "react") {
          error("snippet_import", `Snippets cannot import "${String(statement.source.value)}". Import every snippet directly in the MDX page instead; npm packages are not supported.`, start);
        }
        for (const specifier of statement.specifiers) {
          ownNames.add(specifier.local.name);
        }
        break;
      case "ExportDefaultDeclaration":
        error("default_export", "Default exports are not supported. Use a named export: export const MyComponent = () => …", start);
        break;
      case "ExportAllDeclaration":
        error("export_all", "export * is not supported in snippets", start);
        break;
      case "ExportNamedDeclaration":
        if (statement.source) {
          error("reexport", "Re-exporting from another file is not supported", start);
        }
        for (const name of exportedDeclarationNames(statement)) {
          exportedNames.push(name);
          ownNames.add(name);
        }
        for (const specifier of statement.specifiers) {
          const { exported } = specifier;
          exportedNames.push(exported.type === "Identifier" ? exported.name : String(exported.value));
        }
        break;
      case "VariableDeclaration":
        for (const declarator of statement.declarations) {
          if (declarator.id.type === "Identifier") {
            ownNames.add(declarator.id.name);
          }
        }
        break;
      case "FunctionDeclaration":
      case "ClassDeclaration":
        ownNames.add(statement.id.name);
        break;
      default:
        break;
    }
  }
  for (const forbidden of forbiddenUsage(program, declaredNames(program))) {
    error("forbidden_syntax", forbidden.message, forbidden.start);
  }
  if (exportedNames.length === 0) {
    diagnostics.push({
      severity: "warning",
      code: "no_exports",
      message: "This snippet exports nothing, so it cannot be used from MDX",
      file: path
    });
  }
  if (hasErrors(diagnostics)) {
    return { diagnostics, exportedNames, output: null };
  }
  const hooks = missingHookImports(program, ownNames);
  const header = hooks.length > 0 ? `import { ${hooks.join(", ")} } from "react";
` : "";
  return { diagnostics, exportedNames, output: `${header}${source}` };
}

// ../../packages/sites-compiler/src/mdx.ts
import { fromMarkdown } from "mdast-util-from-markdown";
import { mdxFromMarkdown } from "mdast-util-mdx";
import { mdxjs } from "micromark-extension-mdxjs";
import { visit as visit2 } from "unist-util-visit";

// ../../packages/sites-compiler/src/constants/elements.ts
var BLOCKED_HTML_ELEMENTS = new Set(["script"]);
var BLOCKED_ELEMENT_HINT = "is not allowed in content. Put JavaScript in script.js or scripts/*.js.";
var HTML_OPENING_TAG = /<\s*([a-z][a-z0-9-]*)/gi;

// ../../packages/sites-compiler/src/constants/chart.ts
var CHART_TYPES = new Set(["bar", "line"]);
var CHART_MAX_SERIES = 4;
var CHART_LINE_MIN_ROWS = 2;
var CHART_TABLE_HINT = "Put one Markdown table inside <Chart>, with the labels in the first column and numbers in the others.";
var CHART_NUMBER_HINT = "Write numbers like 1,234.5, 98.5% or $20.";
var CHART_LINE_BREAK = /\r?\n[ \t>]*/g;
var CHART_DELIMITER_CELL = /^:?-+:?$/;
var CHART_NUMBER_MARKS = /[*_`]/g;
var CHART_NUMBER = /^([$€£¥]?)((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(\s?[^\d\s.,][^\d]*)?$/;
var CHART_NEGATIVE_NUMBER = /^[$€£¥]?[-−–]\s?[$€£¥]?\d/;

// ../../packages/sites-compiler/src/utils/chart.ts
function splitLines(text, start, end) {
  const lines = [];
  let lineStart = start;
  for (const match of text.slice(start, end).matchAll(CHART_LINE_BREAK)) {
    lines.push({ start: lineStart, end: start + match.index });
    lineStart = start + match.index + match[0].length;
  }
  lines.push({ start: lineStart, end });
  return lines;
}
function splitCells(text, line) {
  const cells = [];
  const add = (start, end) => {
    const raw = text.slice(start, end);
    const trimmed = raw.trimStart();
    cells.push({
      text: trimmed.trimEnd(),
      offset: start + raw.length - trimmed.length
    });
  };
  let start = line.start;
  for (let at = line.start;at < line.end; at += 1) {
    if (text[at] === "\\") {
      at += 1;
    } else if (text[at] === "|") {
      if (at > line.start) {
        add(start, at);
      }
      start = at + 1;
    }
  }
  if (text.slice(start, line.end).trim() !== "") {
    add(start, line.end);
  }
  return cells;
}
function readNumber(text) {
  const match = CHART_NUMBER.exec(text.replace(CHART_NUMBER_MARKS, "").trim());
  if (!match) {
    return null;
  }
  const [, prefix = "", digits = "", suffix = ""] = match;
  return { value: Number(digits.replaceAll(",", "")), prefix, suffix };
}
function numberProblem(cell, column) {
  if (cell.text === "") {
    return `The chart has no value for "${column}" in this row. ${CHART_NUMBER_HINT}`;
  }
  return CHART_NEGATIVE_NUMBER.test(cell.text.replace(CHART_NUMBER_MARKS, "")) ? `"${cell.text}" is negative, and charts only draw numbers from 0 up.` : `"${cell.text}" is not a number a chart can draw. ${CHART_NUMBER_HINT}`;
}
function propProblems(element, start) {
  const problems = [];
  const find = (name) => element.attributes.find((attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === name);
  const type = find("type");
  if (!(typeof type?.value === "string" && CHART_TYPES.has(type.value))) {
    problems.push({
      message: '<Chart> needs type="bar" or type="line".',
      offset: type?.position?.start.offset ?? start
    });
  }
  for (const [name, example] of [
    ["title", 'title="Visits per month"'],
    ["source", 'source="Acme analytics, October 2026"']
  ]) {
    const attribute = find(name);
    const { value } = attribute ?? {};
    if (!value || typeof value === "string" && value.trim() === "") {
      problems.push({
        message: `<Chart> needs a ${name}, like ${example}.`,
        offset: attribute?.position?.start.offset ?? start
      });
    }
  }
  return problems;
}
function analyzeChart(element, text) {
  const start = element.position?.start.offset ?? 0;
  const problems = propProblems(element, start);
  const fail = (message, offset = start) => ({
    problems: [...problems, { message, offset }],
    data: null
  });
  const [table, ...others] = element.children;
  const range = table?.position;
  if (table?.type !== "paragraph" || !range || others.length > 0) {
    return fail(CHART_TABLE_HINT);
  }
  const [header, delimiter, ...body] = splitLines(text, range.start.offset ?? 0, range.end.offset ?? 0).map((line) => ({ ...line, cells: splitCells(text, line) }));
  if (!(header && delimiter) || delimiter.cells.length !== header.cells.length || !delimiter.cells.every((cell) => CHART_DELIMITER_CELL.test(cell.text))) {
    return fail(CHART_TABLE_HINT);
  }
  const [, ...columns] = header.cells;
  if (columns.length === 0) {
    return fail(CHART_TABLE_HINT, header.start);
  }
  if (columns.length > CHART_MAX_SERIES) {
    return fail(`This chart has ${columns.length} number columns, and the most a chart can show is ${CHART_MAX_SERIES}. Remove some or split the table into two charts.`, header.start);
  }
  const isLine = element.attributes.some((attribute) => attribute.type === "mdxJsxAttribute" && attribute.name === "type" && attribute.value === "line");
  if (body.length < (isLine ? CHART_LINE_MIN_ROWS : 1)) {
    return fail(isLine ? `A line chart needs at least ${CHART_LINE_MIN_ROWS} rows.` : "This chart's table has no rows.", header.start);
  }
  let unit = null;
  const rows = [];
  for (const line of body) {
    if (line.cells.length > header.cells.length) {
      problems.push({
        message: `This row has ${line.cells.length} cells, but the chart's table has ${header.cells.length} columns.`,
        offset: line.start
      });
      continue;
    }
    const row = [];
    for (const [index, column] of columns.entries()) {
      const cell = line.cells[index + 1] ?? { text: "", offset: line.start };
      const number = readNumber(cell.text);
      if (!number) {
        problems.push({
          message: numberProblem(cell, column.text),
          offset: cell.offset
        });
        continue;
      }
      unit ??= number;
      if (number.prefix !== unit.prefix || number.suffix.trim() !== unit.suffix.trim()) {
        problems.push({
          message: `"${cell.text}" has another unit than the chart's first number. One chart shows one unit, so write every number the same way.`,
          offset: cell.offset
        });
      }
      row.push(number.value);
    }
    rows.push(row);
  }
  return {
    problems,
    data: problems.length === 0 && unit ? { prefix: unit.prefix, suffix: unit.suffix, rows } : null
  };
}

// ../../packages/sites-compiler/src/utils/client-directives.ts
function analyzeStaticDirectives(elements, components) {
  const result = { edits: [], invalid: [] };
  for (const element of elements) {
    const directive = element.directives.find((attribute) => attribute.name === "client:static");
    if (!directive) {
      continue;
    }
    const root = element.name.split(".")[0] ?? "";
    if (!COMPONENT_NAME.test(root) || !components.has(root) || directive.hasValue || element.directives.length !== 1) {
      result.invalid.push(element.start);
      continue;
    }
    result.edits.push({ start: directive.start, end: directive.end, text: "" });
  }
  return result;
}

// ../../packages/sites-compiler/src/utils/content-links.ts
import { visit } from "unist-util-visit";

// ../../packages/sites-compiler/src/utils/mdast.ts
function isMdxJsxElement(node) {
  return node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
}
function clientDirectives(element) {
  const start = element.position?.start.offset ?? 0;
  return element.attributes.filter((attribute) => attribute.type === "mdxJsxAttribute" && attribute.name.startsWith("client:")).map((attribute) => ({
    name: attribute.name,
    hasValue: attribute.value !== null,
    start: attribute.position?.start.offset ?? start,
    end: attribute.position?.end.offset ?? start
  }));
}
function expressionPrograms(node) {
  if (node.type === "mdxFlowExpression" || node.type === "mdxTextExpression") {
    return node.data?.estree ? [node.data.estree] : [];
  }
  if (!isMdxJsxElement(node)) {
    return [];
  }
  return node.attributes.flatMap((attribute) => {
    if (attribute.type === "mdxJsxExpressionAttribute") {
      return attribute.data?.estree ? [attribute.data.estree] : [];
    }
    const { value } = attribute;
    return typeof value === "object" && value?.data?.estree ? [value.data.estree] : [];
  });
}

// ../../packages/sites-compiler/src/utils/srcset.ts
var isSpace = (char) => char === " " || char === "\t" || char === `
` || char === "\f" || char === "\r";
function srcsetCandidates(srcset) {
  const candidates = [];
  let position = 0;
  while (position < srcset.length) {
    while (isSpace(srcset[position]) || srcset[position] === ",") {
      position += 1;
    }
    const start = position;
    while (position < srcset.length && !isSpace(srcset[position])) {
      position += 1;
    }
    let end = position;
    if (srcset[end - 1] === ",") {
      while (end > start && srcset[end - 1] === ",") {
        end -= 1;
      }
    } else {
      let inParentheses = false;
      while (position < srcset.length) {
        const char = srcset[position];
        position += 1;
        if (char === "(" || char === ")") {
          inParentheses = char === "(";
        } else if (char === "," && !inParentheses) {
          break;
        }
      }
    }
    if (end > start) {
      candidates.push({ url: srcset.slice(start, end), start, end });
    }
  }
  return candidates;
}

// ../../packages/sites-compiler/src/utils/content-links.ts
function attributeKind(element, attribute) {
  if (attribute === LINK_ATTRIBUTE) {
    return "link";
  }
  return ASSET_ATTRIBUTES[element]?.includes(attribute) ? "image" : null;
}
function isSrcset(element, attribute) {
  return SRCSET_ELEMENTS.has(element) && attribute.toLowerCase() === "srcset";
}
function attributeLinks(element, attribute, url, offset) {
  if (isSrcset(element, attribute)) {
    return srcsetCandidates(url).map((candidate) => ({
      url: candidate.url,
      kind: "image",
      offset
    }));
  }
  const kind = attributeKind(element, attribute);
  return kind ? [{ url, kind, offset }] : [];
}
function htmlLinks(html, start) {
  const links = [];
  for (const tag of html.matchAll(HTML_TAG)) {
    const element = tag[1]?.toLowerCase() ?? "";
    const attributesStart = start + tag.index + 1 + element.length;
    for (const attribute of (tag[2] ?? "").matchAll(HTML_ATTRIBUTE)) {
      links.push(...attributeLinks(element, attribute[1]?.toLowerCase() ?? "", attribute[2] ?? attribute[3] ?? attribute[4] ?? "", attributesStart + attribute.index + 1));
    }
  }
  return links;
}
function staticAttributeValue(value) {
  if (typeof value === "string") {
    return value;
  }
  const [statement] = value?.data?.estree?.body ?? [];
  if (statement?.type !== "ExpressionStatement") {
    return null;
  }
  const { expression } = statement;
  if (expression.type === "Literal") {
    return typeof expression.value === "string" ? expression.value : null;
  }
  if (expression.type === "TemplateLiteral" && expression.expressions.length === 0) {
    return expression.quasis[0]?.value.cooked ?? null;
  }
  return null;
}
function contentLinks(tree) {
  const definitions = new Map;
  visit(tree, "definition", (node) => {
    if (!definitions.has(node.identifier)) {
      definitions.set(node.identifier, node.url);
    }
  });
  const links = [];
  visit(tree, (node) => {
    const offset = node.position?.start.offset ?? 0;
    if (node.type === "link") {
      links.push({ url: node.url, kind: "link", offset });
    } else if (node.type === "image") {
      links.push({ url: node.url, kind: "image", offset, inlineImage: true });
    } else if (node.type === "linkReference" || node.type === "imageReference") {
      const url = definitions.get(node.identifier);
      if (url !== undefined) {
        links.push({
          url,
          kind: node.type === "linkReference" ? "link" : "image",
          offset
        });
      }
    } else if (node.type === "html") {
      links.push(...htmlLinks(node.value, offset));
    } else if (isMdxJsxElement(node) && node.name) {
      for (const attribute of node.attributes) {
        if (attribute.type !== "mdxJsxAttribute") {
          continue;
        }
        const url = staticAttributeValue(attribute.value);
        if (url !== null) {
          links.push(...attributeLinks(node.name, attribute.name, url, attribute.position?.start.offset ?? offset));
        }
      }
    }
  });
  return links;
}

// ../../packages/sites-compiler/src/utils/text-edits.ts
function blankFrontmatter(source) {
  const match = FRONTMATTER_BLOCK.exec(source);
  if (!match) {
    return { text: source, length: 0 };
  }
  const blanked = match[0].replace(/[^\n]/g, " ");
  return {
    text: blanked + source.slice(match[0].length),
    length: match[0].length
  };
}
function applyEdits(source, edits) {
  let output = source;
  for (const edit of [...edits].sort((a, b) => b.start - a.start || b.end - a.end)) {
    output = output.slice(0, edit.start) + edit.text + output.slice(edit.end);
  }
  return output;
}

// ../../packages/sites-compiler/src/mdx.ts
function report(pass, code, message, offset, severity = "error") {
  pass.diagnostics.push({
    severity,
    code,
    message,
    file: pass.path,
    ...offsetToLineColumn(pass.source, offset)
  });
}
function checkForbidden(pass, program, declared) {
  for (const forbidden of forbiddenUsage(program, declared)) {
    report(pass, "forbidden_syntax", forbidden.message, forbidden.start);
  }
}
function parseMdx(pass) {
  try {
    return fromMarkdown(pass.text, {
      extensions: [mdxjs()],
      mdastExtensions: [mdxFromMarkdown()]
    });
  } catch (parseError) {
    pass.diagnostics.push({
      severity: "error",
      code: "mdx_syntax",
      file: pass.path,
      ...micromarkErrorPosition(parseError),
      message: `MDX syntax error: ${errorSummary(parseError)}`
    });
    return null;
  }
}
function scanImport(pass, statement, scan) {
  const { start } = nodeRange(statement);
  const sourceValue = String(statement.source.value);
  const resolved = resolveSiteImport(pass.path, sourceValue, pass.context.files);
  if (!resolved.ok) {
    report(pass, "import", resolved.message, start);
    if (pass.context.keepUnresolvedImportNames) {
      for (const specifier of statement.specifiers) {
        scan.importedNames.add(specifier.local.name);
      }
    }
    return;
  }
  scan.imports.push(resolved.path);
  pass.edits.push({
    ...nodeRange(statement.source),
    text: JSON.stringify(`${SITE_IMPORT_ALIAS}/${resolved.path}`)
  });
  for (const specifier of statement.specifiers) {
    scan.importedNames.add(specifier.local.name);
    if (resolved.kind === "content") {
      if (specifier.type === "ImportDefaultSpecifier") {
        scan.contentComponents.add(specifier.local.name);
      }
      continue;
    }
    if (specifier.type !== "ImportSpecifier") {
      report(pass, "component_import", `Import components by name: import { ${specifier.local.name} } from "${sourceValue}"`, start);
      continue;
    }
    const importedName = specifier.imported.type === "Identifier" ? specifier.imported.name : String(specifier.imported.value);
    if (!(pass.context.componentExports.get(resolved.path) ?? []).includes(importedName)) {
      report(pass, "missing_export", `"${resolved.path}" has no export named ${importedName}`, start);
    }
    scan.hydrated.add(specifier.local.name);
  }
}
function scanExport(pass, statement, scan) {
  const range = nodeRange(statement);
  if (statement.type === "ExportDefaultDeclaration") {
    report(pass, "default_export", "Default exports are not supported in MDX. Use a named export instead.", range.start);
    return;
  }
  if (statement.type === "ExportAllDeclaration") {
    report(pass, "export_all", "export * is not supported", range.start);
    return;
  }
  if (statement.type !== "ExportNamedDeclaration") {
    return;
  }
  if (statement.source || !statement.declaration) {
    report(pass, "reexport", "Only export const/function declarations are supported", range.start);
    return;
  }
  const names = exportedDeclarationNames(statement);
  for (const name of names) {
    scan.exportedNames.add(name);
  }
  const source = pass.text.slice(range.start, range.end);
  if (containsJsxOrFunction(statement)) {
    scan.inline.push({ names, source, node: statement, start: range.start });
    pass.edits.push({ ...range, text: "" });
  } else {
    scan.valueExports.push(source);
  }
}
function scanModule(pass, tree) {
  const scan = {
    imports: [],
    importedNames: new Set,
    exportedNames: new Set,
    hydrated: new Set,
    contentComponents: new Set,
    inline: [],
    valueExports: []
  };
  for (const node of tree.children.filter((child) => child.type === "mdxjsEsm")) {
    const program = node.data?.estree;
    if (!program) {
      continue;
    }
    checkForbidden(pass, program, declaredNames(program));
    for (const statement of program.body) {
      if (statement.type === "ImportDeclaration") {
        scanImport(pass, statement, scan);
      } else {
        scanExport(pass, statement, scan);
      }
    }
  }
  for (const inline of scan.inline) {
    for (const name of inline.names.filter((candidate) => COMPONENT_NAME.test(candidate))) {
      scan.hydrated.add(name);
    }
  }
  return scan;
}
function checkInlineComponents(pass, scan) {
  for (const inline of scan.inline) {
    const used = new Set(referencedIdentifiers(inline.node).map((reference) => reference.name));
    for (const name of scan.importedNames) {
      if (used.has(name)) {
        report(pass, "inline_uses_import", `An inline component uses "${name}", which is imported in this file. Move the component into a snippet (.jsx) and import what it needs there.`, inline.start);
      }
    }
  }
}
function unresolvedReferences(program, localNames) {
  const declared = declaredNames(program);
  return referencedIdentifiers(program).filter((reference) => reference.start >= 0 && !localNames.has(reference.name) && !declared.has(reference.name) && !KNOWN_GLOBALS.has(reference.name) && !BUILTIN_COMPONENT_NAMES.has(reference.name) && !INJECTED_HOOK_NAMES.has(reference.name) && !(reference.name in globalThis));
}
function checkBuiltinProps(pass, element) {
  const name = element.name;
  const props = BUILTIN_COMPONENT_PROPS[name];
  for (const attribute of element.attributes) {
    if (attribute.type !== "mdxJsxAttribute" || attribute.name.startsWith("client:") || props.includes(attribute.name)) {
      continue;
    }
    report(pass, "unknown_prop", props.length > 0 ? `<${name}> has no "${attribute.name}" prop, so it is ignored. Its props are ${props.join(", ")}.` : `<${name}> takes no props, so "${attribute.name}" is ignored.`, attribute.position?.start.offset ?? element.position?.start.offset ?? 0, "warning");
  }
}
function checkChart(pass, element) {
  const { problems, data } = analyzeChart(element, pass.text);
  for (const problem of problems) {
    report(pass, "chart_invalid", problem.message, problem.offset);
  }
  const at = element.attributes.at(-1)?.position?.end.offset;
  if (data && at !== undefined) {
    pass.edits.push({
      start: at,
      end: at,
      text: ` data={${JSON.stringify(data)}}`
    });
  }
}
function walkContent(pass, tree, scan) {
  const localNames = new Set([...scan.importedNames, ...scan.exportedNames]);
  const usedBuiltins = new Set;
  const propEdits = new Map;
  visit2(tree, (node) => {
    const programs = expressionPrograms(node);
    const elements = programs.flatMap(jsxClientDirectives);
    const directives = isMdxJsxElement(node) ? clientDirectives(node) : [];
    if (isMdxJsxElement(node) && node.name) {
      elements.push({
        name: node.name,
        start: node.position?.start.offset ?? 0,
        directives
      });
    }
    const { edits, invalid } = analyzeStaticDirectives(elements, scan.hydrated);
    for (const start of invalid) {
      report(pass, "static_component", "Use client:static without a value on an imported JSX or inline component, and do not combine it with another client directive.", start);
    }
    if (invalid.length > 0) {
      return;
    }
    pass.edits.push(...edits);
    for (const program of programs) {
      checkForbidden(pass, program);
      for (const reference of unresolvedReferences(program, localNames)) {
        if (pass.context.isEntry) {
          report(pass, "expression_undefined", `"${reference.name}" is not defined, so this page would fail to build. To show the braces as text, escape them: \\{${reference.name}\\}. To insert a site variable, write {{ ${reference.name} }} and add "${reference.name}" to variables in ${SITE_CONFIG_FILENAME}.`, reference.start);
        } else if (!COMPONENT_NAME.test(reference.name)) {
          propEdits.set(reference.start, {
            start: reference.start,
            end: reference.start,
            text: reference.shorthand ? `${reference.name}: props.` : "props."
          });
        }
      }
    }
    if (!(isMdxJsxElement(node) && node.name)) {
      return;
    }
    const { name } = node;
    const root = name.split(".")[0] ?? "";
    const start = node.position?.start.offset ?? 0;
    if (BLOCKED_HTML_ELEMENTS.has(name.toLowerCase())) {
      report(pass, "blocked_element", `<${name}> ${BLOCKED_ELEMENT_HINT}`, start);
      return;
    }
    if (!COMPONENT_NAME.test(root)) {
      return;
    }
    if (scan.hydrated.has(root)) {
      if (directives.length === 0) {
        const at = start + 1 + name.length;
        pass.edits.push({ start: at, end: at, text: " client:load" });
      }
    } else if (BUILTIN_COMPONENT_NAMES.has(root) && !localNames.has(root)) {
      usedBuiltins.add(root);
      if (name === root) {
        checkBuiltinProps(pass, node);
        if (name === "Chart") {
          checkChart(pass, node);
        }
      }
    } else if (!(localNames.has(root) || scan.contentComponents.has(root))) {
      const suggestion = closestName(root, BUILTIN_COMPONENTS);
      report(pass, "unknown_component", suggestion ? `Unknown component <${name}>. Did you mean <${suggestion}>?` : `Unknown component <${name}>. Import it from a snippet or use a built-in component.`, start);
    }
  });
  const removed = pass.edits.filter((edit) => edit.text === "" && edit.end > edit.start);
  pass.edits.push(...[...propEdits.values()].filter((edit) => !removed.some((range) => range.start <= edit.start && edit.start < range.end)));
  return usedBuiltins;
}
function buildInlineModule(pass, scan) {
  const first = scan.inline[0];
  if (!first) {
    return null;
  }
  const modulePath = `${pass.path}${INLINE_MODULE_SUFFIX}`;
  const body = [
    ...scan.valueExports,
    ...scan.inline.map((inline) => inline.source)
  ].join(`

`);
  let hooks;
  try {
    hooks = missingHookImports(parseJsxModule(body), scan.exportedNames);
  } catch (parseError) {
    pass.diagnostics.push({
      severity: "error",
      code: "inline_component",
      file: pass.path,
      message: `Inline component could not be compiled: ${errorMessage(parseError)}`
    });
    return null;
  }
  const names = scan.inline.flatMap((inline) => inline.names).join(", ");
  pass.edits.push({
    start: first.start,
    end: first.start,
    text: `import { ${names} } from ${JSON.stringify(`${SITE_IMPORT_ALIAS}/${modulePath}`)};
export { ${names} };`
  });
  return {
    path: modulePath,
    source: hooks.length > 0 ? `import { ${hooks.join(", ")} } from "react";

${body}` : body
  };
}
function analyzeMdxFile(path, source, context) {
  const { text, length: frontmatterLength } = blankFrontmatter(source);
  const pass = {
    path,
    source,
    text,
    context,
    diagnostics: [],
    edits: []
  };
  const tree = parseMdx(pass);
  const links = tree ? contentLinks(tree) : [];
  const failed = (imports) => ({
    diagnostics: pass.diagnostics,
    output: null,
    inlineModule: null,
    imports,
    links
  });
  if (!tree) {
    return failed([]);
  }
  const scan = scanModule(pass, tree);
  checkInlineComponents(pass, scan);
  const usedBuiltins = walkContent(pass, tree, scan);
  if (hasErrors(pass.diagnostics)) {
    return failed(scan.imports);
  }
  const inlineModule = buildInlineModule(pass, scan);
  if (hasErrors(pass.diagnostics)) {
    return failed(scan.imports);
  }
  if (usedBuiltins.size > 0) {
    pass.edits.push({
      start: frontmatterLength,
      end: frontmatterLength,
      text: `${[...usedBuiltins].sort().map((name) => `import ${name} from ${JSON.stringify(`${BUILTINS_IMPORT_SOURCE}/${name}.astro`)};`).join(`
`)}

`
    });
  }
  const edited = applyEdits(text, pass.edits);
  return {
    diagnostics: pass.diagnostics,
    output: source.slice(0, frontmatterLength) + edited.slice(frontmatterLength),
    inlineModule,
    imports: scan.imports,
    links
  };
}

// ../../packages/sites-core/src/constants/request-paths.ts
var LLMS_LINKS = [
  { file: "llms.txt", rel: "llms-txt" },
  { file: "llms-full.txt", rel: "llms-full-txt" }
];

// ../../packages/sites-core/src/utils/request-paths.ts
function normalizeRequestPath(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\x00") || decoded.includes("\\")) {
    return null;
  }
  const segments = [];
  for (const segment of decoded.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      return null;
    }
    segments.push(segment);
  }
  const normalized = `/${segments.join("/")}`;
  return decoded.endsWith("/") && normalized !== "/" ? `${normalized}/` : normalized;
}
function resolveFile(files, path) {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const candidates = path.endsWith("/") ? [`${trimmed}/index.html`] : [path, `${path}/index.html`, `${path}.html`];
  if (path === "/") {
    candidates.unshift("/index.html");
  }
  for (const candidate of candidates) {
    const file = files.get(candidate);
    if (file) {
      return file;
    }
  }
  return null;
}
function resolveMarkdownFile(files, path) {
  if (!path.endsWith(".md")) {
    return null;
  }
  return files.get(path) ?? files.get(`${path.slice(0, -3)}/index.md`) ?? null;
}
function wellKnownLlmsTxtTarget(files, path) {
  const resource = LLMS_LINKS.find(({ file }) => path.endsWith(`/.well-known/${file}`));
  if (!resource) {
    return null;
  }
  const target = `${path.slice(0, -`/.well-known/${resource.file}`.length)}/${resource.file}`;
  return files.has(target) ? target : null;
}

// ../../packages/sites-core/src/utils/redirects.ts
var compiled = new WeakMap;
function siteRedirectRules(redirects) {
  return redirects.map((rule) => ({
    source: rule.source,
    destination: rule.destination,
    status: rule.permanent ? 308 : 307
  }));
}
function withoutTrailingSlash(path) {
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}
function headerSafeLocation(location) {
  return location.replace(/[^\u0021-\u007E]/gu, encodeURIComponent);
}
function sameHostLocation(location) {
  return location.replace(/^[/\\]{2,}/u, "/");
}
function matchRedirect(redirects, path, ...origins) {
  if (redirects.length === 0) {
    return null;
  }
  const rules = compiledRedirects(redirects);
  const bare = withoutTrailingSlash(path);
  const rule = findRule(rules, bare);
  if (!rule) {
    return null;
  }
  const match = { location: locationFor(rule, bare), status: rule.status };
  const trail = followRedirects(rules, bare, rule, origins);
  if (trail.ends || !trail.rules.includes(rule, 1)) {
    return match;
  }
  return [...new Set(trail.rules)].some((used) => isDestinationOf(used, bare, origins)) ? null : { ...match, loops: true };
}
function redirectLoops(redirects, ...origins) {
  const rules = compiledRedirects(redirects);
  const steps = new Map;
  return rules.ordered.flatMap((rule) => {
    const path = [
      ...rule.segments.map((segment) => segment ?? SITE_REDIRECT_SAMPLE_SEGMENT),
      ...rule.prefix ? [SITE_REDIRECT_SAMPLE_SEGMENT] : []
    ].join("/");
    const trail = followRedirects(rules, path, rule, origins, steps);
    const again = trail.rules.indexOf(rule, 1);
    return trail.ends || again === -1 ? [] : [{ index: rule.index, paths: trail.paths.slice(0, again + 1) }];
  });
}
function followRedirects(rules, path, first, origins, steps = new Map) {
  const trail = { rules: [], paths: [path], ends: false };
  const used = new Set;
  const seen = new Set;
  let current = path;
  let step = stepWith(first, path, origins);
  let repeats = 0;
  while (true) {
    trail.rules.push(step.rule);
    repeats += used.has(step.rule) ? 1 : 0;
    if (seen.has(current) || repeats === SITE_REDIRECT_MAX_HOPS) {
      return trail;
    }
    used.add(step.rule);
    seen.add(current);
    const { next } = step;
    if (next === null) {
      return { ...trail, ends: true };
    }
    let following = steps.get(next);
    if (!following) {
      const rule = findRule(rules, next);
      if (!rule) {
        return { ...trail, ends: true };
      }
      following = stepWith(rule, next, origins);
      steps.set(next, following);
    }
    trail.paths.push(next);
    current = next;
    step = following;
  }
}
function stepWith(rule, path, origins) {
  return { rule, next: pathOnSite(locationFor(rule, path), origins) };
}
function pathOnSite(location, origins) {
  const [base = SITE_REDIRECT_RELATIVE_ORIGIN, ...others] = origins;
  if (!URL.canParse(location, base)) {
    return null;
  }
  const url = new URL(location, base);
  const path = [base, ...others].some((origin) => url.origin === new URL(origin).origin) ? normalizeRequestPath(url.pathname) : null;
  return path === null ? null : withoutTrailingSlash(path);
}
function isDestinationOf(rule, path, origins) {
  const destination = pathOnSite(locationFor(rule, rule.segments.map(() => SITE_REDIRECT_ANY_VALUE).join("/")), origins);
  if (destination === null) {
    return false;
  }
  const expected = destination === "/" ? [""] : destination.split("/");
  const segments = path === "/" ? [""] : path.split("/");
  return (rule.carriesRest ? segments.length >= expected.length : segments.length === expected.length) && expected.every((part, index) => segmentFits(part, segments[index] ?? ""));
}
function segmentFits(expected, segment) {
  const literals = expected.split(SITE_REDIRECT_ANY_VALUE);
  const [start = ""] = literals;
  const end = literals.at(-1) ?? "";
  return literals.length === 1 ? segment === expected : segment.length > start.length + end.length && segment.startsWith(start) && segment.endsWith(end);
}
function compiledRedirects(redirects) {
  const cached = compiled.get(redirects);
  if (cached) {
    return cached;
  }
  const ordered = redirects.map(compileRedirect);
  const exact = new Map;
  const patterns = [];
  for (const rule of ordered) {
    if (rule.prefix || rule.segments.includes(null)) {
      patterns.push(rule);
      continue;
    }
    const source = rule.segments.join("/");
    if (!exact.has(source)) {
      exact.set(source, rule);
    }
  }
  const rules = { ordered, exact, patterns };
  compiled.set(redirects, rules);
  return rules;
}
function compileRedirect(rule, index) {
  const prefix = rule.source.endsWith("/*");
  const source = prefix ? rule.source.slice(0, -2) : withoutTrailingSlash(rule.source);
  const carriesRest = prefix && rule.destination.endsWith("/*");
  const placeholders = new Map;
  const segments = source.split("/").map((segment, index) => {
    if (!SITE_REDIRECT_PLACEHOLDER.test(segment)) {
      return segment;
    }
    const name = segment.slice(1);
    if (!placeholders.has(name)) {
      placeholders.set(name, index);
    }
    return null;
  });
  const destination = redirectDestinationParts(carriesRest ? rule.destination.slice(0, -2) : rule.destination).map((part, index) => index % 2 === 1 ? placeholders.get(part) ?? `:${part}` : part);
  return {
    index,
    segments,
    prefix,
    destination,
    carriesRest,
    status: rule.status
  };
}
function findRule(rules, bare) {
  const exact = rules.exact.get(bare);
  let path;
  for (const rule of rules.patterns) {
    if (exact && rule.index > exact.index) {
      break;
    }
    path ??= bare.split("/");
    if (matchesSource(rule, path)) {
      return rule;
    }
  }
  return exact;
}
function locationFor(rule, bare) {
  return headerSafeLocation(sameHostLocation(destinationFor(rule, bare.split("/"))));
}
function matchesSource(rule, path) {
  const { segments } = rule;
  if (rule.prefix ? path.length < segments.length : path.length !== segments.length) {
    return false;
  }
  return segments.every((segment, index) => segment === null ? path[index] !== "" : segment === path[index]);
}
function destinationFor(rule, path) {
  const location = rule.destination.map((part) => typeof part === "number" ? encodeURIComponent(path[part] ?? "") : part).join("");
  const rest = rule.carriesRest ? path.slice(rule.segments.length) : [];
  return rest.length > 0 ? `${location}/${rest.map(encodeURIComponent).join("/")}` : location;
}

// ../../packages/sites-core/src/utils/web-links.ts
function isWebLink(value) {
  const protocol = URL.parse(value)?.protocol;
  return protocol === "http:" || protocol === "https:";
}

// ../../packages/sites-compiler/src/utils/config-checks.ts
function unknownConfigKeyWarnings(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return [];
  }
  const known = Object.keys(siteConfigSchema.shape);
  return Object.keys(raw).filter((key) => !known.includes(key)).map((key) => {
    const suggestion = closestName(key, known);
    const hint = suggestion ? ` Did you mean "${suggestion}"?` : "";
    return {
      severity: "warning",
      file: SITE_CONFIG_FILENAME,
      code: "config_unknown_key",
      message: `Unknown setting "${key}" is ignored.${hint}`
    };
  });
}
function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function navbarPrimaryButtonWarnings(raw) {
  const navbar = record(record(raw).navbar);
  if (record(navbar.primary).type !== "button") {
    return [];
  }
  return [
    {
      severity: "warning",
      file: SITE_CONFIG_FILENAME,
      code: "navbar_primary_button",
      message: navbar.cta === undefined ? 'navbar.primary with type "button" is used as navbar.cta. Rename it to "cta" and drop "type"; navbar.primary is for platform buttons like github.' : 'navbar.primary with type "button" is ignored because navbar.cta is set. Remove it; navbar.primary is for platform buttons like github.'
    }
  ];
}
function iconSettings(value, path = []) {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => iconSettings(item, [...path, String(index)]));
  }
  return Object.entries(record(value)).flatMap(([key, child]) => key === "icon" && typeof child === "string" ? [{ name: child, setting: [...path, key].join(".") }] : iconSettings(child, [...path, key]));
}
function unknownIconWarnings(config, source) {
  const known = SITE_ICON_NAMES;
  const navbar = record(record(JSON.parse(source)).navbar);
  const aliased = record(navbar.primary).type === "button" && navbar.cta === undefined;
  const unknown = new Map;
  for (const icon of iconSettings({ ...config, variables: undefined })) {
    if (!known.includes(icon.name)) {
      const setting = aliased && icon.setting === "navbar.cta.icon" ? "navbar.primary.icon" : icon.setting;
      unknown.set(icon.name, [...unknown.get(icon.name) ?? [], setting]);
    }
  }
  return [...unknown].map(([name, settings]) => {
    const suggestion = closestName(name, known);
    const offset = source.search(new RegExp(`"icon"\\s*:\\s*"${name}"`));
    return {
      severity: "warning",
      file: SITE_CONFIG_FILENAME,
      ...offset === -1 ? {} : offsetToLineColumn(source, offset),
      code: "icon_unknown",
      message: `Icon "${name}" (${settings.join(", ")}) is not bundled with Notra and is skipped.${suggestion ? ` Did you mean "${suggestion}"?` : ""} See the icon list in the blog.json reference.`
    };
  });
}
function featuredSlugWarnings(config, entries) {
  const featured = config.blog?.featured;
  if (!Array.isArray(featured)) {
    return [];
  }
  const slugs = new Set(entries.filter((entry) => entry.area === "blog").map((entry) => entry.slug));
  return featured.filter((slug) => !slugs.has(slug)).map((slug) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "featured_unknown",
    message: `blog.featured: no post at blog/${slug}. It is skipped.`
  }));
}
function categoryWarnings(config, blogTags) {
  const categories = config.blog?.categories;
  if (!Array.isArray(categories)) {
    return [];
  }
  return categories.filter((name) => !blogTags.has(tagSlug(name))).map((name) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "category_unknown",
    message: `blog.categories: no post is tagged "${name}". It is skipped.`
  }));
}
function localizedAuthorWarnings(config) {
  return Object.entries(config.localized ?? {}).flatMap(([language, text]) => Object.keys(text.authors ?? {}).filter((id) => !(id in config.authors)).map((id) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "localized_author_unknown",
    message: `localized.${language}.authors.${id}: there's no "${id}" in authors. Translate authors listed there, or fix the id.`
  })));
}
function localizedTagWarnings(config, tags) {
  return Object.entries(config.localized ?? {}).flatMap(([language, text]) => Object.keys(text.tags ?? {}).filter((name) => !tags.has(tagSlug(name))).map((name) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "localized_tag_unknown",
    message: `localized.${language}.tags: no post is tagged "${name}". Use the tag as the original posts write it.`
  })));
}
function redirectPatternWarnings(config) {
  return config.redirects.flatMap((rule, index) => redirectPatternIssues(rule.source, rule.destination).filter((issue) => issue.severity === "warning").map((issue) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "redirect_placeholder",
    message: `redirects.${index}.${issue.path}: ${issue.message}`
  })));
}
function redirectLoopWarnings(config, publicOrigin) {
  const origins = publicOrigin ? [publicOrigin] : [];
  return redirectLoops(siteRedirectRules(config.redirects), ...origins).map(({ index, paths }) => ({
    severity: "warning",
    file: SITE_CONFIG_FILENAME,
    code: "redirect_loop",
    message: `redirects.${index}: "${config.redirects[index]?.source}" leads back to itself (${paths.slice(0, REDIRECT_LOOP_EXAMPLES).join(" → ")} → …). Pages that exist at these addresses stay online instead of redirecting. Change the source or destination so the new address doesn't match again, or remove the rule.`
  }));
}
function authorLinkSchemeWarnings(config) {
  return Object.entries(config.authors).flatMap(([id, author]) => ANY_SCHEME_AUTHOR_LINK_FIELDS.flatMap((field) => {
    const value = author[field];
    return value === undefined || isWebLink(value) ? [] : [
      {
        severity: "warning",
        file: SITE_CONFIG_FILENAME,
        code: "author_link_scheme",
        message: `authors.${id}.${field}: only http(s) links are shown, so this link is left off the site. Use an https:// URL.`
      }
    ];
  }));
}

// ../../packages/sites-compiler/src/utils/import-cycles.ts
function importCycleDiagnostics(paths, importsOf) {
  const diagnostics = [];
  const visiting = new Set;
  const done = new Set;
  const reportedCycles = new Set;
  const trail = [];
  const stack = [];
  for (const path of paths) {
    if (done.has(path)) {
      continue;
    }
    visiting.add(path);
    trail.push(path);
    stack.push({ path, imports: importsOf(path), index: 0 });
    while (stack.length > 0) {
      const frame = stack.at(-1);
      if (!frame) {
        break;
      }
      const next = frame.imports[frame.index++];
      if (next === undefined) {
        stack.pop();
        trail.pop();
        visiting.delete(frame.path);
        done.add(frame.path);
        continue;
      }
      if (done.has(next)) {
        continue;
      }
      if (visiting.has(next)) {
        const cycle = [...trail.slice(trail.indexOf(next)), next].join(" → ");
        if (!reportedCycles.has(cycle)) {
          reportedCycles.add(cycle);
          diagnostics.push({
            severity: "error",
            file: next,
            code: "import_cycle",
            message: `Import cycle: ${cycle}`
          });
        }
        continue;
      }
      visiting.add(next);
      trail.push(next);
      stack.push({ path: next, imports: importsOf(next), index: 0 });
    }
  }
  return diagnostics;
}

// ../../packages/sites-compiler/src/utils/markdown-analysis.ts
import { fromMarkdown as fromMarkdown2 } from "mdast-util-from-markdown";

// ../../packages/sites-compiler/src/utils/markdown-html.ts
import { visit as visit3 } from "unist-util-visit";
function blockedMarkdownHtml(path, source, tree) {
  const diagnostics = [];
  visit3(tree, "html", (node) => {
    for (const match of node.value.matchAll(HTML_OPENING_TAG)) {
      const tag = match[1]?.toLowerCase() ?? "";
      if (BLOCKED_HTML_ELEMENTS.has(tag)) {
        diagnostics.push({
          severity: "error",
          code: "blocked_element",
          file: path,
          message: `<${tag}> ${BLOCKED_ELEMENT_HINT}`,
          ...offsetToLineColumn(source, (node.position?.start.offset ?? 0) + (match.index ?? 0))
        });
      }
    }
  });
  return diagnostics;
}

// ../../packages/sites-compiler/src/utils/markdown-analysis.ts
function analyze(path, source) {
  const tree = fromMarkdown2(blankFrontmatter(source).text);
  return {
    source,
    diagnostics: blockedMarkdownHtml(path, source, tree),
    links: contentLinks(tree)
  };
}
var cache = new Map;
function markdownAnalysis(path, source, scope) {
  if (!scope || source.length + path.length + scope.length > MARKDOWN_CACHE_MAX_CHARS) {
    return analyze(path, source);
  }
  const key = JSON.stringify([scope, path]);
  const cached = cache.get(key);
  cache.delete(key);
  const result = cached?.source === source ? cached : analyze(path, source);
  if (result.links.length + result.diagnostics.length > MARKDOWN_CACHE_MAX_RESULTS) {
    return result;
  }
  cache.set(key, result);
  if (cache.size > MARKDOWN_CACHE_MAX_FILES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  return result;
}

// ../../packages/sites-compiler/src/utils/relative-images.ts
import { posix as posix2 } from "node:path";
function decoded(url) {
  try {
    return decodeURI(url);
  } catch {
    return url;
  }
}
function isEntryRelativeImage(link) {
  if (!link.inlineImage) {
    return false;
  }
  const url = decoded(link.url.trim());
  return url !== "" && !URL.canParse(url) && !url.startsWith("/");
}
function imageTarget(url) {
  const [raw = ""] = url.split(/[?#]/, 1);
  return { path: decoded(raw), suffix: url.slice(raw.length) };
}
function destination(rootPath, suffix) {
  return `${encodeURI(rootPath)}${suffix}`;
}
function relativeImageDiagnostic(entry, url, location, files) {
  const written = url.trim();
  const { path, suffix } = imageTarget(written);
  const rootPath = posix2.normalize(posix2.join("/", posix2.dirname(entry.slug), path));
  const write = destination(rootPath, suffix);
  const beside = posix2.normalize(posix2.join(posix2.dirname(entry.path), path));
  let fix;
  if (files.has(`public${rootPath}`)) {
    fix = `Write ${write}, the path of public${rootPath} from the site root.`;
  } else if (files.has(beside) && !beside.startsWith("..")) {
    fix = `Move ${beside} to public${rootPath} and write ${write}.`;
  } else {
    fix = `Put the image in public/ and write its path from the site root, like ${write} for public${rootPath}.`;
  }
  return {
    severity: "error",
    file: entry.path,
    ...location,
    code: "image_relative",
    message: `Image ${written} is relative to the post, and Notra only publishes images from public/. ${fix}`
  };
}
function sharedRelativeImageDiagnostic(file, url, location, files) {
  const written = url.trim();
  const { path, suffix } = imageTarget(written);
  const beside = posix2.normalize(posix2.join(posix2.dirname(file), path));
  if (files.has(beside)) {
    return null;
  }
  const rootPath = posix2.normalize(posix2.join("/", path));
  const fromRoot = `write its path from the site root, like ${destination(rootPath, suffix)} for public${rootPath}`;
  const fix = file.startsWith(`${SITE_SLOTS_DIR}/`) ? `Put the image in public/ and ${fromRoot}.` : `Add the image there, or put it in public/ and ${fromRoot}.`;
  return {
    severity: "error",
    file,
    ...location,
    code: "image_relative",
    message: `Image ${written} is relative to ${file}, and ${beside} doesn't exist. ${fix}`
  };
}

// ../../packages/sites-compiler/src/utils/imported-posts.ts
var originalKey = ({ area, slug }) => `${area}:${slug}`;
function pageProblem(path, entry, source, input) {
  if (!SITE_ENTRY_SLUG.test(entry.slug)) {
    return `the URL "${entry.slug}" comes from the file name and may only use lowercase letters, digits and dashes.`;
  }
  const [folder = ""] = entry.slug.split("/");
  if (input.languages.has(folder) || RESERVED_ENTRY_SLUGS.some(({ pattern, areas }) => pattern.test(entry.slug) && (!areas || areas.includes(entry.area)))) {
    return `Notra builds other pages at the URL "${entry.slug}".`;
  }
  const analysis = entry.format === "md" ? markdownAnalysis(path, source, input.markdownCacheScope) : input.analyses.get(path);
  const error = [
    ...entry.language ? [] : parseEntryFrontmatter(path, entry.area, source).diagnostics,
    ...analysis?.diagnostics ?? []
  ].find((diagnostic) => diagnostic.severity === "error");
  if (error) {
    return error.message;
  }
  const image = analysis?.links.find(isEntryRelativeImage);
  return image ? `its image ${image.url.trim()} is relative to the file, and pages only show images from public/.` : null;
}
function importedSnippets(input) {
  const snippets = new Set;
  const diagnostics = [];
  const originals = new Set;
  const imported = [];
  for (const path of input.sources.keys()) {
    const entry = parseSiteEntryFile(path);
    if (entry && input.importedPaths.has(path)) {
      imported.push([path, entry]);
    } else if (entry && !entry.language) {
      originals.add(originalKey(entry));
    }
  }
  imported.sort(([, a], [, b]) => Number(Boolean(a.language)) - Number(Boolean(b.language)));
  for (const [path, entry] of imported) {
    const source = input.sources.get(path) ?? null;
    if (source === null) {
      if (!entry.language) {
        originals.add(originalKey(entry));
      }
      continue;
    }
    const fields = readFrontmatterFields(source);
    const yamlError = frontmatterYamlError(path, source);
    const isPage = entry.language ? input.languages.has(entry.language) && originals.has(originalKey(entry)) && typeof fields?.title === "string" && fields.title.trim() !== "" : fields?.title !== undefined && fields.date !== undefined && !originals.has(originalKey(entry));
    const problem = yamlError?.message ?? (isPage ? pageProblem(path, entry, source, input) : null);
    if (isPage && !problem) {
      if (!entry.language) {
        originals.add(originalKey(entry));
      }
      continue;
    }
    snippets.add(path);
    if (problem) {
      diagnostics.push({
        severity: "warning",
        file: path,
        code: "post_imported",
        message: `This post isn't published. Another file imports it, so it's only used as a snippet there, because it can't be a page: ${problem} Fix that to publish it, or move it to snippets/ if it isn't a post.`
      });
    }
  }
  return { snippets, diagnostics };
}

// ../../packages/sites-compiler/src/utils/language-code.ts
function isLanguageCode(code) {
  try {
    return new Intl.DisplayNames(["en"], { type: "language", fallback: "none" }).of(code) !== undefined;
  } catch {
    return false;
  }
}

// ../../packages/sites-compiler/src/utils/link-pages.ts
var CONTENT_IMPORT = /\.mdx?$/i;
function chromePages(path, entryPages) {
  if (SITE_CHROME_FILES.includes(path)) {
    return CHROME_AREAS.map((area) => ({ area }));
  }
  const name = path.startsWith(`${SITE_SLOTS_DIR}/`) ? path.slice(SITE_SLOTS_DIR.length + 1).replace(/\.mdx$/, "") : "";
  const slot = Object.hasOwn(SLOT_PAGES, name) ? SLOT_PAGES[name] : undefined;
  if (slot === undefined) {
    return null;
  }
  if (slot === "every") {
    return CHROME_AREAS.map((area) => ({ area }));
  }
  if (slot.on === "authors") {
    return [{ area: slot.area, under: AUTHOR_PAGES_PATH }];
  }
  return slot.on === "index" ? [{ area: slot.area }] : [...entryPages.get(slot.area) ?? []];
}
function sharedFilePages(paths, entries, imports) {
  const entryPages = new Map;
  for (const page of entries.values()) {
    entryPages.set(page.area, [...entryPages.get(page.area) ?? [], page]);
  }
  const shared = new Map;
  const roots = [...entries].map(([path, page]) => [
    path,
    [page]
  ]);
  for (const path of paths) {
    const pages = chromePages(path, entryPages);
    if (pages) {
      shared.set(path, [...pages]);
      roots.push([path, pages]);
    }
  }
  for (const [root, pages] of roots) {
    const seen = new Set([root]);
    const pending = [...imports(root)];
    for (let path = pending.pop();path !== undefined; path = pending.pop()) {
      if (seen.has(path) || !CONTENT_IMPORT.test(path)) {
        continue;
      }
      seen.add(path);
      const known = shared.get(path) ?? [];
      known.push(...pages);
      shared.set(path, known);
      pending.push(...imports(path));
    }
  }
  return shared;
}

// ../../packages/sites-core/src/schemas/site-themes.ts
import { z as z5 } from "zod";
var cssColor = z5.string().trim().min(1).max(120).regex(new RegExp(`^(?:${SITE_HEX_COLOR.source.slice(1, -1)}|[a-zA-Z-]+\\([^;{}<>]*\\))$`), "Use a hex color like #0A0B0D or a CSS color function like oklch(0.2 0 0)");
var fontStack = z5.string().trim().min(1).max(300).regex(/^[^;{}<>]+$/, 'Use a CSS font stack like "Geist Mono", monospace');
var modeTokensSchema = z5.partialRecord(z5.enum(SITE_THEME_TOKEN_KEYS), cssColor).describe("Colors for one mode, keyed by the token names packages/ui and shadcn use.");
var siteThemeTokensSchema = z5.strictObject({
  light: modeTokensSchema.optional(),
  dark: modeTokensSchema.optional(),
  fonts: z5.strictObject({
    body: fontStack.optional(),
    heading: fontStack.optional(),
    code: fontStack.optional()
  }).optional().describe("Font stacks. Load font files with @font-face in the theme's CSS; fonts in blog.json still win."),
  headingWeight: z5.number().int().min(100).max(900).optional()
}).default({});
var siteThemeManifestSchema = z5.strictObject({
  $schema: z5.string().optional(),
  name: z5.string().regex(SITE_THEME_NAME, "Use lowercase letters, digits and dashes"),
  version: z5.string().regex(/^\d+\.\d+\.\d+$/, 'Use a version like "1.0.0"').default("1.0.0"),
  description: z5.string().trim().max(200).optional(),
  tokens: siteThemeTokensSchema
});

// ../../packages/sites-compiler/src/utils/site-themes.ts
function isBuiltinTheme(name) {
  return SITE_BUILTIN_THEME_IDS.includes(name);
}
function themeError(file, code, message) {
  return {
    theme: null,
    diagnostics: [{ severity: "error", file, code, message }]
  };
}
function siteThemeFolders(paths) {
  const folders = new Set;
  for (const path of paths) {
    if (SITE_THEME_MANIFEST_PATH.test(path)) {
      folders.add(path.slice(0, -SITE_THEME_MANIFEST.length - 1));
    }
  }
  return folders;
}
function resolveSiteTheme(json, files) {
  const name = typeof json === "object" && json !== null && !Array.isArray(json) ? json.theme : undefined;
  if (typeof name !== "string" || name === SITE_DEFAULT_THEME) {
    return { theme: null, diagnostics: [] };
  }
  if (isBuiltinTheme(name)) {
    const manifest = siteThemeManifestSchema.parse(SITE_BUILTIN_THEMES[name]);
    return {
      theme: { id: name, builtin: true, tokens: manifest.tokens, css: [] },
      diagnostics: []
    };
  }
  const folderName = SITE_THEME_PATH.exec(name)?.[1];
  if (!folderName) {
    const suggestion = closestName(name.replace(/^\.\//, ""), [
      ...SITE_BUILTIN_THEME_IDS
    ]);
    const hint = suggestion ? ` Did you mean "${suggestion}"?` : ` Use one of ${SITE_BUILTIN_THEME_IDS.map((id) => `"${id}"`).join(", ")}, or a theme folder like "./${SITE_THEMES_DIR}/acme".`;
    return themeError(SITE_CONFIG_FILENAME, "theme_unknown", `theme: "${name}" is not a theme.${hint}`);
  }
  const folder = `${SITE_THEMES_DIR}/${folderName}`;
  const manifestPath = `${folder}/${SITE_THEME_MANIFEST}`;
  const css = [...files.keys()].filter((path) => path.startsWith(`${folder}/`) && isSiteStylesheet(path)).sort();
  if (!files.has(manifestPath)) {
    return themeError(SITE_CONFIG_FILENAME, "theme_missing", `theme: "${name}" needs a ${manifestPath}. Add one, or remove "theme" to use the Notra theme.`);
  }
  const source = files.get(manifestPath);
  if (source === null || source === undefined) {
    return {
      theme: { id: folderName, builtin: false, tokens: {}, css },
      diagnostics: []
    };
  }
  let parsedJson;
  try {
    parsedJson = JSON.parse(withoutByteOrderMark(source));
  } catch (error) {
    return themeError(manifestPath, "theme_json", `${SITE_THEME_MANIFEST} is not valid JSON: ${errorMessage(error)}`);
  }
  const manifest = siteThemeManifestSchema.safeParse(parsedJson);
  if (!manifest.success) {
    return {
      theme: null,
      diagnostics: manifest.error.issues.map((issue) => ({
        severity: "error",
        file: manifestPath,
        code: "theme_invalid",
        message: `${issue.path.join(".") || SITE_THEME_MANIFEST}: ${issue.message}`
      }))
    };
  }
  return {
    theme: {
      id: folderName,
      builtin: false,
      tokens: manifest.data.tokens,
      css
    },
    diagnostics: []
  };
}

// ../../packages/sites-compiler/src/utils/tag-checks.ts
function spelling(tag) {
  return tag.normalize("NFKD").replace(COMBINING_MARKS, "").toLowerCase().trim().replace(/\s+/g, " ");
}
function quotedList(names) {
  const quoted = names.map((name) => `"${name}"`);
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1)}` : quoted[0] ?? "";
}
function tagSlugWarnings(uses) {
  const diagnostics = [];
  const bySlug = new Map;
  for (const use of uses) {
    const slug = tagSlug(use.tag);
    if (!slug) {
      if (use.tag.trim()) {
        diagnostics.push({
          severity: "warning",
          file: use.file,
          line: use.line,
          code: "tag_without_page",
          message: `Tag "${use.tag}" has no letters or digits, so it gets no tag page. Add a word to it, like "${use.tag.trim()} launch".`
        });
      }
      continue;
    }
    const key = `${use.area}:${slug}`;
    const spellings = bySlug.get(key) ?? new Map;
    const name = spelling(use.tag);
    if (!spellings.has(name)) {
      spellings.set(name, use);
    }
    bySlug.set(key, spellings);
  }
  for (const [key, spellings] of bySlug) {
    if (spellings.size < 2) {
      continue;
    }
    const slug = key.slice(key.indexOf(":") + 1);
    const tags = [...spellings.values()];
    const [, second] = tags;
    diagnostics.push({
      severity: "warning",
      file: second?.file ?? null,
      ...second ? { line: second.line } : {},
      code: "tag_page_shared",
      message: `Tags ${quotedList(tags.map((use) => use.tag.trim()))} share the tag page tags/${slug}, so their posts are listed together. Rename one of them if each should have its own page.`
    });
  }
  return diagnostics;
}

// ../../packages/sites-compiler/src/constants/variables.ts
var VARIABLE_OR_CODE_SPAN = /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|(?<!\\)(?<!=\s*)\{\{\s*([A-Za-z][A-Za-z0-9_-]*)\s*\}\}/g;
var CODE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
var CODE_FENCE_CLOSE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
var VARIABLE_REFERENCE = /\{\{\s*([A-Za-z][A-Za-z0-9_-]*)\s*\}\}/g;
var YAML_SAFE_VALUE = /^[^"'\n#:{}[\]&*!|>%@`\\]*$/;

// ../../packages/sites-compiler/src/utils/mdx-variable-ranges.ts
import { fromMarkdown as fromMarkdown3 } from "mdast-util-from-markdown";
import { mdxFromMarkdown as mdxFromMarkdown2 } from "mdast-util-mdx";
import { mdxjs as mdxjs2 } from "micromark-extension-mdxjs";
import { visit as visit4 } from "unist-util-visit";
function mdxVariableCodeRanges(source) {
  const masked = source.replace(VARIABLE_OR_CODE_SPAN, (match, codeSpan, name) => codeSpan !== undefined || name === undefined ? match : match.replace(/[^\r\n]/g, "x"));
  try {
    const tree = fromMarkdown3(masked, {
      extensions: [mdxjs2()],
      mdastExtensions: [mdxFromMarkdown2()]
    });
    const ranges = [];
    visit4(tree, (node) => {
      if (node.type === "mdxjsEsm") {
        const start = node.position?.start.offset;
        const end = node.position?.end.offset;
        if (start !== undefined && end !== undefined) {
          ranges.push({ start, end });
        }
      }
      ranges.push(...expressionPrograms(node).map(nodeRange));
    });
    return ranges;
  } catch {
    return [{ start: 0, end: source.length }];
  }
}

// ../../packages/sites-compiler/src/utils/variables.ts
function lookup(variables, name) {
  return Object.hasOwn(variables, name) ? variables[name] : undefined;
}
function mergeRanges(ranges) {
  const merged = [];
  for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
    const last = merged.at(-1);
    if (last && range.start <= last.end) {
      last.end = Math.max(last.end, range.end);
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }
  return merged;
}
function inRanges(ranges, offset) {
  let low = 0;
  let high = ranges.length - 1;
  while (low <= high) {
    const middle = low + high >>> 1;
    const range = ranges[middle];
    if (!range) {
      return false;
    }
    if (offset < range.start) {
      high = middle - 1;
    } else if (offset >= range.end) {
      low = middle + 1;
    } else {
      return true;
    }
  }
  return false;
}
function splitFencedCode(source, start) {
  const segments = [];
  let segmentStart = start;
  let fence = null;
  let lineStart = start;
  while (lineStart < source.length) {
    const newline = source.indexOf(`
`, lineStart);
    const lineEnd = newline === -1 ? source.length : newline + 1;
    const line = source.slice(lineStart, lineEnd).replace(/\r?\n$/, "");
    if (fence === null) {
      const open = CODE_FENCE_OPEN.exec(line)?.[1];
      if (open) {
        segments.push({ start: segmentStart, end: lineStart, code: false });
        segmentStart = lineStart;
        fence = open;
      }
    } else {
      const close = CODE_FENCE_CLOSE.exec(line)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length) {
        segments.push({ start: segmentStart, end: lineEnd, code: true });
        segmentStart = lineEnd;
        fence = null;
      }
    }
    lineStart = lineEnd;
  }
  segments.push({
    start: segmentStart,
    end: source.length,
    code: fence !== null
  });
  return segments.filter((segment) => segment.end > segment.start);
}
function substituteVariables(source, variables, isMdx = true) {
  const unknown = [];
  const bodyStart = FRONTMATTER_BLOCK.exec(source)?.[0].length ?? 0;
  const frontmatter = substituteFrontmatter(source.slice(0, bodyStart), variables);
  unknown.push(...frontmatter.unknown);
  const codeRanges = isMdx ? mergeRanges(mdxVariableCodeRanges(source.slice(bodyStart))) : [];
  const parts = [frontmatter.text];
  for (const segment of splitFencedCode(source, bodyStart)) {
    const text = source.slice(segment.start, segment.end);
    if (segment.code || !text.includes("{{")) {
      parts.push(text);
      continue;
    }
    parts.push(text.replace(VARIABLE_OR_CODE_SPAN, (match, codeSpan, name, offset) => {
      if (codeSpan !== undefined || name === undefined) {
        return match;
      }
      const bodyOffset = segment.start + offset - bodyStart;
      if (inRanges(codeRanges, bodyOffset)) {
        return match;
      }
      const value = lookup(variables, name);
      if (value !== undefined) {
        return value;
      }
      unknown.push({ name, offset: segment.start + offset });
      return match.replaceAll("{", "\\{").replaceAll("}", "\\}");
    }));
  }
  return { text: parts.join(""), unknown };
}
function substituteFrontmatter(block, variables) {
  const unknown = [];
  const text = block.replace(VARIABLE_REFERENCE, (match, name, offset) => {
    const value = lookup(variables, name);
    if (value !== undefined && YAML_SAFE_VALUE.test(value)) {
      return value;
    }
    unknown.push({ name, offset });
    return match;
  });
  return { text, unknown };
}
function substituteSettingText(text, variables) {
  const unknown = [];
  const result = text.replace(VARIABLE_REFERENCE, (match, name) => {
    const value = lookup(variables, name);
    if (value === undefined) {
      unknown.push(name);
      return match;
    }
    return value;
  });
  return { text: result, unknown };
}

// ../../packages/sites-compiler/src/validate.ts
function takesVariables(path) {
  return parseSiteEntryFile(path) !== null || SITE_CHROME_FILES.includes(path) || path.startsWith("snippets/") && MDX_FILE.test(path) || path.startsWith(`${SITE_SLOTS_DIR}/`) && MDX_FILE.test(path);
}
function validateSlotFile(path) {
  if (!path.startsWith(`${SITE_SLOTS_DIR}/`)) {
    return [];
  }
  const name = path.slice(SITE_SLOTS_DIR.length + 1);
  const slotName = name.replace(/\.mdx$/, "");
  if (name.endsWith(".mdx") && SITE_SLOT_NAMES.includes(slotName)) {
    return [];
  }
  return [
    {
      severity: "error",
      file: path,
      code: "slot_unknown",
      message: `Unknown slot "${name}". Files in ${SITE_SLOTS_DIR}/ must be one of: ${SITE_SLOT_NAMES.map((slot) => `${slot}.mdx`).join(", ")}`
    }
  ];
}
function substituteInstructions(instructions, fill, diagnostics) {
  if (instructions === undefined) {
    return;
  }
  const filled = typeof instructions === "string" ? fill(instructions, "markdown.instructions") ?? instructions : instructions.map((line, index) => fill(line, `markdown.instructions[${index}]`) ?? line);
  if (siteMarkdownSchema.safeParse({ instructions: filled }).success) {
    return filled;
  }
  diagnostics.push(configError("instructions_too_long", "markdown.instructions is over its length limit once variables are filled in. Shorten the text or the variables it uses."));
  return instructions;
}
function substituteSettingVariables(config) {
  const diagnostics = [];
  const fill = (text, setting) => {
    if (text === undefined || !text.includes("{{")) {
      return text;
    }
    const result = substituteSettingText(text, config.variables);
    for (const name of result.unknown) {
      diagnostics.push({
        severity: "warning",
        file: SITE_CONFIG_FILENAME,
        code: "variable_unknown",
        message: `${setting}: unknown variable {{ ${name} }}. Add "${name}" to variables. It is shown as written.`
      });
    }
    return result.text;
  };
  const instructions = substituteInstructions(config.markdown.instructions, fill, diagnostics);
  return {
    config: {
      ...config,
      description: fill(config.description, "description"),
      markdown: { ...config.markdown, instructions },
      banner: config.banner ? {
        ...config.banner,
        content: fill(config.banner.content, "banner.content") ?? config.banner.content
      } : undefined,
      blog: config.blog ? {
        ...config.blog,
        title: fill(config.blog.title, "blog.title"),
        description: fill(config.blog.description, "blog.description")
      } : undefined,
      changelog: config.changelog ? {
        ...config.changelog,
        title: fill(config.changelog.title, "changelog.title"),
        description: fill(config.changelog.description, "changelog.description")
      } : undefined,
      localized: config.localized ? Object.fromEntries(Object.entries(config.localized).map(([language, text]) => {
        const at = `localized.${language}`;
        return [
          language,
          {
            ...text,
            description: fill(text.description, `${at}.description`),
            blog: text.blog && {
              ...text.blog,
              title: fill(text.blog.title, `${at}.blog.title`),
              description: fill(text.blog.description, `${at}.blog.description`)
            },
            changelog: text.changelog && {
              ...text.changelog,
              title: fill(text.changelog.title, `${at}.changelog.title`),
              description: fill(text.changelog.description, `${at}.changelog.description`)
            },
            banner: text.banner && {
              content: fill(text.banner.content, `${at}.banner.content`)
            }
          }
        ];
      })) : undefined
    },
    diagnostics
  };
}
function configError(code, message) {
  return { severity: "error", file: SITE_CONFIG_FILENAME, code, message };
}
function parseSiteConfig(raw, files, publicOrigin) {
  if (raw === undefined || raw === null) {
    return {
      config: null,
      theme: null,
      diagnostics: [
        configError("config_missing", `Add a ${SITE_CONFIG_FILENAME} at the site root, e.g. { "name": "Acme" }`)
      ]
    };
  }
  let json;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    return {
      config: null,
      theme: null,
      diagnostics: [
        configError("config_json", `${SITE_CONFIG_FILENAME} is not valid JSON: ${errorMessage(error)}`)
      ]
    };
  }
  const diagnostics = [
    ...unknownConfigKeyWarnings(json),
    ...navbarPrimaryButtonWarnings(json)
  ];
  const themed = resolveSiteTheme(json, files);
  diagnostics.push(...themed.diagnostics);
  if (hasErrors(themed.diagnostics)) {
    return { config: null, theme: null, diagnostics };
  }
  const parsed = siteConfigSchema.safeParse(json);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      diagnostics.push(configError("config_invalid", `${issue.path.join(".") || "config"}: ${issue.message}`));
    }
    return { config: null, theme: null, diagnostics };
  }
  diagnostics.push(...unknownIconWarnings(parsed.data, raw));
  diagnostics.push(...redirectPatternWarnings(parsed.data));
  diagnostics.push(...redirectLoopWarnings(parsed.data, publicOrigin));
  diagnostics.push(...authorLinkSchemeWarnings(parsed.data));
  const settings = substituteSettingVariables(parsed.data);
  diagnostics.push(...settings.diagnostics);
  return {
    config: {
      ...settings.config,
      blog: settings.config.blog ?? siteBlogSchema.parse({}),
      changelog: settings.config.changelog ?? siteChangelogSchema.parse({})
    },
    theme: themed.theme,
    diagnostics
  };
}
function applyVariables(files, variables) {
  const sources = new Map(files);
  const diagnostics = [];
  for (const [path, content] of files) {
    if (content === null || !takesVariables(path) || !content.includes("{{")) {
      continue;
    }
    const substitution = substituteVariables(content, variables, MDX_FILE.test(path));
    sources.set(path, substitution.text);
    for (const unknown of substitution.unknown) {
      diagnostics.push({
        severity: "warning",
        file: path,
        ...offsetToLineColumn(content, unknown.offset),
        code: "variable_unknown",
        message: `Unknown variable {{ ${unknown.name} }}. Add "${unknown.name}" to variables in ${SITE_CONFIG_FILENAME}. It is shown as written.`
      });
    }
  }
  return { sources, diagnostics };
}
function validateCustomScript(path, source) {
  try {
    Parser2.parse(source, { ecmaVersion: "latest", sourceType: "script" });
    return [];
  } catch (error) {
    const syntax = acornSyntaxError(error);
    return [
      {
        severity: "error",
        file: path,
        ...offsetToLineColumn(source, syntax.offset),
        code: "script_syntax",
        message: `Syntax error: ${syntax.message}. Custom scripts are plain browser JavaScript, not modules.`
      }
    ];
  }
}
function skippedScriptWarnings(paths) {
  const warnings = paths.slice(0, SKIPPED_SCRIPT_MAX_WARNINGS).map((path) => ({
    severity: "warning",
    file: path,
    code: "script_skipped",
    message: `Not published: only script.js and scripts/ run on your site. Move it to scripts/ if it should run, or list it in ${SITE_IGNORE_FILENAME} to hide this warning.`
  }));
  const rest = paths.length - warnings.length;
  if (rest > 0) {
    warnings.push({
      severity: "warning",
      file: null,
      code: "script_skipped",
      message: `${rest} more .js file${rest === 1 ? " isn't" : "s aren't"} published, for the same reason.`
    });
  }
  return warnings;
}
function validateSite(input) {
  const ignoreContent = input.files.get(SITE_IGNORE_FILENAME);
  if (ignoreContent === null || ignoreContent !== undefined && new TextEncoder().encode(ignoreContent).length > SITE_IGNORE_MAX_BYTES) {
    return {
      ok: false,
      config: null,
      theme: null,
      entries: [],
      translations: [],
      links: [],
      outputs: new Map,
      diagnostics: [
        {
          severity: "error",
          file: SITE_IGNORE_FILENAME,
          code: "ignore_file_invalid",
          message: `${SITE_IGNORE_FILENAME} must be readable and at most ${SITE_IGNORE_MAX_BYTES / 1024} KB`
        }
      ]
    };
  }
  const files = filterSiteFiles(input.files);
  const skippedScripts = [...files.keys()].filter(isSkippedScriptPath).sort();
  for (const path of skippedScripts) {
    files.delete(path);
  }
  const outputs = new Map;
  for (const [path, content] of files) {
    if (content !== null && BYTE_ORDER_MARK_FILE.test(path) && !path.startsWith("public/") && !isCustomScriptPath(path)) {
      const text = withoutByteOrderMark(content);
      if (text !== content) {
        files.set(path, text);
        outputs.set(path, text);
      }
    }
  }
  const paths = new Set([...files.keys()].filter((path) => !isCustomScriptPath(path)));
  const usesDefaultConfig = !files.has(SITE_CONFIG_FILENAME) && input.defaultConfig !== undefined;
  const { config, theme, diagnostics } = parseSiteConfig(usesDefaultConfig ? JSON.stringify(input.defaultConfig) : files.get(SITE_CONFIG_FILENAME), files, input.publicOrigin);
  if (usesDefaultConfig && config) {
    outputs.set(SITE_CONFIG_FILENAME, JSON.stringify(config));
  }
  const { sources, diagnostics: variableDiagnostics } = config ? applyVariables(files, config.variables) : { sources: new Map(files), diagnostics: [] };
  diagnostics.push(...variableDiagnostics);
  diagnostics.push(...skippedScriptWarnings(skippedScripts));
  for (const path of files.keys()) {
    diagnostics.push(...validateSlotFile(path));
  }
  const componentExports = new Map;
  for (const [path, content] of files) {
    if (!SCRIPT_FILE.test(path) || content === null) {
      continue;
    }
    if (isCustomScriptPath(path)) {
      diagnostics.push(...validateCustomScript(path, content));
      continue;
    }
    const analysis = analyzeJsxSnippet(path, content);
    diagnostics.push(...analysis.diagnostics);
    componentExports.set(path, analysis.exportedNames);
    if (analysis.output !== null) {
      outputs.set(path, analysis.output);
    }
  }
  const mdxPaths = [...files.keys()].filter((path) => MDX_FILE.test(path));
  const analyses = new Map;
  const analyze = (path, isEntry) => {
    analyses.set(path, analyzeMdxFile(path, sources.get(path) ?? "", {
      files: paths,
      componentExports,
      isEntry
    }));
  };
  for (const path of mdxPaths) {
    analyze(path, parseSiteEntryFile(path) !== null);
  }
  const importedPaths = new Set([...analyses.values()].flatMap((analysis) => analysis.imports));
  const siteLanguage = (config?.language ?? "en").toLowerCase();
  const { snippets, diagnostics: importedPostWarnings } = importedSnippets({
    sources,
    importedPaths,
    analyses,
    languages: new Set((config?.translations ?? []).map((language) => language.toLowerCase()).filter((language) => language !== siteLanguage)),
    markdownCacheScope: input.markdownCacheScope
  });
  diagnostics.push(...importedPostWarnings);
  for (const path of mdxPaths) {
    if (snippets.has(path)) {
      analyze(path, false);
    }
  }
  diagnostics.push(...importCycleDiagnostics(mdxPaths, (path) => analyses.get(path)?.imports ?? []));
  for (const [path, analysis] of analyses) {
    diagnostics.push(...analysis.diagnostics);
    if (analysis.output !== null) {
      outputs.set(path, analysis.output);
    }
    if (analysis.inlineModule) {
      outputs.set(analysis.inlineModule.path, analysis.inlineModule.source);
    }
  }
  const entries = [];
  const translations = [];
  const pendingTranslations = [];
  const links = [];
  const entryPages = new Map;
  const seenSlugs = new Map;
  let unreadEntries = 0;
  const unreadOriginals = new Set;
  const blogTags = new Set;
  const entryTags = new Set;
  const tagUses = [];
  const translationLanguages = new Map((config?.translations ?? []).map((language) => [
    language.toLowerCase(),
    language
  ]));
  if (translationLanguages.has(siteLanguage)) {
    diagnostics.push({
      severity: "error",
      file: SITE_CONFIG_FILENAME,
      code: "translation_language_default",
      message: `"${translationLanguages.get(siteLanguage)}" is the site's own language. List only the other languages in "translations".`
    });
    translationLanguages.delete(siteLanguage);
  }
  if (config?.languageCookie && translationLanguages.size === 0) {
    diagnostics.push({
      severity: "warning",
      file: SITE_CONFIG_FILENAME,
      code: "language_cookie_unused",
      message: `languageCookie only sends readers to translations, and "translations" is empty, so it has no effect.`
    });
  }
  for (const language of Object.keys(config?.localized ?? {})) {
    if (!translationLanguages.has(language.toLowerCase())) {
      diagnostics.push({
        severity: "error",
        file: SITE_CONFIG_FILENAME,
        code: "localized_language_unknown",
        message: `localized.${language}: "${language}" isn't in "translations". Add it there, or remove its text.`
      });
    }
  }
  const bodyLinksOf = (path, format, content, substituted) => {
    if (format !== "md") {
      return analyses.get(path)?.links ?? [];
    }
    const analysis = markdownAnalysis(path, substituted, input.markdownCacheScope);
    for (const diagnostic of analysis.diagnostics) {
      diagnostics.push({ ...diagnostic });
    }
    if (substituted !== content) {
      outputs.set(path, substituted);
    }
    return analysis.links;
  };
  for (const [path, content] of files) {
    const candidate = parseSiteEntryFile(path);
    if (!candidate || snippets.has(path)) {
      continue;
    }
    if (content === null) {
      unreadEntries += 1;
      if (!candidate.language) {
        unreadOriginals.add(`${candidate.area}:${candidate.slug}`);
      }
      continue;
    }
    if (!SITE_ENTRY_SLUG.test(candidate.slug)) {
      diagnostics.push({
        severity: "error",
        file: path,
        code: "slug_invalid",
        message: `The URL "${candidate.slug}" comes from the file name. Use lowercase letters a to z without accents, digits and dashes.`
      });
      continue;
    }
    if (candidate.language) {
      const language = translationLanguages.get(candidate.language);
      if (config && !language && !isLanguageCode(candidate.language)) {
        diagnostics.push({
          severity: "error",
          file: path,
          code: "slug_invalid",
          message: `The URL "${candidate.slug}.${candidate.language}" comes from the file name. Use lowercase letters a to z without accents, digits and dashes.`
        });
        continue;
      }
      if (config && !language) {
        const listed = [...translationLanguages.values()];
        const suggestion = [...translationLanguages.keys()].find((segment) => editDistance(segment, candidate.language ?? "") === 1);
        diagnostics.push({
          severity: "error",
          file: path,
          code: "translation_language_unknown",
          message: listed.length === 0 ? `"${candidate.language}" in the file name marks a translation. Add "translations": ["${candidate.language}"] to blog.json to publish it at /${candidate.area}/${candidate.language}/${candidate.slug}, or rename the file without the dot.` : `"${candidate.language}" in the file name marks a translation, but blog.json's "translations" only lists ${listed.join(", ")}.${suggestion ? ` Did you mean ${path.replace(`.${candidate.language}.`, `.${suggestion}.`)}?` : ` Add "${candidate.language}" to "translations", or rename the file without the dot.`}`
        });
        continue;
      }
      pendingTranslations.push({
        path,
        content,
        language: language ?? candidate.language,
        entry: {
          area: candidate.area,
          slug: candidate.slug,
          path,
          format: candidate.format
        }
      });
      continue;
    }
    const key = `${candidate.area}:${candidate.slug}`;
    const existing = seenSlugs.get(key);
    if (existing) {
      diagnostics.push({
        severity: "error",
        file: path,
        code: "slug_duplicate",
        message: `Same URL as ${existing}`
      });
      continue;
    }
    seenSlugs.set(key, path);
    const reserved = RESERVED_ENTRY_SLUGS.find(({ pattern, areas }) => pattern.test(candidate.slug) && (!areas || areas.includes(candidate.area)));
    if (reserved) {
      diagnostics.push({
        severity: "error",
        file: path,
        code: "slug_reserved",
        message: `The URL "${candidate.slug}" comes from the file name, and Notra builds ${reserved.page} there, which would replace this post. Rename the file or move it to another folder.`
      });
    }
    const substituted = sources.get(path) ?? content;
    const frontmatter = parseEntryFrontmatter(path, candidate.area, substituted);
    diagnostics.push(...frontmatter.diagnostics);
    const tagsLine = frontmatterKeyLine(substituted, "tags");
    for (const tag of frontmatter.data?.tags ?? []) {
      tagUses.push({ area: candidate.area, tag, file: path, line: tagsLine });
      const slug = tagSlug(tag);
      if (slug) {
        entryTags.add(slug);
        if (candidate.area === "blog") {
          blogTags.add(slug);
        }
      }
    }
    const bodyLinks = bodyLinksOf(path, candidate.format, content, substituted);
    const page = {
      area: candidate.area,
      slug: candidate.slug,
      draft: frontmatter.data?.draft ?? true
    };
    entryPages.set(path, page);
    const linkOf = { file: path, pages: [page], shared: false };
    for (const link of bodyLinks) {
      const location = offsetToLineColumn(substituted, link.offset);
      if (isEntryRelativeImage(link)) {
        diagnostics.push(relativeImageDiagnostic({ path, slug: candidate.slug }, link.url, location, paths));
        continue;
      }
      links.push({ ...linkOf, url: link.url, kind: link.kind, ...location });
    }
    const image = frontmatter.data?.image;
    if (image) {
      links.push({
        ...linkOf,
        url: URL_SCHEME.test(image) || image.startsWith("/") ? image : `/${image}`,
        kind: "image",
        line: frontmatterKeyLine(substituted, "image")
      });
    }
    entries.push({
      area: candidate.area,
      slug: candidate.slug,
      path,
      format: candidate.format
    });
  }
  const originals = new Map(entries.map((entry) => [`${entry.area}:${entry.slug}`, entry]));
  for (const entry of entries) {
    const [first = ""] = entry.slug.split("/");
    const language = translationLanguages.get(first);
    if (language) {
      diagnostics.push({
        severity: "error",
        file: entry.path,
        code: "translation_path_conflict",
        message: `/${entry.area}/${first}/ is where the ${language} translations are published. Rename the "${first}" folder or file.`
      });
    }
  }
  const seenTranslations = new Map;
  for (const { path, content, entry, language } of pendingTranslations) {
    const segment = language.toLowerCase();
    const original = originals.get(`${entry.area}:${entry.slug}`);
    if (!original && unreadOriginals.has(`${entry.area}:${entry.slug}`)) {
      continue;
    }
    if (!original) {
      diagnostics.push({
        severity: "error",
        file: path,
        code: "translation_original_missing",
        message: `${path} translates ${entry.area}/${entry.slug}.${entry.format === "md" ? "md" : "mdx"}, which doesn't exist. Add the original in the site's language first.`
      });
      continue;
    }
    const key = `${entry.area}:${segment}:${entry.slug}`;
    const existing = seenTranslations.get(key);
    if (existing) {
      diagnostics.push({
        severity: "error",
        file: path,
        code: "slug_duplicate",
        message: `Same URL as ${existing}`
      });
      continue;
    }
    seenTranslations.set(key, path);
    const substituted = sources.get(path) ?? content;
    const yamlError = frontmatterYamlError(path, substituted);
    if (yamlError) {
      diagnostics.push(yamlError);
      continue;
    }
    const translatedKeys = TRANSLATED_FRONTMATTER_KEYS[entry.area];
    const fields = readFrontmatterFields(substituted);
    if (!(fields && typeof fields.title === "string" && fields.title.trim())) {
      diagnostics.push({
        severity: "error",
        file: path,
        line: 1,
        code: "translation_title_missing",
        message: `Translations need their own title. Start ${path} with ---, a line like title: "…" and ---.`
      });
      continue;
    }
    const originalFields = readFrontmatterFields(sources.get(original.path) ?? "") ?? {};
    for (const [key, value] of Object.entries(fields)) {
      if (!translatedKeys.includes(key) && JSON.stringify(value) !== JSON.stringify(originalFields[key])) {
        diagnostics.push({
          severity: "warning",
          file: path,
          line: frontmatterKeyLine(substituted, key),
          code: "translation_key_inherited",
          message: `"${key}" differs from ${original.path}, which every language shares, so this value is ignored. Change it in the original, or remove it here. Translations can set ${translatedKeys.join(", ")}.`
        });
      }
    }
    const translated = Object.fromEntries(Object.entries(fields).filter(([key]) => translatedKeys.includes(key)));
    const draft = originalFields.draft === true || fields.draft === true;
    const merged = withFrontmatterFields(outputs.get(path) ?? substituted, {
      ...originalFields,
      ...translated,
      ...draft ? { draft } : {}
    });
    const schema = entry.area === "blog" ? blogFrontmatterSchema : changelogFrontmatterSchema;
    const checked = schema.partial().safeParse(translated);
    for (const issue of checked.success ? [] : checked.error.issues) {
      diagnostics.push({
        severity: "error",
        file: path,
        line: frontmatterKeyLine(substituted, String(issue.path[0] ?? "")),
        code: "frontmatter_invalid",
        message: `Frontmatter ${issue.path.join(".") || "value"}: ${issue.message}`
      });
    }
    const bodyLinks = bodyLinksOf(path, entry.format, content, substituted);
    outputs.set(path, merged);
    const page = {
      area: entry.area,
      slug: `${segment}/${entry.slug}`,
      draft
    };
    entryPages.set(path, page);
    for (const link of bodyLinks) {
      const location = offsetToLineColumn(substituted, link.offset);
      if (isEntryRelativeImage(link)) {
        diagnostics.push(relativeImageDiagnostic({ path, slug: entry.slug }, link.url, location, paths));
        continue;
      }
      links.push({
        file: path,
        pages: [page],
        shared: false,
        url: link.url,
        kind: link.kind,
        ...location
      });
    }
    const image = typeof translated.image === "string" ? translated.image : "";
    if (image) {
      links.push({
        file: path,
        pages: [page],
        shared: false,
        url: URL_SCHEME.test(image) || image.startsWith("/") ? image : `/${image}`,
        kind: "image",
        line: frontmatterKeyLine(substituted, "image")
      });
    }
    translations.push({ ...entry, language, segment });
  }
  for (const [path, pages] of sharedFilePages(files.keys(), entryPages, (path) => analyses.get(path)?.imports ?? [])) {
    if (entryPages.get(path)?.draft === false) {
      continue;
    }
    const source = sources.get(path) ?? "";
    const fileLinks = analyses.get(path)?.links ?? (path.endsWith(".md") ? contentLinks(fromMarkdown4(blankFrontmatter(source).text)) : []);
    for (const link of fileLinks) {
      const location = offsetToLineColumn(source, link.offset);
      if (isEntryRelativeImage(link)) {
        const diagnostic = sharedRelativeImageDiagnostic(path, link.url, location, paths);
        if (diagnostic) {
          diagnostics.push(diagnostic);
          continue;
        }
      }
      links.push({
        file: path,
        pages,
        shared: true,
        url: link.url,
        kind: link.kind,
        ...location
      });
    }
  }
  if (config) {
    if (entries.length === 0 && unreadEntries === 0) {
      diagnostics.push({
        severity: "warning",
        file: null,
        code: "no_entries",
        message: "No posts yet. Add .md or .mdx files to blog/ or changelog/."
      });
    }
    diagnostics.push(...featuredSlugWarnings(config, entries));
    diagnostics.push(...categoryWarnings(config, blogTags));
    diagnostics.push(...tagSlugWarnings(tagUses));
    diagnostics.push(...localizedAuthorWarnings(config), ...unreadEntries === 0 ? localizedTagWarnings(config, entryTags) : []);
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  translations.sort((a, b) => a.path.localeCompare(b.path));
  return {
    diagnostics: collapseRepeatedWarnings(diagnostics),
    config,
    entries,
    translations,
    links,
    outputs,
    theme,
    ok: !hasErrors(diagnostics)
  };
}

// compiler/build.ts
import { spawn } from "node:child_process";
import { cp as cp3, mkdir as mkdir7, readFile as readFile8, rm as rm4, stat as stat3, writeFile as writeFile5 } from "node:fs/promises";
import { createRequire as createRequire2 } from "node:module";
import { dirname as dirname6, join as join12, relative as relative2, resolve as resolve2 } from "node:path";

// ../../packages/sites-compiler/src/links.ts
function isServed(files, mounts, path) {
  const area = resolveAreaForPath(mounts, path);
  if (path === "/robots.txt" || area && area.mount !== "/" && path === joinMountPath(area.mount, "robots.txt") || wellKnownLlmsTxtTarget(files, path)) {
    return true;
  }
  return path !== joinMountPath(area?.mount ?? "/", "404.md") && (resolveMarkdownFile(files, path) ?? resolveFile(files, path)) !== null;
}
function pagePath(mounts, page) {
  const mount = mounts[page.area];
  return mount === undefined ? null : joinMountPath(mount, page.slug ?? "");
}
function decodeFragment(fragment) {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
}
function linkTarget(url, page, origin) {
  const written = url.trim();
  if (!written || written.includes("{{")) {
    return null;
  }
  const absolute = written.startsWith("//") || URL_SCHEME.test(written);
  const rootPath = !absolute && written.startsWith("/");
  if (page === null && !absolute && !rootPath) {
    return null;
  }
  let resolved;
  try {
    resolved = new URL(written, new URL(page ?? "/", origin));
  } catch {
    return null;
  }
  if (absolute && !(resolved.host === origin.host && (resolved.protocol === "https:" || resolved.protocol === "http:"))) {
    return null;
  }
  const rawFragment = resolved.hash ? resolved.hash.slice(1).split(FRAGMENT_DIRECTIVE)[0] ?? "" : null;
  return {
    path: normalizeRequestPath(resolved.pathname),
    pathname: resolved.pathname,
    rootPath,
    rawFragment,
    fragment: rawFragment === null ? null : decodeFragment(rawFragment)
  };
}
function hint(name, candidates, prefix = "") {
  const suggestion = closestName(name, [...candidates].filter((candidate) => Math.abs(candidate.length - name.length) <= SUGGESTION_MAX_LENGTH_DIFFERENCE));
  return suggestion ? ` Did you mean ${prefix}${suggestion}?` : "";
}
function checksFragment(target) {
  return target.fragment !== null && Boolean(target.rawFragment) && target.fragment.toLowerCase() !== "top";
}
function untranslatedOriginal(context, path) {
  const area = resolveAreaForPath(context.mounts, path);
  if (!(area && context.translatedSections)) {
    return null;
  }
  const rest = area.mount === "/" ? path : path.slice(area.mount.length);
  const [segment = "", ...page] = rest.split("/").filter(Boolean);
  return page.length > 0 && context.translatedSections.has(`${area.area}:${segment}`) ? joinMountPath(area.mount, page.join("/")) : null;
}
function diagnose(links, context, site) {
  const origin = new URL(context.publicOrigin);
  const redirects = siteRedirectRules(context.redirects);
  const diagnostics = [];
  for (const link of links) {
    const [page] = link.pages;
    if (!(page && link.pages.some(site.isPublished))) {
      continue;
    }
    const target = linkTarget(link.url, link.shared ? null : pagePath(context.mounts, page), origin);
    if (!target) {
      continue;
    }
    const written = link.url.trim();
    const location = {
      severity: "warning",
      file: link.file,
      line: link.line,
      ...link.column === undefined ? {} : { column: link.column }
    };
    const code = link.kind === "link" ? "link_broken" : "image_missing";
    if (target.path === null) {
      if (resolveAreaForPath(context.mounts, target.pathname)) {
        diagnostics.push({
          ...location,
          code,
          message: `${link.kind === "link" ? "Broken link to" : "Missing image"} ${written}: Notra can't read this path and answers it with 400 Bad Request. Write % as %25 and leave out .. segments.`
        });
      }
      continue;
    }
    if (target.rootPath && context.publicFiles.has(target.path) || matchRedirect(redirects, target.path)) {
      continue;
    }
    const served = site.serves(target.path);
    if (served === null) {
      continue;
    }
    if (served) {
      if (link.kind !== "link" || !checksFragment(target)) {
        continue;
      }
      const ids = site.ids(target.path);
      if (ids && !ids.has(target.rawFragment) && !ids.has(target.fragment)) {
        const resolved = `${target.path}#${target.rawFragment}`;
        const shown = written === resolved || written.startsWith("#") ? written : `${written} (${resolved})`;
        diagnostics.push({
          ...location,
          code,
          message: `Broken link to ${shown}: ${target.path} has no heading or other element with id "${target.fragment}".${hint(target.fragment, ids, "#")}`
        });
      }
      continue;
    }
    const original = untranslatedOriginal(context, target.path);
    if (original && site.serves(original)) {
      continue;
    }
    const owner = resolveAreaForPath(context.mounts, target.path);
    if (!owner && !(link.kind === "image" && target.rootPath)) {
      continue;
    }
    const writtenPath = written.split("#")[0];
    const shown = writtenPath === target.path ? target.path : `${writtenPath} (${target.path})`;
    if (link.kind === "link") {
      diagnostics.push({
        ...location,
        code,
        message: `Broken link to ${shown}: no page, file or redirect has this path.${hint(target.path, site.pages)}`
      });
      continue;
    }
    const prefix = owner && owner.mount !== "/" && target.path.startsWith(`${owner.mount}/`) ? owner.mount : "";
    const publicPath = target.path.slice(prefix.length);
    diagnostics.push({
      ...location,
      code,
      message: `Missing image ${shown}: there is no public${publicPath} in the repository.${hint(publicPath, context.publicFiles, prefix)}`
    });
  }
  return diagnostics;
}
function brokenLinkDiagnostics(links, context) {
  const files = new Map([...context.files].map((file) => [file, file]));
  const ids = new Map;
  const pages = [...context.files].filter((file) => file.endsWith("/index.html")).map((file) => file.slice(0, -"/index.html".length) || "/");
  return diagnose(links, context, {
    isPublished: (page) => {
      const path = pagePath(context.mounts, page);
      if (path === null || page.under === undefined) {
        return path !== null && isServed(files, context.mounts, path);
      }
      const under = joinMountPath(path, page.under);
      return pages.some((built) => built.startsWith(`${under}/`));
    },
    serves: (path) => resolveAreaForPath(context.mounts, path) !== null && isServed(files, context.mounts, path),
    ids: (path) => {
      const file = resolveMarkdownFile(files, path) ? null : resolveFile(files, path);
      if (!file?.endsWith(".html")) {
        return null;
      }
      if (!ids.has(file)) {
        ids.set(file, context.ids?.(file) ?? null);
      }
      return ids.get(file) ?? null;
    },
    pages
  });
}
function sourceLinkDiagnostics(links, context) {
  const slugs = new Map;
  for (const entry of context.entries) {
    const area = slugs.get(entry.area) ?? new Set;
    slugs.set(entry.area, area.add(entry.slug));
  }
  const publicFiles = new Map([...context.publicFiles].map((file) => [file, file]));
  const mounted = listMountedAreas(context.mounts);
  return diagnose(links, context, {
    isPublished: (page) => context.mounts[page.area] !== undefined && page.draft !== true && page.under === undefined,
    serves: (path) => {
      const area = resolveAreaForPath(context.mounts, path);
      const rest = !area || area.mount === "/" ? path : path.slice(area.mount.length);
      const segments = rest.split("/").filter(Boolean);
      const [first = "", last = ""] = [segments[0], segments.at(-1)];
      const routeSegment = context.translatedSections?.has(`${area?.area}:${first}`) ? segments[1] ?? "" : first;
      if (BUILT_ROUTE_SEGMENTS.has(routeSegment)) {
        return null;
      }
      if (!area || segments.length === 0) {
        return area !== null;
      }
      if (resolveFile(publicFiles, rest) || slugs.get(area.area)?.has(segments.join("/"))) {
        return true;
      }
      return last.includes(".") && !MEDIA_FILE.test(last) ? null : false;
    },
    ids: () => null,
    pages: mounted.flatMap(({ area, mount }) => [
      mount,
      ...[...slugs.get(area) ?? []].map((slug) => joinMountPath(mount, slug))
    ])
  });
}

// ../../packages/sites-core/src/constants/content-api.ts
var SITE_CONTENT_DIR = "_notra/content";
var SITE_CONTENT_INDEX_FILE = `${SITE_CONTENT_DIR}/index.json`;
var SITE_CONTENT_ENTRIES_DIR = `${SITE_CONTENT_DIR}/entries`;
var SITE_CONTENT_KEY_HASH = /^[0-9a-f]{64}$/;
var SITE_CONTENT_KEYS_MAX = 10;
var SITE_CONTENT_SLUG_MAX_LENGTH = 512;

// ../../packages/sites-core/src/constants/newsletter.ts
var NEWSLETTER_LANGUAGES = [
  "en",
  "de",
  "es",
  "fr",
  "it",
  "nl",
  "pt"
];
var SITE_NEWSLETTER_FILE = "_notra/newsletter";
var SITE_NEWSLETTER_MAX_BODY_BYTES = 4 * 1024;
var NEWSLETTER_EMAIL_MAX_LENGTH = 254;
var NEWSLETTER_HONEYPOT_FIELD = "website";
var SITE_NEWSLETTER_MAX_ENTRIES = 200;
var SITE_NEWSLETTER_FIELD_MAX_LENGTH = 2000;

// ../../packages/sites-core/src/schemas/deployment.ts
import { z as z6 } from "zod";
var siteAreaSchema = z6.enum(SITE_AREAS);
var siteMountsSchema = z6.object({
  blog: z6.string().optional(),
  changelog: z6.string().optional()
}).refine((mounts) => Boolean(mounts.blog ?? mounts.changelog), {
  message: "At least one area needs a mount"
});
var siteBuildTargetSchema = z6.object({
  publicOrigin: z6.url(),
  mounts: siteMountsSchema,
  noindex: z6.boolean(),
  branding: z6.boolean().default(true),
  newsletter: z6.literal(true).optional(),
  defaultConfig: siteConfigSchema.optional(),
  assetOrigin: z6.url().optional(),
  headless: z6.boolean().optional()
});
var siteManifestFileSchema = z6.object({
  path: z6.string().startsWith("/"),
  size: z6.number().int().nonnegative(),
  sha256: z6.string().length(64),
  contentType: z6.string(),
  immutable: z6.boolean().optional()
});
var siteRedirectRuleSchema = z6.object({
  source: z6.string().startsWith("/"),
  destination: z6.string(),
  status: z6.union([
    z6.literal(301),
    z6.literal(302),
    z6.literal(307),
    z6.literal(308)
  ])
});
var siteContentSecurityPolicySchema = z6.string().min(1).max(SITE_CSP_MAX_LENGTH).regex(/^[\u0020-\u007E]+$/);
var siteNoindexMarkdownSchema = z6.array(z6.string().startsWith("/")).max(SITE_BUILD_LIMITS.maxOutputFiles);
var siteNewsletterEntrySchema = z6.object({
  area: siteAreaSchema,
  path: z6.string().startsWith("/").max(SITE_NEWSLETTER_FIELD_MAX_LENGTH),
  title: z6.string().min(1).max(500),
  date: z6.string().max(40),
  summary: z6.string().max(1000).optional(),
  image: z6.url().max(SITE_NEWSLETTER_FIELD_MAX_LENGTH).optional()
});
var siteNewsletterManifestSchema = z6.object({
  language: z6.string().max(35),
  entries: z6.array(siteNewsletterEntrySchema).max(SITE_NEWSLETTER_MAX_ENTRIES),
  earlier: z6.array(siteNewsletterEntrySchema.omit({ summary: true, image: true })).max(SITE_BUILD_LIMITS.maxOutputFiles).optional()
});
var siteEntryInventoryItemSchema = z6.object({
  area: siteAreaSchema,
  locale: z6.string().min(1).max(35),
  path: z6.string().startsWith("/").max(1000),
  sourcePath: z6.string().min(1).max(1000),
  translationOf: z6.string().startsWith("/").max(1000).optional(),
  title: z6.string(),
  date: z6.string().max(40),
  hidden: z6.boolean(),
  indexable: z6.boolean(),
  notraId: z6.string().max(200).optional()
});
var siteEntryInventorySchema = z6.array(siteEntryInventoryItemSchema).max(SITE_BUILD_LIMITS.maxSourceFiles);
var siteManifestSchema = z6.object({
  version: z6.literal(1),
  siteId: z6.string(),
  deploymentId: z6.string(),
  commitSha: z6.string(),
  toolchainVersion: z6.string(),
  target: siteBuildTargetSchema,
  configHash: z6.string(),
  createdAt: z6.string(),
  totalBytes: z6.number().int().nonnegative(),
  files: z6.array(siteManifestFileSchema),
  redirects: z6.array(siteRedirectRuleSchema),
  contentSecurityPolicy: siteContentSecurityPolicySchema.optional(),
  analyticsConsent: z6.boolean().optional(),
  indexNow: z6.literal(false).optional(),
  consentStorageKey: z6.literal(C15T_HOST_STORAGE_KEY).optional(),
  faviconHosts: z6.array(z6.string().regex(SITE_FAVICON_HOST)).max(SITE_FAVICON_MAX_HOSTS).optional(),
  faviconHost: z6.string().regex(SITE_FAVICON_HOST).optional(),
  languageCookie: z6.string().regex(SITE_COOKIE_NAME).optional(),
  noindexMarkdown: siteNoindexMarkdownSchema.optional(),
  newsletter: siteNewsletterManifestSchema.optional(),
  entries: siteEntryInventorySchema.optional()
});
var siteServingPointerSchema = z6.object({
  deploymentId: z6.string(),
  generation: z6.number().int().nonnegative(),
  buildGeneration: z6.number().int().nonnegative().optional(),
  previousDeploymentId: z6.string().nullable().optional(),
  activatedAt: z6.string()
});
var sitePreviewPasswordSchema = z6.object({
  algorithm: z6.literal(SITE_PREVIEW_PASSWORD_ALGORITHM),
  iterations: z6.number().int().positive(),
  salt: z6.string().min(1),
  hash: z6.string().min(1),
  version: z6.string().min(1),
  updatedAt: z6.string()
});
var sitePreviewPointerSchema = z6.object({
  deploymentId: z6.string(),
  visibility: z6.enum(SITE_PREVIEW_VISIBILITIES),
  sequence: z6.number().int().nonnegative(),
  activatedAt: z6.string(),
  expiresAt: z6.string().nullable(),
  access: z6.object({ password: sitePreviewPasswordSchema.nullable() }).optional(),
  post: z6.object({
    revision: z6.number().int().nonnegative(),
    pagePath: z6.string()
  }).optional()
});
var siteHeadlessStateSchema = z6.object({
  keyHashes: z6.array(z6.string().regex(SITE_CONTENT_KEY_HASH)).max(SITE_CONTENT_KEYS_MAX),
  hosted: z6.boolean(),
  frontendOrigin: z6.url().nullable().optional(),
  paymentRequired: z6.boolean().optional()
});
var siteServingStateSchema = z6.object({
  version: z6.literal(1),
  siteId: z6.string(),
  slug: z6.string(),
  status: z6.enum(SITE_STATUSES),
  suspension: z6.object({ category: z6.enum(SITE_SUSPENSION_CATEGORIES) }).nullable().default(null),
  production: siteServingPointerSchema.nullable(),
  productionRollback: z6.boolean().default(false),
  previews: z6.record(z6.string(), sitePreviewPointerSchema),
  removedPreviews: z6.record(z6.string(), z6.number().int().nonnegative()).default({}),
  previewPassword: sitePreviewPasswordSchema.nullable().default(null),
  trafficToken: z6.string().nullable().default(null),
  headless: siteHeadlessStateSchema.nullish(),
  revokedSessions: z6.record(z6.string(), z6.object({
    sessions: z6.number().int().nonnegative().optional(),
    shareLinks: z6.number().int().nonnegative().optional()
  })).default({}),
  updatedAt: z6.string()
});
var siteHostRecordSchema = z6.object({
  version: z6.literal(1),
  siteId: z6.string(),
  kind: z6.enum(["alias", "custom"])
});

// ../../packages/sites-core/src/schemas/build.ts
import { z as z7 } from "zod";
var siteDiagnosticSchema = z7.object({
  severity: z7.enum(["error", "warning"]),
  file: z7.string().nullable(),
  line: z7.number().int().positive().optional(),
  column: z7.number().int().positive().optional(),
  code: z7.string(),
  message: z7.string()
});
var siteBuildRequestSchema = z7.object({
  siteId: z7.string().min(1),
  deploymentId: z7.string().min(1),
  commitSha: z7.string().default(""),
  publicOrigin: z7.url(),
  assetOrigin: z7.url().optional(),
  headless: z7.boolean().default(false),
  mounts: siteMountsSchema,
  noindex: z7.boolean().default(false),
  includeDrafts: z7.boolean().default(false),
  analytics: z7.boolean().default(false),
  branding: z7.boolean().default(true),
  newsletter: z7.boolean().default(false),
  defaultConfig: siteConfigSchema.optional(),
  hostingDomain: z7.string().regex(/^[a-z0-9.-]+$/).optional(),
  websiteHost: z7.string().regex(SITE_FAVICON_HOST).optional()
});
var siteBuildRedirectSchema = z7.object({
  source: z7.string().startsWith("/").max(500),
  destination: z7.string().max(2000).regex(/^(?:\/(?!\/)|https?:\/\/)/),
  permanent: z7.boolean().default(true)
});
var siteBuildResultSchema = z7.object({
  ok: z7.boolean(),
  diagnostics: z7.array(siteDiagnosticSchema).max(1000),
  areas: z7.array(z7.object({
    area: siteAreaSchema,
    mount: z7.string(),
    durationMs: z7.number()
  })),
  fileCount: z7.number().int().nonnegative(),
  totalBytes: z7.number().int().nonnegative(),
  redirects: z7.array(siteBuildRedirectSchema).max(500),
  contentSecurityPolicy: siteContentSecurityPolicySchema.nullable().default(null),
  analyticsConsent: z7.boolean().optional(),
  indexNow: z7.boolean().optional(),
  consentStorageKey: z7.literal(C15T_HOST_STORAGE_KEY).optional(),
  faviconHosts: z7.array(z7.string().regex(SITE_FAVICON_HOST)).max(SITE_FAVICON_MAX_HOSTS).optional(),
  faviconHost: z7.string().regex(SITE_FAVICON_HOST).optional(),
  languageCookie: z7.string().regex(SITE_COOKIE_NAME).optional(),
  noindexMarkdown: siteNoindexMarkdownSchema.optional(),
  newsletter: siteNewsletterManifestSchema.optional(),
  entries: siteEntryInventorySchema.optional()
});

// ../../packages/sites-core/src/utils/data-attributes.ts
function dataAttributes(options) {
  const attributes = {};
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) {
      continue;
    }
    const name = key.replace(CAMEL_CASE_BOUNDARY, (letter) => `-${letter.toLowerCase()}`);
    attributes[`data-${name}`] = typeof value === "string" ? value : JSON.stringify(value);
  }
  return attributes;
}

// ../../packages/sites-core/src/utils/integrations.ts
function datafastScript({ allowedHostnames, ...options }) {
  return {
    src: DATAFAST_SCRIPT_URL,
    attributes: dataAttributes({
      ...options,
      allowedHostnames: allowedHostnames?.join(",")
    })
  };
}
function rybbitScript({
  siteId,
  scriptUrl,
  replay,
  ...options
}) {
  const src = new URL(scriptUrl ?? RYBBIT_SCRIPT_URL);
  src.searchParams.set("siteId", siteId);
  const replayOptions = Object.fromEntries(Object.entries(replay ?? {}).map(([key, value]) => [
    `replay${key[0]?.toUpperCase()}${key.slice(1)}`,
    value
  ]));
  return {
    src: src.href,
    attributes: dataAttributes({ ...options, ...replayOptions })
  };
}
function oneDollarStatsScript({
  scriptUrl,
  collectorUrl,
  hashRouting,
  props,
  ...options
}) {
  return {
    src: scriptUrl ?? ONEDOLLARSTATS_SCRIPT_URL,
    attributes: {
      ...dataAttributes({
        ...options,
        url: collectorUrl,
        props: props && Object.entries(props).map(([name, value]) => `${name}=${value}`).join(";")
      }),
      ...hashRouting ? { "data-hash-routing": "" } : {}
    }
  };
}
function simpleAnalyticsScript({
  scriptUrl,
  ...options
}) {
  return {
    src: scriptUrl ?? SIMPLE_ANALYTICS_SCRIPT_URL,
    attributes: dataAttributes(Object.fromEntries(Object.entries(options).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(",") : value
    ])))
  };
}
function inlineScriptLiteral(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll("\u2028", "\\u2028").replaceAll("\u2029", "\\u2029");
}
function integrationHeadScripts(integrations, hostingDomain) {
  const scripts = [];
  const onHostingDomain = hostingDomain && `("."+location.hostname).endsWith(${inlineScriptLiteral(`.${hostingDomain}`)})`;
  const {
    capless,
    databuddy,
    datafast,
    ga4,
    onedollarstats,
    plausible,
    posthog,
    rybbit,
    simpleAnalytics,
    umami
  } = integrations;
  if (capless) {
    scripts.push({
      kind: "external",
      src: CAPLESS_SCRIPT_URL,
      attributes: { async: true, "data-key": capless.key }
    });
  }
  if (databuddy) {
    const { scriptUrl, replay, ...options } = databuddy;
    scripts.push({
      kind: "external",
      src: scriptUrl ?? DATABUDDY_SCRIPT_URL,
      attributes: {
        async: true,
        crossorigin: "anonymous",
        ...dataAttributes(options)
      }
    });
    if (replay) {
      const { scriptUrl: replayScriptUrl, ...replayOptions } = replay === true ? {} : replay;
      scripts.push({
        kind: "external",
        src: replayScriptUrl ?? DATABUDDY_REPLAY_SCRIPT_URL,
        attributes: {
          async: true,
          crossorigin: "anonymous",
          ...dataAttributes({
            clientId: options.clientId,
            apiUrl: options.apiUrl,
            maskPatterns: options.maskPatterns,
            ...replayOptions
          })
        }
      });
    }
  }
  if (ga4) {
    scripts.push({
      kind: "external",
      src: `${GOOGLE_TAG_ORIGIN}/gtag/js?id=${encodeURIComponent(ga4.measurementId)}`,
      attributes: { async: true }
    }, {
      kind: "inline",
      code: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config",${inlineScriptLiteral(ga4.measurementId)}${onHostingDomain ? `,${onHostingDomain}?{cookie_domain:"none"}:{}` : ""});`
    });
  }
  if (onedollarstats) {
    const { src, attributes } = oneDollarStatsScript(onedollarstats);
    scripts.push({
      kind: "external",
      src,
      attributes: { ...attributes, defer: true }
    });
  }
  if (plausible) {
    scripts.push({
      kind: "external",
      src: plausible.server ? `https://${plausible.server}/js/script.js` : PLAUSIBLE_SCRIPT_URL,
      attributes: { "data-domain": plausible.domain, defer: true }
    });
  }
  if (posthog) {
    const options = {
      api_host: posthog.apiHost ?? POSTHOG_DEFAULT_API_HOST,
      disable_session_recording: posthog.sessionRecording === false
    };
    scripts.push({
      kind: "inline",
      code: `${POSTHOG_LOADER}posthog.init(${inlineScriptLiteral(posthog.apiKey)},${onHostingDomain ? `Object.assign(${inlineScriptLiteral(options)},${onHostingDomain}?{cross_subdomain_cookie:false}:{})` : inlineScriptLiteral(options)});`
    });
  }
  if (datafast) {
    const { src, attributes } = datafastScript(datafast);
    scripts.push({
      kind: "external",
      src,
      attributes: { ...attributes, defer: true }
    });
  }
  if (rybbit) {
    const { src, attributes } = rybbitScript(rybbit);
    scripts.push({
      kind: "external",
      src,
      attributes: { ...attributes, defer: true }
    });
  }
  if (simpleAnalytics) {
    const { src, attributes } = simpleAnalyticsScript(simpleAnalytics);
    scripts.push({
      kind: "external",
      src,
      attributes: { ...attributes, async: true }
    });
  }
  if (umami) {
    scripts.push({
      kind: "external",
      src: umami.scriptUrl ?? UMAMI_SCRIPT_URL,
      attributes: {
        "data-website-id": umami.websiteId,
        ...umami.hostUrl ? { "data-host-url": umami.hostUrl } : {},
        defer: true
      }
    });
  }
  return scripts;
}
function analyticsGatedByConsent(integrations) {
  return integrations.c15t !== undefined;
}
function integrationCspSources(integrations) {
  const scriptSrc = [];
  const connectSrc = [];
  const {
    c15t,
    capless,
    databuddy,
    datafast,
    ga4,
    onedollarstats,
    plausible,
    posthog,
    rybbit,
    simpleAnalytics,
    umami
  } = integrations;
  if (c15t) {
    connectSrc.push(new URL(c15t.backendURL).origin);
  }
  if (capless) {
    const origin = new URL(CAPLESS_SCRIPT_URL).origin;
    scriptSrc.push(origin);
    connectSrc.push(origin);
  }
  if (databuddy) {
    scriptSrc.push(new URL(databuddy.scriptUrl ?? DATABUDDY_SCRIPT_URL).origin);
    connectSrc.push(new URL(databuddy.apiUrl ?? DATABUDDY_API_URL).origin);
    if (databuddy.replay) {
      const replayScriptUrl = databuddy.replay === true ? undefined : databuddy.replay.scriptUrl;
      scriptSrc.push(new URL(replayScriptUrl ?? DATABUDDY_REPLAY_SCRIPT_URL).origin);
    }
  }
  if (ga4) {
    scriptSrc.push(GOOGLE_TAG_ORIGIN);
    connectSrc.push(...GOOGLE_ANALYTICS_CONNECT_ORIGINS);
  }
  if (onedollarstats) {
    scriptSrc.push(new URL(onedollarstats.scriptUrl ?? ONEDOLLARSTATS_SCRIPT_URL).origin);
    connectSrc.push(new URL(onedollarstats.collectorUrl ?? ONEDOLLARSTATS_COLLECTOR_URL).origin);
  }
  if (plausible) {
    const origin = plausible.server ? `https://${plausible.server}` : new URL(PLAUSIBLE_SCRIPT_URL).origin;
    scriptSrc.push(origin);
    connectSrc.push(origin);
  }
  if (posthog) {
    scriptSrc.push(POSTHOG_CSP_ORIGIN);
    connectSrc.push(POSTHOG_CSP_ORIGIN);
    if (posthog.apiHost) {
      const origin = new URL(posthog.apiHost).origin;
      scriptSrc.push(origin);
      connectSrc.push(origin);
    }
  }
  if (datafast) {
    scriptSrc.push(new URL(DATAFAST_SCRIPT_URL).origin);
    connectSrc.push(new URL(datafast.apiUrl ?? DATAFAST_API_URL).origin);
  }
  if (rybbit) {
    const origin = new URL(rybbit.scriptUrl ?? RYBBIT_SCRIPT_URL).origin;
    scriptSrc.push(origin);
    connectSrc.push(origin);
  }
  if (simpleAnalytics) {
    const defaultOrigin = new URL(SIMPLE_ANALYTICS_SCRIPT_URL).origin;
    const origin = new URL(simpleAnalytics.scriptUrl ?? defaultOrigin).origin;
    scriptSrc.push(origin);
    connectSrc.push(origin === defaultOrigin ? SIMPLE_ANALYTICS_QUEUE_ORIGIN : origin);
  }
  if (umami) {
    const scriptOrigin = new URL(umami.scriptUrl ?? UMAMI_SCRIPT_URL).origin;
    let connectOrigin = scriptOrigin;
    if (umami.hostUrl) {
      connectOrigin = new URL(umami.hostUrl).origin;
    } else if (scriptOrigin === new URL(UMAMI_SCRIPT_URL).origin) {
      connectOrigin = UMAMI_CONNECT_ORIGIN;
    }
    scriptSrc.push(scriptOrigin);
    connectSrc.push(connectOrigin);
  }
  return { scriptSrc, connectSrc };
}

// ../../packages/sites-core/src/utils/content-security-policy.ts
function sortedUnique(values) {
  return [...new Set(values)].sort();
}
function buildSiteContentSecurityPolicy(params) {
  if (!params.security.contentSecurityPolicy) {
    return null;
  }
  const integrations = integrationCspSources(params.integrations);
  const allowed = params.security.allowedOrigins;
  const scriptOrigins = [
    ...integrations.scriptSrc,
    ...allowed.filter((origin) => origin.startsWith("https://"))
  ];
  const scriptSrc = [
    "'self'",
    ...params.security.webAssembly ? ["'wasm-unsafe-eval'"] : [],
    ...sortedUnique(params.scriptHashes).map((hash) => `'sha256-${hash}'`),
    ...sortedUnique(scriptOrigins)
  ];
  const connectSrc = [
    "'self'",
    ...sortedUnique([...integrations.connectSrc, ...allowed])
  ];
  return [
    `script-src ${scriptSrc.join(" ")}`,
    `connect-src ${connectSrc.join(" ")}`,
    ...params.integrations.posthog && params.integrations.posthog.sessionRecording !== false || params.integrations.databuddy?.replay ? [
      `worker-src 'self' blob: data: ${sortedUnique(scriptOrigins).join(" ")}`
    ] : [],
    ...SITE_CSP_STATIC_DIRECTIVES
  ].join("; ");
}

// ../../packages/sites-core/src/utils/localized-config.ts
function localizedText(config, language) {
  const key = Object.keys(config.localized ?? {}).find((tag) => tag.toLowerCase() === language.toLowerCase());
  return key ? config.localized?.[key] : undefined;
}
function localizedTagNames(config, tags) {
  const names = new Map(Object.entries(localizedText(config, config.language ?? "")?.tags ?? {}).map(([tag, name]) => [tagSlug(tag), name]));
  return tags.map((tag) => names.get(tagSlug(tag)) ?? tag);
}
function localizedSection(section, text) {
  const { hero, ...rest } = text;
  return { ...section, ...rest, hero: { ...section.hero, ...hero } };
}
function localizeSiteConfig(config, language) {
  const text = localizedText(config, language);
  if (!text) {
    return { ...config, language };
  }
  const notFound = config.errors[404];
  return {
    ...config,
    language,
    description: text.description ?? config.description,
    blog: text.blog ? localizedSection(config.blog ?? siteBlogSchema.parse({}), text.blog) : config.blog,
    changelog: text.changelog ? localizedSection(config.changelog ?? siteChangelogSchema.parse({}), text.changelog) : config.changelog,
    navbar: { ...config.navbar, ...text.navbar },
    footer: { ...config.footer, ...text.footer },
    authors: Object.fromEntries(Object.entries(config.authors).map(([id, author]) => [
      id,
      { ...author, ...text.authors?.[id] }
    ])),
    banner: config.banner && {
      ...config.banner,
      content: text.banner?.content ?? config.banner.content
    },
    errors: { ...config.errors, 404: { ...notFound, ...text.errors?.["404"] } },
    thumbnails: { ...config.thumbnails, ...text.thumbnails }
  };
}

// src/constants/favicons.ts
var FAVICON_HOST = /^(?=.{1,253}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

// src/utils/favicons.ts
function faviconHost(url) {
  if (!URL.canParse(url)) {
    return null;
  }
  const { protocol, hostname } = new URL(url);
  return (protocol === "https:" || protocol === "http:") && FAVICON_HOST.test(hostname) ? hostname : null;
}
function footerFaviconHost(config) {
  const website = config.footer.socials.website;
  return website && faviconHost(website) || undefined;
}
function withoutWww(host) {
  return host.replace(/^www\./, "");
}
function fallbackFaviconHost(config, target) {
  if (config.favicon) {
    return;
  }
  const ownsRoot = Object.values(target.mounts).includes("/");
  const own = ownsRoot && URL.canParse(target.publicOrigin) ? withoutWww(new URL(target.publicOrigin).hostname) : null;
  const website = config.footer.socials.website;
  const logoHref = typeof config.logo === "object" ? config.logo.href : undefined;
  const candidates = [
    target.websiteHost && FAVICON_HOST.test(target.websiteHost) ? target.websiteHost : null,
    website ? faviconHost(website) : null,
    logoHref ? faviconHost(logoHref) : null
  ];
  return candidates.find((host) => host !== null && withoutWww(host) !== own) ?? undefined;
}

// src/constants/public-assets.ts
var URL_ATTRIBUTE = /\b(src|href|poster|content|data-src)=(["'])(\/[^"']*)\2/g;
var SRCSET_ATTRIBUTE = /\b(srcset)=(?:"([^"]*)"|'([^']*)')/gi;
var URL_START = /["'`(,=\s]/;

// src/utils/srcset.ts
var isSpace2 = (char) => char === " " || char === "\t" || char === `
` || char === "\f" || char === "\r";
function srcsetCandidates2(srcset) {
  const candidates = [];
  let position = 0;
  while (position < srcset.length) {
    while (isSpace2(srcset[position]) || srcset[position] === ",") {
      position += 1;
    }
    const start = position;
    while (position < srcset.length && !isSpace2(srcset[position])) {
      position += 1;
    }
    let end = position;
    if (srcset[end - 1] === ",") {
      while (end > start && srcset[end - 1] === ",") {
        end -= 1;
      }
    } else {
      let inParentheses = false;
      while (position < srcset.length) {
        const char = srcset[position];
        position += 1;
        if (char === "(" || char === ")") {
          inParentheses = char === "(";
        } else if (char === "," && !inParentheses) {
          break;
        }
      }
    }
    if (end > start) {
      candidates.push({ url: srcset.slice(start, end), start, end });
    }
  }
  return candidates;
}

// src/utils/public-assets.ts
function mountPublicUrl(url, mount, publicFiles) {
  if (url.startsWith("//")) {
    return url;
  }
  const match = /^([^?#]*)(.*)$/.exec(url);
  const path = match?.[1] ?? url;
  let decoded = path;
  try {
    decoded = decodeURI(path);
  } catch {
    decoded = path;
  }
  return publicFiles.has(decoded) ? `${mount}${path}${match?.[2] ?? ""}` : url;
}
function rewritePublicAssetUrls(html, mount, publicFiles) {
  if (mount === "/" || publicFiles.size === 0) {
    return html;
  }
  const rewrite = (url) => mountPublicUrl(url, mount, publicFiles);
  return html.replace(URL_ATTRIBUTE, (_whole, name, quote, url) => `${name}=${quote}${rewrite(url)}${quote}`).replace(SRCSET_ATTRIBUTE, (_whole, name, double, single) => {
    const quote = double === undefined ? "'" : '"';
    let value = double ?? single ?? "";
    for (const { url, start, end } of srcsetCandidates2(value).reverse()) {
      if (url.startsWith("/")) {
        value = value.slice(0, start) + rewrite(url) + value.slice(end);
      }
    }
    return `${name}=${quote}${value}${quote}`;
  });
}
function retargetPublicUrls(text, from, to, publicFiles) {
  if (from === to || from === "/" || publicFiles.size === 0) {
    return text;
  }
  const target = to === "/" ? "" : to;
  return text.replaceAll(from, (whole, offset) => {
    if (offset > 0 && !URL_START.test(text[offset - 1] ?? "")) {
      return whole;
    }
    const rest = /^\/[^"'()\s?#,`\\]+/.exec(text.slice(offset + from.length));
    if (!rest) {
      return whole;
    }
    let decoded = rest[0];
    try {
      decoded = decodeURI(rest[0]);
    } catch {
      decoded = rest[0];
    }
    return publicFiles.has(decoded) ? target : whole;
  });
}

// src/constants/site-strings/de.ts
var DE_STRINGS = {
  blog: "Blog",
  changelog: "Changelog",
  skipToContent: "Zum Inhalt springen",
  sections: "Bereiche",
  mainNavigation: "Hauptnavigation",
  menu: "Menü",
  language: "Sprache",
  theme: "Farbschema",
  themeLight: "Hell",
  themeDark: "Dunkel",
  themeSystem: "System",
  dismissAnnouncement: "Ankündigung schließen",
  privacySettings: "Datenschutzeinstellungen",
  reportAbuse: "Missbrauch melden",
  poweredBy: "Erstellt mit {name}",
  rssFeed: "RSS-Feed",
  tags: "Tags",
  categories: "Kategorien",
  allCategories: "Alle",
  searchPosts: "Beiträge durchsuchen",
  clearSearch: "Suche leeren",
  searchPlaceholder: "Suchen…",
  noPostsInCategory: "In dieser Kategorie gibt es noch keine Beiträge.",
  noPostsMatchSearch: "Keine Beiträge gefunden.",
  onlyFeaturedMatches: "Nur der Beitrag oben passt.",
  onlyFeaturedMatchesOther: "Nur die Beiträge oben passen.",
  postsFound: {
    one: "{count} Beitrag gefunden",
    other: "{count} Beiträge gefunden"
  },
  noPostsYet: "Noch keine Beiträge",
  followRss: "Per RSS folgen",
  firstPostSoon: "Der erste Beitrag von {site} ist in Arbeit. Über den Feed erfährst du, sobald er erscheint.",
  nothingShipped: "Noch keine Einträge",
  firstUpdateSoon: "Das erste Update von {site} ist in Arbeit. Über den Feed erfährst du, sobald es erscheint.",
  featured: "Empfohlen",
  draft: "Entwurf",
  published: "Veröffentlicht am {date}",
  updated: "Aktualisiert am {date}",
  lastEdited: "Zuletzt bearbeitet am {date}",
  minRead: "{minutes} Min. Lesezeit",
  onThisPage: "Auf dieser Seite",
  tocSections: { one: "{count} Abschnitt", other: "{count} Abschnitte" },
  listAnd: " und ",
  authorsAndMore: {
    one: "{first}, {second} und {count} weitere Person",
    other: "{first}, {second} und {count} weitere Personen"
  },
  writtenBy: "Geschrieben von",
  copyPage: "Seite kopieren",
  copyArticle: "Artikel kopieren",
  copied: "Kopiert",
  copiedAsMarkdown: "Seite als Markdown kopiert.",
  copyFailed: "Kopieren fehlgeschlagen. Versuche es erneut, oder öffne die Markdown-Version und kopiere sie von Hand.",
  copyCode: "Code kopieren",
  copyCodeFailed: "Kopieren fehlgeschlagen",
  pageActions: "Seitenaktionen",
  morePageActions: "Weitere Seitenaktionen",
  openIn: "Öffnen in",
  openInAssistant: "In {name} öffnen",
  viewAsMarkdown: "Als Markdown ansehen",
  assistantPrompt: "Lies den Artikel „{title}“ unter {url} und hilf mir bei meinen Fragen dazu.",
  backTo: "Zurück zu {section}",
  backToBlog: "Zurück zum Blog",
  morePosts: "Weitere Beiträge",
  relatedPosts: "Ähnliche Beiträge",
  previous: "Zurück",
  next: "Weiter",
  previousEntry: "Vorheriger Eintrag",
  nextEntry: "Nächster Eintrag",
  changelogEntries: "Changelog-Einträge",
  allTags: "Alle Tags",
  everyTag: "Alle Tags in {section}.",
  taggedWith: "{entries} mit dem Tag {tag}.",
  posts: { one: "{count} Beitrag", other: "{count} Beiträge" },
  updates: { one: "{count} Update", other: "{count} Updates" },
  postsBy: "Beiträge von {name}.",
  pageNotFound: "Seite nicht gefunden",
  pageMissing: "Diese Seite gibt es nicht",
  pageMissingHint: "Vielleicht wurde sie verschoben, oder der Link ist falsch.",
  calloutNote: "Hinweis",
  calloutInfo: "Info",
  calloutTip: "Tipp",
  calloutCheck: "Erledigt",
  calloutWarning: "Warnung",
  calloutDanger: "Gefahr",
  chartNumbers: "Zahlen anzeigen",
  chartSource: "Quelle: {source}"
};

// src/constants/site-strings/en.ts
var EN_STRINGS = {
  blog: "Blog",
  changelog: "Changelog",
  skipToContent: "Skip to content",
  sections: "Sections",
  mainNavigation: "Main",
  menu: "Menu",
  language: "Language",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  dismissAnnouncement: "Dismiss announcement",
  privacySettings: "Privacy settings",
  reportAbuse: "Report abuse",
  poweredBy: "Powered by {name}",
  rssFeed: "RSS feed",
  tags: "Tags",
  categories: "Categories",
  allCategories: "All",
  searchPosts: "Search posts",
  clearSearch: "Clear search",
  searchPlaceholder: "Search…",
  noPostsInCategory: "No posts in this category yet.",
  noPostsMatchSearch: "No posts match your search.",
  onlyFeaturedMatches: "Only the post above matches.",
  onlyFeaturedMatchesOther: "Only the posts above match.",
  postsFound: { one: "{count} post found", other: "{count} posts found" },
  noPostsYet: "No posts yet",
  followRss: "Follow via RSS",
  firstPostSoon: "The first post from {site} is on its way. Follow the feed to read it when it's out.",
  nothingShipped: "Nothing shipped yet",
  firstUpdateSoon: "The first update from {site} is on its way. Follow the feed to hear when it ships.",
  featured: "Featured",
  draft: "Draft",
  published: "Published {date}",
  updated: "Updated {date}",
  lastEdited: "Last edited {date}",
  minRead: "{minutes} min read",
  onThisPage: "On this page",
  tocSections: { one: "{count} section", other: "{count} sections" },
  listAnd: " and ",
  authorsAndMore: {
    one: "{first}, {second}, and {count} more",
    other: "{first}, {second}, and {count} more"
  },
  writtenBy: "Written by",
  copyPage: "Copy page",
  copyArticle: "Copy article",
  copied: "Copied",
  copiedAsMarkdown: "Page copied as Markdown.",
  copyFailed: "Unable to copy. Try again, or open the Markdown version and copy it manually.",
  copyCode: "Copy code",
  copyCodeFailed: "Couldn't copy",
  pageActions: "Page actions",
  morePageActions: "More page actions",
  openIn: "Open in",
  openInAssistant: "Open in {name}",
  viewAsMarkdown: "View as Markdown",
  assistantPrompt: 'Read the article "{title}" at {url} and help me with any questions I have about it.',
  backTo: "Back to {section}",
  backToBlog: "Back to blog",
  morePosts: "More posts",
  relatedPosts: "Related posts",
  previous: "Previous",
  next: "Next",
  previousEntry: "Previous entry",
  nextEntry: "Next entry",
  changelogEntries: "Changelog entries",
  allTags: "All tags",
  everyTag: "Every tag on {section}.",
  taggedWith: "{entries} tagged {tag}.",
  posts: { one: "{count} post", other: "{count} posts" },
  updates: { one: "{count} update", other: "{count} updates" },
  postsBy: "Posts by {name}.",
  pageNotFound: "Page not found",
  pageMissing: "This page doesn't exist",
  pageMissingHint: "It may have moved, or the link is wrong.",
  calloutNote: "Note",
  calloutInfo: "Info",
  calloutTip: "Tip",
  calloutCheck: "Done",
  calloutWarning: "Warning",
  calloutDanger: "Danger",
  chartNumbers: "Show the numbers",
  chartSource: "Source: {source}"
};

// src/constants/site-strings/es.ts
var ES_STRINGS = {
  blog: "Blog",
  changelog: "Novedades",
  skipToContent: "Saltar al contenido",
  sections: "Secciones",
  mainNavigation: "Navegación principal",
  menu: "Menú",
  language: "Idioma",
  theme: "Tema",
  themeLight: "Claro",
  themeDark: "Oscuro",
  themeSystem: "Sistema",
  dismissAnnouncement: "Cerrar anuncio",
  privacySettings: "Configuración de privacidad",
  reportAbuse: "Denunciar abuso",
  poweredBy: "Creado con {name}",
  rssFeed: "Feed RSS",
  tags: "Etiquetas",
  categories: "Categorías",
  allCategories: "Todas",
  searchPosts: "Buscar artículos",
  clearSearch: "Borrar búsqueda",
  searchPlaceholder: "Buscar…",
  noPostsInCategory: "Todavía no hay artículos en esta categoría.",
  noPostsMatchSearch: "Ningún artículo coincide con tu búsqueda.",
  onlyFeaturedMatches: "Solo coincide el artículo de arriba.",
  onlyFeaturedMatchesOther: "Solo coinciden los artículos de arriba.",
  postsFound: {
    one: "{count} artículo encontrado",
    other: "{count} artículos encontrados"
  },
  noPostsYet: "Todavía no hay artículos",
  followRss: "Seguir por RSS",
  firstPostSoon: "El primer artículo de {site} está en camino. Sigue el feed para leerlo en cuanto se publique.",
  nothingShipped: "Todavía no hay novedades",
  firstUpdateSoon: "La primera novedad de {site} está en camino. Sigue el feed para enterarte cuando salga.",
  featured: "Destacado",
  draft: "Borrador",
  published: "Publicado el {date}",
  updated: "Actualizado el {date}",
  lastEdited: "Última edición: {date}",
  minRead: "{minutes} min de lectura",
  onThisPage: "En esta página",
  tocSections: { one: "{count} sección", other: "{count} secciones" },
  listAnd: " y ",
  authorsAndMore: {
    one: "{first}, {second} y {count} más",
    other: "{first}, {second} y {count} más"
  },
  writtenBy: "Escrito por",
  copyPage: "Copiar página",
  copyArticle: "Copiar artículo",
  copied: "Copiado",
  copiedAsMarkdown: "Página copiada como Markdown.",
  copyFailed: "No se pudo copiar. Inténtalo de nuevo, o abre la versión en Markdown y cópiala a mano.",
  copyCode: "Copiar código",
  copyCodeFailed: "No se pudo copiar",
  pageActions: "Acciones de la página",
  morePageActions: "Más acciones",
  openIn: "Abrir en",
  openInAssistant: "Abrir en {name}",
  viewAsMarkdown: "Ver como Markdown",
  assistantPrompt: "Lee el artículo «{title}» en {url} y ayúdame con las preguntas que tenga sobre él.",
  backTo: "Volver a {section}",
  backToBlog: "Volver al blog",
  morePosts: "Más artículos",
  relatedPosts: "Artículos relacionados",
  previous: "Anterior",
  next: "Siguiente",
  previousEntry: "Entrada anterior",
  nextEntry: "Entrada siguiente",
  changelogEntries: "Entradas de novedades",
  allTags: "Todas las etiquetas",
  everyTag: "Todas las etiquetas de {section}.",
  taggedWith: "{entries} con la etiqueta {tag}.",
  posts: { one: "{count} artículo", other: "{count} artículos" },
  updates: { one: "{count} novedad", other: "{count} novedades" },
  postsBy: "Artículos de {name}.",
  pageNotFound: "Página no encontrada",
  pageMissing: "Esta página no existe",
  pageMissingHint: "Puede que se haya movido, o que el enlace sea incorrecto.",
  calloutNote: "Nota",
  calloutInfo: "Info",
  calloutTip: "Consejo",
  calloutCheck: "Hecho",
  calloutWarning: "Advertencia",
  calloutDanger: "Peligro",
  chartNumbers: "Mostrar los números",
  chartSource: "Fuente: {source}"
};

// src/constants/site-strings/fr.ts
var FR_STRINGS = {
  blog: "Blog",
  changelog: "Nouveautés",
  skipToContent: "Aller au contenu",
  sections: "Sections",
  mainNavigation: "Navigation principale",
  menu: "Menu",
  language: "Langue",
  theme: "Thème",
  themeLight: "Clair",
  themeDark: "Sombre",
  themeSystem: "Système",
  dismissAnnouncement: "Fermer l’annonce",
  privacySettings: "Paramètres de confidentialité",
  reportAbuse: "Signaler un abus",
  poweredBy: "Propulsé par {name}",
  rssFeed: "Flux RSS",
  tags: "Tags",
  categories: "Catégories",
  allCategories: "Toutes",
  searchPosts: "Rechercher des articles",
  clearSearch: "Effacer la recherche",
  searchPlaceholder: "Rechercher…",
  noPostsInCategory: "Aucun article dans cette catégorie pour l’instant.",
  noPostsMatchSearch: "Aucun article ne correspond à votre recherche.",
  onlyFeaturedMatches: "Seul l’article ci-dessus correspond.",
  onlyFeaturedMatchesOther: "Seuls les articles ci-dessus correspondent.",
  postsFound: {
    one: "{count} article trouvé",
    other: "{count} articles trouvés"
  },
  noPostsYet: "Aucun article pour l’instant",
  followRss: "Suivre via RSS",
  firstPostSoon: "Le premier article de {site} arrive bientôt. Suivez le flux pour le lire dès sa publication.",
  nothingShipped: "Aucune nouveauté pour l’instant",
  firstUpdateSoon: "La première nouveauté de {site} arrive bientôt. Suivez le flux pour la lire dès sa sortie.",
  featured: "À la une",
  draft: "Brouillon",
  published: "Publié le {date}",
  updated: "Mis à jour le {date}",
  lastEdited: "Dernière modification le {date}",
  minRead: "{minutes} min de lecture",
  onThisPage: "Sur cette page",
  tocSections: { one: "{count} section", other: "{count} sections" },
  listAnd: " et ",
  authorsAndMore: {
    one: "{first}, {second} et {count} autre",
    other: "{first}, {second} et {count} autres"
  },
  writtenBy: "Écrit par",
  copyPage: "Copier la page",
  copyArticle: "Copier l’article",
  copied: "Copié",
  copiedAsMarkdown: "Page copiée au format Markdown.",
  copyFailed: "Impossible de copier. Réessayez, ou ouvrez la version Markdown et copiez-la manuellement.",
  copyCode: "Copier le code",
  copyCodeFailed: "Impossible de copier",
  pageActions: "Actions de la page",
  morePageActions: "Autres actions",
  openIn: "Ouvrir dans",
  openInAssistant: "Ouvrir dans {name}",
  viewAsMarkdown: "Voir en Markdown",
  assistantPrompt: "Lis l’article « {title} » sur {url} et aide-moi à répondre à mes questions à son sujet.",
  backTo: "Retour à {section}",
  backToBlog: "Retour au blog",
  morePosts: "Plus d’articles",
  relatedPosts: "Articles similaires",
  previous: "Précédent",
  next: "Suivant",
  previousEntry: "Entrée précédente",
  nextEntry: "Entrée suivante",
  changelogEntries: "Entrées des nouveautés",
  allTags: "Tous les tags",
  everyTag: "Tous les tags de {section}.",
  taggedWith: "{entries} avec le tag {tag}.",
  posts: { one: "{count} article", other: "{count} articles" },
  updates: { one: "{count} mise à jour", other: "{count} mises à jour" },
  postsBy: "Articles de {name}.",
  pageNotFound: "Page introuvable",
  pageMissing: "Cette page n’existe pas",
  pageMissingHint: "Elle a peut-être été déplacée, ou le lien est erroné.",
  calloutNote: "Remarque",
  calloutInfo: "Info",
  calloutTip: "Astuce",
  calloutCheck: "Terminé",
  calloutWarning: "Attention",
  calloutDanger: "Danger",
  chartNumbers: "Afficher les chiffres",
  chartSource: "Source : {source}"
};

// src/constants/site-strings/it.ts
var IT_STRINGS = {
  blog: "Blog",
  changelog: "Novità",
  skipToContent: "Vai al contenuto",
  sections: "Sezioni",
  mainNavigation: "Navigazione principale",
  menu: "Menu",
  language: "Lingua",
  theme: "Tema",
  themeLight: "Chiaro",
  themeDark: "Scuro",
  themeSystem: "Sistema",
  dismissAnnouncement: "Chiudi l’annuncio",
  privacySettings: "Impostazioni privacy",
  reportAbuse: "Segnala un abuso",
  poweredBy: "Realizzato con {name}",
  rssFeed: "Feed RSS",
  tags: "Tag",
  categories: "Categorie",
  allCategories: "Tutti",
  searchPosts: "Cerca articoli",
  clearSearch: "Cancella ricerca",
  searchPlaceholder: "Cerca…",
  noPostsInCategory: "Non ci sono ancora articoli in questa categoria.",
  noPostsMatchSearch: "Nessun articolo corrisponde alla ricerca.",
  onlyFeaturedMatches: "Corrisponde solo l’articolo qui sopra.",
  onlyFeaturedMatchesOther: "Corrispondono solo gli articoli qui sopra.",
  postsFound: {
    one: "{count} articolo trovato",
    other: "{count} articoli trovati"
  },
  noPostsYet: "Ancora nessun articolo",
  followRss: "Segui via RSS",
  firstPostSoon: "Il primo articolo di {site} è in arrivo. Segui il feed per leggerlo appena esce.",
  nothingShipped: "Ancora nessuna novità",
  firstUpdateSoon: "La prima novità di {site} è in arrivo. Segui il feed per saperlo appena esce.",
  featured: "In evidenza",
  draft: "Bozza",
  published: "Pubblicato il {date}",
  updated: "Aggiornato il {date}",
  lastEdited: "Ultima modifica: {date}",
  minRead: "{minutes} min di lettura",
  onThisPage: "In questa pagina",
  tocSections: { one: "{count} sezione", other: "{count} sezioni" },
  listAnd: " e ",
  authorsAndMore: {
    one: "{first}, {second} e un'altra persona",
    other: "{first}, {second} e altre {count} persone"
  },
  writtenBy: "Scritto da",
  copyPage: "Copia la pagina",
  copyArticle: "Copia l’articolo",
  copied: "Copiato",
  copiedAsMarkdown: "Pagina copiata come Markdown.",
  copyFailed: "Impossibile copiare. Riprova, oppure apri la versione Markdown e copiala a mano.",
  copyCode: "Copia il codice",
  copyCodeFailed: "Impossibile copiare",
  pageActions: "Azioni della pagina",
  morePageActions: "Altre azioni",
  openIn: "Apri in",
  openInAssistant: "Apri in {name}",
  viewAsMarkdown: "Visualizza come Markdown",
  assistantPrompt: "Leggi l’articolo «{title}» su {url} e aiutami con le domande che ho in merito.",
  backTo: "Torna a {section}",
  backToBlog: "Torna al blog",
  morePosts: "Altri articoli",
  relatedPosts: "Articoli correlati",
  previous: "Precedente",
  next: "Successivo",
  previousEntry: "Voce precedente",
  nextEntry: "Voce successiva",
  changelogEntries: "Voci delle novità",
  allTags: "Tutti i tag",
  everyTag: "Tutti i tag di {section}.",
  taggedWith: "{entries} con il tag {tag}.",
  posts: { one: "{count} articolo", other: "{count} articoli" },
  updates: { one: "{count} aggiornamento", other: "{count} aggiornamenti" },
  postsBy: "Articoli di {name}.",
  pageNotFound: "Pagina non trovata",
  pageMissing: "Questa pagina non esiste",
  pageMissingHint: "Potrebbe essere stata spostata, oppure il link è errato.",
  calloutNote: "Nota",
  calloutInfo: "Info",
  calloutTip: "Suggerimento",
  calloutCheck: "Fatto",
  calloutWarning: "Attenzione",
  calloutDanger: "Pericolo",
  chartNumbers: "Mostra i numeri",
  chartSource: "Fonte: {source}"
};

// src/constants/site-strings/nl.ts
var NL_STRINGS = {
  blog: "Blog",
  changelog: "Changelog",
  skipToContent: "Naar inhoud springen",
  sections: "Secties",
  mainNavigation: "Hoofdnavigatie",
  menu: "Menu",
  language: "Taal",
  theme: "Thema",
  themeLight: "Licht",
  themeDark: "Donker",
  themeSystem: "Systeem",
  dismissAnnouncement: "Aankondiging sluiten",
  privacySettings: "Privacyinstellingen",
  reportAbuse: "Misbruik melden",
  poweredBy: "Gemaakt met {name}",
  rssFeed: "RSS-feed",
  tags: "Tags",
  categories: "Categorieën",
  allCategories: "Alle",
  searchPosts: "Berichten zoeken",
  clearSearch: "Zoekopdracht wissen",
  searchPlaceholder: "Zoeken…",
  noPostsInCategory: "Nog geen berichten in deze categorie.",
  noPostsMatchSearch: "Geen berichten gevonden voor je zoekopdracht.",
  onlyFeaturedMatches: "Alleen het bericht hierboven past.",
  onlyFeaturedMatchesOther: "Alleen de berichten hierboven passen.",
  postsFound: {
    one: "{count} bericht gevonden",
    other: "{count} berichten gevonden"
  },
  noPostsYet: "Nog geen berichten",
  followRss: "Volgen via RSS",
  firstPostSoon: "Het eerste bericht van {site} komt eraan. Volg de feed om het te lezen zodra het verschijnt.",
  nothingShipped: "Nog geen updates",
  firstUpdateSoon: "De eerste update van {site} komt eraan. Volg de feed om te zien wanneer die verschijnt.",
  featured: "Uitgelicht",
  draft: "Concept",
  published: "Gepubliceerd op {date}",
  updated: "Bijgewerkt op {date}",
  lastEdited: "Laatst bewerkt op {date}",
  minRead: "{minutes} min leestijd",
  onThisPage: "Op deze pagina",
  tocSections: { one: "{count} sectie", other: "{count} secties" },
  listAnd: " en ",
  authorsAndMore: {
    one: "{first}, {second} en {count} ander",
    other: "{first}, {second} en {count} anderen"
  },
  writtenBy: "Geschreven door",
  copyPage: "Pagina kopiëren",
  copyArticle: "Artikel kopiëren",
  copied: "Gekopieerd",
  copiedAsMarkdown: "Pagina gekopieerd als Markdown.",
  copyFailed: "Kopiëren is mislukt. Probeer het opnieuw, of open de Markdown-versie en kopieer die handmatig.",
  copyCode: "Code kopiëren",
  copyCodeFailed: "Kopiëren mislukt",
  pageActions: "Pagina-acties",
  morePageActions: "Meer pagina-acties",
  openIn: "Openen in",
  openInAssistant: "Openen in {name}",
  viewAsMarkdown: "Bekijken als Markdown",
  assistantPrompt: "Lees het artikel ‘{title}’ op {url} en help me met mijn vragen erover.",
  backTo: "Terug naar {section}",
  backToBlog: "Terug naar de blog",
  morePosts: "Meer berichten",
  relatedPosts: "Gerelateerde berichten",
  previous: "Vorige",
  next: "Volgende",
  previousEntry: "Vorige update",
  nextEntry: "Volgende update",
  changelogEntries: "Changelog-items",
  allTags: "Alle tags",
  everyTag: "Alle tags op {section}.",
  taggedWith: "{entries} met de tag {tag}.",
  posts: { one: "{count} bericht", other: "{count} berichten" },
  updates: { one: "{count} update", other: "{count} updates" },
  postsBy: "Berichten van {name}.",
  pageNotFound: "Pagina niet gevonden",
  pageMissing: "Deze pagina bestaat niet",
  pageMissingHint: "Misschien is ze verplaatst, of klopt de link niet.",
  calloutNote: "Opmerking",
  calloutInfo: "Info",
  calloutTip: "Tip",
  calloutCheck: "Klaar",
  calloutWarning: "Waarschuwing",
  calloutDanger: "Gevaar",
  chartNumbers: "Toon de cijfers",
  chartSource: "Bron: {source}"
};

// src/constants/site-strings/pt.ts
var PT_STRINGS = {
  blog: "Blog",
  changelog: "Novidades",
  skipToContent: "Pular para o conteúdo",
  sections: "Seções",
  mainNavigation: "Navegação principal",
  menu: "Menu",
  language: "Idioma",
  theme: "Tema",
  themeLight: "Claro",
  themeDark: "Escuro",
  themeSystem: "Sistema",
  dismissAnnouncement: "Fechar aviso",
  privacySettings: "Configurações de privacidade",
  reportAbuse: "Denunciar abuso",
  poweredBy: "Feito com {name}",
  rssFeed: "Feed RSS",
  tags: "Tags",
  categories: "Categorias",
  allCategories: "Todas",
  searchPosts: "Pesquisar artigos",
  clearSearch: "Limpar pesquisa",
  searchPlaceholder: "Pesquisar…",
  noPostsInCategory: "Ainda não há artigos nesta categoria.",
  noPostsMatchSearch: "Nenhum artigo corresponde à sua pesquisa.",
  onlyFeaturedMatches: "Só o artigo acima corresponde.",
  onlyFeaturedMatchesOther: "Só os artigos acima correspondem.",
  postsFound: {
    one: "{count} artigo encontrado",
    other: "{count} artigos encontrados"
  },
  noPostsYet: "Ainda não há artigos",
  followRss: "Seguir via RSS",
  firstPostSoon: "O primeiro artigo de {site} está a caminho. Acompanhe o feed para lê-lo assim que sair.",
  nothingShipped: "Ainda não há novidades",
  firstUpdateSoon: "A primeira novidade de {site} está a caminho. Acompanhe o feed para saber quando sair.",
  featured: "Destaque",
  draft: "Rascunho",
  published: "Publicado em {date}",
  updated: "Atualizado em {date}",
  lastEdited: "Última edição em {date}",
  minRead: "{minutes} min de leitura",
  onThisPage: "Nesta página",
  tocSections: { one: "{count} seção", other: "{count} seções" },
  listAnd: " e ",
  authorsAndMore: {
    one: "{first}, {second} e mais {count}",
    other: "{first}, {second} e mais {count}"
  },
  writtenBy: "Escrito por",
  copyPage: "Copiar página",
  copyArticle: "Copiar artigo",
  copied: "Copiado",
  copiedAsMarkdown: "Página copiada como Markdown.",
  copyFailed: "Não foi possível copiar. Tente novamente, ou abra a versão em Markdown e copie manualmente.",
  copyCode: "Copiar código",
  copyCodeFailed: "Não foi possível copiar",
  pageActions: "Ações da página",
  morePageActions: "Mais ações",
  openIn: "Abrir em",
  openInAssistant: "Abrir em {name}",
  viewAsMarkdown: "Ver como Markdown",
  assistantPrompt: "Leia o artigo “{title}” em {url} e me ajude com as minhas dúvidas sobre ele.",
  backTo: "Voltar para {section}",
  backToBlog: "Voltar ao blog",
  morePosts: "Mais artigos",
  relatedPosts: "Artigos relacionados",
  previous: "Anterior",
  next: "Próximo",
  previousEntry: "Entrada anterior",
  nextEntry: "Próxima entrada",
  changelogEntries: "Entradas de novidades",
  allTags: "Todas as tags",
  everyTag: "Todas as tags de {section}.",
  taggedWith: "{entries} com a tag {tag}.",
  posts: { one: "{count} artigo", other: "{count} artigos" },
  updates: { one: "{count} atualização", other: "{count} atualizações" },
  postsBy: "Artigos de {name}.",
  pageNotFound: "Página não encontrada",
  pageMissing: "Esta página não existe",
  pageMissingHint: "Ela pode ter sido movida, ou o link está errado.",
  calloutNote: "Nota",
  calloutInfo: "Info",
  calloutTip: "Dica",
  calloutCheck: "Concluído",
  calloutWarning: "Atenção",
  calloutDanger: "Perigo",
  chartNumbers: "Mostrar os números",
  chartSource: "Fonte: {source}"
};

// src/constants/site-strings/index.ts
var SITE_UI_LANGUAGES = [
  "en",
  "de",
  "es",
  "fr",
  "it",
  "nl",
  "pt"
];
var SITE_STRINGS = {
  en: EN_STRINGS,
  de: DE_STRINGS,
  es: ES_STRINGS,
  fr: FR_STRINGS,
  it: IT_STRINGS,
  nl: NL_STRINGS,
  pt: PT_STRINGS
};
var SITE_DEFAULT_LANGUAGE = "en";

// src/utils/site-language.ts
function siteLanguage(config) {
  return config.language ?? SITE_DEFAULT_LANGUAGE;
}
function isUiLanguage(language) {
  return SITE_UI_LANGUAGES.includes(language);
}
function stringsLanguage(language) {
  const base = new Intl.Locale(language).language;
  return isUiLanguage(base) ? base : SITE_DEFAULT_LANGUAGE;
}
function siteStrings(language) {
  return SITE_STRINGS[stringsLanguage(language)];
}

// compiler/agent-files.ts
import { join as join3 } from "node:path";

// ../../packages/sites-core/src/constants/agent-search.ts
var AGENT_SEARCH_PATH = "/.well-known/search";
var AGENT_SEARCH_INDEX_FILE = "_notra/search.json";
var AGENT_SEARCH_TEXT_MAX_CHARS = 20000;

// ../../packages/sites-core/src/utils/agent-search.ts
function agentSearchPath(mount) {
  return joinMountPath(mount, AGENT_SEARCH_PATH);
}
function agentSearchIndexPath(mount) {
  return joinMountPath(mount, AGENT_SEARCH_INDEX_FILE);
}

// src/utils/area-titles.ts
function defaultAreaTitle(config, area) {
  return siteStrings(siteLanguage(config))[area];
}
function configuredAreaTitle(config, area) {
  return config[area]?.title ?? defaultAreaTitle(config, area);
}
function withSiteName(siteName, title, separator = " ") {
  return title.startsWith(siteName) ? title : `${siteName}${separator}${title}`;
}

// compiler/constants/agent-files.ts
var AGENT_INSTRUCTIONS_HEADING = "## Instructions for AI agents";
var WHEN_TO_USE_HEADING = "## When to use this site";
var WHEN_TO_USE_AREA = {
  blog: "for product context, announcements and background from the team",
  changelog: "to find out what changed and when, including version numbers"
};

// compiler/content-files.ts
import { join as join2 } from "node:path";

// ../../packages/sites-core/src/utils/hash.ts
async function sha256Hex(data) {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

// ../../packages/sites-core/src/utils/content-api.ts
function siteContentIndexPath(unitMount) {
  return joinMountPath(unitMount, SITE_CONTENT_INDEX_FILE);
}
function siteContentEntryPath(unitMount, slug) {
  return joinMountPath(unitMount, `${SITE_CONTENT_ENTRIES_DIR}/${slug}.json`);
}

// compiler/content-files.ts
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { toString as hastText } from "hast-util-to-string";
import { SKIP, visit as visit5 } from "unist-util-visit";

// compiler/constants/content-files.ts
var CONTENT_URL_ATTRIBUTES = ["href", "src", "poster"];
var CONTENT_SRCSET_ATTRIBUTES = ["srcSet"];
var CONTENT_DROPPED_TAGS = new Set([
  "script",
  "style",
  "template",
  "noscript",
  "object",
  "embed",
  "applet",
  "base",
  "frame",
  "frameset",
  "link",
  "meta",
  "noembed",
  "noframes",
  "xmp",
  "plaintext",
  "set",
  "animate",
  "animateMotion",
  "animateTransform",
  "animateColor",
  "discard",
  "handler",
  "listener",
  "foreignObject",
  "form",
  "input",
  "button",
  "textarea",
  "select"
]);
var CONTENT_ACTIVE_URL_ATTRIBUTES = [
  "href",
  "src",
  "poster",
  "action",
  "formAction",
  "xLinkHref",
  "background",
  "cite",
  "data"
];
var CONTENT_UNSAFE_URL_SCHEME_REGEX = /^(?:javascript|vbscript|data):/i;
var CONTENT_DATA_IMAGE_REGEX = /^data:image\/(?:png|jpe?g|gif|webp|avif);/i;
var CONTENT_UNWRAPPED_TAGS = new Set(["astro-island", "astro-slot"]);

// compiler/utils/fs.ts
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
async function listFiles(root) {
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
}
async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}
async function writeFileEnsured(path, content) {
  const existing = await readFile(path).catch(() => null);
  if (existing?.equals(Buffer.from(content))) {
    return;
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

// compiler/utils/html-to-markdown.ts
import { htmlToMarkdown as convert } from "@usenotra/agentside/html";
function htmlToMarkdown(html, pageUrl, resolve = (url) => new URL(url, pageUrl).toString()) {
  if (!html.includes("data-md-root")) {
    return "";
  }
  return convert(html, {
    selector: "[data-md-root]",
    excludeSelectors: ["[data-md-skip]"],
    resolveUrl: resolve,
    title: false
  }).trim();
}

// compiler/utils/unsafe-url.ts
function isUnsafeContentUrl(value, image) {
  const scheme = [...value].filter((char) => {
    const code = char.charCodeAt(0);
    return code > 32 && code !== 127;
  }).join("");
  return CONTENT_UNSAFE_URL_SCHEME_REGEX.test(scheme) && !(image && CONTENT_DATA_IMAGE_REGEX.test(scheme));
}

// compiler/content-files.ts
var HEADING_DEPTH = { h2: 2, h3: 3 };
function absoluteContentUrl(value, pagePath, params) {
  const trimmed = value.trim();
  if (trimmed === "" || trimmed.startsWith("#")) {
    return value;
  }
  const publicOrigin = new URL(params.publicOrigin).origin;
  const assetOrigin = new URL(params.assetOrigin).origin;
  let url;
  try {
    url = new URL(trimmed, `${publicOrigin}${pagePath}`);
  } catch {
    return value;
  }
  if (url.origin !== publicOrigin && url.origin !== assetOrigin) {
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : value;
  }
  let path = url.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {}
  const isAsset = !path.endsWith(".html") && params.outputFiles.has(path) || path.includes("/_notra/") || path.includes("/.well-known/") || path.endsWith(".md") || path.endsWith("/llms.txt") || path.endsWith("/llms-full.txt");
  const origin = isAsset ? assetOrigin : publicOrigin;
  return `${origin}${url.pathname}${url.search}${url.hash}`;
}
function absoluteSrcset(value, pagePath, params) {
  let rewritten = "";
  let position = 0;
  for (const { url, start, end } of srcsetCandidates2(value)) {
    rewritten += value.slice(position, start);
    rewritten += absoluteContentUrl(url, pagePath, params);
    position = end;
  }
  return rewritten + value.slice(position);
}
function neutralizeActiveContent(node) {
  for (const name of Object.keys(node.properties)) {
    const lower = name.toLowerCase();
    if (lower.startsWith("on") || lower === "srcdoc") {
      delete node.properties[name];
    }
  }
  for (const name of CONTENT_ACTIVE_URL_ATTRIBUTES) {
    const value = attribute(node, name);
    if (value !== null && isUnsafeContentUrl(value, name === "src")) {
      delete node.properties[name];
    }
  }
}
function findElement(tree, match) {
  let found = null;
  visit5(tree, "element", (node) => {
    if (found) {
      return false;
    }
    if (match(node)) {
      found = node;
      return false;
    }
    return;
  });
  return found;
}
function attribute(node, name) {
  const value = node.properties[name];
  if (Array.isArray(value)) {
    return value.join(" ");
  }
  return value === undefined || value === null ? null : String(value);
}
function metaContent(head, key, value) {
  const meta = findElement(head, (node) => node.tagName === "meta" && attribute(node, key)?.toLowerCase() === value.toLowerCase());
  return meta ? attribute(meta, "content") : null;
}
function jsonLdNodes(text) {
  try {
    const parsed = JSON.parse(text);
    const wrapper = parsed && typeof parsed === "object" && "@graph" in parsed ? parsed : null;
    const graph = wrapper ? wrapper["@graph"] : parsed;
    const nodes = Array.isArray(graph) ? graph : [graph];
    return nodes.filter((node) => Boolean(node) && typeof node === "object" && !Array.isArray(node)).map((node) => wrapper?.["@context"] === undefined || "@context" in node ? node : { "@context": wrapper["@context"], ...node });
  } catch {
    return [];
  }
}
function readPageHead(tree) {
  const head = findElement(tree, (node) => node.tagName === "head");
  const empty = {
    title: null,
    description: null,
    canonical: null,
    robots: null,
    ogImage: null,
    ogImageAlt: null,
    ogType: null,
    jsonLd: [],
    alternates: []
  };
  if (!head) {
    return empty;
  }
  const title = findElement(head, (node) => node.tagName === "title");
  const canonical = findElement(head, (node) => node.tagName === "link" && attribute(node, "rel") === "canonical");
  const jsonLd = [];
  const alternates = [];
  visit5(head, "element", (node) => {
    if (node.tagName === "script" && attribute(node, "type") === "application/ld+json") {
      jsonLd.push(...jsonLdNodes(hastText(node)));
    }
    const hreflang = attribute(node, "hrefLang");
    const href = attribute(node, "href");
    if (node.tagName === "link" && attribute(node, "rel") === "alternate" && hreflang && hreflang !== "x-default" && href) {
      alternates.push({ locale: hreflang, url: href });
    }
  });
  return {
    title: title ? hastText(title).trim() || null : null,
    description: metaContent(head, "name", "description"),
    canonical: canonical ? attribute(canonical, "href") : null,
    robots: metaContent(head, "name", "robots"),
    ogImage: metaContent(head, "property", "og:image"),
    ogImageAlt: metaContent(head, "property", "og:image:alt"),
    ogType: metaContent(head, "property", "og:type"),
    jsonLd,
    alternates
  };
}
function readPageBody(tree, pagePath, params) {
  const root = findElement(tree, (node) => node.properties.dataMdRoot !== undefined);
  if (!root) {
    return null;
  }
  const body = structuredClone(root);
  const headings = [];
  visit5(body, "element", (node, index, parent) => {
    if (parent && index !== undefined) {
      if (CONTENT_DROPPED_TAGS.has(node.tagName)) {
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      if (node.properties.dataHostedOnly !== undefined) {
        const kept = node.properties.dataHostedOnly === "wrapper" ? node.children : [];
        parent.children.splice(index, 1, ...kept);
        return [SKIP, index];
      }
      if (CONTENT_UNWRAPPED_TAGS.has(node.tagName)) {
        parent.children.splice(index, 1, ...node.children);
        return [SKIP, index];
      }
    }
    neutralizeActiveContent(node);
    for (const name of CONTENT_URL_ATTRIBUTES) {
      const value = attribute(node, name);
      if (value !== null) {
        node.properties[name] = absoluteContentUrl(value, pagePath, params);
      }
    }
    for (const name of CONTENT_SRCSET_ATTRIBUTES) {
      const value = attribute(node, name);
      if (value !== null) {
        node.properties[name] = absoluteSrcset(value, pagePath, params);
      }
    }
    const depth = HEADING_DEPTH[node.tagName];
    const id = attribute(node, "id");
    if (depth && id) {
      headings.push({ depth, id, text: hastText(node).trim() });
    }
    return;
  });
  return { html: toHtml(body.children).trim(), headings };
}
function contentAuthor(author, pagePath, params) {
  return {
    id: author.id,
    name: author.name,
    title: author.title,
    bio: author.bio,
    avatarUrl: author.avatar ? absoluteContentUrl(author.avatar, pagePath, params) : null,
    url: author.url,
    links: author.links
  };
}
function buildEntry(area, locale, page, params) {
  const content = page.content;
  const html = params.pageHtml.get(joinMountPath(page.path, "index.html"));
  if (!content || content.draft || html === undefined) {
    return null;
  }
  const url = new URL(page.path, params.publicOrigin).href;
  const tree = fromHtml(html);
  const body = readPageBody(tree, page.path, params);
  if (!body) {
    return null;
  }
  const head = readPageHead(tree);
  const absolute = (value) => absoluteContentUrl(value, page.path, params);
  const markdown = htmlToMarkdown(html, url, (value) => value.trim().startsWith("#") ? new URL(value, url).href : absolute(value)).trim();
  const summary = {
    area: area.area,
    locale,
    slug: content.slug,
    url,
    title: page.title,
    description: page.description ?? null,
    excerpt: page.description ?? page.summary ?? null,
    publishedAt: page.date,
    updatedAt: page.updated && page.updated !== page.date ? page.updated : null,
    version: page.version ?? null,
    authors: content.authors.map((author) => contentAuthor(author, page.path, params)),
    tags: content.tags,
    image: content.image ? { url: absolute(content.image), alt: content.imageAlt } : null,
    featured: content.featured,
    hidden: page.hidden === true,
    noindex: content.noindex || page.hidden === true,
    readingTimeMinutes: content.readingMinutes
  };
  const entry = {
    ...summary,
    html: body.html,
    markdown,
    headings: body.headings,
    alternates: head.alternates.filter((alternate) => alternate.locale.toLowerCase() !== locale.toLowerCase()).map((alternate) => ({ locale: alternate.locale, url: alternate.url })),
    seo: {
      title: head.title ?? page.title,
      description: head.description ?? page.description ?? null,
      canonicalUrl: head.canonical ?? url,
      robots: head.robots ?? (summary.noindex ? "noindex, nofollow" : "index, follow"),
      image: head.ogImage ? { url: absolute(head.ogImage), alt: head.ogImageAlt } : null,
      openGraphType: head.ogType ?? "article",
      jsonLd: head.jsonLd
    }
  };
  return { summary, entry };
}
function contentSlugDiagnostics(areas) {
  return areas.flatMap((area) => area.entries.flatMap(({ content, path }) => content && !content.draft && content.slug.length > SITE_CONTENT_SLUG_MAX_LENGTH ? [
    {
      severity: "error",
      file: null,
      code: "slug_too_long",
      message: `The URL of ${path} is ${content.slug.length} characters long; the content API serves entries with URLs up to ${SITE_CONTENT_SLUG_MAX_LENGTH} characters. Shorten its file or folder names.`
    }
  ] : []));
}
async function writeContentFiles(params) {
  const units = [
    ...params.areas.map((area) => ({ area, isDefault: true })),
    ...params.translatedAreas.map((area) => ({ area, isDefault: false }))
  ];
  const writes = [];
  for (const { area, isDefault } of units) {
    const locale = area.language ?? params.defaultLanguage;
    const entries = [];
    for (const page of area.entries) {
      const built = buildEntry(area, locale, page, params);
      if (!built) {
        continue;
      }
      writes.push(writeFileEnsured(join2(params.outDir, siteContentEntryPath(area.indexPath, built.entry.slug)), JSON.stringify({ entry: built.entry })));
      if (!built.summary.hidden) {
        entries.push(built.summary);
      }
    }
    const featured = area.featured ?? [];
    const rank = (slug) => {
      const index = featured.indexOf(slug);
      return index === -1 ? featured.length : index;
    };
    entries.sort((a, b) => rank(a.slug) - rank(b.slug));
    const index = {
      version: 1,
      area: area.area,
      locale,
      default: isDefault,
      title: area.sectionTitle ?? area.title,
      description: area.description ?? null,
      url: new URL(area.indexPath, params.publicOrigin).href,
      feedUrl: new URL(joinMountPath(area.indexPath, "feed.xml"), params.assetOrigin).href,
      sitemapUrl: new URL(joinMountPath(area.indexPath, "sitemap.xml"), params.assetOrigin).href,
      siteName: params.siteName,
      siteDescription: params.siteDescription ?? null,
      entries
    };
    writes.push(writeFileEnsured(join2(params.outDir, siteContentIndexPath(area.indexPath)), JSON.stringify(index)));
  }
  await Promise.all(writes);
}

// compiler/constants/search-text.ts
var SEARCH_TEXT_REPLACEMENTS = [
  [/^\s*(```|~~~).*$/gm, ""],
  [/!\[([^\]]*)\]\([^)]*\)/g, "$1"],
  [/\[([^\]]+)\]\([^)]*\)/g, "$1"],
  [/<((?:https?:\/\/|mailto:)?[^\s<>]+@?[^\s<>]*)>/g, "$1"],
  [/<\/?[a-z][^>]*>/gi, ""],
  [/^\s{0,3}#{1,6}\s+/gm, ""],
  [/^\s{0,3}(>\s?)+/gm, ""],
  [/^\s*(?:[-*+]|\d+[.)])\s+/gm, ""],
  [/^\s*\|?[\s:|-]+\|[\s:|-]*$/gm, ""],
  [/\|/g, " "],
  [/(\*\*|__|~~|`)/g, ""],
  [/\*/g, ""],
  [/\n{3,}/g, `

`]
];

// compiler/utils/search-text.ts
function markdownToSearchText(markdown) {
  let text = markdown;
  for (const [pattern, replacement] of SEARCH_TEXT_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  return text.trim();
}

// compiler/agent-files.ts
function pageFile(pagePath, extension) {
  return joinMountPath(pagePath, `index.${extension}`);
}
function metaLines(entry, url) {
  const lines = [`- URL: ${url}`, `- Published: ${entry.date}`];
  if (entry.updated && entry.updated !== entry.date) {
    lines.push(`- Updated: ${entry.updated}`);
  }
  if (entry.version) {
    lines.push(`- Version: ${entry.version}`);
  }
  if (entry.authors && entry.authors.length > 0) {
    lines.push(`- Authors: ${entry.authors.join(", ")}`);
  }
  if (entry.tags.length > 0) {
    lines.push(`- Tags: ${entry.tags.join(", ")}`);
  }
  return lines;
}
function entryMarkdown(entry, url, body) {
  const parts = [`# ${entry.title}`];
  if (entry.description) {
    parts.push(`> ${entry.description}`);
  }
  parts.push(metaLines(entry, url).join(`
`));
  if (body) {
    parts.push(body);
  }
  return `${parts.join(`

`)}
`;
}
function entryLink(entry, origin) {
  const details = [entry.version, entry.date].filter(Boolean).join(", ");
  const summary = entry.description ?? entry.summary;
  const description = summary ? `: ${summary}` : "";
  return `- [${entry.title}](${new URL(`${entry.path}.md`, origin)})${description} (${details})`;
}
function indexMarkdown(pages, origin) {
  const entries = pages.entries.filter((entry) => !entry.hidden);
  const parts = [`# ${pages.title}`];
  if (pages.description) {
    parts.push(`> ${pages.description}`);
  }
  parts.push(entries.length > 0 ? entries.map((entry) => entryLink(entry, origin)).join(`
`) : "_No entries yet._");
  return `${parts.join(`

`)}
`;
}
function normalizeAgentInstructions(instructions) {
  const list = typeof instructions === "string" ? [instructions] : instructions ?? [];
  return list.map((line) => line.trim()).filter(Boolean);
}
function instructionsSection(instructions) {
  if (instructions.length === 0) {
    return null;
  }
  const body = instructions.length === 1 ? instructions[0] ?? "" : instructions.map((line) => `- ${line}`).join(`
`);
  return `${AGENT_INSTRUCTIONS_HEADING}

${body}`;
}
function whenToUseSection(params) {
  return [
    WHEN_TO_USE_HEADING,
    "",
    `- Use this site as the first-party source for ${params.siteName ?? params.name}.`,
    ...params.areas.map((area) => `- Use [${area.title}](${new URL(area.indexPath, params.origin)}) ${WHEN_TO_USE_AREA[area.area]}.`)
  ].join(`
`);
}
function llmsTxt(params) {
  const files = params.assetOrigin ?? params.origin;
  const parts = [`# ${params.name}`];
  if (params.description) {
    parts.push(`> ${params.description}`);
  }
  const instructions = instructionsSection(params.instructions);
  if (instructions) {
    parts.push(instructions);
  }
  parts.push(whenToUseSection(params));
  parts.push([
    files === params.origin ? "Every page is also available as Markdown: append `.md` to its URL or request it with `Accept: text/markdown`." : `Every page is also available as Markdown on ${files}: use the Markdown links below.`,
    `When you quote or summarize a page, cite its HTML URL (without \`.md\`) on ${params.origin}. Entries are listed newest first with their publish date; the Markdown pages also give the authors, the last update and, for changelog entries, the version.`,
    `To find pages by keyword or question instead of reading them all, search with \`GET ${new URL(params.searchPath, files)}?q={query}\`, which returns the best matches as Markdown.`
  ].join(" "));
  for (const area of params.areas) {
    const entries = area.entries.filter((entry) => !entry.hidden && entry.indexable);
    parts.push([
      `## ${area.title}`,
      "",
      `- [${area.title} index](${new URL(pageFile(area.indexPath, "md"), files)})${area.description ? `: ${area.description}` : ""}`,
      ...entries.map((entry) => entryLink(entry, files))
    ].join(`
`));
  }
  parts.push([
    "## Optional",
    "",
    `- [Full text](${new URL(params.fullTextPath, files)}): every page above in one file`,
    ...params.areas.flatMap((area) => [
      `- [${area.title} RSS feed](${new URL(joinMountPath(area.indexPath, "feed.xml"), files)}): new ${area.area === "blog" ? "posts" : "entries"} as they are published`,
      `- [${area.title} sitemap](${new URL(joinMountPath(area.indexPath, "sitemap.xml"), files)}): every page with its last modification date`
    ])
  ].join(`
`));
  return `${parts.join(`

`)}
`;
}
function noindexMarkdownPaths(areas) {
  return areas.flatMap((area) => area.entries.filter((entry) => entry.hidden || !entry.indexable).map((entry) => pageFile(entry.path, "md")));
}
async function writeAgentFiles(params) {
  const { outDir, origin } = params;
  const files = params.assetOrigin ?? origin;
  const instructions = instructionsSection(params.instructions);
  const fullText = new Map;
  const writes = [];
  const translatedAreas = params.translatedAreas ?? [];
  for (const area of [...params.areas, ...translatedAreas]) {
    const texts = [];
    const searchIndex = { version: 1, entries: [] };
    for (const entry of area.entries) {
      const url = new URL(entry.path, origin).toString();
      const html = params.pageHtml.get(pageFile(entry.path, "html")) ?? "";
      const body = params.assetOrigin && params.outputFiles ? htmlToMarkdown(html, url, (value) => value.trim().startsWith("#") ? new URL(value, url).href : absoluteContentUrl(value, entry.path, {
        publicOrigin: origin,
        assetOrigin: files,
        outputFiles: params.outputFiles ?? new Set
      })) : htmlToMarkdown(html, url);
      const markdown = entryMarkdown(entry, url, body);
      writes.push(writeFileEnsured(join3(outDir, pageFile(entry.path, "md")), instructions ? `${markdown}
${instructions}
` : markdown));
      if (!entry.hidden && entry.indexable) {
        texts.push(markdown);
        searchIndex.entries.push({
          path: entry.path,
          title: entry.title,
          description: entry.description,
          date: entry.date,
          version: entry.version,
          tags: entry.tags,
          text: markdownToSearchText(body).slice(0, AGENT_SEARCH_TEXT_MAX_CHARS)
        });
      }
    }
    fullText.set(area.indexPath, texts);
    writes.push(writeFileEnsured(join3(outDir, agentSearchIndexPath(area.indexPath)), JSON.stringify(searchIndex)));
    const notFound = [
      `# ${params.notFound.title ?? "This page doesn't exist"}`,
      params.notFound.description ?? "It may have moved, or the link is wrong.",
      [
        `- [${area.title} index](${pageFile(area.indexPath, "md")})`,
        `- [llms.txt](${joinMountPath(area.indexPath, "llms.txt")}): a Markdown map of this site`
      ].join(`
`)
    ].join(`

`);
    writes.push(writeFileEnsured(join3(outDir, joinMountPath(area.indexPath, "404.md")), `${notFound}
`), writeFileEnsured(join3(outDir, pageFile(area.indexPath, "md")), indexMarkdown(area, files)));
  }
  await Promise.all(writes);
  const scopes = [
    { prefix: "", areas: params.areas },
    ...[...params.areas, ...translatedAreas].filter((area) => area.indexPath !== "/").map((area) => ({ prefix: area.indexPath, areas: [area] }))
  ];
  await Promise.all(scopes.map(async (scope) => {
    const fullTextPath = `${scope.prefix}/llms-full.txt`;
    const llmsPath = `${scope.prefix}/llms.txt`;
    const areaTitle = scope.prefix ? scope.areas[0]?.title : undefined;
    const name = areaTitle ? withSiteName(params.siteName, areaTitle) : params.siteName;
    if (!await exists(join3(outDir, llmsPath))) {
      await writeFileEnsured(join3(outDir, llmsPath), llmsTxt({
        name,
        siteName: params.siteName,
        description: params.siteDescription,
        areas: scope.areas,
        origin,
        assetOrigin: params.assetOrigin,
        fullTextPath,
        searchPath: agentSearchPath(scope.prefix || "/"),
        instructions: params.instructions
      }));
    }
    if (!await exists(join3(outDir, fullTextPath))) {
      const pages = scope.areas.flatMap((area) => fullText.get(area.indexPath) ?? []);
      await writeFileEnsured(join3(outDir, fullTextPath), [
        instructions ? `# ${name}

${instructions}` : `# ${name}`,
        ...pages
      ].join(`

---

`));
    }
  }));
}

// compiler/constants/build.ts
var AREA_PAGES_FILE = "notra-pages.json";
var LOCAL_FAVICON_FETCH_TIMEOUT_MS = 5000;
var ASTRO_LOG_NOISE = [
  /\[glob-loader\] No files found matching/,
  /\[glob-loader\] The base directory .* does not exist/,
  /\[content\] The collection "(?:blog|changelog)" does not exist or is empty/,
  /┃ (?:Local|Network)\s+http:\/\/127\.0\.0\.1:\d+/,
  /astro\s+v[\d.]+\s+ready in/,
  /watching for file changes\.\.\./,
  /\[types\] Generated/,
  /\[content\] Sync(?:ing|ed) content/
];
var SHIKI_UNKNOWN_LANGUAGE = /\[Shiki\] The language "([^"]+)" doesn't exist/;
var TRANSLATED_TEXT_ASSET = /\.(?:css|js|mjs)$/;

// compiler/content-images.ts
import { createHash } from "node:crypto";
import { copyFile, mkdir as mkdir2, readFile as readFile2, stat, writeFile as writeFile2 } from "node:fs/promises";
import { basename, extname, join as join4, relative, resolve } from "node:path";

// compiler/constants/content-images.ts
var CONTENT_ROOT_CLASS = "mdx-content";
var CONTENT_IMAGE_ATTRIBUTE = "data-notra-image";
var CONTENT_IMAGE_AVATAR = "avatar";
var CONTENT_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp"
]);
var SIZED_IMAGE_EXTENSIONS = new Set([
  ...CONTENT_IMAGE_EXTENSIONS,
  ".gif",
  ".avif"
]);
var CONTENT_IMAGE_WIDTHS = [640, 960, 1280, 1920, 2560];
var AVATAR_IMAGE_WIDTHS = [64, 128, 256];
var CONTENT_IMAGE_WEBP = {
  lossless: { nearLossless: true, quality: 60 },
  lossy: { quality: 90, smartSubsample: true }
};
var CONTENT_IMAGE_LOSSLESS_FORMATS = new Set(["png"]);
var CONTENT_IMAGE_RGB_SPACES = new Set([
  "srgb",
  "rgb",
  "rgb16",
  "scrgb"
]);
var CONTENT_IMAGE_SETTINGS_VERSION = "2";
var CONTENT_IMAGE_ENCODE_TIMEOUT_SECONDS = 30;
var CONTENT_IMAGE_BUDGET = {
  maxImages: 500,
  maxDurationMs: 120000,
  concurrency: 4
};

// compiler/utils/animated-png.ts
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
function isAnimatedPng(data) {
  if (!PNG_SIGNATURE.every((byte, index) => data[index] === byte)) {
    return false;
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let offset = PNG_SIGNATURE.length;
  while (offset + 8 <= data.byteLength) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...data.subarray(offset + 4, offset + 8));
    if (type === "acTL") {
      return true;
    }
    if (type === "IDAT" || type === "IEND") {
      return false;
    }
    offset += 12 + length;
  }
  return false;
}

// compiler/utils/content-image-tags.ts
import { SAXParser } from "parse5-sax-parser";
var attribute2 = (attrs, name) => attrs.find((attr) => attr.name === name)?.value;
var OPTIMIZABLE_SRC = /^\/(?!\/)[^\s,?#&"'<>]+$/;
function findContentImages(html) {
  if (!((html.includes(CONTENT_ROOT_CLASS) || html.includes(CONTENT_IMAGE_ATTRIBUTE)) && /<img[\s/>]/i.test(html))) {
    return [];
  }
  const parser = new SAXParser({ sourceCodeLocationInfo: true });
  const images = [];
  let rootTag = null;
  let depth = 0;
  let bodyImages = 0;
  parser.on("startTag", (token) => {
    const marked = token.tagName === "img" && attribute2(token.attrs, CONTENT_IMAGE_ATTRIBUTE) !== undefined;
    if (rootTag === null && !marked) {
      const classes = attribute2(token.attrs, "class")?.split(/\s+/) ?? [];
      if (classes.includes(CONTENT_ROOT_CLASS) && !token.selfClosing) {
        rootTag = token.tagName;
        depth = 1;
      }
      return;
    }
    if (token.tagName === rootTag && !token.selfClosing) {
      depth += 1;
      return;
    }
    if (token.tagName !== "img" || !token.sourceCodeLocation) {
      return;
    }
    const inBody = rootTag !== null;
    const deferrable = inBody && bodyImages > 0;
    if (inBody) {
      bodyImages += 1;
    }
    const src = attribute2(token.attrs, "src");
    if (!src || !OPTIMIZABLE_SRC.test(src) || attribute2(token.attrs, "srcset") !== undefined) {
      return;
    }
    const { endOffset } = token.sourceCodeLocation;
    const width = attribute2(token.attrs, "width");
    const hasWidth = width !== undefined;
    const hasHeight = attribute2(token.attrs, "height") !== undefined;
    const avatarWidth = attribute2(token.attrs, CONTENT_IMAGE_ATTRIBUTE) === CONTENT_IMAGE_AVATAR ? Number(width) : Number.NaN;
    images.push({
      src,
      insertAt: html[endOffset - 2] === "/" ? endOffset - 2 : endOffset - 1,
      loading: attribute2(token.attrs, "loading")?.toLowerCase(),
      hasSizes: attribute2(token.attrs, "sizes") !== undefined,
      hasDimensions: hasWidth && hasHeight,
      hasAnyDimension: hasWidth || hasHeight,
      hasDecoding: attribute2(token.attrs, "decoding") !== undefined,
      deferrable: deferrable && attribute2(token.attrs, "fetchpriority")?.toLowerCase() !== "high",
      avatarWidth: avatarWidth > 0 ? avatarWidth : null
    });
  });
  parser.on("endTag", (token) => {
    if (rootTag !== null && token.tagName === rootTag) {
      depth -= 1;
      if (depth === 0) {
        rootTag = null;
      }
    }
  });
  parser.end(html);
  return images;
}
function contentImageSizes(loading, hasDimensions, originalWidth) {
  const sizes = `min(${originalWidth}px, 100vw)`;
  return loading === "lazy" && hasDimensions ? `auto, ${sizes}` : sizes;
}
function addedAttributes(image, info) {
  let added = "";
  let hasDimensions = image.hasDimensions;
  if (!image.hasAnyDimension && info.size) {
    added += ` width="${info.size.width}" height="${info.size.height}"`;
    hasDimensions = true;
  }
  let { loading } = image;
  if (loading === undefined && image.deferrable) {
    loading = "lazy";
    added += ' loading="lazy"';
    if (!image.hasDecoding) {
      added += ' decoding="async"';
    }
  }
  const { variants } = info;
  const original = variants?.at(-1);
  if (variants && original && variants.length >= 2) {
    const srcset = variants.map((candidate) => `${candidate.url} ${candidate.width}w`).join(", ");
    added += ` srcset="${srcset}"`;
    if (!image.hasSizes) {
      const sizes = image.avatarWidth === null ? contentImageSizes(loading, hasDimensions, original.width) : `${image.avatarWidth}px`;
      added += ` sizes="${sizes}"`;
    }
  }
  return added;
}
function addContentImageAttributes(html, images, infoFor) {
  let result = "";
  let offset = 0;
  for (const image of [...images].sort((a, b) => a.insertAt - b.insertAt)) {
    const info = infoFor(image.src, image);
    const added = info ? addedAttributes(image, info) : "";
    if (!added) {
      continue;
    }
    result += html.slice(offset, image.insertAt) + added;
    offset = image.insertAt;
  }
  return result + html.slice(offset);
}

// compiler/content-images.ts
async function importSharp() {
  return (await import("sharp")).default;
}
function mountOf(path, mounts) {
  return [...mounts].filter((mount) => mount === "/" || path === mount || path.startsWith(`${mount}/`)).sort((a, b) => b.length - a.length)[0] ?? null;
}
function outputFile(outDir, src, mounts) {
  let path;
  try {
    path = decodeURI(src);
  } catch {
    return null;
  }
  if (path.split("/").some((segment) => segment === "." || segment === "..") || !mountOf(path, mounts) || path.includes("/_notra/") || !SIZED_IMAGE_EXTENSIONS.has(extname(path).toLowerCase())) {
    return null;
  }
  const file = resolve(outDir, `.${path}`);
  return relative(outDir, file).startsWith("..") ? null : file;
}
function sourceKey(src, avatar) {
  return avatar ? `avatar:${src}` : src;
}
function assetsUrl(src, mounts) {
  return joinMountPath(mountOf(decodeURI(src), mounts) ?? "/", SITE_IMAGE_COPIES_DIR);
}
async function makeVariants(sharp, outDir, mounts, src, file, deadline, now, encoded, avatar, cacheDir) {
  const data = await readFile2(file);
  const metadata = await sharp(data).metadata();
  const width = metadata.autoOrient?.width ?? metadata.width;
  const height = metadata.autoOrient?.height ?? metadata.pageHeight ?? metadata.height;
  const size = width && height ? { width, height } : null;
  const none = { variants: null, size, created: 0, reused: 0 };
  if (!(width && CONTENT_IMAGE_EXTENSIONS.has(extname(file).toLowerCase())) || (metadata.pages ?? 1) > 1 || isAnimatedPng(data)) {
    return none;
  }
  const widths = avatar ? AVATAR_IMAGE_WIDTHS.filter((candidate) => candidate < Math.min(width, height ?? width)) : CONTENT_IMAGE_WIDTHS.filter((candidate) => candidate < width);
  if (widths.length === 0) {
    return none;
  }
  const stem = basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "image";
  const encoding = !avatar && CONTENT_IMAGE_LOSSLESS_FORMATS.has(metadata.format ?? "") ? CONTENT_IMAGE_WEBP.lossless : CONTENT_IMAGE_WEBP.lossy;
  const keepProfile = Boolean(metadata.icc && CONTENT_IMAGE_RGB_SPACES.has(metadata.space ?? ""));
  const hash = createHash("sha256").update(JSON.stringify([
    CONTENT_IMAGE_SETTINGS_VERSION,
    sharp.versions,
    encoding,
    keepProfile,
    avatar
  ])).update(data).digest("hex");
  const baseUrl = assetsUrl(src, mounts);
  const directory = join4(outDir, `.${baseUrl}`);
  await mkdir2(directory, { recursive: true });
  const candidates = [];
  const reused = new Set;
  for (const target of widths) {
    if (now() > deadline) {
      if (candidates.length === 0) {
        return { ...none, outOfTime: true };
      }
      break;
    }
    const name = `${stem}-${hash.slice(0, 10)}-${target}.webp`;
    const destination = join4(directory, name);
    const key = `${hash}-${target}`;
    const encode = async () => {
      const cached = cacheDir ? await readFile2(join4(cacheDir, name)).catch(() => null) : null;
      if (cached) {
        await writeFile2(destination, cached);
        reused.add(name);
        return destination;
      }
      const pipeline = sharp(data).timeout({ seconds: CONTENT_IMAGE_ENCODE_TIMEOUT_SECONDS }).autoOrient().resize(avatar ? { width: target, height: target, fit: "cover" } : { width: target, withoutEnlargement: true });
      const output = await (keepProfile ? pipeline.keepIccProfile() : pipeline).webp(encoding).toBuffer();
      if (output.byteLength >= data.byteLength) {
        return null;
      }
      await writeFile2(destination, output);
      return destination;
    };
    try {
      let pending = encoded.get(key);
      if (!pending) {
        pending = encode().catch((error) => {
          encoded.delete(key);
          throw error;
        });
        encoded.set(key, pending);
      }
      const source = await pending;
      if (!source) {
        break;
      }
      if (source !== destination) {
        await copyFile(source, destination);
      }
    } catch (error) {
      if (candidates.length === 0) {
        throw error;
      }
      break;
    }
    candidates.push({ url: `${baseUrl}/${name}`, width: target });
  }
  if (candidates.length === 0) {
    return none;
  }
  return {
    variants: [...candidates, { url: src, width }],
    size,
    created: candidates.length,
    reused: reused.size
  };
}
async function optimizeContentImages(params) {
  const now = params.now ?? Date.now;
  const started = now();
  const result = {
    pages: new Map,
    diagnostics: [],
    images: 0,
    variants: 0,
    reused: 0,
    durationMs: 0
  };
  const tagsByPage = new Map;
  const sources = new Map;
  for (const [urlPath, html] of params.pageHtml) {
    const tags = findContentImages(html).filter((tag) => {
      const file = outputFile(params.outDir, tag.src, params.mounts);
      if (file) {
        const avatar = tag.avatarWidth !== null;
        sources.set(sourceKey(tag.src, avatar), { src: tag.src, file, avatar });
      }
      return file !== null;
    });
    if (tags.length > 0) {
      tagsByPage.set(urlPath, tags);
    }
  }
  if (sources.size === 0) {
    return result;
  }
  let sharp;
  try {
    sharp = await (params.loadSharp ?? importSharp)();
  } catch (error) {
    result.diagnostics.push({
      severity: "warning",
      file: null,
      code: "content_images_unavailable",
      message: `Images in posts were published without smaller copies: the image library could not load (${error instanceof Error ? error.message : String(error)}).`
    });
    result.durationMs = now() - started;
    return result;
  }
  const budget = params.budget ?? CONTENT_IMAGE_BUDGET;
  const encoded = new Map;
  const infos = new Map;
  const failed = [];
  const queue = [...sources].slice(0, budget.maxImages);
  let skippedForBudget = sources.size - queue.length;
  const worker = async () => {
    for (let next = queue.shift();next; next = queue.shift()) {
      if (now() - started > budget.maxDurationMs) {
        skippedForBudget += 1;
        continue;
      }
      const [key, { src, file, avatar }] = next;
      try {
        if (!(await stat(file).catch(() => null))?.isFile()) {
          continue;
        }
        const made = await makeVariants(sharp, params.outDir, params.mounts, src, file, started + budget.maxDurationMs, now, encoded, avatar, params.cacheDir);
        if (made.outOfTime) {
          infos.set(key, { variants: null, size: made.size });
          skippedForBudget += 1;
          continue;
        }
        infos.set(key, { variants: made.variants, size: made.size });
        if (made.variants) {
          result.images += 1;
          result.variants += made.created;
          result.reused += made.reused;
        }
      } catch {
        failed.push(src);
      }
    }
  };
  await Promise.all(Array.from({ length: budget.concurrency }, worker));
  for (const [urlPath, tags] of tagsByPage) {
    const html = params.pageHtml.get(urlPath) ?? "";
    const updated = addContentImageAttributes(html, tags, (src, tag) => infos.get(sourceKey(src, tag.avatarWidth !== null)) ?? null);
    if (updated !== html) {
      result.pages.set(urlPath, updated);
    }
  }
  if (failed.length > 0) {
    result.diagnostics.push({
      severity: "warning",
      file: null,
      code: "content_image_failed",
      message: `${failed.length} image${failed.length === 1 ? "" : "s"} could not be read and kept only the original: ${failed.slice(0, 5).join(", ")}${failed.length > 5 ? ", …" : ""}`
    });
  }
  if (skippedForBudget > 0) {
    result.diagnostics.push({
      severity: "warning",
      file: null,
      code: "content_images_budget",
      message: `${skippedForBudget} image${skippedForBudget === 1 ? "" : "s"} in posts kept only the original because the build reached its image limit (${budget.maxImages} images or ${budget.maxDurationMs / 1000} seconds).`
    });
  }
  result.durationMs = now() - started;
  return result;
}

// compiler/local-favicons.ts
import { mkdir as mkdir3, writeFile as writeFile3 } from "node:fs/promises";
import { dirname as dirname2, join as join5 } from "node:path";

// ../../packages/utils/src/constants/favicon.ts
var FAVICON_DOMAIN_OVERRIDES = {
  "digitalocean.com": "cloud.digitalocean.com"
};

// ../../packages/utils/src/google-favicon.ts
var GOOGLE_FAVICON_SIZE = 128;
var RESERVED_EXAMPLE_DOMAIN = /(?:^|\.)example(?:\.(?:com|net|org))?$/i;
function isReservedExampleDomain(domain) {
  return domain !== null && RESERVED_EXAMPLE_DOMAIN.test(domain);
}
function googleFaviconUrl(domain, size = GOOGLE_FAVICON_SIZE) {
  if (!domain || isReservedExampleDomain(domain)) {
    return null;
  }
  const url = new URL("https://www.google.com/s2/favicons");
  const host = domain.toLowerCase().replace(/^www\./, "");
  url.searchParams.set("domain", FAVICON_DOMAIN_OVERRIDES[host] ?? domain);
  url.searchParams.set("sz", String(size));
  return url.toString();
}

// compiler/local-favicons.ts
async function fetchFavicon(host, fetcher) {
  const url = googleFaviconUrl(host);
  if (!url) {
    return null;
  }
  try {
    const response = await fetcher(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(LOCAL_FAVICON_FETCH_TIMEOUT_MS)
    });
    if (!response.headers.get("Content-Type")?.startsWith("image/")) {
      return null;
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    return response.ok && bytes.byteLength > 0 && bytes.byteLength <= SITE_FAVICON_MAX_BYTES ? bytes : null;
  } catch {
    return null;
  }
}
async function fallbackIcon() {
  try {
    const sharp = (await import("sharp")).default;
    return await sharp(Buffer.from(SITE_FAVICON_FALLBACK_SVG), { density: 288 }).resize(64, 64).png().toBuffer();
  } catch {
    return new TextEncoder().encode(SITE_FAVICON_FALLBACK_SVG);
  }
}
async function writeLocalFavicons(params) {
  const icon = await fetchFavicon(params.host, params.fetch ?? fetch) ?? await fallbackIcon();
  await Promise.all(params.mounts.map(async (mount) => {
    const file = join5(params.outDir, joinMountPath(mount, `${SITE_FAVICON_DIR}/${params.host}`));
    await mkdir3(dirname2(file), { recursive: true });
    await writeFile3(file, icon);
  }));
}

// compiler/og-images.ts
import { readFile as readFile3 } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname as extname2, join as join6 } from "node:path";

// ../../packages/sites-og/src/constants/og-images.ts
var OG_IMAGE_WIDTH = 1200;
var OG_IMAGE_HEIGHT = 630;
var OG_FONT_SUBSETS = [
  "latin",
  "latin-ext",
  "cyrillic",
  "greek",
  "vietnamese"
];
var OG_FONT_WEIGHTS = [400, 500, 600, 700];
var OG_FONT_FILES = OG_FONT_SUBSETS.flatMap((subset) => OG_FONT_WEIGHTS.map((weight) => ({
  name: `Inter ${subset}`,
  weight,
  file: `inter-${subset}-${weight}-normal.woff`
})));
var OG_FONT_FAMILY = OG_FONT_SUBSETS.map((subset) => `"Inter ${subset}"`).join(", ");
var OG_CUSTOM_FONT_NAME = "Thumbnail";
var OG_BACKGROUND_MIME_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};
var OG_FONT_EXTENSIONS = [".ttf", ".otf", ".woff"];
var OG_THEME = {
  light: { background: "#ffffff", text: "#0a0a0a", muted: "#6b7280" },
  dark: { background: "#0a0a0a", text: "#fafafa", muted: "#a1a1aa" }
};
var OG_MUTED_TEXT_OPACITY = 0.6;
var OG_TITLE_SIZES = [
  { maxLength: 40, size: 72 },
  { maxLength: 70, size: 60 },
  { maxLength: Number.POSITIVE_INFINITY, size: 50 }
];
var OG_ARTICLE_AVATAR_SIZE = 50;
var OG_ARTICLE_MAX_AVATARS = 4;
var OG_AUTHOR_AVATAR_SIZE = 64;
var OG_AUTHOR_LOGO_SIZE = 56;
var OG_SHORT_DATE = {
  day: "numeric",
  month: "long",
  timeZone: "UTC"
};
var OG_SHORT_DATE_WITH_YEAR = {
  ...OG_SHORT_DATE,
  year: "numeric"
};
var OG_LONG_DATE = {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC"
};
var OG_DEFAULT_SHORT_DATE_LOCALE = "en-GB";
var OG_DEFAULT_LONG_DATE_LOCALE = "en-US";

// ../../packages/sites-og/src/utils/og-title.ts
function titleSize(title) {
  const step = OG_TITLE_SIZES.find((candidate) => title.length <= candidate.maxLength) ?? OG_TITLE_SIZES[2];
  return step.size;
}

// ../../packages/sites-og/src/components/og-article-card.tsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
function OgArticleCard(content) {
  const colors = content.palette ?? OG_THEME[content.appearance];
  const { authors } = content;
  const avatar = (index, fill) => ({
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: OG_ARTICLE_AVATAR_SIZE,
    height: OG_ARTICLE_AVATAR_SIZE,
    marginLeft: index === 0 ? 0 : -12,
    borderRadius: OG_ARTICLE_AVATAR_SIZE / 2,
    border: `3px solid ${colors.background}`,
    backgroundColor: fill,
    color: "#ffffff",
    fontSize: 20,
    fontWeight: 600,
    objectFit: "cover"
  });
  return /* @__PURE__ */ jsxs("div", {
    style: {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      display: "flex",
      flexDirection: "column",
      position: "relative",
      padding: "72px 80px",
      backgroundColor: colors.background,
      color: colors.text,
      fontFamily: content.fontFamily ?? OG_FONT_FAMILY,
      fontSize: 28,
      fontWeight: 500
    },
    children: [
      content.background ? /* @__PURE__ */ jsx2("img", {
        alt: "",
        height: OG_IMAGE_HEIGHT,
        src: content.background,
        style: { position: "absolute", top: 0, left: 0, objectFit: "cover" },
        width: OG_IMAGE_WIDTH
      }) : null,
      /* @__PURE__ */ jsx2("div", {
        style: { display: "flex", color: colors.muted },
        children: content.eyebrow
      }),
      /* @__PURE__ */ jsx2("div", {
        style: {
          display: "block",
          flexGrow: 1,
          marginTop: 40,
          fontSize: titleSize(content.title),
          fontWeight: content.titleWeight ?? 500,
          lineHeight: 1.1,
          letterSpacing: "-0.03em",
          lineClamp: 3,
          wordBreak: "break-word"
        },
        children: content.title
      }),
      content.description ? /* @__PURE__ */ jsx2("div", {
        style: {
          display: "block",
          maxWidth: 920,
          marginBottom: 32,
          fontWeight: 400,
          lineHeight: 1.45,
          color: colors.muted,
          lineClamp: 2
        },
        children: content.description
      }) : null,
      /* @__PURE__ */ jsxs("div", {
        style: { display: "flex", alignItems: "center", gap: 14 },
        children: [
          authors.length > 0 ? /* @__PURE__ */ jsx2("div", {
            style: { display: "flex" },
            children: authors.slice(0, OG_ARTICLE_MAX_AVATARS).map((author, index) => author.avatar ? /* @__PURE__ */ jsx2("img", {
              alt: "",
              height: OG_ARTICLE_AVATAR_SIZE,
              src: author.avatar,
              style: avatar(index, colors.background),
              width: OG_ARTICLE_AVATAR_SIZE
            }, author.name) : /* @__PURE__ */ jsx2("div", {
              style: avatar(index, content.accent),
              children: author.name.charAt(0).toUpperCase()
            }, author.name))
          }) : null,
          authors.length === 0 && content.logo ? /* @__PURE__ */ jsx2("img", {
            alt: "",
            height: 44,
            src: content.logo,
            width: 44
          }) : null,
          /* @__PURE__ */ jsx2("div", {
            style: {
              display: "flex",
              color: authors.length > 0 ? colors.text : colors.muted
            },
            children: authors.length > 0 ? authors.map((author) => author.name).join(", ") : content.domain
          }),
          content.date ? /* @__PURE__ */ jsx2("div", {
            style: {
              display: "flex",
              marginLeft: 4,
              fontWeight: 400,
              color: colors.muted
            },
            children: content.date
          }) : null
        ]
      })
    ]
  });
}

// ../../packages/sites-og/src/components/og-author-card.tsx
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
function OgAuthorByline({
  author,
  muted
}) {
  if (!author) {
    return /* @__PURE__ */ jsx3("div", {
      style: { display: "flex" }
    });
  }
  return /* @__PURE__ */ jsxs2("div", {
    style: { display: "flex", alignItems: "center", gap: 16 },
    children: [
      author.avatar ? /* @__PURE__ */ jsx3("img", {
        alt: "",
        height: OG_AUTHOR_AVATAR_SIZE,
        src: author.avatar,
        style: {
          borderRadius: OG_AUTHOR_AVATAR_SIZE / 2,
          objectFit: "cover"
        },
        width: OG_AUTHOR_AVATAR_SIZE
      }) : null,
      /* @__PURE__ */ jsxs2("div", {
        style: { display: "flex", flexDirection: "column" },
        children: [
          /* @__PURE__ */ jsx3("div", {
            style: { display: "flex", fontSize: 24, fontWeight: 600 },
            children: author.name
          }),
          author.title ? /* @__PURE__ */ jsx3("div", {
            style: {
              display: "flex",
              marginTop: 2,
              color: muted,
              fontSize: 18
            },
            children: author.title
          }) : null
        ]
      })
    ]
  });
}
function OgAuthorCard(content) {
  const colors = content.palette ?? OG_THEME[content.appearance];
  const { author } = content;
  const framed = content.framed && content.background;
  return /* @__PURE__ */ jsxs2("div", {
    style: {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      display: "flex",
      flexDirection: "column",
      position: "relative",
      padding: framed ? "48px 80px 112px" : 80,
      backgroundColor: colors.background,
      color: colors.text,
      fontFamily: content.fontFamily ?? OG_FONT_FAMILY
    },
    children: [
      content.background ? /* @__PURE__ */ jsx3("img", {
        alt: "",
        height: framed ? OG_IMAGE_HEIGHT : OG_IMAGE_HEIGHT / 2,
        src: content.background,
        style: { position: "absolute", bottom: 0, left: 0 },
        width: OG_IMAGE_WIDTH
      }) : null,
      /* @__PURE__ */ jsxs2("div", {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: OG_AUTHOR_LOGO_SIZE
        },
        children: [
          content.logo && !framed ? /* @__PURE__ */ jsx3("img", {
            alt: "",
            height: OG_AUTHOR_LOGO_SIZE,
            src: content.logo,
            width: OG_AUTHOR_LOGO_SIZE
          }) : /* @__PURE__ */ jsx3("div", {
            style: { display: "flex" }
          }),
          /* @__PURE__ */ jsx3("div", {
            style: {
              display: "flex",
              color: colors.muted,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "0.24em",
              textTransform: "uppercase"
            },
            children: content.label
          })
        ]
      }),
      /* @__PURE__ */ jsx3("div", {
        style: {
          display: "flex",
          flex: 1,
          minHeight: 0,
          marginTop: 56,
          overflow: "hidden"
        },
        children: /* @__PURE__ */ jsx3("div", {
          style: {
            display: "block",
            width: "100%",
            fontSize: 64,
            fontWeight: content.titleWeight ?? 600,
            lineHeight: 1.05,
            letterSpacing: "-0.02em",
            lineClamp: 3,
            wordBreak: "break-word"
          },
          children: content.title
        })
      }),
      /* @__PURE__ */ jsxs2("div", {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        },
        children: [
          /* @__PURE__ */ jsx3(OgAuthorByline, {
            author,
            muted: colors.muted
          }),
          /* @__PURE__ */ jsx3("div", {
            style: {
              display: "flex",
              color: colors.muted,
              fontSize: 20,
              fontWeight: 600
            },
            children: framed ? null : content.domain
          })
        ]
      })
    ]
  });
}

// ../../packages/sites-og/src/components/og-card.tsx
import { jsx as jsx4, jsxs as jsxs3 } from "react/jsx-runtime";
function OgCard(content) {
  const colors = content.palette ?? OG_THEME[content.appearance];
  return /* @__PURE__ */ jsxs3("div", {
    style: {
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: "88px 88px 72px",
      backgroundColor: colors.background,
      color: colors.text,
      fontFamily: content.fontFamily ?? OG_FONT_FAMILY,
      position: "relative"
    },
    children: [
      content.background ? /* @__PURE__ */ jsx4("img", {
        alt: "",
        height: OG_IMAGE_HEIGHT,
        src: content.background,
        style: {
          position: "absolute",
          top: 0,
          left: 0,
          objectFit: "cover"
        },
        width: OG_IMAGE_WIDTH
      }) : null,
      /* @__PURE__ */ jsx4("div", {
        style: {
          position: "absolute",
          top: 0,
          left: 0,
          width: OG_IMAGE_WIDTH,
          height: 12,
          backgroundColor: content.accent
        }
      }),
      /* @__PURE__ */ jsx4("div", {
        style: {
          display: "flex",
          fontSize: 30,
          fontWeight: 500,
          color: colors.muted
        },
        children: content.eyebrow
      }),
      /* @__PURE__ */ jsx4("div", {
        style: {
          display: "block",
          fontSize: titleSize(content.title),
          fontWeight: content.titleWeight ?? 700,
          lineHeight: 1.12,
          letterSpacing: "-0.025em",
          lineClamp: 3,
          wordBreak: "break-word"
        },
        children: content.title
      }),
      /* @__PURE__ */ jsxs3("div", {
        style: { display: "flex", alignItems: "center", fontSize: 28 },
        children: [
          /* @__PURE__ */ jsx4("div", {
            style: {
              width: 16,
              height: 16,
              borderRadius: 8,
              marginRight: 16,
              backgroundColor: content.accent
            }
          }),
          /* @__PURE__ */ jsx4("div", {
            style: { display: "flex", color: colors.muted, fontWeight: 500 },
            children: content.footer
          })
        ]
      })
    ]
  });
}

// ../../packages/sites-og/src/utils/og-color.ts
function hexWithOpacity(hex, opacity) {
  const digits = hex.replace("#", "");
  const full = digits.length === 3 ? [...digits].map((digit) => digit + digit).join("") : digits;
  const [red, green, blue] = [0, 2, 4].map((start) => Number.parseInt(full.slice(start, start + 2), 16));
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

// ../../packages/sites-og/src/utils/og-card.ts
function ogFontFamily(custom) {
  return custom ? `"${OG_CUSTOM_FONT_NAME}", ${OG_FONT_FAMILY}` : OG_FONT_FAMILY;
}
function ogLogoPath(config) {
  const { logo, favicon } = config;
  const path = typeof logo === "string" ? logo : logo?.light;
  return path ?? (typeof favicon === "string" ? favicon : favicon?.light);
}
function ogAccent(config) {
  return config.thumbnails.appearance === "dark" ? config.colors.light ?? config.colors.primary : config.colors.primary;
}
function ogPalette(config) {
  const { appearance } = config.thumbnails;
  const theme = OG_THEME[appearance];
  return {
    background: config.background.color?.[appearance] ?? theme.background,
    text: theme.text,
    muted: hexWithOpacity(theme.text, OG_MUTED_TEXT_OPACITY)
  };
}
function ogTitleWeight(config) {
  const weight = config.fonts?.heading?.weight ?? config.fonts?.weight;
  if (weight === undefined) {
    return;
  }
  return OG_FONT_WEIGHTS.reduce((nearest, candidate) => Math.abs(candidate - weight) < Math.abs(nearest - weight) ? candidate : nearest);
}
function ogDomain(publicOrigin) {
  return new URL(publicOrigin).hostname.replace(/^www\./, "");
}
function withSiteName2(siteName, title) {
  return title.startsWith(siteName) ? title : `${siteName} ${title}`;
}
function formatShortDate(date, now, language) {
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear();
  return new Intl.DateTimeFormat(language ?? OG_DEFAULT_SHORT_DATE_LOCALE, sameYear ? OG_SHORT_DATE : OG_SHORT_DATE_WITH_YEAR).format(date);
}
function formatLongDate(date, language) {
  return new Intl.DateTimeFormat(language ?? OG_DEFAULT_LONG_DATE_LOCALE, OG_LONG_DATE).format(date);
}
function articleDate(date, now, config) {
  return config.metadata.dateFormat === "long" ? formatLongDate(date, config.language) : formatShortDate(date, now, config.language);
}
function entryFooter(version, date) {
  return version ? `${version} (${date})` : date;
}
function authorWithFallback(author, logo) {
  return author && !author.avatar && logo ? { ...author, avatar: logo } : author;
}
function ogEntryCard({
  config,
  areaTitle,
  entry,
  style,
  now
}) {
  const { layout, label } = config.thumbnails;
  if (layout === "article") {
    return OgArticleCard({
      ...style,
      eyebrow: entry.tags[0] ?? label ?? areaTitle,
      date: articleDate(entry.date, now, config),
      title: entry.title,
      description: entry.description,
      authors: entry.authors
    });
  }
  if (layout === "author") {
    return OgAuthorCard({
      ...style,
      framed: config.thumbnails.framed,
      label: label ?? areaTitle,
      title: entry.title,
      author: authorWithFallback(entry.authors[0], style.logo)
    });
  }
  return OgCard({
    ...style,
    eyebrow: withSiteName2(config.name, areaTitle),
    title: entry.title,
    footer: entryFooter(entry.version, formatLongDate(entry.date, config.language))
  });
}
function ogAreaCard({
  config,
  title,
  section,
  description,
  style
}) {
  const { layout, label } = config.thumbnails;
  const category = label ?? section;
  if (layout === "article") {
    return OgArticleCard({
      ...style,
      eyebrow: category === title ? config.name : `${config.name} ${category}`,
      title,
      description,
      authors: []
    });
  }
  if (layout === "author") {
    return OgAuthorCard({
      ...style,
      framed: config.thumbnails.framed,
      label: category,
      title
    });
  }
  return OgCard({
    ...style,
    eyebrow: config.name,
    title,
    footer: style.domain
  });
}
function ogStyle(config, assets) {
  return {
    appearance: config.thumbnails.appearance,
    accent: ogAccent(config),
    logo: assets.logo,
    domain: assets.domain,
    background: assets.background,
    fontFamily: ogFontFamily(assets.customFont),
    palette: ogPalette(config),
    titleWeight: ogTitleWeight(config)
  };
}

// ../../packages/sites-og/src/utils/og-render.ts
import { Resvg } from "@resvg/resvg-js";
import { createElement } from "react";
import satori from "satori";
async function renderOgPng(card, fonts) {
  const svg = await satori(card, {
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    fonts
  });
  return new Resvg(svg, {
    fitTo: { mode: "width", value: OG_IMAGE_WIDTH }
  }).render().asPng();
}
function isOgFontPath(path) {
  const lower = path.toLowerCase().replace(/[?#].*$/, "");
  return OG_FONT_EXTENSIONS.some((extension) => lower.endsWith(extension));
}
async function loadOgCustomFont(data) {
  const font = {
    name: OG_CUSTOM_FONT_NAME,
    weight: 400,
    style: "normal",
    data: Buffer.from(data)
  };
  try {
    await satori(createElement("div", { style: { display: "flex", fontFamily: OG_CUSTOM_FONT_NAME } }, "Aa"), { width: 40, height: 40, fonts: [font] });
    return font;
  } catch {
    return null;
  }
}

// src/constants/og.ts
var OG_MANIFEST_FILE = "og-manifest.json";

// src/constants/seo.ts
var EXCERPT_CACHE_MAX_BYTES = 16 * 1024 * 1024;
var X_HOSTS = new Set([
  "x.com",
  "www.x.com",
  "twitter.com",
  "www.twitter.com"
]);
var VECTOR_IMAGE_PATH = /\.svgz?(?:[?#].*)?$/i;

// src/utils/images.ts
function isShareableImage(path) {
  return !VECTOR_IMAGE_PATH.test(path);
}

// compiler/constants/og-images.ts
var OG_IMAGES_DIR = "_notra/og";

// compiler/og-images.ts
var fontsPromise = null;
function loadFonts() {
  fontsPromise ??= (async () => {
    const require2 = createRequire(import.meta.url);
    return Promise.all(OG_FONT_FILES.map(async ({ name, weight, file }) => ({
      name,
      weight,
      style: "normal",
      data: await readFile3(require2.resolve(`@fontsource/inter/files/${file}`))
    })));
  })();
  return fontsPromise;
}
function publicPath(path) {
  return path.startsWith("/") ? path : `/${path}`;
}
async function loadBackground(params) {
  const path = params.config.thumbnails.background;
  if (!path) {
    return {};
  }
  const normalized = publicPath(path);
  const mimeType = OG_BACKGROUND_MIME_TYPES[extname2(normalized).toLowerCase()];
  if (!(mimeType && params.publicFiles.includes(normalized))) {
    return {
      diagnostic: {
        severity: "warning",
        file: SITE_CONFIG_FILENAME,
        code: "thumbnail_background",
        message: `thumbnails.background: ${path} is not a PNG, JPEG or SVG file in public/. Share images are generated without it.`
      }
    };
  }
  const bytes = await readFile3(join6(params.workDir, "site", "public", normalized));
  return { dataUri: `data:${mimeType};base64,${bytes.toString("base64")}` };
}
async function publicImage(params, path) {
  if (!path || /^https?:\/\//.test(path)) {
    return;
  }
  const normalized = publicPath(path);
  const mimeType = OG_BACKGROUND_MIME_TYPES[extname2(normalized).toLowerCase()];
  if (!(mimeType && params.publicFiles.includes(normalized))) {
    return;
  }
  const bytes = await readFile3(join6(params.workDir, "site", "public", normalized));
  return `data:${mimeType};base64,${bytes.toString("base64")}`;
}
async function resolveAuthor(loadAvatar, authors, ref) {
  const id = typeof ref === "string" ? ref : ref.id;
  const configured = id && Object.hasOwn(authors, id) ? authors[id] : undefined;
  const inline = typeof ref === "string" ? undefined : ref;
  const name = configured?.name ?? inline?.name ?? (typeof ref === "string" ? ref : undefined);
  if (!name) {
    return;
  }
  const avatar = configured?.avatar ?? inline?.avatar;
  return {
    name,
    title: configured?.title ?? inline?.title,
    avatar: avatar ? await loadAvatar(avatar) : undefined
  };
}
async function resolveAuthors(loadAvatar, config, value) {
  const refs = value === undefined ? [] : [value].flat();
  const authors = await Promise.all(refs.map((ref) => resolveAuthor(loadAvatar, config.authors, ref)));
  return authors.filter((author) => author !== undefined);
}
async function loadCustomFont(params) {
  const path = params.config.thumbnails.font;
  if (!path) {
    return {};
  }
  const normalized = publicPath(path);
  const warning = (reason) => ({
    diagnostic: {
      severity: "warning",
      file: SITE_CONFIG_FILENAME,
      code: "thumbnail_font",
      message: `thumbnails.font: ${path} ${reason}. Share images use Inter instead.`
    }
  });
  if (!(isOgFontPath(normalized) && params.publicFiles.includes(normalized))) {
    return warning("is not a TTF, OTF or WOFF file in public/");
  }
  const font = await loadOgCustomFont(await readFile3(join6(params.workDir, "site", "public", normalized)));
  return font ? { font } : warning("couldn't be read as a font");
}
async function writeCard(params, card, fonts, urlPath) {
  await writeFileEnsured(join6(params.workDir, "site", "public", urlPath), await renderOgPng(card, fonts));
}
async function writeOgImages(params) {
  const started = Date.now();
  const manifest = {};
  const diagnostics = [];
  const { config } = params;
  if (config.thumbnails.enabled) {
    const [inter, background, custom, logo] = await Promise.all([
      loadFonts(),
      loadBackground(params),
      loadCustomFont(params),
      publicImage(params, ogLogoPath(config))
    ]);
    for (const diagnostic of [background.diagnostic, custom.diagnostic]) {
      if (diagnostic) {
        diagnostics.push(diagnostic);
      }
    }
    const fonts = custom.font ? [custom.font, ...inter] : inter;
    const style = ogStyle(config, {
      logo,
      background: background.dataUri,
      domain: ogDomain(params.publicOrigin),
      customFont: Boolean(custom.font)
    });
    const now = new Date;
    const ownSiteImage = config.seo.image && isShareableImage(config.seo.image);
    const areas = ownSiteImage ? [] : params.areas;
    const areaCards = [
      ...areas.map((area) => ({ area, segment: "", config })),
      ...(ownSiteImage ? [] : params.translatedUnits ?? []).map((unit) => ({
        area: unit.area,
        segment: unit.segment ? `${unit.segment}/` : "",
        config: localizeSiteConfig(config, unit.language)
      }))
    ];
    await Promise.all(areaCards.map(async ({ area, segment, config: cardConfig }) => {
      const urlPath = `/${OG_IMAGES_DIR}/${segment}${area}.png`;
      const card = ogAreaCard({
        config: cardConfig,
        title: configuredAreaTitle(cardConfig, area),
        section: defaultAreaTitle(cardConfig, area),
        description: cardConfig[area]?.description ?? cardConfig.description,
        style
      });
      await writeCard(params, card, fonts, urlPath);
      manifest[`${segment}${area}`] = urlPath;
    }));
    const avatars = new Map;
    const loadAvatar = (path) => {
      let image = avatars.get(path);
      if (!image) {
        image = publicImage(params, path);
        avatars.set(path, image);
      }
      return image;
    };
    const entryCards = [
      ...params.entries.map((entry) => ({ entry, segment: "", config })),
      ...(params.translations ?? []).map((entry) => ({
        entry,
        segment: `${entry.segment}/`,
        config: localizeSiteConfig(config, entry.language)
      }))
    ];
    await Promise.all(entryCards.map(async ({ entry, segment, config: cardConfig }) => {
      const source = await readFile3(join6(params.workDir, "entries", `${segment}${entry.area}`, `${entry.slug}.${entry.format}`), "utf8");
      const { data } = parseEntryFrontmatter(entry.path, entry.area, source);
      const ownImage = data?.image && isShareableImage(data.image);
      if (!data || ownImage || data.draft && !params.includeDrafts) {
        return;
      }
      const card = ogEntryCard({
        config: cardConfig,
        areaTitle: configuredAreaTitle(cardConfig, entry.area),
        entry: {
          title: data.title,
          description: data.description,
          date: data.date,
          version: "version" in data ? data.version : undefined,
          tags: localizedTagNames(cardConfig, data.tags),
          authors: config.thumbnails.layout !== "default" && "author" in data ? await resolveAuthors(loadAvatar, cardConfig, data.author) : []
        },
        style,
        now
      });
      const urlPath = `/${OG_IMAGES_DIR}/${segment}${entry.area}/${entry.slug}.png`;
      await writeCard(params, card, fonts, urlPath);
      manifest[`${segment}${entry.area}/${entry.slug}`] = urlPath;
    }));
  }
  const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
  await writeFileEnsured(join6(params.workDir, OG_MANIFEST_FILE), `${JSON.stringify(sorted, null, 2)}
`);
  return { manifest: sorted, diagnostics, durationMs: Date.now() - started };
}

// compiler/prepare.ts
import { createHash as createHash3 } from "node:crypto";
import { cp as cp2, mkdir as mkdir5, readFile as readFile6, rm as rm2, stat as stat2 } from "node:fs/promises";
import { dirname as dirname4, join as join11, sep } from "node:path";

// compiler/collect.ts
import { constants } from "node:fs";
import { lstat, open, opendir } from "node:fs/promises";
import { join as join7 } from "node:path";
async function collectSiteSource(siteRoot) {
  const files = [];
  const skippedScripts = [];
  const diagnostics = [];
  let totalBytes = 0;
  let ignoreContent = null;
  try {
    const file = await open(join7(siteRoot, SITE_IGNORE_FILENAME), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stats = await file.stat();
      if (!stats.isFile() || stats.size > SITE_IGNORE_MAX_BYTES) {
        throw new Error(`${SITE_IGNORE_FILENAME} must be a regular file of at most ${SITE_IGNORE_MAX_BYTES / 1024} KB`);
      }
      ignoreContent = await file.readFile("utf8");
    } finally {
      await file.close();
    }
  } catch (error) {
    if (!(error instanceof Error && ("code" in error) && error.code === "ENOENT")) {
      diagnostics.push({
        severity: "error",
        file: SITE_IGNORE_FILENAME,
        code: "ignore_file_invalid",
        message: `Cannot read ${SITE_IGNORE_FILENAME}: ${error instanceof Error ? error.message : String(error)}`
      });
      return { files, skippedScripts, totalBytes, diagnostics, ignoreContent };
    }
  }
  const isIgnored = createSiteIgnore(ignoreContent ?? "");
  async function inspect(relativePath) {
    const name = relativePath.slice(relativePath.lastIndexOf("/") + 1);
    const hidden = relativePath.startsWith(`${SITE_ARD_SOURCE_DIRECTORY}/`) ? !SITE_ARD_SOURCE_PATHS.has(relativePath) : name.startsWith(".") && relativePath !== SITE_ARD_SOURCE_DIRECTORY;
    if (hidden || name === "node_modules") {
      return { kind: "skip" };
    }
    const content = isSiteContentPath(relativePath);
    if (!(content || SITE_SOURCE_SAFE_SEGMENT.test(name))) {
      return { kind: "skip" };
    }
    if (!SITE_SOURCE_SAFE_SEGMENT.test(name)) {
      return {
        kind: "diagnostic",
        diagnostic: {
          severity: "warning",
          file: relativePath,
          code: "unsafe_filename",
          message: "Skipped: file names may only use ASCII letters (a-z, A-Z), digits, spaces and ._-@()+, so rename accented or non-Latin characters"
        }
      };
    }
    const stats = await lstat(join7(siteRoot, relativePath));
    if (isIgnored(stats.isDirectory() ? `${relativePath}/` : relativePath)) {
      return { kind: "skip" };
    }
    if (stats.isSymbolicLink()) {
      return {
        kind: "diagnostic",
        diagnostic: {
          severity: "warning",
          file: relativePath,
          code: "symlink_skipped",
          message: "Skipped: symbolic links are not followed"
        }
      };
    }
    if (stats.isDirectory()) {
      return { kind: "directory", path: relativePath };
    }
    if (stats.isFile() && isSkippedScriptPath(relativePath)) {
      return { kind: "skipped_script", path: relativePath };
    }
    if (!stats.isFile() || !isCollectedSiteSourcePath(relativePath)) {
      return { kind: "skip" };
    }
    if (stats.size > SITE_BUILD_LIMITS.maxSingleFileBytes) {
      return {
        kind: "diagnostic",
        diagnostic: {
          severity: "error",
          file: relativePath,
          code: "file_too_large",
          message: `File is larger than ${SITE_BUILD_LIMITS.maxSingleFileBytes / 1024 / 1024} MB`
        }
      };
    }
    return { kind: "file", file: { path: relativePath, size: stats.size } };
  }
  const directories = [""];
  let stopped = false;
  while (directories.length > 0 && !stopped) {
    const relativeDir = directories.pop() ?? "";
    const directory = await opendir(join7(siteRoot, relativeDir));
    for await (const entry of directory) {
      const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      const result = await inspect(relativePath);
      if (result.kind === "diagnostic") {
        diagnostics.push(result.diagnostic);
        if (result.diagnostic.severity === "error") {
          stopped = true;
          break;
        }
      } else if (result.kind === "directory") {
        directories.push(result.path);
      } else if (result.kind === "skipped_script") {
        skippedScripts.push(result.path);
      } else if (result.kind === "file") {
        if (files.length >= SITE_BUILD_LIMITS.maxSourceFiles) {
          diagnostics.push({
            severity: "error",
            file: null,
            code: "too_many_files",
            message: `The site has more than ${SITE_BUILD_LIMITS.maxSourceFiles} files; the limit is ${SITE_BUILD_LIMITS.maxSourceFiles}`
          });
          stopped = true;
          break;
        }
        if (result.file.size > SITE_BUILD_LIMITS.maxSourceBytes - totalBytes) {
          diagnostics.push({
            severity: "error",
            file: null,
            code: "source_too_large",
            message: `The site source is larger than ${SITE_BUILD_LIMITS.maxSourceBytes / 1024 / 1024} MB; the limit is ${SITE_BUILD_LIMITS.maxSourceBytes / 1024 / 1024} MB`
          });
          stopped = true;
          break;
        }
        totalBytes += result.file.size;
        files.push(result.file);
      }
    }
  }
  files.sort((a, b) => a.path.localeCompare(b.path));
  return { files, skippedScripts, totalBytes, diagnostics, ignoreContent };
}

// compiler/utils/font-fallbacks.ts
import { createHash as createHash2 } from "node:crypto";
import { readFile as readFile4 } from "node:fs/promises";
import { dirname as dirname3, join as join8 } from "node:path";
import { fromBuffer } from "@capsizecss/unpack";

// src/constants/theme.ts
var FONT_DEFAULT_BODY_WEIGHT = 400;
var FONT_DEFAULT_HEADING_WEIGHT = 500;

// src/utils/theme-fonts.ts
function specFaces(spec) {
  const family = spec?.family;
  if (!family) {
    return [];
  }
  return [
    {
      family,
      weight: spec.weight,
      source: spec.source,
      format: spec.format
    },
    ...(spec.faces ?? []).map((face) => ({
      family,
      weight: face.weight,
      style: face.style,
      source: face.source,
      format: face.format ?? spec.format
    }))
  ];
}
function fontRoles(fonts) {
  const body = fonts?.body?.family ? fonts.body : fonts;
  const heading = [fonts?.heading, fonts, fonts?.body].find((spec) => spec?.family);
  return [
    {
      role: "body",
      spec: body,
      weight: fonts?.body?.weight ?? fonts?.weight ?? FONT_DEFAULT_BODY_WEIGHT
    },
    {
      role: "heading",
      spec: heading,
      weight: fonts?.heading?.weight ?? FONT_DEFAULT_HEADING_WEIGHT
    }
  ].flatMap(({ role, spec, weight }) => spec?.family ? [{ role, family: spec.family, weight, faces: specFaces(spec) }] : []);
}
function coversWeight(weight, target) {
  if (weight === undefined) {
    return true;
  }
  const [low = Number.NaN, high = low] = String(weight).trim().split(/\s+/).map(Number);
  return Math.min(low, high) <= target && target <= Math.max(low, high);
}
function uprightFaces(role) {
  return role.faces.filter((face) => face.source && (face.style ?? "normal") === "normal");
}
function roleFace(role) {
  return uprightFaces(role).find((face) => coversWeight(face.weight, role.weight));
}
function metricsFace(role) {
  return roleFace(role) ?? uprightFaces(role)[0];
}
function isSiteFontPath(source) {
  return !/^[a-z][a-z\d+.-]*:|^\/\//i.test(source);
}

// compiler/constants/fonts.ts
var FONT_FALLBACK_LOCAL = "Arial";
var FONT_FALLBACK_METRICS = {
  ascent: 1854,
  descent: -434,
  lineGap: 67,
  unitsPerEm: 2048,
  xWidthAvg: 913
};
var GOOGLE_FONT_FACE_RE = /(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g;

// compiler/utils/font-fallbacks.ts
var metricsCache = new Map;
async function fontMetrics(bytes) {
  const key = createHash2("sha256").update(bytes).digest("hex");
  const cached = metricsCache.get(key);
  if (cached) {
    return cached;
  }
  const { ascent, descent, lineGap, unitsPerEm, xWidthAvg } = await fromBuffer(bytes);
  if (!(unitsPerEm > 0 && xWidthAvg > 0 && ascent > 0)) {
    throw new Error("The font file has no usable metrics");
  }
  const metrics = { ascent, descent, lineGap, unitsPerEm, xWidthAvg };
  metricsCache.set(key, metrics);
  return metrics;
}
function percent(value) {
  return Math.round(value * 1e4) / 100;
}
function fallbackFor(family, metrics) {
  const sizeAdjust = metrics.xWidthAvg / metrics.unitsPerEm / (FONT_FALLBACK_METRICS.xWidthAvg / FONT_FALLBACK_METRICS.unitsPerEm);
  const em = metrics.unitsPerEm * sizeAdjust;
  return {
    family,
    local: FONT_FALLBACK_LOCAL,
    sizeAdjust: percent(sizeAdjust),
    ascentOverride: percent(metrics.ascent / em),
    descentOverride: percent(Math.abs(metrics.descent) / em),
    lineGapOverride: percent(metrics.lineGap / em)
  };
}
function googleFontFile(css, family, weight) {
  const faces = [...css.matchAll(GOOGLE_FONT_FACE_RE)].map(([, subset, body = ""]) => ({
    subset,
    family: /font-family:\s*['"]?([^;'"]+)/.exec(body)?.[1]?.trim(),
    style: /font-style:\s*(\w+)/.exec(body)?.[1] ?? "normal",
    weight: /font-weight:\s*([\d ]+)/.exec(body)?.[1],
    url: /url\(\s*["']?([^\s"')]+)/.exec(body)?.[1]
  })).filter((face) => face.family?.toLowerCase() === family.toLowerCase() && face.style === "normal" && face.url);
  const matching = faces.filter((face) => coversWeight(face.weight, weight));
  const face = matching.find((item) => item.subset === "latin") ?? matching[0] ?? faces.find((item) => item.subset === "latin") ?? faces[0];
  return face?.url;
}
async function roleFontFile(role, params) {
  const face = metricsFace(role);
  if (face?.source) {
    if (!isSiteFontPath(face.source)) {
      return;
    }
    const path = `/${face.source.replace(/[?#].*$/, "").replace(/^\/+/, "")}`;
    if (!params.publicFiles.has(path)) {
      throw new Error(`${face.source} is not a file in public/`);
    }
    return join8(params.siteRoot, "public", path);
  }
  if (role.faces.some((item) => item.source) || !params.stylesheet) {
    return;
  }
  const stylesheet = join8(params.workDir, "site", "public", params.stylesheet);
  const file = googleFontFile(await readFile4(stylesheet, "utf8"), role.family, role.weight);
  return file?.startsWith("./") ? join8(dirname3(stylesheet), file.slice(2)) : undefined;
}
async function siteFontFallbacks(config, params) {
  const result = { fallbacks: [], diagnostics: [] };
  const families = new Set;
  for (const role of fontRoles(config.fonts)) {
    if (families.has(role.family)) {
      continue;
    }
    families.add(role.family);
    try {
      const file = await roleFontFile(role, params);
      if (file) {
        result.fallbacks.push(fallbackFor(role.family, await fontMetrics(await readFile4(file))));
      }
    } catch (error) {
      result.diagnostics.push({
        severity: "warning",
        file: SITE_CONFIG_FILENAME,
        code: "font_fallback",
        message: `Could not measure ${role.family} for its fallback font, so text may shift when it loads. ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }
  return result;
}

// compiler/utils/site-fonts.ts
import { cp, mkdir as mkdir4, mkdtemp, readdir as readdir2, rename, rm } from "node:fs/promises";
import { join as join9 } from "node:path";

// ../../packages/sites-core/src/constants/fonts.ts
var GOOGLE_FONTS_CSS_URL = "https://fonts.googleapis.com/css2";
var GOOGLE_FONTS_LICENSE_URL = "https://raw.githubusercontent.com/google/fonts/main";
var GOOGLE_FONTS_FILE_ORIGIN = "https://fonts.gstatic.com";
var GOOGLE_FONTS_ENDPOINTS = {
  css: GOOGLE_FONTS_CSS_URL,
  files: GOOGLE_FONTS_FILE_ORIGIN,
  licenses: GOOGLE_FONTS_LICENSE_URL
};
var FONT_LICENSE_LOCATIONS = [
  ["ofl", "OFL.txt"],
  ["apache", "LICENSE.txt"],
  ["ufl", "UFL.txt"]
];
var FONT_FETCH_TIMEOUT_MS = 30000;
var FONT_CSS_MAX_BYTES = 1e5;
var FONT_FILE_MAX_BYTES = 5000000;
var FONT_DOWNLOAD_CONCURRENCY = 4;
var FONT_URL_RE = /url\(\s*["']?([^\s"')]+)["']?\s*\)/g;
var FONT_PATH_RE = /^\/s\/[\w/-]+\.(woff2?|ttf|otf)$/;
var FONT_USER_AGENT = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
var FONT_WEIGHT_RANGES = [
  [300, 800],
  [400, 700],
  [400, 400]
];
var FONT_COMMON_WEIGHTS = [300, 400, 500, 600, 700];
var DEFAULT_HEADING_WEIGHT = 600;
var FONT_CACHE_DIR = "font-cache";

// ../../packages/sites-core/src/utils/site-fonts.ts
var encoder = new TextEncoder;
var decoder = new TextDecoder;

class FontRequestError extends Error {
  status;
  constructor(status) {
    super(`Font download failed (${status})`);
    this.status = status;
  }
}
function discreteWeights(weights) {
  return [...new Set(weights)].sort((a, b) => a - b).join(";");
}
function weightCandidates(weights) {
  const explicit = weights.filter((weight) => weight !== undefined);
  if (!weights.includes(undefined)) {
    return [discreteWeights(explicit)];
  }
  const ranges = FONT_WEIGHT_RANGES.map(([min, max]) => {
    const low = Math.min(min, ...explicit);
    const high = Math.max(max, ...explicit);
    return low === high ? `${low}` : `${low}..${high}`;
  });
  return [
    ...new Set([
      ...ranges,
      discreteWeights([...FONT_COMMON_WEIGHTS, ...explicit]),
      discreteWeights([400, ...explicit]),
      "400"
    ])
  ];
}
function headingSpec(fonts) {
  if (fonts?.heading?.family) {
    return fonts.heading;
  }
  return fonts?.family ? fonts : fonts?.body;
}
function requestedWeights(fonts) {
  const headingWeight = fonts?.heading?.weight;
  const uses = [
    {
      spec: fonts?.body?.family ? fonts.body : fonts,
      weights: [fonts?.body?.weight ?? fonts?.weight]
    },
    {
      spec: headingSpec(fonts),
      weights: headingWeight === undefined ? [undefined, DEFAULT_HEADING_WEIGHT] : [headingWeight]
    }
  ];
  const families = new Map;
  for (const { spec, weights } of uses) {
    if (spec?.family && !spec.source && !spec.faces) {
      families.set(spec.family, [
        ...families.get(spec.family) ?? [],
        ...weights
      ]);
    }
  }
  return families;
}
function googleFontsUrl(specs) {
  const url = new URL(GOOGLE_FONTS_CSS_URL);
  for (const [family, spec] of [...specs].sort(([a], [b]) => a.localeCompare(b))) {
    url.searchParams.append("family", `${family}:wght@${spec}`);
  }
  url.searchParams.set("display", "swap");
  return url;
}
function cssRequestUrl(url, endpoints) {
  const target = new URL(endpoints.css);
  target.search = url.search;
  return target.toString();
}
async function shortHash(data) {
  return (await sha256Hex(data)).slice(0, 16);
}
async function fetchFontAsset(url, maxBytes, signal) {
  const timeout = AbortSignal.timeout(FONT_FETCH_TIMEOUT_MS);
  const response = await fetch(url, {
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    headers: { "User-Agent": FONT_USER_AGENT }
  });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new FontRequestError(response.status);
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      size += value.byteLength;
      if (size > maxBytes) {
        throw new Error("Font download exceeded its size limit");
      }
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}
async function firstSupportedSpec(family, options, endpoints, signal) {
  for (const spec of options) {
    try {
      await fetchFontAsset(cssRequestUrl(googleFontsUrl(new Map([[family, spec]])), endpoints), FONT_CSS_MAX_BYTES, signal);
      return spec;
    } catch (error) {
      if (!(error instanceof FontRequestError && error.status === 400)) {
        throw error;
      }
    }
  }
  throw new Error(`Google Fonts has no ${family} in the requested weights`);
}
async function supportedFontsUrl(candidates, endpoints, signal) {
  const specs = await Promise.all(candidates.map(async ([family, options]) => [
    family,
    await firstSupportedSpec(family, options, endpoints, signal)
  ]));
  return googleFontsUrl(new Map(specs));
}
async function fetchFontLicense(family, endpoints, signal) {
  const directory = family.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const [category, name] of FONT_LICENSE_LOCATIONS) {
    try {
      return await fetchFontAsset(`${endpoints.licenses}/${category}/${directory}/${name}`, FONT_CSS_MAX_BYTES, signal);
    } catch {
      signal?.throwIfAborted();
    }
  }
  throw new Error(`Could not retrieve the redistribution license for ${family}`);
}
async function downloadFontFiles(url, families, requireEveryFamily, endpoints, signal) {
  const css = decoder.decode(await fetchFontAsset(cssRequestUrl(url, endpoints), FONT_CSS_MAX_BYTES, signal));
  const urls = [
    ...new Set([...css.matchAll(FONT_URL_RE)].flatMap((match) => match[1] ? [match[1]] : []))
  ];
  if (urls.length === 0) {
    throw new Error("Font stylesheet contains no font files");
  }
  const served = css.toLowerCase();
  if (requireEveryFamily && families.some((family) => !served.includes(`font-family: '${family.toLowerCase()}'`))) {
    throw new FontRequestError(400);
  }
  const sources = urls.map((source) => {
    const parsed = new URL(source);
    if (parsed.origin !== new URL(endpoints.files).origin || parsed.username || parsed.password || parsed.search || parsed.hash || !FONT_PATH_RE.test(parsed.pathname)) {
      throw new Error("Unsupported font file URL");
    }
    return { source, extension: parsed.pathname.split(".").at(-1) };
  });
  const files = [];
  const replacements = new Map;
  const downloads = families.map((family) => async () => {
    const license = await fetchFontLicense(family, endpoints, signal);
    files.push({
      name: `font-license-${await shortHash(license)}.txt`,
      data: license
    });
  });
  downloads.push(...sources.map(({ source, extension }) => async () => {
    const bytes = await fetchFontAsset(source, FONT_FILE_MAX_BYTES, signal);
    const name = `font-${await shortHash(bytes)}.${extension}`;
    files.push({ name, data: bytes });
    replacements.set(source, `./${name}`);
  }));
  const results = await Promise.allSettled(Array.from({ length: FONT_DOWNLOAD_CONCURRENCY }, async () => {
    let download = downloads.shift();
    while (download) {
      signal?.throwIfAborted();
      await download();
      download = downloads.shift();
    }
  }));
  for (const result of results) {
    if (result.status === "rejected") {
      throw result.reason;
    }
  }
  const localCss = css.replace(FONT_URL_RE, (_, source) => `url("${replacements.get(source)}")`);
  if (/https?:\/\//i.test(localCss) || /@import/i.test(localCss)) {
    throw new Error("Unsupported external font stylesheet reference");
  }
  const stylesheet = encoder.encode(localCss);
  files.push({
    name: `fonts-${await shortHash(stylesheet)}.css`,
    data: stylesheet
  });
  return files.sort((a, b) => a.name.localeCompare(b.name));
}
async function planSiteFonts(fonts) {
  const families = requestedWeights(fonts);
  if (families.size === 0) {
    return null;
  }
  const candidates = [...families].map(([family, weights]) => [family, weightCandidates(weights)]);
  const url = googleFontsUrl(new Map(candidates.map(([family, specs]) => [family, specs[0] ?? ""]))).toString();
  return {
    key: await sha256Hex(encoder.encode(url + JSON.stringify(candidates))),
    url,
    families: [...families.keys()],
    candidates
  };
}
async function downloadSiteFonts(plan, { signal, endpoints = GOOGLE_FONTS_ENDPOINTS } = {}) {
  try {
    return await downloadFontFiles(new URL(plan.url), plan.families, true, endpoints, signal);
  } catch (error) {
    if (!(error instanceof FontRequestError && error.status === 400)) {
      throw error;
    }
    return await downloadFontFiles(await supportedFontsUrl(plan.candidates, endpoints, signal), plan.families, false, endpoints, signal);
  }
}

// compiler/utils/site-fonts.ts
async function prepareSiteFonts(config, workDir) {
  let stagingDir;
  let publicDir;
  try {
    const plan = await planSiteFonts(config.fonts);
    if (!plan) {
      return { publicFiles: [], diagnostics: [] };
    }
    const cacheRoot = join9(workDir, FONT_CACHE_DIR);
    const cacheDir = join9(cacheRoot, plan.key);
    const publicPath = `/${SITE_ASSETS_DIR}/fonts/${plan.key}`;
    publicDir = join9(workDir, "site", "public", publicPath);
    if (!await exists(cacheDir)) {
      await mkdir4(cacheRoot, { recursive: true });
      stagingDir = await mkdtemp(join9(cacheRoot, "batch-"));
      for (const file of await downloadSiteFonts(plan)) {
        await writeFileEnsured(join9(stagingDir, file.name), file.data);
      }
      await rename(stagingDir, cacheDir);
      stagingDir = undefined;
    }
    const names = await readdir2(cacheDir);
    const stylesheet = names.find((name) => name.endsWith(".css"));
    if (!stylesheet) {
      throw new Error("Cached font stylesheet is missing");
    }
    await cp(cacheDir, publicDir, { recursive: true });
    return {
      stylesheet: `${publicPath}/${stylesheet}`,
      publicFiles: names.map((name) => `${publicPath}/${name}`),
      diagnostics: []
    };
  } catch (error) {
    await Promise.all([stagingDir, publicDir].filter((path) => path !== undefined).map((path) => rm(path, { recursive: true, force: true })));
    return {
      publicFiles: [],
      diagnostics: [
        {
          severity: "warning",
          file: SITE_CONFIG_FILENAME,
          code: "font_download",
          message: `Could not bundle site fonts; system fonts will be used. ${error instanceof Error ? error.message : String(error)}`
        }
      ]
    };
  }
}

// compiler/utils/translations.ts
import { readFile as readFile5 } from "node:fs/promises";
import { join as join10 } from "node:path";

// src/utils/dates.ts
function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

// compiler/utils/translations.ts
function buildTranslations(validation, config, mounts, includeDrafts) {
  const pages = [];
  for (const translation of validation.translations) {
    const { data } = parseEntryFrontmatter(translation.path, translation.area, validation.outputs.get(translation.path) ?? "");
    if (!data || data.draft && !includeDrafts) {
      continue;
    }
    pages.push({
      area: translation.area,
      slug: translation.slug,
      language: translation.language,
      segment: translation.segment,
      lastModified: isoDate("updated" in data && data.updated ? data.updated : data.date),
      indexable: !(data.draft || data.hidden || ("noindex" in data) && data.noindex),
      hidden: data.hidden
    });
  }
  const mounted = listMountedAreas(mounts);
  const units = mounted.map(({ area, mount }) => ({
    area,
    mount,
    language: siteLanguage(config)
  }));
  for (const language of config.translations) {
    const segment = language.toLowerCase();
    for (const { area, mount } of mounted) {
      if (pages.some((page) => page.area === area && page.segment === segment)) {
        units.push({
          area,
          mount: joinMountPath(mount, segment),
          language,
          segment
        });
      }
    }
  }
  return { units, pages };
}
function translationEntryPath(translation) {
  return `${translation.segment}/${translation.area}/${translation.slug}.${translation.format}`;
}
function translationCoverage(validation, languages) {
  return languages.map((language) => {
    const segment = language.toLowerCase();
    const translated = new Set(validation.translations.filter((translation) => translation.segment === segment).map((translation) => `${translation.area}/${translation.slug}`));
    const missing = validation.entries.map((entry) => `${entry.area}/${entry.slug}`).filter((key) => !translated.has(key));
    const counts = ["blog", "changelog"].map((area) => {
      const total = validation.entries.filter((entry) => entry.area === area).length;
      const done = [...translated].filter((key) => key.startsWith(`${area}/`)).length;
      return total > 0 ? `${area} ${done} of ${total}` : null;
    }).filter(Boolean).join(", ");
    const shown = missing.slice(0, 5).join(", ");
    const more = missing.length > 5 ? ` and ${missing.length - 5} more` : "";
    return `${language}: ${counts}${missing.length > 0 ? ` (not translated: ${shown}${more})` : ""}`;
  });
}
function translationMountConflicts(units, mounts) {
  return units.flatMap((unit) => unit.segment && pathCollidesWithOtherMount(mounts, unit.area, unit.mount) ? [
    {
      severity: "error",
      file: null,
      code: "translation_path_conflict",
      message: `The ${unit.language} translation of the ${unit.area} would be served at ${unit.mount}, which is another section's path. Move that section with "sections" in blog.json.`
    }
  ] : []);
}
async function listedSiteAreas(workDir, entries) {
  const listed = await Promise.all(entries.map(async (entry) => {
    const source = await readFile5(join10(workDir, "entries", entry.area, `${entry.slug}.${entry.format}`), "utf8").catch(() => "");
    const { data } = parseEntryFrontmatter(entry.path, entry.area, source);
    return data && !data.hidden ? entry.area : null;
  }));
  return [...new Set(listed.filter((area) => area !== null))];
}

// compiler/prepare.ts
async function readSiteFiles(siteRoot) {
  const collected = await collectSiteSource(siteRoot);
  if (hasErrors(collected.diagnostics)) {
    return { collected, files: new Map };
  }
  const texts = await Promise.all(collected.files.map((file) => isTextSourceFile(file.path) ? readFile6(join11(siteRoot, file.path), "utf8") : null));
  const files = new Map(collected.files.map((file, index) => [file.path, texts[index] ?? null]));
  for (const path of collected.skippedScripts) {
    files.set(path, null);
  }
  if (collected.ignoreContent !== null) {
    files.set(SITE_IGNORE_FILENAME, collected.ignoreContent);
  }
  return { collected, files };
}
async function prepareSite(params) {
  const { collected, files } = await readSiteFiles(params.siteRoot);
  if (hasErrors(collected.diagnostics)) {
    return {
      validation: {
        ok: false,
        config: null,
        diagnostics: [],
        entries: [],
        translations: [],
        links: [],
        outputs: new Map,
        theme: null
      },
      collectDiagnostics: collected.diagnostics,
      publicFiles: [],
      customScripts: []
    };
  }
  const validation = validateSite({
    files,
    defaultConfig: params.defaultConfig,
    publicOrigin: params.publicOrigin
  });
  const publicFiles = collected.files.filter((file) => file.path.startsWith("public/")).map((file) => file.path.slice("public".length));
  if (!(validation.ok && validation.config)) {
    return {
      validation,
      collectDiagnostics: collected.diagnostics,
      publicFiles,
      customScripts: []
    };
  }
  if (params.incremental) {
    const siteDir = join11(params.workDir, "site");
    const entriesDir = join11(params.workDir, "entries");
    const expected = new Set([
      ...collected.files.map((file) => join11(siteDir, file.path)),
      ...[...validation.outputs.keys()].map((path) => join11(siteDir, path)),
      ...validation.entries.map((entry) => join11(entriesDir, entry.area, `${entry.slug}.${entry.format}`)),
      ...validation.translations.map((translation) => join11(entriesDir, translationEntryPath(translation)))
    ]);
    const staged = [
      ...await listFiles(siteDir).catch(() => []),
      ...await listFiles(entriesDir).catch(() => [])
    ];
    const generated = `${join11(siteDir, "public", "_notra")}${sep}`;
    await Promise.all(staged.filter((path) => !expected.has(path) && !path.startsWith(generated)).map((path) => rm2(path, { force: true })));
    await Promise.all([...expected].map(async (path) => {
      const existing = await stat2(path).catch(() => null);
      if (existing?.isDirectory()) {
        await rm2(path, { recursive: true, force: true });
      }
    }));
  } else {
    await rm2(join11(params.workDir, "site"), { recursive: true, force: true });
    await rm2(join11(params.workDir, "entries"), { recursive: true, force: true });
  }
  const languageDirs = [
    "",
    ...validation.config.translations.map((language) => language.toLowerCase())
  ];
  await Promise.all(languageDirs.flatMap((segment) => SITE_AREAS.map((area) => mkdir5(join11(params.workDir, "entries", segment, area), {
    recursive: true
  }))));
  await Promise.all(collected.files.map(async (file) => {
    const target = join11(params.workDir, "site", file.path);
    const transformed = validation.outputs.get(file.path);
    if (transformed !== undefined) {
      await writeFileEnsured(target, transformed);
      return;
    }
    if (params.incremental) {
      await writeFileEnsured(target, await readFile6(join11(params.siteRoot, file.path)));
    } else {
      await mkdir5(dirname4(target), { recursive: true });
      await cp2(join11(params.siteRoot, file.path), target);
    }
  }));
  await Promise.all([...validation.outputs].filter(([path]) => !files.has(path)).map(([path, source]) => writeFileEnsured(join11(params.workDir, "site", path), source)));
  const themeCss = new Set(validation.theme?.builtin ? [] : validation.theme?.css ?? []);
  const themeFolders = [
    ...siteThemeFolders(collected.files.map((file) => file.path))
  ];
  const imports = (paths) => paths.map((path) => `@import ${JSON.stringify(join11(params.workDir, "site", path))};`).join(`
`);
  const customCss = imports(collected.files.filter((file) => isSiteStylesheet(file.path) && !themeFolders.some((folder) => file.path.startsWith(`${folder}/`))).map((file) => file.path));
  await writeFileEnsured(join11(params.workDir, "custom.css"), `${customCss}
`);
  await writeFileEnsured(join11(params.workDir, "theme.css"), `${imports([...themeCss])}
`);
  await mkdir5(join11(params.workDir, "site", "public", SITE_ASSETS_DIR), {
    recursive: true
  });
  const customScripts = await Promise.all(sortCustomScriptPaths(collected.files.map((file) => file.path)).map(async (path) => {
    const source = await readFile6(join11(params.siteRoot, path));
    const name = path.replace(/\.js$/i, "").replace(/[^A-Za-z0-9_-]+/g, "-");
    const fileName = `custom-${name}.${createHash3("sha256").update(source).digest("hex").slice(0, 10)}.js`;
    await writeFileEnsured(join11(params.workDir, "site", "public", SITE_ASSETS_DIR, fileName), source);
    return { path, fileName };
  }));
  await Promise.all([
    ...validation.entries.map((entry) => writeFileEnsured(join11(params.workDir, "entries", entry.area, `${entry.slug}.${entry.format}`), validation.outputs.get(entry.path) ?? files.get(entry.path) ?? "")),
    ...validation.translations.map((translation) => writeFileEnsured(join11(params.workDir, "entries", translationEntryPath(translation)), validation.outputs.get(translation.path) ?? ""))
  ]);
  const fonts = await prepareSiteFonts(validation.config, params.workDir);
  const fallbacks = await siteFontFallbacks(validation.config, {
    siteRoot: params.siteRoot,
    workDir: params.workDir,
    publicFiles: new Set(publicFiles),
    stylesheet: fonts.stylesheet
  });
  validation.diagnostics.push(...fonts.diagnostics, ...fallbacks.diagnostics);
  return {
    validation,
    collectDiagnostics: collected.diagnostics,
    publicFiles: [...publicFiles, ...fonts.publicFiles],
    customScripts,
    fontStylesheet: fonts.stylesheet,
    fontFallbacks: fallbacks.fallbacks
  };
}

// compiler/utils/astro-log.ts
import { stripVTControlCharacters } from "node:util";
function createAstroLogFilter() {
  const reportedLanguages = new Set;
  return (text) => text.split(`
`).filter((line) => {
    const plain = stripVTControlCharacters(line);
    if (ASTRO_LOG_NOISE.some((pattern) => pattern.test(plain))) {
      return false;
    }
    const language = SHIKI_UNKNOWN_LANGUAGE.exec(plain)?.[1];
    if (language === undefined) {
      return true;
    }
    if (reportedLanguages.has(language)) {
      return false;
    }
    reportedLanguages.add(language);
    return true;
  }).join(`
`);
}

// compiler/utils/changelog-ids.ts
import { SAXParser as SAXParser2 } from "parse5-sax-parser";

// compiler/constants/changelog-ids.ts
var CHANGELOG_ENTRY_ATTRIBUTE = "data-changelog-entry";
var ID_REFERENCE_ATTRIBUTES = [
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
  "for"
];
var FRAGMENT_DIRECTIVE2 = ":~:";

// compiler/utils/changelog-ids.ts
var attributeLocation = (location, name) => "attrs" in location && typeof location.attrs === "object" && location.attrs ? location.attrs[name] : undefined;
var escapeAttribute = (value) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
var decodeFragment2 = (fragment) => {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return fragment;
  }
};
var renamedFragment = (href, renamed) => {
  const directiveAt = href.indexOf(FRAGMENT_DIRECTIVE2);
  const fragment = directiveAt === -1 ? href.slice(1) : href.slice(1, directiveAt);
  const target = renamed.get(decodeFragment2(fragment));
  return target && `#${encodeURIComponent(target)}${directiveAt === -1 ? "" : href.slice(directiveAt)}`;
};
function scopeChangelogIds(html) {
  if (!html.includes(CHANGELOG_ENTRY_ATTRIBUTE)) {
    return html;
  }
  const parser = new SAXParser2({ sourceCodeLocationInfo: true });
  const bodies = [];
  const outside = new Set;
  let current = null;
  let depth = 0;
  parser.on("startTag", (token) => {
    const location = token.sourceCodeLocation;
    if (!current) {
      const entry = token.attrs.find(({ name }) => name === CHANGELOG_ENTRY_ATTRIBUTE);
      if (entry && token.tagName === "div" && !token.selfClosing) {
        current = { anchor: entry.value, ids: [], references: [] };
        bodies.push(current);
        depth = 1;
        return;
      }
      for (const { name, value } of token.attrs) {
        if (name === "id") {
          outside.add(value);
        }
      }
      return;
    }
    if (token.tagName === "div" && !token.selfClosing) {
      depth += 1;
    }
    if (!location) {
      return;
    }
    for (const { name, value } of token.attrs) {
      const at = attributeLocation(location, name);
      if (!at) {
        continue;
      }
      if (name === "id") {
        current.ids.push({ ...at, name, value });
      } else if (name === "href" && value.startsWith("#") || ID_REFERENCE_ATTRIBUTES.includes(name)) {
        current.references.push({ ...at, name, value });
      }
    }
  });
  parser.on("endTag", (token) => {
    if (current && token.tagName === "div") {
      depth -= 1;
      if (depth === 0) {
        current = null;
      }
    }
  });
  parser.end(html);
  const original = new Set(outside);
  for (const body of bodies) {
    for (const { value } of body.ids) {
      original.add(value);
    }
  }
  const seen = new Set(outside);
  const edits = [];
  for (const body of bodies) {
    const own = new Set(body.ids.map(({ value }) => value));
    const renamed = new Map;
    for (const id of own) {
      if (!seen.has(id)) {
        seen.add(id);
        continue;
      }
      const base = `${body.anchor}-${id}`;
      let next = base;
      for (let n = 2;seen.has(next) || original.has(next); n += 1) {
        next = `${base}-${String(n)}`;
      }
      renamed.set(id, next);
      seen.add(next);
    }
    if (renamed.size === 0) {
      continue;
    }
    for (const attribute of body.ids) {
      const next = renamed.get(attribute.value);
      if (next) {
        edits.push({
          startOffset: attribute.startOffset,
          endOffset: attribute.endOffset,
          replacement: `id="${escapeAttribute(next)}"`
        });
      }
    }
    for (const attribute of body.references) {
      const value = attribute.name === "href" ? renamedFragment(attribute.value, renamed) : attribute.value.split(/\s+/).map((id) => renamed.get(id) ?? id).join(" ");
      if (value && value !== attribute.value) {
        edits.push({
          startOffset: attribute.startOffset,
          endOffset: attribute.endOffset,
          replacement: `${attribute.name}="${escapeAttribute(value)}"`
        });
      }
    }
  }
  if (edits.length === 0) {
    return html;
  }
  edits.sort((a, b) => a.startOffset - b.startOffset);
  let result = "";
  let offset = 0;
  for (const edit of edits) {
    result += html.slice(offset, edit.startOffset) + edit.replacement;
    offset = edit.endOffset;
  }
  return result + html.slice(offset);
}

// ../../packages/sites-core/src/constants/hosts.ts
var HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
var SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
var PREVIEW_KEY = /^(?:pr|br|post)-[a-z0-9-]+$/;

// ../../packages/sites-core/src/utils/hosts.ts
function normalizeHostname(input) {
  const host = input.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  if (host.length === 0 || host.length > DNS_HOSTNAME_MAX_LENGTH) {
    return null;
  }
  const labels = host.split(".");
  if (labels.length < 2) {
    return null;
  }
  return labels.every((label) => HOST_LABEL.test(label)) ? host : null;
}
function isValidSiteSlug(slug) {
  return slug.length >= SITE_SLUG_MIN_LENGTH && slug.length <= SITE_SLUG_MAX_LENGTH && SLUG.test(slug) && !slug.includes(SITE_PREVIEW_HOST_SEPARATOR) && !isHostReservedSlug(slug);
}
function isHostReservedSlug(slug) {
  return SITE_RESERVED_SLUGS.has(slug);
}
function parseSiteHost(host, hostingDomain) {
  const hostname = normalizeHostname(host);
  if (!hostname) {
    return null;
  }
  const suffix = `.${hostingDomain}`;
  if (!hostname.endsWith(suffix)) {
    return { kind: "custom", hostname };
  }
  const label = hostname.slice(0, -suffix.length);
  if (label.includes(".")) {
    return null;
  }
  const separator = label.lastIndexOf(SITE_PREVIEW_HOST_SEPARATOR);
  if (separator === -1) {
    return isValidSiteSlug(label) ? { kind: "alias", slug: label } : null;
  }
  const previewKey = label.slice(0, separator);
  const slug = label.slice(separator + SITE_PREVIEW_HOST_SEPARATOR.length);
  if (!(isValidSiteSlug(slug) && PREVIEW_KEY.test(previewKey))) {
    return null;
  }
  return { kind: "preview", slug, previewKey };
}

// compiler/constants/consent.ts
var CONSENT_SITE_COLORS = {
  primary: "var(--primary-button)",
  primaryHover: "color-mix(in oklab, var(--primary-button) 88%, var(--foreground))",
  textOnPrimary: "var(--primary-foreground)",
  surface: "var(--card)",
  surfaceHover: "var(--muted)",
  border: "var(--border)",
  borderHover: "color-mix(in oklab, var(--foreground) 20%, var(--border))",
  text: "var(--foreground)",
  textMuted: "var(--muted-foreground)",
  overlay: "color-mix(in oklab, var(--background) 60%, transparent)",
  switchTrack: "color-mix(in oklab, var(--foreground) 15%, var(--muted))",
  switchTrackActive: "var(--primary-button)",
  switchThumb: "var(--card)"
};
var CONSENT_RADII = {
  none: { sm: "0", md: "0", lg: "0" },
  small: { sm: "0.25rem", md: "0.375rem", lg: "0.5rem" },
  medium: { sm: "0.375rem", md: "0.5rem", lg: "0.75rem" },
  large: { sm: "0.5rem", md: "0.75rem", lg: "1rem" }
};
var CONSENT_SHADOWS = {
  sm: "0 1px 2px color-mix(in oklab, black 6%, transparent)",
  md: "0 2px 8px color-mix(in oklab, black 8%, transparent)",
  lg: "0 8px 24px color-mix(in oklab, black 10%, transparent)"
};
var DATABUDDY_CONNECTION_KEYS = new Set([
  "clientId",
  "scriptUrl",
  "apiUrl",
  "replay"
]);

// compiler/utils/consent.ts
function consentAnalytics({
  capless,
  databuddy,
  datafast,
  ga4,
  onedollarstats,
  plausible,
  posthog,
  rybbit,
  simpleAnalytics,
  umami
}) {
  const databuddyConfig = databuddy && {
    clientId: databuddy.clientId,
    scriptUrl: databuddy.scriptUrl,
    apiUrl: databuddy.apiUrl,
    replay: databuddy.replay,
    options: Object.fromEntries(Object.entries(databuddy).filter(([key]) => !DATABUDDY_CONNECTION_KEYS.has(key)))
  };
  return {
    capless: capless && { key: capless.key, scriptUrl: CAPLESS_SCRIPT_URL },
    databuddy: databuddyConfig,
    datafast: datafast && datafastScript(datafast),
    gtag: ga4 && { id: ga4.measurementId },
    onedollarstats: onedollarstats && oneDollarStatsScript(onedollarstats),
    posthog: posthog && {
      id: posthog.apiKey,
      apiHost: posthog.apiHost ?? POSTHOG_DEFAULT_API_HOST,
      disableSessionRecording: posthog.sessionRecording === false
    },
    plausible: plausible && {
      domain: plausible.domain,
      scriptUrl: plausible.server ? `https://${plausible.server}/js/script.js` : undefined
    },
    rybbit: rybbit && rybbitScript(rybbit),
    simpleAnalytics: simpleAnalytics && simpleAnalyticsScript(simpleAnalytics),
    umami: umami && {
      websiteId: umami.websiteId,
      scriptUrl: umami.scriptUrl,
      hostUrl: umami.hostUrl
    }
  };
}
function isC15tLocale(language) {
  return C15T_LOCALES.includes(language);
}
function consentLocale(config) {
  const forced = config.integrations.c15t?.locale;
  if (forced || !config.language) {
    return forced;
  }
  const base = new Intl.Locale(config.language).language;
  return isC15tLocale(base) ? base : undefined;
}
function onHostingDomain(publicOrigin, hostingDomain) {
  return hostingDomain !== undefined && `.${new URL(publicOrigin).hostname}`.endsWith(`.${hostingDomain}`);
}
function siteConsent(config, customScripts, analytics, dev, publicOrigin, hostingDomain) {
  const { c15t } = config.integrations;
  if (!c15t) {
    return null;
  }
  const gated = c15t.scripts ?? {};
  const locale = consentLocale(config);
  const crossSubdomain = c15t.crossSubdomain && !onHostingDomain(publicOrigin, hostingDomain);
  return {
    backendURL: analytics ? c15t.backendURL : null,
    devTools: dev && c15t.devTools,
    hideBranding: c15t.hideBranding ?? false,
    analytics: analytics && analyticsGatedByConsent(config.integrations) ? consentAnalytics(config.integrations) : null,
    scripts: customScripts.flatMap((script) => {
      const category = gated[script.path];
      return category ? [{ fileName: script.fileName, category }] : [];
    }),
    options: {
      ui: "react",
      colorScheme: "none",
      consentCategories: analytics ? [C15T_ANALYTICS_CATEGORY] : undefined,
      presentation: { prompt: c15t.prompt, preferences: c15t.preferences },
      legalLinks: c15t.legalLinks,
      i18n: locale ? { locale, detectLanguage: false } : undefined,
      storageConfig: {
        defaultDomain: crossSubdomain ? `.${new URL(publicOrigin).hostname.split(".").slice(-2).join(".")}` : undefined,
        defaultExpiryDays: c15t.expiryDays,
        storageKey: crossSubdomain || !publicOrigin.startsWith("https:") ? undefined : C15T_HOST_STORAGE_KEY
      },
      disableAnimation: c15t.disableAnimation,
      theme: {
        colors: { ...CONSENT_SITE_COLORS, ...c15t.theme?.colors },
        dark: { ...CONSENT_SITE_COLORS, ...c15t.theme?.dark },
        typography: { fontFamily: "var(--font-body)" },
        radius: CONSENT_RADII[c15t.theme?.radius ?? "medium"],
        shadows: CONSENT_SHADOWS
      }
    }
  };
}
function consentDiagnostics(config, customScripts, publicOrigin, hostingDomain) {
  const paths = new Set(customScripts.map((script) => script.path));
  const diagnostics = Object.keys(config.integrations.c15t?.scripts ?? {}).filter((path) => !paths.has(path)).map((path) => ({
    severity: "error",
    file: "blog.json",
    code: "consent_script_missing",
    message: `integrations.c15t.scripts lists ${path}, but there is no custom script at that path. Only script.js and files in scripts/ are custom scripts.`
  }));
  if (config.integrations.c15t?.crossSubdomain && hostingDomain && parseSiteHost(new URL(publicOrigin).hostname, hostingDomain)?.kind === "alias") {
    diagnostics.push({
      severity: "warning",
      file: "blog.json",
      code: "consent_cross_subdomain_ignored",
      message: `integrations.c15t.crossSubdomain only applies on your own domain. On ${hostingDomain} the consent choice stays on this site's host, so other sites there can't read or change it.`
    });
  }
  const datafastDomain = config.integrations.datafast?.domain;
  if (datafastDomain && hostingDomain && `.${hostingDomain}`.endsWith(`.${datafastDomain}`)) {
    diagnostics.push({
      severity: "error",
      file: "blog.json",
      code: "datafast_domain_hosting",
      message: `integrations.datafast.domain can't be ${datafastDomain}, because DataFast would set its visitor cookies for every site on ${hostingDomain}. Use the domain you added in DataFast, like acme.com.`
    });
  }
  return diagnostics;
}

// compiler/utils/entry-inventory.ts
function item(page, fields) {
  return {
    ...fields,
    path: page.path,
    title: page.title,
    date: page.date,
    hidden: page.hidden === true,
    indexable: page.indexable
  };
}
function entryInventory(params) {
  const pages = new Map([...params.areas, ...params.translatedAreas].flatMap((area) => area.entries.filter((page) => {
    const redirect = matchRedirect(params.redirects, page.path, params.origin);
    return !redirect || redirect.loops;
  }).map((page) => [page.path, page])));
  const items = [];
  for (const entry of params.entries) {
    const mount = params.mounts[entry.area];
    const page = mount ? pages.get(joinMountPath(mount, entry.slug)) : null;
    if (page) {
      items.push({
        ...item(page, {
          area: entry.area,
          locale: params.language,
          sourcePath: entry.path
        }),
        ...page.notraId ? { notraId: page.notraId } : {}
      });
    }
  }
  for (const translation of params.translations) {
    const mount = params.mounts[translation.area];
    const page = mount ? pages.get(joinMountPath(mount, `${translation.segment}/${translation.slug}`)) : null;
    if (mount && page) {
      items.push(item(page, {
        area: translation.area,
        locale: translation.language,
        sourcePath: translation.path,
        translationOf: joinMountPath(mount, translation.slug)
      }));
    }
  }
  return items;
}

// compiler/utils/head-scripts.ts
function siteHeadScripts(config, mount, customScripts, analytics, hostingDomain) {
  const gated = config.integrations.c15t?.scripts ?? {};
  return [
    ...analytics && !analyticsGatedByConsent(config.integrations) ? integrationHeadScripts(config.integrations, hostingDomain) : [],
    ...customScripts.filter((script) => !gated[script.path]).map((script) => ({
      kind: "external",
      src: joinMountPath(mount, `${SITE_ASSETS_DIR}/${script.fileName}`),
      attributes: { defer: true }
    }))
  ];
}

// compiler/utils/html-ids.ts
import { SAXParser as SAXParser3 } from "parse5-sax-parser";

// compiler/constants/html-ids.ts
var CLIENT_ONLY_ISLAND = 'client="only"';

// compiler/utils/html-ids.ts
function htmlIds(html) {
  if (html.includes(CLIENT_ONLY_ISLAND)) {
    return null;
  }
  const ids = new Set;
  const parser = new SAXParser3;
  let templates = 0;
  parser.on("startTag", (token) => {
    if (templates === 0) {
      for (const { name, value } of token.attrs) {
        if (name === "id" || name === "name" && token.tagName === "a") {
          ids.add(value);
        }
      }
    }
    if (token.tagName === "template" && !token.selfClosing) {
      templates += 1;
    }
  });
  parser.on("endTag", (token) => {
    if (token.tagName === "template" && templates > 0) {
      templates -= 1;
    }
  });
  parser.end(html);
  return ids;
}

// compiler/utils/img-alt.ts
import { SAXParser as SAXParser4 } from "parse5-sax-parser";
var attributeLocation2 = (location, name) => "attrs" in location && typeof location.attrs === "object" && location.attrs ? location.attrs[name] : undefined;
function quoteImageAlts(html) {
  if (!/<img[\s/>]/i.test(html)) {
    return html;
  }
  const parser = new SAXParser4({ sourceCodeLocationInfo: true });
  const edits = [];
  parser.on("startTag", (token) => {
    const location = token.sourceCodeLocation;
    if (token.tagName !== "img" || !location) {
      return;
    }
    const alt = attributeLocation2(location, "alt");
    if (!alt) {
      const at = location.startOffset + "<img".length;
      edits.push({ startOffset: at, endOffset: at, replacement: ' alt=""' });
      return;
    }
    if (!html.slice(alt.startOffset, alt.endOffset).includes("=")) {
      edits.push({
        startOffset: alt.startOffset,
        endOffset: alt.endOffset,
        replacement: 'alt=""'
      });
    }
  });
  parser.end(html);
  let result = "";
  let offset = 0;
  for (const edit of edits) {
    result += html.slice(offset, edit.startOffset) + edit.replacement;
    offset = edit.endOffset;
  }
  return result + html.slice(offset);
}

// compiler/utils/inline-scripts.ts
import { createHash as createHash4 } from "node:crypto";

// compiler/constants/inline-scripts.ts
var SCRIPT_ELEMENT = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
var SRC_ATTRIBUTE = /(?:^|\s)src\s*=/i;
var TYPE_ATTRIBUTE = /(?:^|\s)type\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i;
var EXECUTABLE_SCRIPT_TYPES = new Set([
  "",
  "module",
  "text/javascript",
  "application/javascript"
]);

// compiler/utils/inline-scripts.ts
function inlineScriptHashes(html) {
  const hashes = [];
  for (const [, attributes = "", body = ""] of html.matchAll(SCRIPT_ELEMENT)) {
    if (SRC_ATTRIBUTE.test(attributes) || body === "") {
      continue;
    }
    const type = TYPE_ATTRIBUTE.exec(attributes);
    const typeValue = (type?.[1] ?? type?.[2] ?? type?.[3] ?? "").trim().toLowerCase();
    if (!EXECUTABLE_SCRIPT_TYPES.has(typeValue)) {
      continue;
    }
    const text = body.replaceAll(`\r
`, `
`).replaceAll("\r", `
`);
    hashes.push(createHash4("sha256").update(text, "utf8").digest("base64"));
  }
  return hashes;
}

// compiler/utils/nested-links.ts
import { SAXParser as SAXParser5 } from "parse5-sax-parser";
function unnestLinks(html) {
  if (!/<a(?:\s|\/|>)/i.test(html)) {
    return html;
  }
  const parser = new SAXParser5({ sourceCodeLocationInfo: true });
  const dropped = [];
  const edits = [];
  parser.on("startTag", (token) => {
    if (token.tagName !== "a") {
      return;
    }
    const inner = dropped.length > 0;
    dropped.push(inner);
    if (inner && token.sourceCodeLocation) {
      edits.push({ ...token.sourceCodeLocation, replacement: "<span>" });
    }
  });
  parser.on("endTag", (token) => {
    if (token.tagName === "a" && dropped.pop() && token.sourceCodeLocation) {
      edits.push({ ...token.sourceCodeLocation, replacement: "</span>" });
    }
  });
  parser.end(html);
  let result = "";
  let offset = 0;
  for (const edit of edits) {
    result += html.slice(offset, edit.startOffset) + edit.replacement;
    offset = edit.endOffset;
  }
  return result + html.slice(offset);
}

// ../../packages/sites-core/src/constants/newsletter-copy.ts
var NEWSLETTER_VISITOR_COPY = {
  en: {
    heading: "Get new posts by email",
    text: "Unsubscribe anytime.",
    emailLabel: "Your email address",
    subscribe: "Subscribe",
    sent: "Almost done! Confirm with the link we just emailed you.",
    invalid: "Enter a valid email address.",
    limited: "Too many attempts. Try again in a few minutes.",
    unavailable: "Signing up isn't possible right now.",
    error: "That didn't work. Please try again later.",
    back: "Back to the site",
    confirmTitle: "Confirm your subscription",
    confirmText: "Get new posts from {site} by email.",
    confirmButton: "Confirm subscription",
    confirmed: "New posts will arrive by email.",
    expired: "Sign up again to get a new one.",
    confirmedTitle: "You're subscribed",
    expiredTitle: "This link has expired"
  },
  de: {
    heading: "Neue Beiträge per E-Mail",
    text: "Abmeldung jederzeit möglich.",
    emailLabel: "Deine E-Mail-Adresse",
    subscribe: "Abonnieren",
    sent: "Fast geschafft! Bestätige deine Anmeldung über den Link in der E-Mail an dich.",
    invalid: "Bitte gib eine gültige E-Mail-Adresse ein.",
    limited: "Zu viele Versuche. Versuch es in ein paar Minuten noch mal.",
    unavailable: "Anmeldung gerade nicht möglich.",
    error: "Das hat leider nicht geklappt. Bitte versuch es später noch einmal.",
    back: "Zurück zur Seite",
    confirmTitle: "Anmeldung bestätigen",
    confirmText: "Neue Beiträge von {site} per E-Mail bekommen.",
    confirmButton: "Anmeldung bestätigen",
    confirmed: "Neue Beiträge kommen ab jetzt per E-Mail.",
    expired: "Melde dich noch einmal an, um einen neuen zu bekommen.",
    confirmedTitle: "Du bist angemeldet",
    expiredTitle: "Dieser Link ist abgelaufen"
  },
  es: {
    heading: "Recibe las nuevas publicaciones por correo",
    text: "Puedes darte de baja cuando quieras.",
    emailLabel: "Tu correo electrónico",
    subscribe: "Suscribirme",
    sent: "¡Casi listo! Confirma con el enlace que acabamos de enviarte.",
    invalid: "Introduce un correo electrónico válido.",
    limited: "Demasiados intentos. Vuelve a intentarlo en unos minutos.",
    unavailable: "Ahora mismo no es posible suscribirse.",
    error: "No ha funcionado. Inténtalo de nuevo más tarde.",
    back: "Volver al sitio",
    confirmTitle: "Confirma tu suscripción",
    confirmText: "Recibe por correo las nuevas publicaciones de {site}.",
    confirmButton: "Confirmar suscripción",
    confirmed: "Recibirás las nuevas publicaciones por correo.",
    expired: "Vuelve a suscribirte para recibir uno nuevo.",
    confirmedTitle: "Suscripción confirmada",
    expiredTitle: "Este enlace ha caducado"
  },
  fr: {
    heading: "Recevoir les nouveaux articles par e-mail",
    text: "Désinscription à tout moment.",
    emailLabel: "Ton adresse e-mail",
    subscribe: "S'abonner",
    sent: "Presque fini ! Confirme avec le lien qu'on vient de t'envoyer.",
    invalid: "Saisis une adresse e-mail valide.",
    limited: "Trop de tentatives. Réessaie dans quelques minutes.",
    unavailable: "L'inscription n'est pas possible pour le moment.",
    error: "Ça n'a pas marché. Réessaie plus tard.",
    back: "Retour au site",
    confirmTitle: "Confirme ton inscription",
    confirmText: "Recevoir les nouveaux articles de {site} par e-mail.",
    confirmButton: "Confirmer l'inscription",
    confirmed: "Tu recevras les nouveaux articles par e-mail.",
    expired: "Inscris-toi à nouveau pour en recevoir un autre.",
    confirmedTitle: "Inscription confirmée",
    expiredTitle: "Ce lien a expiré"
  },
  it: {
    heading: "Ricevi i nuovi articoli via email",
    text: "Puoi annullare l'iscrizione quando vuoi.",
    emailLabel: "Il tuo indirizzo email",
    subscribe: "Iscriviti",
    sent: "Quasi fatto! Conferma con il link che ti abbiamo appena inviato.",
    invalid: "Inserisci un indirizzo email valido.",
    limited: "Troppi tentativi. Riprova tra qualche minuto.",
    unavailable: "Al momento non è possibile iscriversi.",
    error: "Non ha funzionato. Riprova più tardi.",
    back: "Torna al sito",
    confirmTitle: "Conferma la tua iscrizione",
    confirmText: "Ricevi via email i nuovi articoli di {site}.",
    confirmButton: "Conferma iscrizione",
    confirmed: "Riceverai i nuovi articoli via email.",
    expired: "Iscriviti di nuovo per riceverne un altro.",
    confirmedTitle: "Iscrizione confermata",
    expiredTitle: "Questo link è scaduto"
  },
  nl: {
    heading: "Nieuwe berichten per e-mail",
    text: "Altijd af te melden.",
    emailLabel: "Je e-mailadres",
    subscribe: "Inschrijven",
    sent: "Bijna klaar! Bevestig via de link die we je net hebben gemaild.",
    invalid: "Vul een geldig e-mailadres in.",
    limited: "Te veel pogingen. Probeer het over een paar minuten opnieuw.",
    unavailable: "Inschrijven is nu niet mogelijk.",
    error: "Dat is niet gelukt. Probeer het later opnieuw.",
    back: "Terug naar de site",
    confirmTitle: "Bevestig je inschrijving",
    confirmText: "Ontvang nieuwe berichten van {site} per e-mail.",
    confirmButton: "Inschrijving bevestigen",
    confirmed: "Nieuwe berichten komen voortaan per e-mail.",
    expired: "Schrijf je opnieuw in om een nieuwe te krijgen.",
    confirmedTitle: "Je bent ingeschreven",
    expiredTitle: "Deze link is verlopen"
  },
  pt: {
    heading: "Receba os novos posts por e-mail",
    text: "Cancele quando quiser.",
    emailLabel: "Seu e-mail",
    subscribe: "Inscrever-se",
    sent: "Quase lá! Confirme pelo link que acabamos de enviar.",
    invalid: "Digite um e-mail válido.",
    limited: "Muitas tentativas. Tente de novo em alguns minutos.",
    unavailable: "Não é possível se inscrever agora.",
    error: "Não deu certo. Tente de novo mais tarde.",
    back: "Voltar ao site",
    confirmTitle: "Confirme sua inscrição",
    confirmText: "Receba por e-mail os novos posts de {site}.",
    confirmButton: "Confirmar inscrição",
    confirmed: "Você receberá os novos posts por e-mail.",
    expired: "Inscreva-se de novo para receber outro.",
    confirmedTitle: "Inscrição confirmada",
    expiredTitle: "Este link expirou"
  }
};

// ../../packages/sites-core/src/utils/newsletter.ts
function newsletterLanguage(value) {
  const base = typeof value === "string" ? value.toLowerCase().split("-")[0] ?? "" : "";
  return NEWSLETTER_LANGUAGES.includes(base) ? base : "en";
}

// compiler/utils/newsletter.ts
function newsletterForm(enabled, mount, siteLanguage, translated) {
  if (!enabled || translated) {
    return;
  }
  const language = newsletterLanguage(siteLanguage);
  const copy = NEWSLETTER_VISITOR_COPY[language];
  return {
    action: joinMountPath(mount, SITE_NEWSLETTER_FILE),
    language,
    honeypot: NEWSLETTER_HONEYPOT_FIELD,
    emailMaxLength: NEWSLETTER_EMAIL_MAX_LENGTH,
    heading: copy.heading,
    text: copy.text,
    emailLabel: copy.emailLabel,
    subscribe: copy.subscribe,
    messages: {
      sent: copy.sent,
      invalid: copy.invalid,
      limited: copy.limited,
      unavailable: copy.unavailable,
      error: copy.error
    }
  };
}
function newsletterManifest(enabled, siteLanguage, areas) {
  if (!enabled) {
    return;
  }
  const entries = areas.flatMap((area) => area.entries.filter((entry) => entry.newsletter && entry.path.length <= SITE_NEWSLETTER_FIELD_MAX_LENGTH).map((entry) => ({
    area: area.area,
    path: entry.path,
    title: entry.title.slice(0, 500),
    date: entry.date,
    ...entry.description || entry.summary ? {
      summary: (entry.description ?? entry.summary ?? "").slice(0, 1000)
    } : {},
    ...entry.image && entry.image.length <= SITE_NEWSLETTER_FIELD_MAX_LENGTH ? { image: entry.image } : {}
  }))).sort((a, b) => b.date.localeCompare(a.date)).slice(0, SITE_BUILD_LIMITS.maxOutputFiles);
  const earlier = entries.slice(SITE_NEWSLETTER_MAX_ENTRIES).map(({ area, path, title, date }) => ({ area, path, title, date }));
  return {
    language: newsletterLanguage(siteLanguage),
    entries: entries.slice(0, SITE_NEWSLETTER_MAX_ENTRIES),
    ...earlier.length > 0 ? { earlier } : {}
  };
}

// compiler/utils/og-image-area.ts
function ogImageArea(relativePath) {
  if (!relativePath.startsWith(`${OG_IMAGES_DIR}/`)) {
    return null;
  }
  for (const part of relativePath.slice(OG_IMAGES_DIR.length + 1).split("/")) {
    const name = part.replace(/\.png$/, "");
    const area = SITE_AREAS.find((candidate) => candidate === name);
    if (area) {
      return area;
    }
  }
  return null;
}

// compiler/utils/page-title.ts
import { SAXParser as SAXParser6 } from "parse5-sax-parser";

// compiler/constants/page-title.ts
var PAGE_TITLE_ID = "page-title";
var CUSTOM_REGION_ATTRIBUTES = ["data-slot", "data-custom-chrome"];

// compiler/utils/page-title.ts
function demoteThemeTitle(html) {
  if (!html.includes(`id="${PAGE_TITLE_ID}"`) || !CUSTOM_REGION_ATTRIBUTES.some((name) => html.includes(name))) {
    return html;
  }
  const parser = new SAXParser6({ sourceCodeLocationInfo: true });
  const edits = [];
  let customDepth = 0;
  let templateDepth = 0;
  let customHeading = false;
  let inThemeTitle = false;
  parser.on("startTag", (token) => {
    if (token.tagName === "template" && !token.selfClosing) {
      templateDepth += 1;
    }
    if (token.tagName === "div" && !token.selfClosing) {
      if (customDepth > 0) {
        customDepth += 1;
      } else if (token.attrs.some(({ name }) => CUSTOM_REGION_ATTRIBUTES.includes(name))) {
        customDepth = 1;
      }
    }
    if (token.tagName !== "h1" || templateDepth > 0) {
      return;
    }
    if (customDepth > 0) {
      customHeading = true;
      return;
    }
    const isThemeTitle = token.attrs.some(({ name, value }) => name === "id" && value === PAGE_TITLE_ID);
    if (isThemeTitle && token.sourceCodeLocation && edits.length === 0) {
      const { startOffset, endOffset } = token.sourceCodeLocation;
      edits.push({
        startOffset,
        endOffset,
        replacement: `<div${html.slice(startOffset + 3, endOffset)}`
      });
      inThemeTitle = true;
    }
  });
  parser.on("endTag", (token) => {
    if (token.tagName === "template" && templateDepth > 0) {
      templateDepth -= 1;
    }
    if (token.tagName === "div" && customDepth > 0) {
      customDepth -= 1;
    }
    if (token.tagName === "h1" && inThemeTitle && token.sourceCodeLocation) {
      edits.push({ ...token.sourceCodeLocation, replacement: "</div>" });
      inThemeTitle = false;
    }
  });
  parser.end(html);
  if (!customHeading || edits.length !== 2) {
    return html;
  }
  let result = "";
  let offset = 0;
  for (const edit of edits) {
    result += html.slice(offset, edit.startOffset) + edit.replacement;
    offset = edit.endOffset;
  }
  return result + html.slice(offset);
}

// compiler/utils/react.ts
function hasReactComponents(outputs) {
  return [...outputs.keys()].some((path) => /\.jsx?$/i.test(path) && !path.startsWith("public/") && !isCustomScriptPath(path));
}

// compiler/utils/work-lock.ts
import { randomUUID } from "node:crypto";
import { link, mkdir as mkdir6, readFile as readFile7, rm as rm3, writeFile as writeFile4 } from "node:fs/promises";
import { dirname as dirname5 } from "node:path";

// compiler/utils/usage-error.ts
class UsageError extends Error {
  name = "UsageError";
}

// compiler/utils/work-lock.ts
function isRunning(pid) {
  if (!(Number.isInteger(pid) && pid > 0)) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}
async function publish(path) {
  const token = `${process.pid} ${randomUUID()}`;
  const draft = `${path}.${process.pid}.${randomUUID()}`;
  await writeFile4(draft, token);
  try {
    await link(draft, path);
    return token;
  } catch (error) {
    if (error.code === "EEXIST") {
      return null;
    }
    throw error;
  } finally {
    await rm3(draft, { force: true });
  }
}
async function ownerOf(path) {
  const token = await readFile7(path, "utf8").catch(() => null);
  if (token === null) {
    return null;
  }
  return { pid: Number(token.split(" ")[0]), token };
}
async function removeIfStill(path, token) {
  if ((await ownerOf(path))?.token === token) {
    await rm3(path, { force: true });
  }
}
async function clearStale(lockPath, stale) {
  const guard = `${lockPath}.takeover`;
  const guardToken = await publish(guard);
  if (guardToken === null) {
    const holder = await ownerOf(guard);
    if (holder && !isRunning(holder.pid)) {
      await removeIfStill(guard, holder.token);
    }
    return;
  }
  try {
    await removeIfStill(lockPath, stale.token);
  } finally {
    await removeIfStill(guard, guardToken);
  }
}
async function lockWorkDir(lockPath) {
  await mkdir6(dirname5(lockPath), { recursive: true });
  for (let attempt = 0;attempt < 5; attempt += 1) {
    const token = await publish(lockPath);
    if (token !== null) {
      return () => removeIfStill(lockPath, token);
    }
    const owner = await ownerOf(lockPath);
    if (owner && isRunning(owner.pid)) {
      throw new UsageError(`Another Notra Sites build (process ${owner.pid}) is running with this toolchain. Wait for it to finish, then build again. If none is running, delete ${lockPath}.`);
    }
    if (owner) {
      await clearStale(lockPath, owner);
    }
  }
  throw new UsageError(`Couldn't lock the build folder. Try the build again, or delete ${lockPath} if no build is running.`);
}

// compiler/build.ts
function astroBin(toolchainRoot) {
  const require2 = createRequire2(join12(toolchainRoot, "package.json"));
  const packageJsonPath = require2.resolve("astro/package.json");
  const packageJson = require2(packageJsonPath);
  const bin = typeof packageJson.bin === "string" ? packageJson.bin : packageJson.bin.astro;
  return resolve2(dirname6(packageJsonPath), bin ?? "astro.js");
}
function runAstro(toolchainRoot, command, paramsPath, extraArgs = [], onOutput = (chunk) => process.stderr.write(chunk)) {
  return new Promise((resolvePromise, reject) => {
    const args = command === "stop" ? ["dev", "stop"] : [command];
    const child = spawn(process.execPath, [astroBin(toolchainRoot), ...args, "--root", toolchainRoot, ...extraArgs], {
      cwd: toolchainRoot,
      env: {
        ...process.env,
        NOTRA_BUILD_PARAMS: paramsPath,
        ASTRO_TELEMETRY_DISABLED: "1"
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    const filterOutput = createAstroLogFilter();
    const forward = (chunk) => {
      const text = filterOutput(chunk.toString());
      if (text.trim()) {
        onOutput(text);
      }
    };
    child.stdout.on("data", forward);
    child.stderr.on("data", forward);
    child.on("error", reject);
    child.on("close", (code) => resolvePromise(code ?? 1));
  });
}
async function writeBuildParams(path, params) {
  await writeFile5(path, JSON.stringify(params));
}
function failedBuild(diagnostics, areas = []) {
  return {
    ok: false,
    diagnostics,
    areas,
    fileCount: 0,
    totalBytes: 0,
    redirects: [],
    contentSecurityPolicy: null
  };
}
async function buildSite(options) {
  if (options.workDir) {
    return buildInWorkDir(options, options.workDir);
  }
  const workDir = join12(options.toolchainRoot, ".notra", "work");
  const unlock = await lockWorkDir(`${workDir}.lock`);
  try {
    return await buildInWorkDir(options, workDir);
  } finally {
    await unlock();
  }
}
async function buildInWorkDir(options, workDir) {
  const mounts = normalizeSiteMounts(options.target.mounts);
  const prepared = await prepareSite({
    siteRoot: options.siteRoot,
    workDir,
    defaultConfig: options.target.defaultConfig,
    publicOrigin: options.target.assetOrigin ?? options.target.publicOrigin
  });
  const diagnostics = [
    ...prepared.collectDiagnostics,
    ...prepared.validation.diagnostics
  ];
  const config = prepared.validation.config;
  const publicOrigin = new URL(options.target.publicOrigin).origin;
  const assetOrigin = options.target.assetOrigin ? new URL(options.target.assetOrigin).origin : publicOrigin;
  const { hostingDomain } = options.target;
  if (config) {
    diagnostics.push(...consentDiagnostics(config, prepared.customScripts, publicOrigin, hostingDomain));
  }
  if (hasErrors(diagnostics) || !(prepared.validation.ok && config)) {
    return failedBuild(diagnostics);
  }
  const translations = buildTranslations(prepared.validation, config, mounts, options.target.includeDrafts);
  const mountConflicts = translationMountConflicts(translations.units, mounts);
  if (mountConflicts.length > 0) {
    return failedBuild([...diagnostics, ...mountConflicts]);
  }
  const ogImages = await writeOgImages({
    workDir,
    config,
    entries: prepared.validation.entries,
    publicFiles: prepared.publicFiles,
    includeDrafts: options.target.includeDrafts,
    publicOrigin: options.target.publicOrigin,
    areas: listMountedAreas(mounts).map(({ area }) => area),
    translations: prepared.validation.translations,
    translatedUnits: translations.units.filter((unit) => unit.segment)
  });
  diagnostics.push(...ogImages.diagnostics);
  const ogImagePaths = Object.values(ogImages.manifest);
  if (ogImagePaths.length > 0) {
    process.stderr.write(`Generated ${ogImagePaths.length} share images in ${ogImages.durationMs} ms
`);
  }
  const publicFileList = [...prepared.publicFiles, ...ogImagePaths];
  await rm4(join12(workDir, "out"), { recursive: true, force: true });
  await rm4(join12(workDir, "cache"), { recursive: true, force: true });
  await rm4(options.outDir, { recursive: true, force: true });
  await mkdir7(options.outDir, { recursive: true });
  const publicFiles = new Set(publicFileList);
  const areas = [];
  const areaPages = [];
  const translatedAreaPages = [];
  const pageHtml = new Map;
  const consent = siteConsent(config, prepared.customScripts, options.target.analytics, false, publicOrigin, hostingDomain);
  for (const unit of translations.units) {
    const { area, mount, segment } = unit;
    const unitConfig = segment ? localizeSiteConfig(config, unit.language) : config;
    const assetMount = segment ? mounts[area] ?? mount : mount;
    const label = segment ? `${area} in ${unit.language}` : area;
    const unitConsent = segment ? siteConsent(unitConfig, prepared.customScripts, options.target.analytics, false, publicOrigin, hostingDomain) : consent;
    const paramsPath = join12(workDir, `params.${segment ? `${area}.${segment}` : area}.json`);
    await writeBuildParams(paramsPath, {
      area,
      mount,
      ...segment ? {
        segment,
        assetMount,
        siteAreas: areaPages.filter((pages) => pages.entries.some((entry) => !entry.hidden)).map((pages) => pages.area)
      } : {},
      translations,
      publicOrigin,
      ...assetOrigin === publicOrigin ? {} : { assetOrigin },
      hostingDomain,
      websiteHost: options.target.websiteHost,
      siteId: options.target.siteId,
      deploymentId: options.target.deploymentId,
      noindex: options.target.noindex,
      includeDrafts: options.target.includeDrafts,
      branding: options.target.branding,
      newsletter: newsletterForm(options.target.newsletter, mount, config.language, Boolean(segment)),
      workDir,
      publicFiles: publicFileList,
      fontStylesheet: prepared.fontStylesheet,
      fontFallbacks: prepared.fontFallbacks,
      ...prepared.validation.theme ? { theme: prepared.validation.theme } : {},
      mounts,
      config: unitConfig,
      hasReactComponents: hasReactComponents(prepared.validation.outputs),
      headScripts: siteHeadScripts(unitConfig, assetMount, prepared.customScripts, options.target.analytics, hostingDomain),
      consent: unitConsent
    });
    const started = Date.now();
    let log = "";
    const exitCode = await runAstro(options.toolchainRoot, "build", paramsPath, [], (chunk) => {
      log += chunk;
      process.stderr.write(chunk);
    });
    if (exitCode !== 0) {
      diagnostics.push({
        severity: "error",
        file: null,
        code: "build_failed",
        message: `Building the ${label} failed:
${log.trim().split(`
`).slice(-25).join(`
`)}`
      });
      return failedBuild(diagnostics, areas);
    }
    const areaOut = join12(workDir, "out", segment ? `${area}.${segment}` : area);
    for (const file of await listFiles(areaOut)) {
      const relativePath = relative2(areaOut, file).split("\\").join("/");
      if (relativePath === AREA_PAGES_FILE) {
        (segment ? translatedAreaPages : areaPages).push(JSON.parse(await readFile8(file, "utf8")));
        continue;
      }
      if (segment && publicFiles.has(`/${relativePath}`)) {
        continue;
      }
      const ogArea = ogImageArea(relativePath);
      if (ogArea && ogArea !== area) {
        continue;
      }
      const urlPath = joinMountPath(mount, relativePath);
      if (pathCollidesWithOtherMount(mounts, area, urlPath)) {
        diagnostics.push({
          severity: "error",
          file: null,
          code: "mount_collision",
          message: `The ${area} page ${urlPath} overlaps another section's path. Rename it.`
        });
        continue;
      }
      const target = join12(options.outDir, urlPath);
      await mkdir7(dirname6(target), { recursive: true });
      if (file.endsWith(".html")) {
        const html = rewritePublicAssetUrls(retargetPublicUrls(demoteThemeTitle(scopeChangelogIds(quoteImageAlts(unnestLinks(await readFile8(file, "utf8"))))), mount, assetMount, publicFiles), assetMount, publicFiles);
        pageHtml.set(urlPath, html);
      } else if (segment && TRANSLATED_TEXT_ASSET.test(file)) {
        await writeFile5(target, retargetPublicUrls(await readFile8(file, "utf8"), mount, assetMount, publicFiles));
      } else {
        await cp3(file, target);
      }
    }
    if (segment) {
      process.stderr.write(`Built the ${label} at ${mount} in ${Date.now() - started} ms
`);
      continue;
    }
    const probePath = join12(options.outDir, mount, "_notra", "probe.txt");
    await mkdir7(dirname6(probePath), { recursive: true });
    await writeFile5(probePath, `notra-site=${options.target.siteId}
area=${area}
`);
    areas.push({ area, mount, durationMs: Date.now() - started });
  }
  const contentImages = await optimizeContentImages({
    outDir: options.outDir,
    pageHtml,
    mounts: listMountedAreas(mounts).map(({ mount }) => mount),
    cacheDir: join12(workDir, SITE_IMAGE_CACHE_DIR)
  });
  diagnostics.push(...contentImages.diagnostics);
  for (const [urlPath, html] of contentImages.pages) {
    pageHtml.set(urlPath, html);
  }
  for (const [urlPath, html] of pageHtml) {
    await writeFile5(join12(options.outDir, urlPath), html);
  }
  if (contentImages.images > 0) {
    process.stderr.write(`Made ${contentImages.variants} smaller copies of ${contentImages.images} ${contentImages.images === 1 ? "image" : "images"}${contentImages.reused > 0 ? ` (${contentImages.reused} reused)` : ""} in ${contentImages.durationMs} ms
`);
  }
  const faviconHosts = [
    ...new Set([
      footerFaviconHost(config),
      fallbackFaviconHost(config, {
        websiteHost: options.target.websiteHost,
        publicOrigin,
        mounts
      })
    ].filter((host) => host !== undefined))
  ];
  if (options.localFavicons) {
    await Promise.all(faviconHosts.map((host) => writeLocalFavicons({
      outDir: options.outDir,
      mounts: translations.units.map(({ mount }) => mount),
      host
    })));
  }
  const builtFiles = await listFiles(options.outDir);
  const builtPaths = new Set(builtFiles.map((file) => `/${relative2(options.outDir, file).split("\\").join("/")}`));
  await writeAgentFiles({
    outDir: options.outDir,
    origin: publicOrigin,
    ...assetOrigin === publicOrigin ? {} : { assetOrigin },
    outputFiles: builtPaths,
    siteName: config.name,
    siteDescription: config.description,
    areas: areaPages,
    translatedAreas: translatedAreaPages,
    pageHtml,
    instructions: normalizeAgentInstructions(config.markdown.instructions),
    notFound: config.errors[404]
  });
  if (options.target.headless) {
    const slugErrors = contentSlugDiagnostics([
      ...areaPages,
      ...translatedAreaPages
    ]);
    if (slugErrors.length > 0) {
      return failedBuild([...diagnostics, ...slugErrors], areas);
    }
    await writeContentFiles({
      outDir: options.outDir,
      publicOrigin,
      assetOrigin,
      siteName: config.name,
      siteDescription: config.description,
      defaultLanguage: siteLanguage(config),
      areas: areaPages,
      translatedAreas: translatedAreaPages,
      pageHtml,
      outputFiles: builtPaths
    });
  }
  const scriptHashes = new Set([...pageHtml.values()].flatMap((html) => inlineScriptHashes(html)));
  let contentSecurityPolicy = null;
  if (config.security.contentSecurityPolicy && scriptHashes.size > SITE_CSP_MAX_SCRIPT_HASHES) {
    diagnostics.push({
      severity: "error",
      file: null,
      code: "csp_too_many_inline_scripts",
      message: `The pages contain ${scriptHashes.size} different inline scripts; the limit is ${SITE_CSP_MAX_SCRIPT_HASHES}. Move them into scripts/*.js, or set security.contentSecurityPolicy to false in blog.json.`
    });
  } else {
    contentSecurityPolicy = buildSiteContentSecurityPolicy({
      integrations: options.target.analytics ? config.integrations : {},
      security: config.security,
      scriptHashes
    });
  }
  const outputFiles = await listFiles(options.outDir);
  diagnostics.push(...brokenLinkDiagnostics(prepared.validation.links, {
    mounts,
    publicOrigin,
    translatedSections: new Set(translations.units.flatMap((unit) => unit.segment ? [`${unit.area}:${unit.segment}`] : [])),
    files: new Set(outputFiles.map((file) => `/${relative2(options.outDir, file).split("\\").join("/")}`)),
    publicFiles,
    redirects: config.redirects,
    ids: (file) => {
      const html = pageHtml.get(file);
      return html === undefined ? null : htmlIds(html);
    }
  }));
  const sizes = await Promise.all(outputFiles.map(async (file) => (await stat3(file)).size));
  return {
    ok: !hasErrors(diagnostics),
    diagnostics,
    areas,
    fileCount: outputFiles.length,
    totalBytes: sizes.reduce((sum, size) => sum + size, 0),
    redirects: config.redirects,
    contentSecurityPolicy,
    analyticsConsent: analyticsGatedByConsent(config.integrations),
    indexNow: config.integrations.indexnow !== false,
    consentStorageKey: consent?.options.storageConfig.storageKey,
    faviconHosts: faviconHosts.length > 0 ? faviconHosts : undefined,
    languageCookie: translations.units.some((unit) => unit.segment) ? config.languageCookie : undefined,
    noindexMarkdown: noindexMarkdownPaths([
      ...areaPages,
      ...translatedAreaPages
    ]),
    newsletter: newsletterManifest(options.target.newsletter, config.language, areaPages),
    entries: entryInventory({
      entries: prepared.validation.entries,
      translations: prepared.validation.translations,
      mounts,
      language: siteLanguage(config),
      redirects: siteRedirectRules(config.redirects),
      origin: assetOrigin,
      areas: areaPages,
      translatedAreas: translatedAreaPages
    })
  };
}
async function readBuildTarget(path) {
  return siteBuildRequestSchema.parse(JSON.parse(await readFile8(path, "utf8")));
}

// compiler/constants/cli.ts
var LOCAL_SITE_ID = "local";
var LOCAL_BUILD_ORIGIN = "http://localhost";
var SOURCE_READ_CHUNK_BYTES = 64 * 1024;
var UNREADABLE_SOURCE_CODES = new Set([
  "ENOENT",
  "ENOTDIR",
  "EISDIR",
  "ELOOP",
  "EMLINK",
  "ENXIO"
]);
var USAGE = `notra-sites <command>

  validate [--source <dir>] [--target <file>] [--mount <area>=<path>]... [--origin <url>] [--json]  Check settings, MDX, snippets and links
  build [--source <dir>] --out <dir> [--target <file>] [--mount <area>=<path>]... [--origin <url>] [--json]
  dev [--source <dir>] [--target <file>] [--mount <area>=<path>]... [--area blog|changelog] [--port 4321]

  dev and build serve the areas with a folder (both when neither has one) at /blog and /changelog, or those in --target.
  --mount blog=/newsroom serves only the areas listed, at those paths, and replaces the mounts of --target.
  build without --target makes a local build: noindex, no drafts, links on --origin (default ${LOCAL_BUILD_ORIGIN}).
  validate checks links for the areas and --origin a build with the same flags would use.
  --area picks where "/" redirects in dev and, without --target or --mount, also serves that area.`;
var DEV_READY_TIMEOUT_MS = 60000;
var DEV_PORT_SEARCH_RANGE = 100;
var ASTRO_READY_URL = /http:\/\/127\.0\.0\.1:(\d+)(?=\D)/;
var ASTRO_READY_SCAN_CHARS = 512;
var DEV_STOP_TIMEOUT_MS = 5000;
var DEV_HMR_GENERATION_EVENT = "notra:page-generation";
var DEV_ERRORS_PATH = "/__notra-dev/errors";
var DEV_ERRORS_POLL_MS = 1000;
var DEV_PROXY_MAX_ATTEMPTS = 3;
var DEV_PROXY_RETRY_DELAY_MS = 50;
var DEV_PROXY_RETRY_ERRORS = new Set([
  "ECONNREFUSED",
  "ECONNRESET",
  "EPIPE",
  "ETIMEDOUT"
]);
var DEV_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
var DEV_FAVICON_URL = "https://www.google.com/s2/favicons";

// compiler/dev-server.ts
import { spawn as spawn2 } from "node:child_process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  watch
} from "node:fs";
import { createServer, request } from "node:http";
import { connect, createServer as createNetServer } from "node:net";
import { dirname as dirname7, join as join13, relative as relative3 } from "node:path";
import { pipeline } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";

// compiler/utils/dev-error-page.ts
import { createHash as createHash5 } from "node:crypto";
function escapeHtml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
function diagnosticLocation(diagnostic) {
  if (!diagnostic.file) {
    return "site";
  }
  if (!diagnostic.line) {
    return diagnostic.file;
  }
  return `${diagnostic.file}:${diagnostic.line}${diagnostic.column ? `:${diagnostic.column}` : ""}`;
}
function devErrorsKey(errors) {
  if (errors.length === 0) {
    return "";
  }
  return createHash5("sha1").update(JSON.stringify(errors.map((error) => [
    error.file,
    error.line,
    error.column,
    error.message
  ]))).digest("hex").slice(0, 16);
}
function devErrorPage(errors) {
  const items = errors.map((error) => `<li><code>${escapeHtml(diagnosticLocation(error))}</code><p>${escapeHtml(error.message)}</p></li>`).join("");
  const title = errors.length === 1 ? "1 error" : `${errors.length} errors`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} - Notra Sites preview</title>
<style>
:root { color-scheme: light dark; font-family: ui-sans-serif, system-ui, sans-serif; }
body { margin: 0; padding: 48px 24px; }
main { max-width: 720px; margin: 0 auto; }
h1 { font-size: 20px; margin: 0 0 4px; }
.hint { margin: 0 0 24px; opacity: 0.7; }
ul { list-style: none; margin: 0; padding: 0; }
li { border: 1px solid color-mix(in oklab, currentColor 18%, transparent); border-radius: 10px; padding: 12px 16px; margin-bottom: 12px; }
code { font-family: ui-monospace, monospace; font-size: 13px; color: #dc2626; }
li p { margin: 6px 0 0; white-space: pre-wrap; }
</style>
</head>
<body>
<main>
<h1>Your site has ${title}</h1>
<p class="hint">Fix ${errors.length === 1 ? "it" : "them"} and this page reloads.</p>
<ul>${items}</ul>
</main>
<script>
const poll = async () => {
  try {
    const response = await fetch(${JSON.stringify(DEV_ERRORS_PATH)}, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(String(response.status));
    }
    const { key } = await response.json();
    if (key !== ${JSON.stringify(devErrorsKey(errors))}) {
      location.reload();
      return;
    }
  } catch {}
  setTimeout(poll, ${DEV_ERRORS_POLL_MS});
};
setTimeout(poll, ${DEV_ERRORS_POLL_MS});
</script>
</body>
</html>`;
}

// compiler/utils/dev-host.ts
function isLocalDevHost(host) {
  try {
    const url = new URL(`http://${host ?? ""}`);
    return DEV_HOSTNAMES.has(url.hostname) && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

// compiler/utils/dev-markdown.ts
import { readFile as readFile9 } from "node:fs/promises";
async function devMarkdown(area, pathname, origin, signal) {
  const twin = pathname.replace(/\.md$/, "") || "/";
  const listing = twin.replace(/\/index$/, "") || "/";
  const upstreamSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(1e4)]) : AbortSignal.timeout(1e4);
  const metadata = await fetch(`http://127.0.0.1:${area.port}${joinMountPath(area.mount, "notra-pages.json")}`, { signal: upstreamSignal });
  if (!metadata.ok) {
    await metadata.body?.cancel();
    throw new Error("Unable to load local page metadata");
  }
  const pages = await metadata.json();
  const entry = pages.entries.find((item) => item.path === twin) ?? pages.entries.find((item) => item.path === listing);
  const path = entry?.path ?? listing;
  if (!entry && path !== pages.indexPath.replace(/\/$/, "") && path !== "/") {
    const asset = await fetch(`http://127.0.0.1:${area.port}${pathname}`, {
      signal: upstreamSignal
    });
    if (asset.ok && !asset.headers.get("content-type")?.startsWith("text/html")) {
      return asset;
    }
    await asset.body?.cancel();
    return new Response(`# Page not found
`, {
      status: 404,
      headers: { "Content-Type": "text/markdown; charset=utf-8" }
    });
  }
  const response = await fetch(`http://127.0.0.1:${area.port}${path}`, {
    signal: upstreamSignal
  });
  if (!response.ok) {
    await response.body?.cancel();
    return new Response(`# Page not found
`, {
      status: response.status,
      headers: { "Content-Type": "text/markdown; charset=utf-8" }
    });
  }
  const html = await response.text();
  const url = new URL(path, origin).toString();
  const markdown = entry ? entryMarkdown(entry, url, htmlToMarkdown(html, url)) : indexMarkdown(pages, origin);
  const params = JSON.parse(await readFile9(area.paramsPath, {
    encoding: "utf8",
    signal: upstreamSignal
  }));
  const instructions = instructionsSection(normalizeAgentInstructions(params.config.markdown?.instructions));
  return new Response(instructions ? `${markdown}
${instructions}
` : markdown, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" }
  });
}

// compiler/dev-server.ts
function retargetHeadScripts(scripts, from, to) {
  const prefix = from === "/" ? "/" : `${from}/`;
  return scripts.map((script) => script.kind === "external" && script.src.startsWith(prefix) ? { ...script, src: joinMountPath(to, script.src.slice(prefix.length)) } : script);
}
function paramsForArea(params, area) {
  const assetMount = area.segment ? params.mounts[area.area] ?? area.mount : area.mount;
  const config = area.language ? localizeSiteConfig(params.config, area.language) : params.config;
  const locale = area.language ? consentLocale(config) : undefined;
  return {
    ...params,
    area: area.area,
    mount: area.mount,
    config,
    siteAreas: area.segment ? params.siteAreas : undefined,
    ...area.segment ? { segment: area.segment, assetMount } : {},
    headScripts: retargetHeadScripts(params.headScripts, params.mount, assetMount),
    consent: params.consent && area.language ? {
      ...params.consent,
      options: {
        ...params.consent.options,
        i18n: locale ? { locale, detectLanguage: false } : undefined
      }
    } : params.consent
  };
}
async function findFreePort(from) {
  for (let port = from;port < from + DEV_PORT_SEARCH_RANGE && port <= 65535; port++) {
    const free = await new Promise((resolve) => {
      const probe = createNetServer();
      probe.once("error", () => resolve(false));
      probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
    });
    if (free) {
      return port;
    }
  }
  throw new Error(`No free port between ${from} and ${from + DEV_PORT_SEARCH_RANGE}`);
}
async function findUnusedPort(from) {
  for (let port = from;port < from + DEV_PORT_SEARCH_RANGE && port <= 65535; port++) {
    const answered = await new Promise((resolve) => {
      const socket = connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve(true);
      });
      socket.once("error", () => resolve(false));
    });
    if (!answered) {
      return port;
    }
  }
  throw new Error(`No free port between ${from} and ${from + DEV_PORT_SEARCH_RANGE}`);
}
async function startAstroDev(toolchainRoot, area) {
  const root = join13(dirname7(area.paramsPath), "astro", area.segment ? `${area.area}.${area.segment}` : area.area);
  area.hmrToken ??= randomBytes(18).toString("base64url");
  area.hmrGeneration = (area.hmrGeneration ?? 0) + 1;
  mkdirSync(root, { recursive: true });
  cpSync(join13(toolchainRoot, "src"), join13(root, "src"), { recursive: true });
  const tailwindSources = join13(root, ".notra", "work");
  mkdirSync(tailwindSources, { recursive: true });
  for (const dir of ["site", "entries"]) {
    const link = join13(tailwindSources, dir);
    if (!existsSync(link)) {
      symlinkSync(join13(dirname7(area.paramsPath), dir), link, "junction");
    }
  }
  const modules = join13(dirname7(area.paramsPath), "node_modules");
  if (!existsSync(modules)) {
    let dependencyRoot = toolchainRoot;
    while (!existsSync(join13(dependencyRoot, "node_modules"))) {
      const parent = dirname7(dependencyRoot);
      if (parent === dependencyRoot) {
        throw new Error("Notra Sites runtime dependencies are missing");
      }
      dependencyRoot = parent;
    }
    symlinkSync(join13(dependencyRoot, "node_modules"), modules, "junction");
  }
  const sourceWatcher = watch(join13(toolchainRoot, "src"), { recursive: true }, (_event, filename) => {
    if (!filename) {
      return;
    }
    const source = join13(toolchainRoot, "src", filename);
    const destination = join13(root, "src", filename);
    try {
      if (existsSync(source)) {
        cpSync(source, destination, { recursive: true });
      } else {
        rmSync(destination, { recursive: true, force: true });
      }
    } catch (error) {
      process.stderr.write(`${String(error)}
`);
    }
  });
  let running;
  try {
    const child = spawn2(process.execPath, [
      astroBin(toolchainRoot),
      "dev",
      "--ignore-lock",
      "--root",
      root,
      "--config",
      relative3(root, join13(toolchainRoot, "astro.config.mjs")),
      "--host",
      "127.0.0.1",
      "--port",
      String(area.port)
    ], {
      cwd: toolchainRoot,
      env: {
        ...process.env,
        NOTRA_BUILD_PARAMS: area.paramsPath,
        NOTRA_DEV_ROOT: root,
        NOTRA_DEV_MODULES: modules,
        NOTRA_DEV_HMR_TOKEN: `${area.hmrToken}.${area.hmrGeneration}`,
        NOTRA_DEV_DOCUMENT_TOKEN: area.documentToken,
        NOTRA_DEV_HMR_EVENT: DEV_HMR_GENERATION_EVENT,
        NOTRA_DEV_ERRORS_PATH: DEV_ERRORS_PATH,
        ASTRO_TELEMETRY_DISABLED: "1",
        ASTRO_DISABLE_UPDATE_CHECK: "true"
      },
      stdio: ["ignore", "pipe", "pipe"]
    });
    running = { area, child };
    child.once("close", () => sourceWatcher.close());
    child.once("error", () => sourceWatcher.close());
    const port = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve(null), DEV_READY_TIMEOUT_MS);
      let ready = false;
      const filterOutput = createAstroLogFilter();
      const watch = (stream) => {
        let tail = "";
        stream.on("data", (chunk) => {
          const text = chunk.toString();
          const filtered = filterOutput(text);
          if (filtered.trim()) {
            process.stderr.write(filtered);
          }
          if (ready) {
            return;
          }
          tail = (tail + text).slice(-ASTRO_READY_SCAN_CHARS);
          const match = ASTRO_READY_URL.exec(tail);
          if (match?.[1]) {
            ready = true;
            clearTimeout(timer);
            resolve(Number(match[1]));
          }
        });
      };
      watch(child.stdout);
      watch(child.stderr);
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once("exit", () => {
        clearTimeout(timer);
        resolve(null);
      });
    });
    if (port === null) {
      sourceWatcher.close();
      await stopAstroDev(running);
      return null;
    }
    area.port = port;
    return running;
  } catch (error) {
    sourceWatcher.close();
    if (running) {
      await stopAstroDev(running);
    }
    throw error;
  }
}
async function stopAstroDev(running) {
  const { child } = running;
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) {
    return;
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, DEV_STOP_TIMEOUT_MS);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}
function isDocumentRequest(incoming) {
  if (incoming.method !== "GET") {
    return false;
  }
  const destination = incoming.headers["sec-fetch-dest"];
  return destination ? destination === "document" || destination === "iframe" || destination === "frame" : (incoming.headers.accept ?? "").includes("text/html");
}
function pathnameOf(incoming) {
  try {
    return decodeURIComponent(new URL(incoming.url ?? "/", "http://localhost").pathname);
  } catch {
    return null;
  }
}
async function untranslatedTarget(incoming, pathname, target, areas, translatedPages) {
  if (!(target.segment && isDocumentRequest(incoming))) {
    return null;
  }
  const rest = pathname.slice(target.mount.length).replace(/^\/+|\/+$/g, "");
  const [first = ""] = rest.split("/");
  if (!rest || rest.includes(".") || BUILT_ROUTE_SEGMENTS.has(first) || translatedPages.has(`${target.area}:${target.segment}:${rest}`)) {
    return null;
  }
  const source = areas.find((area) => area.area === target.area && !area.segment);
  if (!source) {
    return null;
  }
  const location = joinMountPath(source.mount, rest);
  const probe = await fetch(`http://127.0.0.1:${source.port}${location}`, {
    redirect: "manual"
  }).catch(() => null);
  await probe?.body?.cancel();
  const search = incoming.url?.includes("?") ? `?${incoming.url.split("?").slice(1).join("?")}` : "";
  return probe?.status === 200 ? `${location}${search}` : null;
}
async function languageCookieTarget(incoming, pathname, target, areas, cookieName) {
  if (!cookieName || target.segment || !isDocumentRequest(incoming)) {
    return null;
  }
  const value = (incoming.headers.cookie ?? "").split(";").map((part) => part.trim().split("=")).find(([name]) => name === cookieName)?.[1]?.toLowerCase();
  const translation = value ? areas.find((area) => area.segment !== undefined && area.area === target.area && area.segment === value) : undefined;
  if (!translation) {
    return null;
  }
  const rest = target.mount === "/" ? pathname : pathname.slice(target.mount.length);
  const location = joinMountPath(translation.mount, rest.replace(/^\/+/, ""));
  const probe = await fetch(`http://127.0.0.1:${translation.port}${location}`, {
    redirect: "manual"
  }).catch(() => null);
  await probe?.body?.cancel();
  const search = incoming.url?.includes("?") ? `?${incoming.url.split("?").slice(1).join("?")}` : "";
  return probe?.status === 200 ? `${location}${search}` : null;
}
function proxyUpgrade(incoming, socket, head, target) {
  const upstream = connect(target.port, "127.0.0.1", () => {
    const headers = Object.entries(incoming.headers).flatMap(([name, value]) => (Array.isArray(value) ? value : [value ?? ""]).map((item) => `${name}: ${item}`));
    upstream.write(`${incoming.method} ${incoming.url} HTTP/${incoming.httpVersion}\r
${headers.join(`\r
`)}\r
\r
`);
    upstream.write(head);
    upstream.pipe(socket).pipe(upstream);
  });
  upstream.on("error", () => socket.destroy());
  upstream.on("close", () => socket.destroy());
  socket.on("error", () => upstream.destroy());
  socket.on("close", () => upstream.destroy());
}
function startDevProxy(port, mounts, areas, waitForReady, siteErrors = () => [], redirects = () => [], languageCookie = () => {
  return;
}, translatedPages = () => new Set) {
  const [fallback] = areas;
  const targetFor = (pathname) => {
    const translation = areas.find((area) => area.segment && (pathname === area.mount || pathname.startsWith(`${area.mount}/`)));
    if (translation) {
      return translation;
    }
    const owner = resolveAreaForPath(mounts, pathname);
    return areas.find((area) => area.area === owner?.area && !area.segment) ?? fallback;
  };
  const server = createServer(async (incoming, outgoing) => {
    if (!isLocalDevHost(incoming.headers.host)) {
      outgoing.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      outgoing.end("Local previews require a loopback host.");
      return;
    }
    try {
      await waitForReady();
    } catch (error) {
      process.stderr.write(`${String(error)}
`);
      outgoing.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
      outgoing.end("The dev server is restarting, reload in a moment.");
      return;
    }
    if (outgoing.destroyed) {
      return;
    }
    const pathname = pathnameOf(incoming);
    if (pathname === null) {
      outgoing.writeHead(400);
      outgoing.end();
      return;
    }
    if (pathname === DEV_ERRORS_PATH) {
      outgoing.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      });
      const errors = siteErrors();
      outgoing.end(JSON.stringify({ count: errors.length, key: devErrorsKey(errors) }));
      return;
    }
    const redirect = matchRedirect(redirects(), pathname);
    if (redirect && !redirect.loops) {
      outgoing.writeHead(redirect.status, {
        location: redirect.location,
        "Cache-Control": "no-store"
      });
      outgoing.end();
      return;
    }
    const errors = siteErrors();
    if (errors.length > 0 && isDocumentRequest(incoming)) {
      outgoing.writeHead(500, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      outgoing.end(devErrorPage(errors));
      return;
    }
    if (areas.some((area) => pathname.replace(/\/+$/, "") === joinMountPath(area.mount, AREA_PAGES_FILE))) {
      outgoing.writeHead(404);
      outgoing.end();
      return;
    }
    const faviconHost = pathname.split(`/${SITE_FAVICON_DIR}/`)[1];
    if (faviconHost && SITE_FAVICON_HOST.test(faviconHost)) {
      outgoing.writeHead(302, {
        location: `${DEV_FAVICON_URL}?domain=${faviconHost}&sz=64`
      });
      outgoing.end();
      return;
    }
    if (fallback && pathname === "/" && !resolveAreaForPath(mounts, pathname)) {
      outgoing.writeHead(302, { location: fallback.mount });
      outgoing.end();
      return;
    }
    const target = targetFor(pathname);
    if (!target) {
      outgoing.writeHead(502);
      outgoing.end();
      return;
    }
    const translated = await languageCookieTarget(incoming, pathname, target, areas, languageCookie());
    const original = translated ?? await untranslatedTarget(incoming, pathname, target, areas, translatedPages());
    if (original) {
      outgoing.writeHead(302, {
        location: original,
        "Cache-Control": "no-store"
      });
      outgoing.end();
      return;
    }
    if ((incoming.method === "GET" || incoming.method === "HEAD") && pathname.endsWith(".md")) {
      const controller = new AbortController;
      const disconnected = () => controller.abort();
      outgoing.once("close", disconnected);
      incoming.once("aborted", disconnected);
      incoming.once("error", disconnected);
      try {
        const response = await devMarkdown(target, pathname, `http://localhost:${port}`, controller.signal);
        if (outgoing.destroyed || incoming.method === "HEAD") {
          await response.body?.cancel();
        }
        if (outgoing.destroyed) {
          return;
        }
        const body = incoming.method === "HEAD" ? undefined : Buffer.from(await response.arrayBuffer());
        if (outgoing.destroyed) {
          return;
        }
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(body);
      } catch (error) {
        if (outgoing.destroyed || controller.signal.aborted) {
          return;
        }
        process.stderr.write(`${String(error)}
`);
        if (outgoing.headersSent) {
          outgoing.destroy();
          return;
        }
        outgoing.writeHead(502, {
          "Content-Type": "text/plain; charset=utf-8"
        });
        outgoing.end("The dev server is restarting, reload in a moment.");
      } finally {
        outgoing.removeListener("close", disconnected);
        incoming.removeListener("aborted", disconnected);
        incoming.removeListener("error", disconnected);
      }
      return;
    }
    const retryable = (incoming.method === "GET" || incoming.method === "HEAD") && incoming.headers["transfer-encoding"] === undefined && (incoming.headers["content-length"] === undefined || incoming.headers["content-length"] === "0");
    const controller = new AbortController;
    let upstream;
    let attempts = 0;
    const disconnected = () => {
      controller.abort();
      upstream?.destroy();
    };
    outgoing.once("close", disconnected);
    incoming.once("aborted", disconnected);
    incoming.once("error", disconnected);
    const connectUpstream = () => {
      if (outgoing.destroyed || controller.signal.aborted) {
        return;
      }
      attempts += 1;
      const current = request({
        host: "127.0.0.1",
        port: target.port,
        method: incoming.method,
        path: incoming.url,
        headers: incoming.headers
      }, (response) => {
        if (outgoing.destroyed || controller.signal.aborted) {
          response.destroy();
          return;
        }
        if (response.headers["content-type"]?.startsWith("text/html") && !response.headers["content-encoding"]) {
          const chunks = [];
          response.on("data", (chunk) => chunks.push(chunk));
          response.once("error", () => current.destroy());
          response.once("end", () => {
            const headers = { ...response.headers };
            delete headers["content-length"];
            delete headers.etag;
            outgoing.writeHead(response.statusCode ?? 502, headers);
            outgoing.end(demoteThemeTitle(scopeChangelogIds(quoteImageAlts(Buffer.concat(chunks).toString("utf8")))));
          });
          return;
        }
        outgoing.writeHead(response.statusCode ?? 502, response.headers);
        pipeline(response, outgoing, (error) => {
          if (error) {
            current.destroy();
          }
        });
      });
      upstream = current;
      current.on("error", async (error) => {
        if (outgoing.destroyed || controller.signal.aborted) {
          return;
        }
        if (outgoing.headersSent) {
          outgoing.destroy();
          return;
        }
        incoming.unpipe(current);
        current.destroy();
        if (retryable && attempts < DEV_PROXY_MAX_ATTEMPTS && DEV_PROXY_RETRY_ERRORS.has(error.code ?? "")) {
          try {
            await delay(DEV_PROXY_RETRY_DELAY_MS, undefined, {
              signal: controller.signal
            });
            if (outgoing.destroyed || controller.signal.aborted) {
              return;
            }
            await waitForReady();
            connectUpstream();
            return;
          } catch {
            if (outgoing.destroyed || controller.signal.aborted) {
              return;
            }
          }
        }
        outgoing.writeHead(502, { "content-type": "text/plain" });
        outgoing.end(`The ${target.area} dev server is restarting, reload in a moment.`);
      });
      if (attempts === 1) {
        incoming.pipe(current);
      } else {
        current.end();
      }
    };
    connectUpstream();
  });
  server.on("upgrade", async (incoming, socket, head) => {
    if (!isLocalDevHost(incoming.headers.host)) {
      socket.destroy();
      return;
    }
    const disconnected = () => socket.destroy();
    socket.once("error", disconnected);
    socket.once("end", disconnected);
    try {
      await waitForReady();
    } catch {
      socket.destroy();
      return;
    } finally {
      socket.removeListener("error", disconnected);
      socket.removeListener("end", disconnected);
    }
    if (socket.destroyed) {
      return;
    }
    const pathname = pathnameOf(incoming);
    let target = pathname === null ? undefined : targetFor(pathname);
    if (!target) {
      socket.destroy();
      return;
    }
    delete incoming.headers["x-notra-hmr-reload"];
    if (incoming.headers["sec-websocket-protocol"] === "vite-hmr") {
      const url = new URL(incoming.url ?? "/", "http://localhost");
      const [token = "", revision, extra] = (url.searchParams.get("token") ?? "").split(".");
      const generation = Number(revision);
      const supplied = Buffer.from(token);
      const owner = areas.find((area) => {
        if (!area.hmrToken) {
          return false;
        }
        const expected = Buffer.from(area.hmrToken);
        return expected.length === supplied.length && timingSafeEqual(expected, supplied);
      });
      if (!owner?.hmrGeneration || extra !== undefined || !Number.isSafeInteger(generation) || generation < 1 || String(generation) !== revision || generation > owner.hmrGeneration) {
        socket.destroy();
        return;
      }
      target = owner;
      if (generation !== owner.hmrGeneration) {
        incoming.headers["x-notra-hmr-reload"] = "1";
        url.searchParams.set("token", `${owner.hmrToken}.${owner.hmrGeneration}`);
        incoming.url = `${url.pathname}${url.search}`;
      }
    }
    proxyUpgrade(incoming, socket, head, target);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

// compiler/utils/dev-areas.ts
async function startDevAreas(toolchainRoot, areas) {
  const results = await Promise.allSettled(areas.map((area) => startAstroDev(toolchainRoot, area)));
  const running = results.flatMap((result) => result.status === "fulfilled" && result.value ? [result.value] : []);
  const failure = results.find((result) => result.status === "rejected");
  if (failure || running.length !== areas.length) {
    await Promise.all(running.map(stopAstroDev));
    if (failure) {
      throw failure.reason;
    }
    return null;
  }
  return running;
}

// compiler/utils/dev-generated-assets.ts
import { rm as rm5 } from "node:fs/promises";
import { join as join14, relative as relative4, sep as sep2 } from "node:path";
async function cleanDevGeneratedAssets(workDir, publicFiles, customScripts) {
  const publicDir = join14(workDir, "site", "public");
  const retained = new Set([
    ...publicFiles.map((path) => join14(publicDir, path)),
    ...customScripts.map((name) => join14(publicDir, SITE_ASSETS_DIR, name))
  ]);
  const generated = await listFiles(join14(publicDir, "_notra")).catch((error) => {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  });
  await Promise.all(generated.filter((path) => {
    if (retained.has(path)) {
      return false;
    }
    const name = relative4(publicDir, path).split(sep2).join("/");
    return name.startsWith(`${SITE_ASSETS_DIR}/`) && /^custom-[A-Za-z0-9_-]+\.[a-f0-9]{10}\.js$/.test(name.slice(SITE_ASSETS_DIR.length + 1)) || name.startsWith(`${SITE_ASSETS_DIR}/fonts/`) && /^[a-f0-9]{64}\//.test(name.slice(`${SITE_ASSETS_DIR}/fonts/`.length)) || SITE_AREAS.some((area) => name === `${OG_IMAGES_DIR}/${area}.png` || name.startsWith(`${OG_IMAGES_DIR}/${area}/`) && name.endsWith(".png"));
  }).map((path) => rm5(path, { force: true })));
}

// compiler/utils/source-links.ts
function sourceLinkWarnings(validation, mounts, publicOrigin, publicFiles) {
  if (!validation.config) {
    return [];
  }
  return sourceLinkDiagnostics(validation.links, {
    mounts,
    publicOrigin,
    publicFiles: new Set(publicFiles),
    redirects: validation.config.redirects,
    entries: [
      ...validation.entries,
      ...validation.translations.flatMap((translation) => [
        { ...translation, slug: `${translation.segment}/${translation.slug}` },
        { ...translation, slug: translation.segment }
      ])
    ],
    translatedSections: new Set(validation.translations.filter((translation) => parseEntryFrontmatter(translation.path, translation.area, validation.outputs.get(translation.path) ?? "").data?.draft === false).map((translation) => `${translation.area}:${translation.segment}`))
  });
}

// compiler/utils/dev-refresh.ts
function createDevRefresh(options) {
  let revision = 0;
  let pending = false;
  let closed = false;
  let active = false;
  let published = "";
  let delayMs = 0;
  let running;
  let stopping;
  let wake;
  const stopAstro = async () => {
    if (!active) {
      return;
    }
    const code = await options.runAstro("stop");
    if (code !== 0) {
      throw new Error(`Astro stop failed (${code})`);
    }
    active = false;
  };
  const refreshOnce = async () => {
    const current = revision;
    if (delayMs > 0) {
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, delayMs);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
      wake = undefined;
    }
    if (closed || current !== revision) {
      return;
    }
    const prepared = await options.prepare();
    if (closed || current !== revision) {
      return;
    }
    const config = prepared.validation.config;
    if (!(prepared.validation.ok && config)) {
      options.printDiagnostics([
        ...prepared.collectDiagnostics,
        ...prepared.validation.diagnostics
      ]);
      return;
    }
    const translations = buildTranslations(prepared.validation, config, options.params.mounts, options.params.includeDrafts);
    const ogImages = await options.writeOgImages({
      workDir: options.params.workDir,
      config,
      entries: prepared.validation.entries,
      publicFiles: prepared.publicFiles,
      includeDrafts: options.params.includeDrafts,
      publicOrigin: options.params.publicOrigin,
      areas: listMountedAreas(options.params.mounts).map(({ area }) => area),
      translations: prepared.validation.translations,
      translatedUnits: translations.units.filter((unit) => unit.segment)
    });
    if (closed || current !== revision) {
      return;
    }
    const consentChecks = consentDiagnostics(config, prepared.customScripts, options.params.publicOrigin, options.params.hostingDomain);
    options.printDiagnostics([
      ...prepared.collectDiagnostics,
      ...prepared.validation.diagnostics,
      ...ogImages.diagnostics,
      ...consentChecks,
      ...sourceLinkWarnings(prepared.validation, options.params.mounts, options.params.publicOrigin, [...prepared.publicFiles, ...Object.values(ogImages.manifest)])
    ]);
    if (hasErrors(consentChecks)) {
      return;
    }
    const params = {
      ...options.params,
      config,
      translations,
      siteAreas: await listedSiteAreas(options.params.workDir, prepared.validation.entries),
      fontStylesheet: prepared.fontStylesheet,
      fontFallbacks: prepared.fontFallbacks,
      ...prepared.validation.theme ? { theme: prepared.validation.theme } : {},
      hasReactComponents: hasReactComponents(prepared.validation.outputs),
      publicFiles: [
        ...new Set([
          ...prepared.publicFiles,
          ...Object.values(ogImages.manifest)
        ])
      ].sort(),
      headScripts: siteHeadScripts(config, options.params.mount, prepared.customScripts, false, options.params.hostingDomain),
      consent: siteConsent(config, prepared.customScripts, false, true, options.params.publicOrigin, options.params.hostingDomain)
    };
    const snapshot = JSON.stringify(params);
    if (snapshot === published && active) {
      await cleanDevGeneratedAssets(params.workDir, params.publicFiles, prepared.customScripts.map((script) => script.fileName));
      return;
    }
    await stopAstro();
    if (closed || current !== revision) {
      return;
    }
    const committed = await options.publish(params, () => !closed && current === revision);
    if (!committed) {
      return;
    }
    published = snapshot;
    if (closed || current !== revision) {
      return;
    }
    active = true;
    const code = await options.runAstro("dev");
    if (code !== 0) {
      await stopAstro();
      throw new Error(`Astro dev failed (${code})`);
    }
    if (!closed && current === revision) {
      await cleanDevGeneratedAssets(params.workDir, params.publicFiles, prepared.customScripts.map((script) => script.fileName));
    }
  };
  const drain = async () => {
    try {
      while (pending) {
        pending = false;
        if (closed) {
          break;
        }
        try {
          await refreshOnce();
        } catch (error) {
          if (!pending || closed) {
            throw error;
          }
          options.reportError(error);
        }
      }
      return active;
    } finally {
      running = undefined;
    }
  };
  return {
    refresh(debounceMs = 0) {
      if (closed) {
        return Promise.resolve(false);
      }
      revision += 1;
      pending = true;
      delayMs = debounceMs;
      wake?.();
      running ??= Promise.resolve().then(drain);
      return running;
    },
    shutdown() {
      closed = true;
      revision += 1;
      pending = false;
      wake?.();
      stopping ??= (async () => {
        await running?.catch(() => {
          return;
        });
        await stopAstro();
      })();
      return stopping;
    }
  };
}

// compiler/utils/local-options.ts
import {
  closeSync,
  constants as constants2,
  fstatSync,
  openSync,
  readSync,
  realpathSync,
  statSync
} from "node:fs";
import {
  basename as basename2,
  dirname as dirname8,
  isAbsolute,
  join as join15,
  relative as relative5,
  resolve as resolve3,
  sep as sep3
} from "node:path";

// ../../packages/sites-core/src/utils/config-sections.ts
function readConfigSections(source) {
  if (source === null) {
    return null;
  }
  let parsed;
  try {
    parsed = JSON.parse(withoutByteOrderMark(source));
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null || !("sections" in parsed)) {
    return null;
  }
  const sections = siteSectionsSchema.safeParse(parsed.sections);
  return sections.success ? normalizeSiteMounts(sections.data) : null;
}

// ../../packages/sites-core/src/utils/default-config.ts
function createDefaultSiteConfig(name) {
  return siteConfigSchema.parse({
    name,
    blog: siteBlogSchema.parse({}),
    changelog: siteChangelogSchema.parse({})
  });
}

// compiler/utils/local-options.ts
function isDirectory(path) {
  try {
    return statSync(path).isDirectory();
  } catch (error) {
    const { code } = error;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return false;
    }
    throw error;
  }
}
function readSourceTextIfExists(path) {
  let fd;
  try {
    fd = openSync(path, constants2.O_RDONLY | constants2.O_NOFOLLOW | constants2.O_NONBLOCK);
  } catch (error) {
    const { code } = error;
    if (code && UNREADABLE_SOURCE_CODES.has(code)) {
      return null;
    }
    throw error;
  }
  try {
    if (!fstatSync(fd).isFile()) {
      return null;
    }
    const limit = SITE_BUILD_LIMITS.maxSingleFileBytes;
    const chunks = [];
    let total = 0;
    for (;; ) {
      const chunk = Buffer.allocUnsafe(SOURCE_READ_CHUNK_BYTES);
      const read = readSync(fd, chunk, 0, chunk.length, null);
      if (read === 0) {
        return Buffer.concat(chunks, total).toString("utf8");
      }
      total += read;
      if (total > limit) {
        return null;
      }
      chunks.push(chunk.subarray(0, read));
    }
  } finally {
    closeSync(fd);
  }
}
function isSiteArea(value) {
  return value === "blog" || value === "changelog";
}
function parseMountFlags(flags = []) {
  if (flags.length === 0) {
    return;
  }
  const mounts = {};
  for (const flag of flags) {
    const separator = flag.indexOf("=");
    const area = flag.slice(0, Math.max(separator, 0)).trim();
    const path = flag.slice(separator + 1).trim();
    if (separator === -1 || !isSiteArea(area)) {
      throw new UsageError(`--mount ${flag}: expected blog=<path> or changelog=<path>, like --mount blog=/newsroom`);
    }
    if (!path.startsWith("/")) {
      throw new UsageError(`--mount ${flag}: the path must start with /`);
    }
    if (mounts[area] !== undefined) {
      throw new UsageError(`--mount ${flag}: ${area} is mounted twice`);
    }
    mounts[area] = path;
  }
  try {
    return normalizeSiteMounts(mounts);
  } catch (error) {
    throw new UsageError(`--mount: ${error instanceof Error ? error.message : String(error)}`);
  }
}
function localMounts(siteRoot, target, area, mounts) {
  if (mounts) {
    if (area && !mounts[area]) {
      throw new UsageError(`--area ${area} needs a --mount ${area}=<path>`);
    }
    return mounts;
  }
  if (target) {
    return target.mounts;
  }
  const sections = readConfigSections(readSourceTextIfExists(join15(siteRoot, SITE_CONFIG_FILENAME)));
  if (sections) {
    if (area && !sections[area]) {
      throw new UsageError(`--area ${area}: ${SITE_CONFIG_FILENAME} sections leave out ${area}. Add it there or pass --mount ${area}=<path>`);
    }
    return sections;
  }
  const blog = area === "blog" || isDirectory(join15(siteRoot, "blog"));
  const changelog = area === "changelog" || isDirectory(join15(siteRoot, "changelog"));
  return {
    ...blog || !changelog ? { blog: "/blog" } : {},
    ...changelog || !blog ? { changelog: "/changelog" } : {}
  };
}
function sectionsRestartNotice(siteRoot, mounts) {
  let sections;
  try {
    sections = readConfigSections(readSourceTextIfExists(join15(siteRoot, SITE_CONFIG_FILENAME)));
  } catch {
    return null;
  }
  if (!sections || JSON.stringify(normalizeSiteMounts(sections)) === JSON.stringify(normalizeSiteMounts(mounts))) {
    return null;
  }
  const paths = Object.entries(sections).map(([area, path]) => `${area} at ${path}`).join(" and ");
  return `${SITE_CONFIG_FILENAME} sections now serve the ${paths}. Restart notra dev to preview the new paths.`;
}
function localDefaultConfig(siteRoot, target) {
  return target?.defaultConfig ?? createDefaultSiteConfig(basename2(siteRoot).trim().slice(0, siteConfigSchema.shape.name.maxLength ?? 80).trim() || "Local site");
}
function parseOrigin(origin) {
  const url = URL.canParse(origin) ? new URL(origin) : null;
  if (!(url?.protocol === "http:" || url?.protocol === "https:")) {
    throw new UsageError(`--origin ${origin}: expected an http(s) URL, like https://example.com`);
  }
  return url.origin;
}
function localBuildTarget(siteRoot, target, overrides) {
  const origin = overrides.origin === undefined ? undefined : parseOrigin(overrides.origin);
  if (target) {
    return {
      ...target,
      ...origin ? { publicOrigin: origin } : {},
      ...overrides.mounts ? { mounts: overrides.mounts } : {}
    };
  }
  return siteBuildRequestSchema.parse({
    siteId: LOCAL_SITE_ID,
    deploymentId: LOCAL_SITE_ID,
    publicOrigin: origin ?? LOCAL_BUILD_ORIGIN,
    mounts: localMounts(siteRoot, undefined, undefined, overrides.mounts),
    noindex: true,
    defaultConfig: localDefaultConfig(siteRoot)
  });
}
function realPath(path) {
  const missing = [];
  let existing = resolve3(path);
  for (;; ) {
    try {
      return join15(realpathSync(existing), ...missing.reverse());
    } catch (error) {
      const parent = dirname8(existing);
      if (error.code !== "ENOENT" || parent === existing) {
        throw error;
      }
      missing.push(basename2(existing));
      existing = parent;
    }
  }
}
function assertOutsideSource(siteRoot, outDir) {
  const out = realPath(outDir);
  const source = realPath(siteRoot);
  const path = relative5(out, source);
  const outside = path === ".." || path.startsWith(`..${sep3}`) || isAbsolute(path);
  const [firstSegment] = relative5(source, out).split(sep3);
  const inSourceFolder = outside && firstSegment !== ".." && (SITE_SOURCE_ROOTS.has(firstSegment ?? "") || firstSegment === SITE_THEMES_DIR);
  if (!outside || inSourceFolder) {
    const problem = outside ? `is inside the site's ${firstSegment} folder` : "holds the site source";
    throw new UsageError(`--out ${outDir} ${problem}, and the build empties it first. Use a separate folder, like ${join15(siteRoot, ".notra", "out")}`);
  }
}

// compiler/cli.ts
var TOOLCHAIN_ROOT = fileURLToPath(new URL("..", import.meta.url));
function formatDiagnostic(diagnostic) {
  const location = diagnostic.file ? `${diagnostic.file}${diagnostic.line ? `:${diagnostic.line}${diagnostic.column ? `:${diagnostic.column}` : ""}` : ""}` : "site";
  return `${diagnostic.severity === "error" ? "✖" : "⚠"} ${location}  ${diagnostic.message}`;
}
function printDiagnostics(diagnostics) {
  for (const diagnostic of diagnostics) {
    process.stderr.write(`${formatDiagnostic(diagnostic)}
`);
  }
}
async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === "--help" || command === "-h") {
    process.stdout.write(`${USAGE}
`);
    return;
  }
  const { values } = parseArgs({
    args: rest,
    options: {
      source: { type: "string", default: "." },
      target: { type: "string" },
      out: { type: "string" },
      mount: { type: "string", multiple: true },
      origin: { type: "string" },
      area: { type: "string" },
      port: { type: "string", default: "4321" },
      json: { type: "boolean", default: false },
      "result-file": { type: "string" },
      help: { type: "boolean", short: "h" }
    }
  });
  if (values.help) {
    process.stdout.write(`${USAGE}
`);
    return;
  }
  const siteRoot = resolve4(values.source ?? ".");
  if (command === "validate") {
    const target = values.target ? await readBuildTarget(values.target) : undefined;
    const site = localBuildTarget(siteRoot, target, {
      origin: values.origin,
      mounts: parseMountFlags(values.mount)
    });
    const { collected, files } = await readSiteFiles(siteRoot);
    const result = validateSite({
      files,
      defaultConfig: localDefaultConfig(siteRoot, target),
      publicOrigin: site.assetOrigin ?? site.publicOrigin
    });
    const diagnostics = [
      ...collected.diagnostics,
      ...result.diagnostics,
      ...sourceLinkWarnings(result, normalizeSiteMounts(site.mounts), site.publicOrigin, collected.files.filter((file) => file.path.startsWith("public/")).map((file) => file.path.slice("public".length)))
    ];
    const ok = !hasErrors(diagnostics);
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ ok, diagnostics, entries: result.entries, translations: result.translations }, null, 2)}
`);
    } else {
      printDiagnostics(diagnostics);
      for (const line of translationCoverage(result, result.config?.translations ?? [])) {
        process.stderr.write(`  ${line}
`);
      }
      process.stderr.write(ok ? `✔ ${result.entries.length} entries${result.translations.length > 0 ? `, ${result.translations.length} translations` : ""}, ${files.size - collected.skippedScripts.length} files look good
` : `Validation failed
`);
    }
    process.exit(ok ? 0 : 1);
  }
  if (command === "build") {
    if (!values.out) {
      throw new UsageError("build needs --out <dir>");
    }
    const outDir = resolve4(values.out);
    assertOutsideSource(siteRoot, outDir);
    const target = localBuildTarget(siteRoot, values.target ? await readBuildTarget(values.target) : undefined, { origin: values.origin, mounts: parseMountFlags(values.mount) });
    const result = await buildSite({
      toolchainRoot: TOOLCHAIN_ROOT,
      siteRoot,
      target,
      outDir,
      localFavicons: !values.target
    });
    if (values["result-file"]) {
      await writeFile6(values["result-file"], JSON.stringify(result));
    }
    if (values.json) {
      process.stdout.write(`${JSON.stringify(result)}
`);
    } else {
      printDiagnostics(result.diagnostics);
      process.stderr.write(result.ok ? `✔ Built ${result.areas.map((area) => `${area.area} at ${area.mount} (${area.durationMs} ms)`).join(", ")}: ${result.fileCount} files, ${(result.totalBytes / 1024).toFixed(0)} KB in ${outDir}
` : `Build failed
`);
    }
    process.exit(result.ok ? 0 : 1);
  }
  if (command === "dev") {
    const target = values.target ? await readBuildTarget(values.target) : undefined;
    const { area } = values;
    if (area !== undefined && area !== "blog" && area !== "changelog") {
      throw new UsageError("--area must be blog or changelog");
    }
    const mounts = normalizeSiteMounts(localMounts(siteRoot, target, area, parseMountFlags(values.mount)));
    const defaultConfig = localDefaultConfig(siteRoot, target);
    const requestedPort = Number(values.port ?? "4321");
    if (!Number.isInteger(requestedPort) || requestedPort < 1 || requestedPort > 65533) {
      throw new UsageError("--port must be an integer between 1 and 65533");
    }
    const port = await findUnusedPort(requestedPort);
    if (port !== requestedPort) {
      process.stderr.write(`Port ${requestedPort} is in use, using ${port} instead.
`);
    }
    const workDir = await realpath(await mkdtemp2(join16(tmpdir(), "notra-sites-dev-")));
    const mounted = listMountedAreas(mounts);
    const areas = [];
    let nextPort = port + 1;
    const addArea = async (entry, language) => {
      const areaPort = await findFreePort(nextPort);
      nextPort = areaPort + 1;
      const segment = language?.toLowerCase();
      const area = {
        area: entry.area,
        mount: segment ? joinMountPath(entry.mount, segment) : entry.mount,
        ...segment ? { segment, language } : {},
        port: areaPort,
        paramsPath: join16(workDir, `params.dev.${segment ? `${entry.area}.${segment}` : entry.area}.json`)
      };
      areas.push(area);
      return area;
    };
    try {
      for (const entry of mounted) {
        await addArea(entry);
      }
    } catch (error) {
      await rm6(workDir, { recursive: true, force: true });
      throw error;
    }
    const selected = areas.find((entry) => entry.area === values.area && !entry.segment) ?? areas[0];
    if (!selected) {
      process.exit(1);
    }
    const ordered = [selected, ...areas.filter((area) => area !== selected)];
    const documentSession = randomBytes2(18).toString("base64url");
    let documentGeneration = 0;
    let announced = false;
    let running = [];
    let siteErrors = [];
    let redirects = [];
    let languageCookie;
    let translatedPages = new Set;
    const stopAreas = async () => {
      const stopping = running;
      running = [];
      await Promise.all(stopping.map(stopAstroDev));
    };
    const refresh = createDevRefresh({
      params: {
        area: selected.area,
        mount: selected.mount,
        publicOrigin: `http://localhost:${port}`,
        hostingDomain: target?.hostingDomain,
        websiteHost: target?.websiteHost,
        siteId: "local",
        deploymentId: "local",
        noindex: true,
        includeDrafts: true,
        branding: target?.branding ?? true,
        workDir,
        mounts
      },
      prepare: () => prepareSite({
        siteRoot,
        workDir,
        incremental: true,
        defaultConfig
      }),
      writeOgImages,
      printDiagnostics: (diagnostics) => {
        siteErrors = diagnostics.filter((diagnostic) => diagnostic.severity === "error");
        printDiagnostics(diagnostics);
      },
      reportError: (error) => process.stderr.write(`${String(error)}
`),
      publish: async (params, isCurrent) => {
        const languages = new Map(params.config.translations.map((language) => [
          language.toLowerCase(),
          language
        ]));
        for (const area of [...areas]) {
          if (area.segment && languages.get(area.segment) !== area.language) {
            areas.splice(areas.indexOf(area), 1);
            ordered.splice(ordered.indexOf(area), 1);
          }
        }
        for (const [segment, language] of languages) {
          for (const entry of mounted) {
            const conflict = translationMountConflicts([
              {
                area: entry.area,
                mount: joinMountPath(entry.mount, segment),
                language,
                segment
              }
            ], mounts);
            if (conflict.length > 0) {
              printDiagnostics(conflict);
              continue;
            }
            if (!areas.some((area) => area.area === entry.area && area.segment === segment)) {
              const added = await addArea(entry, language);
              ordered.push(added);
              if (announced) {
                process.stderr.write(`Previewing ${added.area} in ${language} at http://localhost:${port}${added.mount}
`);
              }
            }
          }
        }
        for (const area of areas) {
          const temporaryPath = `${area.paramsPath}.tmp`;
          await writeBuildParams(temporaryPath, paramsForArea(params, area));
          if (!isCurrent()) {
            return false;
          }
          renameSync(temporaryPath, area.paramsPath);
        }
        redirects = siteRedirectRules(params.config.redirects);
        languageCookie = params.config.languageCookie;
        translatedPages = new Set((params.translations?.pages ?? []).map((page) => `${page.area}:${page.segment}:${page.slug}`));
        return true;
      },
      runAstro: async (astroCommand) => {
        await stopAreas();
        if (astroCommand === "stop") {
          return 0;
        }
        documentGeneration += 1;
        for (const area of areas) {
          area.documentToken = `${documentSession}.${documentGeneration}`;
        }
        running = await startDevAreas(TOOLCHAIN_ROOT, areas) ?? [];
        return running.length === areas.length ? 0 : 1;
      }
    });
    let watchedRefresh;
    let proxy;
    let watcher;
    let stopping;
    const stop = () => {
      stopping ??= (async () => {
        watcher?.close();
        proxy?.close();
        await refresh.shutdown();
        await rm6(workDir, { recursive: true, force: true });
      })();
      return stopping;
    };
    let interrupted = false;
    const onSignal = () => {
      interrupted = true;
      stop().then(() => process.exit(0)).catch((error) => {
        process.stderr.write(`${String(error)}
`);
        process.exit(1);
      });
    };
    process.on("SIGINT", onSignal);
    process.on("SIGTERM", onSignal);
    process.on("SIGHUP", onSignal);
    try {
      const followsSections = !(target || values.mount?.length);
      let sectionsNotice = null;
      watcher = watch2(siteRoot, { recursive: true }, (_event, filename) => {
        if (followsSections && filename === SITE_CONFIG_FILENAME) {
          const notice = sectionsRestartNotice(siteRoot, mounts);
          if (notice && notice !== sectionsNotice) {
            process.stderr.write(`${notice}
`);
          }
          sectionsNotice = notice;
        }
        const requested = refresh.refresh(150);
        if (requested !== watchedRefresh) {
          watchedRefresh = requested;
          requested.catch((error) => process.stderr.write(`${String(error)}
`));
        }
      });
      proxy = await startDevProxy(port, mounts, ordered, async () => {
        await watchedRefresh;
      }, () => siteErrors, () => redirects, () => languageCookie, () => translatedPages);
      if (interrupted) {
        proxy.close();
        await stop();
        process.exit(0);
      }
      watchedRefresh = refresh.refresh();
      const started = await watchedRefresh;
      if (interrupted) {
        await stop();
        process.exit(0);
      }
      const urls = areas.map((area) => `${area.area}${area.language ? ` in ${area.language}` : ""} at http://localhost:${port}${area.mount}`).join(", ");
      process.stderr.write(started ? `Previewing ${urls}
` : `Fix the errors above to preview ${urls}. Waiting for changes...
`);
      announced = true;
      await new Promise(() => {
        return;
      });
    } catch (error) {
      await stop();
      throw error;
    }
  }
  process.stderr.write(`${USAGE}
`);
  process.exit(command ? 1 : 0);
}
main().catch((error) => {
  let message = String(error);
  const code = error?.code;
  if (error instanceof UsageError || error instanceof TypeError && code?.startsWith("ERR_PARSE_ARGS")) {
    message = error.message;
  } else if (error instanceof Error) {
    message = error.stack ?? error.message;
  }
  process.stderr.write(`${message}
`);
  process.exit(1);
});
