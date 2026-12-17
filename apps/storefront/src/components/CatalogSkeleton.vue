<script setup lang="ts">
/**
 * Loading placeholder for the product grid. The status text is what
 * assistive technology hears (`role="status"`); the pulsing blocks are
 * decorative and hidden from it. Motion respects reduced-motion via
 * the global stylesheet rule.
 */
withDefaults(
  defineProps<{
    label: string;
    count?: number;
    testId?: string;
  }>(),
  { count: 8, testId: "catalog-loading" },
);
</script>

<template>
  <div class="catalog-skeleton" role="status" :aria-label="label" :data-testid="testId">
    <div class="catalog-skeleton__grid" aria-hidden="true">
      <div v-for="index in count" :key="index" class="catalog-skeleton__card">
        <div class="catalog-skeleton__media" />
        <div class="catalog-skeleton__line catalog-skeleton__line--short" />
        <div class="catalog-skeleton__line" />
        <div class="catalog-skeleton__line catalog-skeleton__line--medium" />
      </div>
    </div>
    <p class="catalog-skeleton__label">{{ label }}</p>
  </div>
</template>

<style scoped>
.catalog-skeleton__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--space-4);
}
.catalog-skeleton__card {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.catalog-skeleton__media {
  aspect-ratio: 4 / 3;
  border-radius: var(--radius-md);
  background: var(--color-surface-elevated);
  animation: catalog-skeleton-pulse 1400ms ease-in-out infinite;
}
.catalog-skeleton__line {
  height: 1rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-elevated);
  animation: catalog-skeleton-pulse 1400ms ease-in-out infinite;
}
.catalog-skeleton__line--short {
  width: 40%;
}
.catalog-skeleton__line--medium {
  width: 65%;
}
.catalog-skeleton__label {
  margin: var(--space-4) 0 0;
  text-align: center;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
@keyframes catalog-skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
</style>
