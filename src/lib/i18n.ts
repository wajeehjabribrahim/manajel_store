/**
 * Locale routing helpers — the single source of truth for building and parsing
 * the `/ar` and `/en` URL prefixes.
 *
 * The site serves every public page under a locale prefix so each language has
 * its own indexable URL (with hreflang linking the pair). Arabic is the default
 * because the store's primary market searches in Arabic.
 *
 * Keep ALL locale-prefix string manipulation here so there is exactly one place
 * that knows the URL shape — components call `localizedPath` / `swapLocale`
 * rather than concatenating prefixes by hand.
 */

export const locales = ["ar", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ar";

export function isLocale(value: unknown): value is Locale {
  return value === "ar" || value === "en";
}

export function localeDir(locale: Locale): "rtl" | "ltr" {
  return locale === "ar" ? "rtl" : "ltr";
}

/** The leading `/ar` or `/en` of a path, or null when there is none. */
export function getLocaleFromPath(path: string): Locale | null {
  const match = path.match(/^\/(ar|en)(?:\/|$)/);
  return match ? (match[1] as Locale) : null;
}

/**
 * Strip a leading locale prefix, returning the bare app path.
 *   "/ar/shop" -> "/shop"
 *   "/en"      -> "/"
 *   "/shop"    -> "/shop"  (unchanged when there is no prefix)
 */
export function stripLocale(path: string): string {
  const match = path.match(/^\/(?:ar|en)(\/.*)?$/);
  if (match) {
    return match[1] && match[1] !== "" ? match[1] : "/";
  }
  return path || "/";
}

/**
 * Build a locale-prefixed path from a bare app path. Any existing locale prefix
 * is replaced, so this is safe to call on already-prefixed paths.
 *   localizedPath("/shop", "ar") -> "/ar/shop"
 *   localizedPath("/", "en")     -> "/en"
 *   localizedPath("/ar/cart","en") -> "/en/cart"
 */
export function localizedPath(path: string, locale: Locale): string {
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  const bare = stripLocale(withSlash);
  if (bare === "/") return `/${locale}`;
  return `/${locale}${bare}`;
}

/** Swap the locale of a (possibly prefixed) path to `locale`, keeping the rest. */
export function swapLocale(path: string, locale: Locale): string {
  return localizedPath(stripLocale(path), locale);
}

/**
 * Whether an href is an internal app route that should receive a locale prefix.
 * Excludes external links, API routes, Next internals, static assets (anything
 * with a file extension in its last segment, e.g. index.html / logo.jpg), the
 * static landing, and Sentry's tunnel.
 */
export function shouldLocalize(href: string): boolean {
  if (!href.startsWith("/")) return false; // external, #, mailto:, tel:, protocol-relative via //
  if (href.startsWith("//")) return false;
  if (href.startsWith("/api")) return false;
  if (href.startsWith("/_next")) return false;
  if (href.startsWith("/images")) return false;
  if (href.startsWith("/landing")) return false;
  if (href.startsWith("/monitoring")) return false;
  const lastSegment = href.split(/[?#]/)[0].split("/").pop() || "";
  if (lastSegment.includes(".")) return false; // a file, not a route
  return true;
}

/** Prefix an href with the locale when it is an internal route; otherwise leave it as-is. */
export function maybeLocalize(href: string, locale: Locale): string {
  return shouldLocalize(href) ? localizedPath(href, locale) : href;
}

/** Absolute site origin used for canonical / hreflang / sitemap URLs. */
export const SITE_ORIGIN = "https://www.mnajel.com";

/**
 * The `alternates` block for Next metadata: a canonical for the current locale
 * plus hreflang entries for every locale and x-default (Arabic).
 *   barePath is the app path WITHOUT a locale prefix, e.g. "/shop" or "/".
 */
export function buildAlternates(barePath: string, locale: Locale) {
  const languages: Record<string, string> = {};
  for (const l of locales) {
    languages[l] = `${SITE_ORIGIN}${localizedPath(barePath, l)}`;
  }
  languages["x-default"] = `${SITE_ORIGIN}${localizedPath(barePath, defaultLocale)}`;
  return {
    canonical: `${SITE_ORIGIN}${localizedPath(barePath, locale)}`,
    languages,
  };
}
