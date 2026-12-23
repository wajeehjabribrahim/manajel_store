"use client";

import { translationLanguage } from "@/lib/reviewText";

/**
 * Per-product star ratings for a delivered order's feedback form. Used by both
 * the orders list and the order details page so there is one rating UI.
 * A product the customer leaves unrated simply isn't sent — nothing defaults.
 */

export type RatingDraft = Record<string, { rating: number; comment: string; translation?: string }>;

type RatableItem = { productId?: string; name: string; image?: string };

const COMMENT_MAX = 1000;

/** The order's products, once each — an order can hold one product in two sizes. */
export function ratableProducts(items: RatableItem[]): { productId: string; name: string; image?: string }[] {
  const seen = new Set<string>();
  const out: { productId: string; name: string; image?: string }[] = [];
  for (const item of items) {
    if (!item.productId || seen.has(item.productId)) continue;
    seen.add(item.productId);
    out.push({ productId: item.productId, name: item.name, image: item.image });
  }
  return out;
}

/** Request payload: only products that actually got a star. */
export function ratingsPayload(draft: RatingDraft) {
  return Object.entries(draft)
    .filter(([, v]) => v.rating >= 1 && v.rating <= 5)
    .map(([productId, v]) => {
      const comment = v.comment.trim();
      // A translation only means something next to a comment.
      const translation = comment ? (v.translation || "").trim() : "";
      return { productId, rating: v.rating, comment, translation };
    });
}

export default function ProductRatingsInput({
  items,
  value,
  onChange,
  language,
}: {
  items: RatableItem[];
  value: RatingDraft;
  onChange: (next: RatingDraft) => void;
  language: string;
}) {
  const products = ratableProducts(items);
  if (products.length === 0) return null;
  const ar = language === "ar";

  const entry = (productId: string) => value[productId] || { rating: 0, comment: "", translation: "" };
  const setRating = (productId: string, rating: number) =>
    onChange({ ...value, [productId]: { ...entry(productId), rating } });
  const setComment = (productId: string, comment: string) =>
    onChange({ ...value, [productId]: { ...entry(productId), comment } });
  const setTranslation = (productId: string, translation: string) =>
    onChange({ ...value, [productId]: { ...entry(productId), translation } });

  return (
    <div className="mb-4 space-y-3">
      <p className="text-xs text-black/70">
        {ar ? "قيّم كل منتج استلمته" : "Rate each product you received"}
      </p>
      {products.map((p) => {
        const current = value[p.productId]?.rating || 0;
        return (
          <div key={p.productId} className="rounded-lg border border-black/10 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {p.image ? (
                  <img src={p.image} alt="" className="h-9 w-9 flex-none rounded-md border border-black/10 object-cover" />
                ) : null}
                <span className="truncate text-sm font-semibold text-[#121416]">{p.name}</span>
              </div>
              <div
                className="flex items-center"
                role="radiogroup"
                aria-label={ar ? `تقييم ${p.name}` : `Rating for ${p.name}`}
                dir="ltr"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={current === star}
                    aria-label={ar ? `${star} من 5` : `${star} of 5`}
                    onClick={() => setRating(p.productId, star)}
                    className="flex h-9 w-8 items-center justify-center text-2xl leading-none transition-transform active:scale-90"
                    style={{ color: star <= current ? "#C9A66B" : "rgba(0,0,0,0.18)" }}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            {current > 0 ? (
              <textarea
                value={value[p.productId]?.comment || ""}
                onChange={(e) => setComment(p.productId, e.target.value.slice(0, COMMENT_MAX))}
                rows={2}
                dir="auto"
                className="mt-2 w-full rounded-lg border px-3 py-2 text-sm text-[#121416]"
                style={{ borderColor: "rgba(0,0,0,0.2)", backgroundColor: "#FFFFFF" }}
                placeholder={ar ? "رأيك بهالمنتج (اختياري) — رح ينعرض على صفحة المنتج" : "Your thoughts on this product (optional) — shown on the product page"}
              />
            ) : null}

            {current > 0 && (value[p.productId]?.comment || "").trim() ? (
              (() => {
                // Ask for the *other* language: an Arabic comment gets an
                // English translation and vice versa.
                const target = translationLanguage(value[p.productId]?.comment);
                const label = ar
                  ? target === "en"
                    ? "ترجمة تعليقك للإنجليزي (اختياري)"
                    : "ترجمة تعليقك للعربي (اختياري)"
                  : target === "en"
                    ? "English translation of your comment (optional)"
                    : "Arabic translation of your comment (optional)";
                return (
                  <label className="mt-2 block">
                    <span className="mb-1 block text-xs text-black/60">{label}</span>
                    <textarea
                      value={value[p.productId]?.translation || ""}
                      onChange={(e) => setTranslation(p.productId, e.target.value.slice(0, COMMENT_MAX))}
                      rows={2}
                      dir={target === "ar" ? "rtl" : "ltr"}
                      lang={target}
                      className="w-full rounded-lg border px-3 py-2 text-sm text-[#121416]"
                      style={{ borderColor: "rgba(0,0,0,0.15)", backgroundColor: "#FFFFFF" }}
                      placeholder={
                        ar
                          ? "بتنعرض لزوار الموقع باللغة الثانية"
                          : "Shown to visitors browsing in the other language"
                      }
                    />
                  </label>
                );
              })()
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
