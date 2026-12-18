// @vitest-environment happy-dom
import { createApp, h, nextTick, ref, type App } from "vue";
import { afterEach, describe, expect, it } from "vitest";
import type { Theme } from "../composables/useTheme";
import ThemeToggle from "./ThemeToggle.vue";

/**
 * Dark-mode switch tests (happy-dom, free): the standalone header
 * switch and the account-menu variant share visuals and aria-checked
 * state; only the role differs (switch vs menuitemcheckbox, per APG).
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

async function mountToggle(props: Record<string, unknown>) {
  const theme = ref<Theme>(props.theme === "dark" ? "dark" : "light");
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    render: () =>
      h(ThemeToggle, {
        ...props,
        theme: theme.value,
        onToggle: () => {
          theme.value = theme.value === "dark" ? "light" : "dark";
        },
      }),
  });
  app.mount(host);
  await nextTick();
  return theme;
}

describe("ThemeToggle switch", () => {
  it("is an unchecked switch labelled Dark mode in light, toggling on and off", async () => {
    const theme = await mountToggle({ theme: "light", locale: "en" });
    const toggle = byTestId("theme-toggle");
    expect(toggle.getAttribute("role")).toBe("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    expect(toggle.textContent).toContain("Dark mode");
    // A native button: focusable and keyboard-activatable.
    expect(toggle.tagName).toBe("BUTTON");
    toggle.focus();
    expect(document.activeElement).toBe(toggle);

    toggle.click();
    await nextTick();
    expect(theme.value).toBe("dark");
    expect(toggle.getAttribute("aria-checked")).toBe("true");

    toggle.click();
    await nextTick();
    expect(theme.value).toBe("light");
    expect(toggle.getAttribute("aria-checked")).toBe("false");
  });

  it("is a checked switch labelled Modo escuro in Portuguese dark", async () => {
    await mountToggle({ theme: "dark", locale: "pt-BR" });
    const toggle = byTestId("theme-toggle");
    expect(toggle.getAttribute("role")).toBe("switch");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.textContent).toContain("Modo escuro");
  });

  it("uses menuitemcheckbox with roving tabindex inside the account menu", async () => {
    await mountToggle({
      theme: "dark",
      locale: "en",
      menuItem: true,
      testId: "user-menu-theme-toggle",
    });
    const toggle = byTestId("user-menu-theme-toggle");
    expect(toggle.getAttribute("role")).toBe("menuitemcheckbox");
    expect(toggle.getAttribute("aria-checked")).toBe("true");
    expect(toggle.getAttribute("tabindex")).toBe("-1");
    expect(document.querySelectorAll('[data-testid="user-menu-theme-toggle"]')).toHaveLength(1);
  });
});
