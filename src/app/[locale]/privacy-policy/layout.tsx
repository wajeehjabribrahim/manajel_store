import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "سياسة الخصوصية",
    description: "سياسة الخصوصية وحماية البيانات في متجر مناجل.",
  },
  en: {
    title: "Privacy Policy",
    description: "Privacy and data protection policy for the Manajel store.",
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
    alternates: buildAlternates("/privacy-policy", locale),
  };
}

export default function PrivacyPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
