/**
 * GA4 e-commerce events for the store. `window.gtag` comes from
 * /public/analytics.js (loaded by the locale layout), which also handles
 * consent: before the visitor accepts, these events become cookieless pings.
 * Every call is a no-op when gtag isn't there (blocked, SSR, tests).
 */

export const CURRENCY = "ILS";

export interface AnalyticsItem {
  item_id: string;
  item_name: string;
  item_variant?: string;
  item_category?: string;
  price?: number;
  quantity?: number;
}

type GtagFn = (command: "event", name: string, params?: Record<string, unknown>) => void;

export function track(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: GtagFn }).gtag;
  if (typeof gtag !== "function") return;
  try {
    gtag("event", name, params);
  } catch {
    // Analytics must never break the store.
  }
}

/** Sum of price × quantity, rounded to agorot. */
export function itemsValue(items: AnalyticsItem[]): number {
  const total = items.reduce((sum, i) => sum + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
  return Math.round(total * 100) / 100;
}

// Products carry a category id; reports should show its English name. Fetched
// once per page load and shared by every event.
let categoryNames: Promise<Record<string, string>> | null = null;
function loadCategoryNames(): Promise<Record<string, string>> {
  if (!categoryNames) {
    categoryNames = fetch("/api/categories")
      .then((r) => (r.ok ? r.json() : []))
      .then((list: unknown) => {
        const map: Record<string, string> = {};
        if (Array.isArray(list)) {
          for (const c of list as Array<{ id?: string; name?: string }>) {
            if (c?.id && c?.name) map[c.id] = c.name;
          }
        }
        return map;
      })
      .catch(() => ({}));
  }
  return categoryNames;
}

/** view_item / add_to_cart / begin_checkout / purchase — GA4's recommended names.
 *  Pass English product names (nameEn) so one product isn't split into an
 *  Arabic and an English row in the reports. */
export function trackItems(
  name: "view_item" | "add_to_cart" | "view_cart" | "begin_checkout" | "purchase",
  items: AnalyticsItem[],
  extra: Record<string, unknown> = {}
): void {
  if (!items.length || typeof window === "undefined") return;
  const send = (list: AnalyticsItem[]) =>
    track(name, { currency: CURRENCY, value: itemsValue(list), items: list, ...extra });
  if (!items.some((i) => i.item_category)) {
    send(items);
    return;
  }
  void loadCategoryNames().then((map) =>
    send(items.map((i) => (i.item_category ? { ...i, item_category: map[i.item_category] || i.item_category } : i)))
  );
}
