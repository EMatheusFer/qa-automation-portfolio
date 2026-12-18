import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import { AuthApiError, type AuthApi, type AuthUser } from "./auth/authApi";
import { createSessionStore } from "./auth/useSession";
import { createStoreRouter } from "./router";

const USER: AuthUser = {
  id: "user_1",
  name: "Matheus",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

function routerWithMe(me: AuthApi["me"]) {
  const api: AuthApi = {
    register: vi.fn(async () => USER),
    login: vi.fn(async () => USER),
    logout: vi.fn(async () => undefined),
    me,
    forgotPassword: vi.fn(async () => undefined),
    resetPassword: vi.fn(async () => undefined),
  };
  return createStoreRouter(createMemoryHistory(), createSessionStore(api));
}

describe("store router guard", () => {
  it("sends a visitor from /account to sign in, remembering the destination", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/account");
  });

  it("lets a signed-in user open /account", async () => {
    const router = routerWithMe(vi.fn(async () => USER));
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/account");
  });

  it("opens /account with its retry state when the API cannot answer", async () => {
    const router = routerWithMe(
      vi.fn(async () => {
        throw new AuthApiError(0, "NETWORK_ERROR", "down");
      }),
    );
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/account");
  });

  it("keeps signed-in users out of the guest-only pages", async () => {
    const router = routerWithMe(vi.fn(async () => USER));
    await router.push("/login");
    expect(router.currentRoute.value.path).toBe("/");
    await router.push("/register?redirect=/account");
    expect(router.currentRoute.value.path).toBe("/account");
  });

  it("never honors an external redirect target", async () => {
    const router = routerWithMe(vi.fn(async () => USER));
    await router.push("/login?redirect=https://evil.example.com");
    expect(router.currentRoute.value.path).toBe("/");
    await router.push("/login?redirect=//evil.example.com");
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("re-checks the session on guarded navigation (expiry / other tab)", async () => {
    let current: AuthUser | null = USER;
    const router = routerWithMe(vi.fn(async () => current));
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/account");

    current = null; // signed out in another tab
    await router.push("/");
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/account");
  });

  it("recovers from unavailable on the next guarded navigation", async () => {
    let down = true;
    const router = routerWithMe(
      vi.fn(async () => {
        if (down) throw new AuthApiError(0, "NETWORK_ERROR", "down");
        return USER;
      }),
    );
    await router.push("/account");
    expect(router.currentRoute.value.path).toBe("/account");

    down = false;
    await router.push("/login");
    // Session is actually alive: guest-only page bounces home.
    expect(router.currentRoute.value.path).toBe("/");
  });

  it("sends a visitor from /checkout to sign in, remembering the destination", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/checkout");
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/checkout");
  });

  it("lets a signed-in user open /checkout and an order page", async () => {
    const router = routerWithMe(vi.fn(async () => USER));
    await router.push("/checkout");
    expect(router.currentRoute.value.name).toBe("checkout");
    await router.push("/orders/ord_1");
    expect(router.currentRoute.value.name).toBe("order");
  });

  it("sends a visitor from /admin to sign in and lets a signed-in user in", async () => {
    const visitor = routerWithMe(vi.fn(async () => null));
    await visitor.push("/admin");
    expect(visitor.currentRoute.value.path).toBe("/login");
    expect(visitor.currentRoute.value.query.redirect).toBe("/admin");
    const signedIn = routerWithMe(vi.fn(async () => USER));
    await signedIn.push("/admin");
    expect(signedIn.currentRoute.value.name).toBe("admin");
  });

  it("opens the catalog to visitors, query string included", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/catalog?search=luminaria&category=home&page=2");
    expect(router.currentRoute.value.name).toBe("catalog");
    expect(router.currentRoute.value.query).toEqual({
      search: "luminaria",
      category: "home",
      page: "2",
    });
  });

  it("opens a product page to visitors by slug", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/products/aurora-wireless-headphones");
    expect(router.currentRoute.value.name).toBe("product");
    expect(router.currentRoute.value.params.slug).toBe("aurora-wireless-headphones");
  });

  it("opens My orders as its own protected screen", async () => {
    const signedIn = routerWithMe(vi.fn(async () => USER));
    await signedIn.push("/orders");
    expect(signedIn.currentRoute.value.name).toBe("orders");
    expect(signedIn.currentRoute.value.path).toBe("/orders");

    const visitor = routerWithMe(vi.fn(async () => null));
    await visitor.push("/orders");
    expect(visitor.currentRoute.value.path).toBe("/login");
    expect(visitor.currentRoute.value.query.redirect).toBe("/orders");
  });

  it("redirects the legacy /account#orders to /orders, leaving it out of history", async () => {
    const router = routerWithMe(vi.fn(async () => USER));
    await router.push("/catalog");
    await router.push("/account#orders");
    expect(router.currentRoute.value.path).toBe("/orders");
    expect(router.currentRoute.value.hash).toBe("");
    // The legacy URL was never committed: going back lands on the
    // catalog, never on /account#orders.
    await router.back();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/catalog"));
  });

  it("sends a visitor from the legacy /account#orders to sign in for /orders", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/account#orders");
    expect(router.currentRoute.value.path).toBe("/login");
    expect(router.currentRoute.value.query.redirect).toBe("/orders");
  });

  it("resolves unknown paths to the not-found page", async () => {
    const router = routerWithMe(vi.fn(async () => null));
    await router.push("/does-not-exist");
    expect(router.currentRoute.value.name).toBe("not-found");
  });
});
