"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/contexts/LanguageContext";
import { maybeLocalize } from "@/lib/i18n";

/**
 * Wraps next/navigation's useRouter so `push`/`replace` automatically prefix
 * internal app routes with the current locale (e.g. push("/cart") navigates to
 * "/ar/cart"). External URLs, API routes and static assets pass through.
 *
 * Pass app paths WITHOUT a locale prefix: push("/login"), not "/ar/login".
 * Must be used inside <LanguageProvider>.
 */
export function useLocaleRouter() {
  const router = useRouter();
  const locale = useLocale();
  // Memoised so the returned object is referentially stable across renders —
  // several components put `router` in useEffect dependency arrays, and a fresh
  // object each render would retrigger those effects (and their navigations).
  return useMemo(
    () => ({
      push: (href: string, options?: Parameters<typeof router.push>[1]) =>
        router.push(maybeLocalize(href, locale), options),
      replace: (href: string, options?: Parameters<typeof router.replace>[1]) =>
        router.replace(maybeLocalize(href, locale), options),
      prefetch: (href: string, options?: Parameters<typeof router.prefetch>[1]) =>
        router.prefetch(maybeLocalize(href, locale), options),
      back: () => router.back(),
      forward: () => router.forward(),
      refresh: () => router.refresh(),
    }),
    [router, locale]
  );
}
