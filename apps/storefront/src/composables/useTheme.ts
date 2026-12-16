import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";

export type Theme = "light" | "dark";

const STORAGE_KEY = "qa-store-theme";

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function useTheme(): {
  theme: Ref<Theme>;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
} {
  const initial = document.documentElement.dataset.theme;
  const theme = ref<Theme>(initial === "dark" ? "dark" : "light");
  let media: MediaQueryList | undefined;

  function apply(next: Theme) {
    theme.value = next;
    document.documentElement.dataset.theme = next;
  }

  function setTheme(next: Theme) {
    apply(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the theme still applies for the session.
    }
  }

  function toggleTheme() {
    setTheme(theme.value === "dark" ? "light" : "dark");
  }

  function onSystemChange(event: MediaQueryListEvent) {
    if (!storedTheme()) apply(event.matches ? "dark" : "light");
  }

  onMounted(() => {
    apply(storedTheme() ?? systemTheme());
    media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", onSystemChange);
  });

  onBeforeUnmount(() => media?.removeEventListener("change", onSystemChange));

  return { theme, toggleTheme, setTheme };
}
