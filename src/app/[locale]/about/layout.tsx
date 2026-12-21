import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "من نحن — قصة مناجل",
    description:
      "تعرف على قصة مناجل: علامة فلسطينية من سلفيت لزيت الزيتون البكر الممتاز المعصور على البارد والمنتجات التراثية.",
  },
  en: {
    title: "About — The Manajel Story",
    description:
      "The story of Manajel: a Palestinian brand from Salfit for cold-extracted extra virgin olive oil and traditional heritage products.",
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
    alternates: buildAlternates("/about", locale),
  };
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children;
}
