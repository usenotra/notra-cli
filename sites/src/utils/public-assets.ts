import {
  CSS_URL,
  SRCSET_ATTRIBUTE,
  URL_ATTRIBUTE,
  URL_START,
} from "../constants/public-assets";
import { srcsetCandidates } from "./srcset";

function mountPublicUrl(
  url: string,
  mount: string,
  publicFiles: ReadonlySet<string>
): string {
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

export function rewritePublicAssetUrls(
  html: string,
  mount: string,
  publicFiles: ReadonlySet<string>
): string {
  if (mount === "/" || publicFiles.size === 0) {
    return html;
  }
  const rewrite = (url: string) => mountPublicUrl(url, mount, publicFiles);
  return html
    .replace(
      URL_ATTRIBUTE,
      (_whole, name: string, quote: string, url: string) =>
        `${name}=${quote}${rewrite(url)}${quote}`
    )
    .replace(
      SRCSET_ATTRIBUTE,
      (
        _whole,
        name: string,
        double: string | undefined,
        single: string | undefined
      ) => {
        const quote = double === undefined ? "'" : '"';
        let value = double ?? single ?? "";
        // From the end, so earlier offsets stay valid.
        for (const { url, start, end } of srcsetCandidates(value).reverse()) {
          if (url.startsWith("/")) {
            value = value.slice(0, start) + rewrite(url) + value.slice(end);
          }
        }
        return `${name}=${quote}${value}${quote}`;
      }
    );
}

// Astro's dev server runs Vite at base "/", so absolute public-file URLs in
// stylesheets miss the mount that production builds add.
export function rewritePublicCssUrls(
  css: string,
  mount: string,
  publicFiles: ReadonlySet<string>
): string {
  if (mount === "/" || publicFiles.size === 0) {
    return css;
  }
  return css.replace(
    CSS_URL,
    (_whole, open: string, quote: string, url: string, close: string) =>
      `${open}${quote}${mountPublicUrl(url, mount, publicFiles)}${close}`
  );
}

/**
 * Points public-file URLs that Vite prefixed with a translation's path, like
 * `/blog/de/images/a.png` in its CSS, back at the section that serves them
 * (`/blog/images/a.png`). Translations don't get their own copy of public/.
 */
export function retargetPublicUrls(
  text: string,
  from: string,
  to: string,
  publicFiles: ReadonlySet<string>
): string {
  if (from === to || from === "/" || publicFiles.size === 0) {
    return text;
  }
  const target = to === "/" ? "" : to;
  return text.replaceAll(from, (whole, offset: number) => {
    // Only a path that starts a URL, not the same text inside another one,
    // like https://cdn.example/blog/de/images/a.png.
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
