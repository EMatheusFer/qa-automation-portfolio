<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

/**
 * Link styled as a button for navigation actions (View cart, Continue
 * shopping, Browse catalog). It stays a real anchor — middle-click,
 * copy-link and screen-reader link semantics all keep working — with
 * the same variants, hover and 44px target as BaseButton.
 */
withDefaults(
  defineProps<{
    to: RouteLocationRaw;
    variant?: "primary" | "secondary" | "ghost";
    size?: "sm" | "md" | "lg";
    ariaLabel?: string;
    ariaCurrent?: "page" | undefined;
    testId?: string;
  }>(),
  {
    variant: "primary",
    size: "md",
    ariaLabel: undefined,
    ariaCurrent: undefined,
    testId: undefined,
  },
);
</script>

<template>
  <RouterLink
    :to="to"
    :class="['base-link-button', `base-link-button--${variant}`, `base-link-button--${size}`]"
    :aria-label="ariaLabel"
    :aria-current="ariaCurrent"
    :data-testid="testId"
  >
    <slot />
  </RouterLink>
</template>

<style scoped>
.base-link-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1;
  text-decoration: none;
  transition:
    background-color 120ms ease,
    color 120ms ease,
    border-color 120ms ease;
}
.base-link-button--sm {
  padding-inline: var(--space-3);
  font-size: var(--text-xs);
}
.base-link-button--lg {
  min-height: 3.25rem;
  padding-inline: var(--space-6);
  font-size: var(--text-base);
}
.base-link-button--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.base-link-button--primary:hover {
  background: var(--color-primary-hover);
}
.base-link-button--secondary {
  background: var(--color-surface);
  color: var(--color-text);
  border-color: var(--color-border-strong);
}
.base-link-button--secondary:hover {
  background: var(--color-surface-elevated);
}
.base-link-button--ghost {
  background: transparent;
  color: var(--color-text);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.base-link-button--ghost:hover {
  background: var(--color-surface-elevated);
}
.base-link-button:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .base-link-button {
    transition: none;
  }
}
</style>
