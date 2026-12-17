import { describe, expect, it, vi } from "vitest";
import { createAdminApi, type AdminProductInput } from "./adminApi";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const INPUT: AdminProductInput = {
  slug: "nebula-desk-clock",
  name: { en: "Nebula Desk Clock", "pt-BR": "Relógio de mesa Nebula" },
  description: { en: "A quiet desk clock.", "pt-BR": "Um relógio silencioso." },
  category: "home",
  priceCents: 4599,
  stock: 12,
  rating: 4.4,
};

describe("adminApi", () => {
  it("creates with credentials and maps slug conflicts", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(201, { data: { product: { id: "prod_nebula_desk_clock", ...INPUT } } }),
    );
    const api = createAdminApi(fetchFn as unknown as typeof fetch, "http://api.test");
    const product = await api.create(INPUT);
    expect(product.id).toBe("prod_nebula_desk_clock");
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.credentials).toBe("include");

    const conflict = createAdminApi(
      (async () =>
        jsonResponse(409, {
          error: { code: "SLUG_ALREADY_EXISTS", message: "Taken." },
        })) as typeof fetch,
      "http://api.test",
    );
    await expect(conflict.create(INPUT)).rejects.toMatchObject({
      status: 409,
      code: "SLUG_ALREADY_EXISTS",
    });
  });

  it("maps forbidden and network failures", async () => {
    const forbidden = createAdminApi(
      (async () =>
        jsonResponse(403, { error: { code: "FORBIDDEN", message: "No." } })) as typeof fetch,
      "http://api.test",
    );
    await expect(forbidden.list()).rejects.toMatchObject({ status: 403, code: "FORBIDDEN" });
    const down = createAdminApi(
      (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      "http://api.test",
    );
    await expect(down.remove("prod_x")).rejects.toMatchObject({
      status: 0,
      isNetworkError: true,
    });
  });
});
