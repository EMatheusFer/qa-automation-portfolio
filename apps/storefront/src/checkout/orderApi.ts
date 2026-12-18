import type { LocalizedText } from "../catalog/catalogApi";
import { API_BASE_URL } from "../lib/api";
import type { toCheckoutPayload } from "./validation";

/**
 * Client for checkout/orders. No demo fallback: an order is personal,
 * money-shaped state — when the API cannot answer, the screen says so
 * instead of inventing a confirmation.
 */

export interface OrderItem {
  productId: string;
  slug: string;
  name: LocalizedText;
  priceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface Order {
  /** Internal identifier for API routes and data-testid; never shown. */
  id: string;
  /** Customer-facing sequential number, displayed as "#1001". */
  orderNumber: number;
  status: "confirmed";
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
  shippingAddress: {
    fullName: string;
    email: string;
    addressLine: string;
    addressLine2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  payment: { method: "card"; last4: string; expiryMonth: number; expiryYear: number };
  createdAt: string;
}

export class OrderApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "OrderApiError";
    this.status = status;
    this.code = code;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export type CheckoutPayload = ReturnType<typeof toCheckoutPayload>;

export interface OrderApi {
  create(payload: CheckoutPayload, idempotencyKey: string): Promise<Order>;
  list(): Promise<Order[]>;
  get(id: string): Promise<Order>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseOrder(value: unknown): Order | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.id !== "string" ||
    typeof value.orderNumber !== "number" ||
    value.status !== "confirmed" ||
    !Array.isArray(value.items) ||
    typeof value.subtotalCents !== "number" ||
    typeof value.shippingCents !== "number" ||
    typeof value.totalCents !== "number" ||
    typeof value.currency !== "string" ||
    !isRecord(value.shippingAddress) ||
    !isRecord(value.payment) ||
    typeof value.createdAt !== "string"
  ) {
    return undefined;
  }
  // Items/address/payment shapes are validated by the API contract tests;
  // the client checks the envelope it renders totals from.
  return value as unknown as Order;
}

export function createOrderApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): OrderApi {
  async function request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: {
          ...(init.body ? { "content-type": "application/json" } : {}),
          ...((init.headers as Record<string, string> | undefined) ?? {}),
        },
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new OrderApiError(0, "NETWORK_ERROR", "Could not reach the server.");
    }
    if (!response.ok) {
      let code = "HTTP_ERROR";
      let message = `Request failed with status ${response.status}.`;
      try {
        const payload: unknown = await response.json();
        if (isRecord(payload) && isRecord(payload.error)) {
          if (typeof payload.error.code === "string") code = payload.error.code;
          if (typeof payload.error.message === "string") message = payload.error.message;
        }
      } catch {
        // Non-JSON error body: keep the generic code/message above.
      }
      throw new OrderApiError(response.status, code, message);
    }
    return response.json().catch(() => undefined);
  }

  function orderFrom(payload: unknown): Order {
    const order =
      isRecord(payload) && isRecord(payload.data) ? parseOrder(payload.data.order) : undefined;
    if (!order) throw new OrderApiError(200, "INVALID_RESPONSE", "Unexpected response.");
    return order;
  }

  return {
    async create(payload, idempotencyKey) {
      const result = await request("/api/orders", {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "idempotency-key": idempotencyKey },
      });
      return orderFrom(result);
    },
    async list() {
      const payload = await request("/api/orders");
      const orders =
        isRecord(payload) && isRecord(payload.data) && Array.isArray(payload.data.orders)
          ? payload.data.orders.map(parseOrder)
          : undefined;
      if (!orders || orders.some((order) => order === undefined)) {
        throw new OrderApiError(200, "INVALID_RESPONSE", "Unexpected response.");
      }
      return orders as Order[];
    },
    async get(id) {
      return orderFrom(await request(`/api/orders/${encodeURIComponent(id)}`));
    },
  };
}

export const orderApi = createOrderApi();

/** Shipping rule mirrored from the API (apps/api/src/orders.ts). */
export const FREE_SHIPPING_THRESHOLD_CENTS = 7_500;
export const FLAT_SHIPPING_CENTS = 799;

export function shippingForSubtotal(subtotalCents: number): number {
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : FLAT_SHIPPING_CENTS;
}
