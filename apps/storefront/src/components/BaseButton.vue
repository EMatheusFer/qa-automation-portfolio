<script setup lang="ts">
/**
 * `loading` keeps the button focusable (`aria-disabled` + click
 * guard) instead of setting native `disabled`: disabling the focused
 * submit/add button mid-request drops keyboard focus to <body>.
 * `ariaDisabled` is the same treatment without the spinner, for a
 * sibling action locked while a request is in flight (admin Cancel
 * while saving/deleting): it may hold focus when the lock starts.
 * `disabled` stays native for actions that are truly unavailable
 * (out of stock, blocked checkout). Loading/ariaDisabled win over
 * disabled so a control focused when its request started keeps focus.
 */
const props = withDefaults(
  defineProps<{
    variant?: "primary" | "secondary" | "danger" | "ghost";
    size?: "sm" | "md" | "lg";
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    loading?: boolean;
    /** Temporarily locked but focusable: aria-disabled + click guard. */
    ariaDisabled?: boolean;
    ariaLabel?: string;
    testId?: string;
  }>(),
  {
    variant: "primary",
    size: "md",
    type: "button",
    disabled: false,
    loading: false,
    ariaDisabled: false,
    ariaLabel: undefined,
    testId: undefined,
  },
);
const emit = defineEmits<{ click: [event: MouseEvent] }>();

function onClick(event: MouseEvent) {
  if (props.loading || props.ariaDisabled) {
    // Guard re-clicks and form submission while keeping focus here.
    event.preventDefault();
    event.stopPropagation();
    return;
  }
  emit("click", event);
}
</script>

<template>
  <button
    :type="type"
    :class="[
      'base-button',
      `base-button--${variant}`,
      `base-button--${size}`,
      { 'base-button--aria-disabled': ariaDisabled && !loading },
    ]"
    :disabled="disabled && !loading && !ariaDisabled"
    :aria-disabled="loading || ariaDisabled || undefined"
    :aria-busy="loading || undefined"
    :aria-label="ariaLabel"
    :data-testid="testId"
    @click="onClick"
  >
    <span v-if="loading" class="base-button__spinner" aria-hidden="true" />
    <slot />
  </button>
</template>

<style scoped>
.base-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  font: inherit;
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 120ms ease,
    color 120ms ease,
    border-color 120ms ease,
    box-shadow 120ms ease,
    transform 120ms ease;
}
/* Every size keeps the 44px minimum touch target (WCAG 2.2 AA). */
.base-button--sm {
  min-height: var(--touch-target-min);
  padding-inline: var(--space-3);
  font-size: var(--text-xs);
}
.base-button--lg {
  min-height: 3.25rem;
  padding-inline: var(--space-6);
  font-size: var(--text-base);
}
.base-button--primary {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.base-button--primary:hover:not(:disabled):not([aria-disabled="true"]) {
  background: var(--color-primary-hover);
}
.base-button--secondary {
  background: var(--color-surface);
  color: var(--color-text);
  border-color: var(--color-border-strong);
}
.base-button--secondary:hover:not(:disabled):not([aria-disabled="true"]) {
  background: var(--color-surface-elevated);
}
.base-button--danger {
  background: var(--color-danger);
  color: var(--color-on-danger);
}
.base-button--danger:hover:not(:disabled):not([aria-disabled="true"]) {
  filter: brightness(0.92);
}
.base-button--ghost {
  background: transparent;
  color: var(--color-text);
}
.base-button--ghost:hover:not(:disabled):not([aria-disabled="true"]) {
  background: var(--color-surface-elevated);
}
.base-button:active:not(:disabled):not([aria-disabled="true"]) {
  transform: translateY(1px);
  box-shadow: inset 0 2px 4px rgb(0 0 0 / 0.25);
  filter: brightness(0.92);
}
.base-button:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.base-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
/* Loading stays at full contrast (it is focusable and readable);
   the spinner + aria-busy carry the state, not a fade. */
.base-button[aria-disabled="true"] {
  cursor: progress;
}
/* Locked-but-focusable (Cancel during a request) reads as disabled:
   faded, not-allowed — only the native attribute is withheld so
   focus survives. */
.base-button--aria-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.base-button__spinner {
  width: 1rem;
  height: 1rem;
  border-radius: var(--radius-full);
  border: 2px solid currentColor;
  border-top-color: transparent;
  animation: base-button-spin 700ms linear infinite;
}
@keyframes base-button-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .base-button {
    transition: none;
  }
  .base-button__spinner {
    animation-duration: 1600ms;
  }
}
</style>
