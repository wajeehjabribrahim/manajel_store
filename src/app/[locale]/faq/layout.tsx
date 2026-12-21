import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "الأسئلة الشائعة",
    description:
      "إجابات عن الأسئلة الشائعة حول منتجات مناجل، زيت الزيتون الفلسطيني، الشحن والتوصيل والدفع.",
  },
  en: {
    title: "Frequently Asked Questions",
    description:
      "Answers to common questions about Manajel products, Palestinian olive oil, shipping, delivery and payment.",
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
    alternates: buildAlternates("/faq", locale),
  };
}

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return children;
}
