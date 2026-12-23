// Generates one static landing page per locale from public/landing/index.html.
//
// The cinematic landing is a single static HTML file served at /ar and /en.
// Its language swap runs in JavaScript, which Google renders — but AI crawlers
// (GPTBot, ClaudeBot, PerplexityBot…) and social link previews (WhatsApp,
// Facebook, X) do not run JS, so they saw the same Arabic <title> and mixed
// description on both URLs. This script writes public/landing/ar.html and
// public/landing/en.html with the right <html lang/dir>, title, description,
// Open Graph / Twitter tags, canonical, hidden SEO intro and H1 baked in.
//
// Source of truth: public/landing/index.html — edit that, never ar.html/en.html.
// Runs automatically before `npm run dev` and `npm run build`. Every
// replacement must match exactly once, otherwise the script fails the build
// instead of silently shipping a wrong page.

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const landingDir = join(root, "public", "landing");
const source = readFileSync(join(landingDir, "index.html"), "utf8");

const ORIGIN = "https://www.mnajel.com";

const LOCALES = {
  ar: {
    dir: "rtl",
    title: "مناجل | زيت زيتون فلسطيني بكر ممتاز — MANAJEL Olive Oil",
    description:
      "مناجل — زيت زيتون فلسطيني بكر ممتاز، معصور على البارد من قطافٍ واحد في فلسطين. تسوّق من متجرنا أو تواصل معنا للجملة والتصدير.",
    ogTitle: "مناجل — زيت زيتون فلسطيني بكر ممتاز",
    ogLocale: "ar_PS",
    ogLocaleAlt: "en_US",
    h1: '<h1>مناجل<span class="sr-only"> — زيت زيتون فلسطيني بكر ممتاز</span></h1>',
  },
  en: {
    dir: "ltr",
    title: "MANAJEL | Premium Palestinian Extra Virgin Olive Oil",
    description:
      "MANAJEL — premium Palestinian extra virgin olive oil, cold-extracted from a single harvest in Palestine. Shop online or contact us for wholesale and export.",
    ogTitle: "MANAJEL — Premium Palestinian Extra Virgin Olive Oil",
    ogLocale: "en_US",
    ogLocaleAlt: "ar_PS",
    h1: '<h1>MANAJEL<span class="sr-only"> — Premium Palestinian Extra Virgin Olive Oil</span></h1>',
  },
};

const escapeAttr = (s) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function replaceOnce(html, pattern, replacement, label) {
  const matches = html.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"));
  if (!matches || matches.length !== 1) {
    throw new Error(
      `[build-landing-locales] expected exactly 1 match for ${label}, found ${matches ? matches.length : 0}. ` +
        "Was public/landing/index.html changed? Update tools/build-landing-locales.mjs to match."
    );
  }
  return html.replace(pattern, replacement);
}

const metaContent = (attr, name) => new RegExp(`<meta ${attr}="${name}" content="[^"]*" />`);

for (const [locale, m] of Object.entries(LOCALES)) {
  const other = locale === "ar" ? "en" : "ar";
  const url = `${ORIGIN}/${locale}`;
  let html = source;

  html = replaceOnce(html, /<html lang="[^"]*" dir="[^"]*">/, `<html lang="${locale}" dir="${m.dir}">`, "<html>");
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${escapeText(m.title)}</title>`, "<title>");
  html = replaceOnce(html, metaContent("name", "description"), `<meta name="description" content="${escapeAttr(m.description)}" />`, "meta description");
  html = replaceOnce(html, metaContent("property", "og:title"), `<meta property="og:title" content="${escapeAttr(m.ogTitle)}" />`, "og:title");
  html = replaceOnce(html, metaContent("property", "og:description"), `<meta property="og:description" content="${escapeAttr(m.description)}" />`, "og:description");
  html = replaceOnce(html, metaContent("property", "og:url"), `<meta property="og:url" content="${url}" />`, "og:url");
  html = replaceOnce(html, metaContent("property", "og:locale"), `<meta property="og:locale" content="${m.ogLocale}" />`, "og:locale");
  html = replaceOnce(html, metaContent("property", "og:locale:alternate"), `<meta property="og:locale:alternate" content="${m.ogLocaleAlt}" />`, "og:locale:alternate");
  html = replaceOnce(html, metaContent("name", "twitter:title"), `<meta name="twitter:title" content="${escapeAttr(m.ogTitle)}" />`, "twitter:title");
  html = replaceOnce(html, metaContent("name", "twitter:description"), `<meta name="twitter:description" content="${escapeAttr(m.description)}" />`, "twitter:description");
  html = replaceOnce(html, /<link id="canonicalLink" rel="canonical" href="[^"]*" \/>/, `<link id="canonicalLink" rel="canonical" href="${url}" />`, "canonical");

  // H1 with its hidden keyword phrase in this locale only.
  html = replaceOnce(html, /<h1>MANAJEL<span class="sr-only" lang="ar">[^<]*<\/span><\/h1>/, m.h1, "hero <h1>");

  // Hidden SEO intro: keep only this locale's heading and paragraph.
  const intro = /<div class="sr-only" id="seoIntro">[\s\S]*?\n        <\/div>/;
  html = replaceOnce(html, intro, (block) =>
    block
      .replace(new RegExp(`\\n\\s*<h2 lang="${other}">[^<]*</h2>`, "g"), "")
      .replace(new RegExp(`\\n\\s*<p lang="${other}">[^<]*</p>`, "g"), ""),
    "seoIntro block"
  );

  html = html.replace(
    "<!DOCTYPE html>",
    `<!DOCTYPE html>\n<!-- GENERATED by tools/build-landing-locales.mjs (${locale}) — do not edit; edit public/landing/index.html -->`
  );

  writeFileSync(join(landingDir, `${locale}.html`), html);
  console.log(`[build-landing-locales] wrote public/landing/${locale}.html`);
}
