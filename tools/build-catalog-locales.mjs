// Generates one static catalog page per locale from public/catalog/index.html.
//
// The catalog is a single static HTML file served at /ar/catalog and
// /en/catalog. Its text is English in the HTML and swapped by JavaScript, so
// crawlers that don't run JS (AI crawlers, link previews) — and Google before
// rendering — saw `lang="en"` and an English title even on /ar/catalog.
// This script writes public/catalog/ar.html and public/catalog/en.html with
// the right <html lang/dir>, title, description, Open Graph tags, canonical,
// button labels and every [data-key] text already in that language.
//
// The texts come from the catalog's own `ar`, `en` and `staticTranslations`
// objects (evaluated in a sandbox), so there is one source of wording.
//
// Source of truth: public/catalog/index.html — edit that, never ar.html/en.html.
// Runs automatically before `npm run dev` and `npm run build`. Every
// replacement must match exactly once, otherwise the build fails instead of
// silently shipping a wrong page.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const catalogDir = join(root, "public", "catalog");
const source = readFileSync(join(catalogDir, "index.html"), "utf8");

const ORIGIN = "https://www.mnajel.com";
const TAG = "[build-catalog-locales]";

const LOCALES = {
  ar: {
    dir: "rtl",
    bodyClass: "",
    title: "كتالوج مناجل 2026 — زيت زيتون ومنتجات فلسطينية للجملة والتصدير",
    description:
      "كتالوج منتجات مناجل 2026: زيت الزيتون الفلسطيني البكر الممتاز بأحجامه ومنتجات فلسطينية تراثية من سلفيت، للتجزئة والجملة والتصدير.",
    ogLocale: "ar_PS",
    ogLocaleAlt: "en_US",
    langBtn: "English",
    printBtn: "تحميل PDF/طباعة",
  },
  en: {
    dir: "ltr",
    bodyClass: "english",
    title: "MANAJEL Product Catalog 2026 — Palestinian Olive Oil & Products for Wholesale and Export",
    description:
      "MANAJEL 2026 product catalog: Palestinian extra virgin olive oil in every format and traditional Palestinian products from Salfit, for retail, wholesale and export.",
    ogLocale: "en_US",
    ogLocaleAlt: "ar_PS",
    langBtn: "عربي",
    printBtn: "Print / Save as PDF",
  },
};

const escapeAttr = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function replaceOnce(html, pattern, replacement, label) {
  const flags = pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g";
  const matches = html.match(new RegExp(pattern.source, flags));
  if (!matches || matches.length !== 1) {
    throw new Error(
      `${TAG} expected exactly 1 match for ${label}, found ${matches ? matches.length : 0}. ` +
        "Was public/catalog/index.html changed? Update tools/build-catalog-locales.mjs to match."
    );
  }
  return html.replace(pattern, replacement);
}

// --- Read the translation dictionaries out of the catalog's own script ------
const scriptMatch = source.match(/<script>\n(const ar=\{[\s\S]*?)\n\/\/ The locale comes from the URL/);
if (!scriptMatch) throw new Error(`${TAG} could not find the ar/en/staticTranslations block in the catalog script`);
const dicts = vm.runInNewContext(`${scriptMatch[1]}\n;({ ar, en, staticTranslations })`, {}, { timeout: 1000 });
for (const k of ["ar", "en"]) {
  if (!dicts[k] || !dicts.staticTranslations?.[k]) throw new Error(`${TAG} missing "${k}" translations`);
}

const DATA_KEY = /<(\w+)(\b[^>]*\bdata-key="([^"]+)"[^>]*)>([^<]*)<\/\1>/g;

for (const [locale, m] of Object.entries(LOCALES)) {
  const url = `${ORIGIN}/${locale}/catalog`;
  const d = dicts[locale];
  const s = dicts.staticTranslations[locale];
  let html = source;

  html = replaceOnce(
    html,
    /<html lang="[^"]*" dir="[^"]*" id="mainHtml">/,
    `<html lang="${locale}" dir="${m.dir}" id="mainHtml">`,
    "<html>"
  );
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeText(m.title)}</title>`, "<title>");
  html = replaceOnce(
    html,
    /<link id="catalogCanonical" rel="canonical" href="[^"]*">/,
    [
      `<link id="catalogCanonical" rel="canonical" href="${url}">`,
      `<meta name="description" content="${escapeAttr(m.description)}">`,
      `<meta property="og:type" content="website">`,
      `<meta property="og:site_name" content="مناجل | MANAJEL">`,
      `<meta property="og:title" content="${escapeAttr(m.title)}">`,
      `<meta property="og:description" content="${escapeAttr(m.description)}">`,
      `<meta property="og:url" content="${url}">`,
      `<meta property="og:locale" content="${m.ogLocale}">`,
      `<meta property="og:locale:alternate" content="${m.ogLocaleAlt}">`,
      `<meta property="og:image" content="${ORIGIN}/images/logo.jpg">`,
    ].join("\n"),
    "canonical"
  );
  html = replaceOnce(html, /<body>/, m.bodyClass ? `<body class="${m.bodyClass}">` : "<body>", "<body>");
  html = replaceOnce(
    html,
    /<button class="btn lang" onclick="toggleLanguage\(\)" id="langBtn">[^<]*<\/button>/,
    `<button class="btn lang" onclick="toggleLanguage()" id="langBtn">${escapeText(m.langBtn)}</button>`,
    "language button"
  );
  html = replaceOnce(
    html,
    /<button class="btn" onclick="window\.print\(\)" id="printBtn">[^<]*<\/button>/,
    `<button class="btn" onclick="window.print()" id="printBtn">${escapeText(m.printBtn)}</button>`,
    "print button"
  );

  // Every translated text, the same lookup the page script does at runtime.
  let filled = 0;
  html = html.replace(DATA_KEY, (whole, tag, attrs, key) => {
    const text = d[key] !== undefined ? d[key] : s[key];
    if (text === undefined) return whole;
    filled++;
    return `<${tag}${attrs}>${escapeText(String(text))}</${tag}>`;
  });
  if (filled === 0) throw new Error(`${TAG} no [data-key] texts were filled for ${locale}`);

  html = html.replace(
    "<!DOCTYPE html>",
    `<!DOCTYPE html>\n<!-- GENERATED by tools/build-catalog-locales.mjs (${locale}) — do not edit; edit public/catalog/index.html -->`
  );

  writeFileSync(join(catalogDir, `${locale}.html`), html);
  console.log(`${TAG} wrote public/catalog/${locale}.html (${filled} texts)`);
}
