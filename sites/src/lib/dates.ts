import { DATE_FORMAT_OPTIONS } from "../constants/dates";
import { language } from "./i18n";
import { config } from "./params";

const dateFormat = new Intl.DateTimeFormat(
  language,
  DATE_FORMAT_OPTIONS[config.metadata.dateFormat]
);

export function formatDate(date: Date): string {
  return dateFormat.format(date);
}
