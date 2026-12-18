import { createSSRApp, type Component } from "vue";
import { renderToString } from "vue/server-renderer";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it } from "vitest";
import type { Order } from "../checkout/orderApi";
import AccountNav from "./AccountNav.vue";
import OrderDetails from "./OrderDetails.vue";
import OrdersList from "./OrdersList.vue";

/**
 * My orders / account-tabs integration tests rendered to string with
 * Vue's SSR renderer (no extra test library): friendly order number
 * (never the raw id on screen), status badge, long date, item summary,
 * count, total, View details, the loading/empty/error states and the
 * shared tabs with aria-current. Unique testids throughout.
 */

function makeOrder(overrides: Partial<Order>): Order {
  return {
    id: "ord_e238fdd3-0000-4000-8000-000000000001",
    orderNumber: 1001,
    status: "confirmed",
    items: [
      {
        productId: "prod_lamp",
        slug: "halo-desk-lamp",
        name: { en: "Halo Desk Lamp", "pt-BR": "Luminária de mesa Halo" },
        priceCents: 5999,
        quantity: 2,
        lineTotalCents: 11998,
      },
    ],
    subtotalCents: 11998,
    shippingCents: 0,
    totalCents: 11998,
    currency: "USD",
    shippingAddress: {
      fullName: "Matheus Ferreira",
      email: "matheus@example.com",
      addressLine: "Rua das Flores, 123",
      city: "Teresópolis",
      state: "RJ",
      postalCode: "25960-000",
      country: "BR",
    },
    payment: { method: "card", last4: "4242", expiryMonth: 12, expiryYear: 2030 },
    createdAt: "2026-12-16T22:00:00.000Z",
    ...overrides,
  };
}

const newest = makeOrder({
  id: "ord_newest",
  orderNumber: 1002,
  createdAt: "2026-12-17T22:00:00.000Z",
});
const oldest = makeOrder({});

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

function expectUniqueTestIds(html: string) {
  const ids = [...html.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1] as string);
  expect(new Set(ids).size).toBe(ids.length);
}

describe("OrdersList", () => {
  it("renders friendly rows newest first, without the raw id on screen", async () => {
    const html = await render(OrdersList, {
      locale: "en",
      status: "ready",
      orders: [newest, oldest],
    });
    expect(html).toContain('data-testid="orders-list"');
    expect(html).toContain('data-testid="orders-order-ord_newest"');
    expect(html).toContain('href="/orders/ord_newest"');
    // Newest first, in the order received from the API.
    expect(html.indexOf("#1002")).toBeLessThan(html.indexOf("#1001"));
    expect(html).toContain("Confirmed");
    expect(html).toContain('data-testid="orders-order-ord_newest-status"');
    expect(html).toContain("December");
    expect(html).toContain("Halo Desk Lamp × 2");
    expect(html).toContain("2 items");
    expect(html).toContain("$119.98");
    expect(html).toContain("View details");
    // Accessible name carries the friendly number, not the UUID.
    expect(html).toContain("View order #1002");
    const visible = html.replace(/data-testid="[^"]+"/g, "").replace(/href="[^"]+"/g, "");
    expect(visible).not.toContain("ord_e238fdd3");
    expect(visible).not.toContain("ord_newest");
    expectUniqueTestIds(html);
  });

  it("renders the row in Portuguese", async () => {
    const html = await render(OrdersList, { locale: "pt-BR", status: "ready", orders: [oldest] });
    expect(html).toContain("#1001");
    expect(html).toContain("Confirmado");
    expect(html).toContain("dezembro");
    expect(html).toContain("Luminária de mesa Halo × 2");
    expect(html).toContain("2 itens");
    expect(html).toContain("Ver detalhes");
    expect(html).toContain("Ver pedido #1001");
  });

  it("shows loading, empty with catalog CTA, and error with retry", async () => {
    const loading = await render(OrdersList, { locale: "en", status: "loading", orders: [] });
    expect(loading).toContain('data-testid="orders-loading"');
    expect(loading).toContain("Loading your orders");

    const empty = await render(OrdersList, { locale: "en", status: "ready", orders: [] });
    expect(empty).toContain('data-testid="orders-empty"');
    expect(empty).toContain("No orders yet");
    expect(empty).toContain('data-testid="orders-empty-browse"');
    expect(empty).toContain("Browse the catalog");

    const emptyPt = await render(OrdersList, { locale: "pt-BR", status: "ready", orders: [] });
    expect(emptyPt).toContain("Nenhum pedido ainda");
    expect(emptyPt).toContain("Ver o catálogo");

    const error = await render(OrdersList, { locale: "en", status: "error", orders: [] });
    expect(error).toContain('data-testid="orders-error"');
    expect(error).toContain('data-testid="orders-retry"');
    expect(error).toContain("Try again");
  });
});

describe("AccountNav", () => {
  it("marks the current tab with aria-current and links both screens", async () => {
    const account = await render(AccountNav, { locale: "en", current: "account" });
    expect(account).toMatch(/aria-current="page"[^>]*data-testid="account-nav-account"/);
    expect(account).not.toMatch(/aria-current="page"[^>]*data-testid="account-nav-orders"/);
    expect(account).toContain('href="/account"');
    expect(account).toContain('href="/orders"');
    expect(account).toContain("My account");
    expect(account).toContain("My orders");
    expectUniqueTestIds(account);

    const orders = await render(AccountNav, { locale: "pt-BR", current: "orders" });
    expect(orders).toMatch(/aria-current="page"[^>]*data-testid="account-nav-orders"/);
    expect(orders).not.toMatch(/aria-current="page"[^>]*data-testid="account-nav-account"/);
    expect(orders).toContain("Minha conta");
    expect(orders).toContain("Meus pedidos");
  });
});

describe("OrderDetails friendly number", () => {
  it("shows #1001 and the status badge, never the raw id", async () => {
    const html = await render(OrderDetails, { order: oldest, locale: "en" });
    expect(html).toContain('data-testid="order-number"');
    expect(html).toContain("#1001");
    expect(html).toContain('data-testid="order-status"');
    expect(html).toContain("Confirmed");
    const visible = html.replace(/data-testid="[^"]+"/g, "").replace(/data-order-id="[^"]+"/g, "");
    expect(visible).not.toContain("ord_e238fdd3");
    expectUniqueTestIds(html);
  });
});
