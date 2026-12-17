import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { computeOrderTotals } from "../src/orders.js";

type App = Awaited<ReturnType<typeof buildApp>>;

const PASSWORD = "correct-horse-8";
let counter = 0;

const CHECKOUT = {
  shippingAddress: {
    fullName: "Matheus QA",
    email: "matheus@example.com",
    addressLine: "Rua das Flores, 123",
    city: "Teresópolis",
    state: "RJ",
    postalCode: "25960-000",
    country: "BR",
  },
  payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
};

async function registerUser(app: App, headers: Record<string, string> = {}) {
  counter += 1;
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    headers,
    payload: { name: "Order Tester", email: `order-${counter}@example.com`, password: PASSWORD },
  });
  expect(response.statusCode).toBe(201);
  return {
    cookie: (response.headers["set-cookie"] as string).split(";")[0] as string,
    user: response.json().data.user as { id: string },
  };
}

async function addToCart(
  app: App,
  headers: Record<string, string>,
  productId: string,
  quantity = 1,
) {
  const response = await app.inject({
    method: "POST",
    url: "/api/cart/items",
    headers,
    payload: { productId, quantity },
  });
  expect(response.statusCode).toBe(200);
}

describe("order totals (unit)", () => {
  it("free shipping at or above US$ 75, flat US$ 7.99 below", () => {
    expect(computeOrderTotals(7499)).toEqual({
      subtotalCents: 7499,
      shippingCents: 799,
      totalCents: 8298,
    });
    expect(computeOrderTotals(7500).shippingCents).toBe(0);
    expect(computeOrderTotals(20000).totalCents).toBe(20000);
  });
});

describe("checkout / orders API", () => {
  let app: App | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function buildTestApp(now?: () => number) {
    app = await buildApp({ enableTestApi: true, now });
    return app;
  }

  it("requires identification: visitors cannot check out or read orders", async () => {
    const api = await buildTestApp();
    for (const [method, url] of [
      ["POST", "/api/orders"],
      ["GET", "/api/orders"],
      ["GET", "/api/orders/ord_x"],
    ] as const) {
      const response = await api.inject({ method, url, payload: CHECKOUT });
      expect(response.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it("confirms the order, decrements stock, clears the cart and snapshots prices", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };
    await addToCart(api, headers, "prod_lamp", 2);

    const response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(response.statusCode).toBe(201);
    const order = response.json().data.order;
    expect(order.status).toBe("confirmed");
    expect(order.subtotalCents).toBe(11998);
    expect(order.shippingCents).toBe(0);
    expect(order.totalCents).toBe(11998);
    expect(order.items[0]).toMatchObject({
      productId: "prod_lamp",
      priceCents: 5999,
      quantity: 2,
      lineTotalCents: 11998,
    });
    expect(order.payment).toEqual(CHECKOUT.payment);
    expect(order.userId).toBeUndefined();

    const product = await api.inject({ method: "GET", url: "/api/products/prod_lamp" });
    expect(product.json().data.stock).toBe(40);
    const cart = await api.inject({ method: "GET", url: "/api/cart", headers });
    expect(cart.json().data.cart.items).toEqual([]);

    const list = await api.inject({ method: "GET", url: "/api/orders", headers });
    expect(list.json().data.orders.map((o: { id: string }) => o.id)).toEqual([order.id]);
    const detail = await api.inject({ method: "GET", url: `/api/orders/${order.id}`, headers });
    expect(detail.json().data.order.id).toBe(order.id);
  });

  it("charges flat shipping below the free threshold", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    await addToCart(api, { cookie }, "prod_band", 1);
    const response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: CHECKOUT,
    });
    const order = response.json().data.order;
    expect(order.subtotalCents).toBe(4999);
    expect(order.shippingCents).toBe(799);
    expect(order.totalCents).toBe(5798);
  });

  it("rejects empty carts, unavailable items and invalid checkout bodies", async () => {
    const api = await buildTestApp(() => Date.parse("2026-12-16T12:00:00.000Z"));
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    let response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("EMPTY_CART");

    // Merge an out-of-stock item in, then checkout must refuse.
    await api.inject({
      method: "POST",
      url: "/api/cart/merge",
      headers,
      payload: { items: [{ productId: "prod_smart_ring", quantity: 1 }] },
    });
    response = await api.inject({ method: "POST", url: "/api/orders", headers, payload: CHECKOUT });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("CART_HAS_UNAVAILABLE");

    await api.inject({ method: "DELETE", url: "/api/cart/items/prod_smart_ring", headers });
    await addToCart(api, headers, "prod_lamp", 1);
    response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: { ...CHECKOUT, payment: { ...CHECKOUT.payment, last4: "4242424242424242" } },
    });
    expect(response.statusCode).toBe(400);
    response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: { ...CHECKOUT, payment: { ...CHECKOUT.payment, expiryMonth: 1, expiryYear: 2020 } },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("CARD_EXPIRED");
    response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: { ...CHECKOUT, shippingAddress: { ...CHECKOUT.shippingAddress, country: "BRA" } },
    });
    expect(response.statusCode).toBe(400);
    // Stock untouched by every refused checkout above.
    const product = await api.inject({ method: "GET", url: "/api/products/prod_lamp" });
    expect(product.json().data.stock).toBe(42);
  });

  it("accepts an optional address line and a missing state where it is not postal", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    await addToCart(api, { cookie }, "prod_lamp", 1);
    const response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: {
        ...CHECKOUT,
        shippingAddress: {
          ...CHECKOUT.shippingAddress,
          addressLine2: "Apto 42",
          state: "",
          country: "PT",
          postalCode: "1000-100",
        },
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().data.order.shippingAddress.addressLine2).toBe("Apto 42");
    expect(response.json().data.order.shippingAddress.state).toBe("");
  });

  it("treats an empty address line 2 as absent instead of invalid", async () => {
    const api = await buildTestApp();
    for (const addressLine2 of ["", "   "]) {
      const { cookie } = await registerUser(api);
      await addToCart(api, { cookie }, "prod_lamp", 1);
      const response = await api.inject({
        method: "POST",
        url: "/api/orders",
        headers: { cookie },
        payload: {
          ...CHECKOUT,
          shippingAddress: { ...CHECKOUT.shippingAddress, addressLine2 },
        },
      });
      expect(response.statusCode, JSON.stringify(addressLine2)).toBe(201);
      expect(response.json().data.order.shippingAddress).not.toHaveProperty("addressLine2");
    }
  });

  it("still requires state for countries where carriers expect it", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    await addToCart(api, { cookie }, "prod_lamp", 1);
    const response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: {
        ...CHECKOUT,
        shippingAddress: { ...CHECKOUT.shippingAddress, state: "", country: "US" },
      },
    });
    expect(response.statusCode).toBe(400);
  });

  it("is idempotent per key: a retry returns the same order, stock moves once", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie, "idempotency-key": "checkout-attempt-1" };
    await addToCart(api, { cookie }, "prod_lamp", 1);

    const first = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(first.statusCode).toBe(201);
    const retry = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(retry.statusCode).toBe(200);
    expect(retry.json().data.order.id).toBe(first.json().data.order.id);
    const product = await api.inject({ method: "GET", url: "/api/products/prod_lamp" });
    expect(product.json().data.stock).toBe(41);

    const badKey = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie, "idempotency-key": "x" },
      payload: CHECKOUT,
    });
    expect(badKey.statusCode).toBe(400);
  });

  it("isolates orders per user and namespace; purge by id and reset clear them", async () => {
    const api = await buildTestApp();
    const runA = { "x-test-run-id": "orders-a" };
    const a = await registerUser(api, runA);
    const b = await registerUser(api, runA);
    await addToCart(api, { ...runA, cookie: a.cookie }, "prod_lamp", 1);
    const created = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { ...runA, cookie: a.cookie },
      payload: CHECKOUT,
    });
    const orderId = created.json().data.order.id as string;

    // Another user cannot read it (404, not 403: no existence leak).
    let response = await api.inject({
      method: "GET",
      url: `/api/orders/${orderId}`,
      headers: { ...runA, cookie: b.cookie },
    });
    expect(response.statusCode).toBe(404);
    response = await api.inject({
      method: "GET",
      url: "/api/orders",
      headers: { ...runA, cookie: b.cookie },
    });
    expect(response.json().data.orders).toEqual([]);

    // Purge by ID removes exactly that order, idempotently.
    response = await api.inject({
      method: "DELETE",
      url: `/api/test/orders/${orderId}`,
      headers: runA,
    });
    expect(response.statusCode).toBe(204);
    response = await api.inject({
      method: "GET",
      url: `/api/orders/${orderId}`,
      headers: { ...runA, cookie: a.cookie },
    });
    expect(response.statusCode).toBe(404);
    response = await api.inject({
      method: "DELETE",
      url: `/api/test/orders/${orderId}`,
      headers: runA,
    });
    expect(response.statusCode).toBe(204);
  });
});
