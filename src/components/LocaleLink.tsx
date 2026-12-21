"use client";

import Link from "next/link";
import { forwardRef } from "react";
import type { ComponentPropsWithoutRef } from "react";
import { useLocale } from "@/contexts/LanguageContext";
import { maybeLocalize } from "@/lib/i18n";

type LinkProps = ComponentPropsWithoutRef<typeof Link>;

/**
 * Drop-in replacement for next/link that prefixes internal app routes with the
 * current locale (e.g. href="/shop" -> "/ar/shop"). External links, API routes
 * and static assets pass through untouched (see `shouldLocalize`).
 *
 * Usage: change `import Link from "next/link"` to
 * `import Link from "@/components/LocaleLink"` — the JSX stays the same.
 *
 * Must be rendered inside <LanguageProvider>. The global-error boundary runs
 * outside the provider, so it keeps using next/link directly.
 */
const LocaleLink = forwardRef<HTMLAnchorElement, LinkProps>(function LocaleLink(
  { href, ...rest },
  ref
) {
  const locale = useLocale();
  const localizedHref = typeof href === "string" ? maybeLocalize(href, locale) : href;
  return <Link ref={ref} href={localizedHref} {...rest} />;
});

export default LocaleLink;
