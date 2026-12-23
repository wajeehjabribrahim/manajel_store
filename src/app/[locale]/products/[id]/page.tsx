"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocaleRouter } from "@/hooks/useLocaleRouter";
import Link from "@/components/LocaleLink";
import Image from "next/image";
import ImageGallery from "@/components/ImageGallery";
import { PRODUCTS, Product, productPath } from "@/constants/products";
import { localizedPath } from "@/lib/i18n";
import { COLORS, CURRENCY_SYMBOL } from "@/constants/store";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/constants/translations";
import { getProductSizeLabel } from "@/lib/productSizes";
import { showToast } from "@/components/Toast";
import { commentForLanguage } from "@/lib/reviewText";
import { trackItems } from "@/lib/analytics";

interface PageProps {
  params: {
    id: string;
  };
}

interface ProductReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string | null;
  commentTranslation?: string | null;
  images?: string[];
  createdAt: string;
}

export default function ProductPage({ params }: PageProps) {
  const router = useLocaleRouter();
  const { t, language } = useLanguage();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedSize, setSelectedSize] = useState<"small" | "medium" | "large">("medium");
  const [quantity, setQuantity] = useState(1);
  const [animatedTotal, setAnimatedTotal] = useState(0);
  const animatedTotalRef = useRef(0);
  const [isAdding, setIsAdding] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState("");
  const [isNotifying, setIsNotifying] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState<string | null>(null);
  // Approved reviews from verified purchases, and the average/count over all
  // of them. The stars at the top only appear once count > 0.
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewSummary, setReviewSummary] = useState<{ average: number; count: number }>({ average: 0, count: 0 });
  const [selectedReviewImage, setSelectedReviewImage] = useState<string | null>(null);
  const [showAddedToCartPrompt, setShowAddedToCartPrompt] = useState(false);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);

  useEffect(() => {
    const loadProduct = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/products/${params.id}?lang=${language}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.product) {
            setProduct(data.product);
          } else {
            setProduct(null);
          }
        } else {
          const fallback = PRODUCTS.find((p) => p.id === params.id) || null;
          setProduct(fallback);
        }
      } catch {
        const fallback = PRODUCTS.find((p) => p.id === params.id) || null;
        setProduct(fallback);
      } finally {
        setIsLoading(false);
      }
    };

    loadProduct();
  }, [params.id, language]);

  useEffect(() => {
    if (!product) return;
    const availableSizes = (Object.keys(product.sizes || {}) as Array<"small" | "medium" | "large">)
      .filter((key) => product.sizes?.[key]?.price);
    if (availableSizes.length && !availableSizes.includes(selectedSize)) {
      setSelectedSize(availableSizes[0]);
    }
  }, [product, selectedSize]);

  useEffect(() => {
    const loadSimilarProducts = async () => {
      if (!product?.category) {
        setSimilarProducts([]);
        return;
      }

      try {
        const res = await fetch(`/api/products?lang=${language}`);
        if (!res.ok) {
          setSimilarProducts([]);
          return;
        }

        const data = await res.json();
        const all: Product[] = Array.isArray(data?.products) ? data.products : [];
        setSimilarProducts(
          all
            .filter((p) => p.id !== product.id && p.category === product.category)
            .slice(0, 6)
        );
      } catch {
        setSimilarProducts([]);
      }
    };

    loadSimilarProducts();
  }, [product?.id, product?.category, language]);

  // GA4 view_item, once per product (not again on a language switch).
  const viewedProductRef = useRef<string | null>(null);
  useEffect(() => {
    if (!product || viewedProductRef.current === product.id) return;
    viewedProductRef.current = product.id;
    // The size the page shows selected (same fallback as add-to-cart).
    const sizes = (product.sizes || {}) as Record<string, { price?: number } | undefined>;
    const firstPriced = Object.keys(sizes).find((k) => sizes[k]?.price);
    const size = sizes[selectedSize]?.price ? selectedSize : firstPriced;
    trackItems("view_item", [
      {
        item_id: product.id,
        item_name: product.nameEn || product.name,
        item_category: product.category,
        item_variant: size,
        price: (size && sizes[size]?.price) || product.price,
        quantity: 1,
      },
    ]);
    // Fires once per product; the selected size at that moment is what we want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  useEffect(() => {
    const loadReviews = async () => {
      try {
        const res = await fetch(`/api/products/${params.id}/reviews`);
        if (!res.ok) return;
        const data = await res.json();
        setReviews(Array.isArray(data?.reviews) ? data.reviews : []);
        if (data?.summary && typeof data.summary.count === "number") {
          setReviewSummary({ average: Number(data.summary.average) || 0, count: data.summary.count });
        }
      } catch {
        // No reviews shown is the safe fallback.
      }
    };

    loadReviews();
  }, [params.id]);

  useEffect(() => {
    if (!product) {
      animatedTotalRef.current = 0;
      setAnimatedTotal(0);
      return;
    }

    const sizeEntries = (Object.entries(product.sizes || {}) as Array<[
      "small" | "medium" | "large",
      { weight: string; price: number }
    ]>).filter(([, value]) => value?.price);

    const fallbackSize = sizeEntries.length ? sizeEntries[0][0] : "medium";
    const activeSize = product.sizes?.[selectedSize] ? selectedSize : fallbackSize;
    const sizeData = product.sizes?.[activeSize];
    const basePrice = sizeData?.price ?? product.price;
    const unitPrice =
      typeof sizeData?.salePrice === "number" &&
      sizeData.salePrice > 0 &&
      sizeData.salePrice < basePrice
        ? sizeData.salePrice
        : basePrice;

    const targetTotal = unitPrice * quantity;
    const startTotal = animatedTotalRef.current;

    if (Math.abs(targetTotal - startTotal) < 0.01) {
      animatedTotalRef.current = targetTotal;
      setAnimatedTotal(targetTotal);
      return;
    }

    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = startTotal + (targetTotal - startTotal) * eased;

      animatedTotalRef.current = value;
      setAnimatedTotal(value);

      if (progress < 1) {
        rafId = requestAnimationFrame(animate);
      } else {
        animatedTotalRef.current = targetTotal;
        setAnimatedTotal(targetTotal);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(rafId);
  }, [product, selectedSize, quantity]);

  const handleAddToCart = () => {
    if (!product || isAdding) return;
    
    setIsAdding(true);
    setShowAddedToCartPrompt(false);
    
    // Add item to cart
    const sizeEntries = (Object.entries(product.sizes || {}) as Array<[
      "small" | "medium" | "large",
      { weight: string; price: number }
    ]>).filter(([, value]) => value?.price);

    const fallbackSize = sizeEntries.length
      ? sizeEntries[0][0]
      : "medium";
    const activeSize = product.sizes?.[selectedSize] ? selectedSize : fallbackSize;
    const basePrice = product.sizes?.[activeSize]?.price ?? product.price;
    const salePrice = product.sizes?.[activeSize]?.salePrice;
    const price = typeof salePrice === "number" && salePrice > 0 && salePrice < basePrice
      ? salePrice
      : basePrice;

    const rawImage = typeof product.image === "string" ? product.image : "";
    const safeImage = rawImage && !rawImage.startsWith("data:") && rawImage.length < 2000
      ? rawImage
      : "";

    const cartItem = {
      id: product.id,
      name: product.name,
      image: safeImage,
      size: activeSize,
      quantity,
      price,
    };

    trackItems("add_to_cart", [
      { item_id: product.id, item_name: product.nameEn || product.name, item_variant: activeSize, item_category: product.category, price, quantity },
    ]);
    
    // Get existing cart
    let cart: any[] = [];
    try {
      const existingCart = localStorage.getItem("manajel-cart");
      const parsed = existingCart ? JSON.parse(existingCart) : [];
      cart = Array.isArray(parsed) ? parsed : [];
    } catch {
      cart = [];
    }
    
    // Check if item already exists
    const existingItemIndex = cart.findIndex(
      (item: any) => item.id === product.id && item.size === activeSize
    );
    
    if (existingItemIndex > -1) {
      // Update quantity if item exists
      cart[existingItemIndex].quantity += quantity;
    } else {
      // Add new item
      cart.push(cartItem);
    }
    
    // Save to localStorage
    try {
      localStorage.setItem("manajel-cart", JSON.stringify(cart));
    } catch (error) {
      const isQuotaError = error instanceof DOMException && error.name === "QuotaExceededError";
      if (isQuotaError) {
        const trimmedCart = cart.map((item: any) => ({
          ...item,
          image: "",
        }));
        try {
          localStorage.setItem("manajel-cart", JSON.stringify(trimmedCart));
        } catch {
          setIsAdding(false);
          showToast(t("cart.orderFailed"), "error");
          return;
        }
      } else {
        setIsAdding(false);
        showToast(t("cart.orderFailed"), "error");
        return;
      }
    }
    
    window.dispatchEvent(new Event("manajel-cart-updated"));
    setIsAdding(false);
    setShowAddedToCartPrompt(true);
  };

  const handleShareProduct = async () => {
    if (!product || typeof window === "undefined") return;

    const shareUrl = `${window.location.origin}${localizedPath(productPath(product), language)}`;
    const shareTitle = name;
    const shareText = description.length > 120
      ? `${description.slice(0, 120)}...`
      : description;

    setIsSharing(true);
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        showToast(t("product.linkCopied"));
        return;
      }

      showToast(shareUrl);
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        showToast(t("product.shareFailed"), "error");
      }
    } finally {
      setIsSharing(false);
    }
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    // Start only when product is loaded to avoid distracting on initial load
    if (!product) return;

    const intervalId = window.setInterval(() => {
      setIsShaking(true);
      timeoutId = setTimeout(() => setIsShaking(false), 720);
    }, 5000);

    return () => {
      window.clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [product]);

  const handleNotifyStock = async () => {
    if (!product || isNotifying) return;

    setIsNotifying(true);
    setNotifyMessage(null);
    try {
      const res = await fetch(`/api/products/${product.id}/notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp: notifyWhatsapp }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setNotifyMessage(data?.error || t("product.notifyError"));
        return;
      }

      setNotifyMessage(data?.message || t("product.notifySaved"));
      setNotifyWhatsapp("");
    } catch {
      setNotifyMessage(t("product.notifyError"));
    } finally {
      setIsNotifying(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ minHeight: "calc(100vh - 200px)", backgroundColor: "#FBF8F2" }} className="flex items-center justify-center">
        <div className="text-center">
          <p className="text-xl text-[#121416] tajawal-regular">
            {t("common.loading")}
          </p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div style={{ minHeight: "calc(100vh - 200px)", backgroundColor: "#FBF8F2" }} className="flex items-center justify-center">
        <div className="text-center">
          <h1 className="mb-4 text-4xl font-bold text-[#121416]">{t("product.notFound")}</h1>
          <p className="mb-6 text-black/70">{t("product.notFoundDesc")}</p>
          <Link
            href="/shop"
            className="inline-block px-6 py-2 rounded-lg font-semibold transition-transform hover:scale-105 tajawal-regular gold-button"
          >
            {t("product.backToShop")}
          </Link>
        </div>
      </div>
    );
  }

  const sizeEntries = (Object.entries(product.sizes || {}) as Array<[
    "small" | "medium" | "large",
    { weight: string; price: number }
  ]>).filter(([, value]) => value?.price);

  const fallbackSize = sizeEntries.length
    ? sizeEntries[0][0]
    : "medium";
  const activeSize = product.sizes?.[selectedSize] ? selectedSize : fallbackSize;
  const currentSize = product.sizes?.[activeSize] || { weight: "", price: product.price };

  const nameKey = `products.${product.id}.name`;
  const descKey = `products.${product.id}.description`;

  const translatedName = t(nameKey);
  const translatedDesc = t(descKey);

  const name = translatedName === nameKey ? product.name : translatedName;

  let description = translatedDesc === descKey ? product.description : translatedDesc;
  if (description === product.description) {
    // try direct lookup in translations object
    try {
      const lang = (translations as any)[language || (typeof window !== 'undefined' && localStorage.getItem('manajel-language')) || 'en'];
      const direct = lang && lang.products && lang.products[product.id] && lang.products[product.id].description;
      if (direct) description = direct;
    } catch (e) {
      // ignore
    }
  }

  const ingredients = typeof product.ingredients === "string" ? product.ingredients.trim() : "";

  // By design the main image belongs to the shop card only; the product page
  // gallery shows the additional images.
  const galleryImages = Array.isArray(product.images)
    ? product.images.filter((img) => !!img && img !== product.image)
    : [];

  const formatNumber = (value: number) =>
    new Intl.NumberFormat(language === "ar" ? "ar-PS-u-nu-latn" : "en-US", {
      maximumFractionDigits: 2,
    }).format(value);

  const formatFeedbackDate = (value: string) => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    const day = date.getDate();
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const normalizeToLatinDigits = (value: string) =>
    value
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776));

  const parseQuantityInput = (raw: string) => {
    const latin = normalizeToLatinDigits(raw).replace(/[^0-9]/g, "");
    const parsed = parseInt(latin, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
  };

  return (
    <div style={{ minHeight: "calc(100vh - 200px)", backgroundColor: "#FBF8F2" }} className="text-[#121416] tajawal-regular-all">
      {/* Breadcrumb */}
      <div className="mx-auto max-w-7xl px-4 py-4 text-sm text-black/70">
        <Link href="/shop" className="text-[#C9A66B] hover:text-black transition-colors">
          {t("nav.shop")}
        </Link>
        {" > "}
        <span className="text-black/85">{name}</span>
      </div>

      {/* Product Detail */}
      <div className="mx-auto max-w-7xl px-4 py-12 tajawal-regular">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Product Image Gallery */}
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#FFFFFF]">
            {galleryImages.length > 0 ? (
              <ImageGallery images={galleryImages} alt={name} />
            ) : (
              <div className="w-full h-96 flex items-center justify-center">
                <div className="text-center">
                  <div
                    className="mb-4 text-8xl font-bold text-[#C9A66B]"
                  >
                    {name.split(" ")[0][0]}
                  </div>
                  <p className="text-lg font-semibold text-black/80">
                    {name}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Product Info */}
          <div className="tajawal-regular">
            <div className="mb-2 flex flex-wrap items-center gap-3">
              <h1 className="text-xl md:text-2xl leading-relaxed gold-texture font-bold tajawal-bold product-name-bold" >
                {name}
              </h1>
              {product.inStock ? (
                <span
                  className="inline-block px-3 py-1 rounded-full text-sm font-semibold"
                  style={{
                    backgroundColor: "#4ade80",
                    color: "white",
                  }}
                >
                  {t("product.inStock")}
                </span>
              ) : (
                <span
                  className="inline-block px-3 py-1 rounded-full text-sm font-semibold"
                  style={{
                    backgroundColor: "#ef4444",
                    color: "white",
                  }}
                >
                  {t("product.outOfStock")}
                </span>
              )}
            </div>

            {/* Rating — the average of approved reviews from verified
                purchases. No reviews, no stars: this used to show a number
                derived from the product id, which no customer ever gave. */}
            {reviewSummary.count > 0 ? (
              <a href="#reviews" className="mb-4 flex w-fit items-center gap-2">
                <div className="flex text-[#C9A66B]" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const r = reviewSummary.average;
                    if (r >= star) return <span key={star}>★</span>;
                    if (r >= star - 0.5) return <span key={star} className="relative inline-block"><span className="absolute inset-0 overflow-hidden w-1/2">★</span>☆</span>;
                    return <span key={star} className="text-gray-300">★</span>;
                  })}
                </div>
                <span className="text-sm text-black/65">
                  {reviewSummary.average.toFixed(1)}{" "}
                  ({language === "ar"
                    ? `${reviewSummary.count} ${reviewSummary.count === 1 ? "تقييم" : "تقييمات"}`
                    : `${reviewSummary.count} ${reviewSummary.count === 1 ? "review" : "reviews"}`})
                </span>
              </a>
            ) : null}

            {/* Description */}
            <p className="mb-6 text-sm md:text-base text-black/80 tajawal-regular">{description}</p>

            {ingredients ? (
              <div className="mb-6 rounded-xl border border-black/10 bg-[#FFFFFF] p-4">
                <h3 className="mb-2 text-lg font-bold text-[#C9A66B]">
                  {language === "ar" ? "المكونات" : "Ingredients"}
                </h3>
                <p className="text-sm leading-7 text-black/85 whitespace-pre-wrap">{ingredients}</p>
              </div>
            ) : null}

            {/* About the producer / partner — shown only when the admin filled
                it in. Already language-resolved by the API. */}
            {(product.ownerName || product.ownerDescription) ? (
              <div className="mb-6 rounded-xl border border-[#C9A66B]/40 bg-[#FBF8F2] p-4">
                <h3 className="mb-2 text-lg font-bold text-[#C9A66B]">
                  {language === "ar" ? "عن صاحب المنتج" : "About the producer"}
                </h3>
                {product.ownerName ? (
                  <p className="mb-1 text-sm font-semibold text-[#121416]">{product.ownerName}</p>
                ) : null}
                {product.ownerDescription ? (
                  <p className="text-sm leading-7 text-black/85 whitespace-pre-wrap" dir="auto">
                    {product.ownerDescription}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Size Selection */}
            
            <div className="mb-6">
              <h3 className="mb-3 text-lg font-bold text-[#C9A66B]">
                {t("product.selectSize")}
              </h3>

              <div className="grid grid-cols-3 gap-3">
                {(sizeEntries.length
                  ? sizeEntries.map(([size]) => size)
                  : (["medium"] as const)
                ).map((size) => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`p-3 rounded-lg border-2 transition-all ${
                      activeSize === size
                        ? "border-solid"
                        : "border-dashed"
                    }`}
                    style={{
                      borderColor:
                        activeSize === size
                          ? "#C9A66B"
                          : "rgba(0,0,0,0.18)",
                      backgroundColor:
                        activeSize === size
                          ? "rgba(201,166,107,0.16)"
                          : "#FFFFFF",
                    }}
                  >
                    <div className="font-bold capitalize text-[#121416]">
                      {getProductSizeLabel(
                        size,
                        product.sizes as Record<
                          string,
                          { label?: string; labelEn?: string } | undefined
                        >,
                        t,
                        language
                      )}
                    </div>

                    <div className="text-xs text-black/65">
                      {product.sizes?.[size]?.weight || ""}
                    </div>

                    {/* Price — يظهر فقط إذا المنتج متوفر */}
                    {product.inStock ? (
                      <div className="font-bold text-sm">
                        {product.sizes?.[size]?.salePrice ? (
                          <>
                            <div
                              className="text-xs line-through font-semibold"
                              style={{
                                color: "#ef4444",
                                WebkitTextFillColor: "#ef4444",
                              }}
                            >
                              {CURRENCY_SYMBOL}
                              {formatNumber(
                                product.sizes?.[size]?.price ?? product.price
                              )}
                            </div>

                            <div
                              style={{ color: COLORS.secondary }}
                              className="font-bold text-sm text-[#C9A66B]"
                            >
                              {CURRENCY_SYMBOL}
                              {formatNumber(
                                product.sizes?.[size]?.salePrice ?? product.price
                              )}
                            </div>
                          </>
                        ) : (
                          <div
                            style={{ color: COLORS.secondary }}
                            className="font-bold text-sm text-[#C9A66B]"
                          >
                            {CURRENCY_SYMBOL}
                            {formatNumber(
                              product.sizes?.[size]?.price ?? product.price
                            )}
                          </div>
                        )}
                      </div>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity */}
            {product.inStock ? (
            <div className="mb-6">
              <h3 className="mb-3 text-lg font-bold text-[#C9A66B]">
                {t("product.quantity")}
              </h3>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 w-full">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  aria-label={language === "ar" ? "نقص الكمية" : "Decrease quantity"}
                  className="flex items-center justify-center h-10 w-10 rounded-md font-bold text-sm"
                  style={{
                    backgroundColor: "#F3EEE3",
                    color: "#121416",
                    border: "1px solid rgba(201,166,107,0.45)",
                  }}
                >
                  −
                </button>
                <input
                  type="text"
                  pattern="[0-9]*"
                  lang="en-US"
                  dir="ltr"
                  inputMode="numeric"
                  value={String(quantity)}
                  onChange={(e) => setQuantity(parseQuantityInput(e.target.value))}
                  onBlur={(e) => setQuantity(parseQuantityInput(e.target.value))}
                  className="w-16 h-10 rounded-md border px-2 text-center text-[#121416] text-sm"
                  style={{ borderColor: "rgba(0,0,0,0.25)", backgroundColor: "#FFFFFF" }}
                />
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  aria-label={language === "ar" ? "زيادة الكمية" : "Increase quantity"}
                  className="flex items-center justify-center h-10 w-10 rounded-md font-bold text-sm"
                  style={{
                    backgroundColor: "#F3EEE3",
                    color: "#121416",
                    border: "1px solid rgba(201,166,107,0.45)",
                  }}
                >
                  +
                </button>
                {/* Share */}
                <div className="mt-1 sm:mt-0 sm:ml-2 flex-1 min-w-[230px] sm:min-w-0 flex justify-end items-center">
                  <button
                    onClick={handleShareProduct}
                    disabled={isSharing}
                    className="ml-auto flex items-center justify-center h-8 w-8 rounded-full border-2 text-black/90 bg-[#FFFFFF] hover:bg-black/6 active:scale-95"
                    style={{ borderColor: "rgba(201,166,107,0.55)" }}
                    aria-label={language === "ar" ? "مشاركة" : "Share"}
                  >
                    {isSharing ? (
                      <span className="text-sm">...</span>
                    ) : (
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7" />
                        <path strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d="M16 6l-4-4-4 4" />
                        <path strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" d="M12 2v13" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>
            </div>
            ) : null}

            
            {/* Add to cart full-width row (separate) */}
            {product.inStock ? (
              <div className="mt-4">
                <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={isAdding}
                    className={`gold-button w-full block text-center py-3 rounded-lg font-bold border-2 disabled:opacity-50 ${isShaking ? 'animate-shake' : ''}`}
                    style={{ maxWidth: '100%' }}
                  >
                    {isAdding ? t("product.adding") : t("product.addToCart")}
                  </button>
                </div>
              </div>
            ) : null}
            {/* Price Summary 
            <div
              className="mb-6 rounded-xl border border-black/10 bg-[#FFFFFF] p-4"
            >
              <div className="flex justify-between items-center mb-2">
                <span className="text-black/75">{t("product.pricePerUnit")}</span>
                {currentSize.salePrice ? (
                  <span className="flex items-center gap-2">
                    <span
                      className="line-through text-sm font-semibold"
                      style={{ color: "#ef4444", WebkitTextFillColor: "#ef4444" }}
                    >
                      {CURRENCY_SYMBOL}{formatNumber(currentSize.price)}
                    </span>
                    <span className="font-bold text-[#C9A66B]">{CURRENCY_SYMBOL}{formatNumber(currentSize.salePrice)}</span>
                  </span>
                ) : (
                  <span className="font-bold text-[#C9A66B]">
                    {CURRENCY_SYMBOL}{formatNumber(currentSize.price)}
                  </span>
                )}
              </div>
              {quantity >= 2 ? (
                <div className="flex justify-between items-center border-t pt-2" style={{ borderColor: "rgba(0,0,0,0.14)" }}>
                  <span className="text-lg font-bold text-[#121416]">
                    {t("product.total")}
                  </span>
                  <span className="text-2xl font-bold text-[#C9A66B]">
                    {CURRENCY_SYMBOL}{formatNumber(animatedTotal)}
                  </span>
                </div>
              ) : null}
            </div>
              */}
            
            {/* Add to Cart / Notify */}
            {!product.inStock ? (
              <div className="mb-4 rounded-lg border p-4" style={{ borderColor: "rgba(201,166,107,0.35)", backgroundColor: "#FFFFFF" }}>
                <p className="mb-3 text-sm text-black/80">
                  {language === "ar" ? "أدخل رقم واتسابك وسنخبرك فور توفر المنتج" : "Enter your WhatsApp number and we will notify you once this product is back"}
                </p>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={notifyWhatsapp}
                    onChange={(e) => setNotifyWhatsapp(e.target.value)}
                    placeholder={language === "ar" ? "مثال: +9725XXXXXXXX" : "Example: +9725XXXXXXXX"}
                    className="flex-1 rounded-lg border px-3 py-2 text-sm text-[#121416]"
                    style={{ borderColor: "rgba(0,0,0,0.25)", backgroundColor: "#FFFFFF" }}
                  />
                  <button
                    type="button"
                    onClick={handleNotifyStock}
                    disabled={isNotifying}
                    className="gold-button rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    {isNotifying
                      ? language === "ar"
                        ? "جاري..."
                        : "Saving..."
                      : language === "ar"
                      ? "ذكرني عند التوفر"
                      : "Notify me"}
                  </button>
                </div>
                {notifyMessage ? (
                  <p className="mt-2 text-xs text-[#C9A66B]">{notifyMessage}</p>
                ) : null}
              </div>
            ) : null}

            

            
          </div>
        </div>

        {reviews.length > 0 ? (
          <div id="reviews" className="mt-12 scroll-mt-24">
            <h3 className="mb-4 text-xl font-bold uppercase tracking-[0.2em] text-[#C9A66B]">
              {language === "ar" ? "تقييمات العملاء" : "Customer Reviews"}
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {reviews.slice(0, 6).map((review) => (
                <div
                  key={review.id}
                  className="rounded-xl border border-black/10 bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.05)] transition-colors duration-200 hover:border-[#C9A66B]/60"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-black/10 text-black/80">
                        👤
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-black/70">
                        {review.authorName || (language === "ar" ? "زبون" : "Customer")}
                      </span>
                    </div>
                    {/* True for every review here: only the buyer of a
                        delivered order can submit one. */}
                    <span className="text-[10px] font-semibold text-[#96691A]">
                      {language === "ar" ? "✓ مشتري مؤكد" : "✓ Verified purchase"}
                    </span>
                  </div>

                  <div className="mb-2 flex items-center gap-0.5 text-sm" style={{ color: "#C9A66B" }} aria-label={`${review.rating} star rating`}>
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <span key={idx}>{idx < review.rating ? "★" : "☆"}</span>
                    ))}
                  </div>

                  {/* The customer's own words — in this page's language when the
                      customer added a translation, otherwise as written. */}
                  {review.comment ? (() => {
                    const shown = commentForLanguage(review.comment, review.commentTranslation, language);
                    return (
                      <>
                        <p className="text-sm leading-7 text-black/85 whitespace-pre-wrap" dir="auto">
                          {shown.text}
                        </p>
                        {shown.translated ? (
                          <p className="mt-1 text-[11px] text-black/45">
                            {language === "ar" ? "ترجمة الزبون" : "Translated by the customer"}
                          </p>
                        ) : null}
                      </>
                    );
                  })() : null}

                  {/* Customer photos from this review — click to enlarge. */}
                  {review.images && review.images.length > 0 ? (
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {review.images.slice(0, 3).map((img, idx) => (
                        <button
                          key={`${review.id}-img-${idx}`}
                          type="button"
                          onClick={() => setSelectedReviewImage(img)}
                          className="overflow-hidden rounded-md border border-black/10"
                        >
                          <img
                            src={img}
                            alt={language === "ar" ? "صورة من تقييم عميل" : "Customer review photo"}
                            loading="lazy"
                            className="h-16 w-full object-cover transition-transform duration-200 hover:scale-105"
                          />
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <p className="mt-3 text-[11px] text-black/50">
                    {formatFeedbackDate(review.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Similar Products Section */}
        {similarProducts.length > 0 ? (
          <div className="mt-16">
            <h3 className="mb-4 text-xl font-bold uppercase tracking-[0.2em] text-[#C9A66B]">
              {t.product.similarProducts}
            </h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 md:gap-4">
              {similarProducts.map((p) => {
                const nameKey = `products.${p.id}.name`;
                const translated = t(nameKey);
                const name = translated === nameKey ? p.name : translated;
                return (
                  <Link
                    key={p.id}
                    href={productPath(p)}
                    className="group rounded-xl border border-black/10 bg-[#FFFFFF] p-2 text-center transition-shadow hover:shadow-md"
                  >
                    <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-lg">
                      <Image
                        src={p.image || "/images/hero.jpg"}
                        alt={name}
                        fill
                        sizes="(max-width: 768px) 30vw, 150px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <p className="mt-2 truncate text-xs font-semibold text-black/80">{name}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Product Details Section */}
        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
          <div className="rounded-xl border border-black/10 bg-[#FFFFFF] p-3 md:p-6">
            <h4 className="mb-1 md:mb-2 text-base md:text-lg font-bold text-[#C9A66B]">
              {t.product.original}
            </h4>
            <p className="text-xs md:text-sm text-black/80">
              {t.product.originalDesc}
            </p>
          </div>
          <div className="rounded-xl border border-black/10 bg-[#FFFFFF] p-3 md:p-6">
            <h4 className="mb-1 md:mb-2 text-base md:text-lg font-bold text-[#C9A66B]">
              {t.product.fastShip}
            </h4>
            <p className="text-xs md:text-sm text-black/80">
              {t.product.fastShipDesc}
            </p>
          </div>
          <div className="rounded-xl border border-black/10 bg-[#FFFFFF] p-3 md:p-6">
            <h4 className="mb-1 md:mb-2 text-base md:text-lg font-bold text-[#C9A66B]">
              {t.product.satisfaction}
            </h4>
            <p className="text-xs md:text-sm text-black/80">
              {t.product.satisfactionDesc}
            </p>
          </div>
        </div>
      </div>

      {selectedReviewImage ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setSelectedReviewImage(null)}
        >
          <button
            type="button"
            onClick={() => setSelectedReviewImage(null)}
            aria-label={language === "ar" ? "إغلاق" : "Close"}
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-black/60 text-lg leading-none text-[#FBF8F2] shadow-lg transition-colors hover:border-[#C9A66B] hover:text-[#C9A66B]"
          >
            ✕
          </button>
          <img
            src={selectedReviewImage}
            alt={language === "ar" ? "صورة من تقييم عميل" : "Customer review photo"}
            className="max-h-[90vh] max-w-[95vw] rounded-lg object-contain"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      ) : null}

      {showAddedToCartPrompt ? (
        <div className="fixed inset-0 z-[121] flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#C9A66B]/40 bg-[#FFFFFF] p-6 text-center shadow-2xl">
            <h3 className="mb-2 text-xl font-bold text-[#C9A66B]">
              {language === "ar" ? "تمت الاضافه للسلة بنجاح" : "Added to cart successfully"}
            </h3>
            <p className="mb-5 text-sm text-black/75">
              {language === "ar" ? "ماذا تريد أن تفعل الآن؟" : "What would you like to do now?"}
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setShowAddedToCartPrompt(false)}
                className="rounded-lg border border-black/20 bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#121416] hover:border-black/35"
              >
                {language === "ar" ? "اكمال التسوق" : "Continue shopping"}
              </button>
              <button
                type="button"
                onClick={() => router.push("/cart")}
                className="gold-button rounded-lg px-4 py-2.5 text-sm font-semibold"
              >
                {language === "ar" ? "اتمام الطلب" : "Checkout"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
