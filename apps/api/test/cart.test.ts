import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { mergeCartItems, resolveCart } from "../src/cart.js";
import { seedProducts } from "../src/catalog.js";

type App = Awaited<ReturnType<typeof buildApp>>;

const PASSWORD = "correct-horse-8";
let counter = 0;

async function registerUser(app: App, headers: Record<string, string> = {}) {
  counter += 1;
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    headers,
    payload: {
      name: "Cart Tester",
      email: `cart-${counter}@example.com`,
      password: PASSWORD,
    },
  });
  expect(response.statusCode).toBe(201);
  const cookie = (response.headers["set-cookie"] as string).split(";")[0] as string;
  return { cookie, user: response.json().data.user as { id: string } };
}

describe("cart rules (unit)", () => {
  it("merge sums equal items capped at stock, keeps out-of-stock visible", () => {
    const stock = new Map([
      ["prod_a", 3],
      ["prod_b", 0],
    ]);
    const merged = mergeCartItems(
      [{ productId: "prod_a", quantity: 2 }],
      [
        { productId: "prod_a", quantity: 5 },
        { productId: "prod_b", quantity: 2 },
        { productId: "prod_gone", quantity: 1 },
      ],
      stock,
    );
    expect(merged).toEqual([
      { productId: "prod_a", quantity: 3 },
      { productId: "prod_b", quantity: 2 },
      { productId: "prod_gone", quantity: 1 },
    ]);
  });

  it("resolve uses current price and excludes unavailable lines from subtotal", () => {
    const products = new Map(seedProducts().map((p) => [p.id, p]));
    const cart = resolveCart(
      [
        { productId: "prod_headphones", quantity: 2 },
        { productId: "prod_smart_ring", quantity: 1 },
        { productId: "prod_missing", quantity: 4 },
      ],
      products,
    );
    expect(cart.subtotalCents).toBe(2 * 12999);
    expect(cart.totalQuantity).toBe(7);
    expect(cart.unavailableCount).toBe(2);
    expect(cart.items[1]?.availability).toBe("out-of-stock");
    expect(cart.items[2]?.availability).toBe("not-found");
  });
});

describe("cart API", () => {
  let app: App | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function buildTestApp() {
    app = await buildApp({ enableTestApi: true });
    return app;
  }

  it("requires authentication for every cart route", async () => {
    const api = await buildTestApp();
    for (const [method, url] of [
      ["GET", "/api/cart"],
      ["POST", "/api/cart/items"],
      ["PUT", "/api/cart/items/prod_headphones"],
      ["DELETE", "/api/cart/items/prod_headphones"],
      ["POST", "/api/cart/merge"],
    ] as const) {
      const response = await api.inject({ method, url, payload: {} });
      expect(response.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it("adds, updates, removes and totals at current prices", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    let response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_headphones", quantity: 2 },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.cart.subtotalCents).toBe(25998);

    // Adding again sums, capped at stock (24).
    response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_headphones", quantity: 99 },
    });
    expect(response.json().data.cart.items[0].quantity).toBe(24);

    response = await api.inject({
      method: "PUT",
      url: "/api/cart/items/prod_headphones",
      headers,
      payload: { quantity: 3 },
    });
    expect(response.json().data.cart.items[0].quantity).toBe(3);

    response = await api.inject({
      method: "PUT",
      url: "/api/cart/items/prod_headphones",
      headers,
      payload: { quantity: 25 },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("INSUFFICIENT_STOCK");

    response = await api.inject({
      method: "DELETE",
      url: "/api/cart/items/prod_headphones",
      headers,
    });
    expect(response.json().data.cart.items).toEqual([]);
    // Removing again is idempotent.
    response = await api.inject({
      method: "DELETE",
      url: "/api/cart/items/prod_headphones",
      headers,
    });
    expect(response.statusCode).toBe(200);
  });

  it("rejects unknown and out-of-stock products on add/set, validates bodies", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    let response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_nope", quantity: 1 },
    });
    expect(response.statusCode).toBe(404);

    response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_smart_ring", quantity: 1 },
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("OUT_OF_STOCK");

    response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_headphones", quantity: 1.5 },
    });
    expect(response.statusCode).toBe(400);
    response = await api.inject({
      method: "POST",
      url: "/api/cart/merge",
      headers,
      payload: { items: [{ productId: "prod_headphones", quantity: 1, extra: true }] },
    });
    expect(response.statusCode).toBe(400);
  });

  it("merges a guest cart at sign-in: sum capped at stock, unavailable kept", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };
    await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_trail_speaker", quantity: 2 },
    });

    const response = await api.inject({
      method: "POST",
      url: "/api/cart/merge",
      headers,
      payload: {
        items: [
          { productId: "prod_trail_speaker", quantity: 5 },
          { productId: "prod_smart_ring", quantity: 1 },
          { productId: "prod_deleted", quantity: 2 },
        ],
      },
    });
    expect(response.statusCode).toBe(200);
    const cart = response.json().data.cart;
    const byId = new Map(cart.items.map((i: { productId: string }) => [i.productId, i]));
    // Stock is 3: 2 + 5 caps at 3.
    expect(byId.get("prod_trail_speaker")).toMatchObject({
      quantity: 3,
      availability: "available",
    });
    expect(byId.get("prod_smart_ring")).toMatchObject({
      quantity: 1,
      availability: "out-of-stock",
      lineTotalCents: 0,
    });
    expect(byId.get("prod_deleted")).toMatchObject({ availability: "not-found" });
    expect(cart.subtotalCents).toBe(3 * 6999);
    expect(cart.unavailableCount).toBe(2);
  });

  it("isolates carts per namespace and per user; reset and purge clear them", async () => {
    const api = await buildTestApp();
    const runA = { "x-test-run-id": "cart-a" };
    const runB = { "x-test-run-id": "cart-b" };
    const a = await registerUser(api, runA);
    const b = await registerUser(api, runB);
    await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers: { ...runA, cookie: a.cookie },
      payload: { productId: "prod_lamp", quantity: 1 },
    });

    // Same session cookie in another namespace is not a session there.
    let response = await api.inject({
      method: "GET",
      url: "/api/cart",
      headers: { ...runB, cookie: a.cookie },
    });
    expect(response.statusCode).toBe(401);
    // B's own cart is empty.
    response = await api.inject({
      method: "GET",
      url: "/api/cart",
      headers: { ...runB, cookie: b.cookie },
    });
    expect(response.json().data.cart.items).toEqual([]);

    // Purge by user id removes only that user's cart (and account).
    response = await api.inject({
      method: "DELETE",
      url: `/api/test/users/${a.user.id}`,
      headers: runA,
    });
    expect(response.statusCode).toBe(204);
    response = await api.inject({
      method: "GET",
      url: "/api/cart",
      headers: { ...runA, cookie: a.cookie },
    });
    expect(response.statusCode).toBe(401);

    // Namespace reset clears carts with the rest of the state.
    const c = await registerUser(api, runA);
    await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers: { ...runA, cookie: c.cookie },
      payload: { productId: "prod_lamp", quantity: 2 },
    });
    await api.inject({
      method: "POST",
      url: "/api/test/reset",
      headers: runA,
      payload: { scenario: "default" },
    });
    response = await api.inject({
      method: "GET",
      url: "/api/cart",
      headers: { ...runA, cookie: c.cookie },
    });
    expect(response.statusCode).toBe(401);
  });
});
