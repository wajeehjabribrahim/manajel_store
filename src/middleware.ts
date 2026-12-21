import { NextRequest, NextResponse } from "next/server";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n";

type Bucket = {
  count: number;
  resetAt: number;
};

const globalForRateLimit = globalThis as typeof globalThis & {
  __manajelRateLimitStore__?: Map<string, Bucket>;
};

const rateLimitStore =
  globalForRateLimit.__manajelRateLimitStore__ ?? new Map<string, Bucket>();

if (!globalForRateLimit.__manajelRateLimitStore__) {
  globalForRateLimit.__manajelRateLimitStore__ = rateLimitStore;
}

function getClientIp(request: NextRequest) {
  // Prefer platform-set values the client cannot forge. The leftmost
  // x-forwarded-for entry is attacker-controlled, so it is only a last resort
  // for local development where neither of the others is set.
  if (request.ip) {
    return request.ip;
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }

  return "unknown";
}

// First-layer burst protection only — the durable per-action limits live in
// lib/rateLimit.ts. Kept generous because carrier-grade NAT puts many real
// customers behind a single IP.
function getRateLimitConfig(pathname: string) {
  if (pathname.startsWith("/api/auth")) {
    return { key: "auth", limit: 60, windowMs: 60_000 };
  }
  if (pathname.startsWith("/api/orders")) {
    return { key: "orders", limit: 120, windowMs: 60_000 };
  }
  return { key: "contact", limit: 40, windowMs: 60_000 };
}

// Cookie written by the client when the visitor picks a language, so a bare URL
// (or a returning visitor) is sent to the locale they chose last time.
const LOCALE_COOKIE = "manajel-locale";

function pickLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;

  const accept = (request.headers.get("accept-language") || "").toLowerCase();
  for (const part of accept.split(",")) {
    const primary = part.trim().split(";")[0].split("-")[0];
    if (primary === "ar") return "ar";
    if (primary === "en") return "en";
  }
  return defaultLocale;
}

function hasLocalePrefix(pathname: string): boolean {
  return /^\/(?:ar|en)(?:\/|$)/.test(pathname);
}

// Paths that are NOT localized pages: API, Next internals, the static landing
// and its assets, Sentry's tunnel, images, and any file with an extension.
function isNonPagePath(pathname: string): boolean {
  return (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/monitoring") ||
    pathname.startsWith("/landing") ||
    pathname === "/favicon.png" ||
    pathname === "/favicon.ico" ||
    pathname.startsWith("/images") ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip noisy NextAuth client endpoints to avoid false 429s and keep them out
  // of the locale logic entirely.
  if (
    pathname === "/api/auth/session" ||
    pathname.startsWith("/api/auth/session/") ||
    pathname === "/api/auth/_log" ||
    pathname.startsWith("/api/auth/_log/")
  ) {
    return NextResponse.next();
  }

  // --- Rate limiting for the write-heavy API routes (runs regardless of locale) ---
  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/orders") ||
    pathname.startsWith("/api/contact")
  ) {
    const { key, limit, windowMs } = getRateLimitConfig(pathname);
    const ip = getClientIp(request);
    const bucketKey = `${key}:${ip}`;
    const now = Date.now();
    const existing = rateLimitStore.get(bucketKey);

    if (!existing || existing.resetAt <= now) {
      rateLimitStore.set(bucketKey, { count: 1, resetAt: now + windowMs });
      return NextResponse.next();
    }
    if (existing.count >= limit) {
      const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }
    existing.count += 1;
    rateLimitStore.set(bucketKey, existing);
    return NextResponse.next();
  }

  // Everything non-page (other API, assets, static landing) passes through.
  if (isNonPagePath(pathname)) {
    return NextResponse.next();
  }

  // --- Legacy pre-locale URLs: 301 to the default-locale equivalent, dropping
  //     the old /store segment. Preserves existing search rankings. ---
  if (pathname === "/store") {
    const url = request.nextUrl.clone();
    url.pathname = `/${defaultLocale}/home`;
    return NextResponse.redirect(url, 301);
  }
  if (pathname.startsWith("/store/")) {
    const url = request.nextUrl.clone();
    url.pathname = `/${defaultLocale}${pathname.slice("/store".length)}`;
    return NextResponse.redirect(url, 301);
  }
  // Old catalog URL -> default-locale catalog.
  if (pathname === "/catalog" || pathname === "/catalog/") {
    const url = request.nextUrl.clone();
    url.pathname = `/${defaultLocale}/catalog`;
    return NextResponse.redirect(url, 301);
  }

  // --- Already-localized page: set cache headers for shop/product pages. ---
  if (hasLocalePrefix(pathname)) {
    const response = NextResponse.next();
    const bare = pathname.replace(/^\/(?:ar|en)/, "") || "/";
    if (bare === "/shop" || bare.startsWith("/shop/") || bare.startsWith("/products/")) {
      response.headers.set("Cache-Control", "public, max-age=3600");
    }
    return response;
  }

  // --- A page path with no locale prefix (incl. "/"): send the visitor to
  //     their preferred locale. Temporary (307) because the target depends on
  //     the visitor, not on a permanent URL move. ---
  const locale = pickLocale(request);
  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
  return NextResponse.redirect(url, 307);
}

export const config = {
  matcher: [
    // Run on everything except Next internals and files with an extension.
    // API routes still match (needed for rate limiting) and are handled above.
    "/((?!_next/static|_next/image).*)",
  ],
};
