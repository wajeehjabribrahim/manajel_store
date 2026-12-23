"use client";

import Link from "@/components/LocaleLink";
import { useCallback, useEffect, useState } from "react";

type Status = "pending" | "approved" | "rejected";

interface AdminReview {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  rating: number;
  comment: string | null;
  commentTranslation?: string | null;
  images: string | null;
  authorName: string;
  status: Status;
  featured: boolean;
  createdAt: string;
}

function parseReviewImages(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const TABS: { key: Status; label: string }[] = [
  { key: "pending", label: "بانتظار المراجعة" },
  { key: "approved", label: "منشورة" },
  { key: "rejected", label: "مرفوضة" },
];

/** Moderation for product reviews from verified purchases. Approving publishes
 *  a review on its product page and counts it in the stars; "featured" also
 *  puts it in the homepage testimonials. */
export default function AdminReviewsPanel() {
  const [tab, setTab] = useState<Status>("pending");
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [counts, setCounts] = useState<Partial<Record<Status, number>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async (status: Status) => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/reviews?status=${status}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
      setCounts(data?.counts || {});
    } catch {
      setError("فشل تحميل التقييمات");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  const update = async (review: AdminReview, patch: { status?: Status; featured?: boolean }) => {
    setBusyId(review.id);
    setError("");
    try {
      const res = await fetch(`/api/admin/reviews/${review.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      // Reload: the review may leave this tab, and the counts change.
      await load(tab);
    } catch {
      setError("تعذّر حفظ التغيير، حاول مرة ثانية");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mb-12">
      <h2 className="mb-2 text-2xl font-black text-[#1f2937]">تقييمات المنتجات</h2>

      {/* The one rule that keeps the published average honest. */}
      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-7 text-amber-900">
        <p className="font-bold">قاعدة المراجعة</p>
        <p>
          ارفض التقييم <strong>فقط</strong> إذا فيه سبام، إساءة، رقم تلفون أو معلومات شخصية، أو كلام ما إله علاقة بالمنتج.
          <br />
          <strong>لا ترفض تقييم لأنه منخفض.</strong> النجوم على صفحة المنتج وبجوجل محسوبة من كل التقييمات المنشورة — إخفاء السلبي بيخلي المعدّل مضلل.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              tab === t.key ? "bg-[#3E2F1C] text-[#FBF8F2]" : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {t.label} ({counts[t.key] ?? 0})
          </button>
        ))}
      </div>

      {error ? <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}

      {loading ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-gray-600 tajawal-regular">جاري التحميل...</div>
      ) : reviews.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-gray-600">لا يوجد تقييمات هون</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-bold text-gray-900">{r.productName}</p>
                  <p className="text-xs text-gray-500">
                    {r.authorName || "زبون"} · {new Date(r.createdAt).toLocaleDateString("ar-SA-u-nu-latn")} ·{" "}
                    <Link href={`/orders/${r.orderId}`} className="underline hover:text-gray-800">
                      طلب #{r.orderId.slice(0, 8)}
                    </Link>
                  </p>
                </div>
                <div className="flex-none text-lg leading-none" style={{ color: "#C9A66B" }} dir="ltr" aria-label={`${r.rating} من 5`}>
                  {"★".repeat(r.rating)}
                  <span className="text-gray-300">{"★".repeat(5 - r.rating)}</span>
                </div>
              </div>

              <p className="min-h-[3rem] whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-800" dir="auto">
                {r.comment || <span className="text-gray-400">(تقييم بالنجوم بدون تعليق)</span>}
              </p>

              {/* The customer's optional translation is published together with
                  the comment, so it is reviewed here before approving too. */}
              {r.commentTranslation ? (
                <div className="mt-2">
                  <p className="mb-1 text-xs font-semibold text-gray-500">ترجمة الزبون (بتنعرض للغة الثانية):</p>
                  <p className="whitespace-pre-wrap rounded-lg border border-dashed border-gray-300 bg-white p-3 text-sm text-gray-800" dir="auto">
                    {r.commentTranslation}
                  </p>
                </div>
              ) : null}

              {/* The customer photos — review them before approving, since
                  approval publishes them on the product page. */}
              {parseReviewImages(r.images).length > 0 ? (
                <div className="mt-3 grid grid-cols-4 gap-2">
                  {parseReviewImages(r.images).map((img, idx) => (
                    <a
                      key={`${r.id}-img-${idx}`}
                      href={img}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="overflow-hidden rounded-md border border-gray-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt={`صورة ${idx + 1}`} className="h-20 w-full object-cover hover:opacity-80" />
                    </a>
                  ))}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {r.status !== "approved" ? (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => update(r, { status: "approved" })}
                    className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
                  >
                    نشر
                  </button>
                ) : null}
                {r.status === "pending" ? (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => update(r, { status: "rejected" })}
                    className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                  >
                    رفض
                  </button>
                ) : null}
                {r.status === "approved" ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => update(r, { featured: !r.featured })}
                      className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
                        r.featured
                          ? "bg-[#C9A66B] text-white hover:bg-[#b8955a]"
                          : "border border-[#C9A66B] bg-white text-[#96691A] hover:bg-[#C9A66B]/10"
                      }`}
                    >
                      {r.featured ? "★ معروض بالرئيسية" : "☆ اعرضه بالرئيسية"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => update(r, { status: "pending" })}
                      className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                      إلغاء النشر
                    </button>
                    {/* Takes the review off the product page immediately. It
                        moves to the "rejected" tab and can be re-published. */}
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => {
                        if (window.confirm("رفض هذا التقييم وإزالته من صفحة المنتج؟")) {
                          update(r, { status: "rejected" });
                        }
                      }}
                      className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      رفض وإزالة
                    </button>
                  </>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
