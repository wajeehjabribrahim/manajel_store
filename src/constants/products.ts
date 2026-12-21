import { ProductSizes } from "@/lib/productSizes";

// Product categories
export type Category =
  | "olive-oil"
  | "zatar"
  | "sage"
  | "freekeh"
  | "pressed-olives"
  | "duqqa"
  | "soap";

// Product type
export interface Product {
  id: string;
  // Readable URL segment; when absent, callers fall back to the id.
  slug?: string;
  name: string;
  nameEn?: string;
  category: Category;
  description: string;
  descriptionEn?: string;
  ingredients?: string;
  ingredientsEn?: string;
  // "About the producer/partner" — language-resolved for display, with the raw
  // English kept so the admin edit form can populate both language fields.
  ownerName?: string;
  ownerNameEn?: string;
  ownerDescription?: string;
  ownerDescriptionEn?: string;
  price: number;
  sizes: ProductSizes;
  image: string;
  images?: string[];
  featured: boolean;
  inStock: boolean;
  rating: number;
  reviews: number;
}

// Canonical in-store path for a product (WITHOUT a locale prefix): prefers the
// readable slug, falls back to the id so links keep working before a product is
// backfilled. Wrap in LocaleLink or localizedPath() to add the /ar|/en prefix.
export function productPath(product: { slug?: string | null; id: string }): string {
  return `/products/${product.slug || product.id}`;
}

// All products
export const PRODUCTS: Product[] = [
  // Static products removed by request. Use database-managed products instead.
];

export const CATEGORIES = [
  { id: "olive-oil", name: "Olive Oil", slug: "olive-oil" },
  { id: "zatar", name: "Traditional Za'atar", slug: "zatar" },
  { id: "sage", name: "Traditional Herbs (Sage)", slug: "sage" },
  { id: "freekeh", name: "Freekeh", slug: "freekeh" },
  { id: "pressed-olives", name: "Pickled Olives", slug: "pressed-olives" },
  { id: "duqqa", name: "Traditional Duqqa", slug: "duqqa" },
  { id: "soap", name: "Traditional Soap", slug: "soap" },
];
