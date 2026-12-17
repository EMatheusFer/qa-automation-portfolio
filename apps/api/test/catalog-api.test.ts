import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

/**
 * HTTP contract for GET /api/products: query validation, pagination
 * metadata, the perPage alias, namespace isolation and test-only purge.
 * Each test builds its own app, so namespaces never leak between tests.
 */
describe("catalog query API", () => {
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function get(url: string, headers?: Record<string, string>) {
    app ??= await buildApp({ enableTestApi: true });
    return app.inject({ method: "GET", url, headers });
  }

  it("paginates with page/pageSize/total/totalPages metadata", async () => {
    const page2 = await get("/api/products?page=2&pageSize=8");
    expect(page2.statusCode).toBe(200);
    expect(page2.json().meta).toEqual({
      page: 2,
      pageSize: 8,
      perPage: 8,
      total: 24,
      totalPages: 3,
    });
    expect(page2.json().data).toHaveLength(8);
    expect(page2.json().data[0].slug).toBe("voyage-noise-cancelling-earbuds");

    const pastEnd = await get("/api/products?page=99&pageSize=8");
    expect(pastEnd.statusCode).toBe(200);
    expect(pastEnd.json().data).toEqual([]);
    expect(pastEnd.json().meta.totalPages).toBe(3);
  });

  it("keeps perPage as an alias and rejects a conflicting pair", async () => {
    const alias = await get("/api/products?perPage=5");
    expect(alias.json().data).toHaveLength(5);
    expect(alias.json().meta).toMatchObject({ pageSize: 5, perPage: 5, totalPages: 5 });

    const agreeing = await get("/api/products?pageSize=5&perPage=5");
    expect(agreeing.statusCode).toBe(200);

    const conflicting = await get("/api/products?pageSize=5&perPage=8");
    expect(conflicting.statusCode).toBe(400);
    expect(conflicting.json().error.code).toBe("INVALID_QUERY");
    expect(conflicting.json().error.message).toContain('"pageSize"');
  });

  it("filters by price range in cents and sorts by name per locale", async () => {
    const range = await get("/api/products?minPriceCents=10000&maxPriceCents=15000&sort=price-asc");
    expect(range.json().data.map((p: { slug: string }) => p.slug)).toEqual([
      "atlas-monitor-light-bar",
      "terra-stoneware-dinner-set",
      "aurora-wireless-headphones",
      "spectre-gaming-headset",
      "tactile-mechanical-keyboard",
    ]);

    const pt = await get("/api/products?sort=name-asc&locale=pt-BR&pageSize=1");
    expect(pt.json().data[0].slug).toBe("lumen-smart-ring");
    const en = await get("/api/products?sort=name-desc&pageSize=1");
    expect(en.json().data[0].slug).toBe("voyage-noise-cancelling-earbuds");
  });

  it("accepts price bounds exactly at the US$ 100,000 limit", async () => {
    // The storefront mirrors this limit (MAX_PRICE_CENTS) and rejects
    // anything above it in the form; both sides pin the boundary.
    const minAtLimit = await get("/api/products?minPriceCents=10000000");
    expect(minAtLimit.statusCode).toBe(200);
    expect(minAtLimit.json().meta.total).toBe(0);
    const maxAtLimit = await get("/api/products?maxPriceCents=10000000");
    expect(maxAtLimit.statusCode).toBe(200);
    expect(maxAtLimit.json().meta.total).toBe(24);
  });

  it("searches accent-insensitively and treats blank search as absent", async () => {
    const accented = await get("/api/products?search=%C3%B3culos");
    expect(accented.json().meta.total).toBe(2);
    const blank = await get("/api/products?search=%20%20");
    expect(blank.json().meta.total).toBe(24);
  });

  it.each([
    ["unknown parameter", "/api/products?color=black", "color"],
    ["unknown category", "/api/products?category=toys", "category"],
    ["unknown sort", "/api/products?sort=cheapest", "sort"],
    ["unknown locale", "/api/products?locale=fr", "locale"],
    ["page zero", "/api/products?page=0", "page"],
    ["page not a number", "/api/products?page=abc", "page"],
    ["page fractional", "/api/products?page=1.5", "page"],
    ["page scientific", "/api/products?page=1e2", "page"],
    ["page empty", "/api/products?page=", "page"],
    ["page negative", "/api/products?page=-1", "page"],
    ["pageSize zero", "/api/products?pageSize=0", "pageSize"],
    ["pageSize too large", "/api/products?pageSize=51", "pageSize"],
    ["negative min price", "/api/products?minPriceCents=-5", "minPriceCents"],
    ["min price above the limit", "/api/products?minPriceCents=10000001", "minPriceCents"],
    ["max price above the limit", "/api/products?maxPriceCents=10000001", "maxPriceCents"],
    ["fractional max price", "/api/products?maxPriceCents=10.5", "maxPriceCents"],
    ["inverted price range", "/api/products?minPriceCents=200&maxPriceCents=100", "minPriceCents"],
    ["repeated parameter", "/api/products?page=1&page=2", "page"],
    ["search too long", `/api/products?search=${"a".repeat(101)}`, "search"],
  ])("rejects %s with the standard 400 shape", async (_label, url, field) => {
    const response = await get(url);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_QUERY");
    expect(response.json().error.message).toContain(`"${field}"`);
  });

  it("never echoes an attacker-controlled parameter name", async () => {
    const response = await get("/api/products?%3Cscript%3E=1");
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toEqual({
      code: "INVALID_QUERY",
      message: "Invalid product query parameters.",
    });
  });

  it("respects the x-test-run-id namespace for filtered reads and purge by id", async () => {
    app = await buildApp({ enableTestApi: true });
    const workerA = { "x-test-run-id": "catalog-a" };
    const workerB = { "x-test-run-id": "catalog-b" };

    // Purge exactly one product in worker A's namespace.
    const purge = await app.inject({
      method: "DELETE",
      url: "/api/test/products/prod_headphones",
      headers: workerA,
    });
    expect(purge.statusCode).toBe(204);
    // Idempotent: cleanup can run unconditionally.
    const purgeAgain = await app.inject({
      method: "DELETE",
      url: "/api/test/products/prod_headphones",
      headers: workerA,
    });
    expect(purgeAgain.statusCode).toBe(204);

    const listA = await get("/api/products?search=aurora", workerA);
    expect(listA.json().meta.total).toBe(0);
    const listB = await get("/api/products?search=aurora", workerB);
    expect(listB.json().meta.total).toBe(1);
    const detailB = await get("/api/products/prod_headphones", workerB);
    expect(detailB.statusCode).toBe(200);
    const detailA = await get("/api/products/prod_headphones", workerA);
    expect(detailA.statusCode).toBe(404);
  });

  it("does not expose product purge when the test API is off or in production", async () => {
    app = await buildApp({ enableTestApi: false });
    const off = await app.inject({ method: "DELETE", url: "/api/test/products/prod_headphones" });
    expect(off.statusCode).toBe(404);
    await app.close();

    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      app = await buildApp({ enableTestApi: true });
      const prod = await app.inject({
        method: "DELETE",
        url: "/api/test/products/prod_headphones",
      });
      expect(prod.statusCode).toBe(404);
      // Public catalog still works in production, ignoring the header.
      const list = await app.inject({
        method: "GET",
        url: "/api/products?pageSize=8",
        headers: { "x-test-run-id": "worker-a" },
      });
      expect(list.statusCode).toBe(200);
      expect(list.json().meta.total).toBe(24);
      expect(list.headers["x-test-run-id"]).toBeUndefined();
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it("keeps the existing seed scenarios working at the new catalog size", async () => {
    app = await buildApp({ enableTestApi: true });
    const empty = await app.inject({
      method: "POST",
      url: "/api/test/reset",
      payload: { scenario: "empty" },
    });
    expect(empty.json().data.products).toEqual([]);
    const list = await get("/api/products");
    expect(list.json().meta).toMatchObject({ total: 0, totalPages: 1 });

    const outOfStock = await app.inject({
      method: "POST",
      url: "/api/test/seed",
      payload: { scenario: "out-of-stock" },
    });
    expect(outOfStock.json().data.products).toHaveLength(24);
    expect(outOfStock.json().data.products.every((p: { stock: number }) => p.stock === 0)).toBe(
      true,
    );
  });
});
