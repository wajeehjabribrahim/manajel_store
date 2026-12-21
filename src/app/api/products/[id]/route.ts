import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PRODUCTS, Product } from "@/constants/products";
import { requireAdminAccess } from "@/lib/adminAuth";
import { invalidImageUrlReason } from "@/lib/imageHosts";
import { ProductSizes, SIZE_KEYS } from "@/lib/productSizes";
import { slugify } from "@/lib/slug";

// Resolve the slug to store for a product being created/updated. An admin can
// type one explicitly; otherwise it is derived from the name. Uniqueness is
// enforced by appending -2, -3, ... against the slugs already in the table
// (excluding this product's own id on update).
async function resolveUniqueSlug(
  desired: string,
  fallbackName: string,
  selfId?: string
): Promise<string> {
  let root = slugify(desired) || slugify(fallbackName);
  if (!root) root = "product";
  const taken = await prisma.product.findMany({
    where: {
      slug: { startsWith: root },
      ...(selfId ? { NOT: { id: selfId } } : {}),
    },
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
      : {};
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

  return normalized;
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
  const sizes = normalizeSizes(parsedSizes, price);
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

  return {
    id: String(db.id),
    slug: db.slug ? String(db.slug) : undefined,
    name,
    nameEn: db.nameEn ? String(db.nameEn) : undefined,
    category: db.category as Product["category"],
    description,
    descriptionEn: db.descriptionEn ? String(db.descriptionEn) : undefined,
    ingredients,
    ingredientsEn: db.ingredientsEn ? String(db.ingredientsEn) : undefined,
    // Resolved for display; raw EN kept so the admin form can edit both.
    ownerName:
      language === "en" && db.ownerNameEn
        ? String(db.ownerNameEn)
        : db.ownerName
        ? String(db.ownerName)
        : undefined,
    ownerNameEn: db.ownerNameEn ? String(db.ownerNameEn) : undefined,
    ownerDescription:
      language === "en" && db.ownerDescriptionEn
        ? String(db.ownerDescriptionEn)
        : db.ownerDescription
        ? String(db.ownerDescription)
        : undefined,
    ownerDescriptionEn: db.ownerDescriptionEn ? String(db.ownerDescriptionEn) : undefined,
    price: Number.isFinite(minPrice) && minPrice !== Infinity ? minPrice : price,
    sizes,
    image: db.imageData ? String(db.imageData) : (db.image ? String(db.image) : ""),
    images: images.length > 0 ? images : undefined,
    featured: Boolean(db.featured),
    inStock: Boolean(db.inStock),
    rating: toNumber(db.rating) || 0,
    reviews: Number.isFinite(Number(db.reviews)) ? Number(db.reviews) : 0,
  };
};

export async function GET(_: Request, { params }: { params: { id: string } }) {
  try {
    const id = params?.id ? String(params.id) : "";
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    // الحصول على اللغة من URL
    const url = new URL(_?.url || '');
    const language = url.searchParams.get('lang') || 'ar';

    const staticProduct = PRODUCTS.find((p) => p.id === id || p.slug === id);
    if (staticProduct) {
      return NextResponse.json({ product: staticProduct });
    }

    // The URL segment can be the readable slug or the legacy id (so old links
    // and shared URLs keep resolving). Try slug first, then fall back to id.
    const dbProduct =
      (await prisma.product.findUnique({ where: { slug: id } })) ||
      (await prisma.product.findUnique({ where: { id } }));
    if (!dbProduct) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ product: mapDbProduct(dbProduct, language) });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return adminCheck.response;
    }

    const id = params?.id ? String(params.id) : "";
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    await prisma.product.delete({ where: { id } });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const adminCheck = await requireAdminAccess();
    if (!adminCheck.ok) {
      return adminCheck.response;
    }

    const id = params?.id ? String(params.id) : "";
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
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
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Reject external image URLs on unsupported hosts — they render as broken
    // images because the Next image optimizer only allows next.config hosts.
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
      return NextResponse.json({ error: imageUrlProblem || imagesProblem }, { status: 400 });
    }

    const sizes = normalizeSizes(body?.sizes, rawPrice);
    const sizePrices = sizes ? Object.values(sizes).map((s) => toNumber(s.price)).filter((v) => v > 0) : [];
    const minPrice = sizePrices.length ? Math.min(...sizePrices) : rawPrice;
    const price = minPrice > 0 ? minPrice : rawPrice;

    if (!price || price <= 0) {
      return NextResponse.json({ error: "Invalid price" }, { status: 400 });
    }

    // Slug policy: only (re)compute when the admin typed one, or when the
    // product has no slug yet. We never silently change an existing slug on a
    // routine edit — that would break links already shared and indexed.
    const existing = await prisma.product.findUnique({
      where: { id },
      select: { slug: true },
    });
    // Prefer the English name when deriving a slug (clean real-word URLs);
    // Arabic-only names fall back to transliteration inside resolveUniqueSlug.
    const slugBaseName = (nameEn && nameEn !== "" ? nameEn : name) || name;
    let slug = existing?.slug ?? undefined;
    if (slugInput) {
      slug = await resolveUniqueSlug(slugInput, slugBaseName, id);
    } else if (!slug) {
      slug = await resolveUniqueSlug("", slugBaseName, id);
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        slug: slug || null,
        name,
        nameEn: nameEn !== null && nameEn !== "" ? nameEn : null,
        description,
        descriptionEn: descriptionEn !== null && descriptionEn !== "" ? descriptionEn : null,
        ingredients: ingredients !== null && ingredients !== "" ? ingredients : null,
        ingredientsEn: ingredientsEn !== null && ingredientsEn !== "" ? ingredientsEn : null,
        ownerName: ownerName || null,
        ownerNameEn: ownerNameEn || null,
        ownerDescription: ownerDescription || null,
        ownerDescriptionEn: ownerDescriptionEn || null,
        category,
        image: image || null,
        imageData: imageData || null,
        images: images || null,
        price,
        sizes: sizes && Object.keys(sizes).length ? JSON.stringify(sizes) : null,
        featured: Boolean(body?.featured),
        inStock: body?.inStock === false ? false : true,
      } as any,
    });

    return NextResponse.json({ product: mapDbProduct(updated) }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
