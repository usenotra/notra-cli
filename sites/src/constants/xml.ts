/** Characters XML 1.0 doesn't allow anywhere, not even escaped: C0 controls besides tab and newlines, U+FFFE, U+FFFF and unpaired surrogates. */
export const XML_INVALID_CHARACTERS =
  // oxlint-disable-next-line no-control-regex -- Matching the controls XML forbids is the point.
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
