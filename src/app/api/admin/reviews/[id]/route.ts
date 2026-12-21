import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminAccess } from "@/lib/adminAuth";
import { isReviewStatus } from "@/lib/reviews";
import { auditLog } from "@/lib/auditLog";

/** Approve / reject a review, or toggle whether the homepage features it.
 *  Only approved reviews can be featured; un-approving one also un-features it.
 *  Rating and comment are deliberately not editable here. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const adminCheck = await requireAdminAccess();
  if (!adminCheck.ok) return adminCheck.response;

  const id = params?.id ? String(params.id) : "";
  if (!id) return NextResponse.json({ error: "Review ID required" }, { status: 400 });

  try {
    const body = await req.json().catch(() => ({}));
    const existing = await prisma.review.findUnique({ where: { id }, select: { status: true, featured: true } });
    if (!existing) return NextResponse.json({ error: "Review not found" }, { status: 404 });

    const nextStatus = body?.status === undefined ? existing.status : body.status;
    if (!isReviewStatus(nextStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    let nextFeatured = typeof body?.featured === "boolean" ? body.featured : existing.featured;
    if (nextStatus !== "approved") nextFeatured = false;

    const updated = await prisma.review.update({
      where: { id },
      data: { status: nextStatus, featured: nextFeatured },
      select: { id: true, status: true, featured: true },
    });

    await auditLog({
      action: "REVIEW_MODERATED",
      metadata: { reviewId: id, from: existing.status, to: updated.status, featured: updated.featured },
    });

    return NextResponse.json({ review: updated });
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
