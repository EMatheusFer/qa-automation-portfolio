import { API_BASE_URL } from "../lib/api";
import type { Locale } from "../i18n/messages";
import { CATALOG_PAGE_SIZE, CATEGORIES, type CatalogParams, type Category } from "./catalogQuery";

/**
 * Client for `GET /api/products` (see the contract in the README).
 *
 * Unlike auth, the catalog has a documented demo fallback for when the
 * API cannot be reached at all (static demo hosting). That decision
 * lives in `loadCatalogPage` (demoCatalog.ts): this client only reports
 * honestly whether the server answered (`status > 0`) or not
 * (`status === 0`, network error), and validates the payload shape
 * instead of rendering whatever came back.
 */

export interface LocalizedText {
  en: string;
  "pt-BR": string;
}

export interface CatalogProduct {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  category: Category;
  priceCents: number;
  currency: string;
  stock: number;
  rating: number;
}

export interface CatalogPageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CatalogPage {
  products: CatalogProduct[];
  meta: CatalogPageMeta;
}

export class CatalogApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "CatalogApiError";
    this.status = status;
    this.code = code;
  }

  /** The server never answered (offline, refused, timeout, CORS). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

export interface CatalogApi {
  list(params: CatalogParams, locale: Locale): Promise<CatalogPage>;
  /** One product by id or slug; rejects with a 404 CatalogApiError when absent. */
  get(idOrSlug: string): Promise<CatalogProduct>;
}

type FetchFn = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLocalizedText(value: unknown): value is LocalizedText {
  return isRecord(value) && typeof value.en === "string" && typeof value["pt-BR"] === "string";
}

function parseProduct(value: unknown): CatalogProduct | undefined {
  if (!isRecord(value)) return undefined;
  if (
    typeof value.id !== "string" ||
    typeof value.slug !== "string" ||
    !isLocalizedText(value.name) ||
    !isLocalizedText(value.description) ||
    !CATEGORIES.includes(value.category as Category) ||
    typeof value.priceCents !== "number" ||
    typeof value.currency !== "string" ||
    typeof value.stock !== "number" ||
    typeof value.rating !== "number"
  ) {
    return undefined;
  }
  return {
    id: value.id,
    slug: value.slug,
    name: value.name,
    description: value.description,
    category: value.category as Category,
    priceCents: value.priceCents,
    currency: value.currency,
    stock: value.stock,
    rating: value.rating,
  };
}

function parsePage(payload: unknown, status: number): CatalogPage {
  const data = isRecord(payload) ? payload.data : undefined;
  const meta = isRecord(payload) && isRecord(payload.meta) ? payload.meta : undefined;
  const products = Array.isArray(data) ? data.map(parseProduct) : undefined;
  if (
    !products ||
    products.some((product) => product === undefined) ||
    !meta ||
    typeof meta.page !== "number" ||
    typeof meta.pageSize !== "number" ||
    typeof meta.total !== "number" ||
    typeof meta.totalPages !== "number"
  ) {
    throw new CatalogApiError(status, "INVALID_RESPONSE", "Unexpected response from the server.");
  }
  return {
    products: products as CatalogProduct[],
    meta: {
      page: meta.page,
      pageSize: meta.pageSize,
      total: meta.total,
      totalPages: meta.totalPages,
    },
  };
}

export function createCatalogApi(
  fetchFn: FetchFn = (...args) => fetch(...args),
  baseUrl: string = API_BASE_URL,
): CatalogApi {
  /** Shared request path: network failure vs HTTP error stay distinct. */
  async function request(path: string): Promise<{ payload: unknown; status: number }> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new CatalogApiError(0, "NETWORK_ERROR", "Could not reach the server.");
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
      throw new CatalogApiError(response.status, code, message);
    }
    return { payload: await response.json().catch(() => undefined), status: response.status };
  }

  return {
    async list(params, locale) {
      const query = new URLSearchParams({
        sort: params.sort,
        locale,
        page: String(params.page),
        pageSize: String(CATALOG_PAGE_SIZE),
      });
      if (params.search) query.set("search", params.search);
      if (params.category) query.set("category", params.category);
      if (params.minPriceCents !== undefined) {
        query.set("minPriceCents", String(params.minPriceCents));
      }
      if (params.maxPriceCents !== undefined) {
        query.set("maxPriceCents", String(params.maxPriceCents));
      }
      const { payload, status } = await request(`/api/products?${query}`);
      return parsePage(payload, status);
    },

    async get(idOrSlug) {
      const { payload, status } = await request(`/api/products/${encodeURIComponent(idOrSlug)}`);
      const product = isRecord(payload) ? parseProduct(payload.data) : undefined;
      if (!product) {
        throw new CatalogApiError(
          status,
          "INVALID_RESPONSE",
          "Unexpected response from the server.",
        );
      }
      return product;
    },
  };
}

export const catalogApi = createCatalogApi();
