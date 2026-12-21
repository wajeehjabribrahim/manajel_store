"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Language, translations } from "@/constants/translations";
import { storeLanguage } from "@/lib/languagePreference";
import { swapLocale, type Locale } from "@/lib/i18n";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: typeof translations.en & ((path: string) => string);
  dir: "ltr" | "rtl";
  /** Current locale (same value as `language`), typed for link helpers. */
  locale: Locale;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({
  children,
  initialLanguage = "ar",
}: {
  children: React.ReactNode;
  /** Seeded from the URL locale by the [locale] layout — the source of truth. */
  initialLanguage?: Language;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // The URL locale decides the language, seeded from the server so the first
  // paint already matches <html lang> and what crawlers read. localStorage is
  // now only a hint for the middleware (which locale to send a bare URL to),
  // never the live source of truth.
  const [language, setLanguageState] = useState<Language>(initialLanguage);

  // Follow the URL when client-side navigation changes the locale segment.
  useEffect(() => {
    setLanguageState(initialLanguage);
  }, [initialLanguage]);

  // Belt-and-braces: the server already renders the correct <html lang>, but
  // keep the document attributes in step after client navigation.
  useEffect(() => {
    try {
      document.documentElement.lang = language;
      document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    } catch (e) {
      // ignore in environments without document
    }
  }, [language]);

  // Switching language means navigating to the same page under the other
  // locale prefix, so the URL (and therefore the indexed version) changes.
  const setLanguage = (lang: Language) => {
    storeLanguage(lang); // remembered so the middleware honours it next visit
    if (lang === language) return;
    const target = swapLocale(pathname || "/", lang as Locale);
    router.push(target);
  };

  // Create hybrid t that works both as object and function
  const baseTranslations = translations[language];
  const tFunction = (path: string): string => {
    try {
      const keys = path.split(".");
      let value: any = baseTranslations;
      for (const key of keys) {
        value = value[key];
      }
      return typeof value === "string" ? value : path;
    } catch {
      return path;
    }
  };

  // Merge object properties with function
  const t = Object.assign(tFunction, baseTranslations) as typeof baseTranslations & ((path: string) => string);

  const dir = language === "ar" ? "rtl" : "ltr";

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, dir, locale: language as Locale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

/** Convenience hook for building locale-aware links. */
export function useLocale(): Locale {
  return useLanguage().locale;
}
