/**
 * Review comments are written in one language and may carry an optional
 * customer-supplied translation into the other site language. These helpers
 * decide which text to show on an Arabic or English page.
 */

const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** True when the text contains Arabic letters (so it was written in Arabic). */
export function isArabicText(text: string | null | undefined): boolean {
  return !!text && ARABIC_LETTER.test(text);
}

/** The language a comment was written in. */
export function commentLanguage(text: string | null | undefined): "ar" | "en" {
  return isArabicText(text) ? "ar" : "en";
}

/** The language its translation should be in: the other one. */
export function translationLanguage(text: string | null | undefined): "ar" | "en" {
  return commentLanguage(text) === "ar" ? "en" : "ar";
}

/**
 * Text to display for a page language: the original when it is already in
 * that language or has no translation, otherwise the translation.
 */
export function commentForLanguage(
  comment: string | null | undefined,
  translation: string | null | undefined,
  language: string
): { text: string; translated: boolean } {
  const original = (comment || "").trim();
  const translated = (translation || "").trim();
  if (!original) return { text: "", translated: false };
  if (!translated || commentLanguage(original) === language) {
    return { text: original, translated: false };
  }
  return { text: translated, translated: true };
}
