import type { CatalogProduct } from "../catalog/catalogApi";
import type { Category } from "../catalog/catalogQuery";
import { API_BASE_URL } from "../lib/api";

/**
 * Client for the admin product CRUD API. Session cookie required, admin
 * role enforced server-side (401 visitor / 403 customer). No demo
 * fallback: admin writes must never pretend to have saved.
 */

export interface AdminProductInput {
  slug: string;
  name: { en: string; "pt-BR": string };
  description: { en: string; "pt-BR": string };
  category: Category;
  priceCents: number;
  stock: number;
  rating: number;
}

export class AdminApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export interface AdminApi {
  list(): Promise<CatalogProduct[]>;
  create(input: AdminProductInput): Promise<CatalogProduct>;
  update(id: string, input: AdminProductInput): Promise<CatalogProduct>;
  remove(id: string): Promise<void>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function createAdminApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): AdminApi {
  async function request(path: string, init: RequestInit = {}): Promise<unknown> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: init.body ? { "content-type": "application/json" } : undefined,
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new AdminApiError(0, "NETWORK_ERROR", "Could not reach the server.");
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
      throw new AdminApiError(response.status, code, message);
    }
    if (response.status === 204) return undefined;
    return response.json().catch(() => undefined);
  }

  function productFrom(payload: unknown): CatalogProduct {
    const product = isRecord(payload) && isRecord(payload.data) ? payload.data.product : undefined;
    if (!isRecord(product) || typeof product.id !== "string") {
      throw new AdminApiError(200, "INVALID_RESPONSE", "Unexpected response.");
    }
    return product as unknown as CatalogProduct;
  }

  return {
    async list() {
      const payload = await request("/api/admin/products");
      const products =
        isRecord(payload) && isRecord(payload.data) && Array.isArray(payload.data.products)
          ? payload.data.products
          : undefined;
      if (!products) throw new AdminApiError(200, "INVALID_RESPONSE", "Unexpected response.");
      return products as CatalogProduct[];
    },
    async create(input) {
      return productFrom(
        await request("/api/admin/products", { method: "POST", body: JSON.stringify(input) }),
      );
    },
    async update(id, input) {
      return productFrom(
        await request(`/api/admin/products/${encodeURIComponent(id)}`, {
          method: "PATCH",
          body: JSON.stringify(input),
        }),
      );
    },
    async remove(id) {
      await request(`/api/admin/products/${encodeURIComponent(id)}`, { method: "DELETE" });
    },
  };
}

export const adminApi = createAdminApi();
