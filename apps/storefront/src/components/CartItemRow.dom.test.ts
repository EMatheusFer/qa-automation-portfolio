// @vitest-environment happy-dom
import { createApp, h, nextTick, type App } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CartAvailability, CartLine } from "../cart/cartLogic";
import type { Locale } from "../i18n/messages";
import CartItemRow from "./CartItemRow.vue";
import CartSummary from "./CartSummary.vue";

/**
 * DOM tests for the unavailable cart states (happy-dom, free): the
 * badge names the exact state in EN/PT-BR, the explanation is
 * associated with the line, quantity input and remove action, the
 * quantity locks where it must, and the summary blocks checkout
 * with an actionable warning. Mounted with plain createApp — no
 * extra test-utils dependency.
 */

function line(availability: CartAvailability, overrides: Partial<CartLine> = {}): CartLine {
  const base: CartLine = {
    productId: "prod_headphones",
    slug: "aurora-wireless-headphones",
    name: { en: "Aurora Wireless Headphones", "pt-BR": "Fone sem fio Aurora" },
    priceCents: 12999,
    currency: "USD",
    quantity: 2,
    stock: 24,
    availability,
    lineTotalCents: 25998,
  };
  if (availability === "out-of-stock")
    return { ...base, stock: 0, lineTotalCents: 0, ...overrides };
  if (availability === "insufficient-stock")
    return { ...base, quantity: 5, stock: 3, lineTotalCents: 0, ...overrides };
  if (availability === "not-found")
    return {
      ...base,
      slug: "gone-product",
      name: null,
      priceCents: null,
      stock: 0,
      lineTotalCents: 0,
      ...overrides,
    };
  return { ...base, ...overrides };
}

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

async function mountRow(cartLine: CartLine, locale: Locale = "en") {
  const onRemove = vi.fn();
  const onQuantity = vi.fn();
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
  });
  await router.push("/cart");
  await router.isReady();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(CartItemRow, {
        line: cartLine,
        locale,
        onRemove,
        "onUpdate:quantity": onQuantity,
      }),
  });
  app.use(router);
  app.mount(host);
  await nextTick();
  return { onRemove, onQuantity };
}

interface SummaryProps {
  subtotalCents: number;
  totalQuantity: number;
  unavailableCount: number;
  locale: Locale;
  checkoutLabel: string;
  checkoutDisabled: boolean;
}

async function mountSummary(props: SummaryProps) {
  const onCheckout = vi.fn();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () => h(CartSummary, { ...props, onCheckout }),
  });
  app.mount(host);
  await nextTick();
  return { onCheckout };
}

const STATES = [
  {
    availability: "out-of-stock" as const,
    slug: "aurora-wireless-headphones",
    badge: { en: "Out of stock", "pt-BR": "Sem estoque" },
    text: {
      en: "Out of stock — remove it or keep it for later; it is not charged.",
      "pt-BR": "Sem estoque — remova ou deixe para depois; ele não é cobrado.",
    },
    quantityDisabled: true,
  },
  {
    availability: "insufficient-stock" as const,
    slug: "aurora-wireless-headphones",
    badge: { en: "Only 3 in stock", "pt-BR": "Só 3 em estoque" },
    text: {
      en: "Only 3 in stock — lower the quantity to continue.",
      "pt-BR": "Só restam 3 em estoque — diminua a quantidade para continuar.",
    },
    quantityDisabled: false,
  },
  {
    availability: "not-found" as const,
    slug: "gone-product",
    badge: { en: "Unavailable", "pt-BR": "Indisponível" },
    text: {
      en: "This product is no longer sold — it is not charged.",
      "pt-BR": "Este produto não é mais vendido — ele não é cobrado.",
    },
    quantityDisabled: true,
  },
];

describe("CartItemRow unavailable states", () => {
  for (const locale of ["en", "pt-BR"] as const) {
    for (const state of STATES) {
      it(`names the ${state.availability} state in ${locale} and associates its explanation`, async () => {
        await mountRow(line(state.availability), locale);

        const article = byTestId(`cart-item-${state.slug}`);
        expect(article.dataset.availability).toBe(state.availability);
        expect(article.classList.contains("cart-item--unavailable")).toBe(true);
        expect(byTestId(`cart-unavailable-badge-${state.slug}`).textContent?.trim()).toBe(
          state.badge[locale],
        );

        const explanation = byTestId(`cart-unavailable-${state.slug}`);
        expect(explanation.textContent?.trim()).toBe(state.text[locale]);
        expect(explanation.id).toBe(`cart-unavailable-${state.slug}`);
        expect(article.getAttribute("aria-describedby")).toBe(explanation.id);
        expect(article.getAttribute("aria-labelledby")).toBe(`cart-item-name-${state.slug}`);

        const quantity = byTestId(
          `cart-quantity-${state.slug}-input`,
        ) as unknown as HTMLInputElement;
        expect(quantity.disabled).toBe(state.quantityDisabled);
        expect(quantity.getAttribute("aria-describedby")).toBe(explanation.id);

        const remove = byTestId(`cart-remove-${state.slug}`);
        expect(remove.getAttribute("aria-describedby")).toBe(explanation.id);
        expect(remove.getAttribute("aria-label")).toContain(
          locale === "en" ? "from the cart" : "do carrinho",
        );
      });
    }
  }

  it("shows no badge or description for an available line", async () => {
    await mountRow(line("available"));
    const article = byTestId("cart-item-aurora-wireless-headphones");
    expect(article.dataset.availability).toBe("available");
    expect(article.classList.contains("cart-item--unavailable")).toBe(false);
    expect(article.hasAttribute("aria-describedby")).toBe(false);
    expect(document.querySelector('[data-testid^="cart-unavailable-badge-"]')).toBeNull();
    const quantity = byTestId(
      "cart-quantity-aurora-wireless-headphones-input",
    ) as unknown as HTMLInputElement;
    expect(quantity.disabled).toBe(false);
    expect(quantity.hasAttribute("aria-describedby")).toBe(false);
  });

  it("emits remove and steps an insufficient-stock line down to the stock, not by one", async () => {
    // Quantity 5, stock 3: one decrease click must emit 3 (the guest
    // cap), never 4 — 4 is still above stock and the account API
    // would refuse it, stranding the line above availability.
    const { onRemove, onQuantity } = await mountRow(line("insufficient-stock"));
    byTestId("cart-quantity-aurora-wireless-headphones-decrease").click();
    expect(onQuantity).toHaveBeenCalledWith(3);
    byTestId("cart-remove-aurora-wireless-headphones").click();
    expect(onRemove).toHaveBeenCalledOnce();
  });
});

describe("CartSummary unavailable warning", () => {
  it("warns how many items are out, what to do, and blocks checkout (EN)", async () => {
    const { onCheckout } = await mountSummary({
      subtotalCents: 12999,
      totalQuantity: 4,
      unavailableCount: 2,
      locale: "en",
      checkoutLabel: "Go to checkout",
      checkoutDisabled: true,
    });
    const warning = byTestId("cart-unavailable-warning");
    expect(warning.textContent).toContain(
      "2 items are unavailable and are not included in the subtotal. " +
        "Remove them or lower their quantities to check out.",
    );
    expect(byTestId("cart-summary-items").textContent?.trim()).toBe("4 items");
    const checkout = byTestId("cart-checkout") as unknown as HTMLButtonElement;
    expect(checkout.disabled).toBe(true);
    expect(checkout.getAttribute("aria-describedby")).toBe(warning.id);
    checkout.click();
    expect(onCheckout).not.toHaveBeenCalled();
  });

  it("warns in PT-BR for a single unavailable item", async () => {
    await mountSummary({
      subtotalCents: 0,
      totalQuantity: 1,
      unavailableCount: 1,
      locale: "pt-BR",
      checkoutLabel: "Ir para o checkout",
      checkoutDisabled: true,
    });
    expect(byTestId("cart-unavailable-warning").textContent).toContain(
      "1 item está indisponível e não entra no subtotal. " +
        "Remova-o ou diminua a quantidade para fechar a compra.",
    );
    expect((byTestId("cart-checkout") as unknown as HTMLButtonElement).disabled).toBe(true);
  });

  it("keeps checkout enabled with no warning when everything is available", async () => {
    const { onCheckout } = await mountSummary({
      subtotalCents: 25998,
      totalQuantity: 2,
      unavailableCount: 0,
      locale: "en",
      checkoutLabel: "Go to checkout",
      checkoutDisabled: false,
    });
    expect(document.querySelector('[data-testid="cart-unavailable-warning"]')).toBeNull();
    const checkout = byTestId("cart-checkout") as unknown as HTMLButtonElement;
    expect(checkout.disabled).toBe(false);
    expect(checkout.hasAttribute("aria-describedby")).toBe(false);
    checkout.click();
    expect(onCheckout).toHaveBeenCalledOnce();
  });
});
