<script setup lang="ts">
import { computed } from "vue";
import type { Theme } from "../composables/useTheme";
import { messages, type Locale } from "../i18n/messages";

/**
 * Dark-mode switch, used in the visitor header and in the signed-in
 * user menu so the control is identical in both places. It is a real
 * toggle, not a pair of choices: checked means dark mode is on.
 * Standalone it carries role="switch"; inside the account menu the
 * APG menu pattern asks for menuitemcheckbox instead (a switch is not
 * a valid menu child), with the same aria-checked state and visuals.
 * The visible label is the accessible name (WCAG label-in-name), the
 * whole row is the 44px target, and Space/Enter activate it natively
 * as a button. The shell owns the theme value and its persistence.
 */
const props = withDefaults(
  defineProps<{ theme: Theme; locale?: Locale; testId?: string; menuItem?: boolean }>(),
  {
    locale: "en",
    testId: "theme-toggle",
    menuItem: false,
  },
);
const emit = defineEmits<{ toggle: [] }>();

const label = computed(() => messages[props.locale].header.darkMode);
const checked = computed(() => props.theme === "dark");
</script>

<template>
  <button
    type="button"
    class="theme-toggle"
    :class="{ 'theme-toggle--menu': menuItem, 'theme-toggle--checked': checked }"
    :role="menuItem ? 'menuitemcheckbox' : 'switch'"
    :tabindex="menuItem ? -1 : undefined"
    :aria-checked="checked"
    :data-testid="testId"
    @click="emit('toggle')"
  >
    <span class="theme-toggle__label">{{ label }}</span>
    <span class="theme-toggle__track" aria-hidden="true">
      <span class="theme-toggle__thumb">
        <svg
          v-if="checked"
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
        <svg
          v-else
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path
            d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"
          />
        </svg>
      </span>
    </span>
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
  box-sizing: border-box;
}
.theme-toggle:hover {
  background: var(--color-surface-elevated);
}
.theme-toggle:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
/* Menu variant: a full-width menu row, like the other menu items. */
.theme-toggle--menu {
  display: flex;
  justify-content: space-between;
  width: 100%;
  border: 0;
  background: transparent;
  font-weight: 500;
  text-align: left;
}
.theme-toggle--menu:focus-visible {
  outline-offset: -2px;
  background: var(--color-surface-elevated);
}
.theme-toggle__track {
  display: inline-flex;
  flex: none;
  align-items: center;
  width: 2.75rem;
  height: 1.5rem;
  padding: 0.125rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background: var(--color-surface-elevated);
  box-sizing: border-box;
  transition: background-color 120ms ease;
}
.theme-toggle__thumb {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.125rem;
  height: 1.125rem;
  border-radius: var(--radius-full);
  background: var(--color-surface);
  color: var(--color-text);
  box-shadow: var(--shadow-sm);
  transition: transform 120ms ease;
}
.theme-toggle--checked .theme-toggle__track {
  border-color: var(--color-primary);
  background: var(--color-primary);
}
.theme-toggle--checked .theme-toggle__thumb {
  transform: translateX(1.25rem);
  background: var(--color-on-primary);
  color: var(--color-primary);
}
@media (prefers-reduced-motion: reduce) {
  .theme-toggle__track,
  .theme-toggle__thumb {
    transition: none;
  }
}
</style>
