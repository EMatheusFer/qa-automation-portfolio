<script setup lang="ts">
import { computed } from "vue";
import { messages, type Locale } from "../i18n/messages";
import { paginationItems } from "./paginationItems";

/**
 * Accessible pagination: a labelled nav, real buttons (44px targets),
 * `aria-current="page"` on the current page and an accessible name
 * ("Page 2") that contains the visible number. The current page button
 * stays enabled so keyboard focus is never dropped when it becomes
 * current; clicking it is a no-op in the parent.
 */
const props = withDefaults(
  defineProps<{
    page: number;
    totalPages: number;
    locale?: Locale;
    testId?: string;
  }>(),
  { locale: "en", testId: "pagination" },
);
const emit = defineEmits<{ change: [page: number] }>();

const copy = computed(() => messages[props.locale].catalog);
const items = computed(() => paginationItems(props.page, props.totalPages));
</script>

<template>
  <nav class="pagination" :aria-label="copy.paginationLabel" :data-testid="testId">
    <button
      type="button"
      class="pagination__button pagination__button--nav"
      :disabled="page <= 1"
      data-testid="pagination-previous"
      @click="emit('change', page - 1)"
    >
      {{ copy.previousPage }}
    </button>
    <template v-for="(item, index) in items" :key="`${item}-${index}`">
      <span v-if="item === 'ellipsis'" class="pagination__ellipsis" aria-hidden="true">…</span>
      <button
        v-else
        type="button"
        class="pagination__button"
        :class="{ 'pagination__button--current': item === page }"
        :aria-current="item === page ? 'page' : undefined"
        :aria-label="copy.pageLabel(item)"
        :data-testid="`pagination-page-${item}`"
        @click="emit('change', item)"
      >
        {{ item }}
      </button>
    </template>
    <button
      type="button"
      class="pagination__button pagination__button--nav"
      :disabled="page >= totalPages"
      data-testid="pagination-next"
      @click="emit('change', page + 1)"
    >
      {{ copy.nextPage }}
    </button>
  </nav>
</template>

<style scoped>
.pagination {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}
.pagination__button {
  min-width: var(--touch-target-min);
  min-height: var(--touch-target-min);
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
.pagination__button:hover:not(:disabled) {
  background: var(--color-surface-elevated);
}
.pagination__button:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.pagination__button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.pagination__button--current {
  background: var(--color-primary);
  color: var(--color-on-primary);
  border-color: var(--color-primary);
}
.pagination__button--current:hover {
  background: var(--color-primary-hover);
}
.pagination__ellipsis {
  padding: 0 var(--space-1);
  color: var(--color-text-muted);
}
</style>
