import type { SitePageKind } from "../types/site-files";
import type { PageLanguage } from "../types/translations";
import { mountPath } from "../utils/paths";
import { languageName } from "../utils/site-language";
import { href, params } from "./params";

const translations = params.translations ?? { units: [], pages: [] };

/** This section in every language it's built in, the site's own first. */
const sectionUnits = translations.units.filter(
  (unit) => unit.area === params.area
);

const baseLanguage = (tag: string) => new Intl.Locale(tag).language;

/**
 * "Deutsch" for de-AT unless the site also has another German, where the
 * region tells them apart, like "Deutsch (Österreich)".
 */
function unitName(tag: string): string {
  const base = baseLanguage(tag);
  const shared = sectionUnits.filter(
    (unit) => baseLanguage(unit.language) === base
  );
  return languageName(shared.length > 1 ? tag : base);
}

/** The path of another section in this build's language, else in the site's. */
export function sectionMount(area: "blog" | "changelog"): string | undefined {
  const units = translations.units.filter((unit) => unit.area === area);
  return (
    units.find((unit) => unit.segment === params.segment)?.mount ??
    units.find((unit) => !unit.segment)?.mount ??
    params.mounts[area]
  );
}

/** A language's home lists something: the site's own, or one with a listed translation. */
function hasListedPages(segment: string | undefined): boolean {
  return (
    segment === undefined ||
    translations.pages.some(
      (page) =>
        page.area === params.area && page.segment === segment && !page.hidden
    )
  );
}

function translatedIn(slug: string, segment: string | undefined): boolean {
  return (
    segment === undefined ||
    translations.pages.some(
      (page) =>
        page.area === params.area &&
        page.slug === slug &&
        page.segment === segment
    )
  );
}

/**
 * The page in every language of its section, for the language switcher and
 * hreflang links. An entry links to its translations; a section home to the
 * other homes; other pages (tags, authors, 404) to the other homes too, but
 * not as translations of themselves.
 */
export function pageLanguages(
  page: SitePageKind,
  pathname: string
): PageLanguage[] {
  if (sectionUnits.length < 2) {
    return [];
  }
  const own = href();
  const rest =
    pathname === own
      ? ""
      : pathname.slice(own === "/" ? 1 : own.length + 1).replace(/\/+$/, "");
  const slug = page === "entry" ? rest : null;
  const units = sectionUnits.filter(
    (unit) =>
      unit.segment === params.segment ||
      hasListedPages(unit.segment) ||
      (slug !== null && translatedIn(slug, unit.segment))
  );
  if (units.length < 2) {
    return [];
  }
  return units.map((unit) => {
    const translated =
      page === "index" || (slug !== null && translatedIn(slug, unit.segment));
    return {
      language: unit.language,
      name: unitName(unit.language),
      href: translated && slug ? mountPath(unit.mount, slug) : unit.mount,
      current: unit.segment === params.segment,
      translated,
    };
  });
}

/** The site's own language, which hreflang's x-default points at. */
export function isSiteLanguage(tag: string): boolean {
  return sectionUnits.find((unit) => !unit.segment)?.language === tag;
}

/** This section's translations that list posts, for the sitemap. */
export function listedTranslations() {
  return sectionUnits.filter(
    (unit) => unit.segment && hasListedPages(unit.segment)
  );
}

/** Translations of an entry of this section, for the sitemap. */
export function entryTranslations(slug: string) {
  return translations.pages.flatMap((page) => {
    const unit = sectionUnits.find(
      (candidate) => candidate.segment === page.segment
    );
    return page.area === params.area && page.slug === slug && unit
      ? [{ ...page, href: mountPath(unit.mount, slug) }]
      : [];
  });
}
