"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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

export default function AdminAddProductPage() {
  const { t, dir } = useLanguage();
  const router = useLocaleRouter();
  const initialSizes = (): Record<SizeKey, SizeState> => ({
    small: { enabled: false, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
    medium: { enabled: true, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
    large: { enabled: false, label: "", labelEn: "", weight: "", price: "", salePrice: "" },
  });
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
  const [customCategory, setCustomCategory] = useState("");
  const [showCustomCategory, setShowCustomCategory] = useState(false);
  const [price, setPrice] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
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
            if (!category && data[0]?.id) {
              setCategory(data[0].id);
            }
          } else {
            // Fallback to CATEGORIES constant if no categories in DB
            const fallbackCategories = CATEGORIES.map(c => ({ id: c.id, name: c.name, nameAr: c.name }));
            setCategories(fallbackCategories);
            if (!category && fallbackCategories[0]?.id) {
              setCategory(fallbackCategories[0].id);
            }
          }
        }
      } catch (error) {
        console.error('Error loading categories:', error);
        // Fallback to CATEGORIES constant
        const fallbackCategories = CATEGORIES.map(c => ({ id: c.id, name: c.name, nameAr: c.name }));
        setCategories(fallbackCategories);
        if (!category && fallbackCategories[0]?.id) {
          setCategory(fallbackCategories[0].id);
        }
      }
    };
    loadCategories();
  }, []);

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

    const finalCategory = showCustomCategory ? customCategory.trim() : category;

    if (!name.trim() || !description.trim() || !finalCategory) {
      setError("الرجاء تعبئة الاسم والوصف والتصنيف");
      return;
    }

    setSaving(true);
    try {
      let imageData = "";
      let imagesData: string[] = [];

      // Upload single image (main image)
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
        imageData = typeof uploadJson?.imageData === "string" ? uploadJson.imageData : "";
      }

      // Upload gallery images in parallel; a failed upload aborts the save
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
          setError(`فشل رفع ${failedCount} من الصور الإضافية — لم يتم حفظ المنتج`);
          setSaving(false);
          return;
        }
        imagesData = uploads as string[];
      }

      // Include any external image URLs provided by the admin
      const extraUrls = imageUrls.map(u => u.trim()).filter(Boolean);
      const combinedImages = [...imagesData, ...extraUrls];

      const sizesPayload = buildSizesPayload();
      const cleanImageUrl = imageUrl.trim();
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
        category: finalCategory,
        price: Number(price) || 0,
        // Keep the URL even when a file was uploaded — the display layer
        // prefers imageData, but the URL used to be dropped silently here.
        image: cleanImageUrl || undefined,
        imageData: imageData || undefined,
        images: combinedImages.length > 0 ? JSON.stringify(combinedImages) : undefined,
        sizes: Object.keys(sizesPayload).length ? sizesPayload : undefined,
        featured,
        inStock,
      };

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || "حدث خطأ أثناء الحفظ");
        setSaving(false);
        return;
      }

      setSuccess("تم حفظ المنتج بنجاح");
      setName("");
      setNameEn("");
      setSlug("");
      setDescription("");
      setDescriptionEn("");
      setIngredients("");
      setIngredientsEn("");
      setCategory(CATEGORIES[0]?.id || "olive-oil");
      setCustomCategory("");
      setShowCustomCategory(false);
      setPrice("");
      setImageFile(null);
      setImageUrl("");
      setImagePreview(null);
      setImageFiles([]);
      setImagePreviews([]);
      setImageUrls([]);
      setFeatured(false);
      setInStock(true);
      setSizes(initialSizes());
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

  return (
    <div style={{ direction: dir }}>
      <div className="flex items-center justify-between mb-6">
        <h1 style={{ color: COLORS.primary }} className="text-3xl font-bold">
          {t("admin.addProduct") === "admin.addProduct" ? "إضافة منتج" : t("admin.addProduct")}
        </h1>
        <button
          type="button"
          onClick={() => router.push("/admin/products/manage")}
          className="px-4 py-2 rounded-lg text-white font-medium transition-colors"
          style={{ backgroundColor: COLORS.secondary }}
        >
          📋 إدارة ترتيب المنتجات
        </button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-6 text-gray-900">
        {error && (
          <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg">{error}</div>
        )}
        {success && (
          <div className="bg-green-50 text-green-700 px-4 py-3 rounded-lg">{success}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">اسم المنتج (عربي)</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border rounded-lg px-3 py-2"
              placeholder="مثال: زيت زيتون بكر"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-2 text-gray-800">اسم المنتج (English)</label>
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
          <label className="block text-sm font-semibold mb-2 text-gray-800">
            رابط المنتج (slug) — اختياري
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
            اتركه فارغاً ليتولّد تلقائياً من الاسم. يظهر في الرابط: /products/<span className="font-mono">{slug.trim() || "..."}</span>
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold mb-2">التصنيف</label>
            <div className="space-y-3">
              <select
                value={showCustomCategory ? "custom" : category}
                onChange={(e) => {
                  if (e.target.value === "custom") {
                    setShowCustomCategory(true);
                  } else {
                    setShowCustomCategory(false);
                    setCategory(e.target.value);
                  }
                }}
                className="w-full border rounded-lg px-3 py-2"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nameAr || cat.name}
                  </option>
                ))}
                <option value="custom">➕ إضافة تصنيف جديد</option>
              </select>
              
              {showCustomCategory && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2"
                    placeholder="اكتب اسم التصنيف الجديد..."
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomCategory(false);
                      setCustomCategory("");
                    }}
                    className="text-sm text-gray-500 hover:text-gray-700"
                  >
                    ✕ إلغاء
                  </button>
                </div>
              )}
            </div>
          </div>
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
            <p className="text-xs text-gray-500 mt-1">أو أدخل رابط صورة مباشر (اختياري)</p>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 mt-2"
              placeholder="https://example.com/product.webp"
              dir="ltr"
            />
          </div>
        </div>

        {/* Main Image Preview */}
        {imagePreview && (
          <div>
            <label className="block text-sm font-semibold mb-2">معاينة الصورة الرئيسية</label>
            <img
              src={imagePreview}
              alt="Main Preview"
              className="max-w-xs h-auto rounded-lg border"
            />
          </div>
        )}

        {/* Multiple Images Upload */}
        <div>
          <label className="block text-sm font-semibold mb-2">صور إضافية (اختياري)</label>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
            className="w-full border rounded-lg px-3 py-2"
          />
          <p className="text-xs text-gray-500 mt-1">يمكنك رفع عدة صور لعرضها في معرض المنتج</p>
          <div className="mt-3">
            <label className="block text-sm font-semibold mb-2">أو أضف روابط صور إضافية (اختياري)</label>
            <div className="flex gap-2">
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                className="flex-1 border rounded-lg px-3 py-2"
                placeholder="https://example.com/image.webp"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => {
                  const v = (imageUrlInput || "").trim();
                  if (!v) return;
                  setImageUrls((prev) => [...prev, v]);
                  setImageUrlInput("");
                }}
                className="px-3 py-2 rounded-lg bg-gray-200"
              >أضف</button>
            </div>

            {imageUrls.length > 0 && (
              <div className="mt-3 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {imageUrls.map((url, idx) => (
                  <div key={idx} className="relative">
                    <img src={url} alt={`URL ${idx + 1}`} className="w-full h-32 object-cover rounded-lg border" />
                    <button
                      type="button"
                      onClick={() => setImageUrls(imageUrls.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-red-600"
                    >✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Multiple Images Preview */}
        {imagePreviews.length > 0 && (
          <div>
            <label className="block text-sm font-semibold mb-2">معاينة الصور الإضافية ({imagePreviews.length})</label>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {imagePreviews.map((preview, idx) => (
                <div key={idx} className="relative">
                  <img
                    src={preview}
                    alt={`Preview ${idx + 1}`}
                    className="w-full h-32 object-cover rounded-lg border"
                  />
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

        {imagePreview && (
          <div className="w-40 h-40 rounded-lg overflow-hidden border">
            <img src={imagePreview} alt="preview" className="w-full h-full object-cover" />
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

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-lg text-white font-semibold disabled:opacity-50"
          style={{ backgroundColor: COLORS.primary }}
        >
          {saving ? "جاري الحفظ..." : "حفظ المنتج"}
        </button>
      </form>
    </div>
  );
}
