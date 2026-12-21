import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "تواصل معنا",
    description:
      "تواصل مع فريق مناجل للاستفسار عن زيت الزيتون الفلسطيني البكر الممتاز والمنتجات التراثية أو الطلبات.",
  },
  en: {
    title: "Contact Us",
    description:
      "Get in touch with the Manajel team about Palestinian extra virgin olive oil, heritage products or orders.",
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
    alternates: buildAlternates("/contact", locale),
  };
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
