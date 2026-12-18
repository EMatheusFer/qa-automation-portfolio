import { describe, expect, it, vi } from "vitest";
import { AccountApiError, createAccountApi } from "./accountApi";

const USER = {
  id: "usr_1",
  name: "Matheus QA Lead",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer",
};

const ADDRESS = {
  fullName: "Matheus Ferreira",
  addressLine: "Rua das Flores, 123",
  city: "Teresópolis",
  state: "RJ",
  postalCode: "25960-000",
  country: "BR",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("account API client", () => {
  it("PATCHes the profile name with credentials and parses the user", async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ data: { user: USER } }));
    const api = createAccountApi(fetchFn as never, "http://api.test");

    await expect(api.updateProfile("Matheus QA Lead")).resolves.toEqual(USER);
    expect(fetchFn).toHaveBeenCalledWith(
      "http://api.test/api/account/profile",
      expect.objectContaining({
        method: "PATCH",
        credentials: "include",
        body: JSON.stringify({ name: "Matheus QA Lead" }),
      }),
    );
  });

  it("reads null and saved addresses, upserts with PUT and deletes with DELETE", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { address: null } }))
      .mockResolvedValueOnce(jsonResponse({ data: { address: ADDRESS } }))
      .mockResolvedValueOnce(jsonResponse({ data: { address: ADDRESS } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const api = createAccountApi(fetchFn as never, "http://api.test");

    await expect(api.getAddress()).resolves.toBeNull();
    await expect(api.getAddress()).resolves.toEqual(ADDRESS);
    await expect(api.saveAddress(ADDRESS)).resolves.toEqual(ADDRESS);
    await expect(api.deleteAddress()).resolves.toBeUndefined();

    expect(fetchFn.mock.calls.map((call) => [call[0], call[1]?.method])).toEqual([
      ["http://api.test/api/account/address", "GET"],
      ["http://api.test/api/account/address", "GET"],
      ["http://api.test/api/account/address", "PUT"],
      ["http://api.test/api/account/address", "DELETE"],
    ]);
    expect(fetchFn.mock.calls[2]?.[1]?.body).toBe(JSON.stringify(ADDRESS));
  });

  it("surfaces the validation field named by the API", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: 'Invalid or missing value for "state".',
          },
        },
        400,
      ),
    );
    const api = createAccountApi(fetchFn as never, "http://api.test");
    await expect(api.saveAddress(ADDRESS)).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "state",
    });
  });

  it("maps network failure and malformed success payloads honestly", async () => {
    const down = createAccountApi(
      vi.fn(async () => {
        throw new Error("down");
      }) as never,
      "http://api.test",
    );
    await expect(down.getAddress()).rejects.toBeInstanceOf(AccountApiError);
    await expect(down.getAddress()).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });

    const malformed = createAccountApi(
      vi.fn(async () => jsonResponse({ data: { address: { country: "FR" } } })) as never,
      "http://api.test",
    );
    await expect(malformed.getAddress()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
