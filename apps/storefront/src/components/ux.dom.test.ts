// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import AddToCartFeedback from "./AddToCartFeedback.vue";
import BaseButton from "./BaseButton.vue";
import AdminProductForm from "./AdminProductForm.vue";
import LoginForm from "./auth/LoginForm.vue";
import CartSummary from "./CartSummary.vue";
import CatalogFilters from "./CatalogFilters.vue";
import CheckoutForm from "./CheckoutForm.vue";
import EmptyState from "./EmptyState.vue";
import OrderSummary from "./OrderSummary.vue";
import ProductCard from "./ProductCard.vue";
import QuantitySelector from "./QuantitySelector.vue";

/**
 * DOM tests for the UX sweep fixes (happy-dom, free): add-to-cart
 * feedback, card states, quantity 0, checkout blur/masks/error
 * summary, catalog chips, summary split/free-shipping and admin
 * slug warning. Mounted with plain createApp — no test-utils.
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

async function mount(component: Component, props: Record<string, unknown>) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
  });
  await router.push("/");
  await router.isReady();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({ render: () => h(component, props) });
  app.use(router);
  app.mount(host);
  await nextTick();
}

/** Mounts with reactive props so a test can flip pending/submitting
 *  while a control is focused, like a real request lifecycle. */
async function mountReactive(component: Component, initialProps: Record<string, unknown>) {
  const props = reactive({ ...initialProps });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
  });
  await router.push("/");
  await router.isReady();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({ render: () => h(component, { ...props }) });
  app.use(router);
  app.mount(host);
  await nextTick();
  return props;
}

function type(testId: string, value: string) {
  const input = byTestId(testId) as unknown as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return input;
}

const product = {
  id: "prod_headphones",
  slug: "aurora-wireless-headphones",
  name: "Aurora Wireless Headphones",
  description: "Noise cancelling over-ear headphones with 40 hours of battery.",
  category: "Audio",
  priceCents: 12999,
  currency: "USD",
  stock: 24,
  rating: 4.8,
};

describe("ProductCard", () => {
  it("shows no badge in stock, rating as x/5, and an extended link", async () => {
    await mount(ProductCard, { product, locale: "en" });
    expect(
      document.querySelector('[data-testid="product-stock-badge-prod_headphones"]'),
    ).toBeNull();
    expect(byTestId("product-card-prod_headphones").textContent).toContain("4.8/5");
    const link = byTestId("product-link-prod_headphones");
    expect(link.getAttribute("href")).toBe("/products/aurora-wireless-headphones");
    // No redundant aria-label: the accessible name comes from the
    // contents, so category and rating are not hidden from AT.
    expect(link.hasAttribute("aria-label")).toBe(false);
    expect(link.textContent).toContain("Audio");
    expect(link.textContent).toContain("Rating:");
    expect(link.textContent).toContain("4.8/5");
    expect(link.querySelector('[data-testid="product-name-prod_headphones"]')).not.toBeNull();
  });

  it("badges low stock and disables the button as Out of stock", async () => {
    await mount(ProductCard, { product: { ...product, stock: 3 }, locale: "en" });
    expect(byTestId("product-stock-badge-prod_headphones").textContent).toContain("Low stock");
    app?.unmount();
    host?.remove();
    await mount(ProductCard, { product: { ...product, stock: 0 }, locale: "pt-BR" });
    const button = byTestId("add-to-cart-prod_headphones") as unknown as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("Esgotado");
  });

  it("keeps the add button focusable and guarded while adding", async () => {
    const onAdd = vi.fn();
    const props = await mountReactive(ProductCard, {
      product,
      locale: "en",
      adding: false,
      "onAdd-to-cart": onAdd,
    });
    const button = byTestId("add-to-cart-prod_headphones") as unknown as HTMLButtonElement;
    button.focus();
    props.adding = true;
    await nextTick();
    // Loading must not disable the focused button (focus -> <body>).
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(document.activeElement).toBe(button);
    button.click();
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe("AddToCartFeedback", () => {
  it("mounts both live regions empty before any message arrives", async () => {
    const props = await mountReactive(AddToCartFeedback, {
      message: "",
      variant: "success",
      locale: "en",
      nonce: 0,
    });
    const status = document.querySelector('[role="status"]');
    const alert = document.querySelector('[role="alert"]');
    expect(status).not.toBeNull();
    expect(alert).not.toBeNull();
    expect(status?.textContent?.trim()).toBe("");
    expect(alert?.textContent?.trim()).toBe("");
    expect(document.querySelector('[data-testid="add-to-cart-view-cart"]')).toBeNull();

    props.message = "Added 1 × Aurora Wireless Headphones to the cart.";
    props.nonce = 1;
    for (let i = 0; i < 5; i += 1) await nextTick();
    // Same region nodes, now filled — that mutation is the announcement.
    expect(document.querySelector('[role="status"]')).toBe(status);
    expect(status?.textContent).toContain("Added 1");
    expect(alert?.textContent?.trim()).toBe("");

    props.variant = "danger";
    props.message = "We could not add this item.";
    props.nonce = 2;
    for (let i = 0; i < 5; i += 1) await nextTick();
    expect(document.querySelector('[role="alert"]')).toBe(alert);
    expect(alert?.textContent).toContain("could not add");
    expect(status?.textContent?.trim()).toBe("");
  });

  it("announces success with View cart and Checkout links", async () => {
    await mount(AddToCartFeedback, {
      message: "Added 1 × Aurora Wireless Headphones to the cart.",
      variant: "success",
      locale: "en",
      nonce: 1,
    });
    expect(byTestId("add-to-cart-feedback").textContent).toContain("Added 1");
    expect(byTestId("add-to-cart-view-cart").getAttribute("href")).toBe("/cart");
    expect(byTestId("add-to-cart-checkout").getAttribute("href")).toBe("/checkout");
    expect(document.querySelector('[role="status"]')).not.toBeNull();
  });

  it("shows failures as an alert without links", async () => {
    await mount(AddToCartFeedback, {
      message: "We could not add this item.",
      variant: "danger",
      locale: "en",
      nonce: 1,
    });
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="add-to-cart-view-cart"]')).toBeNull();
  });
});

describe("QuantitySelector", () => {
  it("uses a text input with numeric mode (no spinners) and emits 0 in the cart", async () => {
    const onUpdate = vi.fn();
    await mount(QuantitySelector, {
      modelValue: 1,
      max: 5,
      locale: "en",
      allowZero: true,
      itemName: product.name,
      testIdPrefix: "qty",
      "onUpdate:modelValue": onUpdate,
    });
    const input = byTestId("qty-input") as unknown as HTMLInputElement;
    expect(input.type).toBe("text");
    expect(input.getAttribute("inputmode")).toBe("numeric");
    expect(input.getAttribute("aria-label")).toContain(product.name);
    byTestId("qty-decrease").click();
    expect(onUpdate).toHaveBeenCalledWith(0);
  });

  it("commits typed values clamped to stock", async () => {
    const onUpdate = vi.fn();
    await mount(QuantitySelector, {
      modelValue: 2,
      max: 5,
      locale: "en",
      testIdPrefix: "qty",
      "onUpdate:modelValue": onUpdate,
    });
    const input = type("qty-input", "99");
    input.dispatchEvent(new Event("change", { bubbles: true }));
    expect(onUpdate).toHaveBeenCalledWith(5);
  });

  it("keeps focus and guards the stepper/input while an update is pending", async () => {
    const onUpdate = vi.fn();
    const props = await mountReactive(QuantitySelector, {
      modelValue: 2,
      max: 5,
      locale: "en",
      pending: false,
      testIdPrefix: "qty",
      "onUpdate:modelValue": onUpdate,
    });
    const decrease = byTestId("qty-decrease") as unknown as HTMLButtonElement;
    // The pending live region is mounted empty before any update, so
    // filling it later is reliably announced.
    const pendingLive = byTestId("qty-pending-live");
    expect(pendingLive.getAttribute("role")).toBe("status");
    expect(pendingLive.textContent).toBe("");
    decrease.focus();
    props.pending = true;
    await nextTick();
    expect(pendingLive.textContent).toContain("Updating");
    expect(decrease.disabled).toBe(false);
    expect(decrease.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(decrease);
    decrease.click();
    byTestId("qty-increase").click();
    expect(onUpdate).not.toHaveBeenCalled();
    const input = byTestId("qty-input") as unknown as HTMLInputElement;
    expect(input.disabled).toBe(false);
    expect(input.readOnly).toBe(true);
    input.focus();
    expect(document.activeElement).toBe(input);
  });

  it("marks the increase button aria-disabled at the stock cap instead of disabling it", async () => {
    const onUpdate = vi.fn();
    await mount(QuantitySelector, {
      modelValue: 5,
      max: 5,
      locale: "en",
      testIdPrefix: "qty",
      "onUpdate:modelValue": onUpdate,
    });
    const increase = byTestId("qty-increase") as unknown as HTMLButtonElement;
    expect(increase.disabled).toBe(false);
    expect(increase.getAttribute("aria-disabled")).toBe("true");
    increase.click();
    expect(onUpdate).not.toHaveBeenCalled();
  });
});

describe("CheckoutForm", () => {
  it("validates on blur after touching and only clears when valid", async () => {
    await mount(CheckoutForm, { locale: "en", totalCents: 12999 });
    const email = type("checkout-email", "not-an-email");
    await nextTick();
    // No error while first typing.
    expect(document.body.textContent).not.toContain("Enter a valid email address.");
    email.dispatchEvent(new Event("blur", { bubbles: true }));
    await nextTick();
    expect(document.body.textContent).toContain("Enter a valid email address.");
    type("checkout-email", "still-bad");
    await nextTick();
    expect(document.body.textContent).toContain("Enter a valid email address.");
    type("checkout-email", "matheus@example.com");
    await nextTick();
    expect(document.body.textContent).not.toContain("Enter a valid email address.");
  });

  it("masks card number and expiry, labels the CTA with the total", async () => {
    await mount(CheckoutForm, { locale: "en", totalCents: 12999 });
    type("checkout-card-number", "4242424242424242");
    type("checkout-card-expiry", "1230");
    await nextTick();
    expect((byTestId("checkout-card-number") as unknown as HTMLInputElement).value).toBe(
      "4242 4242 4242 4242",
    );
    expect((byTestId("checkout-card-expiry") as unknown as HTMLInputElement).value).toBe("12/30");
    expect(byTestId("checkout-place-order").textContent).toContain("Place order · $129.99");
    expect(byTestId("checkout-country").getAttribute("autocomplete")).toBe("country");
  });

  it("shows an error summary with links on failed submit and focuses it", async () => {
    const onSubmit = vi.fn();
    await mount(CheckoutForm, { locale: "en", onSubmit });
    byTestId("checkout-form").dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await nextTick();
    const summary = byTestId("checkout-error-summary");
    expect(document.activeElement).toBe(summary);
    expect(onSubmit).not.toHaveBeenCalled();
    byTestId("checkout-error-link-email").click();
    expect(document.activeElement).toBe(byTestId("checkout-email"));
  });

  it("locks fields readonly while submitting without dropping focus", async () => {
    const props = await mountReactive(CheckoutForm, { locale: "en", submitting: false });
    const email = byTestId("checkout-email") as unknown as HTMLInputElement;
    email.focus();
    props.submitting = true;
    await nextTick();
    expect(email.disabled).toBe(false);
    expect(email.readOnly).toBe(true);
    expect(document.activeElement).toBe(email);
    const country = byTestId("checkout-country") as unknown as HTMLSelectElement;
    expect(country.disabled).toBe(false);
    expect(country.getAttribute("aria-disabled")).toBe("true");
    const submit = byTestId("checkout-place-order") as unknown as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    expect(submit.getAttribute("aria-disabled")).toBe("true");
    expect(submit.textContent).toContain("Placing order");
  });
});

describe("BaseButton loading and aria-disabled", () => {
  it("stays focusable, guards clicks and keeps focus while loading", async () => {
    const onClick = vi.fn();
    const props = reactive({ loading: false, testId: "save-button", onClick });
    host = document.createElement("div");
    document.body.append(host);
    app = createApp({
      render: () => h(BaseButton, { ...props }, () => "Save"),
    });
    app.mount(host);
    await nextTick();
    const button = byTestId("save-button") as unknown as HTMLButtonElement;
    button.focus();
    props.loading = true;
    await nextTick();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(button);
    button.click();
    expect(onClick).not.toHaveBeenCalled();
    props.loading = false;
    await nextTick();
    button.click();
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("aria-disabled locks without spinner, native disabled or focus loss", async () => {
    const onClick = vi.fn();
    const props = reactive({ ariaDisabled: false, testId: "cancel-button", onClick });
    host = document.createElement("div");
    document.body.append(host);
    app = createApp({
      render: () => h(BaseButton, { ...props }, () => "Cancel"),
    });
    app.mount(host);
    await nextTick();
    const button = byTestId("cancel-button") as unknown as HTMLButtonElement;
    button.focus();
    props.ariaDisabled = true;
    await nextTick();
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button.getAttribute("aria-busy")).toBeNull();
    expect(document.activeElement).toBe(button);
    button.click();
    expect(onClick).not.toHaveBeenCalled();
    props.ariaDisabled = false;
    await nextTick();
    button.click();
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("blur validation (touched = visited)", () => {
  it("validates an empty required checkout field on tab-through", async () => {
    await mount(CheckoutForm, { locale: "en" });
    const name = byTestId("checkout-full-name");
    name.focus();
    name.dispatchEvent(new Event("blur", { bubbles: true }));
    await nextTick();
    expect(document.body.textContent).toContain("This field is required.");
  });

  it("validates empty login fields on blur, but not while using the password toggle", async () => {
    await mount(LoginForm, { locale: "en" });
    const email = byTestId("login-email");
    email.dispatchEvent(new Event("blur", { bubbles: true }));
    await nextTick();
    expect(document.body.textContent).toContain("Enter your email.");

    const password = byTestId("login-password");
    const toggle = byTestId("login-password-toggle");
    // Tabbing from the password input to Show stays inside the field.
    password.dispatchEvent(new FocusEvent("blur", { bubbles: true, relatedTarget: toggle }));
    await nextTick();
    expect(document.body.textContent).not.toContain("Enter your password.");
    toggle.click();
    await nextTick();
    expect((password as unknown as HTMLInputElement).type).toBe("text");
    expect(document.body.textContent).not.toContain("Enter your password.");
    // Leaving the whole control validates it.
    toggle.dispatchEvent(new FocusEvent("blur", { bubbles: true, relatedTarget: email }));
    await nextTick();
    expect(document.body.textContent).toContain("Enter your password.");
  });
});

describe("CatalogFilters", () => {
  const baseProps = {
    locale: "en",
    search: "lamp",
    category: "home",
    sort: "relevance",
    minPriceCents: 5000,
    maxPriceCents: undefined,
    showClear: true,
  };

  it("counts active filters, renders removable chips and an Apply button", async () => {
    const onSearch = vi.fn();
    await mount(CatalogFilters, { ...baseProps, "onSearch-input": onSearch });
    expect(byTestId("catalog-filters-toggle").textContent).toContain("Filters (3 active)");
    expect(byTestId("catalog-apply-filters").textContent).toContain("Apply filters");
    byTestId("catalog-chip-search").click();
    expect(onSearch).toHaveBeenCalledWith("");
  });

  it("focuses the invalid price field instead of applying", async () => {
    const onApply = vi.fn();
    await mount(CatalogFilters, { ...baseProps, search: "", onApply });
    type("catalog-min-price", "abc");
    await nextTick();
    byTestId("catalog-filters").dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await nextTick();
    expect(onApply).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(byTestId("catalog-min-price"));
  });
});

describe("CartSummary", () => {
  it("splits available/unavailable counts and shows free-shipping progress", async () => {
    await mount(CartSummary, {
      subtotalCents: 5000,
      totalQuantity: 4,
      availableQuantity: 3,
      unavailableQuantity: 1,
      unavailableCount: 1,
      locale: "en",
      checkoutLabel: "Go to checkout",
      checkoutDisabled: true,
    });
    expect(byTestId("cart-summary-items").textContent).toContain("3 available · 1 unavailable");
    expect(byTestId("cart-free-shipping").textContent).toContain("$25.00");
    expect(byTestId("cart-free-shipping-progress").getAttribute("aria-valuenow")).toBe("67");
  });
});

describe("OrderSummary", () => {
  it("offers a mobile toggle with the total in the header", async () => {
    await mount(OrderSummary, { lines: [], locale: "en" });
    const toggle = byTestId("order-summary-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    toggle.click();
    await nextTick();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(byTestId("order-summary-header-total").textContent).toContain("$7.99");
  });
});

describe("AdminProductForm", () => {
  const initial = {
    slug: "halo-desk-lamp",
    nameEn: "Halo Desk Lamp",
    namePt: "Luminária Halo",
    descriptionEn: "A lamp.",
    descriptionPt: "Uma luminária.",
    category: "home",
    price: "59.99",
    stock: "42",
    rating: "4.6",
  };

  it("warns when the slug changes, uses textareas and locks Cancel while saving", async () => {
    const onCancel = vi.fn();
    await mount(AdminProductForm, {
      initial,
      locale: "en",
      submitLabel: "Save changes",
      editingSlug: "halo-desk-lamp",
      submitting: true,
      onCancel,
    });
    expect(byTestId("admin-description-en").tagName).toBe("TEXTAREA");
    // Locked with aria-disabled, not native disabled: Cancel may hold
    // focus when saving starts and must not drop it, but clicks guard.
    const cancel = byTestId("admin-cancel") as unknown as HTMLButtonElement;
    expect(cancel.disabled).toBe(false);
    expect(cancel.getAttribute("aria-disabled")).toBe("true");
    cancel.focus();
    expect(document.activeElement).toBe(cancel);
    cancel.click();
    expect(onCancel).not.toHaveBeenCalled();
    app?.unmount();
    host?.remove();
    await mount(AdminProductForm, {
      initial,
      locale: "en",
      submitLabel: "Save changes",
      editingSlug: "halo-desk-lamp",
    });
    type("admin-slug", "halo-lamp-v2");
    await nextTick();
    expect(byTestId("admin-slug-warning").textContent).toContain("Changing the slug");
  });

  it("keeps fields readonly while saving and focuses the slug on a server conflict", async () => {
    const props = await mountReactive(AdminProductForm, {
      initial,
      locale: "en",
      submitLabel: "Save changes",
      editingSlug: "halo-desk-lamp",
      submitting: false,
      serverError: undefined,
    });
    const slug = byTestId("admin-slug") as unknown as HTMLInputElement;
    slug.focus();
    props.submitting = true;
    await nextTick();
    expect(slug.disabled).toBe(false);
    expect(slug.readOnly).toBe(true);
    expect(document.activeElement).toBe(slug);
    props.submitting = false;
    (byTestId("admin-save") as unknown as HTMLButtonElement).focus();
    props.serverError = "This slug is already in use.";
    await nextTick();
    await nextTick();
    expect(document.activeElement).toBe(slug);
    expect(document.body.textContent).toContain("This slug is already in use.");
  });
});

describe("EmptyState", () => {
  it("exposes a focusable heading test id for views replacing content", async () => {
    await mount(EmptyState, {
      title: "Your cart is empty",
      description: "Add something first.",
      testId: "checkout-empty",
      headingTestId: "checkout-empty-title",
    });
    const heading = byTestId("checkout-empty-title");
    expect(heading.tagName).toBe("H2");
    expect(heading.getAttribute("tabindex")).toBe("-1");
    heading.focus();
    expect(document.activeElement).toBe(heading);
  });
});
