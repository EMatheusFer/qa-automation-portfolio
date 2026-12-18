import { describe, expect, it, vi } from "vitest";
import { createOrderApi, shippingForSubtotal } from "./orderApi";
import { toCheckoutPayload } from "./validation";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const orderBody = {
  data: {
    order: {
      id: "ord_1",
      orderNumber: 1001,
      status: "confirmed",
      items: [],
      subtotalCents: 11998,
      shippingCents: 0,
      totalCents: 11998,
      currency: "USD",
      shippingAddress: { fullName: "Matheus" },
      payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
      createdAt: "2026-12-16T22:00:00.000Z",
    },
  },
};

describe("orderApi", () => {
  it("creates an order with the idempotency key and credentials", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(201, orderBody));
    const api = createOrderApi(fetchFn as unknown as typeof fetch, "http://api.test");
    const payload = toCheckoutPayload({
      fullName: "Matheus Ferreira",
      email: "matheus@example.com",
      addressLine: "Rua das Flores, 123",
      addressLine2: "",
      city: "Teresópolis",
      state: "RJ",
      postalCode: "25960-000",
      country: "BR",
      cardNumber: "4242 4242 4242 4242",
      cardExpiry: "12/30",
      cardCvc: "123",
    });
    const order = await api.create(payload, "checkout-test-1");
    expect(order.id).toBe("ord_1");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/api/orders");
    expect(init.credentials).toBe("include");
    expect((init.headers as Record<string, string>)["idempotency-key"]).toBe("checkout-test-1");
    expect(init.body as string).not.toContain("4242424242424242");
  });

  it("maps cart conflicts and network failures to typed errors", async () => {
    const conflict = createOrderApi(
      (async () =>
        jsonResponse(409, {
          error: { code: "CART_HAS_UNAVAILABLE", message: "Unavailable." },
        })) as typeof fetch,
      "http://api.test",
    );
    await expect(conflict.list()).rejects.toMatchObject({
      status: 409,
      code: "CART_HAS_UNAVAILABLE",
    });
    const down = createOrderApi(
      (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      "http://api.test",
    );
    await expect(down.get("ord_1")).rejects.toMatchObject({ status: 0, isNetworkError: true });
  });

  it("mirrors the API shipping rule", () => {
    expect(shippingForSubtotal(7499)).toBe(799);
    expect(shippingForSubtotal(7500)).toBe(0);
  });
});
