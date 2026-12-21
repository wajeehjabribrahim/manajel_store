import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getProductReviewSummary, reviewAuthorDisplay } from "@/lib/reviews";

function parseImages(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// Approvals should show up within a minute, so never bake this into the build.
export const dynamic = "force-dynamic";

/** Approved reviews of one product, newest first, plus the average and count
 *  computed over all of them — the same numbers the structured data uses. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const productId = params?.id ? String(params.id) : "";
  if (!productId) {
    return NextResponse.json({ error: "Product ID required" }, { status: 400 });
  }

  try {
    const [summary, reviews] = await Promise.all([
      getProductReviewSummary(productId),
      prisma.review.findMany({
        where: { productId, status: "approved" },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          authorName: true,
          rating: true,
          comment: true,
          images: true,
          createdAt: true,
          // Used to show the account's current name instead of the snapshot.
          order: { select: { user: { select: { name: true } } } },
        },
      }),
    ]);

    const publicReviews = reviews.map((r) => ({
      id: r.id,
      authorName: reviewAuthorDisplay(r.authorName, r.order?.user?.name),
      rating: r.rating,
      comment: r.comment,
      images: parseImages(r.images),
      createdAt: r.createdAt,
    }));

    return NextResponse.json(
      { summary, reviews: publicReviews },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
