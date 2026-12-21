import { prisma } from "@/lib/prisma";

export const REVIEW_STATUSES = ["pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_COMMENT_MAX = 1000;

export function isReviewStatus(value: unknown): value is ReviewStatus {
  return typeof value === "string" && (REVIEW_STATUSES as readonly string[]).includes(value);
}

/** Whole stars only, 1–5. Anything else is rejected rather than defaulted:
 *  a missing rating must never silently become a 5. */
export function parseRating(value: unknown): number | null {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5) return null;
  return n;
}

/** "أحمد محمود الخطيب" -> "أحمد خ." — enough to read as a real person without
 *  publishing a buyer's full name on a public page. */
export function publicAuthorName(fullName: string | null | undefined): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0];
  const last = parts[parts.length - 1];
  return `${parts[0]} ${Array.from(last)[0]}.`;
}

/**
 * The name to show on a review. For orders tied to an account, derive it live
 * from the account's current name so renaming the account updates past reviews.
 * Guest orders have no account to follow, so the name captured at submission
 * (stored on the review) stands.
 */
export function reviewAuthorDisplay(storedAuthorName: string, accountName: string | null | undefined): string {
  const live = publicAuthorName(accountName);
  return live || storedAuthorName;
}

export type ReviewSummary = { average: number; count: number };

/** Average and count over every approved review of a product. Pending and
 *  rejected reviews never count. One decimal, like the stars show it. */
export async function getProductReviewSummary(productId: string): Promise<ReviewSummary> {
  const agg = await prisma.review.aggregate({
    where: { productId, status: "approved" },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const count = agg._count._all;
  const average = count > 0 && agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0;
  return { average, count };
}
