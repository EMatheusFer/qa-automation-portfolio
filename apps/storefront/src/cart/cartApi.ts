import { API_BASE_URL } from "../lib/api";
import type { CartAvailability, CartLine, GuestCartItem } from "./cartLogic";

/**
 * Client for the account cart API. Unlike the catalog there is no demo
 * fallback: a cart is personal state, and inventing one when the API is
 * down would lie about what is saved. Guests use localStorage instead
 * (see useCart); this client only runs signed in.
 */

export class CartApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "CartApiError";
    this.status = status;
    this.code = code;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export interface CartApi {
  get(): Promise<CartLine[]>;
  add(productId: string, quantity: number): Promise<CartLine[]>;
  setQuantity(productId: string, quantity: number): Promise<CartLine[]>;
  remove(productId: string): Promise<CartLine[]>;
  /**
   * Undo a removal: restores the exact previous quantity even when the
   * line now resolves as unavailable (out of stock, above stock, or
   * product gone) — `add` rejects or caps those, restore must not.
   */
  restore(productId: string, quantity: number): Promise<CartLine[]>;
  merge(items: GuestCartItem[]): Promise<CartLine[]>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const AVAILABILITIES: CartAvailability[] = [
  "available",
  "out-of-stock",
  "insufficient-stock",
  "not-found",
];

function parseLine(value: unknown): CartLine | undefined {
  if (!isRecord(value)) return undefined;
  const name = isRecord(value.name) ? value.name : null;
  if (
    typeof value.productId !== "string" ||
    !(typeof value.slug === "string" || value.slug === null) ||
    !(name === null || (typeof name.en === "string" && typeof name["pt-BR"] === "string")) ||
    !(typeof value.priceCents === "number" || value.priceCents === null) ||
    typeof value.currency !== "string" ||
    typeof value.quantity !== "number" ||
    typeof value.stock !== "number" ||
    !AVAILABILITIES.includes(value.availability as CartAvailability) ||
    typeof value.lineTotalCents !== "number"
  ) {
    return undefined;
  }
  return {
    productId: value.productId,
    slug: value.slug as string | null,
    name: name ? { en: name.en as string, "pt-BR": name["pt-BR"] as string } : null,
    priceCents: value.priceCents as number | null,
    currency: value.currency,
    quantity: value.quantity,
    stock: value.stock,
    availability: value.availability as CartAvailability,
    lineTotalCents: value.lineTotalCents,
  };
}

function parseCart(payload: unknown, status: number): CartLine[] {
  const cart = isRecord(payload) && isRecord(payload.data) ? payload.data.cart : undefined;
  const items = isRecord(cart) && Array.isArray(cart.items) ? cart.items.map(parseLine) : undefined;
  if (!items || items.some((item) => item === undefined)) {
    throw new CartApiError(status, "INVALID_RESPONSE", "Unexpected response from the server.");
  }
  return items as CartLine[];
}

export function createCartApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): CartApi {
  async function request(path: string, init: RequestInit = {}): Promise<CartLine[]> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        // Only claim JSON when there is a body: an empty body with a
        // JSON content type is a 400 in Fastify.
        headers: init.body ? { "content-type": "application/json" } : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new CartApiError(0, "NETWORK_ERROR", "Could not reach the server.");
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
      throw new CartApiError(response.status, code, message);
    }
    return parseCart(await response.json().catch(() => undefined), response.status);
  }

  const body = (value: unknown) => JSON.stringify(value);

  return {
    get: () => request("/api/cart"),
    add: (productId, quantity) =>
      request("/api/cart/items", { method: "POST", body: body({ productId, quantity }) }),
    setQuantity: (productId, quantity) =>
      request(`/api/cart/items/${encodeURIComponent(productId)}`, {
        method: "PUT",
        body: body({ quantity }),
      }),
    remove: (productId) =>
      request(`/api/cart/items/${encodeURIComponent(productId)}`, { method: "DELETE" }),
    restore: (productId, quantity) =>
      request(`/api/cart/items/${encodeURIComponent(productId)}/restore`, {
        method: "POST",
        body: body({ quantity }),
      }),
    merge: (items) =>
      request("/api/cart/merge", {
        method: "POST",
        body: body({
          items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }),
      }),
  };
}

export const cartApi = createCartApi();
