// @vitest-environment happy-dom
import { createApp, h, nextTick, type App } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import LoginForm from "./LoginForm.vue";

/**
 * Login -> registration navigation (happy-dom, free). The header
 * offers visitors a single Sign in entry, so the login screen owns
 * account creation as a visible secondary action: these tests lock
 * its label in both locales, its destination (including a preserved
 * post-login redirect) and that activating it really navigates.
 */

let app: App | undefined;
let host: HTMLElement | undefined;

afterEach(() => {
  app?.unmount();
  host?.remove();
  app = undefined;
  host = undefined;
  document.body.innerHTML = "";
});

function byTestId(testId: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!element) throw new Error(`missing [data-testid="${testId}"]`);
  return element;
}

async function mountLogin(props: Record<string, unknown>): Promise<Router> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/login", component: { render: () => h("div") } },
      { path: "/register", component: { render: () => h("div") } },
      { path: "/:pathMatch(.*)*", component: { render: () => h("div") } },
    ],
  });
  await router.push("/login");
  await router.isReady();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({ render: () => h(LoginForm, props) });
  app.use(router);
  app.mount(host);
  await nextTick();
  return router;
}

describe("LoginForm create-account action", () => {
  it("shows a visible secondary Create account action that navigates to registration", async () => {
    const router = await mountLogin({ locale: "en" });
    const link = byTestId("login-register-link");
    expect(link.textContent?.trim()).toBe("Create account");
    expect(link.getAttribute("href")).toBe("/register");
    expect(link.classList.contains("auth-link--secondary")).toBe(true);
    // Unique testid on the screen.
    expect(document.querySelectorAll('[data-testid="login-register-link"]')).toHaveLength(1);

    link.click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/register"));
  });

  it("labels the action Criar conta in Portuguese", async () => {
    await mountLogin({ locale: "pt-BR" });
    const link = byTestId("login-register-link");
    expect(link.textContent?.trim()).toBe("Criar conta");
    expect(link.getAttribute("href")).toBe("/register");
  });

  it("preserves the post-login redirect when hopping to registration", async () => {
    const router = await mountLogin({
      locale: "en",
      registerTo: { path: "/register", query: { redirect: "/checkout" } },
    });
    const link = byTestId("login-register-link");
    expect(link.getAttribute("href")).toBe("/register?redirect=/checkout");
    link.click();
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/register"));
    expect(router.currentRoute.value.query.redirect).toBe("/checkout");
  });
});
