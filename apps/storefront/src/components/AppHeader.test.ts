import { createSSRApp, type Component } from "vue";
import { renderToString } from "vue/server-renderer";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";
import AppHeader from "./AppHeader.vue";
import UserMenu from "./UserMenu.vue";

/**
 * Header integration tests rendered to string with Vue's own SSR
 * renderer (no extra test library): they lock the visitor/authenticated
 * states, the accessible names and the unique-testid rule. Interactive
 * keyboard behavior is covered by the pure menu model tests in
 * userMenuLogic.test.ts and exercised in Storybook.
 */

const USER = {
  id: "user_1",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

async function render(component: Component, props: Record<string, unknown>): Promise<string> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });
  await router.push("/");
  await router.isReady();
  const app = createSSRApp(component, props);
  app.use(router);
  return renderToString(app);
}

function testIds(html: string): string[] {
  return [...html.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1] as string);
}

function expectUniqueTestIds(html: string) {
  const ids = testIds(html);
  expect(new Set(ids).size).toBe(ids.length);
}

const visitor = {
  locale: "en",
  theme: "light",
  sessionStatus: "anonymous",
  user: null,
  cartCount: 0,
};

describe("AppHeader visitor state", () => {
  it("shows one single Sign in entry and discreet preferences", async () => {
    const html = await render(AppHeader, visitor);
    expect(html).toContain('data-testid="header-sign-in"');
    expect(html).toContain('href="/login"');
    expect(html).toContain("Sign in");
    // Exactly one account entry: account creation lives on the login
    // screen, never as a second header button/link.
    expect(html.match(/data-testid="header-sign-in"/g)).toHaveLength(1);
    expect(html).not.toContain('data-testid="header-create-account"');
    expect(html).not.toContain('href="/register"');
    expect(html).not.toContain("Create account");
    // Visitors keep theme/language without needing an account: the
    // dark-mode switch is off in the light theme.
    expect(html).toContain('data-testid="theme-toggle"');
    expect(html).toMatch(/role="switch"[^>]*aria-checked="false"[^>]*data-testid="theme-toggle"/);
    expect(html).toContain("Dark mode");
    expect(html).toContain('data-testid="locale-en"');
    expect(html).toContain('data-testid="locale-pt"');
    // No user menu before sign-in.
    expect(html).not.toContain('data-testid="header-user-menu-button"');
    expect(html).not.toContain('data-testid="header-greeting"');
    expectUniqueTestIds(html);
  });

  it("links the cart icon entry to /cart with the count in its accessible name", async () => {
    const empty = await render(AppHeader, visitor);
    expect(empty).toContain('data-testid="header-cart"');
    expect(empty).toContain('href="/cart"');
    expect(empty).toContain('aria-label="Cart, empty"');
    expect(empty).toContain('data-testid="cart-count"');
    expect(empty).toContain("<svg");

    const filled = await render(AppHeader, { ...visitor, locale: "pt-BR", cartCount: 3 });
    expect(filled).toContain('aria-label="Carrinho, 3 itens"');
    expect(filled).toContain("Entrar");
    expect(filled.match(/data-testid="header-sign-in"/g)).toHaveLength(1);
    expect(filled).not.toContain("Criar conta");
    expect(filled).toContain("Modo escuro");
    expect(filled).not.toContain('href="/register"');
    expect(filled).toContain("Carrinho");
  });

  it("keeps preferences and hides the entry while the session is unknown", async () => {
    for (const sessionStatus of ["loading", "unavailable"]) {
      const html = await render(AppHeader, { ...visitor, sessionStatus });
      expect(html).toContain('data-testid="theme-toggle"');
      expect(html).not.toContain('data-testid="header-sign-in"');
      expect(html).not.toContain('data-testid="header-create-account"');
      expect(html).not.toContain('href="/register"');
      expect(html).not.toContain('data-testid="header-user-menu-button"');
      expectUniqueTestIds(html);
    }
  });
});

describe("AppHeader authenticated state", () => {
  const authenticated = {
    locale: "en",
    theme: "light",
    sessionStatus: "authenticated",
    user: USER,
    cartCount: 2,
  };

  it("greets the user and puts theme/language behind the avatar menu", async () => {
    const html = await render(AppHeader, authenticated);
    expect(html).toContain('data-testid="header-greeting"');
    expect(html).toContain("Hi, Matheus");
    expect(html).toContain('data-testid="header-user-avatar"');
    expect(html).toContain("MF");
    expect(html).toContain('data-testid="header-user-menu-button"');
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-label="Hi, Matheus — Account menu"');
    // Closed menu: items are not in the DOM until the avatar is clicked.
    expect(html).not.toContain('data-testid="header-user-menu"');
    expect(html).not.toContain('data-testid="user-menu-sign-out"');
    // Theme/language moved into the menu; visitor entry is gone.
    expect(html).not.toContain('data-testid="theme-toggle"');
    expect(html).not.toContain('data-testid="locale-en"');
    expect(html).not.toContain('data-testid="header-sign-in"');
    expect(html).not.toContain('data-testid="header-create-account"');
    expect(html).toContain('aria-label="Cart, 2 items"');
    expectUniqueTestIds(html);
  });

  it("greets in Portuguese and still exposes the admin entry to admins", async () => {
    const html = await render(AppHeader, {
      ...authenticated,
      locale: "pt-BR",
      user: { ...USER, role: "admin" as const },
    });
    expect(html).toContain("Olá, Matheus");
    expect(html).toContain('data-testid="header-admin"');
    expect(html).toContain('href="/admin"');
    expectUniqueTestIds(html);
  });
});

describe("AppHeader current page and compact checkout header", () => {
  it("marks Catalog, Admin and Cart with aria-current on their pages", async () => {
    const catalog = await render(AppHeader, { ...visitor, currentPath: "/catalog" });
    expect(catalog).toMatch(/aria-current="page"[^>]*data-testid="header-catalog"/);
    const cart = await render(AppHeader, { ...visitor, currentPath: "/cart" });
    expect(cart).toMatch(/aria-current="page"[^>]*data-testid="header-cart"/);
    const admin = await render(AppHeader, {
      locale: "en",
      theme: "light",
      sessionStatus: "authenticated",
      user: { ...USER, role: "admin" as const },
      cartCount: 0,
      currentPath: "/admin",
    });
    expect(admin).toMatch(/aria-current="page"[^>]*data-testid="header-admin"/);
    const home = await render(AppHeader, { ...visitor, currentPath: "/" });
    // The brand link is current on home (router), Catalog/Cart are not.
    expect(home).not.toMatch(/aria-current="page"[^>]*data-testid="header-catalog"/);
    expect(home).not.toMatch(/aria-current="page"[^>]*data-testid="header-cart"/);
  });

  it("compacts on checkout without moving theme/language", async () => {
    const html = await render(AppHeader, { ...visitor, currentPath: "/checkout", compact: true });
    expect(html).toContain("app-header--compact");
    expect(html).not.toContain('data-testid="header-catalog"');
    expect(html).not.toContain("Demo store for test automation");
    // Preferences stay in place for visitors.
    expect(html).toContain('data-testid="theme-toggle"');
    expect(html).toContain('data-testid="locale-en"');
    // Compact visitor header keeps the single Sign in entry.
    expect(html.match(/data-testid="header-sign-in"/g)).toHaveLength(1);
    expect(html).not.toContain('href="/register"');
    expectUniqueTestIds(html);
  });
});

describe("UserMenu open state", () => {
  it("shows identity, account/orders links, dark-mode switch and checked language radios", async () => {
    const html = await render(UserMenu, {
      locale: "pt-BR",
      theme: "dark",
      user: USER,
      initiallyOpen: true,
    });
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('role="menu"');
    expect(html).toContain('data-testid="user-menu-name"');
    expect(html).toContain("Matheus Ferreira");
    expect(html).toContain('data-testid="user-menu-email"');
    expect(html).toContain("matheus@example.com");
    expect(html).toContain('data-testid="user-menu-my-account"');
    expect(html).toContain('href="/account"');
    expect(html).toContain("Minha conta");
    expect(html).toContain('data-testid="user-menu-my-orders"');
    expect(html).toContain('href="/orders"');
    expect(html).toContain("Meus pedidos");
    expect(html).toContain('data-testid="user-menu-sign-out"');
    expect(html).toContain("Sair");
    // The dark-mode switch is checked in the dark theme, labelled in PT.
    expect(html).toContain('data-testid="user-menu-theme-toggle"');
    expect(html).toMatch(
      /role="menuitemcheckbox"[^>]*aria-checked="true"[^>]*data-testid="user-menu-theme-toggle"/,
    );
    expect(html).toContain("Modo escuro");
    expect(html).not.toContain('data-testid="user-menu-theme-dark"');
    expect(html).not.toContain('data-testid="user-menu-theme-light"');
    // Exactly the active language is checked.
    expect(html).toMatch(/aria-checked="true"[^>]*data-testid="user-menu-locale-pt"/);
    expect(html).toMatch(/aria-checked="false"[^>]*data-testid="user-menu-locale-en"/);
    expect(html.match(/role="menuitem"/g)).toHaveLength(3);
    expect(html.match(/role="menuitemradio"/g)).toHaveLength(2);
    expect(html.match(/role="menuitemcheckbox"/g)).toHaveLength(1);
    expectUniqueTestIds(html);
  });

  it("marks sign out aria-disabled while in flight, keeping it focusable", async () => {
    const html = await render(UserMenu, {
      locale: "en",
      theme: "light",
      user: USER,
      initiallyOpen: true,
      signingOut: true,
    });
    expect(html).toContain("Signing out…");
    // aria-disabled, not disabled: disabling the focused item would
    // drop focus to <body> and strand keyboard users mid-logout.
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>/);
    expect(html).toContain('data-testid="user-menu-sign-out"');
    expect(html).not.toMatch(/<button[^>]*\sdisabled[\s>][^>]*data-testid="user-menu-sign-out"/);
  });
});
