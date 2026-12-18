<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { Order } from "../checkout/orderApi";
import {
  formatOrderDate,
  formatOrderMoney,
  formatOrderNumber,
  orderItemCount,
  orderItemsSummary,
} from "../checkout/orderDisplay";
import { messages, type Locale } from "../i18n/messages";
import OrderStatusBadge from "./OrderStatusBadge.vue";

/**
 * One order row in My orders, following the recognizable e-commerce
 * pattern: short order number, status badge, long date, summarized
 * items, item count and total, with a clear View details affordance.
 * The whole row is one link to the detail page; its accessible name
 * carries the friendly number, date, status, count and total. The
 * internal id appears only in the data-testid, never on screen.
 * (No buy-again here: out of scope for this slice, by product call.)
 */
const props = withDefaults(defineProps<{ order: Order; locale?: Locale }>(), {
  locale: "en",
});

const copy = computed(() => messages[props.locale].orders);
const number = computed(() => formatOrderNumber(props.order.orderNumber));
const date = computed(() => formatOrderDate(props.locale, props.order.createdAt));
const summary = computed(() => orderItemsSummary(props.locale, props.order));
const count = computed(() => copy.value.itemCount(orderItemCount(props.order)));
const total = computed(() =>
  formatOrderMoney(props.locale, props.order.currency, props.order.totalCents),
);
const ariaLabel = computed(() =>
  copy.value.viewOrderLabel(
    `${number.value}, ${date.value}, ${copy.value.statusConfirmed}, ${count.value}, ${total.value}`,
  ),
);
</script>

<template>
  <RouterLink
    class="order-list-item"
    :to="`/orders/${order.id}`"
    :aria-label="ariaLabel"
    :data-testid="`orders-order-${order.id}`"
  >
    <span class="order-list-item__main">
      <span class="order-list-item__heading">
        <span class="order-list-item__number">{{ number }}</span>
        <OrderStatusBadge :locale="locale" :test-id="`orders-order-${order.id}-status`" />
      </span>
      <span class="order-list-item__date">{{ date }}</span>
      <span class="order-list-item__summary">{{ summary }}</span>
    </span>
    <span class="order-list-item__side">
      <span class="order-list-item__total">{{ total }}</span>
      <span class="order-list-item__count">{{ count }}</span>
      <span class="order-list-item__details">
        {{ copy.viewDetails }}
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </span>
    </span>
  </RouterLink>
</template>

<style scoped>
.order-list-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  min-height: var(--touch-target-min);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  color: var(--color-text);
  text-decoration: none;
  box-sizing: border-box;
}
.order-list-item:hover {
  background: var(--color-surface-elevated);
}
.order-list-item:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.order-list-item__main {
  display: grid;
  gap: var(--space-1);
  min-width: 0;
}
.order-list-item__heading {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}
.order-list-item__number {
  font-size: var(--text-lg);
  font-weight: 700;
  letter-spacing: -0.01em;
}
.order-list-item__date {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
.order-list-item__summary {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
}
.order-list-item__side {
  display: grid;
  justify-items: end;
  gap: var(--space-1);
  margin-left: auto;
  text-align: right;
}
.order-list-item__total {
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: 700;
}
.order-list-item__count {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
.order-list-item__details {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
@media (max-width: 40rem) {
  .order-list-item__side {
    justify-items: start;
    margin-left: 0;
    text-align: left;
  }
}
</style>
