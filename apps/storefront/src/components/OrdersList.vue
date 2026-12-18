<script setup lang="ts">
import { computed } from "vue";
import type { Order } from "../checkout/orderApi";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import EmptyState from "./EmptyState.vue";
import OrderListItem from "./OrderListItem.vue";

/**
 * Presentational My orders list: loading, empty (with a catalog CTA),
 * error with retry, or the orders newest first — sorting is the
 * caller's contract (the API already returns newest first), this
 * component renders in the order it receives. No search, filter or
 * pagination in this slice, by product call.
 */
const props = withDefaults(
  defineProps<{
    locale?: Locale;
    status: "loading" | "ready" | "error";
    orders: Order[];
  }>(),
  { locale: "en" },
);
const emit = defineEmits<{ retry: []; browse: [] }>();
const copy = computed(() => messages[props.locale].orders);
</script>

<template>
  <p v-if="status === 'loading'" data-testid="orders-loading" aria-live="polite">
    {{ copy.loading }}
  </p>

  <div v-else-if="status === 'error'" class="orders-list__error" data-testid="orders-error">
    <p role="alert">{{ copy.error }}</p>
    <BaseButton variant="secondary" test-id="orders-retry" @click="emit('retry')">
      {{ copy.retry }}
    </BaseButton>
  </div>

  <EmptyState
    v-else-if="orders.length === 0"
    :title="copy.emptyTitle"
    :description="copy.emptyText"
    :action-label="copy.browseCatalog"
    test-id="orders-empty"
    action-test-id="orders-empty-browse"
    @action="emit('browse')"
  />

  <ul v-else class="orders-list" data-testid="orders-list">
    <li v-for="order in orders" :key="order.id">
      <OrderListItem :order="order" :locale="locale" />
    </li>
  </ul>
</template>

<style scoped>
.orders-list {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}
.orders-list__error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
}
.orders-list__error p {
  margin: 0;
  color: var(--color-text);
}
</style>
