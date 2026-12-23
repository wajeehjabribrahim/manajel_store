import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAccess } from "@/lib/adminAuth";
import { isReviewStatus } from "@/lib/reviews";

export const dynamic = "force-dynamic";

/** Moderation queue. ?status=pending|approved|rejected, or all when omitted. */
export async function GET(req: Request) {
  const adminCheck = await requireAdminAccess();
  if (!adminCheck.ok) return adminCheck.response;

  try {
    const status = new URL(req.url).searchParams.get("status");
    const reviews = await prisma.review.findMany({
      where: isReviewStatus(status) ? { status } : {},
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true,
        orderId: true,
        productId: true,
        productName: true,
        rating: true,
        comment: true,
        commentTranslation: true,
        images: true,
        authorName: true,
        status: true,
        featured: true,
        createdAt: true,
      },
    });

    const counts = await prisma.review.groupBy({ by: ["status"], _count: { _all: true } });
    const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count._all]));

    return NextResponse.json({ reviews, counts: byStatus });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
