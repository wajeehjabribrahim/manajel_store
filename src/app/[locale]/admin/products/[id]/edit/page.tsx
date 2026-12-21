"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLocaleRouter } from "@/hooks/useLocaleRouter";
import { CATEGORIES } from "@/constants/products";
import { COLORS } from "@/constants/store";
import { useLanguage } from "@/contexts/LanguageContext";
import { SIZE_KEYS, SizeKey, getFallbackSizeLabel } from "@/lib/productSizes";

interface Category {
  id: string;
  name: string;
  nameAr: string;
}

interface SizeState {
  enabled: boolean;
  label: string;
  labelEn: string;
  weight: string;
  price: string;
  salePrice: string;
}

const getCategoryTranslationKey = (categoryId: string): string => {
  const keyMap: { [key: string]: string } = {
    "olive-oil": "shop.categoryOliveOil",
    "zatar": "shop.categoryZatar",
    "sage": "shop.categorySage",
    "freekeh": "shop.categoryFreekeh",
    "pressed-olives": "shop.categoryPressedOlives",
    "duqqa": "shop.categoryDuqqa",
    "soap": "shop.categorySoap",
  };
  return keyMap[categoryId] || "shop.categoryOliveOil";
};

export default function AdminEditProductPage() {
  const { t, dir } = useLanguage();
  const router = useLocaleRouter();
  const { id } = useParams();
  const initialSizes = (): Record<SizeKey, SizeState> => ({
    small: { enabled: false, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
    medium: { enabled: true, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
    large: { enabled: false, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
  });
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [ingredientsEn, setIngredientsEn] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerNameEn, setOwnerNameEn] = useState("");
  const [ownerDescription, setOwnerDescription] = useState("");
  const [ownerDescriptionEn, setOwnerDescriptionEn] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [extraImageUrls, setExtraImageUrls] = useState<string[]>([]);
  const [extraImageUrlInput, setExtraImageUrlInput] = useState("");
  const [featured, setFeatured] = useState(false);
  const [inStock, setInStock] = useState(true);
  const [sizes, setSizes] = useState<Record<SizeKey, SizeState>>(initialSizes);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await fetch('/api/categories');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setCategories(data);
          } else {
            const fallbackCategories = CATEGORIES.map(c => ({ id: c.id, name: c.name, nameAr: c.name }));
            setCategories(fallbackCategories);
          }
        }
      } catch (error) {
        console.error('Error loading categories:', error);
        const fallbackCategories = CATEGORIES.map(c => ({ id: c.id, name: c.name, nameAr: c.name }));
        setCategories(fallbackCategories);
      }
    };

    const loadProduct = async () => {
      try {
        const res = await fetch(`/api/products/${id}`);
        if (res.ok) {
          const data = await res.json();
          const product = data?.product;
          if (product) {
            setName(product.name || "");
            setNameEn(product.nameEn || "");
            setSlug(product.slug || "");
            setDescription(product.description || "");
            setDescriptionEn(product.descriptionEn || "");
            setIngredients(product.ingredients || "");
            setIngredientsEn(product.ingredientsEn || "");
            setOwnerName(product.ownerName || "");
            setOwnerNameEn(product.ownerNameEn || "");
            setOwnerDescription(product.ownerDescription || "");
            setOwnerDescriptionEn(product.ownerDescriptionEn || "");
            setCategory(product.category || CATEGORIES[0]?.id);
            setPrice(String(product.price || ""));
            setExistingImage(product.image || null);
            setImageUrl(
              typeof product.image === "string" && /^https?:\/\//i.test(product.image)
                ? product.image
                : ""
            );
            setExistingImages(product.images || []);
            setFeatured(Boolean(product.featured));
            setInStock(Boolean(product.inStock));

            if (product.sizes && typeof product.sizes === "object") {
              const newSizes = initialSizes();
              SIZE_KEYS.forEach((key) => {
                if (product.sizes[key]) {
                  newSizes[key] = {
                    enabled: true,
                    label: product.sizes[key].label || "",
                    labelEn: product.sizes[key].labelEn || "",
                    weight: product.sizes[key].weight || "",
                    price: String(product.sizes[key].price || ""),
                    salePrice: String(product.sizes[key].salePrice || ""),
                  };
                }
              });
              setSizes(newSizes);
            }
          }
        }
      } catch {
        setError("فشل تحميل المنتج");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      loadCategories();
      loadProduct();
    }
  }, [id]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  useEffect(() => {
    if (imageFiles.length === 0) {
      setImagePreviews([]);
      return;
    }
    const urls = imageFiles.map((file) => URL.createObjectURL(file));
    setImagePreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imageFiles]);

  const buildSizesPayload = () => {
    const payload: Record<string, { label?: string; labelEn?: string; weight: string; price: number; salePrice?: number }> = {};
    SIZE_KEYS.forEach((key) => {
      const size = sizes[key];
      const numericPrice = Number(size.price);
      if (size.enabled && Number.isFinite(numericPrice) && numericPrice > 0) {
        const entry: { label?: string; labelEn?: string; weight: string; price: number; salePrice?: number } = {
          weight: size.weight.trim(),
          price: numericPrice,
        };
        const customLabel = size.label.trim();
        if (customLabel) {
          entry.label = customLabel;
        }
        const customLabelEn = size.labelEn.trim();
        if (customLabelEn) {
          entry.labelEn = customLabelEn;
        }
        const numericSalePrice = Number(size.salePrice);
        if (size.salePrice && Number.isFinite(numericSalePrice) && numericSalePrice > 0 && numericSalePrice < numericPrice) {
          entry.salePrice = numericSalePrice;
        }
        payload[key] = entry;
      }
    });
    return payload;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !description.trim() || !category) {
      setError("الرجاء تعبئة الاسم والوصف والتصنيف");
      return;
    }

    setSaving(true);
    try {
      let imageData = existingImage || "";
      let image = imageUrl.trim();
      let imagesData = [...existingImages];
      
      if (imageFile) {
        const uploadData = new FormData();
        uploadData.append("file", imageFile);
        const uploadRes = await fetch("/api/uploads/product-image", {
          method: "POST",
          body: uploadData,
        });

        if (!uploadRes.ok) {
          const uploadError = await uploadRes.json().catch(() => ({}));
          setError(uploadError?.error || "فشل رفع الصورة الرئيسية");
          setSaving(false);
          return;
        }

        const uploadJson = await uploadRes.json();
        imageData = typeof uploadJson?.imageData === "string" ? uploadJson.imageData : imageData;
        image = "";
      } else if (image) {
        imageData = "";
      }

      // Upload new gallery images in parallel; a failed upload aborts the save
      // instead of silently dropping the image.
      if (imageFiles.length > 0) {
        const uploads = await Promise.all(
          imageFiles.map(async (file) => {
            const uploadData = new FormData();
            uploadData.append("file", file);
            const uploadRes = await fetch("/api/uploads/product-image", {
              method: "POST",
              body: uploadData,
            });
            if (!uploadRes.ok) return null;
            const uploadJson = await uploadRes.json().catch(() => null);
            return typeof uploadJson?.imageData === "string" ? uploadJson.imageData : null;
          })
        );

        const failedCount = uploads.filter((u) => u === null).length;
        if (failedCount > 0) {
          setError(`فشل رفع ${failedCount} من الصور الإضافية — لم يتم حفظ التعديلات`);
          setSaving(false);
          return;
        }
        imagesData = [...imagesData, ...(uploads as string[])];
      }

      // Append any externally provided image URLs
      const extraUrls = extraImageUrls.map(u => u.trim()).filter(Boolean);
      if (extraUrls.length > 0) {
        imagesData = [...imagesData, ...extraUrls];
      }

      const sizesPayload = buildSizesPayload();
      const payload = {
        name: name.trim(),
        nameEn: nameEn.trim() || undefined,
        slug: slug.trim() || undefined,
        description: description.trim(),
        descriptionEn: descriptionEn.trim() || undefined,
        ingredients: ingredients.trim() || undefined,
        ingredientsEn: ingredientsEn.trim() || undefined,
        ownerName: ownerName.trim() || undefined,
        ownerNameEn: ownerNameEn.trim() || undefined,
        ownerDescription: ownerDescription.trim() || undefined,
        ownerDescriptionEn: ownerDescriptionEn.trim() || undefined,
        category,
        price: Number(price) || 0,
        image,
        imageData,
        images: imagesData.length > 0 ? JSON.stringify(imagesData) : undefined,
        sizes: Object.keys(sizesPayload).length ? sizesPayload : undefined,
        featured,
        inStock,
      };

      const res = await fetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || "حدث خطأ أثناء الحفظ");
        setSaving(false);
        return;
      }

      setSuccess("تم تعديل المنتج بنجاح");
      setTimeout(() => {
        router.push("/shop");
      }, 1500);
    } catch {
      setError("حدث خطأ أثناء الحفظ");
    } finally {
      setSaving(false);
    }
  };

  const updateSize = (key: SizeKey, patch: Partial<SizeState>) => {
    setSizes((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const moveItem = <T,>(arr: T[], from: number, to: number): T[] => {
    if (from < 0 || to < 0 || from >= arr.length || to >= arr.length || from === to) {
      return arr;
    }
    const next = [...arr];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12" style={{ direction: dir }}>
        <p style={{ color: COLORS.primary }} className="text-lg font-semibold">
          جاري التحميل...
        </p>
      </div>
    );
  }

  return (
    <div style={{ direction: dir }} className="text-gray-900">
      <h1 style={{ color: COLORS.primary }} className="text-3xl font-bold mb-6">
        تعديل المنتج
      </h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-6 text-gray-900">
        {error && (
          <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg">{error}</div>
        )}
        {success && (
          <div className="bg-green-50 text-green-700 px-4 py-3 rounded-lg">{success}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold mb-2">اسم المنتج (عربي)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="مثال: زيت زيتون بكر"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2">اسم المنتج (English)</label>
            <input
              type="text"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="e.g: Extra Virgin Olive Oil"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">
            رابط المنتج (slug)
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            dir="ltr"
            className="w-full border rounded-lg px-3 py-2 font-mono text-sm"
            placeholder="zait-zaytoon-falastini"
          />
          <p className="mt-1 text-xs text-gray-500">
            الرابط: /products/<span className="font-mono">{slug.trim() || "..."}</span>
            {" — "}تغييره ينشئ رابطاً جديداً؛ الرابط القديم يبقى شغّالاً.
          </p>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">التصنيف</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nameAr || cat.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">وصف المنتج (عربي)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full border rounded-lg px-3 py-2"
            placeholder="اكتب وصفاً مختصراً للمنتج بالعربي"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">وصف المنتج (English)</label>
          <textarea
            value={descriptionEn}
            onChange={(e) => setDescriptionEn(e.target.value)}
            rows={4}
            className="w-full border rounded-lg px-3 py-2"
            placeholder="Write a brief description in English"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">المكونات (اختياري)</label>
          <textarea
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            rows={3}
            className="w-full border rounded-lg px-3 py-2"
            placeholder="مثال: زيت زيتون بكر 100%"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Ingredients (Optional)</label>
          <textarea
            value={ingredientsEn}
            onChange={(e) => setIngredientsEn(e.target.value)}
            rows={3}
            className="w-full border rounded-lg px-3 py-2"
            placeholder="e.g: 100% Extra Virgin Olive Oil"
          />
        </div>

        <div className="rounded-xl border border-[#C9A66B]/40 bg-[#FBF8F2] p-4 space-y-4">
          <p className="text-sm font-bold text-[#C9A66B]">عن صاحب المنتج (اختياري — يظهر في صفحة المنتج)</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold mb-2">اسم صاحب المنتج</label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full border rounded-lg px-3 py-2"
                placeholder="مثال: مطعم البيت الدمشقي / معصرة أبو أحمد"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2">Owner name (English)</label>
              <input
                type="text"
                value={ownerNameEn}
                onChange={(e) => setOwnerNameEn(e.target.value)}
                className="w-full border rounded-lg px-3 py-2"
                placeholder="e.g: Abu Ahmad Press"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2">نبذة عن صاحب المنتج</label>
            <textarea
              value={ownerDescription}
              onChange={(e) => setOwnerDescription(e.target.value)}
              rows={3}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="نبذة قصيرة عن صاحب المنتج أو الشريك"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2">Owner description (English)</label>
            <textarea
              value={ownerDescriptionEn}
              onChange={(e) => setOwnerDescriptionEn(e.target.value)}
              rows={3}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="A short note about the producer or partner"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold mb-2">السعر الأساسي</label>
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="0.00"
              min="0"
              step="0.01"
            />
            <p className="text-xs text-gray-500 mt-1">يُستخدم عند عدم وجود أحجام</p>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2">صورة المنتج</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setImageFile(e.target.files?.[0] || null)}
              className="w-full border rounded-lg px-3 py-2"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">رابط الصورة الرئيسية (اختياري)</label>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="w-full border rounded-lg px-3 py-2"
            placeholder="https://example.com/product-image.jpg"
          />
          <p className="text-xs text-gray-500 mt-1">إذا اخترت ملف صورة، ستكون له الأولوية على الرابط.</p>
        </div>

        {(imagePreview || imageUrl || existingImage) && (
          <div>
            <label className="block text-sm font-semibold mb-2">معاينة الصورة الرئيسية</label>
            <div className="w-40 h-40 rounded-lg overflow-hidden border">
              <img
                src={imagePreview || imageUrl || existingImage || ""}
                alt="Preview"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        )}

        {/* Multiple Images Upload */}
        <div>
          <label className="block text-sm font-semibold mb-2">صور إضافية (اختياري)</label>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length > 5) {
                setError("الحد الأقصى 5 صور إضافية");
                return;
              }
              setImageFiles(files);
            }}
            className="w-full border rounded-lg px-3 py-2"
          />
          <p className="text-xs text-gray-500 mt-1">الحد الأقصى 5 صور ({imageFiles.length}/5)</p>
          <div className="mt-3">
            <label className="block text-sm font-semibold mb-2">أو أضف روابط صور إضافية (اختياري)</label>
            <div className="flex gap-2">
              <input
                type="url"
                value={extraImageUrlInput}
                onChange={(e) => setExtraImageUrlInput(e.target.value)}
                className="flex-1 border rounded-lg px-3 py-2"
                placeholder="https://example.com/image.webp"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => {
                  const v = (extraImageUrlInput || "").trim();
                  if (!v) return;
                  setExtraImageUrls((prev) => [...prev, v]);
                  setExtraImageUrlInput("");
                }}
                className="px-3 py-2 rounded-lg bg-gray-200"
              >أضف</button>
            </div>

            {extraImageUrls.length > 0 && (
              <div className="mt-3 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {extraImageUrls.map((url, idx) => (
                  <div key={idx} className="relative">
                    <img src={url} alt={`URL ${idx + 1}`} className="w-full h-32 object-cover rounded-lg border" />
                    <div className="absolute left-1 top-1 flex gap-1">
                      <button
                        type="button"
                        onClick={() => setExtraImageUrls((prev) => moveItem(prev, idx, idx - 1))}
                        disabled={idx === 0}
                        className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                        title="تحريك لأعلى"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => setExtraImageUrls((prev) => moveItem(prev, idx, idx + 1))}
                        disabled={idx === extraImageUrls.length - 1}
                        className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                        title="تحريك لأسفل"
                      >
                        ↓
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExtraImageUrls(extraImageUrls.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                    >✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Existing Images */}
        {existingImages.length > 0 && (
          <div>
            <label className="block text-sm font-semibold mb-2">الصور الموجودة ({existingImages.length})</label>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {existingImages.map((image, idx) => (
                <div key={idx} className="relative">
                  <img
                    src={image}
                    alt={`Existing ${idx + 1}`}
                    className="w-full h-32 object-cover rounded-lg border"
                  />
                  <div className="absolute left-1 top-1 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setExistingImages((prev) => moveItem(prev, idx, idx - 1))}
                      disabled={idx === 0}
                      className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                      title="تحريك لأعلى"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => setExistingImages((prev) => moveItem(prev, idx, idx + 1))}
                      disabled={idx === existingImages.length - 1}
                      className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                      title="تحريك لأسفل"
                    >
                      ↓
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm("هل أنت متأكد من حذف هذه الصورة؟")) {
                        setExistingImages(existingImages.filter((_, i) => i !== idx));
                      }
                    }}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Multiple Images Preview */}
        {imagePreviews.length > 0 && (
          <div>
            <label className="block text-sm font-semibold mb-2">معاينة الصور الإضافية الجديدة ({imagePreviews.length})</label>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {imagePreviews.map((preview, idx) => (
                <div key={idx} className="relative">
                  <img
                    src={preview}
                    alt={`New Preview ${idx + 1}`}
                    className="w-full h-32 object-cover rounded-lg border"
                  />
                  <div className="absolute left-1 top-1 flex gap-1">
                    <button
                      type="button"
                      onClick={() => setImageFiles((prev) => moveItem(prev, idx, idx - 1))}
                      disabled={idx === 0}
                      className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                      title="تحريك لأعلى"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageFiles((prev) => moveItem(prev, idx, idx + 1))}
                      disabled={idx === imagePreviews.length - 1}
                      className="bg-black/70 text-white rounded w-6 h-6 flex items-center justify-center text-[11px] disabled:opacity-40"
                      title="تحريك لأسفل"
                    >
                      ↓
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImageFiles(imageFiles.filter((_, i) => i !== idx));
                    }}
                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 style={{ color: COLORS.primary }} className="font-bold text-lg mb-3">
            الأحجام (اختياري)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SIZE_KEYS.map((key) => (
              <div key={key} className="border rounded-lg p-4">
                <label className="flex items-center gap-2 mb-3">
                  <input
                    type="checkbox"
                    checked={sizes[key].enabled}
                    onChange={(e) => updateSize(key, { enabled: e.target.checked })}
                  />
                  <span className="font-semibold">
                    {getFallbackSizeLabel(key, t)}
                  </span>
                </label>
                <input
                  type="text"
                  value={sizes[key].label}
                  onChange={(e) => updateSize(key, { label: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 mb-2"
                  placeholder={`اسم الحجم بالعربي (${getFallbackSizeLabel(key, t)})`}
                  disabled={!sizes[key].enabled}
                />
                <input
                  type="text"
                  value={sizes[key].labelEn}
                  onChange={(e) => updateSize(key, { labelEn: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 mb-2"
                  placeholder={`Size name in English (${key})`}
                  disabled={!sizes[key].enabled}
                />
                <input
                  type="text"
                  value={sizes[key].weight}
                  onChange={(e) => updateSize(key, { weight: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 mb-2"
                  placeholder="الوزن (مثال 250g)"
                  disabled={!sizes[key].enabled}
                />
                <input
                  type="number"
                  value={sizes[key].price}
                  onChange={(e) => updateSize(key, { price: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 mb-2"
                  placeholder="السعر"
                  min="0"
                  step="0.01"
                  disabled={!sizes[key].enabled}
                />
                <input
                  type="number"
                  value={sizes[key].salePrice}
                  onChange={(e) => updateSize(key, { salePrice: e.target.value })}
                  className="w-full border border-red-300 rounded-lg px-3 py-2"
                  placeholder="سعر العرض (اختياري)"
                  min="0"
                  step="0.01"
                  disabled={!sizes[key].enabled}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
            />
            <span>منتج مميز</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(e) => setInStock(e.target.checked)}
            />
            <span>متوفر حالياً</span>
          </label>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-lg text-white font-semibold disabled:opacity-50"
            style={{ backgroundColor: COLORS.primary }}
          >
            {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-3 rounded-lg font-semibold border-2"
            style={{ borderColor: COLORS.primary, color: COLORS.primary }}
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>
  );
}
