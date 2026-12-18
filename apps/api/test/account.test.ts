import { afterEach, describe, expect, it } from "vitest";
import { AccountAddressStore } from "../src/account.js";
import { buildApp } from "../src/app.js";

type App = Awaited<ReturnType<typeof buildApp>>;

const PASSWORD = "correct-horse-8";
let counter = 0;

const ADDRESS = {
  fullName: "Matheus Ferreira",
  addressLine: "Rua das Flores, 123",
  addressLine2: "Apto 42",
  city: "Teresópolis",
  state: "RJ",
  postalCode: "25960-000",
  country: "BR",
};

async function registerUser(
  app: App,
  headers: Record<string, string> = {},
  name = "Original Name",
) {
  counter += 1;
  const email = `account-${counter}@example.com`;
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    headers,
    payload: { name, email, password: PASSWORD },
  });
  expect(response.statusCode).toBe(201);
  return {
    cookie: String(response.headers["set-cookie"]).split(";")[0] as string,
    user: response.json().data.user as { id: string; name: string; email: string },
  };
}

describe("saved address store (unit)", () => {
  it("upserts one address per user, deletes idempotently and returns copies", () => {
    const store = new AccountAddressStore();
    expect(store.get("usr_1")).toBeNull();
    const saved = store.put("usr_1", ADDRESS);
    saved.city = "Mutated";
    expect(store.get("usr_1")?.city).toBe("Teresópolis");
    store.put("usr_1", { ...ADDRESS, city: "Petrópolis" });
    expect(store.get("usr_1")?.city).toBe("Petrópolis");
    store.delete("usr_1");
    store.delete("usr_1");
    expect(store.get("usr_1")).toBeNull();
  });
});

describe("account profile and saved address API", () => {
  let app: App | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function buildTestApp() {
    app = await buildApp({ enableTestApi: true });
    return app;
  }

  it("requires a session for profile and every address operation", async () => {
    const api = await buildTestApp();
    for (const [method, url, payload] of [
      ["PATCH", "/api/account/profile", { name: "New Name" }],
      ["GET", "/api/account/address", undefined],
      ["PUT", "/api/account/address", ADDRESS],
      ["DELETE", "/api/account/address", undefined],
    ] as const) {
      const response = await api.inject({ method, url, payload });
      expect(response.statusCode, `${method} ${url}`).toBe(401);
      expect(response.json().error.code).toBe("UNAUTHORIZED");
    }
  });

  it("renames only the session user, trims, and reflects it in /api/auth/me", async () => {
    const api = await buildTestApp();
    const first = await registerUser(api);
    const second = await registerUser(api, {}, "Second User");

    const response = await api.inject({
      method: "PATCH",
      url: "/api/account/profile",
      headers: { cookie: first.cookie },
      payload: { name: "  Matheus QA Lead  " },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.user).toMatchObject({
      id: first.user.id,
      name: "Matheus QA Lead",
      email: first.user.email,
    });

    const me = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: first.cookie },
    });
    expect(me.json().data.user.name).toBe("Matheus QA Lead");
    const otherMe = await api.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: second.cookie },
    });
    expect(otherMe.json().data.user.name).toBe("Second User");
  });

  it("validates profile name like registration and names the field", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    for (const payload of [
      { name: "   " },
      { name: "x".repeat(101) },
      {},
      { name: 42 },
      { name: "Ok", email: "x@example.com" },
    ]) {
      const response = await api.inject({
        method: "PATCH",
        url: "/api/account/profile",
        headers: { cookie },
        payload,
      });
      expect(response.statusCode, JSON.stringify(payload)).toBe(400);
      expect(response.json().error.code).toBe("VALIDATION_ERROR");
      expect(response.json().error.message).toMatch(/"(name|email)"/);
    }
    const boundary = await api.inject({
      method: "PATCH",
      url: "/api/account/profile",
      headers: { cookie },
      payload: { name: "x".repeat(100) },
    });
    expect(boundary.statusCode).toBe(200);
  });

  it("starts empty, upserts, replaces and deletes idempotently", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };

    const empty = await api.inject({ method: "GET", url: "/api/account/address", headers });
    expect(empty.statusCode).toBe(200);
    expect(empty.json()).toEqual({ data: { address: null } });

    const created = await api.inject({
      method: "PUT",
      url: "/api/account/address",
      headers,
      payload: { ...ADDRESS, fullName: "  Matheus Ferreira  ", addressLine2: "  " },
    });
    expect(created.statusCode).toBe(200);
    expect(created.json().data.address).toEqual({
      fullName: "Matheus Ferreira",
      addressLine: ADDRESS.addressLine,
      city: ADDRESS.city,
      state: ADDRESS.state,
      postalCode: ADDRESS.postalCode,
      country: "BR",
    });

    const replaced = await api.inject({
      method: "PUT",
      url: "/api/account/address",
      headers,
      payload: { ...ADDRESS, city: "Petrópolis", country: "br" },
    });
    expect(replaced.json().data.address.city).toBe("Petrópolis");
    expect(replaced.json().data.address.country).toBe("BR");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const deleted = await api.inject({ method: "DELETE", url: "/api/account/address", headers });
      expect(deleted.statusCode).toBe(204);
      expect(deleted.body).toBe("");
    }
    const after = await api.inject({ method: "GET", url: "/api/account/address", headers });
    expect(after.json().data.address).toBeNull();
  });

  it("applies checkout address rules and names the offending field", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };
    const cases: Array<[Record<string, unknown>, string]> = [
      [{ ...ADDRESS, fullName: " " }, "fullName"],
      [{ ...ADDRESS, fullName: "x".repeat(101) }, "fullName"],
      [{ ...ADDRESS, addressLine: "" }, "addressLine"],
      [{ ...ADDRESS, addressLine2: "x".repeat(201) }, "addressLine2"],
      [{ ...ADDRESS, city: "" }, "city"],
      [{ ...ADDRESS, state: "" }, "state"],
      [{ ...ADDRESS, postalCode: "!!" }, "postalCode"],
      [{ ...ADDRESS, country: "FR" }, "country"],
      [{ ...ADDRESS, email: "extra@example.com" }, "email"],
    ];
    for (const [payload, field] of cases) {
      const response = await api.inject({
        method: "PUT",
        url: "/api/account/address",
        headers,
        payload,
      });
      expect(response.statusCode, field).toBe(400);
      expect(response.json().error).toEqual({
        code: "VALIDATION_ERROR",
        message: `Invalid or missing value for "${field}".`,
      });
    }

    for (const country of ["PT", "ES", "DE", "GB"]) {
      const response = await api.inject({
        method: "PUT",
        url: "/api/account/address",
        headers,
        payload: { ...ADDRESS, country, state: "", postalCode: "1000-100" },
      });
      expect(response.statusCode, country).toBe(200);
      expect(response.json().data.address.state).toBe("");
    }
    for (const country of ["US", "BR", "CA", "AU"]) {
      const response = await api.inject({
        method: "PUT",
        url: "/api/account/address",
        headers,
        payload: { ...ADDRESS, country, state: "" },
      });
      expect(response.statusCode, country).toBe(400);
      expect(response.json().error.message).toContain('"state"');
    }
  });

  it("isolates addresses by user and by x-test-run-id namespace", async () => {
    const api = await buildTestApp();
    const first = await registerUser(api);
    const second = await registerUser(api);
    await api.inject({
      method: "PUT",
      url: "/api/account/address",
      headers: { cookie: first.cookie },
      payload: ADDRESS,
    });

    const otherUser = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { cookie: second.cookie },
    });
    expect(otherUser.json().data.address).toBeNull();

    // Same cookie, different namespace: the session itself does not
    // exist there, so nothing leaks across test runs.
    const otherNamespace = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { cookie: first.cookie, "x-test-run-id": "account-isolated" },
    });
    expect(otherNamespace.statusCode).toBe(401);

    const namespaced = await registerUser(api, { "x-test-run-id": "account-isolated" });
    await api.inject({
      method: "PUT",
      url: "/api/account/address",
      headers: { cookie: namespaced.cookie, "x-test-run-id": "account-isolated" },
      payload: { ...ADDRESS, city: "Namespace City" },
    });
    const stillOriginal = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { cookie: first.cookie },
    });
    expect(stillOriginal.json().data.address.city).toBe("Teresópolis");
  });

  it("disappears on namespace reset and on purge of that user only", async () => {
    const api = await buildTestApp();
    const ns = { "x-test-run-id": "account-reset" };
    const first = await registerUser(api, ns);
    const second = await registerUser(api, ns);
    for (const user of [first, second]) {
      await api.inject({
        method: "PUT",
        url: "/api/account/address",
        headers: { ...ns, cookie: user.cookie },
        payload: ADDRESS,
      });
    }

    const purge = await api.inject({
      method: "DELETE",
      url: `/api/test/users/${first.user.id}`,
      headers: ns,
    });
    expect(purge.statusCode).toBe(204);
    const survivor = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { ...ns, cookie: second.cookie },
    });
    expect(survivor.json().data.address.city).toBe("Teresópolis");

    // Re-registering the purged email must not resurrect the address.
    const recreated = await api.inject({
      method: "POST",
      url: "/api/auth/register",
      headers: ns,
      payload: { name: "Recreated", email: first.user.email, password: PASSWORD },
    });
    expect(recreated.statusCode).toBe(201);
    const recreatedCookie = String(recreated.headers["set-cookie"]).split(";")[0] as string;
    const recreatedAddress = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { ...ns, cookie: recreatedCookie },
    });
    expect(recreatedAddress.json().data.address).toBeNull();

    await api.inject({ method: "POST", url: "/api/test/reset", headers: ns, payload: {} });
    const afterReset = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { ...ns, cookie: second.cookie },
    });
    expect(afterReset.statusCode).toBe(401);
    const fresh = await registerUser(api, ns);
    const freshAddress = await api.inject({
      method: "GET",
      url: "/api/account/address",
      headers: { ...ns, cookie: fresh.cookie },
    });
    expect(freshAddress.json().data.address).toBeNull();
  });

  it("checkout does not save an address, and saved-address changes never rewrite orders", async () => {
    const api = await buildTestApp();
    const { cookie } = await registerUser(api);
    const headers = { cookie };
    const checkout = {
      shippingAddress: { ...ADDRESS, email: "buyer@example.com" },
      payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
    };

    await api.inject({
      method: "POST",
      url: "/api/cart/items",
      headers,
      payload: { productId: "prod_lamp", quantity: 1 },
    });
    const placed = await api.inject({
      method: "POST",
      url: "/api/orders",
      headers,
      payload: checkout,
    });
    expect(placed.statusCode).toBe(201);
    const orderId = placed.json().data.order.id as string;

    const afterCheckout = await api.inject({ method: "GET", url: "/api/account/address", headers });
    expect(afterCheckout.json().data.address).toBeNull();

    await api.inject({
      method: "PUT",
      url: "/api/account/address",
      headers,
      payload: { ...ADDRESS, city: "Changed City" },
    });
    let order = await api.inject({ method: "GET", url: `/api/orders/${orderId}`, headers });
    expect(order.json().data.order.shippingAddress.city).toBe("Teresópolis");

    await api.inject({ method: "DELETE", url: "/api/account/address", headers });
    order = await api.inject({ method: "GET", url: `/api/orders/${orderId}`, headers });
    expect(order.json().data.order.shippingAddress).toMatchObject({
      fullName: ADDRESS.fullName,
      city: "Teresópolis",
      country: "BR",
    });
  });
});
