import type { Metadata } from "next";
import ShopContent from "@/components/ShopContent";
import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { STORE_LAUNCHED } from "@/lib/storeStatus";
import { serializeJsonLd } from "@/lib/jsonLd";
import {
  buildAlternates,
  isLocale,
  defaultLocale,
  localizedPath,
  SITE_ORIGIN,
  type Locale,
} from "@/lib/i18n";

const META = {
  ar: {
    title: "تسوق زيت الزيتون والمنتجات التراثية",
    description:
      "تسوق زيت زيتون فلسطيني بكر ممتاز، زعتر بلدي، فريكة ومنتجات تراثية طبيعية من متجر مناجل.",
  },
  en: {
    title: "Shop Olive Oil & Heritage Products",
    description:
      "Shop Palestinian extra virgin olive oil, za'atar, freekeh and natural heritage products from the Manajel store.",
  },
} as const;

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const locale: Locale = isLocale(params.locale) ? params.locale : defaultLocale;
  const m = META[locale];
  return {
    title: m.title,
    description: m.description,
    alternates: buildAlternates("/shop", locale),
  };
}

// Cache this page at the edge for 1 hour (3600 seconds)
export const revalidate = 3600;

// The catalogue itself is rendered client-side, so this server-side ItemList is
// what search engines and AI answer engines use to see the full product range.
async function getCatalogueJsonLd(locale: Locale) {
  try {
    const products = await prisma.product.findMany({
      select: { id: true, slug: true, name: true, price: true, inStock: true },
      orderBy: { displayOrder: "asc" },
    });

    const productUrl = (p: { slug: string | null; id: string }) =>
      `${SITE_ORIGIN}${localizedPath(`/products/${p.slug || p.id}`, locale)}`;

    return {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "منتجات مناجل — Manajel products",
      numberOfItems: products.length,
      // Before launch the entries are plain name+url list items: a nested
      // Product without offers is reported as an error by Google, and it could
      // not produce a rich result anyway while prices are withheld.
      itemListElement: products.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: product.name,
        url: productUrl(product),
        ...(STORE_LAUNCHED
          ? {
              item: {
                "@type": "Product",
                name: product.name,
                url: productUrl(product),
                offers: {
                  "@type": "Offer",
                  priceCurrency: "ILS",
                  price: product.price,
                  availability: product.inStock
                    ? "https://schema.org/InStock"
                    : "https://schema.org/OutOfStock",
                },
              },
            }
          : {}),
      })),
    };
  } catch (error) {
    console.error("[shop] failed to build ItemList:", error);
    return null;
  }
}

export default async function Shop({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : defaultLocale;
  const jsonLd = await getCatalogueJsonLd(locale);

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      ) : null}
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
        <ShopContent />
      </Suspense>
    </>
  );
}
