"use client";

import Link from "@/components/LocaleLink";
import Image from "next/image";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Product, productPath } from "@/constants/products";
import { CURRENCY_SYMBOL } from "@/constants/store";
import { useLanguage } from "@/contexts/LanguageContext";
import { translations } from "@/constants/translations";
import { useScrollAnimation } from "@/hooks/useScrollAnimation";
import { optimizeImage } from "@/lib/optimizeImage";
import { isCloudinary, cloudinaryCardLoader } from "@/lib/cloudinaryLoader";
import { DEFAULT_SIZE_KEY, SizeKey } from "@/lib/productSizes";
import { trackItems } from "@/lib/analytics";

interface ProductCardProps {
  product: Product;
  animationDelay?: number;
  isFirstProduct?: boolean;
}

export default function ProductCard({ product, animationDelay = 0, isFirstProduct = false }: ProductCardProps) {
  const { t, language } = useLanguage();
  // Do not add artificial extra delay for the first product — keep animation delay minimal
  const totalDelay = isFirstProduct ? 0 : animationDelay;
  const { elementRef, isVisible } = useScrollAnimation({ delay: totalDelay, triggerOnce: true });
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [hasAnimated, setHasAnimated] = useState(false);
  const [playedThisMount, setPlayedThisMount] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [selectedSize, setSelectedSize] = useState<SizeKey>(DEFAULT_SIZE_KEY);
  const [quantity, setQuantity] = useState(1);
  const [quickAddMessage, setQuickAddMessage] = useState<string | null>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Load per-product animation flag (played before) from sessionStorage
  useEffect(() => {
    try {
      const key = `manajel:product-animated-${product.id}`;
      const v = sessionStorage.getItem(key);
      if (v) setHasAnimated(true);
    } catch {
      // ignore
    }
  }, [product.id]);

  const availableSizes = (Object.keys(product.sizes || {}) as SizeKey[]).filter(
    (size) => typeof product.sizes?.[size]?.price === "number" && (product.sizes?.[size]?.price ?? 0) > 0
  );

  useEffect(() => {
    const fallbackSize = availableSizes[0] || DEFAULT_SIZE_KEY;
    if (!availableSizes.includes(selectedSize)) {
      setSelectedSize(fallbackSize);
    }
  }, [availableSizes, selectedSize]);

  const nameKey = `products.${product.id}.name`;
  const descKey = `products.${product.id}.description`;

  const translatedName = t(nameKey);
  const translatedDesc = t(descKey);

  const name = translatedName === nameKey ? product.name : translatedName;

  // fallback: if t() returned the path (no translation), try direct lookup in translations
  let description = translatedDesc === descKey ? product.description : translatedDesc;
  if (description === product.description) {
    const lang = (translations as any)[(useLanguage() as any).language];
    try {
      const direct = (lang && lang.products && lang.products[product.id] && lang.products[product.id].description) || undefined;
      if (direct) description = direct;
    } catch (e) {
      // ignore
    }
  }

  const sizeValues = Object.values(product.sizes || {}).filter((s) => typeof s?.price === "number" && s.price > 0);
  const primarySize = sizeValues[0];
  const basePrice = primarySize?.price ?? product.price;
  const salePrice = primarySize?.salePrice;
  const hasSale = typeof salePrice === "number" && salePrice > 0 && salePrice < basePrice;
  const displayPrice = hasSale ? salePrice : basePrice;
  const fallbackSize = availableSizes[0] || DEFAULT_SIZE_KEY;
  const activeQuickSize = product.sizes?.[selectedSize]?.price ? selectedSize : fallbackSize;
  const activeQuickData = product.sizes?.[activeQuickSize];
  const activeQuickBasePrice = activeQuickData?.price ?? product.price;
  const activeQuickSalePrice = activeQuickData?.salePrice;
  const activeQuickFinalPrice =
    typeof activeQuickSalePrice === "number" &&
    activeQuickSalePrice > 0 &&
    activeQuickSalePrice < activeQuickBasePrice
      ? activeQuickSalePrice
      : activeQuickBasePrice;
  const quickAddTotal = activeQuickFinalPrice * quantity;
  const formatAmount = (amount: number) =>
    Number.isInteger(amount) ? String(amount) : amount.toFixed(2);

  useEffect(() => {
    if (!showQuickAdd) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [showQuickAdd]);

  const handleQuickAddToCart = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const fallbackSize = availableSizes[0] || DEFAULT_SIZE_KEY;
    const activeSize = product.sizes?.[selectedSize]?.price ? selectedSize : fallbackSize;
    const chosenSize = product.sizes?.[activeSize];
    const chosenBasePrice = chosenSize?.price ?? product.price;
    const chosenSalePrice = chosenSize?.salePrice;
    const finalPrice =
      typeof chosenSalePrice === "number" && chosenSalePrice > 0 && chosenSalePrice < chosenBasePrice
        ? chosenSalePrice
        : chosenBasePrice;

    const rawImage = typeof product.image === "string" ? product.image : "";
    const safeImage = rawImage && !rawImage.startsWith("data:") && rawImage.length < 2000 ? rawImage : "";

    const cartItem = {
      id: product.id,
      name: product.name,
      image: safeImage,
      size: activeSize,
      quantity,
      price: finalPrice,
    };

    trackItems("add_to_cart", [
      { item_id: product.id, item_name: product.nameEn || product.name, item_variant: activeSize, item_category: product.category, price: finalPrice, quantity },
    ]);

    const existingCart = localStorage.getItem("manajel-cart");
    const cart = existingCart ? JSON.parse(existingCart) : [];

    const existingItemIndex = cart.findIndex(
      (item: { id?: string; size?: string }) => item.id === product.id && item.size === activeSize
    );

    if (existingItemIndex > -1) {
      cart[existingItemIndex].quantity += quantity;
    } else {
      cart.push(cartItem);
    }

    try {
      localStorage.setItem("manajel-cart", JSON.stringify(cart));
    } catch (error) {
      const isQuotaError = error instanceof DOMException && error.name === "QuotaExceededError";
      if (isQuotaError) {
        const trimmedCart = cart.map((item: { id: string; name: string; size: string; quantity: number; price: number }) => ({
          ...item,
          image: "",
        }));
        localStorage.setItem("manajel-cart", JSON.stringify(trimmedCart));
      }
    }

    window.dispatchEvent(new Event("manajel-cart-updated"));
    setQuickAddMessage(language === "ar" ? "تمت الإضافة للسلة" : "Added to cart");
    setTimeout(() => {
      setShowQuickAdd(false);
      setQuantity(1);
      setQuickAddMessage(null);
    }, 900);
  };

  // decide class: if already animated previously, make visible without animation
  const animationClass = hasAnimated
    ? "scroll-animate already-animated h-full"
    : `scroll-animate h-full ${isVisible ? "visible" : ""}`;

  // when becomes visible and not previously animated, mark as played and persist after animation
  useEffect(() => {
    if (!isVisible || hasAnimated || playedThisMount) return;
    setPlayedThisMount(true);
    try {
      const key = `manajel:product-animated-${product.id}`;
      const timer = setTimeout(() => {
        try {
          sessionStorage.setItem(key, "1");
        } catch {}
        setHasAnimated(true);
      }, 700); // slightly longer than CSS transition
      return () => clearTimeout(timer);
    } catch {
      // ignore
    }
  }, [isVisible, hasAnimated, playedThisMount, product.id]);

  return (
    <div ref={elementRef} className={animationClass}>
      <Link
        href={productPath(product)}
        className="block h-full"
        onClick={() => {
          try {
            sessionStorage.setItem('manajel:shop:scroll', String(window.scrollY || window.pageYOffset || 0));
            sessionStorage.setItem('lastProductId', String(product.id));
          } catch {
            // ignore
          }
        }}
      >
        <div
          // active: states matter more than hover here — on a phone there is no
          // hover at all, so tapping a card used to give no signal that the tap
          // registered while the product page loaded.
          className="product-card group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-black/10 bg-[#FFFFFF] shadow-md transition-all duration-150 hover:duration-300 hover:border-[#C9A66B]/70 hover:shadow-xl active:scale-[0.98] active:border-[#C9A66B] active:shadow-sm active:duration-75"
        >
        {/* Image Container */}
        <div
          className="w-full aspect-[8/10] bg-gradient-to-br relative overflow-hidden"
          style={{ backgroundColor: "#F3EEE3" }}
        >
          {product.inStock && hasSale && (
            <span className="absolute top-2 right-2 z-10 rounded-full bg-red-600 px-2 py-0.5 text-[10px] sm:text-xs font-bold text-white shadow-md select-none">
              -{Math.round((1 - displayPrice / basePrice) * 100)}%
            </span>
          )}
          {!product.inStock && (
            <span className="absolute top-2 left-2 z-10 rounded border border-red-400/45 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md select-none" style={{background:'#ef4444'}}>
              {t("product.outOfStock")}
            </span>
          )}
          {product.image ? (
            <Image
              // Cropped to the card's 8:10 box. Cloudinary sources go straight to
              // the Cloudinary CDN via a custom loader (responsive srcset, one
              // optimisation pass); other sources keep the Next optimizer with a
              // source-side 4:5 crop so the delivered pixels map 1:1 onto the box.
              src={
                typeof product.image !== "string"
                  ? ""
                  : isCloudinary(product.image)
                  ? product.image
                  : optimizeImage(product.image, 1200, "4:5")
              }
              loader={isCloudinary(product.image) ? cloudinaryCardLoader : undefined}
              alt={name}
              fill
              className="object-cover product-image"
              // Matches the real grid (2 / 3 / 4 / 5 cols); above xl the max-w-7xl
              // container fixes the card at ~230px, so vw units would over-request.
              sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 25vw, 240px"
              quality={80}
              priority={isFirstProduct}
              loading={isFirstProduct ? "eager" : "lazy"}
              fetchPriority={isFirstProduct ? "high" : "auto"}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <div className="text-center">
                <div className="text-3xl font-bold mb-2 text-[#C9A66B]">{name.split(" ")[0][0]}</div>
                <p className="text-xs font-semibold text-black/75">{name}</p>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-2.5 sm:p-4 flex flex-col flex-1">
          <h3 className="mb-1 line-clamp-1 text-[13px] md:text-sm lg:text-base text-[#121416] tajawal-regular">
            {name}
          </h3>
          {sizeValues.some((s) => s?.weight) && (
            <p className="mb-1 text-[9px] sm:text-[11px] text-black/55 tajawal-regular">
              {sizeValues
                .slice(0, 3)
                .map((s) => s?.weight)
                .filter(Boolean)
                .join(" • ")}
            </p>
          )}
          <p className="mb-0.5 sm:mb-1 line-clamp-2 text-[9px] sm:text-xs leading-4 sm:leading-5 text-black/72 tajawal-regular">
            {description.split(".")[0]}
          </p>

          {/* Price */}
            <div className="mb-2 flex justify-between items-center">
              {product.inStock ? (
                <div>
                  <div className="flex items-center gap-3">
                    {hasSale ? (
                      <p
                        className="text-xs sm:text-sm font-semibold line-through decoration-2"
                        style={{ color: "#ef4444", WebkitTextFillColor: "#ef4444" }}
                      >
                        {CURRENCY_SYMBOL}{basePrice}
                      </p>
                    ) : null}

                    <p className="text-sm sm:text-lg font-bold text-[#C9A66B]">
                      {CURRENCY_SYMBOL}{displayPrice}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

          <div className="mt-auto flex gap-1.5 sm:gap-2">
            <span className="flex-1 rounded-lg border border-[#C9A66B]/70 py-1.5 sm:py-2 text-center text-[10px] sm:text-sm font-semibold text-[#96691A] transition-colors duration-200 group-hover:bg-[#C9A66B]/10 tajawal-regular-all">
              {language === "ar" ? "عرض المنتج" : "View product"}
            </span>
            {product.inStock ? (
              <button
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setShowQuickAdd(true);
                }}
                type="button"
                // Its own press state: this button stops propagation, so the
                // card's active state never fires for it.
                className="flex-1 rounded-lg border border-[#C9A66B]/70 bg-[#C9A66B] py-1.5 sm:py-2 text-[10px] sm:text-sm font-semibold text-white transition-all duration-200 hover:bg-[#b17a23] active:bg-[#96691A] active:scale-95 active:duration-75 tajawal-regular-all"
              >
                {language === "ar" ? "إضافة سريعة" : "Quick add"}
              </button>
            ) : (
              <div className="flex-1 rounded-lg border border-black/15 bg-black/5 py-1.5 sm:py-2 text-center text-[10px] sm:text-sm font-semibold text-black/45 tajawal-regular-all">
                {t("product.outOfStock")}
              </div>
            )}
          </div>
        </div>

        {product.inStock && isMounted && showQuickAdd
          ? createPortal(
              <div
                className="fixed inset-0 z-[121] bg-[#0f1215]/96 backdrop-blur-sm"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setShowQuickAdd(false);
                }}
              >
                <div className="h-full w-full overflow-y-auto p-4 sm:p-6">
                  <div
                    className="mx-auto flex min-h-full w-full max-w-2xl items-center justify-center"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                    }}
                  >
                    <div className="w-full rounded-2xl border border-[#C9A66B]/45 bg-[#FFFFFF]/95 p-4 sm:p-6 shadow-2xl">
                      <div className="mb-4 flex items-center justify-between">
                        <p className="text-base font-bold text-[#C9A66B]">
                          {language === "ar" ? "إضافة سريعة" : "Quick Add"}
                        </p>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.preventDefault();
                            event.stopPropagation();
                            setShowQuickAdd(false);
                          }}
                          className="h-8 w-8 rounded-full border border-black/20 text-sm text-black/75 hover:bg-black/10"
                          aria-label={language === "ar" ? "إغلاق" : "Close"}
                        >
                          ✕
                        </button>
                      </div>

                      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
                        <select
                          value={selectedSize}
                          onChange={(event) => setSelectedSize(event.target.value as SizeKey)}
                          className="w-full rounded-md border border-black/20 bg-[#FFFFFF] px-3 py-2 text-sm text-[#121416]"
                        >
                          {(availableSizes.length ? availableSizes : [DEFAULT_SIZE_KEY]).map((size) => (
                            <option key={size} value={size}>
                              {product.sizes?.[size]?.weight || (language === "ar" ? "وزن غير محدد" : "Weight not set")}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center justify-center gap-2 rounded-md border border-black/20 bg-[#FFFFFF] px-3 py-2">
                          <button
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setQuantity((prev) => Math.max(1, prev - 1));
                            }}
                            className="h-10 w-10 sm:h-12 sm:w-12 text-lg sm:text-xl text-black/85 flex items-center justify-center rounded border border-black/20 bg-[#F3EEE3] hover:bg-black/6"
                            type="button"
                            aria-label="decrease quantity"
                          >
                            -
                          </button>
                          <span className="min-w-[40px] text-center text-lg sm:text-xl text-[#121416]">{quantity}</span>
                          <button
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setQuantity((prev) => Math.min(99, prev + 1));
                            }}
                            className="h-10 w-10 sm:h-12 sm:w-12 text-lg sm:text-xl text-black/85 flex items-center justify-center rounded border border-black/20 bg-[#F3EEE3] hover:bg-black/6"
                            type="button"
                            aria-label="increase quantity"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="mb-4 rounded-lg border border-[#C9A66B]/35 bg-[#F3EEE3] px-4 py-3 text-sm text-black/85">
                        <div className="flex items-center justify-between">
                          <span>{language === "ar" ? "سعر الوحدة" : "Unit price"}</span>
                          <span className="font-semibold text-[#C9A66B]">{CURRENCY_SYMBOL}{formatAmount(activeQuickFinalPrice)}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span>{language === "ar" ? "المجموع" : "Total"}</span>
                          <span className="text-lg font-extrabold text-[#C9A66B]">{CURRENCY_SYMBOL}{formatAmount(quickAddTotal)}</span>
                        </div>
                        <p className="mt-1 text-[11px] text-black/60">
                          {CURRENCY_SYMBOL}{formatAmount(activeQuickFinalPrice)} × {quantity}
                        </p>
                      </div>

                      <button
                        onClick={handleQuickAddToCart}
                        className="gold-button w-full rounded-md py-2.5 text-sm font-bold"
                        type="button"
                      >
                        {language === "ar"
                          ? `إضافة للسلة • ${CURRENCY_SYMBOL}${formatAmount(quickAddTotal)}`
                          : `Add to cart • ${CURRENCY_SYMBOL}${formatAmount(quickAddTotal)}`}
                      </button>

                      {quickAddMessage ? (
                        <p className="mt-2 text-center text-xs text-[#C9A66B]">{quickAddMessage}</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>,
              document.body
            )
          : null}
      </div>
    </Link>
    </div>
  );
}
