// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSession } from "../auth/useSession";
import AccountView from "../views/AccountView.vue";
import CheckoutView from "../views/CheckoutView.vue";
import AccountAddressSection from "./AccountAddressSection.vue";
import AccountProfileForm from "./AccountProfileForm.vue";
import CheckoutForm from "./CheckoutForm.vue";

// View-level tests below drive the real Account/Checkout views with
// the real session singleton; only the network edges (account API,
// cart store) are mocked, so a session user switch can be simulated
// exactly like the focus refresh discovering another tab's sign-in.
const accountApiMock = vi.hoisted(() => ({
  getAddress: vi.fn(),
  saveAddress: vi.fn(),
  deleteAddress: vi.fn(),
  updateProfile: vi.fn(),
}));

vi.mock("../account/accountApi", () => ({
  accountApi: accountApiMock,
  AccountApiError: class AccountApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly field: string | undefined;
    constructor(status: number, code: string, message: string, field?: string) {
      super(message);
      this.status = status;
      this.code = code;
      this.field = field;
    }
  },
}));

vi.mock("../composables/useCart", async () => {
  const { computed, ref } = await import("vue");
  const line = {
    productId: "prod_lamp",
    slug: "aurora-lamp",
    name: { en: "Aurora Lamp", "pt-BR": "Luminária Aurora" },
    priceCents: 5999,
    currency: "USD",
    quantity: 1,
    stock: 10,
    availability: "available" as const,
    lineTotalCents: 5999,
  };
  const cart = {
    lines: ref([line]),
    status: ref("ready" as const),
    totals: computed(() => ({
      subtotalCents: 5999,
      totalQuantity: 1,
      availableQuantity: 1,
      unavailableQuantity: 0,
      unavailableCount: 0,
    })),
    refresh: vi.fn(async () => undefined),
  };
  return { useCart: () => cart };
});

/**
 * DOM tests for My account profile/saved address and checkout
 * prefill: disabled/save/cancel semantics, per-field errors with
 * focus on the first invalid field, two-step delete, live-region
 * success, values preserved on API error, and saved-address prefill
 * that stays editable without overwriting typed fields. The last
 * suite mounts the real views and switches the session user
 * mid-screen (multi-tab sign-in) to pin the isolation: drafts, an
 * open address form, a delete confirmation, in-flight results and
 * the checkout prefill must never leak to the next user.
 */

let app: App | undefined;
let host: HTMLElement | undefined;

beforeEach(() => {
  for (const mock of Object.values(accountApiMock)) mock.mockReset();
});

afterEach(() => {
  useSession().clearLocal();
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

async function mountReactive(component: Component, initialProps: Record<string, unknown>) {
  const props = reactive({ ...initialProps });
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({ render: () => h(component, { ...props }) });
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

function select(testId: string, value: string) {
  const element = byTestId(testId) as unknown as HTMLSelectElement;
  element.value = value;
  element.dispatchEvent(new Event("change", { bubbles: true }));
  return element;
}

function submit(testId: string) {
  byTestId(testId).dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

const USER = {
  id: "usr_1",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

const ADDRESS = {
  fullName: "Matheus Ferreira",
  addressLine: "Rua das Flores, 123",
  addressLine2: "Apto 42",
  city: "Teresópolis",
  state: "RJ",
  postalCode: "25960-000",
  country: "BR",
};

describe("AccountProfileForm", () => {
  it("prefills the name, disables Save while unchanged/invalid, and Cancel restores", async () => {
    const onSave = vi.fn();
    await mountReactive(AccountProfileForm, { user: USER, locale: "en", onSave });
    const name = byTestId("account-profile-name") as unknown as HTMLInputElement;
    const save = byTestId("account-profile-save") as unknown as HTMLButtonElement;
    expect(name.value).toBe("Matheus Ferreira");
    expect(save.disabled).toBe(true);
    expect(byTestId("account-email").textContent).toContain("matheus@example.com");
    expect(byTestId("account-member-since").textContent).toContain("December 16, 2026");
    expect(byTestId("account-profile-readonly-note").textContent).toContain("cannot be changed");
    expect(document.querySelector('input[data-testid="account-email"]')).toBeNull();

    type("account-profile-name", "   ");
    await nextTick();
    expect(save.disabled).toBe(true);
    name.dispatchEvent(new Event("blur", { bubbles: true }));
    await nextTick();
    expect(document.body.textContent).toContain("Enter your name.");
    expect(name.getAttribute("aria-invalid")).toBe("true");

    byTestId("account-profile-cancel").click();
    await nextTick();
    expect(name.value).toBe("Matheus Ferreira");
    expect(document.activeElement).toBe(name);
    expect(save.disabled).toBe(true);

    type("account-profile-name", "  Matheus QA Lead  ");
    await nextTick();
    expect(save.disabled).toBe(false);
    submit("account-profile-form");
    expect(onSave).toHaveBeenCalledWith("Matheus QA Lead");
  });

  it("announces success in a live region and preserves the draft on API error", async () => {
    const props = await mountReactive(AccountProfileForm, {
      user: USER,
      locale: "pt-BR",
      successNonce: 0,
      errorNonce: 0,
    });
    type("account-profile-name", "Matheus QA");
    await nextTick();

    props.errorNonce = 1;
    await nextTick();
    await nextTick();
    const alert = byTestId("account-profile-error");
    expect(alert.getAttribute("role")).toBe("alert");
    expect(document.activeElement).toBe(alert);
    expect((byTestId("account-profile-name") as unknown as HTMLInputElement).value).toBe(
      "Matheus QA",
    );

    props.errorNonce = 0;
    props.user = { ...USER, name: "Matheus QA" };
    props.successNonce = 1;
    await nextTick();
    await nextTick();
    const success = byTestId("account-profile-success");
    expect(success.getAttribute("aria-live")).toBe("polite");
    expect(success.textContent).toContain("Perfil salvo.");
    expect((byTestId("account-profile-save") as unknown as HTMLButtonElement).disabled).toBe(true);
    expect(document.activeElement).toBe(byTestId("account-profile-name"));
  });
});

describe("AccountAddressSection", () => {
  it("shows loading, empty and load-error states with retry", async () => {
    const onRetry = vi.fn();
    const props = await mountReactive(AccountAddressSection, {
      locale: "en",
      status: "loading",
      address: null,
      onRetry,
    });
    expect(byTestId("account-address-loading").textContent).toContain("Loading");
    props.status = "ready";
    await nextTick();
    expect(byTestId("account-address-empty").textContent).toContain("No saved address yet");
    expect(byTestId("account-address-add")).toBeTruthy();

    props.status = "error";
    await nextTick();
    expect(byTestId("account-address-error").getAttribute("role")).toBe("alert");
    byTestId("account-address-retry").click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("validates per field, focuses the first invalid one, and saves a PT address without state", async () => {
    const onSave = vi.fn();
    await mountReactive(AccountAddressSection, {
      locale: "en",
      status: "ready",
      address: null,
      onSave,
    });
    byTestId("account-address-add").click();
    await nextTick();
    expect(document.activeElement).toBe(byTestId("account-address-full-name"));

    submit("account-address-form");
    await nextTick();
    expect(document.activeElement).toBe(byTestId("account-address-full-name"));
    expect(document.body.textContent).toContain("This field is required.");

    type("account-address-full-name", "Matheus Ferreira");
    type("account-address-address-line", "Rua das Flores, 123");
    type("account-address-city", "Lisboa");
    type("account-address-postal-code", "1000-100");
    select("account-address-country", "PT");
    await nextTick();
    expect(byTestId("account-address-state").parentElement?.parentElement?.textContent).toContain(
      "optional",
    );
    submit("account-address-form");
    expect(onSave).toHaveBeenCalledWith({
      fullName: "Matheus Ferreira",
      addressLine: "Rua das Flores, 123",
      city: "Lisboa",
      state: "",
      postalCode: "1000-100",
      country: "PT",
    });
  });

  it("keeps typed values and focuses the alert when saving fails", async () => {
    const props = await mountReactive(AccountAddressSection, {
      locale: "en",
      status: "ready",
      address: ADDRESS,
      initialMode: "form",
      errorKind: null,
      errorNonce: 0,
    });
    type("account-address-city", "Petrópolis");
    await nextTick();
    props.errorKind = "save";
    props.errorNonce = 1;
    await nextTick();
    await nextTick();
    expect((byTestId("account-address-city") as unknown as HTMLInputElement).value).toBe(
      "Petrópolis",
    );
    expect(document.activeElement).toBe(byTestId("account-address-save-error"));
  });

  it("formats the saved address and deletes only after inline confirmation", async () => {
    const onDelete = vi.fn();
    const props = await mountReactive(AccountAddressSection, {
      locale: "pt-BR",
      status: "ready",
      address: ADDRESS,
      successKind: null,
      successNonce: 0,
      onDelete,
    });
    const summary = byTestId("account-address-summary");
    expect(summary.textContent).toContain("Matheus Ferreira");
    expect(summary.textContent).toContain("Rua das Flores, 123");
    expect(summary.textContent).toContain("Apto 42");
    expect(summary.textContent).toContain("Teresópolis");
    expect(summary.textContent).toContain("Brasil");

    byTestId("account-address-delete").click();
    await nextTick();
    expect(onDelete).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(byTestId("account-address-delete-confirmation"));
    byTestId("account-address-cancel-delete").click();
    await nextTick();
    expect(document.activeElement).toBe(byTestId("account-address-delete"));

    byTestId("account-address-delete").click();
    await nextTick();
    byTestId("account-address-confirm-delete").click();
    expect(onDelete).toHaveBeenCalledTimes(1);

    props.address = null;
    props.successKind = "deleted";
    props.successNonce = 1;
    await nextTick();
    await nextTick();
    expect(byTestId("account-address-empty")).toBeTruthy();
    expect(byTestId("account-address-success").textContent).toContain("excluído");
    expect(document.activeElement).toBe(byTestId("account-address-add"));
  });

  it("locks the form with the house submitting pattern", async () => {
    await mountReactive(AccountAddressSection, {
      locale: "en",
      status: "ready",
      address: ADDRESS,
      initialMode: "form",
      submitting: true,
    });
    expect((byTestId("account-address-city") as unknown as HTMLInputElement).readOnly).toBe(true);
    const save = byTestId("account-address-save") as unknown as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    expect(save.getAttribute("aria-disabled")).toBe("true");
    expect(save.getAttribute("aria-busy")).toBe("true");
    expect(save.textContent).toContain("Saving");
    expect(byTestId("account-address-cancel").getAttribute("aria-disabled")).toBe("true");
  });
});

describe("CheckoutForm saved-address prefill", () => {
  it("prefills name/address, keeps the session email, and stays editable", async () => {
    const onSubmit = vi.fn();
    await mountReactive(CheckoutForm, {
      locale: "en",
      initialName: "Session Name",
      initialEmail: "session@example.com",
      initialAddress: ADDRESS,
      onSubmit,
    });
    expect((byTestId("checkout-full-name") as unknown as HTMLInputElement).value).toBe(
      "Matheus Ferreira",
    );
    expect((byTestId("checkout-email") as unknown as HTMLInputElement).value).toBe(
      "session@example.com",
    );
    expect((byTestId("checkout-city") as unknown as HTMLInputElement).value).toBe("Teresópolis");

    type("checkout-city", "Petrópolis");
    type("checkout-card-number", "4242424242424242");
    type("checkout-card-expiry", "1230");
    type("checkout-card-cvc", "123");
    await nextTick();
    submit("checkout-form");
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ city: "Petrópolis", email: "session@example.com" }),
    );
  });

  it("applies a late-arriving saved address only to untouched fields", async () => {
    const props = await mountReactive(CheckoutForm, {
      locale: "en",
      initialName: "Session Name",
      initialEmail: "session@example.com",
      initialAddress: null,
    });
    type("checkout-city", "Typed City");
    await nextTick();
    props.initialAddress = ADDRESS;
    await nextTick();
    expect((byTestId("checkout-city") as unknown as HTMLInputElement).value).toBe("Typed City");
    expect((byTestId("checkout-address") as unknown as HTMLInputElement).value).toBe(
      "Rua das Flores, 123",
    );
    expect((byTestId("checkout-full-name") as unknown as HTMLInputElement).value).toBe(
      "Matheus Ferreira",
    );
  });
});

describe("session user switch isolation (multi-tab)", () => {
  const USER_B = {
    id: "usr_2",
    name: "Beatriz Lima",
    email: "beatriz@example.com",
    createdAt: "2026-12-17T10:00:00.000Z",
    role: "customer" as const,
  };
  const ADDRESS_B = {
    fullName: "Beatriz Lima",
    addressLine: "Rua Augusta, 45",
    city: "Lisboa",
    state: "",
    postalCode: "1000-100",
    country: "PT",
  };

  async function mountView(view: Component) {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
    });
    await router.push("/");
    await router.isReady();
    host = document.createElement("div");
    document.body.append(host);
    app = createApp({ render: () => h(view) });
    app.use(router);
    app.mount(host);
    await nextTick();
  }

  function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((settle) => {
      resolve = settle;
    });
    return { promise, resolve };
  }

  function inputValue(testId: string): string {
    return (byTestId(testId) as unknown as HTMLInputElement).value;
  }

  it("discards the profile draft and the open address form when the user switches", async () => {
    accountApiMock.getAddress.mockResolvedValueOnce(ADDRESS).mockResolvedValueOnce(ADDRESS_B);
    useSession().signIn(USER);
    await mountView(AccountView);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Teresópolis"),
    );

    // User A leaves a profile draft and an edited address form open.
    type("account-profile-name", "Draft Of A");
    byTestId("account-address-edit").click();
    await nextTick();
    type("account-address-city", "Cidade Rascunho A");
    await nextTick();
    expect(inputValue("account-address-city")).toBe("Cidade Rascunho A");

    // Another tab signed in as B; the focus refresh swaps the session.
    useSession().signIn(USER_B);
    await nextTick();

    // Nothing of A survives: no draft, no open form, no A address.
    expect(inputValue("account-profile-name")).toBe("Beatriz Lima");
    expect(byTestId("account-email").textContent).toContain("beatriz@example.com");
    expect((byTestId("account-profile-save") as unknown as HTMLButtonElement).disabled).toBe(true);
    expect(document.querySelector('[data-testid="account-address-form"]')).toBeNull();
    expect(document.body.textContent).not.toContain("Draft Of A");
    expect(document.body.textContent).not.toContain("Cidade Rascunho A");
    expect(document.body.textContent).not.toContain("Rua das Flores");

    // B's own address is fetched and shown instead.
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Lisboa"),
    );
    expect(accountApiMock.getAddress).toHaveBeenCalledTimes(2);
    expect(accountApiMock.saveAddress).not.toHaveBeenCalled();
    expect(accountApiMock.updateProfile).not.toHaveBeenCalled();
  });

  it("discards a pending delete confirmation when the user switches", async () => {
    accountApiMock.getAddress.mockResolvedValueOnce(ADDRESS).mockResolvedValueOnce(ADDRESS_B);
    accountApiMock.deleteAddress.mockResolvedValue(undefined);
    useSession().signIn(USER);
    await mountView(AccountView);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Teresópolis"),
    );

    byTestId("account-address-delete").click();
    await nextTick();
    expect(byTestId("account-address-delete-confirmation")).toBeTruthy();

    useSession().signIn(USER_B);
    await nextTick();

    // The confirmation A armed is gone; B's address needs a fresh,
    // deliberate delete flow — and nothing was deleted meanwhile.
    expect(
      document.querySelector('[data-testid="account-address-delete-confirmation"]'),
    ).toBeNull();
    expect(document.body.textContent).not.toContain("Rua das Flores");
    expect(accountApiMock.deleteAddress).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Lisboa"),
    );

    byTestId("account-address-delete").click();
    await nextTick();
    byTestId("account-address-confirm-delete").click();
    await vi.waitFor(() => expect(byTestId("account-address-empty")).toBeTruthy());
    expect(accountApiMock.deleteAddress).toHaveBeenCalledTimes(1);
  });

  it("drops in-flight profile/address save results after the user switches", async () => {
    const profileSave = deferred<typeof USER>();
    const addressSave = deferred<typeof ADDRESS>();
    accountApiMock.getAddress.mockResolvedValueOnce(ADDRESS).mockResolvedValueOnce(ADDRESS_B);
    accountApiMock.updateProfile.mockReturnValue(profileSave.promise);
    accountApiMock.saveAddress.mockReturnValue(addressSave.promise);
    useSession().signIn(USER);
    await mountView(AccountView);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Teresópolis"),
    );

    // Both saves for A are in flight when the session switches to B.
    type("account-profile-name", "Matheus Renamed");
    await nextTick();
    submit("account-profile-form");
    byTestId("account-address-edit").click();
    await nextTick();
    type("account-address-city", "Petrópolis");
    submit("account-address-form");
    expect(accountApiMock.updateProfile).toHaveBeenCalledTimes(1);
    expect(accountApiMock.saveAddress).toHaveBeenCalledTimes(1);

    useSession().signIn(USER_B);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Lisboa"),
    );

    // A's late answers must not rename B, overwrite B's address or
    // announce success on B's screen.
    profileSave.resolve({ ...USER, name: "Matheus Renamed" });
    addressSave.resolve({ ...ADDRESS, city: "Petrópolis" });
    await nextTick();
    await nextTick();
    expect(inputValue("account-profile-name")).toBe("Beatriz Lima");
    expect(byTestId("account-address-summary").textContent).toContain("Lisboa");
    expect(document.body.textContent).not.toContain("Petrópolis");
    expect(document.body.textContent).not.toContain("Profile saved.");
    expect(document.body.textContent).not.toContain("Address saved.");
  });

  it("drops an in-flight delete result after the user switches", async () => {
    const deletion = deferred<undefined>();
    accountApiMock.getAddress.mockResolvedValueOnce(ADDRESS).mockResolvedValueOnce(ADDRESS_B);
    accountApiMock.deleteAddress.mockReturnValue(deletion.promise);
    useSession().signIn(USER);
    await mountView(AccountView);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Teresópolis"),
    );

    byTestId("account-address-delete").click();
    await nextTick();
    byTestId("account-address-confirm-delete").click();
    expect(accountApiMock.deleteAddress).toHaveBeenCalledTimes(1);

    useSession().signIn(USER_B);
    await vi.waitFor(() =>
      expect(byTestId("account-address-summary").textContent).toContain("Lisboa"),
    );

    // A's delete landing late must not blank B's loaded address.
    deletion.resolve(undefined);
    await nextTick();
    await nextTick();
    expect(byTestId("account-address-summary").textContent).toContain("Lisboa");
    expect(document.querySelector('[data-testid="account-address-empty"]')).toBeNull();
    expect(document.body.textContent).not.toContain("Saved address deleted.");
  });

  it("resets and refetches the checkout prefill when the user switches", async () => {
    accountApiMock.getAddress.mockResolvedValueOnce(ADDRESS).mockResolvedValueOnce(ADDRESS_B);
    useSession().signIn(USER);
    await mountView(CheckoutView);
    await vi.waitFor(() => expect(inputValue("checkout-city")).toBe("Teresópolis"));
    expect(inputValue("checkout-email")).toBe("matheus@example.com");

    // A edits the prefill and types a card before the switch.
    type("checkout-city", "Typed By A");
    type("checkout-card-number", "4242424242424242");
    await nextTick();

    useSession().signIn(USER_B);
    await nextTick();

    // No trace of A's address, edits or card; B's session data shows.
    expect(document.body.textContent).not.toContain("Rua das Flores");
    expect(inputValue("checkout-city")).not.toBe("Typed By A");
    expect(inputValue("checkout-city")).not.toBe("Teresópolis");
    expect(inputValue("checkout-card-number")).toBe("");
    expect(inputValue("checkout-email")).toBe("beatriz@example.com");

    // The prefill refetches and applies B's saved address.
    await vi.waitFor(() => expect(inputValue("checkout-city")).toBe("Lisboa"));
    expect(inputValue("checkout-full-name")).toBe("Beatriz Lima");
    expect(inputValue("checkout-address")).toBe("Rua Augusta, 45");
    expect(accountApiMock.getAddress).toHaveBeenCalledTimes(2);
  });
});
