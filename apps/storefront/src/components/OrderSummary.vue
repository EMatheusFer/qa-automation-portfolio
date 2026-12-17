<script setup lang="ts">
import { computed, ref, useId } from "vue";
import type { CartLine } from "../cart/cartLogic";
import { FREE_SHIPPING_THRESHOLD_CENTS, shippingForSubtotal } from "../checkout/orderApi";
import { messages, type Locale } from "../i18n/messages";

/**
 * Checkout totals: available lines, subtotal, shipping (free at/above
 * US$ 75, flat US$ 7.99 below — same rule as the API) and total. The
 * free-shipping hint names exactly how much is missing.
 */
const props = withDefaults(defineProps<{ lines: CartLine[]; locale?: Locale }>(), {
  locale: "en",
});

const copy = computed(() => messages[props.locale].checkout);
// Mobile: the summary sits above the form, collapsed to title + total
// until expanded. Desktop always shows it (sticky, see CheckoutView);
// the toggle only exists in the mobile layout (CSS).
const expanded = ref(false);
const contentId = useId();
const availableLines = computed(() =>
  props.lines.filter((line) => line.availability === "available"),
);
const subtotalCents = computed(() =>
  availableLines.value.reduce((sum, line) => sum + line.lineTotalCents, 0),
);
const shippingCents = computed(() => shippingForSubtotal(subtotalCents.value));
const totalCents = computed(() => subtotalCents.value + shippingCents.value);
const missingForFreeShipping = computed(() =>
  Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents.value),
);

function money(cents: number): string {
  return new Intl.NumberFormat(props.locale, { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}
</script>

<template>
  <section class="order-summary" data-testid="order-summary" :aria-label="copy.summaryTitle">
    <div class="order-summary__header">
      <h2 class="order-summary__title">{{ copy.summaryTitle }}</h2>
      <span class="order-summary__header-total" data-testid="order-summary-header-total">
        {{ money(totalCents) }}
      </span>
      <button
        type="button"
        class="order-summary__toggle"
        :aria-expanded="expanded"
        :aria-controls="contentId"
        data-testid="order-summary-toggle"
        @click="expanded = !expanded"
      >
        {{ expanded ? copy.hideSummary : copy.showSummary }}
      </button>
    </div>
    <div
      :id="contentId"
      class="order-summary__content"
      :class="{ 'order-summary__content--collapsed': !expanded }"
    >
      <ul class="order-summary__lines">
        <li
          v-for="line in availableLines"
          :key="line.productId"
          class="order-summary__line"
          :data-testid="`order-summary-line-${line.slug ?? line.productId}`"
        >
          <span> {{ line.name?.[locale] }} {{ copy.quantity(line.quantity) }} </span>
          <span class="order-summary__money">{{ money(line.lineTotalCents) }}</span>
        </li>
      </ul>
      <dl class="order-summary__totals">
        <div>
          <dt>{{ copy.subtotal }}</dt>
          <dd data-testid="order-subtotal">{{ money(subtotalCents) }}</dd>
        </div>
        <div>
          <dt>{{ copy.shipping }}</dt>
          <dd data-testid="order-shipping">
            {{ shippingCents === 0 ? copy.freeShipping : money(shippingCents) }}
          </dd>
        </div>
        <div class="order-summary__total">
          <dt>{{ copy.total }}</dt>
          <dd data-testid="order-total">{{ money(totalCents) }}</dd>
        </div>
      </dl>
      <p
        v-if="missingForFreeShipping > 0"
        class="order-summary__hint"
        data-testid="order-free-shipping-hint"
      >
        {{ copy.freeShippingHint(money(missingForFreeShipping)) }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.order-summary {
  display: grid;
  gap: var(--space-4);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.order-summary__header {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}
.order-summary__header-total {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: 700;
  color: var(--color-text);
}
.order-summary__toggle {
  display: none;
  align-items: center;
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
.order-summary__toggle:hover {
  background: var(--color-surface-elevated);
}
.order-summary__toggle:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.order-summary__content {
  display: grid;
  gap: var(--space-4);
}
@media (max-width: 56rem) {
  .order-summary__toggle {
    display: inline-flex;
  }
  .order-summary__content--collapsed {
    display: none;
  }
}
.order-summary__title {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-text);
}
.order-summary__lines {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--text-sm);
  color: var(--color-text);
}
.order-summary__line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
}
.order-summary__money {
  font-family: var(--font-mono);
}
.order-summary__totals {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
}
.order-summary__totals > div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.order-summary__totals dd {
  margin: 0;
  font-family: var(--font-mono);
  color: var(--color-text);
}
.order-summary__total {
  font-size: var(--text-base) !important;
  font-weight: 700;
}
.order-summary__total dd {
  font-size: var(--text-xl);
  font-weight: 700;
}
.order-summary__hint {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
</style>
