import { describe, expect, it, vi } from "vitest";
import { createCartApi } from "./cartApi";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const cartBody = {
  data: {
    cart: {
      items: [
        {
          productId: "prod_headphones",
          slug: "aurora-wireless-headphones",
          name: { en: "Aurora Wireless Headphones", "pt-BR": "Fone sem fio Aurora" },
          priceCents: 12999,
          currency: "USD",
          quantity: 2,
          stock: 24,
          availability: "available",
          lineTotalCents: 25998,
        },
      ],
      subtotalCents: 25998,
      totalQuantity: 2,
      unavailableCount: 0,
    },
  },
};

describe("cartApi", () => {
  it("merges guest items with credentials and only ids/quantities", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, cartBody));
    const api = createCartApi(fetchFn as unknown as typeof fetch, "http://api.test");
    const lines = await api.merge([
      { productId: "prod_headphones", slug: "aurora-wireless-headphones", quantity: 2 },
    ]);
    expect(lines).toHaveLength(1);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/api/cart/merge");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ productId: "prod_headphones", quantity: 2 }],
    });
  });

  it("restores a removed line through the restore endpoint, quantity untouched", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, cartBody));
    const api = createCartApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await api.restore("prod_smart_ring", 5);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/api/cart/items/prod_smart_ring/restore");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ quantity: 5 });
  });

  it("sends no JSON content type on bodyless requests", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, cartBody));
    const api = createCartApi(fetchFn as unknown as typeof fetch, "http://api.test");
    await api.remove("prod_headphones");
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.method).toBe("DELETE");
    expect(init.headers).toBeUndefined();
  });

  it("maps HTTP and network failures to typed errors", async () => {
    const conflict = createCartApi(
      (async () =>
        jsonResponse(409, { error: { code: "OUT_OF_STOCK", message: "Out." } })) as typeof fetch,
      "http://api.test",
    );
    await expect(conflict.add("prod_smart_ring", 1)).rejects.toMatchObject({
      status: 409,
      code: "OUT_OF_STOCK",
      isNetworkError: false,
    });
    const down = createCartApi(
      (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      "http://api.test",
    );
    await expect(down.get()).rejects.toMatchObject({ status: 0, isNetworkError: true });
  });

  it("rejects malformed cart payloads", async () => {
    const api = createCartApi(
      (async () =>
        jsonResponse(200, { data: { cart: { items: [{ productId: 1 }] } } })) as typeof fetch,
      "http://api.test",
    );
    await expect(api.get()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
