import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import Script from "next/script";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import BottomNav from "@/components/BottomNav";
import { LanguageProvider } from "@/contexts/LanguageContext";
import AuthProvider from "@/components/AuthProvider";
import DisableContextMenu from "@/components/DisableContextMenu";
import Toaster from "@/components/Toast";
import { isLocale, localeDir, locales, defaultLocale, type Locale } from "@/lib/i18n";
import "../globals.css";

// Pre-render both locale roots at build time.
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

const META = {
  ar: {
    title: "مناجل | Manajel — زيت زيتون فلسطيني بكر ممتاز",
    template: "%s | مناجل Manajel",
    description:
      "مناجل - Manajel: متجر فلسطيني لزيت الزيتون البكر الممتاز المعصور على البارد والمنتجات التراثية الطبيعية.",
    ogLocale: "ar_PS",
    ogAlt: "en_US",
  },
  en: {
    title: "Manajel | Palestinian Extra Virgin Olive Oil",
    template: "%s | Manajel مناجل",
    description:
      "Manajel — a Palestinian store for cold-extracted extra virgin olive oil and natural heritage products.",
    ogLocale: "en_US",
    ogAlt: "ar_PS",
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
    metadataBase: new URL("https://www.mnajel.com"),
    icons: {
      icon: "/favicon.png",
    },
    title: {
      default: m.title,
      template: m.template,
    },
    description: m.description,
    keywords: [
      "مناجل",
      "manajel",
      "mnajel",
      "زيت زيتون",
      "زيت زيتون فلسطيني",
      "زيت زيتون بكر ممتاز",
      "معصور على البارد",
      "متجر فلسطيني",
      "زعتر بلدي",
      "منتجات تراثية",
    ],
    openGraph: {
      type: "website",
      siteName: "مناجل | Manajel",
      locale: m.ogLocale,
      alternateLocale: m.ogAlt,
      images: ["/images/logo.jpg"],
    },
    twitter: {
      card: "summary",
    },
    robots: {
      index: true,
      follow: true,
    },
    // Search Console / Bing Webmaster verification: paste the code into the env
    // vars and the meta tag appears automatically — no code change needed.
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION,
      other: process.env.BING_SITE_VERIFICATION
        ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION }
        : {},
    },
    appleWebApp: {
      statusBarStyle: "black-translucent",
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FBF8F2",
};

export default function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: { locale: string };
}>) {
  if (!isLocale(params.locale)) {
    notFound();
  }
  const locale: Locale = params.locale;

  return (
    <html lang={locale} dir={localeDir(locale)} suppressHydrationWarning>
      <body style={{ backgroundColor: "#FBF8F2" }} className="flex flex-col min-h-screen antialiased">
        <AuthProvider>
          <LanguageProvider initialLanguage={locale}>
            <DisableContextMenu />
            <Header />
            <main className="flex-1">
              {children}
            </main>
            <Footer />
            <BottomNav />
            <FloatingWhatsApp />
            <Toaster />
          </LanguageProvider>
        </AuthProvider>
        {/* Google Analytics 4 + Consent Mode v2 + the consent banner — the
            same file the static landing and catalog load. */}
        <Script src="/analytics.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
