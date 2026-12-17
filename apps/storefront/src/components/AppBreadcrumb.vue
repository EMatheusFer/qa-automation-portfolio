<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from "vue-router";

export interface BreadcrumbItem {
  label: string;
  /** Omit on the current page item; it renders as plain text. */
  to?: RouteLocationRaw;
  testId: string;
}

/**
 * Breadcrumb trail (WCAG 2.2 AA): a labelled nav with an ordered list,
 * separators hidden from assistive technology, and `aria-current="page"`
 * on the last item, which is not a link.
 */
defineProps<{ items: BreadcrumbItem[]; label: string }>();
</script>

<template>
  <nav class="breadcrumb" :aria-label="label" data-testid="breadcrumb">
    <ol class="breadcrumb__list">
      <li v-for="(item, index) in items" :key="item.testId" class="breadcrumb__item">
        <span v-if="index > 0" class="breadcrumb__separator" aria-hidden="true">/</span>
        <RouterLink
          v-if="item.to"
          class="breadcrumb__link"
          :to="item.to"
          :data-testid="item.testId"
        >
          {{ item.label }}
        </RouterLink>
        <span v-else class="breadcrumb__current" aria-current="page" :data-testid="item.testId">
          {{ item.label }}
        </span>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.breadcrumb__list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-sm);
}
.breadcrumb__item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}
.breadcrumb__separator {
  color: var(--color-text-muted);
}
.breadcrumb__link {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  color: var(--color-text-muted);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.breadcrumb__link:hover {
  color: var(--color-text);
}
.breadcrumb__link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.breadcrumb__current {
  font-weight: 600;
  color: var(--color-text);
}
</style>
