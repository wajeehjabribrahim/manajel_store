import type { Metadata } from "next";
import { buildAlternates, isLocale, defaultLocale, type Locale } from "@/lib/i18n";

const META = {
  ar: {
    title: "سياسة الشحن والتوصيل",
    description: "تفاصيل الشحن والتوصيل لطلبات متجر مناجل.",
  },
  en: {
    title: "Shipping & Delivery Policy",
    description: "Shipping and delivery details for Manajel store orders.",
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
    alternates: buildAlternates("/shipping-policy", locale),
  };
}

export default function ShippingPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
