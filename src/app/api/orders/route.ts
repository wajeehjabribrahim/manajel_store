import { NextResponse } from "next/server";
import { corsMiddleware, applyCorsHeaders } from "@/lib/cors";
import { getServerSession } from "next-auth/next";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { sendOrderNotification } from "@/lib/email";
import { generateGuestOrderToken } from "@/lib/guestOrderToken";
import { encryptData, decryptOrNull } from "@/lib/encryption";
import { checkDbRateLimit, getRequestIp, RATE_LIMITS } from "@/lib/rateLimit";
import { reportError } from "@/lib/reportError";

interface OrderItemInput {
  id: string;
  name: string;
  size: string;
  quantity: number;
  price: number;
  image?: string;
}

export async function POST(req: Request) {
  // CORS preflight
  // @ts-ignore
  const corsResult = corsMiddleware(req);
  if (corsResult && corsResult instanceof NextResponse && corsResult.body === null) {
    return corsResult;
  }
  try {
    // Durable per-IP flood guard; generous so real customers are never blocked
    const ip = getRequestIp(req);
    const rate = await checkDbRateLimit(
      `order-create:${ip}`,
      RATE_LIMITS.orderCreate.limit,
      RATE_LIMITS.orderCreate.windowMs
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many orders. Please try again later." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession(authOptions);
    const body = await req.json();

    const items: OrderItemInput[] = Array.isArray(body?.items) ? body.items : [];
    const notes = typeof body?.notes === "string" ? body.notes.trim() : "";

    if (!items.length) {
      let response = NextResponse.json({ error: "لا توجد عناصر" }, { status: 400 });
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    // التحقق من صحة الكميات والأسعار والمنتجات
    const normalizedItems = [];
    for (const item of items) {
      const quantity = Number(item.quantity) || 0;
      const price = Number(item.price) || 0;

      // التحقق من صحة الكمية
      if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 9999) {
        let response = NextResponse.json(
          { error: "بيانات الطلب غير صالحة" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      // التحقق من صحة السعر
      if (!Number.isFinite(price) || price < 0 || price > 999999) {
        let response = NextResponse.json(
          { error: "بيانات الطلب غير صالحة" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      // تحقق من وجود المنتج في قاعدة البيانات والتحقق من السعر
      const dbProduct = await prisma.product.findUnique({
        where: { id: String(item.id) },
        select: { id: true, name: true, price: true, sizes: true, inStock: true },
      });

      if (!dbProduct) {
        let response = NextResponse.json(
          { error: "بيانات الطلب غير صالحة" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      if (!dbProduct.inStock) {
        let response = NextResponse.json(
          { error: "بيانات الطلب غير صالحة" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      // السعر المعتمد يُحسب من قاعدة البيانات دائمًا، ويطابق ما تعرضه الواجهة:
      // سعر التخفيض حين يكون مفعّلًا (أقل من السعر العادي)، وإلا السعر العادي.
      // كان التحقق يتجاهل salePrice، فأي منتج عليه خصم كان يُرفض شراؤه.
      let correctPrice = dbProduct.price;
      if (typeof dbProduct.sizes === "string") {
        try {
          const sizes = JSON.parse(dbProduct.sizes);
          const entry = sizes[String(item.size)];
          const basePrice = Number(entry?.price);
          if (Number.isFinite(basePrice) && basePrice > 0) {
            correctPrice = basePrice;
            const salePrice = Number(entry?.salePrice);
            if (Number.isFinite(salePrice) && salePrice > 0 && salePrice < basePrice) {
              correctPrice = salePrice;
            }
          }
        } catch (e) {
          // استخدم السعر الأساسي
        }
      }

      // تحقق من تطابق السعر (السماح بـ ±0.01 بسبب التقريب)
      if (Math.abs(price - correctPrice) > 0.01) {
        // رسالة مميزة: السبب الشائع هو تغيّر السعر بعد فتح الصفحة، لا بيانات فاسدة.
        let response = NextResponse.json(
          { error: "تغيّر سعر أحد المنتجات. حدّث الصفحة وأعد المحاولة." },
          { status: 409 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      normalizedItems.push({
        productId: String(item.id),
        name: dbProduct.name,
        size: String(item.size),
        quantity,
        price: correctPrice,
        image: typeof item.image === "string" ? item.image : undefined,
      });
    }

    if (!normalizedItems.length) {
      let response = NextResponse.json({ error: "عناصر غير صحيحة" }, { status: 400 });
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    const total = normalizedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    let shippingName = "";
    let shippingPhone = "";
    let shippingCity = "";
    let shippingAddress = "";
    let email: string | null = null;
    let userId: string | null = null;

    if (session?.user) {
      const sessionUser = session.user as { id?: string; email?: string | null };
      if (sessionUser.id) {
        userId = sessionUser.id;
        const user = await prisma.user.findUnique({
          where: { id: sessionUser.id },
        });
        if (!user || !user.name || !user.phone || !user.city || !user.address) {
          let response = NextResponse.json(
            { error: "بيانات ملفك الشخصي غير كاملة" },
            { status: 400 }
          );
          response = applyCorsHeaders(response, req.headers.get('origin'));
          return response;
        }
        const profileCity = decryptOrNull(user.city);
        const profileAddress = decryptOrNull(user.address);
        if (!profileCity || !profileAddress) {
          // Saved under a key that no longer exists. Copying the ciphertext
          // into the order is what produced unreadable shipping details.
          let response = NextResponse.json(
            {
              error: "عنوانك المحفوظ بحاجة لتحديث — عدّل المدينة والعنوان من صفحة حسابي ثم أكمل الطلب",
              code: "PROFILE_ADDRESS_UNREADABLE",
            },
            { status: 400 }
          );
          response = applyCorsHeaders(response, req.headers.get('origin'));
          return response;
        }
        shippingName = user.name;
        shippingPhone = user.phone;
        shippingCity = profileCity;
        shippingAddress = profileAddress;
        email = user.email ?? sessionUser.email ?? null;
      }
    }

    if (!userId) {
      shippingName = typeof body?.name === "string" ? body.name.trim() : "";
      shippingPhone = typeof body?.phone === "string" ? body.phone.trim() : "";
      shippingCity = typeof body?.city === "string" ? body.city.trim() : "";
      shippingAddress = typeof body?.address === "string" ? body.address.trim() : "";
      email = typeof body?.email === "string" ? body.email.trim() : null;

      if (!shippingName || !shippingPhone || !shippingCity || !shippingAddress) {
        let response = NextResponse.json(
          { error: "بيانات الشحن غير كاملة" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      // التحقق من صيغة البريد الإلكتروني
      if (email && !email.includes("@")) {
        let response = NextResponse.json(
          { error: "بريد إلكتروني غير صحيح" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }

      // التحقق من صيغة الهاتف
      if (shippingPhone && !/^[0-9\-\+\s]{7,}$/.test(shippingPhone)) {
        let response = NextResponse.json(
          { error: "رقم هاتف غير صحيح" },
          { status: 400 }
        );
        response = applyCorsHeaders(response, req.headers.get('origin'));
        return response;
      }
    }

    const order = await prisma.order.create({
      data: {
        userId,
        total,
        shippingName,
        shippingPhone,
        shippingCity: encryptData(shippingCity),
        shippingAddress: encryptData(shippingAddress),
        shippingNotes: notes || null,
        email,
        items: {
          create: normalizedItems.map((item) => ({
            productId: item.productId,
            name: item.name,
            size: item.size,
            quantity: item.quantity,
            price: item.price,
            total: item.price * item.quantity,
            image: item.image || null,
          })),
        },
      },
    });

    // إرسال إشعار الطلب (بدون بيانات حساسة)
    try {
      console.log("📧 Sending order notification");
      await sendOrderNotification(email, {
        id: order.id,
        total,
        customerName: shippingName,
        items: normalizedItems.map(item => ({
          id: item.productId,
          name: item.name,
          size: item.size,
          quantity: item.quantity,
          price: item.price
          // لا ترسل الصورة في الإيميل
        })),
        createdAt: order.createdAt,
      });
      console.log("✅ Order notification sent successfully");
    } catch (emailError) {
      console.error("❌ Failed to send order notification:", emailError);
      // لا نرجع خطأ، الطلب تم إنشاؤه بنجاح حتى لو فشل الإيميل
    }

    const guestToken = !userId ? generateGuestOrderToken(order.id) : null;

    let response = NextResponse.json(
      { ok: true, orderId: order.id, guestToken },
      { status: 201 }
    );
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  } catch (error) {
    // A failed order is lost revenue — make sure it reaches the error tracker.
    reportError(error, "order-create");
    let response = NextResponse.json({ error: "حدث خطأ في الخادم" }, { status: 500 });
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  }
}
