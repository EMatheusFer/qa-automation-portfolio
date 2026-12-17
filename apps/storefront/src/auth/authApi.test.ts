import { describe, expect, it, vi } from "vitest";
import { AuthApiError, createAuthApi } from "./authApi";

const USER = {
  id: "user_1",
  name: "Matheus",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer",
};

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function apiWith(fetchFn: typeof fetch) {
  return createAuthApi(fetchFn, "http://api.test");
}

describe("authApi", () => {
  it("registers with credentials included and returns the signed-in user", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(201, { data: { user: USER } }));
    const api = apiWith(fetchFn as unknown as typeof fetch);

    const user = await api.register({
      name: "Matheus",
      email: "matheus@example.com",
      password: "correct-horse",
    });

    expect(user).toEqual(USER);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api.test/api/auth/register");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "Matheus",
      email: "matheus@example.com",
      password: "correct-horse",
    });
  });

  it("maps the duplicate-email 409 to a typed error", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(409, {
        error: {
          code: "EMAIL_ALREADY_REGISTERED",
          message: "An account with this email already exists.",
        },
      }),
    );
    const api = apiWith(fetchFn as unknown as typeof fetch);

    await expect(
      api.register({ name: "Other", email: "matheus@example.com", password: "correct-horse" }),
    ).rejects.toMatchObject({ status: 409, code: "EMAIL_ALREADY_REGISTERED" });
  });

  it("exposes the offending field on validation errors", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(400, {
        error: { code: "VALIDATION_ERROR", message: 'Invalid or missing value for "email".' },
      }),
    );
    const api = apiWith(fetchFn as unknown as typeof fetch);
    await expect(api.forgotPassword("a@b.c")).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      field: "email",
    });
  });

  it("reads Retry-After on the login lockout 429", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(
        429,
        { error: { code: "TOO_MANY_ATTEMPTS", message: "Too many failed login attempts." } },
        { "retry-after": "900" },
      ),
    );
    const api = apiWith(fetchFn as unknown as typeof fetch);

    const error = await api
      .login({ email: "matheus@example.com", password: "wrong-password", rememberMe: false })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AuthApiError);
    expect(error).toMatchObject({ status: 429, code: "TOO_MANY_ATTEMPTS", retryAfterSeconds: 900 });
  });

  it("treats me() 401 as a visitor, not a failure", async () => {
    const fetchFn = vi.fn(async () =>
      jsonResponse(401, { error: { code: "UNAUTHORIZED", message: "Authentication required." } }),
    );
    const api = apiWith(fetchFn as unknown as typeof fetch);
    await expect(api.me()).resolves.toBeNull();
  });

  it("never simulates a session when the API is unreachable", async () => {
    const fetchFn = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const api = apiWith(fetchFn as unknown as typeof fetch);

    await expect(api.me()).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
    await expect(
      api.login({ email: "matheus@example.com", password: "correct-horse", rememberMe: true }),
    ).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("accepts the 204 logout and posts forgot/reset bodies", async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { message: "token created" } }))
      .mockResolvedValueOnce(jsonResponse(200, { data: { message: "Password has been reset." } }));
    const api = apiWith(fetchFn as unknown as typeof fetch);

    await expect(api.logout()).resolves.toBeUndefined();
    await expect(api.forgotPassword("matheus@example.com")).resolves.toBeUndefined();
    await expect(
      api.resetPassword({ token: "reset-token", password: "new-password-123" }),
    ).resolves.toBeUndefined();

    const urls = fetchFn.mock.calls.map((call) => (call as unknown as [string])[0]);
    expect(urls).toEqual([
      "http://api.test/api/auth/logout",
      "http://api.test/api/auth/password/forgot",
      "http://api.test/api/auth/password/reset",
    ]);
  });

  it("rejects a malformed success payload instead of inventing a user", async () => {
    const fetchFn = vi.fn(async () => jsonResponse(200, { data: { user: { id: 42 } } }));
    const api = apiWith(fetchFn as unknown as typeof fetch);
    await expect(api.me()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  });
});
