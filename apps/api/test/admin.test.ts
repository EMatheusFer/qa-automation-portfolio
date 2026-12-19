import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

type App = Awaited<ReturnType<typeof buildApp>>;

const PASSWORD = "correct-horse-8";
let counter = 0;

const NEW_PRODUCT = {
  slug: "nebula-desk-clock",
  name: { en: "Nebula Desk Clock", "pt-BR": "Relógio de mesa Nebula" },
  description: {
    en: "A quiet desk clock with a soft backlight.",
    "pt-BR": "Um relógio de mesa silencioso com luz de fundo suave.",
  },
  category: "home",
  priceCents: 4599,
  stock: 12,
  rating: 4.4,
};

async function seedUser(
  app: App,
  role: "customer" | "admin",
  headers: Record<string, string> = {},
) {
  counter += 1;
  const email = `admin-${counter}@example.com`;
  const seeded = await app.inject({
    method: "POST",
    url: "/api/test/users",
    headers,
    payload: { name: "Seed User", email, password: PASSWORD, role },
  });
  expect(seeded.statusCode).toBe(201);
  expect(seeded.json().data.user.role).toBe(role);
  const login = await app.inject({
    method: "POST",
    url: "/api/auth/login",
    headers,
    payload: { email, password: PASSWORD },
  });
  expect(login.statusCode).toBe(200);
  return (login.headers["set-cookie"] as string).split(";")[0] as string;
}

describe("admin product CRUD API", () => {
  let app: App | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function buildTestApp() {
    app = await buildApp({ enableTestApi: true });
    return app;
  }

  it("registration cannot self-promote to admin", async () => {
    const api = await buildTestApp();
    const response = await api.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        name: "Sneaky",
        email: "sneaky@example.com",
        password: PASSWORD,
        role: "admin",
      },
    });
    expect(response.statusCode).toBe(400);
    const ok = await api.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { name: "Normal", email: "normal@example.com", password: PASSWORD },
    });
    expect(ok.json().data.user.role).toBe("customer");
  });

  it("requires admin: visitor 401, customer 403 on every route", async () => {
    const api = await buildTestApp();
    const customer = await seedUser(api, "customer");
    for (const [method, url] of [
      ["GET", "/api/admin/products"],
      ["POST", "/api/admin/products"],
      ["PATCH", "/api/admin/products/prod_lamp"],
      ["DELETE", "/api/admin/products/prod_lamp"],
    ] as const) {
      const visitor = await api.inject({ method, url, payload: NEW_PRODUCT });
      expect(visitor.statusCode, `visitor ${method}`).toBe(401);
      const asCustomer = await api.inject({
        method,
        url,
        headers: { cookie: customer },
        payload: NEW_PRODUCT,
      });
      expect(asCustomer.statusCode, `customer ${method}`).toBe(403);
      expect(asCustomer.json().error.code).toBe("FORBIDDEN");
    }
  });

  it("creates, lists, updates and deletes a live catalog product", async () => {
    const api = await buildTestApp();
    const admin = await seedUser(api, "admin");
    const headers = { cookie: admin };

    let response = await api.inject({
      method: "POST",
      url: "/api/admin/products",
      headers,
      payload: NEW_PRODUCT,
    });
    expect(response.statusCode).toBe(201);
    const created = response.json().data.product;
    expect(created.id).toBe("prod_nebula_desk_clock");
    expect(created.currency).toBe("USD");

    // Live in the public catalog and product detail immediately.
    response = await api.inject({ method: "GET", url: "/api/products/nebula-desk-clock" });
    expect(response.statusCode).toBe(200);
    response = await api.inject({ method: "GET", url: "/api/products?search=nebula" });
    expect(response.json().meta.total).toBe(1);

    // Duplicate slug is a conflict.
    response = await api.inject({
      method: "POST",
      url: "/api/admin/products",
      headers,
      payload: NEW_PRODUCT,
    });
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe("SLUG_ALREADY_EXISTS");

    response = await api.inject({
      method: "PATCH",
      url: `/api/admin/products/${created.id}`,
      headers,
      payload: { priceCents: 3999, stock: 0 },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().data.product).toMatchObject({ priceCents: 3999, stock: 0 });

    response = await api.inject({ method: "GET", url: "/api/admin/products", headers });
    expect(response.json().data.products).toHaveLength(25);

    response = await api.inject({
      method: "DELETE",
      url: `/api/admin/products/${created.id}`,
      headers,
    });
    expect(response.statusCode).toBe(204);
    response = await api.inject({ method: "GET", url: "/api/products/nebula-desk-clock" });
    expect(response.statusCode).toBe(404);
    // Deleting again is a 404 (admin CRUD, unlike test purge).
    response = await api.inject({
      method: "DELETE",
      url: `/api/admin/products/${created.id}`,
      headers,
    });
    expect(response.statusCode).toBe(404);
  });

  it("validates payloads strictly and isolates namespaces", async () => {
    const api = await buildTestApp();
    const runA = { "x-test-run-id": "admin-a" };
    const admin = await seedUser(api, "admin", runA);
    const headers = { ...runA, cookie: admin };

    for (const payload of [
      { ...NEW_PRODUCT, slug: "Not A Slug" },
      { ...NEW_PRODUCT, priceCents: 0 },
      { ...NEW_PRODUCT, stock: -1 },
      { ...NEW_PRODUCT, rating: 6 },
      { ...NEW_PRODUCT, category: "toys" },
      { ...NEW_PRODUCT, name: { en: "Only English" } },
      { ...NEW_PRODUCT, extra: true },
    ]) {
      const response = await api.inject({
        method: "POST",
        url: "/api/admin/products",
        headers,
        payload,
      });
      expect(response.statusCode, JSON.stringify(payload)).toBe(400);
    }

    const created = await api.inject({
      method: "POST",
      url: "/api/admin/products",
      headers,
      payload: NEW_PRODUCT,
    });
    expect(created.statusCode).toBe(201);
    // The product exists only in namespace A.
    const inB = await api.inject({
      method: "GET",
      url: "/api/products/nebula-desk-clock",
      headers: { "x-test-run-id": "admin-b" },
    });
    expect(inB.statusCode).toBe(404);
    // Empty patch is invalid; slug clash on patch is a conflict.
    const emptyPatch = await api.inject({
      method: "PATCH",
      url: "/api/admin/products/prod_lamp",
      headers,
      payload: {},
    });
    expect(emptyPatch.statusCode).toBe(400);
    const clash = await api.inject({
      method: "PATCH",
      url: "/api/admin/products/prod_lamp",
      headers,
      payload: { slug: "nebula-desk-clock" },
    });
    expect(clash.statusCode).toBe(409);
  });

  it("redirects the old slug after a rename and reserves it while the alias lives", async () => {
    const api = await buildTestApp();
    const admin = await seedUser(api, "admin");
    const headers = { cookie: admin };

    const renamed = await api.inject({
      method: "PATCH",
      url: "/api/admin/products/prod_lamp",
      headers,
      payload: { slug: "halo-desk-lamp-pro" },
    });
    expect(renamed.statusCode).toBe(200);

    // Old slug: permanent redirect to the canonical one, not a 404.
    const oldSlug = await api.inject({ method: "GET", url: "/api/products/halo-desk-lamp" });
    expect(oldSlug.statusCode).toBe(308);
    expect(oldSlug.headers.location).toBe("/api/products/halo-desk-lamp-pro");
    expect(oldSlug.json().data.slug).toBe("halo-desk-lamp-pro");

    const canonical = await api.inject({
      method: "GET",
      url: "/api/products/halo-desk-lamp-pro",
    });
    expect(canonical.statusCode).toBe(200);
    expect(canonical.json().data.id).toBe("prod_lamp");

    // The old slug is reserved: another product cannot take it over
    // while the redirect exists.
    const hijack = await api.inject({
      method: "POST",
      url: "/api/admin/products",
      headers,
      payload: { ...NEW_PRODUCT, slug: "halo-desk-lamp" },
    });
    expect(hijack.statusCode).toBe(409);
    expect(hijack.json().error.code).toBe("SLUG_ALREADY_EXISTS");

    // Renaming back makes the original slug canonical again and the
    // intermediate slug becomes the alias.
    const back = await api.inject({
      method: "PATCH",
      url: "/api/admin/products/prod_lamp",
      headers,
      payload: { slug: "halo-desk-lamp" },
    });
    expect(back.statusCode).toBe(200);
    const original = await api.inject({ method: "GET", url: "/api/products/halo-desk-lamp" });
    expect(original.statusCode).toBe(200);
    const intermediate = await api.inject({
      method: "GET",
      url: "/api/products/halo-desk-lamp-pro",
    });
    expect(intermediate.statusCode).toBe(308);
    expect(intermediate.headers.location).toBe("/api/products/halo-desk-lamp");

    // Deleting the product kills its aliases too: honest 404s.
    const deleted = await api.inject({
      method: "DELETE",
      url: "/api/admin/products/prod_lamp",
      headers,
    });
    expect(deleted.statusCode).toBe(204);
    for (const slug of ["halo-desk-lamp", "halo-desk-lamp-pro"]) {
      const gone = await api.inject({ method: "GET", url: `/api/products/${slug}` });
      expect(gone.statusCode, slug).toBe(404);
    }
  });
});
