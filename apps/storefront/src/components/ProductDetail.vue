<script setup lang="ts">
import { computed } from "vue";
import { messages, type Locale } from "../i18n/messages";
import { stockState } from "../product/productDetail";
import BaseBadge from "./BaseBadge.vue";
import BaseButton from "./BaseButton.vue";
import QuantitySelector from "./QuantitySelector.vue";

export interface ProductDetailProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  priceCents: number;
  currency: string;
  stock: number;
  rating: number;
}

/**
 * Presentational product detail: name, rating, price, description,
 * exact stock state and the quantity + add-to-cart action. Out of
 * stock disables both controls and says so in text (never color
 * alone); low stock names the remaining units.
 */
const props = withDefaults(
  defineProps<{
    product: ProductDetailProduct;
    quantity: number;
    locale?: Locale;
    adding?: boolean;
  }>(),
  { locale: "en", adding: false },
);
const emit = defineEmits<{
  "update:quantity": [value: number];
  "add-to-cart": [quantity: number];
}>();

const copy = computed(() => messages[props.locale].product);
const price = computed(() =>
  new Intl.NumberFormat(props.locale, {
    style: "currency",
    currency: props.product.currency,
  }).format(props.product.priceCents / 100),
);
const state = computed(() => stockState(props.product.stock));
const stockBadge = computed(() => {
  if (state.value === "out-of-stock")
    return { variant: "danger" as const, label: copy.value.outOfStock };
  if (state.value === "low-stock")
    return { variant: "warning" as const, label: copy.value.lowStock };
  return { variant: "success" as const, label: copy.value.inStock };
});
const stockText = computed(() => {
  if (state.value === "out-of-stock") return copy.value.unavailableText;
  if (state.value === "low-stock") return copy.value.onlyLeft(props.product.stock);
  return copy.value.unitsAvailable(props.product.stock);
});
const initials = computed(() =>
  props.product.name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase(),
);
</script>

<template>
  <article class="product-detail" data-testid="product-detail" :data-product-id="product.id">
    <div class="product-detail__media" aria-hidden="true">
      <span class="product-detail__initials">{{ initials }}</span>
    </div>
    <div class="product-detail__body">
      <div class="product-detail__meta">
        <span class="product-detail__category" data-testid="product-detail-category">
          {{ product.category }}
        </span>
        <BaseBadge :variant="stockBadge.variant" test-id="product-detail-stock-badge">
          {{ stockBadge.label }}
        </BaseBadge>
      </div>
      <h1 class="product-detail__name" tabindex="-1" data-testid="product-detail-name">
        {{ product.name }}
      </h1>
      <p class="product-detail__rating">
        <span aria-hidden="true">★</span>
        <span class="sr-only">{{ copy.rating }}:</span>
        <span data-testid="product-detail-rating">{{ product.rating.toFixed(1) }}/5</span>
      </p>
      <p class="product-detail__price" data-testid="product-detail-price">{{ price }}</p>
      <p class="product-detail__description" data-testid="product-detail-description">
        {{ product.description }}
      </p>
      <p class="product-detail__stock" data-testid="product-detail-stock" aria-live="polite">
        {{ stockText }}
      </p>
      <div class="product-detail__actions">
        <QuantitySelector
          :model-value="quantity"
          :max="product.stock"
          :locale="locale"
          :disabled="state === 'out-of-stock'"
          :item-name="product.name"
          :hint="
            state !== 'out-of-stock' && quantity >= product.stock
              ? messages[locale].cart.maxStock(product.stock)
              : undefined
          "
          test-id-prefix="product-quantity"
          @update:model-value="emit('update:quantity', $event)"
        />
        <BaseButton
          size="lg"
          :disabled="state === 'out-of-stock'"
          :loading="adding"
          test-id="product-add-to-cart"
          @click="emit('add-to-cart', quantity)"
        >
          {{ state === "out-of-stock" ? copy.outOfStock : copy.addToCart }}
        </BaseButton>
      </div>
    </div>
  </article>
</template>

<style scoped>
.product-detail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: var(--space-8);
  align-items: start;
}
.product-detail__media {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface-elevated);
}
.product-detail__initials {
  font-family: var(--font-mono);
  font-size: var(--text-4xl);
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}
.product-detail__body {
  display: grid;
  gap: var(--space-3);
}
.product-detail__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.product-detail__category {
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.product-detail__name {
  margin: 0;
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
  color: var(--color-text);
}
.product-detail__name:focus {
  outline: none;
}
.product-detail__rating {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.product-detail__price {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-3xl);
  font-weight: 600;
  color: var(--color-text);
}
.product-detail__description {
  margin: 0;
  max-width: 36rem;
  color: var(--color-text-muted);
}
.product-detail__stock {
  margin: 0;
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--color-text);
}
.product-detail__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: var(--space-4);
  margin-top: var(--space-2);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
@media (max-width: 48rem) {
  .product-detail {
    grid-template-columns: 1fr;
  }
  .product-detail__name {
    font-size: var(--text-3xl);
  }
}
</style>
