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
      ["POST", "/api/cart/items/prod_headphones/restore"],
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

  it("resolves out-of-stock when stock hits zero after the item entered the cart", async () => {
    const api = await buildTestApp();
    // Independent data in its own namespace, purged by id at the end.
    const run = { "x-test-run-id": "cart-stock-zeroed" };
    const customer = await registerUser(api, run);
    const customerHeaders = { ...run, cookie: customer.cookie };

    let response = await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers: customerHeaders,
      payload: { productId: "prod_headphones", quantity: 2 },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.cart.items[0]).toMatchObject({
      productId: "prod_headphones",
      quantity: 2,
      availability: "available",
    });
    expect(response.json().data.cart.subtotalCents).toBe(2 * 12999);

    // An admin zeroes the stock while the item sits in the cart.
    counter += 1;
    const adminEmail = `cart-admin-${counter}@example.com`;
    const seeded = await api.inject({
      method: "POST",
      url: "/api/test/users",
      headers: run,
      payload: { name: "Cart Admin", email: adminEmail, password: PASSWORD, role: "admin" },
    });
    expect(seeded.statusCode).toBe(201);
    const adminId = seeded.json().data.user.id as string;
    const login = await api.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: run,
      payload: { email: adminEmail, password: PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    const adminCookie = (login.headers["set-cookie"] as string).split(";")[0] as string;
    response = await api.inject({
      method: "PATCH",
      url: "/api/admin/products/prod_headphones",
      headers: { ...run, cookie: adminCookie },
      payload: { stock: 0 },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.product.stock).toBe(0);

    // The next read resolves against the updated catalog: the line
    // stays visible, leaves the subtotal and counts as unavailable.
    response = await api.inject({ method: "GET", url: "/api/cart", headers: customerHeaders });
    expect(response.statusCode).toBe(200);
    const cart = response.json().data.cart;
    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({
      productId: "prod_headphones",
      quantity: 2,
      stock: 0,
      availability: "out-of-stock",
      lineTotalCents: 0,
    });
    expect(cart.subtotalCents).toBe(0);
    expect(cart.totalQuantity).toBe(2);
    expect(cart.unavailableCount).toBe(1);

    // Purge only this scenario's users, by id, inside its namespace.
    for (const id of [customer.user.id, adminId]) {
      const purge = await api.inject({
        method: "DELETE",
        url: `/api/test/users/${id}`,
        headers: run,
      });
      expect(purge.statusCode).toBe(204);
    }
  });

  it("restores a removed unavailable line exactly as it was (undo)", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    // Out of stock (stock 0), insufficient (qty 5 > stock 3) and
    // not-found lines: `POST /items` rejects or caps all three, so
    // undo goes through restore and must preserve the quantity.
    for (const [productId, quantity, availability] of [
      ["prod_smart_ring", 2, "out-of-stock"],
      ["prod_trail_speaker", 5, "insufficient-stock"],
      ["prod_deleted", 4, "not-found"],
    ] as const) {
      const removed = await api.inject({
        method: "DELETE",
        url: `/api/cart/items/${productId}`,
        headers,
      });
      expect(removed.statusCode).toBe(200);
      const response = await api.inject({
        method: "POST",
        url: `/api/cart/items/${productId}/restore`,
        headers,
        payload: { quantity },
      });
      expect(response.statusCode, productId).toBe(200);
      const item = response
        .json()
        .data.cart.items.find((i: { productId: string }) => i.productId === productId);
      expect(item).toMatchObject({ quantity, availability, lineTotalCents: 0 });
    }

    const invalid = await api.inject({
      method: "POST",
      url: "/api/cart/items/prod_lamp/restore",
      headers,
      payload: { quantity: 0 },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it("accepts lowering a line above stock step by step and re-setting its quantity, still refuses growing it", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };
    const put = (productId: string, quantity: number) =>
      api.inject({
        method: "PUT",
        url: `/api/cart/items/${productId}`,
        headers,
        payload: { quantity },
      });
    const restore = (productId: string, quantity: number) =>
      api.inject({
        method: "POST",
        url: `/api/cart/items/${productId}/restore`,
        headers,
        payload: { quantity },
      });

    // Insufficient: quantity 5, stock 3. Every step down succeeds —
    // including the storefront stepper's old 5 -> 4 emit — until the
    // line is available again; growing past stock still 409s.
    // Re-setting the quantity the line already has is a no-op success
    // (PUT idempotency): a retry must not become a 409.
    await restore("prod_trail_speaker", 5);
    let response = await put("prod_trail_speaker", 5);
    expect(response.statusCode).toBe(200);
    expect(response.json().data.cart.items[0]).toMatchObject({
      quantity: 5,
      availability: "insufficient-stock",
    });
    response = await put("prod_trail_speaker", 4);
    expect(response.statusCode).toBe(200);
    expect(response.json().data.cart.items[0]).toMatchObject({
      quantity: 4,
      availability: "insufficient-stock",
    });
    response = await put("prod_trail_speaker", 3);
    expect(response.json().data.cart.items[0]).toMatchObject({
      quantity: 3,
      availability: "available",
    });
    response = await put("prod_trail_speaker", 4);
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("INSUFFICIENT_STOCK");

    // Out of stock and not-found lines can also be lowered, never grown;
    // re-setting their current quantity succeeds too.
    await restore("prod_smart_ring", 3);
    response = await put("prod_smart_ring", 3);
    expect(response.statusCode).toBe(200);
    response = await put("prod_smart_ring", 2);
    expect(response.statusCode).toBe(200);
    expect(
      response
        .json()
        .data.cart.items.find((i: { productId: string }) => i.productId === "prod_smart_ring"),
    ).toMatchObject({ quantity: 2, availability: "out-of-stock" });
    response = await put("prod_smart_ring", 3);
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("OUT_OF_STOCK");

    await restore("prod_deleted", 3);
    response = await put("prod_deleted", 3);
    expect(response.statusCode).toBe(200);
    response = await put("prod_deleted", 2);
    expect(response.statusCode).toBe(200);
    response = await put("prod_deleted", 3);
    expect(response.statusCode).toBe(404);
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
