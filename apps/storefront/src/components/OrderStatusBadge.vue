<script setup lang="ts">
import { computed } from "vue";
import { messages, type Locale } from "../i18n/messages";

/**
 * Order status pill. Meaning is in the text, never color alone: the
 * check icon is decorative and the label reads "Confirmed" /
 * "Confirmado". Monochrome tokens keep it inside the design system
 * in both themes.
 */
const props = withDefaults(defineProps<{ locale?: Locale; testId?: string }>(), {
  locale: "en",
  testId: undefined,
});
const label = computed(() => messages[props.locale].orders.statusConfirmed);
</script>

<template>
  <span class="order-status-badge" :data-testid="testId">
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
    {{ label }}
  </span>
</template>

<style scoped>
.order-status-badge {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  padding: var(--space-1) var(--space-2);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background: var(--color-surface-elevated);
  color: var(--color-text);
  font-size: var(--text-xs);
  font-weight: 700;
  line-height: 1.4;
}
</style>
