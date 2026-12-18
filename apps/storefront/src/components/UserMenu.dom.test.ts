// @vitest-environment happy-dom
import { createApp, h, nextTick, reactive, type App } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionStatus } from "../auth/useSession";
import type { Theme } from "../composables/useTheme";
import type { Locale } from "../i18n/messages";
import AppHeader from "./AppHeader.vue";
import UserMenu from "./UserMenu.vue";

/**
 * DOM interaction tests for the header user menu (happy-dom, free).
 * They lock the APG menu-button behavior that SSR tests cannot see:
 * keyboard opening/navigation, focus destinations on Escape/Tab,
 * focus retention on non-interactive presses and during sign-out,
 * radio choices keeping the menu open, and the panel staying inside
 * a 375px viewport. Mounted with plain createApp + reactive state —
 * no extra test-utils dependency.
 */

const USER = {
  id: "user_1",
  name: "Matheus Ferreira",
  email: "matheus@example.com",
  createdAt: "2026-12-16T10:00:00.000Z",
  role: "customer" as const,
};

let app: App | undefined;
let host: HTMLElement | undefined;

afterEach(() => {
  app?.unmount();
  host?.remove();
  app = undefined;
  host = undefined;
  document.body.innerHTML = "";
});

async function settle() {
  await nextTick();
  await nextTick();
}

function byTestId(testId: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!element) throw new Error(`missing [data-testid="${testId}"]`);
  return element;
}

function maybeByTestId(testId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
}

function keydown(target: HTMLElement, key: string, init: KeyboardEventInit = {}): boolean {
  return target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
  );
}

function pointerdown(target: HTMLElement): boolean {
  return target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true }));
}

interface MenuState {
  locale: Locale;
  theme: Theme;
  user: typeof USER;
  signingOut: boolean;
  signOutCalls: number;
  onSignOut: () => void;
}

async function mountMenu(overrides: Partial<MenuState> = {}) {
  const state = reactive<MenuState>({
    locale: "en",
    theme: "light",
    user: USER,
    signingOut: false,
    signOutCalls: 0,
    onSignOut: () => {
      state.signingOut = true;
    },
    ...overrides,
  });
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
  });
  await router.push("/");
  await router.isReady();
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h("div", [
        h("button", { id: "before", type: "button" }, "Before"),
        h(UserMenu, {
          locale: state.locale,
          theme: state.theme,
          user: state.user,
          signingOut: state.signingOut,
          "onSet-theme": (theme: Theme) => {
            state.theme = theme;
          },
          "onSet-locale": (locale: Locale) => {
            state.locale = locale;
          },
          "onSign-out": () => {
            state.signOutCalls += 1;
            state.onSignOut();
          },
        }),
        h("button", { id: "after", type: "button" }, "After"),
      ]),
  });
  app.use(router);
  app.mount(host);
  await settle();
  return { state, router };
}

async function openWithKeyboard(key = "Enter") {
  const trigger = byTestId("header-user-menu-button");
  trigger.focus();
  keydown(trigger, key);
  await settle();
  return trigger;
}

describe("UserMenu keyboard opening and navigation", () => {
  it("opens with Enter, focuses the first item, Escape refocuses the trigger", async () => {
    await mountMenu();
    const trigger = await openWithKeyboard("Enter");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(byTestId("header-user-menu")).toBeTruthy();
    expect(document.activeElement).toBe(byTestId("user-menu-my-account"));

    keydown(document.activeElement as HTMLElement, "Escape");
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });

  it("opens with Space and toggles closed from the trigger", async () => {
    await mountMenu();
    const trigger = await openWithKeyboard(" ");
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    trigger.focus();
    keydown(trigger, " ");
    // Keyup is canceled so the browser cannot fire a second click.
    expect(
      trigger.dispatchEvent(
        new KeyboardEvent("keyup", { key: " ", bubbles: true, cancelable: true }),
      ),
    ).toBe(false);
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("opens with ArrowDown/ArrowUp and wraps with Home/End", async () => {
    await mountMenu();
    const trigger = byTestId("header-user-menu-button");
    trigger.focus();
    keydown(trigger, "ArrowUp");
    await settle();
    expect(document.activeElement).toBe(byTestId("user-menu-sign-out"));

    // Wrap: ArrowDown from the last item lands on the first, and back.
    keydown(document.activeElement as HTMLElement, "ArrowDown");
    expect(document.activeElement).toBe(byTestId("user-menu-my-account"));
    keydown(document.activeElement as HTMLElement, "ArrowUp");
    expect(document.activeElement).toBe(byTestId("user-menu-sign-out"));

    keydown(document.activeElement as HTMLElement, "Home");
    expect(document.activeElement).toBe(byTestId("user-menu-my-account"));
    keydown(document.activeElement as HTMLElement, "End");
    expect(document.activeElement).toBe(byTestId("user-menu-sign-out"));
    keydown(document.activeElement as HTMLElement, "ArrowUp");
    expect(document.activeElement).toBe(byTestId("user-menu-locale-pt"));
    keydown(document.activeElement as HTMLElement, "ArrowDown");
    expect(document.activeElement).toBe(byTestId("user-menu-sign-out"));
  });

  it("Tab closes to the next focusable, Shift+Tab to the previous", async () => {
    await mountMenu();
    await openWithKeyboard();
    keydown(document.activeElement as HTMLElement, "Tab");
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement?.id).toBe("after");

    await openWithKeyboard();
    keydown(document.activeElement as HTMLElement, "Tab", { shiftKey: true });
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement?.id).toBe("before");
  });

  it("activates links with Enter and closes the menu", async () => {
    const { router } = await mountMenu();
    await openWithKeyboard();
    keydown(document.activeElement as HTMLElement, "Enter");
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/account"));
    expect(maybeByTestId("header-user-menu")).toBeNull();
  });

  it("Escape and arrows still work if focus was lost to the body", async () => {
    await mountMenu();
    const trigger = await openWithKeyboard();
    (document.activeElement as HTMLElement).blur();
    expect(document.activeElement).toBe(document.body);
    keydown(document.body, "ArrowDown");
    expect(document.activeElement).toBe(byTestId("user-menu-my-account"));

    (document.activeElement as HTMLElement).blur();
    keydown(document.body, "Escape");
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe("UserMenu pointer behavior", () => {
  it("toggles on trigger click and closes on outside pointer-down", async () => {
    await mountMenu();
    const trigger = byTestId("header-user-menu-button");
    trigger.click();
    await settle();
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(document.activeElement).toBe(byTestId("user-menu-my-account"));

    pointerdown(document.getElementById("after") as HTMLElement);
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
  });

  it("pressing the identity area keeps focus and the menu open", async () => {
    await mountMenu();
    const trigger = await openWithKeyboard();
    const themeDark = byTestId("user-menu-theme-toggle");
    themeDark.focus();

    // Non-interactive press must be default-prevented so the browser
    // does not move focus to <body> and strand the keyboard user.
    const notPrevented = pointerdown(byTestId("user-menu-name"));
    await settle();
    expect(notPrevented).toBe(false);
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(document.activeElement).toBe(themeDark);

    keydown(themeDark, "Escape");
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("dark-mode switch and language radios apply, stay open and keep focus", async () => {
    const { state } = await mountMenu();
    await openWithKeyboard();

    const themeSwitch = byTestId("user-menu-theme-toggle");
    expect(themeSwitch.getAttribute("role")).toBe("menuitemcheckbox");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("false");
    expect(themeSwitch.textContent).toContain("Dark mode");
    themeSwitch.focus();
    // Space toggles the switch on (dark), the menu stays open.
    keydown(themeSwitch, " ");
    await settle();
    expect(state.theme).toBe("dark");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("true");
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(document.activeElement).toBe(themeSwitch);
    // Activating again toggles it back off (light).
    themeSwitch.click();
    await settle();
    expect(state.theme).toBe("light");
    expect(themeSwitch.getAttribute("aria-checked")).toBe("false");
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(document.activeElement).toBe(themeSwitch);

    const localePt = byTestId("user-menu-locale-pt");
    localePt.focus();
    keydown(localePt, "Enter");
    await settle();
    expect(state.locale).toBe("pt-BR");
    expect(localePt.getAttribute("aria-checked")).toBe("true");
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(document.activeElement).toBe(localePt);
  });
});

describe("UserMenu sign-out focus", () => {
  it("keeps focus while signing out, ignores repeats, Escape still closes", async () => {
    const { state } = await mountMenu();
    const trigger = await openWithKeyboard();
    const signOut = byTestId("user-menu-sign-out");
    signOut.focus();
    signOut.click();
    await settle();

    expect(state.signOutCalls).toBe(1);
    expect(signOut.getAttribute("aria-disabled")).toBe("true");
    expect((signOut as HTMLButtonElement).disabled).toBe(false);
    expect(signOut.textContent).toContain("Signing out…");
    expect(document.activeElement).toBe(signOut);
    expect(maybeByTestId("header-user-menu")).not.toBeNull();

    // Repeated activation while in flight is a no-op.
    signOut.click();
    keydown(signOut, "Enter");
    await settle();
    expect(state.signOutCalls).toBe(1);
    expect(document.activeElement).toBe(signOut);

    keydown(signOut, "Escape");
    await settle();
    expect(maybeByTestId("header-user-menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("failure keeps the menu open with focus on sign out for a retry", async () => {
    const { state } = await mountMenu();
    await openWithKeyboard();
    const signOut = byTestId("user-menu-sign-out");
    signOut.focus();
    signOut.click();
    await settle();
    expect(document.activeElement).toBe(signOut);

    state.signingOut = false; // shell reports the failure, menu stays
    await settle();
    expect(maybeByTestId("header-user-menu")).not.toBeNull();
    expect(signOut.getAttribute("aria-disabled")).toBeNull();
    expect(document.activeElement).toBe(signOut);

    signOut.click();
    await settle();
    expect(state.signOutCalls).toBe(2);
  });
});

describe("AppHeader sign-out success focus", () => {
  async function mountHeader() {
    const state = reactive({
      sessionStatus: "authenticated" as SessionStatus,
      user: USER as typeof USER | null,
      signingOut: false,
    });
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:pathMatch(.*)*", component: { render: () => h("div") } }],
    });
    await router.push("/");
    await router.isReady();
    host = document.createElement("div");
    document.body.append(host);
    app = createApp({
      render: () =>
        h("div", [
          h(AppHeader, {
            locale: "en",
            theme: "light",
            sessionStatus: state.sessionStatus,
            user: state.user,
            cartCount: 0,
            signingOut: state.signingOut,
            "onSign-out": () => {
              state.signingOut = true;
            },
          }),
          h("input", { id: "outside-input", type: "text" }),
        ]),
    });
    app.use(router);
    app.mount(host);
    await settle();
    return state;
  }

  it("lands focus on Sign in after the menu unmounts", async () => {
    const state = await mountHeader();
    const trigger = byTestId("header-user-menu-button");
    trigger.focus();
    keydown(trigger, "Enter");
    await settle();
    const signOut = byTestId("user-menu-sign-out");
    signOut.focus();
    signOut.click();
    await settle();
    expect(document.activeElement).toBe(signOut);

    // Success: session becomes anonymous, visitor header replaces menu.
    state.signingOut = false;
    state.sessionStatus = "anonymous";
    state.user = null;
    await settle();
    expect(maybeByTestId("header-user-menu-button")).toBeNull();
    expect(document.activeElement).toBe(byTestId("header-sign-in"));
  });

  it("never steals focus from a form when the session expires", async () => {
    const state = await mountHeader();
    const input = document.getElementById("outside-input") as HTMLElement;
    input.focus();
    state.sessionStatus = "anonymous";
    state.user = null;
    await settle();
    expect(document.activeElement).toBe(input);
  });
});

describe("UserMenu mobile anchoring (375px)", () => {
  function setViewportWidth(width: number) {
    Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
    Object.defineProperty(document.documentElement, "clientWidth", {
      value: width,
      configurable: true,
    });
  }

  function stubRootRect(left: number, right: number) {
    const root = byTestId("header-user-menu-button").parentElement as HTMLElement;
    root.getBoundingClientRect = () =>
      ({
        left,
        right,
        width: right - left,
        top: 0,
        bottom: 44,
        height: 44,
        x: left,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    return root;
  }

  function panelViewportBounds(rootLeft: number) {
    const panel = byTestId("header-user-menu");
    const left = rootLeft + Number.parseFloat(panel.style.left);
    const width = Number.parseFloat(panel.style.width);
    return { left, width, right: left + width };
  }

  it("clamps a left-wrapped trigger with a long name inside the viewport", async () => {
    setViewportWidth(375);
    await mountMenu({
      user: { ...USER, name: "Ana Maria de Souza Ferreira", email: "ana@example.com" },
    });
    stubRootRect(16, 196); // header wrapped: trigger near the left edge
    byTestId("header-user-menu-button").click();
    await settle();

    const bounds = panelViewportBounds(16);
    expect(bounds.left).toBeGreaterThanOrEqual(16);
    expect(bounds.right).toBeLessThanOrEqual(375 - 16);
    expect(bounds.width).toBe(272);
  });

  it("right-aligns to a right-edge trigger and re-clamps on resize", async () => {
    setViewportWidth(375);
    await mountMenu();
    stubRootRect(179, 359); // trigger at the right edge
    byTestId("header-user-menu-button").click();
    await settle();

    let bounds = panelViewportBounds(179);
    expect(bounds.right).toBe(359);
    expect(bounds.left).toBeGreaterThanOrEqual(16);

    setViewportWidth(320);
    window.dispatchEvent(new Event("resize"));
    await settle();
    bounds = panelViewportBounds(179);
    expect(bounds.right).toBeLessThanOrEqual(320 - 16);
    expect(bounds.left).toBeGreaterThanOrEqual(16);
  });
});
