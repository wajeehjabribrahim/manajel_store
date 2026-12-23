import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { isAdminUser } from "@/lib/adminAuth";
import { verifyGuestOrderToken } from "@/lib/guestOrderToken";
import { auditLog } from "@/lib/auditLog";
import { sendOrderFeedbackNotification } from "@/lib/email";
import { parseRating, publicAuthorName, REVIEW_COMMENT_MAX } from "@/lib/reviews";

const FEEDBACK_SUBJECT_PREFIX = "ORDER_FEEDBACK:";

const parseFeedbackMessage = (raw: string) => {
  try {
    const parsed = JSON.parse(raw);
    return {
      note: typeof parsed?.note === "string" ? parsed.note : "",
      images: Array.isArray(parsed?.images) ? parsed.images.filter((i: unknown) => typeof i === "string") : [],
      createdAt: typeof parsed?.createdAt === "string" ? parsed.createdAt : "",
    };
  } catch {
    return {
      note: raw,
      images: [],
      createdAt: "",
    };
  }
};

const validateOrderAccess = async (req: Request, orderId: string) => {
  const session = await getServerSession(authOptions);
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      status: true,
      shippingName: true,
      shippingPhone: true,
      email: true,
      items: { select: { productId: true, name: true } },
    },
  });

  if (!order) {
    return { ok: false as const, response: NextResponse.json({ error: "Order not found" }, { status: 404 }) };
  }

  const sessionUser = session?.user as { id?: string; role?: string } | undefined;
  const isAdmin = await isAdminUser(sessionUser?.id);
  // True when the caller is the buyer (account owner or guest-link holder).
  // An admin can read an order's feedback, but must never write reviews on a
  // customer's behalf — that would be a manual review again.
  let isBuyer = false;

  if (order.userId) {
    isBuyer = Boolean(sessionUser?.id) && sessionUser?.id === order.userId;
    if (!isAdmin && !isBuyer) {
      await auditLog({
        action: "ORDER_FEEDBACK_ACCESS_DENIED",
        orderId,
        userId: sessionUser?.id,
        reason: "Not order owner",
      });
      return { ok: false as const, response: NextResponse.json({ error: "Unauthorized" }, { status: 403 }) };
    }
  } else {
    const { searchParams } = new URL(req.url);
    const guestToken = searchParams.get("guestToken") || "";
    const isValidToken = guestToken ? verifyGuestOrderToken(orderId, guestToken) : false;
    isBuyer = isValidToken;

    if (!isValidToken && !isAdmin) {
      await auditLog({
        action: "GUEST_ORDER_FEEDBACK_ACCESS_DENIED",
        orderId,
        reason: "Invalid token",
      });
      return { ok: false as const, response: NextResponse.json({ error: "Unauthorized" }, { status: 403 }) };
    }
  }

  return {
    ok: true as const,
    order,
    sessionUser,
    isBuyer,
  };
};

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const orderId = params.id;
    if (!orderId) {
      return NextResponse.json({ error: "Order ID required" }, { status: 400 });
    }

    const access = await validateOrderAccess(req, orderId);
    if (!access.ok) return access.response;

    const latest = await prisma.contactMessage.findFirst({
      where: {
        subject: `${FEEDBACK_SUBJECT_PREFIX}${orderId}`,
      },
      orderBy: { createdAt: "desc" },
      select: {
        message: true,
        createdAt: true,
      },
    });

    const reviews = await prisma.review.findMany({
      where: { orderId },
      select: { productId: true, productName: true, rating: true, comment: true, commentTranslation: true, status: true },
    });

    if (!latest) {
      return NextResponse.json({ feedback: null, reviews }, { status: 200 });
    }

    const parsed = parseFeedbackMessage(latest.message);

    return NextResponse.json(
      {
        feedback: {
          note: parsed.note,
          images: parsed.images,
          createdAt: parsed.createdAt || latest.createdAt.toISOString(),
        },
        reviews,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const orderId = params.id;
    if (!orderId) {
      return NextResponse.json({ error: "Order ID required" }, { status: 400 });
    }

    const access = await validateOrderAccess(req, orderId);
    if (!access.ok) return access.response;

    if (access.order.status !== "delivered") {
      return NextResponse.json({ error: "Feedback is only available for delivered orders" }, { status: 400 });
    }

    if (!access.isBuyer) {
      return NextResponse.json({ error: "Only the buyer can review this order" }, { status: 403 });
    }

    const alreadySubmitted = await prisma.contactMessage.findFirst({
      where: { subject: `${FEEDBACK_SUBJECT_PREFIX}${orderId}` },
      select: { id: true },
    });
    if (alreadySubmitted) {
      return NextResponse.json({ error: "Feedback already submitted for this order" }, { status: 409 });
    }

    const body = await req.json().catch(() => ({}));
    const note = typeof body?.note === "string" ? body.note.trim() : "";
    const images: string[] = Array.isArray(body?.images)
      ? body.images.filter((img: unknown) => typeof img === "string" && img.startsWith("data:image/"))
      : [];

    // Star ratings, one per product actually in this order. Products that
    // aren't in the order and malformed ratings are dropped, never defaulted.
    const orderedProducts = new Map(access.order.items.map((item) => [item.productId, item.name]));
    const rawRatings: unknown[] = Array.isArray(body?.ratings) ? body.ratings : [];
    const seen = new Set<string>();
    const ratings: {
      productId: string;
      productName: string;
      rating: number;
      comment: string | null;
      commentTranslation: string | null;
    }[] = [];
    for (const entry of rawRatings) {
      const e = entry as { productId?: unknown; rating?: unknown; comment?: unknown; translation?: unknown };
      const productId = typeof e?.productId === "string" ? e.productId : "";
      const rating = parseRating(e?.rating);
      if (!productId || rating === null || !orderedProducts.has(productId) || seen.has(productId)) continue;
      seen.add(productId);
      const comment = typeof e?.comment === "string" ? e.comment.trim().slice(0, REVIEW_COMMENT_MAX) : "";
      // Optional translation, kept only alongside a comment.
      const translation =
        comment && typeof e?.translation === "string" ? e.translation.trim().slice(0, REVIEW_COMMENT_MAX) : "";
      ratings.push({
        productId,
        productName: orderedProducts.get(productId) || "",
        rating,
        comment: comment || null,
        commentTranslation: translation || null,
      });
    }

    if (!note && images.length === 0 && ratings.length === 0) {
      return NextResponse.json({ error: "Please rate a product, add a note, or add an image" }, { status: 400 });
    }

    if (note.length > 2000) {
      return NextResponse.json({ error: "Feedback note is too long" }, { status: 400 });
    }

    if (images.length > 3) {
      return NextResponse.json({ error: "Maximum 3 images allowed" }, { status: 400 });
    }

    const tooLargeImage = images.some((img) => img.length > 1_500_000);
    if (tooLargeImage) {
      return NextResponse.json({ error: "One or more images are too large" }, { status: 400 });
    }

    const createdAt = new Date().toISOString();

    // The order note and its reviews are saved together or not at all, so a
    // failed review insert can't leave a note behind that blocks a retry.
    const authorName = publicAuthorName(access.order.shippingName);
    await prisma.$transaction([
      prisma.contactMessage.create({
        data: {
          name: access.order.shippingName || "Order Customer",
          email: access.order.email || `order-${orderId}@mnajel.local`,
          phone: access.order.shippingPhone || null,
          subject: `${FEEDBACK_SUBJECT_PREFIX}${orderId}`,
          message: JSON.stringify({
            orderId,
            note,
            images,
            createdAt,
          }),
          status: "new",
        },
      }),
      ...(ratings.length > 0
        ? [
            prisma.review.createMany({
              data: ratings.map((r) => ({
                orderId,
                productId: r.productId,
                productName: r.productName,
                rating: r.rating,
                comment: r.comment,
                commentTranslation: r.commentTranslation,
                // The customer's photos from this submission, shown on the
                // product page once the admin approves the review.
                images: images.length ? JSON.stringify(images) : null,
                authorName,
                // Never public on submission: an admin approves it first.
                status: "pending",
              })),
              skipDuplicates: true,
            }),
          ]
        : []),
    ]);

    try {
      await sendOrderFeedbackNotification({
        orderId,
        customerName: access.order.shippingName || "Order Customer",
        customerEmail: access.order.email || null,
        customerPhone: access.order.shippingPhone || null,
        note,
        imagesCount: images.length,
        createdAt: new Date(createdAt),
      });
    } catch {
      // Do not fail feedback submission if email sending fails
    }

    await auditLog({
      action: "ORDER_FEEDBACK_SUBMITTED",
      orderId,
      userId: access.sessionUser?.id,
      metadata: {
        noteLength: note.length,
        imagesCount: images.length,
        ratingsCount: ratings.length,
      },
    });

    return NextResponse.json(
      {
        success: true,
        feedback: {
          note,
          images,
          createdAt,
        },
        reviews: ratings.map((r) => ({ ...r, status: "pending" })),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
