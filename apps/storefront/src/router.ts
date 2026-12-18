import { nextTick } from "vue";
import { createRouter, createWebHistory, type Router, type RouterHistory } from "vue-router";
import { safeRedirectPath } from "./auth/redirect";
import { useSession, type SessionStore } from "./auth/useSession";
import type { Messages } from "./i18n/messages";
import AccountView from "./views/AccountView.vue";
import AdminView from "./views/AdminView.vue";
import CartView from "./views/CartView.vue";
import CheckoutView from "./views/CheckoutView.vue";
import CatalogView from "./views/CatalogView.vue";
import ForgotPasswordView from "./views/ForgotPasswordView.vue";
import HomeView from "./views/HomeView.vue";
import LoginView from "./views/LoginView.vue";
import NotFoundView from "./views/NotFoundView.vue";
import OrdersView from "./views/OrdersView.vue";
import OrderView from "./views/OrderView.vue";
import ProductView from "./views/ProductView.vue";
import RegisterView from "./views/RegisterView.vue";
import ResetPasswordView from "./views/ResetPasswordView.vue";

declare module "vue-router" {
  interface RouteMeta {
    /** Key into messages.titles, so the document title follows the locale. */
    titleKey: keyof Messages["titles"];
    requiresAuth?: boolean;
    guestOnly?: boolean;
  }
}

/**
 * Store routes. History mode (clean URLs); the dev/preview servers and
 * any real host must serve index.html as the SPA fallback.
 *
 * Guard rules:
 * - Entering a protected or guest-only page re-checks the session with
 *   the API (first entry waits for the initial check), so an expired
 *   session, a sign-out in another tab or a recovered API is reflected
 *   instead of stale in-memory state.
 * - Protected pages wait for that check; a visitor is sent
 *   to sign in with a safe `redirect` back to where they were going.
 * - When the API cannot answer (`unavailable`) the protected page still
 *   opens and explains itself with a retry, instead of bouncing a
 *   possibly signed-in user to a login form that cannot work either.
 * - Sign-in/register are guest-only: a signed-in user landing there is
 *   sent to their (sanitized) destination instead.
 */
// No module-level singleton: main.ts creates the browser router, tests
// create memory routers, and importing this file stays side-effect free.
export function createStoreRouter(
  history: RouterHistory = createWebHistory(),
  session: SessionStore = useSession(),
): Router {
  const router = createRouter({
    history,
    routes: [
      { path: "/", name: "home", component: HomeView, meta: { titleKey: "home" } },
      {
        path: "/catalog",
        name: "catalog",
        component: CatalogView,
        meta: { titleKey: "catalog" },
      },
      {
        path: "/cart",
        name: "cart",
        component: CartView,
        meta: { titleKey: "cart" },
      },
      {
        path: "/products/:slug",
        name: "product",
        component: ProductView,
        meta: { titleKey: "product" },
      },
      {
        path: "/checkout",
        name: "checkout",
        component: CheckoutView,
        meta: { titleKey: "checkout", requiresAuth: true },
      },
      {
        path: "/orders",
        name: "orders",
        component: OrdersView,
        meta: { titleKey: "orders", requiresAuth: true },
      },
      {
        path: "/orders/:id",
        name: "order",
        component: OrderView,
        meta: { titleKey: "order", requiresAuth: true },
      },
      {
        path: "/admin",
        name: "admin",
        component: AdminView,
        meta: { titleKey: "admin", requiresAuth: true },
      },
      {
        path: "/login",
        name: "login",
        component: LoginView,
        meta: { titleKey: "login", guestOnly: true },
      },
      {
        path: "/register",
        name: "register",
        component: RegisterView,
        meta: { titleKey: "register", guestOnly: true },
      },
      {
        path: "/forgot-password",
        name: "forgot-password",
        component: ForgotPasswordView,
        meta: { titleKey: "forgotPassword" },
      },
      {
        path: "/reset-password",
        name: "reset-password",
        component: ResetPasswordView,
        meta: { titleKey: "resetPassword" },
      },
      {
        path: "/account",
        name: "account",
        component: AccountView,
        meta: { titleKey: "account", requiresAuth: true },
      },
      {
        path: "/:pathMatch(.*)*",
        name: "not-found",
        component: NotFoundView,
        meta: { titleKey: "notFound" },
      },
    ],
    // Hash targets scroll to their section; saved positions win on
    // back/forward. (The legacy /account#orders never lands: the
    // guard below redirects it to /orders.)
    scrollBehavior: (to, from, savedPosition) =>
      savedPosition ?? (/^#[A-Za-z][\w-]*$/.test(to.hash) ? { el: to.hash, top: 16 } : { top: 0 }),
  });

  router.beforeEach(async (to) => {
    // Legacy My orders location: orders moved to their own screen, so
    // old /account#orders links redirect to /orders (the auth check
    // then runs for /orders as usual). A guard redirect never commits
    // the legacy URL to history, so Back skips it entirely — using
    // replace here would instead eat the previous page's entry.
    if (to.path === "/account" && to.hash === "#orders") {
      return { path: "/orders" };
    }
    if (!to.meta.requiresAuth && !to.meta.guestOnly) return true;
    // First entry shares the initial check; later entries re-check.
    if (session.status.value === "loading") await session.init();
    else await session.refresh();
    if (to.meta.requiresAuth && session.status.value === "anonymous") {
      return { path: "/login", query: { redirect: to.fullPath } };
    }
    if (to.meta.guestOnly && session.status.value === "authenticated") {
      return safeRedirectPath(to.query.redirect);
    }
    return true;
  });

  // SPA navigation must move focus to the new page heading, or keyboard
  // and screen-reader users are left at the top of the old page. The
  // initial load is excluded: focus starts where the browser puts it.
  router.afterEach((to, from) => {
    if (!from.name || typeof document === "undefined") return;
    void nextTick(() => {
      // A hash navigation lands on its section when one exists; any
      // other navigation lands on the page heading.
      const target =
        (to.hash ? document.getElementById(to.hash.slice(1)) : null) ??
        document.querySelector<HTMLElement>("main h1[tabindex='-1']");
      target?.focus({ preventScroll: true });
    });
  });

  return router;
}
