<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { CartLine } from "../cart/cartLogic";
import { messages, type Locale } from "../i18n/messages";
import BaseBadge from "./BaseBadge.vue";
import BaseButton from "./BaseButton.vue";
import QuantitySelector from "./QuantitySelector.vue";

/**
 * One cart line. Testids carry the product slug (unique per line):
 * `cart-item-<slug>`, `cart-quantity-<slug>-input`,
 * `cart-remove-<slug>`, `cart-line-total-<slug>`. Unavailable lines
 * (out of stock, insufficient stock, removed product) stay visible,
 * explain themselves in text and are excluded from the subtotal.
 */
const props = withDefaults(defineProps<{ line: CartLine; locale?: Locale }>(), { locale: "en" });
const emit = defineEmits<{
  "update:quantity": [quantity: number];
  remove: [];
}>();

const copy = computed(() => messages[props.locale].cart);
const key = computed(() => props.line.slug ?? props.line.productId);
const name = computed(() => props.line.name?.[props.locale] ?? copy.value.unknownProduct);
const available = computed(() => props.line.availability === "available");
const unavailableText = computed(() => {
  switch (props.line.availability) {
    case "out-of-stock":
      return copy.value.outOfStockText;
    case "insufficient-stock":
      return copy.value.insufficientText(props.line.stock);
    case "not-found":
      return copy.value.notFoundText;
    default:
      return "";
  }
});

function money(cents: number | null): string {
  if (cents === null) return "—";
  return new Intl.NumberFormat(props.locale, {
    style: "currency",
    currency: props.line.currency,
  }).format(cents / 100);
}
const initials = computed(() =>
  name.value
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase(),
);
</script>

<template>
  <article class="cart-item" :data-testid="`cart-item-${key}`" :data-product-id="line.productId">
    <div class="cart-item__media" aria-hidden="true">
      <span class="cart-item__initials">{{ initials }}</span>
    </div>
    <div class="cart-item__body">
      <div class="cart-item__heading">
        <h2 class="cart-item__name" :data-testid="`cart-item-name-${key}`">
          <RouterLink
            v-if="line.slug && line.availability !== 'not-found'"
            class="cart-item__name-link"
            :to="`/products/${line.slug}`"
            :data-testid="`cart-item-link-${key}`"
          >
            {{ name }}
          </RouterLink>
          <template v-else>{{ name }}</template>
        </h2>
        <BaseBadge v-if="!available" variant="danger" :test-id="`cart-unavailable-badge-${key}`">
          {{ copy.unavailable }}
        </BaseBadge>
      </div>
      <p class="cart-item__unit-price" :data-testid="`cart-unit-price-${key}`">
        {{ money(line.priceCents) }} {{ copy.each }}
      </p>
      <p v-if="!available" class="cart-item__unavailable" :data-testid="`cart-unavailable-${key}`">
        {{ unavailableText }}
      </p>
      <div class="cart-item__actions">
        <QuantitySelector
          :model-value="line.quantity"
          :max="Math.max(line.stock, line.quantity)"
          :locale="locale"
          :label="copy.quantityLabel(name)"
          :disabled="line.availability === 'out-of-stock' || line.availability === 'not-found'"
          :test-id-prefix="`cart-quantity-${key}`"
          @update:model-value="emit('update:quantity', $event)"
        />
        <BaseButton
          variant="ghost"
          :aria-label="copy.removeLabel(name)"
          :test-id="`cart-remove-${key}`"
          @click="emit('remove')"
        >
          {{ copy.remove }}
        </BaseButton>
        <p class="cart-item__total">
          <span class="cart-item__total-label">{{ copy.lineTotal }}:</span>
          <span :data-testid="`cart-line-total-${key}`">{{ money(line.lineTotalCents) }}</span>
        </p>
      </div>
    </div>
  </article>
</template>

<style scoped>
.cart-item {
  display: grid;
  grid-template-columns: 6rem minmax(0, 1fr);
  gap: var(--space-4);
  padding: var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
}
.cart-item__media {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border-radius: var(--radius-md);
  background: var(--color-surface-elevated);
}
.cart-item__initials {
  font-family: var(--font-mono);
  font-size: var(--text-xl);
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}
.cart-item__body {
  display: grid;
  gap: var(--space-2);
}
.cart-item__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.cart-item__name {
  margin: 0;
  font-size: var(--text-lg);
  line-height: var(--leading-heading);
  color: var(--color-text);
}
.cart-item__name-link {
  color: inherit;
  text-decoration: none;
}
.cart-item__name-link:hover {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.cart-item__name-link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.cart-item__unit-price,
.cart-item__unavailable {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.cart-item__unavailable {
  font-weight: 600;
  color: var(--color-text);
}
.cart-item__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--space-4);
  margin-top: var(--space-2);
}
.cart-item__total {
  margin: 0 0 var(--space-2) auto;
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
}
.cart-item__total-label {
  font-family: inherit;
  font-size: var(--text-sm);
  font-weight: 400;
  color: var(--color-text-muted);
  margin-right: var(--space-2);
}
@media (max-width: 32rem) {
  .cart-item {
    grid-template-columns: 1fr;
  }
  .cart-item__media {
    aspect-ratio: 4 / 1;
  }
}
</style>
