import { describe, expect, it, vi } from "vitest";
// Test-only cross-import of the API seed: the guard below compares the
// demo fixture against the real source of truth, field by field. The
// API catalog module has no dependencies, and this import never reaches
// the storefront bundle (test files are not part of the build graph).
import { CATEGORY_LABELS, PRODUCT_CATEGORIES, seedProducts } from "../../../api/src/catalog";
import { CatalogApiError, type CatalogApi } from "./catalogApi";
import { CATEGORIES, DEFAULT_CATALOG_PARAMS, type CatalogParams } from "./catalogQuery";
import {
  categoryLabels,
  demoProducts,
  loadCatalogPage,
  loadProduct,
  queryDemoCatalog,
} from "./demoCatalog";

function params(overrides: Partial<CatalogParams> = {}): CatalogParams {
  return { ...DEFAULT_CATALOG_PARAMS, ...overrides };
}

function slugs(page: { products: { slug: string }[] }): string[] {
  return page.products.map((product) => product.slug);
}

/**
 * The demo fixture mirrors the API seed in apps/api/src/catalog.ts.
 * Deep equality against the real seed — every product, in order, every
 * field (id, slug, bilingual name/description, category, price, stock,
 * rating) — so changing one side without the other fails here, however
 * small the divergence. Category labels and the category list are
 * guarded the same way, since search matches against them.
 */
describe("demoProducts mirror", () => {
  it("is exactly the API seed, product by product and field by field", () => {
    expect(demoProducts).toEqual(seedProducts());
  });

  it("keeps the same categories and bilingual category labels as the API", () => {
    expect([...CATEGORIES]).toEqual([...PRODUCT_CATEGORIES]);
    expect(categoryLabels).toEqual(CATEGORY_LABELS);
  });
});

describe("queryDemoCatalog parity with the API rules", () => {
  it("searches accent-insensitively in both languages with relevance order", () => {
    expect(slugs(queryDemoCatalog(params({ search: "luminaria" }), "en"))).toEqual([
      "halo-desk-lamp",
    ]);
    expect(slugs(queryDemoCatalog(params({ search: "OCULOS" }), "pt-BR"))).toEqual([
      "quest-vr-headset",
      "vertex-smart-glasses",
    ]);
    const audio = queryDemoCatalog(params({ search: "áudio" }), "en");
    expect(audio.meta.total).toBe(7);
    expect(slugs(audio).at(-1)).toBe("vertex-smart-glasses");
  });

  it("filters by category and price and sorts deterministically", () => {
    expect(queryDemoCatalog(params({ category: "gaming" }), "en").meta.total).toBe(6);
    expect(
      slugs(
        queryDemoCatalog(
          params({ minPriceCents: 10000, maxPriceCents: 15000, sort: "price-asc" }),
          "en",
        ),
      ),
    ).toEqual([
      "atlas-monitor-light-bar",
      "terra-stoneware-dinner-set",
      "aurora-wireless-headphones",
      "spectre-gaming-headset",
      "tactile-mechanical-keyboard",
    ]);
    expect(slugs(queryDemoCatalog(params({ sort: "name-asc" }), "pt-BR"))[0]).toBe(
      "lumen-smart-ring",
    );
  });

  it("paginates with the same metadata shape as the API", () => {
    const page3 = queryDemoCatalog(params({ page: 3 }), "en");
    expect(page3.meta).toEqual({ page: 3, pageSize: 8, total: 24, totalPages: 3 });
    expect(page3.products).toHaveLength(8);
    const none = queryDemoCatalog(params({ search: "inexistente" }), "en");
    expect(none.meta).toEqual({ page: 1, pageSize: 8, total: 0, totalPages: 1 });
  });
});

describe("loadCatalogPage", () => {
  it("serves API data when the API answers", async () => {
    const api: CatalogApi = {
      list: vi.fn(async () => ({
        products: demoProducts.slice(0, 8),
        meta: { page: 1, pageSize: 8, total: 24, totalPages: 3 },
      })),
      get: vi.fn(async () => demoProducts[0]!),
    };
    const result = await loadCatalogPage(api, DEFAULT_CATALOG_PARAMS, "en");
    expect(result.source).toBe("api");
    expect(result.page.products).toHaveLength(8);
  });

  it("falls back to the demo catalog only on network failure", async () => {
    const api: CatalogApi = {
      list: vi.fn(async () => {
        throw new CatalogApiError(0, "NETWORK_ERROR", "down");
      }),
      get: vi.fn(async () => {
        throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "no");
      }),
    };
    const result = await loadCatalogPage(api, params({ search: "luminaria" }), "en");
    expect(result.source).toBe("demo");
    expect(slugs(result.page)).toEqual(["halo-desk-lamp"]);
  });

  it("never masks an HTTP error with demo data", async () => {
    const api: CatalogApi = {
      list: vi.fn(async () => {
        throw new CatalogApiError(500, "INTERNAL_ERROR", "boom");
      }),
      get: vi.fn(async () => {
        throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "no");
      }),
    };
    await expect(loadCatalogPage(api, DEFAULT_CATALOG_PARAMS, "en")).rejects.toMatchObject({
      status: 500,
    });
  });
});

describe("loadProduct", () => {
  function apiWith(get: CatalogApi["get"]): CatalogApi {
    return {
      list: vi.fn(async () => {
        throw new Error("unused");
      }),
      get,
    };
  }

  it("serves the API product when the API answers", async () => {
    const api = apiWith(vi.fn(async () => demoProducts[0]!));
    const result = await loadProduct(api, "aurora-wireless-headphones");
    expect(result.source).toBe("api");
    expect(result.product?.id).toBe("prod_headphones");
  });

  it("falls back to the demo product only on network failure", async () => {
    const api = apiWith(
      vi.fn(async () => {
        throw new CatalogApiError(0, "NETWORK_ERROR", "down");
      }),
    );
    const known = await loadProduct(api, "halo-desk-lamp");
    expect(known.source).toBe("demo");
    expect(known.product?.id).toBe("prod_lamp");
    const unknown = await loadProduct(api, "does-not-exist");
    expect(unknown.source).toBe("demo");
    expect(unknown.product).toBeUndefined();
  });

  it("never masks a real 404 with demo data", async () => {
    const api = apiWith(
      vi.fn(async () => {
        throw new CatalogApiError(404, "PRODUCT_NOT_FOUND", "Product not found.");
      }),
    );
    await expect(loadProduct(api, "aurora-wireless-headphones")).rejects.toMatchObject({
      status: 404,
    });
  });
});
