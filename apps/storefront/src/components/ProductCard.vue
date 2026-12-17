<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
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

const props = withDefaults(
  defineProps<{
    product: ProductCardProduct;
    locale?: "en" | "pt-BR";
    testId?: string;
  }>(),
  { locale: "en", testId: undefined },
);
const emit = defineEmits<{ "add-to-cart": [productId: string] }>();

const copy = computed(() =>
  props.locale === "pt-BR"
    ? {
        add: "Adicionar ao carrinho",
        out: "Esgotado",
        low: "Últimas unidades",
        inStock: "Em estoque",
        rating: "Avaliação",
      }
    : {
        add: "Add to cart",
        out: "Out of stock",
        low: "Low stock",
        inStock: "In stock",
        rating: "Rating",
      },
);
const price = computed(() =>
  new Intl.NumberFormat(props.locale, {
    style: "currency",
    currency: props.product.currency,
  }).format(props.product.priceCents / 100),
);
const stockState = computed(() => {
  if (props.product.stock <= 0) return { variant: "danger" as const, label: copy.value.out };
  if (props.product.stock <= 5) return { variant: "warning" as const, label: copy.value.low };
  return { variant: "success" as const, label: copy.value.inStock };
});
const cardTestId = computed(() => props.testId ?? `product-card-${props.product.id}`);
// Visible CTA text stays short; the accessible name adds the product name
// after it, keeping the visible text at the start (label-in-name).
const addAriaLabel = computed(() => `${copy.value.add}: ${props.product.name}`);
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
    <div class="product-card__media" aria-hidden="true">
      <span class="product-card__initials">{{ initials }}</span>
    </div>
    <div class="product-card__body">
      <div class="product-card__meta">
        <span class="product-card__category" :data-testid="`product-category-${product.id}`">{{
          product.category
        }}</span>
        <BaseBadge :variant="stockState.variant" :test-id="`product-stock-badge-${product.id}`">{{
          stockState.label
        }}</BaseBadge>
      </div>
      <h3 class="product-card__name" :data-testid="`product-name-${product.id}`">
        <RouterLink
          v-if="product.slug"
          class="product-card__name-link"
          :to="`/products/${product.slug}`"
          :data-testid="`product-link-${product.id}`"
        >
          {{ product.name }}
        </RouterLink>
        <template v-else>{{ product.name }}</template>
      </h3>
      <p v-if="product.description" class="product-card__description">{{ product.description }}</p>
      <p class="product-card__rating">
        <span aria-hidden="true">★</span>
        <span class="sr-only">{{ copy.rating }}:</span> {{ product.rating.toFixed(1) }}
      </p>
      <div class="product-card__footer">
        <span class="product-card__price" :data-testid="`product-price-${product.id}`">{{
          price
        }}</span>
        <BaseButton
          :disabled="product.stock <= 0"
          :aria-label="addAriaLabel"
          :test-id="`add-to-cart-${product.id}`"
          @click="emit('add-to-cart', product.id)"
        >
          {{ copy.add }}
        </BaseButton>
      </div>
    </div>
  </article>
</template>

<style scoped>
.product-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  background: var(--color-surface);
  overflow: hidden;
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
  padding: var(--space-4);
}
.product-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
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
  line-height: var(--leading-heading);
  color: var(--color-text);
}
.product-card__name-link {
  color: inherit;
  text-decoration: none;
}
.product-card__name-link:hover {
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
.product-card__name-link:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.product-card__description {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.product-card__rating {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.product-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  margin-top: var(--space-2);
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
