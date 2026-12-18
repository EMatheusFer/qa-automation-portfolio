// @vitest-environment happy-dom
import { createApp, h, type App } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme, type Theme } from "./useTheme";

/**
 * Theme persistence tests: a stored choice wins over the system,
 * prefers-color-scheme is the fallback (and is followed live while
 * nothing is stored), and every explicit change is persisted and
 * reflected on <html data-theme> — the attribute the pre-paint script
 * in index.html sets, so there is no theme flash on reload.
 */

const STORAGE_KEY = "qa-store-theme";

let app: App | undefined;
let host: HTMLElement | undefined;
let systemDark = false;
let systemListeners: ((event: MediaQueryListEvent) => void)[] = [];

function mockMatchMedia() {
  systemListeners = [];
  window.matchMedia = vi.fn((query: string) => ({
    matches: systemDark,
    media: query,
    onchange: null,
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      systemListeners.push(listener);
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      systemListeners = systemListeners.filter((candidate) => candidate !== listener);
    },
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(() => false),
  })) as unknown as typeof window.matchMedia;
}

function fireSystemChange(matches: boolean) {
  systemDark = matches;
  for (const listener of systemListeners) {
    listener({ matches } as MediaQueryListEvent);
  }
}

function mountTheme() {
  let captured: ReturnType<typeof useTheme> | undefined;
  host = document.createElement("div");
  document.body.append(host);
  app = createApp({
    setup() {
      captured = useTheme();
      return () => h("div");
    },
  });
  app.mount(host);
  if (!captured) throw new Error("useTheme was not captured");
  return captured;
}

beforeEach(() => {
  systemDark = false;
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
  mockMatchMedia();
});

afterEach(() => {
  app?.unmount();
  host?.remove();
  app = undefined;
  host = undefined;
  document.body.innerHTML = "";
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

describe("useTheme", () => {
  it("falls back to prefers-color-scheme when nothing is stored", () => {
    systemDark = true;
    const { theme } = mountTheme();
    expect(theme.value).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    // Following the system is not a stored choice.
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("lets a stored choice win over the system preference", () => {
    systemDark = true;
    window.localStorage.setItem(STORAGE_KEY, "light");
    const { theme } = mountTheme();
    expect(theme.value).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("persists explicit changes and reflects them on <html>", () => {
    const { theme, setTheme, toggleTheme } = mountTheme();
    expect(theme.value).toBe("light");

    setTheme("dark");
    expect(theme.value).toBe("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("dark");

    toggleTheme();
    expect(theme.value).toBe("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe("light");
  });

  it("follows live system changes only while nothing is stored", () => {
    const { theme, setTheme } = mountTheme();
    fireSystemChange(true);
    expect(theme.value).toBe("dark");

    const stored: Theme = "light";
    setTheme(stored);
    fireSystemChange(true);
    expect(theme.value).toBe("light");
  });
});
