import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("catalog API", () => {
  let app: Awaited<ReturnType<typeof buildApp>> | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("returns health and the seeded catalog", async () => {
    app = await buildApp({ enableTestApi: true });

    const health = await app.inject({ method: "GET", url: "/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().data.status).toBe("ok");

    const products = await app.inject({ method: "GET", url: "/api/products" });
    expect(products.statusCode).toBe(200);
    expect(products.json().meta.total).toBe(24);
    expect(products.json().data[0]).toMatchObject({
      slug: "aurora-wireless-headphones",
      currency: "USD",
    });
  });

  it("supports search, category filters and sorting", async () => {
    app = await buildApp({ enableTestApi: true });

    const response = await app.inject({
      method: "GET",
      url: "/api/products?category=audio&sort=price-asc",
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().data.map((product: { slug: string }) => product.slug)).toEqual([
      "trail-waterproof-speaker",
      "orbit-smart-speaker",
      "voyage-noise-cancelling-earbuds",
      "aurora-wireless-headphones",
      "sonata-bookshelf-speakers",
      "meridian-turntable",
    ]);
  });

  it("seeds, purges and resets state through test endpoints", async () => {
    app = await buildApp({ enableTestApi: true });

    const purge = await app.inject({ method: "DELETE", url: "/api/test/purge" });
    expect(purge.statusCode).toBe(204);

    const empty = await app.inject({ method: "GET", url: "/api/products" });
    expect(empty.json().meta.total).toBe(0);

    const seed = await app.inject({
      method: "POST",
      url: "/api/test/seed",
      payload: { scenario: "out-of-stock" },
    });
    expect(seed.statusCode).toBe(200);
    expect(
      seed.json().data.products.every((product: { stock: number }) => product.stock === 0),
    ).toBe(true);

    const reset = await app.inject({
      method: "POST",
      url: "/api/test/reset",
      payload: { scenario: "default" },
    });
    expect(reset.json().data.products).toHaveLength(24);
    expect(reset.json().data.products[0].stock).toBeGreaterThan(0);
  });

  it("does not expose test endpoints when disabled", async () => {
    app = await buildApp({ enableTestApi: false });

    const response = await app.inject({ method: "DELETE", url: "/api/test/purge" });
    expect(response.statusCode).toBe(404);
  });

  it("ignores x-test-run-id on public routes when the test API is disabled", async () => {
    app = await buildApp({ enableTestApi: false });

    // Valid header: no namespace is created or echoed; default catalog served.
    const valid = await app.inject({
      method: "GET",
      url: "/api/products",
      headers: { "x-test-run-id": "worker-a" },
    });
    expect(valid.statusCode).toBe(200);
    expect(valid.json().meta.total).toBe(24);
    expect(valid.headers["x-test-run-id"]).toBeUndefined();

    // Invalid header: ignored too — no 400 on a public route in production.
    const invalid = await app.inject({
      method: "GET",
      url: "/api/products",
      headers: { "x-test-run-id": "../evil namespace!" },
    });
    expect(invalid.statusCode).toBe(200);
    expect(invalid.json().meta.total).toBe(24);
    expect(invalid.headers["x-test-run-id"]).toBeUndefined();

    // Same for the detail route.
    const detail = await app.inject({
      method: "GET",
      url: "/api/products/prod_headphones",
      headers: { "x-test-run-id": "worker-a" },
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().data.slug).toBe("aurora-wireless-headphones");
    expect(detail.headers["x-test-run-id"]).toBeUndefined();
  });

  it("isolates catalog state between test-run namespaces", async () => {
    app = await buildApp({ enableTestApi: true });
    const workerA = { "x-test-run-id": "worker-a" };
    const workerB = { "x-test-run-id": "worker-b" };

    // Worker A purges its own namespace; worker B must keep the full catalog.
    const purge = await app.inject({ method: "DELETE", url: "/api/test/purge", headers: workerA });
    expect(purge.statusCode).toBe(204);
    expect(purge.headers["x-test-run-id"]).toBe("worker-a");

    const listA = await app.inject({ method: "GET", url: "/api/products", headers: workerA });
    expect(listA.json().meta.total).toBe(0);

    const listB = await app.inject({ method: "GET", url: "/api/products", headers: workerB });
    expect(listB.json().meta.total).toBe(24);

    // The default namespace (no header) is untouched by both workers.
    const listDefault = await app.inject({ method: "GET", url: "/api/products" });
    expect(listDefault.json().meta.total).toBe(24);
    expect(listDefault.headers["x-test-run-id"]).toBe("default");

    // Seeding one namespace does not leak into the other.
    await app.inject({
      method: "POST",
      url: "/api/test/seed",
      headers: workerA,
      payload: { scenario: "out-of-stock" },
    });
    const detailA = await app.inject({
      method: "GET",
      url: "/api/products/prod_headphones",
      headers: workerA,
    });
    expect(detailA.json().data.stock).toBe(0);
    const detailB = await app.inject({
      method: "GET",
      url: "/api/products/prod_headphones",
      headers: workerB,
    });
    expect(detailB.json().data.stock).toBeGreaterThan(0);
  });

  it("rejects an invalid x-test-run-id header", async () => {
    app = await buildApp({ enableTestApi: true });

    const response = await app.inject({
      method: "GET",
      url: "/api/products",
      headers: { "x-test-run-id": "../evil namespace!" },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_TEST_RUN_ID");
  });

  it("only reflects allowlisted CORS origins", async () => {
    app = await buildApp({ enableTestApi: true });

    const allowed = await app.inject({
      method: "GET",
      url: "/api/products",
      headers: { origin: "http://localhost:5173" },
    });
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const denied = await app.inject({
      method: "GET",
      url: "/api/products",
      headers: { origin: "https://evil.example.com" },
    });
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("never exposes test endpoints in production, even when opted in", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      app = await buildApp({ enableTestApi: true });
      const response = await app.inject({ method: "DELETE", url: "/api/test/purge" });
      expect(response.statusCode).toBe(404);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });

  it("searches without accents across both languages", async () => {
    app = await buildApp({ enableTestApi: true });

    const response = await app.inject({ method: "GET", url: "/api/products?search=luminaria" });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.map((product: { slug: string }) => product.slug)).toEqual([
      "halo-desk-lamp",
    ]);
  });

  it("returns the standard error shape for malformed JSON", async () => {
    app = await buildApp({ enableTestApi: true });

    const response = await app.inject({
      method: "POST",
      url: "/api/test/seed",
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toMatchObject({ code: "BAD_REQUEST" });
    expect(typeof response.json().error.message).toBe("string");
  });
});
