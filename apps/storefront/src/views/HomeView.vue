<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { catalogApi, type CatalogProduct } from "../catalog/catalogApi";
import { DEFAULT_CATALOG_PARAMS } from "../catalog/catalogQuery";
import { categoryLabels, loadCatalogPage, type CatalogSource } from "../catalog/demoCatalog";
import BaseButton from "../components/BaseButton.vue";
import AddToCartFeedback from "../components/AddToCartFeedback.vue";
import CatalogSkeleton from "../components/CatalogSkeleton.vue";
import EmptyState from "../components/EmptyState.vue";
import FormAlert from "../components/FormAlert.vue";
import ProductCard, { type ProductCardProduct } from "../components/ProductCard.vue";
import { useAddToCartFeedback } from "../composables/useAddToCartFeedback";
import { useCart } from "../composables/useCart";
import { useLocale } from "../composables/useLocale";

/**
 * Storefront home: the featured first page of the catalog plus the way
 * into the full catalog (`/catalog`), where search, filters, sorting
 * and pagination live. Same data rules as the catalog: API first, demo
 * fallback only when the API cannot be reached (and labelled as such),
 * honest error with retry when the server answers with a failure.
 */
const { locale, copy } = useLocale();
const cart = useCart();
const addFeedback = useAddToCartFeedback((p, q) => cart.add(p, q), locale);

type HomeStatus = "loading" | "ready" | "error";
const status = ref<HomeStatus>("loading");
const featured = ref<CatalogProduct[]>([]);
const source = ref<CatalogSource>("api");

const visibleProducts = computed<ProductCardProduct[]>(() =>
  featured.value.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name[locale.value],
    description: product.description[locale.value],
    category: categoryLabels[product.category][locale.value],
    priceCents: product.priceCents,
    currency: product.currency,
    stock: product.stock,
    rating: product.rating,
  })),
);

const sourceLabel = computed(() =>
  source.value === "api" ? copy.value.home.sourceApi : copy.value.home.sourceDemo,
);

async function load(): Promise<void> {
  status.value = "loading";
  try {
    const result = await loadCatalogPage(catalogApi, DEFAULT_CATALOG_PARAMS, locale.value);
    featured.value = result.page.products;
    source.value = result.source;
    status.value = "ready";
  } catch {
    status.value = "error";
  }
}

function onAddToCart(productId: string): void {
  const product = featured.value.find((candidate) => candidate.id === productId);
  if (product) void addFeedback.add(product, 1);
}

onMounted(load);
</script>

<template>
  <div class="home">
    <section class="home__intro">
      <h1 tabindex="-1" data-testid="home-title">{{ copy.home.heading }}</h1>
      <p>{{ copy.home.intro }}</p>
      <RouterLink class="home__browse" to="/catalog" data-testid="home-browse-catalog">
        {{ copy.home.browseCatalog }}
      </RouterLink>
    </section>

    <p
      v-if="status === 'ready'"
      class="home__source"
      data-testid="catalog-source"
      :data-source="source"
    >
      {{ sourceLabel }}
    </p>

    <CatalogSkeleton
      v-if="status === 'loading'"
      :label="copy.home.loading"
      test-id="home-loading"
    />

    <div v-else-if="status === 'error'" class="home__error" data-testid="home-error">
      <FormAlert variant="danger" :title="copy.home.errorTitle" test-id="home-error-alert">
        {{ copy.home.errorText }}
      </FormAlert>
      <BaseButton test-id="home-retry" @click="load">{{ copy.home.retry }}</BaseButton>
    </div>

    <template v-else-if="visibleProducts.length">
      <AddToCartFeedback
        class="home__feedback"
        :message="addFeedback.feedback.value.message"
        :variant="addFeedback.feedback.value.variant"
        :nonce="addFeedback.feedback.value.nonce"
        :locale="locale"
        test-id="home-add-feedback"
        view-cart-test-id="home-view-cart"
        checkout-test-id="home-checkout"
      />
      <ul class="home__grid" data-testid="product-grid">
        <li v-for="product in visibleProducts" :key="product.id">
          <ProductCard
            :product="product"
            :locale="locale"
            :adding="addFeedback.isAdding(product.id)"
            @add-to-cart="onAddToCart"
          />
        </li>
      </ul>
    </template>
    <EmptyState
      v-else
      :title="copy.home.emptyTitle"
      :description="copy.home.emptyText"
      :action-label="copy.home.browseCatalog"
      test-id="empty-state"
      action-test-id="home-empty-browse"
      @action="$router.push('/catalog')"
    />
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
  margin: 0 0 var(--space-4);
  max-width: 42rem;
  color: var(--color-text-muted);
}
.home__browse {
  display: inline-flex;
  align-items: center;
  min-height: var(--touch-target-min);
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-size: var(--text-sm);
  font-weight: 600;
  text-decoration: none;
}
.home__browse:hover {
  background: var(--color-primary-hover);
}
.home__browse:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}
.home__source {
  margin: var(--space-6) 0 var(--space-4);
  font-size: var(--text-xs);
  color: var(--color-text-muted);
}
.home__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
.home__grid > li {
  display: grid;
}
.home__error {
  display: grid;
  justify-items: start;
  gap: var(--space-4);
  margin-top: var(--space-6);
}
.home__feedback {
  margin-bottom: var(--space-4);
}
.home__empty {
  margin-top: var(--space-6);
  padding: var(--space-12) var(--space-4);
  text-align: center;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  color: var(--color-text-muted);
  background: var(--color-surface);
}
@media (max-width: 40rem) {
  .home__intro h1 {
    font-size: var(--text-3xl);
  }
}
</style>
