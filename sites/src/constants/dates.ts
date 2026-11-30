export const DATE_FORMAT_OPTIONS = {
  short: { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" },
  long: { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

/** Mirrors SITE_ENTRY_DATE_TIME_WITHOUT_OFFSET in @notra/sites-core, which the theme can't import at runtime. */
export const DATE_TIME_WITHOUT_OFFSET =
  /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[Tt ](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?)?$/;
