<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import BaseInput from "../components/BaseInput.vue";
import ProductCard, { type ProductCardProduct } from "../components/ProductCard.vue";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";
import {
  categoryLabels,
  loadProducts,
  productMatchesSearch,
  type CatalogProduct,
  type CatalogSource,
} from "../data/products";

const { locale, copy } = useLocale();
const { add: addToCart } = useCart();
const search = ref("");
const catalog = ref<CatalogProduct[]>([]);
const catalogSource = ref<CatalogSource | "loading">("loading");

const visibleProducts = computed<ProductCardProduct[]>(() =>
  catalog.value
    .filter((product) => productMatchesSearch(product, search.value))
    .map((product) => ({
      id: product.id,
      name: product.name[locale.value],
      description: product.description[locale.value],
      category: categoryLabels[product.category][locale.value],
      priceCents: product.priceCents,
      currency: product.currency,
      stock: product.stock,
      rating: product.rating,
    })),
);

const sourceLabel = computed(() => {
  if (catalogSource.value === "loading") return copy.value.home.loading;
  return catalogSource.value === "api" ? copy.value.home.sourceApi : copy.value.home.sourceDemo;
});

onMounted(async () => {
  const result = await loadProducts();
  catalog.value = result.products;
  catalogSource.value = result.source;
});
</script>

<template>
  <div class="home">
    <section class="home__intro">
      <h1 tabindex="-1" data-testid="home-title">{{ copy.home.heading }}</h1>
      <p>{{ copy.home.intro }}</p>
    </section>

    <div class="home__toolbar">
      <BaseInput
        v-model="search"
        :label="copy.home.searchLabel"
        type="search"
        :placeholder="copy.home.searchPlaceholder"
        test-id="product-search"
      />
      <div class="home__meta">
        <p class="home__results" data-testid="results-count" aria-live="polite">
          {{ copy.home.results(visibleProducts.length) }}
        </p>
        <p class="home__source" data-testid="catalog-source" :data-source="catalogSource">
          {{ sourceLabel }}
        </p>
      </div>
    </div>

    <section v-if="visibleProducts.length" class="home__grid" data-testid="product-grid">
      <ProductCard
        v-for="product in visibleProducts"
        :key="product.id"
        :product="product"
        :locale="locale"
        @add-to-cart="addToCart"
      />
    </section>
    <p v-else-if="catalogSource !== 'loading'" class="home__empty" data-testid="empty-state">
      {{ copy.home.empty }}
    </p>
  </div>
</template>

<style scoped>
.home {
  width: min(100%, var(--container-max));
  margin: 0 auto;
  padding: var(--space-8) var(--space-4) var(--space-16);
}
.home__intro h1 {
  margin: 0 0 var(--space-2);
  font-size: var(--text-4xl);
  line-height: var(--leading-heading);
  letter-spacing: -0.02em;
}
.home__intro p {
  margin: 0;
  max-width: 42rem;
  color: var(--color-text-muted);
}
.home__toolbar {
  display: grid;
  grid-template-columns: minmax(16rem, 26rem) auto;
  align-items: end;
  justify-content: space-between;
  gap: var(--space-4);
  margin: var(--space-8) 0 var(--space-6);
}
.home__meta {
  display: grid;
  gap: var(--space-1);
  justify-items: end;
}
.home__results {
  margin: 0;
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}
.home__source {
  margin: 0;
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
.home__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--space-4);
}
.home__empty {
  padding: var(--space-12) var(--space-4);
  text-align: center;
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-lg);
  color: var(--color-text-muted);
  background: var(--color-surface);
}
@media (max-width: 40rem) {
  .home__toolbar {
    grid-template-columns: 1fr;
  }
  .home__intro h1 {
    font-size: var(--text-3xl);
  }
}
</style>
