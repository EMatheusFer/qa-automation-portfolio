import type { LocalizedText, Product } from "./catalog.js";

/**
 * Account carts, one per user per test-run namespace.
 *
 * Only `{ productId, quantity }` is stored. Name, slug, price and stock
 * are resolved against the catalog on every read, so the cart always
 * shows the current price (approved product rule) and an item whose
 * product sold out — or was removed — stays visible, marked
 * unavailable, instead of silently vanishing or being charged.
 *
 * Guest carts live in the browser (localStorage) and are merged into
 * the account cart at sign-in through `merge`: equal items sum, capped
 * at the available stock; out-of-stock items keep their quantity and
 * resolve as unavailable.
 */

export const MAX_CART_QUANTITY = 99;
export const MAX_CART_ITEMS = 50;

export interface CartItemInput {
  productId: string;
  quantity: number;
}

export type CartAvailability = "available" | "out-of-stock" | "insufficient-stock" | "not-found";

export interface ResolvedCartItem {
  productId: string;
  slug: string | null;
  name: LocalizedText | null;
  priceCents: number | null;
  currency: "USD";
  quantity: number;
  stock: number;
  availability: CartAvailability;
  /** quantity × current price; 0 unless the item is available. */
  lineTotalCents: number;
}

export interface ResolvedCart {
  items: ResolvedCartItem[];
  /** Sum of available lines only, at current prices. */
  subtotalCents: number;
  /** Units across all lines, available or not (header badge). */
  totalQuantity: number;
  unavailableCount: number;
}

function clampStoredQuantity(quantity: number): number {
  return Math.min(Math.max(Math.floor(quantity), 0), MAX_CART_QUANTITY);
}

/**
 * Pure merge rule (guest → account at sign-in): quantities for the same
 * product sum, capped at stock when stock lasts and at
 * MAX_CART_QUANTITY always. Out-of-stock or unknown products keep the
 * summed quantity so they can be shown as unavailable and removed by
 * the user, instead of disappearing without explanation.
 */
export function mergeCartItems(
  existing: CartItemInput[],
  incoming: CartItemInput[],
  stockByProductId: ReadonlyMap<string, number>,
): CartItemInput[] {
  const quantities = new Map<string, number>();
  for (const item of [...existing, ...incoming]) {
    const quantity = clampStoredQuantity(item.quantity);
    if (quantity <= 0) continue;
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + quantity);
  }
  return [...quantities.entries()]
    .slice(0, MAX_CART_ITEMS)
    .map(([productId, summed]) => {
      const stock = stockByProductId.get(productId);
      const capped = stock !== undefined && stock > 0 ? Math.min(summed, stock) : summed;
      return { productId, quantity: clampStoredQuantity(capped) };
    })
    .filter((item) => item.quantity > 0);
}

/** Resolves stored items against the current catalog (price/stock now). */
export function resolveCart(
  items: CartItemInput[],
  productsById: ReadonlyMap<string, Product>,
): ResolvedCart {
  const resolved = items.map((item): ResolvedCartItem => {
    const product = productsById.get(item.productId);
    if (!product) {
      return {
        productId: item.productId,
        slug: null,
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
  });
  return {
    items: resolved,
    subtotalCents: resolved.reduce((sum, item) => sum + item.lineTotalCents, 0),
    totalQuantity: resolved.reduce((sum, item) => sum + item.quantity, 0),
    unavailableCount: resolved.filter((item) => item.availability !== "available").length,
  };
}

export class CartStore {
  private readonly cartsByUserId = new Map<string, Map<string, number>>();

  itemsFor(userId: string): CartItemInput[] {
    const cart = this.cartsByUserId.get(userId);
    if (!cart) return [];
    return [...cart.entries()].map(([productId, quantity]) => ({ productId, quantity }));
  }

  quantityOf(userId: string, productId: string): number {
    return this.cartsByUserId.get(userId)?.get(productId) ?? 0;
  }

  /** Sets one line; quantity 0 removes it. */
  setItem(userId: string, productId: string, quantity: number): void {
    const cart = this.cartFor(userId);
    const clamped = clampStoredQuantity(quantity);
    if (clamped <= 0) cart.delete(productId);
    else if (cart.has(productId) || cart.size < MAX_CART_ITEMS) cart.set(productId, clamped);
    if (cart.size === 0) this.cartsByUserId.delete(userId);
  }

  /** Adds units to a line, capped at stock (when known) and the max. */
  addItem(userId: string, productId: string, quantity: number, stock: number): void {
    const current = this.cartsByUserId.get(userId)?.get(productId) ?? 0;
    const cap = stock > 0 ? Math.min(stock, MAX_CART_QUANTITY) : MAX_CART_QUANTITY;
    this.setItem(userId, productId, Math.min(current + quantity, cap));
  }

  removeItem(userId: string, productId: string): void {
    this.setItem(userId, productId, 0);
  }

  /**
   * Undo a removal: puts the line back exactly as it was, even when it
   * now resolves as unavailable (out of stock, above stock, or the
   * product is gone). Unlike `addItem` nothing is capped at stock —
   * capping would silently change the quantity the user removed.
   * Checkout still refuses unavailable lines, so restoring one can
   * never charge for it.
   */
  restoreItem(userId: string, productId: string, quantity: number): void {
    this.setItem(userId, productId, quantity);
  }

  merge(
    userId: string,
    incoming: CartItemInput[],
    stockByProductId: ReadonlyMap<string, number>,
  ): CartItemInput[] {
    const merged = mergeCartItems(this.itemsFor(userId), incoming, stockByProductId);
    this.cartsByUserId.set(userId, new Map(merged.map((item) => [item.productId, item.quantity])));
    if (merged.length === 0) this.cartsByUserId.delete(userId);
    return merged;
  }

  clearFor(userId: string): void {
    this.cartsByUserId.delete(userId);
  }

  /** Namespace reset / user purge: no cart outlives its owner. */
  purgeUser(userId: string): void {
    this.clearFor(userId);
  }

  clear(): void {
    this.cartsByUserId.clear();
  }

  private cartFor(userId: string): Map<string, number> {
    let cart = this.cartsByUserId.get(userId);
    if (!cart) {
      cart = new Map();
      this.cartsByUserId.set(userId, cart);
    }
    return cart;
  }
}

/** Isolated carts per test-run namespace, LRU-capped like the catalog. */
export class CartNamespaces {
  private readonly stores = new Map<string, CartStore>();

  constructor(private readonly maxNamespaces = 128) {}

  get(testRunId: string): CartStore {
    const existing = this.stores.get(testRunId);
    if (existing) {
      this.stores.delete(testRunId);
      this.stores.set(testRunId, existing);
      return existing;
    }
    const store = new CartStore();
    this.stores.set(testRunId, store);
    while (this.stores.size > this.maxNamespaces) {
      const oldest = this.stores.keys().next().value;
      if (oldest === undefined) break;
      this.stores.delete(oldest);
    }
    return store;
  }
}
