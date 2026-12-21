import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "سياسة الاسترجاع",
    description: "سياسة الاسترجاع والاستبدال لمنتجات متجر مناجل.",
  },
  en: {
    title: "Return Policy",
    description: "Return and exchange policy for Manajel store products.",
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
    alternates: buildAlternates("/return-policy", locale),
  };
}

export default function ReturnPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
