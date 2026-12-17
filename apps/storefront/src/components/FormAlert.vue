<script setup lang="ts">
import { computed } from "vue";

/**
 * Form-level message (generic login error, lockout wait, reset notice).
 * Meaning is never color alone: an icon plus text, `role="alert"` for
 * errors and `role="status"` for neutral/positive news. The root is
 * focusable with tabindex="-1" so a failed submit can move focus here
 * when the error belongs to the whole form, not one field.
 */
const props = withDefaults(
  defineProps<{
    variant?: "danger" | "success" | "info";
    title?: string;
    testId?: string;
    /** Set false when a persistent live region elsewhere announces
     *  the same message, so it is not announced twice. */
    live?: boolean;
  }>(),
  { variant: "info", title: undefined, testId: undefined, live: true },
);

const role = computed(() =>
  props.live ? (props.variant === "danger" ? "alert" : "status") : undefined,
);
</script>

<template>
  <div
    :class="['form-alert', `form-alert--${variant}`]"
    :role="role"
    tabindex="-1"
    :data-testid="testId"
  >
    <svg
      class="form-alert__icon"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <template v-if="variant === 'success'">
        <circle cx="12" cy="12" r="9" />
        <path d="m8.5 12.5 2.5 2.5 5-5" />
      </template>
      <template v-else-if="variant === 'danger'">
        <path d="M12 3 2.5 20h19L12 3Z" />
        <path d="M12 10v4" />
        <path d="M12 17.5h.01" />
      </template>
      <template v-else>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5" />
        <path d="M12 7.5h.01" />
      </template>
    </svg>
    <div class="form-alert__body">
      <p v-if="title" class="form-alert__title">{{ title }}</p>
      <div class="form-alert__message"><slot /></div>
    </div>
  </div>
</template>

<style scoped>
.form-alert {
  display: flex;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-left-width: 4px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: var(--text-sm);
}
.form-alert:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.form-alert--danger {
  border-color: var(--color-danger);
  color: var(--color-danger);
}
.form-alert--success {
  border-color: var(--color-success);
  color: var(--color-success);
}
.form-alert__icon {
  flex: none;
  margin-top: 0.125rem;
}
.form-alert__title {
  margin: 0 0 var(--space-1);
  font-weight: 600;
}
.form-alert__message :deep(p) {
  margin: 0;
}
</style>
