"use client";

import { useRouter } from "next/navigation";
import { useLocaleRouter } from "@/hooks/useLocaleRouter";
import { useLanguage } from "@/contexts/LanguageContext";
import OrdersSummary from "@/components/OrdersSummary";

export default function OrdersSummaryPage() {
  const { dir } = useLanguage();
  const router = useLocaleRouter();

  return (
    <div style={{ direction: dir }} className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <button
            onClick={() => router.back()}
            className="px-6 py-3 bg-gray-200 hover:bg-gray-300 rounded-lg text-gray-700 font-medium transition-colors"
          >
            ← رجوع
          </button>
        </div>
        <OrdersSummary />
      </div>
    </div>
  );
}
