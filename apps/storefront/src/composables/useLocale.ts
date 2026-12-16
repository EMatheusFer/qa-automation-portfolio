import { computed, ref, watch, type ComputedRef, type Ref } from "vue";
import { messages, type Locale, type Messages } from "../i18n/messages";

const LOCALE_STORAGE_KEY = "qa-store-locale";

function storedLocale(): Locale {
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === "pt-BR" ? "pt-BR" : "en";
  } catch {
    return "en";
  }
}

/**
 * App-wide locale state (module singleton, like the session store):
 * one choice for the whole store, persisted, with the document language
 * kept in sync for assistive technology.
 */
const locale = ref<Locale>(typeof window === "undefined" ? "en" : storedLocale());

watch(
  locale,
  (next) => {
    if (typeof document !== "undefined") document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the locale still applies.
    }
  },
  { immediate: true },
);

export function useLocale(): {
  locale: Ref<Locale>;
  copy: ComputedRef<Messages>;
  setLocale: (next: Locale) => void;
} {
  const copy = computed(() => messages[locale.value]);
  function setLocale(next: Locale) {
    locale.value = next;
  }
  return { locale, copy, setLocale };
}
