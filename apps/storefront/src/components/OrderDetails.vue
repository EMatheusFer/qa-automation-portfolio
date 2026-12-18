<script setup lang="ts">
import { computed } from "vue";
import type { Order } from "../checkout/orderApi";
import { formatOrderDate, formatOrderMoney, formatOrderNumber } from "../checkout/orderDisplay";
import { messages, type Locale } from "../i18n/messages";
import OrderStatusBadge from "./OrderStatusBadge.vue";

/**
 * Read-only order snapshot (confirmation + detail): items with the
 * prices actually charged, totals, shipping address and the simulated
 * payment's last-4. Nothing here recomputes from the live catalog.
 * The customer sees the friendly order number ("#1001"); the internal
 * id stays in data attributes for tests, never on screen.
 */
const props = withDefaults(defineProps<{ order: Order; locale?: Locale }>(), {
  locale: "en",
});

const copy = computed(() => messages[props.locale].orders);
const number = computed(() => formatOrderNumber(props.order.orderNumber));
const placedOn = computed(() => formatOrderDate(props.locale, props.order.createdAt));

function money(cents: number): string {
  return formatOrderMoney(props.locale, props.order.currency, cents);
}
</script>

<template>
  <section class="order-details" data-testid="order-details" :data-order-id="order.id">
    <dl class="order-details__meta">
      <div>
        <dt>{{ copy.orderNumber }}</dt>
        <dd data-testid="order-number">{{ number }}</dd>
      </div>
      <div>
        <dt>{{ copy.placedOn }}</dt>
        <dd data-testid="order-placed-on">{{ placedOn }}</dd>
      </div>
      <div>
        <dt>{{ copy.status }}</dt>
        <dd><OrderStatusBadge :locale="locale" test-id="order-status" /></dd>
      </div>
    </dl>

    <h2 class="order-details__heading">{{ copy.items }}</h2>
    <ul class="order-details__items">
      <li
        v-for="item in order.items"
        :key="item.productId"
        :data-testid="`order-item-${item.slug}`"
      >
        <span>{{ item.name[locale] }} × {{ item.quantity }}</span>
        <span class="order-details__money">{{ money(item.lineTotalCents) }}</span>
      </li>
    </ul>

    <dl class="order-details__totals">
      <div>
        <dt>{{ copy.subtotal }}</dt>
        <dd data-testid="order-detail-subtotal">{{ money(order.subtotalCents) }}</dd>
      </div>
      <div>
        <dt>{{ copy.shipping }}</dt>
        <dd data-testid="order-detail-shipping">
          {{ order.shippingCents === 0 ? copy.freeShipping : money(order.shippingCents) }}
        </dd>
      </div>
      <div class="order-details__total">
        <dt>{{ copy.total }}</dt>
        <dd data-testid="order-detail-total">{{ money(order.totalCents) }}</dd>
      </div>
    </dl>

    <div class="order-details__columns">
      <div>
        <h2 class="order-details__heading">{{ copy.shipTo }}</h2>
        <address class="order-details__address" data-testid="order-shipping-address">
          {{ order.shippingAddress.fullName }}<br />
          {{ order.shippingAddress.addressLine }}<br />
          <template v-if="order.shippingAddress.addressLine2">
            {{ order.shippingAddress.addressLine2 }}<br />
          </template>
          {{ order.shippingAddress.city
          }}<template v-if="order.shippingAddress.state">
            , {{ order.shippingAddress.state }}</template
          >
          {{ order.shippingAddress.postalCode }}<br />
          {{ order.shippingAddress.country }}
        </address>
      </div>
      <div>
        <h2 class="order-details__heading">{{ copy.payment }}</h2>
        <p class="order-details__payment" data-testid="order-payment">
          {{ copy.cardEnding(order.payment.last4) }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.order-details {
  display: grid;
  gap: var(--space-6);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.order-details__meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-6);
  margin: 0;
}
.order-details__meta dt,
.order-details__totals dt {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text-muted);
}
.order-details__meta dd {
  margin: var(--space-1) 0 0;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  color: var(--color-text);
  overflow-wrap: anywhere;
}
.order-details__heading {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-text);
}
.order-details__items {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-sm);
  color: var(--color-text);
}
.order-details__items li {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
}
.order-details__money {
  font-family: var(--font-mono);
}
.order-details__totals {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}
.order-details__totals > div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  font-size: var(--text-sm);
}
.order-details__totals dd {
  margin: 0;
  font-family: var(--font-mono);
  color: var(--color-text);
}
.order-details__total {
  font-weight: 700;
}
.order-details__total dd {
  font-size: var(--text-xl);
  font-weight: 700;
}
.order-details__columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: var(--space-6);
}
.order-details__address,
.order-details__payment {
  margin: var(--space-2) 0 0;
  font-style: normal;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
</style>
