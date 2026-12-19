import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { computeOrderTotals, OrderStore } from "../src/orders.js";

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

describe("order listing order (unit)", () => {
  it("breaks createdAt ties by descending orderNumber", () => {
    const store = new OrderStore();
    const now = Date.parse("2026-12-16T12:00:00.000Z");
    const create = (at: number) =>
      store.create({
        userId: "user_1",
        items: [],
        totals: computeOrderTotals(0),
        shippingAddress: CHECKOUT.shippingAddress,
        payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
        now: at,
      });

    // #1001 has the newest timestamp; #1002 and #1003 share the exact
    // same `now`, so their relative order can only come from the
    // orderNumber tie-break, never from the wall clock.
    create(now + 1000);
    const tiedFirst = create(now);
    const tiedSecond = create(now);
    expect(tiedFirst.createdAt).toBe(tiedSecond.createdAt);

    expect(store.listFor("user_1").map((order) => order.orderNumber)).toEqual([1001, 1003, 1002]);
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

  it("assigns sequential customer order numbers per namespace, keeping the internal id", async () => {
    // Fixed injected clock: both orders share one createdAt, so the
    // newest-first list assertion below is deterministic (orderNumber
    // tie-break) instead of depending on wall-clock milliseconds.
    const api = await buildTestApp(() => Date.parse("2026-12-16T12:00:00.000Z"));
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    async function placeOrder(extraHeaders: Record<string, string> = {}) {
      await addToCart(api, { ...headers, ...extraHeaders }, "prod_lamp", 1);
      const response = await api.inject({
        method: "POST",
        url: "/api/orders",
        headers: { ...headers, ...extraHeaders },
        payload: CHECKOUT,
      });
      expect(response.statusCode).toBe(201);
      return response.json().data.order;
    }

    const first = await placeOrder();
    const second = await placeOrder();
    // Friendly sequential numbers; the internal id contract is unchanged.
    expect(first.orderNumber).toBe(1001);
    expect(second.orderNumber).toBe(1002);
    expect(first.id).toMatch(/^ord_/);
    expect(second.id).toMatch(/^ord_/);
    expect(first.id).not.toBe(second.id);
    expect(first.createdAt).toBe(second.createdAt);

    // List (newest first, orderNumber tie-break on equal createdAt)
    // and detail carry the same number.
    const list = await api.inject({ method: "GET", url: "/api/orders", headers });
    expect(list.json().data.orders.map((o: { orderNumber: number }) => o.orderNumber)).toEqual([
      1002, 1001,
    ]);
    const detail = await api.inject({ method: "GET", url: `/api/orders/${first.id}`, headers });
    expect(detail.json().data.order.orderNumber).toBe(1001);

    // Another test-run namespace numbers independently from 1001.
    const other = await registerUser(api, { "x-test-run-id": "orders-numbering" });
    await addToCart(
      api,
      { cookie: other.cookie, "x-test-run-id": "orders-numbering" },
      "prod_lamp",
      1,
    );
    const otherOrder = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie: other.cookie, "x-test-run-id": "orders-numbering" },
      payload: CHECKOUT,
    });
    expect(otherOrder.json().data.order.orderNumber).toBe(1001);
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

  it("rejects a checkout country outside the eight-country list, naming the leaf field", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    await addToCart(api, { cookie }, "prod_lamp", 1);
    // "FR" is a real two-letter code, just not one of the eight
    // checkout countries (US/BR/PT/ES/DE/GB/CA/AU) the address rule
    // allows; the error names the leaf field inside shippingAddress,
    // never the parent object, so a form can highlight the control.
    const response = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie },
      payload: {
        ...CHECKOUT,
        shippingAddress: { ...CHECKOUT.shippingAddress, country: "FR" },
      },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toEqual({
      code: "VALIDATION_ERROR",
      message: 'Invalid or missing value for "country".',
    });
    // The refused checkout left the cart (and stock) untouched.
    const cart = await api.inject({ method: "GET", url: "/api/cart", headers: { cookie } });
    expect(cart.json().data.cart.items).toHaveLength(1);
  });

  it("rejects a malformed checkout postal code, naming the leaf field", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    await addToCart(api, { cookie }, "prod_lamp", 1);
    // Postal shape: 3-20 chars, letters/digits/spaces/hyphens,
    // starting alphanumeric. Both a symbol-only value and a too-short
    // one fail, and the error names postalCode, not shippingAddress.
    for (const postalCode of ["!!", "12"]) {
      const response = await api.inject({
        method: "POST",
        url: "/api/orders",
        headers: { cookie },
        payload: {
          ...CHECKOUT,
          shippingAddress: { ...CHECKOUT.shippingAddress, postalCode },
        },
      });
      expect(response.statusCode, postalCode).toBe(400);
      expect(response.json().error, postalCode).toEqual({
        code: "VALIDATION_ERROR",
        message: 'Invalid or missing value for "postalCode".',
      });
    }
    const cart = await api.inject({ method: "GET", url: "/api/cart", headers: { cookie } });
    expect(cart.json().data.cart.items).toHaveLength(1);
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

  it("refuses a reused idempotency key for a different purchase with 409", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie, "idempotency-key": "checkout-attempt-reused" };
    await addToCart(api, { cookie }, "prod_lamp", 1);
    const first = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(first.statusCode).toBe(201);

    // Same key, different shipping address (cart already cleared by the
    // first checkout): not the same purchase, so no fake success.
    const differentAddress = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: {
        ...CHECKOUT,
        shippingAddress: { ...CHECKOUT.shippingAddress, addressLine: "Outra Rua, 999" },
      },
    });
    expect(differentAddress.statusCode).toBe(409);
    expect(differentAddress.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");

    // Same key and payload, but the cart was refilled with a different
    // purchase: also a conflict, and the new cart/stock stay untouched.
    await addToCart(api, { cookie }, "prod_lamp", 2);
    const differentCart = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: CHECKOUT,
    });
    expect(differentCart.statusCode).toBe(409);
    expect(differentCart.json().error.code).toBe("IDEMPOTENCY_KEY_REUSED");
    const cart = await api.inject({ method: "GET", url: "/api/cart", headers: { cookie } });
    expect(cart.json().data.cart.items).toHaveLength(1);
    expect(cart.json().data.cart.items[0].quantity).toBe(2);
    const lamp = await api.inject({ method: "GET", url: "/api/products/prod_lamp" });
    expect(lamp.json().data.stock).toBe(41);
    const orders = await api.inject({ method: "GET", url: "/api/orders", headers: { cookie } });
    expect(orders.json().data.orders).toHaveLength(1);

    // A new key is a new checkout: the refilled cart buys normally.
    const second = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie, "idempotency-key": "checkout-attempt-second" },
      payload: CHECKOUT,
    });
    expect(second.statusCode).toBe(201);
    expect(second.json().data.order.id).not.toBe(first.json().data.order.id);
  });

  it("does not burn the idempotency key on a refused checkout, nor leak it across users", async () => {
    const api = await buildTestApp();
    const a = await registerUser(api);
    const b = await registerUser(api);
    const key = "checkout-attempt-shared-key";

    // Validation failure first: the key must still work afterwards.
    await addToCart(api, { cookie: a.cookie }, "prod_lamp", 1);
    const refused = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie: a.cookie, "idempotency-key": key },
      payload: { ...CHECKOUT, payment: { ...CHECKOUT.payment, last4: "42" } },
    });
    expect(refused.statusCode).toBe(400);
    const created = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie: a.cookie, "idempotency-key": key },
      payload: CHECKOUT,
    });
    expect(created.statusCode).toBe(201);

    // The same key under another user is that user's own checkout,
    // never a window into the first user's order.
    await addToCart(api, { cookie: b.cookie }, "prod_lamp", 1);
    const otherUser = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers: { cookie: b.cookie, "idempotency-key": key },
      payload: CHECKOUT,
    });
    expect(otherUser.statusCode).toBe(201);
    expect(otherUser.json().data.order.id).not.toBe(created.json().data.order.id);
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
