import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { locales, defaultLocale, localizedPath, SITE_ORIGIN } from "@/lib/i18n";

// Regenerated hourly so new products appear without a redeploy.
export const revalidate = 3600;

// hreflang alternates for a bare path, shared by both locale entries.
function languagesFor(barePath: string): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const l of locales) {
    languages[l] = `${SITE_ORIGIN}${localizedPath(barePath, l)}`;
  }
  languages["x-default"] = `${SITE_ORIGIN}${localizedPath(barePath, defaultLocale)}`;
  return languages;
}

// Emit one sitemap entry per locale for a bare path, each carrying the full
// hreflang alternate set (Google reads these as <xhtml:link> entries).
function localizedEntries(
  barePath: string,
  opts: { lastModified: Date; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number }
): MetadataRoute.Sitemap {
  const languages = languagesFor(barePath);
  return locales.map((l) => ({
    url: `${SITE_ORIGIN}${localizedPath(barePath, l)}`,
    lastModified: opts.lastModified,
    changeFrequency: opts.changeFrequency,
    priority: opts.priority,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticPages: MetadataRoute.Sitemap = [
    ...localizedEntries("/", { lastModified: now, changeFrequency: "monthly", priority: 1.0 }),
    ...localizedEntries("/home", { lastModified: now, changeFrequency: "weekly", priority: 0.9 }),
    ...localizedEntries("/shop", { lastModified: now, changeFrequency: "daily", priority: 0.9 }),
    ...localizedEntries("/wholesale", { lastModified: now, changeFrequency: "monthly", priority: 0.8 }),
    ...localizedEntries("/catalog", { lastModified: now, changeFrequency: "monthly", priority: 0.7 }),
    ...localizedEntries("/about", { lastModified: now, changeFrequency: "monthly", priority: 0.7 }),
    ...localizedEntries("/contact", { lastModified: now, changeFrequency: "monthly", priority: 0.6 }),
    ...localizedEntries("/faq", { lastModified: now, changeFrequency: "monthly", priority: 0.6 }),
    ...localizedEntries("/privacy-policy", { lastModified: now, changeFrequency: "yearly", priority: 0.3 }),
    ...localizedEntries("/shipping-policy", { lastModified: now, changeFrequency: "yearly", priority: 0.3 }),
    ...localizedEntries("/return-policy", { lastModified: now, changeFrequency: "yearly", priority: 0.3 }),
  ];

  try {
    const products = await prisma.product.findMany({
      select: { id: true, slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    });

    const productEntries = products.flatMap((product) =>
      localizedEntries(`/products/${product.slug || product.id}`, {
        lastModified: product.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      })
    );

    return [...staticPages, ...productEntries];
  } catch (error) {
    // Never let a DB hiccup produce an empty sitemap.
    console.error("[sitemap] failed to load products:", error);
    return staticPages;
  }
}
