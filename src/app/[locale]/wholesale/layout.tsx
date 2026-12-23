import type { Metadata } from "next";
import {
  buildAlternates,
  isLocale,
  defaultLocale,
  SITE_ORIGIN,
  type Locale,
} from "@/lib/i18n";

const META = {
  ar: {
    title: "زيت زيتون ومنتجات فلسطينية بالجملة والتصدير",
    description:
      "مناجل شركة فلسطينية مسجلة من سلفيت، تورّد زيت الزيتون البكر الممتاز والمنتجات الفلسطينية بالجملة للمحلات والمطاعم والموزعين، مع إمكانية التصدير لأي دولة. تواصل معنا لعرض سعر.",
  },
  en: {
    title: "Wholesale & Export Olive Oil and Palestinian Products",
    description:
      "Manajel is a registered Palestinian company from Salfit supplying extra virgin olive oil and Palestinian food products wholesale to shops, restaurants and distributors, with export to any country. Contact us for a quote.",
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
    alternates: buildAlternates("/wholesale", locale),
    openGraph: {
      title: m.title,
      description: m.description,
      url: `${SITE_ORIGIN}/${locale}/wholesale`,
      locale: locale === "ar" ? "ar_PS" : "en_US",
      type: "website",
    },
  };
}

export default function WholesaleLayout({ children }: { children: React.ReactNode }) {
  return children;
}
