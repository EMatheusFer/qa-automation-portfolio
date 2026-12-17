<script setup lang="ts">
import { computed } from "vue";
import { FREE_SHIPPING_THRESHOLD_CENTS } from "../checkout/orderApi";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Cart totals box: subtotal of available lines at current prices, an
 * explicit warning when unavailable items are excluded (how many and
 * what to do about them), the shipping note and the checkout action
 * (the view decides where it leads). While checkout is blocked by
 * unavailable items, the button is described by that warning.
 */
const props = withDefaults(
  defineProps<{
    subtotalCents: number;
    totalQuantity: number;
    availableQuantity?: number;
    unavailableQuantity?: number;
    unavailableCount: number;
    locale?: Locale;
    checkoutLabel: string;
    checkoutDisabled?: boolean;
  }>(),
  {
    locale: "en",
    checkoutDisabled: false,
    availableQuantity: undefined,
    unavailableQuantity: undefined,
  },
);
const emit = defineEmits<{ checkout: [] }>();

const copy = computed(() => messages[props.locale].cart);
const missingForFreeShipping = computed(() =>
  Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - props.subtotalCents),
);
const freeShippingPercent = computed(() =>
  Math.min(100, Math.round((props.subtotalCents / FREE_SHIPPING_THRESHOLD_CENTS) * 100)),
);
function money(cents: number): string {
  return new Intl.NumberFormat(props.locale, { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
}
const subtotal = computed(() =>
  new Intl.NumberFormat(props.locale, { style: "currency", currency: "USD" }).format(
    props.subtotalCents / 100,
  ),
);
</script>

<template>
  <section class="cart-summary" data-testid="cart-summary" :aria-label="copy.subtotal">
    <h2 class="cart-summary__title">{{ copy.subtotal }}</h2>
    <p class="cart-summary__items" data-testid="cart-summary-items">
      {{
        unavailableCount > 0 && availableQuantity !== undefined
          ? copy.summarySplit(availableQuantity, unavailableQuantity ?? unavailableCount)
          : copy.items(totalQuantity)
      }}
    </p>
    <p class="cart-summary__subtotal" data-testid="cart-subtotal">{{ subtotal }}</p>
    <FormAlert
      v-if="unavailableCount > 0"
      id="cart-unavailable-warning"
      variant="info"
      test-id="cart-unavailable-warning"
    >
      {{ copy.unavailableWarning(unavailableCount) }}
    </FormAlert>
    <div class="cart-summary__free-shipping" data-testid="cart-free-shipping">
      <p class="cart-summary__shipping">
        {{
          missingForFreeShipping > 0
            ? copy.freeShippingProgress(money(missingForFreeShipping))
            : copy.freeShippingReached
        }}
      </p>
      <div
        class="cart-summary__progress"
        role="progressbar"
        :aria-label="copy.freeShippingLabel"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="freeShippingPercent"
        data-testid="cart-free-shipping-progress"
      >
        <div class="cart-summary__progress-bar" :style="{ width: `${freeShippingPercent}%` }" />
      </div>
    </div>
    <p class="cart-summary__shipping">{{ copy.shippingNote }}</p>
    <BaseButton
      size="lg"
      :disabled="checkoutDisabled"
      :aria-describedby="unavailableCount > 0 ? 'cart-unavailable-warning' : undefined"
      test-id="cart-checkout"
      @click="emit('checkout')"
    >
      {{ checkoutLabel }}
    </BaseButton>
  </section>
</template>

<style scoped>
.cart-summary {
  display: grid;
  gap: var(--space-3);
  padding: var(--space-6);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.cart-summary__title {
  margin: 0;
  font-size: var(--text-lg);
  color: var(--color-text);
}
.cart-summary__items {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.cart-summary__subtotal {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-3xl);
  font-weight: 600;
  color: var(--color-text);
}
.cart-summary__free-shipping {
  display: grid;
  gap: var(--space-2);
}
.cart-summary__progress {
  height: 0.5rem;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  background: var(--color-surface-elevated);
  overflow: hidden;
}
.cart-summary__progress-bar {
  height: 100%;
  background: var(--color-primary);
}
.cart-summary__shipping {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
</style>
