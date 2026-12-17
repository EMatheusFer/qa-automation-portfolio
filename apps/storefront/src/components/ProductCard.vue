<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { messages, type Locale } from "../i18n/messages";
import BaseBadge from "./BaseBadge.vue";
import BaseButton from "./BaseButton.vue";

export interface ProductCardProduct {
  id: string;
  slug?: string;
  name: string;
  description?: string;
  category: string;
  priceCents: number;
  currency: string;
  stock: number;
  rating: number;
}

/**
 * Catalog card. Media + name (+ meta/description) form one extended
 * link target well above 44px; the footer (price + add) stays outside
 * it so the button is never nested in a link. The stock badge only
 * appears when it carries news (low / out) — a badge on every card is
 * noise. Out of stock disables the button and says so on the button.
 * Footers align across a row (`margin-top: auto`) and the description
 * clamps to two lines so cards in a grid share a rhythm.
 */
const props = withDefaults(
  defineProps<{
    product: ProductCardProduct;
    locale?: Locale;
    /** This card's add-to-cart request is in flight. */
    adding?: boolean;
    testId?: string;
  }>(),
  { locale: "en", adding: false, testId: undefined },
);
const emit = defineEmits<{ "add-to-cart": [productId: string] }>();

const copy = computed(() => messages[props.locale].product);
const price = computed(() =>
  new Intl.NumberFormat(props.locale, {
    style: "currency",
    currency: props.product.currency,
  }).format(props.product.priceCents / 100),
);
const stockBadge = computed(() => {
  if (props.product.stock <= 0) return { variant: "danger" as const, label: copy.value.outOfStock };
  if (props.product.stock <= 5) return { variant: "warning" as const, label: copy.value.lowStock };
  return null;
});
const outOfStock = computed(() => props.product.stock <= 0);
const cardTestId = computed(() => props.testId ?? `product-card-${props.product.id}`);
// Visible CTA text stays short; the accessible name adds the product name
// after it, keeping the visible text at the start (label-in-name).
const addAriaLabel = computed(() =>
  outOfStock.value
    ? `${copy.value.outOfStock}: ${props.product.name}`
    : `${copy.value.addToCart}: ${props.product.name}`,
);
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
  <article class="product-card" :data-testid="cardTestId" :data-product-id="product.id">
    <!-- No aria-label on the link: it would replace the contents and
         hide category, stock badge and rating from assistive tech.
         The accessible name comes from the visible text instead. -->
    <component
      :is="product.slug ? RouterLink : 'div'"
      class="product-card__link"
      :to="product.slug ? `/products/${product.slug}` : undefined"
      :data-testid="product.slug ? `product-link-${product.id}` : undefined"
    >
      <span class="product-card__media" aria-hidden="true">
        <span class="product-card__initials">{{ initials }}</span>
      </span>
      <span class="product-card__body">
        <span class="product-card__meta">
          <span class="product-card__category" :data-testid="`product-category-${product.id}`">
            {{ product.category }}
          </span>
          <BaseBadge
            v-if="stockBadge"
            :variant="stockBadge.variant"
            :test-id="`product-stock-badge-${product.id}`"
          >
            {{ stockBadge.label }}
          </BaseBadge>
        </span>
        <h3 class="product-card__name" :data-testid="`product-name-${product.id}`">
          {{ product.name }}
        </h3>
        <span v-if="product.description" class="product-card__description">
          {{ product.description }}
        </span>
        <span class="product-card__rating">
          <span aria-hidden="true">★</span>
          <span class="sr-only">{{ copy.rating }}:</span>
          {{ product.rating.toFixed(1) }}/5
        </span>
      </span>
    </component>
    <div class="product-card__footer">
      <span class="product-card__price" :data-testid="`product-price-${product.id}`">
        {{ price }}
      </span>
      <BaseButton
        :disabled="outOfStock"
        :loading="adding"
        :aria-label="addAriaLabel"
        :test-id="`add-to-cart-${product.id}`"
        @click="emit('add-to-cart', product.id)"
      >
        {{ outOfStock ? copy.outOfStock : copy.addToCart }}
      </BaseButton>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  overflow: hidden;
}
.product-card__link {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: var(--touch-target-min);
  color: inherit;
  text-decoration: none;
}
a.product-card__link:hover .product-card__name {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
a.product-card__link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: -2px;
}
.product-card__media {
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  background: var(--color-surface-elevated);
  border-bottom: 1px solid var(--color-border);
}
.product-card__initials {
  font-family: var(--font-mono);
  font-size: var(--text-3xl);
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}
.product-card__body {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-4) var(--space-4) 0;
}
.product-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-height: 1.5rem;
}
.product-card__category {
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.product-card__name {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: 600;
  line-height: var(--leading-heading);
  color: var(--color-text);
}
.product-card__description {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.product-card__rating {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.product-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: auto;
  padding: var(--space-3) var(--space-4) var(--space-4);
}
.product-card__price {
  font-family: var(--font-mono);
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--color-text);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
