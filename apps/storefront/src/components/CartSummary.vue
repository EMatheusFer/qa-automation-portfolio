<script setup lang="ts">
import { computed } from "vue";
import { messages, type Locale } from "../i18n/messages";
import BaseButton from "./BaseButton.vue";
import FormAlert from "./FormAlert.vue";

/**
 * Cart totals box: subtotal of available lines at current prices, an
 * explicit warning when unavailable items are excluded, the shipping
 * note and the checkout action (the view decides where it leads).
 */
const props = withDefaults(
  defineProps<{
    subtotalCents: number;
    totalQuantity: number;
    unavailableCount: number;
    locale?: Locale;
    checkoutLabel: string;
    checkoutDisabled?: boolean;
    note?: string;
  }>(),
  { locale: "en", checkoutDisabled: false, note: undefined },
);
const emit = defineEmits<{ checkout: [] }>();

const copy = computed(() => messages[props.locale].cart);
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
      {{ copy.items(totalQuantity) }}
    </p>
    <p class="cart-summary__subtotal" data-testid="cart-subtotal">{{ subtotal }}</p>
    <FormAlert v-if="unavailableCount > 0" variant="info" test-id="cart-unavailable-warning">
      {{ copy.unavailableWarning(unavailableCount) }}
    </FormAlert>
    <p class="cart-summary__shipping">{{ copy.shippingNote }}</p>
    <BaseButton
      size="lg"
      :disabled="checkoutDisabled"
      test-id="cart-checkout"
      @click="emit('checkout')"
    >
      {{ checkoutLabel }}
    </BaseButton>
    <p v-if="note" class="cart-summary__note" data-testid="cart-summary-note">{{ note }}</p>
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
.cart-summary__shipping,
.cart-summary__note {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
</style>
