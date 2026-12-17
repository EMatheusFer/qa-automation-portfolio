import { describe, expect, it, vi } from "vitest";
import { createCatalogApi } from "./catalogApi";
import { DEFAULT_CATALOG_PARAMS } from "./catalogQuery";
import { demoProducts } from "./demoCatalog";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function pageBody() {
  return {
    data: demoProducts.slice(0, 8),
    meta: { page: 1, pageSize: 8, perPage: 8, total: 24, totalPages: 3 },
  };
}

describe("catalogApi", () => {
  it("sends search, filters, sort, locale and pagination as query parameters", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, pageBody()));
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");

    const page = await api.list(
      {
        search: "luminaria",
        category: "home",
        minPriceCents: 5000,
        maxPriceCents: 10000,
        sort: "price-asc",
        page: 2,
      },
      "pt-BR",
    );

    expect(page.products).toHaveLength(8);
    expect(page.meta).toEqual({ page: 1, pageSize: 8, total: 24, totalPages: 3 });
    const url = new URL((fetchFn.mock.calls[0] as unknown as [string])[0]);
    expect(url.origin + url.pathname).toBe("http://api.test/api/products");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      sort: "price-asc",
      locale: "pt-BR",
      page: "2",
      pageSize: "8",
      search: "luminaria",
      category: "home",
      minPriceCents: "5000",
      maxPriceCents: "10000",
    });
  });

  it("omits empty filters from the request", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, pageBody()));
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await api.list(DEFAULT_CATALOG_PARAMS, "en");
    const url = new URL((fetchFn.mock.calls[0] as unknown as [string])[0]);
    expect([...url.searchParams.keys()].sort()).toEqual(["locale", "page", "pageSize", "sort"]);
  });

  it("maps an HTTP error to a typed error with the API code", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(400, { error: { code: "INVALID_QUERY", message: "Invalid." } }),
    );
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await expect(api.list(DEFAULT_CATALOG_PARAMS, "en")).rejects.toMatchObject({
      status: 400,
      code: "INVALID_QUERY",
      isNetworkError: false,
    });
  });

  it("reports an unreachable API as a network error, distinct from HTTP", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await expect(api.list(DEFAULT_CATALOG_PARAMS, "en")).rejects.toMatchObject({
      status: 0,
      code: "NETWORK_ERROR",
      isNetworkError: true,
    });
  });

  it("rejects a malformed success payload instead of rendering it", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { data: [{ id: 42 }], meta: { page: 1 } }));
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await expect(api.list(DEFAULT_CATALOG_PARAMS, "en")).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
      isNetworkError: false,
    });
  });

  it("fetches one product by slug, URL-encoding the segment", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { data: demoProducts[0] }));
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    const product = await api.get("aurora-wireless-headphones");
    expect(product.id).toBe("prod_headphones");
    expect((fetchFn.mock.calls[0] as unknown as [string])[0]).toBe(
      "http://api.test/api/products/aurora-wireless-headphones",
    );
  });

  it("maps a missing product to a typed 404", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(404, { error: { code: "PRODUCT_NOT_FOUND", message: "Product not found." } }),
    );
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await expect(api.get("nope")).rejects.toMatchObject({
      status: 404,
      code: "PRODUCT_NOT_FOUND",
      isNetworkError: false,
    });
  });

  it("rejects a malformed product payload", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { data: { id: 42 } }));
    const api = createCatalogApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await expect(api.get("x")).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
