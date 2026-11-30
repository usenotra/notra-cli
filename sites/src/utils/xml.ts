import { XML_INVALID_CHARACTERS } from "../constants/xml";

export const escapeXml = (value: string) =>
  value
    .replace(XML_INVALID_CHARACTERS, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
