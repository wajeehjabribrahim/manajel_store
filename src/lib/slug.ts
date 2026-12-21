// Human-readable, SEO-friendly product slugs.
//
// Product URLs used to end in the database cuid (e.g. /store/products/clx8f2k...),
// which looks random to shoppers and carries no keywords for search engines.
// A slug turns that into /store/products/zait-zaytoon-falastini.
//
// Arabic names are transliterated to Latin letters (not percent-encoded Arabic),
// so the link stays clean when shared on WhatsApp/Facebook and reads well to
// Google. The transliteration is intentionally simple and lossy — its only job
// is to produce a stable, readable, URL-safe token, not perfect romanization.

// Arabic letter → Latin. Short vowels (harakat) are dropped entirely.
const ARABIC_MAP: Record<string, string> = {
  "ا": "a", "أ": "a", "إ": "i", "آ": "a", "ٱ": "a",
  "ب": "b", "ت": "t", "ث": "th", "ج": "j", "ح": "h", "خ": "kh",
  "د": "d", "ذ": "th", "ر": "r", "ز": "z", "س": "s", "ش": "sh",
  "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh",
  "ف": "f", "ق": "q", "ك": "k", "ل": "l", "م": "m", "ن": "n",
  "ه": "h", "و": "w", "ي": "y", "ى": "a", "ة": "a",
  "ء": "", "ئ": "y", "ؤ": "w",
  // Arabic-Indic digits
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};

// Harakat and tatweel — removed before transliteration.
const DIACRITICS = /[\u0617-\u061A\u064B-\u0652\u0670\u0640]/g;

function transliterate(input: string): string {
  const stripped = input.replace(DIACRITICS, "");
  let out = "";
  for (const ch of stripped) {
    if (ch in ARABIC_MAP) {
      out += ARABIC_MAP[ch];
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Turn any product name (Arabic or English) into a lowercase, URL-safe slug.
 * Returns "" only when the input has no usable characters — callers fall back
 * to the product id in that case.
 */
export function slugify(input: string): string {
  if (!input) return "";
  return transliterate(input)
    .toLowerCase()
    .normalize("NFKD")
    // Drop combining marks left by normalize (accented Latin → base letter).
    .replace(/[\u0300-\u036f]/g, "")
    // Anything that is not a-z/0-9 becomes a separator.
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/**
 * Build a slug that is unique within the given set of taken slugs by appending
 * -2, -3, ... when needed. `base` is the already-slugified name; when empty the
 * provided fallback (usually the product id) is used so we never return "".
 */
export function uniqueSlug(
  base: string,
  taken: Set<string>,
  fallback: string
): string {
  let root = base || slugify(fallback) || fallback.toLowerCase();
  // Guard against a fallback that is itself empty or non-ascii.
  if (!root) root = "product";
  if (!taken.has(root)) return root;
  let n = 2;
  while (taken.has(`${root}-${n}`)) n += 1;
  return `${root}-${n}`;
}
