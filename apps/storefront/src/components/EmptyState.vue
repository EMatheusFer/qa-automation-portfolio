<script setup lang="ts">
import BaseButton from "./BaseButton.vue";

/**
 * Empty result state: explains why nothing is shown and, when there is
 * a way out (clearing filters), offers it as a real button. Meaning is
 * in the text, never in the icon alone.
 */
withDefaults(
  defineProps<{
    title: string;
    description?: string;
    actionLabel?: string;
    testId?: string;
    actionTestId?: string;
  }>(),
  {
    description: undefined,
    actionLabel: undefined,
    testId: undefined,
    actionTestId: undefined,
  },
);
const emit = defineEmits<{ action: [] }>();
</script>

<template>
  <div class="empty-state" :data-testid="testId">
    <svg
      class="empty-state__icon"
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.8-3.8" />
      <path d="M8.5 11h5" />
    </svg>
    <h2 class="empty-state__title">{{ title }}</h2>
    <p v-if="description" class="empty-state__description">{{ description }}</p>
    <BaseButton
      v-if="actionLabel"
      variant="secondary"
      :test-id="actionTestId"
      @click="emit('action')"
    >
      {{ actionLabel }}
    </BaseButton>
  </div>
</template>

<style scoped>
.empty-state {
  display: grid;
  justify-items: center;
  gap: var(--space-3);
  padding: var(--space-12) var(--space-4);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.empty-state__icon {
  color: var(--color-text-muted);
}
.empty-state__title {
  margin: 0;
  font-size: var(--text-xl);
  line-height: var(--leading-heading);
  color: var(--color-text);
}
.empty-state__description {
  margin: 0;
  max-width: 32rem;
  color: var(--color-text-muted);
}
</style>
