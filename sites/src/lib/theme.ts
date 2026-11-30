import { FAVICON_DIR } from "../constants/favicons";
import {
  BASE_LAYOUT_WIDTH_REM,
  LAYOUT_CONTAINERS_REM,
} from "../constants/theme";
import { readableOn } from "../utils/color";
import { fallbackFaviconHost } from "../utils/favicons";
import { declaredFonts, preloadFaces } from "../utils/theme-fonts";
import { assetUrl, config, href, params } from "./params";

function fontStack(family: string | undefined, fallback: string): string {
  if (!family) {
    return fallback;
  }
  const sized = params.fontFallbacks?.some((font) => font.family === family);
  return sized
    ? `"${family}", "${family} Fallback", ${fallback}`
    : `"${family}", ${fallback}`;
}

export function themeStyle(): string {
  const { colors, background, fonts } = config;
  const button = colors.dark ?? colors.primary;
  const root = [
    `--primary: ${colors.primary}`,
    `--primary-dark-mode: ${colors.light ?? colors.primary}`,
    `--primary-button: ${button}`,
    `--primary-foreground: ${readableOn(button)}`,
  ];
  const light: string[] = [];
  const dark: string[] = [];
  root.push(...layoutWidths());
  const image = background.image;
  const lightImage = assetUrl(typeof image === "string" ? image : image?.light);
  const darkImage = assetUrl(typeof image === "string" ? image : image?.dark);
  if (lightImage) {
    root.push(`--page-image: url(${JSON.stringify(lightImage)})`);
  }
  if (darkImage && darkImage !== lightImage) {
    dark.push(`--page-image: url(${JSON.stringify(darkImage)})`);
  }
  if (background.color?.light) {
    light.push(
      `--page-background: ${background.color.light}`,
      `--notra-background: ${background.color.light}`,
      "--notra-card: color-mix(in oklab, white 60%, var(--background))",
      "--notra-muted: color-mix(in oklab, var(--foreground) 5%, var(--background))"
    );
  }
  if (background.color?.dark) {
    dark.push(
      `--page-background: ${background.color.dark}`,
      `--notra-background: ${background.color.dark}`,
      "--notra-card: color-mix(in oklab, var(--foreground) 3%, var(--background))",
      "--notra-muted: color-mix(in oklab, var(--foreground) 10%, var(--background))"
    );
  }
  const body = fonts?.body?.family ?? fonts?.family;
  const heading = fonts?.heading?.family ?? fonts?.family;
  if (body) {
    root.push(
      `--font-body: ${fontStack(body, "ui-sans-serif, system-ui, sans-serif")}`
    );
  }
  if (heading) {
    root.push(`--font-heading: ${fontStack(heading, "var(--font-body)")}`);
  }
  const headingWeight = fonts?.heading?.weight;
  if (headingWeight) {
    root.push(`--font-heading-weight: ${headingWeight}`);
  }
  const bodyWeight = fonts?.body?.weight ?? fonts?.weight;
  if (bodyWeight) {
    root.push(`--font-body-weight: ${bodyWeight}`);
  }
  const css = `html:root{${root.join(";")}}${light.length ? `html:root:not(.dark){${light.join(";")}}` : ""}${dark.length ? `html.dark{${dark.join(";")}}` : ""}`;
  return css.replaceAll("<", "\\3c ");
}

function layoutWidths(): string[] {
  const width = config.layout.width;
  if (width === BASE_LAYOUT_WIDTH_REM) {
    return [];
  }
  if (width === "full") {
    return ["--layout-index: 100%", "--layout-post: 100%"];
  }
  const scale = width / BASE_LAYOUT_WIDTH_REM;
  return Object.entries(LAYOUT_CONTAINERS_REM).map(
    ([name, rem]) =>
      `--layout-${name}: ${Math.round(rem * scale * 100) / 100}rem`
  );
}

export function fontFaces(): string {
  const faces = declaredFonts(config.fonts)
    .filter((font) => font.source)
    .map((font) => {
      const url = assetUrl(font.source) ?? font.source;
      const style = font.style === "italic" ? ";font-style:italic" : "";
      return `@font-face{font-family:"${font.family}";src:url("${url}") format("${font.format ?? "woff2"}");font-weight:${font.weight ?? "100 900"}${style};font-display:swap}`;
    });
  const fallbacks = (params.fontFallbacks ?? []).map(
    (font) =>
      `@font-face{font-family:"${font.family} Fallback";src:local("${font.local}");size-adjust:${font.sizeAdjust}%;ascent-override:${font.ascentOverride}%;descent-override:${font.descentOverride}%;line-gap-override:${font.lineGapOverride}%}`
  );
  return [...faces, ...fallbacks].join("").replaceAll("<", "\\3c ");
}

/** Mount-aware URLs of the body and heading font files worth fetching before CSS asks for them. */
export function fontPreloads(): string[] {
  return preloadFaces(config.fonts).flatMap((font) => {
    const url = assetUrl(font.source);
    return url ? [url] : [];
  });
}

export function fontStylesheetUrl(): string | undefined {
  return assetUrl(params.fontStylesheet);
}

export function decorationClass(): string {
  return config.background.decoration === "none"
    ? ""
    : `decoration-${config.background.decoration}`;
}

export function logoFor(mode: "light" | "dark"): string | undefined {
  const logo = config.logo;
  return assetUrl(typeof logo === "string" ? logo : logo?.[mode]);
}

export function faviconFor(mode: "light" | "dark"): string | undefined {
  const favicon = config.favicon;
  return assetUrl(typeof favicon === "string" ? favicon : favicon?.[mode]);
}

/** The tab icon: blog.json's favicon, else the website's, which the worker serves. */
export function tabIconFor(mode: "light" | "dark"): string | undefined {
  const favicon = faviconFor(mode);
  if (favicon) {
    return favicon;
  }
  const host = fallbackFaviconHost(config, params);
  return host ? href(`${FAVICON_DIR}/${host}`) : undefined;
}
