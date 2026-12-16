<script setup lang="ts">
import { computed } from "vue";
import type { Theme } from "../composables/useTheme";

const props = withDefaults(
  defineProps<{ theme: Theme; locale?: "en" | "pt-BR"; testId?: string }>(),
  { locale: "en", testId: "theme-toggle" },
);
const emit = defineEmits<{ toggle: [] }>();

// Visible text names the target theme; the accessible name starts with that
// same text (WCAG label-in-name), in the active locale.
const copy = computed(() =>
  props.locale === "pt-BR"
    ? {
        visible: props.theme === "dark" ? "Claro" : "Escuro",
        ariaLabel:
          props.theme === "dark" ? "Claro: ativar tema claro" : "Escuro: ativar tema escuro",
      }
    : {
        visible: props.theme === "dark" ? "Light" : "Dark",
        ariaLabel:
          props.theme === "dark" ? "Light: switch to light theme" : "Dark: switch to dark theme",
      },
);
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :aria-label="copy.ariaLabel"
    :aria-pressed="props.theme === 'dark'"
    :data-testid="testId"
    @click="emit('toggle')"
  >
    <svg
      v-if="theme === 'dark'"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path
        d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
      />
    </svg>
    <svg
      v-else
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
    </svg>
    <span>{{ copy.visible }}</span>
  </button>
</template>

<style scoped>
.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  min-width: var(--touch-target-min);
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  cursor: pointer;
}
.theme-toggle:hover {
  background: var(--color-surface-elevated);
}
.theme-toggle:active {
  background: var(--color-surface-elevated);
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
</style>
