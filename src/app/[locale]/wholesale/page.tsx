import Link from "@/components/LocaleLink";
import { serializeJsonLd } from "@/lib/jsonLd";
import { CONTACT_INFO } from "@/constants/store";
import {
  isLocale,
  defaultLocale,
  localizedPath,
  SITE_ORIGIN,
  type Locale,
} from "@/lib/i18n";

// Server-rendered on purpose: the whole page is in the initial HTML, so search
// engines index the wholesale content directly (no client-side translation).
// Content is limited to facts from the wholesale catalogue — no prices, no
// fixed minimum order: quantities and terms depend on destination, timing and
// conditions, and are agreed by direct contact.

const WHATSAPP_NUMBER = CONTACT_INFO.phone.replace(/\D/g, "");

const CONTENT = {
  ar: {
    eyebrow: "الجملة والتصدير",
    h1: "زيت زيتون ومنتجات فلسطينية بالجملة والتصدير",
    lead:
      "مناجل شركة فلسطينية مسجّلة من سلفيت. نورّد زيت الزيتون البكر الممتاز والمنتجات الفلسطينية التراثية بالجملة للمحلات والمطاعم والموزعين، ونصدّر لأي دولة في العالم.",
    ctaWhatsapp: "اطلب عرض سعر عبر واتساب",
    ctaEmail: "راسلنا بالإيميل",
    ctaCatalog: "شاهد كتالوج الجملة",
    whatsappText: "مرحباً، أرغب بالاستفسار عن طلب بالجملة.",
    emailSubject: "استفسار طلب بالجملة",

    whoTitle: "لمين بنورّد؟",
    who: [
      { title: "المحلات والسوبرماركت", desc: "عبوات تجزئة جاهزة للرفوف بأحجام مختلفة." },
      { title: "المطاعم والفنادق", desc: "عبوات كبيرة وتنكات للاستخدام اليومي في المطبخ." },
      { title: "الموزعون والمستوردون", desc: "توريد بالكرتونة والتصدير لأسواق خارج فلسطين." },
    ],

    rangeTitle: "المنتجات والعبوات المتوفرة للجملة",
    rangeLead: "تفاصيل الكراتين والأبعاد ومدة الصلاحية لكل منتج موجودة في كتالوج الجملة.",
    range: [
      {
        title: "زيت الزيتون البكر الممتاز",
        items: [
          "ساشيهات 15 مل — 24 قطعة / علبة صغيرة",
          "قناني زجاج 250 · 500 · 750 مل",
          "تنكات تجزئة 1 · 2 · 4 لتر",
          "تنكات كبيرة 10 · 15 كغم",
        ],
      },
      {
        title: "المونة الفلسطينية",
        items: ["زعتر بلدي", "دقة بلدية", "فريكة بلدية", "ميرمية جبلية", "زيتون مخلل"],
      },
      {
        title: "الألبان",
        items: ["جبنة نابلسية مفرّغة الهواء", "جبنة نابلسية مغلية بالماء والملح", "كرات لبنة بزيت الزيتون"],
      },
      {
        title: "العناية والتراث",
        items: ["صابون زيت الزيتون الطبيعي", "صابون نابلسي"],
      },
    ],

    exportTitle: "التصدير لأي دولة",
    exportBody:
      "مناجل شركة مسجّلة وبنقدر نصدّر لأي دولة بدون موانع. الكميات وشروط الطلب ما بتكون ثابتة — بتعتمد على الوجهة والتوقيت والظروف، وبنتفق عليها معك مباشرة عبر الإيميل أو الهاتف.",

    stepsTitle: "كيف تطلب بالجملة؟",
    steps: [
      "تواصل معنا عبر واتساب أو الإيميل.",
      "احكيلنا المنتجات والكميات التقريبية والدولة أو المدينة المطلوبة.",
      "بنرجعلك بعرض سعر وشروط تناسب طلبك.",
    ],

    finalTitle: "جاهز تبدأ؟",
    finalBody: "تواصل معنا وخلينا نجهّزلك عرض يناسب سوقك.",
    retailNote: "بدك تشتري بكميات عادية؟",
    retailLink: "زور المتجر",

    crumbHome: "الرئيسية",
    crumbSelf: "الجملة والتصدير",
  },
  en: {
    eyebrow: "Wholesale & Export",
    h1: "Wholesale & Export Olive Oil and Palestinian Products",
    lead:
      "Manajel is a registered Palestinian company from Salfit. We supply extra virgin olive oil and traditional Palestinian products wholesale to shops, restaurants and distributors, and we export to any country in the world.",
    ctaWhatsapp: "Request a quote on WhatsApp",
    ctaEmail: "Email us",
    ctaCatalog: "View wholesale catalog",
    whatsappText: "Hello, I'd like to ask about a wholesale order.",
    emailSubject: "Wholesale order inquiry",

    whoTitle: "Who we supply",
    who: [
      { title: "Shops & supermarkets", desc: "Shelf-ready retail packs in a range of sizes." },
      { title: "Restaurants & hotels", desc: "Large packs and tins for daily kitchen use." },
      { title: "Distributors & importers", desc: "Supply by the carton and export to markets outside Palestine." },
    ],

    rangeTitle: "Products & packaging available wholesale",
    rangeLead: "Carton counts, dimensions and shelf life for every product are in the wholesale catalog.",
    range: [
      {
        title: "Extra virgin olive oil",
        items: [
          "Sachets 15 ml — 24 pcs / small box",
          "Glass bottles 250 · 500 · 750 ml",
          "Retail tins 1 · 2 · 4 L",
          "Bulk tins 10 · 15 kg",
        ],
      },
      {
        title: "Palestinian pantry",
        items: ["Traditional za'atar", "Traditional dukkah", "Traditional freekeh", "Mountain sage", "Pickled olives"],
      },
      {
        title: "Dairy",
        items: ["Vacuum-packed Nabulsi cheese", "Nabulsi brined cheese", "Labaneh balls in olive oil"],
      },
      {
        title: "Care & heritage",
        items: ["Natural olive oil soap", "Nabulsi soap"],
      },
    ],

    exportTitle: "Export to any country",
    exportBody:
      "Manajel is a registered company and can export to any country with no restrictions. Quantities and order terms are not fixed — they depend on the destination, timing and conditions, and we agree them with you directly by email or phone.",

    stepsTitle: "How to order wholesale",
    steps: [
      "Contact us on WhatsApp or by email.",
      "Tell us the products, approximate quantities and the destination country or city.",
      "We reply with a quote and terms that fit your order.",
    ],

    finalTitle: "Ready to start?",
    finalBody: "Get in touch and we'll prepare an offer that fits your market.",
    retailNote: "Buying in regular quantities?",
    retailLink: "Visit the shop",

    crumbHome: "Home",
    crumbSelf: "Wholesale & Export",
  },
} as const;

export default function WholesalePage({ params }: { params: { locale: string } }) {
  const locale: Locale = isLocale(params.locale) ? params.locale : defaultLocale;
  const c = CONTENT[locale];

  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(c.whatsappText)}`;
  const emailHref = `mailto:${CONTACT_INFO.email}?subject=${encodeURIComponent(c.emailSubject)}`;
  const catalogHref = `/${locale}/catalog`;
  const pageUrl = `${SITE_ORIGIN}${localizedPath("/wholesale", locale)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: c.h1,
        description: c.lead,
        inLanguage: locale,
        about: { "@id": `${SITE_ORIGIN}/#organization` },
      },
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: "Manajel مناجل",
        url: SITE_ORIGIN,
        address: {
          "@type": "PostalAddress",
          addressLocality: CONTACT_INFO.city,
          addressCountry: "PS",
        },
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "sales",
          email: CONTACT_INFO.email,
          telephone: CONTACT_INFO.phone,
          areaServed: "Worldwide",
          availableLanguage: ["Arabic", "English"],
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: c.crumbHome,
            item: `${SITE_ORIGIN}${localizedPath("/home", locale)}`,
          },
          { "@type": "ListItem", position: 2, name: c.crumbSelf, item: pageUrl },
        ],
      },
    ],
  };

  const primaryBtn =
    "gold-button inline-flex items-center justify-center px-6 py-3 rounded-lg text-sm sm:text-base font-semibold transition-transform hover:scale-105";
  const secondaryBtn =
    "inline-flex items-center justify-center px-6 py-3 rounded-lg text-sm sm:text-base font-semibold border border-[#C9A66B]/60 bg-white text-[#3E2F1C] transition-colors hover:border-[#C9A66B] hover:bg-[#C9A66B]/10";

  return (
    <div className="bg-[#FBF8F2] text-[#121416] tajawal-regular-all">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      {/* Hero */}
      <section
        style={{
          background: "linear-gradient(180deg, #F3EEE3 0%, #FBF8F2 100%)",
          borderBottom: "1px solid rgba(201,166,107,0.25)",
        }}
        className="py-12 sm:py-20 px-4"
      >
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs sm:text-sm font-semibold tracking-wide text-[#C9A66B] mb-3">
            {c.eyebrow}
          </p>
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold gold-texture leading-tight mb-5">
            {c.h1}
          </h1>
          <p className="text-[14px] sm:text-lg text-black/75 leading-relaxed mb-8">{c.lead}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={primaryBtn}>
              {c.ctaWhatsapp}
            </a>
            <a href={emailHref} className={secondaryBtn}>
              {c.ctaEmail}
            </a>
            <a href={catalogHref} className={secondaryBtn}>
              {c.ctaCatalog}
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-12 sm:py-16 space-y-14 sm:space-y-20">
        {/* Who we supply */}
        <section>
          <h2 className="w-full text-xl sm:text-3xl font-bold text-center text-[#C9A66B] mb-8">{c.whoTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {c.who.map((w) => (
              <div key={w.title} className="rounded-xl border border-black/10 bg-white p-5 sm:p-6">
                <h3 className="text-base sm:text-lg font-bold mb-2">{w.title}</h3>
                <p className="text-[13px] sm:text-base text-black/70 leading-relaxed">{w.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Product range */}
        <section>
          <h2 className="w-full text-xl sm:text-3xl font-bold text-center text-[#C9A66B] mb-3">{c.rangeTitle}</h2>
          <p className="text-center text-black/65 text-sm sm:text-base mb-8">{c.rangeLead}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {c.range.map((group) => (
              <div key={group.title} className="rounded-xl border border-[#C9A66B]/40 bg-white/70 p-5 sm:p-6">
                <h3 className="text-base sm:text-lg font-bold mb-3">{group.title}</h3>
                <ul className="space-y-2">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-[13px] sm:text-base text-black/80">
                      <span className="text-[#C9A66B] font-bold">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="text-center mt-8">
            <a href={catalogHref} className={primaryBtn}>
              {c.ctaCatalog}
            </a>
          </div>
        </section>

        {/* Export */}
        <section className="rounded-xl border border-black/10 bg-white p-6 sm:p-10">
          <h2 className="text-xl sm:text-3xl font-bold text-[#C9A66B] mb-4">{c.exportTitle}</h2>
          <p className="text-[14px] sm:text-base text-black/80 leading-relaxed">{c.exportBody}</p>
        </section>

        {/* How to order */}
        <section>
          <h2 className="w-full text-xl sm:text-3xl font-bold text-center text-[#C9A66B] mb-8">{c.stepsTitle}</h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {c.steps.map((step, i) => (
              <li key={i} className="rounded-xl border border-black/10 bg-white p-5 sm:p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C9A66B]/20 text-[#3E2F1C] font-bold mb-3">
                  {i + 1}
                </span>
                <p className="text-[13px] sm:text-base text-black/80 leading-relaxed">{step}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Final CTA */}
        <section className="rounded-xl border border-[#C9A66B]/50 bg-[#F3EEE3] p-6 sm:p-12 text-center">
          <h2 className="w-full text-xl sm:text-3xl font-bold mb-3">{c.finalTitle}</h2>
          <p className="text-[14px] sm:text-base text-black/75 mb-6">{c.finalBody}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={primaryBtn}>
              {c.ctaWhatsapp}
            </a>
            <a href={emailHref} className={secondaryBtn}>
              {c.ctaEmail}
            </a>
          </div>
          <p className="text-sm text-black/60">
            {c.retailNote}{" "}
            <Link href="/shop" className="font-semibold text-[#3E2F1C] underline underline-offset-4">
              {c.retailLink}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
