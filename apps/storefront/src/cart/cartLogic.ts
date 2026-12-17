import type { CatalogProduct, LocalizedText } from "../catalog/catalogApi";

/**
 * Pure cart rules shared by the guest cart (browser) and the account
 * cart (API): stored shape, availability and totals. The API applies
 * the same rules server-side (apps/api/src/cart.ts); keeping the guest
 * side identical means merging at sign-in never surprises the user.
 */

export const MAX_CART_QUANTITY = 99;
export const GUEST_CART_STORAGE_KEY = "qa-store-cart-v1";

export interface GuestCartItem {
  productId: string;
  slug: string;
  quantity: number;
}

export type CartAvailability = "available" | "out-of-stock" | "insufficient-stock" | "not-found";

export interface CartLine {
  productId: string;
  slug: string | null;
  name: LocalizedText | null;
  priceCents: number | null;
  currency: string;
  quantity: number;
  stock: number;
  availability: CartAvailability;
  lineTotalCents: number;
}

export interface CartTotals {
  subtotalCents: number;
  totalQuantity: number;
  /** Units on available lines (what the subtotal charges for). */
  availableQuantity: number;
  /** Units on unavailable lines (visible, never charged). */
  unavailableQuantity: number;
  /** Unavailable lines (for the warning count). */
  unavailableCount: number;
}

/**
 * Totals for the summary and the header badge. `totalQuantity` counts
 * every unit in the cart — available or not — so the header count and
 * the summary "N items" always agree; only the subtotal excludes
 * unavailable lines (their `lineTotalCents` is 0).
 */
export function cartTotals(lines: CartLine[]): CartTotals {
  const available = lines.filter((line) => line.availability === "available");
  const unavailable = lines.filter((line) => line.availability !== "available");
  return {
    subtotalCents: lines.reduce((sum, line) => sum + line.lineTotalCents, 0),
    totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    availableQuantity: available.reduce((sum, line) => sum + line.quantity, 0),
    unavailableQuantity: unavailable.reduce((sum, line) => sum + line.quantity, 0),
    unavailableCount: unavailable.length,
  };
}

/** Checkout stays blocked while any line is unavailable. */
export function isCheckoutBlocked(lines: CartLine[]): boolean {
  return lines.some((line) => line.availability !== "available");
}

/** Resolves one stored item against a product snapshot (current price). */
export function resolveLine(
  item: { productId: string; slug?: string; quantity: number },
  product: CatalogProduct | undefined,
): CartLine {
  if (!product) {
    return {
      productId: item.productId,
      slug: item.slug ?? null,
      name: null,
      priceCents: null,
      currency: "USD",
      quantity: item.quantity,
      stock: 0,
      availability: "not-found",
      lineTotalCents: 0,
    };
  }
  const availability: CartAvailability =
    product.stock <= 0
      ? "out-of-stock"
      : item.quantity > product.stock
        ? "insufficient-stock"
        : "available";
  return {
    productId: item.productId,
    slug: product.slug,
    name: product.name,
    priceCents: product.priceCents,
    currency: product.currency,
    quantity: item.quantity,
    stock: product.stock,
    availability,
    lineTotalCents: availability === "available" ? product.priceCents * item.quantity : 0,
  };
}

/** Adds units to a guest cart, capped at stock (when known) and the max. */
export function addGuestItem(
  items: GuestCartItem[],
  product: { id: string; slug: string; stock: number },
  quantity: number,
): GuestCartItem[] {
  const cap = product.stock > 0 ? Math.min(product.stock, MAX_CART_QUANTITY) : MAX_CART_QUANTITY;
  const existing = items.find((item) => item.productId === product.id);
  const nextQuantity = Math.min((existing?.quantity ?? 0) + quantity, cap);
  if (nextQuantity <= 0) return items;
  if (existing) {
    return items.map((item) =>
      item.productId === product.id ? { ...item, quantity: nextQuantity } : item,
    );
  }
  return [...items, { productId: product.id, slug: product.slug, quantity: nextQuantity }];
}

export function setGuestQuantity(
  items: GuestCartItem[],
  productId: string,
  quantity: number,
  stock: number,
): GuestCartItem[] {
  if (quantity <= 0) return items.filter((item) => item.productId !== productId);
  const cap = stock > 0 ? Math.min(stock, MAX_CART_QUANTITY) : MAX_CART_QUANTITY;
  const clamped = Math.min(Math.floor(quantity), cap);
  return items.map((item) =>
    item.productId === productId ? { ...item, quantity: clamped } : item,
  );
}

/**
 * Parses the persisted guest cart defensively: storage is user-editable,
 * so anything malformed (wrong shape, duplicates, absurd quantities) is
 * dropped or clamped instead of breaking the store.
 */
export function parseGuestCart(raw: string | null): GuestCartItem[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const byId = new Map<string, GuestCartItem>();
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) continue;
    const { productId, slug, quantity } = entry as Record<string, unknown>;
    if (typeof productId !== "string" || !productId) continue;
    if (typeof slug !== "string" || !slug) continue;
    if (typeof quantity !== "number" || !Number.isFinite(quantity)) continue;
    const clamped = Math.min(Math.max(Math.floor(quantity), 0), MAX_CART_QUANTITY);
    if (clamped <= 0) continue;
    const existing = byId.get(productId);
    byId.set(productId, {
      productId,
      slug,
      quantity: Math.min((existing?.quantity ?? 0) + clamped, MAX_CART_QUANTITY),
    });
  }
  return [...byId.values()].slice(0, 50);
}

export function serializeGuestCart(items: GuestCartItem[]): string {
  return JSON.stringify(items);
}
