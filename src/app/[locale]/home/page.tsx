import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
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
    title: "المتجر — زيت زيتون فلسطيني بكر ممتاز ومنتجات تراثية",
    description:
      "متجر مناجل يقدم زيت زيتون فلسطيني بكر ممتاز معصور على البارد ومنتجات تراثية عالية الجودة من المزارع مباشرة.",
    ogTitle: "متجر مناجل — زيت زيتون فلسطيني ومنتجات تراثية",
    nav: ["المتجر", "من نحن", "تواصل معنا", "الأسئلة الشائعة", "زيت الزيتون", "الزعتر البلدي"],
    home: "مناجل — الصفحة الرئيسية",
    store: "المتجر",
  },
  en: {
    title: "Store — Palestinian Extra Virgin Olive Oil & Heritage Products",
    description:
      "The Manajel store offers Palestinian extra virgin olive oil, cold-extracted, and high-quality heritage products straight from the farms.",
    ogTitle: "Manajel Store — Palestinian Olive Oil & Heritage Products",
    nav: ["Store", "About", "Contact", "FAQ", "Olive Oil", "Za'atar"],
    home: "Manajel — Home",
    store: "Store",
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
    alternates: buildAlternates("/home", locale),
    openGraph: {
      title: m.ogTitle,
      url: `${SITE_ORIGIN}${localizedPath("/home", locale)}`,
    },
  };
}

export default function Home({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : defaultLocale;
  const m = META[locale];
  const abs = (barePath: string) => `${SITE_ORIGIN}${localizedPath(barePath, locale)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: m.home,
            item: `${SITE_ORIGIN}/${locale}`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: m.store,
            item: abs("/home"),
          },
        ],
      },
      {
        "@type": "SiteNavigationElement",
        name: m.nav,
        url: [
          abs("/shop"),
          abs("/about"),
          abs("/contact"),
          abs("/faq"),
          `${abs("/shop")}?category=olive-oil`,
          `${abs("/shop")}?category=zatar`,
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <HomeContent />
    </>
  );
}
