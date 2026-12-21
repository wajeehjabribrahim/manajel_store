import { NextResponse } from "next/server";
import { corsMiddleware, applyCorsHeaders } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { PRODUCTS, Product } from "@/constants/products";
import { requireAdminAccess } from "@/lib/adminAuth";
import { invalidImageUrlReason } from "@/lib/imageHosts";
import { ProductSizes, SIZE_KEYS } from "@/lib/productSizes";
import { slugify } from "@/lib/slug";

// Unique, readable slug for a new product — from an admin-typed value or the
// name, de-duplicated against existing slugs with a -2/-3 suffix.
async function resolveUniqueSlug(desired: string, fallbackName: string): Promise<string> {
  let root = slugify(desired) || slugify(fallbackName);
  if (!root) root = "product";
  const taken = await prisma.product.findMany({
    where: { slug: { startsWith: root } },
    select: { slug: true },
  });
  const set = new Set(taken.map((p) => p.slug).filter(Boolean) as string[]);
  if (!set.has(root)) return root;
  let n = 2;
  while (set.has(`${root}-${n}`)) n += 1;
  return `${root}-${n}`;
}

const toNumber = (value: unknown) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

const normalizeSizes = (sizes: any, fallbackPrice: number) => {
  if (!sizes || typeof sizes !== "object") {
    return fallbackPrice > 0
      ? { medium: { weight: "", price: fallbackPrice } }
      : undefined;
  }

  const normalized: ProductSizes = {};
  SIZE_KEYS.forEach((key) => {
    const raw = sizes[key];
    if (raw && typeof raw === "object") {
      const price = toNumber(raw.price);
      if (price > 0) {
        const entry: { label?: string; labelEn?: string; weight: string; price: number; salePrice?: number } = {
          weight: typeof raw.weight === "string" ? raw.weight.trim() : "",
          price,
        };
        if (typeof raw.label === "string" && raw.label.trim()) {
          entry.label = raw.label.trim();
        }
        if (typeof raw.labelEn === "string" && raw.labelEn.trim()) {
          entry.labelEn = raw.labelEn.trim();
        }
        const salePrice = toNumber(raw.salePrice);
        if (salePrice > 0 && salePrice < price) entry.salePrice = salePrice;
        normalized[key] = entry;
      }
    }
  });

  if (Object.keys(normalized).length === 0 && fallbackPrice > 0) {
    normalized.medium = { weight: "", price: fallbackPrice };
  }

  return Object.keys(normalized).length ? normalized : undefined;
};

const mapDbProduct = (db: any, language?: string): Product => {
  const price = toNumber(db.price);
  let parsedSizes: any = undefined;
  if (typeof db.sizes === "string" && db.sizes.trim()) {
    try {
      parsedSizes = JSON.parse(db.sizes);
    } catch {
      parsedSizes = undefined;
    }
  }
  const sizes = normalizeSizes(parsedSizes, price) || {};
  const minPrice = Math.min(
    ...Object.values(sizes).map((s) => toNumber((s as any).price)).filter((v) => v > 0),
    price || Infinity
  );

  // استخدام اللغة الإنجليزية إذا كانت متوفرة واللغة المطلوبة هي الإنجليزية
  const name = (language === 'en' && db.nameEn) ? String(db.nameEn) : String(db.name);
  const description = (language === 'en' && db.descriptionEn) ? String(db.descriptionEn) : String(db.description);
  const ingredients =
    language === 'en' && db.ingredientsEn
      ? String(db.ingredientsEn)
      : db.ingredients
      ? String(db.ingredients)
      : undefined;

  // Parse images JSON
  let images: string[] = [];
  if (typeof db.images === "string" && db.images.trim()) {
    try {
      const parsed = JSON.parse(db.images);
      images = Array.isArray(parsed) ? parsed : [];
    } catch {
      images = [];
    }
  }

  // Never inline base64 into the list payload — it ballooned this endpoint to
  // several MB per visitor. Base64 images are served as cacheable binaries by
  // /api/products/[id]/image instead; ?v busts caches when the product changes.
  const version = db.updatedAt ? new Date(db.updatedAt).getTime() : 0;
  const publicImages = images.map((src, idx) =>
    typeof src === "string" && src.startsWith("data:")
      ? `/api/products/${db.id}/image?i=${idx}&v=${version}`
      : src
  );
  const mainImage = db.imageData
    ? `/api/products/${db.id}/image?v=${version}`
    : db.image
    ? String(db.image)
    : "";

  return {
    id: String(db.id),
    slug: db.slug ? String(db.slug) : undefined,
    name,
    category: db.category as Product["category"],
    description,
    ingredients,
    ownerName:
      language === "en" && db.ownerNameEn
        ? String(db.ownerNameEn)
        : db.ownerName
        ? String(db.ownerName)
        : undefined,
    ownerDescription:
      language === "en" && db.ownerDescriptionEn
        ? String(db.ownerDescriptionEn)
        : db.ownerDescription
        ? String(db.ownerDescription)
        : undefined,
    price: Number.isFinite(minPrice) && minPrice !== Infinity ? minPrice : price,
    sizes,
    image: mainImage,
    images: publicImages.length > 0 ? publicImages : undefined,
    featured: Boolean(db.featured),
    inStock: Boolean(db.inStock),
    rating: toNumber(db.rating) || 0,
    reviews: Number.isFinite(Number(db.reviews)) ? Number(db.reviews) : 0,
  };
};


export async function GET(req: Request) {
  // CORS preflight
  // @ts-ignore
  const corsResult = corsMiddleware(req);
  if (corsResult && corsResult instanceof NextResponse && corsResult.body === null) {
    return corsResult;
  }
  try {
    // الحصول على اللغة من header أو query parameter
    const url = new URL(req.url);
    const language = url.searchParams.get('lang') || 'ar';
    const dbProducts = await prisma.product.findMany({
      orderBy: { displayOrder: "asc" },
    });

    const mapped = dbProducts.map((p) => mapDbProduct(p, language));
    const existingIds = new Set(PRODUCTS.map((p) => p.id));
    const merged = [...PRODUCTS, ...mapped.filter((p: Product) => !existingIds.has(p.id))];

    let response = NextResponse.json({ products: merged });
    response.headers.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  } catch (error) {
    console.error("Error fetching products:", error);
    let response = NextResponse.json(
      { error: "فشل جلب المنتجات" },
      { status: 500 }
    );
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  }
}

export async function POST(req: Request) {
  // CORS preflight
  // @ts-ignore
  const corsResult = corsMiddleware(req);
  if (corsResult && corsResult instanceof NextResponse && corsResult.body === null) {
    return corsResult;
  }
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      let response = adminCheck.response;
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const slugInput = typeof body?.slug === "string" ? body.slug.trim() : "";
    const nameEn = typeof body?.nameEn === "string" ? body.nameEn.trim() : null;
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    const descriptionEn = typeof body?.descriptionEn === "string" ? body.descriptionEn.trim() : null;
    const ingredients = typeof body?.ingredients === "string" ? body.ingredients.trim() : null;
    const ingredientsEn = typeof body?.ingredientsEn === "string" ? body.ingredientsEn.trim() : null;
    const ownerName = typeof body?.ownerName === "string" ? body.ownerName.trim() : null;
    const ownerNameEn = typeof body?.ownerNameEn === "string" ? body.ownerNameEn.trim() : null;
    const ownerDescription = typeof body?.ownerDescription === "string" ? body.ownerDescription.trim() : null;
    const ownerDescriptionEn = typeof body?.ownerDescriptionEn === "string" ? body.ownerDescriptionEn.trim() : null;
    const category = typeof body?.category === "string" ? body.category.trim() : "";
    const image = typeof body?.image === "string" ? body.image.trim() : "";
    const imageData = typeof body?.imageData === "string" ? body.imageData.trim() : "";
    const images = typeof body?.images === "string" ? body.images : null;
    const rawPrice = toNumber(body?.price);

    if (!name || !description || !category) {
      let response = NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    // Reject external image URLs that would silently render as broken images
    // (hosts outside next.config.mjs remotePatterns get 400 from the optimizer).
    const imageUrlProblem = invalidImageUrlReason(image);
    let imagesProblem: string | null = null;
    if (images) {
      try {
        const parsed = JSON.parse(images);
        if (!Array.isArray(parsed) || parsed.some((entry) => typeof entry !== "string")) {
          imagesProblem = "قائمة الصور غير صالحة";
        } else {
          imagesProblem = parsed.map(invalidImageUrlReason).find(Boolean) || null;
        }
      } catch {
        imagesProblem = "قائمة الصور غير صالحة";
      }
    }
    if (imageUrlProblem || imagesProblem) {
      let response = NextResponse.json(
        { error: imageUrlProblem || imagesProblem },
        { status: 400 }
      );
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    const sizes = normalizeSizes(body?.sizes, rawPrice);
    const sizePrices = sizes ? Object.values(sizes).map((s) => toNumber(s.price)).filter((v) => v > 0) : [];
    const minPrice = sizePrices.length ? Math.min(...sizePrices) : rawPrice;
    const price = minPrice > 0 ? minPrice : rawPrice;

    if (!price || price <= 0) {
      let response = NextResponse.json({ error: "Invalid price" }, { status: 400 });
      response = applyCorsHeaders(response, req.headers.get('origin'));
      return response;
    }

    // Prefer the English name for the slug — it yields clean real-word URLs
    // (olive-oil-sachets); Arabic-only names fall back to transliteration.
    const slug = await resolveUniqueSlug(slugInput, nameEn || name);

    const created = await prisma.product.create({
      data: {
        slug,
        name,
        nameEn: nameEn || null,
        description,
        descriptionEn: descriptionEn || null,
        ingredients: ingredients || null,
        ingredientsEn: ingredientsEn || null,
        ownerName: ownerName || null,
        ownerNameEn: ownerNameEn || null,
        ownerDescription: ownerDescription || null,
        ownerDescriptionEn: ownerDescriptionEn || null,
        category,
        image: image || null,
        imageData: imageData || null,
        images: images || null,
        price,
        sizes: sizes ? JSON.stringify(sizes) : null,
        featured: Boolean(body?.featured),
        inStock: body?.inStock === false ? false : true,
        rating: 0,
        reviews: 0,
      } as any,
    });

    let response = NextResponse.json({ product: mapDbProduct(created) }, { status: 201 });
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  } catch (error) {
    let response = NextResponse.json({ error: "Server error" }, { status: 500 });
    response = applyCorsHeaders(response, req.headers.get('origin'));
    return response;
  }
}
