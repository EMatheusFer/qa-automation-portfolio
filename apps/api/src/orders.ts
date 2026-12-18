import { randomUUID } from "node:crypto";
import type { LocalizedText } from "./catalog.js";

/**
 * Orders, one store per test-run namespace.
 *
 * An order snapshots everything it charged (product name, unit price,
 * quantities, totals, address, card last-4) at purchase time: later
 * catalog or price changes never rewrite history. Payment is simulated
 * — no gateway, no cost, and the full card number never reaches the
 * API (the storefront validates it locally and sends only last-4 and
 * expiry), so there is no PAN to store or leak.
 *
 * Shipping rule (documented market-style decision): free at or above
 * US$ 75.00 of available subtotal, otherwise a flat US$ 7.99.
 */

export const FREE_SHIPPING_THRESHOLD_CENTS = 7_500;
export const FLAT_SHIPPING_CENTS = 799;

export interface OrderTotals {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
}

export function computeOrderTotals(subtotalCents: number): OrderTotals {
  const shippingCents = subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents };
}

export interface OrderItem {
  productId: string;
  slug: string;
  name: LocalizedText;
  priceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface ShippingAddress {
  fullName: string;
  email: string;
  addressLine: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface OrderPayment {
  method: "card";
  last4: string;
  expiryMonth: number;
  expiryYear: number;
}

export interface Order {
  id: string;
  /**
   * Human-friendly sequential number shown to customers ("#1001").
   * Assigned per namespace store, starting at FIRST_ORDER_NUMBER and
   * never reused within the store's lifetime; the internal `id`
   * stays the API/test identifier and is never shown in the UI.
   */
  orderNumber: number;
  userId: string;
  status: "confirmed";
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  currency: "USD";
  shippingAddress: ShippingAddress;
  payment: OrderPayment;
  createdAt: string;
}

/** Public shape: everything except the owning user id. */
export type PublicOrder = Omit<Order, "userId">;

export function toPublicOrder(order: Order): PublicOrder {
  return structuredClone({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    items: order.items,
    subtotalCents: order.subtotalCents,
    shippingCents: order.shippingCents,
    totalCents: order.totalCents,
    currency: order.currency,
    shippingAddress: order.shippingAddress,
    payment: order.payment,
    createdAt: order.createdAt,
  });
}

/** First customer-facing order number in a fresh namespace. */
export const FIRST_ORDER_NUMBER = 1001;

export class OrderStore {
  private readonly ordersById = new Map<string, Order>();
  private nextOrderNumber = FIRST_ORDER_NUMBER;
  /** `${userId}:${idempotencyKey}` → order id, for safe checkout retries. */
  private readonly orderIdByIdempotencyKey = new Map<string, string>();

  findByIdempotencyKey(userId: string, key: string): Order | undefined {
    const id = this.orderIdByIdempotencyKey.get(`${userId}:${key}`);
    const order = id ? this.ordersById.get(id) : undefined;
    return order ? structuredClone(order) : undefined;
  }

  create(input: {
    userId: string;
    items: OrderItem[];
    totals: OrderTotals;
    shippingAddress: ShippingAddress;
    payment: OrderPayment;
    now: number;
    idempotencyKey?: string;
  }): Order {
    const order: Order = {
      id: `ord_${randomUUID()}`,
      orderNumber: this.nextOrderNumber++,
      userId: input.userId,
      status: "confirmed",
      items: structuredClone(input.items),
      subtotalCents: input.totals.subtotalCents,
      shippingCents: input.totals.shippingCents,
      totalCents: input.totals.totalCents,
      currency: "USD",
      shippingAddress: { ...input.shippingAddress },
      payment: { ...input.payment },
      createdAt: new Date(input.now).toISOString(),
    };
    this.ordersById.set(order.id, order);
    if (input.idempotencyKey) {
      this.orderIdByIdempotencyKey.set(`${input.userId}:${input.idempotencyKey}`, order.id);
    }
    return structuredClone(order);
  }

  listFor(userId: string): Order[] {
    return (
      [...this.ordersById.values()]
        .filter((order) => order.userId === userId)
        // Newest first; orders created in the same millisecond tie on
        // createdAt, so break the tie by orderNumber (later order first)
        // instead of leaking Map insertion order.
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.orderNumber - a.orderNumber)
        .map((order) => structuredClone(order))
    );
  }

  /** Own orders only: another user's order is indistinguishable from absent. */
  getFor(userId: string, orderId: string): Order | undefined {
    const order = this.ordersById.get(orderId);
    return order && order.userId === userId ? structuredClone(order) : undefined;
  }

  /** Purge by ID (test API): removes exactly that order, idempotent. */
  purgeById(orderId: string): boolean {
    const existed = this.ordersById.delete(orderId);
    for (const [key, id] of this.orderIdByIdempotencyKey) {
      if (id === orderId) this.orderIdByIdempotencyKey.delete(key);
    }
    return existed;
  }

  purgeUser(userId: string): void {
    for (const order of [...this.ordersById.values()]) {
      if (order.userId === userId) this.purgeById(order.id);
    }
  }

  clear(): void {
    this.ordersById.clear();
    this.orderIdByIdempotencyKey.clear();
    // A cleared (reset/seeded) namespace starts numbering over, so
    // test scenarios see deterministic order numbers.
    this.nextOrderNumber = FIRST_ORDER_NUMBER;
  }
}

/** Isolated orders per test-run namespace, LRU-capped like the catalog. */
export class OrderNamespaces {
  private readonly stores = new Map<string, OrderStore>();

  constructor(private readonly maxNamespaces = 128) {}

  get(testRunId: string): OrderStore {
    const existing = this.stores.get(testRunId);
    if (existing) {
      this.stores.delete(testRunId);
      this.stores.set(testRunId, existing);
      return existing;
    }
    const store = new OrderStore();
    this.stores.set(testRunId, store);
    while (this.stores.size > this.maxNamespaces) {
      const oldest = this.stores.keys().next().value;
      if (oldest === undefined) break;
      this.stores.delete(oldest);
    }
    return store;
  }
}
