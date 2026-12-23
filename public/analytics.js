/* MANAJEL — Google Analytics 4 with Consent Mode v2 and a consent banner.
 *
 * One file for every page: the Next.js store (loaded from the locale layout),
 * the static landing (/ar, /en) and the static catalog. Served from our own
 * origin so the strict store CSP only has to allow Google's own endpoints.
 *
 * - Everything starts DENIED. Google only gets cookieless pings until the
 *   visitor presses "Accept"; "Decline" keeps it that way. Ads signals are
 *   never granted — the site runs no ads.
 * - The choice is remembered in localStorage (same origin on every page), and
 *   can be reopened from any element with [data-consent-open].
 * - Contact clicks (WhatsApp, email, phone) are tracked site-wide; the store
 *   sends its e-commerce events through window.gtag (see src/lib/analytics.ts).
 * - Only loads Google's script on the production host, so local development
 *   never pollutes the reports. Add ?analytics=debug to load it anywhere, in
 *   GA4 DebugView mode.
 */
(function () {
  "use strict";
  if (window.__manajelAnalytics) return;
  window.__manajelAnalytics = true;

  var GA_ID = "G-ZWH6M32WYH";
  var STORAGE_KEY = "manajel-analytics-consent"; // "granted" | "denied"
  var PROD_HOSTS = ["www.mnajel.com", "mnajel.com"];

  var debug = /[?&]analytics=debug\b/.test(location.search);
  var enabled = debug || PROD_HOSTS.indexOf(location.hostname) !== -1;

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  function readChoice() {
    try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }
  function saveChoice(v) {
    try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* private mode */ }
  }

  var choice = readChoice();

  // Consent Mode v2 defaults — must be set before the config call.
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: choice === "granted" ? "granted" : "denied",
    wait_for_update: 500,
  });
  window.gtag("set", "url_passthrough", true);

  if (enabled) {
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, debug ? { debug_mode: true } : {});
  }

  function setConsent(v) {
    saveChoice(v);
    window.gtag("consent", "update", { analytics_storage: v });
  }

  // ---- Contact clicks: WhatsApp / email / phone, anywhere on the site ----
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "";
    var method = /^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href) ? "whatsapp"
      : /^mailto:/i.test(href) ? "email"
      : /^tel:/i.test(href) ? "phone"
      : "";
    if (!method) return;
    // On the wholesale page a contact is a sales lead; elsewhere it's a contact.
    var isWholesale = /\/wholesale(\/|$)/.test(location.pathname);
    window.gtag("event", isWholesale ? "generate_lead" : "contact", {
      method: method,
      lead_source: isWholesale ? "wholesale" : undefined,
      page_location: location.href,
    });
  }, true);

  // ---- Consent banner ----
  function lang() {
    var l = (document.documentElement.getAttribute("lang") || "").toLowerCase();
    if (l.indexOf("en") === 0) return "en";
    if (l.indexOf("ar") === 0) return "ar";
    return /^\/en(\/|$)/.test(location.pathname) ? "en" : "ar";
  }

  var TEXT = {
    ar: {
      body: "نستخدم Google Analytics لنفهم كيف يُستخدم الموقع ونحسّنه. ما بنشغّل ملفات تعريف الارتباط الخاصة بالتحليلات إلا إذا وافقت.",
      more: "سياسة الخصوصية",
      accept: "موافق",
      decline: "رفض",
      label: "الموافقة على ملفات تعريف الارتباط",
    },
    en: {
      body: "We use Google Analytics to understand how the site is used and improve it. Analytics cookies are only set if you accept.",
      more: "Privacy policy",
      accept: "Accept",
      decline: "Decline",
      label: "Cookie consent",
    },
  };

  var banner = null;
  function closeBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null;
  }

  function showBanner() {
    if (banner) return;
    var L = lang();
    var t = TEXT[L];
    banner = document.createElement("div");
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-live", "polite");
    banner.setAttribute("aria-label", t.label);
    banner.setAttribute("dir", L === "ar" ? "rtl" : "ltr");
    banner.setAttribute("lang", L);
    banner.style.cssText = [
      "position:fixed", "left:12px", "right:12px", "bottom:12px", "z-index:2147483000",
      "max-width:760px", "margin:0 auto", "box-sizing:border-box",
      "background:#FBF8F2", "color:#1f1f1c", "border:1px solid rgba(160,124,58,.35)",
      "border-radius:14px", "box-shadow:0 18px 50px -20px rgba(35,42,28,.45)",
      "padding:14px 16px", "display:flex", "flex-wrap:wrap", "align-items:center", "gap:12px",
      "font:14px/1.6 " + (L === "ar" ? "Tajawal," : "") + "system-ui,-apple-system,'Segoe UI',sans-serif",
    ].join(";");

    var p = document.createElement("p");
    p.style.cssText = "margin:0;flex:1 1 320px;min-width:0";
    p.appendChild(document.createTextNode(t.body + " "));
    var link = document.createElement("a");
    link.href = "/" + L + "/privacy-policy";
    link.textContent = t.more;
    link.style.cssText = "color:#8a6a2f;text-decoration:underline";
    p.appendChild(link);

    var btns = document.createElement("div");
    btns.style.cssText = "display:flex;gap:8px;flex:0 0 auto";

    function button(label, primary, value) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText = [
        "cursor:pointer", "border-radius:999px", "padding:8px 18px", "font:inherit", "font-weight:600",
        primary
          ? "background:#8a6a2f;color:#fff;border:1px solid #8a6a2f"
          : "background:transparent;color:#1f1f1c;border:1px solid rgba(0,0,0,.35)",
      ].join(";");
      b.addEventListener("click", function () { setConsent(value); closeBanner(); });
      return b;
    }
    // Equal prominence: Decline is a real button next to Accept, not a link.
    btns.appendChild(button(t.decline, false, "denied"));
    btns.appendChild(button(t.accept, true, "granted"));

    banner.appendChild(p);
    banner.appendChild(btns);
    document.body.appendChild(banner);
  }

  // Let any page reopen the choice (e.g. a "Cookie settings" link).
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest ? e.target.closest("[data-consent-open]") : null;
    if (!el) return;
    e.preventDefault();
    showBanner();
  });
  window.manajelConsent = { open: showBanner };

  if (choice !== "granted" && choice !== "denied") {
    if (document.body) showBanner();
    else document.addEventListener("DOMContentLoaded", showBanner);
  }
})();
