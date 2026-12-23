import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { reviewAuthorDisplay } from "@/lib/reviews";

export const dynamic = "force-dynamic";

/** Reviews an admin picked for the homepage testimonials. Hand-picking is fine
 *  here because the section quotes customers; it shows no average. */
export async function GET() {
  try {
    const reviews = await prisma.review.findMany({
      // Testimonials need words: a stars-only review stays on its product page.
      where: { status: "approved", featured: true, comment: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        authorName: true,
        rating: true,
        comment: true,
        commentTranslation: true,
        productId: true,
        productName: true,
        createdAt: true,
        order: { select: { user: { select: { name: true } } } },
      },
    });

    const publicReviews = reviews.map((r) => ({
      id: r.id,
      authorName: reviewAuthorDisplay(r.authorName, r.order?.user?.name),
      rating: r.rating,
      comment: r.comment,
      commentTranslation: r.commentTranslation,
      productId: r.productId,
      productName: r.productName,
      createdAt: r.createdAt,
    }));

    return NextResponse.json(
      { reviews: publicReviews },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
