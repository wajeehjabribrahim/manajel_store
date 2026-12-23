"use client";
import { COLORS } from "@/constants/store";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/constants/translations";

export default function PrivacyPolicy() {
  const { language } = useLanguage();
  const t = translations[language];
  return (
    <div className="bg-[#FBF8F2] text-[#121416] tajawal-regular-all">
      <section
        style={{
          background: "linear-gradient(180deg, #F3EEE3 0%, #FBF8F2 100%)",
          borderBottom: "1px solid rgba(201,166,107,0.25)",
        }}
        className="text-[#121416] py-12 px-4"
      >
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl sm:text-3xl md:text-4xl text-[#C9A66B] font-bold leading-tight">{t.policies.privacyPolicy}</h1>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 py-12">
        <div className="space-y-8 rounded-xl border border-black/10 bg-[#FFFFFF] p-5 sm:p-6 md:p-8 text-sm sm:text-base">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold mb-4 text-[#C9A66B]">
              {t.policies.privacyMatters}
            </h2>
            <p className="text-black/80 text-sm sm:text-base mb-4">
              {t.policies.privacyDesc}
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.dataCollection}
            </h3>
            <ul className="list-disc list-inside text-black/80 text-sm sm:text-base space-y-2">
              <li>
                <strong>{t.policies.contactInfo}</strong> {t.policies.contactInfoDesc}
              </li>
              <li>
                <strong>{t.policies.shippingInfo2}</strong> {t.policies.shippingInfoDesc}
              </li>
              
              <li>
                <strong>{t.policies.browsingData}</strong> {t.policies.browsingDataDesc}
              </li>
              <li>
                <strong>{t.policies.communication}</strong> {t.policies.communicationDesc}
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.dataUsage}
            </h3>
            <ul className="list-disc list-inside text-black/80 text-sm sm:text-base space-y-2">
              <li>{t.policies.usage1}</li>
              <li>{t.policies.usage2}</li>
              <li>{t.policies.usage3}</li>
              <li>{t.policies.usage4}</li>
              <li>{t.policies.usage6}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.dataProtection}
            </h3>
            <p className="text-black/80 text-sm sm:text-base mb-3">
              {t.policies.protectionDesc}
            </p>
            <ul className="list-disc list-inside text-black/80 text-sm sm:text-base space-y-2">
              <li>{t.policies.protection2}</li>
              <li>{t.policies.protection3}</li>
              <li>{t.policies.protection4}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.userRights}
            </h3>
            <p className="text-black/80 text-sm sm:text-base mb-3">{t.policies.rightsDesc}</p>
            <ul className="list-disc list-inside text-black/80 text-sm sm:text-base space-y-2">
              <li>{t.policies.right1}</li>
              <li>{t.policies.right2}</li>
              <li>{t.policies.right3}</li>
              <li>{t.policies.right4}</li>
              <li>{t.policies.right5}</li>
            </ul>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.thirdParty}
            </h3>
            <p className="text-black/80 text-sm sm:text-base">
              {t.policies.thirdPartyDesc}
            </p>
          </div>

          <div>
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.cookies}
            </h3>
            <p className="text-black/80 text-sm sm:text-base">
              {t.policies.cookiesDesc}
            </p>
            {/* Opens the consent banner from public/analytics.js. */}
            <button
              type="button"
              data-consent-open
              className="mt-3 rounded-full border border-[#C9A66B] px-4 py-1.5 text-sm font-semibold text-[#8a6a2f] hover:bg-[#C9A66B]/10"
            >
              {t.policies.cookieSettings}
            </button>
          </div>

          <div
            className="rounded-lg border border-[#C9A66B]/35 bg-[#FFFFFF] p-6"
          >
            <h3 className="text-lg sm:text-xl font-bold mb-3 text-[#C9A66B]">
              {t.policies.contactPrivacy}
            </h3>
            <p className="text-black/80 text-sm sm:text-base">
              {t.policies.contactPrivacyDesc}
            </p>
          </div>

          <p className="text-black/55 text-xs sm:text-sm">
            {t.policies.lastUpdated}
          </p>
        </div>
      </section>
    </div>
  );
}
